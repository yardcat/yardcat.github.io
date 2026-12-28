import test from 'node:test';
import assert from 'node:assert/strict';
import {
  act, activeRegion, dateLabel, enemy, FRIENDS, friendPlace, moveInfo, newGame, readSave, REALMS, REGION_IDS,
  sect, stats, STORIES, validSave,
} from '../newbee/rules.mjs';
import {
  auctionRivals, currentCell, defense, distance, holding, HOUSES, landscape, lotDetails, opportunity, point, relation,
  routeTo, TERRAINS, warWitnesses, whereabouts,
} from '../newbee/world.mjs?v=3.2.0';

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
  reject(s, 'dragon');
  play(s, 'travel', 'sect');
  play(s, 'gather');
  play(s, 'gather');
  play(s, 'brew');
  play(s, 'advance');
  assert.equal(REALMS[s.stage], '炼气后期');
  play(s, 'month');
  play(s, 'brew');
  play(s, 'travel', 'wind');
  play(s, 'hunt');
  play(s, 'skill');
  play(s, 'guard');
  play(s, 'skill');
  assert.deepEqual(s.relics, ['wind']);
  play(s, 'practice');
  play(s, 'practice');
  reject(s, 'advance', 'heaven');
  play(s, 'advance', 'mortal');
  play(s, 'fate', s.pending[0]);
  assert.equal(REALMS[s.stage], '筑基初期');
  play(s, 'travel', 'cave');
  play(s, 'dragon');
  const firstHp = enemy(s).hp;
  let result;
  for (let round = 0; s.fight && round < 10; round++) {
    result = play(s, enemy(s).heavy ? 'guard' : 'skill');
  }
  assert.ok(result.victory);
  assert.equal(s.wins, 1);
  assert.equal(s.ap, 9);
  play(s, 'practice');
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
    Object.assign(s.bag, { fish: 3, herb: 1, dew: 2, pill: 3 });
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
  assert.equal(s.insight, 1);
  reject(s, 'gift', 'cat');
});

test('每次突破保留溢出修为，最高境界和游历手记有上限', () => {
  const s = newGame();
  for (let i = 1; i < REALMS.length; i++) {
    if (stats(s).major) {
      s.auras = [...REGION_IDS];
      s.relics = [...REGION_IDS];
    }
    s.xp = stats(s).target + 7;
    s.bag.dew = 1;
    s.stones = stats(s).cost - 1;
    reject(s, 'advance', 'heaven');
    s.stones++;
    play(s, 'advance', 'heaven');
    if (s.fight) {
      assert.equal(s.fight.kind, 'trial');
      s.fight.hp = 1;
      play(s, 'strike');
    }
    if (s.pending.length) {
      assert.equal(s.pending.length, 3);
      reject(s, 'month');
      reject(s, 'fate', 'unknown');
      assert.deepEqual(readSave(JSON.parse(JSON.stringify(s))).pending, s.pending);
      play(s, 'fate', s.pending[0]);
      assert.deepEqual(s.auras, []);
      assert.deepEqual(s.relics, []);
    }
    assert.equal(s.stage, i);
    assert.equal(s.xp, i === REALMS.length - 1 ? 0 : 7);
  }
  assert.equal(REALMS[s.stage], '登仙后期');
  assert.equal(s.fates.length, 9);
  assert.equal(stats(s).root, 18);
  reject(s, 'advance');
  for (let i = 0; i < 32; i++) play(s, 'month');
  assert.equal(s.log.length, 24);
});

