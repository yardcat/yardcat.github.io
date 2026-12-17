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
  'M-4 -8 L-11 0 L-4 8 L-1 5 L-6 0 L-1 -5 Z M4 -8 L11 0 L4 8 L1 5 L6 0 L1 -5 Z',
  'M0 9 Q-13 6 -10 -6 L-3 -9 L0 -3 L3 -9 L10 -6 Q14 5 0 9 Z',
  'M-7 -9 L2 -9 L8 0 L2 9 L-7 9 L-1 0 Z',
  'M0 4 L0 -10 L10 -7 L10 -3 L3 -5 L3 4 A5 4 0 1 1 0 4 Z',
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

const clamp = n => Math.max(0, Math.min(1, n));

// 轮廓压深一层，让白色高光在明亮的草地和石板路上也能看清。
function stroke(ctx, width, color) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function light(ctx, ink, width) {
  stroke(ctx, width * 2.1, ink + '45');
  stroke(ctx, width + 2, '#11224565');
  stroke(ctx, width, ink);
  stroke(ctx, width * .36, '#ffffeb');
}

function ring(ctx, x, y, rx, ry, color, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  stroke(ctx, width, color);
}

export function glint(ctx, x, y, r, ink) {
  if (r < .5) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.55);
  g.addColorStop(0, '#ffffef');
  g.addColorStop(.24, ink + 'ee');
  g.addColorStop(1, ink + '00');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
  fleck(ctx, shapes[7], x, y, 0, r / 10, '#fffde5');
}

export function arrival(ctx, x, y, k, ink, rank) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = clamp((k - .47) / .53);
  const size = Math.min(1, k * 5);
  const gold = rank === 2 ? '#ffdc66' : '#fff3bb';
  const beam = ctx.createLinearGradient(0, 0, 0, -165);
  beam.addColorStop(0, ink + 'ba');
  beam.addColorStop(.3, ink + '60');
  beam.addColorStop(1, ink + '00');
  ctx.globalAlpha = (1 - pulse) * size;
  ctx.fillStyle = beam;
  ctx.fillRect(-34, -165, 68, 165);
  for (let i = 0; i < 9; i++) {
    const a = i * tau / 9 + k * 2;
    const r = 47 * size;
    const h = (i * 47 + k * 145) % 143;
    ctx.fillRect(Math.cos(a) * r, -h, 2, h);
    fleck(ctx, shapes[7], Math.cos(a) * r, Math.sin(a) * 14 - h, a, .35 + .6 * (1 - h / 143), gold);
  }
  ring(ctx, 0, 0, 48 * size, 17 * size, ink, 6);
  ring(ctx, 0, 0, 48 * size, 17 * size, gold);
  if (pulse > 0) {
    const r = 33 + Math.sqrt(pulse) * (50 + rank * 9);
    ring(ctx, 0, 0, r, r * .42, ink, 9 * (1 - pulse));
    ring(ctx, 0, 0, r + 3, r * .42 + 1, '#fffec5', 3);
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12 + .1;
      fleck(ctx, shapes[3], r * Math.cos(a), r * .42 * Math.sin(a) - 24 * Math.sin(pulse * Math.PI),
        a + 4 * pulse, (1 - pulse) * .95, gold);
    }
  }
  ctx.restore();
}

const sword = new Path2D('M10 0 L-7 -6 -53 -5 -60 -15 -65 -14 -61 -3 -82 -3 -86 0 -82 3 -61 3 -65 14 -60 15 -53 5 -7 6 Z');
const lance = new Path2D('M20 0 L-26 -11 -20 -5 -43 -4 -43 4 -20 5 -26 11 Z');
const tassel = new Path2D('M-33 0 Q-49 -12 -69 -7 Q-49 -3 -78 7 L-55 7 -64 17 Q-43 12 -33 0');
const dragon = new Path2D('M20 1 L10 -6 3 -6 -11 -17 -8 -10 -34 -15 -21 -6 -42 -1 -21 3 -31 13 -9 10 1 5 14 11 18 7 6 3 21 5 Z');
const pinion = new Path2D('M0 0 Q13 -10 30 -43 Q32 -27 20 -15 L40 -34 Q36 -17 26 -10 L45 -19 Q35 -2 0 0 Z');
const comb = new Path2D('M-20 -8 L-34 -23 -17 -16 -22 -24 -3 -9 Z');
const breaker = new Path2D('M-45 9 C-21 9 -25 -17 0 -20 Q22 -22 20 -7 Q9 -17 3 -4 Q5 -11 14 -5 Q4 6 43 9 Q5 20 -45 9 Z');
const lotus = new Path2D('M0 0 Q-18 -16 0 -43 Q18 -16 0 0 Z');

