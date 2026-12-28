import { LANES, DIRECTIONS, adjacent, covers, opposite, schedule, points, countEnemies, enemyHealth } from './rules.mjs?v=1.4.0';

// 固定战斗步长，暂停、帧率和倍速都不改变某次出招落在哪一刻。
export const FPS = 20;
const ticks = seconds => Math.round(seconds * FPS);
export const FLIGHT_TICKS = ticks(0.2);
// 特效只记触发时的位置，避免追着已转向、被击退或退场的敌人跑。
const point = ({ id, lane, progress }) => ({ id, lane, progress });
const pct = n => n / 100;
const playable = s => s.phase === 'ready' || s.phase === 'battle';
const inField = e => e.hp > 0 && e.progress >= 0;
const at = (s, lane) => s.party.find(h => h.lane === lane);
const number = (s, k) => (s.books[k] || 0) * s.config.books[k].value;
const effect = (s, id, key) => {
  const h = s.party.find(h => h.id === id);
  const path = h && s.config.heroes[id].paths[h.path];
  return path?.effect === key ? path.value : 0;
};
const validLane = i => Number.isInteger(i) && i >= 0 && i < LANES.length;
export const level = h => h.path != null ? 3 : h.up ? 2 : 1;
export const cost = s => s.party.length ? s.config.economy.hire : 0;
export const difficulty = s => s.config.difficulties[s.diff];
export const swapLimit = s => s.wave % 5 === 0 && difficulty(s).lock ? 0 : difficulty(s).swaps;
export const power = (s, h) => s.config.heroes[h.id].power * (h.up ? 1 + pct(s.config.combat.boost) : 1);
export const isBoss = (s, e) => !!s.config.enemies[e.kind].boss;
export function skillActive(s, e) {
  const skill = s.config.enemies[e.kind].skill;
  if (!skill?.duration) return false;
  const period = ticks(skill.period);
  return e.age >= period && e.age % period < ticks(skill.duration);
}
export const pending = s => s.plan.slice(s.batch);
export const crossed = (s, lane) => !!at(s, (lane + 1) % 8) && !!at(s, (lane + 7) % 8);

// 已出兵的批次改用战场上的实际方位，逐风使转向、双影分身和援兵也要算进去。
export function remainingByLane(s) {
  const counts = LANES.map(() => 0);
  for (const e of s.foes) if (e.hp > 0) counts[e.lane]++;
  for (const group of pending(s)) {
    for (const key of group.lanes) counts[LANES.indexOf(key)] += group.each;
  }
  return counts;
}

export const uncovered = (s, counts = remainingByLane(s)) =>
  LANES.filter((key, lane) => counts[lane] && !s.party.some(h => covers(h.lane, lane)));

function random(s) {
  s.random = (Math.imul(1664525, s.random) + 1013904223) >>> 0;
  return s.random / 4294967296;
}

function candidates(s) {
  const ids = Object.keys(s.config.heroes).filter(id => !s.party.some(h => h.id === id));
  const pool = [];
  while (ids.length && pool.length < 3) pool.push(...ids.splice(Math.floor(random(s) * ids.length), 1));
  return pool;
}

function offer(s) {
  const books = s.config.books;
  let pool = Object.keys(books).filter(id => {
    const b = books[id];
    return b.weight > 0 && (s.books[id] || 0) < b.limit && (!b.needs || s.party.some(h => h.id === b.needs));
  });
  const cards = [];
  for (let i = 0; i < 3; i++) {
    const options = i === 0 ? pool.filter(id => !books[id].needs) : pool;
    let draw = random(s) * options.reduce((n, id) => n + books[id].weight, 0);
    const id = options.find(id => (draw -= books[id].weight) < 0) || 'heal';
    cards.push(id);
    pool = pool.filter(key => key !== id);
  }
  return cards;
}

