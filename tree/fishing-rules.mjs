// 小院河边垂钓、鱼图鉴与鱼缸的前后端共用规则。
// 季节 0/1/2/3 对应 冬/春/夏/秋；昼夜与天气直接沿用小院已有规则。
import { BEIJING_OFFSET, isRainyWeather, seasonIndex, weatherIdAt } from './season-schedule.mjs?v=1.2.0';

export const TANK_LEVELS = [
  { capacity: 8, price: 0 },
  { capacity: 12, price: 180 },
  { capacity: 16, price: 420 },
  { capacity: 24, price: 880 },
];
export const MEAL_MS = 30 * 60 * 1000;
export const MAX_MEALS = 10;
export const MEAL_GAIN = .05;

export function tankCapacity(data) {
  return (TANK_LEVELS[data.tankLevel - 1] ?? TANK_LEVELS[0]).capacity;
}

// 只保存初始长度、喂食次数和最后一餐的时刻。离线期间也按同一条曲线长大，
// 不把养大的体长记入野外钓获纪录，也不需要定时写回宝箱。
export function mealProgress(entry, now) {
  if (!entry.meals) return 0;
  const fraction = Math.max(0, Math.min(1, (now - entry.fedAt) / MEAL_MS));
  return entry.meals - 1 + fraction;
}

export function tankLength(entry, now) {
  return entry.len * (1 + MEAL_GAIN * mealProgress(entry, now));
}

export function canFeed(entry, now) {
  return !entry.meals || (entry.meals < MAX_MEALS && now >= entry.fedAt + MEAL_MS);
}

export const CATCH_COOLDOWN_MS = 2500;
export const BAIT_PACKS = [1, 5, 10];
export const BAITS = [
  { id: 'dough', name: '麦香面饵', price: 2, rarity: null, multiplier: 1 },
  { id: 'worm', name: '鲜活红虫', price: 5, rarity: 'fine', multiplier: 3 },
  { id: 'corn', name: '蜜香玉米', price: 8, rarity: 'rare', multiplier: 3 },
  { id: 'shrimp', name: '星辉虾饵', price: 12, rarity: 'legend', multiplier: 4 },
];
// radius 是捕获框半宽占轨道的比例，loss 是鱼离开框后每秒损失的进度。
export const RODS = [
  { id: 'bamboo', name: '竹节竿', price: 0, radius: .135, biteMs: 1750, loss: .14, colors: ['#422616', '#ad6530', '#eab05b'] },
  { id: 'jade', name: '青溪竿', price: 120, radius: .17, biteMs: 1750, loss: .14, colors: ['#103e3c', '#24817a', '#93eed2'] },
  { id: 'maple', name: '赤枫竿', price: 180, radius: .135, biteMs: 2600, loss: .1, colors: ['#521827', '#ae393b', '#ff9471'] },
  { id: 'gold', name: '金鳞竿', price: 480, radius: .185, biteMs: 2600, loss: .09, colors: ['#433018', '#ca891d', '#fff39e'] },
];
export const BAIT_BY_ID = new Map(BAITS.map(bait => [bait.id, bait]));
export const ROD_BY_ID = new Map(RODS.map(rod => [rod.id, rod]));
export const RARITY_META = {
  common: { name: '普通', stars: 1, firstBonus: 10 },
  fine: { name: '精良', stars: 2, firstBonus: 20 },
  rare: { name: '稀有', stars: 3, firstBonus: 35 },
  legend: { name: '传说', stars: 4, firstBonus: 60 },
};

