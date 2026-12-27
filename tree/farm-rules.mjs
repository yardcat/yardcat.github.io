// 前后端共用的农田菜圃（左侧）与牧场（右侧）规则模块。
import { isRainyAt } from './season-schedule.mjs?v=1.2.0';

export const FARM_GRID_SIZE = 3;
export const FARM_PLOTS = FARM_GRID_SIZE ** 2;
export const RANCH_CAPACITY = 8;
export const FEED_COST_COINS = 12;
export const FEEDER_PRICE = 300;
export const FEEDER_CAPACITY = 256;
export const MEAT_YIELD = { cow: 3, sheep: 2, hen: 1, duck: 1, goat: 2, rabbit: 1, goose: 2, pig: 5 };
export const WATER_SPEED_RATIO = 0.25;
const MIN = 60 * 1000;

// 单块土地的累计价格。直接买高档或分次补差价，总花费相同。
export const SOILS = {
  normal: { id: 'normal', name: '普通地', price: 0, time: 1, yield: 1 },
  black: { id: 'black', name: '黑土地', price: 300, time: 2, yield: 3 },
  silver: { id: 'silver', name: '银土地', price: 900, time: 3, yield: 5 },
  gold: { id: 'gold', name: '金土地', price: 2100, time: 4, yield: 8 },
};

export function soilAt(farm, slot) {
  const id = farm.soils?.[slot];
  return typeof id === 'string' && Object.hasOwn(SOILS, id) ? SOILS[id] : SOILS.normal;
}

export function cropGrowMs(crop, soil, farmSpeed, greenhouse) {
  return Math.max(1000, Math.round(crop.growMs * soil.time * (1 - farmSpeed) * (greenhouse ? .8 : 1)));
}

export function plantingPlan(farm, crop) {
  const slots = farm.plots.flatMap((plot, i) => plot ? [] : [i]);
  const cost = slots.length * crop.seedCost;
  // 共用农场遇到版本冲突会重试，连同地号、土地等级一起核对，避免种到别处。
  const quote = [cost, ...slots.map(i => i + '-' + soilAt(farm, i).id)].join('|');
  return { slots, cost, quote };
}

// 果实既能直接食用，也能当作小铺的鲜果食材；价目与恢复值在这里统一维护。
const ORCHARD = Object.fromEntries([
  // ID、名称、图标、解锁费、种子费、成熟分钟、售价、体力、生命、法力
  ['tangerine', '蜜橘', '🍊', 65, 22, 24, 64, 24, 10, 12],
  ['pear', '秋月梨', '🍐', 70, 24, 26, 70, 30, 16, 0],
  ['redApple', '红苹果', '🍎', 85, 26, 30, 79, 34, 18, 0],
  ['greenApple', '青苹果', '🍏', 90, 27, 32, 84, 25, 10, 20],
  ['lemon', '香柠檬', '🍋', 90, 27, 30, 82, 12, 6, 30],
  ['lime', '青柠', '🍋‍🟩', 95, 28, 34, 88, 16, 10, 28],
  ['apricot', '金杏', '🍑', 100, 29, 36, 92, 22, 27, 8],
  ['plum', '乌李', '🟣', 105, 30, 38, 96, 20, 20, 22],
  ['peach', '水蜜桃', '🍑', 115, 32, 42, 104, 38, 24, 6],
  ['persimmon', '甜柿', '🟠', 125, 34, 44, 110, 34, 30, 0],
  ['banana', '蜜蕉', '🍌', 130, 36, 46, 118, 46, 10, 8],
  ['blueberry', '蓝莓', '🫐', 140, 37, 48, 124, 18, 12, 36],
  ['raspberry', '覆盆子', '🔴', 150, 39, 50, 132, 26, 26, 24],
  ['mulberry', '桑葚', '🟣', 155, 40, 52, 138, 24, 25, 28],
  ['hawthorn', '山楂', '🔴', 160, 42, 54, 144, 22, 34, 18],
  ['kiwi', '猕猴桃', '🥝', 175, 45, 58, 156, 30, 28, 28],
  ['cherry', '红樱桃', '🍒', 185, 47, 62, 165, 28, 38, 22],
  ['grapefruit', '红心柚', '🍊', 195, 50, 66, 180, 37, 20, 35],
  ['mango', '蜜芒', '🥭', 205, 54, 70, 195, 50, 18, 26],
  ['pineapple', '菠萝', '🍍', 220, 58, 76, 216, 44, 24, 36],
  ['pomegranate', '红石榴', '🔴', 235, 64, 84, 242, 26, 48, 32],
].map(([id, name, glyph, unlockCost, seedCost, minutes, sellCoins, stamina, hp, mana]) => [id, {
  id, name, glyph, unlockCost, seedCost, growMs: minutes * MIN, sellCoins, stamina, hp, mana, fruit: true,
}]));

