import {
  TICKET_ITEM_ID, ENTRY_FEE, BLINDS, CURRENT_RULES, TALENTS, TALENT_COSTS,
  blindsFor, normalizeTalentLevels, rewardFor, talentRewardFor,
} from '../../tree/mahjong-rules.mjs';
import { dealOpening, replayRun } from '../../tree/mahjong-engine.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

export { dealOpening };

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const TOP_SCORES_LIMIT = 5;
// 满手时也能付费换摸，整场牌谱可能包含几百次加摸。
const MAX_MAHJONG_MOVES = 2048;
const beijingDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'restart', 'settle', 'upgrade-talent'];
const VERSION_ERROR = '麻将规则版本已更新，请刷新页面并开新局。';
const validId = value => typeof value === 'string' && UUID.test(value);

function publicTicket({ id, seed, rulesVersion, talentLevels }) {
  return { id, seed, rulesVersion, talentLevels };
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
      });
    }
  }
  const sorted = [...byId.values()]
    .sort((a, b) => b.points - a.points || b.cleared - a.cleared || a.settledAt - b.settledAt);
  return [blindsFor(CURRENT_RULES).length, BLINDS.length].flatMap(totalRounds =>
    sorted.filter(entry => entry.totalRounds === totalRounds).slice(0, TOP_SCORES_LIMIT));
}

function recordTopScore(ledger, entry) {
  if (!entry || !Number.isSafeInteger(entry.points) || entry.points <= 0) return;
  ledger.topScores = normalizeTopScores([...(ledger.topScores ?? []), entry]);
}

function view(ledger, coins, tickets, token, runId) {
  const { receipts } = ledger;
  const scores = (ledger.topScores ?? []).map(({ points, cleared, settledAt, totalRounds }) =>
    ({ points, cleared, settledAt, totalRounds }));
  const topScores = scores.filter(entry => entry.totalRounds === BLINDS.length);
  const eightRoundScores = scores.filter(entry => entry.totalRounds !== BLINDS.length);
  const extra = {
    ...(topScores.length && { topScores }),
    ...(eightRoundScores.length && { eightRoundScores }),
  };
  const receipt = token && receipts.find(entry => entry.token === token && (!runId || entry.id === runId));
  return { coins, tickets, table: 'open', ...(receipt && { receipt: receipt.summary }), ...extra };
}

function recordSettlement(ledger, coins, now, reason, token, id, run, startedAt) {
  const { points = 0, cleared = 0, lastPlay = null, jokers, rulesVersion } = run;
  const totalRounds = blindsFor(rulesVersion).length;
  const payout = Math.min(rewardFor({ ...run, points, cleared }), TREASURE_COIN_LIMIT - coins);
  const talentReward = talentRewardFor({ ...run, cleared });
  if (talentReward) ledger.talents.points += talentReward.total;
  const summary = {
    id, points, cleared, totalRounds, jokersCount: Array.isArray(jokers) ? jokers.length : 0,
    entryFee: ENTRY_FEE, payout, net: payout - ENTRY_FEE, reason, lastPlay,
    ...(talentReward && { talentReward }),
  };
  ledger.receipts = [{ id, runId: id, token, startedAt, settledAt: now, summary }, ...ledger.receipts];
  recordTopScore(ledger, { id, points, cleared, totalRounds, settledAt: now });
  return coins + payout;
}

