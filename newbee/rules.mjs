// 规则与界面分离，翻月、遇敌和战斗回合都只在玩家行动时推进。
export const PLACES = {
  bridge: '桃溪桥', town: '桃溪镇', sect: '栖云宗', cave: '灵竹洞',
};

export const COST = { practice: 5, explore: 3, fish: 3, gather: 3, bat: 4, dragon: 6 };

export const REALMS = [
  '炼气后期', '筑基初期', '筑基中期', '筑基后期',
  '金丹初期', '金丹中期', '金丹后期', '元婴初期',
];

export const GOODS = {
  fish: { name: '鱼干', price: 12, use: '赠给橘大侠' },
  herb: { name: '灵草', price: 20, use: '拜师或炼丹' },
  pill: { name: '回春散', price: 32, use: '气血 +180，灵力 +60' },
  dew: { name: '凝露丹', price: 65, use: '突破境界' },
  sword: { name: '青锋剑', price: 240, use: '自动佩戴，剑攻 +18' },
};

export const FRIENDS = {
  cat: { name: '橘大侠', gift: 'fish', boon: '剑攻 +8', quote: '今日练剑三百回，换你一条鱼，成不成？' },
  healer: { name: '阿桃', gift: 'herb', boon: '每月赠回春散', quote: '桃花落在水面上，顺水找，准有灵草。' },
  master: { name: '云松真人', gift: 'dew', boon: '打坐修为 +10', quote: '别急，看这一朵云飘过山头，也算修行。' },
  trader: { name: '陆行舟', gift: 'fish', boon: '每月赠灵石 50', quote: '我在灵竹洞外听见了龙吟，你可要当心。' },
};

export const ENEMIES = {
  cat: { name: '橘大侠', hp: 165, attack: 34, move: '鱼骨剑' },
  bat: { name: '紫翼蝠', hp: 260, attack: 57, move: '振翅' },
  dragon: { name: '青麟', hp: 720, attack: 89, move: '龙息' },
};

export const SEALS = {
  bridge: ['鱼纹印', '在桃溪桥接下橘大侠的挑战，或送它一条鱼干。'],
  sect: ['流云印', '带 2 株灵草和 60 灵石到栖云宗拜师。'],
  cave: ['竹影印', '前往灵竹洞，击退守在洞口的紫翼蝠。'],
};

// 两个选项都有实际收益，缺少交换物时仍然可以离开奇遇。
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

export function newGame() {
  return {
    version: 1, month: 3, place: 'bridge', stage: 0, xp: 18,
    hp: 360, mp: 180, ap: 18, stones: 326,
    bag: { fish: 2, herb: 1, pill: 2, dew: 0, sword: 0 },
    favor: { cat: 0, healer: 0, master: 0, trader: 0 }, gifted: {},
    seals: [], wins: 0, fight: null, story: null, lastStory: null,
    log: ['三月初，沙沙背着一柄木剑，来到桃溪桥。'],
  };
}

// 存档会跨页面复用。先核对能用于运算和查表的字段，避免坏档让整页无法打开。
export function validSave(s) {
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const story = n => n === null || (count(n) && n < STORIES.length);
  if (!s || s.version !== 1 || !Object.hasOwn(PLACES, s.place) ||
      ![s.month, s.stage, s.ap, s.xp, s.stones, s.hp, s.mp, s.wins].every(count) ||
      s.month < 1 || s.ap > 30 || !REALMS[s.stage] || !story(s.story) || !story(s.lastStory) ||
      !Array.isArray(s.log) || !s.log.every(line => typeof line === 'string') ||
      !Array.isArray(s.seals) || s.seals.some(key => !Object.hasOwn(SEALS, key)) ||
      new Set(s.seals).size !== s.seals.length ||
      !Object.keys(GOODS).every(key => count(s.bag?.[key])) || s.bag.sword > 1 ||
      !s.gifted || typeof s.gifted !== 'object' ||
      !Object.keys(FRIENDS).every(key => count(s.favor?.[key]) && s.favor[key] <= 3)) return false;
  const p = stats(s);
  if (s.hp < 1 || s.hp > p.hp || s.mp > p.mp) return false;
  if (s.fight === null) return true;
  const f = s.fight;
  return !!f && s.story === null && Object.hasOwn(ENEMIES, f.kind) &&
    (f.kind === 'cat' ? isChallenge(s) : s.place === 'cave') &&
    count(f.turn) && f.turn > 0 && count(f.hp) && f.hp > 0 && f.hp <= enemy(s).hp;
}

export function dateLabel(month) {
  const year = Math.ceil(month / 12);
  const names = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  return `${year === 1 ? '元年' : year + '年'}${names[(month - 1) % 12]}月`;
}

