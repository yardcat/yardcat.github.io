import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIN, PRIZES, SAFE, FINGERS, fingerAngle, createRound, fillPile, planGripSlip } from '../doll/physics.mjs';
import { DOLL_ITEMS, rollTier } from '../tree/doll-rules.mjs';

function machine() {
  const events = [], prizes = [];
  const game = createRound((name, id) => {
    events.push(name);
    if (name === 'win') prizes.push(id);
  });
  return { game, events, prizes };
}

function advanceTo(game, phase) {
  for (let i = 0; i < 900 && game.phase !== phase; i++) game.step(1 / 120);
  assert.equal(game.phase, phase);
}

test('开局有 22 只、13 种造型，首抓对准顶层，未移动不倒计时', () => {
  const { game } = machine();
  assert.equal(game.pile.length, 22);
  assert.equal(Object.keys(PRIZES).length, 13);
  assert.deepEqual(new Set(game.pile.map(p => p.id)), new Set(Object.keys(PRIZES)));
  game.step(60);
  assert.equal(game.seconds, 30);
  assert.equal(game.phase, 'aim');
  assert.equal(game.target().toy, game.pile.at(-1));
  assert.equal(game.target().offset, 0);
});

test('每次补货随机分配造型与材质，39 款有各自的图标与售价', () => {
  assert.equal(new Set(DOLL_ITEMS.map(item => item.image)).size, 39);
  assert.deepEqual([0, .799, .8, .969, .97, .999].map(r => rollTier(() => r)),
    ['normal', 'normal', 'rare', 'rare', 'legendary', 'legendary']);
  const first = fillPile(() => .05), second = fillPile(() => .99);
  assert.notDeepEqual(first.map(p => p.id), second.map(p => p.id));
  assert.ok(second.every(p => p.tier === 'legendary'));
});

test('倒计时到点只请求投币一次，未获服务器确认前不动爪、不发奖', () => {
  let attempts = 0;
  const game = createRound(() => {}, { onTimeout: () => attempts++ });
  game.step(30, 1);
  game.step(10);
  assert.equal(attempts, 1);
  assert.equal(game.phase, 'aim');
  assert.equal(game.pile.length, 22);
  assert.equal(game.prize, null);
});

test('横向和纵向移动受玻璃边界限制，松手后保持位置，30 秒只自动抓一次', () => {
  const { game, events } = machine();
  for (let i = 0; i < 30; i++) game.step(.1, -1, 1);
  assert.equal(game.claw.x, -2.39);
  assert.equal(game.claw.z, 1.43);
  const start = { ...game.claw };
  game.step(26.9);
  assert.deepEqual(game.claw, start);
  assert.equal(game.seconds, 1);
  game.step(.1);
  assert.equal(game.phase, 'lower');
  game.grab();
  game.step(10);
  assert.equal(events.filter(name => name === 'lower').length, 1);
  assert.equal(game.seconds, 30);
});

test('慢帧不拉长整局，运送中连按抓取不会重复领奖', () => {
  for (const hz of [3, 8, 30, 60, 120]) {
    const { game, events, prizes } = machine();
    const first = game.target().toy.id;
    game.grab();
    let frame = 0;
    while (game.phase !== 'aim' && frame < 7 * hz) {
      game.grab();
      game.step(1 / hz);
      frame++;
      if (game.held) assert.ok(!game.pile.includes(game.held));
    }
    assert.ok(frame / hz >= 4.8 && frame / hz < 5.5, hz + ' 帧');
    assert.deepEqual(events, ['lower', 'close', 'carry', 'drop', 'win', 'ready']);
    assert.deepEqual(prizes, [first]);
    assert.equal(game.prize.id, first);
    assert.equal(game.pile.length, 21);
    assert.ok(game.prize.y < 0);
  }
});

test('空洞抓空、边缘滑落，原来的玩偶仍在机内且不计奖', () => {
  for (const [aim, expected] of [[BIN, 'miss'], [{ x: SAFE + .1 }, 'slip']]) {
    const { game, events, prizes } = machine();
    const all = new Set(game.pile);
    Object.assign(game.claw, aim);
    game.grab();
    game.step(8);
    assert.equal(game.phase, 'aim');
    assert.ok(events.includes(expected));
    assert.deepEqual(prizes, []);
    assert.deepEqual(new Set(game.pile), all);
    assert.equal(game.held, null);
    assert.equal(game.prize, null);
  }
});

test('已夹稳的玩偶可在提起或搬运途中脱爪，落回机柜且不给奖', () => {
  for (const [roll, phase] of [[.05, 'lift'], [.16, 'carry']]) {
    const { game, events, prizes } = machine();
    const toy = game.target().toy;
    const size = game.pile.length;
    const slip = planGripSlip(game.target(), game.claw, () => roll);
    assert.equal(slip.phase, phase);
    game.grab(slip);
    advanceTo(game, phase);
    assert.equal(game.held, toy);
    assert.ok(!game.pile.includes(toy));
    advanceTo(game, 'aim');
    assert.equal(events.filter(event => event === 'slip').length, 1);
    assert.ok(!events.includes('drop'));
    assert.deepEqual(prizes, []);
    assert.equal(game.pile.length, size);
    assert.ok(game.pile.includes(toy));
  }
});

