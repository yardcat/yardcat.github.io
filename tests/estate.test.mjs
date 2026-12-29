// 小院营造：设施升级、装饰、许愿池转盘与神秘商人的接口和规则。
import assert from 'node:assert/strict';
import test from 'node:test';

import { onRequest as treasure } from '../server/api/garden/treasure.js';
import {
  DECOR, ESTATE_PRICES, MERCHANT_OFFERS, UPGRADES, WHEEL_COST, WHEEL_REFRESH_COST, WHEEL_SIZE,
  merchantOffers, merchantPrice, merchantSlot, readEstate, upgradeCost, upgradeSpeed,
  wheelPrizes, wheelSlot,
} from '../tree/estate-rules.mjs';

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

async function callTreasure(kv, body) {
  const response = await treasure({ request: new Request('https://yard.example/api/garden/treasure', {
    method: 'POST', body: JSON.stringify(body),
  }), kv });
  return { status: response.status, body: await response.json() };
}

async function syncWithCoins(coins) {
  const kv = createKV();
  const synced = await callTreasure(kv, { action: 'sync', legacy: { coins } });
  assert.equal(synced.status, 200);
  return { kv, current: synced.body.treasure };
}

async function act(kv, current, item) {
  const result = await callTreasure(kv, { action: 'estate', revision: current.revision, item });
  if (result.status === 200) current.revision = result.body.treasure.revision;
  return result;
}

test('estate-rules: 升级费翻倍、速度逐级 +8%，最高 5 级', () => {
  assert.equal(upgradeCost('farm', 1), 300);
  assert.equal(upgradeCost('farm', 4), 2400);
  assert.equal(upgradeSpeed(1), 0);
  assert.equal(upgradeSpeed(5), 0.32);
  assert.equal(UPGRADES.farm.maxLevel, 5);
  assert.equal(UPGRADES.ranch.maxLevel, 5);
  assert.equal(readEstate(undefined).upgrades.farm, 1);
  assert.equal(readEstate({ upgrades: { farm: 99 } }).upgrades.farm, 5);
  assert.equal(readEstate({ upgrades: { ranch: 0 } }).upgrades.ranch, 1);
  assert.deepEqual(readEstate({ decor: { 'not-a-decor': 1 } }).decor, {});
});

test('estate-rules: 转盘与商人货架按时段确定性生成且不重复', () => {
  const prizes = wheelPrizes(100, 0);
  assert.equal(prizes.length, WHEEL_SIZE);
  assert.equal(new Set(prizes).size, WHEEL_SIZE);
  assert.deepEqual(wheelPrizes(100, 0), prizes);
  assert.notDeepEqual(wheelPrizes(100, 1), prizes);
  const offers = merchantOffers(50);
  assert.equal(offers.length, MERCHANT_OFFERS);
  assert.equal(new Set(offers.map(offer => offer.id)).size, MERCHANT_OFFERS);
  for (const offer of offers) assert.equal(offer.price, merchantPrice(offer.id));
  assert.equal(merchantPrice('panties'), 200);
});

test('estate-rules: 商人与转盘用的单价和宝箱出售价一致，商人是出售价的 2 倍', async () => {
  const kv = createKV();
  const synced = await callTreasure(kv, { action: 'sync', legacy: {} });
  for (const [id, price] of Object.entries(ESTATE_PRICES)) {
    assert.equal(price, synced.body.prices[id], id);
  }
  assert.equal(merchantPrice('panties'), 200);
  assert.equal(merchantPrice('liu-fried-rice'), 140);
});