function prepare(s) {
  s.phase = 'ready';
  s.plan = schedule(s.config, s.diff, s.wave);
  s.pool = candidates(s);
  s.batch = s.elapsed = s.killed = s.leaked = s.waveLinks = s.shield = 0;
  s.foes = [];
  s.shots = [];
  s.flames = [];
  s.links = Array(8).fill(0);
  s.moves = swapLimit(s);
  s.blocks = effect(s, 'shaolin', 'block');
  s.aim = null;
  s.choices = [];
  for (const h of s.party) {
    h.ready = h.swings = h.boost = 0;
  }
}

export function createRun(config, diff, seed, wave = 1) {
  const life = config.difficulties[diff].life;
  const s = {
    config, diff, seed, random: seed >>> 0, wave, life, gold: config.economy.start,
    party: [], books: {}, ticks: 0, serial: 0, cleared: wave - 1, combo: 0,
    totalKills: 0, losses: [], reward: 0,
  };
  prepare(s);
  return s;
}

export function choose(s, op, key = null, value = null) {
  const { config } = s;
  const { economy } = config;
  const h = s.party.find(unit => unit.id === key);
  if (op === 'book') {
    if (s.phase !== 'book' || !s.choices.includes(key)) return false;
    if (key === 'heal') s.life = Math.min(difficulty(s).life, s.life + config.combat.heal);
    else s.books[key] = (s.books[key] || 0) + 1;
    s.wave++;
    prepare(s);
    return true;
  }
  if (!playable(s)) return false;
  switch (op) {
    case 'hire': {
      if (h || !s.pool.includes(key) || !validLane(value) || at(s, value)
        || s.party.length >= economy.slots || s.gold < cost(s)) return false;
      s.gold -= cost(s);
      s.party.push({ id: key, lane: value, up: false, path: null, ready: 0, swings: 0, boost: 0, damage: 0 });
      s.pool = s.party.length === 1 ? candidates(s) : s.pool.filter(id => id !== key);
      return true;
    }
    case 'move': {
      if (!h || !validLane(value) || value === h.lane || (s.phase === 'battle' && !s.moves)) return false;
      const other = at(s, value);
      if (other) other.lane = h.lane;
      h.lane = value;
      if (s.phase === 'battle') {
        if (s.moves === swapLimit(s)) {
          h.boost = number(s, 'move');
          if (other) other.boost = h.boost;
        }
        s.moves--;
      }
      return true;
    }
    case 'star':
      if (!h || h.up || s.gold < economy.second) return false;
      s.gold -= economy.second;
      h.up = true;
      return true;
    case 'path':
      if (!h || !h.up || h.path != null || (value !== 0 && value !== 1) || s.gold < economy.third) return false;
      h.path = value;
      s.gold -= economy.third;
      if (key === 'shaolin') s.blocks = effect(s, 'shaolin', 'block');
      return true;
    case 'start':
      if (s.phase !== 'ready' || !s.party.length) return false;
      s.phase = 'battle';
      s.shield = number(s, 'shield');
      if (s.party.some(p => p.id === 'emei') && !effect(s, 'emei', 'haste')) {
        s.shield += effect(s, 'emei', 'lotus') || 25;
      }
      return true;
    default: return false;
  }
}

export function previewPlacement(s, op, id, lane) {
  if (op !== 'hire' && op !== 'move') return s;
  // 招募和换位只会改写侠客及战局顶层字段。沿用确认时的限制，只把试排的站位交给画面。
  const draft = { ...s, party: s.party.map(h => ({ ...h })) };
  return choose(draft, op, id, lane) ? { ...s, party: draft.party } : s;
}

function spawn(s, kind, lane, index = 0, summoned = false) {
  const unit = s.config.enemies[kind];
  const hp = enemyHealth(s.config, s.diff, s.wave, unit);
  const e = {
    id: ++s.serial, kind, lane, hp, max: hp, progress: -index * 0.026, summoned,
    age: 0, armorOff: 0, slow: 0, poison: 0, nextPoison: 0, stacks: 0, marks: {}, stage: 0,
    strike: 0, shot: 0, twin: false, shadow: false, eta: ticks(unit.seconds) / difficulty(s).speed,
  };
  s.foes.push(e);
  return e;
}

