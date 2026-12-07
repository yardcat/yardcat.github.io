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
export const CURRENT_RULES = SELF_DRAW_RULES;
export const ELITE_TARGET = 2640;
export const CHECKPOINT = 5;

export const hasTalents = rulesVersion => rulesVersion === TALENT_RULES || rulesVersion === SELF_DRAW_RULES;
export const isEightRoundRules = rulesVersion => rulesVersion === EIGHT_ROUND_RULES || hasTalents(rulesVersion);
export const SELF_DRAW_MULTIPLIER = 1.15;
export const SELF_DRAW_BONUS_CAP = 120;
export const TALENT_COSTS = [60, 100, 160];
export const TALENT_DISCARD_ROUNDS = [4, 6, 7];
export const TALENT_HU_CHIPS = [0, 10, 18, 25];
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
    name: '大胡加底分',
    description: '从第三关起，每关第一次打出 11 或 14 张胡牌时增加底分。',
    tiers: TALENT_HU_CHIPS.slice(1).map(chips => `本关首手 11 或 14 张胡牌加 ${chips} 底分。`),
  },
};

export function normalizeTalentLevels(levels) {
  return Object.fromEntries(Object.keys(TALENTS).map(id => {
    const level = levels?.[id];
    return [id, Number.isInteger(level) && level >= 0 && level <= TALENT_COSTS.length ? level : 0];
  }));
}

export function talentRewardFor(run) {
  if (!hasTalents(run.rulesVersion)) return null;
  const base = [0, 0, 1, 2, 3, 4, 5, 6, 8][run.cleared];
  const bonus = base ? Math.min(3, Math.floor(run.gold / 5)) : 0;
  return { base, bonus, total: base + bonus };
}

export const extraDrawCost = (roundDraws = 0) => DRAW_COSTS[Math.min(Math.max(0, roundDraws), DRAW_COSTS.length - 1)];

export const ENHANCEMENTS = {
  gold: { id: 'gold', name: '金边牌', tag: '金', description: '计分时底分加 30' },
  ruby: { id: 'ruby', name: '朱砂牌', tag: '朱', description: '计分时倍数加 4' },
  jade: { id: 'jade', name: '翡翠牌', tag: '翠', description: '计分时倍数 ×1.5' },
};

