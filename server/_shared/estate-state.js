import { ESTATE_COPY, TREASURE_COPY } from '../../tree/garden-copy.mjs';
import {
  DECOR_BY_ID, UPGRADES, WHEEL_COST, WHEEL_REFRESH_COST, WHEEL_SIZE,
  merchantOffers, merchantSlot, readEstate, upgradeCost, upgradeSpeed, wheelPrizes, wheelSlot,
} from '../../tree/estate-rules.mjs';

const has = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
const treasureName = id => TREASURE_COPY[id]?.name ?? id;

// 小院营造：op = upgrade / decor / wheel / wheel-refresh / merchant。
// 所有扣费与入库都在这一次乐观锁写入里完成，前端只负责展示结果。
export function applyEstate(state, payload, now) {
  const { op, id } = payload ?? {};
  const fail = error => ({ error });
  if (!state.growth) return fail('后院数据还未就绪，请先同步。');
  const estate = readEstate(state.growth.estate);
  state.growth.estate = estate;
  const done = (message, extra) => ({ event: { message, ...(extra ? { estate: extra } : {}) } });

  if (op === 'upgrade') {
    if (!has(UPGRADES, id)) return fail('小院里没有这项设施。');
    const spec = UPGRADES[id];
    const name = ESTATE_COPY.upgrades[id].name;
    const level = estate.upgrades[id];
    if (level >= spec.maxLevel) return fail(`${name}已经升到最高级啦。`);
    const cost = upgradeCost(id, level);
    if (state.coins < cost) return fail(`沙币不够升级${name}（需要 ${cost} 沙币）。`);
    state.coins -= cost;
    estate.upgrades[id] = level + 1;
    const total = Math.round(upgradeSpeed(level + 1) * 100);
    return done(`${name}升到 ${level + 1} 级，${ESTATE_COPY.upgrades[id].effect}缩短 ${total}%！`);
  }

  if (op === 'decor') {
    const item = typeof id === 'string' ? DECOR_BY_ID.get(id) : null;
    if (!item) return fail('小院里没有这件装饰。');
    const name = ESTATE_COPY.decor[id]?.name ?? id;
    if (estate.decor[id]) return fail(`小院里已经摆着${name}啦。`);
    if (state.coins < item.price) return fail(`沙币不够买${name}（需要 ${item.price} 沙币）。`);
    state.coins -= item.price;
    estate.decor[id] = 1;
    return done(`${name}已经摆进小院啦。`);
  }

  if (op === 'wheel-refresh') {
    const slot = wheelSlot(now);
    if (estate.wheel.slot !== slot) estate.wheel = { slot, refresh: 0, spins: 0 };
    if (state.coins < WHEEL_REFRESH_COST) return fail(`沙币不够刷新转盘（需要 ${WHEEL_REFRESH_COST} 沙币）。`);
    state.coins -= WHEEL_REFRESH_COST;
    estate.wheel.refresh += 1;
    return done('转盘上的宝物换了一批，看看有没有喜欢的。');
  }

  if (op === 'wheel') {
    const slot = wheelSlot(now);
    if (estate.wheel.slot !== slot) estate.wheel = { slot, refresh: 0, spins: 0 };
    if (state.coins < WHEEL_COST) return fail(`沙币不够转一次转盘（需要 ${WHEEL_COST} 沙币）。`);
    const prizes = wheelPrizes(slot, estate.wheel.refresh);
    if (prizes.length !== WHEEL_SIZE) return fail('转盘暂时转不起来，请稍后再试。');
    // 抽中哪一格只在服务端决定，再随结果告诉前端停在哪里。
    const index = Math.floor(Math.random() * prizes.length);
    const won = prizes[index];
    state.coins -= WHEEL_COST;
    state.items[won] = (state.items[won] ?? 0) + 1;
    estate.wheel.spins += 1;
    return done(`转盘停在了${treasureName(won)}，已经放进宝箱！`, { kind: 'wheel', index, id: won, prizes });
  }

  if (op === 'merchant') {
    const slot = merchantSlot(now);
    if (estate.merchant.slot !== slot) estate.merchant = { slot, bought: [] };
    const offer = merchantOffers(slot).find(entry => entry.id === id);
    if (!offer) return fail('商人这轮没有带这件宝物。');
    if (estate.merchant.bought.includes(id)) return fail('这件宝物这轮已经买过啦。');
    if (state.coins < offer.price) return fail(`沙币不够买${treasureName(id)}（需要 ${offer.price} 沙币）。`);
    state.coins -= offer.price;
    state.items[id] = (state.items[id] ?? 0) + 1;
    estate.merchant.bought.push(id);
    return done(`从神秘商人随柳风那里买下了${treasureName(id)}，已经放进宝箱！`, { kind: 'merchant', id });
  }

  return fail('小院没有这项操作。');
}
