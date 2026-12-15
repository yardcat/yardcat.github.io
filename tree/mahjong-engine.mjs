import {
  BLINDS, BUILD_ROUTES, CURRENT_RULES, DISCARDS_PER_ROUND, ELITE_TARGET, ENHANCEMENTS, FOUR_CARD_SHOP_RULES, FOUR_TAROT_SHOP_RULES, GROWTH_BALANCE_RULES,
  HAND_LIMIT, HU_GOLD, HU_PLANETS, JOKERS, KIT_REFRESH_RULES, MATCHING_DRAW_LIMIT_RULES, MATCHING_TILE_FREE_DRAW_RULES, MAX_KITS, MELD_BY_ID, MELDS, PLANET_COST,
  PLAYS_PER_ROUND, PLAY_REWARDS_RULES, PROPS, PROP_SHELF_RULES, PROP_SHELF_SIZE, SHOP_CARD_COUNT, STARTING_GOLD, STARTING_HAND, SUITS, TAROTS, WEALTH_BOOK,
  allowsTemporaryEnhancement, discardTileLimitFor, evaluateMeld, extraDrawCost, isFreeSequence, isPairPlay, isSupportedRulesVersion, jokerFor, jokerRoom, meldStats,
  itemAvailableInRules, planetIdFor, planetName, propCapFor, propCostFor, propCountFor, propEffectText, tarotCostFor, tarotGoldFor,
  HOARDER_ROUND_RULES, WEALTH_CONVERSION_RULES, hasWealthConversion, hoarderRoundGoldStepFor,
  bestMeldInDiscardPile, bloomGrowthForMeld, playRefillTarget, quicksandChipsFor, rerollBaseCostFor, rewardFor,
  tileKind, tileName, tileRank, tileSuit, wealthBookEffects,
} from './mahjong-rules.mjs?v=3.6.117';

const DAY = 86400000;
const WALL_IDS = Array.from({ length: 108 }, (_, id) => id);
// 增益货架的稀有度配比：传说少见，稀有其次，普通为主。
const JOKER_RARITY_WEIGHTS = { common: 55, rare: 30, legendary: 15 };
const RARITY_ORDER = ['common', 'rare', 'legendary'];
const activeTiles = run => WALL_IDS.filter(id => !run.removedIds?.includes(id));
const kindInRun = (run, id) => run.tileKinds?.[id] ?? tileKind(id);
// 起手张数按本局买下的「多抓一张」累加，手牌上限仍由 HAND_LIMIT 把关。
const handSizeFor = run => (run.experimentalOpeningSize ?? STARTING_HAND) + propCountFor(run.props, 'extraHand');
const roundDiscardsFor = run => DISCARDS_PER_ROUND + propCountFor(run.props, 'extraDiscard')
  - propCountFor(run.props, 'fewerDiscardsGold') + (run.openingCarry ?? 0);
const PLANET_IDS = MELDS.map(meld => meld.id);
export const availablePlanets = (rulesVersion = CURRENT_RULES) => [...new Set([...PLANET_IDS
  .filter(id => rulesVersion < 31 ? !['threePair', 'fourPair', 'fivePairsHu', 'sixPairsHu'].includes(id)
    : !['house', 'pureHouse'].includes(id) && MELD_BY_ID[id].family !== '川麻胡牌')
  .map(id => planetIdFor(id, rulesVersion)), ...(rulesVersion >= 31 ? Object.keys(HU_PLANETS).filter(id => itemAvailableInRules(HU_PLANETS[id], rulesVersion)) : []),
  ...(itemAvailableInRules(WEALTH_BOOK, rulesVersion) ? [WEALTH_BOOK.id] : [])])];
const nextPlanetLevel = (run, id) => (run.levels[id] ?? (id === WEALTH_BOOK.id ? 0 : 1)) + 1;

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

const RECORDED_ACTIONS = ['draw', 'discard', 'play', 'buy-joker', 'buy-planet',
  'buy-tarot', 'reroll', 'next-round', 'choose-suit', 'move-joker',
  'claim-planet', 'edit-tarot', 'claim-elite-rune', 'continue-final',
  'peek-draw', 'finish-draw', 'choose-route', 'buy-prop', 'paid-draw', 'trim-hand', 'copy-tile', 'pick-draw',
  'wealth-convert'];

function settlementReason(run) {
  return run.cleared === BLINDS.length ? 'cleared' : 'left';
}

export const canSettleRun = run => run.phase !== 'shop' || run.cleared !== 5;

export function recordMove(action, details = {}) {
  return [RECORDED_ACTIONS.indexOf(action), details.ids ?? details.item ?? null];
}

export function replayRun(id, seed, moves, { rulesVersion } = {}) {
  if (!isSupportedRulesVersion(rulesVersion) || !Number.isInteger(seed)) return null;
  const run = createRun(id, { seed, rulesVersion });
  let reason;
  for (const entry of moves) {
    if (reason || !Array.isArray(entry) || entry.length !== 2 || !Number.isInteger(entry[0])) return null;
    const [code, value] = entry;
    // 旧版聚财漏登编号，indexOf 写入了 -1。仍须按本局规则逐步核验牌谱、手牌和换牌次数。
    const action = code === -1 && rulesVersion >= WEALTH_CONVERSION_RULES && rulesVersion <= 61 && Array.isArray(value)
      ? 'wealth-convert' : RECORDED_ACTIONS[code];
    if (!action) return null;
    if (Array.isArray(value) ? value.length > HAND_LIMIT || value.some(id => typeof id !== 'string' && !Number.isInteger(id))
      : value !== null && typeof value !== 'string' && !Number.isInteger(value)) return null;
    const result = moveRun(run, { action, ...(Array.isArray(value) ? { ids: value } : { item: value }) });
    if (result.error) return null;
    reason = result.reason;
  }
  return { run, reason: reason ?? settlementReason(run) };
}

function tileModifiers(run, id) {
  const enhance = run.enhancements?.[id];
  const diamondPlays = run.diamondPlays?.[id];
  return { ...(enhance && { enhance }), ...(diamondPlays && { diamondPlays }) };
}

function makeTile(run, id, paid = false, extraDraw = paid) {
  const modifiers = tileModifiers(run, id);
  const tempRuby = (paid || (extraDraw && run.rulesVersion >= KIT_REFRESH_RULES))
    && run.jokers.includes('wind') && allowsTemporaryEnhancement(modifiers.enhance, 'ruby', run.rulesVersion);
  const tempJade = extraDraw && run.jokers.includes('jadeHand')
    && allowsTemporaryEnhancement(modifiers.enhance, 'jade', run.rulesVersion);
  return { id, kind: kindInRun(run, id), ...modifiers, ...(paid && { paid: true }),
    ...(tempRuby && { tempRuby: true }), ...(tempJade && { tempJade: true }) };
}

function drawFromDeck(run, count, paid = false) {
  const taken = run.deck.slice(0, Math.max(0, count));
  if (!taken.length) return [];
  run.deck = run.deck.slice(taken.length);
  run.hand = [...run.hand, ...taken.map(id => makeTile(run, id, paid))];
  return taken;
}