test('旧档保留境界、三印、战斗回合与行囊，损坏的功法和气运不可读入', () => {
  const legacy = {
    version: 1, stage: 4, hp: 427, mp: 108, xp: 11, month: 9, ap: 7, stones: 500, place: 'cave',
    seals: ['bridge', 'sect', 'cave'], wins: 1, bag: { sword: 1, fish: 2, herb: 0, pill: 2, dew: 1 },
    favor: { cat: 1, master: 1, healer: 1, trader: 0 }, gifted: {}, log: ['旧日'], story: null,
    lastStory: 2, fight: { kind: 'dragon', turn: 2, hp: 300 },
  };
  const s = readSave(legacy);
  assert.equal(REALMS[s.stage], '金丹初期');
  assert.equal(s.equipped.skill, 'pine');
  assert.equal(s.equipped.mind, 'dragon');
  assert.deepEqual(s.bag, legacy.bag);
  assert.deepEqual(s.seals, legacy.seals);
  assert.equal(s.fight.hp, 300);
  assert.ok(enemy(s).heavy);
  reject(s, 'equip', 'flow');
  play(s, 'guard');
  reject(s, 'guard');
  assert.equal(readSave({ ...s, pending: ['edge'] }), null);
  assert.equal(readSave({ ...s, equipped: { ...s.equipped, guard: 'pine' } }), null);
});

test('六域勘舆、讨伐、神通解锁和月度刷新', () => {
  const s = newGame();
  reject(s, 'birth', 'body,body,friend');
  play(s, 'birth', 'body,blade,sage');
  assert.equal(s.hp, 450);
  assert.equal(stats(s).attack, 56);
  reject(s, 'birth', 'herb,blade,sage');
  const region = activeRegion(s);
  play(s, 'travel', region);
  assert.equal(s.ap, 17);
  assert.equal(stats(s).practice, 56);
  play(s, 'survey');
  reject(s, 'survey');
  play(s, 'travel', 'thunder');
  play(s, 'hunt');
  play(s, 'skill');
  play(s, 'guard');
  play(s, 'skill');
  play(s, 'skill');
  play(s, 'strike');
  reject(s, 'hunt');
  assert.deepEqual(s.auras, [region, 'thunder']);
  assert.deepEqual(s.relics, ['thunder']);
  assert.equal(s.books.thunder, 1);
  reject(s, 'equip', 'thunder');
  play(s, 'month');
  assert.notEqual(activeRegion(s), region);
  assert.deepEqual(s.hunted, []);
  assert.deepEqual(s.relics, ['thunder']);
  play(s, 'hunt');
});

test('劫灵指定奇珍，退出与落败保留材料，击败才扣款和改命', () => {
  const s = readSave({ ...newGame(), version: 1, stage: 3 });
  const p = stats(s);
  s.xp = p.target;
  s.bag.dew = 1;
  s.auras = ['wind'];
  s.relics = ['wind'];
  reject(s, 'advance', 'mortal');
  s.auras.push('water');
  s.relics.push('water');
  const stones = s.stones;
  play(s, 'advance', 'mortal');
  play(s, 'flee');
  s.hp = 1;
  play(s, 'advance', 'mortal');
  play(s, 'strike');
  assert.equal(s.fight, null);
  assert.equal(s.bag.dew, 1);
  assert.equal(s.stones, stones);
  play(s, 'month');
  play(s, 'advance', 'mortal');
  reject(s, 'ultimate');
  play(s, 'strike');
  play(s, 'guard');
  play(s, 'strike');
  play(s, 'ultimate');
  assert.equal(s.fight.focus, 0);
  s.fight.hp = 1;
  play(s, 'strike');
  assert.equal(s.stones, stones - p.cost);
  assert.equal(s.bag.dew, 0);
  assert.equal(s.pending.length, 3);
  assert.equal(REALMS[s.stage], '结晶初期');
});

test('宗务每月限交一次，贡献兑换不影响累计晋升，论道心得可用于参悟', () => {
  const s = newGame();
  play(s, 'offer');
  play(s, 'discuss', 'cat');
  reject(s, 'discuss', 'cat');
  play(s, 'travel', 'sect');
  play(s, 'join');
  for (let n = 0; n < 3; n++) {
    play(s, 'gather');
    play(s, 'gather');
    play(s, 'travel', friendPlace(s, 'master'));
    play(s, 'discuss', 'master');
    play(s, 'travel', 'sect');
    play(s, 'submit', 'herbs');
    reject(s, 'submit', 'herbs');
    play(s, 'month');
  }
  play(s, 'redeem', 'crane');
  reject(s, 'redeem', 'crane');
  assert.equal(sect(s).name, '内门弟子');
  assert.equal(s.contribution, 5);
  assert.equal(s.merit, 45);
  play(s, 'equip', 'crane');
  const base = moveInfo(s, 'strike').damage;
  play(s, 'study', 'crane');
  assert.ok(moveInfo(s, 'strike').damage > base);
  reject(s, 'study', 'crane');
});