function glyph(ctx, path, ink, edge = '#fff9c1', width = 2) {
  ctx.fillStyle = ink;
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.fill(path);
  ctx.stroke(path);
}

// 外侧是刀刃的亮边，内侧随转角收尖。改变角度时刀光跟着手腕走。
function slash(ctx, x, y, radius, end, span, ink, width, squash = .8) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const start = end - span;
  ctx.beginPath();
  ctx.arc(0, 0, radius, start, end);
  stroke(ctx, width * 1.55, ink + '55');
  for (let i = 14; i >= 0; i--) {
    const a = start + span * i / 14;
    const r = radius - width * Math.sin(i * Math.PI / 14);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fillStyle = ink;
  ctx.fill();
  stroke(ctx, 1.6, '#19486280');
  ctx.beginPath();
  ctx.arc(0, 0, radius, start, end);
  stroke(ctx, 3.6, '#fffed5');
  ctx.beginPath();
  ctx.arc(0, 0, radius + 6, start + span * .24, end - span * .13);
  stroke(ctx, 1.9, '#fff6a6');
  ctx.restore();
}

function swing(ctx, a, scale) {
  const { type, x, y, face, flight, recover, ink } = a;
  ctx.save();
  ctx.translate(x + 6 * face, y - 35);
  ctx.scale(face, 1);
  const edge = -2.18 * (1 - flight) + recover * 1.3;
  const size = (type === 5 ? 70 : 61) * scale;
  const arc = (type === 5 ? 2.54 : 1.94) * (.5 + flight * .5);
  slash(ctx, 0, 0, size, edge + .17, arc, ink, (type === 5 ? 22 : 12) * scale);
  if (type === 2) {
    ctx.scale(1, -1);
    slash(ctx, 3, -6, size - 8, edge + .2, arc, '#ffb4d9', 9);
  }
  ctx.restore();
}

function spear(ctx, powered, scale) {
  if (powered) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-18, 16 * side);
      ctx.rotate(-.11 * side);
      glyph(ctx, lance, '#679fff88', '#b0faff');
      ctx.restore();
    }
  }
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-100 * scale, 16 * side);
    ctx.lineTo(0, 2 * side);
    stroke(ctx, 3, '#baf9ff');
  }
  glyph(ctx, tassel, '#ef455d', '#ffdba5', 1.2);
  glyph(ctx, lance, '#a4eeff', '#195fdb', 3);
  glyph(ctx, lance, '#9ae6ff', '#f9ffff', 1.7);
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(18, 0);
  stroke(ctx, 3, '#ffffff');
}

function dragonHead(ctx) {
  glyph(ctx, dragon, '#0b9479', '#9affdf');
  glyph(ctx, comb, '#ffb02a');
  ctx.beginPath();
  ctx.moveTo(15, -2);
  ctx.bezierCurveTo(25, -22, -1, -22, -8, -24);
  ctx.moveTo(14, 4);
  ctx.bezierCurveTo(6, 21, -4, 20, -22, 16);
  stroke(ctx, 1.8, '#ffe98d');
  glint(ctx, 0, -4, 5, '#ffb544');
}

