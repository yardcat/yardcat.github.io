import { liftPoint } from './new-year-flight.js?v=1.0.0';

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
    pixels.data.set([44, 51, 69, 255 * haze], 4 * i);
  }
  brush.putImageData(pixels, 0, 0);
  return image;
}

export function createSmoke(sprite) {
  const puffs = Array.from({ length: 3 }, makePuff);
  const layer = document.createElement('canvas');
  const ctx = layer.getContext('2d');
  // 独立保存烟团密度。烟团缓慢扩散，照在上面的光仍随烟花逐帧变化。
  const lit = document.createElement('canvas');
  const tint = lit.getContext('2d');
  let width, shore, nextDensity;
  function resize(w, h, mobile = false) {
    width = w;
    shore = h;
    nextDensity = 0;
    const ratio = mobile ? Math.min(.68, 540 / w, 360 / h) : Math.min(.8, 680 / w, 440 / h);
    layer.width = lit.width = Math.ceil(w * ratio);
    layer.height = lit.height = Math.ceil(h * ratio);
    for (const brush of [ctx, tint]) {
      brush.setTransform(layer.width / w, 0, 0, layer.height / h, 0, 0);
    }
  }

  function puff(i, x, y, r, alpha, aspect = .82, brush = ctx) {
    if (alpha < .008 || r < .5) return;
    brush.globalAlpha = alpha;
    brush.drawImage(puffs[i % puffs.length], x - r, y - r * aspect, 2 * r, 2 * r * aspect);
  }

  const rocket = {};
  function density(time, program, lights) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, shore);
    const wind = program.breeze;
    for (const shell of program.shells) {
      const age = time - shell.at;
      const { flight } = shell;
      const life = Math.min(11.6, 4.3 + shell.life * .62);
      if (age < -flight || age > life) continue;
      const { x, y, radius, launchX } = shell.position;
      // 和弹头使用同一条升空曲线，每缕烟只从弹头经过该处才开始计时。
      if (age < 2.3) {
        for (let i = 0; i < 16; i++) {
          const p = i / 16;
          const t = age + flight * (1 - p);
          if (t < 0) break;
          liftPoint(rocket, -flight * (1 - p), flight, launchX, x, y, shore, wind);
          const px = rocket.x + wind * t + Math.sin(shell.at + i) * t * 3;
          const py = rocket.y - t * shore * .026;
          puff(i, px, py, 4 + radius * (.04 + .17 * t), .23 * clamp(1 - t / 2.3), 1.36);
        }
      }
      if (age < 0) continue;
      const fade = clamp(age * 13) * clamp(1 - age / life) ** 1.36;
      const spread = radius * (1 - Math.exp(-age * 1.42));
      for (let i = 0; i < 7; i++) {
        const angle = shell.at + i * 2.4;
        const r = radius * (.22 + .17 * age) + spread * (.24 + .07 * Math.sin(angle));
        const px = x + wind * age * (1 + .21 * Math.sin(angle)) + spread * .56 * Math.cos(angle);
        const py = y + spread * .48 * Math.sin(angle) - age * shore * (.019 + .008 * Math.cos(angle));
        puff(i, px, py, r, .45 * fade);
      }
    }

    // 长尾的燃烧中心持续产生稀薄烟雾，亮度压低后还能看见后方的星火。
    for (const lamp of lights) {
      if (lamp.strength < .15) continue;
      puff(2, lamp.x, lamp.y, lamp.r * .59, Math.min(.32, lamp.strength * .27));
    }

    function bank(age, base, duration) {
      if (age < 0 || age > duration + 3.2) return;
      const x = width * base;
      const r = Math.min(width * .17, shore * .28);
      for (let i = 0; i < 8; i++) {
        const t = age - i * duration / 8;
        if (t < 0) break;
        const px = x + t * wind + r * .29 * Math.sin(i * 57);
        puff(i, px, shore - t * r * .28, r * (.26 + t * .54), .52 * clamp(1 - t / 3.2), .57);
      }
    }
    for (const { at, kind, life } of program.fountains) {
      const age = time - at;
      if (kind === 'water') continue;
      if (kind === 'waterfall') {
        // 金雨飘至岸边后才出现薄烟，收场前消散。
        for (const point of [.16, .5, .84]) bank(age - 5.6, point, life - 8.8);
        continue;
      }
      if (age < 0 || age > 6) continue;
      const origins = kind === 'fan' ? [.234, .766] : kind === 'harbor' ? [.16, .5, .84] : kind === 'plumes' ? [.405, .595] : [.5];
      for (const base of origins) bank(age, base, kind === 'fan' ? 1.1 : 2.45);
    }
  }

  function draw(target, time, program, lights, opacity, detail, flash) {
    if (flash || time + .001 >= nextDensity) {
      density(time, program, lights);
      const fps = detail.level === 2 ? 20 : detail.level ? 24 : detail.mobile ? 30 : 60;
      const step = 1 / fps;
      nextDensity = (flash || time - nextDensity >= step ? time : nextDensity) + step;
    }
    // 未受光的烟会遮暗身后的火星，迎光面由周围仍在燃烧的星群染色。
    target.save();
    target.globalCompositeOperation = 'source-over';
    target.globalAlpha = .31 * opacity;
    target.drawImage(layer, 0, 0, width, shore);
    tint.globalAlpha = 1;
    tint.globalCompositeOperation = 'copy';
    tint.drawImage(layer, 0, 0, width, shore);
    tint.globalCompositeOperation = 'source-atop';
    for (const { x, y, r, color, strength } of lights) {
      const span = r * 1.24;
      tint.globalAlpha = 1 - Math.exp(-strength * 1.38);
      tint.drawImage(sprite(color, true), x - span, y - span, 2 * span, 2 * span);
    }
    target.globalCompositeOperation = 'lighter';
    target.globalAlpha = .62 * opacity;
    target.drawImage(lit, 0, 0, width, shore);
    target.restore();
  }

  // 干冰脉冲持续约半秒。先从窄喷口冲出，失速后卷成团，下沉到水面再铺开。
  function mist(target, event, age, wind, line, level = 0) {
    if (!event.pulses.some(pulse => age >= pulse.at && age - pulse.at <= 3.05)) return;
    // 复用已经合入天空的着色缓冲区，不改动下一帧还要用的烟团密度。
    const ctx = tint;
    const step = level ? 2 : 1;
    const h = shore * .46;
    const base = h * .84;
    const radius = Math.min(width * .069, h * .24);
    const fade = clamp((event.life - age) * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, h + 2);
    for (const pulse of event.pulses) {
      const lag = age - pulse.at;
      if (lag < 0 || lag > 3.05) continue;
      const x = width * pulse.x;
      for (let j = 0; j <= 18; j += step) {
        const t = lag - j * .028;
        if (t <= 0 || t >= 2.54) continue;
        const phase = event.phase + x * .1 + j * 2.37;
        const u = t / .37;
        const lift = h * .54 * pulse.power * (1 - j * .017) * u * Math.exp(1 - u);
        const spread = clamp(t * 1.45);
        const drift = wind * t * .83 + radius * Math.sin(phase + t * 2.8) * spread * (.49 + .57 * t);
        const cx = x + pulse.tilt * lift + drift;
        const cy = base - lift + spread * h * .035 * Math.cos(phase + t * 5);
        const r = radius * (.16 + .78 * spread + .43 * t);
        const ry = h * (.093 + .092 * spread) / (1 + t * t * 1.58);
        const alpha = (level ? .89 : .61) * clamp(t * 28) * (1 - t / 2.54) ** 1.28;
        puff(j, cx, cy, r, alpha, ry / r, ctx);
        if (j % 3 === 0 && t > .42) {
          const roll = clamp((t - .42) * 1.47);
          const reach = radius * roll * (1.3 + t);
          puff(j + 1, x + wind * t + Math.sin(phase) * reach, base - h * .024,
            r * 1.32, alpha * roll * 1.48, h * .082 / r, ctx);
        }
      }
    }
    // 白雾上缘保持冷白，水面灯光只染亮下半截。
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#def4ff';
    ctx.globalAlpha = .93;
    ctx.fillRect(0, 0, width, h);
    for (const { x, color } of event.outlets) {
      ctx.globalAlpha = .69;
      ctx.drawImage(sprite(color, true), width * x - radius * 2.5, base - h * .58, radius * 5, h * 1.16);
    }
    target.save();
    target.globalCompositeOperation = 'source-over';
    target.globalAlpha = .86 * fade;
    target.drawImage(lit, 0, 0, lit.width, lit.height * h / shore, 0, line - base, width, h);

    // 喷口处短而亮的雾芯随阀门开启向上延展。
    target.globalCompositeOperation = 'lighter';
    for (const { x, at, tilt, power } of event.pulses) {
      const t = age - at;
      if (t <= 0 || t >= .64) continue;
      const length = h * .21 * power * clamp(t * 10);
      target.globalAlpha = .81 * clamp(t * 25) * clamp((.64 - t) * 6);
      target.save();
      target.translate(x * width, line);
      target.rotate(Math.atan(tilt));
      target.drawImage(sprite('#b9eeff', true), -radius * .23, -length, radius * .46, length * 1.15);
      target.restore();
    }
    target.restore();
  }

  return { draw, resize, mist };
}
