const MIN = 60_000;
// 旧存档和结账请求用从 Unix 纪元起的刻钟数标识订单，改来客频率时保留这个单位。
const SLOT_MS = 15 * MIN;
const DAY = 24 * 60 * MIN;
const BEIJING_OFFSET = 8 * 60 * MIN;
const MORNING = 8 * 60 * MIN;
const NIGHT_INTERVAL = 180 * MIN;
const LEGACY_NIGHT_INTERVAL = 120 * MIN;
const LEGACY_INTERVAL = 30 * MIN;
export const KITCHEN_INTERVAL = 60 * MIN;
export const KITCHEN_PATIENCE = 12 * 60 * MIN;
export const KITCHEN_FINE = 30;
export const KITCHEN_DISH_LIMIT = 99;

// 菜名可改，旧菜的 ID 和图集位置需保留，避免备餐架上的成品丢失。
export const KITCHEN_RECIPES = {
  scallopedCake: { name: '烤饼', needs: { wheat: 1 }, price: 20 },
  carrotBun: { name: '萝卜包', needs: { wheat: 1, carrot: 1 }, price: 40 },
  pumpkinPorridge: { name: '南瓜粥', needs: { wheat: 1, pumpkin: 1 }, price: 64 },
  harvestStew: { name: '炖蔬菜', needs: { carrot: 1, pumpkin: 1 }, price: 72 },
  fruitPlate: { name: '水果盘', needs: {}, fruit: true, price: 52 },
  fruitPie: { name: '水果派', needs: { wheat: 1 }, fruit: true, price: 68 },
  fruitCustard: { name: '水果奶冻', needs: { milk: 1 }, fruit: true, price: 76 },
  fruitSalad: { name: '水果沙拉', needs: { carrot: 1 }, fruit: true, price: 68 },
  berryJuice: { name: '树果汁', needs: { fruit: 2 }, price: 32 },
  berryJam: { name: '果酱面包', needs: { fruit: 2, wheat: 1 }, price: 56 },
  berryMilk: { name: '树果奶昔', needs: { fruit: 1, milk: 1 }, price: 72 },
  milkBread: { name: '牛奶面包', needs: { milk: 1, wheat: 1 }, price: 80 },
  pumpkinSoup: { name: '南瓜奶汤', needs: { pumpkin: 1, milk: 1 }, price: 132 },
  carrotCake: { name: '萝卜饼', needs: { carrot: 2, wheat: 1 }, price: 100 },
  yakYogurt: { name: '羊奶酸奶', needs: { goatMilk: 1 }, price: 96 },
  berryCake: { name: '树果蛋糕', needs: { fruit: 2, wheat: 1, milk: 1 }, price: 112 },
  steamedEgg: { name: '蒸鸡蛋', needs: { egg: 1 }, price: 38 },
  eggPancake: { name: '鸡蛋饼', needs: { egg: 1, wheat: 1 }, price: 68 },
  saltedDuckEgg: { name: '咸鸭蛋', needs: { duckEgg: 1 }, price: 48 },
  goatPudding: { name: '羊奶布丁', needs: { goatMilk: 1, egg: 1 }, price: 108 },
  gooseOmelet: { name: '萝卜炒鹅蛋', needs: { gooseEgg: 1, carrot: 1 }, price: 152 },
  meatBun: { name: '鲜肉包', needs: { meat: 1, wheat: 1 }, price: 108 },
  pumpkinStew: { name: '南瓜炖肉', needs: { meat: 1, pumpkin: 1 }, price: 168 },
  truffleEgg: { name: '松露炒蛋', needs: { truffle: 1, duckEgg: 1 }, price: 228 },
};

export function kitchenStock(growth, key) {
  return key === 'fruit' ? growth?.materials : growth?.farm?.products;
}

