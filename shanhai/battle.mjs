import { COLS, SIZE, rewards, stats } from './rules.mjs?v=1.2.0';

export const col = p => p % COLS;
export const row = p => Math.floor(p / COLS);
export const distance = (a, b) => Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b));
const alive = u => u.hp > 0;
const neighbours = Array.from({ length: SIZE }, (_, p) =>
  [p + 1, p - 1, p - COLS, p + COLS].filter(q => q >= 0 && q < SIZE && distance(q, p) === 1));

function nearest(p, units) {
  return units.filter(alive).sort((a, b) =>
    distance(p, a.p) - distance(p, b.p) || col(a.p) - col(b.p) || row(a.p) - row(b.p));
}

// 按实际走到攻击范围的步数择敌。等长时用目标顺序打破平局，避免追着被围住的怪来回走。
function nextCell(start, blocked, priority) {
  const seen = new Set([start]);
  let layer = [{ p: start, first: start }];
  while (layer.length) {
    let best = Infinity;
    let next = start;
    const queue = [];
    for (const { p, first } of layer) {
      const score = priority(p);
      if (score >= 0 && score < best) {
        best = score;
        next = first;
      }
      if (best < Infinity) continue;
      for (const q of neighbours[p]) {
        if (seen.has(q) || blocked.has(q)) continue;
        seen.add(q);
        queue.push({ p: q, first: p === start ? q : first });
      }
    }
    if (best < Infinity) return next;
    layer = queue;
  }
  return start;
}

function move(u, p, blocked, events) {
  if (u.p === p) return;
  events.push({ type: 'step', id: u.id, from: u.p, to: p });
  blocked.add(p);
  u.p = p;
}

function strike(run, events, source, target, amount, style, count = 1, crit = false) {
  if (!alive(target)) return;
  const hit = Math.max(1, Math.round(amount));
  const event = { type: 'hit', id: source.id, target: target.id, from: source.p, to: target.p,
    amount: hit, style, count, crit };
  events.push(event);
  target.hp = Math.max(0, target.hp - hit);
  if (target.hp) return;
  if (target.kind !== undefined) {
    run.kills++;
    run.qi++;
    event.kill = true;
  } else {
    const info = stats(run, target);
    if (target.revives < info.rebirth) {
      target.revives++;
      target.hp = Math.ceil(info.max / 2);
      event.reborn = true;
    }
  }
}

function attack(run, h, info, targets, events) {
  h.hits++;
  const third = h.hits % 3 === 0;
  const rank = h.rank;
  const sword = h.id === 0;
  const lance = h.id === 1;
  const bow = h.id === 3;
  let count = 1;
  if (sword && rank) count = rank >= 4 ? 4 : 2;
  if (lance && rank) count = targets.length;
  if (bow && rank >= 5) count = 2;
  const main = targets[0];
  for (const target of targets.slice(0, count)) {
    let blows = 1;
    if (sword && rank >= 2 && target === main) blows++;
    if (sword && rank >= 5) blows++;
    if (bow) blows = rank >= 4 ? 5 : Math.min(3, rank + 1);
    if (lance && rank >= 5) blows++;
    if (third && target === main) blows += info.mirror;
    const crit = Math.random() * 100 < info.crit;
    let amount = info.power * blows * (crit ? 2 : 1);
    if (lance && rank >= 2 && target.hp > target.max / 2) amount *= 2;
    if (target.kind >= 2) amount *= 1 + info.dragon / 100;
    strike(run, events, h, target, amount, ['sword', 'lance', 'palm', 'arrow'][h.id], blows, crit);
  }
  if (third && info.frost && alive(main)) main.frozen = true;
  const others = nearest(main.p, run.foes).filter(e => e !== main);
  if (info.thunder && others.length) strike(run, events, main, others[0], info.thunder, 'thunder');
  if (info.fire) {
    for (const e of others) {
      if (distance(main.p, e.p) === 1) strike(run, events, main, e, info.fire, 'fire');
    }
  }
  h.hp = Math.min(info.max, h.hp + info.heal);
}

function advance(run, h, blocked, events) {
  const info = stats(run, h);
  const targets = nearest(h.p, run.foes);
  if (!targets.length) return;
  const ready = targets.filter(e => distance(h.p, e.p) <= info.reach);
  if (ready.length) {
    attack(run, h, info, ready, events);
    return;
  }
  const next = nextCell(h.p, blocked, p => targets.findIndex(e => distance(p, e.p) <= info.reach));
  move(h, next, blocked, events);
}