function hurt(s, e, amount, emit) {
  const blocked = Math.min(s.shield, amount);
  s.shield -= blocked;
  const loss = Math.min(s.life, amount - blocked);
  s.life -= loss;
  if (loss) {
    s.losses.unshift({ wave: s.wave, lane: e.lane, name: s.config.enemies[e.kind].name, loss });
    s.losses.length = Math.min(s.losses.length, 3);
  }
  emit?.('hurt', { loss, blocked, lane: e.lane });
}

function poison(s, e) {
  // 连续命中只延长持续时间，避免每次飞镖都把下一跳毒伤推迟。
  if (!e.stacks) e.nextPoison = s.elapsed + FPS;
  e.stacks = Math.min(3, e.stacks + 1);
  e.poison = s.elapsed + ticks(4);
}

function damage(s, e, value, h, emit, source = 'direct', from = null) {
  if (e.hp <= 0) return;
  const dealt = Math.min(e.hp, Math.max(1, Math.round(value)));
  e.hp -= dealt;
  if (h) {
    h.damage += dealt;
    emit?.('hit', { id: h.id, hit: point(e), source, value: dealt, from: from && point(from) });
  }
  if (e.hp > 0) return;
  emit?.('defeat', { hit: point(e), boss: isBoss(s, e) });
  if (e.twin && s.foes.some(f => f !== e && f.twin && f.hp > 0)) return;
  if (!e.summoned) s.killed++;
  s.totalKills++;
  const spread = e.stacks && effect(s, 'tang', 'spread');
  if (spread) s.foes.filter(f => inField(f) && f.lane === e.lane)
    .sort((a, b) => Math.abs(e.progress - a.progress) - Math.abs(e.progress - b.progress))
    .slice(0, spread).forEach(f => {
      poison(s, f);
      emit?.('spread', { from: point(e), hit: point(f) });
    });
}

function link(s, e, h, origin, emit) {
  if (!adjacent(e.lane, origin)) return;
  const lane = e.lane;
  const side = origin === (lane + 1) % 8 ? 1 : 0;
  const other = e.marks[1 - side];
  e.marks[side] = { tick: s.elapsed, id: h.id };
  if (!other || other.id === h.id || s.links[lane] > s.elapsed || !crossed(s, lane)
    || s.elapsed - other.tick > ticks(s.config.combat.window)) return;
  const { cooldown, combo } = s.config.combat;
  const count = 3 + (s.waveLinks ? 0 : number(s, 'flock'));
  s.links[lane] = s.elapsed + Math.max(1, ticks(cooldown - number(s, 'link')));
  s.waveLinks++;
  s.combo++;
  e.marks = {};
  const victims = s.foes.filter(f => f.lane === lane && inField(f)).slice(0, count);
  for (const f of victims) damage(s, f, combo, null, emit);
  emit?.('link', {
    lane, hit: point(e), hits: victims.map(point),
    wings: side ? [other.id, h.id] : [h.id, other.id],
  });
}

function impact(s, shot, emit) {
  const { target, h, origin, value, fx, n } = shot;
  if (!inField(target)) return;
  if (h.id === 'tang') poison(s, target);
  damage(s, target, value, h, emit);
  link(s, target, h, origin, emit);
  if (fx === 'burst' && target.stacks >= 3 && target.hp > 0) {
    target.stacks = target.poison = 0;
    damage(s, target, n, h, emit, 'burst');
  }
  const echo = h.id === 'wudang' && number(s, 'echo');
  if (echo) {
    const next = s.foes.find(e => e !== target && inField(e) && e.lane === target.lane);
    if (next) damage(s, next, value * pct(echo), h, emit, 'echo', target);
  }
}

const priority = (s, e) => e.kind === 'iron' || isBoss(s, e);

// 起手时只预览朝向，真正出手仍按当时的敌阵重新选目标。
export function attackTargets(s, h) {
  const one = s.config.heroes[h.id].paths[h.path]?.effect === 'one';
  const targets = s.foes.filter(e => inField(e) && covers(h.lane, e.lane));
  return targets.sort((a, b) => (one && Number(priority(s, b)) - Number(priority(s, a)))
    || a.eta - b.eta || Number(b.lane === h.lane) - Number(a.lane === h.lane));
}

