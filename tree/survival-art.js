// 河畔小屋的内外景和家具、院里的防御塔与猛兽。
let svSeq = 0;

const path = (d, fill, w = 0, s = '#6c4d39', extra = '') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${extra ? ' ' + extra : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const line = (d, s, w = 1.5, extra = '') =>
  `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ' ' + extra : ''}/>`;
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

// 屋前、进门凹角和厨房的墙脚用同一套投影。换视角时只替换墙体，地基和踏步不动。
const sill = 'M69 534 296 585 566 490 724 526 838 486';
const plan = sill + ' 452 399Z';
const facade = 'M69 535V373L37 377Q28 376 31 368L160 258 582 128 657 227 662 228V179L657 177V154L685 145 720 151V176L711 180V246L794 261 860 339 856 345 837 340V488L724 528 566 492 296 587Z';
const foundation = sill + 'V512L724 552 607 527 522 558 485 547 296 612 69 560Z';
const frontArt = new URL('./yard-art/house-small.webp?v=1', import.meta.url).href;
const roomArt = new URL('./yard-art/house-atlas.webp?v=1', import.meta.url).href;

function cottage(p, art) {
  // 卡片、院子和全屏小屋可能同时存在，每一份都有自己的 SVG 引用。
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

// 触点与房间插画共享坐标。点地毯的区域避开桌椅，窄屏还可从布置栏选择。
const view = { width: 987, top: 60, height: 610 };
const slots = [
  ['furn-bed', 310, 451, 163, 78],
  ['furn-shelf', 111, 451, 78, 142],
  ['furn-lamp', 462, 339, 57, 130],
  ['furn-window', 552, 294, 128, 78],
  ['furn-painting', 680, 325, 76, 61],
  ['furn-hearth', 662, 418, 82, 79],
  ['furn-rug', 383, 550, 61, 40],
  ['furn-table', 340, 511, 72, 47],
  ['furn-sofa', 218, 528, 164, 65],
];
export const ROOM_FURNITURE = slots.map(([id]) => id);

export function createHouseRoom(items, select) {
  const element = document.createElement('div');
  element.className = 'house-iso-viewport';
  const stage = document.createElement('div');
  stage.className = 'house-iso-stage';
  element.append(stage);
  const buttons = new Map();
  let drawing;
  let current;

  for (const [id, x, y, w, h] of slots) {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.className = 'house-slot';
    button.style.left = x / view.width * 100 + '%';
    button.style.top = (y - view.top) / view.height * 100 + '%';
    button.style.width = w / view.width * 100 + '%';
    button.style.height = h / view.height * 100 + '%';
    button.addEventListener('click', () => select(id));
    buttons.set(id, button);
    stage.append(button);
  }

  function update(state) {
    current = state;
    const { level, season, period, placed, selected, sleeping, walker, outside, wall, floor } = state;
    element.dataset.period = period;
    element.dataset.season = season;
    element.dataset.level = level;
    element.classList.toggle('is-sleeping', sleeping);
    element.classList.toggle('is-outside', outside);
    element.classList.toggle('is-dressed', Boolean(walker));
    if (wall && floor) {
      for (const key of ['wallA', 'wallB', 'trim', 'dado', 'beam']) {
        element.style.setProperty('--' + key, wall[key]);
      }
      for (const key of ['floorA', 'floorB', 'plank']) {
        element.style.setProperty('--' + key, floor[key]);
      }
    }
    if (!drawing) return;

    const pattern = floor?.style ?? 'plank';
    drawing.querySelector('#hr-floor-print').setAttribute('fill', 'url(#hr-' + pattern + ')');
    drawing.setAttribute('aria-label', outside ? '银杏树下的河畔小屋，石径通向门廊。'
      : '从窗户可以看见河流和石桥。' + (sleeping ? '沙沙正在睡觉。' : '沙沙在屋里。'));
    const shasha = drawing.querySelector('#hr-shasha');
    if (walker && !sleeping && shasha.getAttribute('href') !== walker) shasha.setAttribute('href', walker);
    const bed = placed.has('furn-bed') || selected === 'furn-bed';
    drawing.querySelector('#hr-sleeper').setAttribute('transform', bed ? 'translate(266 423)' : 'translate(266 446)');
    for (const prop of drawing.querySelectorAll('[data-instead]')) {
      const id = prop.dataset.instead;
      prop.style.display = placed.has(id) || id === selected ? 'none' : 'inline';
    }
    for (const part of drawing.querySelectorAll('[data-furniture]')) {
      const id = part.dataset.furniture;
      const active = selected === id;
      const visible = placed.has(id);
      part.style.display = active || visible ? 'inline' : 'none';
      part.classList.toggle('is-preview', active && !visible);
      part.classList.toggle('is-selected', active);
    }
    for (const [id, button] of buttons) {
      const active = selected === id;
      const visible = placed.has(id);
      button.hidden = outside || (!visible && !selected);
      button.classList.toggle('is-empty', !visible);
      button.classList.toggle('is-selected', active);
      button.title = items[id].name + (visible ? '（已摆放）' : '（预览）');
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  // 同一份画面切换内外，保留河面动画、相机和所有家具位置。
  const notice = document.createElement('div');
  notice.className = 'house-art-notice';
  notice.setAttribute('role', 'status');
  stage.append(notice);
  // 进屋后再并行取图，弱网下避免先显示空墙或缺了一半的家具。
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
      image.onerror = reject;
      image.src = src;
    });
  }

  async function load() {
    notice.textContent = '正在打开小屋…';
    try {
      const riverArt = new URL('./yard-art/house-river.webp?v=1', import.meta.url).href;
      const [response] = await Promise.all([
        fetch(new URL('./house-room.svg?v=2.0.0', import.meta.url)),
        loadImage(roomArt),
        loadImage(riverArt),
      ]);
      if (!response.ok) throw new Error('house-room.svg');
      const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      if (doc.documentElement.localName !== 'svg') throw new Error('house-room.svg');
      drawing = document.importNode(doc.documentElement, true);
      drawing.setAttribute('role', 'img');
      drawing.setAttribute('viewBox', `0 ${view.top} ${view.width} ${view.height}`);
      drawing.querySelector('#hr-river-image').setAttribute('href', riverArt);
      const shell = svgEl(drawing.getAttribute('viewBox'), cottage('hr-', roomArt));
      shell.querySelector('.hr-facade').before(drawing.querySelector('#hr-inside'));
      drawing.append(...shell.childNodes);
      update(current);
      stage.prepend(drawing);
      notice.remove();
    } catch {
      drawing = null;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'house-icon-pill';
      retry.textContent = '重新打开小屋';
      retry.addEventListener('click', load);
      notice.replaceChildren('河景暂时加载失败。', retry);
    }
  }
  load();
  return { element, update };
}

// 装扮栏和合成台用小图，只有进屋时才加载整张河景。
export function furnitureSvg(id, cls = '') {
  const p = `fn${++svSeq}_`;
  let vb = '0 0 120 120';
  let defs = '';
  let body = '';

  if (id === 'furn-painting') {
    vb = '0 0 120 96';
    defs = grad(p + 'sk', [[0, '#222f5d'], [.65, '#47568e'], [1, '#847ca8']]);
    body = `<g transform="skewY(-14.8) translate(0 18)">`
      + rect(10, 12, 100, 74, 5, '#3d281a24')
      + rect(6, 6, 104, 76, 5, '#b88454', 'stroke="#785130" stroke-width="2.4"')
      + rect(14, 14, 88, 60, 3, `url(#${p}sk)`)
      + oval(78, 31, 9, 9, '#fff2b0')
      + path('M14 60Q38 40 62 55T102 52V74H14Z', '#2d3f61')
      + path('M14 66Q46 53 74 64T102 62V74H14Z', '#4d658a')
      + star(36, 28, .8) + star(52, 40, .5) + star(64, 24, .45)
      + '</g>';
  } else if (id === 'furn-window') {
    vb = '0 0 120 128';
    defs = grad(p + 'sky', [[0, '#9bd4f7'], [1, '#e1f4ff']]);
    body = `<g transform="skewY(21.4) translate(0 -20)">`
      + rect(16, 14, 88, 96, 42, '#f5ece0', 'stroke="#9c826e" stroke-width="2.4"')
      + rect(24, 22, 72, 80, 34, `url(#${p}sky)`)
      + path('M24 62A34 34 0 0 1 96 62Z', '#ffd679', 0, '', 'opacity=".58"')
      + path('M60 22V102M24 62H96', 'none', 4, '#f5ece0')
      + rect(12, 102, 96, 11, 4, '#d9b594', 'stroke="#8c6748" stroke-width="1.5"')
      + path('M34 102 38 90H50L54 102Z', '#c9724f')
      + oval(44, 80, 9, 7, '#6fa55d') + oval(44, 76, 3.2, 3.2, '#ffe88c')
      + '</g>';
  } else if (id === 'furn-shelf') {
    vb = '0 0 130 156';
    body = oval(65, 144, 52, 10, '#3f281432')
      + `<g transform="skewY(18) translate(0 -18)">`
      + path('M18 14H98V136H18Z', '#f6efe4', 1.8, '#b09a86')
      + path('M98 14L114 8V130L98 136Z', '#dfd2c0', 1.4, '#b09a86')
      + rect(26, 24, 64, 28, 3, '#cfc0ad')
      + rect(26, 60, 64, 28, 3, '#cfc0ad')
      + rect(26, 96, 64, 28, 3, '#cfc0ad')
      + rect(32, 30, 8, 22, 1.4, '#e8786e') + rect(42, 28, 9, 24, 1.4, '#f2c155')
      + rect(53, 32, 8, 20, 1.4, '#7eb890') + rect(64, 29, 10, 23, 1.4, '#739cd4')
      + rect(32, 66, 9, 22, 1.4, '#c48fd1') + rect(44, 68, 8, 20, 1.4, '#f0945d')
      + rect(56, 65, 11, 23, 1.4, '#86bed9')
      + rect(30, 102, 26, 20, 3, '#d9b584') + rect(62, 102, 24, 20, 3, '#d9b584')
      + '</g>';
  } else if (id === 'furn-hearth') {
    vb = '0 0 140 150';
    defs = grad(p + 'br', [[0, '#c87c64'], [1, '#985442']])
      + rGrad(p + 'fr', [[0, '#fff7bd'], [.45, '#ffaa44'], [1, '#d94d26', 0]]);
    body = oval(68, 136, 56, 12, '#3a221238')
      + `<g transform="skewY(18) translate(0 -20)">`
      + path('M18 30H102V132H18Z', `url(#${p}br)`, 1.8, '#783f30')
      + path('M102 30L122 22V124L102 132Z', '#7f4435', 1.4, '#633326')
      + path('M10 22H108L128 14H30Z', '#e9d8c4', 1.6, '#9c7d64')
      + rect(10, 22, 98, 10, 3, '#b88b68', 'stroke="#78543a" stroke-width="1.4"')
      + path('M34 130V84a26 26 0 0 1 52 0v46Z', '#3a2622')
      + oval(60, 110, 22, 18, `url(#${p}fr)`, 'class="hearth-flame"')
      + path('M46 126Q50 100 60 112Q64 90 73 110Q78 118 72 126Z', '#ff9933', 0, '', 'class="hearth-flame"')
      + path('M52 126Q56 110 60 116Q65 106 68 126Z', '#ffe87c', 0, '', 'class="hearth-flame"')
      + rect(28, 6, 8, 16, 2, '#fff7dc') + oval(32, 3, 2.2, 3.6, '#ffcc55')
      + '</g>';
  } else if (id === 'furn-rug') {
    vb = '0 0 280 120';
    body = `<g transform="rotate(-14 140 60)">`
      + oval(140, 62, 124, 42, '#4c753b', 'stroke="#8c6f32" stroke-width="3"')
      + oval(140, 62, 98, 32, '#f5eee4', 'stroke="#e7c964" stroke-width="2" stroke-dasharray="9 6"')
      + oval(140, 62, 64, 20, '#93a554')
      + oval(140, 62, 28, 9, '#fff9f2')
      + '</g>';
  } else if (id === 'furn-bed') {
    vb = '0 0 190 132';
    defs = grad(p + 'qt', [[0, '#c0cb71'], [1, '#90a04b']]);
    body = oval(95, 112, 82, 18, '#3d241232')
      + `<g transform="skewY(-14) translate(0 18)">`
      + rect(18, 22, 146, 48, 10, '#a6744c', 'stroke="#704a2e" stroke-width="1.8"')
      + rect(28, 32, 52, 24, 10, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.4"')
      + rect(96, 32, 52, 24, 10, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.4"')
      + rect(20, 48, 142, 48, 10, `url(#${p}qt)`, 'stroke="#728346" stroke-width="1.6"')
      + path('M20 62Q56 54 92 62T162 62', 'none', 3, '#fff0e6', 'opacity=".82"')
      + rect(18, 86, 146, 14, 5, '#966540', 'stroke="#664227" stroke-width="1.6"')
      + '</g>';
  } else if (id === 'furn-sofa') {
    vb = '0 0 182 118';
    defs = grad(p + 'sf', [[0, '#fffbf4'], [1, '#efe2cc']]);
    body = oval(90, 102, 76, 14, '#3d241230')
      + `<g transform="skewY(-10) translate(0 12)">`
      + path('M22 66Q16 26 48 26Q64 10 88 20Q112 10 128 26Q160 26 154 66Z', `url(#${p}sf)`, 1.8, '#c9b498')
      + rect(14, 52, 24, 40, 11, '#f5ead6', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(138, 52, 24, 40, 11, '#f5ead6', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(30, 54, 116, 34, 11, '#fff7ea', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(40, 40, 26, 22, 8, '#afb95f', 'transform="rotate(-8 53 51)" stroke="#778e46" stroke-width="1.2"')
      + rect(110, 40, 26, 22, 8, '#a8c8b6', 'transform="rotate(8 123 51)" stroke="#7b9e8b" stroke-width="1.2"')
      + '</g>';
  } else if (id === 'furn-lamp') {
    vb = '0 0 88 156';
    defs = rGrad(p + 'gl', [[0, '#fff7c4', .95], [.55, '#ffd773', .4], [1, '#ffd773', 0]]);
    body = oval(44, 148, 22, 6, '#3b241232')
      + oval(44, 48, 42, 42, `url(#${p}gl)`, 'class="lamp-glow"')
      + rect(41, 56, 6, 88, 3, '#b88c4a')
      + oval(44, 144, 20, 6.5, '#9c7238')
      + path('M16 56 26 24H62L72 56Z', '#ffe7a6', 1.8, '#c79c52')
      + line('M34 24 30 56M44 24V56M54 24 58 56', '#e0b86c', 1.3);
  } else {
    // 合成台和布置栏共用圆桌缩略图。
    vb = '0 0 176 128';
    body = oval(88, 108, 72, 16, '#3a221232')
      // 后侧小椅
      + rect(60, 26, 30, 24, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(58, 48, 34, 8, 3, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      // 左侧小椅
      + rect(20, 48, 24, 34, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(24, 72, 28, 10, 4, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      + rect(24, 82, 6, 22, 2, '#d8c9b5') + rect(44, 82, 6, 22, 2, '#d8c9b5')
      // 右侧小椅
      + rect(130, 52, 24, 34, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(122, 74, 28, 10, 4, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      + rect(126, 84, 6, 22, 2, '#d8c9b5') + rect(144, 84, 6, 22, 2, '#d8c9b5')
      // 中心圆木桌（暖白桌面 + 立体桌柱）
      + rect(78, 66, 20, 38, 4, '#e5d6c2', 'stroke="#bfa98e" stroke-width="1.4"')
      + oval(88, 104, 28, 8, '#d4c1aa')
      + path('M46 60Q88 38 130 60Q88 84 46 60Z', '#fffcf7', 2, '#cbb8a1')
      + path('M46 60Q88 84 130 60V68Q88 92 46 68Z', '#e9dccc', 1.4, '#cbb8a1')
      // 桌面小点心与花茶
      + oval(82, 54, 9, 7, '#f7d89a', 'stroke="#c99c52" stroke-width="1.1"')
      + oval(98, 58, 6, 5, '#fff6eb', 'stroke="#c9b498" stroke-width="1"')
      + oval(70, 62, 5, 4, '#b8d4be', 'stroke="#7fa389" stroke-width="1"');
  }

  return svgEl(vb, `<defs>${defs}</defs>${body}`, cls);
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
