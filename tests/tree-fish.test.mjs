import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { FISH_BY_ID, NET_TIER_BY_ID, rollTreeFishCast } from '../tree_fish/rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 18082;
const BASE = `http://127.0.0.1:${PORT}`;

const UUID_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const UUID_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const UUID_3 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
const UUID_4 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';

function createKV() {
  const map = new Map();
  return {
    map,
    async get(key, type) {
      if (!map.has(key)) return null;
      const raw = map.get(key);
      const kind = typeof type === 'string' ? type : type?.type;
      return kind === 'json' ? JSON.parse(raw) : raw;
    },
    async put(key, value) {
      map.set(key, String(value));
    },
    async delete(key) {
      map.delete(key);
    },
    async list() {
      return { keys: [...map.keys()].map(key => ({ key })), complete: true, cursor: null };
    },
  };
}

function callTreasure(kv, body) {
  return treasure({
    request: new Request('https://yard.example/api/garden/treasure', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(body),
    }),
    kv,
  });
}

const readJson = async response => ({ status: response.status, body: await response.json() });

describe('捕鱼达人规则与接口', () => {
  it('rollTreeFishCast：倍率结算、上限截断、空目标返回 0、确定性随机', () => {
    const gauze = NET_TIER_BY_ID.get('gauze');
    const golden = NET_TIER_BY_ID.get('golden');

    assert.deepEqual(rollTreeFishCast(gauze, []), { hits: [], totalReward: 0 });
    assert.deepEqual(rollTreeFishCast(null, ['sardine']), { hits: [], totalReward: 0 });

    // random 返回 0 必命中，按 tier.cost * fish.mult 结算，并受 maxTargets 截断。
    const targets = Array(gauze.maxTargets + 3).fill('sardine');
    const capped = rollTreeFishCast(gauze, targets, () => 0);
    assert.equal(capped.hits.length, gauze.maxTargets);
    assert.equal(capped.totalReward, gauze.maxTargets * gauze.cost * FISH_BY_ID.get('sardine').mult);

    const sharkHit = rollTreeFishCast(golden, ['shark'], () => 0);
    assert.equal(sharkHit.hits.length, 1);
    assert.equal(sharkHit.totalReward, golden.cost * FISH_BY_ID.get('shark').mult);

    // random 返回接近 1 时全部落空。
    const miss = rollTreeFishCast(golden, ['sardine', 'clown', 'shark'], () => 0.9999);
    assert.deepEqual(miss, { hits: [], totalReward: 0 });
  });

  it('快照隔离：普通 sync 不暴露 treeFish/treeFishRecent，withTreeFish 返回初始状态', async () => {
    const kv = createKV();
    const plain = await readJson(await callTreasure(kv, {
      action: 'sync', legacy: { coins: 120, digs: 0 },
    }));
    assert.equal(plain.status, 200);
    assert.equal(plain.body.treeFish, undefined);
    assert.equal('treeFish' in plain.body.treasure, false);
    assert.equal('treeFishRecent' in plain.body.treasure, false);

    const full = await readJson(await callTreasure(kv, {
      action: 'sync', withTreeFish: true,
    }));
    assert.equal(full.status, 200);
    assert.equal(full.body.treeFish.nets, 0);
    assert.equal(full.body.treeFish.tier, 'gauze');
    assert.equal(full.body.treeFish.shots, 0);
    assert.equal('treeFish' in full.body.treasure, false);
    assert.equal('treeFishRecent' in full.body.treasure, false);
  });

  it('buy-nets：扣币加网、余额不足 409、相同 requestId 幂等不重复扣费', async () => {
    const kv = createKV();
    const synced = await readJson(await callTreasure(kv, {
      action: 'sync', withTreeFish: true, legacy: { coins: 15, digs: 0 },
    }));
    const rev = synced.body.treasure.revision;

    const broke = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'buy-nets', qty: 50, requestId: UUID_1 },
    }));
    assert.equal(broke.status, 409);
    assert.equal(broke.body.code, 'insufficient');
    assert.equal(broke.body.treasure.coins, 15);
    assert.equal(broke.body.treeFish.nets, 0);

    const bought = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'buy-nets', qty: 10, requestId: UUID_2 },
    }));
    assert.equal(bought.status, 200);
    assert.equal(bought.body.treasure.coins, 5);
    assert.equal(bought.body.treeFish.nets, 10);
    assert.equal(bought.body.treeFishResult.kind, 'buy-nets');

    // 幂等重发：即使 revision 已过期，相同 requestId 仍返回原结果且不重复扣币。
    const replay = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'buy-nets', qty: 10, requestId: UUID_2 },
    }));
    assert.equal(replay.status, 200);
    assert.equal(replay.body.treasure.coins, 5);
    assert.equal(replay.body.treeFish.nets, 10);
    assert.deepEqual(replay.body.treeFishResult, bought.body.treeFishResult);
  });

  it('cast：扣网结算加币与统计、非法目标被拒、缺网 409、幂等重发与版本冲突', async () => {
    const kv = createKV();
    const synced = await readJson(await callTreasure(kv, {
      action: 'sync', withTreeFish: true, legacy: { coins: 30, digs: 0 },
    }));
    let rev = synced.body.treasure.revision;

    const bought = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'buy-nets', qty: 10, requestId: UUID_1 },
    }));
    rev = bought.body.treasure.revision;

    const badFish = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'cast', tier: 'gauze', targets: ['not-a-fish'] },
    }));
    assert.equal(badFish.status, 409);
    assert.equal(badFish.body.treeFish.nets, 10);

    const tooMany = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'cast', tier: 'gauze', targets: ['sardine', 'sardine', 'sardine', 'sardine', 'sardine'] },
    }));
    assert.equal(tooMany.status, 409);
    assert.equal(tooMany.body.treeFish.nets, 10);

    const origRandom = Math.random;
    Math.random = () => 0;
    let castOk;
    try {
      castOk = await readJson(await callTreasure(kv, {
        action: 'tree-fish', revision: rev,
        item: { op: 'cast', tier: 'brocade', targets: ['clown', 'butterfly'], requestId: UUID_2 },
      }));
    } finally {
      Math.random = origRandom;
    }
    assert.equal(castOk.status, 200);
    assert.equal(castOk.body.treeFish.nets, 5);
    assert.equal(castOk.body.treeFish.tier, 'brocade');
    assert.equal(castOk.body.treeFish.shots, 1);
    assert.equal(castOk.body.treeFish.spentNets, 5);
    assert.equal(castOk.body.treeFish.caughtTotal, 2);
    assert.equal(castOk.body.treeFishResult.totalReward, 5 * (3 + 4));
    assert.equal(castOk.body.treasure.coins, 20 + 35);
    assert.equal(castOk.body.treeFish.earnedCoins, 35);
    assert.equal(castOk.body.treeFish.bestWin, 35);
    assert.equal(castOk.body.treeFish.caught.clown, 1);
    assert.equal(castOk.body.treeFish.caught.butterfly, 1);

    // 幂等重发 cast，不重复扣网也不重复加币。
    const castReplay = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'cast', tier: 'brocade', targets: ['clown', 'butterfly'], requestId: UUID_2 },
    }));
    assert.equal(castReplay.status, 200);
    assert.equal(castReplay.body.treeFish.nets, 5);
    assert.equal(castReplay.body.treasure.coins, 55);
    assert.deepEqual(castReplay.body.treeFishResult, castOk.body.treeFishResult);

    // 旧 revision + 新 requestId 返回 conflict 并带回最新 treeFish。
    const conflict = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: rev,
      item: { op: 'cast', tier: 'gauze', targets: ['sardine'], requestId: UUID_3 },
    }));
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'conflict');
    assert.equal(conflict.body.treeFish.nets, 5);

    // 渔网不足当前档位返回 no_nets。
    const noNets = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: castOk.body.treasure.revision,
      item: { op: 'cast', tier: 'golden', targets: ['sardine'], requestId: UUID_4 },
    }));
    assert.equal(noNets.status, 409);
    assert.equal(noNets.body.code, 'no_nets');
    assert.equal(noNets.body.treeFish.nets, 5);
  });

  it('refund-nets：支持指定数量和全部 1:1 退回沙币', async () => {
    const kv = createKV();
    const synced = await readJson(await callTreasure(kv, {
      action: 'sync', withTreeFish: true, legacy: { coins: 100, digs: 0 },
    }));
    const bought = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: synced.body.treasure.revision,
      item: { op: 'buy-nets', qty: 40, requestId: UUID_1 },
    }));
    assert.equal(bought.body.treasure.coins, 60);
    assert.equal(bought.body.treeFish.nets, 40);

    const partial = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: bought.body.treasure.revision,
      item: { op: 'refund-nets', qty: 15, requestId: UUID_2 },
    }));
    assert.equal(partial.status, 200);
    assert.equal(partial.body.treasure.coins, 75);
    assert.equal(partial.body.treeFish.nets, 25);

    const all = await readJson(await callTreasure(kv, {
      action: 'tree-fish', revision: partial.body.treasure.revision,
      item: { op: 'refund-nets', qty: 'all', requestId: UUID_3 },
    }));
    assert.equal(all.status, 200);
    assert.equal(all.body.treasure.coins, 100);
    assert.equal(all.body.treeFish.nets, 0);
  });
});

