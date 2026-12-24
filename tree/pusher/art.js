// 机柜与图例共用同一套纹样，按需生成贴图，缩放时不依赖外部图片或字体。
export function surface(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  return canvas;
}

function disk(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function gradient(ctx, w, h, ...colors) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

const colors = {
  10: ['#ffe383', '#ec9a24', '#a7500e'],
  30: ['#64ffdf', '#0aaf9e', '#004e5e'],
  50: ['#ff9471', '#f34046', '#950c32'],
};

export function chipArt(value) {
  const [light, base, dark] = colors[value];
  const face = surface(256, 256, ctx => {
    ctx.translate(128, 128);
    const shine = gradient(ctx, 92, 128, light, base, dark);
    const gold = gradient(ctx, 120, 80, '#fff6c1', '#f5bc55', '#fff4a7');
    disk(ctx, 0, 0, 128, dark);
    disk(ctx, 0, 0, 125, shine);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fff9da';
      ctx.fillRect(-21, -124, 42, 37);
      ctx.fillStyle = base;
      ctx.fillRect(-3, -124, 6, 36);
      disk(ctx, 41, -100, 6, gold);
    }
    disk(ctx, 0, 0, 94, dark);
    disk(ctx, 0, 0, 88, gold);
    disk(ctx, 0, 0, 81, shine);
    disk(ctx, 0, 0, 72, gradient(ctx, -35, -100, base, light));
    ctx.shadowColor = dark;
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 5;
    if (value === 50) {
      for (let i = 0; i < 5; i++) {
        ctx.rotate(Math.PI * .4);
        disk(ctx, 0, -33, 23, '#fff5d4');
      }
      disk(ctx, 0, 0, 17, gold);
    } else {
      const n = value === 10 ? 5 : 4;
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const r = i % 2 ? 27 : 61;
        ctx.lineTo(Math.sin(i * Math.PI / n) * r, -Math.cos(i * Math.PI / n) * r);
      }
      ctx.closePath();
      ctx.fillStyle = value === 10 ? dark : '#e1fff1';
      ctx.fill();
    }
  });
  const band = surface(512, 48, ctx => {
    ctx.fillStyle = gradient(ctx, 0, 48, dark, light, base, dark);
    ctx.fillRect(0, 0, 512, 48);
    ctx.fillStyle = '#ffebc1';
    for (let x = 0; x <= 512; x += 64) ctx.fillRect(x - 13, 1, 26, 46);
  });
  return { face, band };
}

export function marquee() {
  return surface(1152, 300, (ctx, w, h) => {
    ctx.fillStyle = gradient(ctx, 0, h, '#083c3e', '#146d61', '#043337');
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, 0);
    const gold = gradient(ctx, 0, 220, '#fff2bb', '#ecb04c', '#a45f23');
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      // 铜丝云纹和放射状的银杏叶围住机柜中间探头的小猫。
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = '#ffd58a55';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 80 + i * 12);
        ctx.bezierCurveTo(280, 60 - i * 12, 300, 350, 580, 70 + i * 15);
        ctx.stroke();
      }
      for (const [x, y, angle] of [[205, 163, -.5], [405, 173, .38], [496, 247, -.3]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = gold;
        ctx.fill(new Path2D('M0 9Q-9 -28 -65 -43Q-88 -57 -62 -77L-37 -92L-22 -65L-29 -99Q-13 -106 -4 -103L0 -62L5 -103Q33 -102 45 -88L35 -62L53 -83Q80 -68 69 -50Q15 -30 0 9'));
        ctx.strokeStyle = '#8a420b69';
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(i * 5, -41, i * 14, -95 + Math.abs(i) * 6);
          ctx.stroke();
        }
        ctx.restore();
      }
      for (const [x, y, size] of [[121, 50, 11], [320, 93, 20], [510, 55, 10], [270, 169, 8]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size, size * 1.5);
        ctx.fillStyle = '#ffeb98';
        ctx.fill(new Path2D('M0 -1Q.12 0 1 0Q0 .12 0 1Q-.12 0 -1 0Q0 -.12 0 -1'));
        ctx.restore();
      }
      ctx.restore();
    }
    disk(ctx, 0, 150, 135, gold);
    disk(ctx, 0, 150, 127, '#b93c37');
    const head = new Path2D('M-94 132Q-102 2 -41 74Q0 65 41 74Q102 2 94 132C121 234 -121 234 -94 132');
    ctx.fillStyle = '#fff4d5';
    ctx.fill(head);
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      ctx.fillStyle = '#ff9c7d';
      ctx.fill(new Path2D('M60 83Q84 51 82 102Z'));
      disk(ctx, 64, 154, 13, '#ffab7e');
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#532a23';
      ctx.beginPath();
      ctx.arc(40, 143, 14, Math.PI * 1.1, Math.PI * 1.9);
      ctx.moveTo(0, 155);
      ctx.quadraticCurveTo(9, 174, 20, 158);
      ctx.stroke();
      disk(ctx, 99, 191, 23, '#fff4d5');
      ctx.restore();
    }
    disk(ctx, 0, 148, 8, '#a23e32');
  });
}

export function laneArt(active) {
  return surface(384, 112, (ctx, w, h) => {
    ctx.fillStyle = active ? gradient(ctx, 0, h, '#ffdd80', '#ffac39') : '#113537';
    ctx.fillRect(0, 0, w, h);
    const ink = active ? '#6e290e' : '#b4dec9';
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 86px system-ui, sans-serif';
    ctx.fillText(active ? '×2' : '×1', w / 2, 86);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) disk(ctx, w / 2 + side * (100 + 27 * i), 56, 8, ink);
    }
  });
}
