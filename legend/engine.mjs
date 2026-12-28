// 每门有三脉，脉间有渡口。战斗和星图从同一份节点数据读数。
(() => {
  'use strict';
  const stats = {
    power: ['威力', '%'], speed: ['攻速', '%'], health: ['气血上限', '%'], guard: ['防御', ''],
    stride: ['身法移速', '%'], reach: ['出招距离', ''], crit: ['会心几率', '%'],
    force: ['绝技威力', '%'], haste: ['踏风冷却缩短', '%'], spirit: ['真气获取', '%'],
    heal: ['每秒回血', ''], pierce: ['穿透护甲', '%'], dash: ['踏风伤害', '%'],
    leech: ['击败回血', ''], ward: ['河灯额外补给', ''], hunt: ['对精英与首领增伤', '%'],
  };
  const bonuses = {
    力: { power: 13 }, 迅: { speed: 13 }, 血: { health: 15 }, 甲: { guard: 3 }, 行: { stride: 18 },
    距: { reach: 6 }, 锐: { crit: 9 }, 势: { force: 30 }, 风: { haste: 12 }, 气: { spirit: 24 },
    息: { heal: 2 }, 破: { pierce: 18 }, 冲: { dash: 40 }, 饮: { leech: 4 }, 灯: { ward: 22 }, 猎: { hunt: 22 },
  };
  const describe = mods => Object.entries(mods).map(([key, value]) =>
    stats[key][0] + (value > 0 ? ' +' : ' ') + value + stats[key][1]).join('　');
  function path(name, nodes, traits, special, apex, crossing) {
    return { name, names: nodes.split(' '), traits: Array.from(traits), special, apex, crossing };
  }
  const cast = (id, school, name, color, base, move, art, secret, branches) => ({
    id, school, name, color, base, move, art, secret, branches,
  });
  // 基础值依次为气血、护体、威力、出招间隔、射程、移速。
  const heroes = [
    cast('wudang', '武当', '沈听澜', '#7ce3e4', [295, 6, 19, .83, 44, 62],
      '太极剑', '三剑齐发，追击一人。每第三次出剑以柔劲定身目标。',
      ['真武七截阵', '七截剑阵扫过全场，连续两次重创所有敌人并定身一秒。'], [
        path('太极', '起势 揽雀 单鞭 云手 白鹤 野马 如封', '距迅气力血势息',
          ['ice', '如封似闭', '每第三次出剑定身目标 1.8 秒，首领时长减半。'],
          ['winter', '太极云手', '每第三剑阵以柔劲定身目标周围的敌人，额外造成 4 倍威力的内伤。出招速度降低 12%。', { speed: -12 }],
          ['两仪', { reach: 5, spirit: 20 }]),
        path('剑阵', '神门 截脉 柔云 两仪 剑意 断岳 归元', '力破猎锐气力迅',
          ['swordMark', '神门十三剑', '飞剑命中半血以下的敌人时，伤害提高 60%。'],
          ['united', '万剑归一', '三剑化为一剑，造成 6 倍威力，完全穿甲。出招间隔延长 25%。'],
          ['飞渡', { crit: 8, dash: 35 }]),
        path('北斗', '天枢 天璇 天玑 天权 玉衡 开阳 摇光', '迅行距锐风力势',
          ['ladder', '梯云纵', '踏风冷却缩短 30%，落地时震退附近敌人并令其减速 2 秒。'],
          ['comet', '天罡剑雨', '每次出剑向另四名敌人各发两剑。主目标受到的剑伤降低 20%。'],
          ['云路', { speed: 10, stride: 12 }]),
      ]),
    cast('shaolin', '少林', '行岳', '#ffcb75', [460, 12, 53, .93, 19, 66],
      '伏魔杖', '杖扫周围众敌。每第三棍震地，震碎敌人护甲。',
      ['如来神掌', '金佛镇压四方，震退敌军并使自身获得 4 秒无敌。'], [
        path('金刚', '铁布 金钟 易筋 洗髓 般若 罗汉 不坏', '甲息血甲气血息',
          ['rebound', '易筋经', '每次受击反弹自身防御 3 倍的伤害。'],
          ['bastion', '金刚不坏体', '每次普攻附加防御 3 倍的伤害。移速降低 25%。', { stride: -25 }],
          ['罗汉堂', { guard: 3, health: 10 }]),
        path('狮吼', '开山 韦陀 降魔 镇海 震岳 乘势 梵音', '力距破猎迅力势',
          ['quake', '狮子吼', '第三棍的攻击范围扩大一倍，并晕眩普通敌人 1.2 秒。'],
          ['roar', '梵音震岳', '每两棍发动一次震地，震地伤害翻倍，其他棍法伤害降低 25%。'],
          ['达摩院', { power: 10, pierce: 15 }]),
        path('渡厄', '持戒 布施 忍辱 精进 禅定 慈悲 舍身', '气灯息血风势饮',
          ['ferry', '一苇渡江', '踏风冷却缩短 20%。每穿过一人回复 2% 气血（至多 8%），无敌延长 0.6 秒。'],
          ['vow', '舍身护法', '施展绝技后修复关灯 80 点，绝技伤害降低 25%。', { force: -25 }],
          ['化缘', { leech: 3, spirit: 15 }]),
      ]),
    cast('tang', '唐门', '唐疏影', '#d8a0ff', [258, 5, 30, .51, 39, 77],
      '追魂镖', '飞镖叠毒，毒伤穿甲。最多三层，每层持续四秒。',
      ['暴雨梨花针', '暗器遍洒全场，使敌人立即中三层毒。'], [
        path('毒经', '淬毒 腐骨 蛇信 毒经 九叶 离魂 万蛊', '力迅距气猎锐力',
          ['virulent', '淬毒', '每层毒的伤害提高 80%。'],
          ['plague', '万蛊噬心', '带毒者倒下时给周围敌人施三层毒，并造成 3 倍威力的毒爆。镖伤降低 20%。'],
          ['淬锋', { power: 9, speed: 9 }]),
        path('千机', '簧机 轻弦 针雨 玄铁 断筋 燕返 透骨', '迅锐破力猎距迅',
          ['fork', '子母镖', '另向附近两名敌人发射一枚带毒的飞镖。'],
          ['detonate', '断脉奇针', '镖击叠满三层毒时清空毒层，引爆 7 倍威力的穿甲伤害。'],
          ['指间', { crit: 7, reach: 5 }]),
        path('暗器', '隐踪 伏线 追月 蹑影 无声 天罗 暗星', '行风血冲息气饮',
          ['veil', '含沙射影', '踏风后额外无敌 1.2 秒。'],
          ['trap', '满天花雨', '踏风时向全场施两层毒，踏风的直接伤害减半。'],
          ['迷踪', { haste: 10, guard: 2 }]),
      ]),
    cast('emei', '峨眉', '叶知微', '#ffadcc', [315, 7, 48, .77, 40, 65],
      '金顶绵掌', '掌风穿行两名敌人，每四次出手为自己疗伤。',
      ['佛光普照', '金光伤敌，全队存活侠客恢复三成气血，为关灯添油 45 点。'], [
        path('清心', '甘露 杨柳 净心 莲台 慈航 普善 菩提', '息血气息甲饮血',
          ['lotus', '清心普善咒', '每两次出掌便恢复一次气血。'],
          ['bloom', '峨眉九阳功', '每次出掌疗伤时，向周围迸发气血上限 28% 的内劲。基础威力降低 15%。', { power: -15 }],
          ['洗心', { health: 12, heal: 2 }]),
        path('绵掌', '飘雪 穿云 拂柳 分花 落英 飞絮 回风', '迅距锐力猎力破',
          ['petals', '飘雪穿云掌', '掌风再多穿行三名敌人。'],
          ['mirror', '截手九式', '普攻同时打出第二道掌影，附加 90% 伤害。每次出掌疗伤量减半。'],
          ['溪桥', { speed: 12, crit: 6 }]),
        path('佛光', '灯草 续焰 祈福 烛心 济世 回春 绛雪', '灯气势风气甲势',
          ['shelter', '慈航普度', '接住河灯时额外获得 40 点真气。'],
          ['beacon', '莲台渡厄', '绝技再给关灯补充 90 点灯油，并定身全场 3 秒。绝技伤害降低 35%。', { force: -35 }],
          ['平渡', { spirit: 16, ward: 20 }]),
      ]),
    cast('beggar', '丐帮', '陆九', '#b9e98d', [375, 9, 43, .64, 21, 80],
      '打狗棒', '棒扫三人并减速。每承受第四次普攻时闪避。',
      ['天下无狗', '棒影重击全场并击退敌人，随后疾攻六秒。'], [
        path('逍遥游', '踏浪 逐风 轻身 掠影 扶摇 醉步 无影', '行风甲血息冲风',
          ['elude', '逍遥游', '每第三次受到普攻时闪避。'],
          ['counter', '神龙摆尾', '闪避时回身扫击周围敌人，造成 5 倍威力。防御降低 3 点。', { guard: -3 }],
          ['醉意', { guard: 2, heal: 2 }]),
        path('降龙', '潜龙 见龙 飞龙 或跃 亢龙 双龙 战野', '力迅锐破力猎距',
          ['sweep', '震惊百里', '掌风额外波及四人，范围扩大 12 格。'],
          ['dragon', '龙战于野', '每第四击朝目标打出贯穿全场的龙劲，造成 6 倍威力，攻速降低 15%。', { speed: -15 }],
          ['临江', { power: 11, dash: 28 }]),
        path('打狗', '斜打 拨狗 横打 夺杖 惊蛇 压背 棒头', '距气迅势猎饮血',
          ['snare', '缠字诀', '攻击已减速的敌人时增伤 65%。'],
          ['whirl', '棒转乾坤', '踏风后旋身重击身边所有敌人，造成 5 倍威力并减速，冷却延长 15%。', { haste: -15 }],
          ['云梯', { stride: 16, speed: 10 }]),
      ]),
    cast('spear', '明教', '燕红缨', '#ff9165', [348, 8, 58, .88, 26, 76],
      '圣火令', '圣火令穿刺一线，每第四击燃起战意，伤害翻倍。',
      ['圣火燎原', '圣火横扫全场，之后每秒灼烧所有敌人，共五秒。'], [
        path('圣火', '火种 圣火 余烬 流火 赤地 焦土 燎原', '力势气迅力破猎',
          ['ember', '地狱火', '每次战意爆发都灼烧全场 2 秒。'],
          ['inferno', '天火燎原', '灼烧伤害翻三倍，常规攻击伤害降低 20%。'],
          ['燃心', { force: 25, power: 9 }]),
        path('怒火', '点钢 斩将 透阵 逆鳞 夺旗 长虹 飞将', '锐猎距迅力锐破',
          ['fury', '怒火连斩', '每第三击便能爆发一次战意。'],
          ['execution', '火焰刀', '战意一击伤害变为 5 倍，圣火令的宽度减半。'],
          ['远征', { hunt: 16, reach: 4 }]),
        path('乾坤', '挪移 借力 奔雷 策马 横江 追命 断水', '行冲风甲血饮冲',
          ['cavalry', '乾坤大挪移', '踏风后下一击必定爆发战意。'],
          ['rush', '烽火连城', '踏风伤害翻倍。踏风命中至少三人，返还一半冷却。气血上限降低 15%。', { health: -15 }],
          ['回缰', { haste: 10, leech: 3 }]),
      ]),
  ];

  // 极坐标描述各门星图。每脉两条外弧、一条内径，流派之间以小径相通。
  function chart(hero, index) {
    const nodes = [{ id: 0, x: 0, y: 0, name: hero.move, desc: hero.art, type: 'root', links: [] }];
    const edges = [];
    const add = (x, y, type, branch, name, desc, mods = {}, skill = '') => {
      nodes.push({ id: nodes.length, x, y, type, branch, name, desc, mods, skill, links: [] });
    };
    hero.branches.forEach((b, i) => {
      const angle = [-90, -30, -78, -102, -55, -66][index] + 120 * i;
      const bend = [0, 8, -9, 4, -5, 10][index];
      const pos = (radius, offset) => {
        const a = (angle + offset + bend * (radius - 240) / 160) * Math.PI / 180;
        return [Math.round(Math.cos(a) * radius), Math.round(Math.sin(a) * radius)];
      };
      const points = [[100, 0], [169, -22], [169, 22], [259, -29], [259, 29], [253, 0], [340, -16], [340, 16], [410, 0], [218, 60]];
      points.forEach(([r, a], n) => {
        const xy = pos(r, a);
        if (n === 5 || n === 8) {
          const [key, name, desc, mods] = n === 5 ? b.special : b.apex;
          add(...xy, n === 5 ? 'major' : 'key', i, name, desc, mods, key);
        } else if (n === 9) {
          const [name, mods] = b.crossing;
          add(...xy, 'bridge', i, name, describe(mods), mods);
        } else {
          const k = n > 5 ? n - 1 : n;
          const mods = bonuses[b.traits[k]];
          add(...xy, 'minor', i, b.names[k], describe(mods), mods);
        }
      });
    });
    const join = (a, b) => {
      nodes[a].links.push(b);
      nodes[b].links.push(a);
      edges.push([a, b]);
    };
    for (let i = 0; i < 3; i++) {
      const off = i * 10, next = (i + 1) % 3 * 10;
      const variant = (index + i) % 3;
      join(0, off + 1);
      for (const [a, b] of [[1,2],[1,3],[2,4],[3,5],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9]]) join(off + a, off + b);
      join(off + (variant === 1 ? 4 : 2), off + 6);
      join(off + (variant === 2 ? 5 : 3), off + 6);
      join(off + (variant === 0 ? 3 : 5), off + 10);
      join(off + 10, next + (variant === 2 ? 2 : 4));
      if (index === 2 || index === 4) join(off + 2, off + 3);
    }
    hero.nodes = nodes;
    hero.edges = edges;
    hero.index = index;
  }
  heroes.forEach(chart);

  // 从所有已点亮的节点同时搜索，返回顺序可直接用于投入悟性。
  function route(hero, learned, goal) {
    const queue = [0, ...learned];
    const seen = new Map(queue.map(n => [n, []]));
    for (const id of queue) {
      if (id === goal) return seen.get(id);
      for (const n of hero.nodes[id].links) {
        if (seen.has(n)) continue;
        seen.set(n, [...seen.get(id), n]);
        queue.push(n);
      }
    }
    return [];
  }
  function connected(hero, learned) {
    const queue = [0];
    for (const id of queue) {
      for (const n of hero.nodes[id].links) {
        if (learned.includes(n) && !queue.includes(n)) queue.push(n);
      }
    }
    return queue.length === learned.length + 1;
  }
  // 贪心推荐配点：优先点出心法与绝学，再补渡脉与星位，结果始终与中心连通。
  function recommend(hero, budget) {
    const order = [];
    for (const i of [1, 0, 2]) {
      const off = i * 10;
      for (const n of [5, 8, 9, 1, 2, 6, 7, 3, 4]) order.push(off + n);
    }
    const learned = [];
    for (const goal of order) {
      if (learned.includes(goal)) continue;
      const steps = route(hero, learned, goal).filter(n => n && !learned.includes(n));
      if (learned.length + steps.length <= budget) learned.push(...steps);
    }
    return learned;
  }
  function attributes(hero, learned, level) {
    const p = Object.fromEntries(Object.keys(stats).map(k => [k, 0]));
    p.crit = 5;
    for (const id of learned) {
      const node = hero.nodes[id];
      for (const [k, v] of Object.entries(node.mods)) p[k] += v;
      if (node.skill) p[node.skill] = true;
    }
    const [hp, guard, damage, interval, distance, stride] = hero.base;
    p.max = Math.round((hp + (level - 1) * 12) * (1 + p.health / 100));
    p.def = guard + p.guard + Math.floor(level / 4);
    p.atk = Math.round(damage * (1 + (level - 1) * .083) * (1 + p.power / 100));
    p.period = interval / (1 + p.speed / 100) * (p.united ? 1.25 : 1);
    p.range = distance + p.reach;
    p.walk = stride * (1 + p.stride / 100);
    p.cool = 4 * (1 - p.haste / 100) * (p.ladder ? .7 : 1) * (p.ferry ? .8 : 1);
    return p;
  }
  globalThis.ChangMing = { heroes, route, connected, attributes, recommend, limit: 18 };
})();