// 仓库按品种存花，另给一份通用鲜花材料，合成和送礼沿用原有库存。
const FLOWERS = Object.fromEntries([
  // ID、名称、图标、种子费、成熟分钟、售价
  ['michelia', '含笑', '🌼', 21, 30, 62],
  ['symplocos', '山矾', '🌼', 16, 22, 46],
  ['wintersweet', '腊梅', '🌼', 32, 45, 96],
  ['hydrangea', '绣球', '💠', 30, 42, 90],
  ['rose', '玫瑰', '🌹', 24, 35, 73],
  ['chrysanthemum', '菊花', '🌼', 18, 25, 52],
  ['jasmine', '茉莉', '🌼', 15, 20, 42],
  ['osmanthus', '桂花', '🌼', 22, 32, 66],
  ['cherryBlossom', '樱花', '🌸', 26, 38, 79],
  ['peony', '牡丹', '🌺', 38, 55, 118],
  ['lily', '百合', '⚜️', 25, 36, 75],
  ['tulip', '郁金香', '🌷', 20, 28, 58],
  ['lavender', '薰衣草', '🪻', 19, 26, 54],
  ['morningGlory', '牵牛花', '💠', 13, 18, 37],
  ['camellia', '山茶花', '🌺', 28, 40, 84],
  ['mothOrchid', '蝴蝶兰', '🌸', 36, 50, 108],
  ['cymbidium', '兰花', '🌼', 28, 40, 84],
  ['nightBloom', '昙花', '🌼', 40, 58, 120],
  ['lycoris', '彼岸花', '🌺', 33, 46, 98],
  ['hyacinth', '风信子', '🪻', 22, 31, 65],
  ['clover', '四叶草', '🍀', 12, 16, 34],
  ['moonwort', '苍月草', '💠', 32, 45, 96],
  ['rainbow', '七彩花', '🌸', 36, 51, 108],
  // 后院的原创花种。
  ['mistBell', '雾铃花', '🪻', 20, 28, 60],
  ['plume', '绯羽花', '🌸', 24, 34, 72],
  ['lakeCup', '澄湖盏', '💠', 27, 38, 80],
  ['goldFan', '金扇蝶', '🌼', 25, 35, 74],
  ['ivoryCrescent', '月弦花', '🌼', 31, 44, 92],
  ['lilacKite', '紫鸢翎', '🪻', 29, 42, 88],
  ['dawnLantern', '朝霞灯', '🌺', 23, 32, 68],
  ['jadeSilk', '翡翠绡', '🌼', 34, 48, 102],
  ['indigoStar', '靛星雨', '💠', 26, 37, 78],
  ['rougeFan', '胭脂扇', '🌸', 30, 43, 90],
].map(([id, name, glyph, seedCost, minutes, sellCoins]) => [id, {
  id, name, glyph, seedCost, growMs: minutes * MIN, sellCoins, flower: true,
  stamina: 0, hp: 0, mana: 0, bonusMaterial: 'flower', bonusCount: 1,
}]));

