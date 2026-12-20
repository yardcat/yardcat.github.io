export const VIEW = { w: 640, h: 540 };
export const TREE_BASE_Y = 510;

export const branchPositions = [
  [184, 248], [443, 248], [262, 333], [377, 328], [315, 193], [497, 197],
];

// 银杏叶色板：由深到浅依次为阴影 → 高光（下标 0 最深）
export const leafPalettes = {
  growing: ['#2f5e39', '#497f45', '#68a252', '#8bc067', '#b4da8a'],
  flowering: ['#4e7834', '#7ca13c', '#b4b93c', '#e0c642', '#f7e078'],
  fruiting: ['#b87412', '#d99618', '#f0b828', '#fad452', '#fff098'],
};
export const maplePalettes = {
  green: ['#264f33', '#3b7044', '#589452', '#7bb764', '#a8d585'],
  autumn: ['#6d1f23', '#9d3028', '#c8482f', '#e56d3d', '#f7a25c'],
};
export const cherryPalette = ['#ad556f', '#cf7891', '#e89eb3', '#f5c2d1', '#fff0f5'];
export const ginsengPalette = ['#cc9852', '#e4b76e', '#f2cf8c', '#fbe1ab', '#fff2d0'];
const applePalette = ['#17483b', '#236449', '#398659', '#64a964', '#9bcf79'];

const ornamentImages = new Map();
function drawOrnament(context, id, x, y, size, angle) {
  let image = ornamentImages.get(id);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.onload = () => document.dispatchEvent(new Event('garden:tree-ornament-ready'));
    image.src = new URL(`./tree-ornaments/${id}.webp?v=1`, import.meta.url).href;
    ornamentImages.set(id, image);
  }
  if (!image.complete || !image.naturalWidth) return false;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.drawImage(image, -size * 1.2, -size * 1.2, size * 2.4, size * 2.4);
  context.restore();
  return true;
}

export function paintGoldenApple(context, x, y, size, angle = 0) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(size, size);
  const gold = context.createRadialGradient(-.34, -.28, .04, -.14, -.15, 1.1);
  gold.addColorStop(0, '#fffbc2');
  gold.addColorStop(.32, '#ffe867');
  gold.addColorStop(.65, '#ffc21d');
  gold.addColorStop(.89, '#e58308');
  gold.addColorStop(1, '#ffcf47');
  context.beginPath();
  context.moveTo(0, -.52);
  context.bezierCurveTo(-.58, -.86, -1.04, -.36, -.79, .36);
  context.bezierCurveTo(-.51, 1.15, -.23, .78, 0, .82);
  context.bezierCurveTo(.29, .78, .57, 1.12, .8, .33);
  context.bezierCurveTo(1.03, -.35, .6, -.86, 0, -.52);
  context.closePath();
  context.fillStyle = gold;
  context.fill();
  context.lineWidth = .065;
  context.strokeStyle = '#9d570c';
  context.stroke();
  ellipse(context, 0, -.45, .18, .056, '#b06d14');
  context.beginPath();
  context.moveTo(0, -.45);
  context.quadraticCurveTo(.015, -.83, -.18, -1);
  context.strokeStyle = '#66401f';
  context.lineCap = 'round';
  context.lineWidth = .11;
  context.stroke();
  context.beginPath();
  context.moveTo(-.04, -.72);
  context.quadraticCurveTo(.12, -1.21, .66, -1.02);
  context.quadraticCurveTo(.46, -.55, -.04, -.72);
  context.fillStyle = '#96ce44';
  context.fill();
  context.strokeStyle = '#346926';
  context.lineWidth = .06;
  context.stroke();
  ellipse(context, -.5, -.23, .09, .18, '#fffef0', .58);
  paintSparkle(context, .59, -.36, .24, '#ffffed');
  context.restore();
}

