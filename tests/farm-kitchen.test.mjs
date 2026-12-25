import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFarm } from '../server/_shared/farm-state.js';
import { readGrowth } from '../server/_shared/growth-state.js';
import {
  CROPS, FARM_PRODUCTS, FEEDER_CAPACITY, FEEDER_PRICE, FRUIT_LIST, MEAT_YIELD, RANCH_ANIMALS,
  SOILS, animalReady, isCropUnlocked, plantingPlan, readFarm,
} from '../tree/farm-rules.mjs';
import {
  KITCHEN_PATIENCE, MEAL_PATIENCE, kitchenMealWindow, kitchenMood, kitchenQueue, kitchenRating, nextKitchenArrival, readKitchen,
} from '../tree/kitchen-rules.mjs';
import { computeStats } from '../tree/survival-rules.mjs';
import {
  createRushRound, rushAdvance, rushChop, rushFinishBurner, rushPickup, rushRecipe, rushServeDish,
  rushStartCook, rushTargetDish,
} from '../tree/kitchen-rush-engine.mjs';

const at = time => Date.parse(`2026-12-23T${time}:00+08:00`);
const NOW = at('08:30');
function makeState() {
  const state = { coins: 1000, digs: 0 };
  state.growth = readGrowth(state, NOW);
  return state;
}

test('土地按块永久购买，旧档补普通地，升级补差价，不能降级或改动已种的地', () => {
  const state = makeState();
  state.growth.farm = readFarm({ plots: [null, null] }, NOW);
  const buy = (soil, slot = 0) => applyFarm(state, { op: 'buy-soil', soil, slot }, NOW);
  assert.ok(state.growth.farm.soils.every(id => id === 'normal'));
  assert.ok(buy('gold').error);
  assert.ok(buy('black', -1).error);
  assert.ok(buy('black').event);
  assert.ok(buy('black').error);
  assert.ok(buy('silver').event);
  assert.ok(buy('black').error);
  assert.equal(state.coins, 1000 - SOILS.silver.price);
  assert.ok(applyFarm(state, { op: 'plant', slot: 0, crop: 'sapling' }, NOW).event);
  state.coins = 5000;
  assert.ok(buy('gold').error);
  assert.equal(state.coins, 5000);
  const ready = NOW + 3 * CROPS.sapling.growMs;
  assert.ok(applyFarm(state, { op: 'harvest', slot: 0 }, ready - 1).error);
  assert.ok(applyFarm(state, { op: 'harvest', slot: 0 }, ready).event);
  assert.equal(state.growth.materials.wood, 25);
  assert.equal(readGrowth(state, ready).farm.soils[0], 'silver');
});

test('混合土地按各自时长成熟，浇水只缩短一次剩余时间，分批收获增产作物与材料', () => {
  const state = makeState();
  state.coins = 5000;
  for (const [slot, soil] of ['black', 'silver', 'gold'].entries()) {
    assert.ok(applyFarm(state, { op: 'buy-soil', slot, soil }, NOW).event);
  }
  const { growMs, seedCost } = CROPS.sunflower;
  const before = state.coins;
  assert.ok(applyFarm(state, { op: 'plant-all', crop: 'sunflower' }, NOW).event);
  assert.equal(state.coins, before - seedCost * 9);
  assert.deepEqual(state.growth.farm.plots.map(p => (p.readyAt - NOW) / growMs), [2, 3, 4, 1, 1, 1, 1, 1, 1]);
  const later = NOW + growMs;
  assert.ok(applyFarm(state, { op: 'water', slot: 0 }, later).event);
  assert.ok(applyFarm(state, { op: 'water-all' }, later).event);
  assert.ok(applyFarm(state, { op: 'water-all' }, later).error);
  assert.deepEqual(state.growth.farm.plots.map(p => (p.readyAt - later) / growMs), [.75, 1.5, 2.25, 0, 0, 0, 0, 0, 0]);
  assert.ok(applyFarm(state, { op: 'harvest-all' }, later).event);
  assert.equal(state.growth.farm.products.sunflower, 6);
  assert.ok(applyFarm(state, { op: 'harvest-all' }, later + growMs * 2.25).event);
  assert.equal(state.growth.farm.products.sunflower, 6 + 3 + 5 + 8);
  assert.equal(state.growth.materials.flower, 6 + 3 + 5 + 8);
  assert.ok(state.growth.farm.plots.every(p => p === null));
});

