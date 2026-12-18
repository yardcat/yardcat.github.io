import { W, towers, stars, row, col, pads, markers, buildable, route, bonuses, statsFor, isKid, capacity, starNames } from './rules.mjs?v=0.5.0';
import { position, LEAD_STEPS, CHAT_LIMIT, CHAT_DURATION, pickLine } from './battle.mjs?v=0.5.0';
import { castLight } from './attack-fx.js?v=0.4.0';
import { cue, createMotion, pedestal } from './hero-motion.js?v=0.5.0';
import { createRiverside, WORLD, HEIGHT, WATER } from './riverside.js?v=1.0.0';

const { path } = route();
const DEMO_SPEED = .68;
const HERO = 186;
const ROAD = 304;
const DX = (WORLD - 98 - 91) / (W - 1);
const px = x => 98 + x * DX;
const py = y => y ? ROAD : HERO;
const xy = cell => [px(col(cell)), py(row(cell))];
const tau = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const held = (i, n) => Math.floor(i) % n;
const pose = (s, seq) => seq[held(s, seq.length)];
const visitorSize = m => m.kind === 'bag' ? 40 : m.type === 9 ? 115 : isKid(m.type) ? 81 : 86;

// 走出校门和走进小院时，脚步向门槛靠拢。点选、弹道和倒影共用落脚点。
function roadPoint({ x }) {
  const edge = Math.min(x, W - 1 - x);
  return [px(x), ROAD - 53 * Math.max(0, 1 - edge / .8) ** 2];
}

function attract() {
  return {
    phase: 'home',
    towers: [
      { cell: 2, type: 12, rank: 1 }, { cell: 4, type: 13, rank: 0 }, { cell: 6, type: 2, rank: 1 },
      { cell: 8, type: 1, rank: 0 }, { cell: 10, type: 2, rank: 1 },
      { cell: 11, type: 0, rank: 0 }, { cell: 13, type: 5, rank: 1, face: -1 },
    ],
    fight: { path, units: [], notes: [], effects: [], time: 0 },
  };
}

function createCamera(canvas, actors) {
  let width = 0, left = 0, scale = 1;
  function move(x) {
    left = clamp(x, 0, WORLD - width);
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5, 2280 / box.width, 1250 / box.height);
    const fraction = width ? left / (WORLD - width) : 1;
    // 窄屏也要完整露出校门和第一个阵位，多出来的高度留给河面和操作区。
    width = clamp(HEIGHT * box.width / box.height, 354, HEIGHT * 2.6);
    canvas.width = actors.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    actors.height = Math.min(canvas.height - 1, Math.round(canvas.width * WATER / width));
    scale = width / box.width;
    move(fraction * (WORLD - width));
  }
  function point(event) {
    const b = canvas.getBoundingClientRect();
    return [left + (event.clientX - b.left) * scale, (event.clientY - b.top) * scale];
  }
  function cellAt(event, people = []) {
    const [u, v] = point(event);
    if (u < left || u > left + width || v < 0 || v >= WATER) return -1;
    const cell = Math.round((u - px(0)) / DX);
    if (cell < 0 || cell >= W) return -1;
    const occupied = people.some(t => t.cell === cell);
    if (buildable(cell) && v >= (occupied ? 84 : 139) && v < 236) return cell;
    return v >= 236 ? W + cell : -1;
  }
  function visitorAt(event, units) {
    const [u, v] = point(event);
    let nearest, best = Infinity;
    for (const m of units) {
      const [x, y] = roadPoint(m);
      const h = visitorSize(m);
      const gap = Math.hypot(x - u, y - h * .5 - v);
      if (Math.abs(x - u) < h * .5 && v > y - h - 9 && v < y + 7 && gap < best) {
        nearest = m;
        best = gap;
      }
    }
    return nearest;
  }
  function reveal(cell) {
    const x = px(col(cell));
    const margin = Math.min(67, width / 3);
    move(clamp(left, x - width + margin, x - margin));
  }
  resize();
  return {
    resize, move, reveal, visitorAt, cellAt,
    get left() { return left; },
    get scale() { return scale; },
    get width() { return width; },
    get limit() { return WORLD - width; },
    get middle() { return clamp(Math.round((left + width / 2 - px(0)) / DX), pads[0], pads.at(-1)); },
    get fraction() { return left / (WORLD - width); },
  };
}