export function paintGinsengFruit(context, x, y, size, angle, color) {
  if (drawOrnament(context, 'ginseng', x, y, size, angle)) return;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(size, size);
  // 仙果柔光背晕
  const glow = context.createRadialGradient(0, -.1, .1, 0, -.1, .95);
  glow.addColorStop(0, '#fff2b055');
  glow.addColorStop(1, '#fff2b000');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, -.1, .95, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = color;
  context.strokeStyle = '#b98550';
  context.lineWidth = .055;
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(0, -.58);
  context.bezierCurveTo(-.48, -.62, -.57, -.18, -.48, .26);
  context.bezierCurveTo(-.45, .45, -.28, .48, -.25, .55);
  context.bezierCurveTo(-.39, .87, -.08, .88, 0, .62);
  context.bezierCurveTo(.08, .88, .39, .87, .25, .55);
  context.bezierCurveTo(.28, .48, .45, .45, .48, .26);
  context.bezierCurveTo(.57, -.18, .48, -.62, 0, -.58);
  context.closePath();
  context.fill();
  context.stroke();
  context.beginPath();
  context.arc(0, -.52, .37, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.lineWidth = .12;
  context.strokeStyle = color;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-.38, -.02); context.quadraticCurveTo(-.6, .04, -.47, .24);
  context.moveTo(.38, -.02); context.quadraticCurveTo(.6, .04, .47, .24);
  context.stroke();
  context.fillStyle = '#5c914d';
  context.beginPath();
  context.ellipse(-.13, -.88, .25, .1, .4, 0, Math.PI * 2);
  context.ellipse(.13, -.88, .25, .1, -.4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#6f4838';
  context.beginPath();
  context.arc(-.12, -.53, .035, 0, Math.PI * 2);
  context.arc(.12, -.53, .035, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#9b6656';
  context.lineWidth = .035;
  context.beginPath();
  context.arc(0, -.46, .08, .15, Math.PI - .15);
  context.stroke();
  context.fillStyle = '#ee9c86';
  context.beginPath();
  context.arc(-.22, -.43, .05, 0, Math.PI * 2);
  context.arc(.22, -.43, .05, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function paintGoldTreasure(context, x, y, size, angle, ingot) {
  if (drawOrnament(context, ingot ? 'ingot' : 'coin', x, y, size, angle)) return;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  const shine = context.createLinearGradient(-size, -size, size, size);
  shine.addColorStop(0, '#fff7bd');
  shine.addColorStop(.4, '#f5ca48');
  shine.addColorStop(1, '#c48d06');
  context.fillStyle = shine;
  context.strokeStyle = '#a06e04';
  context.lineWidth = Math.max(.6, size * .09);
  context.beginPath();
  if (ingot) {
    context.moveTo(-size, -.35 * size);
    context.quadraticCurveTo(-size * .9, size * .6, 0, size * .6);
    context.quadraticCurveTo(size * .9, size * .6, size, -.35 * size);
    context.quadraticCurveTo(size * .52, -.12 * size, size * .34, -.46 * size);
    context.quadraticCurveTo(0, -size * .82, -size * .34, -.46 * size);
    context.quadraticCurveTo(-size * .52, -.12 * size, -size, -.35 * size);
  } else {
    context.arc(0, 0, size * .72, 0, Math.PI * 2);
  }
  context.closePath();
  context.fill();
  context.stroke();
  if (!ingot) {
    context.strokeStyle = '#fff3ab';
    context.beginPath();
    context.arc(0, 0, size * .5, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#a06e04';
    context.fillRect(-size * .14, -size * .14, size * .28, size * .28);
  }
  context.restore();
}

export function paintCherryBlossom(context, x, y, size, angle, color) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const a = i * Math.PI * 2 / 5;
    context.beginPath();
    context.ellipse(Math.cos(a) * size * .39, Math.sin(a) * size * .39, size * .49, size * .35, a, 0, Math.PI * 2);
    context.fill();
  }
  // 温柔粉芯与金色花蕊
  context.fillStyle = '#f28fa888';
  context.beginPath();
  context.arc(0, 0, size * .24, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffe59c';
  for (let i = 0; i < 5; i += 1) {
    const a = i * Math.PI * 2 / 5 + .3;
    context.beginPath();
    context.arc(Math.cos(a) * size * .18, Math.sin(a) * size * .18, Math.max(.6, size * .07), 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

export function paintCherryPetal(context, x, y, size, angle, color) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, size * .65);
  context.bezierCurveTo(-size, 0, -size * .65, -size, 0, -size * .45);
  context.bezierCurveTo(size * .65, -size, size, 0, 0, size * .65);
  context.fill();
  context.restore();
}

export function paintMapleLeaf(context, x, y, size, angle, color, vein = true) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(size, size);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, -1.15);
  for (const [px, py] of [[.21,-.65],[.52,-.91],[.48,-.48],[.95,-.57],[.67,-.19],[1,-.03],[.42,.16],[.32,.46],[.08,.38],[0,.8],[-.08,.38],[-.32,.46],[-.42,.16],[-1,-.03],[-.67,-.19],[-.95,-.57],[-.48,-.48],[-.52,-.91],[-.21,-.65]]) context.lineTo(px, py);
  context.closePath();
  context.fill();
  if (vein) {
    context.strokeStyle = '#fff5e04f';
    context.lineWidth = .05;
    context.beginPath();
    context.moveTo(0, .55); context.lineTo(0, -.75);
    context.moveTo(0, .1); context.lineTo(-.52, -.28);
    context.moveTo(0, .1); context.lineTo(.52, -.28);
    context.stroke();
  }
  context.restore();
}

const clusters = [
  [145, 206, 52, 36], [190, 162, 58, 44], [236, 124, 58, 39],
  [295, 92, 54, 42], [350, 112, 62, 43], [408, 136, 52, 44],
  [468, 168, 55, 40], [518, 212, 49, 36], [462, 228, 58, 42],
  [394, 200, 48, 46], [330, 176, 58, 42], [264, 184, 50, 44],
  [204, 224, 50, 38], [238, 286, 56, 38], [406, 279, 56, 39],
];

const branches = [
  [18, 'M319 412 Q302 329 257 280 Q221 240 154 202'],
  [16, 'M325 364 Q358 298 404 269 Q451 238 505 199'],
  [13, 'M316 326 Q333 236 313 193 Q295 149 301 91'],
  [9, 'M261 285 Q247 218 233 171 Q219 145 223 125'],
  [7.5, 'M226 248 Q192 247 157 230 Q142 223 133 203'],
  [7.5, 'M408 266 Q423 222 421 182 Q417 151 405 132'],
  [6.5, 'M445 244 Q466 248 493 235 Q515 224 530 208'],
  [6.5, 'M323 244 Q345 206 353 160 Q356 119 345 106'],
  [5.5, 'M287 323 Q251 326 221 293'],
  [5.5, 'M373 307 Q405 309 429 279'],
  // 细梢枝增强轮廓细腻度
  [3.5, 'M198 212 Q178 186 172 158'],
  [3.5, 'M284 218 Q265 168 272 128'],
  [3.5, 'M372 222 Q382 182 396 154'],
  [3.5, 'M468 215 Q488 188 498 164'],
  [3, 'M242 288 Q210 278 190 264'],
  [3, 'M424 268 Q452 272 478 262'],
];

const TRUNK = 'M258 511 Q296 496 305 448 Q311 398 312 340 Q316 304 316 266 Q332 304 329 342 Q324 384 334 430 Q340 482 382 510 Q334 500 306 511Z';

export const treasureTrees = {
  'tree-money': {
    ingot: true,
    palette: ['#31534a', '#447968', '#669982', '#8fba91', '#c3d6a3'],
    clusters: [
      [132, 198, 66, 26], [180, 235, 58, 26], [222, 162, 64, 27], [259, 301, 54, 30],
      [272, 235, 56, 25], [318, 122, 68, 28], [353, 185, 65, 29], [377, 300, 57, 29],
      [412, 222, 56, 26], [440, 159, 63, 27], [469, 245, 58, 26], [516, 190, 62, 26],
    ],
    branches: [
      [20, 'M319 420 Q297 339 250 301 Q192 250 132 198'],
      [18, 'M326 387 Q367 336 415 273 Q453 217 518 190'],
      [13, 'M319 350 Q301 258 318 122'],
      [8, 'M258 316 Q248 259 222 162'], [8, 'M365 338 Q378 305 412 222'],
      [7, 'M311 244 Q356 208 440 159'], [6, 'M222 280 Q192 251 177 235'],
      [6, 'M424 263 Q452 249 484 242'],
    ],
  },
  'tree-gold': {
    ingot: false,
    palette: ['#3b582a', '#62833b', '#8ba647', '#b4c866', '#d8df8c'],
    clusters: [
      [162, 202, 44, 43], [200, 145, 45, 43], [245, 201, 46, 46], [261, 93, 45, 40],
      [320, 75, 47, 42], [320, 150, 49, 43], [376, 111, 46, 44], [421, 172, 46, 43],
      [487, 153, 47, 44], [495, 215, 44, 43], [433, 250, 46, 43],
      [372, 284, 49, 44], [261, 289, 48, 43], [200, 239, 39, 35],
    ],
    branches: [
      [18, 'M319 418 Q294 339 246 287 Q212 251 162 202'],
      [17, 'M328 394 Q369 329 419 272 Q455 224 487 153'],
      [15, 'M320 351 Q327 230 320 75'], [9, 'M319 253 Q288 151 261 93'],
      [9, 'M323 239 Q355 175 376 111'], [8, 'M238 278 Q202 214 200 145'],
      [8, 'M398 294 Q414 252 421 172'], [7, 'M454 232 Q477 221 505 200'],
    ],
  },
};

export const treasureSeasons = {
  spring: { perCluster: 1, spacing: 2, fallChance: .12 },
  summer: { perCluster: 1, spacing: 1, fallChance: .22 },
  autumn: { perCluster: 4, spacing: 1, fallChance: .7 },
  winter: { perCluster: 0, spacing: 1, fallChance: 0 },
};

export function paintTreasureLeaf(context, x, y, size, angle, color, pointed) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(size, size);
  context.beginPath();
  if (pointed) {
    context.moveTo(0, -.95);
    context.bezierCurveTo(.82, -.55, .76, .55, 0, .93);
    context.bezierCurveTo(-.76, .55, -.82, -.55, 0, -.95);
  } else {
    context.ellipse(0, 0, .73, .67, 0, 0, Math.PI * 2);
  }
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = '#fff6ba55';
  context.lineWidth = .06;
  context.beginPath();
  context.moveTo(0, pointed ? .8 : .55);
  context.quadraticCurveTo(-.22, .04, 0, pointed ? -.78 : -.52);
  context.stroke();
  context.restore();
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ellipse(context, x, y, rx, ry, color, rotation = 0) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function paintSparkle(context, x, y, r, color = '#fff9c4') {
  context.save();
  context.translate(x, y);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, -r);
  context.quadraticCurveTo(r * .18, -r * .18, r, 0);
  context.quadraticCurveTo(r * .18, r * .18, 0, r);
  context.quadraticCurveTo(-r * .18, r * .18, -r, 0);
  context.quadraticCurveTo(-r * .18, -r * .18, 0, -r);
  context.closePath();
  context.fill();
  context.restore();
}

// 银杏叶：扇形，顶部中央有缺口，增加柔和边缘与精细叶脉。
export function paintGinkgoLeaf(context, x, y, size, angle, color, vein = true) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.translate(0, size * .5);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, 0);
  context.bezierCurveTo(-size * .2, -size * .3, -size, -size * .52, -size, -size * .98);
  context.quadraticCurveTo(-size * .5, -size * 1.28, -size * .05, -size * 1.0);
  context.lineTo(0, -size * .86);
  context.lineTo(size * .05, -size * 1.0);
  context.quadraticCurveTo(size * .5, -size * 1.28, size, -size * .98);
  context.bezierCurveTo(size, -size * .52, size * .2, -size * .3, 0, 0);
  context.fill();
  if (vein) {
    context.strokeStyle = '#ffffff4d';
    context.lineWidth = Math.max(.5, size * .05);
    context.beginPath();
    for (const spread of [-.58, -.24, .24, .58]) {
      context.moveTo(0, 0);
      context.lineTo(size * spread, -size * .92);
    }
    context.stroke();
  }
  context.restore();
}

