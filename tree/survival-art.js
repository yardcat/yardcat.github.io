// 沙沙的小房子（3 级外观）、防御塔（4 种）与来袭猛兽（5 种）绘本风矢量插画。
let svSeq = 0;

const path = (d, fill, w = 0, s = '#5a3a28') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}"` : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</linearGradient>';
const rGrad = (id, stops) =>
  `<radialGradient id="${id}" cx=".38" cy=".32" r=".72">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</radialGradient>';
const star = (x, y, s, c = '#fff5b0') =>
  `<g transform="translate(${x} ${y}) scale(${s})">${path('M0-8Q1.2-1.2 6.5 0Q1.2 1.2 0 8Q-1.2 1.2-6.5 0Q-1.2-1.2 0-8', c)}</g>`;

export function houseSvg(level = 1) {
  const p = `sv${++svSeq}_`;
  const roofTop = level >= 3 ? '#7c84d8' : level === 2 ? '#e08968' : '#d27c54';
  const roofBot = level >= 3 ? '#474f9e' : level === 2 ? '#a55046' : '#964c33';
  const wallTop = level >= 3 ? '#fffdf6' : '#fff5e2';
  const wallBot = level >= 3 ? '#dde4f5' : '#e5cb9f';
  const defs = grad(p + 'rf', [[0, roofTop], [1, roofBot]])
    + grad(p + 'wl', [[0, wallTop], [1, wallBot]])
    + grad(p + 'wn', [[0, '#fff9ce'], [1, '#f4bc58']])
    + rGrad(p + 'gl', [[0, '#ffe998', .78], [1, '#ffd066', 0]]);

  let inner = oval(70, 108, 56, 8, '#263c3438')
    // 烟囱
    + rect(92, 16, 15, 28, 2, '#cabaa4', 'stroke="#786857" stroke-width="1.4"')
    + rect(89, 13, 21, 6, 2, '#8b7968')
    + path('M100 10C96 4 104 0 100-6', 'none', 2.8, '#ffffffb0')
    // 主墙与基座
    + rect(24, 48, 92, 56, 4, `url(#${p}wl)`, 'stroke="#755038" stroke-width="1.6"')
    + rect(21, 96, 98, 10, 3, '#b6b8ab', 'stroke="#6e7366" stroke-width="1.3"')
    // 2 级及以上带侧翼小阁楼
    + (level >= 2 ? rect(102, 58, 24, 44, 3, `url(#${p}wl)`, 'stroke="#755038" stroke-width="1.4"')
      + path('M98 60L116 42L131 60Z', `url(#${p}rf)`, 1.4, '#6e3a2d')
      + oval(114, 72, 6, 7, `url(#${p}wn)`, 'stroke="#704a32" stroke-width="1.3"') : '')
    // 暖拱木门与台阶
    + path('M41 104V74a13 13 0 0 1 26 0V104Z', '#7c4d32', 1.6, '#4f301e')
    + oval(61, 88, 2.1, 2.1, '#ffe285')
    + rect(37, 103, 34, 5, 2, '#d8d0be', 'stroke="#7a7365" stroke-width="1"')
    // 暖光大花窗（带夜间光晕 class）
    + `<g class="house-glow">${oval(90, 74, 24, 18, `url(#${p}gl)`)}</g>`
    + rect(77, 62, 26, 22, 4, '#6d4730')
    + rect(80, 65, 20, 16, 2.5, `url(#${p}wn)`)
    + path('M90 65V81M80 73H100', 'none', 1.5, '#6d4730')
    + rect(74, 83, 32, 5, 2, '#96613e')
    + oval(82, 82, 4, 3, '#6da35e') + oval(90, 81.5, 4.5, 3.2, '#5f9452') + oval(98, 82, 4, 3, '#72a862')
    + oval(84, 80.5, 2, 2, '#ff9fae') + oval(92, 80, 2.1, 2.1, '#ffe378')
    // 屋顶
    + path('M10 53L70 10L130 53Q70 59 10 53Z', `url(#${p}rf)`, 1.7, '#582f25')
    + path('M14 50L70 14L126 50', 'none', 2.4, '#ffffff44')
    // 山墙圆窗 / 3 级星光徽章
    + oval(70, 35, 9, 9, '#6c4932')
    + oval(70, 35, 6.8, 6.8, `url(#${p}wn)`)
    + (level >= 3 ? star(70, 8, 1.25, '#ffe896') + star(22, 22, .75) + star(118, 24, .7) : '')
    // 门边灌木与小花
    + oval(22, 98, 11, 8, '#66995b') + oval(25, 95, 7, 5, '#95c470')
    + oval(18, 96, 2.2, 2.2, '#ffadc0') + oval(26, 99, 2, 2, '#ffe588');

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 140 120');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<defs>${defs}</defs>${inner}`;
  return svg;
}

export function towerSvg(id) {
  const p = `sv${++svSeq}_`;
  let defs = '';
  let inner = oval(45, 90, 31, 6, '#23362f3b');
  if (id === 'arrow-tower') {
    defs = grad(p + 'wd', [[0, '#e3ad6e'], [1, '#a96b34']]);
    inner += path('M24 90L31 32H59L66 90Z', `url(#${p}wd)`, 1.6, '#643d22')
      + path('M20 34H70L65 44H25Z', '#c98849', 1.5, '#643d22')
      + path('M16 34L45 10L74 34Z', '#c96846', 1.5, '#643022')
      + rect(37, 46, 16, 18, 3, '#4c3222')
      + path('M45 55L76 48', 'none', 2.4, '#ffebaa')
      + path('M72 44L79 48L72 52Z', '#fff6dc');
  } else if (id === 'cannon-tower') {
    defs = grad(p + 'st', [[0, '#d8dfd9'], [1, '#828e88']]);
    inner += path('M20 90L26 30H64L70 90Z', `url(#${p}st)`, 1.6, '#4f5954')
      + rect(18, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(39, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(60, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(34, 48, 22, 22, 11, '#3e4743')
      + `<g transform="translate(46 38) rotate(-14)">${rect(-6, -7, 36, 14, 5, '#3b4248', 'stroke="#1f2529" stroke-width="1.4"')}${oval(30, 0, 3.5, 7, '#646e75')}</g>`
      + oval(76, 31, 4.5, 4.5, '#ffe384');
  } else if (id === 'frost-tower') {
    defs = grad(p + 'fr', [[0, '#eefbff'], [.5, '#8ad5f2'], [1, '#3f8bb8']])
      + rGrad(p + 'gl', [[0, '#ffffff'], [.5, '#a8ecff', .8], [1, '#58c4f2', 0]]);
    inner += path('M22 90L31 36H59L68 90Z', `url(#${p}fr)`, 1.5, '#326b91')
      + oval(45, 22, 20, 20, `url(#${p}gl)`)
      + path('M45 6L57 22L45 38L33 22Z', '#f4fdff', 1.5, '#326b91')
      + star(45, 22, 1.15, '#fff');
  } else {
    defs = grad(p + 'au', [[0, '#fff4b8'], [.5, '#f0be4a'], [1, '#b67a21']])
      + rGrad(p + 'gl', [[0, '#fffef0'], [.45, '#ffe478', .85], [1, '#f4ae2b', 0]]);
    inner += path('M21 90L29 34H61L69 90Z', `url(#${p}au)`, 1.6, '#7a5216')
      + rect(38, 52, 14, 24, 7, '#634315')
      + oval(45, 22, 24, 24, `url(#${p}gl)`)
      + path('M27 34L45 6L63 34Z', '#ffe382', 1.5, '#8a5d17')
      + star(45, 20, 1.35, '#fff');
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 90 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<defs>${defs}</defs>${inner}`;
  return svg;
}

const BEAST_IDS = new Set(['cheetah', 'tiger', 'bear', 'lion', 'shark']);

export function beastSvg(id) {
  const safeId = BEAST_IDS.has(id) ? id : 'cheetah';
  const node = document.createElement('span');
  node.className = 'beast-sprite';
  node.dataset.beast = safeId;
  node.setAttribute('aria-hidden', 'true');
  node.style.backgroundImage = `url('${new URL(`./beast-sprites/${safeId}.webp?v=1`, import.meta.url).href}')`;
  return node;
}

export const beastSprite = beastSvg;
