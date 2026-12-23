// 小院营造与许愿池：设施升级、装饰摆放、转盘抽奖和神秘商人的共用规则。
// 前后端都从这里取数：升级费与效果由服务端结算，转盘与商人的货架按时段确定性生成，
// 这样各端看到的是同一批宝物，服务端也能复算出抽中哪一格。

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// 设施升级：每级让对应的收获时间缩短 8%，最高 5 级。
export const UPGRADES = {
  farm: { id: 'farm', maxLevel: 5, baseCost: 300 },
  ranch: { id: 'ranch', maxLevel: 5, baseCost: 300 },
};
export const SPEED_PER_LEVEL = 0.08;

// 从当前等级升到下一级要花的沙币：Lv1→2 300、Lv2→3 600、Lv3→4 1200、Lv4→5 2400。
export function upgradeCost(id, level) {
  const spec = UPGRADES[id];
  if (!spec) return Infinity;
  return Math.round(spec.baseCost * 2 ** (level - 1));
}

// 某个等级下的时间缩短比例：Lv1 为 0，Lv5 为 32%。
export function upgradeSpeed(level) {
  const lv = Number.isSafeInteger(level) ? level : 1;
  return Math.min(0.5, Math.max(0, lv - 1) * SPEED_PER_LEVEL);
}

// 装饰放在 #scene-depth 里，x / y 是场景宽度的百分比（y 为底边），w 是宽度（cqw）。
// 位置避开菜圃（左下）和牧场（右下）的主要互动区，只作观赏，不接收点击。
export const DECOR = [
  { id: 'street-lamp', price: 180, x: 35, y: 46, w: 4 },
  { id: 'stone-lantern', price: 120, x: 65, y: 46, w: 3.4 },
  { id: 'flowerbed', price: 160, x: 26, y: 44, w: 6 },
  { id: 'bench', price: 200, x: 74, y: 44, w: 6 },
  { id: 'mailbox', price: 90, x: 40.5, y: 42, w: 2.6 },
  { id: 'pinwheel', price: 110, x: 59.5, y: 40, w: 2.8 },
  { id: 'birdbath', price: 140, x: 61, y: 32, w: 3.6 },
  { id: 'telescope', price: 300, x: 39, y: 33, w: 3 },
  { id: 'bonsai', price: 400, x: 44, y: 39, w: 3.4 },
  { id: 'koi-pond', price: 800, x: 19, y: 45, w: 8 },
  { id: 'fountain', price: 2200, x: 8, y: 44, w: 9 },
  { id: 'gazebo', price: 3200, x: 88, y: 44, w: 10 },
  { id: 'pool', price: 5000, x: 50, y: 9, w: 20 },
];
export const DECOR_BY_ID = new Map(DECOR.map(item => [item.id, item]));

// 宝物单价（与 server/_shared/treasure-state.js 的 prices 保持一致）。
// 只用于奖池期望与神秘商人定价，不参与出售结算。
export const ESTATE_PRICES = {
  pebble: 5, bone: 8, shell: 10, glass: 12, mahjong: 16, medal: 12,
  'old-coin': 20, amethyst: 30, soup: 20, jelly: 35, lingerie: 60, panties: 100,
  'liu-integrity': 80, 'liu-peanut-cake': 40, 'liu-fried-rice': 70, 'liu-keyboard': 32, 'liu-lamb-noodles': 45,
};

// 许愿池转盘：花 60 沙币转一格，6 格宝物每 2 小时换一批，花 20 沙币可以立刻换一批。
// 奖池期望单价约 35，单抽回报约 58%，剩下的 42% 就是沙币的回收。
export const WHEEL_COST = 60;
export const WHEEL_REFRESH_COST = 20;
export const WHEEL_SIZE = 6;
export const WHEEL_ROTATE_MS = 2 * HOUR;
export const WHEEL_POOL = [
  'pebble', 'bone', 'shell', 'glass', 'mahjong', 'medal', 'old-coin', 'amethyst', 'soup', 'jelly',
  'lingerie', 'panties', 'liu-integrity', 'liu-peanut-cake', 'liu-fried-rice', 'liu-keyboard', 'liu-lamb-noodles',
];

// 神秘商人随柳风：每 4 小时摆 3 件稀有宝物，按出售价格的 2 倍出售，每轮每件只能买一次。
// 买价比卖价高，不能靠转手套利，只是给等不及挖宝的人一个补图鉴的渠道。
export const MERCHANT_ROTATE_MS = 4 * HOUR;
export const MERCHANT_OFFERS = 3;
export const MERCHANT_MARKUP = 2;
export const MERCHANT_POOL = [
  'old-coin', 'amethyst', 'soup', 'jelly', 'lingerie', 'panties',
  'liu-integrity', 'liu-fried-rice', 'liu-peanut-cake', 'liu-lamb-noodles', 'liu-keyboard',
];

export function merchantPrice(id) {
  return Math.ceil((ESTATE_PRICES[id] ?? 0) * MERCHANT_MARKUP);
}

// 小型确定性随机数：同一时段、同一刷新次数在各端得到同一批宝物。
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

export function wheelPrizes(slot, refresh = 0) {
  const rng = mulberry32(Math.imul(slot + 1, 2654435761) ^ Math.imul(refresh + 1, 40503) ^ 0x51ed270b);
  return pickWithoutRepeat(WHEEL_POOL, WHEEL_SIZE, rng);
}

export function merchantSlot(now) {
  return Math.floor(now / MERCHANT_ROTATE_MS);
}

export function merchantOffers(slot) {
  const rng = mulberry32(Math.imul(slot + 1, 2246822519) ^ 0x9e3779b9);
  return pickWithoutRepeat(MERCHANT_POOL, MERCHANT_OFFERS, rng).map(id => ({ id, price: merchantPrice(id) }));
}

// 读取并清洗存档：老存档没有 estate 字段时回到 1 级设施、没有装饰。
export function readEstate(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const upgrades = {};
  for (const [id, spec] of Object.entries(UPGRADES)) {
    const raw = s.upgrades?.[id];
    const level = Number.isSafeInteger(raw) ? raw : 1;
    upgrades[id] = Math.min(spec.maxLevel, Math.max(1, level));
  }
  const decor = {};
  for (const item of DECOR) if (s.decor?.[item.id] > 0) decor[item.id] = 1;
  const wheel = {
    slot: Number.isSafeInteger(s.wheel?.slot) ? s.wheel.slot : -1,
    refresh: Number.isSafeInteger(s.wheel?.refresh) && s.wheel.refresh >= 0 ? s.wheel.refresh : 0,
    spins: Number.isSafeInteger(s.wheel?.spins) && s.wheel.spins >= 0 ? s.wheel.spins : 0,
  };
  const merchant = {
    slot: Number.isSafeInteger(s.merchant?.slot) ? s.merchant.slot : -1,
    bought: Array.isArray(s.merchant?.bought) ? s.merchant.bought.filter(id => MERCHANT_POOL.includes(id)) : [],
  };
  return { upgrades, decor, wheel, merchant };
}
