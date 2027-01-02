import { STOCKING_INTERVAL, STOCKING_REWARD, christmasDay, stockingCount, winterTime } from '../../tree/season-schedule.mjs';
import { TREE_DROP_KINDS, TREE_INGOT_ID, TREE_INGOT_PRICE, treeDropWindow } from '../../tree/tree-drop-rules.mjs';
import { TREASURE_GROUP_NAMES } from '../../tree/garden-copy.mjs';
import { ENTRY_FEE as MATCH_ENTRY_FEE, TICKET_ID as MATCH_TICKET } from '../../tree/shasha-match-engine.mjs';
import { isSupportedRulesVersion } from '../../tree/mahjong-rules.mjs';
import { TREASURE_COIN_LIMIT as MAX } from './store.js';
import { applyGrowth, readGrowth } from './growth-state.js';
import { publicGrowth } from './garden-activities.js';
import { applySurvival, sellSurvivalMaterial, settleWork, tickSurvival } from './survival-state.js';
import { applyFarm } from './farm-state.js';
import { VASE_PRICES, applyRainToFarm, isVase, needsRainWater } from '../../tree/farm-rules.mjs';
import { KITCHEN_FINE, readKitchen } from '../../tree/kitchen-rules.mjs';
import { applyEstate } from './estate-state.js';
import { applyEntertainment } from './entertainment-state.js';
import { applyFishing } from './fishing-state.js';
import { applyTreeFish, publicTreeFish, recentTreeFishResult } from './tree-fish-state.js';
import { DOLL_ITEMS } from '../../tree/doll-rules.mjs';
import { playDoll, stockMachine, validGrab } from './doll-state.js';
import { buildSellPrices, isBeijingNight } from '../../tree/survival-rules.mjs';
import { gardenDay } from '../../tree/growth-rules.mjs';
import { GIFT_GOODS, HOUR, LIU_GIFTS, MINUTE, SLOTS_PER_HOUR, VISIT_WINDOW, visitForSlot, visitSlotAt } from '../../tree/visitor-schedule.mjs';

const VISIT_HISTORY_LIMIT = 48;
const VISIT_PAGE_SIZE = 24;
const liuGiftPrices = {
  'liu-integrity': 80,
  'liu-peanut-cake': 40,
  'liu-fried-rice': 70,
  'liu-keyboard': 32,
  'liu-lamb-noodles': 45,
};
const giftGoods = new Set(GIFT_GOODS);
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
// 柳随风的礼物和挖宝各有自己的掉落池，共用宝箱的出售流程。
const prices = {
  ...Object.fromEntries(loot.map(([id, price]) => [id, price])), ...liuGiftPrices,
  ...Object.fromEntries(DOLL_ITEMS.map(({ id, price }) => [id, price])),
  [TREE_INGOT_ID]: TREE_INGOT_PRICE,
};
const treasureSets = [
  { id: 'night-outfit', items: ['lingerie', 'panties'] },
  { id: 'shasha-snacks', items: ['soup', 'jelly'] },
  { id: 'yard-keepsakes', items: ['mahjong', 'medal'] },
  { id: 'river-finds', items: ['shell', 'glass', 'pebble'] },
  { id: 'buried-finds', items: ['amethyst', 'old-coin', 'bone'] },
  { id: 'liu-memories', items: LIU_GIFTS },
].map(set => ({
  ...set, name: TREASURE_GROUP_NAMES[set.id],
  price: 2 * set.items.reduce((sum, id) => sum + prices[id], 0),
}));
const setsById = new Map(treasureSets.map(set => [set.id, set]));
const tierSize = new Map();
for (const [, , stars] of loot) tierSize.set(stars, (tierSize.get(stars) ?? 0) + 1);
const weightOf = stars => RARITY_SHARE[stars] / tierSize.get(stars);
const totalWeight = [...tierSize].reduce((sum, [stars]) => sum + RARITY_SHARE[stars], 0);
// 空花瓶和道具都放在 goods，摆进小院时由农场操作连同花枝一起转出。
const shop = {
  fireworks: 20,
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
  'mahjong-ticket': 20,
  [MATCH_TICKET]: MATCH_ENTRY_FEE,
  'shasha-call': 200,
  ...VASE_PRICES,
};
const skinShop = {
  'shasha-hanfu': { pet: 'shasha', price: 1000 },
  'tree-golden-apple': { pet: 'tree', price: 100 },
  'tree-maple': { pet: 'tree', price: 500 },
  'tree-cherry': { pet: 'tree', price: 1000 },
  'tree-money': { pet: 'tree', price: 2000 },
  'tree-gold': { pet: 'tree', price: 5000 },
  'tree-ginseng': { pet: 'tree', price: 10000 },
  'dog-suit': { pet: 'dog', price: 18 },
  'dog-hanfu': { pet: 'dog', price: 24 },
  'cat-suit': { pet: 'cat', price: 18 },
  'cat-hanfu': { pet: 'cat', price: 24 },
};
const defaultOutfits = { 'shasha-default': 'shasha', 'dog-default': 'dog', 'cat-default': 'cat', 'tree-default': 'tree' };

