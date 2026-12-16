import { col, row, distance, route, towers, enemies, waves, stops } from './rules.mjs?v=1.1.0';

export const STEP = 1 / 30;
const { path, milestones } = route();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = c => ({ x: col(c), y: row(c) });
const alive = m => m.hp > 0;
const real = m => m.kind === 'person';
const child = m => m.type < 2;
const boss = m => m.type === 9;
const muted = (f, m) => f.quiet > f.time || m.silent > f.time;
const active = (f, t) => t.off <= f.time;
const hero = (f, type) => f.defenses.find(t => t.type === type && active(f, t));
const power = rank => [1, 1.4, 2, 1, 1][rank];
const banter = [
  [10, 9, '奶茶给你，别下雨了！'],
  [12, 11, '你冷静一点。', '你先把袖子放下！'],
  [13, 11, '等我算一下……', '已经按回车了！'],
  [10, 12, '先喝口奶茶。', '还有谁没说完？'],
  [13, 9, '再等一百二十秒。', '我等了三个世纪。'],
];

export function position(f, d) {
  const i = clamp(Math.floor(d), 0, f.path.length - 1);
  const a = f.path[i], b = f.path[Math.min(i + 1, f.path.length - 1)];
  const k = clamp(d - i, 0, 1);
  return { x: col(a) + (col(b) - col(a)) * k, y: row(a) + (row(b) - row(a)) * k };
}

export function startBattle(game) {
  if (game.phase !== 'ready') return;
  const wave = waves[game.wave];
  game.stats.fullCoverage ||= path.every(cell => game.towers.some(t => distance(t.cell, cell) <= towers[t.type].range));
  const kids = [];
  let family = 0;
  const queue = wave.order.map((type, i) => {
    const spawn = { type, at: i * wave.gap + .5, family: 0 };
    if (type < 2) kids.push(spawn);
    if ((type === 2 || type === 3) && kids.length) {
      const kid = kids.shift();
      kid.family = spawn.family = ++family;
    }
    return spawn;
  });
  game.phase = 'battle';
  game.fight = {
    path, milestones, time: 0, nextId: 1, queue, units: [], effects: [], notes: [], quiet: 0, party: 0, shasha: 0, danced: 0,
    defenses: game.towers.map(t => ({
      ...t, ...tile(t.cell), off: 0, next: 0, target: -1, combo: 0, rage: 0, casts: 0,
      special: ({ 9: 18, 10: 15, 11: 12, 12: 6 })[t.type] ?? null,
    })),
  };
  const f = game.fight;
  const duo = banter.find(([a, b]) => hero(f, a) && hero(f, b));
  if (duo) {
    say(f, hero(f, duo[0]), duo[2]);
    if (duo[3]) f.reply = { speaker: duo[1], line: duo[3] };
  }
}

export function restoreBattle(game) {
  const f = game.fight;
  const oldPath = f.path;
  const oldStops = f.milestones;
  f.path = path;
  f.milestones = milestones;
  if (oldPath.length === path.length && oldPath.every((cell, i) => cell === path[i])) return;

  // 按各段进度迁移旧战斗，避免越过食堂、广场，或把检讨书和占座包留在旧路上。
  function project(d) {
    const leg = oldStops.findIndex(end => d <= end);
    if (leg < 0) return path.length - 1;
    const start = oldStops[leg - 1] ?? 0;
    const fraction = (d - start) / (oldStops[leg] - start);
    const from = milestones[leg - 1] ?? 0;
    return from + fraction * (milestones[leg] - from);
  }
  for (const item of [...f.units, ...f.notes]) {
    item.d = project(item.d);
    Object.assign(item, position(f, item.d));
    for (const memo of Object.values(item.records ?? {})) {
      if (memo.enter !== undefined) memo.enter = project(memo.enter);
    }
  }
  // 迎战时按塔的顺序复制防御状态，调位后同步以旧塔位为键的技能记录。
  for (const [i, defense] of f.defenses.entries()) {
    const cell = game.towers[i].cell;
    if (defense.cell === cell) continue;
    for (const m of f.units) {
      if (!m.records[defense.cell]) continue;
      m.records[cell] = m.records[defense.cell];
      delete m.records[defense.cell];
    }
    Object.assign(defense, { cell }, tile(cell));
  }
  f.effects = [];
}

