import {
  addResidents, changeFavor, FRIENDS, friendPlace, GOODS, initWorld, isMember, locate, PEOPLE, PLACES, rank, REGIONS, REGION_IDS, whereabouts,
  validWorld, validWorldFight, WORLD_COST, WORLD_FIGHTS, worldAction, worldEnemy, worldLoss, worldMonth, worldVictory,
} from './world.mjs?v=3.2.0';

export { FRIENDS, friendPlace, GOODS, isMember, PLACES, rank, REGIONS, REGION_IDS };

export const START = {
  xp: 18, ap: 18, stones: 326, insight: 0,
  bag: { fish: 2, herb: 1, pill: 2, dew: 0, sword: 0 },
};
export const BALANCE = {
  attack: 48, attackStep: 14, practice: 25, practiceStep: 12, heal: 180,
  sellPercent: 60, joinHerbs: 2, joinStones: 60, stipend: 30,
  herbMerit: 15, batMerit: 20, beastMerit: 35,
};
export const sellPrice = id => Math.floor(GOODS[id].price * BALANCE.sellPercent / 100);

export const COST = {
  ...WORLD_COST,
  practice: 5, explore: 3, fish: 3, gather: 3, bat: 4, dragon: 6, survey: 2, hunt: 4, discuss: 2, spar: 3, invite: 1,
};

export const LEVELS = ['炼气', '筑基', '结晶', '金丹', '具灵', '元婴', '化神', '悟道', '羽化', '登仙'];
export const REALMS = LEVELS.flatMap(name => ['初期', '中期', '后期'].map(part => name + part));
export const PATHS = {
  mortal: { name: '人道', quality: 0, aura: 0, treasures: 1 },
  earth: { name: '地道', quality: 1, aura: 3, treasures: 2 },
  heaven: { name: '天道', quality: 2, aura: 6, treasures: 3 },
};
// 每次大境界都有自己的试炼。筑基让玩家先学会集材，之后再面对劫灵。
const TRIALS = [
  null, null,
  { name: '镜中剑影', art: 'girl', source: 'water', rule: 'mirror', hint: '单数回合剑影护体，绝技伤害减半' },
  { name: '金焰劫龙', art: 'dragon', source: 'fire', rule: 'rage', hint: '气血低于一半后，伤害提高五成' },
  { name: '千翼雷灵', art: 'bat', source: 'thunder', rule: 'drain', hint: '被击中损失 45 灵力，身法可化解' },
  { name: '元神剑影', art: 'girl', source: 'earth', rule: 'seal', hint: '被重击命中会清空剑势，身法可化解' },
  { name: '青冥古龙', art: 'dragon', source: 'wood', rule: 'leech', hint: '重击吸取所造成伤害的两倍气血' },
  { name: '问心剑影', art: 'girl', source: 'wind', rule: 'ward', hint: '前三回合伤害减半，神通可穿透' },
  { name: '九霄风灵', art: 'bat', source: 'thunder', rule: 'storm', hint: '每个双数回合都会重击' },
  { name: '天门烛龙', art: 'dragon', source: 'fire', rule: 'sun', hint: '每过一回合，伤害增加一成' },
];

export const BIRTH = {
  blade: ['天生剑骨', '剑攻 +8'],
  body: ['山岳之躯', '气血上限 +90'],
  spirit: ['灵泉入脉', '灵力上限 +60，武技额外回灵 8'],
  sage: ['静中得道', '每次打坐修为 +12'],
  herb: ['草木知音', '采药多得 1 株，回春散多回血 80'],
  friend: ['桃溪故交', '论道心得 +1，每月多得 30 灵石'],
};
export const FATES = {
  edge: ['剑啸长空', '剑攻提高 15%'],
  iron: ['金身护体', '受到的伤害降低 20%'],
  river: ['灵河不息', '每回合结束恢复 15 灵力'],
  echo: ['叠影剑', '武技伤害提高 60%'],
  cloud: ['云中行', '身法完全免伤，额外获得 1 层剑势'],
  moon: ['月下参禅', '打坐修为提高 50%'],
  bloom: ['枯木逢春', '每战首次气血耗尽时，恢复三成气血'],
  sun: ['长虹贯日', '绝技伤害提高 35%'],
  rain: ['甘霖入药', '回春散额外恢复三成气血上限'],
  wave: ['潮生', '开战时自带 2 层剑势'],
  star: ['星火燎原', '神通伤害提高 50%'],
  heart: ['同心问道', '论道心得翻倍'],
};

export const SLOTS = { strike: '武技', skill: '绝技', guard: '身法', ultimate: '神通', mind: '心法' };
export const BOOKS = {
  twig: { name: '折枝剑', slot: 'strike', power: 1, recover: 12 },
  tide: { name: '潮生剑', slot: 'strike', power: 0.95, recover: 28, region: 'water' },
  crane: { name: '白鹤剑', slot: 'strike', power: 1.45, recover: 8, price: 40 },
  flow: { name: '流云斩', slot: 'skill', power: 2, cost: 45 },
  pine: { name: '松风剑诀', slot: 'skill', power: 2.4, cost: 45, source: '拜入栖云宗' },
  blaze: { name: '焚山诀', slot: 'skill', power: 3.4, cost: 75, region: 'fire' },
  gale: { name: '破阵歌', slot: 'skill', power: 3.8, cost: 65, source: '桃溪镇拍卖会' },
  reed: { name: '渡江诀', slot: 'guard', power: 0.9, recover: 30, effect: '免伤', source: '桃溪镇拍卖会' },
  step: { name: '踏溪步', slot: 'guard', power: 0.4, recover: 45, effect: '减伤 87%' },
  drift: { name: '御风行', slot: 'guard', power: 0.65, recover: 20, effect: '免伤', region: 'wind' },
  stars: { name: '落星阵', slot: 'ultimate', power: 4, effect: '耗尽 3 层剑势', source: '筑基时领悟' },
  thunder: { name: '惊雷引', slot: 'ultimate', power: 5.5, cost: 35, effect: '耗尽 3 层剑势', region: 'thunder' },
  spring: { name: '长春经', slot: 'mind', effect: '每回合恢复气血上限的 3%', region: 'wood' },
  cliff: { name: '磐石经', slot: 'mind', effect: '受到的伤害降低 15%', region: 'earth' },
  peak: { name: '凌霄录', slot: 'mind', effect: '剑攻提高 12%', price: 65 },
  dragon: { name: '青麟诀', slot: 'mind', effect: '使用绝技时，额外累积 1 层剑势', source: '守住桃溪' },
};