function attack(s, h, emit) {
  const { config } = s;
  const info = config.heroes[h.id];
  const path = info.paths[h.path];
  const fx = path?.effect;
  const n = path?.value;
  const targets = attackTargets(s, h);
  if (!targets.length) return;
  const first = targets[0];
  const line = targets.filter(e => e.lane === first.lane).sort((a, b) => b.progress - a.progress);
  const speed = s.party.some(p => p.id === 'emei' && adjacent(h.lane, p.lane)) ? effect(s, 'emei', 'haste') : 0;
  h.ready = s.elapsed + Math.max(1, ticks(info.interval * (1 - pct(speed))));
  h.swings++;
  const base = power(s, h) * (1 + pct(h.boost));
  h.boost = 0;
  const struck = [];
  const third = h.swings % 3 === 0;
  function strike(e, multiplier = 1, blades = 1) {
    if (!e || e.hp <= 0) return;
    const side = h.lane === e.lane ? 1 : pct(config.combat.wing + number(s, 'reach'));
    const unit = config.enemies[e.kind];
    const armor = e.armorOff > s.elapsed || fx === 'one' ? 0 :
      e.kind === 'armor' && skillActive(s, e) ? unit.skill.guard : unit.armor;
    const extra = (1 + pct(priority(s, e) ? number(s, 'boss') : 0)) *
      (1 + pct(e.slow > s.elapsed ? effect(s, 'beggar', 'bind') : 0));
    const value = base * side * multiplier * (1 - pct(armor)) * extra;
    if (emit) struck.push(point(e));
    // 远程招式在出手时锁定伤害与原阵位，飞行途中换位、升星都不改写旧招。
    const shot = { target: e, origin: h.lane, h, fx, n, value, blades, due: s.elapsed + FLIGHT_TICKS };
    if (['wudang', 'tang', 'emei'].includes(h.id)) s.shots.push(shot);
    else impact(s, shot, emit);
  }
  switch (h.id) {
    case 'shaolin': {
      const quake = fx === 'quake' && third;
      for (const e of quake ? targets : line.slice(0, info.hits)) {
        if (quake) e.armorOff = s.elapsed + ticks(n);
        strike(e);
      }
      break;
    }
    case 'wudang':
      if (fx === 'rain') {
        const shots = [...targets, ...targets].slice(0, n);
        for (const e of targets) {
          const hits = shots.filter(x => x === e).length;
          if (hits) strike(e, hits, hits);
        }
      } else if (fx === 'one') strike(first, info.hits * (1 + pct(n)));
      else strike(first, info.hits, info.hits);
      break;
    case 'beggar':
      strike(first);
      for (const e of fx === 'bind' ? line.slice(0, 3) : [first]) e.slow = s.elapsed + ticks(2);
      if (fx === 'push' && third) {
        for (const e of line.filter(e => !isBoss(s, e)).slice(0, 3)) {
          const from = point(e);
          e.progress = Math.max(0, e.progress - pct(n));
          if (e.hp > 0 && e.progress < from.progress) emit?.('push', { from, hit: point(e) });
        }
      }
      break;
    case 'spear':
      if (fx === 'thrust') {
        strike(line[0], n);
        if (!line[0].hp) strike(line.find(e => e.hp > 0), n);
      } else {
        for (const e of line.slice(0, info.hits)) strike(e);
        if (fx === 'flame') s.flames[first.lane] = s.elapsed + ticks(3);
      }
      break;
    default: strike(first);
  }
  // 一次横扫、贯穿或剑雨只起一次手，命中反馈由各目标实际扣血时单独发出。
  const move = !third && (fx === 'quake' || fx === 'push') ? null : fx;
  if (struck.length) emit('strike', {
    id: h.id, art: info.art, lane: h.lane, hits: struck, fx: move, interval: h.ready - s.elapsed,
  });
}

