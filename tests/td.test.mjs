import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bonuses, buy, formation, isKid, merge, newGame, statsFor, towers, waves } from '../td/rules.mjs';
import { startBattle, step } from '../td/battle.mjs';

function arena(type, visitors, rank = 0) {
  const game = newGame();
  game.towers = [{ type, cell: 9, rank }];
  startBattle(game);
  const f = game.fight;
  const tower = f.defenses[0];
  tower.off = 60;
  f.queue = visitors.map(type => ({ type, at: 0, family: 0 }));
  step(game);
  tower.off = 0;
  // 固定站位，用足够高的嘴硬值观察一次出手命中了哪些目标。
  for (const [i, m] of f.units.entries()) {
    Object.assign(m, { x: i + 1, y: 1, d: 3 - i, hp: 1000, max: 1000, stun: 60 });
  }
  return { game, tower, units: f.units, f };
}

test('新人物的稀有度和购买价格固定，同名合成不改变卡牌稀有度', () => {
  assert.deepEqual(towers.slice(12).map(t => [t.name, t.rarity, t.cost]), [
    ['柳随风', 4, 4], ['沙沙', 5, 5], ['00后小姐姐', 2, 2], ['沙沙室友', 2, 2],
  ]);
  for (const type of [12, 13, 14, 15]) {
    const g = newGame();
    g.coins = 3 * towers[type].cost;
    g.cards = Array.from({ length: 3 }, () => ({ type, rank: 0 }));
    for (const card of g.cards.slice()) assert.ok(buy(g, card));
    assert.equal(g.coins, 0);
    assert.equal(merge(g, g.bench.slice(), g.bench[0]).rank, 1);
    assert.equal(g.bench.length, 1);
  }
});

test('朋友圈只计算三位不同成员，沙沙不占名额也不获得攻速加成', () => {
  const team = [12, 12, 13, 14, 15].map((type, cell) => ({ type, cell, rank: 0 }));
  assert.equal(bonuses(team.slice(0, 3)).friends, 0);
  assert.equal(bonuses(team.slice(0, 4)).friends, 15);
  const buffs = bonuses(team);
  assert.equal(buffs.friends, 30);
  assert.equal(formation(team).find(b => b.key === 'friends').count, 3);
  for (const t of team) {
    const rate = t.type === 13 ? 1 : 1.3;
    assert.equal(statsFor(t, buffs, 0, team).cooldown, towers[t.type].cooldown / rate);
  }
});

test('代码围绕主目标扩散，摩托只打车道，室友音波覆盖身后和跳跃中的来客', () => {
  const cast = type => {
    const { game, units } = arena(type, [0, 0, 11]);
    units[1].y = 1.87;
    units[2].x = 0;
    units[2].y = 3;
    units[2].jump = 4;
    step(game);
    return units.map(m => m.hp < 1000);
  };
  assert.deepEqual(cast(12), [true, true, false]);
  assert.deepEqual(cast(14), [true, false, false]);
  assert.deepEqual(cast(15), [true, true, true]);
});

test('沙沙各级飞腿暴击率、倍率和满级暴击破盾', t => {
  const random = t.mock.method(Math, 'random', () => .9);
  for (const rank of [0, 1, 2]) {
    for (const critical of [true, false]) {
      const { game, tower, units, f } = arena(13, [0], rank);
      const chance = [.3, .4, .5][rank];
      random.mock.mockImplementation(() => chance + (critical ? -.001 : .001));
      units[0].shield = 10;
      step(game);
      const damage = Math.round(tower.power * (critical ? 2 + rank * .5 : 1));
      assert.equal(units[0].hp, 1000 - damage + (critical && rank === 2 ? 0 : 10));
      assert.equal(f.effects.find(e => e.kind === 'cast').empowered, critical);
    }
  }
});

test('四类新孩子分别冲刺、起跳、扔飞机和保护同伴，禁言时不施放', () => {
  const { game, tower, units, f } = arena(12, [10, 11, 12, 13]);
  tower.next = 60;
  for (const m of units) Object.assign(m, { next: 0, stun: 0, silent: .09, x: 1, d: 1 });
  step(game);
  assert.equal(units[0].skating, 0);
  assert.equal(units[1].jump, 0);
  assert.equal(tower.off, 0);
  assert.equal(units[0].shield, 0);
  step(game);
  assert.ok(units[0].skating > f.time);
  assert.ok(units[1].jump > f.time);
  assert.ok(tower.off > f.time);
  assert.equal(units[0].shield, 160);
  assert.equal(units[3].shield, 0);
  assert.ok(f.effects.some(e => e.kind === 'plane'));
});

test('十二波均加量，首领压轴，新孩子仍与家长配对，到站只扣一分钟', () => {
  const old = [7, 10, 11, 13, 14, 15, 16, 18, 19, 21, 25, 12];
  assert.equal(waves.length, old.length);
  assert.equal(waves.reduce((n, w) => n + w.order.length, 0), 248);
  assert.ok(waves.every((wave, i) => wave.order.length > old[i]));
  assert.equal(waves.at(-1).order.at(-1), 9);
  for (const type of [10, 11, 12, 13]) {
    assert.ok(isKid(type));
    const { game, tower, units, f } = arena(12, [type]);
    tower.off = 60;
    Object.assign(units[0], { stun: 0, d: f.path.length - 1.01 });
    step(game);
    assert.equal(game.minutes, 14);
  }
  const game = newGame();
  game.wave = 3;
  game.towers = [{ type: 12, cell: 9, rank: 0 }];
  startBattle(game);
  const drummer = game.fight.queue.find(m => m.type === 13);
  assert.ok(drummer.family && game.fight.queue.some(m => m.type === 2 && m.family === drummer.family));
});
