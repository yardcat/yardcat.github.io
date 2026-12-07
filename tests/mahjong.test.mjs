import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest as mahjong } from '../server/api/garden/mahjong.js';
import { onRequest as treasure } from '../server/api/garden/treasure.js';
import { dealOpening, operateMahjong } from '../server/_shared/mahjong-state.js';
import { createTreasureStore } from '../server/_shared/store.js';
import { createRun, moveRun, publicRun, recordMove, scoringContext } from '../tree/mahjong-engine.mjs';
import {
  BLINDS, CURRENT_RULES, EIGHT_ROUND_RULES, TALENT_RULES, TICKET_ITEM_ID, bestMeldInHand, blindsFor, calculateReward,
  evaluateMeld, jokerSellValue, resolvePlaySelection, rewardFor, talentRewardFor, tileKind, waitingTiles,
} from '../tree/mahjong-rules.mjs';

const token = '11111111-1111-4111-8111-111111111111';
const otherToken = '22222222-2222-4222-8222-222222222222';
const fixtureTime = Date.UTC(2026, 11, 6, 12);
const day = 86400000;
const copy = (kind, n = 0, enhance) => ({ id: kind * 4 + n, kind, ...(enhance && { enhance }) });
const operationId = n => `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;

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

function fixture(coins = 60, tickets = 2) {
  const kv = memoryKv(coins, tickets);
  const store = createTreasureStore(kv);
  const openingIds = [0, 1, 36, 40, 44, 16, 20, 24, 28];
  const upcoming = [80, 84, 88, 92, 96, 4, 8, 12];
  const used = new Set([...openingIds, ...upcoming]);
  const deck = [...upcoming, ...Array.from({ length: 108 }, (_, id) => id).filter(id => !used.has(id))];
  let next = 0;
  const request = (input, now = fixtureTime) => operateMahjong(store, { token, ...input }, {
    now,
    opening: (enhancements = {}) => ({
      hand: openingIds.map(id => ({ id, kind: tileKind(id), ...(enhancements[id] && { enhance: enhancements[id] }) })),
      deck,
    }),
    shuffleItems: items => [...items],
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
  }), kv });
}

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

  // 手气牌（付费加摸）自带 +10 底分，搭配「好运签」锦囊 +1 倍且 ×1.25 倍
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

test('完整肉鸽循环：过关进商店、买牌灵/升级秘籍/强化灵符/刷新、卖牌灵与 Boss 关', async () => {
  const { start, act } = fixture(60, 2);
  let result = await start();
  assert.equal(result.body.tickets, 1);
  let game = result.body.game;
  assert.equal(game.phase, 'playing');
  assert.equal(game.gold, 6);

  // 第一关目标 120：出 5-8万四连顺 [16, 20, 24, 28]
  // chips = 40 + (10+12+14+16=52) = 92; mult = 3 -> 276 >= 120，直接过第一关！
  game = (await act(game, 'play', { ids: [16, 20, 24, 28] })).body.game;
  assert.equal(game.phase, 'shop');
  assert.equal(game.cleared, 1);
  // 过关赏金：base 5 + 余手 3 + 利息 1 = +9 -> gold 15
  assert.equal(game.gold, 15);
  assert.equal(game.shop.jokers.length, 3);
  assert.equal(game.shop.planets.length, 2);
  assert.equal(game.shop.tarots.length, 2);

  // 买第一张锦囊（银杏签，4 积分）
  const jokerId = game.shop.jokers[0];
  game = (await act(game, 'buy-joker', { item: jokerId })).body.game;
  assert.ok(game.jokers.includes(jokerId));
  assert.equal(game.gold, 11);

  // 买牌谱（3 积分）
  const planetId = game.shop.planets[0];
  game = (await act(game, 'buy-planet', { item: planetId })).body.game;
  assert.equal(game.levels[planetId], 2);
  assert.equal(game.gold, 8);

  // 买点金符（3 积分，强化 3 张普通牌为金边牌）
  game = (await act(game, 'buy-tarot', { item: 'gild' })).body.game;
  assert.equal(game.enhancedCounts.gold, 3);
  assert.equal(game.gold, 5);

  // 退换锦囊收回积分，再刷新商店
  const refund = jokerSellValue(jokerId);
  game = (await act(game, 'sell-joker', { item: jokerId })).body.game;
  assert.equal(game.jokers.length, 0);
  assert.equal(game.gold, 5 + refund);
  if (game.gold >= 3) {
    const beforeCost = game.shop.rerollCost;
    game = (await act(game, 'reroll')).body.game;
    assert.equal(game.shop.rerollCost, beforeCost + 1);
  }

  // 进入第二关，重洗牌库且点化牌被带入
  game = (await act(game, 'next-round')).body.game;
  assert.equal(game.phase, 'playing');
  assert.equal(game.round, 1);
  assert.equal(game.hand.length, 9);
  assert.equal(game.nextDrawCost, 1);
  assert.ok(game.hand.some(tile => tile.enhance === 'gold'));

  // 递增费用加摸：第 1 次 1 积分、第 2 次 2 积分，摸上来的牌带 paid 手气标记
  const goldBeforeDraw = game.gold;
  if (goldBeforeDraw >= 3) {
    game = (await act(game, 'draw')).body.game;
    assert.equal(game.hand.length, 10);
    assert.equal(game.gold, goldBeforeDraw - 1);
    assert.equal(game.nextDrawCost, 2);
    assert.equal(game.hand.at(-1).paid, true);
    game = (await act(game, 'draw')).body.game;
    assert.equal(game.hand.length, 11);
    assert.equal(game.gold, goldBeforeDraw - 3);
    assert.equal(game.nextDrawCost, 3);
  }
  const countBeforeDiscard = game.hand.length;
  game = (await act(game, 'discard', { ids: [game.hand[0].id, game.hand[1].id] })).body.game;
  assert.equal(game.hand.length, countBeforeDiscard);
  assert.equal(game.discards, 2);

  // 打过第二关（目标 300）：四连顺 276 + 对子 [0, 1] 19 -> 295，再出顺子 [36, 40, 44] 过第二关
  game = (await act(game, 'play', { ids: [16, 20, 24, 28] })).body.game;
  if (game.phase === 'playing') {
    game = (await act(game, 'play', { ids: [36, 40, 44] })).body.game;
  }
  assert.equal(game.phase, 'shop');
  game = (await act(game, 'next-round')).body.game;
  assert.equal(game.round, 2);
  assert.ok(Boolean(game.boss));
});

test('可连续购买花开半夏入场券、拒绝普通使用、并发开局只扣一张券与超时结算', async () => {
  const noTicket = fixture(100, 0);
  assert.equal((await noTicket.start()).status, 409);

  const synced = await (await api(treasure, noTicket.kv, { action: 'sync' })).json();
  const bought = await (await api(treasure, noTicket.kv, { action: 'buy', item: TICKET_ITEM_ID, revision: synced.treasure.revision })).json();
  assert.equal(bought.treasure.coins, 80);
  assert.equal(bought.treasure.goods[TICKET_ITEM_ID], 1);
  const boughtAgain = await (await api(treasure, noTicket.kv, { action: 'buy', item: TICKET_ITEM_ID, revision: bought.treasure.revision })).json();
  assert.equal(boughtAgain.treasure.coins, 60);
  assert.equal(boughtAgain.treasure.goods[TICKET_ITEM_ID], 2);
  const badUse = await api(treasure, noTicket.kv, { action: 'use', item: TICKET_ITEM_ID, revision: boughtAgain.treasure.revision });
  assert.equal(badUse.status, 400);

  const firstOperation = { action: 'start', walletRevision: boughtAgain.treasure.revision, operationId: operationId(30) };
  const [first, competing] = await Promise.all([
    noTicket.request(firstOperation),
    noTicket.request({ ...firstOperation, operationId: operationId(31), token: otherToken }),
  ]);
  assert.equal(first.status, 200);
  assert.equal(first.body.tickets, 1);
  assert.equal(competing.status, 409);
  assert.equal(competing.body.game, undefined);

  const chest = await (await api(treasure, noTicket.kv, { action: 'sync' })).text();
  assert.equal(JSON.parse(chest).mahjongActive, true);
  assert.doesNotMatch(chest, new RegExp(token));
  assert.equal(JSON.parse(chest).treasure.mahjong, undefined);

  const timedOut = await noTicket.request({ action: 'status' }, fixtureTime + day);
  assert.equal(timedOut.body.receipt.reason, 'expired');
  const revision = (await noTicket.store.read()).revision;
  assert.equal((await noTicket.request({ action: 'status' }, fixtureTime + day + 1)).body.coins, 60);
  assert.equal((await noTicket.store.read()).revision, revision);
});

test('四次出牌未达标自动结算，奖金按 0-5 关封顶', async () => {
  const kv = memoryKv(100, 1);
  const store = createTreasureStore(kv);
  const hand = [copy(0), copy(0, 1), copy(1), copy(1, 1), copy(2), copy(2, 1), copy(3), copy(3, 1)];
  const run = async input => operateMahjong(store, { token, ...input }, {
    now: fixtureTime, opening: () => ({ hand, deck: [] }),
  });
  let result = await run({ action: 'start', walletRevision: 0, operationId: operationId(1) });
  for (let n = 0; n < 4; n += 1) {
    const { id, version, hand: current } = result.body.game;
    result = await run({ action: 'play', runId: id, version, operationId: operationId(n + 2), ids: current.slice(0, 2).map(entry => entry.id) });
  }
  assert.equal(result.body.receipt.reason, 'failed');
  assert.equal(result.body.receipt.cleared, 0);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(cleared => calculateReward(99999, cleared)), [0, 150, 150, 150, 150, 150]);
  assert.equal(calculateReward(200, 1), 2);
  assert.equal(calculateReward(3600, 1), 21);
  assert.equal(BLINDS.length, 5);
});

test('真实牌桌处理器用入场券还原 11 张开局并阻止无效凭证', async () => {
  const kv = memoryKv(20, 1);
  assert.equal((await api(mahjong, kv, { action: 'status' })).status, 400);
  const started = await api(mahjong, kv, { action: 'start', walletRevision: 0, operationId: operationId(1), token });
  assert.equal(started.status, 200);
  const { table, game, coins, tickets } = await started.json();
  assert.equal(table, 'playing');
  assert.equal(coins, 20);
  assert.equal(tickets, 0);
  assert.equal(game.hand.length, 11);
  assert.equal(game.nextDrawCost, 1);
  assert.equal(game.phase, 'playing');
  assert.deepEqual(await (await api(mahjong, kv, { action: 'status', token: otherToken })).json(),
    { coins: 20, tickets: 0, table: 'busy', walletRevision: 1 });
});

test('旧版未结算牌局在 status 时自动安全结算，不返回残缺手牌', async () => {
  const kv = memoryKv(147, 0);
  const store = createTreasureStore(kv);
  const token = '55555555-5555-4555-8555-555555555555';
  const now = 1_700_000_000_000;
  await store.transact(() => ({
    value: {
      revision: 1,
      state: {
        coins: 147,
        goods: {},
        mahjong: {
          active: {
            id: operationId(9),
            token,
            version: 0,
            updatedAt: now,
            hand: Array.from({ length: 15 }, (_, id) => id),
            deck: Array.from({ length: 93 }, (_, id) => id + 15),
            round: 0,
            points: 0,
            cleared: 0,
            roundPoints: 0,
            plays: 3,
            discards: 0,
          },
          receipts: [],
        },
      },
    },
    result: true,
  }));
  const res = await api(mahjong, kv, { action: 'status', token });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.table, 'open');
  assert.equal(body.game, undefined);
  assert.equal(body.receipt?.reason, 'expired');
  assert.equal(body.receipt?.jokersCount, 0);
});

test('重开操作放弃当前牌局与数据，不返还入场券或沙币', async () => {
  const kv = memoryKv(20, 2);
  const started = await api(mahjong, kv, { action: 'start', walletRevision: 0, operationId: operationId(1), token });
  assert.equal(started.status, 200);
  const restarted = await api(mahjong, kv, { action: 'restart', operationId: operationId(2), token: otherToken });
  assert.equal(restarted.status, 200);
  const body = await restarted.json();
  assert.equal(body.table, 'open');
  assert.equal(body.game, undefined);
  assert.equal(body.receipt, undefined);
  assert.equal(body.coins, 20);
  assert.equal(body.tickets, 1);
});

test('五关本地牌局强制关闭，旧入场记录被清理且不能补结算', async () => {
  const kv = memoryKv(20, 1);
  const row = await kv.get('treasure');
  row.state.mahjong = {
    lastStart: operationId(1),
    localTickets: [
      { id: operationId(2), token },
      { id: operationId(3), token: otherToken, rulesVersion: EIGHT_ROUND_RULES, seed: 5 },
    ],
    topScores: [{ id: operationId(4), points: 1000, cleared: 4, settledAt: fixtureTime, totalRounds: 5 }],
  };
  await kv.put('treasure', JSON.stringify(row));
  const settled = await api(mahjong, kv, {
    action: 'settle', local: true, operationId: operationId(5), runId: operationId(1), token,
    points: 360, cleared: 2, jokersCount: 1, reason: 'left',
  });
  assert.equal(settled.status, 410);
  const settleBody = await settled.json();
  assert.equal(settleBody.coins, 20);
  assert.equal(settleBody.receipt, undefined);
  assert.equal(settleBody.topScores[0].points, 1000);
  const started = await api(mahjong, kv, {
    action: 'start', local: true, walletRevision: settleBody.walletRevision, operationId: operationId(6), token,
  });
  assert.equal(started.status, 410);
  assert.equal((await started.json()).tickets, 1);
  const saved = (await kv.get('treasure')).state.mahjong;
  assert.equal(saved.lastStart, undefined);
  assert.deepEqual(saved.localTickets, [row.state.mahjong.localTickets[1]]);
});

test('八关定缺会检查未选手牌，亮听命中后牌张和出牌次数只结算一次', () => {
  const wait = [copy(9), copy(10), copy(11), copy(3), copy(4), copy(15), copy(15, 1)];
  const miss = copy(20);
  const win = copy(2);
  const alternate = copy(5);
  const run = createRun(operationId(1), {
    seed: 5,
    opening: () => ({
      hand: [...wait, copy(0), copy(1), copy(13), copy(19)],
      deck: [miss.id, win.id, alternate.id, copy(6).id],
    }),
  });
  Object.assign(run, { round: 2, cleared: 2, boss: 'missingSuit', openingStep: 'exchange' });

  assert.deepEqual(blindsFor(CURRENT_RULES).map(blind => blind.target), [240, 600, 1200, 2200, 3800, 6000, 9000, 14000]);
  assert.equal(moveRun(run, { action: 'skip-exchange' }).error, undefined);
  assert.equal(moveRun(run, { action: 'choose-suit', item: 2 }).error, undefined);
  const ids = wait.map(tile => tile.id);
  assert.ok(moveRun(run, { action: 'listen', ids }).error);
  run.hand = run.hand.filter(tile => tile.kind !== 19);
  assert.equal(moveRun(run, { action: 'listen', ids }).error, undefined);
  assert.deepEqual(run.listenChoices.map(tile => tile.id), [win.id, alternate.id]);
  const chosen = run.listenChoices[0];
  assert.equal(chosen.selfDrawBonus, 49);
  assert.equal(run.plays, 4);
  assert.equal(run.discards, 2);
  assert.equal(moveRun(run, { action: 'finish-listen', item: win.id }).error, undefined);
  assert.equal(run.roundPoints, 376);
  assert.equal(run.roundPoints, chosen.score);
  assert.equal(run.selfDrawUsed, true);
  assert.equal(run.plays, 3);
  assert.ok(moveRun(run, { action: 'finish-listen', item: alternate.id }).error);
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
  const run = start(CURRENT_RULES);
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

test('天赋结算以过关数为门槛，余分奖励封顶，原八关规则不产出天赋点', () => {
  const version = { rulesVersion: CURRENT_RULES };
  assert.deepEqual(talentRewardFor({ ...version, cleared: 1, gold: 60 }), { base: 0, bonus: 0, total: 0 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 2, gold: 4 }), { base: 1, bonus: 0, total: 1 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 5, gold: 15 }), { base: 4, bonus: 3, total: 7 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 5, gold: 30 }), { base: 4, bonus: 3, total: 7 });
  assert.deepEqual(talentRewardFor({ ...version, cleared: 8, gold: 0 }), { base: 8, bonus: 0, total: 8 });
  assert.equal(talentRewardFor({ rulesVersion: EIGHT_ROUND_RULES, cleared: 5, gold: 30 }), null);
});

test('天赋在指定关卡生效，免费加摸无手气标记，大胡加底分每关只触发一次', () => {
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
  assert.equal(evaluateMeld(shortHu, scoringContext(run)).talentChips, undefined);
  const scored = evaluateMeld(tiles, scoringContext(run));
  assert.equal(scored.talentChips, 25);
  assert.equal(moveRun(run, { action: 'play', ids: tiles.map(tile => tile.id) }).error, undefined);
  assert.equal(run.lastPlay.score, scored.score);
  assert.equal(evaluateMeld(tiles, scoringContext(run)).talentChips, undefined);

  for (const [round, expected] of [[2, 4], [3, 3], [4, 4], [5, 4], [6, 3]]) {
    Object.assign(run, { round, phase: 'shop', openingStep: null });
    assert.equal(moveRun(run, { action: 'next-round' }, { opening }).error, undefined);
    assert.equal(run.discards, expected);
    assert.equal(evaluateMeld(tiles, scoringContext(run)).talentChips, 25);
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
  assert.equal(retry.talents.points, 40);
  const resume = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token })).json();
  assert.equal(resume.talents.levels.draw, 1);
  assert.deepEqual(resume.localResume, first.localStart);
  const newRun = await (await api(mahjong, kv, { ...start, token: otherToken,
    operationId: operationId(4), walletRevision: resume.walletRevision })).json();
  assert.equal(newRun.localStart.talentLevels.draw, 1);
  const oldClient = await (await api(mahjong, kv, { action: 'status', rulesVersion: EIGHT_ROUND_RULES, token: otherToken })).json();
  assert.equal(oldClient.localResume, undefined);
  const abandoned = await (await api(mahjong, kv, { action: 'restart', local: true, rulesVersion: CURRENT_RULES,
    token: otherToken, runId: newRun.localStart.id, operationId: operationId(5) })).json();
  assert.equal(abandoned.talents.points, 40);
  const snapshot = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token: otherToken })).json();
  assert.equal(snapshot.localResume, undefined);
});

test('旧八关可以继续结算，新版只按服务端重放发一次天赋点，并合用八关榜', async () => {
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
  };
  await kv.put('treasure', JSON.stringify(row));
  const settle = { action: 'settle', local: true, rulesVersion: CURRENT_RULES, token,
    runId: operationId(1), operationId: operationId(3), moves: completed.moves, gold: 9999, cleared: 8 };
  const oldStatus = await (await api(mahjong, kv, { action: 'status', rulesVersion: CURRENT_RULES, token: otherToken })).json();
  assert.equal(oldStatus.localResume.rulesVersion, EIGHT_ROUND_RULES);
  const previous = await (await api(mahjong, kv, { ...settle, rulesVersion: EIGHT_ROUND_RULES, token: otherToken,
    runId: operationId(2), operationId: operationId(4) })).json();
  assert.equal(previous.receipt.points, completed.run.points);
  assert.equal(previous.receipt.talentReward, undefined);
  assert.equal(previous.talents.points, 0);
  const current = await (await api(mahjong, kv, settle)).json();
  const expected = talentRewardFor(completed.run);
  assert.ok(expected.total > 0);
  assert.deepEqual(current.receipt.talentReward, expected);
  assert.equal(current.talents.points, expected.total);
  assert.equal(current.eightRoundScores.length, 2);
  const repeat = await (await api(mahjong, kv, { ...settle, operationId: operationId(5) })).json();
  assert.deepEqual(repeat.receipt, current.receipt);
  assert.deepEqual(repeat.talents, current.talents);
});
