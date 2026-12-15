export const TICKET_ITEM_ID = 'mahjong-ticket';
export const ENTRY_FEE = 20;
export const DRAW_COSTS = [1, 2, 3, 4, 5, 6, 7, 8];
export const STARTING_GOLD = 10;
// 五张小胡的局内金币奖励。
export const HU_GOLD = 6;
// 无改牌的 108 张牌中，随机成标准胡的概率约为 0.034%、0.011%、0.0051%。
export const HU_TIERS = {
  8: { name: '小胡', chips: 10, mult: 1, gold: HU_GOLD },
  11: { name: '大胡', chips: 30, mult: 3, gold: 8 },
  14: { name: '超级胡', chips: 60, mult: 6, gold: 12 },
};
export const MAX_KITS = 8;
export const STARTING_HAND = 11;
export const HAND_LIMIT = 14;
export const PLAYS_PER_ROUND = 4;
export const DISCARDS_PER_ROUND = 3;
const TILES_PER_DISCARD = 3;
export const PAID_TILE_CHIPS = 10;
export const PAID_TILE_MULT = 0;
export const SUITS = ['万', '筒', '条'];
export const RANKS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
// 26：点化符改为上架即锁定牌种（货架多出 tarotKinds 字段），旧牌局的商店结构不兼容。
// 27：精英桌翡翠点化也改为随机锁定牌种（多出 eliteRuneKind 字段）。
// 28：移除绝门符，新增牌灵「清一门」（多出 propSuits.clearSuit 字段），旧牌局商店结构不兼容。
// 29：换花符/刻骨符改为复制符/吸金符，牌局多出 tarotTriggers、pendingCopy、nextTileId 字段。
// 30：倍率加成先汇总，再计算倍率乘数。
// 31：新牌局移除听用、连势、三带二和七对降阶，加入成双锦、三对和四对。
// 32：加入弃牌相关的牌灵、牌符和锦囊，旧牌局保留原货架与换牌规则。
// 33：加入长明匣、相思引和怀璧诀，牌灵改为四格货架。
// 34：相思引每次最多额外摸一张同种牌。
// 35：锦囊和牌谱各上架四张，保留本轮已经购买的卡位。
// 36：小铺首次刷新降至 2 金币，之后每次加 1 金币。
// 37：每种牌灵本局限买一件，调整清一门、四张换牌和三选一的价格。
// 38：长顺、三对和四对调整金币奖励，旧牌局保留原规则以便重放。
// 39：五张小胡改为传说品质，售价 9 金币。
// 40：调整锦囊、牌灵和牌符，并合并顺子与长顺牌谱。
// 41：调整牌灵价格，牌符货架扩至四张并保留已购买卡位。
// 42：恢复独立的长顺牌谱。
// 43：五对、六对和七对系列共用大对牌谱。
// 44：一路顺每连一手改为 ×1.3。
// 45：新增按打出的对子永久成长的醉双思。
// 46：新增四种跨关保留成长的锦囊。
// 47：调整成长锦囊强度，并让对子方向优先提供大对牌谱。
// 48：新牌局移除断门令，旧牌局保留原效果以便继续结算。
// 49：调整袖里乾坤倍率、牌灵和牌符价格，以及废牌生金的品质与价格。
// 50：移除四张换牌，调整牌灵价格，并增加长顺与刻子牌谱的升级效果。
// 51：增强醉双思、绝处逢生，取消守财猫上限，加入自摸成长锦囊妙手生花。
// 52：新增按实体牌累计底分的钻石符。
// 53：加入每关可免费刷新一次小铺的牌灵焕然一新。
// 54：加入本关封存换出牌种的牌灵封牌匣。
// 55：加入按本关出牌花色计分的锦囊一色到底。
// 56：提高钻石符、吸金符和守岁符的收益。
// 57：调整吸金符、清一色和守财猫的金币奖励。
// 58：新增按局内金币增加得分或收益的增益。
// 59：增加将剩余换牌次数转为金币的牌灵，并强化金币流派。
// 60：聚财牌谱允许用合法牌型换金币并累加本关底分。
// 61：新牌局移除金币流派选择，保留金币增益本身。
// 62：守财猫移入牌灵，每关首次达标时奖励一次金币。
// 63：守财猫改为每持有 4 金币返还 1 金币，聚财牌谱改为每满 10 金币按阶加倍数，独立乘数改为按阶线性增长，主动聚财移入稀有锦囊「聚财有道」。
export const MATCHING_DRAW_LIMIT_RULES = 34;
export const FOUR_CARD_SHOP_RULES = 35;
const LOWER_REROLL_COST_RULES = 36;
export const SINGLE_PROP_PURCHASE_RULES = 37;
export const MELD_GOLD_RULES = 38;
export const SMALL_HU_LEGENDARY_RULES = 39;
export const KIT_REFRESH_RULES = 40;
export const FOUR_TAROT_SHOP_RULES = 41;
export const SEPARATE_LONG_PLANET_RULES = 42;
export const BIG_PAIRS_PLANET_RULES = 43;
export const STRAIGHT_RUN_FACTOR_RULES = 44;
export const DRUNKEN_PAIRS_RULES = 45;
export const GROWTH_KITS_RULES = 46;
export const GROWTH_BALANCE_RULES = 47;
export const CUT_SUIT_REMOVED_RULES = 48;
export const SHOP_REBALANCE_RULES = 49;
export const PLANET_UPGRADE_RULES = 50;
export const REMOVE_EXTRA_DISCARD_TILE_RULES = PLANET_UPGRADE_RULES;
export const SELF_DRAW_GROWTH_RULES = 51;
const DIAMOND_RULES = 52;
const FREE_REROLL_RULES = 53;
const SEAL_DISCARD_RULES = 54;
const SINGLE_SUIT_ROUND_RULES = 55;
const TAROT_REWARDS_RULES = 56;
export const PLAY_REWARDS_RULES = 57;
export const WEALTH_BUILD_RULES = 58;
export const UNUSED_DISCARD_GOLD_RULES = 59;
export const WEALTH_CONVERSION_RULES = 60;
const WEALTH_ROUTE_REMOVED_RULES = 61;
export const HOARDER_ROUND_RULES = 62;
const ECONOMY_BALANCE_RULES = 63;
// 64：加入剧终、同花引、满手符、聚沙，以及空手和主动摸牌锦囊。
const FINAL_CURTAIN_RULES = 64;
// 65：临时朱砂和临时翡翠不再与同类点化重复生效。
const NO_DUPLICATE_ENHANCEMENT_RULES = 65;
// 66：翡翠点化和临时翡翠的倍率降至 ×1.25。
const JADE_BALANCE_RULES = 66;
// 67：竹韵留牌倍率升至 ×1.5，翡翠符降至 4 金币。
const BAMBOO_AND_EMERALD_BALANCE_RULES = 67;
// 68：每关加摸的基础费用递增至 6 金币封顶。
const DRAW_COST_CAP_SIX_RULES = 68;
// 69：每关加摸的基础费用递增至 8 金币封顶。
const DRAW_COST_CAP_EIGHT_RULES = 69;
// 70：同花引在手牌已有同种牌时免除本次加摸费用。
export const MATCHING_TILE_FREE_DRAW_RULES = 70;
// 71：同花引改名为蝶恋花，售价降至 6 金币。
const BUTTERFLY_PROP_PRICE_RULES = 71;
// 72：杠上开花按刻子和杠分别累计倍率，旧牌局仍按次数计。
const BLOOM_GROWTH_RULES = 72;
// 73：剧终的底分奖励改为按打出的牌张数计算。
const FINAL_CURTAIN_PER_TILE_RULES = 73;
// 74：余换生金改名为精打细算，售价升至 8 金币。
const UNUSED_ACTIONS_PROP_PRICE_RULES = 74;
// 75：新增打出三张顺子时保留出牌次数的锦囊。
const FREE_SEQUENCE_RULES = 75;
// 76：顺手而为也适用于四连顺和长顺。
const FREE_LONG_SEQUENCE_RULES = 76;
export const CURRENT_RULES = FREE_LONG_SEQUENCE_RULES;
export function isFreeSequence(meld, { jokers, rulesVersion = CURRENT_RULES } = {}) {
  if (rulesVersion < FREE_SEQUENCE_RULES || !jokers?.includes('freeSequence')) return false;
  return meld?.id === 'sequence'
    || (rulesVersion >= FREE_LONG_SEQUENCE_RULES && (meld?.id === 'fourRun' || meld?.id === 'long'));
}
export const allowsTemporaryEnhancement = (enhance, type, rulesVersion = CURRENT_RULES) =>
  rulesVersion < NO_DUPLICATE_ENHANCEMENT_RULES || enhance !== type;
export const hoarderRoundGoldStepFor = (rulesVersion = CURRENT_RULES) => rulesVersion >= ECONOMY_BALANCE_RULES ? 4 : 2;
export const isSupportedRulesVersion = version => Number.isInteger(version) && version >= 29 && version <= CURRENT_RULES;
export const rerollBaseCostFor = rulesVersion => rulesVersion >= LOWER_REROLL_COST_RULES ? 2 : 3;
export const SHOP_CARD_COUNT = 4;
export const PROP_SHELF_RULES = 33;
export const PROP_SHELF_SIZE = 4;
export const ELITE_TARGET = 5000;
export const SELF_DRAW_MULTIPLIER = 2;
// 试算把本次自摸算进去，次数只在确认出牌时写回。
export function selfDrawMultiplierFor({ jokers, jokerGrowth, rulesVersion = CURRENT_RULES } = {}) {
  if (rulesVersion < SELF_DRAW_GROWTH_RULES || !jokers?.includes('selfDrawBloom')) return SELF_DRAW_MULTIPLIER;
  return SELF_DRAW_MULTIPLIER + (jokerGrowth?.selfDrawBloom ?? 0) + 1;
}
export const BUILD_ROUTES = {
  pairs: { name: '对子', jokers: ['double', 'replay258', 'treasure258', 'holdTerminal', 'bloom', 'shortBurst', 'flexSevenPairs', 'drunkenPairs'],
    planets: ['pair', 'twoPair', 'linkedPair', 'sevenPairs'] },
  runs: { name: '顺子', jokers: ['ginkgo', 'silk', 'tea', 'chainMaster', 'gapRun', 'sleeve', 'straightRun', 'freeSequence'],
    planets: ['sequence', 'fourRun', 'long', 'pingHu'] },
  hu: { name: '留听', jokers: ['lamp', 'wind', 'shiny', 'smallHu', 'wildcard', 'flexSevenPairs', 'selfDrawBloom'],
    planets: ['pingHu', 'sevenPairs', 'daiYaoJiu'] },
  wealth: { name: '金币', jokers: ['wealthChips', 'hoarder'], planets: ['wealthBook'], sinceRules: WEALTH_BUILD_RULES, untilRules: WEALTH_ROUTE_REMOVED_RULES },
};
export function extraDrawCost(roundDraws = 0, props = null, rulesVersion = CURRENT_RULES) {
  const maxIndex = rulesVersion < DRAW_COST_CAP_SIX_RULES ? 3
    : rulesVersion < DRAW_COST_CAP_EIGHT_RULES ? 5 : DRAW_COSTS.length - 1;
  const baseCost = DRAW_COSTS[Math.min(Math.max(0, roundDraws), maxIndex)];
  return Math.max(0, baseCost - propCountFor(props, 'drawDiscount'));
}

const JADE_MULTIPLIER = 1.25;
const BAMBOO_MULTIPLIER = 1.5;
export const ENHANCEMENTS = {
  gold: { id: 'gold', name: '金边牌', tag: '金', chips: 30, bonus: '+30 底分', description: '+30 底分' },
  ruby: { id: 'ruby', name: '朱砂牌', tag: '朱', addMult: 4, bonus: '+4 倍', description: '+4 倍' },
  jade: { id: 'jade', name: '翡翠牌', tag: '翠', multiply: JADE_MULTIPLIER,
    bonus: `×${JADE_MULTIPLIER} 倍`, description: `×${JADE_MULTIPLIER} 倍` },
  bamboo: { id: 'bamboo', name: '竹韵牌', tag: '竹', holdMultiply: BAMBOO_MULTIPLIER,
    bonus: `留牌 ×${BAMBOO_MULTIPLIER} 倍`, description: `留牌 ×${BAMBOO_MULTIPLIER} 倍` },
  diamond: {
    id: 'diamond', name: '钻石牌', tag: '钻', sinceRules: DIAMOND_RULES, chipsPerPlay: 30,
  },
};