// 小铺是虚构的跨时代茶棚，台词不是引文。常客各有招牌偏好，其余菜色轮换。
const GUESTS = [
  ['孙悟空', '西游', 'fruitPlate', '俺老孙闻着果香来的，烦请快些！'],
  ['苏轼', '词人', 'pumpkinPorridge', '灶火这么旺，怎的还不见粥来？'],
  ['张衡', '科学家', 'milkBread', '我都把星位默算一回了，还要等多久？'],
  ['哪吒', '封神', 'carrotBun', '再慢些，风火轮都要凉透啦！'],
  ['诸葛亮', '三国', 'harvestStew', '不如先理一理灶上的次序？'],
  ['李白', '诗人', 'fruitPie', '我已对着灶烟作了半首诗，另一半等上菜。'],
  ['花木兰', '民间传说', 'berryJam', '还得赶路，店家帮我瞧瞧锅里好了没？'],
  ['居里夫人', '科学家 · 诺贝尔奖', 'fruitCustard', '我把笔记又看了一页，这道还差多久？'],
  ['唐僧', '西游', 'pumpkinPorridge', '贫僧不催，只是徒弟们又问了一遍。'],
  ['辛弃疾', '词人', 'harvestStew', '灶上只闻声响，何时才见热气上桌？'],
  ['司马光', '砸缸典故', 'carrotBun', '连院里那口缸都看过了，包子还没出笼？'],
  ['莫言', '诺贝尔文学奖', 'berryCake', '麦香绕了半个院子，点心还不来？'],
  ['姜子牙', '封神', 'fruitPlate', '等鱼上钩是我的强项，等菜可未必。'],
  ['关羽', '三国 · 武将', 'scallopedCake', '马已饮足了水，饼可曾出炉？'],
  ['杜甫', '诗人', 'pumpkinSoup', '风渐凉了，先端碗热汤如何？'],
  ['祖冲之', '数学家', 'yakYogurt', '又算完一行，倒还没等到这一碗。'],
  ['猪八戒', '西游', 'fruitPie', '再不开饭，俺就要把菜牌念第二遍啦！'],
  ['李清照', '词人', 'fruitPlate', '庭前叶落了好几片，果盏还未摆好么？'],
  ['韩信', '武将 · 一饭千金', 'carrotBun', '这回不必摆大阵仗，快些出笼便好。'],
  ['泰戈尔', '诺贝尔文学奖', 'fruitCustard', '园子很美，只是这一碗让我等得有点久。'],
  ['杨戬', '封神', 'harvestStew', '哮天犬都绕着棚子转了三圈了。'],
  ['曹操', '三国 · 望梅止渴', 'berryJuice', '果子在菜牌上，解得了一时，解不了一刻。'],
  ['岳飞', '武将', 'carrotCake', '劳驾快些，我还要赶路。'],
  ['屠呦呦', '科学家 · 诺贝尔奖', 'fruitSalad', '可以告诉我还要几分钟吗？'],
  ['孟浩然', '诗人', 'pumpkinPorridge', '就着这锅香气，我已经坐过一阵风了。'],
  ['王羲之', '书法家 · 兰亭典故', 'fruitPie', '「等」字我都练了三遍，点心还没来么？'],
  ['袁隆平', '农业科学家', 'scallopedCake', '田里我都转了一趟，该轮到这张单了吧？'],
  ['川端康成', '诺贝尔文学奖', 'berryMilk', '窗边的光都挪远了，奶昔可以端来了吗？'],
];
const RECIPE_IDS = Object.keys(KITCHEN_RECIPES);

function dailySchedule(now, daytimeInterval, nightInterval = NIGHT_INTERVAL) {
  const day = Math.floor((now + BEIJING_OFFSET) / DAY);
  const midnight = day * DAY - BEIJING_OFFSET;
  const night = now < midnight + MORNING;
  const start = night ? midnight : midnight + MORNING;
  const interval = night ? nightInterval : daytimeInterval;
  const index = Math.floor((now - start) / interval);
  const arrival = start + index * interval;
  const nightCount = Math.ceil(MORNING / nightInterval);
  const dailyCount = nightCount + (DAY - MORNING) / daytimeInterval;
  const sequence = day * dailyCount + (night ? 0 : nightCount) + index;
  // 凌晨最后一位 06:00 到店，下一位按白天排期在 08:00 到店。
  const next = Math.min(arrival + interval, midnight + (night ? MORNING : DAY));
  return { arrival, next, sequence };
}

function schedule(now, hourlyAfter = -1) {
  const hourly = dailySchedule(now, KITCHEN_INTERVAL);
  if (hourlyAfter < 0) return hourly;

  const lastLegacy = dailySchedule(hourlyAfter, LEGACY_INTERVAL, LEGACY_NIGHT_INTERVAL);
  const lastHourly = dailySchedule(hourlyAfter, KITCHEN_INTERVAL);
  if (now <= hourlyAfter) {
    const legacy = dailySchedule(now, LEGACY_INTERVAL, LEGACY_NIGHT_INTERVAL);
    return { ...legacy, next: legacy.next <= hourlyAfter ? legacy.next : lastHourly.next };
  }
  if (hourly.arrival <= hourlyAfter) return { ...lastLegacy, next: hourly.next };

  // 保留改期前已到店的点单，并从最后一位旧客接着轮换。
  return { ...hourly, sequence: hourly.sequence + lastLegacy.sequence - lastHourly.sequence };
}

export function nextKitchenArrival(now, kitchen) {
  return schedule(now, kitchen?.hourlyAfter).next;
}

const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;

export function kitchenRating(kitchen) {
  const good = count(kitchen?.total);
  const reviews = good + count(kitchen?.badReviews);
  return reviews ? 5 * good / reviews : 5;
}

