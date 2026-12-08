import { createHmac, randomBytes } from 'node:crypto';
import {
  TICKET_ITEM_ID, ENTRY_FEE, BLINDS, CURRENT_RULES,
  blindsFor, rewardFor,
} from '../../tree/mahjong-rules.mjs';
import { dealOpening, replayRun } from '../../tree/mahjong-engine.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

export { dealOpening };

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const TOP_SCORES_LIMIT = 10;
// 满手时也能付费换摸，整场牌谱可能包含几百次加摸。
const MAX_MAHJONG_MOVES = 2048;
const beijingDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'restart', 'settle', 'message'];
const VERSION_ERROR = '麻将规则版本已更新，请刷新页面并开新局。';
const validId = value => typeof value === 'string' && UUID.test(value);
const validMessage = value => typeof value === 'string' && value.length <= 24 &&
  Array.from(value).length <= 12 && !/[\u0000-\u001f\u007f]/.test(value);
const compareScores = (a, b) => b.points - a.points || b.cleared - a.cleared || a.settledAt - b.settledAt;

function publicTicket({ id, seed, rulesVersion }) {
  return { id, seed, rulesVersion };
}

export async function readTodayMahjongRecords(store, now = Date.now()) {
  const row = await store.read();
  const ledger = row?.state?.mahjong;
  const date = beijingDate.format(now);
  const isToday = timestamp => Number.isFinite(timestamp) && beijingDate.format(timestamp) === date;
  const records = (ledger?.receipts ?? []).map(({ startedAt, settledAt, summary }) => ({
    startedAt: startedAt ?? summary?.startedAt ?? null,
    endedAt: settledAt,
    points: summary?.points ?? null,
    reason: summary?.reason ?? null,
  }));
  for (const { startedAt, endedAt, points } of ledger?.abandoned ?? []) {
    records.push({ startedAt, endedAt, points, reason: 'abandoned' });
  }
  for (const { startedAt, rulesVersion } of ledger?.localTickets ?? []) {
    if (rulesVersion === CURRENT_RULES && isToday(startedAt)) {
      records.push({ startedAt, endedAt: null, points: null, reason: 'playing' });
    }
  }
  return {
    date,
    records: records.filter(record => record.reason === 'playing' || isToday(record.startedAt) || isToday(record.endedAt))
      .sort((a, b) => (b.endedAt ?? b.startedAt ?? 0) - (a.endedAt ?? a.startedAt ?? 0)),
  };
}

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
        totalRounds: entry.totalRounds === blindsFor(CURRENT_RULES).length ? entry.totalRounds : BLINDS.length,
        ...(entry.message && validMessage(entry.message) && { message: entry.message }),
      });
    }
  }
  const sorted = [...byId.values()].sort(compareScores);
  return [blindsFor(CURRENT_RULES).length, BLINDS.length].flatMap(totalRounds =>
    sorted.filter(entry => entry.totalRounds === totalRounds).slice(0, TOP_SCORES_LIMIT));
}

function recordTopScore(ledger, entry) {
  if (!entry || !Number.isSafeInteger(entry.points) || entry.points <= 0) return;
  ledger.topScores = normalizeTopScores([...(ledger.topScores ?? []), entry]);
}

function publicScore({ points, cleared, settledAt, totalRounds, message }) {
  return { points, cleared, settledAt, totalRounds, ...(message && { message }) };
}

function publicScores(entries) {
  const scores = entries.map(publicScore);
  const topScores = scores.filter(entry => entry.totalRounds === BLINDS.length);
  const eightRoundScores = scores.filter(entry => entry.totalRounds !== BLINDS.length);
  return {
    ...(topScores.length && { topScores }),
    ...(eightRoundScores.length && { eightRoundScores }),
  };
}

function ledgerScores(saved) {
  // 旧榜只留了前三名，用仍在存档里的回执补上其余名次。
  return [...(saved?.topScores ?? []), ...(saved?.receipts ?? []).map(entry => ({
    ...entry.summary,
    id: entry.scoreId ?? entry.id,
    settledAt: entry.settledAt,
  }))];
}

export async function readMahjongRanking(...stores) {
  const rows = await Promise.all(stores.map(store => store.read()));
  const scores = normalizeTopScores(rows.flatMap(row => ledgerScores(row?.state?.mahjong)));
  return { scores: scores.sort(compareScores).slice(0, TOP_SCORES_LIMIT).map(publicScore) };
}

function freeSeed(secret, token, id, rulesVersion) {
  // 同一浏览器重试开局时仍拿到同一副牌，服务端无需保存未完成牌局。
  return createHmac('sha256', secret).update(`${token}:${id}:${rulesVersion}`).digest().readUInt32BE();
}