describe('捕鱼达人 HTTP 静态路由', () => {
  let child;
  let dataDir;

  before(async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), 'garden-fish-test-'));
    child = spawn(process.execPath, [path.join(ROOT, 'server/server.mjs')], {
      env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, ROOT },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr.on('data', chunk => process.stderr.write(chunk));
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('服务器启动超时')), 15000);
      const onData = chunk => {
        if (String(chunk).includes('已启动')) {
          clearTimeout(timer);
          child.stdout.off('data', onData);
          resolve();
        }
      };
      child.stdout.on('data', onData);
      child.on('exit', code => reject(new Error(`服务器提前退出，code=${code}`)));
    });
  });

  after(async () => {
    child?.kill('SIGTERM');
    await new Promise(resolve => child?.once('exit', resolve));
    await rm(dataDir, { recursive: true, force: true });
  });

  it('/tree_fish 和 /tree_fish/ 返回页面且包含 base、回小院链接与备案号', async () => {
    for (const url of [`${BASE}/tree_fish`, `${BASE}/tree_fish/`]) {
      const res = await fetch(url);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.match(html, /<base href="\/tree_fish\/">/);
      assert.match(html, /href="\/tree\/"/);
      assert.match(html, /沪ICP备2026070595号-1/);
    }
  });

  it('捕鱼静态资源均可访问', async () => {
    for (const asset of [
      '/tree_fish/style.css',
      '/tree_fish/rules.mjs',
      '/tree_fish/art.js',
      '/tree_fish/sound.js',
      '/tree_fish/game.js',
    ]) {
      const res = await fetch(`${BASE}${asset}`);
      assert.equal(res.status, 200, `${asset} 应返回 200`);
    }
  });

  it('/tree/ 包含渔网入口、链接与更新后的 growth.css 版本', async () => {
    const res = await fetch(`${BASE}/tree/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="river-net-entry"/);
    assert.match(html, /href="\/tree_fish"/);
    assert.match(html, /growth\.css\?v=2\.38\.0/);
  });
});
