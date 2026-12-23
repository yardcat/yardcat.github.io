// 前后端共用的农田菜圃（左侧）与牧场牛羊（右侧）规则模块。
export const FARM_PLOTS = 6;
export const RANCH_CAPACITY = 4;
export const FEED_COST_COINS = 12;
export const WATER_SPEED_RATIO = 0.25;
export const FEED_SPEED_RATIO = 0.35;
const MIN = 60 * 1000;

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

export const CROPS = {
  wheat: {
    id: 'wheat', name: '小麦', glyph: '🌾',
    seedCost: 8, growMs: 10 * MIN, sellCoins: 24,
    stamina: 18, hp: 5, mana: 0,
    desc: '金黄饱穗，可卖出或喂沙沙补体力。',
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
    desc: '成熟附赠花朵材料，也可恢复法力。',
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
};

export const CROP_LIST = Object.values(CROPS);
export const FRUIT_LIST = CROP_LIST.filter(crop => crop.fruit).sort((a, b) => a.unlockCost - b.unlockCost);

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
  // 高级动物：先用沙币永久解锁，之后才能领养，产物价格与回复更高。
  yak: {
    id: 'yak', name: '牦牛', glyph: '🐂',
    unlockCost: 220, cost: 320, produceMs: 50 * MIN,
    productId: 'yakMilk', productName: '牦牛奶', productGlyph: '🥛',
    productPrice: 88, stamina: 46, hp: 24, mana: 26,
    desc: '高级动物。高原牦牛产的浓醇奶，补体力也养法力。',
  },
  alpaca: {
    id: 'alpaca', name: '羊驼', glyph: '🦙',
    unlockCost: 300, cost: 420, produceMs: 70 * MIN,
    productId: 'alpacaWool', productName: '羊驼绒', productGlyph: '🧣',
    productPrice: 140, stamina: 0, hp: 0, mana: 0,
    desc: '高级动物。软乎乎的羊驼，定期产高价羊驼绒换沙币。',
  },
};

export const FARM_PRODUCTS = {
  ...Object.fromEntries(CROP_LIST.filter(crop => crop.sellCoins > 0)
    .map(({ id, name, glyph, sellCoins, stamina, hp, mana }) => [id, { id, name, glyph, price: sellCoins, stamina, hp, mana }])),
  milk: { id: 'milk', name: '鲜牛奶', glyph: '🥛', price: 48, stamina: 36, hp: 16, mana: 20 },
  wool: { id: 'wool', name: '绵羊毛', glyph: '🧶', price: 42, stamina: 0, hp: 0, mana: 0 },
  yakMilk: { id: 'yakMilk', name: '牦牛奶', glyph: '🥛', price: 88, stamina: 46, hp: 24, mana: 26 },
  alpacaWool: { id: 'alpacaWool', name: '羊驼绒', glyph: '🧣', price: 140, stamina: 0, hp: 0, mana: 0 },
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
  const total = CROPS[plot.crop].growMs;
  const elapsed = Math.max(0, total - (plot.readyAt - now));
  return elapsed / total < 0.45 ? 'sprout' : 'growing';
}

export function animalReady(animal, now) {
  return Boolean(animal && Object.hasOwn(RANCH_ANIMALS, animal.kind) && now >= animal.readyAt);
}

export function readFarm(saved, now) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const plots = Array.from({ length: FARM_PLOTS }, (_, i) => {
    const raw = Array.isArray(s.plots) ? s.plots[i] : null;
    if (!raw || typeof raw.crop !== 'string' || !Object.hasOwn(CROPS, raw.crop)) return null;
    const plantedAt = Number.isSafeInteger(raw.plantedAt) && raw.plantedAt > 0 ? raw.plantedAt : now;
    const readyAt = Number.isSafeInteger(raw.readyAt) && raw.readyAt > 0 ? raw.readyAt : plantedAt + CROPS[raw.crop].growMs;
    return { crop: raw.crop, plantedAt, readyAt, watered: Boolean(raw.watered) };
  });
  const animals = [];
  if (Array.isArray(s.animals)) {
    for (const raw of s.animals) {
      if (animals.length >= RANCH_CAPACITY) break;
      if (!raw || !Object.hasOwn(RANCH_ANIMALS, raw.kind)) continue;
      const spec = RANCH_ANIMALS[raw.kind];
      const readyAt = Number.isSafeInteger(raw.readyAt) && raw.readyAt > 0 ? raw.readyAt : now + spec.produceMs;
      const id = typeof raw.id === 'string' && raw.id.length <= 32 ? raw.id : `${raw.kind}-${animals.length + 1}`;
      animals.push({ id, kind: raw.kind, readyAt, fed: Boolean(raw.fed) });
    }
  }
  const products = {};
  if (s.products && typeof s.products === 'object') {
    for (const [k, v] of Object.entries(s.products)) {
      if (Object.hasOwn(FARM_PRODUCTS, k) && Number.isSafeInteger(v) && v > 0) products[k] = v;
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
    for (const id of s.unlocked.animals) {
      if (typeof id !== 'string') continue;
      if (!Object.hasOwn(RANCH_ANIMALS, id) || !((RANCH_ANIMALS[id].unlockCost ?? 0) > 0)) continue;
      if (!unlockedAnimals.includes(id)) unlockedAnimals.push(id);
    }
  }
  return { plots, animals, products, unlocked: { crops: unlockedCrops, animals: unlockedAnimals } };
}