// 预览包含当手的成长，只有出牌成功后才会写入次数。
export const diamondChipsPerPlayFor = (rulesVersion = CURRENT_RULES) =>
  rulesVersion < TAROT_REWARDS_RULES ? 10 : ENHANCEMENTS.diamond.chipsPerPlay;
export const diamondChipsFor = (tile, rulesVersion) =>
  ((tile.diamondPlays ?? 0) + (tile.enhance === 'diamond' ? 1 : 0)) * diamondChipsPerPlayFor(rulesVersion);

export const BOSS_MODIFIERS = {
  sealWan: { id: 'sealWan', name: '万字静默', description: '本局万字不计牌面底分（仍可组牌型）' },
  sealTong: { id: 'sealTong', name: '筒子静默', description: '本局筒子不计牌面底分（仍可组牌型）' },
  sealTiao: { id: 'sealTiao', name: '条子静默', description: '本局条子不计牌面底分（仍可组牌型）' },
  missingSuit: { id: 'missingSuit', name: '定缺', description: '开局直接定缺。清掉手里所有缺门牌后才能胡牌' },
  repeatMeld: { id: 'repeatMeld', name: '熟张', description: '连续打出同名牌型时，该手得分打八折' },
};

export const BLINDS = [
  { name: '一局 · 试手清风', target: 300, reward: 5 },
  { name: '二局 · 听雨摸牌', target: 700, reward: 6 },
  { name: '三局 · 定缺', target: 1500, reward: 7, boss: 'missingSuit' },
  { name: '四局 · 兰亭雅集', target: 2600, reward: 8 },
  { name: '五局 · 竹下小歇', target: 4200, reward: 9 },
  { name: '六局 · 熟张', target: 12000, reward: 10, boss: 'repeatMeld' },
  { name: '七局 · 月下牌桌', target: 18000, reward: 10 },
  { name: '终局 · 花开半夏', target: 25000, boss: 'seal' },
];

// 描述只用于卡片和指南，数值统一写成「+N 底分 / +N 倍 / ×N 倍」，由前端高亮。
export function enhancementFor(id, rulesVersion = CURRENT_RULES) {
  const effect = ENHANCEMENTS[id];
  if (id === 'jade' && rulesVersion < JADE_BALANCE_RULES) {
    return { ...effect, multiply: 1.5, bonus: '×1.5 倍', description: '×1.5 倍' };
  }
  if (id === 'bamboo' && rulesVersion < BAMBOO_AND_EMERALD_BALANCE_RULES) {
    return { ...effect, holdMultiply: 1.25, bonus: '留牌 ×1.25 倍', description: '留牌 ×1.25 倍' };
  }
  return effect;
}

export const JOKERS = {
  ginkgo: { id: 'ginkgo', name: '银杏签', rarity: 'common', cost: 4, description: '顺子, 包含顺子：+50 底分，+2 倍' },
  double: { id: 'double', name: '双喜结', rarity: 'common', cost: 4, description: '出牌含对子：+40 底分，+3 倍；每多一对 +1 倍' },
  lamp: { id: 'lamp', name: '河岸灯', rarity: 'common', cost: 4, description: '打出两种花色：+45 底分，+2 倍' },
  terminal: { id: 'terminal', name: '幺九印', rarity: 'common', cost: 5, description: '每张 1/9：+30 底分，+1 倍' },
  hoarder: { id: 'hoarder', name: '守财猫', rarity: 'common', cost: 5, untilRules: HOARDER_ROUND_RULES, description: '每次出牌，按出牌前持有的金币计算，每持有 2 金币奖励 1 金币。' },
  wealthChips: {
    id: 'wealthChips', name: '积玉成山', rarity: 'common', cost: 5, sinceRules: WEALTH_BUILD_RULES,
    description: '出牌前每持有 1 金币，当手 +5 底分，无上限。',
  },
  wealthConvert: {
    id: 'wealthConvert', name: '聚财有道', rarity: 'rare', cost: 7, sinceRules: ECONOMY_BALANCE_RULES,
    description: '可将当前能出的牌型聚财：每张换 1 金币，牌面点数总和 ×2 累加为本关后续每手底分。消耗 1 次换牌机会，换回同样张数的牌。',
  },
  clay: { id: 'clay', name: '青瓦印', rarity: 'rare', cost: 6, description: '刻子/杠/大番胡：×1.5 倍' },
  silk: { id: 'silk', name: '一色绸', rarity: 'rare', cost: 6, description: '选牌同花色：+4 倍，×1.4 倍' },
  singleSuitRound: {
    id: 'singleSuitRound', name: '一色到底', rarity: 'common', cost: 5, sinceRules: SINGLE_SUIT_ROUND_RULES,
    description: '本关从第一手到当手都只打出同一花色时，当手 +20 底分、+3 倍。换牌和摸打弃牌不影响。',
  },
  chainMaster: { id: 'chainMaster', name: '连庄符', rarity: 'rare', cost: 6, description: '连势：×1.6 倍' },
  lastStand: { id: 'lastStand', name: '压轴戏', rarity: 'rare', cost: 6, description: '最后一手：+6 倍，×1.5 倍' },
  fullHand: { id: 'fullHand', name: '满堂红', rarity: 'rare', cost: 6, description: '满 5 张：+50 底分，×1.5 倍' },
  gambler: { id: 'gambler', name: '好运签', rarity: 'rare', cost: 6, description: '每张手气牌：+1 倍，×1.25 倍' },
  shiny: { id: 'shiny', name: '翡翠匠', rarity: 'legendary', cost: 8, description: '每张点化牌：×1.4 倍' },
  grandmaster: { id: 'grandmaster', name: '花开半夏', rarity: 'legendary', cost: 9, description: '所有牌型：+40 底分，×1.8 倍' },
  cutSuit: { id: 'cutSuit', name: '断门令', rarity: 'rare', cost: 6, untilRules: CUT_SUIT_REMOVED_RULES, description: '每移除 6 张：+2 倍' },
  holdTerminal: { id: 'holdTerminal', name: '幺九坐镇', rarity: 'rare', cost: 6, description: '手中每张 1/9：×1.2 倍' },
  replay258: { id: 'replay258', name: '将星印', rarity: 'rare', cost: 7, description: '每张 2/5/8：额外计一次牌面与点化' },
  treasure258: { id: 'treasure258', name: '聚宝将', rarity: 'common', cost: 5, description: '出牌全 2/5/8：×1.8 倍，+2 金币' },
  tea: { id: 'tea', name: '茶馆老客', rarity: 'rare', cost: 6, description: '每次连势：此后出牌永久 +1.5 倍' },
  bloom: { id: 'bloom', name: '杠上开花', rarity: 'rare', cost: 6, description: '每打出一手刻子，后续出牌永久 +0.5 倍。每打出一手四同杠，永久 +1 倍。' },
  scrap: { id: 'scrap', name: '废牌生金', rarity: 'rare', cost: 6, description: '换牌弃对子/幺九：永久 +15 底分' },
  wind: { id: 'wind', name: '红酥手', rarity: 'rare', cost: 6, description: '加摸的牌附带临时朱砂，已有朱砂点化的牌除外。' },
  noDiscards: { id: 'noDiscards', name: '破釜沉舟', rarity: 'rare', cost: 6, description: '换牌用尽：×1.8 倍' },
  // 仅供规则 29、30 的续局和牌谱重放使用。
  wildcard: { id: 'wildcard', name: '听用', rarity: 'legendary', cost: 9, late: true, description: '每关指定听用牌，可替任意牌成牌' },
  smallHu: { id: 'smallHu', name: '五张小胡', rarity: 'legendary', cost: 9, late: true, description: '一面子+一对将按平胡评估' },
  gapRun: { id: 'gapRun', name: '隔山顺', rarity: 'rare', cost: 7, late: true, description: '同门隔一点的三张可组顺子/胡牌面子' },
  shortBurst: { id: 'shortBurst', name: '短兵破阵', rarity: 'rare', cost: 7, description: '非胡牌且 ≤5 张：+6 倍，×2.2 倍' },
  sleeve: { id: 'sleeve', name: '袖里乾坤', rarity: 'legendary', cost: 8, description: '每留 1 张未出牌：×1.2 倍' },
  flexSevenPairs: { id: 'flexSevenPairs', name: '七对降阶', rarity: 'rare', cost: 7, description: '10 张（五对）或 12 张（六对）也可按七对系胡牌' },
  pairKing: { id: 'pairKing', name: '成双锦', rarity: 'legendary', cost: 10, description: '本关连续打出对子类或全由对子组成的胡牌：累加每手牌型底分并加到当手；打出其他牌型或进入下一关后归零' },
  untouched: { id: 'untouched', name: '原手生辉', rarity: 'legendary', cost: 9, description: '本关未摸打、换牌或加摸：出牌 +50 底分，+5 倍' },
  straightRun: { id: 'straightRun', name: '一路顺', rarity: 'legendary', cost: 9, description: '连续打出顺子类（顺子/四连顺/长顺）：每连一手 ×1.3 倍（乘算）；过关保留连势，打出其他牌型后归零' },
  discardMomentum: {
    id: 'discardMomentum', name: '弃牌成势', rarity: 'rare', cost: 6, sinceRules: 32, maxMult: 8,
    description: '本关每弃掉一张手牌，之后每次出牌 +1 倍，最多 +8 倍。过关清零。',
  },
  hiddenEdge: {
    id: 'hiddenEdge', name: '藏锋诀', rarity: 'common', cost: 5, sinceRules: 32, untilRules: KIT_REFRESH_RULES,
    description: '每有一种牌同时出现在出牌和留牌中，当手 +30 底分，最多 +90 底分。同种牌只计一次。',
  },
  jadeHand: { id: 'jadeHand', name: '玄玉手', rarity: 'legendary', cost: 9, sinceRules: KIT_REFRESH_RULES,
    description: '加摸的牌附带临时翡翠，已有翡翠点化的牌除外。' },
  heldPair: {
    id: 'heldPair', name: '怀璧诀', rarity: 'rare', cost: 6, sinceRules: 33,
    description: '出牌后若仍留有至少一对同牌，当手 +2 倍。留多对也只加一次。',
  },
  threeSuitDiscard: {
    id: 'threeSuitDiscard', name: '三花聚顶', rarity: 'rare', cost: 6, sinceRules: 32,
    description: '同一次换牌弃掉的牌同时含万、筒、条时，下一手 +4 倍。重复触发不叠加，过关清零。',
  },
  drunkenPairs: {
    id: 'drunkenPairs', name: '醉双思', rarity: 'legendary', cost: 9, sinceRules: DRUNKEN_PAIRS_RULES,
    description: '每打出一对，此后出牌永久 +15 底分，四张相同算两对',
  },
  blankVerse: {
    id: 'blankVerse', name: '留白成诗', rarity: 'legendary', cost: 7, sinceRules: GROWTH_KITS_RULES,
    description: '出牌后每留 3 张手牌，此后出牌永久 +3 底分',
  },
  jadeCraft: {
    id: 'jadeCraft', name: '玉成于琢', rarity: 'legendary', cost: 9, sinceRules: GROWTH_KITS_RULES,
    description: '每打出 1 张点化牌，此后出牌永久 +10 底分；临时点化也算',
  },
  earlyFinish: {
    id: 'earlyFinish', name: '见好就收', rarity: 'rare', cost: 7, sinceRules: GROWTH_KITS_RULES,
    description: '过关时每剩 1 次出牌机会，从下一关起永久 +0.5 倍',
  },
  lastResort: {
    id: 'lastResort', name: '绝处逢生', rarity: 'legendary', cost: 9, sinceRules: GROWTH_KITS_RULES,
    description: '用本关最后一次出牌机会过关，此后出牌永久 ×1.6 倍，每次触发乘算',
  },
  selfDrawBloom: {
    id: 'selfDrawBloom', name: '妙手生花', rarity: 'legendary', cost: 9, sinceRules: SELF_DRAW_GROWTH_RULES,
    description: '每次自摸，先将自摸倍率 +1 再计分。首次 ×3，跨关累计。',
  },
  emptyHand: {
    id: 'emptyHand', name: '空手回响', rarity: 'rare', cost: 6, sinceRules: FINAL_CURTAIN_RULES,
    description: '打空手牌，且因剧终或牌墙摸空而不会补牌时，当手 ×5 倍。',
  },
  freeSequence: {
    id: 'freeSequence', name: '顺手而为', rarity: 'legendary', cost: 9, sinceRules: FREE_SEQUENCE_RULES,
    description: '打出顺子、四连顺或长顺时，不消耗出牌次数。',
  },
  drawStreak: {
    id: 'drawStreak', name: '摸牌成势', rarity: 'rare', cost: 7, sinceRules: FINAL_CURTAIN_RULES,
    description: '本关每主动摸 1 次牌，当手 ×1.2 倍，乘算叠加。摸打和加摸各算一次，过关清零。',
  },
};