function paintGround(context) {
  // 宽阔柔美的多层树荫 + 漏光斑驳阳光
  context.save();
  context.translate(324, TREE_BASE_Y + 2);
  context.scale(1, .165);
  const wideShade = context.createRadialGradient(0, 0, 20, 0, 0, 178);
  wideShade.addColorStop(0, '#1e392f54');
  wideShade.addColorStop(.52, '#22403430');
  wideShade.addColorStop(1, '#22403400');
  ellipse(context, 0, 0, 178, 178, wideShade);
  const coreShade = context.createRadialGradient(0, 0, 8, 0, 0, 92);
  coreShade.addColorStop(0, '#1b2e2668');
  coreShade.addColorStop(1, '#1b2e2600');
  ellipse(context, 0, 0, 92, 92, coreShade);
  context.restore();

  // 斑驳树下日光圆斑
  for (const [dx, dy, rx, ry] of [[248, 508, 14, 4], [282, 513, 10, 3], [362, 511, 16, 4.2], [405, 506, 11, 3.2]]) {
    ellipse(context, dx, dy, rx, ry, '#fff8c738');
  }
}

function paintTrunk(context) {
  const bark = context.createLinearGradient(264, 0, 380, 0);
  bark.addColorStop(0, '#3e3127');
  bark.addColorStop(.26, '#655140');
  bark.addColorStop(.52, '#8d765d');
  bark.addColorStop(.76, '#b0977b');
  bark.addColorStop(1, '#41342a');
  const trunk = new Path2D(TRUNK);
  context.fillStyle = bark;
  context.fill(trunk);
  context.save();
  context.clip(trunk);

  // 树冠下方投影与根部接地暗部
  const verticalShade = context.createLinearGradient(0, 265, 0, 512);
  verticalShade.addColorStop(0, '#231a136b');
  verticalShade.addColorStop(.25, '#231a1300');
  verticalShade.addColorStop(.82, '#231a1300');
  verticalShade.addColorStop(1, '#1f181154');
  context.fillStyle = verticalShade;
  context.fillRect(250, 265, 140, 250);

  // 右侧暖阳受光面
  const sunStrip = context.createLinearGradient(316, 300, 348, 490);
  sunStrip.addColorStop(0, '#ffeec828');
  sunStrip.addColorStop(.55, '#ffeec836');
  sunStrip.addColorStop(1, '#ffeec80c');
  context.fillStyle = sunStrip;
  context.beginPath();
  context.moveTo(319, 280);
  context.quadraticCurveTo(327, 365, 333, 445);
  context.quadraticCurveTo(340, 482, 362, 507);
  context.lineTo(340, 507);
  context.quadraticCurveTo(322, 440, 317, 340);
  context.closePath();
  context.fill();

  // 顺着树干走势的曲线树皮沟壑与亮棱
  const random = randomSource(77);
  context.lineCap = 'round';
  for (let line = 0; line < 38; line += 1) {
    const t = random();
    const y = 278 + t * 222;
    const sway = (y - 380) * .045;
    const x = 306 + sway + (random() - .5) * 40;
    const length = 18 + random() * 36;
    const bend = (random() - .5) * 7;
    const width = .75 + random() * 1.25;
    context.strokeStyle = '#33261d4c';
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + bend, y + length * .5, x + bend * .5, y + length);
    context.stroke();
    context.strokeStyle = '#f8e9d228';
    context.lineWidth = Math.max(.5, width * .65);
    context.beginPath();
    context.moveTo(x + 1.2, y + 1);
    context.quadraticCurveTo(x + bend + 1.2, y + length * .5, x + bend * .5 + 1.2, y + length - 1);
    context.stroke();
  }

  // 树节与周围年轮纹理
  context.strokeStyle = '#3a2b205a';
  context.lineWidth = 1.2;
  context.beginPath();
  context.ellipse(319, 396, 3.6, 6, .12, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = '#3a2a2060';
  context.beginPath();
  context.ellipse(319, 396, 1.8, 3.2, .12, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#f4e0c22d';
  context.lineWidth = .9;
  context.beginPath();
  context.arc(319.5, 396, 7.6, -.8, 1.15);
  context.stroke();

  // 盘根苔藓与根叉阴影
  for (const [mx, my, rx, ry] of [[276, 505, 11, 3.5], [296, 507, 9, 3], [344, 505, 9, 2.8], [362, 507, 8, 2.6]]) {
    ellipse(context, mx, my, rx, ry, '#5b824a62', -.1);
  }
  context.strokeStyle = '#33261d52';
  context.lineWidth = 1.6;
  for (const [x1, y1, cx, cy, x2, y2] of [
    [304, 476, 294, 496, 274, 509],
    [329, 474, 340, 494, 363, 508],
  ]) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.quadraticCurveTo(cx, cy, x2, y2);
    context.stroke();
  }
  context.restore();
}

