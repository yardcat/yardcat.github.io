import { GIFT_GOODS, LIU_GIFTS } from './visitor-schedule.mjs';
import { MATERIALS, PET_IDS } from './growth-rules.mjs';

export const HOUR_MS = 3600000;
export const MINUTE_MS = 60000;
export const DAY_MS = 86400000;

const BEIJING_OFFSET = 8 * HOUR_MS;
const SLEEP_START = 23 * HOUR_MS;
const SLEEP_END = 8 * HOUR_MS;
const beijingMidnight = now => Math.floor((now + BEIJING_OFFSET) / DAY_MS) * DAY_MS - BEIJING_OFFSET;

// 按北京时间在 23:00 入睡，次日 08:00 起床。
export function isBeijingNight(now) {
  const time = now - beijingMidnight(now);
  return time >= SLEEP_START || time < SLEEP_END;
}

export function nextSleepChangeAt(now) {
  const midnight = beijingMidnight(now);
  const wakeAt = midnight + SLEEP_END;
  const sleepAt = midnight + SLEEP_START;
  if (now < wakeAt) return wakeAt;
  return now < sleepAt ? sleepAt : wakeAt + DAY_MS;
}

export function sleepDurationBetween(from, to) {
  // 每个北京自然日有凌晨和深夜两段休息，差值可补算离线跨过的时段。
  const sleepInDay = time => Math.min(time, SLEEP_END) + Math.max(0, time - SLEEP_START);
  const fromMidnight = beijingMidnight(from);
  const toMidnight = beijingMidnight(to);
  const days = (toMidnight - fromMidnight) / DAY_MS;
  return days * (DAY_MS - SLEEP_START + SLEEP_END)
    + sleepInDay(to - toMidnight) - sleepInDay(from - fromMidnight);
}

// ---------- 1. 统一定价（购买物半价、访客礼物 10–100） ----------
// 确定性哈希：如果将来新增虚拟访客礼物没有显式定价，也稳定落在 10–100。
export function giftFallbackPrice(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 10 + ((h >>> 0) % 91);
}

export const GIFT_ITEM_PRICES = {
  peach: 45,
  'ninja-ramen': 60,
};

export function halfPrice(price) {
  if (!Number.isFinite(price) || price <= 0) return 1;
  return Math.max(1, Math.floor(price / 2));
}

export function buildSellPrices({ itemPrices = {}, shop = {}, skinShop = {} }) {
  const goods = {};
  for (const [id, price] of Object.entries(shop)) {
    if (id === 'hotpot') continue;
    goods[id] = halfPrice(price);
  }
  for (const id of GIFT_GOODS) {
    goods[id] = GIFT_ITEM_PRICES[id] ?? giftFallbackPrice(id);
  }
  const skins = {};
  const materials = {};
  for (const [id, meta] of Object.entries(SURVIVAL_ITEMS)) {
    materials[id] = meta.price;
  }
  for (const id of Object.keys(MATERIALS)) {
    if (!Object.hasOwn(materials, id)) materials[id] = BASE_MATERIAL_PRICES[id] ?? 3;
  }
  // 柳随风礼物也兜底在 10–100
  const items = { ...itemPrices };
  for (const id of LIU_GIFTS) {
    if (!Number.isFinite(items[id])) items[id] = giftFallbackPrice(id);
  }
  return { items, goods, skins, materials };
}

export const BASE_MATERIAL_PRICES = {
  wood: 2,
  gold: 4,
  crystal: 6,
  fruit: 3,
  flower: 3,
  bookmark: 20,
};