test('estate: 默认没有装饰、设施 1 级；升级扣费并提高速度', async () => {
  const { kv, current } = await syncWithCoins(5000);
  assert.deepEqual(current.growth.estate.upgrades, { farm: 1, ranch: 1 });
  assert.deepEqual(current.growth.estate.decor, {});

  const up = await act(kv, current, { op: 'upgrade', id: 'farm' });
  assert.equal(up.status, 200);
  assert.equal(up.body.treasure.coins, 5000 - 300);
  assert.equal(up.body.treasure.growth.estate.upgrades.farm, 2);
  assert.match(up.body.growthEvent.message, /菜圃梯田.*2 级.*8%/);

  const again = await act(kv, current, { op: 'upgrade', id: 'farm' });
  assert.equal(again.body.treasure.coins, 5000 - 300 - 600);
  assert.equal(again.body.treasure.growth.estate.upgrades.farm, 3);

  const bad = await act(kv, current, { op: 'upgrade', id: 'nope' });
  assert.equal(bad.status, 409);
  assert.match(bad.body.error, /没有这项设施/);
  assert.equal(bad.body.treasure.growth.estate.upgrades.farm, 3, '失败不能改存档');
});

test('estate: 沙币不足时升级与装饰都不改存档', async () => {
  const { kv, current } = await syncWithCoins(100);
  const up = await act(kv, current, { op: 'upgrade', id: 'ranch' });
  assert.equal(up.status, 409);
  assert.match(up.body.error, /沙币不够升级牧场围栏（需要 300 沙币）/);
  const decor = await act(kv, current, { op: 'decor', id: 'street-lamp' });
  assert.equal(decor.status, 409);
  assert.match(decor.body.error, /沙币不够买暖光路灯（需要 180 沙币）/);
  const fresh = await callTreasure(kv, { action: 'sync', legacy: {} });
  assert.equal(fresh.body.treasure.coins, 100);
  assert.deepEqual(fresh.body.treasure.growth.estate.decor, {});
});

test('estate: 装饰只能买一次，买下后出现在存档里', async () => {
  const { kv, current } = await syncWithCoins(1000);
  const bought = await act(kv, current, { op: 'decor', id: 'mailbox' });
  assert.equal(bought.status, 200);
  assert.equal(bought.body.treasure.coins, 1000 - 90);
  assert.equal(bought.body.treasure.growth.estate.decor.mailbox, 1);
  assert.match(bought.body.growthEvent.message, /绿色邮筒/);

  const twice = await act(kv, current, { op: 'decor', id: 'mailbox' });
  assert.equal(twice.status, 409);
  assert.match(twice.body.error, /已经摆着绿色邮筒/);

  const unknown = await act(kv, current, { op: 'decor', id: 'spaceship' });
  assert.equal(unknown.status, 409);
  assert.ok(DECOR.every(item => item.price > 0 && item.x >= 0 && item.x <= 100 && item.y >= 0 && item.y <= 100));
});

test('estate: 转盘扣 60 沙币，中奖格由服务端决定并进宝箱', async () => {
  const { kv, current } = await syncWithCoins(1000);
  const slot = wheelSlot(Date.now());
  const spin = await act(kv, current, { op: 'wheel' });
  assert.equal(spin.status, 200);
  assert.equal(spin.body.treasure.coins, 1000 - WHEEL_COST);
  const info = spin.body.growthEvent.estate;
  assert.equal(info.kind, 'wheel');
  assert.equal(info.prizes.length, WHEEL_SIZE);
  assert.equal(info.prizes[info.index], info.id);
  assert.ok(spin.body.treasure.items[info.id] >= 1);
  assert.equal(spin.body.treasure.growth.estate.wheel.slot, wheelSlot(Date.now()));
  assert.equal(spin.body.treasure.growth.estate.wheel.spins, 1);
  assert.ok(slot <= wheelSlot(Date.now()));
});

test('estate: 刷新转盘花 20 沙币并换一批宝物', async () => {
  const { kv, current } = await syncWithCoins(1000);
  const before = wheelPrizes(wheelSlot(Date.now()), 0);
  const refresh = await act(kv, current, { op: 'wheel-refresh' });
  assert.equal(refresh.status, 200);
  assert.equal(refresh.body.treasure.coins, 1000 - WHEEL_REFRESH_COST);
  assert.equal(refresh.body.treasure.growth.estate.wheel.refresh, 1);
  const after = wheelPrizes(wheelSlot(Date.now()), 1);
  assert.notDeepEqual(after, before);
  const spin = await act(kv, current, { op: 'wheel' });
  const info = spin.body.growthEvent.estate;
  assert.equal(info.prizes[info.index], info.id);
  assert.ok(after.includes(info.id));
});

