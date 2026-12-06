import {
  TICKET_ITEM_ID, ENTRY_FEE, STARTING_GOLD, REROLL_BASE_COST, MAX_JOKERS,
  STARTING_HAND, HAND_LIMIT, PLAYS_PER_ROUND, DISCARDS_PER_ROUND, PLANET_COST,
  BLINDS, BOSS_MODIFIERS, ENHANCEMENTS, JOKERS, MELDS, TAROTS,
  evaluateMeld, extraDrawCost, calculateReward, jokerSellValue, tileKind, tileName,
} from '../../tree/mahjong-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const DAY = 86400000;
const RECEIPT_RETENTION = 7 * DAY;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACTIONS = ['status', 'start', 'draw', 'discard', 'play', 'buy-joker', 'sell-joker', 'buy-planet', 'buy-tarot', 'reroll', 'next-round', 'settle'];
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

function makeTile(id, enhancements = {}, paid = false) {
  const enhance = enhancements[id];
  return { id, kind: tileKind(id), ...(enhance && { enhance }), ...(paid && { paid: true }) };
}

function drawFromDeck(run, count, paid = false) {
  const taken = run.deck.slice(0, Math.max(0, count));
  if (!taken.length) return [];
  run.deck = run.deck.slice(taken.length);
  run.hand = [...run.hand, ...taken.map(id => makeTile(id, run.enhancements, paid))];
  return taken;
}

export function dealOpening(shuffleDeck = shuffle, enhancements = {}) {
  const tiles = Array.from({ length: 108 }, (_, id) => id);
  for (;;) {
    const deck = shuffleDeck(tiles);
    const hand = deck.slice(0, STARTING_HAND).map(id => makeTile(id, enhancements));
    const kinds = new Set(hand.map(entry => entry.kind));
    const pair = kinds.size < hand.length;
    const sequence = [...kinds].some(kind => kind % 9 <= 6 && kinds.has(kind + 1) && kinds.has(kind + 2));
    if (pair || sequence) return { hand, deck: deck.slice(STARTING_HAND) };
  }
}

function rollShop(run, shuffleItems, rewardSummary = null, rerollCost = REROLL_BASE_COST) {
  const availableJokers = Object.keys(JOKERS).filter(id => !run.jokers.includes(id));
  const jokers = shuffleItems(availableJokers).slice(0, 3);
  const planets = shuffleItems(MELDS.map(meld => meld.id)).slice(0, 2);
  const tarots = shuffleItems(Object.keys(TAROTS)).slice(0, 2);
  return { jokers, planets, tarots, rerollCost, rewardSummary, notice: '' };
}

function publicRun(run) {
  const remaining = Array(27).fill(0);
  for (const id of run.deck) remaining[tileKind(id)] += 1;
  const enhancedCounts = { gold: 0, ruby: 0, jade: 0 };
  for (const type of Object.values(run.enhancements ?? {})) {
    if (Object.hasOwn(enhancedCounts, type)) enhancedCounts[type] += 1;
  }
  const {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws = 0, jokers, levels, hand, lastFamily, lastPlay, shop, recentIds = [], updatedAt,
  } = run;
  return {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws, nextDrawCost: extraDrawCost(roundDraws),
    jokers, levels, hand, lastFamily, lastPlay, shop, recentIds, enhancedCounts,
    deckCount: run.deck.length, expiresAt: updatedAt + DAY, remaining,
  };
}

function view(ledger, coins, tickets, token, runId) {
  const { active, receipts } = ledger;
  if (active?.token === token && (!runId || active.id === runId)) return { coins, tickets, table: 'playing', game: publicRun(active) };
  const receipt = token && receipts.find(entry => entry.token === token && (!runId || entry.id === runId));
  const table = active ? 'busy' : 'open';
  return { coins, tickets, table, ...(receipt && { receipt: receipt.summary }) };
}

function finish(ledger, coins, now, reason) {
  const { token, id, points, cleared, lastPlay, jokers } = ledger.active;
  const payout = Math.min(calculateReward(points, cleared), TREASURE_COIN_LIMIT - coins);
  const summary = {
    id, points, cleared, totalRounds: BLINDS.length, jokersCount: jokers.length,
    entryFee: ENTRY_FEE, payout, net: payout - ENTRY_FEE, reason, lastPlay,
  };
  ledger.active = null;
  ledger.receipts = [{ id, token, settledAt: now, summary }, ...ledger.receipts];
  return coins + payout;
}

function selectTiles(hand, ids, min, max) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null;
  const selected = hand.filter(entry => ids.includes(entry.id));
  return selected.length === ids.length ? selected : null;
}

