// 用内存 KV 模拟 EdgeOne 的 env.GARDEN_KV，验证迁移后的接口行为与 PG 版一致。
import assert from 'node:assert/strict';
import test from 'node:test';

import { onRequest as garden } from '../edge-functions/api/garden.js';
import { onRequest as barrage } from '../edge-functions/api/garden/barrage.js';
import { onRequest as treasure } from '../edge-functions/api/garden/treasure.js';
import { onRequest as comments } from '../edge-functions/api/comments.js';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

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

function call(handler, kv, { method = 'GET', url = '/', body } = {}) {
  const init = { method };
  if (body !== undefined) init.body = JSON.stringify(body);
  return handler({ request: new Request(`https://yard.example${url}`, init), env: { GARDEN_KV: kv } });
}

const read = async response => ({ status: response.status, body: await response.json() });

test('garden: 首次 GET 自动初始化，空风铃', async () => {
  const kv = createKV();
  const { status, body } = await read(await call(garden, kv));
  assert.equal(status, 200);
  assert.deepEqual(body.chimes, []);
  assert.deepEqual(body.archive, []);
  assert.equal(body.revision, 0);
  assert.ok(body.plantedAt > 0);
});

test('garden: 挂风铃按 0-5 依次占位，重复 id 幂等', async () => {
  const kv = createKV();
  const hang = (id, text) => call(garden, kv, { method: 'POST', body: { action: 'hang', id, text } });

  const first = await read(await hang(UUID_A, '晚风'));
  assert.equal(first.status, 200);
  assert.equal(first.body.chimes.length, 1);
  assert.equal(first.body.chimes[0].slot, 0);
  assert.equal(first.body.chimes[0].text, '晚风');

  const again = await read(await hang(UUID_A, '晚风'));
  assert.equal(again.body.chimes.length, 1, '同一个 id 不应重复挂');

  const second = await read(await hang(UUID_B, '月'));
  assert.equal(second.body.chimes.length, 2);
  assert.equal(second.body.chimes[1].slot, 1);
});

test('garden: 挂满六只后返回 409', async () => {
  const kv = createKV();
  for (let i = 0; i < 6; i += 1) {
    const id = `${i}${i}${i}${i}${i}${i}${i}${i}-1111-4111-8111-111111111111`;
    const res = await read(await call(garden, kv, { method: 'POST', body: { action: 'hang', id, text: `铃${i}` } }));
    assert.equal(res.status, 200);
  }
  const full = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'hang', id: UUID_B, text: '第七只' },
  }));
  assert.equal(full.status, 409);
  assert.match(full.body.error, /挂满/);
});

test('garden: 文字超长与非法 id 被拒', async () => {
  const kv = createKV();
  const tooLong = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'hang', id: UUID_A, text: '一二三四五六七' },
  }));
  assert.equal(tooLong.status, 400);

  const badId = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'hang', id: 'not-a-uuid', text: '风' },
  }));
  assert.equal(badId.status, 400);
});

test('garden: owner 才能改和取，取下后进归档', async () => {
  const kv = createKV();
  await call(garden, kv, { method: 'POST', body: { action: 'hang', id: UUID_A, text: '旧名', ownerKey: UUID_B } });

  const stranger = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'edit', id: UUID_A, text: '新名', ownerKey: UUID_B.replace('2', '3') },
  }));
  assert.equal(stranger.status, 403);

  const edited = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'edit', id: UUID_A, text: '新名', ownerKey: UUID_B },
  }));
  assert.equal(edited.status, 200);
  assert.equal(edited.body.chimes[0].text, '新名');

  const removed = await read(await call(garden, kv, {
    method: 'POST',
    body: { action: 'remove', id: UUID_A, ownerKey: UUID_B },
  }));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.chimes.length, 0);
  assert.equal(removed.body.archive.length, 1);
  assert.equal(removed.body.archive[0].text, '新名');
});

test('garden: ?with=barrage 带回弹幕与服务器时间', async () => {
  const kv = createKV();
  await call(barrage, kv, { method: 'POST', body: { id: UUID_A, text: '你好' } });
  const { body } = await read(await call(garden, kv, { url: '/?with=barrage' }));
  assert.equal(body.messages.length, 1);
  assert.equal(body.messages[0].text, '你好');
  assert.ok(body.serverTime > 0);
});