// weathers 为 null 表示任意天气；seasons 为 [0,1,2,3] 子集；periods 为 ['morning','noon','dusk','night'] 子集。
export const FISH_LIST = [
  {
    id: 'crucian', name: '青溪鲫鱼', rarity: 'common', price: 14, weight: 32,
    seasons: [0, 1, 2, 3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: null,
    color: '#7da19c', accent: '#c9e0da', fin: '#5b7d79', shape: 'round',
    lengthMin: 18, lengthMax: 32, desc: '河湾最常见的银青小鲫鱼，性格温和。',
  },
  {
    id: 'minnow', name: '银白鲦', rarity: 'common', price: 10, weight: 36,
    seasons: [0, 1, 2, 3], periods: ['morning', 'noon', 'dusk'], weathers: null,
    color: '#95b7d1', accent: '#e5f2fa', fin: '#6f92ad', shape: 'slim',
    lengthMin: 9, lengthMax: 17, desc: '喜欢在水面成群追逐光影的小家伙。',
  },
  {
    id: 'loach', name: '金纹泥鳅', rarity: 'common', price: 16, weight: 22,
    seasons: [1, 2, 3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: ['rain', 'storm', 'fog'],
    color: '#a38254', accent: '#e0c694', fin: '#7a5d36', shape: 'eel',
    lengthMin: 13, lengthMax: 24, desc: '雨雾天最爱从鹅卵石缝里探头。',
  },
  {
    id: 'perch', name: '翠斑小鲈', rarity: 'common', price: 20, weight: 24,
    seasons: [1, 2, 3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: null,
    color: '#6b9c72', accent: '#c4e0b8', fin: '#497352', shape: 'bass',
    lengthMin: 20, lengthMax: 36, desc: '侧身带着淡翠花纹，爱躲在桥墩阴影里。',
  },
  {
    id: 'goldCarp', name: '晚霞金鲫', rarity: 'fine', price: 32, weight: 18,
    seasons: [1, 2, 3], periods: ['dusk'], weathers: null,
    color: '#eb8b54', accent: '#ffe1a6', fin: '#c95c34', shape: 'round',
    lengthMin: 22, lengthMax: 39, desc: '黄昏时分鳞片会映出橘子般的晚霞色。',
  },
  {
    id: 'willowBass', name: '柳溪鳜鱼', rarity: 'fine', price: 38, weight: 15,
    seasons: [1, 3], periods: ['morning', 'noon', 'dusk'], weathers: ['sunny', 'breeze'],
    color: '#8ca165', accent: '#dfe8bd', fin: '#617343', shape: 'bass',
    lengthMin: 28, lengthMax: 46, desc: '春秋微风里栖在垂柳倒影下的好鱼。',
  },
  {
    id: 'rainCarp', name: '雨夜青鲤', rarity: 'fine', price: 42, weight: 20,
    seasons: [1, 2, 3], periods: ['dusk', 'night'], weathers: ['rain', 'storm'],
    color: '#4e8ca1', accent: '#b8e4f0', fin: '#326378', shape: 'carp',
    lengthMin: 32, lengthMax: 52, desc: '细雨打水时才会游上浅滩，听雨声入梦。',
  },
  {
    id: 'iceSmelt', name: '霜晶冰鱼', rarity: 'fine', price: 36, weight: 24,
    seasons: [0], periods: ['morning', 'noon', 'dusk', 'night'], weathers: null,
    color: '#a8d6eb', accent: '#f2fbff', fin: '#72a8c4', shape: 'slim',
    lengthMin: 14, lengthMax: 26, desc: '冬日凿开薄冰才能遇见的透明小鱼。',
  },
  {
    id: 'thunderEel', name: '惊雷银鳗', rarity: 'rare', price: 65, weight: 12,
    seasons: [2], periods: ['morning', 'noon', 'dusk', 'night'], weathers: ['storm'],
    color: '#6d77a8', accent: '#dce3ff', fin: '#464e7a', shape: 'eel',
    lengthMin: 44, lengthMax: 74, desc: '夏日雷雨时随水波闪烁银紫电纹。',
  },
  {
    id: 'fogTrout', name: '烟波云鳟', rarity: 'rare', price: 58, weight: 14,
    seasons: [0, 1, 3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: ['fog'],
    color: '#a89cb8', accent: '#f0e8f5', fin: '#7a6c8a', shape: 'slim',
    lengthMin: 30, lengthMax: 50, desc: '只在远山薄雾弥漫的日子里悄然现身。',
  },
  {
    id: 'ginkgoBream', name: '银杏金鳊', rarity: 'rare', price: 62, weight: 12,
    seasons: [3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: null,
    color: '#e6b84c', accent: '#fff2b8', fin: '#ba8426', shape: 'fan',
    lengthMin: 24, lengthMax: 42, desc: '尾鳍长得像一片被风吹落的金黄银杏叶。',
  },
  {
    id: 'dawnKoi', name: '朝霞锦鲤', rarity: 'rare', price: 78, weight: 10,
    seasons: [1, 2, 3], periods: ['morning', 'noon'], weathers: ['sunny', 'rainbow'],
    color: '#e05c4d', accent: '#fff6e8', fin: '#f2a463', shape: 'carp',
    lengthMin: 34, lengthMax: 56, desc: '朱红雪白相间，放进鱼缸格外喜庆。',
  },
  {
    id: 'rainbowKoi', name: '七彩霓虹鲤', rarity: 'legend', price: 138, weight: 8,
    seasons: [1, 2, 3], periods: ['morning', 'noon', 'dusk'], weathers: ['rainbow'],
    color: '#d97fb8', accent: '#a2e4f7', fin: '#f7d972', shape: 'carp',
    lengthMin: 38, lengthMax: 64, desc: '据说喝过彩虹倒影的锦鲤会披上七色鳞光。',
  },
  {
    id: 'starfish', name: '流星银月鱼', rarity: 'legend', price: 168, weight: 8,
    seasons: [0, 1, 2, 3], periods: ['night'], weathers: ['meteor'],
    color: '#6b85c9', accent: '#fff6cc', fin: '#9dc7ff', shape: 'fan',
    lengthMin: 28, lengthMax: 48, desc: '流星雨夜跃出河面，尾尖沾着点点星辉。',
  },
  {
    id: 'frostSpirit', name: '寒雪灵鲤', rarity: 'legend', price: 150, weight: 9,
    seasons: [0], periods: ['dusk', 'night'], weathers: ['snow'],
    color: '#cde8f7', accent: '#ffffff', fin: '#82b6db', shape: 'carp',
    lengthMin: 36, lengthMax: 58, desc: '大雪纷飞的冬夜里，静静守护冰下河床。',
  },
  {
    id: 'goldenDragon', name: '金鳞河神', rarity: 'legend', price: 240, weight: 2,
    seasons: [0, 1, 2, 3], periods: ['morning', 'noon', 'dusk', 'night'], weathers: null,
    color: '#f2bd38', accent: '#fff8cf', fin: '#d97b24', shape: 'carp',
    lengthMin: 56, lengthMax: 88, desc: '后院河湾的传说之鱼，金鳞熠熠，遇之大吉。',
  },
];

export const FISH_BY_ID = new Map(FISH_LIST.map(fish => [fish.id, fish]));

export function beijingPeriodAt(now) {
  const date = new Date(now + BEIJING_OFFSET);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
  if (hour >= 5 && hour < 9.5) return 'morning';
  if (hour >= 9.5 && hour < 16.5) return 'noon';
  if (hour >= 16.5 && hour < 19.3) return 'dusk';
  return 'night';
}

export function fishMatchesCondition(fish, season, period, weather) {
  if (!fish.seasons.includes(season)) return false;
  if (!fish.periods.includes(period)) return false;
  if (fish.weathers && !fish.weathers.includes(weather)) return false;
  return true;
}

export function fishPool(season, period, weather) {
  const matched = FISH_LIST.filter(fish => fishMatchesCondition(fish, season, period, weather));
  return matched.length ? matched : [FISH_BY_ID.get('crucian'), FISH_BY_ID.get('minnow')];
}

export function fishWeight(fish, weather, bait = BAITS[0]) {
  // 雨天微调雨鱼权重，流星雨/彩虹/雪天也让专属鱼更容易被遇见。
  const weight = fish.weight * (fish.rarity === bait.rarity ? bait.multiplier : 1);
  if (isRainyWeather(weather) && fish.weathers?.some(isRainyWeather)) return weight * 1.8;
  if (fish.weathers?.includes(weather) && weather !== 'sunny' && weather !== 'breeze') return weight * 1.5;
  return weight;
}

export function rollFishCatch(now, random = Math.random, bait = BAITS[0]) {
  const season = seasonIndex(now);
  const period = beijingPeriodAt(now);
  const weather = weatherIdAt(now);
  const pool = fishPool(season, period, weather);
  const weights = pool.map(fish => fishWeight(fish, weather, bait));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = random() * total;
  let picked = pool[0];
  for (let i = 0; i < pool.length; i += 1) {
    if ((roll -= weights[i]) < 0) {
      picked = pool[i];
      break;
    }
  }
  const len = Math.round((picked.lengthMin + (picked.lengthMax - picked.lengthMin) * random()) * 10) / 10;
  return { fish: picked, len, season, period, weather };
}

const posInt = (value, max = Number.MAX_SAFE_INTEGER) => (
  Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0
);

export function readFishing(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  // 旧鱼桶、鱼缸与纪录原样沿用。竹竿常驻，缺饵时不自动改用更贵的库存。
  const baits = {};
  for (const bait of BAITS) {
    const qty = posInt(s.baits?.[bait.id]);
    if (qty) baits[bait.id] = qty;
  }
  const rods = RODS.map(rod => rod.id).filter(id => id === RODS[0].id || (Array.isArray(s.rods) && s.rods.includes(id)));
  const caught = {};
  const bestLen = {};
  const bag = {};
  for (const fish of FISH_LIST) {
    const c = posInt(s.caught?.[fish.id]);
    if (c) caught[fish.id] = c;
    const rawLen = Number(s.bestLen?.[fish.id]);
    if (Number.isFinite(rawLen) && rawLen > 0 && rawLen <= 300) {
      bestLen[fish.id] = Math.round(rawLen * 10) / 10;
    }
    const b = posInt(s.bag?.[fish.id]);
    if (b) bag[fish.id] = b;
  }
  const tankLevel = TANK_LEVELS[posInt(s.tankLevel) - 1] ? s.tankLevel : 1;
  const capacity = tankCapacity({ tankLevel });
  const seen = new Set();
  let nextFishId = posInt(s.nextFishId) || 1;
  function readIndividuals(entries, inBucket) {
    const result = [];
    const remaining = { ...bag };
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (!inBucket && result.length >= capacity) break;
      if (!entry || typeof entry.id !== 'string' || !entry.id || entry.id.length > 32 || seen.has(entry.id)) continue;
      if (typeof entry.species !== 'string' || !FISH_BY_ID.has(entry.species)) continue;
      const spec = FISH_BY_ID.get(entry.species);
      if (inBucket && !remaining[spec.id]) continue;
      const rawLen = Number(entry.len);
      const len = Number.isFinite(rawLen) && rawLen >= .1 && rawLen <= 300 ? Math.round(rawLen * 10) / 10 : spec.lengthMin;
      const fish = { id: entry.id, species: spec.id, len, at: posInt(entry.at) };
      const meals = posInt(entry.meals, MAX_MEALS);
      const fedAt = posInt(entry.fedAt);
      if (inBucket && !(meals && fedAt)) continue;
      if (meals && fedAt) Object.assign(fish, { meals, fedAt });
      if (inBucket) remaining[spec.id]--;
      seen.add(entry.id);
      if (/^f-\d+$/.test(entry.id)) nextFishId = Math.max(nextFishId, posInt(Number(entry.id.slice(2))) + 1);
      result.push(fish);
    }
    return result;
  }
  const tank = readIndividuals(s.tank, false);
  // 鱼桶总数仍以 bag 为准，只对已经投喂过的鱼补充个体记录。
  const raised = readIndividuals(s.raised, true);
  return {
    total: posInt(s.total),
    caught,
    bestLen,
    bag,
    tank,
    tankLevel,
    raised,
    baits,
    rods,
    baitId: BAIT_BY_ID.has(s.baitId) ? s.baitId : BAITS[0].id,
    rodId: rods.includes(s.rodId) ? s.rodId : RODS[0].id,
    lastCatchAt: posInt(s.lastCatchAt),
    nextFishId,
  };
}