function play(run, ids, shuffleItems) {
  const selected = selectTiles(run.hand, ids, 2, 5);
  if (!selected) return { error: '请选择 2–5 张手牌出牌。' };
  if (run.boss === 'minThree' && selected.length < 3) return { error: '本关「重手令」生效：每次至少选择 3 张牌。' };
  const meld = evaluateMeld(selected, {
    jokers: run.jokers, levels: run.levels, lastFamily: run.lastFamily,
    gold: run.gold, playsLeft: run.plays, boss: run.boss,
  });
  if (!meld) return { error: '所选的牌无法组成有效牌型。' };
  run.hand = run.hand.filter(entry => !ids.includes(entry.id));
  run.points += meld.score;
  run.roundPoints += meld.score;
  run.plays -= 1;
  run.lastFamily = meld.family;
  run.lastPlay = meld;
  const blind = BLINDS[run.round];
  if (run.roundPoints >= blind.target) {
    run.cleared += 1;
    run.recentIds = [];
    if (run.cleared === BLINDS.length) return { reason: 'cleared' };
    const base = blind.reward;
    const handsBonus = run.plays;
    const interest = Math.min(5, Math.floor(run.gold / 5));
    const total = base + handsBonus + interest;
    run.gold += total;
    run.phase = 'shop';
    run.shop = rollShop(run, shuffleItems, { base, handsBonus, interest, total });
    return {};
  }
  if (!run.plays) {
    run.recentIds = [];
    return { reason: 'failed' };
  }
  run.recentIds = drawFromDeck(run, STARTING_HAND - run.hand.length);
  return {};
}

function move(run, input, { opening, shuffleItems }) {
  const { action, ids, item } = input;
  if (action === 'settle') return { reason: 'left' };

  if (action === 'sell-joker') {
    const index = run.jokers.indexOf(item);
    if (index === -1) return { error: '你还没有收下这枚锦囊。' };
    run.jokers = run.jokers.filter((_, i) => i !== index);
    const refund = jokerSellValue(item);
    run.gold += refund;
    if (run.shop) run.shop = { ...run.shop, notice: `已退换「${JOKERS[item].name}」，收回 ${refund} 花币。` };
    return {};
  }

  if (run.phase === 'shop') {
    if (action === 'buy-joker') {
      if (!run.shop?.jokers.includes(item)) return { error: '小铺里没有这枚锦囊。' };
      if (run.jokers.length >= MAX_JOKERS) return { error: `锦囊栏已满（最多 ${MAX_JOKERS} 枚），可先退换一枚。` };
      const cost = JOKERS[item].cost;
      if (run.gold < cost) return { error: `花币不够，请「${JOKERS[item].name}」需要 ${cost} 花币。` };
      run.gold -= cost;
      run.jokers = [...run.jokers, item];
      run.shop = { ...run.shop, jokers: run.shop.jokers.filter(id => id !== item), notice: `已收入锦囊「${JOKERS[item].name}」。` };
      return {};
    }
    if (action === 'buy-planet') {
      if (!run.shop?.planets.includes(item)) return { error: '小铺里没有这卷牌谱。' };
      if (run.gold < PLANET_COST) return { error: `花币不够，研读牌谱需要 ${PLANET_COST} 花币。` };
      const meld = MELDS.find(entry => entry.id === item);
      run.gold -= PLANET_COST;
      const nextLevel = (run.levels[item] ?? 1) + 1;
      run.levels = { ...run.levels, [item]: nextLevel };
      run.shop = { ...run.shop, planets: run.shop.planets.filter(id => id !== item), notice: `「${meld.name}」已精进至 ${nextLevel} 阶！` };
      return {};
    }
    if (action === 'buy-tarot') {
      if (!run.shop?.tarots.includes(item)) return { error: '小铺里没有这张点化符。' };
      const tarot = TAROTS[item];
      if (run.gold < tarot.cost) return { error: `花币不够，请「${tarot.name}」需要 ${tarot.cost} 花币。` };
      run.gold -= tarot.cost;
      let notice = `已施展「${tarot.name}」。`;
      if (tarot.grantGold) {
        run.gold += tarot.grantGold;
        notice = `「${tarot.name}」生财：收获 ${tarot.grantGold} 花币！`;
      } else if (tarot.enhance) {
        const enhancements = { ...run.enhancements };
        const pool = Array.from({ length: 108 }, (_, id) => id).filter(id => !enhancements[id]);
        const chosen = shuffleItems(pool).slice(0, tarot.count);
        for (const id of chosen) enhancements[id] = tarot.enhance;
        run.enhancements = enhancements;
        const names = chosen.map(id => tileName(tileKind(id))).join('、');
        notice = chosen.length
          ? `已将 ${names} 点化为${ENHANCEMENTS[tarot.enhance].name}（下局起洗入牌堆）！`
          : '整副牌堆都已经点化满啦。';
      }
      run.shop = { ...run.shop, tarots: run.shop.tarots.filter(id => id !== item), notice };
      return {};
    }
    if (action === 'reroll') {
      const cost = run.shop?.rerollCost ?? REROLL_BASE_COST;
      if (run.gold < cost) return { error: `换一批货品需要 ${cost} 花币。` };
      run.gold -= cost;
      run.shop = rollShop(run, shuffleItems, run.shop.rewardSummary, cost + 1);
      run.shop.notice = '已换上一批新货。';
      return {};
    }
    if (action === 'next-round') {
      run.round += 1;
      const blind = BLINDS[run.round];
      const boss = blind.boss ? shuffleItems(Object.keys(BOSS_MODIFIERS))[0] : null;
      const dealt = opening(run.enhancements);
      run.phase = 'playing';
      run.boss = boss;
      run.hand = dealt.hand;
      run.deck = dealt.deck;
      run.roundPoints = 0;
      run.plays = PLAYS_PER_ROUND;
      run.discards = boss === 'fewDiscards' ? 1 : DISCARDS_PER_ROUND;
      run.roundDraws = 0;
      run.lastFamily = null;
      run.lastPlay = null;
      run.shop = null;
      run.recentIds = [];
      return {};
    }
    return { error: '当前处于局间商店，请选购或点击「下一关」。' };
  }

  if (action === 'draw') {
    if (run.hand.length >= HAND_LIMIT) return { error: `手牌已达 ${HAND_LIMIT} 张上限，先出牌或换牌。` };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const cost = extraDrawCost(run.roundDraws ?? 0);
    if (run.gold < cost) return { error: `本次加摸需要 ${cost} 花币。` };
    run.gold -= cost;
    run.roundDraws = (run.roundDraws ?? 0) + 1;
    run.recentIds = drawFromDeck(run, 1, true);
    return {};
  }
  if (action === 'discard') {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    if (!selectTiles(run.hand, ids, 1, 3)) return { error: '每次请选择 1–3 张手牌换掉。' };
    run.hand = run.hand.filter(entry => !ids.includes(entry.id));
    run.discards -= 1;
    run.recentIds = drawFromDeck(run, ids.length);
    return {};
  }
  if (action === 'play') return play(run, ids, shuffleItems);
  return { error: '当前无法执行这项操作。' };
}

