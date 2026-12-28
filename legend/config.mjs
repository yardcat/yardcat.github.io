import { DEFAULTS, LANES, countEnemies, DIRECTIONS, budget } from './rules.mjs?v=1.1.0';

// 策划只能选择游戏已实现的招式和兵种，不在配置中执行脚本。
const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const labels = {
  economy: '银两与队伍', combat: '战斗节奏', heroes: '门派', enemies: '敌军',
  difficulties: '难度', books: '秘籍', score: '计分', waves: '波次',
};
export const params = {
  slots: ['上阵人数', 1, 6], start: ['开局银两', 0, 9999], hire: ['招募费用', 0, 9999],
  second: ['升二星费用', 0, 9999], third: ['突破费用', 0, 9999],
  reward: ['每波银两', 0, 9999], bounty: ['首领奖励', 0, 9999],
  wing: ['邻路伤害 %', 1, 200], boost: ['二星增幅 %', 0, 500],
  combo: ['合招伤害', 1, 9999], window: ['合招窗口 · 秒', 0.1, 10, 0.05],
  cooldown: ['合招冷却 · 秒', 0.1, 60, 0.05], growth: ['每波气血增幅 %', 0, 100, 0.1],
  heal: ['添薪恢复', 1, 9999], wave: ['单波积分', 1, 100000], bonus: ['结算加分上限', 0, 99999],
  name: ['名称'], school: ['门派'], move: ['起手武学'], art: ['图集编号', 0, 11], enemy: ['兵种'],
  power: ['基础威力', 1, 9999], interval: ['出招间隔 · 秒', 0.1, 30, 0.05], hits: ['招式目标或剑数', 1, 12],
  desc: ['说明'], value: ['效果数值', 0.05, 9999, 0.05], weight: ['抽取权重', 0, 9999],
  limit: ['叠加上限', 1, 12], tag: ['特色'], hint: ['介绍'], needs: ['前提门派'],
  hp: ['基础气血', 1, 100000], seconds: ['走完全程 · 秒', 1, 60, 0.05],
  skill: ['阶段技能'], windup: ['预警时长 · 秒', 0.25, 30, 0.05],
  fire: ['远程伤害', 1, 9999], rally: ['友军加速 %', 1, 200],
  period: ['触发间隔 · 秒', 0.5, 60, 0.05], duration: ['持续时间 · 秒', 0.25, 60, 0.05],
  trigger: ['触发血量 %', 1, 99], guard: ['披甲减伤 %', 1, 95],
  inherit: ['每身继承血量 %', 1, 100], flank: ['两翼突袭血量 %', 1, 99],
  damage: ['触火伤害', 1, 9999], armor: ['护甲减伤 %', 0, 95],
  life: ['盟火上限', 1, 99999], health: ['敌方气血倍率', 0.1, 10, 0.05],
  speed: ['移速倍率', 0.1, 5, 0.05], swaps: ['战中换位', 0, 12],
  extra: ['每章第四波铁面卫增援'], lock: ['首领战禁止战中换位'],
  version: ['规则版本'], at: ['出兵时间 · 秒', 0, 90, 0.05], each: ['每路人数', 1, 12],
};

// 旧工坊的 JSON 没有独立的阶段技能字段，只在读入草稿时补齐。
export function readDraft(text) {
  const data = JSON.parse(text);
  for (const [key, item] of Object.entries(DEFAULTS.enemies)) {
    const row = data?.enemies?.[key];
    if (item.skill && object(row) && !Object.hasOwn(row, 'skill')) {
      row.skill = { ...item.skill };
    }
  }
  return data;
}

