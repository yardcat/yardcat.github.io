import { randomBytes } from 'node:crypto';
import {
  CROPS, FARM_PLOTS, FARM_PRODUCTS, FEEDER_CAPACITY, FEEDER_PRICE, MEAT_YIELD,
  RANCH_ANIMALS, RANCH_CAPACITY, SOILS, VASE_CAPACITY, WATER_SPEED_RATIO,
  animalReady, canPlaceFlower, cropGrowMs, feedCost, flowerSpotError, flowerStock, isAnimalUnlocked, isCropUnlocked,
  isVase, plantingPlan, readFarm, sameVase, soilAt, validStems, waterPlot,
} from '../../tree/farm-rules.mjs';
import { isRainyAt } from '../../tree/season-schedule.mjs';
import { SHOP_COPY } from '../../tree/garden-copy.mjs';
import { MATERIALS as MATERIAL_NAMES } from '../../tree/growth-rules.mjs';
import {
  KITCHEN_DISH_LIMIT, KITCHEN_RECIPES, kitchenChoiceKind, kitchenIngredientName, kitchenIngredients,
  kitchenQueue, kitchenStock, planKitchenOrder, readKitchen, validKitchenChoice,
} from '../../tree/kitchen-rules.mjs';
import { FISH_BY_ID, readFishing } from '../../tree/fishing-rules.mjs';
import { consumeBagFish } from './fishing-state.js';
import { applyKitchenRushResult } from '../../tree/kitchen-rush-rules.mjs';
import { computeStats } from '../../tree/survival-rules.mjs';
import { readEstate, upgradeSpeed } from '../../tree/estate-rules.mjs';
import { readEntertainment } from '../../tree/entertainment-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const has = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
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
  // 神奇口袋里的温室大棚永久再缩短 20% 作物成熟时间。
  const greenhouse = readEntertainment(state.growth.entertainment).pocket.greenhouse;
  const produceMs = spec => Math.max(1000, Math.round(spec.produceMs * (1 - ranchSpeed)));

  if (op === 'cook' || op === 'serve' || op === 'prepare-serve' || op === 'rush-result') {
    const kitchen = readKitchen(state.growth.kitchen, now);
    state.growth.kitchen = kitchen;
    if (op === 'rush-result') {
      const outcome = applyKitchenRushResult(kitchen, payload.result, now);
      if (outcome.error) return fail(outcome.error);
      const { reward = 0, message, ...rush } = outcome;
      if (reward > 0) state.coins = Math.min(TREASURE_COIN_LIMIT, state.coins + reward);
      return { event: { message, rush: { ...rush, reward } } };
    }
    const CHOICE_LABELS = { fruit: '水果', fish: '鱼桶里的河鱼', flower: '仓库里的鲜花' };
    const takeIngredients = entries => {
      for (const [key, qty] of entries) {
        if (FISH_BY_ID.has(key)) {
          state.growth.fishing = readFishing(state.growth.fishing);
          consumeBagFish(state.growth.fishing, key, qty);
        } else {
          const stock = kitchenStock(state.growth, key);
          stock[key] -= qty;
          if (!stock[key]) delete stock[key];
        }
      }
    };
    const missingNames = entries => entries
      .filter(([key, qty]) => (kitchenStock(state.growth, key)?.[key] ?? 0) < qty)
      .map(([key]) => MATERIAL_NAMES[key] ?? kitchenIngredientName(key));
    if (op === 'cook') {
      if (!has(KITCHEN_RECIPES, id)) return fail('菜牌上没有这道菜。');
      const recipe = KITCHEN_RECIPES[id];
      const kind = kitchenChoiceKind(recipe);
      const chosen = kind ? (payload[kind] ?? payload.choice) : undefined;
      if (kind && !validKitchenChoice(kind, chosen)) return fail(`请选一份${CHOICE_LABELS[kind]}。`);
      if ((kitchen.dishes[id] ?? 0) >= KITCHEN_DISH_LIMIT) return fail('备餐架放不下了，先上几桌菜吧。');
      const ingredients = Object.entries(kitchenIngredients(recipe, chosen));
      const missing = missingNames(ingredients);
      if (missing.length) return fail(`还缺${missing.join('、')}，请先备齐食材。`);
      takeIngredients(ingredients);
      kitchen.dishes[id] = (kitchen.dishes[id] ?? 0) + 1;
      return msg(`做成了${recipe.name}，已放上备餐架。`);
    }

    const order = kitchenQueue(kitchen, now).find(entry => entry.slot === slot);
    if (!order) return fail('这桌已经结账或客人已离店。');
    let ready = order.ids;
    let ingredients = [];
    if (op === 'prepare-serve') {
      const { choiceDishes } = planKitchenOrder(order, kitchen.dishes);
      const choices = {};
      for (const { id: dish, kind } of choiceDishes) {
        const chosen = payload.choices?.[dish] ?? payload.fruits?.[dish];
        if (!validKitchenChoice(kind, chosen)) return fail(`请为每道待做的菜选择${CHOICE_LABELS[kind]}。`);
        choices[dish] = chosen;
      }
      const plan = planKitchenOrder(order, kitchen.dishes, choices);
      if (plan.quote !== payload.quote) return fail('备餐库存变了，请核对食材清单后再确认。');
      ready = plan.ready;
      ingredients = Object.entries(plan.needs);
      const missing = missingNames(ingredients);
      if (missing.length) {
        return fail(`还缺${missing.join('、')}，补齐后再上菜。`);
      }
    } else if (order.ids.some(key => !kitchen.dishes[key])) {
      return fail('这桌的菜还没齐，先到灶台做菜吧。');
    }
    if (state.coins + order.price > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    // 现做的菜直接上桌。在同一份待提交快照中扣成品、扣食材并结账。
    takeIngredients(ingredients);
    for (const key of ready) if (--kitchen.dishes[key] === 0) delete kitchen.dishes[key];
    kitchen.served.push(order.slot);
    kitchen.total = Math.min(Number.MAX_SAFE_INTEGER, kitchen.total + 1);
    state.coins += order.price;
    return msg(`给${order.name}上齐了菜，收到 ${order.price} 沙币和一条好评！`);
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

  const validSlot = Number.isSafeInteger(slot) && slot >= 0 && slot < FARM_PLOTS;
  if (op === 'buy-soil') {
    if (!validSlot) return fail('找不到这块菜地。');
    if (!has(SOILS, payload.soil)) return fail('没有这种土地。');
    if (farm.plots[slot]) return fail('请先收获这块地上的作物，再升级土地。');
    const soil = SOILS[payload.soil];
    const cost = soil.price - soilAt(farm, slot).price;
    if (cost <= 0) return fail('只能购买更高等级的土地。');
    if (payload.cost !== undefined && payload.cost !== cost) return fail('土地价格已变化，请重新确认。');
    if (state.coins < cost) return fail(`升级到${soil.name}需要 ${cost} 沙币。`);
    state.coins -= cost;
    farm.soils[slot] = soil.id;
    return msg(`第 ${slot + 1} 块地已升级为${soil.name}，花费 ${cost} 沙币。`);
  }

  if (op === 'plant' || op === 'plant-all') {
    const all = op === 'plant-all';
    if (!all && !validSlot) return fail('找不到这块菜地。');
    if (!has(CROPS, crop)) return fail('没有这种作物种子。');
    const spec = CROPS[crop];
    if (!isCropUnlocked(farm, crop)) return fail(`${spec.name}还没解锁，先到种子菜单花 ${spec.unlockCost} 沙币解锁。`);
    if (!all && farm.plots[slot]) return fail('这块地已经种着作物啦。');
    const plan = all ? plantingPlan(farm, spec) : { slots: [slot], cost: spec.seedCost, quote: soilAt(farm, slot).id };
    if (!plan.slots.length) return fail('没有空地，先收获一些作物吧。');
    if (payload.quote !== undefined && payload.quote !== plan.quote) return fail('菜地有变化，请核对后重新播种。');
    if (state.coins < plan.cost) return fail(`沙币不够买${spec.name}种子（需要 ${plan.cost} 沙币）。`);
    state.coins -= plan.cost;
    const raining = isRainyAt(now);
    for (const i of plan.slots) {
      const growMs = cropGrowMs(spec, soilAt(farm, i), farmSpeed, greenhouse);
      const plot = { crop, plantedAt: now, readyAt: now + growMs, watered: false };
      if (raining) waterPlot(plot, now, true);
      farm.plots[i] = plot;
    }
    if (all) {
      return msg(`种下了 ${plan.slots.length} 块${spec.name}，花费 ${plan.cost} 沙币${raining ? '，雨天自动浇湿（成熟缩短 25%）' : ''}。`);
    }
    const minutes = Math.round((farm.plots[slot].readyAt - now) / 60000);
    return msg(`种下了${spec.name}${raining ? '，雨天自动浇湿' : ''}，约 ${minutes} 分钟后成熟。`);
  }

  if (op === 'water' || op === 'water-all') {
    const all = op === 'water-all';
    if (!all) {
      if (!validSlot) return fail('找不到这块菜地。');
      const plot = farm.plots[slot];
      if (!plot) return fail('这块地还没种作物呢。');
      if (now >= plot.readyAt) return fail('作物已经成熟啦，快去收获吧。');
      if (plot.watered) return fail(plot.byRain ? '今天下雨啦，雨水已经把这株作物浇湿咯。' : '这株作物已经浇过水啦。');
    }
    const targets = all ? farm.plots.filter(p => p && !p.watered && now < p.readyAt) : [farm.plots[slot]];
    if (!targets.length) return fail(isRainyAt(now) ? '今天下雨啦，雨水已经把菜地浇湿，不用手动浇水。' : '现在没有需要浇水的作物。');
    for (const plot of targets) waterPlot(plot, now, false);
    return msg(`浇了 ${targets.length} 块菜地，剩余时间缩短 ${WATER_SPEED_RATIO * 100}%。`);
  }

  if (op === 'harvest' || op === 'harvest-all') {
    const all = op === 'harvest-all';
    if (!all && !validSlot) return fail('找不到这块菜地。');
    let count = 0;
    const crops = {};
    const mats = {};
    for (const [i, plot] of farm.plots.entries()) {
      if ((!all && i !== slot) || !plot || now < plot.readyAt) continue;
      const spec = CROPS[plot.crop];
      const qty = soilAt(farm, i).yield;
      if (spec.sellCoins > 0) crops[spec.id] = (crops[spec.id] ?? 0) + qty;
      if (spec.bonusMaterial) {
        const key = spec.bonusMaterial;
        mats[key] = (mats[key] ?? 0) + (spec.bonusCount ?? 1) * qty;
      }
      farm.plots[i] = null;
      count += 1;
    }
    if (!count) return fail(all ? '现在还没有成熟的作物。' : '作物还没成熟呢。');
    // 提示和实际入库使用同一份汇总，树苗等只产材料的作物也参与增产。
    const parts = [];
    for (const [key, qty] of Object.entries(crops)) {
      farm.products[key] = (farm.products[key] ?? 0) + qty;
      parts.push(`${CROPS[key].name} ×${qty}`);
    }
    for (const [key, qty] of Object.entries(mats)) {
      state.growth.materials ??= {};
      const materials = state.growth.materials;
      materials[key] = (materials[key] ?? 0) + qty;
      parts.push(`${materialName(key)} ×${qty}`);
    }
    return msg(`${all ? '一键收获 ' + count + ' 块菜地' : '收获'}：${parts.join('、')}！`);
  }

  function feed(animal) {
    const duration = produceMs(RANCH_ANIMALS[animal.kind]);
    animal.readyAt = now + Math.min(animal.remainingMs ?? duration, duration);
    animal.fed = true;
    delete animal.remainingMs;
  }

  // 待喂只会在领养、收取和补粮时出现。和原操作一起结算，不自动收取或花费沙币。
  function autoFeed() {
    if (!farm.feeder?.wheat) return '';
    let count = 0;
    for (const animal of farm.animals) {
      if (!farm.feeder.wheat) break;
      if (animal.fed) continue;
      feed(animal);
      farm.feeder.wheat -= 1;
      count += 1;
    }
    return count ? `投喂机喂了 ${count} 只，剩余小麦 ${farm.feeder.wheat} 份。` : '';
  }

  if (op === 'buy-feeder') {
    if (farm.feeder) return fail('牧场已有投喂机。');
    if (state.coins < FEEDER_PRICE) return fail('购买投喂机的沙币不够。');
    state.coins -= FEEDER_PRICE;
    farm.feeder = { wheat: 0 };
    return msg('投喂机已安装，装入小麦就能自动喂食。');
  }

  if (op === 'load-feeder') {
    if (!farm.feeder) return fail('请先购买投喂机。');
    const { amount } = payload;
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > FEEDER_CAPACITY - farm.feeder.wheat) {
      return fail('请检查投粮数量和剩余容量。');
    }
    if ((farm.products.wheat ?? 0) < amount) return fail('仓库里的小麦不够。');
    farm.products.wheat -= amount;
    if (!farm.products.wheat) delete farm.products.wheat;
    farm.feeder.wheat += amount;
    return msg(`已装入 ${amount} 份小麦。${autoFeed()}`);
  }

  if (op === 'buy-animal') {
    if (!has(RANCH_ANIMALS, id)) return fail('牧场没有这种动物。');
    const spec = RANCH_ANIMALS[id];
    if (!isAnimalUnlocked(farm, id)) return fail(`${spec.name}还没解锁，先花 ${spec.unlockCost} 沙币解锁高级动物。`);
    if (farm.animals.length >= RANCH_CAPACITY) return fail(`牧场最多养 ${RANCH_CAPACITY} 只动物。`);
    if (state.coins < spec.cost) return fail(`沙币不够买${spec.name}（需要 ${spec.cost} 沙币）。`);
    state.coins -= spec.cost;
    // 出栏会释放栏位，旧订单重试不能指向同一位置的新动物。
    const uid = `${id}-${randomBytes(10).toString('hex')}`;
    farm.animals.push({ id: uid, kind: id, readyAt: null, fed: false });
    return msg(`牧场新来了一只${spec.name}！${autoFeed() || '先喂食才能开始生产。'}`);
  }

  if (op === 'feed-animal' || op === 'feed-all') {
    const all = op === 'feed-all';
    const targets = all ? farm.animals.filter(a => !a.fed) : farm.animals.filter(a => a.id === id);
    if (!targets.length) return fail(all ? '现在没有需要喂食的动物。' : '找不到这只动物。');
    if (targets.some(a => animalReady(a, now))) return fail('先收取产物，再喂下一餐吧。');
    if (targets.some(a => a.fed)) return fail('它已经吃饱了，正在生产。');
    const { wheat, coins } = feedCost(farm, targets.length);
    // 版本冲突自动重试时，不按另一台设备改变后的更高价格扣款。
    if (payload.coins !== undefined && (payload.coins !== coins || payload.wheat !== wheat)) {
      return fail('喂食用量有变化，请确认后再喂。');
    }
    if (state.coins < coins) return fail(`小麦不够，购买饲料还需要 ${coins} 沙币。`);
    if (wheat) {
      farm.products.wheat -= wheat;
      if (!farm.products.wheat) delete farm.products.wheat;
    }
    state.coins -= coins;
    for (const animal of targets) feed(animal);
    const cost = [wheat && `小麦 ×${wheat}`, coins && `${coins} 沙币`].filter(Boolean).join('、');
    const who = all ? `${targets.length} 只动物` : RANCH_ANIMALS[targets[0].kind].name;
    return msg(`喂饱了${who}，用掉${cost}，开始生产啦！`);
  }

  const collectAnimal = animal => {
    if (!animalReady(animal, now)) return null;
    const spec = RANCH_ANIMALS[animal.kind];
    animal.readyAt = null;
    animal.fed = false;
    farm.products[spec.productId] = (farm.products[spec.productId] ?? 0) + 1;
    return spec;
  };

  if (op === 'slaughter') {
    const index = farm.animals.findIndex(a => a.id === id);
    if (index < 0) return fail('这只动物已经不在牧场了。');
    const animal = farm.animals[index];
    const yieldCount = MEAT_YIELD[animal.kind];
    const product = collectAnimal(animal);
    farm.animals.splice(index, 1);
    farm.products.meat = (farm.products.meat ?? 0) + yieldCount;
    return msg(`${RANCH_ANIMALS[animal.kind].name}已出栏，获得鲜肉 ×${yieldCount}${product ? '、' + product.productName + ' ×1' : ''}。`);
  }

  if (op === 'collect') {
    const animal = farm.animals.find(a => a.id === id);
    if (animal && !animal.fed) return fail('还没喂食，生产已暂停。');
    const spec = collectAnimal(animal);
    if (!spec) return fail('还没产出好呢，稍等一会儿吧。');
    return msg(`收取了 1 份${spec.productName}！${autoFeed() || '再喂一餐就能继续生产。'}`);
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
    return msg(`已收取${parts.join('、')}。${autoFeed() || '记得喂食再开工！'}`);
  }

  if (op === 'place-vase' || op === 'arrange-vase') {
    const { vase, stems, x, y } = payload;
    if (!isVase(vase)) return fail('没有这种花瓶。');
    if (!validStems(stems)) return fail(`每瓶最多插 ${VASE_CAPACITY} 枝收获的花。`);
    const editing = op === 'arrange-vase';
    const old = editing ? farm.placedFlowers.find(entry => entry.id === id) : null;
    if (editing && !old?.vase) return fail('这只花瓶已经不在院里了。');
    if (old && !sameVase(old, payload.previous)) return fail('花瓶的位置或花枝变了，请重新打开花瓶。');
    const takeVase = old?.vase !== vase;
    if (takeVase && !(state.goods?.[vase] > 0)) return fail('没有这款空花瓶了，先去商店买一只吧。');
    const error = flowerSpotError(farm.placedFlowers, x, y, old?.id, vase);
    if (error) return fail(error);
    const stock = flowerStock(farm.products, old?.stems ?? []);
    for (const key of stems) {
      if (!(stock[key] > 0)) return fail(`仓库里的${CROPS[key].name}不够了。`);
      if (--stock[key] === 0) delete stock[key];
    }
    // 瓶、花枝、坐标在同一份待提交快照中变更，预览和校验失败都不扣库存。
    farm.products = stock;
    if (takeVase) {
      if (--state.goods[vase] === 0) delete state.goods[vase];
      if (old) state.goods[old.vase] = (state.goods[old.vase] ?? 0) + 1;
    }
    if (old) Object.assign(old, { vase, stems: [...stems], x, y });
    else farm.placedFlowers.push({ id: randomBytes(10).toString('hex'), vase, stems: [...stems], x, y });
    return msg(`${SHOP_COPY[vase].name}已摆好，${stems.length ? '插了 ' + stems.length + ' 枝花' : '随时可以插花'}。`);
  }

  // 摆放和收回只转移仓库里的那一株，采收时附赠的鲜花材料不再结算。
  if (op === 'place-flower' || op === 'move-flower') {
    const moving = op === 'move-flower';
    const flower = moving ? farm.placedFlowers.find(entry => entry.id === id) : null;
    if (moving && !flower?.crop) return fail('这株花已经收回仓库了。');
    if (!moving && !canPlaceFlower(crop)) return fail('只能摆放收获的花。');
    if (!moving && !(farm.products[crop] > 0)) return fail(`仓库里没有${CROPS[crop].name}了。`);
    const { x, y } = payload;
    const error = flowerSpotError(farm.placedFlowers, x, y, flower?.id);
    if (error) return fail(error);
    if (flower) {
      flower.x = x;
      flower.y = y;
      return msg(`给${CROPS[flower.crop].name}换了个位置。`);
    }
    if (--farm.products[crop] === 0) delete farm.products[crop];
    farm.placedFlowers.push({ id: randomBytes(10).toString('hex'), crop, x, y });
    return msg(`${CROPS[crop].name}已经摆在草地上了。`);
  }

  if (op === 'return-flower') {
    const index = farm.placedFlowers.findIndex(entry => entry.id === id);
    if (index < 0) return fail('已经收回了。');
    const flower = farm.placedFlowers[index];
    if (flower.vase && !sameVase(flower, payload.previous)) return fail('花瓶的位置或花枝变了，请重新打开花瓶。');
    farm.placedFlowers.splice(index, 1);
    if (flower.vase) {
      state.goods ??= {};
      state.goods[flower.vase] = (state.goods[flower.vase] ?? 0) + 1;
      farm.products = flowerStock(farm.products, flower.stems);
      return msg(`${SHOP_COPY[flower.vase].name}已放回道具栏${flower.stems.length ? '，花枝已收回仓库' : ''}。`);
    }
    farm.products[flower.crop] = (farm.products[flower.crop] ?? 0) + 1;
    return msg(`已将${CROPS[flower.crop].name}收回农牧仓库。`);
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
    if (!sv) return fail('柳随风状态未就绪，请先同步。');
    const stats = computeStats(sv);
    farm.products[id] -= 1;
    if (farm.products[id] === 0) delete farm.products[id];
    const liuParts = [];
    if (spec.stamina) {
      const st = spec.stamina + stats.foodBonus;
      sv.stamina = Math.min(stats.maxStamina, sv.stamina + st);
      liuParts.push(`体力+${st}`);
    }
    if (spec.hp) {
      sv.hp = Math.min(stats.maxHp, sv.hp + spec.hp);
      liuParts.push(`生命+${spec.hp}`);
    }
    if (spec.mana) {
      sv.mana = Math.min(stats.maxMana, sv.mana + spec.mana);
      liuParts.push(`法力+${spec.mana}`);
    }
    return msg(`柳随风享用了${spec.name}：${liuParts.join('、')}！`);
  }

  return fail('不支持这项农田牧场操作。');
}