function spawn(game, type, d = 0, family = 0, kind = 'person') {
  const f = game.fight;
  const hp = Math.round(waves[game.wave].hp * (kind === 'echo' ? .01 : kind === 'bag' ? .26 : enemies[type].factor));
  const m = {
    id: f.nextId++, kind, type, family, hp, max: hp, shield: 0, d, ...position(f, d), face: 1,
    stun: 0, slow: 0, marked: 0, silent: 0, claim: 0, acting: 0, singing: 0,
    straight: 0, steps: 0, claimed: false, echoed: false, resist: {}, dance: false,
    ladle: true, shake: f.time + 4, next: f.time + (type === 8 ? 4 : 8), breath: 0,
    phase: 0, stop: 0, records: {},
  };
  f.units.push(m);
  return m;
}

function effect(f, kind, point, color, text = '', dest, span = .48) {
  f.effects.push({
    kind, x: point.x, y: point.y, color, text, ex: dest?.x, ey: dest?.y,
    born: f.time, end: f.time + span,
  });
}

function say(f, m, text) {
  if (f.effects.filter(e => e.kind === 'chat').length < 3) effect(f, 'chat', m, '#fff5c7', text, null, 1.15);
}

function interrupt(f, m, seconds) {
  m.shield = 0;
  m.claim = m.breath = m.singing = 0;
  m.silent = f.time + seconds;
  for (const item of f.units) if (item.owner === m.id) item.hp = 0;
}

function stop(f, m, seconds) {
  m.stun = Math.max(m.stun, f.time + seconds);
  m.breath = 0;
}

function freeze(game, m, duration, hard = false) {
  const f = game.fight;
  if (!hard && (m.dance || (m.type === 2 && !muted(f, m)))) return;
  if (hard) stop(f, m, duration);
  else m.slow = f.time + duration;
  if (m.type === 1 && !m.echoed && real(m) && !muted(f, m)) {
    m.echoed = true;
    for (const offset of [.45, .9]) spawn(game, 1, m.d + offset, 0, 'echo');
    say(f, m, '复读 +1');
  }
}

function hit(game, m, damage, type = -1) {
  if (!alive(m)) return;
  const f = game.fight;
  const canAct = real(m) && !muted(f, m);
  if (canAct && m.type === 3 && !m.claimed) {
    m.claimed = true;
    m.claim = f.time + 3;
    say(f, m, enemies[3].line);
  }
  if (canAct && m.claim > f.time) {
    m.shield = Math.min(m.max, m.shield + damage);
    return;
  }
  if (canAct && m.type === 5 && m.ladle) {
    if (damage >= m.max * .3) game.stats.shaken++;
    m.ladle = false;
    m.acting = f.time + .7;
    damage *= .2;
    say(f, m, '手抖了！');
  }
  if (canAct && m.type === 1 && type >= 0) {
    m.resist[type] = (m.resist[type] ?? 0) + 1;
    if (m.resist[type] % 4 === 0) damage *= .3;
  }
  const serious = hero(f, 13);
  const recorded = serious && m.records[serious.cell]?.inside;
  const n = Math.max(1, Math.round(damage * (m.marked > f.time ? 1.4 : 1) * (recorded ? 1.25 : 1)));
  const loss = Math.max(0, n - m.shield);
  m.shield = Math.max(0, m.shield - n);
  m.hp -= loss;
  if (recorded) m.records[serious.cell].damage += loss;
  if (alive(m)) return;
  if (m.kind === 'bag') {
    game.stats.bags++;
    effect(f, 'stamp', m, '#fff4a6', '拦下了！', null, .85);
  } else effect(f, 'stamp', m, '#ffdb7b', real(m) ? '已阅' : '✓');
  if (!real(m)) return;
  game.stats.stopped++;
  if (m.type === 5) game.stats.cooks++;
  if (m.type === 7) game.stats.danced = Math.max(game.stats.danced, ++f.danced);
  if (boss(m) && m.sprint !== undefined && f.time - m.sprint <= 5) game.stats.fastBoss = true;
  if (child(m) && m.family) f.notes.push({ family: m.family, d: m.d, x: m.x, y: m.y });
  if (boss(m)) say(f, m, '收到，谢谢沙老师。');
}

function enemySkill(f, m) {
  m.acting = f.time + .75;
  const fury = hero(f, 11);
  if (fury && dist(fury, m) <= towers[11].range) fury.rage++;
}

