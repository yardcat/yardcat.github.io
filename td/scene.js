import { W, H, towers, colors, row, col, buildable, route, newGame, bonuses, statsFor, isKid, capacity, starNames } from './rules.mjs?v=0.4.2';
import { position, LEAD_STEPS, CHAT_LIMIT, CHAT_DURATION, pickLine } from './battle.mjs?v=0.4.2';
import { castLight } from './attack-fx.js?v=0.4.0';
import { cue, createMotion } from './hero-motion.js?v=0.4.2';

const { path } = route();
// campus-route.webp 的石板路已经铺在底图上。落点、射程与点选共用 900 × 1600 画布上的格距。
const DX = 87.5, DY = 72;
const px = x => 85 + x * DX;
const py = y => 339 + y * DY;
const xy = cell => [px(col(cell)), py(row(cell))];
const tau = Math.PI * 2;
const held = (i, n) => Math.floor(i) % n;
const pose = (s, seq) => seq[held(s, seq.length)];
const labelFont = size => 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
const chatSize = 26;
const chatHalfHeight = 23;
const chatGap = 10;
const chatStep = 2 * (chatHalfHeight + 9) + chatGap;

export function cellAt(canvas, event, people = []) {
  const box = canvas.getBoundingClientRect();
  const u = (event.clientX - box.left) * 900 / box.width;
  const v = (event.clientY - box.top) * 1600 / box.height;
  // 拿起时允许点头和身体，落下时按脚底选格，避免相邻人物挡住空地。
  const person = people.find(t => {
    const [x, y] = xy(t.cell);
    return Math.abs(x - u) < 38 && v > y - 58 && v <= y + 14;
  });
  if (person) return person.cell;
  const x = Math.round((u - px(0)) / DX);
  const y = Math.round((v - py(0)) / DY);
  return x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1;
}

function attract() {
  const game = newGame();
  game.phase = 'home';
  game.towers = [
    { cell: 30, type: 12, rank: 1 }, { cell: 42, type: 5, rank: 1 },
    { cell: 65, type: 13, rank: 0 }, { cell: 88, type: 11, rank: 1 },
  ];
  game.fight = { path, units: [], notes: [], effects: [], time: 0 };
  return game;
}

// 拐角前后各半格按二次曲线贴合圆弧路面。战斗判定仍使用原来的格子坐标。
function roadPoint({ x, y, d }) {
  const i = Math.round(d);
  const prev = path[i - 1], cell = path[i], next = path[i + 1];
  if (prev !== undefined && next !== undefined && cell - prev !== next - cell) {
    const weight = (.5 - Math.abs(d - i)) ** 2 / 2;
    x += (col(prev) + col(next) - 2 * col(cell)) * weight;
    y += (row(prev) + row(next) - 2 * row(cell)) * weight;
  }
  return [px(x), py(y)];
}

// 在头顶和已占气泡的四边找最近的空位。间距包含两侧尖角，仍放不下时跳过这一句。
function bubbleSpot(anchor, placed, speakers, previous) {
  const { x, top, half } = anchor;
  const edge = half + 12;
  const home = Math.max(230, top - 58);
  const xs = [Math.max(edge, Math.min(900 - edge, x)), x - half - 54, x + half + 54];
  const ys = [home, home - chatStep, home + chatStep];
  for (const b of placed) {
    const space = half + b.half + chatGap;
    xs.push(b.x - space, b.x + space);
    ys.push(b.y - chatStep, b.y + chatStep);
  }
  let best, cost = Infinity;
  for (const u of xs) for (const v of ys) {
    // 矮屏只保证画布中间 76% 可见，给上下边缘留出气泡高度。
    if (u < edge || u > 900 - edge || v < 230 || v > 1370) continue;
    if (placed.some(b => Math.abs(u - b.x) < half + b.half + chatGap && Math.abs(v - b.y) < chatStep)) continue;
    let score = Math.abs(u - x) + Math.abs(v - home);
    if (speakers.some(a => Math.abs(u - a.x) < half + 48 && v > a.top - 45 && v < a.foot + 48)) score += 360;
    if (previous) score += .65 * (Math.abs(u - previous.x) + Math.abs(v - previous.y));
    if (score < cost) {
      cost = score;
      best = { x: u, y: v, half };
    }
  }
  return best;
}

