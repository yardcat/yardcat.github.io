import { travel } from './new-year-flight.js?v=1.0.0';

const TAU = Math.PI * 2;
const clamp = t => Math.max(0, Math.min(1, t));
const rand = (a, b) => a + (b - a) * Math.random();

// 随机参数附在本场的事件上。横竖屏切换只重新投影，火星不会跳回起点。
function seedHeads() {
  return Array.from({ length: 116 }, (_, i) => {
    const angle = i * 2.39996 + rand(-.042, .042);
    const z = 1 - (i + Math.random()) / 58;
    const length = Math.sqrt(1 - z * z) * rand(.88, 1.03);
    return {
      x: length * Math.cos(angle), y: length * Math.sin(angle),
      phase: rand(0, TAU), scale: (1 - z * .23) * rand(.73, 1.13),
      release: rand(1.14, 3.1), lift: rand(-.11, .36), speed: rand(.59, 1.64),
      life: rand(4.45, 6.72), delay: rand(0, .14),
    };
  });
}

function makeStreams() {
  return Array.from({ length: 112 }, (_, i) => ({
    u: (i + rand(.08, .92)) / 56 - 1,
    phase: rand(0, TAU), flight: rand(2.21, 3.35), interval: rand(.15, .27),
    reach: rand(.76, 1.03), weight: rand(.67, 1.24),
  }));
}