function disableNearby(f, m, count, duration) {
  const nearby = f.defenses.filter(t => dist(m, t) < 3.5).sort((a, b) => dist(m, a) - dist(m, b));
  for (const t of nearby.slice(0, count)) {
    t.off = Math.max(t.off, f.time + duration);
    effect(f, 'ray', m, '#ae68db', '', t);
  }
  enemySkill(f, m);
}

function special(game, m) {
  const f = game.fight;
  if (muted(f, m) || m.stun > f.time) return;
  if (m.type === 5 && f.time >= m.shake) {
    m.ladle = true;
    m.shake += 4;
  }
  if (m.type === 8 && m.breath && f.time >= m.breath) {
    m.breath = 0;
    disableNearby(f, m, 2, 2);
    effect(f, 'wave', m, '#ffb336');
  }
  if (boss(m)) {
    if (m.phase === 0 && m.hp <= m.max * .6) {
      m.phase = 1;
      say(f, m, '@所有人');
      for (const type of [7, 8]) spawn(game, type, Math.max(0, m.d - 1));
      for (const other of f.units) if (real(other) && other !== m) other.shield += other.max * .3;
    }
    if (m.phase === 1 && m.hp <= m.max * .25) {
      m.phase = 2;
      m.sprint = f.time;
      m.next = f.time + 5;
      say(f, m, '对方正在输入…');
    }
    if (m.phase === 2 && f.time >= m.next) {
      m.next = f.time + 5;
      m.hp = Math.min(m.max, m.hp + m.max * .04);
    }
  }
  if (m.next > f.time || m.type < 5 || m.type > 8) return;
  const limit = m.type === 6 ? f.milestones.find(d => d > m.d) : null;
  if (m.type === 6 && (limit === undefined || limit - m.d < 3)) {
    m.next = f.time + 1;
    return;
  }
  m.next = f.time + (m.type === 8 ? (m.hp * 2 < m.max ? 4 : 6) : 8);
  enemySkill(f, m);
  if (m.type === 5) {
    const hurt = f.units.filter(n => real(n) && n !== m && alive(n) && dist(m, n) < 3 && n.hp < n.max);
    for (const n of hurt.slice(0, 2)) {
      n.hp = Math.min(n.max, n.hp + n.max * .16);
      effect(f, 'stamp', n, '#5cff8a', '+');
    }
  } else if (m.type === 6) {
    // 三秒内他自己能走四格多。给包留出抢先量，同时不能越过下一个必经点。
    const bag = spawn(game, 6, Math.min(m.d + 7, limit), 0, 'bag');
    bag.owner = m.id;
    bag.arrive = f.time + 3;
    m.throwing = f.time + 1.5;
    effect(f, 'ray', m, '#ffe3aa', '', bag);
  } else if (m.type === 7) {
    m.singing = f.time + 4;
    effect(f, 'wave', m, '#ff75ae');
  } else {
    m.breath = f.time + 2;
  }
  say(f, m, enemies[m.type].line);
}

function walk(game, m, dancers) {
  const f = game.fight;
  if (m.kind === 'bag') return;
  const canAct = !muted(f, m) && real(m);
  const nearby = dancers.filter(n => dist(m, n) < 2);
  m.dance = nearby.some(n => n.singing > f.time);
  if (real(m)) special(game, m);
  if (m.stun > f.time || m.claim > f.time || m.breath > f.time || m.throwing > f.time) return;
  let speed = enemies[m.type].speed;
  if (canAct && m.type === 0 && m.straight >= 3) speed *= 2;
  if (canAct && boss(m) && m.phase > 0) speed *= m.phase === 1 ? 1.16 : 1.52;
  if (nearby.length) speed *= 1.35;
  if (!m.dance && !(canAct && m.type === 2)) {
    const rain = hero(f, 9);
    if (rain && dist(rain, m) <= towers[9].range) speed *= .55;
    else if (m.slow > f.time) speed *= .65;
  }
  const before = m.d;
  let next = before + STEP * speed;
  const bag = f.units.find(n => n.owner === m.id && alive(n));
  if (bag && f.time >= bag.arrive) {
    if (canAct && next < bag.d) {
      next = bag.d;
      effect(f, 'stamp', bag, '#ff9671', '插队！', null, .85);
    }
    bag.hp = 0;
  }
  for (let i = Math.floor(before) + 1; i <= Math.floor(next) && i < f.path.length; i++) {
    const turn = i + 1 < f.path.length && f.path[i] - f.path[i - 1] !== f.path[i + 1] - f.path[i];
    m.straight = turn ? 0 : m.straight + 1;
    m.steps++;
    if (canAct && turn && m.type === 2) {
      stop(f, m, 1);
      m.acting = f.time + 1;
    }
    if (canAct && m.type === 4) {
      if (turn) m.shield = Math.min(.36 * m.max, m.shield + .12 * m.max);
      if (m.steps % 12 === 0) disableNearby(f, m, 1, 3);
    }
    if (boss(m) && m.stop < 2 && i === f.milestones[m.stop]) {
      m.stop++;
      if (canAct) for (const offset of [1, 2]) spawn(game, 1, Math.max(i - offset, 0));
    }
  }
  m.d = next;
  const pos = position(f, next);
  if (Math.abs(pos.x - m.x) > .001) m.face = Math.sign(pos.x - m.x);
  Object.assign(m, pos);
  if (real(m)) game.stats.distance += next - before;
  if (m.family && !child(m)) {
    const note = f.notes.find(n => n.family === m.family && n.d >= before - .1 && n.d <= next + .1);
    if (note) {
      f.notes.splice(f.notes.indexOf(note), 1);
      game.stats.notes++;
      interrupt(f, m, 3);
      stop(f, m, 3);
      say(f, m, '……是我家孩子？');
      hit(game, m, m.max * .3);
    }
  }
  if (alive(m) && m.d >= f.path.length - 1) {
    m.hp = 0;
    if (!real(m)) return;
    const cost = boss(m) ? 5 : child(m) ? 1 : 2;
    game.minutes = Math.max(0, game.minutes - cost);
    effect(f, 'stamp', m, '#ff5235', '−' + cost + ' 分', null, .9);
  }
}