export const growthChipsPerTrigger = (id, rulesVersion = CURRENT_RULES) => {
  if (id === 'drunkenPairs') return rulesVersion >= SELF_DRAW_GROWTH_RULES ? 15 : rulesVersion >= GROWTH_BALANCE_RULES ? 8 : 5;
  if (id === 'jadeCraft') return rulesVersion >= GROWTH_BALANCE_RULES ? 10 : 3;
  return 3;
};

export const bloomGrowthForMeld = (meldId, rulesVersion = CURRENT_RULES) =>
  rulesVersion < BLOOM_GROWTH_RULES ? 1 : meldId === 'quad' ? 1 : 0.5;
export const bloomMultiplier = (growth = 0, rulesVersion = CURRENT_RULES) =>
  1 + (rulesVersion < BLOOM_GROWTH_RULES ? growth * 0.25 : growth);

export const straightRunFactor = (rulesVersion = CURRENT_RULES) => rulesVersion >= STRAIGHT_RUN_FACTOR_RULES ? 1.3 : 1.2;
export const lastResortFactor = (rulesVersion = CURRENT_RULES) => rulesVersion >= SELF_DRAW_GROWTH_RULES ? 1.6 : 1.2;

export function jokerFor(id, rulesVersion = CURRENT_RULES) {
  const joker = JOKERS[id];
  if (id === 'freeSequence' && rulesVersion < FREE_LONG_SEQUENCE_RULES) {
    return { ...joker, description: '打出三张顺子时保留本次出牌机会。' };
  }
  if (id === 'bloom' && rulesVersion < BLOOM_GROWTH_RULES) {
    return { ...joker, description: '每次刻子/杠：此后倍率永久 +0.25 倍' };
  }
  if (id === 'scrap' && rulesVersion < SHOP_REBALANCE_RULES) {
    return { ...joker, rarity: 'common', cost: 5 };
  }
  if (id === 'sleeve' && rulesVersion < SHOP_REBALANCE_RULES) {
    return { ...joker, description: joker.description.replace('×1.2', '×1.18') };
  }
  if (rulesVersion < GROWTH_BALANCE_RULES && id === 'blankVerse') return { ...joker, rarity: 'rare' };
  if (rulesVersion < SELF_DRAW_GROWTH_RULES && id === 'drunkenPairs') {
    return { ...joker, description: joker.description.replace('+15', '+' + growthChipsPerTrigger(id, rulesVersion)) };
  }
  if (rulesVersion < SELF_DRAW_GROWTH_RULES && id === 'lastResort') {
    return { ...joker, description: joker.description.replace('×1.6', '×' + lastResortFactor(rulesVersion)) };
  }
  if (rulesVersion < PLAY_REWARDS_RULES && id === 'hoarder') {
    const cap = rulesVersion < SELF_DRAW_GROWTH_RULES ? '（封顶 +90 底分）' : '';
    return { ...joker, description: `每留 2 金币：+6 底分${cap}` };
  }
  if (rulesVersion < GROWTH_BALANCE_RULES && id === 'jadeCraft') {
    return { ...joker, description: joker.description.replace('+10', '+3') };
  }
  if (id === 'smallHu' && rulesVersion < SMALL_HU_LEGENDARY_RULES) {
    return { ...joker, rarity: 'rare', cost: 7 };
  }
  if (id === 'double' && rulesVersion < KIT_REFRESH_RULES) {
    return { ...joker, description: '对子系：+40 底分，+3 倍；8 张以上含两种对子：+40 底分，+4 倍' };
  }
  if (id === 'straightRun' && rulesVersion < STRAIGHT_RUN_FACTOR_RULES) {
    return { ...joker, description: joker.description.replace('×1.3', '×1.2') };
  }
  if (id === 'wind' && rulesVersion < KIT_REFRESH_RULES) {
    return { ...joker, name: '借东风', description: '加摸附带临时朱砂；最后一手过关返还加摸费' };
  }
  if (rulesVersion < NO_DUPLICATE_ENHANCEMENT_RULES) {
    if (id === 'wind') return { ...joker, description: '加摸附带临时朱砂' };
    if (id === 'jadeHand') return { ...joker, description: '加摸的牌附带临时翡翠效果，可与原有点化叠加' };
  }
  return joker;
}

export const jokerRoom = jokers => (jokers?.length ?? 0) < MAX_KITS;

export const TAROTS = {
  gild: { id: 'gild', name: '点金符', cost: 3, enhance: 'gold', description: '+30 底分' },
  crimson: { id: 'crimson', name: '朱砂符', cost: 4, enhance: 'ruby', description: '+4 倍' },
  emerald: { id: 'emerald', name: '翡翠符', cost: 4, enhance: 'jade', description: ENHANCEMENTS.jade.description },
  fortune: { id: 'fortune', name: '招财符', cost: 3, grantGold: 6, description: '+6 金币 · 净赚 +3 金币' },
  copy: { id: 'copy', name: '复制符', cost: 5, trigger: 'copy', untilRules: KIT_REFRESH_RULES, description: '打出锁定牌种时复制 1 张手牌 · 手牌不超过 14 张' },
  siphon: { id: 'siphon', name: '吸金符', cost: 5, trigger: 'gold', gold: 2 },
  bamboo: { id: 'bamboo', name: '竹韵符', cost: 4, edit: 'enhance', enhance: 'bamboo', description: ENHANCEMENTS.bamboo.description },
  diamond: {
    id: 'diamond', name: '钻石符', cost: 6, enhance: 'diamond', sinceRules: DIAMOND_RULES,
  },
  quicksand: {
    id: 'quicksand', name: '流沙符', cost: 3, trigger: 'quicksand', sinceRules: 32, chipFactor: 5,
    description: '换掉该牌, 之后每次出牌底分 ×5, 当前关生效',
  },
  dustSeal: {
    id: 'dustSeal', name: '落尘符', cost: 4, trigger: 'dustSeal', sinceRules: 32, untilRules: KIT_REFRESH_RULES, chips: 20, maxChips: 60,
    description: '每手结算时，每留一张锁定牌，当手 +20 底分，最多 +60 底分。',
  },
  yearKeeper: {
    id: 'yearKeeper', name: '守岁符', cost: 4, trigger: 'yearKeeper', sinceRules: 32, gold: 4,
  },
  fullRefill: {
    id: 'fullRefill', name: '满手符', cost: 3, trigger: 'fullRefill', sinceRules: FINAL_CURTAIN_RULES,
    description: '打出锁定牌种时，从牌墙补到 14 张手牌。持有剧终时也会补牌。',
  },
};

export function tarotGoldFor(id, rulesVersion = CURRENT_RULES) {
  if (id === 'siphon' && rulesVersion === TAROT_REWARDS_RULES) return 3;
  if (rulesVersion < TAROT_REWARDS_RULES) {
    if (id === 'siphon') return 2;
    if (id === 'yearKeeper') return 3;
  }
  return TAROTS[id]?.gold ?? 0;
}

export function tarotDescriptionFor(tarot, rulesVersion = CURRENT_RULES) {
  if (tarot.id === 'emerald' || tarot.id === 'bamboo') {
    return enhancementFor(tarot.enhance, rulesVersion).description;
  }
  if (tarot.id === 'diamond') {
    return `每打出一次，这张牌的底分永久 +${diamondChipsPerPlayFor(rulesVersion)}，当手生效。每张牌单独累计。`;
  }
  if (tarot.id === 'siphon') {
    const gold = tarotGoldFor(tarot.id, rulesVersion);
    return rulesVersion >= PLAY_REWARDS_RULES ? `每打出 1 张锁定牌，+${gold} 金币，同一手可叠加。`
      : `打出锁定牌种时 +${gold} 金币，每手仅触发一次。`;
  }
  if (tarot.id === 'yearKeeper') return `过关时，手牌中保留该牌，+${tarotGoldFor(tarot.id, rulesVersion)} 金币。`;
  return tarot.description;
}

const PRE_REBALANCE_TAROT_PRICES = { siphon: 6, bamboo: 5 };
export function tarotCostFor(tarot, rulesVersion = CURRENT_RULES) {
  if (tarot.id === 'emerald' && rulesVersion < BAMBOO_AND_EMERALD_BALANCE_RULES) return 5;
  return (rulesVersion < SHOP_REBALANCE_RULES ? PRE_REBALANCE_TAROT_PRICES[tarot.id] : undefined) ?? tarot.cost;
}

export const PLANET_COST = 3;

