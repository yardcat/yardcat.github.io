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

function paintLeaf(context, x, y, size, angle, color) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(-size, 0);
  context.quadraticCurveTo(-size * .08, -size * .66, size, 0);
  context.quadraticCurveTo(-size * .05, size * .61, -size, 0);
  context.fill();
  context.strokeStyle = '#f2f3be44';
  context.lineWidth = .75;
  context.beginPath();
  context.moveTo(-size * .65, 0);
  context.lineTo(size * .65, 0);
  context.stroke();
  context.restore();
}

function paintFlower(context, x, y, size) {
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = petal * Math.PI * 2 / 5;
    ellipse(context, x + Math.cos(angle) * size * .65, y + Math.sin(angle) * size * .65,
      size * .72, size * .46, petal < 2 ? '#f5a0af' : '#ffced4', angle);
  }
  ellipse(context, x, y, size * .29, size * .29, '#d76a75');
  ellipse(context, x - 1, y - 1, size * .13, size * .13, '#ffe3a0');
}

function paintPeach(context, x, y, size, angle) {
  paintLeaf(context, x + size * .35, y - size * .84, size * .84, -.6, '#496a35');
  const color = context.createRadialGradient(x - size * .4, y - size * .6, 1, x, y, size * 1.45);
  color.addColorStop(0, '#ffe9a5');
  color.addColorStop(.52, '#ffbb7b');
  color.addColorStop(1, '#d45d58');
  ellipse(context, x, y, size * .97, size * 1.05, color, angle);
  context.beginPath();
  context.moveTo(x + 1, y - size * .66);
  context.quadraticCurveTo(x + size * .48, y, x + size * .14, y + size * .73);
  context.strokeStyle = '#b2574f80';
  context.lineWidth = 1.1;
  context.stroke();
}

export function drawTree(canvas, phase) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  ellipse(context, 327, 506, 86, 17, '#31421e36', -.06);
  ellipse(context, 330, 505, 54, 9, '#36442146', -.05);

  const bark = context.createLinearGradient(297, 0, 346, 0);
  bark.addColorStop(0, '#74472e');
  bark.addColorStop(.45, '#a57449');
  bark.addColorStop(1, '#5c3527');
  context.fillStyle = bark;
  context.fill(new Path2D('M286 506 Q307 488 309 437 Q311 383 312 334 Q318 302 318 274 Q329 307 328 341 Q323 382 332 426 Q333 478 354 505 Q324 497 309 506Z'));
  context.lineCap = 'round';
  for (const [width, path] of branches) {
    const branch = new Path2D(path);
    context.strokeStyle = width > 9 ? '#775038' : '#946442';
    context.lineWidth = width;
    context.stroke(branch);
    context.strokeStyle = '#c4915d95';
    context.lineWidth = Math.max(1.2, width * .25);
    context.stroke(branch);
  }

  const random = randomSource(2026);
  const colors = ['#315b36', '#487941', '#638a48', '#7f9f50', '#9caf5e', '#b9bf70'];
  for (const [x, y, rx, ry] of clusters) {
    for (let leaf = 0; leaf < 38; leaf += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random());
      const px = x + Math.cos(angle) * rx * distance;
      const py = y + Math.sin(angle) * ry * distance;
      const shade = Math.min(5, Math.floor(random() * 4) + (py < y ? 2 : 0));
      paintLeaf(context, px, py, 8 + random() * 14, angle + random() - .5, colors[shade]);
    }
  }

  const scatter = randomSource(448);
  if (phase === 'flowering') {
    for (const [x, y, rx, ry] of clusters) {
      for (let flower = 0; flower < 7; flower += 1) {
        paintFlower(context, x + (scatter() - .5) * rx * 1.7,
          y + (scatter() - .5) * ry * 1.7, 4 + scatter() * 5);
      }
    }
  }
  if (phase === 'fruiting') {
    for (const [x, y, rx, ry] of clusters) {
      paintPeach(context, x + (scatter() - .5) * rx, y + scatter() * ry * .7,
        10 + scatter() * 7, scatter() - .5);
    }
  }
}
