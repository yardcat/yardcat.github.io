import { MELD_BY_ID, MELDS, RANKS, SUITS, tileRank, tileSuit } from './mahjong-rules.mjs?v=3.6.59';

const INK = '#1e2c3a';
const RED = '#b92b27';
const BLUE = '#204d8c';
const GREEN = '#256f46';

function dot(cx, cy, r, color) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.58).toFixed(2)}" fill="none" stroke="#fff8e6" stroke-width="${Math.max(0.8, r * 0.16).toFixed(2)}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.24).toFixed(2)}" fill="#fff8e6"/>`;
}

function bigOneDot() {
  const petals = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const px = (20 + Math.cos(a) * 8.2).toFixed(2);
    const py = (27 + Math.sin(a) * 8.2).toFixed(2);
    return `<circle cx="${px}" cy="${py}" r="2.2" fill="${i % 2 ? GREEN : BLUE}"/>`;
  }).join('');
  return `<circle cx="20" cy="27" r="12.5" fill="none" stroke="${BLUE}" stroke-width="1.8"/>`
    + petals
    + `<circle cx="20" cy="27" r="5.6" fill="${RED}"/>`
    + `<circle cx="20" cy="27" r="2.8" fill="none" stroke="#fff8e6" stroke-width="1.1"/>`
    + `<circle cx="20" cy="27" r="1.1" fill="#fff8e6"/>`;
}

const STALK_LIGHT = { [BLUE]: '#8fb2dd', [GREEN]: '#82bd9b', [RED]: '#e39188' };
const STALK_DARK = { [BLUE]: '#16346a', [GREEN]: '#184b2d', [RED]: '#7c1d19' };

function stalk(x, y, h, color) {
  // 竹竿做成圆角、带高光和两道竹节，比纯色矩形更有质感。
  const w = 3.4;
  const l = x - w / 2;
  const r = x + w / 2;
  const top = y + 0.4;
  const bot = y + h - 0.4;
  const n1 = y + h * 0.3;
  const n2 = y + h * 0.7;
  const light = STALK_LIGHT[color] ?? '#9aa7b0';
  const dark = STALK_DARK[color] ?? INK;
  const f = value => value.toFixed(2);
  return `<path d="M${f(l)} ${f(top + 1.2)} Q${f(l)} ${f(top)} ${f(l + 1.2)} ${f(top)} H${f(r - 1.2)} Q${f(r)} ${f(top)} ${f(r)} ${f(top + 1.2)} V${f(bot - 1.2)} Q${f(r)} ${f(bot)} ${f(r - 1.2)} ${f(bot)} H${f(l + 1.2)} Q${f(l)} ${f(bot)} ${f(l)} ${f(bot - 1.2)} Z" fill="${color}" stroke="${dark}" stroke-width=".4"/>`
    + `<rect x="${f(l + 0.55)}" y="${f(top + 1.1)}" width=".75" height="${f(bot - top - 2.2)}" rx=".38" fill="${light}" opacity=".8"/>`
    + `<path d="M${f(l + 0.3)} ${f(n1)} H${f(r - 0.3)} M${f(l + 0.3)} ${f(n2)} H${f(r - 0.3)}" stroke="${dark}" stroke-width=".55" stroke-linecap="round"/>`
    + `<path d="M${f(l + 0.3)} ${f(n1 + 0.7)} H${f(r - 0.3)} M${f(l + 0.3)} ${f(n2 + 0.7)} H${f(r - 0.3)}" stroke="${light}" stroke-width=".4" stroke-linecap="round" opacity=".7"/>`;
}

