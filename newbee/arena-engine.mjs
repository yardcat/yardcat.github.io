import { castMove, enemy, finishExchange, hitEnemy, hitPlayer } from './rules.mjs?v=3.3.0';

export const WIDTH = 1200;
export const HEIGHT = 800;
const edges = { left: 117, right: WIDTH - 125, top: 133, bottom: HEIGHT - 171 };
export const COOLDOWN = { strike: 0.39, skill: 2.6, guard: 2.1, ultimate: 8, heal: 7 };
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const tau = Math.PI * 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

export function destination(x, y) {
  return { x: clamp(x, edges.left, edges.right), y: clamp(y, edges.top, edges.bottom) };
}

function move(actor, dx, dy) {
  actor.x = clamp(actor.x + dx, edges.left, edges.right);
  actor.y = clamp(actor.y + dy, edges.top, edges.bottom);
}

// 所有位置均以场地为坐标系。相机、画面帧率和屏幕分辨率不会影响弹速或命中范围。
export function createField(s, narrow) {
  const fight = s.fight;
  let foe = enemy(s);
  const major = ['dragon', 'practice', 'trial', 'lord'].includes(fight.kind);
  const radius = foe.art === 'dragon' ? 48 : major ? 38 : 30;
  const hero = { x: narrow ? 681 : 768, y: narrow ? 492 : 442, dir: -1, r: 10, flash: 0 };
  const boss = { x: narrow ? 515 : 398, y: narrow ? 256 : 328, dir: 1, r: radius, flash: 0, art: foe.art };
  const cd = { strike: 0.35, guard: fight.rest ? COOLDOWN.guard : 0, skill: 0, ultimate: 0, heal: 0 };
  const input = { x: 0, y: 0, target: null, aim: null };
  const shots = [];
  const warnings = [];
  const effects = [];
  const field = {
    hero, boss, cd, input, shots, warnings, effects, foe, auto: true, time: 0, result: null,
    hits: 0, dodging: 0, invulnerable: 0, stride: 0, moving: false, rage: false,
    note: '', noteUntil: 0, cast, step, say, snapshot,
  };
  let volley = 0.72;
  let guard = 0;
  let dash;
  let rush;
  let trail = 0;
  let waveTime = 0;
  let waveCount = 0;
  let waveAngle = 0;
  let waveFoe;
  let lastWave = false;

  // 只保存续战所需的数值。刷新后从这波招式的起手重新预警，避免读档即受击。
  const saved = fight.field;
  if (saved && saved.turn === fight.turn) {
    if ([saved.x, saved.y, saved.bx, saved.by].every(Number.isFinite)) {
      Object.assign(hero, destination(saved.x, saved.y));
      Object.assign(boss, destination(saved.bx, saved.by));
    }
    if (Number.isFinite(saved.time) && saved.time >= 0) field.time = saved.time;
    if (Number.isSafeInteger(saved.hits) && saved.hits >= 0) field.hits = saved.hits;
    field.invulnerable = 0.55;
    field.auto = saved.auto !== false;
    for (const key in cd) {
      if (Number.isFinite(saved.cd?.[key])) cd[key] = clamp(saved.cd[key], 0, COOLDOWN[key]);
    }
  }

  function snapshot() {
    fight.field = { turn: fight.turn, x: hero.x, y: hero.y, bx: boss.x, by: boss.y,
      time: field.time, hits: field.hits, auto: field.auto, cd: { ...cd } };
  }

  function say(text, duration = 1.6) {
    field.note = text;
    field.noteUntil = field.time + duration;
  }

  function fx(type, pos, life, extra) {
    effects.push({ type, x: pos.x, y: pos.y, life, max: life, ...extra });
  }

  function text(actor, label, color) {
    fx('text', actor, 0.74, { label, color, y: actor.y - actor.r - 27, x: actor.x + Math.random() * 30 - 15 });
  }

  function launch(pos, a, speed, params) {
    shots.push({ x: pos.x, y: pos.y, a, speed, life: 4.8, ...params });
  }

  function damageBoss(slot, power) {
    if (field.result) return;
    const result = hitEnemy(s, slot, Math.max(1, power));
    boss.flash = 0.1;
    fx('spark', boss, 0.28, { color: '#90fffa' });
    text(boss, result.dealt, slot === 'strike' ? '#f6ffff' : '#ffdf77');
    if (s.fight !== fight) field.result = result;
  }

  function hurt(source, power) {
    if (field.result || field.invulnerable > 0) return;
    const damage = Math.max(1, Math.round(source.damage * power * (guard > 0 ? 0.13 : 1)));
    const result = hitPlayer(s, source, damage, guard > 0);
    field.invulnerable = 0.56;
    hero.flash = 0.18;
    field.hits++;
    text(hero, '−' + damage, '#ffad85');
    fx('spark', hero, 0.35, { color: '#ff6e50' });
    if (s.fight !== fight) field.result = result;
    else if (result.message) say(result.message);
  }

  function direction() {
    let { x, y, target } = input;
    if (x || y) input.target = null;
    else if (target) {
      x = target.x - hero.x;
      y = target.y - hero.y;
      if (Math.hypot(x, y) < 4) {
        input.target = null;
        return { x: 0, y: 0 };
      }
    }
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  function cast(slot) {
    if (field.result || cd[slot] > 0) return;
    const hp = s.hp;
    const { move: spell, error } = castMove(s, slot);
    if (error) return say(error);
    cd[slot] = COOLDOWN[slot];
    const dest = input.aim || boss;
    const a = angle(hero, dest);
    if (slot === 'heal') {
      text(hero, '+' + (s.hp - hp), '#98ffad');
      fx('ring', hero, 0.55, { color: '#95ffb2', r: 68 });
    } else if (slot === 'guard') {
      const d = direction();
      const heading = d.x || d.y ? Math.atan2(d.y, d.x) : input.aim ? a : a + Math.PI;
      dash = { x: Math.cos(heading), y: Math.sin(heading), power: spell.damage };
      field.dodging = 0.2;
      field.invulnerable = Math.max(field.invulnerable, spell.immune ? 0.72 : 0.2);
      guard = 0.72;
      fight.rest = true;
      input.target = null;
    } else if (slot === 'ultimate') {
      // 神通先清弹，再锁定一片剑阵。已落下的红圈仍要走位躲开。
      for (let i = shots.length - 1; i >= 0; i--) {
        if (shots[i].enemy) shots.splice(i, 1);
      }
      waveCount = 0;
      fx('ring', hero, 0.58, { r: 560, color: '#f7e8a8' });
      const strike = { x: boss.x, y: boss.y, r: 144, delay: 0.38, max: 0.38, power: spell.damage, type: 'stars' };
      warnings.push(strike);
      say(spell.name, 0.86);
    } else {
      const special = slot === 'skill';
      const n = special ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const offset = special ? (i - 2) * 0.21 : 0;
        launch(hero, a + offset, special ? 590 : 715, {
          slot, r: special ? 13 : 7, power: spell.damage * (special ? 0.22 : 0.32),
          seeking: special && !input.aim, age: 0,
        });
      }
      hero.dir = Math.cos(a) < 0 ? -1 : 1;
      fx('slash', hero, 0.21, { a, r: special ? 56 : 37 });
    }
  }

  function moveHero(dt) {
    const d = direction();
    field.moving = !!(d.x || d.y);
    // 横移时继续面向目标，避免每次自动出剑都在两个朝向之间抖动。
    const facing = input.aim || (field.auto && boss);
    if (facing && Math.abs(facing.x - hero.x) > 4) hero.dir = Math.sign(facing.x - hero.x);
    else if (!facing && Math.abs(d.x) > 0.1) hero.dir = Math.sign(d.x);
    if (field.dodging > 0) {
      move(hero, dash.x * 810 * dt, dash.y * 810 * dt);
      field.dodging -= dt;
      if (distance(hero, boss) <= boss.r + 23 && dash.power) {
        damageBoss('guard', dash.power);
        dash.power = 0;
      }
    } else if (field.moving) {
      move(hero, d.x * 232 * dt, d.y * 232 * dt);
      field.stride += 15 * dt;
    }
    trail -= dt;
    if (trail <= 0 && (field.moving || field.dodging > 0)) {
      const fast = field.dodging > 0;
      fx(fast ? 'ghost' : 'dust', hero, fast ? 0.23 : 0.33, { dir: hero.dir });
      trail = fast ? 0.029 : 0.088;
    }
  }

  function attack() {
    if (lastWave) finishExchange(s);
    lastWave = true;
    field.foe = foe = enemy(s);
    const rage = field.rage;
    const turn = fight.turn;
    const a = angle(boss, hero);
    volley = (major ? 1.95 : 2.18) * (rage ? 0.79 : 1);
    if (foe.heavy) {
      const type = foe.pattern;
      const delay = rage ? 0.8 : 1.04;
      const r = type === 'burst' ? 91 : 37;
      warnings.push({ type, x: hero.x, y: hero.y, r, max: delay, delay, source: foe });
      if (major && type === 'burst') {
        for (const x of [-185, 185]) warnings.push({ type, x: hero.x + x, y: hero.y, r, max: delay, delay, source: foe });
      }
      say(foe.move + ' · ' + ({ burst: '震地', cross: '天雷', row: '横扫' }[type]), 0.84);
    } else if (turn % 4 === 3) {
      const reach = Math.min(470, distance(hero, boss) + 83);
      const end = { x: boss.x, y: boss.y };
      move(end, Math.cos(a) * reach, Math.sin(a) * reach);
      warnings.push({ type: 'rush', x: boss.x, y: boss.y, end, r: boss.r * 0.75 + 10,
        max: 0.82, delay: 0.82, source: foe });
      return;
    }

    // 每波保留原招式的伤害和特性，后发的招式不会改变仍在飞行的弹丸。
    waveAngle = a;
    waveTime = 0;
    waveCount = major ? (rage ? 4 : 3) : 2;
    waveFoe = foe;
    const n = major ? 18 : 9;
    for (let i = 0; i < n; i++) {
      launch(boss, a + i * tau / n, rage ? 189 : 155, { enemy: foe, r: 7, power: 0.32, ring: true });
    }
  }

  function fan() {
    const n = major ? 5 : 3;
    const center = waveAngle + Math.sin(waveCount * 2.4) * 0.12;
    for (let i = 0; i < n; i++) {
      const a = center + (i - (n - 1) / 2) * 0.26;
      launch(boss, a, field.rage ? 280 : 238, { enemy: waveFoe, r: 8, power: 0.42 });
    }
    waveTime = 0.205;
    waveCount--;
  }

  function moveBoss(dt) {
    if (rush) {
      const ratio = Math.min(1, dt / rush.left);
      move(boss, (rush.end.x - boss.x) * ratio, (rush.end.y - boss.y) * ratio);
      if (distance(boss, hero) <= rush.r) hurt(rush.source, 0.9);
      rush.left -= dt;
      if (rush.left <= 0) rush = null;
    } else if (!warnings.some(w => w.type === 'rush')) {
      const a = angle(boss, hero);
      const range = distance(boss, hero);
      const speed = clamp((range - 258) * 0.86, -92, 136);
      const side = Math.sin(field.time * 1.16) * 68;
      move(boss, (Math.cos(a) * speed - Math.sin(a) * side) * dt,
        (Math.sin(a) * speed + Math.cos(a) * side) * dt);
    }
    boss.dir = hero.x < boss.x ? -1 : 1;
    if (distance(hero, boss) < boss.r * 0.74 + hero.r) hurt(foe, 0.34);
    if (field.result) return;
    volley -= dt;
    if (volley <= 0) attack();
    waveTime -= dt;
    if (waveCount && waveTime <= 0) fan();
  }

  function resolveWarnings(dt) {
    for (let i = warnings.length - 1; i >= 0 && !field.result; i--) {
      const w = warnings[i];
      w.delay -= dt;
      if (w.delay > 0) continue;
      warnings.splice(i, 1);
      if (w.type === 'rush') {
        rush = { ...w, left: 0.34 };
      } else if (w.type === 'stars') {
        fx('stars', w, 0.45, { r: w.r });
        if (distance(w, boss) < w.r + boss.r) damageBoss('ultimate', w.power);
      } else {
        const hit = w.type === 'burst' ? distance(w, hero) <= w.r :
          Math.abs(hero.y - w.y) <= w.r || (w.type === 'cross' && Math.abs(hero.x - w.x) <= w.r);
        fx('thunder', w, 0.36, { r: w.r, pattern: w.type });
        if (hit) hurt(w.source, 0.86);
      }
    }
  }

  function advanceShots(dt) {
    for (let i = shots.length - 1; i >= 0 && !field.result; i--) {
      const b = shots[i];
      if (b.seeking && (b.age += dt) > 0.1) {
        const diff = angle(b, boss) - b.a;
        b.a += clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -6 * dt, 6 * dt);
      }
      b.x += Math.cos(b.a) * dt * b.speed;
      b.y += Math.sin(b.a) * dt * b.speed;
      b.life -= dt;
      const target = b.enemy ? hero : boss;
      if (distance(b, target) < b.r + target.r) {
        if (b.enemy) hurt(b.enemy, b.power);
        else damageBoss(b.slot, b.power);
      } else if (b.life > 0 && b.x >= -20 && b.y >= -20 && b.x <= WIDTH + 20 && b.y <= HEIGHT + 20) continue;
      shots.splice(i, 1);
    }
  }

  function step(dt) {
    if (field.result) return;
    field.time += dt;
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].life -= dt;
      if (effects[i].life <= 0) effects.splice(i, 1);
    }
    for (const key in cd) cd[key] = Math.max(0, cd[key] - dt);
    if (!cd.guard) fight.rest = false;
    field.invulnerable = Math.max(0, field.invulnerable - dt);
    guard = Math.max(0, guard - dt);
    hero.flash = Math.max(0, hero.flash - dt);
    boss.flash = Math.max(0, boss.flash - dt);
    if (!field.rage && major && fight.hp <= foe.hp / 2) {
      field.rage = true;
      say('破势 · 剑雨加速');
    }
    moveHero(dt);
    if (field.result) return;
    if (field.auto || input.aim) cast('strike');
    moveBoss(dt);
    resolveWarnings(dt);
    advanceShots(dt);
  }

  return field;
}
