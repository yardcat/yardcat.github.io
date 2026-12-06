import { RANKS, tileRank, tileSuit } from './mahjong-rules.mjs?v=3.4.9';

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

function stalk(x, y, h, color) {
  const w = 3.2;
  const rx = (x - w / 2).toFixed(2);
  const mid = (y + h / 2).toFixed(2);
  const bot = (y + h).toFixed(2);
  return `<rect x="${rx}" y="${y.toFixed(2)}" width="${w}" height="${h.toFixed(2)}" rx="1.4" fill="${color}"/>`
    + `<line x1="${(x - 2.3).toFixed(2)}" y1="${(y + 1.1).toFixed(2)}" x2="${(x + 2.3).toFixed(2)}" y2="${(y + 1.1).toFixed(2)}" stroke="${color}" stroke-width="1.3" stroke-linecap="round"/>`
    + `<line x1="${(x - 2.1).toFixed(2)}" y1="${mid}" x2="${(x + 2.1).toFixed(2)}" y2="${mid}" stroke="#fff8e6" stroke-width="1.1" stroke-linecap="round"/>`
    + `<line x1="${(x - 2.3).toFixed(2)}" y1="${(bot - 1.1).toFixed(2)}" x2="${(x + 2.3).toFixed(2)}" y2="${(bot - 1.1).toFixed(2)}" stroke="${color}" stroke-width="1.3" stroke-linecap="round"/>`;
}

function birdOneBamboo() {
  // 幺鸡（一条）：写意小鸟立于翠竹之上
  return `<path d="M9 40c6-2 15-2 22 0" stroke="${GREEN}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`
    + `<path d="M18 39c-4-4-5-9-3-14 2-4 6-6 9-6 2 0 4 1 5 3l4 1-3 2c0 5-2 10-7 13l-5 1Z" fill="${GREEN}"/>`
    + `<path d="M18 35c-2-3-2-7 1-10 3 2 5 5 5 9-2 1-4 1-6 1Z" fill="${RED}" opacity=".9"/>`
    + `<circle cx="25.5" cy="22.5" r="1.2" fill="#fff8e6"/>`
    + `<path d="M14 40l-2 5M21 40l1 5" stroke="${BLUE}" stroke-width="1.6" stroke-linecap="round"/>`
    + `<path d="M11 16c2 2 5 2 8 0M25 14c2-2 4-2 6 0" stroke="${GREEN}" stroke-width="1.4" stroke-linecap="round" fill="none"/>`;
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

const cache = new Map();

export function mahjongTileSvg(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const suit = tileSuit(kind);
  const rank = tileRank(kind);
  const body = suit === 0 ? drawCharacters(rank) : suit === 1 ? drawDots(rank) : drawBamboos(rank);
  const svg = `<svg viewBox="0 0 40 54" aria-hidden="true">${body}</svg>`;
  cache.set(kind, svg);
  return svg;
}
