export const ENTRY_FEE = 20;
export const DRAW_FEE = 1;
export const DRAW_LIMIT = 24;
export const STARTING_HAND = 12;
export const HAND_LIMIT = 13;
export const PLAYS_PER_ROUND = 3;
export const DISCARDS_PER_ROUND = 2;
export const TARGETS = [100, 180, 280];
export const SUITS = ['万', '筒', '条'];

export const PERKS = {
  ginkgo: { name: '银杏签', description: '顺子和长顺基础分 +15' },
  double: { name: '双喜结', description: '对子基础分 +20' },
  clay: { name: '青瓦印', description: '刻子和四同倍率 +1' },
  silk: { name: '一色绸', description: '选中的牌全为同一花色时倍率 +1' },
  lamp: { name: '河岸灯', description: '选中的牌包含两种花色时基础分 +20' },
  fresh: { name: '新牌运', description: '选中的牌含本把付费摸来的牌时，基础分 +10' },
};

// 同分时，按此表靠后的牌型结算。
export const MELDS = [
  { id: 'pair', name: '对子', family: '对子', base: 25, multiplier: 1, description: '两张完全相同' },
  { id: 'sequence', name: '顺子', family: '连张', base: 30, multiplier: 2, description: '同花色连续三张' },
  { id: 'triple', name: '刻子', family: '同牌', base: 40, multiplier: 2, description: '三张完全相同' },
  { id: 'house', name: '三带二', family: '复合', base: 52, multiplier: 3, description: '刻子加一个不同的对子' },
  { id: 'quad', name: '四同', family: '同牌', base: 55, multiplier: 3, description: '四张完全相同' },
  { id: 'pureHouse', name: '清一色三带二', family: '复合', base: 60, multiplier: 3, description: '刻子和对子同花色' },
  { id: 'long', name: '长顺', family: '连张', base: 55, multiplier: 4, description: '同花色连续五张' },
];

export const tileSuit = kind => Math.floor(kind / 9);
export const tileRank = kind => kind % 9 + 1;
export const tileName = kind => `${tileRank(kind)}${SUITS[tileSuit(kind)]}`;
export const tileKind = id => Math.floor(id / 4);

export function evaluateMeld(tiles, perks = [], lastFamily = null) {
  if (tiles.length < 2 || tiles.length > 5) return null;
  const kinds = tiles.map(tile => tile.kind).sort((a, b) => a - b);
  const suits = new Set(kinds.map(tileSuit)).size;
  const counts = new Map();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const same = counts.size === 1;
  const consecutive = suits === 1 && kinds.every((kind, index) => kind === kinds[0] + index);
  const house = kinds.length === 5 && counts.size === 2 && [...counts.values()].includes(3);
  const matches = {
    pair: kinds.length === 2 && same,
    sequence: kinds.length === 3 && consecutive,
    triple: kinds.length === 3 && same,
    house,
    quad: kinds.length === 4 && same,
    pureHouse: house && suits === 1,
    long: kinds.length === 5 && consecutive,
  };
  let best = null;
  for (const meld of MELDS) {
    if (!matches[meld.id]) continue;
    let base = meld.base;
    let multiplier = meld.multiplier;
    const boosts = [];
    function boost(id, points, extraMultiplier, applies) {
      if (!applies || !perks.includes(id)) return;
      base += points;
      multiplier += extraMultiplier;
      boosts.push(PERKS[id].name);
    }
    boost('ginkgo', 15, 0, meld.family === '连张');
    boost('double', 20, 0, meld.id === 'pair');
    boost('clay', 0, 1, meld.family === '同牌');
    boost('silk', 0, 1, suits === 1);
    boost('lamp', 20, 0, suits === 2);
    boost('fresh', 10, 0, tiles.some(tile => tile.paid));
    const chain = Boolean(lastFamily && lastFamily !== meld.family);
    if (chain) multiplier += 1;
    const score = base * multiplier;
    if (!best || score >= best.score) best = { id: meld.id, name: meld.name, family: meld.family, base, multiplier, boosts, chain, score };
  }
  return best;
}

export function waitingTiles(selected, counts, perks, lastFamily) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const matches = [];
  if (selected.length >= 1 && selected.length <= 4) {
    for (const [kind, count] of counts.entries()) {
      if (!count) continue;
      const meld = evaluateMeld([...selected, { kind, paid: true }], perks, lastFamily);
      if (meld) matches.push({ kind, count, meld });
    }
  }
  const hits = matches.reduce((sum, match) => sum + match.count, 0);
  return { matches, hits, total, chance: total ? hits / total : 0 };
}

export function calculateReward(points, cleared) {
  return Math.min(Math.floor(points / 12) + [0, 2, 5, 12][cleared], [4, 12, 24, 90][cleared]);
}
