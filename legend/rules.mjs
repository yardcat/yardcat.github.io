// 方位按顺时针编号。对面、相邻阵位与射界共用这张表。
export const LANES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const DIRECTIONS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
export const CHAPTERS = ['探关', '疾袭', '铁阵', '焚关', '迷阵', '破晓'];
export const opposite = lane => (lane + 4) % 8;
export const adjacent = (lane, other) => Math.abs(lane - other) === 1 || Math.abs(lane - other) === 7;
export const covers = (lane, other) => lane === other || adjacent(lane, other);

const branch = (name, tag, effect, value, desc) => ({ name, tag, effect, value, desc });
const hero = (school, name, art, move, power, interval, hits, desc, paths) =>
  ({ school, name, art, move, power, interval, hits, desc, paths });

const heroes = {
  shaolin: hero('少林', '行岳', 0, '伏虎棍', 24, 1.6, 3, '长棍横扫，同路最多击中 {hits} 人。', [
    branch('金钟护关', '守御', 'block', 2, '每波拦下守区内前 {v} 名触火的小兵，免去伤害。'),
    branch('降魔震地', '破甲', 'quake', 3, '每第三棍震击三路，命中者护甲失效 {v} 秒。'),
  ]),
  wudang: hero('武当', '沈听澜', 1, '三才剑', 20, 1.5, 3, '御剑齐发，{hits} 剑追击同一个敌人。', [
    branch('剑雨千峰', '群攻', 'rain', 6, '每轮出 {v} 剑，优先分散攻击。每名敌人最多承受 2 剑。'),
    branch('一剑归元', '破甲', 'one', 80, '飞剑合一，优先精英和首领。伤害提高 {v}%，无视护甲。'),
  ]),
  tang: hero('唐门', '唐疏影', 2, '青芒刺', 16, 0.8, 1, '飞镖淬毒，每秒 4 点，持续 4 秒，最多三层。', [
    branch('百花瘴', '传毒', 'spread', 3, '带毒敌人倒下时，向同路最近 {v} 人各传一层毒。'),
    branch('断脉针', '爆发', 'burst', 90, '第三层毒立即引爆，清空层数并造成 {v} 点无视护甲的伤害。'),
  ]),
  emei: hero('峨眉', '叶知微', 3, '拂花指', 28, 1.2, 1, '飞花伤敌，每波开始为盟火加 25 点护盾。', [
    branch('莲灯长明', '护火', 'lotus', 60, '开局护盾增至 {v} 点。无漏敌过波，再修复 20 点盟火。'),
    branch('照水流光', '助阵', 'haste', 20, '放弃开局护盾，左右相邻侠客攻击间隔缩短 {v}%。'),
  ]),
  beggar: hero('丐帮', '陆九', 4, '拦路杖', 32, 1.4, 1, '杖击使敌人减速 30%，持续 2 秒。', [
    branch('醉步回风', '击退', 'push', 20, '每第三杖击退同路前三名非首领敌人，后退全程的 {v}%。'),
    branch('缠龙索', '牵制', 'bind', 25, '减速同路前三人，受影响者受到的直接伤害提高 {v}%。'),
  ]),
  spear: hero('赤霄门', '燕红缨', 5, '回马枪', 30, 1.8, 4, '长枪贯阵，同路最多刺穿 {hits} 人。', [
    branch('燎原势', '火攻', 'flame', 18, '枪过留火 3 秒，每秒造成 {v} 点伤害。同路只刷新时间。'),
    branch('破阵锋', '追击', 'thrust', 3, '只刺最前一人，造成 {v} 倍伤害。击倒目标后追加一次刺击。'),
  ]),
};