export const CROPS = {
  wheat: {
    id: 'wheat', name: '小麦', glyph: '🌾',
    seedCost: 8, growMs: 10 * MIN, sellCoins: 24,
    stamina: 18, hp: 5, mana: 0,
    desc: '金黄饱穗，可卖出或给柳随风补体力。',
  },
  carrot: {
    id: 'carrot', name: '胡萝卜', glyph: '🥕',
    seedCost: 12, growMs: 15 * MIN, sellCoins: 36,
    stamina: 26, hp: 10, mana: 0,
    desc: '清甜爽脆，牧场与小院都很喜欢。',
  },
  sunflower: {
    id: 'sunflower', name: '向日葵', glyph: '🌻',
    seedCost: 18, growMs: 25 * MIN, sellCoins: 52,
    stamina: 10, hp: 6, mana: 16,
    bonusMaterial: 'flower', bonusCount: 1,
    desc: '成熟附赠鲜花材料，也可恢复法力。',
  },
  pumpkin: {
    id: 'pumpkin', name: '南瓜', glyph: '🎃',
    seedCost: 25, growMs: 40 * MIN, sellCoins: 78,
    stamina: 40, hp: 18, mana: 0,
    desc: '圆滚滚的大南瓜，饱腹度很高。',
  },
  strawberry: {
    id: 'strawberry', name: '草莓', glyph: '🍓',
    fruit: true, unlockCost: 110, seedCost: 35, growMs: 55 * MIN, sellCoins: 108,
    stamina: 32, hp: 20, mana: 18,
    bonusMaterial: 'fruit', bonusCount: 1,
    desc: '香甜多汁，附赠树果材料并回体力法力。',
  },
  sapling: {
    id: 'sapling', name: '银杏树苗', glyph: '🌳',
    seedCost: 20, growMs: 30 * MIN, sellCoins: 0,
    stamina: 0, hp: 0, mana: 0,
    bonusMaterial: 'wood', bonusCount: 5,
    desc: '田园伐木好帮手，成熟收获 5 根木材。',
  },
  // 高级作物：先用沙币永久解锁，之后才能播种，收益和回复都高于普通作物。
  grape: {
    id: 'grape', name: '葡萄', glyph: '🍇',
    fruit: true, unlockCost: 120, seedCost: 45, growMs: 60 * MIN, sellCoins: 150,
    stamina: 34, hp: 18, mana: 24,
    bonusMaterial: 'fruit', bonusCount: 2,
    desc: '高级作物。香甜多汁的葡萄，成熟附赠 2 份树果材料。',
  },
  watermelon: {
    id: 'watermelon', name: '西瓜', glyph: '🍉',
    fruit: true, unlockCost: 240, seedCost: 72, growMs: 90 * MIN, sellCoins: 260,
    stamina: 58, hp: 26, mana: 0,
    desc: '高级作物。沙瓤大西瓜，解暑又饱腹，卖价可观。',
  },
  lingzhi: {
    id: 'lingzhi', name: '灵芝', glyph: '🍄',
    unlockCost: 360, seedCost: 96, growMs: 120 * MIN, sellCoins: 380,
    stamina: 20, hp: 40, mana: 48,
    desc: '高级作物。珍贵的林间灵芝，大补生命与法力。',
  },
  ...ORCHARD,
  ...FLOWERS,
};

export const CROP_LIST = Object.values(CROPS);
export const FLOWER_LIST = Object.values(FLOWERS);
export const FRUIT_LIST = CROP_LIST.filter(crop => crop.fruit).sort((a, b) => a.unlockCost - b.unlockCost);

// 向日葵仍在普通作物里，也能和新花种一起摆在草地上。
export function canPlaceFlower(crop) {
  return typeof crop === 'string' && Object.hasOwn(CROPS, crop) && (CROPS[crop].flower || crop === 'sunflower');
}

export const VASE_PRICES = {
  'vase-clay': 30, 'vase-catnap': 38, 'vase-glass': 42,
  'vase-pleats': 44, 'vase-jadeRing': 48, 'vase-ginkgo': 58,
  'vase-nautilus': 64, 'vase-celadon': 66, 'vase-peach': 80,
  'vase-carp': 88, 'vase-swan': 96, 'vase-blue': 108,
  'vase-crescent': 114, 'vase-mistPeak': 122, 'vase-crystalwing': 136,
  'vase-night': 148,
};
export const VASE_CAPACITY = 3;
export const isVase = id => typeof id === 'string' && Object.hasOwn(VASE_PRICES, id);
export const validStems = stems => Array.isArray(stems) && stems.length <= VASE_CAPACITY
  && stems.every(canPlaceFlower);

