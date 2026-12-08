export const TICKET_ITEM_ID = 'mahjong-ticket';
export const ENTRY_FEE = 20;
export const DRAW_COSTS = [1, 2, 3, 4];
export const STARTING_GOLD = 6;
export const REROLL_BASE_COST = 3;
export const MAX_JOKERS = 5;
export const STARTING_HAND = 11;
export const HAND_LIMIT = 14;
export const PLAYS_PER_ROUND = 4;
export const DISCARDS_PER_ROUND = 3;
export const PAID_TILE_CHIPS = 10;
export const PAID_TILE_MULT = 0;
export const SUITS = ['万', '筒', '条'];
export const RANKS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const EIGHT_ROUND_RULES = 2;
export const TALENT_RULES = 3;
export const SELF_DRAW_RULES = 4;
export const ECONOMY_RULES = 5;
export const DECK_RULES = 8;
export const BALANCED_SCORE_RULES = 9;
export const FINAL_CONTINUATION_RULES = 10;
export const RANDOM_ENHANCEMENT_RULES = 11;
export const DRAW_CHOICE_RULES = 12;
export const NO_JOKER_REFUND_RULES = 13;
export const PROP_PRICE_RULES = 14;
export const CURRENT_RULES = PROP_PRICE_RULES;
export const ELITE_TARGET = 2940;
export const CHECKPOINT = 5;

export const hasDrawChoice = rulesVersion => rulesVersion === DRAW_CHOICE_RULES || rulesVersion === NO_JOKER_REFUND_RULES || rulesVersion === PROP_PRICE_RULES;
export const hasRandomEnhancement = rulesVersion => rulesVersion === RANDOM_ENHANCEMENT_RULES || hasDrawChoice(rulesVersion);
export const hasFinalContinuation = rulesVersion => rulesVersion === FINAL_CONTINUATION_RULES || hasRandomEnhancement(rulesVersion);
export const hasBalancedRules = rulesVersion => rulesVersion === BALANCED_SCORE_RULES || hasFinalContinuation(rulesVersion);
export const hasDeckRules = rulesVersion => rulesVersion === DECK_RULES || hasBalancedRules(rulesVersion);
export const hasNewEconomy = rulesVersion => rulesVersion === ECONOMY_RULES || hasDeckRules(rulesVersion);
export const hasSelfDraw = rulesVersion => rulesVersion === SELF_DRAW_RULES || hasNewEconomy(rulesVersion);
export const hasTalents = rulesVersion => rulesVersion === TALENT_RULES || hasSelfDraw(rulesVersion);
export const isEightRoundRules = rulesVersion => rulesVersion === EIGHT_ROUND_RULES || hasTalents(rulesVersion);
export const SELF_DRAW_MULTIPLIER = 1.15;
export const selfDrawMultiplierFor = rulesVersion => hasDeckRules(rulesVersion) ? 2
  : rulesVersion === ECONOMY_RULES ? 1.35 : SELF_DRAW_MULTIPLIER;
export const SELF_DRAW_BONUS_CAP = 120;
export const TALENT_COSTS = [30, 60, 100];
export const CLEAR_TALENT_GOLD_RATE = 5;
export const TALENT_DISCARD_ROUNDS = [4, 6, 7];
export const TALENT_HU_CHIPS = [0, 10, 18, 25];
export const ECONOMY_HU_CHIPS = [0, 15, 30, 50];
export const BUILD_ROUTES = {
  pairs: { name: '对子', jokers: ['double', 'replay258', 'treasure258', 'holdTerminal', 'bloom'],
    planets: ['pair', 'twoPair', 'linkedPair', 'sevenPairs'] },
  runs: { name: '顺子', jokers: ['ginkgo', 'silk', 'tea', 'chainMaster', 'gapRun'],
    planets: ['sequence', 'fourRun', 'long', 'pingHu'] },
  hu: { name: '留听', jokers: ['lamp', 'wind', 'shiny', 'smallHu', 'wildcard'],
    planets: ['pingHu', 'sevenPairs', 'daiYaoJiu'] },
};
export const TALENTS = {
  draw: {
    name: '加摸减费',
    description: '从第三关起，每关第一次加摸可自动用一次减费机会，免费摸来的牌按普通牌计分。',
    tiers: TALENT_COSTS.map((_, index) => `每把可减免 ${index + 1} 次加摸，每关最多 1 次。`),
  },
  discard: {
    name: '多一次换牌',
    description: '指定关卡开局时，普通换牌次数增加 1 次。',
    tiers: TALENT_DISCARD_ROUNDS.map((_, index) => `第 ${TALENT_DISCARD_ROUNDS.slice(0, index + 1).join('、')} 关各多换 1 次。`),
  },
  hu: {
    name: '胡牌精通',
    description: '从第三关起，每关第一次打出 8、11 或 14 张胡牌时增加底分。',
    tiers: ECONOMY_HU_CHIPS.slice(1).map(chips => `本关首手胡牌加 ${chips} 底分。`),
  },
  shop: {
    name: '小铺熟客',
    description: '免费刷新会保留当前的付费刷新价格。',
    tiers: TALENT_COSTS.map((_, index) => `每把前 ${index + 1} 次刷新免费。`),
  },
  capital: {
    name: '本金加厚',
    description: '开局多领一笔局内积分。',
    tiers: TALENT_COSTS.map((_, index) => `开局增加 ${(index + 1) * 2} 积分。`),
  },
  opening: {
    name: '开局点化',
    description: '开局随机将牌库中的实体牌预先点化为金边或朱砂。',
    tiers: TALENT_COSTS.map((_, index) => `每把预先点化 ${(index + 1) * 2} 张牌。`),
  },
  tarot: {
    name: '符箓行家',
    description: '每间小铺额外上架一张符箓。',
    tiers: ['符箓货位增至 3 个。', '每把首张符箓减免 2 积分。', '每把前两张符箓各减免 2 积分。'],
  },
  dividend: {
    name: '雀馆分红',
    description: '第五关收手或通关时，提高超额得分带来的沙币返还，整场上限 200 沙币。',
    tiers: TALENT_COSTS.map((_, index) => `超额得分奖励提高 ${(index + 1) * 10}%。`),
  },
};