test('道友独立进阶，知己同行到月底，六域赶路减免随同行结束', () => {
  const s = newGame();
  const first = friendStage(s, 'trader');
  play(s, 'travel', friendPlace(s, 'trader'));
  reject(s, 'invite', 'trader');
  s.favor.trader = 3;
  play(s, 'invite', 'trader');
  reject(s, 'invite', 'trader');
  const ap = s.ap;
  play(s, 'travel', 'water');
  assert.equal(s.ap, ap);
  assert.equal(friendPlace(s, 'trader'), 'water');
  play(s, 'month');
  assert.equal(s.ally, null);
  play(s, 'travel', 'fire');
  assert.equal(s.ap, 29);
  for (let i = 0; i < 3; i++) play(s, 'month');
  assert.equal(friendStage(s, 'trader'), first + 1);
  assert.equal(s.stage, 0);
});

function walkTo(s, cell) {
  play(s, 'walk', String(cell.index));
  assert.equal(currentCell(s).index, cell.index);
}

function finishFight(s) {
  s.fight.hp = 1;
  return play(s, 'strike');
}

test('天下图按种子生成六域，移动按途经地形扣行动、驱雾，过月只刷新采集', () => {
  const s = newGame(943);
  const map = landscape(s);
  assert.equal(map.length, 63);
  assert.deepEqual(landscape(newGame(943)), map);
  assert.notDeepEqual(landscape(newGame(944)), map);
  for (const id of REGION_IDS) {
    for (const kind of ['mine', 'ruin', 'portal', 'herbs', 'cache', 'spring']) {
      assert.equal(map.filter(c => c.region === id && c.kind === kind).length, 1);
    }
  }
  const cell = point(s, 'herbs', 'wind');
  const { path, cost } = routeTo(s, cell.index);
  let at = s.world.pos;
  for (const next of path) {
    assert.equal(distance(at, next), 1);
    at = next;
  }
  assert.equal(path.reduce((n, i) => n + TERRAINS[map[i].land][1], 0), cost);
  s.ap = cost - 1;
  reject(s, 'walk', String(cell.index));
  reject(s, 'walk', '-1');
  s.ap = 30;
  walkTo(s, cell);
  assert.equal(s.ap, 30 - cost);
  assert.ok(path.every(i => s.world.seen.includes(i)));
  play(s, 'search');
  reject(s, 'search');
  const saved = readSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved.world, s.world);
  play(saved, 'month');
  assert.deepEqual(landscape(saved), map);
  play(saved, 'search');
  assert.equal(saved.bag.herb, 9);
  walkTo(saved, point(saved, 'ruin', 'wind'));
  play(saved, 'delve');
  finishFight(saved);
  assert.equal(saved.world.jade, 1);
  play(saved, 'month');
  reject(saved, 'delve');
});

test('迁移第二版六域斗法存档时保留月份、对手、伤害和所在传送阵', () => {
  const old = newGame();
  play(old, 'month');
  play(old, 'travel', 'water');
  play(old, 'hunt');
  play(old, 'strike');
  old.version = 2;
  delete old.world;
  delete old.favor.bat;
  delete old.favor.dragon;
  const s = readSave(old);
  assert.equal(s.version, 3);
  assert.equal(s.world.auction.month, 6);
  assert.equal(s.world.pos, point(s, 'portal', 'water').index);
  assert.equal(s.favor.dragon, 0);
  assert.deepEqual(s.fight, old.fight);
  play(s, 'flee');
  s.world.seen = [];
  assert.equal(readSave(s), null);
});

test('已有天下图补上道友行囊时保留种子、拍品和矿权，损坏的出价不可读入', () => {
  const old = newGame(1302);
  delete old.world.people;
  delete old.world.peace;
  const s = readSave(old);
  assert.deepEqual(s.world.mines, old.world.mines);
  assert.deepEqual(s.world.auction, old.world.auction);
  assert.equal(s.world.seed, old.world.seed);
  assert.equal(s.world.people.master.manuals.length, 0);
  s.world.auction.price = 9999;
  assert.equal(readSave(s), null);
});

