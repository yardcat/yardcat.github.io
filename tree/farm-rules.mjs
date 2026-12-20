// 前后端共用的农田菜圃（左侧）与牧场牛羊（右侧）规则模块。
export const FARM_PLOTS = 6;
export const RANCH_CAPACITY = 4;
export const FEED_COST_COINS = 12;
export const WATER_SPEED_RATIO = 0.25;
export const FEED_SPEED_RATIO = 0.35;
const MIN = 60 * 1000;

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
    seedCost: 35, growMs: 55 * MIN, sellCoins: 108,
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
};

export const CROP_LIST = Object.values(CROPS);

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
};

export const FARM_PRODUCTS = {
  wheat: { id: 'wheat', name: '小麦', glyph: '🌾', price: 24, stamina: 18, hp: 5, mana: 0 },
  carrot: { id: 'carrot', name: '胡萝卜', glyph: '🥕', price: 36, stamina: 26, hp: 10, mana: 0 },
  sunflower: { id: 'sunflower', name: '向日葵', glyph: '🌻', price: 52, stamina: 10, hp: 6, mana: 16 },
  pumpkin: { id: 'pumpkin', name: '南瓜', glyph: '🎃', price: 78, stamina: 40, hp: 18, mana: 0 },
  strawberry: { id: 'strawberry', name: '草莓', glyph: '🍓', price: 108, stamina: 32, hp: 20, mana: 18 },
  milk: { id: 'milk', name: '鲜牛奶', glyph: '🥛', price: 48, stamina: 36, hp: 16, mana: 20 },
  wool: { id: 'wool', name: '绵羊毛', glyph: '🧶', price: 42, stamina: 0, hp: 0, mana: 0 },
};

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
  return { plots, animals, products };
}