export function stats(s) {
  const n = s.stage;
  return {
    hp: 360 + n * 90, mp: 180 + n * 30,
    attack: 48 + n * 14 + s.bag.sword * 18 + (s.favor.cat >= 3 ? 8 : 0),
    skill: s.seals.includes('sect') ? '松风剑诀' : '流云斩',
    practice: 25 + (s.favor.master >= 3 ? 10 : 0),
    target: n === REALMS.length - 1 ? 0 : 100 + n * 50,
    cost: 80 + n * 40,
  };
}

export function goal(s) {
  if (s.wins) return `已守护桃溪 ${s.wins} 次，可再战青麟或继续修行。`;
  if (!s.seals.includes('bridge')) return '到桃溪桥，接下橘猫的挑战。';
  if (!s.seals.includes('sect')) return '到栖云宗采灵草，拜师取得流云印。';
  if (!s.seals.includes('cave')) return '到灵竹洞击退紫翼蝠，取得竹影印。';
  if (!s.stage) return '三印齐了，在修炼页打坐、炼丹并突破筑基。';
  return '前往灵竹洞，唤醒守山灵兽青麟。';
}

export function enemy(s) {
  const { kind, turn } = s.fight;
  const data = ENEMIES[kind];
  const rank = kind === 'dragon' ? s.wins : 0;
  const heavy = turn % 3 === 2;
  return {
    ...data, hp: data.hp + rank * 145,
    damage: Math.round((data.attack + rank * 14) * (heavy ? 2.2 : 1)),
    heavy,
  };
}

export function isChallenge(s) {
  return s.place === 'bridge' && !s.seals.includes('bridge');
}

const labels = { hp: '气血', mp: '灵力', xp: '修为', stones: '灵石' };

function gain(s, changes) {
  const cap = stats(s);
  const results = [];
  for (const [key, delta] of Object.entries(changes)) {
    const dest = Object.hasOwn(GOODS, key) ? s.bag : s;
    const max = key === 'xp' ? (cap.target ? Infinity : 0) : cap[key] ?? Infinity;
    const amount = Math.min(delta, max - dest[key]);
    dest[key] += amount;
    if (amount) results.push(`${labels[key] || GOODS[key].name} ${amount > 0 ? '+' : ''}${amount}`);
  }
  return results.join(' · ');
}

function startBattle(s, kind) {
  s.fight = { kind, turn: 1 };
  s.fight.hp = enemy(s).hp;
  return { message: `与${ENEMIES[kind].name}交手` };
}

function earnSeal(s) {
  if (s.seals.includes(s.place)) return '';
  s.seals.push(s.place);
  return `获得${SEALS[s.place][0]}！`;
}

function befriendCat(s, duel) {
  s.favor.cat = Math.min(3, s.favor.cat + 1);
  return earnSeal(s) + gain(s, duel ? { xp: 25, stones: 48 } : { xp: 22, herb: 1 });
}

const fail = error => ({ error });

function battle(s, action) {
  const f = s.fight;
  const foe = enemy(s);
  const p = stats(s);
  if (action === 'flee') {
    s.fight = null;
    return { message: '暂避锋芒，整顿好再来。' };
  }
  if (!['strike', 'skill', 'guard', 'heal'].includes(action)) return fail('先结束这场战斗');
  if (action === 'skill' && s.mp < 45) return fail('灵力不足，格挡可恢复 45 灵力');
  if (action === 'heal') {
    if (!s.bag.pill) return fail('没有回春散了');
    if (s.hp === p.hp && s.mp === p.mp) return fail('气血与灵力已满');
    s.bag.pill--;
    gain(s, { hp: 180, mp: 60 });
  }
  const power = { strike: 1, guard: 0.4, skill: p.skill === '松风剑诀' ? 2.4 : 2, heal: 0 };
  const dealt = Math.min(f.hp, Math.round(p.attack * power[action]));
  f.hp -= dealt;
  gain(s, { mp: { strike: 12, guard: 45, skill: -45, heal: 0 }[action] });
  if (!f.hp) {
    s.fight = null;
    if (f.kind === 'cat') return { message: befriendCat(s, true), dealt };
    if (f.kind === 'bat') return { message: earnSeal(s) + gain(s, { xp: 28, stones: 55, herb: 1 }), dealt };
    s.wins++;
    const reward = gain(s, { xp: 70, stones: 180, dew: 1 });
    return { message: `守住桃溪！${reward}`, victory: true, dealt };
  }
  const taken = action === 'guard' ? Math.ceil(foe.damage * 0.13) : foe.damage;
  s.hp -= taken;
  f.turn++;
  if (s.hp <= 0) {
    s.hp = 1;
    s.fight = null;
    return { message: '惜败！服用回春散或进入下个月恢复气血。', dealt, taken };
  }
  return { dealt, taken };
}

