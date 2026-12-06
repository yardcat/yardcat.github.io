export const VIEW = { w: 640, h: 540 };
export const TREE_BASE_Y = 510;
const SCALE = 2;

export const branchPositions = [
  [184, 248], [443, 248], [262, 333], [377, 328], [315, 193], [497, 197],
];

// 银杏叶色板：由浅到深依次为高光 → 阴影（下标 0 最深）
export const leafPalettes = {
  growing: ['#3f6f3f', '#55874a', '#6c9d57', '#86b268', '#a1c47f'],
  flowering: ['#5f8a3d', '#8aa63f', '#b9b83f', '#dcbf3e', '#efd467'],
  fruiting: ['#c98716', '#e0a420', '#efbd30', '#f6d252', '#fbe686'],
};

const clusters = [
  [150, 205, 46, 32], [192, 166, 52, 40], [235, 128, 53, 35],
  [293, 96, 47, 38], [347, 115, 58, 40], [405, 138, 47, 41],
  [464, 169, 49, 36], [514, 210, 43, 33], [460, 225, 54, 39],
  [394, 199, 42, 43], [330, 177, 53, 39], [267, 185, 45, 41],
  [207, 222, 45, 34], [240, 285, 52, 35], [405, 278, 52, 36],
];

const branches = [
  [17, 'M319 409 Q302 329 257 280 Q221 240 154 202'],
  [15, 'M325 361 Q358 298 404 269 Q451 238 505 199'],
  [12, 'M316 324 Q333 236 313 193 Q295 149 301 91'],
  [8, 'M261 285 Q247 218 233 171 Q219 145 223 125'],
  [7, 'M226 248 Q192 247 157 230 Q142 223 133 203'],
  [7, 'M408 266 Q423 222 421 182 Q417 151 405 132'],
  [6, 'M445 244 Q466 248 493 235 Q515 224 530 208'],
  [6, 'M323 244 Q345 206 353 160 Q356 119 345 106'],
  [5, 'M287 323 Q251 326 221 293'],
  [5, 'M373 307 Q405 309 429 279'],
];

const TRUNK = 'M274 510 Q302 496 307 450 Q311 400 312 340 Q316 304 316 270 Q331 306 329 342 Q324 384 333 430 Q336 482 368 509 Q330 502 310 510Z';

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

// 银杏叶：扇形，顶部中央有缺口。(x, y) 为叶片中心，angle 为旋转。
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
    context.strokeStyle = '#ffffff40';
    context.lineWidth = Math.max(.5, size * .05);
    context.beginPath();
    for (const spread of [-.55, -.2, .2, .55]) {
      context.moveTo(0, 0);
      context.lineTo(size * spread, -size * .9);
    }
    context.stroke();
  }
  context.restore();
}

function paintGround(context) {
  context.save();
  context.translate(323, TREE_BASE_Y);
  context.scale(1, .16);
  const shade = context.createRadialGradient(0, 0, 7, 0, 0, 104);
  shade.addColorStop(0, '#263e365e');
  shade.addColorStop(.43, '#263e363f');
  shade.addColorStop(1, '#263e3600');
  ellipse(context, 0, 0, 104, 104, shade);
  context.restore();
}

