// 小院娱乐：美食大转盘、美食盲盒、哆啦A梦神奇口袋、刮刮乐和物品盲盒的共用规则。
// 前端只负责展示和动画，扣费、随机结果与入库都在服务端按这里的同一份表结算。
import { CROPS, FARM_PRODUCTS } from './farm-rules.mjs?v=1.5.0';
import { SURVIVAL_ITEMS } from './survival-rules.mjs?v=1.4.0';
import { KITCHEN_RECIPES } from './kitchen-rules.mjs?v=1.7.0';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// ---------- 1. 美食大转盘 ----------
// 每小时整点换一批 8 道饭店菜品；同一小时内各端看到的是同一批，转到的菜品放上备餐架。
export const WHEEL_COST = 5;
export const WHEEL_SIZE = 8;
export const WHEEL_ROTATE_MS = HOUR;
export const WHEEL_MAX_SPINS = 3;
const KITCHEN_DISH_GLYPHS = {
  scallopedCake: '🫓', carrotBun: '🥟', pumpkinPorridge: '🥣', harvestStew: '🍲',
  fruitPlate: '🍇', fruitPie: '🥧', fruitCustard: '🍮', fruitSalad: '🥗',
  berryJuice: '🧃', berryJam: '🍞', berryMilk: '🥤', milkBread: '🥖',
  pumpkinSoup: '🍜', carrotCake: '🥮', yakYogurt: '🍶', berryCake: '🍰',
  steamedEgg: '🥚', eggPancake: '🍳', saltedDuckEgg: '🥚', goatPudding: '🍨',
  gooseOmelet: '🍳', meatBun: '🥠', pumpkinStew: '🍛', truffleEgg: '🍄',
};
export const WHEEL_DISH_COPY = Object.fromEntries(
  Object.entries(KITCHEN_RECIPES).map(([id, recipe]) => [id, {
    id, name: recipe.name, glyph: KITCHEN_DISH_GLYPHS[id] ?? '🍲', price: recipe.price,
  }]),
);
// 转盘只出菜圃/果园种得出的田园菜：食材必须全是可种植作物（苹果、小麦这类）或树果，
// 牛奶、蛋、肉、松露等牧场与采集产物不上转盘。
const WHEEL_INGREDIENTS = new Set([
  ...Object.keys(CROPS).filter(id => (CROPS[id].sellCoins ?? 0) > 0),
  'fruit',
]);
export const WHEEL_POOL = Object.entries(KITCHEN_RECIPES)
  .filter(([, recipe]) => Object.keys(recipe.needs).every(key => WHEEL_INGREDIENTS.has(key)))
  .map(([id]) => id);

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWithoutRepeat(pool, count, rng) {
  const left = [...pool];
  const picked = [];
  while (picked.length < count && left.length) {
    picked.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
  }
  return picked;
}

export function wheelSlot(now) {
  return Math.floor(now / WHEEL_ROTATE_MS);
}

export function wheelItems(slot) {
  const rng = mulberry32(Math.imul(slot + 1, 2654435761) ^ 0x6a09e667);
  return pickWithoutRepeat(WHEEL_POOL, Math.min(WHEEL_SIZE, WHEEL_POOL.length), rng);
}

// ---------- 2. 美食盲盒 ----------
// 开出一份随机合成的菜品。菜品价值按两种食材的市价折算，再乘品质倍率，可出售换成沙币。
export const GOURMET_COST = 15;
export const GOURMET_LIMIT = 24;
export const GOURMET_TIERS = {
  common: { name: '家常', stars: 1 },
  fine: { name: '精品', stars: 2 },
  premium: { name: '珍品', stars: 3 },
  legend: { name: '传世', stars: 4 },
};
const GOURMET_TIER_TABLE = [
  { tier: 'common', weight: 58, mult: 1 },
  { tier: 'fine', weight: 28, mult: 1.5 },
  { tier: 'premium', weight: 11, mult: 2.2 },
  { tier: 'legend', weight: 3, mult: 3.2 },
];
const DISH_STYLES = [
  { suffix: '炖盅', glyph: '🍲' },
  { suffix: '小炒', glyph: '🥘' },
  { suffix: '卷', glyph: '🌯' },
  { suffix: '塔', glyph: '🥧' },
  { suffix: '汤', glyph: '🍜' },
  { suffix: '煲', glyph: '🍛' },
  { suffix: '拼盘', glyph: '🍱' },
  { suffix: '烤派', glyph: '🥧' },
  { suffix: '蒸蛋', glyph: '🍮' },
  { suffix: '凉拌', glyph: '🥗' },
];
const DISH_INGREDIENT_IDS = [
  ...Object.values(CROPS).filter(crop => crop.sellCoins > 0).map(crop => crop.id),
  'milk', 'egg', 'duckEgg', 'goatMilk', 'gooseEgg', 'truffle', 'meat',
];
const DISH_INGREDIENTS = [...new Set(DISH_INGREDIENT_IDS)]
  .map(id => FARM_PRODUCTS[id])
  .filter(Boolean);

