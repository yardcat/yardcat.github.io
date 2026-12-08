import { randomBytes } from 'node:crypto';
import { fail, json, readJson } from '../../_shared/http.js';
import { createTreasureStore, TREASURE_COIN_LIMIT } from '../../_shared/store.js';
import { operateTreasure } from '../../_shared/treasure-state.js';
import {
  ENTRY_FEE, MAX_MOVES, RULES_VERSION, TICKET_ID, payoutFor, replayRun, totalScore,
} from '../../../tree/shasha-match-engine.mjs';

const RECEIPT_TTL = 7 * 86400000;
const validId = value => typeof value === 'string'
  && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
const publicRun = ({ id, seed, rulesVersion }) => ({ id, seed, rulesVersion });
const terminal = run => run?.phase === 'won' || run?.phase === 'lost';
const rankOrder = (a, b) => b.score - a.score || b.cleared - a.cleared || a.settledAt - b.settledAt;

export function operateShashaMatch(store, input, now = Date.now()) {
  const { action, token, runId, rulesVersion, walletRevision, moves } = input ?? {};
  const badRequest = { status: 400, body: { error: '消消乐操作无效，请重新打开游戏。' } };
  if (!['status', 'start', 'settle', 'abandon'].includes(action) || !validId(token)
    || ((action !== 'status' || runId !== undefined) && !validId(runId))
    || (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0))
    || (action === 'settle' && (!Array.isArray(moves) || moves.length > MAX_MOVES))) return badRequest;

  return store.transact(row => {
    const state = row?.state;
    const saved = state?.shashaMatch;
    const ledger = {
      active: saved?.active ?? [],
      receipts: (saved?.receipts ?? []).filter(receipt => now - receipt.summary.settledAt < RECEIPT_TTL),
      top: saved?.top ?? [],
    };
    const ticket = ledger.active.find(entry => entry.token === token);
    const receipt = ledger.receipts.find(entry => entry.token === token && entry.summary.id === runId);
    const respond = (status, error, extra = {}, next) => {
      const current = next ?? row;
      const body = {
        coins: current?.state.coins ?? 0,
        tickets: current?.state.goods?.[TICKET_ID] ?? 0,
        walletRevision: current?.revision ?? null,
        rulesVersion: RULES_VERSION,
        top: ledger.top,
        ...extra,
      };
      if (error) body.error = error;
      return { result: { status, body }, value: next };
    };
    if (action === 'status') {
      return respond(200, null, {
        active: ticket ? publicRun(ticket) : null,
        receipt: receipt?.summary ?? null,
      });
    }
    if (receipt) return respond(200, null, { receipt: receipt.summary });
    if (action === 'start') {
      if (ticket?.id === runId) return respond(200, null, { active: publicRun(ticket) });
      if (ticket) return respond(409, '还有一轮消消乐可以继续。', { active: publicRun(ticket) });
      if (rulesVersion !== RULES_VERSION) return respond(409, '消消乐规则已更新，请刷新页面。');
      if (!state || row.revision !== walletRevision) return respond(409, '宝箱已更新，请确认门票后再开局。');
      const goods = { ...state.goods };
      if (!(goods[TICKET_ID] > 0)) return respond(409, '请先去小卖部买一张入场券。');
      if (--goods[TICKET_ID] === 0) delete goods[TICKET_ID];
      const started = { id: runId, seed: randomBytes(4).readUInt32LE(), rulesVersion, token };
      ledger.active = [...ledger.active, started];
      const next = { revision: row.revision + 1, state: { ...state, goods, shashaMatch: ledger } };
      return respond(200, null, { active: publicRun(started) }, next);
    }
    if (ticket?.id !== runId) return respond(409, '找不到这轮消消乐的入场记录。');
    let summary = { id: runId, outcome: 'abandoned', settledAt: now, score: 0, cleared: 0, payout: 0, net: -ENTRY_FEE };
    if (action === 'settle') {
      if (rulesVersion !== ticket.rulesVersion || ticket.rulesVersion !== RULES_VERSION) {
        return respond(409, '规则版本不一致，请刷新后重试。');
      }
      const run = replayRun(ticket.seed, moves);
      if (!terminal(run)) return respond(400, '游玩记录未能通过结算核验。');
      const score = totalScore(run);
      const payout = Math.min(payoutFor(score), TREASURE_COIN_LIMIT - state.coins);
      summary = { ...summary, outcome: run.phase, score, payout, net: payout - ENTRY_FEE, cleared: run.cleared };
      if (score > 0) {
        const { outcome, cleared, settledAt } = summary;
        ledger.top = [...ledger.top, { score, outcome, cleared, settledAt }].sort(rankOrder).slice(0, 5);
      }
    }
    ledger.active = ledger.active.filter(entry => entry !== ticket);
    ledger.receipts = [{ summary, token }, ...ledger.receipts];
    const next = { revision: row.revision + 1, state: { ...state, coins: state.coins + summary.payout, shashaMatch: ledger } };
    return respond(200, null, { receipt: summary }, next);
  });
}

export async function onRequest({ request, kv }) {
  if (request.method !== 'POST') return json({ error: '不支持此请求方法。' }, 405, { Allow: 'POST' });
  try {
    const input = await readJson(request, '请输入消消乐操作。');
    const store = createTreasureStore(kv);
    const result = await operateShashaMatch(store, input);
    if (result.status === 200 && input.action !== 'status') {
      const wallet = await operateTreasure(store, { action: 'sync', visitorHistory: 'paged' });
      if (wallet.status === 200) {
        result.body.wallet = wallet.body;
        result.body.walletRevision = wallet.body.treasure.revision;
        result.body.coins = wallet.body.treasure.coins;
        result.body.tickets = wallet.body.treasure.goods[TICKET_ID] ?? 0;
      }
    }
    return json(result.body, result.status);
  } catch (error) {
    return fail(error, '沙沙消消乐暂时无法保存或读取，请重试。');
  }
}