function receiveDraw(run, first, { needsDiscard = false, extraDraw = false, label = '摸进' } = {}) {
  // 旧牌局按原上限取同牌，保证续局和服务端重放取到相同的实体牌。
  const maxExtra = run.rulesVersion < MATCHING_DRAW_LIMIT_RULES ? HAND_LIMIT : 1;
  const extraSlots = Math.max(0, Math.min(maxExtra, HAND_LIMIT - run.hand.length));
  const matches = propCountFor(run.props, 'matchingDraw')
    ? run.deck.filter(id => kindInRun(run, id) === first.kind).slice(0, extraSlots)
    : [];
  if (matches.length) run.deck = run.deck.filter(id => !matches.includes(id));
  const companions = matches.map(id => makeTile(run, id, first.paid, extraDraw));
  const pending = needsDiscard || run.hand.length + companions.length + 1 > HAND_LIMIT;
  run.pendingDraw = pending ? first : null;
  run.hand = [...run.hand, ...(pending ? companions : [first, ...companions])];
  run.selfDrawTileId = first.id;
  run.recentIds = [first.id, ...matches];
  const drawn = matches.length ? `相思引 · ${label} ${matches.length + 1} 张${tileName(first.kind)}`
    : `${label} ${tileName(first.kind)}`;
  return `${drawn}${pending ? '，请选择一张打出或用新牌胡牌。' : '。'}`;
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
function weightedJokerOffers(ids, count, shuffleItems, rulesVersion) {
  const groups = { common: [], rare: [], legendary: [] };
  for (const id of shuffleItems(ids)) groups[jokerFor(id, rulesVersion)?.rarity ?? 'common'].push(id);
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

// 可能已经付费刷新过才买到牌灵，免费用完后恢复购买前的价格。
function withFreeReroll(shop) {
  return { ...shop, nextPaidRerollCost: shop.rerollCost, rerollCost: 0 };
}

function rollShop(run, shuffleItems, rewardSummary = null, rerollCost = rerollBaseCostFor(run.rulesVersion)) {
  const fourCardShop = run.rulesVersion >= FOUR_CARD_SHOP_RULES;
  const canBuyJokers = jokerRoom(run.jokers);
  const availableJokers = Object.keys(JOKERS).filter(id => !run.jokers.includes(id)
    && itemAvailableInRules(JOKERS[id], run.rulesVersion)
    && (run.rulesVersion < 31 || !['wildcard', 'tea', 'chainMaster', 'flexSevenPairs'].includes(id))
    && (run.rulesVersion >= 31 || !['pairKing', 'untouched'].includes(id))
    && (!JOKERS[id].late || run.cleared >= 4)
    && (fourCardShop || canBuyJokers));
  const firstShop = run.cleared === 1 && rewardSummary && !run.shop;
  const openingJokers = firstShop ? availableJokers.filter(id =>
    (id === 'double' && run.roundMelds.some(meld => MELD_BY_ID[meld].family === '对子'))
    || (id === 'ginkgo' && run.roundMelds.some(meld => MELD_BY_ID[meld].family === '连张'))) : [];
  const routeJokers = run.buildRoute
    ? availableJokers.filter(id => BUILD_ROUTES[run.buildRoute]?.jokers.includes(id)) : [];
  const openingJoker = routeJokers.length ? weightedJokerOffers(routeJokers, 1, shuffleItems, run.rulesVersion)[0]
    : openingJokers.length ? shuffleItems(openingJokers)[0] : null;
  const rest = availableJokers.filter(id => id !== openingJoker);
  const jokerCount = fourCardShop ? SHOP_CARD_COUNT : 3;
  const offers = weightedJokerOffers(rest, jokerCount - Number(Boolean(openingJoker)), shuffleItems, run.rulesVersion);
  const offeredJokers = openingJoker ? [openingJoker, ...offers] : offers;
  const jokers = canBuyJokers ? offeredJokers : [];
  const directedIds = run.rulesVersion >= 31 ? [...new Set(run.roundPlanets ?? [])]
    : [...new Set(run.roundMelds.map(id => planetIdFor(id, run.rulesVersion)))];
  const directed = directedIds.length ? shuffleItems(directedIds)[0] : null;
  const otherPlanets = availablePlanets(run.rulesVersion).filter(id => id !== directed);
  const routePlanets = run.buildRoute
    ? otherPlanets.filter(id => BUILD_ROUTES[run.buildRoute]?.planets.includes(id)
      || (run.rulesVersion >= GROWTH_BALANCE_RULES && run.buildRoute === 'pairs' && id === 'bigPairsBook')
      || (run.rulesVersion >= 31 && run.buildRoute === 'hu' && Object.hasOwn(HU_PLANETS, id))) : [];
  const planetCount = fourCardShop ? SHOP_CARD_COUNT : 2;
  const planets = directed ? [directed] : [];
  if (routePlanets.length) planets.push(shuffleItems(routePlanets)[0]);
  if (planets.length < planetCount) {
    // 优先保留出过的牌型与构筑方向，其余格子从未上架的牌谱中补齐。
    planets.push(...shuffleItems(otherPlanets.filter(id => !planets.includes(id))).slice(0, planetCount - planets.length));
  }
  const tarotCount = run.rulesVersion >= FOUR_TAROT_SHOP_RULES ? SHOP_CARD_COUNT : 2;
  const tarots = shuffleItems(Object.keys(TAROTS).filter(id => itemAvailableInRules(TAROTS[id], run.rulesVersion))).slice(0, tarotCount);
  // 牌灵与增益同铺上架，买满的就不再出现，刷新也不会再补。
  const eligibleProps = Object.values(PROPS)
    .filter(prop => itemAvailableInRules(prop, run.rulesVersion)
      && propCountFor(run.props, prop.id) < propCapFor(prop, run.rulesVersion))
    .map(prop => prop.id);
  // 牌灵单独洗牌，四格货架不改变别的货架或锁定牌种的随机序列。
  const props = run.rulesVersion >= PROP_SHELF_RULES
    ? seededShuffle(run, 'propRandom', eligibleProps).slice(0, PROP_SHELF_SIZE) : eligibleProps;
  // 展示保留已购卡片，购买仍使用下面会随库存扣除的在售列表。
  return { jokers, planets, tarots, props, rerollCost, rewardSummary, notice: '',
    ...(fourCardShop && { offeredJokers, offeredPlanets: planets }),
    ...(run.rulesVersion >= FOUR_TAROT_SHOP_RULES && { offeredTarots: tarots }),
    ...deckOffers(run, shuffleItems) };
}

function deckOffers(run, shuffleItems) {
  const tiles = activeTiles(run);
  const kinds = [...new Set(tiles.map(id => kindInRun(run, id)))];
  // 复制符/吸金符上架就锁定牌种。每种效果每买一次覆盖一个新牌种，
  // 刷新时沿用同一张，免得小铺翻一次就悄悄换牌。
  const shuffledKinds = shuffleItems(kinds);
  const takenKinds = new Set();
  const triggerKinds = Object.fromEntries(Object.keys(TAROTS)
    .filter(id => TAROTS[id].trigger && itemAvailableInRules(TAROTS[id], run.rulesVersion))
    .map(id => {
      const owned = run.tarotTriggers?.[id] ?? [];
      const candidates = shuffledKinds.filter(kind => !owned.includes(kind) && !takenKinds.has(kind));
      const locked = run.shop?.triggerKinds?.[id];
      const kind = candidates.includes(locked) ? locked : candidates[0];
      if (Number.isInteger(kind)) takenKinds.add(kind);
      return [id, Number.isInteger(kind) ? kind : null];
    })
    .filter(([, kind]) => Number.isInteger(kind)));
  // 旧牌局不能为新点化消耗洗牌随机数，否则后续小铺无法按原记录重放。
  const enhanceKinds = Object.fromEntries(Object.values(ENHANCEMENTS)
    .filter(effect => itemAvailableInRules(effect, run.rulesVersion))
    .map(({ id: enhance }) => [
      enhance, shuffleItems(kinds.filter(kind => tiles.some(id =>
        kindInRun(run, id) === kind && run.enhancements[id] !== enhance))).slice(0, 3),
    ]));
  // 点化符上架时就随机锁定一种牌，玩家不用再选；卡片直接画出这张牌。
  // 用 enhanceKinds 已洗好的首位，不额外消耗随机序列，旧牌局重放不受影响。
  const tarotKinds = Object.fromEntries(Object.entries(TAROTS)
    .filter(([, tarot]) => tarot.enhance)
    .map(([id, tarot]) => [id, { kind: enhanceKinds[tarot.enhance]?.[0], enhance: tarot.enhance }])
    .filter(([, entry]) => Number.isInteger(entry.kind)));
  // 精英桌的翡翠点化同样随机锁定牌种。锁定后跨刷新沿用，只要那种牌还有没点化过的实体牌就不换，
  // 免得玩家重开一次小铺奖励就悄悄换了张牌；整种都点化光了才重抽。
  const jadeKinds = enhanceKinds.jade ?? [];
  const jadeOpen = kind => Number.isInteger(kind) && tiles.some(id =>
    kindInRun(run, id) === kind && run.enhancements[id] !== 'jade');
  const lockedRune = run.shop?.eliteRuneKind;
  const eliteRuneKind = run.eliteRune
    ? (jadeOpen(lockedRune) ? lockedRune : jadeKinds[0] ?? null)
    : null;
  // 清一门牌灵上架时就锁定花色，买下即移除该门全部实体牌。
  // 刷新小铺沿用同一门，只有那门牌已经不在牌库时才重抽。
  const suitOpen = suit => Number.isInteger(suit)
    && tiles.some(id => tileSuit(kindInRun(run, id)) === suit);
  const lockedSuit = run.shop?.propSuits?.clearSuit;
  const clearSuit = propCountFor(run.props, 'clearSuit') < propCapFor(PROPS.clearSuit, run.rulesVersion)
    ? (suitOpen(lockedSuit) ? lockedSuit : shuffleItems(SUITS.map((_, suit) => suit).filter(suitOpen))[0] ?? null)
    : null;
  return { enhanceKinds, tarotKinds, triggerKinds, eliteRuneKind, propSuits: { clearSuit } };
}

function editDeck(run, id, target, ids) {
  const tarot = TAROTS[id];
  const tiles = activeTiles(run);
  if (!tarot.enhance || ids.length) return null;
  // 点化符的牌种在货架上（含精英桌奖励）已随机锁定，玩家不再自选。
  if (!Number.isInteger(target)) return null;
  const matching = tiles.filter(tile => kindInRun(run, tile) === target);
  if (!matching.length || matching.every(tile => run.enhancements[tile] === tarot.enhance)) return null;
  return enhanceKind(run, target, matching, tarot.enhance);
}

function enhanceKind(run, kind, ids, enhancement) {
  run.enhancements = { ...run.enhancements, ...Object.fromEntries(ids.map(id => [id, enhancement])) };
  return `已把 ${ids.length} 张${tileName(kind)}点化为${ENHANCEMENTS[enhancement].name}，下关生效。`;
}

export function createRun(id, { now = Date.now(), opening, seed = crypto.getRandomValues(new Uint32Array(1))[0],
  experimentalOpeningSize = STARTING_HAND, rulesVersion = CURRENT_RULES } = {}) {
  const enhancements = {};
  const random = {
    wallRandom: seed, shopRandom: seed ^ 0x85EBCA77, bossRandom: seed ^ 0xC2B2AE3D,
    ...(rulesVersion >= PROP_SHELF_RULES && { propRandom: seed ^ 0x27D4EB2F }),
    rulesVersion,
  };
  const dealt = opening?.(enhancements) ?? dealOpening(
    items => seededShuffle(random, 'wallRandom', items), enhancements, null, experimentalOpeningSize,
  );
  return {
    id,
    version: 0,
    updatedAt: now,
    ...dealt,
    ...random,
    roundResults: [], roundMelds: [],
    removedIds: [], tileKinds: {}, jokerGrowth: {}, roundDrawSpend: 0, roundWealthChips: 0,
    wildRandom: seed ^ 0x76F43C21,
    ...(experimentalOpeningSize !== STARTING_HAND && { experimentalOpeningSize }),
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
    props: {},
    levels: {},
    enhancements,
    lastFamily: null,
    lastPlay: null,
    shop: null,
    recentIds: [],
  };
}

function drawCostFor(run, id, hand = run.hand) {
  const cost = extraDrawCost(run.roundDraws ?? 0, run.props, run.rulesVersion);
  if (cost === 0 || id == null || !propCountFor(run.props, 'suitDraw')) return cost;
  const kind = kindInRun(run, id);
  if (run.rulesVersion >= MATCHING_TILE_FREE_DRAW_RULES) {
    return hand.some(tile => tile.kind === kind) ? 0 : cost;
  }
  const suit = tileSuit(kind);
  return hand.every(tile => tileSuit(tile.kind) === suit) ? 1 : cost;
}

function spendDraw(run, cost) {
  run.gold -= cost;
  run.roundDrawSpend += cost;
  run.roundDraws = (run.roundDraws ?? 0) + 1;
}

function offerDrawChoices(run) {
  const picked = run.deck.slice(0, 3);
  // 蝶恋花按选中的牌结账，翻牌时只确认有至少一个付得起的选项。
  const deferred = propCountFor(run.props, 'suitDraw') > 0;
  const cost = drawCostFor(run);
  const tiles = picked.map(id => {
    const drawCost = deferred ? drawCostFor(run, id) : cost;
    return { ...makeTile(run, id, drawCost > 0, true), ...(deferred && { drawCost }) };
  });
  const minimum = deferred ? Math.min(...tiles.map(tile => tile.drawCost)) : cost;
  if (run.gold < minimum) return { error: `本次加摸${deferred ? '至少' : ''}需要 ${minimum} 金币。` };
  if (!deferred) spendDraw(run, cost);
  run.deck = run.deck.slice(picked.length);
  run.pendingPick = { tiles, ...(!deferred && { paid: cost > 0 }) };
  return { notice: '三选一 · 请从翻开的牌中选 1 张收入手牌。' };
}

export function publicRun(run) {
  const remaining = Array(27).fill(0);
  const remainingEnhanced = {};
  for (const id of run.deck) {
    const kind = kindInRun(run, id);
    remaining[kind] += 1;
    if (run.enhancements?.[id] || run.diamondPlays?.[id]) {
      (remainingEnhanced[kind] ??= []).push({ kind, ...tileModifiers(run, id) });
    }
  }
  const enhancedCounts = { gold: 0, ruby: 0, jade: 0, bamboo: 0 };
  for (const [id, type] of Object.entries(run.enhancements ?? {})) {
    if (run.removedIds?.includes(Number(id))) continue;
    if (Object.hasOwn(ENHANCEMENTS, type)) enhancedCounts[type] = (enhancedCounts[type] ?? 0) + 1;
  }
  const {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws = 0, jokers, levels, hand, lastFamily, lastPlay, shop, recentIds = [], updatedAt,
  } = run;
  const props = run.props ?? {};
  const blinds = BLINDS;
  const deckTiles = activeTiles(run).map(tile => makeTile(run, tile));
  const drawChoices = propCountFor(props, 'pickThree') ? run.deck.slice(0, 3) : run.deck.slice(0, 1);
  const drawCosts = drawChoices.map(id => drawCostFor(run, id));
  const nextDrawCost = drawCosts.length ? Math.min(...drawCosts) : drawCostFor(run);
  return {
    id, version, phase, round, boss, points, cleared, roundPoints, gold, plays, discards,
    roundDraws, roundPeekDraws: run.roundPeekDraws ?? 0, nextDrawCost, props, handSize: handSizeFor(run),
    ...(drawCosts.some(cost => cost !== nextDrawCost) && { nextDrawMaxCost: Math.max(...drawCosts) }),
    discardBoostUsed: run.discardBoostUsed ?? false, discardRebateUsed: run.discardRebateUsed ?? false,
    carriedDiscards: run.carriedDiscards ?? 0, nextRoundCarry: run.nextRoundCarry ?? 0,
    openingCarry: run.openingCarry ?? 0,
    roundQuicksandChips: run.roundQuicksandChips ?? 0, roundWealthChips: run.roundWealthChips ?? 0,
    jokers, levels, hand: run.pendingDraw ? [...hand, run.pendingDraw] : hand, lastFamily, lastPlay, recentIds, enhancedCounts,
    shop,
    // 货架上每张点化符锁定的牌种，前端要按它画牌面。
    tarotKinds: run.shop?.tarotKinds ?? {},
    // 精英桌翡翠点化锁定的牌种，同样要画出牌面。
    eliteRuneKind: run.shop?.eliteRuneKind ?? null,
    // 复制符打出后等玩家选复制目标，此时补牌暂停、其它操作禁用。
    pendingCopy: Boolean(run.pendingCopy),
    // 三选一牌灵翻开的候选牌。
    pendingPick: run.pendingPick ?? null,
    // 复制符/吸金符上架时锁定的牌种，前端画出牌面并写明触发效果。
    triggerKinds: run.shop?.triggerKinds ?? {},
    // 已经买下的触发牌符：每种效果覆盖的牌种，手牌上要标出来。
    tarotTriggers: run.tarotTriggers ?? {},
    // 清一门牌灵上架时锁定的花色，前端直接写明买下会移除哪一门。
    propSuits: run.shop?.propSuits ?? {},
    deckCount: run.deck.length, expiresAt: updatedAt + DAY, remaining, remainingEnhanced,
    rulesVersion: run.rulesVersion, totalRounds: blinds.length,
    roundPlayedSuit: run.roundPlayedSuit,
    target: run.elite ? ELITE_TARGET : blinds[round].target,
    nextBoss: run.nextBoss, elite: run.elite, openingStep: run.openingStep,
    missingSuit: run.missingSuit,
    pendingDraw: run.pendingDraw, buildRoute: run.buildRoute,
    reorderUsed: run.reorderUsed, elitePrize: run.elitePrize, payout: rewardFor(run),
    deckSize: deckTiles.length, deckTiles: phase === 'shop' ? deckTiles : null,
    jokerGrowth: run.jokerGrowth, removedCount: run.removedIds.length, wildKind: run.wildKind,
    changedCount: deckTiles.filter(tile => tile.kind !== tileKind(tile.id)).length,
    eliteRune: run.eliteRune, selfDrawTileId: run.selfDrawTileId, selfDrawUsed: run.selfDrawUsed,
  };
}

function selectTiles(hand, ids, min, max) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null;
  const selected = hand.filter(entry => ids.includes(entry.id));
  return selected.length === ids.length ? selected : null;
}

export function scoringContext(run, selfDrawTileId = run.selfDrawTileId) {
  const hand = run.pendingDraw && !run.hand.some(tile => tile.id === run.pendingDraw.id)
    ? [...run.hand, run.pendingDraw] : run.hand;
  return {
    jokers: run.jokers, levels: run.levels, lastFamily: run.lastFamily,
    rulesVersion: run.rulesVersion,
    roundPlayedSuit: run.roundPlayedSuit,
    lastMeldId: run.lastPlay?.id, gold: run.gold, playsLeft: run.plays, boss: run.boss,
    selfDrawAvailable: !run.selfDrawUsed,
    selfDrawTileId, missingSuit: run.missingSuit,
    selfDrawCompanionIds: selfDrawTileId != null && selfDrawTileId === run.selfDrawTileId
      && propCountFor(run.props, 'matchingDraw') ? (run.recentIds ?? []).filter(id => id !== selfDrawTileId) : [],
    huOnly: Boolean(run.pendingDraw), pendingDrawId: run.pendingDraw?.id,
    hand, discards: run.discards, roundQuicksandChips: run.roundQuicksandChips,
    props: run.props, deckCount: run.deck?.length ?? run.deckCount,
    roundActiveDraws: (run.roundDraws ?? 0) + (run.roundPeekDraws ?? 0),
    roundWealthChips: run.roundWealthChips ?? 0, tarotTriggers: run.tarotTriggers,
    untouchedRound: (run.roundDraws ?? 0) === 0 && run.discards === roundDiscardsFor(run),
    jokerGrowth: run.jokerGrowth, removedCount: run.removedCount ?? run.removedIds?.length,
    wildKind: run.wildKind,
    huBlocked: run.boss === 'missingSuit'
      && (run.missingSuit == null || hand.some(tile => tileSuit(tile.kind) === run.missingSuit)),
  };
}

function growJoker(run, id, amount = 1) {
  if (run.jokers.includes(id)) {
    run.jokerGrowth = { ...run.jokerGrowth, [id]: (run.jokerGrowth[id] ?? 0) + amount };
  }
}

function spendDiscard(run) {
  run.discards -= 1;
  if (run.carriedDiscards > 0) run.carriedDiscards -= 1;
}

// 只调整本关牌墙。下一关仍从完整的有效牌库重新洗牌。
function deckAfterDiscard(run, tiles) {
  if (!propCountFor(run.props, 'sealDiscard')) return run.deck;
  const kinds = new Set(tiles.map(tile => tile.kind));
  return run.deck.filter(id => !kinds.has(kindInRun(run, id)));
}

function discardEffects(run, tiles) {
  const notices = [];
  if (propCountFor(run.props, 'gatherSand')) run.roundDiscardedTiles = [...(run.roundDiscardedTiles ?? []), ...tiles];
  const kinds = run.tarotTriggers?.quicksand ?? [];
  const chips = tiles.reduce((total, tile) => total
    + (kinds.includes(tile.kind) ? quicksandChipsFor(tile.kind, run.boss) : 0), 0);
  if (chips) {
    run.roundQuicksandChips = (run.roundQuicksandChips ?? 0) + chips;
    notices.push(`流沙符 +${chips} 底分（本关累计 +${run.roundQuicksandChips}）`);
  }
  if (run.jokers.includes('discardMomentum')) {
    const growth = (run.jokerGrowth?.discardMomentum ?? 0) + tiles.length;
    run.jokerGrowth = { ...run.jokerGrowth, discardMomentum: Math.min(growth, JOKERS.discardMomentum.maxMult) };
  }
  if (run.jokers.includes('threeSuitDiscard') && new Set(tiles.map(tile => tileSuit(tile.kind))).size === SUITS.length) {
    run.jokerGrowth = { ...run.jokerGrowth, threeSuitDiscard: 1 };
  }
  if (tiles.length >= 3 && !run.discardRebateUsed && propCountFor(run.props, 'discardRebate')) {
    run.discardRebateUsed = true;
    const rebate = run.rulesVersion >= KIT_REFRESH_RULES ? 3 : 2;
    run.gold += rebate;
    notices.push(`弃牌回礼 +${rebate} 金币`);
  }
  return notices.length ? ` ${notices.join(' · ')}` : '';
}

// 计分预览和正式出牌都用实际打出的牌以及出牌前的金币余额。
export function playRewardsFor(meld, tiles, game) {
  const rulesVersion = game.rulesVersion ?? CURRENT_RULES;
  const huGold = meld.family === '川麻胡牌' ? meld.huGold ?? HU_GOLD : 0;
  const meldGold = meld.meldGold ?? 0;
  const jokerGold = game.jokers?.includes('treasure258') && tiles.every(tile => [2, 5, 8].includes(tileRank(tile.kind))) ? 2 : 0;
  const siphonKinds = game.tarotTriggers?.siphon ?? [];
  const siphonCount = tiles.filter(tile => siphonKinds.includes(tile.kind)).length;
  const siphonGold = tarotGoldFor('siphon', rulesVersion) * (rulesVersion >= PLAY_REWARDS_RULES ? siphonCount : Math.min(1, siphonCount));
  const hoarderGold = rulesVersion >= PLAY_REWARDS_RULES && rulesVersion < HOARDER_ROUND_RULES && game.jokers?.includes('hoarder')
    ? Math.floor((game.gold ?? 0) / 2) : 0;
  const wealthGold = propCountFor(game.props, 'wealthPlay') ? 2 : 0;
  const total = huGold + meldGold + jokerGold + siphonGold + hoarderGold + wealthGold;
  return { total, huGold, meldGold, jokerGold, siphonGold, ...(hoarderGold && { hoarderGold }), ...(wealthGold && { wealthGold }) };
}

function convertMeldToWealth(run, ids) {
  if (run.phase !== 'playing') return { error: '请在出牌阶段使用聚财。' };
  if (!hasWealthConversion(run)) {
    return { error: itemAvailableInRules(JOKERS.wealthConvert, run.rulesVersion)
      ? '请先收下锦囊「聚财有道」。' : '请先研读聚财牌谱，再使用聚财。' };
  }
  if (run.openingStep) return { error: '请先完成定缺。' };
  if (!run.discards) return { error: '本关的换牌次数已经用完。' };
  const source = run.pendingDraw ? [...run.hand, run.pendingDraw] : run.hand;
  const selected = selectTiles(source, ids, 2, HAND_LIMIT);
  if (!selected) return { error: `请选择 2–${HAND_LIMIT} 张手牌聚财。` };
  const context = scoringContext(run);
  const meld = evaluateMeld(selected, context);
  if (!meld) return { error: '请选择当前可以打出的牌型聚财。' };
  if (run.pendingDraw && (meld.family !== '川麻胡牌'
    || !ids.some(id => id === run.pendingDraw.id || context.selfDrawCompanionIds.includes(id)))) {
    return { error: '请用新摸的牌胡牌，或先打出一张牌。' };
  }
  const deck = deckAfterDiscard(run, selected);
  if (!deck.length) return { error: '封牌匣会封存余下的牌，请调整要聚财的牌。' };
  const chips = selected.reduce((total, tile) => total + tileRank(tile.kind) * 2, 0);
  run.deck = deck;
  run.hand = run.hand.filter(tile => !ids.includes(tile.id));
  run.pendingDraw = null;
  run.selfDrawTileId = null;
  run.roundWealthChips = (run.roundWealthChips ?? 0) + chips;
  run.gold += selected.length;
  spendDiscard(run);
  if (new Set(selected.map(tile => tile.kind)).size < selected.length
    || selected.some(tile => [1, 9].includes(tileRank(tile.kind)))) growJoker(run, 'scrap');
  run.recentIds = drawFromDeck(run, selected.length);
  const effect = discardEffects(run, selected);
  return { notice: `聚财 · 消耗 1 次换牌，获得 ${selected.length} 金币 · 本关底分 +${chips}${effect}` };
}

function applyPlayedMeld(run, meld, selected) {
  // 成长跟随实体牌，换点化也保留已获得的底分。将星印重复计分只算打出一次。
  const diamonds = selected.filter(tile => tile.enhance === 'diamond');
  if (diamonds.length) {
    run.diamondPlays = { ...run.diamondPlays };
    for (const tile of diamonds) run.diamondPlays[tile.id] = (tile.diamondPlays ?? 0) + 1;
  }
  if (run.jokers.includes('singleSuitRound')) {
    const suit = run.roundPlayedSuit ?? tileSuit(selected[0].kind);
    // -1 表示本关已经混色，只有进入下一关才会重置。
    run.roundPlayedSuit = selected.every(tile => tileSuit(tile.kind) === suit) ? suit : -1;
  }
  run.points += meld.score;
  run.roundPoints += meld.score;
  if (run.jokerGrowth?.threeSuitDiscard) run.jokerGrowth = { ...run.jokerGrowth, threeSuitDiscard: 0 };
  run.lastFamily = meld.family;
  run.lastPlay = meld;
  if (meld.chain) growJoker(run, 'tea');
  if (meld.id === 'triple' || meld.id === 'quad') {
    growJoker(run, 'bloom', bloomGrowthForMeld(meld.id, run.rulesVersion));
  }
  if (run.jokers.includes('blankVerse')) {
    const groups = Math.floor(run.hand.length / 3);
    if (groups) run.jokerGrowth = { ...run.jokerGrowth,
      blankVerse: (run.jokerGrowth?.blankVerse ?? 0) + groups };
  }
  if (run.jokers.includes('jadeCraft')) {
    const enhanced = selected.filter(tile => tile.enhance || tile.tempRuby || tile.tempJade).length;
    if (enhanced) run.jokerGrowth = { ...run.jokerGrowth,
      jadeCraft: (run.jokerGrowth?.jadeCraft ?? 0) + enhanced };
  }
  if (run.jokers.includes('drunkenPairs')) {
    const counts = new Map();
    for (const tile of selected) counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
    const pairs = [...counts.values()].reduce((total, count) => total + Math.floor(count / 2), 0);
    if (pairs) run.jokerGrowth = { ...run.jokerGrowth,
      drunkenPairs: (run.jokerGrowth?.drunkenPairs ?? 0) + pairs };
  }
  if (run.jokers.includes('pairKing')) {
    run.jokerGrowth = { ...run.jokerGrowth,
      pairKing: isPairPlay(meld, selected)
        ? (run.jokerGrowth?.pairKing ?? 0) + meldStats(meld.id, run.levels, selected.length, run.rulesVersion).chips : 0 };
  }
  if (run.jokers.includes('straightRun')) {
    run.jokerGrowth = { ...run.jokerGrowth,
      straightRun: meld.family === '连张' ? (run.jokerGrowth?.straightRun ?? 0) + 1 : 0 };
  }
  const { total: playGold, ...rewards } = playRewardsFor(meld, selected, run);
  run.gold += playGold;
  if (meld.selfDrawBonus !== undefined) {
    run.selfDrawUsed = true;
    growJoker(run, 'selfDrawBloom');
  }
  run.selfDrawTileId = null;
  if (!run.roundMelds.includes(meld.id)) run.roundMelds = [...run.roundMelds, meld.id];
  if (run.rulesVersion >= 31) {
    const planet = planetIdFor(meld.id, run.rulesVersion, selected.length);
    if (!run.roundPlanets?.includes(planet)) run.roundPlanets = [...(run.roundPlanets ?? []), planet];
  }
  return { score: meld.score, ...rewards, ...(diamonds.length && { diamondCount: diamonds.length }) };
}

function play(run, ids, shuffleItems, shuffleBoss) {
  const source = run.pendingDraw ? [...run.hand, run.pendingDraw] : run.hand;
  const selected = selectTiles(source, ids, 2, HAND_LIMIT);
  if (!selected) return { error: `请选择 2–${HAND_LIMIT} 张手牌出牌。` };
  const context = scoringContext(run);
  const meld = evaluateMeld(selected, context);
  if (!meld) return { error: '所选的牌无法组成有效牌型。' };
  if (run.pendingDraw && (meld.family !== '川麻胡牌'
    || !ids.some(id => id === run.pendingDraw.id || context.selfDrawCompanionIds.includes(id)))) {
    return { error: '请用新摸的牌胡牌，或先打出一张牌。' };
  }
  const copyFired = selected.some(tile => run.tarotTriggers?.copy?.includes(tile.kind));
  const refillTarget = playRefillTarget(run, selected);
  run.pendingDraw = null;
  run.pendingCopy = false;
  run.hand = run.hand.filter(entry => !ids.includes(entry.id));
  const copyReady = copyFired && run.hand.length < HAND_LIMIT;
  const freeSequence = isFreeSequence(meld, run);
  if (!freeSequence) run.plays -= 1;
  const freeSequenceNotice = freeSequence ? `${JOKERS.freeSequence.name} · 本手保留出牌次数` : '';
  const goldBefore = run.gold;
  const feedback = applyPlayedMeld(run, meld, selected);
  feedback.roundGold = 0;
  feedback.refundGold = 0;
  let sandNotice = '';
  if (!run.plays && propCountFor(run.props, 'gatherSand') && run.roundDiscardedTiles?.length >= 2) {
    // 先结算正常出牌，再接着计入聚沙，过关状态只判定一次。
    const bonus = bestMeldInDiscardPile(run.roundDiscardedTiles, { ...scoringContext(run), playsLeft: 1 });
    delete run.roundDiscardedTiles;
    if (bonus) {
      const extra = applyPlayedMeld(run, bonus.meld, bonus.tiles);
      for (const [key, amount] of Object.entries(extra)) feedback[key] = (feedback[key] ?? 0) + amount;
      const name = PROPS.gatherSand.name;
      const tiles = bonus.tiles.map(tile => tileName(tile.kind)).join('、');
      sandNotice = `${name} · ${bonus.meld.name}（${tiles}）+${bonus.meld.score} 分`;
      feedback.sandPlay = { ...bonus.meld, name: `${name} · ${bonus.meld.name}` };
    }
  }
  const playGold = run.gold - goldBefore;
  const blinds = BLINDS;
  const blind = blinds[run.round];
  const target = run.elite ? ELITE_TARGET : blind.target;
  const drawRefund = run.rulesVersion < KIT_REFRESH_RULES && !run.plays && run.jokers.includes('wind') ? run.roundDrawSpend : 0;
  if (run.cleared === blinds.length) {
    // 继续出牌只更新终局的结算分数，每把只记录一次通关。
    run.roundResults = [...run.roundResults.slice(0, -1), { score: run.roundPoints, target }];
    if (!run.plays) {
      run.recentIds = [];
      run.gold += drawRefund;
      feedback.refundGold = drawRefund;
      return { reason: 'cleared', feedback, ...(sandNotice && { notice: sandNotice }) };
    }
  } else if (run.roundPoints >= target) {
    if (run.jokers.includes('earlyFinish') && run.plays > 0 && run.round < blinds.length - 1) {
      run.jokerGrowth = { ...run.jokerGrowth, earlyFinish: (run.jokerGrowth?.earlyFinish ?? 0) + run.plays };
    }
    if (run.jokers.includes('lastResort') && run.plays === 0) growJoker(run, 'lastResort');
    run.cleared += 1;
    run.recentIds = [];
    run.roundResults = [...run.roundResults, { score: run.roundPoints, target }];
    const nextBoss = blinds[run.round + 1]?.boss;
    run.nextBoss = nextBoss === 'seal' ? shuffleBoss(['sealWan', 'sealTong', 'sealTiao'])[0] : nextBoss;
    run.elitePrize = Boolean(run.elite);
    run.eliteRune = Boolean(run.elite);
    run.gold += drawRefund;
    feedback.refundGold = drawRefund;
    const interest = Math.min(5, Math.floor(run.gold / 5));
    // 与利息使用同一份余额，避免各项过关奖励互相放大。
    if (run.rulesVersion >= HOARDER_ROUND_RULES && propCountFor(run.props, 'hoarder')) {
      feedback.hoarderGold = Math.floor(run.gold / hoarderRoundGoldStepFor(run.rulesVersion));
      run.gold += feedback.hoarderGold;
    }
    // 过关手已经离开手牌；后续补牌与终局继续出牌都不会再触发。
    const yearKeeperKinds = run.tarotTriggers?.yearKeeper ?? [];
    if (run.hand.some(tile => yearKeeperKinds.includes(tile.kind))) {
      feedback.yearKeeperGold = tarotGoldFor('yearKeeper', run.rulesVersion);
      run.gold += feedback.yearKeeperGold;
    }
    const bookGold = wealthBookEffects(run.levels[WEALTH_BOOK.id]).roundGold;
    if (bookGold) {
      feedback.wealthBookGold = bookGold;
      run.gold += bookGold;
    }
    if (propCountFor(run.props, 'fewerDiscardsGold')) {
      feedback.fewerDiscardsGold = 7;
      run.gold += feedback.fewerDiscardsGold;
    }
    const unusedActionsGold = propCountFor(run.props, 'unusedDiscardsGold')
      ? (Math.max(0, run.discards ?? 0) + Math.max(0, run.plays ?? 0)) * 5 : 0;
    if (unusedActionsGold) {
      feedback.unusedDiscardsGold = unusedActionsGold;
      run.gold += unusedActionsGold;
    }
    if (run.cleared === blinds.length) {
      if (!run.plays) return { reason: 'cleared', feedback, ...(sandNotice && { notice: sandNotice }) };
      run.phase = 'final-choice';
      if (refillTarget != null) run.finalRefillTarget = refillTarget;
      return { feedback };
    }
    if (propCountFor(run.props, 'carryDiscards')) {
      // 把本关的新额度单独记下，旧额度到期，也不能靠小铺购买追补。
      run.nextRoundCarry = propCountFor(run.props, 'unusedDiscardsGold')
        ? 0 : run.discards - (run.carriedDiscards ?? 0);
    }
    const base = blind.reward;
    const handsBonus = run.plays;
    const total = base + handsBonus + interest;
    run.gold += total;
    feedback.roundGold = total;
    run.phase = 'shop';
    run.shop = rollShop(run, shuffleItems, { base, handsBonus, interest, total });
    if (propCountFor(run.props, 'freeReroll')) run.shop = withFreeReroll(run.shop);
    const extras = [sandNotice, freeSequenceNotice, playGold && `出牌奖励 +${playGold} 金币`, drawRefund && `借东风返还 ${drawRefund} 金币`,
      feedback.hoarderGold && run.rulesVersion >= HOARDER_ROUND_RULES && `守财猫 +${feedback.hoarderGold} 金币`,
      feedback.yearKeeperGold && `守岁符 +${feedback.yearKeeperGold} 金币`,
      feedback.unusedDiscardsGold && `${PROPS.unusedDiscardsGold.name} +${feedback.unusedDiscardsGold} 金币`].filter(Boolean);
    return { feedback, ...(extras.length && { notice: extras.join(' · ') }) };
  }
  if (!run.plays) {
    run.recentIds = [];
    return { reason: 'failed', feedback, ...(sandNotice && { notice: sandNotice }) };
  }
  const notes = freeSequence ? [freeSequenceNotice] : [];
  if (playGold) notes.push(`出牌奖励 +${playGold} 金币`);
  if (copyFired) notes.push(copyReady ? '复制符已触发 · 请选一张手牌复制' : '手牌已满，复制符未触发');
  if (copyReady) {
    // 留住补牌，等玩家选完复制目标再补，避免复制后超过 14 张。
    run.pendingCopy = true;
    return { feedback, notice: notes.join(' · ') };
  }
  run.recentIds = drawFromDeck(run, (refillTarget ?? handSizeFor(run)) - run.hand.length);
  if (refillTarget === HAND_LIMIT) notes.push(`${TAROTS.fullRefill.name} · 手牌补至 ${run.hand.length} 张`);
  if (refillTarget === 0) notes.push('剧终 · 本手不补牌');
  return { feedback, ...(notes.length && { notice: notes.join(' · ') }) };
}

export function moveRun(run, input, options = {}) {
  const shuffleItems = options.shuffleItems ?? (items => seededShuffle(run, 'shopRandom', items));
  const shuffleWall = items => seededShuffle(run, 'wallRandom', items);
  const shuffleBoss = options.shuffleItems ?? (items => seededShuffle(run, 'bossRandom', items));
  const opening = options.opening ?? (enhancements => dealOpening(shuffleWall, enhancements, run, handSizeFor(run)));
  const { action, ids, item } = input;
  if (action === 'settle') return canSettleRun(run)
    ? { reason: settlementReason(run) } : { error: '请继续进入第六关。' };

  if (action === 'copy-tile') {
    if (!run.pendingCopy) return { error: '当前没有待复制的牌。' };
    const wantsCopy = Array.isArray(ids) && ids.length > 0;
    const chosen = wantsCopy ? selectTiles(run.hand, ids, 1, 1)?.[0] : null;
    if (wantsCopy && !chosen) return { error: '请选择一张手牌复制。' };
    if (chosen && run.hand.length >= HAND_LIMIT) return { error: '手牌已满，无法复制。' };
    run.pendingCopy = false;
    let notice = '已跳过复制。';
    if (chosen) {
      // 复制牌只在手牌里存在：额外编号 + tileKinds 覆盖，不进牌墙，下关自然消失。
      const newId = run.nextTileId ?? WALL_IDS.length;
      run.nextTileId = newId + 1;
      run.tileKinds = { ...run.tileKinds, [newId]: kindInRun(run, chosen.id) };
      if (chosen.enhance) run.enhancements = { ...run.enhancements, [newId]: chosen.enhance };
      run.hand = [...run.hand, makeTile(run, newId)];
      notice = `已复制一张${tileName(kindInRun(run, chosen.id))}。`;
    }
    const drawnIds = drawFromDeck(run, handSizeFor(run) - run.hand.length);
    run.recentIds = chosen ? [run.nextTileId - 1, ...drawnIds] : drawnIds;
    return { notice };
  }
  if (run.pendingCopy) return { error: '请先选择要复制的手牌。' };

  if (action === 'pick-draw') {
    const candidates = run.pendingPick?.tiles;
    if (!candidates?.length) return { error: '当前没有三选一的候选牌。' };
    const chosenId = Array.isArray(ids) && ids.length === 1 ? ids[0] : null;
    const chosen = candidates.find(tile => tile.id === chosenId);
    if (!chosen) return { error: '请从翻开的牌中选 1 张收入手牌。' };
    const { drawCost, ...tile } = chosen;
    if (drawCost != null) {
      if (run.gold < drawCost) return { error: `收下这张牌需要 ${drawCost} 金币。` };
      spendDraw(run, drawCost);
    }
    const restIds = candidates.filter(tile => tile.id !== chosen.id).map(tile => tile.id);
    run.deck = [...run.deck, ...restIds];
    run.pendingPick = null;
    const needsDiscard = run.hand.length >= HAND_LIMIT - 1;
    return { notice: receiveDraw(run, tile, { needsDiscard, extraDraw: true, label: needsDiscard ? '三选一摸进' : '三选一收下' }) };
  }
  if (run.pendingPick) return { error: '请先从翻开的牌中选 1 张收入手牌。' };
  if (action === 'wealth-convert') return convertMeldToWealth(run, ids);

  if (run.pendingDraw) {
    if (action === 'play') return play(run, ids, shuffleItems, shuffleBoss);
    if (action !== 'finish-draw') return { error: '请先打出一张牌或用新摸的牌胡牌。' };
    const source = [...run.hand, run.pendingDraw];
    const discarded = selectTiles(source, ids, 1, 1)?.[0];
    if (!discarded) return { error: '请选择一张要打出的牌。' };
    run.hand = source.filter(tile => tile.id !== discarded.id);
    run.deck = deckAfterDiscard(run, [discarded]);
    if ([1, 9].includes(tileRank(discarded.kind))) growJoker(run, 'scrap');
    run.pendingDraw = null;
    run.selfDrawTileId = null;
    return { notice: `已打出 ${tileName(discarded.kind)}。${discardEffects(run, [discarded])}` };
  }

  if (run.phase === 'final-choice') {
    if (action !== 'continue-final') return { error: '请选择立即结算或继续出牌。' };
    run.phase = 'playing';
    const refillTarget = run.finalRefillTarget;
    run.recentIds = drawFromDeck(run, (refillTarget ?? handSizeFor(run)) - run.hand.length);
    delete run.finalRefillTarget;
    if (refillTarget === HAND_LIMIT) return { notice: `${TAROTS.fullRefill.name} · 手牌补至 ${run.hand.length} 张` };
    return {};
  }

  if (run.openingStep) {
    if (action !== 'choose-suit' || ![0, 1, 2].includes(item)) return { error: '请选择一门定缺。' };
    run.missingSuit = item;
    run.openingStep = null;
    return {};
  }

  if (run.phase === 'shop') {
    if (action === 'choose-route') {
      if (run.cleared !== 1 || run.buildRoute || !Object.hasOwn(BUILD_ROUTES, item)
        || !itemAvailableInRules(BUILD_ROUTES[item], run.rulesVersion)) {
        return { error: '当前无法选择构筑方向。' };
      }
      run.buildRoute = item;
      const route = BUILD_ROUTES[item];
      const displayed = run.shop.offeredJokers;
      const canReplace = !displayed || (run.shop.jokers.length > 0 && jokerRoom(run.jokers));
      const openingRouteJokers = item === 'wealth' ? ['wealthChips'] : route.jokers;
      if (canReplace && !run.shop.jokers.some(id => openingRouteJokers.includes(id))) {
        const available = openingRouteJokers.filter(id => !run.jokers.includes(id) && !run.shop.jokers.includes(id)
          && itemAvailableInRules(JOKERS[id], run.rulesVersion)
          && (run.rulesVersion < 31 || !['wildcard', 'tea', 'chainMaster', 'flexSevenPairs'].includes(id))
          && (!JOKERS[id].late || run.cleared >= 4));
        if (available.length) {
          const [offer] = weightedJokerOffers(available, 1, shuffleItems, run.rulesVersion);
          const slot = displayed ? Math.max(0, displayed.indexOf(run.shop.jokers[0])) : 0;
          run.shop = { ...run.shop, jokers: [offer, ...run.shop.jokers.slice(1)],
            ...(displayed && { offeredJokers: [...displayed.slice(0, slot), offer, ...displayed.slice(slot + 1)] }) };
        }
      }
      const displayedPlanets = run.shop.offeredPlanets ?? run.shop.planets;
      const preferredBook = item === 'wealth' ? WEALTH_BOOK.id
        : item === 'pairs' && run.rulesVersion >= GROWTH_BALANCE_RULES ? 'bigPairsBook' : null;
      if (preferredBook && run.shop.planets?.length && !displayedPlanets.includes(preferredBook)) {
        const replaced = run.shop.planets.at(-1);
        run.shop = { ...run.shop,
          planets: run.shop.planets.map(id => id === replaced ? preferredBook : id),
          offeredPlanets: displayedPlanets.map(id => id === replaced ? preferredBook : id) };
      }
      run.shop = { ...run.shop, notice: `已选择${route.name}方向，之后的小铺会优先提供相关锦囊和牌谱。` };
      return {};
    }
    if (action === 'move-joker') {
      if (run.rulesVersion !== 29 || run.cleared !== 7 || run.reorderUsed
        || !Array.isArray(ids) || ids.length !== run.jokers.length || new Set(ids).size !== ids.length
        || ids.some(id => !run.jokers.includes(id)) || ids.every((id, index) => id === run.jokers[index])) {
        return { error: '此时无法调整锦囊顺序。' };
      }
      run.jokers = [...ids];
      run.reorderUsed = true;
      return {};
    }
    if (action === 'claim-planet') {
      if (!run.elitePrize || !availablePlanets(run.rulesVersion).includes(item)) return { error: '请从可领取的牌谱中选一本。' };
      run.levels = { ...run.levels, [item]: nextPlanetLevel(run, item) };
      run.elitePrize = false;
      return {};
    }
    if (action === 'buy-joker') {
      if ((run.rulesVersion >= 31 && ['wildcard', 'tea', 'chainMaster', 'flexSevenPairs'].includes(item))
        || (run.rulesVersion < 31 && ['pairKing', 'untouched'].includes(item))
        || !itemAvailableInRules(JOKERS[item], run.rulesVersion)
        || !run.shop?.jokers.includes(item) || run.jokers.includes(item)) {
        return { error: '小铺里没有这个锦囊。' };
      }
      if (!jokerRoom(run.jokers)) {
        return { error: `锦囊位已满（最多 ${MAX_KITS} 个）。` };
      }
      const cost = jokerFor(item, run.rulesVersion).cost;
      if (run.gold < cost) return { error: `金币不够，请「${JOKERS[item].name}」需要 ${cost} 金币。` };
      run.gold -= cost;
      run.jokers = [...run.jokers, item];
      run.shop = { ...run.shop, jokers: run.shop.jokers.filter(id => id !== item), notice: `已收下锦囊「${JOKERS[item].name}」。` };
      return {};
    }
    if (action === 'buy-prop') {
      const prop = PROPS[item];
      if (!prop || !itemAvailableInRules(prop, run.rulesVersion) || !run.shop?.props?.includes(item)) {
        return { error: '小铺里没有这件牌灵。' };
      }
      const owned = propCountFor(run.props, item);
      if (owned >= propCapFor(prop, run.rulesVersion)) return { error: `「${prop.name}」本局已经备满。` };
      const cost = propCostFor(prop, run.rulesVersion);
      if (run.gold < cost) return { error: `金币不够，「${prop.name}」需要 ${cost} 金币。` };
      // 清一门先校验上架锁定的花色，再扣钱，避免失败还扣金币。
      let clearedSuit = null;
      let clearedIds = [];
      if (item === 'clearSuit') {
        clearedSuit = run.shop?.propSuits?.clearSuit;
        if (!Number.isInteger(clearedSuit)) return { error: '这件牌灵还没有确定花色。' };
        clearedIds = activeTiles(run).filter(id => tileSuit(kindInRun(run, id)) === clearedSuit);
        if (!clearedIds.length) return { error: '这种花色的牌已不在牌库里。' };
      }
      run.gold -= cost;
      run.props = { ...run.props, [item]: owned + 1 };
      if (item === 'extraDiscard') run.discards += 1;
      if (item === 'clearSuit') run.removedIds = [...run.removedIds, ...clearedIds];
      const effect = item === 'extraHand'
        ? `下一关起手 ${handSizeFor(run)} 张，之后每关都按这个张数补牌`
        : item === 'clearSuit'
          ? `牌库里的 ${clearedIds.length} 张${SUITS[clearedSuit]}牌已移除，下关生效`
          : propEffectText(item, owned + 1, run.rulesVersion);
      const notice = effect ? `已备好「${prop.name}」，${effect}。` : `已备好「${prop.name}」。`;
      run.shop = { ...run.shop, props: run.shop.props.filter(id => id !== item), notice };
      if (item === 'freeReroll') run.shop = withFreeReroll(run.shop);
      return {};
    }
    if (action === 'buy-planet') {
      if (!run.shop?.planets.includes(item)) return { error: '小铺里没有这卷牌谱。' };
      if (run.gold < PLANET_COST) return { error: `金币不够，研读牌谱需要 ${PLANET_COST} 金币。` };
      const name = planetName(item);
      run.gold -= PLANET_COST;
      const nextLevel = nextPlanetLevel(run, item);
      run.levels = { ...run.levels, [item]: nextLevel };
      run.shop = { ...run.shop, planets: run.shop.planets.filter(id => id !== item), notice: `「${name}」已精进至 ${nextLevel} 阶！` };
      return {};
    }
    if (action === 'claim-elite-rune'
      && !run.shop.enhanceKinds.jade.length && run.eliteRune && ids == null) {
      run.eliteRune = false;
      return { notice: '牌库中的牌已经全部点化为翡翠牌。' };
    }
    if (action === 'edit-tarot' || action === 'claim-elite-rune') {
      const prize = action === 'claim-elite-rune';
      const id = Array.isArray(ids) ? ids[0] : undefined;
      const sources = Array.isArray(ids) ? ids.slice(2) : [];
      if (prize ? !run.eliteRune || id !== 'emerald' : !run.shop?.tarots.includes(id) || id === 'fortune') {
        return { error: '小铺里没有这张改牌符。' };
      }
      // 点化符的牌种（含精英桌翡翠）已随机锁定，传进来的目标会被忽略。
      const target = prize ? run.shop?.eliteRuneKind : run.shop?.tarotKinds?.[id]?.kind;
      const cost = prize ? 0 : tarotCostFor(TAROTS[id], run.rulesVersion);
      if (run.gold < cost) return { error: `改牌需要 ${cost} 金币。` };
      const notice = editDeck(run, id, target, sources);
      if (!notice) return { error: '没有可改造的牌，或牌库里的这种牌已经点化过了。' };
      if (prize) run.eliteRune = false;
      run.gold -= cost;
      run.shop = { ...run.shop, ...deckOffers(run, shuffleItems),
        ...(prize ? {} : { tarots: run.shop.tarots.filter(tarot => tarot !== id) }), notice };
      return {};
    }
    if (action === 'buy-tarot') {
      if (!run.shop?.tarots.includes(item)) return { error: '小铺里没有这张牌符。' };
      const tarot = TAROTS[item];
      if (!itemAvailableInRules(tarot, run.rulesVersion)) return { error: '小铺里没有这张牌符。' };
      const cost = tarotCostFor(tarot, run.rulesVersion);
      if (run.gold < cost) return { error: `金币不够，请「${tarot.name}」需要 ${cost} 金币。` };
      // 点化符：把架上锁定的牌种全部点化，下一关生效。
      if (tarot.enhance) {
        const notice = editDeck(run, item, run.shop?.tarotKinds?.[item]?.kind, []);
        if (!notice) return { error: '牌库里的这种牌已经点化过了。' };
        run.gold -= cost;
        run.shop = { ...run.shop, ...deckOffers(run, shuffleItems),
          tarots: run.shop.tarots.filter(id => id !== item), notice };
        return {};
      }
      // 触发符记录锁定牌种，按出牌、弃牌或留牌条件生效。
      if (tarot.trigger) {
        const kind = run.shop.triggerKinds?.[item];
        if (!Number.isInteger(kind)) return { error: '牌库里已经没有可触发的牌种了。' };
        run.gold -= cost;
        run.tarotTriggers = { ...run.tarotTriggers,
          [item]: [...(run.tarotTriggers?.[item] ?? []), kind] };
        const when = { quicksand: '弃掉该牌时', dustSeal: '出牌后仍留有该牌时', yearKeeper: '过关后仍留有该牌时' };
        run.shop = { ...run.shop, ...deckOffers(run, shuffleItems),
          tarots: run.shop.tarots.filter(id => id !== item),
          notice: `「${tarot.name}」锁定 ${tileName(kind)}，${when[tarot.trigger] ?? '打出该牌时'}触发。` };
        return {};
      }
      if (!tarot.grantGold) return { error: '这张牌符需要选择目标。' };
      run.gold -= cost;
      run.gold += tarot.grantGold;
      run.shop = { ...run.shop, tarots: run.shop.tarots.filter(id => id !== item),
        notice: `「${tarot.name}」生财：收获 ${tarot.grantGold} 金币！` };
      return {};
    }
    if (action === 'reroll') {
      const paidCost = run.shop?.rerollCost ?? rerollBaseCostFor(run.rulesVersion);
      if (run.gold < paidCost) return { error: `刷新商店需要 ${paidCost} 金币。` };
      run.gold -= paidCost;
      const nextCost = run.shop.nextPaidRerollCost ?? (paidCost + 1);
      run.shop = rollShop(run, shuffleItems, run.shop.rewardSummary, nextCost);
      run.shop.notice = paidCost ? '已刷新商店货品。' : '已免费刷新，本关免费次数已用完。';
      return {};
    }
    if (action === 'next-round') {
      if (run.elitePrize || run.eliteRune) return { error: '请先领取精英桌奖励。' };
      const elite = item === 'elite';
      if (elite && run.cleared !== 3) return { error: '此时无法选择精英桌。' };
      const blind = BLINDS[run.round + 1];
      if (!blind) return { error: '本场牌局已打完。' };
      const boss = elite ? 'repeatMeld' : run.nextBoss ?? null;
      const dealt = opening(run.enhancements);
      run.round += 1;
      run.phase = 'playing';
      run.boss = boss;
      run.hand = dealt.hand;
      run.deck = dealt.deck;
      if (run.rulesVersion < 31) {
        // 旧牌局继续按原随机序列生成听用，保证重放一致。
        const kinds = [...new Set(activeTiles(run).map(id => kindInRun(run, id)))];
        run.wildKind = seededShuffle(run, 'wildRandom', kinds)[0];
      }
      run.roundDrawSpend = 0;
      run.roundPoints = 0;
      run.plays = PLAYS_PER_ROUND;
      run.roundWealthChips = 0;
      run.openingCarry = run.nextRoundCarry ?? 0;
      run.carriedDiscards = run.openingCarry;
      run.nextRoundCarry = 0;
      run.discards = roundDiscardsFor(run);
      run.discardBoostUsed = false;
      run.discardRebateUsed = false;
      run.roundQuicksandChips = 0;
      run.selfDrawTileId = null;
      run.selfDrawUsed = false;
      run.pendingPick = null;
      run.roundDraws = 0;
      delete run.roundPeekDraws;
      delete run.roundDiscardedTiles;
      if (run.jokers.includes('pairKing')) run.jokerGrowth = { ...run.jokerGrowth, pairKing: 0 };
      if (run.jokers.includes('discardMomentum')) run.jokerGrowth = { ...run.jokerGrowth, discardMomentum: 0 };
      if (run.jokers.includes('threeSuitDiscard')) run.jokerGrowth = { ...run.jokerGrowth, threeSuitDiscard: 0 };
      // 一路顺的连势跨关保留，只有打出非顺子牌型才断。
      run.lastFamily = null;
      run.lastPlay = null;
      run.shop = null;
      run.recentIds = [];
      run.elite = elite;
      run.roundMelds = [];
      delete run.roundPlayedSuit;
      run.roundPlanets = [];
      run.nextBoss = null;
      run.missingSuit = null;
      run.openingStep = boss === 'missingSuit' ? 'suit' : null;
      return run.openingCarry ? { notice: `长明匣 · 本关带入 ${run.openingCarry} 次换牌机会。` } : {};
    }
    return { error: '当前处于局间商店，请选购或点击「下一关」。' };
  }

  if (action === 'peek-draw') {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const [id, ...rest] = run.deck;
    run.deck = rest;
    spendDiscard(run);
    if (itemAvailableInRules(JOKERS.drawStreak, run.rulesVersion)) run.roundPeekDraws = (run.roundPeekDraws ?? 0) + 1;
    return { notice: receiveDraw(run, makeTile(run, id), { needsDiscard: true }) };
  }
  if (action === 'trim-hand') {
    if (run.hand.length < HAND_LIMIT) return { error: '手牌未满，无需打出一张。' };
    const discarded = selectTiles(run.hand, ids, 1, 1)?.[0];
    if (!discarded) return { error: '请选择一张手牌打出。' };
    run.hand = run.hand.filter(tile => tile.id !== discarded.id);
    run.deck = deckAfterDiscard(run, [discarded]);
    run.selfDrawTileId = null;
    run.recentIds = run.recentIds.filter(id => id !== discarded.id);
    return { notice: `已打出 ${tileName(discarded.kind)}。${discardEffects(run, [discarded])}` };
  }
  if (action === 'paid-draw') {
    if (run.hand.length >= HAND_LIMIT) return { error: '请先打出一张手牌。' };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    if (propCountFor(run.props, 'pickThree') > 0) return offerDrawChoices(run);
    if (run.hand.length < HAND_LIMIT - 1) return moveRun(run, { action: 'draw' }, options);
    const [id, ...rest] = run.deck;
    const cost = drawCostFor(run, id);
    if (run.gold < cost) return { error: `本次加摸需要 ${cost} 金币。` };
    run.deck = rest;
    spendDraw(run, cost);
    return { notice: receiveDraw(run, makeTile(run, id, cost > 0, true), { needsDiscard: true, extraDraw: true }) };
  }
  if (action === 'draw') {
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const full = run.hand.length >= HAND_LIMIT;
    if (!full && propCountFor(run.props, 'pickThree') > 0) return offerDrawChoices(run);
    const baseCost = drawCostFor(run);
    if (!propCountFor(run.props, 'suitDraw') && run.gold < baseCost) {
      return { error: `本次加摸需要 ${baseCost} 金币。` };
    }
    let replaced = null;
    let deck = run.deck;
    let hand = run.hand;
    if (full) {
      replaced = selectTiles(run.hand, ids, 1, 1)?.[0];
      if (!replaced) return { error: '手牌已满，请选 1 张要弃掉的牌再加摸。' };
      deck = deckAfterDiscard(run, [replaced]);
      if (!deck.length) return { error: '封牌匣会封存余下的牌，请选择另一张弃牌。' };
      hand = run.hand.filter(tile => tile.id !== replaced.id);
    }
    const [id, ...rest] = deck;
    const cost = drawCostFor(run, id, hand);
    if (run.gold < cost) return { error: `本次加摸需要 ${cost} 金币。` };
    run.hand = hand;
    run.deck = rest;
    spendDraw(run, cost);
    const notice = receiveDraw(run, makeTile(run, id, cost > 0, true), { extraDraw: true });
    return { notice: replaced ? `换出 ${tileName(replaced.kind)}，${notice}${discardEffects(run, [replaced])}` : notice };
  }
  if (action === 'discard') {
    if (!run.discards) return { error: '本关的换牌次数已经用完。' };
    const limit = discardTileLimitFor(run.props, run.discardBoostUsed ?? false);
    const discarded = selectTiles(run.hand, ids, 1, limit);
    if (!discarded) return { error: `每次请选择 1–${limit} 张手牌换掉。` };
    if (!run.deck.length) return { error: '本关牌库已经摸空啦。' };
    const deck = deckAfterDiscard(run, discarded);
    if (!deck.length) return { error: '封牌匣会封存余下的牌，请调整要换出的牌。' };
    run.deck = deck;
    run.hand = run.hand.filter(entry => !ids.includes(entry.id));
    if (new Set(discarded.map(tile => tile.kind)).size < discarded.length
      || discarded.some(tile => [1, 9].includes(tileRank(tile.kind)))) growJoker(run, 'scrap');
    spendDiscard(run);
    // 「四张换牌」放宽的是普通上限，仍能用到四张时无需消耗牌灵。
    const usedBoost = discarded.length > discardTileLimitFor(run.props);
    if (usedBoost) run.discardBoostUsed = true;
    run.recentIds = drawFromDeck(run, ids.length);
    run.selfDrawTileId = null;
    const out = discarded.map(tile => tileName(tile.kind)).join('、');
    const drawn = run.recentIds.map(id => tileName(kindInRun(run, id))).join('、');
    return { notice: `${usedBoost ? `${PROPS.discardBoost.name} · ` : ''}换出 ${out}，摸进 ${drawn}。${discardEffects(run, discarded)}` };
  }
  if (action === 'play') return play(run, ids, shuffleItems, shuffleBoss);
  return { error: '当前无法执行这项操作。' };
}
