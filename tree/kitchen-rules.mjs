const MIN = 60_000;
export const KITCHEN_INTERVAL = 15 * MIN;
export const KITCHEN_PATIENCE = 45 * MIN;
export const KITCHEN_DISH_LIMIT = 99;

export const KITCHEN_RECIPES = {
  scallopedCake: { name: '炉烤麦饼', icon: '🫓', needs: { wheat: 1 }, price: 40 },
  carrotBun: { name: '金丝萝卜包', icon: '🥟', needs: { wheat: 1, carrot: 1 }, price: 90 },
  pumpkinPorridge: { name: '南瓜麦香粥', icon: '🥣', needs: { wheat: 1, pumpkin: 1 }, price: 145 },
  harvestStew: { name: '田畦双蔬煨', icon: '🍲', needs: { carrot: 1, pumpkin: 1 }, price: 160 },
  fruitPlate: { name: '小院时果盏', icon: '🍧', needs: {}, fruit: true, price: 95 },
  fruitPie: { name: '蜜果酥', icon: '🥧', needs: { wheat: 1 }, fruit: true, price: 135 },
  fruitCustard: { name: '鲜奶果羹', icon: '🍮', needs: { milk: 1 }, fruit: true, price: 165 },
  fruitSalad: { name: '蜜果拌萝卜丝', icon: '🥗', needs: { carrot: 1 }, fruit: true, price: 145 },
};

// 小铺是虚构的跨时代茶棚，台词不是引文。常客各有招牌偏好，其余菜色轮换。
const GUESTS = [
  ['孙悟空', '西游', 'fruitPlate', '俺老孙闻着果香来的，烦请快些！'],
  ['苏轼', '词人', 'pumpkinPorridge', '灶火这么旺，怎的还不见粥来？'],
  ['张衡', '科学家', 'scallopedCake', '我都把星位默算一回了，还要等多久？'],
  ['哪吒', '封神', 'carrotBun', '再慢些，风火轮都要凉透啦！'],
  ['诸葛亮', '三国', 'harvestStew', '不如先理一理灶上的次序？'],
  ['李白', '诗人', 'fruitPie', '我已对着灶烟作了半首诗，另一半等上菜。'],
  ['花木兰', '民间传说', 'scallopedCake', '还得赶路，店家帮我瞧瞧锅里好了没？'],
  ['居里夫人', '科学家 · 诺贝尔奖', 'fruitCustard', '我把笔记又看了一页，这道还差多久？'],
  ['唐僧', '西游', 'pumpkinPorridge', '贫僧不催，只是徒弟们又问了一遍。'],
  ['辛弃疾', '词人', 'harvestStew', '灶上只闻声响，何时才见热气上桌？'],
  ['司马光', '砸缸典故', 'carrotBun', '连院里那口缸都看过了，包子还没出笼？'],
  ['莫言', '诺贝尔文学奖', 'fruitPie', '麦香绕了半个院子，点心还不来？'],
  ['姜子牙', '封神', 'fruitPlate', '等鱼上钩是我的强项，等菜可未必。'],
  ['关羽', '三国 · 武将', 'scallopedCake', '马已饮足了水，饼可曾出炉？'],
  ['杜甫', '诗人', 'pumpkinPorridge', '风渐凉了，先端碗热粥如何？'],
  ['祖冲之', '数学家', 'fruitCustard', '又算完一行，倒还没等到这一碗。'],
  ['猪八戒', '西游', 'fruitPie', '再不开饭，俺就要把菜牌念第二遍啦！'],
  ['李清照', '词人', 'fruitPlate', '庭前叶落了好几片，果盏还未摆好么？'],
  ['韩信', '武将 · 一饭千金', 'carrotBun', '这回不必摆大阵仗，快些出笼便好。'],
  ['泰戈尔', '诺贝尔文学奖', 'fruitCustard', '园子很美，只是这一碗让我等得有点久。'],
  ['杨戬', '封神', 'harvestStew', '哮天犬都绕着棚子转了三圈了。'],
  ['曹操', '三国 · 望梅止渴', 'fruitPlate', '果子在菜牌上，解得了一时，解不了一刻。'],
  ['岳飞', '武将', 'carrotBun', '劳驾快些，我还要赶路。'],
  ['屠呦呦', '科学家 · 诺贝尔奖', 'fruitSalad', '可以告诉我还要几分钟吗？'],
  ['孟浩然', '诗人', 'pumpkinPorridge', '就着这锅香气，我已经坐过一阵风了。'],
  ['王羲之', '书法家 · 兰亭典故', 'fruitPie', '「等」字我都练了三遍，点心还没来么？'],
  ['袁隆平', '农业科学家', 'scallopedCake', '田里我都转了一趟，该轮到这张单了吧？'],
  ['川端康成', '诺贝尔文学奖', 'fruitCustard', '窗边的光都挪远了，羹可以端来了吗？'],
];
const RECIPE_IDS = Object.keys(KITCHEN_RECIPES);
const WINDOW = KITCHEN_PATIENCE / KITCHEN_INTERVAL;

export function readKitchen(saved, now) {
  const current = Math.floor(now / KITCHEN_INTERVAL);
  const dishes = {};
  for (const id of RECIPE_IDS) {
    const qty = saved?.dishes?.[id];
    if (Number.isSafeInteger(qty) && qty > 0) dishes[id] = Math.min(qty, KITCHEN_DISH_LIMIT);
  }
  const served = Array.isArray(saved?.served) ? [...new Set(saved.served.filter(slot =>
    Number.isSafeInteger(slot) && slot > current - WINDOW && slot <= current))] : [];
  const total = saved?.total;
  return { dishes, served, total: Number.isSafeInteger(total) && total > 0 ? total : 0 };
}

export function kitchenOrder(slot) {
  if (!Number.isSafeInteger(slot) || slot < 0) return null;
  const arrival = slot * KITCHEN_INTERVAL;
  const index = slot % GUESTS.length;
  const [name, group, favorite, complaint] = GUESTS[index];
  const candidates = RECIPE_IDS.filter(id => id !== favorite);
  const count = 1 + slot % 3;
  const second = (slot + Math.floor(slot / GUESTS.length)) % candidates.length;
  const ids = [favorite];
  if (count > 1) ids.push(candidates[second]);
  if (count > 2) ids.push(candidates[(second + 3) % candidates.length]);
  const price = ids.reduce((sum, id) => sum + KITCHEN_RECIPES[id].price, 0);
  return { slot, index, arrival, expires: arrival + KITCHEN_PATIENCE, name, group, complaint, ids, price };
}

// 只推算最近三批来客，离线回来也不会积压整晚的订单；不需要后台定时写档。
export function kitchenQueue(kitchen, now) {
  const current = Math.floor(now / KITCHEN_INTERVAL);
  const result = [];
  for (let slot = Math.max(0, current - WINDOW + 1); slot <= current; slot += 1) {
    if (!kitchen?.served?.includes(slot)) result.push(kitchenOrder(slot));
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