(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const origin = { x: 0, y: 0 };
  const dist = (a, b = origin) => Math.hypot(a.x - b.x, a.y - b.y);
  const pos = a => ({ x: a.x, y: a.y });
  // 关门为原点。右边界是一条连续线段，与画布、预警和踏风共用坐标。
  const field = { right: 214, top: -37, bottom: 38 };
  const entryY = () => field.top + Math.random() * (field.bottom - field.top);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const expenses = [0, 60, 140, 260];
  const stand = i => ({ x: [24, 16, 16, 10][i], y: [0, -18, 18, 0][i] });
  const member = (index, slot) => ({ index, ...stand(slot), hp: CM.heroes[index].base[0], qi: 55,
    hit: -10, walk: 0, left: false, ready: 0, invuln: 0, revive: 0, dashAt: 0, swings: 0, hits: 0,
    fast: 0, charged: false, pose: -1, learned: [], burn: 0, auto: false, damage: 0 });
  const lineDist = (a, b, p) => {
    const x = b.x - a.x, y = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x*x + y*y || 1)));
    return Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y);
  };
  const troop = (name, hp, attack, speed, reach, period, armor = 0) => ({ name, hp, attack, speed, reach, period, armor });
  const foes = [troop('弯刀兵', 35, 17, 8, 9, 1.65), troop('快刀骑', 43, 22, 15, 10, 1.55),
    troop('铁面卫', 124, 32, 7, 11, 2, 30), troop('火弩手', 54, 23, 8, 36, 2.6), troop('战鼓使', 95, 25, 9, 12, 1.8, 15),
    troop('断旗校尉', 420, 40, 9, 14, 2), troop('逐风使', 480, 36, 15, 15, 1.55),
    troop('玄甲将', 635, 49, 8, 14, 2.2, 30), troop('烽镝侯', 570, 43, 9, 36, 2.1),
    troop('双影客', 670, 43, 12, 14, 1.5), troop('朔夜王', 850, 55, 11, 16, 1.7, 18)];
  const MAX_OIL = 600;
  const BOSS_TIME = 50;
  const STEP = 1 / 30;
  const need = level => 3 + Math.floor(level * .8);
  const closest = (a, b) => a.x - b.x || Math.abs(a.y) - Math.abs(b.y) || a.id - b.id;
  const live = e => e.hp > 0;
  function move(unit, to, amount, stop) {
    const d = dist(unit, to);
    if (d <= stop) return;
    const step = Math.min(amount, d - stop);
    const dx = (to.x - unit.x) / d, dy = (to.y - unit.y) / d;
    unit.x += dx * step;
    unit.y += dy * step;
    unit.left = Math.abs(dx) > .08 ? dx < 0 : unit.left;
    unit.walk += step;
  }
  function push(e, len) {
    e.x = clamp(e.x + len, 3, field.right);
    e.y = clamp(e.y, field.top, field.bottom);
  }
  class Run {
    constructor(index, emit = () => {}, saved) {
      this.emit = emit;
      this.s = saved || {
        active: 0, team: [member(index, 0)], tick: 0, kills: 0, bosses: 0, serial: 0, level: 1, xp: 0, oil: MAX_OIL,
        spawnAt: 1, bossAt: BOSS_TIME, chiefIndex: 0, bossY: entryY(), lampAt: 8, lamps: [],
        enemies: [], debuts: 0, gold: 60, combo: 0, comboAt: -9, comboBest: 0,
      };
      this.actor = null;
      this.stats = this.s.team.map(h => this.attributes(h));
      if (!saved) this.spawn(0);
    }
    get h() { return this.actor || this.s.team[this.s.active]; }
    get hero() { return CM.heroes[this.h.index]; }
    get p() { return this.stats[this.s.team.indexOf(this.h)]; }
    get fee() { return expenses[this.s.team.length]; }
    attributes(h) { return CM.attributes(CM.heroes[h.index], h.learned, this.s.level); }
    recruit(index) {
      const s = this.s;
      if (!CM.heroes[index] || !s.oil || !this.fee || s.gold < this.fee || s.team.some(h => h.index === index)) return false;
      s.gold -= this.fee;
      const h = member(index, s.team.length);
      const p = this.attributes(h);
      h.hp = p.max;
      h.invuln = this.time + 2;
      s.team.push(h);
      this.stats.push(p);
      return true;
    }
    get time() { return this.s.tick * STEP; }
    get points() { return Math.min(CM.limit, this.s.level + 1); }
    get chief() { return 5 + this.s.chiefIndex % 6; }
    update(learned, slot = this.s.active, advance = false) {
      const h = this.s.team[slot];
      if (!h || learned.length > this.points || !CM.connected(CM.heroes[h.index], learned)) return false;
      const old = this.stats[slot];
      h.learned = learned.slice();
      const p = this.stats[slot] = this.attributes(h);
      if (live(h)) h.hp = advance ? Math.min(p.max, h.hp + p.max * .15) : h.hp * p.max / old.max;
      return true;
    }
    gain(n) {
      const h = this.h;
      h.qi = Math.min(100, h.qi + n * (1 + this.p.spirit / 100));
    }
    heal(n) {
      const h = this.h;
      if (live(h)) h.hp = Math.min(this.p.max, h.hp + n);
    }
    addOil(n) { this.s.oil = Math.min(MAX_OIL, this.s.oil + n); }
    spawn(kind, y = entryY()) {
      const def = foes[kind], t = this.time, boss = kind >= 5;
      const hp = Math.round(def.hp * (boss ? 1.6 + t / 95 : 1 + t / 90) * (1 + (t / 320) ** 2));
      const e = { id: ++this.s.serial, kind, boss, elite: kind === 2 || kind === 4,
        x: field.right, y,
        hp, max: hp, atk: Math.round(def.attack * (1 + t / 240)), left: true, walk: 0,
        ready: t + .5, cast: 0, castAt: t + 3, root: 0, stun: 0, slow: 0, broken: 0, hurt: 0,
        poison: 0, poisonAt: 0, poisonEnd: 0, swing: -1, special: false };
      this.s.enemies.push(e);
      if (boss) { this.emit('message', def.name + '入关 · 踏风穿过首领可打断蓄力'); this.emit('sfx', 'boss'); }
      return e;
    }
    stream() {
      const s = this.s, t = this.time;
      if (t >= s.spawnAt) {
        const unlocks = [[13,1],[28,2],[39,3],[68,4]];
        const roll = Math.random();
        let kind = 0;
        const first = unlocks[s.debuts];
        if (first && t >= first[0]) { kind = first[1]; s.debuts++; }
        else if (t > 68 && roll < .085) kind = 4;
        else if (t > 39 && roll < .21) kind = 3;
        else if (t > 28 && roll < .21 + Math.min(.23, t / 1200)) kind = 2;
        else if (t > 13 && roll < .52) kind = 1;
        if (s.enemies.length < 85) this.spawn(kind);
        s.spawnAt = t + Math.max(.24, 1.52 / (1 + t / 64)) * (.88 + Math.random() * .24);
      }
      if (s.tick === (s.bossAt - 8) * 30) this.emit('warning');
      if (t >= s.bossAt) {
        this.spawn(this.chief, s.bossY);
        s.chiefIndex++;
        s.bossAt += BOSS_TIME;
        s.bossY = entryY();
      }
      if (t >= s.lampAt) {
        s.lamps.push({ x: 46 + Math.random() * 75, y: entryY(), end: t + 12 });
        s.lampAt = t + 18;
        if (t < 10) this.emit('message', '点河灯踏风接灯 · 回血并添灯油');
      }
      s.lamps = s.lamps.filter(l => l.end > t);
    }
    collect(a, b) {
      const s = this.s;
      s.lamps = s.lamps.filter(l => {
        if (lineDist(a, b, l) > 11) return true;
        this.heal(.24 * this.p.max + this.p.ward);
        this.addOil(52 + this.p.ward);
        this.gain(this.p.shelter ? 55 : 15);
        this.emit('ring', pos(l), '#ffce70', 18);
        this.emit('message', '接住河灯 · 气血与灯油恢复');
        this.emit('light');
        return false;
      });
    }
    hurt(e, amount, target, special = false) {
      const t = this.time;
      e.swing = t;
      this.emit('line', pos(e), pos(target || origin), '#ff9766', 2);
      if (!target) {
        const loss = Math.round(amount * 1.45);
        this.s.oil = Math.max(0, this.s.oil - loss);
        this.emit('text', pos(origin), '灯油 −' + loss, '#ff875d');
        this.emit('sfx', 'gate');
        return;
      }
      this.actor = target;
      const h = target, p = this.p;
      if (t < h.invuln) return;
      if (!special && this.hero.id === 'beggar' && ++h.hits % (p.elude ? 3 : 4) === 0) {
        this.emit('text', pos(h), '闪避', this.hero.color);
        this.emit('sfx', 'dodge');
        if (p.counter) this.area(h, 35, 5);
        return;
      }
      const loss = Math.max(1, Math.round(amount) - p.def);
      h.hp = Math.max(0, h.hp - loss);
      h.hit = t;
      this.emit('text', pos(h), '−' + loss, '#ff9a86');
      this.emit('sfx', 'hurt');
      if (p.rebound) this.damage(e, p.def * 3 / p.atk, true);
      if (!live(h)) {
        h.revive = t + 6;
        this.emit('message', this.hero.name + '负伤 · 六秒后归阵');
      }
    }
    damage(e, scale, pure = false) {
      if (!live(e)) return;
      const p = this.p, s = this.s, t = this.time;
      const crit = Math.random() < p.crit / 100;
      const armor = pure || e.broken > t ? 0 : Math.max(foes[e.kind].armor - p.pierce, 0);
      const value = Math.round(p.atk * scale * (1 - armor / 100) * (crit ? 1.8 : 1) * (e.elite || e.boss ? 1 + p.hunt / 100 : 1));
      this.h.damage += Math.min(value, e.hp);
      e.hp = Math.max(0, e.hp - value);
      e.hurt = t + .13;
      this.emit('text', pos(e), value + (crit ? '!' : ''), crit ? '#ffe174' : '#fff7d8');
      if (live(e)) return;
      s.kills++;
      s.gold += e.boss ? 45 : e.elite ? 10 : 5;
      if (t - (s.comboAt ?? -9) < 2.5) s.combo = (s.combo || 0) + 1; else s.combo = 1;
      s.comboAt = t;
      s.comboBest = Math.max(s.comboBest || 0, s.combo);
      if (s.combo % 10 === 0) {
        s.gold += 8;
        this.emit('text', pos(e), '连斩 ×' + s.combo, '#ffe08a');
        this.emit('sfx', 'combo');
      }
      this.emit('burst', pos(e), e.boss ? '#ffc451' : this.hero.color);
      this.emit('sfx', 'kill', e.boss);
      this.heal(p.leech);
      this.gain(e.boss ? 40 : 4);
      s.xp += e.boss ? 8 : e.elite ? 3 : 1;
      while (s.xp >= need(s.level)) {
        s.xp -= need(s.level++);
        s.team.forEach((h, slot) => this.update(h.learned, slot, true));
        this.emit('level', s.level);
      }
      if (e.boss) {
        s.bosses++;
        this.addOil(65);
        this.emit('message', '击败' + foes[e.kind].name + ' · 第 ' + s.bosses + ' 艘渡船平安靠岸');
      }
      if (p.plague && e.poison) {
        this.emit('ring', pos(e), this.hero.color, 26);
        for (const f of s.enemies) if (live(f) && dist(f, e) <= 26) {
          this.poison(f, 3);
          this.damage(f, 3, true);
        }
      }
    }
    area(center, radius, scale, act) {
      this.emit('ring', pos(center), this.hero.color, radius);
      for (const e of this.s.enemies) if (live(e) && dist(center, e) <= radius) {
        act?.(e);
        this.damage(e, scale);
      }
    }
    poison(e, n) {
      if (!e.poison) e.poisonAt = this.time + .75;
      e.poison = Math.min(3, e.poison + n);
      e.poisonEnd = this.time + 4;
    }
    dash(point) {
      const s = this.s, h = this.h, p = this.p, t = this.time;
      if (!live(h) || t < h.dashAt || !s.oil) return false;
      const dest = point || s.enemies.find(e => live(e) && e.cast) || s.lamps[0] || s.enemies.find(live) || stand(s.active);
      const before = pos(h);
      const end = pos(dest);
      push(end, 0);
      h.left = end.x < h.x;
      Object.assign(h, end, { dashAt: t + p.cool, invuln: Math.max(h.invuln, t + .65 + (p.veil ? 1.2 : 0) + (p.ferry ? .6 : 0)), charged: !!p.cavalry });
      this.emit('line', before, pos(h), this.hero.color, 12);
      this.emit('step');
      this.emit('sfx', 'dash');
      let count = 0;
      for (const e of s.enemies) {
        if (!live(e)) continue;
        if (p.trap) this.poison(e, 2);
        if (lineDist(before, h, e) > 13) continue;
        count++;
        if (e.cast) {
          e.cast = 0; e.castAt = t + 6; e.stun = t + 2;
          this.gain(22);
          this.emit('text', pos(e), '打断', '#ffe875');
        }
        this.damage(e, 2.2 * (1 + p.dash / 100) * (p.rush ? 2 : 1) * (p.trap ? .5 : 1));
      }
      if (p.rush && count >= 3) h.dashAt -= p.cool / 2;
      if (p.ferry && count) this.heal(p.max * Math.min(.08, count * .02));
      if (p.ladder) {
        this.emit('ring', pos(h), this.hero.color, 24);
        for (const e of s.enemies) if (live(e) && dist(e, h) <= 24) { push(e, e.boss ? 3 : 10); e.slow = t + 2; }
      }
      if (p.whirl) this.area(h, 36, 5, e => e.slow = t + 3);
      this.collect(before, h);
      return true;
    }
    ultimate() {
      const s = this.s, h = this.h, t = this.time, p = this.p;
      if (h.qi < 100 || !live(h) || !s.oil) return false;
      h.qi = 0;
      const id = this.hero.id;
      const scale = [6, 4.5, 6, 4, 5, 4][this.hero.index] * (1 + p.force / 100);
      if (id === 'emei') {
        s.team.forEach((ally, i) => { if (live(ally)) ally.hp = Math.min(this.stats[i].max, ally.hp + .3 * this.stats[i].max); });
        this.addOil(p.beacon ? 135 : 45);
      }
      if (id === 'shaolin') { h.invuln = t + 4; if (p.vow) this.addOil(80); }
      if (id === 'spear') h.burn = Math.max(h.burn, 5);
      if (id === 'beggar') h.fast = t + 6;
      this.emit('special', this.hero.secret[0]);
      this.emit('ring', pos(h), this.hero.color, 160);
      for (const e of s.enemies) if (live(e)) {
        if (id === 'tang') this.poison(e, 3);
        if (p.beacon) e.root = t + 3;
        if (id === 'shaolin' || id === 'beggar') push(e, e.boss ? 5 : 24);
        this.emit('line', pos(h), pos(e), this.hero.color, 4);
        this.damage(e, scale);
        if (id === 'wudang') { e.root = Math.max(e.root, t + (e.boss ? .5 : 1)); this.damage(e, scale); }
      }
      return true;
    }
    attack(target) {
      const s = this.s, h = this.h, p = this.p, t = this.time;
      h.ready = t + p.period * (h.fast > t ? .55 : 1);
      h.pose = t;
      h.swings++;
      this.gain(2.5);
      const line = (a, b, w = 3) => this.emit('line', pos(a), pos(b), this.hero.color, w);
      const others = s.enemies.filter(e => live(e) && e !== target).sort((a, b) => dist(a, target) - dist(b, target));
      switch (this.hero.id) {
        case 'wudang': {
          this.emit('swords', pos(h), pos(target), this.hero.color, p.united ? 1 : 3);
          if (h.swings % 3 === 0) {
            target.slow = t + 2.3;
            if (p.ice) target.root = t + (target.boss ? .9 : 1.8);
            if (p.winter) this.area(target, 32, 4, e => e.root = t + (e.boss ? .7 : 1.5));
          }
          this.damage(target, (p.united ? 6 : 3) * (p.comet ? .8 : 1) * (p.swordMark && target.hp <= target.max / 2 ? 1.6 : 1), p.united);
          if (p.comet) for (const e of others.slice(0, 4)) { line(h, e); this.damage(e, 2); }
          break;
        }
        case 'shaolin': {
          const quake = h.swings % (p.roar ? 2 : 3) === 0;
          const size = (p.range + 7) * (quake && p.quake ? 2 : 1);
          const amp = (p.bastion ? 1 + 3 * p.def / p.atk : 1) * (quake ? p.roar ? 2.6 : 1.3 : p.roar ? .75 : 1);
          this.area(h, size, amp, e => {
            if (quake) e.broken = t + 3;
            if (quake && p.quake && !e.boss) e.stun = t + 1.2;
          });
          break;
        }
        case 'tang':
          for (const e of [target, ...others.slice(0, p.fork ? 2 : 0)]) {
            if (!live(e)) continue;
            line(h, e, 2);
            this.poison(e, 1);
            const burst = p.detonate && e.poison === 3;
            if (burst) { e.poison = 0; this.emit('burst', pos(e), this.hero.color); this.damage(e, 7, true); }
            this.damage(e, p.plague ? .8 : 1);
          }
          break;
        case 'emei': {
          let from = h;
          for (const e of [target, ...others.slice(0, p.petals ? 4 : 1)]) {
            line(from, e); this.damage(e, p.mirror ? 1.9 : 1); from = e;
          }
          if (h.swings % (p.lotus ? 2 : 4) === 0) {
            this.heal(p.max * (p.mirror ? .04 : .08));
            this.emit('text', pos(h), '花息', '#a0ffca');
            if (p.bloom) this.area(h, 54, p.max * .28 / p.atk);
          }
          break;
        }
        case 'beggar':
          for (const e of s.enemies.filter(e => live(e) && dist(h, e) <= p.range + (p.sweep ? 19 : 7)).slice(0, p.sweep ? 7 : 3)) {
            line(h, e, 5); this.damage(e, p.snare && e.slow > t ? 1.65 : 1); e.slow = t + 2;
          }
          if (p.dragon && h.swings % 4 === 0) this.thrust(target, 6, 14);
          break;
        case 'spear': {
          const charged = h.charged || h.swings % (p.fury ? 3 : 4) === 0;
          h.charged = false;
          if (charged && p.ember) h.burn = Math.max(2, h.burn);
          this.thrust(target, (charged ? p.execution ? 5 : 2 : 1) * (p.inferno ? .8 : 1), p.execution ? 6 : 12);
        }
      }
      this.emit('sfx', 'attack', this.hero.id, h.swings);
    }
    thrust(target, scale, width) {
      const h = this.h, enemies = this.s.enemies;
      const k = 205 / (dist(target, h) || 1);
      const end = { x: h.x + (target.x - h.x) * k, y: h.y + (target.y - h.y) * k };
      this.emit('line', pos(h), end, this.hero.color, 7);
      for (const e of enemies) if (lineDist(h, end, e) <= width) this.damage(e, scale);
    }
    enemy(e, drums) {
      const s = this.s, t = this.time, def = foes[e.kind];
      if (e.poison && t >= e.poisonAt) {
        this.actor = s.team.find(h => CM.heroes[h.index].id === 'tang');
        e.poisonAt += .75;
        this.damage(e, e.poison * (this.p.virulent ? .72 : .4), true);
      }
      if (e.poisonEnd <= t) e.poison = 0;
      if (!live(e) || e.stun > t) return;
      if (e.boss && !e.special && e.hp < e.max * .52) {
        e.special = true;
        if (e.kind === 6) { e.x = Math.max(10, e.x - 40); e.y = entryY(); }
        if (e.kind === 7) e.broken = 0;
        const allies = { 5: [1,1], 8: [3,3], 9: [2,1,1], 10: [2,4,3,1] };
        for (const kind of allies[e.kind] || []) this.spawn(kind);
      }
      // 队伍失去战斗力时，敌军继续向左推进，恢复后立即重新锁定侠客。
      const h = s.team.filter(live).sort((a, b) => dist(e, a) - dist(e, b))[0];
      const target = h || origin;
      e.left = target.x < e.x;
      if (e.cast) {
        e.aim = pos(target);
        if (t >= e.cast) {
          this.hurt(e, e.atk * 2.4, h, true);
          e.cast = 0; e.castAt = t + 6; e.ready = t + def.period;
        }
        return;
      }
      if (e.boss && t >= e.castAt && dist(e, target) < 85) { e.cast = t + 2.5; e.aim = pos(target); return; }
      const range = h ? def.reach : Math.max(10, def.reach);
      if (dist(e, target) > range + .15) {
        const haste = drums && e.kind !== 4 ? 1.25 : 1;
        if (e.root <= t) move(e, target, STEP * def.speed * 1.8 * haste * (e.slow > t ? .48 : 1) * Math.min(1.65, 1 + t / 680), range - 1);
      } else if (e.ready <= t) {
        e.ready = t + def.period;
        this.hurt(e, e.atk, h);
      }
    }
    step() {
      const s = this.s;
      if (!s.oil) return;
      s.tick++;
      const t = this.time;
      this.stream();
      for (const [slot, h] of s.team.entries()) {
        this.actor = h;
        if (!live(h) && t >= h.revive) {
          Object.assign(h, stand(slot), { hp: this.p.max, invuln: t + 2 });
          this.emit('message', this.hero.name + '归阵 · 护体两秒');
        }
        if (s.tick % 30 === 0) {
          this.heal(this.p.heal + (t - h.hit >= 3 ? this.p.max * .028 : 0));
          this.gain(2);
          if (h.burn > 0) {
            for (const e of s.enemies) this.damage(e, this.p.inferno ? 3 : 1, true);
            h.burn--;
          }
        }
      }
      const drums = s.enemies.some(e => e.kind === 4 && live(e));
      for (const e of s.enemies) {
        if (live(e)) this.enemy(e, drums);
        if (!s.oil) { this.actor = null; return; }
      }
      // 同伴之间轻微分离，密集追击时仍能看到各自的血条。
      for (let i = 0; i < s.enemies.length; i++) {
        const a = s.enemies[i];
        for (let j = i + 1; j < s.enemies.length; j++) {
          const b = s.enemies[j];
          if (Math.abs(a.x - b.x) > 8 || Math.abs(a.y - b.y) > 8) continue;
          const gap = dist(a, b);
          if (gap >= 8) continue;
          const spread = Math.min(.18, (8 - gap) / 2);
          const x = gap ? (b.x - a.x) / gap * spread : spread;
          const y = gap ? (b.y - a.y) / gap * spread : 0;
          a.x -= x; a.y -= y; b.x += x; b.y += y;
        }
        push(a, 0);
      }
      s.enemies.sort(closest);
      for (const [slot, h] of s.team.entries()) {
        if (!live(h)) continue;
        this.actor = h;
        if ((slot !== s.active || h.auto) && h.qi >= 100 && s.enemies.some(e => live(e) && (e.boss || e.elite || s.enemies.length >= 5))) this.ultimate();
        s.enemies.sort(closest);
        const target = s.enemies.find(live);
        const before = pos(h);
        // 等待行军中的敌人靠近。远射敌人停下时，近战侠客需越过迎敌位置继续追击。
        const reach = this.p.range;
        const pursue = target && foes[target.kind].reach > reach;
        const to = target ? {
          x: pursue ? target.x : Math.min(target.x, 134),
          y: clamp(target.y + [0, -8, 8, -4][slot], field.top, field.bottom),
        } : stand(slot);
        const stop = !target ? 1 : Math.min(reach * .58, reach - Math.abs(to.y - target.y) - .5);
        move(h, to, this.p.walk * STEP, stop);
        push(h, 0);
        this.collect(before, h);
        if (target) {
          if (Math.abs(target.x - h.x) > .4) h.left = target.x < h.x;
          if (dist(h, target) <= this.p.range && t >= h.ready) this.attack(target);
        }
      }
      this.actor = null;
      s.enemies = s.enemies.filter(live);
    }
  }
  Object.assign(CM, { Run, foes, dist, field, MAX_OIL, STEP, need });
})();