// 轨迹在兵器尖端的局部坐标内绘制。短距离时依旧保持刀刃和枪头的大小。
function projectile(ctx, a, from, to, progress, scale, secondary) {
  const { type, ink, powered, fade } = a;
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const spin = progress * 4 + fade * 3;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(dy, dx));
  if (secondary) ctx.globalAlpha *= .78;
  const bend = [0, 0, 14, 9, 31, 11, 21, 38, 18, 46, 23, 0][type] * (dx < 0 ? 1 : -1)
    * Math.min(1, length / 112);
  const tail = Math.min(progress, type === 3 && secondary ? clamp((fade - .28) * 2.7) : fade * 1.52);
  const offset = n => 4 * bend * n * (1 - n);
  const width = (secondary ? 4 : [9, 9, 7, 10, 6, 15, 8, 5, 9, 6, 12, 10][type]) * scale;
  ctx.beginPath();
  ctx.moveTo(tail * length, offset(tail));
  const mid = (tail + progress) / 2;
  ctx.quadraticCurveTo(mid * length, 2 * offset(mid) - (offset(tail) + offset(progress)) / 2,
    length * progress, offset(progress));
  if (type === 10) {
    stroke(ctx, width + 3, '#ffcc60');
    stroke(ctx, width, '#202441');
  } else light(ctx, ink, width);
  if (type === 11 || type === 0) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(length * tail, side * 15 * scale);
      ctx.lineTo(length * progress, 0);
      stroke(ctx, 2, '#bffbff');
    }
  }
  ctx.translate(length * progress, offset(progress));
  ctx.rotate(Math.atan2(4 * bend * (1 - 2 * progress), length));
  const s = (secondary ? .72 : 1) * scale;
  ctx.scale(s, s);
  switch (type) {
    case 0:
      glyph(ctx, sword, '#8cefff', '#165488', 3.5);
      glyph(ctx, sword, '#a0fcff', '#f2ffff');
      ctx.fillStyle = '#d58324';
      ctx.fillRect(-78, -2, 22, 4);
      ctx.fillStyle = '#ffda61';
      ctx.fillRect(-60, -11, 4, 22);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-51, -1.5, 52, 3);
      break;
    case 2:
      slash(ctx, -26, 0, 31, .86, 1.9, ink, 10, 1.3);
      break;
    case 3:
      if (!secondary) {
        ctx.fillStyle = '#c52d24';
        ctx.fillRect(-65, -3, 67, 6);
        ctx.fillStyle = '#ffda54';
        ctx.fillRect(-15, -5, 18, 10);
        ctx.fillRect(-21, -5, 3, 10);
      }
      glint(ctx, 4, 0, secondary ? 11 : 18, ink);
      break;
    case 4:
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(-1, side);
        ctx.rotate(.6 + Math.sin(spin) * .36);
        glyph(ctx, pinion, '#ff7739');
        ctx.restore();
      }
      glint(ctx, 0, 0, 16, '#ffc540');
      break;
    case 5:
      if (dx < 0) ctx.scale(1, -1);
      dragonHead(ctx);
      break;
    case 6:
      ctx.rotate(spin);
      ring(ctx, 0, 0, 20, 20, '#ef4624', 9);
      ring(ctx, 0, 0, 20, 20, '#ffeb6a', 4);
      for (let i = 0; i < 4; i++) {
        fleck(ctx, shapes[6], 22, 0, -.3, 1, '#ff7136');
        ctx.rotate(tau / 4);
      }
      break;
    case 7:
      glint(ctx, 0, 0, 24, ink);
      fleck(ctx, shapes[7], 0, 0, spin, 1.8, '#ffd3ff');
      break;
    case 8:
      for (let i = 0; i < 3; i++) {
        slash(ctx, -i * 15, 0, 22, .85, 1.7, '#8affde', 6, 1.35);
      }
      break;
    case 9:
      ctx.rotate(spin);
      glint(ctx, 0, 0, 23, ink);
      fleck(ctx, shapes[0], 0, 0, 0, 2.3, '#fffacb');
      break;
    case 10:
      fleck(ctx, shapes[10], 0, 0, spin, 1.65, '#ffb42e');
      glint(ctx, 0, 0, 7, '#fff78f');
      break;
    case 11:
      spear(ctx, powered, scale);
      break;
  }
  ctx.restore();
}

