const HOUR = 3600000;
const MAX = 2147483647;
const MINUTE = 60000;
const VISIT_WINDOW = MINUTE;
const VISIT_HISTORY_LIMIT = 48;
const SLOTS_PER_HOUR = HOUR / MINUTE;
const VISITORS = [
  { id: 'wukong', gift: { id: 'peach', collection: 'goods' } },
  { id: 'daiyu' },
  { id: 'guanyu', gift: { id: 'old-coin', collection: 'items' }, cooldown: HOUR / MINUTE },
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
const treasureSets = [
  { id: 'night-outfit', name: '沙沙的夜间穿搭', items: ['lingerie', 'panties'] },
  { id: 'shasha-snacks', name: '沙沙的加餐', items: ['soup', 'jelly'] },
  { id: 'yard-keepsakes', name: '后院纪念册', items: ['mahjong', 'medal'] },
  { id: 'river-finds', name: '河边拾趣', items: ['shell', 'glass', 'pebble'] },
  { id: 'buried-finds', name: '泥土秘藏', items: ['amethyst', 'old-coin', 'bone'] },
].map(set => ({ ...set, price: 2 * set.items.reduce((sum, id) => sum + prices[id], 0) }));
const setsById = new Map(treasureSets.map(set => [set.id, set]));
const tierSize = new Map();
for (const [, , stars] of loot) tierSize.set(stars, (tierSize.get(stars) ?? 0) + 1);
const weightOf = stars => RARITY_SHARE[stars] / tierSize.get(stars);
const totalWeight = [...tierSize].reduce((sum, [stars]) => sum + RARITY_SHARE[stars], 0);
// 小卖部：花沙币买的一次性道具，买下的份数存在 goods 里。
const shop = {
  fireworks: 10,
  dogfood: 3,
  megaphone: 6,
  microphone: 10,
  latiao: 20,
  'milk-tea': 5,
  'luck-spray': 7,
  'sunset-battery': 8,
  'crying-horse': 5,
  'sigh-pinwheel': 4,
  'flower-hack': 8,
  campfire: 12,
  hotpot: 9,
};
const skinShop = {
  'dog-suit': { pet: 'dog', price: 18 },
  'dog-hanfu': { pet: 'dog', price: 24 },
  'cat-suit': { pet: 'cat', price: 18 },
  'cat-hanfu': { pet: 'cat', price: 24 },
};
const defaultOutfits = { 'dog-default': 'dog', 'cat-default': 'cat' };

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
    if (id === 'hotpot') continue;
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
  const campfireUntil = row.state.campfireUntil > now ? row.state.campfireUntil : 0;
  return { ...row.state, goods: row.state.goods ?? {}, wardrobe: row.state.wardrobe ?? { owned: [], equipped: {} },
    campfireUntil, hotpotUntil: campfireUntil && row.state.hotpotUntil === campfireUntil ? campfireUntil : 0,
    digs: digs + hours, digRefilledAt: digRefilledAt + hours * HOUR, revision: row.revision };
}

function visitAt(state, slot) {
  // 保留分钟序号，旧版已领取的记录仍可参与冷却判断。
  const hour = Math.floor(slot * MINUTE / HOUR);
  const { id, gift, cooldown = 1 } = VISITORS[hour % VISITORS.length];
  const lastClaim = state.visitorClaims?.[id] ?? -Infinity;
  return { id, slot, endsAt: slot * MINUTE + VISIT_WINDOW, gift: slot - lastClaim >= cooldown ? gift ?? null : null };
}

