// 高清手绘毛绒风 Sprite Atlas（每只动物 10 帧：0待机、1-2走跑、3打盹、4-9地上打滚）
const FRAMES = 10;
const FW = 200;
const FH = 160;

const SPECIES = {
  dog: {
    main: '#d99952', light: '#f9d8a7', dark: '#9e622b', belly: '#fff6e8',
    ear: 'floppy', tail: '#d4944e', nose: '#2b221e', pad: '#ecc398', tongue: true,
  },
  cat: {
    main: '#9ea6b5', light: '#d7dce5', dark: '#6d7585', belly: '#fff8ee',
    ear: 'pointy', tail: '#939bab', nose: '#ff8da1', pad: '#ffb4c2', stripe: true,
  },
  panda: {
    main: '#f2efe6', light: '#ffffff', dark: '#29272e', belly: '#ffffff',
    ear: 'round', nose: '#242228', pad: '#ffb4c2', panda: true,
  },
  capybara: {
    main: '#ba824e', light: '#dfb07e', dark: '#88562b', belly: '#e4be93',
    ear: 'capy', nose: '#2b221e', pad: '#88562b', orange: true,
  },
  otter: {
    main: '#8d5936', light: '#ba8158', dark: '#5e371d', belly: '#f6e4c8',
    ear: 'small', tail: '#7a4b2c', nose: '#2b221e', pad: '#6b4024', water: true, shell: true,
  },
};

const ROLL_FRAMES = [
  { angle: -1.15, shiftX: -14, kick: -1.0, squash: 1.05 },
  { angle: -0.55, shiftX: -7,  kick:  0.4, squash: 1.00 },
  { angle:  0.00, shiftX:  0,  kick:  1.0, squash: 0.96 },
  { angle:  0.55, shiftX:  7,  kick: -0.4, squash: 1.00 },
  { angle:  1.15, shiftX: 14,  kick:  0.9, squash: 1.05 },
  { angle:  0.45, shiftX:  5,  kick: -0.9, squash: 0.98 },
];

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function plushGrad(ctx, x, y, rx, ry, light, mid, dark) {
  const r = Math.max(rx, ry);
  const g = ctx.createRadialGradient(x - rx * 0.28, y - ry * 0.32, r * 0.08, x, y, r * 1.15);
  g.addColorStop(0, light);
  g.addColorStop(0.58, mid);
  g.addColorStop(1, dark);
  return g;
}

// 手绘毛绒团块：柔光渐变 + 边缘绒毛笔触 + 表面细毛纹理
function plushBlob(ctx, x, y, rx, ry, light, mid, dark, tufts = 26, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const g = plushGrad(ctx, 0, 0, rx, ry, light, mid, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 边缘绒毛笔触
  for (let i = 0; i < tufts; i += 1) {
    const a = (i / tufts) * Math.PI * 2;
    const px = Math.cos(a) * rx * 0.94;
    const py = Math.sin(a) * ry * 0.94;
    const r = 2.6 + ((i * 7) % 3) * 0.8;
    ctx.fillStyle = py < 0 ? light : mid;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.15, r * 0.85, a, 0, Math.PI * 2);
    ctx.fill();
  }

  // 表面细毛笔触
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const sx = Math.cos(a) * rx * 0.48;
    const sy = Math.sin(a) * ry * 0.45;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * 4, sy + Math.sin(a) * 4 + 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCheek(ctx, x, y) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
  g.addColorStop(0, 'rgba(255, 120, 148, 0.62)');
  g.addColorStop(1, 'rgba(255, 120, 148, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEye(ctx, x, y, r = 5.2, mood = 'open', color = '#1e191f') {
  if (mood === 'happy') {
    ctx.strokeStyle = color === '#ffffff' ? '#ffffff' : '#2b221e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r, y + 1);
    ctx.quadraticCurveTo(x, y - r * 1.1, x + r, y + 1);
    ctx.stroke();
    return;
  }
  if (mood === 'sleep') {
    ctx.strokeStyle = color === '#ffffff' ? '#ffffff' : '#3a2e28';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y + r * 0.7, x + r, y);
    ctx.stroke();
    return;
  }
  ellipse(ctx, x, y, r, r * 1.15, '#1b171d');
  ellipse(ctx, x - r * 0.32, y - r * 0.38, r * 0.38, r * 0.38, '#ffffff');
  ellipse(ctx, x + r * 0.32, y + r * 0.36, r * 0.2, r * 0.2, '#ffffff');
}