function bossSkill(s, e, emit) {
  const ratio = e.hp / e.max;
  const { name, skill } = s.config.enemies[e.kind];
  const warn = (message, lane) => emit?.('warn', { message, lane });
  if (e.kind === 'banner' && e.age % ticks(skill.period) === 0) warn('挥旗 · ' + DIRECTIONS[e.lane] + '路加速', e.lane);
  if (e.kind === 'armor' && e.age % ticks(skill.period) === 0) warn(name + '披甲，减伤 ' + skill.guard + '%', e.lane);
  if (e.kind === 'wind') {
    if (!e.stage && ratio <= pct(skill.trigger)) {
      e.stage = e.age + ticks(skill.windup);
      warn(name + '将转向' + DIRECTIONS[opposite(e.lane)] + '路', opposite(e.lane));
    } else if (e.age === e.stage) {
      const from = point(e);
      e.lane = opposite(e.lane);
      e.marks = {};
      e.stage = -1;
      emit?.('shift', { from, hit: point(e) });
    }
  }
  if (e.kind === 'bow') {
    if (e.age % ticks(skill.period) === 0) {
      const lane = Math.floor(random(s) * 8);
      s.aim = { lane, due: s.elapsed + ticks(skill.windup) };
      warn(DIRECTIONS[lane] + '路火矢，正面布防可拦截', lane);
    }
    if (s.aim && s.elapsed >= s.aim.due) {
      const blocked = !!at(s, s.aim.lane);
      emit?.('arrow', { lane: s.aim.lane, blocked });
      if (!blocked) hurt(s, { ...e, lane: s.aim.lane }, skill.fire, emit);
      else warn('火矢已拦下', s.aim.lane);
      s.aim = null;
    }
  }
  if (e.kind === 'twin' && !e.twin && ratio <= pct(skill.trigger)) {
    const twin = spawn(s, 'twin', opposite(e.lane));
    e.hp = twin.hp = Math.ceil(e.max * pct(skill.inherit));
    e.max = twin.max = e.hp;
    e.twin = twin.twin = true;
    twin.shadow = true;
    twin.progress = e.progress;
    twin.eta = e.eta;
    emit?.('split', { from: point(e), hit: point(twin) });
    warn('双影分身，两路同时来袭', twin.lane);
  }
  if (e.kind === 'king') {
    if (!e.stage && ratio <= pct(skill.trigger)) {
      e.stage = 1;
      const guard = spawn(s, 'iron', e.lane, 0, true);
      emit?.('summon', { from: point(e), hits: [point(guard)] });
      warn('铁面卫护驾', e.lane);
    }
    if (e.stage === 1 && ratio <= pct(skill.flank)) {
      e.stage = 2;
      const riders = [1, 7].map(offset => spawn(s, 'rider', (e.lane + offset) % 8, 0, true));
      emit?.('summon', { from: point(e), hits: riders.map(point) });
      warn('两翼骑兵突袭', e.lane);
    }
  }
}

