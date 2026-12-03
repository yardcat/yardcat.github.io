export const VIEW = { w: 640, h: 540 };
const SCALE = 2;

export const branchPositions = [
  [184, 248], [443, 248], [262, 333], [377, 328], [315, 193], [497, 197],
];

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

const TRUNK = 'M270 510 Q300 496 306 450 Q310 400 311 340 Q316 304 316 270 Q331 306 329 342 Q324 384 333 430 Q336 482 372 509 Q330 500 310 510Z';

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

function paintLeaf(context, x, y, size, angle, color, vein = '#f2f3be55') {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(-size, 0);
  context.quadraticCurveTo(-size * .08, -size * .66, size, 0);
  context.quadraticCurveTo(-size * .05, size * .61, -size, 0);
  context.fill();
  context.strokeStyle = vein;
  context.lineWidth = .7;
  context.beginPath();
  context.moveTo(-size * .65, 0);
  context.lineTo(size * .65, 0);
  context.stroke();
  context.restore();
}

function paintFlower(context, x, y, size) {
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = petal * Math.PI * 2 / 5 - Math.PI / 2;
    const px = x + Math.cos(angle) * size * .62;
    const py = y + Math.sin(angle) * size * .62;
    const gradient = context.createRadialGradient(x, y, 0, px, py, size);
    gradient.addColorStop(0, '#f08aa0');
    gradient.addColorStop(.55, '#ffbfcb');
    gradient.addColorStop(1, '#fff0f2');
    ellipse(context, px, py, size * .74, size * .52, gradient, angle);
  }
  ellipse(context, x, y, size * .3, size * .3, '#d96a7a');
  for (let stamen = 0; stamen < 6; stamen += 1) {
    const angle = stamen * Math.PI / 3;
    ellipse(context, x + Math.cos(angle) * size * .3, y + Math.sin(angle) * size * .3,
      size * .08, size * .08, '#ffd870');
  }
}

function paintPeach(context, x, y, size, angle) {
  context.save();
  context.strokeStyle = '#5f4125';
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(x, y - size);
  context.lineTo(x + size * .1, y - size * 1.5);
  context.stroke();
  context.restore();
  paintLeaf(context, x + size * .55, y - size * 1.2, size * .95, -.5, '#4f7a38');
  paintLeaf(context, x - size * .5, y - size * 1.15, size * .8, Math.PI + .6, '#5b8a3e');
  ellipse(context, x + 1, y + size * .2, size, size * .95, '#a8454a30', angle);
  const color = context.createRadialGradient(x - size * .4, y - size * .5, 1, x, y, size * 1.4);
  color.addColorStop(0, '#fff0b8');
  color.addColorStop(.38, '#ffc387');
  color.addColorStop(.78, '#ee7d68');
  color.addColorStop(1, '#c9485a');
  ellipse(context, x, y, size * .97, size * 1.05, color, angle);
  context.beginPath();
  context.moveTo(x + 1, y - size * .7);
  context.quadraticCurveTo(x + size * .5, y, x + size * .12, y + size * .76);
  context.strokeStyle = '#a5465080';
  context.lineWidth = 1.2;
  context.stroke();
  ellipse(context, x - size * .38, y - size * .38, size * .22, size * .13, '#ffffffaa', -.7);
}

function paintGround(context) {
  ellipse(context, 322, 508, 128, 22, '#2d3d1c30', -.04);
  ellipse(context, 326, 506, 88, 14, '#2d3d1c40', -.04);
  ellipse(context, 326, 505, 52, 8, '#2d3d1c55');
}

function paintTrunk(context) {
  const bark = context.createLinearGradient(280, 0, 370, 0);
  bark.addColorStop(0, '#4f2d20');
  bark.addColorStop(.3, '#855435');
  bark.addColorStop(.58, '#b4814f');
  bark.addColorStop(.82, '#6e4229');
  bark.addColorStop(1, '#47281d');
  const trunk = new Path2D(TRUNK);
  context.fillStyle = bark;
  context.fill(trunk);

  context.save();
  context.clip(trunk);
  const random = randomSource(77);
  context.lineCap = 'round';
  for (let line = 0; line < 46; line += 1) {
    const x = 296 + random() * 46;
    const y = 300 + random() * 205;
    const length = 14 + random() * 36;
    context.strokeStyle = random() > .45 ? '#3f241b66' : '#d9a76d55';
    context.lineWidth = .8 + random() * 1.5;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + (random() - .5) * 6, y + length / 2, x + (random() - .5) * 4, y + length);
    context.stroke();
  }
  for (let knot = 0; knot < 3; knot += 1) {
    const x = 308 + knot * 9;
    const y = 380 + knot * 42;
    ellipse(context, x, y, 4.5, 7, '#3b221a88');
    ellipse(context, x - 1, y - 1, 2.5, 4, '#1f110c66');
  }
  const moss = context.createLinearGradient(0, 440, 0, 510);
  moss.addColorStop(0, '#6c8a3f00');
  moss.addColorStop(1, '#5d7a3a88');
  context.fillStyle = moss;
  context.fillRect(260, 440, 130, 80);
  context.restore();

  context.strokeStyle = '#3e2419';
  context.lineWidth = 1.2;
  context.stroke(trunk);
}

