import { W, H, CELLS, stops, trees, towers, colors, row, col, route, newGame } from './rules.mjs?v=1.0.0';
import { position } from './battle.mjs?v=1.0.0';

const DX = 90, DY = 74;
const px = x => 90 + x * DX;
const py = y => 353 + y * DY;
const xy = cell => [px(col(cell)), py(row(cell))];
const tau = Math.PI * 2;
const held = (i, n) => Math.floor(i) % n;
const pose = (s, seq) => seq[held(s, seq.length)];
const rayColors = ['#fff5ba', '#95fcff', '#f696ff', '#ffb765', '#ff7564'];

export function cellAt(canvas, event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.round(((event.clientX - box.left) / box.width * 900 - px(0)) / DX);
  const y = Math.round(((event.clientY - box.top) / box.height * 1600 - py(0)) / DY);
  return x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1;
}

function attract() {
  const game = newGame();
  game.phase = 'home';
  game.towers = [[12, 3], [31, 7], [42, 2], [56, 1], [67, 8], [77, 5], [89, 6], [93, 11], [106, 0]]
    .map(([cell, type]) => ({ cell, type, rank: type >= 9 ? 4 : type >= 6 ? 3 : 2 }));
  game.fight = { path: [1, 10, 19, 20, 21, 22, 23, 24, 25, 34, 43, 52, 51, 50, 49, 48, 47, 46,
    55, 64, 73, 74, 75, 76, 85, 86, 87, 96, 105, 114], units: [], notes: [], effects: [], time: 0 };
  return game;
}

function roadLayer(path) {
  // 地面与护边离屏绘制，只有路线变化才重画石板和箭头。
  const layer = document.createElement('canvas');
  layer.width = 900;
  layer.height = 1600;
  const c = layer.getContext('2d');
  const points = [[128, 305], ...path.map(xy), [623, 1310]];
  const line = new Path2D();
  line.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [u, v] = points[i + 1];
    line.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2);
  }
  line.lineTo(...points.at(-1));
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [width, ink] of [[68, '#67533583'], [64, '#987148'], [60, '#ffe1a0'], [53, '#d69962'], [50, '#efc38d']]) {
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke(line);
  }
  c.lineCap = 'butt';
  c.lineWidth = 47;
  c.setLineDash([15, 2]);
  c.strokeStyle = '#ffeac287';
  c.stroke(line);
  c.setLineDash([]);
  for (let i = 2; i < points.length - 1; i += 3) {
    const [x, y] = points[i];
    const [u, v] = points[i + 1];
    c.save();
    c.translate((u + x) / 2, (v + y) / 2);
    c.rotate(Math.atan2(v - y, u - x));
    for (const [width, ink] of [[10, '#a36a2f'], [5, '#fff097']]) {
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.stroke(new Path2D('M-6 -11 L5 0 -6 11'));
    }
    c.restore();
  }
  return layer;
}