test('月度机缘限定地点与场次，私藏失物会结怨，过月后不能用旧选项', () => {
  const s = newGame(3);
  const e = opportunity(s);
  reject(s, 'claim', e.token);
  walkTo(s, e.cell);
  reject(s, 'search');
  play(s, 'claim', e.token);
  assert.equal(s.world.jade, 1);
  assert.equal(s.favor[e.a], -1);
  assert.equal(opportunity(s), null);
  reject(s, 'aid', e.token);
  play(s, 'month');
  const next = opportunity(s);
  walkTo(s, next.cell);
  reject(s, 'aid', e.token);
  const score = relation(s, next.a, next.b);
  play(s, 'aid', next.token);
  assert.equal(relation(s, next.a, next.b), Math.max(-3, score - 1));
  assert.equal(s.bag.dew, 1);
});


function joinCloud(seed) {
  const s = newGame(seed);
  play(s, 'offer');
  play(s, 'travel', 'sect');
  play(s, 'join');
  s.ap = 30;
  return s;
}

test('守矿胜利取消来袭，过月只分红一次，守矿落败则立即易主', () => {
  const s = joinCloud(47);
  const { target, from } = s.world.threat;
  walkTo(s, point(s, 'mine', target));
  reject(s, 'raid');
  play(s, 'fortify');
  assert.equal(defense(s, target), 2);
  play(s, 'defend');
  reject(s, 'month');
  const lost = readSave(structuredClone(s));
  lost.hp = 1;
  play(lost, 'strike');
  assert.equal(lost.world.mines[target].owner, from);
  assert.equal(lost.world.threat, null);
  assert.equal(lost.merit, 0);
  finishFight(s);
  assert.equal(s.world.threat, null);
  assert.equal(s.world.mines[target].owner, 'cloud');
  assert.equal(s.merit, 25);
  reject(s, 'defend');
  const stones = s.stones;
  s.world.supplies = 43;
  play(s, 'month');
  assert.equal(s.stones, stones + 24);
  assert.equal(s.world.supplies, 43);
});

test('敌军强于守备时占矿，平局消耗一层增兵，金兰会避开自己的军队', () => {
  const s = joinCloud(71);
  const t = s.world.threat;
  t.power = 2;
  const lord = HOUSES[t.from].lord;
  s.favor[lord] = 3;
  play(s, 'swear', lord);
  assert.equal(defense(s, t.target), 1);
  const guarded = structuredClone(s);
  play(s, 'month');
  assert.equal(s.world.mines[t.target].owner, t.from);
  walkTo(guarded, point(guarded, 'mine', t.target));
  play(guarded, 'fortify');
  play(guarded, 'month');
  assert.deepEqual(guarded.world.mines[t.target], { owner: 'cloud', fort: 0 });
});

test('夺矿按战前亲友结算，攻山破阵后可读档接战掌门，军资和奖励只结算一次', () => {
  let s = joinCloud(632);
  const mine = holding(s, 'tide')[0];
  s.world.links['master:dragon'] = 2;
  const affected = warWitnesses(s, 'tide');
  const old = { ...s.favor };
  walkTo(s, point(s, 'mine', mine));
  const outsider = structuredClone(s);
  outsider.seals = ['bridge'];
  reject(outsider, 'raid');
  play(s, 'raid');
  finishFight(s);
  assert.equal(holding(s).length, 3);
  for (const id of affected) assert.equal(s.favor[id], old[id] - 1);
  assert.equal(s.world.supplies, 6);
  play(s, 'travel', 'sect');
  s.ap = 30;
  walkTo(s, point(s, 'gate', 'tide'));
  reject(s, 'siege');
  s.merit = 100;
  s.hp = 173;
  play(s, 'siege');
  assert.equal(s.world.supplies, 1);
  finishFight(s);
  assert.equal(s.fight.kind, 'lord');
  assert.equal(s.hp, 173);
  assert.deepEqual(s.world.branches, []);
  s = readSave(JSON.parse(JSON.stringify(s)));
  assert.equal(enemy(s).name, FRIENDS.dragon.name);
  finishFight(s);
  assert.equal(s.world.supplies, 1);
  assert.equal(s.merit, 180);
  assert.equal(holding(s, 'tide').length, 0);
  assert.deepEqual(s.world.branches, ['tide']);
  reject(s, 'siege');
  play(s, 'month');
  assert.notEqual(s.world.threat?.from, 'tide');
});

