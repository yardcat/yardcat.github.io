import {
  FISH_BY_ID, MAX_BUY_ONCE, MAX_NETS, NET_PRICE, NET_TIER_BY_ID,
  readTreeFish, rollTreeFishCast,
} from '../../tree_fish/rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const UUID_RE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const RECENT_LIMIT = 16;

function validRequestId(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function publicTreeFish(saved) {
  return readTreeFish(saved);
}

export function recentTreeFishResult(state, payload) {
  if (!validRequestId(payload?.requestId)) return null;
  const list = state?.treeFishRecent;
  if (!Array.isArray(list)) return null;
  const hit = list.find(entry => entry?.requestId === payload.requestId);
  return hit ? hit.result : null;
}

export function applyTreeFish(state, payload) {
  const fail = (error, extra) => ({ error, ...extra });
  if (!payload || typeof payload !== 'object' || typeof payload.op !== 'string') {
    return fail('缺少捕鱼操作。');
  }
  const { op, requestId } = payload;
  if (requestId !== undefined && !validRequestId(requestId)) {
    return fail('无效的请求编号。');
  }

  // 深拷贝一份再改动，避免版本冲突放弃保存时污染内存缓存。
  const tf = readTreeFish(state.treeFish);
  const recent = Array.isArray(state.treeFishRecent) ? state.treeFishRecent.slice(0, RECENT_LIMIT - 1) : [];
  const finish = result => {
    state.treeFish = tf;
    if (validRequestId(requestId)) {
      state.treeFishRecent = [{ requestId, result }, ...recent];
    }
    return { result };
  };

  if (op === 'buy-nets') {
    const qty = payload.qty;
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > MAX_BUY_ONCE) {
      return fail('请选择有效的购买渔网数量。');
    }
    const cost = qty * NET_PRICE;
    if (state.coins < cost) {
      return fail(`沙币不足，购买 ${qty} 张渔网需要 ${cost} 沙币。`, { code: 'insufficient' });
    }
    if (tf.nets + qty > MAX_NETS) {
      return fail('渔网储备已经达到上限啦。');
    }
    state.coins -= cost;
    tf.nets += qty;
    return finish({
      kind: 'buy-nets', qty, cost,
      message: `花费 ${cost} 沙币，购入 ${qty} 张渔网。`,
    });
  }

  if (op === 'refund-nets') {
    const qty = payload.qty === 'all' ? tf.nets : payload.qty;
    if (!Number.isSafeInteger(qty) || qty < 1) {
      return fail('目前没有可退回的闲置渔网。');
    }
    if (qty > tf.nets) {
      return fail('渔网数量已变动，请刷新后再试。');
    }
    const coinsBack = qty * NET_PRICE;
    if (state.coins + coinsBack > TREASURE_COIN_LIMIT) {
      return fail('沙币已经放不下了。');
    }
    tf.nets -= qty;
    state.coins += coinsBack;
    return finish({
      kind: 'refund-nets', qty, coins: coinsBack,
      message: `已退回 ${qty} 张闲置渔网，返还 ${coinsBack} 沙币。`,
    });
  }

  if (op === 'cast') {
    const tier = NET_TIER_BY_ID.get(payload.tier);
    if (!tier) return fail('没有这种规格的渔网。');
    const targets = payload.targets;
    if (!Array.isArray(targets) || targets.length > tier.maxTargets || targets.some(id => !FISH_BY_ID.has(id))) {
      return fail('撒网目标有误，请重新撒网。');
    }
    if (tf.nets < tier.cost) {
      return fail(`当前渔网不足 ${tier.cost} 张，请先用沙币购买渔网。`, { code: 'no_nets' });
    }
    if (state.coins >= TREASURE_COIN_LIMIT) {
      return fail('沙币已经放不下了。');
    }

    tf.nets -= tier.cost;
    tf.tier = tier.id;
    tf.shots += 1;
    tf.spentNets += tier.cost;

    const { hits, totalReward } = rollTreeFishCast(tier, targets);
    const awarded = Math.min(totalReward, TREASURE_COIN_LIMIT - state.coins);
    state.coins += awarded;
    tf.caughtTotal += hits.length;
    tf.earnedCoins = Math.min(TREASURE_COIN_LIMIT, tf.earnedCoins + awarded);
    if (awarded > tf.bestWin) tf.bestWin = awarded;
    for (const hit of hits) {
      tf.caught[hit.id] = (tf.caught[hit.id] ?? 0) + 1;
    }

    return finish({
      kind: 'cast', tier: tier.id, cost: tier.cost,
      hits, totalReward: awarded,
    });
  }

  return fail('没有这项捕鱼操作。');
}