function birdOneBamboo() {
  // 幺鸡（一条）：翠竹栖鸟，补上鸟喙、眼珠、羽色层次与竹叶。
  return `<path d="M8 40.5c5-1.6 12-1.6 17 0M22 40.5c4-1.4 8-1.4 12 0" stroke="${GREEN}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`
    + `<path d="M13 40.5v-7M28 40.5v-6" stroke="${GREEN}" stroke-width="1.4" stroke-linecap="round"/>`
    + `<path d="M17 38c-4-4-5-10-2-15 2-4 6-6 10-5 3 1 5 3 5 6l4 1-3 2c0 5-2 9-6 11l-8 0Z" fill="${GREEN}"/>`
    + `<path d="M17 35c-2-3-2-7 1-10 3-2 6-2 8 1 1 2 1 5-1 7-2 2-5 3-8 2Z" fill="#3d8a5a"/>`
    + `<path d="M18 33c-1-2-1-5 1-7 2-1 4-1 5 1-2 2-4 4-6 6Z" fill="${RED}" opacity=".9"/>`
    + `<path d="M21 37l-4 4M19 35l-5 2" stroke="${GREEN}" stroke-width="1.5" stroke-linecap="round"/>`
    + `<circle cx="26.5" cy="22.5" r="1.5" fill="#fff8e6"/>`
    + `<circle cx="26.8" cy="22.5" r=".85" fill="${INK}"/>`
    + `<path d="M28 24l4 1-4 1.5" fill="#cf8a3a"/>`
    + `<path d="M19 39l-2 4M24 39l1 4" stroke="#a8783c" stroke-width="1.2" stroke-linecap="round"/>`
    + `<path d="M11 16c2 2 5 2 8 0M26 14c2-2 4-2 6 0" stroke="${GREEN}" stroke-width="1.4" stroke-linecap="round" fill="none"/>`
    + `<path d="M13 34c-3-1-5-3-6-6 3 0 6 2 7 5M27 32c3-1 5-3 6-6-3 0-6 2-7 5" fill="${GREEN}" opacity=".8"/>`;
}

function drawCharacters(rank) {
  return `<text x="20" y="23.5" text-anchor="middle" fill="${INK}" font-size="16" font-weight="800" font-family="var(--serif), serif">${RANKS[rank - 1]}</text>`
    + `<text x="20" y="42.5" text-anchor="middle" fill="${RED}" font-size="15.5" font-weight="800" font-family="var(--serif), serif">萬</text>`;
}

function drawDots(rank) {
  if (rank === 1) return bigOneDot();
  if (rank === 2) return dot(20, 17, 6.2, BLUE) + dot(20, 37, 6.2, GREEN);
  if (rank === 3) return dot(11.5, 13.5, 5, BLUE) + dot(20, 27, 5, RED) + dot(28.5, 40.5, 5, GREEN);
  if (rank === 4) {
    return dot(12.5, 17, 5.2, BLUE) + dot(27.5, 17, 5.2, GREEN)
      + dot(12.5, 37, 5.2, GREEN) + dot(27.5, 37, 5.2, BLUE);
  }
  if (rank === 5) {
    return dot(11.5, 14, 4.6, BLUE) + dot(28.5, 14, 4.6, GREEN)
      + dot(20, 27, 4.8, RED)
      + dot(11.5, 40, 4.6, GREEN) + dot(28.5, 40, 4.6, BLUE);
  }
  if (rank === 6) {
    return dot(13, 13.5, 4.4, GREEN) + dot(27, 13.5, 4.4, GREEN)
      + dot(13, 27, 4.4, RED) + dot(27, 27, 4.4, RED)
      + dot(13, 40.5, 4.4, RED) + dot(27, 40.5, 4.4, RED);
  }
  if (rank === 7) {
    return dot(10.5, 11.5, 3.7, GREEN) + dot(20, 15, 3.7, GREEN) + dot(29.5, 18.5, 3.7, GREEN)
      + dot(13, 29.5, 4.1, RED) + dot(27, 29.5, 4.1, RED)
      + dot(13, 41.5, 4.1, RED) + dot(27, 41.5, 4.1, RED);
  }
  if (rank === 8) {
    return [11, 21.5, 32.5, 43].map(y => dot(13, y, 3.8, BLUE) + dot(27, y, 3.8, BLUE)).join('');
  }
  return [13, 27, 41].map((y, row) => {
    const color = row === 0 ? GREEN : row === 1 ? RED : BLUE;
    return dot(10.5, y, 3.8, color) + dot(20, y, 3.8, color) + dot(29.5, y, 3.8, color);
  }).join('');
}

function drawBamboos(rank) {
  if (rank === 1) return birdOneBamboo();
  if (rank === 2) return stalk(20, 9, 15, BLUE) + stalk(20, 30, 15, GREEN);
  if (rank === 3) return stalk(20, 9, 15, BLUE) + stalk(13, 30, 15, GREEN) + stalk(27, 30, 15, GREEN);
  if (rank === 4) {
    return stalk(13, 9, 15, BLUE) + stalk(27, 9, 15, GREEN)
      + stalk(13, 30, 15, GREEN) + stalk(27, 30, 15, BLUE);
  }
  if (rank === 5) {
    return stalk(11, 9, 14, GREEN) + stalk(29, 9, 14, BLUE)
      + stalk(20, 20, 14, RED)
      + stalk(11, 31, 14, BLUE) + stalk(29, 31, 14, GREEN);
  }
  if (rank === 6) {
    return [11, 20, 29].map(x => stalk(x, 9, 15, GREEN) + stalk(x, 30, 15, GREEN)).join('');
  }
  if (rank === 7) {
    return stalk(20, 7, 11.5, RED)
      + [11, 20, 29].map(x => stalk(x, 21.5, 11.5, GREEN) + stalk(x, 36, 11.5, BLUE)).join('');
  }
  if (rank === 8) {
    return [9.5, 16.5, 23.5, 30.5].map((x, idx) => (
      stalk(x, 9, 14.5, idx === 1 || idx === 2 ? BLUE : GREEN)
      + stalk(x, 30.5, 14.5, idx === 1 || idx === 2 ? BLUE : GREEN)
    )).join('');
  }
  return [11, 20, 29].map((x, col) => {
    const color = col === 1 ? RED : col === 0 ? GREEN : BLUE;
    return [7.5, 21.5, 35.5].map(y => stalk(x, y, 11.5, color)).join('');
  }).join('');
}

