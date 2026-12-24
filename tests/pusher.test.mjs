import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMachine, LIMIT, STEP, SUPPLY, TABLE } from '../tree/pusher/machine.mjs';

function advance(machine, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) machine.step();
}

test('空转不计分，瞄准不会越过两侧，投放冷却期间不多扣筹码', () => {
  const game = createMachine(() => assert.fail('空转时不应收集到筹码'));
  const s = game.state;
  const count = s.chips.length;
  advance(game, 20);
  assert.equal(s.score, 0);
  assert.equal(s.chips.length, count);
  assert.equal(s.stock, SUPPLY);
  for (const side of [-1, 1]) {
    game.aim(side * 100);
    assert.equal(s.aim, side * LIMIT);
  }
  assert.ok(game.drop());
  game.aim(-LIMIT);
  assert.equal(s.chips.at(-1).x, LIMIT);
  assert.equal(game.drop(), false);
  assert.equal(s.stock, SUPPLY - 1);
  advance(game, .4);
  assert.ok(game.drop());
  assert.equal(s.stock, SUPPLY - 2);
});

test('第一枚从正中落下能带动两层，前排不会整排掉落', () => {
  const game = createMachine(() => {});
  const { chips } = game.state;
  const upper = chips.filter(c => c.tier === 'upper');
  const front = chips.filter(c => c.tier === 'lower' && c.z > TABLE.lip - 1);
  game.drop();
  advance(game, 2);
  assert.ok(upper.some(c => c.tier === 'lower'));
  assert.ok(game.state.collected > 0);
  assert.ok(front.some(c => c.tier === 'lower'));
});

test('同一推按三条槽分别计分，推板退回后才轮换双倍槽', () => {
  const points = [];
  const game = createMachine((chip, amount) => points.push(amount));
  const s = game.state;
  const seed = s.chips.find(c => c.tier === 'lower');
  s.chips = [10, 30, 50].map((value, i) => ({ ...seed, value, x: (i - 1) * 3, z: TABLE.lip }));
  game.step();
  assert.equal(s.score, 0);
  advance(game, .5);
  assert.deepEqual(points, [10, 60, 50]);
  assert.equal(s.bonus, 1);
  assert.equal(s.score, 120);
  assert.equal(s.collected, 3);
  advance(game, 6);
  assert.equal(s.bonus, 2);
  assert.equal(s.score, 120);
});

test('推板退到底时如果还有筹码在下落，保留原槽的双倍分', () => {
  const game = createMachine(() => {});
  const s = game.state;
  const seed = s.chips.find(c => c.tier === 'lower');
  s.chips = [{ ...seed, value: 10, x: -3, z: TABLE.lip }];
  advance(game, 2.5);
  assert.equal(s.score, 10);
  s.chips.push({ ...seed, value: 50, x: 0, z: TABLE.lip });
  advance(game, .12);
  assert.equal(s.bonus, 1);
  advance(game, .2);
  assert.equal(s.score, 110);
  assert.equal(s.bonus, 2);
});

test('连续投放到结算，筹码守恒，最后一推落稳后只结算一次', () => {
  for (const aim of [() => -LIMIT, () => LIMIT, i => i % 9 - 4]) {
    const paid = new Set();
    let sum = 0;
    const game = createMachine((chip, points) => {
      assert.ok(!paid.has(chip));
      paid.add(chip);
      sum += points;
    });
    const s = game.state;
    const all = s.chips.length + SUPPLY;
    for (let i = 0; i < 20 / STEP && !s.finished; i++) {
      if (s.stock && !s.cooldown) {
        game.aim(aim(s.stock));
        assert.ok(game.drop());
        if (!s.stock) assert.equal(s.finished, false);
      }
      game.step();
      assert.equal(s.chips.length + s.stock + paid.size, all);
      assert.ok(s.chips.every(c => Math.abs(c.x) <= LIMIT && Number.isFinite(c.y + c.z)));
    }
    assert.ok(s.finished);
    assert.equal(s.stock, 0);
    assert.ok(s.chips.every(c => c.tier === 'upper' || c.tier === 'lower'));
    assert.equal(s.score, sum);
    assert.equal(s.collected, paid.size);
    assert.equal(game.drop(), false);
    const done = structuredClone(s);
    advance(game, 5);
    assert.deepEqual(s, done);
  }
});
