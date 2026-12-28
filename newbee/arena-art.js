import { clamp, WIDTH, HEIGHT } from './arena-engine.mjs?v=1.0.0';

const tau = Math.PI * 2;
const cells = { girl: 0, cat: 1, master: 4, healer: 5, dragon: 6, bat: 7, trader: 8 };
const paths = new Map();

function path(c, d, color, edge, width = 1.5) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const p = paths.get(d);
  if (color) {
    c.fillStyle = color;
    c.fill(p);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(p);
  }
}

function oval(c, x, y, w, h, fill, edge, width = 1) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.lineWidth = width;
    c.strokeStyle = edge;
    c.stroke();
  }
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  oval(c, x, y, r, r, g);
}

function seal(c, r, turn, color) {
  c.save();
  c.rotate(turn);
  oval(c, 0, 0, r, r, null, color, 1.5);
  oval(c, 0, 0, r * 0.84, r * 0.84, null, color);
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    c.save();
    c.translate(0, -r * 0.92);
    path(c, 'M-3 0L0 -7L3 0L0 7Z', color);
    c.restore();
  }
  c.restore();
}

// 金翎、火种和剑气会反复绘制，先把发光边和笔锋画成小纹理。
function bolt(kind) {
  const tile = document.createElement('canvas');
  tile.width = 176;
  tile.height = 108;
  const c = tile.getContext('2d');
  c.scale(2, 2);
  c.translate(60, 27);
  const gold = kind === 'wing' || kind === 'seed';
  const trail = c.createLinearGradient(-56, 0, 6, 0);
  trail.addColorStop(0, gold ? '#ffad1200' : '#02f4ff00');
  trail.addColorStop(1, gold ? '#ffbc31db' : '#00afffff');
  path(c, 'M8 0L-55 -7L-28 0L-55 7Z', trail);
  glow(c, 0, 0, 24, gold ? '#ffbc28ec' : '#56faffef');
  if (kind === 'wing') {
    path(c, 'M12 0Q-2 -2 -6 -8L-20 -11L-10 -4L-16 -5L-4 0L-17 7L-9 6L-20 12L-6 9Q0 3 12 0Z',
      '#ffcb45', '#bc5d0b', 1.2);
    path(c, 'M12 0L-12 -7L-4 -1L-17 1L-4 1L-12 7Z', '#fffad0');
  } else if (kind === 'seed') {
    path(c, 'M9 0Q6 -11 -16 0Q6 11 9 0Z', '#ffb739', '#da4e1e', 1.5);
    oval(c, 2, 0, 5, 3.4, '#fffcc4');
  } else if (kind === 'skill') {
    path(c, 'M-14 -5L11 -4L21 0L11 4L-14 5L-10 10L-17 9L-18 2L-30 1L-30 -1L-18 -2L-17 -9L-10 -10Z',
      '#e5fcff', '#13c7fc', 2);
    path(c, 'M-14 -2L16 0L-14 2Z', '#377ede');
  } else {
    path(c, 'M-12 -16Q34 0 -12 16Q6 1 -12 -16Z', '#66e9ff', '#067cbd', 1.25);
    path(c, 'M-10 -15Q25 0 -10 15Q12 0 -10 -15Z', '#ecffff');
  }
  return tile;
}

const ink = '#311c19';