export const ENEMIES = {
  cat: { name: '橘大侠', hp: 165, attack: 34, move: '鱼骨剑', art: 'cat' },
  bat: { name: '紫翼蝠', hp: 260, attack: 57, move: '振翅', art: 'bat' },
  dragon: { name: '青麟', hp: 980, attack: 112, move: '龙息', art: 'dragon' },
};

export const SEALS = {
  bridge: ['鱼纹印', '在桃溪桥接下橘大侠的挑战，或送它一条鱼干。'],
  sect: ['流云印', '带 2 株灵草和 60 灵石到栖云宗拜师。'],
  cave: ['竹影印', '前往灵竹洞，击退守在洞口的紫翼蝠。'],
};

export const STORIES = [
  {
    title: '雨后药篓', art: 'healer', text: '阿桃把药篓推过来，邀你一起挑草药。',
    choices: [['收下灵草', { herb: 2 }], ['帮她制药', { pill: 1, xp: 12 }]],
  },
  {
    title: '挑担入山', art: 'trader', text: '行舟的扁担断了，他正望着满地货物发愁。',
    choices: [['帮忙送货', { hp: -36, stones: 85 }], ['指条近路', { fish: 2, stones: 15 }]],
  },
  {
    title: '松下听风', art: 'master', text: '松针簌簌，老道用一支竹枝演起了剑法。',
    choices: [['凝神参悟', { mp: -36, xp: 42 }], ['沏茶小憩', { hp: 100, mp: 60, xp: 10 }]],
  },
  {
    title: '猫儿报恩', art: 'cat', text: '橘大侠藏了两只锦囊，只许你挑一个。',
    choices: [['鼓鼓的', { stones: 52 }], ['香香的', { fish: 3, herb: 1 }]],
  },
  {
    title: '潭底微光', art: 'dragon', text: '潭底有一枚龙鳞，水边长着还挂着露珠的灵草。',
    choices: [['潜水寻宝', { mp: -60, dew: 1 }], ['岸边采摘', { herb: 2, xp: 8 }]],
  },
  {
    title: '夜半振翅', art: 'bat', text: '一群紫翼蝠扑向行商，你拔剑出鞘。',
    choices: [['御剑驱赶', { mp: -30, stones: 66, xp: 18 }], ['燃起火把', { stones: 30, xp: 10 }]],
  },
];

export function newGame(seed) {
  return initWorld({
    version: 3, month: 3, place: 'bridge', stage: 0, xp: START.xp,
    hp: 360, mp: 180, ap: START.ap, stones: START.stones,
    bag: { ...START.bag },
    favor: Object.fromEntries(PEOPLE.map(key => [key, 0])), gifted: {}, discussed: [], sparred: [], ally: null,
    seals: [], wins: 0, fight: null, story: null, lastStory: null,
    birth: [], paths: [], fates: [], pending: [], auras: [], relics: [], hunted: [],
    merit: 0, contribution: 0, jobs: [], insight: START.insight,
    books: { twig: 1, flow: 1, step: 1 }, equipped: { strike: 'twig', skill: 'flow', guard: 'step' },
    log: ['三月初，沙沙背着一柄木剑，来到桃溪桥。'],
  }, seed);
}

function learn(s, id, equip = false) {
  if (s.books[id]) return '';
  s.books[id] = 1;
  const slot = BOOKS[id].slot;
  if (slot === 'ultimate' && !rank(s)) return ' · 收录' + BOOKS[id].name + '（筑基可用）';
  if (equip || !s.equipped[slot]) s.equipped[slot] = id;
  return ' · 习得' + BOOKS[id].name;
}

// 旧版在筑基后直接跳到金丹。按境界对应迁移，保留已打到一半的敌人血量和回合。
export function readSave(raw) {
  if (!count(raw?.month) || !raw.month) return null;
  if (raw.version === 3) {
    if (raw.world && typeof raw.world === 'object' && count(raw.world.seed) && !('people' in raw.world) && !('peace' in raw.world)) {
      raw = { ...raw, world: { ...raw.world } };
      addResidents(raw);
    }
    return validSave(raw) ? raw : null;
  }
  if (raw?.version === 2) {
    const s = initWorld({ ...raw, version: 3, favor: { dragon: 0, bat: 0, ...raw.favor } });
    return validSave(s) ? s : null;
  }
  const stages = [2, 3, 4, 5, 9, 10, 11, 15];
  if (raw?.version !== 1 || !Number.isInteger(raw.stage) || stages[raw.stage] === undefined) return null;
  const s = newGame();
  for (const key of ['month', 'place', 'xp', 'hp', 'mp', 'ap', 'stones', 'bag', 'favor', 'gifted',
    'seals', 'wins', 'story', 'lastStory', 'log']) s[key] = raw[key];
  s.stage = stages[raw.stage];
  s.favor = { dragon: 0, bat: 0, ...s.favor };
  initWorld(s, s.world.seed);
  if (!Array.isArray(s.seals)) return null;
  if (s.seals.includes('sect')) learn(s, 'pine', true);
  if (s.wins) learn(s, 'dragon');
  if (rank(s)) learn(s, 'stars');
  s.paths = Array(rank(s)).fill('mortal');
  // 旧玩家已跨过的大境界也应有气运，迁移不能拦住未结算的战斗或奇遇。
  s.fates = ['edge', 'iron', 'moon', 'wave', 'river'].slice(0, rank(s));
  if (raw.fight !== null) {
    if (!has(ENEMIES, raw.fight?.kind)) return null;
    s.fight = { kind: raw.fight.kind, turn: raw.fight.turn, hp: raw.fight.hp, focus: 0, revived: false, rest: false };
  }
  return validSave(s) ? s : null;
}

