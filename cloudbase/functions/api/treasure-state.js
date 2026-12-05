const HOUR = 3600000;
const MAX = 2147483647;
const VISIT_INTERVAL = 60000;
const VISIT_GRACE = 22000;
const VISITORS = [
  { id: 'wukong', gift: { id: 'peach', collection: 'goods' } },
  { id: 'daiyu' },
  { id: 'guanyu', gift: { id: 'old-coin', collection: 'items' }, cooldown: HOUR / VISIT_INTERVAL },
  { id: 'gojo' },
  { id: 'naruto', gift: { id: 'ninja-ramen', collection: 'goods' } },
];
const giftGoods = new Set(VISITORS.filter(({ gift }) => gift?.collection === 'goods').map(({ gift }) => gift.id));
// 宝箱是全院共用的一份：所有设备读写同一行，不再按访客标识各存一份。
const SHARED_OWNER = 'garden-shared';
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
const shop = {
  fireworks: 10,
  dogfood: 3,
  megaphone: 6,
  'milk-tea': 5,
  'luck-spray': 7,
  'sunset-battery': 8,
  'crying-horse': 5,
  'sigh-pinwheel': 4,
  'flower-hack': 8,
};

function count(value, fallback = 0) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX ? value : fallback;
}

// 把任意来源（老存档 / 云端旧行）读成统一形状。
function readState(value, now) {
  const items = {};
  for (const [id] of loot) {
    const quantity = count(value?.items?.[id]);
    if (quantity) items[id] = quantity;
  }
  const goods = {};
  for (const id of Object.keys(shop)) {
    const quantity = count(value?.goods?.[id]);
    if (quantity) goods[id] = quantity;
  }
  const anchor = value?.digRefilledAt;
  return {
    coins: count(value?.coins),
    items,
    goods,
    digs: value?.digs === undefined ? 6 : count(value.digs),
    digRefilledAt: Number.isSafeInteger(anchor) && anchor > 0 ? Math.min(anchor, now) : now,
  };
}

// 首次建共用宝箱时把各设备的历史数据并成一份：每项取最大值，挖掘次数按已补满的算。
function mergeStates(states, now) {
  const merged = { coins: 0, items: {}, goods: {}, digs: 0, digRefilledAt: now, adopted: true };
  for (const state of states) {
    merged.coins = Math.max(merged.coins, state.coins);
    const available = state.digs + Math.max(0, Math.floor((now - state.digRefilledAt) / HOUR));
    merged.digs = Math.max(merged.digs, available);
    for (const [id, quantity] of Object.entries(state.items)) {
      merged.items[id] = Math.max(merged.items[id] ?? 0, quantity);
    }
    for (const [id, quantity] of Object.entries(state.goods)) {
      merged.goods[id] = Math.max(merged.goods[id] ?? 0, quantity);
    }
  }
  return merged;
}

// 合并本地老存档 + 云端历史上按访客分开的那些行。
async function adopt(store, legacy, now, extra = []) {
  const states = [readState(legacy, now), ...extra];
  try {
    for (const row of await store.list()) states.push(readState(row.state, now));
  } catch { /* 读不到旧行就只用本地存档建。 */ }
  return mergeStates(states, now);
}

function snapshot(row, now) {
  const { digs, digRefilledAt } = row.state;
  const hours = Math.max(0, Math.floor((now - digRefilledAt) / HOUR));
  // goods 是后加的字段，老存档里没有，读出来补一个空对象。
  return { ...row.state, goods: row.state.goods ?? {}, digs: digs + hours, digRefilledAt: digRefilledAt + hours * HOUR, revision: row.revision };
}

function visitAt(state, slot) {
  const { id, gift, cooldown = 1 } = VISITORS[slot % VISITORS.length];
  const lastClaim = state.visitorClaims?.[id] ?? -Infinity;
  return { id, slot, endsAt: (slot + 1) * VISIT_INTERVAL, gift: slot - lastClaim >= cooldown ? gift ?? null : null };
}