// 腿分髋、膝两段摆动，前脚在落地期向后收。发尾和围巾略滞后于步伐。
function runner(c, f, dir) {
  c.save();
  c.scale(dir * 0.73, 0.73);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const run = f.moving || f.dodging > 0;
  const t = f.stride;
  const lift = run ? Math.abs(Math.sin(t)) * 4 : Math.sin(f.time * 3) * 1.1;
  c.translate(0, -lift);
  for (const side of [-1, 1]) {
    const swing = run ? side * Math.sin(t) : side * 0.25;
    c.save();
    c.translate(side * 5, 17);
    c.rotate(swing * 0.94 - 0.13);
    path(c, 'M-6 -2L6 -2L5 16L-5 16Z', '#533b39', ink, 2.5);
    c.translate(0, 13);
    c.rotate(run ? 0.46 + side * Math.cos(t) * 0.5 : 0.15);
    path(c, 'M-5 0H5L6 9Q16 11 11 16H-5Z', '#764734', ink, 2.5);
    path(c, 'M-5 3H5', null, '#eab779', 2);
    c.restore();
  }
  c.rotate(run ? 0.16 : 0);
  c.save();
  c.translate(-13, -32);
  c.rotate(Math.sin(t - 0.7) * 0.18 + (run ? 0.38 : 0));
  path(c, 'M0 4Q-8 -18 -29 -5Q-39 3 -42 19Q-26 7 -27 18Q-13 12 -11 3Z', '#533939', ink, 3);
  c.restore();
  c.save();
  c.rotate((run ? 0.18 : -0.2) + Math.sin(8 * f.time) * 0.11);
  path(c, 'M-6 -8Q-20 -15 -34 -6Q-41 -2 -59 -7Q-49 10 -32 5L-40 10Q-20 11 -6 -1Z', '#e44327', '#6d2215', 2);
  path(c, 'M-14 -7Q-30 3 -50 0Q-29 9 -14 -7Z', '#ff9750');
  c.restore();
  path(c, 'M-10 -7L12 -8L16 8L25 22L9 26L5 20L0 27L-25 21L-15 8Z', '#5db4a2', ink, 3);
  path(c, 'M12 -6L-2 11M-19 20L-5 23', null, '#fff4cf', 3);
  path(c, 'M-16 7H16V13H-16Z', '#5d4031', ink, 2);
  oval(c, 5, 10, 3.6, 3.6, '#fad565', ink);
  path(c, 'M-12 -7Q-5 -1 13 -9L15 -3Q2 6 -17 -1Z', '#ff512e', ink, 2);
  oval(c, -15, -39, 11, 10, '#563a35', ink, 3);
  oval(c, -11, -34, 6, 6, '#f05a2c', ink, 2);
  oval(c, 1, -24, 25, 20, '#513533', ink, 3);
  path(c, 'M-5 -19Q8 -28 10 -36Q12 -30 25 -26L24 -15Q21 -4 2 -6Q-6 -6 -7 -13Q-17 -12 -14 -20Z',
    '#ffdbac', ink, 2.5);
  path(c, 'M-17 -32Q-5 -45 10 -38Q-5 -38 -17 -27Z', '#86594a');
  oval(c, 15, -20, 2.6, 4.3, ink);
  oval(c, 11, -14, 3.6, 1.6, '#f6a27a');
  c.save();
  c.translate(-8, 0);
  c.rotate((run ? Math.sin(t) * 0.34 : 0) - 0.18);
  path(c, 'M-6 0L-3 12L13 11L12 0Z', '#91d7bd', ink, 2.5);
  oval(c, 14, 5, 5, 5, '#ffd79f', ink, 2);
  c.translate(21, 6);
  c.rotate(f.cd.strike > 0.25 ? -0.92 : 0.12);
  path(c, 'M-12 -2L1 -2L3 -9L6 -9L6 -3L37 -2L44 0L37 3L6 3L6 9L3 9L1 2L-12 2Z', '#d6faf3', ink, 2);
  path(c, 'M4 -8V8', null, '#ffce59', 3);
  c.restore();
  c.restore();
}

function drawActor(c, f, actor, sheet, reduced) {
  const player = actor === f.hero;
  const r = actor.r;
  const y = player ? 29 : r * 1.09;
  c.save();
  c.translate(actor.x, actor.y);
  oval(c, 0, y, player ? 25 : r, player ? 8 : r * 0.33, '#10201882');
  if (player) {
    oval(c, 0, y, 27, 9, '#6febe633', '#ceffefdc', 1.7);
    if (f.invulnerable > 0) {
      glow(c, 0, 0, 59, '#3effffb5');
      oval(c, 0, 0, 37, 41, '#62fff333', '#aafff4', 2);
    }
    runner(c, f, actor.dir);
  } else {
    c.save();
    c.translate(0, y);
    c.scale(1, 0.35);
    seal(c, r * 1.39, reduced ? 0 : f.time * 0.58, f.rage ? '#ff9966de' : '#ffdb94b9');
    c.restore();
    const size = r * 3.22;
    if (!reduced) c.translate(0, Math.sin(f.time * 3.5) * 4 - 7);
    const cell = cells[actor.art] ?? 6;
    c.scale(actor.art === 'girl' ? actor.dir : -actor.dir, 1);
    if (sheet.naturalWidth) {
      const w = sheet.naturalWidth / 3;
      c.drawImage(sheet, cell % 3 * w + 4, Math.floor(cell / 3) * w + 4, w - 8, w - 12,
        -size / 2, -size / 2, size, size);
    } else oval(c, 0, 0, r, r, '#235e55', '#ffe7af', 4);
  }
  if (actor.flash > 0) glow(c, 0, 0, r + 40, player ? '#ff7543da' : '#f8ffffcb');
  c.restore();
}

