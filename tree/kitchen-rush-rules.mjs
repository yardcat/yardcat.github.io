import { KITCHEN_RECIPES, kitchenChoiceKind, kitchenIngredients } from './kitchen-rules.mjs?v=1.10.0';

// 忙碌厨房：限时出餐的纯规则与结算。和异步来客的沙沙饭店互不影响。
export const KITCHEN_RUSH = {
  durationMs: 90_000,
  peakAtMs: 60_000,
  maxTickets: 3,
  passSize: 3,
  burners: 2,
  starScores: [0, 500, 1100, 1700],
  rewards: [0, 20, 40, 60],
};
export const KITCHEN_RUSH_DISHES = Object.keys(KITCHEN_RECIPES);

// 前 20 位常客沿用厨房来客图集的前 20 格，头像和名字一一对应。
export const KITCHEN_RUSH_GUESTS = [
  ['孙悟空', '西游'], ['苏轼', '词人'], ['张衡', '科学家'], ['哪吒', '封神'],
  ['诸葛亮', '三国'], ['李白', '诗人'], ['花木兰', '民间传说'], ['居里夫人', '科学家 · 诺贝尔奖'],
  ['唐僧', '西游'], ['辛弃疾', '词人'], ['司马光', '砸缸典故'], ['莫言', '诺贝尔文学奖'],
  ['姜子牙', '封神'], ['关羽', '三国 · 武将'], ['杜甫', '诗人'], ['祖冲之', '数学家'],
  ['猪八戒', '西游'], ['李清照', '词人'], ['韩信', '武将 · 一饭千金'], ['泰戈尔', '诺贝尔文学奖'],
];
const INGREDIENT_NAMES = {
  wheat: '小麦', carrot: '胡萝卜', pumpkin: '南瓜', milk: '牛奶', egg: '鸡蛋', duckEgg: '鸭蛋',
  goatMilk: '羊奶', gooseEgg: '鹅蛋', meat: '鲜肉', truffle: '松露', fruit: '鲜果', fish: '鲜鱼', flower: '鲜花',
};
const BEIJING_OFFSET = 8 * 60 * 60_000;

export function kitchenRushGuest(index) {
  const [name, group] = KITCHEN_RUSH_GUESTS[((Math.trunc(index) % KITCHEN_RUSH_GUESTS.length) + KITCHEN_RUSH_GUESTS.length) % KITCHEN_RUSH_GUESTS.length];
  return { name, group };
}

export function kitchenRushRecipe(id) {
  const recipe = KITCHEN_RECIPES[id];
  if (!recipe) return null;
  const tier = recipe.price >= 120 ? 2 : recipe.price >= 60 ? 1 : 0;
  return {
    id,
    name: recipe.name,
    price: recipe.price,
    tier,
    chops: 2 + tier,
    cookMs: 3400 + tier * 500,
    perfectMs: 1600,
    burnMs: 3000 + tier * 300,
    base: Math.round(recipe.price * 0.55),
    ingredients: Object.entries(kitchenIngredients(recipe, kitchenChoiceKind(recipe) ?? undefined))
      .map(([key, amount]) => ({ key, amount, name: INGREDIENT_NAMES[key] ?? key })),
  };
}

const toInt = (value, max) => Number.isFinite(Number(value)) ? Math.min(max, Math.max(0, Math.trunc(Number(value)))) : 0;
const beijingDay = now => new Date(now + BEIJING_OFFSET).toISOString().slice(0, 10);

export function kitchenRushStars(score) {
  const value = toInt(score, 99_999);
  return KITCHEN_RUSH.starScores.filter(line => value >= line).length - 1;
}

export function kitchenRushReward(stars) {
  return KITCHEN_RUSH.rewards[toInt(stars, KITCHEN_RUSH.rewards.length - 1)] ?? 0;
}

export function kitchenRushClaimedToday(rush, now) {
  return rush?.lastRewardDay === beijingDay(now);
}

export function readKitchenRushRecord(saved) {
  const bestScore = toInt(saved?.bestScore, 99_999);
  return {
    bestScore,
    bestDishes: toInt(saved?.bestDishes, 60),
    bestCombo: toInt(saved?.bestCombo, 60),
    bestAt: toInt(saved?.bestAt, Number.MAX_SAFE_INTEGER),
    plays: toInt(saved?.plays, 99_999),
    lastRewardDay: typeof saved?.lastRewardDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.lastRewardDay) ? saved.lastRewardDay : '',
    lastReward: toInt(saved?.lastReward, 999),
  };
}

export function readKitchenRushResult(payload) {
  if (!payload || typeof payload !== 'object') return { error: '缺少掌勺战绩。' };
  const score = toInt(payload.score, 99_999);
  const dishes = toInt(payload.dishes, 60);
  const maxCombo = Math.min(dishes, toInt(payload.maxCombo, 60));
  const missed = toInt(payload.missed, 60);
  const burnt = toInt(payload.burnt, 60);
  // 按单道菜的最高可能营业额封顶，挡住明显对不上的结算请求。
  if ((score > 0 && dishes === 0) || score > dishes * 480 + 60) return { error: '掌勺战绩对不上，请重新结算。' };
  return { score, dishes, maxCombo, missed, burnt, stars: kitchenRushStars(score) };
}

export function applyKitchenRushResult(kitchen, payload, now) {
  const result = readKitchenRushResult(payload);
  if (result.error) return result;
  const day = beijingDay(now);
  kitchen.rush = readKitchenRushRecord(kitchen.rush);
  const rush = kitchen.rush;
  const newBest = result.score > rush.bestScore;
  if (newBest) {
    rush.bestScore = result.score;
    rush.bestDishes = result.dishes;
    rush.bestCombo = result.maxCombo;
    rush.bestAt = now;
  }
  rush.plays += 1;
  let reward = 0;
  if (result.stars > 0 && rush.lastRewardDay !== day) {
    reward = kitchenRushReward(result.stars);
    rush.lastRewardDay = day;
    rush.lastReward = reward;
  }
  const starsText = result.stars ? `${result.stars} 星` : '未达标';
  let message;
  if (reward) message = `掌勺大作战：营业额 ${result.score}，${starsText}${newBest ? '，刷新最佳' : ''}！今日首胜奖励 +${reward} 沙币。`;
  else if (!result.stars) message = `掌勺大作战：营业额 ${result.score}，这次有点手忙脚乱，再试一局吧。`;
  else if (newBest) message = `掌勺大作战：营业额 ${result.score}，${starsText}，刷新最佳！今日奖励已经领过啦。`;
  else message = `掌勺大作战：营业额 ${result.score}，${starsText}。今日奖励已经领过啦，明天再来。`;
  return { reward, newBest, stars: result.stars, score: result.score, message };
}
