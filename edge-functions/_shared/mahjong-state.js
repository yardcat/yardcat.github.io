import {
  TICKET_ITEM_ID, ENTRY_FEE, MAX_JOKERS, BLINDS, calculateReward,
} from '../../tree/mahjong-rules.mjs';
import {
  shuffle, dealOpening, createRun, publicRun, moveRun,
} from '../../tree/mahjong-engine.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

export { dealOpening };

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const TOP_SCORES_LIMIT = 3;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'restart', 'draw', 'discard', 'play', 'buy-joker', 'sell-joker', 'buy-planet', 'buy-tarot', 'reroll', 'next-round', 'settle'];
const SETTLE_REASONS = new Set(['cleared', 'failed', 'left']);
const validId = value => typeof value === 'string' && UUID.test(value);

function normalizeTopScores(entries = []) {
  const byId = new Map();
  for (const entry of entries) {
    if (!entry || !Number.isSafeInteger(entry.points) || entry.points <= 0) continue;
    const key = entry.id ?? `${entry.points}:${entry.cleared ?? 0}:${entry.settledAt ?? 0}`;
    if (!byId.has(key)) {
      byId.set(key, {
        id: entry.id,
        points: entry.points,
        cleared: Number.isSafeInteger(entry.cleared) ? entry.cleared : 0,
        settledAt: Number.isSafeInteger(entry.settledAt) ? entry.settledAt : 0,
      });
    }
  }
  return [...byId.values()]
    .sort((a, b) => b.points - a.points || b.cleared - a.cleared || a.settledAt - b.settledAt)
    .slice(0, TOP_SCORES_LIMIT);
}

function recordTopScore(ledger, entry) {
  if (!entry || !Number.isSafeInteger(entry.points) || entry.points <= 0) return;
  ledger.topScores = normalizeTopScores([...(ledger.topScores ?? []), entry]);
}

function view(ledger, coins, tickets, token, runId) {
  const { active, receipts } = ledger;
  const topScores = (ledger.topScores ?? []).map(({ points, cleared, settledAt }) => ({ points, cleared, settledAt }));
  const extra = topScores.length ? { topScores } : {};
  if (active?.token === token && (!runId || active.id === runId)) {
    return { coins, tickets, table: 'playing', game: publicRun(active), ...extra };
  }
  const receipt = token && receipts.find(entry => entry.token === token && (!runId || entry.id === runId));
  const table = active ? 'busy' : 'open';
  return { coins, tickets, table, ...(receipt && { receipt: receipt.summary }), ...extra };
}

function isValidRun(run) {
  return Boolean(run && typeof run.gold === 'number' && typeof run.phase === 'string'
    && Array.isArray(run.jokers) && Array.isArray(run.hand)
    && run.hand.every(entry => entry && typeof entry === 'object' && typeof entry.id === 'number'));
}

function finish(ledger, coins, now, reason) {
  const { token, id, points = 0, cleared = 0, lastPlay = null, jokers } = ledger.active;
  const payout = Math.min(calculateReward(points, cleared), TREASURE_COIN_LIMIT - coins);
  const summary = {
    id, points, cleared, totalRounds: BLINDS.length, jokersCount: Array.isArray(jokers) ? jokers.length : 0,
    entryFee: ENTRY_FEE, payout, net: payout - ENTRY_FEE, reason, lastPlay,
  };
  ledger.active = null;
  ledger.receipts = [{ id, token, settledAt: now, summary }, ...ledger.receipts];
  recordTopScore(ledger, { id, points, cleared, settledAt: now });
  return coins + payout;
}

