import { BALANCE, BOOKS, COST, ENEMIES, SEALS, SLOTS, START, STORIES } from './rules.mjs?v=3.3.0';
import { CONSIGN, ECONOMY, FRIENDS, GOODS, LOTS, REGIONS, WORLD_COST } from './world.mjs?v=3.2.0';

// 表单、导入和本地服务共用字段定义。只写入可配置的叶子，保留模块引用、道具 ID 和存档结构。
export const sections = [
  ['start', '开局与修炼', '开局物资仅用于新局。修炼和战斗参数在重新载入游戏后生效。'],
  ['cost', '行动消耗', '每月恢复 30 点行动。每个数字代表执行一次对应操作的消耗。'],
  ['shop', '集市物品', '回收价格按售价乘以回收比例向下取整。青锋剑买入后自动佩戴。'],
  ['combat', '斗法与功法', '功法倍率以剑攻为基准。心法的特殊效果由游戏规则决定。'],
  ['friends', '道友交游', '喜好决定赠礼所需物品。进阶速度影响道友境界和切磋强度。'],
  ['map', '六域与宗门', '调整守境兽、遗府收益、入宗条件和宗战分红。已有地图沿用存档中的布局。'],
  ['auction', '拍卖行', '三、六、九、十二月开拍。已有出价的拍品及已托管的寄拍物沿用原价和佣金。'],
  ['events', '游历奇遇', '每场奇遇有两个选项。负数代表付出的代价，正数代表获得的奖励。'],
].map(([id, title, note]) => ({ id, title, note, cards: [] }));

const number = (label, min = 0, max = 9999, step = 1) => ({ label, min, max, step, type: 'number' });
const text = (label, max = 24) => ({ label, max, type: 'text' });
const select = (label, options) => ({ label, options, type: 'select' });
const pick = (target, prop, spec) => ({ ...spec, target, prop });
const defaults = { version: 1 };

function add(section, path, title, note, target, fields, art = '') {
  let values = defaults;
  for (const part of path.split('.')) values = values[part] ??= {};
  const entries = Object.entries(fields).map(([key, spec]) => {
    const source = spec.target ?? target;
    const prop = spec.prop ?? key;
    values[key] = source[prop];
    return { ...spec, key, path, target: source, prop, original: source[prop] };
  });
  sections.find(item => item.id === section).cards.push({ title, note, art, entries, path });
}

add('start', 'START', '初入桃溪', '元年三月 · 炼气初期', START, {
  stones: number('灵石', 0, 999999), xp: number('修为'), ap: number('行动', 0, 30), insight: number('心得'),
}, 'portrait');
add('start', 'START.bag', '随身行囊', '每局独立发放', START.bag,
  Object.fromEntries(Object.entries(GOODS).map(([key, item]) => [key, number(item.name, 0, key === 'sword' ? 1 : 999)])));
add('start', 'BALANCE', '修炼成长', '境界加成在基础值上累加', BALANCE, {
  attack: number('初始剑攻', 1), attackStep: number('每小境剑攻'), practice: number('打坐修为', 1),
  practiceStep: number('每大境打坐加成'), heal: number('回春散基础回血', 1),
});

const actions = {
  practice: '打坐', explore: '寻奇遇', fish: '垂钓', gather: '采药', survey: '勘舆', hunt: '讨伐',
  bat: '除蝠', dragon: '战青麟', search: '搜寻', delve: '闯遗府', aid: '机缘 · 相助', claim: '机缘 · 另择',
  discuss: '论道', spar: '切磋', invite: '邀约', swear: '结义', mediate: '调停', introduce: '引荐',
  apprentice: '请教秘籍', raid: '夺矿', defend: '迎战', fortify: '增兵', siege: '攻山', parley: '议和',
};
for (const [title, keys] of [
  ['修炼与探索', 'practice explore fish gather survey hunt bat dragon search delve aid claim'],
  ['交游与传功', 'discuss spar invite swear mediate introduce apprentice'],
  ['宗门出征', 'raid defend fortify siege parley'],
]) {
  add('cost', 'COST', title, '单位 · 行动点', COST,
    Object.fromEntries(keys.split(' ').map(key => [key, number(actions[key], 1, 30)])));
}

add('shop', 'BALANCE', '集市交易', '按物品单价结算', BALANCE, { sellPercent: number('回收比例（%）', 0, 100) });
for (const [id, item] of Object.entries(GOODS)) {
  add('shop', 'GOODS.' + id, item.name, '桃溪镇集市', item, { price: number('售价（灵石）', 1), use: text('物品说明', 60) });
}

for (const [id, foe] of Object.entries(ENEMIES)) {
  add('combat', 'ENEMIES.' + id, foe.name, '桃溪谷对手', foe,
    { hp: number('初始气血', 1, 99999), attack: number('基础攻击', 1), move: text('招式名', 8) }, foe.art);
}
for (const [id, book] of Object.entries(BOOKS)) {
  const fields = {};
  if ('power' in book) fields.power = number('剑攻倍率', 0.01, 50, 0.01);
  if ('cost' in book) fields.cost = number('消耗灵力', 1, 180);
  if ('recover' in book) fields.recover = number('回复灵力', 0, 500);
  if ('price' in book) fields.price = number('兑换贡献', 1);
  if (Object.keys(fields).length) add('combat', 'BOOKS.' + id, book.name, SLOTS[book.slot], book, fields);
}

const gifts = Object.fromEntries(Object.entries(GOODS).filter(([id]) => id !== 'sword').map(([id, item]) => [id, item.name]));
for (const [id, npc] of Object.entries(FRIENDS)) {
  add('friends', 'FRIENDS.' + id, npc.name, npc.assist, npc, {
    gift: select('赠礼喜好', gifts), start: number('初始小境序号', 0, 29), pace: number('进一阶所需月数', 1, 120),
    move: text('招式名', 8), quote: text('拜访对白', 100),
  }, id);
}