test('estate: 沙币不够转盘时报错且不扣费', async () => {
  const fifty = await syncWithCoins(50);
  const spin = await act(fifty.kv, fifty.current, { op: 'wheel' });
  assert.equal(spin.status, 409);
  assert.match(spin.body.error, /沙币不够转一次转盘（需要 60 沙币）/);
  const { kv, current } = await syncWithCoins(10);
  const lowSpin = await act(kv, current, { op: 'wheel' });
  assert.equal(lowSpin.status, 409);
  const refresh = await act(kv, current, { op: 'wheel-refresh' });
  assert.equal(refresh.status, 409);
  assert.match(refresh.body.error, /沙币不够刷新转盘（需要 20 沙币）/);
  const fresh = await callTreasure(kv, { action: 'sync', legacy: {} });
  assert.equal(fresh.body.treasure.coins, 10);
});

test('estate: 神秘商人按轮出售，每件只能买一次', async () => {
  const { kv, current } = await syncWithCoins(5000);
  const offers = merchantOffers(merchantSlot(Date.now()));
  const offer = offers[0];
  const buy = await act(kv, current, { op: 'merchant', id: offer.id });
  assert.equal(buy.status, 200);
  assert.equal(buy.body.treasure.coins, 5000 - offer.price);
  assert.ok(buy.body.treasure.items[offer.id] >= 1);
  assert.ok(buy.body.treasure.growth.estate.merchant.bought.includes(offer.id));

  const twice = await act(kv, current, { op: 'merchant', id: offer.id });
  assert.equal(twice.status, 409);
  assert.match(twice.body.error, /已经买过/);

  const notOffered = await act(kv, current, { op: 'merchant', id: 'pebble' });
  assert.equal(notOffered.status, 409);
  assert.match(notOffered.body.error, /没有带这件宝物/);
});

// 播种当天的雨会自动浇水，固定两个北京时间的正午，避免测试结果跟着运行日期变化。
for (const [day, rainy] of [['2026-12-28', false], ['2026-12-29', true]]) {
  test(`estate: 菜圃升级后新种的作物按缩短后的时间成熟（${rainy ? '雨天自动浇水' : '晴天'}）`, async t => {
    const now = Date.parse(day + 'T12:00:00+08:00');
    t.mock.method(Date, 'now', () => now);
    const { kv, current } = await syncWithCoins(5000);
    for (let i = 0; i < 2; i += 1) {
      const up = await act(kv, current, { op: 'upgrade', id: 'farm' });
      assert.equal(up.status, 200);
    }
    const planted = await callTreasure(kv, { action: 'farm', revision: current.revision, item: { op: 'plant', slot: 0, crop: 'wheat' } });
    assert.equal(planted.status, 200);
    const plot = planted.body.treasure.growth.farm.plots[0];
    assert.equal(plot.crop, 'wheat');
    assert.equal(Boolean(plot.byRain), rainy);
    const upgradedMs = Math.round(10 * 60000 * (1 - upgradeSpeed(3)));
    assert.equal(plot.readyAt - plot.plantedAt, rainy ? Math.round(upgradedMs * .75) : upgradedMs);
  });
}

test('estate: 缺少操作参数时返回 400，未知操作返回中文提示', async () => {
  const { kv, current } = await syncWithCoins(100);
  const missing = await callTreasure(kv, { action: 'estate', revision: current.revision });
  assert.equal(missing.status, 400);
  const unknown = await act(kv, current, { op: 'demolish' });
  assert.equal(unknown.status, 409);
  assert.match(unknown.body.error, /没有这项操作/);
});