// 过界判定独立于攻击冷却，否则走得快的小鬼可能在两次攻击中间漏掉整次经过。
function crossing(game, t, m, inside) {
  const f = game.fight;
  const memo = m.records[t.cell] ??= { inside: false, times: 0, damage: 0, saved: 0 };
  if (inside === memo.inside) return;
  memo.inside = inside;
  if (inside) {
    memo.enter = m.d;
    if (t.type === 13 && memo.times > 0 && memo.times <= 2 && memo.saved > 0) {
      hit(game, m, memo.saved, 13);
      effect(f, 'stamp', m, '#8efff8', '讲过了！');
    }
    memo.damage = 0;
  } else {
    memo.saved = memo.damage;
    memo.times++;
    if (memo.times !== 1 || t.type === 13) return;
    const amount = t.type === 9 ? Math.min(6, m.d - memo.enter) : boss(m) ? 2 : 3;
    m.d = Math.max(0, m.d - Math.max(0, amount));
    Object.assign(m, position(f, m.d));
    effect(f, 'stamp', m, '#bafaff', '再讲一次');
  }
}

function cast(game, t, targets) {
  const f = game.fight;
  if (t.type === 11 && t.rage >= 5) {
    t.rage -= 5;
    for (const m of targets) hit(game, m, 95, t.type);
    effect(f, 'wave', t, '#ffaf55');
  }
  if (t.special === null || f.time < t.special) return;
  const period = { 9: 18, 10: 15, 11: 12, 12: 6 }[t.type];
  if (t.type === 12 && !targets.length) return;
  t.special = f.time + period;
  t.casts++;
  if (t.type === 9) {
    for (const m of f.units.slice()) if (real(m)) freeze(game, m, boss(m) ? 1 : 3, true);
  } else if (t.type === 10) f.party = f.time + 5;
  else if (t.type === 11) {
    f.quiet = f.time + 4;
    for (const m of f.units) {
      interrupt(f, m, 4);
      hit(game, m, 78, 11);
    }
  } else {
    const m = targets[0];
    interrupt(f, m, 2);
    if (t.casts % 2 === 0) hit(game, m, m.max * (boss(m) ? .15 : .5), 12);
  }
  say(f, t, ['世界暂停', '今天我请客', '全员禁言', '你再说一遍'][t.type - 9]);
  effect(f, 'wave', t, towers[t.type].color);
}