function paintBranches(context, paths = branches) {
  context.lineCap = 'round';
  for (const [width, path] of paths) {
    const branch = new Path2D(path);
    if (width > 8) {
      context.save();
      context.translate(width * .08, width * .13);
      context.strokeStyle = '#35281f48';
      context.lineWidth = width * .92;
      context.stroke(branch);
      context.restore();
    }
    context.strokeStyle = width > 9 ? '#675340' : width > 5 ? '#79634b' : '#897258';
    context.lineWidth = width;
    context.stroke(branch);
    context.strokeStyle = '#f8e9d22c';
    context.lineWidth = Math.max(.9, width * .24);
    context.save();
    context.translate(-width * .12, -width * .16);
    context.stroke(branch);
    context.restore();
  }
}

// 柔和树冠体积晕底：消除叶片间零散漏空，营造蓬松水彩绘本光感
function paintCanopyVolume(context, palette, canopy) {
  for (const [x, y, rx, ry] of canopy) {
    const r = Math.max(rx, ry) * 1.12;
    const g = context.createRadialGradient(x - rx * .18, y - ry * .28, r * .12, x, y + ry * .08, r);
    g.addColorStop(0, palette[3] + 'd8');
    g.addColorStop(.56, palette[2] + 'b8');
    g.addColorStop(.86, palette[0] + '88');
    g.addColorStop(1, palette[0] + '00');
    context.save();
    context.translate(x, y);
    context.scale(rx / r * 1.1, ry / r * 1.1);
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.fillStyle = g;
    context.fill();
    context.restore();
  }
}