function drawGround(ctx, cx, cy, rx, water) {
  if (water) {
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 8, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, rx - 8, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(29,43,34,0.28)');
    g.addColorStop(1, 'rgba(29,43,34,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStandOrWalk(ctx, kind, stepPhase) {
  const s = SPECIES[kind];
  const cx = FW / 2;
  const cy = 104;
  const bob = stepPhase === 0 ? 0 : stepPhase === 1 ? -3.5 : -2;
  const stride = stepPhase === 0 ? 0 : stepPhase === 1 ? 6 : -6;

  drawGround(ctx, cx, 146, kind === 'capybara' ? 56 : 46, s.water);

  // 尾巴
  if (s.tail) {
    ctx.save();
    ctx.strokeStyle = s.tail;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'otter') {
      ctx.moveTo(cx - 26, cy + 18);
      ctx.quadraticCurveTo(cx - 50, cy + 16, cx - 44, cy - 2 + stride * 0.4);
    } else {
      ctx.moveTo(cx + 24, cy + 18);
      ctx.quadraticCurveTo(cx + 52, cy + 16, cx + 44, cy - 6 + stride * 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (kind === 'capybara') {
    // 卡皮巴拉（侧面蓬松团子 + 头顶小橘子）
    plushBlob(ctx, cx - 10, cy + 8 + bob, 44, 26, s.light, s.main, s.dark, 30);
    ellipse(ctx, cx - 10, cy + 18 + bob, 28, 12, s.belly);
    plushBlob(ctx, cx - 32, cy + 32 - stride * 0.4, 9, 8, s.main, s.dark, s.dark, 10);
    plushBlob(ctx, cx + 10, cy + 32 + stride * 0.4, 9, 8, s.main, s.dark, s.dark, 10);

    // 头
    const hx = cx + 28;
    const hy = cy - 10 + bob;
    plushBlob(ctx, hx - 12, hy - 22, 7, 6, s.main, s.dark, s.dark, 8);
    plushBlob(ctx, hx, hy, 31, 26, s.light, s.main, s.dark, 26);
    plushBlob(ctx, hx + 20, hy + 6, 16, 13, s.main, s.dark, s.dark, 14);
    // 小橘子
    ellipse(ctx, hx + 4, hy - 30, 9.5, 9, plushGrad(ctx, hx + 4, hy - 30, 9, 9, '#ffd873', '#ff9e22', '#d97114'));
    ctx.fillStyle = '#5fa04e';
    ctx.beginPath();
    ctx.ellipse(hx + 9, hy - 38, 6, 3, -0.35, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, hx + 6, hy - 5, 4.5, 'open');
    ellipse(ctx, hx + 30, hy + 2, 4.5, 3.2, s.nose);
    drawCheek(ctx, hx + 13, hy + 8);
    return;
  }

  // 身体（正面毛绒玩偶比例）
  const by = cy + 12 + bob;
  plushBlob(ctx, cx, by, 30, 23, s.light, s.main, s.dark, 26);

  if (s.panda) {
    // 熊猫黑色肩带 + 圆手臂
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, by, 30, 23, 0, 0, Math.PI * 2);
    ctx.clip();
    ellipse(ctx, cx, by - 12, 32, 13, s.dark);
    ctx.restore();
    plushBlob(ctx, cx - 24, by + 2 - stride * 0.3, 9, 14, '#44414b', s.dark, '#18161b', 12, 0.38);
    plushBlob(ctx, cx + 24, by + 2 + stride * 0.3, 9, 14, '#44414b', s.dark, '#18161b', 12, -0.38);
  } else {
    ellipse(ctx, cx, by + 4, 16, 13, s.belly);
  }

  // 缝线
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(cx, by - 8);
  ctx.lineTo(cx, by + 20);
  ctx.stroke();
  ctx.restore();

  // 小脚丫
  const footColorL = s.panda ? '#44414b' : (kind === 'dog' ? s.belly : s.main);
  const footColorD = s.panda ? '#18161b' : s.dark;
  const footColorM = s.panda ? s.dark : s.main;
  plushBlob(ctx, cx - 15, cy + 32 - stride * 0.5, 11, 7.5, footColorL, footColorM, footColorD, 10, -0.1);
  plushBlob(ctx, cx + 15, cy + 32 + stride * 0.5, 11, 7.5, footColorL, footColorM, footColorD, 10, 0.1);
  if (s.panda) {
    ellipse(ctx, cx - 15, cy + 33 - stride * 0.5, 5, 3.2, '#5a5763');
    ellipse(ctx, cx + 15, cy + 33 + stride * 0.5, 5, 3.2, '#5a5763');
  }

  // 头部
  const hy = cy - 26 + bob;
  if (s.ear === 'floppy') {
    plushBlob(ctx, cx - 32, hy - 6, 11, 22, s.main, s.dark, '#78461c', 16, 0.25);
    plushBlob(ctx, cx + 32, hy - 6, 11, 22, s.main, s.dark, '#78461c', 16, -0.25);
  } else if (s.ear === 'pointy') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.fillStyle = plushGrad(ctx, cx + dir * 24, hy - 28, 16, 20, s.light, s.main, s.dark);
      ctx.beginPath();
      ctx.moveTo(cx + dir * 34, hy - 10);
      ctx.lineTo(cx + dir * 30, hy - 42);
      ctx.lineTo(cx + dir * 8, hy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffb3c0';
      ctx.beginPath();
      ctx.moveTo(cx + dir * 29, hy - 15);
      ctx.lineTo(cx + dir * 27, hy - 35);
      ctx.lineTo(cx + dir * 14, hy - 23);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (s.ear === 'round') {
    plushBlob(ctx, cx - 28, hy - 26, 13, 13, '#44414b', s.dark, '#18161b', 14);
    plushBlob(ctx, cx + 28, hy - 26, 13, 13, '#44414b', s.dark, '#18161b', 14);
  } else {
    plushBlob(ctx, cx - 23, hy - 22, 7.5, 7.5, s.main, s.dark, '#4a2a14', 10);
    plushBlob(ctx, cx + 23, hy - 22, 7.5, 7.5, s.main, s.dark, '#4a2a14', 10);
  }

  plushBlob(ctx, cx, hy, 37, 30, s.light, s.main, s.dark, 32);

  // 下巴柔和环境阴影
  ellipse(ctx, cx, hy + 28, 16, 4, 'rgba(0,0,0,0.08)');

  if (s.panda) {
    ellipse(ctx, cx - 15, hy - 2, 9.5, 12.5, s.dark, 0.34);
    ellipse(ctx, cx + 15, hy - 2, 9.5, 12.5, s.dark, -0.34);
    ellipse(ctx, cx - 14, hy - 2, 5.2, 5.2, '#ffffff');
    ellipse(ctx, cx + 14, hy - 2, 5.2, 5.2, '#ffffff');
    drawEye(ctx, cx - 13.5, hy - 1.5, 3.8);
    drawEye(ctx, cx + 13.5, hy - 1.5, 3.8);
  } else {
    if (s.stripe) {
      ctx.strokeStyle = '#737c8b';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const ox of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, hy - 26);
        ctx.lineTo(cx + ox * 0.8, hy - 15);
        ctx.stroke();
      }
    }
    ellipse(ctx, cx, hy + 11, 17, 12, s.belly);
    drawEye(ctx, cx - 15, hy - 2, 5);
    drawEye(ctx, cx + 15, hy - 2, 5);
  }

  // 鼻子 + 嘴巴
  ellipse(ctx, cx, hy + 6, 5.8, 4.2, s.nose);
  ellipse(ctx, cx - 1.5, hy + 4.8, 1.8, 1, 'rgba(255,255,255,0.75)');
  ctx.strokeStyle = '#5c3c28';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, hy + 10);
  ctx.quadraticCurveTo(cx - 4, hy + 15, cx - 8, hy + 12);
  ctx.moveTo(cx, hy + 10);
  ctx.quadraticCurveTo(cx + 4, hy + 15, cx + 8, hy + 12);
  ctx.stroke();

  if (s.tongue) ellipse(ctx, cx, hy + 18, 4, 4.8, '#ff8ea2');

  if (kind === 'cat' || kind === 'otter') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 20, hy + 7);
      ctx.lineTo(cx + dir * 35, hy + 4);
      ctx.moveTo(cx + dir * 20, hy + 11);
      ctx.lineTo(cx + dir * 35, hy + 14);
      ctx.stroke();
    }
  }

  drawCheek(ctx, cx - 24, hy + 8);
  drawCheek(ctx, cx + 24, hy + 8);
}