export function createScene(canvas, invalidate) {
  const ctx = canvas.getContext('2d');
  const sheets = {};
  function need(key) {
    if (!sheets[key]) {
      const img = new Image();
      img.onload = invalidate;
      img.src = './' + key + '.webp?v=1.0.0';
      sheets[key] = img;
    }
    return sheets[key];
  }

  const demo = attract();
  let cached, backdrop;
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
  function structure(i, x, y, h) {
    const sy = [0, 354, 710][Math.floor(i / 4)];
    const sh = [347, 347, 352][Math.floor(i / 4)];
    sprite('towers', [i % 4 * 359, sy, 359, sh, 1448, 1086], x, y, h);
  }
  function hero(type, x, y, time) {
    if (type === 11) {
      gesture(0, pose(time * 7, [0, 1, 2, 0, 1, 2, 3, 3, 4, 2]), x, y, 82);
    } else {
      const i = type > 11 ? type - 10 : type - 9;
      const fr = pose(time * 4, [0, 1, 2, 3, 2, 1]);
      sprite('moods', [fr * 313, i * 313, 313, 313, 1254, 1254], x, y, 83);
    }
  }
  function turret(t, time) {
    const [x, y] = xy(t.cell);
    const isHero = t.type >= 9;
    const h = isHero ? 94 : t.type >= 6 ? 109 : 97;
    ellipse(x, y + 16, 38, 13, '#4a351565', colors[t.rank], 4);
    structure(isHero ? 9 : t.type, x, y + 24, h);
    if (isHero) hero(t.type, x, y - 54, time);
    label(x, y + 19, ['•', '◆', '◆◆', '✦', '★'][t.rank], 18, colors[t.rank]);
    if (t.off > time) label(x, y - 43, '停', 28, '#ffbbbc');
  }
  function person(m, time, calm) {
    const x = px(m.x), y = py(m.y) + 9;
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
    } else if (!calm && e.kind === 'wave') {
      ellipse(x, y, 200 * k, 163 * k, null, e.color, 4);
    } else if (e.kind === 'ray') {
      ray(x, y - 58, px(e.ex), py(e.ey) - 29, e.color, calm ? 1 : k);
    }
  }
  function focus(cell, type, rank) {
    const [x, y] = xy(cell);
    const color = towers[type].color;
    const r = towers[type].range;
    ellipse(x, y, r * DX, r * DY, color + '3b', '#fff9cb', 4);
    ctx.setLineDash([9, 10]);
    ellipse(x, y, r * DX - 8, r * DY - 8, null, color, 3);
    ctx.setLineDash([]);
    ellipse(x, y, 45, 34, '#fff4ae3b', rayColors[rank], 5);
  }

  function paint(game, ui) {
    const g = game ?? demo;
    const f = g.fight;
    const time = f && game ? f.time : ui.time;
    const path = f?.path ?? route(g).path;
    const signature = path.join(',');
    if (signature !== cached) {
      cached = signature;
      backdrop = roadLayer(path);
    }
    ctx.clearRect(0, 0, 900, 1600);
    ctx.drawImage(backdrop, 0, 0);
    if (g.phase === 'battle') {
      const active = f.defenses.find(t => t.cell === ui.cell);
      if (active) focus(active.cell, active.type, active.rank);
    }
    const draft = g.phase === 'draw';
    const planning = ['plan', 'ready', 'draw'].includes(g.phase);
    if (planning) {
      for (let cell = 0; cell < CELLS; cell++) {
        const [x, y] = xy(cell);
        if (g.phase === 'plan') {
          ctx.strokeStyle = '#53492338';
          ctx.lineWidth = 2;
          ctx.strokeRect(x - DX / 2, y - DY / 2, DX, DY);
          if (!path.includes(cell)) ellipse(x, y, 4, 3, '#ffffd7a1');
        }
      }
      const selected = draft ? { ...g.cards[ui.pick], cell: g.picks[ui.pick] } : g.towers.find(t => t.cell === ui.cell);
      if (selected) focus(selected.cell, selected.type, selected.rank);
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
      objects.push([y, () => structure(11, x, y + 25, 91)]);
    }
    for (const c of g.desks) {
      const [x, y] = xy(c);
      objects.push([y, () => structure(10, x, y + 33, 84)]);
    }
    for (const t of f?.defenses ?? g.towers) objects.push([py(row(t.cell)), () => turret(t, ui.calm ? 0 : time)]);
    if (!game) {
      f.units = Array.from({ length: 19 }, (_, i) => {
        const d = (i * 1.52 + time * 1.18) % 29;
        return { ...position(f, d), id: i, type: [0, 1, 4, 0, 7, 3, 2, 8][i % 8],
          face: d > 10 && d < 17 ? -1 : 1, hp: 1 - d / 37, max: 1 };
      });
    }
    for (const m of f?.units ?? []) objects.push([py(m.y), () => person(m, time, ui.calm)]);
    for (const n of f?.notes ?? []) label(px(n.x), py(n.y), '检' + n.family, 18);
    objects.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of objects) draw();
    if (!game && !ui.calm) {
      for (const [i, j] of [[2, 4], [3, 10], [4, 13], [7, 16]]) {
        const [x, y] = xy(g.towers[i].cell);
        const target = f.units.find(m => Math.hypot(px(m.x) - x, py(m.y) - y) < 225);
        if (target) ray(x, y - 56, px(target.x), py(target.y) - 28, towers[g.towers[i].type].color, (time * 1.7 + j * .34) % 1);
      }
    }
    if (planning) {
      for (let i = 0; i < W; i++) label(px(i), 296, String.fromCharCode(65 + i), 22);
      for (let i = 0; i < H; i++) label(23, py(i), String(i + 1), 21);
      for (const [i, c] of stops.entries()) {
        const [x, y] = xy(c);
        label(x, y, ['校门', '食堂', '广场', '车站'][i], 23, '#fff6cb', '#72502a');
      }
      g.picks.forEach((cell, i) => {
        const [x, y] = xy(cell);
        const active = draft && i === ui.pick;
        if (active) turret({ cell, ...g.cards[i] }, time);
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
