import {
  STARTING_GOLD, REROLL_BASE_COST, MAX_JOKERS, SUITS,
  STARTING_HAND, HAND_LIMIT, PLAYS_PER_ROUND, DISCARDS_PER_ROUND, PLANET_COST,
  BUILD_ROUTES, CURRENT_RULES, ENHANCEMENTS, JOKERS, MELD_BY_ID, MELDS, NO_JOKER_REFUND_RULES, PROPS, TAROTS,
  ECONOMY_HU_CHIPS, TALENT_DISCARD_ROUNDS, TALENT_HU_CHIPS,
  blindsFor, eliteTargetFor, evaluateMeld, extraDrawCost, hasBalancedRules, hasDeckRules, hasDrawChoice, hasFinalContinuation, hasNewEconomy, hasRandomEnhancement, hasSelfDraw, hasTalents, isEightRoundRules,
  jokerSellValue, normalizeTalentLevels, planetIdFor, planetName, propCountFor, rewardFor, talentRewardFor, tileKind, tileName, tileRank, tileSuit,
} from './mahjong-rules.mjs?v=3.6.24';

const DAY = 86400000;
const WALL_IDS = Array.from({ length: 108 }, (_, id) => id);
export const MIN_EDITED_WALL = 20;
// 增益货架的稀有度配比：传说少见，稀有其次，普通为主。
const JOKER_RARITY_WEIGHTS = { common: 55, rare: 30, legendary: 15 };
const RARITY_ORDER = ['common', 'rare', 'legendary'];
const activeTiles = run => WALL_IDS.filter(id => !run.removedIds?.includes(id));
const kindInRun = (run, id) => run.tileKinds?.[id] ?? tileKind(id);
// 起手张数按本局买下的「多抓一张」累加，手牌上限仍由 HAND_LIMIT 把关。
const handSizeFor = run => (run.experimentalOpeningSize ?? STARTING_HAND) + propCountFor(run.props, 'extraHand');
const discardCountFor = run => DISCARDS_PER_ROUND + propCountFor(run.props, 'extraDiscard');
const PLANET_IDS = MELDS.map(meld => meld.id);
export const availablePlanets = rulesVersion => [...new Set(PLANET_IDS.map(id => planetIdFor(id, rulesVersion)))];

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

// 退役的动作编号留空，避免旧记录被解释成其他操作。
const RECORDED_ACTIONS = ['draw', 'discard', 'play', 'buy-joker', 'sell-joker', 'buy-planet',
  'buy-tarot', 'reroll', 'next-round', 'opening-exchange', 'skip-exchange', 'choose-suit', null,
  null, 'move-joker', 'claim-planet', 'edit-tarot', 'claim-elite-rune', 'continue-final',
  'peek-draw', 'finish-draw', 'choose-route', 'buy-prop'];

function settlementReason(run) {
  return run.cleared === blindsFor(run.rulesVersion).length ? 'cleared' : 'left';
}

export function recordMove(action, details = {}) {
  return [RECORDED_ACTIONS.indexOf(action), details.ids ?? details.item ?? null];
}

export function replayRun(id, seed, moves, { rulesVersion, talentLevels } = {}) {
  if (!hasDeckRules(rulesVersion) || !Number.isInteger(seed)) return null;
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
  return { run, reason: reason ?? settlementReason(run) };
}

function makeTile(run, id, paid = false) {
  const enhance = run.enhancements?.[id];
  const tempRuby = paid && hasDeckRules(run.rulesVersion) && run.jokers.includes('wind');
  return { id, kind: kindInRun(run, id), ...(enhance && { enhance }), ...(paid && { paid: true }),
    ...(tempRuby && { tempRuby: true }) };
}

function drawFromDeck(run, count, paid = false) {
  const taken = run.deck.slice(0, Math.max(0, count));
  if (!taken.length) return [];
  run.deck = run.deck.slice(taken.length);
  run.hand = [...run.hand, ...taken.map(id => makeTile(run, id, paid))];
  return taken;
}

export function dealOpening(shuffleDeck = shuffle, enhancements = {}, deckRun = null, openingSize = STARTING_HAND) {
  const run = deckRun ?? { enhancements };
  const tiles = deckRun ? activeTiles(run) : [...WALL_IDS];
  for (let attempt = 0; ; attempt += 1) {
    let deck = shuffleDeck(tiles);
    if (deckRun && attempt === 32) {
      // 改牌后仍保底一组短手，极端牌库直接从已洗牌墙中取一组。
      const firstOfKind = new Map();
      let meld = [];
      for (const id of deck) {
        const kind = kindInRun(run, id);
        if (firstOfKind.has(kind)) {
          meld = [firstOfKind.get(kind), id];
          break;
        }
        firstOfKind.set(kind, id);
      }
      if (!meld.length) {
        const start = [...firstOfKind.keys()].find(kind => kind % 9 <= 6
          && firstOfKind.has(kind + 1) && firstOfKind.has(kind + 2));
        if (start !== undefined) meld = [start, start + 1, start + 2].map(kind => firstOfKind.get(kind));
      }
      deck = [...meld, ...deck.filter(id => !meld.includes(id))];
    }
    const hand = deck.slice(0, openingSize).map(id => makeTile(run, id));
    const kinds = new Set(hand.map(entry => entry.kind));
    const pair = kinds.size < hand.length;
    const sequence = [...kinds].some(kind => kind % 9 <= 6 && kinds.has(kind + 1) && kinds.has(kind + 2));
    if (pair || sequence || (deckRun && attempt === 32)) return { hand, deck: deck.slice(openingSize) };
  }
}