function pickWeighted(table, rng) {
  const total = table.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng() * total;
  for (const entry of table) {
    roll -= entry.weight;
    if (roll < 0) return entry;
  }
  return table[table.length - 1];
}

export function makeFusionDish(rng = Math.random, id = '') {
  const pool = [...DISH_INGREDIENTS];
  const first = pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const second = pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const style = DISH_STYLES[Math.floor(rng() * DISH_STYLES.length)];
  const tier = pickWeighted(GOURMET_TIER_TABLE, rng);
  const base = (first.price + second.price) / 20;
  const value = Math.max(3, Math.round(base * tier.mult * (0.85 + rng() * 0.3)));
  return {
    id: id || `dish-${Date.now().toString(36)}-${Math.floor(rng() * 1e8).toString(36)}`,
    name: `${first.name}${second.name}${style.suffix}`,
    glyph: style.glyph,
    ingredients: [
      { id: first.id, name: first.name, glyph: first.glyph },
      { id: second.id, name: second.name, glyph: second.glyph },
    ],
    tier: tier.tier,
    value,
    at: Date.now(),
  };
}

// ---------- 3. 哆啦A梦的神奇口袋 ----------
export const POCKET_COST = 80;
export const POCKET_ITEMS = {
  fertilizer: {
    id: 'fertilizer', name: '强力化肥', glyph: '🧪', weight: 20,
    desc: '立刻催熟菜地里所有正在生长的作物。',
  },
  'review-cleaner': {
    id: 'review-cleaner', name: '差评净', glyph: '🧽', weight: 16,
    desc: '消除沙沙饭店的 1 条差评。',
  },
  greenhouse: {
    id: 'greenhouse', name: '温室大棚', glyph: '🏡', weight: 5, unique: true,
    desc: '菜地作物成熟速度永久 +20%，获得后从口袋中移除。',
  },
  hourglass: {
    id: 'hourglass', name: '时光沙漏', glyph: '⏳', weight: 15,
    desc: '所有生长中作物的剩余成熟时间缩短 50%。',
  },
  'bamboo-copter': {
    id: 'bamboo-copter', name: '竹蜻蜓', glyph: '🚁', weight: 13,
    desc: '立刻完成沙沙正在进行中的采集、伐木或挖矿任务。',
  },
  'animal-biscuit': {
    id: 'animal-biscuit', name: '翻译魔芋', glyph: '🍪', weight: 15,
    desc: '免费喂饱牧场里所有待喂的动物，立刻开始生产。',
  },
  'lucky-bell': {
    id: 'lucky-bell', name: '招财铃铛', glyph: '🔔', weight: 10,
    desc: '摇一摇，立刻获得 66 沙币。',
  },
  'ward-charm': {
    id: 'ward-charm', name: '护院符', glyph: '🧿', weight: 8,
    desc: '立刻驱散当前来袭的猛兽（不获得战利品）。',
  },
  'memory-bread': {
    id: 'memory-bread', name: '记忆面包', glyph: '🍞', weight: 15,
    desc: '沙沙体力 +60，柳随风生命 +40、法力 +40。',
  },
};

export function pocketPool(hasGreenhouse = false) {
  return Object.values(POCKET_ITEMS).filter(item => !(item.unique && hasGreenhouse));
}

export function drawPocketItem(hasGreenhouse = false, rng = Math.random) {
  const pool = pocketPool(hasGreenhouse);
  const picked = pickWeighted(pool, rng);
  return picked.id;
}

// ---------- 4. 刮刮乐 ----------
// 20 沙币一张，3×3 九宫格。横、竖、斜连成三个相同金额即中奖；
// “谢谢惠顾”用 null 表示。奖池期望约 5.95 沙币，返奖约三成，长期是沙币回收口。
export const SCRATCH_COST = 20;
export const SCRATCH_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];
export const SCRATCH_PRIZES = [
  { prize: 0, weight: 40 },
  { prize: 2, weight: 25 },
  { prize: 5, weight: 15 },
  { prize: 10, weight: 10 },
  { prize: 20, weight: 6 },
  { prize: 50, weight: 3 },
  { prize: 100, weight: 1 },
];
const SCRATCH_DECOYS = [2, 5, 10, 20, 50];

function winningLinesOf(grid) {
  return SCRATCH_LINES.filter(([a, b, c]) => grid[a] > 0 && grid[a] === grid[b] && grid[b] === grid[c]);
}

export function makeScratchTicket(rng = Math.random) {
  const { prize } = pickWeighted(SCRATCH_PRIZES, rng);
  const grid = Array(9).fill(null);
  const winLine = prize > 0 ? SCRATCH_LINES[Math.floor(rng() * SCRATCH_LINES.length)] : null;
  if (winLine) for (const index of winLine) grid[index] = prize;
  // 其余格子零星放一些不构成三连的金额，让它更像现实里的刮刮乐。
  for (let i = 0; i < 9; i += 1) {
    if (grid[i] !== null) continue;
    if (rng() < 0.45) continue;
    const amount = SCRATCH_DECOYS[Math.floor(rng() * SCRATCH_DECOYS.length)];
    const previous = grid[i];
    grid[i] = amount;
    const lines = winningLinesOf(grid);
    if (lines.length > (prize > 0 ? 1 : 0)) grid[i] = previous;
  }
  return { grid, prize, line: winLine ? SCRATCH_LINES.indexOf(winLine) : null };
}

