import {
  CATCH_COOLDOWN_MS, FISH_BY_ID, RARITY_META, TANK_CAPACITY, readFishing, rollFishCatch,
} from '../../tree/fishing-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

// 河边垂钓与鱼缸操作：op = catch / sell / sell-all / tank-in / tank-out。
// 鱼种、体长与图鉴奖励全部只在服务端决定，扣移入鱼缸保证不重复复制或误卖观赏鱼。
export function applyFishing(state, payload, now) {
  const { op, id } = payload ?? {};
  const fail = error => ({ error });
  if (!state.growth) return fail('后院数据还未就绪，请先同步。');
  const fishing = readFishing(state.growth.fishing);
  state.growth.fishing = fishing;
  const done = (message, extra) => ({ event: { message, ...(extra ? { fishing: extra } : {}) } });

  if (op === 'catch') {
    if (fishing.lastCatchAt && now - fishing.lastCatchAt < CATCH_COOLDOWN_MS) {
      return fail('浮标还没稳住呢，稍等一两秒再收竿吧。');
    }
    const { fish, len, season, period, weather } = rollFishCatch(now);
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
      { kind: 'catch', species: fish.id, len, first, record, firstBonus, season, period, weather },
    );
  }

  if (op === 'sell') {
    if (typeof id !== 'string' || !FISH_BY_ID.has(id)) return fail('没有这种鱼。');
    if (!(fishing.bag[id] > 0)) return fail('鱼桶里没有这种鱼可以出售。');
    const fish = FISH_BY_ID.get(id);
    if (state.coins + fish.price > TREASURE_COIN_LIMIT) return fail('沙币已经放不下了。');
    fishing.bag[id] -= 1;
    if (fishing.bag[id] === 0) delete fishing.bag[id];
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
    state.coins += totalCoins;
    return done(`卖出了鱼桶里的 ${totalCount} 条鱼，共得 ${totalCoins} 沙币！`, { kind: 'sell-all', count: totalCount, coins: totalCoins });
  }

  if (op === 'tank-in') {
    if (typeof id !== 'string' || !FISH_BY_ID.has(id)) return fail('没有这种鱼。');
    if (fishing.tank.length >= TANK_CAPACITY) return fail(`鱼缸已经住满 ${TANK_CAPACITY} 条鱼啦，先移回一条吧。`);
    if (!(fishing.bag[id] > 0)) return fail('鱼桶里没有这种鱼。');
    const fish = FISH_BY_ID.get(id);
    const rawLen = Number(payload?.len);
    const len = Number.isFinite(rawLen) && rawLen >= fish.lengthMin && rawLen <= (fishing.bestLen[id] ?? fish.lengthMax)
      ? Math.round(rawLen * 10) / 10
      : (fishing.bestLen[id] ?? Math.round((fish.lengthMin + fish.lengthMax) / 2 * 10) / 10);
    const entry = { id: `f-${fishing.nextFishId}`, species: id, len, at: now };
    fishing.nextFishId += 1;
    fishing.bag[id] -= 1;
    if (fishing.bag[id] === 0) delete fishing.bag[id];
    fishing.tank.push(entry);
    return done(`把 ${len} cm 的${fish.name}放进了玻璃鱼缸！`, { kind: 'tank-in', entry });
  }

  if (op === 'tank-out') {
    const index = fishing.tank.findIndex(entry => entry.id === id);
    if (index < 0) return fail('鱼缸里找不到这条鱼了。');
    const [removed] = fishing.tank.splice(index, 1);
    fishing.bag[removed.species] = (fishing.bag[removed.species] ?? 0) + 1;
    const fish = FISH_BY_ID.get(removed.species);
    return done(`把${fish?.name ?? '小鱼'}捞回了鱼桶。`, { kind: 'tank-out', id: removed.id });
  }

  return fail('没有这项垂钓操作。');
}
