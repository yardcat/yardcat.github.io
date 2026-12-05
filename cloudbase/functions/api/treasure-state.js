const HOUR = 3600000;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
// [id, 单价, 星级]。星级按价格划分：1★ ≤11、2★ 12–19、3★ 20–34、4★ 35–59、5★ ≥60。
const loot = [
  ['pebble', 5, 1], ['bone', 8, 1], ['shell', 10, 1],
  ['glass', 12, 2], ['mahjong', 16, 2], ['medal', 12, 2],
  ['old-coin', 20, 3], ['amethyst', 30, 3], ['soup', 20, 3],
  ['jelly', 35, 4],
  ['lingerie', 60, 5], ['panties', 100, 5],
];
// 每一星的命中概率（%），同星级的物品平分这份概率。
const RARITY_SHARE = { 1: 40, 2: 30, 3: 15, 4: 10, 5: 5 };
const prices = Object.fromEntries(loot.map(([id, price]) => [id, price]));
const tierSize = new Map();
for (const [, , stars] of loot) tierSize.set(stars, (tierSize.get(stars) ?? 0) + 1);
const weightOf = stars => RARITY_SHARE[stars] / tierSize.get(stars);
const totalWeight = [...tierSize].reduce((sum, [stars]) => sum + RARITY_SHARE[stars], 0);
// 小卖部：花沙币买的一次性道具，买下的份数存在 goods 里。
const shop = { fireworks: 10, dogfood: 3 };

function initialState(legacy, now) {
  const count = (n, fallback) => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647 ? n : fallback;
  const items = {};
  for (const [id] of loot) {
    const quantity = count(legacy?.items?.[id], 0);
    if (quantity) items[id] = quantity;
  }
  const goods = {};
  for (const id of Object.keys(shop)) {
    const quantity = count(legacy?.goods?.[id], 0);
    if (quantity) goods[id] = quantity;
  }
  const anchor = legacy?.digRefilledAt;
  const digRefilledAt = Number.isSafeInteger(anchor) && anchor > 0 ? Math.min(anchor, now) : now;
  return { coins: count(legacy?.coins, 0), items, goods, digs: count(legacy?.digs, 6), digRefilledAt };
}

function snapshot(row, now) {
  const { digs, digRefilledAt } = row.state;
  const hours = Math.max(0, Math.floor((now - digRefilledAt) / HOUR));
  // goods 是后加的字段，老存档里没有，读出来补一个空对象。
  return { ...row.state, goods: row.state.goods ?? {}, digs: digs + hours, digRefilledAt: digRefilledAt + hours * HOUR, revision: row.revision };
}

async function operateTreasure(store, input) {
  const { ownerKey, action, revision, item } = input ?? {};
  const fail = (status, error) => ({ status, body: { error } });
  if (typeof ownerKey !== 'string' || !UUID.test(ownerKey)) return fail(400, '无法识别宝箱。');
  if (!['sync', 'dig', 'sell', 'buy', 'use'].includes(action)) return fail(400, '不支持这项宝箱操作。');
  if (action !== 'sync' && (!Number.isSafeInteger(revision) || revision < 0)) return fail(400, '缺少宝箱版本。');
  if (action === 'sell' && (typeof item !== 'string' || !Object.hasOwn(prices, item))) return fail(400, '没有这种宝物。');
  if ((action === 'buy' || action === 'use') && (typeof item !== 'string' || !Object.hasOwn(shop, item))) {
    return fail(400, '小卖部里没有这件东西。');
  }

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ownerKey));
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const now = Date.now();
  let row = await store.read(key);
  if (!row && action === 'sync') {
    await store.create(key, initialState(input.legacy, now));
    row = await store.read(key);
  }
  if (!row) return fail(409, '请重新打开宝箱。');
  const state = snapshot(row, now);
  state.goods ??= {};
  const reply = (status, current, extra) => ({ status, body: { treasure: current, prices, shop, serverTime: now, ...extra } });
  if (action === 'sync') return reply(200, state);
  const conflict = '宝箱已更新，请再试一次。';
  if (revision !== row.revision) return reply(409, state, { error: conflict });
  let found;
  let used;
  if (action === 'dig') {
    if (!state.digs) return reply(409, state, { error: '挖宝次数用完了。' });
    let roll = Math.random() * totalWeight;
    [found] = loot.find(([, , stars]) => (roll -= weightOf(stars)) < 0);
    state.digs -= 1;
    state.items[found] = (state.items[found] ?? 0) + 1;
  } else if (action === 'sell') {
    if (!state.items[item]) return reply(409, state, { error: '这件物品已经售出。' });
    if (--state.items[item] === 0) delete state.items[item];
    state.coins += prices[item];
  } else if (action === 'buy') {
    if (state.coins < shop[item]) return reply(409, state, { error: '沙币不够了，先去挖点宝物吧。' });
    state.coins -= shop[item];
    state.goods[item] = (state.goods[item] ?? 0) + 1;
  } else {
    if (!state.goods[item]) return reply(409, state, { error: '这一份已经用完了。' });
    if (--state.goods[item] === 0) delete state.goods[item];
    used = item;
  }
  const { revision: previous, ...values } = state;
  if (!await store.save(key, previous, values)) {
    return reply(409, snapshot(await store.read(key), Date.now()), { error: conflict });
  }
  return reply(200, { ...values, revision: previous + 1 }, { found, used });
}

module.exports = { operateTreasure };