add('map', 'BALANCE', '栖云宗', '宗务同时奖励两倍贡献的灵石', BALANCE, {
  joinHerbs: number('拜师所需灵草'), joinStones: number('拜师所需灵石'), stipend: number('每级月俸'),
  herbMerit: number('药圃贡献', 1), batMerit: number('巡守贡献', 1), beastMerit: number('平潮贡献', 1),
}, 'master');
add('map', 'ECONOMY', '领地与遗府', '初始军资只影响新局，日常补给上限为 40', ECONOMY, {
  supplies: number('初始军资', 0, 40), monthlySupply: number('每月基础军资', 1, 40),
  mineIncome: number('每矿月分红'), branchIncome: number('每分舵月分红'),
  battleMerit: number('夺矿或守矿贡献'), siegeMerit: number('攻山贡献'),
  ruinInsight: number('遗府心得'), ruinStones: number('遗府灵石'),
});
for (const [id, region] of Object.entries(REGIONS)) {
  add('map', 'REGIONS.' + id, region.name, region.element + '灵气', region, {
    treasure: text('奇珍', 8), foe: text('守境兽', 8), move: text('招式名', 8),
    pattern: select('攻击范围', { row: '横扫', cross: '十字', burst: '圆形' }),
  }, region.art);
}

add('auction', 'ECONOMY', '寄拍规则', '流拍时原物退回', ECONOMY, { commission: number('成交抽佣（%）', 0, 100) });
for (const [id, item] of Object.entries(CONSIGN)) {
  add('auction', 'CONSIGN.' + id, item.name + ' ×' + item.amount, '寄拍 · 高底价为普通底价的 1.4 倍', item, { base: number('普通底价', 1) });
}
for (const [id, lot] of Object.entries(LOTS)) {
  add('auction', 'LOTS.' + id, lot.name, '竞拍 · 跳价多出两档', lot, { base: number('起拍价', 1), step: number('每档加价', 1) });
}

const effectNames = { ...gifts, xp: '修为', hp: '气血', mp: '灵力', stones: '灵石' };
STORIES.forEach((story, i) => {
  const fields = { title: text('标题', 12), text: text('奇遇正文', 120) };
  story.choices.forEach((choice, n) => {
    const option = n === 0 ? '甲' : '乙';
    fields['choice' + n] = pick(choice, 0, text('选项' + option, 9));
    for (const [key, value] of Object.entries(choice[1])) {
      const label = option + ' · ' + effectNames[key];
      fields[`choice${n}_${key}`] = pick(choice[1], key, value < 0 ? number(label, -999, 0) : number(label));
    }
  });
  add('events', 'STORIES.' + i, story.title, '奇遇 ' + (i + 1), story, fields, story.art);
});

export const defaultConfig = () => structuredClone(defaults);
export const getGroup = (config, path) => path.split('.').reduce((node, key) => node[key], config);
export const fields = sections.flatMap(section => section.cards.flatMap(card => card.entries));

export function fieldError(field, value) {
  if (field.type === 'number') {
    if (!Number.isFinite(value) || value < field.min || value > field.max) return `范围 ${field.min} 至 ${field.max}`;
    const units = value / field.step;
    if (Math.abs(units - Math.round(units)) > 1e-7) return field.step === 1 ? '请输入整数' : '最多保留两位小数';
  } else if (field.type === 'select') {
    if (typeof value !== 'string' || !Object.hasOwn(field.options, value)) return '请从列表中选择';
  } else if (typeof value !== 'string' || !value.trim() || value.length > field.max || /[<>&"\u0000-\u001f]/.test(value)) {
    return `限 1 至 ${field.max} 字，不能含尖括号、&、英文双引号或换行`;
  }
  return '';
}

export function validateConfig(config) {
  const issues = [];
  function shape(obj, model, path) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      issues.push((path || '配置') + ' 应为对象');
      return;
    }
    for (const key of Object.keys(obj)) {
      if (!Object.hasOwn(model, key)) issues.push('未知字段 ' + path + key);
    }
    for (const [key, value] of Object.entries(model)) {
      if (!Object.hasOwn(obj, key)) issues.push('缺少字段 ' + path + key);
      else if (typeof value === 'object') shape(obj[key], value, path + key + '.');
    }
  }
  shape(config, defaults, '');
  if (issues.length) return issues;
  if (config.version !== defaults.version) issues.push('配置版本不匹配');
  for (const field of fields) {
    const error = fieldError(field, getGroup(config, field.path)[field.key]);
    if (error) issues.push(`${field.path}.${field.key} · ${field.label} · ${error}`);
  }
  return issues;
}

export function applyConfig(config) {
  const [error] = validateConfig(config);
  if (error) throw new Error(error);
  for (const field of fields) field.target[field.prop] = getGroup(config, field.path)[field.key];
  // 天下图自身结算消耗，手账与行动前校验使用合并后的 COST。
  for (const key of Object.keys(WORLD_COST)) WORLD_COST[key] = COST[key];
  SEALS.sect[1] = `带 ${BALANCE.joinHerbs} 株灵草和 ${BALANCE.joinStones} 灵石到栖云宗拜师。`;
  LOTS.gale.hint = `绝技 · ${BOOKS.gale.power} 倍剑攻，耗灵 ${BOOKS.gale.cost}`;
  LOTS.reed.hint = `身法 · ${BOOKS.reed.power} 倍剑攻，免伤回灵 ${BOOKS.reed.recover}`;
}
