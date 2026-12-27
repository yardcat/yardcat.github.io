import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFishing } from '../server/_shared/fishing-state.js';
import { createTreasureStore } from '../server/_shared/store.js';
import { operateTreasure } from '../server/_shared/treasure-state.js';
import {
  BAIT_BY_ID, CATCH_COOLDOWN_MS, FISH_BY_ID, FISH_LIST, MAX_MEALS, MEAL_MS, ROD_BY_ID,
  canFeed, fishWeight, mealProgress, readFishing, tankCapacity, tankLength,
} from '../tree/fishing-rules.mjs';
import { scatterMeal, swim, syncSchool } from '../tree/tank-motion.mjs';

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

test('旧鱼缸仍可养八条，扩容逐级计费，重复确认和超额放鱼均不扣款', () => {
  const state = initial();
  const act = payload => applyFishing(state, payload, now);
  const put = () => act({ op: 'tank-in', id: 'crucian' });
  const upgrade = level => act({ op: 'tank-upgrade', level, price: 0 });
  state.growth.fishing = { bag: { crucian: 25 } };
  assert.equal(tankCapacity(readFishing(state.growth.fishing)), 8);
  for (let i = 0; i < 8; i++) assert.ok(put().event);
  assert.ok(put().error);
  assert.ok(upgrade(3).error);
  assert.ok(upgrade('2').error);
  assert.equal(state.coins, 1000);
  state.coins = 179;
  assert.ok(upgrade(2).error);
  assert.equal(state.coins, 179);
  state.coins = 2000;
  for (const [level, capacity, price] of [[2, 12, 180], [3, 16, 420], [4, 24, 880]]) {
    const before = state.coins;
    assert.equal(upgrade(level).event.fishing.cost, price);
    assert.equal(tankCapacity(state.growth.fishing), capacity);
    assert.ok(upgrade(level).error);
    for (let i = state.growth.fishing.tank.length; i < capacity; i++) assert.ok(put().event);
    assert.ok(put().error);
    assert.equal(state.coins, before - price);
  }
  assert.ok(upgrade(5).error);
  const data = readFishing(state.growth.fishing);
  assert.equal(data.tank.length, 24);
  assert.equal(new Set(data.tank.map(entry => entry.id)).size, 24);
  assert.equal(data.bag.crucian, 1);
  assert.equal(state.coins, 520);
});

test('投喂只作用于能进食的鱼，离线每餐最多长 5%，成年后不能继续叠加', () => {
  const state = initial();
  const feed = time => applyFishing(state, { op: 'tank-feed' }, time);
  assert.ok(feed(now).error);
  Object.assign(state.growth.fishing, { bag: { crucian: 3 }, bestLen: { crucian: 20 }, baits: { corn: 4 } });
  const put = { op: 'tank-in', id: 'crucian', len: 20 };
  applyFishing(state, put, now);
  applyFishing(state, put, now);
  assert.equal(feed(now).event.fishing.count, 2);
  assert.ok(feed(now + MEAL_MS - 1).error);
  const first = readFishing(state.growth.fishing).tank[0];
  assert.equal(tankLength(first, now), 20);
  assert.equal(mealProgress(first, now + MEAL_MS / 2), .5);
  assert.equal(tankLength(first, now + MEAL_MS / 2).toFixed(1), '20.5');
  assert.equal(tankLength(first, now + 10 * MEAL_MS), 21);
  assert.equal(canFeed(first, now + MEAL_MS), true);
  applyFishing(state, put, now + MEAL_MS / 2);
  assert.equal(feed(now + MEAL_MS / 2).event.fishing.count, 1);
  assert.equal(state.growth.fishing.tank[0].fedAt, now);
  for (let i = 1; i < MAX_MEALS; i++) {
    assert.equal(feed(now + (i + .5) * MEAL_MS).event.fishing.count, 3);
  }
  const end = now + (MAX_MEALS + 1) * MEAL_MS;
  assert.ok(feed(end).error);
  for (const entry of state.growth.fishing.tank) {
    assert.equal(tankLength(entry, end), 30);
    assert.equal(canFeed(entry, end), false);
  }
  assert.deepEqual(state.growth.fishing.bestLen, { crucian: 20 });
  assert.deepEqual(state.growth.fishing.baits, { corn: 4 });
  assert.equal(state.coins, 1000);
});

test('鱼桶保留投喂过的个体，钓获卡、同种鱼出售和全部卖出与成长记录同步', () => {
  const state = initial();
  state.growth.fishing.bag.crucian = 3;
  const act = (payload, time = now) => applyFishing(state, payload, time);
  const put = { op: 'tank-in', id: 'crucian' };
  const id = act({ ...put, len: 20 }).event.fishing.entry.id;
  act({ op: 'tank-feed' });
  act({ op: 'tank-out', id });
  assert.equal(state.growth.fishing.raised.length, 1);
  const fresh = act({ ...put, len: 22 }).event.fishing.entry;
  assert.notEqual(fresh.id, id);
  assert.equal(fresh.meals, undefined);
  act({ op: 'sell', id: 'crucian' });
  assert.equal(state.growth.fishing.raised[0].id, id);
  const time = now + MEAL_MS / 2;
  const restored = act(put, time).event.fishing.entry;
  assert.equal(restored.id, id);
  assert.equal(mealProgress(restored, time), .5);
  assert.equal(state.growth.fishing.raised.length, 0);
  act({ op: 'tank-out', id }, time);
  assert.equal(act({ op: 'sell-all' }, time).event.fishing.count, 1);
  assert.deepEqual(state.growth.fishing.raised, []);
  assert.equal(state.growth.fishing.tank[0].id, fresh.id);
});

test('满缸横竖屏切换保留鱼的身份，追食和巡游始终在水域内', () => {
  const entries = Array.from({ length: 24 }, (_, i) => {
    const fish = FISH_LIST[i % FISH_LIST.length];
    return { id: `f-${i + 1}`, species: fish.id, len: fish.lengthMax, meals: 10, fedAt: now - MEAL_MS };
  });
  let actors = syncSchool(entries, [], 16 / 9);
  for (const [w, h] of [[480, 270], [245, 529], [610, 212]]) {
    const first = actors[0];
    actors = syncSchool(entries, actors, w / h);
    assert.equal(actors[0], first);
    swim(actors, 0, w, h, now);
    const pellets = scatterMeal(actors, .5, .25);
    assert.equal(new Set(actors.map(fish => fish.food)).size, 24);
    for (let i = 0; i < 320; i++) {
      for (const food of pellets) food.age += 1 / 30;
      swim(actors, 1 / 30, w, h, now);
      for (const fish of actors) {
        assert.ok(fish.px > 0 && fish.px < w && fish.py > 0 && fish.py < h);
        assert.ok(fish.length > 0 && Number.isFinite(fish.yaw + fish.pitch + fish.thrust));
      }
    }
  }
});