test('一键播种仅填空地，未解锁、报价变化或余额不足都不扣款，土地时间叠加设施与温室', () => {
  const state = makeState();
  const sow = (crop, quote) => applyFarm(state, { op: 'plant-all', crop, quote }, NOW);
  assert.ok(sow('grape').error);
  const stale = plantingPlan(state.growth.farm, CROPS.wheat).quote;
  assert.ok(applyFarm(state, { op: 'plant', slot: 2, crop: 'carrot' }, NOW).event);
  assert.ok(applyFarm(state, { op: 'buy-soil', slot: 1, soil: 'black' }, NOW).event);
  const balance = 1000 - CROPS.carrot.seedCost - SOILS.black.price;
  assert.ok(sow('wheat', stale).error);
  assert.equal(state.coins, balance);
  const { quote, cost } = plantingPlan(state.growth.farm, CROPS.wheat);
  assert.equal(cost, 8 * CROPS.wheat.seedCost);
  state.coins = cost - 1;
  assert.ok(sow('wheat', quote).error);
  assert.equal(state.coins, cost - 1);
  assert.equal(state.growth.farm.plots.filter(Boolean).length, 1);
  state.growth.estate.upgrades.farm = 2;
  state.growth.entertainment.pocket.greenhouse = true;
  state.coins = cost;
  assert.ok(sow('wheat', quote).event);
  assert.equal(state.coins, 0);
  const plots = state.growth.farm.plots;
  assert.equal(plots[1].readyAt - NOW, Math.round(CROPS.wheat.growMs * 2 * .92 * .8));
  assert.equal(plots[2].crop, 'carrot');
  assert.equal(plots[2].readyAt - NOW, CROPS.carrot.growMs);
  assert.ok(sow('wheat').error);
});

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

test('牧场需先喂食，一餐只产一份，收取后离线也不会继续生产', () => {
  const state = makeState();
  state.growth.farm.products.wheat = 1;
  assert.ok(applyFarm(state, { op: 'buy-animal', id: 'hen' }, NOW).event);
  const [hen] = state.growth.farm.animals;
  const collect = { op: 'collect', id: hen.id };
  const feed = { op: 'feed-animal', id: hen.id };
  const later = NOW + 86400000;
  assert.equal(animalReady(hen, later), false);
  assert.match(applyFarm(state, collect, later).error, /喂食/);
  assert.ok(applyFarm(state, feed, later).event);
  assert.equal(state.growth.farm.products.wheat, undefined);
  const balance = 1000 - RANCH_ANIMALS.hen.cost;
  assert.equal(state.coins, balance);
  assert.match(applyFarm(state, feed, later).error, /吃饱/);
  const ready = later + RANCH_ANIMALS.hen.produceMs;
  assert.ok(applyFarm(state, collect, ready - 1).error);
  assert.ok(applyFarm(state, collect, ready).event);
  assert.equal(state.growth.farm.products.egg, 1);
  assert.ok(applyFarm(state, { op: 'collect-all' }, ready + 86400000).error);
  assert.ok(applyFarm(state, feed, ready + 86400000).event);
  assert.equal(state.coins, balance - 12);
});

test('满栏八种动物可一键喂食，缺钱时不扣小麦，已喂的动物不重复扣费', () => {
  const state = makeState();
  const specs = Object.values(RANCH_ANIMALS);
  state.coins = 5000;
  state.growth.farm.unlocked.animals = ['goose', 'pig'];
  for (const { id } of specs) assert.ok(applyFarm(state, { op: 'buy-animal', id }, NOW).event);
  assert.equal(state.growth.farm.animals.length, 8);
  assert.match(applyFarm(state, { op: 'buy-animal', id: 'cow' }, NOW).error, /最多养/);
  state.growth.farm.products.wheat = 3;
  state.coins = 59;
  const feed = { op: 'feed-all' };
  assert.ok(applyFarm(state, feed, NOW).error);
  assert.equal(state.growth.farm.products.wheat, 3);
  state.coins = 60;
  assert.ok(applyFarm(state, { ...feed, wheat: 8, coins: 0 }, NOW).error);
  assert.ok(applyFarm(state, feed, NOW).event);
  assert.equal(state.coins, 0);
  assert.ok(applyFarm(state, feed, NOW).error);
  assert.ok(applyFarm(state, { op: 'collect-all' }, NOW + 70 * 60000).event);
  for (const spec of specs) assert.equal(state.growth.farm.products[spec.productId], 1);
  assert.ok(state.growth.farm.animals.every(a => !a.fed && a.readyAt === null));
});