export function normalizeTalentLevels(levels, rulesVersion = CURRENT_RULES) {
  const ids = hasNewEconomy(rulesVersion) ? Object.keys(TALENTS)
    : ['draw', 'discard', 'hu'];
  return Object.fromEntries(ids.map(id => {
    const level = levels?.[id];
    return [id, Number.isInteger(level) && level >= 0 && level <= TALENT_COSTS.length ? level : 0];
  }));
}

export function talentRewardFor(run) {
  if (!hasTalents(run.rulesVersion)) return null;
  const eliteBonus = Number(run.roundResults?.[3]?.target === eliteTargetFor(run.rulesVersion));
  if (hasBalancedRules(run.rulesVersion)) {
    const base = [0, 0, 0, 0, 0, 0, 1, 3, 5][run.cleared];
    if (run.cleared !== blindsFor(run.rulesVersion).length) return { base, eliteBonus, total: base + eliteBonus };
    const gold = run.gold ?? 0;
    const points = Math.floor(gold / CLEAR_TALENT_GOLD_RATE);
    return { base, eliteBonus, goldExchange: { gold, points }, total: base + eliteBonus + points };
  }
  const base = [0, 0, 1, 2, 3, 4, 5, 6, 8][run.cleared];
  if (hasNewEconomy(run.rulesVersion)) {
    return { base, eliteBonus, total: base + eliteBonus };
  }
  const bonus = base ? Math.min(3, Math.floor(run.gold / 5)) : 0;
  return { base, bonus, total: base + bonus };
}

export const extraDrawCost = (roundDraws = 0) => DRAW_COSTS[Math.min(Math.max(0, roundDraws), DRAW_COSTS.length - 1)];

export const ENHANCEMENTS = {
  gold: { id: 'gold', name: '金边牌', tag: '金', chips: 30, description: '计分时底分加 30' },
  ruby: { id: 'ruby', name: '朱砂牌', tag: '朱', addMult: 4, description: '计分时倍数加 4' },
  jade: { id: 'jade', name: '翡翠牌', tag: '翠', multiply: 1.5, description: '计分时倍数 ×1.5' },
  bamboo: { id: 'bamboo', name: '竹韵牌', tag: '竹', holdMultiply: 1.25, description: '留在手中时，每张使当手倍率 ×1.25' },
};

export const BOSS_MODIFIERS = {
  sealWan: { id: 'sealWan', name: '万字静默', description: '本局万字不计牌面底分（仍可组牌型）' },
  sealTong: { id: 'sealTong', name: '筒子静默', description: '本局筒子不计牌面底分（仍可组牌型）' },
  sealTiao: { id: 'sealTiao', name: '条子静默', description: '本局条子不计牌面底分（仍可组牌型）' },
  fewDiscards: { id: 'fewDiscards', name: '惜牌令', description: '本局免费换牌次数减为 1 次' },
  minThree: { id: 'minThree', name: '重手令', description: '本局每次出牌至少选择 3 张牌' },
  missingSuit: { id: 'missingSuit', name: '定缺', description: '先换三张或跳过，再定缺。清掉手里所有缺门牌后才能胡牌' },
  repeatMeld: { id: 'repeatMeld', name: '熟张', description: '连续打出同名牌型时，该手得分打八折' },
};

export const BLINDS = [
  { name: '初局 · 试手清风', target: 120, reward: 5, boss: false },
  { name: '二局 · 听雨摸牌', target: 300, reward: 7, boss: false },
  { name: '三局 · 雀神考题', target: 650, reward: 9, boss: true },
  { name: '四局 · 兰亭雅集', target: 1400, reward: 11, boss: false },
  { name: '终局 · 花开半夏', target: 2800, reward: 14, boss: true },
];

const EIGHT_BLINDS = [
  { name: '一局 · 试手清风', target: 240, reward: 5 },
  { name: '二局 · 听雨摸牌', target: 600, reward: 6 },
  { name: '三局 · 定缺', target: 1200, reward: 7, boss: 'missingSuit' },
  { name: '四局 · 兰亭雅集', target: 2200, reward: 8 },
  { name: '五局 · 竹下小歇', target: 3800, reward: 8 },
  { name: '六局 · 熟张', target: 6000, reward: 8, boss: 'repeatMeld' },
  { name: '七局 · 月下牌桌', target: 9000, reward: 8 },
  { name: '终局 · 花开半夏', target: 14000, boss: 'seal' },
];

const CURRENT_TARGETS = [260, 660, 1320, 2450, 4200, 6600, 10000, 15600];
const CURRENT_BLINDS = EIGHT_BLINDS.map((blind, index) => ({ ...blind, target: CURRENT_TARGETS[index] }));
export const blindsFor = rulesVersion => hasDeckRules(rulesVersion) ? CURRENT_BLINDS
  : isEightRoundRules(rulesVersion) ? EIGHT_BLINDS : BLINDS;