// 牌灵购买后在本局常驻，不占锦囊栏。
export const PROPS = {
  extraDiscard: {
    id: 'extraDiscard', name: '多换一手', cost: 8, kind: 'discard', cap: 3,
    description: '多一次换牌机会',
  },
  extraHand: {
    id: 'extraHand', name: '多抓一张', cost: 16, kind: 'hand', cap: 2,
    description: '初始手牌数量变成12张',
  },
  extraDiscardTile: {
    id: 'extraDiscardTile', name: '多换益善', cost: 16, kind: 'discard', cap: 1,
    untilRules: REMOVE_EXTRA_DISCARD_TILE_RULES,
    description: '普通换牌每次最多可换 4 张',
  },
  discardBoost: {
    id: 'discardBoost', name: '不过如此', cost: 8, kind: 'discard', cap: 1, sinceRules: 32, untilRules: KIT_REFRESH_RULES,
    description: '每关第一次选牌超过普通换牌上限时，可换掉所有所选手牌，消耗 1 次换牌机会。',
  },
  discardRebate: {
    id: 'discardRebate', name: '弃牌回礼', cost: 8, kind: 'discard', cap: 1, sinceRules: 32,
    description: '每关第一次换掉 3 张以上手牌，返还 3 金币。',
  },
  carryDiscards: {
    id: 'carryDiscards', name: '长明匣', cost: 10, kind: 'discard', cap: 1, sinceRules: 33,
    description: '过关时，将本关没用完的换牌次数带到下一关',
  },
  clearSuit: {
    id: 'clearSuit', name: '清一门', cost: 24, kind: 'wall', cap: 1,
    description: '移除一门花色',
  },
  drawDiscount: {
    id: 'drawDiscount', name: '摸牌减费', cost: 10, kind: 'draw', cap: 1,
    description: '每次加摸少花 1 金币',
  },
  pickThree: {
    id: 'pickThree', name: '三选一', cost: 20, kind: 'draw', cap: 1,
    description: '加摸时翻开牌墙顶 3 张牌选 1 张收入手牌，其余放回牌底',
  },
  matchingDraw: {
    id: 'matchingDraw', name: '相思引', cost: 8, kind: 'draw', cap: 1, sinceRules: 33,
    description: '摸牌时，多获得 1 张相同的牌',
  },
  freeReroll: {
    id: 'freeReroll', name: '焕然一新', cost: 6, kind: 'shop', cap: 1, sinceRules: FREE_REROLL_RULES,
    description: '买下当关起，每关可免费刷新小铺 1 次。次数不累积，免费刷新不涨价。',
  },
  sealDiscard: {
    id: 'sealDiscard', name: '封牌匣', cost: 6, kind: 'discard', cap: 1, sinceRules: SEAL_DISCARD_RULES,
    description: '换牌或摸打时丢弃的牌，其同种牌本关不再摸到。满手加摸时丢弃的牌也算，下关恢复。',
  },
  wealthPlay: {
    id: 'wealthPlay', name: '八方来财', cost: 8, kind: 'gold', cap: 1, sinceRules: WEALTH_BUILD_RULES,
    description: '每次出牌额外获得 2 金币。',
  },
  fewerDiscardsGold: {
    id: 'fewerDiscardsGold', name: '惜换生财', cost: 6, kind: 'discard', cap: 1, sinceRules: WEALTH_BUILD_RULES,
    description: '从下一关起，每关少 1 次换牌机会，过关额外获得 7 金币。',
  },
  unusedDiscardsGold: {
    id: 'unusedDiscardsGold', name: '精打细算', cost: 8, kind: 'gold', cap: 1, sinceRules: UNUSED_DISCARD_GOLD_RULES,
    description: '每次过关时，将剩余换牌次数与未出牌次数合并兑换金币，每次 +5。',
  },
  hoarder: {
    id: 'hoarder', name: '守财猫', cost: 6, kind: 'gold', cap: 1, sinceRules: HOARDER_ROUND_RULES,
    description: hoarderRoundDescription(),
  },
  finalCurtain: {
    id: 'finalCurtain', name: '剧终', cost: 8, kind: 'play', cap: 1, sinceRules: FINAL_CURTAIN_RULES,
    description: `出牌后不自动补牌，${TAROTS.fullRefill.name}触发时除外。每打出 1 张牌，当手 +20 底分、+1 倍。`,
  },
  suitDraw: {
    id: 'suitDraw', name: '蝶恋花', cost: 6, kind: 'draw', cap: 1, sinceRules: FINAL_CURTAIN_RULES,
    description: '手牌中已有同花色、同点数的牌时，本次加摸免费。三选一按收下的牌判断。',
  },
  gatherSand: {
    id: 'gatherSand', name: '聚沙', cost: 10, kind: 'play', cap: 1, sinceRules: FINAL_CURTAIN_RULES,
    description: '用完本关最后一次出牌机会后，从本关弃牌中自动打出得分最高的一手，并计入过关结算。',
  },
};
const SINGLE_PROP_PRICES = { clearSuit: 16, extraDiscardTile: 12, pickThree: 16 };
const NEW_PROP_PRICES = { carryDiscards: 8, pickThree: 12, discardRebate: 6 };
const REBALANCED_PROP_PRICES = { extraHand: 12, extraDiscardTile: 8, pickThree: 10 };
const PLANET_REBALANCED_PROP_PRICES = { clearSuit: 12, drawDiscount: 8 };
export const propCostFor = (prop, rulesVersion = CURRENT_RULES) =>
  (prop.id === 'suitDraw' && rulesVersion < BUTTERFLY_PROP_PRICE_RULES ? 8 : undefined)
  ?? (prop.id === 'unusedDiscardsGold' && rulesVersion < UNUSED_ACTIONS_PROP_PRICE_RULES ? 6 : undefined)
  ?? (rulesVersion >= PLANET_UPGRADE_RULES ? PLANET_REBALANCED_PROP_PRICES[prop.id] : undefined)
  ?? (rulesVersion >= SHOP_REBALANCE_RULES ? REBALANCED_PROP_PRICES[prop.id] : undefined)
  ?? (rulesVersion >= FOUR_TAROT_SHOP_RULES ? NEW_PROP_PRICES[prop.id] : undefined)
  ?? (rulesVersion >= SINGLE_PROP_PURCHASE_RULES ? SINGLE_PROP_PRICES[prop.id] : undefined) ?? prop.cost;
export const propCapFor = (prop, rulesVersion = CURRENT_RULES) => rulesVersion >= SINGLE_PROP_PURCHASE_RULES ? 1 : prop.cap;
export const propCountFor = (props, id) => Math.max(0, Math.min(PROPS[id]?.cap ?? 0, props?.[id] ?? 0));
export const itemAvailableInRules = (item, rulesVersion = CURRENT_RULES) => Boolean(item)
  && rulesVersion >= (item.sinceRules ?? 0) && rulesVersion < (item.untilRules ?? Infinity);
export const discardTileLimitFor = (props, discardBoostUsed = true) =>
  !discardBoostUsed && propCountFor(props, 'discardBoost') ? HAND_LIMIT
    : TILES_PER_DISCARD + propCountFor(props, 'extraDiscardTile');
function hoarderRoundDescription(rulesVersion) {
  return `每关首次达标时，每持有 ${hoarderRoundGoldStepFor(rulesVersion)} 金币返还 1 金币。按达标这一手出牌后、发放过关奖励前的金币计算。`;
}

export function propDescription(prop, rulesVersion = CURRENT_RULES) {
  if (prop.id === 'hoarder') return hoarderRoundDescription(rulesVersion);
  if (prop.id === 'finalCurtain' && rulesVersion < FINAL_CURTAIN_PER_TILE_RULES) {
    return `出牌后不自动补牌，${TAROTS.fullRefill.name}触发时除外。每手 +20 底分，每打出 1 张牌另 +1 倍。`;
  }
  if (prop.id === 'suitDraw' && rulesVersion < MATCHING_TILE_FREE_DRAW_RULES) {
    return '加摸的牌与当前所有手牌同花色，或手牌为空时，加摸费固定为 1 金币。原价为 0 时仍免费，三选一按收下的牌计费。';
  }
  if (prop.id === 'discardRebate' && rulesVersion < KIT_REFRESH_RULES) {
    return '每关第一次一次性弃掉至少 3 张手牌，返还 2 金币。';
  }
  if (rulesVersion >= SINGLE_PROP_PURCHASE_RULES) {
    if (prop.id === 'extraDiscard') return '买下当关立刻多一次换牌机会，之后每关沿用。';
    if (prop.id === 'extraHand') return '从下一关起，每关起手与补牌多 1 张（手牌上限仍是 14 张）。';
  }
  if (prop.id === 'matchingDraw' && rulesVersion < MATCHING_DRAW_LIMIT_RULES) {
    return '每次摸打或加摸时，牌墙里与首张摸牌相同的牌会一起摸到，最多暂持 15 张。三选一以选中的牌为准。';
  }
  return prop.description;
}

export const propEffectText = (id, count = 1, rulesVersion = CURRENT_RULES) => {
  if (id === 'extraDiscard') return `当前每关可换牌 ${DISCARDS_PER_ROUND + count} 次`;
  if (id === 'extraHand') return `本局起手与补牌 ${STARTING_HAND + count} 张`;
  if (id === 'extraDiscardTile') return `本局单次普通换牌上限为 ${discardTileLimitFor({ [id]: count })} 张`;
  if (id === 'discardBoost') return '每关可进行一次超出普通上限的换牌';
  if (id === 'discardRebate') return `每关首次一次性弃掉至少 3 张手牌返还 ${rulesVersion >= KIT_REFRESH_RULES ? 3 : 2} 金币`;
  if (id === 'carryDiscards') return '从下一关起，可将本关没用完的新换牌次数带到后一关';
  if (id === 'drawDiscount') return '本局每次加摸减少 1 金币（最低 0 金币）';
  if (id === 'pickThree') return '本局每次加摸改为从牌墙顶 3 张中任选 1 张';
  if (id === 'freeReroll') return '本关可立即免费刷新 1 次';
  if (id === 'sealDiscard') return '下关起生效，每关结束时解封';
  if (id === 'matchingDraw') return rulesVersion < MATCHING_DRAW_LIMIT_RULES
    ? '摸打或加摸时，牌墙里的同种牌会随首张牌一起摸进'
    : '摸打或加摸时，最多额外摸 1 张同种牌';
  return '';
};

// 同分时，按此表靠后的牌型结算。
export const MELDS = [
  { id: 'pair', name: '对子', family: '对子', base: 15, multiplier: 1, levelChips: 15, levelMult: 1, description: '两张完全相同' },
  { id: 'sequence', name: '顺子', family: '连张', base: 25, multiplier: 2, levelChips: 20, levelMult: 1, description: '同花色连续三张' },
  { id: 'twoPair', name: '两对', family: '对子', base: 30, multiplier: 2, levelChips: 20, levelMult: 1, description: '两组不同的对子' },
  { id: 'triple', name: '刻子', family: '同牌', base: 45, multiplier: 3, levelChips: 25, levelMult: 2, description: '三张完全相同' },
  { id: 'fourRun', name: '四连顺', family: '连张', base: 40, multiplier: 3, levelChips: 25, levelMult: 2, description: '同花色连续四张' },
  { id: 'linkedPair', name: '连对', family: '对子', base: 50, multiplier: 4, levelChips: 30, levelMult: 2, description: '同花色相邻两对' },
  { id: 'house', name: '三带二', family: '复合', base: 55, multiplier: 4, levelChips: 30, levelMult: 2, description: '刻子加一个不同的对子' },
  { id: 'quad', name: '四同杠', family: '同牌', base: 90, multiplier: 6, levelChips: 35, levelMult: 3, description: '四张完全相同' },
  { id: 'long', name: '长顺', family: '连张', base: 60, multiplier: 4, levelChips: 35, levelMult: 3, description: '同花色连续五张' },
  { id: 'pureHouse', name: '清一色三带二', family: '复合', base: 75, multiplier: 6, levelChips: 40, levelMult: 3, description: '刻子和对子同花色' },
  { id: 'pingHu', name: '平胡', family: '川麻胡牌', base: 60, multiplier: 5, levelChips: 25, levelMult: 2, description: '8/11/14 张标准面子+将胡牌' },
  { id: 'duiDuiHu', name: '对对胡', family: '川麻胡牌', base: 105, multiplier: 8, levelChips: 30, levelMult: 2, description: '8/11/14 张全刻子+将牌' },
  { id: 'sevenPairs', name: '七对', family: '川麻胡牌', base: 110, multiplier: 8, levelChips: 40, levelMult: 3, description: '14 张七组对子' },
  { id: 'qingYiSe', name: '清一色', family: '川麻胡牌', base: 90, multiplier: 6, levelChips: 35, levelMult: 3, description: '8/11/14 张同花色胡牌' },
  { id: 'daiYaoJiu', name: '带幺九', family: '川麻胡牌', base: 95, multiplier: 7, levelChips: 40, levelMult: 3, description: '8/11/14 张每组面子与将皆含 1 或 9' },
  { id: 'jiangDui', name: '将对', family: '川麻胡牌', base: 130, multiplier: 10, levelChips: 45, levelMult: 3, description: '8/11/14 张全为 2/5/8 的对对胡' },
  { id: 'qingDui', name: '清对', family: '川麻胡牌', base: 120, multiplier: 9, levelChips: 45, levelMult: 4, description: '8/11/14 张清一色对对胡' },
  { id: 'longQiDui', name: '龙七对', family: '川麻胡牌', base: 145, multiplier: 10, levelChips: 50, levelMult: 4, description: '14 张七对且含四张同牌（带根）' },
  { id: 'qingQiDui', name: '清七对', family: '川麻胡牌', base: 155, multiplier: 11, levelChips: 55, levelMult: 4, description: '14 张同花色七对' },
  { id: 'qingYaoJiu', name: '清幺九', family: '川麻胡牌', base: 145, multiplier: 11, levelChips: 55, levelMult: 4, description: '8/11/14 张全由 1 或 9 组成胡牌' },
  { id: 'jiangQiDui', name: '将七对', family: '川麻胡牌', base: 175, multiplier: 12, levelChips: 60, levelMult: 4, description: '14 张全为 2/5/8 的七对' },
  { id: 'qingLongQiDui', name: '清龙七对', family: '川麻胡牌', base: 190, multiplier: 14, levelChips: 70, levelMult: 5, description: '14 张同花色龙七对' },
  { id: 'threePair', name: '三对', family: '对子', base: 60, multiplier: 4, levelChips: 30, levelMult: 2, description: '三组不同的对子' },
  { id: 'fourPair', name: '四对', family: '对子', base: 90, multiplier: 6, levelChips: 40, levelMult: 3, description: '四组不同的对子' },
  { id: 'fivePairsHu', name: '小对对胡', family: '川麻胡牌', base: 80, multiplier: 6, levelChips: 40, levelMult: 3, description: '10 张五对，四张相同算两对' },
  { id: 'sixPairsHu', name: '小对对胡', family: '川麻胡牌', base: 80, multiplier: 6, levelChips: 40, levelMult: 3, description: '12 张六对，四张相同算两对' },
];