// 竹杖敲地时先起近浪，再把带白沫的浪头推向最远的受击者。
function tide(ctx, a, scale, crowded) {
  const { flight, fade, tipX, tipY, targets, ink } = a;
  const limit = Math.max(96, ...targets.map(t => Math.hypot(t.x - tipX, (t.y - tipY) * 1.2)));
  const r = 8 + (limit - 8) * flight ** 2 + 34 * fade;
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.scale(1, .82);
  ring(ctx, 0, 0, r, r, '#338ad585', 19 * scale);
  ring(ctx, 0, 0, r, r, '#9bfaff', 6);
  ring(ctx, 0, 0, r + 5, r + 5, '#fffce7', 2);
  ring(ctx, 0, 0, r * .7, r * .7, '#9afaffc0', 3);
  const count = crowded ? 4 : 7;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate(i * tau / count + .46 * fade);
    ctx.translate(0, -r);
    const s = Math.min(1, r / 108) * scale;
    ctx.scale(s, s);
    glyph(ctx, breaker, '#49c6fc', '#efffff', 3);
    fleck(ctx, shapes[1], 20, -23 - 18 * fade, .5, .73, ink);
    fleck(ctx, shapes[5], -15, 23, fade * 6, 1.2, '#59bc75');
    ctx.restore();
  }
  ctx.restore();
}

function burst(ctx, a, target, scale, crowded) {
  const { type, rank, fade, powered, ink, face } = a;
  const { x, y } = target;
  const p = Math.sqrt(fade);
  const r = (10 + p * 39) * scale;
  const accent = accents[rank];
  ctx.save();
  ctx.translate(x, y);
  if (type === 4) {
    ctx.save();
    ctx.translate(0, -12 * p);
    ctx.rotate(-.19);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#bc201ee6';
    ctx.fillRect(-21, -21, 42, 42);
    ctx.strokeStyle = '#ffe598';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-19, -19, 38, 38);
    ctx.fillStyle = '#ffeda5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 29px serif';
    ctx.fillText('凤', 0, 1);
    ctx.restore();
  } else if (type === 6 && powered) {
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.rotate(i * tau / 9 + fade * .6);
      ctx.scale(.65 + .55 * p, .48 + p * 1.25);
      glyph(ctx, lotus, '#ff482ebf', '#ffeb67', 2.5);
      ctx.scale(.49, .8);
      glyph(ctx, lotus, '#ffb132', '#fff4c3');
      ctx.restore();
    }
  } else if (type === 8) {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(0, 18 - 19 * i - 18 * fade);
      ctx.rotate(-.22);
      slash(ctx, 0, 0, (17 + i * 11) * scale, i + fade * 7, 4.8, '#67ffcf', 11, .34);
      ctx.restore();
    }
  } else if (type === 5 || type === 0 || type === 2) {
    ctx.save();
    ctx.scale(face, 1);
    slash(ctx, -36 + p * 21, 0, 45 * scale, .95 + fade, 2.28, ink, type === 5 ? 21 : 11, 1.25);
    if (type === 2 || type === 0 && powered) {
      ctx.scale(1, -1);
      slash(ctx, -25, 0, 36 * scale, .85 + fade, 2.25, '#ffe4a0', 9, 1.4);
    }
    ctx.restore();
  } else if (type === 11) {
    ctx.save();
    ctx.rotate(Math.atan2(y - a.tipY, x - a.tipX));
    for (let i = 0; i < (powered ? 3 : 2); i++) {
      ring(ctx, 36 * p - 24 * i, 0, r * .32, r, i ? ink : '#b1f8ff', 4);
    }
    ctx.restore();
  } else if (type === 7) {
    for (let i = 0; i < 4; i++) {
      fleck(ctx, shapes[7], r * .74, 0, fade, 1.16, '#ffc1ff');
      ctx.rotate(tau / 4);
    }
  } else if (type === 9) {
    fleck(ctx, shapes[0], 0, 0, p - 1.64, 2.7 + 2 * p, '#fff8ba');
  } else if (type === 10) {
    slash(ctx, 0, 0, r * .82, p * 6.5, 5.16, '#1e2c46', 11);
  }
  if (type !== 4) glint(ctx, 0, 0, (powered ? 37 : 25) * scale * (1 - fade), ink);
  if (rank || powered || type === 3) ring(ctx, 0, 0, r, r, powered ? '#fff7b3' : accent, 2.5);
  const count = crowded ? 5 : 8 + rank * 3 + (powered ? 3 : 0);
  for (let i = 0; i < count; i++) {
    const angle = i * tau / count + x * .35 + y * .73;
    const radius = r * (1.08 + .38 * Math.cos(i * 11));
    const u = Math.cos(angle) * radius, v = Math.sin(angle) * radius;
    const fall = 34 * fade * fade - 12 * p;
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(u * .54, v * .54 + fall);
      ctx.lineTo(u, v + fall);
      stroke(ctx, 3, accent);
    }
    fleck(ctx, shapes[i % 3 ? type : 7], u, v + fall, angle + fade * 4, (1 - fade * .57) * scale,
      i % 3 ? ink : accent);
  }
  ctx.restore();
}

