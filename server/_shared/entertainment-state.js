import { randomBytes } from 'node:crypto';
import {
  GOURMET_COST, GOURMET_LIMIT, GOURMET_TIERS, ITEM_BOX_COST, POCKET_COST, POCKET_ITEMS,
  SCRATCH_COST, WHEEL_COST, WHEEL_MAX_SPINS,
  drawPocketItem, makeFusionDish, makeScratchTicket, readEntertainment, rollItemBox, wheelItems, wheelSlot,
} from '../../tree/entertainment-rules.mjs';
import { RANCH_ANIMALS, readFarm } from '../../tree/farm-rules.mjs';
import { KITCHEN_DISH_LIMIT, KITCHEN_RECIPES } from '../../tree/kitchen-rules.mjs';
import { computeStats } from '../../tree/survival-rules.mjs';
import { readEstate, upgradeSpeed } from '../../tree/estate-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const capAdd = (current, add) => Math.min(TREASURE_COIN_LIMIT, (current ?? 0) + add);

// 小院娱乐：op = wheel / gourmet / gourmet-sell / pocket / pocket-use / scratch / item-box。
// 扣费、随机结果与奖励都只在这一次乐观锁写入里结算，前端不参与决定结果。
export function applyEntertainment(state, payload, now) {
  const { op, id } = payload ?? {};
  const fail = error => ({ error });
  if (!state.growth) return fail('后院数据还未就绪，请先同步。');
  const ent = readEntertainment(state.growth.entertainment);
  state.growth.entertainment = ent;
  const done = (message, info) => ({ event: { message, ...(info ? { entertainment: info } : {}) } });

  if (op === 'wheel') {
    const slot = wheelSlot(now);
    if (ent.wheel.slot !== slot) ent.wheel = { slot, spins: 0 };
    if (ent.wheel.spins >= WHEEL_MAX_SPINS) return fail(`这一轮转盘已经转满 ${WHEEL_MAX_SPINS} 次啦，整点刷新后再来。`);
    if (state.coins < WHEEL_COST) return fail(`沙币不够转一次转盘（需要 ${WHEEL_COST} 沙币）。`);
    const items = wheelItems(slot);
    if (!items.length) return fail('转盘暂时转不起来，请稍后再试。');
    const index = Math.floor(Math.random() * items.length);
    const dishId = items[index];
    const kitchen = state.growth.kitchen;
    if (!kitchen) return fail('饭店数据还未就绪，请先同步。');
    if ((kitchen.dishes[dishId] ?? 0) >= KITCHEN_DISH_LIMIT) {
      return fail(`备餐架上的${KITCHEN_RECIPES[dishId]?.name ?? '菜品'}已经放满啦，先上几桌再转吧。`);
    }
    kitchen.dishes[dishId] = (kitchen.dishes[dishId] ?? 0) + 1;
    state.coins -= WHEEL_COST;
    ent.wheel.spins += 1;
    const name = KITCHEN_RECIPES[dishId]?.name ?? dishId;
    return done(`美食大转盘停在了${name} ×1，已放上沙沙饭店备餐架！`, { kind: 'wheel', index, id: dishId, items, spins: ent.wheel.spins });
  }

  if (op === 'gourmet') {
    if (state.coins < GOURMET_COST) return fail(`沙币不够开美食盲盒（需要 ${GOURMET_COST} 沙币）。`);
    if (ent.gourmet.dishes.length >= GOURMET_LIMIT) return fail('合成菜品已经摆满啦，先卖掉一些再开吧。');
    const dish = makeFusionDish(Math.random, `dish-${randomBytes(6).toString('hex')}`);
    dish.at = now;
    state.coins -= GOURMET_COST;
    ent.gourmet.opened += 1;
    ent.gourmet.dishes.unshift(dish);
    const tier = GOURMET_TIERS[dish.tier]?.name ?? dish.tier;
    return done(`开出一份${tier}「${dish.name}」，估值为 ${dish.value} 沙币，可出售换成沙币。`, { kind: 'gourmet', dish });
  }

  if (op === 'gourmet-sell') {
    const index = ent.gourmet.dishes.findIndex(dish => dish.id === id);
    if (index < 0) return fail('这份合成菜品已经卖掉了。');
    const dish = ent.gourmet.dishes[index];
    if (state.coins + dish.value > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    state.coins += dish.value;
    ent.gourmet.dishes.splice(index, 1);
    ent.gourmet.sold += 1;
    return done(`卖出「${dish.name}」，获得 ${dish.value} 沙币！`, { kind: 'gourmet-sell', id: dish.id, value: dish.value });
  }

  if (op === 'pocket') {
    if (state.coins < POCKET_COST) return fail(`沙币不够翻一次神奇口袋（需要 ${POCKET_COST} 沙币）。`);
    const picked = drawPocketItem(ent.pocket.greenhouse, Math.random);
    const def = POCKET_ITEMS[picked];
    state.coins -= POCKET_COST;
    ent.pocket.draws += 1;
    if (def.unique) {
      ent.pocket.greenhouse = true;
      // 大棚生效时，已经种下的作物也同步缩短剩余 20% 时间。
      const farm = readFarm(state.growth.farm, now);
      for (const plot of farm.plots) {
        if (plot && plot.readyAt > now) plot.readyAt = now + Math.max(1000, Math.round((plot.readyAt - now) * 0.8));
      }
      state.growth.farm = farm;
      return done(`开出了唯一道具「${def.name}」！${def.desc}`, { kind: 'pocket', item: picked, unique: true });
    }
    ent.pocket.items[picked] = Math.min(99, (ent.pocket.items[picked] ?? 0) + 1);
    return done(`神奇口袋掏出了「${def.name}」×1，已收进神奇道具栏。`, { kind: 'pocket', item: picked });
  }

  if (op === 'pocket-use') {
    if (!has(POCKET_ITEMS, id) || id === 'greenhouse') return fail('没有这件神奇道具。');
    if (!(ent.pocket.items[id] > 0)) return fail('道具栏里没有这件神奇道具。');
    let message = '';
    if (id === 'fertilizer') {
      const farm = readFarm(state.growth.farm, now);
      let count = 0;
      for (const plot of farm.plots) {
        if (!plot || plot.readyAt <= now) continue;
        plot.readyAt = now;
        count += 1;
      }
      if (!count) return fail('菜地里现在没有正在生长的作物。');
      state.growth.farm = farm;
      message = `强力化肥生效，${count} 块菜地的作物立刻成熟啦！`;
    } else if (id === 'review-cleaner') {
      const kitchen = state.growth.kitchen;
      if (!kitchen || !(kitchen.badReviews > 0)) return fail('沙沙饭店现在没有差评可以消除。');
      kitchen.badReviews -= 1;
      message = `差评净擦掉了一条差评，饭店还剩 ${kitchen.badReviews} 条差评。`;
    } else if (id === 'hourglass') {
      const farm = readFarm(state.growth.farm, now);
      let count = 0;
      for (const plot of farm.plots) {
        if (!plot || plot.readyAt <= now) continue;
        plot.readyAt = now + Math.max(1000, Math.round((plot.readyAt - now) * 0.5));
        count += 1;
      }
      if (!count) return fail('菜地里现在没有正在生长的作物。');
      state.growth.farm = farm;
      message = `时光沙漏流转，${count} 块菜地的剩余成熟时间缩短了一半！`;
    } else if (id === 'bamboo-copter') {
      const sv = state.growth.survival;
      if (!sv?.activeTask) return fail('沙沙现在没有进行中的采集任务。');
      if (now >= sv.activeTask.endsAt) return fail('沙沙的任务已经完成啦，直接去领取奖励吧。');
      sv.activeTask.endsAt = now;
      message = '竹蜻蜓带着沙沙瞬间完成了任务，可以去领取奖励啦！';
    } else if (id === 'animal-biscuit') {
      const farm = readFarm(state.growth.farm, now);
      const pending = farm.animals.filter(animal => !animal.fed);
      if (!pending.length) return fail('牧场里现在没有等待喂食的动物。');
      const ranchSpeed = upgradeSpeed(readEstate(state.growth.estate).upgrades.ranch);
      for (const animal of pending) {
        const spec = RANCH_ANIMALS[animal.kind];
        const duration = Math.max(1000, Math.round(spec.produceMs * (1 - ranchSpeed)));
        animal.readyAt = now + Math.min(animal.remainingMs ?? duration, duration);
        animal.fed = true;
        delete animal.remainingMs;
      }
      state.growth.farm = farm;
      message = `翻译魔芋喂饱了 ${pending.length} 只动物，它们已经开始生产啦！`;
    } else if (id === 'lucky-bell') {
      if (state.coins + 66 > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
      state.coins += 66;
      message = '招财铃铛叮当作响，获得了 66 沙币！';
    } else if (id === 'ward-charm') {
      const sv = state.growth.survival;
      if (!sv?.activeBeast) return fail('现在院子很安静，没有需要驱散的猛兽。');
      const beastName = sv.activeBeast.name;
      sv.activeBeast = null;
      sv.beastArrivedAt = 0;
      sv.battleLog.unshift(`护院符发出金光，驱散了「${beastName}」。`);
      sv.battleLog = sv.battleLog.slice(0, 12);
      message = `护院符驱散了「${beastName}」，小院恢复安宁！`;
    } else if (id === 'memory-bread') {
      const sv = state.growth.survival;
      const stats = computeStats(sv);
      if (sv.stamina >= stats.maxStamina && sv.hp >= stats.maxHp && sv.mana >= stats.maxMana) {
        return fail('沙沙和柳随风现在精神满满，不需要补充。');
      }
      const gained = [];
      if (sv.stamina < stats.maxStamina) {
        const before = sv.stamina;
        sv.stamina = Math.min(stats.maxStamina, sv.stamina + 60);
        gained.push(`沙沙体力 +${sv.stamina - before}`);
      }
      if (sv.hp < stats.maxHp) {
        const before = sv.hp;
        sv.hp = Math.min(stats.maxHp, sv.hp + 40);
        gained.push(`柳随风生命 +${sv.hp - before}`);
      }
      if (sv.mana < stats.maxMana) {
        const before = sv.mana;
        sv.mana = Math.min(stats.maxMana, sv.mana + 40);
        gained.push(`柳随风法力 +${sv.mana - before}`);
      }
      message = `吃下记忆面包：${gained.join('、')}！`;
    } else {
      return fail('没有这件神奇道具。');
    }
    if (--ent.pocket.items[id] === 0) delete ent.pocket.items[id];
    return done(message, { kind: 'pocket-use', id });
  }

  if (op === 'scratch') {
    if (state.coins < SCRATCH_COST) return fail(`沙币不够买一张刮刮乐（需要 ${SCRATCH_COST} 沙币）。`);
    const ticket = makeScratchTicket(Math.random);
    if (state.coins - SCRATCH_COST + ticket.prize > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    state.coins = state.coins - SCRATCH_COST + ticket.prize;
    ent.scratch.played += 1;
    if (ticket.prize > 0) {
      ent.scratch.won += 1;
      ent.scratch.totalPrize += ticket.prize;
    }
    const message = ticket.prize > 0
      ? `刮刮乐开出 ${ticket.prize} 沙币，快刮开看看吧！`
      : '这张刮刮乐是「谢谢惠顾」，下次手气会更好。';
    return done(message, { kind: 'scratch', grid: ticket.grid, prize: ticket.prize, line: ticket.line });
  }

  if (op === 'item-box') {
    if (state.coins < ITEM_BOX_COST) return fail(`沙币不够开物品盲盒（需要 ${ITEM_BOX_COST} 沙币）。`);
    const gain = rollItemBox(Math.random);
    const bag = gain.bag === 'survival'
      ? state.growth.survival.inventory
      : (state.growth.materials ??= {});
    bag[gain.id] = capAdd(bag[gain.id], gain.qty);
    state.coins -= ITEM_BOX_COST;
    ent.itemBox.opened += 1;
    const where = gain.bag === 'survival' ? '工坊背包' : '工坊材料';
    return done(`物品盲盒开出了${gain.name} ×${gain.qty}，已放进${where}！`, { kind: 'item-box', ...gain });
  }

  return fail('不支持这项娱乐操作。');
}