test('旧牧场保留待收取产物，暂停未喂食的倒计时，喂食后接续剩余时间', () => {
  const state = makeState();
  state.growth.farm = readFarm({ animals: [
    { kind: 'cow', id: 'a', fed: false, readyAt: NOW },
    { kind: 'sheep', id: 'b', fed: false, readyAt: NOW + 60000 },
    { kind: 'yak', id: 'c', fed: true, readyAt: NOW + 60000 },
  ] }, NOW);
  assert.ok(applyFarm(state, { op: 'collect-all' }, NOW + 60000).event);
  assert.deepEqual(state.growth.farm.products, { milk: 1, gooseEgg: 1 });
  assert.ok(applyFarm(state, { op: 'feed-animal', id: 'b' }, NOW + 60000).event);
  assert.equal(state.growth.farm.animals[1].readyAt, NOW + 120000);
});

test('旧牦牛与羊驼的编号、解锁、库存和计时迁到白鹅与小猪，重复读取不重复转换', () => {
  const farm = readFarm({
    animals: [
      { id: 'old-a', kind: 'yak', fed: true, readyAt: NOW + 1000 },
      { id: 'old-b', kind: 'alpaca', fed: false, readyAt: null },
    ],
    unlocked: { animals: ['yak', 'alpaca', 'pig'] },
    products: { yakMilk: 3, alpacaWool: 2, gooseEgg: 1 },
  }, NOW);
  assert.deepEqual(farm.animals.map(a => [a.id, a.kind]), [['old-a', 'goose'], ['old-b', 'pig']]);
  assert.equal(farm.animals[0].readyAt, NOW + 1000);
  assert.deepEqual(farm.unlocked.animals, ['goose', 'pig']);
  assert.deepEqual(farm.products, { gooseEgg: 4, truffle: 2 });
  assert.deepEqual(readFarm(farm, NOW), farm);
});

test('投喂机只消费装入的小麦，补粮、领养和收取会自动喂食，粮尽停产', () => {
  const state = makeState();
  const act = (op, args = {}, time = NOW) => applyFarm(state, { op, ...args }, time);
  state.growth.farm.products.wheat = 7;
  assert.ok(act('load-feeder', { amount: 1 }).error);
  assert.ok(act('buy-animal', { id: 'hen' }).event);
  assert.ok(act('buy-feeder').event);
  assert.ok(act('buy-feeder').error);
  assert.equal(state.coins, 1000 - RANCH_ANIMALS.hen.cost - FEEDER_PRICE);
  for (const amount of [-1, 0, 1.5, '3', 8, FEEDER_CAPACITY + 1]) {
    assert.ok(act('load-feeder', { amount }).error);
  }
  assert.equal(state.growth.farm.products.wheat, 7);
  assert.ok(act('load-feeder', { amount: 4 }).event);
  assert.equal(state.growth.farm.feeder.wheat, 3);
  assert.ok(act('buy-animal', { id: 'duck' }).event);
  const balance = state.coins;
  const [hen, duck] = state.growth.farm.animals;
  assert.ok(hen.fed && duck.fed);
  assert.equal(state.growth.farm.feeder.wheat, 2);
  assert.ok(act('collect', { id: hen.id }, hen.readyAt).event);
  assert.equal(state.growth.farm.feeder.wheat, 1);
  assert.ok(act('collect-all', {}, duck.readyAt).event);
  assert.equal(state.growth.farm.feeder.wheat, 0);
  assert.ok(act('collect-all', {}, NOW + 3600000).event);
  assert.ok(state.growth.farm.animals.every(a => !a.fed));
  assert.equal(state.growth.farm.products.wheat, 3);
  assert.equal(state.coins, balance);
});

test('所有动物都可出栏，结清成品并释放栏位，重试不重复产肉或触发续喂', () => {
  const state = makeState();
  state.growth.farm.feeder = { wheat: 6 };
  state.growth.farm.animals = Object.keys(RANCH_ANIMALS).map(kind => ({
    kind, id: kind, readyAt: kind === 'hen' ? NOW : NOW + 60000, fed: true,
  }));
  for (const id of Object.keys(RANCH_ANIMALS)) {
    const item = { op: 'slaughter', id };
    assert.ok(applyFarm(state, item, NOW).event);
    assert.ok(applyFarm(state, item, NOW).error);
  }
  assert.equal(state.growth.farm.animals.length, 0);
  assert.equal(state.growth.farm.feeder.wheat, 6);
  const meat = Object.values(MEAT_YIELD).reduce((sum, n) => sum + n, 0);
  assert.deepEqual(state.growth.farm.products, { egg: 1, meat });
});

