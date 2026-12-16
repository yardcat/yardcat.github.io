import { W, H, CELLS, stops, trees, towers, colors, row, col, busy, route, newGame, bonuses, statsFor } from './rules.mjs?v=2.0.0';
import { position } from './battle.mjs?v=2.0.0';
import { strike } from './attack-fx.js?v=2.0.0';

const { path } = route();
// campus-route.webp 的石板路已经铺在底图上。落点、射程与点选共用 900 × 1600 画布上的格距。
const DX = 87.5, DY = 72;
const px = x => 85 + x * DX;
const py = y => 339 + y * DY;
const xy = cell => [px(col(cell)), py(row(cell))];
const tau = Math.PI * 2;
const held = (i, n) => Math.floor(i) % n;
const pose = (s, seq) => seq[held(s, seq.length)];

export function cellAt(canvas, event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.round(((event.clientX - box.left) / box.width * 900 - px(0)) / DX);
  const y = Math.round(((event.clientY - box.top) / box.height * 1600 - py(0)) / DY);
  return x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1;
}

function attract() {
  const game = newGame();
  game.phase = 'home';
  game.towers = [12, 16, 28, 31, 42, 56, 60, 68, 77, 83, 93, 106]
    .map((cell, type) => ({ cell, type, rank: [1, 0, 1, 2, 2, 1, 2, 1, 0, 2, 1, 1][type] }));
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

export function createScene(canvas, invalidate) {
  const ctx = canvas.getContext('2d');
  const sheets = {};
  function need(key) {
    if (!sheets[key]) {
      const img = new Image();
      img.onload = invalidate;
      img.src = './' + key + '.webp?v=' + (key.startsWith('guardians') ? '2.0.0' : '1.0.0');
      sheets[key] = img;
    }
    return sheets[key];
  }

  const demo = attract();
  const chevron = new Path2D('M-6 -11 L5 0 -6 11');
  function directions() {
    for (let i = 1; i < path.length - 1; i += 3) {
      const [x, y] = xy(path[i]);
      const [u, v] = xy(path[i + 1]);
      ctx.save();
      ctx.translate((u + x) / 2, (v + y) / 2);
      ctx.rotate(Math.atan2(v - y, u - x));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#944417bf';
      ctx.stroke(chevron);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fff4b7';
      ctx.stroke(chevron);
      ctx.restore();
    }
  }
  function ellipse(x, y, rx, ry, fill, border, width = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (border) { ctx.lineWidth = width; ctx.strokeStyle = border; ctx.stroke(); }
  }
  function label(x, y, text, size, color = '#fff6c4', edge = '#482914') {
    ctx.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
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
  function prop(i, x, y, h) {
    sprite('towers', [i * 359, 710, 359, 352, 1448, 1086], x, y, h);
  }
  function turret(t, time, calm) {
    const [x, y] = xy(t.cell);
    const { type, rank } = t;
    const color = colors[rank];
    const angle = calm ? 0 : time * 2.1 + type;
    const flash = !calm && t.shot !== undefined ? Math.max(0, 1 - (time - t.shot) / .32) : 0;
    ellipse(x, y + 20, 40, 13, '#35221b66');
    ellipse(x, y + 16, 35, 12, ['#45576c', '#662c91', '#9a371d'][rank], '#542d1a');
    ellipse(x, y + 12, 35, 11, towers[type].color + 'aa', color, 3);
    if (rank || flash) {
      ellipse(x, y + 12, 39 + flash * 6, 14 + flash * 4, null, color, 2);
      for (let i = 0; i < 2 + rank; i++) {
        const a = angle + i * tau / (2 + rank);
        ellipse(x + Math.cos(a) * 34, y - 11 + Math.sin(a) * 18, 3, 4, color);
      }
    }
    const sheet = type < 6 ? 'guardians' : 'guardians-2';
    const lift = calm ? 0 : 1.6 * Math.sin(angle) + 4 * Math.sin(flash * Math.PI);
    sprite(sheet, [type % 3, Math.floor(type % 6 / 3), 1, 1, 3, 2], x, y + 18 - lift, 86 + 6 * rank);
    label(x, y + 21, ['◆', '◆◆', '✦✦✦'][rank], 15, color);
    if (t.off > time) label(x, y - 43, '停', 28, '#ffbbbc');
  }
  function person(m, time, calm) {
    const [x, y] = roadPoint(m);
    const size = m.type === 9 ? 116 : m.type < 2 ? 56 : 68;
    const f = m.face;
    const t = calm || m.stun > time ? 0 : time + .21 * m.id;
    const action = m.acting > time;
    ellipse(x, y, size * .33, 6, '#52321855');
    if (m.kind === 'bag') {
      sprite('visitors', [987, 680, 130, 145, 1122, 1402], x, y, 40);
    } else {
      if (m.kind === 'echo') ctx.globalAlpha = .52;
      if (m.type < 2) gesture(3 + m.type, held(t * 9, 5), x, y, size, f);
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
      ctx.globalAlpha = 1;
    }
    const top = y - (m.kind === 'bag' ? 41 : size) - 7;
    const width = m.type === 9 ? 90 : 39;
    ctx.fillStyle = '#3a201b';
    ctx.fillRect(x - width / 2, top, width, 8);
    ctx.fillStyle = m.shield > 0 ? '#80dbff' : '#ff6747';
    ctx.fillRect(x - width / 2 + 2, top + 2, (width - 4) * Math.max(0, m.hp / m.max), 4);
    if (m.shield > 0) ellipse(x, y - size * .45, size * .47, size * .59, '#6ae7fe28', '#aef8ff');
    if (m.family) label(x - 23, top, String(m.family), 17, '#fff5a1');
    if (m.kind === 'bag') label(x, top - 17, Math.max(0, Math.ceil(m.arrive - time)) + '秒', 21);
    const status = m.stun > time ? '✦' : m.breath > time ? '！' : m.claim > time ? '赔' : m.silent > time ? '禁' : m.kind === 'echo' ? '+1' : '';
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
  function effect(e, time, calm) {
    const k = (time - e.born) / (e.end - e.born);
    const x = px(e.x), y = py(e.y);
    if (e.kind === 'chat' || e.kind === 'stamp') {
      const w = Math.min(777, 24 + e.text.length * 24);
      const cx = Math.max(w / 2 + 8, Math.min(892 - w / 2, x));
      const cy = y - (e.kind === 'chat' ? 104 : 53) - (calm ? 0 : k * 27);
      if (e.kind === 'chat') {
        ctx.fillStyle = '#19352fee';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - 21, w, 42, 17);
        else ctx.rect(cx - w / 2, cy - 21, w, 42);
        ctx.fill();
      }
      label(cx, cy, e.text, 24, e.color);
    } else if (e.kind === 'strike') {
      strike(ctx, x, y - 37, px(e.ex), py(e.ey) - 29, e, k, e.color, calm);
    } else if (!calm && e.kind === 'bloom') {
      ctx.globalAlpha = 1 - k;
      ellipse(x, y - 22, 96 * k, 74 * k, e.color + '44', e.color, 5);
      ctx.globalAlpha = 1;
    } else if (!calm && e.kind === 'wave') {
      ellipse(x, y, 200 * k, 163 * k, null, e.color, 4);
    } else if (e.kind === 'ray') {
      ray(x, y - 58, px(e.ex), py(e.ey) - 29, e.color, calm ? 1 : k);
    }
  }
  function focus({ cell, type, rank }, r) {
    const [x, y] = xy(cell);
    const color = towers[type].color;
    ellipse(x, y, r * DX, r * DY, color + '3b', '#fff9cb', 4);
    ctx.setLineDash([9, 10]);
    ellipse(x, y, r * DX - 8, r * DY - 8, null, color, 3);
    ctx.setLineDash([]);
    ellipse(x, y, 45, 34, '#fff4ae3b', colors[rank], 5);
  }

  function paint(game, ui) {
    const g = game ?? demo;
    const f = g.fight;
    const time = f && game ? f.time : ui.time;
    ctx.clearRect(0, 0, 900, 1600);
    if (g.phase === 'battle') {
      const active = f.defenses.find(t => t.cell === ui.cell);
      if (active) focus(active, active.range);
    }
    const draft = g.phase === 'draw';
    const planning = ['plan', 'ready', 'draw', 'reserve'].includes(g.phase);
    if (planning) {
      directions();
      if (g.phase === 'plan' || ui.placing) {
        ctx.strokeStyle = '#53492338';
        ctx.lineWidth = 2;
        for (let cell = 0; cell < CELLS; cell++) {
          if (busy(g, cell)) continue;
          const [x, y] = xy(cell);
          ctx.strokeRect(x - DX / 2, y - DY / 2, DX, DY);
          ellipse(x, y, 4, 3, '#ffffd7a1');
        }
      }
      const selected = draft ? { ...g.cards[ui.pick], cell: g.picks[ui.pick] } : g.towers.find(t => t.cell === ui.cell);
      if (selected) {
        const team = draft ? [...g.towers, selected] : g.towers;
        focus(selected, statsFor(selected, bonuses(team)).range);
      }
      if (ui.cell >= 0) {
        const [x, y] = xy(ui.cell);
        ctx.strokeStyle = '#fff2a5';
        ctx.lineWidth = 5;
        ctx.strokeRect(x - 43, y - 35, 86, 70);
      }
    }
    const objects = [];
    for (const c of trees) {
      const [x, y] = xy(c);
      objects.push([y, () => prop(3, x, y + 25, 91)]);
    }
    for (const c of g.desks) {
      const [x, y] = xy(c);
      objects.push([y, () => prop(2, x, y + 33, 84)]);
    }
    for (const t of f?.defenses ?? g.towers) objects.push([py(row(t.cell)), () => turret(t, time, ui.calm)]);
    if (!game) {
      const length = path.length - 1;
      f.units = Array.from({ length: 19 }, (_, i) => {
        const d = (i * length / 19 + time * 1.18) % length;
        const step = Math.floor(d);
        return { ...position(f, d), d, id: i, type: [0, 1, 4, 0, 7, 3, 2, 8][i % 8],
          face: path[step + 1] < path[step] ? -1 : 1, hp: 1 - .8 * d / length, max: 1 };
      });
    }
    for (const m of f?.units ?? []) objects.push([py(m.y), () => person(m, time, ui.calm)]);
    for (const n of f?.notes ?? []) label(...roadPoint(n), '检' + n.family, 18);
    objects.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of objects) draw();
    if (!game && !ui.calm) {
      for (const [i, t] of g.towers.entries()) {
        const beat = time * .84 + i * .37;
        const k = (beat % 1) * 2.8;
        if (k > 1) continue;
        const [x, y] = xy(t.cell);
        const target = f.units.find(m => Math.hypot(px(m.x) - x, py(m.y) - y) < 224);
        if (target) strike(ctx, x, y - 37, px(target.x), py(target.y) - 28, t, k, towers[t.type].color, false);
      }
    }
    if (planning) {
      for (let i = 0; i < W; i++) label(px(i), py(0) - DY / 2 - 18, String.fromCharCode(65 + i), 22);
      for (let i = 0; i < H; i++) label(23, py(i), String(i + 1), 21);
      for (const [i, c] of stops.entries()) {
        const [x, y] = xy(c);
        label(x, y, ['校门', '食堂', '广场', '车站'][i], 23, '#fff6cb', '#72502a');
      }
      g.picks.forEach((cell, i) => {
        const [x, y] = xy(cell);
        const active = draft && i === ui.pick;
        if (active) turret({ cell, ...g.cards[i] }, time, ui.calm);
        const cy = active ? y + 14 : y;
        ellipse(x, cy, 27, 27, active ? '#bc3227' : '#173f36', '#ffdf84', 5);
        label(x, cy, String(i + 1), 31);
      });
    }
    for (const e of f?.effects ?? []) effect(e, time, ui.calm);
    if (game && ui.cursor >= 0) {
      const [x, y] = xy(ui.cursor);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#183c36';
      ctx.strokeRect(x - 42, y - 34, 84, 68);
      ctx.strokeStyle = '#fff494';
      ctx.strokeRect(x - 38, y - 30, 76, 60);
    }
  }
  return { paint };
}
