import {
  STARTING_GOLD, REROLL_BASE_COST, MAX_JOKERS,
  STARTING_HAND, HAND_LIMIT, PLAYS_PER_ROUND, DISCARDS_PER_ROUND, PLANET_COST,
  CURRENT_RULES, ELITE_TARGET, ENHANCEMENTS, JOKERS, MELD_BY_ID, MELDS, SELF_DRAW_RULES, TAROTS,
  TALENT_DISCARD_ROUNDS, TALENT_HU_CHIPS, blindsFor, evaluateMeld, extraDrawCost, hasTalents, isEightRoundRules,
  jokerSellValue, normalizeTalentLevels, rewardFor, talentRewardFor, tileKind, tileName, tileSuit,
} from './mahjong-rules.mjs?v=3.6.4';

const DAY = 86400000;

export function shuffle(items) {
  const order = [...items];
  const entropy = crypto.getRandomValues(new Uint32Array(order.length));
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(entropy[i] / 4294967296 * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function seededShuffle(run, key, items) {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index -= 1) {
    // 货架刷新与考题各走自己的随机序列，购物次数不会改变下一副牌墙。
    const position = run[key] = (run[key] + 0x6D2B79F5) >>> 0;
    let value = Math.imul(position ^ (position >>> 15), position | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    const fraction = ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    const chosen = Math.floor(fraction * (index + 1));
    [order[index], order[chosen]] = [order[chosen], order[index]];
  }
  return order;
}

// 编号随规则版本固定，保证完整牌局能在现有请求体大小内结算。
const RECORDED_ACTIONS = ['draw', 'discard', 'play', 'buy-joker', 'sell-joker', 'buy-planet',
  'buy-tarot', 'reroll', 'next-round', 'opening-exchange', 'skip-exchange', 'choose-suit', 'listen',
  'finish-listen', 'move-joker', 'claim-planet'];

export function recordMove(action, details = {}) {
  return [RECORDED_ACTIONS.indexOf(action), details.ids ?? details.item ?? null];
}

export function replayRun(id, seed, moves, { rulesVersion, talentLevels } = {}) {
  const run = createRun(id, { seed, rulesVersion, talentLevels });
  let reason;
  for (const entry of moves) {
    if (reason || !Array.isArray(entry) || entry.length !== 2 || !Number.isInteger(entry[0])) return null;
    const [code, value] = entry;
    const action = RECORDED_ACTIONS[code];
    if (!action) return null;
    if (Array.isArray(value) ? value.length > HAND_LIMIT || value.some(id => typeof id !== 'string' && !Number.isInteger(id))
      : value !== null && typeof value !== 'string' && !Number.isInteger(value)) return null;
    const result = moveRun(run, { action, ...(Array.isArray(value) ? { ids: value } : { item: value }) });
    if (result.error) return null;
    reason = result.reason;
  }
  return { run, reason: reason ?? 'left' };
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
  const directed = run.roundMelds?.length ? shuffleItems(run.roundMelds)[0] : null;
  const otherPlanets = shuffleItems(MELDS.map(meld => meld.id).filter(id => id !== directed));
  const planets = directed ? [directed, otherPlanets[0]] : otherPlanets.slice(0, 2);
  const tarots = shuffleItems(Object.keys(TAROTS)).slice(0, 2);
  return { jokers, planets, tarots, rerollCost, rewardSummary, notice: '' };
}

export function createRun(id, { now = Date.now(), opening, seed, rulesVersion = CURRENT_RULES, talentLevels } = {}) {
  const enhancements = {};
  const random = seed === undefined ? {} : {
    wallRandom: seed, shopRandom: seed ^ 0x85EBCA77, bossRandom: seed ^ 0xC2B2AE3D,
    rulesVersion,
  };
  const dealt = opening?.(enhancements) ?? dealOpening(
    seed === undefined ? shuffle : items => seededShuffle(random, 'wallRandom', items), enhancements,
  );
  const levelsAtStart = seed !== undefined && hasTalents(rulesVersion) ? normalizeTalentLevels(talentLevels) : null;
  return {
    id,
    version: 0,
    updatedAt: now,
    ...dealt,
    ...random,
    ...(seed !== undefined && { roundResults: [], roundMelds: [] }),
    ...(levelsAtStart && { talentLevels: levelsAtStart, talentDrawsLeft: levelsAtStart.draw, talentHuUsed: false }),
    phase: 'playing',
    round: 0,
    boss: null,
    points: 0,
    cleared: 0,
    roundPoints: 0,
    gold: STARTING_GOLD,
    plays: PLAYS_PER_ROUND,
    discards: DISCARDS_PER_ROUND,
    roundDraws: 0,
    jokers: [],
    levels: {},
    enhancements,
    lastFamily: null,
    lastPlay: null,
    shop: null,
    recentIds: [],
  };
}

function drawCostFor(run) {
  const draws = run.roundDraws ?? 0;
  if (hasTalents(run.rulesVersion) && run.round >= 2 && draws === 0 && run.talentDrawsLeft > 0) return 0;
  return extraDrawCost(draws);
}

export function publicRun(run) {
  const remaining = Array(27).fill(0);
  const remainingEnhanced = {};
  for (const id of run.deck) {
    const kind = tileKind(id);
    remaining[kind] += 1;
    if (run.enhancements?.[id]) (remainingEnhanced[kind] ??= []).push({ kind, enhance: run.enhancements[id] });
  }
  const enhancedCounts = { gold: 0, ruby: 0, jade: 0 };
  for (const type of Object.values(run.enhancements ?? {})) {
    if (Object.hasOwn(enhancedCounts, type)) enhancedCounts[type] += 1;
  }
  const {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws = 0, jokers, levels, hand, lastFamily, lastPlay, shop, recentIds = [], updatedAt,
  } = run;
  const blinds = blindsFor(run.rulesVersion);
  const next = blinds[round + 1];
  return {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws, nextDrawCost: drawCostFor(run),
    jokers, levels, hand, lastFamily, lastPlay, shop, recentIds, enhancedCounts,
    deckCount: run.deck.length, expiresAt: updatedAt + DAY, remaining, remainingEnhanced,
    rulesVersion: run.rulesVersion, totalRounds: blinds.length,
    target: run.elite ? ELITE_TARGET : blinds[round].target,
    nextBoss: run.nextBoss, elite: run.elite, openingStep: run.openingStep,
    missingSuit: run.missingSuit, listenUsed: run.listenUsed, listenChoices: run.listenChoices, listenIds: run.listenIds,
    reorderUsed: run.reorderUsed, elitePrize: run.elitePrize, payout: rewardFor(run),
    ...(hasTalents(run.rulesVersion) && {
      talentReward: talentRewardFor(run), talentLevels: run.talentLevels, talentDrawsLeft: run.talentDrawsLeft,
      talentHuUsed: run.talentHuUsed,
    }),
    ...(run.rulesVersion === SELF_DRAW_RULES && {
      selfDrawTileId: run.selfDrawTileId, selfDrawUsed: run.selfDrawUsed,
    }),
  };
}

function selectTiles(hand, ids, min, max) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null;
  const selected = hand.filter(entry => ids.includes(entry.id));
  return selected.length === ids.length ? selected : null;
}

export function scoringContext(run, selfDrawTileId = run.selfDrawTileId) {
  return {
    jokers: run.jokers, levels: run.levels, lastFamily: run.lastFamily,
    lastMeldId: run.lastPlay?.id, gold: run.gold, playsLeft: run.plays, boss: run.boss,
    rulesVersion: run.rulesVersion,
    talentHuChips: hasTalents(run.rulesVersion) && run.round >= 2 && !run.talentHuUsed
      ? TALENT_HU_CHIPS[run.talentLevels?.hu ?? 0] : 0,
    selfDrawAvailable: run.rulesVersion === SELF_DRAW_RULES && run.round >= 2 && !run.selfDrawUsed,
    selfDrawTileId,
    huBlocked: run.boss === 'missingSuit'
      && (run.missingSuit == null || run.hand.some(tile => tileSuit(tile.kind) === run.missingSuit)),
  };
}

function play(run, ids, shuffleItems, shuffleBoss, listenedTile) {
  const source = listenedTile ? [...run.hand, listenedTile] : run.hand;
  const selected = selectTiles(source, ids, 2, HAND_LIMIT);
  if (!selected) return { error: `请选择 2–${HAND_LIMIT} 张手牌出牌。` };
  if (run.boss === 'minThree' && selected.length < 3) return { error: '本关「重手令」生效：每次至少选择 3 张牌。' };
  const meld = evaluateMeld(selected, scoringContext(run, listenedTile?.id));
  if (!meld) return { error: '所选的牌无法组成有效牌型。' };
  run.listenChoices = null;
  run.listenIds = null;
  run.hand = run.hand.filter(entry => !ids.includes(entry.id));
  run.points += meld.score;
  run.roundPoints += meld.score;
  run.plays -= 1;
  run.lastFamily = meld.family;
  run.lastPlay = meld;
  if (meld.talentChips) run.talentHuUsed = true;
  if (run.rulesVersion === SELF_DRAW_RULES) {
    if (meld.selfDrawBonus !== undefined) run.selfDrawUsed = true;
    run.selfDrawTileId = null;
  }
  const blinds = blindsFor(run.rulesVersion);
  const blind = blinds[run.round];
  const target = run.elite ? ELITE_TARGET : blind.target;
  if (run.roundMelds && !run.roundMelds.includes(meld.id)) run.roundMelds = [...run.roundMelds, meld.id];
  if (run.roundPoints >= target) {
    run.cleared += 1;
    run.recentIds = [];
    if (isEightRoundRules(run.rulesVersion)) {
      run.roundResults = [...run.roundResults, { score: run.roundPoints, target }];
      const nextBoss = blinds[run.round + 1]?.boss;
      run.nextBoss = nextBoss === 'seal' ? shuffleBoss(['sealWan', 'sealTong', 'sealTiao'])[0] : nextBoss;
      run.elitePrize = Boolean(run.elite);
    }
    if (run.cleared === blinds.length) return { reason: 'cleared' };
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

export function moveRun(run, input, options = {}) {
  const eightRounds = isEightRoundRules(run.rulesVersion);
  const shuffleItems = options.shuffleItems ?? (eightRounds ? items => seededShuffle(run, 'shopRandom', items) : shuffle);
  const shuffleWall = eightRounds ? items => seededShuffle(run, 'wallRandom', items) : shuffle;
  const shuffleBoss = options.shuffleItems ?? (eightRounds ? items => seededShuffle(run, 'bossRandom', items) : shuffle);
  const opening = options.opening ?? (enhancements => dealOpening(shuffleWall, enhancements));
  const { action, ids, item } = input;
  if (action === 'settle') return { reason: 'left' };

  if (run.listenChoices?.length) {
    if (action !== 'finish-listen') return { error: '请先选一张命中的牌胡牌。' };
    const tile = run.listenChoices.find(entry => entry.id === item);
    if (!tile) return { error: '请选一张命中的牌。' };
    return play(run, [...run.listenIds, tile.id], shuffleItems, shuffleBoss, tile);
  }

  if (run.openingStep) {
    if (run.openingStep === 'exchange') {
      if (action !== 'opening-exchange' && action !== 'skip-exchange') return { error: '请选择换三张或跳过。' };
      if (action === 'opening-exchange') {
        const selected = selectTiles(run.hand, ids, 3, 3);
        if (!selected || selected.some(tile => tileSuit(tile.kind) !== tileSuit(selected[0].kind))) {
          return { error: '请选择同一门的三张牌。' };
        }
        const bySuit = [0, 1, 2].map(suit => run.deck.filter(id => tileSuit(tileKind(id)) === suit));
        const pool = shuffleWall(bySuit.filter(tiles => tiles.length >= 3))[0];
        if (!pool) return { error: '牌墙里没有足够的同门牌。' };
        const drawn = shuffleWall(pool).slice(0, 3);
        run.hand = [...run.hand.filter(tile => !ids.includes(tile.id)), ...drawn.map(id => makeTile(id, run.enhancements))];
        run.deck = run.deck.filter(id => !drawn.includes(id));
        run.recentIds = drawn;
        run.discards -= 1;
      }
      run.openingStep = 'suit';
      return {};
    }
    if (action !== 'choose-suit' || ![0, 1, 2].includes(item)) return { error: '请选择一门定缺。' };
    run.missingSuit = item;
    run.openingStep = null;
    return {};
  }

  if (action === 'sell-joker') {
    const index = run.jokers.indexOf(item);
    if (index === -1) return { error: '你还没有收下这枚锦囊。' };
    run.jokers = run.jokers.filter((_, i) => i !== index);
    const refund = jokerSellValue(item);
    run.gold += refund;
    if (run.shop) run.shop = { ...run.shop, notice: `已退换「${JOKERS[item].name}」，收回 ${refund} 积分。` };
    return {};
  }

  if (run.phase === 'shop') {
    if (action === 'move-joker') {
      if (!eightRounds || run.cleared !== 7 || run.reorderUsed
        || !Array.isArray(ids) || ids.length !== run.jokers.length || new Set(ids).size !== ids.length
        || ids.some(id => !run.jokers.includes(id)) || ids.every((id, index) => id === run.jokers[index])) {
        return { error: '此时无法调整这枚锦囊。' };
      }
      run.jokers = [...ids];
      run.reorderUsed = true;
      return {};
    }
    if (action === 'claim-planet') {
      if (!run.elitePrize || !Object.hasOwn(MELD_BY_ID, item)) return { error: '请从可领取的牌谱中选一本。' };
      run.levels = { ...run.levels, [item]: (run.levels[item] ?? 1) + 1 };
      run.elitePrize = false;
      return {};
    }
    if (action === 'buy-joker') {
      if (!run.shop?.jokers.includes(item)) return { error: '小铺里没有这枚锦囊。' };
      if (run.jokers.length >= MAX_JOKERS) return { error: `锦囊栏已满（最多 ${MAX_JOKERS} 枚），可先退换一枚。` };
      const cost = JOKERS[item].cost;
      if (run.gold < cost) return { error: `积分不够，请「${JOKERS[item].name}」需要 ${cost} 积分。` };
      run.gold -= cost;
      run.jokers = [...run.jokers, item];
      run.shop = { ...run.shop, jokers: run.shop.jokers.filter(id => id !== item), notice: `已收入锦囊「${JOKERS[item].name}」。` };
      return {};
    }
    if (action === 'buy-planet') {
      if (!run.shop?.planets.includes(item)) return { error: '小铺里没有这卷牌谱。' };
      if (run.gold < PLANET_COST) return { error: `积分不够，研读牌谱需要 ${PLANET_COST} 积分。` };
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
      if (run.gold < tarot.cost) return { error: `积分不够，请「${tarot.name}」需要 ${tarot.cost} 积分。` };
      run.gold -= tarot.cost;
      let notice = `已施展「${tarot.name}」。`;
      if (tarot.grantGold) {
        run.gold += tarot.grantGold;
        notice = `「${tarot.name}」生财：收获 ${tarot.grantGold} 积分！`;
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
      if (run.gold < cost) return { error: `刷新商店需要 ${cost} 积分。` };
      run.gold -= cost;
      run.shop = rollShop(run, shuffleItems, run.shop.rewardSummary, cost + 1);
      run.shop.notice = '已刷新商店货品。';
      return {};
    }
    if (action === 'next-round') {
      if (run.elitePrize) return { error: '请先领取精英桌的牌谱。' };
      const elite = item === 'elite';
      if (elite && (!eightRounds || run.cleared !== 3)) return { error: '此时无法选择精英桌。' };
      const blind = blindsFor(run.rulesVersion)[run.round + 1];
      if (!blind) return { error: '本场牌局已打完。' };
      const boss = eightRounds ? run.nextBoss ?? null
        : blind.boss ? shuffleItems(['sealWan', 'sealTong', 'sealTiao', 'fewDiscards', 'minThree'])[0] : null;
      const dealt = opening(run.enhancements);
      run.round += 1;
      run.phase = 'playing';
      run.boss = boss;
      run.hand = dealt.hand;
      run.deck = dealt.deck;
      run.roundPoints = 0;
      run.plays = PLAYS_PER_ROUND;
      run.discards = boss === 'fewDiscards' ? 1 : DISCARDS_PER_ROUND;
      if (hasTalents(run.rulesVersion)) {
        const talentRounds = TALENT_DISCARD_ROUNDS.slice(0, run.talentLevels?.discard ?? 0);
        if (talentRounds.includes(run.round + 1)) run.discards += 1;
        run.talentHuUsed = false;
      }
      if (run.rulesVersion === SELF_DRAW_RULES) {
        run.selfDrawTileId = null;
        run.selfDrawUsed = false;
      }
      run.roundDraws = 0;
      run.lastFamily = null;
      run.lastPlay = null;
      run.shop = null;
      run.recentIds = [];
      if (eightRounds) {
        run.elite = elite;
        run.roundMelds = [];
        run.nextBoss = null;
        run.missingSuit = null;
        run.openingStep = boss === 'missingSuit' ? 'exchange' : null;
        run.listenUsed = false;
      }
      return {};
    }
    return { error: '当前处于局间商店，请选购或点击「下一关」。' };
  }

  if (action === 'listen') {
    const selected = selectTiles(run.hand, ids, 7, 13);
    const context = scoringContext(run);
    if (run.boss !== 'missingSuit' || run.listenUsed || !run.discards || !run.plays || context.huBlocked
      || ![7, 10, 13].includes(selected?.length)) return { error: '当前无法亮听。' };
    const canHu = tile => evaluateMeld([...selected, tile], { ...context, selfDrawTileId: tile.id });
    if (!run.deck.some(id => canHu(makeTile(id, run.enhancements)))) return { error: '牌墙里已没有这手的等张。' };
    const candidates = run.deck.slice(0, 3).map(id => makeTile(id, run.enhancements));
    run.deck = run.deck.slice(candidates.length);
    run.discards -= 1;
    run.listenUsed = true;
    if (run.rulesVersion === SELF_DRAW_RULES) run.selfDrawTileId = null;
    run.listenChoices = candidates.flatMap(tile => {
      const meld = canHu(tile);
      return meld ? [{ ...tile, score: meld.score, ...(meld.selfDrawBonus !== undefined && { selfDrawBonus: meld.selfDrawBonus }) }] : [];
    });
    run.listenIds = run.listenChoices.length ? ids : null;
    run.recentIds = [];
    return { notice: run.listenChoices.length ? '亮听命中，任选一张胡牌。' : '亮听未命中，手牌与出牌次数保留。' };
  }

  if (action === 'draw') {
    if (run.hand.length >= HAND_LIMIT) return { error: `手牌已达 ${HAND_LIMIT} 张上限，先出牌或换牌。` };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const cost = drawCostFor(run);
    if (run.gold < cost) return { error: `本次加摸需要 ${cost} 积分。` };
    run.gold -= cost;
    run.roundDraws = (run.roundDraws ?? 0) + 1;
    if (cost === 0) run.talentDrawsLeft -= 1;
    run.recentIds = drawFromDeck(run, 1, cost > 0);
    if (run.rulesVersion === SELF_DRAW_RULES) run.selfDrawTileId = run.recentIds[0];
    return {};
  }
  if (action === 'discard') {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    if (!selectTiles(run.hand, ids, 1, 3)) return { error: '每次请选择 1–3 张手牌换掉。' };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    run.hand = run.hand.filter(entry => !ids.includes(entry.id));
    run.discards -= 1;
    run.recentIds = drawFromDeck(run, ids.length);
    if (run.rulesVersion === SELF_DRAW_RULES) run.selfDrawTileId = null;
    return {};
  }
  if (action === 'play') return play(run, ids, shuffleItems, shuffleBoss);
  return { error: '当前无法执行这项操作。' };
}