// 宝箱遇到版本冲突会自动重试，只有原瓶的位置和花枝都没变才能继续。
export function sameVase(placed, previous) {
  return isVase(placed?.vase) && placed.vase === previous?.vase
    && placed.x === previous.x && placed.y === previous.y
    && validStems(previous.stems) && placed.stems.join() === previous.stems.join();
}

// 换花时先把原瓶里的花枝算回可用量，同品种也能插多枝。
export function flowerStock(products, stems) {
  const stock = { ...products };
  for (const crop of stems) stock[crop] = (stock[crop] ?? 0) + 1;
  return stock;
}

// 保存的是花根相对整个小院左上角的百分比，手机横向滑动只改变视野。
export const FLOWER_GROUND = { left: 2, right: 98, top: 47, bottom: 98 };
function isFlowerGround(x, y) {
  const { left, right, top, bottom } = FLOWER_GROUND;
  return Number.isFinite(x) && Number.isFinite(y) && x >= left && x <= right && y >= top && y <= bottom;
}

export function flowerSpotError(flowers, x, y, movingId, vase) {
  if (!isFlowerGround(x, y)) return '请选河岸下方的草地。';
  // 花冠可以交叠，花根和瓶底按各自的宽度留出椭圆形的空地。
  for (const f of flowers) {
    if (f.id === movingId) continue;
    const gap = (vase ? 1.6 : 1) + (f.vase ? 1.6 : 1);
    if (Math.hypot(f.x - x, (f.y - y) / .7) < gap) return '这里已经有花或花瓶了，往旁边挪一点吧。';
  }
  return '';
}

export const RANCH_ANIMALS = {
  cow: {
    id: 'cow', name: '奶牛', glyph: '🐄',
    cost: 180, produceMs: 45 * MIN,
    productId: 'milk', productName: '鲜牛奶', productGlyph: '🥛',
    productPrice: 48, stamina: 36, hp: 16, mana: 20,
    desc: '温顺产奶，鲜牛奶售卖和补体力都很值。',
  },
  sheep: {
    id: 'sheep', name: '绵羊', glyph: '🐑',
    cost: 150, produceMs: 40 * MIN,
    productId: 'wool', productName: '绵羊毛', productGlyph: '🧶',
    productPrice: 42, stamina: 0, hp: 0, mana: 0,
    desc: '毛茸茸的小羊，定期产绵羊毛换沙币。',
  },
  hen: {
    id: 'hen', name: '母鸡', glyph: '🐔',
    cost: 80, produceMs: 20 * MIN,
    productId: 'egg', productName: '鸡蛋', productGlyph: '🥚',
    productPrice: 28, stamina: 18, hp: 6, mana: 0,
  },
  duck: {
    id: 'duck', name: '鸭子', glyph: '🦆',
    cost: 110, produceMs: 30 * MIN,
    productId: 'duckEgg', productName: '鸭蛋', productGlyph: '🥚',
    productPrice: 36, stamina: 24, hp: 8, mana: 0,
  },
  goat: {
    id: 'goat', name: '奶山羊', glyph: '🐐',
    cost: 210, produceMs: 45 * MIN,
    productId: 'goatMilk', productName: '山羊奶', productGlyph: '🥛',
    productPrice: 56, stamina: 32, hp: 20, mana: 16,
  },
  rabbit: {
    id: 'rabbit', name: '长毛兔', glyph: '🐇',
    cost: 240, produceMs: 55 * MIN,
    productId: 'rabbitWool', productName: '兔绒', productGlyph: '🧶',
    productPrice: 70, stamina: 0, hp: 0, mana: 0,
  },
  // 高级动物：先用沙币永久解锁，之后才能领养，产物价格与回复更高。
  goose: {
    id: 'goose', name: '白鹅', glyph: '🪿',
    unlockCost: 220, cost: 320, produceMs: 50 * MIN,
    productId: 'gooseEgg', productName: '鹅蛋', productGlyph: '🥚',
    productPrice: 88, stamina: 46, hp: 24, mana: 26,
  },
  pig: {
    id: 'pig', name: '小猪', glyph: '🐖',
    unlockCost: 300, cost: 420, produceMs: 70 * MIN,
    productId: 'truffle', productName: '松露', productGlyph: '🍄',
    productPrice: 140, stamina: 0, hp: 0, mana: 0,
  },
};