export function operateMahjong(store, input, {
  now = Date.now(),
  opening = (enhancements = {}) => dealOpening(shuffle, enhancements),
  shuffleItems = shuffle,
} = {}) {
  const { action, token, operationId, runId, version, walletRevision, local } = input ?? {};
  const localSettle = action === 'settle' && local === true;
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (action !== 'status' && action !== 'start' && action !== 'restart' && !localSettle
        && (!validId(runId) || !Number.isSafeInteger(version) || version < 0))) {
    return { status: 400, body: { error: '牌桌操作无效，请重新使用花开半夏入场券。' } };
  }
  return store.transact(row => {
    const saved = row?.state.mahjong;
    const receipts = (saved?.receipts ?? []).filter(entry => now - entry.settledAt < RECEIPT_RETENTION);
    const seedScores = saved?.topScores ?? receipts.map(entry => ({
      id: entry.id,
      points: entry.summary?.points ?? 0,
      cleared: entry.summary?.cleared ?? 0,
      settledAt: entry.settledAt ?? 0,
    }));
    const ledger = {
      active: saved?.active ?? null,
      lastStart: saved?.lastStart ?? null,
      receipts,
      topScores: normalizeTopScores(seedScores),
    };
    let coins = row?.state.coins ?? 0;
    const goods = { ...(row?.state.goods ?? {}) };
    let changed = false;
    if (ledger.active && (now - ledger.active.updatedAt >= DAY || !isValidRun(ledger.active))) {
      coins = finish(ledger, coins, now, 'expired');
      changed = true;
    }
    const respond = (status, error, requestedRunId = runId) => {
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      const body = view(ledger, coins, tickets, token, requestedRunId);
      body.walletRevision = (row?.revision ?? 0) + Number(changed);
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: row.revision + 1, state: { ...row.state, coins, goods, mahjong: ledger } } : undefined,
      };
    };
    if (action === 'status') return respond(200);
    if (action === 'restart') {
      if (!ledger.active) return respond(200);
      ledger.active = null;
      changed = true;
      return respond(200);
    }
    if (action === 'start') {
      if (local === true && ledger.lastStart === operationId) return respond(200);
      if (ledger.receipts.some(entry => entry.id === operationId && entry.token === token)) return respond(200, null, operationId);
      if (ledger.active) {
        if (ledger.active.id === operationId && ledger.active.token === token) return respond(200);
        return respond(409, '牌桌已有一把进行中，本次未消耗入场券。');
      }
      if (row && walletRevision !== row.revision) return respond(409, '宝箱状态已更新，请重试。');
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      if (tickets < 1) return respond(409, '还没有花开半夏入场券，先去小卖部买一张吧。');
      if (tickets === 1) delete goods[TICKET_ITEM_ID];
      else goods[TICKET_ITEM_ID] = tickets - 1;
      if (local === true) {
        ledger.lastStart = operationId;
      } else {
        ledger.active = createRun(operationId, { now, opening });
        ledger.active.token = token;
      }
      changed = true;
      return respond(200);
    }
    if (localSettle) {
      if (ledger.receipts.some(entry => entry.id === operationId && entry.token === token)) {
        return respond(200, null, operationId);
      }
      const { points = 0, cleared = 0, jokersCount = 0, reason = 'left' } = input;
      if (!Number.isSafeInteger(points) || points < 0
          || !Number.isSafeInteger(cleared) || cleared < 0 || cleared > BLINDS.length
          || !Number.isSafeInteger(jokersCount) || jokersCount < 0 || jokersCount > MAX_JOKERS
          || !SETTLE_REASONS.has(reason)) {
        return respond(400, '结算积分参数无效。');
      }
      const payout = Math.min(calculateReward(points, cleared), TREASURE_COIN_LIMIT - coins);
      const summary = {
        id: operationId, points, cleared, totalRounds: BLINDS.length, jokersCount,
        entryFee: ENTRY_FEE, payout, net: payout - ENTRY_FEE, reason, lastPlay: null,
      };
      ledger.receipts = [{ id: operationId, token, settledAt: now, summary }, ...ledger.receipts];
      recordTopScore(ledger, { id: operationId, points, cleared, settledAt: now });
      coins += payout;
      changed = true;
      return respond(200, null, operationId);
    }
    if (ledger.receipts.some(entry => entry.id === runId && entry.token === token)) return respond(200);
    const active = ledger.active;
    if (!active || active.id !== runId || active.token !== token) return respond(409, '这把牌已结束，或由另一位访客在玩。');
    if (active.lastOperation === operationId) return respond(200);
    if (active.version !== version) return respond(409, '牌桌已更新，请按最新状态继续。');
    const next = { ...active };
    const { error, reason } = moveRun(next, input, { opening, shuffleItems });
    if (error) return respond(409, error);
    next.lastOperation = operationId;
    next.version += 1;
    next.updatedAt = now;
    ledger.active = next;
    if (reason) coins = finish(ledger, coins, now, reason);
    changed = true;
    return respond(200);
  });
}
