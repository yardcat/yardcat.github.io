import { GRAVITY, travel } from './new-year-flight.js?v=1.0.0';
import { createSpecials } from './new-year-specials.js?v=1.3.0';

const TAU = 2 * Math.PI;
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = value => Math.min(1, Math.max(0, value));
const GOLD = ['#ff9336', '#ffbf54', '#ffdc83', '#fff0bc'];

// 各型星体的最长燃烧时间，连同尾火预留在同一条演出时间轴上。
export const TRAIL_LIFE = {
  brocade: 11.6, curtain: 7.55, willow: 6.25, palm: 4.4, chrysanthemum: 3.4,
  crossette: 2.95, crackle: 3.05, bouquet: 3.15, spinners: 3.4,
  pistil: 2.7, saturn: 2.5, peony: 2.36, ghost: 3.2, glitter: 3.26, comet: 1.5,
};

const counts = {
  brocade: 186, curtain: 38, willow: 112, palm: 65, chrysanthemum: 155,
  peony: 206, pistil: 242, saturn: 194, ghost: 233, glitter: 213, comet: 58,
  crossette: 19, crackle: 14, bouquet: 10, spinners: 7,
};

function star(vx, vy, vz, drag, life, tail, color, size = 1) {
  return {
    vx, vy, vz, drag, life, tail, color, size: size * rand(.77, 1.26),
    phase: rand(0, TAU), frequency: rand(10, 19), heat: rand(.64, .91),
    born: 0, parent: null,
  };
}

// 只在母星分裂瞬间给碎星附加一次速度。此后两者受相同的重力、风和空气阻力。
function split(stars, parent, shape, colors, i) {
  const cross = shape === 'crossette';
  const wheel = shape === 'spinners';
  const bouquet = shape === 'bouquet';
  const count = wheel ? 41 : cross ? 4 : bouquet ? 33 : 22;
  const phase = rand(0, TAU);
  const spin = Math.random() < .5 ? -1 : 1;
  parent.life = wheel ? 1.62 : bouquet ? .78 + (i % 2) * .21 : rand(.48, cross ? .81 : 1.15);
  parent.explodes = !wheel;
  for (let j = 0; j < count; j++) {
    const born = wheel ? .32 + j * .031 : parent.life;
    const a = phase + (wheel ? spin * born * 11.2 : j * TAU / count);
    const z = cross || wheel ? rand(-.12, .12) : rand(-1, 1);
    const speed = wheel ? .49 : cross ? rand(.43, .61) : bouquet ? rand(.38, .69) : rand(.09, .38);
    const v = speed * Math.sqrt(1 - z * z);
    const color = cross ? colors[2] : j % 4 === 0 ? GOLD[2] : colors[i % 2];
    const child = star(v * Math.cos(a), v * Math.sin(a), speed * z, parent.drag,
      rand(.67, 1.36), cross ? .35 : .135, color, cross ? 1.16 : .88);
    child.born = born;
    child.parent = parent;
    child.strobe = shape === 'crackle';
    stars.push(child);
  }
}