const labelFont = size => 'bold ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
const chatSize = 13;
const chatHalfHeight = 12;
const chatGap = 5;
const chatStep = 2 * (chatHalfHeight + 5) + chatGap;

// 在头顶和已占气泡的四边找最近的空位。间距包含两侧尖角，仍放不下时跳过这一句。
function bubbleSpot(anchor, placed, speakers, previous, camera) {
  const { x, top, half } = anchor;
  const left = camera.left + half + 6, right = camera.left + camera.width - half - 6;
  const home = Math.max(62, top - 32);
  const xs = [clamp(x, left, right), x - half - 32, x + half + 32];
  const ys = [home, home - chatStep, home + chatStep];
  for (const b of placed) {
    const space = half + b.half + chatGap;
    xs.push(b.x - space, b.x + space);
    ys.push(b.y - chatStep, b.y + chatStep);
  }
  let best, cost = Infinity;
  for (const u of xs) for (const v of ys) {
    // 镜头可以随时移动，避开顶栏和水面上的操作区。
    if (u < left || u > right || v < 54 || v > ROAD - 15) continue;
    if (placed.some(b => Math.abs(u - b.x) < half + b.half + chatGap && Math.abs(v - b.y) < chatStep)) continue;
    let score = Math.abs(u - x) + Math.abs(v - home);
    if (speakers.some(a => Math.abs(u - a.x) < half + 33 && v > a.top - 26 && v < a.foot + 24)) score += 180;
    if (previous) score += .65 * (Math.abs(u - previous.x) + Math.abs(v - previous.y));
    if (score < cost) {
      cost = score;
      best = { x: u, y: v, half };
    }
  }
  return best;
}