function drawNap(ctx, kind) {
  const s = SPECIES[kind];
  const cx = FW / 2;
  const cy = 112;
  drawGround(ctx, cx, 146, 54, s.water);

  // 蜷成一团的毛绒睡姿
  plushBlob(ctx, cx + 6, cy + 4, 42, 24, s.light, s.main, s.dark, 30);
  if (s.panda) {
    plushBlob(ctx, cx - 20, cy - 12, 11, 11, '#44414b', s.dark, '#18161b', 12);
    plushBlob(ctx, cx + 20, cy - 12, 11, 11, '#44414b', s.dark, '#18161b', 12);
  } else if (s.ear === 'pointy') {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = s.main;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 24, cy - 6);
      ctx.lineTo(cx + dir * 26, cy - 28);
      ctx.lineTo(cx + dir * 8, cy - 16);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.ear === 'floppy') {
    plushBlob(ctx, cx - 30, cy + 4, 9, 16, s.main, s.dark, '#78461c', 12, 0.3);
    plushBlob(ctx, cx + 10, cy + 2, 9, 16, s.main, s.dark, '#78461c', 12, -0.3);
  }

  plushBlob(ctx, cx - 10, cy - 2, 28, 22, s.light, s.main, s.dark, 24);
  if (s.panda) {
    ellipse(ctx, cx - 20, cy - 3, 7, 9, s.dark, 0.25);
    ellipse(ctx, cx, cy - 3, 7, 9, s.dark, -0.25);
  }
  drawEye(ctx, cx - 19, cy - 2, 4.5, 'sleep', s.panda ? '#ffffff' : '#2b221e');
  drawEye(ctx, cx - 1, cy - 2, 4.5, 'sleep', s.panda ? '#ffffff' : '#2b221e');
  ellipse(ctx, cx - 10, cy + 6, 4.5, 3, s.nose);
  drawCheek(ctx, cx - 24, cy + 5);
  drawCheek(ctx, cx + 4, cy + 5);

  if (s.tail) {
    ctx.strokeStyle = s.tail;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 40, cy + 12);
    ctx.quadraticCurveTo(cx + 46, cy + 26, cx + 10, cy + 22);
    ctx.stroke();
  }
}

