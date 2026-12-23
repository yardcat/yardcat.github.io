import {
  CROPS, FARM_PLOTS, FARM_PRODUCTS, FEED_COST_COINS, FEED_SPEED_RATIO,
  RANCH_ANIMALS, RANCH_CAPACITY, WATER_SPEED_RATIO, isAnimalUnlocked, isCropUnlocked, readFarm,
} from '../../tree/farm-rules.mjs';
import { KITCHEN_DISH_LIMIT, KITCHEN_RECIPES, kitchenIngredients, kitchenQueue, readKitchen } from '../../tree/kitchen-rules.mjs';
import { computeStats } from '../../tree/survival-rules.mjs';
import { readEstate, upgradeSpeed } from '../../tree/estate-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const has = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
const MATERIAL_NAMES = { wood: '木材', flower: '花朵', fruit: '树果' };
const materialName = id => MATERIAL_NAMES[id] ?? id;

export function applyFarm(state, payload, now) {
  const { op, slot, crop, id } = payload ?? {};
  const fail = error => ({ error });
  if (!state.growth) return fail('后院数据还未就绪，请先同步。');
  const farm = readFarm(state.growth.farm, now);
  state.growth.farm = farm;
  const msg = message => ({ event: { message } });
  // 小院营造升级后，新种下的作物和新养的动物直接按缩短后的时间计算。
  const estate = readEstate(state.growth.estate);
  const farmSpeed = upgradeSpeed(estate.upgrades.farm);
  const ranchSpeed = upgradeSpeed(estate.upgrades.ranch);
  const cropMs = spec => Math.max(1000, Math.round(spec.growMs * (1 - farmSpeed)));
  const produceMs = spec => Math.max(1000, Math.round(spec.produceMs * (1 - ranchSpeed)));

  if (op === 'cook' || op === 'serve') {
    const kitchen = readKitchen(state.growth.kitchen, now);
    state.growth.kitchen = kitchen;
    if (op === 'cook') {
      if (!has(KITCHEN_RECIPES, id)) return fail('菜牌上没有这道菜。');
      const recipe = KITCHEN_RECIPES[id];
      if (recipe.fruit && (!has(CROPS, payload.fruit) || !CROPS[payload.fruit].fruit)) return fail('请选一种仓库里的水果。');
      if ((kitchen.dishes[id] ?? 0) >= KITCHEN_DISH_LIMIT) return fail('备餐架放不下了，先上几桌菜吧。');
      const ingredients = Object.entries(kitchenIngredients(recipe, payload.fruit));
      const missing = ingredients.filter(([key, qty]) => (farm.products[key] ?? 0) < qty);
      if (missing.length) return fail(`还缺${missing.map(([key]) => FARM_PRODUCTS[key].name).join('、')}，去菜圃或牧场补货吧。`);
      for (const [key, qty] of ingredients) {
        farm.products[key] -= qty;
        if (!farm.products[key]) delete farm.products[key];
      }
      kitchen.dishes[id] = (kitchen.dishes[id] ?? 0) + 1;
      return msg(`做成了${recipe.name}，已放上备餐架。`);
    }

    const order = kitchenQueue(kitchen, now).find(entry => entry.slot === slot);
    if (!order) return fail('这桌已经结账或客人已离店。');
    if (order.ids.some(key => !kitchen.dishes[key])) return fail('这桌的菜还没齐，先到灶台做菜吧。');
    if (state.coins + order.price > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    for (const key of order.ids) if (--kitchen.dishes[key] === 0) delete kitchen.dishes[key];
    kitchen.served.push(order.slot);
    kitchen.total = Math.min(Number.MAX_SAFE_INTEGER, kitchen.total + 1);
    state.coins += order.price;
    return msg(`给${order.name}上齐了菜，收到 ${order.price} 沙币！`);
  }

  if (op === 'unlock-crop') {
    if (!has(CROPS, crop)) return fail('没有这种作物种子。');
    const spec = CROPS[crop];
    const cost = spec.unlockCost ?? 0;
    if (cost <= 0) return fail(`${spec.name}不需要解锁。`);
    if (isCropUnlocked(farm, crop)) return fail(`${spec.name}已经解锁过啦。`);
    if (state.coins < cost) return fail(`沙币不够解锁${spec.name}（需要 ${cost} 沙币）。`);
    state.coins -= cost;
    farm.unlocked.crops.push(crop);
    return msg(`解锁了${spec.name}！以后花 ${spec.seedCost} 沙币就能播种。`);
  }

  if (op === 'unlock-animal') {
    if (!has(RANCH_ANIMALS, id)) return fail('牧场没有这种动物。');
    const spec = RANCH_ANIMALS[id];
    const cost = spec.unlockCost ?? 0;
    if (cost <= 0) return fail(`${spec.name}不需要解锁。`);
    if (isAnimalUnlocked(farm, id)) return fail(`${spec.name}已经解锁过啦。`);
    if (state.coins < cost) return fail(`沙币不够解锁${spec.name}（需要 ${cost} 沙币）。`);
    state.coins -= cost;
    farm.unlocked.animals.push(id);
    return msg(`解锁了高级动物${spec.name}！以后花 ${spec.cost} 沙币就能领养。`);
  }

  if (op === 'plant') {
    if (!Number.isSafeInteger(slot) || slot < 0 || slot >= FARM_PLOTS) return fail('找不到这块菜地。');
    if (!has(CROPS, crop)) return fail('没有这种作物种子。');
    const spec = CROPS[crop];
    if (!isCropUnlocked(farm, crop)) return fail(`${spec.name}还没解锁，先到种子菜单花 ${spec.unlockCost} 沙币解锁。`);
    if (farm.plots[slot]) return fail('这块地已经种着作物啦。');
    if (state.coins < spec.seedCost) return fail(`沙币不够买${spec.name}种子（需要 ${spec.seedCost} 沙币）。`);
    state.coins -= spec.seedCost;
    const growMs = cropMs(spec);
    farm.plots[slot] = { crop, plantedAt: now, readyAt: now + growMs, watered: false };
    return msg(`种下了${spec.name}，约 ${Math.round(growMs / 60000)} 分钟后成熟。`);
  }

  if (op === 'water') {
    if (!Number.isSafeInteger(slot) || slot < 0 || slot >= FARM_PLOTS) return fail('找不到这块菜地。');
    const plot = farm.plots[slot];
    if (!plot) return fail('这块地还没种作物呢。');
    if (now >= plot.readyAt) return fail('作物已经成熟啦，快去收获吧。');
    if (plot.watered) return fail('这株作物已经浇过水啦。');
    const left = plot.readyAt - now;
    plot.readyAt = now + Math.max(1000, Math.round(left * (1 - WATER_SPEED_RATIO)));
    plot.watered = true;
    return msg(`给${CROPS[plot.crop].name}浇了水，生长加快了 25%！`);
  }

  if (op === 'water-all') {
    let count = 0;
    for (const plot of farm.plots) {
      if (!plot || plot.watered || now >= plot.readyAt) continue;
      plot.readyAt = now + Math.max(1000, Math.round((plot.readyAt - now) * (1 - WATER_SPEED_RATIO)));
      plot.watered = true;
      count += 1;
    }
    if (!count) return fail('现在没有需要浇水的作物。');
    return msg(`一口气浇了 ${count} 块菜地！`);
  }

  const collectPlot = idx => {
    const plot = farm.plots[idx];
    if (!plot || now < plot.readyAt) return null;
    const spec = CROPS[plot.crop];
    farm.plots[idx] = null;
    if (spec.bonusMaterial) {
      state.growth.materials = state.growth.materials ?? {};
      state.growth.materials[spec.bonusMaterial] = (state.growth.materials[spec.bonusMaterial] ?? 0) + (spec.bonusCount ?? 1);
    }
    if (spec.sellCoins > 0) {
      farm.products[plot.crop] = (farm.products[plot.crop] ?? 0) + 1;
    }
    return spec;
  };

  if (op === 'harvest') {
    if (!Number.isSafeInteger(slot) || slot < 0 || slot >= FARM_PLOTS) return fail('找不到这块菜地。');
    const spec = collectPlot(slot);
    if (!spec) return fail('作物还没成熟呢。');
    const extra = spec.bonusMaterial ? `并得到 ${spec.bonusCount ?? 1} 份${materialName(spec.bonusMaterial)}` : '';
    return msg(`收获了${spec.name}${extra ? '，' + extra : ''}！`);
  }

  if (op === 'harvest-all') {
    let count = 0;
    const crops = {};
    const mats = {};
    for (let i = 0; i < FARM_PLOTS; i += 1) {
      const plot = farm.plots[i];
      if (!plot || now < plot.readyAt) continue;
      const spec = collectPlot(i);
      if (!spec) continue;
      count += 1;
      if (spec.sellCoins > 0) crops[spec.id] = (crops[spec.id] ?? 0) + 1;
      if (spec.bonusMaterial) mats[spec.bonusMaterial] = (mats[spec.bonusMaterial] ?? 0) + (spec.bonusCount ?? 1);
    }
    if (!count) return fail('现在还没有成熟的作物。');
    const parts = Object.entries(crops).map(([k, n]) => `${CROPS[k].name} ×${n}`);
    for (const [k, n] of Object.entries(mats)) parts.push(`${materialName(k)} ×${n}`);
    return msg(`一键收获 ${count} 块菜地：${parts.join('、')}！`);
  }

  if (op === 'buy-animal') {
    if (!has(RANCH_ANIMALS, id)) return fail('牧场没有这种动物。');
    const spec = RANCH_ANIMALS[id];
    if (!isAnimalUnlocked(farm, id)) return fail(`${spec.name}还没解锁，先花 ${spec.unlockCost} 沙币解锁高级动物。`);
    if (farm.animals.length >= RANCH_CAPACITY) return fail(`牧场最多养 ${RANCH_CAPACITY} 只动物。`);
    if (state.coins < spec.cost) return fail(`沙币不够买${spec.name}（需要 ${spec.cost} 沙币）。`);
    state.coins -= spec.cost;
    const uid = `${id}-${now.toString(36).slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
    const ms = produceMs(spec);
    farm.animals.push({ id: uid, kind: id, readyAt: now + ms, fed: false });
    return msg(`牧场新来了一只${spec.name}！约 ${Math.round(ms / 60000)} 分钟后可收取${spec.productName}。`);
  }

  if (op === 'feed-animal') {
    const animal = farm.animals.find(a => a.id === id);
    if (!animal) return fail('找不到这只牛羊。');
    if (now >= animal.readyAt) return fail('已经可以收取产物啦！');
    if (animal.fed) return fail('它刚吃饱饱的，不用再喂啦。');
    let usedWheat = false;
    if ((farm.products.wheat ?? 0) > 0) {
      farm.products.wheat -= 1;
      if (farm.products.wheat === 0) delete farm.products.wheat;
      usedWheat = true;
    } else if (state.coins >= FEED_COST_COINS) {
      state.coins -= FEED_COST_COINS;
    } else {
      return fail(`没有小麦，买草料需要 ${FEED_COST_COINS} 沙币。`);
    }
    animal.readyAt = now + Math.max(1000, Math.round((animal.readyAt - now) * (1 - FEED_SPEED_RATIO)));
    animal.fed = true;
    const spec = RANCH_ANIMALS[animal.kind];
    return msg(`给${spec.name}喂了${usedWheat ? '自家小麦' : '新鲜草料'}，${spec.productName}加速产出 35%！`);
  }

  const collectAnimal = animal => {
    if (!animal || now < animal.readyAt) return null;
    const spec = RANCH_ANIMALS[animal.kind];
    animal.readyAt = now + produceMs(spec);
    animal.fed = false;
    farm.products[spec.productId] = (farm.products[spec.productId] ?? 0) + 1;
    return spec;
  };

  if (op === 'collect') {
    const animal = farm.animals.find(a => a.id === id);
    const spec = collectAnimal(animal);
    if (!spec) return fail('还没产出好呢，稍等一会儿吧。');
    return msg(`收取了 1 份${spec.productName}！`);
  }

  if (op === 'collect-all') {
    const gained = {};
    for (const animal of farm.animals) {
      const spec = collectAnimal(animal);
      if (!spec) continue;
      gained[spec.productId] = (gained[spec.productId] ?? 0) + 1;
    }
    const entries = Object.entries(gained);
    if (!entries.length) return fail('现在还没有可收取的产物。');
    const parts = entries.map(([pid, n]) => `${FARM_PRODUCTS[pid]?.name ?? pid} ×${n}`);
    return msg(`一键收取完成：${parts.join('、')}！`);
  }

  if (op === 'sell-product') {
    if (!has(FARM_PRODUCTS, id)) return fail('没有这种农牧产物。');
    if (!(farm.products[id] > 0)) return fail('仓库里没有这件东西。');
    const spec = FARM_PRODUCTS[id];
    if (state.coins + spec.price > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    farm.products[id] -= 1;
    if (farm.products[id] === 0) delete farm.products[id];
    state.coins += spec.price;
    return msg(`卖出 1 份${spec.name}，获得 ${spec.price} 沙币。`);
  }

  if (op === 'sell-all-products') {
    let total = 0;
    for (const [k, qty] of Object.entries({ ...farm.products })) {
      if (!has(FARM_PRODUCTS, k) || qty <= 0) continue;
      total += FARM_PRODUCTS[k].price * qty;
    }
    if (total <= 0) return fail('仓库里暂无可卖出的产物。');
    if (state.coins + total > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    farm.products = {};
    state.coins += total;
    return msg(`清空农牧仓库，共卖出 ${total} 沙币！`);
  }

  if (op === 'eat-product') {
    if (!has(FARM_PRODUCTS, id)) return fail('没有这种食物。');
    const spec = FARM_PRODUCTS[id];
    if (spec.stamina <= 0 && spec.hp <= 0 && spec.mana <= 0) return fail('这件东西不能吃哦。');
    if (!(farm.products[id] > 0)) return fail('仓库里没有这件食物了。');
    const sv = state.growth.survival;
    if (!sv) return fail('沙沙状态未就绪，请先同步。');
    const stats = computeStats(sv);
    farm.products[id] -= 1;
    if (farm.products[id] === 0) delete farm.products[id];
    const parts = [];
    if (spec.stamina) {
      const st = spec.stamina + stats.foodBonus;
      sv.stamina = Math.min(stats.maxStamina, sv.stamina + st);
      parts.push(`沙沙体力+${st}`);
    }
    const liuParts = [];
    if (spec.hp) {
      sv.hp = Math.min(stats.maxHp, sv.hp + spec.hp);
      liuParts.push(`生命+${spec.hp}`);
    }
    if (spec.mana) {
      sv.mana = Math.min(stats.maxMana, sv.mana + spec.mana);
      liuParts.push(`法力+${spec.mana}`);
    }
    if (liuParts.length) parts.push(`柳随风${liuParts.join('、')}`);
    return msg(`享用了${spec.name}：${parts.join('，')}！`);
  }

  return fail('不支持这项农田牧场操作。');
}
