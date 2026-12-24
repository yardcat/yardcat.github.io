// 用内存 KV 验证后院接口的读写行为。
import assert from 'node:assert/strict';
import test from 'node:test';

import { onRequest as garden } from '../server/api/garden.js';
import { onRequest as barrage } from '../server/api/garden/barrage.js';
import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { onRequest as comments } from '../server/api/comments.js';
import { seasonIndex, stockingCount } from '../tree/season-schedule.mjs';
import { BIN, SAFE } from '../doll/physics.mjs';
import { dollId } from '../tree/doll-rules.mjs';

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

function dollRoom(coins) {
  const kv = createKV();
  const post = body => call(treasure, kv, { method: 'POST', body }).then(read);
  const sync = () => post({ action: 'sync', withDoll: true, legacy: { coins, items: { 'doll-legendary-cat': 99 } } });
  const grab = (view, fields = {}) => post({
    action: 'doll-grab', revision: view.treasure.revision,
    item: { x: 0, z: -.145, turn: view.machine.turn, requestId: UUID_A, ...fields },
  });
  return { kv, post, sync, grab };
}

test('娃娃机：机柜持久化，客户端无法指定奖品，扣币与入库原子提交，重发与并发不重复扣费', async () => {
  const { post, sync, grab } = dollRoom(10);
  const { body: start } = await sync();
  assert.deepEqual(start.treasure.items, {});
  assert.equal(start.treasure.coins, 10);
  assert.deepEqual((await sync()).body.machine, start.machine);
  const expected = dollId(start.machine.pile.at(-1));
  const shots = await Promise.all([grab(start, { won: 'doll-legendary-cat', tier: 'legendary', price: 999 }), grab(start, { requestId: UUID_B })]);
  assert.deepEqual(shots.map(s => s.status).sort(), [200, 409]);
  const success = shots.find(s => s.status === 200).body;
  assert.equal(success.treasure.coins, 5);
  assert.equal(success.grab.won, expected);
  assert.deepEqual(success.treasure.items, { [expected]: 1 });
  assert.equal(success.machine.pile.length, 21);
  const requestId = shots[0].status === 200 ? UUID_A : UUID_B;
  const replay = await grab(start, { requestId });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.treasure.revision, success.treasure.revision);
  assert.deepEqual(replay.body.grab, success.grab);
  assert.equal((await grab(start, { requestId, x: 1 })).body.code, 'stock_changed');
  assert.equal((await grab(success, { requestId })).body.code, 'stock_changed');
  const stale = await grab(success, { turn: 0, requestId: requestId === UUID_A ? UUID_B : UUID_A });
  assert.equal(stale.body.code, 'stock_changed');
  const garden = (await post({ action: 'sync' })).body;
  assert.equal(garden.machine, undefined);
  assert.equal(garden.treasure.dollMachine, undefined);
  assert.deepEqual(garden.treasure.items, success.treasure.items);
  assert.equal(garden.treasure.coins, 5);
});

test('娃娃机：非法坐标不扣费、抓空和滑落各扣 5，余额不足不动库存', async () => {
  const { sync, grab } = dollRoom(14);
  const { body: start } = await sync();
  assert.equal((await grab(start, { x: 5 })).status, 400);
  assert.equal((await grab(start, { z: '0' })).status, 400);
  const { body: miss } = await grab(start, BIN);
  assert.equal(miss.treasure.coins, 9);
  assert.equal(miss.grab.won, null);
  const { body: slip } = await grab(miss, { requestId: UUID_B, x: SAFE + .1 });
  assert.equal(slip.treasure.coins, 4);
  assert.equal(slip.grab.won, null);
  assert.equal(slip.machine.pile.length, 22);
  const denied = await grab(slip);
  assert.equal(denied.status, 409);
  assert.equal(denied.body.code, 'insufficient');
  assert.deepEqual(denied.body.machine, slip.machine);
  assert.deepEqual(denied.body.treasure.items, {});
  assert.equal(denied.body.treasure.coins, 4);
});