export function operateMahjong(store, input, { now = Date.now() } = {}) {
  const { action, token, operationId, runId, walletRevision, local, rulesVersion } = input ?? {};
  const upgrade = action === 'upgrade-talent';
  const { item, expectedLevel } = input ?? {};
  if (validId(token) && rulesVersion !== CURRENT_RULES) {
    return { status: 410, body: { error: VERSION_ERROR, localRulesVersion: CURRENT_RULES } };
  }
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (['start', 'settle', 'restart'].includes(action) && local !== true) ||
      (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (['settle', 'restart'].includes(action) && !validId(runId)) ||
      (upgrade && (typeof item !== 'string' || !Object.hasOwn(TALENTS, item)
        || !Number.isInteger(expectedLevel) || expectedLevel < 0 || expectedLevel >= TALENT_COSTS.length))) {
    return { status: 400, body: { error: '牌桌操作无效，请重新使用花开半夏入场券。' } };
  }
  return store.transact(row => {
    const saved = row?.state.mahjong;
    const savedReceipts = saved?.receipts ?? [];
    const receipts = savedReceipts.filter(entry => now - entry.settledAt < RECEIPT_RETENTION);
    // 旧榜只留了前三名，用仍在存档里的回执补上其余名次。
    const receiptScores = savedReceipts.map(entry => ({
      id: entry.id,
      points: entry.summary?.points ?? 0,
      cleared: entry.summary?.cleared ?? 0,
      totalRounds: entry.summary?.totalRounds,
      settledAt: entry.settledAt ?? 0,
    }));
    const savedTalents = saved?.talents;
    const retiredListenLevel = savedTalents?.levels?.listen;
    const refundedListenPoints = Number.isInteger(retiredListenLevel) && retiredListenLevel > 0
      && retiredListenLevel <= TALENT_COSTS.length
      ? TALENT_COSTS.slice(0, retiredListenLevel).reduce((sum, points) => sum + points, 0)
      : 0;
    const savedTickets = saved?.localTickets ?? [];
    const currentTickets = savedTickets.filter(ticket => ticket.rulesVersion === CURRENT_RULES);
    const { active: retiredActive, ...savedLedger } = saved ?? {};
    const ledger = {
      ...savedLedger,
      localTickets: currentTickets,
      receipts,
      abandoned: (saved?.abandoned ?? []).filter(entry => now - entry.endedAt < RECEIPT_RETENTION),
      topScores: normalizeTopScores([...(saved?.topScores ?? []), ...receiptScores]),
      talents: {
        points: (savedTalents?.points ?? 0) + refundedListenPoints,
        levels: normalizeTalentLevels(savedTalents?.levels),
        upgrades: savedTalents?.upgrades ?? [],
      },
    };
    let coins = row?.state.coins ?? 0;
    const goods = { ...(row?.state.goods ?? {}) };
    // 同一次写入移除已停用的天赋等级并退回点数，重试时只会看到新的余额。
    let changed = refundedListenPoints > 0 || currentTickets.length !== savedTickets.length || retiredActive != null;
    const respond = (status, error, requestedRunId = runId, extra = {}) => {
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      const body = view(ledger, coins, tickets, token, requestedRunId);
      Object.assign(body, extra);
      body.localRulesVersion = CURRENT_RULES;
      body.talents = { points: ledger.talents.points, levels: ledger.talents.levels };
      body.walletRevision = (row?.revision ?? 0) + Number(changed);
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: row.revision + 1, state: { ...row.state, coins, goods, mahjong: ledger } } : undefined,
      };
    };
    if (action === 'status') {
      const ticket = ledger.localTickets.find(entry => entry.token === token);
      return respond(200, null, undefined, ticket ? { localResume: publicTicket(ticket) } : {});
    }
    if (upgrade) {
      const { points, levels, upgrades } = ledger.talents;
      const previous = upgrades.find(entry => entry.operationId === operationId && entry.token === token);
      if (previous) {
        if (previous.item !== item || previous.level !== expectedLevel + 1) return respond(409, '该操作编号已用于其他天赋升级。');
        return respond(200, null, undefined, { talentUpgrade: { item, level: previous.level } });
      }
      if (levels[item] !== expectedLevel) return respond(409, '天赋等级已更新，请查看最新等级后再升级。');
      const cost = TALENT_COSTS[expectedLevel];
      if (points < cost) return respond(409, '天赋点不足，请查看最新余额。');
      const level = expectedLevel + 1;
      ledger.talents = {
        points: points - cost,
        levels: { ...levels, [item]: level },
        upgrades: [...upgrades, { operationId, token, item, level }],
      };
      changed = true;
      return respond(200, null, undefined, { talentUpgrade: { item, level } });
    }
    if (action === 'restart') {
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
      const ticket = { id: operationId, token, rulesVersion, seed, startedAt: now, talentLevels: { ...ledger.talents.levels } };
      ledger.localTickets = [...ledger.localTickets, ticket];
      changed = true;
      return respond(200, null, undefined, { localStart: publicTicket(ticket) });
    }
    const receipt = ledger.receipts.find(entry => entry.token === token
      && (entry.id === operationId || entry.runId === runId));
    if (receipt) return respond(200, null, receipt.id);
    const ticket = ledger.localTickets.find(entry => entry.token === token && entry.id === runId);
    if (!ticket) {
      if (savedTickets.some(entry => entry.token === token && entry.id === runId)) return respond(410, VERSION_ERROR);
      return respond(409, '找不到这把牌的入场记录。');
    }
    if (ticket.rulesVersion !== CURRENT_RULES) return respond(410, VERSION_ERROR);
    if (!Array.isArray(input.moves) || input.moves.length > MAX_MAHJONG_MOVES) return respond(400, '牌局记录有误，请重试。');
    const replay = replayRun(runId, ticket.seed, input.moves, ticket);
    if (!replay) return respond(400, '牌局记录有误，无法结算。');
    coins = recordSettlement(ledger, coins, now, replay.reason, token, runId, replay.run, ticket.startedAt);
    ledger.localTickets = ledger.localTickets.filter(entry => entry !== ticket);
    changed = true;
    return respond(200, null, runId);
  });
}