export function dateLabel(month) {
  const year = Math.ceil(month / 12);
  const names = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  return `${year === 1 ? '元年' : year + '年'}${names[(month - 1) % 12]}月`;
}

export const activeRegion = s => REGION_IDS[(s.month - 1) % REGION_IDS.length];
export const travelCost = (s, place) => place !== s.place && REGION_IDS.includes(place) && s.ally !== 'trader' ? 1 : 0;
// 道友按各自的节奏修炼，切磋时不用沙沙的境界替代对方实力。
export function friendStage(s, key) {
  const { start, pace } = FRIENDS[key];
  return Math.min(REALMS.length - 1, start + Math.floor(Math.max(0, s.month - 3) / pace));
}
export const isChallenge = s => s.place === 'bridge' && !s.seals.includes('bridge');
const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const count = n => Number.isSafeInteger(n) && n >= 0;
const fail = error => ({ error });

export function sect(s) {
  const ranks = ['外门弟子', '内门弟子', '真传弟子', '长老'];
  const thresholds = [0, 40, 100, 200];
  const index = thresholds.filter(value => s.merit >= value).length - 1;
  return { name: ranks[index], next: thresholds[index + 1], stipend: index * BALANCE.stipend, bonus: index * 5 };
}

export function jobs(s) {
  const key = activeRegion(s);
  return {
    herbs: { name: '照料药圃', need: '交灵草 3 株', ready: s.bag.herb >= 3, reward: BALANCE.herbMerit },
    bats: { name: '巡守竹洞', need: '本月击退紫翼蝠', ready: s.hunted.includes('bat'), reward: BALANCE.batMerit },
    beast: { name: '平定灵潮', need: '本月讨伐' + REGIONS[key].foe, ready: s.hunted.includes(key), reward: BALANCE.beastMerit },
  };
}

export function stats(s) {
  const n = s.stage;
  const major = n % 3 === 2 && n + 1 < REALMS.length;
  const root = s.paths.reduce((total, id) => total + PATHS[id].quality, 0);
  const attack = BALANCE.attack + n * BALANCE.attackStep + s.bag.sword * 18 + (s.favor.cat >= 3 ? 8 : 0) +
    (s.birth.includes('blade') ? 8 : 0) + root * 6;
  const practice = BALANCE.practice + rank(s) * BALANCE.practiceStep + (s.favor.master >= 3 ? 10 : 0) + (s.birth.includes('sage') ? 12 : 0) +
    (isMember(s) ? sect(s).bonus : 0);
  const target = n === REALMS.length - 1 ? 0 : 60 + n * 14;
  return {
    hp: 360 + n * 90 + (s.birth.includes('body') ? 90 : 0) + root * 40,
    mp: 180 + n * 30 + (s.birth.includes('spirit') ? 60 : 0),
    attack: Math.round(attack * (s.fates.includes('edge') ? 1.15 : 1) * (s.equipped.mind === 'peak' ? 1.12 : 1)),
    skill: BOOKS[s.equipped.skill].name,
    practice: Math.round(practice * (s.fates.includes('moon') ? 1.5 : 1) * (s.place === activeRegion(s) ? 1.5 : 1)),
    target, major, cost: 40 + n * 8 + (major ? 24 : 0), trial: major ? TRIALS[rank(s) + 1] : null,
    root, heal: BALANCE.heal + (s.birth.includes('herb') ? 80 : 0),
  };
}

export function breakthrough(s, id) {
  const p = stats(s);
  const path = p.major && has(PATHS, id) ? PATHS[id] : null;
  const next = REALMS[s.stage + 1];
  if (!next) return { error: '境界已圆满' };
  if (p.major && !path) return { error: '请先选定突破之道' };
  const missing = [];
  if (s.xp < p.target) missing.push(`修为 ${p.target - s.xp}`);
  if (!s.bag.dew) missing.push('凝露丹 1 枚');
  if (s.stones < p.cost) missing.push(`灵石 ${p.cost - s.stones}`);
  if (path && s.auras.length < path.aura) missing.push(`灵气 ${path.aura - s.auras.length} 种`);
  if (path && s.relics.length < path.treasures) missing.push(`奇珍 ${path.treasures - s.relics.length} 种`);
  if (p.trial && !s.relics.includes(p.trial.source)) missing.push(REGIONS[p.trial.source].treasure);
  return { next, path, error: missing.length ? '还缺' + missing.join('、') : '' };
}

export function goal(s) {
  if (s.pending.length) return '突破成功，选一道后天气运。';
  if (!s.seals.includes('bridge')) return '到桃溪桥，接下橘猫的挑战。';
  if (!isMember(s)) return '到栖云宗采灵草，拜师取得流云印。';
  if (!s.seals.includes('cave')) return '到灵竹洞击退紫翼蝠，取得竹影印。';
  if (rank(s) && !s.wins) return '三印齐聚，去灵竹洞挑战青麟，领悟心法。';
  const p = stats(s);
  if (!p.target) return `登仙圆满，已守护桃溪 ${s.wins} 次。`;
  if (p.trial && !s.relics.includes(p.trial.source)) {
    const area = REGIONS[p.trial.source];
    return `去${area.name}讨伐${area.foe}，取${area.treasure}渡劫。`;
  }
  if (p.major && !s.relics.length) return '打开天下图，讨伐守境兽取得突破奇珍。';
  if (s.xp < p.target) return `${PLACES[activeRegion(s)]}灵潮正盛，打坐修为多五成。`;
  if (!s.bag.dew) return '带两株灵草去修炼页炼制凝露丹。';
  if (s.stones < p.cost) return '灵石不足，去集市卖货或去六域讨伐。';
  return `修为已足，前往修炼页突破${REALMS[s.stage + 1]}。`;
}