function zone(c, w, t, fired) {
  c.save();
  c.translate(w.x, w.y);
  const r = w.r;
  const light = fired ? '#ffe4bb' : '#ffb798';
  const fill = fired ? '#ff9e4f99' : '#f430264f';
  c.lineWidth = 2;
  c.strokeStyle = light;
  c.fillStyle = fill;
  if (w.type === 'rush') {
    const length = Math.hypot(w.end.x - w.x, w.end.y - w.y);
    c.rotate(Math.atan2(w.end.y - w.y, w.end.x - w.x));
    c.fillRect(0, -r, length, 2 * r);
    c.strokeRect(0, -r, length, 2 * r);
    c.fillStyle = '#ff8b63ac';
    c.fillRect(0, -r, length * t, 2 * r);
    oval(c, length, 0, r, r, fill, light);
    for (let i = 0; i < length - 20; i += 46) {
      c.translate(46, 0);
      path(c, 'M-22 -12L-10 0L-22 12', null, light, 3);
    }
  } else if (w.type === 'burst' || w.type === 'stars') {
    const star = w.type === 'stars';
    oval(c, 0, 0, r, r, star ? '#3abcd365' : fill, star ? '#b1ffff' : light, 2);
    oval(c, 0, 0, r * t, r * t, star ? '#82fffc38' : '#ff765966');
    seal(c, r, t * 0.68, star ? '#ecffff' : '#ffe0bd');
  } else {
    c.fillRect(-w.x, -r, WIDTH, 2 * r);
    c.strokeRect(-w.x, -r, WIDTH, 2 * r);
    if (w.type === 'cross') {
      c.fillRect(-r, -w.y, 2 * r, HEIGHT);
      c.strokeRect(-r, -w.y, 2 * r, HEIGHT);
    }
    c.fillStyle = '#ff7459af';
    c.fillRect(-w.x, -r * t, WIDTH, 2 * r * t);
    if (w.type === 'cross') c.fillRect(-r * t, -w.y, 2 * r * t, HEIGHT);
  }
  c.restore();
}

function effect(c, f, e, reduced) {
  const t = 1 - e.life / e.max;
  c.save();
  c.translate(e.x, e.y);
  c.globalAlpha = Math.min(1, (1 - t) * 1.62);
  if (e.type === 'text') {
    c.font = 'bold 22px system-ui, sans-serif';
    c.lineWidth = 3.5;
    c.textAlign = 'center';
    c.strokeStyle = '#281c18de';
    c.fillStyle = e.color;
    const y = reduced ? 0 : -t * 48;
    c.strokeText(e.label, 0, y);
    c.fillText(e.label, 0, y);
  } else if (e.type === 'ghost' && !reduced) {
    c.globalAlpha *= 0.38;
    runner(c, f, e.dir);
  } else if (e.type === 'dust' && !reduced) {
    oval(c, 0, 30, 6 + t * 12, 3 + t * 4, '#fff3cf42', '#e7ffee8a');
  } else if (e.type === 'ring') {
    oval(c, 0, 0, Math.max(1, e.r * t), Math.max(1, e.r * t), e.color + '25', e.color, 4);
  } else if (e.type === 'slash') {
    c.rotate(e.a - 0.84 + t * 1.63);
    c.scale(e.r / 44, e.r / 44);
    path(c, 'M10 -39Q63 -12 28 32Q50 -12 10 -39Z', '#d5fff8');
  } else if (e.type === 'spark' && !reduced) {
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8);
      c.fillStyle = e.color;
      c.fillRect(14 + 28 * t, -1.3, 14 - t * 13, 2.6);
    }
  } else if (e.type === 'thunder') {
    glow(c, 0, 0, 108, '#f97f39ee');
    const d = 'M28 -830L-14 -253L8 -211L-15 -75L9 -45L0 0';
    path(c, d, null, '#fa9855', 18);
    path(c, d, null, '#fffcd7', 6);
    oval(c, 0, 0, 30 + 60 * t, 9 + 20 * t, null, '#fff1ba', 4);
  } else if (e.type === 'stars') {
    glow(c, 0, 0, e.r, '#6de9ffff');
    for (let i = -3; i <= 3; i++) {
      c.save();
      c.translate(i * 34, (i % 2) * 28);
      c.rotate(0.18);
      path(c, 'M0 34L-8 -60L0 -600L8 -60Z', '#f5fff6', '#55ddff', 3);
      c.restore();
    }
  }
  c.restore();
}

