// 自建服务器的端到端测试：起一个真实进程，用 fetch 打 HTTP。
// 覆盖静态文件、gzip、接口读写与乐观锁。
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFileKv } from '../server/file-kv.js';
import { DOLL_ITEMS } from '../tree/doll-rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 18080;
const BASE = `http://127.0.0.1:${PORT}`;

let child;
let dataDir;

function waitForReady(proc, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务器启动超时')), timeout);
    const onData = chunk => {
      if (String(chunk).includes('已启动')) {
        clearTimeout(timer);
        proc.stdout.off('data', onData);
        resolve();
      }
    };
    proc.stdout.on('data', onData);
    proc.on('exit', code => reject(new Error(`服务器提前退出，code=${code}`)));
  });
}

async function post(pathname, body) {
  return fetch(`${BASE}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(body),
  });
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'garden-data-'));
  child = spawn(process.execPath, [path.join(ROOT, 'server/server.mjs')], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, ROOT },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', chunk => process.stderr.write(chunk));
  await waitForReady(child);
});

after(async () => {
  child?.kill('SIGTERM');
  await new Promise(resolve => child?.once('exit', resolve));
  await rm(dataDir, { recursive: true, force: true });
});

describe('静态资源', () => {
  it('首页返回 HTML 且不缓存', async () => {
    const response = await fetch(`${BASE}/tree/`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    const html = await response.text();
    assert.match(html, /<title>/);
  });

  it('JS 走 gzip 且带长缓存', async () => {
    const response = await fetch(`${BASE}/tree/garden.js`, {
      headers: { 'Accept-Encoding': 'gzip' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-encoding'), 'gzip');
    assert.equal(response.headers.get('cache-control'), 'public, max-age=604800');
  });

  it('图片按二进制原样返回', async () => {
    const response = await fetch(`${BASE}/tree/animals.webp`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/webp');
  });

  it('不存在的路径返回 404', async () => {
    const response = await fetch(`${BASE}/tree/nope.js`);
    assert.equal(response.status, 404);
  });

  it('目录穿越被拦住', async () => {
    const response = await fetch(`${BASE}/../../etc/passwd`);
    assert.ok([403, 404].includes(response.status), `实际 ${response.status}`);
  });

  it('未知接口返回 JSON 而不是 HTML', async () => {
    const response = await fetch(`${BASE}/api/nope`);
    assert.equal(response.status, 404);
    assert.match(response.headers.get('content-type'), /application\/json/);
  });

  it('源码与文档不对外暴露', async () => {
    for (const pathname of ['/AGENTS.md', '/server/server.mjs', '/server/api/garden.js', '/tests/server.test.mjs', '/data/treasure.json']) {
      const response = await fetch(`${BASE}${pathname}`);
      assert.equal(response.status, 404, `${pathname} 不应可访问`);
    }
  });

  it('正式主机可以读取当天的麻将记录', async () => {
    const pathname = '/api/garden/mahjong-records';
    const { status, headers, body } = await new Promise((resolve, reject) => {
      get(`${BASE}${pathname}`, { headers: { Host: 'garden.example' } }, response => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', chunk => { body += chunk; });
        response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
        response.on('error', reject);
      }).on('error', reject);
    });
    assert.equal(status, 200);
    assert.equal(headers['cache-control'], 'no-store');
    assert.equal(headers['cross-origin-resource-policy'], 'same-origin');
    const data = JSON.parse(body);
    assert.equal(typeof data.date, 'string');
    assert.ok(Array.isArray(data.records));
  });

  it('不带斜杠的目录跳转到带斜杠', async () => {
    const response = await fetch(`${BASE}/tree`, { redirect: 'manual' });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), '/tree/');
  });
});

describe('银杏推筹机', () => {
  it('娱乐菜单只包含启动入口，打开时机柜页面与两套渲染资源均可访问', async () => {
    const home = await (await fetch(BASE + '/tree/')).text();
    assert.match(home, /id="entertainment-open-pusher"[^>]+aria-controls="entertainment-pusher"/);
    assert.doesNotMatch(home, /src="[^"]*pusher\//);
    const page = await fetch(BASE + '/tree/pusher/?embed=1');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<canvas id="table"/);
    for (const file of ['game.js', 'art.js', 'machine.mjs', 'scene.js', 'flat-view.js', 'style.css', '../../pond/vendor/three-r180.js']) {
      const response = await fetch(new URL(file, page.url), { method: 'HEAD' });
      assert.equal(response.status, 200, file);
      assert.match(response.headers.get('content-type'), file.endsWith('.css') ? /text\/css/ : /javascript/, file);
    }
  });
});

describe('沙沙娃娃机', () => {
  it('短入口、目录入口和游戏资源可访问，未登记的文件不开放', async () => {
    const response = await fetch(BASE + '/doll', { redirect: 'manual' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    const html = await response.text();
    assert.match(html, /<base href="\/doll\/">/);
    assert.match(html, /沙沙娃娃机/);
    for (const path of ['/doll/', '/doll/index.html']) {
      assert.equal(await (await fetch(BASE + path)).text(), html);
    }
    for (const path of ['style.css', 'game.js', 'scene.js', 'claw.js', 'dolls.js', 'machine.js',
      'model.js', 'physics.mjs', 'sound.js', 'arcade.webp', '../pond/vendor/three-r180.js', '../tree/doll-rules.mjs']) {
      const res = await fetch(BASE + '/doll/' + path, { method: 'HEAD' });
      assert.equal(res.status, 200, path);
      if (path.endsWith('.js') || path.endsWith('.mjs')) assert.match(res.headers.get('content-type'), /javascript/);
    }
    for (const path of ['/doll/README.md', '/tests/doll.test.mjs', '/server/server.mjs']) {
      assert.equal((await fetch(BASE + path)).status, 404);
    }
  });

  it('小院入口指向机柜，图标和 39 张玩偶图片均可独立加载', async () => {
    const html = await (await fetch(BASE + '/tree/')).text();
    assert.doesNotMatch(html, /id="doll-entry"/);
    assert.match(html, /id="entertainment-open-doll"[^>]+aria-controls="entertainment-doll"/);
    assert.match(html, /<dialog id="entertainment-doll"/);
    const pictures = new Set();
    for (const url of ['/tree/yard-art/doll-machine.webp', ...DOLL_ITEMS.map(item => item.image)]) {
      const response = await fetch(BASE + url);
      assert.equal(response.status, 200, url);
      assert.equal(response.headers.get('content-type'), 'image/webp', url);
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', url);
      pictures.add(bytes.toString('base64'));
    }
    assert.equal(pictures.size, 40);
  });
});

describe('一亩方塘', () => {
  it('入口跳转与模型加载正常，构建脚本和存档不对外开放', async () => {
    const redirect = await fetch(`${BASE}/pond`, { redirect: 'manual' });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), '/pond/');
    const model = await fetch(`${BASE}/pond/garden.glb`);
    assert.equal(model.status, 200);
    assert.equal(model.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(Buffer.from(await model.arrayBuffer()).toString('ascii', 0, 4), 'glTF');
    for (const pathname of ['/scripts/pond/garden.py', '/server/api/pond.js', '/data/pond.json']) {
      assert.equal((await fetch(BASE + pathname)).status, 404);
    }
  });

  it('同时投喂只记一次，每日照料有上限，解锁后才可改名', async () => {
    const read = async () => (await fetch(`${BASE}/api/pond`)).json();
    const care = (revision, action, extra) => post('/api/pond', { revision, action, ...extra });
    assert.equal((await read()).revision, 0);
    const meals = await Promise.all([care(0, 'feed'), care(0, 'feed')]);
    assert.deepEqual(meals.map(response => response.status).sort(), [200, 409]);
    const conflict = await meals.find(response => response.status === 409).json();
    assert.equal(conflict.revision, 1);
    assert.equal(conflict.state.feeds, 1);
    const fish = { id: 6, name: '小墨' };
    assert.equal((await care(1, 'rename', fish)).status, 400);
    for (const [index, action] of ['feed', 'feed', 'cat', 'dog'].entries()) {
      assert.equal((await care(index + 1, action)).status, 200);
    }
    for (const action of ['feed', 'cat', 'dog']) {
      assert.equal((await (await care(5, action)).json()).revision, 5);
    }
    assert.equal((await care(5, 'rename', fish)).status, 200);
    const saved = await read();
    assert.equal(saved.revision, 6);
    assert.equal(saved.state.feeds, 3);
    assert.equal(saved.state.pets, 2);
    assert.equal(saved.state.names[fish.id], fish.name);
    assert.deepEqual(JSON.parse(await readFile(path.join(dataDir, 'pond.json'), 'utf8')), saved);
  });

  it('匿名同伴去重、同时收竿、断线重发和共同消费', { timeout: 15000 }, async () => {
    const first = 'a'.repeat(32), second = 'b'.repeat(32);
    const connections = new AbortController();
    const read = async () => (await fetch(BASE+'/api/pond')).json();
    const submit = (client, revision, op, extra) =>
      post('/api/pond', { action: 'fishery', client, revision, op, ...extra });
    async function listen(client) {
      const res = await fetch(BASE+'/api/pond/live?client='+client, { signal: connections.signal });
      assert.match(res.headers.get('content-type'), /text\/event-stream/);
      const stream = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      return async predicate => {
        for (;;) {
          while (buffer.includes('\n\n')) {
            const split = buffer.indexOf('\n\n');
            const event = buffer.slice(0,split);
            buffer = buffer.slice(split+2);
            if (event.startsWith('data: ')) {
              const value = JSON.parse(event.slice(6));
              if (predicate(value)) return value;
            }
          }
          const { value, done } = await stream.read();
          assert.equal(done,false);
          buffer += value;
        }
      };
    }
    try {
      const snapshot = await read();
      const a = await listen(first);
      assert.equal((await a(v => 'online' in v)).online,false);
      await listen(first);
      assert.equal((await a(v => 'online' in v)).online,false);
      const b = await listen(second);
      await Promise.all([a(v => v.online), b(v => v.online)]);
      const cast = (client, key, spot) => submit(client,snapshot.revision,'catch',{ ticket: key.repeat(32), spot });
      const catches = await Promise.all([cast(first,'1',0),cast(second,'2',1)]);
      assert.deepEqual(catches.map(r => r.status),[200,200]);
      const [{ receipt: river }, { receipt: sea }] = await Promise.all(catches.map(r => r.json()));
      assert.ok(river.id < 8 && sea.id >= 8);
      const again = await (await cast(first,'1',0)).json();
      assert.deepEqual(again.receipt,river);
      assert.equal(again.revision,snapshot.revision+2);
      const pushed = await b(v => v.revision === again.revision);
      assert.equal(pushed.state.fishery.stock[river.id],1);
      assert.equal(pushed.state.fishery.stock[sea.id],1);
      assert.ok(pushed.state.fishery.journal.every(row => !('player' in row)));
      const meal = await (await submit(second,again.revision,'cook',{ id: river.id, style: 2 })).json();
      assert.equal(meal.state.fishery.stock[river.id],0);
      const sold = await (await submit(first,meal.revision,'sell',{ id: sea.id })).json();
      const buy = client => submit(client,sold.revision,'upgrade',{ id: 1 });
      const orders = await Promise.all([buy(first),buy(second)]);
      assert.deepEqual(orders.map(r => r.status).sort(),[200,409]);
      const upgraded = await a(v => v.revision === sold.revision+1);
      assert.equal(upgraded.state.fishery.levels[1],2);
      assert.equal(upgraded.state.fishery.coins,sold.state.fishery.coins-35);
      await submit(first,upgraded.revision,'wave');
      const waved = await b(v => v.revision === upgraded.revision+1);
      assert.equal(waved.state.fishery.journal[0].op,'wave');
      assert.deepEqual(await read(),waved);
    } finally {
      connections.abort();
    }
  });
});

describe('庭院接口', () => {
  it('首次 GET 自动初始化', async () => {
    const response = await fetch(`${BASE}/api/garden`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.revision, 0);
    assert.deepEqual(body.chimes, []);
    assert.ok(body.plantedAt > 0);
  });

  it('挂风铃后能读回，并按 slot 递增', async () => {
    const id = '11111111-2222-4333-8444-555555555555';
    const hung = await post('/api/garden', { action: 'hang', id, text: '沙沙', shape: 'bell' });
    assert.equal(hung.status, 200);
    const body = await hung.json();
    assert.equal(body.chimes.length, 1);
    assert.equal(body.chimes[0].slot, 0);
    assert.equal(body.chimes[0].text, '沙沙');

    const again = await post('/api/garden', { action: 'hang', id, text: '沙沙' });
    assert.equal((await again.json()).chimes.length, 1, '重复 id 应幂等');
  });

  it('文字超长被拒', async () => {
    const response = await post('/api/garden', {
      action: 'hang',
      id: '22222222-3333-4444-8555-666666666666',
      text: '超过六个字的文字',
    });
    assert.equal(response.status, 400);
  });

  it('?with=barrage 带回弹幕与服务器时间', async () => {
    const response = await fetch(`${BASE}/api/garden?with=barrage`);
    const body = await response.json();
    assert.ok(Array.isArray(body.messages));
    assert.ok(body.serverTime > 0);
  });

  it('挂风铃与发弹幕同时提交时两笔都落盘', async () => {
    const id = '22222222-3333-4444-8555-666666666666';
    const messageId = '33333333-4444-4555-8666-777777777777';
    const [chime, message] = await Promise.all([
      post('/api/garden', { action: 'hang', id, text: '风铃' }),
      post('/api/garden/barrage', { id: messageId, text: '弹幕' }),
    ]);
    assert.equal(chime.status, 200);
    assert.equal(message.status, 201);
    const feed = await (await fetch(`${BASE}/api/garden?with=barrage`)).json();
    assert.ok(feed.chimes.some(entry => entry.id === id));
    assert.ok(feed.messages.some(entry => entry.id === messageId));
  });
});

describe('宝箱接口', () => {
  it('首次 sync 用本地存档建箱', async () => {
    const response = await post('/api/garden/treasure', {
      action: 'sync',
      legacy: { coins: 12, digs: 2, items: { pebble: 2 } },
      withFeed: true,
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.treasure.coins, 12);
    assert.equal(body.treasure.items.pebble, 2);
    assert.ok(body.feed, 'sync + withFeed 应带上庭院');
    assert.ok(body.prices.pebble > 0);
  });

  it('挖宝扣次数，旧 revision 返回 409', async () => {
    const before = await (await post('/api/garden/treasure', { action: 'sync' })).json();
    const revision = before.treasure.revision;

    const dug = await post('/api/garden/treasure', { action: 'dig', revision });
    assert.equal(dug.status, 200);
    const after = await dug.json();
    assert.equal(after.treasure.digs, before.treasure.digs - 1);
    assert.equal(after.treasure.revision, revision + 1);
    assert.ok(after.found);

    const stale = await post('/api/garden/treasure', { action: 'dig', revision });
    assert.equal(stale.status, 409);
    assert.equal((await stale.json()).code, 'conflict');
  });

  it('两笔同版本的购买只提交一笔，库存和扣款一致', async () => {
    const sync = () => post('/api/garden/treasure', { action: 'sync' }).then(response => response.json());
    const before = (await sync()).treasure;
    const buy = () => post('/api/garden/treasure', { action: 'buy', item: 'dogfood', revision: before.revision });
    const responses = await Promise.all([buy(), buy()]);
    assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
    const after = (await sync()).treasure;
    assert.equal(after.revision, before.revision + 1);
    assert.equal(after.coins, before.coins - 3);
    assert.equal(after.goods.dogfood, (before.goods.dogfood ?? 0) + 1);
  });
});

describe('数据落盘', () => {
  it('treasure.json 和 garden.json 都写到了数据目录', async () => {
    const treasure = JSON.parse(await readFile(path.join(dataDir, 'treasure.json'), 'utf8'));
    assert.ok(treasure.state);
    assert.equal(typeof treasure.revision, 'number');

    const garden = JSON.parse(await readFile(path.join(dataDir, 'garden.json'), 'utf8'));
    assert.ok(Array.isArray(garden.chimes));
    assert.ok(garden.plantedAt > 0);

    const info = await stat(path.join(dataDir, 'treasure.json'));
    assert.ok(info.size > 20);
  });
});

describe('文件 KV', () => {
  it('坏档保留原文，修复文件后可重读', async t => {
    const dir = await mkdtemp(path.join(tmpdir(), 'garden-invalid-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = path.join(dir, 'treasure.json');
    const broken = '{"revision":5,"state":';
    await writeFile(file, broken);
    const kv = createFileKv(dir);
    await assert.rejects(kv.get('treasure'), SyntaxError);
    assert.equal(await readFile(file, 'utf8'), broken);
    await writeFile(file, '{"revision":5}');
    assert.deepEqual(await kv.get('treasure'), { revision: 5 });
  });

  it('落盘失败时仍读取旧值，失败队列随后可以重试', async t => {
    const dir = await mkdtemp(path.join(tmpdir(), 'garden-write-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const kv = createFileKv(dir);
    const obstruction = path.join(dir, `treasure.json.${process.pid}.tmp`);
    await kv.put('treasure', { revision: 1 });
    await mkdir(obstruction);
    await assert.rejects(kv.put('treasure', { revision: 2 }));
    const snapshot = await kv.get('treasure');
    assert.deepEqual(snapshot, { revision: 1 });
    snapshot.revision = 10;
    assert.deepEqual(await kv.get('treasure'), { revision: 1 });
    await rm(obstruction, { recursive: true });
    await kv.put('treasure', { revision: 2 });
    assert.deepEqual(await kv.get('treasure'), { revision: 2 });
  });
});

describe('避难所（/survival）与排行榜', () => {
  it('目录跳转、游戏资源开放，管理页与配置脚本不对外暴露', async () => {
    const redirect = await fetch(`${BASE}/survival`, { redirect: 'manual' });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), '/survival/');

    const page = await fetch(`${BASE}/survival/`);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('cache-control'), 'no-cache');
    const html = await page.text();
    assert.match(html, /<title>避难所<\/title>/);
    assert.match(html, /沪ICP备2026070595号-1/);

    for (const file of [
      'style.css', 'data.js', 'icons.js', 'game.js', 'icons.svg', 'icons-ui.svg', 'rooms.svg',
      'bunker.svg', 'bunker-cast.svg', 'event-scenes.svg',
    ]) {
      const res = await fetch(`${BASE}/survival/${file}`, { method: 'HEAD' });
      assert.equal(res.status, 200, file);
      if (file.endsWith('.svg')) assert.match(res.headers.get('content-type'), /^image\/svg\+xml/, file);
    }
    for (const blocked of ['/survival/admin.html', '/survival/admin.js', '/survival/admin.css', '/survival/start.mjs', '/survival/AGENTS.md', '/survival/config.json']) {
      const res = await fetch(`${BASE}${blocked}`);
      assert.equal(res.status, 404, `${blocked} 不应可访问`);
    }
  });

  it('排行榜按综合分排序，支持读写、幂等去重、Top 5 截断与参数校验', async () => {
    const empty = await (await fetch(`${BASE}/api/survival/leaderboard`)).json();
    assert.deepEqual(empty.top, []);

    const bad = await post('/api/survival/leaderboard', { id: 'bad', day: 0, win: false, ending: '全灭', diff: '正常' });
    assert.equal(bad.status, 400);

    const wrongMethod = await fetch(`${BASE}/api/survival/leaderboard`, { method: 'DELETE' });
    assert.equal(wrongMethod.status, 405);

    const runs = [
      { id: 'r1', day: 8, win: false, icon: 'end_wipe', ending: '全员失守', diff: '正常' },
      { id: 'r2', day: 15, win: false, icon: 'end_wipe', ending: '全员失守', diff: '困难' },
      { id: 'r3', day: 15, survivors: 2, win: true, icon: 'end_rescue', ending: '军队救援', diff: '正常' },
      { id: 'r4', day: 30, win: true, icon: 'end_cats', ending: '猫咪帝国', diff: '简单' },
      { id: 'r5', day: 22, win: true, icon: 'end_twins', ending: '双胞胎', diff: '正常' },
      { id: 'r6', day: 12, survivors: 4, win: true, icon: 'end_agent', ending: '特工撤离', diff: '困难', score: 1, grade: 'D' },
    ];
    for (const survivors of [-1, 1.5, 5]) {
      const res = await post('/api/survival/leaderboard', { ...runs[0], id: 'bad-count', survivors });
      assert.equal(res.status, 400);
    }
    for (const run of runs) {
      const res = await post('/api/survival/leaderboard', run);
      assert.equal(res.status, 200);
    }

    // 同一局重发保留原始成绩，分数和评级由服务器根据难度、天数、人数重算。
    const dup = await (await post('/api/survival/leaderboard', { ...runs[3], day: 1, survivors: 4 })).json();
    assert.equal(dup.rank, 4);
    assert.equal(dup.top.length, 5);
    assert.deepEqual(dup.top.map(r => [r.day, r.survivors, r.win, r.score, r.grade]), [
      [12, 4, true, 1037, 'S'],
      [15, 2, true, 715, 'A'],
      [22, 1, true, 608, 'A'],
      [30, 1, true, 420, 'B'],
      [15, 0, false, 48, 'D'],
    ]);
    const result = await (await fetch(`${BASE}/api/survival/leaderboard`)).json();
    assert.deepEqual(result.top, dup.top);
    assert.equal('id' in dup.top[0], false);

    const persisted = JSON.parse(await readFile(path.join(dataDir, 'survival-ranking.json'), 'utf8'));
    assert.equal(persisted.length, 6);
  });
});

describe('檐下安全屋（/house）', () => {
  it('目录跳转、2.5D 静态资源开放，说明文档与测试脚本不对外暴露', async () => {
    const redirect = await fetch(`${BASE}/house`, { redirect: 'manual' });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), '/house/');

    const page = await fetch(`${BASE}/house/`);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('cache-control'), 'no-cache');
    const html = await page.text();
    assert.match(html, /<title>檐下/);
    assert.match(html, /沪ICP备2026070595号-1/);

    for (const file of [
      'style.css', 'core.js', 'audio.js', 'art.js', 'cat.js', 'game.js', 'room.js', 'panorama.js',
      'assets/cabin-bedside-pan.webp', 'assets/cabin-wide.webp', 'assets/cabin-ceiling.webp', 'assets/cabin-duvet.webp',
      'assets/cabin-reading.webp', 'assets/cabin-reading-wide.webp', 'assets/cabin-music.webp', 'assets/cabin-music-wide.webp',
      'assets/cat-poses.webp', 'assets/lake-seasons.webp', 'assets/knit.webp',
    ]) {
      const res = await fetch(`${BASE}/house/${file}`, { method: 'HEAD' });
      assert.equal(res.status, 200, file);
      if (file.endsWith('.webp')) assert.equal(res.headers.get('content-type'), 'image/webp', file);
    }
    for (const blocked of [
      '/house/README.md', '/house/tests/core.test.mjs', '/house/assets/cabin-bedside.webp',
      '/house/assets/cabin-door.webp', '/house/assets/cabin-door-wide.webp',
    ]) {
      const res = await fetch(`${BASE}${blocked}`);
      assert.equal(res.status, 404, `${blocked} 不应可访问`);
    }
  });
});