// 按稀有度抽货架增益：每轮只在仍有货的类别里按 55/30/15 抽签，概率稳定且随种子可重放。
function weightedJokerOffers(ids, count, shuffleItems) {
  const groups = { common: [], rare: [], legendary: [] };
  for (const id of shuffleItems(ids)) groups[JOKERS[id]?.rarity ?? 'common'].push(id);
  const chosen = [];
  while (chosen.length < count) {
    const live = RARITY_ORDER.filter(rarity => groups[rarity].length);
    if (!live.length) break;
    const tickets = live.flatMap(rarity => Array(JOKER_RARITY_WEIGHTS[rarity] / 5).fill(rarity));
    const rarity = shuffleItems(tickets)[0];
    chosen.push(groups[rarity].shift());
  }
  return chosen;
}

function rollShop(run, shuffleItems, rewardSummary = null, rerollCost = REROLL_BASE_COST) {
  const deckRules = hasDeckRules(run.rulesVersion);
  const availableJokers = Object.keys(JOKERS).filter(id => !run.jokers.includes(id)
    && (!JOKERS[id].deckRules || (deckRules && (!JOKERS[id].late || run.cleared >= 4))));
  const firstShop = deckRules && run.cleared === 1 && rewardSummary && rerollCost === REROLL_BASE_COST && !run.shop;
  const openingJokers = firstShop ? availableJokers.filter(id =>
    (id === 'double' && run.roundMelds.some(meld => MELD_BY_ID[meld].family === '对子'))
    || (id === 'ginkgo' && run.roundMelds.some(meld => MELD_BY_ID[meld].family === '连张'))) : [];
  const routeJokers = hasDrawChoice(run.rulesVersion) && run.buildRoute
    ? availableJokers.filter(id => BUILD_ROUTES[run.buildRoute]?.jokers.includes(id)) : [];
  const openingJoker = routeJokers.length ? weightedJokerOffers(routeJokers, 1, shuffleItems)[0]
    : openingJokers.length ? shuffleItems(openingJokers)[0] : null;
  const offers = weightedJokerOffers(availableJokers.filter(id => id !== openingJoker),
    openingJoker ? 2 : 3, shuffleItems);
  const jokers = openingJoker ? [openingJoker, ...offers] : offers;
  const directedIds = [...new Set((run.roundMelds ?? []).map(id => planetIdFor(id, run.rulesVersion)))];
  const directed = directedIds.length ? shuffleItems(directedIds)[0] : null;
  const otherPlanets = availablePlanets(run.rulesVersion).filter(id => id !== directed);
  const routePlanets = hasDrawChoice(run.rulesVersion) && run.buildRoute
    ? otherPlanets.filter(id => BUILD_ROUTES[run.buildRoute]?.planets.includes(id)) : [];
  let planets;
  if (routePlanets.length) {
    const target = shuffleItems(routePlanets)[0];
    planets = directed ? [directed, target]
      : [target, shuffleItems(otherPlanets.filter(id => id !== target))[0]];
  } else {
    const shuffled = shuffleItems(otherPlanets);
    planets = directed ? [directed, shuffled[0]] : shuffled.slice(0, 2);
  }
  const tarots = shuffleItems(Object.keys(TAROTS).filter(id => deckRules || !TAROTS[id].edit))
    .slice(0, run.talentLevels?.tarot ? 3 : 2);
  // 牌灵与增益同铺上架，买满的就不再出现，刷新也不会再补。
  const props = Object.keys(PROPS).filter(id => propCountFor(run.props, id) < PROPS[id].cap);
  return { jokers, planets, tarots, props, rerollCost, rewardSummary, notice: '',
    ...(deckRules && deckOffers(run, shuffleItems)) };
}

function deckOffers(run, shuffleItems) {
  const tiles = activeTiles(run);
  const kinds = [...new Set(tiles.map(id => kindInRun(run, id)))];
  return {
    ...(!hasRandomEnhancement(run.rulesVersion) && { editKinds: shuffleItems(kinds).slice(0, 3) }),
    ...(hasDrawChoice(run.rulesVersion) && {
      enhanceKinds: Object.fromEntries(Object.keys(ENHANCEMENTS).map(enhance => [
        enhance, shuffleItems(kinds.filter(kind => tiles.some(id =>
          kindInRun(run, id) === kind && run.enhancements[id] !== enhance))).slice(0, 3),
      ])),
    }),
    editIds: shuffleItems(tiles).slice(0, 9),
  };
}

