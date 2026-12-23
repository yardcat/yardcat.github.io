import {
  BASE_MATERIAL_PRICES, BEAST_INTERVAL_MS, BEAST_FIRST_DELAY_MS, BEAST_SHASHA_XP, BEAST_WINDOW_MS,
  CRAFT_BY_ID, DAY_MS, EDIBLE_EXTRAS, HOUR_MS, HOUSE_LEVELS, REVIVE_COST_COINS,
  ROOM_FLOORS, ROOM_WALLS, SHASHA_LEVEL_XP, SPELLS, SURVIVAL_ITEMS, TASK_BY_ID, WORK_QUEUE_LIMIT,
  allAlivePets, computeStats, isBeijingNight,
  pickBeast, skillLevel, workDuration,
} from '../../tree/survival-rules.mjs';
import { MATERIALS, PET_IDS, gardenDay } from '../../tree/growth-rules.mjs';
import { readRoomOutfit } from '../../tree/house-outfit.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export function readSurvival(saved, now) {
  const s = saved ?? {};
  const skills = {
    logging: Number.isSafeInteger(s.skills?.logging) && s.skills.logging >= 0 ? s.skills.logging : 0,
    mining: Number.isSafeInteger(s.skills?.mining) && s.skills.mining >= 0 ? s.skills.mining : 0,
    building: Number.isSafeInteger(s.skills?.building) && s.skills.building >= 0 ? s.skills.building : 0,
  };
  const inventory = {};
  if (s.inventory && typeof s.inventory === 'object') {
    for (const [k, v] of Object.entries(s.inventory)) {
      if (has(SURVIVAL_ITEMS, k) && Number.isSafeInteger(v) && v > 0) inventory[k] = v;
    }
  }
  const stations = Array.isArray(s.stations) ? s.stations.filter(k => has(SURVIVAL_ITEMS, k) && SURVIVAL_ITEMS[k].station) : [];
  const towers = Array.isArray(s.towers) ? s.towers.filter(k => has(SURVIVAL_ITEMS, k) && SURVIVAL_ITEMS[k].tower) : [];
  const spells = Array.isArray(s.spells) ? s.spells.filter(k => has(SPELLS, k)) : [];
  const placedFurniture = Array.isArray(s.placedFurniture)
    ? s.placedFurniture.filter(k => has(SURVIVAL_ITEMS, k) && SURVIVAL_ITEMS[k].furniture) : [];
  const unlockedWalls = Array.isArray(s.unlockedWalls)
    ? [...new Set(['wall-cream', ...s.unlockedWalls.filter(k => has(ROOM_WALLS, k))])] : ['wall-cream'];
  const unlockedFloors = Array.isArray(s.unlockedFloors)
    ? [...new Set(['floor-oak', ...s.unlockedFloors.filter(k => has(ROOM_FLOORS, k))])] : ['floor-oak'];
  const roomWall = has(ROOM_WALLS, s.roomWall) && unlockedWalls.includes(s.roomWall) ? s.roomWall : 'wall-cream';
  const roomFloor = has(ROOM_FLOORS, s.roomFloor) && unlockedFloors.includes(s.roomFloor) ? s.roomFloor : 'floor-oak';
  const unlockedRecipes = Array.isArray(s.unlockedRecipes)
    ? [...new Set(s.unlockedRecipes.filter(k => has(CRAFT_BY_ID, k)))] : [];
  const eatenPets = Array.isArray(s.eatenPets) ? s.eatenPets.filter(id => PET_IDS.includes(id)) : [];
  const equipped = {
    weapon: has(SURVIVAL_ITEMS, s.equipped?.weapon) && SURVIVAL_ITEMS[s.equipped.weapon].slot === 'weapon' ? s.equipped.weapon : null,
    armor: has(SURVIVAL_ITEMS, s.equipped?.armor) && SURVIVAL_ITEMS[s.equipped.armor].slot === 'armor' ? s.equipped.armor : null,
  };
  const houseLevel = Number.isSafeInteger(s.houseLevel) ? clamp(s.houseLevel, 0, HOUSE_LEVELS.length) : 0;
  const activeTask = has(TASK_BY_ID, s.activeTask?.taskId) && Number.isSafeInteger(s.activeTask.endsAt)
    ? { ...s.activeTask } : null;
  const taskQueue = activeTask && Array.isArray(s.taskQueue)
    ? s.taskQueue.slice(0, WORK_QUEUE_LIMIT - 1).filter(id => has(TASK_BY_ID, id)) : [];
  const workReport = s.workReport ?? {};
  const gain = Object.fromEntries(Object.entries(workReport.gain ?? {}).filter(([id, count]) =>
    (has(MATERIALS, id) || has(SURVIVAL_ITEMS, id)) && Number.isSafeInteger(count) && count > 0));
  const activeBeast = s.activeBeast && typeof s.activeBeast.id === 'string' && s.activeBeast.hp > 0 ? { ...s.activeBeast } : null;
  const base = {
    stamina: Number.isFinite(s.stamina) ? s.stamina : 100,
    hp: Number.isFinite(s.hp) ? s.hp : 100,
    mana: Number.isFinite(s.mana) ? s.mana : 60,
    skills,
    inventory,
    stations,
    towers,
    spells,
    equipped,
    houseLevel,
    placedFurniture,
    roomWall,
    roomFloor,
    roomOutfit: readRoomOutfit(s.roomOutfit),
    unlockedWalls,
    unlockedFloors,
    unlockedRecipes,
    sleeping: Boolean(s.sleeping),
    eatenPets,
    shashaXp: Number.isSafeInteger(s.shashaXp) ? clamp(s.shashaXp, 0, SHASHA_LEVEL_XP.at(-1)) : 0,
    activeTask,
    taskQueue,
    workReport: {
      completed: Number.isSafeInteger(workReport.completed) ? clamp(workReport.completed, 0, WORK_QUEUE_LIMIT) : 0,
      xp: Number.isSafeInteger(workReport.xp) ? clamp(workReport.xp, 0, SHASHA_LEVEL_XP.at(-1)) : 0,
      gain,
    },
    activeBeast,
    beastWave: Number.isSafeInteger(s.beastWave) && s.beastWave > 0 ? s.beastWave : 0,
    nextBeastAt: Number.isSafeInteger(s.nextBeastAt) && s.nextBeastAt > 0 ? s.nextBeastAt : now + BEAST_FIRST_DELAY_MS,
    beastArrivedAt: Number.isSafeInteger(s.beastArrivedAt) && s.beastArrivedAt > 0 ? s.beastArrivedAt : 0,
    lastDay: typeof s.lastDay === 'string' ? s.lastDay : gardenDay(now),
    lastTickAt: Number.isSafeInteger(s.lastTickAt) && s.lastTickAt > 0 ? Math.min(s.lastTickAt, now) : now,
    battleLog: Array.isArray(s.battleLog) ? s.battleLog.slice(0, 12) : [],
  };
  const stats = computeStats(base);
  base.stamina = clamp(Math.round(base.stamina), 0, stats.maxStamina);
  base.hp = clamp(Math.round(base.hp), 0, stats.maxHp);
  base.mana = clamp(Math.round(base.mana), 0, stats.maxMana);
  return base;
}