export function readKitchen(saved, now) {
  const dishes = {};
  for (const id of RECIPE_IDS) {
    const qty = saved?.dishes?.[id];
    if (Number.isSafeInteger(qty) && qty > 0) dishes[id] = Math.min(qty, KITCHEN_DISH_LIMIT);
  }
  // 保存切换点，已到店客人的订单和差评等待时间按原排期计算。
  const hourlyAfter = Number.isSafeInteger(saved?.hourlyAfter) ? saved.hourlyAfter : saved ? now : -1;
  // 第一次启用评分只接续旧版 45 分钟内的订单，不给早已离店的客人补差评。
  const previous = Number.isSafeInteger(saved?.reviewedThrough) ? saved.reviewedThrough : Math.max(-1, now - 45 * MIN);
  const reviewedThrough = Math.max(previous, schedule(now - KITCHEN_PATIENCE, hourlyAfter).arrival);
  // 用排期序号之差一次算完离线期间的到期桌数，再减掉已招待的桌数。
  let missed = schedule(reviewedThrough, hourlyAfter).sequence - schedule(previous, hourlyAfter).sequence;
  const served = [];
  for (const slot of new Set(Array.isArray(saved?.served) ? saved.served : [])) {
    if (!Number.isSafeInteger(slot)) continue;
    const time = slot * SLOT_MS;
    if (time <= previous || time > now || schedule(time, hourlyAfter).arrival !== time) continue;
    if (time <= reviewedThrough) missed -= 1;
    else served.push(slot);
  }
  const badReviews = count(saved?.badReviews) + missed;
  return { dishes, served, total: count(saved?.total), badReviews, reviewedThrough, hourlyAfter };
}

export function kitchenOrder(slot, kitchen) {
  if (!Number.isSafeInteger(slot) || slot < 0) return null;
  const { arrival, sequence } = schedule(slot * SLOT_MS, kitchen?.hourlyAfter);
  if (arrival !== slot * SLOT_MS) return null;
  const index = sequence % GUESTS.length;
  const [name, group, favorite, complaint] = GUESTS[index];
  const candidates = RECIPE_IDS.filter(id => id !== favorite);
  const count = 1 + sequence % 3;
  const second = (sequence + Math.floor(sequence / GUESTS.length)) % candidates.length;
  const ids = [favorite];
  if (count > 1) ids.push(candidates[second]);
  if (count > 2) ids.push(candidates[(second + 3) % candidates.length]);
  const price = ids.reduce((sum, id) => sum + KITCHEN_RECIPES[id].price, 0);
  return { slot, index, arrival, expires: arrival + KITCHEN_PATIENCE, name, group, complaint, ids, price };
}

// 从等待窗口内的第一桌往后推，跨午夜也保留上一时段的订单。
export function kitchenQueue(kitchen, now) {
  const result = [];
  const after = Math.max(now - KITCHEN_PATIENCE, kitchen?.reviewedThrough ?? -1);
  for (let time = nextKitchenArrival(after, kitchen); time <= now; time = nextKitchenArrival(time, kitchen)) {
    if (time < 0) continue;
    const slot = time / SLOT_MS;
    if (!kitchen?.served?.includes(slot)) result.push(kitchenOrder(slot, kitchen));
  }
  return result;
}

export function kitchenMood(order, now, ready) {
  if (ready) return ['ready', '灶边飘香，这桌可以上菜啦！'];
  const wait = now - order.arrival;
  if (wait >= 12 * MIN) return ['urge', order.complaint];
  if (wait >= 5 * MIN) return ['waiting', '还没做好呀？我先在棚边排着。'];
  return ['new', '店家好，麻烦照着单子来一份。'];
}

export function kitchenIngredients(recipe, fruitId) {
  return recipe.fruit && fruitId ? { ...recipe.needs, [fruitId]: 1 } : recipe.needs;
}

// 已备好的菜直接上桌。把尚需现做的菜合并成一份食材清单，供预览和结账共同使用。
export function planKitchenOrder(order, dishes, fruits = {}) {
  const ready = [];
  const cook = [];
  const fruitDishes = [];
  const needs = {};
  for (const id of order.ids) {
    if (dishes[id] > 0) {
      ready.push(id);
      continue;
    }
    const recipe = KITCHEN_RECIPES[id];
    cook.push(id);
    if (recipe.fruit) fruitDishes.push(id);
    for (const [ingredient, amount] of Object.entries(kitchenIngredients(recipe, fruits[id]))) {
      needs[ingredient] = (needs[ingredient] ?? 0) + amount;
    }
  }
  const quote = JSON.stringify([order.price, ready, cook, needs]);
  return { ready, cook, fruitDishes, needs, quote };
}