test('娃娃机：抓完最后一只自动补满，普通、稀有、传说各按 20、50、100 出售且不能重复出售', async () => {
  for (const [tier, price] of [['normal', 20], ['rare', 50], ['legendary', 100]]) {
    const { kv, sync, post, grab } = dollRoom(5);
    const { body: start } = await sync();
    const row = JSON.parse(kv.map.get('treasure'));
    row.state.dollMachine.pile = [{ ...start.machine.pile.at(-1), id: 'cat', tier }];
    kv.map.set('treasure', JSON.stringify(row));
    const { body: win } = await grab(start);
    const item = `doll-${tier}-cat`;
    assert.equal(win.grab.won, item);
    assert.equal(win.treasure.coins, 0);
    assert.equal(win.treasure.items[item], 1);
    assert.ok(win.grab.refilled);
    assert.equal(win.machine.pile.length, 22);
    assert.deepEqual((await sync()).body.machine, win.machine);
    const { body: sold } = await post({ action: 'sell', revision: win.treasure.revision, item });
    assert.equal(sold.soldFor, price);
    assert.equal(sold.treasure.coins, price);
    assert.equal(sold.treasure.items[item], undefined);
    assert.equal((await post({ action: 'sell', revision: sold.treasure.revision, item })).status, 409);
  }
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
  // 离线期间的小铺差评已在 sync 结算，领袜子只增加本次奖励。
  assert.equal(second.body.treasure.coins, stock.coins + 50);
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

test('后院成长：旧箱补录、跨设备分工、秋千并发落成和首次心愿', async t => {
  const kv = createKV();
  let now = Date.parse('2026-12-18T23:58:00+08:00');
  t.mock.method(Date, 'now', () => now);
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  const sync = async () => (await operate({ action: 'sync', visitorHistory: 'paged' })).body.treasure;
  const grow = (state, item, ownerKey = UUID_A) => operate({
    action: 'growth', revision: state.revision, ownerKey, item: { day: state.growth.daily.day, ...item },
  });
  const wardrobe = { owned: ['dog-suit'], equipped: { dog: 'dog-suit' } };
  const mahjong = { ledger: ['private-round'] };
  const shashaMatch = { active: [{ id: 'private-match' }] };
  await kv.put('treasure', JSON.stringify({ revision: 9, state: {
    adopted: true, digs: 3, digRefilledAt: now, coins: 123, items: { pebble: 4 }, goods: {},
    wardrobe, mahjong, shashaMatch,
  } }));
  const original = await sync();
  assert.equal(original.growth.xp, 0);
  assert.deepEqual(original.growth.memories, []);
  assert.equal((await grow(original, { kind: 'build' })).status, 409);
  assert.equal((await grow(original, { kind: 'ride' })).status, 409);
  await grow(original, { kind: 'prepare', part: 'plank' });
  const yesterday = await sync();
  now += 3 * 60000;
  const today = await sync();
  assert.equal(today.growth.swing.plank, yesterday.growth.swing.plank);
  assert.equal(today.growth.daily.day, '2026-12-19');
  const second = await grow(today, { kind: 'prepare', part: 'rope' }, UUID_B);
  const ready = second.body.treasure;
  const results = await Promise.all([UUID_A, UUID_B].map(owner => grow(ready, { kind: 'build' }, owner)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const built = await sync();
  const again = await grow(built, { kind: 'build' });
  assert.equal(again.body.alreadyDone, true);
  assert.equal(again.body.treasure.revision, built.revision);
  assert.equal(built.growth.memories.filter(m => m.type === 'built').length, 1);
  const ride = await grow(built, { kind: 'ride' });
  assert.equal(ride.body.growthEvent.level, 2);
  assert.equal(ride.body.growthEvent.wish, 'swing');
  const played = ride.body.treasure;
  assert.equal((await grow(played, { kind: 'ride' }, UUID_B)).body.alreadyDone, true);
  now += 86400000;
  const next = await sync();
  assert.ok(next.growth.daily.wishes.includes('swing'));
  await grow(next, { kind: 'ride' });
  const final = await sync();
  assert.equal(final.growth.memories.filter(m => m.type === 'first-wish').length, 1);
  assert.equal(final.growth.memories.filter(m => m.type === 'first-ride').length, 1);
  assert.equal(played.coins, 123);
  assert.equal(final.coins, next.coins);
  assert.deepEqual(final.items, { pebble: 4 });
  assert.deepEqual(final.wardrobe, wardrobe);
  assert.equal(final.mahjong, undefined);
  assert.equal(final.shashaMatch, undefined);
  const { state } = await kv.get('treasure', 'json');
  assert.deepEqual(state.mahjong, mahjong);
  assert.deepEqual(state.shashaMatch, shashaMatch);
});

test('后院成长：陪伴按动物、动作和北京日期记账，旧请求不能替新一天领奖', async t => {
  const kv = createKV();
  let now = Date.parse('2026-12-18T23:59:59+08:00');
  t.mock.method(Date, 'now', () => now);
  const operate = async body => read(await call(treasure, kv, { method: 'POST', body }));
  let state = (await operate({ action: 'sync', legacy: { growth: { xp: 9000 }, goods: { fireworks: 1 } } })).body.treasure;
  assert.equal(state.growth.xp, 0);
  const { day, wishes } = state.growth.daily;
  assert.ok(wishes.includes('fireworks'));
  const care = async (pet, activity, stamp = day) => {
    const result = await operate({ action: 'growth', item: { kind: 'care', pet, activity, day: stamp }, revision: state.revision });
    state = result.body.treasure;
    return result;
  };
  assert.equal((await care('stranger', 'play')).status, 409);
  assert.equal((await care('dog', 'feed')).status, 409);
  for (const pet of ['dog', 'cat', 'panda', 'capybara', 'otter']) {
    await care(pet, 'pat');
    const revision = state.revision;
    assert.equal((await care(pet, 'pat')).body.alreadyDone, true);
    assert.equal(state.revision, revision);
    await care(pet, 'play');
    assert.equal(state.growth.bonds[pet], 10);
  }
  assert.deepEqual(state.growth.daily.done, [wishes[0]]);
  const used = await operate({ action: 'use', item: 'fireworks', revision: state.revision });
  assert.equal(used.body.growthEvent.wish, 'fireworks');
  assert.equal(used.body.treasure.goods.fireworks, undefined);
  now += 1000;
  state = (await operate({ action: 'sync' })).body.treasure;
  assert.equal((await care('dog', 'pat')).status, 409);
  assert.deepEqual(state.growth.daily.done, []);
  assert.equal(state.growth.bonds.dog, 10);
  await care('dog', 'pat', state.growth.daily.day);
  assert.equal(state.growth.bonds.dog, 15);
  assert.equal(state.growth.memories.filter(m => m.type === 'first-care').length, 5);
  assert.equal(state.growth.memories.filter(m => m.type === 'first-wish').length, 1);
});

async function sharedYard(t, initial = {}) {
  const kv = createKV();
  let now = Date.parse('2026-12-19T12:00:00+08:00');
  t.mock.method(Date, 'now', () => now);
  await kv.put('treasure', JSON.stringify({ revision: 1, state: {
    coins: 100, items: {}, goods: {}, adopted: true, digs: 3, digRefilledAt: now, ...initial,
  } }));
  const post = async body => read(await call(treasure, kv, { method: 'POST', body }));
  const sync = async () => (await post({ action: 'sync', withFeed: true })).body.treasure;
  const grow = (state, item) => post({ action: 'growth', revision: state.revision,
    item: { day: state.growth.daily.day, confirm: state.revision, ...item } });
  return { kv, grow, sync, advance: ms => { now += ms; } };
}

test('小铺跨设备并发补记差评，每条扣 30 沙币，余额不足不欠账', async t => {
  const { sync, advance, kv } = await sharedYard(t, { coins: 45, growth: { kitchen: { total: 3 } } });
  const start = await sync();
  assert.equal(start.growth.kitchen.badReviews, 0);
  assert.equal(start.growth.kitchen.total, 3);
  // 12:00 首次同步，沿用原先 11:30 和 12:00 两位客人。
  advance(11.5 * 3600000 - 1);
  assert.equal((await sync()).coins, 45);
  advance(1);
  for (const state of await Promise.all([sync(), sync()])) {
    assert.equal(state.coins, 15);
    assert.equal(state.growth.kitchen.badReviews, 1);
  }
  advance(30 * 60000);
  const after = await sync();
  assert.equal(after.coins, 0);
  assert.equal(after.growth.kitchen.badReviews, 2);
  const result = await read(await call(treasure, kv, { method: 'POST', body: {
    action: 'claim-stocking', revision: after.revision, item: after.stockingDue,
  } }));
  assert.equal(result.body.treasure.coins, 50);
  assert.equal((await sync()).coins, 50);
});

test('工坊核对预览版本和材料，两台设备只扣一次，收起不拆除', async t => {
  const { grow, sync } = await sharedYard(t, { items: { pebble: 8, shell: 3, glass: 1 } });
  const state = await sync();
  const make = { kind: 'craft', id: 'path' };
  assert.equal((await grow(state, { ...make, confirm: null })).status, 409);
  assert.equal((await grow(state, { ...make, id: 'chime' })).status, 409);
  assert.equal((await grow(state, { ...make, id: 'house', cost: {} })).status, 409);
  const pair = await Promise.all([grow(state, make), grow(state, make)]);
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 409]);
  const crafted = await sync();
  assert.deepEqual(crafted.items, { pebble: 3, shell: 3, glass: 1 });
  assert.equal(crafted.growth.xp, 15);
  assert.equal((await grow(crafted, make)).body.alreadyDone, true);
  const display = { kind: 'display', id: 'path', show: false };
  const hidden = (await grow(crafted, display)).body.treasure;
  assert.deepEqual(hidden.growth.hidden, ['path']);
  assert.equal((await grow(hidden, display)).body.alreadyDone, true);
  const restored = (await grow(hidden, { ...display, show: true })).body.treasure;
  assert.deepEqual(restored.growth.hidden, []);
  assert.deepEqual(restored.items, crafted.items);
  assert.equal(restored.growth.memories.filter(m => m.type === 'craft').length, 1);
});

test('银杏和四季只结算当日当季，花圃、伙伴与收藏跨季保存', async t => {
  const { grow, sync, advance } = await sharedYard(t, { growth: { xp: 40, bonds: { panda: 200 } } });
  let state = await sync();
  const step = async (kind, id) => {
    const result = await grow(state, { kind, id });
    assert.equal(result.status, 200);
    state = result.body.treasure;
    return result.body;
  };
  await step('tree', 'wood');
  assert.ok((await step('tree', 'wood')).alreadyDone);
  assert.equal(state.growth.materials.wood, 3);
  await step('craft', 'plot');
  await step('plot', 'pink');
  await step('help', 'panda');
  assert.equal(state.growth.plot.stage, 2);
  await step('plot', 'harvest');
  assert.ok((await step('plot', 'harvest')).alreadyDone);
  assert.ok((await step('plot', 'gold')).alreadyDone);
  assert.equal(state.growth.materials.flower, 4);
  assert.equal((await grow(state, { kind: 'explore', id: 'frog' })).status, 409);
  await step('explore', 'snow');
  assert.ok((await step('explore', 'snow')).alreadyDone);
  const winter = state.growth.daily.day;
  advance(2 * 86400000);
  state = await sync();
  assert.equal((await grow(state, { kind: 'tree', id: 'wood', day: winter })).status, 409);
  assert.equal((await grow(state, { kind: 'tree', id: 'wrap' })).status, 409);
  await step('plot', 'gold');
  await step('explore', 'frog');
  assert.equal(state.growth.collection.snow.count, 1);
  assert.equal(state.growth.collection.frog.count, 1);
  assert.equal(state.growth.materials.crystal, 2);
  assert.equal(state.growth.treeCare, 1);
});

test('访客委托只能按真实来访推进，错过整点仍能接续', async t => {
  const { grow, sync, advance } = await sharedYard(t, { growth: { materials: { wood: 2, fruit: 1 } } });
  await sync();
  advance(7 * 3600000);
  let state = await sync();
  const chapter = state => ({ kind: 'chapter', id: 'wukong', chapter: state.growth.friends.wukong.chapter,
    slot: state.growth.friends.wukong.slot });
  const first = await grow(state, chapter(state));
  state = first.body.treasure;
  assert.equal(state.growth.friends.wukong.chapter, 1);
  assert.ok((await grow(state, chapter(state))).body.alreadyDone);
  assert.equal(state.growth.materials.wood, 2);
  advance(8 * 3600000);
  state = await sync();
  const last = (await grow(state, chapter(state))).body.treasure;
  assert.equal(last.growth.friends.wukong.affinity, 20);
  assert.equal(last.growth.friends.wukong.chapter, 2);
  assert.equal(last.growth.materials.wood, undefined);
});

test('共享胶囊在北京零点前连冲突响应都不含正文，合影冻结当时的穿搭', async t => {
  const { kv, grow, sync, advance } = await sharedYard(t, {
    wardrobe: { owned: ['dog-suit'], equipped: { dog: 'dog-suit' } },
  });
  const state = await sync();
  const capsule = { kind: 'album', type: 'capsule', id: UUID_A, date: '2026-12-20', text: '留给明天的一封信' };
  assert.equal((await grow(state, { ...capsule, date: '2026-12-19' })).status, 409);
  assert.equal((await grow(state, { ...capsule, date: '2027-02-29' })).status, 409);
  const sealed = await grow(state, capsule);
  assert.equal(sealed.status, 200);
  assert.ok(!JSON.stringify(sealed.body).includes(capsule.text));
  assert.ok(!JSON.stringify((await grow(state, capsule)).body).includes(capsule.text));
  const before = await sync();
  assert.equal(before.growth.album[0].text, undefined);
  assert.equal((await grow(before, capsule)).body.alreadyDone, true);
  const shot = await grow(before, { kind: 'album', type: 'photo', id: UUID_B, period: 'noon', text: '冬日' });
  assert.equal(shot.body.treasure.growth.album[0].outfits.dog, 'dog-suit');
  assert.equal((await kv.get('treasure', 'json')).state.growth.album[1].text, capsule.text);
  advance(12 * 3600000 - 1);
  assert.equal((await sync()).growth.album[1].text, undefined);
  advance(1);
  assert.equal((await sync()).growth.album[1].text, capsule.text);
});
