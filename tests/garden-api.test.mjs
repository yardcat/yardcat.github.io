// 用内存 KV 验证后院接口的读写行为。
import assert from 'node:assert/strict';
import test from 'node:test';

import { onRequest as garden } from '../server/api/garden.js';
import { onRequest as barrage } from '../server/api/garden/barrage.js';
import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { onRequest as comments } from '../server/api/comments.js';
import { seasonIndex, stockingCount } from '../tree/season-schedule.mjs';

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
  return handler({ request: new Request(`https://yard.example${url}`, init), kv });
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

test('barrage: 写入幂等，最多保留最新 100 条', async () => {
  const kv = createKV();
  await call(barrage, kv, { method: 'POST', body: { id: UUID_A, text: '第一次' } });
  const repeat = await read(await call(barrage, kv, { method: 'POST', body: { id: UUID_A, text: '第一次' } }));
  assert.equal(repeat.status, 201);

  const list = await read(await call(barrage, kv));
  assert.equal(list.body.messages.length, 1, '同 id 不应重复入库');

  for (let i = 0; i < 110; i += 1) {
    const id = `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`;
    await call(barrage, kv, { method: 'POST', body: { id, text: `m${i}` } });
  }
  const capped = await read(await call(barrage, kv));
  assert.equal(capped.body.messages.length, 100);
  assert.equal(capped.body.messages[0].text, 'm109');
  assert.equal(capped.body.messages.at(-1).text, 'm10');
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

test('treasure: 树木装扮按价格购买并可共享切换', async () => {
  const kv = createKV();
  const synced = await read(await call(treasure, kv, { method: 'POST', body: { action: 'sync', legacy: { coins: 20000 } } }));
  let current = synced.body.treasure;
  for (const [item, price] of [['tree-maple', 500], ['tree-cherry', 1000], ['tree-money', 2000], ['tree-gold', 5000], ['tree-ginseng', 10000]]) {
    assert.equal(synced.body.skinShop[item].price, price);
    const result = await read(await call(treasure, kv, { method: 'POST', body: { action: 'buy-skin', revision: current.revision, item } }));
    assert.equal(result.status, 200);
    assert.equal(result.body.treasure.coins, current.coins - price);
    assert.equal(result.body.treasure.wardrobe.equipped.tree, item);
    current = result.body.treasure;
  }
  const original = await read(await call(treasure, kv, { method: 'POST', body: { action: 'equip-skin', revision: current.revision, item: 'tree-default' } }));
  assert.equal(original.status, 200);
  assert.equal(original.body.treasure.wardrobe.equipped.tree, undefined);
  const worn = await read(await call(treasure, kv, { method: 'POST', body: { action: 'equip-skin', revision: original.body.treasure.revision, item: 'tree-maple' } }));
  assert.equal(worn.status, 200);
  assert.equal(worn.body.treasure.coins, 1500);
  assert.equal(worn.body.treasure.wardrobe.equipped.tree, 'tree-maple');
});

test('四季按北京时间周一轮换，首个冬季延续至 12 月 20 日', () => {
  const monday = Date.parse('2026-12-14T00:00:00+08:00');
  const week = 7 * 86400000;
  assert.equal(seasonIndex(monday - 1), 0);
  assert.equal(seasonIndex(monday + week - 1), 0);
  assert.deepEqual([0, 1, 2, 3, 4].map(i => seasonIndex(monday + i * week)), [0, 1, 2, 3, 0]);
});

test('圣诞袜每双只给 50 沙币，离线累积，非冬季暂停', async t => {
  const kv = createKV();
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  let now = Date.parse('2026-12-19T18:00:00+08:00');
  t.mock.method(Date, 'now', () => now);
  const sync = async () => (await operate({ action: 'sync' })).body.treasure;
  const claim = (state, item = state.stockingDue) => operate({ action: 'claim-stocking', revision: state.revision, item });
  const start = await sync();
  const first = await claim(start);
  assert.equal(first.body.treasure.coins, start.coins + 50);
  now += 12 * 3600000 - 1;
  assert.equal((await claim(await sync())).body.code, 'stocking-unavailable');
  now += 1;
  assert.equal(stockingCount((await sync()).stockingDue, now), 1);
  now += 12 * 3600000;
  const stock = await sync();
  assert.equal(stockingCount(stock.stockingDue, now), 2);
  const second = await claim(stock);
  assert.equal(second.body.treasure.coins, start.coins + 100);
  assert.equal((await claim(second.body.treasure, stock.stockingDue)).body.code, 'stocking-unavailable');
  now = Date.parse('2026-12-21T00:00:00+08:00');
  assert.equal((await claim(await sync())).body.code, 'stocking-unavailable');
  now = Date.parse('2027-01-11T00:00:00+08:00');
  assert.equal(stockingCount((await sync()).stockingDue, now), 1);
  now += 6 * 3600000;
  assert.equal(stockingCount((await sync()).stockingDue, now), 2);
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

test('treasure: 柳随风每次留一件固定礼物，领取后可以按单件价格出售', async t => {
  const kv = createKV();
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  const prices = {
    'liu-integrity': 80,
    'liu-peanut-cake': 40,
    'liu-fried-rice': 70,
    'liu-keyboard': 32,
    'liu-lamb-noodles': 45,
  };
  const firstHour = Date.parse('2026-12-06T05:00:00Z');
  const hour = 60 * 60 * 1000;
  let now = firstHour;
  t.mock.method(Date, 'now', () => now);
  const collected = new Set();
  for (let visit = 0; visit < 12; visit += 1) {
    now = firstHour + visit * 6 * hour;
    const { body } = await operate({ action: 'sync' });
    assert.equal(body.visitor.id, 'liu-suifeng');
    const { gift, slot } = body.visitor;
    assert.equal(gift.collection, 'items');
    assert.equal(body.prices[gift.id], prices[gift.id]);
    const group = body.treasureSets.find(set => set.id === 'liu-memories');
    assert.equal(group.name, '柳随风的思念');
    assert.equal(group.price, 534);
    assert.deepEqual(group.items, Object.keys(prices));
    const repeat = await operate({ action: 'sync' });
    assert.deepEqual(repeat.body.visitor.gift, gift);
    if (collected.has(gift.id)) continue;
    collected.add(gift.id);

    const won = await operate({ action: 'claim-visitor', revision: body.treasure.revision, item: slot });
    assert.equal(won.status, 200);
    assert.equal(won.body.treasure.items[gift.id], 1);
    assert.equal(won.body.visitor.gift, null);
    const duplicate = await operate({ action: 'claim-visitor', revision: won.body.treasure.revision, item: slot });
    assert.equal(duplicate.body.code, 'gift-unavailable');
    const sold = await operate({ action: 'sell', revision: won.body.treasure.revision, item: gift.id });
    assert.equal(sold.status, 200);
    assert.equal(sold.body.soldFor, prices[gift.id]);
  }
  assert.deepEqual(collected, new Set(Object.keys(prices)));
});

test('treasure: 柳随风的思念按双倍总价出售，每次只扣一套', async () => {
  const kv = createKV();
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  const items = { 'liu-integrity': 2, 'liu-peanut-cake': 1, 'liu-fried-rice': 1, 'liu-keyboard': 1, 'liu-lamb-noodles': 1 };
  const { body } = await operate({ action: 'sync', legacy: { coins: 10, items } });
  const sell = { action: 'sell-set', item: 'liu-memories' };
  const sold = await operate({ ...sell, revision: body.treasure.revision });
  assert.equal(sold.status, 200);
  assert.equal(sold.body.soldFor, 534);
  assert.equal(sold.body.treasure.coins, 544);
  assert.deepEqual(sold.body.treasure.items, { 'liu-integrity': 1 });
  const incomplete = await operate({ ...sell, revision: sold.body.treasure.revision });
  assert.equal(incomplete.status, 409);
  assert.equal(incomplete.body.treasure.coins, 544);
});

test('treasure: 首屏只返回待领摘要，旧礼物可翻页和领取', async t => {
  const kv = createKV();
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  const hour = 3600000;
  let now = Date.parse('2026-12-06T05:00:00Z');
  t.mock.method(Date, 'now', () => now);
  await operate({ action: 'sync' });
  for (let day = 0; day < 7; day += 1) {
    now += 24 * hour;
    await operate({ action: 'sync' });
  }
  const { body } = await operate({ action: 'sync', visitorHistory: 'paged' });
  assert.equal(Object.hasOwn(body.treasure, 'visitorLog'), false);
  assert.equal(body.visitSummary.pending.length, 2);
  assert.ok(body.visitSummary.pendingCount > 24);
  const legacy = await operate({ action: 'sync' });
  assert.equal(legacy.body.treasure.visitorLog.length, 24);

  const collected = new Set();
  let cursor;
  let oldestGift;
  do {
    const page = await operate({ action: 'visits', before: cursor });
    assert.equal(page.status, 200);
    assert.ok(page.body.visits.length <= 24);
    for (const visit of page.body.visits) {
      assert.ok(cursor === undefined || visit.slot < cursor);
      assert.equal(collected.has(visit.slot), false);
      collected.add(visit.slot);
      assert.equal(Boolean(visit.gift), visit.id === 'liu-suifeng');
      if (visit.gift && !visit.claimed) oldestGift = visit;
    }
    cursor = page.body.nextBefore;
  } while (cursor !== null);
  const stored = JSON.parse(kv.map.get('treasure')).state.visitorLog;
  assert.equal(collected.size, stored.length);
  assert.ok(oldestGift.slot < legacy.body.treasure.visitorLog.at(-1).slot);
  assert.equal((await operate({ action: 'visits', before: -1 })).status, 400);

  const claimed = await operate({ action: 'claim-visitor', revision: body.treasure.revision, item: oldestGift.slot, visitorHistory: 'paged' });
  assert.equal(claimed.status, 200);
  assert.deepEqual(claimed.body.claimed, oldestGift.gift);
  assert.equal(claimed.body.visitSummary.pendingCount, body.visitSummary.pendingCount - 1);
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