export function enemy(s) {
  const { kind, turn, id } = s.fight;
  const level = rank(s);
  let data = ENEMIES[kind];
  if (kind === 'practice') {
    const p = stats(s);
    data = { ...ENEMIES.dragon, name: '青麟剑影', hp: p.attack * 34, attack: p.hp * 0.24,
      pattern: ['cross', 'burst', 'row'][Math.floor(turn / 3) % 3] };
  } else if (WORLD_FIGHTS.includes(kind)) {
    data = worldEnemy(s);
  } else if (kind === 'hunt') {
    const region = REGIONS[id];
    const surge = id === activeRegion(s);
    data = { name: region.foe, move: region.move, art: region.art, pattern: region.pattern,
      hp: (390 + level * 460) * (surge ? 1.25 : 1), attack: 65 + level * 39 + (surge ? 16 : 0) };
  } else if (kind === 'trial') {
    data = { ...TRIALS[level + 1],
      move: '劫雷', hp: 720 + level * 640, attack: 98 + level * 46, pattern: ['row', 'burst', 'cross'][turn % 3] };
  } else if (kind === 'spar') {
    const npc = FRIENDS[id];
    const stage = friendStage(s, id);
    const manuals = s.world.people[id].manuals;
    data = { name: npc.name, art: id, move: manuals.includes('gale') ? BOOKS.gale.name : npc.move,
      hp: 280 + stage * 105 + (manuals.includes('reed') ? 90 : 0),
      attack: 50 + stage * 12 + (manuals.includes('gale') ? 15 : 0) };
  }
  const wins = kind === 'dragon' ? s.wins : 0;
  const heavy = data.rule === 'storm' ? turn % 2 === 0 : turn % 3 === 2;
  if (data.rule === 'rage' && s.fight.hp < data.hp / 2) data.attack *= 1.5;
  if (data.rule === 'sun') data.attack *= 1 + (turn - 1) / 10;
  const damage = (data.attack + wins * 14) * (heavy ? 2.2 : 1) *
    (s.fates.includes('iron') ? 0.8 : 1) * (s.equipped.mind === 'cliff' ? 0.85 : 1);
  return { ...data, hp: Math.round(data.hp + wins * 145), damage: Math.round(damage), heavy,
    pattern: data.pattern || (heavy ? 'cross' : 'burst') };
}

// 同时校验相互依赖的字段，例如劫灵战必须还能支付对应路线的材料。
export function validSave(s) {
  const story = n => n === null || (count(n) && n < STORIES.length);
  const list = (keys, table) => Array.isArray(keys) && new Set(keys).size === keys.length && keys.every(k => has(table, k));
  if (!s || s.version !== 3 || !has(PLACES, s.place) ||
      ![s.month, s.stage, s.ap, s.xp, s.stones, s.hp, s.mp, s.wins, s.merit, s.contribution, s.insight].every(count) ||
      s.month < 1 || s.ap > 30 || !REALMS[s.stage] || !story(s.story) || !story(s.lastStory) ||
      !Array.isArray(s.log) || !s.log.every(line => typeof line === 'string') ||
      !list(s.seals, SEALS) || !Object.keys(GOODS).every(key => count(s.bag?.[key])) || s.bag.sword > 1 ||
      !s.gifted || typeof s.gifted !== 'object' || Array.isArray(s.gifted) ||
      !PEOPLE.every(key => Number.isInteger(s.favor?.[key]) && Math.abs(s.favor[key]) <= 3) ||
      !validWorld(s) ||
      (s.ally !== null && (!has(FRIENDS, s.ally) || s.favor[s.ally] !== 3)) ||
      !list(s.discussed, FRIENDS) || !list(s.sparred, FRIENDS) ||
      !list(s.birth, BIRTH) || ![0, 3].includes(s.birth.length) ||
      !Array.isArray(s.paths) || s.paths.length !== rank(s) || !s.paths.every(id => has(PATHS, id)) ||
      !list(s.fates, FATES) || !list(s.pending, FATES) || ![0, 3].includes(s.pending.length) ||
      s.pending.some(id => s.fates.includes(id)) || rank(s) !== s.fates.length + Number(!!s.pending.length) ||
      (s.pending.length && (s.fight !== null || s.story !== null)) ||
      !list(s.auras, REGIONS) || !list(s.relics, REGIONS) || !s.relics.every(id => s.auras.includes(id)) ||
      !list(s.hunted, { ...REGIONS, bat: true }) || s.contribution > s.merit || !list(s.jobs, jobs(s)) ||
      !s.books || !s.equipped || (!rank(s) && s.equipped.ultimate) ||
      !['strike', 'skill', 'guard'].every(slot => s.equipped[slot]) ||
      !Object.entries(s.books).every(([key, n]) => has(BOOKS, key) && [1, 2, 3].includes(n)) ||
      !Object.entries(s.equipped).every(([slot, key]) => has(BOOKS, key) && s.books[key] && BOOKS[key].slot === slot)) return false;
  const p = stats(s);
  if (s.hp < 1 || s.hp > p.hp || s.mp > p.mp) return false;
  if (s.fight === null) return true;
  const f = s.fight;
  if (!f || s.story !== null || !count(f.turn) || !f.turn || !count(f.hp) || !f.hp ||
      !count(f.focus) || f.focus > 3 || typeof f.revived !== 'boolean' || typeof f.rest !== 'boolean') return false;
  switch (f.kind) {
    case 'cat': if (!isChallenge(s)) return false; break;
    case 'bat': if (s.place !== 'cave') return false; break;
    case 'dragon': if (s.place !== 'cave' || !rank(s) || s.seals.length !== 3) return false; break;
    case 'hunt': if (!has(REGIONS, f.id) || f.id !== s.place || s.hunted.includes(f.id)) return false; break;
    case 'spar': if (!has(FRIENDS, f.id) || !whereabouts(s, f.id).here || s.sparred.includes(f.id)) return false; break;
    case 'trial': if (!p.trial || breakthrough(s, f.id).error) return false; break;
    default: if (!validWorldFight(s)) return false;
  }
  return f.hp <= enemy(s).hp;
}