const book = (name, value, desc, needs = '', weight = 10) => ({ name, value, desc, needs, weight, limit: 2 });
const books = {
  link: book('八阵图', 0.5, '合招冷却缩短 {v} 秒。'),
  shield: book('挑灯诀', 15, '每波为盟火增加 {v} 点护盾。'),
  move: book('回风步', 40, '本波首次换位的侠客，下次直接伤害提高 {v}%。'),
  reach: book('借力篇', 10, '支援邻路的伤害系数增加 {v} 个百分点。'),
  boss: book('破军策', 12, '对精英和首领的直接伤害提高 {v}%。'),
  flock: book('雁行谱', 1, '本波首次合招额外命中同路 {v} 人。'),
  poison: book('淬毒谱', 2, '每层毒每秒额外造成 {v} 点伤害。', 'tang'),
  echo: book('听雨录', 20, '飞剑向同路另一人弹射，造成原伤害的 {v}%。', 'wudang'),
  lamp: book('燃灯经', 10, '过波时若护盾未破，修复 {v} 点盟火。', 'emei'),
};

const enemy = (name, art, hp, seconds, damage, hint, armor = 0) =>
  ({ name, art, hp, seconds, damage, hint, armor });
const boss = (name, art, hp, hint) => ({ ...enemy(name, art, hp, 22, 100, hint), boss: true });
const enemies = {
  raider: enemy('弯刀兵', 0, 30, 12, 45, '结队冲向烽台。横扫、贯穿或合招可以同时击中多名敌人。'),
  rider: enemy('快刀骑', 1, 24, 7, 60, '只需 {seconds} 秒就能突到盟火前，注意马蹄预警。'),
  iron: enemy('铁面卫', 2, 180, 15, 120, '重甲精英。用武当合剑、少林震地或两翼合招破甲。', 40),
  archer: enemy('火弩手', 3, 42, 14, 45, '半途架弩 {windup} 秒，发射火箭，额外伤火 {fire} 点。'),
  drum: enemy('战鼓手', 4, 70, 14, 60, '让同路其他敌人加速 {rally}%，同类光环不叠加。'),
  banner: boss('断旗校尉', 5, 420, '每 {period} 秒挥旗，使同路小兵加速 {rally}%，持续 {duration} 秒。'),
  wind: boss('逐风使', 6, 720, '剩 {trigger}% 气血时亮旗 {windup} 秒，随后转到对面山道。留好换位次数。'),
  armor: boss('玄甲将', 7, 1100, '每 {period} 秒披甲 {duration} 秒，减伤 {guard}%。趁间隙集火。'),
  bow: boss('烽镝侯', 8, 1500, '每 {period} 秒点名一路，{windup} 秒后射出火矢，伤害 {fire} 点。正面站人可以拦截。'),
  twin: boss('双影客', 9, 2100, '剩 {trigger}% 气血时分身，各继承 {inherit}% 最大气血，从相对两路进攻。'),
  king: boss('朔夜王', 10, 2800, '剩 {trigger}% 气血时召铁面卫，剩 {flank}% 时召两翼快刀骑。'),
};

// 机制由引擎实现，触发条件、效果和图鉴中的提示共用下面的参数。
enemies.archer.skill = { windup: 3, fire: 40 };
enemies.drum.skill = { rally: 20 };
enemies.banner.skill = { period: 6, duration: 3, rally: 30 };
enemies.wind.skill = { trigger: 50, windup: 3 };
enemies.armor.skill = { period: 8, duration: 4, guard: 60 };
enemies.bow.skill = { period: 7, windup: 3, fire: 100 };
enemies.twin.skill = { trigger: 50, inherit: 25 };
enemies.king.skill = { trigger: 60, flank: 30 };

export function enemyHint(def) {
  const values = { seconds: def.seconds, ...def.skill };
  return def.hint.replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(values, name) ? values[name] : token);
}

export const enemyHealth = (config, diff, wave, unit) => Math.max(1, Math.round(unit.hp *
  (unit.boss ? 1 : 1 + (wave - 1) * config.combat.growth / 100) * config.difficulties[diff].health));