// 推进基于时间的状态（每日体力衰减、房子夜间睡觉回体、法力自然恢复、猛兽来袭/超时判定）
export function tickSurvival(state, now) {
  const s = state.growth.survival;
  const stats = computeStats(s);
  const today = gardenDay(now);
  const night = isBeijingNight(now);
  const dtHours = Math.max(0, Math.min(72, (now - s.lastTickAt) / HOUR_MS));
  let changed = false;

  // 柳随风法力自然恢复
  if (dtHours >= 0.05 && s.mana < stats.maxMana) {
    const regen = Math.floor(dtHours * (14 + stats.towerManaRegen));
    if (regen > 0) {
      s.mana = Math.min(stats.maxMana, s.mana + regen);
      changed = true;
    }
  }

  // 有房子且在夜间（或处于睡眠模式）时：沙沙睡觉回体力，柳随风守夜休整回生命
  if (s.houseLevel > 0 && (night || s.sleeping)) {
    if (!s.activeTask && !s.sleeping && night) {
      s.sleeping = true;
      changed = true;
    }
    if (dtHours >= 0.08 && ((!s.activeTask && s.stamina < stats.maxStamina) || s.hp < stats.maxHp)) {
      const rate = stats.sleepRate || 12;
      const staminaGain = s.activeTask ? 0 : Math.floor(dtHours * rate);
      const hpGain = Math.floor(dtHours * Math.max(8, rate * 0.7));
      if (staminaGain > 0 || hpGain > 0) {
        s.stamina = Math.min(stats.maxStamina, s.stamina + staminaGain);
        s.hp = Math.min(stats.maxHp, s.hp + hpGain);
        changed = true;
      }
    }
    if (s.lastDay !== today) {
      // 有房子晚上睡觉，跨日免除每日自然体力扣除
      s.lastDay = today;
      changed = true;
    }
  } else {
    if (s.sleeping && !night) {
      s.sleeping = false;
      changed = true;
    }
    // 白天 / 无房子：按北京日期结算每日体力衰减（每天 -35，最多扣到 0）
    if (today > s.lastDay) {
      const prevMs = Date.parse(s.lastDay + 'T00:00:00Z');
      const curMs = Date.parse(today + 'T00:00:00Z');
      const days = clamp(Math.floor((curMs - prevMs) / DAY_MS), 1, 5);
      s.stamina = Math.max(0, s.stamina - days * 35);
      s.lastDay = today;
      changed = true;
    }
  }

  // 猛兽自动来袭判定
  if (!s.activeBeast && now >= s.nextBeastAt) {
    s.beastWave += 1;
    s.activeBeast = pickBeast(s.beastWave);
    s.beastArrivedAt = now;
    s.nextBeastAt = now + BEAST_INTERVAL_MS;
    s.battleLog.unshift(`第 ${s.beastWave} 波猛兽「${s.activeBeast.name}」闯进了后院！`);
    s.battleLog = s.battleLog.slice(0, 12);
    changed = true;
  }

  // 猛兽超时未击退：防御塔先齐射，仍未击倒则伤害护卫柳随风并叼走一只小动物，不伤沙沙体力
  if (s.activeBeast && s.beastArrivedAt && now - s.beastArrivedAt >= BEAST_WINDOW_MS) {
    const beast = s.activeBeast;
    const towerDmg = Math.round(stats.towerAtk * 2.2);
    if (towerDmg > 0) beast.hp -= towerDmg;
    if (beast.hp <= 0) {
      grantBeastLoot(state, beast, s.battleLog, '防御塔齐射自动击退');
      s.activeBeast = null;
      s.beastArrivedAt = 0;
    } else {
      const rawAtk = beast.atk * (1 - stats.towerSlow);
      const dmg = Math.max(5, Math.round(rawAtk - stats.def));
      s.hp = Math.max(0, s.hp - dmg);
      eatOnePet(s, beast, `${beast.name}无人阻拦，对护卫柳随风造成 ${dmg} 点伤害`);
      s.activeBeast = null;
      s.beastArrivedAt = 0;
    }
    if (s.nextBeastAt <= now) s.nextBeastAt = now + BEAST_INTERVAL_MS;
    changed = true;
  }

  if (changed || now - s.lastTickAt >= HOUR_MS * 0.25) s.lastTickAt = now;
  return changed;
}