function march(s, emit) {
  const drums = new Set(), banners = new Set();
  for (const e of s.foes) {
    e.age++;
    if (!inField(e)) continue;
    if (e.kind === 'drum') drums.add(e.lane);
    if (e.kind === 'banner' && skillActive(s, e)) banners.add(e.lane);
  }
  for (const e of s.foes.slice()) {
    const def = s.config.enemies[e.kind];
    if (def.boss) bossSkill(s, e, emit);
    if (e.kind === 'archer' && e.progress >= 0.5 && !e.shot) e.shot = e.age + ticks(def.skill.windup);
    if (e.shot === e.age) hurt(s, e, def.skill.fire, emit);
    const speed = difficulty(s).speed * (e.slow > s.elapsed ? def.boss ? 0.85 : 0.7 : 1)
      * (drums.has(e.lane) && e.kind !== 'drum' ? 1 + pct(s.config.enemies.drum.skill.rally) : 1)
      * (!def.boss && banners.has(e.lane) ? 1 + pct(s.config.enemies.banner.skill.rally) : 1);
    const duration = ticks(def.seconds) / speed;
    if (e.shot <= e.age) e.progress = Math.min(1, e.progress + 1 / duration);
    e.eta = (1 - e.progress) * duration + Math.max(0, e.shot - e.age);
    if (e.progress >= 1) {
      if (def.boss) {
        if (!e.strike || e.age >= e.strike) {
          hurt(s, e, def.damage, emit);
          e.strike = e.age + ticks(2);
        }
      } else {
        const guard = s.party.find(h => h.id === 'shaolin');
        if (s.blocks && guard && e.kind !== 'iron' && covers(guard.lane, e.lane)) {
          s.blocks--;
          emit?.('block', { lane: guard.lane, hit: point(e) });
          emit?.('warn', { lane: e.lane, message: '金钟护关' });
        } else {
          hurt(s, e, def.damage, emit);
          s.leaked++;
        }
        e.hp = 0;
      }
    }
    if (e.stacks && s.elapsed === e.nextPoison) {
      e.nextPoison += FPS;
      damage(s, e, (4 + number(s, 'poison')) * e.stacks, s.party.find(h => h.id === 'tang'), emit, 'poison');
    }
    if (e.poison && s.elapsed >= e.poison) e.stacks = e.poison = 0;
    if (inField(e) && s.elapsed % FPS === 0 && s.flames[e.lane] >= s.elapsed) {
      damage(s, e, effect(s, 'spear', 'flame'), s.party.find(h => h.id === 'spear'), emit, 'fire');
    }
  }
}

function clearWave(s) {
  const { economy } = s.config;
  s.cleared = s.wave;
  s.reward = economy.reward + (s.wave % 5 === 0 ? economy.bounty : 0);
  s.gold += s.reward;
  const repair = (s.shield > 0 ? number(s, 'lamp') : 0) +
    (!s.leaked && effect(s, 'emei', 'lotus') ? 20 : 0);
  s.life = Math.min(difficulty(s).life, s.life + repair);
  s.shield = 0;
  if (s.wave === s.config.waves.length) {
    s.phase = 'won';
  } else if ([2, 4].includes(s.wave % 5)) {
    s.phase = 'book';
    s.choices = offer(s);
  } else {
    s.wave++;
    prepare(s);
  }
}

export function step(s, emit) {
  if (s.phase !== 'battle') return;
  while (s.batch < s.plan.length && ticks(s.plan[s.batch].at) <= s.elapsed) {
    const group = s.plan[s.batch++];
    for (const name of group.lanes) {
      for (let i = 0; i < group.each; i++) spawn(s, group.enemy, LANES.indexOf(name), i);
    }
    emit?.('spawn', group);
  }
  s.ticks++;
  s.elapsed++;
  march(s, emit);
  if (s.life <= 0) {
    s.phase = 'lost';
    return;
  }
  s.foes.sort((a, b) => b.progress - a.progress || a.id - b.id);
  while (s.shots.length && s.shots[0].due <= s.elapsed) impact(s, s.shots.shift(), emit);
  for (const h of s.party) if (s.elapsed >= h.ready) attack(s, h, emit);
  s.foes = s.foes.filter(e => e.hp > 0);
  if (!s.foes.some(e => e.kind === 'bow')) s.aim = null;
  if (!s.foes.length && s.batch === s.plan.length) clearWave(s);
}

export function result(s) {
  const won = s.phase === 'won';
  const ratio = won ? s.life / difficulty(s).life : s.killed / countEnemies(s.plan);
  return {
    version: s.config.version, diff: s.diff, won, cleared: s.cleared, life: s.life,
    score: points(s.config, s.cleared, Math.min(1, ratio)), ticks: s.ticks, combo: s.combo,
    kills: s.totalKills, party: s.party.map(({ id, path, up, damage, lane }) => {
      const hero = s.config.heroes[id];
      return { id, path, up, damage, lane, name: hero.name, move: hero.paths[path]?.name || hero.move, art: hero.art };
    }),
    books: { ...s.books }, losses: s.losses.slice(),
    bookNames: Object.fromEntries(Object.keys(s.books).map(id => [id, s.config.books[id].name])),
  };
}
