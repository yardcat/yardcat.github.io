// 山、灯火和岸边草丛只在画幅变化时重绘。动态的烟雾、火光和倒影由演出画布叠加。
export function paintLandscape(canvas) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio, Math.sqrt(3200000 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  const shore = h * .595;
  const water = h * .215;
  const unit = Math.max(.67, Math.min(1.45, w / 840, h / 600));
  let seed = 2027;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function glow(x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let i = 0; i < w * h / 1540; i++) {
    const x = random() * w;
    const y = random() * shore * .9;
    const size = (.45 + random() ** 5 * 1.66) * unit;
    if (size > 1.5) glow(x, y, size * 3.5, '#94b6ff50');
    ctx.globalAlpha = (.22 + random() * .64) * (1 - y / shore);
    ctx.fillStyle = i % 9 ? '#bedaff' : '#ffe3bb';
    ctx.fillRect(x, y, size, size);
    ctx.globalAlpha = 1;
  }

  // 每一层山脊先确定大轮廓，再在相邻山峰间逐级细分岩石的起伏。
  function ridge(points, color) {
    function rock(x1, y1, x2, y2, jitter) {
      if (x2 - x1 < 1.8) return ctx.lineTo(x2, y2);
      const x = (x1 + x2) / 2;
      const y = (y1 + y2) / 2 + (random() - .5) * jitter;
      rock(x1, y1, x, y, jitter * .64);
      rock(x, y, x2, y2, jitter * .64);
    }
    const step = w / (points.length - 1);
    ctx.beginPath();
    ctx.moveTo(0, shore);
    ctx.lineTo(0, shore - points[0] * h);
    for (let i = 1; i < points.length; i++) {
      rock((i - 1) * step, shore - points[i - 1] * h, i * step, shore - points[i] * h, h * .018);
    }
    ctx.lineTo(w, shore);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ridge([.104,.138,.082,.105,.054,.071,.037,.028,.065,.052,.09,.075,.123,.098], '#3b345be8');
  ridge([.103,.084,.059,.044,.066,.042,.02,.016,.036,.054,.077,.061,.09], '#222749');
  ridge([.058,.05,.021,.029,.018,.012,.016,.029,.023,.04,.05], '#0c142c');

  // 河面上横向碎波，靠近观众的波纹更宽、更稀。
  for (let i = 0; i < w * .95; i++) {
    const p = random() ** 1.7;
    ctx.fillStyle = i % 3 ? '#a9dcff18' : '#02082a33';
    ctx.fillRect(random() * w, shore + p * water, (.22 + random()) * (4 + p * 43), .4 + p * 1.2);
  }
  for (let i = 0; i < w / 22; i++) {
    const x = random() * w;
    const y = shore - (1 + random() * 4) * unit;
    const amber = i % 6 !== 0;
    const color = amber ? '#ffd08c' : '#bceaff';
    glow(x, y, unit * (6 + random() * 16), color + '49');
    ctx.fillStyle = color;
    const n = Math.ceil(random() * 5);
    for (let j = 0; j < n; j++) {
      ctx.fillRect(x + j * 4 * unit, y - random() * 3 * unit, .65 + random() * unit * 1.85, unit);
    }
    const distance = (.07 + random() ** 2 * .74) * water;
    for (let j = 0; j < 23; j++) {
      const p = random();
      ctx.globalAlpha = (1 - p) * random() * .47;
      ctx.fillRect(x + (random() - .5) * (4 + p * 19), shore + p * distance,
        unit * (1 + random() * (3 + p * 11)), unit * .92);
    }
    ctx.globalAlpha = 1;
  }

  const edge = x => h * (.812 - .039 * (x / w * 2 - 1) ** 2) + 1.6 * Math.sin(x / w * 21);
  const grass = ctx.createLinearGradient(0, .79 * h, 0, h);
  grass.addColorStop(0, '#152846');
  grass.addColorStop(.31, '#101d32');
  grass.addColorStop(1, '#030716');
  ctx.fillStyle = grass;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x++) ctx.lineTo(x, edge(x));
  ctx.lineTo(w, h);
  ctx.fill();
  for (let i = 0; i < w * 3.3; i++) {
    const x = random() * w;
    const p = random() ** 2.8;
    const y = edge(x) + h * .22 * p;
    const tall = Math.abs(2 * x / w - 1) ** 4;
    const length = unit * (1 + random() * (5 + p * 11 + tall * 28));
    const bend = (random() - .42) * length;
    ctx.fillStyle = i % 4 ? '#040d20ba' : '#33456085';
    ctx.beginPath();
    ctx.moveTo(x - unit, y);
    ctx.quadraticCurveTo(x, y - length * .55, x + bend, y - length);
    ctx.lineTo(x + unit, y);
    ctx.fill();
    if (random() < .009) glow(x + bend, y - length, unit * (1 + random() * 3), '#ffc96eaf');
  }
}