test('义结金兰会影响亲友，可调停嫌隙或引荐，每月共用一次机会', () => {
  const s = newGame(32);
  reject(s, 'swear', 'dragon');
  s.favor.dragon = 3;
  s.world.links['trader:dragon'] = 2;
  play(s, 'swear', 'dragon');
  assert.equal(s.favor.trader, 1);
  assert.equal(relation(s, 'bat', 'dragon'), -2);
  reject(s, 'introduce', 'bat');
  play(s, 'mediate', 'bat');
  assert.equal(relation(s, 'dragon', 'bat'), 0);
  assert.equal(s.favor.bat, 1);
  reject(s, 'introduce', 'bat');
  play(s, 'month');
  play(s, 'introduce', 'trader');
  assert.equal(s.favor.trader, 2);
  play(s, 'part', 'dragon');
  assert.equal(s.world.sworn, null);
  assert.equal(s.favor.dragon, 1);
  reject(s, 'part', 'dragon');
});


test('竞价需在桃溪镇，过期报价不可重放，有人加价时不扣款，拍到秘籍可修习', () => {
  let s = newGame(431);
  const first = lotDetails(s);
  reject(s, 'bid', first.token);
  play(s, 'travel', 'town');
  s.stones = first.base - 1;
  reject(s, 'bid', first.token);
  s.stones = 2000;
  // 敌意使最低估价超过起拍价一档，保证至少有一轮玩家被反超。
  for (const id of Object.keys(FRIENDS)) s.favor[id] = -3;
  play(s, 'bid', first.token);
  assert.equal(s.stones, 2000);
  assert.ok(s.world.auction.leader);
  reject(s, 'bid', first.token);
  const saved = JSON.parse(JSON.stringify(s));
  s = readSave(saved);
  assert.equal(lotDetails(s).next, first.base + 2 * first.step);
  for (let i = 0; i < 3; i++) {
    const before = s.stones;
    const lot = lotDetails(s);
    let price;
    for (let n = 0; n < 12 && s.world.auction.index === i; n++) {
      const offer = lotDetails(s);
      price = offer.next;
      play(s, 'bid', offer.token);
      if (s.world.auction.index === i) assert.equal(s.stones, before);
    }
    assert.equal(s.stones, before - price);
    assert.equal(s.world.auction.index, i + 1);
    if (lot.book) {
      assert.equal(s.books[lot.id], 1);
      play(s, 'equip', lot.id);
    }
  }
  assert.equal(lotDetails(s), null);
  assert.equal(s.world.history.length, 3);
  reject(s, 'passLot', first.token);
});

test('寄拍先托管，撤拍原数退还，离场过月自动落槌且不会重复发放', () => {
  const s = newGame(942);
  play(s, 'travel', 'town');
  s.world.jade = 1;
  play(s, 'reserve', 'jade');
  assert.equal(s.world.jade, 0);
  reject(s, 'consign', 'pill');
  play(s, 'withdraw');
  assert.equal(s.world.jade, 1);
  reject(s, 'withdraw');
  play(s, 'consign', 'jade');
  const manual = readSave(structuredClone(s));
  play(manual, 'hammer');
  reject(manual, 'hammer');
  reject(manual, 'consign', 'pill');
  const before = s.stones;
  play(s, 'travel', 'bridge');
  play(s, 'month');
  assert.equal(s.world.auction.month, 6);
  assert.equal(s.world.auction.consignment, null);
  assert.equal(s.world.jade, manual.world.jade);
  assert.equal(s.stones, manual.stones);
  assert.ok(s.world.jade ? s.stones === before : s.stones >= before + 162);
  assert.equal(s.world.history.length, 4);
  play(s, 'month');
  assert.equal(s.stones, manual.stones);
  assert.equal(s.world.history.length, 4);
  play(s, 'travel', 'town');
  play(s, 'reserve', 'pill');
  reject(s, 'hammer');
  reject(s, 'bid', lotDetails(s).token);
  play(s, 'month');
  play(s, 'hammer');
  play(s, 'passLot', lotDetails(s).token);
  assert.equal(s.world.history.length, 6);
});