function makeStars({ shape, colors, tilt, life, gold: golden }) {
  const stars = [];
  const count = Math.round(counts[shape] * (golden ? 1.34 : 1));
  const gold = shape === 'brocade';
  const rain = shape === 'curtain';
  const willow = shape === 'willow';
  const palm = shape === 'palm';
  const long = willow || rain || gold || palm;
  const multiple = ['crossette', 'crackle', 'bouquet', 'spinners'].includes(shape);
  const rotation = rand(0, TAU);
  for (let i = 0; i < count; i++) {
    // 在球面上均匀取样，再按景深投影。正对视线的星看起来较慢，边缘自然密集。
    const z = 1 - 2 * (i + Math.random()) / count;
    const angle = rotation + i * 2.399963 + rand(-.12, .12);
    const outer = Math.sqrt(1 - z * z);
    const core = shape === 'pistil' && i % 3 === 0;
    const extent = core ? rand(.34, .48) : multiple ? rand(.51, .8) : rand(.86, 1.06);
    const k = (long ? 1.55 : multiple ? 1.83 : shape === 'comet' ? 3.46 : 2.56) * rand(.87, 1.14);
    let vx = outer * Math.cos(angle) * extent;
    let vy = outer * Math.sin(angle) * extent;
    let vz = z * extent;
    let color = core || gold ? GOLD[i % 4] : colors[i % 6 ? i % 2 : 2];
    if (shape === 'pistil' && !core) color = colors[i % 2];
    if (shape === 'saturn') {
      // 一层斜置的环形药粒和一层球形药粒同时抛出，环形也会在重力下整体下沉。
      if (i % 3 === 0) {
        const a = i * TAU / count;
        const side = Math.cos(a) * rand(.95, 1.03);
        const up = Math.sin(a) * .32;
        vx = side * Math.cos(tilt) - up * Math.sin(tilt);
        vy = side * Math.sin(tilt) + up * Math.cos(tilt);
        vz = Math.sin(a) * .94;
        color = GOLD[2];
      } else {
        vx *= .55;
        vy *= .55;
        vz *= .55;
      }
    } else if (palm || willow || rain) {
      // 高射棕榈由数簇向上的星束组成，垂柳的初速更分散，帘幕的横向射程较短。
      const a = palm ? ((i % 9) - 4) * .33 + rand(-.036, .036) : rand(-1.67, 1.67);
      vx = Math.sin(a) * (palm ? 1 : rand(.48, 1.1));
      vy = -Math.cos(a) * (palm ? rand(1.05, 1.44) : rand(.4, .99));
      vz *= .45;
    } else if (gold) {
      vy *= vy > 0 ? .64 : 1.08;
    }
    const tail = gold ? rand(1.05, 1.85) : long ? rand(.71, 1.1)
      : shape === 'chrysanthemum' ? rand(.38, .64) : multiple ? .35 : rand(.12, .25);
    const duration = (life - tail - .06) * rand(gold ? .83 : long ? .75 : .65, 1);
    const point = star(vx * k, vy * k, vz * k, k, duration, tail, color, palm || multiple ? 1.24 : 1);
    if (gold || rain || willow) {
      // 先完整撑开花冠，再让轻小的金屑受更大阻力。保持两段轨迹衔接处的速度连续。
      point.open = rand(.78, 1.08);
      point.openTravel = travel(point.open, k);
      point.driftDrag = gold ? rand(3.25, 4.26) : rain ? rand(2.42, 3.1) : rand(2.03, 2.65);
      const reach = point.openTravel + (1 - k * point.openTravel) / point.driftDrag;
      point.vx = vx / reach;
      point.vy = vy / reach;
      point.vz = vz / reach;
      point.gold = gold;
    }
    point.strobe = shape === 'glitter';
    point.ghost = shape === 'ghost';
    point.born = core ? rand(.17, .27) : rand(0, .05);
    stars.push(point);
    if (multiple) {
      point.born = 0;
      split(stars, point, shape, colors, i);
    }
  }
  return stars;
}

// 岸边喷射的星体也遵循相同的弹道。给定仰角和初速后，由重力决定顶点和落水时间。
function makeJets(kind, colors) {
  const fan = kind === 'fan';
  const plume = kind === 'plumes';
  const dome = kind === 'dome';
  const bases = dome ? [.5] : plume ? [.405, .595] : fan ? [.234, .766] : [.16, .5, .84];
  const jets = [];
  for (const base of bases) {
    const n = plume ? 7 : fan ? 9 : dome ? 43 : base === .5 ? 25 : 13;
    const layers = plume ? 7 : fan ? 1 : dome ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const a = plume ? (.16 + u * 1.02) * Math.sign(base - .5) : (u * 2 - 1) * (dome ? 1.38 : 1.04);
      for (let j = 0; j < layers; j++) {
        const angle = a + rand(-.022, .022);
        const speed = (fan ? .206 : plume ? .38 : dome ? .486 : base === .5 ? .337 : .253)
          * (plume ? 1 - .006 * (j - 3) ** 2 : 1 - j * .116) * rand(.95, 1.04);
        const drag = (fan ? .73 : .48) * rand(.93, 1.08);
        const delay = plume ? .142 * i + .027 * Math.abs(j - 3)
          : Math.abs(a) * (fan ? .25 : .21) + j * .29 + (kind === 'harbor' && base !== .5 ? .31 : 0);
        const color = dome ? GOLD[(i + j) % 4] : colors[j % 3];
        const jet = star(Math.sin(angle) * speed, -Math.cos(angle) * speed, 0, drag,
          (fan ? 1.27 : plume ? 2.13 : dome ? 3.68 : 2.56) * rand(.79, 1), fan ? .41 : .67, color, 1.17);
        jet.base = base;
        jet.born = delay + rand(0, .065);
        jet.tip = colors[i % 2 ? 2 : 1];
        jets.push(jet);
      }
    }
  }
  return jets;
}