// ---------- 2. 新材料、矿石、锭、工作站、装备、药剂、家具 ----------
// 所有条目统一包含 name / category / price / glyph / (可选) food / equip / station / tower / furniture
export const SURVIVAL_ITEMS = {
  // 矿产与基础资源（伐木、挖矿、野兽掉落）
  coal: { name: '煤', category: 'ore', price: 4, glyph: '🪨' },
  stone: { name: '石头', category: 'ore', price: 2, glyph: '⛰️' },
  sand: { name: '沙子', category: 'ore', price: 2, glyph: '🏜️' },
  'copper-ore': { name: '铜矿', category: 'ore', price: 6, glyph: '🟠' },
  'iron-ore': { name: '铁矿', category: 'ore', price: 9, glyph: '⚙️' },
  'silver-ore': { name: '银矿', category: 'ore', price: 15, glyph: '⚪' },
  'gold-ore': { name: '金矿', category: 'ore', price: 25, glyph: '🟡' },
  'beast-pelt': { name: '野兽皮毛', category: 'ore', price: 18, glyph: '🧥' },
  'beast-meat': { name: '兽肉', category: 'ore', price: 12, glyph: '🥩' },

  // 泰拉瑞亚式加工锭与建材
  plank: { name: '木板', category: 'bar', price: 4, glyph: '🪵' },
  glass: { name: '玻璃块', category: 'bar', price: 5, glyph: '🪟' },
  'copper-bar': { name: '铜锭', category: 'bar', price: 14, glyph: '🟧' },
  'iron-bar': { name: '铁锭', category: 'bar', price: 20, glyph: '⬜' },
  'silver-bar': { name: '银锭', category: 'bar', price: 34, glyph: '🥈' },
  'gold-bar': { name: '金锭', category: 'bar', price: 55, glyph: '🥇' },
  torch: { name: '火把', category: 'bar', price: 4, glyph: '🔥' },

  // 食物与药剂为柳随风恢复体力、生命或法力。
  'baked-fruit': { name: '烤果子', category: 'food', price: 8, glyph: '🍎', stamina: 28, hp: 18 },
  'roasted-meat': { name: '烤兽排', category: 'food', price: 20, glyph: '🍖', stamina: 55, hp: 35 },
  'berry-bread': { name: '果酱面包', category: 'food', price: 14, glyph: '🍞', stamina: 45, hp: 22 },
  'flower-tea': { name: '鲜花蜜茶', category: 'food', price: 12, glyph: '🍵', stamina: 30, mana: 28 },
  'hp-potion': { name: '生命药水', category: 'food', price: 24, glyph: '🧪', hp: 55, stamina: 12 },
  'mana-potion': { name: '法力药水', category: 'food', price: 24, glyph: '⚗️', mana: 55, stamina: 8 },
  'energy-potion': { name: '活力药水', category: 'food', price: 28, glyph: '🧉', stamina: 70, hp: 20 },

  // 工作站（参考泰拉瑞亚递进解锁）
  workbench: { name: '工作台', category: 'station', price: 12, glyph: '🧰', station: true },
  furnace: { name: '熔炉', category: 'station', price: 26, glyph: '🔥', station: true },
  anvil: { name: '铁砧', category: 'station', price: 45, glyph: '🔨', station: true },
  alchemy: { name: '炼金台', category: 'station', price: 32, glyph: '⚗️', station: true },
  loom: { name: '织布机', category: 'station', price: 28, glyph: '🧵', station: true },

  // 武器 / 防具 / 法杖（由护卫柳随风装备）
  'wood-sword': { name: '木剑', category: 'gear', price: 10, glyph: '🗡️', slot: 'weapon', atk: 8 },
  'copper-sword': { name: '铜阔剑', category: 'gear', price: 28, glyph: '⚔️', slot: 'weapon', atk: 16 },
  'iron-sword': { name: '铁长剑', category: 'gear', price: 46, glyph: '⚔️', slot: 'weapon', atk: 26 },
  'silver-sword': { name: '银光剑', category: 'gear', price: 78, glyph: '🗡️', slot: 'weapon', atk: 38 },
  'gold-sword': { name: '金耀圣剑', category: 'gear', price: 130, glyph: '✨', slot: 'weapon', atk: 56 },
  'wood-staff': { name: '橡木法杖', category: 'gear', price: 30, glyph: '🪄', slot: 'weapon', atk: 12, maxMana: 25, magicBonus: 12 },
  'crystal-staff': { name: '水晶法杖', category: 'gear', price: 88, glyph: '🔮', slot: 'weapon', atk: 24, maxMana: 50, magicBonus: 28 },
  'wood-armor': { name: '原木甲', category: 'gear', price: 12, glyph: '🛡️', slot: 'armor', def: 5 },
  'copper-armor': { name: '铜链甲', category: 'gear', price: 34, glyph: '🛡️', slot: 'armor', def: 11 },
  'iron-armor': { name: '铁板甲', category: 'gear', price: 54, glyph: '🛡️', slot: 'armor', def: 18 },
  'silver-armor': { name: '银鳞甲', category: 'gear', price: 92, glyph: '🛡️', slot: 'armor', def: 26 },
  'gold-armor': { name: '黄金圣甲', category: 'gear', price: 148, glyph: '👑', slot: 'armor', def: 38 },

  // 防御塔（可建造并部署在小院里抵御猛兽）
  'arrow-tower': { name: '木箭塔', category: 'tower', price: 24, glyph: '🏹', tower: true, towerAtk: 14, towerDef: 3, desc: '自动射出木箭，抵御来犯猛兽。' },
  'cannon-tower': { name: '石炮塔', category: 'tower', price: 58, glyph: '💣', tower: true, towerAtk: 28, towerDef: 6, desc: '重石炮弹轰击老虎与棕熊。' },
  'frost-tower': { name: '冰晶塔', category: 'tower', price: 76, glyph: '❄️', tower: true, towerAtk: 34, towerDef: 8, slow: 0.2, desc: '发射寒冰射线，削弱猛兽攻击力。' },
  'gold-tower': { name: '金光法塔', category: 'tower', price: 120, glyph: '🌟', tower: true, towerAtk: 52, towerDef: 12, manaRegen: 6, desc: '神圣金光守卫小院并为柳随风回复法力。' },

  // 房子室内家具布置（进入房子后合成与摆放）
  'furn-bed': { name: '软木大床', category: 'furniture', price: 26, glyph: '🛏️', furniture: true, slot: 'bed', sleepBonus: 12, desc: '夜晚在屋里睡觉额外回复体力。' },
  'furn-table': { name: '圆木餐桌', category: 'furniture', price: 20, glyph: '🍽️', furniture: true, slot: 'table', foodBonus: 6, desc: '吃饭更香，额外回复体力。' },
  'furn-sofa': { name: '云朵沙发', category: 'furniture', price: 28, glyph: '🛋️', furniture: true, slot: 'sofa', maxStamina: 15, desc: '柳随风的体力上限 +15。' },
  'furn-lamp': { name: '暖光落地灯', category: 'furniture', price: 18, glyph: '🪔', furniture: true, slot: 'lamp', sleepBonus: 4, desc: '夜里屋子亮起柔光，睡眠更香。' },
  'furn-shelf': { name: '绘本书架', category: 'furniture', price: 32, glyph: '📚', furniture: true, slot: 'shelf', maxMana: 25, desc: '护卫柳随风法力上限 +25，施法更顺手。' },
  'furn-rug': { name: '暖绒地毯', category: 'furniture', price: 24, glyph: '🧶', furniture: true, slot: 'rug', sleepBonus: 5, desc: '踩上去软乎乎，睡觉额外回体力。' },
  'furn-hearth': { name: '砖砌壁炉', category: 'furniture', price: 48, glyph: '🔥', furniture: true, slot: 'hearth', def: 6, sleepBonus: 6, desc: '冬夜温暖全屋，柳随风防御 +6 并加沙沙回体。' },
  'furn-window': { name: '彩绘花窗', category: 'furniture', price: 30, glyph: '🪟', furniture: true, slot: 'window', desc: '窗外四季景致尽收眼底。' },
  'furn-painting': { name: '星空挂画', category: 'furniture', price: 36, glyph: '🖼️', furniture: true, slot: 'painting', magicBonus: 8, desc: '柳随风魔法伤害 +8，装点温暖小屋。' },
};

