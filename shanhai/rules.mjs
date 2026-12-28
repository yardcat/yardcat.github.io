export const ROWS = 4;
export const COLS = 8;
export const SIZE = ROWS * COLS;
export const DEPLOY = 4;
export const REALMS = ['炼气', '筑基', '金丹', '元婴', '化神', '大乘'];
export const COSTS = [3, 5, 8, 12, 18];
export const ROLES = [
  {
    name: '剑修', start: COLS + 1, hp: 100, power: 15, reach: 3,
    skills: [
      ['御剑', '飞剑刺向最近的敌人'],
      ['分光', '飞剑同时攻击两个敌人'],
      ['回剑', '主目标再中一剑'],
      ['剑灵', '攻击距离增加一格'],
      ['剑阵', '飞剑同时攻击四个敌人'],
      ['归宗', '所有目标再中一剑'],
    ],
  },
  {
    name: '枪客', start: 2, hp: 145, power: 16, reach: 2,
    skills: [
      ['直刺', '长枪刺向两格内的敌人'],
      ['横扫', '横扫攻击范围内的全部敌人'],
      ['破军', '对生命过半的敌人伤害翻倍'],
      ['龙胆', '出招回复 12 点生命'],
      ['震岳', '攻击距离增加一格'],
      ['贯日', '每次横扫连击两次'],
    ],
  },
  {
    name: '武僧', start: 2 * COLS + 2, hp: 195, power: 13, reach: 1,
    skills: [
      ['伏虎', '近身掌击，牵制相邻妖兽'],
      ['金钟', '每次受击减少 5 点伤害'],
      ['反震', '受击后向攻击者反击一掌'],
      ['罗汉', '生命上限增加 120 点'],
      ['铁壁', '每次受击再减 8 点伤害'],
      ['法相', '反击时打出三倍掌力'],
    ],
  },
  {
    name: '弓手', start: 3 * COLS + 1, hp: 92, power: 11, reach: 4,
    skills: [
      ['引弓', '远射四格内的敌人'],
      ['连珠', '每次连射两箭'],
      ['三星', '每次连射三箭'],
      ['穿云', '攻击距离增加两格'],
      ['追月', '每次连射五箭'],
      ['落星', '箭雨同时攻击两个目标'],
    ],
  },
];
export const BEASTS = [
  { name: '狼妖', hp: 46, power: 9, skill: '沿本路前进，扑咬相邻英雄' },
  { name: '山魈', hp: 94, power: 13, skill: '第三次挥斧造成双倍伤害' },
  { name: '蛟龙', hp: 345, power: 21, skill: '每三次攻击，龙息波及其余英雄' },
  { name: '九尾狐', hp: 320, power: 23, skill: '每三次攻击，夺取气血恢复自身' },
];
export const QUALITIES = ['灵器', '宝器', '道器', '仙器'];
// 图集的格位和法宝的效果始终按这个顺序对应。
export const RELICS = [
  ['观星玉', 'reach', 1, () => '攻击距离 +1 格'],
  ['赤霄剑', 'edge', 5, n => `攻击 +${n}`],
  ['玄铁甲', 'guard', 3, n => `每次减伤 ${n} 点`],
  ['回光镜', 'mirror', 1, () => '每三招追加一击'],
  ['长生葫', 'heal', 5, n => `每招回复 ${n} 点生命`],
  ['紫霄珠', 'thunder', 12, n => `引雷跳击另一敌人，造成 ${n} 点伤害`],
  ['烈焰枪', 'fire', 9, n => `火花溅射目标相邻的敌人，伤害 ${n} 点`],
  ['菩提串', 'heart', 38, n => `生命上限 +${n}`],
  ['凝霜扇', 'frost', 1, () => '每三招冰封主目标一回合'],
  ['破云弓', 'crit', 18, n => `双倍暴击概率 +${n}%`],
  ['应龙印', 'dragon', 35, n => `对妖王伤害 +${n}%`],
  ['凤翎', 'rebirth', 1, () => '每波可消耗一次复生，恢复半血'],
];
export const FATES = [
  ['剑心通明', 'edge', '全队攻击 +6', 1],
  ['气血如龙', 'heart', '全队生命上限 +50', 7],
  ['雷灵根', 'thunder', '所有人出招时引雷跳击，伤害 10 点', 5],
  ['借力打力', 'reflect', '每次受击反弹 10 点伤害', 2],
  ['天人合一', 'crit', '全队暴击概率 +15%', 9],
  ['聚灵诀', 'spirit', '每波额外获得 3 点灵气', 0],
  ['春回大地', 'heal', '每位英雄每次出招回复 5 点生命', 4],
  ['身外化身', 'mirror', '全队每三招追加一击', 3],
];

