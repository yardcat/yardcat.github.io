import { travel } from './new-year-flight.js?v=1.0.0';

const TAU = Math.PI * 2;
const clamp = t => Math.max(0, Math.min(1, t));
const rand = (a, b) => a + (b - a) * Math.random();

// 在画幅外也布几束，起风后两边仍有落金。每束里的星点独立点燃、闪烁和熄灭。
function makeStreams(event, count) {
  const streams = [];
  for (let i = 0; i < count; i++) {
    const u = 2.32 * ((i + rand(.08, .92)) / count - .5);
    const layer = i % 5 < 2 ? 0 : i % 5 === 4 ? 2 : 1;
    const delay = event.sweep * Math.min(1, Math.abs(u)) + rand(0, .38);
    const phase = rand(0, TAU);
    const stream = {
      u, layer, delay, phase, drift: rand(-.029, .029),
      weight: rand(.79, 1.21) * [.7, 1, 1.29][layer],
      drops: [],
    };
    // 远处金粉细密而缓慢，中层串成光帘，近处较亮的金穗带有断续的尾火。
    const spacing = rand(.24, .35) * (layer === 2 ? 1.32 : 1);
    const speed = [8.15, 7.24, 6.55][layer] * rand(.94, 1.05);
    const stop = event.life - speed - rand(.05, .97);
    for (let born = delay; born < stop; born += spacing * rand(.66, 1.36)) {
      const seed = rand(0, TAU);
      stream.drops.push({
        born, seed, flight: Math.min(speed * rand(.88, 1.09), event.life - born),
        start: rand(-.066, .026), offset: rand(-.013, .013),
        drift: rand(-.021, .021), rate: rand(5.8, 13.5),
        color: layer === 0 ? '#ffac39' : event.colors[Math.random() < .23 ? 2 : 1],
      });
    }
    streams.push(stream);
  }
  return streams;
}

