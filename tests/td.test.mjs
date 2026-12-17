import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BENCH_SIZE, bonuses, buy, canStartBattle, enemies, expand, formation, isKid, merge, mergeSavedField,
  newGame, place, placementPlan, statsFor, towers, waves, withdraw,
} from '../td/rules.mjs';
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

test('暂存满时可直接拖购，预览、无效落点、余额不足和无法安置被换下者都不扣钱', () => {
  const g = newGame();
  const card = { type: 12, rank: 0 };
  g.cards = [null, card, null];
  g.towers = [{ type: 2, rank: 0, cell: 0 }];
  g.bench = Array.from({ length: BENCH_SIZE }, () => ({ type: 12, rank: 0 }));
  const bench = g.bench.slice();
  g.coins = 3;
  assert.ok(place(g, card, 2));
  assert.equal(g.coins, 3);
  g.coins = 6;
  assert.ok(place(g, card, 1));
  assert.ok(place(g, card, 0));
  assert.equal(placementPlan(g, card, 2).rank, 0);
  assert.equal(g.coins, 6);
  assert.equal(g.cards[1], card);
  assert.equal(place(g, card, 2), undefined);
  assert.equal(g.coins, 2);
  assert.equal(g.cards[1], null);
  assert.equal(g.towers[1], card);
  assert.equal(card.rank, 0);
  assert.deepEqual(g.bench, bench);
});

test('第三张拖到空地或同名材料上都会自动合成，二星凑齐可在落点连升三星', () => {
  for (const cell of [0, 3, 5]) {
    const g = newGame();
    const card = { type: 12, rank: 0 };
    g.cards = [card, null, null];
    g.towers = [0, 2, 3, 4].map((cell, i) => ({ type: 12, rank: i < 2 ? 0 : 1, cell }));
    g.bench = Array.from({ length: BENCH_SIZE }, () => ({ type: 0, rank: 0 }));
    const plan = placementPlan(g, card, cell);
    assert.equal(plan.rank, 2);
    assert.equal(plan.count, 1);
    assert.equal(card.rank, 0);
    assert.equal(place(g, card, cell), undefined);
    assert.deepEqual(g.towers, [{ type: 12, rank: 2, cell }]);
    assert.equal(g.coins, 2);
    assert.equal(g.bench.length, BENCH_SIZE);
    assert.ok(canStartBattle(g));
  }
});

test('暂存上阵也触发三合一，只消耗场上同名同星牌', () => {
  const g = newGame();
  const third = { type: 0, rank: 0 };
  const spare = { type: 0, rank: 0 };
  g.towers = [{ type: 0, rank: 0, cell: 0 }, { type: 0, rank: 0, cell: 2 }, { type: 0, rank: 1, cell: 3 }];
  g.bench = [third, spare];
  assert.equal(place(g, third, 4), undefined);
  assert.equal(g.towers.length, 2);
  assert.equal(third.rank, 1);
  assert.equal(third.cell, 4);
  assert.deepEqual(g.bench, [spare]);
  assert.equal(g.coins, 6);
});

test('布阵可超员，人数超限时不能迎战，暂存或扩位后恢复', () => {
  const g = newGame();
  assert.equal(canStartBattle(g), false);
  g.coins = 8;
  g.cards = [0, 2, 10].map(type => ({ type, rank: 0 }));
  const cards = g.cards.slice();
  cards.forEach((card, i) => assert.equal(place(g, card, i + 2), undefined));
  assert.equal(g.towers.length, 3);
  assert.equal(canStartBattle(g), false);
  startBattle(g);
  assert.equal(g.phase, 'ready');
  assert.equal(g.fight, null);
  assert.ok(withdraw(g, cards[0]));
  assert.ok(canStartBattle(g));
  assert.equal(place(g, cards[0], 2), undefined);
  assert.equal(canStartBattle(g), false);
  assert.ok(expand(g));
  assert.ok(canStartBattle(g));
  startBattle(g);
  assert.equal(g.fight.defenses.length, 3);
});

test('旧存档只在布阵时补合，满星牌不再升星', () => {
  const g = newGame();
  g.towers = [0, 2, 3].map(cell => ({ type: 2, rank: 1, cell }));
  g.phase = 'battle';
  assert.deepEqual(mergeSavedField(g), []);
  assert.equal(g.towers.length, 3);
  g.phase = 'ready';
  assert.deepEqual(mergeSavedField(g), [{ type: 2, rank: 2, cell: 3 }]);
  g.towers.push({ type: 2, rank: 2, cell: 0 }, { type: 2, rank: 2, cell: 2 });
  assert.deepEqual(mergeSavedField(g), []);
  assert.equal(g.towers.length, 3);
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

test('每位防守人物都有五句不同的台词，每种来客都有出场白和三句回应', () => {
  for (const card of towers) {
    assert.equal(card.greetings.length, 2);
    assert.equal(card.attacks.length, 3);
    assert.equal(new Set([...card.greetings, ...card.attacks]).size, 5);
  }
  for (const enemy of enemies) {
    assert.equal(new Set([enemy.line, ...enemy.replies]).size, 4);
  }
});

test('群攻时攻守双方最多三条对话，同一人不会刷屏，冷却后换一句', t => {
  const { game, tower, units, f } = arena(15, [0, 0, 0, 0]);
  const chats = () => f.effects.filter(e => e.kind === 'chat');
  assert.deepEqual(chats().map(e => e.text), [enemies[0].line]);
  for (const m of units) m.x = 1;
  t.mock.method(crypto, 'getRandomValues', a => a.fill(0));
  step(game);
  const first = chats();
  assert.equal(first.length, 3);
  assert.equal(new Set(first.map(e => e.speaker)).size, 3);
  assert.ok(towers[15].attacks.includes(first[0].text));
  assert.deepEqual(first.slice(1).map(e => e.text), enemies[0].replies.slice(0, 2));
  tower.next = 0;
  step(game);
  assert.deepEqual(chats(), first);
  f.time += 2.5;
  step(game);
  assert.ok(towers[15].attacks.includes(chats()[0].text));
  assert.notEqual(chats()[0].text, first[0].text);
});

test('一次群攻只判定一次发言概率，未触发时只有被命中的来客回应', t => {
  const { game, units, f } = arena(12, [0, 11]);
  units[1].jump = 5;
  f.effects = [];
  const roll = t.mock.method(crypto, 'getRandomValues', a => a.fill(0xffffffff));
  step(game);
  assert.equal(roll.mock.callCount(), 1);
  assert.deepEqual(f.effects.filter(e => e.kind === 'chat').map(e => e.text), [enemies[0].replies[0]]);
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