export function createSpecials({ width, height, shore, scale, wind, light, glint }) {
  // 蒲公英先展开球状绒冠，细小的伞毛从花心逐束脱离，各自随风飘远。
  function dandelion(shell, age, emit) {
    const { x, y, radius } = shell.position;
    const { colors } = shell;
    shell.sparks ??= seedHeads();
    const core = clamp(age * 4) * clamp((3.12 - age) * .78);
    const centerX = x + wind * (age - travel(age, 1.8)) * .58;
    const centerY = y + height * .012 * (age - travel(age, 2.5));
    light(centerX, centerY, radius * .34, '#ffb943', core * .56, true);
    glint(centerX, centerY, radius * .089, '#ffdb78', core);
    let sum = 0, sumX = 0, sumY = 0;
    for (const seed of shell.sparks) {
      const t = age - seed.delay;
      if (t < 0 || t >= seed.life) continue;
      const reach = radius * (1 - Math.exp(-t * 3.1));
      const detached = Math.max(0, t - seed.release);
      const flutter = Math.sin(seed.phase + detached * 2.67);
      const drift = detached - travel(detached, 1.65);
      const dx = wind * drift * seed.speed + radius * .029 * detached * flutter;
      const dy = radius * (drift * seed.lift + .034 * detached * detached + .026 * detached * Math.cos(seed.phase + detached * 2));
      const px = centerX + reach * seed.x + dx;
      const py = centerY + reach * seed.y + dy;
      const size = scale * seed.scale;
      const glow = clamp(t * 5) * clamp((seed.life - t) * 1.05) * (.8 + .2 * Math.sin(t * 9 + seed.phase));
      const stem = glow * clamp((seed.release - t + .17) * 2.6);
      if (stem > 0) {
        for (let j = 1; j <= 7; j++) {
          const p = (j + .38 * Math.sin(seed.phase * 4 + j)) / 8;
          light(centerX + seed.x * reach * p, centerY + seed.y * reach * p,
            size * (1.18 + p), j < 3 ? '#ffcf64' : colors[1], stem * (.28 + .37 * p));
        }
      }
      const turn = Math.atan2(seed.y, seed.x) + flutter * clamp(detached) * .85;
      const tuft = Math.min(radius * .072, 8 * size) * clamp(t * 2.6);
      light(px, py, size * 2.9, '#fff3cf', glow);
      for (let j = -2; j <= 2; j++) {
        const a = turn + j * .53;
        light(px + tuft * Math.cos(a), py + tuft * Math.sin(a), size * 1.97,
          j ? colors[2] : '#fff9df', .84 * glow);
      }
      if (detached > 0) {
        light(px - 1.4 * tuft * Math.cos(turn), py - 1.4 * tuft * Math.sin(turn),
          size * 2.17, '#ffb653', glow * clamp(detached * 3));
      }
      sum += glow;
      sumX += px * glow;
      sumY += py * glow;
    }
    if (sum > 0) emit(sumX / sum, sumY / sum, radius * 1.48, colors[1], sum / 127);
  }

  // 横跨夜空的弧形火瀑。帘顶分段点亮，每条流束都有独立的落差、疏密与余辉。
  function waterfall(event, age, emit) {
    const { arc, crest, inward, colors, sweep } = event;
    event.streams ??= makeStreams();
    const burn = event.life - sweep - 3.36;
    for (const stream of event.streams) {
      const { u, phase, flight, interval, weight } = stream;
      const t = age - sweep * (inward ? 1 - Math.abs(u) : Math.abs(u));
      if (t < 0 || t > burn + flight) continue;
      const x = width * (.5 + .432 * u);
      const y = height * (crest + arc * u * u + .004 * Math.cos(phase));
      const drop = (shore - y) * stream.reach;
      const ignition = clamp((burn - t) * 2.6);
      light(x, y, scale * 6.2, colors[1], .49 * ignition);
      glint(x, y, scale * 6.6, colors[2], clamp(1 - t * 2.3));
      const first = Math.max(0, Math.floor((t - flight) / interval));
      for (let j = first; j * interval < Math.min(t, burn); j++) {
        const seed = phase + j * 11.42;
        const born = (j + .49 + .43 * Math.cos(seed)) * interval;
        const lag = t - born;
        if (born > burn || lag < 0 || lag > flight) continue;
        const p = lag / flight;
        const windage = wind * (lag - travel(lag, 1.44));
        const px = x + windage + drop * p * (.018 * Math.sin(seed) + .015 * u);
        const py = y + drop * p * (.18 + .82 * p);
        const shimmer = .67 + .33 * Math.sin(seed * 5.12 + lag * 13);
        const alpha = clamp((1 - p) * 5) * shimmer;
        const size = scale * weight;
        const trail = Math.min(12 * scale, drop * (.006 + .034 * p));
        const color = colors[j % 3];
        light(px, py - trail * .63, size * 1.35, color, alpha * .52, false, trail);
        light(px, py, size * (2.42 + shimmer), color, alpha);
        if (j % 3 === 0) {
          light(px + Math.sin(seed) * trail * .52, py - trail * 1.64, size * 1.85, colors[2], alpha * .79);
          if (shimmer > .986) glint(px, py, size * 4, colors[2], alpha);
        }
      }
    }
    for (let i = -2; i <= 2; i++) {
      const u = i / 2.5;
      const t = age - sweep * (inward ? 1 - Math.abs(u) : Math.abs(u));
      const fade = clamp(t * 2) * clamp((burn + 2.8 - t) * .53);
      const y = height * (crest + arc * u * u);
      const drift = clamp((t - burn) / 3);
      emit(width * (.5 + .43 * u) + wind * drift, y + (shore - y) * (.18 * clamp(t / 2) + .53 * drift),
        Math.min(width * .235, height * .32), colors[1], .48 * fade);
    }
  }

  // 岸上焰柱由白热焰心、绕流的橙红外焰和被热气卷起的碎金组成。
  function flame(event, age, emit) {
    const { base, rise, phase, power } = event;
    const x = width * base;
    const fire = clamp(age * 5) * clamp((1.86 - age) * 1.29);
    const reach = height * rise * power;
    const span = Math.min(width * .047, reach * .18);
    if (fire > 0) {
      const flare = .92 + .06 * Math.sin(age * 18 + phase) + .04 * Math.sin(phase * 11 + 31 * age);
      const h = reach * fire * flare;
      light(x, shore - h * .29, span * 2.3, '#ff3710', fire * .42, true, h * .83);
      for (let strand = -2; strand <= 2; strand++) {
        const offset = phase + strand * 2.67;
        const length = h * (1 - .148 * Math.abs(strand) + .08 * Math.sin(offset + age * 14));
        for (let j = 0; j < 25; j++) {
          const p = j / 25;
          const curl = Math.sin(p * 7 - age * 9 + offset) + .41 * Math.sin(17 * p - age * 14);
          const px = x + wind * p * .41 + span * (strand * (.21 + p * .37) + curl * p * .58);
          const py = shore - length * p;
          const r = span * (.75 - .64 * p) * (.94 + .17 * Math.sin(offset + p * 11 - age * 7));
          const color = p > .68 ? '#ff2309' : strand || p > .43 ? '#ff650c' : '#ffde7a';
          light(px, py, r, color, fire * (.42 - .17 * p), true, r * 1.4 + h * .049);
          if (!strand) light(px, py, r * .55, '#fff0b2', fire * .81 * (1 - p), true, r * 1.53);
        }
      }
      emit(x, shore - h * .44, reach * .84, '#ff6616', .86 * fire);
    }
    for (let i = 0; i < 112; i++) {
      const a = i * 2.39996 + phase;
      const t = age - i / 95;
      if (t < 0 || t > 1.43) continue;
      const p = t / 1.43;
      const px = x + wind * t + span * (Math.sin(a * 7) * 2.9 + Math.sin(a + t * 6) * .43) * p;
      const py = shore - reach * ((1.06 + .49 * Math.sin(a * 11)) * (1 - Math.exp(-3.4 * t)) - .32 * p * p);
      const flicker = .73 + .27 * Math.cos(a + age * 18);
      light(px, py, scale * (1.65 + flicker * 1.43), p > .69 ? '#ff610c' : '#ffda67', flicker * clamp((1 - p) * 2));
    }
  }

  return { dandelion, waterfall, flame };
}