// 食物在既有道具/宝物中的回复数值
export const EDIBLE_EXTRAS = {
  fruit: { stamina: 12, hp: 6 },
  peach: { stamina: 35, hp: 22 },
  'ninja-ramen': { stamina: 50, hp: 30, mana: 15 },
  latiao: { stamina: 25, hp: 8 },
  'milk-tea': { stamina: 22, hp: 10, mana: 12 },
  soup: { stamina: 40, hp: 28 },
  jelly: { stamina: 30, hp: 16 },
  'liu-fried-rice': { stamina: 45, hp: 25 },
  'liu-lamb-noodles': { stamina: 48, hp: 28 },
  'liu-peanut-cake': { stamina: 30, hp: 15 },
};

// 泰拉瑞亚风格合成配方
export const STATION_NAMES = {
  hand: '徒手',
  workbench: '工作台',
  furnace: '熔炉',
  anvil: '铁砧',
  alchemy: '炼金台',
  loom: '织布机',
};

export const CRAFT_RECIPES = [
  // 工作站
  { id: 'workbench', station: 'hand', cost: { wood: 6 }, count: 1 },
  { id: 'furnace', station: 'workbench', cost: { stone: 12, wood: 4, torch: 2 }, count: 1 },
  { id: 'anvil', station: 'workbench', cost: { 'iron-bar': 5 }, count: 1 },
  { id: 'alchemy', station: 'workbench', cost: { plank: 4, glass: 2 }, count: 1 },
  { id: 'loom', station: 'workbench', cost: { plank: 6, wood: 4 }, count: 1 },

  // 加工与熔炼（参照泰拉瑞亚：矿石 + 煤 -> 锭；沙子 + 煤 -> 玻璃）
  { id: 'plank', station: 'hand', cost: { wood: 2 }, count: 2 },
  { id: 'torch', station: 'hand', cost: { wood: 1, coal: 1 }, count: 3 },
  { id: 'glass', station: 'furnace', cost: { sand: 3, coal: 1 }, count: 2 },
  { id: 'copper-bar', station: 'furnace', cost: { 'copper-ore': 3, coal: 1 }, count: 1 },
  { id: 'iron-bar', station: 'furnace', cost: { 'iron-ore': 3, coal: 1 }, count: 1 },
  { id: 'silver-bar', station: 'furnace', cost: { 'silver-ore': 3, coal: 2 }, count: 1 },
  { id: 'gold-bar', station: 'furnace', cost: { 'gold-ore': 3, coal: 2 }, count: 1 },

  // 食物与炼金药剂
  { id: 'baked-fruit', station: 'furnace', cost: { fruit: 2, coal: 1 }, count: 2 },
  { id: 'roasted-meat', station: 'furnace', cost: { 'beast-meat': 1, coal: 1 }, count: 1 },
  { id: 'berry-bread', station: 'workbench', cost: { fruit: 3, wood: 1 }, count: 1 },
  { id: 'flower-tea', station: 'alchemy', cost: { flower: 2, glass: 1 }, count: 1 },
  { id: 'hp-potion', station: 'alchemy', cost: { fruit: 2, flower: 1, glass: 1 }, count: 1 },
  { id: 'mana-potion', station: 'alchemy', cost: { gold: 2, glass: 1, crystal: 1 }, count: 1 },
  { id: 'energy-potion', station: 'alchemy', cost: { fruit: 2, flower: 2, 'gold-ore': 1 }, count: 1 },

  // 武器 / 防具 / 法杖（由护卫柳随风装备）
  { id: 'wood-sword', station: 'workbench', cost: { plank: 5 }, count: 1 },
  { id: 'wood-armor', station: 'workbench', cost: { plank: 8 }, count: 1 },
  { id: 'copper-sword', station: 'anvil', cost: { 'copper-bar': 4, plank: 2 }, count: 1 },
  { id: 'copper-armor', station: 'anvil', cost: { 'copper-bar': 6 }, count: 1 },
  { id: 'iron-sword', station: 'anvil', cost: { 'iron-bar': 5, plank: 2 }, count: 1 },
  { id: 'iron-armor', station: 'anvil', cost: { 'iron-bar': 7 }, count: 1 },
  { id: 'silver-sword', station: 'anvil', cost: { 'silver-bar': 5, plank: 2 }, count: 1 },
  { id: 'silver-armor', station: 'anvil', cost: { 'silver-bar': 8 }, count: 1 },
  { id: 'gold-sword', station: 'anvil', cost: { 'gold-bar': 6, plank: 2 }, count: 1 },
  { id: 'gold-armor', station: 'anvil', cost: { 'gold-bar': 8 }, count: 1 },
  { id: 'wood-staff', station: 'workbench', cost: { plank: 5, flower: 2, glass: 1 }, count: 1 },
  { id: 'crystal-staff', station: 'anvil', cost: { 'silver-bar': 4, amethyst: 2, crystal: 2 }, count: 1 },

  // 防御塔
  { id: 'arrow-tower', station: 'workbench', cost: { wood: 8, stone: 6 }, count: 1 },
  { id: 'cannon-tower', station: 'anvil', cost: { stone: 14, 'iron-bar': 4, coal: 4 }, count: 1 },
  { id: 'frost-tower', station: 'anvil', cost: { crystal: 4, glass: 4, 'silver-bar': 3 }, count: 1 },
  { id: 'gold-tower', station: 'anvil', cost: { 'gold-bar': 5, amethyst: 2, glass: 4 }, count: 1 },

  // 房子室内家具
  { id: 'furn-bed', station: 'workbench', cost: { plank: 8, flower: 2 }, count: 1 },
  { id: 'furn-table', station: 'workbench', cost: { plank: 6 }, count: 1 },
  { id: 'furn-sofa', station: 'loom', cost: { plank: 6, 'beast-pelt': 2 }, count: 1 },
  { id: 'furn-lamp', station: 'workbench', cost: { 'copper-bar': 2, glass: 2, torch: 1 }, count: 1 },
  { id: 'furn-shelf', station: 'workbench', cost: { plank: 8, gold: 2 }, count: 1 },
  { id: 'furn-rug', station: 'loom', cost: { flower: 3, 'beast-pelt': 2 }, count: 1 },
  { id: 'furn-hearth', station: 'anvil', cost: { stone: 16, coal: 6, 'iron-bar': 2 }, count: 1 },
  { id: 'furn-window', station: 'workbench', cost: { glass: 4, plank: 4 }, count: 1 },
  { id: 'furn-painting', station: 'loom', cost: { plank: 3, gold: 3, amethyst: 1 }, count: 1 },
];