function recordSettlement(ledger, coins, now, reason, token, id, run, startedAt, free) {
  const { points = 0, cleared = 0, lastPlay = null, jokers, rulesVersion } = run;
  const totalRounds = blindsFor(rulesVersion).length;
  const payout = free ? 0 : Math.min(rewardFor({ ...run, points, cleared }), TREASURE_COIN_LIMIT - coins);
  const scoreId = `${free ? 'free' : 'garden'}:${token}:${id}`;
  const summary = {
    id, points, cleared, totalRounds, jokersCount: Array.isArray(jokers) ? jokers.length : 0,
    ...(!free && { entryFee: ENTRY_FEE, payout, net: payout - ENTRY_FEE }), reason, lastPlay,
  };
  ledger.receipts = [{ id, runId: id, scoreId, token, startedAt, settledAt: now, summary }, ...ledger.receipts];
  recordTopScore(ledger, { id: scoreId, points, cleared, totalRounds, settledAt: now });
  return coins + payout;
}

export function operateMahjong(store, input, { now = Date.now(), free = false } = {}) {
  const { action, token, operationId, runId, walletRevision, local, rulesVersion } = input ?? {};
  const message = typeof input?.message === 'string' ? input.message.trim() : '';
  if (validId(token) && rulesVersion !== CURRENT_RULES) {
    return { status: 410, body: { error: VERSION_ERROR, localRulesVersion: CURRENT_RULES } };
  }
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (['start', 'settle', 'restart'].includes(action) && local !== true) ||
      (!free && action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (['settle', 'restart', 'message'].includes(action) && !validId(runId))) {
    return { status: 400, body: { error: '牌桌操作无效，请重新打开麻将馆。' } };
  }
  if (action === 'message' && (!message || !validMessage(message))) {
    return { status: 400, body: { error: '请输入 1 至 12 个字的名字或留言。' } };
  }
  return store.transact(row => {
    const saved = row?.state.mahjong;
    const savedReceipts = saved?.receipts ?? [];
    const receipts = savedReceipts.filter(entry => now - entry.settledAt < RECEIPT_RETENTION);
    const savedTickets = saved?.localTickets ?? [];
    const currentTickets = savedTickets.filter(ticket => ticket.rulesVersion === CURRENT_RULES);
    const { active: retiredActive, talents: retiredTalents, ...savedLedger } = saved ?? {};
    const ledger = {
      ...savedLedger,
      localTickets: currentTickets,
      receipts,
      abandoned: (saved?.abandoned ?? []).filter(entry => now - entry.endedAt < RECEIPT_RETENTION),
      topScores: normalizeTopScores(ledgerScores(saved)),
    };
    let coins = row?.state.coins ?? 0;
    const goods = { ...(row?.state.goods ?? {}) };
    // 移除天赋系统时顺手清掉存档里的旧账本，重试时只会看到新结构。
    let changed = currentTickets.length !== savedTickets.length || retiredActive != null || retiredTalents != null;
    const respond = (status, error, requestedRunId = runId, extra = {}) => {
      const receipt = ledger.receipts.find(entry => entry.token === token && (!requestedRunId || entry.id === requestedRunId));
      const summary = receipt?.summary;
      const payout = summary?.payout;
      const displayReceipt = Number.isFinite(payout) && !Number.isInteger(payout)
        ? { ...summary, payout: Math.floor(payout), net: Math.floor(payout) - summary.entryFee } : summary;
      const body = { table: 'open', ...publicScores(ledger.topScores), ...extra,
        ...(receipt && { receipt: displayReceipt }) };
      body.localRulesVersion = CURRENT_RULES;
      if (!free) Object.assign(body, { coins, tickets: goods[TICKET_ITEM_ID] ?? 0,
        walletRevision: (row?.revision ?? 0) + Number(changed) });
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: (row?.revision ?? -1) + 1,
          state: free ? { mahjong: ledger } : { ...row.state, coins, goods, mahjong: ledger } } : undefined,
      };
    };
    if (action === 'message') {
      const index = ledger.receipts.findIndex(entry => entry.token === token && entry.id === runId);
      const receipt = ledger.receipts[index];
      if (receipt?.summary.reason !== 'cleared') return respond(404, '找不到可以留言的通关记录。');
      if (receipt.summary.message) {
        return receipt.summary.message === message ? respond(200) : respond(409, '这次通关已保存留言。');
      }
      ledger.receipts[index] = { ...receipt, summary: { ...receipt.summary, message } };
      ledger.topScores = ledger.topScores.map(entry => entry.id === (receipt.scoreId ?? receipt.id)
        ? { ...entry, message } : entry);
      changed = true;
      return respond(200);
    }
    if (action === 'status') {
      const ticket = ledger.localTickets.find(entry => entry.token === token);
      return respond(200, null, undefined, ticket ? { localResume: publicTicket(ticket) } : {});
    }
    if (action === 'restart') {
      if (free) return respond(200);
      const ticket = ledger.localTickets.find(entry => entry.token === token && entry.id === runId);
      if (ticket) {
        if (ticket.rulesVersion !== CURRENT_RULES) return respond(410, VERSION_ERROR);
        const replay = Array.isArray(input.moves) && input.moves.length <= MAX_MAHJONG_MOVES
          ? replayRun(runId, ticket.seed, input.moves, ticket) : null;
        if (replay?.reason === 'cleared') return respond(409, '本把已经通关，请先结算。');
        ledger.abandoned.push({ startedAt: ticket.startedAt ?? null, endedAt: now,
          points: replay?.run.points ?? null, reason: 'abandoned' });
        ledger.localTickets = ledger.localTickets.filter(entry => entry !== ticket);
        changed = true;
      }
      return respond(200);
    }
    if (action === 'start') {
      if (free) {
        if (ledger.settledRuns?.[token]?.includes(operationId)) return respond(409, '这局已经结算。');
        if (!ledger.seedSecret) {
          ledger.seedSecret = randomBytes(32).toString('hex');
          changed = true;
        }
        const seed = freeSeed(ledger.seedSecret, token, operationId, rulesVersion);
        return respond(200, null, undefined, { localStart: { id: operationId, seed, rulesVersion } });
      }
      const existing = ledger.localTickets.find(entry => entry.token === token && entry.id === operationId);
      if (existing) {
        if (existing.rulesVersion !== CURRENT_RULES) return respond(410, VERSION_ERROR);
        return respond(200, null, undefined, { localStart: publicTicket(existing) });
      }
      if (ledger.receipts.some(entry => (entry.runId ?? entry.id) === operationId && entry.token === token)) {
        return respond(409, '这张入场券对应的牌局已经结算。');
      }
      if (ledger.localTickets.some(entry => entry.token === token)) {
        return respond(409, '该浏览器已有一把待续牌局，请重新打开麻将馆。');
      }
      if (row && walletRevision !== row.revision) return respond(409, '宝箱状态已更新，请重试。');
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      if (tickets < 1) return respond(409, '还没有花开半夏入场券，先去小卖部买一张吧。');
      if (tickets === 1) delete goods[TICKET_ITEM_ID];
      else goods[TICKET_ITEM_ID] = tickets - 1;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const ticket = { id: operationId, token, rulesVersion, seed, startedAt: now };
      ledger.localTickets = [...ledger.localTickets, ticket];
      changed = true;
      return respond(200, null, undefined, { localStart: publicTicket(ticket) });
    }
    const receipt = ledger.receipts.find(entry => entry.token === token
      && (entry.id === operationId || entry.runId === runId));
    if (receipt) return respond(200, null, receipt.id);
    const settledRuns = free ? ledger.settledRuns?.[token] ?? [] : [];
    if (settledRuns.includes(runId)) return respond(409, '这局已经结算。');
    const ticket = free && ledger.seedSecret
      ? { seed: freeSeed(ledger.seedSecret, token, runId, rulesVersion), rulesVersion }
      : ledger.localTickets.find(entry => entry.token === token && entry.id === runId);
    if (!ticket) {
      if (savedTickets.some(entry => entry.token === token && entry.id === runId)) return respond(410, VERSION_ERROR);
      return respond(409, '找不到这把牌的入场记录。');
    }
    if (ticket.rulesVersion !== CURRENT_RULES) return respond(410, VERSION_ERROR);
    if (!Array.isArray(input.moves) || input.moves.length > MAX_MAHJONG_MOVES) return respond(400, '牌局记录有误，请重试。');
    const replay = replayRun(runId, ticket.seed, input.moves, ticket);
    if (!replay) return respond(400, '牌局记录有误，无法结算。');
    coins = recordSettlement(ledger, coins, now, replay.reason, token, runId, replay.run, ticket.startedAt, free);
    if (free) ledger.settledRuns = { ...ledger.settledRuns, [token]: [...settledRuns, runId] };
    else ledger.localTickets = ledger.localTickets.filter(entry => entry !== ticket);
    changed = true;
    return respond(200, null, runId);
  });
}