const labels = { hp: '气血', mp: '灵力', xp: '修为', stones: '灵石', insight: '心得' };
function gain(s, changes) {
  const cap = stats(s);
  const results = [];
  for (const [key, delta] of Object.entries(changes)) {
    const dest = has(GOODS, key) ? s.bag : s;
    const max = key === 'xp' ? (cap.target ? Infinity : 0) : cap[key] ?? Infinity;
    const amount = Math.min(delta, max - dest[key]);
    dest[key] += amount;
    if (amount) results.push(`${labels[key] || GOODS[key].name} ${amount > 0 ? '+' : ''}${amount}`);
  }
  return results.join(' · ');
}

function addOnce(list, id) {
  if (list.includes(id)) return false;
  list.push(id);
  return true;
}

function earnSeal(s) {
  return addOnce(s.seals, s.place) ? `获得${SEALS[s.place][0]}！` : '';
}

function befriendCat(s, duel) {
  s.favor.cat = Math.min(3, s.favor.cat + 1);
  return earnSeal(s) + gain(s, duel ? { xp: 25, stones: 48 } : { xp: 22, herb: 1 });
}

function restore(s) {
  const p = stats(s);
  s.hp = p.hp;
  s.mp = p.mp;
}

function takePill(s) {
  const p = stats(s);
  if (!s.bag.pill) return fail('没有回春散了，桃溪镇有售');
  if (s.hp === p.hp && s.mp === p.mp) return fail('气血与灵力已满');
  s.bag.pill--;
  const hp = p.heal + (s.fates.includes('rain') ? Math.round(p.hp * 0.3) : 0);
  return { message: '服用回春散 · ' + gain(s, { hp, mp: 60 }) };
}

// 渡劫开始时只锁定路线。获胜才结算，退走或惜败都保留破境材料。
function advance(s, id, random) {
  const p = stats(s);
  s.bag.dew--;
  s.stones -= p.cost;
  s.stage++;
  s.xp = s.stage === REALMS.length - 1 ? 0 : s.xp - p.target;
  let message = `突破至${REALMS[s.stage]}！`;
  if (p.major) {
    s.paths.push(id);
    s.auras = [];
    s.relics = [];
    const available = Object.keys(FATES).filter(key => !s.fates.includes(key));
    for (let n = 0; n < 3; n++) {
      const i = Math.floor(random() * available.length);
      s.pending.push(available.splice(i, 1)[0]);
    }
    message += PATHS[id].name + '破境' + learn(s, 'stars');
  }
  restore(s);
  return { message, advanced: true };
}

function startBattle(s, kind, id) {
  const focus = (s.fates.includes('wave') ? 2 : 0) + Number(s.ally === 'master' && kind !== 'spar');
  s.fight = { kind, id, turn: 1, focus, revived: false, rest: false };
  const foe = enemy(s);
  s.fight.hp = foe.hp;
  return { message: `与${foe.name}交手` };
}

// 试剑只使用副本。没有筑基也可以先体验一次落星阵。
export function practiceBattle(state) {
  const s = JSON.parse(JSON.stringify(state));
  restore(s);
  s.bag.pill = 3;
  if (!s.equipped.ultimate) {
    s.books.stars ||= 1;
    s.equipped.ultimate = 'stars';
  }
  startBattle(s, 'practice');
  return s;
}

function resolveWorld(s, result) {
  if (result.encounter) {
    const battle = startBattle(s, result.encounter, result.id);
    if (result.message) battle.message = result.message;
    return battle;
  }
  if (result.learn) result.message += learn(s, result.learn);
  return result;
}

export function bookPower(s, key) {
  return BOOKS[key].power * (1 + 0.2 * ((s.books[key] || 1) - 1));
}

export function moveInfo(s, slot) {
  const key = s.equipped[slot];
  if (!key) return null;
  const book = BOOKS[key];
  const boost = { strike: ['echo', 0.6], skill: ['sun', 0.35], ultimate: ['star', 0.5] }[slot];
  const multiplier = boost && s.fates.includes(boost[0]) ? 1 + boost[1] : 1;
  const assist = s.ally === 'cat' && s.fight?.kind !== 'spar' && slot === 'strike' ? 0.5 : 0;
  const power = bookPower(s, key) * multiplier + assist;
  let mp = (book.recover || 0) - (book.cost || 0) + (slot === 'strike' && s.birth.includes('spirit') ? 8 : 0);
  if (s.fight?.kind !== 'spar' && !(s.fight && WORLD_FIGHTS.includes(s.fight.kind) && worldEnemy(s).lord === s.ally)) {
    if (s.ally === 'dragon' && slot === 'guard') mp += 30;
    if (s.ally === 'bat' && slot === 'skill') mp += 15;
  }
  return { name: book.name, mp, damage: Math.round(stats(s).attack * power),
    immune: slot === 'guard' && (key === 'drift' || key === 'reed' || s.fates.includes('cloud')) };
}

