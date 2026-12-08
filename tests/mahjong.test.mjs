import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest as mahjong } from '../server/api/garden/mahjong.js';
import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { dealOpening } from '../server/_shared/mahjong-state.js';
import { createRun, moveRun, publicRun, recordMove, replayRun, scoringContext } from '../tree/mahjong-engine.mjs';
import {
  BALANCED_SCORE_RULES, CURRENT_RULES, DECK_RULES, ECONOMY_RULES, EIGHT_ROUND_RULES, RANDOM_ENHANCEMENT_RULES, SELF_DRAW_RULES, TALENT_RULES, TICKET_ITEM_ID, PROPS,
  bestMeldInHand, blindsFor,
  evaluateMeld, jokerSellValue, listeningOptions, resolvePlaySelection, rewardFor, talentRewardFor, tileKind, waitingTiles,
} from '../tree/mahjong-rules.mjs';

const token = '11111111-1111-4111-8111-111111111111';
const otherToken = '22222222-2222-4222-8222-222222222222';
const fixtureTime = Date.UTC(2026, 11, 6, 12);
const copy = (kind, n = 0, enhance) => ({ id: kind * 4 + n, kind, ...(enhance && { enhance }) });
const operationId = n => `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;

test('新牌局不能退换增益，旧规则仍可重放历史退换', () => {
  const current = createRun(operationId(1), { seed: 5 });
  current.jokers = ['double'];
  const gold = current.gold;
  assert.ok(moveRun(current, { action: 'sell-joker', item: 'double' }).error);
  assert.equal(current.gold, gold);
  assert.deepEqual(current.jokers, ['double']);
  const legacy = createRun(operationId(2), { seed: 5, rulesVersion: 12 });
  legacy.jokers = ['double'];
  assert.equal(moveRun(legacy, { action: 'sell-joker', item: 'double' }).error, undefined);
  assert.equal(legacy.gold, gold + jokerSellValue('double'));
});

test('先摸后打消耗换牌次数，重新载入与服务端重放保留同一张牌', () => {
  const seed = 57;
  const run = createRun(operationId(1), { seed });
  const originalIds = run.hand.map(tile => tile.id);
  const moves = [];
  const peek = { action: 'peek-draw' };
  assert.equal(moveRun(run, peek).error, undefined);
  moves.push(recordMove(peek.action));
  const drawn = run.pendingDraw.id;
  assert.equal(run.discards, 2);
  assert.equal(publicRun(run).hand.at(-1).id, drawn);
  assert.ok(moveRun(run, { action: 'draw' }).error);
  const saved = JSON.parse(JSON.stringify(run));
  const discard = { action: 'finish-draw', ids: [originalIds[0]] };
  assert.equal(moveRun(saved, discard).error, undefined);
  moves.push(recordMove(discard.action, discard));
  assert.equal(saved.pendingDraw, null);
  assert.equal(saved.hand.length, originalIds.length);
  assert.ok(saved.hand.some(tile => tile.id === drawn));
  const replay = replayRun(run.id, seed, moves, { rulesVersion: CURRENT_RULES });
  assert.deepEqual(replay.run.hand, saved.hand);
  assert.deepEqual(replay.run.deck, saved.deck);
  assert.equal(replay.run.discards, saved.discards);
});

test('先摸后打允许使用新牌自摸，选其他短手会被拒绝', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand: wait, deck: [win.id] }) });
  Object.assign(run, { round: 7, cleared: 7 });
  assert.equal(moveRun(run, { action: 'peek-draw' }).error, undefined);
  assert.ok(moveRun(run, { action: 'play', ids: wait.slice(0, 3).map(tile => tile.id) }).error);
  const ids = [...wait.map(tile => tile.id), win.id];
  const result = moveRun(run, { action: 'play', ids });
  assert.equal(result.error, undefined);
  assert.equal(run.lastPlay.family, '川麻胡牌');
  assert.ok(run.lastPlay.selfDrawBonus > 0);
  assert.equal(result.feedback.score, run.lastPlay.score);
  assert.equal(result.feedback.huGold, 4);
  assert.equal(result.feedback.roundGold, 0);
  assert.equal(run.gold, 10);
  assert.equal(run.pendingDraw, null);
});

test('过关反馈将出牌得分和过关积分分别记录', () => {
  const hand = Array.from({ length: 4 }, (_, index) => copy(8, index));
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [] }) });
  const result = moveRun(run, { action: 'play', ids: hand.map(tile => tile.id) });
  assert.equal(result.error, undefined);
  assert.equal(result.feedback.score, run.lastPlay.score);
  assert.equal(result.feedback.huGold, 0);
  assert.equal(result.feedback.roundGold, 9);
  assert.equal(run.gold, 15);
});

test('满手先摸后可从十五张中用新牌整胡，旧规则不接受新动作', () => {
  const hand = [
    ...Array.from({ length: 9 }, (_, kind) => copy(kind)),
    copy(0, 1), copy(1, 1), copy(2, 1), copy(7, 1), copy(18),
  ];
  const win = copy(7, 2);
  const opening = () => ({ hand, deck: [win.id] });
  const run = createRun(operationId(1), { seed: 5, opening });
  Object.assign(run, { round: 7, cleared: 7 });
  assert.equal(moveRun(run, { action: 'peek-draw' }).error, undefined);
  assert.equal(publicRun(run).hand.length, 15);
  const ids = [...hand.filter(tile => tile.kind !== 18).map(tile => tile.id), win.id];
  assert.equal(moveRun(run, { action: 'play', ids }).error, undefined);
  assert.equal(run.lastPlay.family, '川麻胡牌');
  assert.ok(run.lastPlay.selfDrawBonus > 0);
  assert.deepEqual(run.hand.map(tile => tile.kind), [18]);
  const previous = createRun(operationId(2), { seed: 5, opening, rulesVersion: RANDOM_ENHANCEMENT_RULES });
  assert.ok(moveRun(previous, { action: 'peek-draw' }).error);
});

test('听牌建议基于当前余牌，并反映定缺限制', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand: wait, deck: [copy(7, 1).id, copy(20).id] }) });
  Object.assign(run, { round: 2, cleared: 2 });
  const game = publicRun(run);
  const options = listeningOptions(game.hand, game.remaining, scoringContext(game), game.remainingEnhanced);
  assert.ok(options.some(option => option.matches.some(match => match.kind === 7 && match.count === 1)));
  assert.deepEqual(listeningOptions(game.hand, game.remaining, { ...scoringContext(game), huBlocked: true }), []);
});

test('构筑方向和点化三选一使用已生成的候选', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', cleared: 1, gold: 20,
    shop: { jokers: ['lamp', 'terminal', 'hoarder'], tarots: ['gild'],
      enhanceKinds: { gold: [0, 1, 2], jade: [0, 1, 2] }, editIds: [], rerollCost: 3 } });
  assert.equal(moveRun(run, { action: 'choose-route', item: 'pairs' }).error, undefined);
  assert.equal(run.buildRoute, 'pairs');
  assert.ok(moveRun(run, { action: 'choose-route', item: 'runs' }).error);
  assert.ok(moveRun(run, { action: 'edit-tarot', ids: ['gild', 3] }).error);
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['gild', 1] }).error, undefined);
  assert.ok([4, 5, 6, 7].every(id => run.enhancements[id] === 'gold'));
  assert.equal(run.gold, 17);
});

test('牌灵在小铺买下后增加本局每关换牌次数与起手张数', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', cleared: 1, gold: 30,
    shop: { jokers: [], planets: [], tarots: ['gild'], props: ['extraDiscard', 'extraHand'], rerollCost: 3 } });

  assert.equal(moveRun(run, { action: 'buy-prop', item: 'extraDiscard' }).error, undefined);
  assert.equal(run.gold, 30 - PROPS.extraDiscard.cost);
  assert.equal(run.discards, 4);
  assert.equal(publicRun(run).props.extraDiscard, 1);

  assert.equal(moveRun(run, { action: 'buy-prop', item: 'extraHand' }).error, undefined);
  assert.equal(run.gold, 30 - PROPS.extraDiscard.cost - PROPS.extraHand.cost);
  assert.equal(publicRun(run).props.extraHand, 1);
  assert.equal(publicRun(run).handSize, 12);
  // 同一间小铺只卖一件，买过后就不在货架上。
  assert.ok(moveRun(run, { action: 'buy-prop', item: 'extraHand' }).error);

  const hand = [copy(0), copy(0, 1), copy(2), copy(3), copy(4), copy(5),
    copy(6), copy(7), copy(8), copy(9), copy(10), copy(11)];
  const opening = () => ({ hand, deck: [copy(20).id, copy(21).id, copy(22).id] });
  assert.equal(moveRun(run, { action: 'next-round' }, { opening }).error, undefined);
  assert.equal(run.hand.length, 12);
  assert.equal(run.discards, 4);
  assert.equal(moveRun(run, { action: 'play', ids: [0, 1] }).error, undefined);
  assert.equal(run.hand.length, 12);

  Object.assign(run, { phase: 'shop', gold: 50, props: { extraDiscard: 3, extraHand: 2 },
    shop: { jokers: [], planets: [], tarots: [], props: ['extraHand'], rerollCost: 3 } });
  assert.ok(moveRun(run, { action: 'buy-prop', item: 'extraHand' }).error);
  assert.equal(run.gold, 50);
});

test('起手对照只改变每关发牌张数，出牌后仍补回十一张', () => {
  const run = createRun(operationId(1), { seed: 55, experimentalOpeningSize: 13 });
  assert.equal(run.hand.length, 13);
  Object.assign(run, { phase: 'shop', cleared: 1 });
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(run.hand.length, 13);
});

test('一至八筒加三张九筒可推荐十一张清一色，拆散后可推荐八张清一色', () => {
  const hand = [...Array.from({ length: 8 }, (_, index) => copy(9 + index)),
    copy(17), copy(17, 1), copy(17, 2)];
  const context = { rulesVersion: CURRENT_RULES };
  assert.equal(evaluateMeld(hand, context).id, 'qingYiSe');
  const suggestion = bestMeldInHand(hand, context, { huOnly: true });
  assert.equal(suggestion.meld.id, 'qingYiSe');
  assert.deepEqual(suggestion.tiles, hand);
  const incomplete = hand.filter(tile => tile.kind !== 10).concat(copy(17, 3));
  assert.equal(evaluateMeld(incomplete, context), null);
  const short = bestMeldInHand(incomplete, context, { huOnly: true });
  assert.equal(short.tiles.length, 8);
  assert.equal(short.meld.family, '川麻胡牌');
  assert.equal(bestMeldInHand(hand, { ...context, huBlocked: true }, { huOnly: true }), null);
});

test('全选十一张清一色可以直接打出，选多时只打预览中的胡牌组合', () => {
  const hand = [...Array.from({ length: 8 }, (_, index) => copy(9 + index)),
    copy(17), copy(17, 1), copy(17, 2)];
  for (const rulesVersion of [TALENT_RULES, CURRENT_RULES]) {
    const run = createRun(operationId(1), { seed: 5, rulesVersion, opening: () => ({ hand, deck: [] }) });
    Object.assign(run, { round: 3, cleared: 3, elite: true });
    const play = resolvePlaySelection(run.hand, scoringContext(publicRun(run)));
    assert.equal(play.meld.id, 'qingYiSe');
    assert.deepEqual(play.tiles, hand);
    assert.equal(moveRun(run, { action: 'play', ids: play.tiles.map(tile => tile.id) }).error, undefined);
    assert.equal(run.lastPlay.score, play.meld.score);
    assert.deepEqual(run.hand, []);
  }

  const overSelected = [...hand, copy(9, 1)];
  const run = createRun(operationId(2), { seed: 5, opening: () => ({ hand: overSelected, deck: [] }) });
  Object.assign(run, { round: 3, cleared: 3, elite: true });
  const context = scoringContext(publicRun(run));
  const play = resolvePlaySelection(overSelected, context);
  assert.equal(play.meld.id, 'qingYiSe');
  assert.equal(play.tiles.length, 11);
  const ids = play.tiles.map(tile => tile.id);
  assert.equal(moveRun(run, { action: 'play', ids }).error, undefined);
  assert.deepEqual(run.hand, overSelected.filter(tile => !ids.includes(tile.id)));
  assert.equal(run.lastPlay.score, play.meld.score);
  assert.equal(resolvePlaySelection(overSelected, { ...context, huBlocked: true }), null);
});

function memoryKv(coins, tickets = 2) {
  const goods = tickets > 0 ? { [TICKET_ITEM_ID]: tickets } : {};
  const files = new Map([['treasure', JSON.stringify({ revision: 0, state: {
    adopted: true, coins, items: {}, goods, digs: 6, digRefilledAt: fixtureTime,
  } })]]);
  return {
    async get(key) { return files.has(key) ? JSON.parse(files.get(key)) : null; },
    async put(key, value) { files.set(key, value); },
  };
}

function api(handler, kv, operation) {
  return handler({ request: new Request('http://garden.test/', {
    method: 'POST', body: JSON.stringify(operation),
  }), kv });
}

test('新版状态强制关闭所有旧局，保留当前牌局和历史榜单', async () => {
  const kv = memoryKv(20, 1);
  const row = await kv.get('treasure');
  row.state.mahjong = {
    localTickets: [
      { id: operationId(1), token, rulesVersion: 13, seed: 1 },
      { id: operationId(2), token: otherToken, rulesVersion: 12, seed: 2 },
      { id: operationId(3), token: otherToken, rulesVersion: CURRENT_RULES, seed: 3 },
    ],
    topScores: [{ id: operationId(4), points: 500, cleared: 2, totalRounds: 8, settledAt: 1 }],
  };
  await kv.put('treasure', JSON.stringify(row));
  const result = await (await api(mahjong, kv, { action: 'status', token, rulesVersion: CURRENT_RULES })).json();
  assert.equal(result.localResume, undefined);
  const saved = (await kv.get('treasure')).state.mahjong;
  assert.deepEqual(saved.localTickets.map(ticket => ticket.id), [operationId(3)]);
  assert.equal(saved.topScores[0].points, 500);
  assert.equal((await kv.get('treasure')).state.coins, 20);
  const retry = await (await api(mahjong, kv, { action: 'status', token: otherToken, rulesVersion: CURRENT_RULES })).json();
  assert.equal(retry.localResume.id, operationId(3));
});

test('小丑牌计分：筹码×倍率、牌面点数、牌型升级、牌面强化、牌灵与 Boss 规则', () => {
  // 1万+1万 对子：基础 15 + 牌面 (2+2) = 19 筹码，倍率 1 -> 19
  assert.equal(evaluateMeld([copy(0), copy(0, 1)]).score, 19);
  // 1-5万 长顺：基础 65 + 牌面 (2+4+6+8+10=30) = 95，倍率 5 -> 475
  const longRun = [0, 1, 2, 3, 4].map(kind => copy(kind));
  assert.equal(evaluateMeld(longRun).score, 475);
  // 升级长顺到 Lv.2（+35筹 +3倍），带「银杏签」(+50筹 +2倍) 与「一色绸」(+4倍 ×1.4)
  const boosted = evaluateMeld(longRun, { jokers: ['ginkgo', 'silk'], levels: { long: 2 } });
  // chips = 65 + 35 + 30 + 50 = 180; mult = (5 + 3 + 2 + 4) * 1.4 = 19.6; score = Math.round(180 * 19.6) = 3528
  assert.equal(boosted.chips, 180);
  assert.equal(boosted.multiplier, 19.6);
  assert.equal(boosted.score, 3528);

  // 牌面强化：金(+30筹)、红(+4倍)、翠(×1.5倍) + 翡翠匠(每张强化牌×1.4)
  const enhancedPair = [copy(8, 0, 'gold'), copy(8, 1, 'jade')];
  const enhScore = evaluateMeld(enhancedPair, { jokers: ['shiny'] });
  // chips = 15 + (18+18) + 30 = 81; mult = 1 * 1.5 * 1.96 = 2.94 -> 238
  assert.equal(enhScore.chips, 81);
  assert.equal(enhScore.score, Math.round(81 * 1.5 * 1.96));

  // 手气牌（付费加摸）自带 +10 底分，搭配「好运签」增益 +1 倍且 ×1.25 倍
  const paidPair = [{ ...copy(0), paid: true }, copy(0, 1)];
  const paidScore = evaluateMeld(paidPair, { jokers: ['gambler'] });
  // chips = 15 + 4 + 10 = 29; mult = (1 + 1) * 1.25 = 2.5 -> 73
  assert.equal(paidScore.chips, 29);
  assert.equal(paidScore.multiplier, 2.5);
  assert.equal(paidScore.score, 73);

  // Boss 规则：断万局（万字牌面筹码归 0）与重手令（少于 3 张不可出）
  assert.equal(evaluateMeld([copy(0), copy(0, 1)], { boss: 'sealWan' }).chips, 15);
  assert.equal(evaluateMeld([copy(0), copy(0, 1)], { boss: 'minThree' }), null);

  // 推荐一手优先高分牌型
  const best = bestMeldInHand([copy(0), copy(0, 1), copy(0, 2), copy(2), copy(2, 1), copy(15)]);
  assert.equal(best.meld.id, 'pureHouse');
});

test('四川麻将番型：平胡、对对胡、清一色、带幺九、清幺九、将对、清对、七对与龙七对家族', () => {
  // 8 张平胡：123万 + 456筒 + 77条
  const pingHu8 = [copy(0), copy(1), copy(2), copy(12), copy(13), copy(14), copy(24), copy(24, 1)];
  assert.equal(evaluateMeld(pingHu8).id, 'pingHu');

  // 8 张对对胡：111万 + 555筒 + 88条
  const duiDui8 = [copy(0), copy(0, 1), copy(0, 2), copy(13), copy(13, 1), copy(13, 2), copy(25), copy(25, 1)];
  assert.equal(evaluateMeld(duiDui8).id, 'duiDuiHu');

  // 8 张带幺九：123万 + 789筒 + 99条
  const yaoJiu8 = [copy(0), copy(1), copy(2), copy(15), copy(16), copy(17), copy(26), copy(26, 1)];
  assert.equal(evaluateMeld(yaoJiu8).id, 'daiYaoJiu');

  // 8 张将对：222万 + 555筒 + 88条
  const jiangDui8 = [copy(1), copy(1, 1), copy(1, 2), copy(13), copy(13, 1), copy(13, 2), copy(25), copy(25, 1)];
  assert.equal(evaluateMeld(jiangDui8).id, 'jiangDui');

  // 8 张清一色 & 清对 & 清幺九
  const qingYiSe8 = [copy(0), copy(1), copy(2), copy(3), copy(4), copy(5), copy(7), copy(7, 1)];
  assert.equal(evaluateMeld(qingYiSe8).id, 'qingYiSe');
  const qingDui8 = [copy(1), copy(1, 1), copy(1, 2), copy(2), copy(2, 1), copy(2, 2), copy(4), copy(4, 1)];
  assert.equal(evaluateMeld(qingDui8).id, 'qingDui');
  const qingYaoJiu8 = [copy(0), copy(0, 1), copy(0, 2), copy(9), copy(9, 1), copy(9, 2), copy(26), copy(26, 1)];
  assert.equal(evaluateMeld(qingYaoJiu8).id, 'qingYaoJiu');

  // 14 张七对、龙七对、清七对、将七对、清龙七对
  const qiDui = [0, 2, 10, 12, 19, 21, 25].flatMap(k => [copy(k, 0), copy(k, 1)]);
  assert.equal(evaluateMeld(qiDui).id, 'sevenPairs');

  const longQiDui = [...[0, 0, 10, 12, 19, 21, 25].flatMap((k, i) => [copy(k, i < 2 ? i * 2 : 0), copy(k, i < 2 ? i * 2 + 1 : 1)])];
  assert.equal(evaluateMeld(longQiDui).id, 'longQiDui');

  const qingQiDui = [0, 1, 2, 3, 4, 5, 6].flatMap(k => [copy(k, 0), copy(k, 1)]);
  assert.equal(evaluateMeld(qingQiDui).id, 'qingQiDui');

  const jiangQiDui = [1, 4, 7, 10, 13, 16, 19].flatMap(k => [copy(k, 0), copy(k, 1)]);
  assert.equal(evaluateMeld(jiangQiDui).id, 'jiangQiDui');

  const qingLongQiDui = [0, 0, 1, 2, 3, 4, 5].flatMap((k, i) => [copy(k, i < 2 ? i * 2 : 0), copy(k, i < 2 ? i * 2 + 1 : 1)]);
  assert.equal(evaluateMeld(qingLongQiDui).id, 'qingLongQiDui');

  // 推荐一手支持 14 张整胡推荐
  assert.equal(bestMeldInHand(qingLongQiDui).meld.id, 'qingLongQiDui');

  // 13 张听胡
  const counts = Array(27).fill(0);
  counts[6] = 2;
  const wait13 = waitingTiles(qingQiDui.slice(0, 13), counts);
  assert.ok(wait13.matches.some(m => m.kind === 6 && m.meld.id === 'qingQiDui'));
});

test('发牌保底与听口统计', () => {
  let deals = 0;
  const bad = [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15].map(kind => kind * 4);
  const good = [...bad.slice(0, 10), 1];
  const { hand, deck } = dealOpening(tiles => {
    const front = deals++ === 0 ? bad : good;
    return [...front, ...tiles.filter(id => !front.includes(id))];
  });
  assert.equal(deals, 2);
  assert.equal(hand.length, 11);
  assert.equal(deck.length, 97);
  const counts = Array(27).fill(0);
  counts[9] = 3;
  counts[12] = 1;
  counts[14] = 6;
  const hint = waitingTiles([copy(10), copy(11)], counts);
  assert.deepEqual(hint.matches.map(({ kind, count }) => [kind, count]), [[12, 1], [9, 3]]);
  assert.equal(hint.chance, .4);
});

test('当前牌桌可购买入场券，并发开局与放弃按同一张券处理', async () => {
  const kv = memoryKv(100, 0);
  const open = { action: 'start', local: true, rulesVersion: CURRENT_RULES, token };
  assert.equal((await api(mahjong, kv, { ...open, walletRevision: 0, operationId: operationId(1) })).status, 409);
  const synced = await (await api(treasure, kv, { action: 'sync' })).json();
  const bought = await (await api(treasure, kv, { action: 'buy', item: TICKET_ITEM_ID, revision: synced.treasure.revision })).json();
  const second = await (await api(treasure, kv, { action: 'buy', item: TICKET_ITEM_ID, revision: bought.treasure.revision })).json();
  assert.equal(second.treasure.coins, 60);
  assert.equal(second.treasure.goods[TICKET_ITEM_ID], 2);
  assert.equal((await api(treasure, kv, { action: 'use', item: TICKET_ITEM_ID, revision: second.treasure.revision })).status, 400);

  const start = { ...open, walletRevision: second.treasure.revision, operationId: operationId(2) };
  const [a, b] = await Promise.all([api(mahjong, kv, start), api(mahjong, kv, { ...start, operationId: operationId(3) })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const started = await (a.status === 200 ? a : b).json();
  assert.equal(started.tickets, 1);
  const chest = await (await api(treasure, kv, { action: 'sync' })).text();
  assert.equal(JSON.parse(chest).mahjongActive, true);
  assert.doesNotMatch(chest, new RegExp(token));
  assert.equal(JSON.parse(chest).treasure.mahjong, undefined);

  const abandoned = await (await api(mahjong, kv, { action: 'restart', local: true, rulesVersion: CURRENT_RULES,
    token, operationId: operationId(4), runId: started.localStart.id })).json();
  assert.equal(abandoned.coins, 60);
  assert.equal(abandoned.tickets, 1);
  assert.equal(abandoned.receipt, undefined);
  assert.equal((await (await api(treasure, kv, { action: 'sync' })).json()).mahjongActive, false);
});

test('历史牌局不占用牌桌，旧客户端和旧凭证均不能再结算', async () => {
  const kv = memoryKv(20, 1);
  const row = await kv.get('treasure');
  const oldId = operationId(1);
  row.state.mahjong = {
    active: { id: operationId(4), token: otherToken, points: 120 },
    localTickets: [{ id: oldId, token, rulesVersion: ECONOMY_RULES, seed: 5 }],
    topScores: [{ id: operationId(5), points: 1000, cleared: 4, settledAt: fixtureTime, totalRounds: 5 }],
    talents: { points: 12 },
  };
  await kv.put('treasure', JSON.stringify(row));

  const stale = { action: 'settle', local: true, rulesVersion: ECONOMY_RULES, token,
    runId: oldId, operationId: operationId(6), moves: [] };
  assert.equal((await api(mahjong, kv, stale)).status, 410);
  assert.equal((await api(mahjong, kv, { ...stale, rulesVersion: CURRENT_RULES })).status, 410);
  assert.equal((await api(mahjong, kv, { action: 'status', token, rulesVersion: EIGHT_ROUND_RULES })).status, 410);
  const cleaned = await kv.get('treasure');
  assert.deepEqual(cleaned.state.mahjong.localTickets, []);
  assert.equal(cleaned.state.mahjong.active, undefined);
  assert.equal(cleaned.state.coins, row.state.coins);
  assert.equal((await (await api(treasure, kv, { action: 'sync' })).json()).mahjongActive, false);

  const status = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token })).json();
  assert.equal(status.table, 'open');
  assert.equal(status.localResume, undefined);
  assert.equal(status.coins, 20);
  assert.equal(status.talents.points, 12);
  assert.equal(status.topScores[0].points, 1000);
  const started = await api(mahjong, kv, { action: 'start', local: true, rulesVersion: CURRENT_RULES,
    token, walletRevision: status.walletRevision, operationId: operationId(7) });
  assert.equal(started.status, 200);
  assert.equal((await started.json()).localStart.rulesVersion, CURRENT_RULES);
  assert.deepEqual((await kv.get('treasure')).state.mahjong.localTickets.map(ticket => ticket.id), [operationId(7)]);
});

test('定缺检查未选手牌，清缺后可按牌墙等张加摸自摸', () => {
  const wait = [copy(9), copy(10), copy(11), copy(3), copy(4), copy(15), copy(15, 1)];
  const win = copy(2);
  const missing = copy(19);
  const run = createRun(operationId(1), {
    seed: 5,
    opening: () => ({
      hand: [...wait, copy(0), copy(1), copy(13), missing],
      deck: [copy(6).id, win.id],
    }),
  });
  Object.assign(run, { round: 2, cleared: 2, boss: 'missingSuit', openingStep: 'exchange' });

  assert.deepEqual(blindsFor(CURRENT_RULES).map(blind => blind.target), [260, 660, 1320, 2450, 4200, 6600, 10000, 15600]);
  assert.equal(moveRun(run, { action: 'skip-exchange' }).error, undefined);
  assert.equal(moveRun(run, { action: 'choose-suit', item: 2 }).error, undefined);
  assert.equal(evaluateMeld([...wait, win], scoringContext(run)), null);
  assert.equal(moveRun(run, { action: 'discard', ids: [missing.id] }).error, undefined);
  assert.equal(run.discards, 2);
  const game = publicRun(run);
  const forecast = waitingTiles(wait, game.remaining, scoringContext(game), game.remainingEnhanced, { paid: true });
  assert.deepEqual(forecast.matches.map(match => match.kind), [win.kind]);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  assert.equal(moveRun(run, { action: 'play', ids: [...wait, win].map(tile => tile.id) }).error, undefined);
  assert.equal(run.roundPoints, forecast.matches[0].meld.score);
  assert.equal(run.selfDrawUsed, true);
  assert.equal(run.plays, 3);
});

test('自摸使用本手最后一次加摸的牌，每关只触发一次，额外分封顶', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const opening = () => ({ hand: wait, deck: [win.id, copy(20).id] });
  const start = rulesVersion => createRun(operationId(1), { seed: 5, rulesVersion, opening, talentLevels: { draw: 1 } });
  for (const [rulesVersion, round] of [[TALENT_RULES, 2], [CURRENT_RULES, 1]]) {
    const run = start(rulesVersion);
    run.round = round;
    assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
    assert.equal(evaluateMeld(run.hand, scoringContext(run)).selfDrawBonus, undefined);
  }
  const run = start(SELF_DRAW_RULES);
  Object.assign(run, { round: 2, cleared: 2, levels: { qingYiSe: 3 } });
  const forecast = publicRun(run);
  const waitScores = waitingTiles(wait, forecast.remaining, scoringContext(forecast), forecast.remainingEnhanced);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  assert.equal(run.hand.at(-1).paid, undefined);
  const context = scoringContext(publicRun(run));
  const base = evaluateMeld(run.hand, { ...context, selfDrawAvailable: false });
  const meld = evaluateMeld(run.hand, context);
  assert.equal(meld.selfDrawBonus, 120);
  assert.equal(meld.score, base.score + 120);
  assert.equal(waitScores.matches.find(match => match.kind === win.kind).meld.score, meld.score);
  assert.equal(evaluateMeld([wait.at(-1), win], context).selfDrawBonus, undefined);
  assert.equal(evaluateMeld([...wait, copy(7, 2)], context).selfDrawBonus, undefined);
  assert.equal(moveRun(run, { action: 'play', ids: run.hand.map(tile => tile.id) }).error, undefined);
  assert.equal(run.lastPlay.score, meld.score);
  assert.equal(run.selfDrawUsed, true);
  assert.equal(evaluateMeld([...wait, win], scoringContext(run, win.id)).selfDrawBonus, undefined);
  assert.equal(moveRun(run, { action: 'next-round' }, { opening }).error, undefined);
  assert.equal(run.selfDrawUsed, false);

  const redrawn = start(CURRENT_RULES);
  redrawn.round = 2;
  assert.equal(moveRun(redrawn, { action: 'draw' }).error, undefined);
  assert.equal(moveRun(redrawn, { action: 'draw' }).error, undefined);
  assert.equal(evaluateMeld([...wait, win], scoringContext(redrawn)).selfDrawBonus, undefined);

  const current = start(CURRENT_RULES);
  Object.assign(current, { round: 2, cleared: 2, levels: { pingHu: 3 } });
  assert.equal(moveRun(current, { action: 'draw' }).error, undefined);
  const currentContext = scoringContext(publicRun(current));
  const currentScore = evaluateMeld(current.hand, currentContext);
  const currentBase = evaluateMeld(current.hand, { ...currentContext, selfDrawAvailable: false });
  assert.equal(currentScore.score, Math.round(currentBase.chips * currentBase.actualMultiplier * 2));
  assert.equal(currentScore.selfDrawCapped, false);
  assert.ok(currentScore.selfDrawBonus > 120);
});

test('八关本地入场可重试，按服务端重放结算且同一张入场券只入账一次', async () => {
  const kv = memoryKv(20, 1);
  const start = { action: 'start', local: true, rulesVersion: CURRENT_RULES, token,
    operationId: operationId(1), walletRevision: 0 };
  const opened = await (await api(mahjong, kv, start)).json();
  const retried = await (await api(mahjong, kv, start)).json();
  assert.equal(opened.tickets, 0);
  assert.deepEqual(retried.localStart, opened.localStart);
  const run = createRun(start.operationId, { seed: opened.localStart.seed });
  const moves = [];
  for (let step = 0; step < 4 && run.phase === 'playing'; step += 1) {
    const suggestion = bestMeldInHand(run.hand, scoringContext(run));
    if (!suggestion) break;
    const ids = suggestion.tiles.map(tile => tile.id);
    const result = moveRun(run, { action: 'play', ids });
    assert.equal(result.error, undefined);
    moves.push(recordMove('play', { ids }));
    if (result.reason) break;
  }
  assert.ok(run.points > 0);
  const settle = { action: 'settle', local: true, token, rulesVersion: CURRENT_RULES, runId: run.id,
    operationId: operationId(2), points: 999999, cleared: 8, moves };
  assert.equal((await api(mahjong, kv, { ...settle, moves: [[999, null]] })).status, 400);
  const settled = await (await api(mahjong, kv, settle)).json();
  const duplicate = await (await api(mahjong, kv, { ...settle, operationId: operationId(3) })).json();
  assert.equal(settled.receipt.points, run.points);
  assert.equal(settled.receipt.cleared, run.cleared);
  assert.equal(settled.receipt.totalRounds, 8);
  assert.equal(settled.coins, 20 + rewardFor(run));
  assert.equal(duplicate.coins, settled.coins);
  assert.deepEqual(duplicate.receipt, settled.receipt);
});

test('新版第六关起发天赋点，通关时每五积分换一点', () => {
  const version = { rulesVersion: CURRENT_RULES };
  assert.deepEqual(talentRewardFor({ ...version, cleared: 1, gold: 60 }), { base: 0, eliteBonus: 0, total: 0 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 5, gold: 30 }), { base: 0, eliteBonus: 0, total: 0 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 6, gold: 60 }), { base: 1, eliteBonus: 0, total: 1 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 7, gold: 60 }), { base: 3, eliteBonus: 0, total: 3 });
  const cleared = { ...version, cleared: 8, gold: 37, roundResults: [{}, {}, {}, { target: 2940 }] };
  assert.deepEqual(talentRewardFor({ ...cleared, cleared: 4 }), { base: 0, eliteBonus: 1, total: 1 });
  assert.deepEqual(talentRewardFor(cleared), { base: 5, eliteBonus: 1, goldExchange: { gold: 37, points: 7 }, total: 13 });
  assert.deepEqual(talentRewardFor({ ...cleared, gold: 60 }),
    { base: 5, eliteBonus: 1, goldExchange: { gold: 60, points: 12 }, total: 18 });
  assert.deepEqual(talentRewardFor({ ...cleared, rulesVersion: DECK_RULES }), { base: 8, eliteBonus: 1, total: 9 });
  assert.deepEqual(talentRewardFor({ rulesVersion: SELF_DRAW_RULES, cleared: 5, gold: 30 }),
    { base: 4, bonus: 3, total: 7 });
  assert.equal(talentRewardFor({ rulesVersion: EIGHT_ROUND_RULES, cleared: 5, gold: 30 }), null);
});

test('新版沙币奖励随已过关的超额得分增长，分红只在第五关收手或通关时生效', () => {
  const roundResults = blindsFor(CURRENT_RULES).map(({ target }) => ({ score: target, target }));
  const run = { rulesVersion: CURRENT_RULES, phase: 'shop', cleared: 5,
    roundResults: roundResults.slice(0, 5), talentLevels: { dividend: 3 } };
  assert.equal(rewardFor(run), 34);
  const firstTarget = run.roundResults[0].target;
  run.roundResults[0] = { score: firstTarget * 2, target: firstTarget };
  assert.equal(rewardFor(run), 44);
  assert.equal(rewardFor({ ...run, phase: 'playing' }), 42);
  assert.equal(rewardFor({ ...run, cleared: 8, roundResults }), 95);
  assert.equal(rewardFor({ ...run, cleared: 8, roundResults: roundResults.map(entry => ({ ...entry, score: entry.target * 20 })) }), 200);
  assert.equal(rewardFor({ ...run, rulesVersion: SELF_DRAW_RULES, cleared: 8, roundResults }), 55);
});

test('终局锁定通关后可直接结算，或继续记分并按最终余额结算', () => {
  const hand = [0, 1, 2].flatMap(kind => [copy(kind), copy(kind, 1)]);
  const deck = Array.from({ length: 13 }, (_, index) => copy(index + 9).id);
  const rounds = blindsFor(CURRENT_RULES);
  const target = rounds.at(-1).target;
  const playPair = (run, kind) => moveRun(run, { action: 'play', ids: [copy(kind).id, copy(kind, 1).id] });
  const finalRun = (rulesVersion, plays) => {
    const run = createRun(operationId(1), { seed: 5, rulesVersion, opening: () => ({ hand, deck }) });
    const roundResults = rounds.slice(0, -1).map(({ target }) => ({ target, score: target }));
    const previousPoints = roundResults.reduce((sum, round) => sum + round.score, 0);
    return Object.assign(run, { round: 7, cleared: 7, roundResults, roundPoints: target - 1,
      points: previousPoints + target - 1, gold: 35, levels: { pair: 10 }, plays });
  };

  const run = finalRun(CURRENT_RULES, 3);
  assert.equal(playPair(run, 0).reason, undefined);
  assert.equal(run.phase, 'final-choice');
  assert.equal(run.cleared, 8);
  assert.equal(run.plays, 2);
  assert.equal(run.deck.length, deck.length);
  assert.ok(moveRun(run, { action: 'draw' }).error);
  assert.equal(moveRun(run, { action: 'settle' }).reason, 'cleared');
  const firstPayout = rewardFor(run);
  const firstTotal = run.points;

  assert.equal(moveRun(run, { action: 'continue-final' }).error, undefined);
  assert.equal(run.phase, 'playing');
  assert.equal(run.hand.length, 11);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  assert.equal(playPair(run, 1).reason, undefined);
  assert.equal(run.points, firstTotal + run.lastPlay.score);
  assert.equal(run.roundResults.at(-1).score, run.roundPoints);
  assert.ok(rewardFor(run) > firstPayout);
  assert.equal(talentRewardFor(run).goldExchange.points, 6);
  assert.equal(moveRun(run, { action: 'settle' }).reason, 'cleared');
  assert.equal(playPair(run, 2).reason, 'cleared');
  assert.equal(run.roundResults.length, 8);
  assert.equal(run.cleared, 8);
  assert.equal(run.plays, 0);

  assert.equal(playPair(finalRun(CURRENT_RULES, 1), 0).reason, 'cleared');
  assert.equal(playPair(finalRun(BALANCED_SCORE_RULES, 3), 0).reason, 'cleared');
});

test('开局点化保留同种子牌墙，免费刷新与符箓减免各自消耗天赋次数', () => {
  const seed = 5;
  const plain = createRun(operationId(1), { seed, rulesVersion: RANDOM_ENHANCEMENT_RULES });
  const run = createRun(operationId(2), { seed, rulesVersion: RANDOM_ENHANCEMENT_RULES,
    talentLevels: { shop: 1, capital: 2, opening: 3, tarot: 2 } });
  assert.deepEqual(run.hand.map(tile => tile.id), plain.hand.map(tile => tile.id));
  assert.deepEqual(run.deck, plain.deck);
  assert.deepEqual(publicRun(run).enhancedCounts, { gold: 3, ruby: 3, jade: 0, bamboo: 0 });
  assert.equal(run.gold, 10);
  Object.assign(run, { phase: 'shop', shop: { tarots: ['gild'], rerollCost: 3 } });
  assert.equal(publicRun(run).shop.rerollCost, 0);
  assert.equal(publicRun(run).shop.tarotDiscount, 2);
  assert.ok(moveRun(run, { action: 'edit-tarot', ids: ['gild', 0] }).error);
  const shuffleItems = kinds => [...kinds].sort((a, b) => b - a);
  assert.equal(moveRun(run, { action: 'buy-tarot', item: 'gild' }, { shuffleItems }).error, undefined);
  assert.ok([104, 105, 106, 107].every(id => run.enhancements[id] === 'gold'));
  assert.equal(run.gold, 9);
  assert.equal(publicRun(run).shop.tarotDiscount, 0);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.gold, 9);
  assert.equal(run.shop.tarots.length, 3);
  assert.equal(publicRun(run).shop.rerollCost, 3);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.gold, 6);
  assert.equal(publicRun(run).shop.rerollCost, 4);
});

test('改牌保留实体编号，删牌和染牌在后续牌墙生效', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', gold: 40,
    shop: { tarots: ['dye', 'bone', 'banish'], editIds: [0, 4, 8], editKinds: [0, 1, 2] } });
  assert.ok(moveRun(run, { action: 'edit-tarot', ids: ['dye', 1, 0, 0, 8] }).error);
  assert.equal(run.gold, 40);
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['dye', 1, 0, 4, 8] }).error, undefined);
  assert.deepEqual(publicRun(run).deckTiles.filter(tile => [0, 4, 8].includes(tile.id)).map(tile => tile.kind), [9, 10, 11]);
  run.shop.editIds = [0, 4, 8];
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['bone', 12, 0, 4] }).error, undefined);
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['banish', 2] }).error, undefined);
  assert.equal(publicRun(run).deckSize, 102);
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  const table = publicRun(run);
  assert.equal(table.remaining.reduce((sum, count) => sum + count, 0) + table.hand.length, 102);
  assert.equal(table.remaining[12] + table.hand.filter(tile => tile.kind === 12).length, 6);
});

test('旧版翻牌操作无法重放，正常加摸自摸仍翻倍并返还胡牌积分', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const run = createRun(operationId(1), { seed: 5,
    opening: () => ({ hand: wait, deck: [win.id, copy(25).id] }) });
  Object.assign(run, { round: 3, cleared: 3, discards: 0 });
  assert.equal(replayRun(run.id, 5, [[12, wait.map(tile => tile.id)]], { rulesVersion: CURRENT_RULES }), null);
  assert.equal(replayRun(run.id, 5, [[13, win.id]], { rulesVersion: CURRENT_RULES }), null);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  const selected = [...wait, run.hand.at(-1)];
  const ordinary = evaluateMeld(selected, { ...scoringContext(run), selfDrawAvailable: false });
  assert.equal(moveRun(run, { action: 'play', ids: selected.map(tile => tile.id) }).error, undefined);
  assert.equal(run.lastPlay.score, ordinary.score * 2);
  assert.equal(run.gold, 9);
});

test('满手后可继续付费加摸，指定弃牌且保留普通换牌次数', () => {
  const hand = Array.from({ length: 11 }, (_, kind) => copy(kind));
  const deck = [11, 12, 13, 14, 15].map(kind => copy(kind).id);
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck }) });
  Object.assign(run, { round: 2, gold: 13 });
  for (let i = 0; i < 3; i += 1) {
    assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  }
  assert.equal(run.hand.length, 14);
  assert.ok(moveRun(run, { action: 'draw' }).error);
  assert.ok(moveRun(run, { action: 'draw', ids: [deck[3]] }).error);
  assert.equal(run.gold, 7);
  assert.equal(moveRun(run, { action: 'draw', ids: [hand[0].id] }).error, undefined);
  assert.equal(run.hand.length, 14);
  assert.equal(run.hand.some(tile => tile.id === hand[0].id), false);
  assert.equal(run.hand.at(-1).id, deck[3]);
  assert.equal(run.hand.at(-1).paid, true);
  assert.equal(run.selfDrawTileId, deck[3]);
  assert.equal(run.discards, 3);
  assert.equal(run.gold, 3);
  assert.ok(moveRun(run, { action: 'draw', ids: [hand[1].id] }).error);
  assert.equal(run.hand.some(tile => tile.id === hand[1].id), true);
  run.gold = 4;
  assert.equal(moveRun(run, { action: 'draw', ids: [hand[1].id] }).error, undefined);
  assert.equal(run.roundDraws, 5);
  assert.equal(run.gold, 0);
  assert.equal(run.selfDrawTileId, deck[4]);
});

test('停用的免费亮听天赋只退回一次升级点数', async () => {
  const kv = memoryKv(20, 1);
  const row = await kv.get('treasure');
  row.state.mahjong = { talents: { points: 10, levels: { listen: 2, draw: 1 } } };
  await kv.put('treasure', JSON.stringify(row));
  const status = { action: 'status', rulesVersion: CURRENT_RULES, token };
  const first = await (await api(mahjong, kv, status)).json();
  const second = await (await api(mahjong, kv, status)).json();
  assert.equal(first.talents.points, 100);
  assert.equal(first.talents.levels.listen, undefined);
  assert.equal(first.talents.levels.draw, 1);
  assert.deepEqual(second.talents, first.talents);
  assert.equal(second.walletRevision, first.walletRevision);
});

test('听用和隔山顺参与实际成牌，五张小胡遵守定缺', () => {
  const version = { rulesVersion: CURRENT_RULES };
  assert.equal(evaluateMeld([copy(0), copy(1), copy(26)], { ...version, jokers: ['wildcard'], wildKind: 26 }).id, 'sequence');
  assert.equal(evaluateMeld([copy(0), copy(2), copy(4)], { ...version, jokers: ['gapRun'] }).id, 'sequence');
  const small = [copy(0), copy(1), copy(2), copy(13), copy(13, 1)];
  assert.equal(evaluateMeld(small, { ...version, jokers: ['smallHu'] }).id, 'pingHu');
  assert.equal(evaluateMeld(small, { ...version, jokers: ['smallHu'], huBlocked: true }), null);
});

test('天赋在指定关卡生效，免费加摸无手气标记，胡牌精通每关只触发一次', () => {
  const talentLevels = { draw: 3, discard: 3, hu: 3 };
  const kinds = [0, 1, 2, 3, 4, 5, 9, 10, 11, 13];
  const tiles = [...kinds.map(kind => copy(kind)), copy(13, 1)];
  const opening = () => ({ hand: tiles, deck: [copy(18).id, copy(19).id, copy(20).id] });
  const run = createRun(operationId(1), { seed: 5, opening, talentLevels });
  const baseline = createRun(operationId(1), { seed: 5, opening });
  for (const round of [0, 1]) {
    run.round = round;
    assert.equal(publicRun(run).nextDrawCost, 1);
    assert.deepEqual(evaluateMeld(tiles, scoringContext(run)), evaluateMeld(tiles, scoringContext(baseline)));
  }
  run.round = 2;
  assert.equal(publicRun(run).nextDrawCost, 0);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  assert.equal(run.talentDrawsLeft, 2);
  assert.equal(run.gold, 6);
  assert.equal(run.hand.at(-1).paid, undefined);
  assert.equal(publicRun(run).nextDrawCost, 2);
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  assert.equal(run.talentDrawsLeft, 2);
  assert.equal(run.gold, 4);
  assert.equal(run.hand.at(-1).paid, true);

  const shortHu = tiles.filter(tile => [0, 1, 2, 9, 10, 11, 13].includes(tile.kind));
  assert.equal(evaluateMeld(shortHu, scoringContext(run)).talentChips, 50);
  const scored = evaluateMeld(tiles, scoringContext(run));
  assert.equal(scored.talentChips, 50);
  assert.equal(moveRun(run, { action: 'play', ids: tiles.map(tile => tile.id) }).error, undefined);
  assert.equal(run.lastPlay.score, scored.score);
  assert.equal(evaluateMeld(tiles, scoringContext(run)).talentChips, undefined);

  for (const [round, expected] of [[2, 4], [3, 3], [4, 4], [5, 4], [6, 3]]) {
    Object.assign(run, { round, phase: 'shop', openingStep: null });
    assert.equal(moveRun(run, { action: 'next-round' }, { opening }).error, undefined);
    assert.equal(run.discards, expected);
    assert.equal(evaluateMeld(tiles, scoringContext(run)).talentChips, 50);
  }
});

test('两位访客只能买到同一阶一次，已开的牌局保留其天赋快照', async () => {
  const kv = memoryKv(20, 2);
  const row = await kv.get('treasure');
  row.state.mahjong = { talents: { points: 100 } };
  await kv.put('treasure', JSON.stringify(row));
  const start = { action: 'start', local: true, rulesVersion: CURRENT_RULES, token,
    operationId: operationId(1), walletRevision: 0 };
  const first = await (await api(mahjong, kv, start)).json();
  assert.equal(first.localStart.talentLevels.draw, 0);
  const purchase = { action: 'upgrade-talent', rulesVersion: CURRENT_RULES, token,
    operationId: operationId(2), item: 'draw', expectedLevel: 0 };
  const responses = await Promise.all([
    api(mahjong, kv, purchase),
    api(mahjong, kv, { ...purchase, token: otherToken, operationId: operationId(3) }),
  ]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  const winning = responses[0].status === 200 ? purchase : { ...purchase, token: otherToken, operationId: operationId(3) };
  const retry = await (await api(mahjong, kv, winning)).json();
  assert.deepEqual(retry.talentUpgrade, { item: 'draw', level: 1 });
  assert.equal(retry.talents.points, 70);
  const resume = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token })).json();
  assert.equal(resume.talents.levels.draw, 1);
  assert.deepEqual(resume.localResume, first.localStart);
  const newRun = await (await api(mahjong, kv, { ...start, token: otherToken,
    operationId: operationId(4), walletRevision: resume.walletRevision })).json();
  assert.equal(newRun.localStart.talentLevels.draw, 1);
  const oldClient = await api(mahjong, kv, { action: 'status', rulesVersion: EIGHT_ROUND_RULES, token: otherToken });
  assert.equal(oldClient.status, 410);
  assert.equal((await oldClient.json()).localResume, undefined);
  const abandoned = await (await api(mahjong, kv, { action: 'restart', local: true, rulesVersion: CURRENT_RULES,
    token: otherToken, runId: newRun.localStart.id, operationId: operationId(5) })).json();
  assert.equal(abandoned.talents.points, 70);
  const snapshot = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token: otherToken })).json();
  assert.equal(snapshot.localResume, undefined);
});

test('按服务端重放结算前两关的牌局，历史八关榜只读', async () => {
  const scoringJokers = ['ginkgo', 'double', 'clay', 'silk', 'grandmaster'];
  let completed;
  for (let seed = 1; seed <= 32 && !completed; seed += 1) {
    const run = createRun(operationId(1), { seed });
    const moves = [];
    while (run.cleared < 2) {
      if (run.phase === 'shop') {
        const item = run.shop.jokers.find(id => scoringJokers.includes(id));
        if (item) {
          assert.equal(moveRun(run, { action: 'buy-joker', item }).error, undefined);
          moves.push(recordMove('buy-joker', { item }));
        }
        assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
        moves.push(recordMove('next-round'));
      }
      const suggestion = bestMeldInHand(run.hand, scoringContext(run));
      if (!suggestion) break;
      const ids = suggestion.tiles.map(tile => tile.id);
      const result = moveRun(run, { action: 'play', ids });
      assert.equal(result.error, undefined);
      moves.push(recordMove('play', { ids }));
      if (result.reason) break;
    }
    if (run.cleared === 2) completed = { seed, run, moves };
  }
  assert.ok(completed, '至少一副固定种子的牌能通过前两关');
  const kv = memoryKv(20, 0);
  const row = await kv.get('treasure');
  row.state.mahjong = {
    localTickets: [
      { id: operationId(1), token, rulesVersion: CURRENT_RULES, seed: completed.seed },
      { id: operationId(2), token: otherToken, rulesVersion: EIGHT_ROUND_RULES, seed: completed.seed },
    ],
    topScores: [{ id: operationId(8), points: 5, cleared: 1, settledAt: fixtureTime, totalRounds: 8 }],
  };
  await kv.put('treasure', JSON.stringify(row));
  const settle = { action: 'settle', local: true, rulesVersion: CURRENT_RULES, token,
    runId: operationId(1), operationId: operationId(3), moves: completed.moves, gold: 9999, cleared: 8 };
  const oldStatus = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token: otherToken })).json();
  assert.equal(oldStatus.localResume, undefined);
  const previous = await api(mahjong, kv, { ...settle, rulesVersion: EIGHT_ROUND_RULES, token: otherToken,
    runId: operationId(2), operationId: operationId(4) });
  assert.equal(previous.status, 410);
  const current = await (await api(mahjong, kv, settle)).json();
  const expected = talentRewardFor(completed.run);
  assert.equal(expected.total, 0);
  assert.deepEqual(current.receipt.talentReward, expected);
  assert.equal(current.talents.points, expected.total);
  assert.equal(current.eightRoundScores.length, 2);
  assert.equal(current.eightRoundScores[1].points, 5);
  const repeat = await (await api(mahjong, kv, { ...settle, operationId: operationId(5) })).json();
  assert.deepEqual(repeat.receipt, current.receipt);
  assert.deepEqual(repeat.talents, current.talents);
});