export const eliteTargetFor = rulesVersion => hasDeckRules(rulesVersion) ? ELITE_TARGET : 2640;

export const JOKERS = {
  ginkgo: { id: 'ginkgo', name: '银杏签', rarity: 'common', cost: 4, description: '顺子/四连顺/长顺：+50 底分，+2 倍',
    balancedDescription: '打出顺子、四连顺、长顺，或用至少两副顺子组成胡牌：加 50 底分和 2 倍。每手触发一次。' },
  double: { id: 'double', name: '双喜结', rarity: 'common', cost: 4, description: '对子/两对/连对：+40 底分，+3 倍',
    balancedDescription: '对子类及七对类：加 40 底分和 3 倍。8 张以上胡牌中若有至少两种可成对的牌，改为加 40 底分和 4 倍。每手触发一次。' },
  lamp: { id: 'lamp', name: '河岸灯', rarity: 'common', cost: 4, description: '打出恰好两种花色：+45 底分，+2 倍' },
  terminal: { id: 'terminal', name: '幺九印', rarity: 'common', cost: 5, description: '每张 1 或 9：+30 底分，+1 倍' },
  hoarder: { id: 'hoarder', name: '守财猫', rarity: 'common', cost: 5, description: '每留 2 积分：+6 底分（上限 +90）' },
  clay: { id: 'clay', name: '青瓦印', rarity: 'rare', cost: 6, description: '刻子/四同杠/三带二：×1.5 倍' },
  silk: { id: 'silk', name: '一色绸', rarity: 'rare', cost: 6, description: '选牌全为同一花色：+4 倍，×1.4 倍' },
  chainMaster: { id: 'chainMaster', name: '连庄符', rarity: 'rare', cost: 6, description: '触发「连势」（换不同大类牌型出牌）时：×1.6 倍' },
  lastStand: { id: 'lastStand', name: '压轴戏', rarity: 'rare', cost: 6, description: '本局最后一次出牌：+6 倍，×1.5 倍' },
  fullHand: { id: 'fullHand', name: '满堂红', rarity: 'rare', cost: 6, description: '打出满 5 张牌时：+50 底分，×1.5 倍' },
  gambler: { id: 'gambler', name: '好运签', rarity: 'rare', cost: 6, description: '每张加摸的「手气牌」：+1 倍且额外 ×1.25 倍' },
  shiny: { id: 'shiny', name: '翡翠匠', rarity: 'legendary', cost: 8, description: '每张点化牌（金/朱/翠）：×1.4 倍' },
  grandmaster: { id: 'grandmaster', name: '花开半夏', rarity: 'legendary', cost: 9, description: '所有牌型：+40 底分，×1.8 倍' },
  cutSuit: { id: 'cutSuit', name: '断门令', rarity: 'rare', cost: 6, deckRules: true, description: '牌库每永久移除 6 张，+2 倍' },
  holdTerminal: { id: 'holdTerminal', name: '幺九坐镇', rarity: 'rare', cost: 6, deckRules: true, description: '手中每留一张 1 或 9：×1.2 倍' },
  replay258: { id: 'replay258', name: '将星印', rarity: 'rare', cost: 7, deckRules: true, description: '每张打出的 2、5、8 额外计一次牌面与点化' },
  treasure258: { id: 'treasure258', name: '聚宝将', rarity: 'common', cost: 5, deckRules: true, description: '出牌全为 2、5、8：×1.8 倍，获得 2 积分' },
  tea: { id: 'tea', name: '茶馆老客', rarity: 'rare', cost: 6, deckRules: true, description: '每次连势使之后的出牌永久 +1.5 倍' },
  bloom: { id: 'bloom', name: '杠上开花', rarity: 'rare', cost: 6, deckRules: true, description: '每打出一次刻子或四同杠，之后的倍率系数增加 0.25' },
  scrap: { id: 'scrap', name: '废牌生金', rarity: 'common', cost: 5, deckRules: true, description: '普通换牌时弃掉对子或幺九，永久 +15 底分' },
  wind: { id: 'wind', name: '借东风', rarity: 'rare', cost: 6, deckRules: true, description: '付费加摸附带临时朱砂。用最后一手过关时返还本关加摸费用' },
  noDiscards: { id: 'noDiscards', name: '破釜沉舟', rarity: 'rare', cost: 6, deckRules: true, description: '换牌次数用完时，×1.8 倍' },
  wildcard: { id: 'wildcard', name: '听用', rarity: 'legendary', cost: 9, deckRules: true, late: true, description: '每关指定一种听用牌，每手可用其中一张替任意牌成牌' },
  smallHu: { id: 'smallHu', name: '五张小胡', rarity: 'rare', cost: 7, deckRules: true, late: true, description: '一副面子和一对将也可按平胡评估' },
  gapRun: { id: 'gapRun', name: '隔山顺', rarity: 'rare', cost: 7, deckRules: true, late: true, description: '同门每隔一点的三张牌也能组顺子或作为胡牌面子' },
};