test('barrage: 写入幂等，最多保留 50 条', async () => {
  const kv = createKV();
  await call(barrage, kv, { method: 'POST', body: { id: UUID_A, text: '第一次' } });
  const repeat = await read(await call(barrage, kv, { method: 'POST', body: { id: UUID_A, text: '第一次' } }));
  assert.equal(repeat.status, 201);

  const list = await read(await call(barrage, kv));
  assert.equal(list.body.messages.length, 1, '同 id 不应重复入库');

  for (let i = 0; i < 60; i += 1) {
    const id = `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`;
    await call(barrage, kv, { method: 'POST', body: { id, text: `m${i}` } });
  }
  const capped = await read(await call(barrage, kv));
  assert.equal(capped.body.messages.length, 50);
});

test('treasure: 首次 sync 用本地存档建箱', async () => {
  const kv = createKV();
  const { status, body } = await read(await call(treasure, kv, {
    method: 'POST',
    body: { action: 'sync', legacy: { coins: 50, digs: 3, items: { pebble: 2 } } },
  }));
  assert.equal(status, 200);
  assert.equal(body.treasure.coins, 50);
  assert.equal(body.treasure.digs, 3);
  assert.equal(body.treasure.items.pebble, 2);
  // 首次 sync 内部会补记一次来访，revision 可能已经推进，这里只校验是合法整数。
  assert.ok(Number.isSafeInteger(body.treasure.revision) && body.treasure.revision >= 0);
  assert.ok(body.prices.pebble > 0);
  assert.ok(Array.isArray(body.treasureSets));
});

test('treasure: 挖宝扣次数并给物品，旧 revision 返回 conflict', async () => {
  const kv = createKV();
  const synced = await read(await call(treasure, kv, { method: 'POST', body: { action: 'sync', legacy: { coins: 0, digs: 5 } } }));
  const base = synced.body.treasure.revision;

  const dig = await read(await call(treasure, kv, { method: 'POST', body: { action: 'dig', revision: base } }));
  assert.equal(dig.status, 200);
  assert.equal(dig.body.treasure.digs, 4);
  assert.equal(dig.body.treasure.revision, base + 1);
  assert.ok(dig.body.found, '应该挖到一件宝物');

  const stale = await read(await call(treasure, kv, { method: 'POST', body: { action: 'dig', revision: base } }));
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'conflict');
  assert.equal(stale.body.treasure.revision, base + 1);
});

test('treasure: 卖东西加沙币，买道具扣沙币', async () => {
  const kv = createKV();
  const synced = await read(await call(treasure, kv, { method: 'POST', body: { action: 'sync', legacy: { coins: 12, digs: 0, items: { pebble: 1 } } } }));
  const base = synced.body.treasure.revision;

  const sell = await read(await call(treasure, kv, { method: 'POST', body: { action: 'sell', revision: base, item: 'pebble' } }));
  assert.equal(sell.status, 200);
  assert.equal(sell.body.soldFor, 5);
  assert.equal(sell.body.treasure.coins, 17);
  assert.equal(sell.body.treasure.items.pebble, undefined);

  const buy = await read(await call(treasure, kv, { method: 'POST', body: { action: 'buy', revision: base + 1, item: 'fireworks' } }));
  assert.equal(buy.status, 200);
  assert.equal(buy.body.treasure.coins, 7);
  assert.equal(buy.body.treasure.goods.fireworks, 1);

  const broke = await read(await call(treasure, kv, { method: 'POST', body: { action: 'buy', revision: base + 2, item: 'latiao' } }));
  assert.equal(broke.status, 409);
  assert.match(broke.body.error, /沙币不够/);
});

test('treasure: sync 带 withFeed 时附上庭院与弹幕', async () => {
  const kv = createKV();
  const { body } = await read(await call(treasure, kv, {
    method: 'POST',
    body: { action: 'sync', legacy: { coins: 0, digs: 3 }, withFeed: true },
  }));
  assert.ok(body.feed, '应该带回 feed');
  assert.ok(Array.isArray(body.feed.chimes));
  assert.ok(Array.isArray(body.feed.messages));
});

test('comments: 写入后能按时间倒序读回', async () => {
  const kv = createKV();
  const created = await read(await call(comments, kv, { method: 'POST', body: { name: '沙沙', content: '今天也很好' } }));
  assert.equal(created.status, 201);

  const list = await read(await call(comments, kv));
  assert.equal(list.body.comments.length, 1);
  assert.equal(list.body.comments[0].name, '沙沙');
  assert.match(list.body.comments[0].created_at, /^\d{4}-\d{2}-\d{2}T/);

  const empty = await read(await call(comments, kv, { method: 'POST', body: { name: '', content: '' } }));
  assert.equal(empty.status, 400);
});
