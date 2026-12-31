import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../legend/engine.mjs';

const { Run, heroes, field, need, MAX_SKILL_RANK } = globalThis.ChangMing;

function start(school, emit) {
  const run = new Run(heroes.findIndex(hero => hero.id === school), emit);
  run.s.enemies = [];
  return run;
}

function gainLevels(run, count) {
  let xp = 0;
  for (let lv = run.h.level; lv < run.h.level + count; lv++) xp += need(lv);
  run.grantExperience(xp);
}

function train(run, slot, level) {
  const levels = level - run.h.skillRanks[slot];
  gainLevels(run, levels);
  for (let i = 0; i < levels; i++) assert.ok(run.upgradeSkill(slot));
}

function enemyAt(run, point, kind = 0) {
  return Object.assign(run.spawn(kind), point, { hp: 5000, max: 5000 });
}

test('每次升级给一次技能选择，绝技的每一级都要求三个小技能达到同级', () => {
  const run = start('wudang');
  gainLevels(run, 4);
  assert.deepEqual(run.h.skillRanks, [1, 1, 1, 1]);
  assert.equal(run.h.skillPoints, 4);
  assert.deepEqual(run.skillUpgrade(3), { rank: 2, locked: true });
  assert.equal(run.upgradeSkill(3), false);
  assert.equal(run.upgradeSkill(5), false);
  assert.equal(run.h.skillPoints, 4);

  for (let level = 2; level <= MAX_SKILL_RANK; level++) {
    if (level > 2) gainLevels(run, 4);
    assert.equal(run.upgradeSkill(3), false);
    assert.ok(run.upgradeSkill(0));
    assert.ok(run.upgradeSkill(1));
    assert.equal(run.upgradeSkill(3), false);
    assert.ok(run.upgradeSkill(2));
    assert.deepEqual(run.skillUpgrade(3), { rank: level, locked: false });
    assert.ok(run.upgradeSkill(3));
    assert.equal(run.h.skillPoints, 0);
  }
  gainLevels(run, 2);
  assert.deepEqual(run.h.skillRanks, [6, 6, 6, 6]);
  assert.equal(run.h.skillPoints, 0);
  assert.equal(run.upgradeSkill(0), false);
});

test('剑气 3 级贯阵，6 级有三个命中区域且同一目标只算一击', () => {
  const forms = [];
  const run = start('wudang', (type, id, area) => {
    if (type === 'form' && id === 'blade') forms.push(area);
  });
  const far = enemyAt(run, { x: field.right - 1, y: run.h.y });
  const stick = { angle: 0, power: 1 };
  assert.ok(run.cast(0, stick));
  assert.equal(far.hp, far.max);

  train(run, 0, 3);
  run.h.cooldowns[0] = 0;
  assert.ok(run.cast(0, stick));
  assert.ok(far.hp < far.max);

  train(run, 0, 6);
  run.h.cooldowns[0] = 0;
  const overlap = enemyAt(run, { x: run.h.x + 2, y: run.h.y });
  const areas = run.aimSkill(0, stick);
  enemyAt(run, { x: run.h.x + 60, y: run.h.y + 12 });
  enemyAt(run, { x: run.h.x + 60, y: run.h.y - 12 });
  assert.equal(areas.length, 3);
  forms.length = 0;
  assert.ok(run.cast(0, stick));
  assert.equal(forms.length, 3);
  assert.equal(overlap.swordMark, 1);
  assert.ok(run.s.enemies.slice(-2).every(enemy => enemy.hp < enemy.max));
});

test('剑牢 3 级让圈内目标承受 150% 伤害，6 级吸聚双倍直径内的精英和首领', () => {
  const run = start('wudang');
  const stick = { angle: 0, power: .32 };
  train(run, 1, 3);
  const court = run.aimSkill(1, stick)[0];
  const inside = enemyAt(run, court.to);
  const outside = enemyAt(run, { x: court.to.x + court.radius * 1.65, y: court.to.y });
  assert.ok(run.cast(1, stick));
  const [insideHp, outsideHp] = [inside.hp, outside.hp];
  run.p.atk = 20;
  run.damage(inside, 1, true, run.h, true);
  run.damage(outside, 1, true, run.h, true);
  assert.equal(insideHp - inside.hp, 45);
  assert.equal(outsideHp - outside.hp, 30);

  train(run, 1, 6);
  run.h.cooldowns[1] = 0;
  const wide = run.aimSkill(1, stick)[0];
  const elite = enemyAt(run, { x: wide.to.x + wide.radius * 1.9, y: wide.to.y }, 2);
  const chief = enemyAt(run, { x: wide.to.x - wide.radius * 1.5, y: wide.to.y }, 5);
  const beyond = enemyAt(run, { x: wide.to.x + wide.radius * 2.05, y: wide.to.y });
  const beyondX = beyond.x;
  assert.ok(run.cast(1, stick));
  assert.equal(elite.x, wide.to.x);
  assert.equal(chief.x, wide.to.x);
  assert.equal(beyond.x, beyondX);
});

test('少林木棍普攻横扫前方，招架可挡精英直击并让伏虎就绪', () => {
  const run = start('shaolin');
  const { x, y } = run.h;
  const front = enemyAt(run, { x: x + 10, y });
  const side = enemyAt(run, { x: x + 10, y: y + 6 });
  const back = enemyAt(run, { x: x - 5, y });
  assert.equal(run.hero.weapons.starter, '齐眉木棍');
  run.attack(front);
  assert.ok(front.hp < front.max && side.hp < side.max);
  assert.equal(back.hp, back.max);

  assert.equal(run.canParry(), false);
  const elite = enemyAt(run, { x: x + 8, y }, 2);
  elite.ready = 0;
  run.h.cooldowns[0] = 99;
  run.enemy(elite, false);
  assert.equal(run.incomingStrike(), elite);
  assert.ok(run.parry());
  const hp = run.h.hp;
  run.s.tick = elite.wind;
  run.enemy(elite, false);
  assert.equal(run.h.hp, hp);
  assert.equal(run.h.parries, 1);
  assert.equal(run.h.cooldowns[0], run.time);
  run.hurt(back, back.atk, run.h);
  assert.ok(run.h.hp < hp);
});