// 水晶牌桌用更大的书法牌字，留出透明牌边的高光。
function drawCrystalCharacters(rank) {
  const font = "'Kaiti SC', STKaiti, KaiTi, var(--serif), serif";
  return `<text x="20" y="23" text-anchor="middle" fill="#211714" font-size="22" font-weight="800" font-family="${font}">${RANKS[rank - 1]}</text>`
    + `<text x="20" y="46" text-anchor="middle" fill="#941917" font-size="22" font-weight="800" font-family="${font}">萬</text>`;
}

function crystalDot(cx, cy, r, center = GREEN) {
  const redRing = center === RED && r < 10;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${redRing ? '#751719' : 'var(--mahjong-dot-edge, #193d25)'}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * .82).toFixed(2)}" fill="#f8f4e9"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * .68).toFixed(2)}" fill="${redRing ? '#a52728' : 'var(--mahjong-dot-ring, #32633a)'}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * .49).toFixed(2)}" fill="#fff9ed"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * .31).toFixed(2)}" fill="${center === RED ? '#a52728' : `var(--mahjong-dot-center, ${center})`}"/>`;
}

function drawCrystalDots(rank) {
  if (rank === 1) return crystalDot(20, 27, 12, RED);
  if (rank === 2) return `<g class="mahjong-art-two-dots">${crystalDot(20, 16, 6.4)}${crystalDot(20, 38, 6.4)}</g>`;
  if (rank === 3) return crystalDot(11.5, 13.5, 5.2) + crystalDot(20, 27, 5.2, RED) + crystalDot(28.5, 40.5, 5.2);
  if (rank === 4) return [17, 37].map(y => crystalDot(12.5, y, 5.2) + crystalDot(27.5, y, 5.2)).join('');
  if (rank === 5) return crystalDot(11.5, 14, 4.8) + crystalDot(28.5, 14, 4.8)
    + crystalDot(20, 27, 4.8, RED) + crystalDot(11.5, 40, 4.8) + crystalDot(28.5, 40, 4.8);
  if (rank === 6) return [13.5, 27, 40.5].map((y, i) => crystalDot(13, y, 4.4, i === 1 ? RED : GREEN)
    + crystalDot(27, y, 4.4, i === 1 ? RED : GREEN)).join('');
  if (rank === 7) return crystalDot(10.5, 11.5, 3.8) + crystalDot(20, 15, 3.8) + crystalDot(29.5, 18.5, 3.8)
    + [29.5, 41.5].map(y => crystalDot(13, y, 4.1, RED) + crystalDot(27, y, 4.1, RED)).join('');
  if (rank === 8) return [11, 21.5, 32.5, 43].map(y => crystalDot(13, y, 3.8) + crystalDot(27, y, 3.8)).join('');
  return [13, 27, 41].map((y, row) => [10.5, 20, 29.5]
    .map(x => crystalDot(x, y, 3.8, row === 1 ? RED : GREEN)).join('')).join('');
}

function crystalStalk(x, y, h) {
  const bottom = y + h;
  const middle = y + h / 2;
  return `<path d="M${x} ${y} C${x - 2.3} ${y} ${x - 2.8} ${y + 1.6} ${x - 1.8} ${y + 3} L${x - 1.6} ${middle - 2} Q${x - 2.8} ${middle} ${x - 1.6} ${middle + 2} L${x - 1.8} ${bottom - 3} C${x - 2.8} ${bottom - 1.6} ${x - 2.3} ${bottom} ${x} ${bottom} C${x + 2.3} ${bottom} ${x + 2.8} ${bottom - 1.6} ${x + 1.8} ${bottom - 3} L${x + 1.6} ${middle + 2} Q${x + 2.8} ${middle} ${x + 1.6} ${middle - 2} L${x + 1.8} ${y + 3} C${x + 2.8} ${y + 1.6} ${x + 2.3} ${y} ${x} ${y} Z" fill="#285a32" stroke="#102c18" stroke-width=".9"/>`
    + `<path d="M${x - .7} ${y + 2}v${h - 4}" stroke="#91b57b" stroke-width=".7" stroke-linecap="round" opacity=".8"/>`
    + `<path d="M${x - 1.8} ${middle}h3.6" stroke="#17351f" stroke-width=".7" stroke-linecap="round"/>`;
}