export function stats(run, hero) {
  const base = ROLES[hero.id];
  const rank = hero.rank;
  const gifts = key => run.fates.filter(i => FATES[i][1] === key).length;
  const value = key => hero.gear.reduce((sum, item) => sum + (RELICS[item.id][1] === key ? item.n : 0), 0);
  const rangeUp = [rank >= 3 ? 1 : 0, rank >= 4 ? 1 : 0, 0, rank >= 3 ? 2 : 0];
  return {
    power: base.power + 3 * rank + 6 * gifts('edge') + value('edge'),
    max: base.hp + value('heart') + 50 * gifts('heart') + (hero.id === 2 && rank >= 3 ? 120 : 0),
    reach: base.reach + value('reach') + rangeUp[hero.id],
    guard: value('guard') + (hero.id === 2 ? (rank >= 4 ? 13 : rank >= 1 ? 5 : 0) : 0),
    heal: value('heal') + 5 * gifts('heal') + (hero.id === 1 && rank >= 3 ? 12 : 0),
    mirror: value('mirror') + gifts('mirror'),
    thunder: value('thunder') + 10 * gifts('thunder'),
    fire: value('fire'),
    reflect: 10 * gifts('reflect'),
    dragon: value('dragon'),
    crit: Math.min(100, value('crit') + gifts('crit') * 15),
    frost: value('frost'),
    rebirth: value('rebirth'),
  };
}

function pick(list) {
  return list.splice(Math.floor(Math.random() * list.length), 1)[0];
}

export function rewards(run) {
  const boss = run.wave === 3;
  const pool = RELICS.map((_, i) => i).slice(0, boss ? 12 : 10);
  const gift = boss ? (run.level % 2 ? 10 : 11) : run.wave === 1 ? 0 : 3;
  pool.splice(pool.indexOf(gift), 1);
  const options = [gift, pick(pool), pick(pool)];
  return Array.from({ length: 3 }, () => {
    const id = pick(options);
    const roll = Math.random() + Math.min(.3, (run.level - 1) * .06) + (boss ? .25 : 0);
    const quality = id >= 10 ? 3 : roll > 1.1 ? 3 : roll > .85 ? 2 : roll > .50 ? 1 : 0;
    const base = RELICS[id][2];
    const n = base === 1 ? 1 : Math.round(base * (1 + quality * .32 + Math.random() * .36));
    return { id, n, quality };
  });
}

export function chances() {
  const pool = FATES.map((_, i) => i);
  return Array.from({ length: 3 }, () => pick(pool));
}

// 每组记录行号、离右边缘的格数和妖兽种类，缩短战场时仍能维持前后排顺序。
const WAVES = [
  [[0, 1, 0], [1, 1, 1], [2, 0, 0], [3, 1, 0]],
  [[0, 2, 1], [0, 0, 0], [1, 1, 0], [2, 2, 1], [2, 0, 0], [3, 1, 0]],
  [[0, 2, 1], [0, 0, 0], [1, 2, 0], [1, 0, 2], [2, 1, 0], [3, 2, 0], [3, 0, 1]],
];

export function spawn(run) {
  const depth = run.level - 1;
  const order = Array.from({ length: ROWS }, (_, i) => i);
  const rows = depth ? Array.from({ length: ROWS }, () => pick(order)) : order;
  const pack = WAVES[run.wave - 1].map(([row, offset, type]) => [(rows[row] + 1) * COLS - 1 - offset, type]);
  const free = rows.map(row => row * COLS + DEPLOY);
  for (let i = 0; i < Math.min(ROWS, depth); i++) pack.push([pick(free), i % 2]);
  return pack.map(([p, type], i) => {
    const kind = type === 2 && depth % 2 ? 3 : type;
    const base = BEASTS[kind];
    const max = Math.round(base.hp * (1 + .17 * (run.wave - 1)) * (1 + depth * .46 + depth * depth * .04));
    const power = base.power + run.wave - 1 + depth * (kind >= 2 ? 5 : 3);
    return { id: 'foe' + i, kind, p, max, hp: max, power, hits: 0, frozen: false };
  });
}

