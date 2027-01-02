// 捕鱼达人 Canvas 2D 绘本水景、十二种海鱼、渔网炮台与金币动画绘制。

const KELP_CLUSTERS = [
  { x: 0.06, h: 0.19, blades: 4, hue: '#146258' },
  { x: 0.15, h: 0.14, blades: 3, hue: '#1b7a68' },
  { x: 0.28, h: 0.11, blades: 3, hue: '#166b5e' },
  { x: 0.72, h: 0.13, blades: 3, hue: '#197565' },
  { x: 0.86, h: 0.18, blades: 4, hue: '#125c54' },
  { x: 0.94, h: 0.15, blades: 3, hue: '#1b7867' },
];

const CORALS = [
  { x: 0.11, s: 1.0, color: '#d86c5c', tip: '#ffab8b' },
  { x: 0.22, s: 0.78, color: '#c45b7b', tip: '#ffa2ba' },
  { x: 0.79, s: 0.88, color: '#d9884a', tip: '#ffd28e' },
  { x: 0.9, s: 1.05, color: '#c95c6e', tip: '#ff9fae' },
];

export function drawOceanBackground(ctx, w, h, time, tideGlow = 0) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, tideGlow > 0 ? '#11637e' : '#0f5670');
  grad.addColorStop(0.32, '#0a3d56');
  grad.addColorStop(0.72, '#07273b');
  grad.addColorStop(1, '#051a2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 水面透下的缓慢摆动光束
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = 6;
  for (let i = 0; i < rays; i += 1) {
    const base = ((i + 0.5) / rays) * w;
    const sway = Math.sin(time * 0.42 + i * 1.4) * w * 0.035;
    const topX = base + sway;
    const spread = w * (0.06 + (i % 2) * 0.025);
    const beam = ctx.createLinearGradient(topX, 0, topX + w * 0.06, h * 0.84);
    const alpha = (0.065 + Math.sin(time * 0.7 + i) * 0.02 + tideGlow * 0.035);
    beam.addColorStop(0, `rgba(145, 244, 255, ${alpha.toFixed(3)})`);
    beam.addColorStop(0.55, `rgba(88, 206, 232, ${(alpha * 0.42).toFixed(3)})`);
    beam.addColorStop(1, 'rgba(60, 170, 210, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(topX - spread * 0.45, 0);
    ctx.lineTo(topX + spread * 0.45, 0);
    ctx.lineTo(topX + spread * 1.55 + w * 0.05, h * 0.86);
    ctx.lineTo(topX - spread * 0.75 + w * 0.05, h * 0.86);
    ctx.closePath();
    ctx.fill();
  }

  // 柔和的水底焦散弧纹
  ctx.strokeStyle = `rgba(146, 240, 255, ${(0.055 + tideGlow * 0.04).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 4; row += 1) {
    const y = h * (0.14 + row * 0.21);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 36) {
      const wave = Math.sin(x * 0.011 + time * (0.8 + row * 0.14) + row * 2) * 9
        + Math.cos(x * 0.019 - time * 0.55 + row) * 5;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 远景海底礁石轮廓
  ctx.fillStyle = 'rgba(4, 20, 32, .52)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.9);
  ctx.quadraticCurveTo(w * 0.16, h * 0.83, w * 0.34, h * 0.91);
  ctx.quadraticCurveTo(w * 0.52, h * 0.96, w * 0.7, h * 0.89);
  ctx.quadraticCurveTo(w * 0.86, h * 0.82, w, h * 0.89);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 底部暖沙缓坡
  const sand = ctx.createLinearGradient(0, h * 0.88, 0, h);
  sand.addColorStop(0, 'rgba(18, 66, 76, .42)');
  sand.addColorStop(1, 'rgba(10, 40, 52, .86)');
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.93);
  ctx.quadraticCurveTo(w * 0.28, h * 0.89, w * 0.5, h * 0.94);
  ctx.quadraticCurveTo(w * 0.76, h * 0.9, w, h * 0.935);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 摇曳海草
  for (let c = 0; c < KELP_CLUSTERS.length; c += 1) {
    const k = KELP_CLUSTERS[c];
    const baseX = k.x * w;
    const baseY = h * 0.96;
    const tall = k.h * h;
    for (let b = 0; b < k.blades; b += 1) {
      const offset = (b - (k.blades - 1) / 2) * 11;
      const sway = Math.sin(time * 1.35 + c * 1.7 + b * 0.9) * 14;
      const height = tall * (0.76 + (b % 2) * 0.26);
      ctx.strokeStyle = k.hue;
      ctx.lineWidth = 5.5 - b * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX + offset, baseY);
      ctx.bezierCurveTo(
        baseX + offset + sway * 0.4, baseY - height * 0.35,
        baseX + offset - sway * 0.5, baseY - height * 0.7,
        baseX + offset + sway, baseY - height,
      );
      ctx.stroke();
    }
  }

  // 珊瑚枝
  const unit = Math.min(w, h) / 720;
  for (let i = 0; i < CORALS.length; i += 1) {
    const coral = CORALS[i];
    const cx = coral.x * w;
    const cy = h * 0.955;
    const s = coral.s * Math.max(0.6, unit) * 28;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = coral.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = s * 0.24;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.7, -s * 0.65, -s * 1.25);
    ctx.moveTo(0, -s * 0.35);
    ctx.quadraticCurveTo(s * 0.12, -s * 0.95, 0.08 * s, -s * 1.55);
    ctx.moveTo(0, -s * 0.2);
    ctx.quadraticCurveTo(s * 0.4, -s * 0.65, s * 0.72, -s * 1.1);
    ctx.stroke();
    ctx.fillStyle = coral.tip;
    for (const [tx, ty] of [[-s * 0.65, -s * 1.25], [0.08 * s, -s * 1.55], [s * 0.72, -s * 1.1]]) {
      ctx.beginPath();
      ctx.arc(tx, ty, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawEye(ctx, x, y, r, iris = '#102130') {
  ctx.fillStyle = '#fffef4';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(x + r * 0.2, y, r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + r * 0.36, y - r * 0.28, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function paintSpecies(ctx, id, L, waggle, time, flash = 0) {
  const half = L * 0.5;
  const tailSwing = Math.sin(waggle) * L * 0.16;
  const finBeat = Math.sin(waggle * 1.15);

  if (id === 'sardine') {
    const h = L * 0.24;
    ctx.fillStyle = '#7bd3e8';
    ctx.beginPath();
    ctx.moveTo(-half * 0.66, 0);
    ctx.lineTo(-half * 1.06, -h * 0.9 + tailSwing * 0.55);
    ctx.lineTo(-half * 0.88, tailSwing * 0.25);
    ctx.lineTo(-half * 1.06, h * 0.9 + tailSwing * 0.55);
    ctx.closePath();
    ctx.fill();

    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, '#3d99bd');
    g.addColorStop(0.45, '#bfefff');
    g.addColorStop(1, '#e8fbff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.quadraticCurveTo(half * 0.18, -h * 1.15, -half * 0.72, tailSwing * 0.18);
    ctx.quadraticCurveTo(half * 0.18, h * 1.08, half, 0);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, .7)';
    ctx.lineWidth = Math.max(1, L * 0.03);
    ctx.beginPath();
    ctx.moveTo(half * 0.55, -h * 0.18);
    ctx.quadraticCurveTo(0, -h * 0.35, -half * 0.45, -h * 0.05);
    ctx.stroke();
    drawEye(ctx, half * 0.58, -h * 0.16, L * 0.068);
    return;
  }

  if (id === 'clown') {
    const h = L * 0.33;
    ctx.fillStyle = '#ff6b2b';
    ctx.strokeStyle = '#2d1c16';
    ctx.lineWidth = Math.max(1.2, L * 0.032);
    // 尾鳍与背鳍
    ctx.beginPath();
    ctx.moveTo(-half * 0.62, 0);
    ctx.quadraticCurveTo(-half * 1.05, -h * 0.85 + tailSwing * 0.5, -half * 0.98, tailSwing * 0.45);
    ctx.quadraticCurveTo(-half * 1.05, h * 0.85 + tailSwing * 0.5, -half * 0.62, 0);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-half * 0.35, -h * 0.72);
    ctx.quadraticCurveTo(half * 0.05, -h * 1.38, half * 0.4, -h * 0.66);
    ctx.fill();
    ctx.stroke();

    // 鱼身
    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, '#ff8633');
    g.addColorStop(0.65, '#ff5924');
    g.addColorStop(1, '#d94218');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(half * 0.05, 0, half * 0.8, h * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // 雪白条纹
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fff9f0';
    ctx.strokeStyle = '#2d1c16';
    for (const sx of [-half * 0.32, half * 0.12, half * 0.5]) {
      ctx.beginPath();
      ctx.ellipse(sx, 0, half * 0.12, h * 1.15, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 胸鳍
    ctx.fillStyle = '#ffa34d';
    ctx.beginPath();
    ctx.ellipse(half * 0.08, h * 0.28 + finBeat * 2.5, half * 0.2, h * 0.26, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(ctx, half * 0.52, -h * 0.16, L * 0.075);
    return;
  }

  if (id === 'butterfly') {
    const h = L * 0.44;
    ctx.fillStyle = '#ffe56e';
    ctx.beginPath();
    ctx.moveTo(-half * 0.62, 0);
    ctx.lineTo(-half * 1.04, -h * 0.52 + tailSwing * 0.45);
    ctx.lineTo(-half * 0.92, tailSwing * 0.35);
    ctx.lineTo(-half * 1.04, h * 0.52 + tailSwing * 0.45);
    ctx.closePath();
    ctx.fill();

    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, '#fff275');
    g.addColorStop(0.55, '#ffc837');
    g.addColorStop(1, '#f08d24');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(half * 0.92, 0);
    ctx.quadraticCurveTo(half * 0.35, -h * 1.05, -half * 0.22, -h * 0.92);
    ctx.quadraticCurveTo(-half * 0.72, -h * 0.52, -half * 0.66, 0);
    ctx.quadraticCurveTo(-half * 0.72, h * 0.52, -half * 0.22, h * 0.92);
    ctx.quadraticCurveTo(half * 0.35, h * 1.05, half * 0.92, 0);
    ctx.fill();

    // 黑色眼带与背鳍尾斑
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#252a38';
    ctx.fillRect(half * 0.36, -h, half * 0.19, h * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, .36)';
    ctx.fillRect(-half * 0.08, -h, half * 0.14, h * 2);
    ctx.restore();

    ctx.fillStyle = '#1e2533';
    ctx.beginPath();
    ctx.arc(-half * 0.26, -h * 0.35, L * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawEye(ctx, half * 0.48, -h * 0.12, L * 0.072);
    return;
  }

  if (id === 'puffer') {
    const puff = 1 + flash * 0.22 + Math.sin(waggle * 0.5) * 0.03;
    const r = L * 0.36 * puff;
    // 小尾巴
    ctx.fillStyle = '#e7a948';
    ctx.beginPath();
    ctx.moveTo(-r * 0.86, 0);
    ctx.lineTo(-r * 1.48, -r * 0.42 + tailSwing * 0.45);
    ctx.lineTo(-r * 1.48, r * 0.42 + tailSwing * 0.45);
    ctx.closePath();
    ctx.fill();

    // 小尖刺
    ctx.strokeStyle = '#f8e6b4';
    ctx.lineWidth = Math.max(1.2, L * 0.025);
    const spikes = 12;
    const spikeLen = r * (0.14 + flash * 0.24);
    for (let i = 0; i < spikes; i += 1) {
      const a = (i / spikes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.82);
      ctx.lineTo(Math.cos(a) * (r * 0.96 + spikeLen), Math.sin(a) * (r * 0.88 + spikeLen));
      ctx.stroke();
    }

    const g = ctx.createRadialGradient(r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, '#ffe89c');
    g.addColorStop(0.55, '#dfa144');
    g.addColorStop(1, '#fff6df');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // 腹部奶白
    ctx.fillStyle = 'rgba(255, 250, 232, .78)';
    ctx.beginPath();
    ctx.ellipse(r * 0.06, r * 0.38, r * 0.78, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // 背斑
    ctx.fillStyle = 'rgba(130, 74, 24, .42)';
    for (const [bx, by, br] of [[-0.3, -0.35, 0.13], [0.05, -0.46, 0.11], [-0.45, -0.05, 0.1], [0.22, -0.25, 0.09]]) {
      ctx.beginPath();
      ctx.arc(r * bx, r * by, r * br, 0, Math.PI * 2);
      ctx.fill();
    }
    // 鼓嘟小嘴与大眼睛
    ctx.fillStyle = '#c46c36';
    ctx.beginPath();
    ctx.arc(r * 0.98, r * 0.08, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, r * 0.54, -r * 0.16, r * 0.24);
    return;
  }

  if (id === 'angel') {
    const h = L * 0.48;
    // 飘逸长背鳍与腹鳍
    const finGrad = ctx.createLinearGradient(-half, -h, half * 0.3, h);
    finGrad.addColorStop(0, '#5ef0d4');
    finGrad.addColorStop(0.5, '#29a8b8');
    finGrad.addColorStop(1, '#8cf7ff');
    ctx.fillStyle = finGrad;
    ctx.beginPath();
    ctx.moveTo(half * 0.18, -h * 0.52);
    ctx.quadraticCurveTo(-half * 0.35, -h * 1.48, -half * 1.08, -h * 0.95 + tailSwing * 0.45);
    ctx.quadraticCurveTo(-half * 0.6, -h * 0.35, -half * 0.52, 0);
    ctx.quadraticCurveTo(-half * 0.6, h * 0.35, -half * 1.08, h * 0.95 + tailSwing * 0.45);
    ctx.quadraticCurveTo(-half * 0.35, h * 1.48, half * 0.18, h * 0.52);
    ctx.closePath();
    ctx.fill();

    // 鱼身
    const body = ctx.createLinearGradient(0, -h * 0.65, 0, h * 0.65);
    body.addColorStop(0, '#7df6e2');
    body.addColorStop(0.5, '#2c9fb8');
    body.addColorStop(1, '#1a6c8e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(half * 0.92, 0);
    ctx.quadraticCurveTo(half * 0.18, -h * 0.85, -half * 0.56, 0);
    ctx.quadraticCurveTo(half * 0.18, h * 0.85, half * 0.92, 0);
    ctx.fill();

    ctx.strokeStyle = 'rgba(235, 255, 252, .75)';
    ctx.lineWidth = Math.max(1.6, L * 0.045);
    for (const sx of [-half * 0.14, half * 0.18]) {
      ctx.beginPath();
      ctx.moveTo(sx, -h * 0.48);
      ctx.quadraticCurveTo(sx - half * 0.08, 0, sx, h * 0.48);
      ctx.stroke();
    }
    drawEye(ctx, half * 0.48, -h * 0.1, L * 0.068);
    return;
  }

  if (id === 'lantern') {
    const h = L * 0.36;
    // 尾鳍
    ctx.fillStyle = '#5c72c4';
    ctx.beginPath();
    ctx.moveTo(-half * 0.58, 0);
    ctx.lineTo(-half * 1.04, -h * 0.72 + tailSwing * 0.5);
    ctx.lineTo(-half * 0.9, tailSwing * 0.3);
    ctx.lineTo(-half * 1.04, h * 0.72 + tailSwing * 0.5);
    ctx.closePath();
    ctx.fill();

    // 鱼身
    const g = ctx.createRadialGradient(half * 0.1, -h * 0.2, h * 0.15, 0, 0, half * 0.95);
    g.addColorStop(0, '#5a78d8');
    g.addColorStop(0.55, '#2d3f88');
    g.addColorStop(1, '#1a2459');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.74, h * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 发光斑点
    ctx.fillStyle = '#9cf2ff';
    for (const [dx, dy] of [[-0.25, -0.2], [0.02, -0.35], [-0.36, 0.12], [0.16, 0.28]]) {
      ctx.beginPath();
      ctx.arc(half * dx, h * dy, L * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }

    // 额前钓竿与发光金灯笼
    const bob = Math.sin(time * 5 + waggle * 0.4) * h * 0.14;
    const lx = half * 0.95;
    const ly = -h * 0.55 + bob;
    ctx.strokeStyle = '#9cb4ff';
    ctx.lineWidth = Math.max(1.5, L * 0.028);
    ctx.beginPath();
    ctx.moveTo(half * 0.35, -h * 0.65);
    ctx.quadraticCurveTo(half * 0.85, -h * 1.25, lx, ly);
    ctx.stroke();

    const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, L * 0.26);
    halo.addColorStop(0, 'rgba(255, 252, 200, .95)');
    halo.addColorStop(0.35, 'rgba(255, 212, 88, .65)');
    halo.addColorStop(1, 'rgba(255, 196, 62, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, L * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff9cc';
    ctx.beginPath();
    ctx.arc(lx, ly, L * 0.072, 0, Math.PI * 2);
    ctx.fill();

    // 笑牙与圆眼
    ctx.strokeStyle = '#dce8ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(half * 0.46, h * 0.22, h * 0.22, 0.15, 1.35);
    ctx.stroke();
    drawEye(ctx, half * 0.42, -h * 0.18, L * 0.078, '#0c1638');
    return;
  }

  if (id === 'jelly') {
    const pulse = Math.sin(waggle * 0.65);
    const rx = L * (0.28 + pulse * 0.045);
    const ry = L * (0.34 - pulse * 0.04);

    // 荧光触须向左后方飘逸
    ctx.save();
    for (let i = -2; i <= 2; i += 1) {
      const ty = i * ry * 0.34;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 174, 232, .72)' : 'rgba(154, 224, 255, .68)';
      ctx.lineWidth = Math.max(1.4, L * 0.032 - Math.abs(i) * 0.3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rx * 0.12, ty);
      const waveA = Math.sin(waggle * 0.8 + i * 0.9) * ry * 0.26;
      const waveB = Math.cos(waggle * 0.8 + i * 1.1) * ry * 0.3;
      ctx.bezierCurveTo(
        -rx * 1.1, ty + waveA,
        -rx * 1.9, ty - waveB,
        -rx * 2.55, ty + waveA * 0.8,
      );
      ctx.stroke();
    }

    // 半透明发光伞盖
    const dome = ctx.createRadialGradient(rx * 0.45, -ry * 0.15, rx * 0.1, rx * 0.1, 0, ry * 1.2);
    dome.addColorStop(0, 'rgba(255, 240, 255, .92)');
    dome.addColorStop(0.45, 'rgba(240, 144, 230, .74)');
    dome.addColorStop(0.85, 'rgba(128, 152, 255, .52)');
    dome.addColorStop(1, 'rgba(116, 228, 255, .28)');
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(0, 0, ry, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.quadraticCurveTo(-rx * 0.45, ry * 0.35, -rx * 0.12, 0);
    ctx.quadraticCurveTo(-rx * 0.45, -ry * 0.35, 0, -ry);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 236, 255, .82)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (id === 'manta') {
    const wing = L * 0.46;
    const flap = Math.sin(waggle * 0.55) * wing * 0.16;

    // 细长尾鞭
    ctx.strokeStyle = '#2d6d8c';
    ctx.lineWidth = Math.max(1.8, L * 0.025);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-half * 0.36, 0);
    ctx.quadraticCurveTo(-half * 0.78, tailSwing * 0.55, -half * 1.18, -tailSwing * 0.4);
    ctx.stroke();

    // 宽大菱形翼
    const g = ctx.createLinearGradient(0, -wing, 0, wing);
    g.addColorStop(0, '#44b8d4');
    g.addColorStop(0.5, '#1b5f82');
    g.addColorStop(1, '#44b8d4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(half * 0.52, 0);
    ctx.quadraticCurveTo(half * 0.25, -wing * 0.55, -half * 0.06, -wing + flap);
    ctx.quadraticCurveTo(-half * 0.3, -wing * 0.35, -half * 0.44, 0);
    ctx.quadraticCurveTo(-half * 0.3, wing * 0.35, -half * 0.06, wing - flap);
    ctx.quadraticCurveTo(half * 0.25, wing * 0.55, half * 0.52, 0);
    ctx.closePath();
    ctx.fill();

    // 双翼柔白纹与前角鳍
    ctx.fillStyle = 'rgba(205, 248, 255, .42)';
    ctx.beginPath();
    ctx.ellipse(half * 0.08, -wing * 0.26, half * 0.22, wing * 0.11, -0.45, 0, Math.PI * 2);
    ctx.ellipse(half * 0.08, wing * 0.26, half * 0.22, wing * 0.11, 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#227296';
    ctx.beginPath();
    ctx.ellipse(half * 0.58, -wing * 0.14, half * 0.16, wing * 0.07, -0.2, 0, Math.PI * 2);
    ctx.ellipse(half * 0.58, wing * 0.14, half * 0.16, wing * 0.07, 0.2, 0, Math.PI * 2);
    ctx.fill();

    drawEye(ctx, half * 0.42, -wing * 0.16, L * 0.038);
    drawEye(ctx, half * 0.42, wing * 0.16, L * 0.038);
    return;
  }

  if (id === 'turtle') {
    const rx = L * 0.32;
    const ry = L * 0.26;
    const paddle = Math.sin(waggle * 0.6) * 0.32;

    // 四肢划水
    ctx.fillStyle = '#48a47c';
    ctx.strokeStyle = '#215743';
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(rx * 0.42, side * ry * 0.72);
      ctx.rotate(side * (0.48 + paddle));
      ctx.beginPath();
      ctx.ellipse(rx * 0.18, side * ry * 0.42, rx * 0.46, ry * 0.2, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(-rx * 0.68, side * ry * 0.62);
      ctx.rotate(side * (-0.3 - paddle * 0.6));
      ctx.beginPath();
      ctx.ellipse(-rx * 0.16, side * ry * 0.28, rx * 0.32, ry * 0.15, -side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 龟头
    ctx.fillStyle = '#5abf90';
    ctx.beginPath();
    ctx.ellipse(rx * 1.12, 0, rx * 0.34, ry * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEye(ctx, rx * 1.24, -ry * 0.14, L * 0.04);
    drawEye(ctx, rx * 1.24, ry * 0.14, L * 0.04);

    // 翠金六边形龟甲
    const shell = ctx.createRadialGradient(rx * 0.1, -ry * 0.15, rx * 0.1, 0, 0, rx * 1.1);
    shell.addColorStop(0, '#ffd872');
    shell.addColorStop(0.42, '#3d996e');
    shell.addColorStop(1, '#1d5c45');
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffdf88';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 甲纹
    ctx.strokeStyle = 'rgba(255, 232, 152, .72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const hx = Math.cos(a) * rx * 0.48;
      const hy = Math.sin(a) * ry * 0.48;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
    return;
  }

  if (id === 'koi') {
    const h = L * 0.24;
    // 柔光金晕
    const aura = ctx.createRadialGradient(0, 0, h * 0.2, 0, 0, half * 1.15);
    aura.addColorStop(0, 'rgba(255, 224, 120, .32)');
    aura.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, half * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // 丝绸大尾鳍
    const tail = ctx.createLinearGradient(-half * 0.5, 0, -half * 1.25, 0);
    tail.addColorStop(0, '#ff6842');
    tail.addColorStop(0.55, '#ffd478');
    tail.addColorStop(1, 'rgba(255, 246, 212, .75)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(-half * 0.48, 0);
    ctx.quadraticCurveTo(-half * 0.92, -h * 1.65 + tailSwing * 0.7, -half * 1.24, -h * 0.95 + tailSwing);
    ctx.quadraticCurveTo(-half * 0.95, tailSwing * 0.5, -half * 1.24, h * 0.95 + tailSwing);
    ctx.quadraticCurveTo(-half * 0.92, h * 1.65 + tailSwing * 0.7, -half * 0.48, 0);
    ctx.fill();

    // 胸鳍
    ctx.fillStyle = 'rgba(255, 232, 168, .86)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(half * 0.16, side * h * 0.85, half * 0.22, h * 0.34, side * (0.65 + finBeat * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }

    // 玉白锦鲤躯干
    const body = ctx.createLinearGradient(0, -h, 0, h);
    body.addColorStop(0, '#fff9eb');
    body.addColorStop(0.5, '#ffe7bd');
    body.addColorStop(1, '#fff3db');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(half * 0.86, 0);
    ctx.quadraticCurveTo(half * 0.22, -h * 1.08, -half * 0.56, tailSwing * 0.22);
    ctx.quadraticCurveTo(half * 0.22, h * 1.08, half * 0.86, 0);
    ctx.fill();

    // 绯红鎏金斑块
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#e8442e';
    ctx.beginPath();
    ctx.arc(half * 0.42, -h * 0.1, h * 0.58, 0, Math.PI * 2);
    ctx.arc(-half * 0.08, h * 0.18, h * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8be3a';
    ctx.beginPath();
    ctx.arc(half * 0.12, -h * 0.32, h * 0.42, 0, Math.PI * 2);
    ctx.arc(-half * 0.34, -h * 0.12, h * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 鲤须
    ctx.strokeStyle = '#ffdf86';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(half * 0.8, side * h * 0.18);
      ctx.quadraticCurveTo(half * 0.96, side * h * 0.52, half * 0.86, side * h * 0.72);
      ctx.stroke();
    }
    drawEye(ctx, half * 0.58, -h * 0.28, L * 0.044);
    drawEye(ctx, half * 0.58, h * 0.28, L * 0.044);
    return;
  }

  if (id === 'shark') {
    const h = L * 0.24;
    // 金光威压
    const aura = ctx.createRadialGradient(0, 0, h * 0.4, 0, 0, half * 1.15);
    aura.addColorStop(0, 'rgba(255, 206, 86, .34)');
    aura.addColorStop(1, 'rgba(255, 190, 58, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, half * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // 新月大尾鳍
    ctx.fillStyle = '#d18e24';
    ctx.beginPath();
    ctx.moveTo(-half * 0.62, tailSwing * 0.2);
    ctx.quadraticCurveTo(-half * 0.95, -h * 1.7 + tailSwing * 0.65, -half * 1.16, -h * 1.48 + tailSwing * 0.8);
    ctx.quadraticCurveTo(-half * 0.85, tailSwing * 0.35, -half * 1.06, h * 1.15 + tailSwing * 0.75);
    ctx.quadraticCurveTo(-half * 0.84, h * 0.95 + tailSwing * 0.5, -half * 0.62, tailSwing * 0.2);
    ctx.fill();

    // 高耸背鳍与胸鳍
    ctx.fillStyle = '#c47e18';
    ctx.beginPath();
    ctx.moveTo(half * 0.14, -h * 0.68);
    ctx.quadraticCurveTo(-half * 0.06, -h * 1.95, -half * 0.28, -h * 1.6);
    ctx.quadraticCurveTo(-half * 0.2, -h * 0.95, -half * 0.22, -h * 0.62);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d9982c';
    ctx.beginPath();
    ctx.moveTo(half * 0.24, h * 0.45);
    ctx.quadraticCurveTo(half * 0.02, h * 1.55 + finBeat * 4, -half * 0.24, h * 1.25);
    ctx.quadraticCurveTo(-half * 0.04, h * 0.75, -half * 0.06, h * 0.45);
    ctx.closePath();
    ctx.fill();

    // 流线金鲨躯干
    const body = ctx.createLinearGradient(0, -h, 0, h);
    body.addColorStop(0, '#c67d14');
    body.addColorStop(0.45, '#ffd468');
    body.addColorStop(0.78, '#fff2c4');
    body.addColorStop(1, '#fffaf0');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(half * 0.98, 0);
    ctx.quadraticCurveTo(half * 0.48, -h * 1.05, -half * 0.12, -h * 0.85);
    ctx.quadraticCurveTo(-half * 0.56, -h * 0.5, -half * 0.7, tailSwing * 0.22);
    ctx.quadraticCurveTo(-half * 0.48, h * 0.46, -half * 0.06, h * 0.78);
    ctx.quadraticCurveTo(half * 0.46, h * 0.98, half * 0.98, 0);
    ctx.fill();

    // 鳃裂与利齿嘴线
    ctx.strokeStyle = 'rgba(116, 62, 10, .62)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) {
      const gx = half * (0.28 - i * 0.07);
      ctx.beginPath();
      ctx.moveTo(gx, -h * 0.22);
      ctx.quadraticCurveTo(gx - 3, h * 0.05, gx, h * 0.28);
      ctx.stroke();
    }
    ctx.fillStyle = '#5e211a';
    ctx.beginPath();
    ctx.moveTo(half * 0.78, h * 0.24);
    ctx.quadraticCurveTo(half * 0.58, h * 0.44, half * 0.44, h * 0.24);
    ctx.closePath();
    ctx.fill();

    drawEye(ctx, half * 0.62, -h * 0.16, L * 0.04, '#1b1106');
    return;
  }

  // 龙宫金龙：多节蜿蜒身姿 + 祥辉 + 龙角龙须
  const segs = 12;
  const step = (L * 0.86) / segs;
  const aura = ctx.createRadialGradient(0, 0, L * 0.08, 0, 0, L * 0.64);
  aura.addColorStop(0, 'rgba(255, 224, 108, .42)');
  aura.addColorStop(0.55, 'rgba(102, 232, 214, .18)');
  aura.addColorStop(1, 'rgba(255, 210, 80, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, L * 0.64, 0, Math.PI * 2);
  ctx.fill();

  const pts = [];
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const x = half * 0.72 - i * step;
    const y = Math.sin(waggle * 0.85 - i * 0.62) * L * (0.04 + t * 0.12);
    pts.push({ x, y, r: L * 0.115 * (1 - t * 0.68) });
  }

  // 背部金碧龙鬃
  for (let i = 1; i < pts.length - 1; i += 1) {
    const p = pts[i];
    ctx.fillStyle = i % 2 === 0 ? '#ff6d3d' : '#58f0cf';
    ctx.beginPath();
    ctx.moveTo(p.x + p.r * 0.4, p.y - p.r * 0.7);
    ctx.lineTo(p.x - p.r * 0.9, p.y - p.r * 1.9);
    ctx.lineTo(p.x - p.r * 0.5, p.y - p.r * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  // 尾部火焰金尾
  const tail = pts[pts.length - 1];
  ctx.fillStyle = '#ff9838';
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.quadraticCurveTo(tail.x - L * 0.14, tail.y - L * 0.1, tail.x - L * 0.2, tail.y - L * 0.02);
  ctx.quadraticCurveTo(tail.x - L * 0.12, tail.y + L * 0.11, tail.x, tail.y);
  ctx.fill();

  // 从尾到头画圆润金鳞节
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const p = pts[i];
    const sg = ctx.createRadialGradient(p.x, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r * 1.15);
    sg.addColorStop(0, '#fff7bd');
    sg.addColorStop(0.55, '#f4b328');
    sg.addColorStop(1, '#b6670e');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 龙头、龙角与龙须
  const head = pts[0];
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.strokeStyle = '#ffeba0';
  ctx.lineWidth = Math.max(2, L * 0.018);
  ctx.lineCap = 'round';
  // 龙角
  ctx.beginPath();
  ctx.moveTo(-head.r * 0.2, -head.r * 0.7);
  ctx.lineTo(-head.r * 1.35, -head.r * 1.75);
  ctx.moveTo(-head.r * 0.85, -head.r * 1.28);
  ctx.lineTo(-head.r * 0.65, -head.r * 1.9);
  ctx.stroke();

  // 吻部
  ctx.fillStyle = '#ffd65c';
  ctx.beginPath();
  ctx.ellipse(head.r * 0.72, 0, head.r * 0.95, head.r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  // 长须
  ctx.strokeStyle = '#fff5b8';
  ctx.lineWidth = 1.6;
  const wv = Math.sin(time * 5) * head.r * 0.35;
  ctx.beginPath();
  ctx.moveTo(head.r * 1.35, head.r * 0.18);
  ctx.quadraticCurveTo(head.r * 1.85, head.r * 0.75 + wv, head.r * 1.15, head.r * 1.35);
  ctx.moveTo(head.r * 1.35, -head.r * 0.18);
  ctx.quadraticCurveTo(head.r * 1.85, -head.r * 0.75 - wv, head.r * 1.15, -head.r * 1.35);
  ctx.stroke();

  drawEye(ctx, head.r * 0.42, -head.r * 0.3, head.r * 0.34, '#b8241c');
  ctx.restore();
}

export function drawFish(ctx, fish, scale, time) {
  const L = fish.spec.length * scale;
  const waggle = fish.waggle + (fish.struggle > 0 ? Math.sin(time * 38) * 1.2 : 0);

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.angle);
  if (Math.cos(fish.angle) < 0) ctx.scale(1, -1);

  if (fish.struggle > 0) {
    const jitter = Math.sin(time * 42 + fish.uid) * 0.12;
    ctx.rotate(jitter);
  }

  // 柔和深水投影
  ctx.save();
  ctx.translate(0, L * 0.22);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#02101a';
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.42, L * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  paintSpecies(ctx, fish.spec.id, L, waggle, time, fish.flash);

  // 受击高光闪烁
  if (fish.flash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fish.flash * 0.55;
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.48, L * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawFishPortrait(canvas, species) {
  const w = 180;
  const h = 84;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.52, h * 0.52);
  const fit = Math.min(118 / species.length, 1.35);
  paintSpecies(ctx, species.id, species.length * fit, 0.45, 0.8, 0);
  ctx.restore();
}

export function drawCannon(ctx, x, y, angle, tier, recoil, scale, time) {
  const s = Math.max(0.74, Math.min(1.15, scale));
  ctx.save();
  ctx.translate(x, y);

  // 炮台底座光圈
  const glow = ctx.createRadialGradient(0, 0, 6 * s, 0, 0, 56 * s);
  glow.addColorStop(0, tier.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 56 * s, 0, Math.PI * 2);
  ctx.fill();

  // 半圆雕花木铜底座
  const base = ctx.createLinearGradient(0, -24 * s, 0, 18 * s);
  base.addColorStop(0, '#1e5d75');
  base.addColorStop(0.6, '#10374c');
  base.addColorStop(1, '#081f2e');
  ctx.fillStyle = base;
  ctx.strokeStyle = tier.rim;
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.arc(0, 4 * s, 32 * s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 旋转发射管
  ctx.save();
  ctx.rotate(angle + Math.PI / 2);
  const kick = recoil * 9 * s;
  ctx.translate(0, kick);

  const barrelW = (13 + tier.level * 1.9) * s;
  const barrelH = (44 + tier.level * 3.5) * s;

  // 高级炮台双翼护板
  if (tier.level >= 4) {
    ctx.fillStyle = tier.level === 5 ? '#ffd452' : '#d6972c';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * barrelW * 0.55, -8 * s);
      ctx.lineTo(side * (barrelW * 1.25 + 6 * s), -barrelH * 0.65);
      ctx.lineTo(side * barrelW * 0.65, -barrelH * 0.85);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 主发射筒
  const tube = ctx.createLinearGradient(-barrelW, 0, barrelW, 0);
  tube.addColorStop(0, '#0f3649');
  tube.addColorStop(0.32, tier.rim);
  tube.addColorStop(0.65, tier.color);
  tube.addColorStop(1, '#133a4e');
  ctx.fillStyle = tube;
  ctx.strokeStyle = '#072030';
  ctx.lineWidth = 1.6 * s;
  roundRectPath(ctx, -barrelW * 0.5, -barrelH, barrelW, barrelH + 6 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // 筒口金环与网纹光核
  ctx.fillStyle = tier.rim;
  roundRectPath(ctx, -barrelW * 0.62, -barrelH - 4 * s, barrelW * 1.24, 9 * s, 4 * s);
  ctx.fill();

  const pulse = 0.68 + Math.sin(time * 6) * 0.25;
  ctx.fillStyle = `rgba(255, 250, 215, ${pulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(0, -barrelH * 0.44, (3.2 + tier.level * 0.5) * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 底座中心倍率徽章
  ctx.fillStyle = '#0a2a3e';
  ctx.strokeStyle = tier.rim;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(0, -2 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff5cf';
  ctx.font = `800 ${Math.round(11.5 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${tier.cost}网`, 0, -1.5 * s);
  ctx.restore();
}

export function drawNetBullet(ctx, bullet, scale, time) {
  const r = (9 + bullet.tier.level * 1.8) * scale;
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  ctx.rotate(bullet.angle);

  // 飞行尾迹
  const trail = ctx.createLinearGradient(-r * 3.4, 0, r * 0.4, 0);
  trail.addColorStop(0, 'rgba(130, 232, 255, 0)');
  trail.addColorStop(1, bullet.tier.glow);
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(r * 0.4, -r * 0.55);
  ctx.lineTo(-r * 3.4, 0);
  ctx.lineTo(r * 0.4, r * 0.55);
  ctx.closePath();
  ctx.fill();

  // 收束旋转的网团
  ctx.rotate(time * 14);
  ctx.fillStyle = bullet.tier.color;
  ctx.strokeStyle = bullet.tier.rim;
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(12, 56, 78, .55)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.moveTo(-r * 0.7, -r * 0.35);
  ctx.lineTo(r * 0.7, r * 0.35);
  ctx.moveTo(-r * 0.7, r * 0.35);
  ctx.lineTo(r * 0.7, -r * 0.35);
  ctx.stroke();
  ctx.restore();
}

export function drawExpandedNet(ctx, net, scale) {
  const progress = Math.min(1, net.age / 0.14);
  const ease = 1 - (1 - progress) ** 3;
  const fade = net.resolved ? Math.max(0, 1 - (net.fadeAge / 0.34)) : 1;
  const contract = net.resolved && net.won ? 1 - (net.fadeAge / 0.34) * 0.24 : 1;
  const r = net.radius * ease * contract;
  const { tier } = net;

  ctx.save();
  ctx.translate(net.x, net.y);
  ctx.globalAlpha = fade;

  // 外圈水花扩散环
  ctx.strokeStyle = tier.glow;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.06 + (1 - fade) * 0.2), 0, Math.PI * 2);
  ctx.stroke();

  // 网面光晕底色
  const fill = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  fill.addColorStop(0, tier.glow);
  fill.addColorStop(0.75, 'rgba(255, 255, 255, .08)');
  fill.addColorStop(1, 'rgba(255, 255, 255, .18)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // 裁切在圆内画菱形编织渔网线
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const step = Math.max(11, r / 4.2);
  ctx.strokeStyle = tier.color;
  ctx.globalAlpha = fade * 0.86;
  ctx.lineWidth = Math.max(1.1, 1.5 * scale);
  ctx.beginPath();
  for (let d = -r * 2; d <= r * 2; d += step) {
    ctx.moveTo(d - r, -r);
    ctx.lineTo(d + r, r);
    ctx.moveTo(d + r, -r);
    ctx.lineTo(d - r, r);
  }
  ctx.stroke();
  ctx.restore();

  // 外沿主纲绳与浮标坠子
  ctx.strokeStyle = tier.rim;
  ctx.lineWidth = Math.max(2, 2.8 * scale);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  const floats = 10 + tier.level * 2;
  ctx.fillStyle = tier.level >= 4 ? '#ffe484' : '#fff7dc';
  for (let i = 0; i < floats; i += 1) {
    const a = (i / floats) * Math.PI * 2 + net.spin;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, (2.8 + tier.level * 0.35) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCoin(ctx, coin, scale, time) {
  const spin = Math.abs(Math.cos(time * 12 + coin.seed));
  const rx = Math.max(2.2, 10.5 * scale * (0.28 + spin * 0.72));
  const ry = 10.5 * scale;
  ctx.save();
  ctx.translate(coin.x, coin.y);
  ctx.fillStyle = '#d98a18';
  ctx.beginPath();
  ctx.ellipse(1.2 * scale, 1.2 * scale, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.3, 1, 0, 0, ry);
  g.addColorStop(0, '#fff7c6');
  g.addColorStop(0.55, '#ffd04d');
  g.addColorStop(1, '#cf7d12');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fff4c2';
  ctx.lineWidth = 1.2 * scale;
  ctx.stroke();

  if (spin > 0.45) {
    ctx.fillStyle = '#703d06';
    ctx.font = `800 ${Math.round(9.5 * scale)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('沙', 0, 0.5 * scale);
  }
  ctx.restore();
}