export const TAROTS = {
  gild: { id: 'gild', name: '点金符', cost: 3, enhance: 'gold', count: 3, description: '随机点化 3 张牌为金边牌（底分加 30）' },
  crimson: { id: 'crimson', name: '朱砂符', cost: 4, enhance: 'ruby', count: 2, description: '随机点化 2 张牌为朱砂牌（倍数加 4）' },
  emerald: { id: 'emerald', name: '翡翠符', cost: 5, enhance: 'jade', count: 2, description: '随机点化 2 张牌为翡翠牌（倍数 ×1.5）' },
  fortune: { id: 'fortune', name: '招财符', cost: 2, grantGold: 6, description: '立刻收获 6 积分（净赚 4 积分）' },
  banish: { id: 'banish', name: '绝门符', cost: 5, edit: 'banish', description: '指定一门，随机移除 6 张。本场至少保留 11 张牌' },
  dye: { id: 'dye', name: '换花符', cost: 5, edit: 'dye', description: '从候选实体牌中选 3 张改成指定花色，点数和点化保留' },
  bone: { id: 'bone', name: '刻骨符', cost: 6, edit: 'copy', description: '选 2 张候选实体牌改为指定牌种，保留原点化' },
  bamboo: { id: 'bamboo', name: '竹韵符', cost: 5, edit: 'enhance', enhance: 'bamboo', description: '随机选一种牌，将牌库中同种的实体牌全部点化为竹韵' },
};

export const PLANET_COST = 3;

// 小铺牌灵：花积分买断本局的一段手感，不占增益栏，也不参与计分顺序。
export const PROPS = {
  extraDiscard: {
    id: 'extraDiscard', name: '多换一手', cost: 10, kind: 'discard', cap: 3,
    description: '买一件叠一次，买下当关立刻多一次，之后每关沿用。',
  },
  extraHand: {
    id: 'extraHand', name: '多抓一张', cost: 20, kind: 'hand', cap: 2,
    description: '买一件叠一张，最多补到 13 张（手牌上限仍是 14 张）。',
  },
};
export const propCountFor = (props, id) => Math.max(0, Math.min(PROPS[id]?.cap ?? 0, props?.[id] ?? 0));
export const propEffectText = (id, count = 1) => {
  if (id === 'extraDiscard') return `当前每关可换牌 ${DISCARDS_PER_ROUND + count} 次`;
  if (id === 'extraHand') return `本局起手与补牌 ${STARTING_HAND + count} 张`;
  return '';
};

// 同分时，按此表靠后的牌型结算。
export const MELDS = [
  { id: 'pair', name: '对子', family: '对子', base: 15, multiplier: 1, levelChips: 15, levelMult: 1, description: '两张完全相同' },
  { id: 'sequence', name: '顺子', family: '连张', base: 25, multiplier: 2, levelChips: 20, levelMult: 1, description: '同花色连续三张' },
  { id: 'twoPair', name: '两对', family: '对子', base: 30, multiplier: 2, levelChips: 20, levelMult: 1, description: '两组不同的对子' },
  { id: 'triple', name: '刻子', family: '同牌', base: 35, multiplier: 3, levelChips: 25, levelMult: 2, description: '三张完全相同' },
  { id: 'fourRun', name: '四连顺', family: '连张', base: 40, multiplier: 3, levelChips: 25, levelMult: 2, description: '同花色连续四张' },
  { id: 'linkedPair', name: '连对', family: '对子', base: 45, multiplier: 4, levelChips: 30, levelMult: 2, description: '同花色相邻两对' },
  { id: 'house', name: '三带二', family: '复合', base: 50, multiplier: 4, levelChips: 30, levelMult: 2, description: '刻子加一个不同的对子' },
  { id: 'quad', name: '四同杠', family: '同牌', base: 60, multiplier: 5, levelChips: 35, levelMult: 3, description: '四张完全相同' },
  { id: 'long', name: '长顺', family: '连张', base: 65, multiplier: 5, levelChips: 35, levelMult: 3, description: '同花色连续五张' },
  { id: 'pureHouse', name: '清一色三带二', family: '复合', base: 75, multiplier: 6, levelChips: 40, levelMult: 3, description: '刻子和对子同花色' },
  { id: 'pingHu', name: '平胡', family: '川麻胡牌', base: 45, multiplier: 3, levelChips: 25, levelMult: 2, description: '8/11/14 张标准面子+将胡牌' },
  { id: 'duiDuiHu', name: '对对胡', family: '川麻胡牌', base: 60, multiplier: 4, levelChips: 30, levelMult: 2, description: '8/11/14 张全刻子+将牌' },
  { id: 'sevenPairs', name: '七对', family: '川麻胡牌', base: 80, multiplier: 5, levelChips: 40, levelMult: 3, description: '14 张七组对子' },
  { id: 'qingYiSe', name: '清一色', family: '川麻胡牌', base: 70, multiplier: 5, levelChips: 35, levelMult: 3, description: '8/11/14 张同花色胡牌' },
  { id: 'daiYaoJiu', name: '带幺九', family: '川麻胡牌', base: 75, multiplier: 5, levelChips: 40, levelMult: 3, description: '8/11/14 张每组面子与将皆含 1 或 9' },
  { id: 'jiangDui', name: '将对', family: '川麻胡牌', base: 85, multiplier: 6, levelChips: 45, levelMult: 3, description: '8/11/14 张全为 2/5/8 的对对胡' },
  { id: 'qingDui', name: '清对', family: '川麻胡牌', base: 90, multiplier: 7, levelChips: 45, levelMult: 4, description: '8/11/14 张清一色对对胡' },
  { id: 'longQiDui', name: '龙七对', family: '川麻胡牌', base: 105, multiplier: 7, levelChips: 50, levelMult: 4, description: '14 张七对且含四张同牌（带根）' },
  { id: 'qingQiDui', name: '清七对', family: '川麻胡牌', base: 115, multiplier: 8, levelChips: 55, levelMult: 4, description: '14 张同花色七对' },
  { id: 'qingYaoJiu', name: '清幺九', family: '川麻胡牌', base: 110, multiplier: 8, levelChips: 55, levelMult: 4, description: '8/11/14 张全由 1 或 9 组成胡牌' },
  { id: 'jiangQiDui', name: '将七对', family: '川麻胡牌', base: 120, multiplier: 9, levelChips: 60, levelMult: 4, description: '14 张全为 2/5/8 的七对' },
  { id: 'qingLongQiDui', name: '清龙七对', family: '川麻胡牌', base: 140, multiplier: 11, levelChips: 70, levelMult: 5, description: '14 张同花色龙七对' },
];