export const BOSS_MODIFIERS = {
  sealWan: { id: 'sealWan', name: '万字静默', description: '本局万字不计牌面底分（仍可组牌型）' },
  sealTong: { id: 'sealTong', name: '筒子静默', description: '本局筒子不计牌面底分（仍可组牌型）' },
  sealTiao: { id: 'sealTiao', name: '条子静默', description: '本局条子不计牌面底分（仍可组牌型）' },
  fewDiscards: { id: 'fewDiscards', name: '惜牌令', description: '本局免费换牌次数减为 1 次' },
  minThree: { id: 'minThree', name: '重手令', description: '本局每次出牌至少选择 3 张牌' },
  missingSuit: { id: 'missingSuit', name: '定缺', description: '先换三张或跳过，再定缺。清掉手里所有缺门牌才能胡牌和亮听' },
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

export const blindsFor = rulesVersion => isEightRoundRules(rulesVersion) ? EIGHT_BLINDS : BLINDS;

export const JOKERS = {
  ginkgo: { id: 'ginkgo', name: '银杏签', rarity: 'common', cost: 4, description: '顺子/四连顺/长顺：+50 底分，+2 倍' },
  double: { id: 'double', name: '双喜结', rarity: 'common', cost: 4, description: '对子/两对/连对：+40 底分，+3 倍' },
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
};

export const TAROTS = {
  gild: { id: 'gild', name: '点金符', cost: 3, enhance: 'gold', count: 3, description: '随机点化 3 张牌为金边牌（底分加 30）' },
  crimson: { id: 'crimson', name: '朱砂符', cost: 4, enhance: 'ruby', count: 2, description: '随机点化 2 张牌为朱砂牌（倍数加 4）' },
  emerald: { id: 'emerald', name: '翡翠符', cost: 5, enhance: 'jade', count: 2, description: '随机点化 2 张牌为翡翠牌（倍数 ×1.5）' },
  fortune: { id: 'fortune', name: '招财符', cost: 2, grantGold: 6, description: '立刻收获 6 积分（净赚 4 积分）' },
};

export const PLANET_COST = 3;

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

export const MELD_BY_ID = Object.fromEntries(MELDS.map(meld => [meld.id, meld]));
const SEVEN_PAIR_TYPES = new Set(['sevenPairs', 'longQiDui', 'qingQiDui', 'jiangQiDui', 'qingLongQiDui']);
const DOUBLE_ROOT_TYPES = new Set(['longQiDui', 'qingLongQiDui']);
const TRIPLE_HU_TYPES = new Set(['duiDuiHu', 'qingDui', 'jiangDui']);

export const tileSuit = kind => Math.floor(kind / 9);
export const tileRank = kind => kind % 9 + 1;
export const tileName = kind => `${tileRank(kind)}${SUITS[tileSuit(kind)]}`;
export const tileKind = id => Math.floor(id / 4);
export const isSingleSuit = tiles => tiles.length > 0 && tiles.every(tile => tileSuit(tile.kind) === tileSuit(tiles[0].kind));
export const jokerSellValue = id => Math.max(1, Math.ceil((JOKERS[id]?.cost ?? 2) / 2));

export function meldStats(id, levels = {}) {
  const meld = MELD_BY_ID[id];
  const level = Math.max(1, levels[id] ?? 1);
  return {
    level,
    chips: meld.base + (level - 1) * meld.levelChips,
    mult: meld.multiplier + (level - 1) * meld.levelMult,
  };
}

function isSealedByBoss(kind, boss) {
  const suit = tileSuit(kind);
  return (boss === 'sealWan' && suit === 0) || (boss === 'sealTong' && suit === 1) || (boss === 'sealTiao' && suit === 2);
}

function canPartitionMelds(counts, { onlyTriples = false, requireTerminal = false } = {}) {
  const first = counts.findIndex(count => count > 0);
  if (first === -1) return true;
  const rank = tileRank(first);
  const isTerm = rank === 1 || rank === 9;
  if (counts[first] >= 3 && (!requireTerminal || isTerm)) {
    counts[first] -= 3;
    const ok = canPartitionMelds(counts, { onlyTriples, requireTerminal });
    counts[first] += 3;
    if (ok) return true;
  }
  if (!onlyTriples && rank <= 7 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    if (!requireTerminal || rank === 1 || rank === 7) {
      counts[first] -= 1;
      counts[first + 1] -= 1;
      counts[first + 2] -= 1;
      const ok = canPartitionMelds(counts, { onlyTriples, requireTerminal });
      counts[first] += 1;
      counts[first + 1] += 1;
      counts[first + 2] += 1;
      if (ok) return true;
    }
  }
  return false;
}

function analyzeSichuanHu(kinds) {
  const len = kinds.length;
  if (len !== 8 && len !== 11 && len !== 14) return null;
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
  const roots = counts.filter(c => c === 4).length;
  const sevenPairs = len === 14 && counts.every(c => c === 0 || c === 2 || c === 4);

  let standard = false;
  let allTriples = false;
  let allTerminalMelds = false;
  for (let pair = 0; pair < 27; pair += 1) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    if (canPartitionMelds(counts)) {
      standard = true;
      if (canPartitionMelds(counts, { onlyTriples: true })) allTriples = true;
      const r = tileRank(pair);
      if ((r === 1 || r === 9) && canPartitionMelds(counts, { requireTerminal: true })) allTerminalMelds = true;
    }
    counts[pair] += 2;
  }

  if (!sevenPairs && !standard) return null;
  return {
    sevenPairs,
    longQiDui: sevenPairs && roots > 0,
    qingQiDui: sevenPairs && suits === 1,
    qingLongQiDui: sevenPairs && roots > 0 && suits === 1,
    jiangQiDui: sevenPairs && all258,
    standard,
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
  if (tiles.length < 2 || tiles.length > HAND_LIMIT) return null;
  const { jokers = [], levels = {}, lastFamily = null, gold = 0, playsLeft = PLAYS_PER_ROUND,
    boss = null, huBlocked = false, lastMeldId = null, rulesVersion, talentHuChips = 0,
    selfDrawAvailable = false, selfDrawTileId } = context;
  const eightRounds = isEightRoundRules(rulesVersion);
  if (boss === 'minThree' && tiles.length < 3) return null;
  const includesDraw = rulesVersion === SELF_DRAW_RULES && selfDrawAvailable && selfDrawTileId != null
    && tiles.some(tile => tile.id === selfDrawTileId);

  const kinds = tiles.map(tile => tile.kind).sort((a, b) => a - b);
  const suits = new Set(kinds.map(tileSuit)).size;
  const counts = new Map();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const uniqueKinds = [...counts.keys()];
  const countValues = [...counts.values()];
  const same = counts.size === 1;
  const consecutive = suits === 1 && counts.size === kinds.length && kinds.every((kind, index) => kind === kinds[0] + index);
  const twoPair = kinds.length === 4 && counts.size === 2 && countValues.every(value => value === 2);
  const linkedPair = twoPair && suits === 1 && uniqueKinds[1] === uniqueKinds[0] + 1;
  const house = kinds.length === 5 && counts.size === 2 && countValues.includes(3);
  const hu = huBlocked ? null : analyzeSichuanHu(kinds);
  const matches = {
    pair: kinds.length === 2 && same,
    sequence: kinds.length === 3 && consecutive,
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
  for (const tile of tiles) {
    const rank = tileRank(tile.kind);
    if (!isSealedByBoss(tile.kind, boss)) {
      tileRankSum += rank;
      tileChips += rank * 2;
    }
    if (tile.paid) paidCount += 1;
    if (tile.enhance === 'gold') { enhancedCount += 1; enhanceAddChips += 30; }
    else if (tile.enhance === 'ruby') { enhancedCount += 1; enhanceAddMult += 4; }
    else if (tile.enhance === 'jade') { enhancedCount += 1; enhanceXMult *= 1.5; }
  }
  const terminals = kinds.filter(kind => {
    const rank = tileRank(kind);
    return rank === 1 || rank === 9;
  }).length;

  let best = null;
  for (const meld of MELDS) {
    if (!matches[meld.id]) continue;
    const stats = meldStats(meld.id, levels);
    let chips = stats.chips + tileChips + enhanceAddChips + paidCount * PAID_TILE_CHIPS;
    let mult = stats.mult + enhanceAddMult + paidCount * PAID_TILE_MULT;
    const chipParts = [`牌型 ${stats.chips}`];
    if (tileChips) chipParts.push(`点数 ${tileRankSum}×2(${tileChips})`);
    const multParts = [`牌型 ${stats.mult}`];
    const triggers = [];
    const talentChips = hasTalents(rulesVersion) && tiles.length >= 11 && meld.family === '川麻胡牌'
      ? talentHuChips : 0;
    if (talentChips) {
      chips += talentChips;
      chipParts.push(`大胡天赋(${talentChips})`);
      triggers.push(`大胡天赋 +${talentChips} 底分`);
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

    // 锦囊按持有顺序依次触发：先加底分/倍数，再叠乘倍数。
    for (const id of jokers) {
      const joker = JOKERS[id];
      if (!joker) continue;
      if (id === 'ginkgo' && meld.family === '连张') {
        chips += 50; mult += 2;
        chipParts.push(`${joker.name}(50)`); multParts.push(`${joker.name}(2)`);
        triggers.push(`${joker.name} 50底 2倍`);
      } else if (id === 'double' && (meld.family === '对子' || (eightRounds && SEVEN_PAIR_TYPES.has(meld.id)))) {
        chips += 40; mult += 3;
        chipParts.push(`${joker.name}(40)`); multParts.push(`${joker.name}(3)`);
        triggers.push(`${joker.name} 40底 3倍`);
      } else if (id === 'lamp' && suits === 2) {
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
      } else if (id === 'silk' && suits === 1) {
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
      }
    }

    const repeatFactor = boss === 'repeatMeld' && meld.id === lastMeldId ? 0.8 : 1;
    const rawScore = chips * mult * repeatFactor;
    const baseScore = Math.round(rawScore);
    const selfDraw = includesDraw && meld.family === '川麻胡牌';
    const uncappedScore = selfDraw ? Math.round(rawScore * SELF_DRAW_MULTIPLIER) : baseScore;
    const score = Math.min(uncappedScore, baseScore + SELF_DRAW_BONUS_CAP);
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
      const scores = tiles.map(tile => evaluateMeld([...selected, { ...tile, id: -1, paid }], drawContext)).filter(Boolean);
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

export function drawChance(hits, total, draws) {
  if (!total || !hits) return 0;
  let miss = 1;
  for (let index = 0; index < Math.min(total, draws); index += 1) {
    miss *= Math.max(0, total - hits - index) / (total - index);
  }
  return 1 - miss;
}

// 保留完整的成牌选择。全选同门时，可以从选中的牌里打出一手胡牌。
export function resolvePlaySelection(tiles, context = {}) {
  const meld = evaluateMeld(tiles, context);
  if (meld) return { tiles, meld };
  if (tiles.length < 8 || !isSingleSuit(tiles)) return null;
  return bestMeldInHand(tiles, context, { huOnly: true });
}

// 找出当前手牌里得分最高的一手（用于界面「推荐一手」提示，不改状态）。
export function bestMeldInHand(hand, context = {}, { huOnly = false } = {}) {
  if (huOnly && context.huBlocked) return null;
  let best = null;
  const consider = tiles => {
    const meld = evaluateMeld(tiles, context);
    if (meld && (!best || meld.score > best.meld.score || (meld.score === best.meld.score && tiles.length > best.tiles.length))) {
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
    const lengths = huOnly ? [8, 11, 14] : context.huBlocked ? [2, 3, 4, 5] : [2, 3, 4, 5, 8, 11, 14];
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
  const base = [0, 1, 4, 10, 20, 27, 35, 44, 55][run.cleared];
  const bonus = run.roundResults.reduce((sum, { score, target }) => sum + Math.floor((score - target) * 4 / target), 0);
  return Math.min(150, base + bonus);
}
