import {
  TICKET_ITEM_ID, ENTRY_FEE, BLINDS, CURRENT_RULES, EIGHT_ROUND_RULES, TALENTS, TALENT_COSTS,
  blindsFor, hasTalents, isEightRoundRules, normalizeTalentLevels, rewardFor, talentRewardFor,
} from '../../tree/mahjong-rules.mjs';
import {
  shuffle, dealOpening, createRun, publicRun, moveRun, replayRun,
} from '../../tree/mahjong-engine.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

export { dealOpening };

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const TOP_SCORES_LIMIT = 3;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'restart', 'draw', 'discard', 'play', 'buy-joker', 'sell-joker',
  'buy-planet', 'buy-tarot', 'reroll', 'next-round', 'settle', 'upgrade-talent'];
const validId = value => typeof value === 'string' && UUID.test(value);

function publicTicket({ id, seed, rulesVersion, talentLevels }) {
  return { id, seed, rulesVersion, ...(hasTalents(rulesVersion) && { talentLevels }) };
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
  const { active, receipts } = ledger;
  const scores = (ledger.topScores ?? []).map(({ points, cleared, settledAt, totalRounds }) =>
    ({ points, cleared, settledAt, totalRounds }));
  const topScores = scores.filter(entry => entry.totalRounds === BLINDS.length);
  const eightRoundScores = scores.filter(entry => entry.totalRounds !== BLINDS.length);
  const extra = {
    ...(topScores.length && { topScores }),
    ...(eightRoundScores.length && { eightRoundScores }),
  };
  if (active?.token === token && (!runId || active.id === runId)) {
    return { coins, tickets, table: 'playing', game: publicRun(active), ...extra };
  }
  const receipt = token && receipts.find(entry => entry.token === token && (!runId || entry.id === runId));
  const table = active ? 'busy' : 'open';
  return { coins, tickets, table, ...(receipt && { receipt: receipt.summary }), ...extra };
}

function isValidRun(run) {
  return Boolean(run && typeof run.gold === 'number' && typeof run.phase === 'string'
    && Array.isArray(run.jokers) && Array.isArray(run.deck) && Array.isArray(run.hand)
    && run.hand.every(entry => entry && typeof entry === 'object' && typeof entry.id === 'number'));
}

function recordSettlement(ledger, coins, now, reason, token, id, run) {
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
  ledger.receipts = [{ id, runId: id, token, settledAt: now, summary }, ...ledger.receipts];
  recordTopScore(ledger, { id, points, cleared, totalRounds, settledAt: now });
  return coins + payout;
}

function finish(ledger, coins, now, reason) {
  const run = ledger.active;
  ledger.active = null;
  return recordSettlement(ledger, coins, now, reason, run.token, run.id, run);
}