export const MELD_BY_ID = Object.fromEntries(MELDS.map(meld => [meld.id, meld]));
export function meldGoldFor(id, rulesVersion = CURRENT_RULES, level = 1) {
  if (id === 'qingYiSe' && rulesVersion >= PLAY_REWARDS_RULES) return 3;
  if (rulesVersion < 31) return 0;
  if (id === 'quad') return 5;
  if (rulesVersion < MELD_GOLD_RULES) return id === 'fourPair' ? 2 : 0;
  const reward = ({ long: 2, threePair: 2, fourPair: 4 })[id] ?? 0;
  return id === 'long' && rulesVersion >= PLANET_UPGRADE_RULES ? reward + Math.max(0, level - 1) : reward;
}
export const HU_PLANETS = {
  smallHuBook: { id: 'smallHuBook', name: '小胡', family: '川麻胡牌' },
  bigHuBook: { id: 'bigHuBook', name: '大胡', family: '川麻胡牌' },
  superHuBook: { id: 'superHuBook', name: '超级胡', family: '川麻胡牌' },
  bigPairsBook: { id: 'bigPairsBook', name: '大对', family: '川麻胡牌', sinceRules: BIG_PAIRS_PLANET_RULES },
};
export const WEALTH_BOOK = {
  id: 'wealthBook', name: '聚财', sinceRules: WEALTH_BUILD_RULES,
  goldPerLevel: 2, goldPerMultiplier: 10, multPerStep: 0.5, factorPerLevel: 0.2,
};
export function hasWealthConversion(game) {
  if (itemAvailableInRules(JOKERS.wealthConvert, game.rulesVersion)) return game.jokers?.includes('wealthConvert') ?? false;
  return game.rulesVersion >= WEALTH_CONVERSION_RULES && game.levels?.[WEALTH_BOOK.id] > 0;
}

export function wealthBookEffects(level, gold = 0, rulesVersion = CURRENT_RULES) {
  if (!level) return { roundGold: 0, mult: 0, factor: 1 };
  const balanced = rulesVersion >= ECONOMY_BALANCE_RULES;
  return {
    roundGold: level * WEALTH_BOOK.goldPerLevel,
    mult: Math.floor(gold / WEALTH_BOOK.goldPerMultiplier) * WEALTH_BOOK.multPerStep * level,
    factor: balanced ? 1 + WEALTH_BOOK.factorPerLevel * level : 1.2 ** level,
  };
}
export function wealthBookDescription(rulesVersion = CURRENT_RULES) {
  const { goldPerLevel, goldPerMultiplier, factorPerLevel } = WEALTH_BOOK;
  const { mult, factor } = wealthBookEffects(1, goldPerMultiplier, rulesVersion);
  const multiplier = rulesVersion >= ECONOMY_BALANCE_RULES
    ? `得分再 ×（1 + ${factorPerLevel} × 阶数）`
    : `每阶得分再 ×${factor}`;
  return `每升一阶，过关奖励再 +${goldPerLevel} 金币。出牌前余额每满 ${goldPerMultiplier} 金币，加 ${mult} × 阶数倍。${multiplier}。`;
}

const SEVEN_PAIR_TYPES = new Set(['sevenPairs', 'longQiDui', 'qingQiDui', 'jiangQiDui', 'qingLongQiDui', 'fivePairsHu', 'sixPairsHu']);
export function isPairPlay(meld, tiles) {
  if (meld.family === '对子') return true;
  if (meld.family !== '川麻胡牌' || ![8, 10, 12, 14].includes(tiles.length)) return false;
  const counts = new Map();
  for (const tile of tiles) counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
  return [...counts.values()].every(count => count % 2 === 0);
}
const DOUBLE_ROOT_TYPES = new Set(['longQiDui', 'qingLongQiDui']);
const TRIPLE_HU_TYPES = new Set(['duiDuiHu', 'qingDui', 'jiangDui']);
const COMMON_HU_TYPES = new Set(['pingHu', 'duiDuiHu', 'qingYiSe']);
export function planetIdFor(id, rulesVersion = CURRENT_RULES, tileCount) {
  if (rulesVersion >= BIG_PAIRS_PLANET_RULES && SEVEN_PAIR_TYPES.has(id)) return 'bigPairsBook';
  if (rulesVersion >= KIT_REFRESH_RULES && rulesVersion < SEPARATE_LONG_PLANET_RULES && id === 'long') return 'sequence';
  if (rulesVersion >= 31 && ['twoPair', 'threePair', 'fourPair'].includes(id)) return 'pair';
  if (rulesVersion >= 31 && MELD_BY_ID[id]?.family === '川麻胡牌') {
    if (id === 'fivePairsHu') return 'smallHuBook';
    if (id === 'sixPairsHu') return 'bigHuBook';
    if (tileCount === 14 || SEVEN_PAIR_TYPES.has(id)) return 'superHuBook';
    return tileCount === 11 ? 'bigHuBook' : 'smallHuBook';
  }
  if (MELD_BY_ID[id]?.family !== '川麻胡牌') return id;
  if (SEVEN_PAIR_TYPES.has(id)) return 'sevenPairs';
  return COMMON_HU_TYPES.has(id) ? 'pingHu' : 'daiYaoJiu';
}
export function planetName(id) {
  return HU_PLANETS[id]?.name ?? (id === WEALTH_BOOK.id ? WEALTH_BOOK.name : undefined)
    ?? ({ pingHu: '平胡系', sevenPairs: '七对系', daiYaoJiu: '大番胡系' })[id] ?? MELD_BY_ID[id].name;
}

export const tileSuit = kind => Math.floor(kind / 9);
export const tileRank = kind => kind % 9 + 1;
export const tileName = kind => `${tileRank(kind)}${SUITS[tileSuit(kind)]}`;
export const tileKind = id => Math.floor(id / 4);
export const isSingleSuit = tiles => tiles.length > 0 && tiles.every(tile => tileSuit(tile.kind) === tileSuit(tiles[0].kind));

export function playRefillTarget({ props, tarotTriggers }, tiles) {
  const refillKinds = tarotTriggers?.fullRefill;
  if (refillKinds?.length && tiles.some(tile => refillKinds.includes(tile.kind))) return HAND_LIMIT;
  return propCountFor(props, 'finalCurtain') > 0 ? 0 : null;
}

export function meldStats(id, levels = {}, tileCount, rulesVersion = CURRENT_RULES) {
  const meld = MELD_BY_ID[id];
  const level = Math.max(1, levels[planetIdFor(id, rulesVersion, tileCount)] ?? 1);
  const [base, multiplier] = id === 'pingHu' && tileCount === 5 ? [50, 4] : [meld.base, meld.multiplier];
  return {
    level,
    chips: base + (level - 1) * meld.levelChips,
    mult: multiplier + (level - 1) * meld.levelMult,
  };
}

export const planetFactorFor = (id, level = 1, rulesVersion = CURRENT_RULES) =>
  id === 'triple' && rulesVersion >= PLANET_UPGRADE_RULES ? 1.5 ** Math.max(0, level - 1) : 1;

function isSealedByBoss(kind, boss) {
  const suit = tileSuit(kind);
  return (boss === 'sealWan' && suit === 0) || (boss === 'sealTong' && suit === 1) || (boss === 'sealTiao' && suit === 2);
}

function tileBaseChips(kind, boss) {
  return isSealedByBoss(kind, boss) ? 0 : tileRank(kind) * 2;
}

export const quicksandChipsFor = (kind, boss) => tileBaseChips(kind, boss) * TAROTS.quicksand.chipFactor;

function canPartitionMelds(counts, { onlyTriples = false, requireTerminal = false, gapRun = false, minRuns = 0 } = {}) {
  const first = counts.findIndex(count => count > 0);
  if (first === -1) return minRuns === 0;
  const rank = tileRank(first);
  const isTerm = rank === 1 || rank === 9;
  if (counts[first] >= 3 && (!requireTerminal || isTerm)) {
    counts[first] -= 3;
    const ok = canPartitionMelds(counts, { onlyTriples, requireTerminal, gapRun, minRuns });
    counts[first] += 3;
    if (ok) return true;
  }
  if (!onlyTriples) {
    for (let step = 1; step <= (gapRun ? 2 : 1); step += 1) {
      const end = rank + step * 2;
      if (end > 9 || !counts[first + step] || !counts[first + step * 2]
        || (requireTerminal && rank !== 1 && end !== 9)) continue;
      counts[first] -= 1;
      counts[first + step] -= 1;
      counts[first + step * 2] -= 1;
      const ok = canPartitionMelds(counts, { requireTerminal, gapRun, minRuns: Math.max(0, minRuns - 1) });
      counts[first] += 1;
      counts[first + step] += 1;
      counts[first + step * 2] += 1;
      if (ok) return true;
    }
  }
  return false;
}

function analyzeSichuanHu(kinds, { smallHu, gapRun, checkTwoRuns, flexSevenPairs }) {
  const len = kinds.length;
  const allowSeven = flexSevenPairs && (len === 10 || len === 12);
  if (len !== 8 && len !== 11 && len !== 14 && !(len === 5 && smallHu) && !allowSeven) return null;
  const counts = Array(27).fill(0);
  for (const kind of kinds) counts[kind] += 1;
  const suits = new Set(kinds.map(tileSuit)).size;
  const all258 = kinds.every(kind => {
    const r = tileRank(kind);
    return r === 2 || r === 5 || r === 8;
  });
  const all19 = kinds.every(kind => {
    const r = tileRank(kind);
    return r === 1 || r === 9;
  });
  const roots = counts.filter(c => c >= 4).length;
  const sevenPairs = (len === 14 || allowSeven) && counts.every(c => c % 2 === 0);

  let standard = false;
  let allTriples = false;
  let allTerminalMelds = false;
  let twoRuns = false;
  for (let pair = 0; pair < 27; pair += 1) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    if (canPartitionMelds(counts, { gapRun })) {
      standard = true;
      if (checkTwoRuns && !twoRuns) twoRuns = canPartitionMelds(counts, { gapRun, minRuns: 2 });
      if (canPartitionMelds(counts, { onlyTriples: true })) allTriples = true;
      const r = tileRank(pair);
      if ((r === 1 || r === 9) && canPartitionMelds(counts, { requireTerminal: true, gapRun })) allTerminalMelds = true;
    }
    counts[pair] += 2;
  }

  if (!sevenPairs && !standard) return null;
  if (len === 5) return { pingHu: true, roots };
  return {
    sevenPairs,
    longQiDui: sevenPairs && roots > 0,
    qingQiDui: sevenPairs && suits === 1,
    qingLongQiDui: sevenPairs && roots > 0 && suits === 1,
    jiangQiDui: sevenPairs && all258,
    standard,
    twoRuns,
    pingHu: standard,
    duiDuiHu: standard && allTriples,
    qingYiSe: standard && suits === 1,
    qingDui: standard && allTriples && suits === 1,
    daiYaoJiu: standard && allTerminalMelds,
    qingYaoJiu: standard && all19,
    jiangDui: standard && allTriples && all258,
    roots,
  };
}

