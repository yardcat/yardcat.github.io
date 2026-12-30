// 河畔小屋外景和院里的防御塔、猛兽。
let svSeq = 0;

const path = (d, fill, w = 0, s = '#6c4d39', extra = '') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${extra ? ' ' + extra : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</linearGradient>';
const rGrad = (id, stops, cx = .5, cy = .5, r = .6) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</radialGradient>';
const star = (x, y, s, c = '#fff5b0') =>
  `<g transform="translate(${x} ${y}) scale(${s})">${path('M0-8Q1.2-1.2 6.5 0Q1.2 1.2 0 8Q-1.2 1.2-6.5 0Q-1.2-1.2 0-8', c)}</g>`;
const svgEl = (viewBox, content, cls = '') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = content;
  return svg;
};

// 院中小屋和建造卡片共用同一份外观轮廓。
const sill = 'M69 534 296 585 566 490 724 526 838 486';
const plan = sill + ' 452 399Z';
const facade = 'M69 535V373L37 377Q28 376 31 368L160 258 582 128 657 227 662 228V179L657 177V154L685 145 720 151V176L711 180V246L794 261 860 339 856 345 837 340V488L724 528 566 492 296 587Z';
const foundation = sill + 'V512L724 552 607 527 522 558 485 547 296 612 69 560Z';
const frontArt = new URL('./yard-art/house-small.webp?v=1', import.meta.url).href;

function cottage(p, art) {
  // 院中小屋和建造卡片可同时显示，各自使用独立的 SVG 引用。
  return `
    <defs>
      <image id="${p}atlas" href="${art}" width="987" height="1593" preserveAspectRatio="none"/>
      <path id="${p}plan" d="${plan}"/>
      <clipPath id="${p}face"><path d="${facade}"/></clipPath>
      <clipPath id="${p}base"><path d="${foundation}"/></clipPath>
      <clipPath id="${p}roof">
        <path d="M158 260 582 129 658 227 662 228V256L691 263 710 249 791 262 725 370 561 329 293 416Z"/>
      </clipPath>
      <radialGradient id="${p}gold">
        <stop stop-color="#fff4a8"/><stop offset=".35" stop-color="#ffbe57" stop-opacity=".68"/>
        <stop offset="1" stop-color="#ff9a35" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g fill="#392a2a" stroke="#392a2a" stroke-linejoin="round">
      <use href="#${p}plan" transform="translate(6 32)" opacity=".23" stroke-width="14"/>
      <use href="#${p}plan" transform="translate(16 37)" opacity=".12" stroke-width="26"/>
    </g>
    <g class="hr-facade">
      <g clip-path="url(#${p}face)">
        <use href="#${p}atlas" class="hr-siding"/>
        <use href="#${p}atlas" clip-path="url(#${p}roof)" class="hr-roof"/>
      </g>
      <g class="hr-snow" fill="#f3f8ff" stroke="#c4d9e4" stroke-width="4">
        <path d="M31 368Q109 284 160 253L580 123Q610 149 657 209L656 225 559 327Q521 345 460 354T296 418Q230 359 162 265Z"/>
        <path d="M558 326 633 223 660 226V259L691 272 715 246 792 257 859 336 790 271 725 370Q687 372 643 349Z"/>
        <path d="M654 155 686 140 722 149 696 163Z"/>
      </g>
      <g class="house-glow" fill="url(#${p}gold)">
        <ellipse cx="182" cy="454" rx="101" ry="88"/><ellipse cx="391" cy="437" rx="98" ry="82"/>
        <ellipse cx="650" cy="423" rx="94" ry="89"/><ellipse cx="782" cy="411" rx="62" ry="76"/>
        <circle cx="479" cy="410" r="54"/><circle cx="529" cy="388" r="40"/>
      </g>
      <path class="hr-star" fill="#ffe688" stroke="#b47128" stroke-width="3" d="M172 289 178 309 197 316 178 322 172 344 166 323 146 316 166 309Z"/>
    </g>
    <use href="#${p}atlas" clip-path="url(#${p}base)" class="hr-foundation"/>
  `;
}

export function houseSvg(level = 1) {
  const svg = svgEl('16 108 862 530', cottage('sh' + ++svSeq + '-', frontArt), 'house-art');
  svg.dataset.level = level;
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
  return svgEl('0 0 90 100', `<defs>${defs}</defs>${inner}`);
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
