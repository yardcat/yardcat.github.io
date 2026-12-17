import { col, row, distance, route, enemies, towers, waves, stops, bonuses, statsFor, interest, payout, difficulties, belongs, isKid, canStartBattle } from './rules.mjs?v=0.4.2';

export const STEP = 1 / 30;
// 表现层晚八帧显示战场，预留起手动作的时间，不推迟实际伤害或下次出手。
export const LEAD_STEPS = 8;
export const AFTERGLOW = .32;
export const CHAT_LIMIT = 3;
export const CHAT_DURATION = 1.5;
const ATTACK_CHAT_CHANCE = .3;
const CHAT_COOLDOWN = 2.4;
const speech = { entry: 0, combat: 1, skill: 2, finale: 3 };
const { path, milestones } = route();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = c => ({ x: col(c), y: row(c) });
const alive = m => m.hp > 0;
const real = m => m.kind === 'person';
const child = m => isKid(m.type);
const boss = m => m.type === 9;
const muted = (f, m) => m.silent > f.time;

export function position(f, d) {
  const i = clamp(Math.floor(d), 0, f.path.length - 1);
  const a = f.path[i], b = f.path[Math.min(i + 1, f.path.length - 1)];
  const k = clamp(d - i, 0, 1);
  return { x: col(a) + (col(b) - col(a)) * k, y: row(a) + (row(b) - row(a)) * k };
}

export function startBattle(game) {
  if (!canStartBattle(game)) return;
  const wave = waves[game.wave];
  const mode = difficulties[game.difficulty - 1];
  const buffs = bonuses(game.towers);
  const defenses = game.towers.map(t => ({
    ...t, ...tile(t.cell), ...statsFor(t, buffs, game.wave, game.towers), off: 0, next: 0, target: -1, combo: 0, casts: 0,
  }));
  game.stats.fullCoverage ||= path.every(cell => defenses.some(t => distance(t.cell, cell) <= t.range));
  const kids = [];
  let family = 0;
  const queue = wave.order.map((type, i) => {
    const spawn = { type, at: i * wave.gap * mode.gap + .5, family: 0 };
    if (isKid(type)) kids.push(spawn);
    if ((type === 2 || type === 3) && kids.length) {
      const kid = kids.shift();
      kid.family = spawn.family = ++family;
    }
    return spawn;
  });
  game.phase = 'battle';
  game.fight = {
    path, milestones, time: 0, nextId: 1, queue, units: [], effects: [], notes: [],
    // 开战锁定利息，本波即时赏金从下一波开始计息。
    nextEclipse: 7, interest: game.wave === waves.length - 1 ? 0 : interest(game.coins), bounty: 0, shasha: 0, danced: 0, defenses, buffs,
  };
}

function spawn(game, type, d = 0, family = 0, kind = 'person') {
  const f = game.fight;
  const factor = kind === 'echo' ? .01 : kind === 'bag' ? .26 : enemies[type].factor;
  const hp = Math.max(1, Math.round(waves[game.wave].hp * difficulties[game.difficulty - 1].health * factor));
  const m = {
    id: f.nextId++, kind, type, family, hp, max: hp, shield: 0, d, ...position(f, d), face: 1,
    stun: 0, slow: 0, marked: 0, silent: 0, claim: 0, acting: 0, singing: 0,
    straight: 0, steps: 0, claimed: false, echoed: false, resist: {}, dance: false,
    ladle: true, shake: f.time + 4, next: f.time + (type === 8 ? 4 : 8), breath: 0,
    phase: 0, stop: 0, skating: 0, jump: 0,
  };
  if (type >= 10) m.next = f.time + [2.4, 2, 3.5, 2.8][type - 10];
  f.units.push(m);
  // 增援和队列来客都从这里入场。同一波的同类只报到一次。
  if (real(m) && !f.spoken?.[type] && say(f, m, enemies[type].line, speech.entry)) {
    (f.spoken ??= {})[type] = true;
  }
  return m;
}

