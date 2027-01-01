// 远山、灯火和水纹只在画幅变化时重绘。动态的烟雾、火光和倒影由演出画布叠加。
export function paintLandscape(canvas, shoreMask) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio, Math.sqrt(3200000 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  // 只缓存山脊所在的窄带，演出画布用它裁掉山后的火光和烟。
  shoreMask.width = canvas.width;
  shoreMask.height = Math.ceil(.16 * canvas.height);
  const mask = shoreMask.getContext('2d');
  mask.scale(shoreMask.width / w, shoreMask.height / (.16 * h));
  const shore = h * .595;
  mask.translate(0, .16 * h - shore);
  const water = h - shore;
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
  function ridge(points, color, shadow) {
    const path = new Path2D();
    function rock(x1, y1, x2, y2, jitter) {
      if (x2 - x1 < 1.8) return path.lineTo(x2, y2);
      const x = (x1 + x2) / 2;
      const y = (y1 + y2) / 2 + (random() - .5) * jitter;
      rock(x1, y1, x, y, jitter * .64);
      rock(x, y, x2, y2, jitter * .64);
    }
    const step = w / (points.length - 1);
    path.moveTo(0, shore);
    path.lineTo(0, shore - points[0] * h);
    for (let i = 1; i < points.length; i++) {
      rock((i - 1) * step, shore - points[i - 1] * h, i * step, shore - points[i] * h, h * .018);
    }
    path.lineTo(w, shore);
    ctx.fillStyle = color;
    ctx.fill(path);
    mask.globalAlpha = shadow;
    mask.fill(path);
  }
  ridge([.104,.138,.082,.105,.054,.071,.037,.028,.065,.052,.09,.075,.123,.098], '#252941ec', .17);
  ridge([.103,.084,.059,.044,.066,.042,.02,.016,.036,.054,.077,.061,.09], '#151f38', .56);
  ridge([.058,.05,.021,.029,.018,.012,.016,.029,.023,.04,.05], '#090f21', 1);

  // 河面上横向碎波，靠近观众的波纹更宽、更稀。
  for (let i = 0; i < w * 1.7; i++) {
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
    const distance = (.04 + random() ** 2 * .49) * water;
    for (let j = 0; j < 23; j++) {
      const p = random();
      ctx.globalAlpha = (1 - p) * random() * .47;
      ctx.fillRect(x + (random() - .5) * (4 + p * 19), shore + p * distance,
        unit * (1 + random() * (3 + p * 11)), unit * .92);
    }
    ctx.globalAlpha = 1;
  }
}
