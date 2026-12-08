import { RANKS, tileRank, tileSuit } from './mahjong-rules.mjs?v=3.6.18';

/* 牌面配色：饱和度比原版各降约 25%，去掉近黑的 INK。
   依据《沙沙的后院-美术风格提案.md》2.3 节。 */
const INK = '#3d5a4c';   // 牌面墨色（替代 #1e2c3a）
const RED = '#d06a5e';   // 暖红（替代 #b92b27）
const BLUE = '#6f93b8';  // 雾蓝（替代 #204d8c）
const GREEN = '#5e9c7a'; // 竹绿（替代 #256f46）
const PAPER = '#fffdf6'; // 牌面底，用于镂空

/* 筒子：每点 2 层（实心圆 + 中心镂空点），去掉外圈描边。
   半径下限 2.6，保证缩到 10% 仍可辨认。
   color 缺省时落到墨色，避免漏传参数渲染成纯黑。 */
function dot(cx, cy, r, color = INK) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.34).toFixed(2)}" fill="${PAPER}"/>`;
}

function bigOneDot() {
  // 一筒：外环 + 中心圆，2 层结构，保留「最大一筒」的辨识度。
  return `<circle cx="20" cy="27" r="12" fill="${BLUE}"/>`
    + `<circle cx="20" cy="27" r="8.6" fill="${PAPER}"/>`
    + `<circle cx="20" cy="27" r="5.4" fill="${RED}"/>`
    + `<circle cx="20" cy="27" r="1.9" fill="${PAPER}"/>`;
}

/* 条子：每根 2 层（圆角竖条 + 1 道竹节），去掉高光条与竹节高光。
   宽度从 3.4 提到 4.2，提升缩略可读性。 */
function stalk(x, y, h, color) {
  const w = 4.2;
  const l = x - w / 2;
  const r = x + w / 2;
  const top = y + 0.4;
  const bot = y + h - 0.4;
  const node = y + h * 0.5;
  const f = value => value.toFixed(2);
  return `<rect x="${f(l)}" y="${f(top)}" width="${w}" height="${f(bot - top)}" rx="${f(w / 2)}" fill="${color}"/>`
    + `<rect x="${f(l)}" y="${f(node - 0.5)}" width="${w}" height="1" fill="${PAPER}"/>`;
}

function birdOneBamboo() {
  // 幺鸡：路径层从 14 降到 7（竹枝 / 鸟身 / 翅膀 / 喙 / 眼 / 双腿 / 竹叶）。
  return `<path d="M9 41h22" stroke="${GREEN}" stroke-width="2" stroke-linecap="round"/>`
    + `<path d="M17 38c-4-4-5-10-2-15 2-4 6-6 10-5 3 1 5 3 5 6l4 1-3 2c0 5-2 9-6 11Z" fill="${GREEN}"/>`
    + `<path d="M18 34c-2-3-2-7 1-10 3-2 6-2 8 1 1 2 1 5-1 7-2 2-5 3-8 2Z" fill="${PAPER}" opacity=".55"/>`
    + `<path d="M28 24l4 1-4 1.5Z" fill="${RED}"/>`
    + `<circle cx="26.6" cy="22.6" r="1.5" fill="${INK}"/>`
    + `<path d="M19 39l-2 3M24 39l1 3" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`
    + `<path d="M12 15c2 2 5 2 8 0" stroke="${GREEN}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
}

function drawCharacters(rank) {
  // 万字：字重 800 → 700，字号 16/15.5 → 14/13.5，避免笔画粘连。
  return `<text x="20" y="24" text-anchor="middle" fill="${INK}" font-size="14" font-weight="700" font-family="var(--serif), serif">${RANKS[rank - 1]}</text>`
    + `<text x="20" y="42" text-anchor="middle" fill="${RED}" font-size="13.5" font-weight="700" font-family="var(--serif), serif">萬</text>`;
}

function drawDots(rank) {
  if (rank === 1) return bigOneDot();
  if (rank === 2) return dot(20, 17, 6.6, BLUE) + dot(20, 37, 6.6, GREEN);
  if (rank === 3) return dot(11.5, 13.5, 5.4, BLUE) + dot(20, 27, 5.4, RED) + dot(28.5, 40.5, 5.4, GREEN);
  if (rank === 4) {
    return dot(12.5, 17, 5.6, BLUE) + dot(27.5, 17, 5.6, GREEN)
      + dot(12.5, 37, 5.6, GREEN) + dot(27.5, 37, 5.6, BLUE);
  }
  if (rank === 5) {
    return dot(11.5, 14, 5, BLUE) + dot(28.5, 14, 5, GREEN)
      + dot(20, 27, 5.2, RED)
      + dot(11.5, 40, 5, GREEN) + dot(28.5, 40, 5, BLUE);
  }
  if (rank === 6) {
    return dot(13, 13.5, 4.8, GREEN) + dot(27, 13.5, 4.8, GREEN)
      + dot(13, 27, 4.8, RED) + dot(27, 27, 4.8, RED)
      + dot(13, 40.5, 4.8, RED) + dot(27, 40.5, 4.8, RED);
  }
  if (rank === 7) {
    return dot(10.5, 11.5, 4.1, GREEN) + dot(20, 15, 4.1, GREEN) + dot(29.5, 18.5, 4.1, GREEN)
      + dot(13, 30, 4.4, RED) + dot(27, 30, 4.4, RED)
      + dot(13, 41.5, 4.4, RED) + dot(27, 41.5, 4.4, RED);
  }
  if (rank === 8) {
    return [11, 21.5, 32.5, 43].map(y => dot(13, y, 4.2, BLUE) + dot(27, y, 4.2, BLUE)).join('');
  }
  return [13, 27, 41].map((y, row) => {
    const color = row === 0 ? GREEN : row === 1 ? RED : BLUE;
    return dot(10.5, y, 4.2, color) + dot(20, y, 4.2, color) + dot(29.5, y, 4.2, color);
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

/* 筒子与条子的图形只占牌面中心约 60%，四周留白过大、缩略后偏小。
   统一绕牌面中心 (20, 27) 放大 1.16 倍；万字是文字，字号已单独调过，不再缩放。
   放大后最外缘仍在 viewBox 内（筒 10.5~29.5、条 7.5~47 → 6.5~33.5 / 4.4~50.2）。 */
const ZOOM = 'translate(20 27) scale(1.16) translate(-20 -27)';

export function mahjongTileSvg(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const suit = tileSuit(kind);
  const rank = tileRank(kind);
  const body = suit === 0 ? drawCharacters(rank)
    : `<g transform="${ZOOM}">${suit === 1 ? drawDots(rank) : drawBamboos(rank)}</g>`;
  const svg = `<svg viewBox="0 0 40 54" aria-hidden="true">${body}</svg>`;
  cache.set(kind, svg);
  return svg;
}