export function evaluateMeld(tiles, context = {}) {
  let best = scoreMeld(tiles, context);
  if ((context.rulesVersion ?? CURRENT_RULES) >= 31 || !context.jokers?.includes('wildcard') || context.wildKind == null) return best;
  const wild = tiles.findIndex(tile => tile.kind === context.wildKind);
  if (wild < 0) return best;
  const kinds = tiles.map(tile => tile.kind);
  const candidates = new Set();
  const offsets = context.jokers.includes('gapRun') ? [0, -1, 1, -2, 2, -4, 4] : [0, -1, 1, -2, 2];
  // 一张听用必须和至少一张实体牌同组，只需尝试同种牌及同行可接的点数。
  for (const [index, kind] of kinds.entries()) {
    if (index === wild) continue;
    for (const offset of offsets) {
      const candidate = kind + offset;
      if (tileSuit(candidate) === tileSuit(kind)) candidates.add(candidate);
    }
  }
  for (const kind of candidates) {
    if (kind === context.wildKind) continue;
    kinds[wild] = kind;
    const value = scoreMeld(tiles, context, kinds);
    if (value && (!best || value.score > best.score)) {
      best = { ...value, triggers: [...value.triggers, `听用代作 ${tileName(kind)}`] };
    }
  }
  return best;
}

