// 图形只解析一次。每个粒子的轨迹由出手时刻和序号决定，暂停、倍速与续局共用战斗时钟。
const shapes = [
  'M-5 -7 A8 8 0 1 1 -5 7 Q5 0 -5 -7',
  'M0 -9 Q9 2 3 6 Q0 8 -3 6 Q-9 2 0 -9',
  'M0 8 C-12 0 -5 -11 0 -5 C5 -11 12 0 0 8',
  'M0 -10 L3 -3 L9 -2 L4 2 L5 8 L0 5 L-5 8 L-4 2 L-9 -2 L-3 -3 Z',
  'M-5 9 Q-8 -5 7 -10 L3 -3 L7 -6 Q5 3 -2 5 L4 4 Z',
  'M-8 8 Q-6 -7 9 -8 Q8 6 -5 7 L3 -2 Z',
  'M-3 7 Q-9 2 -2 -6 L-2 0 Q3 -3 2 -11 Q12 3 2 7 L1 2 Z',
  'M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11',
  'M-9 5 Q2 8 7 2 C13 -7 -4 -11 -3 -1 Q1 -8 4 -1 Q3 5 -9 5',
  'M-7 -5 Q0 6 7 -5 A8 8 0 1 1 -7 -5',
  'M0 -2 C0 -11 10 -7 4 -1 C14 -3 8 8 2 4 C4 13 -6 10 -3 4 C-12 8 -11 -3 -4 -1 C-10 -10 0 -10 0 -2',
  'M0 -11 L5 0 L0 10 L-5 0 Z',
].map(path => new Path2D(path));
const accents = ['#eafaff', '#ecc4ff', '#ffdc66'];
const tau = Math.PI * 2;

function fleck(ctx, shape, x, y, spin, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(scale, scale);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#fffbd7';
  ctx.fillStyle = color;
  ctx.fill(shape);
  ctx.stroke(shape);
  ctx.restore();
}

export function strike(ctx, x, y, u, v, t, k, color, calm) {
  const { rank, type } = t;
  const accent = accents[rank];
  const shape = shapes[type];
  if (calm) {
    fleck(ctx, shape, u, v, 0, 1.2, color);
    return;
  }
  const seed = x * .73 + v * .13 + type;
  const lift = [4, 34, 44, 14, 56, 7, 16, 48, 29, 52, 35, 5][type];
  const p = Math.min(1, k / .48);
  const fade = Math.max(0, (k - .48) / .52);
  const cx = a => x + (u - x) * a;
  const cy = a => y + (v - y) * a - 4 * lift * a * (1 - a);
  ctx.save();
  ctx.lineCap = 'round';
  if (k < .76) {
    const tail = Math.max(0, (k - .18) / .58);
    ctx.globalAlpha = Math.min(1, (.76 - k) * 4);
    ctx.beginPath();
    ctx.moveTo(cx(tail), cy(tail));
    const mid = (p + tail) / 2;
    ctx.quadraticCurveTo(cx(mid), 2 * cy(mid) - (cy(p) + cy(tail)) / 2, cx(p), cy(p));
    for (const [width, ink] of [[14 + rank * 3, color + '60'], [6 + rank, color], [2.6, '#fffde8']]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    // 星屑沿弧线向两侧散开，二星和三星多出一缕随行的紫光或金光。
    for (let i = 1; i <= 5 + rank * 3; i++) {
      const a = tail + (p - tail) * (i / (6 + rank * 3));
      const angle = seed + i * 2.4 + k * 6;
      const r = 4 + (p - a) * 22;
      fleck(ctx, i % 2 ? shape : shapes[7], cx(a) + Math.cos(angle) * r, cy(a) + Math.sin(angle) * r,
        angle, .35 + .18 * Math.sin(i), i % 2 ? color : accent);
    }
    if (!fade) fleck(ctx, shape, cx(p), cy(p), p * 3, 1.3 + rank * .25, color);
  }
  if (fade) {
    ctx.globalAlpha = 1 - fade;
    const radius = 9 + Math.sqrt(fade) * (28 + rank * 10);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rank ? accent : color;
    ctx.beginPath();
    ctx.arc(u, v, radius, 0, tau);
    ctx.stroke();
    if (rank === 2) {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(u, v, radius + 6, 0, tau);
      ctx.stroke();
    }
    const count = 7 + rank * 4;
    for (let i = 0; i < count; i++) {
      const a = seed + i * tau / count;
      const r = radius * (.94 + Math.sin(4 * i) * .42);
      fleck(ctx, i % 3 ? shape : shapes[7], u + Math.cos(a) * r, v + Math.sin(a) * r + 32 * fade * fade,
        a + fade * 3, (1 - fade * .7) * (i % 3 ? .95 : 1.3), i % 3 ? color : accent);
    }
  }
  ctx.restore();
}