// 月光要穿过同一线上的所有来客，前方有占座包时主目标未必是最远的一个。
function swordEnd(tip, targets) {
  const dx = targets[0].x - tip.x, dy = targets[0].y - tip.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return targets[0];
  let reach = length;
  for (const t of targets) reach = Math.max(reach, ((t.x - tip.x) * dx + (t.y - tip.y) * dy) / length);
  const factor = (reach + 16) / length;
  return { x: tip.x + dx * factor, y: tip.y + dy * factor };
}

function campusLight(ctx, a, scale, crowded) {
  const { type, targets, tipX, tipY, ink, flight, fade, powered, face } = a;
  const hit = targets[0];
  if (type === 12) {
    // 键盘弹出的代码沿三条弧线飞出，命中后在群攻中心展开括号。
    const words = ['</>', '{}', '=>'];
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < (crowded ? 1 : 3); i++) {
      const dest = targets[i] ?? hit;
      const k = clamp(flight * 1.25 - i * .12 + fade);
      const x = tipX + (dest.x - tipX) * k;
      const y = tipY + (dest.y - tipY) * k - 32 * Math.sin(Math.PI * k) + 18 * (i - 1) - 36 * fade;
      ctx.strokeStyle = '#083653';
      ctx.lineWidth = 5;
      ctx.strokeText(words[i], x, y);
      ctx.fillStyle = '#adffff';
      ctx.fillText(words[i], x, y);
    }
    if (a.age >= 0) {
      const w = (24 + 74 * Math.sqrt(fade)) * scale;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(hit.x + s * (w - 16), hit.y - w * .57);
        ctx.lineTo(hit.x + s * w, hit.y - w * .57);
        ctx.lineTo(hit.x + s * w, hit.y + w * .57);
        ctx.lineTo(hit.x + s * (w - 16), hit.y + w * .57);
        light(ctx, ink, 4);
      }
    }
  } else if (type === 15) {
    const radius = Math.max(86, ...targets.map(t => Math.hypot(t.x - tipX, t.y - tipY)));
    for (let i = 0; i < 3; i++) {
      const r = Math.max(0, (flight + fade * .6 - .2 * i) * radius);
      if (!r) continue;
      ring(ctx, tipX, tipY, r, .86 * r, ink + 'a8', 5);
      ring(ctx, tipX, tipY, r, .86 * r, '#fff4ff', 1.8);
      const theta = i * 2.1 + fade;
      fleck(ctx, shapes[15], tipX + Math.cos(theta) * r, tipY + .86 * Math.sin(theta) * r, -.3, 1.6, ink);
    }
  } else {
    const x = a.x + a.dx, y = a.y + a.dy;
    if (type === 13) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 19);
      ctx.quadraticCurveTo((x + a.x) * .5, Math.min(y, a.y) - 82, x + 28 * face, y - 41);
      light(ctx, ink, powered ? 10 : 6);
      if (a.age >= 0) {
        slash(ctx, hit.x - face * 7, hit.y, 41 * scale, 3 * fade, 3.6, ink, powered ? 19 : 10);
        if (powered) {
          ctx.font = 'bold 24px sans-serif';
          ctx.strokeStyle = '#8c2906';
          ctx.lineWidth = 4;
          ctx.fillStyle = '#fff98a';
          const text = '暴击 ×' + (2 + a.rank * .5);
          ctx.strokeText(text, hit.x - 38, hit.y - 25 - fade * 42);
          ctx.fillText(text, hit.x - 38, hit.y - 25 - fade * 42);
        }
      }
    } else {
      for (let j = -1; j <= 1; j++) {
        ctx.beginPath();
        ctx.moveTo(a.x - face * 18, a.y - 9 + 10 * j);
        ctx.lineTo(x - face * 21, y - 9 + 10 * j);
        light(ctx, j === 0 ? '#74eaff' : ink, 4);
      }
      ring(ctx, x + 24 * face, y - 5, 12, 12, '#fff099', 4);
    }
  }
}