const difficulty = (name, life, health, speed, swaps, extra, lock, hint) =>
  ({ name, life, health, speed, swaps, extra, lock, hint });
const difficulties = {
  easy: difficulty('初试', 1200, 0.8, 0.9, 2, false, false, '轻装来敌，每波可以换位两次。'),
  normal: difficulty('侠客', 1000, 1, 1, 1, false, false, '标准强度，每波有一次换位机会。'),
  hard: difficulty('宗师', 900, 1.2, 1.1, 1, true, false, '每章第四波多一名铁面卫。'),
  extreme: difficulty('绝境', 800, 1.4, 1.15, 1, true, true, '铁面卫增援，首领波战中无法换位。'),
};

// 简写只用于录入。工坊及存档中的每批都显式保存秒数、方向和每路人数。
function group(at, lanes, each = 1, enemy = 'raider') {
  return { at, lanes: lanes.split(' '), enemy, each };
}
const all = LANES.join(' ');
const axes = 'N E S W';
const diagonals = 'NE SE SW NW';
const g = group;
const waves = [
  [g(0, 'N', 2), g(5, 'N', 2), g(10, 'N', 2)],
  [g(0, 'N', 2), g(5, 'NE', 2), g(11, 'N NE', 2)],
  [g(0, 'E W', 2), g(7, 'E W', 2), g(13, 'W', 2)],
  [g(0, 'W N', 2), g(6, 'E', 3), g(13, 'N E W', 2)],
  [g(0, 'N', 3), g(2, 'N', 1, 'banner'), g(7, 'W E', 2), g(14, 'N', 3)],

  [g(0, 'N NE E', 3), g(8, 'E', 2, 'rider'), g(16, 'N NE', 2)],
  [g(0, 'S SW W', 3), g(6, 'SW W', 1, 'rider'), g(14, 'S W', 3)],
  [g(0, 'W SE NE', 3), g(8, 'W NE', 2, 'rider'), g(17, 'W SE NE', 2)],
  [g(0, 'NW E S', 3), g(8, 'S E', 2, 'rider'), g(14, 'NW E S', 3)],
  [g(0, 'NE', 1, 'wind'), g(1, 'E N W', 3), g(9, 'S W', 2, 'rider'), g(16, 'SW S', 2)],

  [g(0, axes, 3), g(3, 'SW', 1, 'iron'), g(9, 'N S', 2), g(17, 'E W', 2)],
  [g(0, axes, 4), g(0, 'N'), g(0, 'NE', 1, 'iron'), g(9, axes), g(18, axes)],
  [g(0, 'NW SE', 1, 'iron'), g(0, axes, 3), g(8, 'E S', 2, 'rider'), g(16, axes, 2)],
  [g(0, axes, 4), g(4, 'NE SW', 1, 'iron'), g(8, 'N W', 2, 'rider'), g(17, axes, 2)],
  [g(0, 'E', 1, 'armor'), g(0, axes, 3), g(5, 'NW', 1, 'iron'), g(11, 'N S', 2, 'rider'), g(18, 'E W', 3)],

  [g(0, axes, 3), g(4, 'NE SW', 2, 'archer'), g(9, 'W E', 1, 'iron'), g(18, axes, 2)],
  [g(0, diagonals, 3), g(3, 'E W', 2, 'archer'), g(10, 'SE NW E', 2, 'rider'), g(17, diagonals, 2)],
  [g(0, axes, 3), g(3, 'NW SE', 2, 'archer'), g(7, 'N S', 1, 'iron'), g(12, 'E W', 2, 'rider'), g(18, axes, 2)],
  [g(0, diagonals, 4), g(1, 'S N', 2, 'archer'), g(8, 'SW NE', 1, 'iron'), g(15, diagonals, 2, 'rider')],
  [g(0, 'SW', 1, 'bow'), g(0, axes, 3), g(4, 'NE W', 2, 'archer'), g(10, 'E N', 1, 'iron'), g(17, axes, 2)],

  [g(0, axes, 3), g(1, 'N W', 1, 'drum'), g(6, diagonals, 2), g(10, 'NE SW', 1, 'iron'), g(17, axes, 2, 'rider')],
  [g(0, diagonals, 3), g(0, 'NW SE', 1, 'drum'), g(6, axes, 3), g(10, 'S E', 2, 'archer'), g(18, diagonals, 2, 'rider')],
  [g(0, axes, 4), g(0, 'E S', 1, 'drum'), g(4, 'SW NE', 1, 'iron'), g(10, 'NW SE', 2, 'archer'), g(18, axes, 3)],
  [g(0, diagonals, 4), g(1, 'NE SW', 1, 'drum'), g(5, 'E W', 1, 'iron'), g(10, 'S N', 2, 'archer'), g(14, axes, 2, 'rider'), g(18, diagonals, 2)],
  [g(0, 'N', 1, 'twin'), g(0, axes, 3), g(6, diagonals, 2), g(9, 'W E', 1, 'drum'), g(12, 'E W', 1, 'iron'), g(17, diagonals, 2, 'rider')],

  [g(0, all, 2), g(3, 'SW NE', 1, 'iron'), g(9, axes, 2, 'rider'), g(13, 'N S', 2, 'archer'), g(18, diagonals, 3)],
  [g(0, all, 2), g(1, 'N E W', 1, 'drum'), g(6, 'W E', 1, 'iron'), g(9, diagonals, 2, 'rider'), g(18, axes, 4)],
  [g(0, all, 3), g(1, 'NE SW', 1, 'iron'), g(4, 'NW SE', 2, 'archer'), g(10, axes, 2, 'rider'), g(18, diagonals, 3)],
  [g(0, all, 3), g(2, 'E W', 1, 'drum'), g(4, 'S N', 1, 'iron'), g(8, diagonals, 2, 'rider'), g(12, 'W E', 2, 'archer'), g(18, axes, 3)],
  [g(0, all, 2), g(0, 'N', 1, 'king'), g(6, 'NE NW', 1, 'drum'), g(10, axes, 2, 'rider'), g(16, 'E W', 1, 'iron'), g(18, diagonals, 3)],
].map((spawns, i) => ({ wave: i + 1, spawns }));