// 果实避开风铃挂点，换季和重绘时保留原来的挂果位置。
const applePositions = [
  [295, 98], [224, 127], [353, 122], [419, 144], [167, 171],
  [258, 178], [373, 191], [479, 176], [131, 220], [212, 212],
  [287, 211], [424, 215], [526, 222], [488, 248], [253, 269],
  [216, 302], [384, 274], [430, 298],
];
const autumnApples = [[263, 107], [387, 132], [309, 150], [209, 166], [450, 176], [163, 209], [395, 232], [266, 307]];

function paintFoliage(context, phase, treeStyle, season) {
  const apple = treeStyle === 'tree-golden-apple';
  const maple = treeStyle === 'tree-maple';
  const cherry = treeStyle === 'tree-cherry';
  const treasureTree = treasureTrees[treeStyle];
  const canopy = treasureTree?.clusters ?? clusters;
  const ginseng = treeStyle === 'tree-ginseng';
  const palette = treasureTree?.palette ?? (
    apple ? applePalette
    : ginseng && season === 'autumn' ? ginsengPalette
    : cherry ? cherryPalette
      : maple ? maplePalettes[season === 'autumn' ? 'autumn' : 'green']
        : ginseng ? maplePalettes.green
          : (leafPalettes[phase] ?? leafPalettes.growing));
  const paintLeaf = apple || treasureTree
    ? (ctx, x, y, size, angle, color) => paintTreasureLeaf(ctx, x, y, size, angle, color, apple || treasureTree.ingot)
    : cherry ? paintCherryBlossom
      : maple ? paintMapleLeaf
        : paintGinkgoLeaf;
  const random = randomSource(2026);

  if (ginseng && season === 'autumn') {
    // 茂密翠绿仙叶托底，再点缀柔和金光与可爱人形仙果
    paintFoliage(context, phase, 'tree-ginseng', 'summer');
    for (const [x, y, rx, ry] of clusters) {
      for (let fruit = 0; fruit < 4; fruit += 1) {
        const angle = random() * Math.PI * 2;
        const distance = Math.sqrt(random()) * .78;
        paintGinsengFruit(context, x + Math.cos(angle) * rx * distance,
          y + Math.sin(angle) * ry * distance, 12 + random() * 4,
          (random() - .5) * .28, ginsengPalette[1 + Math.floor(random() * 4)]);
      }
      if (random() > .4) paintSparkle(context, x + (random() - .5) * rx, y + (random() - .5) * ry, 5 + random() * 4, '#fff7c4');
    }
    return;
  }

  // 第 1 层：柔和体积底晕，使树冠饱满立体
  paintCanopyVolume(context, palette, canopy);

  // 第 2 层：暗部背光叶片，奠定厚重层次
  for (const [x, y, rx, ry] of canopy) {
    for (let leaf = 0; leaf < 26; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      paintLeaf(context, x + Math.cos(angle) * rx * distance,
        y + ry * .22 + Math.sin(angle) * ry * distance,
        9.5 + random() * 5.2, random() * Math.PI * 2, palette[0], false);
    }
  }
  // 第 3 层：中调过渡叶片
  for (const [x, y, rx, ry] of canopy) {
    for (let leaf = 0; leaf < 24; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      const px = x + Math.cos(angle) * rx * distance;
      const py = y + Math.sin(angle) * ry * distance;
      const shade = Math.max(1, Math.min(3, Math.round(1.5 + (y - py) / ry * 1.1 + (random() - .5) * 1.2)));
      paintLeaf(context, px, py, 8 + random() * 5, random() * Math.PI * 2, palette[shade], true);
    }
  }
  // 第 4 层：受光顶层亮叶
  for (const [x, y, rx, ry] of canopy) {
    for (let leaf = 0; leaf < 22; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * .92;
      const px = x + Math.cos(angle) * rx * distance;
      const py = y - ry * .12 + Math.sin(angle) * ry * distance * .85;
      const light = (y - py) / ry * .55 + .55 + (random() - .5) * .45;
      const shade = Math.max(2, Math.min(4, Math.round(light * 4)));
      paintLeaf(context, px, py, 6.8 + random() * 4.8, random() * Math.PI * 2, palette[shade], true);
    }
    // 樱花与金黄树种增加柔美光斑与微光星芒
    if (cherry) {
      paintSparkle(context, x + (random() - .5) * rx * 1.1, y - ry * .25 + (random() - .5) * ry * .6, 4.5 + random() * 3, '#fff9fcdd');
    } else if (phase === 'fruiting') {
      paintSparkle(context, x + (random() - .5) * rx * 1.1, y - ry * .2 + (random() - .5) * ry * .7, 5.5 + random() * 4.5, '#fff9c7ee');
    }
  }
  if (apple) {
    const positions = season === 'autumn' ? [...applePositions, ...autumnApples] : applePositions;
    const fruitRandom = randomSource(128);
    for (const [x, y] of positions) {
      paintGoldenApple(context, x, y, 15 + fruitRandom() * 5, (fruitRandom() - .5) * .52);
    }
  }
  if (treasureTree) {
    const { perCluster, spacing } = treasureSeasons[season] ?? treasureSeasons.winter;
    for (let i = 0; perCluster && i < canopy.length; i += spacing) {
      const [x, y, rx, ry] = canopy[i];
      for (let fruit = 0; fruit < perCluster; fruit += 1) {
        const px = x + (random() - .5) * rx * 1.2;
        const py = y + (random() - .26) * ry * 1.12;
        const size = 11 + random() * 4;
        paintGoldTreasure(context, px, py, size, (random() - .5) * .45, treasureTree.ingot);
        if (fruit === 0) paintSparkle(context, px + size * .65, py - size * .6, 3.5);
      }
    }
  }
  if (season === 'winter') {
    const snow = treasureTree?.clusters.map(([x, y, rx, ry]) => [x, y - ry * .7, rx * .64, ry * .29]);
    paintWinterSnowCaps(context, snow);
  }
}

