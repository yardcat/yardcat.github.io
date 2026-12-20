// 农村菜圃（左侧耕地）、牧场围栏（右侧草圈）、作物阶段与牛羊绘本风渐变插画。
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

// 两层围栏之间保留动态作物和牲畜。画布、垄心和脚底都用同一套坐标，避免图片缩放时错位。
export const FIELD_SIZE = { width: 360, height: 208 };
export const PLOT_SLOTS = [
  [86, 103], [180, 102], [274, 103],
  [77, 151], [180, 154], [283, 151],
];

const at = (x, y, scale, drawing) => `<g transform="translate(${x} ${y}) scale(${scale})">${drawing}</g>`;
const line = (d, color, w = 1.5) => path(d, 'none', w, color);
const winter = drawing => `<g class="fm-snow">${drawing}</g>`;
const snow = (d, w = 4) => winter(line(d, '#f7fcff', w));
const fieldSvg = (defs, drawing, cls) => makeSvg(FIELD_SIZE.width, FIELD_SIZE.height, defs, drawing, cls);

function fieldDefs(p) {
  return `<radialGradient id="${p}turf"><stop stop-color="var(--field-turf)"/>
    <stop offset=".72" stop-color="var(--field-turf)" stop-opacity=".78"/>
    <stop offset="1" stop-color="var(--field-turf)" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${p}light"><stop stop-color="#ffef9c" stop-opacity=".88"/>
    <stop offset="1" stop-color="#ffbd52" stop-opacity="0"/></radialGradient>`
    + grad(p + 'post', [[0, '#a56b3d'], [.32, '#e7b979'], [.72, '#f5d19a'], [.73, '#bc824b'], [1, '#a86b42']], 0, 0, 1, 0);
}

// 每段横梁在相邻两桩之间略微下弯，近处的木桩更高、更粗。
function rails(p, stakes, size = 1) {
  const bars = stakes.slice(1).map(([x, y], i) => {
    const [a, b] = stakes[i];
    return [9, 21].map(h => {
      const d = `M${a} ${b - h * size}Q${(a + x) / 2} ${(b + y) / 2 + 3 - h * size} ${x} ${y - h * size}`;
      return line(d, '#956139', 7 * size)
        + `<g transform="translate(0 -1)">${line(d, '#e9bc82', 5 * size)}</g>`
        + `<g transform="translate(0 -3)">${line(d, '#fce1b3', 1.5 * size)}${h === 21 ? snow(d, 3.5 * size) : ''}</g>`;
    }).join('');
  }).join('');
  return bars + stakes.map(([x, y]) => at(x, y, size,
    rect(-5, -31, 10, 33, 2.4, `url(#${p}post)`, 'stroke="#95663e" stroke-width=".85"')
    + oval(0, -30, 5.2, 2.4, '#ffe0a8')
    + oval(0, -30, 3, 1.1, '#dfb887')
    + oval(-.5, -21, 1.45, 1.45, '#80634c') + oval(-.5, -9, 1.2, 1.2, '#80634c')
    + winter(oval(-.5, -31.7, 6.6, 3.3, '#f6fbff'))
  )).join('');
}

function borderPlants(x, y, scale = 1) {
  return at(x, y, scale,
    oval(0, 1, 19, 3, '#37412826')
    + path('M-15 2Q-15-4-23-8Q-12-9-8-2Q-9-13-4-19Q2-12 0-5Q7-16 12-13L9-4Q16-10 22-7L15 1Z', 'var(--field-leaf)')
    + path('M-10 2Q-17-1-17-6Q-6-4-4 0Q-6-8-1-11L2-3Q13-10 14-5L7 2Z', 'var(--field-tip)')
    + `<g class="fm-blooms">${[[-11,-9], [3,-15], [12,-6]].map(([a,b], i) =>
      at(a, b, 1, path('M0-2C6-7 6 1 2 1C5 6-3 6-2 2C-8 1-5-5-2-2C-3-7 3-6 0-2', i === 1 ? '#fff8da' : 'var(--field-flower)')
        + oval(0, 0, 1.8, 1.8, '#e9ac38'))).join('')}</g>`
    + snow('M-16-6q6-5 10 0m5-7 3 6 9-2', 4.2));
}

