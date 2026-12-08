import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest } from '../server/api/garden/shasha-match.js';
import {
  MAX_MOVES, RULES_VERSION, TICKET_ID, applyMove, createRun, hint, payoutFor, replayRun, totalScore,
} from '../tree/shasha-match-engine.mjs';

const token = '11111111-1111-4111-8111-111111111111';
const otherToken = '22222222-2222-4222-8222-222222222222';
const runId = '33333333-3333-4333-8333-333333333333';
const otherRunId = '44444444-4444-4444-8444-444444444444';

function memoryKv(tickets = 1) {
  const files = new Map([['treasure', JSON.stringify({ revision: 0, state: {
    adopted: true, coins: 100, items: {}, goods: { [TICKET_ID]: tickets },
    digs: 6, digRefilledAt: Date.now(),
  } })]]);
  return {
    async get(key) { return files.has(key) ? JSON.parse(files.get(key)) : null; },
    async put(key, value) { files.set(key, value); },
  };
}

async function request(kv, operation) {
  const response = await onRequest({ request: new Request('http://garden.test/', {
    method: 'POST', body: JSON.stringify(operation),
  }), kv });
  return { status: response.status, body: await response.json() };
}

function playToEnd(seed) {
  const game = createRun(seed);
  const moves = [];
  while (game.phase !== 'won' && game.phase !== 'lost') {
    const move = game.phase === 'between' ? [0] : hint(game.board);
    assert.ok(move, '每个棋盘都应有可走的交换');
    assert.equal(applyMove(game, move), true);
    moves.push(move);
    assert.ok(moves.length <= MAX_MOVES, '完整牌局应能在允许的操作次数内结算');
  }
  return { game, moves };
}

test('共享入场券并发开局只扣一次，重试与放弃保持幂等', async () => {
  const kv = memoryKv();
  const start = { action: 'start', token, runId, rulesVersion: RULES_VERSION, walletRevision: 0 };
  const [first, other] = await Promise.all([
    request(kv, start),
    request(kv, { ...start, token: otherToken, runId: otherRunId }),
  ]);
  assert.equal(first.status, 200);
  assert.equal(other.status, 409);
  assert.equal(first.body.tickets, 0);
  const retried = await request(kv, start);
  assert.deepEqual(retried.body.active, first.body.active);
  const abandon = { action: 'abandon', token, runId };
  const settled = await request(kv, abandon);
  const repeated = await request(kv, abandon);
  assert.equal(settled.status, 200);
  assert.deepEqual(repeated.body.receipt, settled.body.receipt);
  assert.equal((await kv.get('treasure')).state.coins, 100);
  assert.equal((await kv.get('treasure')).state.shashaMatch.receipts.length, 1);
});

test('服务端重放消消乐记录，拒绝伪造并只发放一次结算', async () => {
  const kv = memoryKv();
  const started = await request(kv, { action: 'start', token, runId, rulesVersion: RULES_VERSION, walletRevision: 0 });
  assert.equal(started.status, 200);
  const { seed } = started.body.active;
  const { game, moves } = playToEnd(seed);
  const replayed = replayRun(seed, moves);
  assert.equal(totalScore(replayed), totalScore(game));
  assert.equal(replayed.phase, game.phase);
  const settlement = { action: 'settle', token, runId, rulesVersion: RULES_VERSION, moves };
  const invalid = await request(kv, { ...settlement, moves: [[0, 48], ...moves] });
  assert.equal(invalid.status, 400);
  const settled = await request(kv, settlement);
  assert.equal(settled.status, 200);
  assert.equal(settled.body.receipt.score, totalScore(game));
  assert.equal(settled.body.receipt.payout, payoutFor(totalScore(game)));
  const repeated = await request(kv, settlement);
  assert.deepEqual(repeated.body.receipt, settled.body.receipt);
  const stored = (await kv.get('treasure')).state;
  assert.equal(stored.coins, 100 + settled.body.receipt.payout);
  assert.equal(stored.shashaMatch.receipts.length, 1);
  assert.equal(stored.shashaMatch.top.length, Number(totalScore(game) > 0));
});