// ---------- 5. 物品盲盒 ----------
export const ITEM_BOX_COST = 20;
export const ITEM_BOX_POOL = [
  { id: 'wood', name: '木材', glyph: '🪵', min: 5, max: 10, weight: 20 },
  { id: 'stone', name: '石头', glyph: '⛰️', min: 4, max: 8, weight: 18 },
  { id: 'sand', name: '沙子', glyph: '🏜️', min: 4, max: 8, weight: 14 },
  { id: 'coal', name: '煤', glyph: '🪨', min: 2, max: 5, weight: 12 },
  { id: 'fruit', name: '树果', glyph: '🍎', min: 2, max: 4, weight: 10 },
  { id: 'flower', name: '鲜花', glyph: '🌸', min: 2, max: 4, weight: 8 },
  { id: 'copper-ore', name: '铜矿', glyph: '🟠', min: 2, max: 4, weight: 8 },
  { id: 'iron-ore', name: '铁矿', glyph: '⚙️', min: 1, max: 3, weight: 6 },
  { id: 'gold', name: '金叶子', glyph: '🍂', min: 2, max: 5, weight: 4 },
  { id: 'crystal', name: '雪花结晶', glyph: '❄️', min: 1, max: 3, weight: 3 },
  { id: 'silver-ore', name: '银矿', glyph: '⚪', min: 1, max: 2, weight: 3 },
  { id: 'gold-ore', name: '金矿', glyph: '🟡', min: 1, max: 2, weight: 2 },
  { id: 'beast-meat', name: '兽肉', glyph: '🥩', min: 1, max: 1, weight: 2 },
  { id: 'beast-pelt', name: '野兽皮毛', glyph: '🧥', min: 1, max: 1, weight: 2 },
];

export function rollItemBox(rng = Math.random) {
  const entry = pickWeighted(ITEM_BOX_POOL, rng);
  const qty = entry.min + Math.floor(rng() * (entry.max - entry.min + 1));
  const bag = Object.hasOwn(SURVIVAL_ITEMS, entry.id) ? 'survival' : 'material';
  return { id: entry.id, qty, name: entry.name, glyph: entry.glyph, bag };
}

// ---------- 存档清洗 ----------
const count = (value, max = Number.MAX_SAFE_INTEGER) => (
  Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0
);

function cleanDish(dish) {
  if (!dish || typeof dish !== 'object') return null;
  if (typeof dish.id !== 'string' || !dish.id || dish.id.length > 48) return null;
  if (typeof dish.name !== 'string' || !dish.name || dish.name.length > 40) return null;
  if (typeof dish.glyph !== 'string' || dish.glyph.length > 8) return null;
  if (typeof dish.tier !== 'string' || !Object.hasOwn(GOURMET_TIERS, dish.tier)) return null;
  if (!Number.isSafeInteger(dish.value) || dish.value < 1 || dish.value > 100000) return null;
  if (!Array.isArray(dish.ingredients) || dish.ingredients.length !== 2) return null;
  const ingredients = [];
  for (const item of dish.ingredients) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string'
      || typeof item.glyph !== 'string' || item.name.length > 24) return null;
    ingredients.push({ id: item.id, name: item.name, glyph: item.glyph });
  }
  return {
    id: dish.id, name: dish.name, glyph: dish.glyph, ingredients, tier: dish.tier,
    value: dish.value, at: Number.isFinite(dish.at) ? dish.at : Date.now(),
  };
}

export function readEntertainment(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const pocketItems = {};
  for (const id of Object.keys(POCKET_ITEMS)) {
    if (id === 'greenhouse') continue;
    const qty = count(s.pocket?.items?.[id], 99);
    if (qty) pocketItems[id] = qty;
  }
  const dishes = Array.isArray(s.gourmet?.dishes)
    ? s.gourmet.dishes.map(cleanDish).filter(Boolean).slice(0, GOURMET_LIMIT) : [];
  return {
    wheel: {
      slot: Number.isSafeInteger(s.wheel?.slot) ? s.wheel.slot : -1,
      spins: count(s.wheel?.spins, WHEEL_MAX_SPINS),
    },
    gourmet: {
      opened: count(s.gourmet?.opened), sold: count(s.gourmet?.sold), dishes,
    },
    pocket: {
      draws: count(s.pocket?.draws),
      greenhouse: Boolean(s.pocket?.greenhouse),
      items: pocketItems,
    },
    scratch: {
      played: count(s.scratch?.played),
      won: count(s.scratch?.won),
      totalPrize: count(s.scratch?.totalPrize),
    },
    itemBox: { opened: count(s.itemBox?.opened) },
  };
}