function effect(f, kind, point, color, text = '', dest, span = .48) {
  f.effects.push({
    kind, x: point.x, y: point.y, color, text, ex: dest?.x, ey: dest?.y,
    born: f.time, end: f.time + span,
  });
}

// 台词单独抽取，不改变商店和沙沙暴击的随机序列。
const dialogueRoll = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
export function pickLine(lines, previous) {
  const choices = lines.filter(text => text !== previous);
  return choices[Math.floor(dialogueRoll() * choices.length)];
}

function say(f, m, text, priority = speech.skill) {
  if (!text) return false;
  const speaker = m.id ?? 'tower-' + m.cell;
  const chats = f.effects.filter(e => e.kind === 'chat');
  // 一人只留一句。满屏时优先保留技能提示，普通受击不互相抢话，也不排队补播。
  let replace = chats.find(e => e.speaker === speaker);
  if (!replace && chats.length >= CHAT_LIMIT) {
    replace = chats.reduce((a, b) => (a.priority ?? 0) <= (b.priority ?? 0) ? a : b);
  }
  if (replace) {
    if ((replace.priority ?? 0) >= priority) return false;
    f.effects.splice(f.effects.indexOf(replace), 1);
  }
  f.effects.push({
    kind: 'chat', speaker, priority, text, x: m.x, y: m.y, d: m.d, type: m.type,
    cell: m.cell, born: f.time, end: f.time + CHAT_DURATION,
  });
  if (priority === speech.combat) m.talkAt = f.time + CHAT_COOLDOWN;
  return true;
}

function reply(f, m) {
  if (m.talkAt > f.time) return;
  const lines = enemies[m.type].replies;
  const index = f.replies?.[m.type] ?? 0;
  if (say(f, m, lines[index], speech.combat)) {
    (f.replies ??= {})[m.type] = (index + 1) % lines.length;
  }
}

function attackLine(f, m) {
  if (m.talkAt > f.time || dialogueRoll() >= ATTACK_CHAT_CHANCE) return;
  if (real(m)) {
    say(f, m, enemies[m.type].skillLine, speech.combat);
  } else {
    const text = pickLine(towers[m.type].attacks, m.lastLine);
    if (say(f, m, text, speech.combat)) m.lastLine = text;
  }
}

function interrupt(f, m, seconds) {
  m.shield = 0;
  m.claim = m.breath = m.singing = m.skating = m.jump = 0;
  m.silent = Math.max(m.silent, f.time + seconds);
  for (const item of f.units) if (item.owner === m.id) item.hp = 0;
}

function stop(f, m, seconds) {
  m.stun = Math.max(m.stun, f.time + seconds);
  m.breath = m.jump = m.skating = 0;
}

function freeze(game, m, duration, hard = false) {
  const f = game.fight;
  if (!hard && (m.dance || (m.type === 2 && !muted(f, m)))) return;
  if (hard) stop(f, m, duration);
  else m.slow = Math.max(m.slow, f.time + duration);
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
  if (canAct && m.jump > f.time && type >= 0 && type !== 15) {
    if (!m.dodged) effect(f, 'stamp', m, '#a6fe87', '闪避');
    m.dodged = true;
    return;
  }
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
  const n = Math.max(1, Math.round(damage * (m.marked > f.time ? 1.4 : 1)));
  const loss = Math.max(0, n - m.shield);
  m.shield = Math.max(0, m.shield - n);
  m.hp -= loss;
  if (canAct && (!boss(m) || alive(m))) reply(f, m);
  if (alive(m)) return;
  if (m.kind === 'bag') {
    game.stats.bags++;
    effect(f, 'stamp', m, '#fff4a6', '拦下了！', null, .85);
  } else if (!real(m)) effect(f, 'stamp', m, '#ffdb7b', '✓');
  if (!real(m)) return;
  effect(f, 'stamp', m, '#ffdf70', boss(m) ? '+5 块' : '+1', null, .7);
  const bounty = boss(m) ? 5 : 1;
  game.coins += bounty;
  f.bounty += bounty;
  game.stats.stopped++;
  if (m.type === 5) game.stats.cooks++;
  if (m.type === 7) game.stats.danced = Math.max(game.stats.danced, ++f.danced);
  if (boss(m) && m.sprint !== undefined && f.time - m.sprint <= 5) game.stats.fastBoss = true;
  if (child(m) && m.family) f.notes.push({ family: m.family, d: m.d, x: m.x, y: m.y });
  if (boss(m)) say(f, m, '收到，谢谢沙老师。', speech.finale);
}