export function createScene(canvas, invalidate) {
  const ctx = canvas.getContext('2d');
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
          const d = (m.d + (born - time) * 1.18 + length) % length;
          const [u, v] = roadPoint({ ...position(f, d), d });
          return { id: m.id, x: u, y: v - 26, gap: Math.hypot(u - x, v - y) };
        }).filter(m => m.gap > 50).sort((a, b) => a.gap - b.gap);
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
          return { id: m.id, x, y: y - m.size, broken: m.broken, fallen };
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
    ctx.font = labelFont(size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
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
  const sizeOf = m => m.type === 9 ? 116 : isKid(m.type) ? 56 : 68;
  function person(m, time, calm, reaction) {
    const [x, y] = roadPoint(m);
    const size = sizeOf(m);
    const f = m.face;
    const t = calm || m.stun > time ? 0 : time + .21 * m.id;
    const action = m.acting > time;
    ctx.save();
    const k = reaction ? reaction.age / .16 : 0;
    if (m.hp === 0) ctx.globalAlpha = 1 - k * k;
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
  function status(m, time) {
    const [x, y] = roadPoint(m);
    const size = sizeOf(m) + (m.jump > time ? 14 : 0);
    const top = y - (m.kind === 'bag' ? 41 : size) - 7;
    const width = m.type === 9 ? 90 : 39;
    ctx.fillStyle = '#3a201b';
    ctx.fillRect(x - width / 2, top, width, 8);
    ctx.fillStyle = m.shield > 0 ? '#80dbff' : '#ff6747';
    ctx.fillRect(x - width / 2 + 2, top + 2, (width - 4) * Math.max(0, m.hp / m.max), 4);
    if (m.family) label(x - 23, top, String(m.family), 17, '#fff5a1');
    if (m.kind === 'bag') label(x, top - 17, Math.max(0, Math.ceil(m.arrive - time)) + '秒', 21);
    const status = m.stun > time ? '✦' : m.breath > time ? '！' : m.claim > time ? '赔' : m.silent > time ? '禁'
      : m.jump > time ? '跳' : m.skating > time && m.slow <= time ? '»' : m.kind === 'echo' ? '+1' : '';
    if (status) label(x, top - 17, status, 21);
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
  // 战斗快照共用特效对象，排版只留在画布一侧。退场后停在最后一次看到的位置。
  const chatLayout = new WeakMap();
  function drawChats(chats, f, time) {
    if (!chats.length) return;
    ctx.font = labelFont(chatSize);
    const speakers = chats.map(e => {
      const previous = chatLayout.get(e);
      const cell = e.card?.cell ?? e.cell;
      const ally = cell !== undefined;
      const m = !ally && f?.units.find(unit => unit.id === e.speaker);
      const point = ally ? xy(cell) : m ? roadPoint(m) : previous?.point ?? roadPoint(e);
      const [x, foot] = point;
      const height = ally ? 96 : sizeOf(m || e) + (m?.jump > time ? 14 : 0);
      const half = previous?.half ?? Math.ceil(ctx.measureText(e.text).width / 2) + 17;
      return { e, previous, point, x, foot, top: foot - height, half, ally };
    });
    const placed = [];
    for (const a of speakers) {
      const spot = bubbleSpot(a, placed, speakers, a.previous);
      if (!spot) continue;
      placed.push(spot);
      chatLayout.set(a.e, { ...spot, point: a.point });
      const { x, y, half } = spot;
      const h = chatHalfHeight;
      ctx.fillStyle = a.ally ? '#103e3a' : '#552c2b';
      ctx.strokeStyle = a.ally ? '#8bf5ce' : '#ffbb82';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - half, y - h, half * 2, h * 2, 16);
      else ctx.rect(x - half, y - h, half * 2, h * 2);
      ctx.fill();
      ctx.stroke();
      const pin = Math.max(x - half + 23, Math.min(x + half - 23, a.x));
      const dir = y > a.top + 24 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(pin - 9, y + dir * (h - 2));
      ctx.lineTo(pin + Math.max(-14, Math.min(14, a.x - pin)), y + dir * (h + 9));
      ctx.lineTo(pin + 9, y + dir * (h - 2));
      ctx.stroke();
      ctx.fill();
      label(x, y, a.e.text, chatSize, a.ally ? '#edfff7' : '#fff4cc', null);
    }
  }
  function effect(e, time, calm) {
    const k = (time - e.born) / (e.end - e.born);
    const x = px(e.x), y = py(e.y);
    if (e.kind === 'stamp') {
      const w = Math.min(777, 24 + e.text.length * 24);
      const cx = Math.max(w / 2 + 8, Math.min(892 - w / 2, x));
      const cy = y - 53 - (calm ? 0 : k * 27);
      label(cx, cy, e.text, 24, e.color);
    } else if (!calm && e.kind === 'bloom') {
      ctx.globalAlpha = 1 - k;
      ellipse(x, y - 22, 96 * k, 74 * k, e.color + '44', e.color, 5);
      ctx.globalAlpha = 1;
    } else if (!calm && e.kind === 'wave') {
      ellipse(x, y, 200 * k, 163 * k, null, e.color, 4);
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
      ray(x, y - 58, px(e.ex), py(e.ey) - 29, e.color, calm ? 1 : k);
    }
  }
  function focus({ cell, type }, r) {
    const [x, y] = xy(cell);
    const color = towers[type].color;
    ellipse(x, y, r * DX, r * DY, color + '3b', '#fff9cb', 4);
    ctx.setLineDash([9, 10]);
    ellipse(x, y, r * DX - 8, r * DY - 8, null, color, 3);
    ctx.setLineDash([]);
    ellipse(x, y, 45, 34, '#fff4ae3b', colors[towers[type].cost - 1], 5);
  }

  function selection(cell, occupied) {
    const [x, y] = xy(cell);
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.fillStyle = occupied ? '#ffcc481c' : '#ffc0296b';
    ctx.fillRect(-41, -33, 82, 66);
    ctx.beginPath();
    ctx.rect(-41, -33, 82, 66);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#76421acc';
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffdb59';
    ctx.stroke();
    for (const ax of [-1, 1]) for (const ay of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ax * 25, ay * 33);
      ctx.lineTo(ax * 41, ay * 33);
      ctx.lineTo(ax * 41, ay * 17);
      ctx.strokeStyle = '#ffffe5';
      ctx.stroke();
    }
    if (!occupied) label(0, 0, '＋', 38, '#fffecd', '#955a15');
    ctx.restore();
  }

  function paint(game, ui) {
    const g = game ?? demo;
    const f = game ? current(game) : demo.fight;
    const time = f && game ? f.time : ui.time;
    ctx.clearRect(0, 0, 900, 1600);
    if (g.phase === 'battle') {
      const active = f.defenses.find(t => t.cell === ui.cell);
      if (active) focus(active, active.range);
    }
    const planning = g.phase === 'ready';
    const drag = planning && ui.drag;
    let defenders = f?.defenses ?? g.towers;
    let preview;
    if (drag?.valid) {
      const { rank, materials, moving, target } = drag.plan;
      preview = { ...drag.card, cell: drag.cell, rank };
      defenders = g.towers.filter(t => t !== drag.card && t.cell !== drag.cell);
      if (moving && target) defenders.push({ ...target, cell: drag.card.cell });
      // 松手前保留材料的原位置，射程和星级按合成后的阵容预览。
      const team = [...defenders.filter(t => !materials.includes(t)), preview];
      focus(preview, statsFor(preview, bonuses(team), g.wave, team).range);
      for (const t of materials) {
        const [x, y] = xy(t.cell);
        ellipse(x, y + 10, 43, 21, '#ffdf6455', '#ffed94', 5);
      }
    } else if (planning && !drag) {
      const selected = g.towers.find(t => t.cell === ui.cell);
      if (selected) focus(selected, statsFor(selected, bonuses(g.towers)).range);
    }
    const objects = [];
    if (!game) {
      const length = path.length - 1;
      f.units = Array.from({ length: 6 }, (_, i) => {
        const d = (i * length / 6 + time * 1.18) % length;
        const step = Math.floor(d);
        return { ...position(f, d), d, id: i, type: [0, 10, 4, 11, 7, 12][i],
          face: path[step + 1] < path[step] ? -1 : 1, hp: 1 - .8 * d / length, max: 1 };
      });
    }
    const actions = !game && ui.calm ? [] : casts(game, f, time);
    const poses = new Map(), reactions = new Map();
    for (const action of actions) {
      poses.set(action.cell, action);
      if (ui.calm || action.age < 0 || action.age > .16) continue;
      for (const target of action.targets) {
        // 已劝退的来客只留下短暂的后仰残像，不参与索敌、点选和人数统计。
        const m = target.fallen;
        if (m) objects.push([py(m.y), () => person(m, time, false, action)]);
        else reactions.set(target.id, action);
      }
    }
    for (const t of defenders) {
      const [x, y] = xy(t.cell);
      objects.push([y, () => motion.hero(ctx, t, x, y, time, poses.get(t.cell), ui.calm, !!game)]);
    }
    for (const m of f?.units ?? []) {
      const reaction = reactions.get(m.id);
      objects.push([py(m.y), () => person(m, time, ui.calm, reaction)]);
    }
    for (const n of f?.notes ?? []) label(...roadPoint(n), '检' + n.family, 18);
    objects.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of objects) draw();
    for (const action of actions) castLight(ctx, action, ui.calm, actions.length > 4);
    if (game) for (const m of f?.units ?? []) status(m, time);
    if (drag && drag.cell >= 0) {
      const [x, y] = xy(drag.cell);
      if (drag.valid) {
        selection(drag.cell, true);
        motion.hero(ctx, preview, x, y, time, null, true);
        const { shop, rank, count, target, moving } = drag.plan;
        const cost = shop ? towers[drag.card.type].cost + '块 · ' : '';
        const action = rank > drag.card.rank ? '合成' + starNames[rank] : target ? '交换' : moving ? '调位' : '上阵';
        const excess = count - capacity(g);
        const text = cost + action + (excess > 0 ? ' · 超员' + excess : '');
        ctx.font = labelFont(25);
        const edge = ctx.measureText(text).width / 2 + 10;
        label(Math.max(edge, Math.min(900 - edge, x)), y - 108, text, 25, excess > 0 ? '#ffb595' : '#fff6c4');
      } else {
        ellipse(x, y, 37, 28, '#aa251785', '#ffdfb6', 4);
        label(x, y, '×', 38, '#fff2d5', '#8e2821');
        label(x, y - 82, buildable(drag.cell) ? '无法上阵' : '固定路线', 24, '#fff2d5', '#8e2821');
      }
    } else if (planning && !drag && buildable(ui.cell)) {
      selection(ui.cell, g.towers.some(t => t.cell === ui.cell));
    }
    const chats = [];
    for (const e of f?.effects ?? []) {
      if (e.kind === 'chat') {
        if (chats.length < CHAT_LIMIT) chats.push(e);
      } else if (e.kind !== 'cast') effect(e, time, ui.calm);
    }
    if (game && ui.cursor >= 0) {
      const [x, y] = xy(ui.cursor);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#183c36';
      ctx.strokeRect(x - 42, y - 34, 84, 68);
      ctx.strokeStyle = '#fff494';
      ctx.strokeRect(x - 38, y - 30, 76, 60);
    }
    if (planning) {
      greetings = greetings.filter(e => e.end > time && g.towers.includes(e.card));
      drawChats(greetings.filter(e => e.card !== drag?.card), f, time);
    } else {
      greetings = [];
      drawChats(chats, f, time);
    }
  }
  return { paint, record, current, summon, preview: motion.preview };
}
