// 自建服务器的端到端测试：起一个真实进程，用 fetch 打 HTTP。
// 覆盖三件事：静态文件、gzip、四个接口的读写与乐观锁。
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
    for (const pathname of ['/AGENTS.md', '/server/server.mjs', '/edge-functions/api/garden.js', '/cloudbase/', '/tests/server.test.mjs', '/data/treasure.json']) {
      const response = await fetch(`${BASE}${pathname}`);
      assert.equal(response.status, 404, `${pathname} 不应可访问`);
    }
  });

  it('不带斜杠的目录跳转到带斜杠', async () => {
    const response = await fetch(`${BASE}/tree`, { redirect: 'manual' });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), '/tree/');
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
