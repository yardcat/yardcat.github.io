import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest as mahjong } from '../edge-functions/api/garden/mahjong.js';
import { onRequest as treasure } from '../edge-functions/api/garden/treasure.js';
import { dealOpening, operateMahjong } from '../edge-functions/_shared/mahjong-state.js';
import { createTreasureStore } from '../edge-functions/_shared/store.js';
import { calculateReward, evaluateMeld, tileKind, waitingTiles } from '../tree/mahjong-rules.mjs';

const token = '11111111-1111-4111-8111-111111111111';
const otherToken = '22222222-2222-4222-8222-222222222222';
const fixtureTime = Date.UTC(2026, 11, 6, 12);
const day = 86400000;
const copy = (kind, n = 0) => ({ id: kind * 4 + n, kind, paid: false });
const operationId = n => `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;

function memoryKv(coins) {
  const files = new Map([['treasure', JSON.stringify({ revision: 0, state: {
    adopted: true, coins, items: {}, goods: {}, digs: 6, digRefilledAt: fixtureTime,
  } })]]);
  return {
    async get(key) { return files.has(key) ? JSON.parse(files.get(key)) : null; },
    async put(key, value) { files.set(key, value); },
  };
}

function fixture(coins = 60) {
  const kv = memoryKv(coins);
  const store = createTreasureStore(kv);
  const hand = [copy(0), copy(0, 1), copy(9), copy(10), copy(11), copy(18), copy(18, 1), copy(18, 2),
    copy(4), copy(5), copy(6), copy(17)];
  const upcoming = [20, 21, 22, 23, 24].map(kind => kind * 4);
  const used = new Set([...hand.map(entry => entry.id), ...upcoming]);
  const deck = [...upcoming, ...Array.from({ length: 108 }, (_, id) => id).filter(id => !used.has(id))];
  let next = 0;
  const request = (input, now = fixtureTime) => operateMahjong(store, { token, ...input }, {
    now, opening: () => ({ hand, deck }), shuffleOffers: perks => ['clay', 'ginkgo', 'silk', 'lamp'].filter(id => perks.includes(id)),
  });
  return {
    kv, store, request,
    start: async () => request({ action: 'start', walletRevision: (await store.read()).revision, operationId: operationId(++next) }),
    act: (game, action, options = {}) => request({ runId: game.id, version: game.version, operationId: operationId(++next), action, ...options }),
  };
}

function api(handler, kv, operation) {
  return handler({ request: new Request('http://garden.test/', {
    method: 'POST', body: JSON.stringify(operation),
  }), env: { GARDEN_KV: kv } });
}

test('牌型边界、最长匹配、强化、连势与付费牌加成', () => {
  const cases = [
    [[copy(0), copy(0, 1)], 'pair', 25],
    [[copy(0), copy(1), copy(2)], 'sequence', 60],
    [[copy(0), copy(0, 1), copy(0, 2)], 'triple', 80],
    [[copy(0), copy(0, 1), copy(0, 2), copy(9), copy(9, 1)], 'house', 156],
    [[copy(0), copy(0, 1), copy(0, 2), copy(0, 3)], 'quad', 165],
    [[copy(0), copy(0, 1), copy(0, 2), copy(2), copy(2, 1)], 'pureHouse', 180],
    [[0, 1, 2, 3, 4].map(kind => copy(kind)), 'long', 220],
  ];
  for (const [tiles, id, score] of cases) assert.deepEqual([evaluateMeld(tiles).id, evaluateMeld(tiles).score], [id, score]);
  assert.equal(evaluateMeld([copy(7), copy(8), copy(9)]), null);
  assert.equal(evaluateMeld(cases.at(-1)[0], ['ginkgo', 'silk'], '同牌').score, 420);
  assert.equal(evaluateMeld(cases[0][0].map(entry => ({ ...entry, paid: true })), ['double', 'fresh'], '连张').score, 110);
  assert.equal(evaluateMeld(cases[3][0], ['lamp']).score, 216);
});

test('发牌保底与听口只计算尚未摸到的有效牌', () => {
  let deals = 0;
  const bad = [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16].map(kind => kind * 4);
  const good = [...bad.slice(0, 11), 1];
  const { hand, deck } = dealOpening(tiles => {
    const front = deals++ === 0 ? bad : good;
    return [...front, ...tiles.filter(id => !front.includes(id))];
  });
  assert.equal(deals, 2);
  assert.equal(hand.length, 12);
  assert.equal(deck.length, 96);
  assert.equal(new Set([...hand.map(entry => entry.id), ...deck]).size, 108);
  const counts = Array(27).fill(0);
  counts[9] = 3;
  counts[12] = 1;
  counts[14] = 6;
  const hint = waitingTiles([copy(10), copy(11)], counts, ['fresh'], null);
  assert.deepEqual(hint.matches.map(({ kind, count }) => [kind, count]), [[9, 3], [12, 1]]);
  assert.equal(hint.chance, .4);
  assert.equal(hint.matches[0].meld.score, 80);
});

test('少摸靠连势过前两关，再付费追长顺通关', async () => {
  const { start, act, request } = fixture();
  let result = await start();
  assert.equal(result.body.coins, 40);
  let game = result.body.game;
  assert.equal(game.hand.length, 12);
  assert.equal(Object.hasOwn(game, 'deck'), false);
  for (const ids of [[0, 1], [36, 40, 44]]) game = (await act(game, 'play', { ids })).body.game;
  assert.equal(game.roundPoints, 115);
  assert.equal(game.lastPlay.chain, true);
  assert.equal(game.hand.length, 7);
  assert.equal(game.offers.length, 3);
  game = (await act(game, 'choose', { perk: 'clay' })).body.game;
  assert.equal(game.roundPoints, 0);
  assert.equal(game.lastFamily, null);
  for (const ids of [[72, 73, 74], [16, 20, 24]]) game = (await act(game, 'play', { ids })).body.game;
  assert.equal(game.roundPoints, 210);
  assert.ok(!game.offers.includes('clay'));
  game = (await act(game, 'choose', { perk: 'ginkgo' })).body.game;
  for (let i = 0; i < 5; i += 1) game = (await act(game, 'draw')).body.game;
  result = await act(game, 'play', { ids: [80, 84, 88, 92, 96] });
  assert.equal(result.body.receipt.points, 605);
  assert.equal(result.body.receipt.payout, 62);
  assert.equal(result.body.receipt.net, 37);
  assert.equal(result.body.coins, 97);
  const retry = await request({ action: 'settle', operationId: operationId(80), runId: game.id, version: game.version });
  assert.equal(retry.body.coins, 97);
  assert.equal(retry.body.receipt.cleared, 3);
});

test('频繁换牌再收手，弃牌限额与摸牌成本逐笔生效', async () => {
  const { start, act } = fixture();
  let { body: { game } } = await start();
  game = (await act(game, 'draw')).body.game;
  assert.equal(game.hand.length, 13);
  assert.equal((await act(game, 'draw')).status, 409);
  assert.equal((await act(game, 'play', { ids: [0, 0] })).status, 409);
  game = (await act(game, 'discard', { ids: [80, 68, 74] })).body.game;
  game = (await act(game, 'discard', { ids: [72, 73, 44] })).body.game;
  assert.equal((await act(game, 'discard', { ids: [0] })).status, 409);
  for (let i = 0; i < 6; i += 1) game = (await act(game, 'draw')).body.game;
  game = (await act(game, 'play', { ids: [0, 1] })).body.game;
  const result = await act(game, 'settle');
  assert.equal(result.body.receipt.drawCost, 7);
  assert.equal(result.body.receipt.payout, 2);
  assert.equal(result.body.receipt.net, -25);
  assert.equal(result.body.coins, 35);
});

test('第 24 张付费摸牌可以成功，第 25 张不扣余额', async () => {
  const { start, store, act } = fixture();
  await start();
  await store.transact(row => {
    row.state.mahjong.active.draws = 23;
    row.state.mahjong.active.hand = row.state.mahjong.active.hand.slice(0, 10);
    return { value: row };
  });
  const game = (await store.read()).state.mahjong.active;
  const last = await act(game, 'draw');
  assert.equal(last.body.game.draws, 24);
  const denied = await act(last.body.game, 'draw');
  assert.equal(denied.status, 409);
  assert.equal(denied.body.coins, last.body.coins);
  assert.equal(denied.body.game.hand.length, 11);
});

test('余额不足、并发开局、断线重试、私有数据与超时一次结算', async () => {
  const empty = fixture(19);
  assert.equal((await empty.start()).status, 409);
  const exact = fixture(20);
  const exactGame = (await exact.start()).body.game;
  assert.equal((await exact.act(exactGame, 'draw')).status, 409);
  const { request, kv, store } = fixture();
  const firstOperation = { action: 'start', walletRevision: 0, operationId: operationId(30) };
  const [first, competing] = await Promise.all([
    request(firstOperation),
    request({ ...firstOperation, operationId: operationId(31), token: otherToken }),
  ]);
  assert.equal(first.body.coins, 40);
  assert.equal(competing.status, 409);
  assert.equal(competing.body.game, undefined);
  assert.equal((await request(firstOperation)).body.coins, 40);
  const draw = { action: 'draw', operationId: operationId(32), runId: first.body.game.id, version: 0 };
  const drawn = await request(draw);
  assert.equal((await request(draw)).body.coins, 39);
  assert.equal((await request({ ...draw, operationId: operationId(33) })).status, 409);
  assert.deepEqual((await request({ action: 'status' })).body.game.hand, drawn.body.game.hand);
  const chest = await (await api(treasure, kv, { action: 'sync' })).text();
  assert.equal(JSON.parse(chest).mahjongActive, true);
  assert.doesNotMatch(chest, new RegExp(token));
  assert.equal(JSON.parse(chest).treasure.mahjong, undefined);
  const timedOut = await request({ action: 'status' }, fixtureTime + day);
  assert.equal(timedOut.body.receipt.reason, 'expired');
  const revision = (await store.read()).revision;
  assert.equal((await request({ action: 'status' }, fixtureTime + day + 1)).body.coins, 39);
  assert.equal((await store.read()).revision, revision);
  assert.equal((await request(firstOperation, fixtureTime + day + 1)).body.coins, 39);
  assert.equal((await request(firstOperation, fixtureTime + 8 * day)).status, 409);
  assert.equal((await request({ action: 'start', operationId: operationId(34), token: otherToken,
    walletRevision: (await store.read()).revision }, fixtureTime + 8 * day)).status, 200);
});

test('同一把的三次出牌失败会自动结算，奖金取整并封顶', async () => {
  const kv = memoryKv(100);
  const store = createTreasureStore(kv);
  const hand = [copy(0), copy(0, 1), copy(2), copy(2, 1), copy(4), copy(4, 1)];
  const run = async (input) => operateMahjong(store, { token, ...input }, {
    now: fixtureTime, opening: () => ({ hand, deck: [] }),
  });
  let result = await run({ action: 'start', walletRevision: 0, operationId: operationId(1) });
  for (let n = 0; n < 3; n += 1) {
    const { id, version, hand } = result.body.game;
    result = await run({ action: 'play', runId: id, version, operationId: operationId(n + 2), ids: hand.slice(0, 2).map(entry => entry.id) });
  }
  assert.equal(result.body.receipt.reason, 'failed');
  assert.equal(result.body.receipt.points, 75);
  assert.equal(result.body.coins, 84);
  assert.deepEqual([0, 1, 2, 3].map(cleared => calculateReward(9999, cleared)), [4, 12, 24, 90]);
  assert.equal(calculateReward(610, 3), 62);
});

test('真实牌桌处理器还原 12 张开局并阻止无效凭证', async () => {
  const kv = memoryKv(20);
  assert.equal((await api(mahjong, kv, { action: 'status' })).status, 400);
  const started = await api(mahjong, kv, { action: 'start', walletRevision: 0, operationId: operationId(1), token });
  assert.equal(started.status, 200);
  const { table, game, coins } = await started.json();
  assert.equal(table, 'playing');
  assert.equal(coins, 0);
  assert.equal(game.hand.length, 12);
  assert.ok(game.hand.every(entry => entry.kind === tileKind(entry.id)));
  assert.deepEqual(await (await api(mahjong, kv, { action: 'status', token: otherToken })).json(), { coins: 0, table: 'busy', walletRevision: 1 });
});
