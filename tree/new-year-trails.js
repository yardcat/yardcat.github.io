const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = value => Math.min(1, Math.max(0, value));
const HONEY = ['#ff922d', '#ffc35d', '#ffdf94', '#fff2c2'];

// 计时从空中炸开算起，和升空、倒影、余火共用同一条时间轴。
export const TRAIL_LIFE = {
  brocade: 7.4, chrysanthemum: 3.3, palm: 4.4, crossette: 2.8, crackle: 3.1,
};

function makeRays(shape, colors) {
  const willow = shape === 'brocade';
  const palm = shape === 'palm';
  const count = willow ? 152 : palm ? 70 : 126;
  return Array.from({ length: count }, (_, i) => {
    const a = (i + rand(-.29, .29)) * TAU / count;
    const core = !palm && i % 3 === 0;
    const extent = core ? rand(.29, .59) : rand(.89, 1.04);
    let vx = Math.cos(a) * extent;
    let vy = Math.sin(a) * extent;
    let color = core ? HONEY[i % 4] : colors[i % 2];
    if (willow) {
      // 锦冠上半部浓密，下半部是较短的金须，最外一圈烧得最久。
      vy *= vy > 0 ? .68 : 1.08;
      color = HONEY[i % 4];
    } else if (palm) {
      vx = rand(-1.12, 1.12);
      vy = -rand(.65, 1.65) * (1 - .38 * vx * vx);
      color = colors[i % 3];
    }
    return {
      vx, vy, color,
      phase: rand(0, TAU),
      size: rand(.66, 1.24),
      delay: core && !willow ? rand(.18, .32) : rand(0, .085),
      drag: (willow ? 1.34 : palm ? 1.08 : 2.48) * rand(.86, 1.14),
      fall: rand(.87, 1.12),
      life: TRAIL_LIFE[shape] * (core ? rand(.48, .72) : rand(.85, 1)),
    };
  });
}

// 先生成每颗母星的分裂时刻、方向与子星。变换画幅时只重新投影，不重抽轨迹。
function makeClusters(cross, colors) {
  const count = cross ? 16 : 13;
  return Array.from({ length: count }, (_, i) => {
    const theta = TAU * (i + rand(-.24, .24)) / count;
    const reach = i % 2 ? .72 : rand(.4, .62);
    return {
      x: Math.sin(theta) * reach,
      y: Math.cos(theta) * reach,
      split: cross ? rand(.54, .8) : rand(.48, 1.38),
      color: colors[i % 2],
      fragments: Array.from({ length: cross ? 4 : 24 }, (_, j) => {
        const a = cross ? theta + Math.PI * (.25 + j * .5) : rand(0, TAU);
        const span = cross ? .3 : rand(.035, .205);
        return { x: Math.sin(a) * span, y: Math.cos(a) * span, phase: rand(0, TAU) };
      }),
    };
  });
}

// 起点、射程和最高点都用相对坐标，竖屏可以保留完整的左右两翼。
function makeJets(kind, colors) {
  const jets = [];
  if (kind === 'dome') {
    // 高低三层错时发射，仰角越陡，顶点越高，越晚落回水面。
    for (let band = 0; band < 3; band++) {
      for (let i = -24; i <= 24; i++) {
        const angle = (i + rand(-.38, .38)) * .061;
        const lift = Math.cos(angle);
        jets.push({
          base: .5, range: (.48 - .077 * band) * Math.sin(2 * angle),
          rise: (.76 - .14 * band) * (.08 + .92 * lift * lift) * rand(.93, 1.04),
          delay: .44 * band + Math.abs(angle) * .17, flight: 1.12 + 1.65 * lift - .2 * band,
          color: HONEY[Math.abs(i + band) % 4], tip: band ? colors[2] : colors[Math.abs(i) % 2],
        });
      }
    }
  } else if (kind === 'plumes') {
    // 一束银羽有共同的羽轴，细丝从脊线两侧依次散开。
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        for (let j = -3; j <= 3; j++) {
          jets.push({
            base: .5 + side * .095, range: side * (.08 + i * .068 + j * .006),
            rise: (.57 - i * .047) * (1 - .022 * j * j),
            delay: .16 * i + .038 * Math.abs(j), flight: 2.05 + .033 * j,
            color: colors[j ? 1 : 2], tip: colors[2],
          });
        }
      }
    }
  } else {
    for (const base of [.16, .5, .84]) {
      const center = base === .5;
      const n = center ? 12 : 6;
      for (let i = -n; i <= n; i++) {
        for (let j = 0; j < 2; j++) {
          const u = (i + rand(-.1, .1)) / n;
          jets.push({
            base, range: (center ? .435 : .18) * u,
            rise: (center ? .38 : .195) * (1 - .58 * u * u) * (1 - j * .21),
            delay: (center ? 0 : .38) + Math.abs(u) * .26 + j * .13, flight: center ? 2.1 : 1.45,
            color: colors[j], tip: colors[2],
          });
        }
      }
    }
  }
  return jets;
}