function editDeck(run, id, target, ids, shuffleItems, prize) {
  const tarot = TAROTS[id];
  const tiles = activeTiles(run);
  if (!Number.isInteger(target)) return null;
  if (id === 'banish') {
    const suit = tiles.filter(tile => tileSuit(kindInRun(run, tile)) === target);
    if (suit.length < 6 || tiles.length - 6 < MIN_EDITED_WALL || ids.length) return null;
    run.removedIds = [...run.removedIds, ...shuffleItems(suit).slice(0, 6)];
    return `已从牌库移除 6 张${SUITS[target]}牌，下关生效。`;
  }
  if (id === 'dye' || id === 'bone') {
    const dye = id === 'dye';
    if (ids.length !== (dye ? 3 : 2) || new Set(ids).size !== ids.length
      || ids.some(tile => !run.shop.editIds.includes(tile) || !tiles.includes(tile))) return null;
    if (dye ? target < 0 || target > 2 : !tiles.some(tile => kindInRun(run, tile) === target)) return null;
    const newKinds = ids.map(tile => dye ? target * 9 + kindInRun(run, tile) % 9 : target);
    if (newKinds.some((kind, index) => kind === kindInRun(run, ids[index]))) return null;
    run.tileKinds = { ...run.tileKinds, ...Object.fromEntries(ids.map((tile, index) => [tile, newKinds[index]])) };
    return `已改造 ${ids.length} 张牌，下关洗入 ${newKinds.map(tileName).join('、')}。`;
  }
  const candidates = hasDrawChoice(run.rulesVersion)
    ? run.shop.enhanceKinds?.[tarot.enhance] : run.shop.editKinds;
  if (!tarot.enhance || ids.length || !candidates?.includes(target)) return null;
  const matching = tiles.filter(tile => kindInRun(run, tile) === target);
  if (!matching.length || (!prize && matching.every(tile => run.enhancements[tile] === tarot.enhance))) return null;
  return enhanceKind(run, target, matching, tarot.enhance);
}

function enhanceKind(run, kind, ids, enhancement) {
  run.enhancements = { ...run.enhancements, ...Object.fromEntries(ids.map(id => [id, enhancement])) };
  return `已把 ${ids.length} 张${tileName(kind)}点化为${ENHANCEMENTS[enhancement].name}，下关生效。`;
}

function randomlyEnhanceKind(run, enhancement, shuffleItems) {
  const tiles = activeTiles(run);
  const kinds = [...new Set(tiles.filter(id => run.enhancements[id] !== enhancement).map(id => kindInRun(run, id)))];
  if (!kinds.length) return null;
  const kind = shuffleItems(kinds)[0];
  return enhanceKind(run, kind, tiles.filter(id => kindInRun(run, id) === kind), enhancement);
}