export const CRAFT_BY_ID = Object.fromEntries(CRAFT_RECIPES.map(r => [r.id, r]));

// ---------- 3. 采集任务（柳随风做工，沙沙监工） ----------
export const SKILL_XP_TABLE = [0, 30, 80, 150, 250, 390, 580, 820, 1120, 1500];
export const skillLevel = xp => Math.max(1, SKILL_XP_TABLE.filter(n => (xp ?? 0) >= n).length);

export const SKILL_TASKS = [
  {
    id: 'log-short', skill: 'logging', name: '林边拾伐', durationMs: 30 * 1000, staminaCost: 8, xp: 10, shashaXp: 6,
    desc: '在银杏外林捡拾并砍取少量木材',
    loot: [['wood', 3, 5], ['fruit', 0, 1], ['gold', 0, 1]],
  },
  {
    id: 'log-mid', skill: 'logging', name: '深林伐木', durationMs: 2 * MINUTE_MS, staminaCost: 16, xp: 24, shashaXp: 13,
    desc: '深入山林伐木，收获大量木材与金叶',
    loot: [['wood', 7, 11], ['gold', 1, 3], ['fruit', 1, 2]],
  },
  {
    id: 'log-deep', skill: 'logging', name: '古木采集', durationMs: 5 * MINUTE_MS, staminaCost: 26, xp: 48, shashaXp: 21,
    desc: '高强度伐木作业，满载而归',
    loot: [['wood', 14, 20], ['gold', 3, 5], ['fruit', 2, 4]],
  },
  {
    id: 'mine-beach', skill: 'mining', name: '河滩掘石', durationMs: 30 * 1000, staminaCost: 8, xp: 10, shashaXp: 6,
    desc: '挖取石头、沙子与零星煤矿',
    loot: [['stone', 3, 5], ['sand', 3, 5], ['coal', 1, 2]],
  },
  {
    id: 'mine-shallow', skill: 'mining', name: '浅层矿洞', durationMs: 2 * MINUTE_MS, staminaCost: 18, xp: 26, shashaXp: 13,
    desc: '挖掘煤、铜矿、铁矿与石头沙子',
    loot: [['stone', 3, 6], ['sand', 2, 4], ['coal', 2, 4], ['copper-ore', 2, 4], ['iron-ore', 1, 3]],
  },
  {
    id: 'mine-deep', skill: 'mining', name: '深层金脉', durationMs: 5 * MINUTE_MS, staminaCost: 28, xp: 52, shashaXp: 21,
    desc: '深入矿脉，采集银矿、金矿与大量金属',
    loot: [['coal', 3, 5], ['copper-ore', 2, 4], ['iron-ore', 2, 4], ['silver-ore', 2, 4], ['gold-ore', 1, 3]],
  },
];

