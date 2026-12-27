import { FARM_GRID_SIZE, FARM_PLOTS, soilAt } from './farm-rules.mjs?v=1.10.0';

// 菜圃、牧场围栏、作物和牛羊的绘本插画。
let fmSeq = 0;

const path = (d, fill, w = 0, s = '#5a3a28', extra = '') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${extra ? ' ' + extra : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</linearGradient>';
const makeSvg = (w, h, defs, inner, cls = '') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = `${defs ? `<defs>${defs}</defs>` : ''}${inner}`;
  return svg;
};

// 按设计图 4:3 俯瞰全景构图：两层围栏之间渲染动态作物和牛羊，共享同一套画布坐标。
export const FIELD_SIZE = { width: 520, height: 390 };
// 菜圃外沿不变。在画布内用同一套投影计算垄土、作物落点和地块按钮。
function plotPoint(u, v) {
  const depth = v / (1 + .24 * (1 - v));
  const left = 94 - 32 * depth;
  const right = 427 + 26 * depth;
  return [left + (right - left) * u, 133 + 175 * depth];
}

export const PLOT_SLOTS = Array.from({ length: FARM_PLOTS }, (_, index) => {
  const row = Math.floor(index / FARM_GRID_SIZE);
  const column = index % FARM_GRID_SIZE;
  const u = (column + .05) / FARM_GRID_SIZE;
  const v = (row + .07) / FARM_GRID_SIZE;
  const point = (x, y) => plotPoint(u + x * .90 / FARM_GRID_SIZE, v + y * .86 / FARM_GRID_SIZE);
  const corners = [point(0, 0), point(1, 0), point(1, 1), point(0, 1)];
  const left = Math.min(...corners.map(([x]) => x));
  const right = Math.max(...corners.map(([x]) => x));
  const top = corners[0][1];
  const bottom = corners[2][1];
  return {
    point, left, top, width: right - left, height: bottom - top,
    outline: corners.map(([x, y]) => `${(x - left) / (right - left) * 100}% ${(y - top) / (bottom - top) * 100}%`).join(', '),
  };
});

const at = (x, y, scale, drawing) => `<g transform="translate(${x} ${y}) scale(${scale})">${drawing}</g>`;
const line = (d, color, w = 1.6) => path(d, 'none', w, color);
const winter = drawing => `<g class="fm-snow">${drawing}</g>`;
const snow = (d, w = 5) => winter(line(d, '#f7fcff', w));
const fieldSvg = (defs, drawing, cls) => makeSvg(FIELD_SIZE.width, FIELD_SIZE.height, defs, drawing, cls);

function fieldDefs(p) {
  return `<radialGradient id="${p}turf"><stop stop-color="var(--field-turf)"/>
    <stop offset=".72" stop-color="var(--field-turf)" stop-opacity=".78"/>
    <stop offset="1" stop-color="var(--field-turf)" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${p}light"><stop offset="0" stop-color="#fff7d6" stop-opacity=".72"/>
    <stop offset=".34" stop-color="#ffd07b" stop-opacity=".38"/>
    <stop offset=".7" stop-color="#f0a84d" stop-opacity=".12"/>
    <stop offset="1" stop-color="#eb9e40" stop-opacity="0"/></radialGradient>`
    + grad(p + 'post', [[0, '#9a8066'], [.32, '#c8b093'], [.72, '#dfd0b9'], [.73, '#b19679'], [1, '#8c7258']], 0, 0, 1, 0);
}

// 浅色旧木横栏：近处木桩更粗更高，横梁带柔和下垂弧线与低饱和绘本色调。
function rails(p, stakes, size = 1) {
  const bars = stakes.slice(1).map(([x, y], i) => {
    const [a, b] = stakes[i];
    return [13, 30].map(h => {
      const d = `M${a} ${b - h * size}Q${(a + x) / 2} ${(b + y) / 2 + 4 - h * size} ${x} ${y - h * size}`;
      return line(d, '#735f4a', 7.8 * size)
        + `<g transform="translate(0 -1.2)">${line(d, '#c7b093', 5.8 * size)}</g>`
        + `<g transform="translate(0 -3)">${line(d, '#e7dbc6', 1.8 * size)}${h === 30 ? snow(d, 4.6 * size) : ''}</g>`;
    }).join('');
  }).join('');
  return bars + stakes.map(([x, y]) => at(x, y, size,
    rect(-6.5, -42, 13, 45, 3, `url(#${p}post)`, 'stroke="#735f4a" stroke-width="0.9"')
    + oval(0, -40.5, 6.6, 2.8, '#e8dcc6')
    + oval(0, -40.5, 3.6, 1.3, '#c4ad90')
    + oval(-.6, -29, 1.5, 1.5, '#6a5846') + oval(-.6, -13, 1.4, 1.4, '#6a5846')
    + winter(oval(-.5, -42.5, 8.4, 4, '#f2f7fc'))
  )).join('');
}

function borderPlants(x, y, scale = 1, blossom = 'var(--field-flower)') {
  return at(x, y, scale,
    oval(0, 2, 22, 3.5, '#37412826')
    + path('M-18 2Q-18-5-27-10Q-14-11-9-3Q-11-16-5-23Q2-15 0-6Q8-20 14-16L11-5Q19-12 26-8L18 1Z', 'var(--field-leaf)')
    + path('M-12 2Q-20-1-20-7Q-7-5-5 0Q-7-10-1-13L2-4Q15-12 16-6L8 2Z', 'var(--field-tip)')
    + `<g class="fm-blooms">${[[-13, -11], [3, -18], [15, -7]].map(([a, b], i) =>
      at(a, b, 1.15, path('M0-2C6-7 6 1 2 1C5 6-3 6-2 2C-8 1-5-5-2-2C-3-7 3-6 0-2', i === 1 ? '#fff9e0' : blossom)
        + oval(0, 0, 1.9, 1.9, '#e9ac38'))).join('')}</g>`
    + snow('M-18-8q7-6 12 0m6-8 4 7 11-2', 5));
}