function drawCrystalBamboos(rank) {
  if (rank === 1) return crystalStalk(20, 7, 40);
  if (rank === 2) return crystalStalk(14, 8, 38) + crystalStalk(26, 8, 38);
  if (rank === 3) return crystalStalk(20, 7, 17) + crystalStalk(12, 29, 17) + crystalStalk(28, 29, 17);
  if (rank === 4) return [9, 30].map(y => crystalStalk(13, y, 15) + crystalStalk(27, y, 15)).join('');
  if (rank === 5) return crystalStalk(11, 9, 14) + crystalStalk(29, 9, 14) + crystalStalk(20, 20, 14)
    + crystalStalk(11, 31, 14) + crystalStalk(29, 31, 14);
  if (rank === 6) return [12, 20, 28].map(x => crystalStalk(x, 9, 15) + crystalStalk(x, 30, 15)).join('');
  if (rank === 7) return crystalStalk(20, 6, 12)
    + [11, 20, 29].map(x => crystalStalk(x, 21, 12) + crystalStalk(x, 36, 12)).join('');
  if (rank === 8) return [9.5, 16.5, 23.5, 30.5].map(x => crystalStalk(x, 9, 14) + crystalStalk(x, 31, 14)).join('');
  return [11, 20, 29].map(x => [7, 21, 35].map(y => crystalStalk(x, y, 12)).join('')).join('');
}

const cache = new Map();

export function mahjongTileSvg(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const suit = tileSuit(kind);
  const rank = tileRank(kind);
  const body = suit === 0 ? drawCharacters(rank) : suit === 1 ? drawDots(rank) : drawBamboos(rank);
  const crystalBody = suit === 0 ? drawCrystalCharacters(rank) : suit === 1 ? drawCrystalDots(rank) : drawCrystalBamboos(rank);
  const svg = `<svg viewBox="0 0 40 54" aria-hidden="true"><g class="mahjong-art-standard">${body}</g><g class="mahjong-art-crystal">${crystalBody}</g></svg>`;
  cache.set(kind, svg);
  return svg;
}

// 每组对应一组牌。m、p、s 分别表示万、筒、条，数字从 1 开始。
const hand = (pair, ...melds) => count => [...melds.slice(0, (count - 2) / 3), pair].join(' ');
const standard = hand('m55', 'm123', 'p456', 'm789', 'p222');
const hands = {
  pair: 'm55',
  sequence: 'm345',
  twoPair: 'm22 p55',
  triple: 'p555',
  fourRun: 's3456',
  linkedPair: 'm33 m44',
  house: 'm333 p55',
  quad: 's7777',
  long: 'm23456',
  pureHouse: 'm333 m55',
  threePair: 'm22 p55 s77',
  fourPair: 'm22 m55 p33 p77',
  pingHu: standard,
  duiDuiHu: hand('p77', 'm333', 'p444', 'm666', 'p888'),
  qingYiSe: hand('m55', 'm123', 'm678', 'm222', 'm999'),
  daiYaoJiu: hand('m11', 'm123', 'p789', 'p111', 'm789'),
  jiangDui: hand('p88', 'm222', 'p555', 'm888', 'p222'),
  qingDui: hand('m77', 'm333', 'm444', 'm666', 'm888'),
  qingYaoJiu: hand('s11', 'm111', 'p999', 'm999', 'p111'),
  sevenPairs: 'm11 m33 m66 m99 p22 p55 p88',
  longQiDui: 'm1111 m33 m66 p22 p55 p88',
  qingQiDui: 'm11 m22 m33 m55 m66 m88 m99',
  jiangQiDui: 'm22 m55 m88 p22 p55 p88 s22',
  qingLongQiDui: 'm1111 m33 m44 m66 m88 m99',
  fivePairsHu: 'm22 m55 p33 p77 s88',
  sixPairsHu: 'm22 m55 p33 p77 s44 s88',
};