function paintBranches(context) {
  context.lineCap = 'round';
  for (const [width, path] of branches) {
    const branch = new Path2D(path);
    context.strokeStyle = '#3f2519';
    context.lineWidth = width + 2.4;
    context.stroke(branch);
    context.strokeStyle = width > 9 ? '#7b5037' : '#946442';
    context.lineWidth = width;
    context.stroke(branch);
    context.strokeStyle = '#d3a06c99';
    context.lineWidth = Math.max(1.2, width * .22);
    context.save();
    context.translate(-width * .12, -width * .14);
    context.stroke(branch);
    context.restore();
  }
}

function paintFoliage(context) {
  const random = randomSource(2026);
  const dark = ['#1f4228', '#27502f', '#2f5c34'];
  const colors = ['#315b36', '#487941', '#638a48', '#7f9f50', '#9caf5e', '#b9bf70', '#cfd283'];

  // 底层阴影团：给树冠体积感
  for (const [x, y, rx, ry] of clusters) {
    ellipse(context, x + 3, y + ry * .35, rx * 1.05, ry * .95, '#16331c88');
  }
  for (const [x, y, rx, ry] of clusters) {
    for (let leaf = 0; leaf < 26; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      paintLeaf(context, x + Math.cos(angle) * rx * distance * 1.02,
        y + ry * .22 + Math.sin(angle) * ry * distance * .95,
        9 + random() * 12, angle + random() - .5, dark[Math.floor(random() * 3)], '#0000');
    }
  }
  // 中上层叶片：上亮下暗
  for (const [x, y, rx, ry] of clusters) {
    for (let leaf = 0; leaf < 40; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      const px = x + Math.cos(angle) * rx * distance;
      const py = y + Math.sin(angle) * ry * distance;
      const light = (y - py) / ry * .5 + .45 + (random() - .5) * .5;
      const shade = Math.max(0, Math.min(6, Math.round(light * 6)));
      paintLeaf(context, px, py, 8 + random() * 13, angle + random() - .5, colors[shade]);
    }
  }
  // 高光斑点
  for (const [x, y, rx, ry] of clusters) {
    for (let spark = 0; spark < 5; spark += 1) {
      const angle = random() * Math.PI;
      paintLeaf(context, x - rx * .2 + random() * rx * .5, y - ry * (.3 + random() * .5),
        5 + random() * 5, -angle, '#f1f2a088', '#0000');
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
  // 树根
  context.lineCap = 'round';
  for (const [x1, x2, y2] of [[300, 262, 512], [338, 384, 513], [312, 296, 518], [326, 344, 518]]) {
    context.strokeStyle = '#4a2b1d';
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(x1, 495);
    context.quadraticCurveTo((x1 + x2) / 2, 508, x2, y2);
    context.stroke();
  }
  paintTrunk(context);
  paintBranches(context);
  paintFoliage(context);

  const scatter = randomSource(448);
  if (phase === 'flowering') {
    for (const [x, y, rx, ry] of clusters) {
      for (let flower = 0; flower < 9; flower += 1) {
        paintFlower(context, x + (scatter() - .5) * rx * 1.8,
          y + (scatter() - .5) * ry * 1.8, 4.5 + scatter() * 5.5);
      }
    }
    // 落在树下的花瓣
    for (let petal = 0; petal < 26; petal += 1) {
      ellipse(context, 220 + scatter() * 220, 494 + scatter() * 20, 3.2, 1.7, '#ffc4d0cc', scatter() * 3);
    }
  }
  if (phase === 'fruiting') {
    for (const [x, y, rx, ry] of clusters) {
      paintPeach(context, x + (scatter() - .5) * rx, y + scatter() * ry * .7,
        10 + scatter() * 7, scatter() - .5);
    }
  }
}