function drawRollFrame(ctx, kind, p) {
  const s = SPECIES[kind];
  const cx = FW / 2 + p.shiftX;
  const cy = 104;
  const sinA = Math.sin(p.angle);
  const cosA = Math.cos(p.angle);
  const bellyVis = Math.max(0, cosA);

  drawGround(ctx, cx, 146, 58, s.water);

  if (s.tail) {
    ctx.save();
    ctx.strokeStyle = s.tail;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy + 10);
    ctx.quadraticCurveTo(cx + 58 + sinA * 10, cy - 6 - cosA * 14, cx + 52 + sinA * 14, cy - 24);
    ctx.stroke();
    ctx.restore();
  }

  const bodyRx = 40 * p.squash;
  const bodyRy = 26 / p.squash;
  const bodyX = cx + 14;
  const bodyY = cy + 10;
  plushBlob(ctx, bodyX, bodyY, bodyRx, bodyRy, s.light, s.main, s.dark, 28);

  if (s.panda) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(bodyX, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
    ctx.clip();
    ellipse(ctx, bodyX - 20, bodyY - 2, 18, 26, s.dark, 0.25);
    ctx.restore();
  }

  if (bellyVis > 0.15) {
    ellipse(ctx, bodyX, bodyY - 5 * cosA + sinA * 10, 26 * bellyVis, 15 * bellyVis, s.belly);
  }
  if (s.shell && bellyVis > 0.3) {
    ellipse(ctx, bodyX, bodyY - 12, 8.5, 7, '#ffd2dc');
    ellipse(ctx, bodyX, bodyY - 10, 6, 3.5, '#f2a7b8');
  }

  const pawL = s.panda ? '#44414b' : (kind === 'dog' ? s.belly : s.light);
  const pawM = s.panda ? s.dark : s.main;
  const pawD = s.panda ? '#18161b' : s.dark;
  const kickA = p.kick * 9;
  const kickB = -p.kick * 9;
  const paws = [
    [bodyX - 14, bodyY - 26 + kickA, -0.3 + sinA * 0.3],
    [bodyX + 16, bodyY - 25 + kickB,  0.3 + sinA * 0.3],
    [bodyX - 18, bodyY + 18 + kickB * 0.5, -0.2],
    [bodyX + 20, bodyY + 17 + kickA * 0.5,  0.2],
  ];
  for (const [px, py, rot] of paws) {
    plushBlob(ctx, px, py, 9, 12, pawL, pawM, pawD, 10, rot);
    ellipse(ctx, px, py - 4, 4.5, 3.4, s.pad, rot);
  }

  const hx = cx - 26 + sinA * 10;
  const hy = cy - 4 + Math.abs(sinA) * 6;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(sinA * 0.35 - 0.18);

  if (s.ear === 'floppy') {
    plushBlob(ctx, -22, 10, 14, 8, s.main, s.dark, '#78461c', 12, -0.4 + sinA * 0.2);
    plushBlob(ctx, 14, -20, 14, 8, s.main, s.dark, '#78461c', 12, 0.5 + sinA * 0.2);
  } else if (s.ear === 'pointy') {
    ctx.fillStyle = s.main;
    for (const [ex, ey, dx, dy] of [[-18, -10, -10, -18], [12, -22, 16, -16]]) {
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + dx, ey + dy);
      ctx.lineTo(ex + 12, ey + 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.ear === 'round') {
    plushBlob(ctx, -20, -17, 11, 11, '#44414b', s.dark, '#18161b', 10);
    plushBlob(ctx, 17, -22, 11, 11, '#44414b', s.dark, '#18161b', 10);
  } else {
    plushBlob(ctx, -16, -16, 6.5, 6.5, s.main, s.dark, '#4a2a14', 8);
    plushBlob(ctx, 15, -18, 6.5, 6.5, s.main, s.dark, '#4a2a14', 8);
  }

  plushBlob(ctx, 0, 0, 29, 25, s.light, s.main, s.dark, 26);
  if (s.panda) {
    ellipse(ctx, -11, -3 + sinA * 2, 7.5, 10, s.dark, 0.2);
    ellipse(ctx, 11, -4 + sinA * 2, 7.5, 10, s.dark, -0.35);
  } else {
    ellipse(ctx, 2, 7, 13, 9, s.belly);
  }

  drawEye(ctx, -11, -3, 4.8, 'happy', s.panda ? '#ffffff' : '#2b221e');
  drawEye(ctx, 10, -4, 4.8, 'happy', s.panda ? '#ffffff' : '#2b221e');
  ellipse(ctx, 1, 5, 4.8, 3.4, s.nose);
  if (s.tongue) ellipse(ctx, 5, 12, 3.8, 4.6, '#ff8ea2', -0.2);
  drawCheek(ctx, -17, 6);
  drawCheek(ctx, 18, 5);
  ctx.restore();
}

export function buildAtlases() {
  const atlases = {};
  const canvas = document.createElement('canvas');
  canvas.width = FW * FRAMES;
  canvas.height = FH;
  const ctx = canvas.getContext('2d');

  for (const kind of Object.keys(SPECIES)) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 帧 0: 待机, 帧 1-2: 迈步走跑, 帧 3: 打盹
    const drawers = [
      () => drawStandOrWalk(ctx, kind, 0),
      () => drawStandOrWalk(ctx, kind, 1),
      () => drawStandOrWalk(ctx, kind, 2),
      () => drawNap(ctx, kind),
      ...ROLL_FRAMES.map(p => () => drawRollFrame(ctx, kind, p)),
    ];

    for (let f = 0; f < FRAMES; f += 1) {
      ctx.save();
      ctx.translate(f * FW, 0);
      drawers[f]();
      ctx.restore();
    }
    atlases[kind] = canvas.toDataURL('image/png');
  }
  return atlases;
}