export function validate(config, previous = null) {
  const issues = [];
  const warn = (path, message) => issues.push({ path, message });
  if (!object(config)) return [{ path: '', message: '请提供完整的游戏配置。' }];
  function check(def, data, path) {
    const key = path.split('.').at(-1);
    const [label, low, high, step = 1] = params[key] || [key];
    const title = path.split('.').map(k => labels[k] || params[k]?.[0] || k).join(' / ');
    if (path === 'waves') return;
    if (object(def)) {
      if (!object(data)) return warn(path, title + ' 缺少必要字段');
      for (const id of Object.keys(def)) check(def[id], data[id], path ? path + '.' + id : id);
      for (const id of Object.keys(data)) if (!Object.hasOwn(def, id)) warn(path, '未知字段 ' + id);
    } else if (Array.isArray(def)) {
      if (!Array.isArray(data) || data.length !== def.length) return warn(path, title + ' 需保留两条绝学');
      def.forEach((v, i) => check(v, data[i], path + '.' + i));
    } else if (key === 'effect' || key === 'boss') {
      if (def !== data) warn(path, title + ' 技能或首领类型不匹配');
    } else if (key === 'needs') {
      if (data !== '' && (typeof data !== 'string' || !Object.hasOwn(DEFAULTS.heroes, data))) warn(path, title + ' 引用的门派不存在');
    } else if (key === 'version') {
      if (typeof data !== 'string' || !/^[0-9a-z][0-9a-z._-]{0,23}$/i.test(data)) warn(path, '版本号使用字母、数字、点、下划线或短横线');
    } else if (typeof def === 'string') {
      const max = ['desc', 'hint'].includes(key) ? 120 : 12;
      if (typeof data !== 'string' || !data.trim() || data.length > max) warn(path, title + ' 应填写 1–' + max + ' 个字');
    } else if (typeof def === 'number') {
      const max = key === 'art' && path.startsWith('heroes.') ? 5 : high;
      if (!Number.isFinite(data) || data < low || data > max || Math.abs(data / step - Math.round(data / step)) > 1e-7) {
        warn(path, title + ' 取值 ' + low + '–' + max + (step === 1 ? '，只允许整数' : '，步长 ' + step));
      }
    } else if (typeof data !== typeof def) warn(path, label + ' 类型错误');
  }
  check(DEFAULTS, config, '');
  if (!Array.isArray(config.waves) || config.waves.length !== 30) warn('waves', '必须包含连续的 30 波');
  if (issues.length) return issues;
  for (const [id, enemy] of Object.entries(config.enemies)) {
    const skill = enemy.skill;
    if (!skill) continue;
    const base = 'enemies.' + id + '.skill.';
    if (skill.duration >= skill.period) warn(base + 'duration', enemy.name + ' 持续时间须短于触发间隔');
    if (skill.windup >= skill.period) warn(base + 'windup', enemy.name + ' 预警时长须短于触发间隔');
    if (skill.flank >= skill.trigger) warn(base + 'flank', enemy.name + ' 两翼突袭的触发血量须低于召唤铁面卫的血量');
  }
  if (!Number.isInteger(config.books.flock.value)) warn('books.flock.value', '雁行谱的额外目标数须为整数');
  for (const [id, h] of Object.entries(config.heroes)) {
    h.paths.forEach((p, i) => {
      const limit = { haste: 90, push: 70, rain: 36, block: 20, spread: 20 }[p.effect];
      const mustInt = ['block', 'rain', 'spread'].includes(p.effect);
      if ((limit && p.value > limit) || (mustInt && !Number.isInteger(p.value))) {
        warn('heroes.' + id + '.paths.' + i + '.value', p.name + ' 效果超出范围，最大 ' + limit + (mustInt ? '，需整数' : ''));
      }
    });
  }
  if (!Object.values(config.books).some(b => !b.needs && b.weight > 0)) warn('books', '至少保留一本正权重的通用秘籍');
  if (config.score.bonus >= config.score.wave) warn('score.bonus', '加分上限应小于每波积分');
  if (previous && config.version === previous.version &&
    (config.score.wave !== previous.score.wave || config.score.bonus !== previous.score.bonus)) {
    warn('version', '修改计分后请填写新的规则版本');
  }
  config.waves.forEach((w, i) => {
    const path = 'waves.' + i;
    const label = '第 ' + (i + 1) + ' 波';
    if (!object(w) || w.wave !== i + 1 || !Array.isArray(w.spawns) || !w.spawns.length || w.spawns.length > 48) {
      return warn(path, label + ' 编号或批次数错误');
    }
    let bosses = 0;
    let total = 0;
    for (const [n, group] of w.spawns.entries()) {
      const location = path + '.spawns.' + n;
      const prefix = label + ' 第 ' + (n + 1) + ' 组';
      if (!object(group)) { warn(location, prefix + ' 数据缺失'); continue; }
      if (Object.keys(group).some(k => !['lanes', 'enemy', 'at', 'each'].includes(k))) warn(location, prefix + ' 有未知字段');
      const { lanes, at, each, enemy } = group;
      if (!Array.isArray(lanes) || !lanes.length || lanes.length > 8 || lanes.some(l => !LANES.includes(l))
        || new Set(lanes).size !== lanes.length) {
        warn(location + '.lanes', prefix + ' 至少选择一个方向且不能重复');
        continue;
      }
      if (!integer(each, 1, 12)) warn(location + '.each', prefix + ' 每路人数应为 1–12 的整数');
      if (!Number.isFinite(at) || at < 0 || at > 90 || Math.abs(at * 20 - Math.round(at * 20)) > 1e-7) {
        warn(location + '.at', prefix + ' 出兵时间须在 0–90 秒内，步长 0.05 秒');
      }
      if (typeof enemy !== 'string' || !Object.hasOwn(config.enemies, enemy)) warn(location + '.enemy', prefix + ' 兵种不存在');
      else if (config.enemies[enemy].boss) bosses += each * lanes.length;
      if (integer(each, 1, 12)) total += countEnemies([group]);
    }
    if (total > 120) warn(path, label + ' 人数超过 120');
    if (bosses !== ((i + 1) % 5 ? 0 : 1)) warn(path, label + ' 首领数有误，每五波仅最后一波有一位首领');
  });
  return issues;
}

export function checkParty(config, wave, team) {
  const lanes = new Set();
  const { economy } = config;
  let cost = 0;
  if (!team.length || team.length > economy.slots) return '请选择 1 至 ' + economy.slots + ' 位侠客';
  for (const h of team) {
    if (lanes.has(h.lane)) return DIRECTIONS[h.lane] + '路阵位重复';
    lanes.add(h.lane);
    if (h.up) cost += economy.second;
    if (h.path != null) cost += economy.third;
  }
  cost += (team.length - 1) * economy.hire;
  const left = budget(config, wave) - cost;
  return left < 0 ? '本波预算不足，还差 ' + (-left) + ' 两' : '';
}