export const TASK_BY_ID = Object.fromEntries(SKILL_TASKS.map(t => [t.id, t]));

export const SHASHA_LEVEL_XP = [0, 40, 100, 170, 250, 345, 455, 580, 725, 900];
export const shashaLevel = (xp = 0) => Math.max(1, SHASHA_LEVEL_XP.filter(n => xp >= n).length);
export const WORK_QUEUE_LIMIT = 64;
export const BEAST_SHASHA_XP = { cheetah: 20, tiger: 25, bear: 30, lion: 35, shark: 40 };

export function workDuration(task, skillXp) {
  return Math.round(task.durationMs * Math.max(0.6, 1 - (skillLevel(skillXp) - 1) * 0.045));
}

// ---------- 4. 沙沙的房子（3 级外观与建筑） ----------
export const HOUSE_LEVELS = [
  { level: 1, name: '暖木小屋', cost: { wood: 10, stone: 6, sand: 4 }, sleepBase: 12, desc: '晚上沙沙进屋睡觉时，柳随风也会休整恢复体力。' },
  { level: 2, name: '花窗洋房', cost: { plank: 10, stone: 12, glass: 4, 'iron-bar': 3 }, sleepBase: 18, desc: '更宽敞的木石洋房，夜间回复更快，可摆设更多家具。' },
  { level: 3, name: '星光别墅', cost: { plank: 16, glass: 8, 'silver-bar': 4, 'gold-bar': 2 }, sleepBase: 26, desc: '夜晚柳随风休整时能更快恢复体力和生命。' },
];

