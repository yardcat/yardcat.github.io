import { randomUUID } from 'node:crypto';
import {
  BAIT_BY_ID, BAIT_PACKS, CATCH_COOLDOWN_MS, FISH_BY_ID, RARITY_META, ROD_BY_ID, TANK_LEVELS,
  canFeed, readFishing, rollFishCatch, tankCapacity, tankLength,
} from '../../tree/fishing-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

// 断线、跑鱼或提前收竿不再发请求，未结算的竿随下次抛竿或收竿清理。
const CAST_LIFETIME = 10 * 60 * 1000;

// 扣减鱼桶库存时优先消耗普通鱼，数量不足时才同步移除已喂养个体，防止 bag 与 raised 失同步。
export function consumeBagFish(fishing, species, qty = 1) {
  if (!(fishing?.bag?.[species] >= qty)) return false;
  fishing.bag[species] -= qty;
  const raised = fishing.raised.filter(entry => entry.species === species);
  while (raised.length > fishing.bag[species]) {
    const victim = raised.pop();
    const index = fishing.raised.indexOf(victim);
    if (index >= 0) fishing.raised.splice(index, 1);
  }
  if (fishing.bag[species] === 0) delete fishing.bag[species];
  return true;
}

export function applyFishing(state, payload, now) {
  const { op, id } = payload ?? {};
  const fail = error => ({ error });
  if (!state.growth) return fail('后院数据还未就绪，请先同步。');
  const fishing = readFishing(state.growth.fishing);
  state.growth.fishing = fishing;
  const done = (message, extra) => ({ event: { message, ...(extra ? { fishing: extra } : {}) } });

  if (op === 'buy-bait' || op === 'equip-bait') {
    const bait = BAIT_BY_ID.get(id);
    if (!bait) return fail('没有这种鱼饵。');
    const stock = fishing.baits[id] ?? 0;
    if (op === 'buy-bait') {
      const qty = payload.qty;
      if (!BAIT_PACKS.includes(qty)) return fail('请选择有效的鱼饵份数。');
      const cost = bait.price * qty;
      if (state.coins < cost) return fail('沙币不够购买这些鱼饵。');
      if (!Number.isSafeInteger(stock + qty)) return fail('鱼饵已经放不下了。');
      state.coins -= cost;
      fishing.baits[id] = stock + qty;
      fishing.baitId = id;
      return done(`花费 ${cost} 沙币，已装上${bait.name}，剩余 ${stock + qty} 份。`, { kind: op, id, qty, cost });
    }
    if (!stock) return fail('这种鱼饵已经用完，请先购买。');
    fishing.baitId = id;
    return done(`已换用${bait.name}。`, { kind: op, id });
  }

  if (op === 'buy-rod' || op === 'equip-rod') {
    const rod = ROD_BY_ID.get(id);
    if (!rod) return fail('没有这种鱼竿。');
    const owned = fishing.rods.includes(id);
    if (op === 'buy-rod') {
      if (owned) return fail('已经拥有这根鱼竿了。');
      if (state.coins < rod.price) return fail('沙币不够购买这根鱼竿。');
      state.coins -= rod.price;
      fishing.rods.push(id);
    } else if (!owned) {
      return fail('请先购买这根鱼竿。');
    }
    fishing.rodId = id;
    return done(`已换用${rod.name}。`, { kind: op, id });
  }

  if (op === 'cast' || op === 'catch') {
    // 共用宝箱可以同时有多台设备在钓。只有本次抛竿的响应包含收竿编号。
    const active = Array.isArray(state.fishingCasts)
      ? state.fishingCasts.filter(cast => cast?.at > now - CAST_LIFETIME) : [];
    if (op === 'cast') {
      const { baitId, rodId } = fishing;
      if (payload.baitId !== baitId || payload.rodId !== rodId) return fail('钓具已更换，请看一下当前的鱼饵和鱼竿。');
      if (!fishing.baits[baitId]) return fail('鱼饵用完啦，请先到钓具铺补充。');
      const castId = randomUUID();
      if (--fishing.baits[baitId] === 0) delete fishing.baits[baitId];
      state.fishingCasts = [...active, { castId, at: now, baitId, rodId }];
      return done('', { kind: op, castId, baitId, rodId });
    }

    const cast = active.find(entry => typeof payload.castId === 'string' && entry.castId === payload.castId);
    if (!cast) return fail('没有可结算的鱼竿，请先装饵抛竿。');
    // 计时从各自的抛竿开始，避免共用库存的玩家同时上鱼时互相挡住。
    if (now - cast.at < CATCH_COOLDOWN_MS) return fail('浮标还没稳住呢，稍等一两秒再收竿吧。');
    state.fishingCasts = active.filter(entry => entry !== cast);
    const { fish, len, season, period, weather } = rollFishCatch(cast.at, Math.random, BAIT_BY_ID.get(cast.baitId));
    const first = !fishing.caught[fish.id];
    const previousBest = fishing.bestLen[fish.id] ?? 0;
    const record = !first && len > previousBest;
    const firstBonus = first ? RARITY_META[fish.rarity].firstBonus : 0;

    fishing.total += 1;
    fishing.caught[fish.id] = (fishing.caught[fish.id] ?? 0) + 1;
    fishing.bestLen[fish.id] = Math.max(previousBest, len);
    fishing.bag[fish.id] = (fishing.bag[fish.id] ?? 0) + 1;
    fishing.lastCatchAt = now;
    if (firstBonus > 0) state.coins = Math.min(TREASURE_COIN_LIMIT, state.coins + firstBonus);

    const tags = [];
    if (first) tags.push(`首次发现！图鉴奖励 +${firstBonus} 沙币`);
    else if (record) tags.push('打破最大体长纪录！');
    return done(
      `钓到了一条 ${len} cm 的${fish.name}${tags.length ? `（${tags.join(' · ')}）` : ''}！`,
      { kind: 'catch', species: fish.id, len, first, record, firstBonus, season, period, weather,
        baitId: cast.baitId, rodId: cast.rodId },
    );
  }

  if (op === 'tank-upgrade') {
    const next = TANK_LEVELS[fishing.tankLevel];
    if (!next) return fail('鱼缸已经升到最高级了。');
    // 版本冲突时宝箱会自动重试，不能把另一台设备刚买过的一级再升一次。
    if (payload.level !== fishing.tankLevel + 1) return fail('鱼缸等级已变化，请重新查看升级费用。');
    if (state.coins < next.price) return fail('沙币不够升级鱼缸。');
    state.coins -= next.price;
    fishing.tankLevel++;
    return done(`鱼缸升到 ${fishing.tankLevel} 级，可以养 ${next.capacity} 条鱼了。`,
      { kind: op, level: fishing.tankLevel, capacity: next.capacity, cost: next.price });
  }

  if (op === 'tank-feed') {
    if (!fishing.tank.length) return fail('先放几条鱼进缸吧。');
    const hungry = fishing.tank.filter(entry => canFeed(entry, now));
    if (!hungry.length) return fail('鱼儿们都吃饱了。');
    for (const entry of hungry) {
      entry.meals = (entry.meals ?? 0) + 1;
      entry.fedAt = now;
    }
    return done(`${hungry.length} 条鱼吃到了鱼食，正在慢慢长大。`, { kind: op, count: hungry.length });
  }

  if (op === 'sell') {
    if (typeof id !== 'string' || !FISH_BY_ID.has(id)) return fail('没有这种鱼。');
    if (!(fishing.bag[id] > 0)) return fail('鱼桶里没有这种鱼可以出售。');
    const fish = FISH_BY_ID.get(id);
    if (state.coins + fish.price > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    consumeBagFish(fishing, id, 1);
    state.coins += fish.price;
    return done(`卖出了一条${fish.name}，获得 ${fish.price} 沙币。`, { kind: 'sell', species: id, price: fish.price });
  }

  if (op === 'sell-all') {
    let totalCoins = 0;
    let totalCount = 0;
    for (const [species, qty] of Object.entries(fishing.bag)) {
      const fish = FISH_BY_ID.get(species);
      if (!fish || qty <= 0) continue;
      totalCoins += fish.price * qty;
      totalCount += qty;
    }
    if (!totalCount) return fail('鱼桶是空的，鱼缸里的鱼不会被卖掉。');
    if (state.coins + totalCoins > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    fishing.bag = {};
    fishing.raised = [];
    state.coins += totalCoins;
    return done(`卖出了鱼桶里的 ${totalCount} 条鱼，共得 ${totalCoins} 沙币！`, { kind: 'sell-all', count: totalCount, coins: totalCoins });
  }

  if (op === 'tank-in') {
    if (typeof id !== 'string' || !FISH_BY_ID.has(id)) return fail('没有这种鱼。');
    const capacity = tankCapacity(fishing);
    if (fishing.tank.length >= capacity) return fail(`鱼缸已经住满 ${capacity} 条鱼啦。`);
    if (!(fishing.bag[id] > 0)) return fail('鱼桶里没有这种鱼。');
    const fish = FISH_BY_ID.get(id);
    const rawLen = Number(payload?.len);
    const len = Number.isFinite(rawLen) && rawLen >= fish.lengthMin && rawLen <= (fishing.bestLen[id] ?? fish.lengthMax)
      ? Math.round(rawLen * 10) / 10
      : (fishing.bestLen[id] ?? Math.round((fish.lengthMin + fish.lengthMax) / 2 * 10) / 10);
    const raised = fishing.raised.filter(entry => entry.species === id);
    // 钓获卡指定刚钓到的鱼；从鱼桶入缸时，优先恢复养过的鱼及其消化进度。
    const restore = raised.length && (!Number.isFinite(rawLen) || raised.length === fishing.bag[id]);
    const entry = restore ? fishing.raised.splice(fishing.raised.indexOf(raised[0]), 1)[0]
      : { id: `f-${fishing.nextFishId++}`, species: id, len, at: now };
    entry.at = now;
    fishing.bag[id] -= 1;
    if (fishing.bag[id] === 0) delete fishing.bag[id];
    fishing.tank.push(entry);
    return done(`把 ${tankLength(entry, now).toFixed(1)} cm 的${fish.name}放进了玻璃鱼缸！`, { kind: 'tank-in', entry });
  }

  if (op === 'tank-out') {
    const index = fishing.tank.findIndex(entry => entry.id === id);
    if (index < 0) return fail('鱼缸里找不到这条鱼了。');
    const [removed] = fishing.tank.splice(index, 1);
    fishing.bag[removed.species] = (fishing.bag[removed.species] ?? 0) + 1;
    if (removed.meals) fishing.raised.unshift(removed);
    const fish = FISH_BY_ID.get(removed.species);
    return done(`把${fish?.name ?? '小鱼'}捞回了鱼桶。`, { kind: 'tank-out', id: removed.id });
  }

  return fail('没有这项垂钓操作。');
}
