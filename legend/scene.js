import { adjacent, LANES, opposite } from './rules.mjs?v=1.1.0';
import { FPS, skillActive } from './engine.mjs?v=1.1.0';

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

function atlas(name) {
  const img = new Image();
  img.src = 'art/' + name + '.webp?v=1';
  return img;
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  const heroes = atlas('heroes');
  const army = atlas('army');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let w = 1, h = 1, u = 1;
  let effects = [];
  let recent = {};
  let last = 0;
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
  function position(e) {
    const [dx, dy] = direction(e.lane);
    const r = (e.lane % 2 ? 0.53 : 0.455) - (e.lane % 2 ? 0.395 : 0.32) * e.progress;
    // 同一山道错开半步，让密集兵团仍能看清残血和先后。
    const side = [0, 1, -1, 2, -2][e.id % 5] * .055 * (1 - .44 * e.progress);
    return [w * (0.5 + dx * r - side * dy), h * (0.5 + dy * r + side * dx)];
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
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0a161ddb';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function person(img, index, cols, pos, size, flip, dy) {
    if (!img.complete || !img.naturalWidth) return;
    const [x, y] = pos;
    const cell = img.naturalWidth / cols;
    disk(x, y + size * 0.29, size * 0.35, size * 0.1, '#101c28a0');
    ctx.save();
    ctx.translate(x, y + dy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, index % cols * cell, Math.floor(index / cols) * cell, cell, cell,
      -size * 0.5, -size * 0.68, size, size);
    ctx.restore();
  }
  function foe(s, e) {
    const def = s.config.enemies[e.kind];
    const pos = position(e);
    const [x, y] = pos;
    const size = u * (def.boss ? 0.192 : e.kind === 'iron' ? 0.162 : e.kind === 'rider' ? 0.128 : 0.103);
    const bob = reduced.matches || e.progress === 1 ? 0 : -size * 0.047 * Math.abs(Math.sin(e.age * 0.5 + e.id));
    person(army, e.shadow ? 11 : def.art, 4, pos, size, x < w / 2, bob);
    const width = size * 0.69;
    const top = Math.max(7, y - size * 0.63);
    const armor = e.kind === 'armor' && skillActive(s, e) && e.armorOff <= s.elapsed;
    const banner = e.kind === 'banner' && skillActive(s, e);
    ctx.fillStyle = '#171410';
    ctx.fillRect(x - width / 2 - 1, top - 1, width + 2, 5);
    ctx.fillStyle = e.stacks ? '#d2a1fc' : e.slow > s.elapsed ? '#b7ed68' : '#ff6850';
    ctx.fillRect(x - width / 2, top, width * e.hp / e.max, 3);
    const text = e.shot > e.age ? '架弩 ' + Math.ceil((e.shot - e.age) / FPS) + ' · ' :
      e.armorOff > s.elapsed ? '破甲 · ' : armor ? '披甲 · ' : banner ? '挥旗 · ' : '';
    if (text || def.boss || e.kind === 'iron') {
      caption(text + def.name, Math.max(35, Math.min(x, w - 35)), top < 23 ? y + size * 0.55 : top - 5, '#fff1d2', u * 0.021);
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
  function projectile(id, x, y, angle, len, color, large) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (id === 'emei') {
      for (let i = 0; i < 5; i++) {
        ctx.rotate(Math.PI * .4);
        disk(len * .22, 0, len * .23, len * .12, '#ffd2e1');
      }
      disk(0, 0, len * .115, len * .115, '#ffe4a0');
    } else {
      const blade = id === 'wudang';
      const wide = Math.max(2.5, len * (blade ? .09 : .19));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-len * .29, -wide);
      ctx.lineTo(-len, blade ? -wide * .8 : 0);
      ctx.lineTo(-len * .29, wide);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      segment([0, 0], [-len, 0], '#fffce3', large ? 2.5 : 1.3);
      if (blade) {
        segment([-len * .83, -wide * 2.2], [-len * .83, wide * 2.2], '#fde7ac', 2);
        segment([-len, 0], [-len * 1.18, 0], '#f8c86c', 2);
      }
    }
    ctx.restore();
  }
  function cast(f, p) {
    if (f.type === 'burst') {
      const [x, y] = position(f.hit);
      disk(x, y, u * .08 * p, u * .055 * p, '#da7eff50', '#f8acff');
      caption('断脉 −' + f.value, x, y - u * (.035 + p * .05), '#ffc6ff', u * .029);
      return;
    }
    if (f.type === 'link') {
      const end = position(f.hit);
      for (const offset of [1, 7]) segment(spot((f.lane + offset) % 8), end, '#ffdf77', 3);
      caption('合招', end[0], end[1] - u * (0.04 + p * 0.07), '#ffe37b', u * 0.042);
      return;
    }
    if (f.type === 'hurt') {
      caption(f.loss ? '−' + f.loss : '护盾', w / 2, h * (0.52 - 0.11 * p), f.loss ? '#ff956f' : '#8feadf', u * 0.044);
      return;
    }
    if (f.type === 'defeat') {
      const [x, y] = position(f);
      disk(x, y, u * 0.06 * p, u * 0.06 * p, '#ffc78822', '#ffce87');
      return;
    }
    const start = spot(f.lane), end = position(f.enemy);
    const [x, y] = start;
    const dx = end[0] - x, dy = end[1] - y;
    const angle = Math.atan2(dy, dx);
    const color = colors[f.id];
    ctx.shadowColor = color;
    ctx.shadowBlur = reduced.matches ? 0 : 9;
    const q = Math.min(1, p * 1.8);
    if (p < 0.66) {
      if (['shaolin', 'beggar', 'spear'].includes(f.id)) {
        segment(start, end, color + 'af', u * 0.007);
        ctx.beginPath();
        ctx.arc(...end, u * 0.064, angle - 1.25 + q, angle + q + .5);
        ctx.arc(...end, u * (.064 + .018 * (1 - p)), angle + q + .5, angle - 1.25 + q, true);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        if (f.fx === 'quake' || f.fx === 'push') disk(...end, u * .09 * q, u * .055 * q, color + '32', color);
      } else {
        for (let j = 0; j < Math.min(4, f.blades); j++) {
          const d = (j - (f.blades - 1) / 2) * u * 0.04 * Math.sin(q * Math.PI);
          const a = x + dx * q - Math.sin(angle) * d;
          const b = y + dy * q + Math.cos(angle) * d;
          const len = f.fx === 'one' ? u * .13 : u * (f.id === 'wudang' ? .069 : .043);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo((x + a) * .5 - Math.sin(angle) * d, (y + b) * .5 + Math.cos(angle) * d, a, b);
          ctx.strokeStyle = color + 'b5';
          ctx.lineWidth = 1.7;
          ctx.stroke();
          projectile(f.id, a, b, angle, len, color, f.fx === 'one');
        }
      }
    } else if (!reduced.matches) {
      caption(f.value, end[0], end[1] - (p - 0.65) * u * 0.16, color, u * 0.022);
    }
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
  function draw(s, aim, live, fraction) {
    if (!u) return;
    if (live) last = (s.elapsed + fraction) / FPS;
    const t = last;
    ctx.clearRect(0, 0, w, h);
    fire(performance.now() / 1000);
    if (s.shield > 0) {
      ctx.save();
      ctx.shadowColor = '#86ebda';
      ctx.shadowBlur = reduced.matches ? 0 : 12;
      disk(w * .485, h * .479, w * .144, h * .162, '#94ffe609', '#9bfdecc7');
      ctx.restore();
    }
    const wind = s.foes.find(e => e.kind === 'wind' && e.stage > 0);
    for (let i = 0; i < 8; i++) {
      const [x, y] = spot(i);
      const [dx, dy] = direction(i);
      const from = [w * (0.5 + dx * 0.14), h * (0.5 + dy * 0.14)];
      const to = [w * (0.5 + dx * 0.54), h * (0.5 + dy * 0.54)];
      if (s.flames[i] > s.elapsed) segment(from, to, '#ff843e9c', u * 0.054);
      if (s.aim?.lane === i) {
        segment(from, to, '#df321775', u * 0.086);
        caption('火矢 ' + Math.ceil((s.aim.due - s.elapsed) / FPS), x, y + u * 0.105, '#fff7c0', u * 0.028);
      }
      if (wind && opposite(wind.lane) === i) {
        segment(from, to, '#ffc64b80', u * .052);
        caption('转向 ' + Math.ceil((wind.stage - wind.age) / FPS), x, y - u * .095, '#ffebad', u * .028);
      }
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
      }
    }
    if (s.phase === 'battle') incoming(s);
    const units = s.foes.filter(e => e.progress >= 0).map(e => ({ y: position(e)[1], e }));
    for (const hero of s.party) units.push({ y: spot(hero.lane)[1], hero });
    for (const unit of units.sort((a, b) => a.y - b.y)) {
      if (unit.e) foe(s, unit.e);
      else {
        const hero = unit.hero;
        const [x, y] = spot(hero.lane);
        const [dx, dy] = direction(hero.lane);
        const jump = live && !reduced.matches ? Math.max(0, 1 - (t - (recent[hero.id] || -10)) * 4) : 0;
        const size = Math.min(w * 0.192, h * 0.219);
        person(heroes, s.config.heroes[hero.id].art, 3,
          [x + dx * size * 0.08 * jump, y + dy * size * 0.08 * jump], size, dx < -0.02, -size * 0.035 * jump);
      }
    }
    effects = effects.filter(f => t - f.time < f.duration);
    for (const f of effects) {
      const p = Math.max(0, (t - f.time) / f.duration);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 2.4 * (1 - p));
      cast(f, p);
      ctx.restore();
    }
  }
  return {
    draw, resize,
    clear() { effects = []; recent = {}; last = 0; },
    add(type, data, elapsed) {
      const time = elapsed / FPS;
      if (type === 'strike') recent[data.id] = time;
      effects.push({ type, ...data, time, duration: type === 'strike' ? 0.39 : 0.64 });
      if (effects.length > 70) effects.shift();
    },
  };
}
