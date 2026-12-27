import test from 'node:test';
import assert from 'node:assert/strict';
import {
  act, dateLabel, enemy, FRIENDS, newGame, REALMS, stats, STORIES, validSave,
} from '../newbee/rules.mjs';

const play = (s, action, id, rng = () => 0.6) => {
  const result = act(s, action, id, rng);
  assert.equal(result.error, undefined, action + ' ' + (result.error || ''));
  assert.equal(validSave(s), true, action + ' 后的状态可读档');
  return result;
};

function reject(s, action, id) {
  const before = structuredClone(s);
  assert.ok(act(s, action, id).error, action);
  assert.deepEqual(s, before);
}

test('损坏的存档不能进入手账或战斗', () => {
  const s = newGame();
  for (const wrong of [{ stage: 99 }, { place: 'unknown' }, { bag: null }, { month: 0 },
    { ap: 31 }, { seals: ['sect', 'sect'] }, { story: -1 }, { fight: { kind: 'bat' } }]) {
    assert.equal(validSave({ ...s, ...wrong }), false);
  }
});

test('桃溪三印 · 送鱼、拜师、除蝠、筑基与青麟首战可完整走通', () => {
  const s = newGame();
  play(s, 'offer');
  assert.equal(s.bag.fish, 1);
  reject(s, 'offer');
  play(s, 'travel', 'sect');
  play(s, 'join');
  reject(s, 'join');
  assert.equal(stats(s).skill, '松风剑诀');
  play(s, 'gather');
  play(s, 'travel', 'cave');
  reject(s, 'dragon');
  play(s, 'bat');
  play(s, 'skill');
  play(s, 'guard');
  play(s, 'skill');
  play(s, 'strike');
  assert.equal(s.fight, null);
  assert.deepEqual(s.seals, ['bridge', 'sect', 'cave']);
  reject(s, 'dragon');
  reject(s, 'advance');
  play(s, 'practice');
  play(s, 'brew');
  play(s, 'advance');
  assert.equal(s.stage, 1);
  assert.equal(s.hp, stats(s).hp);
  assert.equal(s.ap, 6);
  play(s, 'dragon');
  const firstHp = enemy(s).hp;
  let result;
  for (let round = 0; s.fight && round < 10; round++) {
    result = play(s, enemy(s).heavy ? 'guard' : 'skill');
  }
  assert.ok(result.victory);
  assert.equal(s.wins, 1);
  assert.equal(s.ap, 0);
  reject(s, 'dragon');
  play(s, 'month');
  play(s, 'dragon');
  assert.ok(enemy(s).hp > firstHp);
});

test('斗法途中读档延续伤害和敌人意图，过月、旅行、资源不足都不推进回合', () => {
  let s = newGame();
  play(s, 'duel');
  play(s, 'skill');
  s = JSON.parse(JSON.stringify(s));
  assert.equal(s.fight.hp, 69);
  assert.equal(enemy(s).heavy, true);
  reject(s, 'month');
  reject(s, 'travel', 'town');
  reject(s, 'offer');
  s.mp = 0;
  reject(s, 'skill');
  const { taken } = play(s, 'guard');
  assert.ok(taken < 15);
  assert.equal(s.mp, 45);
  play(s, 'skill');
  assert.equal(s.fight, null);
  assert.equal(s.bag.fish, 2);
  assert.deepEqual(s.seals, ['bridge']);
  reject(s, 'duel');
  assert.equal(s.favor.cat, 1);
});

test('剩余一点气血仍能战斗，战败、撤退不送奖励，下个月能重试', () => {
  const s = newGame();
  play(s, 'travel', 'cave');
  play(s, 'bat');
  s.hp = enemy(s).damage + 1;
  play(s, 'strike');
  assert.equal(s.hp, 1);
  assert.ok(s.fight);
  play(s, 'strike');
  assert.equal(s.fight, null);
  assert.equal(s.hp, 1);
  assert.equal(s.seals.length, 0);
  play(s, 'bat');
  play(s, 'flee');
  assert.equal(s.ap, 10);
  play(s, 'month');
  assert.equal(s.ap, 30);
  assert.equal(s.hp, 360);
  assert.equal(s.mp, 180);
  assert.equal(dateLabel(s.month), '元年四月');
  assert.equal(dateLabel(13), '2年一月');
});

test('游历奇遇不能刷新重抽、跳过成本、连续重复或卡在唯一选择', () => {
  STORIES.forEach((event, index) => {
    let s = newGame();
    play(s, 'travel', 'town');
    play(s, 'explore', '', () => (index + 0.5) / STORIES.length);
    s = JSON.parse(JSON.stringify(s));
    assert.equal(s.story, index);
    reject(s, 'travel', 'sect');
    reject(s, 'month');
    reject(s, 'explore');
    reject(s, 'choose', '3');
    s.hp = 1;
    s.mp = 0;
    if (event.choices[0][1].hp < 0 || event.choices[0][1].mp < 0) reject(s, 'choose', '0');
    play(s, 'choose', '1');
    assert.equal(s.story, null);
    play(s, 'explore');
    assert.notEqual(s.story, index);
    assert.equal(s.ap, 12);
  });
});

test('集市买卖、青锋剑与用药核对地点和库存，重复操作不透支', () => {
  const s = newGame();
  reject(s, 'buy', 'sword');
  reject(s, 'gather');
  reject(s, 'heal');
  play(s, 'travel', 'town');
  reject(s, 'sell', 'dew');
  play(s, 'buy', 'sword');
  assert.equal(stats(s).attack, 66);
  assert.equal(s.stones, 86);
  reject(s, 'sell', 'sword');
  reject(s, 'buy', 'sword');
  play(s, 'sell', 'herb');
  assert.equal(s.stones, 98);
  reject(s, 'brew');
  play(s, 'buy', 'dew');
  reject(s, 'buy', 'dew');
  s.hp = 190;
  play(s, 'heal');
  assert.equal(s.hp, 360);
  assert.equal(s.bag.pill, 1);
  s.ap = 2;
  for (const cmd of ['gather', 'practice', 'explore']) reject(s, cmd);
});

test('赠礼每人每月一次，知己加成到账且不重复扣礼物', () => {
  const s = newGame();
  for (let month = 0; month < 3; month++) {
    Object.assign(s.bag, { fish: 3, herb: 1, dew: 1 });
    for (const key of Object.keys(FRIENDS)) {
      play(s, 'gift', key);
      reject(s, 'gift', key);
    }
    play(s, 'month');
  }
  assert.equal(stats(s).practice, 35);
  assert.equal(stats(s).attack, 56);
  assert.equal(s.stones, 376);
  assert.equal(s.bag.pill, 3);
  reject(s, 'gift', 'cat');
});

test('每次突破保留溢出修为，最高境界和游历手记有上限', () => {
  const s = newGame();
  for (let i = 1; i < REALMS.length; i++) {
    s.xp = stats(s).target + 7;
    s.bag.dew = 1;
    s.stones = stats(s).cost - 1;
    reject(s, 'advance');
    s.stones++;
    play(s, 'advance');
    assert.equal(s.stage, i);
    assert.equal(s.xp, i === REALMS.length - 1 ? 0 : 7);
  }
  reject(s, 'advance');
  for (let i = 0; i < 32; i++) play(s, 'month');
  assert.equal(s.log.length, 24);
});