// 冬季在银杏树冠顶层和两侧外簇铺上蓬松厚实的积雪，保留底面淡蓝背阴与下方透出的叶片层次。
function paintWinterSnowCaps(context, tops = [
    [144, 184, 40, 14], [190, 134, 46, 17], [236, 98, 48, 16],
    [295, 64, 48, 18], [352, 82, 52, 18], [410, 108, 44, 17],
    [468, 142, 46, 15], [516, 190, 38, 13], [462, 202, 34, 11],
    [202, 198, 30, 10],
]) {
  context.save();
  for (const [x, y, rx, ry] of tops) {
    // 背阴浅蓝底边（体现积雪厚度）
    context.fillStyle = 'rgba(182, 206, 228, .86)';
    context.beginPath();
    context.moveTo(x - rx * 1.02, y + ry * .38);
    context.bezierCurveTo(x - rx * .76, y - ry * 1.05, x - rx * .12, y - ry * 1.25, x + rx * .14, y - ry * .92);
    context.bezierCurveTo(x + rx * .55, y - ry * 1.18, x + rx * .92, y - ry * .42, x + rx * 1.02, y + ry * .36);
    context.bezierCurveTo(x + rx * .62, y + ry * .86, x + rx * .2, y + ry * .62, x, y + ry * .76);
    context.bezierCurveTo(x - rx * .28, y + ry * .6, x - rx * .68, y + ry * .84, x - rx * 1.02, y + ry * .38);
    context.fill();

    // 蓬松柔白雪帽主面
    const grad = context.createLinearGradient(x, y - ry * 1.1, x, y + ry * .5);
    grad.addColorStop(0, '#fbfdff');
    grad.addColorStop(0.65, '#eef5fb');
    grad.addColorStop(1, '#d3e2ef');
    context.fillStyle = grad;
    context.beginPath();
    context.moveTo(x - rx * .96, y + ry * .12);
    context.bezierCurveTo(x - rx * .72, y - ry * 1.08, x - rx * .12, y - ry * 1.28, x + rx * .14, y - ry * .95);
    context.bezierCurveTo(x + rx * .56, y - ry * 1.22, x + rx * .9, y - ry * .46, x + rx * .96, y + ry * .1);
    context.bezierCurveTo(x + rx * .54, y + ry * .48, x + rx * .18, y + ry * .26, x, y + ry * .42);
    context.bezierCurveTo(x - rx * .28, y + ry * .26, x - rx * .62, y + ry * .48, x - rx * .96, y + ry * .12);
    context.fill();
  }
  // 树杈拐角处的两点软雪
  context.fillStyle = 'rgba(244, 249, 254, .88)';
  context.beginPath();
  context.ellipse(302, 306, 13, 4.5, -.28, 0, Math.PI * 2);
  context.ellipse(342, 314, 11, 4, .32, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

// 保持树枝、挂件和点击命中使用同一套设计坐标。合影离屏绘制时沿用原来的两倍画布。
export function drawTree(canvas, phase, treeStyle, season, scale = 2) {
  const width = VIEW.w * scale;
  const height = VIEW.h * scale;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d');
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, VIEW.w, VIEW.h);
  paintGround(context);
  paintTrunk(context);
  paintBranches(context, treasureTrees[treeStyle]?.branches);
  paintFoliage(context, phase, treeStyle, season);
}