export function createScene(canvas, map, invalidate) {
  const view = canvas.getContext('2d', { alpha: false });
  const actors = document.createElement('canvas');
  const ctx = actors.getContext('2d');
  const camera = createCamera(canvas, actors);
  const mini = map.getContext('2d');
  const sheets = {};
  function need(key) {
    if (!sheets[key]) {
      const img = new Image();
      img.onload = invalidate;
      const version = key === 'action-friends' || key === 'recess' ? '0.4.0' : key.startsWith('action-') ? '0.3.1' : '1.0.0';
      img.src = './' + key + '.webp?v=' + version;
      sheets[key] = img;
    }
    return sheets[key];
  }

  const riverside = createRiverside(invalidate);
  const motion = createMotion(need);
  let greetings = [];
  const lastGreeting = new Map();
  function summon(card, time, entering) {
    motion.summon(card, time);
    if (!entering) return;
    const text = pickLine(towers[card.type].greetings, lastGreeting.get(card.type));
    lastGreeting.set(card.type, text);
    greetings = greetings.filter(e => e.card !== card && e.end > time);
    greetings.push({ card, text, end: time + CHAT_DURATION });
    if (greetings.length > CHAT_LIMIT) greetings.shift();
  }
  // 预留起手时间。仅缓存最近几步可见的画面，血条、赏金和点选也读取同一帧。
  // 每步都会换一份 effects 数组，单条特效和检讨书生成后不会再修改。
  const frames = [];
  let source;
  function record(game) {
    const f = game.fight;
    if (f !== source) {
      frames.length = 0;
      source = f;
    }
    if (!f) return;
    frames.push({
      time: f.time, effects: f.effects, notes: f.notes.slice(), queue: f.queue.slice(),
      units: f.units.map(m => ({ ...m })), defenses: f.defenses.map(t => ({ ...t })),
      bounty: f.bounty, interest: f.interest, coins: game.coins, minutes: game.minutes, stopped: game.stats.stopped,
    });
    if (frames.length > LEAD_STEPS + 1) frames.shift();
  }
  function current(game) {
    if (game.fight !== source) record(game);
    return frames[0];
  }
  function casts(game, f, time) {
    const actions = [];
    if (!game) {
      const length = path.length - 1;
      for (const [i, t] of demo.towers.entries()) {
        const offset = i * .88;
        const period = demo.towers.length * .88;
        const beat = Math.round((time - offset) / period);
        const born = beat * period + offset;
        if (Math.abs(time - born) > .34) continue;
        const [x, y] = xy(t.cell);
        // 首页的来客也一直在走，按刀光落下的时刻计算落点。
        const targets = f.units.map(m => {
          const d = (m.d + (born - time) * DEMO_SPEED + length) % length;
          const [u, v] = roadPoint({ ...position(f, d), d });
          return { id: m.id, x: u, y: v - 38, gap: Math.hypot(u - x, v - y) };
        }).filter(m => m.gap < 290).sort((a, b) => a.gap - b.gap);
        if (!targets.length) continue;
        const face = targets[0].x < x ? -1 : 1;
        const count = [1, 3, 1, 3, 2, 1, 1, 2, 1, 2, 2, 1, 3, 1, 2, 3][t.type];
        const action = cue({ ...t, born, face, cooldown: .8, empowered: beat % 2 === 0 },
          x, y, targets.slice(0, count), time);
        if (action) {
          t.face = face;
          actions.push(action);
        }
      }
    } else if (f) {
      // 这一帧正在收势的攻击可能已在逻辑层结束，下一击又可能正在提前蓄力。
      const upcoming = game.fight.effects.filter(e => e.kind === 'cast' && e.born > time);
      for (const e of f.effects.concat(upcoming)) {
        if (e.kind !== 'cast') continue;
        const targets = e.hits.map(m => {
          const [x, y] = roadPoint(m);
          const fallen = m.fallen && { ...m.fallen, id: m.id, x: m.x, y: m.y, d: m.d, hp: 0 };
          return { id: m.id, x, y: y - visitorSize(m) * .45, broken: m.broken, fallen };
        });
        const action = cue(e, ...xy(e.cell), targets, time);
        if (action) actions.push(action);
      }
    }
    return actions;
  }

  const demo = attract();
  function ellipse(x, y, rx, ry, fill, border, width = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (border) { ctx.lineWidth = width; ctx.strokeStyle = border; ctx.stroke(); }
  }
  function label(x, y, text, size, color = '#fff6c4', edge = '#482914') {
    view.font = labelFont(size);
    view.textAlign = 'center';
    view.textBaseline = 'middle';
    view.lineJoin = 'round';
    if (edge) { view.strokeStyle = edge; view.lineWidth = 2.6; view.strokeText(text, x, y); }
    view.fillStyle = color;
    view.fillText(text, x, y);
  }
  function sprite(key, source, x, y, h, facing = 1) {
    const img = need(key);
    if (!img.naturalWidth) return;
    const [sx, sy, sw, sh, w, height] = source;
    const rx = img.naturalWidth / w, ry = img.naturalHeight / height;
    const width = h * sw / sh;
    ctx.save();
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, sx * rx, sy * ry, sw * rx, sh * ry, -width / 2, -h, width, h);
    ctx.restore();
  }
  // 原画的脚底、书包和扇面不完全居中，按动作逐行对齐。
  const strips = [
    [[205, 508, 807, 1109, 1410], 0, 316, 314],
    [[192, 493, 800, 1099, 1410], 328, 300, 299],
    [[186, 490, 794, 1095, 1401], 642, 325, 288],
    [[173, 492, 797, 1114, 1433], 0, 312, 304],
    [[184, 498, 802, 1117, 1431], 315, 305, 303],
    [[171, 487, 791, 1090, 1437], 623, 346, 301],
  ];
  function gesture(i, fr, x, y, h, direction = 1) {
    const [centers, top, sh, sw] = strips[i];
    sprite(i < 3 ? 'gestures' : 'parade', [centers[fr] - sw / 2, top, sw, sh, 1619, 971], x, y, h, direction);
  }
  function person(m, time, calm, reaction) {
    const [x, y] = roadPoint(m);
    const size = visitorSize(m);
    const f = m.face;
    const t = calm || m.stun > time ? 0 : time + .21 * m.id;
    const action = m.acting > time;
    ctx.save();
    const k = reaction ? reaction.age / .16 : 0;
    ctx.globalAlpha = (m.hp === 0 ? 1 - k * k : 1) * Math.min(1, .24 + Math.min(m.x, W - 1 - m.x) * 2.5);
    ellipse(x, y, size * .33, 6, '#52321855');
    if (reaction) {
      const force = m.hp === 0 ? 21 * k : (reaction.powered ? 11 : 6) * Math.sin(Math.PI * k);
      ctx.translate(force * Math.sign(x - reaction.x), -force * .56);
      if (m.hp === 0) {
        ctx.translate(x, y);
        ctx.rotate(.4 * k * reaction.face);
        ctx.translate(-x, -y);
      }
    }
    if (m.kind === 'bag') {
      sprite('visitors', [987, 680, 130, 145, 1122, 1402], x, y, 40);
    } else {
      if (m.kind === 'echo') ctx.globalAlpha *= .52;
      if (m.type >= 10) {
        const leap = m.jump > time;
        const boost = m.skating > time && m.slow <= time;
        let frame = held(t * 7, 2);
        if (leap) frame = 2;
        else if (boost) frame = pose(t * 6, [2, 2, 3]);
        else if (action) frame = m.acting - time > .48 ? 2 : 3;
        const lift = leap && !calm ? 14 * Math.sin((m.jump - time) * Math.PI / .82) : 0;
        if (boost) {
          ctx.beginPath();
          ctx.moveTo(x - f * 16, y - 7);
          ctx.lineTo(x - f * 45, y - 5);
          ctx.strokeStyle = '#aeffff';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        sprite('recess', [frame, m.type - 10, 1, 1, 4, 4], x, y - lift, size, f);
      } else if (m.type < 2) gesture(3 + m.type, held(t * 9, 5), x, y, size, f);
      else if (m.type === 4) gesture(2, pose(t * 5, [0, 0, 0, 1, 2, 3, 4, 1]), x, y, size, -f);
      else if (m.type === 5) gesture(1, pose(t * 5, [0, 0, 1, 2, 3, 4, 2, 0]), x, y, size, f);
      else if (m.type === 7) gesture(5, pose(t * 6, [0, 1, 2, 3, 2, 4]), x, y, size, f);
      else {
        const strip = ({ 2: 0, 3: 1, 6: 2, 8: 3, 9: 4 })[m.type];
        const seq = [0, 1, 2, 1];
        const fr = m.type === 9 ? held(t * 4, 4) : action || m.claim > time ? 3 : m.breath > time ? 2 : pose(t * 6, seq);
        const cuts = [[0, 280], [293, 282], [588, 253], [849, 278], [1132, 268]][strip];
        const sx = strip === 2 ? [0, 275, 535, 778][fr] : fr * 275;
        const sw = strip === 2 ? [263, 260, 240, 333][fr] : 273;
        sprite('visitors', [sx, cuts[0], sw, cuts[1], 1122, 1402], x, y, size, f);
      }
    }
    ctx.restore();
    if (m.shield > 0) ellipse(x, y - size * .45, size * .47, size * .59, '#6ae7fe28', '#aef8ff');
  }
  function ray(x, y, u, v, color, k) {
    const s = Math.max(0, k - .72);
    const pos = a => [x + (u - x) * a, y + (v - y) * a - 105 * a * (1 - a)];
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) ctx.lineTo(...pos(s + i * (k - s) / 6));
    ctx.lineWidth = 8;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffdf';
    ctx.stroke();
    ellipse(...pos(k), 6, 6, '#fffada', color);
  }
  function rect(c, x, y, w, h, r, fill, stroke, line = 1) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
  }
  function status(m, time) {
    const [x, y] = roadPoint(m);
    const top = y - visitorSize(m) - 10 - (m.jump > time ? 14 : 0);
    const w = m.type === 9 ? 77 : 41;
    const progress = clamp(m.hp / m.max, 0, 1);
    const bar = view.createLinearGradient(0, top + 1, 0, top + 6);
    bar.addColorStop(0, m.shield ? '#d5fcff' : '#ffb0a5');
    bar.addColorStop(1, m.shield ? '#419ddd' : '#ec423d');
    rect(view, x - w / 2, top, w, 7, 4, '#562d26', '#ffe7b4', .7);
    rect(view, x - w / 2 + 1, top + 1, (w - 2) * progress, 5, 3, bar);
    if (m.family) label(x - w / 2 - 6, top + 4, String(m.family), 11, '#fff5a1');
    const symbol = m.kind === 'bag' ? Math.max(0, Math.ceil(m.arrive - time)) + '秒'
      : m.stun > time ? '✦' : m.breath > time ? '！' : m.claim > time ? '赔'
      : m.silent > time ? '禁' : m.jump > time ? '跳' : m.skating > time && m.slow <= time ? '»'
      : m.kind === 'echo' ? '+1' : '';
    if (symbol) label(x, top - 10, symbol, 14);
  }
  function effect(e, time, calm) {
    const k = clamp((time - e.born) / (e.end - e.born), 0, 1);
    const x = px(e.x), y = e.y ? roadPoint(e)[1] : HERO;
    if (!calm && (e.kind === 'bloom' || e.kind === 'wave')) {
      ctx.globalAlpha = 1 - k;
      const radius = (e.kind === 'wave' ? 175 : 83) * k;
      ellipse(x, y - 22, radius, radius * .64, e.color + '33', e.color, 3);
      ctx.globalAlpha = 1;
    } else if (e.kind === 'plane' && !calm) {
      const dx = px(e.ex) - x, dy = py(e.ey) - y;
      ctx.save();
      ctx.translate(x + k * dx, y + k * dy - 43 - 28 * Math.sin(Math.PI * k));
      ctx.rotate(Math.atan2(dy - 28 * Math.PI * Math.cos(Math.PI * k), dx));
      ctx.beginPath();
      ctx.moveTo(19, 0); ctx.lineTo(-14, -11); ctx.lineTo(-7, 0); ctx.lineTo(-14, 11); ctx.closePath();
      ctx.fillStyle = e.color;
      ctx.fill();
      ctx.moveTo(-7, 0); ctx.lineTo(19, 0);
      ctx.strokeStyle = '#425987';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'ray') {
      const to = e.ey ? roadPoint({ x: e.ex })[1] - 36 : HERO - 31;
      ray(x, y - 48, px(e.ex), to, e.color, calm ? 1 : k);
    }
  }
  function stamp(e, time, calm) {
    const x = px(e.x);
    if (x < camera.left - 12 || x > camera.left + camera.width + 12) return;
    const k = (time - e.born) / (e.end - e.born);
    const w = Math.min(camera.width - 16, 19 + e.text.length * 14);
    const cx = clamp(x, camera.left + w / 2 + 6, camera.left + camera.width - w / 2 - 6);
    const cy = (e.y ? roadPoint(e)[1] : HERO) - 80 - (calm ? 0 : k * 17);
    label(cx, cy, e.text, 16, e.color, '#49210d');
  }

  // 战斗快照共用特效对象，排版只留在画布一侧。退场后停在最后一次看到的位置。
  const chatLayout = new WeakMap();
  function drawChats(chats, f, time) {
    if (!chats.length) return;
    view.font = labelFont(chatSize);
    const speakers = chats.map(e => {
      const previous = chatLayout.get(e);
      const cell = e.card?.cell ?? e.cell;
      const ally = cell !== undefined;
      const m = !ally && f?.units.find(unit => unit.id === e.speaker);
      const point = ally ? xy(cell) : m ? roadPoint(m) : previous?.point ?? roadPoint(e);
      const [x, foot] = point;
      const height = ally ? 101 : visitorSize(m || e) + (m?.jump > time ? 14 : 0);
      const half = Math.min(camera.width / 2 - 8, Math.ceil(view.measureText(e.text).width / 2) + 9);
      return { e, previous, point, x, foot, top: foot - height, half, ally };
    }).filter(a => a.x >= camera.left && a.x <= camera.left + camera.width);
    const placed = [];
    for (const a of speakers) {
      const spot = bubbleSpot(a, placed, speakers, a.previous, camera);
      if (!spot) continue;
      placed.push(spot);
      chatLayout.set(a.e, { ...spot, point: a.point });
      const { x, y, half } = spot;
      const h = chatHalfHeight;
      view.fillStyle = a.ally ? '#103e3a' : '#552c2b';
      view.strokeStyle = a.ally ? '#8bf5ce' : '#ffbb82';
      view.lineWidth = 1.25;
      view.lineJoin = 'round';
      view.beginPath();
      if (view.roundRect) view.roundRect(x - half, y - h, half * 2, h * 2, 9);
      else view.rect(x - half, y - h, half * 2, h * 2);
      view.fill();
      view.stroke();
      const pin = Math.max(x - half + 12, Math.min(x + half - 12, a.x));
      const dir = y > a.top + 12 ? -1 : 1;
      view.beginPath();
      view.moveTo(pin - 5, y + dir * (h - 2));
      view.lineTo(pin + clamp(a.x - pin, -7, 7), y + dir * (h + 5));
      view.lineTo(pin + 5, y + dir * (h - 2));
      view.stroke();
      view.fill();
      label(x, y, a.e.text, chatSize, a.ally ? '#edfff7' : '#fff4cc', null);
    }
  }
  function empty(x, active) {
    const y = HERO + 13;
    pedestal(view, x, y, false);
    view.save();
    view.translate(x, y - 11);
    view.beginPath();
    view.ellipse(0, 0, 21, 15, 0, 0, tau);
    view.fillStyle = active ? '#e28f25aa' : '#62432155';
    view.fill();
    view.lineWidth = active ? 2 : 1;
    view.strokeStyle = '#fff5c9';
    view.stroke();
    view.beginPath();
    view.moveTo(-7, 0);
    view.lineTo(7, 0);
    view.moveTo(0, -7);
    view.lineTo(0, 7);
    view.lineWidth = 3.5;
    view.lineCap = 'round';
    view.shadowColor = '#ffd02c';
    view.shadowBlur = 7;
    view.stroke();
    view.restore();
  }
  function highlight(cell) {
    const [x, y] = xy(cell);
    view.beginPath();
    view.ellipse(x, y + (row(cell) ? 0 : 13), 44, 16, 0, 0, tau);
    view.strokeStyle = '#764117';
    view.lineWidth = 4;
    view.stroke();
    view.lineWidth = 2;
    view.strokeStyle = '#fff6a6';
    view.stroke();
  }
  function focus(t, range) {
    // 只画射程在道路上的截面，端点与战斗索敌使用相同的欧氏距离。
    const radius = Math.sqrt(Math.max(0, range ** 2 - 1));
    const from = px(Math.max(0, col(t.cell) - radius));
    const to = px(Math.min(W - 1, col(t.cell) + radius));
    const ink = towers[t.type].color;
    rect(view, from, 246, to - from, 62, 13, ink + '4a', '#fffeda', 2);
    view.setLineDash([5, 5]);
    rect(view, from + 3, 249, to - from - 6, 56, 10, null, '#16453cb0', 1.5);
    view.setLineDash([]);
    highlight(t.cell);
  }
  function previewRange(g, f, drag, cell) {
    if (drag?.valid) {
      const { rank, materials, moving, target } = drag.plan;
      const t = { ...drag.card, cell: drag.cell, rank };
      const team = g.towers.filter(item => item !== drag.card && item.cell !== drag.cell && !materials.includes(item));
      if (moving && target) team.push({ ...target, cell: drag.card.cell });
      for (const mat of materials) highlight(mat.cell);
      team.push(t);
      focus(t, statsFor(t, bonuses(team)).range);
    } else if (!drag && buildable(cell)) {
      const t = (f?.defenses ?? g.towers).find(item => item.cell === cell);
      if (t) focus(t, t.range ?? statsFor(t, bonuses(g.towers)).range);
      else highlight(cell);
    }
  }
  function deployHint(g, drag) {
    const [x, y] = xy(drag.cell);
    const { shop, rank, count, target, moving, error } = drag.plan;
    const cost = shop ? towers[drag.card.type].cost + '块 · ' : '';
    const action = rank > drag.card.rank ? '合成' + starNames[rank] : target ? '交换' : moving ? '调位' : '上阵';
    const excess = count - capacity(g);
    const text = error || cost + action + (excess > 0 ? ' · 超员' + excess : '');
    view.font = labelFont(13);
    const half = view.measureText(text).width / 2 + 12;
    const cx = clamp(x, camera.left + half + 6, camera.left + camera.width - half - 6);
    const cy = y - (row(drag.cell) ? 44 : 112);
    rect(view, cx - half, cy - 13, half * 2, 26, 13, error || excess > 0 ? '#972e23ed' : '#104f42ed', '#ffeab3');
    label(cx, cy, text, 13, '#fff5c1', null);
  }

  const ginkgo = new Path2D('M0 5Q-1 1 -8 -2Q-8 -6 -1 -6L0 -3 1 -6Q8 -6 8 -2Q1 1 0 5M0 3L1 7');
  function routeMark(x) {
    ctx.save();
    ctx.translate(x, 316);
    ctx.scale(1.18, .82);
    ellipse(0, 0, 11, 10, '#704421', '#ffd886', 1.5);
    ctx.fillStyle = '#ffdc65';
    ctx.fill(ginkgo);
    ctx.restore();
  }

  function navigator(team, units) {
    const w = map.width, h = map.height;
    const line = x => 4 + (w - 8) * x / WORLD;
    const dot = (x, y, r, color) => {
      mini.beginPath();
      mini.arc(line(x), y, r, 0, tau);
      mini.fillStyle = color;
      mini.fill();
      mini.strokeStyle = '#45290f';
      mini.lineWidth = 1.4;
      mini.stroke();
    };
    mini.clearRect(0, 0, w, h);
    rect(mini, 2, h / 2 - 1, w - 4, 3, 1, '#f4c771');
    for (const i of markers) dot(px(i), h / 2, 7, '#ffe584');
    for (const t of team) dot(px(col(t.cell)), h * .32, 5.5, '#7affdf');
    for (const m of units) dot(px(m.x), h * .68, m.type === 9 ? 8 : 4.8, m.type === 9 ? '#ffcc31' : '#ff856a');
    const start = line(camera.left);
    rect(mini, start, 5, line(camera.left + camera.width) - start, h - 10, 12, '#ffd76738', '#ffe293', 3);
    const value = String(Math.round(camera.fraction * 100));
    if (map.getAttribute('aria-valuenow') !== value) map.setAttribute('aria-valuenow', value);
  }

  function paint(game, ui) {
    const g = game ?? demo;
    const f = game ? current(game) : demo.fight;
    const time = f && game ? f.time : ui.time;
    const drag = g.phase === 'ready' && ui.drag;
    const team = f?.defenses ?? g.towers;
    if (!game) {
      const length = path.length - 1;
      f.units = Array.from({ length: 10 }, (_, i) => {
        const d = (i * length / 10 + .87 + time * DEMO_SPEED) % length;
        return { ...position(f, d), d, id: i, type: [0, 10, 11, 12, 13, 3, 2, 1, 0, 2][i],
          face: 1, hp: 1, max: 1 };
      });
    }
    const units = f?.units ?? [];
    const { left, width } = camera;
    const sx = canvas.width / width, sy = actors.height / WATER;
    const clock = ui.calm ? 0 : ui.time;
    const visible = x => x >= left - 90 && x <= left + width + 90;
    view.setTransform(sx, 0, 0, sy, 0, 0);
    riverside.paint(view, left, width, clock);
    view.save();
    view.translate(-left, 0);
    for (const cell of pads) {
      if (!visible(px(cell)) || team.some(t => t.cell === cell && !(drag?.valid && drag.card === t))) continue;
      if (!drag?.valid || cell !== drag.cell) empty(px(cell), cell === ui.cell || cell === ui.cursor);
    }
    previewRange(g, f, drag, ui.cell);
    view.restore();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, actors.width, actors.height);
    ctx.setTransform(sx, 0, 0, sy, -left * sx, 0);
    for (const i of markers) routeMark(px(i));
    const actions = !game && ui.calm ? [] : casts(game, f, time);
    const poses = new Map(), reactions = new Map(), fallen = [];
    for (const action of actions) {
      poses.set(action.cell, action);
      if (ui.calm || action.age < 0 || action.age > .16) continue;
      for (const target of action.targets) {
        if (target.fallen) fallen.push([target.fallen, action]);
        else reactions.set(target.id, action);
      }
    }
    for (const t of team) {
      const [x, y] = xy(t.cell);
      if (!visible(x) || (drag?.valid && (t === drag.card || t.cell === drag.cell))) continue;
      motion.hero(ctx, t, x, y, time, poses.get(t.cell), ui.calm, false);
    }
    if (drag?.valid) {
      const { rank, moving, target } = drag.plan;
      if (moving && target) motion.hero(ctx, target, ...xy(drag.card.cell), time, null, true, false);
      motion.hero(ctx, { ...drag.card, cell: drag.cell, rank }, ...xy(drag.cell), time, null, true, false);
    }
    for (const [m, action] of fallen) person(m, time, false, action);
    for (const m of units) if (visible(px(m.x))) person(m, time, ui.calm, reactions.get(m.id));
    for (const action of actions) castLight(ctx, action, ui.calm, actions.length > 4);
    for (const e of f?.effects ?? []) if (e.kind !== 'cast') effect(e, time, ui.calm);
    view.drawImage(actors, 0, 0, width, actors.height / sy);
    riverside.water(view, actors, left, width, clock, ui.calm);

    view.save();
    view.translate(-left, 0);
    for (const t of team) {
      const [x, y] = xy(t.cell);
      if (!visible(x) || (drag?.valid && (t === drag.card || t.cell === drag.cell))) continue;
      label(x, y - 91 - t.rank * 6, stars[t.rank], 15, '#ffdf40', '#623513');
      if (t.off > time) label(x, y - 36, '停', 22, '#ffd0ca');
    }
    for (const n of f?.notes ?? []) label(px(n.x), ROAD + 5, '检' + n.family, 12);
    for (const m of units) if (visible(px(m.x))) status(m, time);
    for (const e of f?.effects ?? []) if (e.kind === 'stamp') stamp(e, time, ui.calm);
    if (g.phase === 'ready') {
      greetings = greetings.filter(e => e.end > time && g.towers.includes(e.card));
      if (!drag) drawChats(greetings, f, time);
    } else {
      greetings = [];
      drawChats((f?.effects ?? []).filter(e => e.kind === 'chat').slice(0, CHAT_LIMIT), f, time);
    }
    if (drag && drag.cell >= 0) deployHint(g, drag);
    if (game && ui.cursor >= 0) highlight(ui.cursor);
    view.restore();
    if (game) navigator(team, units);
  }
  function follow(game, dt) {
    const units = current(game)?.units;
    if (!units?.length) return;
    const leader = Math.max(...units.filter(m => m.kind === 'person').map(m => px(m.x)));
    if (!Number.isFinite(leader)) return;
    // 领头的人被劝退时给下一位留出缓冲区，避免镜头每次命中都往回拉。
    const offset = leader - camera.left;
    const delta = offset - clamp(offset, camera.width * .28, camera.width * .59);
    camera.move(camera.left + clamp(delta, -205, 280) * Math.min(1, dt * 3));
  }
  return { paint, record, current, camera, follow, summon, preview: motion.preview };
}