export const FARM_PRODUCTS = {
  meat: { id: 'meat', name: '鲜肉', glyph: '🥩', price: 50, stamina: 0, hp: 0, mana: 0 },
  ...Object.fromEntries(CROP_LIST.filter(crop => crop.sellCoins > 0)
    .map(({ id, name, glyph, sellCoins, stamina, hp, mana }) => [id, { id, name, glyph, price: sellCoins, stamina, hp, mana }])),
  ...Object.fromEntries(Object.values(RANCH_ANIMALS).map(spec => [spec.productId, {
    id: spec.productId, name: spec.productName, glyph: spec.productGlyph, price: spec.productPrice,
    stamina: spec.stamina, hp: spec.hp, mana: spec.mana,
  }])),
};

export function isCropUnlocked(farm, cropId) {
  const cost = CROPS[cropId]?.unlockCost ?? 0;
  return cost <= 0 || Boolean(farm?.unlocked?.crops?.includes(cropId));
}

export function isAnimalUnlocked(farm, animalId) {
  const cost = RANCH_ANIMALS[animalId]?.unlockCost ?? 0;
  return cost <= 0 || Boolean(farm?.unlocked?.animals?.includes(animalId));
}

export function cropStage(plot, now) {
  if (!plot || !plot.crop || !Object.hasOwn(CROPS, plot.crop)) return 'empty';
  if (now >= plot.readyAt) return 'ready';
  // 用这次播种的起止时间，兼顾不同土地、设施加成和后续浇水。
  const total = plot.readyAt - plot.plantedAt;
  return now - plot.plantedAt < total * .45 ? 'sprout' : 'growing';
}

export function animalReady(animal, now) {
  return Boolean(animal?.fed && Object.hasOwn(RANCH_ANIMALS, animal.kind)
    && Number.isSafeInteger(animal.readyAt) && now >= animal.readyAt);
}

// 统一浇水结算：手动浇水与雨天润田共用同一份 25% 剩余时间加速。
export function waterPlot(plot, now, byRain = false) {
  if (!plot || plot.watered || now >= plot.readyAt) return false;
  plot.readyAt = now + Math.max(1000, Math.round((plot.readyAt - now) * (1 - WATER_SPEED_RATIO)));
  plot.watered = true;
  if (byRain) plot.byRain = true;
  return true;
}

export function needsRainWater(farm, now) {
  return isRainyAt(now) && Array.isArray(farm?.plots)
    && farm.plots.some(plot => plot && !plot.watered && now < plot.readyAt);
}

export function applyRainToFarm(farm, now) {
  if (!isRainyAt(now) || !Array.isArray(farm?.plots)) return 0;
  let count = 0;
  for (const plot of farm.plots) {
    if (waterPlot(plot, now, true)) count += 1;
  }
  return count;
}

export function feedCost(farm, count) {
  const wheat = Math.min(count, farm.products.wheat ?? 0);
  return { wheat, coins: (count - wheat) * FEED_COST_COINS };
}

// 替换高级品种时沿用个体编号、生产进度和原产物的售价。
const animalKind = id => id === 'yak' ? 'goose' : id === 'alpaca' ? 'pig' : id;