function enemySkill(f, m) {
  m.acting = f.time + .75;
}

function disableNearby(f, m, count, duration) {
  const nearby = f.defenses.filter(t => dist(m, t) < 3.5).sort((a, b) => dist(m, a) - dist(m, b));
  if (nearby.length) attackLine(f, m);
  for (const t of nearby.slice(0, count)) {
    t.off = Math.max(t.off, f.time + duration);
    effect(f, 'ray', m, '#ae68db', '', t);
  }
  enemySkill(f, m);
}

function recessSkill(f, m) {
  m.next = f.time + [5, 5.5, 6, 5][m.type - 10];
  enemySkill(f, m);
  if (m.type === 10) {
    m.skating = f.time + 1;
  } else if (m.type === 11) {
    m.jump = f.time + .82;
    m.dodged = false;
  } else if (m.type === 12) {
    const far = f.defenses.filter(t => dist(m, t) <= 4 && t.off <= f.time)
      .sort((a, b) => dist(m, b) - dist(m, a))[0];
    if (!far) { m.next = f.time + .5; return; }
    far.off = f.time + 1.3;
    effect(f, 'plane', m, '#fffbe6', '', far, .38);
  } else {
    for (const n of f.units) {
      if (n === m || !alive(n) || !real(n) || !child(n) || dist(m, n) > 2) continue;
      // 已有更厚的首领护盾时，不用小鼓的上限削弱它。
      n.shield = Math.max(n.shield, Math.min(n.max * .32, n.shield + n.max * .16));
    }
    effect(f, 'wave', m, '#55dfff');
  }
  attackLine(f, m);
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
  if (m.next > f.time) return;
  if (m.type >= 10) return recessSkill(f, m);
  if (m.type < 5 || m.type > 8) return;
  const limit = m.type === 6 ? f.milestones.find(d => d > m.d) : null;
  if (m.type === 6 && (limit === undefined || limit - m.d < 3)) {
    m.next = f.time + 1;
    return;
  }
  m.next = f.time + (m.type === 8 ? (m.hp * 2 < m.max ? 4 : 6) : 8);
  enemySkill(f, m);
  if (m.type === 5) {
    const hurt = f.units.filter(n => real(n) && n !== m && alive(n) && dist(m, n) < 3 && n.hp < n.max);
    if (!hurt.length) return;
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
    return; // 大嗓门在真正喊出声时才触发台词。
  }
  attackLine(f, m);
}