test('牧场新菜按份扣蛋、山羊奶、鲜肉和松露，缺料不扣库存', () => {
  const state = makeState();
  state.growth.farm.products = { egg: 1, duckEgg: 1, goatMilk: 1, meat: 1, wheat: 1, truffle: 1 };
  const cook = id => applyFarm(state, { op: 'cook', id }, NOW);
  assert.ok(cook('gooseOmelet').error);
  for (const id of ['goatPudding', 'meatBun', 'truffleEgg']) assert.ok(cook(id).event);
  assert.deepEqual(state.growth.farm.products, {});
  assert.deepEqual(state.growth.kitchen.dishes, { goatPudding: 1, meatBun: 1, truffleEgg: 1 });
});

test('北京时间凌晨每三小时来一桌，八点起每小时整点来一桌', () => {
  const midnight = at('00:00');
  const previousDayLast = midnight - 60 * 60_000;
  const kitchen = { reviewedThrough: previousDayLast - 1 };
  assert.equal(nextKitchenArrival(previousDayLast), midnight);
  assert.deepEqual(kitchenQueue(kitchen, midnight).map(order => order.arrival), [previousDayLast, midnight]);
  assert.deepEqual(kitchenQueue(kitchen, at('00:15')).map(order => order.arrival), [previousDayLast, midnight]);
  for (const [from, to] of [['00:00', '03:00'], ['03:00', '06:00'], ['06:00', '08:00'], ['08:00', '09:00']]) {
    assert.equal(nextKitchenArrival(at(from)), at(to));
    assert.equal(kitchenQueue(kitchen, at(from)).at(-1).arrival, at(from));
    assert.equal(kitchenQueue(kitchen, at(to) - 1).at(-1).arrival, at(from));
    assert.equal(nextKitchenArrival(at(to) - 1), at(to));
  }
  assert.equal(kitchenQueue(kitchen, at('20:00')).length, 12);
});

test('来客依次点 1–3 道不重复的菜，等候会催菜并最终离店', () => {
  const kitchen = readKitchen({}, NOW);
  const recent = kitchenQueue(kitchen, NOW);
  assert.deepEqual(recent.map(order => order.arrival), [at('08:00'), NOW]);
  const orders = [...recent, kitchenQueue(kitchen, at('09:30')).at(-1)];
  assert.equal(orders.at(-1).arrival, at('09:00'));
  assert.deepEqual(orders.map(order => order.ids.length), [2, 3, 1]);
  for (const order of orders) assert.equal(new Set(order.ids).size, order.ids.length);
  const order = recent.at(-1);
  assert.equal(kitchenMood(order, NOW, false)[0], 'new');
  assert.equal(kitchenMood(order, NOW + 5 * 60_000, false)[0], 'waiting');
  assert.equal(kitchenMood(order, NOW + 12 * 60_000, false)[0], 'urge');
  assert.equal(kitchenMood(order, NOW + 13 * 60_000, true)[0], 'ready');
  assert.ok(!kitchenQueue(kitchen, NOW + KITCHEN_PATIENCE).some(current => current.slot === order.slot));
});

test('整桌上菜算好评，满 12 小时未上菜只记一次差评，旧档不追扣', () => {
  const start = readKitchen({ dishes: { fruitPie: 2 }, mealAfter: NOW + 3 * 86400000 }, NOW);
  assert.equal(kitchenRating(start), 5);
  const [served, waiting] = kitchenQueue(start, NOW);
  start.served.push(served.slot);
  start.total = 1;
  const before = readKitchen(start, waiting.expires - 1);
  assert.equal(before.badReviews, 0);
  assert.equal(kitchenQueue(before, waiting.expires - 1)[0].slot, waiting.slot);
  const after = readKitchen(before, waiting.expires);
  assert.equal(after.badReviews, 1);
  assert.equal(kitchenRating(after), 2.5);
  assert.deepEqual(readKitchen(after, waiting.expires), after);
  assert.equal(readKitchen(after, waiting.expires + 86400000).badReviews, 20);
  assert.equal(after.dishes.fruitPie, 2);
});

