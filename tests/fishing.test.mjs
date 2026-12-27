import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFishing } from '../server/_shared/fishing-state.js';
import { createTreasureStore } from '../server/_shared/store.js';
import { operateTreasure } from '../server/_shared/treasure-state.js';
import {
  BAIT_BY_ID, CATCH_COOLDOWN_MS, FISH_BY_ID, ROD_BY_ID, fishWeight, readFishing,
} from '../tree/fishing-rules.mjs';

const now = Date.parse('2026-12-27T12:00:00+08:00');
const initial = () => ({ coins: 1000, growth: { fishing: readFishing() } });
const basic = { op: 'cast', baitId: 'dough', rodId: 'bamboo' };

test('垂钓旧档保留钓获和鱼缸，默认有竹竿，没有免费鱼饵', () => {
  const tank = [{ id: 'f-4', species: 'crucian', len: 21.6, at: now }];
  const old = { total: 3, caught: { crucian: 3 }, bestLen: { crucian: 21.6 }, bag: { crucian: 2 }, tank, nextFishId: 5 };
  const data = readFishing(old);
  for (const [key, value] of Object.entries(old)) assert.deepEqual(data[key], value);
  assert.deepEqual(data.rods, ['bamboo']);
  assert.deepEqual(data.baits, {});
  const invalid = readFishing({ rods: ['jade', 'jade', 'fake'], rodId: 'gold', baitId: 'fake', baits: { dough: -1, worm: 2.5, fake: 99 } });
  assert.deepEqual(invalid.rods, ['bamboo', 'jade']);
  assert.equal(invalid.rodId, 'bamboo');
  assert.equal(invalid.baitId, 'dough');
  assert.deepEqual(invalid.baits, {});
});

test('按服务器标价购买并自动装上，切换不扣币，拒绝未拥有的装备和非法数量', () => {
  const state = initial();
  const act = item => applyFishing(state, item, now);
  for (const qty of [-1, 0, 2.5, 11, '5']) assert.ok(act({ op: 'buy-bait', id: 'shrimp', qty }).error);
  assert.ok(act({ op: 'equip-rod', id: 'maple' }).error);
  assert.ok(act({ op: 'equip-bait', id: 'corn' }).error);
  assert.ok(act({ op: 'buy-rod', id: 'unknown' }).error);
  assert.ok(act({ op: 'buy-bait', id: 'worm', qty: 5, price: 0 }).event);
  assert.ok(act({ op: 'buy-rod', id: 'jade', price: 0 }).event);
  assert.equal(state.coins, 855);
  assert.equal(state.growth.fishing.baitId, 'worm');
  assert.equal(state.growth.fishing.rodId, 'jade');
  assert.ok(act({ op: 'buy-rod', id: 'jade' }).error);
  assert.ok(act({ op: 'equip-rod', id: 'bamboo' }).event);
  assert.ok(act({ op: 'equip-rod', id: 'jade' }).event);
  assert.equal(state.coins, 855);
  state.coins = 1;
  assert.ok(act({ op: 'buy-bait', id: 'worm', qty: 10 }).error);
  assert.ok(act({ op: 'buy-rod', id: 'gold' }).error);
  assert.equal(state.coins, 1);
  assert.deepEqual(state.growth.fishing.baits, { worm: 5 });
});

test('不同鱼饵按稀有度叠加天气权重，鱼竿改变收线容差和扬竿时间', () => {
  const rainCarp = FISH_BY_ID.get('rainCarp');
  const dragon = FISH_BY_ID.get('goldenDragon');
  assert.equal(fishWeight(rainCarp, 'rain', BAIT_BY_ID.get('worm')), rainCarp.weight * 3 * 1.8);
  assert.equal(fishWeight(dragon, 'sunny', BAIT_BY_ID.get('shrimp')), dragon.weight * 4);
  assert.equal(fishWeight(dragon, 'sunny', BAIT_BY_ID.get('corn')), dragon.weight);
  const bamboo = ROD_BY_ID.get('bamboo');
  assert.ok(ROD_BY_ID.get('jade').radius > bamboo.radius);
  assert.ok(ROD_BY_ID.get('maple').biteMs > bamboo.biteMs);
  assert.ok(ROD_BY_ID.get('gold').loss < bamboo.loss);
});

test('每竿只消耗一份，跨设备换装不影响已抛出的竿，收竿不能重复领奖', () => {
  const state = initial();
  const act = (item, ms = 0) => applyFishing(state, item, now + ms);
  assert.ok(act(basic).error);
  assert.ok(act({ op: 'catch' }).error);
  act({ op: 'buy-bait', id: 'dough', qty: 1 });
  const a = act(basic).event.fishing.castId;
  assert.ok(act(basic).error);
  assert.equal(state.growth.fishing.total, 0);
  act({ op: 'buy-bait', id: 'corn', qty: 5 });
  act({ op: 'buy-rod', id: 'maple' });
  assert.ok(act(basic).error);
  const b = act({ op: 'cast', rodId: 'maple', baitId: 'corn' }).event.fishing.castId;
  assert.notEqual(a, b);
  assert.ok(act({ op: 'catch', castId: a }, CATCH_COOLDOWN_MS - 1).error);
  const first = act({ op: 'catch', castId: a, baitId: 'shrimp', rodId: 'gold' }, 4000).event.fishing;
  assert.equal(first.baitId, 'dough');
  assert.equal(first.rodId, 'bamboo');
  assert.ok(act({ op: 'catch', castId: a }, 8000).error);
  assert.equal(act({ op: 'catch', castId: b }, 8000).event.fishing.baitId, 'corn');
  assert.equal(state.growth.fishing.total, 2);
  assert.deepEqual(state.growth.fishing.baits, { corn: 4 });
  const expired = act({ op: 'cast', rodId: 'maple', baitId: 'corn' }, 9000).event.fishing;
  assert.ok(act({ op: 'catch', castId: expired.castId }, 700000).error);
  assert.deepEqual(state.growth.fishing.baits, { corn: 3 });
});

test('共享宝箱版本冲突不重复扣饵，普通快照和冲突响应不含收竿编号', async () => {
  const rows = new Map();
  const store = createTreasureStore({
    async get(key) { return rows.has(key) ? JSON.parse(rows.get(key)) : null; },
    async put(key, value) { rows.set(key, value); },
  });
  const sync = await operateTreasure(store, { action: 'sync', legacy: { coins: 50 } });
  const buy = await operateTreasure(store, { action: 'fishing', revision: sync.body.treasure.revision,
    item: { op: 'buy-bait', id: 'dough', qty: 5 } });
  assert.equal(buy.status, 200);
  assert.equal(buy.body.treasure.coins, 40);
  const item = { action: 'fishing', revision: buy.body.treasure.revision, item: basic };
  const cast = await operateTreasure(store, item);
  assert.equal(cast.status, 200);
  const { castId } = cast.body.growthEvent.fishing;
  assert.ok(castId);
  assert.equal(cast.body.treasure.fishingCasts, undefined);
  const duplicate = await operateTreasure(store, item);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.code, 'conflict');
  assert.ok(!JSON.stringify(duplicate.body).includes(castId));
  const fresh = await operateTreasure(store, { action: 'sync' });
  assert.ok(!JSON.stringify(fresh.body).includes(castId));
  assert.equal(fresh.body.treasure.growth.fishing.baits.dough, 4);
});