export function newRun(anchors = ROLES.map(h => h.start)) {
  const crew = ROLES.map((h, id) => ({
    id, p: anchors[id], home: anchors[id], rank: 0, hp: h.hp, hits: 0, revives: 0, gear: [],
  }));
  const run = {
    crew, level: 1, wave: 1, phase: 'setup', ward: 3, qi: 0, kills: 0, pick: 0,
    steps: [], drops: [], fates: [], choices: [], booty: [], carry: null,
  };
  run.foes = spawn(run);
  return run;
}

export function price(hero) {
  return COSTS[hero.rank] ?? Infinity;
}

export function canPromote(run, h) {
  return (run.phase === 'setup' || run.phase === 'battle') && h.hp > 0 && run.qi >= price(h);
}

export function upgrade(run, incoming = null, id = run.pick) {
  const h = run.crew[id];
  if (!canPromote(run, h)) return false;
  const old = stats(run, h).max;
  const cost = price(h);
  run.qi -= cost;
  h.rank++;
  const bonus = stats(run, h).max - old;
  h.hp += bonus;
  // 出招已确定，途中花的是上一拍的灵气。境界和生命上限随这次动作结算，伤害从下招开始提高。
  if (incoming) {
    const next = incoming.crew[h.id];
    next.rank = h.rank;
    if (next.hp) next.hp += bonus;
    incoming.qi -= cost;
  }
  return true;
}

export function deploy(run, id, p) {
  if (run.phase !== 'setup' || !Number.isInteger(p) || p < 0 || p >= SIZE || p % COLS >= DEPLOY) return false;
  const h = run.crew[id];
  const other = run.crew.find(u => u.p === p);
  if (other) other.p = other.home = h.home;
  h.p = h.home = p;
  run.pick = id;
  return true;
}

export function prepare(run) {
  run.crew.forEach(h => {
    h.p = h.home;
    h.hits = h.revives = 0;
    h.hp = stats(run, h).max;
  });
  run.foes = spawn(run);
  run.phase = 'setup';
  run.qi += run.fates.filter(i => FATES[i][1] === 'spirit').length * 3;
}

export function claim(run, index) {
  if (run.phase !== 'loot' || !run.drops[index]) return;
  const item = run.drops[index];
  const h = run.crew[run.pick];
  h.gear.push(item);
  h.hp = stats(run, h).max;
  run.booty.push(item);
  run.drops = [];
  if (run.wave === 3) {
    run.phase = 'won';
  } else {
    run.wave++;
    prepare(run);
  }
}

export function descend(run, index) {
  if (run.phase !== 'fate' || run.choices[index] === undefined) return;
  run.fates.push(run.choices[index]);
  run.choices = [];
  run.level++;
  run.wave = 1;
  run.ward = Math.min(3, run.ward + 1);
  prepare(run);
}

export function canCarry(run) {
  return run.level === 1 && run.wave === 1 && run.phase === 'setup';
}

export function carry(run, item) {
  if (!canCarry(run)) return;
  run.carry = item ? { hero: run.pick, item } : null;
  for (const h of run.crew) {
    h.gear = item && h.id === run.pick ? [item] : [];
    h.hp = stats(run, h).max;
  }
}

export function bank(data) {
  const run = data.run;
  if (run.phase !== 'won') return;
  for (const item of run.booty) {
    const old = data.vault.find(entry => entry.id === item.id);
    if (!old) data.vault.push(item);
    else if (item.n > old.n || (item.n === old.n && item.quality > old.quality)) Object.assign(old, item);
  }
  data.vault.sort((a, b) => a.id - b.id);
  data.run = newRun(run.crew.map(h => h.home));
}
