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
  // 本地工坊只覆盖参数。技能判定、招式编号和存档结构仍由引擎维护。
  const balance = {
    oil:600, gold:60, hire2:60, hire3:140, hire4:260,
    lightGold:1, troopGold:5, eliteGold:10, chiefGold:45, chainGold:8, chiefOil:65,
    levelHp:12, levelPower:.065, critPower:1.5, outgoing:1, incoming:.75, dashTime:4, dashRange:64, revive:6,
    initialQi:55, passiveQi:2, attackQi:2.5, breakQi:22, lightQi:1, troopQi:4, chiefQi:40,
    bossPeriod:50, troopPause:10, lampPeriod:18, lampOil:52, dockTime:3.6, flagRadius:42,
    phase2:67, phase3:33, phaseHaste:15, breakTime:1.45,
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
    cast('wudang', '武当', '沈听澜', '#7ce3e4', [295, 6, 11, .88, 48, 62],
      '太极剑', '三剑分路追击，优先锁定首领和精英。每第三轮附带寒气。',
      ['真武七截阵', '在目标脚下布阵，首剑定身，七柄飞剑依次落下，重创阵内敌人。'], [
        path('太极', '起势 揽雀 单鞭 云手 白鹤 野马 如封', '距迅气力血势息',
          ['ice', '如封似闭', '每第三次出剑定身目标 1.8 秒，首领时长减半。'],
          ['winter', '太极云手', '每第三剑阵以柔劲定身目标周围的敌人，额外造成 3 倍威力的内伤。出招速度降低 12%。', { speed: -12 }],
          ['两仪', { reach: 5, spirit: 20 }]),
        path('剑阵', '神门 截脉 柔云 两仪 剑意 断岳 归元', '力破猎锐气力迅',
          ['swordMark', '神门十三剑', '飞剑命中半血以下的敌人时，伤害提高 60%。'],
          ['united', '万剑归一', '三剑化为一剑，造成 5 倍威力，完全穿甲。出招间隔延长 25%。'],
          ['飞渡', { crit: 8, dash: 35 }]),
        path('北斗', '天枢 天璇 天玑 天权 玉衡 开阳 摇光', '迅行距锐风力势',
          ['ladder', '梯云纵', '踏风冷却缩短 30%，落地时震退附近敌人并令其减速 2 秒。'],
          ['comet', '天罡剑雨', '每次出剑向附近至多四名敌人各发一柄双倍威力的飞剑。主目标受到的剑伤降低 20%。'],
          ['云路', { speed: 10, stride: 12 }]),
      ]),
    cast('shaolin', '少林', '行岳', '#ffcb75', [460, 12, 31, 1.02, 19, 66],
      '伏魔杖', '贴身拦敌，挥杖横扫前方。每第三棍震地，击碎周围敌人的护甲。',
      ['如来神掌', '金掌镇地，震退周围敌人、击晕普通兵，自身无敌 4 秒。'], [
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
    cast('tang', '唐门', '唐疏影', '#d8a0ff', [258, 5, 17, .55, 42, 77],
      '追魂镖', '游走放镖，优先给新目标叠毒。每第三镖弹射，毒伤穿甲。',
      ['暴雨梨花针', '朝敌群的方向连射三轮扇形针雨，每轮命中叠一层毒。'], [
        path('毒经', '淬毒 腐骨 蛇信 毒经 九叶 离魂 万蛊', '力迅距气猎锐力',
          ['virulent', '淬毒', '每层毒的伤害提高 80%。'],
          ['plague', '万蛊噬心', '带毒者倒下时给周围敌人施三层毒，并造成 2 倍威力的毒爆。镖伤降低 20%。'],
          ['淬锋', { power: 9, speed: 9 }]),
        path('千机', '簧机 轻弦 针雨 玄铁 断筋 燕返 透骨', '迅锐破力猎距迅',
          ['fork', '子母镖', '另向附近两名敌人发射一枚带毒的飞镖。'],
          ['detonate', '断脉奇针', '改为优先追击带毒者。镖击叠满三层毒时清空毒层，引爆 4 倍威力的穿甲伤害。'],
          ['指间', { crit: 7, reach: 5 }]),
        path('暗器', '隐踪 伏线 追月 蹑影 无声 天罗 暗星', '行风血冲息气饮',
          ['veil', '含沙射影', '踏风后额外无敌 1.2 秒。'],
          ['trap', '满天花雨', '踏风时向全场施两层毒，踏风的直接伤害减半。'],
          ['迷踪', { haste: 10, guard: 2 }]),
      ]),
    cast('emei', '峨眉', '叶知微', '#ffadcc', [315, 7, 27, .85, 40, 65],
      '金顶绵掌', '在后排引飞花逐人弹跳，每四掌为自己和最虚弱的同伴疗伤。',
      ['佛光普照', '每位存活侠客脚下开莲，恢复三成气血，伤害附近敌人一次，添油 45 点。'], [
        path('清心', '甘露 杨柳 净心 莲台 慈航 普善 菩提', '息血气息甲饮血',
          ['lotus', '清心普善咒', '每两次出掌便恢复一次气血。'],
          ['bloom', '峨眉九阳功', '每次出掌疗伤时，向周围迸发气血上限 15% 的内劲。基础威力降低 15%。', { power: -15 }],
          ['洗心', { health: 12, heal: 2 }]),
        path('绵掌', '飘雪 穿云 拂柳 分花 落英 飞絮 回风', '迅距锐力猎力破',
          ['petals', '飘雪穿云掌', '掌风再多穿行三名敌人。'],
          ['mirror', '截手九式', '飞花命中时附加 65% 掌影伤害。每次出掌疗伤量减半。'],
          ['溪桥', { speed: 12, crit: 6 }]),
        path('佛光', '灯草 续焰 祈福 烛心 济世 回春 绛雪', '灯气势风气甲势',
          ['shelter', '慈航普度', '接住河灯时额外获得 40 点真气。'],
          ['beacon', '莲台渡厄', '绝技再给关灯补充 90 点灯油，并定身全场 3 秒。绝技伤害降低 35%。', { force: -35 }],
          ['平渡', { spirit: 16, ward: 20 }]),
      ]),
    cast('beggar', '丐帮', '陆九', '#b9e98d', [375, 9, 25, .69, 22, 80],
      '打狗棒', '斜切敌阵，左右交替扫击三人并减速。每受四次普攻闪避一次。',
      ['天下无狗', '随身旋扫三圈，末圈击退敌人，疾攻六秒。'], [
        path('逍遥游', '踏浪 逐风 轻身 掠影 扶摇 醉步 无影', '行风甲血息冲风',
          ['elude', '逍遥游', '每第三次受到普攻时闪避。'],
          ['counter', '神龙摆尾', '闪避时回身扫击周围敌人，造成 3 倍威力。防御降低 3 点。', { guard: -3 }],
          ['醉意', { guard: 2, heal: 2 }]),
        path('降龙', '潜龙 见龙 飞龙 或跃 亢龙 双龙 战野', '力迅锐破力猎距',
          ['sweep', '震惊百里', '掌风额外波及四人，范围扩大 12 格。'],
          ['dragon', '龙战于野', '每第四击朝目标打出贯穿全场的龙劲，造成 4 倍威力，攻速降低 15%。', { speed: -15 }],
          ['临江', { power: 11, dash: 28 }]),
        path('打狗', '斜打 拨狗 横打 夺杖 惊蛇 压背 棒头', '距气迅势猎饮血',
          ['snare', '缠字诀', '攻击已减速的敌人时增伤 65%。'],
          ['whirl', '棒转乾坤', '踏风后旋身重击身边所有敌人，造成 3 倍威力并减速，冷却延长 15%。', { haste: -15 }],
          ['云梯', { stride: 16, speed: 10 }]),
      ]),
    cast('spear', '明教', '燕红缨', '#ff9165', [348, 8, 30, .94, 29, 76],
      '圣火令', '瞄准最密的一列穿刺。每第四击燃起战意，射程和伤害翻倍。',
      ['圣火燎原', '向前劈出三道火浪，命中者灼烧五秒。火浪重叠处只受一次直击。'], [
        path('圣火', '火种 圣火 余烬 流火 赤地 焦土 燎原', '力势气迅力破猎',
          ['ember', '地狱火', '每次战意爆发都灼烧穿刺命中的敌人 2 秒。'],
          ['inferno', '天火燎原', '灼烧伤害翻三倍，常规攻击伤害降低 20%。'],
          ['燃心', { force: 25, power: 9 }]),
        path('怒火', '点钢 斩将 透阵 逆鳞 夺旗 长虹 飞将', '锐猎距迅力锐破',
          ['fury', '怒火连斩', '每第三击便能爆发一次战意。'],
          ['execution', '火焰刀', '战意一击伤害变为 3.5 倍，圣火令的宽度减半。'],
          ['远征', { hunt: 16, reach: 4 }]),
        path('乾坤', '挪移 借力 奔雷 策马 横江 追命 断水', '行冲风甲血饮冲',
          ['cavalry', '乾坤大挪移', '踏风后下一击必定爆发战意。'],
          ['rush', '烽火连城', '踏风伤害翻倍。踏风命中至少三人，返还一半冷却。气血上限降低 15%。', { health: -15 }],
          ['回缰', { haste: 10, leech: 3 }]),
      ]),
  ];

  // 直线、扇面和落点技共用射程。扇面记录半角，落点技记录能拖到的最远距离。
  const skill = (id,name,cooldown,tip,shape,reach,radius=0,arc=0) =>
    ({ id,name,cooldown,tip,shape,reach,radius,arc,aimable:['line','fan','spot','rays'].includes(shape) });
  const finisher = (id,shape,reach,radius,arc) => skill(id,'',0,'',shape,reach,radius,arc);
  const techniques = {
    wudang: [
      skill('blade','剑气',5,'飞剑贯穿一线，令沿途敌人减速 2 秒。','line',85,6),
      skill('prison','剑牢',10,'冰剑封锁落点，定身 2.4 秒，首领时长减半。','spot',76,23),
      skill('yin','两仪',13,'震开身旁小兵，获得 12% 气血护盾，踏风立即就绪。','self',30),
      finisher('array','spot',86,35),
    ],
    shaolin: [
      skill('staff','伏虎',5,'向前抡杖，击碎扇面内的护甲 4 秒。','fan',38,0,1.08),
      skill('taunt','护阵',12,'获得 18% 气血护盾，吸引附近小兵攻击自己 4 秒。','self',46),
      skill('roar','狮吼',9,'以音浪震晕身边小兵 1.6 秒，首领只受伤害。','self',36),
      finisher('palm','spot',60,41),
    ],
    tang: [
      skill('pierce','透骨',5,'毒针直穿敌阵，给沿途敌人施毒，命中带毒者伤害翻倍。','line',86,5),
      skill('mist','毒雾',11,'在目标处留下毒雾，持续 3 秒，每秒施毒并减速。','spot',73,24),
      skill('wheel','飞轮',8,'飞轮穿敌而过，半秒后沿原路折返，两次命中均可施毒。','line',72,9),
      finisher('needles','fan',100,0,.76),
    ],
    emei: [
      skill('flurry','拂花',5,'向前挥出一扇花瓣，减速敌人 3 秒。','fan',58,0,.8),
      skill('heal','莲心',12,'为气血比例最低的队友恢复 15% 气血，并加 10% 护盾。可对自己施放。','ally',0),
      skill('spring','甘露',13,'莲池持续 3 秒，每秒伤敌并为池中侠客恢复 4% 气血。','spot',65,26),
      finisher('lotus','team',32),
    ],
    beggar: [
      skill('dragon','龙掌',6,'打出贯穿龙劲，推开一线敌军。','line',69,10),
      skill('hook','擒龙',9,'把扇面内的小兵拉到身前，并让命中的敌人减速 3 秒。','fan',53,0,1.12),
      skill('drunk','醉步',12,'闪身反扫周围敌人，无敌 1.5 秒，疾攻 3 秒。','self',30),
      finisher('whirl','self',42),
    ],
    spear: [
      skill('flame','炎刃',5,'扇形焰斩，命中者灼烧 3 秒。','fan',45,0,.89),
      skill('wall','火墙',11,'沿瞄准方向铺下火墙，持续 4 秒，每秒灼伤并点燃敌人。','line',76,10),
      skill('fuse','引爆',9,'引爆附近敌人身上的余火，剩余灼烧越久伤害越高。下一击必定爆发战意。','self',56),
      finisher('inferno','rays',108,12,.42),
    ],
  };

  // 多段招式以单次命中的威力为基准，追加的中毒与灼烧独立结算。
  const skillPower = {
    blade:2.7, prison:1.6, yin:1.5, array:1.28, staff:1.35, roar:.88, palm:3.2,
    pierce:1.1, mist:.35, wheel:.95, needles:1.08, flurry:1.25, spring:.52, lotus:2.6,
    dragon:1.6, hook:.85, drunk:1.2, whirl:1.16, flame:1.1, wall:.6, fuse:.48, inferno:2.25,
  };
  // 极坐标描述各门星图。每脉两条外弧、一条内径，流派之间以小径相通。
  function chart(hero, index) {
    hero.skills = techniques[hero.id];
    for (const item of hero.skills) {
      if (skillPower[item.id]) item.power=skillPower[item.id];
      if (item.id==='yin') item.shield=12;
      if (item.id==='taunt') item.shield=18;
      if (item.id==='heal') Object.assign(item,{heal:15,shield:10});
      if (item.id==='spring') item.heal=4;
      if (item.id==='lotus') Object.assign(item,{heal:30,oil:45});
    }
    [hero.skills[3].name, hero.skills[3].tip] = hero.secret;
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
  function route(hero, learned, goal, value) {
    const queue = [0, ...learned];
    const seen = new Map(queue.map(n => [n, []]));
    for (const id of queue) {
      if (id === goal) return seen.get(id);
      for (const n of hero.nodes[id].links) {
        const old=seen.get(n), path=seen.get(id);
        if (old) {
          // 只在同样长的两条路之间按流派选散点，不额外消耗悟性。
          if (value && old.length===path.length+1) {
            const score=ids=>ids.reduce((sum,k)=>sum+value(hero.nodes[k]),0);
            const next=[...path,n];
            if (score(next)>score(old)) seen.set(n,next);
          }
          continue;
        }
        seen.set(n, [...path, n]);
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
  const plans = ['横扫千军', '斩将夺旗', '固若金汤', '手动'];
  const manual = plans.length - 1;
  // 按招式而非星位编号排优先级。先走向关键心法，点数不够时也沿同一条路径前进。
  const paths = {
    wudang: ['comet winter ice', 'united swordMark ice', 'ice winter ladder'],
    shaolin: ['quake roar bastion', 'bastion roar rebound', 'rebound ferry vow bastion'],
    tang: ['fork plague virulent', 'detonate virulent fork', 'veil 迷踪 trap'],
    emei: ['petals mirror bloom', 'mirror lotus bloom', 'lotus beacon shelter'],
    beggar: ['sweep dragon snare', 'snare dragon sweep', 'elude 醉意 counter whirl'],
    spear: ['ember fury inferno', 'fury execution cavalry', '策马 cavalry 追命 横江'],
  };
  const defaultPlan = hero => ['shaolin','emei'].includes(hero.id) ? 2 : 0;
  function priorities(hero, plan) {
    if (plan === manual) return [];
    return paths[hero.id][plan].split(' ').map(key => hero.nodes.find(n => n.id!==0 && (n.skill===key || n.name===key)));
  }
  const limit = 18;
  function buildRoute(hero, plan, learned) {
    const picked = learned.slice();
    const core = priorities(hero,plan);
    // 收尾时按方向补足散点。手动保留的节点不会因为升级而被挪走。
    const weights = [
      { speed:1.4, reach:2, power:1, spirit:.5, force:.35 },
      { hunt:1, crit:2.3, pierce:1, power:1, speed:.7 },
      { health:1, guard:6, heal:8, ward:.85, leech:4, haste:.5 },
    ][plan];
    const value = n => Object.entries(n.mods).reduce((score,[key,amount]) => score+amount*(weights[key]||0),0);
    const extra = hero.nodes.slice(1).filter(n => !n.skill).sort((a,b) => value(b)-value(a));
    for (const goal of [...core,...extra]) {
      if (picked.includes(goal.id)) continue;
      const steps = route(hero,picked,goal.id,value);
      picked.push(...steps.slice(0,limit-picked.length));
      if (picked.length === limit) break;
    }
    return picked;
  }
  // 逐级重算时等长路线可能因起点顺序改变而分叉。预览、招募和升级共用整条路线。
  const routes = heroes.map(hero=>plans.slice(0,manual).map((_,mode)=>buildRoute(hero,mode,[])));
  function refreshChart() {
    for (const hero of heroes) {
      Object.assign(hero.nodes[0],{name:hero.move,desc:hero.art});
      for (const node of hero.nodes) if (node.type==='minor') node.desc=describe(node.mods);
      routes[hero.index]=plans.slice(0,manual).map((_,mode)=>buildRoute(hero,mode,[]));
    }
  }
  function recommend(hero, budget, plan = defaultPlan(hero), learned = []) {
    if (plan === manual || learned.length >= budget) return learned.slice();
    const route = routes[hero.index][plan];
    const path = learned.every((id,i)=>id===route[i]) ? route : buildRoute(hero,plan,learned);
    return path.slice(0,budget);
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
    p.max = Math.round((hp + (level - 1) * balance.levelHp) * (1 + p.health / 100));
    p.def = guard + p.guard + Math.floor(level / 4);
    p.atk = Math.max(1,Math.round(damage * (1 + (level - 1) * balance.levelPower) * (1 + p.power / 100)));
    p.period = interval / (1 + p.speed / 100) * (p.united ? 1.25 : 1);
    p.range = distance + p.reach;
    p.walk = stride * (1 + p.stride / 100);
    p.cool = balance.dashTime * (1 - p.haste / 100) * (p.ladder ? .7 : 1) * (p.ferry ? .8 : 1);
    return p;
  }
  globalThis.ChangMing = { heroes, route, connected, attributes, recommend, priorities, plans, manual, defaultPlan, limit,
    balance, bonuses, stats, refreshChart };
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
  const { balance } = CM;
  const duos = [
    { id:'fire', name:'毒火燎原', pair:['tang','spear'], color:'#ff9636', cooldown:1.35, power:1,
      tip:'圣火令碰毒或带毒者倒下时引燃毒火，优先沿带毒目标连跳。',
      focus:'毒火首个活目标多受 120% 威力伤害，最多跳两次。' },
    { id:'bell', name:'金钟护灯', pair:['shaolin','emei'], color:'#ffce48', cooldown:0.8, power:1,
      tip:'峨眉疗伤也治疗少林，溢出化为金钟。破盾、震地或蓄满后遇敌反震。',
      focus:'反震击碎敌人护甲，持续 3 秒。' },
    { id:'frost', name:'霜龙破阵', pair:['wudang','beggar'], color:'#73e8ff', cooldown:1.25, power:1,
      tip:'武当第三剑结霜，或丐帮扫中定身敌人，龙劲贯穿并向两侧碎冰。首领免疫合招定身。',
      focus:'碎冰聚成一剑，追击离城最近的存活敌人。' },
  ];
  // 书页显示升重后的总效果，数值与战斗共用，避免把累计增益误读成本次增量。
  const spread = r=>books[0].value*r/(r+3), pursuit = r=>books[1].value*Math.sqrt(r);
  const hunt = r=>Math.round(books[2].value*Math.sqrt(r)), linkGain = r=>.22*Math.sqrt(r);
  const lightning = r=>books[3].value*Math.sqrt(r), dashCut = r=>.45*r/(r+2);
  const ward = r=>books[4].value*r/(r+2.5), oil = r=>Math.ceil(books[5].value*Math.sqrt(r)), recovery = r=>.04*Math.sqrt(r);
  const pct = n=>Math.round(n*1000)/10+'%';
  const books = [
    { name:'引火诀', value:24, kind:'扩散', tip:r=>`普攻余劲、传火距离、金钟和碎冰半径增加 ${Math.round(spread(r)*10)/10} 格。` },
    { name:'回风剑谱', value:1.15, kind:'追击', tip:r=>`每第三击发出两道 ${pct(pursuit(r))} 威力的追剑，优先追击近城敌人。` },
    { name:'凝焰诀', value:12, kind:'破敌', tip:(r,duo)=>`对精英和首领增伤 ${hunt(r)}%，合招增强 ${pct(linkGain(r))}。${duo?.focus||'依主合招改变招式。'}` },
    { name:'惊雷步', value:1.75, kind:'踏风', tip:r=>`踏风落地引雷，造成 ${pct(lightning(r))} 范围伤害。踏风冷却缩短 ${pct(dashCut(r))}。` },
    { name:'余烬护体', value:0.35, kind:'护身', tip:r=>`合招或绝技给气血比例最低的存活侠客加 ${pct(ward(r))} 气血上限的护盾，最多积存 35%。` },
    { name:'长明灯心', value:14, kind:'续航', tip:r=>`每十连斩，全队存活侠客恢复 ${pct(recovery(r))} 气血，关灯添油 ${oil(r)} 点。` },
  ];
  // 偶数项都强化合招，至少留一奇一偶，换选前后都有搭配。
  const bookChoices = () => {
    const ids = [0,2,4].map(i => i + (Math.random() < .5 ? 0 : 1));
    if (ids.every(i => i%2) || ids.every(i => !(i%2))) ids[Math.floor(Math.random()*3)] ^= 1;
    return ids;
  };
  const hasPair = (team,duo) => duo.pair.every(id => team.some(h => CM.heroes[h.index].id === id));
  const stand = i => ({ x: [24, 16, 16, 10][i], y: [0, -18, 18, 0][i] });
  // 招架和聚气按战斗帧计时，暂停、倍速和读档时保持原来的判定窗口。
  const PARRY = { window:15, cooldown:72, gain:20, duration:90, recovery:4 };
  const guardState = () => ({ parryEnd:-1, parryReady:0, parryHit:false, focusEnd:0,
    parries:0, parryBlock:0, parryQi:0 });
  const member = (index, slot) => ({ index, ...stand(slot), hp: CM.heroes[index].base[0], qi: balance.initialQi,
    hit: -10, walk: 0, left: false, ready: 0, invuln: 0, revive: 0, dashAt: 0, swings: 0, hits: 0,
    action: '', strikeAt: 0, span: 0,
    fast: 0, charged: false, pose: -1, plan: CM.defaultPlan(CM.heroes[index]), learned: [],
    bell: 0, bellUntil: 0, shield: 0, cooldowns: [0,0,0], taunt: 0, auto: false, damage: 0,
    kills: 0, healing: 0, taken: 0, blocked: 0, interrupts: 0, ...guardState() });
  const lineDist = (a, b, p) => {
    const x = b.x - a.x, y = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x*x + y*y || 1)));
    return Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y);
  };
  const troop = (name,hp,attack,speed,reach,period,armor=0,aggro=44) => ({name,hp,attack,speed,reach,period,armor,aggro});
  const foes = [troop('弯刀兵', 35, 17, 8, 9, 1.65, 0, 38), troop('快刀骑', 43, 22, 15, 10, 1.55),
    troop('铁面卫', 124, 32, 7, 11, 2, 30, 42), troop('火弩手', 54, 23, 8, 36, 2.6, 0, 58), troop('战鼓使', 95, 25, 9, 12, 1.8, 15),
    troop('断旗校尉', 420, 40, 9, 14, 2), troop('逐风使', 480, 36, 15, 15, 1.55),
    troop('玄甲将', 635, 49, 8, 14, 2.2, 30), troop('烽镝侯', 570, 43, 9, 36, 2.1),
    troop('双影客', 670, 43, 12, 14, 1.5), troop('朔夜王', 850, 55, 11, 16, 1.7, 18)];
  // 难度只改变来敌，不改侠客的面板、银两或首领时刻，方便比较同一套阵容。
  const difficultyAnchors = [
    {health:.8, damage:.7, pace:.82, speed:.9, bossHealth:1.3, rest:4.8},
    {health:1, damage:1, pace:1, speed:1, bossHealth:1.6, rest:3.8},
    {health:1.18, damage:1.15, pace:1.23, speed:1.13, bossHealth:1.8, rest:3.05},
    {health:1.38, damage:1.3, pace:1.55, speed:1.27, bossHealth:2, rest:2.25},
  ];
  // 按四个基准关卡插值。高难度提高进攻节奏，气血和单次伤害沿用上一版。
  function difficultyCurve(anchors) {
    const bounds = [1,7,13,20];
    return Array.from({length:20},(_,i)=>{
      const level=i+1;
      const upper=bounds.findIndex((bound,j)=>j>0 && level<=bound);
      const ratio=(level-bounds[upper-1])/(bounds[upper]-bounds[upper-1]);
      const stats={};
      for (const key of Object.keys(difficultyAnchors[0])) {
        const from=anchors[upper-1][key], to=anchors[upper][key];
        stats[key]=Number((from+(to-from)*ratio).toFixed(2));
      }
      return {id:'level'+level,level,name:'难度 '+level,...stats};
    });
  }
  const difficulties = difficultyCurve(difficultyAnchors);
  const difficultyOf = id => difficulties.find(d => d.id===id) || difficulties[0];
  // 招式名、预警时间和威力同时提供给首领轮换、手册和战场提示。
  const moveInfo=(id,name,windup,power,hint)=>({id,name,windup:Number((windup+.55).toFixed(2)),power,hint});
  const chiefMoves = [
    [
      moveInfo('banner','竖旗号令',2.1,1.35,'点名震地，军旗鼓舞周围小兵'),
      moveInfo('sabre','断军横扫',1.45,1.4,'正面大扇区，绕到身后'),
      moveInfo('formation','铁骑列阵',1.85,1.5,'三路并进，躲进两线之间'),
    ],[
      moveInfo('rush','逐风三冲',1.95,1.06,'每段重新瞄准，打断可停下连冲'),
      moveInfo('backhand','回马刀',1.25,1.36,'转身横斩，避开刀锋一侧'),
      moveInfo('leap','踏云追月',1.65,1.45,'跃向后排，离开落点'),
    ],[
      moveInfo('fissure','裂地锤',2,1.55,'沿地面裂开，在尽头炸开'),
      moveInfo('quake','玄甲震地',1.75,1.85,'近身重击，背袭可破甲'),
      moveInfo('ring','铁壁回震',1.9,1.68,'外圈震荡，贴身可避开'),
    ],[
      moveInfo('rain','烽镝箭雨',2,1.2,'双圈留火，落地后离开火区'),
      moveInfo('arrows','雁翎五射',1.55,1.25,'五箭散射，远处间隙更宽'),
      moveInfo('hunt','追命三矢',1.65,.86,'逐箭点名后排，打断可停射'),
    ],[
      moveInfo('cross','双影夹击',1.9,1.35,'双线交叉，落招召出幻影'),
      moveInfo('exchange','移形换影',1.5,1.25,'与幻影换位，斩过沿途'),
      moveInfo('marks','镜花乱舞',1.6,1.2,'分别锁定每位侠客的脚下'),
    ],[
      moveInfo('breach','朔夜 · 破阵',1.9,1.42,'冲阵越过目标，侧移避开'),
      moveInfo('blaze','朔夜 · 星火',1.8,1.28,'火雨封住退路，离开火区'),
      moveInfo('siege','朔夜 · 围城',2.1,1.4,'双线夹击并召唤幻影'),
    ],
  ];
  const chiefChains = [
    {opener:'banner', follow:'formation', counter:'sabre', near:31},
    {opener:'leap', follow:'backhand', counter:'rush', far:30},
    {opener:'fissure', follow:'ring', counter:'quake', near:23},
    {opener:'rain', follow:'arrows', counter:'hunt', far:36},
    {opener:'cross', follow:'exchange', counter:'marks', spread:26},
    {opener:'breach', follow:'blaze', counter:'siege', near:29},
  ];
  const chiefTiers = [
    {level:20, label:'开场三连', follow:true, adaptive:true, tripleAt:1},
    {level:16, label:'二阶段三连', follow:true, adaptive:true, tripleAt:2},
    {level:11, label:'临场变招', follow:true, adaptive:true, tripleAt:Infinity},
    {level:6, label:'追加二连', follow:true, adaptive:false, tripleAt:Infinity},
    {level:1, label:'基础招式', follow:false, adaptive:false, tripleAt:Infinity},
  ];
  const chiefTactics = level=>chiefTiers.find(tier=>level>=tier.level);
  const chainMoveName = move=>move.id==='rush'?'逐风截路':move.id==='hunt'?'隔火追矢':move.name;
  function chiefChainLabel(chain) {
    if (!chain) return '';
    const label=chain.switched?'变招':chain.step===3?'终段':'连招';
    return label+' '+chain.step+'/'+chain.total;
  }
  const phaseOf = e => e.hp>e.max*balance.phase2/100 ? 1 : e.hp>e.max*balance.phase3/100 ? 2 : 3;
  const hazardContains = (area,p) => area.from
    ? lineDist(area.from,area.to,p)<=area.radius
    : dist(area.to,p)<=area.radius;
  const STEP = 1 / 30;
  const ROUND_TICKS = 12*60*30;
  const CONTACT = .34;
  const need = level => 3 + Math.floor(level * .8);
  const closest = (a, b) => a.x - b.x || Math.abs(a.y) - Math.abs(b.y) || a.id - b.id;
  const live = e => e.hp > 0;
  const aim = (a,b) => a.x===b.x && a.y===b.y ? (a.left ? Math.PI : 0) : Math.atan2(b.y-a.y,b.x-a.x);
  const along = (a,angle,r) => ({ x:a.x+Math.cos(angle)*r, y:a.y+Math.sin(angle)*r });
  const sector = (from,angle,radius,arc) => ({ to:pos(from), angle, radius, arc });
  const inSector = (area,e) => {
    const dx=e.x-area.to.x, dy=e.y-area.to.y, r=Math.hypot(dx,dy);
    return r<=area.radius && dx*Math.cos(area.angle)+dy*Math.sin(area.angle)>=r*Math.cos(area.arc);
  };
  const contains = (area,unit) => area.arc ? inSector(area,unit) :
    hazardContains(area,unit) && (!area.inner || dist(area.to,unit)>=area.inner);
  function displace(e,from,length) {
    if (e.cast || e.prop==='flag' || e.boss) return;
    Object.assign(e,along(e,aim(from,e),length));
    push(e,0);
  }
  function burn(e,seconds,t) {
    if (!e.burn) e.burnAt = t+1;
    e.burn = Math.max(e.burn || 0,seconds);
  }
  const shotTypes = ['sword','dart','petal'];
  const zoneTypes = ['array','mist','needles','whirl','wall','spring','wheel'];
  const spacing = { wudang:.73, shaolin:.34, tang:.78, emei:.82, beggar:.43, spear:.58 };
  function wheelPoint(z,tick) {
    const {from,to}=z.area;
    const portion=1-Math.abs(1-clamp((tick-z.start)/z.gap,0,2));
    return { x:from.x+(to.x-from.x)*portion, y:from.y+(to.y-from.y)*portion };
  }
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
    constructor(index, emit = () => {}, saved, opening = CM.defaultPlan(CM.heroes[index]), difficulty = 'level1') {
      this.emit = emit;
      this.difficulty = difficultyOf(saved ? saved.difficulty : difficulty);
      this.s = saved || {
        active: 0, team: [member(index, 0)], tick: 0, kills: 0, bosses: 0, serial: 0, level: 1, xp: 0, oil: balance.oil,
        spawnAt: 1, troopsResumeAt: 0, escort: false, bossAt: balance.bossPeriod, chiefIndex: 0, bossY: entryY(), lampAt: 8, lamps: [],
        enemies: [], debuts: 0, gold: balance.gold, combo: 0, comboAt: -9, comboBest: 0,
        link: -1, linkAt: 0, triggers: duos.map(() => 0), fire: null,
        books: books.map(() => 0), cargo: [], voyages: [], docked: 0, fires: [],
        links: duos.map(() => ({ damage:0, kills:0, absorbed:0 })),
      };
      // 4.3 存档没有在途暗器和驻场招式，旧版全场灼烧只续到原定结束。
      const s = this.s;
      s.difficulty = this.difficulty.id;
      s.troopsResumeAt ??= 0;
      s.shots ??= [];
      s.zones ??= [];
      for (const e of s.enemies) if (e.boss) e.turn ??= e.intent ? 1 : 0;
      for (const h of s.team) {
        if (h.parryEnd===undefined) Object.assign(h,guardState());
        h.cooldowns ??= [0,0,0];
        h.taunt ??= 0;
        if (h.burn) {
          for (const e of s.enemies) e.burn = h.burn;
          h.burn = 0;
        }
      }
      this.actor = null;
      if (!saved) {
        this.h.plan=opening;
        this.h.learned=CM.recommend(CM.heroes[index],this.points,opening);
      }
      this.stats = this.s.team.map(h => this.attributes(h));
      if (!saved) {
        this.h.hp = this.p.max;
        this.advance(0);
      }
    }
    get h() { return this.actor || this.s.team[this.s.active]; }
    get hero() { return CM.heroes[this.h.index]; }
    get p() { return this.stats[this.s.team.indexOf(this.h)]; }
    get fee() { return balance['hire'+(this.s.team.length+1)]; }
    attributes(h) {
      const p = CM.attributes(CM.heroes[h.index], h.learned, this.s.level);
      p.hunt += hunt(this.s.books[2]);
      p.cool *= 1 - dashCut(this.s.books[3]);
      return p;
    }
    recruit(index) {
      const s = this.s;
      if (!CM.heroes[index] || !s.oil || !this.fee || s.gold < this.fee || s.team.some(h => h.index === index)) return false;
      s.gold -= this.fee;
      const h = member(index, s.team.length);
      h.learned = CM.recommend(CM.heroes[index],this.points,h.plan);
      const p = this.attributes(h);
      h.hp = p.max;
      h.invuln = this.time + 2;
      s.team.push(h);
      this.stats.push(p);
      if (s.link < 0) {
        const slot = duos.findIndex(d => hasPair(s.team,d));
        if (slot >= 0) this.selectLink(slot);
      }
      return true;
    }
    get time() { return this.s.tick * STEP; }
    get cleared() { return this.s.oil>0 && this.s.tick>=ROUND_TICKS; }
    get ended() { return this.cleared || this.s.oil<=0; }
    get remaining() { return Math.max(0,ROUND_TICKS-this.s.tick)*STEP; }
    get points() { return Math.min(CM.limit, this.s.level + 1); }
    get chief() { return 5 + this.s.chiefIndex % 6; }
    get duo() { return duos[this.s.link]; }
    bySchool(id) { return this.s.team.find(h => CM.heroes[h.index].id === id); }
    get together() { return this.duo && this.duo.pair.every(id => live(this.bySchool(id))); }
    selectLink(index) {
      const s = this.s;
      if (!duos[index] || !hasPair(s.team,duos[index]) || s.link === index) return false;
      s.link = index;
      s.fire = null;
      for (const h of s.team) h.bell = 0;
      return true;
    }
    reroll() {
      const cargo = this.s.cargo[0];
      if (!cargo || cargo.rerolled) return false;
      cargo.options = cargo.options.map(id => id ^ 1);
      cargo.rerolled = true;
      return true;
    }
    study(id) {
      const s = this.s;
      if (!s.oil || !s.cargo[0]?.options.includes(id)) return false;
      s.cargo.shift();
      s.books[id]++;
      this.stats = s.team.map(h => this.attributes(h));
      return true;
    }
    // 只在追击、毒爆等嵌套结算期间切换施招者，结束后把经验以外的收益归还各自的攻击。
    as(h, action) {
      const previous = this.actor;
      this.actor = h;
      try { action(); } finally { this.actor = previous; }
    }
    grantShield() {
      const s = this.s, rank = s.books[4];
      if (!rank) return;
      let slot = -1, lowest = Infinity;
      s.team.forEach((h,i) => {
        const ratio = h.hp / this.stats[i].max;
        if (live(h) && ratio < lowest) { lowest = ratio; slot = i; }
      });
      if (slot < 0) return;
      const ally = s.team[slot], max = this.stats[slot].max;
      ally.shield = Math.min(max*.35,ally.shield + max*ward(rank));
      this.emit('ring',pos(ally),'#78e4f6',11);
    }
    beginLink(id, point) {
      const s = this.s;
      if (this.duo?.id !== id || !this.together || this.time < s.linkAt) return false;
      s.linkAt = this.time + this.duo.cooldown;
      s.triggers[s.link]++;
      this.grantShield();
      this.emit('duo',s.link,pos(point),s.triggers[s.link],this.duo.pair.map(key=>pos(this.bySchool(key))));
      return true;
    }
    get radiusBonus() { return spread(this.s.books[0]); }
    get linkPower() { return (this.duo?.power ?? 1) * (1 + linkGain(this.s.books[2])); }
    ignite(e) {
      const s = this.s;
      if (s.fire || !this.beginLink('fire',e)) return;
      // 用敌人编号和逻辑帧记录传火，切换侠客或暂停续守不会跳过途中一段。
      s.fire = { origin:pos(e), target:e.id, at:s.tick+1, seen:[], jumps:s.books[2] ? 2 : 3,
        focused:s.books[2]>0, kills:live(e)?0:1 };
    }
    spreadFire() {
      const s = this.s, fire = s.fire;
      if (!fire || s.tick < fire.at) return;
      const from = fire.origin, first = !fire.seen.length;
      const poisoned = e => e.poison && e.poisonEnd>this.time ? e.poison : 0;
      const next = s.enemies.filter(e => live(e) && !fire.seen.includes(e.id) && dist(e,from) <= 34+this.radiusBonus)
        .sort((a,b) => poisoned(b)-poisoned(a) || dist(a,from)-dist(b,from));
      const target = first ? next.find(e => e.id === fire.target) : next[0];
      if (!first && !target) {
        // 传跳间隙若被队友清场，在上一处火点收尾，不给已经倒下的目标重复结算。
        this.emit('flare',from,from,12,fire.seen.length,true);
        this.finishFire();
        return;
      }
      const center = target ? pos(target) : from;
      const kills = s.kills;
      const canJump = fire.jumps>0 && next.some(e=>e!==target && dist(e,center)<=34+this.radiusBonus);
      const radius = canJump ? 6 : 15+this.radiusBonus*.65;
      const ming = this.bySchool('spear');
      this.emit('flare',first ? pos(ming) : from,center,radius,fire.seen.length,!canJump);
      if (first && !target) fire.seen.push(fire.target);
      // 先逐人传火，收尾才炸开。前一跳离爆点较远的敌人也能被末击波及。
      this.as(ming,()=>{
        if (target) {
          fire.seen.push(target.id);
          // 起火点可能是一次补刀。首击强化只在真正命中活目标时消耗。
          const bonus = fire.focused ? 1.2 : 0;
          fire.focused=false;
          this.damage(target,(1.7+poisoned(target)*.32+bonus+(canJump?0:.6))*this.linkPower,false,first?ming:from,0);
          if (live(target) && target.poison) target.poison--;
        }
        if (!canJump) for (const e of s.enemies) {
          if (!live(e) || fire.seen.includes(e.id) || dist(e,center)>radius) continue;
          this.damage(e,1.1*this.linkPower,false,center,0);
        }
      });
      fire.kills+=s.kills-kills;
      fire.origin=center;
      if (canJump) {
        fire.jumps--;
        fire.at = s.tick+3;
      } else this.finishFire();
    }
    finishFire() {
      const fire=this.s.fire;
      if (fire.kills>=2) this.emit('cleave',fire.origin,'#ff9134',fire.kills,'毒火');
      this.s.fire=null;
    }
    shareHeal(amount) {
      if (this.duo?.id !== 'bell' || !this.together) return;
      const monk = this.bySchool('shaolin');
      const max = this.stats[this.s.team.indexOf(monk)].max;
      const overflow = Math.max(0,monk.hp+amount-max), before=monk.bell;
      this.heal(amount,monk);
      monk.bell = Math.min(max*.32,monk.bell+overflow);
      if (overflow) monk.bellUntil = this.time+8;
      this.emit('line',pos(this.h),pos(monk),'#ffce48',5);
      if (monk.bell>before) this.emit('text',pos(monk),'金钟 +'+Math.ceil(monk.bell-before),'#fff490');
      else if (amount>overflow) this.emit('text',pos(monk),'+'+Math.ceil(amount-overflow),'#a0ffca');
    }
    toll(monk, charge) {
      if (!charge || !this.beginLink('bell',monk)) return;
      const radius = 34+this.radiusBonus, kills = this.s.kills;
      monk.bell = 0;
      this.emit('toll',pos(monk),radius);
      this.as(monk,()=>{
        const power = (1.5+charge/this.p.atk)*this.linkPower;
        for (const e of this.s.enemies) if (live(e) && dist(monk,e)<=radius) {
          if (this.s.books[2]) {
            e.broken=Math.max(e.broken,this.time+3);
            if (foes[e.kind].armor) this.emit('text',pos(e),'碎甲','#ffec8a');
          }
          if (!e.cast && e.prop!=='flag') push(e,e.boss ? 2 : 9);
          this.damage(e,power,true,monk,1);
        }
      });
      this.finishSweep(monk,'#ffce48',kills,'反震');
    }
    shatter(center) {
      if (!this.beginLink('frost',center)) return;
      const lead = this.bySchool('beggar'), kills = this.s.kills;
      const length = dist(center,lead);
      const dx = length ? (center.x-lead.x)/length : 1, dy = length ? (center.y-lead.y)/length : 0;
      // 踏风可能使两位搭档相隔很远，龙头仍要穿过落点。
      const reach = Math.max(118,length+18);
      const end = {x:lead.x+dx*reach,y:lead.y+dy*reach};
      const radius = 29+this.radiusBonus;
      this.emit('frost',pos(lead),pos(center),end,radius);
      this.as(lead,()=>{
        for (const e of this.s.enemies) {
          if (!live(e)) continue;
          const direct = lineDist(lead,end,e) <= 10;
          if (!direct && dist(e,center)>radius) continue;
          if (!e.boss) e.root = Math.max(e.root,this.time+1.15);
          this.damage(e,(direct ? 2.4 : 1.55)*this.linkPower,false,direct?lead:center,2);
        }
        if (this.s.books[2]) {
          const target=this.s.enemies.filter(live).sort(closest)[0];
          if (target) {
            this.emit('swords',pos(center),pos(target),'#7fe8fe',1);
            this.damage(target,1.55*this.linkPower,false,center,2);
          }
        }
      });
      this.finishSweep(center,'#73e8ff',kills,'霜龙');
    }
    finishSweep(point,color,before,source) {
      const count = this.s.kills-before;
      if (count>=2) this.emit('cleave',pos(point),color,count,source);
    }
    update(learned, slot = this.s.active, advance = false, plan = this.s.team[slot]?.plan) {
      const h = this.s.team[slot];
      if (!h || !CM.plans[plan] || learned.length > this.points || !CM.connected(CM.heroes[h.index], learned)) return false;
      const old = this.stats[slot];
      h.plan = plan;
      h.learned = CM.recommend(CM.heroes[h.index], this.points, plan, learned);
      if (advance && h.learned.length>learned.length) {
        const node=CM.heroes[h.index].nodes[h.learned[learned.length]];
        if (node.skill) this.emit('text',pos(h),'悟得 · '+node.name,'#ffed87');
      }
      const p = this.stats[slot] = this.attributes(h);
      if (live(h)) h.hp = advance ? Math.min(p.max, h.hp + p.max * .15) : h.hp * p.max / old.max;
      h.bell = Math.min(h.bell,p.max*.32);
      h.shield = Math.min(h.shield,p.max*.35);
      return true;
    }
    gain(n) {
      const h = this.h;
      h.qi = Math.min(100, h.qi + n * (1 + this.p.spirit / 100));
    }
    heal(n, recipient = this.h) {
      if (!live(recipient)) return;
      const max = this.stats[this.s.team.indexOf(recipient)].max;
      const amount = Math.min(Math.max(0,max-recipient.hp),n);
      recipient.hp += amount;
      this.h.healing += amount;
    }
    addOil(n) { this.s.oil = Math.min(balance.oil, this.s.oil + n); }
    spawn(kind, y = entryY()) {
      const def = foes[kind], t = this.time, boss = kind >= 5;
      // 三、四人同放绝技时给首领留出还手机会。入场时定下上限，中途招募和负伤不改血条。
      const partyScale=Math.max(1,this.s.team.length/2);
      const growth=boss ? (1.6+t/95)*this.difficulty.bossHealth*partyScale : 1+t/105;
      const hp=Math.max(1,Math.round(def.hp*growth*(1+(t/380)**2)*this.difficulty.health));
      const e = { id: ++this.s.serial, kind, boss, elite: kind === 2 || kind === 4,
        x: field.right, y,
        hp, max: hp, atk: Math.round(def.attack * (1 + t / 240)), left: true, walk: 0,
        ready: t + .5, cast: 0, castAt: t + .8, root: 0, stun: 0, slow: 0, broken: 0, hurt: 0,
        poison: 0, poisonBy: -1, poisonAt: 0, poisonEnd: 0, swing: -1, intent: null };
      this.s.enemies.push(e);
      if (boss) {
        e.turn=0;
        this.emit('message', def.name + '入关 · 踏风打断，金光亮起时招架');
        this.emit('sfx', 'boss');
      }
      return e;
    }
    advance(kind) {
      const s = this.s;
      const lead = this.spawn(kind);
      // 主力的到达间隔不变，间隔穿插一簇轻兵。轻兵计入连斩，不重复发放主力的经验。
      s.escort = !s.escort;
      if (!s.escort) return;
      const count = Math.min(6, 3 + Math.floor(this.time / 55), 85 - s.enemies.length);
      const depth = Math.ceil(count/2)*8;
      const center = clamp(lead.y, field.top + depth, field.bottom - depth);
      lead.y = center;
      for (let i = 0; i < count; i++) {
        const flank = (i%2 ? -1 : 1) * (1 + Math.floor(i/2)) * 8;
        const e = this.spawn(0,center+flank);
        e.light = true;
        e.hp = e.max = Math.max(1,Math.round(e.max * .38));
        e.atk = Math.ceil(e.atk * .52);
      }
    }
    stream() {
      const s = this.s, t = this.time;
      if (s.tick===Math.round((s.bossAt-8)/STEP) && s.bossAt<ROUND_TICKS*STEP) this.emit('warning');
      if (t >= s.bossAt) {
        s.troopsResumeAt=t+balance.troopPause;
        s.spawnAt=Math.max(s.spawnAt,s.troopsResumeAt);
        this.spawn(this.chief, s.bossY);
        s.chiefIndex++;
        s.bossAt += balance.bossPeriod;
        s.bossY = entryY();
      }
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
        if (s.enemies.length < 85) this.advance(kind);
        s.spawnAt = t + Math.max(.24, 1.52 / (1 + t / 64)) * (.88 + Math.random() * .24) / this.difficulty.pace;
      }
      if (t >= s.lampAt) {
        s.lamps.push({ x: 46 + Math.random() * 75, y: entryY(), end: t + 12 });
        s.lampAt = t + balance.lampPeriod;
        if (t < 10) this.emit('message', '点河灯踏风接灯 · 回血并添灯油');
      }
      s.lamps = s.lamps.filter(l => l.end > t);
    }
    collect(a, b) {
      const s = this.s;
      s.lamps = s.lamps.filter(l => {
        if (lineDist(a, b, l) > 11) return true;
        this.heal(.24 * this.p.max + this.p.ward);
        this.addOil(balance.lampOil + this.p.ward);
        this.gain(this.p.shelter ? 55 : 15);
        this.emit('ring', pos(l), '#ffce70', 18);
        this.emit('relight', pos(l), '#ffca48');
        this.emit('message', '接住河灯 · 气血与灯油恢复');
        this.emit('light');
        return false;
      });
    }
    parrying(h=this.h) { return live(h) && h.parryEnd>=this.s.tick; }
    canParry() {
      const h=this.h;
      return !this.ended && live(h) && this.s.tick>=h.parryReady && this.time>=h.invuln &&
        this.s.enemies.some(e=>e.boss && live(e));
    }
    incomingStrike(h=this.h) {
      if (!live(h)) return null;
      const tick=this.s.tick;
      const imminent=e=>e.boss && live(e) && e.intent && e.cast<=(tick+PARRY.window)*STEP &&
        e.intent.areas.some(area=>contains(area,h));
      return this.s.enemies.find(imminent) || this.s.enemies.find(e=>e.boss && live(e) && e.wind>tick &&
        e.wind<=tick+PARRY.window && e.windTarget===h.index && dist(e,h)<=foes[e.kind].reach+2);
    }
    parry() {
      if (!this.canParry()) return false;
      const h=this.h, tick=this.s.tick, attacker=this.incomingStrike();
      if (attacker) h.left=attacker.x<h.x;
      this.pose('guard',PARRY.window*STEP/(1-CONTACT));
      Object.assign(h,{ parryEnd:tick+PARRY.window, parryReady:tick+PARRY.cooldown, parryHit:false });
      return true;
    }
    parryGain(base) {
      const h=this.h, before=h.qi;
      this.gain(base);
      h.parryQi+=h.qi-before;
      return Math.floor(h.qi)-Math.floor(before);
    }
    hurt(e, amount, target, special = false) {
      const t = this.time;
      e.swing = t;
      if (special) this.emit('siege', pos(e), pos(target || origin), e.kind);
      else this.emit('line', pos(e), pos(target || origin), '#ff9766', 2);
      if (!target) {
        const loss = Math.min(this.s.oil, Math.max(1, Math.round(amount * 1.45 * balance.incoming * this.difficulty.damage)));
        this.s.oil = Math.max(0, this.s.oil - loss);
        this.emit('defense', pos(origin), pos(e), -1, 'gate');
        this.emit('text', pos(origin), '灯油 −' + loss, '#ff875d');
        this.emit('sfx', 'gate');
        return;
      }
      this.as(target,()=>this.hitHero(e,amount,special));
    }
    hitHero(e,amount,special,groundFire=false) {
      const h = this.h, p = this.p, t = this.time;
      if (t < h.invuln) return;
      const incoming = Math.max(1, Math.round((amount - p.def) * balance.incoming * this.difficulty.damage));
      // 同一架势能挡住紧挨的多击，只在首次挡住直接攻击时回气。地面余火仍会伤人。
      if (e.boss && !groundFire && this.parrying(h)) {
        h.parryBlock+=incoming;
        if (!h.parryHit) {
          h.parryHit=true;
          h.parries++;
          h.focusEnd=this.s.tick+PARRY.duration;
          const gained=this.parryGain(PARRY.gain);
          this.emit('parry',pos(h),pos(e),h.index,gained);
        }
        return;
      }
      if (!special && this.hero.id === 'beggar' && ++h.hits % (p.elude ? 3 : 4) === 0) {
        this.emit('defense', pos(h), pos(e), h.index, 'dodge');
        this.emit('text', pos(h), '闪避', this.hero.color);
        this.emit('sfx', 'dodge');
        if (p.counter) this.area(h, 35, 3, null, 'whirl');
        return;
      }
      const bell = h.bell, absorbed = Math.min(incoming,bell);
      h.bell -= absorbed;
      const shield = Math.min(incoming-absorbed,h.shield);
      h.shield -= shield;
      const loss = Math.min(h.hp,incoming-absorbed-shield);
      h.hp -= loss;
      h.taken += loss;
      h.blocked += absorbed + shield;
      this.s.links[1].absorbed += absorbed;
      h.hit = t;
      this.emit('defense', pos(h), pos(e), h.index, loss ? 'hurt' : 'guard');
      this.emit('text',pos(h),loss ? '−' + Math.ceil(loss) : '格挡',loss ? '#ff9a86' : '#ffec85');
      this.emit('sfx', 'hurt');
      if (bell && !h.bell) this.toll(h,bell);
      if (p.rebound) this.damage(e, p.def * 3 / p.atk, true);
      if (!live(h)) {
        h.strikeAt = 0;
        h.parryEnd=-1;
        h.focusEnd=0;
        // 和 time 用同一个整帧基准，避免浮点加法使到期帧仍判定为负伤。
        h.revive = (this.s.tick + Math.round(balance.revive/STEP)) * STEP;
        this.emit('message', this.hero.name + '负伤 · '+balance.revive+' 秒后归阵');
      }
    }
    damage(e, scale, pure = false, source = this.h, link = -1) {
      if (!live(e)) return;
      const p = this.p, s = this.s, t = this.time;
      const crit = Math.random() < p.crit / 100;
      const rear = !pure && e.kind===7 && e.boss && (source.x-e.x)*(e.left?-1:1)<-2;
      if(rear && e.broken<=t) {
        e.broken=t+1.6;
        this.emit('text',pos(e),'背袭破甲','#ffec8a');
      }
      const plate = e.kind===7 && e.boss ? 38 : 0;
      const armor = pure || e.broken > t ? 0 : Math.max(foes[e.kind].armor + plate - p.pierce, 0);
      const value = Math.max(1,Math.round(p.atk * scale * balance.outgoing * (1 - armor / 100) * (crit ? balance.critPower : 1) * (e.elite || e.boss ? 1 + p.hunt / 100 : 1)));
      const effective=Math.min(value,e.hp), contribution=s.links[link];
      this.h.damage += effective;
      if(contribution)contribution.damage += effective;
      const previousPhase=e.boss && phaseOf(e);
      e.hp = Math.max(0, e.hp - value);
      if (live(e) && e.boss && phaseOf(e)>previousPhase) {
        if (!e.cast) e.castAt=Math.min(e.castAt,t+.8);
        this.emit('text',pos(e),phaseOf(e)===3?'殊死一搏':'进入二阶段','#ffab66');
      }
      if (e.boss && (crit || scale>=3)) e.fracture = t+.28;
      e.hurt = t + .13;
      e.hitTick = s.tick;
      // 震地、连爆和踏风按本次着力点弹开。伤害仍归施招者。
      const length=dist(e,source);
      e.recoil = source.x <= e.x ? 1 : -1;
      this.emit('impact', pos(e), { value:effective, crit, down: !live(e), color: this.hero.color,
        id:e.id, kind:e.kind, boss:e.boss, elite:e.elite, light:e.light, face:e.left ? -1 : 1, dir:e.recoil,
        dx:length ? (e.x-source.x)/length : e.recoil, dy:length ? (e.y-source.y)/length : 0 });
      // 军旗和幻影承受伤害，击破后不产出连斩、真气、银两和渡船。
      if(e.prop)return;
      const poisoned = e.poison > 0 && e.poisonEnd > t;
      if (poisoned && (!live(e) || this.hero.id === 'spear')) this.ignite(e);
      if (live(e)) return;
      const owner = poisoned && s.team.find(h=>h.index===e.poisonBy);
      // 锁定死亡时的心法，避免本次升级刚点出的万蛊噬心倒过来引爆本次击杀。
      const explode = owner && this.stats[s.team.indexOf(owner)].plague;
      e.poison=0;
      s.kills++;
      this.h.kills++;
      if(contribution)contribution.kills++;
      s.gold += e.boss ? balance.chiefGold : e.elite ? balance.eliteGold : e.light ? balance.lightGold : balance.troopGold;
      if (t - (s.comboAt ?? -9) < 2.5) s.combo = (s.combo || 0) + 1; else s.combo = 1;
      s.comboAt = t;
      s.comboBest = Math.max(s.comboBest || 0, s.combo);
      if (s.combo % 10 === 0) {
        s.gold += balance.chainGold;
        this.emit('reward', pos(e), s.combo, balance.chainGold);
        this.emit('sfx', 'combo');
        if (s.books[5]) {
          const rank = s.books[5];
          this.addOil(oil(rank));
          s.team.forEach((ally,i)=>this.heal(this.stats[i].max*recovery(rank),ally));
          this.emit('ring',pos(this.h),'#95f3a7',24);
        }
      }
      this.emit('sfx', 'kill', e.boss);
      this.heal(p.leech);
      this.gain(e.boss ? balance.chiefQi : e.light ? balance.lightQi : balance.troopQi);
      s.xp += e.boss ? 8 : e.elite ? 3 : e.light ? 0 : 1;
      while (s.xp >= need(s.level)) {
        s.xp -= need(s.level++);
        s.team.forEach((h, slot) => this.update(h.learned, slot, true));
        this.emit('level', s.level);
      }
      if (e.boss) {
        s.bosses++;
        this.addOil(balance.chiefOil);
        const start=s.voyages.length?Math.max(t,s.voyages.at(-1).start+.9):t;
        s.voyages.push({ no:s.bosses, start, options:bookChoices(), rerolled:false });
        this.clearSummons(e);
        this.emit('sail',s.bosses);
      }
      // 先结算补刀，再沿施毒者传播。死亡目标已退出 live 集合，连锁不会重复加钱和经验。
      if (explode) this.as(owner,()=>{
        this.emit('venom',pos(e),26);
        for (const f of s.enemies) if (live(f) && dist(f,e)<=26) {
          this.poison(f,3);
          this.damage(f,2,true,e);
        }
      });
    }
    area(center, radius, scale, act, form) {
      if (form) this.emit('form',form,{ to:pos(center), radius });
      else this.emit('ring', pos(center), this.hero.color, radius);
      for (const e of this.s.enemies) if (live(e) && dist(center, e) <= radius) {
        act?.(e);
        this.damage(e, scale,false,center);
      }
    }
    poison(e, n) {
      if (!live(e)) return;
      if (e.poisonEnd <= this.time) e.poison = 0;
      if (!e.poison) e.poisonAt = this.time + .75;
      e.poisonBy = this.h.index;
      e.poison = Math.min(3, e.poison + n);
      e.poisonEnd = this.time + 4;
    }
    canDash() {
      return !this.ended && live(this.h) && !this.parrying() && this.time>=this.h.dashAt;
    }
    dashTarget(point,stick=null) {
      const s=this.s, h=this.h, range=balance.dashRange;
      const nearby=unit=>live(unit) && dist(h,unit)<=range+13;
      const dest=point || (stick ? along(h,stick.angle,range*stick.power) :
        s.enemies.find(e=>e.cast && nearby(e)) || s.lamps.find(l=>dist(l,h)<=range+11) ||
        s.enemies.find(nearby) || {x:h.x+(h.left?-range:range),y:h.y});
      const dx=dest.x-h.x, dy=dest.y-h.y, length=Math.hypot(dx,dy);
      if (!length) return pos(h);
      // 沿瞄准直线在场地边缘截断，落点和实际命中路径保持一致。
      const across=Math.abs(dx)<1e-8 ? Infinity : ((dx>0?field.right:3)-h.x)/dx;
      const vertical=Math.abs(dy)<1e-8 ? Infinity : ((dy>0?field.bottom:field.top)-h.y)/dy;
      const part=Math.max(0,Math.min(1,range/length,across,vertical));
      return {x:h.x+dx*part,y:h.y+dy*part};
    }
    dash(point,stick=null) {
      if (!this.canDash()) return false;
      const s = this.s, h = this.h, p = this.p, t = this.time;
      const before = pos(h), end = this.dashTarget(point,stick);
      if (dist(before,end)<.15) return false;
      h.left = end.x < h.x;
      this.pose('dash', .29);
      this.emit('dash', before, end, h.index);
      Object.assign(h, end, { dashAt: t + p.cool, invuln: Math.max(h.invuln, t + .65 + (p.veil ? 1.2 : 0) + (p.ferry ? .6 : 0)), charged: !!p.cavalry });
      this.emit('line', before, pos(h), this.hero.color, 12);
      this.emit('step');
      this.emit('sfx', 'dash');
      const beforeKills = s.kills;
      let count = 0;
      for (const e of s.enemies) {
        if (!live(e)) continue;
        if (p.trap) this.poison(e, 2);
        if (lineDist(before, h, e) > 13) continue;
        count++;
        if (e.cast) {
          e.cast = 0; e.intent = null; e.castAt = t + this.chiefRest(e); e.stun = t + balance.breakTime;
          for(const unit of s.enemies)if(unit.owner===e.id && unit.prop==='shade')unit.hp=0;
          h.interrupts++;
          const previousQi=Math.floor(h.qi);
          this.gain(balance.breakQi);
          this.emit('interrupt',pos(e),Math.floor(h.qi)-previousQi);
        }
        this.damage(e, 1.55 * (1 + p.dash / 100) * (p.rush ? 2 : 1) * (p.trap ? .5 : 1),false,before);
      }
      if (p.rush && count >= 3) h.dashAt -= p.cool / 2;
      if (p.ferry && count) this.heal(p.max * Math.min(.08, count * .02));
      if (p.ladder) {
        this.emit('ring', pos(h), this.hero.color, 24);
        for (const e of s.enemies) if (live(e) && dist(e, h) <= 24) {
          if (!e.cast && e.prop!=='flag') push(e, e.boss ? 3 : 10);
          e.slow = t + 2;
        }
      }
      if (p.whirl) this.area(h, 36, 3, e => e.slow = t + 3, 'whirl');
      if (s.books[3]) {
        this.emit('thunder',pos(h));
        this.area(h,26+this.radiusBonus,lightning(s.books[3]));
      }
      this.collect(before, h);
      this.finishSweep(h,this.hero.color,beforeKills);
      return true;
    }
    // 城下告急时先拦最前一人。平时只在射程内分配目标，避免为了追后排放走近敌。
    target(reach) {
      const h = this.h, id = this.hero.id, p = this.p;
      let first, best, score = -Infinity;
      for (const e of this.s.enemies) {
        if (!live(e)) continue;
        first ||= e;
        const distance = dist(h,e);
        if (distance > reach) continue;
        if (e.x < 28 || id === 'shaolin') return e;
        let priority = -e.x;
        if (id === 'wudang') priority += e.boss ? 120 : e.elite ? 62 : e.light ? -22 : 0;
        if (id === 'tang') priority = (p.detonate ? 1 : -1)*e.poison*30 - distance - (e.light ? 19 : 0);
        if (id === 'beggar') priority = (e.root>this.time ? 80 : e.slow>this.time && p.snare ? 35 : 0) - distance;
        if (id === 'emei') priority = -distance;
        if (priority > score) { score=priority; best=e; }
      }
      return best || first;
    }
    // 明教以穿过的敌人数选方向。只在出招时算一次，密集时限制候选方向数。
    firingAngle(target,length,width) {
      const h=this.h;
      let angle=aim(h,target), best=0, count=0;
      const nearby=this.s.enemies.filter(e=>live(e) && dist(h,e)<=length+width);
      for (const e of nearby) {
        if (e!==target && dist(e,h)>this.p.range+2) continue;
        if (++count>12) break;
        const a=aim(h,e), end=along(h,a,length);
        if (lineDist(h,end,target)>width) continue;
        let score=0;
        for (const f of nearby) if (lineDist(h,end,f)<=width) score+=f.boss ? 3 : f.light ? .5 : 1;
        if (score>best) { angle=a; best=score; }
      }
      return angle;
    }
    weakest(exclude) {
      let best, ratio=Infinity;
      this.s.team.forEach((ally,i)=>{
        const fraction=ally.hp/this.stats[i].max;
        if (ally!==exclude && live(ally) && fraction<ratio) { ratio=fraction; best=ally; }
      });
      return best;
    }
    protect(ally,ratio) {
      const max=this.stats[this.s.team.indexOf(ally)].max;
      ally.shield=Math.min(max*.35,ally.shield+max*ratio);
    }
    // 拖动只提供方向和拉杆长度。轻点、自动施放、预览和结算都从这里取得命中区域。
    aimSkill(slot,stick=null) {
      const h=this.h, skill=this.hero.skills[slot];
      const { shape, reach, radius, arc }=skill;
      const circle=(point,r)=>({ to:pos(point), radius:r });
      if (shape==='self') return [circle(h,reach)];
      if (shape==='ally') return [circle(this.weakest() || h,11)];
      if (shape==='team') return this.s.team.filter(live).map(ally=>circle(ally,reach));
      const target=stick ? null : this.target(reach);
      const angle=stick ? stick.angle : !target ? (h.left ? Math.PI : 0) :
        skill.id==='wall' ? this.firingAngle(target,reach,radius) : aim(h,target);
      if (shape==='fan') return [sector(h,angle,reach,arc)];
      if (shape==='spot') {
        const length=stick ? reach*stick.power : target ? Math.min(reach,dist(h,target)) : 0;
        const point=along(h,angle,length);
        push(point,0);
        return [circle(point,radius)];
      }
      return (shape==='rays' ? [-arc,0,arc] : [0]).map(offset=>({
        from:pos(h), to:along(h,angle+offset,reach), radius,
      }));
    }
    canCast(slot) {
      const h=this.h;
      return !this.ended && live(h) && !this.parrying(h) && (slot===3 ? h.qi>=100 : this.time>=h.cooldowns[slot]);
    }
    ultimate(stick) { return this.cast(3,stick); }
    cast(slot,stick=null) {
      if (!this.canCast(slot)) return false;
      const s=this.s, h=this.h, p=this.p, t=this.time;
      const skill=this.hero.skills[slot], areas=this.aimSkill(slot,stick), area=areas[0];
      const {id,name,power}=skill, kills=s.kills, force=1+p.force/100;
      if (skill.aimable) h.left=area.arc ? Math.cos(area.angle)<0 : (areas[1] || area).to.x<h.x;
      if (slot===3) {
        h.qi=0;
        this.grantShield();
        this.emit('special',name,pos(h),h.index);
      } else {
        h.cooldowns[slot]=t+skill.cooldown;
        this.emit('technique',name,pos(h),h.index);
      }
      this.pose(slot===3 ? 'ult' : skill.aimable ? 'skill' : 'guard',slot===3 ? .54 : .37);
      h.facingUntil=t+.22;
      h.nextCast=t+.56;
      const hit=(power,act,pure=false)=>{
        for (const a of areas) this.emit('form',id,a);
        for (const e of s.enemies) {
          if (!live(e)) continue;
          // 三路火浪和多人莲台可能交叠，取第一个命中区域，只结算一次。
          const region=areas.find(a=>contains(a,e));
          if (!region) continue;
          const scale=typeof power==='function' ? power(e) : power;
          act?.(e,region);
          this.damage(e,scale,pure,region.from || region.to);
        }
      };
      const slow=(e,time)=>{ e.slow=Math.max(e.slow,t+time); };
      const zone=(count,gap,scale)=>{
        const z={ id, area, by:h.index, start:s.tick, gap, count, scale, step:0 };
        s.zones.push(z);
        if (id==='wheel') z.seen=[];
        else this.pulse(z);
      };
      switch(id) {
        case 'blade': hit(power,e=>slow(e,2)); break;
        case 'prison': hit(power,e=>{ e.root=Math.max(e.root,t+(e.boss ? 1.2 : 2.4)); }); break;
        case 'yin':
          this.protect(h,skill.shield/100); h.dashAt=t;
          hit(power,e=>displace(e,h,18));
          break;
        case 'array': zone(7,5,power*force); break;
        case 'staff': hit(power,e=>{ e.broken=Math.max(e.broken,t+4); }); break;
        case 'taunt':
          h.taunt=t+4; this.protect(h,skill.shield/100);
          this.emit('form',id,area);
          break;
        case 'roar': hit(power,e=>{ if (!e.boss) e.stun=Math.max(e.stun,t+1.6); }); break;
        case 'palm':
          h.invuln=Math.max(h.invuln,t+4);
          if (p.vow) this.addOil(80);
          hit(power*force,e=>{
            if (!e.boss) e.stun=Math.max(e.stun,t+1.2);
            if (!e.cast && !e.prop) push(e,e.boss ? 4 : 18);
          });
          break;
        case 'pierce': hit(e=>e.poison ? power*2 : power,e=>this.poison(e,1),true); break;
        case 'mist': zone(3,30,power); break;
        case 'wheel': zone(2,15,power); break;
        case 'needles': zone(3,7,power*force); break;
        case 'flurry': hit(power,e=>slow(e,3)); break;
        case 'heal': {
          const ally=this.weakest(), amount=this.stats[s.team.indexOf(ally)].max*(skill.heal/100);
          this.protect(ally,skill.shield/100); this.heal(amount,ally);
          if (ally!==this.bySchool('shaolin')) this.shareHeal(amount);
          this.emit('form',id,area);
          break;
        }
        case 'spring': zone(3,30,power); break;
        case 'lotus':
          s.team.forEach((ally,i)=>this.heal((skill.heal/100)*this.stats[i].max,ally));
          this.shareHeal((skill.heal/300)*p.max);
          this.addOil(skill.oil+(p.beacon ? 90 : 0));
          if (p.beacon) for (const e of s.enemies) e.root=Math.max(e.root,t+3);
          hit(power*force);
          break;
        case 'dragon': hit(power,e=>displace(e,h,16)); break;
        case 'hook':
          hit(power,e=>{
            slow(e,3);
            if (e.boss || e.prop) return;
            const point=along(h,area.angle,Math.min(11,dist(h,e)));
            this.emit('form','tether',{ from:pos(e), to:point });
            Object.assign(e,point); push(e,0);
          });
          break;
        case 'drunk':
          h.invuln=Math.max(h.invuln,t+1.5); h.fast=Math.max(h.fast,t+3);
          hit(power);
          break;
        case 'whirl': h.fast=t+6; zone(3,9,power*force); break;
        case 'flame': hit(power,e=>burn(e,3,t)); break;
        case 'wall': zone(4,30,power); break;
        case 'fuse':
          h.charged=true;
          hit(e=>power+(e.burn || 0)*.66,e=>{
            if (e.burn) this.emit('form','ignite',{to:pos(e),radius:10});
            e.burn=0;
          },true);
          break;
        case 'inferno': hit(power*force,e=>burn(e,5,t)); break;
      }
      this.finishSweep(area.from || area.to,this.hero.color,kills);
      return true;
    }
    wheelSweep(z) {
      const tick=this.s.tick;
      // 两帧之间扫过的整段都算，折返后才能再次命中同一人。
      if (!z.step && tick>z.start+z.gap) { z.step=1; z.seen=[]; }
      const from=wheelPoint(z,tick-1), to=wheelPoint(z,tick);
      for (const e of this.s.enemies) {
        if (!live(e) || z.seen.includes(e.id) || lineDist(from,to,e)>z.area.radius) continue;
        z.seen.push(e.id);
        this.poison(e,1);
        this.damage(e,z.scale,false,from);
      }
    }
    // 首段在施放帧结算。后续段按逻辑帧读取当时站位，脱离毒雾或走入莲池会改变结果。
    pulse(z) {
      const {id,area,scale}=z, t=this.time, step=z.step++;
      if (id==='whirl') area.to=pos(this.h);
      this.emit('form',id,{...area},step);
      if (id==='spring') {
        this.s.team.forEach((ally,i)=>{
          if (live(ally) && contains(area,ally)) this.heal(this.stats[i].max*(this.hero.skills[2].heal/100),ally);
        });
      }
      for (const e of this.s.enemies) {
        if (!live(e) || !contains(area,e)) continue;
        if (id==='array' && !step) e.root=Math.max(e.root,t+(e.boss ? .5 : 1));
        if (id==='mist') e.slow=Math.max(e.slow,t+1.3);
        if (id==='needles' || id==='mist') this.poison(e,1);
        if (id==='wall') burn(e,2,t);
        if (id==='whirl' && step===2) displace(e,area.to,16);
        this.damage(e,scale,id==='mist' || id==='wall',area.from || area.to);
      }
    }
    autoCast() {
      const s=this.s, h=this.h;
      if (this.time<(h.nextCast || 0) || h.strikeAt) return;
      if (h.cooldowns.every(due=>due>this.time) && h.qi<100) return;
      const range=this.hero.skills.reduce((max,skill)=>Math.max(max,skill.reach),120);
      const near=s.enemies.filter(e=>live(e) && dist(e,h)<=range);
      const hurt=s.team.some((a,i)=>live(a) && a.hp<this.stats[i].max*.72);
      if (!near.length && !(hurt && this.hero.id==='emei')) return;
      const danger=near.some(e=>e.elite || e.boss);
      for (const slot of [3,1,2,0]) {
        if (!this.canCast(slot)) continue;
        const {id,reach}=this.hero.skills[slot];
        if (id==='heal') {
          if (!hurt) continue;
        } else if (!(id==='lotus' && (hurt || s.oil<balance.oil*.75))) {
          if (slot===3 && !danger && near.length<5) continue;
          if (id==='fuse' && !near.some(e=>e.burn && dist(e,h)<=reach)) continue;
          const areas=this.aimSkill(slot);
          const group=near.filter(e=>areas.some(a=>contains(a,e)));
          if (!group.length || ((slot===1 || slot===2) && group.length<2 && !danger && !hurt)) continue;
        }
        return this.cast(slot);
      }
    }
    pose(action, span) {
      // 踏风和绝技按下即生效，直接从接触姿势演到收势。
      const pose = action === 'swing' ? this.time : this.time - span * CONTACT;
      Object.assign(this.h, { action, span, pose, strikeAt: 0 });
      if (action !== 'swing') this.h.ready = Math.max(this.h.ready, this.time + span * .62);
    }
    prepare() {
      const h = this.h, period = this.p.period * (h.fast > this.time ? .55 : 1);
      // 按逻辑帧约定接触点，倍速、存档恢复和屏幕刷新率都不影响伤害时机。
      const ticks = clamp(Math.round(period * 9), 2, 4);
      this.pose('swing', ticks * STEP / CONTACT);
      h.strikeAt = this.s.tick + ticks;
      h.ready = this.time + period;
    }
    // 弹道只保存编号、起点和命中帧。读档后仍可追踪目标，不把敌人整份复制进存档。
    shoot(type,from,e,scale,options={}) {
      const s=this.s, start=s.tick;
      const flight=type==='dart' ? 4 : type==='petal' ? 6 : 5;
      s.shots.push({ type, by:this.h.index, target:e.id, from:pos(from), to:pos(e), scale,
        start, end:start+flight+(options.delay || 0), bend:0, hops:0, seen:[], ...options });
    }
    landShot(shot,e) {
      const h=this.h, t=this.time, point=pos(e), kills=this.s.kills;
      const {type,scale,from}=shot;
      this.emit('strike',from,point,h.index);
      if (type==='sword') {
        if (shot.cold) {
          this.shatter(point);
          e.slow=Math.max(e.slow,t+2.3);
          if (shot.ice) e.root=Math.max(e.root,t+(e.boss ? .9 : 1.8));
          if (shot.winter) this.area(point,32,3,f=>{ f.root=Math.max(f.root,t+(f.boss ? .7 : 1.5)); },'prison');
        }
        this.damage(e,scale*(shot.mark && e.hp<=e.max/2 ? 1.6 : 1),shot.pure,from);
      } else if (type==='dart') {
        this.poison(e,1);
        if (shot.detonate && e.poison===3) {
          e.poison=0;
          this.emit('venom',point,12);
          this.damage(e,4,true,from);
        }
        this.damage(e,scale,false,from);
      } else {
        if (shot.mirror) this.emit('form','flurry',sector(point,aim(from,e),16,1.2));
        this.damage(e,scale,false,from);
      }
      if (shot.hops) {
        const seen=[...shot.seen,e.id];
        const next=this.s.enemies.filter(f=>live(f) && !seen.includes(f.id) && dist(f,e)<=32)
          .sort((a,b)=>dist(a,e)-dist(b,e))[0];
        if (next) this.shoot(type,e,next,type==='dart' ? scale*.7 : scale,{
          seen,hops:shot.hops-1,bend:-shot.bend,detonate:shot.detonate,mirror:shot.mirror,
        });
      }
      if (shot.splash) this.splash(point);
      this.finishSweep(point,this.hero.color,kills);
    }
    ongoing() {
      const s=this.s;
      for (const zone of s.zones) {
        if (zone.step>=zone.count || s.tick<zone.start+zone.step*zone.gap) continue;
        const owner=s.team.find(h=>h.index===zone.by);
        if (zone.id==='whirl' && !live(owner)) { zone.step=zone.count; continue; }
        this.as(owner,()=>{
          const kills=s.kills;
          if (zone.id==='wheel') this.wheelSweep(zone);
          else this.pulse(zone);
          this.finishSweep(zone.area.from || zone.area.to,this.hero.color,kills);
        });
      }
      s.zones=s.zones.filter(z=>s.tick<z.start+z.gap*z.count);
      if (!s.shots.length) return;
      const shots=s.shots;
      s.shots=[];
      for (const shot of shots) {
        let e=s.enemies.find(f=>f.id===shot.target && live(f));
        // 收剑前敌人已被队友击倒时只在落点附近改追，避免突然横穿整个战场。
        if (!e) e=s.enemies.find(f=>live(f) && !shot.seen.includes(f.id) && dist(f,shot.to)<18);
        if (!e) continue;
        shot.target=e.id; shot.to=pos(e);
        if (s.tick<shot.end) s.shots.push(shot);
        else this.as(s.team.find(h=>h.index===shot.by),()=>this.landShot(shot,e));
      }
    }
    splash(point) {
      const s=this.s, reach=19+this.radiusBonus;
      const prime=this.duo?.id==='fire' && this.together && this.hero.id==='tang' && (s.fire || this.time>=s.linkAt);
      for (const e of s.enemies) {
        if (!e.light || !live(e) || e.hitTick===s.tick || dist(point,e)>=reach) continue;
        if (prime) { this.poison(e,1); continue; }
        if (s.fire && dist(e,s.fire.origin)<=34+this.radiusBonus) continue;
        this.damage(e,.62,true,point);
      }
    }
    attack(target) {
      const s=this.s, h=this.h, p=this.p, t=this.time;
      const start=pos(target), kills=s.kills, angle=aim(h,target);
      h.swings++;
      this.gain(balance.attackQi);
      const others=()=>s.enemies.filter(e=>live(e) && e!==target && dist(e,target)<=34 && dist(e,h)<=p.range+8)
        .sort((a,b)=>dist(a,target)-dist(b,target));
      switch (this.hero.id) {
        case 'wudang': {
          for (let i=0;i<(p.united ? 1 : 3);i++) {
            this.shoot('sword',h,target,(p.united ? 5 : 1)*(p.comet ? .8 : 1),{
              bend:p.united ? 0 : [0,-10,10][i], delay:i*2, pure:!!p.united, mark:!!p.swordMark,
              cold:!i && h.swings%3===0, ice:!!p.ice, winter:!!p.winter, splash:!i,
            });
          }
          if (p.comet) for (const e of others().slice(0,4)) this.shoot('sword',h,e,2,{bend:-5});
          break;
        }
        case 'shaolin': {
          const quake=h.swings%(p.roar ? 2 : 3)===0;
          if (quake && h.bell) this.toll(h,h.bell);
          const radius=(p.range+7)*(quake && p.quake ? 2 : 1);
          const power=(p.bastion ? 1+3*p.def/p.atk : 1)*(quake ? p.roar ? 2.6 : 1.3 : p.roar ? .75 : 1);
          if (quake) this.area(h,radius,power,e=>{
            e.broken=Math.max(e.broken,t+3);
            if (p.quake && !e.boss) e.stun=Math.max(e.stun,t+1.2);
          },'quake');
          else {
            const arc=sector(h,angle,radius,1.37);
            this.emit('form','swing',arc);
            for (const e of s.enemies) if (live(e) && contains(arc,e)) this.damage(e,power);
          }
          this.splash(start);
          break;
        }
        case 'tang': {
          const extra=p.fork ? others().slice(0,2) : [];
          for (const e of [target,...extra]) this.shoot('dart',h,e,p.plague ? .8 : 1,{
            detonate:!!p.detonate, hops:e===target && h.swings%3===0 ? 1 : 0,
            splash:e===target, bend:e===target ? 2 : -4, seen:e===target ? extra.map(f=>f.id) : [],
          });
          break;
        }
        case 'emei': {
          this.shoot('petal',h,target,p.mirror ? 1.65 : 1,{hops:p.petals ? 4 : 1,bend:9,mirror:!!p.mirror,splash:true});
          if (h.swings%(p.lotus ? 2 : 4)===0) {
            const heal=p.max*(p.mirror ? .04 : .08), ally=this.weakest(h);
            this.heal(heal);
            if (ally && (this.duo?.id!=='bell' || ally!==this.bySchool('shaolin'))) {
              this.heal(heal*.6,ally);
              this.emit('form','heal',{to:pos(ally),radius:8});
            }
            this.shareHeal(heal);
            this.emit('text',pos(h),'花息','#a0ffca');
            if (p.bloom) this.area(h,54,p.max*.15/p.atk,null,'lotus');
          }
          break;
        }
        case 'beggar': {
          const side=h.swings%2 ? 1 : -1;
          const arc=sector(h,angle+side*.26,p.range+(p.sweep ? 19 : 7),1.17);
          this.emit('form','sweep',arc,side);
          const foes=s.enemies.filter(e=>live(e) && e!==target && contains(arc,e));
          for (const e of [target,...foes.slice(0,p.sweep ? 6 : 2)]) {
            if (e.root>t) this.shatter(pos(e));
            this.damage(e,p.snare && e.slow>t ? 1.65 : 1);
            e.slow=Math.max(e.slow,t+2);
          }
          if (p.dragon && h.swings%4===0) this.thrust(angle,205,14,4,'dragon');
          this.splash(start);
          break;
        }
        case 'spear': {
          const charged=h.charged || h.swings%(p.fury ? 3 : 4)===0;
          h.charged=false;
          const length=(p.range+17)*(charged ? 2 : 1), width=p.execution ? 4.5 : 9;
          const power=(charged ? p.execution ? 3.5 : 2 : 1)*(p.inferno ? .8 : 1);
          this.thrust(this.firingAngle(target,length,width),length,width,power,charged?'blaze':'thrust',charged && p.ember);
          this.splash(start);
          break;
        }
      }
      if (s.books[1] && h.swings%3===0) {
        const targets=s.enemies.filter(live).sort(closest);
        for (let i=0;i<2 && targets.length;i++) {
          const foe=targets[i] || targets[0];
          if (!live(foe)) continue;
          this.emit('swords',pos(h),pos(foe),'#fff2a4',1);
          this.damage(foe,pursuit(s.books[1]));
        }
      }
      this.finishSweep(start,this.hero.color,kills);
      this.emit('sfx','attack',this.hero.id,h.swings);
    }
    thrust(angle,length,radius,scale,form,ignite=false) {
      const area={from:pos(this.h),to:along(this.h,angle,length),radius};
      this.emit('form',form,area);
      for (const e of this.s.enemies) if (live(e) && contains(area,e)) {
        if (ignite) burn(e,2,this.time);
        this.damage(e,scale);
      }
    }
    clearSummons(chief) {
      for(const e of this.s.enemies)if(e.owner===chief.id)e.hp=0;
    }
    summon(chief, prop, at) {
      if(this.s.enemies.length>=96)return;
      const kind=prop==='flag'?5:9;
      const hp=Math.ceil(chief.max*(prop==='flag' ? .17 : .09));
      this.s.enemies.push({
        id:++this.s.serial, kind, ...at, prop, owner:chief.id, boss:false, elite:false,
        hp,max:hp, atk:chief.atk*.58, left:chief.left, walk:0, ready:this.time+.7,
        cast:0, root:0, stun:0, slow:0, broken:0, hurt:0, poison:0, poisonEnd:0, swing:-1,
        expires:this.time+(prop==='flag'?13:7)
      });
    }
    chiefRest(e) {
      return this.difficulty.rest*(1-(phaseOf(e)-1)*balance.phaseHaste/100);
    }
    nextChiefMove(e) {
      return chiefMoves[e.kind-5][(e.turn || 0)%3];
    }
    charge(e,target,{move=this.nextChiefMove(e), strike=1, chain=null, switched=false}={}) {
      const s=this.s, t=this.time, stage=phaseOf(e);
      const {id,power}=move;
      if (strike===1 && !chain) {
        // 起手就推进轮次，打断后从下一招继续轮换。
        e.turn=((e.turn || 0)+1)%3;
        const tier=chiefTactics(this.difficulty.level);
        if (tier.follow && id===chiefChains[e.kind-5].opener) {
          chain={step:1,total:stage>=tier.tripleAt?3:2};
        }
      }
      const allies=s.team.filter(live);
      if (id==='hunt' || id==='leap') {
        target=allies.reduce((far,h)=>dist(h,e)>dist(far,e)?h:far,target);
      }
      e.left=target.x<e.x;
      const from=pos(e), to=pos(target), angle=aim(e,target);
      const circle=(at,radius,burn=false)=>({to:pos(at),radius,burn});
      const line=(a,b,radius)=>dist(a,b)===0 ? circle(b,radius) : {from:pos(a),to:pos(b),radius};
      const bound=p=>({x:clamp(p.x,0,field.right),y:clamp(p.y,field.top,field.bottom)});
      const side=(p,d)=>bound({x:p.x,y:p.y+d});
      const through=bound(along(to,angle,12));
      const cross=()=>[line(side(from,-23),to,6),line(side(from,23),to,6)];
      let areas, land=null, swap=null, shadows=false;
      switch (id) {
        case 'banner':
          areas=[circle(to,23)];
          break;
        case 'sabre': case 'backhand':
          areas=[sector(e,angle,Math.max(dist(e,to)+6,id==='sabre'?43:34),id==='sabre'?1.04:1.55)];
          break;
        case 'formation':
          areas=[-18,0,18].map(n=>{
            const start=along(from,angle+Math.PI/2,n);
            return line(start,along(start,angle,103),5);
          });
          break;
        case 'rush':
          areas=chain ? [line(from,through,7),circle(through,12)] : [line(from,through,7)];
          land=through;
          break;
        case 'leap':
          areas=[circle(to,21)];
          land=to;
          break;
        case 'fissure':
          areas=[line(from,to,7),circle(to,19)];
          break;
        case 'quake':
          // 远程侠客一直拉开距离时，改为跃向已标记的落点震地。
          if (dist(e,to)>30) land=to;
          areas=[circle(land || from,31)];
          break;
        case 'ring':
          areas=[{...circle(from,61),inner:16}];
          break;
        case 'rain':
          areas=[circle(to,22,true),circle(side(to,to.y>0?-30:30),15,true)];
          break;
        case 'arrows':
          areas=[-2,-1,0,1,2].map(n=>line(from,along(from,angle+n*.28,102),4));
          break;
        case 'hunt':
          areas=chain ? [line(from,through,4),circle(to,12)] : [circle(to,14)];
          break;
        case 'cross':
          areas=cross(); shadows=true;
          break;
        case 'exchange': {
          const twin=s.enemies.find(u=>live(u) && u.owner===e.id && u.prop==='shade');
          land=twin ? pos(twin) : through;
          swap=twin?.id;
          areas=[line(from,land,9),circle(land,16)];
          break;
        }
        case 'marks':
          areas=(allies.length?allies:[origin]).map(h=>circle(h,15));
          break;
        case 'breach':
          areas=[line(from,through,8)];
          land=through;
          break;
        case 'blaze':
          areas=[circle(to,19,true),circle(bound(along(to,angle,31)),13,true)];
          break;
        case 'siege':
          areas=cross(); shadows=true;
          break;
      }
      if (e.kind===10) {
        if (stage>=2 && id!=='blaze') areas.push(circle(side(to,to.y>0?-22:22),16,true));
        if (stage===3 && id!=='siege') {
          areas.push(line(side(from,from.y>0?-26:26),to,6));
          shadows=true;
        }
      }
      const repeated=id==='rush' || id==='hunt';
      // 三冲和三矢独立使用时仍是三段，接入其他招式时只取其中一次。
      const name=chain ? chainMoveName(move) : move.name+(repeated?' '+strike+'/3':'');
      const follow=chain && chain.step>1;
      const length=follow ? Math.min(1.7,move.windup*.82) : strike>1 ? 1.4 : move.windup;
      // 每段重建攻击范围，起手后锁定。连招的后续段保留至少 1.1 秒预警。
      const ticks=Math.max(follow?33:24,Math.round(length*(1-.07*(stage-1))/STEP));
      e.intent={id,name,areas,start:t,strike,power,land,stage,swap,shadows,aim:to};
      if (chain) e.intent.chain={...chain,switched};
      e.cast=(s.tick+ticks)*STEP;
      e.wind=0;
      this.emit('charge');
    }
    resolveChief(e,target) {
      const s=this.s, t=this.time, attack=e.intent;
      // 旧存档可能停在 4.4 的蓄力或三冲中间，第一段仍以已显示的范围结算。
      const id=attack.id || ['banner','rush','quake','rain','cross','breach'][e.kind-5];
      e.swing=t;
      e.cast=0;
      e.intent=null;
      const changed=attack.stage>0 && phaseOf(e)>attack.stage;
      e.castAt=t+(changed ? .8 : this.chiefRest(e));
      e.ready=t+foes[e.kind].period;
      this.emit('chiefStrike',attack.areas,e.kind,id);
      const alive=s.team.filter(live);
      const hit=p=>attack.areas.some(area=>contains(area,p));
      if (!alive.length && hit(origin)) this.hurt(e,e.atk*attack.power,null);
      for (const h of alive) {
        if (hit(h)) this.as(h,()=>this.hitHero(e,e.atk*attack.power,true));
      }
      // 反伤可能击败首领，后续冲锋与召唤应立刻停止。
      if (!live(e)) return;
      if (attack.land) {
        const twin=attack.swap && s.enemies.find(u=>live(u) && u.owner===e.id && u.id===attack.swap);
        if (twin) Object.assign(twin,pos(e));
        Object.assign(e,attack.land);
        push(e,0);
      }
      if (id==='banner' && !s.enemies.some(unit=>live(unit) && unit.owner===e.id)) {
        this.summon(e,'flag',{ x:clamp(e.x+8,3,field.right), y:clamp(e.y+16,field.top,field.bottom) });
      }
      if (attack.shadows ?? (e.kind===9 || attack.stage===3)) {
        this.clearSummons(e);
        const landing=attack.aim || attack.areas.at(-1).to;
        for (const offset of [-18,18]) {
          this.summon(e,'shade',{
            x:clamp(landing.x+16,3,field.right),
            y:clamp(landing.y+offset,field.top,field.bottom)
          });
        }
      }
      for (const area of attack.areas) {
        if (area.burn) s.fires.push({...area,owner:e.id,next:t+.55,end:t+3});
      }
      if (attack.chain) {
        this.followChiefChain(e,attack);
      } else if ((id==='rush' || id==='hunt') && attack.strike<3) {
        const move=chiefMoves[e.kind-5].find(m=>m.id===id);
        this.charge(e,live(target)?target:s.team.find(live)||origin,{move,strike:attack.strike+1});
      }
    }
    followChiefChain(e,attack) {
      const {step,total}=attack.chain;
      if (step>=total) return;
      const pattern=chiefChains[e.kind-5];
      const allies=this.s.team.filter(live);
      const nearest=allies.reduce((a,h)=>!a || dist(e,h)<dist(e,a)?h:a,null);
      const gap=nearest ? dist(e,nearest) : Infinity;
      // 第一段落下后再看走位，近身、拉远和分散会引出不同的第二招。
      let switched=false;
      if (step===1 && nearest && chiefTactics(this.difficulty.level).adaptive) {
        if (pattern.near) switched=gap<=pattern.near;
        else if (pattern.far) switched=gap>=pattern.far;
        else switched=gap>pattern.spread*1.4 || allies.some(h=>dist(h,nearest)>=pattern.spread);
      }
      // 第三段补上本轮还没出的招式。
      const useCounter=step===2 ? attack.id===pattern.follow : switched;
      const id=useCounter ? pattern.counter : pattern.follow;
      const move=chiefMoves[e.kind-5].find(m=>m.id===id);
      this.charge(e,nearest||origin,{move,chain:{step:step+1,total},switched});
    }
    arrivals() {
      const s=this.s, t=this.time;
      while(s.voyages.length && s.voyages[0].start+balance.dockTime<=t) {
        const {no,options,rerolled}=s.voyages.shift();
        s.docked++;
        s.cargo.push({no,options,rerolled});
        this.emit('boat',no);
      }
      if (!s.fires.length) return;
      s.fires=s.fires.filter(f=>f.end>t && s.enemies.some(e=>live(e)&&e.id===f.owner));
      const burned=new Set();
      for(const fire of s.fires) {
        if(t<fire.next)continue;
        fire.next+=.65;
        const owner=s.enemies.find(e=>e.id===fire.owner);
        for(const h of s.team) {
          // 同一首领在边界处的两片火可能重合，重合区每跳只扣一次血。
          const key=owner.id+'-'+h.index;
          if (!live(owner) || !live(h) || burned.has(key) || !hazardContains(fire,h)) continue;
          burned.add(key);
          this.as(h,()=>this.hitHero(owner,owner.atk*.42,true,true));
        }
      }
    }
    enemy(e, drums, flags=[]) {
      const s = this.s, t = this.time, def = foes[e.kind];
      if(e.prop && t>=e.expires) { e.hp=0; return; }
      if (e.poisonEnd <= t) e.poison = 0;
      if (e.poison && t >= e.poisonAt) {
        const owner = s.team.find(h => h.index === e.poisonBy);
        e.poisonAt += .75;
        if (owner) this.as(owner,()=>this.damage(e,e.poison*(this.p.virulent ? .45 : .25),true));
      }
      if (live(e) && e.burn && t>=(e.burnAt || 0)) {
        const owner=this.bySchool('spear');
        e.burn--;
        e.burnAt=t+1;
        if (owner) this.as(owner,()=>this.damage(e,this.p.inferno ? 1.35 : .45,true));
      }
      if (!live(e) || e.stun > t) { e.wind = 0; return; }
      if(e.prop==='flag')return;
      // 小兵只追击感知范围内的侠客。普攻起手后，目标离开范围就重新选敌。
      const rangeOfInterest=e.boss ? Infinity : Math.max(def.reach,def.aggro);
      const eligible=a=>live(a) && dist(e,a)<=rangeOfInterest;
      const locked=e.wind && s.team.find(a=>a.index===e.windTarget && eligible(a));
      const monk=!e.boss && s.team.find(a=>eligible(a) && a.taunt>t && dist(a,e)<=CM.heroes[a.index].skills[1].reach);
      let h=locked || monk;
      if (!h) for (const a of s.team) if (eligible(a) && (!h || dist(e,a)<dist(e,h))) h=a;
      if (e.wind && e.windTarget!==h?.index) e.wind=0;
      const target = h || origin;
      if (e.cast) {
        if (t >= e.cast)this.resolveChief(e,target);
        return;
      }
      e.left = target.x < e.x;
      if (e.boss && t >= e.castAt && dist(e,target)<85) { this.charge(e,target); return; }
      const rallied = !e.boss && flags.some(f=>live(f) && f.expires>t && dist(e,f)<=balance.flagRadius);
      const attackSpeed = rallied?1.45:1;
      const range = h ? def.reach : Math.max(10, def.reach);
      if (dist(e, target) > range + (e.wind ? 2 : .15)) {
        e.wind = 0;
        const haste = (drums && e.kind !== 4 ? 1.25 : 1)*(rallied?1.22:1);
        if (e.root <= t) move(e, target, STEP * def.speed * 1.8 * haste * this.difficulty.speed * (e.slow > t ? .48 : 1) * Math.min(1.65, 1 + t / 680), range - 1);
      } else if (e.wind && s.tick >= e.wind) {
        e.wind = 0;
        e.ready = t + def.period/attackSpeed;
        this.hurt(e, e.atk*(rallied?1.24:1), h);
      } else {
        const lead=e.boss ? 12 : 8;
        const impact=(s.tick+lead)*STEP;
        if (!e.wind && e.ready<=impact && (!e.boss || e.castAt>impact)) {
          e.wind=s.tick+lead;
          e.windTarget=h?.index;
        }
      }
    }
    step() {
      const s = this.s;
      if (this.ended) return;
      s.tick++;
      if (this.ended) return;
      const t = this.time;
      this.stream();
      this.arrivals();
      this.spreadFire();
      this.ongoing();
      for (const [slot, h] of s.team.entries()) {
        this.actor = h;
        if (h.bell && t>=h.bellUntil) h.bell=0;
        if (h.bell>=this.p.max*.32 && s.enemies.some(e=>live(e)&&dist(e,h)<=34+this.radiusBonus)) this.toll(h,h.bell);
        if (!live(h) && t >= h.revive) {
          Object.assign(h, stand(slot), { hp: this.p.max, invuln: t + 2 });
          this.emit('relight', pos(h), '#8cf7b7');
          this.emit('message', this.hero.name + '归阵 · 护体两秒');
        }
        if (live(h) && h.focusEnd>=s.tick && (h.focusEnd-s.tick)%30===0) this.parryGain(PARRY.recovery);
        if (s.tick % 30 === 0) {
          this.heal(this.p.heal + (t - h.hit >= 3 ? this.p.max * .028 : 0));
          this.gain(balance.passiveQi);
        }
      }
      const drums = s.enemies.some(e => e.kind === 4 && live(e));
      const flags = s.enemies.filter(e => e.prop==='flag' && live(e));
      for (const e of s.enemies) {
        if (live(e)) this.enemy(e, drums, flags);
        if (!s.oil) { this.actor = null; return; }
      }
      // 已击飞的敌兵仅在画面里保留残影，不参与本帧后续碰撞和绝技人数判断。
      s.enemies = s.enemies.filter(live);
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
          // 军旗和蓄力中的首领固定在地面标记上。
          if(!a.cast && a.prop!=='flag') { a.x -= x; a.y -= y; }
          if(!b.cast && b.prop!=='flag') { b.x += x; b.y += y; }
        }
        push(a, 0);
      }
      s.enemies.sort(closest);
      for (const [slot, h] of s.team.entries()) {
        if (!live(h) || this.parrying(h)) continue;
        this.actor = h;
        if (slot!==s.active || (h.auto && !this.aiming)) this.autoCast();
        s.enemies.sort(closest);
        const reach=this.p.range, id=this.hero.id;
        const target=this.target(reach+(h.strikeAt ? 2 : 0));
        const before = pos(h);
        // 近战顶在前排，丐帮错步切侧面。远程保留出招距离，遇弩手停射仍能走入射程。
        const gap=reach*spacing[id];
        const side=id==='beggar' ? (h.swings%2 ? -10 : 10) : id==='tang' ? (slot%2 ? 9 : -9) : id==='emei' ? 7 : 0;
        const to=target ? {
          x:Math.min(foes[target.kind].reach>=reach ? field.right : 145,target.x-gap),
          y:clamp(target.y+side,field.top,field.bottom),
        } : stand(slot);
        const casting=h.facingUntil>t;
        if (!h.strikeAt && !casting) move(h,to,this.p.walk*STEP,1);
        push(h, 0);
        this.collect(before, h);
        // 起手期间可能有更靠近城门的敌人，命中这一刻重新选取活目标。
        if (h.strikeAt && s.tick >= h.strikeAt) {
          h.strikeAt = 0;
          if (target && dist(h, target) <= reach + 2) this.attack(target);
          else h.ready = t + .08;
        }
        if (target) {
          if (!casting && Math.abs(target.x - h.x) > .4) h.left = target.x < h.x;
          if (live(target) && !h.strikeAt && dist(h, target) <= reach && t >= h.ready) this.prepare();
        }
      }
      this.actor = null;
      s.enemies = s.enemies.filter(live);
    }
  }
  Object.assign(CM, { Run, foes, dist, field, MAX_OIL:balance.oil, STEP, CONTACT, need, duos, books, hasPair,
    difficulties, difficultyOf, difficultyCurve, ROUND_TICKS, shotTypes, zoneTypes, along, wheelPoint,
    DOCK_TIME:balance.dockTime, FLAG_RADIUS:balance.flagRadius, chiefMoves, chiefTactics, chiefChains, chiefChainLabel, chainMoveName, phaseOf, PARRY });
})();
