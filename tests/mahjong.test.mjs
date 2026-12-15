import assert from 'node:assert/strict';
import test from 'node:test';
import { onFreeRequest as freeMahjong, onRecordsRequest as onRecords, onRequest as mahjong } from '../server/api/garden/mahjong.js';
import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { dealOpening } from '../server/_shared/mahjong-state.js';
import { createRun, moveRun, publicRun, recordMove, replayRun, scoringContext } from '../tree/mahjong-engine.mjs';
import {
  BLINDS, CURRENT_RULES, DISCARDS_PER_ROUND, HAND_LIMIT, HU_GOLD, HU_TIERS, STARTING_GOLD, TICKET_ITEM_ID,
  bestMeldInHand, evaluateMeld, listeningOptions, resolvePlaySelection, rewardFor, tileKind, TAROTS, waitingTiles, wealthBookEffects,
} from '../tree/mahjong-rules.mjs';

const token = '11111111-1111-4111-8111-111111111111';
const fixtureTime = Date.UTC(2026, 11, 6, 12);
const copy = (kind, n = 0, enhance) => ({ id: kind * 4 + n, kind, ...(enhance && { enhance }) });
const operationId = n => `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;

test('新版相思引摸打只额外取第一张同种实体牌，旧牌局按开局规则摸牌', () => {
  const versions = [
    { rulesVersion: CURRENT_RULES, companions: [49], remaining: [52, 53, 50, 51] },
    { rulesVersion: 33, companions: [49, 50, 51], remaining: [52, 53] },
  ];
  for (const { rulesVersion, companions, remaining } of versions) {
    const hand = Array.from({ length: 11 }, (_, kind) => copy(kind));
    const run = createRun('matching-peek', { seed: 7, rulesVersion,
      opening: () => ({ hand, deck: [48, 52, 49, 53, 50, 51] }) });
    run.props = { matchingDraw: 1 };
    run.enhancements[49] = 'gold';
    const result = moveRun(run, { action: 'peek-draw' });
    assert.ok(result.notice.startsWith(`相思引 · 摸进 ${companions.length + 1} 张`));
    assert.deepEqual(run.deck, remaining);
    assert.deepEqual(run.recentIds, [48, ...companions]);
    assert.equal(publicRun(run).hand.length, hand.length + companions.length + 1);
    assert.equal(run.discards, DISCARDS_PER_ROUND - 1);
    assert.equal(run.hand.find(tile => tile.id === 49).enhance, 'gold');
    assert.deepEqual(scoringContext(run).selfDrawCompanionIds, companions);
    assert.equal(moveRun(run, { action: 'finish-draw', ids: [0] }).error, undefined);
    assert.equal(run.hand.length, hand.length + companions.length);
    assert.ok(run.hand.some(tile => tile.id === 48));
  }
});

test('相思引配合三选一以选中的牌为准，同牌加摸只扣一次费用', () => {
  const hand = Array.from({ length: 11 }, (_, kind) => copy(kind));
  const run = createRun('matching-pick', { seed: 7, opening: () => ({ hand, deck: [48, 52, 56, 53, 49, 54] }) });
  run.props = { matchingDraw: 1, pickThree: 1 };
  assert.equal(moveRun(run, { action: 'paid-draw' }).error, undefined);
  assert.deepEqual(run.pendingPick.tiles.map(tile => tile.id), [48, 52, 56]);
  assert.match(moveRun(run, { action: 'pick-draw', ids: [52] }).notice, /相思引.*2 张/);
  assert.deepEqual(run.recentIds, [52, 53]);
  assert.deepEqual(run.deck, [49, 54, 48, 56]);
  assert.equal(run.gold, STARTING_GOLD - 1);
  assert.deepEqual(run.hand.slice(-2).map(tile => tile.paid), [true, true]);
});

test('长明匣优先消耗带入额度，只把本关新额度带过一关', () => {
  const opening = () => ({
    hand: [copy(0), copy(0, 1), copy(1), copy(2)],
    deck: [20, 24, 28, 32, 36, 40, 44, 48, 52],
  });
  const run = createRun('carry-discards', { seed: 7, opening });
  run.props = { carryDiscards: 1, extraDiscard: 1 };
  run.discards = DISCARDS_PER_ROUND + 1;
  const clear = current => {
    current.roundPoints = BLINDS[current.round].target - 1;
    assert.equal(moveRun(current, { action: 'play', ids: [0, 1] }).error, undefined);
  };
  clear(run);
  assert.equal(run.nextRoundCarry, 4);
  assert.equal(moveRun(run, { action: 'next-round' }, { opening }).error, undefined);
  assert.equal(run.discards, 8);
  assert.equal(scoringContext(publicRun(run)).untouchedRound, true);

  const resumed = JSON.parse(JSON.stringify(run));
  assert.equal(moveRun(resumed, { action: 'peek-draw' }).error, undefined);
  assert.equal(resumed.carriedDiscards, 3);
  assert.equal(moveRun(resumed, { action: 'finish-draw', ids: [resumed.pendingDraw.id] }).error, undefined);
  assert.equal(moveRun(resumed, { action: 'discard', ids: [4] }).error, undefined);
  assert.equal(resumed.carriedDiscards, 2);
  assert.equal(scoringContext(publicRun(resumed)).untouchedRound, false);
  clear(resumed);
  assert.equal(resumed.nextRoundCarry, 4);
  assert.equal(moveRun(resumed, { action: 'next-round' }, { opening }).error, undefined);
  assert.equal(resumed.discards, 8);
  assert.equal(resumed.carriedDiscards, 4);

  const final = createRun('no-carry-after-final', { seed: 7, opening });
  final.props = { carryDiscards: 1 };
  final.round = final.cleared = BLINDS.length - 1;
  clear(final);
  assert.equal(final.phase, 'final-choice');
  assert.equal(publicRun(final).nextRoundCarry, 0);
});

test('怀璧诀只按余牌中的同牌对子加一次倍率，并与落尘符叠加', () => {
  const tiles = [copy(0), copy(0, 1)];
  const kept = [copy(5), copy(5, 1), copy(6), copy(6, 1)];
  const context = { jokers: ['heldPair'], tarotTriggers: { dustSeal: [5] } };
  const scored = evaluateMeld(tiles, { ...context, hand: [...tiles, ...kept] });
  assert.equal(scored.multiplier, 3);
  assert.ok(scored.multParts.includes('怀璧诀(2)'));
  assert.ok(scored.chipParts.includes('落尘符(40)'));
  assert.equal(evaluateMeld(tiles, { ...context, hand: [...tiles, kept[0], kept[2]] }).multiplier, 1);
});

test('新版牌灵货架最多四种，购买后留空，旧版仍显示全部合资格牌灵', () => {
  const shopRun = rulesVersion => {
    const run = createRun('prop-shelf', { seed: 7, rulesVersion });
    Object.assign(run, { phase: 'shop', cleared: 1, gold: 100, shop: { rerollCost: 0 } });
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    return run;
  };
  const run = shopRun(CURRENT_RULES);
  assert.equal(new Set(run.shop.props).size, 4);
  assert.deepEqual(run.shop.props, shopRun(CURRENT_RULES).shop.props);
  const bought = run.shop.props.find(id => id !== 'clearSuit');
  assert.equal(moveRun(run, { action: 'buy-prop', item: bought }).error, undefined);
  assert.equal(run.shop.props.length, 3);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(new Set(run.shop.props).size, 4);
  assert.ok(!run.shop.props.includes(bought));
  const old = shopRun(32);
  assert.ok(old.shop.props.length > 4);
  assert.ok(!old.shop.props.includes('carryDiscards'));
});

test('新版小铺为锦囊和牌谱各提供四个卡位，购买后保留展示并在刷新时换货', () => {
  const openShop = rulesVersion => {
    const opening = () => ({ hand: [copy(0), copy(0, 1)], deck: [48, 52, 56] });
    const run = createRun('four-card-shop', { seed: 7, rulesVersion, opening });
    run.roundPoints = BLINDS[0].target - 1;
    run.gold = 100;
    assert.equal(moveRun(run, { action: 'play', ids: [0, 1] }).error, undefined);
    return run;
  };
  const run = openShop(CURRENT_RULES);
  const { offeredJokers, offeredPlanets } = run.shop;
  assert.equal(new Set(offeredJokers).size, 4);
  assert.equal(new Set(offeredPlanets).size, 4);
  const [joker] = offeredJokers;
  const [planet] = offeredPlanets;
  assert.equal(joker, 'double');
  assert.equal(planet, 'pair');
  assert.equal(moveRun(run, { action: 'buy-joker', item: joker }).error, undefined);
  assert.equal(moveRun(run, { action: 'buy-planet', item: planet }).error, undefined);
  assert.deepEqual(run.shop.offeredJokers, offeredJokers);
  assert.deepEqual(run.shop.offeredPlanets, offeredPlanets);
  assert.deepEqual(run.shop.jokers, offeredJokers.slice(1));
  assert.deepEqual(run.shop.planets, offeredPlanets.slice(1));
  assert.ok(moveRun(run, { action: 'buy-joker', item: joker }).error);
  assert.ok(moveRun(run, { action: 'buy-planet', item: planet }).error);
  assert.equal(publicRun(run).shop.rerollCost, 2);
  const goldBeforeReroll = run.gold;
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.gold, goldBeforeReroll - 2);
  assert.equal(publicRun(run).shop.rerollCost, 3);
  assert.equal(new Set(run.shop.jokers).size, 4);
  assert.equal(new Set(run.shop.planets).size, 4);
  assert.ok(!run.shop.offeredJokers.includes(joker));

  const old = openShop(34);
  assert.equal(old.shop.jokers.length, 3);
  assert.equal(old.shop.planets.length, 2);
  assert.equal(openShop(35).shop.rerollCost, 3);
});

test('本局锦囊不能退换', () => {
  const current = createRun(operationId(1), { seed: 5 });
  current.jokers = ['double'];
  const gold = current.gold;
  assert.ok(moveRun(current, { action: 'sell-joker', item: 'double' }).error);
  assert.equal(current.gold, gold);
  assert.deepEqual(current.jokers, ['double']);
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
  assert.equal(result.feedback.huGold, HU_GOLD);
  assert.equal(result.feedback.roundGold, 0);
  assert.equal(run.gold, STARTING_GOLD + HU_GOLD + 3);
  assert.equal(run.pendingDraw, null);
});

test('小胡、大胡和超级胡按实际出牌张数加成并发放局内积分', () => {
  const tiles = [0, 1, 2, 9, 10, 11, 7, 18, 19, 20, 3, 4, 5].map(kind => copy(kind));
  tiles.splice(7, 0, copy(7, 1));
  const tiers = [8, 11, 14].map(count => ({ count, ...HU_TIERS[count] }));
  for (const tier of tiers) {
    const hand = tiles.slice(0, tier.count);
    const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [] }) });
    Object.assign(run, { round: 7, cleared: 7 });
    const preview = evaluateMeld(hand, scoringContext(run));
    assert.equal(preview.huTier, tier.name);
    assert.ok(preview.chipParts.includes(`${tier.name}(${tier.chips})`));
    assert.ok(preview.multParts.includes(`${tier.name}(${tier.mult})`));
    assert.equal(preview.huGold, tier.gold);
    const result = moveRun(run, { action: 'play', ids: hand.map(tile => tile.id) });
    assert.equal(result.error, undefined);
    assert.equal(result.feedback.score, preview.score);
    assert.equal(result.feedback.huGold, tier.gold);
    assert.equal(run.gold, STARTING_GOLD + tier.gold);
  }
});

test('过关反馈将出牌得分和过关积分分别记录', () => {
  const hand = Array.from({ length: 4 }, (_, index) => copy(8, index));
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [] }) });
  const result = moveRun(run, { action: 'play', ids: hand.map(tile => tile.id) });
  assert.equal(result.error, undefined);
  assert.equal(result.feedback.score, run.lastPlay.score);
  assert.equal(result.feedback.huGold, 0);
  // 过关积分 = 基础奖励 + 手数奖励 + 余额利息，利息随起始积分变化。
  assert.equal(result.feedback.roundGold, run.shop.rewardSummary.total);
  assert.ok(run.shop.rewardSummary.interest >= 1);
  // 规则 31 起四张同牌（杠）出牌即给 5 积分，这笔先入账再参与利息，所以要在过关积分之外单独算。
  assert.equal(result.feedback.meldGold, 5);
  assert.equal(run.gold, STARTING_GOLD + result.feedback.meldGold + result.feedback.roundGold);
});

test('守财猫返还与聚财牌谱乘数按开局规则结算', () => {
  const hand = Array.from({ length: 4 }, (_, index) => copy(8, index));
  for (const [rulesVersion, refund, mult, factor] of [[62, 7, 2, 1.44], [63, 3, 2, 1.4]]) {
    const run = createRun(operationId(1), { seed: 5, rulesVersion, opening: () => ({ hand, deck: [] }) });
    run.props = { hoarder: 1 };
    const result = moveRun(run, { action: 'play', ids: hand.map(tile => tile.id) });
    assert.equal(result.feedback.meldGold, 5);
    assert.equal(result.feedback.hoarderGold, refund);
    assert.equal(run.gold, STARTING_GOLD + 5 + refund + result.feedback.roundGold);

    assert.deepEqual(wealthBookEffects(2, 29, rulesVersion), { roundGold: 4, mult, factor });
    run.shop.planets = ['wealthBook', 'pair'];
    run.gold = 6;
    assert.equal(moveRun(run, { action: 'buy-planet', item: 'wealthBook' }).error, undefined);
    assert.equal(run.gold, 3);
    assert.equal(moveRun(run, { action: 'buy-planet', item: 'pair' }).error, undefined);
    assert.equal(run.gold, 0);
  }
});

test('满手先摸后可从十五张中用新牌整胡', () => {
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

test('构筑方向和点化牌种使用已生成的候选', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', cleared: 1, gold: 20,
    shop: { jokers: ['lamp', 'terminal', 'wealthChips'], tarots: ['gild'],
      enhanceKinds: { gold: [0, 1, 2], jade: [0, 1, 2] },
      tarotKinds: { gild: { kind: 1, enhance: 'gold' } }, rerollCost: 3 } });
  assert.equal(moveRun(run, { action: 'choose-route', item: 'pairs' }).error, undefined);
  assert.equal(run.buildRoute, 'pairs');
  assert.ok(moveRun(run, { action: 'choose-route', item: 'runs' }).error);
  // 牌种已由货架锁定，玩家传别的牌种会被忽略，实际点化的是锁定的 1 万。
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['gild', 5] }).error, undefined);
  assert.ok([4, 5, 6, 7].every(id => run.enhancements[id] === 'gold'));
  assert.equal(run.gold, 17);
});

test('新版对子方向只替换在售牌谱，保留已购格子和旧版货架', () => {
  for (const [rulesVersion, last] of [[46, 'sequence'], [CURRENT_RULES, 'bigPairsBook']]) {
    const run = createRun(operationId(1), { seed: 5, rulesVersion });
    Object.assign(run, { phase: 'shop', cleared: 1,
      shop: { jokers: ['double'], planets: ['pair', 'sequence'], offeredPlanets: ['pair', 'sequence', 'long'] } });
    assert.equal(moveRun(run, { action: 'choose-route', item: 'pairs' }).error, undefined);
    assert.deepEqual(run.shop.planets, ['pair', last]);
    assert.deepEqual(run.shop.offeredPlanets, ['pair', last, 'long']);
  }
});

test('精英桌翡翠点化也随机锁定牌种，玩家传入的牌种被忽略', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', cleared: 4, elite: true, eliteRune: true, gold: 0,
    shop: { jokers: [], planets: [], tarots: [], rerollCost: 3,
      enhanceKinds: { gold: [0, 1, 2], jade: [3, 4, 5] },
      tarotKinds: {}, eliteRuneKind: 4 } });
  // 与货架点化符一致：传入的牌种不生效，实际点化的是锁定的 4 筒（实体牌 16–19）。
  assert.equal(moveRun(run, { action: 'claim-elite-rune', ids: ['emerald', 0] }).error, undefined);
  assert.ok([16, 17, 18, 19].every(id => run.enhancements[id] === 'jade'));
  assert.ok([0, 1, 2, 3].every(id => run.enhancements[id] !== 'jade'));
  assert.equal(run.eliteRune, false);
  assert.equal(run.gold, 0);
});

test('精英桌翡翠牌种跨刷新沿用，那种牌点化光后才重抽', () => {
  const run = createRun(operationId(1), { seed: 9 });
  Object.assign(run, { phase: 'shop', cleared: 4, elite: true, eliteRune: true, gold: 20,
    shop: { jokers: [], planets: [], tarots: [], rerollCost: 3 } });
  // 刷新小铺时从真实牌库里抽定牌种。
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  const locked = run.shop.eliteRuneKind;
  assert.ok(Number.isInteger(locked));
  assert.ok(run.shop.enhanceKinds.jade.includes(locked));
  assert.equal(publicRun(run).eliteRuneKind, locked);
  // 再刷新沿用同一牌种，不会因为重开小铺就换一张牌。
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.shop.eliteRuneKind, locked);
  // 把这个牌种整种点化掉，锁定失效，重抽候选里的其他牌种。
  for (const id of Object.keys(run.enhancements)) delete run.enhancements[id];
  const tiles = [...run.deck, ...run.hand.map(tile => tile.id)].filter(id => tileKind(id) === locked);
  for (const id of tiles) run.enhancements[id] = 'jade';
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.notEqual(run.shop.eliteRuneKind, locked);
});

test('旧版弃牌增益叠加，三花聚顶只加下一手，换关清除本关状态', () => {
  const hand = [copy(0), copy(13), copy(22), copy(13, 1), copy(1), copy(2), copy(2, 1)];
  const run = createRun('discard-bonuses', {
    seed: 9, rulesVersion: 39, opening: () => ({ hand, deck: [3, 4, 5, 6, 12, 13, 14, 15] }),
  });
  run.tarotTriggers = { quicksand: [13] };
  run.props = { discardBoost: 1, discardRebate: 1 };
  run.jokers = ['threeSuitDiscard', 'discardMomentum'];
  const discarded = hand.slice(0, 4).map(tile => tile.id);
  const change = moveRun(run, { action: 'discard', ids: discarded });
  assert.match(change.notice, /不过如此.*流沙符 \+100 底分.*弃牌回礼 \+2 金币/);
  assert.equal(run.discards, 2);
  assert.equal(run.gold, STARTING_GOLD + 2);
  assert.equal(publicRun(run).discardBoostUsed, true);
  assert.equal(publicRun(run).discardRebateUsed, true);
  assert.equal(run.jokerGrowth.discardMomentum, 4);
  assert.equal(run.jokerGrowth.threeSuitDiscard, 1);
  assert.ok(moveRun(run, { action: 'discard', ids: run.hand.slice(0, 4).map(tile => tile.id) }).error);
  assert.ok(moveRun(run, { action: 'play', ids: [hand[4].id] }).error);
  assert.equal(run.jokerGrowth.threeSuitDiscard, 1);
  const pair = hand.slice(5);
  const forecast = evaluateMeld(pair, scoringContext(run));
  assert.ok(forecast.chipParts.includes('流沙符(100)'));
  assert.ok(forecast.multParts.includes('三花聚顶(4)'));
  assert.ok(forecast.multParts.includes('弃牌成势(4)'));
  assert.equal(moveRun(run, { action: 'play', ids: pair.map(tile => tile.id) }).feedback.score, forecast.score);
  assert.equal(run.jokerGrowth.threeSuitDiscard, 0);
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(run.roundQuicksandChips, 0);
  assert.equal(run.jokerGrowth.discardMomentum, 0);
  assert.equal(run.discardBoostUsed, false);
  assert.equal(run.discardRebateUsed, false);
});

test('新版弃牌回礼每关只返还一次 3 积分，刷新后不再出现旧道具', () => {
  const run = createRun('discard-rebate', { seed: 9 });
  run.props = { discardRebate: 1 };
  for (let i = 0; i < 2; i++) {
    const ids = run.hand.slice(0, 3).map(tile => tile.id);
    assert.equal(moveRun(run, { action: 'discard', ids }).error, undefined);
    assert.equal(run.gold, STARTING_GOLD + 3);
  }
  Object.assign(run, { phase: 'shop', shop: { rerollCost: 0 } });
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.shop.tarots.length, 4);
  assert.ok(!run.shop.props.includes('discardBoost'));
  assert.ok(Number.isInteger(run.shop.triggerKinds.siphon));
  assert.equal(run.shop.triggerKinds.copy, undefined);
  assert.equal(run.shop.triggerKinds.dustSeal, undefined);
});

test('藏锋诀按共同牌种计分，落尘符按留牌张数计分，守岁符只在过关时发奖', () => {
  const played = [copy(0), copy(0, 1)];
  const kept = [copy(0, 2), copy(0, 3), copy(1), copy(2)];
  const run = createRun('held-bonuses', {
    seed: 5, opening: () => ({ hand: [...played, ...kept], deck: [16, 17, 18, 19] }),
  });
  run.jokers = ['hiddenEdge'];
  run.tarotTriggers = { dustSeal: [0, 1, 2], yearKeeper: [0, 1] };
  const forecast = evaluateMeld(played, scoringContext(run));
  assert.ok(forecast.chipParts.includes('藏锋诀(30)'));
  assert.ok(forecast.chipParts.includes('落尘符(60)'));
  assert.equal(forecast.chips, 109);
  run.roundPoints = BLINDS[0].target - forecast.score;
  const result = moveRun(run, { action: 'play', ids: played.map(tile => tile.id) });
  assert.equal(run.phase, 'shop');
  assert.equal(result.feedback.yearKeeperGold, 4);
  assert.equal(run.gold, STARTING_GOLD + result.feedback.roundGold + 4);

  const finalRun = createRun('final-held-bonus', {
    seed: 5, opening: () => ({ hand: [...played, ...kept], deck: [16, 17, 18, 19] }),
  });
  finalRun.tarotTriggers = { yearKeeper: [1] };
  finalRun.round = BLINDS.length - 1;
  finalRun.cleared = finalRun.round;
  finalRun.roundPoints = BLINDS[finalRun.round].target - 1;
  assert.equal(moveRun(finalRun, { action: 'play', ids: played.map(tile => tile.id) }).feedback.yearKeeperGold, 4);
  assert.equal(finalRun.phase, 'final-choice');
  assert.equal(moveRun(finalRun, { action: 'continue-final' }).error, undefined);
  const extra = moveRun(finalRun, { action: 'play', ids: kept.slice(0, 2).map(tile => tile.id) });
  assert.ok(extra.feedback);
  assert.equal(extra.feedback.yearKeeperGold, undefined);
  assert.equal(finalRun.gold, STARTING_GOLD + 4);
});

test('规则 31 的既有牌局可以重放，旧商店不会上架规则 32 的增益', () => {
  const { run } = replayRun('old-shop', 9, [], { rulesVersion: 31 });
  Object.assign(run, { phase: 'shop', cleared: 1, gold: 30, shop: { rerollCost: 3 } });
  for (let i = 0; i < 4; i += 1) {
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    assert.ok(run.shop.tarots.every(id => !['quicksand', 'dustSeal', 'yearKeeper'].includes(id)));
    assert.ok(run.shop.jokers.every(id => !['discardMomentum', 'hiddenEdge', 'threeSuitDiscard'].includes(id)));
    assert.ok(run.shop.props.every(id => !['discardBoost', 'discardRebate'].includes(id)));
  }
});

test('牌灵在小铺买下后增加本局每关换牌次数与起手张数', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', cleared: 1, gold: 30,
    shop: { jokers: [], planets: [], tarots: ['gild'], props: ['extraDiscard', 'extraHand'], rerollCost: 3 } });

  assert.equal(moveRun(run, { action: 'buy-prop', item: 'extraDiscard' }).error, undefined);
  assert.equal(run.gold, 22);
  assert.equal(run.discards, 4);
  assert.equal(publicRun(run).props.extraDiscard, 1);
  assert.deepEqual(publicRun(run).shop.props, ['extraHand']);

  assert.equal(moveRun(run, { action: 'buy-prop', item: 'extraHand' }).error, undefined);
  assert.equal(run.gold, 10);
  assert.deepEqual(publicRun(run).props, { extraDiscard: 1, extraHand: 1 });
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

  Object.assign(run, { phase: 'shop', gold: 50,
    shop: { jokers: [], planets: [], tarots: [], props: ['extraHand'], rerollCost: 3 } });
  assert.ok(moveRun(run, { action: 'buy-prop', item: 'extraHand' }).error);
  assert.equal(run.gold, 50);
});

test('新版牌灵按新价扣积分，旧版牌灵价格和可叠加的上限照旧', () => {
  for (const [rulesVersion, prices] of [[CURRENT_RULES, [null, 10]], [40, [12, 16]], [36, [16, 20]]]) {
    const run = createRun(operationId(1), { seed: 5, rulesVersion });
    Object.assign(run, { phase: 'shop', gold: 90, props: { extraHand: 1 },
      shop: { props: ['extraDiscardTile', 'pickThree', 'extraHand'] } });
    for (const [index, item] of ['extraDiscardTile', 'pickThree'].entries()) {
      const before = run.gold;
      if (prices[index] === null) {
        assert.ok(moveRun(run, { action: 'buy-prop', item }).error);
        assert.equal(run.gold, before);
        continue;
      }
      assert.equal(moveRun(run, { action: 'buy-prop', item }).error, undefined);
      assert.equal(run.gold, before - prices[index]);
    }
    const secondHand = moveRun(run, { action: 'buy-prop', item: 'extraHand' });
    assert.equal(Boolean(secondHand.error), rulesVersion >= 37);
  }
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
  const directRun = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [] }) });
  Object.assign(directRun, { round: 3, cleared: 3, elite: true });
  const directPlay = resolvePlaySelection(directRun.hand, scoringContext(publicRun(directRun)));
  assert.equal(directPlay.meld.id, 'qingYiSe');
  assert.deepEqual(directPlay.tiles, hand);
  assert.equal(moveRun(directRun, { action: 'play', ids: directPlay.tiles.map(tile => tile.id) }).error, undefined);
  assert.equal(directRun.lastPlay.score, directPlay.meld.score);
  assert.deepEqual(directRun.hand, []);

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

test('倍率先加后乘且与锦囊顺序无关，旧牌局保留原计分顺序', () => {
  const tiles = [copy(1), copy(1, 1)];
  const first = evaluateMeld(tiles, { rulesVersion: CURRENT_RULES, jokers: ['silk', 'double'] });
  const second = evaluateMeld(tiles, { rulesVersion: CURRENT_RULES, jokers: ['double', 'silk'] });
  assert.equal(first.score, second.score);
  assert.equal(first.actualMultiplier, 8 * 1.4);
  const oldFirst = evaluateMeld(tiles, { rulesVersion: 29, jokers: ['silk', 'double'] });
  const oldSecond = evaluateMeld(tiles, { rulesVersion: 29, jokers: ['double', 'silk'] });
  assert.equal(oldFirst.actualMultiplier, (1 + 4) * 1.4 + 3);
  assert.equal(oldSecond.actualMultiplier, 8 * 1.4);
});

test('小丑牌计分：筹码×倍率、牌面点数、牌型升级、牌面强化、牌灵与 Boss 规则', () => {
  // 1万+1万 对子：基础 15 + 牌面 (2+2) = 19 筹码，倍率 1 -> 19
  assert.equal(evaluateMeld([copy(0), copy(0, 1)]).score, 19);
  // 1-5万 长顺：基础 60 + 牌面 (2+4+6+8+10=30) = 90，倍率 4 -> 360
  const longRun = [0, 1, 2, 3, 4].map(kind => copy(kind));
  assert.equal(evaluateMeld(longRun).score, 360);
  // 升级长顺到 Lv.2（+35筹 +3倍），带「银杏签」(+50筹 +2倍) 与「一色绸」(+4倍 ×1.4)
  const boosted = evaluateMeld(longRun, { jokers: ['ginkgo', 'silk'], levels: { long: 2 } });
  // chips = 60 + 35 + 30 + 50 = 175; mult = (4 + 3 + 2 + 4) * 1.4 = 18.2; score = Math.round(175 * 18.2) = 3185
  assert.equal(boosted.chips, 175);
  assert.equal(boosted.multiplier, 18.2);
  assert.equal(boosted.score, 3185);

  // 牌面强化：金(+30筹)、红(+4倍)、翠(×1.25倍) + 翡翠匠(每张强化牌×1.4)
  const enhancedPair = [copy(8, 0, 'gold'), copy(8, 1, 'jade')];
  const enhScore = evaluateMeld(enhancedPair, { jokers: ['shiny'] });
  // chips = 15 + (18+18) + 30 = 81; mult = 1 * 1.25 * 1.96 = 2.45 -> 198
  assert.equal(enhScore.chips, 81);
  assert.equal(enhScore.score, Math.round(81 * 1.25 * 1.96));

  // 手气牌（付费加摸）自带 +10 底分，搭配「好运签」增益 +1 倍且 ×1.25 倍
  const paidPair = [{ ...copy(0), paid: true }, copy(0, 1)];
  const paidScore = evaluateMeld(paidPair, { jokers: ['gambler'] });
  // chips = 15 + 4 + 10 = 29; mult = (1 + 1) * 1.25 = 2.5 -> 73
  assert.equal(paidScore.chips, 29);
  assert.equal(paidScore.multiplier, 2.5);
  assert.equal(paidScore.score, 73);

  // 万字静默时，万字牌面底分归零。
  assert.equal(evaluateMeld([copy(0), copy(0, 1)], { boss: 'sealWan' }).chips, 15);

  // 推荐一手优先高分牌型。规则 31 移除了「清一色三带二」，同门三张+一对按刻子算。
  const best = bestMeldInHand([copy(0), copy(0, 1), copy(0, 2), copy(2), copy(2, 1), copy(15)]);
  assert.equal(best.meld.id, 'triple');
  // 旧规则（30 及以前）仍保留清一色三带二，续局重放要用得上。
  assert.equal(bestMeldInHand([copy(0), copy(0, 1), copy(0, 2), copy(2), copy(2, 1), copy(15)],
    { rulesVersion: 30 }).meld.id, 'pureHouse');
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
  Object.assign(run, { round: 2, cleared: 2, boss: 'missingSuit', openingStep: 'suit' });

  assert.deepEqual(BLINDS.map(blind => blind.target), [300, 700, 1500, 2600, 4200, 12000, 18000, 25000]);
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

test('第一关摸打和加摸都可用新牌自摸，预览与实际出牌同分', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const fullWait = [...wait, ...[9, 10, 11, 12, 13, 14].map(kind => copy(kind))];
  const ids = [...wait, win].map(tile => tile.id);
  for (const [action, hand] of [['peek-draw', wait], ['paid-draw', wait], ['paid-draw', fullWait]]) {
    const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [win.id] }) });
    assert.equal(run.round, 0);
    assert.equal(moveRun(run, { action }).error, undefined);
    const game = publicRun(run);
    const tiles = game.hand.filter(tile => ids.includes(tile.id));
    const context = scoringContext(game);
    const ordinary = evaluateMeld(tiles, { ...context, selfDrawAvailable: false });
    const meld = evaluateMeld(tiles, context);
    assert.equal(meld.score, ordinary.score * 2);
    assert.ok(meld.selfDrawBonus > 0);
    assert.equal(moveRun(run, { action: 'play', ids }).error, undefined);
    assert.equal(run.lastPlay.score, meld.score);
    assert.equal(run.selfDrawUsed, true);
  }
});

test('自摸使用最后摸到的牌且每关只触发一次', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const opening = () => ({ hand: wait, deck: [win.id, copy(20).id] });
  const start = () => createRun(operationId(1), { seed: 5, opening });
  const redrawn = start();
  redrawn.round = 2;
  assert.equal(moveRun(redrawn, { action: 'draw' }).error, undefined);
  assert.equal(moveRun(redrawn, { action: 'draw' }).error, undefined);
  assert.equal(evaluateMeld([...wait, win], scoringContext(redrawn)).selfDrawBonus, undefined);

  const current = start();
  Object.assign(current, { round: 2, cleared: 2, levels: { pingHu: 3 } });
  assert.equal(moveRun(current, { action: 'draw' }).error, undefined);
  const currentContext = scoringContext(publicRun(current));
  const currentScore = evaluateMeld(current.hand, currentContext);
  const currentBase = evaluateMeld(current.hand, { ...currentContext, selfDrawAvailable: false });
  assert.equal(currentScore.score, Math.round(currentBase.chips * currentBase.actualMultiplier * 2));
  assert.ok(currentScore.selfDrawBonus > 0);
  assert.equal(moveRun(current, { action: 'play', ids: current.hand.map(tile => tile.id) }).error, undefined);
  assert.equal(current.selfDrawUsed, true);
  assert.equal(evaluateMeld([...wait, win], scoringContext(current, win.id)).selfDrawBonus, undefined);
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

test('沙币返还按已过关数和超额得分计算', () => {
  const roundResults = BLINDS.map(({ target }) => ({ score: target, target }));
  const run = { rulesVersion: CURRENT_RULES, phase: 'shop', cleared: 5, roundResults: roundResults.slice(0, 5) };
  assert.equal(rewardFor(run), 34);
  const firstTarget = run.roundResults[0].target;
  run.roundResults[0] = { score: firstTarget * 2, target: firstTarget };
  assert.equal(rewardFor(run), 42);
  assert.equal(rewardFor({ ...run, phase: 'playing' }), 42);
  assert.equal(rewardFor({ ...run, cleared: 8, roundResults }), 95);
  assert.equal(rewardFor({ ...run, cleared: 8, roundResults: roundResults.map(entry => ({ ...entry, score: entry.target * 20 })) }), 200);
});

test('第五关小铺只能继续，进入第六关后仍可按普通流程放弃', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', round: 4, cleared: 5 });
  assert.match(moveRun(run, { action: 'settle' }).error, /第六关/);
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(run.round, 5);
  assert.equal(moveRun(run, { action: 'settle' }).reason, 'left');
});

test('终局锁定通关后可直接结算，或继续记分并按最终余额结算', () => {
  const hand = [0, 1, 2].flatMap(kind => [copy(kind), copy(kind, 1)]);
  const deck = Array.from({ length: 13 }, (_, index) => copy(index + 9).id);
  const rounds = BLINDS;
  const target = rounds.at(-1).target;
  const playPair = (run, kind) => moveRun(run, { action: 'play', ids: [copy(kind).id, copy(kind, 1).id] });
  const finalRun = plays => {
    const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck }) });
    const roundResults = rounds.slice(0, -1).map(({ target }) => ({ target, score: target }));
    const previousPoints = roundResults.reduce((sum, round) => sum + round.score, 0);
    return Object.assign(run, { round: 7, cleared: 7, roundResults, roundPoints: target - 1,
      points: previousPoints + target - 1, gold: 35, levels: { pair: 30 }, plays });
  };

  const run = finalRun(3);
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
  assert.equal(moveRun(run, { action: 'settle' }).reason, 'cleared');
  assert.equal(playPair(run, 2).reason, 'cleared');
  assert.equal(run.roundResults.length, 8);
  assert.equal(run.cleared, 8);
  assert.equal(run.plays, 0);

  assert.equal(playPair(finalRun(1), 0).reason, 'cleared');
});

test('同种子牌墙稳定，刷新逐次加价，符箓按原价施放', () => {
  const seed = 5;
  const plain = createRun(operationId(1), { seed });
  const run = createRun(operationId(2), { seed });
  assert.deepEqual(run.hand.map(tile => tile.id), plain.hand.map(tile => tile.id));
  assert.deepEqual(run.deck, plain.deck);
  assert.deepEqual(publicRun(run).enhancedCounts, { gold: 0, ruby: 0, jade: 0, bamboo: 0 });
  assert.equal(run.gold, STARTING_GOLD);
  Object.assign(run, { phase: 'shop', gold: 20,
    shop: { tarots: ['gild'], enhanceKinds: { gold: [26] },
      tarotKinds: { gild: { kind: 26, enhance: 'gold' } }, rerollCost: 3 } });
  assert.equal(publicRun(run).shop.rerollCost, 3);
  assert.equal(publicRun(run).shop.tarotDiscount, undefined);
  assert.equal(moveRun(run, { action: 'edit-tarot', ids: ['gild'] }).error, undefined);
  assert.ok([104, 105, 106, 107].every(id => run.enhancements[id] === 'gold'));
  assert.equal(run.gold, 20 - TAROTS.gild.cost);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(publicRun(run).shop.rerollCost, 4);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(publicRun(run).shop.rerollCost, 5);
});

test('焕然一新买下立刻可用，免费刷新不推高原价，下一关恢复', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', gold: 6, shop: { props: ['freeReroll'], rerollCost: 4 } });
  assert.equal(moveRun(run, { action: 'buy-prop', item: 'freeReroll' }).error, undefined);
  assert.equal(run.gold, 0);
  assert.equal(run.shop.rerollCost, 0);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.gold, 0);
  assert.equal(run.shop.rerollCost, 4);
  assert.ok(moveRun(run, { action: 'reroll' }).error);
  const hand = [copy(0), copy(0, 1)];
  assert.equal(moveRun(run, { action: 'next-round' }, { opening: () => ({ hand, deck: [] }) }).error, undefined);
  run.roundPoints = BLINDS[run.round].target;
  assert.equal(moveRun(run, { action: 'play', ids: [0, 1] }).error, undefined);
  assert.equal(run.shop.rerollCost, 0);
});

test('封牌匣在普通换牌和摸打丢弃后封存同种牌', () => {
  for (const action of ['discard', 'finish-draw']) {
    const hand = [copy(0), copy(1)];
    const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [1, 8, 2, 12] }) });
    run.props = { sealDiscard: 1 };
    if (action === 'finish-draw') run.pendingDraw = copy(4);
    assert.equal(moveRun(run, { action, ids: [0] }).error, undefined);
    assert.deepEqual(run.deck, action === 'discard' ? [12] : [8, 12]);
    assert.equal(publicRun(run).remaining[0], 0);
  }
});

test('一色到底第一手生效，混色后停用，过关重置', () => {
  const hand = [copy(0), copy(0, 1), copy(9), copy(9, 1), copy(1), copy(1, 1)];
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck: [] }) });
  run.jokers = ['singleSuitRound'];
  const first = evaluateMeld(hand.slice(0, 2), scoringContext(run));
  assert.ok(first.chipParts.includes('一色到底(20)'));
  assert.ok(first.multParts.includes('一色到底(3)'));
  assert.equal(moveRun(run, { action: 'play', ids: [0, 1] }).feedback.score, first.score);
  assert.equal(publicRun(run).roundPlayedSuit, 0);
  assert.equal(moveRun(run, { action: 'play', ids: [36, 37] }).error, undefined);
  assert.equal(publicRun(run).roundPlayedSuit, -1);
  assert.ok(!evaluateMeld(run.hand, scoringContext(run)).chipParts.includes('一色到底(20)'));
  run.roundPoints = BLINDS[run.round].target;
  assert.equal(moveRun(run, { action: 'play', ids: [4, 5] }).error, undefined);
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(publicRun(run).roundPlayedSuit, undefined);
});

test('清一门牌灵上架即锁定花色，买下移除该门全部实体牌并跨刷新沿用', () => {
  // 固定规则版本，保留这组上架、下架、再上架的牌灵抽签顺序。
  const run = createRun(operationId(1), { seed: 27, rulesVersion: 43 });
  Object.assign(run, { phase: 'shop', gold: 40,
    shop: { jokers: [], planets: [], tarots: [], props: ['clearSuit'], rerollCost: 0 } });
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.ok(run.shop.props.includes('clearSuit'));
  const suit = run.shop.propSuits.clearSuit;
  assert.ok([0, 1, 2].includes(suit));
  assert.equal(publicRun(run).propSuits.clearSuit, suit);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.ok(!run.shop.props.includes('clearSuit'));
  assert.ok(moveRun(run, { action: 'buy-prop', item: 'clearSuit' }).error);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.ok(run.shop.props.includes('clearSuit'));
  assert.equal(run.shop.propSuits.clearSuit, suit);
  const count = publicRun(run).deckTiles.filter(tile => Math.floor(tile.kind / 9) === suit).length;
  assert.ok(count > 0);
  const goldBefore = run.gold;
  assert.equal(moveRun(run, { action: 'buy-prop', item: 'clearSuit' }).error, undefined);
  assert.equal(run.gold, goldBefore - 16);
  assert.equal(run.props.clearSuit, 1);
  assert.equal(publicRun(run).removedCount, count);
  // 备满后不再上架，也没有锁定的花色。
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.equal(run.shop.propSuits.clearSuit, null);
  assert.ok(!run.shop.props.includes('clearSuit'));
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  const table = publicRun(run);
  assert.ok(table.remaining.every((n, kind) => n === 0 || Math.floor(kind / 9) !== suit));
});

test('清一门牌灵积分不足不扣钱，同种子锁定的花色一致', () => {
  const setup = gold => {
    const run = createRun(operationId(1), { seed: 42 });
    Object.assign(run, { phase: 'shop', gold,
      shop: { jokers: [], planets: [], tarots: [], props: ['clearSuit'], rerollCost: 0 } });
    moveRun(run, { action: 'reroll' });
    return run;
  };
  const poor = setup(11);
  const suit = poor.shop.propSuits.clearSuit;
  assert.ok(moveRun(poor, { action: 'buy-prop', item: 'clearSuit' }).error);
  assert.equal(poor.gold, 11);
  assert.equal(poor.props.clearSuit, undefined);
  assert.equal(setup(30).shop.propSuits.clearSuit, suit);
});

test('旧版复制符与吸金符上架锁定牌种，买下后打出触发，同种子一致', () => {
  const setup = () => {
    const run = createRun(operationId(1), { seed: 5, rulesVersion: 39 });
    Object.assign(run, { phase: 'shop', gold: 40,
      shop: { jokers: [], planets: [], tarots: ['copy', 'siphon'], props: [], rerollCost: 0 } });
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    run.shop.tarots = ['copy', 'siphon'];
    const view = publicRun(run);
    const copyKind = view.triggerKinds.copy;
    const siphonKind = view.triggerKinds.siphon;
    assert.ok(Number.isInteger(copyKind) && Number.isInteger(siphonKind));
    assert.notEqual(copyKind, siphonKind);
    // 买之前刷新小铺沿用同一牌种，不会偷偷换牌。
    run.shop.rerollCost = 0;
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    run.shop.tarots = ['copy', 'siphon'];
    assert.equal(publicRun(run).triggerKinds.copy, copyKind);
    assert.equal(moveRun(run, { action: 'buy-tarot', item: 'copy' }).error, undefined);
    assert.equal(moveRun(run, { action: 'buy-tarot', item: 'siphon' }).error, undefined);
    assert.deepEqual(run.tarotTriggers, { copy: [copyKind], siphon: [siphonKind] });
    assert.equal(run.gold, 40 - 5 - 6);
    return { run, copyKind, siphonKind };
  };
  const locks = () => {
    const run = createRun(operationId(1), { seed: 5, rulesVersion: 39 });
    Object.assign(run, { phase: 'shop', gold: 40,
      shop: { jokers: [], planets: [], tarots: ['copy', 'siphon'], props: [], rerollCost: 0 } });
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    const { triggerKinds } = publicRun(run);
    return [triggerKinds.copy, triggerKinds.siphon];
  };
  assert.deepEqual(locks(), locks());

  const { run, copyKind, siphonKind } = setup();
  const copyIds = [copyKind * 4, copyKind * 4 + 1];
  const siphonIds = [siphonKind * 4, siphonKind * 4 + 1];
  const deckIds = Array.from({ length: 20 }, (_, index) => 300 + index);
  run.tileKinds = { ...run.tileKinds, 200: 20, 201: 21,
    ...Object.fromEntries(deckIds.map((id, index) => [id, index % 27])) };
  Object.assign(run, { phase: 'playing', round: 0, cleared: 0, roundPoints: 0, plays: 4,
    hand: [...copyIds, ...siphonIds].map(id => ({ id, kind: tileKind(id) }))
      .concat([{ id: 200, kind: 20 }, { id: 201, kind: 21 }]),
    deck: deckIds });

  const played = moveRun(run, { action: 'play', ids: copyIds });
  assert.equal(played.error, undefined);
  assert.equal(run.pendingCopy, true);
  assert.equal(publicRun(run).pendingCopy, true);
  assert.equal(run.hand.length, 4);
  // 复制目标未定之前，补牌和出牌都先按住。
  assert.ok(moveRun(run, { action: 'draw' }).error);
  assert.ok(moveRun(run, { action: 'copy-tile', ids: [999] }).error);
  assert.equal(run.pendingCopy, true);
  assert.equal(moveRun(run, { action: 'copy-tile', ids: [] }).error, undefined);
  assert.equal(run.hand.length, 11);
  assert.equal(run.hand.some(tile => tile.id === 108), false);
  assert.equal(run.pendingCopy, false);
});

test('复制符复制手牌中的指定牌，复制后可继续打出且不超过 14 张', () => {
  const run = createRun(operationId(2), { seed: 11 });
  Object.assign(run, { phase: 'playing', round: 0, cleared: 0, roundPoints: 0, plays: 4,
    tarotTriggers: { copy: [8] }, tileKinds: { 200: 20, 201: 20 },
    hand: [32, 33, 34, 35, 200, 201].map((id, index) => ({ id, kind: index < 4 ? 8 : 20 })),
    deck: [] });
  const played = moveRun(run, { action: 'play', ids: [32, 33] });
  assert.equal(played.error, undefined);
  assert.equal(run.pendingCopy, true);
  assert.equal(run.hand.length, 4);
  assert.equal(moveRun(run, { action: 'copy-tile', ids: [200] }).error, undefined);
  const copied = run.hand.find(tile => tile.id === 108);
  assert.ok(copied);
  assert.equal(copied.kind, 20);
  assert.equal(run.hand.length, 5);
  assert.ok(run.hand.length <= HAND_LIMIT);
  // 复制出的牌也能作为复制目标再次触发。
  assert.equal(moveRun(run, { action: 'play', ids: [34, 35] }).error, undefined);
  assert.equal(run.pendingCopy, true);
  assert.equal(moveRun(run, { action: 'copy-tile', ids: [108] }).error, undefined);
  assert.equal(run.hand.filter(tile => tile.id === 109).length, 1);
  assert.equal(run.hand.find(tile => tile.id === 109).kind, 20);
});

test('吸金符一手打出多张锁定牌时按每张 2 积分叠加，别的牌种不加', () => {
  const run = createRun(operationId(3), { seed: 13 });
  Object.assign(run, { phase: 'playing', round: 0, cleared: 0, roundPoints: 0, plays: 4,
    tarotTriggers: { siphon: [7] }, tileKinds: {},
    hand: [28, 29, 80, 81].map((id, index) => ({ id, kind: index < 2 ? 7 : 20 })),
    deck: [100, 101, 102, 103] });
  const gold = run.gold;
  const hit = moveRun(run, { action: 'play', ids: [28, 29] });
  assert.equal(hit.error, undefined);
  assert.equal(run.gold, gold + 4);
  assert.equal(hit.feedback.huGold, 0);
  const missed = moveRun(run, { action: 'play', ids: [80, 81] });
  assert.equal(missed.error, undefined);
  assert.equal(run.gold, gold + 4);
});

test('第三关直接定缺且保留换牌次数', () => {
  const run = createRun(operationId(1), { seed: 5 });
  Object.assign(run, { phase: 'shop', round: 1, cleared: 2, nextBoss: 'missingSuit' });
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  const discards = run.discards;
  assert.equal(run.openingStep, 'suit');
  assert.equal(moveRun(run, { action: 'choose-suit', item: 1 }).error, undefined);
  assert.equal(run.openingStep, null);
  assert.equal(run.missingSuit, 1);
  assert.equal(run.discards, discards);
});

test('加摸自摸翻倍并返还胡牌积分', () => {
  const wait = [0, 1, 2, 3, 4, 5, 7].map(kind => copy(kind));
  const win = copy(7, 1);
  const run = createRun(operationId(1), { seed: 5,
    opening: () => ({ hand: wait, deck: [win.id, copy(25).id] }) });
  Object.assign(run, { round: 3, cleared: 3, discards: 0 });
  assert.equal(moveRun(run, { action: 'draw' }).error, undefined);
  const selected = [...wait, run.hand.at(-1)];
  const ordinary = evaluateMeld(selected, { ...scoringContext(run), selfDrawAvailable: false });
  const result = moveRun(run, { action: 'play', ids: selected.map(tile => tile.id) });
  assert.equal(result.error, undefined);
  assert.equal(run.lastPlay.score, ordinary.score * 2);
  assert.equal(result.feedback.huGold, HU_GOLD);
  assert.equal(run.gold, STARTING_GOLD - 1 + HU_GOLD + 3 + result.feedback.roundGold);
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
  run.gold = 5;
  assert.equal(moveRun(run, { action: 'draw', ids: [hand[1].id] }).error, undefined);
  assert.equal(run.roundDraws, 5);
  assert.equal(run.gold, 0);
  assert.equal(run.selfDrawTileId, deck[4]);
});

test('听用和隔山顺参与实际成牌，五张小胡遵守定缺', () => {
  const version = { rulesVersion: CURRENT_RULES };
  // 听用在规则 31 起不再上架，只给 30 及以前的续局与牌谱重放使用。
  assert.equal(evaluateMeld([copy(0), copy(1), copy(26)], { rulesVersion: 30, jokers: ['wildcard'], wildKind: 26 }).id, 'sequence');
  assert.equal(evaluateMeld([copy(0), copy(1), copy(26)], { ...version, jokers: ['wildcard'], wildKind: 26 }), null);
  assert.equal(evaluateMeld([copy(0), copy(2), copy(4)], { ...version, jokers: ['gapRun'] }).id, 'sequence');
  const small = [copy(0), copy(1), copy(2), copy(13), copy(13, 1)];
  assert.equal(evaluateMeld(small, { ...version, jokers: ['smallHu'] }).id, 'pingHu');
  assert.equal(evaluateMeld(small, { ...version, jokers: ['smallHu'], huBlocked: true }), null);
});

test('持有八个锦囊后，小铺拒绝购买第九个', () => {
  const run = createRun(operationId(9), { seed: 77 });
  const kits = ['double', 'ginkgo', 'lamp', 'terminal', 'wealthChips', 'clay', 'silk', 'bloom'];
  Object.assign(run, {
    phase: 'shop', gold: 100,
    shop: { jokers: [...kits, 'lastStand'], planets: [], tarots: [], props: [], rerollCost: 3 },
  });
  for (const item of kits) {
    assert.equal(moveRun(run, { action: 'buy-joker', item }).error, undefined);
  }
  assert.match(moveRun(run, { action: 'buy-joker', item: 'lastStand' }).error, /最多 8 个/);
  assert.deepEqual(run.jokers, kits);
  assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
  assert.deepEqual(run.shop.jokers, []);
  assert.equal(new Set(run.shop.offeredJokers).size, 4);
});

test('加摸从 1 金币递增至 8 金币，封顶后保持 8 金币且都算手气牌', () => {
  const kinds = [0, 1, 2, 3, 4, 5, 9, 10, 11];
  const tiles = kinds.map(kind => copy(kind));
  const deck = [18, 19, 20, 21, 22, 23, 24, 25, 26].map(kind => copy(kind).id);
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand: tiles, deck }) });
  run.gold = 50;
  for (const cost of [1, 2, 3, 4, 5, 6, 7, 8, 8]) {
    assert.equal(publicRun(run).nextDrawCost, cost);
    const before = run.gold;
    const ids = run.hand.length >= HAND_LIMIT ? [run.hand[0].id] : [];
    assert.equal(moveRun(run, { action: 'draw', ids }).error, undefined);
    assert.equal(run.gold, before - cost);
    assert.equal(run.hand.at(-1).paid, true);
    assert.equal(run.discards, 3);
  }
  Object.assign(run, { round: 3, phase: 'shop', openingStep: null });
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(publicRun(run).nextDrawCost, 1);
  assert.equal(run.discards, 3);
});
test('顺手而为保留三种顺子的出牌次数，旧牌局仍只为三张顺子免次数', () => {
  const cases = [
    { rulesVersion: CURRENT_RULES, kinds: [0, 1, 2], meld: 'sequence', remaining: 1 },
    { rulesVersion: CURRENT_RULES, kinds: [0, 1, 2, 3], meld: 'fourRun', remaining: 1 },
    { rulesVersion: CURRENT_RULES, kinds: [0, 1, 2, 3, 4], meld: 'long', remaining: 1 },
    { rulesVersion: CURRENT_RULES, kinds: [0, 0], meld: 'pair', remaining: 0 },
    { rulesVersion: 75, kinds: [0, 1, 2, 3], meld: 'fourRun', remaining: 0 },
  ];
  for (const { rulesVersion, kinds, meld, remaining } of cases) {
    const tiles = kinds.map((kind, index) => copy(kind, kind === kinds[index - 1] ? 1 : 0));
    const hand = [...tiles, ...[9, 10, 11, 12, 13, 14].map(kind => copy(kind))];
    const deck = [18, 19, 20, 21, 22, 23].map(kind => copy(kind).id);
    const run = createRun(operationId(1), { seed: 5, rulesVersion, opening: () => ({ hand, deck }) });
    Object.assign(run, { round: 1, plays: 1, jokers: ['freeSequence', 'lastStand'] });
    const ids = tiles.map(tile => tile.id);
    assert.equal(moveRun(run, { action: 'play', ids }).error, undefined);
    assert.equal(run.lastPlay.id, meld);
    assert.equal(run.plays, remaining);
    assert.equal(run.lastPlay.triggers.some(trigger => trigger.startsWith('压轴戏')), remaining === 0);
    if (remaining) assert.equal(run.hand.length, 11);
  }
});

test('按服务端重放结算前两关的牌局并更新排行榜', async () => {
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
    ],
    topScores: [{ id: operationId(8), points: 5, cleared: 1, settledAt: fixtureTime, totalRounds: 8 }],
  };
  await kv.put('treasure', JSON.stringify(row));
  const settle = { action: 'settle', local: true, rulesVersion: CURRENT_RULES, token,
    runId: operationId(1), operationId: operationId(3), moves: completed.moves, gold: 9999, cleared: 8 };
  const current = await (await api(mahjong, kv, settle)).json();
  assert.equal(current.scores.length, 2);
  assert.equal(current.scores[1].points, 5);
  const repeat = await (await api(mahjong, kv, { ...settle, operationId: operationId(5) })).json();
  assert.deepEqual(repeat.receipt, current.receipt);
});

test('独立麻将的牌局也会出现在今日记录里', async () => {
  const kv = memoryKv(0, 0);
  const start = { action: 'start', local: true, token, operationId: operationId(1), rulesVersion: CURRENT_RULES };
  assert.equal((await api(freeMahjong, kv, start)).status, 200);
  const reading = async () => (await onRecords({ request: new Request('http://garden.test/'), kv })).json();
  const playing = (await reading()).records;
  assert.equal(playing.length, 1);
  assert.equal(playing[0].mode, 'free');
  assert.equal(playing[0].reason, 'playing');
  assert.ok(Number.isFinite(playing[0].startedAt));

  const settle = { action: 'settle', local: true, token, runId: operationId(1),
    operationId: operationId(2), rulesVersion: CURRENT_RULES, moves: [] };
  assert.equal((await api(freeMahjong, kv, settle)).status, 200);
  const settled = (await reading()).records;
  assert.equal(settled.length, 1);
  assert.equal(settled[0].reason, 'left');
  assert.ok(Number.isFinite(settled[0].startedAt));
  assert.ok(Number.isFinite(settled[0].endedAt));
});

test('后院牌桌与独立麻将的记录按时间合并', async () => {
  const kv = memoryKv(20, 1);
  assert.equal((await api(mahjong, kv, { action: 'start', local: true, token,
    operationId: operationId(1), rulesVersion: CURRENT_RULES, walletRevision: 0 })).status, 200);
  assert.equal((await api(freeMahjong, kv, { action: 'start', local: true, token,
    operationId: operationId(2), rulesVersion: CURRENT_RULES })).status, 200);
  const { records } = await (await onRecords({ request: new Request('http://garden.test/'), kv })).json();
  assert.equal(records.length, 2);
  assert.deepEqual(records.map(record => record.mode).sort(), ['free', 'garden']);
  assert.ok(records.every(record => record.reason === 'playing'));
});


test('点化符上架就锁定牌种，买下即点化该种牌，同种子结果一致', () => {
  const build = () => {
    const run = createRun(operationId(1), { seed: 6 });
    // 起手先刷一次货架，让符牌按种子洗出真实的牌符组合。
    Object.assign(run, { phase: 'shop', cleared: 1, gold: 30,
      shop: { jokers: [], planets: [], tarots: ['gild'], props: [], rerollCost: 3 } });
    assert.equal(moveRun(run, { action: 'reroll' }).error, undefined);
    return run;
  };
  const a = build();
  const b = build();
  assert.deepEqual(a.shop.tarotKinds, b.shop.tarotKinds);
  // 只看货架上真实上架的、会点化牌库的符。
  const offered = a.shop.tarots.find(id => a.shop.tarotKinds[id]);
  assert.ok(offered, '货架应至少上架一张点化符');
  const locked = a.shop.tarotKinds[offered];
  assert.ok(Number.isInteger(locked.kind));
  assert.deepEqual(publicRun(a).tarotKinds, a.shop.tarotKinds);

  assert.equal(moveRun(a, { action: 'buy-tarot', item: offered }).error, undefined);
  const ids = Object.entries(a.enhancements)
    .filter(([, type]) => type === locked.enhance)
    .map(([id]) => Number(id));
  // 点化的正是锁定的那种牌，且整种点化。
  assert.ok(ids.length > 0);
  assert.equal(ids.length, 4);
  assert.ok(ids.every(id => a.tileKinds?.[id] === undefined || a.tileKinds[id] === locked.kind));
  // 这种牌全点化后，货架不再提供。
  assert.ok(!a.shop.enhanceKinds[locked.enhance].includes(locked.kind));
  // 同一张符不能再买。
  assert.ok(moveRun(a, { action: 'buy-tarot', item: offered }).error);
});

test('一路顺按开局版本以 ×1.2 或 ×1.3 累乘，过关后保留', () => {
  const run3 = [copy(0), copy(1), copy(2)];
  for (const [rulesVersion, first, fourth] of [[43, 2.4, 4.1], [CURRENT_RULES, 2.6, 5.7]]) {
    const context = { rulesVersion, jokers: ['straightRun'] };
    assert.equal(evaluateMeld(run3, context).multiplier, first);
    assert.equal(evaluateMeld(run3, { ...context, jokerGrowth: { straightRun: 3 } }).multiplier, fourth);
  }
  // 不是连张牌型时不吃倍率。
  assert.equal(evaluateMeld([copy(8), copy(8, 1)], { jokers: ['straightRun'], jokerGrowth: { straightRun: 3 } }).multiplier, 1);

  const hand = [copy(0), copy(1), copy(2), copy(10), copy(20)];
  const run = createRun(operationId(21), { seed: 5, opening: () => ({ hand, deck: [] }) });
  run.jokers = ['straightRun'];
  run.levels = { sequence: 60 };
  assert.equal(moveRun(run, { action: 'play', ids: [hand[0].id, hand[1].id, hand[2].id] }).error, undefined);
  assert.equal(run.jokerGrowth.straightRun, 1);
  assert.equal(run.phase, 'shop');
  assert.equal(moveRun(run, { action: 'next-round' }).error, undefined);
  assert.equal(run.jokerGrowth.straightRun, 1);
});

test('新牌局收下聚财有道后可聚财，研读牌谱无法解锁', () => {
  const hand = [copy(8), copy(8, 1)];
  const deck = [copy(0).id, copy(1).id];
  const run = createRun(operationId(1), { seed: 5, opening: () => ({ hand, deck }) });
  const convert = { action: 'wealth-convert', ids: hand.map(tile => tile.id) };
  run.levels = { wealthBook: 1 };
  assert.match(moveRun(run, convert).error, /聚财有道/);

  run.levels = {};
  run.phase = 'shop';
  run.shop = { jokers: ['wealthConvert'] };
  assert.equal(moveRun(run, { action: 'buy-joker', item: 'wealthConvert' }).error, undefined);
  assert.deepEqual(run.jokers, ['wealthConvert']);
  assert.equal(run.gold, STARTING_GOLD - 7);

  run.phase = 'playing';
  const plays = run.plays;
  assert.equal(moveRun(run, convert).error, undefined);
  assert.equal(run.gold, STARTING_GOLD - 7 + 2);
  assert.equal(run.roundWealthChips, 36);
  assert.equal(run.discards, DISCARDS_PER_ROUND - 1);
  assert.equal(run.plays, plays);
  assert.equal(run.hand.length, hand.length);
});

test('聚财新旧编号都能按原牌局结算，错误手牌仍拒绝', async () => {
  const ids = [96, 6, 98, 7];
  const move = recordMove('wealth-convert', { ids });
  assert.deepEqual(move, [22, ids]);
  for (const rulesVersion of [60, 61]) {
    const opening = [[2, [69, 11, 53, 8, 52, 71]], [4, 'wealthBook'], [7, null]];
    assert.equal(replayRun('bad', 7, [...opening, [-1, [96, 96]]], { rulesVersion }), null);
    for (const entry of [move, [-1, ids]]) {
      const kv = memoryKv(20, 0);
      const row = await kv.get('treasure');
      const runId = operationId(1);
      row.state.mahjong = { localTickets: [{ id: runId, token, rulesVersion, seed: 7 }] };
      await kv.put('treasure', JSON.stringify(row));
      const moves = [...opening, entry];
      const replay = replayRun(runId, 7, moves, { rulesVersion });
      assert.ok(replay.run.roundWealthChips > 0);
      const response = await api(mahjong, kv, { action: 'settle', local: true, token,
        runId, rulesVersion, operationId: operationId(2), moves });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).receipt.points, 512);
    }
  }
});

test('独立麻将回放失败后可确认放弃，不重复记账', async () => {
  const kv = memoryKv(0, 0);
  const base = { local: true, token, rulesVersion: CURRENT_RULES };
  const runId = operationId(1);
  await api(freeMahjong, kv, { ...base, action: 'start', operationId: runId });
  const settle = { ...base, runId, action: 'settle', operationId: operationId(2), moves: [[-1, [1, 2]]] };
  const failed = await api(freeMahjong, kv, settle);
  assert.equal(failed.status, 400);
  assert.equal((await failed.json()).code, 'invalid_replay');
  for (let i = 0; i < 2; i++) {
    assert.equal((await api(freeMahjong, kv, { ...settle, action: 'restart', operationId: operationId(3) })).status, 200);
  }
  const { records } = await (await onRecords({ request: new Request('http://garden.test/'), kv })).json();
  assert.deepEqual(records.map(record => record.reason), ['abandoned']);
  assert.equal((await api(freeMahjong, kv, { ...settle, moves: [] })).status, 409);
});
