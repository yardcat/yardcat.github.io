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

  const impacts = [];
  const span = Math.min(width * .092, height * .17);
  const depth = shore + waterDepth - waterline;
  const gravity = height * 1.14;

  // 每滴水只在离开喷口时取一次水压和角度。落点也沿同一条抛物线求出。
  function water(event, age, emit) {
    impacts.length = 0;
    const { style, outlets, phase, life } = event;
    const end = life - 1.56;
    const arms = style === 'fan' ? 2 : 1;
    const spacing = width * .77 / (outlets.length - 1);
    for (const { x, side, index, delay, order, color } of outlets) {
      const start = delay + .09;
      const fade = clamp((age - delay) * 4) * clamp((life - age) * 1.45);
      if (!fade) continue;
      const base = width * x;
      const angle = phase + index * 1.15;
      let high = 0;
      for (let arm = -arms; arm <= arms; arm++) {
        const outer = Math.abs(arm);
        const step = outer ? .016 : .011;
        const last = Math.floor(Math.min(age, end) / step);
        const first = Math.ceil(Math.max(start, age - 2.22) / step);
        for (let j = last; j >= first; j--) {
          const born = j * step;
          const t = age - born;
          const seed = 7.47 * j + angle + arm * 2.49;
          const pressure = clamp((born - start) * 2.5) * clamp((end - born) * 1.85);
          if (pressure < .04) continue;
          const beat = Math.sin(born * 2.36 + phase);
          let rise, range;
          if (style === 'fan') {
            // 从中央高柱向两翼逐层压低，扇面随水压开合。
            rise = (.218 + .043 * beat) * (1 - outer * .31);
            range = spacing * arm * (.22 - .042 * beat);
          } else if (style === 'cross') {
            const direction = index % 2 ? -1 : 1;
            rise = (.193 + .047 * Math.sin(2.17 * born + index + phase)) * (1 - outer * .21);
            range = spacing * direction * (1.06 + arm * .19 + .12 * beat);
          } else if (style === 'sway') {
            const swing = Math.sin(born * 1.96 + order * 4.1 + phase);
            rise = (.247 - .073 * swing ** 2) * (1 - outer * .32);
            range = spacing * (.44 * swing + arm * .105);
          } else if (style === 'wave') {
            const crest = .5 + .5 * Math.cos((born - order * 1.17) * 3.64);
            rise = (.058 + .224 * crest ** 2) * (1 - outer * .38);
            range = spacing * (.19 * arm + .08 * beat);
          } else {
            // 高低三层水拱由两岸向中间合拢。
            rise = (.095 + .16 * Math.abs(side) + .027 * beat) * (1 - outer * .24);
            range = width * (-side * (.328 + .029 * beat) + .028 * arm);
          }
          const top = height * rise * pressure ** 2 * (1 + .041 * Math.sin(seed * 9.6));
          const flight = Math.sqrt(8 * top / gravity);
          const after = t - flight;
          if (after >= .61) continue;
          const drift = range * pressure + span * .065 * Math.cos(seed * 4.3);
          const px = base + drift * Math.min(1, t / flight) + wind * Math.min(t, flight) ** 2 * .42;
          if (after >= 0) {
            // 取一部分真实落点生成水花，同一滴水在低帧率下也只会激起一圈波纹。
            if ((j + arm * 3) % (outer ? 19 : 12) === 0) {
              impacts.push({ px, color, after, seed, power: fade * Math.sqrt(top / (height * .29)) });
            }
            continue;
          }
          const altitude = .5 * gravity * t * (flight - t);
          const py = waterline - altitude;
          high = Math.max(high, altitude);
          const size = scale * (outer ? 1.38 : 1.94);
          const bright = fade * (.64 + .36 * Math.cos(seed * 3.1));
          const streak = gravity * Math.abs(flight * .5 - t) * step;
          const spread = Math.abs(drift) / flight * step;
          light(px, py, size * 1.68 + spread, color, .46 * fade, false, size * 2 + streak);
          light(px, py, size + spread * .45, '#ccf9ff', bright * .64, false, size + .63 * streak);
          if (j % 3 === 0) {
            const drift = 10 * scale * t;
            light(px + drift * Math.sin(seed * 6), py - drift * Math.abs(Math.cos(seed * 2)),
              size * 1.4, color, .73 * bright);
          }
        }
      }
      light(base, waterline - high * .22, span * .67, color, .29 * fade, true, high * .69 + scale * 4);
      light(base, waterline, span * .69, color, .91 * fade, true, scale * 7);
      emit(base, waterline - high * .23, span * 1.38, color, fade * .94);
      // 水下彩灯的倒影随波峰明灭，一直延伸到近岸。
      for (let j = 1; j <= 42; j++) {
        const p = j / 42;
        const wave = Math.sin(age * 3.31 + j * 17.24 + angle);
        const ripple = Math.cos(j * 5.51 - age * 4.7);
        const dx = span * (wave + .44 * ripple) * (.12 + .48 * p);
        light(base + dx, waterline + depth * .86 * p, span * (.22 + p * .44), color,
          fade * (.35 + .21 * ripple) * (1 - p), false, scale * (1.2 + p));
      }
    }
  }

  // 雾层前的反溅和断续波纹。飞沫的二次落水比水柱更低、更散。
  function splashes(ctx) {
    ctx.save();
    ctx.lineWidth = .82 * scale;
    for (const { px, color, after, seed, power } of impacts) {
      const fade = power * (1 - after / .61);
      if (fade < .025) continue;
      const y = waterline + scale * (1.6 + 1.6 * Math.sin(seed));
      const crown = Math.sin(seed * 2.4) > 0;
      light(px, y, scale * (8 + after * 23), color, .57 * fade, false, scale * 2.3);
      for (let i = 0; i < (crown ? 7 : 4); i++) {
        const phase = seed + i * 2.4;
        const flight = (.18 + .13 * power) * (.87 + .29 * Math.cos(phase));
        if (after >= flight) continue;
        const dx = scale * after * (crown ? 64 : 104) * Math.sin(phase);
        const dy = .5 * gravity * after * (flight - after);
        light(px + dx, y - dy, 1.56 * scale, i % 2 ? '#ecfdff' : color, .92 * fade);
      }
      ctx.strokeStyle = color;
      for (let ring = 0; ring < (crown ? 2 : 1); ring++) {
        const t = after - ring * .115;
        if (t < 0) continue;
        const rx = scale * (2 + 27 * Math.sqrt(t)) * (.66 + .51 * power);
        const ry = Math.min(rx * .21, depth * .28);
        ctx.globalAlpha = .47 * fade * (1 - ring * .42);
        ctx.beginPath();
        ctx.ellipse(px, y, rx, ry, 0, seed, seed + TAU * .46);
        ctx.moveTo(px - rx * Math.cos(seed), y - ry * Math.sin(seed));
        ctx.ellipse(px, y, rx, ry, 0, seed + Math.PI, seed + TAU * .88);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  return { waterfall, water, splashes };
}
