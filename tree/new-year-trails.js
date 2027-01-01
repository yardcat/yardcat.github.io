const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = value => Math.min(1, Math.max(0, value));
const HONEY = ['#ff922d', '#ffc35d', '#ffdf94', '#fff2c2'];

// 计时从空中炸开算起，和升空、倒影、余火共用同一条时间轴。
export const TRAIL_LIFE = {
  brocade: 7.4, chrysanthemum: 3.3, palm: 4.4, crossette: 2.8, crackle: 3.1,
  jellyfish: 4.05, fish: 3.58,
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
  for (const jet of jets) {
    jet.phase = rand(0, TAU);
    jet.delay += rand(0, .075);
    jet.flight *= rand(.93, 1.07);
    jet.rise *= rand(.94, 1.05);
    // 一部分扇花在顶点附近二次绽放，余下的火星继续落回水面。
    if (Math.random() < (kind === 'plumes' ? .07 : .16)) {
      jet.split = rand(.39, .61);
      jet.buds = Array.from({ length: 22 }, () => {
        const angle = rand(0, TAU);
        const speed = rand(.025, .104);
        return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, life: rand(.38, .92) };
      });
    }
  }
  return jets;
}

export function createTrails({ ctx, width, shore, scale, light, glint }) {
  // 每颗母星一路抛出独立的余烬。以出生时刻固定散射方向，低帧率下火星也不会跳位置。
  function ember(x, y, lag, phase, size, color, opacity, drop) {
    const jitter = Math.sin(phase * 73.19);
    const heat = 1 - lag;
    const flicker = .57 + .43 * Math.sin(phase * 17 + 12 * lag);
    const drift = size * lag * (3.5 + 5.5 * lag);
    light(x + jitter * drift, y + drop * lag * lag + Math.cos(phase * 19) * drift * .65,
      size * (.85 + 1.65 * heat + .75 * flicker), color, opacity * heat * (.18 + .86 * flicker));
  }

  function rays(shell, age, x, y, radius) {
    const willow = shell.shape === 'brocade';
    const palm = shell.shape === 'palm';
    shell.sparks ??= makeRays(shell.shape, shell.colors);
    const terminalSpeed = willow ? (shore - y + radius * .94) / 5.9
      : palm ? (shore - y + radius * .78) / 2.95 : radius * .165;
    for (const ray of shell.sparks) {
      const t = age - ray.delay;
      if (t <= 0 || t >= ray.life) continue;
      const gravity = terminalSpeed * ray.fall;
      const opacity = clamp((ray.life - t) / (willow ? 1.32 : .72));
      const pulse = .76 + .24 * Math.sin(t * 12 + ray.phase);
      const size = scale * ray.size;
      const trail = (willow ? 1.24 + t * .104 : palm ? .88 : .54) * (.89 + .15 * Math.cos(ray.phase));
      const interval = willow ? .065 : palm ? .048 : .04;
      const wind = .03 + Math.sin(ray.phase) * .014;
      // 火头受空气阻力减速，逐渐转为下落。尾部脱离后还会横向散开并加速下沉。
      const first = Math.max(0, Math.floor((t - trail) / interval));
      for (let i = first; ; i++) {
        const born = (i + .15 + .14 * ray.phase + .12 * Math.sin(i * 13 + ray.phase)) * interval;
        const head = born >= t;
        const s = head ? t : born;
        const reach = 1 - Math.exp(-s * ray.drag);
        const fall = s - reach / ray.drag;
        const px = x + radius * (ray.vx * reach + fall * wind);
        const py = y + radius * ray.vy * reach + gravity * fall;
        if (head) {
          light(px, py, size * (willow ? 4.1 : 3.64), ray.color, opacity * pulse);
          if (pulse > .983) glint(px, py, size * 4.3, shell.colors[2], opacity * .82);
          break;
        }
        const lag = (t - s) / trail;
        if (lag >= 1 || py > shore) continue;
        ember(px, py, lag, ray.phase + i * 2.87, size, willow && i % 4 === 0 ? HONEY[3] : ray.color,
          opacity, radius * (willow ? .14 : .05));
      }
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
        for (let i = 1; i < 14; i++) {
          const past = age - i * .026;
          if (past <= 0) break;
          const tail = 1 - (1 - past / star.split) ** 2;
          ember(x + star.x * radius * tail, y + (star.y * tail + past * past * .044) * radius,
            i / 14, star.split * 33 + i, scale * 1.16, star.color, 1, scale * 5);
        }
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
          for (let i = 1; i < 10; i++) {
            const past = t - i * .035;
            if (past <= 0) break;
            const tail = radius * (1 - Math.exp(-past * 2.7));
            ember(cx + tail * part.x, cy + tail * part.y, i / 10, part.phase + i,
              scale, star.color, fade, scale * 4);
          }
          light(px, py, scale * 3.6, shell.colors[2], fade);
        } else {
          const blink = .5 + .5 * Math.sin(t * 19 + part.phase);
          light(px, py, scale * (1.3 + blink * 1.8), star.color, fade * (.2 + blink * .8));
          if (blink > .978) glint(px, py, scale * 3.6, shell.colors[2], fade);
        }
      }
    }
  }

  function jellyfish(shell, age, x, y, radius) {
    const { colors } = shell;
    const spread = 1 - Math.exp(-age * 2.45);
    const span = radius * spread;
    const cy = y + radius * (.049 * age * age - .05 * spread);
    const fade = clamp((4 - age) * .92);
    // 伞盖上缘和倾斜的下缘分别点燃，伞下的长须受同一阵风影响。
    for (let i = 0; i < 104; i++) {
      const a = TAU * i / 104;
      const px = x + span * Math.cos(a);
      const py = cy - span * Math.sin(a) * (i < 52 ? .72 : .15);
      const twinkle = .77 + .23 * Math.sin(i * 5 + age * 10);
      light(px, py, scale * 3.44, colors[i < 52 ? 1 : 2], fade * twinkle);
      if (i < 52) light(px, cy - (cy - py) * .78, scale * 2.38, colors[0], fade * twinkle);
      if (i % 8 === 0) glint(px, py, scale * 5, colors[2], fade * twinkle);
    }
    for (let i = -8; i <= 8; i++) {
      const u = i / 9;
      const t = clamp((age - .2 - .27 * Math.abs(u)) / 1.72);
      if (!t) continue;
      const drop = radius * t * (1.05 - u * u * .56 + .16 * Math.sin(i * 5));
      for (let j = 0; j <= 24; j++) {
        const p = (j + .31 * Math.sin(j * 31 + i)) / 24;
        const wave = Math.sin(p * 7 - age * 3 + i * .4);
        const px = x + span * (u * (1 - p * .32) + p * .115 * wave);
        const py = cy + span * .14 * Math.sqrt(1 - u * u) + drop * p;
        const shimmer = .59 + .41 * Math.sin(i * 11 + j * 5 + age * 14);
        light(px, py, scale * (j === 24 ? 4.3 : 1.4 + shimmer * 1.5), colors[j % 3], fade * shimmer);
      }
    }
  }

  function fish(shell, age, x, y, radius) {
    // 游星先随母弹放射，延时点火后沿不同的弯道飞散。
    shell.sparks ??= Array.from({ length: 44 }, (_, i) => {
      const a = i * TAU / 44;
      return {
        dx: Math.cos(a), dy: Math.sin(a), turn: rand(.13, .36), phase: rand(0, TAU),
        speed: rand(3, 5), delay: rand(.23, .58), life: rand(2.15, 3.54), color: shell.colors[i % 3],
      };
    });
    for (const spark of shell.sparks) {
      if (age > spark.life) continue;
      const fade = clamp((spark.life - age) * 1.6);
      for (let i = 0; i <= 14; i++) {
        const t = Math.max(0, age - (14 - i) * .038);
        if (!t) continue;
        const jet = Math.max(0, t - spark.delay);
        const reach = .48 * (1 - Math.exp(-t * 4)) + .49 * (1 - Math.exp(-jet));
        const bend = spark.turn * Math.sin(jet * spark.speed + spark.phase) * clamp(jet);
        const px = x + radius * (spark.dx * reach - spark.dy * bend);
        const py = y + radius * (spark.dy * reach + spark.dx * bend + t * t * .06);
        if (i === 14) light(px, py, scale * 4.7, spark.color, fade);
        else ember(px, py, 1 - i / 14, spark.phase + i, scale, spark.color, fade, scale * 7);
      }
    }
  }

  function burst(shell, age, x, y, radius) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, shore);
    ctx.clip();
    if (shell.shape === 'crackle' || shell.shape === 'crossette') clusters(shell, age, x, y, radius);
    else if (shell.shape === 'jellyfish') jellyfish(shell, age, x, y, radius);
    else if (shell.shape === 'fish') fish(shell, age, x, y, radius);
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
      const tail = dome ? .39 : feather ? .31 : .35;
      if (t <= 0 || t >= end + tail) continue;
      const x = width * jet.base;
      const dx = width * jet.range;
      const rise = shore * jet.rise;
      if (t <= end) {
        const headX = x + dx * t;
        const headY = shore - 4 * rise * t * (1 - t);
        const flicker = .81 + .19 * Math.sin(jet.phase + age * 21);
        light(headX, headY, scale * (dome ? 3.8 : 4.4), jet.tip, flicker);
        if (flicker > .988) glint(headX, headY, scale * 5, jet.color, .77);
      }
      // 每段只保留仍在燃烧的碎屑，羽束尾部逐渐变细、发散。
      const start = Math.max(0, Math.floor((t - tail) * 62));
      const stop = Math.min(t, end);
      for (let j = start; j < stop * 62; j++) {
        const phase = jet.phase + j * 3.43;
        const p = (j + .5 + .48 * Math.sin(phase)) / 62;
        if (p > stop || p <= t - tail) continue;
        const lag = (t - p) / tail;
        const px = x + dx * p;
        const py = shore - 4 * rise * p * (1 - p);
        ember(px, py, lag, phase, scale, j % 4 ? jet.color : jet.tip, .97, rise * .115);
      }
      if (!jet.buds) continue;
      const dt = (t - jet.split) * jet.flight;
      if (dt < 0 || dt > .92) continue;
      const cx = x + dx * (jet.split + dt * .074);
      const cy = shore - 4 * rise * jet.split * (1 - jet.split) + shore * .136 * dt * dt;
      const reach = Math.min(shore, width * .68) * (1 - Math.exp(-dt * 5.2));
      light(cx, cy, scale * 26, jet.tip, .7 * Math.exp(-dt * 10), true);
      for (const bud of jet.buds) {
        if (dt >= bud.life) continue;
        const heat = 1 - dt / bud.life;
        light(cx + reach * bud.x, cy + reach * bud.y, scale * (1.48 + 1.87 * heat),
          heat > .68 ? jet.tip : jet.color, heat);
      }
    }
  }

  return { burst, fountain, ember };
}