// v8 的牌局按旧分值重放，避免跨版本后跨关时机改变。
const BALANCED_MELD_SCORES = {
  triple: [45, 3],
  linkedPair: [50, 4],
  house: [55, 4],
  quad: [90, 6],
  long: [60, 4],
  pingHu: [60, 5],
  duiDuiHu: [105, 8],
  sevenPairs: [110, 8],
  qingYiSe: [90, 6],
  daiYaoJiu: [95, 7],
  jiangDui: [130, 10],
  qingDui: [120, 9],
  longQiDui: [145, 10],
  qingQiDui: [155, 11],
  qingYaoJiu: [145, 11],
  jiangQiDui: [175, 12],
  qingLongQiDui: [190, 14],
};

export const MELD_BY_ID = Object.fromEntries(MELDS.map(meld => [meld.id, meld]));
const SEVEN_PAIR_TYPES = new Set(['sevenPairs', 'longQiDui', 'qingQiDui', 'jiangQiDui', 'qingLongQiDui']);
const DOUBLE_ROOT_TYPES = new Set(['longQiDui', 'qingLongQiDui']);
const TRIPLE_HU_TYPES = new Set(['duiDuiHu', 'qingDui', 'jiangDui']);
const COMMON_HU_TYPES = new Set(['pingHu', 'duiDuiHu', 'qingYiSe']);
export function planetIdFor(id, rulesVersion) {
  if (!hasDeckRules(rulesVersion) || MELD_BY_ID[id]?.family !== '川麻胡牌') return id;
  if (SEVEN_PAIR_TYPES.has(id)) return 'sevenPairs';
  return COMMON_HU_TYPES.has(id) ? 'pingHu' : 'daiYaoJiu';
}
export function planetName(id, rulesVersion) {
  if (!hasDeckRules(rulesVersion)) return MELD_BY_ID[id].name;
  return ({ pingHu: '平胡系', sevenPairs: '七对系', daiYaoJiu: '大番胡系' })[id] ?? MELD_BY_ID[id].name;
}

export const tileSuit = kind => Math.floor(kind / 9);
export const tileRank = kind => kind % 9 + 1;
export const tileName = kind => `${tileRank(kind)}${SUITS[tileSuit(kind)]}`;
export const tileKind = id => Math.floor(id / 4);
export const isSingleSuit = tiles => tiles.length > 0 && tiles.every(tile => tileSuit(tile.kind) === tileSuit(tiles[0].kind));
export const jokerSellValue = id => Math.max(1, Math.ceil((JOKERS[id]?.cost ?? 2) / 2));

export function meldStats(id, levels = {}, rulesVersion, tileCount) {
  const meld = MELD_BY_ID[id];
  const level = Math.max(1, levels[planetIdFor(id, rulesVersion)] ?? 1);
  const balanced = id === 'pingHu' && tileCount === 5 ? [50, 4] : BALANCED_MELD_SCORES[id];
  const [base, multiplier] = (hasBalancedRules(rulesVersion) ? balanced : undefined) ?? [meld.base, meld.multiplier];
  return {
    level,
    chips: base + (level - 1) * meld.levelChips,
    mult: multiplier + (level - 1) * meld.levelMult,
  };
}

function isSealedByBoss(kind, boss) {
  const suit = tileSuit(kind);
  return (boss === 'sealWan' && suit === 0) || (boss === 'sealTong' && suit === 1) || (boss === 'sealTiao' && suit === 2);
}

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