function walk(game, m, dancers) {
  const f = game.fight;
  if (m.kind === 'bag') return;
  const canAct = !muted(f, m) && real(m);
  const nearby = dancers.filter(n => dist(m, n) < 2);
  m.dance = nearby.some(n => n.singing > f.time);
  if (real(m)) special(game, m);
  if (m.stun > f.time || m.claim > f.time || m.breath > f.time || m.throwing > f.time) return;
  let speed = enemies[m.type].speed * difficulties[game.difficulty - 1].speed;
  if (canAct && m.type === 0 && m.straight >= 3) speed *= 2;
  if (canAct && m.skating > f.time && m.slow <= f.time) speed *= 2;
  if (canAct && boss(m) && m.phase > 0) speed *= m.phase === 1 ? 1.16 : 1.52;
  if (nearby.length) speed *= 1.35;
  if (!m.dance && !(canAct && m.type === 2)) {
    if (m.slow > f.time) speed *= .65;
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

function teach(game, t) {
  const f = game.fight;
  if (t.off > f.time || t.next > f.time) return;
  const { type, rank, range, cooldown, power } = t;
  const { frost, flare, poetry, decree, oath } = f.buffs;
  const nearby = f.units.filter(m => alive(m) && dist(t, m) <= range);
  if (!nearby.length) return;
  nearby.sort((a, b) => {
    if ((a.kind === 'bag') !== (b.kind === 'bag')) return a.kind === 'bag' ? -1 : 1;
    if (type === 11) return b.hp - a.hp;
    return b.d - a.d;
  });
  const first = nearby[0];
  t.next = f.time + cooldown;
  if (Math.abs(first.x - t.x) > .15) t.face = Math.sign(first.x - t.x);
  t.casts++;
  // 按出手抽一次，群攻、弹射和额外溅射共用这一句。
  attackLine(f, t);
  const stacks = type === 2 && decree && first.marked > f.time ? decree : 1;
  t.combo = t.target === first.id ? Math.min(t.combo + stacks, 6) : 0;
  t.target = first.id;
  const every = period => t.casts % period === 0;
  let damage = power;
  let targets = [first];
  const around = radius => nearby.filter(m => dist(m, first) <= radius);
  const gust = type === 8 && every(5 - rank);
  const critical = (type === 11 && every(4 - rank)) || (type === 13 && Math.random() < [.3, .4, .5][rank]);
  switch (type) {
    case 0:
    case 14: {
      const dx = first.x - t.x, dy = first.y - t.y;
      const width = (type === 14 ? .7 + rank * .2 : rank ? .94 : .57) * Math.hypot(dx, dy);
      if (type === 14) damage *= 1 + .15 * rank;
      targets = type === 0 && rank === 2 && every(3) ? nearby : nearby.filter(m =>
        (m.x - t.x) * dx + (m.y - t.y) * dy >= 0 &&
        Math.abs((m.x - t.x) * dy - (m.y - t.y) * dx) < width);
      break;
    }
    case 1:
    case 15: targets = nearby; break;
    case 2:
      damage *= 1 + t.combo * (.22 + .1 * rank);
      if (rank === 2 && t.combo === 6) targets = around(1.25);
      break;
    case 3: targets = nearby.slice(0, 3 + 2 * rank); break;
    case 4: targets = nearby.slice(0, 1 + rank); break;
    case 5: targets = around(1.25 + rank * .4); break;
    case 6:
      if (every(4 - rank)) {
        targets = around(1.4 + rank * .3);
      }
      break;
    case 7:
    case 9: targets = nearby.slice(0, 2 + rank); break;
    case 8: if (gust) targets = nearby.slice(0, 1 + rank); break;
    case 10: targets = nearby.slice(0, rank === 2 ? 3 : 2); break;
    case 11: if (critical) damage *= 2; break;
    case 12:
      targets = around(1.35 + rank * .4);
      if (rank === 2 && every(3)) damage *= 1.5;
      break;
    case 13:
      if (critical) damage *= 2 + rank * .5;
      break;
  }

  // 羁绊按出手次数计数，穿透、弹射和溅射不会递归触发。先记录落点，再处理击退。
  const impact = { x: first.x, y: first.y };
  const splash = flare && belongs(type, 'flare') && every(flare) ? f.units.filter(m => alive(m) && dist(impact, m) <= 1.25) : null;
  if (frost && belongs(type, 'frost') && every(frost)) {
    freeze(game, first, .5, true);
    effect(f, 'bloom', first, '#9aefff');
  }
  // 一个动作只挥动一次，保留每个受击点（包括被击退或已退场的来客）。
  const hits = [];
  for (const m of targets) {
    if (!alive(m)) continue;
    const shielded = m.shield > 0;
    let amount = damage;
    if (poetry && type === 0 && m.slow > f.time) amount *= 1 + poetry / 100;
    if (oath && belongs(type, 'oath') && (boss(m) || m.shield > 0)) amount *= 1 + oath / 100;
    if (type === 1) {
      freeze(game, m, 1.5 + rank * .5);
      if (rank && every(5 - rank)) freeze(game, m, rank === 1 ? .5 : .8, true);
    }
    if (type === 3 && rank === 2 && !m.shield) amount *= 1.5;
    if (type === 4) m.marked = f.time + 3;
    if (type === 5 || (type === 3 && rank) || (critical && rank === 2)) m.shield = 0;
    if (type === 5 && rank === 2) interrupt(f, m, 1);
    if (type === 7 && every(4 - rank)) freeze(game, m, .6 + rank * .1, true);
    if (type === 9 && (m.stun > f.time || m.slow > f.time)) amount *= [1.3, 1.5, 1.8][rank];
    if (type === 10 && every(5 - rank)) interrupt(f, m, 1 + rank * .5);
    if (type === 14 && rank === 2 && every(3)) freeze(game, m, .5, true);
    if (type === 15 && rank && every(5 - rank)) interrupt(f, m, .5 + rank * .5);
    const dodging = m.jump > f.time && type !== 15;
    hit(game, m, amount, type);
    if (dodging) continue;
    hits.push({
      x: m.x, y: m.y, d: m.d, id: m.id, size: m.kind === 'bag' ? 18 : boss(m) ? 51 : 30,
      broken: shielded && !m.shield,
      fallen: alive(m) ? undefined : { type: m.type, kind: m.kind, face: m.face },
    });
    if (gust && real(m) && alive(m)) {
      m.d = Math.max(0, m.d - (1 + rank * .5));
      Object.assign(m, position(f, m.d));
    }
  }
  if (hits.length) {
    const empowered = critical || gust || (type === 1 && rank > 0 && every(5 - rank))
      || ((type === 12 || type === 14) && rank === 2 && every(3)) || (type === 15 && rank > 0 && every(5 - rank))
      || (type === 6 && every(4 - rank)) || (type === 2 && t.combo === 6)
      || (type === 0 && rank === 2 && every(3)) || (type === 7 && every(4 - rank)) || (type === 10 && every(5 - rank));
    f.effects.push({
      kind: 'cast', type, rank, cell: t.cell, face: t.face, hits, empowered, cooldown,
      born: f.time, end: f.time + AFTERGLOW,
    });
  }
  if (splash) {
    effect(f, 'bloom', impact, '#ffbe4f');
    for (const m of splash) hit(game, m, damage * .4, type);
  }
}

function finish(game) {
  if (!game.minutes) game.phase = 'lost';
  else if (game.wave === waves.length - 1) game.phase = 'won';
  else {
    game.coins += payout(game);
    if (game.fight.buffs.scheme) game.discount = true;
    game.wave++;
    game.phase = 'ready';
  }
  game.fight = null;
}

// 定步长让倍速、后台暂停与恢复存档都经过相同的伤害和计时判定。
export function step(game) {
  const f = game.fight;
  f.time += STEP;
  f.effects = f.effects.filter(e => e.end > f.time);
  if (f.finishAt) {
    if (f.time >= f.finishAt) finish(game);
    return;
  }
  while (f.queue.length && f.queue[0].at <= f.time) {
    const event = f.queue.shift();
    spawn(game, event.type, 0, event.family);
  }
  if (f.buffs.eclipse && f.time >= f.nextEclipse) {
    f.nextEclipse += f.buffs.eclipse;
    for (const m of f.units.slice()) {
      if (!real(m) || !alive(m)) continue;
      freeze(game, m, boss(m) ? .5 : 1, true);
      effect(f, 'bloom', m, '#c8beff');
    }
    say(f, f.defenses.find(t => t.type === 9), '双月同辉');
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
  // 收住最后一击的余光，再切回商店或结算页。
  if (!f.queue.length && !f.units.length) f.finishAt = f.time + LEAD_STEPS * STEP + AFTERGLOW;
}