function lantern(p, x, y) {
  return at(x, y, 1,
    path('M-8-7L0-13L8-7Z', '#674f3a')
    + rect(-5, -7, 10, 13, 2, '#f7d698', 'stroke="#946039" stroke-width="2"')
    + line('M-6 6H6M0-7V5', '#8f6039', 1.4)
    + `<g class="fm-light">${oval(0, 0, 33, 33, `url(#${p}light)`)}${rect(-3.8,-6,7.6,11,2,'#fff5b2')}</g>`);
}

function fieldSeasons() {
  const leaves = [[36,137,-22],[108,187,44],[127,176,-28],[261,180,20],[321,148,-33],[344,162,28]]
    .map(([x,y,r]) => at(x, y, .63, `<g transform="rotate(${r})">`
      + path('M0 4Q-5-1-12-3Q-10-14-1-11L0-7L2-11Q12-13 13-4Q4 0 0 4Z', '#f9b840')
      + line('M2 9L0 4L-6-7M0 4L6-8', '#bd7c32', 1.3) + '</g>')).join('');
  const lights = [[14,94],[303,120],[45,55],[306,22],[166,48]].map(([x,y]) =>
    oval(x, y, 1.7, 1.7, '#fff8a5')).join('');
  return `<g class="fm-autumn">${leaves}</g><g class="fm-summer">${lights}</g>`;
}

function meadow(p) {
  return oval(180, 136, 181, 73, `url(#${p}turf)`)
    + rails(p, [[23, 140], [29, 101], [49, 73], [110, 68], [177, 66], [244, 68], [306, 73], [331, 103], [337, 140]], .88)
    + [ [32,99], [112,77], [245,77], [329,103] ].map(([x,y]) => borderPlants(x,y,.76)).join('');
}

function scarecrow() {
  return at(79, 8, 1,
    line('M0 27L2 83M-33 38L34 34', '#966334', 5)
    + path('M-7 31L-28 34L-26 44L-11 41L-13 61L12 61L10 41L27 43L29 31L8 30Z', '#fff1c4', 1.4, '#ad7747')
    + path('M-9 32L-6 33L-5 42L6 42L7 32L10 32L11 61L-11 61Z', '#6598a0', 1.2, '#4e7078')
    + path('M-5 48H5V54L0 56L-5 54Z', '#93c6c6')
    + path('M-9 29L8 28L15 34L19 46L10 43L6 37L-3 39Z', '#c5553b')
    + oval(0, 21, 14, 13, '#f5ce8e', 'stroke="#a87240" stroke-width="1.2"')
    + oval(-5, 20, 1.4, 1.9, '#593e31') + oval(6, 20, 1.4, 1.9, '#593e31')
    + line('M-5 25q5 5 10 0', '#995b35')
    + oval(-9, 24, 2.8, 1.6, '#ec9a71') + oval(9, 24, 2.8, 1.6, '#ec9a71')
    + `<g transform="rotate(-9)">`
    + path('M-16 12Q-15-2-6-3Q4-5 8 11Z', '#e5b755', 1.2, '#b37b3a')
    + line('M-14 8L7 8', '#bf613d', 4)
    + oval(-4, 13, 23, 4, '#ffda85', 'stroke="#ac7536" stroke-width="1.2"')
    + snow('M-13 2Q-7-5 3 0M-23 11Q-9 8 15 11') + '</g>');
}

export function farmBedSvg() {
  const p = `fm${++fmSeq}_`;
  const defs = fieldDefs(p)
    + grad(p + 'earth', [[0, '#8a5d39'], [1, '#b77d49']])
    + grad(p + 'bed', [[0, '#e1a96d'], [.24, '#bf8048'], [.8, '#a46537'], [1, '#845331']]);
  const ridges = PLOT_SLOTS.map(([x, y], i) => at(x, y, i < 3 ? .91 : 1,
    path('M-46 10L-41-12Q-39-19-30-19Q-3-21 34-18Q41-16 42-11L46 10Q45 18 36 19Q-15 22-40 18Q-47 17-46 10Z', '#6c492d')
    + path('M-46 8L-40-13Q-37-22-23-21L34-21Q40-19 42-12L45 7Q46 13 37 13Q-3 17-39 13Q-45 13-46 8Z', `url(#${p}bed)`)
    + line('M-34-11q15-4 29-2m17 1 17 1M-36 0q10-3 29-2m18 0 22 2M-35 8l17 1m15 0 32-1', '#8a512f', 2.3)
    + line('M-34-13l14-1M-8-4h13M9 7h12', '#db9a62')
    + oval(-27, 4, 3, 1.7, '#74472c') + oval(27, -6, 2, 1.5, '#ecbb7a')
    + snow('M-40-13Q-33-21-23-19L12-20M28-20L36-18M-36 13L-24 14', 4)
  )).join('');
  const inner = meadow(p)
    + path('M50 76Q168 67 309 76L335 158Q329 183 183 183Q36 182 23 163Z', `url(#${p}earth)`)
    + path('M39 112Q167 126 322 111L325 125Q196 120 35 125Z', '#e4b174')
    + path('M132 78L140 78L133 172H121ZM219 78H226L239 172H227Z', '#e1a467')
    + scarecrow()
    + line('M118 56Q151 26 179 49T247 46T309 61L325 89', 'var(--field-leaf)', 3)
    + [[139,47],[174,51],[206,61],[254,47],[277,49],[306,66]].map(([x,y]) => borderPlants(x, y, .69)).join('')
    + lantern(p, 306, 40) + ridges;
  return fieldSvg(defs, inner, 'farm-bed-svg');
}

function shed(p) {
  const roof = 'M217 44L243 12L312 12L338 42L270 43Z';
  return oval(275, 86, 63, 12, '#57472d3c')
    + path('M224 41L245 16H306L329 39V87H224Z', '#c88851', 1.6, '#865435')
    + path('M268 40H330V87H268Z', '#ffe3b4')
    + rect(230, 42, 42, 43, 1, '#654631') + rect(275, 42, 49, 43, 1, '#785137')
    + path('M231 80L286 55L323 55V83H231Z', '#e6aa52', 1.3, '#a86c33')
    + line('M240 76l25-6m-7 7 35-9m-21-3 22-7m-8 21 27-6m-12-8 15-4', '#ffe497', 3)
    + [226,272,326].map(x => rect(x, 40, 7, 49, 1.8, `url(#${p}post)`)).join('')
    + line('M227 60l15-16m15 0 15 16 14-16m25 0 16 16', '#d5a062', 4)
    + line('M225 44H328', '#8b5432', 6)
    + path('M220 41L245 12L267 40Z', '#ffe2a9')
    + line('M244 16V41M231 39L244 27L256 39', '#b57849', 3)
    + path('M245 13H312L338 41H269Z', `url(#${p}tile)`, 2.6, '#9e5233')
    + line('M255 25H320M262 34H330', '#a3553a', 1.4)
    + [246,257,268,279,290,301,312].map(x =>
      line(`M${x} 14l24 28`, '#a45231', 5.4)
      + line(`M${x} 12l24 28`, '#faad70', 3.4)).join('')
    + line('M219 42L244 11H313', '#863f30', 7)
    + line('M219 40L244 9H313', '#f49761', 5.5)
    + snow('M218 39L244 10H313L334 39H275L252 14', 8)
    + winter(path(roof, '#edf6ff'))
    + lantern(p, 274, 56);
}

export function ranchPenSvg() {
  const p = `rn${++fmSeq}_`;
  const defs = fieldDefs(p) + grad(p + 'tile', [[0, '#f59661'], [1, '#c05739']]);
  const inner = meadow(p)
    + path('M39 88Q82 72 149 82Q232 85 320 76L332 154Q242 199 25 158Z', 'var(--field-turf)', 0, '', 'opacity=".68"')
    + path('M297 80Q284 112 224 121Q185 128 158 171L116 173Q158 119 214 111Q253 104 260 83Z', '#eed18f', 0, '', 'opacity=".45"')
    + [[62,106],[122,152],[158,86],[241,135],[172,138],[275,164],[97,129],[291,115],[47,158],[218,89],[307,150]].map(([x,y]) =>
      at(x,y,1, oval(0, 1, 9, 2.2, '#445a2d1e')
      + path('M-4 0L-8-5L-2-3L0-9L1-2L8-6L5 0Z', 'var(--field-leaf)'))).join('')
    + shed(p)
    + [ [46,91],[70,87],[55,75] ].map(([x,y]) =>
      at(x, y, 1, rect(-12,-12,26,15,3,'#d99337') + rect(-12,-14,26,11,3,'#f6c25f')
        + line('M-10-11l19-1M-7-6h19', '#ffe29b', 2) + line('M-5-14V2M8-14V2','#ad753e',1.5))).join('')
    + path('M272 93L319 93L316 109H279Z', '#ac784b', 1.5, '#895434')
    + path('M272 93L278 87H316L321 93Z', '#94d6dd', 2.5, '#deb37b')
    + line('M283 90H303', '#fff8dc', 1)
    + lantern(p, 110, 39);
  return fieldSvg(defs, inner, 'ranch-pen-svg');
}

function wateringCan() {
  return at(73, 185, .95,
    line('M-12-19Q-35-24-24-8L-12-2M-10-19Q-14-43 9-32L13-18', '#547776', 5)
    + line('M-12-20Q-35-25-24-9L-12-3M-10-20Q-14-44 9-33L13-19', '#b6dcda', 2)
    + path('M9-9L31-25L34-22L13-1Z', '#7caeb7', 1.5, '#517a85')
    + line('M28-27L36-21', '#668b8b', 5)
    + path('M-16-19L13-19L15 0Q0 8-15 1Z', '#83b5bc', 1.4, '#537775')
    + path('M-11-17H-3V1H-10Z', '#b0d6d5')
    + oval(-1, -19, 15, 4.2, '#5d878c', 'stroke="#c1e3df" stroke-width="2"')
    + snow('M-14-19Q-2-23 11-19'));
}

// 前排栅栏与木牌盖住土垄边沿，脚下保留少量草丛与碎石，不给整片田画封闭底板。
export function fieldFrontSvg(kind, label) {
  const p = `ff${++fmSeq}_`;
  const farm = kind === 'farm';
  const boardX = farm ? 193 : 168;
  const fence = rails(p, [[22,143],[31,169],[92,181],[151,185],[210,185],[270,181],[327,169],[338,143]], farm ? .68 : .86);
  const inner = fence
    + [ [19,171,7],[36,182,11],[293,187,10],[307,184,7],[341,156,5] ].map(([x,y,r]) =>
      oval(x, y, r, r * .58, '#878675') + oval(x - 1,y - 2,r * .91,r * .44,'#c7bea2') + snow(`M${x - r * .6} ${y - 4}h${r}`)).join('')
    + [[21,137,.87],[33,177,1],[70,189,.9],[116,188,1.1],[232,190,1.05],[267,186,.72],[329,175,1.1],[341,129,.83]]
      .map(([x,y,s]) => borderPlants(x,y,s)).join('')
    + fieldSeasons()
    + (farm ? wateringCan() : '')
    + at(boardX, 180, 1,
      oval(0, 18, 47, 5, '#40432530')
      + rect(-24, 0, 7, 19, 1, `url(#${p}post)`) + rect(17, 0, 7, 19, 1, `url(#${p}post)`)
      + `<g transform="rotate(${farm ? -3 : 3})">`
      + rect(-36,-18,72,30,6,'#a2653e')
      + rect(-36,-20,72,29,6,'#f2c383','stroke="#b37b47" stroke-width="1.4"')
      + line('M-31-15q12-4 28-2M14 4h16', '#ffdc9c', 1.7)
      + oval(-29,-5,1.9,1.9,'#966445') + oval(29,-5,1.9,1.9,'#966445')
      + `<text x="0" y="2" text-anchor="middle" font-size="21" font-weight="800" fill="#633c24">${label}</text>`
      + snow('M-32-19Q-13-24 6-20L28-20', 5) + '</g>');
  return fieldSvg(fieldDefs(p), inner, 'field-front');
}

// 作物各生长阶段绘本图标
export function cropStageSvg(cropId, stage) {
  if (stage === 'sprout') {
    return makeSvg(48, 48, '', oval(24, 39, 12, 3.8, '#3f271544')
      + path('M24 39V27', 'none', 3, '#69a24c')
      + path('M24 29Q14 26 14 19Q22 18 24 29ZM24 27Q34 24 34 17Q26 16 24 27Z', '#8fd168', 1.3, '#467432'));
  }
  if (stage === 'growing') {
    return makeSvg(48, 48, '', oval(24, 40, 14, 4, '#3f271544')
      + path('M24 40V19', 'none', 3.4, '#5a9440')
      + path('M24 31Q11 28 11 19Q21 18 24 31ZM24 29Q37 26 37 17Q27 16 24 29ZM24 21Q17 11 24 6Q31 11 24 21Z', '#78c259', 1.3, '#3c6b2a'));
  }
  const shadow = oval(24, 41, 14, 4, '#3a241440');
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
  if (cropId === 'sunflower') {
    const petals = Array.from({ length: 10 }, (_, i) => {
      const a = i * 36 * Math.PI / 180;
      const x = 24 + Math.cos(a) * 11;
      const y = 20 + Math.sin(a) * 11;
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.5" ry="3.2" fill="#ffd23d" stroke="#b57d10" stroke-width=".8" transform="rotate(${i * 36} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join('');
    return makeSvg(48, 48, '', shadow
      + path('M24 42V25', 'none', 3.4, '#599441')
      + path('M24 34Q14 34 13 27Q21 26 24 34ZM24 33Q34 32 35 26Q27 25 24 33Z', '#72bc53', 1.1, '#3e6e2c')
      + petals + oval(24, 20, 7.2, 7.2, '#7d4b24', 'stroke="#4a2b14" stroke-width="1.2"')
      + oval(22, 18, 2, 1.3, '#ba7a42'));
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
  // sapling 银杏树苗
  return makeSvg(48, 48, '', shadow
    + path('M24 41V22', 'none', 4, '#8b5c34')
    + oval(24, 17, 13, 11, '#e6be46', 'stroke="#8a6518" stroke-width="1.3"')
    + oval(18, 19, 7, 6.5, '#f6d564') + oval(29, 14, 7.5, 6.5, '#fff09c'));
}

// 背包中一件作物代表一份产物，地里按一垄画。叶丛与土色遮住根部，成熟后也不悬空。
export function fieldCropSvg(id, stage) {
  const small = stage !== 'ready';
  const patch = oval(45, 51, 37, 5, '#57392042');
  const foliage = (x, y, size) => at(x, y, size,
    path('M0 0Q-18-2-20-15Q-6-18 0-1Q-4-22 10-23Q16-10 3-2Q16-15 23-9Q17 2 0 0Z', '#55864a')
    + path('M-1 0Q-15-1-14-9Q-5-11-1 0Q7-15 15-8Q13-2-1 0Z', '#89b74e'));
  if (id === 'wheat' && !small) {
    const stalks = Array.from({ length: 13 }, (_, i) => at(8 + i * 6, i % 2 ? 51 : 47, .8 + i % 3 * .1,
      `<g transform="rotate(${(i - 6) * 1.9})">`
      + line('M0 0V-43', '#ffdb79', 2)
      + path('M0-1Q-8-8-8-19Q-2-16 0-6Q3-18 8-21Q7-11 0-1Z', '#e8a739')
      + [-19, -26, -33].map(y => at(0, y, 1,
        path('M0 0Q-6-3-5-10Q0-8 0-2Q2-9 6-10Q5-3 0 0Z', '#ffd565', .65, '#c18227'))).join('')
      + oval(0,-42,2.4,5.5,'#ffe597') + '</g>')).join('');
    return makeSvg(90, 60, '', patch + stalks);
  }
  if (id === 'carrot' && !small) {
    return makeSvg(90, 60, '', patch + [17,44,71].map((x,i) => at(x, i === 1 ? 53 : 49, .9,
      foliage(0, -12, .93) + line('M0-9Q-4-35 3-42', '#67a140', 3)
      + path('M-10 0Q-15-18 0-18Q15-18 10 0Q0 2-10 0Z', '#f68932', 1.2, '#b05922')
      + line('M-6-12h7M2-5h5', '#ffd08e', 2) + oval(0,1,14,2.4,'#965938'))).join(''));
  }
  const plant = `plant${++fmSeq}`;
  const defs = `<g id="${plant}">${cropStageSvg(id, stage).innerHTML}</g>`;
  const cluster = !small && (id === 'pumpkin' || id === 'strawberry');
  const stems = cluster ? foliage(27, 42, 1.3) + foliage(64, 45, 1.2) : '';
  const size = small ? .93 : id === 'strawberry' ? .88 : 1.16;
  const row = [[17,47,.76], [73,48,.83], [45,53,1]].map(([x,y,s]) =>
    at(x, y, s * size, `<use href="#${plant}" x="-24" y="-41"/>`)).join('');
  return makeSvg(90, 60, defs, patch + stems + row);
}

// 奶牛与绵羊绘本风角色插画
export function ranchAnimalSvg(kind) {
  const p = `ra${++fmSeq}_`;
  if (kind === 'cow') {
    const defs = grad(p + 'bd', [[0, '#ffffff'], [1, '#ece3d5']]);
    const inner = oval(36, 52, 22, 4.5, '#2b3d2438')
      // 尾巴
      + path('M14 30Q6 34 9 43', 'none', 2.4, '#6b5342') + oval(9, 44, 3, 2, '#5c4132')
      // 腿与蹄
      + rect(20, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(38, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(20, 48, 6.5, 4, 1.5, '#4b382d') + rect(38, 48, 6.5, 4, 1.5, '#4b382d')
      // 圆润身体 + 斑块
      + oval(31, 31, 18, 12.5, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.5"')
      + path('M22 21Q29 24 27 32Q21 31 19 25ZM35 28Q41 25 43 32Q39 38 33 34Z', '#694938')
      // 铃铛项圈
      + path('M43 27Q48 33 52 29', 'none', 2.2, '#d85f5f') + oval(47.5, 34, 2.6, 2.6, '#f6c94d', 'stroke="#8e6514" stroke-width=".9"')
      // 头部 + 粉鼻 + 小角 + 耳朵
      + path('M46 15L43 9L49 12ZM57 15L60 9L54 12Z', '#e8cda8', 1, '#6e523a')
      + oval(43, 18, 4.5, 2.8, '#694938', 'transform="rotate(-18 43 18)"')
      + oval(59, 18, 4.5, 2.8, '#f5efe6', 'stroke="#5c4636" stroke-width="1.1" transform="rotate(18 59 18)"')
      + oval(51, 21, 9.5, 8.8, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.4"')
      + oval(51, 25.5, 7.6, 4.8, '#ffb8ba', 'stroke="#a8686a" stroke-width="1"')
      + oval(48.5, 25.5, 1.1, 1.4, '#703d3f') + oval(53.5, 25.5, 1.1, 1.4, '#703d3f')
      + oval(47.5, 19.5, 1.5, 1.8, '#2b2019') + oval(54.5, 19.5, 1.5, 1.8, '#2b2019');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-cow');
  }
  // 绵羊 sheep
  const defs = grad(p + 'wl', [[0, '#fffef9'], [1, '#e8dfd0']]);
  const inner = oval(34, 52, 20, 4.2, '#2b3d2438')
    // 细小深色腿
    + rect(22, 38, 5, 13, 2, '#6b5344') + rect(37, 38, 5, 13, 2, '#6b5344')
    // 云朵蓬松羊毛
    + [[20, 29, 9], [31, 22, 11], [44, 28, 10], [27, 35, 10], [39, 35, 10], [33, 29, 12]]
      .map(([x, y, r]) => oval(x, y, r, r * .88, `url(#${p}wl)`, 'stroke="#b2a491" stroke-width="1.1"')).join('')
    // 脸朝左
    + oval(14, 26, 4.5, 2.5, '#7a5a46', 'transform="rotate(-24 14 26)"')
    + oval(28, 25, 4.5, 2.5, '#7a5a46', 'transform="rotate(24 28 25)"')
    + oval(20, 27, 7.6, 8.2, '#876652', 'stroke="#523c2e" stroke-width="1.3"')
    + oval(20, 19.5, 6.2, 4.2, '#fffef8')
    + oval(17.5, 26, 1.4, 1.6, '#231812') + oval(22.5, 26, 1.4, 1.6, '#231812')
    + path('M18 30q2 1.8 4 0', 'none', 1.2, '#3d281f');
  return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-sheep');
}