function paintTrunk(context) {
  const bark = context.createLinearGradient(280, 0, 368, 0);
  bark.addColorStop(0, '#46392f');
  bark.addColorStop(.28, '#6a5846');
  bark.addColorStop(.52, '#917d65');
  bark.addColorStop(.74, '#ab957c');
  bark.addColorStop(1, '#43372d');
  const trunk = new Path2D(TRUNK);
  context.fillStyle = bark;
  context.fill(trunk);
  context.save();
  context.clip(trunk);

  // 树冠下方阴影与根部接地暗部，让树干更有纵深感。
  const verticalShade = context.createLinearGradient(0, 270, 0, 510);
  verticalShade.addColorStop(0, '#2a20185c');
  verticalShade.addColorStop(.24, '#2a201800');
  verticalShade.addColorStop(.82, '#2a201800');
  verticalShade.addColorStop(1, '#2620184a');
  context.fillStyle = verticalShade;
  context.fillRect(270, 270, 110, 245);

  // 右侧受光面柔和高光带。
  const sunStrip = context.createLinearGradient(316, 310, 336, 480);
  sunStrip.addColorStop(0, '#f5e6cf20');
  sunStrip.addColorStop(.55, '#f5e6cf2a');
  sunStrip.addColorStop(1, '#f5e6cf08');
  context.fillStyle = sunStrip;
  context.beginPath();
  context.moveTo(319, 285);
  context.quadraticCurveTo(327, 365, 332, 445);
  context.quadraticCurveTo(337, 482, 353, 505);
  context.lineTo(336, 505);
  context.quadraticCurveTo(322, 440, 317, 340);
  context.closePath();
  context.fill();

  // 顺着树干走势的曲线树皮沟壑与亮棱。
  const random = randomSource(77);
  context.lineCap = 'round';
  for (let line = 0; line < 32; line += 1) {
    const t = random();
    const y = 285 + t * 212;
    const sway = (y - 380) * .04;
    const x = 304 + sway + (random() - .5) * 32;
    const length = 16 + random() * 34;
    const bend = (random() - .5) * 6;
    const width = .75 + random() * 1.15;
    context.strokeStyle = '#362a2146';
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + bend, y + length * .5, x + bend * .5, y + length);
    context.stroke();
    context.strokeStyle = '#f2e4cf22';
    context.lineWidth = Math.max(.5, width * .65);
    context.beginPath();
    context.moveTo(x + 1.1, y + 1);
    context.quadraticCurveTo(x + bend + 1.1, y + length * .5, x + bend * .5 + 1.1, y + length - 1);
    context.stroke();
  }

  // 树节与周边年轮纹理。
  context.strokeStyle = '#3b2e2452';
  context.lineWidth = 1.1;
  context.beginPath();
  context.ellipse(319, 396, 3.2, 5.4, .12, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = '#42332854';
  context.beginPath();
  context.ellipse(319, 396, 1.5, 2.8, .12, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#f0dec626';
  context.lineWidth = .8;
  context.beginPath();
  context.arc(319.5, 396, 6.8, -.8, 1.1);
  context.stroke();

  // 根部几缕苔藓点缀与根叉阴影。
  for (const [mx, my, rx, ry] of [[292, 503, 7, 2.6], [305, 506, 6, 2.2], [344, 504, 5.5, 2]]) {
    ellipse(context, mx, my, rx, ry, '#5f764c4a', -.1);
  }
  context.strokeStyle = '#352a2148';
  context.lineWidth = 1.4;
  for (const [x1, y1, cx, cy, x2, y2] of [
    [304, 480, 298, 496, 286, 508],
    [329, 476, 336, 494, 351, 507],
  ]) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.quadraticCurveTo(cx, cy, x2, y2);
    context.stroke();
  }
  context.restore();
}

function paintBranches(context) {
  context.lineCap = 'round';
  for (const [width, path] of branches) {
    const branch = new Path2D(path);
    if (width > 9) {
      context.save();
      context.translate(width * .08, width * .12);
      context.strokeStyle = '#3a2e2544';
      context.lineWidth = width * .92;
      context.stroke(branch);
      context.restore();
    }
    context.strokeStyle = width > 9 ? '#6b5946' : '#7c6850';
    context.lineWidth = width;
    context.stroke(branch);
    context.strokeStyle = '#f3e5ce28';
    context.lineWidth = Math.max(1, width * .22);
    context.save();
    context.translate(-width * .12, -width * .16);
    context.stroke(branch);
    context.restore();
  }
}

function paintFoliage(context, phase) {
  const palette = leafPalettes[phase] ?? leafPalettes.growing;
  const random = randomSource(2026);

  // 底层：较暗的叶片，给树冠体积
  for (const [x, y, rx, ry] of clusters) {
    for (let leaf = 0; leaf < 22; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      paintGinkgoLeaf(context, x + Math.cos(angle) * rx * distance,
        y + ry * .2 + Math.sin(angle) * ry * distance,
        9 + random() * 5, random() * Math.PI * 2, palette[0], false);
    }
  }
  // 上层：由下到上逐渐变亮
  for (const [x, y, rx, ry] of clusters) {
    for (let leaf = 0; leaf < 34; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      const px = x + Math.cos(angle) * rx * distance;
      const py = y + Math.sin(angle) * ry * distance;
      const light = (y - py) / ry * .5 + .5 + (random() - .5) * .55;
      const shade = Math.max(1, Math.min(4, Math.round(light * 4)));
      paintGinkgoLeaf(context, px, py, 7 + random() * 5, random() * Math.PI * 2, palette[shade]);
    }
  }
}

export function drawTree(canvas, phase) {
  canvas.width = VIEW.w * SCALE;
  canvas.height = VIEW.h * SCALE;
  const context = canvas.getContext('2d');
  context.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  context.clearRect(0, 0, VIEW.w, VIEW.h);
  paintGround(context);
  paintTrunk(context);
  paintBranches(context);
  paintFoliage(context, phase);
}