function victory(s, fight, random) {
  const { kind, id } = fight;
  if (kind === 'practice') return { message: '剑影消散，试剑得胜！' };
  if (WORLD_FIGHTS.includes(kind)) return resolveWorld(s, worldVictory(s, fight));
  if (kind === 'trial') return advance(s, id, random);
  if (kind === 'cat') return { message: befriendCat(s, true) };
  if (kind === 'bat') {
    addOnce(s.hunted, 'bat');
    return { message: earnSeal(s) + gain(s, { xp: 28, stones: 55, herb: 1 }) };
  }
  if (kind === 'spar') {
    s.sparred.push(id);
    const old = s.favor[id];
    s.favor[id] = Math.min(3, old + 1);
    return { message: `切磋胜过${FRIENDS[id].name}${old < 3 ? ' · 好感 +1' : ''} · ` + gain(s, { insight: 2, xp: 20 + rank(s) * 5 }) };
  }
  if (kind === 'hunt') {
    const area = REGIONS[id];
    const surge = activeRegion(s) === id;
    s.hunted.push(id);
    const qi = addOnce(s.auras, id) ? area.element + '灵气 · ' : '';
    const relic = addOnce(s.relics, id) ? area.treasure + ' · ' : '';
    const reward = gain(s, { xp: 40 + rank(s) * 15, stones: (surge ? 150 : 85) + rank(s) * 35, insight: surge ? 2 : 1 });
    return { spoils: id, message: qi + relic + reward + learn(s, area.book) };
  }
  s.wins++;
  return { message: '守住桃溪！' + gain(s, { xp: 70, stones: 180, dew: 1 }) + learn(s, 'dragon'), victory: true };
}

export function moveError(s, action) {
  const f = s.fight;
  if (action === 'heal') {
    if (!s.bag.pill) return '没有回春散了';
    const p = stats(s);
    return s.hp === p.hp && s.mp === p.mp ? '气血与灵力已满' : '';
  }
  if (!['strike', 'skill', 'guard', 'ultimate'].includes(action)) return '先结束这场战斗';
  const move = moveInfo(s, action);
  if (!move) return '尚未领悟此招';
  if (s.mp + move.mp < 0) return '灵力不足，使用武技或身法可回灵';
  if (action === 'guard' && f.rest) return '身法需调息一回合';
  if (action === 'ultimate' && f.focus < 3) return '神通需要 3 层剑势';
  return '';
}

// 出招、命中和受击可以发生在不同的时刻。两种操作方式共用功法、伤害和胜负结算。
export function castMove(s, action) {
  const f = s.fight;
  const error = moveError(s, action);
  if (error) return fail(error);
  const move = action === 'heal' ? null : moveInfo(s, action);
  if (move) {
    gain(s, { mp: move.mp });
    const extra = (action === 'skill' && s.equipped.mind === 'dragon') || (action === 'guard' && s.fates.includes('cloud'));
    f.focus = action === 'ultimate' ? 0 : Math.min(3, f.focus + (extra ? 2 : 1));
  } else takePill(s);
  return { move };
}

export function hitEnemy(s, action, damage, random = Math.random) {
  const f = s.fight;
  const foe = enemy(s);
  const protectedTurn = (foe.rule === 'mirror' && action === 'skill' && f.turn % 2 === 1) ||
    (foe.rule === 'ward' && f.turn <= 3 && action !== 'ultimate');
  const dealt = Math.min(f.hp, Math.round(damage * (protectedTurn ? 0.5 : 1)));
  f.hp -= dealt;
  if (!f.hp) {
    s.fight = null;
    return { ...victory(s, f, random), dealt };
  }
  return { dealt };
}

export function hitPlayer(s, foe, taken, guarding = false) {
  const f = s.fight;
  s.hp -= taken;
  if (taken && !guarding && foe.rule === 'drain') s.mp = Math.max(0, s.mp - 45);
  if (taken && !guarding && foe.heavy && foe.rule === 'seal') f.focus = 0;
  if (foe.heavy && foe.rule === 'leech') f.hp = Math.min(foe.hp, f.hp + taken * 2);
  let message = '';
  if (s.hp <= 0) {
    if (s.fates.includes('bloom') && !f.revived) {
      f.revived = true;
      s.hp = Math.round(stats(s).hp * 0.3);
      message = '枯木逢春，重回战局！';
    } else {
      s.hp = 1;
      s.fight = null;
      return { message: f.kind === 'practice' ? '剑气未稳，再试一次吧。' :
        worldLoss(s, f) + '惜败！服用回春散或进入下个月恢复气血。', taken };
    }
  }
  return { taken, message };
}

export function finishExchange(s) {
  const f = s.fight;
  f.turn++;
  if (s.fates.includes('river')) gain(s, { mp: 15 });
  if (s.equipped.mind === 'spring') gain(s, { hp: Math.round(stats(s).hp * 0.03) });
  if (s.ally === 'healer' && f.kind !== 'spar') gain(s, { hp: Math.round(stats(s).hp * 0.05) });
}

function battle(s, action, random, dodged) {
  const f = s.fight;
  const foe = enemy(s);
  if (action === 'flee') {
    s.fight = null;
    return { message: '暂避锋芒，整顿好再来。' };
  }
  const { move, error } = castMove(s, action);
  if (error) return fail(error);
  delete f.field;
  const result = hitEnemy(s, action, move?.damage || 0, random);
  if (s.fight !== f) return result;
  f.rest = action === 'guard';
  const taken = dodged || move?.immune ? 0 : f.rest ? Math.ceil(foe.damage * 0.13) : foe.damage;
  const counter = hitPlayer(s, foe, taken, f.rest);
  if (s.fight) finishExchange(s);
  return { ...result, ...counter };
}