function eatOnePet(s, beast, prefix) {
  const alive = allAlivePets(s);
  if (alive.length) {
    const victim = alive[Math.floor(Math.random() * alive.length)];
    s.eatenPets.push(victim);
    const names = { dog: '旺财', cat: '小猫', panda: '熊猫', capybara: '卡皮巴拉', otter: '水獭' };
    s.battleLog.unshift(`${prefix}，还叼走吃了院里的${names[victim] ?? victim}！`);
  } else {
    s.battleLog.unshift(`${prefix}！`);
  }
  s.battleLog = s.battleLog.slice(0, 12);
}

function grantShashaXp(survival, xp) {
  const gained = Math.min(xp, SHASHA_LEVEL_XP.at(-1) - survival.shashaXp);
  survival.shashaXp += gained;
  return gained;
}

function grantBeastLoot(state, beast, log, how, byLiu = false) {
  const s = state.growth.survival;
  state.coins = Math.min(TREASURE_COIN_LIMIT, state.coins + beast.rewardCoins);
  s.inventory['beast-pelt'] = Math.min(TREASURE_COIN_LIMIT, (s.inventory['beast-pelt'] ?? 0) + beast.pelt);
  s.inventory['beast-meat'] = Math.min(TREASURE_COIN_LIMIT, (s.inventory['beast-meat'] ?? 0) + beast.meat);
  state.growth.xp += 18;
  const xp = byLiu && !beast.practice ? grantShashaXp(s, BEAST_SHASHA_XP[beast.id] ?? 0) : 0;
  const xpText = xp ? `、沙沙经验 +${xp}` : '';
  log.unshift(`${how}「${beast.name}」：+${beast.rewardCoins} 沙币、皮毛×${beast.pelt}、兽肉×${beast.meat}${xpText}。`);
  s.battleLog = log.slice(0, 12);
  return xp;
}