test('拜访与切磋锁定道友实际落脚格，切磋中读档保留地点', () => {
  let s = newGame(184);
  const target = whereabouts(s, 'healer');
  assert.equal(target.place, 'field');
  const other = landscape(s).find(cell => cell.kind === 'spring' && cell.region === landscape(s)[target.index].region);
  walkTo(s, other);
  s.favor.healer = 2;
  reject(s, 'discuss', 'healer');
  reject(s, 'spar', 'healer');
  const route = routeTo(s, target.index);
  s.ap = route.cost - 1;
  reject(s, 'visit', 'healer');
  s.ap = 30;
  play(s, 'visit', 'healer');
  assert.equal(s.ap, 30 - route.cost);
  assert.ok(whereabouts(s, 'healer').here);
  play(s, 'spar', 'healer');
  s = readSave(JSON.parse(JSON.stringify(s)));
  assert.equal(s.world.pos, target.index);
  finishFight(s);
  play(s, 'invite', 'healer');
  play(s, 'travel', 'town');
  assert.ok(whereabouts(s, 'healer').here);
});

test('掌门交情换取三个月双向停战，到期恢复出征', () => {
  const s = joinCloud(912);
  const { from } = s.world.threat;
  const lord = HOUSES[from].lord;
  reject(s, 'parley', from);
  s.favor[lord] = 2;
  s.merit = 100;
  const mine = holding(s, from)[0];
  play(s, 'parley', from);
  assert.equal(s.favor[lord], 1);
  assert.equal(s.world.threat, null);
  assert.equal(s.world.peace[from], s.month + 2);
  reject(s, 'parley', from);
  walkTo(s, point(s, 'mine', mine));
  reject(s, 'raid');
  play(s, 'travel', 'sect');
  s.ap = 30;
  walkTo(s, point(s, 'gate', from));
  for (let n = 0; n < 3; n++) {
    const threat = s.world.threat;
    if (threat?.from === from) assert.notEqual(s.world.mines[threat.target].owner, 'cloud');
    // 固定第三方来袭强度，避免失去第二座灵矿改变攻山条件。
    if (threat) threat.power = 1;
    reject(s, 'siege');
    play(s, 'month');
  }
  play(s, 'siege');
  assert.equal(s.fight.kind, 'siege');
});

test('竞拍者用自己的灵石收书，好友可当面请教，读档后无法再次领悟', () => {
  const s = newGame(667);
  play(s, 'travel', 'town');
  assert.ok(auctionRivals(s).every(row => row.estimate === null));
  s.favor.trader = 3;
  assert.ok(auctionRivals(s).every(row => Number.isInteger(row.estimate)));
  play(s, 'passLot', lotDetails(s).token);
  play(s, 'passLot', lotDetails(s).token);
  const lot = lotDetails(s);
  const bidders = auctionRivals(s);
  const previous = Object.fromEntries(bidders.map(({ id }) => [id, s.world.people[id].stones]));
  play(s, 'passLot', lot.token);
  const teacher = bidders.find(({ id }) => s.world.people[id].manuals.includes(lot.id)).id;
  assert.ok(previous[teacher] - s.world.people[teacher].stones >= lot.base);
  const token = teacher + ':' + lot.id;
  s.ap = 30;
  if (!whereabouts(s, teacher).here) {
    reject(s, 'apprentice', token);
    play(s, 'visit', teacher);
  }
  s.favor[teacher] = 1;
  s.insight = 4;
  reject(s, 'apprentice', token);
  s.favor[teacher] = 2;
  play(s, 'apprentice', token);
  assert.equal(s.insight, 0);
  assert.equal(s.books[lot.id], 1);
  const restored = readSave(structuredClone(s));
  restored.insight = 4;
  reject(restored, 'apprentice', token);
});