// ---------- 5. 魔法技能（护卫柳随风专属） ----------
export const SPELLS = {
  fireball: { name: '火球术', manaCost: 18, cost: { coal: 4, gold: 3 }, desc: '柳随风引爆烈焰重创猛兽，造成高额魔法伤害。' },
  frost: { name: '冰霜新星', manaCost: 22, cost: { crystal: 3, glass: 2 }, desc: '柳随风冰封猛兽并使其本次攻击力降低 35%。' },
  heal: { name: '治愈微风', manaCost: 20, cost: { flower: 4, fruit: 3 }, desc: '柳随风唤起轻风，恢复自身 45 生命和 24 体力。' },
  shield: { name: '星光护盾', manaCost: 24, cost: { amethyst: 1, 'silver-bar': 1 }, desc: '柳随风唤起护盾，本战防御 +16 并反弹伤害。' },
};

// ---------- 6. 猛兽袭击 ----------
export const BEAST_LIST = [
  { id: 'cheetah', name: '疾风猎豹', hp: 65, atk: 14, rewardCoins: 35, pelt: 1, meat: 1 },
  { id: 'tiger', name: '山君老虎', hp: 95, atk: 20, rewardCoins: 55, pelt: 2, meat: 2 },
  { id: 'bear', name: '暴躁棕熊', hp: 120, atk: 24, rewardCoins: 68, pelt: 2, meat: 3 },
  { id: 'lion', name: '草原雄狮', hp: 145, atk: 28, rewardCoins: 85, pelt: 3, meat: 3 },
  { id: 'shark', name: '破浪巨鲨', hp: 165, atk: 32, rewardCoins: 105, pelt: 2, meat: 4 },
];
export const BEAST_BY_ID = Object.fromEntries(BEAST_LIST.map(b => [b.id, b]));
export const BEAST_INTERVAL_MS = 6 * HOUR_MS; // 每 6 小时可能来袭一次
export const BEAST_FIRST_DELAY_MS = 2 * HOUR_MS; // 首次开启给予 2 小时缓冲
export const BEAST_WINDOW_MS = 30 * MINUTE_MS; // 30 分钟内未击退会吃掉一只小动物
export const REVIVE_COST_COINS = 500;

export function pickBeast(wave = 1) {
  const pool = wave <= 1 ? BEAST_LIST.slice(0, 2)
    : wave <= 3 ? BEAST_LIST.slice(0, 4)
      : BEAST_LIST;
  const base = pool[Math.floor(Math.random() * pool.length)];
  const scale = 1 + Math.min(1.5, Math.max(0, wave - 1) * 0.08);
  return {
    id: base.id,
    name: base.name,
    maxHp: Math.round(base.hp * scale),
    hp: Math.round(base.hp * scale),
    atk: Math.round(base.atk * scale),
    rewardCoins: Math.round(base.rewardCoins * scale),
    pelt: base.pelt,
    meat: base.meat,
    slowed: false,
    shielded: false,
    wave,
  };
}

// 计算护卫柳随风的属性、小屋休整与防御塔加成。
export function computeStats(survival) {
  const bLv = skillLevel(survival.skills?.building ?? 0);
  const upgrades = shashaLevel(survival.shashaXp) - 1;
  const wItem = SURVIVAL_ITEMS[survival.equipped?.weapon];
  const aItem = SURVIVAL_ITEMS[survival.equipped?.armor];
  let maxStamina = 100 + (bLv - 1) * 4 + upgrades * 10;
  let maxHp = 100 + (bLv - 1) * 6 + upgrades * 10;
  let maxMana = 60 + (wItem?.maxMana ?? 0) + upgrades * 5;
  let atk = 10 + (wItem?.atk ?? 0) + (bLv - 1) * 2 + upgrades;
  let def = 4 + (aItem?.def ?? 0) + Math.floor((bLv - 1) * 1.2) + Math.floor(upgrades / 2);
  let magicBonus = wItem?.magicBonus ?? 0;
  let sleepBonus = 0;
  let foodBonus = 0;
  for (const id of survival.placedFurniture ?? []) {
    const f = SURVIVAL_ITEMS[id];
    if (!f) continue;
    maxStamina += f.maxStamina ?? 0;
    maxMana += f.maxMana ?? 0;
    def += f.def ?? 0;
    magicBonus += f.magicBonus ?? 0;
    sleepBonus += f.sleepBonus ?? 0;
    foodBonus += f.foodBonus ?? 0;
  }
  let towerAtk = 0;
  let towerDef = 0;
  let towerSlow = 0;
  let towerManaRegen = 0;
  for (const id of survival.towers ?? []) {
    const t = SURVIVAL_ITEMS[id];
    if (!t) continue;
    towerAtk += t.towerAtk ?? 0;
    towerDef += t.towerDef ?? 0;
    towerSlow = Math.min(0.45, towerSlow + (t.slow ?? 0));
    towerManaRegen += t.manaRegen ?? 0;
  }
  const houseInfo = survival.houseLevel ? HOUSE_LEVELS[Math.min(HOUSE_LEVELS.length, survival.houseLevel) - 1] : null;
  const rating = computeHouseRating(survival);
  const sleepRate = Math.round(((houseInfo?.sleepBase ?? 0) + sleepBonus) * rating.sleepMult);
  return { maxStamina, maxHp, maxMana, atk, def: def + towerDef, magicBonus, towerAtk, towerDef, towerSlow, towerManaRegen, sleepRate, foodBonus, houseRating: rating };
}