function analyzeSichuanHu(kinds, { smallHu, gapRun, deckRules, checkTwoRuns }) {
  const len = kinds.length;
  if (len !== 8 && len !== 11 && len !== 14 && !(len === 5 && smallHu)) return null;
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
  const roots = counts.filter(c => deckRules ? c >= 4 : c === 4).length;
  const sevenPairs = len === 14 && counts.every(c => c % 2 === 0 && (deckRules || c <= 4));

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
  if (!hasDeckRules(context.rulesVersion) || !context.jokers?.includes('wildcard') || context.wildKind == null) return best;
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
    boss = null, huBlocked = false, lastMeldId = null, rulesVersion, talentHuChips = 0,
    selfDrawAvailable = false, selfDrawTileId } = context;
  const eightRounds = isEightRoundRules(rulesVersion);
  const deckRules = hasDeckRules(rulesVersion);
  const gapRun = deckRules && jokers.includes('gapRun');
  if (boss === 'minThree' && tiles.length < 3) return null;
  const includesDraw = hasSelfDraw(rulesVersion) && selfDrawAvailable && selfDrawTileId != null
    && tiles.some(tile => tile.id === selfDrawTileId);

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
  const house = kinds.length === 5 && counts.size === 2 && countValues.includes(3);
  const balancedScores = hasBalancedRules(rulesVersion);
  const hu = huBlocked ? null : analyzeSichuanHu(kinds, {
    gapRun, deckRules, smallHu: deckRules && jokers.includes('smallHu'),
    checkTwoRuns: balancedScores && jokers.includes('ginkgo'),
  });
  const huWithTwoPairKinds = balancedScores && hu && tiles.length >= 8 && jokers.includes('double')
    && countValues.filter(count => count >= 2).length >= 2;
  const matches = {
    pair: kinds.length === 2 && same,
    sequence: (kinds.length === 3 && consecutive) || staggered,
    twoPair,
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
  let enhanceAddMult = 0;
  let enhanceXMult = 1;
  const is258 = kind => [2, 5, 8].includes(tileRank(kind));
  const repeats258 = deckRules && jokers.includes('replay258');
  for (const tile of tiles) {
    const rank = tileRank(tile.kind);
    const repeats = repeats258 && is258(tile.kind) ? 2 : 1;
    if (!isSealedByBoss(tile.kind, boss)) {
      tileRankSum += rank * repeats;
      tileChips += rank * 2 * repeats;
    }
    if (tile.paid) paidCount += 1;
    if (tile.enhance === 'gold') { enhancedCount += 1; enhanceAddChips += ENHANCEMENTS.gold.chips * repeats; }
    else if (tile.enhance === 'ruby') { enhancedCount += 1; enhanceAddMult += ENHANCEMENTS.ruby.addMult * repeats; }
    else if (tile.enhance === 'jade') { enhancedCount += 1; enhanceXMult *= ENHANCEMENTS.jade.multiply ** repeats; }
    else if (tile.enhance === 'bamboo') enhancedCount += 1;
    if (tile.tempRuby) {
      if (!tile.enhance) enhancedCount += 1;
      enhanceAddMult += ENHANCEMENTS.ruby.addMult * repeats;
    }
  }
  const isTerminal = kind => tileRank(kind) === 1 || tileRank(kind) === 9;
  const terminals = tiles.filter(tile => isTerminal(tile.kind)).length;
  const selected = deckRules ? new Set(tiles.map(tile => tile.id)) : null;
  const kept = deckRules ? (context.hand ?? []).filter(tile => !selected.has(tile.id)) : [];
  const bambooCount = kept.filter(tile => tile.enhance === 'bamboo').length;
  const heldTerminal = jokers.includes('holdTerminal') ? kept.filter(tile => isTerminal(tile.kind)).length : 0;

  let best = null;
  for (const meld of MELDS) {
    if (!matches[meld.id]) continue;
    const stats = meldStats(meld.id, levels, rulesVersion, tiles.length);
    let chips = stats.chips + tileChips + enhanceAddChips + paidCount * PAID_TILE_CHIPS;
    let mult = stats.mult + enhanceAddMult + paidCount * PAID_TILE_MULT;
    const chipParts = [`${meld.name} ${stats.chips}`];
    if (tileChips) chipParts.push(`点数 ${tileRankSum}×2(${tileChips})`);
    const multParts = [`${meld.name} ${stats.mult}`];
    const triggers = [];
    const talentChips = hasTalents(rulesVersion) && (hasNewEconomy(rulesVersion) || tiles.length >= 11)
      && meld.family === '川麻胡牌'
      ? talentHuChips : 0;
    if (talentChips) {
      const name = hasNewEconomy(rulesVersion) ? TALENTS.hu.name : '大胡天赋';
      chips += talentChips;
      chipParts.push(`${name}(${talentChips})`);
      triggers.push(`${name} +${talentChips} 底分`);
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
    if (enhanceAddMult) {
      multParts.push(`朱砂(${enhanceAddMult})`);
      triggers.push(`朱砂牌 ${enhanceAddMult}倍`);
    }
    if (enhanceXMult > 1) {
      const xText = `×${Number(enhanceXMult.toFixed(2))}`;
      mult *= enhanceXMult;
      multParts.push(`翡翠(${xText})`);
      triggers.push(`翡翠牌 ${xText}`);
    }
    if (bambooCount) {
      const factor = ENHANCEMENTS.bamboo.holdMultiply ** bambooCount;
      mult *= factor;
      multParts.push(`竹韵留牌(×${Number(factor.toFixed(3))})`);
    }

    const chain = Boolean(lastFamily && lastFamily !== meld.family);
    if (chain) {
      mult += 2;
      multParts.push('连势·换类(2)');
      triggers.push('连势·换类 2倍');
    }
    const extraRoots = eightRounds
      ? (hu?.roots ?? 0) - Number(DOUBLE_ROOT_TYPES.has(meld.id))
      : (meld.id.includes('Long') ? 0 : hu?.roots ?? 0);
    if (meld.family === '川麻胡牌' && extraRoots > 0) {
      mult += extraRoots * 2;
      multParts.push(`带根(${extraRoots * 2})`);
      triggers.push(`带${extraRoots}根 ${extraRoots * 2}倍`);
    }
    if (meld.family === '川麻胡牌' && tiles.length >= 11) {
      const sizeChips = tiles.length === 14 ? 55 : 25;
      const sizeMult = tiles.length === 14 ? 4 : 2;
      chips += sizeChips;
      mult += sizeMult;
      chipParts.push(`${tiles.length}张大胡(${sizeChips})`);
      multParts.push(`${tiles.length}张大胡(${sizeMult})`);
      triggers.push(`${tiles.length}张大胡 ${sizeChips}底 ${sizeMult}倍`);
    }

    // 胡牌里的顺子和对子也能触发增益，整手各只结算一次。
    const isHu = meld.family === '川麻胡牌';
    const doubleHu = isHu && huWithTwoPairKinds;
    // 增益按持有顺序依次触发：先加底分/倍数，再叠乘倍数。
    for (const id of jokers) {
      const joker = JOKERS[id];
      if (!joker) continue;
      if (id === 'ginkgo' && (meld.family === '连张' || (isHu && hu?.twoRuns))) {
        chips += 50; mult += 2;
        chipParts.push(`${joker.name}(50)`); multParts.push(`${joker.name}(2)`);
        triggers.push(`${joker.name} 50底 2倍`);
      } else if (id === 'double' && (doubleHu || meld.family === '对子' || (eightRounds && SEVEN_PAIR_TYPES.has(meld.id)))) {
        const bonus = doubleHu ? 4 : 3;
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
      } else if (id === 'hoarder' && gold >= 2) {
        const bonus = Math.min(90, Math.floor(gold / 2) * 6);
        chips += bonus;
        chipParts.push(`${joker.name}(${bonus})`);
        triggers.push(`${joker.name} ${bonus}底`);
      } else if (id === 'clay' && (meld.family === '同牌' || meld.family === '复合' || (eightRounds && TRIPLE_HU_TYPES.has(meld.id)))) {
        mult *= 1.5;
        multParts.push(`${joker.name}(×1.5)`);
        triggers.push(`${joker.name} ×1.5`);
      } else if (id === 'silk' && physicalSuits === 1) {
        mult = (mult + 4) * 1.4;
        multParts.push(`${joker.name}(4, ×1.4)`);
        triggers.push(`${joker.name} 4倍×1.4`);
      } else if (id === 'chainMaster' && chain) {
        mult *= 1.6;
        multParts.push(`${joker.name}(×1.6)`);
        triggers.push(`${joker.name} ×1.6`);
      } else if (id === 'lastStand' && playsLeft === 1) {
        mult = (mult + 6) * 1.5;
        multParts.push(`${joker.name}(6, ×1.5)`);
        triggers.push(`${joker.name} 6倍×1.5`);
      } else if (id === 'fullHand' && tiles.length === 5) {
        chips += 50; mult *= 1.5;
        chipParts.push(`${joker.name}(50)`); multParts.push(`${joker.name}(×1.5)`);
        triggers.push(`${joker.name} 50底×1.5`);
      } else if (id === 'gambler' && paidCount > 0) {
        const factor = Number((1.25 ** paidCount).toFixed(2));
        mult = (mult + paidCount) * factor;
        multParts.push(`${joker.name}(${paidCount}, ×${factor})`);
        triggers.push(`${joker.name} ${paidCount}倍×${factor}`);
      } else if (id === 'shiny' && enhancedCount > 0) {
        const factor = Number((1.4 ** enhancedCount).toFixed(2));
        mult *= factor;
        multParts.push(`${joker.name}(×${factor})`);
        triggers.push(`${joker.name} ×${factor}`);
      } else if (id === 'grandmaster') {
        chips += 40; mult *= 1.8;
        chipParts.push(`${joker.name}(40)`); multParts.push(`${joker.name}(×1.8)`);
        triggers.push(`${joker.name} 40底×1.8`);
      } else if (deckRules) {
        const growth = context.jokerGrowth?.[id] ?? 0;
        let extraChips = 0;
        let extraMult = 0;
        let factor = 1;
        if (id === 'cutSuit') extraMult = 2 * Math.floor((context.removedCount ?? 0) / 6);
        if (id === 'holdTerminal') factor = 1.2 ** heldTerminal;
        if (id === 'treasure258' && tiles.every(tile => is258(tile.kind))) factor = 1.8;
        if (id === 'tea') extraMult = growth * 1.5;
        if (id === 'bloom') factor = 1 + growth * 0.25;
        if (id === 'scrap') extraChips = growth * 15;
        if (id === 'noDiscards' && context.discards === 0) factor = 1.8;
        chips += extraChips;
        mult = (mult + extraMult) * factor;
        if (extraChips) chipParts.push(`${joker.name}(${extraChips})`);
        if (extraMult || factor !== 1) multParts.push(`${joker.name}(${extraMult || `×${Number(factor.toFixed(3))}`})`);
      }
    }

    const repeatFactor = boss === 'repeatMeld' && meld.id === lastMeldId ? 0.8 : 1;
    const rawScore = chips * mult * repeatFactor;
    const baseScore = Math.round(rawScore);
    const selfDraw = includesDraw && meld.family === '川麻胡牌';
    const uncappedScore = selfDraw ? Math.round(rawScore * selfDrawMultiplierFor(rulesVersion)) : baseScore;
    const score = rulesVersion === SELF_DRAW_RULES ? Math.min(uncappedScore, baseScore + SELF_DRAW_BONUS_CAP) : uncappedScore;
    if (!best || score >= best.score) {
      best = {
        id: meld.id, name: meld.name, family: meld.family, level: stats.level,
        chips: Math.round(chips), multiplier: Number(mult.toFixed(1)), actualMultiplier: mult,
        chipParts, multParts, triggers, chain, score, repeatFactor, ...(talentChips > 0 && { talentChips }),
        ...(selfDraw && { selfDrawBonus: score - baseScore, selfDrawCapped: score < uncappedScore }),
      };
    }
  }
  return best;
}

export function waitingTiles(selected, counts, context = {}, enhanced = {}, { paid = false } = {}) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const matches = [];
  const len = selected.length;
  if ((len >= 1 && len <= 4) || len === 7 || len === 10 || len === 13) {
    for (const [kind, count] of counts.entries()) {
      if (!count) continue;
      const variants = enhanced[kind] ?? [];
      const tiles = variants.length < count ? [...variants, { kind }] : variants;
      // 等张只展示牌种，临时编号用于模拟刚摸到的实体牌。
      const drawContext = { ...context, selfDrawTileId: -1 };
      const tempRuby = paid && hasDeckRules(context.rulesVersion) && context.jokers?.includes('wind');
      const scores = tiles.map(tile => evaluateMeld([...selected, { ...tile, id: -1, paid, tempRuby }], drawContext)).filter(Boolean);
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
  const searchLengths = lengths ?? (context.jokers?.includes('smallHu') ? [13, 10, 7, 4] : [13, 10, 7]);
  const selected = [];
  const seen = new Set();
  function* collect(start, length) {
    if (selected.length === length) {
      const signature = selected.map(tile => [tile.kind, tile.enhance ?? '', Boolean(tile.paid), Boolean(tile.tempRuby)].join(':'))
        .sort().join('|');
      if (seen.has(signature)) { yield null; return; }
      seen.add(signature);
      const waiting = waitingTiles(selected, counts, context, enhanced, { paid });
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
    && !(hasDeckRules(context.rulesVersion) && context.jokers?.includes('wildcard')))) return null;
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
  if (huOnly || isEightRoundRules(context.rulesVersion)) {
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
    const huLengths = hasDrawChoice(context.rulesVersion) && context.jokers?.includes('smallHu')
      ? [5, 8, 11, 14] : [8, 11, 14];
    const lengths = huOnly ? huLengths : context.huBlocked ? [2, 3, 4, 5] : [2, 3, 4, 5, 8, 11, 14];
    for (const length of lengths) {
      if (length <= hand.length) combinations(0, length);
    }
    return best;
  }
  const byKind = new Map();
  for (const tile of hand) {
    const group = byKind.get(tile.kind);
    if (group) group.push(tile);
    else byKind.set(tile.kind, [tile]);
  }
  const rankEnhance = enhance => (enhance === 'jade' ? 3 : enhance === 'ruby' ? 2 : enhance === 'gold' ? 1 : 0);
  for (const group of byKind.values()) {
    group.sort((a, b) => rankEnhance(b.enhance) - rankEnhance(a.enhance) || Number(Boolean(b.paid)) - Number(Boolean(a.paid)) || a.id - b.id);
  }
  const pairs = [];
  const triples = [];
  for (const group of byKind.values()) {
    if (group.length >= 2) {
      pairs.push(group.slice(0, 2));
      consider(group.slice(0, 2));
    }
    if (group.length >= 3) {
      triples.push(group.slice(0, 3));
      consider(group.slice(0, 3));
    }
    if (group.length >= 4) consider(group.slice(0, 4));
  }
  for (let i = 0; i < pairs.length; i += 1) {
    for (let j = i + 1; j < pairs.length; j += 1) {
      consider([...pairs[i], ...pairs[j]]);
    }
  }
  for (const triple of triples) {
    for (const pair of pairs) {
      if (pair[0].kind !== triple[0].kind) consider([...triple, ...pair]);
    }
  }
  for (let suit = 0; suit < SUITS.length; suit += 1) {
    const base = suit * 9;
    for (let start = 0; start <= 6; start += 1) {
      const run = [];
      for (let len = 0; start + len < 9 && len < 5; len += 1) {
        const group = byKind.get(base + start + len);
        if (!group) break;
        run.push(group[0]);
        if (run.length >= 3) consider([...run]);
      }
    }
  }
  // 检查整手或舍弃 1–2 张零牌后的 8/11/14 张川麻胡牌
  if (hand.length === 8 || hand.length === 11 || hand.length === 14) {
    consider(hand);
  } else if (hand.length === 9 || hand.length === 12) {
    for (let i = 0; i < hand.length; i += 1) consider(hand.filter((_, idx) => idx !== i));
  } else if (hand.length === 10 || hand.length === 13) {
    for (let i = 0; i < hand.length; i += 1) {
      for (let j = i + 1; j < hand.length; j += 1) {
        consider(hand.filter((_, idx) => idx !== i && idx !== j));
      }
    }
  }
  return best;
}

export function calculateReward(points, cleared) {
  const bonuses = [0, 1, 3, 6, 14, 24];
  const index = Math.max(0, Math.min(cleared, BLINDS.length));
  if (index === 0) return 0;
  return Math.min(Math.floor(points / 180) + bonuses[index], 150);
}

export function rewardFor(run) {
  if (!isEightRoundRules(run.rulesVersion)) return calculateReward(run.points, run.cleared);
  if (hasNewEconomy(run.rulesVersion)) {
    const base = [0, 2, 6, 12, 22, 34, 48, 64, 80][run.cleared];
    const excess = run.roundResults.reduce((sum, { score, target }) => sum + (score - target) / target, 0);
    // 各关按目标归一化，前期的超额也有价值，极高分之后放缓返币增长。
    const bonus = Math.min(excess, 5) * 8 + Math.max(0, excess - 5) * 5;
    const clearedAll = run.cleared === EIGHT_BLINDS.length;
    const atCheckpoint = run.cleared === CHECKPOINT && run.phase === 'shop';
    const dividend = clearedAll || atCheckpoint ? run.talentLevels?.dividend ?? 0 : 0;
    return Math.min(200, base + (clearedAll ? 15 : 0) + Math.floor(bonus * (10 + dividend) / 10));
  }
  const base = [0, 1, 4, 10, 20, 27, 35, 44, 55][run.cleared];
  const bonus = run.roundResults.reduce((sum, { score, target }) => sum + Math.floor((score - target) * 4 / target), 0);
  return Math.min(150, base + bonus);
}