function count(value, fallback = 0) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX ? value : fallback;
}

// 把任意来源（老存档 / 云端旧行）读成统一形状。
function readState(value, now) {
  const items = {};
  for (const id of Object.keys(prices)) {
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
    coins: count(Number.isFinite(value?.coins) ? Math.floor(value.coins) : value?.coins),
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
  const local = readState(legacy, now);
  // 入场券只从共享小卖部取得，早期浏览器存档不会有这张券。
  delete local.goods[MATCH_TICKET];
  // 旧浏览器的免费抓取记录只能纪念，不能迁入可出售的共享库存。
  for (const { id } of DOLL_ITEMS) delete local.items[id];
  delete local.items[TREE_INGOT_ID];
  for (const id of Object.keys(VASE_PRICES)) delete local.goods[id];
  const states = [local, ...extra];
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
  const wardrobe = row.state.wardrobe ?? { owned: [], equipped: {} };
  // 已下架的装扮不再显示或穿戴，保留存档中的原购买记录。
  const equipped = Object.fromEntries(Object.entries(wardrobe.equipped ?? {}).filter(([pet, id]) => skinShop[id]?.pet === pet));
  return { ...row.state, items: { ...row.state.items }, goods: { ...row.state.goods }, wardrobe: { ...wardrobe, equipped },
    growth: readGrowth(row.state, now),
    campfireUntil, hotpotUntil: campfireUntil && row.state.hotpotUntil === campfireUntil ? campfireUntil : 0,
    digs: digs + hours, digRefilledAt: digRefilledAt + hours * HOUR, revision: row.revision };
}

async function recordVisits(store, row, slot, now, allowSurvivalTick = false) {
  // 礼物和领取状态放在同一行，版本检查能让跨设备领取只成功一次。
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const log = row.state.visitorLog ?? [];
    const latest = log.reduce((max, entry) => Math.max(max, entry.slot), -1);
    const needVisit = latest < slot || !Number.isSafeInteger(row.state.stockingDue) || !(row.state.growth?.daily?.day >= gardenDay(now));
    const sv = row.state.growth?.survival;
    const workDue = sv?.activeTask?.endsAt <= now;
    const needTick = allowSurvivalTick && (!sv || now >= (sv.nextBeastAt ?? Infinity)
      || (sv.activeBeast && now - (sv.beastArrivedAt ?? now) >= 1800000)
      || sv.lastDay !== gardenDay(now)
      || now - (sv.lastTickAt ?? now) >= 900000);
    const savedKitchen = row.state.growth?.kitchen;
    const kitchen = readKitchen(savedKitchen, now);
    const needReviews = kitchen.reviewedThrough !== savedKitchen?.reviewedThrough
      || kitchen.hourlyAfter !== savedKitchen?.hourlyAfter
      || kitchen.mealAfter !== savedKitchen?.mealAfter
      || kitchen.mealReviewedThrough !== savedKitchen?.mealReviewedThrough;
    // 首次读旧档时即固定未喂食动物的剩余时间，避免再次同步时倒计时仍在走。
    const herd = row.state.growth?.farm?.animals;
    const pauseHerd = Array.isArray(herd) && herd.some(a => !a?.fed && a?.readyAt > 0);
    // 雨天只落盘一次，把当前生长中且未浇水的菜地标为已浇水，避免反复同步重复加速。
    const needRain = needsRainWater(row.state.growth?.farm, now);
    if (!needVisit && !needTick && !workDue && !needReviews && !pauseHerd && !needRain) return row;
    // 无人在线也按整点排期，下一次同步时补回近期漏记的来访。
    const earliest = latest < 0 ? slot : Math.max(latest + SLOTS_PER_HOUR, slot - (VISIT_HISTORY_LIMIT - 1) * SLOTS_PER_HOUR);
    const missed = [];
    for (let hour = slot; hour >= earliest; hour -= SLOTS_PER_HOUR) {
      missed.push(visitForSlot(hour, row.state.visitorClaims));
    }
    // 旧记录可以收起，未领取的礼物要一直留在库里。
    let completed = 0;
    const visitorLog = [...missed, ...log].filter(entry => (entry.gift && !entry.claimed) || ++completed <= VISIT_HISTORY_LIMIT);
    // 和首屏补记共用一次写入。只保存最早未领取的一双，离线期间无需定时写库。
    const nextGrowth = readGrowth({ ...row.state, visitorLog }, now);
    const temp = { ...row.state, visitorLog, growth: nextGrowth };
    const rained = needRain ? applyRainToFarm(temp.growth.farm, now) : 0;
    const workSettled = workDue && settleWork(temp, now);
    const ticked = allowSurvivalTick ? tickSurvival(temp, now) : false;
    if (!ticked && !workSettled && !needVisit && !needReviews && !pauseHerd && !rained) return row;
    // 评分进度和沙币同一次落盘，版本冲突后只按重读存档尚未处理的差评扣款。
    const previousBad = Number.isSafeInteger(savedKitchen?.badReviews) ? Math.max(0, savedKitchen.badReviews) : 0;
    const fine = (kitchen.badReviews - previousBad) * KITCHEN_FINE;
    const state = { ...row.state, visitorLog, stockingDue: row.state.stockingDue ?? winterTime(now),
      coins: Math.max(0, (row.state.coins ?? 0) - fine), growth: temp.growth };
    if (await store.save(SHARED_OWNER, row.revision, state)) return { revision: row.revision + 1, state };
    row = await store.read(SHARED_OWNER);
    if (!row) break;
  }
  return null;
}