export function operateMahjong(store, input, {
  now = Date.now(),
  opening = (enhancements = {}) => dealOpening(shuffle, enhancements),
  shuffleItems = shuffle,
} = {}) {
  const { action, token, operationId, runId, version, walletRevision, local, rulesVersion } = input ?? {};
  const localSettle = action === 'settle' && local === true;
  const upgrade = action === 'upgrade-talent';
  const { item, expectedLevel } = input ?? {};
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (upgrade && (rulesVersion !== CURRENT_RULES || typeof item !== 'string' || !Object.hasOwn(TALENTS, item)
        || !Number.isInteger(expectedLevel) || expectedLevel < 0 || expectedLevel >= TALENT_COSTS.length)) ||
      (action !== 'status' && action !== 'start' && action !== 'restart' && !localSettle && !upgrade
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
      totalRounds: entry.summary?.totalRounds,
      settledAt: entry.settledAt ?? 0,
    }));
    const localTickets = (saved?.localTickets ?? []).filter(entry => isEightRoundRules(entry.rulesVersion));
    const savedTalents = saved?.talents;
    const ledger = {
      active: saved?.active ?? null,
      localTickets,
      receipts,
      topScores: normalizeTopScores(seedScores),
      talents: {
        points: savedTalents?.points ?? 0,
        levels: normalizeTalentLevels(savedTalents?.levels),
        upgrades: savedTalents?.upgrades ?? [],
      },
    };
    let coins = row?.state.coins ?? 0;
    const goods = { ...(row?.state.goods ?? {}) };
    // 五关本地牌局随新版关闭，旧榜与已结算回执仍从历史账本读取。
    let changed = Boolean(saved?.lastStart) || localTickets.length !== (saved?.localTickets?.length ?? 0);
    if (ledger.active && (now - ledger.active.updatedAt >= DAY || !isValidRun(ledger.active))) {
      coins = finish(ledger, coins, now, 'expired');
      changed = true;
    }
    const respond = (status, error, requestedRunId = runId, extra = {}) => {
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      const body = view(ledger, coins, tickets, token, requestedRunId);
      Object.assign(body, extra);
      if (isEightRoundRules(rulesVersion)) {
        body.localRulesVersion = CURRENT_RULES;
        body.talents = { points: ledger.talents.points, levels: ledger.talents.levels };
      }
      body.walletRevision = (row?.revision ?? 0) + Number(changed);
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: row.revision + 1, state: { ...row.state, coins, goods, mahjong: ledger } } : undefined,
      };
    };
    if (local === true && (action === 'start' || localSettle) && !isEightRoundRules(rulesVersion)) {
      return respond(410, '旧版五关本地牌局已关闭，请刷新页面进入八关麻将。');
    }
    if (action === 'status') {
      // 旧网页收到新版种子会用旧规则还原，可能覆盖同一浏览器的新存档。
      const supportedRules = isEightRoundRules(rulesVersion) ? rulesVersion : EIGHT_ROUND_RULES;
      const ticket = ledger.localTickets.find(entry => entry.token === token && entry.rulesVersion <= supportedRules);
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
      if (local === true) {
        if (ledger.localTickets.some(entry => entry.token === token && entry.id === runId)) {
          ledger.localTickets = ledger.localTickets.filter(entry => entry.token !== token || entry.id !== runId);
          changed = true;
        }
        return respond(200);
      }
      if (!ledger.active) return respond(200);
      ledger.active = null;
      changed = true;
      return respond(200);
    }
    if (action === 'start') {
      const existing = ledger.localTickets.find(entry => entry.token === token && entry.id === operationId);
      if (local === true && existing) {
        if (existing.rulesVersion !== rulesVersion) return respond(409, '牌局规则版本不一致，请重新打开麻将馆。');
        return respond(200, null, undefined, { localStart: publicTicket(existing) });
      }
      if (local === true && rulesVersion !== CURRENT_RULES) return respond(410, '请刷新页面，使用带天赋的新规则开局。');
      if (ledger.receipts.some(entry => (entry.runId ?? entry.id) === operationId && entry.token === token)) {
        return respond(409, '这张入场券对应的牌局已经结算。');
      }
      if (local === true && ledger.localTickets.some(entry => entry.token === token)) {
        return respond(409, '该浏览器已有一把待续牌局，请重新打开麻将馆。');
      }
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
        const seed = crypto.getRandomValues(new Uint32Array(1))[0];
        const ticket = { id: operationId, token, rulesVersion, seed, talentLevels: { ...ledger.talents.levels } };
        ledger.localTickets = [...ledger.localTickets, ticket];
        changed = true;
        return respond(200, null, undefined, { localStart: publicTicket(ticket) });
      } else {
        ledger.active = createRun(operationId, { now, opening });
        ledger.active.token = token;
      }
      changed = true;
      return respond(200);
    }
    if (localSettle) {
      const receipt = ledger.receipts.find(entry => entry.token === token
        && (entry.id === operationId || (runId && entry.runId === runId)));
      if (receipt) return respond(200, null, receipt.id);
      const ticket = ledger.localTickets.find(entry => entry.token === token && entry.id === runId);
      if (!ticket) return respond(409, '找不到这把牌的入场记录。');
      if (ticket.rulesVersion !== rulesVersion) return respond(409, '牌局规则版本不一致，请重新打开麻将馆。');
      if (!Array.isArray(input.moves) || input.moves.length > 256) return respond(400, '牌局记录有误，请重试。');
      const replay = replayRun(runId, ticket.seed, input.moves, ticket);
      if (!replay) return respond(400, '牌局记录有误，无法结算。');
      coins = recordSettlement(ledger, coins, now, replay.reason, token, runId, replay.run);
      ledger.localTickets = ledger.localTickets.filter(entry => entry !== ticket);
      changed = true;
      return respond(200, null, runId);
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
