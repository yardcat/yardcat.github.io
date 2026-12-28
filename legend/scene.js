import { adjacent, LANES, opposite } from './rules.mjs?v=1.4.0';
import { FPS, FLIGHT_TICKS, crossed, remainingByLane, skillActive } from './engine.mjs?v=1.5.0';
import { swings, openingMs, pose, sheetUrl, swingTiming } from './hero-frames.js?v=1.5.0';

export const direction = lane => [Math.sin(Math.PI * lane / 4), -Math.cos(Math.PI * lane / 4)];
export function seat(lane, radius = 0.273) {
  const [x, y] = direction(lane);
  return [50 + 100 * x * radius, 50 + 100 * y * radius];
}
export function gate(lane) {
  const [x, y] = direction(lane);
  const radius = lane % 2 ? 0.515 : 0.44;
  return [50 + 100 * x * radius, 50 + 100 * y * radius];
}

const colors = {
  shaolin: '#ffd575', wudang: '#6ff4df', tang: '#c295ff',
  emei: '#ffb3cf', beggar: '#b9ec6d', spear: '#ff804e',
};
const tau = Math.PI * 2;
const clamp = t => Math.max(0, Math.min(1, t));
const out = t => 1 - (1 - clamp(t)) ** 3;
const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const offset = ([x, y], angle, length) => [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
const durations = {
  strike: .38, hit: .43, defeat: .36, push: .34, spread: .32, hurt: .56, block: .65,
  link: .76, shift: .5, split: .82, arrow: .55, summon: .86,
};
// 减少动态效果时使用静态立绘和对应的出手点。
const anchors = [[.4, -.32], [.41, -.36], [.33, -.25], [.34, -.39], [.37, -.4], [.28, -.31]];

function atlas(name) {
  const img = new Image();
  img.src = 'art/' + name + '.webp?v=1';
  return img;
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  const heroes = atlas('heroes');
  const army = atlas('army');
  const sheets = [];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let w = 1, h = 1, u = 1;
  let effects = [];
  let recent = {};
  let hands = {};
  let endedAt = null;
  const pushOffsets = new Map();
  function resize() {
    const box = canvas.getBoundingClientRect();
    w = box.width;
    h = box.height;
    u = Math.min(w, h);
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);

  function spot(lane) {
    const [x, y] = seat(lane);
    return [w * x / 100, h * y / 100];
  }
  function road(lane, radius) {
    const [x, y] = direction(lane);
    return [w * (.5 + radius * x), h * (.5 + radius * y)];
  }
  function position(e) {
    const [dx, dy] = direction(e.lane);
    const r = (e.lane % 2 ? 0.53 : 0.455) - (e.lane % 2 ? 0.395 : 0.32) * e.progress;
    // 同一山道错开半步，让密集兵团仍能看清残血和先后。
    const side = [0, 1, -1, 2, -2][e.id % 5] * .055 * (1 - .44 * e.progress);
    return [w * (0.5 + dx * r - side * dy), h * (0.5 + dy * r + side * dx)];
  }
  function movingPosition(e) {
    const shift = pushOffsets.get(e.id);
    return shift ? position({ id: e.id, lane: e.lane, progress: e.progress + shift }) : position(e);
  }

  function disk(x, y, rx, ry, fill, stroke = '') {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function segment(a, b, color, size) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function caption(text, x, y, color, size) {
    ctx.font = 'bold ' + Math.max(11, size) + 'px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    const margin = Math.min(w / 2, ctx.measureText(text).width / 2 + 3);
    x = Math.max(margin, Math.min(w - margin, x));
    y = Math.max(Math.max(11, size) + 2, Math.min(h - 4, y));
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0a161ddb';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function person(img, index, cols, pos, size, flip, dy, shadow = true) {
    if (!img.complete || !img.naturalWidth) return;
    const [x, y] = pos;
    const cell = img.naturalWidth / cols;
    if (shadow) disk(x, y + size * 0.29, size * 0.35, size * 0.1, '#101c28a0');
    ctx.save();
    ctx.translate(x, y + dy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, index % cols * cell, Math.floor(index / cols) * cell, cell, cell,
      -size * 0.5, -size * 0.68, size, size);
    ctx.restore();
  }
  function ring(pos, radius, color, flat = 1, width = 1.5, start = 0, arc = tau) {
    ctx.beginPath();
    ctx.ellipse(...pos, radius, radius * flat, 0, start, start + arc);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function glow(pos, radius, color) {
    if (reduced.matches || radius <= 0) return;
    const light = ctx.createRadialGradient(...pos, 0, ...pos, radius);
    light.addColorStop(0, color + '9a');
    light.addColorStop(.4, color + '42');
    light.addColorStop(1, color + '00');
    disk(...pos, radius, radius, light);
  }
  function shards(pos, radius, p, color, n = 8) {
    if (reduced.matches) return;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.4 + .32;
      const r = radius * (.55 + (i * 7 % 11) / 22) * out(p);
      const start = offset(pos, angle, r * (.62 + p * .36));
      const end = offset(pos, angle, r);
      const drop = p * p * radius * .42;
      start[1] += drop;
      end[1] += drop;
      segment(start, end, i % 3 ? color : '#fff5cc', Math.max(1, u * .003 * (1 - p)));
    }
  }
  // 用同一段二次曲线求笔锋位置、切线和已经走过的弧线，避免飞剑与剑气分离。
  function trail(a, b, bend, head, span, width, color) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = angleOf(a, b);
    const start = clamp(head - span), end = clamp(head);
    const height = t => 4 * bend * t * (1 - t);
    const x = len * end, y = height(end);
    const cx = len * (start + end) / 2;
    const cy = height(start) + 2 * bend * (1 - 2 * start) * (end - start);
    ctx.save();
    ctx.translate(...a);
    ctx.rotate(angle);
    for (const [size, ink] of [[width * 2, color + '42'], [width, color], [width * .3, '#fff7d9']]) {
      ctx.beginPath();
      ctx.moveTo(len * start, height(start));
      ctx.quadraticCurveTo(cx, cy - size, x, y);
      ctx.quadraticCurveTo(cx, cy + size, len * start, height(start));
      ctx.fillStyle = ink;
      ctx.fill();
    }
    ctx.restore();
    const tip = offset(offset(a, angle, x), angle + Math.PI / 2, y);
    return { tip, angle: angle + Math.atan2(4 * bend * (1 - 2 * end), len) };
  }
  function crescent(pos, radius, angle, p, color, span = 2.7) {
    const end = angle - span * .4 + span * out(p);
    const start = end - span * (1 - p * .78);
    ctx.save();
    ctx.translate(...pos);
    ctx.scale(1, .79);
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, end);
    ctx.quadraticCurveTo(radius * Math.cos(end) * .67, radius * Math.sin(end) * .67,
      radius * .79 * Math.cos((start + end) / 2), radius * .79 * Math.sin((start + end) / 2));
    ctx.arc(0, 0, radius * .79, (start + end) / 2, start, true);
    ctx.closePath();
    ctx.fillStyle = color + 'cc';
    ctx.fill();
    ring([0, 0], radius * .98, '#fff8c9', 1, Math.max(1.5, u * .004), start + .15, end - start - .15);
    ring([0, 0], radius * 1.09, color, 1, 1.3, start - .24, (end - start) * .85);
    ctx.restore();
  }
  function petal(pos, angle, r, color) {
    ctx.save();
    ctx.translate(...pos);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * .38, -r * .58, r * .97, -r * .38, r, 0);
    ctx.bezierCurveTo(r * .82, r * .39, r * .42, r * .45, 0, 0);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  function flower(pos, r, angle) {
    for (let i = 0; i < 5; i++) petal(pos, angle + i * tau / 5, r, i % 2 ? '#ff95bd' : '#ffe3ed');
    disk(...pos, r * .24, r * .24, '#ffdc86');
  }
  function hero(s, unit, time, fraction) {
    const { id, lane } = unit;
    const base = spot(lane);
    const art = s.config.heroes[id].art;
    const size = Math.min(w * .192, h * .219);
    const move = swings[art];
    // 试排或上阵后才请求该侠客的图集，加载期间仍能看清阵位。
    if (!reduced.matches && !sheets[art]) {
      sheets[art] = new Image();
      sheets[art].src = sheetUrl(art);
    }
    const sheet = reduced.matches ? null : sheets[art];
    const action = recent[id]?.lane === lane ? recent[id] : null;
    const loaded = sheet?.complete && sheet.naturalWidth;
    const sample = loaded ? pose(s, unit, move, action, time, fraction) : null;
    const focus = sample?.target || (s.phase === 'battle' && action?.hits[0]);
    const dx = focus ? position(focus)[0] - base[0] : 0;
    const flip = Math.abs(dx) > size * .17 ? dx < 0 : direction(lane)[0] < -.02;
    const sign = flip ? -1 : 1;
    if (!loaded) {
      const [x, y] = anchors[art];
      hands[id] = { lane, pos: [base[0] + size * sign * x, base[1] + size * y] };
      person(heroes, art, 3, base, size, flip, 0);
      return;
    }
    const frame = sample?.frame ?? 0;
    const foot = base[1] + size * .29;
    const unitPx = size * move.scale / 256;
    const tip = n => [base[0] + sign * (move.tip[n][0] - move.pivot) * unitPx, foot + (move.tip[n][1] - 248) * unitPx];
    // 暗器离手后，拖尾仍从释放帧的指尖延伸，不能随下一帧的收手动作折返。
    hands[id] = { lane, pos: tip(4) };
    disk(base[0], foot, size * .35, size * .1, '#101c28a0');
    if (frame >= 3 && frame <= 5 && move.name !== 'tang') {
      ctx.save();
      ctx.globalAlpha = frame === 4 ? .65 : .32;
      trail(tip(frame - 1), tip(frame), sign * size * .075, 1, 1, size * .042, colors[id]);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(base[0], foot);
    ctx.scale(sign * unitPx, unitPx);
    ctx.drawImage(sheet, frame % 4 * 256, Math.floor(frame / 4) * 256, 256, 256, -move.pivot, -248, 256, 256);
    ctx.restore();
  }
  function hand(id, lane) {
    return hands[id]?.lane === lane ? hands[id].pos : spot(lane);
  }
  function foe(s, e, pos, size, time) {
    const def = s.config.enemies[e.kind];
    const bob = reduced.matches || e.progress === 1 ? 0 : -size * .047 * Math.abs(Math.sin(e.age * .5 + e.id));
    const foot = [pos[0], pos[1] + size * .26];
    if (e.slow > s.elapsed) {
      ring(foot, size * .39, '#bef38c', .36);
      const bound = s.party.some(h => h.id === 'beggar' && s.config.heroes.beggar.paths[h.path]?.effect === 'bind');
      if (bound) ring(foot, size * .48, '#e3ff9e', .42, 2.4, time * 5, 4.6);
    }
    if (e.twin) ring(foot, size * .44, e.shadow ? '#83deff' : '#cc99ff', .42, 2);
    person(army, e.shadow ? 11 : def.art, 4, pos, size, pos[0] < w / 2, bob);
    if (e.kind === 'armor' && skillActive(s, e) && e.armorOff <= s.elapsed) {
      const cycle = (e.age % Math.round(def.skill.period * FPS)) / Math.round(def.skill.duration * FPS);
      const center = [pos[0], pos[1] - size * .13];
      const r = size * .52;
      disk(...center, r, r, '#89dfff20', '#adf3ff99');
      for (let i = 0; i < 8; i++) {
        const a = time * .7 + i * tau / 8;
        ring(center, r, '#294c68', 1, r * .13, a, .61);
        ring(center, r * 1.05, '#ffdc95', 1, 1.7, a, .61);
      }
      ring(center, r * .89, '#affaff', 1, 2, -Math.PI / 2, tau * (1 - cycle));
    }
  }
  function health(s, e, [x, y], size) {
    const def = s.config.enemies[e.kind];
    const width = size * .69;
    const top = Math.max(7, y - size * .63);
    const armor = e.kind === 'armor' && skillActive(s, e) && e.armorOff <= s.elapsed;
    const banner = e.kind === 'banner' && skillActive(s, e);
    ctx.fillStyle = '#171410';
    ctx.fillRect(x - width / 2 - 1, top - 1, width + 2, 5);
    ctx.fillStyle = e.stacks ? '#d2a1fc' : e.slow > s.elapsed ? '#b7ed68' : '#ff6850';
    ctx.fillRect(x - width / 2, top, width * e.hp / e.max, 3);
    for (let i = 0; i < e.stacks; i++) disk(x - width / 2 + 3 + i * 6, top + 7, 2.1, 2.1, '#e3b2ff', '#422153');
    if (s.links[e.lane] <= s.elapsed && crossed(s, e.lane)) {
      for (const side of [0, 1]) {
        const mark = e.marks[side];
        if (mark && s.elapsed - mark.tick <= Math.round(s.config.combat.window * FPS)) {
          const sign = side ? 1 : -1;
          const edge = x + sign * (width / 2 + 3);
          segment([edge, top + 2], [edge + sign * 5, top - 3], '#ffe487', 2);
          segment([edge, top + 2], [edge + sign * 5, top + 7], '#ffe487', 2);
        }
      }
    }
    const text = e.shot > e.age ? '架弩 ' + Math.ceil((e.shot - e.age) / FPS) + ' · ' :
      e.armorOff > s.elapsed ? '破甲 · ' : armor ? '披甲 · ' : banner ? '挥旗 · ' : '';
    if (text || def.boss || e.kind === 'iron') {
      caption(text + def.name, x, top < 23 ? y + size * .55 : top - 5, '#fff1d2', u * .021);
    }
  }
  function fire(t) {
    const x = w * 0.484, y = h * 0.39;
    const light = ctx.createRadialGradient(x, y, 0, x, y, u * 0.17);
    light.addColorStop(0, '#ffe18a78');
    light.addColorStop(1, '#ff912300');
    disk(x, y, u * 0.17, u * 0.17, light);
    if (reduced.matches) return;
    for (let i = 0; i < 19; i++) {
      const q = ((t * (0.33 + (i % 3) * 0.06) + i * 0.23) % 1);
      const d = (1 - q) * u * 0.0033;
      disk(x + Math.sin(t * 2 + i) * u * (0.02 + q * 0.05), y - u * 0.2 * q, d, 1.8 * d, '#ffe491');
    }
  }
  function blade(tip, angle, length, color, dart = false) {
    ctx.save();
    ctx.translate(...tip);
    ctx.rotate(angle);
    const edge = Math.max(2, length * (dart ? .2 : .086));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-length * (dart ? .71 : .25), -edge);
    ctx.lineTo(-length, dart ? 0 : -edge * .67);
    ctx.lineTo(-length, dart ? 0 : edge * .67);
    ctx.lineTo(-length * (dart ? .71 : .25), edge);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff9de';
    ctx.lineWidth = 1;
    ctx.stroke();
    segment([0, 0], [-length, 0], '#fffde4', 1.3);
    if (!dart) {
      segment([-length, -edge * 2], [-length, edge * 2], '#f9ca72', Math.max(2, edge * .77));
      segment([-length, 0], [-length * 1.28, 0], '#ebae5c', Math.max(2, edge * .7));
    }
    ctx.restore();
  }
  function flying(s, fraction) {
    // 直接读取尚未命中的招式，倍速、暂停、读档、飞行中换位都沿用引擎的时刻和原阵位。
    for (const shot of s.shots) {
      if (shot.target.hp <= 0) continue;
      const id = shot.h.id;
      const color = colors[id];
      const a = hand(id, shot.origin), b = movingPosition(shot.target);
      const p = reduced.matches ? .73 : clamp(1 - (shot.due - s.elapsed - fraction) / FLIGHT_TICKS);
      const side = a[0] > w / 2 ? -1 : 1;
      if (id === 'wudang') {
        const one = shot.fx === 'one';
        const count = shot.blades;
        for (let j = 0; j < count; j++) {
          const fan = (j - (count - 1) / 2) * Math.min(.046, .18 / count);
          const bend = u * (fan + (shot.fx === 'rain' ? (shot.target.id % 2 ? .067 : -.067) : -.02 * side));
          const { tip, angle } = trail(a, b, bend, p, .72, u * (one ? .021 : .007), color);
          if (one) glow(tip, u * .066, color);
          blade(tip, angle, u * (one ? .115 : .052), color);
        }
      } else if (id === 'tang') {
        const { tip, angle } = trail(a, b, side * u * .017, p, .53, u * .009, color);
        blade(tip, angle, u * .048, color, true);
      } else {
        const bend = side * u * .094;
        trail(a, b, bend * .72, p, .8, u * .006, '#ffebe7');
        const { tip, angle } = trail(a, b, bend, p, .94, u * .016, color);
        flower(tip, u * .023, angle + p * 3);
        if (!reduced.matches) {
          for (let j = 0; j < 4; j++) petal(offset(tip, j * 2 + p, u * .039), angle + j, u * .018, color);
        }
      }
    }
  }
  function strike(f, p) {
    const a = hand(f.id, f.lane), b = position(f.hits[0]);
    const angle = angleOf(a, b);
    const color = colors[f.id];
    const q = out(p * 2.6);
    if (f.id === 'shaolin') {
      const radius = Math.min(u * .165, Math.max(u * .084, Math.hypot(b[0] - a[0], b[1] - a[1])));
      const pivot = offset(b, angle, -radius * .87);
      trail(a, b, u * .027, q, .81, u * .008, color);
      crescent(pivot, radius, angle, p, color);
      if (f.fx === 'quake') {
        for (const d of [1, 7, 0]) {
          const lane = (f.lane + d) % 8;
          const end = road(lane, .45);
          trail(a, end, 0, out(p * 1.7), .74, u * .012, color);
          ring(road(lane, .32), u * (.02 + .09 * out(p)), '#ffe69f', .53, 2);
        }
      }
    } else if (f.id === 'beggar') {
      const pivot = offset(b, angle, -u * .046);
      crescent(pivot, u * .062, angle - .47, p, color, f.fx === 'push' ? 4.8 : 3.2);
      trail(a, b, -u * .045, q, 1, u * .01, color);
      for (let i = 0; i < 5; i++) {
        const turn = angle + i * 1.27 + 2.4 * p;
        petal(offset(pivot, turn, u * (.05 + p * .052)), turn + 1.4, u * .028, color);
      }
    } else if (f.id === 'spear') {
      const distance = pos => Math.hypot(pos[0] - a[0], pos[1] - a[1]);
      const targets = f.hits.map(position);
      const points = f.fx === 'thrust' ? targets : [targets.reduce((far, v) => distance(v) > distance(far) ? v : far)];
      for (const [i, point] of points.entries()) {
        const delay = i * f.repeat * f.rate / (1000 * f.duration);
        if (p < delay) continue;
        const end = offset(point, angleOf(a, point), u * .058);
        const progress = out((p - delay) * 3.9);
        const { tip, angle: dir } = trail(a, end, 0, progress, 1, u * (f.fx === 'thrust' ? .026 : .014), color);
        trail(a, tip, (i ? -1 : 1) * u * .028, 1, 1, u * .006, '#ffd170');
        blade(tip, dir, u * .068, '#ffb559', true);
      }
    } else if (f.id === 'emei') {
      const radius = u * (.035 + .055 * out(p));
      for (let j = 0; j < 6; j++) {
        const turn = j * tau / 6 + p;
        petal(offset(a, turn, radius), turn + 1.5, u * .026, color);
      }
    } else if (f.id === 'wudang' && f.fx === 'one') {
      ring(a, u * (.031 + .076 * out(p)), '#b1ffec', .72, 2);
    }
  }
  function impact(f, p) {
    const pos = position(f.hit), color = colors[f.id];
    const burst = f.source === 'burst';
    const tick = f.source === 'poison' || f.source === 'fire';
    if (!reduced.matches) {
      if (f.from) trail(position(f.from), pos, u * .044, 1, 1, u * .009, color);
      shards(pos, u * (burst ? .14 : tick ? .036 : .071), p, color, burst ? 14 : tick ? 3 : 6);
      if (f.id === 'emei') flower(pos, u * .036 * (1 - p), p * 3);
      if (burst) {
        glow(pos, u * .1, color);
        ring(pos, u * .104 * out(p), '#edb3ff', .69, 2);
        for (let i = 0; i < 6; i++) {
          const a = i * tau / 6 + p;
          blade(offset(pos, a, u * .088 * out(p)), a, u * .045, color, true);
        }
      }
    }
  }
  function amounts(time) {
    // 同一目标的多次命中分列，持续伤害给直接命中和绝学留出位置。
    let left = u < 500 ? 9 : 18;
    const occupied = new Set();
    for (let i = effects.length - 1; i >= 0; i--) {
      const f = effects[i];
      if (f.type !== 'hit') continue;
      const burst = f.source === 'burst';
      const tick = f.source === 'poison' || f.source === 'fire';
      if (tick && (reduced.matches || f.slot > 0 || left < 6)) continue;
      const column = f.hit.id * 3 + f.slot;
      if (!burst && (left <= 0 || occupied.has(column))) continue;
      if (!burst) occupied.add(column);
      left--;
      const [x, y] = position(f.hit);
      const p = clamp((time - f.time) / f.duration);
      const dx = f.slot ? (f.slot % 2 ? -1 : 1) * Math.max(18, u * .04) : 0;
      const sign = y < u * .19 ? 1 : -1;
      const rise = reduced.matches ? 0 : p * .058;
      const distance = (burst ? .156 : f.slot ? .112 : .079) + rise;
      ctx.save();
      ctx.globalAlpha = reduced.matches ? 1 : Math.min(1, 3 * (1 - p));
      caption((burst ? '断脉 −' : '') + f.value, x + dx, y + sign * u * distance,
        colors[f.id], u * (burst ? .032 : tick ? .018 : .024));
      ctx.restore();
    }
  }
  function combo(f, p) {
    const join = position(f.hit);
    const q = reduced.matches ? 1 : out(p / .31);
    for (const [i, d] of [7, 1].entries()) {
      const a = spot((f.lane + d) % 8);
      const sign = i ? 1 : -1;
      const head = reduced.matches ? 1 : Math.min(2, q + Math.max(0, p - .32) * 2.8);
      const { tip } = trail(a, join, sign * u * .046, head, 1, u * .017, '#ffdc71');
      if (p < .37) {
        ring(a, u * (.048 + q * .044), colors[f.wings[i]], .61, 2);
        glow(tip, u * .044, '#ffda65');
      }
    }
    if (q < .92) return;
    const hit = reduced.matches ? .35 : clamp((p - .17) / .83);
    glow(join, u * .124 * (1 - hit), '#ffe29a');
    ring(join, u * (.043 + .086 * out(hit)), '#ffedac', .77, 2);
    shards(join, u * .156, hit, '#ffdb73', 14);
    for (const sign of [-1, 1]) {
      const dir = -Math.PI / 2 + sign * .73;
      blade(offset(join, dir, u * .054), dir, u * .083, '#ffd16b');
    }
    for (const target of f.hits) {
      const targetPos = position(target);
      ring(targetPos, u * (.017 + .045 * out(hit)), '#ffdc73', .58, 1.7);
      if (target.id !== f.hit.id) trail(join, targetPos, u * .028, 1, 1, u * .009, '#ffde87');
    }
    const label = '合招' + (f.hits.length > 1 ? ' · ' + f.hits.length + '人' : '');
    const up = join[1] > .18 * h;
    caption(label, join[0], join[1] + (up ? -1 : 1) * u * (.09 + hit * .056), '#ffe998', u * .039);
  }
  function wards(s, time) {
    const emei = s.party.find(h => h.id === 'emei');
    const style = emei && s.config.heroes.emei.paths[emei.path]?.effect;
    if (s.shield > 0) {
      const lotus = style === 'lotus';
      disk(w * .485, h * .479, w * .144, h * .162, '#94ffe610', lotus ? '#ffb7d6' : '#9bfdecc7');
      if (lotus) for (let i = 0; i < 8; i++) {
        const angle = i * tau / 8 + time * .28;
        flower([w * (.485 + .144 * Math.cos(angle)), h * (.479 + .162 * Math.sin(angle))], u * .014, angle);
      }
    }
    if (style !== 'haste') return;
    for (const ally of s.party.filter(h => adjacent(h.lane, emei.lane))) {
      const from = spot(emei.lane), to = spot(ally.lane);
      const bend = (ally.lane + 1) % 8 === emei.lane ? u * .051 : -u * .051;
      ctx.save();
      ctx.globalAlpha = .6;
      const { tip, angle } = trail(from, to, bend, reduced.matches ? 1 : .1 + (time * .74) % 1, .52, u * .009, colors.emei);
      petal(tip, angle, u * .021, '#ffe1f2');
      ctx.restore();
    }
  }
  function flames(lane, time) {
    const end = lane % 2 ? .53 : .455;
    const a = road(lane, .135), b = road(lane, end);
    segment(a, b, '#9e251c78', u * .057);
    segment(a, b, '#ff812b88', u * .031);
    for (let i = 0; i < 13; i++) {
      const phase = time * 6 + i * 4.6;
      const root = road(lane, .135 + (end - .135) * i / 12);
      const angle = -Math.PI / 2 + .39 * Math.sin(phase);
      const height = u * (.032 + .012 * Math.cos(phase * 1.7));
      root[0] += Math.sin(i * 9) * u * .019;
      petal(root, angle, height, '#ff6227e0');
      petal(root, angle + .22, height * .64, '#ffe480');
      if (!reduced.matches) disk(...offset(root, angle, height * 1.35), 1.3, 1.8, '#ffd583');
    }
  }
  function rally(e, time) {
    const start = road(e.lane, e.lane % 2 ? .52 : .46);
    const end = road(e.lane, .135);
    const angle = angleOf(start, end);
    segment(start, end, '#e34c2f46', u * .071);
    for (let i = 0; i < 5; i++) {
      const pos = road(e.lane, .43 - .28 * ((time * .73 + i / 5) % 1));
      for (const side of [-1, 1]) {
        segment(offset(pos, angle + side * 2.16, u * .031), pos, '#ffca6f', Math.max(2, u * .005));
      }
    }
    ring(position(e), u * .093, '#ffab56', .59, 2);
  }
  function telegraph(s, wind, defended, fraction, time) {
    if (!wind && !s.aim) return;
    const lane = wind ? opposite(wind.lane) : s.aim.lane;
    const ticks = wind ? wind.stage - wind.age : s.aim.due - s.elapsed;
    const windup = s.config.enemies[wind ? 'wind' : 'bow'].skill.windup;
    const left = clamp((ticks - fraction) / (windup * FPS));
    const color = wind ? '#acdcff' : defended ? '#94ffdf' : '#ff9b59';
    const target = spot(lane);
    const r = u * (.068 + .05 * left);
    ring(target, r, '#0c1525c4', .78, 4);
    ring(target, r, color, .78, 2.5, -Math.PI / 2, tau * left);
    for (let i = 0; i < 4; i++) {
      const a = i * tau / 4 + time * 1.3;
      const mark = [target[0] + r * Math.cos(a), target[1] + r * .78 * Math.sin(a)];
      segment(mark, offset(mark, a, u * .018), color, 2);
    }
    if (wind) {
      const to = position({ ...wind, lane });
      ctx.save();
      ctx.globalAlpha = .4;
      person(army, s.config.enemies.wind.art, 4, to, u * .192, to[0] < w / 2, 0, false);
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -time * 32;
      segment(position(wind), to, color, 2.5);
      ctx.restore();
    } else if (!reduced.matches) {
      const travel = Math.min(.47, windup);
      const p = clamp(1 - (ticks - fraction) / (travel * FPS));
      const from = road(lane, lane % 2 ? .52 : .46);
      const to = defended ? target : road(lane, .135);
      glow(from, u * (.035 + .05 * (1 - left)), '#ff682d');
      if (p > 0) {
        const { tip, angle } = trail(from, to, 0, p, .69, u * .024, '#ff6127');
        glow(tip, u * .086, '#ffb130');
        blade(tip, angle, u * .083, '#ffc153', true);
      }
    }
    const label = wind ? '转向' : defended ? '可拦截' : '火矢';
    caption(label + ' ' + Math.ceil(ticks / FPS), target[0], target[1] - u * .102, color, u * .03);
  }
  function skill(f, p) {
    const q = out(p);
    if (f.type === 'split' || f.type === 'shift') {
      const split = f.type === 'split';
      const a = position(f.from), b = position(f.hit);
      for (const side of [-1, 1]) {
        const color = split ? (side > 0 ? '#cb90ff' : '#83e6ff') : '#bbecff';
        const center = side > 0 ? a : b;
        ring(center, u * (.025 + q * .092), color, .67, 2.2);
        if (reduced.matches) continue;
        const { tip } = trail(a, b, side * u * (split ? .127 : .054), p * 1.9, .89, u * .014, color);
        crescent(center, u * .091, side * Math.PI / 2, p, color);
        glow(tip, u * .06, color);
      }
    } else if (f.type === 'summon') {
      const from = position(f.from);
      ring(from, u * (.035 + q * .097), '#ffb547', .8, 2.5);
      for (const entry of f.hits) {
        const to = position(entry);
        const bend = (entry.lane + 1) % 8 === f.from.lane ? u * .071 : -u * .071;
        const r = u * (.055 + q * .05);
        if (!reduced.matches) trail(from, to, bend, p * 2.1, .86, u * .019, '#ff6e42');
        ring(to, r, '#ffb748', .48, 2);
        ring(to, r * .78, '#ffe190', .48);
        shards(to, u * .155, p, '#ff8b45');
        for (let j = 0; j < 6; j++) {
          const a = j * tau / 6 + p;
          const base = [to[0] + r * Math.cos(a), to[1] + r * Math.sin(a) * .48];
          petal(base, -Math.PI / 2, u * .056 * (1 - p), '#ff823fad');
        }
      }
    } else if (f.type === 'block') {
      const pos = position(f.hit);
      const r = u * (.039 + .055 * out(p * 2));
      trail(spot(f.lane), pos, u * .042, 1, 1, u * .01, colors.shaolin);
      disk(...pos, r, r * .83, '#ffe37d35');
      ring(pos, r, '#fff0a0', 1, 2.5, Math.PI, Math.PI);
      ring(pos, r, '#ffd77e', .24, 2.5);
      shards(pos, r * 1.28, p, '#ffd77e');
    } else if (f.type === 'arrow') {
      const pos = f.blocked ? spot(f.lane) : road(f.lane, .135);
      const color = f.blocked ? '#a3ffeb' : '#ff6c38';
      glow(pos, u * .119 * (1 - p), color);
      ring(pos, u * (.025 + .069 * q), color, f.blocked ? .92 : .63, 3);
      shards(pos, u * .16, p, color, 14);
      if (f.blocked && !reduced.matches) {
        const angle = angleOf([w / 2, h / 2], pos) + .6;
        blade(offset(pos, angle, u * .124 * q), angle, u * .052, '#ffd489', true);
      }
    }
  }
  function cast(f, p) {
    const still = reduced.matches;
    if (f.type === 'strike') {
      if (!still) strike(f, p);
    } else if (f.type === 'hit') impact(f, p);
    else if (f.type === 'link') combo(f, p);
    else if (f.type === 'hurt') {
      const color = f.loss ? '#ff956f' : '#8feadf';
      if (!still) ring([w * .485, h * .48], u * (.12 + .054 * out(p)), color, .82, 2.5);
      caption(f.loss ? '−' + f.loss : '护盾', w / 2, h * (.52 - (still ? 0 : .11 * p)), color, u * .044);
    } else if (f.type === 'defeat') {
      if (!still) shards(position(f.hit), u * (f.boss ? .142 : .059), p, '#ffce87', f.boss ? 15 : 5);
    } else if (f.type === 'spread' || f.type === 'push') {
      const color = f.type === 'push' ? colors.beggar : colors.tang;
      const a = position(f.from), b = position(f.hit);
      const { tip } = trail(a, b, f.type === 'push' ? 0 : u * .035, still ? 1 : out(p), .91, u * .011, color);
      ring(tip, u * .029, color, .66);
    } else skill(f, still ? .48 : p);
  }
  function incoming(s) {
    for (let i = s.batch; i < s.plan.length; i++) {
      const g = s.plan[i];
      const seconds = g.at - s.elapsed / FPS;
      if (seconds > 2) break;
      if (g.enemy !== 'rider') continue;
      for (const key of g.lanes) {
        const lane = LANES.indexOf(key);
        const [x, y] = seat(lane, lane % 2 ? .50 : .426);
        ctx.save();
        ctx.translate(w * x / 100, h * y / 100);
        ctx.rotate(lane * Math.PI / 4);
        ctx.strokeStyle = '#ffe6af';
        ctx.lineWidth = Math.max(2, u * .004);
        for (const side of [-1, 1]) {
          const cx = side * u * .013;
          const cy = side * u * .009;
          disk(cx, cy, u * .016, u * .017, '#8c2115eb');
          ctx.beginPath();
          ctx.arc(cx, cy, u * .01, -.48, Math.PI + .48);
          ctx.stroke();
        }
        ctx.restore();
        caption('骑 ' + Math.max(1, Math.ceil(seconds)), w * x / 100, h * y / 100 + u * .049, '#ffe6a2', u * .022);
      }
    }
  }
  function draw(s, aim, fraction, opening = 0) {
    if (!u) return;
    // 战中只跟随模拟步长。收兵时引擎可能已经重置本波计时，余下的刀光按实时时间淡出。
    const now = performance.now();
    fraction = clamp(fraction);
    const t = s.ticks / FPS + (endedAt == null ? fraction / FPS : (now - endedAt) / 1000);
    const motion = reduced.matches ? 0 : t;
    ctx.clearRect(0, 0, w, h);
    fire(s.phase === 'battle' ? motion : now / 1000);
    wards(s, motion);
    for (const e of s.foes) if (e.kind === 'banner' && skillActive(s, e)) rally(e, motion);
    const wind = s.foes.find(e => e.kind === 'wind' && e.stage > 0);
    const defended = s.aim && s.party.some(h => h.lane === s.aim.lane);
    const counts = aim == null ? null : remainingByLane(s);
    for (let i = 0; i < 8; i++) {
      const [x, y] = spot(i);
      const from = road(i, .14), to = road(i, .54);
      if (s.flames[i] > s.elapsed) flames(i, motion);
      if (s.aim?.lane === i) segment(from, to, defended ? '#54edba55' : '#df321775', u * .086);
      if (wind && opposite(wind.lane) === i) segment(from, to, '#8edaff60', u * .052);
      if (aim != null && (i === aim || adjacent(i, aim))) {
        const main = i === aim;
        const arc = i * Math.PI / 4 - Math.PI / 2;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(w, h);
        ctx.beginPath();
        ctx.arc(0, 0, .52, arc - .35, arc + .35);
        ctx.arc(0, 0, .14, arc + .35, arc - .35, true);
        ctx.fillStyle = main ? '#ffe97d26' : '#7ffbd41c';
        ctx.fill();
        ctx.restore();
        if (!main) ctx.setLineDash([7, 6]);
        segment(from, to, main ? '#fff2a7db' : '#8fffe4d9', main ? 3.5 : 2.5);
        ctx.setLineDash([]);
        disk(x, y, u * 0.078, u * 0.05, '#205a5269', main ? '#ffe7a1' : '#99ffe1');
        if (!main && counts[i] && crossed(s, i)) {
          const join = seat(i, i % 2 ? .415 : .355);
          const point = [w * join[0] / 100, h * join[1] / 100];
          for (const offset of [7, 1]) segment(spot((i + offset) % 8), point, '#ffda76ed', Math.max(2, u * .004));
          disk(...point, u * .009, u * .009, '#fff0ae', '#ad7628');
        }
      }
    }
    // 击退已在引擎中结算，只在绘制时沿风痕滑向新位置。血条和追踪弹共用这一落点。
    effects = effects.filter(f => t - f.time < f.duration);
    pushOffsets.clear();
    if (!reduced.matches) {
      for (const f of effects) {
        if (f.type !== 'push') continue;
        const left = 1 - out((t - f.time) / f.duration);
        pushOffsets.set(f.hit.id, (f.from.progress - f.hit.progress) * left);
      }
    }
    const units = [];
    for (const e of s.foes) {
      if (e.progress < 0 || e.hp <= 0) continue;
      const size = u * (s.config.enemies[e.kind].boss ? .192 : e.kind === 'iron' ? .162 : e.kind === 'rider' ? .128 : .103);
      units.push({ e, size, pos: movingPosition(e) });
    }
    for (const ally of s.party) units.push({ ally, pos: spot(ally.lane) });
    units.sort((a, b) => a.pos[1] - b.pos[1]);
    for (const unit of units) {
      if (unit.e) foe(s, unit.e, unit.pos, unit.size, motion);
      else hero(s, unit.ally, t, fraction - opening * FPS / 1000);
    }
    flying(s, fraction);
    for (const f of effects) {
      const p = clamp((t - f.time) / f.duration);
      ctx.save();
      ctx.globalAlpha = reduced.matches ? 1 : Math.min(1, 3 * (1 - p));
      cast(f, p);
      ctx.restore();
    }
    // 读数和可操作的预警最后画，密集剑雨不能遮住火矢倒计时。
    amounts(t);
    for (const unit of units) if (unit.e) health(s, unit.e, unit.pos, unit.size);
    if (s.phase === 'battle') {
      incoming(s);
      telegraph(s, wind, defended, fraction, motion);
    }
  }
  return {
    draw, resize,
    opening(s) { return reduced.matches ? 0 : openingMs(s); },
    clear() { effects = []; recent = {}; hands = {}; endedAt = null; },
    finish() { endedAt = performance.now(); },
    add(type, data, tick) {
      const action = { ...data, type, time: tick / FPS, duration: durations[type] };
      if (type === 'strike') {
        Object.assign(action, swingTiming(action));
        action.duration *= action.rate;
        recent[data.id] = action;
      }
      if (type === 'hit') {
        const same = effects.filter(f => f.type === 'hit' && f.hit.id === data.hit.id && action.time - f.time < f.duration);
        const prior = same.find(f => f.time === action.time && f.id === data.id && f.source === data.source);
        if (prior) {
          prior.value += data.value;
          return;
        }
        action.slot = same.length % 3;
        if (data.source === 'burst') action.duration = .6;
      }
      effects.push(action);
      if (effects.length > 72) {
        const minor = effects.findIndex(f => f.type === 'defeat' || f.type === 'hit' && f.source !== 'burst');
        effects.splice(Math.max(0, minor), 1);
      }
    },
  };
}