export const DEFAULTS = {
  version: '1.4.0',
  economy: { slots: 5, start: 60, hire: 60, second: 40, third: 80, reward: 20, bounty: 30 },
  combat: { wing: 70, boost: 25, combo: 40, window: 1.5, cooldown: 4, growth: 4, heal: 30 },
  score: { wave: 10000, bonus: 5000 },
  heroes, books, enemies, difficulties, waves,
};

export const textOf = item => item.desc.replaceAll('{v}', item.value).replaceAll('{hits}', item.hits);
export const countEnemies = groups => groups.reduce((n, row) => n + row.each * row.lanes.length, 0);
export const chapter = wave => CHAPTERS[Math.floor((wave - 1) / 5)];
export const difficultyIds = Object.keys(difficulties);

export function schedule(config, difficultyId, wave) {
  const rows = config.waves[wave - 1].spawns.slice();
  if (config.difficulties[difficultyId].extra && wave % 5 === 4) {
    rows.push(group(5, LANES[Math.floor(wave / 5) % 8], 1, 'iron'));
  }
  return rows.sort((a, b) => a.at - b.at);
}

export function budget(config, wave) {
  const { start, reward, bounty } = config.economy;
  return start + (wave - 1) * reward + Math.floor((wave - 1) / 5) * bounty;
}

export function points(config, cleared, ratio) {
  return config.score.wave * cleared + Math.floor(config.score.bonus * ratio);
}

export function compareScores(a, b) {
  return b.score - a.score || a.ticks - b.ticks || a.time - b.time;
}
