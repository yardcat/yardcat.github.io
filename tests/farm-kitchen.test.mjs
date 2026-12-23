import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFarm } from '../server/_shared/farm-state.js';
import { readGrowth } from '../server/_shared/growth-state.js';
import { CROPS, FARM_PRODUCTS, FRUIT_LIST, isCropUnlocked } from '../tree/farm-rules.mjs';
import { KITCHEN_INTERVAL, KITCHEN_PATIENCE, kitchenMood, kitchenOrder, kitchenQueue } from '../tree/kitchen-rules.mjs';
import { computeStats } from '../tree/survival-rules.mjs';

const NOW = 24_000 * KITCHEN_INTERVAL;
function makeState() {
  const state = { coins: 1000, digs: 0 };
  state.growth = readGrowth(state, NOW);
  return state;
}

test('每种水果都需解锁；旧存档已种的草莓仍可收获', () => {
  const state = makeState();
  for (const fruit of FRUIT_LIST) {
    assert.ok(fruit.unlockCost > 0);
    assert.ok(fruit.stamina || fruit.hp || fruit.mana);
    assert.ok(FARM_PRODUCTS[fruit.id]);
    assert.equal(isCropUnlocked(state.growth.farm, fruit.id), false);
  }
  state.growth.farm.plots[0] = { crop: 'strawberry', plantedAt: NOW - CROPS.strawberry.growMs, readyAt: NOW };
  assert.ok(applyFarm(state, { op: 'harvest', slot: 0 }, NOW).event);
  assert.equal(state.growth.farm.products.strawberry, 1);
  assert.match(applyFarm(state, { op: 'plant', slot: 0, crop: 'strawberry' }, NOW).error, /还没解锁/);
});

test('水果永久解锁后可播种、收获、食用，回复值来自果种配置', () => {
  const state = makeState();
  const { id, unlockCost, seedCost, growMs, stamina, hp, mana } = CROPS.tangerine;
  assert.ok(applyFarm(state, { op: 'unlock-crop', crop: id }, NOW).event);
  assert.match(applyFarm(state, { op: 'unlock-crop', crop: id }, NOW).error, /已经解锁/);
  assert.ok(applyFarm(state, { op: 'plant', slot: 0, crop: id }, NOW).event);
  assert.equal(state.coins, 1000 - unlockCost - seedCost);
  assert.ok(applyFarm(state, { op: 'harvest', slot: 0 }, NOW + growMs).event);
  const sv = state.growth.survival;
  const stats = computeStats(sv);
  Object.assign(sv, { stamina: 1, hp: 1, mana: 1 });
  assert.ok(applyFarm(state, { op: 'eat-product', id }, NOW + growMs).event);
  assert.equal(sv.stamina, Math.min(stats.maxStamina, 1 + stamina + stats.foodBonus));
  assert.equal(sv.hp, Math.min(stats.maxHp, 1 + hp));
  assert.equal(sv.mana, Math.min(stats.maxMana, 1 + mana));
  assert.equal(state.growth.farm.products[id], undefined);
});

test('来客按刻钟排队，点 1–3 道不重复的菜，等候会催菜并最终离店', () => {
  const recent = kitchenQueue({}, NOW);
  assert.equal(recent.length, 3);
  assert.deepEqual(recent.map(order => order.ids.length), [2, 3, 1]);
  for (const order of recent) assert.equal(new Set(order.ids).size, order.ids.length);
  const order = recent.at(-1);
  assert.equal(kitchenMood(order, NOW, false)[0], 'new');
  assert.equal(kitchenMood(order, NOW + 5 * 60_000, false)[0], 'waiting');
  assert.equal(kitchenMood(order, NOW + 12 * 60_000, false)[0], 'urge');
  assert.equal(kitchenMood(order, NOW + 13 * 60_000, true)[0], 'ready');
  assert.ok(!kitchenQueue({}, NOW + KITCHEN_PATIENCE).some(current => current.slot === order.slot));
});

test('菜谱校验整份用料，整桌结账只扣一次成品并发一次沙币', () => {
  const state = makeState();
  state.growth.farm.products = { wheat: 1, tangerine: 1 };
  assert.match(applyFarm(state, { op: 'cook', id: 'fruitSalad', fruit: 'tangerine' }, NOW).error, /还缺胡萝卜/);
  assert.match(applyFarm(state, { op: 'cook', id: 'fruitPlate', fruit: 'wheat' }, NOW).error, /水果/);
  assert.deepEqual(state.growth.farm.products, { wheat: 1, tangerine: 1 });
  assert.ok(applyFarm(state, { op: 'cook', id: 'fruitPie', fruit: 'tangerine' }, NOW).event);
  assert.deepEqual(state.growth.farm.products, {});
  assert.deepEqual(state.growth.kitchen.dishes, { fruitPie: 1 });

  const order = kitchenOrder(24_000 - 1);
  const serve = { op: 'serve', slot: order.slot };
  assert.match(applyFarm(state, serve, NOW).error, /菜还没齐/);
  assert.deepEqual(state.growth.kitchen.dishes, { fruitPie: 1 });
  for (const id of order.ids) state.growth.kitchen.dishes[id] = 2;
  assert.ok(applyFarm(state, serve, NOW).event);
  assert.match(applyFarm(state, serve, NOW).error, /已经结账/);
  assert.equal(state.coins, 1000 + order.price);
  assert.equal(readGrowth(state, NOW).kitchen.total, 1);
  for (const id of order.ids) assert.equal(state.growth.kitchen.dishes[id], 1);
  assert.deepEqual(readGrowth(state, NOW + KITCHEN_PATIENCE).kitchen.served, []);
});