// 每个命令先核对位置、物资与行动点。失败时不改进度，不推进回合。
export function act(s, action, id, random = Math.random, dodged = false) {
  return recordResult(s, resolveAction(s, action, id, random, dodged));
}

export function recordResult(s, result) {
  if (result.message) {
    s.log.unshift(`${dateLabel(s.month)}　${result.message}`);
    s.log.length = Math.min(24, s.log.length);
  }
  return result;
}

function resolveAction(s, action, id, random, dodged) {
  if (s.fight) return battle(s, action, random, dodged);
  if (s.pending.length) {
    if (action !== 'fate' || !s.pending.includes(id)) return fail('请先选择一道后天气运');
    s.fates.push(id);
    s.pending = [];
    return { message: '逆天改命 · ' + FATES[id].join(' · ') };
  }
  if (s.story !== null) {
    if (action !== 'choose' || !['0', '1'].includes(id)) return fail('先在游历页做出奇遇选择');
    const event = STORIES[s.story];
    const [choice, effects] = event.choices[id];
    if (s.hp + (effects.hp || 0) <= 0 || s.mp + (effects.mp || 0) < 0) return fail('气血或灵力不足，试试另一种选择');
    s.story = null;
    return { message: `${choice} · ${gain(s, effects) || '已恢复圆满'}` };
  }
  const p = stats(s);
  const bag = s.bag;
  const here = s.place;
  if (action === 'visit') {
    if (!has(FRIENDS, id)) return fail('没有找到这位道友');
    const dest = whereabouts(s, id);
    if (dest.here) return fail('道友就在此地');
    if (dest.place === 'field') return worldAction(s, 'walk', String(dest.index));
    action = 'travel';
    id = dest.place;
  }
  const cost = action === 'travel' ? travelCost(s, id) : COST[action] || 0;
  if (s.ap < cost) return fail(`还需 ${cost - s.ap} 点行动，进入下个月可补满`);

  switch (action) {
    case 'birth': {
      if (s.birth.length) return fail('先天气运已定');
      const keys = typeof id === 'string' ? id.split(',') : [];
      if (keys.length !== 3 || new Set(keys).size !== 3 || !keys.every(key => has(BIRTH, key))) return fail('请选择三种不同的先天气运');
      s.birth = keys;
      const after = stats(s);
      s.hp += after.hp - p.hp;
      s.mp += after.mp - p.mp;
      return { message: '先天气运 · ' + keys.map(key => BIRTH[key][0]).join('、') };
    }
    case 'travel':
      if (!has(PLACES, id) || id === 'field') return fail('请在天下图上选择落脚点');
      s.ap -= cost;
      s.place = id;
      locate(s, id);
      return {};
    case 'month': {
      s.month++;
      s.ap = 30;
      restore(s);
      s.gifted = {};
      s.discussed = [];
      s.sparred = [];
      s.ally = null;
      s.hunted = [];
      s.jobs = [];
      const news = worldMonth(s);
      const bonus = gain(s, {
        stones: (s.favor.trader >= 3 ? 50 : 0) + (s.birth.includes('friend') ? 30 : 0) + (isMember(s) ? sect(s).stipend : 0),
        pill: s.favor.healer >= 3 ? 1 : 0,
        insight: s.favor.dragon >= 3 ? 1 : 0,
      });
      const recovery = PLACES[activeRegion(s)] + '灵潮涌动，气血、灵力与行动已满';
      return { message: [news, recovery, bonus].filter(Boolean).join(' · ') };
    }
    case 'duel':
    case 'offer':
      if (!isChallenge(s)) return fail('橘大侠已让路');
      if (action === 'duel') return startBattle(s, 'cat');
      if (!bag.fish) return fail('去桃溪镇买鱼干，或接招切磋');
      bag.fish--;
      return { message: befriendCat(s, false) };
    case 'bat':
    case 'dragon':
      if (here !== 'cave') return fail('请先去灵竹洞');
      if (action === 'dragon' && (s.seals.length < 3 || !rank(s))) return fail('集齐三印并筑基后可挑战青麟');
      s.ap -= cost;
      return startBattle(s, action);
    case 'explore': {
      s.ap -= cost;
      const options = STORIES.map((_, i) => i).filter(i => i !== s.lastStory);
      s.story = options[Math.floor(random() * options.length)];
      s.lastStory = s.story;
      return {};
    }
    case 'fish':
      if (here !== 'bridge') return fail('桃溪桥边才有鱼');
      s.ap -= cost;
      return { message: '桥边垂钓 · ' + gain(s, { fish: random() < 0.5 ? 2 : 3, xp: 8 }) };
    case 'gather':
      if (!['town', 'sect'].includes(here)) return fail('请到桃溪镇或栖云宗采药');
      s.ap -= cost;
      return { message: '采药归来 · ' + gain(s, { herb: (random() < 0.25 ? 3 : 2) + Number(s.birth.includes('herb')) + Number(s.favor.bat === 3), xp: 10 }) };
    case 'survey': {
      if (!has(REGIONS, here)) return fail('前往六域才可勘舆');
      if (s.auras.includes(here)) return fail('本境已取得这里的灵气，可前往其他地区');
      s.ap -= cost;
      s.auras.push(here);
      return { message: '勘舆寻得' + REGIONS[here].element + '灵气 · ' + gain(s, { xp: 15 + rank(s) * 7, herb: 1 }) };
    }
    case 'hunt':
      if (!has(REGIONS, here)) return fail('请先前往六域');
      if (s.hunted.includes(here)) return fail('本月已平定此地，下月可再战');
      s.ap -= cost;
      return startBattle(s, 'hunt', here);
    case 'join':
      if (here !== 'sect' || isMember(s)) return fail('请到栖云宗拜师一次');
      if (bag.herb < BALANCE.joinHerbs || s.stones < BALANCE.joinStones) {
        return fail(`拜师需要 ${BALANCE.joinHerbs} 株灵草和 ${BALANCE.joinStones} 灵石`);
      }
      bag.herb -= BALANCE.joinHerbs;
      s.stones -= BALANCE.joinStones;
      s.favor.master = Math.min(3, s.favor.master + 1);
      return { message: earnSeal(s) + '成为外门弟子' + learn(s, 'pine', true) + ' · ' + gain(s, { xp: 20 }) };
    case 'submit': {
      const tasks = jobs(s);
      if (here !== 'sect' || !isMember(s) || !has(tasks, id)) return fail('请回栖云宗交付宗务');
      if (s.jobs.includes(id)) return fail('本月已领取这份奖赏');
      const task = tasks[id];
      if (!task.ready) return fail(task.need);
      if (id === 'herbs') bag.herb -= 3;
      const title = sect(s).name;
      s.jobs.push(id);
      s.merit += task.reward;
      s.contribution += task.reward;
      const promotion = title === sect(s).name ? '' : ' · 晋为' + sect(s).name;
      return { message: `${task.name} · 贡献 +${task.reward} · ` + gain(s, { stones: task.reward * 2 }) + promotion };
    }
    case 'redeem': {
      if (here !== 'sect' || !isMember(s)) return fail('请回栖云宗兑换');
      const book = has(BOOKS, id) && BOOKS[id];
      if (!book?.price || s.books[id]) return fail('此功法不可重复兑换');
      if (s.contribution < book.price) return fail('宗门贡献不足');
      s.contribution -= book.price;
      return { message: '贡献 −' + book.price + learn(s, id) };
    }
    case 'equip':
    case 'study': {
      if (!has(BOOKS, id) || !s.books[id]) return fail('尚未习得此功法');
      const book = BOOKS[id];
      if (book.slot === 'ultimate' && !rank(s)) return fail('筑基后才能修习神通');
      if (action === 'equip') {
        if (s.equipped[book.slot] === id) return fail('已装备');
        s.equipped[book.slot] = id;
        return { message: '装备' + SLOTS[book.slot] + ' · ' + book.name };
      }
      if (book.slot === 'mind' || s.books[id] >= 3) return fail('此功法已参悟圆满');
      const price = s.books[id] * 3;
      if (s.insight < price) return fail('心得不足，可找道友论道或去六域讨伐');
      s.insight -= price;
      s.books[id]++;
      return { message: `${book.name}升至 ${s.books[id]} 重 · 心得 −${price}` };
    }
    case 'practice':
      if (!p.target && s.hp === p.hp && s.mp === p.mp) return fail('境界与气血灵力都已圆满');
      s.ap -= cost;
      return { message: '静心打坐 · ' + gain(s, { xp: p.practice, hp: 60, mp: 45 }) };
    case 'brew':
      if (bag.herb < 2) return fail('还需要灵草，可在栖云宗或桃溪镇采集');
      bag.herb -= 2;
      bag.dew++;
      return { message: '丹炉微鸣，凝露丹 +1' };
    case 'advance': {
      const { error } = breakthrough(s, id);
      if (error) return fail(error);
      return p.trial ? startBattle(s, 'trial', id) : advance(s, id, random);
    }
    case 'buy':
    case 'sell': {
      if (here !== 'town' || !has(GOODS, id)) return fail('请到桃溪镇集市交易');
      const item = GOODS[id];
      if (action === 'sell') {
        if (!bag[id] || id === 'sword') return fail('没有可出售的物品');
        bag[id]--;
        return { message: `卖出${item.name} · ` + gain(s, { stones: sellPrice(id) }) };
      }
      if (id === 'sword' && bag.sword) return fail('已佩戴青锋剑');
      if (s.stones < item.price) return fail('灵石不足，可卖出多余的灵草或鱼干');
      s.stones -= item.price;
      bag[id]++;
      return { message: `购入${item.name} · 灵石 −${item.price}` };
    }
    case 'heal':
      return takePill(s);
    case 'gift': {
      if (!has(FRIENDS, id)) return fail('还没见过这位道友');
      const { gift, name, boon } = FRIENDS[id];
      if (s.favor[id] >= 3) return fail('已是知己');
      if (s.gifted[id]) return fail('这位道友本月已收过礼物');
      if (!bag[gift]) return fail(`行囊里缺少${GOODS[gift].name}`);
      bag[gift]--;
      s.gifted[id] = true;
      changeFavor(s, id, 1);
      return { message: s.favor[id] === 3 ? `与${name}结为知己 · ${boon}` : `${name}收到了${GOODS[gift].name} · 好感 +1` };
    }
    case 'invite':
    case 'discuss':
    case 'spar': {
      if (!has(FRIENDS, id) || !whereabouts(s, id).here) return fail('请先到道友所在的地方');
      if (action === 'invite') {
        if (s.ally) return fail('本月已有知己同行');
        if (s.favor[id] < 3) return fail('先结为知己才能邀约同行');
        s.ap -= cost;
        s.ally = id;
        return { message: `${FRIENDS[id].name}与你同行至月底 · ${FRIENDS[id].assist}` };
      }
      if (action === 'spar') {
        if (s.sparred.includes(id)) return fail('本月已切磋获胜');
        s.ap -= cost;
        return startBattle(s, 'spar', id);
      }
      if (s.favor[id] < 1) return fail('先赠礼或切磋相识，再与道友论道');
      if (s.discussed.includes(id)) return fail('本月已经论过道了');
      s.ap -= cost;
      s.discussed.push(id);
      const insight = (s.favor[id] + Number(s.birth.includes('friend'))) * (s.fates.includes('heart') ? 2 : 1);
      return { message: `与${FRIENDS[id].name}论道 · ` + gain(s, { insight, xp: 12 + rank(s) * 5 }) };
    }
    default:
      return resolveWorld(s, worldAction(s, action, id));
  }
}