function scoreMeld(tiles, context, replacement) {
  if (tiles.length < 2 || tiles.length > HAND_LIMIT) return null;
  const { jokers = [], levels = {}, lastFamily = null, gold = 0, playsLeft = PLAYS_PER_ROUND,
    boss = null, huBlocked = false, lastMeldId = null,
    selfDrawAvailable = false, selfDrawTileId, selfDrawCompanionIds = [], roundQuicksandChips = 0,
    roundWealthChips = 0, tarotTriggers } = context;
  const gapRun = jokers.includes('gapRun');
  const includesDraw = selfDrawAvailable && selfDrawTileId != null
    && tiles.some(tile => tile.id === selfDrawTileId || selfDrawCompanionIds.includes(tile.id));

  const kinds = (replacement ? [...replacement] : tiles.map(tile => tile.kind)).sort((a, b) => a - b);
  const suits = new Set(kinds.map(tileSuit)).size;
  const physicalSuits = replacement ? new Set(tiles.map(tile => tileSuit(tile.kind))).size : suits;
  const counts = new Map();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const uniqueKinds = [...counts.keys()];
  const countValues = [...counts.values()];
  const same = counts.size === 1;
  const consecutive = suits === 1 && counts.size === kinds.length && kinds.every((kind, index) => kind === kinds[0] + index);
  const staggered = gapRun && suits === 1 && kinds.length === 3 && kinds[1] === kinds[0] + 2 && kinds[2] === kinds[0] + 4;
  const twoPair = kinds.length === 4 && counts.size === 2 && countValues.every(value => value === 2);
  const linkedPair = twoPair && suits === 1 && uniqueKinds[1] === uniqueKinds[0] + 1;
  const house = (context.rulesVersion ?? CURRENT_RULES) < 31
    && kinds.length === 5 && counts.size === 2 && countValues.includes(3);
  const hu = huBlocked ? null : analyzeSichuanHu(kinds, {
    gapRun, smallHu: jokers.includes('smallHu'),
    checkTwoRuns: jokers.includes('ginkgo'),
    flexSevenPairs: (context.rulesVersion ?? CURRENT_RULES) < 31 && jokers.includes('flexSevenPairs'),
  });
  const smallPairsHu = !huBlocked && (context.rulesVersion ?? CURRENT_RULES) >= 31
    && (kinds.length === 10 || kinds.length === 12) && countValues.every(value => value % 2 === 0);
  const huWithTwoPairKinds = (hu || smallPairsHu) && tiles.length >= 8 && jokers.includes('double')
    && countValues.filter(count => count >= 2).length >= 2;
  const matches = {
    pair: kinds.length === 2 && same,
    sequence: (kinds.length === 3 && consecutive) || staggered,
    twoPair,
    threePair: (context.rulesVersion ?? CURRENT_RULES) >= 31 && kinds.length === 6 && counts.size === 3 && countValues.every(value => value === 2),
    fourPair: (context.rulesVersion ?? CURRENT_RULES) >= 31 && kinds.length === 8 && counts.size === 4 && countValues.every(value => value === 2),
    triple: kinds.length === 3 && same,
    fourRun: kinds.length === 4 && consecutive,
    linkedPair,
    house,
    quad: kinds.length === 4 && same,
    long: kinds.length === 5 && consecutive,
    pureHouse: house && suits === 1,
    pingHu: Boolean(hu?.pingHu),
    duiDuiHu: Boolean(hu?.duiDuiHu),
    sevenPairs: Boolean(hu?.sevenPairs),
    fivePairsHu: smallPairsHu && kinds.length === 10,
    sixPairsHu: smallPairsHu && kinds.length === 12,
    qingYiSe: Boolean(hu?.qingYiSe),
    daiYaoJiu: Boolean(hu?.daiYaoJiu),
    jiangDui: Boolean(hu?.jiangDui),
    qingDui: Boolean(hu?.qingDui),
    longQiDui: Boolean(hu?.longQiDui),
    qingQiDui: Boolean(hu?.qingQiDui),
    qingYaoJiu: Boolean(hu?.qingYaoJiu),
    jiangQiDui: Boolean(hu?.jiangQiDui),
    qingLongQiDui: Boolean(hu?.qingLongQiDui),
  };
  if (!Object.values(matches).some(Boolean)) return null;

  let tileRankSum = 0;
  let tileChips = 0;
  let paidCount = 0;
  let enhancedCount = 0;
  let enhanceAddChips = 0;
  let diamondChips = 0;
  let enhanceAddMult = 0;
  let enhanceXMult = 1;
  const jadeMultiplier = enhancementFor('jade', context.rulesVersion).multiply;
  const is258 = kind => [2, 5, 8].includes(tileRank(kind));
  const repeats258 = jokers.includes('replay258');
  for (const tile of tiles) {
    const rank = tileRank(tile.kind);
    const repeats = repeats258 && is258(tile.kind) ? 2 : 1;
    const baseChips = tileBaseChips(tile.kind, boss);
    if (baseChips) {
      tileRankSum += rank * repeats;
      tileChips += baseChips * repeats;
    }
    if (tile.paid) paidCount += 1;
    diamondChips += diamondChipsFor(tile, context.rulesVersion) * repeats;
    if (tile.enhance === 'gold') { enhancedCount += 1; enhanceAddChips += ENHANCEMENTS.gold.chips * repeats; }
    else if (tile.enhance === 'ruby') { enhancedCount += 1; enhanceAddMult += ENHANCEMENTS.ruby.addMult * repeats; }
    else if (tile.enhance === 'jade') { enhancedCount += 1; enhanceXMult *= jadeMultiplier ** repeats; }
    else if (tile.enhance === 'bamboo' || tile.enhance === 'diamond') enhancedCount += 1;
    const tempJade = tile.tempJade && allowsTemporaryEnhancement(tile.enhance, 'jade', context.rulesVersion);
    if (tile.tempRuby && allowsTemporaryEnhancement(tile.enhance, 'ruby', context.rulesVersion)) {
      if (!tile.enhance && !tempJade) enhancedCount += 1;
      enhanceAddMult += ENHANCEMENTS.ruby.addMult * repeats;
    }
    if (tempJade) {
      if (!tile.enhance) enhancedCount += 1;
      enhanceXMult *= jadeMultiplier ** repeats;
    }
  }
  const isTerminal = kind => tileRank(kind) === 1 || tileRank(kind) === 9;
  const terminals = tiles.filter(tile => isTerminal(tile.kind)).length;
  const selected = new Set(tiles.map(tile => tile.id));
  const kept = (context.hand ?? []).filter(tile => !selected.has(tile.id));
  const finale = propCountFor(context.props, 'finalCurtain') > 0;
  // 按正常出牌流程判断能否补牌，否则达标后才跳过补牌会让触发条件反过来依赖当手分数。
  const emptyHand = jokers.includes('emptyHand') && context.hand
    && kept.every(tile => tile.id === context.pendingDrawId)
    && (context.deckCount === 0 || playRefillTarget(context, tiles) === 0);
  const drawFactor = 1.2 ** (context.roundActiveDraws ?? 0);
  const hasHeldPair = jokers.includes('heldPair') && new Set(kept.map(tile => tile.kind)).size < kept.length;
  const dustKinds = tarotTriggers?.dustSeal ?? [];
  const dustChips = Math.min(TAROTS.dustSeal.maxChips,
    kept.filter(tile => dustKinds.includes(tile.kind)).length * TAROTS.dustSeal.chips);
  const sharedKinds = jokers.includes('hiddenEdge')
    ? new Set(kept.filter(tile => counts.has(tile.kind)).map(tile => tile.kind)).size : 0;
  const bambooCount = kept.filter(tile => tile.enhance === 'bamboo').length;
  const heldTerminal = jokers.includes('holdTerminal') ? kept.filter(tile => isTerminal(tile.kind)).length : 0;

  let best = null;
  for (const meld of MELDS) {
    if (!matches[meld.id] || (context.huOnly && meld.family !== '川麻胡牌')) continue;
    const stats = meldStats(meld.id, levels, tiles.length, context.rulesVersion);
    let chips = stats.chips + tileChips + enhanceAddChips + diamondChips + paidCount * PAID_TILE_CHIPS
      + roundQuicksandChips + roundWealthChips + dustChips;
    let mult = stats.mult + enhanceAddMult + paidCount * PAID_TILE_MULT;
    const factors = [];
    const multiplyMult = factor => {
      if (context.rulesVersion === 29) mult *= factor;
      else factors.push(factor);
    };
    const chipParts = [`${meld.name} ${stats.chips}`];
    if (tileChips) chipParts.push(`点数 ${tileRankSum}×2(${tileChips})`);
    const multParts = [`${meld.name} ${stats.mult}`];
    const multFactors = [];
    const addFactorPart = part => (context.rulesVersion === 29 ? multParts : multFactors).push(part);
    const triggers = [];
    if (finale) {
      const name = PROPS.finalCurtain.name;
      const extraChips = (context.rulesVersion ?? CURRENT_RULES) >= FINAL_CURTAIN_PER_TILE_RULES ? 20 * tiles.length : 20;
      chips += extraChips;
      mult += tiles.length;
      chipParts.push(`${name}(${extraChips})`);
      multParts.push(`${name}(${tiles.length})`);
      triggers.push(`${name} ${extraChips}底 ${tiles.length}倍`);
    }
    if (roundWealthChips) {
      chipParts.push(`聚财(${roundWealthChips})`);
      triggers.push(`聚财 +${roundWealthChips} 底分`);
    }
    const wealthLevel = levels[WEALTH_BOOK.id];
    if (wealthLevel && (context.rulesVersion ?? CURRENT_RULES) >= WEALTH_BUILD_RULES) {
      const book = wealthBookEffects(wealthLevel, gold, context.rulesVersion);
      if (book.mult) {
        mult += book.mult;
        multParts.push(`${WEALTH_BOOK.name}牌谱(${book.mult})`);
        triggers.push(`${WEALTH_BOOK.name}牌谱 +${book.mult}倍`);
      }
      multiplyMult(book.factor);
      const factor = Number(book.factor.toFixed(4));
      addFactorPart(`${WEALTH_BOOK.name}牌谱(×${factor})`);
      triggers.push(`${WEALTH_BOOK.name}牌谱 ×${factor}`);
    }
    const planetFactor = planetFactorFor(meld.id, stats.level, context.rulesVersion);
    if (planetFactor > 1) {
      const factorText = `×${Number(planetFactor.toFixed(3))}`;
      multiplyMult(planetFactor);
      addFactorPart(`刻子牌谱(${factorText})`);
      triggers.push(`刻子牌谱 ${factorText}`);
    }
    if (roundQuicksandChips) {
      chipParts.push(`流沙符(${roundQuicksandChips})`);
      triggers.push(`流沙符 ${roundQuicksandChips}底`);
    }
    if (dustChips) {
      chipParts.push(`${TAROTS.dustSeal.name}(${dustChips})`);
      triggers.push(`${TAROTS.dustSeal.name} ${dustChips}底`);
    }
    if (paidCount) {
      const paidChips = paidCount * PAID_TILE_CHIPS;
      chipParts.push(`手气×${paidCount}(${paidChips})`);
      triggers.push(`手气牌×${paidCount} ${paidChips}底`);
    }
    if (enhanceAddChips) {
      chipParts.push(`金边(${enhanceAddChips})`);
      triggers.push(`金边牌 ${enhanceAddChips}底`);
    }
    if (diamondChips) {
      chipParts.push(`钻石符(${diamondChips})`);
      triggers.push(`钻石符 ${diamondChips}底`);
    }
    if (enhanceAddMult) {
      multParts.push(`朱砂(${enhanceAddMult})`);
      triggers.push(`朱砂牌 ${enhanceAddMult}倍`);
    }
    if (enhanceXMult > 1) {
      const xText = `×${Number(enhanceXMult.toFixed(2))}`;
      multiplyMult(enhanceXMult);
      addFactorPart(`翡翠(${xText})`);
      triggers.push(`翡翠牌 ${xText}`);
    }
    if (bambooCount) {
      const factor = enhancementFor('bamboo', context.rulesVersion).holdMultiply ** bambooCount;
      multiplyMult(factor);
      addFactorPart(`竹韵留牌(×${Number(factor.toFixed(3))})`);
    }

    const chain = (context.rulesVersion ?? CURRENT_RULES) < 31 && Boolean(lastFamily && lastFamily !== meld.family);
    if (chain) {
      mult += 2;
      multParts.push('连势·换类(2)');
      triggers.push('连势·换类 2倍');
    }
    const extraRoots = (hu?.roots ?? (smallPairsHu ? countValues.filter(value => value >= 4).length : 0))
      - Number(DOUBLE_ROOT_TYPES.has(meld.id));
    if (meld.family === '川麻胡牌' && extraRoots > 0) {
      mult += extraRoots * 2;
      multParts.push(`带根(${extraRoots * 2})`);
      triggers.push(`带${extraRoots}根 ${extraRoots * 2}倍`);
    }
    const isHu = meld.family === '川麻胡牌';
    const huTier = isHu
      ? (meld.id === 'fivePairsHu' ? HU_TIERS[8] : meld.id === 'sixPairsHu' ? HU_TIERS[11]
        : HU_TIERS[tiles.length] ?? (tiles.length === 12 ? HU_TIERS[11] : tiles.length === 10 ? HU_TIERS[8] : undefined))
      : undefined;
    if (huTier) {
      const sizeChips = huTier.chips;
      const sizeMult = huTier.mult;
      const sizeName = huTier.name;
      chips += sizeChips;
      mult += sizeMult;
      chipParts.push(`${sizeName}(${sizeChips})`);
      multParts.push(`${sizeName}(${sizeMult})`);
      triggers.push(`${sizeName} ${sizeChips}底 ${sizeMult}倍`);
    }

    // 胡牌里的顺子和对子也能触发增益，整手各只结算一次。
    const doubleHu = isHu && huWithTwoPairKinds;
    // 先汇总所有加倍项，最后统一乘上各项倍率。
    for (const id of jokers) {
      const joker = JOKERS[id];
      if (!joker) continue;
      if (id === 'ginkgo' && (meld.family === '连张' || (isHu && hu?.twoRuns))) {
        chips += 50; mult += 2;
        chipParts.push(`${joker.name}(50)`); multParts.push(`${joker.name}(2)`);
        triggers.push(`${joker.name} 50底 2倍`);
      } else if (id === 'double' && ((context.rulesVersion ?? CURRENT_RULES) >= KIT_REFRESH_RULES
        ? countValues.some(count => count >= 2) : (doubleHu || meld.family === '对子' || SEVEN_PAIR_TYPES.has(meld.id)))) {
        const pairCount = countValues.reduce((total, count) => total + Math.floor(count / 2), 0);
        const bonus = (context.rulesVersion ?? CURRENT_RULES) >= KIT_REFRESH_RULES
          ? 3 + Math.max(0, pairCount - 1)
          : doubleHu || (meld.id === 'fourPair' && (context.rulesVersion ?? CURRENT_RULES) >= 31) ? 4 : 3;
        chips += 40; mult += bonus;
        chipParts.push(`${joker.name}(40)`); multParts.push(`${joker.name}(${bonus})`);
        triggers.push(`${joker.name} 40底 ${bonus}倍`);
      } else if (id === 'lamp' && physicalSuits === 2) {
        chips += 45; mult += 2;
        chipParts.push(`${joker.name}(45)`); multParts.push(`${joker.name}(2)`);
        triggers.push(`${joker.name} 45底 2倍`);
      } else if (id === 'terminal' && terminals > 0) {
        const bonus = 30 * terminals;
        chips += bonus; mult += terminals;
        chipParts.push(`${joker.name}(${bonus})`); multParts.push(`${joker.name}(${terminals})`);
        triggers.push(`${joker.name} ${bonus}底 ${terminals}倍`);
      } else if (id === 'hoarder' && gold >= 2 && (context.rulesVersion ?? CURRENT_RULES) < PLAY_REWARDS_RULES) {
        const chipsHeld = Math.floor(gold / 2) * 6;
        const bonus = (context.rulesVersion ?? CURRENT_RULES) >= SELF_DRAW_GROWTH_RULES ? chipsHeld : Math.min(90, chipsHeld);
        chips += bonus;
        chipParts.push(`${joker.name}(${bonus})`);
        triggers.push(`${joker.name} ${bonus}底`);
      } else if (id === 'wealthChips' && gold > 0) {
        const bonus = gold * 5;
        chips += bonus;
        chipParts.push(`${joker.name}(${bonus})`);
        triggers.push(`${joker.name} ${bonus}底`);
      } else if (id === 'untouched' && context.untouchedRound) {
        chips += 50; mult += 5;
        chipParts.push(`${joker.name}(50)`); multParts.push(`${joker.name}(5)`);
        triggers.push(`${joker.name} 50底 5倍`);
      } else if (id === 'clay' && (meld.family === '同牌' || meld.family === '复合' || TRIPLE_HU_TYPES.has(meld.id))) {
        multiplyMult(1.5);
        addFactorPart(`${joker.name}(×1.5)`);
        triggers.push(`${joker.name} ×1.5`);
      } else if (id === 'silk' && physicalSuits === 1) {
        mult += 4;
        multiplyMult(1.4);
        multParts.push(`${joker.name}(4)`);
        addFactorPart(`${joker.name}(×1.4)`);
        triggers.push(`${joker.name} 4倍×1.4`);
      } else if (id === 'singleSuitRound' && physicalSuits === 1
        && (context.roundPlayedSuit == null || context.roundPlayedSuit === tileSuit(tiles[0].kind))) {
        chips += 20;
        mult += 3;
        chipParts.push(`${joker.name}(20)`);
        multParts.push(`${joker.name}(3)`);
        triggers.push(`${joker.name} 20底 3倍`);
      } else if (id === 'chainMaster' && chain) {
        multiplyMult(1.6);
        addFactorPart(`${joker.name}(×1.6)`);
        triggers.push(`${joker.name} ×1.6`);
      } else if (id === 'lastStand' && playsLeft === 1 && !isFreeSequence(meld, context)) {
        mult += 6;
        multiplyMult(1.5);
        multParts.push(`${joker.name}(6)`);
        addFactorPart(`${joker.name}(×1.5)`);
        triggers.push(`${joker.name} 6倍×1.5`);
      } else if (id === 'fullHand' && tiles.length === 5) {
        chips += 50; multiplyMult(1.5);
        chipParts.push(`${joker.name}(50)`); addFactorPart(`${joker.name}(×1.5)`);
        triggers.push(`${joker.name} 50底×1.5`);
      } else if (id === 'gambler' && paidCount > 0) {
        const factor = Number((1.25 ** paidCount).toFixed(2));
        mult += paidCount;
        multiplyMult(factor);
        multParts.push(`${joker.name}(${paidCount})`);
        addFactorPart(`${joker.name}(×${factor})`);
        triggers.push(`${joker.name} ${paidCount}倍×${factor}`);
      } else if (id === 'shiny' && enhancedCount > 0) {
        const factor = Number((1.4 ** enhancedCount).toFixed(2));
        multiplyMult(factor);
        addFactorPart(`${joker.name}(×${factor})`);
        triggers.push(`${joker.name} ×${factor}`);
      } else if (id === 'grandmaster') {
        chips += 40; multiplyMult(1.8);
        chipParts.push(`${joker.name}(40)`); addFactorPart(`${joker.name}(×1.8)`);
        triggers.push(`${joker.name} 40底×1.8`);
      } else if (id === 'shortBurst' && !isHu && tiles.length <= 5) {
        mult += 6;
        multiplyMult(2.2);
        multParts.push(`${joker.name}(6)`);
        addFactorPart(`${joker.name}(×2.2)`);
        triggers.push(`${joker.name} 6倍×2.2`);
      } else if (id === 'sleeve' && kept.length > 0) {
        const sleeveFactor = (context.rulesVersion ?? CURRENT_RULES) >= SHOP_REBALANCE_RULES ? 1.2 : 1.18;
        const factor = Number((sleeveFactor ** kept.length).toFixed(2));
        multiplyMult(factor);
        addFactorPart(`${joker.name}(×${factor})`);
        triggers.push(`${joker.name} ×${factor}`);
      } else {
        const growth = context.jokerGrowth?.[id] ?? 0;
        let extraChips = 0;
        let extraMult = 0;
        let factor = 1;
        if (id === 'cutSuit') extraMult = 2 * Math.floor((context.removedCount ?? 0) / 6);
        if (id === 'holdTerminal') factor = 1.2 ** heldTerminal;
        if (id === 'treasure258' && tiles.every(tile => is258(tile.kind))) factor = 1.8;
        if (id === 'tea' && (context.rulesVersion ?? CURRENT_RULES) < 31) extraMult = growth * 1.5;
        if (id === 'bloom') factor = bloomMultiplier(growth, context.rulesVersion);
        if (id === 'scrap') extraChips = growth * 15;
        if (id === 'drunkenPairs' || id === 'blankVerse' || id === 'jadeCraft') {
          extraChips = growth * growthChipsPerTrigger(id, context.rulesVersion);
        }
        if (id === 'earlyFinish') extraMult = growth * 0.5;
        if (id === 'lastResort') factor = lastResortFactor(context.rulesVersion) ** growth;
        if (id === 'discardMomentum') extraMult = growth;
        if (id === 'hiddenEdge') extraChips = Math.min(90, sharedKinds * 30);
        if (id === 'heldPair' && hasHeldPair) extraMult = 2;
        if (id === 'threeSuitDiscard' && growth) extraMult = 4;
        if (id === 'pairKing' && isPairPlay(meld, tiles)) extraChips = growth + stats.chips;
        // 连顺把当前这手也计入连势，旧牌局继续使用原倍率。
        if (id === 'straightRun' && meld.family === '连张') factor = Number((straightRunFactor(context.rulesVersion) ** (growth + 1)).toFixed(2));
        if (id === 'noDiscards' && context.discards === 0) factor = 1.8;
        if (id === 'emptyHand' && emptyHand) factor = 5;
        if (id === 'drawStreak') factor = drawFactor;
        chips += extraChips;
        mult += extraMult;
        multiplyMult(factor);
        if (extraChips) chipParts.push(`${joker.name}(${extraChips})`);
        if (extraMult) multParts.push(`${joker.name}(${extraMult})`);
        if (factor !== 1) {
          const factorText = `×${Number(factor.toFixed(3))}`;
          addFactorPart(`${joker.name}(${factorText})`);
          if (id === 'emptyHand' || id === 'drawStreak') triggers.push(`${joker.name} ${factorText}`);
        }
      }
    }

    mult *= factors.sort((a, b) => a - b).reduce((product, factor) => product * factor, 1);
    multParts.push(...multFactors);
    const repeatFactor = boss === 'repeatMeld' && meld.id === lastMeldId ? 0.8 : 1;
    const rawScore = chips * mult * repeatFactor;
    const baseScore = Math.round(rawScore);
    const selfDraw = includesDraw && isHu;
    const selfDrawMultiplier = selfDraw ? selfDrawMultiplierFor(context) : 1;
    const score = selfDraw ? Math.round(rawScore * selfDrawMultiplier) : baseScore;
    const meldGold = meldGoldFor(meld.id, context.rulesVersion, stats.level);
    if (!best || score >= best.score) {
      best = {
        id: meld.id, name: meld.name, family: meld.family, level: stats.level,
        chips: Math.round(chips), multiplier: Number(mult.toFixed(1)), actualMultiplier: mult,
        chipParts, multParts, triggers, chain, score, repeatFactor,
        ...(meldGold && { meldGold }),
        ...(huTier && { huTier: huTier.name, huGold: huTier.gold }),
        ...(!huTier && isHu && tiles.length === 5 && (context.rulesVersion ?? CURRENT_RULES) >= 31 && { huTier: '小胡' }),
        ...(selfDraw && { selfDrawMultiplier, selfDrawBonus: score - baseScore }),
      };
    }
  }
  return best;
}

