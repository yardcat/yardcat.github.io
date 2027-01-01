const clamp = value => Math.min(1, Math.max(0, value));
const smooth = u => u * u * (3 - 2 * u);

// 叠加四种尺度的噪声，给烟团留出半透明的孔隙和不规则的薄边。只在开场制作纹理。
function makePuff() {
  const image = document.createElement('canvas');
  const side = 112;
  image.width = image.height = side;
  const brush = image.getContext('2d');
  const pixels = brush.createImageData(side, side);
  const density = new Float32Array(side * side);
  for (const step of [28, 14, 7, 3.5]) {
    const n = side / step + 1;
    const grid = Float32Array.from({ length: n * n }, () => Math.random() - .5);
    for (let y = 0; y < side; y++) {
      const v = smooth(y / step % 1);
      for (let x = 0; x < side; x++) {
        const u = smooth(x / step % 1);
        const k = Math.floor(y / step) * n + Math.floor(x / step);
        const a = (1 - u) * grid[k] + u * grid[k + 1];
        const b = (1 - u) * grid[k + n] + u * grid[k + n + 1];
        density[y * side + x] += ((1 - v) * a + v * b) * Math.sqrt(step / 28);
      }
    }
  }
  for (let i = 0; i < density.length; i++) {
    const r = Math.hypot(i % side - side / 2, Math.floor(i / side) - side / 2) * 2 / side;
    const haze = clamp(1.1 - r * 1.3 + density[i] * .86) * clamp(3 - 3 * r);
    pixels.data.set([126, 133, 156, 255 * haze], 4 * i);
  }
  brush.putImageData(pixels, 0, 0);
  return image;
}

export function createSmoke(sprite, flight) {
  const puffs = Array.from({ length: 3 }, makePuff);
  const layer = document.createElement('canvas');
  const ctx = layer.getContext('2d');
  let width, shore;
  function resize(w, h) {
    width = w;
    shore = h;
    const ratio = Math.min(.8, 680 / w, 440 / h);
    layer.width = Math.ceil(w * ratio);
    layer.height = Math.ceil(h * ratio);
    ctx.setTransform(layer.width / w, 0, 0, layer.height / h, 0, 0);
  }

  function puff(i, x, y, r, alpha, aspect = .82) {
    if (alpha < .008 || r < .5) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(puffs[i % puffs.length], x - r, y - r * aspect, 2 * r, 2 * r * aspect);
  }

  function draw(target, time, program, opacity) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, shore);
    const wind = program.wind * Math.min(width, shore * 1.6);
    const lamps = [];
    for (const shell of program.shells) {
      const age = time - shell.at;
      if (age < -flight || age > 8) continue;
      const { x, y, radius, launchX } = shell.position;
      // 和弹头使用同一条升空曲线，每缕烟只从弹头经过该处才开始计时。
      if (age < 2.3) {
        for (let i = 0; i < 16; i++) {
          const p = i / 16;
          const t = age + flight * (1 - p);
          if (t < 0) break;
          const px = launchX + (x - launchX) * p + wind * t + Math.sin(shell.at + i) * t * 4;
          const py = y + (shore - y) * (1 - p) * (1 - .64 * p) - t * shore * .026;
          puff(i, px, py, (5 + radius * (.06 + .24 * t)), .23 * clamp(1 - t / 2.3), 1.45);
        }
      }
      if (age < 0) {
        const p = 1 + age / flight;
        const px = launchX + (x - launchX) * p;
        const py = y + (shore - y) * (1 - p) * (1 - .64 * p);
        lamps.push({ x: px, y: py, r: radius * .48, color: '#ffbf69', energy: .77 });
        continue;
      }
      const life = shell.shape === 'brocade' ? 8 : 5.9;
      const fade = clamp(age * 5) * clamp(1 - age / life) ** 1.5;
      const spread = radius * (1 - Math.exp(-age * 1.42));
      for (let i = 0; i < 7; i++) {
        const angle = shell.at + i * 2.4;
        const r = radius * (.22 + .17 * age) + spread * (.24 + .07 * Math.sin(angle));
        const px = x + wind * age * (1 + .21 * Math.sin(angle)) + spread * .56 * Math.cos(angle);
        const py = y + spread * .48 * Math.sin(angle) - age * shore * (.019 + .008 * Math.cos(angle));
        puff(i, px, py, r, .45 * fade);
      }
      const energy = .86 * Math.exp(-age * 1.35) + .47 * clamp(1 - age / shell.life);
      if (energy > .03) lamps.push({ x, y, r: radius * 2.24, color: shell.tint, energy });
    }

    function bank(age, base, color, duration) {
      if (age < 0 || age > duration + 3.2) return;
      const x = width * base;
      const r = Math.min(width * .17, shore * .28);
      for (let i = 0; i < 8; i++) {
        const t = age - i * duration / 8;
        if (t < 0) break;
        const px = x + t * wind + r * .29 * Math.sin(i * 57);
        puff(i, px, shore - t * r * .28, r * (.26 + t * .54), .52 * clamp(1 - t / 3.2), .57);
      }
      lamps.push({ x, y: shore, r: r * 2, color, energy: .85 * clamp(duration + .6 - age) });
    }
    for (const { at, kind, colors } of program.fountains) {
      const origins = kind === 'harbor' ? [.16, .5, .84] : kind === 'plumes' ? [.405, .595] : [.5];
      for (const base of origins) bank(time - at, base, colors[1], 2.45);
    }
    for (const [at, colors] of program.fans) {
      bank(time - at, .234, colors[1], .85);
      bank(time - at, .766, colors[1], .85);
    }
    for (const [at, colors] of program.falls) {
      for (const base of [.18, .5, .82]) bank(time - at - 1, base, colors[1], 4.2);
    }
    // 先合成所有残烟，再用此刻的爆点照亮它，前一朵留下的灰烟也会被后来的花染色。
    ctx.globalCompositeOperation = 'source-atop';
    for (const { x, y, r, color, energy } of lamps) {
      ctx.globalAlpha = clamp(energy);
      ctx.drawImage(sprite(color, true), x - r, y - r, 2 * r, 2 * r);
    }
    target.save();
    target.globalCompositeOperation = 'source-over';
    target.globalAlpha = opacity;
    target.drawImage(layer, 0, 0, width, shore);
    target.restore();
  }
  return { draw, resize };
}