function sourceOf(state, id) {
  if (has(SURVIVAL_ITEMS, id)) return state.growth.survival.inventory;
  if (has(MATERIALS, id)) return state.growth.materials;
  if (has(state.goods, id) || id === 'peach' || id === 'ninja-ramen' || id === 'latiao' || id === 'milk-tea') return state.goods;
  return state.items;
}

export function getCount(state, id) {
  return sourceOf(state, id)[id] ?? 0;
}

function addCount(state, id, n) {
  const bag = sourceOf(state, id);
  bag[id] = Math.min(TREASURE_COIN_LIMIT, (bag[id] ?? 0) + n);
}

function spendCost(state, cost) {
  for (const [id, need] of Object.entries(cost)) {
    if (getCount(state, id) < need) return `材料不足：缺少 ${SURVIVAL_ITEMS[id]?.name ?? MATERIALS[id] ?? id}。`;
  }
  for (const [id, need] of Object.entries(cost)) {
    const bag = sourceOf(state, id);
    bag[id] -= need;
    if (bag[id] <= 0) delete bag[id];
  }
  return null;
}

export function sellSurvivalMaterial(state, id) {
  const price = SURVIVAL_ITEMS[id]?.price ?? BASE_MATERIAL_PRICES[id];
  if (!Number.isSafeInteger(price)) return { error: '没有这种材料。' };
  const bag = has(SURVIVAL_ITEMS, id) ? state.growth.survival.inventory : state.growth.materials;
  if (!bag[id]) return { error: '这种材料已经卖完啦。' };
  if (state.coins + price > TREASURE_COIN_LIMIT) return { error: '沙币已经放不下了。' };
  bag[id] -= 1;
  if (bag[id] <= 0) delete bag[id];
  state.coins += price;
  return { soldFor: price };
}

function startWorkTask(survival, taskId, startedAt) {
  const task = TASK_BY_ID[taskId];
  const duration = workDuration(task, survival.skills[task.skill]);
  survival.activeTask = { taskId, skill: task.skill, startedAt, endsAt: startedAt + duration };
}

export function settleWork(state, now) {
  const s = state.growth.survival;
  let changed = false;
  // 按原计划时间继续排队，让离线期间完成的工作也能一次补齐。
  while (s.activeTask && s.activeTask.endsAt <= now) {
    const { taskId, endsAt } = s.activeTask;
    const task = TASK_BY_ID[taskId];
    const bonus = Math.floor((skillLevel(s.skills[task.skill]) - 1) / 3);
    for (const [id, min, max] of task.loot) {
      const count = randInt(min, max) + (id === 'wood' || id === 'stone' ? bonus : 0);
      if (!count) continue;
      const before = getCount(state, id);
      addCount(state, id, count);
      const gained = getCount(state, id) - before;
      if (gained > 0) s.workReport.gain[id] = (s.workReport.gain[id] ?? 0) + gained;
    }
    s.skills[task.skill] += task.xp;
    state.growth.xp += 6;
    s.workReport.xp += grantShashaXp(s, task.shashaXp);
    s.workReport.completed += 1;
    s.activeTask = null;
    const next = s.taskQueue.shift();
    if (next) startWorkTask(s, next, endsAt);
    changed = true;
  }
  return changed;
}