const special = {
  fiveTileHu: ['五张小胡', standard(5), '持有「五张小胡」锦囊时，一组面子加一对将可以按平胡评估。'],
  gapRun: ['隔山顺', 'm135', '持有「隔山顺」锦囊时，同花色、每隔一点的三张也能组成顺子。'],
  twoRunsHu: ['两副顺子胡牌', standard(8), '示例中有两组顺子和一对将，胡牌时可触发「银杏签」。'],
  twoPairKindsHu: ['8 张以上含两种对子', 'm333 p444 p77', '两组刻子各含一种对子。这手胡牌可触发「双喜结」的第二个条件。'],
  all258: ['全 2/5/8', 'm22 p55', '这手两对的每张牌都是 2、5 或 8，可以触发「聚宝将」。'],
  rank258: ['2/5/8', 'm2 p5 s8', '万、筒、条的 2、5、8 都符合这个点数条件。'],
  terminal: ['幺九', 'm1 p9', '点数为 1 或 9 的牌叫幺九。'],
  fiveTiles: ['满 5 张', hands.long, '这手长顺正好打出 5 张，可以触发「满堂红」。'],
  legacyFivePairs: ['五对', hands.fivePairsHu, '持有「七对降阶」锦囊时，10 张五对也按七对系胡牌。'],
  legacySixPairs: ['六对', hands.sixPairsHu, '持有「七对降阶」锦囊时，12 张六对也按七对系胡牌。'],
  twoSuits: ['两种花色', 'm55 p55', '示例同时有万和筒，可触发「河岸灯」。'],
  sameSuit: ['同花色', 'm345', '示例都是万字牌，可触发「一色绸」。'],
  smallHuBook: ['小胡', standard(8), '示例是 8 张平胡，由两组面子和一对将组成。'],
  bigHuBook: ['大胡', standard(11), '示例是 11 张平胡，由三组面子和一对将组成。'],
  superHuBook: ['超级胡', standard(14), '示例是 14 张平胡，由四组面子和一对将组成。'],
  legacyBigHu: ['大番胡系', hands.daiYaoJiu(8), '示例是带幺九。各组面子和将都含 1 或 9。'],
};

const terms = {
  ...Object.fromEntries(MELDS.map(({ id, name }) => [name, id])),
  小对对胡: 'fivePairsHu',
  小胡: 'smallHuBook',
  大胡: 'bigHuBook',
  超级胡: 'superHuBook',
  '8 张胡牌': 'smallHuBook',
  '11 张胡牌': 'bigHuBook',
  '14 张胡牌': 'superHuBook',
  五张小胡: 'fiveTileHu',
  '一面子+一对将': 'fiveTileHu',
  隔山顺: 'gapRun',
  同门隔一点的三张: 'gapRun',
  两副顺子胡牌: 'twoRunsHu',
  '8 张以上含两种对子': 'twoPairKindsHu',
  '全 2/5/8': 'all258',
  '2/5/8': 'rank258',
  '1/9': 'terminal',
  幺九: 'terminal',
  '满 5 张': 'fiveTiles',
  两种花色: 'twoSuits',
  选牌同花色: 'sameSuit',
  对子系: 'pair',
  对子类: 'pair',
  顺子类: 'sequence',
  全由对子组成的胡牌: 'sevenPairs',
  五对: 'fivePairsHu',
  六对: 'sixPairsHu',
  '10 张（五对）': 'legacyFivePairs',
  '12 张（六对）': 'legacySixPairs',
  平胡系: 'pingHu',
  七对系: 'sevenPairs',
  大番胡系: 'legacyBigHu',
  大番胡: 'legacyBigHu',
  杠: 'quad',
  一门花色: 'clearSuit',
};

// 优先匹配完整牌型，避免把「清龙七对」拆成「龙七对」或「七对」。
export const exampleTerms = Object.keys(terms).sort((a, b) => b.length - a.length)
  .map(term => term.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&')).join('|');
export const exampleIdFor = term => terms[term];

export function handExample(id, count, suit = 0) {
  if (id === 'clearSuit') {
    const group = Array.from({ length: 3 }, (_, i) => suit * 9 + i);
    return { title: '清一门', groups: [group], description: `以${SUITS[suit]}为例，买下会移除牌库中这一门的所有牌，下关生效。` };
  }
  const meld = MELD_BY_ID[id];
  const sample = hands[id];
  const [name, tiles, description] = special[id] ?? [
    meld.name, typeof sample === 'function' ? sample(count ?? 8) : sample, meld.description,
  ];
  const groups = tiles.split(' ').map(([suit, ...ranks]) =>
    ranks.map(rank => 'mps'.indexOf(suit) * 9 + Number(rank) - 1));
  return { title: name, groups, description };
}