function teach(game, t) {
  const f = game.fight;
  if (!active(f, t)) return;
  const def = towers[t.type];
  if ([6, 9, 13].includes(t.type)) {
    for (const m of f.units) if (real(m) && alive(m)) crossing(game, t, m, dist(m, t) <= def.range);
  }
  if (t.next > f.time && t.special === null) return;
  const nearby = f.units.filter(m => alive(m) && dist(t, m) <= def.range);
  nearby.sort((a, b) => {
    if ((a.kind === 'bag') !== (b.kind === 'bag')) return a.kind === 'bag' ? -1 : 1;
    if (t.type === 12 && child(a) !== child(b)) return child(a) ? 1 : -1;
    if (t.type === 7 || t.type === 12) return b.hp - a.hp;
    return b.d - a.d;
  });
  if (t.special !== null) cast(game, t, nearby);
  const first = nearby.find(alive);
  if (!first || t.next > f.time) return;
  const happy = hero(f, 10);
  const rate = (happy && happy !== t && distance(happy.cell, t.cell) <= 2 ? 1.3 : 1) * (f.party > f.time ? 1.4 : 1);
  t.next = f.time + def.cooldown / rate;
  t.combo = t.target === first.id ? Math.min(t.combo + 1, t.type === 7 ? 8 : 6) : 0;
  t.target = first.id;
  let damage = def.power * power(t.rank) * (1.2 + game.wave * .1);
  if ([2, 7, 12].includes(t.type)) damage *= 1 + t.combo * (t.type === 2 ? .22 : .25);
  let targets = [first];
  if (t.type === 0) {
    const dx = first.x - t.x, dy = first.y - t.y;
    targets = nearby.filter(m => (m.x - t.x) * dx + (m.y - t.y) * dy >= 0
      && Math.abs((m.x - t.x) * dy - (m.y - t.y) * dx) < .57 * Math.hypot(dx, dy));
  } else if ([1, 6, 9].includes(t.type)) {
    targets = nearby;
    effect(f, 'wave', t, def.color);
  } else if (t.type === 5) targets = nearby.filter(m => dist(m, first) < 1.25);
  else if ([3, 8, 10, 11, 13].includes(t.type)) targets = nearby.slice(0, t.type === 3 || t.type === 13 ? 3 : 6);
  let from = t;
  for (const m of targets) {
    if (!alive(m)) continue;
    if ([1, 6, 9].includes(t.type)) freeze(game, m, 1.5);
    if (t.type === 4) m.marked = f.time + 3;
    const bonus = t.type === 8 && m.shield === 0 ? 1.5 : 1;
    if ([5, 8, 10, 11].includes(t.type)) m.shield = 0;
    hit(game, m, damage * bonus, t.type);
    effect(f, 'ray', from, def.color, '', m, .24);
    if ([3, 8, 10, 11].includes(t.type)) from = m;
  }
}

function finish(game) {
  if (!game.minutes) game.phase = 'lost';
  else if (game.wave === waves.length - 1) game.phase = 'won';
  else {
    game.flowers += 1 + (game.wave === 5 ? 2 : 0) + Number(game.towers.some(t => t.type === 10));
    game.wave++;
    game.phase = 'plan';
    game.exchanged = false;
  }
  game.fight = null;
}

// 定步长让倍速、后台暂停与恢复存档都经过相同的伤害和计时判定。
export function step(game) {
  const f = game.fight;
  f.time += STEP;
  f.effects = f.effects.filter(e => e.end > f.time);
  if (f.reply && f.time >= 1.22) {
    say(f, f.defenses.find(t => t.type === f.reply.speaker), f.reply.line);
    f.reply = null;
  }
  while (f.queue.length && f.queue[0].at <= f.time) {
    const event = f.queue.shift();
    const m = spawn(game, event.type, 0, event.family);
    if (!f.spoken?.[m.type]) {
      (f.spoken ??= {})[m.type] = true;
      say(f, m, enemies[m.type].line);
    }
  }
  const dancers = f.units.filter(m => m.type === 7 && !muted(f, m) && m.stun <= f.time);
  for (const m of f.units.slice()) {
    if (alive(m)) walk(game, m, dancers);
    if (!game.minutes) return finish(game);
  }
  for (const t of f.defenses) teach(game, t);
  // 沙沙在门口补一次点名，开局留到辅助牌也有容错。
  if (f.shasha <= f.time) {
    const m = f.units.find(n => alive(n) && real(n) && n.d >= f.path.length - 3.5);
    if (m) {
      f.shasha = f.time + .75;
      effect(f, 'ray', tile(stops[3]), '#fffbc5', '', m);
      hit(game, m, 12 + game.wave * 2);
    }
  }
  f.units = f.units.filter(m => alive(m) && (!m.owner || f.units.some(n => n.id === m.owner && alive(n))));
  if (!f.queue.length && !f.units.length) finish(game);
}