export function waitingTiles(selected, counts, context = {}, enhanced = {}, { paid = false } = {}) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const matches = [];
  const len = selected.length;
  if ((len >= 1 && len <= 4) || ((context.rulesVersion ?? CURRENT_RULES) >= 31 && [5, 9, 11].includes(len)) || len === 7 || len === 10 || len === 13) {
    for (const [kind, count] of counts.entries()) {
      if (!count) continue;
      const variants = enhanced[kind] ?? [];
      const tiles = variants.length < count ? [...variants, { kind }] : variants;
      // 等张只展示牌种，临时编号用于模拟刚摸到的实体牌。
      const drawContext = { ...context, selfDrawTileId: -1, selfDrawCompanionIds: [] };
      if (context.jokers?.includes('drawStreak')) drawContext.roundActiveDraws = (context.roundActiveDraws ?? 0) + 1;
      if (context.jokers?.includes('emptyHand')) drawContext.deckCount = total - 1;
      const tempRuby = paid && context.jokers?.includes('wind');
      const tempJade = paid && context.jokers?.includes('jadeHand');
      const scores = tiles.map(tile => evaluateMeld([...selected, { ...tile, id: -1, paid, tempRuby, tempJade }], drawContext)).filter(Boolean);
      if (scores.length) {
        scores.sort((a, b) => b.score - a.score);
        matches.push({ kind, count, meld: scores[0], minScore: scores[scores.length - 1].score });
      }
    }
  }
  matches.sort((a, b) => b.meld.score - a.meld.score || b.count - a.count || a.kind - b.kind);
  const hits = matches.reduce((sum, match) => sum + match.count, 0);
  return { matches, hits, total, chance: total ? hits / total : 0 };
}

// 分步遍历听口，界面可在枚举时让出主线程。
export function* iterateListeningOptions(hand, counts, context = {}, enhanced = {}, { paid = false, lengths } = {}) {
  if (context.huBlocked) return;
  const defaultLengths = [13, 10, 7];
  if ((context.rulesVersion ?? CURRENT_RULES) >= 31 || context.jokers?.includes('flexSevenPairs')) defaultLengths.push(11, 9);
  if (context.jokers?.includes('smallHu')) defaultLengths.push(4);
  defaultLengths.sort((a, b) => b - a);
  const searchLengths = lengths ?? defaultLengths;
  const selected = [];
  const seen = new Set();
  function* collect(start, length) {
    if (selected.length === length) {
      const signature = selected.map(tile => [tile.kind, tile.enhance ?? '', tile.diamondPlays ?? 0, Boolean(tile.paid), Boolean(tile.tempRuby), Boolean(tile.tempJade)].join(':'))
        .sort().join('|');
      if (seen.has(signature)) { yield null; return; }
      seen.add(signature);
      const waiting = waitingTiles(selected, counts, { ...context, huOnly: true }, enhanced, { paid });
      const matches = waiting.matches.filter(match => match.meld.family === '川麻胡牌'
        && !(context.boss === 'missingSuit' && tileSuit(match.kind) === context.missingSuit));
      if (!matches.length) { yield null; return; }
      const hits = matches.reduce((sum, match) => sum + match.count, 0);
      yield { tiles: [...selected], matches, hits, total: waiting.total };
      return;
    }
    for (let index = start; index <= hand.length - (length - selected.length); index += 1) {
      selected.push(hand[index]);
      yield* collect(index + 1, length);
      selected.pop();
    }
  }
  for (const length of searchLengths) {
    if (length <= hand.length) yield* collect(0, length);
  }
}

export function listeningOptions(hand, counts, context = {}, enhanced = {}, options = {}) {
  const result = [...iterateListeningOptions(hand, counts, context, enhanced, options)].filter(Boolean);
  result.sort((a, b) => b.hits - a.hits || b.matches[0].meld.score - a.matches[0].meld.score);
  return result;
}

// 保留完整的成牌选择。全选同门时，可以从选中的牌里打出一手胡牌。
export function resolvePlaySelection(tiles, context = {}) {
  const meld = evaluateMeld(tiles, context);
  if (meld) return { tiles, meld };
  if (tiles.length < 8 || (!isSingleSuit(tiles)
    && !((context.rulesVersion ?? CURRENT_RULES) < 31 && context.jokers?.includes('wildcard')))) return null;
  return bestMeldInHand(tiles, context, { huOnly: true });
}

// 找出当前手牌里得分最高的一手（用于界面「推荐一手」提示，不改状态）。
export function bestMeldInHand(hand, context = {}, { huOnly = false, accepts } = {}) {
  if (huOnly && context.huBlocked) return null;
  let best = null;
  const consider = tiles => {
    const meld = evaluateMeld(tiles, context);
    if (meld && (!huOnly || meld.family === '川麻胡牌') && (!accepts || accepts(meld, tiles))
      && (!best || meld.score > best.meld.score || (meld.score === best.meld.score && tiles.length > best.tiles.length))) {
      best = { tiles: [...tiles], meld };
    }
  };
  const selected = [];
  function combinations(start, length) {
    if (selected.length === length) {
      consider(selected);
      return;
    }
    for (let index = start; index <= hand.length - (length - selected.length); index += 1) {
      selected.push(hand[index]);
      combinations(index + 1, length);
      selected.pop();
    }
  }
  const huLengths = [8, 11, 14];
  if (context.jokers?.includes('smallHu')) huLengths.unshift(5);
  if ((context.rulesVersion ?? CURRENT_RULES) >= 31 || context.jokers?.includes('flexSevenPairs')) huLengths.push(10, 12);
  huLengths.sort((a, b) => a - b);
  const shortLengths = (context.rulesVersion ?? CURRENT_RULES) >= 31 ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 5];
  const lengths = huOnly ? huLengths : [...new Set([...shortLengths, ...(context.huBlocked ? [] : huLengths)])];
  for (const length of lengths) {
    if (length <= hand.length) combinations(0, length);
  }
  return best;
}

// 弃牌堆可能超过手牌上限，先按可出的牌型枚举牌种，再核算各实体牌的点化。
export function bestMeldInDiscardPile(pile, context) {
  const buckets = Array.from({ length: 27 }, () => []);
  for (const tile of pile) buckets[tile.kind].push(tile);
  const counts = Array(27).fill(0);
  const seen = new Set();
  const chosen = [];
  let best = null;

  function consider() {
    const key = counts.join(',');
    if (seen.has(key)) return;
    seen.add(key);
    const kinds = counts.flatMap((count, kind) => count ? [kind] : []);
    const blocksHu = context.boss === 'missingSuit' && kinds.some(kind => tileSuit(kind) === context.missingSuit);
    const scoring = blocksHu && !context.huBlocked ? { ...context, huBlocked: true } : context;

    function chooseTiles(index, start, remaining) {
      if (!remaining) {
        const next = kinds[index + 1];
        if (next != null) chooseTiles(index + 1, 0, counts[next]);
        else {
          const meld = evaluateMeld(chosen, scoring);
          if (meld && (!best || meld.score > best.meld.score
            || (meld.score === best.meld.score && chosen.length > best.tiles.length))) {
            best = { meld, tiles: [...chosen] };
          }
        }
        return;
      }
      const bucket = buckets[kinds[index]];
      const variants = new Set();
      for (let slot = start; slot <= bucket.length - remaining; slot += 1) {
        const tile = bucket[slot];
        const variant = [tile.enhance, tile.diamondPlays, tile.paid, tile.tempRuby, tile.tempJade].join(':');
        if (variants.has(variant)) continue;
        variants.add(variant);
        chosen.push(tile);
        chooseTiles(index, slot + 1, remaining - 1);
        chosen.pop();
      }
    }

    chooseTiles(0, 0, counts[kinds[0]]);
  }

  function withGroup(group, visit) {
    if (group.some(([kind, count]) => counts[kind] + count > buckets[kind].length)) return;
    for (const [kind, count] of group) counts[kind] += count;
    visit();
    for (const [kind, count] of group) counts[kind] -= count;
  }

  const pairs = [];
  const groups = [];
  const runShapes = [[3, 1], [4, 1], [5, 1]];
  if (context.jokers.includes('gapRun')) runShapes.push([3, 2]);
  for (const [kind, bucket] of buckets.entries()) {
    if (bucket.length >= 2) pairs.push([[kind, 2]]);
    if (bucket.length >= 3) {
      const triple = [[kind, 3]];
      groups.push(triple);
      withGroup(triple, consider);
    }
    if (bucket.length >= 4) withGroup([[kind, 4]], consider);
    for (const [length, step] of runShapes) {
      if (tileRank(kind) + (length - 1) * step > 9) continue;
      const run = Array.from({ length }, (_, offset) => [kind + offset * step, 1]);
      if (run.some(([entry]) => !buckets[entry].length)) continue;
      withGroup(run, consider);
      if (length === 3) groups.push(run);
    }
  }

  function choosePairs(start, made) {
    if (made && (made >= 5 || counts.every(count => count <= 2))) consider();
    if (made >= (context.huBlocked ? 4 : Math.min(7, Math.floor(pile.length / 2)))) return;
    for (let index = start; index < pairs.length; index += 1) {
      withGroup(pairs[index], () => choosePairs(index, made + 1));
    }
  }

  function chooseMelds(start, made) {
    if (made >= 2 || (made === 1 && context.jokers.includes('smallHu'))) {
      for (const pair of pairs) withGroup(pair, consider);
    }
    if (made >= Math.min(4, Math.floor((pile.length - 2) / 3))) return;
    for (let index = start; index < groups.length; index += 1) {
      withGroup(groups[index], () => chooseMelds(index, made + 1));
    }
  }

  choosePairs(0, 0);
  if (!context.huBlocked && pairs.length) chooseMelds(0, 0);
  return best;
}

export function rewardFor(run) {
  const base = [0, 2, 6, 12, 22, 34, 48, 64, 80][run.cleared];
  const excess = run.roundResults.reduce((sum, { score, target }) => sum + (score - target) / target, 0);
  // 各关按目标归一化，前期的超额也有价值，极高分之后放缓返币增长。
  const bonus = Math.min(excess, 5) * 8 + Math.max(0, excess - 5) * 5;
  const clearedAll = run.cleared === BLINDS.length;
  return Math.min(200, base + (clearedAll ? 15 : 0) + Math.floor(bonus));
}