export function createPainter(canvas, reduced) {
  const c = canvas.getContext('2d', { alpha: false });
  const tiles = Object.fromEntries(['wing', 'seed', 'skill', 'strike'].map(k => [k, bolt(k)]));
  const bg = new Image();
  const cast = new Image();
  bg.src = new URL('./battlefield.webp?v=1.0.0', import.meta.url);
  cast.src = new URL('./cast.webp?v=1.0.0', import.meta.url);
  const ready = Promise.allSettled([bg.decode(), cast.decode()]);
  let scale, vw, vh;
  let left = 0;
  let top = 0;

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    scale = Math.max(w / WIDTH, h / HEIGHT);
    vw = w / scale;
    vh = h / scale;
  }

  function point(x, y) {
    return { x: left + x / scale, y: top + y / scale };
  }

  function draw(f) {
    const { hero, boss, input, time } = f;
    // 竖屏时让镜头随人走，并给对手方向留出更多视野。
    const look = clamp((boss.x - hero.x) * 0.36, -vw * 0.24, vw * 0.24);
    left = clamp(hero.x + look - vw / 2, 0, WIDTH - vw);
    top = clamp(hero.y + clamp((boss.y - hero.y) * 0.29, -vh * 0.13, vh * 0.13) - vh * 0.46, 0, HEIGHT - vh);
    c.setTransform(canvas.width / vw, 0, 0, canvas.height / vh, 0, 0);
    c.translate(-left, -top);
    c.lineJoin = 'round';
    c.fillStyle = '#355952';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (bg.naturalWidth) c.drawImage(bg, 0, 0, WIDTH, HEIGHT);
    c.fillStyle = f.rage ? '#38152d38' : '#08222b2b';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (!reduced.matches) for (let i = 0; i < 43; i++) {
      const x = (i * 271 + time * (19 + i % 20)) % WIDTH;
      const y = (i * 71 + time * 16 + Math.sin(time * 1.6 + i) * 12) % HEIGHT;
      oval(c, x, y, 2.5 + Math.sin(i + time), 1.4, '#ffccc98c');
    }
    if (input.target) {
      oval(c, input.target.x, input.target.y, 16, 7, '#b5ffff50', '#e4ffef', 2);
    }
    for (const w of f.warnings) zone(c, w, 1 - w.delay / w.max, false);
    for (const e of f.effects) {
      if (e.type === 'ghost' || e.type === 'dust') effect(c, f, e, reduced.matches);
      if (e.type === 'thunder') {
        c.save();
        c.globalAlpha = e.life / e.max;
        zone(c, { ...e, type: e.pattern }, 1, true);
        c.restore();
      }
    }
    const first = hero.y + 29 > boss.y + boss.r ? boss : hero;
    drawActor(c, f, first, cast, reduced.matches);
    drawActor(c, f, first === hero ? boss : hero, cast, reduced.matches);
    for (const b of f.shots) {
      if (b.x < left - 60 || b.x > left + vw + 60 || b.y < top - 60 || b.y > top + vh + 60) continue;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.a);
      c.drawImage(tiles[b.enemy ? b.ring ? 'seed' : 'wing' : b.slot], -60, -27, 88, 54);
      c.restore();
    }
    for (const e of f.effects) {
      if (e.type !== 'ghost' && e.type !== 'dust') effect(c, f, e, reduced.matches);
    }
    // 明亮的腰间标记是玩家的实际受击判定中心。
    oval(c, hero.x, hero.y, hero.r, hero.r, '#4fe9ea38', '#ebfff9cd', 1.4);
    oval(c, hero.x, hero.y, 3.1, 3.1, '#fff', '#0b7d82');
    if (input.aim) {
      const { x, y } = input.aim;
      oval(c, x, y, 13, 13, null, '#bafff9', 1.8);
      oval(c, x, y, 3, 3, '#effff1');
    }
    if (boss.x < left || boss.x > left + vw || boss.y < top || boss.y > top + vh) {
      const x = clamp(boss.x, left + 23, left + vw - 23);
      const y = clamp(boss.y, top + vh * 0.16, top + vh * 0.78);
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(boss.y - y, boss.x - x));
      path(c, 'M-9 -12L13 0L-9 12L-4 0Z', '#ffd46d', '#5c2719', 2);
      c.restore();
    }
  }

  return { ready, resize, draw, point };
}