// ---------- 4. 墙纸、地板、温馨度评级与材料溯源 ----------
export const ROOM_WALLS = {
  'wall-cream': { name: '暖木奶油', price: 0, wallA: '#fbf3e4', wallB: '#efdfc5', dado: '#dfc4a1', trim: '#c7a47b', beam: '#9e6f49', swatch: '#f5e6cc' },
  'wall-sage':  { name: '鼠尾草绿', price: 35, wallA: '#f0f5ea', wallB: '#d6e3cd', dado: '#c0d2b6', trim: '#8fa885', beam: '#7a5e47', swatch: '#cfe0c4' },
  'wall-sky':   { name: '晴空云纹', price: 45, wallA: '#eef6fc', wallB: '#cfe3f5', dado: '#bcd4ea', trim: '#89a9c9', beam: '#8a6b52', swatch: '#c6dff2' },
  'wall-berry': { name: '暖桃粉墙', price: 50, wallA: '#fcf1ef', wallB: '#f2d8d2', dado: '#e6c2ba', trim: '#c99389', beam: '#8e624d', swatch: '#f0cdc6' },
  'wall-star':  { name: '星夜靛蓝', price: 80, wallA: '#f1eef8', wallB: '#ddd6ed', dado: '#cbc0e3', trim: '#9a8bb8', beam: '#6a587a', swatch: '#5f6796' },
};

export const ROOM_FLOORS = {
  'floor-oak':    { name: '原木拼花', price: 0, floorA: '#d9b184', floorB: '#b98b5b', plank: '#a87c4f', style: 'plank', swatch: '#cca06e' },
  'floor-honey':  { name: '蜂蜜棋盘', price: 40, floorA: '#e8cfa4', floorB: '#c8a572', plank: '#b38c55', style: 'checker', swatch: '#dfbe89' },
  'floor-stone':  { name: '暖灰石板', price: 45, floorA: '#d2cfc6', floorB: '#a9a499', plank: '#8e887d', style: 'stone', swatch: '#beb9af' },
  'floor-velvet': { name: '暖白羊绒', price: 65, floorA: '#f4ebe0', floorB: '#dccdb8', plank: '#c7b59c', style: 'soft', swatch: '#ede1d2' },
  'floor-walnut': { name: '深胡桃木', price: 60, floorA: '#9e7452', floorB: '#6e4c35', plank: '#543927', style: 'plank', swatch: '#855f43' },
};

export const HOUSE_GRADES = [
  { grade: 'C', min: 0,   title: '简朴小屋', sleepMult: 1.0 },
  { grade: 'B', min: 80,  title: '温馨小窝', sleepMult: 1.1 },
  { grade: 'A', min: 160, title: '惬意别院', sleepMult: 1.2 },
  { grade: 'S', min: 260, title: '童话之家', sleepMult: 1.35 },
  { grade: 'SS', min: 360, title: '梦中家园', sleepMult: 1.5 },
];

const FURN_SCORES = {
  'furn-bed': 32, 'furn-hearth': 35, 'furn-shelf': 28, 'furn-painting': 26,
  'furn-window': 24, 'furn-sofa': 28, 'furn-table': 22, 'furn-rug': 20, 'furn-lamp': 20,
};