export function createTrails(options) {
  const { width, height, shore, scale, wind, light, glint, detail } = options;
  const specials = createSpecials(options);
  const gravity = height * GRAVITY;
  const focal = Math.max(1, height * 2.9);
  const spot = {};
  const groups = Array.from({ length: 3 }, () => ({}));

  function locate(s, age, x, y, rx, ry) {
    const dt = age - s.born;
    let r, fall;
    if (s.driftDrag && dt > s.open) {
      const rest = dt - s.open;
      const drift = travel(rest, s.driftDrag);
      r = s.openTravel + (1 - s.drag * s.openTravel) * drift;
      fall = (s.open - s.openTravel) / s.drag + s.openTravel * drift + (rest - drift) / s.driftDrag;
    } else {
      r = travel(dt, s.drag);
    }
    const inherited = s.parent ? travel(age, s.drag) : 0;
    const t = s.parent ? age : dt;
    const lost = t - (s.parent ? inherited : r);
    const dx = s.vx * r + (s.parent ? s.parent.vx * inherited : 0);
    const dy = s.vy * r + (s.parent ? s.parent.vy * inherited : 0);
    const dz = s.vz * r + (s.parent ? s.parent.vz * inherited : 0);
    const depth = focal / (focal + dz * ry);
    spot.x = x + (rx * dx + wind * lost) * depth;
    spot.y = y + (ry * dy + gravity * (fall ?? lost / s.drag)) * depth;
    spot.depth = depth;
  }

  // 余烬离开母星的位置不再变化。每颗星只缓存一段尾迹，换画幅后随渲染器重建。
  const origins = new WeakMap();
  function embers(s, age, x, y, rx, ry, color, strength, size) {
    const step = s.tail > 1 ? .079 : s.tail > .55 ? .054 : .041;
    const first = Math.max(0, Math.floor((age - s.born - s.tail) / step));
    const end = Math.min(s.life, age - s.born) / step;
    if (first >= end) return;
    let cache = origins.get(s);
    if (!cache) {
      cache = new Array(Math.ceil(s.tail / step) + 1);
      origins.set(s, cache);
    }
    for (let j = first; j < end; j++) {
      const point = cache[j % cache.length] ??= {};
      if (point.index !== j) {
        const seed = j * 37.73 + s.phase * 11;
        const born = (j + .5 + .42 * Math.sin(seed)) * step;
        locate(s, s.born + born, x, y, rx, ry);
        point.index = j;
        point.born = born;
        point.x = spot.x;
        point.y = spot.y;
        point.depth = spot.depth;
        point.vx = Math.sin(seed * 5.9) * 8;
        point.vy = Math.cos(seed * 2.3) * 4;
        point.phase = seed * 1.38;
        point.fade = clamp((s.life - born) * 3);
      }
      const lag = age - s.born - point.born;
      if (lag < 0 || lag >= s.tail || !point.fade) continue;
      const heat = 1 - lag / s.tail;
      // 先省掉远离星头的暗点，保留爆点、每条主轨迹与整段尾迹的长度。
      const sparse = detail.level && heat < (detail.level === 1 ? .45 : .78);
      if (sparse && (j + Math.floor(s.phase * 9)) % 2) continue;
      const flicker = .65 + .35 * Math.sin(point.phase + lag * 16);
      const opacity = strength * heat * flicker * point.fade * (sparse ? 1.5 : 1);
      if (opacity < .012) continue;
      const lost = lag - travel(lag, 4.8);
      const py = point.y + gravity / 4.8 * lost + point.vy * size * lag;
      if (py > shore) continue;
      const px = point.x + wind * lost + point.vx * size * lag;
      light(px, py, size * (.95 + 1.92 * heat) * point.depth,
        heat < .26 ? '#ff8933' : color, opacity);
      if (s.gold && flicker > .993 && heat > .28) {
        glint(px, py, size * 3.43, '#ffdf82', opacity * .87);
      }
    }
  }

  function render(stars, age, x, y, radius, tint, emit, ground = false) {
    const rx = ground ? Math.min(height, width * 1.15) : radius;
    for (const g of groups) g.x = g.y = g.sum = 0;
    for (const s of stars) {
      const t = age - s.born;
      if (t < 0 || t > s.life + s.tail) continue;
      const cx = ground ? width * s.base : x;
      locate(s, age, cx, y, rx, radius);
      const { x: px, y: py, depth } = spot;
      const size = s.size * scale * depth;
      const heat = clamp(1 - t / s.life);
      let color = s.color;
      let pulse = .85 + .15 * Math.sin(t * s.frequency + s.phase);
      if (s.strobe && t > .26) pulse = .13 + .87 * (.5 + .5 * Math.cos(t * s.frequency + s.phase)) ** 5;
      if (s.ghost) {
        const change = t - s.phase * .034;
        if (change < .77) color = GOLD[1];
        pulse *= clamp(Math.abs(change - .77) * 6);
      }
      if (heat < 1 - s.heat && !s.strobe && !s.ghost) color = heat < .095 ? '#ee6724' : GOLD[0];
      if (s.explodes && t >= s.life && t < s.life + .23) {
        light(px, py, scale * 19, s.color, .68 * Math.exp(-16 * (t - s.life)), true);
      }
      if (s.tail >= .17 || t < .72) embers(s, age, cx, y, rx, radius, s.color, .86, size);
      if (py >= shore || t >= s.life) continue;
      const fade = s.explodes ? 1 : clamp((s.life - t) / (s.gold ? 1.63 : Math.min(.72, s.life * .37)));
      const alpha = fade * pulse * (.69 + .31 * heat) * clamp((shore - py) / (4 * scale));
      const r = size * (2.63 + heat * .94);
      light(px, py, r, s.tip ?? color, alpha);
      if (s.size > 1.05) light(px, py, r * 2.36, color, alpha * .088, true);
      if (pulse > .995 && s.size > 1.14) glint(px, py, r * 1.14, color, alpha * .74);
      // 按实际燃烧强度求发光中心。火星熄灭、下沉和分裂时，照亮的烟层和水域也跟着变化。
      const group = groups[ground ? Math.round(s.base * 2) : 1];
      const flux = alpha * s.size * s.size;
      group.sum += flux;
      group.x += px * flux;
      group.y += py * flux;
    }
    for (const g of groups) {
      if (g.sum < .22) continue;
      const cx = g.x / g.sum;
      const cy = g.y / g.sum;
      const energy = (1 - Math.exp(-g.sum / (ground ? 18 : 90))) * (ground ? .62 : .97);
      const span = ground ? Math.min(width * .23, height * .24) : radius * (.72 + .81 * clamp(age * 1.7));
      light(cx, cy, span, tint, energy * .095, true);
      emit(cx, cy, span, tint, energy);
    }
  }

  function burst(shell, age, emit) {
    const { x, y, radius } = shell.position;
    const flash = Math.exp(-age * 13);
    const tint = shell.shape === 'ghost' && age < .84 ? GOLD[1] : shell.colors[1];
    if (flash > .008) {
      light(x, y, radius * 1.42, tint, flash * .34, true);
      light(x, y, radius * .47, '#fff1c7', flash * .86, true);
      glint(x, y, Math.min(radius * .22, 24 * scale), '#fff5dd', flash);
      emit(x, y, radius * 2, tint, flash * 1.32);
    }
    shell.sparks ??= makeStars(shell);
    render(shell.sparks, age, x, y, radius, tint, emit);
  }

  function fountain(event, age, emit) {
    if (event.kind === 'waterfall') return specials.waterfall(event, age, emit);
    event.jets ??= makeJets(event.kind, event.colors);
    render(event.jets, age, 0, shore, height, event.colors[1], emit, true);
  }
  return { burst, fountain, water: specials.water, splashes: specials.splashes };
}
