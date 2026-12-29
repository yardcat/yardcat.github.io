// 每门有专属星座树、可成长神兵与连招体系。战斗、星图和工坊从同一份数据读数。
(() => {
  'use strict';
  const stats = {
    power: ['威力', '%'], speed: ['攻速', '%'], health: ['气血上限', '%'], guard: ['防御', ''],
    stride: ['身法移速', '%'], reach: ['出招距离', ''], area: ['招式范围', '%'], cdr: ['调息缩短', '%'],
    crit: ['会心几率', '%'], force: ['绝技威力', '%'], haste: ['踏风冷却缩短', '%'], spirit: ['真气获取', '%'],
    heal: ['每秒回血', ''], pierce: ['穿透护甲', '%'], dash: ['踏风伤害', '%'],
    leech: ['击败回血', ''], ward: ['连斩补给', ''], hunt: ['对精英与首领增伤', '%'],
  };
  const bonuses = {
    力: { power: 13 }, 迅: { speed: 13 }, 血: { health: 15 }, 甲: { guard: 3 }, 行: { stride: 18 },
    距: { reach: 4, area: 7 }, 广: { area: 12 }, 灵: { cdr: 7 },
    锐: { crit: 9 }, 势: { force: 30 }, 风: { haste: 12 }, 气: { spirit: 24 },
    息: { heal: 2 }, 破: { pierce: 18 }, 冲: { dash: 40 }, 饮: { leech: 4 }, 灯: { ward: 22 }, 猎: { hunt: 22 },
  };
  // 本地工坊只覆盖参数。技能判定、招式编号和存档结构仍由引擎维护。
  const balance = {
    oil:600, gold:80, hire2:60, hire3:140, hire4:260,
    lightGold:2, troopGold:8, eliteGold:18, chiefGold:80, chainGold:16, chainOil:8, chiefOil:65,
    xpBase:18, xpStep:9, xpCurve:1.85,
    levelHp:14, levelPower:.065, levelReach:.8, levelArea:1.2,
    weaponCostBase:45, weaponCostStep:52, skillCostBase:40, skillCostStep:42,
    critPower:1.5, outgoing:1, incoming:.82, dashTime:4, dashRange:58, revive:6,
    initialQi:50, passiveQi:2, attackQi:2.5, breakQi:22, lightQi:1, troopQi:4, chiefQi:40,
    bossPeriod:50, troopPause:10, dockTime:3.6, flagRadius:42,
    phase2:67, phase3:33, phaseHaste:15, breakTime:1.45,
  };
  const describe = mods => Object.entries(mods).map(([key, value]) =>
    stats[key][0] + (value > 0 ? ' +' : ' ') + value + stats[key][1]).join('　');

  // 四阶神兵品阶：凡铁(0-1) → 精钢(2-3,解锁神兵择选) → 玄器(4-5) → 神兵(6,终极觉醒)
  const weaponTiers = [
    { name: '凡铁', color: '#cfd8dc', atk: 0, reach: 0, area: 0, speed: 0 },
    { name: '精钢', color: '#78e2d8', atk: 8, reach: 2, area: 4, speed: 5 },
    { name: '玄器', color: '#d29bff', atk: 18, reach: 5, area: 9, speed: 10 },
    { name: '神兵', color: '#ffcb47', atk: 30, reach: 9, area: 15, speed: 16 },
  ];
  const weaponTierOf = level => level >= 6 ? 3 : level >= 4 ? 2 : level >= 2 ? 1 : 0;
  const MAX_WEAPON_LEVEL = 6;
  const MAX_SKILL_RANK = 5;

  const weaponCatalog = {
    wudang: {
      starter: '青钢松纹剑',
      choices: [
        { id:'frostblade', name:'真武霜寒剑', tag:'控场剑印', tint:'#6be8ff',
          mods:{ reach:6, area:14, spirit:18 },
          tip:'剑印上限增至 4 层；引爆剑印时对周围触发霜爆定身 0.9 秒。' },
        { id:'taie', name:'太阿破军剑', tag:'斩将破甲', tint:'#ffe07a',
          mods:{ crit:14, pierce:22, hunt:18 },
          tip:'剑气与七截阵对精英/首领附加已损气血 8% 斩杀伤害。' },
        { id:'sevenstar', name:'七星流云剑', tag:'剑雨连发', tint:'#a5f5d8',
          mods:{ speed:20, cdr:12, power:10 },
          tip:'每次施放门派技能额外召出 2 柄自动索敌飞剑并刻下剑印。' },
      ],
    },
    shaolin: {
      starter: '齐眉禅棍',
      choices: [
        { id:'vajra', name:'伏魔金刚杵', tag:'重装反震', tint:'#ffd154',
          mods:{ health:22, guard:7, area:10 },
          tip:'禅意获取翻倍；护阵期间受击反震周围敌人，满禅意震波扩大 30%。' },
        { id:'dharma', name:'达摩震岳杖', tag:'破甲巨域', tint:'#ff9f4a',
          mods:{ reach:5, area:20, power:18 },
          tip:'伏虎与震地范围额外扩大 20%，破甲时间延长 2 秒并减速目标。' },
        { id:'tin_staff', name:'般若渡厄锡杖', tag:'护城续航', tint:'#fff1a8',
          mods:{ health:16, ward:28, cdr:10 },
          tip:'施放狮吼或如来神掌为城灯添油 15 / 40 点，并给全队附加护盾。' },
      ],
    },
    tang: {
      starter: '青锋铁蒺藜',
      choices: [
        { id:'peacock', name:'孔雀翎', tag:'毒爆清屏', tint:'#d58bff',
          mods:{ reach:6, area:18, power:14 },
          tip:'毒层上限增至 7 层，毒伤提高 40%，毒印爆发范围扩大 35%。' },
        { id:'stormbox', name:'千机暴雨匣', tag:'连珠齐射', tint:'#7efce0',
          mods:{ speed:26, reach:5, cdr:10 },
          tip:'每第 2 次普攻齐发额外毒针；飞轮折返时额外散射三枚穿刺毒针。' },
        { id:'soulsting', name:'追魂夺命刺', tag:'破甲刺杀', tint:'#ff92c2',
          mods:{ crit:18, pierce:28, hunt:20 },
          tip:'透骨与暴雨梨花针对带毒目标暴击率额外 +25%，且无视全部护甲。' },
      ],
    },
    emei: {
      starter: '素罗轻鸿剑',
      choices: [
        { id:'yitian', name:'倚天青莲剑', tag:'法刺花绽', tint:'#ff86b7',
          mods:{ power:22, crit:12, area:16 },
          tip:'【花绽】伤害提高 50% 且可触发会心，绽放范围扩大 30%。' },
        { id:'jadeflute', name:'慈航碧玉笛', tag:'莲池急流', tint:'#8cf5d2',
          mods:{ cdr:16, reach:6, speed:15 },
          tip:'甘露莲池范围扩大 25%，池内队友威力 +25% 且小技能调息翻倍流转。' },
        { id:'sunwheel', name:'九阳金顶轮', tag:'护灯生莲', tint:'#ffe083',
          mods:{ health:22, guard:5, ward:26 },
          tip:'治疗与护盾效果提高 30%，每次触发【花绽】修复城灯 4 点灯油。' },
      ],
    },
    beggar: {
      starter: '青竹打狗棒',
      choices: [
        { id:'jade_rod', name:'翡翠打狗棒', tag:'疾风连段', tint:'#9ef279',
          mods:{ speed:22, stride:18, cdr:10 },
          tip:'醉意上限升至 7 层，技能连招【行云流水】增伤额外 +30%。' },
        { id:'dragon_staff', name:'亢龙震天棍', tag:'龙震重击', tint:'#ffd863',
          mods:{ power:24, reach:5, area:18 },
          tip:'龙掌与天下无狗的碰撞震伤翻倍，击退撞墙或撞群引发额外余震。' },
        { id:'wine_gourd', name:'逍遥醉仙葫芦', tag:'醉闪反击', tint:'#f6a868',
          mods:{ health:18, guard:5, leech:5 },
          tip:'每受 2 次普攻必定闪避，闪避时喷吐醉火反烧周围并回复 10 点真气。' },
      ],
    },
    spear: {
      starter: '赤焰红缨枪',
      choices: [
        { id:'sacred_order', name:'波斯圣火枪', tag:'火海蔓延', tint:'#ff7d38',
          mods:{ reach:6, area:22, spirit:18 },
          tip:'火墙持续延长 2 秒，灼烧伤害提高 45%，炎枪风助火海扩散更大。' },
        { id:'dragon_saber', name:'焚天龙胆枪', tag:'核爆引燃', tint:'#ffd24c',
          mods:{ power:24, crit:14, hunt:18 },
          tip:'引爆伤害提高 60% 且保留 2 层圣火，并令引爆可触发会心暴击。' },
        { id:'crimson_spear', name:'乾坤赤焰枪', tag:'踏风战意', tint:'#ff5d5d',
          mods:{ speed:18, pierce:22, haste:16 },
          tip:'踏风后立刻燃起战意并回气 12 点，下一次长枪突刺或技能范围 +30%。' },
      ],
    },
  };

  const schoolStyle = (id, star, slot, name, skillName, tip, relicName, cost, relicTip, tags = []) => ({
    id, star, slot, name, skillName, tip, tags, relic: { id: 'school_' + id, name: relicName, cost, tip: relicTip, tags },
  });
  const schoolStyles = {
    wudang: [
      schoolStyle('frost_array','ice',1,'寒极剑牢','寒极阵','S 变为双连冰环剑牢，先吸聚边缘敌人再冻结；圈内敌人受普攻时自动弹射一道寒冰剑气给邻近敌人。',
        '玄冰太极盘',120,'敌人在剑牢地脉内倒下时，地脉延长 0.6 秒并自动射出一柄寒冰追剑。',['barrage','plaguefire']),
      schoolStyle('array_yin','swordMark',2,'剑牢归元','阵心两仪','先布剑牢，再用 D 从阵心引爆剑印，武当留在原地。附近没有剑牢时仍从身旁出招。',
        '青磁阵枢',115,'阵心两仪把命中的普通兵牵向阵心，为下一次七截阵聚敌。',['spirit','barrage']),
      schoolStyle('sword_return','ladder',2,'踏影回剑','回锋两仪','普通踏风留下 3.5 秒剑影。期间用 D 回到剑影，再从落点引爆剑印。',
        '回声剑穗',115,'返剑途中掠过的敌人会被减速并刻上剑印，可以接着从原路追锋。',['assassin','thunder']),
    ],
    shaolin: [
      schoolStyle('guardian_bell','rebound',1,'护友金钟','指护金钟','S 可拖动选定队友，将护阵护盾给对方，少林自己仍会嘲讽附近敌人。',
        '同心铜铃',125,'护盾目标相距 40 格内时，少林替其挡下第一记直击，并承受原威力的 65%。',['fortress']),
      schoolStyle('roar_route','quake',2,'推阵狮吼','开道狮吼','D 改为向选定方向发出扇形狮吼，将普通敌人推远。先破甲仍可触发共振。',
        '破阵梵铃',115,'被推出去的敌人会破甲 4 秒，神掌拍中时可以接出金莲。',['fortress','thunder']),
      schoolStyle('zen_charge','ferry',0,'步莲伏虎','踏禅伏虎','A 改为向前突进震地，同时触发破甲与禅意回血；击中精英或首领返还一半调息。',
        '渡江禅珠',120,'踏风或踏禅在起点与终点间留下 3 秒佛光禅链，灼伤减速触碰的敌军并治疗链中队友。',['assassin','fortress']),
    ],
    tang: [
      schoolStyle('carry_mist','virulent',2,'借轮移雾','移雾飞轮','拖动 D 选折返点。飞轮去程掠过自己的毒雾，折返时把雾带到那里，方便再用透骨或暴雨引爆。',
        '引风蝎匣',115,'搬走毒雾后，原地还留一团两跳即散的残雾，可分别封住两处入口。',['plaguefire']),
      schoolStyle('wheel_lance','fork',0,'借轮穿阵','借轮透骨','飞轮在场时，A 从飞轮当前位置按选定方向发射，可从侧后方贯穿敌阵。',
        '回机轮轴',115,'接住飞轮后，折返点留机关 4 秒。下一发透骨仍可从那里起针，使用后机关消失。',['barrage','assassin']),
      schoolStyle('mine_mist','veil',1,'影梭毒阵','连环毒雷','S 投出连环机关毒雾；每次踏风掠过自家毒雾都会立刻引爆一次毒雾脉冲并延长持续时间。',
        '暴雨机括',120,'每座毒雾每次脉冲自动朝最靠近城门的 2 名敌人发射穿甲追踪毒针。',['siege','plaguefire']),
    ],
    emei: [
      schoolStyle('moving_spring','lotus',2,'随行甘露','随行莲池','D 可指定一名队友，甘露莲池跟着他移动。独自守关时随自己移动。',
        '双蒂莲坠',120,'对另一名队友使用莲心，可以把仍在场的随行莲池传给他。',['fortress','spirit']),
      schoolStyle('petal_relay','petals',1,'接力飞花','传花莲心','S 仍治疗伤员，同时可选一处落花印引绽。起点每有一层印记，飞花就向附近敌人多传一跳，最多三跳。',
        '落英珠',115,'飞花传至本来就有落花印的敌人时，会立即引绽。可先用拂花铺一条传花路线。',['barrage','thunder']),
      schoolStyle('karma_flurry','shelter',0,'红莲业火','业火拂花','A 化作三路金莲火瓣，命中为城灯添油并点燃敌人；溢出治疗自动转为业火莲弹轰击敌军！',
        '净世琉璃莲',120,'每次触发【花绽】或溢出治疗时，有 50% 概率在敌群脚下额外盛开一朵微型金莲造成真伤。',['plaguefire','spirit']),
    ],
    beggar: [
      schoolStyle('drunk_return','elude',2,'醉影折返','醉影步','D 换侧后，3 秒内可再按 D 回到起点。折返沿用第一次出招的调息。',
        '醉仙双履',120,'折返沿途扫出棒风，给命中的敌人留下破绽，可接龙掌或天下无狗。',['assassin','thunder']),
      schoolStyle('dragon_spot','sweep',1,'擒龙布阵','抛龙擒拿','S 改为选择远处一个落点，将范围内普通敌人聚到那里。聚到两人仍刷新龙掌。',
        '牵龙绳扣',120,'擒拿成功后，4 秒内下一记龙掌可以从聚敌点出手，朝任意方向把敌人推出去。',['fortress','spirit']),
      schoolStyle('cyclone_rod','snare',0,'旋风打狗','回旋打狗','A 改为沿直线来回旋卷的青竹飞棒，把沿途普通兵拖向中点并挂破绽，命中 3 人叠 2 层醉意。',
        '翠竹酒旗',120,'触发【行云流水】或醉意叠满时，自动向周围抛出 2 只燃火酒坛炸开酒火减速区。',['plaguefire','barrage']),
    ],
    spear: [
      schoolStyle('cross_wall','ember',1,'横烽守道','横烽火墙','S 在选定地点横铺一道火墙，减速穿过的普通兵。',
        '并炉炬芯',120,'炎枪扫过横墙时，墙的两端各燃起一滩火海。',['plaguefire','siege']),
      schoolStyle('fuse_line','fury',2,'引火穿锋','穿锋引爆','D 改为可瞄的贯穿火线。引爆后，从最远的爆点把圣火接给前方一名未着火者。',
        '烬火令箭',115,'接到圣火的人脚下留下焦土，经过焦土的敌兵也会被点燃。',['plaguefire','assassin']),
      schoolStyle('flame_lance','cavalry',0,'踏焰冲枪','踏焰长突','A 变为顺枪锋突进的烈焰长冲并在身后留火径，冲过火墙或焦土立即刷新踏风并引发爆燃！',
        '乾坤赤焰幡',120,'踏风或长突穿过敌人时将圣火传染给沿途全部目标，且每穿透 1 人回复 4 点真气。',['thunder','assassin']),
    ],
  };

  // ========== 八大万象流派羁绊（2 件成型质变，4 件后期疯狂爆发） ==========
  const synergyCatalog = [
    { id:'barrage', name:'万剑弹幕', short:'弹幕', color:'#7ce8ff',
      t2:2, t4:4,
      desc2:'全队每累计 4 次普攻或技能命中，自动向近敌射出 1 道追踪星刃（120% 穿透威力）。',
      desc4:'星刃命中后分裂为 2 道折返星刃，每次触发令全队攻速 +15%（可叠 3 层，持续 3 秒）。',
      summary:'满屏飞剑、弹跳投射与高速分裂齐射流派' },
    { id:'plaguefire', name:'瘟疫毒火', short:'毒火', color:'#ff8a4c',
      t2:2, t4:4,
      desc2:'剧毒与灼烧跳伤加快 30%，且持续毒火伤害可触发会心暴击！',
      desc4:'带毒或燃烧的敌军倒下时引发【尸爆毒焰】，将异常传染给周围敌军并造成范围真伤！',
      summary:'剧毒叠层、焦土焚烧与尸爆连锁传染流派' },
    { id:'thunder', name:'雷霆极速', short:'雷霆', color:'#c4a0ff',
      t2:2, t4:4,
      desc2:'全队攻速 +12%、调息 -8%；暴击或施放技能时 35% 概率在目标头顶劈落连锁天雷！',
      desc4:'每触发 4 次落雷，降下【九天劫雷】重劈场上血量最高敌军，并使全队小技能调息 -1.2 秒！',
      summary:'极速攻速、超短冷却与天雷链电狂轰流派' },
    { id:'fortress', name:'金钟反震', short:'铁壁', color:'#ffd166',
      t2:2, t4:4,
      desc2:'全队防御 +5、护盾上限提至 55%；护盾吸收伤害时将 120% 伤害反震给周围敌军！',
      desc4:'每 5 秒为全队补充 10% 气血护盾，护盾存在期间全队威力 +22% 且受击减伤 18%！',
      summary:'叠盾抗压、受击反震与不死铁壁城防流派' },
    { id:'assassin', name:'极影刺杀', short:'刺杀', color:'#ff7ba9',
      t2:2, t4:4,
      desc2:'会心伤害倍率提升至 2.0 倍，且直接斩杀气血低于 20% 的普通兵与精英！',
      desc4:'每次斩杀或破招立即刷新踏风、回复 18 点真气，并在目标位置斩出十字猩红剑气！',
      summary:'超高暴击、残血秒杀与踏风残影收割流派' },
    { id:'siege', name:'墨家机关', short:'机关', color:'#80e5b8',
      t2:2, t4:4,
      desc2:'所有城关工事频率与威力 +25%，并在关前自动部署一座旋转【墨家连弩傀儡】协同齐射！',
      desc4:'工事命中叠加 4 秒破甲；每 12 秒全工事进入 5 秒【超载狂轰】（双倍射速 + 必爆火环）！',
      summary:'自动炮台、拒马火海与工事超载阵地流派' },
    { id:'wealth', name:'金银富甲', short:'富甲', color:'#ffe052',
      t2:2, t4:4,
      desc2:'击败敌军银两 +35%，刷装备/武功/奇遇/锻造消耗再降 15%！',
      desc4:'解锁【一掷千金】：每次施放技能额外向敌群抛射金镖暴雨（每存 100 两 +12% 伤害）！',
      summary:'滚雪球暴富、无限刷宝与以钱砸人神豪流派' },
    { id:'spirit', name:'真气天罡', short:'天罡', color:'#6ef0e0',
      t2:2, t4:4,
      desc2:'全队基础回气 +30%，合招与绝技范围扩大 20%，绝技威力 +18%！',
      desc4:'任意侠客施放绝技时，其余存活队友同步回复 22 点真气并绽放一次【共鸣星爆】！',
      summary:'真气永动、四人绝技接力与双阵合招轰炸流派' },
  ];

  // ========== 六枚星图「天星命格」（规则改写型大奇穴，4 点悟性即解锁，可免费切换） ==========
  const KEYSTONE_MIN_POINTS = 4;
  const keystoneCatalog = [
    { id:'blood_asura', name:'血祭修罗', tag:'残血狂战', color:'#ff6b6b', tags:['assassin','fortress'],
      tip:'放弃护盾（所有获盾转为 180% 等量修罗爆破真伤炸向四周）；每秒烧血 1.5%（不致死），每失 1% 血获 +1.2% 威力、+0.9% 攻速，击败回血翻倍！',
      tradeoff:'护盾转爆破 · 压血越残越狂' },
    { id:'endless_qi', name:'气海无穷', tag:'无限技能', color:'#6ef0e0', tags:['spirit','thunder'],
      tip:'普攻伤害降 40%，但全小技能调息额外 -28%，每次施放小技能额外回 14 点真气，绝技仅需 75 点真气即可施放！',
      tradeoff:'弃普攻 · 技能与绝技无缝连发' },
    { id:'lone_master', name:'孤胆剑尊', tag:'独侠超神', color:'#ffd859', tags:['assassin','barrage'],
      tip:'队内每少 1 人（相对 4 人），本侠客获 +28% 威力、+30% 气血、+15% 范围、+25% 回气；每 5 秒自动召出【孤影分身】协助齐射！',
      tradeoff:'单人 / 双人精锐极限养猪流' },
    { id:'iron_bastion', name:'以守代攻', tag:'重甲核爆', color:'#f2b35e', tags:['fortress','siege'],
      tip:'基础威力降 20%，但防御值的 280% 直接加为额外威力；每次获盾或受击均向周围发射追踪金钟震弹，受击 50% 概率触发强力反震！',
      tradeoff:'堆护甲与盾 · 挨打清全屏' },
    { id:'phantom_step', name:'千影踏风', tag:'分身瞬影', color:'#b89eff', tags:['thunder','assassin'],
      tip:'踏风冷却再降 32%，每次踏风在起点留下 4 秒【星影幻身】自动发射剑镖并在消失时自爆；每施放 3 次小技能自动刷新踏风！',
      tradeoff:'满场分身齐射 · 无限闪现破招' },
    { id:'element_fusion', name:'万象元素', tag:'聚变连锁', color:'#ff9654', tags:['plaguefire','barrage'],
      tip:'异常状态相遇触发剧烈【元素聚变】：毒+火→蚀焰传染爆；冰/缓+雷/暴→三链碎冰雷；破甲+印记→碎魂真伤并回气！',
      tradeoff:'混搭异常 · 全屏元素连锁聚变' },
  ];

  // 六派 18 条星图支脉对应的流派归属与 4星 / 7星共鸣加成
  const branchSynergy = {
    wudang: [
      { tag:'plaguefire', m4:{ area:12, spirit:16 }, t4:'太极寒域 · 范围+12% 回气+16%', m7:{ power:16, cdr:8 }, t7:'无极生生 · 威力+16% 调息-8%' },
      { tag:'barrage',    m4:{ crit:10, pierce:16 }, t4:'剑芒贯脉 · 会心+10% 穿透+16%', m7:{ power:20, hunt:18 }, t7:'人剑合一 · 威力+20% 猎杀+18%' },
      { tag:'thunder',    m4:{ speed:16, haste:12 }, t4:'踏斗步罡 · 攻速+16% 踏风-12%', m7:{ cdr:10, crit:10 }, t7:'天罡疾星 · 调息-10% 会心+10%' },
    ],
    shaolin: [
      { tag:'fortress',   m4:{ guard:6, health:18 }, t4:'金刚护体 · 防御+6 气血+18%', m7:{ guard:8, heal:5 }, t7:'不坏罗汉 · 防御+8 回血+5/s' },
      { tag:'thunder',    m4:{ area:16, pierce:18 }, t4:'梵音震荡 · 范围+16% 穿透+18%', m7:{ power:22, speed:14 }, t7:'怒目狮子 · 威力+22% 攻速+14%' },
      { tag:'spirit',     m4:{ spirit:22, ward:18 }, t4:'渡厄禅心 · 回气+22% 补给+18', m7:{ cdr:10, health:18 }, t7:'慈悲佛海 · 调息-10% 气血+18%' },
    ],
    tang: [
      { tag:'plaguefire', m4:{ power:14, area:14 }, t4:'五毒弥漫 · 威力+14% 范围+14%', m7:{ power:22, hunt:18 }, t7:'百蛊同悲 · 威力+22% 猎杀+18%' },
      { tag:'barrage',    m4:{ speed:18, reach:4 }, t4:'千机连发 · 攻速+18% 射程+4', m7:{ crit:12, pierce:20 }, t7:'追魂暴雨 · 会心+12% 穿透+20%' },
      { tag:'siege',      m4:{ haste:14, cdr:8 },   t4:'天罗地网 · 踏风-14% 调息-8%', m7:{ speed:18, dash:35 }, t7:'影杀机关 · 攻速+18% 踏风伤+35%' },
    ],
    emei: [
      { tag:'fortress',   m4:{ health:18, heal:4 }, t4:'甘露滋养 · 气血+18% 回血+4/s', m7:{ guard:6, cdr:10 }, t7:'青莲常驻 · 防御+6 调息-10%' },
      { tag:'barrage',    m4:{ speed:16, crit:8 },  t4:'飞花连舞 · 攻速+16% 会心+8%', m7:{ power:20, area:16 }, t7:'满天花雨 · 威力+20% 范围+16%' },
      { tag:'spirit',     m4:{ spirit:24, force:25 }, t4:'佛光照夜 · 回气+24% 绝技+25%', m7:{ ward:25, power:16 }, t7:'长明普度 · 补给+25 威力+16%' },
    ],
    beggar: [
      { tag:'assassin',   m4:{ stride:18, haste:14 }, t4:'醉影惊鸿 · 移速+18% 踏风-14%', m7:{ crit:14, leech:6 }, t7:'逍遥无双 · 会心+14% 吸生+6' },
      { tag:'fortress',   m4:{ power:16, health:16 }, t4:'龙气护体 · 威力+16% 气血+16%', m7:{ area:20, pierce:20 }, t7:'亢龙有悔 · 范围+20% 穿透+20%' },
      { tag:'plaguefire', m4:{ speed:16, cdr:8 },   t4:'棒影缠丝 · 攻速+16% 调息-8%', m7:{ power:20, hunt:20 }, t7:'天下无狗 · 威力+20% 猎杀+20%' },
    ],
    spear: [
      { tag:'plaguefire', m4:{ area:16, force:22 }, t4:'圣火延烧 · 范围+16% 绝技+22%', m7:{ power:22, spirit:20 }, t7:'焚天烈焰 · 威力+22% 回气+20%' },
      { tag:'assassin',   m4:{ crit:12, hunt:18 },  t4:'怒火破军 · 会心+12% 猎杀+18%', m7:{ pierce:24, power:20 }, t7:'一枪定鼎 · 穿透+24% 威力+20%' },
      { tag:'thunder',    m4:{ stride:16, dash:40 }, t4:'赤焰奔雷 · 移速+16% 踏风伤+40%', m7:{ haste:16, speed:18 }, t7:'乾坤疾锋 · 踏风-16% 攻速+18%' },
    ],
  };

  // ========== 四大奇门锦囊道具（战场可随时一键触发的战术秘宝） ==========
  const gadgetCatalog = [
    { id:'bomb',  key:'Z', name:'霹雳火雷', cost:65, cd:8, color:'#ff7d38', tags:['siege','plaguefire'],
      tip:'向敌群最密集处轰落 3 颗霹雳火雷，大范围破甲、晕眩 1.8 秒并叠满圣火！' },
    { id:'frost', key:'X', name:'冰魄寒玉', cost:70, cd:10, color:'#7ce8ff', tags:['assassin','thunder'],
      tip:'瞬间冻结全场普通与精英 3.5 秒（削减首领蓄力 1.2 秒），全队 5 秒内暴击 +35%！' },
    { id:'wine',  key:'C', name:'狂战烈酒', cost:75, cd:12, color:'#ffbe44', tags:['spirit','thunder'],
      tip:'全队沸血 8 秒：攻速 +45%、小技能冷却流转翻倍、全队立回 40 点真气！' },
    { id:'array', key:'V', name:'墨家奇门阵', cost:85, cd:14, color:'#8cf0b8', tags:['siege','barrage'],
      tip:'在战场中央部署 14 秒【八卦剑阵】，自动向四周狂射星刃并持续给阵内队友加盾！' },
  ];

  function path(name, nodes, traits, special, apex, crossing) {
    return { name, names: nodes.split(' '), traits: Array.from(traits), special, apex, crossing };
  }
  const cast = (id, school, name, color, base, move, art, passive, secret, branches) => ({
    id, school, name, color, base, move, art, passive, secret, branches,
  });

  // 收紧 1 级基础面板与初始射程，突出通过银两刷装备、刷武功、刷奇遇与星图神兵后的强劲成长跨度。
  // 基础值依次为：气血、护体、威力、出招间隔、射程、移速。
  const heroes = [
    cast('wudang', '武当', '沈听澜', '#7ce3e4', [285, 5, 9, .9, 26, 62],
      '太极剑', '御剑刻下【太极剑印】，剑牢控阵、剑气分光、两仪引爆刷冷，七截阵引天剑齐落。',
      { name:'太极剑印', tip:'技能与每第 3 轮普攻刻下剑印（至多 3 层）；施放技能后下次普攻强化穿刺并叠印。手动踏风可取剑印接续追锋。' },
      ['真武七截阵', '落阵七剑，引爆阵内所有剑印召唤额外天剑；布在剑牢地脉上范围与威力大增。'], [
        path('太极', '起势 揽雀 单鞭 云手 白鹤 野马 如封', '距迅气广血势息',
          ['ice', '如封似闭', '每第三次出剑定身目标 1.8 秒，首领时长减半。'],
          ['winter', '太极云手', '每第三剑阵以柔劲定身周围敌人，造成 3 倍威力内伤。攻速降低 12%。', { speed: -12 }],
          ['两仪', { reach: 4, spirit: 20 }]),
        path('剑阵', '神门 截脉 柔云 灵枢 剑意 断岳 归元', '力破猎锐灵力迅',
          ['swordMark', '神门十三剑', '飞剑命中半血以下或带 2 层剑印的敌人时，伤害提高 60%。'],
          ['united', '万剑归一', '三剑化为一剑，造成 5 倍威力并完全穿甲。出招间隔延长 25%。'],
          ['飞渡', { crit: 8, dash: 35 }]),
        path('北斗', '天枢 天璇 天玑 天权 玉衡 开阳 摇光', '迅行距锐风灵势',
          ['ladder', '梯云纵', '踏风冷却缩短 30%，落地时震退附近敌人并刻下剑印。'],
          ['comet', '天罡剑雨', '每次出剑向附近至多四名敌人各发一柄双倍威力飞剑。主目标剑伤降 20%。'],
          ['云路', { speed: 10, stride: 12 }]),
      ]),
    cast('shaolin', '少林', '行岳', '#ffcb75', [440, 10, 20, 1.06, 12, 66],
      '伏魔杖', '贴身扛阵积攒【金刚禅意】，护阵蓄力、伏虎破甲、狮吼共振连晕、神掌金莲连爆。',
      { name:'金刚禅意', tip:'受击、护盾吸收与出招积攒禅意；满 100 点进入金刚怒目，强化下次招式并减伤 20%。' },
      ['如来神掌', '金掌镇地无敌 4 秒；引爆范围内破甲与晕眩目标，各震起一道金莲余波。'], [
        path('金刚', '铁布 金钟 易筋 洗髓 般若 罗汉 不坏', '甲息血甲气血息',
          ['rebound', '易筋经', '每次受击反弹自身防御 3 倍的伤害，并额外积攒 8 点禅意。'],
          ['bastion', '金刚不坏体', '每次普攻附加防御 3 倍伤害。移速降低 25%。', { stride: -25 }],
          ['罗汉堂', { guard: 3, health: 12 }]),
        path('狮吼', '开山 韦陀 降魔 镇海 震岳 乘势 梵音', '力距破广迅力势',
          ['quake', '狮子吼', '第三棍震地范围扩大 50%，并晕眩普通敌人 1.2 秒。'],
          ['roar', '梵音震岳', '每两棍发动一次震地且伤害翻倍，其他棍法伤害降低 25%。'],
          ['达摩院', { power: 10, pierce: 15 }]),
        path('渡厄', '持戒 布施 忍辱 精进 禅定 慈悲 舍身', '气灯息灵风势饮',
          ['ferry', '一苇渡江', '踏风冷却缩短 20%。每穿过一人回复 2% 气血，无敌延长 0.6 秒。'],
          ['vow', '舍身护法', '施展绝技后修复关灯 80 点，绝技伤害降低 25%。', { force: -25 }],
          ['化缘', { leech: 3, spirit: 15 }]),
      ]),
    cast('tang', '唐门', '唐疏影', '#d8a0ff', [250, 4, 11, .59, 25, 77],
      '追魂镖', '毒雾封阵叠【千机剧毒】，飞轮穿雾淬毒三叉，透骨穿雾扩散，暴雨梨花引爆全场。',
      { name:'千机剧毒', tip:'剧毒可叠至 5 层；接住折返飞轮或触发毒爆后进入 3 秒【连珠】疾射态。' },
      ['暴雨梨花针', '三轮扇形针雨；引爆 3 层以上毒敌，命中毒雾时炸出漫天毒针清扫四周。'], [
        path('毒经', '淬毒 腐骨 蛇信 毒经 九叶 离魂 万蛊', '力迅广气猎锐力',
          ['virulent', '淬毒', '每层毒的持续伤害提高 80%。'],
          ['plague', '万蛊噬心', '带毒者倒下时向周围施三层毒，并造成 2 倍威力毒爆。镖伤降 20%。'],
          ['淬锋', { power: 9, speed: 9 }]),
        path('千机', '簧机 轻弦 针雨 玄铁 断筋 燕返 透骨', '迅锐破灵猎距迅',
          ['fork', '子母镖', '另向附近两名敌人发射一枚带毒飞镖。'],
          ['detonate', '断脉奇针', '优先追击带毒者。叠满毒层时清空毒层并引爆 4.2 倍穿甲毒爆。'],
          ['指间', { crit: 7, reach: 4, area: 8 }]),
        path('暗器', '隐踪 伏线 追月 蹑影 无声 天罗 暗星', '行风血冲灵气饮',
          ['veil', '含沙射影', '踏风后额外无敌 1.2 秒，并进入连珠疾射。'],
          ['trap', '满天花雨', '踏风时向全场施两层毒，踏风直接伤害减半。'],
          ['迷踪', { haste: 10, guard: 2 }]),
      ]),
    cast('emei', '峨眉', '叶知微', '#ffadcc', [305, 6, 17, .89, 23, 65],
      '金顶绵掌', '甘露莲池急流助阵，拂花入池弹射【花绽】，莲心护环引爆印记，佛光全池共鸣。',
      { name:'青莲花绽', tip:'技能为敌人刻下【落花印】；满 3 层或被莲心引爆时绽放，造成真伤并治疗伤员。' },
      ['佛光普照', '全队开莲疗伤添油；引爆场上全部甘露莲池与护体莲环，同步绽放双倍佛光。'], [
        path('清心', '甘露 杨柳 净心 莲台 慈航 普善 菩提', '息血气息甲饮血',
          ['lotus', '清心普善咒', '每两次出掌便恢复一次气血并给敌人添一层落花印。'],
          ['bloom', '峨眉九阳功', '每次出掌疗伤时，向周围迸发气血上限 15% 内劲。基础威力降 15%。', { power: -15 }],
          ['洗心', { health: 12, heal: 2 }]),
        path('绵掌', '飘雪 穿云 拂柳 分花 落英 飞絮 回风', '迅距锐广猎力破',
          ['petals', '飘雪穿云掌', '飞花再多弹跳三名敌人，每次命中均刻下落花印。'],
          ['mirror', '截手九式', '飞花命中附加 65% 掌影伤害。每次出掌疗伤量减半。'],
          ['溪桥', { speed: 12, crit: 6 }]),
        path('佛光', '灯草 续焰 祈福 烛心 济世 回春 绛雪', '灯气势灵气甲势',
          ['shelter', '慈航普度', '每十连斩，峨眉回复 12 点基础真气，并为全队存活侠客恢复 4% 气血。'],
          ['beacon', '莲台渡厄', '绝技再补关灯 90 点灯油并定身全场 3 秒。绝技伤害降低 35%。', { force: -35 }],
          ['平渡', { spirit: 16, ward: 20 }]),
      ]),
    cast('beggar', '丐帮', '陆九', '#b9e98d', [360, 8, 16, .73, 14, 80],
      '打狗棒', '游斗叠【醉意】越打越狂，擒龙聚怪刷龙掌、亢龙撞群连爆、醉步疾攻刷冷、无狗收割。',
      { name:'醉意连打', tip:'技能与闪避叠【醉意】（提速暴击）；2.5 秒内接续不同技能触发【行云流水】逐段增伤！' },
      ['天下无狗', '随身旋扫三圈，每层醉意扩大范围；末圈对破绽敌人重爆并挥出游龙贯阵。'], [
        path('逍遥游', '踏浪 逐风 轻身 掠影 扶摇 醉步 无影', '行风甲血息冲风',
          ['elude', '逍遥游', '每第三次受普攻时闪避，闪避额外叠 1 层醉意。'],
          ['counter', '神龙摆尾', '闪避时回身扫击周围敌人，造成 3 倍威力。防御降 3 点。', { guard: -3 }],
          ['醉意', { guard: 2, heal: 2 }]),
        path('降龙', '潜龙 见龙 飞龙 或跃 亢龙 双龙 战野', '力迅广破力猎距',
          ['sweep', '震惊百里', '棒风额外波及四人，普攻范围扩大 8 格。'],
          ['dragon', '龙战于野', '每第四击朝目标打出贯穿游龙，造成 4 倍威力。攻速降 15%。', { speed: -15 }],
          ['临江', { power: 11, dash: 28 }]),
        path('打狗', '斜打 拨狗 横打 夺杖 惊蛇 压背 棒头', '距灵迅势猎饮血',
          ['snare', '缠字诀', '攻击已减速或破绽敌人时增伤 65%。'],
          ['whirl', '棒转乾坤', '踏风后旋身重击身边敌人，造成 3 倍威力并减速。冷却延 15%。', { haste: -15 }],
          ['云梯', { stride: 16, speed: 10 }]),
      ]),
    cast('spear', '明教', '燕红缨', '#ff9165', [330, 7, 19, .98, 20, 76],
      '烈焰长枪', '红缨长枪贯阵叠【圣火】，炎枪扫火墙延展火海，燎原化火龙卷，引爆核爆化身战神。',
      { name:'圣火焚天', tip:'枪招叠加【圣火】（至多 5 层）；引爆不熄余火并进入【圣火化身】，大幅强化战意与冷却。' },
      ['圣火燎原', '三道火枪长浪叠满圣火并留焦土；扫过火墙时立即连环爆燃化作火龙卷！'], [
        path('圣火', '火种 圣火 余烬 流火 赤地 焦土 燎原', '力势广迅力破猎',
          ['ember', '地狱火', '每次战意爆发都叠 2 层圣火并灼烧 3 秒。'],
          ['inferno', '天火燎原', '灼烧伤害翻三倍，常规普攻直接伤害降低 20%。'],
          ['燃心', { force: 25, power: 9 }]),
        path('怒火', '点钢 斩将 透阵 逆鳞 夺旗 长虹 飞将', '锐猎距灵力锐破',
          ['fury', '怒火连斩', '每第三枪便能爆发一次战意。'],
          ['execution', '焚天龙枪', '战意一枪伤害变为 3.5 倍，枪锋收束穿透但必定暴击。'],
          ['远征', { hunt: 16, reach: 4, area: 8 }]),
        path('乾坤', '挪移 借力 奔雷 策马 横江 追命 断水', '行冲风甲血饮冲',
          ['cavalry', '乾坤大挪移', '踏风后下一枪必定爆发战意并减炎枪冷却 1.5 秒。'],
          ['rush', '烽火连城', '踏风伤害翻倍。命中至少三人返还一半冷却。气血上限降 15%。', { health: -15 }],
          ['回缰', { haste: 10, leech: 3 }]),
      ]),
  ];

  // 技能定义：收紧 1 级基础范围，配备专属副属性加成 (scaling)、成长系数 (growth)、3/5 级质变与连招提示。
  const skill = (id,name,cooldown,tip,shape,reach,radius=0,arc=0,extra={}) =>
    ({ id,name,cooldown,tip,shape,reach,radius,arc,aimable:['line','fan','spot','rays'].includes(shape),...extra });
  const finisher = (id,shape,reach,radius,arc,extra={}) => skill(id,'',0,'',shape,reach,radius,arc,extra);

  const techniques = {
    wudang: [
      skill('blade','剑气',5.2,'飞剑贯穿一线减速并刻 1 层剑印。命中定身者或穿剑阵时分裂 3 柄追剑！','line',58,5.5,0,{
        scaling:{ stat:'spirit', factor:.009, text:'真气获取' },
        growth:{ power:.22, cd:.08, area:.09 },
        synergy:'联动【剑牢】：命中定身或穿剑阵分裂追剑',
        r3:'分光追剑增至 4 柄', r5:'剑气宽度大增且直接刻 2 层剑印',
      }),
      skill('prison','剑牢',10,'落点定身并留 4 秒剑阵地脉，将圈内敌人剑印补至 2 层。','spot',52,17,0,{
        scaling:{ stat:'crit', factor:.012, text:'会心' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【剑气/七截阵】：留剑阵地脉增幅后续技能',
        r3:'地脉持续延至 5.5 秒并持续减速', r5:'剑阵落地立即召 2 剑协同定身',
      }),
      skill('yin','两仪',12,'震退身旁敌人、获 14% 护盾并刷新踏风；引爆周围剑印，每层减 A/S 调息 1.1 秒！','self',24,0,0,{
        scaling:{ stat:'spirit', factor:.008, text:'真气获取' },
        growth:{ power:.22, cd:.09, area:.1 },
        synergy:'联动【剑印】：引爆剑印返还真气与冷却',
        r3:'护盾增至 20%，引爆额外回气', r5:'引爆剑印同时在原地落下一柄重剑',
      }),
      finisher('array','spot',58,25,0,{
        scaling:{ stat:'spirit', factor:.01, text:'真气获取' },
        growth:{ power:.24, cd:0, area:.1 },
        synergy:'联动【剑牢/剑印】：地脉内范围+25%威力+35%，每层剑印追加天剑',
        r3:'基础落剑增至 9 柄', r5:'终剑化作巨型太极星陨重斩全场',
      }),
    ],
    shaolin: [
      skill('staff','伏虎',5,'扇面重扫破甲 4.5 秒。命中嘲讽或晕眩目标时追加震地并回血。手动招架成功可立刻接伏虎反击。','fan',26,0,1.02,{
        scaling:{ stat:'def', factor:.055, text:'防御' },
        growth:{ power:.22, cd:.08, area:.1 },
        synergy:'联动【护阵/狮吼】：打受控目标触发二段震地回血',
        r3:'二段震地范围再扩 30%', r5:'伏虎附带 25% 最大气血护盾汲取',
      }),
      skill('taunt','护阵',11.5,'获 20% 护盾并嘲讽小兵 4 秒，积攒 35 点禅意；期间施放伏虎/狮吼额外附带金钟震波！','self',32,0,0,{
        scaling:{ stat:'max', factor:.0005, text:'最大气血' },
        growth:{ power:.18, cd:.08, area:.1 },
        synergy:'联动【伏虎/狮吼】：护阵态下增幅 A/D 范围与反震',
        r3:'护盾期间减伤 20%，禅意额外 +20', r5:'护阵结束自动引爆剩余盾量反震',
      }),
      skill('roar','狮吼',9,'音浪震晕周围小兵 1.6 秒。命中破甲敌人触发声波共振连锁震伤并缩短伏虎调息！','self',26,0,0,{
        scaling:{ stat:'def', factor:.06, text:'防御' },
        growth:{ power:.22, cd:.08, area:.1 },
        synergy:'联动【伏虎/护阵】：破甲目标声波共振，护阵态范围+35%',
        r3:'共振波额外延长破甲 2 秒', r5:'共振连锁可再次跳跃并附带巨额真伤',
      }),
      finisher('palm','spot',44,29,0,{
        scaling:{ stat:'max', factor:.0018, text:'最大气血' },
        growth:{ power:.25, cd:0, area:.1 },
        synergy:'联动【破甲/晕眩/满禅意】：每个破甲或晕眩目标原地爆开金莲余波',
        r3:'无敌增至 4.8 秒并震退附带破甲', r5:'金掌落下后二段余震再镇全场',
      }),
    ],
    tang: [
      skill('pierce','透骨',4.8,'毒针穿透叠毒，每层毒增伤 35%。穿过毒雾时向全雾敌人扩散毒层并减飞轮 2 秒调息！','line',60,4.5,0,{
        scaling:{ stat:'pierce', factor:.012, text:'穿透' },
        growth:{ power:.22, cd:.08, area:.09 },
        synergy:'联动【毒雾/飞轮】：穿雾全场扩毒并刷新飞轮',
        r3:'毒针变双发齐射', r5:'命中 4 层以上毒敌直接触发小毒爆',
      }),
      skill('mist','毒雾',10.5,'投掷机关毒罐留 3.5 秒毒雾，每秒叠毒减速。是飞轮淬毒与暴雨绽放的核心场域！','spot',52,18,0,{
        scaling:{ stat:'speed', factor:.008, text:'攻速' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【飞轮/透骨/暴雨】：飞轮穿雾淬毒三叉，大招穿雾爆射',
        r3:'毒雾持续延至 4.5 秒，减速加剧', r5:'毒雾每次脉冲额外叠加 2 层剧毒',
      }),
      skill('wheel','飞轮',7.8,'飞轮去回双段叠毒，穿毒雾后折返散出毒刃。手动施放时，飞轮折返瞬间朝你当时的位置飞回。接轮疾攻并缩短透骨调息。','line',52,7,0,{
        scaling:{ stat:'speed', factor:.009, text:'攻速' },
        growth:{ power:.22, cd:.09, area:.09 },
        synergy:'联动【毒雾】：穿雾淬毒扩大、延长毒雾并折返三叉',
        r3:'连珠疾攻持续延至 4.2 秒', r5:'折返必发五叉扇形毒刃',
      }),
      finisher('needles','fan',68,0,.72,{
        scaling:{ stat:'speed', factor:.01, text:'攻速' },
        growth:{ power:.24, cd:0, area:.09 },
        synergy:'联动【毒雾/毒层】：引爆 ≥3 层毒敌；命中毒雾炸出全屏毒针',
        r3:'针雨增至 4 轮', r5:'每轮针雨均附带穿甲暴击与毒爆波',
      }),
    ],
    emei: [
      skill('flurry','拂花',4.8,'挥出飞花扇面减速并刻 1 层落花印。打入甘露莲池时弹射绽放，立刻触发花绽并加血！','fan',40,0,.76,{
        scaling:{ stat:'max', factor:.0012, text:'最大气血' },
        growth:{ power:.22, cd:.08, area:.1 },
        synergy:'联动【甘露/花绽】：打入莲池立即弹射花绽回血',
        r3:'一次刻下 2 层落花印', r5:'花瓣折返二段扫击',
      }),
      skill('heal','莲心',11,'为最虚弱队友回血加盾，套护体莲环并引爆全场落花印。手动时可指定先救谁。','ally',0,12,0,{
        scaling:{ stat:'heal', factor:.04, text:'每秒回血' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【落花印/佛光】：引爆全场落花印，莲环随佛光共鸣',
        r3:'护体莲环同时给队友 +20% 攻速', r5:'同时为两名最虚弱队友挂上护体莲环',
      }),
      skill('spring','甘露',12,'落点绽放 3.5 秒莲池，每秒伤敌叠印、疗伤，并让池中队友攻速与调息流转加快！','spot',48,19,0,{
        scaling:{ stat:'max', factor:.001, text:'最大气血' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【拂花/佛光】：池内队友急速，拂花入池弹射，佛光双倍共鸣',
        r3:'莲池持续延至 4.8 秒，疗伤提升', r5:'莲池边缘每秒自动飞花追击外敌',
      }),
      finisher('lotus','team',24,0,0,{
        scaling:{ stat:'max', factor:.0016, text:'最大气血' },
        growth:{ power:.24, cd:0, area:.1 },
        synergy:'联动【甘露/莲心】：引爆所有莲池与莲环，同步绽放双倍佛光与花绽',
        r3:'关灯添油 +25 点，全队获 15% 护盾', r5:'佛光所及之处全部留下持续莲池',
      }),
    ],
    beggar: [
      skill('dragon','龙掌',6,'刚猛龙劲击退一线敌人，撞到友敌触发【龙震碰撞】震晕爆伤！擒龙后进化为双龙【亢龙有悔】！','line',46,8,0,{
        scaling:{ stat:'stride', factor:.01, text:'身法移速' },
        growth:{ power:.23, cd:.08, area:.1 },
        synergy:'联动【擒龙】：聚怪后刷新龙掌并进化双龙，撞群引发连爆',
        r3:'龙震碰撞额外破甲 3 秒', r5:'常驻双龙并出，击退距离与撞伤大增',
      }),
      skill('hook','擒龙',8.8,'将扇面敌人强力聚拢到身前并施加 4 秒【破绽】(易伤 25%)；聚到 ≥2 人立即刷新龙掌！','fan',36,0,1.06,{
        scaling:{ stat:'stride', factor:.008, text:'身法移速' },
        growth:{ power:.2, cd:.09, area:.1 },
        synergy:'联动【龙掌/天下无狗】：聚怪挂破绽、刷新并强化龙掌',
        r3:'聚怪同时叠加 2 层醉意', r5:'破绽易伤增至 40% 且聚怪附带短晕',
      }),
      skill('drunk','醉步',11.5,'无敌 1.5 秒并反扫叠 2 层醉意，普攻缩短擒龙与龙掌调息。手动时可拖动换侧，在落点反扫。','self',23,0,0,{
        scaling:{ stat:'stride', factor:.01, text:'身法移速' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【连招刷冷】：狂醉疾攻普攻狂刷 A/S 冷却',
        r3:'无敌延至 2 秒，狂醉暴击 +20%', r5:'反扫同时喷吐酒火点燃减速周围',
      }),
      finisher('whirl','self',30,0,0,{
        scaling:{ stat:'stride', factor:.012, text:'身法移速' },
        growth:{ power:.24, cd:0, area:.1 },
        synergy:'联动【醉意/破绽】：每层醉意扩大旋扫范围，收割破绽并挥出终结游龙',
        r3:'旋扫增至 4 圈且全程减伤 35%', r5:'每圈均向敌群射出贯穿小游龙',
      }),
    ],
    spear: [
      skill('flame','炎枪',5,'红缨长枪扇面烈焰横扫叠 2 层圣火。扫过火墙时触发【风助火势】，将火墙吹展成蔓延火海！','fan',32,0,.86,{
        scaling:{ stat:'force', factor:.007, text:'绝技威力' },
        growth:{ power:.22, cd:.08, area:.1 },
        synergy:'联动【火墙】：扫过火墙吹展蔓延火海并立即结算一次灼爆',
        r3:'炎枪横扫叠加 3 层圣火', r5:'炎枪变双段回马十字烈焰扫',
      }),
      skill('wall','火墙',10.5,'沿方向铺下 4 秒烈焰火墙，每秒叠圣火灼伤。可被炎枪吹展、被燎原引燃化作火龙卷！','line',54,8,0,{
        scaling:{ stat:'force', factor:.007, text:'绝技威力' },
        growth:{ power:.2, cd:.08, area:.1 },
        synergy:'联动【炎枪/圣火燎原】：可吹展成火海，或被大招燃成火龙卷',
        r3:'火墙宽度 +25% 且附带破甲', r5:'同时铺下双轨交叉焚天火墙',
      }),
      skill('fuse','引爆',8.8,'引爆身边圣火，保留余火并进入圣火化身。手动施放时可点燃一处相交的火墙，卷起回火扫过圈外敌人。','self',38,0,0,{
        scaling:{ stat:'hunt', factor:.01, text:'猎杀增伤' },
        growth:{ power:.24, cd:.09, area:.1 },
        synergy:'联动【圣火/火墙】：按层数核爆且不熄余火，进战神化身刷冷',
        r3:'圣火化身额外 +25% 攻速并立刻战意', r5:'引爆波及周围未燃敌军并传递满层圣火',
      }),
      finisher('inferno','rays',70,9,.4,{
        scaling:{ stat:'force', factor:.009, text:'绝技威力' },
        growth:{ power:.25, cd:0, area:.1 },
        synergy:'联动【火墙/引爆】：扫过火墙化作火龙卷，沿途叠满圣火留焦土',
        r3:'火浪增至五道烈焰', r5:'火浪尽头全部炸开巨型炎爆环',
      }),
    ],
  };

  const skillPower = {
    blade:1.55, prison:1.08, yin:1.05, array:.9, staff:.98, roar:.72, palm:2.25,
    pierce:.8, mist:.28, wheel:.7, needles:.78, flurry:.92, spring:.38, lotus:1.82,
    dragon:1.18, hook:.65, drunk:.88, whirl:.86, flame:.84, wall:.44, fuse:.42, inferno:1.6,
  };

  // 六大门派专属星座树：完全不同的几何形状、拓扑连接与视觉底纹。
  // 每张树包含 30 个星位（3 脉 × 10 位：每脉内索引 0..6 为 minor(其中 5 是 major 心法、8 是 key 绝学、9 是 bridge 渡脉)）。
  // 下面每条脉的 10 个点位顺序固定为：[0,1,2,3,4, 5(major), 6,7, 8(key), 9(bridge)]
  const constellationLayouts = {
    wudang: {
      title: '紫微北斗星象',
      accent: '#7ce3e4',
      // 北斗勺柄(上) + 七星剑锋(右下) + 天枢斗魁(左下)
      branches: [
        [[0,-98],[-62,-162],[52,-176],[-128,-242],[24,-256],[-40,-272],[-152,-338],[-56,-364],[-130,-412],[106,-116]],
        [[92,38],[172,14],[144,108],[254,48],[214,174],[248,118],[328,116],[292,228],[384,186],[82,166]],
        [[-88,42],[-172,22],[-134,116],[-258,72],[-212,188],[-260,148],[-342,156],[-282,256],[-374,234],[-138,-68]],
      ],
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,4],[2,5],[3,6],[4,6],[5,6],[5,7],[6,8],[7,8],[8,9],[2,10],[10,12]],
        [[0,11],[11,12],[11,13],[12,14],[13,15],[14,16],[15,16],[12,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[13,20],[20,23]],
        [[0,21],[21,22],[21,23],[22,24],[23,25],[24,26],[25,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[22,30],[30,2]],
      ],
      art: 'M0 0 L0 -98 L-62 -162 L-128 -242 L-152 -338 L-130 -412 M0 0 L92 38 L248 118 L384 186 M0 0 L-88 42 L-260 148 L-374 234',
    },
    shaolin: {
      title: '须弥金刚坛城',
      accent: '#ffcb75',
      // 下方厚重金刚莲座 + 顶部须弥宝塔 + 左右双禅轮
      branches: [
        [[0,104],[-94,148],[94,148],[-176,226],[176,226],[0,214],[-118,324],[118,324],[0,392],[204,88]],
        [[0,-104],[-88,-154],[88,-154],[-142,-248],[142,-248],[0,-226],[-86,-334],[86,-334],[0,-404],[-204,-68]],
        [[112,-14],[182,-96],[184,18],[274,-128],[286,44],[268,-44],[354,-92],[358,20],[408,-38],[-154,18]],
      ],
      // 少林改用对称宝塔/莲座/金刚杵：第三脉向右展开，对称平衡再借渡脉连左侧
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,4],[3,5],[2,6],[3,6],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9],[3,10],[10,23]],
        [[0,11],[11,12],[11,13],[12,14],[13,15],[12,16],[13,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[12,20],[20,30]],
        [[0,21],[21,22],[21,23],[22,24],[23,25],[22,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[0,30],[30,2]],
      ],
      art: 'M-220 226 L0 392 L220 226 L0 104 Z M-150 -248 L0 -404 L150 -248 L0 -104 Z M112 -14 L268 -128 L408 -38 L286 44 Z',
    },
    tang: {
      title: '天罗毒蝎星网',
      accent: '#d8a0ff',
      // 毒经：右上天蝎曲尾；千机：左上三叉暗镖；暗器：下方宽阔蛛网多交叉连线
      branches: [
        [[86,-56],[172,-32],[136,-132],[266,-68],[216,-208],[242,-134],[334,-154],[266,-296],[368,-268],[28,-178]],
        [[-88,-54],[-178,-26],[-134,-138],[-274,-52],[-206,-218],[-254,-132],[-358,-108],[-294,-274],[-394,-204],[-196,68]],
        [[0,98],[-96,158],[96,158],[-198,214],[198,214],[0,204],[-122,314],[122,314],[0,396],[196,68]],
      ],
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,3],[2,4],[3,5],[4,6],[5,6],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9],[3,10],[10,13]],
        [[0,11],[11,12],[11,13],[12,13],[12,14],[13,15],[14,16],[15,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[12,20],[20,24]],
        [[0,21],[21,22],[21,23],[22,23],[22,24],[23,25],[22,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[25,30],[30,2]],
      ],
      art: 'M0 0 L86 -56 L172 -32 L266 -68 L334 -154 L368 -268 L266 -296 M0 0 L-88 -54 L-254 -132 L-394 -204 M-198 214 L0 204 L198 214 L0 396 Z',
    },
    emei: {
      title: '青莲织女星河',
      accent: '#ffadcc',
      // 三瓣柔美弧线青莲花瓣，呈 120° 涡旋曲线优雅绽放
      branches: [
        [[18,-102],[-68,-156],[88,-148],[-106,-244],[118,-238],[8,-248],[-62,-338],[82,-334],[12,-408],[172,-78]],
        [[88,54],[176,12],[124,132],[268,46],[194,202],[226,128],[332,126],[262,266],[362,216],[-12,188]],
        [[-94,44],[-128,136],[-178,12],[-198,214],[-268,46],[-230,134],[-266,278],[-336,128],[-366,222],[-172,-78]],
      ],
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,4],[3,5],[2,6],[3,6],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9],[3,10],[10,12]],
        [[0,11],[11,12],[11,13],[12,14],[13,15],[12,16],[13,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[13,20],[20,22]],
        [[0,21],[21,22],[21,23],[22,24],[23,25],[22,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[23,30],[30,2]],
      ],
      art: 'M0 0 Q-120 -200 12 -408 Q135 -200 0 0 M0 0 Q260 -10 362 216 Q160 220 0 0 M0 0 Q-160 220 -366 222 Q-260 -10 0 0',
    },
    beggar: {
      title: '东方苍龙七宿',
      accent: '#b9e98d',
      // 整张星图化作腾跃青龙：左下龙尾(逍遥游) → 中右龙首(降龙) → 左上龙脊爪(打狗)
      branches: [
        [[-78,66],[-158,52],[-112,146],[-248,96],[-178,224],[-238,174],[-328,184],[-246,304],[-368,284],[-24,186]],
        [[96,-28],[172,-96],[178,34],[264,-138],[272,38],[264,-52],[342,-162],[354,-18],[410,-104],[144,142]],
        [[-46,-90],[-134,-128],[26,-168],[-226,-178],[-24,-256],[-128,-228],[-268,-268],[-106,-338],[-228,-368],[114,-192]],
      ],
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,4],[3,5],[2,6],[3,6],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9],[3,10],[10,13]],
        [[0,11],[11,12],[11,13],[12,14],[13,15],[12,16],[13,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[13,20],[20,10]],
        [[0,21],[21,22],[21,23],[22,24],[23,25],[22,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[23,30],[30,12]],
      ],
      art: 'M-368 284 Q-220 180 -78 66 Q0 0 96 -28 Q260 -60 410 -104 M0 0 Q-120 -180 -228 -368',
    },
    spear: {
      title: '圣火朱雀双翼',
      accent: '#ff9165',
      // 圣火：正上熊熊主焰冠；怒火：右下展翅羽翼；乾坤：左下展翅羽翼
      branches: [
        [[0,-98],[-74,-166],[74,-166],[-112,-256],[112,-256],[0,-244],[-76,-342],[76,-342],[0,-412],[146,-102]],
        [[98,26],[186,-16],[164,98],[286,-22],[246,144],[264,56],[364,28],[328,176],[408,112],[0,162]],
        [[-98,26],[-164,98],[-186,-16],[-246,144],[-286,-22],[-264,56],[-328,176],[-364,28],[-408,112],[-146,-102]],
      ],
      branchEdges: [
        [[0,1],[1,2],[1,3],[2,4],[3,5],[2,6],[3,6],[4,7],[5,8],[6,7],[6,8],[7,9],[8,9],[3,10],[10,12]],
        [[0,11],[11,12],[11,13],[12,14],[13,15],[12,16],[13,16],[14,17],[15,18],[16,17],[16,18],[17,19],[18,19],[13,20],[20,22]],
        [[0,21],[21,22],[21,23],[22,24],[23,25],[22,26],[23,26],[24,27],[25,28],[26,27],[26,28],[27,29],[28,29],[23,30],[30,2]],
      ],
      art: 'M0 -412 L-112 -256 L0 -98 L112 -256 Z M0 0 L186 -16 L408 112 L246 144 Z M0 0 L-186 -16 L-408 112 L-246 144 Z',
    },
  };

  function chart(hero, index) {
    hero.skills = techniques[hero.id];
    hero.weapons = weaponCatalog[hero.id];
    for (const item of hero.skills) {
      if (skillPower[item.id]) item.power = skillPower[item.id];
      if (item.id === 'yin') item.shield = 14;
      if (item.id === 'taunt') item.shield = 20;
      if (item.id === 'heal') Object.assign(item, { heal: 16, shield: 12 });
      if (item.id === 'spring') item.heal = 4.5;
      if (item.id === 'lotus') Object.assign(item, { heal: 30, oil: 45 });
    }
    [hero.skills[3].name, hero.skills[3].tip] = hero.secret;
    const layout = constellationLayouts[hero.id];
    hero.constellation = { title: layout.title, accent: layout.accent, art: layout.art };
    const nodes = [{ id: 0, x: 0, y: 0, name: hero.move, desc: hero.art, type: 'root', links: [] }];
    const edges = [];
    const add = (x, y, type, branch, name, desc, mods = {}, skill = '') => {
      nodes.push({ id: nodes.length, x, y, type, branch, name, desc, mods, skill, links: [] });
    };
    hero.branches.forEach((b, i) => {
      const pts = layout.branches[i];
      pts.forEach(([x, y], n) => {
        if (n === 5 || n === 8) {
          const [key, name, desc, mods] = n === 5 ? b.special : b.apex;
          add(x, y, n === 5 ? 'major' : 'key', i, name, desc, mods, key);
        } else if (n === 9) {
          const [name, mods] = b.crossing;
          add(x, y, 'bridge', i, name, describe(mods), mods);
        } else {
          const k = n > 5 ? n - 1 : n;
          const mods = bonuses[b.traits[k]];
          add(x, y, 'minor', i, b.names[k], describe(mods), mods);
        }
      });
    });
    const seenEdge = new Set();
    const join = (a, b) => {
      if (a === b || !nodes[a] || !nodes[b]) return;
      const key = a < b ? a + ':' + b : b + ':' + a;
      if (seenEdge.has(key)) return;
      seenEdge.add(key);
      nodes[a].links.push(b);
      nodes[b].links.push(a);
      edges.push([a, b]);
    };
    for (const group of layout.branchEdges) for (const [a, b] of group) join(a, b);
    hero.nodes = nodes;
    hero.edges = edges;
    hero.index = index;
    hero.branchMeta = branchSynergy[hero.id];
    hero.schoolStyles = schoolStyles[hero.id].map(style => {
      const node = nodes.find(n => n.skill === style.star);
      node.schoolStyle = style.id;
      return { ...style, node: node.id };
    });
  }
  heroes.forEach(chart);

  function activeStyle(hero, learned, preferred) {
    const unlocked = hero.schoolStyles.filter(style => learned.includes(style.node));
    return unlocked.find(style => style.id === preferred) || unlocked[0] || null;
  }

  function route(hero, learned, goal, value) {
    const queue = [0, ...learned];
    const seen = new Map(queue.map(n => [n, []]));
    for (const id of queue) {
      if (id === goal) return seen.get(id);
      for (const n of hero.nodes[id].links) {
        const old = seen.get(n), path = seen.get(id);
        if (old) {
          if (value && old.length === path.length + 1) {
            const score = ids => ids.reduce((sum, k) => sum + value(hero.nodes[k]), 0);
            const next = [...path, n];
            if (score(next) > score(old)) seen.set(n, next);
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
  const paths = {
    wudang: ['comet winter ice', 'united swordMark ice', 'ice winter ladder'],
    shaolin: ['quake roar bastion', 'bastion roar rebound', 'rebound ferry vow bastion'],
    tang: ['fork plague virulent', 'detonate virulent fork', 'veil 迷踪 trap'],
    emei: ['petals mirror bloom', 'mirror lotus bloom', 'lotus beacon shelter'],
    beggar: ['sweep dragon snare', 'snare dragon sweep', 'elude 醉意 counter whirl'],
    spear: ['ember fury inferno', 'fury execution cavalry', '策马 cavalry 追命 横江'],
  };
  const defaultPlan = hero => ['shaolin', 'emei'].includes(hero.id) ? 2 : 0;
  function priorities(hero, plan) {
    if (plan === manual) return [];
    return paths[hero.id][plan].split(' ').map(key => hero.nodes.find(n => n.id !== 0 && (n.skill === key || n.name === key)));
  }
  const limit = 18;
  const MAX_EXTRA_INSIGHT = 8;
  const insightCosts = [220, 340, 480, 650, 850, 1080, 1350, 1650];
  const insightCost = bought => insightCosts[bought] || 0;
  const FUSE_WEAPON_COST = 550;
  const DUAL_LINK_COST = 680;
  const MAX_LINK_RANK = 5;
  const linkUpgradeCosts = [150, 260, 400, 580];
  const linkUpgradeCost = rank => linkUpgradeCosts[rank - 1] || 0;
  const oilBuyCost = n => 80 + n * 45;
  const lampUpgradeCosts = [180, 340, 560];
  const lampUpgradeCost = lv => lampUpgradeCosts[lv] || 0;
  const reviveBuyCost = n => 60 + n * 25;
  const qiBuyCost = n => 90 + n * 35;
  const bountyStake = done => 150 + done * 35;
  const shopRefreshCost = n => 50 + n * 25;
  const cargoRerollCost = n => 60 + n * 60;
  const CARGO_EXTRA_COST = 260;

  // ========== 刷装备：五档品质随机词条随身装备 ==========
  const gearRarities = [
    { label:'凡品', color:'#d8d2c4', lines:1, mult:1.0, price:45 },
    { label:'良品', color:'#78df96', lines:2, mult:1.4, price:85 },
    { label:'珍品', color:'#6ccaff', lines:3, mult:1.85, price:145 },
    { label:'极品', color:'#d594ff', lines:3, mult:2.4, price:235 },
    { label:'绝世', color:'#ffcb47', lines:4, mult:3.1, price:360 },
  ];
  const gearPrefixes = [
    ['粗铁','青石','松木','麻布','行军'],
    ['精钢','玄玉','云锦','雁翎','百炼'],
    ['寒星','墨麟','苍穹','惊鸿','沧澜'],
    ['紫薇','太虚','九霄','赤霄','乾坤'],
    ['混元','无极','天罡','真武','长明'],
  ];
  const gearParts = ['护腕','战甲','玉佩','指环','腰带','宝靴','发冠','斗篷'];
  const gearAffixPool = [
    ['power', 11], ['speed', 10], ['reach', 2.5], ['area', 9],
    ['crit', 6], ['pierce', 12], ['cdr', 5], ['health', 12],
    ['guard', 3], ['leech', 3], ['spirit', 14], ['hunt', 14],
  ];
  // ========== 装备奇门特效词缀（珍品及以上必带，绝世强效，且计入对应流派羁绊） ==========
  const gearEffects = [
    { id:'sword_rain', name:'剑雨', tag:'barrage', tip:'每 3 次普攻追加 2 柄追踪飞剑（绝世增至 3 柄）。' },
    { id:'far_pierce', name:'穿云', tag:'barrage', tip:'命中距离越远增伤越高（最高 +40%，绝世 +55%）。' },
    { id:'miasma',     name:'瘴毒', tag:'plaguefire', tip:'普攻与技能 35% 概率额外叠加 1 层剧毒（绝世 55%）。' },
    { id:'scorch',     name:'焦炎', tag:'plaguefire', tip:'击败敌军原地留 3 秒小焦土灼烧经过者（绝世范围更大）。' },
    { id:'arc_crit',   name:'疾雷', tag:'thunder', tip:'会心暴击时劈落闪电并缩短小技能调息 0.4 秒（绝世 0.65 秒）。' },
    { id:'wind_flow',  name:'流风', tag:'thunder', tip:'每次施放小技能后 3 秒内攻速与移速 +20%（绝世 +32%）。' },
    { id:'mountain',   name:'镇岳', tag:'fortress', tip:'每 6 秒自动获 12% 护盾，受击反震周围（绝世 18% 护盾）。' },
    { id:'vitality',   name:'生生', tag:'fortress', tip:'治疗与护盾效率 +30%，溢出治疗化作光弹打击敌人。' },
    { id:'execute_edge', name:'绝影', tag:'assassin', tip:'对满血(>80%)或残血(<30%)敌军必暴击且增伤 35%（绝世 50%）。' },
    { id:'craftsman',  name:'巧工', tag:'siege', tip:'自身每施放 2 次技能，使全场已建工事立即额外齐射一次！' },
    { id:'fortune',    name:'招财', tag:'wealth', tip:'击败普通兵额外 +3 两、精英 +10 两；存银越高暴击越高（最高 +25%）。' },
    { id:'return_qi',  name:'归元', tag:'spirit', tip:'施放绝技后 4 秒威力 +35%，并立即返还 20 点真气（绝世 28 点）。' },
  ];
  const gearRollCost = n => 30 + Math.min(8, n) * 10;
  let gearUid = 1;
  function rollGearItem(level = 1, rolls = 0, minRarity = 0) {
    // 随等级与刷新次数递增高品质爆率，凸显中后期神装滚雪球
    const luck = Math.min(1, (level - 1) * .055 + rolls * .035);
    const weights = [
      Math.max(6, 46 - luck * 38),
      Math.max(14, 34 - luck * 14),
      15 + luck * 22,
      4 + luck * 20,
      1 + luck * 10,
    ];
    for (let i = 0; i < minRarity; i++) weights[i] = 0;
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total, rarity = minRarity;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) { rarity = i; break; }
    }
    const def = gearRarities[rarity];
    const pool = gearAffixPool.slice();
    const mods = {};
    for (let i = 0; i < def.lines && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const [key, baseVal] = pool.splice(idx, 1)[0];
      const jitter = .88 + Math.random() * .26;
      const val = key === 'reach'
        ? Math.max(1, Math.round(baseVal * def.mult * jitter * 2) / 2)
        : Math.max(1, Math.round(baseVal * def.mult * jitter));
      mods[key] = (mods[key] || 0) + val;
    }
    const pre = gearPrefixes[rarity][Math.floor(Math.random() * gearPrefixes[rarity].length)];
    const part = gearParts[Math.floor(Math.random() * gearParts.length)];
    // 珍品及以上装备必带奇门特效与对应流派印记！良品有 35% 概率带特效。
    const fx = (rarity >= 2 || (rarity === 1 && Math.random() < .35))
      ? gearEffects[Math.floor(Math.random() * gearEffects.length)] : null;
    return {
      id: 'g' + (++gearUid) + '_' + Math.floor(Math.random() * 999),
      name: (fx ? fx.name + '·' : '') + pre + part, rarity, label: def.label, color: def.color,
      price: def.price, mods, effect: fx ? fx.id : '', tags: fx ? [fx.tag] : [],
    };
  }
  function rollGearShop(level = 1, rolls = 0) {
    const pity = rolls > 0 && rolls % 4 === 0 ? (level >= 6 ? 3 : 2) : 0;
    return [
      rollGearItem(level, rolls, pity),
      rollGearItem(level, rolls, 0),
      rollGearItem(level, rolls, 0),
    ];
  }

  // ========== 刷武功：14 门全队共享可升重（1~5 重）的江湖绝世武功，全面绑定流派印记 ==========
  const MAX_MARTIAL_RANK = 5;
  const martialCatalog = [
    { id:'xianglong', name:'降龙残篇', tier:'上乘', cost:95, color:'#f7c95c', tags:['fortress'],
      mods:{ power:12, reach:2, area:8 },
      tip:'每重全队威力 +12%、出招距离 +2 格、招式范围 +8%。' },
    { id:'lingbo', name:'凌波微步', tier:'秘传', cost:125, color:'#8ef5a8', tags:['assassin','thunder'],
      mods:{ stride:16, haste:10 },
      tip:'每重移速 +16%、踏风调息 -10%；每次踏风为全队套上护盾。' },
    { id:'xixing', name:'吸星大法', tier:'秘传', cost:135, color:'#9ab8ff', tags:['spirit','fortress'],
      mods:{ leech:4, spirit:14 },
      tip:'每重击败回血 +4、回气 +14%；每次施放技能额外为自身套上 4% 护盾。' },
    { id:'qiankun', name:'乾坤大挪移', tier:'秘传', cost:140, color:'#ff8a6b', tags:['fortress','spirit'],
      mods:{ area:14, force:24 },
      tip:'每重招式范围 +14%、绝技威力 +24%，全队受击减伤 +6%（至多 30%）。' },
    { id:'kuihua', name:'葵花宝典', tier:'秘传', cost:150, color:'#ff8ec7', tags:['assassin','thunder'],
      mods:{ speed:22, crit:8, health:-6 },
      tip:'每重攻速 +22%、会心 +8%（气血上限 -6%），以身法换极致爆发！' },
    { id:'jiuyang', name:'九阳神功', tier:'绝世', cost:185, color:'#ffaa44', tags:['fortress','plaguefire'],
      mods:{ health:18, guard:4, heal:4 },
      tip:'每重全队气血 +18%、防御 +4、每秒回血 +4，钢筋铁骨稳镇雄关。' },
    { id:'jiuyin', name:'九阴真经', tier:'绝世', cost:190, color:'#d58bff', tags:['assassin','plaguefire'],
      mods:{ power:16, crit:6, pierce:12 },
      tip:'每重全队威力 +16%、会心 +6%、穿透 +12%，刚柔并济横扫敌阵。' },
    { id:'beiming', name:'北冥神功', tier:'绝世', cost:195, color:'#6ee7ff', tags:['spirit'],
      mods:{ spirit:28, cdr:7 },
      tip:'每重回气 +28%、调息 -7%；施放绝技时额外回复 10%×重数 气血。' },
    { id:'xiaowuxiang', name:'小无相功', tier:'绝世', cost:205, color:'#78f5d5', tags:['barrage','spirit'],
      mods:{ power:10, speed:10, area:10 },
      tip:'每重威力/攻速/范围各 +10%；每次施招自动追加一道无相穿甲剑气！' },
    { id:'dugu', name:'独孤九剑', tier:'绝世', cost:210, color:'#ffe066', tags:['barrage','assassin'],
      mods:{ speed:16, reach:3, hunt:18 },
      tip:'每重攻速 +16%、出招距离 +3 格、对精英与首领增伤 +18%。' },
    { id:'taixuan', name:'太玄经', tier:'绝世', cost:215, color:'#7ce3e4', tags:['barrage','thunder'],
      mods:{ power:14, cdr:6, crit:6 },
      tip:'每重威力 +14%、调息 -6%、会心 +6%；每次施放绝技向全场召出 3×重数 道太玄飞剑！' },
    { id:'huagong', name:'化功大法', tier:'秘传', cost:155, color:'#c98cff', tags:['plaguefire'],
      mods:{ power:12, pierce:14, area:10 },
      tip:'每重威力 +12%、穿透 +14%；全队普攻 22% 概率施加剧毒与 2 秒破甲！' },
    { id:'zhemei', name:'天山折梅手', tier:'秘传', cost:160, color:'#ffd46e', tags:['wealth','assassin'],
      mods:{ speed:14, crit:7, ward:14 },
      tip:'每重攻速 +14%、会心 +7%；每次会心有 25% 概率从敌人身上摘取 3×重数 两银两！' },
    { id:'mozi', name:'墨子兼爱剑', tier:'绝世', cost:180, color:'#80e5b8', tags:['siege','wealth'],
      mods:{ guard:3, reach:3, area:12 },
      tip:'每重防御 +3、射程 +3、范围 +12%；城关工事伤害与频率额外提高 18%×重数！' },
  ];
  const martialRollCost = n => 40 + Math.min(8, n) * 12;
  const martialBuyCost = (def, rank = 0, discount = 1) => Math.round(def.cost * (1 + rank * .35) * discount);
  function rollMartialShop(owned = {}, exclude = []) {
    const available = martialCatalog.filter(m => (owned[m.id] || 0) < MAX_MARTIAL_RANK).map(m => m.id);
    const fresh = available.filter(id => !exclude.includes(id));
    const source = fresh.length >= 3 ? fresh : available;
    const copy = source.slice(), out = [];
    while (out.length < 3 && copy.length) {
      out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return out;
  }

  // ========== 刷奇遇：12 个高回报/风险博弈与流派定向武侠随机事件 ==========
  const adventureCost = n => 65 + Math.min(10, n) * 20;
  const adventureCatalog = [
    {
      id:'cliff_master', title:'断崖高人指点', tag:'武道机缘', color:'#7ce3e4',
      desc:'城北云崖上立着一位白衣老者，见你孤灯守关，微微颔首：“少年郎筋骨尚可，欲求哪般造化？”',
      choices:[
        { label:'拜求顿悟', risk:'稳健', desc:'全队突破上限悟性 +1 点，并获大量修为经验。' },
        { label:'求赐残卷', risk:'机缘', desc:'免费随机习得或升重 1 门江湖绝世/秘传武功！' },
        { label:'讨教剑意', risk:'稳健', desc:'全队永久威力 +10%、出招距离 +2 格。' },
      ],
    },
    {
      id:'sword_tomb', title:'古剑冢遗匣', tag:'神兵宝藏', color:'#ffcb47',
      desc:'断壁残垣下露出一口玄铁古匣，寒芒隐现，似有当年守关名将的怨灵徘徊其侧。',
      choices:[
        { label:'强拔古剑', risk:'高险高报', desc:'立得玄铁 ×2（免银锻造两阶），但惊动 2 名铁面卫攻关！' },
        { label:'取匣中宝器', risk:'神装', desc:'立即为当前侠客赐予 1 件带奇门特效的极品/绝世装备（旧装全额折银）！' },
        { label:'焚香祭拜', risk:'稳健', desc:'全队永久会心 +6%、穿透 +12%。' },
      ],
    },
    {
      id:'drunk_taoist', title:'醉道人献酒', tag:'烈酒奇效', color:'#ff9654',
      desc:'一名拎着朱红大葫芦的醉道人踏月而来：“城头风寒，饮我这口烈火烧，还是拿去浇灯？”',
      choices:[
        { label:'痛饮烈火烧', risk:'以油换力', desc:'暂耗 60 点灯油（保底留 60），全队永久威力 +18%、攻速 +12%！' },
        { label:'以酒浇城灯', risk:'急救', desc:'城灯立回 180 点灯油，全队满血且真气盈满！' },
        { label:'讨两壶狂战酒', risk:'奇门锦囊', desc:'获得【狂战烈酒】锦囊 ×2，并使全队真气获取 +18%！' },
      ],
    },
    {
      id:'merchant_caravan', title:'西域豪商借道', tag:'商队厚礼', color:'#ffd24d',
      desc:'一支挂着金铃的西域商队叩关求庇，愿奉上重金、奇珍或替守军加固关隘工事。',
      choices:[
        { label:'收取过关银', risk:'横财', desc:'立刻收银 180–340 两，银库暴涨！' },
        { label:'索要异域奇珍', risk:'奇宝', desc:'免费获赠 1 件尚未收藏的江湖行商流派遗物！' },
        { label:'帮修城关工事', risk:'城防', desc:'城关随机一项未满级工事免费升 1 阶（已全满则赠 260 两+全队防御+4）。' },
      ],
    },
    {
      id:'secret_pavilion', title:'残碑悟道', tag:'武学宗师', color:'#d594ff',
      desc:'箭雨击落城砖，墙内竟藏着前朝大宗师留下的武学残碑，字迹龙飞凤舞。',
      choices:[
        { label:'拓印招式真解', risk:'武学点', desc:'全队每位侠客立刻获得武学点 +1，免费升阶门派技能！' },
        { label:'参悟身法秘奥', risk:'稳健', desc:'全队永久身法移速 +15%、踏风调息 -12%、技能调息 -6%。' },
      ],
    },
    {
      id:'iron_forge', title:'铸剑山庄遗孤', tag:'名匠开炉', color:'#80e5cf',
      desc:'名剑山庄少主避祸逃至雁回关，见你兵器缺口，愿借城头烈火为你重开神炉。',
      choices:[
        { label:'秘法淬火升兵', risk:'锻造', desc:'当前侠客兵器直接免费升 1 阶（若已 +6 则全队永久威力 +16%、射程 +3）！' },
        { label:'锻造玄铁重甲', risk:'铁壁', desc:'全队永久气血 +18%、防御 +5，并立回 40% 气血。' },
      ],
    },
    {
      id:'herb_king', title:'百草药王炉', tag:'金丹炼体', color:'#9ef279',
      desc:'药王谷游医在瓮城支起丹炉，炉中滚着一粒猩红虎狼丹与一壶回春露。',
      choices:[
        { label:'吞服虎狼丹', risk:'伤血换力', desc:'全队当前气血暂减 30%（不致死），换取永久威力 +20%、对精英首领增伤 +20%！' },
        { label:'饮用回春露', risk:'续航', desc:'城灯 +120 油，全队永久每秒回血 +4、击败回血 +4。' },
      ],
    },
    {
      id:'tianji_gamble', title:'天机老人问卦', tag:'逆天改命', color:'#ff9ac8',
      desc:'白袍老者立在烽烟之中轻摇铜钱：“卦象吉凶参半，敢不敢赌这一把天命？”',
      choices:[
        { label:'逆天改命一卦', risk:'65%大吉', desc:'大吉得 350 两+玄铁+全队威力 +12%；遇劫则刷精锐敌军但仍保底得玄铁+会心 +8%！' },
        { label:'顺天应人稳卦', risk:'稳健', desc:'稳获 140 两银两，全队获得大量修为经验。' },
      ],
    },
    {
      id:'meteor_furnace', title:'天星陨铁炉', tag:'装备觉醒', color:'#7ce8ff',
      desc:'一颗紫金星石坠落箭楼，炉火顿成青蓝异色，能为随身装备重铸天星奇门词缀！',
      choices:[
        { label:'星火淬炼绝世装', risk:'必带特效', desc:'立即为当前侠客锻出 1 件必带奇门特效的极品/绝世装备（旧装全额折银）！' },
        { label:'星辉灌注全队', risk:'全队升华', desc:'强化全队所有已穿装备词条 +28%（若无装备则立赠全队威力 +12%、会心 +6%）。' },
      ],
    },
    {
      id:'mohist_vault', title:'墨家机关秘窟', tag:'机关流派', color:'#80e5b8',
      desc:'城墙暗格轰然开启，露出一座尘封百年的墨家秘窟，铜齿轮与连弩图纸熠熠生辉。',
      choices:[
        { label:'启封机关秘宝', risk:'机关遗物', desc:'免费获得未拥有的墨家机关流派遗物（如墨家机关图/火龙出水车/镇关虎符），已全拥则赠 280 两！' },
        { label:'搬空奇门军械', risk:'锦囊连发', desc:'立刻获得【墨家奇门阵】×1 + 【霹雳火雷】×2，并免费升级 1 座未满级工事！' },
      ],
    },
    {
      id:'venom_valley', title:'万毒焚天谷', tag:'元素异宝', color:'#ff8a4c',
      desc:'一对身披冰火玄袍的谷中隐士途经城关：“毒火交融可焚尽铁骑，寒雷相激能裂山碎甲。”',
      choices:[
        { label:'收下冰火奇珍', risk:'元素遗物', desc:'免费获得 1 件未拥有的【瘟疫毒火】或【雷霆极速】流派核心遗物！' },
        { label:'领悟元素共鸣', risk:'高伤增幅', desc:'暂耗 45 点灯油（保底留 60），换取全队永久威力 +14%、范围 +14%、穿透 +16%！' },
        { label:'取寒玉火雷', risk:'奇门锦囊', desc:'获得【冰魄寒玉】×2 + 【霹雳火雷】×1。' },
      ],
    },
    {
      id:'baixiao_scroll', title:'百晓生江湖榜', tag:'流派定向', color:'#ffe066',
      desc:'摇扇书生立于城垛，展开一卷金字长榜：“我看少侠武路渐成，缺的那枚关键拼图，我这恰好有！”',
      choices:[
        { label:'补齐最强流派', risk:'精准定向', desc:'按当前层数最高的流派，精准获赠 1 件尚未拥有的同流派核心遗物！' },
        { label:'求赠奇门锦囊匣', risk:'战术补给', desc:'立刻获得随机 3 枚奇门锦囊 + 150 两银两！' },
      ],
    },
  ];

  // 三大城关工事（固定阵位，可 3 阶升级，直接把银两转化为地形策略与阵地火力）
  const fortDefs = [
    { id:'barricade', name:'火油拒马', tag:'前排阻滞', x:56, y:0, costs:[90,180,320], tags:['siege','plaguefire'],
      radius:[22,27,32], slow:[.35,.45,.55], dps:[14,28,48],
      tip:'中路要冲：大幅减速途经敌人并反刺破甲；2 级引燃灼烧，3 级周期震出火环击退冲锋。' },
    { id:'ballista', name:'城头床弩', tag:'远程狙击', x:12, y:-25, costs:[110,210,360], tags:['siege','barrage'],
      period:[2.2,1.65,1.25], dmg:[44,82,135],
      tip:'北翼高台：优先点杀火弩手、战鼓使与首领；2 级双矢破甲，3 级命中炸出霹雳火圈。' },
    { id:'censer', name:'聚灵战鼓台', tag:'阵地光环', x:30, y:21, costs:[100,190,340], tags:['siege','spirit'],
      radius:[34,42,50], haste:[15,25,35], qi:[2,3.5,5],
      tip:'南翼阵台：光环内侠客攻速、回气与调息全面加速；3 级每 6 秒击鼓为全队疗伤加盾。' },
  ];

  // 江湖行商遗物（28 件，全部带有流派印记，改变招式运转的核心遗物每局唯一）。
  const relicCatalog = [
    { id:'abacus', name:'金算盘', tag:'经济滚雪球', cost:160, color:'#ffd24d', tags:['wealth'],
      tip:'每持有 500 两存款全队威力 +6%（最高 +36%）；击败敌人额外 +1 两。' },
    { id:'fire_gourd', name:'火油葫芦', tag:'全队灼烧', cost:180, color:'#ff7d38', tags:['plaguefire'],
      tip:'全队普攻与技能 30% 概率点燃目标 2 秒；对燃烧敌人伤害提高 15%。' },
    { id:'jade_pendant', name:'吸星玉佩', tag:'极速回气', cost:190, color:'#7ce3e4', tags:['spirit'],
      tip:'全队击败敌人额外回气 +2 点；施放绝技后立即返还 15 点真气。' },
    { id:'ice_mirror', name:'玄冰护心镜', tag:'守御反控', cost:170, color:'#8ee8ff', tags:['fortress'],
      tip:'招架判定窗口延长 0.25 秒；全队受击时 25% 概率冻结周围敌军 1 秒。' },
    { id:'venom_bell', name:'五毒铜铃', tag:'异常增伤', cost:185, color:'#d8a0ff', tags:['plaguefire'],
      tip:'全队对减速、定身、破甲或带毒目标造成的伤害额外提高 16%。' },
    { id:'wind_boots', name:'追风履', tag:'身法暴击', cost:165, color:'#9ef279', tags:['assassin','thunder'],
      tip:'全队移速 +15%、踏风冷却 -15%；踏风后 3 秒内会心几率提高 20%。' },
    { id:'blood_seal', name:'修罗血印', tag:'连斩成长', cost:210, color:'#ff6d6d', tags:['assassin'],
      tip:'每十连斩永久提高全队 3% 威力（至多 +30%），并立即回复全队 4% 气血。' },
    { id:'thunder_drum', name:'惊雷战鼓', tag:'技能连锁', cost:200, color:'#b8a4ff', tags:['thunder'],
      tip:'全队每累计施放 5 次门派技能，自动在敌群引落天雷造成 220% 范围真伤。' },
    { id:'lotus_lamp', name:'长明琉璃盏', tag:'城灯续航', cost:195, color:'#ffbb55', tags:['fortress'],
      tip:'城灯添油效率提高 30%。每击退一位首领，全队存活侠客恢复 15% 气血并疾攻 4 秒。' },
    { id:'iron_manual', name:'百炼谱', tag:'铸兵折扣', cost:175, color:'#9ad5ca', tags:['wealth','fortress'],
      tip:'全队防御 +4；今后锻造兵器与研习武学的银两消耗降低 20%。' },
    { id:'combo_jade', name:'连环双鱼佩', tag:'合招强化', cost:220, color:'#ff9ac8', tags:['spirit'],
      tip:'双人合招冷却缩短 22%，合招造成的伤害额外提高 25%。' },
    { id:'dragon_banner', name:'镇关虎符', tag:'工事增幅', cost:215, color:'#f2a65a', tags:['siege'],
      tip:'火油拒马、城头床弩与聚灵战鼓台的威力、频率与光环效果全面提高 35%。' },
    { id:'tide_slip', name:'潮汐玉简', tag:'轮转绝技', cost:135, color:'#9ce9d0', unique:true, star:'cdr', tags:['spirit','thunder'],
      tip:'每位侠客施展过 A、S、D 后，下一次绝技威力和治疗增强 36%，调息缩短属性再提高这次增幅，至多额外 24%。施放后回 16 点基础真气。' },
    { id:'iron_echo', name:'赤铜护心', tag:'守御反震', cost:145, color:'#edac76', unique:true, star:'guard', tags:['fortress'],
      tip:'护盾或金钟耗尽时震伤附近敌人并短晕小兵。防御越高，反震越重。每位侠客间隔 2.4 秒。' },
    { id:'hunt_order', name:'断锋军符', tag:'破招斩将', cost:145, color:'#f6c379', unique:true, star:'hunt', tags:['assassin'],
      tip:'打断首领或挡住其直击时刻下 4 秒军符。全队对带符首领增伤 22%，攻击者的猎杀属性可将增幅提高到 36%。' },
    { id:'siege_scroll', name:'烽弩图', tag:'连斩城防', cost:125, color:'#d4a975', unique:true, tags:['siege'],
      tip:'建造城头床弩后，每十连斩装填一次齐射。齐射提前开火并多打两名敌人，间隔至少 2.5 秒。' },
    // ========== 新增 12 件流派构筑核心遗物 ==========
    { id:'sword_box', name:'万剑归宗匣', tag:'弹幕风暴', cost:185, color:'#7ce8ff', unique:true, star:'speed', tags:['barrage','spirit'],
      tip:'全队每累计 6 次普攻自动朝敌群齐射 4 柄扇形追踪飞剑，攻速越高触发越频繁！' },
    { id:'ricochet_pin', name:'子母连环镖', tag:'投射弹跳', cost:175, color:'#9ef5e8', unique:true, star:'reach', tags:['barrage','assassin'],
      tip:'所有飞剑、毒镖、飞花与星刃额外弹跳 +1 次，每次弹跳伤害提升 15%！' },
    { id:'gu_worm', name:'蛊王金蚕', tag:'永续瘟疫', cost:195, color:'#c98cff', unique:true, star:'area', tags:['plaguefire'],
      tip:'敌军身上的剧毒与圣火不再消退至 0（保底留 1 层），每 3 秒向周围未中毒者传染 1 层毒火！' },
    { id:'frost_fire_orb', name:'寒焰双生珠', tag:'冰火相激', cost:190, color:'#ff9e68', unique:true, star:'power', tags:['plaguefire','thunder'],
      tip:'点燃敌军同时施加 2 秒寒霜减速；减速或定身敌军同时施加 2 秒圣火，轻松自闭环触发元素聚变！' },
    { id:'storm_flag', name:'九霄引雷旗', tag:'控场引雷', cost:185, color:'#c4a0ff', unique:true, star:'cdr', tags:['thunder'],
      tip:'敌军被减速、晕眩或破甲时，30% 概率劈落一道穿透天雷并向邻近 2 人传导链电！' },
    { id:'blink_talisman', name:'缩地成寸符', tag:'自动踏风', cost:175, color:'#9ff598', unique:true, star:'haste', tags:['assassin','thunder'],
      tip:'踏风距离 +18 格；自动模式下主控侠客每 7 秒自动智能踏风（优先打断首领或穿梭敌群）！' },
    { id:'xuanwu_plate', name:'玄武重甲', tag:'护盾震波', cost:190, color:'#ffd166', unique:true, star:'health', tags:['fortress'],
      tip:'全队防御 +8；每 4 秒将自然回血与溢出治疗的 150% 化为护盾，带盾时每 2 秒向四周震出气浪！' },
    { id:'relic_beads', name:'舍利佛珠', tag:'受击回气', cost:180, color:'#ffe896', unique:true, star:'spirit', tags:['fortress','spirit'],
      tip:'任意队友受击或格挡，全队回复 2 点真气；城灯受损时自动震退近城小兵并回油 25 点（12 秒冷）！' },
    { id:'mohist_blueprint', name:'墨家机关图', tag:'神机火雷', cost:180, color:'#80e5b8', unique:true, tags:['siege'],
      tip:'城关工事建造成本降 25%；每 4.5 秒从已建工事射出 1 枚追踪【神机火雷】飞向敌群爆破！' },
    { id:'fire_cart', name:'火龙出水车', tag:'城头火炮', cost:205, color:'#ff7442', unique:true, tags:['siege','plaguefire'],
      tip:'每 5 秒从雁回关城头齐射 5 枚火龙火箭轰炸敌阵，并在落点留 3 秒灼烧焦土！' },
    { id:'treasure_basin', name:'聚宝铜盆', tag:'存银生息', cost:170, color:'#ffe052', unique:true, tags:['wealth'],
      tip:'每过 20 秒按存银的 8% 产生红利（单次最高 +140 两）；每次刷新商店/刷装/刷武功返还 15 两！' },
    { id:'tiangang_stone', name:'天罡共鸣石', tag:'绝技幻影', cost:200, color:'#6ef0e0', unique:true, star:'force', tags:['spirit','barrage'],
      tip:'任意侠客施放绝技时，额外召出 1 道随机门派大招虚影余波（天剑/金掌/毒针/火浪）协同轰炸！' },
  ];

  const hasWeapon = (p, id) => p.weaponId === id || p.weaponSubId === id;

  function buildRoute(hero, plan, learned, maxPts = limit) {
    const picked = learned.slice();
    const core = priorities(hero, plan);
    const weights = [
      { speed:1.4, reach:2.2, area:1.6, power:1, spirit:.5, cdr:1.2, force:.35 },
      { hunt:1, crit:2.3, pierce:1, power:1.1, speed:.7, cdr:.8 },
      { health:1, guard:6, heal:8, ward:.85, leech:4, haste:.5, cdr:1 },
    ][plan];
    const value = n => Object.entries(n.mods).reduce((score, [key, amount]) => score + amount * (weights[key] || 0), 0);
    // 支持顿悟突破 18 点后继续点亮其余支脉的心法与绝学！
    const extra = hero.nodes.slice(1).filter(n => !core.includes(n)).sort((a, b) =>
      (b.type === 'key' ? 200 : b.type === 'major' ? 120 : 0) + value(b) -
      ((a.type === 'key' ? 200 : a.type === 'major' ? 120 : 0) + value(a))
    );
    for (const goal of [...core, ...extra]) {
      if (picked.includes(goal.id)) continue;
      const steps = route(hero, picked, goal.id, value);
      picked.push(...steps.slice(0, maxPts - picked.length));
      if (picked.length >= maxPts) break;
    }
    return picked;
  }
  const routes = heroes.map(hero => plans.slice(0, manual).map((_, mode) => buildRoute(hero, mode, [], limit + MAX_EXTRA_INSIGHT)));
  function refreshChart() {
    for (const hero of heroes) {
      Object.assign(hero.nodes[0], { name: hero.move, desc: hero.art });
      for (const node of hero.nodes) if (node.type === 'minor') node.desc = describe(node.mods);
      routes[hero.index] = plans.slice(0, manual).map((_, mode) => buildRoute(hero, mode, [], limit + MAX_EXTRA_INSIGHT));
    }
  }
  function recommend(hero, budget, plan = defaultPlan(hero), learned = [], preferred = '') {
    if (plan === manual || learned.length >= budget) return learned.slice();
    const style = hero.schoolStyles.find(item => item.id === preferred);
    if (style && !learned.includes(style.node)) {
      learned = [...learned, ...route(hero, learned, style.node).slice(0, budget - learned.length)];
      if (learned.length === budget) return learned;
    }
    const r = routes[hero.index][plan];
    const path = learned.every((id, i) => id === r[i]) ? r : buildRoute(hero, plan, learned, Math.max(limit, budget));
    return path.slice(0, budget);
  }
  const isRanged = hero => ['wudang', 'tang', 'emei'].includes(hero.id);

  // 合并星图、支脉共鸣、天星命格、英雄等级、主副双魂神兵、随身随机装备、江湖武功与奇遇增益计算实时属性。
  function attributes(hero, learned, level, weaponLevel = 0, weaponPath = -1, weaponSubPath = -1, gear = null, martials = null, advMods = null, keystone = '', teamSize = 1, synergies = null) {
    const p = Object.fromEntries(Object.keys(stats).map(k => [k, 0]));
    p.crit = 5;
    const branchCounts = [0, 0, 0];
    for (const id of learned) {
      const node = hero.nodes[id];
      for (const [k, v] of Object.entries(node.mods)) p[k] += v;
      if (node.skill) p[node.skill] = true;
      if (node.branch >= 0) branchCounts[node.branch]++;
    }
    // 星图支脉 4 星 / 7 星共鸣加成
    p.branchCounts = branchCounts;
    hero.branchMeta?.forEach((meta, i) => {
      if (branchCounts[i] >= 4) for (const [k, v] of Object.entries(meta.m4)) if (p[k] !== undefined) p[k] += v;
      if (branchCounts[i] >= 7) for (const [k, v] of Object.entries(meta.m7)) if (p[k] !== undefined) p[k] += v;
    });
    // 天星命格静态修正（需至少点亮 KEYSTONE_MIN_POINTS 颗星位生效）
    const activeKeystone = learned.length >= KEYSTONE_MIN_POINTS && keystoneCatalog.some(k => k.id === keystone) ? keystone : '';
    p.keystone = activeKeystone;
    if (activeKeystone === 'lone_master') {
      const missing = Math.max(0, 4 - Math.max(1, teamSize));
      p.power += 28 * missing;
      p.health += 30 * missing;
      p.area += 15 * missing;
      p.spirit += 25 * missing;
    } else if (activeKeystone === 'endless_qi') {
      p.cdr += 28;
    } else if (activeKeystone === 'iron_bastion') {
      p.power -= 20;
      p.guard += 4;
    } else if (activeKeystone === 'phantom_step') {
      p.haste += 32;
    }
    // 流派羁绊静态加成
    if (synergies) {
      if (synergies.thunder >= 1) { p.speed += 12; p.cdr += 8; }
      if (synergies.fortress >= 1) { p.guard += 5; }
      if (synergies.spirit >= 1) { p.spirit += 30; p.area += 10; p.force += 18; }
    }
    const tier = weaponTiers[weaponTierOf(weaponLevel)];
    const ranged = isRanged(hero);
    p.power += Math.round(weaponLevel * 5.5) + tier.atk;
    p.speed += weaponLevel * 3 + tier.speed;
    p.reach += Math.round((weaponLevel * (ranged ? 1.4 : .85) + tier.reach * (ranged ? 1 : .65)) * 10) / 10;
    p.area += Math.round(weaponLevel * 2.5) + tier.area;
    const chosen = weaponLevel >= 2 && weaponPath >= 0 ? hero.weapons.choices[weaponPath] : null;
    if (chosen) {
      const mult = weaponLevel >= 6 ? 1.25 : 1;
      for (const [k, v] of Object.entries(chosen.mods)) p[k] += Math.round(v * mult);
      p.weaponId = chosen.id;
      p.weaponTier = weaponTierOf(weaponLevel);
    } else {
      p.weaponId = '';
      p.weaponTier = weaponTierOf(weaponLevel);
    }
    // 双魂融合副神兵（+6 觉醒后可融合第二把神兵：全效机制 + 75% 词条属性）
    const sub = weaponLevel >= 6 && weaponSubPath >= 0 && weaponSubPath !== weaponPath ? hero.weapons.choices[weaponSubPath] : null;
    if (sub) {
      for (const [k, v] of Object.entries(sub.mods)) p[k] += Math.round(v * .75);
      p.weaponSubId = sub.id;
    } else {
      p.weaponSubId = '';
    }
    // 随身随机装备词条与奇门特效
    if (gear?.mods) {
      for (const [k, v] of Object.entries(gear.mods)) if (p[k] !== undefined) p[k] += v;
    }
    p.gearEffect = gear?.effect || '';
    p.gearMythic = (gear?.rarity || 0) >= 4;
    // 全队共享的江湖绝世武功（每重叠加）
    if (martials) {
      for (const def of martialCatalog) {
        const rank = martials[def.id] || 0;
        if (!rank) continue;
        for (const [k, v] of Object.entries(def.mods)) if (p[k] !== undefined) p[k] += v * rank;
      }
    }
    // 江湖奇遇永久属性增益
    if (advMods) {
      for (const [k, v] of Object.entries(advMods)) if (p[k] !== undefined) p[k] += v;
    }
    const [hp, guard, damage, interval, distance, stride] = hero.base;
    const lv = Math.max(0, level - 1);
    const reachGrowth = lv * balance.levelReach * (ranged ? 1.15 : .62);
    p.areaScale = 1 + (p.area + lv * balance.levelArea) / 100;
    p.cdrFactor = Math.max(.32, 1 - p.cdr / 100);
    p.max = Math.max(80, Math.round((hp + lv * balance.levelHp) * Math.max(.45, 1 + p.health / 100)));
    p.def = Math.max(0, guard + p.guard + Math.floor(level / 3) + Math.floor(weaponLevel / 2));
    const baseAtk = Math.max(1, Math.round(damage * (1 + lv * balance.levelPower) * Math.max(.25, 1 + p.power / 100)));
    p.atk = activeKeystone === 'iron_bastion' ? baseAtk + Math.round(p.def * 2.8) : baseAtk;
    p.period = interval / Math.max(.25, 1 + p.speed / 100) * (p.united ? 1.25 : 1);
    p.range = Math.round((distance + reachGrowth + p.reach) * 10) / 10;
    p.walk = stride * Math.max(.45, 1 + p.stride / 100);
    p.cool = balance.dashTime * Math.max(.26, 1 - p.haste / 100) * (p.ladder ? .7 : 1) * (p.ferry ? .8 : 1);
    return p;
  }

  // 统一计算技能经过等级成长、副属性加成和范围成长后的实时规格（Lv.1 拘谨，Lv.5 质变飙升）。
  function skillSpec(hero, slot, p, rank = 1, bonusArea = 0) {
    const s = hero.skills[slot];
    const lv = Math.max(1, Math.min(MAX_SKILL_RANK, rank)) - 1;
    const g = s.growth || { power: .22, cd: .07, area: .06 };
    const areaGrowth = Math.min(.065, g.area || .06);
    const powGrowth = Math.min(.28, (g.power || .22) + .04);
    const rawArea = (p.areaScale || 1) * (1 + lv * areaGrowth) * (1 + bonusArea);
    const areaMul = rawArea <= 1.65 ? rawArea : 1.65 + (rawArea - 1.65) * .55;
    const statVal = s.scaling ? (p[s.scaling.stat] || 0) : 0;
    const scalingBonus = s.scaling ? statVal * s.scaling.factor * .95 : 0;
    const basePower = (s.power || 0) * (1 + lv * powGrowth);
    const power = basePower ? Number((basePower + scalingBonus).toFixed(3)) : 0;
    const cooldown = s.cooldown ? Number(Math.max(.85, s.cooldown * (1 - lv * Math.min(.075, g.cd || .07)) * (p.cdrFactor || 1)).toFixed(2)) : 0;
    const reach = s.reach ? Number(Math.min(132, s.reach * areaMul).toFixed(1)) : 0;
    const radius = s.radius ? Number(Math.min(54, s.radius * areaMul).toFixed(1)) : 0;
    const arc = s.arc ? Number(Math.min(Math.PI * .72, s.arc * (1 + lv * .03)).toFixed(3)) : 0;
    const heal = s.heal ? Number((s.heal * (1 + lv * .13) * (hasWeapon(p, 'sunwheel') ? 1.3 : 1)).toFixed(1)) : 0;
    const shield = s.shield ? Number((s.shield * (1 + lv * .11) * (hasWeapon(p, 'sunwheel') ? 1.3 : 1)).toFixed(1)) : 0;
    const oil = s.oil ? Math.round(s.oil * (1 + lv * .12) + (lv >= 2 ? 25 : 0)) : 0;
    return { ...s, rank: lv + 1, power, basePower, scalingBonus, cooldown, reach, radius, arc, heal, shield, oil, areaMul };
  }

  const weaponCost = (level, discount = 1) => level >= MAX_WEAPON_LEVEL ? 0 : Math.round((balance.weaponCostBase + level * balance.weaponCostStep) * discount);
  const skillCost = (rank, discount = 1) => rank >= MAX_SKILL_RANK ? 0 : Math.round((balance.skillCostBase + (rank - 1) * balance.skillCostStep) * discount);

  globalThis.ChangMing = {
    heroes, route, connected, attributes, skillSpec, activeStyle, recommend, priorities, plans, manual, defaultPlan, limit,
    balance, bonuses, stats, describe, refreshChart, weaponTiers, weaponTierOf, weaponCost, skillCost, hasWeapon,
    MAX_WEAPON_LEVEL, MAX_SKILL_RANK, MAX_EXTRA_INSIGHT, MAX_LINK_RANK, MAX_MARTIAL_RANK, isRanged,
    fortDefs, relicCatalog, insightCost, FUSE_WEAPON_COST, DUAL_LINK_COST, linkUpgradeCost,
    oilBuyCost, lampUpgradeCost, reviveBuyCost, qiBuyCost, bountyStake, shopRefreshCost, cargoRerollCost, CARGO_EXTRA_COST,
    gearRarities, gearEffects, gearRollCost, rollGearItem, rollGearShop,
    martialCatalog, martialRollCost, martialBuyCost, rollMartialShop,
    adventureCatalog, adventureCost,
    synergyCatalog, keystoneCatalog, KEYSTONE_MIN_POINTS, branchSynergy, gadgetCatalog,
  };
})();

(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const origin = { x: 0, y: 0 };
  const dist = (a, b = origin) => Math.hypot(a.x - b.x, a.y - b.y);
  const pos = a => ({ x: a.x, y: a.y });
  const field = { right: 214, top: -37, bottom: 38 };
  const entryY = () => field.top + Math.random() * (field.bottom - field.top);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const { balance } = CM;
  const duos = [
    { id:'fire', name:'毒火燎原', pair:['tang','spear'], color:'#ff9636', cooldown:1.35, power:1,
      tip:'圣火碰毒或带毒者倒下时引燃毒火，优先沿带毒目标连跳，末击爆燃。',
      focus:'毒火首个活目标多受 120% 威力伤害，最多跳两次。' },
    { id:'bell', name:'金钟护灯', pair:['shaolin','emei'], color:'#ffce48', cooldown:0.8, power:1,
      tip:'峨眉疗伤也治疗少林，溢出化为金钟。破盾、震地或蓄满后遇敌反震。',
      focus:'反震击碎敌人护甲，持续 3 秒。' },
    { id:'frost', name:'霜龙破阵', pair:['wudang','beggar'], color:'#73e8ff', cooldown:1.25, power:1,
      tip:'武当第三剑结霜，或丐帮扫中定身敌人，龙劲贯穿并向两侧溅出碎冰。',
      focus:'碎冰聚成一剑，追击离城最近的存活敌人。' },
  ];
  const spread = r => books[0].value * r / (r + 3);
  const pursuit = r => books[1].value * Math.sqrt(r);
  const hunt = r => Math.round(books[2].value * Math.sqrt(r));
  const linkGain = r => .22 * Math.sqrt(r);
  const lightning = r => books[3].value * Math.sqrt(r);
  const dashCut = r => .45 * r / (r + 2);
  const ward = r => books[4].value * r / (r + 2.5);
  const oil = r => Math.ceil(books[5].value * Math.sqrt(r));
  const recovery = r => .04 * Math.sqrt(r);
  const mineDmg = r => books[6].value * Math.sqrt(r);
  const elemGain = r => Math.round(books[7].value * Math.sqrt(r));
  const pct = n => Math.round(n * 1000) / 10 + '%';
  const books = [
    { name:'引火诀', value:24, kind:'扩散', tags:['plaguefire'], tip:r => `招式范围提高 ${Math.round(spread(r) * 1.1)}%，余劲、传火与金钟半径增加 ${Math.round(spread(r) * 10) / 10} 格。` },
    { name:'回风剑谱', value:1.15, kind:'追击', tags:['barrage'], tip:r => `每第三击发出两道 ${pct(pursuit(r))} 威力的追剑，优先拦截近城敌人。` },
    { name:'凝焰诀', value:12, kind:'破敌', tags:['assassin'], tip:(r, duo) => `对精英和首领增伤 ${hunt(r)}%，合招增强 ${pct(linkGain(r))}。${duo?.focus || '依主合招改变招式。'}` },
    { name:'惊雷步', value:1.75, kind:'踏风', tags:['thunder'], tip:r => `踏风落地引雷，造成 ${pct(lightning(r))} 范围伤害。踏风冷却缩短 ${pct(dashCut(r))}。` },
    { name:'余烬护体', value:0.35, kind:'护身', tags:['fortress'], tip:r => `合招或绝技给气血比例最低的存活侠客加 ${pct(ward(r))} 护盾，最多积存 38%。` },
    { name:'长明灯心', value:14, kind:'续航', tags:['spirit'], tip:r => `每十连斩，全队存活侠客恢复 ${pct(recovery(r))} 气血，关灯添油 ${oil(r)} 点。` },
    { name:'奇门遁甲', value:1.4, kind:'机关', tags:['siege'], tip:r => `工事伤害与频率提高 ${Math.round(14 * Math.sqrt(r))}%，每施放 4 次技能投出 ${pct(mineDmg(r))} 威力的追踪奇门火雷。` },
    { name:'混元真诀', value:14, kind:'元素', tags:['plaguefire','thunder'], tip:r => `异常状态与暴击伤害提高 ${elemGain(r)}%，触发毒火或控制时 25% 概率附加额外破甲或寒霜。` },
  ];
  const bookSets = [
    { name:'回风剑雨', color:'#8ee6d6', stages:['追剑命中后，各向近敌分出最多 2 道飞剑。', '每把追剑最多分出 4 道飞剑，分剑威力提升。'] },
    { name:'雷火破军', color:'#d0b6ff', stages:['普通踏风穿过精英或首领，落雷连击附近最多 3 人。', '落雷连击扩大至 5 人，并破甲 2.5 秒。'] },
    { name:'长明同耀', color:'#ffe09b', stages:['每十连斩，存活侠客各获 12% 气血护盾和 12 点基础真气。', '护盾升至 19%，基础真气升至 18 点，小技能调息缩短 1.2 秒。'] },
    { name:'奇门星爆', color:'#ff9e68', stages:['奇门火雷与工事命中引爆敌军毒火与印记，造成范围元素冲击。', '元素冲击向周围连锁弹射 2 次，且全队流派羁绊触发威力提升 25%。'] },
  ];
  const STARTER_KILLS = 12;
  const bookSetRank = (ranks, set) => Math.min(2, ranks[set * 2] || 0, ranks[set * 2 + 1] || 0);
  const bookChoices = ranks => {
    const allGroups = [0, 1, 2, 3];
    const gaps = allGroups.filter(i => bookSetRank(ranks, i) < 2 && (ranks[i * 2] || 0) !== (ranks[i * 2 + 1] || 0));
    const chosen = gaps.length ? gaps[Math.floor(Math.random() * gaps.length)] : undefined;
    // 从 4 套合卷组中抽 3 组各出一卷，保留三选一并优先给出补齐成套的机会。
    const others = allGroups.filter(i => i !== chosen);
    while (others.length > (chosen !== undefined ? 2 : 3)) {
      others.splice(Math.floor(Math.random() * others.length), 1);
    }
    const groups = chosen !== undefined ? [chosen, ...others].sort((a, b) => a - b) : others.sort((a, b) => a - b);
    const ids = groups.map(i => {
      if (i === chosen) return (ranks[i * 2] || 0) < (ranks[i * 2 + 1] || 0) ? i * 2 : i * 2 + 1;
      return i * 2 + (Math.random() < .5 ? 0 : 1);
    });
    if (ids.every(i => i % 2 === ids[0] % 2)) {
      const idx = groups.findIndex(g => g !== chosen);
      if (idx >= 0) ids[idx] ^= 1;
    }
    return ids;
  };
  const bookOffer = (no, ranks) => ({
    no, options: bookChoices(ranks), rerolled: false, picksLeft: 1, paidRerolls: 0, boughtExtra: false, picked: [],
  });
  const hasPair = (team, duo) => duo.pair.every(id => team.some(h => CM.heroes[h.index].id === id));
  // 人物初始站位默认位于战场正中（anchorX = 86，约屏宽 50.6%），且支持玩家在大厅和局内自由调节。
  const DEFAULT_ANCHOR_X = 86;
  const ANCHOR_MIN_X = 16;
  const ANCHOR_MAX_X = 148;
  const stand = (i, anchorX = DEFAULT_ANCHOR_X) => ({
    x: clamp(anchorX + [0, -10, -10, -18][i], 8, 160),
    y: [0, -16, 16, 0][i],
  });
  const PARRY = { window:15, cooldown:72, gain:20, duration:90, recovery:4 };
  const PURSUIT = { lock:3, window:1.8, followups:2, troop:.28, elite:.16, chief:.06 };
  const DASH_WIDTH = 13;
  const guardState = () => ({ parryEnd:-1, parryReady:0, parryHit:false, focusEnd:0,
    parries:0, parryBlock:0, parryQi:0 });
  const member = (index, slot, anchorX = DEFAULT_ANCHOR_X) => ({
    index, ...stand(slot, anchorX), hp: CM.heroes[index].base[0], qi: balance.initialQi,
    hit: -10, walk: 0, left: false, ready: 0, invuln: 0, revive: 0, dashAt: 0, pursuit: null, swings: 0, hits: 0,
    action: '', strikeAt: 0, span: 0,
    fast: 0, charged: false, pose: -1, plan: CM.defaultPlan(CM.heroes[index]), learned: [], keystone: '',
    skillRanks: [1, 1, 1, 1], skillPoints: 0, weaponLevel: 0, weaponPath: -1, weaponSubPath: -1,
    gear: null, dashCritUntil: 0, skillCastSolo: 0, windFlowUntil: 0, returnQiUntil: 0,
    autoDashAt: 5, loneAt: 5, mountainAt: 6,
    passive: 0, empowered: false, fireAvatar: 0, lotusRingUntil: 0,
    comboChain: 0, comboUntil: 0, lastSkill: -1, dragonReady: false, rapidUntil: 0,
    bell: 0, bellUntil: 0, shield: 0, cooldowns: [0, 0, 0], taunt: 0, auto: true, damage: 0,
    kills: 0, healing: 0, taken: 0, blocked: 0, interrupts: 0, ...guardState(),
  });
  const lineDist = (a, b, p) => {
    const x = b.x - a.x, y = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
    return Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y);
  };
  const troop = (name, hp, attack, speed, reach, period, armor = 0, aggro = 44) => ({ name, hp, attack, speed, reach, period, armor, aggro });
  const foes = [
    troop('弯刀兵', 35, 17, 8, 9, 1.65, 0, 38), troop('快刀骑', 43, 22, 15, 10, 1.55),
    troop('铁面卫', 124, 32, 7, 11, 2, 30, 42), troop('火弩手', 54, 23, 8, 36, 2.6, 0, 58), troop('战鼓使', 95, 25, 9, 12, 1.8, 15),
    troop('断旗校尉', 420, 40, 9, 14, 2), troop('逐风使', 480, 36, 15, 15, 1.55),
    troop('玄甲将', 635, 49, 8, 14, 2.2, 30), troop('烽镝侯', 570, 43, 9, 36, 2.1),
    troop('双影客', 670, 43, 12, 14, 1.5), troop('朔夜王', 850, 55, 11, 16, 1.7, 18),
  ];
  // 难度曲线：难度 1 友好入门，中后期及高难显著增加兵潮韧性与首领威压，凸显亲自守城与构筑价值。
  const difficultyAnchors = [
    { health:.85, damage:.75, pace:.85, speed:.92, bossHealth:1.4, rest:4.6 },
    { health:1.25, damage:1.1, pace:1.05, speed:1.02, bossHealth:2.1, rest:3.5 },
    { health:1.75, damage:1.38, pace:1.3, speed:1.15, bossHealth:2.8, rest:2.75 },
    { health:2.45, damage:1.7, pace:1.6, speed:1.28, bossHealth:3.8, rest:2.05 },
  ];
  function difficultyCurve(anchors) {
    const bounds = [1, 7, 13, 20];
    return Array.from({ length: 20 }, (_, i) => {
      const level = i + 1;
      const upper = bounds.findIndex((bound, j) => j > 0 && level <= bound);
      const ratio = (level - bounds[upper - 1]) / (bounds[upper] - bounds[upper - 1]);
      const st = {};
      for (const key of Object.keys(difficultyAnchors[0])) {
        const from = anchors[upper - 1][key], to = anchors[upper][key];
        st[key] = Number((from + (to - from) * ratio).toFixed(2));
      }
      return { id: 'level' + level, level, name: '难度 ' + level, ...st };
    });
  }
  const difficulties = difficultyCurve(difficultyAnchors);
  const difficultyOf = id => difficulties.find(d => d.id === id) || difficulties[0];
  const moveInfo = (id, name, windup, power, hint) => ({ id, name, windup: Number((windup + .55).toFixed(2)), power, hint });
  const chiefMoves = [
    [
      moveInfo('banner', '竖旗号令', 2.1, 1.35, '点名震地，军旗鼓舞周围小兵'),
      moveInfo('sabre', '断军横扫', 1.45, 1.4, '正面大扇区，绕到身后'),
      moveInfo('formation', '铁骑列阵', 1.85, 1.5, '三路并进，躲进两线之间'),
    ], [
      moveInfo('rush', '逐风三冲', 1.95, 1.06, '每段重新瞄准，打断可停下连冲'),
      moveInfo('backhand', '回马刀', 1.25, 1.36, '转身横斩，避开刀锋一侧'),
      moveInfo('leap', '踏云追月', 1.65, 1.45, '跃向后排，离开落点'),
    ], [
      moveInfo('fissure', '裂地锤', 2, 1.55, '沿地面裂开，在尽头炸开'),
      moveInfo('quake', '玄甲震地', 1.75, 1.85, '近身重击，背袭可破甲'),
      moveInfo('ring', '铁壁回震', 1.9, 1.68, '外圈震荡，贴身可避开'),
    ], [
      moveInfo('rain', '烽镝箭雨', 2, 1.2, '双圈留火，落地后离开火区'),
      moveInfo('arrows', '雁翎五射', 1.55, 1.25, '五箭散射，远处间隙更宽'),
      moveInfo('hunt', '追命三矢', 1.65, .86, '逐箭点名后排，打断可停射'),
    ], [
      moveInfo('cross', '双影夹击', 1.9, 1.35, '双线交叉，落招召出幻影'),
      moveInfo('exchange', '移形换影', 1.5, 1.25, '与幻影换位，斩过沿途'),
      moveInfo('marks', '镜花乱舞', 1.6, 1.2, '分别锁定每位侠客的脚下'),
    ], [
      moveInfo('breach', '朔夜 · 破阵', 1.9, 1.42, '冲阵越过目标，侧移避开'),
      moveInfo('blaze', '朔夜 · 星火', 1.8, 1.28, '火雨封住退路，离开火区'),
      moveInfo('siege', '朔夜 · 围城', 2.1, 1.4, '双线夹击并召唤幻影'),
    ],
  ];
  const chiefChains = [
    { opener:'banner', follow:'formation', counter:'sabre', near:31 },
    { opener:'leap', follow:'backhand', counter:'rush', far:30 },
    { opener:'fissure', follow:'ring', counter:'quake', near:23 },
    { opener:'rain', follow:'arrows', counter:'hunt', far:36 },
    { opener:'cross', follow:'exchange', counter:'marks', spread:26 },
    { opener:'breach', follow:'blaze', counter:'siege', near:29 },
  ];
  const chiefTiers = [
    { level:20, label:'开场三连', follow:true, adaptive:true, tripleAt:1 },
    { level:16, label:'二阶段三连', follow:true, adaptive:true, tripleAt:2 },
    { level:11, label:'临场变招', follow:true, adaptive:true, tripleAt:Infinity },
    { level:6, label:'追加二连', follow:true, adaptive:false, tripleAt:Infinity },
    { level:1, label:'基础招式', follow:false, adaptive:false, tripleAt:Infinity },
  ];
  const chiefTactics = level => chiefTiers.find(tier => level >= tier.level);
  const chainMoveName = move => move.id === 'rush' ? '逐风截路' : move.id === 'hunt' ? '隔火追矢' : move.name;
  function chiefChainLabel(chain) {
    if (!chain) return '';
    const label = chain.switched ? '变招' : chain.step === 3 ? '终段' : '连招';
    return label + ' ' + chain.step + '/' + chain.total;
  }
  const phaseOf = e => e.hp > e.max * balance.phase2 / 100 ? 1 : e.hp > e.max * balance.phase3 / 100 ? 2 : 3;
  const hazardContains = (area, p) => area.from
    ? lineDist(area.from, area.to, p) <= area.radius
    : dist(area.to, p) <= area.radius;
  const STEP = 1 / 30;
  const ROUND_TICKS = 12 * 60 * 30;
  const CONTACT = .34;
  // 减缓英雄升级速度：前期平缓递进，10-12 分钟达到满构筑，避免开局迅速满级。
  const need = level => Math.max(8, Math.round(balance.xpBase + (level - 1) * balance.xpStep + Math.pow(level - 1, 1.8) * balance.xpCurve));
  const closest = (a, b) => a.x - b.x || Math.abs(a.y) - Math.abs(b.y) || a.id - b.id;
  const live = e => !!e && e.hp > 0;
  const activeZone = (z, tick) => tick < z.start + z.gap * z.count;
  const echoOf = (h, id, time) => h.schoolEcho?.id === id && h.schoolEcho.until > time ? h.schoolEcho.point : null;
  const aim = (a, b) => a.x === b.x && a.y === b.y ? (a.left ? Math.PI : 0) : Math.atan2(b.y - a.y, b.x - a.x);
  const along = (a, angle, r) => ({ x: a.x + Math.cos(angle) * r, y: a.y + Math.sin(angle) * r });
  const sector = (from, angle, radius, arc) => ({ to: pos(from), angle, radius, arc });
  const inSector = (area, e) => {
    const dx = e.x - area.to.x, dy = e.y - area.to.y, r = Math.hypot(dx, dy);
    return r <= area.radius && (r < 1e-6 || dx * Math.cos(area.angle) + dy * Math.sin(area.angle) >= r * Math.cos(area.arc));
  };
  const contains = (area, unit) => area.arc ? inSector(area, unit) :
    hazardContains(area, unit) && (!area.inner || dist(area.to, unit) >= area.inner);
  function displace(e, from, length) {
    if (e.cast || e.prop === 'flag' || e.boss) return false;
    Object.assign(e, along(e, aim(from, e), length));
    push(e, 0);
    return true;
  }
  function burn(e, seconds, t, stacks = 1) {
    if (!e.burn) e.burnAt = t + 1;
    e.burn = Math.max(e.burn || 0, seconds);
    e.burnStacks = Math.min(5, (e.burnStacks || 0) + stacks);
  }
  const shotTypes = ['sword', 'dart', 'petal', 'star', 'coin', 'orb'];
  const zoneTypes = ['array', 'mist', 'needles', 'whirl', 'wall', 'spring', 'wheel', 'prisonField', 'flameSea', 'bagua', 'zenChain', 'wineFire', 'rodWheel'];
  const spacing = { wudang: .72, shaolin: .32, tang: .76, emei: .8, beggar: .4, spear: .54 };
  function wheelPoint(z, tick) {
    const { from, to } = z.area;
    const portion = clamp((tick - z.start) / z.gap, 0, 2);
    const returning = portion > 1;
    const a = returning ? to : from, b = returning ? z.returnTo || from : to;
    const u = returning ? portion - 1 : portion;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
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
  // 判定两个区域是否相交（用于飞轮穿毒雾、炎刃斩火墙、拂花入莲池等技能融合）。
  function areasOverlap(a, b) {
    if (!a || !b) return false;
    const sample = area => {
      if (area.from) {
        const pts = [];
        for (let i = 0; i <= 4; i++) pts.push({ x: area.from.x + (area.to.x - area.from.x) * i / 4, y: area.from.y + (area.to.y - area.from.y) * i / 4 });
        return pts;
      }
      if (area.arc) {
        const pts = [area.to];
        for (const frac of [.4, .75, 1]) for (const f of [-.7, 0, .7]) {
          pts.push(along(area.to, area.angle + area.arc * f, area.radius * frac));
        }
        return pts;
      }
      return [area.to];
    };
    for (const p of sample(a)) if (contains(b, p)) return true;
    for (const p of sample(b)) if (contains(a, p)) return true;
    const pa = a.from ? { x: (a.from.x + a.to.x) / 2, y: (a.from.y + a.to.y) / 2 } : a.to;
    const pb = b.from ? { x: (b.from.x + b.to.x) / 2, y: (b.from.y + b.to.y) / 2 } : b.to;
    return dist(pa, pb) <= (a.radius || 0) + (b.radius || 0);
  }

  // 新货架至少有一件尚未买到的构筑遗物，旧货补位时先看剩余两格。
  function rollShopRelics(owned = {}, exclude = [], count = 3) {
    const available = CM.relicCatalog.filter(r => !(r.unique && owned[r.id]));
    const pool = available.filter(r => !exclude.includes(r.id));
    const builds = pool.filter(r => r.unique);
    const out = [];
    const hasBuild = count === 1 && CM.relicCatalog.some(r => r.unique && exclude.includes(r.id));
    const choices = !builds.length && count > 1 ? available.filter(r => r.unique) : builds;
    if (choices.length && !hasBuild) {
      const picked = choices[Math.floor(Math.random() * choices.length)];
      out.push(picked.id);
      const index = pool.indexOf(picked);
      if (index >= 0) pool.splice(index, 1);
    }
    while (out.length < count && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(i, 1)[0].id);
    }
    return out;
  }

  class Run {
    constructor(index, emit = () => {}, saved, opening = CM.defaultPlan(CM.heroes[index]), difficulty = 'level1', anchorX = DEFAULT_ANCHOR_X, preferred = '', openingKeystone = '') {
      this.emit = emit;
      this.difficulty = difficultyOf(saved ? saved.difficulty : difficulty);
      const startAnchor = clamp(Number.isFinite(anchorX) ? anchorX : DEFAULT_ANCHOR_X, ANCHOR_MIN_X, ANCHOR_MAX_X);
      this.s = saved || {
        active: 0, team: [member(index, 0, startAnchor)], tick: 0, kills: 0, bosses: 0, serial: 0, level: 1, xp: 0, oil: balance.oil,
        anchorX: startAnchor,
        spawnAt: 1, troopsResumeAt: 0, escort: false, bossAt: balance.bossPeriod, chiefIndex: 0, bossY: entryY(),
        enemies: [], debuts: 0, gold: balance.gold, forgeStones: 0, extraInsight: 0,
        forts: { barricade: 0, ballista: 0, censer: 0 }, fortTimers: { barricade: 0, ballista: 0, censer: 0 },
        lampLevel: 0, oilBuys: 0, reviveBuys: 0, qiBuys: 0, qiBuyAt: 0,
        relics: {}, shop: rollShopRelics(), shopRefreshes: 0, bloodStacks: 0, skillCastCount: 0,
        gearShop: CM.rollGearShop(1, 0), gearRolls: 0,
        martials: {}, martialShop: CM.rollMartialShop(), martialRolls: 0,
        adventure: null, adventuresDone: 0, adventureMods: {}, adventureLog: [], lastAdventureId: '',
        gadgets: { bomb: 1, frost: 0, wine: 0, array: 0 }, gadgetReady: {},
        frostBoostUntil: 0, wineBoostUntil: 0, phantoms: [],
        turretAt: 0, overdriveAt: 12, overdriveUntil: 0, interestAt: 20, fireCartAt: 5, mohistMineAt: 4.5,
        barrageHits: 0, barrageBuffStacks: 0, barrageBuffUntil: 0, thunderCount: 0, swordBoxSwings: 0,
        fortShieldAt: 5, xuanwuAt: 4, beadsCd: 0, guSpreadAt: 3, synergyProcs: {},
        dualLink: false, linkRanks: [1, 1, 1], linkAts: [0, 0, 0],
        bounty: null, bountiesWon: 0,
        combo: 0, comboAt: -9, comboBest: 0,
        link: -1, linkAt: 0, triggers: duos.map(() => 0), fire: null,
        books: books.map(() => 0), bookUses: bookSets.map(() => 0), openingCache: null, cargo: [], voyages: [], docked: 0, fires: [],
        links: duos.map(() => ({ damage: 0, kills: 0, absorbed: 0 })),
      };
      const s = this.s;
      s.difficulty = this.difficulty.id;
      delete s.lamps;
      delete s.lampAt;
      s.anchorX = clamp(Number.isFinite(s.anchorX) ? s.anchorX : startAnchor, ANCHOR_MIN_X, ANCHOR_MAX_X);
      s.troopsResumeAt ??= 0;
      s.forgeStones ??= 0;
      s.extraInsight ??= 0;
      s.forts ??= { barricade: 0, ballista: 0, censer: 0 };
      s.fortTimers ??= { barricade: 0, ballista: 0, censer: 0 };
      s.lampLevel ??= 0;
      s.oilBuys ??= 0; s.reviveBuys ??= 0; s.qiBuys ??= 0; s.qiBuyAt ??= 0;
      s.relics ??= {};
      if (!Array.isArray(s.shop) || s.shop.length !== 3) s.shop = rollShopRelics(s.relics);
      s.shopRefreshes ??= 0;
      s.bloodStacks ??= 0;
      s.skillCastCount ??= 0;
      if (!Array.isArray(s.gearShop) || !s.gearShop.length) s.gearShop = CM.rollGearShop(s.level || 1, s.gearRolls || 0);
      s.gearRolls ??= 0;
      s.martials ??= {};
      if (!Array.isArray(s.martialShop) || !s.martialShop.length) s.martialShop = CM.rollMartialShop(s.martials);
      s.martialRolls ??= 0;
      s.adventure ??= null;
      s.adventuresDone ??= 0;
      s.adventureMods ??= {};
      s.adventureLog ??= [];
      s.lastAdventureId ??= '';
      s.gadgets ??= { bomb: 1, frost: 0, wine: 0, array: 0 };
      s.gadgetReady ??= {};
      s.frostBoostUntil ??= 0;
      s.wineBoostUntil ??= 0;
      s.phantoms ??= [];
      s.turretAt ??= 0; s.overdriveAt ??= 12; s.overdriveUntil ??= 0;
      s.interestAt ??= 20; s.fireCartAt ??= 5; s.mohistMineAt ??= 4.5;
      s.barrageHits ??= 0; s.barrageBuffStacks ??= 0; s.barrageBuffUntil ??= 0;
      s.thunderCount ??= 0; s.swordBoxSwings ??= 0;
      s.fortShieldAt ??= 5; s.xuanwuAt ??= 4; s.beadsCd ??= 0; s.guSpreadAt ??= 3;
      s.synergyProcs ??= {};
      s.dualLink ??= false;
      s.linkRanks ??= [1, 1, 1];
      s.linkAts ??= [0, 0, 0];
      s.bounty ??= null;
      s.bountiesWon ??= 0;
      while (s.books.length < books.length) s.books.push(0);
      s.bookUses ??= bookSets.map(() => 0);
      while (s.bookUses.length < bookSets.length) s.bookUses.push(0);
      // 升级前已过开卷门槛的对局也补发一次，领完会写回 null。
      if (s.openingCache === undefined) s.openingCache = s.kills >= STARTER_KILLS ? bookOffer(0, s.books) : null;
      s.shots ??= [];
      s.zones ??= [];
      for (const e of s.enemies) if (e.boss) e.turn ??= e.intent ? 1 : 0;
      for (const h of s.team) {
        if (h.parryEnd === undefined) Object.assign(h, guardState());
        h.cooldowns ??= [0, 0, 0];
        h.skillRanks ??= [1, 1, 1, 1];
        h.skillPoints ??= 0;
        h.weaponLevel ??= 0;
        h.weaponPath ??= -1;
        h.weaponSubPath ??= -1;
        h.gear ??= null;
        h.dashCritUntil ??= 0;
        h.keystone ??= '';
        h.skillCastSolo ??= 0;
        h.windFlowUntil ??= 0;
        h.returnQiUntil ??= 0;
        h.autoDashAt ??= 5;
        h.loneAt ??= 5;
        h.mountainAt ??= 6;
        h.passive ??= 0;
        h.taunt ??= 0;
      }
      this.actor = null;
      if (!saved) {
        this.h.plan = opening;
        this.h.schoolStyle = preferred;
        this.h.keystone = CM.keystoneCatalog.some(k => k.id === openingKeystone) ? openingKeystone : '';
        this.h.learned = CM.recommend(CM.heroes[index], this.points, opening, [], preferred);
      }
      this.synergies = {};
      this.refreshSynergies(false);
      this.stats = this.s.team.map(h => this.attributes(h));
      if (!saved) {
        this.h.hp = this.p.max;
        this.advance(0);
      }
    }
    get h() { return this.actor || this.s.team[this.s.active]; }
    get hero() { return CM.heroes[this.h.index]; }
    get p() { return this.stats[this.s.team.indexOf(this.h)]; }
    get fee() { return balance['hire' + (this.s.team.length + 1)]; }
    get maxOil() { return balance.oil + (this.s.lampLevel || 0) * 120; }
    setAnchor(x) {
      const next = clamp(Math.round(Number(x) || DEFAULT_ANCHOR_X), ANCHOR_MIN_X, ANCHOR_MAX_X);
      this.s.anchorX = next;
      return next;
    }
    relicCount(id) { return this.s.relics?.[id] || 0; }
    martialRank(id) { return this.s.martials?.[id] || 0; }
    synTier(id) { return this.synergies?.[id] || 0; }
    // 汇总全队 8 大万象流派印记层数与来源，支撑实时羁绊激活与界面展示。
    synergySummary() {
      const s = this.s;
      const counts = Object.fromEntries(CM.synergyCatalog.map(syn => [syn.id, 0]));
      const sources = Object.fromEntries(CM.synergyCatalog.map(syn => [syn.id, []]));
      const add = (tags, label) => {
        if (!tags?.length) return;
        for (const tag of tags) if (counts[tag] !== undefined) {
          counts[tag]++;
          sources[tag].push(label);
        }
      };
      // 1. 行商遗物（每种持有的遗物贡献其流派印记）
      for (const r of CM.relicCatalog) if (this.relicCount(r.id)) add(r.tags, r.name);
      // 2. 江湖绝世武功（每门已学武功贡献其流派印记）
      for (const m of CM.martialCatalog) if (this.martialRank(m.id)) add(m.tags, '《' + m.name + '》');
      // 3. 渡船秘籍（每卷已习得秘籍贡献其流派印记）
      books.forEach((b, i) => { if (s.books[i] > 0) add(b.tags, b.name); });
      // 4. 已建城关工事（每座已建工事贡献 1 点对应流派）
      for (const f of CM.fortDefs) if ((s.forts?.[f.id] || 0) > 0) add(f.tags, f.name);
      // 5. 各侠客：装备奇门特效 + 已激活天星命格 + 主修改招 + 星图单脉点亮 ≥ 5 星
      for (const h of s.team) {
        const hero = CM.heroes[h.index];
        if (h.gear?.tags?.length) add(h.gear.tags, hero.school + '·' + h.gear.name);
        if (h.learned.length >= CM.KEYSTONE_MIN_POINTS && h.keystone) {
          const ks = CM.keystoneCatalog.find(k => k.id === h.keystone);
          if (ks) add(ks.tags, hero.school + '·' + ks.name);
        }
        const style = CM.activeStyle(hero, h.learned, h.schoolStyle);
        if (style) {
          add(style.tags, hero.school + '·' + style.name);
          if (this.relicCount(style.relic.id)) add(style.relic.tags, style.relic.name);
        }
        const bCounts = [0, 0, 0];
        for (const nid of h.learned) { const b = hero.nodes[nid]?.branch; if (b >= 0) bCounts[b]++; }
        hero.branchMeta?.forEach((meta, bi) => {
          if (bCounts[bi] >= 5) add([meta.tag], hero.school + '·' + hero.branches[bi].name + '脉');
        });
      }
      return CM.synergyCatalog.map(def => {
        const count = counts[def.id];
        const tier = count >= def.t4 ? 2 : count >= def.t2 ? 1 : 0;
        return { ...def, count, tier, sources: sources[def.id], procs: s.synergyProcs?.[def.id] || 0 };
      });
    }
    refreshSynergies(announce = true) {
      const prev = this.synergies || {};
      const list = this.synergySummary();
      const next = {};
      for (const item of list) {
        next[item.id] = item.tier;
        if (announce && item.tier > (prev[item.id] || 0) && this.s.team[0]) {
          this.emit('synergy', pos(this.h), item.name + (item.tier === 2 ? ' · 圆满(4)' : ' · 共鸣(2)'), item.color);
          this.emit('message', '流派达成【' + item.name + ' ' + (item.tier === 2 ? '四件圆满' : '二件共鸣') + '】：' + (item.tier === 2 ? item.desc4 : item.desc2));
        }
      }
      this.synergies = next;
      return list;
    }
    get shopDiscount() { return this.synTier('wealth') >= 1 ? .85 : 1; }
    get forgeDiscount() { return Math.pow(.8, Math.min(3, this.relicCount('iron_manual'))) * this.shopDiscount; }
    fortCost(id) {
      const def = CM.fortDefs.find(f => f.id === id);
      const lv = this.s.forts?.[id] || 0;
      if (!def || lv >= 3) return 0;
      const blueprint = this.relicCount('mohist_blueprint') ? .75 : 1;
      return Math.round(def.costs[lv] * blueprint * this.shopDiscount);
    }
    recalcTeam(healRatio = true, announce = true) {
      const s = this.s;
      this.refreshSynergies(announce);
      const prevMax = this.stats.map(st => st?.max || 1);
      this.stats = s.team.map(h => this.attributes(h));
      if (healRatio) s.team.forEach((h, i) => {
        if (live(h)) h.hp = Math.min(this.stats[i].max, Math.max(1, h.hp * this.stats[i].max / prevMax[i]));
      });
    }
    attributes(h) {
      const s = this.s;
      const hero = CM.heroes[h.index];
      const p = CM.attributes(
        hero, h.learned, s.level,
        h.weaponLevel || 0, h.weaponPath ?? -1, h.weaponSubPath ?? -1,
        h.gear || null, s.martials || null, s.adventureMods || null,
        h.keystone || '', s.team.length, this.synergies
      );
      p.schoolStyle = CM.activeStyle(hero, h.learned, h.schoolStyle);
      p.schoolRelic = !!p.schoolStyle && !!this.relicCount(p.schoolStyle.relic.id);
      p.hunt += hunt(s.books[2]);
      p.cool *= 1 - dashCut(s.books[3]);
      if (s.books[0]) p.areaScale *= 1 + spread(s.books[0]) * .011;
      // 遗物属性加成（追风履、百炼谱、修罗血印、玄武重甲）
      const boots = this.relicCount('wind_boots');
      if (boots) {
        p.stride += 15 * boots;
        p.walk *= 1 + .15 * boots;
        p.cool *= Math.pow(.85, boots);
      }
      const manualCount = this.relicCount('iron_manual');
      if (manualCount) p.def += 4 * manualCount;
      if (this.relicCount('xuanwu_plate')) p.def += 8;
      if (p.keystone === 'iron_bastion') {
        const extraDef = (manualCount ? 4 * manualCount : 0) + (this.relicCount('xuanwu_plate') ? 8 : 0);
        if (extraDef) p.atk += Math.round(extraDef * 2.8);
      }
      const bloodBonus = (s.bloodStacks || 0) * 3;
      if (bloodBonus) p.atk = Math.max(1, Math.round(p.atk * (1 + bloodBonus / 100)));
      return p;
    }
    skillInfo(slot, h = this.h) {
      const idx = this.s.team.indexOf(h);
      const p = this.stats[idx] || this.attributes(h);
      const hero = CM.heroes[h.index];
      let bonusArea = 0;
      if (hero.id === 'shaolin' && h.taunt > this.time && slot === 2) bonusArea += .35;
      if (hero.id === 'shaolin' && CM.hasWeapon(p, 'dharma') && slot === 0) bonusArea += .2;
      if (hero.id === 'emei' && CM.hasWeapon(p, 'jadeflute') && slot === 2) bonusArea += .25;
      if (hero.id === 'beggar' && slot === 3) bonusArea += (h.passive || 0) * .06;
      if (hero.id === 'spear' && CM.hasWeapon(p, 'crimson_spear') && h.charged) bonusArea += .3;
      const spec = CM.skillSpec(hero, slot, p, h.skillRanks?.[slot] || 1, bonusArea);
      const style = p.schoolStyle;
      const allyAim = () => this.s.team.reduce((reach, ally) => live(ally) ? Math.max(reach, dist(h, ally)) : reach, 28);
      if (style?.id === 'dragon_spot' && slot === 0) {
        const source = echoOf(h, style.id, this.time);
        if (source) return { ...spec, name: '借势龙掌', source, spentEcho: true, tip: style.relic.tip };
      }
      if (style?.slot === slot) {
        const { id, skillName, tip } = style;
        const chosen = { ...spec, name: skillName, school: id, tip: p.schoolRelic ? tip + ' ' + style.relic.tip : tip };
        const echo = echoOf(h, id, this.time);
        switch (id) {
          case 'array_yin': {
            const fieldZone = this.s.zones.find(z => z.id === 'prisonField' && z.by === h.index && activeZone(z, this.s.tick) && dist(h, z.area.to) <= 90);
            if (fieldZone) return { ...chosen, anchor: fieldZone.area.to };
            break;
          }
          case 'sword_return':
            if (echo) return { ...chosen, anchor: echo, spentEcho: true };
            break;
          case 'guardian_bell':
          case 'moving_spring':
            return { ...chosen, shape: 'ally', aimable: true, aimRange: allyAim(), radius: spec.radius || 16 };
          case 'roar_route':
            return { ...chosen, shape: 'fan', aimable: true, reach: spec.reach * 1.12, arc: .86 };
          case 'wheel_lance': {
            const wheel = this.s.zones.find(z => z.id === 'wheel' && z.by === h.index && !z.caught && activeZone(z, this.s.tick));
            if (wheel || echo) return { ...chosen, source: wheel ? wheelPoint(wheel, this.s.tick) : echo, spentEcho: !wheel };
            break;
          }
          case 'petal_relay':
          case 'dragon_spot':
            return { ...chosen, shape: 'spot', aimable: true, reach: Math.min(85, 55 * spec.areaMul), radius: Math.min(30, 17 * spec.areaMul) };
          case 'drunk_return':
            // 两段醉步沿用同一个抬手入口，换侧后的 click 不会顺势把人送回去。
            if (echo) return { ...chosen, name: '醉影归步', shape: 'step', aimable: true, aimRange: 26, anchor: echo, backStep: true };
            return { ...chosen, shape: 'step', aimable: true, aimRange: 26 };
          case 'fuse_line':
            return { ...chosen, shape: 'line', aimable: true, reach: Math.min(106, 63 * spec.areaMul), radius: Math.min(14, 7 * spec.areaMul) };
          case 'frost_array':
            return { ...chosen, shape: 'spot', aimable: true, reach: Math.min(92, spec.reach * 1.1), radius: Math.min(32, spec.radius * 1.15) };
          case 'zen_charge':
            return { ...chosen, shape: 'line', aimable: true, reach: Math.min(62, 34 * spec.areaMul), radius: Math.min(18, 12 * spec.areaMul) };
          case 'mine_mist':
            return { ...chosen, shape: 'spot', aimable: true, reach: Math.min(90, spec.reach * 1.1), radius: Math.max(13, spec.radius * .88) };
          case 'karma_flurry':
            return { ...chosen, shape: 'rays', aimable: true, reach: Math.min(96, spec.reach * 1.18), radius: Math.min(10, 6.2 * spec.areaMul), arc: .36 };
          case 'cyclone_rod':
            return { ...chosen, shape: 'line', aimable: true, reach: Math.min(92, spec.reach * 1.12), radius: Math.min(14, 9.5 * spec.areaMul) };
          case 'flame_lance':
            return { ...chosen, shape: 'line', aimable: true, reach: Math.min(72, 42 * spec.areaMul), radius: Math.min(14, 9 * spec.areaMul) };
        }
        return chosen;
      }
      if (this.isManual(h)) {
        if (spec.id === 'drunk') return { ...spec, aimable: true, shape: 'step', aimRange: 22 };
        if (spec.id === 'heal') return { ...spec, aimable: true, aimRange: allyAim() };
      }
      return spec;
    }
    // 锻造武器（优先消耗玄铁，不足则消耗享折扣后的银两）
    upgradeWeapon(slot = this.s.active, useStone = true) {
      const h = this.s.team[slot];
      if (!h || h.weaponLevel >= CM.MAX_WEAPON_LEVEL) return false;
      const cost = CM.weaponCost(h.weaponLevel, this.forgeDiscount);
      if (useStone && this.s.forgeStones > 0) {
        this.s.forgeStones--;
      } else if (this.s.gold >= cost) {
        this.s.gold -= cost;
      } else return false;
      const oldMax = this.stats[slot].max;
      h.weaponLevel++;
      if (h.weaponLevel >= 2 && h.weaponPath < 0) {
        h.weaponPath = Math.min(2, h.plan === CM.manual ? 0 : h.plan);
      }
      this.stats[slot] = this.attributes(h);
      if (live(h)) h.hp = Math.min(this.stats[slot].max, h.hp * this.stats[slot].max / oldMax);
      return true;
    }
    chooseWeapon(slot, pathIndex) {
      const h = this.s.team[slot];
      if (!h || h.weaponLevel < 2 || pathIndex < 0 || pathIndex > 2 || h.weaponPath === pathIndex) return false;
      const fee = h.weaponPath < 0 ? 0 : 20;
      if (this.s.gold < fee) return false;
      this.s.gold -= fee;
      const oldMax = this.stats[slot].max;
      h.weaponPath = pathIndex;
      if (h.weaponSubPath === pathIndex) h.weaponSubPath = -1;
      this.stats[slot] = this.attributes(h);
      if (live(h)) h.hp = Math.min(this.stats[slot].max, h.hp * this.stats[slot].max / oldMax);
      return true;
    }
    // 神兵双魂融合：满 +6 觉醒后花重金融合第二把门派神兵！
    fuseWeapon(slot, subIndex) {
      const h = this.s.team[slot];
      if (!h || h.weaponLevel < CM.MAX_WEAPON_LEVEL || subIndex < 0 || subIndex > 2 || subIndex === h.weaponPath || h.weaponSubPath === subIndex) return false;
      const cost = Math.round(CM.FUSE_WEAPON_COST * this.forgeDiscount);
      if (this.s.gold < cost) return false;
      this.s.gold -= cost;
      const oldMax = this.stats[slot].max;
      h.weaponSubPath = subIndex;
      this.stats[slot] = this.attributes(h);
      if (live(h)) h.hp = Math.min(this.stats[slot].max, h.hp * this.stats[slot].max / oldMax);
      this.emit('synergy', pos(h), '神兵双魂融合', '#ffd14c');
      return true;
    }
    // 技能研习升阶（优先消耗免费武学点，不足则消耗享折扣后的银两）
    upgradeSkill(slot, skillSlot) {
      const h = this.s.team[slot];
      if (!h || skillSlot < 0 || skillSlot > 3) return false;
      const rank = h.skillRanks[skillSlot] || 1;
      if (rank >= CM.MAX_SKILL_RANK) return false;
      if (h.skillPoints > 0) {
        h.skillPoints--;
      } else {
        const cost = CM.skillCost(rank, this.forgeDiscount);
        if (this.s.gold < cost) return false;
        this.s.gold -= cost;
      }
      h.skillRanks[skillSlot] = rank + 1;
      return true;
    }
    // 星座「顿悟」：花费递增银两为全队突破悟性上限（最多 +8 点，达 26 点）
    buyInsight() {
      const s = this.s, bought = s.extraInsight || 0;
      const cost = CM.insightCost(bought);
      if (!cost || bought >= CM.MAX_EXTRA_INSIGHT || s.gold < cost) return false;
      s.gold -= cost;
      s.extraInsight = bought + 1;
      s.team.forEach((ally, slot) => {
        if (ally.plan !== CM.manual) this.update(ally.learned, slot, true);
      });
      this.emit('synergy', pos(this.h), '顿悟 · 全队悟性 +1', '#ffe888');
      return true;
    }
    // 战场工事修建与升阶（火油拒马 / 城头床弩 / 聚灵战鼓台）
    upgradeFort(id) {
      const def = CM.fortDefs.find(f => f.id === id);
      const s = this.s;
      if (!def || !s.oil) return false;
      const lv = s.forts[id] || 0;
      if (lv >= 3) return false;
      const cost = this.fortCost(id);
      if (s.gold < cost) return false;
      s.gold -= cost;
      s.forts[id] = lv + 1;
      this.recalcTeam(true);
      this.emit('ring', { x: def.x, y: def.y }, '#ffca55', 22);
      this.emit('synergy', { x: def.x, y: def.y }, def.name + ' Lv.' + (lv + 1), '#ffde73');
      return true;
    }
    // 江湖行商：买遗物 / 刷新货架
    buyRelic(shopIndex) {
      const s = this.s, id = s.shop?.[shopIndex];
      const def = CM.relicCatalog.find(r => r.id === id);
      const cost = def ? Math.round(def.cost * this.shopDiscount) : 0;
      if (!def || s.gold < cost || (def.unique && this.relicCount(id))) return false;
      s.gold -= cost;
      s.relics[id] = (s.relics[id] || 0) + 1;
      this.restockRelic(shopIndex);
      this.recalcTeam(true);
      this.emit('synergy', pos(this.h), '得宝 · ' + def.name, def.color);
      return true;
    }
    buySchoolRelic(slot, id) {
      const h = this.s.team[slot];
      const relic = h && CM.heroes[h.index].schoolStyles.find(style => style.relic.id === id)?.relic;
      const cost = relic ? Math.round(relic.cost * this.shopDiscount) : 0;
      if (!relic || this.relicCount(id) || this.s.gold < cost) return false;
      this.s.gold -= cost;
      this.s.relics[id] = 1;
      this.recalcTeam(true);
      this.emit('synergy', pos(h), '得宝 · ' + relic.name, CM.heroes[h.index].color);
      return true;
    }
    restockRelic(shopIndex) {
      const s = this.s, exclude = s.shop.filter((_, i) => i !== shopIndex);
      s.shop[shopIndex] = rollShopRelics(s.relics, exclude, 1)[0];
    }
    refreshShop() {
      const s = this.s, cost = Math.round(CM.shopRefreshCost(s.shopRefreshes || 0) * this.shopDiscount);
      if (s.gold < cost) return false;
      s.gold -= cost;
      if (this.relicCount('treasure_basin')) s.gold += 15;
      s.shopRefreshes = (s.shopRefreshes || 0) + 1;
      s.shop = rollShopRelics(s.relics, s.shop);
      return true;
    }
    // ========== 奇门锦囊道具：购买与战场主动释放 ==========
    gadgetCost(id) {
      const def = CM.gadgetCatalog.find(g => g.id === id);
      return def ? Math.round(def.cost * this.shopDiscount) : 0;
    }
    buyGadget(id) {
      const def = CM.gadgetCatalog.find(g => g.id === id), s = this.s;
      if (!def || !s.oil || (s.gadgets[id] || 0) >= 5) return false;
      const cost = this.gadgetCost(id);
      if (s.gold < cost) return false;
      s.gold -= cost;
      s.gadgets[id] = (s.gadgets[id] || 0) + 1;
      this.emit('synergy', pos(this.h), '备齐 · ' + def.name, def.color);
      return true;
    }
    canUseGadget(id) {
      const s = this.s;
      return !this.ended && s.oil > 0 && (s.gadgets?.[id] || 0) > 0 && this.time >= (s.gadgetReady?.[id] || 0);
    }
    useGadget(id) {
      const def = CM.gadgetCatalog.find(g => g.id === id), s = this.s, t = this.time;
      if (!def || !this.canUseGadget(id)) return false;
      s.gadgets[id]--;
      s.gadgetReady[id] = t + def.cd;
      const actor = live(this.h) ? this.h : (s.team.find(live) || s.team[0]);
      if (!actor) return false;
      this.as(actor, () => {
        const kills = s.kills;
        if (id === 'bomb') {
          const alive = s.enemies.filter(live).sort((a, b) => (b.boss ? 90 : b.elite ? 40 : 0) - (a.boss ? 90 : a.elite ? 40 : 0) || a.x - b.x);
          const spots = [];
          for (const e of alive) {
            if (spots.every(pt => dist(pt, e) > 18)) spots.push(pos(e));
            if (spots.length >= 3) break;
          }
          while (spots.length < 3) spots.push({ x: clamp(actor.x + 30 + spots.length * 24, 15, field.right - 10), y: (spots.length - 1) * 16 });
          for (const pt of spots) {
            this.emit('gadgetFx', 'bomb', pt, 24);
            this.area(pt, 24, 3.2, e => {
              e.broken = Math.max(e.broken, t + 4);
              if (!e.boss) e.stun = Math.max(e.stun, t + 1.8);
              burn(e, 4, t, 5);
              this.tryElementFusion(e, 'fire');
            }, 'ignite', true);
          }
          this.emit('synergy', spots[0], '霹雳火雷 · 轰天', def.color);
          this.emit('sfx', 'thunder');
        } else if (id === 'frost') {
          s.frostBoostUntil = Math.max(s.frostBoostUntil || 0, t + 5);
          this.emit('gadgetFx', 'frost', pos(actor), 90);
          for (const e of s.enemies) {
            if (!live(e)) continue;
            e.slow = Math.max(e.slow, t + 4.5);
            if (!e.boss) e.root = Math.max(e.root, t + 3.5);
            else if (e.cast) e.cast += 1.2;
            this.tryElementFusion(e, 'ice');
          }
          this.emit('synergy', pos(actor), '冰魄寒玉 · 冻绝全场', def.color);
          this.emit('sfx', 'frost');
        } else if (id === 'wine') {
          s.wineBoostUntil = Math.max(s.wineBoostUntil || 0, t + 8);
          this.emit('gadgetFx', 'wine', pos(actor), 42);
          for (const [i, ally] of s.team.entries()) {
            if (!live(ally)) continue;
            this.as(ally, () => {
              this.gain(40);
              this.heal(this.stats[i].max * .15, ally);
            });
            ally.fast = Math.max(ally.fast || 0, t + 8);
          }
          this.emit('synergy', pos(actor), '狂战烈酒 · 全队沸血', def.color);
          this.emit('sfx', 'level');
        } else if (id === 'array') {
          const center = { x: clamp(Math.max(actor.x + 14, s.anchorX + 6), 24, 155), y: clamp(actor.y, -18, 18) };
          s.zones.push({ id: 'bagua', area: { to: center, radius: 34 }, by: actor.index, start: s.tick, gap: 20, count: 21, scale: 1.5, step: 0, rank: 1 });
          this.emit('gadgetFx', 'array', center, 34);
          this.emit('synergy', center, '墨家奇门阵 · 启阵', def.color);
          this.emit('sfx', 'toll');
        }
        this.finishSweep(actor, def.color, kills, def.name);
      });
      return true;
    }
    // ========== 刷装备：刷新铁匠货摊与买装穿戴（旧装半价折银） ==========
    refreshGearShop() {
      const s = this.s, cost = Math.round(CM.gearRollCost(s.gearRolls || 0) * this.shopDiscount);
      if (s.gold < cost) return false;
      s.gold -= cost;
      if (this.relicCount('treasure_basin')) s.gold += 15;
      s.gearRolls = (s.gearRolls || 0) + 1;
      s.gearShop = CM.rollGearShop(s.level, s.gearRolls);
      return true;
    }
    buyGear(slot, offerIdx) {
      const s = this.s, h = s.team[slot], item = s.gearShop?.[offerIdx];
      if (!h || !item) return false;
      const price = Math.round(item.price * this.forgeDiscount);
      if (s.gold < price) return false;
      s.gold -= price;
      const refund = h.gear ? Math.round(h.gear.price * .5) : 0;
      if (refund) s.gold += refund;
      h.gear = { ...item, mods: { ...item.mods }, tags: item.tags ? item.tags.slice() : [] };
      s.gearShop[offerIdx] = CM.rollGearItem(s.level, s.gearRolls || 0, 0);
      this.recalcTeam(true);
      this.emit('synergy', pos(h), '换装 · ' + item.label + item.name, item.color);
      return { ok: true, item, refund };
    }
    // ========== 刷武功：刷新藏经阁书架与习得/升重江湖绝学 ==========
    refreshMartialShop() {
      const s = this.s, cost = Math.round(CM.martialRollCost(s.martialRolls || 0) * this.shopDiscount);
      if (s.gold < cost) return false;
      s.gold -= cost;
      if (this.relicCount('treasure_basin')) s.gold += 15;
      s.martialRolls = (s.martialRolls || 0) + 1;
      s.martialShop = CM.rollMartialShop(s.martials, s.martialShop);
      return true;
    }
    buyMartial(shopIdx) {
      const s = this.s, id = s.martialShop?.[shopIdx];
      const def = CM.martialCatalog.find(m => m.id === id);
      if (!def) return false;
      const rank = s.martials[id] || 0;
      if (rank >= CM.MAX_MARTIAL_RANK) return false;
      const cost = CM.martialBuyCost(def, rank, this.forgeDiscount);
      if (s.gold < cost) return false;
      s.gold -= cost;
      s.martials[id] = rank + 1;
      const next = CM.rollMartialShop(s.martials, s.martialShop.filter((_, i) => i !== shopIdx));
      if (next.length) s.martialShop[shopIdx] = next[0];
      else s.martialShop.splice(shopIdx, 1);
      this.recalcTeam(true);
      this.emit('synergy', pos(this.h), '修成 · ' + def.name + ' ' + (rank + 1) + '重', def.color);
      return { ok: true, def, rank: rank + 1 };
    }
    // ========== 刷奇遇：银两寻访武侠奇遇并抉择结算 ==========
    addAdventureMod(mods) {
      const s = this.s;
      for (const [k, v] of Object.entries(mods)) {
        s.adventureMods[k] = (s.adventureMods[k] || 0) + v;
      }
      this.recalcTeam(true);
    }
    grantExperience(amount) {
      const s = this.s;
      s.xp += Math.max(1, Math.round(amount));
      while (s.xp >= need(s.level)) {
        s.xp -= need(s.level++);
        const grantSkillPt = s.level % 2 === 0;
        s.team.forEach((ally, slot) => {
          if (grantSkillPt) {
            ally.skillPoints = (ally.skillPoints || 0) + 1;
            this.autoSpendSkillPoint(ally);
          }
          this.update(ally.learned, slot, true);
        });
        this.emit('level', s.level, grantSkillPt);
      }
    }
    rollAdventure() {
      const s = this.s;
      if (s.adventure || !s.oil || this.ended) return false;
      const cost = Math.round(CM.adventureCost(s.adventuresDone || 0) * this.shopDiscount);
      if (s.gold < cost) return false;
      s.gold -= cost;
      const pool = CM.adventureCatalog.filter(ev => ev.id !== s.lastAdventureId);
      const picked = pool[Math.floor(Math.random() * pool.length)] || CM.adventureCatalog[0];
      s.adventure = picked.id;
      s.lastAdventureId = picked.id;
      return picked;
    }
    resolveAdventure(choiceIdx) {
      const s = this.s, id = s.adventure;
      const ev = CM.adventureCatalog.find(item => item.id === id);
      if (!ev || !ev.choices[choiceIdx]) return false;
      s.adventure = null;
      s.adventuresDone = (s.adventuresDone || 0) + 1;
      let summary = '';
      const h = this.h;
      switch (id) {
        case 'cliff_master':
          if (choiceIdx === 0) {
            if ((s.extraInsight || 0) < CM.MAX_EXTRA_INSIGHT) {
              s.extraInsight = (s.extraInsight || 0) + 1;
              s.team.forEach((ally, slot) => { if (ally.plan !== CM.manual) this.update(ally.learned, slot, true); });
            }
            this.grantExperience(Math.ceil(need(s.level) * .6));
            summary = '得高人指点：全队悟性 +1 且修为大增！';
          } else if (choiceIdx === 1) {
            const cands = CM.martialCatalog.filter(m => (s.martials[m.id] || 0) < CM.MAX_MARTIAL_RANK);
            const chosen = cands[Math.floor(Math.random() * cands.length)];
            if (chosen) {
              s.martials[chosen.id] = (s.martials[chosen.id] || 0) + 1;
              this.recalcTeam(true);
              summary = '获赐武学残卷：《' + chosen.name + '》升至 ' + s.martials[chosen.id] + ' 重！';
            } else {
              this.addAdventureMod({ power: 16 });
              summary = '武功皆臻化境，化为全队威力 +16%！';
            }
          } else {
            this.addAdventureMod({ power: 10, reach: 2 });
            summary = '习得孤崖剑意：全队永久威力 +10%、射程 +2 格！';
          }
          break;
        case 'sword_tomb':
          if (choiceIdx === 0) {
            s.forgeStones = (s.forgeStones || 0) + 2;
            this.spawn(2, -16); this.spawn(2, 16);
            summary = '拔出古剑得玄铁 ×2！惊动 2 名铁面卫袭关！';
          } else if (choiceIdx === 1) {
            const minR = Math.random() < .42 ? 4 : 3;
            const item = CM.rollGearItem(s.level + 2, (s.gearRolls || 0) + 5, minR);
            const refund = h.gear ? h.gear.price : 0;
            if (refund) s.gold += refund;
            h.gear = item;
            this.recalcTeam(true);
            summary = '匣中得宝：' + CM.heroes[h.index].name + '换上【' + item.label + '】' + item.name + (refund ? '（旧装折银 +' + refund + '两）' : '') + '！';
          } else {
            this.addAdventureMod({ crit: 6, pierce: 12 });
            summary = '英灵庇佑：全队永久会心 +6%、穿透 +12%！';
          }
          break;
        case 'drunk_taoist':
          if (choiceIdx === 0) {
            const loss = Math.max(0, Math.min(60, s.oil - 60));
            s.oil -= loss;
            this.addAdventureMod({ power: 18, speed: 12 });
            summary = '痛饮烈火烧（灯油 −' + loss + '）：全队永久威力 +18%、攻速 +12%！';
          } else if (choiceIdx === 1) {
            this.addOil(180);
            s.team.forEach((ally, i) => { if (live(ally)) { ally.hp = this.stats[i].max; ally.qi = 100; } });
            summary = '烈酒浇灯：城灯 +180 油，全队满血满真气！';
          } else {
            s.gadgets.wine = Math.min(5, (s.gadgets.wine || 0) + 2);
            this.addAdventureMod({ spirit: 18 });
            summary = '醉道人相赠【狂战烈酒】×2，全队回气 +18%！';
          }
          break;
        case 'merchant_caravan':
          if (choiceIdx === 0) {
            const gain = 180 + Math.floor(Math.random() * 161);
            s.gold += gain;
            summary = '商队酬谢重金：立得银两 +' + gain + ' 两！';
          } else if (choiceIdx === 1) {
            const unowned = CM.relicCatalog.filter(r => !s.relics[r.id]);
            const pool = unowned.length ? unowned : CM.relicCatalog.filter(r => !r.unique);
            const r = pool[Math.floor(Math.random() * pool.length)];
            s.relics[r.id] = (s.relics[r.id] || 0) + 1;
            if (r.unique && s.shop.includes(r.id)) this.restockRelic(s.shop.indexOf(r.id));
            this.recalcTeam(true);
            summary = '获赠异域奇珍：【' + r.name + '】×' + s.relics[r.id] + '！';
          } else {
            const unmaxed = CM.fortDefs.filter(f => (s.forts[f.id] || 0) < 3);
            if (unmaxed.length) {
              const f = unmaxed[Math.floor(Math.random() * unmaxed.length)];
              s.forts[f.id] = (s.forts[f.id] || 0) + 1;
              summary = '商队匠人助筑：【' + f.name + '】免费升至 Lv.' + s.forts[f.id] + '！';
            } else {
              s.gold += 260;
              this.addAdventureMod({ guard: 4 });
              summary = '工事皆已满阶，获酬银 260 两且全队防御 +4！';
            }
          }
          break;
        case 'secret_pavilion':
          if (choiceIdx === 0) {
            s.team.forEach(ally => {
              ally.skillPoints = (ally.skillPoints || 0) + 1;
              this.autoSpendSkillPoint(ally);
            });
            summary = '拓印宗师残碑：全队每位侠客武学点 +1！';
          } else {
            this.addAdventureMod({ stride: 15, haste: 12, cdr: 6 });
            summary = '参悟绝世身法：全队永久移速 +15%、踏风调息 -12%、技能调息 -6%！';
          }
          break;
        case 'iron_forge':
          if (choiceIdx === 0) {
            if (h.weaponLevel < CM.MAX_WEAPON_LEVEL) {
              h.weaponLevel++;
              if (h.weaponLevel >= 2 && h.weaponPath < 0) h.weaponPath = Math.min(2, h.plan === CM.manual ? 0 : h.plan);
              this.recalcTeam(true);
              summary = '名匠开炉淬火：' + CM.heroes[h.index].name + '兵器直升 +' + h.weaponLevel + '！';
            } else {
              this.addAdventureMod({ power: 16, reach: 3 });
              summary = '兵器已达 +6，转铸剑意：全队永久威力 +16%、射程 +3 格！';
            }
          } else {
            this.addAdventureMod({ health: 18, guard: 5 });
            s.team.forEach((ally, i) => { if (live(ally)) this.heal(this.stats[i].max * .4, ally); });
            summary = '打制玄铁重甲：全队永久气血 +18%、防御 +5 并回血 40%！';
          }
          break;
        case 'herb_king':
          if (choiceIdx === 0) {
            s.team.forEach(ally => { if (live(ally)) ally.hp = Math.max(1, Math.round(ally.hp * .7)); });
            this.addAdventureMod({ power: 20, hunt: 20 });
            summary = '吞服虎狼丹：全队永久威力 +20%、对精英首领增伤 +20%！';
          } else {
            this.addOil(120);
            this.addAdventureMod({ heal: 4, leech: 4 });
            summary = '饮下回春露：城灯 +120 油，全队永久回血 +4/秒、击败回血 +4！';
          }
          break;
        case 'tianji_gamble':
          if (choiceIdx === 0) {
            if (Math.random() < .65) {
              s.gold += 350;
              s.forgeStones = (s.forgeStones || 0) + 1;
              this.addAdventureMod({ power: 12 });
              summary = '天机大吉！立得 350 两 + 玄铁 ×1 + 全队威力 +12%！';
            } else {
              s.forgeStones = (s.forgeStones || 0) + 1;
              this.addAdventureMod({ crit: 8 });
              this.spawn(2, -12); this.spawn(3, 12);
              summary = '逢凶化吉！敌军精锐趁乱突袭，但仍得玄铁 ×1 + 全队会心 +8%！';
            }
          } else {
            s.gold += 140;
            this.grantExperience(Math.ceil(need(s.level) * .75));
            summary = '顺天应人：稳得 140 两银两且全队修为大增！';
          }
          break;
        case 'meteor_furnace':
          if (choiceIdx === 0) {
            const minR = Math.random() < .48 ? 4 : 3;
            const item = CM.rollGearItem(s.level + 3, (s.gearRolls || 0) + 6, minR);
            const refund = h.gear ? h.gear.price : 0;
            if (refund) s.gold += refund;
            h.gear = item;
            this.recalcTeam(true);
            summary = '星火重铸：' + CM.heroes[h.index].name + '换上【' + item.label + '】' + item.name + (refund ? '（旧装折银 +' + refund + '两）' : '') + '！';
          } else {
            let boosted = 0;
            for (const ally of s.team) {
              if (!ally.gear?.mods) continue;
              boosted++;
              for (const k of Object.keys(ally.gear.mods)) {
                ally.gear.mods[k] = k === 'reach'
                  ? Math.round(ally.gear.mods[k] * 1.28 * 2) / 2
                  : Math.max(ally.gear.mods[k] + 1, Math.round(ally.gear.mods[k] * 1.28));
              }
            }
            if (boosted) {
              this.recalcTeam(true);
              summary = '星辉灌注：全队 ' + boosted + ' 件装备词条永久强化 +28%！';
            } else {
              this.addAdventureMod({ power: 12, crit: 6 });
              summary = '星辉入体：全队永久威力 +12%、会心 +6%！';
            }
          }
          break;
        case 'mohist_vault':
          if (choiceIdx === 0) {
            const pool = CM.relicCatalog.filter(r => r.tags?.includes('siege') && !this.relicCount(r.id));
            if (pool.length) {
              const r = pool[Math.floor(Math.random() * pool.length)];
              s.relics[r.id] = 1;
              if (r.unique && s.shop.includes(r.id)) this.restockRelic(s.shop.indexOf(r.id));
              this.recalcTeam(true);
              summary = '启封墨家秘窟：获赠机关秘宝【' + r.name + '】！';
            } else {
              s.gold += 280;
              summary = '机关秘宝皆已入囊，另获墨家军资 280 两！';
            }
          } else {
            s.gadgets.array = Math.min(5, (s.gadgets.array || 0) + 1);
            s.gadgets.bomb = Math.min(5, (s.gadgets.bomb || 0) + 2);
            const unmaxed = CM.fortDefs.filter(f => (s.forts[f.id] || 0) < 3);
            let fortMsg = '';
            if (unmaxed.length) {
              const f = unmaxed[Math.floor(Math.random() * unmaxed.length)];
              s.forts[f.id] = (s.forts[f.id] || 0) + 1;
              fortMsg = '，【' + f.name + '】升至 Lv.' + s.forts[f.id];
            }
            this.recalcTeam(true);
            summary = '搬空军械：得【墨家奇门阵】×1、【霹雳火雷】×2' + fortMsg + '！';
          }
          break;
        case 'venom_valley':
          if (choiceIdx === 0) {
            const pool = CM.relicCatalog.filter(r => (r.tags?.includes('plaguefire') || r.tags?.includes('thunder')) && !this.relicCount(r.id));
            const fallback = CM.relicCatalog.filter(r => !r.unique);
            const r = (pool.length ? pool : fallback)[Math.floor(Math.random() * (pool.length ? pool.length : fallback.length))];
            s.relics[r.id] = (s.relics[r.id] || 0) + 1;
            if (r.unique && s.shop.includes(r.id)) this.restockRelic(s.shop.indexOf(r.id));
            this.recalcTeam(true);
            summary = '获赠冰火奇珍：【' + r.name + '】！';
          } else if (choiceIdx === 1) {
            const loss = Math.max(0, Math.min(45, s.oil - 60));
            s.oil -= loss;
            this.addAdventureMod({ power: 14, area: 14, pierce: 16 });
            summary = '领悟元素共鸣（灯油 −' + loss + '）：全队威力 +14%、范围 +14%、穿透 +16%！';
          } else {
            s.gadgets.frost = Math.min(5, (s.gadgets.frost || 0) + 2);
            s.gadgets.bomb = Math.min(5, (s.gadgets.bomb || 0) + 1);
            summary = '收下奇门锦囊：【冰魄寒玉】×2 + 【霹雳火雷】×1！';
          }
          break;
        case 'baixiao_scroll':
          if (choiceIdx === 0) {
            const topSyn = this.synergySummary().sort((a, b) => b.count - a.count)[0];
            const pool = CM.relicCatalog.filter(r => r.tags?.includes(topSyn?.id) && !this.relicCount(r.id));
            const fallback = CM.relicCatalog.filter(r => !this.relicCount(r.id));
            const list = pool.length ? pool : fallback;
            if (list.length) {
              const r = list[Math.floor(Math.random() * list.length)];
              s.relics[r.id] = 1;
              if (r.unique && s.shop.includes(r.id)) this.restockRelic(s.shop.indexOf(r.id));
              this.recalcTeam(true);
              summary = '百晓生指路【' + (topSyn?.name || '奇门') + '】：定向赐予【' + r.name + '】！';
            } else {
              s.gold += 300;
              summary = '天下奇珍尽入囊中，百晓生赠银 300 两！';
            }
          } else {
            const keys = CM.gadgetCatalog.map(g => g.id);
            const names = [];
            for (let i = 0; i < 3; i++) {
              const gid = keys[Math.floor(Math.random() * keys.length)];
              s.gadgets[gid] = Math.min(5, (s.gadgets[gid] || 0) + 1);
              names.push(CM.gadgetCatalog.find(g => g.id === gid).name);
            }
            s.gold += 150;
            summary = '锦囊补给：获银 150 两与 ' + names.join('、') + '！';
          }
          break;
      }
      s.adventureLog = [{ title: ev.title, summary, color: ev.color }, ...(s.adventureLog || [])].slice(0, 6);
      this.emit('synergy', pos(h), '奇遇 · ' + ev.title, ev.color);
      this.emit('message', summary);
      return { ok: true, title: ev.title, summary };
    }
    // 应急战术消费：添油、扩建城灯、紧急买活、燃金聚气
    buyOil() {
      const s = this.s, cost = CM.oilBuyCost(s.oilBuys || 0);
      if (!s.oil || s.oil >= this.maxOil || s.gold < cost) return false;
      s.gold -= cost;
      s.oilBuys = (s.oilBuys || 0) + 1;
      this.addOil(120);
      this.emit('relight', pos(origin), '#ffbe42');
      this.emit('synergy', pos(origin), '紧急添油 +120', '#ffd463');
      return true;
    }
    upgradeLamp() {
      const s = this.s, lv = s.lampLevel || 0, cost = CM.lampUpgradeCost(lv);
      if (!cost || !s.oil || s.gold < cost) return false;
      s.gold -= cost;
      s.lampLevel = lv + 1;
      this.addOil(120);
      this.emit('relight', pos(origin), '#ffdd6e');
      this.emit('synergy', pos(origin), '城灯扩建 Lv.' + s.lampLevel, '#ffe885');
      return true;
    }
    buyRevive(slot) {
      const s = this.s, h = s.team[slot], cost = CM.reviveBuyCost(s.reviveBuys || 0);
      if (!h || live(h) || !s.oil || s.gold < cost) return false;
      s.gold -= cost;
      s.reviveBuys = (s.reviveBuys || 0) + 1;
      Object.assign(h, stand(slot, s.anchorX), { hp: this.stats[slot].max, invuln: this.time + 2.5, revive: 0 });
      this.emit('relight', pos(h), '#8cf7b7');
      this.emit('synergy', pos(h), CM.heroes[h.index].name + ' · 疾速归阵', '#9ef5b8');
      return true;
    }
    buyQi(slot = this.s.active) {
      const s = this.s, h = s.team[slot], cost = CM.qiBuyCost(s.qiBuys || 0);
      if (!h || !live(h) || h.qi >= 100 || this.time < (s.qiBuyAt || 0) || s.gold < cost) return false;
      s.gold -= cost;
      s.qiBuys = (s.qiBuys || 0) + 1;
      s.qiBuyAt = this.time + 12;
      h.qi = 100;
      this.emit('relight', pos(h), '#ffeb70');
      this.emit('synergy', pos(h), '燃金聚气 · 真气满盈', '#ffeb70');
      return true;
    }
    // 首领悬赏军令状：押注银两，26 秒内击退当前在场首领赢取 2.5 倍赏金 + 玄铁 + 全队满真气
    activeBossForBounty() {
      return this.s.enemies.find(e => e.boss && live(e));
    }
    canPlaceBounty() {
      const s = this.s, boss = this.activeBossForBounty();
      const stake = CM.bountyStake(s.bountiesWon || 0);
      return !!(boss && !s.bounty && s.gold >= stake && !this.ended);
    }
    placeBounty() {
      if (!this.canPlaceBounty()) return false;
      const s = this.s, boss = this.activeBossForBounty();
      const stake = CM.bountyStake(s.bountiesWon || 0);
      s.gold -= stake;
      s.bounty = {
        bossId: boss.id, bossName: foes[boss.kind].name, stake,
        start: this.time, deadline: this.time + 26,
      };
      this.emit('synergy', pos(boss), '军令状 · 26秒斩首', '#ffe266');
      this.emit('message', '已立军令状（押 ' + stake + ' 两）：26 秒内击退' + foes[boss.kind].name + '赢取 ' + Math.round(stake * 2.5) + ' 两与玄铁！');
      return true;
    }
    // 合招升重与双阵齐鸣解锁
    upgradeLink(index) {
      const s = this.s, rank = s.linkRanks[index] || 1, cost = CM.linkUpgradeCost(rank);
      if (!duos[index] || !hasPair(s.team, duos[index]) || !cost || rank >= CM.MAX_LINK_RANK || s.gold < cost) return false;
      s.gold -= cost;
      s.linkRanks[index] = rank + 1;
      this.emit('synergy', pos(this.h), duos[index].name + ' · ' + (rank + 1) + '重', duos[index].color);
      return true;
    }
    unlockDualLink() {
      const s = this.s;
      const pairCount = duos.filter(d => hasPair(s.team, d)).length;
      if (s.dualLink || pairCount < 2 || s.gold < CM.DUAL_LINK_COST) return false;
      s.gold -= CM.DUAL_LINK_COST;
      s.dualLink = true;
      this.emit('synergy', pos(this.h), '双阵齐鸣 · 合招同启!', '#ffe066');
      this.emit('message', '已解锁【双阵齐鸣】：队内两组合招同时生效、独立调息！');
      return true;
    }
    autoSpendSkillPoint(h) {
      if (h.plan === CM.manual || h.skillPoints <= 0) return;
      // 有大点大，其次按门派核心连招技能升阶
      const orderByPlan = [
        [3, 0, 1, 2], // 横扫千军：主大招与核心输出
        [3, 0, 2, 1], // 斩将夺旗：主大招与爆发/引爆
        [3, 1, 2, 0], // 固若金汤：主大招与控场/护阵
      ][h.plan] || [3, 0, 1, 2];
      while (h.skillPoints > 0) {
        const target = orderByPlan.find(i => (h.skillRanks[i] || 1) < CM.MAX_SKILL_RANK);
        if (target === undefined) break;
        h.skillPoints--;
        h.skillRanks[target] = (h.skillRanks[target] || 1) + 1;
      }
    }
    recruit(index) {
      const s = this.s;
      if (!CM.heroes[index] || !s.oil || !this.fee || s.gold < this.fee || s.team.some(h => h.index === index)) return false;
      s.gold -= this.fee;
      const h = member(index, s.team.length, s.anchorX);
      h.learned = CM.recommend(CM.heroes[index], this.points, h.plan);
      h.skillPoints = Math.floor(s.level / 2);
      this.autoSpendSkillPoint(h);
      const p = this.attributes(h);
      h.hp = p.max;
      h.invuln = this.time + 2;
      s.team.push(h);
      this.stats.push(p);
      this.recalcTeam(true);
      if (s.link < 0) {
        const slot = duos.findIndex(d => hasPair(s.team, d));
        if (slot >= 0) this.selectLink(slot);
      }
      return true;
    }
    get time() { return this.s.tick * STEP; }
    get cleared() { return this.s.oil > 0 && this.s.tick >= ROUND_TICKS; }
    get ended() { return this.cleared || this.s.oil <= 0; }
    get remaining() { return Math.max(0, ROUND_TICKS - this.s.tick) * STEP; }
    get points() { return Math.min(CM.limit, this.s.level) + (this.s.extraInsight || 0); }
    get chief() { return 5 + this.s.chiefIndex % 6; }
    get duo() { return duos[this.s.link]; }
    get bookOffer() { return this.s.openingCache || this.s.cargo[0]; }
    get bookOfferCount() { return this.s.cargo.length + (this.s.openingCache ? 1 : 0); }
    bySchool(id) { return this.s.team.find(h => CM.heroes[h.index].id === id); }
    duoIndex(id) { return duos.findIndex(d => d.id === id); }
    // 双阵齐鸣解锁后，队内凑齐的所有合招同时生效且独立计时！
    hasLink(id) {
      const s = this.s, idx = this.duoIndex(id);
      if (idx < 0) return false;
      const d = duos[idx];
      if (!d.pair.every(k => live(this.bySchool(k)))) return false;
      return s.dualLink ? true : s.link === idx;
    }
    get together() { return this.duo && this.duo.pair.every(id => live(this.bySchool(id))); }
    selectLink(index) {
      const s = this.s;
      if (!duos[index] || !hasPair(s.team, duos[index]) || s.link === index) return false;
      s.link = index;
      if (!s.dualLink) {
        s.fire = null;
        for (const h of s.team) h.bell = 0;
      }
      return true;
    }
    // 渡船秘籍：首次免费换选，之后支持花费递增银两继续重摇！
    reroll() {
      const s = this.s, cargo = this.bookOffer;
      if (!cargo) return false;
      if (!cargo.rerolled) {
        cargo.options = cargo.options.map(id => id ^ 1);
        cargo.rerolled = true;
        return true;
      }
      if (!cargo.no) return false;
      const paid = cargo.paidRerolls || 0;
      const cost = CM.cargoRerollCost(paid);
      if (s.gold < cost) return false;
      s.gold -= cost;
      cargo.paidRerolls = paid + 1;
      cargo.options = bookChoices(s.books);
      return true;
    }
    // 渡船「双卷齐收」：花银两解锁本船多选 1 卷秘籍！
    buyExtraBook() {
      const s = this.s, cargo = this.bookOffer;
      if (!cargo?.no || cargo.boughtExtra || (cargo.picked?.length || 0) >= 2 || s.gold < CM.CARGO_EXTRA_COST) return false;
      s.gold -= CM.CARGO_EXTRA_COST;
      cargo.boughtExtra = true;
      cargo.picksLeft = (cargo.picksLeft || 1) + 1;
      return true;
    }
    study(id) {
      const s = this.s, cargo = this.bookOffer;
      if (!s.oil || !cargo?.options.includes(id)) return false;
      if (cargo.picked?.includes(id)) return false;
      s.books[id]++;
      cargo.picked = [...(cargo.picked || []), id];
      const left = (cargo.picksLeft ?? 1) - 1;
      cargo.picksLeft = left;
      if (left <= 0) {
        if (cargo.no) s.cargo.shift();
        else s.openingCache = null;
      }
      this.recalcTeam(true);
      return true;
    }
    as(h, action) {
      const previous = this.actor;
      this.actor = h;
      try { action(); } finally { this.actor = previous; }
    }
    grantShield(ratioOverride = null, targetAlly = null) {
      const s = this.s, rank = s.books[4];
      if (!ratioOverride && !rank) return;
      let ally = targetAlly;
      if (!ally) {
        let slot = -1, lowest = Infinity;
        s.team.forEach((h, i) => {
          const ratio = h.hp / this.stats[i].max;
          if (live(h) && ratio < lowest) { lowest = ratio; slot = i; }
        });
        if (slot < 0) return;
        ally = s.team[slot];
      }
      this.protect(ally, ratioOverride ?? ward(rank));
      this.emit('ring', pos(ally), '#78e4f6', 11);
    }
    bookProc(set, point) {
      this.s.bookUses[set]++;
      this.emit('bookProc', set, pos(point));
    }
    chaseSwords() {
      const h = this.h, s = this.s, set = bookSetRank(s.books, 0);
      const pool = s.enemies.filter(live).sort(closest);
      if (!pool.length) return;
      const main = [pool[0], pool[1] || pool[0]], struck = new Set(main), centers = [];
      const power = pursuit(s.books[1]);
      for (const target of main) if (live(target)) {
        const point = pos(target);
        this.emit('swords', pos(h), point, '#fff2a4', 1);
        this.damage(target, power);
        if (set) centers.push(point);
      }
      let split = 0;
      for (const point of centers) {
        const neighbors = pool.filter(e => live(e) && !struck.has(e) && dist(e, point) <= 22 + this.radiusBonus)
          .sort((a, b) => dist(a, point) - dist(b, point)).slice(0, set * 2);
        for (const e of neighbors) {
          if (!live(e)) continue;
          struck.add(e);
          split++;
          this.emit('swords', point, pos(e), bookSets[0].color, 1);
          this.damage(e, power * (set === 2 ? .78 : .52), false, point);
        }
      }
      if (split) this.bookProc(0, h);
    }
    thunderChain(center, set) {
      const targets = this.s.enemies.filter(e => live(e) && dist(e, center) <= 31 + this.radiusBonus)
        .sort((a, b) => dist(a, center) - dist(b, center)).slice(0, set === 2 ? 5 : 3);
      if (!targets.length) return;
      this.bookProc(1, center);
      let from = center;
      for (const e of targets) {
        if (!live(e)) continue;
        const point = pos(e);
        this.emit('bookArc', from, point, bookSets[1].color);
        this.damage(e, lightning(this.s.books[3]) * (set === 2 ? .92 : .67), true, from);
        if (set === 2 && live(e)) e.broken = Math.max(e.broken, this.time + 2.5);
        from = point;
      }
    }
    sweepReward(point) {
      const s = this.s, t = this.time, rank = s.books[5], set = bookSetRank(s.books, 2);
      const allies = s.team.filter(live);
      const supply = allies.reduce((best, h) => Math.max(best, this.stats[s.team.indexOf(h)].ward), 0);
      const before = s.oil;
      this.addOil(balance.chainOil + Math.min(22, Math.floor(supply / 3)) + (rank ? oil(rank) : 0));
      s.gold += balance.chainGold;
      this.emit('reward', pos(point), s.combo, balance.chainGold, s.oil - before);
      this.emit('sfx', 'combo');
      if (rank) {
        for (const h of allies) this.heal(this.stats[s.team.indexOf(h)].max * recovery(rank), h);
        this.emit('ring', pos(this.h), '#95f3a7', 24);
      }
      if (set && allies.length) {
        for (const h of allies) this.as(h, () => {
          this.gain(set === 2 ? 18 : 12);
          this.grantShield(set === 2 ? .19 : .12, h);
          if (set === 2) h.cooldowns = h.cooldowns.map(due => Math.max(t, due - 1.2));
        });
        this.bookProc(2, this.h);
      }
      if (this.relicCount('siege_scroll') && s.forts.ballista) s.fortVolley = true;
      const emei = this.bySchool('emei');
      if (live(emei) && this.stats[s.team.indexOf(emei)].shelter) this.as(emei, () => {
        this.gain(12);
        for (const h of allies) this.heal(this.stats[s.team.indexOf(h)].max * .04, h);
      });
      // 修罗血印：每 10 连斩永久叠加全队威力并回血。
      if (this.relicCount('blood_seal')) {
        const cap = 10 * this.relicCount('blood_seal');
        if ((s.bloodStacks || 0) < cap) {
          s.bloodStacks = (s.bloodStacks || 0) + 1;
          this.stats = s.team.map(h => this.attributes(h));
        }
        for (const h of allies) this.heal(this.stats[s.team.indexOf(h)].max * .04, h);
      }
    }
    beginLink(id, point) {
      const s = this.s, idx = this.duoIndex(id);
      if (idx < 0 || !this.hasLink(id)) return false;
      const readyAt = s.dualLink ? (s.linkAts[idx] || 0) : s.linkAt;
      if (this.time < readyAt) return false;
      const rank = s.linkRanks?.[idx] || 1;
      const jadeCdr = Math.pow(.78, Math.min(3, this.relicCount('combo_jade')));
      const cd = duos[idx].cooldown * Math.max(.45, 1 - (rank - 1) * .08) * jadeCdr;
      if (s.dualLink) s.linkAts[idx] = this.time + cd;
      if (idx === s.link) s.linkAt = this.time + cd;
      s.triggers[idx]++;
      this.grantShield();
      this.emit('duo', idx, pos(point), s.triggers[idx], duos[idx].pair.map(key => pos(this.bySchool(key))));
      return true;
    }
    get radiusBonus() { return spread(this.s.books[0]); }
    linkPowerOf(idx) {
      const rank = this.s.linkRanks?.[idx] || 1;
      const jadeMul = 1 + .25 * this.relicCount('combo_jade');
      return (duos[idx]?.power ?? 1) * (1 + linkGain(this.s.books[2])) * (1 + (rank - 1) * .22) * jadeMul;
    }
    get linkPower() { return this.linkPowerOf(Math.max(0, this.s.link)); }
    ignite(e) {
      const s = this.s;
      if (s.fire || !this.beginLink('fire', e)) return;
      s.fire = {
        origin: pos(e), target: e.id, at: s.tick + 1, seen: [], jumps: s.books[2] ? 2 : 3,
        focused: s.books[2] > 0, kills: live(e) ? 0 : 1,
      };
    }
    spreadFire() {
      const s = this.s, fire = s.fire;
      if (!fire || s.tick < fire.at) return;
      const from = fire.origin, first = !fire.seen.length;
      const poisoned = e => e.poison && e.poisonEnd > this.time ? e.poison : 0;
      const next = s.enemies.filter(e => live(e) && !fire.seen.includes(e.id) && dist(e, from) <= 34 + this.radiusBonus)
        .sort((a, b) => poisoned(b) - poisoned(a) || dist(a, from) - dist(b, from));
      const target = first ? next.find(e => e.id === fire.target) : next[0];
      if (!first && !target) {
        this.emit('flare', from, from, 12, fire.seen.length, true);
        this.finishFire();
        return;
      }
      const center = target ? pos(target) : from;
      const kills = s.kills;
      const canJump = fire.jumps > 0 && next.some(e => e !== target && dist(e, center) <= 34 + this.radiusBonus);
      const radius = canJump ? 6 : 15 + this.radiusBonus * .65;
      const ming = this.bySchool('spear');
      this.emit('flare', first ? pos(ming) : from, center, radius, fire.seen.length, !canJump);
      if (first && !target) fire.seen.push(fire.target);
      this.as(ming, () => {
        const lp = this.linkPowerOf(0);
        if (target) {
          fire.seen.push(target.id);
          const bonus = fire.focused ? 1.2 : 0;
          fire.focused = false;
          this.damage(target, (1.7 + poisoned(target) * .32 + bonus + (canJump ? 0 : .6)) * lp, false, first ? ming : from, 0);
          if (live(target) && target.poison) target.poison--;
        }
        if (!canJump) for (const e of s.enemies) {
          if (!live(e) || fire.seen.includes(e.id) || dist(e, center) > radius) continue;
          this.damage(e, 1.1 * lp, false, center, 0);
        }
      });
      fire.kills += s.kills - kills;
      fire.origin = center;
      if (canJump) {
        fire.jumps--;
        fire.at = s.tick + 3;
      } else this.finishFire();
    }
    finishFire() {
      const fire = this.s.fire;
      if (fire.kills >= 2) this.emit('cleave', fire.origin, '#ff9134', fire.kills, '毒火');
      this.s.fire = null;
    }
    shareHeal(amount) {
      if (!this.hasLink('bell')) return;
      const monk = this.bySchool('shaolin');
      const max = this.stats[this.s.team.indexOf(monk)].max;
      const overflow = Math.max(0, monk.hp + amount - max), before = monk.bell;
      this.heal(amount, monk);
      monk.bell = Math.min(max * .32, monk.bell + overflow);
      if (overflow) monk.bellUntil = this.time + 8;
      this.emit('line', pos(this.h), pos(monk), '#ffce48', 5);
      if (monk.bell > before) this.emit('text', pos(monk), '金钟 +' + Math.ceil(monk.bell - before), '#fff490');
      else if (amount > overflow) this.emit('text', pos(monk), '+' + Math.ceil(amount - overflow), '#a0ffca');
    }
    toll(monk, charge) {
      if (!charge || !this.beginLink('bell', monk)) return;
      const radius = 32 + this.radiusBonus, kills = this.s.kills;
      monk.bell = 0;
      this.emit('toll', pos(monk), radius);
      this.as(monk, () => {
        const power = (1.5 + charge / this.p.atk) * this.linkPowerOf(1);
        for (const e of this.s.enemies) if (live(e) && dist(monk, e) <= radius) {
          if (this.s.books[2]) {
            e.broken = Math.max(e.broken, this.time + 3);
            if (foes[e.kind].armor) this.emit('text', pos(e), '碎甲', '#ffec8a');
          }
          if (!e.cast && e.prop !== 'flag') push(e, e.boss ? 2 : 9);
          this.damage(e, power, true, monk, 1);
        }
      });
      this.finishSweep(monk, '#ffce48', kills, '反震');
    }
    shatter(center) {
      if (!this.beginLink('frost', center)) return;
      const lead = this.bySchool('beggar'), kills = this.s.kills;
      const length = dist(center, lead);
      const dx = length ? (center.x - lead.x) / length : 1, dy = length ? (center.y - lead.y) / length : 0;
      const reach = Math.max(108, length + 18);
      const end = { x: lead.x + dx * reach, y: lead.y + dy * reach };
      const radius = 26 + this.radiusBonus;
      this.emit('frost', pos(lead), pos(center), end, radius);
      this.as(lead, () => {
        const lp = this.linkPowerOf(2);
        for (const e of this.s.enemies) {
          if (!live(e)) continue;
          const direct = lineDist(lead, end, e) <= 10;
          if (!direct && dist(e, center) > radius) continue;
          if (!e.boss) e.root = Math.max(e.root, this.time + 1.15);
          this.damage(e, (direct ? 2.4 : 1.55) * lp, false, direct ? lead : center, 2);
        }
        if (this.s.books[2]) {
          const target = this.s.enemies.filter(live).sort(closest)[0];
          if (target) {
            this.emit('swords', pos(center), pos(target), '#7fe8fe', 1);
            this.damage(target, 1.55 * lp, false, center, 2);
          }
        }
      });
      this.finishSweep(center, '#73e8ff', kills, '霜龙');
    }
    finishSweep(point, color, before, source) {
      const count = this.s.kills - before;
      if (count >= 2) this.emit('cleave', pos(point), color, count, source);
    }
    update(learned, slot = this.s.active, advance = false, plan = this.s.team[slot]?.plan, preferred = this.s.team[slot]?.schoolStyle, keystone = this.s.team[slot]?.keystone) {
      const h = this.s.team[slot];
      if (!h || !CM.plans[plan] || learned.length > this.points || !CM.connected(CM.heroes[h.index], learned)) return false;
      const old = this.stats[slot];
      const hero = CM.heroes[h.index];
      h.plan = plan;
      h.schoolStyle = hero.schoolStyles.some(style => style.id === preferred) ? preferred : '';
      h.keystone = CM.keystoneCatalog.some(k => k.id === keystone) ? keystone : '';
      h.learned = CM.recommend(hero, this.points, plan, learned, h.schoolStyle);
      if (advance && h.learned.length > learned.length) {
        const node = hero.nodes[h.learned[learned.length]];
        if (node.skill) this.emit('text', pos(h), '悟得 · ' + node.name, '#ffed87');
      }
      this.refreshSynergies(true);
      const p = this.stats[slot] = this.attributes(h);
      if (p.schoolStyle?.id !== old.schoolStyle?.id) {
        h.schoolEcho = null;
        if (old.schoolStyle?.id === 'guardian_bell') for (const ally of this.s.team) ally.schoolWardUntil = 0;
        if (p.schoolStyle) this.emit('synergy', pos(h), p.schoolStyle.name + ' · 成式', hero.color);
      }
      if (p.keystone !== old.keystone && p.keystone) {
        const ks = CM.keystoneCatalog.find(k => k.id === p.keystone);
        if (ks) this.emit('synergy', pos(h), '命格 · ' + ks.name, ks.color);
      }
      const shieldCap = this.synTier('fortress') >= 1 ? .55 : .38;
      if (live(h)) h.hp = advance ? Math.min(p.max, h.hp + p.max * .15) : h.hp * p.max / old.max;
      h.bell = Math.min(h.bell, p.max * .32);
      h.shield = p.keystone === 'blood_asura' ? 0 : Math.min(h.shield, p.max * shieldCap);
      return true;
    }
    procSynergy(id) {
      this.s.synergyProcs[id] = (this.s.synergyProcs[id] || 0) + 1;
    }
    synPowerMul() {
      return bookSetRank(this.s.books, 3) >= 2 ? 1.25 : 1;
    }
    // 统一触发落雷 + 链电 + 雷霆极速 4 件九天劫雷计数
    triggerThunder(target, scale = 1.4, source = this.h, chain = 0) {
      if (!live(target) || this._inThunder) return;
      this._inThunder = true;
      try {
        const s = this.s, pt = pos(target), boost = this.synPowerMul();
        this.emit('thunder', pt);
        this.damage(target, scale * boost, true, source);
        this.tryElementFusion(target, 'thunder');
        if (chain > 0) {
          let prev = pt;
          const hops = s.enemies.filter(f => live(f) && f !== target && dist(f, pt) <= 32)
            .sort((a, b) => dist(a, pt) - dist(b, pt)).slice(0, chain);
          for (const foe of hops) {
            this.emit('bookArc', prev, pos(foe), '#c4a0ff');
            this.damage(foe, scale * .68 * boost, true, prev);
            this.tryElementFusion(foe, 'thunder');
            prev = pos(foe);
          }
        }
        if (this.synTier('thunder') >= 1) {
          this.procSynergy('thunder');
          s.thunderCount = (s.thunderCount || 0) + 1;
          if (this.synTier('thunder') >= 2 && s.thunderCount >= 4) {
            s.thunderCount = 0;
            const biggest = s.enemies.filter(live).sort((a, b) => b.hp - a.hp)[0];
            if (biggest) {
              this.emit('thunder', pos(biggest));
              this.emit('synergy', pos(biggest), '九天劫雷 · 全队冷缩', '#d8b4ff');
              this.area(biggest, 24, 2.8 * boost, e => { e.broken = Math.max(e.broken, this.time + 3); }, null, true);
              for (const ally of s.team) if (live(ally)) ally.cooldowns = ally.cooldowns.map(d => Math.max(this.time, d - 1.2));
            }
          }
        }
      } finally { this._inThunder = false; }
    }
    // 【万象元素】命格核心：不同异常在敌人身上相遇即触发三大元素聚变反应！
    tryElementFusion(e, trigger) {
      if (!live(e) || e.prop || this._inFusion) return;
      const t = this.time;
      // 寒焰双生珠：冰火互相附加，随时引爆元素反应！
      if (this.relicCount('frost_fire_orb') && !this._inOrb) {
        this._inOrb = true;
        try {
          if (trigger === 'fire') e.slow = Math.max(e.slow, t + 2);
          else if (trigger === 'ice') burn(e, 2, t, 1);
        } finally { this._inOrb = false; }
      }
      // 混元真诀：触发异常有 25% 概率附加破甲或寒霜
      if (this.s.books[7] > 0 && Math.random() < .25) {
        if (trigger === 'fire' || trigger === 'poison') e.broken = Math.max(e.broken, t + 2.2);
        else e.slow = Math.max(e.slow, t + 2);
      }
      if ((e.fusionCd || 0) > t) return;
      const hasFusion = this.p?.keystone === 'element_fusion' || this.s.team.some((m, i) => live(m) && this.stats[i]?.keystone === 'element_fusion');
      if (!hasFusion) return;
      const hasPoison = e.poison > 0 && e.poisonEnd > t;
      const hasFire = e.burn > 0;
      const hasIce = e.slow > t || e.root > t;
      const hasBreak = e.broken > t;
      const hasMark = (e.swordMark > 0 && e.swordMarkEnd > t) || (e.lotusMark > 0 && e.lotusMarkEnd > t) || (e.expose || 0) > t;
      this._inFusion = true;
      try {
        if ((trigger === 'poison' || trigger === 'fire') && hasPoison && hasFire) {
          e.fusionCd = t + .65;
          const pt = pos(e);
          this.emit('fusion', 'plaguefire', pt, 22);
          this.emit('synergy', pt, '蚀焰剧爆', '#ff7b54');
          const near = this.s.enemies.filter(f => live(f) && dist(f, pt) <= 22).slice(0, 5);
          for (const f of near) {
            if (f !== e) { this.poison(f, 1); burn(f, 2.5, t, 1); }
            this.damage(f, 1.45 * this.synPowerMul(), true, pt);
          }
        } else if ((trigger === 'ice' || trigger === 'thunder' || trigger === 'crit') && hasIce && (trigger === 'thunder' || trigger === 'crit')) {
          e.fusionCd = t + .65;
          const pt = pos(e);
          this.emit('fusion', 'iceThunder', pt, 26);
          this.emit('synergy', pt, '碎冰雷链', '#80f4ff');
          let prev = pt;
          const near = this.s.enemies.filter(f => live(f) && dist(f, pt) <= 32).sort((a, b) => dist(a, pt) - dist(b, pt)).slice(0, 3);
          for (const f of near) {
            this.emit('bookArc', prev, pos(f), '#80f4ff');
            this.damage(f, 1.35 * this.synPowerMul(), true, prev);
            prev = pos(f);
          }
        } else if (hasBreak && hasMark) {
          e.fusionCd = t + .65;
          const pt = pos(e);
          const pctDmg = Math.min(this.p.atk * 5.2, Math.max(this.p.atk * 1.4, Math.round(e.max * .08)));
          this.emit('fusion', 'soulRend', pt, 16);
          this.emit('synergy', pt, '碎魂真斩', '#ffe278');
          this.applyHit(e, pctDmg, this.h, true, 2.4, -1);
          this.gain(6);
        }
      } finally { this._inFusion = false; }
    }
    // 发射追踪星刃 / 金镖 / 莲弹（严格控量防止后期卡顿）
    fireExtraShot(type, from, count, scale, opts = {}) {
      const s = this.s;
      if (s.shots.length >= 76) return;
      const targets = s.enemies.filter(live).sort((a, b) => dist(a, from) - dist(b, from)).slice(0, count);
      for (let i = 0; i < targets.length; i++) {
        if (s.shots.length >= 78) break;
        this.shoot(type, from, targets[i], scale, { bend: (i % 2 ? 1 : -1) * 7, pure: true, ...opts });
      }
    }
    // 奇门火雷 / 奇门星爆合卷（工事或火雷命中引爆毒火印记）
    qimenShock(target, sourcePt, baseScale = 1.1) {
      const set = bookSetRank(this.s.books, 3);
      if (!set || !live(target) || this._inQimen) return;
      const t = this.time;
      const hasStatus = (target.poison > 0 && target.poisonEnd > t) || target.burn > 0 || (target.swordMark > 0 && target.swordMarkEnd > t) || (target.lotusMark > 0 && target.lotusMarkEnd > t);
      if (!hasStatus) return;
      this._inQimen = true;
      try {
        const pt = pos(target);
        this.bookProc(3, pt);
        this.emit('fusion', 'qimen', pt, 20);
        this.area(pt, 20, baseScale * (set === 2 ? 1.45 : 1), null, null, true);
        if (set === 2) {
          let prev = pt;
          const jumps = this.s.enemies.filter(f => live(f) && f !== target && dist(f, pt) <= 30).slice(0, 2);
          for (const f of jumps) {
            this.emit('bookArc', prev, pos(f), '#ff9e68');
            this.damage(f, baseScale * 1.1, true, prev);
            prev = pos(f);
          }
        }
      } finally { this._inQimen = false; }
    }
    // 召唤【星影幻身】或【孤影分身】自动协同射击
    spawnPhantom(at, h = this.h, life = 4, label = '星影幻身') {
      const s = this.s;
      if (s.phantoms.length >= 6) s.phantoms.shift();
      s.phantoms.push({
        by: h.index, x: at.x, y: at.y, end: this.time + life, nextShot: this.time + .35, label,
      });
      this.emit('ring', pos(at), CM.heroes[h.index].color, 15);
    }
    gain(n) {
      const h = this.h;
      h.qi = Math.min(100, h.qi + n * (1 + this.p.spirit / 100));
    }
    heal(n, recipient = this.h) {
      if (!live(recipient) || n <= 0) return;
      const idx = this.s.team.indexOf(recipient), rp = this.stats[idx];
      if (!rp) return;
      const mul = (this.p?.gearEffect === 'vitality' || rp.gearEffect === 'vitality') ? 1.3 : 1;
      const total = n * mul;
      const amount = Math.min(Math.max(0, rp.max - recipient.hp), total);
      const overflow = Math.max(0, total - amount);
      recipient.hp += amount;
      this.h.healing += amount;
      // 溢出治疗转化为追踪业火莲弹（峨眉红莲业火 / 装备生生）或护盾（玄武重甲）
      if (overflow > 3 && !this._inOverflow) {
        this._inOverflow = true;
        try {
          if (this.relicCount('xuanwu_plate')) this.protect(recipient, Math.min(.14, overflow * 1.5 / rp.max));
          const emeiKarma = this.p?.schoolStyle?.id === 'karma_flurry';
          if (emeiKarma || this.p?.gearEffect === 'vitality') {
            const foe = this.s.enemies.find(live);
            if (foe && this.s.shots.length < 76) {
              this.shoot('orb', recipient, foe, Math.min(2.6, .6 + overflow / Math.max(12, this.p.atk)), { pure: true, addLotus: emeiKarma, color: '#ff90b8' });
              if (emeiKarma && this.p.schoolRelic && Math.random() < .5) {
                this.emit('form', 'lotus', { to: pos(foe), radius: 13 });
                this.damage(foe, .95, true, recipient);
              }
            }
          }
        } finally { this._inOverflow = false; }
      }
    }
    addOil(n) {
      const mul = 1 + .3 * this.relicCount('lotus_lamp');
      this.s.oil = Math.min(this.maxOil, this.s.oil + Math.round(n * mul));
    }
    spawn(kind, y = entryY()) {
      const def = foes[kind], t = this.time, boss = kind >= 5;
      const partyScale = Math.max(1, this.s.team.length / 2);
      // 随时间与新装备/技能体系同步递增敌军韧性，后期保持攻防紧张感
      const growth = boss ? (1.85 + t / 68) * this.difficulty.bossHealth * partyScale : 1 + t / 78;
      const lateRamp = 1 + (t / 290) ** 2.15;
      const hp = Math.max(1, Math.round(def.hp * growth * lateRamp * this.difficulty.health));
      const e = {
        id: ++this.s.serial, kind, boss, elite: kind === 2 || kind === 4,
        x: field.right, y,
        hp, max: hp, atk: Math.round(def.attack * (1 + t / 195)), left: true, walk: 0,
        ready: t + .5, cast: 0, castAt: t + .8, root: 0, stun: 0, slow: 0, broken: 0, hurt: 0,
        poison: 0, poisonBy: -1, poisonAt: 0, poisonEnd: 0,
        burn: 0, burnStacks: 0, burnAt: 0,
        swordMark: 0, swordMarkEnd: 0, lotusMark: 0, lotusMarkEnd: 0, bloomCd: 0, expose: 0,
        swing: -1, intent: null,
      };
      this.s.enemies.push(e);
      if (boss) {
        e.turn = 0;
        this.emit('message', def.name + '入关 · 踏风打断，金光亮起时招架');
        this.emit('sfx', 'boss');
      }
      return e;
    }
    advance(kind) {
      const s = this.s;
      const lead = this.spawn(kind);
      s.escort = !s.escort;
      if (!s.escort) return;
      const count = Math.min(6, 3 + Math.floor(this.time / 55), 85 - s.enemies.length);
      const depth = Math.ceil(count / 2) * 8;
      const center = clamp(lead.y, field.top + depth, field.bottom - depth);
      lead.y = center;
      for (let i = 0; i < count; i++) {
        const flank = (i % 2 ? -1 : 1) * (1 + Math.floor(i / 2)) * 8;
        const e = this.spawn(0, center + flank);
        e.light = true;
        e.hp = e.max = Math.max(1, Math.round(e.max * .38));
        e.atk = Math.ceil(e.atk * .52);
      }
    }
    stream() {
      const s = this.s, t = this.time;
      if (s.tick === Math.round((s.bossAt - 8) / STEP) && s.bossAt < ROUND_TICKS * STEP) this.emit('warning');
      if (t >= s.bossAt) {
        s.troopsResumeAt = t + balance.troopPause;
        s.spawnAt = Math.max(s.spawnAt, s.troopsResumeAt);
        this.spawn(this.chief, s.bossY);
        s.chiefIndex++;
        s.bossAt += balance.bossPeriod;
        s.bossY = entryY();
      }
      if (t >= s.spawnAt) {
        const unlocks = [[13, 1], [28, 2], [39, 3], [68, 4]];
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
    }
    parrying(h = this.h) { return live(h) && h.parryEnd >= this.s.tick; }
    canParry() {
      const h = this.h;
      return !this.ended && live(h) && this.s.tick >= h.parryReady && this.time >= h.invuln &&
        this.s.enemies.some(e => e.boss && live(e));
    }
    get parryWindowTicks() { return PARRY.window + (this.relicCount('ice_mirror') ? 8 : 0); }
    incomingStrike(h = this.h) {
      if (!live(h)) return null;
      const tick = this.s.tick, win = this.parryWindowTicks;
      const imminent = e => e.boss && live(e) && e.intent && e.cast <= (tick + win) * STEP &&
        e.intent.areas.some(area => contains(area, h));
      return this.s.enemies.find(imminent) || this.s.enemies.find(e => e.boss && live(e) && e.wind > tick &&
        e.wind <= tick + win && e.windTarget === h.index && dist(e, h) <= foes[e.kind].reach + 2);
    }
    parry() {
      if (!this.canParry()) return false;
      const h = this.h, tick = this.s.tick, win = this.parryWindowTicks, attacker = this.incomingStrike();
      if (attacker) h.left = attacker.x < h.x;
      this.pose('guard', win * STEP / (1 - CONTACT));
      Object.assign(h, { parryEnd: tick + win, parryReady: tick + PARRY.cooldown, parryHit: false });
      return true;
    }
    parryGain(base) {
      const h = this.h, before = h.qi;
      this.gain(base);
      h.parryQi += h.qi - before;
      return Math.floor(h.qi) - Math.floor(before);
    }
    // 门派专属被动辅助函数
    addSwordMark(e, n = 1) {
      if (!live(e)) return;
      const cap = CM.hasWeapon(this.p, 'frostblade') ? 4 : 3;
      if ((e.swordMarkEnd || 0) <= this.time) e.swordMark = 0;
      e.swordMark = Math.min(cap, (e.swordMark || 0) + n);
      e.swordMarkEnd = this.time + 6;
    }
    addZen(h, amount) {
      if (CM.heroes[h.index].id !== 'shaolin') return;
      const mult = CM.hasWeapon(this.stats[this.s.team.indexOf(h)] || {}, 'vajra') ? 2 : 1;
      const before = h.passive || 0;
      h.passive = Math.min(100, before + amount * mult);
      if (before < 100 && h.passive >= 100) {
        this.emit('synergy', pos(h), '金刚怒目', '#ffcb75');
        this.emit('ring', pos(h), '#ffd452', 18);
      }
    }
    addDrunk(h, n = 1) {
      if (CM.heroes[h.index].id !== 'beggar') return;
      const cap = CM.hasWeapon(this.stats[this.s.team.indexOf(h)] || {}, 'jade_rod') ? 7 : 5;
      h.passive = Math.min(cap, (h.passive || 0) + n);
      h.drunkUntil = this.time + 6.5;
    }
    addLotusMark(e, n = 1, allowBloom = true) {
      if (!live(e)) return;
      if ((e.lotusMarkEnd || 0) <= this.time) e.lotusMark = 0;
      e.lotusMark = (e.lotusMark || 0) + n;
      e.lotusMarkEnd = this.time + 6;
      if (allowBloom && e.lotusMark >= 3) this.triggerFlowerBloom(e);
    }
    triggerFlowerBloom(e) {
      const emei = this.bySchool('emei');
      if (!emei || !live(emei) || !live(e) || !e.lotusMark || (e.bloomCd || 0) > this.time) return;
      const stacks = e.lotusMark;
      e.lotusMark = 0;
      e.bloomCd = this.time + .28;
      this.as(emei, () => {
        const p = this.p, r = Math.min(34, (15 * p.areaScale) * (CM.hasWeapon(p, 'yitian') ? 1.28 : 1));
        const scale = (.58 + stacks * .28) * (CM.hasWeapon(p, 'yitian') ? 1.45 : 1);
        this.emit('form', 'lotus', { to: pos(e), radius: r });
        this.emit('synergy', pos(e), '花绽', '#ff9ac8');
        for (const f of this.s.enemies) {
          if (live(f) && dist(f, e) <= r) this.damage(f, scale, true, e, -1, CM.hasWeapon(p, 'yitian'));
        }
        const hurt = this.weakest() || emei;
        const healAmt = this.stats[this.s.team.indexOf(hurt)].max * (.04 + stacks * .016) * (CM.hasWeapon(p, 'sunwheel') ? 1.3 : 1);
        this.heal(healAmt, hurt);
        if (hurt !== this.bySchool('shaolin')) this.shareHeal(healAmt);
        if (CM.hasWeapon(p, 'sunwheel')) this.addOil(4);
      });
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
        // 舍利佛珠：城灯受损时自动佛光震退近敌并回油 25 点（12 秒冷却）
        if (this.s.oil > 0 && this.relicCount('relic_beads') && t >= (this.s.beadsCd || 0)) {
          this.s.beadsCd = t + 12;
          this.addOil(25);
          this.emit('toll', pos(origin), 44);
          this.emit('synergy', pos(origin), '舍利佛珠 · 护灯震敌', '#ffe896');
          for (const foe of this.s.enemies) if (live(foe) && foe.x <= 46 && !foe.boss && !foe.prop) {
            push(foe, 26);
            foe.stun = Math.max(foe.stun, t + 1.2);
          }
        }
        return;
      }
      this.as(target, () => this.hitHero(e, amount, special));
    }
    markChief(e) {
      if (!e.boss || !this.relicCount('hunt_order')) return;
      if (!(e.huntSealUntil > this.time)) this.emit('synergy', pos(e), '断锋军符 · 破绽', '#f6c379');
      e.huntSealUntil = this.time + 4;
    }
    hitHero(e, amount, special, groundFire = false) {
      const h = this.h, p = this.p, t = this.time;
      if (t < h.invuln) return;
      let reduction = 1;
      if (this.hero.id === 'shaolin') {
        if ((h.passive || 0) >= 100) reduction *= .8;
        if (h.taunt > t && (h.skillRanks[1] || 1) >= 3) reduction *= .8;
      }
      if (this.hero.id === 'beggar' && h.fast > t && (h.skillRanks[3] || 1) >= 3) reduction *= .65;
      const qkRank = this.martialRank('qiankun');
      if (qkRank) reduction *= Math.max(.7, 1 - qkRank * .06);
      if (this.synTier('fortress') >= 2 && (h.shield > 0 || h.bell > 0)) reduction *= .82;
      const incoming = Math.max(1, Math.round((amount - p.def) * balance.incoming * this.difficulty.damage * reduction));
      if (e.boss && !groundFire && this.parrying(h)) {
        h.parryBlock += incoming;
        if (!h.parryHit) {
          h.parryHit = true;
          h.parries++;
          h.focusEnd = this.s.tick + PARRY.duration;
          const gained = this.parryGain(PARRY.gain);
          this.addZen(h, 25);
          if (this.canPursue(h)) this.addSwordMark(e);
          if (this.hero.id === 'shaolin' && this.isManual(h)) {
            h.cooldowns[0] = t;
            h.riposteUntil = t + 2.4;
          }
          if (this.synTier('assassin') >= 2) {
            h.dashAt = t;
            this.gain(18);
            this.procSynergy('assassin');
            this.emit('synergy', pos(h), '极影破招 · 瞬踏满气', '#ff7ba9');
          }
          this.emit('parry', pos(h), pos(e), h.index, gained);
          this.markChief(e);
        }
        return;
      }
      const dodgeGap = CM.hasWeapon(p, 'wine_gourd') ? 2 : p.elude ? 3 : 4;
      if (!special && this.hero.id === 'beggar' && ++h.hits % dodgeGap === 0) {
        this.addDrunk(h, p.elude ? 2 : 1);
        this.emit('defense', pos(h), pos(e), h.index, 'dodge');
        this.emit('text', pos(h), '闪避', this.hero.color);
        this.emit('sfx', 'dodge');
        if (p.counter) this.area(h, 24 * p.areaScale, 3, null, 'whirl');
        if (CM.hasWeapon(p, 'wine_gourd')) {
          this.gain(10);
          this.area(h, 22 * p.areaScale, 1.4, f => burn(f, 2, t), 'ignite');
        }
        return;
      }
      if (!groundFire && h.schoolWardUntil > t) {
        const monk = this.bySchool('shaolin');
        if (monk !== h && live(monk) && dist(monk, h) <= 40 &&
            this.stats[this.s.team.indexOf(monk)]?.schoolStyle?.id === 'guardian_bell') {
          h.schoolWardUntil = 0;
          this.emit('defense', pos(h), pos(monk), h.index, 'guard');
          this.emit('synergy', pos(monk), '同心铜铃 · 代挡', '#ffcb75');
          return this.as(monk, () => this.hitHero(e, amount * .65, special));
        }
      }
      const bell = h.bell, absorbed = Math.min(incoming, bell);
      h.bell -= absorbed;
      const shield = Math.min(incoming - absorbed, h.shield);
      h.shield -= shield;
      const loss = Math.min(h.hp, incoming - absorbed - shield);
      h.hp -= loss;
      h.taken += loss;
      h.blocked += absorbed + shield;
      this.s.links[1].absorbed += absorbed;
      h.hit = t;
      this.addZen(h, 12 + (p.rebound ? 8 : 0));
      this.emit('defense', pos(h), pos(e), h.index, loss ? 'hurt' : 'guard');
      this.emit('text', pos(h), loss ? '−' + Math.ceil(loss) : '格挡', loss ? '#ff9a86' : '#ffec85');
      this.emit('sfx', 'hurt');
      // 舍利佛珠：受击或格挡全队回 2 点真气
      if (this.relicCount('relic_beads')) {
        for (const ally of this.s.team) if (live(ally)) this.as(ally, () => this.gain(2));
      }
      // 金钟反震 2 件：护盾吸收伤害时 120% 反震周围敌军
      if (live(h) && (shield > 0 || absorbed > 0) && this.synTier('fortress') >= 1) {
        this.procSynergy('fortress');
        const reflectScale = Math.max(.55, (shield + absorbed) * 1.2 / Math.max(1, p.atk)) * this.synPowerMul();
        this.area(h, 22, reflectScale, null, 'roar', true);
      }
      // 装备【镇岳】受击反震 & 命格【以守代攻】受击 50% 强力反震 + 金钟震弹
      if (live(h) && p.gearEffect === 'mountain') {
        this.area(h, 18, .75 + p.def * 1.8 / Math.max(1, p.atk), null, 'quake', true);
      }
      if (live(h) && p.keystone === 'iron_bastion') {
        this.fireExtraShot('orb', h, 2, .9 + p.def * 1.5 / Math.max(1, p.atk), { color: '#ffd166' });
        if (Math.random() < .5) {
          this.emit('synergy', pos(h), '以守代攻 · 重甲震爆', '#f2b35e');
          this.area(h, 25, 1.3 + p.def * 2.4 / Math.max(1, p.atk), f => { if (!f.boss) f.stun = Math.max(f.stun, t + .7); }, 'quake', true);
        }
      }
      if (live(h) && ((shield && !h.shield) || (absorbed && !h.bell)) &&
          t >= (h.ironEchoAt || 0) && this.relicCount('iron_echo')) {
        h.ironEchoAt = t + 2.4;
        this.emit('synergy', pos(h), '赤铜护心 · 反震', '#edac76');
        this.area(h, Math.min(31, 20 * p.areaScale), 1.1 + p.def * 3 / p.atk, f => {
          if (!f.boss) f.stun = Math.max(f.stun, t + .65);
        }, 'quake', true);
      }
      if (bell && !h.bell) this.toll(h, bell);
      if (p.rebound) this.damage(e, p.def * (CM.hasWeapon(p, 'vajra') ? 5 : 3) / p.atk, true);
      if (this.hero.id === 'shaolin' && h.taunt > t && CM.hasWeapon(p, 'vajra')) {
        this.area(h, 22 * p.areaScale, .9, null, 'roar');
      }
      // 玄冰护心镜：受击有概率冻结周围敌军 1 秒
      if (this.relicCount('ice_mirror') && Math.random() < .25) {
        this.emit('ring', pos(h), '#8ee8ff', 22);
        for (const f of this.s.enemies) if (live(f) && dist(f, h) <= 22 && !f.boss) {
          f.root = Math.max(f.root, t + 1);
          this.tryElementFusion(f, 'ice');
        }
      }
      if (!live(h)) {
        h.strikeAt = 0;
        h.parryEnd = -1;
        h.focusEnd = 0;
        h.pursuit = null;
        h.riposteUntil = 0;
        h.schoolEcho = null;
        h.schoolWardUntil = 0;
        h.revive = (this.s.tick + Math.round(balance.revive / STEP)) * STEP;
        this.emit('message', this.hero.name + '负伤 · ' + balance.revive + ' 秒后归阵');
      }
    }
    // 计算伤害：整合天星命格、8 大流派羁绊、装备奇门特效、武功与遗物协同。
    damage(e, scale, pure = false, source = this.h, link = -1, forceCrit = false, meta = null) {
      if (!live(e)) return;
      const h = this.h, p = this.p, s = this.s, t = this.time;
      let critChance = p.crit + (this.hero.id === 'beggar' ? (h.passive || 0) * 4 : 0);
      if (this.hero.id === 'beggar' && h.fast > t && (h.skillRanks[2] || 1) >= 3) critChance += 20;
      if (this.hero.id === 'tang' && CM.hasWeapon(p, 'soulsting') && e.poison > 0) critChance += 25;
      if ((h.dashCritUntil || 0) > t) critChance += 20 * this.relicCount('wind_boots');
      if ((s.frostBoostUntil || 0) > t) critChance += 35;
      if (p.gearEffect === 'fortune') critChance += Math.min(25, Math.floor(s.gold / 100) * 2.5);
      // 装备【绝影】：对满血(>80%)或残血(<30%)敌军必暴击且大幅增伤
      const hpRatio = e.hp / Math.max(1, e.max);
      const executeEdge = p.gearEffect === 'execute_edge' && (hpRatio >= .8 || hpRatio <= .3);
      const crit = forceCrit || executeEdge || Math.random() < critChance / 100;
      const rear = !pure && e.kind === 7 && e.boss && (source.x - e.x) * (e.left ? -1 : 1) < -2;
      if (rear && e.broken <= t) {
        e.broken = t + 1.6;
        this.emit('text', pos(e), '背袭破甲', '#ffec8a');
      }
      const plate = e.kind === 7 && e.boss ? 38 : 0;
      const armor = pure || e.broken > t ? 0 : Math.max(foes[e.kind].armor + plate - p.pierce, 0);
      const inSpring = s.zones.some(z => z.id === 'spring' && contains(z.area, h) &&
        CM.hasWeapon(this.stats[s.team.findIndex(a => a.index === z.by)] || {}, 'jadeflute'));
      const exposeMul = (e.expose || 0) > t ? (this.bySchool('beggar')?.skillRanks?.[1] >= 5 ? 1.4 : 1.25) : 1;
      const sealMul = e.huntSealUntil > t ? 1 + Math.min(.36, .22 + Math.max(0, p.hunt) / 420) : 1;
      // 命格、流派、装备动态倍率
      let buildMul = 1;
      if (p.keystone === 'blood_asura') {
        const lostPct = Math.max(0, Math.min(95, (1 - h.hp / Math.max(1, p.max)) * 100));
        buildMul *= 1 + lostPct * .012;
      }
      if (p.keystone === 'endless_qi' && meta?.basic) buildMul *= .6;
      if (this.synTier('fortress') >= 2 && (h.shield > 0 || h.bell > 0)) buildMul *= 1.22;
      if (p.gearEffect === 'far_pierce') {
        const dFrac = Math.min(1, dist(source, e) / 72);
        buildMul *= 1 + dFrac * (p.gearMythic ? .55 : .4);
      }
      if (executeEdge) buildMul *= p.gearMythic ? 1.5 : 1.35;
      if ((h.returnQiUntil || 0) > t) buildMul *= 1.35;
      // 行商遗物 & 混元真诀协同
      const abacusCount = this.relicCount('abacus');
      const abacusMul = abacusCount ? 1 + Math.min(.36 * abacusCount, Math.floor(s.gold / 500) * .06 * abacusCount) : 1;
      const fireGourd = this.relicCount('fire_gourd');
      const fireMul = fireGourd && e.burn > 0 ? 1 + .15 * fireGourd : 1;
      const venomBell = this.relicCount('venom_bell');
      const debuffed = e.slow > t || e.root > t || e.broken > t || (e.poison > 0 && e.poisonEnd > t) || e.burn > 0;
      const venomMul = venomBell && debuffed ? 1 + .16 * venomBell : 1;
      const elemBookMul = s.books[7] > 0 && (debuffed || crit) ? 1 + elemGain(s.books[7]) / 100 : 1;
      const critMult = this.synTier('assassin') >= 1 ? 2.0 : balance.critPower;
      if (fireGourd && !pure && Math.random() < .3) {
        burn(e, 2, t, 1);
        this.tryElementFusion(e, 'fire');
      }
      if (p.gearEffect === 'miasma' && !pure && Math.random() < (p.gearMythic ? .55 : .35)) this.poison(e, 1);
      if (meta?.basic && this.martialRank('huagong') && Math.random() < .22) {
        this.poison(e, 1);
        e.broken = Math.max(e.broken, t + 2);
      }
      const value = Math.max(1, Math.round(
        p.atk * scale * balance.outgoing * buildMul * (inSpring ? 1.25 : 1) * exposeMul * sealMul * abacusMul * fireMul * venomMul * elemBookMul *
        (1 - armor / 100) * (crit ? critMult : 1) * (e.elite || e.boss ? 1 + p.hunt / 100 : 1)
      ));
      this.applyHit(e, value, source, crit, scale, link, meta);
    }
    // 伤害和斩杀共用一次扣血、击败奖励、流派联动与首领掉落结算。
    applyHit(e, value, source, crit, scale, link, meta = null) {
      const h = this.h, p = this.p, s = this.s, t = this.time;
      // 极影刺杀 2 件：直接斩杀气血降至 20% 以下的普通兵与精英！
      let synExecuted = false;
      if (!e.boss && !e.prop && this.synTier('assassin') >= 1 && (e.hp - value) > 0 && (e.hp - value) <= e.max * .2) {
        value = e.hp;
        synExecuted = true;
      }
      const effective = Math.min(value, e.hp), contribution = s.links[link];
      h.damage += effective;
      if (contribution) contribution.damage += effective;
      const previousPhase = e.boss && phaseOf(e);
      e.hp = Math.max(0, e.hp - value);
      if (live(e) && e.boss && phaseOf(e) > previousPhase) {
        if (!e.cast) e.castAt = Math.min(e.castAt, t + .8);
        this.emit('text', pos(e), phaseOf(e) === 3 ? '殊死一搏' : '进入二阶段', '#ffab66');
      }
      if (e.boss && (crit || scale >= 3)) e.fracture = t + .28;
      e.hurt = t + .13;
      e.hitTick = s.tick;
      const length = dist(e, source);
      e.recoil = source.x <= e.x ? 1 : -1;
      this.emit('impact', pos(e), {
        value: effective, crit, down: !live(e), color: this.hero.color,
        weapon: this.hero.id, heavy: scale >= 1.8 || crit,
        id: e.id, kind: e.kind, boss: e.boss, elite: e.elite, light: e.light, face: e.left ? -1 : 1, dir: e.recoil,
        dx: length ? (e.x - source.x) / length : e.recoil, dy: length ? (e.y - source.y) / length : 0,
      });
      if (e.prop) return;
      // 命中触发类流派：万剑弹幕星刃、雷霆极速暴击雷、疾雷装备、天山折梅手摘银、元素聚变
      if (this.synTier('barrage') >= 1 && !meta?.extraShot) {
        s.barrageHits = (s.barrageHits || 0) + 1;
        if (s.barrageHits >= 4) {
          s.barrageHits = 0;
          this.procSynergy('barrage');
          if (this.synTier('barrage') >= 2) {
            s.barrageBuffStacks = Math.min(3, (s.barrageBuffStacks || 0) + 1);
            s.barrageBuffUntil = t + 3;
          }
          this.fireExtraShot('star', h, 1, 1.2 * this.synPowerMul(), { splitStar: this.synTier('barrage') >= 2 });
        }
      }
      if (crit) {
        const zmRank = this.martialRank('zhemei');
        if (zmRank && Math.random() < .25) {
          const bonusGold = 3 * zmRank;
          s.gold += bonusGold;
          this.emit('text', pos(e), '+' + bonusGold + '两', '#ffe052');
        }
        if (p.gearEffect === 'arc_crit' && live(e)) {
          const cut = p.gearMythic ? .65 : .4;
          h.cooldowns = h.cooldowns.map(d => Math.max(t, d - cut));
          this.triggerThunder(e, 1.05, h, 1);
        } else if (this.synTier('thunder') >= 1 && live(e) && Math.random() < .35) {
          this.triggerThunder(e, 1.1, h, 1);
        }
        if (live(e)) this.tryElementFusion(e, 'crit');
      }
      // 九霄引雷旗：对受控/破甲敌军有概率引雷链电
      if (live(e) && this.relicCount('storm_flag') && (e.slow > t || e.stun > t || e.broken > t) && (e.stormCd || 0) <= t && Math.random() < .3) {
        e.stormCd = t + .4;
        this.triggerThunder(e, 1.2, h, 2);
      }
      // 武当寒极剑牢：圈内敌人受普攻时自动向邻近敌军弹射一道寒冰剑气
      if (live(e) && meta?.basic && p.schoolStyle?.id === 'frost_array') {
        const pf = s.zones.find(z => z.id === 'prisonField' && z.frostArray && contains(z.area, e));
        if (pf) {
          const nb = s.enemies.find(f => live(f) && f !== e && dist(f, e) <= 28);
          if (nb && s.shots.length < 76) this.shoot('sword', e, nb, .9, { pure: true, cold: true, bend: 6 });
        }
      }
      const poisoned = e.poison > 0 && e.poisonEnd > t;
      const burning = e.burn > 0;
      if (poisoned && (!live(e) || this.hero.id === 'spear')) this.ignite(e);
      if (live(e)) return;
      if (synExecuted) {
        this.procSynergy('assassin');
        this.emit('execution', pos(e), source, h.index);
        if (this.synTier('assassin') >= 2) {
          h.dashAt = t;
          this.gain(18);
          this.emit('fusion', 'crimsonCross', pos(e), 18);
          this.area(e, 18, 1.5 * this.synPowerMul(), null, null, true);
        }
      }
      // 玄冰太极盘（武当寒极剑牢专属遗物）：地脉内击杀延长地脉并自动射冻伤追剑
      const wudang = this.bySchool('wudang');
      if (wudang && this.stats[s.team.indexOf(wudang)]?.schoolStyle?.id === 'frost_array' && this.stats[s.team.indexOf(wudang)]?.schoolRelic) {
        const pf = s.zones.find(z => z.id === 'prisonField' && z.by === wudang.index && contains(z.area, e));
        if (pf) {
          pf.count = Math.min(pf.count + 1, 10);
          const nextFoe = s.enemies.find(f => live(f) && f !== e && dist(f, e) <= 44);
          if (nextFoe && s.shots.length < 76) this.as(wudang, () => this.shoot('sword', e, nextFoe, 1.15, { cold: true, pure: true, addMark: true }));
        }
      }
      // 装备【焦炎】：击杀原地留 3 秒小焦土
      if (p.gearEffect === 'scorch' && s.zones.length < 28) {
        s.zones.push({ id: 'flameSea', area: { to: pos(e), radius: p.gearMythic ? 17 : 13 }, by: h.index, start: s.tick, gap: 28, count: 3, scale: .52, step: 0, rank: 1 });
      }
      const owner = poisoned && s.team.find(a => a.index === e.poisonBy);
      const explode = owner && this.stats[s.team.indexOf(owner)].plague;
      const hadPlagueFire = poisoned || burning;
      e.poison = 0;
      s.kills++;
      h.kills++;
      if (contribution) contribution.kills++;
      const baseGold = (e.boss ? balance.chiefGold : e.elite ? balance.eliteGold : e.light ? balance.lightGold : balance.troopGold) + this.relicCount('abacus');
      const fortuneBonus = p.gearEffect === 'fortune' ? (e.elite || e.boss ? 10 : e.light ? 1 : 3) : 0;
      const wealthMul = this.synTier('wealth') >= 1 ? 1.35 : 1;
      s.gold += Math.round((baseGold + fortuneBonus) * wealthMul);
      if (t - (s.comboAt ?? -9) < 2.5) s.combo = (s.combo || 0) + 1; else s.combo = 1;
      s.comboAt = t;
      s.comboBest = Math.max(s.comboBest || 0, s.combo);
      if (s.combo % 10 === 0) this.sweepReward(e);
      if (s.kills === STARTER_KILLS) {
        s.openingCache = bookOffer(0, s.books);
        this.emit('openingCache');
      }
      this.emit('sfx', 'kill', e.boss);
      this.heal(p.leech * (p.keystone === 'blood_asura' ? 2 : 1));
      this.gain((e.boss ? balance.chiefQi : e.light ? balance.lightQi : balance.troopQi) + 2 * this.relicCount('jade_pendant'));
      s.xp += e.boss ? 9 : e.elite ? 3 : e.light ? 0 : 1;
      while (s.xp >= need(s.level)) {
        s.xp -= need(s.level++);
        const grantSkillPt = s.level % 2 === 0;
        s.team.forEach((ally, slot) => {
          if (grantSkillPt) {
            ally.skillPoints = (ally.skillPoints || 0) + 1;
            this.autoSpendSkillPoint(ally);
          }
          this.update(ally.learned, slot, true);
        });
        this.emit('level', s.level, grantSkillPt);
      }
      // 瘟疫毒火 4 件：带毒或燃烧敌军倒下引发【尸爆毒焰】传染周围！
      if (hadPlagueFire && this.synTier('plaguefire') >= 2 && !this._inCorpse) {
        this._inCorpse = true;
        try {
          this.procSynergy('plaguefire');
          const r = 20 + this.radiusBonus * .4;
          this.emit('fusion', 'plaguefire', pos(e), r);
          for (const f of s.enemies) if (live(f) && dist(f, e) <= r) {
            if (poisoned) this.poison(f, 2);
            if (burning) burn(f, 3, t, 2);
            this.damage(f, 1.35 * this.synPowerMul(), true, e, -1, false, { extraShot: true });
          }
        } finally { this._inCorpse = false; }
      }
      if (e.boss) {
        s.bosses++;
        s.forgeStones = (s.forgeStones || 0) + 1;
        this.addOil(balance.chiefOil);
        // 核验首领悬赏军令状是否成功达成！
        if (s.bounty && s.bounty.bossId === e.id && t <= s.bounty.deadline) {
          const prize = Math.round(s.bounty.stake * 2.5);
          s.gold += prize;
          s.forgeStones++;
          s.bountiesWon = (s.bountiesWon || 0) + 1;
          s.team.forEach(ally => { if (live(ally)) ally.qi = 100; });
          this.emit('synergy', pos(e), '军令状成 · +' + prize + '两 +玄铁', '#ffe45e');
          this.emit('message', '军令状大捷！赢得赏银 ' + prize + ' 两、玄铁 +1，全队真气满盈！');
          s.bounty = null;
        }
        // 长明琉璃盏随首领结算发放疗伤与疾攻。
        if (this.relicCount('lotus_lamp')) {
          s.team.forEach((ally, i) => {
            if (!live(ally)) return;
            this.heal(this.stats[i].max * .15, ally);
            ally.fast = Math.max(ally.fast || 0, t + 4);
          });
          this.emit('synergy', pos(this.h), '琉璃盏 · 胜势', '#ffce6e');
        }
        const start = s.voyages.length ? Math.max(t, s.voyages.at(-1).start + .9) : t;
        s.voyages.push({ ...bookOffer(s.bosses, s.books), start });
        this.clearSummons(e);
        this.emit('sail', s.bosses);
      }
      if (explode) this.as(owner, () => {
        const r = 24 * this.p.areaScale * (CM.hasWeapon(this.p, 'peacock') ? 1.35 : 1);
        this.emit('venom', pos(e), r);
        for (const f of s.enemies) if (live(f) && dist(f, e) <= r) {
          this.poison(f, 3);
          this.damage(f, 2, true, e);
        }
      });
    }
    area(center, radius, scale, act, form, pure = false) {
      if (form) this.emit('form', form, { to: pos(center), radius });
      else this.emit('ring', pos(center), this.hero.color, radius);
      for (const e of this.s.enemies) if (live(e) && dist(center, e) <= radius) {
        act?.(e);
        this.damage(e, scale, pure, center);
      }
    }
    poison(e, n) {
      if (!live(e)) return;
      const cap = CM.hasWeapon(this.p, 'peacock') ? 7 : 5;
      if (e.poisonEnd <= this.time) e.poison = 0;
      if (!e.poison) e.poisonAt = this.time + (this.synTier('plaguefire') >= 1 ? .52 : .75);
      e.poisonBy = this.h.index;
      e.poison = Math.min(cap, e.poison + n);
      e.poisonEnd = this.time + 4.5;
      this.tryElementFusion(e, 'poison');
    }
    isManual(h = this.h) {
      return h === this.s.team[this.s.active] && !h.auto;
    }
    canPursue(h = this.h) {
      return CM.heroes[h.index].id === 'wudang' && live(h) && this.isManual(h);
    }
    pursuitStep(h = this.h) {
      return this.canPursue(h) && h.pursuit?.until > this.time ? h.pursuit.step : 0;
    }
    pursuitMark(e) {
      return live(e) && !e.prop && e.swordMark > 0 && e.swordMarkEnd > this.time && (e.pursuitLock || 0) <= this.time;
    }
    canExecute(e, follow = this.pursuitStep()) {
      const threshold = e.boss ? (follow ? PURSUIT.chief : 0) : e.elite ? PURSUIT.elite : PURSUIT.troop;
      return e.hp <= e.max * threshold;
    }
    dashMark(from, to) {
      if (!this.canPursue() || dist(from, to) < .15) return null;
      const dx = to.x - from.x, dy = to.y - from.y;
      let first = null, best = Infinity;
      for (const e of this.s.enemies) {
        if (!this.pursuitMark(e) || lineDist(from, to, e) > DASH_WIDTH) continue;
        const projection = (e.x - from.x) * dx + (e.y - from.y) * dy;
        if (projection < best) { first = e; best = projection; }
      }
      return first;
    }
    canDash() {
      return !this.ended && live(this.h) && !this.parrying() && (this.pursuitStep() > 0 || this.time >= this.h.dashAt);
    }
    dashTarget(point, stick = null) {
      const s = this.s, h = this.h, range = balance.dashRange + (this.relicCount('blink_talisman') ? 18 : 0);
      const nearby = unit => live(unit) && dist(h, unit) <= range + DASH_WIDTH;
      let marked = null;
      if (!point && !stick && this.canPursue(h)) {
        let best = Infinity;
        for (const e of s.enemies) {
          if (!this.pursuitMark(e) || !nearby(e)) continue;
          const score = dist(h, e) - (this.canExecute(e) ? range : 0);
          if (score < best) { marked = e; best = score; }
        }
      }
      const dest = point || (stick ? along(h, stick.angle, range * stick.power) :
        (marked && along(marked, aim(h, marked), 7)) ||
        s.enemies.find(e => e.cast && nearby(e)) ||
        s.enemies.find(nearby) || { x: h.x + (h.left ? -range : range), y: h.y });
      const dx = dest.x - h.x, dy = dest.y - h.y, length = Math.hypot(dx, dy);
      if (!length) return pos(h);
      const across = Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? field.right : 3) - h.x) / dx;
      const vertical = Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? field.bottom : field.top) - h.y) / dy;
      const part = Math.max(0, Math.min(1, range / length, across, vertical));
      return { x: h.x + dx * part, y: h.y + dy * part };
    }
    dash(point, stick = null) {
      if (!this.canDash()) return false;
      const s = this.s, h = this.h, p = this.p, t = this.time;
      const before = pos(h), end = this.dashTarget(point, stick);
      if (dist(before, end) < .15) return false;
      const follow = this.pursuitStep(h), marked = this.dashMark(before, end);
      const execute = marked && this.canExecute(marked, follow);
      const next = marked && follow < PURSUIT.followups ? follow + 1 : 0;
      h.pursuit = next ? { step: next, until: t + PURSUIT.window } : null;
      if (marked) {
        marked.swordMark = 0;
        marked.pursuitLock = t + PURSUIT.lock;
      }
      if (end.x !== h.x) h.left = end.x < h.x;
      this.pose('dash', .29);
      this.emit('dash', before, end, h.index, marked || follow ? follow + 1 : 0);
      Object.assign(h, end);
      if (this.canPursue(h)) h.facingUntil = Math.max(h.facingUntil || 0, t + .16);
      // 基础踏风的冷却、护体和构筑收益只在起手时结算。
      if (!follow) {
        const crimson = CM.hasWeapon(p, 'crimson_spear');
        if (p.schoolStyle?.id === 'sword_return') h.schoolEcho = { id: 'sword_return', point: before, until: t + 3.5 };
        // 千影踏风命格：在踏风起点留下持续 4 秒的【星影幻身】自动协同射击并自爆！
        if (p.keystone === 'phantom_step') {
          this.spawnPhantom(before, h, 4, '星影幻身');
          this.emit('synergy', before, '千影踏风 · 留影', '#b89eff');
        }
        // 少林渡江禅珠：踏风在起点与终点间留下 3 秒佛光禅链
        if (p.schoolStyle?.id === 'zen_charge' && p.schoolRelic && s.zones.length < 28) {
          s.zones.push({ id: 'zenChain', area: { from: pos(before), to: pos(end), radius: 10 }, by: h.index, start: s.tick, gap: 25, count: 4, scale: .85, step: 0, rank: 1 });
          this.emit('synergy', pos(end), '渡江禅珠 · 佛光链', '#ffcb75');
        }
        // 唐门影梭毒阵：踏风掠过自家毒雾立即触发全雾脉冲并延长毒雾！
        if (p.schoolStyle?.id === 'mine_mist') {
          for (const mz of s.zones) if (mz.id === 'mist' && mz.by === h.index && lineDist(before, end, mz.area.to) <= mz.area.radius + DASH_WIDTH) {
            mz.count = Math.min(mz.count + 1, 9);
            this.pulse(mz);
            this.emit('synergy', pos(mz.area.to), '影梭引爆毒雾', '#d8a0ff');
          }
        }
        h.dashAt = t + p.cool;
        h.invuln = Math.max(h.invuln, t + .65 + (p.veil ? 1.2 : 0) + (p.ferry ? .6 : 0));
        h.charged = h.charged || p.cavalry || crimson;
        if (p.cavalry) h.cooldowns[0] = Math.max(t, h.cooldowns[0] - 1.5);
        if (crimson) this.gain(12);
        if (this.relicCount('wind_boots')) h.dashCritUntil = Math.max(h.dashCritUntil || 0, t + 3);
        const lbRank = this.martialRank('lingbo');
        if (lbRank) s.team.forEach(ally => live(ally) && this.protect(ally, Math.min(.28, .08 + lbRank * .04)));
        if (p.veil) h.rapidUntil = Math.max(h.rapidUntil || 0, t + 3);
        if (this.hero.id === 'beggar') this.addDrunk(h, 1);
      }
      const beforeKills = s.kills;
      const thunderSet = follow ? 0 : bookSetRank(s.books, 1);
      let count = 0, thunderPoint = null;
      const passedBurned = p.schoolStyle?.id === 'flame_lance' && p.schoolRelic &&
        s.enemies.some(e => live(e) && e.burn > 0 && lineDist(before, end, e) <= DASH_WIDTH);
      // 路线先结算选中的剑印，旁击引发的合招和毒爆随后处理。
      const targets = marked ? [marked, ...s.enemies.filter(e => e !== marked)] : s.enemies;
      for (const e of targets) {
        if (!live(e)) continue;
        if (!follow && p.trap) this.poison(e, 2);
        if (lineDist(before, end, e) > DASH_WIDTH) continue;
        count++;
        if (passedBurned) burn(e, 3.5, t, 2);
        if (p.schoolStyle?.id === 'flame_lance' && p.schoolRelic) this.gain(4);
        if (thunderSet && !thunderPoint && (e.boss || e.elite)) thunderPoint = pos(e);
        if (e.cast) {
          e.cast = 0; e.intent = null; e.castAt = t + this.chiefRest(e); e.stun = t + balance.breakTime;
          for (const unit of s.enemies) if (unit.owner === e.id && unit.prop === 'shade') unit.hp = 0;
          h.interrupts++;
          const previousQi = Math.floor(h.qi);
          this.gain(balance.breakQi);
          this.emit('interrupt', pos(e), Math.floor(h.qi) - previousQi);
          this.markChief(e);
          if (this.synTier('assassin') >= 2) {
            h.dashAt = t;
            this.gain(18);
            this.procSynergy('assassin');
          }
        }
        if (execute && e === marked) {
          this.applyHit(e, e.hp, before, false, 3, -1);
          this.emit('execution', pos(e), before, h.index);
        } else {
          const power = follow ? 1.12 : 1.55 * (p.rush ? 2 : 1) * (p.trap ? .5 : 1);
          this.damage(e, power * (1 + p.dash / 100), false, before);
        }
      }
      if (!follow) {
        if (p.rush && count >= 3) h.dashAt -= p.cool / 2;
        if (p.ferry && count) this.heal(p.max * Math.min(.08, count * .02));
        if (p.ladder) {
          const r = 22 * p.areaScale;
          this.emit('ring', pos(h), this.hero.color, r);
          for (const e of s.enemies) if (live(e) && dist(e, h) <= r) {
            if (!e.cast && e.prop !== 'flag') push(e, e.boss ? 3 : 10);
            e.slow = t + 2;
            this.addSwordMark(e, 1);
          }
        }
        if (p.whirl) this.area(h, 28 * p.areaScale, 3, e => e.slow = t + 3, 'whirl');
        if (thunderPoint) this.thunderChain(thunderPoint, thunderSet);
        if (s.books[3]) {
          this.emit('thunder', pos(h));
          this.area(h, 24 + this.radiusBonus, lightning(s.books[3]));
        }
      }
      this.finishSweep(h, this.hero.color, beforeKills, follow ? '追锋' : undefined);
      return true;
    }
    target(reach) {
      const h = this.h, id = this.hero.id, p = this.p;
      let first, best, score = -Infinity;
      for (const e of this.s.enemies) {
        if (!live(e)) continue;
        first ||= e;
        const distance = dist(h, e);
        if (distance > reach) continue;
        if (e.x < 26 || id === 'shaolin') return e;
        let priority = -e.x;
        if (id === 'wudang') priority += (e.swordMark || 0) * 18 + (e.boss ? 120 : e.elite ? 62 : e.light ? -22 : 0);
        if (id === 'tang') priority = (p.detonate ? 1 : -1) * e.poison * 25 - distance - (e.light ? 19 : 0);
        if (id === 'beggar') priority = ((e.expose || 0) > this.time ? 90 : e.root > this.time ? 80 : e.slow > this.time && p.snare ? 35 : 0) - distance;
        if (id === 'emei') priority = (e.lotusMark || 0) * 20 - distance;
        if (priority > score) { score = priority; best = e; }
      }
      return best || first;
    }
    firingAngle(target, length, width) {
      const h = this.h;
      let angle = aim(h, target), best = 0, count = 0;
      const nearby = this.s.enemies.filter(e => live(e) && dist(h, e) <= length + width);
      for (const e of nearby) {
        if (e !== target && dist(e, h) > length + 2) continue;
        if (++count > 12) break;
        const a = aim(h, e), end = along(h, a, length);
        if (lineDist(h, end, target) > width) continue;
        let score = 0;
        for (const f of nearby) if (lineDist(h, end, f) <= width) score += f.boss ? 3 : f.light ? .5 : 1;
        if (score > best) { angle = a; best = score; }
      }
      return angle;
    }
    weakest(exclude) {
      let best, ratio = Infinity;
      this.s.team.forEach((ally, i) => {
        const fraction = ally.hp / this.stats[i].max;
        if (ally !== exclude && live(ally) && fraction < ratio) { ratio = fraction; best = ally; }
      });
      return best;
    }
    protect(ally, ratio) {
      const idx = this.s.team.indexOf(ally), ap = this.stats[idx];
      if (!ap || !live(ally)) return;
      const mul = ap.gearEffect === 'vitality' ? 1.3 : 1;
      const gainShield = ap.max * ratio * mul;
      // 【血祭修罗】命格：放弃所有护盾，转化为 180% 等量修罗血爆真伤炸向周围敌人！
      if (ap.keystone === 'blood_asura') {
        if (gainShield > 1 && !this._inBloodBurst) {
          this._inBloodBurst = true;
          try {
            const scale = Math.max(.8, gainShield * 1.8 / Math.max(1, ap.atk));
            this.as(ally, () => {
              this.emit('fusion', 'crimsonCross', pos(ally), 24);
              this.emit('synergy', pos(ally), '血祭爆盾', '#ff6b6b');
              this.area(ally, 24, scale, null, null, true);
            });
          } finally { this._inBloodBurst = false; }
        }
        return;
      }
      const cap = this.synTier('fortress') >= 1 ? .55 : .38;
      ally.shield = Math.min(ap.max * cap, ally.shield + gainShield);
      // 【以守代攻】命格：每次获盾向附近发射追踪金钟震弹
      if (ap.keystone === 'iron_bastion' && gainShield > 2) {
        this.as(ally, () => this.fireExtraShot('orb', ally, 2, .85 + ap.def * 1.4 / Math.max(1, ap.atk), { color: '#ffd166' }));
      }
    }
    // 所有技能的瞄准、预览、结算、特效绘制完全共用 skillInfo(slot) 给出的动态成长几何。
    aimSkill(slot, stick = null, skill = this.skillInfo(slot)) {
      const h = this.h, source = skill.source || h;
      const { shape, reach, radius, arc } = skill;
      const circle = (point, r) => ({ to: pos(point), radius: r });
      if (skill.anchor) return [circle(skill.anchor, reach)];
      if (shape === 'step') {
        const point = stick ? along(h, stick.angle, skill.aimRange * stick.power) : pos(h);
        if (!stick && skill.school === 'drunk_return') {
          const target = this.target(reach + 12);
          if (target) {
            point.x += Math.min(skill.aimRange * .65, Math.max(0, target.x - h.x));
            point.y += target.y < h.y ? -12 : 12;
          }
        }
        push(point, 0);
        return [circle(point, reach)];
      }
      if (shape === 'self') return [circle(h, reach)];
      if (shape === 'ally') {
        let ally = this.weakest() || h;
        if (skill.aimable && stick) {
          const point = along(h, stick.angle, skill.aimRange * stick.power);
          for (const a of this.s.team) if (live(a) && dist(a, point) < dist(ally, point)) ally = a;
        }
        return [{ ...circle(ally, Math.max(12, radius)), target: ally.index }];
      }
      if (shape === 'team') return this.s.team.filter(live).map(ally => circle(ally, reach));
      let target = stick ? null : skill.source
        ? this.s.enemies.find(e => live(e) && dist(source, e) <= reach) : this.target(reach);
      if (!stick && skill.school === 'petal_relay') {
        target = this.s.enemies.find(e => live(e) && e.lotusMark > 0 && e.lotusMarkEnd > this.time && dist(h, e) <= reach) || target;
      }
      if (!stick && skill.school === 'fuse_line') {
        target = this.s.enemies.find(e => live(e) && e.burn > 0 && dist(h, e) <= reach) || target;
      }
      const angle = stick ? stick.angle : !target ? (h.left ? Math.PI : 0) :
        skill.id === 'wall' && skill.school !== 'cross_wall' ? this.firingAngle(target, reach, radius) : aim(source, target);
      if (skill.school === 'cross_wall') {
        const length = stick ? reach * stick.power : target ? Math.min(reach, dist(h, target)) : reach * .55;
        const pivot = along(h, angle, length);
        push(pivot, 0);
        const wall = (direction, size) => {
          const from = along(pivot, direction, -size), to = along(pivot, direction, size);
          push(from, 0); push(to, 0);
          return { from, to, radius, pivot };
        };
        const walls = [wall(angle + Math.PI / 2, reach * .46)];
        if (skill.rank >= 5) walls.push(wall(angle + .45, reach * .38));
        return walls;
      }
      if (shape === 'fan') return [sector(h, angle, reach, arc)];
      if (shape === 'spot') {
        // 武当七截阵在自动瞄准时优先落在已有剑牢地脉上触发共鸣！
        if (!stick && skill.id === 'array') {
          const fieldZone = this.s.zones.find(z => z.id === 'prisonField' && dist(h, z.area.to) <= reach);
          if (fieldZone) return [circle(fieldZone.area.to, radius * 1.25)];
        }
        const length = stick ? reach * stick.power : target ? Math.min(reach, dist(h, target)) : 0;
        const point = along(h, angle, length);
        push(point, 0);
        const boosted = skill.id === 'array' && this.s.zones.some(z => z.id === 'prisonField' && dist(point, z.area.to) <= z.area.radius + 10);
        return [circle(point, boosted ? radius * 1.25 : radius)];
      }
      if (shape === 'rays') {
        const offsets = skill.rank >= 3 ? [-arc * 1.35, -arc * .68, 0, arc * .68, arc * 1.35] : [-arc, 0, arc];
        return offsets.map(offset => ({ from: pos(h), to: along(h, angle + offset, reach), radius }));
      }
      let length = reach;
      if (skill.school === 'carry_mist') {
        const wanted = stick ? reach * stick.power : target ? dist(source, target) + 12 : reach;
        length = clamp(wanted, 12, reach);
      }
      const to = along(source, angle, length);
      if (skill.id === 'wheel' && (skill.school === 'carry_mist' || this.p.schoolStyle?.id === 'wheel_lance')) push(to, 0);
      return [{ from: pos(source), to, radius }];
    }
    canCast(slot) {
      const h = this.h;
      if (this.ended || !live(h) || this.parrying(h)) return false;
      if (slot === 2 && this.p.schoolStyle?.id === 'drunk_return' && echoOf(h, 'drunk_return', this.time)) return true;
      const ultCost = this.p?.keystone === 'endless_qi' ? 75 : 100;
      return slot === 3 ? h.qi >= ultCost : this.time >= h.cooldowns[slot];
    }
    ultimate(stick) { return this.cast(3, stick); }
    cast(slot, stick = null) {
      if (!this.canCast(slot)) return false;
      const s = this.s, h = this.h, p = this.p, t = this.time;
      const skill = this.skillInfo(slot, h), areas = this.aimSkill(slot, stick, skill), area = areas[0];
      const { id, name, power, rank, school } = skill, kills = s.kills;
      if (skill.backStep) return this.drunkBack(area.to, power);
      if (skill.spentEcho) h.schoolEcho = null;
      const tide = this.relicCount('tide_slip'), tidal = tide && slot === 3 && h.tideSlots === 7;
      const tidePower = tidal ? 1.36 + Math.min(.24, Math.max(0, p.cdr) * .004) : 1;
      const force = (1 + p.force / 100) * tidePower;
      if (skill.aimable) h.left = area.arc ? Math.cos(area.angle) < 0 : (area.pivot || (areas[1] || area).to).x < (skill.source || h).x;

      // 丐帮专属被动【行云流水】连招增伤 + 叠醉意
      let chainMul = 1;
      if (this.hero.id === 'beggar') {
        this.addDrunk(h, 1);
        if (t <= (h.comboUntil || 0) && h.lastSkill !== slot) {
          h.comboChain = Math.min(3, (h.comboChain || 0) + 1);
          const stepBonus = [0, .25, .55, .9][h.comboChain] * (CM.hasWeapon(p, 'jade_rod') ? 1.3 : 1);
          chainMul = 1 + stepBonus;
          this.emit('synergy', pos(h), '行云流水 ' + (h.comboChain + 1) + '段', '#b9e98d');
        } else h.comboChain = 0;
        h.comboUntil = t + 2.8;
        h.lastSkill = slot;
      }
      // 少林满禅意消耗：下次主动招式伤害 +35% 且附带金光震波
      let zenBoost = 1;
      if (this.hero.id === 'shaolin') {
        if ((h.passive || 0) >= 100) {
          zenBoost = 1.35;
          h.passive = 0;
          this.emit('synergy', pos(h), '金刚真言', '#ffdc5e');
        } else this.addZen(h, 18);
      }
      // 武当每次施放技能获得下次强化穿刺普攻 + 七星流云剑被动飞剑
      if (this.hero.id === 'wudang') {
        h.empowered = true;
        if (CM.hasWeapon(p, 'sevenstar')) {
          const foesNear = s.enemies.filter(e => live(e) && dist(h, e) <= p.range + 28).slice(0, 2);
          for (const foe of foesNear) this.shoot('sword', h, foe, 1.15, { mark: true, addMark: true, bend: 8 });
        }
      }

      if (slot === 3) {
        const remainQi = p.keystone === 'endless_qi' ? Math.max(0, h.qi - 75) : 0;
        const returnBonus = p.gearEffect === 'return_qi' ? (p.gearMythic ? 28 : 20) : 0;
        h.qi = Math.min(70, remainQi + 15 * this.relicCount('jade_pendant') + returnBonus);
        if (p.gearEffect === 'return_qi') h.returnQiUntil = t + 4;
        if (tidal) {
          h.tideSlots = 0;
          this.gain(16);
          this.emit('synergy', pos(h), '潮汐玉简 · 绝技涌潮', '#9ce9d0');
        }
        this.grantShield();
        const bmRank = this.martialRank('beiming');
        if (bmRank) this.heal(p.max * Math.min(.4, bmRank * .1));
        // 太玄经：施放绝技向全场召出 3×重数 道太玄飞剑！
        const txRank = this.martialRank('taixuan');
        if (txRank) {
          this.fireExtraShot('star', h, Math.min(12, txRank * 3), 1.15, { color: '#7ce3e4' });
          this.emit('synergy', pos(h), '太玄剑海 ×' + Math.min(12, txRank * 3), '#7ce3e4');
        }
        // 真气天罡 4 件：施放绝技令其余存活队友立回 22 气并绽放共鸣星爆！
        if (this.synTier('spirit') >= 2) {
          this.procSynergy('spirit');
          for (const ally of s.team) if (live(ally) && ally !== h) {
            this.as(ally, () => {
              this.gain(22);
              this.emit('fusion', 'spiritNova', pos(ally), 24);
              this.area(ally, 24, 1.45 * this.synPowerMul(), null, null, true);
            });
          }
          this.emit('synergy', pos(h), '真气天罡 · 绝技共鸣', '#6ef0e0');
        }
        // 天罡共鸣石：随机在敌群位置召唤 1 道大招虚影余波协同轰炸！
        if (this.relicCount('tiangang_stone')) {
          const foe = s.enemies.find(live);
          if (foe) {
            const pt = pos(foe);
            const forms = ['array', 'palm', 'lotus', 'ignite'];
            const pickForm = forms[Math.floor(Math.random() * forms.length)];
            this.emit('form', pickForm, { to: pt, radius: 24 });
            this.emit('synergy', pt, '天罡共鸣 · 幻影大招', '#6ef0e0');
            this.area(pt, 24, 2.1 * this.synPowerMul(), e => { burn(e, 3, t, 2); e.broken = Math.max(e.broken, t + 2.5); }, null, true);
          }
        }
        this.emit('special', name, pos(h), h.index);
      } else {
        h.cooldowns[slot] = t + skill.cooldown;
        // 【气海无穷】命格：施放小技能额外回 14 点真气
        if (p.keystone === 'endless_qi') this.gain(14);
        // 装备【流风】：施放小技能后 3 秒攻速移速提升
        if (p.gearEffect === 'wind_flow') h.windFlowUntil = t + 3;
        // 【千影踏风】命格：每施放 3 次小技能自动刷新踏风！
        h.skillCastSolo = (h.skillCastSolo || 0) + 1;
        if (p.keystone === 'phantom_step' && h.skillCastSolo % 3 === 0) {
          h.dashAt = t;
          this.emit('synergy', pos(h), '千影连步 · 踏风就绪', '#b89eff');
        }
        if (tide) {
          const before = h.tideSlots || 0;
          h.tideSlots = before | (1 << slot);
          if (before !== 7 && h.tideSlots === 7) this.emit('synergy', pos(h), '潮汐已满', '#9ce9d0');
        }
        this.emit('technique', name, pos(h), h.index);
      }
      // 装备【巧工】：自身每施放 2 次技能，全场已建工事立即额外齐射一次！
      if (p.gearEffect === 'craftsman' && ((h.skillCastSolo || 0) % 2 === 0 || slot === 3)) {
        s.fortTimers.ballista = Math.min(s.fortTimers.ballista || 0, t);
        s.fortTimers.barricade = Math.min(s.fortTimers.barricade || 0, t);
        if (s.forts.ballista || s.forts.barricade) this.emit('synergy', pos(h), '巧工 · 工事即刻齐射', '#80e5b8');
      }
      // 金银富甲 4 件【一掷千金】：每次施放技能额外向敌群抛射金镖暴雨！
      if (this.synTier('wealth') >= 2) {
        this.procSynergy('wealth');
        const goldMul = 1 + Math.min(3, Math.floor(s.gold / 100) * .12);
        this.fireExtraShot('coin', h, 3, .85 * goldMul * this.synPowerMul());
      }
      // 雷霆极速 2 件：施放技能 35% 概率在敌群劈落连锁天雷
      if (this.synTier('thunder') >= 1 && Math.random() < .35) {
        const zt = s.enemies.find(live);
        if (zt) this.triggerThunder(zt, 1.15, h, 1);
      }
      // 江湖武功特技联动：吸星大法施招加盾、小无相功追加无相剑气
      const xxRank = this.martialRank('xixing');
      if (xxRank) this.protect(h, Math.min(.22, xxRank * .04));
      const xwxRank = this.martialRank('xiaowuxiang');
      if (xwxRank) {
        const xwxTarget = s.enemies.find(live);
        if (xwxTarget) this.shoot('sword', h, xwxTarget, .65 * xwxRank, { pure: true, bend: -7 });
      }
      // 全队技能计数：惊雷战鼓（每 5 次）与渡船秘籍「奇门遁甲」（每 4 次投奇门火雷）
      s.skillCastCount = (s.skillCastCount || 0) + 1;
      const drums = this.relicCount('thunder_drum');
      if (drums && s.skillCastCount % 5 === 0) {
        const zapTarget = s.enemies.find(live);
        if (zapTarget) {
          this.emit('synergy', pos(zapTarget), '惊雷战鼓', '#b8a4ff');
          this.triggerThunder(zapTarget, 2.2 * drums, h, 2);
        }
      }
      if (s.books[6] > 0 && s.skillCastCount % 4 === 0) {
        const mineTarget = s.enemies.find(live);
        if (mineTarget) {
          const pt = pos(mineTarget);
          this.emit('gadgetFx', 'bomb', pt, 18);
          this.area(pt, 18, mineDmg(s.books[6]), e => { e.broken = Math.max(e.broken, t + 2.5); }, 'ignite', true);
          this.qimenShock(mineTarget, pt, mineDmg(s.books[6]) * .85);
        }
      }
      this.pose(slot === 3 ? 'ult' : skill.aimable ? 'skill' : 'guard', slot === 3 ? .54 : .37);
      h.facingUntil = t + .22;
      h.nextCast = t + .5;

      const dmgScale = base => base * chainMul * zenBoost;
      const hit = (pow, act, pure = false, forceCrit = false) => {
        for (const a of areas) this.emit('form', id, a);
        let hits = 0;
        for (const e of s.enemies) {
          if (!live(e)) continue;
          const region = areas.find(a => contains(a, e));
          if (!region) continue;
          hits++;
          const scale = dmgScale(typeof pow === 'function' ? pow(e) : pow);
          act?.(e, region);
          this.damage(e, scale, pure, region.from || region.to, -1, forceCrit);
        }
        if (hits >= 3) {
          const ang = area.arc ? area.angle : area.from ? aim(area.from, area.to) : (h.left ? Math.PI : 0);
          this.emit('slashMulti', pos(area.from || area.to), this.hero.color, hits, this.hero.id, ang, area.radius || 22);
        }
        return hits;
      };
      const slow = (e, time) => { e.slow = Math.max(e.slow, t + time); };
      const zone = (count, gap, scale, extra = {}) => {
        const z = { id, area, by: h.index, start: s.tick, gap, count, scale: dmgScale(scale), step: 0, rank, ...extra };
        s.zones.push(z);
        if (id === 'wheel') z.seen = [];
        else this.pulse(z);
        return z;
      };

      switch (id) {
        // ========== 武当：剑印 + 剑牢地脉 + 分光追剑 + 两仪引爆刷冷 + 七截天剑 ==========
        case 'blade': {
          let splitCountTriggered = 0;
          const throughField = s.zones.some(z => z.id === 'prisonField' && areasOverlap(area, z.area));
          hit(e => {
            const taie = CM.hasWeapon(p, 'taie') && (e.boss || e.elite) ? Math.min(2.5, (e.max - e.hp) / e.max * 3.2) : 0;
            return power + (e.swordMark || 0) * .4 + taie;
          }, e => {
            slow(e, 2.2);
            this.addSwordMark(e, rank >= 5 ? 2 : 1);
            if (splitCountTriggered < 2 && (e.root > t || throughField)) {
              splitCountTriggered++;
              const splitCount = rank >= 3 ? 4 : 3;
              const extraTargets = s.enemies.filter(f => live(f) && f !== e && dist(f, e) <= 44 * p.areaScale)
                .sort((a, b) => dist(a, e) - dist(b, e)).slice(0, splitCount);
              if (extraTargets.length) {
                if (splitCountTriggered === 1) this.emit('synergy', pos(e), '剑牢分光', '#7ce3e4');
                for (const f of extraTargets) this.shoot('sword', e, f, power * .72, { addMark: true, bend: -9 });
              }
            }
          });
          break;
        }
        case 'prison': {
          if (school === 'frost_array') {
            // 寒极剑牢：先吸聚边缘普通敌人再双环冻结，并在地脉中触发普攻冰剑弹射！
            for (const e of s.enemies) {
              if (!live(e) || e.boss || e.prop) continue;
              const d = dist(e, area.to);
              if (d > area.radius * .45 && d <= area.radius * 1.45) {
                Object.assign(e, along(e, aim(e, area.to), Math.min(14, d - area.radius * .35)));
                push(e, 0);
              }
            }
            this.emit('synergy', pos(area.to), '寒极剑牢 · 聚冰', '#7ce3e4');
          }
          hit(power, e => {
            const extra = (e.swordMark || 0) > 0 ? .5 : 0;
            e.root = Math.max(e.root, t + (e.boss ? 1.2 + extra * .5 : 2.4 + extra));
            this.addSwordMark(e, Math.max(1, 2 - (e.swordMark || 0)));
            this.tryElementFusion(e, 'ice');
          });
          // 留下持续剑阵地脉
          const dur = rank >= 3 ? 5.5 : 4;
          s.zones.push({ id: 'prisonField', area: { ...area }, by: h.index, start: s.tick, gap: 30, count: Math.ceil(dur), scale: power * .22, step: 0, rank, frostArray: school === 'frost_array' });
          if (rank >= 5) {
            const targets = s.enemies.filter(e => live(e) && contains(area, e)).slice(0, 2);
            for (const e of targets) this.shoot('sword', h, e, power * .8, { addMark: true, cold: true });
          }
          break;
        }
        case 'yin': {
          const center = area.to;
          const returnFrom = school === 'sword_return' && skill.anchor ? pos(h) : null;
          if (returnFrom) {
            this.emit('dash', returnFrom, center, h.index);
            Object.assign(h, center);
          }
          this.protect(h, (rank >= 3 ? skill.shield + 6 : skill.shield) / 100);
          h.dashAt = t;
          let detonated = 0;
          hit(e => power + (e.swordMark || 0) * .65, e => {
            if (school === 'array_yin' && skill.anchor && p.schoolRelic) {
              if (!e.boss && !e.elite && !e.cast && !e.prop && dist(e, center) > 3) {
                this.emit('form', 'tether', { from: pos(e), to: center });
                Object.assign(e, along(e, aim(e, center), Math.min(18, dist(e, center) - 3)));
                push(e, 0);
              }
            } else displace(e, center, 16);
            if (e.swordMark > 0 && e.swordMarkEnd > t) {
              const stacks = e.swordMark;
              detonated += stacks;
              e.swordMark = 0;
              if (CM.hasWeapon(p, 'frostblade')) {
                this.area(e, 18 * p.areaScale, .9, f => { f.root = Math.max(f.root, t + (f.boss ? .45 : .9)); }, 'prison');
              }
              if (rank >= 5) this.shoot('sword', h, e, power * 1.1, { pure: true });
            }
          });
          if (detonated > 0) {
            const cut = Math.min(4.5, detonated * 1.1);
            h.cooldowns[0] = Math.max(t, h.cooldowns[0] - cut);
            h.cooldowns[1] = Math.max(t, h.cooldowns[1] - cut);
            this.gain(detonated * (rank >= 3 ? 7 : 4));
            this.emit('synergy', pos(h), '两仪引爆 · 调息-' + cut.toFixed(1) + 's', '#7ce3e4');
          }
          if (returnFrom && p.schoolRelic) {
            this.emit('form', 'blade', { from: returnFrom, to: center, radius: 6 });
            for (const e of s.enemies) if (live(e) && lineDist(returnFrom, center, e) <= 7) {
              this.addSwordMark(e, 1);
              slow(e, 1.4);
            }
          }
          break;
        }
        case 'array': {
          const onField = s.zones.some(z => z.id === 'prisonField' && dist(area.to, z.area.to) <= z.area.radius + 10);
          const count = rank >= 3 ? 9 : 7;
          const mult = onField ? 1.35 : 1;
          if (onField) this.emit('synergy', pos(area.to), '七截共鸣', '#9efaff');
          // 统计阵内剑印追加天剑
          let bonusSwords = 0;
          for (const e of s.enemies) {
            if (live(e) && contains(area, e) && e.swordMark > 0 && e.swordMarkEnd > t) {
              bonusSwords += e.swordMark;
              e.swordMark = 0;
            }
          }
          zone(count + Math.min(5, bonusSwords), 4, power * force * mult, { extraSwords: bonusSwords, taie: CM.hasWeapon(p, 'taie') });
          if (bonusSwords) this.emit('synergy', pos(area.to), '天剑齐落 +' + Math.min(5, bonusSwords), '#e0ffff');
          break;
        }

        // ========== 少林：金刚禅意 + 护阵蓄力 + 伏虎破甲二段 + 狮吼声波共振 + 神掌金莲 ==========
        case 'staff': {
          const breakTime = CM.hasWeapon(p, 'dharma') ? 6.5 : 4.5;
          const riposte = this.isManual(h) && h.riposteUntil > t;
          const chargeOrigin = school === 'zen_charge' ? pos(h) : null;
          if (chargeOrigin && area.to) {
            const dest = pos(area.to);
            push(dest, 0);
            this.emit('dash', chargeOrigin, dest, h.index);
            Object.assign(h, dest);
            h.invuln = Math.max(h.invuln, t + .45);
            if (p.schoolRelic && s.zones.length < 28) {
              s.zones.push({ id: 'zenChain', area: { from: chargeOrigin, to: pos(h), radius: 10 }, by: h.index, start: s.tick, gap: 25, count: 4, scale: dmgScale(power * .65), step: 0, rank });
              this.emit('synergy', pos(h), '渡江禅珠 · 佛光链', '#ffcb75');
            }
          }
          let comboHits = 0, hitHeavy = false;
          hit(power, e => {
            const controlled = riposte || h.taunt > t || e.stun > t || e.root > t || school === 'zen_charge';
            e.broken = Math.max(e.broken, t + breakTime);
            if (e.boss || e.elite) hitHeavy = true;
            if (CM.hasWeapon(p, 'dharma')) slow(e, 2.5);
            if (controlled) comboHits++;
          });
          if (school === 'zen_charge' && hitHeavy) {
            h.cooldowns[0] = Math.max(t, t + skill.cooldown * .5);
            this.emit('synergy', pos(h), '踏禅破阵 · 调息减半', '#ffcb75');
          }
          if (comboHits > 0) {
            if (riposte) h.riposteUntil = 0;
            const r = (area.radius || 18) * (rank >= 3 ? 1.15 : .92);
            this.heal(p.max * Math.min(.14, .04 + comboHits * .02));
            if (rank >= 5) this.protect(h, .15);
            this.emit('synergy', pos(h), riposte ? '伏虎反震' : '伏虎震地', '#ffcb75');
            this.area(h, r, dmgScale(power * .75), f => { f.broken = Math.max(f.broken, t + breakTime); }, 'quake');
          }
          break;
        }
        case 'taunt': {
          h.taunt = t + 4.5;
          const ward = s.team.find(ally => ally.index === area.target) || h;
          this.protect(ward, skill.shield / 100);
          if (school === 'guardian_bell' && p.schoolRelic) {
            for (const ally of s.team) ally.schoolWardUntil = ally === ward && ally !== h ? h.taunt : 0;
          }
          this.addZen(h, rank >= 3 ? 55 : 35);
          this.emit('form', id, { to: pos(h), radius: skill.reach });
          if (ward !== h) this.emit('form', 'heal', area);
          if (rank >= 5) h.tauntBurst = t + 4.5;
          break;
        }
        case 'roar': {
          let resonated = [];
          hit(power, e => {
            if (!e.boss) e.stun = Math.max(e.stun, t + 1.65);
            if (e.broken > t) resonated.push(e);
            if (school === 'roar_route' && !e.elite && !e.prop && displace(e, h, 16) && p.schoolRelic) {
              e.broken = Math.max(e.broken, t + 4);
            }
          });
          if (resonated.length) {
            h.cooldowns[0] = Math.max(t, h.cooldowns[0] - Math.min(3, resonated.length * 1.1));
            this.emit('synergy', pos(h), '破甲共振 ×' + resonated.length, '#ffe478');
            const waveR = 19 * p.areaScale;
            for (const src of resonated.slice(0, 4)) {
              this.emit('form', 'roar', { to: pos(src), radius: waveR });
              for (const f of s.enemies) {
                if (!live(f) || dist(f, src) > waveR) continue;
                if (rank >= 3) f.broken = Math.max(f.broken, t + 2);
                if (!f.boss) f.stun = Math.max(f.stun, t + .85);
                this.damage(f, dmgScale(power * (rank >= 5 ? 1.1 : .68)), true, src);
              }
            }
          }
          if (CM.hasWeapon(p, 'tin_staff')) {
            this.addOil(15);
            s.team.forEach(a => live(a) && this.protect(a, .08));
          }
          break;
        }
        case 'palm': {
          h.invuln = Math.max(h.invuln, t + (rank >= 3 ? 4.8 : 4));
          if (p.vow) this.addOil(80);
          if (CM.hasWeapon(p, 'tin_staff')) {
            this.addOil(40);
            s.team.forEach(a => live(a) && this.protect(a, .15));
          }
          const lotusTargets = [];
          hit(power * force, e => {
            if (e.broken > t || e.stun > t) lotusTargets.push(pos(e));
            if (rank >= 3) e.broken = Math.max(e.broken, t + 4);
            if (!e.boss) e.stun = Math.max(e.stun, t + 1.3);
            if (!e.cast && !e.prop) push(e, e.boss ? 4 : 16);
          });
          if (lotusTargets.length) {
            this.emit('synergy', pos(area.to), '金莲连爆 ×' + lotusTargets.length, '#ffd652');
            for (const pt of lotusTargets.slice(0, 5)) {
              this.area(pt, 16 * p.areaScale, dmgScale(power * .42), null, 'quake', true);
            }
          }
          if (rank >= 5) {
            this.area(area.to, area.radius * 1.1, dmgScale(power * .55), null, 'quake');
          }
          break;
        }

        // ========== 唐门：5/7层剧毒 + 毒雾场域 + 飞轮穿雾淬毒三叉 + 透骨扩毒 + 暴雨绽放 ==========
        case 'pierce': {
          const hitMist = s.zones.find(z => z.id === 'mist' && areasOverlap(area, z.area));
          const ignoreArmor = true;
          hit(e => power * (1 + (e.poison || 0) * .35), e => {
            this.poison(e, rank >= 3 ? 2 : 1);
            if (rank >= 5 && e.poison >= 4) {
              this.emit('venom', pos(e), 14 * p.areaScale);
              this.damage(e, power * 1.1, true, e);
            }
          }, ignoreArmor);
          if (hitMist) {
            h.cooldowns[2] = Math.max(t, h.cooldowns[2] - 2.2);
            this.emit('synergy', pos(hitMist.area.to), '穿雾扩毒 · 飞轮-2.2s', '#d8a0ff');
            this.emit('venom', pos(hitMist.area.to), hitMist.area.radius);
            for (const e of s.enemies) {
              if (live(e) && contains(hitMist.area, e)) {
                this.poison(e, 2);
                this.damage(e, power * .8, true, hitMist.area.to);
              }
            }
          }
          break;
        }
        case 'mist': {
          const ticksCount = rank >= 3 ? 5 : 4;
          zone(ticksCount, 28, power, { doublePoison: rank >= 5, mineMist: school === 'mine_mist', mineRelic: school === 'mine_mist' && p.schoolRelic });
          break;
        }
        case 'wheel': {
          const guided = this.isManual(h);
          const carryMist = school === 'carry_mist';
          const z = zone(2, guided ? 19 : 15, power, {
            enhanced: false, guided, carryMist, mistTrail: carryMist && p.schoolRelic,
            wheelRelic: p.schoolStyle?.id === 'wheel_lance' && p.schoolRelic,
          });
          // 检测起手路线是否穿过毒雾
          const mist = s.zones.find(m => m.id === 'mist' && areasOverlap(area, m.area));
          if (mist) {
            z.enhanced = true;
            z.area.radius *= 1.35;
            mist.count++;
            if (carryMist && mist.by === h.index && !mist.echoMist) z.mistStart = mist.start;
            this.emit('synergy', pos(mist.area.to), '淬毒飞轮 · 毒雾延长', '#8efbe4');
          }
          break;
        }
        case 'needles': {
          const rounds = rank >= 3 ? 4 : 3;
          zone(rounds, 7, power * force);
          // 若扇面覆盖毒雾，立即引爆毒雾化作全周毒针
          const mists = s.zones.filter(m => m.id === 'mist' && areasOverlap(area, m.area));
          for (const m of mists) {
            this.emit('synergy', pos(m.area.to), '毒雾绽针', '#e29eff');
            this.emit('venom', pos(m.area.to), m.area.radius * 1.4);
            for (const e of s.enemies) {
              if (live(e) && dist(e, m.area.to) <= m.area.radius * 1.4) {
                this.poison(e, 2);
                this.damage(e, power * force * 1.35, true, m.area.to);
              }
            }
          }
          break;
        }

        // ========== 峨眉：落花印 + 花绽 + 甘露莲池急流 + 莲心护环引爆 + 佛光全池共鸣 ==========
        case 'flurry': {
          const hitSpring = s.zones.find(z => z.id === 'spring' && areasOverlap(area, z.area));
          const karma = school === 'karma_flurry';
          let oilHits = 0;
          hit(power * (karma ? 1.12 : 1), e => {
            slow(e, 3);
            this.addLotusMark(e, rank >= 3 ? 2 : 1);
            if (karma) {
              burn(e, 3, t, 1);
              this.tryElementFusion(e, 'fire');
              oilHits++;
            }
          });
          if (karma && oilHits > 0) {
            this.addOil(Math.min(12, oilHits * 2));
            this.emit('synergy', pos(h), '业火拂花 · 添油 +' + Math.min(12, oilHits * 2), '#ff9ac8');
          }
          if (hitSpring) {
            this.emit('synergy', pos(hitSpring.area.to), '莲池花绽', '#ff9ac8');
            this.emit('form', 'lotus', { to: pos(hitSpring.area.to), radius: hitSpring.area.radius });
            for (const e of s.enemies) {
              if (live(e) && contains(hitSpring.area, e)) {
                this.addLotusMark(e, 1, false);
                this.triggerFlowerBloom(e);
              }
            }
            s.team.forEach((ally, i) => live(ally) && contains(hitSpring.area, ally) && this.heal(this.stats[i].max * .08, ally));
          }
          if (rank >= 5) {
            hit(power * .65, e => this.addLotusMark(e, 1));
          }
          break;
        }
        case 'heal': {
          const ally = s.team.find(a => a.index === area.target) || (school === 'petal_relay' && this.weakest()) || h;
          const targets = [ally];
          if (rank >= 5) {
            const second = this.weakest(ally);
            if (second) targets.push(second);
          }
          for (const targetAlly of targets) {
            const amount = this.stats[s.team.indexOf(targetAlly)].max * (skill.heal / 100);
            this.protect(targetAlly, skill.shield / 100);
            this.heal(amount, targetAlly);
            if (targetAlly !== this.bySchool('shaolin')) this.shareHeal(amount);
            targetAlly.lotusRingUntil = Math.max(targetAlly.lotusRingUntil || 0, t + 4.2);
            if (rank >= 3) targetAlly.fast = Math.max(targetAlly.fast || 0, t + 3);
            this.emit('form', id, { to: pos(targetAlly), radius: Math.max(12, skill.radius) });
          }
          if (school === 'petal_relay') {
            this.petalRelay(area, p.schoolRelic);
            break;
          }
          if (p.schoolStyle?.id === 'moving_spring' && p.schoolRelic) {
            const spring = s.zones.find(z => z.id === 'spring' && z.by === h.index && z.follow !== undefined && activeZone(z, s.tick));
            if (spring && spring.follow !== ally.index) {
              this.emit('schoolTrail', spring.area.to, pos(ally), '#ff9ac8');
              spring.follow = ally.index;
              spring.area.to = pos(ally);
              this.emit('synergy', pos(ally), '双蒂莲坠 · 接池', '#ff9ac8');
            }
          }
          // 莲心立即引爆全场带落花印的敌人
          let bloomed = 0;
          for (const e of s.enemies) {
            if (live(e) && e.lotusMark > 0 && e.lotusMarkEnd > t) {
              bloomed++;
              this.triggerFlowerBloom(e);
            }
          }
          if (bloomed) this.emit('synergy', pos(h), '莲心引绽 ×' + bloomed, '#ffb5d8');
          break;
        }
        case 'spring': {
          const count = rank >= 3 ? 5 : 4;
          if (school === 'moving_spring') {
            s.zones = s.zones.filter(z => z.id !== 'spring' || z.by !== h.index || z.follow === undefined);
          }
          zone(count, 28, power, { petalShot: rank >= 5, follow: school === 'moving_spring' ? area.target : undefined });
          break;
        }
        case 'lotus': {
          s.team.forEach((ally, i) => {
            this.heal((skill.heal / 100) * this.stats[i].max * tidePower, ally);
            if (rank >= 3) this.protect(ally, .15);
          });
          this.shareHeal((skill.heal / 300) * p.max * tidePower);
          this.addOil(skill.oil + (p.beacon ? 90 : 0));
          if (p.beacon) for (const e of s.enemies) e.root = Math.max(e.root, t + 3);
          hit(power * force, e => this.addLotusMark(e, 2));
          // 场上现存的所有甘露莲池与护体莲环同步双倍共鸣
          const springs = s.zones.filter(z => z.id === 'spring');
          if (springs.length) {
            this.emit('synergy', pos(h), '全池佛光共鸣', '#ffe59c');
            for (const sp of springs) {
              this.area(sp.area.to, sp.area.radius * 1.25, power * force * .9, e => this.addLotusMark(e, 2), 'lotus', true);
            }
          }
          if (rank >= 5) {
            s.zones.push({ id: 'spring', area: { to: pos(h), radius: 22 * p.areaScale }, by: h.index, start: s.tick, gap: 28, count: 3, scale: .45, step: 0, rank });
          }
          break;
        }

        // ========== 丐帮：醉意 + 行云流水 + 擒龙聚怪刷龙掌 + 龙震碰撞 + 醉步刷冷 + 无狗 ==========
        case 'dragon': {
          if (school === 'cyclone_rod') {
            // 旋风打狗：回旋飞棒沿线来回旋卷拖怪并挂破绽！
            const mid = { x: (area.from.x + area.to.x) / 2, y: (area.from.y + area.to.y) / 2 };
            let hitCount = 0;
            this.emit('form', 'dragon', area);
            for (const e of s.enemies) {
              if (!live(e) || !contains(area, e)) continue;
              hitCount++;
              e.expose = Math.max(e.expose || 0, t + 4);
              e.slow = Math.max(e.slow, t + 2.5);
              if (!e.boss && !e.prop && dist(e, mid) > 3) {
                Object.assign(e, along(e, aim(e, mid), Math.min(16, dist(e, mid) - 2)));
                push(e, 0);
              }
              this.damage(e, dmgScale(power * .95), false, area.from);
            }
            if (s.zones.length < 28) {
              s.zones.push({ id: 'rodWheel', area: { ...area }, by: h.index, start: s.tick + 12, gap: 14, count: 2, scale: dmgScale(power * .75), step: 0, rank });
            }
            if (hitCount >= 3) {
              this.addDrunk(h, 2);
              this.emit('synergy', mid, '旋风卷敌 · 醉意+2', '#b9e98d');
            }
            // 翠竹酒旗：行云流水或醉意满层时抛出 2 只燃火酒坛！
            const drunkCap = CM.hasWeapon(p, 'jade_rod') ? 7 : 5;
            if (p.schoolRelic && (h.comboChain >= 1 || (h.passive || 0) >= drunkCap) && s.zones.length < 26) {
              for (const dy of [-14, 14]) {
                const jp = { x: clamp(mid.x + (dy > 0 ? 8 : -8), 10, field.right - 8), y: clamp(mid.y + dy, field.top + 4, field.bottom - 4) };
                s.zones.push({ id: 'wineFire', area: { to: jp, radius: 16 * p.areaScale }, by: h.index, start: s.tick, gap: 25, count: 4, scale: dmgScale(power * .55), step: 0, rank });
              }
              this.emit('synergy', mid, '翠竹酒旗 · 燃火酒坛', '#f7b259');
            }
            break;
          }
          const twin = h.dragonReady || rank >= 5;
          h.dragonReady = false;
          const collided = [];
          const runDragon = (a, mult) => {
            this.emit('form', id, a);
            for (const e of s.enemies) {
              if (!live(e) || !contains(a, e)) continue;
              const pushed = displace(e, a.from, rank >= 5 ? 20 : 15);
              this.damage(e, dmgScale(power * mult), false, a.from);
              if (pushed && live(e)) {
                // 检查是否撞到其他敌人引发【龙震碰撞】
                const bump = s.enemies.find(f => live(f) && f !== e && dist(f, e) <= 13.5);
                if (bump) collided.push(e);
              }
            }
          };
          runDragon(area, twin ? 1.25 : 1);
          if (twin) {
            this.emit('synergy', area.from, '亢龙有悔 · 双龙', '#b9e98d');
            const ang = Math.atan2(area.to.y - area.from.y, area.to.x - area.from.x);
            const len = dist(area.from, area.to);
            runDragon({ from: area.from, to: along(area.from, ang + .16, len), radius: area.radius }, .75);
          }
          if (collided.length) {
            const collideMul = CM.hasWeapon(p, 'dragon_staff') ? 1.5 : .78;
            this.emit('synergy', pos(collided[0]), '龙震碰撞 ×' + collided.length, '#e9ff87');
            for (const c of collided.slice(0, 4)) {
              this.area(c, 15 * p.areaScale, dmgScale(power * collideMul), f => {
                if (!f.boss) f.stun = Math.max(f.stun, t + .7);
                if (rank >= 3) f.broken = Math.max(f.broken, t + 3);
              }, 'quake');
            }
          }
          break;
        }
        case 'hook': {
          const distant = school === 'dragon_spot';
          let pulled = 0;
          hit(power, e => {
            slow(e, 3);
            e.expose = Math.max(e.expose || 0, t + 4.2);
            if (rank >= 5 && !e.boss) e.stun = Math.max(e.stun, t + .6);
            if (e.boss || e.prop || (distant && (e.elite || e.cast))) return;
            pulled++;
            const point = distant ? along(area.to, pulled * 2.4, Math.min(5, pulled * 1.2)) : along(h, area.angle, Math.min(10, dist(h, e)));
            this.emit('form', 'tether', { from: pos(e), to: point });
            Object.assign(e, point); push(e, 0);
          });
          if (rank >= 3) this.addDrunk(h, 2);
          if (distant && pulled && p.schoolRelic) h.schoolEcho = { id: school, point: area.to, until: t + 4 };
          if (pulled >= 2) {
            h.cooldowns[0] = t;
            h.dragonReady = true;
            this.emit('synergy', pos(h), '擒龙蓄势 · 龙掌就绪', '#c8ff8c');
          }
          break;
        }
        case 'drunk': {
          if (skill.aimRange && dist(h, area.to) > .15) {
            const takeoff = pos(h);
            this.pose('dash', .29);
            this.emit('dash', takeoff, area.to, h.index);
            Object.assign(h, area.to);
            if (school === 'drunk_return') h.schoolEcho = { id: school, point: takeoff, until: t + 3 };
          }
          this.addDrunk(h, 2);
          h.invuln = Math.max(h.invuln, t + (rank >= 3 ? 2 : 1.5));
          h.fast = Math.max(h.fast, t + 3.6);
          hit(power, e => { if (rank >= 5) { burn(e, 2, t); slow(e, 2.5); } });
          break;
        }
        case 'whirl': {
          h.fast = Math.max(h.fast, t + 6);
          zone(rank >= 3 ? 4 : 3, 8, power * force);
          break;
        }

        // ========== 明教：5层圣火 + 火墙 + 炎刃风助火势 + 圣火燎原火龙卷 + 引爆不熄化身 ==========
        case 'flame': {
          const stacks = rank >= 3 ? 3 : 2;
          if (school === 'flame_lance' && area.to) {
            // 踏焰冲枪：顺枪锋长突留短火径，冲过火墙或焦土立即刷新踏风并引发爆燃！
            const startPt = pos(h), dest = pos(area.to);
            push(dest, 0);
            this.emit('dash', startPt, dest, h.index);
            Object.assign(h, dest);
            h.invuln = Math.max(h.invuln, t + .4);
            if (s.zones.length < 28) {
              s.zones.push({ id: 'wall', area: { from: startPt, to: pos(h), radius: 7.5 }, by: h.index, start: s.tick, gap: 28, count: 3, scale: dmgScale(power * .48), step: 0, rank });
            }
            const crossedFire = s.zones.some(z => (z.id === 'wall' || z.id === 'flameSea') && areasOverlap(area, z.area));
            let pierced = 0;
            hit(power * 1.18, e => {
              pierced++;
              burn(e, 4, t, stacks);
              this.tryElementFusion(e, 'fire');
            });
            if (p.schoolRelic && pierced > 0) this.gain(pierced * 4);
            if (crossedFire) {
              h.dashAt = t;
              this.emit('synergy', pos(h), '踏焰爆燃 · 踏风就绪', '#ff9165');
              this.area(h, 22 * p.areaScale, dmgScale(power * 1.1), e => burn(e, 4, t, 2), 'ignite', true);
            }
            break;
          }
          const hitWall = s.zones.find(z => z.id === 'wall' && areasOverlap(area, z.area));
          hit(power, e => { burn(e, 3.5, t, stacks); this.tryElementFusion(e, 'fire'); });
          if (rank >= 5) hit(power * .7, e => burn(e, 3, t, 1));
          if (hitWall) {
            const windMul = CM.hasWeapon(p, 'sacred_order') ? 1.45 : 1.15;
            const atBothEnds = hitWall.transverse && p.schoolStyle?.id === 'cross_wall' && p.schoolRelic;
            const centers = atBothEnds ? [hitWall.area.from, hitWall.area.to] : [along(hitWall.area.pivot || hitWall.area.to, area.angle, 14)];
            const seaR = 20 * p.areaScale * windMul * (atBothEnds ? .8 : 1);
            for (const point of centers) {
              const seaCenter = pos(point);
              push(seaCenter, 0);
              s.zones.push({ id: 'flameSea', area: { to: seaCenter, radius: seaR }, by: h.index, start: s.tick, gap: 25, count: 4, scale: dmgScale(power * .55), step: 0, rank });
              this.area(seaCenter, seaR, dmgScale(power * .95), e => burn(e, 4, t, 2), 'ignite', true);
            }
            this.emit('synergy', pos(hitWall.area.pivot || hitWall.area.to), atBothEnds ? '并炉炬芯 · 两端起火' : '风助火势 · 火海蔓延', '#ff8234');
          }
          break;
        }
        case 'wall': {
          const wallCount = 4 + (CM.hasWeapon(p, 'sacred_order') ? 2 : 0);
          const transverse = school === 'cross_wall';
          const walls = areas.slice();
          if (!transverse && rank >= 5) {
            const ang = Math.atan2(area.to.y - area.from.y, area.to.x - area.from.x);
            const len = dist(area.from, area.to);
            walls.push({ from: pos(h), to: along(h, ang + .35, len), radius: area.radius });
          }
          for (const [i, wall] of walls.entries()) {
            const wallArea = { ...wall, radius: wall.radius * (!transverse && rank >= 3 ? 1.25 : 1) };
            const z = { id: 'wall', area: wallArea, by: h.index, start: s.tick, gap: 30, count: wallCount,
              scale: dmgScale(power * (i ? .85 : 1)), step: 0, rank, transverse: transverse && i === 0 };
            s.zones.push(z);
            this.pulse(z);
          }
          break;
        }
        case 'fuse': {
          h.charged = true;
          const saber = CM.hasWeapon(p, 'dragon_saber');
          let detonated = 0;
          let last = null;
          hit(e => {
            const stacks = e.burn > 0 ? Math.max(1, e.burnStacks || 1) : 0;
            return (power + stacks * .55 + (e.burn || 0) * .35) * (saber ? 1.6 : 1);
          }, e => {
            if (e.burn > 0) {
              detonated++;
              if (school === 'fuse_line' && (!last || dist(area.from, e) > dist(area.from, last))) last = pos(e);
              this.emit('form', 'ignite', { to: pos(e), radius: 12 * p.areaScale });
              // 引爆不再灭绝余火：至少保留 1 层（屠龙刀保留 2 层），维持灼烧循环！
              e.burn = Math.max(2, Math.floor(e.burn * .5));
              e.burnStacks = saber ? Math.min(2, e.burnStacks || 1) : 1;
            }
            if (rank >= 5) burn(e, 4, t, 3);
          }, true, saber);
          if (last) this.passFlame(area, last, power, rank, p.schoolRelic);
          // 燃尽一面火墙换取逆向扫过的回火，落点内的敌人已承受主爆。
          const wallIndex = this.isManual(h) ? s.zones.findIndex(z =>
            z.id === 'wall' && z.by === h.index && s.tick < z.start + z.gap * z.count && areasOverlap(area, z.area)) : -1;
          if (wallIndex >= 0) {
            const [wall] = s.zones.splice(wallIndex, 1);
            const sweep = { from: wall.area.to, to: wall.area.from, radius: wall.area.radius };
            this.emit('form', 'blaze', sweep);
            this.emit('synergy', sweep.from, '回火沿墙', '#ffb067');
            for (const e of s.enemies) {
              if (!live(e) || contains(area, e) || !contains(sweep, e)) continue;
              const stacks = e.burn > 0 ? e.burnStacks || 1 : 0;
              if (stacks) detonated++;
              burn(e, 3.5, t, 2);
              this.damage(e, dmgScale(power * 1.15 + stacks * .4), true, sweep.from);
            }
          }
          if (detonated > 0) {
            h.fireAvatar = Math.max(h.fireAvatar || 0, t + 4.5);
            if (rank >= 3) h.fast = Math.max(h.fast, t + 4);
            this.heal(p.max * Math.min(.18, detonated * .03));
            h.cooldowns[0] = Math.max(t, h.cooldowns[0] - Math.min(3, detonated * .8));
            this.gain(Math.min(24, detonated * 5));
            this.emit('synergy', pos(h), '圣火化身 ×' + detonated, '#ff9134');
          }
          break;
        }
        case 'inferno': {
          hit(power * force, e => burn(e, 5, t, 4));
          // 扫过火墙引发火龙卷连环爆燃
          const walls = s.zones.filter(z => z.id === 'wall' && areas.some(a => areasOverlap(a, z.area)));
          for (const wZone of walls) {
            const mid = { x: (wZone.area.from.x + wZone.area.to.x) / 2, y: (wZone.area.from.y + wZone.area.to.y) / 2 };
            this.emit('synergy', mid, '火墙爆燃 · 火龙卷', '#ff6423');
            this.area(mid, 28 * p.areaScale, dmgScale(power * force * 1.15), e => burn(e, 5, t, 5), 'ignite', true);
          }
          if (rank >= 5) {
            for (const a of areas) this.area(a.to, 18 * p.areaScale, dmgScale(power * force * .5), e => burn(e, 4, t, 2), 'ignite');
          }
          break;
        }
      }
      this.finishSweep(area.from || area.to, this.hero.color, kills);
      return true;
    }
    petalRelay(area, linked) {
      const s = this.s, t = this.time;
      const marked = e => e.lotusMark > 0 && e.lotusMarkEnd > t;
      const seed = s.enemies.filter(e => live(e) && marked(e) && (e.bloomCd || 0) <= t && contains(area, e))
        .sort((a, b) => b.lotusMark - a.lotusMark || dist(a, area.to) - dist(b, area.to))[0];
      if (!seed) return;
      const hops = Math.min(3, seed.lotusMark), seen = new Set([seed.id]);
      let point = pos(seed);
      this.triggerFlowerBloom(seed);
      for (let i = 0; i < hops; i++) {
        const next = s.enemies.filter(e => live(e) && !seen.has(e.id) && dist(e, point) <= 30)
          .sort((a, b) => dist(a, point) - dist(b, point))[0];
        if (!next) break;
        const bloom = linked && marked(next);
        this.emit('schoolTrail', point, pos(next), '#ff9ac8');
        this.addLotusMark(next, 1, !bloom);
        if (bloom) this.triggerFlowerBloom(next);
        seen.add(next.id);
        point = pos(next);
      }
    }
    drunkBack(to, power) {
      const h = this.h, t = this.time, from = pos(h), kills = this.s.kills;
      h.schoolEcho = null;
      this.pose('dash', .24);
      this.emit('dash', from, to, h.index);
      this.emit('technique', '醉影归步', to, h.index);
      Object.assign(h, to);
      h.nextCast = t + .5;
      h.facingUntil = t + .18;
      if (this.p.schoolRelic) {
        const sweep = { from, to, radius: 8 };
        this.emit('form', 'dragon', sweep);
        for (const e of this.s.enemies) if (live(e) && contains(sweep, e)) {
          e.expose = Math.max(e.expose || 0, t + 3.5);
          this.damage(e, power * .75, false, from);
        }
      }
      this.finishSweep(to, this.hero.color, kills);
      return true;
    }
    passFlame(area, point, power, rank, leavesAsh) {
      const s = this.s, t = this.time, direction = aim(area.from, area.to);
      const dx = Math.cos(direction), dy = Math.sin(direction);
      const next = s.enemies.filter(e => live(e) && !e.prop && !e.burn && dist(e, point) <= 32 &&
          (e.x - point.x) * dx + (e.y - point.y) * dy > 3)
        .sort((a, b) => dist(a, point) - dist(b, point))[0];
      if (!next) return;
      const to = pos(next);
      this.emit('schoolTrail', point, to, '#ff9559');
      burn(next, 4, t, 2);
      if (leavesAsh) {
        s.zones.push({ id: 'flameSea', area: { to, radius: Math.min(20, 12 * this.p.areaScale) },
          by: this.h.index, start: s.tick, gap: 25, count: 3, scale: power * .52, step: 0, rank });
      }
    }
    carryWheelMist(wheel) {
      const s = this.s;
      const mist = s.zones.find(z => z.id === 'mist' && z.by === wheel.by && z.start === wheel.mistStart && !z.echoMist && activeZone(z, s.tick));
      if (!mist) return;
      const from = mist.area.to, to = pos(wheel.area.to);
      mist.area.to = to;
      this.emit('schoolTrail', from, to, '#b6a1ed');
      this.emit('synergy', to, '借轮移雾', '#d8a0ff');
      if (wheel.mistTrail) {
        s.zones.push({ ...mist, area: { to: from, radius: mist.area.radius * .72 }, start: s.tick,
          step: 0, count: 2, scale: mist.scale * .65, echoMist: true });
      }
    }
    wheelSweep(z) {
      const tick = this.s.tick, h = this.h, p = this.p;
      if (z.guided && !z.returnTo && tick >= z.start + z.gap) z.returnTo = pos(h);
      if (!z.step && tick > z.start + z.gap) {
        z.step = 1;
        z.seen = [];
        if (z.carryMist && z.mistStart !== undefined) this.carryWheelMist(z);
        // 淬毒飞轮或 Lv.5 / 千机暴雨匣：折返瞬间绽放扇形穿刺毒刃！
        if (z.enhanced || z.rank >= 5 || CM.hasWeapon(p, 'stormbox')) {
          const ang = aim(z.area.to, z.returnTo || z.area.from);
          const fanArc = z.rank >= 5 ? .72 : .48;
          const fanArea = sector(z.area.to, ang, 38 * p.areaScale, fanArc);
          this.emit('form', 'needles', fanArea, 1);
          this.emit('synergy', pos(z.area.to), z.rank >= 5 ? '五叉毒轮' : '三叉毒刃', '#8efbe4');
          for (const e of this.s.enemies) {
            if (!live(e) || !contains(fanArea, e)) continue;
            this.poison(e, 2);
            this.damage(e, z.scale * 1.2, true, z.area.to);
          }
        }
      }
      const from = wheelPoint(z, tick - 1), to = wheelPoint(z, tick);
      if (z.carryMist && !z.step && z.mistStart === undefined) {
        const mist = this.s.zones.find(m => m.id === 'mist' && m.by === z.by && !m.echoMist && activeZone(m, tick) &&
          lineDist(from, to, m.area.to) <= m.area.radius + z.area.radius);
        if (mist) z.mistStart = mist.start;
      }
      // 飞行途中经过毒雾也能淬毒！
      if (!z.enhanced) {
        const mist = this.s.zones.find(m => m.id === 'mist' && dist(to, m.area.to) <= m.area.radius + z.area.radius);
        if (mist) {
          z.enhanced = true;
          z.area.radius *= 1.35;
          mist.count++;
          this.emit('synergy', pos(to), '淬毒飞轮', '#8efbe4');
        }
      }
      for (const e of this.s.enemies) {
        if (!live(e) || z.seen.includes(e.id) || lineDist(from, to, e) > z.area.radius) continue;
        z.seen.push(e.id);
        this.poison(e, z.enhanced ? 2 : 1);
        this.damage(e, z.scale * (z.enhanced ? 1.35 : 1), false, from);
      }
      // 飞轮返程接住时进入【连珠暗器】疾攻态！
      if (tick >= z.start + z.gap * 2 - (z.guided ? 0 : 1) && !z.caught) {
        z.caught = true;
        if (z.guided && (!live(h) || dist(h, to) > 16)) return;
        h.rapidUntil = Math.max(h.rapidUntil || 0, this.time + (z.rank >= 3 ? 4.2 : 3));
        if (z.guided) h.cooldowns[0] = Math.max(this.time, h.cooldowns[0] - 2);
        if (live(h) && z.wheelRelic && this.p.schoolStyle?.id === 'wheel_lance') {
          h.schoolEcho = { id: 'wheel_lance', point: pos(z.area.to), until: this.time + 4 };
          this.emit('synergy', h.schoolEcho.point, '回机轮轴 · 待发', '#d8a0ff');
        }
        this.emit('synergy', pos(h), z.guided ? '接轮 · 透骨调息缩短' : '连珠疾攻', '#d8a0ff');
      }
    }
    pulse(z) {
      const { id, area, scale } = z, t = this.time, step = z.step++;
      if (id === 'whirl') area.to = pos(this.h);
      if (id === 'bagua') {
        // 墨家奇门阵：每跳朝周围 3 名敌军射出穿透星刃，并给阵内队友持续加盾！
        this.emit('ring', pos(area.to), '#8cf0b8', area.radius);
        this.fireExtraShot('star', area.to, 3, scale * this.synPowerMul(), { color: '#8cf0b8' });
        for (const ally of this.s.team) if (live(ally) && dist(ally, area.to) <= area.radius) {
          this.protect(ally, .05);
        }
        return;
      }
      if (id === 'zenChain') {
        this.emit('form', 'blade', area);
        for (const ally of this.s.team) if (live(ally) && contains(area, ally)) {
          this.heal(this.stats[this.s.team.indexOf(ally)].max * .035, ally);
        }
        for (const e of this.s.enemies) if (live(e) && contains(area, e)) {
          e.slow = Math.max(e.slow, t + 1.4);
          burn(e, 2, t, 1);
          this.damage(e, scale, true, area.from);
        }
        return;
      }
      if (id === 'wineFire') {
        this.emit('form', 'ignite', area);
        for (const e of this.s.enemies) if (live(e) && contains(area, e)) {
          e.slow = Math.max(e.slow, t + 1.5);
          burn(e, 2.5, t, 1);
          this.damage(e, scale, true, area.to);
        }
        return;
      }
      if (id === 'rodWheel') {
        this.emit('form', 'dragon', area);
        for (const e of this.s.enemies) if (live(e) && contains(area, e)) {
          e.expose = Math.max(e.expose || 0, t + 3);
          this.damage(e, scale, false, area.from);
        }
        return;
      }
      this.emit('form', id, { ...area }, step);
      if (id === 'mist' && z.mineRelic) {
        // 暴雨机括（唐门影梭毒阵遗物）：毒雾每跳朝最靠近城门的 2 名敌人射追踪穿甲毒针
        const nearGate = this.s.enemies.filter(live).sort(closest).slice(0, 2);
        for (const target of nearGate) if (this.s.shots.length < 76) {
          this.shoot('dart', area.to, target, 1.05, { pure: true, bend: 4 });
        }
      }
      if (id === 'spring') {
        const healPct = this.skillInfo(2, this.h).heal / 100;
        const speedBoost = CM.hasWeapon(this.p, 'jadeflute') ? .9 : .45;
        this.s.team.forEach((ally, i) => {
          if (!live(ally) || !contains(area, ally)) return;
          this.heal(this.stats[i].max * healPct, ally);
          // 甘露莲池急流：缩短池中队友全部小技能冷却并给短时疾攻
          for (let k = 0; k < 3; k++) ally.cooldowns[k] = Math.max(t, ally.cooldowns[k] - speedBoost);
          ally.fast = Math.max(ally.fast || 0, t + 1.1);
        });
        if (z.petalShot) {
          const foe = this.s.enemies.find(e => live(e) && dist(e, area.to) <= area.radius + 28);
          if (foe) this.shoot('petal', area.to, foe, .95, { addLotus: true });
        }
      }
      for (const e of this.s.enemies) {
        if (!live(e) || !contains(area, e)) continue;
        if (id === 'prisonField') {
          if (z.rank >= 3 || z.frostArray) e.slow = Math.max(e.slow, t + 1.2);
          this.damage(e, scale, false, area.to);
          continue;
        }
        if (id === 'array' && !step) e.root = Math.max(e.root, t + (e.boss ? .5 : 1));
        if (id === 'mist') e.slow = Math.max(e.slow, t + (z.rank >= 3 ? 1.8 : 1.3));
        if (id === 'needles' || id === 'mist') this.poison(e, z.doublePoison ? 2 : 1);
        if (id === 'needles' && e.poison >= 3) {
          this.emit('venom', pos(e), 12 * this.p.areaScale);
          this.damage(e, scale * .55, true, area.to, -1, z.rank >= 5);
        }
        if (id === 'spring') this.addLotusMark(e, 1);
        if (id === 'wall' || id === 'flameSea') {
          burn(e, 2.5, t, 1);
          this.tryElementFusion(e, 'fire');
          if (id === 'wall' && z.rank >= 3) e.broken = Math.max(e.broken, t + 2);
          if (z.transverse && !e.boss && !e.elite) e.slow = Math.max(e.slow, t + 1);
        }
        if (id === 'whirl') {
          if ((e.expose || 0) > t) this.damage(e, scale * .45, false, area.to, -1, true);
          if (step === z.count - 1) displace(e, area.to, 16);
        }
        const taie = id === 'array' && z.taie && (e.boss || e.elite) ? Math.min(2.2, (e.max - e.hp) / e.max * 2.5) : 0;
        this.damage(e, scale + taie, id === 'mist' || id === 'wall' || id === 'flameSea', area.from || area.to, -1, id === 'needles' && z.rank >= 5);
      }
      if (id === 'whirl' && (step === z.count - 1 || z.rank >= 5)) {
        const foe = this.s.enemies.find(live);
        if (foe) this.thrust(aim(this.h, foe), 55 * this.p.areaScale, 8 * this.p.areaScale, scale * (step === z.count - 1 ? 1.35 : .7), 'dragon');
      }
    }
    // 升级版连招 AI：懂得按各门派最佳技能组合顺序衔接出招！
    autoCast() {
      const s = this.s, h = this.h, id = this.hero.id;
      if (this.time < (h.nextCast || 0) || h.strikeAt) return;
      if (h.cooldowns.every(due => due > this.time) && !this.canCast(3) && !this.canCast(2)) return;
      const range = this.hero.skills.reduce((max, _, slot) => Math.max(max, this.skillInfo(slot, h).reach), 60);
      const near = s.enemies.filter(e => live(e) && dist(e, h) <= range);
      const hurt = s.team.some((a, i) => live(a) && a.hp < this.stats[i].max * .72);
      const style = this.p.schoolStyle?.id;
      if (!near.length && !(hurt && (id === 'emei' || style === 'guardian_bell')) &&
          !['array_yin', 'sword_return', 'wheel_lance', 'dragon_spot'].includes(style)) return;
      const danger = near.some(e => e.elite || e.boss);
      // 门派定制连招优先级
      const comboOrders = {
        wudang: [1, 3, 0, 2],  // 先 S 剑牢留地脉 -> E 七截共鸣 / A 剑气分光 -> D 两仪引爆刷冷
        shaolin: [1, 0, 2, 3], // 先 S 护阵嘲讽 -> A 伏虎破甲 -> D 狮吼共振 -> E 神掌金莲
        tang: [1, 2, 0, 3],    // 先 S 毒雾 -> D 飞轮穿雾淬毒 -> A 透骨扩毒 -> E 暴雨绽放
        emei: [2, 0, 1, 3],    // 先 D 甘露莲池 -> A 拂花入池花绽 -> S 莲心引爆 -> E 佛光全池
        beggar: [1, 0, 2, 3],  // 先 S 擒龙聚怪刷A -> A 亢龙连撞 -> D 醉步刷冷 -> E 无狗收割
        spear: [1, 0, 3, 2],   // 先 S 火墙 -> A 炎刃风助火海 -> E 燎原火龙卷 -> D 引爆化身
      };
      const order = comboOrders[id] || [3, 1, 2, 0];
      for (const slot of order) {
        if (!this.canCast(slot)) continue;
        const spec = this.skillInfo(slot, h);
        const sid = spec.id;
        if (spec.backStep) {
          if (near.some(e => dist(h, e) <= 13) && !near.some(e => dist(spec.anchor, e) <= 13)) return this.cast(slot);
          continue;
        }
        if (spec.school === 'guardian_bell' && (hurt || near.some(e => dist(h, e) <= spec.reach))) return this.cast(slot);
        if (spec.school === 'moving_spring' && hurt) return this.cast(slot);
        if (sid === 'heal') {
          const hasMarks = near.some(e => (e.lotusMark || 0) >= 2);
          if (!hurt && !hasMarks) continue;
        } else if (!(sid === 'lotus' && (hurt || s.oil < balance.oil * .75))) {
          if (slot === 3 && !danger && near.length < 4) continue;
          if (sid === 'fuse' && !near.some(e => e.burn > 0 && dist(e, h) <= spec.reach)) continue;
          if (sid === 'yin' && !spec.anchor && !near.some(e => dist(e, h) <= spec.reach && (e.swordMark > 0 || dist(e, h) <= 18))) continue;
          const areas = this.aimSkill(slot, null, spec);
          const nearby = spec.source || spec.anchor || spec.shape === 'ally' || spec.school === 'cross_wall' ? s.enemies.filter(live) : near;
          const group = nearby.filter(e => areas.some(a => contains(a, e)));
          if (!group.length || (sid === 'taunt' && group.length < 2 && !danger)) continue;
        }
        return this.cast(slot);
      }
    }
    pose(action, span) {
      const pose = action === 'swing' ? this.time : this.time - span * CONTACT;
      Object.assign(this.h, { action, span, pose, strikeAt: 0 });
      if (action !== 'swing') this.h.ready = Math.max(this.h.ready, this.time + span * .62);
    }
    prepare() {
      const h = this.h, p = this.p, s = this.s, t = this.time;
      let speedMul = h.fast > t ? .58 : 1;
      if (this.hero.id === 'tang' && (h.rapidUntil || 0) > t) speedMul *= .62;
      if (this.hero.id === 'beggar' && (h.passive || 0) > 0) speedMul *= Math.max(.55, 1 - h.passive * .06);
      if (this.hero.id === 'spear' && (h.fireAvatar || 0) > t) speedMul *= .76;
      if ((s.wineBoostUntil || 0) > t) speedMul *= .68;
      if ((h.windFlowUntil || 0) > t) speedMul *= p.gearMythic ? .76 : .83;
      if ((s.barrageBuffUntil || 0) > t && s.barrageBuffStacks) speedMul *= 1 / (1 + s.barrageBuffStacks * .15);
      if (p.keystone === 'blood_asura') {
        const lostPct = Math.max(0, Math.min(95, (1 - h.hp / Math.max(1, p.max)) * 100));
        speedMul *= 1 / (1 + lostPct * .009);
      }
      const period = Math.max(.12, p.period * speedMul);
      const ticks = clamp(Math.round(period * 9), 2, 4);
      this.pose('swing', ticks * STEP / CONTACT);
      h.strikeAt = this.s.tick + ticks;
      h.ready = t + period;
    }
    shoot(type, from, e, scale, options = {}) {
      const s = this.s, start = s.tick;
      const flight = type === 'dart' || type === 'coin' ? 5 : type === 'petal' ? 7 : 6;
      if (!options.hops || from === this.h) {
        this.emit('launch', pos(from), pos(e), this.h.index, type);
      }
      // 子母连环镖：所有初次发出的投射物额外弹跳 +1 次！
      const extraHop = !options.bounced && this.relicCount('ricochet_pin') ? 1 : 0;
      const hops = (options.hops || 0) + extraHop;
      s.shots.push({
        type, by: this.h.index, target: e.id, from: pos(from), to: pos(e), scale,
        start, end: start + flight + (options.delay || 0), bend: 0, seen: [], ...options, hops,
      });
    }
    landShot(shot, e) {
      const h = this.h, t = this.time, point = pos(e), kills = this.s.kills;
      const { type, scale, from } = shot;
      this.emit('strike', from, point, h.index);
      if (!e.boss && !e.cast && !e.prop) {
        push(e, (from.x <= e.x ? 1 : -1) * (type === 'petal' ? 2.5 : type === 'sword' || type === 'star' ? 2.2 : 1.5));
      }
      const meta = { basic: !!shot.basic, extraShot: ['star', 'coin', 'orb'].includes(type) || !!shot.extraShot };
      if (type === 'sword') {
        if (shot.addMark || shot.cold) this.addSwordMark(e, 1);
        if (shot.cold) {
          this.shatter(point);
          e.slow = Math.max(e.slow, t + 2.3);
          if (shot.ice) e.root = Math.max(e.root, t + (e.boss ? .9 : 1.8));
          if (shot.winter) this.area(point, 24 * this.p.areaScale, 3, f => { f.root = Math.max(f.root, t + (f.boss ? .7 : 1.5)); }, 'prison');
          this.tryElementFusion(e, 'ice');
        }
        const markedBonus = shot.mark && (e.hp <= e.max / 2 || (e.swordMark || 0) >= 2) ? 1.6 : 1;
        this.damage(e, scale * markedBonus, shot.pure, from, -1, false, meta);
      } else if (type === 'dart') {
        this.poison(e, 1);
        const cap = CM.hasWeapon(this.p, 'peacock') ? 7 : 5;
        if (shot.detonate && e.poison >= Math.min(3, cap)) {
          e.poison = 0;
          const r = 14 * this.p.areaScale * (CM.hasWeapon(this.p, 'peacock') ? 1.35 : 1);
          this.emit('venom', point, r);
          h.rapidUntil = Math.max(h.rapidUntil || 0, t + 2.2);
          this.damage(e, 4.2, true, from, -1, false, meta);
        }
        this.damage(e, scale, !!shot.pure, from, -1, false, meta);
      } else if (type === 'star' || type === 'coin' || type === 'orb') {
        if (shot.addLotus) this.addLotusMark(e, 1);
        this.damage(e, scale, true, from, -1, false, meta);
        // 万剑弹幕 4 件：追踪星刃命中分裂为 2 道折返星刃！
        if (type === 'star' && shot.splitStar && this.s.shots.length < 72) {
          const splits = this.s.enemies.filter(f => live(f) && f !== e && dist(f, e) <= 38).slice(0, 2);
          for (const f of splits) this.shoot('star', e, f, scale * .68, { bounced: true, splitStar: false, extraShot: true, color: '#7ce8ff' });
        }
      } else {
        if (shot.addLotus) this.addLotusMark(e, 1);
        if (shot.mirror) this.emit('form', 'flurry', sector(point, aim(from, e), 14 * this.p.areaScale, 1.1));
        this.damage(e, scale, false, from, -1, false, meta);
      }
      if (shot.hops && this.s.shots.length < 76) {
        const seen = [...shot.seen, e.id];
        const next = this.s.enemies.filter(f => live(f) && !seen.includes(f.id) && dist(f, e) <= 32 * this.p.areaScale)
          .sort((a, b) => dist(a, e) - dist(b, e))[0];
        if (next) {
          const hopMul = this.relicCount('ricochet_pin') ? 1.15 : (type === 'dart' ? .7 : 1);
          this.shoot(type, e, next, scale * hopMul, {
            seen, hops: shot.hops - 1, bounced: true, bend: -shot.bend, detonate: shot.detonate,
            mirror: shot.mirror, addLotus: shot.addLotus, pure: shot.pure, color: shot.color, extraShot: meta.extraShot,
          });
        }
      }
      if (shot.splash) this.splash(point);
      this.finishSweep(point, this.hero.color, kills);
    }
    ongoing() {
      const s = this.s;
      for (const zone of s.zones) {
        if (zone.follow !== undefined) {
          const ally = s.team.find(h => h.index === zone.follow);
          if (live(ally)) zone.area.to = pos(ally);
        }
        if (zone.step >= zone.count || s.tick < zone.start + zone.step * zone.gap) continue;
        const owner = s.team.find(h => h.index === zone.by);
        if (zone.id === 'whirl' && !live(owner)) { zone.step = zone.count; continue; }
        this.as(owner, () => {
          const kills = s.kills;
          if (zone.id === 'wheel') this.wheelSweep(zone);
          else this.pulse(zone);
          this.finishSweep(zone.area.from || zone.area.to, this.hero.color, kills);
        });
      }
      s.zones = s.zones.filter(z => s.tick < z.start + z.gap * z.count);
      if (!s.shots.length) return;
      const shots = s.shots;
      s.shots = [];
      for (const shot of shots) {
        let e = s.enemies.find(f => f.id === shot.target && live(f));
        if (!e) e = s.enemies.find(f => live(f) && !shot.seen.includes(f.id) && dist(f, shot.to) < 18);
        if (!e) continue;
        shot.target = e.id; shot.to = pos(e);
        if (s.tick < shot.end) s.shots.push(shot);
        else this.as(s.team.find(h => h.index === shot.by), () => this.landShot(shot, e));
      }
    }
    splash(point) {
      const s = this.s, reach = 14 + this.radiusBonus * .8;
      const prime = this.duo?.id === 'fire' && this.together && this.hero.id === 'tang' && (s.fire || this.time >= s.linkAt);
      for (const e of s.enemies) {
        if (!e.light || !live(e) || e.hitTick === s.tick || dist(point, e) >= reach) continue;
        if (prime) { this.poison(e, 1); continue; }
        if (s.fire && dist(e, s.fire.origin) <= 34 + this.radiusBonus) continue;
        this.damage(e, .62, true, point);
      }
    }
    attack(target) {
      const s = this.s, h = this.h, p = this.p, t = this.time;
      const start = pos(target), kills = s.kills, angle = aim(h, target);
      h.swings++;
      this.gain(balance.attackQi);
      const others = () => s.enemies.filter(e => live(e) && e !== target && dist(e, target) <= 30 * p.areaScale && dist(e, h) <= p.range + 8)
        .sort((a, b) => dist(a, target) - dist(b, target));
      switch (this.hero.id) {
        case 'wudang': {
          const emp = h.empowered;
          h.empowered = false;
          for (let i = 0; i < (p.united ? 1 : 3); i++) {
            this.shoot('sword', h, target, (p.united ? 5 : 1) * (p.comet ? .8 : 1) * (emp ? 1.35 : 1), {
              bend: p.united ? 0 : [0, -10, 10][i], delay: i * 2, pure: !!p.united || emp, mark: !!p.swordMark,
              addMark: emp || (!i && h.swings % 3 === 0), basic: true,
              cold: !i && h.swings % 3 === 0, ice: !!p.ice, winter: !!p.winter, splash: !i,
            });
          }
          if (p.comet) for (const e of others().slice(0, 4)) this.shoot('sword', h, e, 2, { bend: -5 });
          break;
        }
        case 'shaolin': {
          this.addZen(h, 8);
          const quake = h.swings % (p.roar ? 2 : 3) === 0;
          if (quake && h.bell) this.toll(h, h.bell);
          const radius = (p.range + 6) * (quake && p.quake ? 1.5 : 1) * (CM.hasWeapon(p, 'dharma') ? 1.2 : 1);
          const power = (p.bastion ? 1 + 3 * p.def / p.atk : 1) * (quake ? p.roar ? 2.6 : 1.3 : p.roar ? .75 : 1);
          if (quake) {
            let hits = 0;
            this.area(h, radius, power, e => {
              hits++;
              e.broken = Math.max(e.broken, t + 3.2);
              if (p.quake && !e.boss) e.stun = Math.max(e.stun, t + 1.2);
              displace(e, h, 6);
            }, 'quake');
            if (hits >= 2) this.emit('slashMulti', pos(h), this.hero.color, hits, 'shaolin', angle, radius);
          } else {
            const arc = sector(h, angle, radius, 1.32);
            this.emit('form', 'swing', arc, h.swings % 2 ? 1 : -1);
            let hits = 0;
            for (const e of s.enemies) if (live(e) && contains(arc, e)) {
              hits++;
              displace(e, h, 3.2);
              this.damage(e, power, false, h, -1, false, { basic: true });
            }
            if (hits >= 2) this.emit('slashMulti', pos(h), this.hero.color, hits, 'shaolin', angle, radius);
          }
          this.splash(start);
          break;
        }
        case 'tang': {
          const extraCount = (p.fork ? 2 : 0) + (CM.hasWeapon(p, 'stormbox') && h.swings % 2 === 0 ? 1 : 0) + ((h.rapidUntil || 0) > t ? 1 : 0);
          const extra = extraCount ? others().slice(0, extraCount) : [];
          for (const e of [target, ...extra]) this.shoot('dart', h, e, p.plague ? .8 : 1, {
            detonate: !!p.detonate, hops: e === target && h.swings % 3 === 0 ? 1 : 0, basic: true,
            splash: e === target, bend: e === target ? 2 : -4, seen: e === target ? extra.map(f => f.id) : [],
          });
          break;
        }
        case 'emei': {
          this.shoot('petal', h, target, p.mirror ? 1.65 : 1, {
            hops: p.petals ? 4 : 1, bend: 9, mirror: !!p.mirror, splash: true, basic: true, addLotus: !!p.petals || h.swings % 2 === 0,
          });
          if (h.swings % (p.lotus ? 2 : 4) === 0) {
            const heal = p.max * (p.mirror ? .04 : .08) * (CM.hasWeapon(p, 'sunwheel') ? 1.3 : 1), ally = this.weakest(h);
            this.heal(heal);
            if (p.lotus) this.addLotusMark(target, 1);
            if (ally && (this.duo?.id !== 'bell' || ally !== this.bySchool('shaolin'))) {
              this.heal(heal * .6, ally);
              this.emit('form', 'heal', { to: pos(ally), radius: 9 });
            }
            this.shareHeal(heal);
            this.emit('text', pos(h), '花息', '#a0ffca');
            if (p.bloom) this.area(h, 34 * p.areaScale, p.max * .15 / p.atk, null, 'lotus');
          }
          break;
        }
        case 'beggar': {
          // 醉步疾攻期间普攻猛刷擒龙与龙掌冷却！
          if (h.fast > t) {
            h.cooldowns[0] = Math.max(t, h.cooldowns[0] - .45);
            h.cooldowns[1] = Math.max(t, h.cooldowns[1] - .45);
          }
          const side = h.swings % 2 ? 1 : -1;
          const sweepR = p.range + (p.sweep ? 12 : 6);
          const arc = sector(h, angle + side * .22, sweepR, 1.24);
          this.emit('form', 'sweep', arc, side);
          const nearFoes = s.enemies.filter(e => live(e) && e !== target && contains(arc, e));
          const targets = [target, ...nearFoes.slice(0, p.sweep ? 9 : 5)];
          for (const e of targets) {
            if (e.root > t) this.shatter(pos(e));
            displace(e, h, 3.6);
            this.damage(e, p.snare && (e.slow > t || (e.expose || 0) > t) ? 1.65 : 1, false, h, -1, false, { basic: true });
            e.slow = Math.max(e.slow, t + 2);
          }
          if (targets.length >= 2) this.emit('slashMulti', pos(h), this.hero.color, targets.length, 'beggar', angle, sweepR);
          if (p.dragon && h.swings % 4 === 0) this.thrust(angle, 130 * p.areaScale, 11 * p.areaScale, 4, 'dragon');
          this.splash(start);
          break;
        }
        case 'spear': {
          const charged = h.charged || (h.fireAvatar || 0) > t || h.swings % (p.fury ? 3 : 4) === 0;
          h.charged = false;
          const length = (p.range + 11) * (charged ? 1.75 : 1) * (CM.hasWeapon(p, 'crimson_spear') && charged ? 1.3 : 1);
          const width = (p.execution ? 5.2 : 9.2) * p.areaScale;
          const power = (charged ? p.execution ? 3.5 : 2 : 1) * (p.inferno ? .8 : 1);
          const slashAngle = this.firingAngle(target, length, width);
          this.thrust(slashAngle, length, width, power, charged ? 'blaze' : 'thrust', charged && p.ember, charged && p.execution, true);
          this.splash(start);
          break;
        }
      }
      if (s.books[1] && h.swings % 3 === 0) this.chaseSwords();
      // 装备【剑雨】：每 3 次普攻追加 2/3 柄追踪飞剑
      if (p.gearEffect === 'sword_rain' && h.swings % 3 === 0) {
        this.fireExtraShot('star', h, p.gearMythic ? 3 : 2, .92, { color: '#7ce8ff' });
      }
      // 遗物【万剑归宗匣】：全队每累计 6 次普攻自动齐射 4 柄追踪飞剑！
      if (this.relicCount('sword_box')) {
        s.swordBoxSwings = (s.swordBoxSwings || 0) + 1;
        if (s.swordBoxSwings >= 6) {
          s.swordBoxSwings = 0;
          this.fireExtraShot('star', h, 4, 1.05 * this.synPowerMul(), { color: '#7ce8ff', splitStar: this.synTier('barrage') >= 2 });
        }
      }
      this.finishSweep(start, this.hero.color, kills);
      this.emit('sfx', 'attack', this.hero.id, h.swings);
    }
    thrust(angle, length, radius, scale, form, ignite = false, forceCrit = false, basic = false) {
      const area = { from: pos(this.h), to: along(this.h, angle, length), radius };
      this.emit('form', form, area);
      let hits = 0;
      for (const e of this.s.enemies) if (live(e) && contains(area, e)) {
        hits++;
        if (ignite) burn(e, 3, this.time, 2);
        displace(e, this.h, form === 'blaze' || form === 'dragon' ? 5.6 : 3.2);
        this.damage(e, scale, false, this.h, -1, forceCrit, basic ? { basic: true } : null);
      }
      if (hits >= 2) this.emit('slashMulti', pos(this.h), this.hero.color, hits, this.hero.id, angle, length);
    }
    clearSummons(chief) {
      for (const e of this.s.enemies) if (e.owner === chief.id) e.hp = 0;
    }
    summon(chief, prop, at) {
      if (this.s.enemies.length >= 96) return;
      const kind = prop === 'flag' ? 5 : 9;
      const hp = Math.ceil(chief.max * (prop === 'flag' ? .17 : .09));
      this.s.enemies.push({
        id: ++this.s.serial, kind, ...at, prop, owner: chief.id, boss: false, elite: false,
        hp, max: hp, atk: chief.atk * .58, left: chief.left, walk: 0, ready: this.time + .7,
        cast: 0, root: 0, stun: 0, slow: 0, broken: 0, hurt: 0, poison: 0, poisonEnd: 0,
        burn: 0, burnStacks: 0, swordMark: 0, lotusMark: 0, expose: 0, swing: -1,
        expires: this.time + (prop === 'flag' ? 13 : 7),
      });
    }
    chiefRest(e) {
      return this.difficulty.rest * (1 - (phaseOf(e) - 1) * balance.phaseHaste / 100);
    }
    nextChiefMove(e) {
      return chiefMoves[e.kind - 5][(e.turn || 0) % 3];
    }
    charge(e, target, { move = this.nextChiefMove(e), strike = 1, chain = null, switched = false } = {}) {
      const s = this.s, t = this.time, stage = phaseOf(e);
      const { id, power } = move;
      if (strike === 1 && !chain) {
        e.turn = ((e.turn || 0) + 1) % 3;
        const tier = chiefTactics(this.difficulty.level);
        if (tier.follow && id === chiefChains[e.kind - 5].opener) {
          chain = { step: 1, total: stage >= tier.tripleAt ? 3 : 2 };
        }
      }
      const allies = s.team.filter(live);
      if (id === 'hunt' || id === 'leap') {
        target = allies.reduce((far, h) => dist(h, e) > dist(far, e) ? h : far, target);
      }
      e.left = target.x < e.x;
      const from = pos(e), to = pos(target), angle = aim(e, target);
      const circle = (at, radius, burnFlag = false) => ({ to: pos(at), radius, burn: burnFlag });
      const line = (a, b, radius) => dist(a, b) === 0 ? circle(b, radius) : { from: pos(a), to: pos(b), radius };
      const bound = p => ({ x: clamp(p.x, 0, field.right), y: clamp(p.y, field.top, field.bottom) });
      const side = (p, d) => bound({ x: p.x, y: p.y + d });
      const through = bound(along(to, angle, 12));
      const cross = () => [line(side(from, -23), to, 6), line(side(from, 23), to, 6)];
      let areas, land = null, swap = null, shadows = false;
      switch (id) {
        case 'banner': areas = [circle(to, 23)]; break;
        case 'sabre': case 'backhand':
          areas = [sector(e, angle, Math.max(dist(e, to) + 6, id === 'sabre' ? 43 : 34), id === 'sabre' ? 1.04 : 1.55)];
          break;
        case 'formation':
          areas = [-18, 0, 18].map(n => {
            const start = along(from, angle + Math.PI / 2, n);
            return line(start, along(start, angle, 103), 5);
          });
          break;
        case 'rush':
          areas = chain ? [line(from, through, 7), circle(through, 12)] : [line(from, through, 7)];
          land = through;
          break;
        case 'leap': areas = [circle(to, 21)]; land = to; break;
        case 'fissure': areas = [line(from, to, 7), circle(to, 19)]; break;
        case 'quake':
          if (dist(e, to) > 30) land = to;
          areas = [circle(land || from, 31)];
          break;
        case 'ring': areas = [{ ...circle(from, 61), inner: 16 }]; break;
        case 'rain': areas = [circle(to, 22, true), circle(side(to, to.y > 0 ? -30 : 30), 15, true)]; break;
        case 'arrows': areas = [-2, -1, 0, 1, 2].map(n => line(from, along(from, angle + n * .28, 102), 4)); break;
        case 'hunt': areas = chain ? [line(from, through, 4), circle(to, 12)] : [circle(to, 14)]; break;
        case 'cross': areas = cross(); shadows = true; break;
        case 'exchange': {
          const twin = s.enemies.find(u => live(u) && u.owner === e.id && u.prop === 'shade');
          land = twin ? pos(twin) : through;
          swap = twin?.id;
          areas = [line(from, land, 9), circle(land, 16)];
          break;
        }
        case 'marks': areas = (allies.length ? allies : [origin]).map(h => circle(h, 15)); break;
        case 'breach': areas = [line(from, through, 8)]; land = through; break;
        case 'blaze': areas = [circle(to, 19, true), circle(bound(along(to, angle, 31)), 13, true)]; break;
        case 'siege': areas = cross(); shadows = true; break;
      }
      if (e.kind === 10) {
        if (stage >= 2 && id !== 'blaze') areas.push(circle(side(to, to.y > 0 ? -22 : 22), 16, true));
        if (stage === 3 && id !== 'siege') {
          areas.push(line(side(from, from.y > 0 ? -26 : 26), to, 6));
          shadows = true;
        }
      }
      const repeated = id === 'rush' || id === 'hunt';
      const name = chain ? chainMoveName(move) : move.name + (repeated ? ' ' + strike + '/3' : '');
      const follow = chain && chain.step > 1;
      const length = follow ? Math.min(1.7, move.windup * .82) : strike > 1 ? 1.4 : move.windup;
      const ticks = Math.max(follow ? 33 : 24, Math.round(length * (1 - .07 * (stage - 1)) / STEP));
      e.intent = { id, name, areas, start: t, strike, power, land, stage, swap, shadows, aim: to };
      if (chain) e.intent.chain = { ...chain, switched };
      e.cast = (s.tick + ticks) * STEP;
      e.wind = 0;
      this.emit('charge');
    }
    resolveChief(e, target) {
      const s = this.s, t = this.time, attack = e.intent;
      const id = attack.id || ['banner', 'rush', 'quake', 'rain', 'cross', 'breach'][e.kind - 5];
      e.swing = t;
      e.cast = 0;
      e.intent = null;
      const changed = attack.stage > 0 && phaseOf(e) > attack.stage;
      e.castAt = t + (changed ? .8 : this.chiefRest(e));
      e.ready = t + foes[e.kind].period;
      this.emit('chiefStrike', attack.areas, e.kind, id);
      const alive = s.team.filter(live);
      const hit = p => attack.areas.some(area => contains(area, p));
      if (!alive.length && hit(origin)) this.hurt(e, e.atk * attack.power, null);
      for (const h of alive) {
        if (hit(h)) this.as(h, () => this.hitHero(e, e.atk * attack.power, true));
      }
      if (!live(e)) return;
      if (attack.land) {
        const twin = attack.swap && s.enemies.find(u => live(u) && u.owner === e.id && u.id === attack.swap);
        if (twin) Object.assign(twin, pos(e));
        Object.assign(e, attack.land);
        push(e, 0);
      }
      if (id === 'banner' && !s.enemies.some(unit => live(unit) && unit.owner === e.id)) {
        this.summon(e, 'flag', { x: clamp(e.x + 8, 3, field.right), y: clamp(e.y + 16, field.top, field.bottom) });
      }
      if (attack.shadows ?? (e.kind === 9 || attack.stage === 3)) {
        this.clearSummons(e);
        const landing = attack.aim || attack.areas.at(-1).to;
        for (const offset of [-18, 18]) {
          this.summon(e, 'shade', {
            x: clamp(landing.x + 16, 3, field.right),
            y: clamp(landing.y + offset, field.top, field.bottom),
          });
        }
      }
      for (const area of attack.areas) {
        if (area.burn) s.fires.push({ ...area, owner: e.id, next: t + .55, end: t + 3 });
      }
      if (attack.chain) {
        this.followChiefChain(e, attack);
      } else if ((id === 'rush' || id === 'hunt') && attack.strike < 3) {
        const move = chiefMoves[e.kind - 5].find(m => m.id === id);
        this.charge(e, live(target) ? target : s.team.find(live) || origin, { move, strike: attack.strike + 1 });
      }
    }
    followChiefChain(e, attack) {
      const { step, total } = attack.chain;
      if (step >= total) return;
      const pattern = chiefChains[e.kind - 5];
      const allies = this.s.team.filter(live);
      const nearest = allies.reduce((a, h) => !a || dist(e, h) < dist(e, a) ? h : a, null);
      const gap = nearest ? dist(e, nearest) : Infinity;
      let switched = false;
      if (step === 1 && nearest && chiefTactics(this.difficulty.level).adaptive) {
        if (pattern.near) switched = gap <= pattern.near;
        else if (pattern.far) switched = gap >= pattern.far;
        else switched = gap > pattern.spread * 1.4 || allies.some(h => dist(h, nearest) >= pattern.spread);
      }
      const useCounter = step === 2 ? attack.id === pattern.follow : switched;
      const id = useCounter ? pattern.counter : pattern.follow;
      const move = chiefMoves[e.kind - 5].find(m => m.id === id);
      this.charge(e, nearest || origin, { move, chain: { step: step + 1, total }, switched });
    }
    arrivals() {
      const s = this.s, t = this.time;
      while (s.voyages.length && s.voyages[0].start + balance.dockTime <= t) {
        const { no, options, rerolled, picksLeft = 1, paidRerolls = 0, boughtExtra = false } = s.voyages.shift();
        s.docked++;
        s.cargo.push({ no, options, rerolled, picksLeft, paidRerolls, boughtExtra, picked: [] });
        this.emit('boat', no);
      }
      if (!s.fires.length) return;
      s.fires = s.fires.filter(f => f.end > t && s.enemies.some(e => live(e) && e.id === f.owner));
      const burned = new Set();
      for (const fire of s.fires) {
        if (t < fire.next) continue;
        fire.next += .65;
        const owner = s.enemies.find(e => e.id === fire.owner);
        for (const h of s.team) {
          const key = owner.id + '-' + h.index;
          if (!live(owner) || !live(h) || burned.has(key) || !hazardContains(fire, h)) continue;
          burned.add(key);
          this.as(h, () => this.hitHero(owner, owner.atk * .42, true, true));
        }
      }
    }
    enemy(e, drums, flags = []) {
      const s = this.s, t = this.time, def = foes[e.kind];
      if (e.prop && t >= e.expires) { e.hp = 0; return; }
      if (e.poisonEnd <= t) e.poison = this.relicCount('gu_worm') && e.poison > 0 ? 1 : 0;
      if ((e.swordMarkEnd || 0) <= t) e.swordMark = 0;
      if ((e.lotusMarkEnd || 0) <= t) e.lotusMark = 0;
      const plagueFast = this.synTier('plaguefire') >= 1;
      if (e.poison && t >= e.poisonAt) {
        const owner = s.team.find(h => h.index === e.poisonBy) || s.team[0];
        e.poisonAt += plagueFast ? .52 : .75;
        if (owner) this.as(owner, () => {
          const wp = CM.hasWeapon(this.p, 'peacock') ? 1.4 : 1;
          const dotCrit = plagueFast && Math.random() < (this.p.crit + 10) / 100;
          this.damage(e, e.poison * (this.p.virulent ? .45 : .25) * wp, true, owner, -1, dotCrit, { extraShot: true });
        });
      }
      if (live(e) && e.burn && t >= (e.burnAt || 0)) {
        const owner = this.bySchool('spear') || s.team[0];
        e.burn = this.relicCount('gu_worm') ? Math.max(1, e.burn - 1) : Math.max(0, e.burn - 1);
        if (!e.burn) e.burnStacks = 0;
        e.burnAt = t + (plagueFast ? .7 : 1);
        if (owner) this.as(owner, () => {
          const stacks = Math.max(1, e.burnStacks || 1);
          const wp = CM.hasWeapon(this.p, 'sacred_order') ? 1.45 : 1;
          const dotCrit = plagueFast && Math.random() < (this.p.crit + 10) / 100;
          this.damage(e, (this.p.inferno ? 1.25 : .42) * (1 + (stacks - 1) * .28) * wp, true, owner, -1, dotCrit, { extraShot: true });
        });
      }
      if (!live(e) || e.stun > t) { e.wind = 0; return; }
      if (e.prop === 'flag') return;
      const rangeOfInterest = e.boss ? Infinity : Math.max(def.reach, def.aggro);
      const eligible = a => live(a) && dist(e, a) <= rangeOfInterest;
      const locked = e.wind && s.team.find(a => a.index === e.windTarget && eligible(a));
      const monk = !e.boss && s.team.find(a => eligible(a) && a.taunt > t && dist(a, e) <= this.skillInfo(1, a).reach);
      let h = locked || monk;
      if (!h) for (const a of s.team) if (eligible(a) && (!h || dist(e, a) < dist(e, h))) h = a;
      if (e.wind && e.windTarget !== h?.index) e.wind = 0;
      const target = h || origin;
      if (e.cast) {
        if (t >= e.cast) this.resolveChief(e, target);
        return;
      }
      e.left = target.x < e.x;
      if (e.boss && t >= e.castAt && dist(e, target) < 85) { this.charge(e, target); return; }
      const rallied = !e.boss && flags.some(f => live(f) && f.expires > t && dist(e, f) <= balance.flagRadius);
      const attackSpeed = rallied ? 1.45 : 1;
      const range = h ? def.reach : Math.max(10, def.reach);
      if (dist(e, target) > range + (e.wind ? 2 : .15)) {
        e.wind = 0;
        const haste = (drums && e.kind !== 4 ? 1.25 : 1) * (rallied ? 1.22 : 1);
        if (e.root <= t) move(e, target, STEP * def.speed * 1.8 * haste * this.difficulty.speed * (e.slow > t ? .48 : 1) * Math.min(1.65, 1 + t / 680), range - 1);
      } else if (e.wind && s.tick >= e.wind) {
        e.wind = 0;
        e.ready = t + def.period / attackSpeed;
        this.hurt(e, e.atk * (rallied ? 1.24 : 1), h);
      } else {
        const lead = e.boss ? 12 : 8;
        const impact = (s.tick + lead) * STEP;
        if (!e.wind && e.ready <= impact && (!e.boss || e.castAt > impact)) {
          e.wind = s.tick + lead;
          e.windTarget = h?.index;
        }
      }
    }
    // 战场三大工事运转、墨家机关流派傀儡与超载、以及城头火龙车/神机火雷/生息/瘟疫传染等流派节拍。
    stepFortifications() {
      const s = this.s, t = this.time;
      const lead = s.team[0];
      if (!lead) return;
      const siegeTier = this.synTier('siege');
      // 墨家机关 4 件：每 12 秒全工事进入 5 秒【超载狂轰】状态！
      if (siegeTier >= 2 && t >= (s.overdriveAt || 12)) {
        s.overdriveAt = t + 12;
        s.overdriveUntil = t + 5;
        this.procSynergy('siege');
        this.emit('synergy', { x: 42, y: 0 }, '墨家超载 · 狂轰5秒!', '#80e5b8');
      }
      const overdrive = siegeTier >= 2 && t < (s.overdriveUntil || 0);
      const bookFort = s.books[6] ? .14 * Math.sqrt(s.books[6]) : 0;
      const moziBoost = .18 * this.martialRank('mozi');
      const fortBoost = (1 + .35 * this.relicCount('dragon_banner') + (siegeTier >= 1 ? .25 : 0) + bookFort + moziBoost) * (overdrive ? 1.85 : 1);
      // 1. 悬赏军令状超时核验
      if (s.bounty && (t > s.bounty.deadline || !s.enemies.some(e => e.id === s.bounty.bossId && live(e)))) {
        if (t > s.bounty.deadline) this.emit('message', '军令状超时失利，押银未返');
        s.bounty = null;
      }
      // 聚宝铜盆：每 20 秒按存银 8% 产生红利（最高 +140 两）
      if (this.relicCount('treasure_basin') && t >= (s.interestAt || 20)) {
        s.interestAt = t + 20;
        const gain = Math.min(140, Math.max(12, Math.floor(s.gold * .08)));
        s.gold += gain;
        this.emit('synergy', pos(lead), '聚宝生息 +' + gain + '两', '#ffe052');
      }
      // 蛊王金蚕：每 3 秒自动传染 1 层毒火给附近未中毒者
      if (this.relicCount('gu_worm') && t >= (s.guSpreadAt || 3)) {
        s.guSpreadAt = t + 3;
        const sick = s.enemies.filter(e => live(e) && (e.poison > 0 || e.burn > 0));
        if (sick.length) {
          const src = sick[Math.floor(Math.random() * sick.length)];
          const fresh = s.enemies.filter(e => live(e) && e !== src && !e.poison && dist(e, src) <= 44).slice(0, 2);
          this.as(lead, () => {
            for (const f of fresh) {
              this.poison(f, 1);
              burn(f, 2.5, t, 1);
              this.emit('schoolTrail', pos(src), pos(f), '#c98cff');
            }
          });
        }
      }
      // 金钟反震 4 件：每 5 秒为全队补充 10% 护盾
      if (this.synTier('fortress') >= 2 && t >= (s.fortShieldAt || 5)) {
        s.fortShieldAt = t + 5;
        this.procSynergy('fortress');
        for (const ally of s.team) if (live(ally)) this.protect(ally, .1);
      }
      // 玄武重甲：每 4 秒将回血化盾，且每 2 秒带盾侠客震出冲击波
      if (this.relicCount('xuanwu_plate') && t >= (s.xuanwuAt || 4)) {
        s.xuanwuAt = t + 2;
        for (const [i, ally] of s.team.entries()) {
          if (!live(ally)) continue;
          if (Math.floor(t) % 4 === 0) this.protect(ally, .07);
          if (ally.shield > 0 || ally.bell > 0) {
            this.as(ally, () => this.area(ally, 18, .65 + this.stats[i].def * 1.2 / Math.max(1, this.stats[i].atk), null, 'roar', true));
          }
        }
      }
      // 墨家机关 2 件：旋转【墨家连弩傀儡】（自动发射穿透双箭）
      if (siegeTier >= 1 && t >= (s.turretAt || 0)) {
        const pt = { x: 42, y: -14 };
        const targets = s.enemies.filter(e => live(e) && dist(e, pt) <= 160).sort(closest).slice(0, overdrive ? 3 : 2);
        if (targets.length) {
          s.turretAt = t + (overdrive ? .68 : 1.25);
          this.procSynergy('siege');
          const scale = (1.1 + s.level * .06) * this.synPowerMul() * (overdrive ? 1.35 : 1);
          this.as(lead, () => {
            for (const target of targets) {
              this.emit('fortShot', pt, pos(target), overdrive ? 3 : 2);
              if (siegeTier >= 2) target.broken = Math.max(target.broken, t + 4);
              this.damage(target, scale, true, pt, -1, overdrive);
              this.qimenShock(target, pt, scale * .85);
            }
          });
        }
      }
      // 墨家机关图：每 4.5 秒发射 1 枚追踪【神机火雷】爆破敌群
      const anyFort = (s.forts?.barricade || 0) + (s.forts?.ballista || 0) + (s.forts?.censer || 0) > 0;
      if (this.relicCount('mohist_blueprint') && anyFort && t >= (s.mohistMineAt || 4.5)) {
        const target = s.enemies.find(live);
        if (target) {
          s.mohistMineAt = t + (overdrive ? 2.6 : 4.5);
          const pt = pos(target);
          this.as(lead, () => {
            this.emit('gadgetFx', 'bomb', pt, 19);
            this.area(pt, 19, 1.85 * this.synPowerMul(), e => {
              e.broken = Math.max(e.broken, t + 3);
              burn(e, 3, t, 2);
            }, 'ignite', true);
            this.qimenShock(target, pt, 1.35);
          });
        }
      }
      // 火龙出水车：每 5 秒从城头齐射 5 枚火龙火箭留焦土！
      if (this.relicCount('fire_cart') && t >= (s.fireCartAt || 5)) {
        const targets = s.enemies.filter(live).sort((a, b) => a.x - b.x).slice(0, 5);
        if (targets.length) {
          s.fireCartAt = t + (overdrive ? 3.2 : 5);
          this.as(lead, () => {
            for (const target of targets) {
              const pt = pos(target);
              this.emit('fortShot', { x: 8, y: 12 }, pt, 3);
              burn(target, 3.5, t, 2);
              this.damage(target, 1.35 * this.synPowerMul(), true, origin, -1, overdrive);
              this.tryElementFusion(target, 'fire');
              this.qimenShock(target, pt, 1.0);
            }
            if (s.zones.length < 28) {
              s.zones.push({ id: 'flameSea', area: { to: pos(targets[0]), radius: 16 }, by: lead.index, start: s.tick, gap: 28, count: 3, scale: .6, step: 0, rank: 1 });
            }
          });
        }
      }
      // 2. 扩建城灯：每秒自动回油 + 每 2 秒门前长明灯火灼烧近敌
      if ((s.lampLevel || 0) > 0) {
        if (s.tick % 30 === 0 && s.oil < this.maxOil) this.addOil(s.lampLevel * 1.5);
        if (s.tick % 60 === 0) {
          const nearGate = s.enemies.filter(e => live(e) && e.x <= 24);
          if (nearGate.length) {
            this.emit('ring', pos(origin), '#ffaa38', 24);
            this.as(lead, () => {
              for (const e of nearGate) {
                burn(e, 2, t, 1);
                this.damage(e, .55 * s.lampLevel, true, origin);
              }
            });
          }
        }
      }
      // 3. 火油拒马 (barricade)：减速 + 周期反刺破甲 + Lv2 灼烧 + Lv3 震火击退
      const bLv = s.forts?.barricade || 0;
      if (bLv > 0) {
        const def = CM.fortDefs[0], r = def.radius[bLv - 1], pt = { x: def.x, y: def.y };
        if (t >= (s.fortTimers.barricade || 0)) {
          s.fortTimers.barricade = t + 1 / fortBoost;
          const inside = s.enemies.filter(e => live(e) && dist(e, pt) <= r);
          if (inside.length) {
            const scale = (def.dps[bLv - 1] * fortBoost) / Math.max(1, this.stats[0].atk) * (1 + (s.level - 1) * .12);
            this.as(lead, () => {
              for (const e of inside) {
                e.slow = Math.max(e.slow, t + 1.3);
                e.broken = Math.max(e.broken, t + (siegeTier >= 2 ? 4 : 2));
                if (bLv >= 2 || overdrive) burn(e, 2.5, t, 1);
                if ((bLv >= 3 || overdrive) && s.tick % 90 === 0) displace(e, pt, 10);
                this.damage(e, scale, bLv >= 2, pt, -1, overdrive);
                if (siegeTier >= 2) this.qimenShock(e, pt, scale * .7);
              }
            });
            if ((bLv >= 3 || overdrive) && s.tick % 90 === 0) this.emit('form', 'ignite', { to: pt, radius: r });
          }
        }
      }
      // 4. 城头床弩 (ballista)：远程优先狙杀火弩手/战鼓使/首领
      const aLv = s.forts?.ballista || 0;
      const volley = s.fortVolley && t >= (s.fortTimers.volley || 0);
      if (aLv > 0 && (volley || t >= (s.fortTimers.ballista || 0))) {
        const def = CM.fortDefs[1], pt = { x: def.x, y: def.y };
        const pool = s.enemies.filter(e => live(e) && dist(e, pt) <= 190)
          .sort((a, b) => ((b.kind === 3 || b.kind === 4 ? 200 : b.boss ? 150 : b.elite ? 80 : 0) - a.x) -
                          ((a.kind === 3 || a.kind === 4 ? 200 : a.boss ? 150 : a.elite ? 80 : 0) - b.x));
        if (pool.length) {
          s.fortTimers.ballista = t + def.period[aLv - 1] / fortBoost;
          if (volley) {
            s.fortVolley = false;
            s.fortTimers.volley = t + 2.5;
            this.emit('synergy', pt, '烽弩图 · 城头齐射', '#f3c777');
          }
          const shotCount = (aLv >= 2 ? 2 : 1) + (volley ? 2 : 0) + (overdrive ? 1 : 0);
          const scale = (def.dmg[aLv - 1] * fortBoost) / Math.max(1, this.stats[0].atk) * (1 + (s.level - 1) * .13);
          this.as(lead, () => {
            let fired = 0;
            for (const target of pool) {
              if (!live(target)) continue;
              this.emit('fortShot', pt, pos(target), overdrive ? 3 : aLv);
              if (aLv >= 2 || siegeTier >= 2) target.broken = Math.max(target.broken, t + 4);
              this.damage(target, scale, true, pt, -1, overdrive);
              this.qimenShock(target, pt, scale * .75);
              if (aLv >= 3 || overdrive) {
                this.emit('form', 'ignite', { to: pos(target), radius: 16 });
                for (const f of s.enemies) if (live(f) && f !== target && dist(f, target) <= 16) this.damage(f, scale * .6, true, target);
              }
              if (++fired >= shotCount) break;
            }
          });
        }
      }
      // 5. 聚灵战鼓台 (censer)：光环内侠客攻速、回气、调息加速；Lv3 每 6 秒鼓舞疗伤加盾
      const cLv = s.forts?.censer || 0;
      if (cLv > 0) {
        const def = CM.fortDefs[2], r = def.radius[cLv - 1], pt = { x: def.x, y: def.y };
        if (s.tick % 30 === 0) {
          const qiGain = def.qi[cLv - 1] * fortBoost;
          const cdCut = (def.haste[cLv - 1] / 100) * fortBoost;
          for (const ally of s.team) {
            if (!live(ally) || dist(ally, pt) > r) continue;
            this.as(ally, () => this.gain(qiGain));
            ally.fast = Math.max(ally.fast || 0, t + 1.15);
            for (let k = 0; k < 3; k++) ally.cooldowns[k] = Math.max(t, ally.cooldowns[k] - cdCut);
          }
        }
        if (cLv >= 3 && t >= (s.fortTimers.censer || 0)) {
          s.fortTimers.censer = t + 6 / fortBoost;
          this.emit('ring', pt, '#ffcf5c', r);
          s.team.forEach((ally, i) => {
            if (!live(ally)) return;
            this.as(lead, () => this.heal(this.stats[i].max * .08, ally));
            this.protect(ally, .1);
          });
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
      this.stepFortifications();
      this.spreadFire();
      this.ongoing();
      for (const [slot, h] of s.team.entries()) {
        this.actor = h;
        if (h.bell && t >= h.bellUntil) h.bell = 0;
        if (h.bell >= this.p.max * .32 && s.enemies.some(e => live(e) && dist(e, h) <= 32 + this.radiusBonus)) this.toll(h, h.bell);
        // 丐帮醉意超时归零
        if (CM.heroes[h.index].id === 'beggar' && h.passive > 0 && t > (h.drunkUntil || 0)) h.passive = 0;
        // 少林 5 级护阵到期自动引爆剩余护盾
        if (h.tauntBurst && t >= h.tauntBurst) {
          h.tauntBurst = 0;
          if (live(h) && h.shield > 0) this.area(h, 28 * this.p.areaScale, Math.max(1.2, h.shield / this.p.atk), null, 'roar', true);
        }
        // 峨眉护体莲环每秒向周围敌人叠加 1 层落花印
        if (live(h) && (h.lotusRingUntil || 0) > t && s.tick % 30 === 0) {
          const emei = this.bySchool('emei');
          if (emei) this.as(emei, () => {
            const ringR = 16 * this.p.areaScale;
            this.emit('ring', pos(h), '#ff9ac8', ringR);
            for (const e of s.enemies) if (live(e) && dist(e, h) <= ringR) this.addLotusMark(e, 1);
          });
        }
        if (!live(h) && t >= h.revive) {
          Object.assign(h, stand(slot, s.anchorX), { hp: this.p.max, invuln: t + 2 });
          this.emit('relight', pos(h), '#8cf7b7');
          this.emit('message', this.hero.name + '归阵 · 护体两秒');
        }
        if (live(h) && h.focusEnd >= s.tick && (h.focusEnd - s.tick) % 30 === 0) this.parryGain(PARRY.recovery);
        if (s.tick % 30 === 0) {
          this.heal(this.p.heal + (t - h.hit >= 3 ? this.p.max * .028 : 0));
          this.gain(balance.passiveQi);
          // 狂战烈酒：全队小技能调息翻倍流转
          if ((s.wineBoostUntil || 0) > t) {
            for (let k = 0; k < 3; k++) h.cooldowns[k] = Math.max(t, h.cooldowns[k] - 1);
          }
          // 血祭修罗命格：每秒烧 1.5% 当前气血（不致死），越残越猛！
          if (live(h) && this.p.keystone === 'blood_asura' && h.hp > this.p.max * .18) {
            h.hp = Math.max(Math.ceil(this.p.max * .18), h.hp - h.hp * .015);
          }
        }
        // 装备【镇岳】：每 6 秒自动获 12%/18% 护盾
        if (live(h) && this.p.gearEffect === 'mountain' && t >= (h.mountainAt || 6)) {
          h.mountainAt = t + 6;
          this.protect(h, this.p.gearMythic ? .18 : .12);
        }
        // 命格【孤胆剑尊】：每 5 秒自动召出【孤影分身】协助齐射！
        if (live(h) && this.p.keystone === 'lone_master' && t >= (h.loneAt || 5)) {
          h.loneAt = t + 5;
          const pt = { x: clamp(h.x + 12, 8, field.right - 8), y: clamp(h.y + (Math.random() < .5 ? -14 : 14), field.top + 4, field.bottom - 4) };
          this.spawnPhantom(pt, h, 3.6, '孤影分身');
        }
        // 遗物【缩地成寸符】：自动模式下主控每 7 秒智能踏风（优先打断首领或穿梭敌群）
        if (live(h) && slot === s.active && h.auto && !this.aiming && this.relicCount('blink_talisman') && t >= (h.autoDashAt || 5) && this.canDash()) {
          const bossCast = s.enemies.find(e => live(e) && e.cast && dist(h, e) <= balance.dashRange + 24);
          const crowd = s.enemies.find(e => live(e) && dist(h, e) <= balance.dashRange + 16);
          if (bossCast || crowd) {
            h.autoDashAt = t + 7;
            this.dash(pos(bossCast || crowd));
          }
        }
      }
      // 更新场上所有【星影幻身】与【孤影分身】：定期射星刃、消失时范围自爆！
      if (s.phantoms?.length) {
        const keep = [];
        for (const ph of s.phantoms) {
          const owner = s.team.find(m => m.index === ph.by);
          if (!owner) continue;
          if (t >= ph.end) {
            this.as(owner, () => {
              this.emit('fusion', 'spiritNova', ph, 18);
              this.area(ph, 18, 1.35 * this.synPowerMul(), null, null, true);
            });
            continue;
          }
          if (t >= ph.nextShot) {
            ph.nextShot = t + .65;
            const foe = s.enemies.filter(live).sort((a, b) => dist(a, ph) - dist(b, ph))[0];
            if (foe && dist(foe, ph) <= 92) {
              this.as(owner, () => this.fireExtraShot('star', ph, 1, .95 * this.synPowerMul(), { color: CM.heroes[owner.index].color }));
            }
          }
          keep.push(ph);
        }
        s.phantoms = keep;
      }
      const drums = s.enemies.some(e => e.kind === 4 && live(e));
      const flags = s.enemies.filter(e => e.prop === 'flag' && live(e));
      for (const e of s.enemies) {
        if (live(e)) this.enemy(e, drums, flags);
        if (!s.oil) { this.actor = null; return; }
      }
      s.enemies = s.enemies.filter(live);
      for (let i = 0; i < s.enemies.length; i++) {
        const a = s.enemies[i];
        for (let j = i + 1; j < s.enemies.length; j++) {
          const b = s.enemies[j];
          if (Math.abs(a.x - b.x) > 8 || Math.abs(a.y - b.y) > 8) continue;
          const gap = dist(a, b);
          if (gap >= 8) continue;
          const spr = Math.min(.18, (8 - gap) / 2);
          const x = gap ? (b.x - a.x) / gap * spr : spr;
          const y = gap ? (b.y - a.y) / gap * spr : 0;
          if (!a.cast && a.prop !== 'flag') { a.x -= x; a.y -= y; }
          if (!b.cast && b.prop !== 'flag') { b.x += x; b.y += y; }
        }
        push(a, 0);
      }
      s.enemies.sort(closest);
      for (const [slot, h] of s.team.entries()) {
        if (!live(h) || this.parrying(h)) continue;
        this.actor = h;
        if (slot !== s.active || (h.auto && !this.aiming)) this.autoCast();
        s.enemies.sort(closest);
        const reach = this.p.range, id = this.hero.id;
        const ranged = CM.isRanged(this.hero);
        const anchor = clamp(s.anchorX ?? DEFAULT_ANCHOR_X, ANCHOR_MIN_X, ANCHOR_MAX_X);
        // 围绕玩家设定的初始/阵线站位巡防迎敌，默认稳守战场正中，调整站位后即时跟随。
        const guardMaxX = ranged ? Math.min(165, Math.max(anchor + 24, 58)) : Math.min(176, Math.max(anchor + 36, 74));
        const engageX = Math.min(208, Math.max(anchor + 66, 118));
        const target = this.target(reach + (h.strikeAt ? 2 : 0));
        const shouldEngage = target && (
          dist(h, target) <= reach + 4 ||
          target.x <= engageX ||
          (target.x <= Math.min(205, engageX + 26) && (foes[target.kind].reach >= 30 || target.boss))
        );
        const gap = reach * spacing[id];
        const side = id === 'beggar' ? (h.swings % 2 ? -8 : 8) : id === 'tang' ? (slot % 2 ? 7 : -7) : id === 'emei' ? 6 : 0;
        const capX = target && foes[target.kind].reach >= reach && target.x <= Math.min(205, engageX + 26) ? Math.min(182, guardMaxX + 28) : guardMaxX;
        const to = shouldEngage ? {
          x: clamp(target.x - gap, 4, capX),
          y: clamp(target.y + side, field.top, field.bottom),
        } : stand(slot, anchor);
        const casting = h.facingUntil > t;
        if (!h.strikeAt && !casting) move(h, to, this.p.walk * STEP, 1);
        push(h, 0);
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
  Object.assign(CM, {
    Run, foes, dist, field, MAX_OIL: balance.oil, STEP, CONTACT, need, duos, books, bookSets, bookSetRank, STARTER_KILLS, hasPair,
    difficulties, difficultyOf, difficultyCurve, ROUND_TICKS, shotTypes, zoneTypes, along, wheelPoint,
    DOCK_TIME: balance.dockTime, FLAG_RADIUS: balance.flagRadius, chiefMoves, chiefTactics, chiefChains,
    chiefChainLabel, chainMoveName, phaseOf, PARRY, PURSUIT, DASH_WIDTH,
    DEFAULT_ANCHOR_X, ANCHOR_MIN_X, ANCHOR_MAX_X,
  });
})();