export function operateMahjong(store, input, {
  now = Date.now(),
  opening = (enhancements = {}) => dealOpening(shuffle, enhancements),
  shuffleItems = shuffle,
} = {}) {
  const { action, token, operationId, runId, version, walletRevision } = input ?? {};
  if (!ACTIONS.includes(action) || !validId(token) || (runId !== undefined && !validId(runId)) ||
      (action !== 'status' && !validId(operationId)) ||
      (action === 'start' && (!Number.isSafeInteger(walletRevision) || walletRevision < 0)) ||
      (action !== 'status' && action !== 'start' && (!validId(runId) || !Number.isSafeInteger(version) || version < 0))) {
    return { status: 400, body: { error: '牌桌操作无效，请重新使用花开半夏入场券。' } };
  }
  return store.transact(row => {
    const saved = row?.state.mahjong;
    const ledger = { active: saved?.active ?? null, receipts: (saved?.receipts ?? []).filter(entry => now - entry.settledAt < RECEIPT_RETENTION) };
    let coins = row?.state.coins ?? 0;
    const goods = { ...(row?.state.goods ?? {}) };
    let changed = false;
    if (ledger.active && now - ledger.active.updatedAt >= DAY) {
      coins = finish(ledger, coins, now, 'expired');
      changed = true;
    }
    const respond = (status, error, requestedRunId = runId) => {
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      const body = view(ledger, coins, tickets, token, requestedRunId);
      body.walletRevision = (row?.revision ?? 0) + Number(changed);
      if (error) body.error = error;
      return {
        result: { status, body },
        value: changed ? { revision: row.revision + 1, state: { ...row.state, coins, goods, mahjong: ledger } } : undefined,
      };
    };
    if (action === 'status') return respond(200);
    if (action === 'start') {
      if (ledger.receipts.some(entry => entry.id === operationId && entry.token === token)) return respond(200, null, operationId);
      if (ledger.active) {
        if (ledger.active.id === operationId && ledger.active.token === token) return respond(200);
        return respond(409, '牌桌已有一把进行中，本次未消耗入场券。');
      }
      if (row && walletRevision !== row.revision) return respond(409, '宝箱状态已更新，请重试。');
      const tickets = goods[TICKET_ITEM_ID] ?? 0;
      if (tickets < 1) return respond(409, '还没有花开半夏入场券，先去小卖部买一张吧。');
      if (tickets === 1) delete goods[TICKET_ITEM_ID];
      else goods[TICKET_ITEM_ID] = tickets - 1;
      const enhancements = {};
      ledger.active = {
        id: operationId, token, version: 0, updatedAt: now, ...opening(enhancements),
        phase: 'playing', round: 0, boss: null, points: 0, cleared: 0, roundPoints: 0,
        gold: STARTING_GOLD, plays: PLAYS_PER_ROUND, discards: DISCARDS_PER_ROUND, roundDraws: 0,
        jokers: [], levels: {}, enhancements, lastFamily: null, lastPlay: null, shop: null, recentIds: [],
      };
      changed = true;
      return respond(200);
    }
    if (ledger.receipts.some(entry => entry.id === runId && entry.token === token)) return respond(200);
    const active = ledger.active;
    if (!active || active.id !== runId || active.token !== token) return respond(409, '这把牌已结束，或由另一位访客在玩。');
    if (active.lastOperation === operationId) return respond(200);
    if (active.version !== version) return respond(409, '牌桌已更新，请按最新状态继续。');
    const next = { ...active };
    const { error, reason } = move(next, input, { opening, shuffleItems });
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