test('饭点来五桌，已上菜的桌不记差评，普通客人的等待期照旧', () => {
  const kitchen = readKitchen(undefined, at('11:30'));
  const queue = kitchenQueue(kitchen, at('12:09'));
  const meal = queue.filter(order => order.meal);
  assert.deepEqual(meal.map(order => order.arrival), ['12:00', '12:02', '12:04', '12:06', '12:08'].map(at));
  assert.equal(new Set(queue.map(order => order.slot)).size, queue.length);
  assert.ok(meal.every(order => order.expires - order.arrival === MEAL_PATIENCE));
  assert.ok(queue.some(order => order.arrival === at('11:00') && order.expires === at('23:00')));
  assert.equal(nextKitchenArrival(at('12:00'), kitchen), at('12:02'));
  assert.deepEqual(kitchenMealWindow(at('17:00')), { start: at('17:00'), end: at('17:10'), next: at('12:00') + 86400000 });
  assert.equal(kitchenMealWindow(at('17:10')).start, null);

  kitchen.served.push(meal[1].slot);
  const firstLate = readKitchen(kitchen, at('13:00'));
  assert.equal(firstLate.badReviews, kitchen.badReviews + 1);
  const allLate = readKitchen(firstLate, at('13:08'));
  assert.equal(allLate.badReviews, kitchen.badReviews + 4);
  assert.deepEqual(readKitchen(allLate, at('13:08')), allLate);
});

test('树果蛋糕同时核对采集、农场和牧场库存，缺料时不扣任何原料', () => {
  const state = makeState();
  state.growth.materials.fruit = 2;
  state.growth.farm.products = { wheat: 1 };
  const cook = { op: 'cook', id: 'berryCake' };
  assert.match(applyFarm(state, cook, NOW).error, /鲜牛奶/);
  assert.equal(state.growth.materials.fruit, 2);
  assert.equal(state.growth.farm.products.wheat, 1);
  state.growth.farm.products.milk = 1;
  assert.ok(applyFarm(state, cook, NOW).event);
  assert.equal(state.growth.materials.fruit, undefined);
  assert.deepEqual(state.growth.farm.products, {});
  assert.deepEqual(state.growth.kitchen.dishes, { berryCake: 1 });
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

  const [order] = kitchenQueue(state.growth.kitchen, NOW);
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

test('掌勺大作战：取料、连点切配、双灶看火、火候正好上菜和糊锅状态机', () => {
  const rng = () => 0.1;
  const state = createRushRound(rng);
  assert.equal(state.tickets.length, 2);
  assert.equal(state.tickets[0].dishes[0].id, state.signature);
  assert.equal(rushTargetDish(state).id, state.signature);
  assert.equal(rushChop(state).ok, false);
  assert.ok(rushPickup(state).ok);
  const meta = rushRecipe(state.board.dish);
  for (let i = 0; i < meta.chops - 1; i += 1) assert.equal(rushChop(state).event, 'chop');
  assert.equal(rushChop(state).event, 'chopped');
  assert.ok(rushStartCook(state).ok);
  const burner = state.burners[0];
  rushAdvance(state, burner.readyAt - state.elapsed, rng);
  assert.equal(state.burners[0].burnt, false);
  const taken = rushFinishBurner(state, 0);
  assert.equal(taken.ok, true);
  assert.equal(taken.perfect, true);
  assert.equal(state.pass.length, 1);
  const served = rushServeDish(state, 0);
  assert.equal(served.ok, true);
  assert.equal(served.completed, true);
  assert.equal(served.combo, 1);
  assert.ok(state.score > 0);
  assert.equal(state.tickets.length, 1);

  // 第二道菜留在灶上不管，过了焦糊时间会糊锅并清空连击。
  assert.ok(rushPickup(state).ok);
  const second = rushRecipe(state.board.dish);
  for (let i = 0; i < second.chops; i += 1) rushChop(state);
  assert.ok(rushStartCook(state).ok);
  const cooking = state.burners.find(Boolean);
  rushAdvance(state, cooking.burnAt - state.elapsed + 1, rng);
  assert.ok(state.burners.some(entry => entry?.burnt));
  assert.equal(state.combo, 0);
  assert.equal(state.burnt, 1);
});