export function createRun(id, { now = Date.now(), opening, seed, rulesVersion = CURRENT_RULES, talentLevels,
  experimentalOpeningSize = STARTING_HAND } = {}) {
  const enhancements = {};
  const random = seed === undefined ? {} : {
    wallRandom: seed, shopRandom: seed ^ 0x85EBCA77, bossRandom: seed ^ 0xC2B2AE3D,
    rulesVersion,
  };
  const levelsAtStart = seed !== undefined && hasTalents(rulesVersion) ? normalizeTalentLevels(talentLevels, rulesVersion) : null;
  if (levelsAtStart?.opening) {
    // 开局点化另用随机序列，同种子下升天赋不会改变牌墙顺序。
    const pointRandom = { openingRandom: seed ^ 0x9E3779B9 };
    const tiles = seededShuffle(pointRandom, 'openingRandom', Array.from({ length: 108 }, (_, id) => id));
    tiles.slice(0, 2 * levelsAtStart.opening).forEach((id, index) => {
      enhancements[id] = index % 2 ? 'ruby' : 'gold';
    });
  }
  const dealt = opening?.(enhancements) ?? dealOpening(
    seed === undefined ? shuffle : items => seededShuffle(random, 'wallRandom', items), enhancements, null, experimentalOpeningSize,
  );
  return {
    id,
    version: 0,
    updatedAt: now,
    ...dealt,
    ...random,
    ...(seed !== undefined && { roundResults: [], roundMelds: [] }),
    ...(levelsAtStart && { talentLevels: levelsAtStart, talentDrawsLeft: levelsAtStart.draw, talentHuUsed: false }),
    ...(seed !== undefined && hasNewEconomy(rulesVersion) && {
      talentRerollsLeft: levelsAtStart.shop, talentTarotsLeft: Math.max(0, levelsAtStart.tarot - 1),
    }),
    ...(seed !== undefined && hasDeckRules(rulesVersion) && {
      removedIds: [], tileKinds: {}, jokerGrowth: {}, roundDrawSpend: 0,
      wildRandom: seed ^ 0x76F43C21,
    }),
    ...(experimentalOpeningSize !== STARTING_HAND && { experimentalOpeningSize }),
    phase: 'playing',
    round: 0,
    boss: null,
    points: 0,
    cleared: 0,
    roundPoints: 0,
    gold: STARTING_GOLD + 2 * (levelsAtStart?.capital ?? 0),
    plays: PLAYS_PER_ROUND,
    discards: DISCARDS_PER_ROUND,
    roundDraws: 0,
    jokers: [],
    props: {},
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
    const kind = kindInRun(run, id);
    remaining[kind] += 1;
    if (run.enhancements?.[id]) (remainingEnhanced[kind] ??= []).push({ kind, enhance: run.enhancements[id] });
  }
  const deckRules = hasDeckRules(run.rulesVersion);
  const enhancedCounts = { gold: 0, ruby: 0, jade: 0, ...(deckRules && { bamboo: 0 }) };
  for (const [id, type] of Object.entries(run.enhancements ?? {})) {
    if (run.removedIds?.includes(Number(id))) continue;
    if (Object.hasOwn(enhancedCounts, type)) enhancedCounts[type] += 1;
  }
  const {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws = 0, jokers, levels, hand, lastFamily, lastPlay, shop, recentIds = [], updatedAt,
  } = run;
  const props = run.props ?? {};
  const blinds = blindsFor(run.rulesVersion);
  const next = blinds[round + 1];
  const deckTiles = deckRules ? activeTiles(run).map(tile => makeTile(run, tile)) : null;
  return {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws, nextDrawCost: drawCostFor(run), props, handSize: handSizeFor(run),
    jokers, levels, hand: run.pendingDraw ? [...hand, run.pendingDraw] : hand, lastFamily, lastPlay, recentIds, enhancedCounts,
    shop: shop && {
      ...shop,
      // 旧存档的小铺没有牌灵货位，按当前持有量补一份可买清单。
      ...(!shop.props && {
        props: Object.keys(PROPS).filter(id => propCountFor(run.props, id) < PROPS[id].cap),
      }),
      rerollCost: run.talentRerollsLeft > 0 ? 0 : shop.rerollCost,
      ...(hasNewEconomy(run.rulesVersion) && { tarotDiscount: run.talentTarotsLeft > 0 ? 2 : 0 }),
    },
    deckCount: run.deck.length, expiresAt: updatedAt + DAY, remaining, remainingEnhanced,
    rulesVersion: run.rulesVersion, totalRounds: blinds.length,
    target: run.elite ? eliteTargetFor(run.rulesVersion) : blinds[round].target,
    nextBoss: run.nextBoss, elite: run.elite, openingStep: run.openingStep,
    missingSuit: run.missingSuit,
    ...(hasDrawChoice(run.rulesVersion) && { pendingDraw: run.pendingDraw, buildRoute: run.buildRoute }),
    reorderUsed: run.reorderUsed, elitePrize: run.elitePrize, payout: rewardFor(run),
    ...(deckRules && { deckSize: deckTiles.length, deckTiles: phase === 'shop' ? deckTiles : null,
      jokerGrowth: run.jokerGrowth, removedCount: run.removedIds.length, wildKind: run.wildKind,
      eliteRune: run.eliteRune }),
    ...(hasTalents(run.rulesVersion) && {
      talentReward: talentRewardFor(run), talentLevels: run.talentLevels, talentDrawsLeft: run.talentDrawsLeft,
      talentHuUsed: run.talentHuUsed,
    }),
    ...(hasSelfDraw(run.rulesVersion) && {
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
  const huChips = hasNewEconomy(run.rulesVersion) ? ECONOMY_HU_CHIPS : TALENT_HU_CHIPS;
  const hand = run.pendingDraw && !run.hand.some(tile => tile.id === run.pendingDraw.id)
    ? [...run.hand, run.pendingDraw] : run.hand;
  return {
    jokers: run.jokers, levels: run.levels, lastFamily: run.lastFamily,
    lastMeldId: run.lastPlay?.id, gold: run.gold, playsLeft: run.plays, boss: run.boss,
    rulesVersion: run.rulesVersion,
    talentHuChips: hasTalents(run.rulesVersion) && run.round >= 2 && !run.talentHuUsed
      ? huChips[run.talentLevels?.hu ?? 0] : 0,
    selfDrawAvailable: hasSelfDraw(run.rulesVersion) && run.round >= 2 && !run.selfDrawUsed,
    selfDrawTileId, missingSuit: run.missingSuit,
    ...(hasDeckRules(run.rulesVersion) && { hand, discards: run.discards,
      jokerGrowth: run.jokerGrowth, removedCount: run.removedCount ?? run.removedIds?.length,
      wildKind: run.wildKind }),
    huBlocked: run.boss === 'missingSuit'
      && (run.missingSuit == null || hand.some(tile => tileSuit(tile.kind) === run.missingSuit)),
  };
}

function growJoker(run, id) {
  if (hasDeckRules(run.rulesVersion) && run.jokers.includes(id)) {
    run.jokerGrowth = { ...run.jokerGrowth, [id]: (run.jokerGrowth[id] ?? 0) + 1 };
  }
}

function play(run, ids, shuffleItems, shuffleBoss) {
  const source = run.pendingDraw ? [...run.hand, run.pendingDraw] : run.hand;
  const selected = selectTiles(source, ids, 2, HAND_LIMIT);
  if (!selected) return { error: `请选择 2–${HAND_LIMIT} 张手牌出牌。` };
  if (run.boss === 'minThree' && selected.length < 3) return { error: '本关「重手令」生效：每次至少选择 3 张牌。' };
  const meld = evaluateMeld(selected, scoringContext(run));
  if (!meld) return { error: '所选的牌无法组成有效牌型。' };
  if (run.pendingDraw && (meld.family !== '川麻胡牌' || !ids.includes(run.pendingDraw.id))) {
    return { error: '请用新摸的牌胡牌，或先打出一张牌。' };
  }
  run.pendingDraw = null;
  run.hand = run.hand.filter(entry => !ids.includes(entry.id));
  run.points += meld.score;
  run.roundPoints += meld.score;
  run.plays -= 1;
  run.lastFamily = meld.family;
  run.lastPlay = meld;
  const deckRules = hasDeckRules(run.rulesVersion);
  let huGold = 0;
  let jokerGold = 0;
  if (deckRules) {
    if (meld.chain) growJoker(run, 'tea');
    if (meld.id === 'triple' || meld.id === 'quad') growJoker(run, 'bloom');
    if (meld.family === '川麻胡牌') huGold = 4;
    if (run.jokers.includes('treasure258') && selected.every(tile => [2, 5, 8].includes(tileRank(tile.kind)))) jokerGold = 2;
    run.gold += huGold + jokerGold;
  }
  const playGold = huGold + jokerGold;
  const feedback = { score: meld.score, huGold, jokerGold, roundGold: 0, refundGold: 0 };
  if (meld.talentChips) run.talentHuUsed = true;
  if (hasSelfDraw(run.rulesVersion)) {
    if (meld.selfDrawBonus !== undefined) run.selfDrawUsed = true;
    run.selfDrawTileId = null;
  }
  const blinds = blindsFor(run.rulesVersion);
  const blind = blinds[run.round];
  const target = run.elite ? eliteTargetFor(run.rulesVersion) : blind.target;
  const drawRefund = deckRules && !run.plays && run.jokers.includes('wind') ? run.roundDrawSpend : 0;
  if (run.roundMelds && !run.roundMelds.includes(meld.id)) run.roundMelds = [...run.roundMelds, meld.id];
  if (hasFinalContinuation(run.rulesVersion) && run.cleared === blinds.length) {
    // 继续出牌只更新终局的结算分数，每把只记录一次通关。
    run.roundResults = [...run.roundResults.slice(0, -1), { score: run.roundPoints, target }];
    if (!run.plays) {
      run.recentIds = [];
      run.gold += drawRefund;
      feedback.refundGold = drawRefund;
      return { reason: 'cleared', feedback };
    }
  } else if (run.roundPoints >= target) {
    run.cleared += 1;
    run.recentIds = [];
    if (isEightRoundRules(run.rulesVersion)) {
      run.roundResults = [...run.roundResults, { score: run.roundPoints, target }];
      const nextBoss = blinds[run.round + 1]?.boss;
      run.nextBoss = nextBoss === 'seal' ? shuffleBoss(['sealWan', 'sealTong', 'sealTiao'])[0] : nextBoss;
      run.elitePrize = Boolean(run.elite);
      if (deckRules) run.eliteRune = Boolean(run.elite);
    }
    run.gold += drawRefund;
    feedback.refundGold = drawRefund;
    if (run.cleared === blinds.length) {
      if (!hasFinalContinuation(run.rulesVersion) || !run.plays) return { reason: 'cleared', feedback };
      run.phase = 'final-choice';
      return { feedback };
    }
    const base = blind.reward;
    const handsBonus = run.plays;
    const interest = Math.min(5, Math.floor(run.gold / 5));
    const total = base + handsBonus + interest;
    run.gold += total;
    feedback.roundGold = total;
    run.phase = 'shop';
    run.shop = rollShop(run, shuffleItems, { base, handsBonus, interest, total });
    const extras = [playGold && `出牌奖励 +${playGold} 积分`, drawRefund && `借东风返还 ${drawRefund} 积分`].filter(Boolean);
    return { feedback, ...(extras.length && { notice: extras.join(' · ') }) };
  }
  if (!run.plays) {
    run.recentIds = [];
    return { reason: 'failed', feedback };
  }
  run.recentIds = drawFromDeck(run, handSizeFor(run) - run.hand.length);
  return { feedback, ...(playGold && { notice: `出牌奖励 +${playGold} 积分` }) };
}

export function moveRun(run, input, options = {}) {
  const eightRounds = isEightRoundRules(run.rulesVersion);
  const shuffleItems = options.shuffleItems ?? (eightRounds ? items => seededShuffle(run, 'shopRandom', items) : shuffle);
  const shuffleWall = eightRounds ? items => seededShuffle(run, 'wallRandom', items) : shuffle;
  const shuffleBoss = options.shuffleItems ?? (eightRounds ? items => seededShuffle(run, 'bossRandom', items) : shuffle);
  const deckRules = hasDeckRules(run.rulesVersion);
  const opening = options.opening ?? (enhancements => dealOpening(shuffleWall, enhancements, deckRules ? run : null,
    handSizeFor(run)));
  const { action, ids, item } = input;
  const randomEnhancement = hasRandomEnhancement(run.rulesVersion);
  if (action === 'settle') return { reason: settlementReason(run) };

  if (run.pendingDraw) {
    if (action === 'play') return play(run, ids, shuffleItems, shuffleBoss);
    if (action !== 'finish-draw') return { error: '请先打出一张牌或用新摸的牌胡牌。' };
    const source = [...run.hand, run.pendingDraw];
    const discarded = selectTiles(source, ids, 1, 1)?.[0];
    if (!discarded) return { error: '请选择一张要打出的牌。' };
    run.hand = source.filter(tile => tile.id !== discarded.id);
    if ([1, 9].includes(tileRank(discarded.kind))) growJoker(run, 'scrap');
    run.pendingDraw = null;
    run.selfDrawTileId = null;
    return { notice: `已打出 ${tileName(discarded.kind)}。` };
  }

  if (run.phase === 'final-choice') {
    if (action !== 'continue-final') return { error: '请选择立即结算或继续出牌。' };
    run.phase = 'playing';
    run.recentIds = drawFromDeck(run, handSizeFor(run) - run.hand.length);
    return {};
  }

  if (run.openingStep) {
    if (run.openingStep === 'exchange') {
      if (action !== 'opening-exchange' && action !== 'skip-exchange') return { error: '请选择换三张或跳过。' };
      if (action === 'opening-exchange') {
        const selected = selectTiles(run.hand, ids, 3, 3);
        if (!selected || selected.some(tile => tileSuit(tile.kind) !== tileSuit(selected[0].kind))) {
          return { error: '请选择同一门的三张牌。' };
        }
        const bySuit = [0, 1, 2].map(suit => run.deck.filter(id => tileSuit(kindInRun(run, id)) === suit));
        const pool = shuffleWall(bySuit.filter(tiles => tiles.length >= 3))[0];
        if (!pool) return { error: '牌墙里没有足够的同门牌。' };
        const drawn = shuffleWall(pool).slice(0, 3);
        run.hand = [...run.hand.filter(tile => !ids.includes(tile.id)), ...drawn.map(id => makeTile(run, id))];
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
    if (run.rulesVersion >= NO_JOKER_REFUND_RULES) return { error: '本局增益不能退换。' };
    const index = run.jokers.indexOf(item);
    if (index === -1) return { error: '你还没有收下这件增益。' };
    run.jokers = run.jokers.filter((_, i) => i !== index);
    const refund = jokerSellValue(item);
    run.gold += refund;
    if (run.shop) run.shop = { ...run.shop, notice: `已退换「${JOKERS[item].name}」，收回 ${refund} 积分。` };
    return {};
  }

  if (run.phase === 'shop') {
    if (action === 'choose-route' && hasDrawChoice(run.rulesVersion)) {
      if (run.cleared !== 1 || run.buildRoute || !Object.hasOwn(BUILD_ROUTES, item)) {
        return { error: '当前无法选择构筑方向。' };
      }
      run.buildRoute = item;
      const route = BUILD_ROUTES[item];
      if (!run.shop.jokers.some(id => route.jokers.includes(id))) {
        const available = route.jokers.filter(id => !run.jokers.includes(id) && !run.shop.jokers.includes(id)
          && (!JOKERS[id].late || run.cleared >= 4));
        if (available.length) {
          const [offer] = weightedJokerOffers(available, 1, shuffleItems);
          run.shop = { ...run.shop, jokers: [offer, ...run.shop.jokers.slice(1)] };
        }
      }
      run.shop = { ...run.shop, notice: `已选择${route.name}方向，之后的小铺会优先提供相关增益、牌灵和牌谱。` };
      return {};
    }
    if (action === 'move-joker') {
      if (!eightRounds || run.cleared !== 7 || run.reorderUsed
        || !Array.isArray(ids) || ids.length !== run.jokers.length || new Set(ids).size !== ids.length
        || ids.some(id => !run.jokers.includes(id)) || ids.every((id, index) => id === run.jokers[index])) {
        return { error: '此时无法调整这件增益。' };
      }
      run.jokers = [...ids];
      run.reorderUsed = true;
      return {};
    }
    if (action === 'claim-planet') {
      if (!run.elitePrize || !availablePlanets(run.rulesVersion).includes(item)) return { error: '请从可领取的牌谱中选一本。' };
      run.levels = { ...run.levels, [item]: (run.levels[item] ?? 1) + 1 };
      run.elitePrize = false;
      return {};
    }
    if (action === 'buy-joker') {
      if (!run.shop?.jokers.includes(item)) return { error: '小铺里没有这件增益。' };
      if (run.jokers.length >= MAX_JOKERS) return { error: `增益栏已满（最多 ${MAX_JOKERS} 件）。` };
      const cost = JOKERS[item].cost;
      if (run.gold < cost) return { error: `积分不够，请「${JOKERS[item].name}」需要 ${cost} 积分。` };
      run.gold -= cost;
      run.jokers = [...run.jokers, item];
      run.shop = { ...run.shop, jokers: run.shop.jokers.filter(id => id !== item), notice: `已收入增益「${JOKERS[item].name}」。` };
      return {};
    }
    if (action === 'buy-prop') {
      const prop = PROPS[item];
      if (!prop || !run.shop?.props?.includes(item)) return { error: '小铺里没有这件牌灵。' };
      const owned = propCountFor(run.props, item);
      if (owned >= prop.cap) return { error: `「${prop.name}」本局已经备满。` };
      const cost = prop.cost;
      if (run.gold < cost) return { error: `积分不够，「${prop.name}」需要 ${cost} 积分。` };
      run.gold -= cost;
      run.props = { ...run.props, [item]: owned + 1 };
      if (item === 'extraDiscard') run.discards += 1;
      const notice = item === 'extraDiscard'
        ? `已备好「${prop.name}」，本局每关可换牌 ${discardCountFor(run)} 次。`
        : `已备好「${prop.name}」，下一关起手 ${handSizeFor(run)} 张，之后每关都按这个张数补牌。`;
      run.shop = { ...run.shop, props: run.shop.props.filter(id => id !== item), notice };
      return {};
    }
    if (action === 'buy-planet') {
      if (!run.shop?.planets.includes(item)) return { error: '小铺里没有这卷牌谱。' };
      if (run.gold < PLANET_COST) return { error: `积分不够，研读牌谱需要 ${PLANET_COST} 积分。` };
      const name = planetName(item, run.rulesVersion);
      run.gold -= PLANET_COST;
      const nextLevel = (run.levels[item] ?? 1) + 1;
      run.levels = { ...run.levels, [item]: nextLevel };
      run.shop = { ...run.shop, planets: run.shop.planets.filter(id => id !== item), notice: `「${name}」已精进至 ${nextLevel} 阶！` };
      return {};
    }
    if (action === 'claim-elite-rune' && hasDrawChoice(run.rulesVersion)
      && !run.shop.enhanceKinds.jade.length && run.eliteRune && ids == null) {
      run.eliteRune = false;
      return { notice: '牌库中的牌已经全部点化为翡翠牌。' };
    }
    if (action === 'claim-elite-rune' && randomEnhancement && !hasDrawChoice(run.rulesVersion)) {
      if (!run.eliteRune || ids != null || item != null) return { error: '当前无法领取翡翠点化。' };
      const notice = randomlyEnhanceKind(run, 'jade', shuffleItems) ?? '牌库中的牌已经全部点化为翡翠牌。';
      run.eliteRune = false;
      run.shop = { ...run.shop, notice };
      return {};
    }
    if (action === 'edit-tarot' || action === 'claim-elite-rune') {
      const prize = action === 'claim-elite-rune';
      if (!deckRules || !Array.isArray(ids)) return { error: '当前无法改造牌库。' };
      const [id, target, ...sources] = ids;
      if (prize ? !run.eliteRune || id !== 'emerald' : !run.shop.tarots.includes(id) || id === 'fortune') {
        return { error: '小铺里没有这张改牌符。' };
      }
      if (randomEnhancement && !hasDrawChoice(run.rulesVersion) && TAROTS[id].enhance) return { error: '点化符会随机选牌，请直接施展。' };
      const discount = !prize && run.talentTarotsLeft > 0 ? 2 : 0;
      const cost = prize ? 0 : TAROTS[id].cost - discount;
      if (run.gold < cost) return { error: `改牌需要 ${cost} 积分。` };
      const notice = editDeck(run, id, target, sources, shuffleItems, prize);
      if (!notice) return { error: '请选择可改造的牌。绝门后须保留至少 20 张牌。' };
      if (prize) run.eliteRune = false;
      if (discount) run.talentTarotsLeft -= 1;
      run.gold -= cost;
      run.shop = { ...run.shop, ...deckOffers(run, shuffleItems),
        ...(prize ? {} : { tarots: run.shop.tarots.filter(tarot => tarot !== id) }), notice };
      return {};
    }
    if (action === 'buy-tarot') {
      if (!run.shop?.tarots.includes(item)) return { error: '小铺里没有这张点化符。' };
      const tarot = TAROTS[item];
      if (deckRules && !tarot.grantGold && !(randomEnhancement && !hasDrawChoice(run.rulesVersion) && tarot.enhance)) {
        return { error: '请先选择要改造的牌。' };
      }
      const discount = run.talentTarotsLeft > 0 ? 2 : 0;
      const cost = tarot.cost - discount;
      if (run.gold < cost) return { error: `积分不够，请「${tarot.name}」需要 ${cost} 积分。` };
      let notice = `已施展「${tarot.name}」。`;
      if (randomEnhancement && tarot.enhance) {
        notice = randomlyEnhanceKind(run, tarot.enhance, shuffleItems);
        if (!notice) return { error: '牌库中的牌已经全部具有这种点化。' };
      }
      run.gold -= cost;
      if (discount) run.talentTarotsLeft -= 1;
      if (tarot.grantGold) {
        run.gold += tarot.grantGold;
        notice = `「${tarot.name}」生财：收获 ${tarot.grantGold} 积分！`;
      } else if (tarot.enhance && !randomEnhancement) {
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
      const paidCost = run.shop?.rerollCost ?? REROLL_BASE_COST;
      const free = run.talentRerollsLeft > 0;
      const cost = free ? 0 : paidCost;
      if (run.gold < cost) return { error: `刷新商店需要 ${cost} 积分。` };
      run.gold -= cost;
      if (free) run.talentRerollsLeft -= 1;
      run.shop = rollShop(run, shuffleItems, run.shop.rewardSummary, paidCost + Number(!free));
      run.shop.notice = '已刷新商店货品。';
      return {};
    }
    if (action === 'next-round') {
      if (run.elitePrize || run.eliteRune) return { error: '请先领取精英桌奖励。' };
      const elite = item === 'elite';
      if (elite && (!eightRounds || run.cleared !== 3)) return { error: '此时无法选择精英桌。' };
      const blind = blindsFor(run.rulesVersion)[run.round + 1];
      if (!blind) return { error: '本场牌局已打完。' };
      const boss = deckRules && elite ? 'repeatMeld' : eightRounds ? run.nextBoss ?? null
        : blind.boss ? shuffleItems(['sealWan', 'sealTong', 'sealTiao', 'fewDiscards', 'minThree'])[0] : null;
      const dealt = opening(run.enhancements);
      run.round += 1;
      run.phase = 'playing';
      run.boss = boss;
      run.hand = dealt.hand;
      run.deck = dealt.deck;
      if (deckRules) {
        // 听用另走随机序列，公示牌种也不会泄露牌墙的下一张。
        const kinds = [...new Set(activeTiles(run).map(id => kindInRun(run, id)))];
        run.wildKind = seededShuffle(run, 'wildRandom', kinds)[0];
        run.roundDrawSpend = 0;
      }
      run.roundPoints = 0;
      run.plays = PLAYS_PER_ROUND;
      run.discards = (boss === 'fewDiscards' ? 1 : DISCARDS_PER_ROUND)
        + propCountFor(run.props, 'extraDiscard');
      if (hasTalents(run.rulesVersion)) {
        const talentRounds = TALENT_DISCARD_ROUNDS.slice(0, run.talentLevels?.discard ?? 0);
        if (talentRounds.includes(run.round + 1)) run.discards += 1;
        run.talentHuUsed = false;
      }
      if (hasSelfDraw(run.rulesVersion)) {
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
      }
      return {};
    }
    return { error: '当前处于局间商店，请选购或点击「下一关」。' };
  }

  if (action === 'peek-draw' && hasDrawChoice(run.rulesVersion)) {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const [id, ...rest] = run.deck;
    run.deck = rest;
    run.discards -= 1;
    run.pendingDraw = makeTile(run, id);
    run.selfDrawTileId = id;
    run.recentIds = [id];
    return { notice: `摸进 ${tileName(run.pendingDraw.kind)}，请选择一张打出或用新牌胡牌。` };
  }
  if (action === 'draw') {
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const cost = drawCostFor(run);
    if (run.gold < cost) return { error: `本次加摸需要 ${cost} 积分。` };
    let replaced = null;
    if (run.hand.length >= HAND_LIMIT) {
      if (!hasBalancedRules(run.rulesVersion)) return { error: `手牌已满 ${HAND_LIMIT} 张，请先出牌。` };
      replaced = selectTiles(run.hand, ids, 1, 1)?.[0];
      if (!replaced) return { error: '手牌已满，请选 1 张要弃掉的牌再加摸。' };
      run.hand = run.hand.filter(tile => tile.id !== replaced.id);
    }
    run.gold -= cost;
    if (deckRules) run.roundDrawSpend += cost;
    run.roundDraws = (run.roundDraws ?? 0) + 1;
    if (cost === 0) run.talentDrawsLeft -= 1;
    run.recentIds = drawFromDeck(run, 1, cost > 0);
    if (hasSelfDraw(run.rulesVersion)) run.selfDrawTileId = run.recentIds[0];
    const drawn = run.recentIds.map(id => tileName(kindInRun(run, id))).join('、');
    return { notice: replaced ? `换出 ${tileName(kindInRun(run, replaced.id))}，摸进 ${drawn}。` : `摸进 ${drawn}。` };
  }
  if (action === 'discard') {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    const discarded = selectTiles(run.hand, ids, 1, 3);
    if (!discarded) return { error: '每次请选择 1–3 张手牌换掉。' };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    run.hand = run.hand.filter(entry => !ids.includes(entry.id));
    if (new Set(discarded.map(tile => tile.kind)).size < discarded.length
      || discarded.some(tile => [1, 9].includes(tileRank(tile.kind)))) growJoker(run, 'scrap');
    run.discards -= 1;
    run.recentIds = drawFromDeck(run, ids.length);
    if (hasSelfDraw(run.rulesVersion)) run.selfDrawTileId = null;
    const out = discarded.map(tile => tileName(tile.kind)).join('、');
    const drawn = run.recentIds.map(id => tileName(kindInRun(run, id))).join('、');
    return { notice: `换出 ${out}，摸进 ${drawn}。` };
  }
  if (action === 'play') return play(run, ids, shuffleItems, shuffleBoss);
  return { error: '当前无法执行这项操作。' };
}