function lantern(p, x, y, glowScale = 1) {
  return at(x, y, 1.15,
    `<g class="fm-light">${oval(0, 0, 52 * glowScale, 48 * glowScale, `url(#${p}light)`)}${oval(0, 26, 48 * glowScale, 16 * glowScale, `url(#${p}light)`, 'opacity=".42"')}</g>`
    + path('M-8-7L0-13L8-7Z', '#674f3a')
    + rect(-5, -7, 10, 13, 2, '#f2cf8c', 'stroke="#8a603e" stroke-width="1.6"')
    + line('M-6 6H6M0-7V5', '#825d40', 1.2)
    + `<g class="fm-light">${rect(-4, -6, 8, 11, 2, '#fff0b8')}${oval(0, -1, 13 * glowScale, 13 * glowScale, `url(#${p}light)`, 'opacity=".52"')}</g>`);
}

function fieldSeasons() {
  const leaves = [[46, 232, -22], [148, 340, 44], [186, 326, -28], [362, 338, 20], [452, 260, -33], [486, 290, 28]]
    .map(([x, y, r]) => at(x, y, .88, `<g transform="rotate(${r})">`
      + path('M0 4Q-5-1-12-3Q-10-14-1-11L0-7L2-11Q12-13 13-4Q4 0 0 4Z', '#f9b840')
      + line('M2 9L0 4L-6-7M0 4L6-8', '#bd7c32', 1.3) + '</g>')).join('');
  const lights = [[38, 178], [418, 198], [76, 98], [442, 72], [238, 86]].map(([x, y]) =>
    oval(x, y, 2.3, 2.3, '#fff8a5')).join('');
  return `<g class="fm-autumn">${leaves}</g><g class="fm-summer">${lights}</g>`;
}

// 戴草帽、穿牛仔背带裤、系红领巾的小稻草人，站在菜圃左后篱笆内侧。
function scarecrow() {
  return at(82, 28, 1.2,
    line('M0 28L2 94M-36 40L37 36', '#7b6147', 4.8)
    + path('M-8 32L-30 35L-28 46L-12 43L-14 66L13 66L11 43L29 45L31 33L9 32Z', '#efe4c8', 1.1, '#8f7559')
    + path('M-10 34L-7 35L-6 45L7 45L8 34L11 34L12 66L-12 66Z', '#6f8f9b', 1.1, '#526b73')
    + path('M-5 51H5V58L0 60L-5 58Z', '#94b3b5')
    + path('M-10 30L9 29L16 35L20 48L11 45L7 39L-3 41Z', '#b56a58')
    + oval(0, 21, 15, 14, '#e5c99b', 'stroke="#937653" stroke-width="1"')
    + oval(-5.5, 20, 1.5, 2, '#4f4034') + oval(6.5, 20, 1.5, 2, '#4f4034')
    + line('M-5 25.5q5.5 5 11 0', '#7e5c45')
    + oval(-9.5, 24.5, 3, 1.7, '#d8a186') + oval(9.5, 24.5, 3, 1.7, '#d8a186')
    + `<g transform="rotate(-9)">`
    + path('M-18 12Q-16-4-6-5Q5-6 9 11Z', '#cfb173', 1, '#94784b')
    + line('M-16 7.5L8 7.5', '#a66552', 3.8)
    + oval(-4, 13, 25, 4.4, '#e3cb96', 'stroke="#94784b" stroke-width="1"')
    + snow('M-14 1Q-7-7 4-1M-25 11Q-10 8 17 11', 4.5) + '</g>');
}

export function farmBedSvg(farm = {}) {
  const p = `fm${++fmSeq}_`;
  const defs = fieldDefs(p)
    + grad(p + 'earth', [[0, '#8e775f'], [.55, '#a38b72'], [1, '#846d56']])
    + grad(p + 'normal', [[0, '#8a6b52'], [.22, '#785a44'], [.75, '#694d39'], [1, '#584131']])
    + grad(p + 'black', [[0, '#564849'], [.4, '#382d30'], [1, '#211d25']])
    + grad(p + 'silver', [[0, '#edf4fa'], [.37, '#afbec8'], [1, '#728398']])
    + grad(p + 'gold', [[0, '#fff2a8'], [.37, '#efba4f'], [1, '#ba7924']]);
  const ridges = PLOT_SLOTS.map(({ point }, i) => {
    const { id } = soilAt(farm, i);
    const edge = { normal: '#59412f', black: '#211c1f', silver: '#5b6877', gold: '#95601f' }[id];
    const coord = (x, y) => point(x, y).map(value => value.toFixed(1)).join(' ');
    const soil = `M${coord(.07, 0)}L${coord(.93, 0)}Q${coord(1, 0)} ${coord(1, .13)}
      L${coord(1, .86)}Q${coord(1, 1)} ${coord(.93, 1)}L${coord(.07, 1)}
      Q${coord(0, 1)} ${coord(0, .86)}L${coord(0, .13)}Q${coord(0, 0)} ${coord(.07, 0)}Z`;
    const furrows = [.28, .50, .72].map(y =>
      line(`M${coord(.08, y)}Q${coord(.51, y - .10)} ${coord(.92, y)}`, edge, 2.2)
      + line(`M${coord(.10, y - .07)}Q${coord(.29, y - .12)} ${coord(.47, y - .10)}`, '#fff4ce55', 1.5)
    ).join('');
    return path(soil, `url(#${p}${id})`, 2, edge) + furrows
      + snow(`M${coord(.10, .09)}L${coord(.36, .06)}M${coord(.63, .09)}L${coord(.89, .11)}`, 3);
  }).join('');
  const inner = oval(250, 232, 250, 138, `url(#${p}turf)`)
    + rails(p, [[32, 236], [56, 152], [86, 108], [164, 98], [260, 95], [356, 98], [438, 108], [468, 156], [486, 236]], .9)
    + path('M88 122Q262 104 434 122L470 302Q456 334 252 336Q56 334 38 302Z', `url(#${p}earth)`, 0, '', 'opacity=".92"')
    // 攀花藤绕过菜圃后栏与右栏，呼应设计图里满篱柔花
    + line('M124 88Q176 58 228 84T336 80T438 98L468 158', 'var(--field-leaf)', 3.2)
    + [[62, 148], [138, 86], [202, 88], [274, 86], [346, 86], [418, 96], [462, 142]]
      .map(([x, y], i) => borderPlants(x, y, .82, i % 2 ? '#b89ec9' : 'var(--field-flower)')).join('')
    + lantern(p, 434, 72)
    + ridges;
  return fieldSvg(defs, inner, 'farm-bed-svg');
}

function shed(p) {
  return oval(388, 152, 88, 18, '#3d392c38')
    + path('M318 86L348 44H436L468 84V152H318Z', '#b59069', 1.4, '#735943')
    + path('M378 84H468V152H378Z', '#e5d4b7')
    + rect(326, 88, 56, 62, 1.5, '#5f4c3a') + rect(388, 88, 70, 62, 1.5, '#705843')
    // 棚内柔和麦黄干草
    + path('M328 143L404 108L456 108V148H328Z', '#cbb16d', 1.2, '#8d7546')
    + line('M340 137l34-8m-10 10 48-12m-28-4 32-10m-12 29 38-9m-18-12 22-6', '#e6d49c', 3)
    + [320, 382, 462].map(x => rect(x, 84, 9.5, 70, 2, `url(#${p}post)`)).join('')
    + line('M322 114l22-24m22 0 18 24 20-24m36 0 24 24', '#baa07f', 4.2)
    + line('M318 90H466', '#755a44', 6.4)
    + path('M312 86L348 40L380 84Z', '#ebd9b8')
    + line('M347 46V84M328 82L347 64L364 82', '#9c8062', 3)
    // 与左岸木屋同色系的陶土灰红瓦顶
    + path('M348 42H440L482 86H382Z', `url(#${p}tile)`, 2.2, '#855342')
    + line('M362 58H454M372 72H468', '#8a5846', 1.3)
    + [352, 366, 380, 394, 408, 422, 436].map(x =>
      line(`M${x} 43l34 42`, '#8c5844', 5.6)
      + line(`M${x} 40l34 42`, '#d49a7f', 3.4)).join('')
    + line('M310 87L347 38H442', '#734a3c', 7.6)
    + line('M310 84L347 35H442', '#cf9379', 5.6)
    + winter(
      path('M307 84Q325 56 347 34H443Q462 56 483 84Q468 91 452 86Q430 92 406 86Q390 92 378 86L349 44Q330 66 312 88Z', '#c9dcec')
      + path('M308 82Q326 54 347 32H442Q461 54 482 81Q467 86 452 82Q430 87 406 81Q390 87 378 81L348 41Q329 63 311 84Z', '#f6fbff')
      + line('M345 35H444', '#fbfdff', 5.2)
    )
    + lantern(p, 388, 106, 1.15);
}

export function ranchPenSvg() {
  const p = `rn${++fmSeq}_`;
  const defs = fieldDefs(p) + grad(p + 'tile', [[0, '#c8876d'], [1, '#985947']]);
  const hayBales = [[78, 166], [116, 160], [92, 144]].map(([x, y]) =>
    at(x, y, 1.15, rect(-15, -14, 32, 19, 3.5, '#ba9c5a') + rect(-15, -17, 32, 14, 3.5, '#d8be7d')
      + line('M-12-13l24-1M-9-7h24', '#ead8a2', 2) + line('M-6-17V2M10-17V2', '#8f7549', 1.4))).join('');
  const shelfBales = [[428, 178], [462, 174], [442, 158]].map(([x, y]) =>
    at(x, y, 1.05, rect(-15, -14, 32, 19, 3.5, '#b89957') + rect(-15, -17, 32, 14, 3.5, '#d9bf7f')
      + line('M-12-13l24-1M-9-7h24', '#ead8a2', 1.8) + line('M-6-17V2M10-17V2', '#8f7549', 1.3))).join('');
  const inner = oval(264, 232, 250, 138, `url(#${p}turf)`)
    + rails(p, [[32, 236], [46, 158], [76, 110], [160, 100], [256, 97], [352, 100], [438, 112], [472, 160], [488, 236]], .92)
    + path('M58 130Q124 108 214 122Q330 128 452 114L472 288Q338 358 46 292Z', 'var(--field-turf)', 0, '', 'opacity=".58"')
    + path('M418 124Q396 178 312 194Q254 206 218 282L158 286Q216 196 298 182Q354 170 364 130Z', '#cdbda0', 0, '', 'opacity=".36"')
    + [[92, 192], [174, 268], [228, 146], [344, 236], [248, 242], [392, 286], [140, 224], [414, 200], [72, 272], [308, 152], [438, 262]].map(([x, y]) =>
      at(x, y, 1.15, oval(0, 1.5, 10, 2.5, '#3b4a331f')
        + path('M-4 0L-9-6L-2-3L0-10L1-2L9-7L5 0Z', 'var(--field-leaf)'))).join('')
    + shed(p)
    + hayBales
    + shelfBales
    // 木质饮水槽与柔和清亮水面
    + path('M378 192L446 192L442 216H386Z', '#94775a', 1.4, '#6e5742')
    + path('M378 192L386 183H442L449 192Z', '#98c4c9', 2.4, '#c4ad8f')
    + line('M392 187.5H426', '#f2f7ec', 1.2)
    + lantern(p, 158, 72, 1.05);
  return fieldSvg(defs, inner, 'ranch-pen-svg');
}

function wateringCan() {
  return at(94, 344, 1.26,
    line('M-12-19Q-35-24-24-8L-12-2M-10-19Q-14-43 9-32L13-18', '#526f73', 4.8)
    + line('M-12-20Q-35-25-24-9L-12-3M-10-20Q-14-44 9-33L13-19', '#aecfcf', 2)
    + path('M9-9L31-25L34-22L13-1Z', '#7fa8b0', 1.3, '#4f6e74')
    + line('M28-27L36-21', '#5c7c80', 4.8)
    + path('M-16-19L13-19L15 0Q0 8-15 1Z', '#86aeb5', 1.2, '#4e6f72')
    + path('M-11-17H-3V1H-10Z', '#aecfd1')
    + oval(-1, -19, 15, 4.2, '#5d8187', 'stroke="#bdd8d6" stroke-width="1.8"')
    + snow('M-14-19Q-2-23 11-19', 4));
}

// 暖灰平顶大石头（牧场左下围栏外）
function borderBoulder(x, y, s = 1) {
  return at(x, y, s,
    oval(0, 8, 30, 7, '#34412e30')
    + path('M-26 6Q-24-12-6-15Q16-18 26-3Q29 6 14 10Q-8 12-26 6Z', '#8c8a7e', 1.2, '#6a685e')
    + path('M-21-2Q-15-13-4-14Q13-16 20-5Q8-1-21-2Z', '#c9c1ab')
    + snow('M-20-6Q-6-16 14-10', 5));
}

// 前排栅栏与自然草花碎石过渡层（已移除门前木牌），柔和遮住田垄和牲畜脚边并融进主草坪。
export function fieldFrontSvg(kind, _label) {
  const p = `ff${++fmSeq}_`;
  const farm = kind === 'farm';
  const fence = rails(p, [[32, 238], [48, 312], [134, 336], [218, 344], [302, 344], [386, 336], [468, 312], [488, 238]], farm ? .8 : .94);
  const inner = fence
    + (farm ? '' : borderBoulder(126, 342, 1.05))
    + [[28, 314, 9], [56, 338, 13], [212, 350, 10], [274, 352, 8], [420, 346, 13], [442, 338, 9], [488, 286, 7]].map(([x, y, r]) =>
      oval(x, y, r, r * .58, '#878675') + oval(x - 1, y - 2, r * .91, r * .44, '#c7bea2') + snow(`M${x - r * .6} ${y - 4}h${r}`)).join('')
    + [[26, 230, .95], [48, 326, 1.2], [102, 348, 1.1], [176, 348, 1.3], [248, 352, 1.12], [308, 350, 1.05], [336, 352, 1.2], [388, 342, .9], [466, 324, 1.28], [490, 224, .92]]
      .map(([x, y, s], i) => borderPlants(x, y, s, farm && i % 2 ? '#b89ec9' : 'var(--field-flower)')).join('')
    + fieldSeasons()
    + (farm ? wateringCan() : '');
  return fieldSvg(fieldDefs(p), inner, 'field-front');
}

// 果皮用暖色描边和浅高光，不把参考照片直接贴到绘本菜地上。
const FRUIT_ART = {
  tangerine: ['round', '#f2ac4e', '#ac5f31'], pear: ['pear', '#e6c66b', '#9b773c'],
  redApple: ['apple', '#d76753', '#974437'], greenApple: ['apple', '#a9bb68', '#697a3d'],
  lemon: ['citrus', '#f4d36a', '#b18631'], lime: ['citrus', '#9cbe63', '#5d803c'],
  apricot: ['seam', '#efab66', '#ae643e'], plum: ['seam', '#986489', '#603c60'],
  peach: ['seam', '#ee9b90', '#bb6457'], persimmon: ['calyx', '#e9934f', '#a35b33'],
  banana: ['banana', '#f2d16e', '#ac8432'], blueberry: ['berries', '#7789b9', '#485880'],
  raspberry: ['cluster', '#db7187', '#98455d'], mulberry: ['cluster', '#89547d', '#563252'],
  hawthorn: ['berries', '#d97560', '#984533'], kiwi: ['kiwi', '#aec45f', '#8b6540'],
  cherry: ['cherry', '#c95160', '#863848'], grapefruit: ['slice', '#e78379', '#c37849'],
  mango: ['pear', '#efad59', '#b96b44'], pineapple: ['pineapple', '#ecc072', '#a57e42'],
  pomegranate: ['crown', '#ce6769', '#883e4f'],
};

function orchardFruit([shape, color, edge], shadow) {
  const skin = (d) => path(d, color, 1.3, edge);
  const light = (d) => path(d, 'none', 1.7, '#fff2cc', 'opacity=".65"');
  const leaf = (d) => path(d, '#8fb466', 1.1, '#537746');
  let drawing;
  if (shape === 'banana') {
    drawing = skin('M10 16L14 14Q26 34 41 22Q40 35 27 37Q14 37 10 16Z')
      + skin('M8 22L12 20Q22 38 37 29Q33 42 21 40Q10 37 8 22Z') + light('M12 25Q19 38 31 34');
  } else if (shape === 'cherry' || shape === 'berries' || shape === 'cluster') {
    const spots = shape === 'cherry' ? [[16, 32, 7], [32, 35, 7]] : shape === 'berries'
      ? [[17, 24, 7], [30, 27, 8], [21, 35, 7]] : [[20, 20, 5], [28, 21, 5], [16, 27, 5], [24, 28, 5], [32, 29, 5], [20, 35, 5], [28, 35, 5], [24, 39, 4]];
    drawing = line('M16 26Q19 14 27 9Q28 22 32 30', '#68894c', 1.8)
      + leaf('M26 12Q33 5 41 9Q36 16 26 12Z')
      + spots.map(([x, y, r]) => oval(x, y, r, r, color, `stroke="${edge}" stroke-width="1.1"`)
        + oval(x - 1.4, y - 1.8, 1.35, .95, '#fff2cc', 'opacity=".64"')).join('');
  } else if (shape === 'pineapple') {
    drawing = leaf('M21 19Q18 12 14 9L21 11L24 4L27 11L34 8Q30 13 28 19Z')
      + skin('M13 27Q14 17 24 17Q35 17 36 27Q38 40 24 41Q11 40 13 27Z')
      + path('M16 23l15 15M21 19l14 14M13 29l10 10M32 22L17 36M27 18L14 31M35 27L23 39', 'none', .9, edge, 'opacity=".75"');
  } else if (shape === 'kiwi' || shape === 'slice') {
    drawing = oval(19, 27, 13, 12, shape === 'kiwi' ? '#aa8659' : '#edbb70', `stroke="${edge}" stroke-width="1.2"`)
      + oval(29, 30, 12, 11, '#fff0cc', `stroke="${edge}" stroke-width="1.3"`)
      + oval(29, 30, 10, 9, color) + oval(29, 30, 2.7, 2.2, '#fff2c7')
      + (shape === 'slice' ? line('M20 28L37 34M21 34L36 25M29 22V38', '#ffe6b6', .9)
        : [[24, 26], [29, 24], [34, 27], [34, 33], [28, 35], [24, 32]].map(([x, y]) => oval(x, y, .9, .7, '#69513a')).join(''));
  } else {
    const outlines = {
      pear: 'M17 22Q18 12 25 13Q31 13 32 20Q41 28 37 36Q34 42 24 42Q13 42 11 34Q9 28 17 22Z',
      apple: 'M24 17Q40 11 39 26Q38 42 28 41L24 39L20 41Q9 42 9 26Q8 11 24 17Z',
      citrus: 'M9 31Q7 27 12 25Q16 14 27 15Q34 14 40 22L43 24L40 28Q37 39 24 40Q15 42 9 31Z',
      crown: 'M18 18L16 11L22 14L25 9L28 14L34 12L31 19Q40 23 38 33Q36 41 24 42Q12 42 10 32Q9 22 18 18Z',
    };
    drawing = line('M24 19Q23 11 28 8', '#74563a', 2)
      + leaf('M26 12Q31 6 39 9Q36 16 26 12Z')
      + skin(outlines[shape] ?? 'M10 27Q11 15 24 15Q38 15 39 27Q40 41 24 42Q9 41 10 27Z')
      + light('M15 28Q16 23 20 22');
    if (shape === 'seam') drawing += path('M25 17Q31 27 25 39', 'none', 1.3, edge, 'opacity=".65"');
    if (shape === 'calyx') drawing += leaf('M24 15L32 15L29 18L33 21L26 20L24 23L21 20L16 20L19 17L16 15Z');
  }
  return makeSvg(48, 48, '', shadow + drawing);
}

// 花枝在 400 × 420 画布内以切口为原点。偏冠花枝按 root 对齐瓶口，直立时向瓶内多插入 seat 个单位。
const FLOWER_ART = {
  michelia: { bud: 'ivory', root: 224, wood: true, seat: 60 },
  symplocos: { bud: 'ivory', root: 179, wood: true, seat: 70 },
  wintersweet: { bud: 'yellow', root: 160, wood: true, seat: 58 },
  hydrangea: { bud: 'blue', root: 216, seat: 83 },
  rose: { bud: 'red', root: 186, seat: 45 },
  chrysanthemum: { bud: 'yellow', root: 191, seat: 49 },
  jasmine: { bud: 'ivory', seat: 68 },
  osmanthus: { bud: 'yellow', wood: true, seat: 52 },
  cherryBlossom: { bud: 'pink', wood: true, seat: 44 },
  peony: { bud: 'pink', seat: 37 },
  lily: { bud: 'ivory', seat: 38 },
  tulip: { bud: 'red', seat: 12 },
  lavender: { bud: 'blue', seat: 8 },
  morningGlory: { bud: 'blue', seat: 25 },
  camellia: { bud: 'red', wood: true, seat: 45 },
  mothOrchid: { bud: 'pink', seat: 16 },
  cymbidium: { bud: 'ivory', seat: 38 },
  nightBloom: { bud: 'ivory', seat: 55 },
  lycoris: { bud: 'red', seat: 71 },
  hyacinth: { bud: 'blue', seat: 39 },
  clover: { bud: 'leaf', seat: 44 },
  moonwort: { bud: 'blue', seat: 36 },
  rainbow: { bud: 'pink', seat: 58 },
  mistBell: { bud: 'ivory', seat: 42 },
  plume: { bud: 'pink', seat: 48 },
  lakeCup: { bud: 'blue', seat: 46 },
  goldFan: { bud: 'yellow', wood: true, seat: 38 },
  ivoryCrescent: { bud: 'ivory', seat: 49 },
  lilacKite: { bud: 'blue', seat: 51 },
  dawnLantern: { bud: 'red', wood: true, seat: 40 },
  jadeSilk: { bud: 'leaf', seat: 43 },
  indigoStar: { bud: 'blue', seat: 58 },
  rougeFan: { bud: 'pink', seat: 53 },
  sunflower: { bud: 'yellow', seat: 48 },
};

function flowerImage(crop, stage = 'ready') {
  const { root = 200, bud } = FLOWER_ART[crop];
  const file = stage === 'sprout' ? 'sprout' : stage === 'growing' ? 'bud-' + bud : crop;
  const url = new URL(`./flowers/${file}.webp?v=1`, import.meta.url);
  return `<image href="${url}" x="-${stage === 'ready' ? root : 200}" y="-400" width="400" height="420"/>`;
}

function groundFlower(crop, stage, withShadow) {
  const scale = stage === 'sprout' ? .061 : stage === 'growing' ? .081 : .101;
  const shadow = withShadow ? oval(24, 41, 11, 2.5, '#35220f24') + oval(24, 41, 5, 1.4, '#30221342') : '';
  return makeSvg(48, 48, '', shadow + at(24, 41, scale, flowerImage(crop, stage)));
}

export function kitchenStallSvg() {
  // 店身随天色变暗，灯光单独绘制，窗口、灯笼和招牌仍能在夜里发亮。
  const id = `kl${++fmSeq}_`;
  const glow = (name, stops) => `<radialGradient id="${id + name}">${stops
    .map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`)
    .join('')}</radialGradient>`;
  const defs = glow('ground', [[0, '#ffd786', '.56'], [.50, '#f6ad58', '.34'], [1, '#e79948', '0']])
    + glow('halo', [[0, '#fff3aa', '.69'], [.28, '#ffd078', '.40'], [1, '#ff9b48', '0']])
    + grad(id + 'window', [[0, '#fff4c5'], [.54, '#ffce74', .61], [1, '#e69741', .22]]);
  const outline = '#6b4937';
  const edge = `stroke="${outline}" stroke-width="2" stroke-linejoin="round"`;
  const stripes = [44, 66, 90, 114, 136].map(x =>
    `<path d="M${x} 50Q${x - 1} 32 ${x + 6} 18L${x + 17} 18Q${x + 9} 34 ${x + 10} 51Z" fill="#edd4ac"/>`).join('');
  const scallops = 'M8 50Q90 58 172 50V55Q164 63 156 56Q148 63 140 56Q132 63 124 56Q116 63 108 56Q100 63 92 56Q84 63 76 56Q68 63 60 56Q52 63 44 56Q36 63 28 56Q20 63 12 56Q9 59 8 55Z';
  const structure = oval(90, 122, 82, 7, '#31472f2e')
    + rect(24, 59, 7, 52, 2, '#9d6f49', `stroke="${outline}" stroke-width="1.8"`)
    + rect(149, 59, 7, 52, 2, '#9d6f49', `stroke="${outline}" stroke-width="1.8"`)
    + rect(25, 54, 130, 57, 4, '#e3c79e', edge)
    + path('M34 55V108M146 55V108', 'none', 1.2, '#b89364')
    + rect(37, 60, 81, 39, 3, '#644a3c', `stroke="${outline}" stroke-width="1.7"`)
    + rect(41, 64, 73, 31, 2, '#f7dfb2', `stroke="${outline}" stroke-width="1.2"`)
    + rect(44, 88, 67, 5, 1, '#c08d5b', `stroke="${outline}" stroke-width="1"`)
    + oval(59, 87, 17, 3.4, '#b38355')
    + rect(47, 78, 26, 9, 2, '#e8cc9e', `stroke="${outline}" stroke-width="1.2"`)
    + oval(60, 78, 13, 4, '#f4e4c5', `stroke="${outline}" stroke-width="1.2"`)
    + line('M48 82H72', '#b89563', 1.2) + line('M60 74V83', '#a98457', 1)
    + path('M52 73Q49 69 53 66M63 72Q60 68 64 65', 'none', 2.1, '#fff8e6')
    + oval(98, 87, 11, 3.2, '#b38355') + oval(98, 85, 9, 2.5, '#f6ecd5', `stroke="${outline}" stroke-width="1"`)
    + oval(95, 84, 2.5, 1.8, '#dc8a5a') + oval(101, 83.5, 2.5, 1.8, '#e9b85f')
    + rect(124, 64, 24, 30, 3, '#f5e6c8', `stroke="${outline}" stroke-width="1.4"`)
    + line('M129 71H143M129 76H141M129 81H143M129 86H139', '#b58f65', 1.6)
    + line('M151 62V74', outline, 1.2)
    + oval(157, 81, 6, 8, '#c85d4b', `stroke="${outline}" stroke-width="1.5"`)
    + line('M157 73V89', '#e0b15d', 1.2) + rect(155, 71, 4, 3, 1, '#e0b15d') + rect(155, 88, 4, 3, 1, '#e0b15d')
    + path('M8 51Q18 30 28 19Q90 4 152 19Q162 30 172 51Z', '#b56555', 2, outline)
    + stripes
    + path('M8 51Q90 58 172 51Q90 54 8 51Z', 'none', 1.8, outline, 'opacity=".45"')
    + path(scallops, '#f2dab6', 1.6, outline)
    + rect(20, 94, 140, 16, 3, '#b8885b', edge)
    + path('M22 96Q90 101 158 96', 'none', 1.7, '#e8c99d')
    + rect(27, 109, 126, 6, 2, '#9d6f49', `stroke="${outline}" stroke-width="1.4"`)
    + rect(43, 95, 94, 17, 4, '#744d39', `stroke="${outline}" stroke-width="1.6"`)
    + rect(46, 97.5, 88, 12, 2, 'none', 'stroke="#e2bd86" stroke-width="1"')
    + '<text x="90" y="107.3" font-size="12.4" font-weight="700" font-family="serif" letter-spacing="1.4" fill="#fff2d4" text-anchor="middle">沙沙饭店</text>'
    + path('M14 109Q7 95 15 91Q22 98 19 110Z', '#82a966', 1.4, '#47653c')
    + path('M19 109Q27 96 33 101Q29 109 21 110Z', '#9dc07c', 1.3, '#47653c')
    + path('M13 108H27L24 117Q20 119 16 117Z', '#b88358', 1.5, outline)
    + snow('M30 19Q90 6 150 19', 5.2)
    + snow('M64 57Q90 54 117 57', 3.6);

  const groundLight = oval(86, 122, 75, 14, `url(#${id}ground)`)
    + oval(155, 120, 26, 8, `url(#${id}ground)`);
  const lamps = rect(42, 65, 71, 29, 2, `url(#${id}window)`, 'opacity=".52"')
    + oval(78, 82, 50, 27, `url(#${id}halo)`, 'opacity=".56"')
    + line('M42 65H112', '#fff0a8', 1.4)
    + line('M26 95Q90 99 154 95', '#ffc873', 1.65)
    + oval(90, 106, 54, 13, `url(#${id}halo)`, 'opacity=".35"')
    + oval(157, 81, 24, 27, `url(#${id}halo)`)
    + oval(157, 81, 4.8, 6.6, '#ffd178')
    + line('M157 76V86', '#fff1aa', 1.6)
    + '<text x="90" y="107.3" font-size="12.4" font-weight="700" font-family="serif" letter-spacing="1.4" fill="#fff4c5" text-anchor="middle">沙沙饭店</text>';
  return makeSvg(180, 132, defs,
    `<g class="kitchen-stall-light">${groundLight}</g>
     <g class="kitchen-stall-body">${structure}</g>
     <g class="kitchen-stall-light">${lamps}</g>`,
  );
}

// 作物各生长阶段绘本图标
export function cropStageSvg(cropId, stage, withShadow = true) {
  if (Object.hasOwn(FLOWER_ART, cropId)) return groundFlower(cropId, stage, withShadow);
  if (stage === 'sprout') {
    return makeSvg(48, 48, '', oval(24, 39, 12, 3.8, '#3f271544')
      + path('M24 39V27', 'none', 3, '#69a24c')
      + path('M24 29Q14 26 14 19Q22 18 24 29ZM24 27Q34 24 34 17Q26 16 24 27Z', '#8fd168', 1.3, '#467432'));
  }
  const shadow = withShadow ? oval(24, 41, 14, 4, '#3a241440') : '';
  if (stage === 'growing') {
    return makeSvg(48, 48, '', oval(24, 40, 14, 4, '#3f271544')
      + path('M24 40V19', 'none', 3.4, '#5a9440')
      + path('M24 31Q11 28 11 19Q21 18 24 31ZM24 29Q37 26 37 17Q27 16 24 29ZM24 21Q17 11 24 6Q31 11 24 21Z', '#78c259', 1.3, '#3c6b2a'));
  }
  if (Object.hasOwn(FRUIT_ART, cropId)) return orchardFruit(FRUIT_ART[cropId], shadow);
  if (cropId === 'wheat') {
    return makeSvg(48, 48, '', shadow
      + path('M17 40Q15 24 22 10M24 40V8M31 40Q33 24 26 10', 'none', 2.4, '#c78c28')
      + [[19, 15], [24, 12], [29, 15], [17, 22], [24, 19], [31, 22], [18, 29], [24, 26], [30, 29]]
        .map(([x, y]) => oval(x, y, 3.2, 4.8, '#f5c74f', 'stroke="#9f6c18" stroke-width=".9"')).join('')
      + path('M16 33H32', 'none', 2.5, '#a85a2c'));
  }
  if (cropId === 'carrot') {
    return makeSvg(48, 48, '', shadow
      + path('M24 19Q14 8 19 6Q24 12 24 19ZM24 19Q24 4 29 6Q27 13 24 19ZM24 19Q34 10 35 16Q28 18 24 19Z', '#62b34c', 1.1, '#3b732d')
      + path('M16 20Q24 16 32 20L24 42Z', '#f28232', 1.5, '#9d4816')
      + path('M20 26h5m-3 6h4', 'none', 1.4, '#ffd0a1'));
  }
  if (cropId === 'pumpkin') {
    return makeSvg(48, 48, '', shadow
      + path('M24 15Q25 8 30 9', 'none', 3, '#58823c')
      + oval(16, 29, 9, 11, '#e67628', 'stroke="#8e3f12" stroke-width="1.3"')
      + oval(32, 29, 9, 11, '#e67628', 'stroke="#8e3f12" stroke-width="1.3"')
      + oval(24, 29, 10, 12, '#f79534', 'stroke="#8e3f12" stroke-width="1.4"')
      + path('M21 21Q20 29 21 37', 'none', 1.8, '#ffcf82', 'opacity=".65"'));
  }
  if (cropId === 'strawberry') {
    return makeSvg(48, 48, '', shadow
      + path('M14 21Q14 14 24 16Q34 14 34 21Q29 41 24 42Q19 41 14 21Z', '#e8485e', 1.5, '#8a1e2f')
      + path('M24 17L15 13L21 17L19 10L24 15L29 10L27 17L33 13Z', '#62b34c', 1.1, '#376c2a')
      + [[19, 24], [24, 22], [29, 24], [21, 30], [27, 30], [24, 35]]
        .map(([x, y]) => oval(x, y, 1.1, 1.6, '#ffe596')).join(''));
  }
  if (cropId === 'grape') {
    const bead = (x, y) => oval(x, y, 4.4, 4.4, '#8a56c4', 'stroke="#4b2a72" stroke-width="1.1"')
      + oval(x - 1.4, y - 1.5, 1.4, 1.1, '#cba8f0', 'opacity=".85"');
    return makeSvg(48, 48, '', shadow
      + path('M24 9Q28 4 34 6Q31 12 24 12Z', '#5fa54b', 1.1, '#356b2c')
      + path('M24 11Q17 6 11 9Q15 15 24 14Z', '#79bf5c', 1.1, '#356b2c')
      + path('M24 19V7M24 12Q30 14 31 19', 'none', 2, '#6b4a2c')
      + bead(19, 20) + bead(29, 20)
      + bead(15, 27) + bead(24, 26) + bead(33, 27)
      + bead(19, 33) + bead(29, 33)
      + bead(24, 38));
  }
  if (cropId === 'watermelon') {
    return makeSvg(48, 48, '', shadow
      + oval(24, 31, 17, 12.5, '#4f9e46', 'stroke="#255c2c" stroke-width="1.5"')
      + path('M15 21Q9 30 13 40M22 19Q17 30 20 43M29 19Q31 30 28 43M36 22Q41 30 38 39', 'none', 2.4, '#2c6a32', 'opacity=".8"')
      + path('M14 24Q18 20 24 19.5', 'none', 2, '#9fd58e', 'opacity=".7"')
      + path('M24 19Q25 13 31 13', 'none', 2.6, '#5e7d34')
      + path('M28 14Q36 9 42 13Q37 19 29 17Z', '#62a84e', 1.1, '#2f6629'));
  }
  if (cropId === 'lingzhi') {
    return makeSvg(48, 48, '', shadow
      + path('M21 42Q19 33 23 27H26Q30 33 28 42Z', '#d6b27a', 1.2, '#7d5a35')
      + path('M7 34Q6 27 13 28Q19 29 18 35Q13 37 7 34Z', '#b65730', 1.1, '#6f2c16')
      + path('M9 32Q11 29 15 31', 'none', 1.1, '#e9a765')
      + path('M10 27Q11 13 24 12Q37 13 39 27Q33 31 24 31Q15 31 10 27Z', '#9c4123', 1.5, '#5f2412')
      + path('M14 24Q19 17 27 18M17 26Q23 21 31 24', 'none', 1.6, '#e6a15f', 'opacity=".7"')
      + oval(18, 18.5, 3.2, 1.6, '#f1c48f', 'opacity=".7"'));
  }
  // sapling 银杏树苗
  return makeSvg(48, 48, '', shadow
    + path('M24 41V22', 'none', 4, '#8b5c34')
    + oval(24, 17, 13, 11, '#e6be46', 'stroke="#8a6518" stroke-width="1.3"')
    + oval(18, 19, 7, 6.5, '#f6d564') + oval(29, 14, 7.5, 6.5, '#fff09c'));
}

// 依次是原画宽高、瓶口中心与半径、瓶底落点、摆放时的瓶高。换瓶只改变插口和花束的可用高度。
const VASE_ART = {
  'vase-celadon': [227, 359, 112, 18, 40, 7.5, 357, 46],
  'vase-blue': [237, 353, 119, 15, 37, 7.3, 351, 46],
  'vase-peach': [324, 255, 161, 17, 61, 10, 253, 34],
  'vase-clay': [256, 284, 128, 18, 59, 9.4, 282, 39],
  'vase-night': [180, 371, 90, 15.6, 33, 6.6, 369, 48],
  'vase-glass': [264, 374, 132, 14, 36, 8.2, 361, 46],
  'vase-catnap': [396, 365, 227, 19, 53, 9, 351, 39],
  'vase-pleats': [324, 393, 158, 24, 78, 14, 377, 42],
  'vase-jadeRing': [382, 424, 191, 21, 51, 9, 409, 43],
  'vase-ginkgo': [466, 378, 234, 46, 51, 9, 363, 34],
  'vase-nautilus': [431, 351, 258, 26, 75, 13, 335, 36],
  'vase-carp': [354, 440, 163, 22, 46, 9, 425, 46],
  'vase-swan': [463, 354, 255, 111, 66, 11, 337, 34],
  'vase-crescent': [364, 413, 173, 25, 46, 8, 399, 44],
  'vase-mistPeak': [366, 417, 183, 18, 53, 10, 404, 43],
  'vase-crystalwing': [488, 416, 244, 42, 42, 8, 400, 36],
};

function vaseUrl(vase) {
  return new URL(`./vases/${vase.slice(5)}.webp?v=1`, import.meta.url).href;
}

// 商店和道具栏可以在隐藏时构建，空瓶缩略图到可见时再加载。
export function vaseThumbnail(vase) {
  const image = document.createElement('img');
  image.className = 'vase-art';
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = vaseUrl(vase);
  return image;
}

// 数值分别为瓶口内的相对位置、花枝倾角和高度。三枝时中央略高，两侧在前。
const BOUQUETS = [
  [],
  [[0, 0, 1]],
  [[-.36, -29, .89], [.36, 29, .84]],
  [[0, 0, 1], [-.55, -43, .76], [.55, 43, .72]],
];

// 玻璃后面的茎与瓶口上的枝条一一衔接。没入水面后有轻微折射，取下花枝时随之消失。
function glassStem(crop, x, y, side, waterY) {
  const end = 48 - (side ? side * 14 : 2.8);
  const bend = 48 - (side ? side * 5 : .5);
  const d = `M${x} ${y} Q${x} ${y + 9} ${bend} ${waterY} l${-side * 1.4} .5 L${end} ${82 + side * 3}`;
  return line(d, FLOWER_ART[crop].wood ? '#624529' : '#536328', 1.45)
    + line(d, '#c6cc75', .48);
}

export function vaseSvg(vase, stems = [], compact = false) {
  const [w, h, cx, cy, rx, ry, foot, height] = VASE_ART[vase];
  const scale = height / foot;
  // 底座对齐地面投影，鱼嘴、螺口等偏心开口按原画单独定位。
  const left = 48 - w * scale / 2;
  const mouthX = left + cx * scale;
  const top = 88 - height;
  const y = top + cy * scale;
  const radius = rx * scale * .85;
  const depth = ry * scale * .66;
  const id = 'lip' + ++fmSeq;
  // 只遮住进入瓶颈的部分，瓶肩两侧的叶片仍能自然垂下。
  const lip = `M0 0H96V96H${mouthX + radius + 3}V${y}H${mouthX + radius}`
    + `A${radius} ${depth} 0 0 1 ${mouthX - radius} ${y}H${mouthX - radius - 3}V96H0Z`;
  const lipClip = `<clipPath id="${id}">${path(lip, '#fff')}</clipPath>`;
  // 天鹅的头颈高于插口，侧枝经过时让头颈留在前景。
  const swan = vase === 'vase-swan' && stems.length > 0;
  const neckClip = swan ? `<clipPath id="${id}Neck"><rect x="${left}" y="${top}" width="${185 * scale}" height="${190 * scale}"/></clipPath>` : '';
  let underwater = '';
  const branches = stems.map((crop, i) => {
    const [side, angle, size] = BOUQUETS[stems.length][i];
    const x = mouthX + side * radius;
    const seat = side ? 0 : FLOWER_ART[crop].seat;
    // 侧枝旋转后最远可到花枝画布的对角，偏心开口要给外侧花瓣留边。
    const maxZoom = side ? (47 - Math.abs(x - 48)) / Math.hypot(240, 400) : .15;
    const zoom = Math.min(maxZoom, (y - 3) / (380 - seat) * size);
    if (vase === 'vase-glass') underwater += glassStem(crop, x, y, side, top + 174 * scale);
    // 侧枝朝外舒展，重复的品种错开朝向。
    const flip = side < 0 && (stems.includes(crop, i + 1) || crop === 'wintersweet') ? -1 : 1;
    return `<g transform="translate(${x} ${y + depth + .6}) rotate(${angle}) scale(${zoom * flip} ${zoom}) translate(0 ${seat})">`
      + flowerImage(crop) + '</g>';
  }).join('');
  const shadow = oval(48, 88, w * scale * .56, 2.9, '#35210e1f') + oval(48, 88, w * scale * .32, 1.65, '#34211440');
  const body = `<image href="${vaseUrl(vase)}" x="${left}" y="${top}" width="${w * scale}" height="${h * scale}"/>`;
  const neck = swan ? `<g clip-path="url(#${id}Neck)">${body}</g>` : '';
  const art = shadow + underwater + body + `<g clip-path="url(#${id})">${branches}</g>` + neck;
  const svg = makeSvg(96, 96, lipClip + neckClip, art, 'vase-art');
  if (compact && !stems.length) {
    const box = Math.max(w, h) * scale + 6;
    svg.setAttribute('viewBox', `${48 - box / 2} ${top + (h * scale - box) / 2} ${box} ${box}`);
  }
  return svg;
}

// 背包中一件作物代表一份产物，地里按一整垄绘制，叶子与土色包住根部避免悬空。
export function fieldCropSvg(id, stage) {
  const small = stage !== 'ready';
  const patch = oval(45, 51, 39, 5.5, '#3b24134a');
  const foliage = (x, y, size) => at(x, y, size,
    path('M0 0Q-18-2-20-15Q-6-18 0-1Q-4-22 10-23Q16-10 3-2Q16-15 23-9Q17 2 0 0Z', '#55864a')
    + path('M-1 0Q-15-1-14-9Q-5-11-1 0Q7-15 15-8Q13-2-1 0Z', '#89b74e'));
  if (id === 'wheat' && !small) {
    const stalks = Array.from({ length: 13 }, (_, i) => at(8 + i * 6, i % 2 ? 51 : 47, .82 + i % 3 * .1,
      `<g transform="rotate(${(i - 6) * 1.9})">`
      + line('M0 0V-44', '#ffdb79', 2)
      + path('M0-1Q-8-8-8-19Q-2-16 0-6Q3-18 8-21Q7-11 0-1Z', '#e8a739')
      + [-19, -26, -33].map(y => at(0, y, 1,
        path('M0 0Q-6-3-5-10Q0-8 0-2Q2-9 6-10Q5-3 0 0Z', '#ffd565', .65, '#c18227'))).join('')
      + oval(0, -43, 2.5, 5.8, '#ffe597') + '</g>')).join('');
    return makeSvg(90, 60, '', patch + stalks);
  }
  if (id === 'carrot' && !small) {
    return makeSvg(90, 60, '', patch + [17, 44, 71].map((x, i) => at(x, i === 1 ? 53 : 49, .92,
      foliage(0, -12, .95) + line('M0-9Q-4-35 3-42', '#67a140', 3)
      + path('M-10 0Q-15-18 0-18Q15-18 10 0Q0 2-10 0Z', '#f68932', 1.2, '#b05922')
      + line('M-6-12h7M2-5h5', '#ffd08e', 2) + oval(0, 1, 14, 2.4, '#834b2e'))).join(''));
  }
  const plant = `plant${++fmSeq}`;
  const defs = `<g id="${plant}">${cropStageSvg(id, stage).innerHTML}</g>`;
  const cluster = !small && (id === 'pumpkin' || id === 'strawberry');
  const stems = cluster ? foliage(27, 42, 1.35) + foliage(64, 45, 1.25) : '';
  const size = small ? .95 : id === 'strawberry' ? .9 : 1.18;
  const row = [[17, 47, .78], [73, 48, .85], [45, 53, 1]].map(([x, y, s]) =>
    at(x, y, s * size, `<use href="#${plant}" x="-24" y="-41"/>`)).join('');
  return makeSvg(90, 60, defs, patch + stems + row);
}

export function ranchFeederSvg() {
  const frame = 'stroke="#65482e" stroke-width="1.6"';
  return makeSvg(68, 58, '', oval(34, 52, 26, 4, '#30482033')
    + rect(15, 11, 38, 39, 4, '#b87c49', frame)
    + rect(20, 15, 28, 20, 3, '#e5f3dd', frame)
    + path('M21 24Q31 19 47 25V34H21Z', '#edb145')
    + line('M26 19V25M30 19V22', '#fff', 2)
    + path('M9 15L14 6H54L59 15Z', '#438372', 1.6)
    + line('M17 9H51', '#9cc792', 2)
    + rect(27, 37, 14, 8, 2, '#533d30')
    + path('M7 43H61L56 53H12Z', '#d89a54', 1.6)
    + oval(34, 43, 23, 3, '#ffda79', frame)
    + line('M17 48H51', '#edc27b', 1.5), 'ranch-feeder-art');
}

// 场景与领养列表共用造型，脚底沿用牛羊的落点。
export function ranchAnimalSvg(kind) {
  const p = `ra${++fmSeq}_`;
  const stroke = 'stroke="#714a36" stroke-width="1.5"';
  const eye = (x, y) => oval(x, y, 2.2, 2.6, '#36231f') + oval(x + .55, y - .8, .8, .8, '#fff');
  const shade = oval(34, 52, 22, 4, '#30482033');
  if (kind === 'hen' || kind === 'duck') {
    const hen = kind === 'hen';
    const defs = grad(p + 'coat', hen ? [[0, '#ffda86'], [1, '#c66a36']] : [[0, '#fffef5'], [1, '#e8daba']]);
    const inner = shade
      + line('M27 42V51L33 52M40 42V50L46 51', '#b86727', 3.3)
      + (hen ? path('M22 38Q8 37 5 18Q12 16 16 23Q12 8 23 15L28 27Z', '#466f61', 1.5)
        : path('M18 39Q6 36 5 23Q11 28 22 27Z', '#fff8d9', 1.5))
      + oval(32, 34, 21, 13, `url(#${p}coat)`, stroke)
      + path('M40 35Q34 45 15 33Q23 20 37 28', hen ? '#ed9b4c' : '#ffedbb', 1.4, '#ac7241')
      + (hen ? path('M40 13Q33 4 43 7Q47-3 51 7Q61 4 55 14Z', '#de4b36', 1.4)
        + oval(54, 29, 4, 6, '#dc4b33', stroke) : '')
      + oval(47, 21, 12, 12, hen ? '#fff0ca' : '#387e66', stroke)
      + (hen ? path('M56 20L65 24L56 27Z', '#ffb536', 1.3)
        : path('M54 22Q60 23 64 21Q68 27 58 28L53 26Z', '#ffaf36', 1.4)
        + line('M39 30Q46 35 53 31', '#fffcdf', 3))
      + eye(50, 18) + oval(45, 24, 3.2, 1.8, hen ? '#f4a483' : '#84b691');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-' + kind);
  }
  if (kind === 'rabbit') {
    const defs = grad(p + 'coat', [[0, '#fffdf7'], [1, '#d9c3b9']]);
    const inner = shade + oval(12, 35, 8, 8, '#fffdf6', stroke)
      + oval(29, 36, 20, 16, `url(#${p}coat)`, stroke)
      + oval(25, 48, 11, 5, '#fffaf1', stroke) + oval(46, 49, 8, 4, '#fffaf1', stroke)
      + path('M39 26Q18 4 30 3Q39 2 45 22Q43 1 53 2Q62 4 51 27Z', '#fffaf2', 1.6)
      + line('M32 9L39 20M52 8L49 20', '#efb1ac', 4)
      + oval(46, 32, 16, 13, '#fffdf6', stroke)
      + eye(43, 30) + eye(56, 29) + oval(50, 35, 2.4, 1.7, '#c4726c')
      + oval(37, 36, 4, 2, '#f7b1b1') + line('M50 36Q48 40 45 38M50 36Q52 40 54 38', '#905045', 1.2);
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-rabbit');
  }
  if (kind === 'goat') {
    const defs = grad(p + 'coat', [[0, '#fffdf0'], [1, '#edd6ae']]);
    const inner = shade + path('M16 31Q4 30 5 18L18 23Z', '#fff2cf', 1.4)
      + [17, 25, 38, 45].map(x => rect(x, 35, 5, 17, 2, '#f5dfbc', stroke) + rect(x, 48, 5, 5, 1.5, '#503932')).join('')
      + oval(31, 31, 20, 12, `url(#${p}coat)`, stroke)
      + path('M13 29Q21 16 31 21Q34 32 24 34Z', '#bd8052')
      + path('M43 15Q35 11 37 3L48 12M53 14L56 3Q61 10 56 17', '#b29672', 1.5)
      + path('M43 16Q26 11 34 22L43 21M54 16Q69 8 64 20L56 22', '#ce9466', 1.4)
      + path('M46 31L51 42L55 30Z', '#ffefd3', 1.3)
      + path('M39 18Q45 6 56 14Q63 19 56 31Q52 37 45 32Z', '#fff2cf', 1.6)
      + eye(45, 21) + eye(55, 20) + oval(51, 28, 5.4, 3, '#df9981')
      + line('M49 28H49.5M53 28H53.5', '#794436');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-goat');
  }
  if (kind === 'cow') {
    const defs = grad(p + 'bd', [[0, '#ffffff'], [1, '#ece3d5']]);
    const inner = oval(36, 52, 22, 4.5, '#2b3d2438')
      + path('M14 30Q6 34 9 43', 'none', 2.4, '#6b5342') + oval(9, 44, 3, 2, '#5c4132')
      + rect(20, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(38, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(20, 48, 6.5, 4, 1.5, '#4b382d') + rect(38, 48, 6.5, 4, 1.5, '#4b382d')
      + oval(31, 31, 18, 12.5, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.5"')
      + path('M22 21Q29 24 27 32Q21 31 19 25ZM35 28Q41 25 43 32Q39 38 33 34Z', '#5a4236')
      + path('M43 27Q48 33 52 29', 'none', 2.2, '#d85f5f') + oval(47.5, 34, 2.6, 2.6, '#f6c94d', 'stroke="#8e6514" stroke-width=".9"')
      + path('M46 15L43 9L49 12ZM57 15L60 9L54 12Z', '#e8cda8', 1, '#6e523a')
      + oval(43, 18, 4.5, 2.8, '#5a4236', 'transform="rotate(-18 43 18)"')
      + oval(59, 18, 4.5, 2.8, '#f5efe6', 'stroke="#5c4636" stroke-width="1.1" transform="rotate(18 59 18)"')
      + oval(51, 21, 9.5, 8.8, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.4"')
      + oval(51, 25.5, 7.6, 4.8, '#ffb8ba', 'stroke="#a8686a" stroke-width="1"')
      + oval(48.5, 25.5, 1.1, 1.4, '#703d3f') + oval(53.5, 25.5, 1.1, 1.4, '#703d3f')
      + oval(47.5, 19.5, 1.5, 1.8, '#2b2019') + oval(54.5, 19.5, 1.5, 1.8, '#2b2019');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-cow');
  }
  if (kind === 'goose') {
    const defs = grad(p + 'down', [[0, '#ffffff'], [1, '#e1e5da']]);
    const inner = shade
      + line('M24 42V50L31 51M38 43V51L45 51', '#df8036', 3.5)
      + path('M7 23Q18 31 27 26Q34 22 42 26Q37 15 41 9Q44 1 54 5Q62 9 56 16L49 19Q57 37 44 44Q13 52 7 23Z', `url(#${p}down)`, 1.6, '#827363')
      + path('M54 11Q59 10 60 14L66 17Q59 20 53 16Z', '#ffae3a', 1.3, '#a75b27')
      + path('M16 30Q30 24 39 32Q33 43 14 34L21 34Z', '#fffdf3', 1.4, '#afa695')
      + line('M25 36L31 35M23 32L29 31', '#d3d7cf', 1.4)
      + eye(50, 10) + oval(46, 15, 3, 1.6, '#f4b6a5');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-goose');
  }
  if (kind === 'pig') {
    const defs = grad(p + 'pink', [[0, '#ffe2c9'], [.68, '#f6afa0'], [1, '#de857f']]);
    const inner = shade
      + line('M13 30C3 30 4 18 9 21C14 25 2 26 3 18', '#be7564', 2.2)
      + [16, 24, 37, 44].map(x => rect(x, 38, 6, 13, 2, '#efa299', stroke) + rect(x, 48, 6, 4, 1.5, '#8e5546')).join('')
      + oval(30, 31, 21, 15, `url(#${p}pink)`, stroke)
      + oval(49, 27, 14, 13, `url(#${p}pink)`, stroke)
      + path('M36 23Q27 8 44 14L42 17ZM53 15Q66 6 62 23L57 20Z', '#ef948c', 1.5, '#8c5746')
      + eye(44, 25) + eye(56, 24) + oval(52, 32, 8.3, 5.6, '#fb8f93', 'stroke="#a95458" stroke-width="1.4"')
      + oval(49, 32, 1.3, 2, '#893e41') + oval(55, 32, 1.3, 2, '#893e41')
      + line('M18 24Q22 20 28 20', '#fff0dc', 2.2);
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-pig');
  }
  // 绵羊 sheep
  const defs = grad(p + 'wl', [[0, '#fffef9'], [1, '#e8dfd0']]);
  const inner = oval(34, 52, 20, 4.2, '#2b3d2438')
    + rect(22, 38, 5, 13, 2, '#6b5344') + rect(37, 38, 5, 13, 2, '#6b5344')
    + [[20, 29, 9], [31, 22, 11], [44, 28, 10], [27, 35, 10], [39, 35, 10], [33, 29, 12]]
      .map(([x, y, r]) => oval(x, y, r, r * .88, `url(#${p}wl)`, 'stroke="#b2a491" stroke-width="1.1"')).join('')
    + oval(14, 26, 4.5, 2.5, '#7a5a46', 'transform="rotate(-24 14 26)"')
    + oval(28, 25, 4.5, 2.5, '#7a5a46', 'transform="rotate(24 28 25)"')
    + oval(20, 27, 7.6, 8.2, '#876652', 'stroke="#523c2e" stroke-width="1.3"')
    + oval(20, 19.5, 6.2, 4.2, '#fffef8')
    + oval(17.5, 26, 1.4, 1.6, '#231812') + oval(22.5, 26, 1.4, 1.6, '#231812')
    + path('M18 30q2 1.8 4 0', 'none', 1.2, '#3d281f');
  return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-sheep');
}