export function createSpecials({ width, height, shore, scale, wind, light, glint, waterline, waterDepth }) {
  function waterfall(event, age, emit) {
    // 以时间直接求位置，掉帧时雨幕也能在最后一秒前落完。
    event.streams ??= makeStreams(event, Math.min(236, Math.round(98 + width * .088)));
    const fade = clamp((event.life - age) / 1.12);
    const drift = Math.min(width, shore);
    for (const stream of event.streams) {
      const { u, layer, phase, delay, weight } = stream;
      if (age < delay) continue;
      const x = width * (.5 + u * .5);
      const size = scale * weight;
      const crest = clamp((age - delay) * 3.6) * clamp((event.life - age - 7.5) * .53);
      if (crest && layer === 1) {
        const y = shore * (.012 + .029 * u * u + .015 * Math.sin(age * 2 + phase));
        light(x, y, width * .023, '#ffb02c', crest * .13, true, shore * .116);
      }
      for (const drop of stream.drops) {
        const t = age - drop.born;
        if (t < 0) break;
        const p = t / drop.flight;
        if (p >= 1) continue;
        const progress = p * (.56 + .44 * p);
        const y = shore * (drop.start + (1.03 - drop.start) * progress);
        if (y < -8 || y > shore) continue;
        const sway = Math.sin(phase + p * 5.4 + age * .73) * .012;
        const dx = drop.offset + p * (stream.drift + drop.drift + sway);
        const px = x + drift * dx + wind * (t - travel(t, 1.25)) * (.48 + .14 * layer);
        if (px < -12 || px > width + 12) continue;
        const pulse = .5 + .5 * Math.cos(drop.seed + t * drop.rate);
        const alpha = fade * clamp(t * 3.5) * clamp((1 - p) * 9) * (.44 + .56 * pulse);
        const r = size * (2.25 + pulse * .9);
        if (layer) {
          const tail = Math.min(scale * 14, shore * (.009 + .018 * p)) * weight;
          light(px, y - tail * .75, size * 1.28, '#ffaf35', alpha * .46, false, tail);
          if (layer === 2) {
            light(px - wind * .12, y - tail * 1.43, size * 1.56, '#ffcb62', alpha * .71);
            light(px, y, r * 2.45, '#ff9623', alpha * .16, true);
          }
        }
        light(px, y, r, drop.color, alpha * (layer ? 1 : .72));
        if (pulse > .991 && layer && drop.seed > 3.7) glint(px, y, r * 1.59, '#fff2bc', alpha);
      }
    }
    // 让烟层受光位置与水面的反光随雨幕一同下沉，最后仅剩岸边的碎光。
    for (let i = -3; i <= 3; i++) {
      const u = i / 3.25;
      const t = age - Math.abs(u) * event.sweep;
      const fall = .43 * clamp(t / 7.2) + .49 * clamp((age - event.life + 7.8) / 7.8);
      const energy = clamp(t * 1.5) * clamp((event.life - age) / 3.1);
      const x = width * (.5 + u * .48);
      const y = shore * (.044 + fall);
      light(x, y, width * .179, '#ffa636', .084 * energy, true, shore * .61);
      emit(x, y, Math.min(width * .241, shore * .56), '#ffc254', .76 * energy);
    }
  }

  // 由喷出时刻的水压决定这一滴水的最高点和落点，后续水压变化不会扯动空中的水滴。
  function water(event, age, emit) {
    const span = Math.min(width * .092, height * .17);
    const g = height * 1.14;
    const end = event.life - 2.18;
    for (let i = 0; i < event.colors.length; i++) {
      const x = width * (.14 + .18 * i);
      const color = event.colors[i];
      const phase = event.phase + i * 1.15;
      const start = .34 + .31 * i;
      const fade = clamp((age - start) * 2.4) * clamp((end + 1.16 - age) * 1.12);
      if (!fade) continue;
      let high = 0;
      // 中间一道高柱，侧面四道扇形水束。小水滴在最高点散开，落水处溅起白沫。
      for (let nozzle = -2; nozzle <= 2; nozzle++) {
        const side = Math.abs(nozzle);
        const step = side ? .0125 : .008;
        const last = Math.floor(Math.min(age, end) / step);
        const first = Math.ceil(Math.max(start, age - 1.65) / step);
        for (let j = last; j >= first; j--) {
          const born = j * step;
          const t = age - born;
          const seed = 7.47 * j + phase + nozzle * 2.49;
          const rise = clamp((born - start) * 1.9) * clamp((end - born) * 1.45);
          const crest = .71 + .2 * Math.sin(2.16 * born + phase) + .09 * Math.cos(3.79 * born - phase);
          const pressure = rise * (.52 + .48 * crest) * (1 + .036 * Math.sin(seed * 9.6));
          const top = height * (i === 2 ? .318 : .239) * (1 - side * .31) * pressure ** 2;
          const speed = Math.sqrt(2 * g * top);
          const altitude = t * (speed - .5 * g * t);
          if (altitude < 0) continue;
          high = Math.max(high, altitude);
          const turn = .38 * Math.sin(born * 1.41 + phase) + .13 * Math.sin(seed);
          const px = x + t * (span * (nozzle * .62 + turn) + wind * t);
          const py = waterline - altitude;
          const fall = clamp(1 - altitude / Math.max(1, top));
          const size = scale * (side ? 1.34 : 1.83);
          const bright = (.61 + .39 * Math.cos(seed * 3.1)) * fade;
          const streak = Math.abs(speed - g * t) * step;
          light(px, py, size * 1.48, color, .38 * fade, false, size * 1.97 + streak);
          light(px, py, size * .89, '#ccf9ff', bright * .69, false, size + .59 * streak);
          if (j % 3 === 0) {
            light(px + 8 * scale * t * Math.sin(seed * 6), py + 7 * scale * Math.cos(seed * 2) * t,
              size * 1.42, color, .7 * bright);
          }
          if (fall > .85 && t > speed / g) {
            light(px, waterline, size * 5.6, color, .38 * fade, false, size * 1.3);
            light(px + Math.sin(seed) * scale * 5, waterline - 3 * scale * Math.abs(Math.cos(seed)),
              size, '#e1faff', bright);
          }
        }
      }
      light(x, waterline - high * .22, span * .67, color, .29 * fade, true, high * .69 + scale * 4);
      light(x, waterline, span * .69, color, .91 * fade, true, scale * 7);
      emit(x, waterline - high * .23, span * 1.38, color, fade * .94);
      // 水下彩灯的倒影随波峰明灭，一直延伸到近岸。
      const depth = (shore + waterDepth - waterline) * .86;
      for (let j = 1; j <= 42; j++) {
        const p = j / 42;
        const wave = Math.sin(age * 3.31 + j * 17.24 + phase);
        const ripple = Math.cos(j * 5.51 - age * 4.7);
        const dx = span * (wave + .44 * ripple) * (.12 + .48 * p);
        light(x + dx, waterline + depth * p, span * (.22 + p * .44), color,
          fade * (.35 + .21 * ripple) * (1 - p), false, scale * (1.2 + p));
      }
    }
  }

  return { waterfall, water };
}