function visitPage(row, before) {
  // 存档按来访时间倒序追加，游标使用分钟序号，插入新访客也不会挤乱旧页。
  const visits = [];
  for (const visit of row.state.visitorLog ?? []) {
    if (before !== undefined && visit.slot >= before) continue;
    if (visits.length === VISIT_PAGE_SIZE) return { visits, nextBefore: visits.at(-1).slot, revision: row.revision };
    visits.push(visit);
  }
  return { visits, nextBefore: null, revision: row.revision };
}

async function operateTreasure(store, input) {
  const { action, revision, item, before, visitorHistory } = input ?? {};
  const fail = (status, error, extra) => ({ status, body: { error, ...extra } });
  if (!['sync', 'visits', 'dig', 'sell', 'sell-set', 'sell-good', 'sell-skin', 'sell-material', 'buy', 'use', 'launch-fireworks', 'claim-visitor', 'claim-stocking', 'claim-christmas-gift', 'claim-tree-drop', 'buy-skin', 'equip-skin', 'growth', 'survival', 'farm', 'estate', 'entertainment', 'fishing', 'tree-fish', 'doll-grab'].includes(action)) return fail(400, '不支持这项宝箱操作。');
  if (action === 'doll-grab' && !validGrab(item)) return fail(400, '请重新瞄准玩偶。');
  if (action !== 'sync' && action !== 'visits' && (!Number.isSafeInteger(revision) || revision < 0)) return fail(400, '缺少宝箱版本。');
  if (action === 'visits' && before !== undefined && (!Number.isSafeInteger(before) || before < 0)) return fail(400, '无效的访客记录页码。');
  if (action === 'sell' && (typeof item !== 'string' || !Object.hasOwn(prices, item))) return fail(400, '没有这种宝物。');
  if (action === 'sell-set' && !setsById.has(item)) return fail(400, '没有这套宝物。');
  if (action === 'sell-good' && (typeof item !== 'string' || item === 'hotpot' || (!Object.hasOwn(shop, item) && !giftGoods.has(item)))) return fail(400, '没有这种道具或礼物。');
  if (action === 'sell-skin') return fail(400, '装扮不能卖出。');
  if (action === 'sell-material' && typeof item !== 'string') return fail(400, '缺少材料编号。');
  if (action === 'buy' && (typeof item !== 'string' || !Object.hasOwn(shop, item))) return fail(400, '小卖部里没有这件东西。');
  if (action === 'use' && isVase(item)) return fail(400, '请从花瓶的插花菜单摆放。');
  if (action === 'use' && (typeof item !== 'string' || ['hotpot', 'mahjong-ticket', MATCH_TICKET].includes(item) || (!Object.hasOwn(shop, item) && !giftGoods.has(item)))) return fail(400, '没有这种道具。');
  if (action === 'claim-visitor' && (!Number.isSafeInteger(item) || item < 0)) return fail(400, '找不到这次拜访。');
  if (action === 'claim-stocking' && !Number.isSafeInteger(item)) return fail(400, '找不到这双圣诞袜。');
  if (action === 'claim-christmas-gift' && typeof item !== 'string') return fail(400, '缺少圣诞礼盒日期。');
  if (action === 'claim-tree-drop' && (!Number.isSafeInteger(item?.at) || !Object.values(TREE_DROP_KINDS).includes(item.kind))) return fail(400, '找不到这份落宝。');
  if (action === 'estate' && (!item || typeof item !== 'object' || typeof item.op !== 'string')) return fail(400, '缺少小院操作。');
  if (action === 'entertainment' && (!item || typeof item !== 'object' || typeof item.op !== 'string')) return fail(400, '缺少娱乐操作。');
  if (action === 'fishing' && (!item || typeof item !== 'object' || typeof item.op !== 'string')) return fail(400, '缺少垂钓操作。');
  if (action === 'tree-fish' && (!item || typeof item !== 'object' || typeof item.op !== 'string')) return fail(400, '缺少捕鱼操作。');
  if (action === 'buy-skin' || action === 'equip-skin') {
    if (typeof item !== 'string' || !(Object.hasOwn(skinShop, item) || (action === 'equip-skin' && Object.hasOwn(defaultOutfits, item)))) {
      return fail(400, '没有这套穿搭。');
    }
  }

  const now = Date.now();
  let row = await store.read(SHARED_OWNER);
  if (!row) {
    if (action === 'visits') return { status: 200, body: { visits: [], nextBefore: null, revision: null } };
    if (action !== 'sync') return fail(409, '请重新打开宝箱。');
    await store.create(SHARED_OWNER, await adopt(store, input.legacy, now));
    row = await store.read(SHARED_OWNER);
  } else if (action === 'sync' && !row.state.adopted) {
    // 上线共用宝箱后的第一次同步：把各设备分开存的历史数据并进来，只做一次。
    const merged = { ...row.state, ...await adopt(store, input.legacy, now, [readState(row.state, now)]) };
    if (await store.save(SHARED_OWNER, row.revision, merged)) {
      row = { revision: row.revision + 1, state: merged };
    } else {
      row = await store.read(SHARED_OWNER);
    }
  }
  if (!row) return fail(409, '请重新打开宝箱。');
  const slot = visitSlotAt(now);
  const hourStart = slot * MINUTE;
  const visitInProgress = now < hourStart + VISIT_WINDOW;
  row = await recordVisits(store, row, slot, now, action === 'sync' || action === 'visits');
  if (!row) return fail(503, '暂时没能记下来访，请稍后再试。');
  if (action === 'visits') return { status: 200, body: visitPage(row, before) };
  const withDoll = input.withDoll === true || action === 'doll-grab';
  const withTreeFish = input.withTreeFish === true || action === 'tree-fish';
  // 首次进机房才备货。普通小院同步无需带回 22 只玩偶的位置，也不会反复洗牌。
  if (action === 'sync' && withDoll && !row.state.dollMachine) {
    const values = { ...row.state, dollMachine: stockMachine() };
    if (await store.save(SHARED_OWNER, row.revision, values)) {
      row = { revision: row.revision + 1, state: values };
    } else {
      row = await store.read(SHARED_OWNER);
      if (!row?.state.dollMachine) return fail(409, '宝箱刚有变动，请重新打开娃娃机。');
    }
  }
  const state = snapshot(row, now);
  const sellPrices = buildSellPrices({ itemPrices: prices, shop, skinShop });
  const reply = (status, current, extra) => {
    // 普通宝箱快照和错误响应都不会带出牌堆、续局凭证或结算账本。
    const { visitorLog = [], mahjong, shashaMatch, dollMachine, fishingCasts, treeFish, treeFishRecent, ...treasure } = current;
    treasure.growth = publicGrowth(current.growth, gardenDay(now));
    const survival = treasure.growth.survival;
    treasure.growth.survival = { ...survival, sleeping: survival.houseLevel > 0 && !survival.activeTask && isBeijingNight(now) };
    const record = visitInProgress && visitorLog.find(entry => entry.slot === slot);
    const visitor = record ? { id: record.id, slot, endsAt: hourStart + VISIT_WINDOW, gift: record.claimed ? null : record.gift } : null;
    const pending = [];
    let pendingCount = 0;
    for (const entry of visitorLog) {
      if (!entry.gift || entry.claimed) continue;
      pendingCount += 1;
      if (pending.length < 2) pending.push(entry);
    }
    // 老页面仍能显示最近一页，新页面只用摘要，完整记录走分页。
    if (visitorHistory !== 'paged') treasure.visitorLog = visitorLog.slice(0, VISIT_PAGE_SIZE);
    return { status, body: { treasure, prices, sellPrices, treasureSets, shop, skinShop, serverTime: now, visitor,
      machine: withDoll && dollMachine ? { turn: dollMachine.turn, pile: dollMachine.pile } : undefined,
      treeFish: withTreeFish ? publicTreeFish(treeFish) : undefined,
      mahjongActive: Boolean(mahjong?.localTickets?.some(ticket => isSupportedRulesVersion(ticket.rulesVersion))),
      shashaMatchActive: Boolean(shashaMatch?.active?.length),
      visitSummary: { latestSlot: visitorLog[0]?.slot ?? slot, pending, pendingCount }, nextVisitAt: hourStart + HOUR, ...extra } };
  };
  if (action === 'sync') return reply(200, state);
  // 网络超时后重发相同一爪，返回原结果。旧轮次即使换一个请求编号也不能重复扣币。
  if (action === 'doll-grab' && item.requestId === state.dollMachine?.last?.requestId) {
    const { last, turn, result } = state.dollMachine;
    if (item.turn !== turn - 1 || item.x !== last.x || item.z !== last.z) {
      return reply(409, state, { code: 'stock_changed', error: '机柜已更新，请重新瞄准。' });
    }
    return reply(200, state, { grab: result });
  }
  if (action === 'tree-fish') {
    const cached = recentTreeFishResult(state, item);
    if (cached) return reply(200, state, { treeFishResult: cached });
  }
  const conflict = '宝箱已更新，请再试一次。';
  // code 让前端认出这是版本冲突，可以自动拉最新版本重试；别的 409 是真做不了。
  if (revision !== row.revision) return reply(409, state, { error: conflict, code: 'conflict' });
  let found;
  let used;
  let claimed;
  let soldFor;
  let grab;
  let treeDrop;
  if (action === 'doll-grab') {
    grab = playDoll(state, item);
    if (grab.error) return reply(409, state, grab);
  } else if (action === 'dig') {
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
  } else if (action === 'sell-good') {
    if (!state.goods[item]) return reply(409, state, { error: '这件道具已经用完或卖出了。' });
    soldFor = sellPrices.goods[item];
    if (state.coins + soldFor > MAX) return reply(409, state, { error: '沙币已经放不下了。' });
    if (--state.goods[item] === 0) delete state.goods[item];
    state.coins += soldFor;
  } else if (action === 'sell-skin') {
    return reply(400, state, { error: '装扮不能卖出。' });
  } else if (action === 'sell-material') {
    const res = sellSurvivalMaterial(state, item);
    if (res.error) return reply(409, state, { error: res.error });
    soldFor = res.soldFor;
  } else if (action === 'survival') {
    const { event: svEvent, error: svErr } = applySurvival(state, item, now);
    if (svErr) return reply(409, snapshot(row, now), { error: svErr });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { growthEvent: svEvent });
  } else if (action === 'farm') {
    const { event: farmEvent, error: farmErr } = applyFarm(state, item, now);
    if (farmErr) return reply(409, snapshot(row, now), { error: farmErr });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { growthEvent: farmEvent });
  } else if (action === 'estate') {
    const { event: estateEvent, error: estateErr } = applyEstate(state, item, now);
    if (estateErr) return reply(409, snapshot(row, now), { error: estateErr });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { growthEvent: estateEvent });
  } else if (action === 'entertainment') {
    const { event: funEvent, error: funErr } = applyEntertainment(state, item, now);
    if (funErr) return reply(409, snapshot(row, now), { error: funErr });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { growthEvent: funEvent });
  } else if (action === 'fishing') {
    const { event: fishEvent, error: fishErr } = applyFishing(state, item, now);
    if (fishErr) return reply(409, snapshot(row, now), { error: fishErr });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { growthEvent: fishEvent });
  } else if (action === 'tree-fish') {
    const { result: tfResult, error: tfErr, code: tfCode } = applyTreeFish(state, item);
    if (tfErr) return reply(409, snapshot(row, now), { error: tfErr, ...(tfCode ? { code: tfCode } : {}) });
    const { revision: previous, ...values } = state;
    if (!await store.save(SHARED_OWNER, previous, values)) {
      return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
    }
    return reply(200, { ...values, revision: previous + 1 }, { treeFishResult: tfResult });
  } else if (action === 'launch-fireworks') {
    // 河岸直接燃放一场，不经过道具栏。扣款与版本更新共用一次写入。
    if (state.coins < shop.fireworks) return reply(409, state, { error: `放烟花需要 ${shop.fireworks} 沙币，先去挖点宝物吧。` });
    state.coins -= shop.fireworks;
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
    if (pet === 'tree' && equipped.tree !== wardrobe.equipped.tree) state.treeDropFrom = now;
    state.wardrobe = { owned: action === 'buy-skin' ? [...wardrobe.owned, item] : wardrobe.owned, equipped };
  } else if (action === 'claim-tree-drop') {
    const kind = TREE_DROP_KINDS[state.wardrobe.equipped.tree];
    const { at } = treeDropWindow(now);
    if (at === null || item.at !== at || item.kind !== kind || at < (state.treeDropFrom ?? 0) || at <= (state.treeDropClaimed ?? 0)) {
      return reply(409, state, { code: 'tree-drop-unavailable', error: '这份落宝已经不在树下了。' });
    }
    if (kind === 'coin') {
      const coins = 2 + Math.floor(Math.random() * 9);
      if (state.coins + coins > MAX) return reply(409, state, { error: '沙币已经放不下了。' });
      state.coins += coins;
      treeDrop = { kind, coins };
    } else {
      const count = state.items[TREE_INGOT_ID] ?? 0;
      if (count >= MAX) return reply(409, state, { error: '宝箱里的元宝已经放不下了。' });
      state.items[TREE_INGOT_ID] = count + 1;
      treeDrop = { kind, item: TREE_INGOT_ID };
    }
    state.treeDropClaimed = at;
  } else if (action === 'claim-christmas-gift') {
    // 跨零点重试不能拆掉第二天的礼盒，领奖记录和沙币共用一次版本写入。
    const day = christmasDay(now);
    if (!day || item !== day) return reply(409, state, { error: '这份圣诞礼盒已过期。' });
    if (state.christmasGift?.day === day) return reply(409, state, { error: '今天的圣诞礼盒已经拆开啦。' });
    const coins = 10 + Math.floor(Math.random() * 91);
    if (state.coins + coins > MAX) return reply(409, state, { error: '沙币已经放不下了。' });
    state.coins += coins;
    state.christmasGift = { day, coins };
  } else if (action === 'claim-stocking') {
    // 即使积攒了多双，另一台设备重试同一双也不能领走下一双。
    if (item !== state.stockingDue || !stockingCount(state.stockingDue, now)) {
      return reply(409, state, { code: 'stocking-unavailable', error: item === state.stockingDue ? '下一双圣诞袜还在准备中。' : '这双圣诞袜已经打开啦。' });
    }
    if (state.coins + STOCKING_REWARD > MAX) return reply(409, state, { error: '沙币已经放不下了。' });
    state.coins += STOCKING_REWARD;
    state.stockingDue += STOCKING_INTERVAL;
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
  } else if (action === 'use') {
    if (!state.goods[item]) return reply(409, state, { error: '这一份已经用完了。' });
    if (item === 'campfire' && state.campfireUntil > now) return reply(409, state, { error: '院里的火堆还亮着，等它熄灭后再点下一堆。' });
    if (--state.goods[item] === 0) delete state.goods[item];
    if (item === 'campfire') state.campfireUntil = now + HOUR;
    used = item;
  }
  const { event: growthEvent, error } = applyGrowth(state, action, item, now);
  if (error) return reply(409, snapshot(row, now), { error });
  // 同一准备项、建造或当日陪伴已经由另一台设备完成，直接返回同一份结果。
  if (action === 'growth' && !growthEvent) return reply(200, state, { alreadyDone: true });
  const { revision: previous, ...values } = state;
  if (!await store.save(SHARED_OWNER, previous, values)) {
    return reply(409, snapshot(await store.read(SHARED_OWNER), Date.now()), { error: conflict, code: 'conflict' });
  }
  return reply(200, { ...values, revision: previous + 1 }, { found, used, claimed, soldFor, growthEvent, grab, treeDrop });
}

export { operateTreasure };