export function readFarm(saved, now) {
  const s = saved && typeof saved === 'object' ? saved : {};
  // 土地与作物分开保存，收获清空作物时保留地力。旧档默认全是普通地。
  const soils = Array.from({ length: FARM_PLOTS }, (_, i) => soilAt(s, i).id);
  // 扩建时旧地块沿用原编号，新增的第三排补空位。
  const plots = Array.from({ length: FARM_PLOTS }, (_, i) => {
    const raw = Array.isArray(s.plots) ? s.plots[i] : null;
    if (!raw || typeof raw.crop !== 'string' || !Object.hasOwn(CROPS, raw.crop)) return null;
    const plantedAt = Number.isSafeInteger(raw.plantedAt) && raw.plantedAt > 0 ? raw.plantedAt : now;
    const readyAt = Number.isSafeInteger(raw.readyAt) && raw.readyAt > 0
      ? raw.readyAt : plantedAt + CROPS[raw.crop].growMs * SOILS[soils[i]].time;
    const plot = { crop: raw.crop, plantedAt, readyAt, watered: Boolean(raw.watered) };
    if (raw.byRain && plot.watered) plot.byRain = true;
    return plot;
  });
  const placedFlowers = [];
  const flowerIds = new Set();
  if (Array.isArray(s.placedFlowers)) {
    for (const raw of s.placedFlowers) {
      if (!isFlowerGround(raw?.x, raw?.y)) continue;
      const { id, crop, x, y, vase, stems } = raw;
      if (typeof id !== 'string' || !id || id.length > 32 || flowerIds.has(id)) continue;
      if (isVase(vase) && validStems(stems)) placedFlowers.push({ id, vase, stems: [...stems], x, y });
      else if (canPlaceFlower(crop)) placedFlowers.push({ id, crop, x, y });
      else continue;
      flowerIds.add(id);
    }
  }
  const animals = [];
  if (Array.isArray(s.animals)) {
    for (const raw of s.animals) {
      if (animals.length >= RANCH_CAPACITY) break;
      const kind = animalKind(raw?.kind);
      if (typeof kind !== 'string' || !Object.hasOwn(RANCH_ANIMALS, kind)) continue;
      const readyAt = Number.isSafeInteger(raw.readyAt) && raw.readyAt > 0 ? raw.readyAt : null;
      const id = typeof raw.id === 'string' && raw.id.length <= 32 ? raw.id : `${raw.kind}-${animals.length + 1}`;
      // 旧版未投喂也有倒计时。保留已产出的那一份，其余冻结剩余时长，喂食后接着生产。
      const fed = readyAt !== null && (raw.fed === true || readyAt <= now);
      const animal = { id, kind, readyAt: fed ? readyAt : null, fed };
      const remaining = readyAt === null ? raw.remainingMs : readyAt - now;
      if (!fed && Number.isSafeInteger(remaining) && remaining > 0) animal.remainingMs = remaining;
      animals.push(animal);
    }
  }
  const products = {};
  if (s.products && typeof s.products === 'object') {
    for (const [k, v] of Object.entries(s.products)) {
      const key = k === 'yakMilk' ? 'gooseEgg' : k === 'alpacaWool' ? 'truffle' : k;
      if (Object.hasOwn(FARM_PRODUCTS, key) && Number.isSafeInteger(v) && v > 0) {
        products[key] = (products[key] ?? 0) + v;
      }
    }
  }
  // 老存档没有 unlocked 字段，按未解锁任何高级品种处理。
  const unlockedCrops = [];
  const unlockedAnimals = [];
  if (Array.isArray(s.unlocked?.crops)) {
    for (const id of s.unlocked.crops) {
      if (typeof id !== 'string') continue;
      if (!Object.hasOwn(CROPS, id) || !((CROPS[id].unlockCost ?? 0) > 0)) continue;
      if (!unlockedCrops.includes(id)) unlockedCrops.push(id);
    }
  }
  if (Array.isArray(s.unlocked?.animals)) {
    for (const oldId of s.unlocked.animals) {
      const id = animalKind(oldId);
      if (typeof id !== 'string') continue;
      if (!Object.hasOwn(RANCH_ANIMALS, id) || !((RANCH_ANIMALS[id].unlockCost ?? 0) > 0)) continue;
      if (!unlockedAnimals.includes(id)) unlockedAnimals.push(id);
    }
  }
  const feeder = Number.isSafeInteger(s.feeder?.wheat)
    ? { wheat: Math.max(0, Math.min(FEEDER_CAPACITY, s.feeder.wheat)) } : null;
  return { plots, soils, animals, products, placedFlowers, feeder, unlocked: { crops: unlockedCrops, animals: unlockedAnimals } };
}