test('闭爪时逐步挤压，提起时三指都受力，放手后原来的玩偶回弹', () => {
  const { game } = machine();
  const toy = game.target().toy;
  game.grab();
  advanceTo(game, 'close');
  assert.equal(game.pinch.toy, toy);
  const pads = game.pinch.pads;
  assert.ok(pads.every(p => p.pressure === 0));
  game.step(.24);
  assert.equal(game.held, null);
  assert.ok(pads.some(p => p.pressure > 0 && p.pressure < .8));
  advanceTo(game, 'lift');
  assert.equal(game.held, toy);
  assert.ok(pads.every(p => p.pressure > .35));
  advanceTo(game, 'open');
  const peak = pads[0].pressure;
  game.step(.14);
  assert.ok(pads[0].pressure > 0 && pads[0].pressure < peak);
  advanceTo(game, 'drop');
  assert.equal(game.prize, toy);
  game.step(.4);
  assert.ok(pads.every(p => Math.abs(p.pressure) < .005));
  assert.equal(game.pinch, null);
});

test('左右偏抓时近侧指垫先受力并限制闭合，滑落后恢复且不发奖', () => {
  for (const sign of [-1, 1]) {
    const { game, prizes, events } = machine();
    game.claw.x = sign * (SAFE + .1);
    const near = sign > 0 ? 2 : 0, far = 2 - near;
    game.grab();
    advanceTo(game, 'close');
    game.step(.22);
    const pads = game.pinch.pads;
    assert.ok(pads[near].pressure > pads[far].pressure);
    advanceTo(game, 'lift');
    assert.ok(fingerAngle(game.claw, FINGERS[near]) > fingerAngle(game.claw, FINGERS[far]));
    advanceTo(game, 'miss');
    assert.equal(game.held, null);
    assert.ok(events.includes('slip'));
    advanceTo(game, 'aim');
    assert.equal(game.pinch, null);
    assert.ok(pads.every(p => Math.abs(p.pressure) < .005));
    assert.deepEqual(prizes, []);
  }
});

test('提起时摆动，转运起步滞后、制动前荡，离爪时保留水平速度', () => {
  const { game } = machine();
  const { claw } = game;
  game.grab();
  advanceTo(game, 'lift');
  game.step(.22);
  assert.ok(Math.abs(claw.swing.x) > .03 && Math.abs(claw.swing.z) > .03);
  advanceTo(game, 'carry');
  let lag = false, forward = false;
  for (let i = 0; i < 360 && game.phase === 'carry'; i++) {
    const { x, z } = claw.swing;
    if (x > .08 && z < -.05) lag = true;
    if (lag && x < -.05 && z > .05) forward = true;
    assert.ok(Math.abs(game.held.x) <= 2.41 && Math.abs(game.held.z) <= 1.45);
    game.step(1 / 120);
  }
  assert.ok(lag && forward);
  advanceTo(game, 'drop');
  const { x, z, vx, vz } = game.prize;
  assert.ok(Math.hypot(vx, vz) > .01);
  game.step(.05);
  assert.ok(Math.abs(game.prize.x - x - .05 * vx) < 1e-6);
  assert.ok(Math.abs(game.prize.z - z - .05 * vz) < 1e-6);
  advanceTo(game, 'aim');
  assert.equal(Math.hypot(claw.swing.x, claw.swing.z, claw.swing.vx, claw.swing.vz), 0);
});

test('相同落点在快慢帧下的压痕和摆幅一致，抓空不会给其它玩偶施压', () => {
  function snapshot(hz) {
    const { game } = machine();
    game.claw.x = .24;
    game.grab();
    for (let i = 0; i < hz * 2; i++) game.step(1 / hz);
    assert.equal(game.phase, 'carry');
    return [game.held.x, game.held.y, game.held.z, game.held.tilt, game.held.pitch,
      ...game.pinch.pads.map(pad => pad.pressure)];
  }
  const reference = snapshot(120);
  for (const hz of [3, 24, 60]) {
    snapshot(hz).forEach((value, i) => assert.ok(Math.abs(value - reference[i]) < .001));
  }
  const { game } = machine();
  Object.assign(game.claw, BIN);
  game.grab();
  advanceTo(game, 'close');
  game.step(.3);
  assert.equal(game.pinch, null);
  assert.equal(game.held, null);
});

test('只抓到落点最上层的玩偶，持续抓取可自动补货', () => {
  const { game, prizes } = machine();
  for (let i = 1; i <= 28; i++) {
    const top = game.pile.reduce((a, b) => a.y > b.y ? a : b);
    game.claw.x = top.x;
    game.claw.z = top.z;
    assert.equal(game.target().toy, top);
    game.grab();
    game.step(7);
    assert.equal(prizes.length, i);
    assert.equal(game.prize, top);
    assert.equal(game.pile.length, 22 - i % 22);
    for (const toy of game.pile) {
      assert.ok(Math.abs(toy.x) <= 2.41 && Math.abs(toy.z) <= 1.45 && toy.y >= .61);
    }
  }
});