export function createTrails({ ctx, width, shore, scale, light, glint }) {
  // 同一条弧线先铺一层细光晕，再画清晰的亮芯。
  function stroke(color, weight, opacity) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * 3.4;
    ctx.globalAlpha = opacity * .13;
    ctx.stroke();
    ctx.lineWidth = weight;
    ctx.globalAlpha = opacity;
    ctx.stroke();
  }

  function rays(shell, age, x, y, radius) {
    const willow = shell.shape === 'brocade';
    const palm = shell.shape === 'palm';
    shell.sparks ??= makeRays(shell.shape, shell.colors);
    const terminalSpeed = willow ? (shore - y + radius * .94) / 5.9
      : palm ? (shore - y + radius * .78) / 2.95 : radius * .165;
    const trail = willow ? 1.28 + age * .15 : palm ? 1.5 : .96;
    const steps = willow ? 14 : 9;
    for (const ray of shell.sparks) {
      const t = age - ray.delay;
      if (t <= 0 || t >= ray.life) continue;
      const start = Math.max(0, t - trail);
      const gravity = terminalSpeed * ray.fall;
      const opacity = clamp((ray.life - t) / (willow ? 1.32 : .72));
      const pulse = .76 + .24 * Math.sin(t * 12 + ray.phase);
      const size = scale * ray.size;
      let px, py;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const s = start + (t - start) * i / steps;
        // 线性空气阻力的解析轨迹。横向速度逐渐耗尽，竖向速度趋近匀速下落。
        const reach = 1 - Math.exp(-s * ray.drag);
        const fall = s - reach / ray.drag;
        px = x + radius * (ray.vx * reach + fall * (.03 + Math.sin(ray.phase) * .014));
        py = y + radius * ray.vy * reach + gravity * fall;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        if (willow && i % 2 && py < shore) {
          const spark = .5 + .5 * Math.sin(15 * age + ray.phase * i);
          const drift = size * (t - s) * 1.8;
          light(px + drift * Math.cos(i + ray.phase), py + drift * 2, size * (1.1 + 1.4 * spark),
            HONEY[3], opacity * (.24 + .7 * spark) * i / steps);
        }
      }
      // 头部触水后仍让尾巴烧尽，岸线以下由统一的裁切区域遮住。
      const afterglow = opacity * clamp(1 + (shore - py) / (gravity * trail));
      if (afterglow < .01) continue;
      stroke(ray.color, size * (palm ? .82 : .98), afterglow * pulse * (willow ? .56 : .8));
      if (py > shore) continue;
      light(px, py, size * (willow ? 3.3 : 2.5), ray.color, opacity * pulse);
      if (pulse > .983) glint(px, py, size * 4.3, shell.colors[2], opacity * .82);
    }
  }

  function clusters(shell, age, x, y, radius) {
    const cross = shell.shape === 'crossette';
    shell.sparks ??= makeClusters(cross, shell.colors);
    for (const star of shell.sparks) {
      const t = age - star.split;
      if (t > 1.68) continue;
      const reach = 1 - (1 - clamp(age / star.split)) ** 2;
      const cx = x + star.x * radius * reach;
      const cy = y + (star.y * reach + age * age * .044) * radius;
      if (t < 0) {
        const tail = 1 - (1 - clamp((age - .32) / star.split)) ** 2;
        ctx.beginPath();
        ctx.moveTo(x + star.x * radius * tail, y + star.y * radius * tail);
        ctx.lineTo(cx, cy);
        stroke(star.color, scale * 1.32, .68);
        light(cx, cy, scale * 5, star.color, 1);
        continue;
      }
      const fade = clamp((1.68 - t) * 1.24);
      const travel = radius * (1 - Math.exp(-t * 2.7));
      light(cx, cy, radius * .27, star.color, .6 * Math.exp(-t * 3.8), true);
      for (const part of star.fragments) {
        const px = cx + travel * part.x;
        const py = cy + travel * part.y;
        if (cross) {
          const tail = radius * (1 - Math.exp(-Math.max(0, t - .42) * 2.7));
          ctx.beginPath();
          ctx.moveTo(cx + tail * part.x, cy + tail * part.y);
          ctx.lineTo(px, py);
          stroke(star.color, scale, fade * .82);
          light(px, py, scale * 3.6, shell.colors[2], fade);
        } else {
          const blink = .5 + .5 * Math.sin(t * 19 + part.phase);
          light(px, py, scale * (1.3 + blink * 1.8), star.color, fade * (.2 + blink * .8));
          if (blink > .978) glint(px, py, scale * 3.6, shell.colors[2], fade);
        }
      }
    }
  }

  function burst(shell, age, x, y, radius) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, shore);
    ctx.clip();
    if (shell.shape === 'crackle' || shell.shape === 'crossette') clusters(shell, age, x, y, radius);
    else rays(shell, age, x, y, radius);
    ctx.restore();
  }

  function fountain(event, age, reflect) {
    const { kind, colors } = event;
    const dome = kind === 'dome';
    const feather = kind === 'plumes';
    const power = clamp(age * 6) * clamp((3.7 - age) * .65);
    const launchers = dome ? [.5] : feather ? [.405, .595] : [.16, .5, .84];
    for (const base of launchers) {
      const cx = width * base;
      const span = Math.min(width * .19, shore * .24);
      reflect(cx, colors[1], power * (dome ? 1.65 : .83));
      light(cx, shore, span, colors[0], .52 * power, true, span * .44);
      light(cx, shore, span * .53, colors[2], power * .86, true, scale * 6);
    }
    event.jets ??= makeJets(kind, colors);
    for (const jet of event.jets) {
      const t = (age - jet.delay) / jet.flight;
      const end = dome ? 1 : feather ? .62 : .81;
      const tail = dome ? .75 : feather ? .44 : .59;
      if (t <= 0 || t >= end + tail) continue;
      const start = Math.max(0, t - tail);
      const stop = Math.min(t, end);
      const x = width * jet.base;
      const dx = width * jet.range;
      const rise = shore * jet.rise;
      const headX = x + dx * stop;
      const headY = shore - 4 * rise * stop * (1 - stop);
      const startY = shore - 4 * rise * start * (1 - start);
      const fade = clamp(1 - (t - end) / tail);
      // 二次曲线恰好截取抛物线的一段，帧率下降时弧线仍然连续。
      ctx.beginPath();
      ctx.moveTo(x + dx * start, startY);
      ctx.quadraticCurveTo(x + dx * (start + stop) / 2,
        startY - 2 * rise * (1 - 2 * start) * (stop - start), headX, headY);
      stroke(jet.color, scale * (dome ? .72 : feather ? .64 : 1.2), fade * (feather ? .42 : .76));
      if (t <= end) light(headX, headY, scale * (dome ? 3.2 : 4), jet.tip, fade);
      for (let j = 1; j < 7; j++) {
        const p = t - j * (feather ? .047 : .03);
        if (p <= 0 || p > end) continue;
        const drift = Math.sin(dx + j * 7) * scale * j * .43;
        light(x + dx * p + drift, shore - 4 * rise * p * (1 - p) + scale * j * j * .14,
          scale * (2.3 - .14 * j), jet.tip, fade * (1 - j / 7) * .82);
      }
    }
  }

  return { burst, fountain };
}