export function applySurvival(state, item, now) {
  const s = state.growth.survival;
  const stats = computeStats(s);
  const { op, id } = item ?? {};
  const fail = error => ({ error });
  const ok = (message, extra = {}) => ({ event: { message, ...extra } });

  if (op === 'start-work' || op === 'start-task') {
    const tasks = op === 'start-task' ? [id] : item.tasks;
    if (!Array.isArray(tasks) || !tasks.length || tasks.length > WORK_QUEUE_LIMIT
      || !tasks.every(taskId => has(TASK_BY_ID, taskId))) return fail('请安排有效的工作。');
    if (s.activeTask) return fail('沙沙正在忙，等这批工作完成后再出发吧。');
    const cost = tasks.reduce((sum, taskId) => sum + TASK_BY_ID[taskId].staminaCost, 0);
    if (s.stamina < cost) return fail(`体力不足（需要 ${cost}，当前 ${s.stamina}）。`);
    s.sleeping = false;
    s.stamina -= cost;
    s.taskQueue = tasks.slice(1);
    s.workReport = { completed: 0, xp: 0, gain: {} };
    startWorkTask(s, tasks[0], now);
    return ok(`沙沙出发了，共 ${tasks.length} 项工作，完成后自动入库。`);
  }

  // 旧页面点领取时，到期的工作已在读取存档时结算。
  if (op === 'claim-task') {
    if (s.workReport.completed) return ok('已完成的工作收获已自动入库。');
    return fail(s.activeTask ? '工作尚未结束，收获会自动入库。' : '当前没有工作可结算。');
  }

  if (op === 'cancel-task') {
    if (!s.activeTask) return fail('当前没有工作可取消。');
    if (id !== s.activeTask.taskId || (item.endsAt != null && item.endsAt !== s.activeTask.endsAt)) {
      return fail('工作进度已更新，请确认后再取消。');
    }
    const queuedCost = s.taskQueue.reduce((sum, taskId) => sum + TASK_BY_ID[taskId].staminaCost, 0);
    const refund = queuedCost + Math.floor(TASK_BY_ID[s.activeTask.taskId].staminaCost / 2);
    const before = s.stamina;
    s.stamina = Math.min(stats.maxStamina, s.stamina + refund);
    s.activeTask = null;
    s.taskQueue = [];
    return ok(`已取消剩余工作，退回 ${s.stamina - before} 点体力。`);
  }

  if (op === 'craft-item') {
    const recipe = CRAFT_BY_ID[id];
    if (!recipe) return fail('找不到这份合成配方。');
    if (recipe.station !== 'hand' && !s.stations.includes(recipe.station)) {
      return fail(`需要先制作并安置「${SURVIVAL_ITEMS[recipe.station].name}」才能合成。`);
    }
    const meta = SURVIVAL_ITEMS[id];
    const stackable = !meta.station && !meta.tower && !meta.furniture;
    const times = stackable && Number.isSafeInteger(item.count) ? clamp(item.count, 1, 50) : 1;
    const totalCost = Object.fromEntries(Object.entries(recipe.cost).map(([k, n]) => [k, n * times]));
    const err = spendCost(state, totalCost);
    if (err) return fail(err);
    const isFirst = !s.unlockedRecipes.includes(id);
    if (isFirst) {
      s.unlockedRecipes.push(id);
      state.growth.xp += 5;
    }
    const firstTag = isFirst ? ' ✨ 首次解锁配方（经验+5）！' : '';
    if (meta.station) {
      if (!s.stations.includes(id)) s.stations.push(id);
      s.skills.building += 18;
      state.growth.xp += 8;
      return ok(`已搭建工作站「${meta.name}」，解锁更多合成配方！${firstTag}`);
    }
    if (meta.tower) {
      if (!s.towers.includes(id)) s.towers.push(id);
      else addCount(state, id, 1);
      s.skills.building += 24;
      state.growth.xp += 12;
      return ok(`防御塔「${meta.name}」已立在院中！攻击 +${meta.towerAtk}、防御 +${meta.towerDef}。${firstTag}`);
    }
    if (meta.furniture) {
      addCount(state, id, recipe.count);
      if (!s.placedFurniture.includes(id)) s.placedFurniture.push(id);
      s.skills.building += 15;
      state.growth.xp += 6;
      return ok(`做好了「${meta.name}」，已摆进沙沙的小房子！${firstTag}`);
    }
    const made = recipe.count * times;
    addCount(state, id, made);
    s.skills.building += (meta.slot ? 14 : 6) * times;
    state.growth.xp += (meta.slot ? 6 : 2) * times;
    return ok(`合成成功：${meta.name} ×${made}。${firstTag}`);
  }

  if (op === 'equip-gear') {
    const meta = SURVIVAL_ITEMS[id];
    if (!meta || !meta.slot) return fail('这不是可穿戴装备。');
    if (s.equipped[meta.slot] === id) {
      s.equipped[meta.slot] = null;
      return ok(`已为柳随风卸下${meta.name}。`);
    }
    if (!getCount(state, id)) return fail('背包里还没有这件装备。');
    s.equipped[meta.slot] = id;
    return ok(`护卫柳随风已装备「${meta.name}」！`);
  }

  if (op === 'learn-spell') {
    if (!has(SPELLS, id)) return fail('没有这个魔法。');
    if (s.spells.includes(id)) return fail('柳随风已经学会这个魔法啦。');
    const err = spendCost(state, SPELLS[id].cost);
    if (err) return fail(err);
    s.spells.push(id);
    state.growth.xp += 10;
    return ok(`护卫柳随风学会了魔法「${SPELLS[id].name}」！`);
  }

  if (op === 'eat-food') {
    const meta = has(SURVIVAL_ITEMS, id) && SURVIVAL_ITEMS[id].category === 'food'
      ? SURVIVAL_ITEMS[id] : EDIBLE_EXTRAS[id];
    if (!meta) return fail('这个东西不能吃哦。');
    if (!getCount(state, id)) return fail('没有存货啦，先去合成、采集或买一份吧。');
    const bag = sourceOf(state, id);
    bag[id] -= 1;
    if (bag[id] <= 0) delete bag[id];
    const stAdd = (meta.stamina ?? 0) + (meta.stamina ? stats.foodBonus : 0);
    const hpAdd = meta.hp ?? 0;
    const mnAdd = meta.mana ?? 0;
    s.stamina = Math.min(stats.maxStamina, s.stamina + stAdd);
    s.hp = Math.min(stats.maxHp, s.hp + hpAdd);
    s.mana = Math.min(stats.maxMana, s.mana + mnAdd);
    const liuParts = [];
    if (hpAdd) liuParts.push(`生命+${hpAdd}`);
    if (mnAdd) liuParts.push(`法力+${mnAdd}`);
    if (stAdd && liuParts.length) return ok(`沙沙吃了一份（体力+${stAdd}），柳随风也补了${liuParts.join('、')}！`);
    if (stAdd) return ok(`沙沙美美吃了一份，体力+${stAdd}！`);
    return ok(`柳随风用了一份补给，${liuParts.join('、')}！`);
  }

  if (op === 'house-build') {
    const next = HOUSE_LEVELS[s.houseLevel];
    if (!next) return fail('沙沙的房子已经是最高级啦！');
    const err = spendCost(state, next.cost);
    if (err) return fail(err);
    s.houseLevel = next.level;
    s.skills.building += 35;
    state.growth.xp += 25;
    return ok(`${next.level === 1 ? '建造成功' : '升级成功'}！沙沙现在拥有「${next.name}」了！`);
  }

  if (op === 'house-furniture') {
    if (!s.houseLevel) return fail('先建造沙沙的小房子再布置家具吧。');
    if (!has(SURVIVAL_ITEMS, id) || !SURVIVAL_ITEMS[id].furniture) return fail('没有这件家具。');
    if (s.placedFurniture.includes(id)) {
      s.placedFurniture = s.placedFurniture.filter(k => k !== id);
      return ok(`已收起「${SURVIVAL_ITEMS[id].name}」。`);
    }
    if (!getCount(state, id)) return fail('先合成这件家具再摆放吧。');
    s.placedFurniture.push(id);
    return ok(`已将「${SURVIVAL_ITEMS[id].name}」摆进屋里！`);
  }

  if (op === 'house-outfit') {
    if (!s.houseLevel) return fail('先建造沙沙的小房子再换装吧。');
    const outfit = readRoomOutfit(item.outfit);
    if (!outfit && item.outfit !== null) return fail('这套搭配里有不认识的款式或颜色。');
    s.roomOutfit = outfit;
    return ok(outfit ? '已保存沙沙的室内搭配。' : '沙沙的室内穿搭将跟随院里的衣柜。');
  }

  if (op === 'house-decor') {
    if (!s.houseLevel) return fail('先建造沙沙的小房子再换装潢吧。');
    const isWall = has(ROOM_WALLS, id);
    const isFloor = has(ROOM_FLOORS, id);
    if (!isWall && !isFloor) return fail('没有这款墙纸或地板。');
    const spec = isWall ? ROOM_WALLS[id] : ROOM_FLOORS[id];
    const unlocked = isWall ? s.unlockedWalls : s.unlockedFloors;
    if (!unlocked.includes(id)) {
      if (state.coins < spec.price) return fail(`沙币不足，解锁「${spec.name}」需要 ${spec.price} 沙币。`);
      state.coins -= spec.price;
      unlocked.push(id);
      if (isWall) s.roomWall = id;
      else s.roomFloor = id;
      state.growth.xp += 4;
      return ok(`已解锁并换上${isWall ? '墙纸' : '地板'}「${spec.name}」（-${spec.price} 沙币）！`);
    }
    if (isWall) s.roomWall = id;
    else s.roomFloor = id;
    return ok(`已换上${isWall ? '墙纸' : '地板'}「${spec.name}」。`);
  }

  if (op === 'house-sleep') {
    if (!s.houseLevel) return fail('先建造一间房子，沙沙才能进屋睡觉哦。');
    if (s.activeTask) return fail('沙沙正在工作，完成或取消后才能睡觉。');
    s.sleeping = !s.sleeping;
    return ok(s.sleeping ? '沙沙钻进被窝睡着了，正在慢慢恢复体力…' : '沙沙伸了个懒腰醒来了！');
  }

  if (op === 'beast-spawn') {
    if (s.activeBeast) return fail('院子里已经有猛兽啦，快迎战吧！');
    s.beastWave += 1;
    s.activeBeast = { ...pickBeast(s.beastWave), practice: true };
    s.beastArrivedAt = now;
    s.nextBeastAt = now + BEAST_INTERVAL_MS;
    s.battleLog.unshift(`警报！第 ${s.beastWave} 波猛兽「${s.activeBeast.name}」闯进了后院！`);
    s.battleLog = s.battleLog.slice(0, 12);
    return ok(`第 ${s.beastWave} 波猛兽「${s.activeBeast.name}」来了！`);
  }

  if (op === 'beast-attack' || op === 'beast-cast') {
    if (!s.activeBeast) return fail('现在院子很安静，没有猛兽来袭。');
    const beast = s.activeBeast;
    let playerDmg = 0;
    let note = '';
    if (op === 'beast-cast') {
      if (!s.spells.includes(id)) return fail('柳随风还没学会这个魔法。');
      const sp = SPELLS[id];
      if (s.mana < sp.manaCost) return fail(`柳随风法力不足（需要 ${sp.manaCost}，当前 ${s.mana}）。`);
      s.mana -= sp.manaCost;
      if (id === 'heal') {
        s.hp = Math.min(stats.maxHp, s.hp + 45);
        s.stamina = Math.min(stats.maxStamina, s.stamina + 24);
        note = '柳随风唤起治愈微风：自身 +45 生命，沙沙 +24 体力';
      } else if (id === 'shield') {
        beast.shielded = true;
        note = '柳随风展开星光护盾（防御 +16 并反弹）';
      } else if (id === 'frost') {
        playerDmg = Math.round(20 + stats.atk * 0.9 + stats.magicBonus);
        beast.slowed = true;
        note = `柳随风施展冰霜新星，造成 ${playerDmg} 伤害并减速`;
      } else {
        playerDmg = Math.round(28 + stats.atk * 1.45 + stats.magicBonus);
        note = `柳随风施展火球术，造成 ${playerDmg} 伤害`;
      }
    } else {
      // 战斗由护卫柳随风全权承担，不消耗沙沙体力。
      playerDmg = Math.round(stats.atk + randInt(0, 6));
      note = `柳随风挥击造成 ${playerDmg} 伤害`;
    }
    const towerDmg = stats.towerAtk;
    const totalDmg = playerDmg + towerDmg;
    beast.hp -= totalDmg;
    if (towerDmg > 0) note += `，防御塔补射 ${towerDmg}`;
    if (beast.hp <= 0) {
      const xp = grantBeastLoot(state, beast, s.battleLog, '柳随风成功击退', true);
      s.activeBeast = null;
      s.beastArrivedAt = 0;
      return ok(`胜利！柳随风击退了「${beast.name}」，获得 ${beast.rewardCoins} 沙币、皮毛×${beast.pelt}、兽肉×${beast.meat}${xp ? `，沙沙经验 +${xp}` : ''}！`);
    }
    // 猛兽反击伤害护卫柳随风
    const slowFactor = Math.max(0.4, 1 - stats.towerSlow - (beast.slowed ? 0.35 : 0));
    const bonusDef = beast.shielded ? 16 : 0;
    const beastDmg = Math.max(2, Math.round(beast.atk * slowFactor - (stats.def + bonusDef)));
    if (beast.shielded) beast.hp -= 12;
    s.hp = Math.max(0, s.hp - beastDmg);
    s.battleLog.unshift(`${note}；${beast.name}反击柳随风，造成 ${beastDmg} 伤害。`);
    s.battleLog = s.battleLog.slice(0, 12);
    if (beast.hp <= 0) {
      const xp = grantBeastLoot(state, beast, s.battleLog, '柳随风护盾反杀', true);
      s.activeBeast = null;
      s.beastArrivedAt = 0;
      return ok(`柳随风护盾反弹击退了「${beast.name}」${xp ? `，沙沙经验 +${xp}` : ''}！`);
    }
    if (s.hp <= 0) {
      s.hp = 15;
      eatOnePet(s, beast, `护卫柳随风被「${beast.name}」击倒`);
      s.activeBeast = null;
      s.beastArrivedAt = 0;
      return ok(`柳随风护卫负伤暂退，小动物被「${beast.name}」叼走了！快给柳随风补点生命药水吧。`);
    }
    return ok(`${note}；${beast.name}反击柳随风 -${beastDmg} 生命（猛兽剩余 ${beast.hp}/${beast.maxHp}）。`);
  }

  if (op === 'revive-pet') {
    if (!PET_IDS.includes(id) || !s.eatenPets.includes(id)) return fail('这只伙伴正在院子里好好的呀。');
    if (state.coins < REVIVE_COST_COINS) return fail(`唤回伙伴需要 ${REVIVE_COST_COINS} 沙币。`);
    state.coins -= REVIVE_COST_COINS;
    s.eatenPets = s.eatenPets.filter(k => k !== id);
    const names = { dog: '旺财', cat: '小猫', panda: '熊猫', capybara: '卡皮巴拉', otter: '水獭' };
    return ok(`太好啦！${names[id] ?? id}顺着风铃声又回到小院啦！`);
  }

  return fail('不支持这项生存操作。');
}