async function recordVisits(store, row, slot) {
  // 礼物和领取状态放在同一行，版本检查能让跨设备领取只成功一次。
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const log = row.state.visitorLog ?? [];
    const latest = log.reduce((max, entry) => Math.max(max, entry.slot), -1);
    if (latest >= slot) return row;
    // 无人在线也按整点排期，下一次同步时补回近期漏记的来访。
    const earliest = latest < 0 ? slot : Math.max(latest + SLOTS_PER_HOUR, slot - (VISIT_HISTORY_LIMIT - 1) * SLOTS_PER_HOUR);
    const missed = [];
    for (let hour = slot; hour >= earliest; hour -= SLOTS_PER_HOUR) {
      const visit = visitAt(row.state, hour);
      const claimed = row.state.visitorClaims?.[visit.id] === hour;
      const gift = claimed ? VISITORS.find(entry => entry.id === visit.id).gift : visit.gift;
      missed.push({ id: visit.id, slot: hour, at: hour * MINUTE, gift: gift ?? null, claimed });
    }
    // 旧记录可以收起，未领取的礼物要一直留在库里。
    let completed = 0;
    const visitorLog = [...missed, ...log].filter(entry => (entry.gift && !entry.claimed) || ++completed <= VISIT_HISTORY_LIMIT);
    const state = { ...row.state, visitorLog };
    if (await store.save(SHARED_OWNER, row.revision, state)) return { revision: row.revision + 1, state };
    row = await store.read(SHARED_OWNER);
    if (!row) break;
  }
  return row?.state.visitorLog?.some(entry => entry.slot === slot) ? row : null;
}