export function castLight(ctx, a, calm, crowded = false) {
  const { type, rank, age, flight, fade, powered, targets, ink, tipX, tipY } = a;
  if (calm) {
    if (age >= 0) for (const t of targets) fleck(ctx, shapes[type], t.x, t.y, 0, 1.3, ink);
    return;
  }
  if (a.gather < 1) return;
  const scale = 1 + .1 * rank + (powered ? .14 : 0);
  const tip = { x: tipX, y: tipY };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 1 - fade * fade;
  ctx.save();
  ctx.globalAlpha *= 1 - clamp((fade - .14) * 2);
  if (type >= 12) campusLight(ctx, a, scale, crowded);
  else if (fade < .64) {
    if (type === 0 || type === 2 || type === 3 || type === 5) swing(ctx, a, scale);
    if (type === 1) tide(ctx, a, scale, crowded);
    else {
      const dest = type === 0 && !powered ? swordEnd(tip, targets) : targets[0];
      projectile(ctx, a, tip, dest, type === 3 ? clamp(flight / .62) : flight, scale, false);
    }
    if (!crowded) glint(ctx, tipX, tipY, (1 - fade) * 12, ink);
    for (let i = 1; i < targets.length; i++) {
      if (type === 3) {
        // 金箍棒先碰到第一人，再把金光沿着全部落点传开。
        const chain = clamp((flight - .62) * .68 + fade * 2.4);
        const p = clamp(chain * (targets.length - 1) - (i - 1));
        if (p > 0) projectile(ctx, a, targets[i - 1], targets[i], p, scale, true);
      } else if ([4, 7, 8, 9, 10].includes(type) || type === 0 && powered && i < 5) {
        projectile(ctx, a, tip, targets[i], flight, scale, true);
      }
    }
  }
  ctx.restore();
  if (age >= 0) {
    for (const t of targets) {
      if (!t.broken) continue;
      for (let i = 0; i < 6; i++) {
        const angle = i * tau / 6 + .3;
        const r = 24 + 43 * Math.sqrt(fade);
        fleck(ctx, shapes[11], t.x + Math.cos(angle) * r, t.y + Math.sin(angle) * r + 25 * fade * fade,
          angle + 5 * fade, 1.4 - fade, '#70eaff');
      }
    }
    burst(ctx, a, targets[0], scale, crowded);
    for (let i = 1; i < targets.length; i++) {
      const { x, y } = targets[i];
      if (type === 4 || !crowded && i < 3 && (type === 8 || type === 9)) {
        burst(ctx, a, targets[i], scale * .65, true);
      } else {
        const r = (crowded ? 12 : 19) * scale;
        glint(ctx, x, y, r * (1 - fade), ink);
        fleck(ctx, shapes[type], x, y - 30 * fade, fade * 4, 1.1, ink);
      }
    }
  }
  ctx.restore();
}