async function operateTreasure(store, input) {
  const { action, revision, item } = input ?? {};
  const fail = (status, error, extra) => ({ status, body: { error, ...extra } });
  if (!['sync', 'dig', 'sell', 'buy', 'use', 'claim-visitor'].includes(action)) return fail(400, '不支持这项宝箱操作。');
  if (action !== 'sync' && (!Number.isSafeInteger(revision) || revision < 0)) return fail(400, '缺少宝箱版本。');
  if (action === 'sell' && (typeof item !== 'string' || !Object.hasOwn(prices, item))) return fail(400, '没有这种宝物。');
  if (action === 'buy' && (typeof item !== 'string' || !Object.hasOwn(shop, item))) return fail(400, '小卖部里没有这件东西。');
  if (action === 'use' && (typeof item !== 'string' || (!Object.hasOwn(shop, item) && !giftGoods.has(item)))) return fail(400, '没有这种道具。');
  if (action === 'claim-visitor' && (!Number.isSafeInteger(item) || item < 0)) return fail(400, '找不到这次拜访。');

  const now = Date.now();
  let row = await store.read(SHARED_OWNER);
  if (!row) {
    if (action !== 'sync') return fail(409, '请重新打开宝箱。');
    await store.create(SHARED_OWNER, await adopt(store, input.legacy, now));
    row = await store.read(SHARED_OWNER);
  } else if (action === 'sync' && !row.state.adopted) {
    // 上线共用宝箱后的第一次同步：把各设备分开存的历史数据并进来，只做一次。
    const merged = await adopt(store, input.legacy, now, [readState(row.state, now)]);
    if (await store.save(SHARED_OWNER, row.revision, merged)) {
      row = { revision: row.revision + 1, state: merged };
    } else {
      row = await store.read(SHARED_OWNER);
    }
  }
  if (!row) return fail(409, '请重新打开宝箱。');
  const state = snapshot(row, now);
  state.goods ??= {};
  const slot = Math.floor(now / VISIT_INTERVAL);
  const reply = (status, current, extra) => ({
    status,
    body: { treasure: current, prices, shop, serverTime: now, visitor: visitAt(current, slot), ...extra },
  });
  if (action === 'sync') return reply(200, state);
  const conflict = '宝箱已更新，请再试一次。';
  // code 让前端认出这是版本冲突，可以自动拉最新版本重试；别的 409 是真做不了。
  if (revision !== row.revision) return reply(409, state, { error: conflict, code: 'conflict' });
  let found;
  let used;
  let claimed;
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
  } else if (action === 'claim-visitor') {
    // 上一轮留一点时间给在换场前已经点下去的领取请求。
    if (item !== slot && (item !== slot - 1 || now - slot * VISIT_INTERVAL >= VISIT_GRACE)) {
      return reply(409, state, { code: 'visit-ended', error: '这位客人的礼物已经收走啦。' });
    }
    const visit = visitAt(state, item);
    if (!visit.gift) return reply(409, state, { code: 'gift-unavailable', error: '这份访客礼物已经领过啦。' });
    const { id, collection } = visit.gift;
    const quantity = state[collection][id] ?? 0;
    if (quantity >= MAX) return reply(409, state, { error: '这件礼物已经放不下了。' });
    state[collection] = { ...state[collection], [id]: quantity + 1 };
    state.visitorClaims = { ...state.visitorClaims, [visit.id]: item };
    claimed = visit.gift;
  } else {
    if (!state.goods[item]) return reply(409, state, { error: '这一份已经用完了。' });
    if (--state.goods[item] === 0) delete state.goods[item];
    used = item;
  }
  const { revision: previous, ...values } = state;
  if (!await store.save(SHARED_OWNER, previous, values)) {
    return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
  }
  return reply(200, { ...values, revision: previous + 1 }, { found, used, claimed });
}

module.exports = { operateTreasure };