async function operateTreasure(store, input) {
  const { action, revision, item } = input ?? {};
  const fail = (status, error, extra) => ({ status, body: { error, ...extra } });
  if (!['sync', 'dig', 'sell', 'sell-set', 'buy', 'use', 'claim-visitor', 'buy-skin', 'equip-skin'].includes(action)) return fail(400, '不支持这项宝箱操作。');
  if (action !== 'sync' && (!Number.isSafeInteger(revision) || revision < 0)) return fail(400, '缺少宝箱版本。');
  if (action === 'sell' && (typeof item !== 'string' || !Object.hasOwn(prices, item))) return fail(400, '没有这种宝物。');
  if (action === 'sell-set' && !setsById.has(item)) return fail(400, '没有这套宝物。');
  if (action === 'buy' && (typeof item !== 'string' || !Object.hasOwn(shop, item))) return fail(400, '小卖部里没有这件东西。');
  if (action === 'use' && (typeof item !== 'string' || item === 'hotpot' || (!Object.hasOwn(shop, item) && !giftGoods.has(item)))) return fail(400, '没有这种道具。');
  if (action === 'claim-visitor' && (!Number.isSafeInteger(item) || item < 0)) return fail(400, '找不到这次拜访。');
  if (action === 'buy-skin' || action === 'equip-skin') {
    if (typeof item !== 'string' || !(Object.hasOwn(skinShop, item) || (action === 'equip-skin' && Object.hasOwn(defaultOutfits, item)))) {
      return fail(400, '没有这套穿搭。');
    }
  }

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
  const hourStart = Math.floor(now / HOUR) * HOUR;
  const slot = hourStart / MINUTE;
  const visitInProgress = now < hourStart + VISIT_WINDOW;
  row = await recordVisits(store, row, slot);
  if (!row) return fail(503, '暂时没能记下来访，请稍后再试。');
  const state = snapshot(row, now);
  const reply = (status, current, extra) => {
    const record = visitInProgress && current.visitorLog?.find(entry => entry.slot === slot);
    const visitor = record ? { id: record.id, slot, endsAt: hourStart + VISIT_WINDOW, gift: record.claimed ? null : record.gift } : null;
    return { status, body: { treasure: current, prices, treasureSets, shop, skinShop, serverTime: now, visitor,
      nextVisitAt: hourStart + HOUR, ...extra } };
  };
  if (action === 'sync') return reply(200, state);
  const conflict = '宝箱已更新，请再试一次。';
  // code 让前端认出这是版本冲突，可以自动拉最新版本重试；别的 409 是真做不了。
  if (revision !== row.revision) return reply(409, state, { error: conflict, code: 'conflict' });
  let found;
  let used;
  let claimed;
  let soldFor;
  if (action === 'dig') {
    if (!state.digs) return reply(409, state, { error: '挖宝次数用完了。' });
    let roll = Math.random() * totalWeight;
    [found] = loot.find(([, , stars]) => (roll -= weightOf(stars)) < 0);
    state.digs -= 1;
    state.items[found] = (state.items[found] ?? 0) + 1;
  } else if (action === 'sell' || action === 'sell-set') {
    const set = action === 'sell-set' ? setsById.get(item) : null;
    const items = set?.items ?? [item];
    if (items.some(id => !state.items[id])) {
      return reply(409, state, { error: set ? '这套宝物还没集齐，暂时不能整套出售。' : '这件物品已经售出。' });
    }
    soldFor = set?.price ?? prices[item];
    if (state.coins + soldFor > MAX) return reply(409, state, { error: '沙币已经放不下了。' });
    for (const id of items) {
      if (--state.items[id] === 0) delete state.items[id];
    }
    state.coins += soldFor;
  } else if (action === 'buy') {
    if (item === 'hotpot' && !state.campfireUntil) return reply(409, state, { error: '要先点燃火堆，才能买火锅。' });
    if (item === 'hotpot' && state.hotpotUntil) return reply(409, state, { error: '火堆上已经有一锅啦，点它就能开饭。' });
    if (state.coins < shop[item]) return reply(409, state, { error: '沙币不够了，先去挖点宝物吧。' });
    state.coins -= shop[item];
    if (item === 'hotpot') state.hotpotUntil = state.campfireUntil;
    else state.goods[item] = (state.goods[item] ?? 0) + 1;
  } else if (action === 'buy-skin' || action === 'equip-skin') {
    const outfit = Object.hasOwn(skinShop, item) ? skinShop[item] : null;
    const pet = outfit?.pet ?? defaultOutfits[item];
    const wardrobe = state.wardrobe;
    if (action === 'buy-skin') {
      if (wardrobe.owned.includes(item)) return reply(409, state, { error: '这套皮肤已经买过啦。' });
      if (state.coins < outfit.price) return reply(409, state, { error: '沙币不够买这套皮肤。' });
      state.coins -= outfit.price;
    } else if (outfit && !wardrobe.owned.includes(item)) {
      return reply(409, state, { error: '先买下这套皮肤，才能给它换上。' });
    }
    const equipped = { ...wardrobe.equipped };
    if (outfit) equipped[pet] = item;
    else delete equipped[pet];
    state.wardrobe = { owned: action === 'buy-skin' ? [...wardrobe.owned, item] : wardrobe.owned, equipped };
  } else if (action === 'claim-visitor') {
    const visit = state.visitorLog?.find(entry => entry.slot === item);
    if (!visit?.gift || visit.claimed) return reply(409, state, { code: 'gift-unavailable', error: '找不到可领取的礼物，或这份礼物已经被领走啦。' });
    const { id, collection } = visit.gift;
    const quantity = state[collection][id] ?? 0;
    if (quantity >= MAX) return reply(409, state, { error: '这件礼物已经放不下了。' });
    state[collection] = { ...state[collection], [id]: quantity + 1 };
    state.visitorLog = state.visitorLog.map(entry => entry.slot === item ? { ...entry, claimed: true } : entry);
    const previousClaim = state.visitorClaims?.[visit.id] ?? -Infinity;
    state.visitorClaims = { ...state.visitorClaims, [visit.id]: Math.max(item, previousClaim) };
    claimed = visit.gift;
  } else {
    if (!state.goods[item]) return reply(409, state, { error: '这一份已经用完了。' });
    if (item === 'campfire' && state.campfireUntil > now) return reply(409, state, { error: '院里的火堆还亮着，等它熄灭后再点下一堆。' });
    if (--state.goods[item] === 0) delete state.goods[item];
    if (item === 'campfire') state.campfireUntil = now + HOUR;
    used = item;
  }
  const { revision: previous, ...values } = state;
  if (!await store.save(SHARED_OWNER, previous, values)) {
    return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
  }
  return reply(200, { ...values, revision: previous + 1 }, { found, used, claimed, soldFor });
}

module.exports = { operateTreasure };
