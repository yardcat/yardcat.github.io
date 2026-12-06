import {
  ENTRY_FEE, DRAW_FEE, DRAW_LIMIT, STARTING_HAND, HAND_LIMIT, PLAYS_PER_ROUND, DISCARDS_PER_ROUND,
  TARGETS, PERKS, evaluateMeld, calculateReward, tileKind,
} from '../../tree/mahjong-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'draw', 'discard', 'play', 'choose', 'settle'];
const validId = value => typeof value === 'string' && UUID.test(value);

function shuffle(items) {
  const order = [...items];
  const entropy = crypto.getRandomValues(new Uint32Array(order.length));
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(entropy[i] / 4294967296 * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function tile(id, paid = false) {
  return { id, kind: tileKind(id), paid };
}

export function dealOpening(shuffleDeck = shuffle) {
  const tiles = Array.from({ length: 108 }, (_, id) => id);
  for (;;) {
    const deck = shuffleDeck(tiles);
    const hand = deck.slice(0, STARTING_HAND).map(id => tile(id));
    const kinds = new Set(hand.map(entry => entry.kind));
    const pair = kinds.size < hand.length;
    const sequence = [...kinds].some(kind => kind % 9 <= 6 && kinds.has(kind + 1) && kinds.has(kind + 2));
    if (pair || sequence) return { hand, deck: deck.slice(STARTING_HAND) };
  }
}

function publicRun(run) {
  const remaining = Array(27).fill(0);
  for (const id of run.deck) remaining[tileKind(id)] += 1;
  const { id, version, hand, round, points, cleared, roundPoints, plays, discards, draws, lastFamily, perks, offers, lastPlay, updatedAt } = run;
  return { id, version, hand, round, points, cleared, roundPoints, plays, discards, draws, lastFamily, perks, offers, lastPlay,
    expiresAt: updatedAt + DAY, remaining };
}

function view(ledger, coins, token, runId) {
  const { active, receipts } = ledger;
  if (active?.token === token && (!runId || active.id === runId)) return { coins, table: 'playing', game: publicRun(active) };
  const receipt = token && receipts.find(entry => entry.token === token && (!runId || entry.id === runId));
  const table = active ? 'busy' : 'open';
  return { coins, table, ...(receipt && { receipt: receipt.summary }) };
}

function finish(ledger, coins, now, reason) {
  const { token, id, points, cleared, draws, lastPlay } = ledger.active;
  const payout = Math.min(calculateReward(points, cleared), TREASURE_COIN_LIMIT - coins);
  const summary = { id, points, cleared, draws, entryFee: ENTRY_FEE, drawCost: draws * DRAW_FEE,
    payout, net: payout - ENTRY_FEE - draws * DRAW_FEE, reason, lastPlay };
  ledger.active = null;
  ledger.receipts = [{ id, token, settledAt: now, summary }, ...ledger.receipts];
  return coins + payout;
}

function selectTiles(hand, ids, min, max) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null;
  const selected = hand.filter(entry => ids.includes(entry.id));
  return selected.length === ids.length ? selected : null;
}

function play(run, ids, shuffleOffers) {
  const selected = selectTiles(run.hand, ids, 2, 5);
  const meld = selected && evaluateMeld(selected, run.perks, run.lastFamily);
  if (!meld) return { error: '请选择能组成牌型的 2–5 张手牌。' };
  run.hand = run.hand.filter(entry => !ids.includes(entry.id));
  run.points += meld.score;
  run.roundPoints += meld.score;
  run.plays -= 1;
  run.lastFamily = meld.family;
  run.lastPlay = meld;
  if (run.roundPoints >= TARGETS[run.round]) {
    run.cleared += 1;
    if (run.cleared === TARGETS.length) return { reason: 'cleared' };
    run.offers = shuffleOffers(Object.keys(PERKS).filter(id => !run.perks.includes(id))).slice(0, 3);
  } else if (!run.plays) return { reason: 'failed' };
  return {};
}

function move(run, input, coins, shuffleOffers) {
  const { action, ids, perk } = input;
  if (action === 'settle') return { reason: 'left' };
  if (run.offers.length) {
    if (action !== 'choose' || !run.offers.includes(perk)) return { error: '请先选择一项当前提供的强化。' };
    run.perks = [...run.perks, perk];
    run.round += 1;
    run.roundPoints = 0;
    run.plays = PLAYS_PER_ROUND;
    run.discards = DISCARDS_PER_ROUND;
    run.lastFamily = null;
    run.lastPlay = null;
    run.offers = [];
    return {};
  }
  if (action === 'draw') {
    if (run.hand.length >= HAND_LIMIT) return { error: '手牌已满，先出牌或弃牌。' };
    if (run.draws >= DRAW_LIMIT || !run.deck.length) return { error: '本把已经摸满 24 张。' };
    if (coins < DRAW_FEE) return { error: '再摸一张需要 1 沙币。' };
    run.hand = [...run.hand, tile(run.deck[0], true)];
    run.deck = run.deck.slice(1);
    run.draws += 1;
    return { cost: DRAW_FEE };
  }
  if (action === 'discard') {
    if (!run.discards) return { error: '本关的弃牌机会已经用完。' };
    if (!selectTiles(run.hand, ids, 1, 3)) return { error: '每次请选择 1–3 张手牌弃掉。' };
    run.hand = run.hand.filter(entry => !ids.includes(entry.id));
    run.discards -= 1;
    return {};
  }
  if (action === 'play') return play(run, ids, shuffleOffers);
  return { error: '当前没有可选的强化。' };
}

export function operateMahjong(store, input, { now = Date.now(), opening = dealOpening, shuffleOffers = shuffle } = {}) {
  const { action, token, operationId, runId, version, walletRevision } = input ?? {};
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (action !== 'status' && action !== 'start' && (!validId(runId) || !Number.isSafeInteger(version) || version < 0))) {
    return { status: 400, body: { error: '牌桌操作无效，请重新打开麻将馆。' } };
  }
  return store.transact(row => {
    const saved = row?.state.mahjong;
    const ledger = { active: saved?.active ?? null, receipts: (saved?.receipts ?? []).filter(entry => now - entry.settledAt < RECEIPT_RETENTION) };
    let coins = row?.state.coins ?? 0;
    let changed = false;
    if (ledger.active && now - ledger.active.updatedAt >= DAY) {
      coins = finish(ledger, coins, now, 'expired');
      changed = true;
    }
    const respond = (status, error, requestedRunId = runId) => {
      const body = view(ledger, coins, token, requestedRunId);
      body.walletRevision = (row?.revision ?? 0) + Number(changed);
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: row.revision + 1, state: { ...row.state, coins, mahjong: ledger } } : undefined,
      };
    };
    if (action === 'status') return respond(200);
    if (action === 'start') {
      if (ledger.receipts.some(entry => entry.id === operationId && entry.token === token)) return respond(200, null, operationId);
      if (ledger.active) {
        if (ledger.active.id === operationId && ledger.active.token === token) return respond(200);
        return respond(409, '牌桌已有一把进行中。');
      }
      // 结算单清理后，延迟到达的旧开局请求也不能再次扣款。
      if (row && walletRevision !== row.revision) return respond(409, '共享余额已更新，请核对后再开局。');
      if (coins < ENTRY_FEE) return respond(409, '开一把需要 20 沙币。');
      ledger.active = {
        id: operationId, token, version: 0, updatedAt: now, ...opening(),
        round: 0, points: 0, cleared: 0, roundPoints: 0, plays: PLAYS_PER_ROUND, discards: DISCARDS_PER_ROUND,
        draws: 0, lastFamily: null, lastPlay: null, perks: [], offers: [],
      };
      coins -= ENTRY_FEE;
      changed = true;
      return respond(200);
    }
    if (ledger.receipts.some(entry => entry.id === runId && entry.token === token)) return respond(200);
    const active = ledger.active;
    if (!active || active.id !== runId || active.token !== token) return respond(409, '这把牌已结束，或由另一位访客在玩。');
    if (active.lastOperation === operationId) return respond(200);
    if (active.version !== version) return respond(409, '牌桌已更新，请按最新手牌继续。');
    // 每一步先计算新状态，通过校验后再连同余额写入同一条存档。
    const next = { ...active };
    const { error, cost = 0, reason } = move(next, input, coins, shuffleOffers);
    if (error) return respond(409, error);
    next.lastOperation = operationId;
    next.version += 1;
    next.updatedAt = now;
    ledger.active = next;
    coins -= cost;
    if (reason) coins = finish(ledger, coins, now, reason);
    changed = true;
    return respond(200);
  });
}