export function computeHouseRating(survival = {}) {
  const placed = new Set(survival.placedFurniture ?? []);
  let score = 0;
  for (const id of placed) score += FURN_SCORES[id] ?? 18;
  // 功能齐全奖励：床 + 灯 + 餐桌 + 壁炉
  if (['furn-bed', 'furn-lamp', 'furn-table', 'furn-hearth'].every(id => placed.has(id))) {
    score += 40;
  }
  if (survival.roomWall && survival.roomWall !== 'wall-cream') score += 18;
  if (survival.roomFloor && survival.roomFloor !== 'floor-oak') score += 18;
  const lv = Number(survival.houseLevel) || 0;
  const lvMult = lv >= 3 ? 1.4 : lv === 2 ? 1.2 : 1.0;
  score = Math.round(score * lvMult);

  let tierIdx = 0;
  for (let i = HOUSE_GRADES.length - 1; i >= 0; i -= 1) {
    if (score >= HOUSE_GRADES[i].min) { tierIdx = i; break; }
  }
  const cur = HOUSE_GRADES[tierIdx];
  const next = HOUSE_GRADES[tierIdx + 1] ?? null;
  return { score, grade: cur.grade, title: cur.title, sleepMult: cur.sleepMult, nextGrade: next?.grade ?? null, nextMin: next?.min ?? null };
}

export const ITEM_SOURCES = {
  wood:          { tip: '柳随风「林边拾伐 / 深林伐木」或收获银杏树苗', go: 'shasha', label: '去伐木' },
  stone:         { tip: '柳随风「河滩掘石 / 浅层矿洞」采集获得', go: 'shasha', label: '去挖矿' },
  sand:          { tip: '柳随风「河滩掘石」大量挖取', go: 'shasha', label: '去河滩' },
  coal:          { tip: '柳随风「河滩掘石 / 浅层矿洞」采集获得', go: 'shasha', label: '去挖矿' },
  'copper-ore':  { tip: '沙沙「浅层矿洞」开采获得', go: 'shasha', label: '去挖矿' },
  'iron-ore':    { tip: '沙沙「浅层矿洞 / 深层矿脉」开采获得', go: 'shasha', label: '去挖矿' },
  'silver-ore':  { tip: '沙沙「深层矿脉」开采获得', go: 'shasha', label: '去挖矿' },
  'gold-ore':    { tip: '沙沙「深层矿脉」开采获得', go: 'shasha', label: '去挖矿' },
  'beast-pelt':  { tip: '护卫柳随风击退来袭猛兽掉落', go: 'defense', label: '去防卫' },
  'beast-meat':  { tip: '护卫柳随风击退来袭猛兽掉落', go: 'defense', label: '去防卫' },
  fruit:         { tip: '柳随风伐木或摇一摇银杏树掉落', go: 'shasha', label: '去伐木' },
  gold:          { tip: '拾叶施肥或柳随风伐木收获', go: 'shasha', label: '去伐木' },
  flower:        { tip: '小花圃或照顾动物/伐木获得', go: 'farm', label: '去菜圃' },
  crystal:       { tip: '冬季探索或挖掘宝箱获得', go: 'craft', label: '留在此处' },
  amethyst:      { tip: '挖掘后院宝箱或水獭亲密寻宝获得', go: 'craft', label: '留在此处' },
  plank:         { tip: '徒手合成：木材 ×2 → 木板 ×2', go: 'filter:smelt', label: '看熔炼' },
  torch:         { tip: '徒手合成：木材 ×1 + 煤 ×1 → 火把 ×3', go: 'filter:smelt', label: '看熔炼' },
  glass:         { tip: '熔炉烧制：沙子 ×3 + 煤 ×1 → 玻璃块 ×2', go: 'filter:smelt', label: '看熔炼' },
  'copper-bar':  { tip: '熔炉烧制：铜矿 ×3 + 煤 ×1 → 铜锭 ×1', go: 'filter:smelt', label: '看熔炼' },
  'iron-bar':    { tip: '熔炉烧制：铁矿 ×3 + 煤 ×1 → 铁锭 ×1', go: 'filter:smelt', label: '看熔炼' },
  'silver-bar':  { tip: '熔炉烧制：银矿 ×3 + 煤 ×2 → 银锭 ×1', go: 'filter:smelt', label: '看熔炼' },
  'gold-bar':    { tip: '熔炉烧制：金矿 ×3 + 煤 ×2 → 金锭 ×1', go: 'filter:smelt', label: '看熔炼' },
};

export function allAlivePets(survival) {
  const eaten = new Set(survival.eatenPets ?? []);
  return PET_IDS.filter(id => !eaten.has(id));
}