// 每个命令先核对位置、物资与行动点，再一起扣除。失败时保持这一回合原样。
export function act(s, action, id, random = Math.random) {
  const result = resolveAction(s, action, id, random);
  if (result.message) {
    s.log.unshift(`${dateLabel(s.month)}　${result.message}`);
    s.log.length = Math.min(24, s.log.length);
  }
  return result;
}

function resolveAction(s, action, id, random) {
  if (s.fight) return battle(s, action);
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
  const cost = COST[action] || 0;
  if (s.ap < cost) return fail(`还需 ${cost - s.ap} 点行动，进入下个月可补满`);

  switch (action) {
    case 'travel':
      if (!Object.hasOwn(PLACES, id)) return fail('尚未发现这处地方');
      s.place = id;
      return {};
    case 'month': {
      s.month++;
      s.ap = 30;
      s.hp = p.hp;
      s.mp = p.mp;
      s.gifted = {};
      const bonus = gain(s, { stones: s.favor.trader >= 3 ? 50 : 0, pill: s.favor.healer >= 3 ? 1 : 0 });
      return { message: '月初，气血、灵力与行动已恢复' + (bonus && ` · ${bonus}`) };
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
      if (action === 'dragon' && (s.seals.length < 3 || !s.stage)) return fail(goal(s));
      s.ap -= cost;
      return startBattle(s, action);
    case 'explore': {
      s.ap -= cost;
      // 刷新页面也保留这次抽到的事件，避免连续遇到同一个故事。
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
      return { message: '采药归来 · ' + gain(s, { herb: random() < 0.25 ? 3 : 2, xp: 10 }) };
    case 'join':
      if (here !== 'sect' || s.seals.includes('sect')) return fail('请到栖云宗拜师一次');
      if (bag.herb < 2 || s.stones < 60) return fail('拜师需要 2 株灵草和 60 灵石');
      bag.herb -= 2;
      s.stones -= 60;
      s.favor.master = Math.min(3, s.favor.master + 1);
      gain(s, { xp: 20 });
      return { message: earnSeal(s) + '习得松风剑诀，修为 +20' };
    case 'practice':
      if (!p.target && s.hp === p.hp && s.mp === p.mp) return fail('境界与气血灵力都已圆满');
      s.ap -= cost;
      return { message: '静心打坐 · ' + gain(s, { xp: p.practice, hp: 60, mp: 45 }) };
    case 'brew':
      if (bag.herb < 2) return fail('还需要灵草，可在栖云宗或桃溪镇采集');
      bag.herb -= 2;
      bag.dew++;
      return { message: '丹炉微鸣，凝露丹 +1' };
    case 'advance':
      if (!p.target) return fail('境界已圆满');
      if (s.xp < p.target || !bag.dew || s.stones < p.cost) return fail(`需修为 ${p.target}、凝露丹 1 枚、灵石 ${p.cost}`);
      bag.dew--;
      s.stones -= p.cost;
      s.stage++;
      s.xp = stats(s).target ? s.xp - p.target : 0;
      s.hp = stats(s).hp;
      s.mp = stats(s).mp;
      return { message: `突破至${REALMS[s.stage]}！气血与灵力已恢复` };
    case 'buy':
    case 'sell': {
      if (here !== 'town' || !Object.hasOwn(GOODS, id)) return fail('请到桃溪镇集市交易');
      const item = GOODS[id];
      if (action === 'sell') {
        if (!bag[id] || id === 'sword') return fail('没有可出售的物品');
        bag[id]--;
        return { message: `卖出${item.name} · ` + gain(s, { stones: Math.floor(item.price * 0.6) }) };
      }
      if (id === 'sword' && bag.sword) return fail('已佩戴青锋剑');
      if (s.stones < item.price) return fail('灵石不足，可卖出多余的灵草或鱼干');
      s.stones -= item.price;
      bag[id]++;
      return { message: `购入${item.name} · 灵石 −${item.price}` };
    }
    case 'heal':
      if (!bag.pill) return fail('回春散已用完，桃溪镇有售');
      if (s.hp === p.hp && s.mp === p.mp) return fail('气血与灵力已满');
      bag.pill--;
      return { message: '服用回春散 · ' + gain(s, { hp: 180, mp: 60 }) };
    case 'gift': {
      if (!Object.hasOwn(FRIENDS, id)) return fail('还没见过这位道友');
      const { gift, name, boon } = FRIENDS[id];
      if (s.favor[id] >= 3) return fail('已是知己');
      if (s.gifted[id]) return fail('这位道友本月已收过礼物');
      if (!bag[gift]) return fail(`行囊里缺少${GOODS[gift].name}`);
      bag[gift]--;
      s.gifted[id] = true;
      s.favor[id]++;
      return { message: s.favor[id] === 3 ? `与${name}结为知己 · ${boon}` : `${name}收到了${GOODS[gift].name} · 好感 +1` };
    }
    default:
      return fail('此时无法行动');
  }
}