function invade(run, e, blocked, events) {
  if (e.frozen) {
    e.frozen = false;
    events.push({ type: 'frost', id: e.id, p: e.p });
    return;
  }
  const h = nearest(e.p, run.crew).find(u => distance(u.p, e.p) === 1);
  if (!h) {
    if (!col(e.p)) {
      run.ward = Math.max(0, run.ward - (e.kind >= 2 ? 3 : 1));
      e.hp = 0;
      events.push({ type: 'breach', id: e.id, p: e.p });
    } else if (!blocked.has(e.p - 1)) {
      move(e, e.p - 1, blocked, events);
    }
    return;
  }
  e.hits++;
  const skill = e.hits % 3 === 0;
  const info = stats(run, h);
  const damage = e.power * (e.kind === 1 && skill ? 2 : 1) - info.guard;
  strike(run, events, e, h, damage, ['bite', 'axe', 'breath', 'flame'][e.kind]);
  if (skill && e.kind === 2) {
    for (const u of run.crew.filter(u => u !== h && alive(u))) {
      strike(run, events, e, u, e.power * .55 - stats(run, u).guard, 'breath');
    }
  }
  if (skill && e.kind === 3) e.hp = Math.min(e.max, e.hp + Math.max(1, damage) * 2);
  if (!alive(h)) return;
  let reflect = info.reflect;
  if (h.id === 2 && h.rank >= 2) reflect += info.power * (h.rank >= 5 ? 3 : 1);
  if (reflect) strike(run, events, h, e, reflect, 'palm');
}

function returnPath(run) {
  const active = run.crew.filter(alive);
  const now = run.crew.map(h => h.p);
  const plan = [];
  for (let i = 0; i < SIZE; i++) {
    if (active.every(h => now[h.id] === h.home)) return plan;
    const blocked = new Set(active.map(h => now[h.id]));
    let changed = false;
    for (const h of active) {
      const p = now[h.id];
      if (p === h.home || blocked.has(h.home)) continue;
      const q = nextCell(p, blocked, cell => cell === h.home ? 0 : -1);
      if (q === p) continue;
      now[h.id] = q;
      blocked.add(q);
      changed = true;
    }
    if (!changed) break;
    plan.push(now.slice());
  }
  // 阵位相互占用时退回整队来时的合法步序，不拆开单人轨迹，避免交换位置时穿模。
  return run.steps.slice(0, -1).reverse();
}

function goHome(run, events) {
  if (run.steps.length) {
    const next = run.steps.shift();
    const blocked = new Set();
    for (const h of run.crew.filter(alive)) move(h, next[h.id], blocked, events);
    return;
  }
  for (const h of run.crew) {
    h.p = h.home;
    h.hp = stats(run, h).max;
  }
  if (!run.ward) {
    run.phase = 'lost';
  } else {
    if (!run.drops.length) run.drops = rewards(run);
    run.phase = 'loot';
  }
}

export function startWave(run) {
  if (run.phase !== 'setup') return;
  run.steps = [run.crew.map(h => h.home)];
  run.phase = 'battle';
}

export function step(run) {
  const events = [];
  if (run.phase === 'return') {
    goHome(run, events);
    return events;
  }
  if (run.phase !== 'battle') return events;
  // 预留整拍的起点和终点，后手只能绕行或等待，双方不能同时抢格、迎面换格。
  const blocked = new Set(run.crew.concat(run.foes).filter(alive).map(u => u.p));
  for (const h of run.crew.filter(alive)) advance(run, h, blocked, events);
  for (const e of run.foes) {
    if (e.hp && run.ward) invade(run, e, blocked, events);
  }
  const last = run.steps[run.steps.length - 1];
  if (run.crew.some(h => h.p !== last[h.id])) run.steps.push(run.crew.map(h => h.p));
  if (!run.ward || !run.foes.some(alive)) {
    run.foes = [];
    // 归阵时亮起的法宝就是本波的候选之一，途中离开也保留这一批掉落。
    if (run.ward) run.drops = rewards(run);
    run.steps = returnPath(run);
    run.phase = 'return';
  }
  return events;
}
