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
    oil:600, gold:20, hire2:2000, hire3:6000, hire4:10000,
    lightGold:0, troopGold:6, eliteGold:14, chiefGold:160, chainGold:7, chainOil:4, chiefOil:50,
    xpBase:18, xpStep:9, xpCurve:1.85,
    levelHp:16, levelPower:.08, levelReach:.8, levelArea:1.2,
    weaponCostBase:120, weaponCostStep:110, skillCostBase:150, skillCostStep:140,
    critPower:1.5, outgoing:1, incoming:1, dashTime:4, dashRange:58, revive:6,
    initialQi:0, passiveQi:2, attackQi:2.5, breakQi:22, lightQi:1, troopQi:4, chiefQi:40,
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
  // 研习和免费武学点共用个人等级要求，存银再多也要逐步解锁。
  const skillLevels = [1, 2, 4, 6, 8];
  const MAX_SKILL_RANK = skillLevels.length;
  const BREAKTHROUGH_GAP = 4;
  const FAN_OUT_LEVEL = 3;
  // 同一式可由武学或神兵施展。用招式槽位匹配，星图改变招名后仍保留研习进度。
  const breakthroughs = {
    wudang: { name:'七星剑雨', slot:0, weapon:'sevenstar', tip:'七柄飞剑分头追敌，穿甲刻印。只剩一人时七剑齐落。' },
    shaolin: { name:'金刚震岳', slot:2, weapon:'vajra', tip:'震碎身周敌人的护甲，震晕小兵并为自己加盾。防御越高，震伤越重。' },
    tang: { name:'百蛊连爆', slot:1, weapon:'peacock', tip:'在至多三名敌人身上引发毒爆，叠两层毒。爆圈重叠可重复命中。' },
    emei: { name:'莲华飞渡', slot:2, weapon:'yitian', tip:'引发花绽，治疗伤员，再散出三朵飞花弹射刻印。' },
    beggar: { name:'三龙出海', slot:0, weapon:'dragon_staff', tip:'三道龙劲向前扇形贯穿，击退沿途敌人。贴身可连中三掌。' },
    spear: { name:'烈火焚原', slot:1, weapon:'sacred_order', tip:'长枪贯穿一线，叠两层圣火，落点留下持续灼烧的火海。' },
  };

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
      starter: '齐眉铁棍',
      choices: [
        { id:'vajra', name:'伏魔金刚铁棍', tag:'重装反震', tint:'#ffd154',
          mods:{ health:22, guard:7, area:10 },
          tip:'禅意获取翻倍；护阵期间受击反震周围敌人，满禅意震波扩大 30%。' },
        { id:'dharma', name:'达摩震岳棍', tag:'破甲巨域', tint:'#ff9f4a',
          mods:{ reach:5, area:20, power:18 },
          tip:'伏虎与震地范围额外扩大 20%，破甲时间延长 2 秒并减速目标。' },
        { id:'tin_staff', name:'般若渡厄棍', tag:'护城续航', tint:'#fff1a8',
          mods:{ health:16, ward:28, cdr:10 },
          tip:'施放狮吼或如来神掌为城灯添油 15 / 40 点，并给全队附加护盾。' },
      ],
    },
    tang: {
      starter: '青锋铁蒺藜',
      choices: [
        { id:'peacock', name:'孔雀翎', tag:'毒爆清屏', tint:'#d58bff',
          mods:{ reach:6, area:18, power:14 },
          tip:'毒层上限增至 7 层，毒伤提高 40%，毒印爆发范围扩大 35%。普攻主镖击中已有 3 层剧毒的敌人会溅毒，间隔 1.6 秒。' },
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
          tip:'甘露莲池范围扩大 25%，池内队友威力 +25% 且小技能调息翻倍流转。每第四击引出莲根，也可由峨眉九阳功触发。' },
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
          tip:'龙掌与天下无狗的碰撞震伤翻倍。龙战于野甩出的敌兵撞墙或撞群时，余震范围也会扩大。' },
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

  const schoolStyle = (id, star, slot, name, skillName, tip, relicName, cost, relicTip) => ({
    id, star, slot, name, skillName, tip, relic: { id: 'school_' + id, name: relicName, cost, tip: relicTip },
  });
  const schoolStyles = {
    wudang: [
      schoolStyle('frost_array','ice',1,'寒极剑牢','寒极阵','S 变为双连冰环剑牢，先吸聚边缘敌人再冻结；圈内敌人受普攻时自动弹射一道寒冰剑气给邻近敌人。',
        '玄冰太极盘',120,'敌人在剑牢地脉内倒下时，地脉延长 0.6 秒并自动射出一柄寒冰追剑。'),
      schoolStyle('array_yin','swordMark',2,'剑牢归元','阵心两仪','先布剑牢，再用 D 从阵心引爆剑印，武当留在原地。附近没有剑牢时仍从身旁出招。',
        '青磁阵枢',115,'阵心两仪把命中的普通兵牵向阵心，为下一次七截阵聚敌。'),
      schoolStyle('sword_return','ladder',2,'踏影回剑','回锋两仪','普通踏风留下 3.5 秒剑影。期间用 D 回到剑影，再从落点引爆剑印。',
        '回声剑穗',115,'返剑途中掠过的敌人会被减速并刻上剑印，可以接着从原路追锋。'),
    ],
    shaolin: [
      schoolStyle('guardian_bell','rebound',1,'护友金钟','指护金钟','S 可拖动选定队友，将护阵护盾给对方，少林自己仍会嘲讽附近敌人。',
        '同心铜铃',125,'护盾目标相距 40 格内时，少林替其挡下第一记直击，并承受原威力的 65%。'),
      schoolStyle('roar_route','quake',2,'推阵狮吼','开道狮吼','D 改为向选定方向发出扇形狮吼，将普通敌人推远。先破甲仍可触发共振。',
        '破阵梵铃',115,'被推出去的敌人会破甲 4 秒，神掌拍中时可以接出金莲。'),
      schoolStyle('zen_charge','ferry',0,'步莲伏虎','踏禅伏虎','A 改为向前突进震地，同时触发破甲与禅意回血；击中精英或首领返还一半调息。',
        '渡江禅珠',120,'踏风或踏禅在起点与终点间留下 3 秒佛光禅链，灼伤减速触碰的敌军并治疗链中队友。'),
    ],
    tang: [
      schoolStyle('carry_mist','virulent',2,'借轮移雾','移雾飞轮','拖动 D 选折返点。飞轮去程掠过自己的毒雾，折返时把雾带到那里，方便再用透骨或暴雨引爆。',
        '引风蝎匣',115,'搬走毒雾后，原地还留一团两跳即散的残雾，可分别封住两处入口。'),
      schoolStyle('wheel_lance','fork',0,'借轮穿阵','借轮透骨','飞轮在场时，A 从飞轮当前位置按选定方向发射，可从侧后方贯穿敌阵。',
        '回机轮轴',115,'接住飞轮后，折返点留机关 4 秒。下一发透骨仍可从那里起针，使用后机关消失。'),
      schoolStyle('mine_mist','veil',1,'影梭毒阵','连环毒雷','S 投出连环机关毒雾；每次踏风掠过自家毒雾都会立刻引爆一次毒雾脉冲并延长持续时间。',
        '暴雨机括',120,'每座毒雾每次脉冲自动朝最靠近城门的 2 名敌人发射穿甲追踪毒针。'),
    ],
    emei: [
      schoolStyle('moving_spring','lotus',2,'随行甘露','随行莲池','D 可指定一名队友，甘露莲池跟着他移动。独自守关时随自己移动。',
        '双蒂莲坠',120,'对另一名队友使用莲心，可以把仍在场的随行莲池传给他。'),
      schoolStyle('petal_relay','petals',1,'接力飞花','传花莲心','S 仍治疗伤员，同时可选一处落花印引绽。起点每有一层印记，飞花就向附近敌人多传一跳，最多三跳。',
        '落英珠',115,'飞花传至本来就有落花印的敌人时，会立即引绽。可先用拂花铺一条传花路线。'),
      schoolStyle('karma_flurry','shelter',0,'红莲业火','业火拂花','A 化作三路金莲火瓣，命中为城灯添油并点燃敌人；溢出治疗自动转为业火莲弹轰击敌军！',
        '净世琉璃莲',120,'每次触发【花绽】或溢出治疗时，有 50% 概率在敌群脚下额外盛开一朵微型金莲造成真伤。'),
    ],
    beggar: [
      schoolStyle('drunk_return','elude',2,'醉影折返','醉影步','D 换侧后，3 秒内可再按 D 回到起点。折返沿用第一次出招的调息。',
        '醉仙双履',120,'折返时施展鬼影闪，短暂无敌，沿途扫出的棒风留下破绽，可接龙掌或天下无狗。'),
      schoolStyle('dragon_spot','sweep',1,'擒龙布阵','抛龙擒拿','S 改为选择远处一个落点，将范围内普通敌人聚到那里。聚到两人仍刷新龙掌。',
        '牵龙绳扣',120,'擒拿成功后，4 秒内下一记龙掌可以从聚敌点出手，朝任意方向把敌人推出去。'),
      schoolStyle('cyclone_rod','snare',0,'旋风打狗','回旋打狗','A 改为沿直线来回旋卷的青竹飞棒，把沿途普通兵拖向中点并挂破绽，命中 3 人叠 2 层醉意。',
        '翠竹酒旗',120,'触发【行云流水】或醉意叠满时，自动向周围抛出 2 只燃火酒坛炸开酒火减速区。'),
    ],
    spear: [
      schoolStyle('cross_wall','ember',1,'横烽守道','横烽火墙','S 在选定地点横铺一道火墙，减速穿过的普通兵。',
        '并炉炬芯',120,'炎枪扫过横墙时，墙的两端各燃起一滩火海。'),
      schoolStyle('fuse_line','fury',2,'引火穿锋','穿锋引爆','D 改为可瞄的贯穿火线。引爆后，从最远的爆点把圣火接给前方一名未着火者。',
        '烬火令箭',115,'接到圣火的人脚下留下焦土，经过焦土的敌兵也会被点燃。'),
      schoolStyle('flame_lance','cavalry',0,'踏焰冲枪','踏焰长突','A 变为顺枪锋突进的烈焰长冲并在身后留火径，冲过火墙或焦土立即刷新踏风并引发爆燃！',
        '乾坤赤焰幡',120,'踏风或长突穿过敌人时将圣火传染给沿途全部目标，且每穿透 1 人回复 4 点真气。'),
    ],
  };

  // ========== 八枚星图「天星命格」（规则改写型大奇穴，4 点悟性即解锁，可免费切换） ==========
  const KEYSTONE_MIN_POINTS = 4;
  const keystoneCatalog = [
    { id:'blood_asura', name:'血祭修罗', tag:'残血狂战', color:'#ff6b6b', tip:'放弃护盾（所有获盾转为 180% 等量修罗爆破真伤炸向四周）；每秒烧血 1.5%（不致死），每失 1% 血获 +1.2% 威力、+0.9% 攻速，击败回血翻倍！',
      tradeoff:'护盾转爆破 · 压血越残越狂' },
    { id:'endless_qi', name:'气海无穷', tag:'无限技能', color:'#6ef0e0', tip:'普攻伤害降 40%，但全小技能调息额外 -28%，每次施放小技能额外回 14 点真气，绝技仅需 75 点真气即可施放！',
      tradeoff:'弃普攻 · 技能与绝技无缝连发' },
    { id:'lone_master', name:'孤胆剑尊', tag:'独侠超神', color:'#ffd859', tip:'队内每少 1 人（相对 4 人），本侠客获 +28% 威力、+30% 气血、+15% 范围、+25% 回气；每 5 秒自动召出【孤影分身】协助齐射！',
      tradeoff:'单人 / 双人精锐极限养猪流' },
    { id:'iron_bastion', name:'以守代攻', tag:'重甲核爆', color:'#f2b35e', tip:'基础威力降 20%，但防御值的 280% 直接加为额外威力；每次获盾或受击均向周围发射追踪金钟震弹，受击 50% 概率触发强力反震！',
      tradeoff:'堆护甲与盾 · 挨打清全屏' },
    { id:'phantom_step', name:'千影踏风', tag:'分身瞬影', color:'#b89eff', tip:'踏风冷却再降 32%，每次踏风在起点留下 4 秒【星影幻身】自动发射剑镖并在消失时自爆；每施放 3 次小技能自动刷新踏风！',
      tradeoff:'满场分身齐射 · 无限闪现破招' },
    { id:'element_fusion', name:'万象元素', tag:'聚变连锁', color:'#ff9654', tip:'异常状态相遇触发剧烈【元素聚变】：毒+火→蚀焰传染爆；冰/缓+雷/暴→三链碎冰雷；破甲+印记→碎魂真伤并回气！',
      tradeoff:'混搭异常 · 全屏元素连锁聚变' },
    { id:'gold_rain', name:'金镖散财', tag:'神豪弹幕', color:'#ffe052', tip:'每存 100 两银两额外获 +8% 威力（上限 +120%），每 3 次普攻自动向敌群撒出 3 枚穿刺金镖！商店/刷装/刷武功花费 +15%。',
      tradeoff:'以财压人 · 普攻撒金镖 · 花费略增' },
    { id:'duo_master', name:'合招宗师', tag:'群侠连壁', color:'#ff9de2', tip:'全队跨派合招冷却缩短 35%、威力提升 45%；本侠客每次施放小技能有 40% 概率无视条件即刻引爆 1 次已凑齐的跨派合招！',
      tradeoff:'合招疾频核爆 · 技能连引群侠' },
  ];

  // ========== 八颗星图「天星灵珠」（镶入星图任意支脉，随该脉点亮星数成长，5 星激活专属效果） ==========
  const starGemCatalog = [
    { id:'gem_fire',    name:'焚天赤珠', color:'#ff7d38', cost:155,
      perStar:{ power:4 }, perText:'每星威力 +4%、毒火持续伤 +12%',
      star5Tip:'所在支脉 ≥5 星：普攻必定点燃敌军 2 秒圣火！' },
    { id:'gem_thunder', name:'天雷紫珠', color:'#c4a0ff', cost:155,
      perStar:{ speed:5, cdr:2 }, perText:'每星攻速 +5%、调息 -2%',
      star5Tip:'所在支脉 ≥5 星：会心暴击必定劈落 2 链穿透闪电！' },
    { id:'gem_sword',   name:'万剑青珠', color:'#7ce8ff', cost:155,
      perStar:{ reach:1.2, area:4 }, perText:'每星射程 +1.2、范围 +4%',
      star5Tip:'所在支脉 ≥5 星：施放小技能额外朝敌群射出 3 柄追踪星刃！' },
    { id:'gem_shield',  name:'玄武金珠', color:'#ffd166', cost:155,
      perStar:{ guard:2, health:5 }, perText:'每星防御 +2、气血 +5%',
      star5Tip:'所在支脉 ≥5 星：每 4 秒自动获得 14% 护盾并反震近敌！' },
    { id:'gem_blade',   name:'断魂绯珠', color:'#ff7ba9', cost:155,
      perStar:{ crit:3, pierce:5 }, perText:'每星会心 +3%、穿透 +5%',
      star5Tip:'所在支脉 ≥5 星：对精英首领增伤 +35%，踏风后下次攻击必暴击！' },
    { id:'gem_siege',   name:'天工翠珠', color:'#80e5b8', cost:155,
      perStar:{ area:3, guard:1 }, perText:'每星范围 +3%、防御 +1、全队工事威力频率 +5%',
      star5Tip:'所在支脉 ≥5 星：每 3 次普攻召出 1 枚追踪神机火雷轰炸敌群！' },
    { id:'gem_gold',    name:'聚宝黄珠', color:'#ffe052', cost:155,
      perStar:{ power:3 }, perText:'每星威力 +3%、击败掉银 +3%',
      star5Tip:'所在支脉 ≥5 星：击败敌军 20% 概率向周围爆射 2 枚穿刺金镖！' },
    { id:'gem_qi',      name:'混元苍珠', color:'#6ef0e0', cost:155,
      perStar:{ spirit:8, force:9 }, perText:'每星回气 +8%、绝技威力 +9%',
      star5Tip:'所在支脉 ≥5 星：施放绝技额外返还 18 气并令全队小技能调息 -1 秒！' },
  ];

  // 六派 18 条星图支脉的 4 星 / 7 星共鸣加成
  const branchBonuses = {
    wudang: [
      { m4:{ area:12, spirit:16 }, t4:'太极寒域 · 范围+12% 回气+16%', m7:{ power:16, cdr:8 }, t7:'无极生生 · 威力+16% 调息-8%' },
      { m4:{ crit:10, pierce:16 }, t4:'剑芒贯脉 · 会心+10% 穿透+16%', m7:{ power:20, hunt:18 }, t7:'人剑合一 · 威力+20% 猎杀+18%' },
      { m4:{ speed:16, haste:12 }, t4:'踏斗步罡 · 攻速+16% 踏风-12%', m7:{ cdr:10, crit:10 }, t7:'天罡疾星 · 调息-10% 会心+10%' },
    ],
    shaolin: [
      { m4:{ guard:6, health:18 }, t4:'金刚护体 · 防御+6 气血+18%', m7:{ guard:8, heal:5 }, t7:'不坏罗汉 · 防御+8 回血+5/s' },
      { m4:{ area:16, pierce:18 }, t4:'梵音震荡 · 范围+16% 穿透+18%', m7:{ power:22, speed:14 }, t7:'怒目狮子 · 威力+22% 攻速+14%' },
      { m4:{ spirit:22, ward:18 }, t4:'渡厄禅心 · 回气+22% 补给+18', m7:{ cdr:10, health:18 }, t7:'慈悲佛海 · 调息-10% 气血+18%' },
    ],
    tang: [
      { m4:{ power:14, area:14 }, t4:'五毒弥漫 · 威力+14% 范围+14%', m7:{ power:22, hunt:18 }, t7:'百蛊同悲 · 威力+22% 猎杀+18%' },
      { m4:{ speed:18, reach:4 }, t4:'千机连发 · 攻速+18% 射程+4', m7:{ crit:12, pierce:20 }, t7:'追魂暴雨 · 会心+12% 穿透+20%' },
      { m4:{ haste:14, cdr:8 },   t4:'天罗地网 · 踏风-14% 调息-8%', m7:{ speed:18, dash:35 }, t7:'影杀机关 · 攻速+18% 踏风伤+35%' },
    ],
    emei: [
      { m4:{ health:18, heal:4 }, t4:'甘露滋养 · 气血+18% 回血+4/s', m7:{ guard:6, cdr:10 }, t7:'青莲常驻 · 防御+6 调息-10%' },
      { m4:{ speed:16, crit:8 },  t4:'飞花连舞 · 攻速+16% 会心+8%', m7:{ power:20, area:16 }, t7:'满天花雨 · 威力+20% 范围+16%' },
      { m4:{ spirit:24, force:25 }, t4:'佛光照夜 · 回气+24% 绝技+25%', m7:{ ward:25, power:16 }, t7:'长明普度 · 补给+25 威力+16%' },
    ],
    beggar: [
      { m4:{ stride:18, haste:14 }, t4:'醉影惊鸿 · 移速+18% 踏风-14%', m7:{ crit:14, leech:6 }, t7:'逍遥无双 · 会心+14% 吸生+6' },
      { m4:{ power:16, health:16 }, t4:'龙气护体 · 威力+16% 气血+16%', m7:{ area:20, pierce:20 }, t7:'亢龙有悔 · 范围+20% 穿透+20%' },
      { m4:{ speed:16, cdr:8 },   t4:'棒影缠丝 · 攻速+16% 调息-8%', m7:{ power:20, hunt:20 }, t7:'天下无狗 · 威力+20% 猎杀+20%' },
    ],
    spear: [
      { m4:{ area:16, force:22 }, t4:'圣火延烧 · 范围+16% 绝技+22%', m7:{ power:22, spirit:20 }, t7:'焚天烈焰 · 威力+22% 回气+20%' },
      { m4:{ crit:12, hunt:18 },  t4:'怒火破军 · 会心+12% 猎杀+18%', m7:{ pierce:24, power:20 }, t7:'一枪定鼎 · 穿透+24% 威力+20%' },
      { m4:{ stride:16, dash:40 }, t4:'赤焰奔雷 · 移速+16% 踏风伤+40%', m7:{ haste:16, speed:18 }, t7:'乾坤疾锋 · 踏风-16% 攻速+18%' },
    ],
  };

  // ========== 四大奇门锦囊道具（战场可随时一键触发的战术秘宝） ==========
  const gadgetCatalog = [
    { id:'bomb',  key:'Z', name:'霹雳火雷', cost:65, cd:8, color:'#ff7d38', tip:'向敌群最密集处轰落 3 颗霹雳火雷，大范围破甲、晕眩 1.8 秒并叠满圣火！' },
    { id:'frost', key:'X', name:'冰魄寒玉', cost:70, cd:10, color:'#7ce8ff', tip:'瞬间冻结全场普通与精英 3.5 秒（削减首领蓄力 1.2 秒），全队 5 秒内暴击 +35%！' },
    { id:'wine',  key:'C', name:'狂战烈酒', cost:75, cd:12, color:'#ffbe44', tip:'全队沸血 8 秒：攻速 +45%、小技能冷却流转翻倍、全队立回 40 点真气！' },
    { id:'array', key:'V', name:'墨家奇门阵', cost:85, cd:14, color:'#8cf0b8', tip:'在战场中央部署 14 秒【八卦剑阵】，自动向四周狂射星刃并持续给阵内队友加盾！' },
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
      { name:'太极剑印', tip:'技能与每第 3 次普攻刻下剑印（至多 3 层）。施放技能后下一发飞剑穿甲并刻印。手动踏风可取剑印接续追锋。' },
      ['真武七截阵', '落阵七剑，引爆阵内所有剑印召唤额外天剑；布在剑牢地脉上范围与威力大增。'], [
        path('太极', '起势 揽雀 单鞭 云手 白鹤 野马 如封', '距迅气广血势息',
          ['ice', '如封似闭', '每第三次出剑定身目标 1.8 秒，首领时长减半。'],
          ['winter', '太极云手', '每第三剑以柔劲定身命中点附近的敌人，造成 3 倍威力内伤。攻速降低 12%。', { speed: -12 }],
          ['两仪', { reach: 4, spirit: 20 }]),
        path('剑阵', '神门 截脉 柔云 灵枢 剑意 断岳 归元', '力破猎锐灵力迅',
          ['swordMark', '神门十三剑', '普攻依次变为直刺、弧斩、拔剑返斩。直刺削甲，弧斩扫侧翼，拔剑向前划过一线。命中半血以下或有 2 层剑印的敌人时增伤 60%。'],
          ['united', '万剑归一', '第三式拔剑收束剑光，完全穿甲。出招间隔延长 25%。'],
          ['飞渡', { crit: 8, dash: 35 }]),
        path('北斗', '天枢 天璇 天玑 天权 玉衡 开阳 摇光', '迅行距锐风灵势',
          ['ladder', '梯云纵', '踏风冷却缩短 30%，落地时震退附近敌人并刻下剑印。'],
          ['comet', '天罡剑雨', '每次出剑向附近至多四名敌人各发一柄双倍威力飞剑。主目标剑伤降 20%。'],
          ['云路', { speed: 10, stride: 12 }]),
      ]),
    cast('shaolin', '少林', '行岳', '#ffcb75', [440, 10, 20, 1.06, 12, 66],
      '伏虎铁棍', '贴身扛阵积攒【金刚禅意】，护阵蓄力、伏虎破甲、狮吼共振连晕、神掌金莲连爆。',
      { name:'金刚禅意', tip:'受击、护盾吸收与出招积攒禅意；满 100 点进入金刚怒目，强化下次招式并减伤 20%。' },
      ['如来神掌', '金掌镇地无敌 4 秒；引爆范围内破甲与晕眩目标，各震起一道金莲余波。'], [
        path('金刚', '铁布 金钟 易筋 洗髓 般若 罗汉 不坏', '甲息血甲气血息',
          ['rebound', '易筋经', '受敌人直击时向出手者弹回金钟劲，造成自身防御 3 倍的伤害，并额外积攒 8 点禅意。'],
          ['bastion', '金刚不坏体', '每次普攻附加防御 3 倍伤害。移速降低 25%。', { stride: -25 }],
          ['罗汉堂', { guard: 3, health: 12 }]),
        path('狮吼', '开山 韦陀 降魔 镇海 震岳 乘势 梵音', '力距破广迅力势',
          ['quake', '狮子吼', '每第三棍变为身周震地，震碎护甲并晕眩普通敌人 1.2 秒。'],
          ['roar', '梵音震岳', '震地改为每两棍发动一次且伤害翻倍，其他棍法伤害降低 25%。'],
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
          ['virulent', '淬毒', '每层毒伤提高 80%。每第三次普攻若对准自家毒雾，再发一枚毒镖经雾折向侧面的敌人。'],
          ['plague', '万蛊噬心', '带毒者倒下时向周围施三层毒，并造成 2 倍威力毒爆。镖伤降 20%。'],
          ['淬锋', { power: 9, speed: 9 }]),
        path('千机', '簧机 轻弦 针雨 玄铁 断筋 燕返 透骨', '迅锐破灵猎距迅',
          ['fork', '子母镖', '主镖直取目标，向附近至多两名敌人加发左右弧线毒镖。'],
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
          ['bloom', '峨眉九阳功', '每第四次普攻在命中处唤起莲根，两次绊住附近小兵。基础威力降 15%。', { power: -15 }],
          ['洗心', { health: 12, heal: 2 }]),
        path('绵掌', '飘雪 穿云 拂柳 分花 落英 飞絮 回风', '迅距锐广猎力破',
          ['petals', '飘雪穿云掌', '普攻飞花命中后最多向四名不同的敌人弹射，每次命中都刻下落花印。'],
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
          ['sweep', '震惊百里', '单点棒击变成左右交替的弧形挥扫，最多命中前方五人。'],
          ['dragon', '龙战于野', '每第四击把普通兵撞飞。撞到其他敌人或场边时发动余震。攻速降 15%。', { speed: -15 }],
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
          ['ember', '地狱火', '每第四枪引燃战意，命中点溅火，给附近敌人叠圣火。'],
          ['inferno', '天火燎原', '灼烧伤害翻三倍，常规普攻直接伤害降低 20%。'],
          ['燃心', { force: 25, power: 9 }]),
        path('怒火', '点钢 斩将 透阵 逆鳞 夺旗 长虹 飞将', '锐猎距灵力锐破',
          ['fury', '怒火连斩', '每第三枪化为贯穿长刺，沿枪锋命中一线敌人。'],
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
        r3:'护盾额外增加 6 个百分点，引爆额外回气', r5:'引爆剑印同时在原地落下一柄重剑',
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
    hero.breakthrough = breakthroughs[hero.id];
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
    hero.branchMeta = branchBonuses[hero.id];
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
  const insightPoints = (h, extra = 0) => Math.min(limit, h.level) + extra;
  const MAX_EXTRA_INSIGHT = 8;
  const insightCosts = [220, 340, 480, 650, 850, 1080, 1350, 1650];
  const insightCost = bought => insightCosts[bought] || 0;
  const SWITCH_WEAPON_COST = 20;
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
  const bountyStake = done => 100 + Math.min(5, done) * 20;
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
  // ========== 装备奇门特效词缀（珍品及以上必带，绝世强效） ==========
  const gearEffects = [
    { id:'sword_rain', name:'剑雨', tip:'每 3 次普攻追加 2 柄追踪飞剑（绝世增至 3 柄）。' },
    { id:'far_pierce', name:'穿云', tip:'命中距离越远增伤越高（最高 +40%，绝世 +55%）。' },
    { id:'miasma',     name:'瘴毒', tip:'普攻与技能 35% 概率额外叠加 1 层剧毒（绝世 55%）。' },
    { id:'scorch',     name:'焦炎', tip:'击败敌军原地留 3 秒小焦土灼烧经过者（绝世范围更大）。' },
    { id:'arc_crit',   name:'疾雷', tip:'会心暴击时劈落闪电并缩短小技能调息 0.4 秒（绝世 0.65 秒）。' },
    { id:'wind_flow',  name:'流风', tip:'每次施放小技能后 3 秒内攻速与移速 +20%（绝世 +32%）。' },
    { id:'mountain',   name:'镇岳', tip:'每 6 秒自动获 12% 护盾，受击反震周围（绝世 18% 护盾）。' },
    { id:'vitality',   name:'生生', tip:'治疗与护盾效率 +30%，溢出治疗化作光弹打击敌人。' },
    { id:'execute_edge', name:'绝影', tip:'对满血(>80%)或残血(<30%)敌军必暴击且增伤 35%（绝世 50%）。' },
    { id:'craftsman',  name:'巧工', tip:'自身每施放 2 次技能，使全场已建工事立即额外齐射一次！' },
    { id:'fortune',    name:'招财', tip:'击败普通兵额外 +1 两、精英和首领 +2 两。存银越高会心越高（最高 +25%）。' },
    { id:'return_qi',  name:'归元', tip:'施放绝技后 4 秒威力 +35%，并立即返还 20 点真气（绝世 28 点）。' },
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
    // 珍品及以上装备必带奇门特效！良品有 35% 概率带特效。
    const fx = (rarity >= 2 || (rarity === 1 && Math.random() < .35))
      ? gearEffects[Math.floor(Math.random() * gearEffects.length)] : null;
    return {
      id: 'g' + (++gearUid) + '_' + Math.floor(Math.random() * 999),
      name: (fx ? fx.name + '·' : '') + pre + part, rarity, label: def.label, color: def.color,
      price: def.price, mods, effect: fx ? fx.id : '',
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

  // ========== 刷武功：全队共享可升重（1~5 重）的江湖武功 ==========
  const MAX_MARTIAL_RANK = 5;
  const martialCatalog = [
    { id:'xianglong', name:'降龙残篇', tier:'上乘', cost:95, color:'#f7c95c', mods:{ power:12, reach:2, area:8 },
      tip:'每重全队威力 +12%、出招距离 +2 格、招式范围 +8%。' },
    { id:'lingbo', name:'凌波微步', tier:'秘传', cost:125, color:'#8ef5a8', mods:{ stride:16, haste:10 },
      tip:'每重移速 +16%、踏风调息 -10%；每次踏风为全队套上护盾。' },
    { id:'xixing', name:'吸星大法', tier:'秘传', cost:135, color:'#9ab8ff', mods:{ leech:4, spirit:14 },
      tip:'每重击败回血 +4、回气 +14%；每次施放技能额外为自身套上 4% 护盾。' },
    { id:'qiankun', name:'乾坤大挪移', tier:'秘传', cost:140, color:'#ff8a6b', mods:{ area:14, force:24 },
      tip:'每重招式范围 +14%、绝技威力 +24%，全队受击减伤 +6%（至多 30%）。' },
    { id:'kuihua', name:'葵花宝典', tier:'秘传', cost:150, color:'#ff8ec7', mods:{ speed:22, crit:8, health:-6 },
      tip:'每重攻速 +22%、会心 +8%（气血上限 -6%），以身法换极致爆发！' },
    { id:'jiuyang', name:'九阳神功', tier:'绝世', cost:185, color:'#ffaa44', mods:{ health:18, guard:4, heal:4 },
      tip:'每重全队气血 +18%、防御 +4、每秒回血 +4，钢筋铁骨稳镇雄关。' },
    { id:'jiuyin', name:'九阴真经', tier:'绝世', cost:190, color:'#d58bff', mods:{ power:16, crit:6, pierce:12 },
      tip:'每重全队威力 +16%、会心 +6%、穿透 +12%，刚柔并济横扫敌阵。' },
    { id:'beiming', name:'北冥神功', tier:'绝世', cost:195, color:'#6ee7ff', mods:{ spirit:28, cdr:7 },
      tip:'每重回气 +28%、调息 -7%；施放绝技时额外回复 10%×重数 气血。' },
    { id:'xiaowuxiang', name:'小无相功', tier:'绝世', cost:205, color:'#78f5d5', mods:{ power:10, speed:10, area:10 },
      tip:'每重威力/攻速/范围各 +10%；每次施招自动追加一道无相穿甲剑气！' },
    { id:'dugu', name:'独孤九剑', tier:'绝世', cost:210, color:'#ffe066', mods:{ speed:16, reach:3, hunt:18 },
      tip:'每重攻速 +16%、出招距离 +3 格、对精英与首领增伤 +18%。' },
    { id:'taixuan', name:'太玄经', tier:'绝世', cost:215, color:'#7ce3e4', mods:{ power:14, cdr:6, crit:6 },
      tip:'每重威力 +14%、调息 -6%、会心 +6%；每次施放绝技向全场召出 3×重数 道太玄飞剑！' },
    { id:'huagong', name:'化功大法', tier:'秘传', cost:155, color:'#c98cff', mods:{ power:12, pierce:14, area:10 },
      tip:'每重威力 +12%、穿透 +14%；全队普攻 22% 概率施加剧毒与 2 秒破甲！' },
    { id:'zhemei', name:'天山折梅手', tier:'秘传', cost:160, color:'#ffd46e', mods:{ speed:14, crit:7, ward:14 },
      tip:'每重攻速 +14%、会心 +7%。会心时有 25% 概率摘取等同重数的银两，全队每 3 秒至多一次。' },
    { id:'mozi', name:'墨子兼爱剑', tier:'绝世', cost:180, color:'#80e5b8', mods:{ guard:3, reach:3, area:12 },
      tip:'每重防御 +3、射程 +3、范围 +12%；城关工事伤害与频率额外提高 18%×重数！' },
    { id:'fumo_staff', name:'伏魔棍谱', tier:'上乘', cost:105, color:'#ffd166', mods:{ guard:3, area:8 },
      tip:'每重防御 +3、招式范围 +8%，命中已破甲的敌人时伤害 +8%。' },
    { id:'liuyun_sword', name:'流云连环剑', tier:'上乘', cost:100, color:'#7ce8ff', mods:{ speed:10, reach:2, area:6 },
      tip:'每重攻速 +10%、出招距离 +2 格、招式范围 +6%。' },
    { id:'yinfeng_needle', name:'阴风透骨针', tier:'上乘', cost:110, color:'#ff986b', mods:{ power:9, pierce:12, hunt:8 },
      tip:'每重威力 +9%、穿透 +12%、对精英与首领增伤 +8%。' },
    { id:'zidian_breath', name:'紫电回风诀', tier:'秘传', cost:130, color:'#c4a0ff', mods:{ cdr:4, speed:10 },
      tip:'每重调息缩短 4%、攻速 +10%；施放绝技后，踏风剩余调息缩短 0.35 秒×重数。' },
    { id:'wuying_step', name:'无影步', tier:'上乘', cost:105, color:'#ff7ba9', mods:{ stride:8, dash:18, hunt:8 },
      tip:'每重移速 +8%、踏风伤害 +18%、对精英与首领增伤 +8%。' },
    { id:'gongshu_manual', name:'公输攻守录', tier:'秘传', cost:135, color:'#80e5b8', mods:{ area:8, reach:2 },
      tip:'每重招式范围 +8%、出招距离 +2 格，《奇门遁甲》投出的火雷伤害 +12%。' },
    { id:'shangjing', name:'陶朱行商经', tier:'上乘', cost:100, color:'#ffe052', mods:{ ward:10, leech:2 },
      tip:'每重连斩补给 +10%、击败回血 +2、敌军掉银 +4%。' },
    { id:'hunyuan_breath', name:'混元守息诀', tier:'秘传', cost:135, color:'#6ef0e0', mods:{ force:14, spirit:8 },
      tip:'每重绝技威力 +14%、真气获取 +8%；每次成功招架额外回复 4 点基础真气×重数。' },
  ];
  const martialRollCost = n => 40 + Math.min(8, n) * 12;
  const martialBuyCost = (def, rank = 0, discount = 1) => Math.round(def.cost * (1 + rank * .7) * discount);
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
        { label:'拓印招式真解', risk:'武学点', desc:'全队每人获得 1 点武学点，达到对应等级后可在兵甲中手动研习。' },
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
    {
      id:'star_gem_hall', title:'天星灵珠阁', tag:'星盘炼珠', color:'#7ce8ff',
      desc:'星夜云开，八颗星辉灵珠自天穹垂落箭楼：“嵌于星图支脉，星数越深，珠威越盛！”',
      choices:[
        { label:'摘取一颗天星灵珠', risk:'星盘核心', desc:'免费获赠 1 颗尚未拥有的天星灵珠（已全拥则赠 320 两），可随时镶嵌于星图支脉！' },
        { label:'星辉洗髓炼脉', risk:'全队稳健', desc:'全队永久威力 +10%、真气获取 +18%、招式范围 +10%。' },
        { label:'拓宽星盘悟性', risk:'顿悟', desc:'全队悟性上限永久 +1 点（已达上限则赠 260 两与玄铁 ×1）。' },
      ],
    },
    {
      id:'shadow_market', title:'幽冥黑市鬼摊', tag:'高险禁宝', color:'#ff5e78',
      desc:'残墙阴影下亮起两盏幽蓝鬼灯，黑袍客嘶哑低笑：“敢背负代价者，方配执掌禁宝！”',
      choices:[
        { label:'秘取黑市禁宝', risk:'高险高报', desc:'免费获赠 1 件尚未拥有的【黑市禁宝】（伴随代价但收益极高！全拥则赠 340 两）。' },
        { label:'灯油换珠与重金', risk:'以油换珠', desc:'献祭 80 点灯油（保底留 80），换取 1 颗未拥有天星灵珠 + 240 两银两！' },
        { label:'焚香驱祟护城', risk:'安稳护灯', desc:'城灯立回 100 油，全队永久防御 +4、每秒回血 +3。' },
      ],
    },
  ];

  // 四大城关工事（固定四角阵位，可 3 阶升级，直接把银两转化为地形策略与阵地火力）
  const fortDefs = [
    { id:'barricade', name:'火油拒马', tag:'前排阻滞', x:56, y:0, costs:[90,180,320], radius:[22,27,32], slow:[.35,.45,.55], dps:[14,28,48],
      tip:'中路要冲：大幅减速途经敌人并反刺破甲；2 级引燃灼烧，3 级周期震出火环击退冲锋。' },
    { id:'ballista', name:'城头床弩', tag:'远程狙击', x:12, y:-25, costs:[110,210,360], period:[2.2,1.65,1.25], dmg:[44,82,135],
      tip:'北翼高台：优先点杀火弩手、战鼓使与首领；2 级双矢破甲，3 级命中炸出霹雳火圈。' },
    { id:'censer', name:'聚灵战鼓台', tag:'阵地光环', x:30, y:21, costs:[100,190,340], radius:[34,42,50], haste:[15,25,35], qi:[2,3.5,5],
      tip:'南翼阵台：光环内侠客攻速、回气与调息全面加速；3 级每 6 秒击鼓为全队疗伤加盾。' },
    { id:'tower', name:'天雷八卦塔', tag:'链电雷狱', x:66, y:-23, costs:[115,215,365], period:[2.4,1.8,1.35], dmg:[42,78,128], chains:[2,4,5],
      tip:'北翼前哨：周期劈落连锁天雷并减速敌人；2 级 4 跳破甲并计入九天劫雷；3 级每 3 击展雷狱定身并全队回 6 气！' },
  ];

  // 江湖行商遗物（28 件，改变招式运转的核心遗物每局唯一）。
  const relicCatalog = [
    { id:'abacus', name:'金算盘', tag:'积银增威', cost:160, color:'#ffd24d', unique:true, tip:'每存 500 两全队威力 +6%（最高 +36%），击败掉银 +20%。' },
    { id:'fire_gourd', name:'火油葫芦', tag:'全队灼烧', cost:180, color:'#ff7d38', tip:'全队普攻与技能 30% 概率点燃目标 2 秒；对燃烧敌人伤害提高 15%。' },
    { id:'jade_pendant', name:'吸星玉佩', tag:'极速回气', cost:190, color:'#7ce3e4', tip:'全队击败敌人额外回气 +2 点；施放绝技后立即返还 15 点真气。' },
    { id:'ice_mirror', name:'玄冰护心镜', tag:'守御反控', cost:170, color:'#8ee8ff', tip:'招架判定窗口延长 0.25 秒；全队受击时 25% 概率冻结周围敌军 1 秒。' },
    { id:'venom_bell', name:'五毒铜铃', tag:'异常增伤', cost:185, color:'#d8a0ff', tip:'全队对减速、定身、破甲或带毒目标造成的伤害额外提高 16%。' },
    { id:'wind_boots', name:'追风履', tag:'身法暴击', cost:165, color:'#9ef279', tip:'全队移速 +15%、踏风冷却 -15%；踏风后 3 秒内会心几率提高 20%。' },
    { id:'blood_seal', name:'修罗血印', tag:'连斩成长', cost:210, color:'#ff6d6d', tip:'每十连斩永久提高全队 3% 威力（至多 +30%），并立即回复全队 4% 气血。' },
    { id:'thunder_drum', name:'惊雷战鼓', tag:'技能连锁', cost:200, color:'#b8a4ff', tip:'全队每累计施放 5 次门派技能，自动在敌群引落天雷造成 220% 范围真伤。' },
    { id:'lotus_lamp', name:'长明琉璃盏', tag:'城灯续航', cost:195, color:'#ffbb55', tip:'城灯添油效率提高 30%。每击退一位首领，全队存活侠客恢复 15% 气血并疾攻 4 秒。' },
    { id:'iron_manual', name:'百炼谱', tag:'铸兵折扣', cost:175, color:'#9ad5ca', tip:'全队防御 +4；今后锻造兵器与研习武学的银两消耗降低 20%。' },
    { id:'combo_jade', name:'连环双鱼佩', tag:'合招强化', cost:220, color:'#ff9ac8', tip:'双人合招冷却缩短 22%，合招造成的伤害额外提高 25%。' },
    { id:'dragon_banner', name:'镇关虎符', tag:'工事增幅', cost:215, color:'#f2a65a', tip:'火油拒马、城头床弩与聚灵战鼓台的威力、频率与光环效果全面提高 35%。' },
    { id:'tide_slip', name:'潮汐玉简', tag:'轮转绝技', cost:135, color:'#9ce9d0', unique:true, star:'cdr', tip:'每位侠客施展过 A、S、D 后，下一次绝技威力和治疗增强 36%，调息缩短属性再提高这次增幅，至多额外 24%。施放后回 16 点基础真气。' },
    { id:'iron_echo', name:'赤铜护心', tag:'守御反震', cost:145, color:'#edac76', unique:true, star:'guard', tip:'护盾或金钟耗尽时震伤附近敌人并短晕小兵。防御越高，反震越重。每位侠客间隔 2.4 秒。' },
    { id:'hunt_order', name:'断锋军符', tag:'破招斩将', cost:145, color:'#f6c379', unique:true, star:'hunt', tip:'打断首领或挡住其直击时刻下 4 秒军符。全队对带符首领增伤 22%，攻击者的猎杀属性可将增幅提高到 36%。' },
    { id:'siege_scroll', name:'烽弩图', tag:'连斩城防', cost:125, color:'#d4a975', unique:true, tip:'建造城头床弩后，每十连斩装填一次齐射。齐射提前开火并多打两名敌人，间隔至少 2.5 秒。' },
    { id:'sword_box', name:'万剑归宗匣', tag:'弹幕风暴', cost:185, color:'#7ce8ff', unique:true, star:'speed', tip:'全队每累计 6 次普攻自动朝敌群齐射 4 柄扇形追踪飞剑，攻速越高触发越频繁！' },
    { id:'ricochet_pin', name:'子母连环镖', tag:'投射弹跳', cost:175, color:'#9ef5e8', unique:true, star:'reach', tip:'所有飞剑、毒镖、飞花与星刃额外弹跳 +1 次，每次弹跳伤害提升 15%！' },
    { id:'gu_worm', name:'蛊王金蚕', tag:'永续瘟疫', cost:195, color:'#c98cff', unique:true, star:'area', tip:'敌军身上的剧毒与圣火不再消退至 0（保底留 1 层），每 3 秒向周围未中毒者传染 1 层毒火！' },
    { id:'frost_fire_orb', name:'寒焰双生珠', tag:'冰火相激', cost:190, color:'#ff9e68', unique:true, star:'power', tip:'点燃敌军同时施加 2 秒寒霜减速；减速或定身敌军同时施加 2 秒圣火，轻松自闭环触发元素聚变！' },
    { id:'storm_flag', name:'九霄引雷旗', tag:'控场引雷', cost:185, color:'#c4a0ff', unique:true, star:'cdr', tip:'敌军被减速、晕眩或破甲时，30% 概率劈落一道穿透天雷并向邻近 2 人传导链电！' },
    { id:'blink_talisman', name:'缩地成寸符', tag:'自动踏风', cost:175, color:'#9ff598', unique:true, star:'haste', tip:'踏风距离 +18 格；自动模式下主控侠客每 7 秒自动智能踏风（优先打断首领或穿梭敌群）！' },
    { id:'xuanwu_plate', name:'玄武重甲', tag:'护盾震波', cost:190, color:'#ffd166', unique:true, star:'health', tip:'全队防御 +8；每 4 秒将自然回血与溢出治疗的 150% 化为护盾，带盾时每 2 秒向四周震出气浪！' },
    { id:'relic_beads', name:'舍利佛珠', tag:'受击回气', cost:180, color:'#ffe896', unique:true, star:'spirit', tip:'任意队友受击或格挡，全队回复 2 点真气；城灯受损时自动震退近城小兵并回油 25 点（12 秒冷）！' },
    { id:'mohist_blueprint', name:'墨家机关图', tag:'神机火雷', cost:180, color:'#80e5b8', unique:true, tip:'城关工事建造成本降 25%；每 4.5 秒从已建工事射出 1 枚追踪【神机火雷】飞向敌群爆破！' },
    { id:'fire_cart', name:'火龙出水车', tag:'城头火炮', cost:205, color:'#ff7442', unique:true, tip:'每 5 秒从雁回关城头齐射 5 枚火龙火箭轰炸敌阵，并在落点留 3 秒灼烧焦土！' },
    { id:'treasure_basin', name:'聚宝铜盆', tag:'存银生息', cost:170, color:'#ffe052', unique:true, tip:'每 20 秒获得存银的 3%（最多 35 两）。刷新行商、装备或武功返还 5 两。' },
    { id:'tiangang_stone', name:'天罡共鸣石', tag:'绝技幻影', cost:200, color:'#6ef0e0', unique:true, star:'force', tip:'任意侠客施放绝技时，额外召出 1 道随机门派大招虚影余波（天剑/金掌/毒针/火浪）协同轰炸！' },
    // ========== 六件高风险高收益「黑市禁宝」（伴随代价但收益逆天，每局唯一） ==========
    { id:'cursed_blade', name:'血契魔刃', tag:'黑市禁宝', cost:155, color:'#ff4d6d', unique:true, cursed:true, tip:'【禁宝】代价：全队气血上限 -20%。收益：全队威力 +45%、会心 +15%、击败回血 +6！' },
    { id:'greed_box', name:'贪婪魔匣', tag:'黑市禁宝', cost:145, color:'#ffaa33', unique:true, cursed:true, tip:'【禁宝】代价：敌军移速 +15%、伤害 +12%。收益：击败掉银 +40%。' },
    { id:'thunder_shackle', name:'狂雷枷锁', tag:'黑市禁宝', cost:150, color:'#a87bff', unique:true, cursed:true, tip:'【禁宝】代价：全队普攻间隔延长 30%。收益：小技能与绝技威力 +55%、全队调息 -18%！' },
    { id:'lone_banner', name:'孤城绝旗', tag:'黑市禁宝', cost:150, color:'#ff7f50', unique:true, cursed:true, tip:'【禁宝】代价：城灯上限 -120（保底 240）。收益：防御 +12、工事威力射速 +60%、城灯每 10 秒震退近敌！' },
    { id:'gu_altar', name:'万蛊血坛', tag:'黑市禁宝', cost:155, color:'#e056fd', unique:true, cursed:true, tip:'【禁宝】代价：自然与脱战回血归零。收益：场上每名带毒/火敌军给全队 +4% 威力（至多 +80%）与 +3% 攻速（至多 +60%）！' },
    { id:'war_drum_oath', name:'破釜战鼓', tag:'黑市禁宝', cost:150, color:'#ff6b6b', unique:true, cursed:true, tip:'【禁宝】代价：护盾获取减半。收益：军令状连本带利返还 2 倍、对精英首领增伤 +45%、首领登场全队立满真气！' },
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
  const STYLE_STARS = 7;
  function recommend(hero, budget, plan = defaultPlan(hero), learned = [], preferred = '') {
    if (plan === manual || learned.length >= budget) return learned.slice();
    const style = hero.schoolStyles.find(item => item.id === preferred);
    if (style && !learned.includes(style.node)) {
      learned = [...learned, ...route(hero, learned, style.node).slice(0, budget - learned.length)];
      if (learned.length === budget) return learned;
    }
    // 指定主修时先成就本脉七星，再回到原修行路线。手动配点和未指定主修的方案不受影响。
    if (style) {
      const branch = hero.nodes[style.node].branch;
      const stars = () => learned.filter(id => hero.nodes[id].branch === branch).length;
      const nodes = hero.nodes.filter(n => n.branch === branch).sort((a, b) => Number(b.type === 'key') - Number(a.type === 'key'));
      while (stars() < STYLE_STARS && learned.length < budget) {
        const next = nodes.find(n => !learned.includes(n.id) && n.links.some(id => !id || learned.includes(id)));
        if (!next) break;
        learned = [...learned, next.id];
      }
      if (learned.length === budget) return learned;
    }
    const r = routes[hero.index][plan];
    const path = learned.every((id, i) => id === r[i]) ? r : buildRoute(hero, plan, learned, Math.max(limit, budget));
    return path.slice(0, budget);
  }
  const isRanged = hero => ['wudang', 'tang', 'emei'].includes(hero.id);

  // 合并星图、支脉共鸣、天星灵珠、天星命格、英雄等级、主副双魂神兵、随身随机装备、江湖武功、黑市禁宝与奇遇增益计算实时属性。
  function attributes(hero, learned, level, weaponLevel = 0, weaponPath = -1, weaponSubPath = -1, gear = null, martials = null, advMods = null, keystone = '', teamSize = 1, gems = null, relics = null) {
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
    // 天星灵珠镶嵌加成（随所嵌支脉已点亮星数成长，达 5 星激活专属质变机制）
    p.gem5 = {};
    p.gemBurnMul = 0;
    p.gemSiegeBonus = 0;
    p.gemGoldBonus = 0;
    if (Array.isArray(gems)) {
      for (let bi = 0; bi < 3; bi++) {
        const gid = gems[bi];
        if (!gid) continue;
        const gdef = starGemCatalog.find(g => g.id === gid);
        const cnt = branchCounts[bi] || 0;
        if (!gdef) continue;
        if (cnt > 0) {
          for (const [k, v] of Object.entries(gdef.perStar || {})) {
            if (p[k] !== undefined) p[k] += Math.round(v * cnt * 10) / 10;
          }
          if (gid === 'gem_fire') p.gemBurnMul += cnt * .12;
          if (gid === 'gem_siege') p.gemSiegeBonus += cnt * .05;
          if (gid === 'gem_gold') p.gemGoldBonus += cnt * 3;
        }
        if (cnt >= 5) {
          p.gem5[gid] = true;
          if (gid === 'gem_blade') p.hunt += 35;
        }
      }
    }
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
    // 黑市禁宝静态属性加成与代价
    if (relics) {
      if (relics.cursed_blade) { p.health -= 20; p.power += 45; p.crit += 15; p.leech += 6; }
      if (relics.thunder_shackle) { p.cdr += 18; }
      if (relics.lone_banner) { p.guard += 12; }
      if (relics.war_drum_oath) { p.hunt += 45; }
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
    } else {
      p.weaponId = '';
    }
    p.weaponTier = weaponTierOf(weaponLevel);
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
    p.period = interval / Math.max(.25, 1 + p.speed / 100) * (p.united ? 1.25 : 1) * (relics?.thunder_shackle ? 1.3 : 1);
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
    // 低阶小招要贴近或聚怪才能打满，三阶恢复完整覆盖。绝技仍可用来救场。
    const reachFactor = slot === 3 ? 1 : Math.min(1, .84 + .08 * lv);
    const rawArea = (p.areaScale || 1) * (1 + lv * areaGrowth) * (1 + bonusArea) * reachFactor;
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
    const shieldBonus = s.id === 'yin' && lv >= 2 ? 6 : 0;
    const shield = s.shield ? Number((s.shield * (1 + lv * .11) * (hasWeapon(p, 'sunwheel') ? 1.3 : 1) + shieldBonus).toFixed(1)) : 0;
    const oil = s.oil ? Math.round(s.oil * (1 + lv * .12) + (lv >= 2 ? 25 : 0)) : 0;
    return { ...s, rank: lv + 1, power, basePower, scalingBonus, cooldown, reach, radius, arc, heal, shield, oil, areaMul };
  }

  const weaponCost = (level, discount = 1) => level >= MAX_WEAPON_LEVEL ? 0 : Math.round((balance.weaponCostBase + level * balance.weaponCostStep) * discount);
  const skillCost = (rank, discount = 1) => rank >= MAX_SKILL_RANK ? 0 : Math.round((balance.skillCostBase + (rank - 1) * balance.skillCostStep) * discount);

  globalThis.ChangMing = {
    heroes, route, connected, attributes, skillSpec, activeStyle, recommend, priorities, plans, manual, defaultPlan, limit, STYLE_STARS,
    balance, bonuses, stats, describe, refreshChart, weaponTiers, weaponTierOf, weaponCost, skillCost, skillLevels, insightPoints, hasWeapon,
    MAX_WEAPON_LEVEL, MAX_SKILL_RANK, BREAKTHROUGH_GAP, FAN_OUT_LEVEL, MAX_EXTRA_INSIGHT, MAX_LINK_RANK, MAX_MARTIAL_RANK, isRanged,
    fortDefs, relicCatalog, insightCost, SWITCH_WEAPON_COST, FUSE_WEAPON_COST, DUAL_LINK_COST, linkUpgradeCost,
    oilBuyCost, lampUpgradeCost, reviveBuyCost, qiBuyCost, bountyStake, shopRefreshCost, cargoRerollCost, CARGO_EXTRA_COST,
    gearRarities, gearEffects, gearRollCost, rollGearItem, rollGearShop,
    martialCatalog, martialRollCost, martialBuyCost, rollMartialShop,
    adventureCatalog, adventureCost,
    keystoneCatalog, KEYSTONE_MIN_POINTS, gadgetCatalog,
    starGemCatalog,
  };
})();

(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const origin = { x: 0, y: 0 };
  const dist = (a, b = origin) => Math.hypot(a.x - b.x, a.y - b.y);
  const pos = a => ({ x: a.x, y: a.y });
  const field = { right: 214, top: -37, bottom: 38 };
  // 侠客最右活动边界（对应画布 X ≈ 1038 / 1600 ≈ 屏幕宽度 64.9%），避免人物超过右侧 65%。
  const HERO_MAX_X = 123;
  const entryY = () => field.top + Math.random() * (field.bottom - field.top);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const { balance } = CM;
  // 全 15 组跨派合招（六大门派两两组合 C(6,2)=15，任意双人搭档皆有专属合招！）
  const duos = [
    { id:'fire', name:'毒火燎原', pair:['tang','spear'], color:'#ff9636', cooldown:1.35, power:1, tip:'圣火碰毒或带毒者倒下时引燃毒火，优先沿带毒目标连跳，末击爆燃。',
      focus:'毒火首个活目标多受 120% 威力伤害，最多跳两次。' },
    { id:'bell', name:'金钟护灯', pair:['shaolin','emei'], color:'#ffce48', cooldown:0.8, power:1, tip:'峨眉疗伤也治疗少林，溢出化为金钟。破盾、震地或蓄满后遇敌反震。',
      focus:'反震击碎敌人护甲，持续 3 秒。' },
    { id:'frost', name:'霜龙破阵', pair:['wudang','beggar'], color:'#73e8ff', cooldown:1.25, power:1, tip:'武当第三剑结霜，或丐帮扫中定身敌人，龙劲贯穿并向两侧溅出碎冰。',
      focus:'碎冰聚成一剑，追击离城最近的存活敌人。' },
    { id:'sword_rain_duo', name:'剑雨梨花', pair:['wudang','tang'], color:'#a7d4ff', cooldown:1.45, power:1, tip:'武当剑印遇剧毒时天降漫天淬毒剑雨，穿甲连击并叠毒定身。',
      focus:'淬毒剑雨额外追加两柄追踪剑斩向近城敌军。' },
    { id:'taiji_lotus', name:'太极红莲', pair:['wudang','emei'], color:'#a8f5e8', cooldown:1.5, power:1, tip:'剑印或剑阵遇落花印绽开青白太极红莲，真伤清群并为全队回血回 8 气。',
      focus:'太极莲绽额外为血量最低队友套上护盾。' },
    { id:'ice_fire', name:'冰火两仪', pair:['wudang','spear'], color:'#ff9b7a', cooldown:1.4, power:1, tip:'寒冰或剑印遇圣火引爆阴阳冰火漩涡，冻结普通敌军并施加 4 秒灼烧。',
      focus:'漩涡中心额外触发一道穿透真伤震爆。' },
    { id:'vajra_prison', name:'金刚剑狱', pair:['wudang','shaolin'], color:'#ffe07d', cooldown:1.55, power:1, tip:'少林破甲或震地遇飞剑降八方金刚剑柱，群晕破甲并返还少林 35 禅意。',
      focus:'剑柱持续压制敌军并延长破甲 3 秒。' },
    { id:'dragon_tiger', name:'降龙伏虎', pair:['shaolin','beggar'], color:'#ffd26b', cooldown:1.35, power:1, tip:'少林破甲遇丐帮破绽或击退轰出龙虎震岳波，附带少林防御加成重创群敌。',
      focus:'龙虎气浪震晕普通兵并给丐帮叠 1 层醉意。' },
    { id:'zen_venom', name:'禅毒破魔', pair:['shaolin','tang'], color:'#d9a4ff', cooldown:1.45, power:1, tip:'少林破甲或护阵遇剧毒震散毒瘴护罩，大范围破甲扩毒并赐少林 16% 护盾。',
      focus:'毒瘴爆散额外削弱附近敌军护甲 4 秒。' },
    { id:'buddha_flame', name:'佛焰焚天', pair:['shaolin','spear'], color:'#ff9e44', cooldown:1.45, power:1, tip:'少林破甲或震地遇圣火燃起不动明王烈焰金轮，灼烧群敌并令明教立燃战意。',
      focus:'烈焰金轮落地同时为全队回复 6 点真气。' },
    { id:'drunk_needles', name:'梨花醉雨', pair:['tang','beggar'], color:'#c4e878', cooldown:1.3, power:1, tip:'丐帮破绽或醉意遇剧毒疾射必暴扇形淬毒暴雨针，并给丐帮再叠 2 层醉意。',
      focus:'暴雨毒针必定暴击且无视敌军护甲。' },
    { id:'lotus_miasma', name:'落英瘴海', pair:['tang','emei'], color:'#f29ae6', cooldown:1.5, power:1, tip:'剧毒遇落花印绽开曼陀罗毒莲，范围扩毒真伤同时疗伤全队并添灯油 10 点。',
      focus:'毒莲绽放额外引爆目标身上落花印。' },
    { id:'drunk_petals', name:'醉花荫下', pair:['emei','beggar'], color:'#ffb3c6', cooldown:1.55, power:1, tip:'丐帮醉意或连招遇落花印掀飞花飓风，全队疾攻 3 秒、小技能减冷 1.5 秒。',
      focus:'飞花飓风同时引爆周围敌军落花印。' },
    { id:'karma_flame', name:'业火慈航', pair:['emei','spear'], color:'#ff7f8f', cooldown:1.45, power:1, tip:'圣火遇落花印降下红莲业火光柱，焚烧近敌、城灯添油 18 点并疗伤全队。',
      focus:'红莲业火额外为全队叠加一层护盾。' },
    { id:'fire_dragon', name:'火龙醉天', pair:['beggar','spear'], color:'#ff793b', cooldown:1.4, power:1, tip:'丐帮醉意或击退点燃圣火，喷出三路必暴醉火游龙贯穿敌阵并留 3 秒焦土。',
      focus:'醉火游龙必定暴击并延长目标圣火灼烧。' },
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
    { name:'引火诀', value:24, kind:'扩散', tip:r => `招式范围提高 ${Math.round(spread(r) * 1.1)}%，余劲、传火与金钟半径增加 ${Math.round(spread(r) * 10) / 10} 格。` },
    { name:'回风剑谱', value:1.15, kind:'追击', tip:r => `每第三击发出两道 ${pct(pursuit(r))} 威力的追剑，优先拦截近城敌人。` },
    { name:'凝焰诀', value:12, kind:'破敌', tip:(r, duo) => `对精英和首领增伤 ${hunt(r)}%，合招增强 ${pct(linkGain(r))}。${duo?.focus || '依主合招改变招式。'}` },
    { name:'惊雷步', value:1.75, kind:'踏风', tip:r => `踏风落地引雷，造成 ${pct(lightning(r))} 范围伤害。踏风冷却缩短 ${pct(dashCut(r))}。` },
    { name:'余烬护体', value:0.35, kind:'护身', tip:r => `合招或绝技给气血比例最低的存活侠客加 ${pct(ward(r))} 护盾，最多积存 38%。` },
    { name:'长明灯心', value:14, kind:'续航', tip:r => `每十连斩，全队存活侠客恢复 ${pct(recovery(r))} 气血，关灯添油 ${oil(r)} 点。` },
    { name:'奇门遁甲', value:1.4, kind:'机关', tip:r => `工事伤害与频率提高 ${Math.round(14 * Math.sqrt(r))}%，每施放 4 次技能投出 ${pct(mineDmg(r))} 威力的追踪奇门火雷。` },
    { name:'混元真诀', value:14, kind:'元素', tip:r => `异常状态与暴击伤害提高 ${elemGain(r)}%，触发毒火或控制时 25% 概率附加额外破甲或寒霜。` },
  ];
  const bookSets = [
    { name:'回风剑雨', color:'#8ee6d6', stages:['追剑命中后，各向近敌分出最多 2 道飞剑。', '每把追剑最多分出 4 道飞剑，分剑威力提升。'] },
    { name:'雷火破军', color:'#d0b6ff', stages:['普通踏风穿过精英或首领，落雷连击附近最多 3 人。', '落雷连击扩大至 5 人，并破甲 2.5 秒。'] },
    { name:'长明同耀', color:'#ffe09b', stages:['每十连斩，存活侠客各获 12% 气血护盾和 12 点基础真气。', '护盾升至 19%，基础真气升至 18 点，小技能调息缩短 1.2 秒。'] },
    { name:'奇门星爆', color:'#ff9e68', stages:['奇门火雷与工事命中引爆敌军毒火与印记，造成范围元素冲击。', '元素冲击向周围连锁弹射 2 次，并增强额外投射、落雷与元素冲击伤害。'] },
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
  const ANCHOR_MAX_X = 122;
  const stand = (i, anchorX = DEFAULT_ANCHOR_X) => ({
    x: clamp(anchorX + [0, -10, -10, -18][i], 8, HERO_MAX_X),
    y: [0, -16, 16, 0][i],
  });
  const PARRY = { window:15, cooldown:72, gain:20, duration:90, recovery:4 };
  const PURSUIT = { lock:3, window:1.8, followups:2, troop:.28, elite:.16, chief:.06 };
  const DASH_WIDTH = 13;
  const guardState = () => ({ parryEnd:-1, parryReady:0, parryHit:false, focusEnd:0,
    parries:0, parryBlock:0, parryQi:0 });
  const member = (index, slot, anchorX = DEFAULT_ANCHOR_X) => ({
    index, level: 1, xp: 0, ...stand(slot, anchorX), hp: CM.heroes[index].base[0], qi: balance.initialQi,
    hit: -10, walk: 0, left: false, ready: 0, invuln: 0, revive: 0, dashAt: 0, pursuit: null, swings: 0, hits: 0,
    action: '', strikeAt: 0, span: 0,
    fast: 0, charged: false, pose: -1, plan: CM.defaultPlan(CM.heroes[index]), learned: [], keystone: '',
    gems: ['', '', ''], gemShieldAt: 4, dashCritReady: false,
    skillRanks: [1, 1, 1, 1], skillPoints: 0, chainIndex: -1, chainCue: null, weaponLevel: 0, weaponPath: -1, weaponSubPath: -1,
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
    troop('弯刀兵', 42, 20, 9, 11, 1.45, 0, 40), troop('快刀骑', 51, 26, 17, 13, 1.35),
    troop('铁面卫', 146, 36, 8, 13, 1.8, 30, 44), troop('火弩手', 63, 26, 9, 46, 2.1, 0, 64), troop('战鼓使', 116, 29, 10, 14, 1.6, 15),
    troop('断旗校尉', 470, 50, 10, 16, 1.7), troop('逐风使', 540, 45, 16, 17, 1.35),
    troop('玄甲将', 700, 60, 9, 16, 1.9, 30), troop('烽镝侯', 640, 53, 10, 44, 1.8),
    troop('双影客', 750, 54, 13, 16, 1.3), troop('朔夜王', 950, 68, 12, 18, 1.5, 18),
  ];
  // 快刀骑能在第一波弯刀兵抵达时追上队伍。铁面卫初登场时带一名侧翼火弩手。
  const debuts = [[5, 1], [15, 3], [23, 2], [36, 4]];
  const difficultyAnchors = [
    { health:.85, damage:.9, pace:.85, speed:.92, bossHealth:1.4, rest:4 },
    { health:1.25, damage:1.1, pace:1.05, speed:1.02, bossHealth:2.1, rest:3.2 },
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
  const moveInfo = (id, name, windup, power, hint) => ({ id, name, windup: Number((windup + .15).toFixed(2)), power, hint });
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
  const windupTicks = foe => foe.boss ? 12 : 6;
  const ROUND_TICKS = 12 * 60 * 30;
  const CONTACT = .34;
  const swordForms = ['swordPoint', 'swordArc', 'drawSword'];
  // 三条本门连式一直可选。第四条随主修心法更换，研习进度仍按技能槽保留。
  const chain = (id, name, first, next, tip) => ({ id, name, first, next, tip });
  const chainArts = {
    wudang: [
      chain('moon', '流云挑月', 1, 0, '剑牢挑起小兵。接剑气，阵心两道飞剑交错追斩。'),
      chain('sheathe', '燕返入鞘', 0, 2, '两仪收剑，从剑气尽头向当前位置拔剑回斩，沿途重新刻印。'),
      chain('bind', '移星锁阵', 1, 2, '两仪在原剑牢远端收阵，把散兵牵回阵心，再冻住。'),
    ],
    shaolin: [
      chain('mountain', '金刚挑山', 1, 0, '伏虎让受护人脚下升起杖风，挑起小兵后再砸落。'),
      chain('fault', '裂地三叠', 0, 2, '狮吼沿伏虎的出手方向震出三道地裂，逐段破甲，末段挑空。'),
      chain('temple', '梵钟随身', 1, 2, '狮吼在受护人身边连响三声钟，每响为近友加盾并推开敌兵。'),
    ],
    tang: [
      chain('scatter', '雾里穿花', 1, 0, '透骨引动雾心，四枚弧镖分头索敌。只剩一人时四镖齐射。'),
      chain('scissors', '回轮剪影', 2, 0, '透骨牵动飞轮折返点，两次毒刃往返切过你现在的位置。'),
      chain('snare', '天罗地网', 1, 2, '从雾心到飞轮尽头绷出毒索，三次收紧，定身并叠毒。'),
    ],
    emei: [
      chain('relay', '飞花渡水', 0, 1, '从拂花落点发出两朵追花，各可再弹两人。莲心受护人额外回血。'),
      chain('root', '青莲缠枝', 2, 0, '拂花催生三轮莲根，在甘露原址绊住敌人并刻下落花印。'),
      chain('twins', '双生并蒂', 1, 2, '甘露另开一座小莲池，跟着莲心受护人移动，疗伤三次并加速出手。'),
    ],
    beggar: [
      chain('throw', '擒龙摔碑', 1, 0, '擒龙聚敌后挑起小兵。接龙掌，在聚敌点砸出震波并打出破绽。'),
      chain('shadow', '醉影双龙', 2, 0, '醉步原地留影，接龙掌时影子沿同一方向再推出一掌。'),
      chain('vortex', '倒卷珠帘', 2, 1, '醉步起点到擒龙落点间的敌兵被卷向落点，随后遭到横扫。'),
    ],
    spear: [
      chain('pillar', '焰柱冲天', 1, 0, '炎枪点燃原火墙，三根火柱依次挑飞小兵并叠上圣火。'),
      chain('ember', '烬火追魂', 0, 2, '引爆追踪炎枪锁定的敌人，在其脚下连爆两次。目标倒下则在原址起火。'),
      chain('beacon', '两烽对燃', 1, 2, '引爆使原火墙两端向中央卷火，裹住敌兵并在墙心炸开。'),
    ],
  };
  const awakenings = {
    wudang: { name: '星河倒悬', tip: '两剑错身贯穿七截阵，七星聚成重剑，直坠阵心。' },
    shaolin: { name: '金刚伏魔', tip: '神掌收拢小兵，杖风挑空。金钟落地，震落敌人并破甲。' },
    tang: { name: '千机夜雨', tip: '针雨两翼先后张开，各射四枚追魂镖。优先追击毒层最深的敌人。' },
    emei: { name: '万莲同生', tip: '从气血比例最低的队友开始，护身莲逐人绽放，为近友加盾，缠住敌兵。' },
    beggar: { name: '翻江倒海', tip: '青龙卷起小兵绕身回旋。趁势踏风，带着他们换位，落地时一起摔下。' },
    spear: { name: '金乌回日', tip: '两翼火浪由外向内依次回卷。金乌从出枪处冲天，挑飞近敌。' },
  };
  // 先读旧印再附新印。单发不能靠自己刚施加的状态斩杀，第二段才可以接上。
  const sweepMarks = {
    wudang: { name: '剑印或定身', has: (e, t) => e.swordMark > 0 && e.swordMarkEnd > t || e.root > t },
    shaolin: { name: '破甲', has: (e, t) => e.broken > t },
    tang: { name: '中毒', has: (e, t) => e.poison > 0 && e.poisonEnd > t },
    emei: { name: '落花印或刚花绽', has: (e, t) => e.lotusMark > 0 && e.lotusMarkEnd > t || e.bloomCd > t },
    beggar: { name: '破绽', has: (e, t) => e.expose > t },
    spear: { name: '燃烧', has: e => e.burn > 0 },
  };
  const canSweep = (id, e, t) => !e.boss && !e.elite && !e.prop && sweepMarks[id].has(e, t);
  const guidedStyles = new Set(['sword_return', 'mine_mist', 'petal_relay', 'drunk_return', 'fuse_line']);
  // 遗物追式使用三招中余下的一招。数据也供星图试配、行商和战场提示读取。
  const styleById = new Map(CM.heroes.flatMap(hero => hero.schoolStyles.map(style => [style.id, style])));
  function styleChain(id, first, next, name, tip, wake, effect, follow, echo) {
    const style = styleById.get(id);
    style.art = { ...chain(id, name, first, next, tip), extra: 3 - first - next,
      wake: { name: wake, tip: effect + (guidedStyles.has(id) ? '手动可拖 E 指定首击。' : '') }, follow, echo };
  }
  styleChain('frost_array', 1, 0, '霜刃开匣', '从寒极阵向两侧绽开三道冰剑，封住阵口。',
    '千山雪崩', '冰潮从剑牢逐段推向落剑处，每段先冻后碎。', '碎玉', '震碎阵心寒冰。觉醒后再从冰潮尽头追冻残兵。');
  styleChain('array_yin', 1, 2, '三才归阵', '三方飞剑同时内收，把敌人拖回剑牢。',
    '周天剑轮', '以原剑牢为轴，六道贯穿剑光依次旋过半周。', '点睛', '从阵心补一记定向穿刺。觉醒后剑轮收束，重剑镇阵。');
  styleChain('sword_return', 2, 0, '踏影拔剑', 'D 后接 A，剑影从回剑前的位置追到身边，再沿剑锋拔斩。',
    '飞星逐影', '在敌群间连续五次穿身追斩，优先切入还没斩过的人群。', '藏锋', '从身旁飞剑封住新剑牢。觉醒后剑影沿最后一刀返身贯穿。');
  styleChain('guardian_bell', 1, 2, '双钟护法', '受护人身边连响两钟，给近友加盾并推开敌兵。',
    '不动明王', '金钟跟随受护人。先收敌，再连续三次压落，边走边清路。', '叩钟', '伏虎在受护人脚下挑空砸落。觉醒时少林身边也会震出三圈护盾。');
  styleChain('roar_route', 2, 0, '狮王开路', '沿 D 的推阵方向追出三道地裂，在远端挑空。',
    '万壑雷音', '三列震波沿开道方向从近到远犁过敌阵。', '回山', '把前方小兵拉回中路。觉醒后远端再掀起逆向震波。');
  styleChain('zen_charge', 0, 1, '渡江伏魔', '突进起点和落点同时牵敌，沿来路接连震地。',
    '步步生莲', '脚下连续五次落掌破甲，移动或踏风可改写掌印路径。', '伏浪', '将原路敌兵牵到身边。觉醒时长棍沿走过的路再扫一次。');
  styleChain('carry_mist', 1, 2, '双雾引丝', '在雾心与飞轮折返点之间收紧毒丝，两端同时爆毒。',
    '雾隐千机', '原雾与折返点架起两座镖匣，交替追射带毒敌人。', '并弩', '两端朝透骨方向同时起针。觉醒时双匣之间再织三层毒网。');
  styleChain('wheel_lance', 2, 0, '折轮破竹', '透骨在飞轮折返点折向，再反穿到身后。',
    '孔雀开屏', '以折返点为起点，朝透骨方向逐次展开七路穿甲毒针。', '回针', '从毒雾反穿轮心。觉醒时七路针尾各自向轮心回收。');
  styleChain('mine_mist', 1, 0, '三叠惊雷', '沿透骨方向从雾心依次布下三枚延时毒雷。',
    '十面埋伏', '五枚毒雷轮流锁定敌群，在活敌脚下连环起爆。', '引信', '飞轮引爆沿途毒线。觉醒时每颗雷再炸出两枚弹射镖。');
  styleChain('moving_spring', 2, 1, '莲舟渡厄', '莲池携带者带着三轮回春波游走，疗伤并加快出手。',
    '碧海潮生', '随莲舟连开四次护身莲，每次向敌群飞出两朵弹射花。', '分莲', '在莲舟身旁扎根缠敌。觉醒时峨眉身旁同步开出回春波。');
  styleChain('petal_relay', 0, 1, '花间递雪', '从莲心选中的落点飞出三朵花，每朵接力弹跳三次。',
    '落英缤纷', '花种在五处敌群之间接力，逐次缠住近敌并向外传花。', '留香', '甘露处再放两朵飞花。觉醒时每次传花都会留下延迟绽放的莲根。');
  styleChain('karma_flurry', 2, 0, '红莲引劫', '从甘露池沿拂花方向铺出三朵业火莲，灼烧并刻印。',
    '焚世霞光', '以原莲池为心，先燃莲心，再向外绽开六瓣业火。', '还愿', '受护人脚下开一朵火莲。觉醒后六瓣合拢，莲心再爆。');
  styleChain('drunk_return', 2, 0, '醉影夹击', '醉步起点与本体同时出掌，在龙掌前方夹击。可再按 D 折返。',
    '醉仙过隙', '醉影在敌群间闪身五次，最后一掌从起点扫回本体。', '借影', '起点再出擒拿，将小兵拖到身旁。觉醒每次闪身后补一记落掌。');
  styleChain('dragon_spot', 1, 2, '擒龙落渊', '在擒拿落点把小兵挑空，随后摔落。醉步可先撤出包围。',
    '苍龙入海', '从远处擒拿点卷起小兵，带回身边重摔。踏风可改变落点。', '翻鳞', '龙掌从擒拿点震开一路。觉醒重摔后，龙劲追向附近残兵。');
  styleChain('cyclone_rod', 0, 1, '绞风夺路', '沿飞棒去路来回旋扫，把两端的小兵卷到棒路中央。',
    '横扫千军', '以飞棒中点为轴，竹杖旋扫五次，最后震碎阵心。', '泼酒', '醉步点燃棒路中央。觉醒时每一棒都在杖尖留下爆燃酒火。');
  styleChain('cross_wall', 1, 2, '两烽齐发', '横墙两端向前喷出火舌，在墙心同时爆燃。',
    '烽火连城', '整面横墙连续四次向前推进，逐排点燃敌军。', '穿烽', '枪锋贯穿横墙中线。觉醒时火墙两翼各留下一列延迟火柱。');
  styleChain('fuse_line', 0, 2, '星火过营', '沿引爆火线穿敌，再从火线尽头寻找两群活敌传火。',
    '火凤燎原', '火种优先寻找燃烧目标，连续六次转向，飞行路径和落点都会灼伤敌人。', '添薪', '在新火墙上再起三根火柱。觉醒时每次转火都留下复燃余烬。');
  styleChain('flame_lance', 1, 0, '踏焰穿云', '沿突进路线再过一枪，落点挑飞小兵。',
    '赤骑破军', '从冲枪起点向绝技方向冲出三列火骑，终点挑空。', '回马', '沿冲枪原路回刺。觉醒时三列火骑从远端折返。');
  const CHAIN = { window: 72, quick: 30, awaken: 90, rank: 2, ultRank: 3, hits: 42, style: 3, stars: CM.STYLE_STARS };
  const chainReady = (h, art) => !!art && h.skillRanks[art.first] >= CHAIN.rank && h.skillRanks[art.next] >= CHAIN.rank;
  const chainAt = (hero, style, index) => index === CHAIN.style ? style?.art : chainArts[hero.id][index];
  const chainOptions = (hero, style) => style ? [...chainArts[hero.id], style.art] : chainArts[hero.id];
  const awakeningFor = (hero, art) => art?.wake || awakenings[hero.id];
  const airHeight = (e, now) => {
    if (!(e.airEnd > now && now >= e.airStart)) return 0;
    const u = (now - e.airStart) / (e.airEnd - e.airStart);
    return 4 * u * (1 - u) * (e.light ? .98 : .74) * (e.airForce || 1);
  };
  const chainMotions = ['rise', 'slam', 'cut', 'pull', 'freeze', 'quake', 'ward', 'toxin', 'snare', 'root', 'spring', 'push', 'fire', 'inferno', 'lotus', 'volley',
    'shard', 'mine', 'karma', 'staff', 'phantom', 'wine', 'pursue'];
  // 减缓英雄升级速度：前期平缓递进，10-12 分钟达到满构筑，避免开局迅速满级。
  const need = level => Math.max(8, Math.round(balance.xpBase + (level - 1) * balance.xpStep + Math.pow(level - 1, 1.8) * balance.xpCurve));
  const closest = (a, b) => a.x - b.x || Math.abs(a.y) - Math.abs(b.y) || a.id - b.id;
  const live = e => !!e && e.hp > 0;
  const activeZone = (z, tick) => tick < z.start + z.gap * z.count;
  // 预排的连招只占若干帧，不能挤掉火径、酒坛、禅链等常驻地面效果的名额。
  const roomForZone = (s, limit = 28) => s.zones.length < limit ||
    s.zones.reduce((n, z) => n + (z.id !== 'chain' ? 1 : 0), 0) < limit;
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
  const zoneTypes = ['array', 'mist', 'needles', 'whirl', 'wall', 'spring', 'wheel', 'prisonField', 'flameSea', 'bagua', 'zenChain', 'wineFire', 'rodWheel', 'lotusRoots', 'chain'];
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
  function clampHero(h) {
    h.x = clamp(h.x, 3, HERO_MAX_X);
    h.y = clamp(h.y, field.top, field.bottom);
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
        active: 0, team: [member(index, 0, startAnchor)], tick: 0, kills: 0, bosses: 0, serial: 0, oil: balance.oil,
        anchorX: startAnchor,
        spawnAt: 1, troopsResumeAt: 0, escort: false, bossAt: balance.bossPeriod, chiefIndex: 0, bossY: entryY(),
        enemies: [], debuts: 0, gold: balance.gold, forgeStones: 0, extraInsight: 0,
        forts: { barricade: 0, ballista: 0, censer: 0, tower: 0 }, fortTimers: { barricade: 0, ballista: 0, censer: 0, tower: 0 }, towerShots: 0,
        lampLevel: 0, oilBuys: 0, reviveBuys: 0, qiBuys: 0, qiBuyAt: 0,
        relics: {}, shop: [], shopRefreshes: 0, bloodStacks: 0, skillCastCount: 0,
        starGems: {}, loneBannerAt: 10,
        gearShop: CM.rollGearShop(1, 0), gearRolls: 0,
        martials: {}, martialShop: CM.rollMartialShop(), martialRolls: 0,
        adventure: null, adventuresDone: 0, adventureMods: {}, adventureLog: [], lastAdventureId: '',
        gadgets: { bomb: 0, frost: 0, wine: 0, array: 0 }, gadgetReady: {},
        frostBoostUntil: 0, wineBoostUntil: 0, phantoms: [],
        interestAt: 20, fireCartAt: 5, mohistMineAt: 4.5,
        swordBoxSwings: 0,
        xuanwuAt: 4, beadsCd: 0, guSpreadAt: 3,
        dualLink: false, linkRanks: duos.map(() => 1), linkAts: duos.map(() => 0),
        bounty: null, bountiesWon: 0,
        combo: 0, comboAt: -9, comboBest: 0,
        link: -1, linkAt: 0, triggers: duos.map(() => 0), fire: null,
        books: books.map(() => 0), bookUses: bookSets.map(() => 0), openingCache: null, cargo: [], voyages: [], docked: 0, fires: [],
        links: duos.map(() => ({ damage: 0, kills: 0, absorbed: 0 })),
      };
      const s = this.s;
      // 旧局只在续守时拆分已有修为，后续招募一律使用 member 的初始值。
      for (const h of s.team) {
        h.level ??= s.level ?? 1;
        h.xp ??= s.xp ?? 0;
      }
      delete s.level;
      delete s.xp;
      s.difficulty = this.difficulty.id;
      delete s.lamps;
      delete s.lampAt;
      s.anchorX = clamp(Number.isFinite(s.anchorX) ? s.anchorX : startAnchor, ANCHOR_MIN_X, ANCHOR_MAX_X);
      s.troopsResumeAt ??= 0;
      s.forgeStones ??= 0;
      s.extraInsight = 0;
      s.forts = { barricade: 0, ballista: 0, censer: 0, tower: 0 };
      s.fortTimers = { barricade: 0, ballista: 0, censer: 0, tower: 0 };
      s.towerShots ??= 0;
      s.lampLevel = 0;
      s.oilBuys = 0; s.reviveBuys = 0; s.qiBuys = 0; s.qiBuyAt = 0; s.bounty = null;
      s.relics = {};
      s.shop = [];
      s.shopRefreshes = 0;
      s.bloodStacks ??= 0;
      s.skillCastCount ??= 0;
      s.starGems = {};

      s.loneBannerAt ??= 10;

      s.gearShop = [];
      s.gearRolls = 0;
      s.martials ??= {};
      if (!Array.isArray(s.martialShop) || !s.martialShop.length) s.martialShop = CM.rollMartialShop(s.martials);
      s.martialRolls ??= 0;
      s.adventure = null;
      s.adventuresDone = 0;
      s.adventureMods = {};
      s.adventureLog = [];
      s.lastAdventureId = '';
      s.gadgets = { bomb: 0, frost: 0, wine: 0, array: 0 };
      s.gadgetReady = {};
      // 已移除多人物、合招与门派神兵：旧存档载入时保留当前主控侠客并清空对应字段。
      if (s.team.length > 1) s.team = [s.team[s.active] || s.team[0]];
      s.active = 0;
      s.link = -1;
      s.dualLink = false;
      s.forgeStones = 0;
      for (const ally of s.team) {
        ally.gems = ['', '', ''];
        ally.learned = [];
        ally.keystone = '';
        ally.schoolStyle = '';
        ally.plan = CM.manual;
        ally.skillPoints = 0;
        ally.weaponLevel = 0;
        ally.weaponPath = -1;
        ally.weaponSubPath = -1;
        ally.gear = null;
        ally.auto = true;
      }
      s.frostBoostUntil ??= 0;
      s.wineBoostUntil ??= 0;
      s.phantoms ??= [];
      s.interestAt ??= 20; s.fireCartAt ??= 5; s.mohistMineAt ??= 4.5;
      s.swordBoxSwings ??= 0;
      s.xuanwuAt ??= 4; s.beadsCd ??= 0; s.guSpreadAt ??= 3;

      s.dualLink ??= false;
      s.linkRanks ??= duos.map(() => 1);
      while (s.linkRanks.length < duos.length) s.linkRanks.push(1);
      s.linkAts ??= duos.map(() => 0);
      while (s.linkAts.length < duos.length) s.linkAts.push(0);
      while (s.triggers.length < duos.length) s.triggers.push(0);
      while (s.links.length < duos.length) s.links.push({ damage: 0, kills: 0, absorbed: 0 });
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
        h.chainIndex ??= chainArts[CM.heroes[h.index].id].findIndex(art => chainReady(h, art));
        h.weaponLevel ??= 0;
        h.weaponPath ??= -1;
        h.weaponSubPath ??= -1;
        h.gear ??= null;
        h.dashCritUntil ??= 0;
        h.keystone ??= '';
        if (!Array.isArray(h.gems) || h.gems.length !== 3) h.gems = ['', '', ''];
        h.gemShieldAt ??= 4;
        h.dashCritReady ??= false;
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
      this.moveStick = null;
      if (!saved) {
        this.h.plan = CM.manual;
        this.h.schoolStyle = '';
        this.h.keystone = '';
        this.h.learned = [];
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
    get fee() { return 0; }
    get maxOil() { return Math.max(240, balance.oil + (this.s.lampLevel || 0) * 120 - (this.relicCount('lone_banner') ? 120 : 0)); }
    setAnchor(x) {
      const next = clamp(Math.round(Number(x) || DEFAULT_ANCHOR_X), ANCHOR_MIN_X, ANCHOR_MAX_X);
      this.s.anchorX = next;
      return next;
    }
    // 左手虚拟摇杆输入（仅运行期生效，不写入存档），控制当前主控侠客自由走位。
    setMoveStick(dx, dy) {
      const len = Math.hypot(dx || 0, dy || 0);
      if (!Number.isFinite(len) || len < .08) {
        this.moveStick = null;
        return;
      }
      const power = Math.min(1, len);
      this.moveStick = { x: (dx / len) * power, y: (dy / len) * power, power };
    }
    relicCount(id) { return this.s.relics?.[id] || 0; }
    martialRank(id) { return this.s.martials?.[id] || 0; }
    hasTeamKeystone(id) {
      return this.s.team.some((m, i) => live(m) && (this.stats?.[i]?.keystone === id || (m.keystone === id && m.learned.length >= CM.KEYSTONE_MIN_POINTS)));
    }
    get shopDiscount() {
      return this.hasTeamKeystone('gold_rain') ? 1.15 : 1;
    }
    get forgeDiscount() { return Math.pow(.8, Math.min(3, this.relicCount('iron_manual'))) * this.shopDiscount; }
    fortCost(id) {
      const def = CM.fortDefs.find(f => f.id === id);
      const lv = this.s.forts?.[id] || 0;
      if (!def || lv >= 3) return 0;
      const blueprint = this.relicCount('mohist_blueprint') ? .75 : 1;
      return Math.round(def.costs[lv] * blueprint * this.shopDiscount);
    }
    recalcTeam(healRatio = true) {
      const s = this.s;
      const prevMax = this.stats.map(st => st?.max || 1);
      this.stats = s.team.map(h => this.attributes(h));
      s.oil = Math.min(s.oil, this.maxOil);
      if (healRatio) s.team.forEach((h, i) => {
        if (live(h)) h.hp = Math.min(this.stats[i].max, Math.max(1, h.hp * this.stats[i].max / prevMax[i]));
      });
    }
    attributes(h) {
      const s = this.s;
      const hero = CM.heroes[h.index];
      const p = CM.attributes(
        hero, h.learned, h.level,
        h.weaponLevel || 0, h.weaponPath ?? -1, h.weaponSubPath ?? -1,
        h.gear || null, s.martials || null, s.adventureMods || null,
        h.keystone || '', s.team.length,
        h.gems || null, s.relics || null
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
    skillInfo(slot, h = this.h, rank = h.skillRanks[slot]) {
      const idx = this.s.team.indexOf(h);
      const p = this.stats[idx] || this.attributes(h);
      const hero = CM.heroes[h.index];
      let bonusArea = 0;
      if (hero.id === 'shaolin' && h.taunt > this.time && slot === 2) bonusArea += .35;
      if (hero.id === 'shaolin' && CM.hasWeapon(p, 'dharma') && slot === 0) bonusArea += .2;
      if (hero.id === 'emei' && CM.hasWeapon(p, 'jadeflute') && slot === 2) bonusArea += .25;
      if (hero.id === 'beggar' && slot === 3) bonusArea += (h.passive || 0) * .06;
      if (hero.id === 'spear' && CM.hasWeapon(p, 'crimson_spear') && h.charged) bonusArea += .3;
      const spec = CM.skillSpec(hero, slot, p, rank, bonusArea);
      const style = p.schoolStyle;
      if (slot === 3 && h.chainIndex === CHAIN.style && this.chainCue(h)?.slot === 3 &&
          h.skillRanks[3] >= CHAIN.ultRank && guidedStyles.has(style?.id) && this.isManual(h)) {
        // 团队治疗和自身旋风仍以人物为中心，拖 E 只给觉醒的第一跳指定去向。
        return { ...spec, aimable: true, guide: true, aimRange: Math.max(spec.reach, 82) };
      }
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
            if (echo) return { ...chosen, name: p.schoolRelic ? '鬼影闪' : '醉影归步', shape: 'step', aimable: true, aimRange: 26, anchor: echo, backStep: true };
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
      // 所有门派主动小招均按当前阶位范围完整命中，确保所见即所得并展现完整门派招式特效。
      if (this.isManual(h)) {
        if (spec.id === 'drunk') return { ...spec, aimable: true, shape: 'step', aimRange: 22 };
        if (spec.id === 'heal') return { ...spec, aimable: true, aimRange: allyAim() };
      }
      return spec;
    }
    openingForm(h = this.h) { return h.level < CM.FAN_OUT_LEVEL && h.weaponPath < 0; }
    chainArt(h = this.h) {
      const art = chainAt(CM.heroes[h.index], this.stats[this.s.team.indexOf(h)].schoolStyle, h.chainIndex);
      return chainReady(h, art) ? art : null;
    }
    chainCue(h = this.h) {
      return h.chainCue && live(h) && h.chainCue.until > this.s.tick ? h.chainCue : null;
    }
    sevenStars() {
      const { schoolStyle, branchCounts } = this.p;
      return !!schoolStyle && branchCounts[this.hero.nodes[schoolStyle.node].branch] >= CHAIN.stars;
    }
    buyInsight() { return false; }
    // ========== 刷武功：刷新藏经阁书架与习得/升重江湖绝学 ==========
    refreshMartialShop() {
      const s = this.s, cost = Math.round(CM.martialRollCost(s.martialRolls || 0) * this.shopDiscount);
      if (!s.martialShop.length || s.gold < cost) return false;
      s.gold -= cost;
      if (this.relicCount('treasure_basin')) s.gold += 5;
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
      const otherOffers = s.martialShop.filter((_, i) => i !== shopIdx);
      const next = CM.rollMartialShop(s.martials, otherOffers).find(id => !otherOffers.includes(id));
      if (next) s.martialShop[shopIdx] = next;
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
    // 只分享入队以后的战果。奇遇的比例经验按各自下一级的需求计算。
    grantExperience(amount, relative = false) {
      if (!(amount > 0) || !Number.isFinite(amount)) return;
      const gains = [];
      this.s.team.forEach((h, slot) => {
        h.xp += relative ? Math.ceil(need(h.level) * amount) : Math.round(amount);
        if (h.xp < need(h.level)) return;
        const before = this.stats[slot], points = h.skillPoints;
        while (h.xp >= need(h.level)) {
          h.xp -= need(h.level);
          h.level++;
        }
        gains.push({ slot, before, points: h.skillPoints - points });
      });
      if (gains.length) {
        this.recalcTeam();
        this.emit('level', gains);
      }
    }
    get bountyMultiplier() { return 1.5; }
    get time() { return this.s.tick * STEP; }
    get cleared() { return this.s.oil > 0 && this.s.tick >= ROUND_TICKS; }
    get ended() { return this.cleared || this.s.oil <= 0; }
    get remaining() { return Math.max(0, ROUND_TICKS - this.s.tick) * STEP; }
    pointsFor() { return 0; }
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
      const masterCdr = this.hasTeamKeystone('duo_master') ? .65 : 1;
      const cd = duos[idx].cooldown * Math.max(.45, 1 - (rank - 1) * .08) * jadeCdr * masterCdr;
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
      const masterMul = this.hasTeamKeystone('duo_master') ? 1.45 : 1;
      return (duos[idx]?.power ?? 1) * (1 + linkGain(this.s.books[2])) * (1 + (rank - 1) * .22) * jadeMul * masterMul;
    }
    get linkPower() { return this.linkPowerOf(Math.max(0, this.s.link)); }
    // 执行新增的 12 组跨派自由合招，所有效果均走独立冷却与防递归护栏。
    triggerCrossDuo(id, center) {
      if (this._inCrossDuo) return false;
      const idx = this.duoIndex(id);
      if (idx < 3 || !this.beginLink(id, center)) return false;
      const s = this.s, t = this.time, d = duos[idx], pt = pos(center);
      const lead = this.bySchool(d.pair[0]) || this.h;
      const mate = this.bySchool(d.pair[1]) || this.h;
      const lp = this.linkPowerOf(idx), rad = 24 + this.radiusBonus * .55, focus = s.books[2] > 0;
      const kills = s.kills;
      this._inCrossDuo = true;
      try {
        this.as(lead, () => {
          this.emit('synergy', pt, d.name, d.color);
          switch (id) {
            case 'sword_rain_duo': {
              // 剑雨梨花（武×唐）：漫天淬毒剑雨，穿甲连击并叠毒定身
              this.emit('fusion', 'iceThunder', pt, rad);
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad) {
                this.poison(e, 2);
                if (!e.boss) e.root = Math.max(e.root, t + 1.2);
                this.damage(e, 1.85 * lp, true, pt, idx);
              }
              const extra = s.enemies.filter(live).sort(closest).slice(0, focus ? 4 : 2);
              for (const e of extra) if (s.shots.length < 76) {
                this.shoot('sword', pt, e, 1.15 * lp, { pure: true, cold: true, extraShot: true });
              }
              break;
            }
            case 'taiji_lotus': {
              // 太极红莲（武×峨）：青白太极红莲，真伤清群并全队回血回 8 气
              this.emit('form', 'lotus', { to: pt, radius: rad });
              this.emit('fusion', 'spiritNova', pt, rad);
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad) {
                this.addSwordMark(e, 1);
                this.damage(e, 1.9 * lp, true, pt, idx);
              }
              s.team.forEach((ally, i) => {
                if (!live(ally)) return;
                this.as(ally, () => {
                  this.heal(this.stats[i].max * .08, ally);
                  this.gain(8);
                });
              });
              if (focus) { const w = this.weakest(); if (w) this.protect(w, .14); }
              break;
            }
            case 'ice_fire': {
              // 冰火两仪（武×明）：阴阳冰火漩涡，冻结普通敌军并挂 4 秒圣火
              this.emit('fusion', 'iceFire', pt, rad);
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad) {
                if (!e.boss) e.root = Math.max(e.root, t + 1.6);
                e.slow = Math.max(e.slow, t + 3);
                burn(e, 4, t, 2);
                this.damage(e, (focus ? 2.3 : 1.95) * lp, true, pt, idx);
              }
              break;
            }
            case 'vajra_prison': {
              // 金刚剑狱（武×少）：八方金刚剑柱群晕破甲，返少林 35 禅意
              this.emit('fusion', 'dragonTiger', pt, rad);
              this.emit('form', 'array', { to: pt, radius: rad });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad) {
                e.broken = Math.max(e.broken, t + (focus ? 6 : 3.5));
                if (!e.boss) e.stun = Math.max(e.stun, t + 1.4);
                this.damage(e, 2.05 * lp, true, pt, idx);
              }
              this.addZen(mate, 35);
              break;
            }
            case 'dragon_tiger': {
              // 降龙伏虎（少×丐）：防御加成龙虎震岳波，撞击群晕
              const defBonus = (this.stats[s.team.indexOf(lead)]?.def || 0) * 3.2 / Math.max(1, this.p.atk);
              this.emit('fusion', 'dragonTiger', pt, rad + 4);
              this.emit('form', 'quake', { to: pt, radius: rad + 4 });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad + 4) {
                e.broken = Math.max(e.broken, t + 3.5);
                if (!e.boss) { e.stun = Math.max(e.stun, t + 1.15); displace(e, lead, 12); }
                this.damage(e, (1.85 + defBonus) * lp, true, lead, idx);
              }
              if (focus) this.addDrunk(mate, 1);
              break;
            }
            case 'zen_venom': {
              // 禅毒破魔（少×唐）：震散毒瘴护罩，范围破甲扩毒并赐少林 16% 护盾
              this.emit('venom', pt, rad + 2);
              this.emit('toll', pos(lead), rad);
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad + 2) {
                e.broken = Math.max(e.broken, t + (focus ? 5.5 : 3.5));
                this.as(mate, () => this.poison(e, 2));
                this.damage(e, 1.8 * lp, true, pt, idx);
              }
              this.protect(lead, .16);
              break;
            }
            case 'buddha_flame': {
              // 佛焰焚天（少×明）：不动明王烈焰金轮，灼烧群敌并令明教立燃战意
              this.emit('fusion', 'karmaPillar', pt, rad + 2);
              this.emit('form', 'ignite', { to: pt, radius: rad + 2 });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad + 2) {
                burn(e, 4, t, 3);
                e.broken = Math.max(e.broken, t + 3);
                this.damage(e, 2.0 * lp, true, pt, idx);
              }
              mate.charged = true;
              mate.fireAvatar = Math.max(mate.fireAvatar || 0, t + 3);
              if (focus) s.team.forEach(a => live(a) && this.as(a, () => this.gain(6)));
              break;
            }
            case 'drunk_needles': {
              // 梨花醉雨（唐×丐）：必暴扇形淬毒暴雨针并叠 2 层醉意
              const ang = aim(lead, pt);
              const fanA = sector(lead, ang, 64, .64);
              this.emit('form', 'needles', fanA, 1);
              this.emit('fusion', 'crimsonCross', pt, 20);
              for (const e of s.enemies) if (live(e) && (contains(fanA, e) || dist(e, pt) <= 18)) {
                this.poison(e, 2);
                this.damage(e, 1.75 * lp, true, lead, idx, true);
              }
              this.addDrunk(mate, 2);
              break;
            }
            case 'lotus_miasma': {
              // 落英瘴海（唐×峨）：曼陀罗毒莲，伤敌扩毒疗伤全队并添油 10
              this.emit('venom', pt, rad);
              this.emit('form', 'lotus', { to: pt, radius: rad });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad) {
                this.poison(e, 2);
                this.addLotusMark(e, 1, focus);
                this.damage(e, 1.8 * lp, true, pt, idx);
              }
              s.team.forEach((ally, i) => live(ally) && this.heal(this.stats[i].max * .07, ally));
              this.addOil(10);
              break;
            }
            case 'drunk_petals': {
              // 醉花荫下（峨×丐）：飞花飓风，全队疾攻 3 秒、小技能减冷 1.5 秒并花绽
              this.emit('fusion', 'spiritNova', pt, rad + 2);
              this.emit('form', 'whirl', { to: pt, radius: rad + 2 });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad + 2) {
                e.slow = Math.max(e.slow, t + 2.5);
                this.addLotusMark(e, 1, focus);
                this.damage(e, 1.8 * lp, true, pt, idx);
              }
              for (const ally of s.team) if (live(ally)) {
                ally.fast = Math.max(ally.fast || 0, t + 3);
                ally.cooldowns = ally.cooldowns.map(cd => Math.max(t, cd - 1.5));
              }
              break;
            }
            case 'karma_flame': {
              // 业火慈航（峨×明）：红莲业火光柱焚敌、添油 18 并疗伤全队
              this.emit('fusion', 'karmaPillar', pt, rad + 3);
              this.emit('form', 'lotus', { to: pt, radius: rad });
              for (const e of s.enemies) if (live(e) && dist(e, pt) <= rad + 3) {
                burn(e, 4, t, 2);
                this.damage(e, 1.95 * lp, true, pt, idx);
              }
              this.addOil(18);
              s.team.forEach((ally, i) => {
                if (!live(ally)) return;
                this.heal(this.stats[i].max * .09, ally);
                if (focus) this.protect(ally, .1);
              });
              break;
            }
            case 'fire_dragon': {
              // 火龙醉天（丐×明）：三路必暴醉火游龙贯穿敌阵并留 3 秒焦土
              const ang = aim(lead, pt);
              for (const off of [-.24, 0, .24]) {
                const beam = { from: pos(lead), to: along(lead, ang + off, 76), radius: 9 };
                this.emit('form', off === 0 ? 'dragon' : 'inferno', beam);
                for (const e of s.enemies) if (live(e) && contains(beam, e)) {
                  burn(e, focus ? 5 : 3.5, t, 2);
                  this.damage(e, 1.55 * lp, true, lead, idx, true);
                }
              }
              if (roomForZone(s)) {
                s.zones.push({ id: 'flameSea', area: { to: pt, radius: 17 }, by: mate.index, start: s.tick, gap: 28, count: 3, scale: .62 * lp, step: 0, rank: 1 });
              }
              break;
            }
          }
        });
        this.finishSweep(pt, d.color, kills, d.name);
      } finally { this._inCrossDuo = false; }
      return true;
    }
    // 命中时自动检测 12 组新跨派合招的自然状态触发条件
    tryCrossDuosOnHit(e) {
      if (!live(e) || e.prop || this._inCrossDuo) return;
      const t = this.time, schoolId = this.hero.id;
      const poisoned = e.poison > 0 && e.poisonEnd > t;
      const burning = e.burn > 0;
      const sword = e.swordMark > 0 && e.swordMarkEnd > t;
      const lotus = e.lotusMark > 0 && e.lotusMarkEnd > t;
      const broken = e.broken > t;
      const exposed = (e.expose || 0) > t;
      const chilled = e.root > t || e.slow > t;
      const beggar = this.bySchool('beggar');
      const drunk = beggar && (beggar.passive || 0) >= 1;
      if (this.hasLink('sword_rain_duo') && ((schoolId === 'wudang' && poisoned) || (schoolId === 'tang' && sword))) {
        if (this.triggerCrossDuo('sword_rain_duo', e)) return;
      }
      if (this.hasLink('taiji_lotus') && ((sword && lotus) || (schoolId === 'wudang' && lotus) || (schoolId === 'emei' && sword))) {
        if (this.triggerCrossDuo('taiji_lotus', e)) return;
      }
      if (this.hasLink('ice_fire') && ((chilled && burning) || (schoolId === 'wudang' && burning) || (schoolId === 'spear' && (chilled || sword)))) {
        if (this.triggerCrossDuo('ice_fire', e)) return;
      }
      if (this.hasLink('vajra_prison') && ((broken && sword) || (schoolId === 'wudang' && broken) || (schoolId === 'shaolin' && sword))) {
        if (this.triggerCrossDuo('vajra_prison', e)) return;
      }
      if (this.hasLink('dragon_tiger') && ((broken && exposed) || (schoolId === 'beggar' && broken) || (schoolId === 'shaolin' && (exposed || drunk)))) {
        if (this.triggerCrossDuo('dragon_tiger', e)) return;
      }
      if (this.hasLink('zen_venom') && ((broken && poisoned) || (schoolId === 'shaolin' && poisoned) || (schoolId === 'tang' && broken))) {
        if (this.triggerCrossDuo('zen_venom', e)) return;
      }
      if (this.hasLink('buddha_flame') && ((broken && burning) || (schoolId === 'shaolin' && burning) || (schoolId === 'spear' && broken))) {
        if (this.triggerCrossDuo('buddha_flame', e)) return;
      }
      if (this.hasLink('drunk_needles') && ((poisoned && (exposed || drunk)) || (schoolId === 'beggar' && poisoned) || (schoolId === 'tang' && exposed))) {
        if (this.triggerCrossDuo('drunk_needles', e)) return;
      }
      if (this.hasLink('lotus_miasma') && ((poisoned && lotus) || (schoolId === 'tang' && lotus) || (schoolId === 'emei' && poisoned))) {
        if (this.triggerCrossDuo('lotus_miasma', e)) return;
      }
      if (this.hasLink('drunk_petals') && ((lotus && (drunk || exposed)) || (schoolId === 'beggar' && lotus))) {
        if (this.triggerCrossDuo('drunk_petals', e)) return;
      }
      if (this.hasLink('karma_flame') && ((burning && lotus) || (schoolId === 'emei' && burning) || (schoolId === 'spear' && lotus))) {
        if (this.triggerCrossDuo('karma_flame', e)) return;
      }
      if (this.hasLink('fire_dragon') && ((burning && (drunk || exposed)) || (schoolId === 'beggar' && burning))) {
        this.triggerCrossDuo('fire_dragon', e);
      }
    }
    // 合招宗师命格主动触发：从所有当前激活且冷却就绪的跨派合招中任选 1 组无视条件立即引爆！
    triggerRandomActiveDuo(center) {
      const s = this.s, foe = s.enemies.find(live);
      if (!foe) return false;
      const targetPt = pos(foe);
      const ready = duos.filter((d, i) => {
        if (!this.hasLink(d.id)) return false;
        const readyAt = s.dualLink ? (s.linkAts[i] || 0) : s.linkAt;
        return this.time >= readyAt;
      });
      if (!ready.length) return false;
      const pick = ready[Math.floor(Math.random() * ready.length)];
      if (pick.id === 'fire') { this.ignite(foe); return true; }
      if (pick.id === 'bell') {
        const monk = this.bySchool('shaolin');
        if (live(monk)) { this.toll(monk, Math.max(monk.bell || 0, this.stats[s.team.indexOf(monk)].max * .18)); return true; }
        return false;
      }
      if (pick.id === 'frost') { this.shatter(targetPt); return true; }
      return this.triggerCrossDuo(pick.id, targetPt);
    }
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
    qimenPowerMul() {
      return bookSetRank(this.s.books, 3) >= 2 ? 1.25 : 1;
    }
    // 统一结算落雷和后续链电。
    triggerThunder(target, scale = 1.4, source = this.h, chain = 0) {
      if (!live(target) || this._inThunder) return;
      this._inThunder = true;
      try {
        const s = this.s, pt = pos(target), boost = this.qimenPowerMul();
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
            this.damage(f, 1.45 * this.qimenPowerMul(), true, pt);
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
            this.damage(f, 1.35 * this.qimenPowerMul(), true, prev);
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
      // 双人就能轮流护阵并触发合招。只强化新入场的敌人，负伤和换人不改场上血量。
      const partyScale = 1 + (this.s.team.length - 1) * (boss ? .6 : .15);
      const growth = boss ? (1.85 + t / 68) * this.difficulty.bossHealth : 1 + t / 78;
      const lateRamp = 1 + (t / 290) ** 2.15;
      const hp = Math.max(1, Math.round(def.hp * growth * lateRamp * this.difficulty.health * partyScale));
      const e = {
        id: ++this.s.serial, kind, boss, elite: kind === 2 || kind === 4,
        x: field.right, y,
        hp, max: hp, atk: Math.round(def.attack * (1 + t / 260)), left: true, walk: 0,
        ready: t + .5, cast: 0, castAt: t + .8, root: 0, stun: 0, slow: 0, broken: 0, hurt: 0,
        poison: 0, poisonBy: -1, poisonAt: 0, poisonEnd: 0,
        burn: 0, burnStacks: 0, burnAt: 0,
        swordMark: 0, swordMarkEnd: 0, lotusMark: 0, lotusMarkEnd: 0, bloomCd: 0, expose: 0,
        swing: -1, intent: null,
      };
      this.s.enemies.push(e);
      if (boss) {
        e.turn = 0;
        if (this.relicCount('war_drum_oath')) {
          for (const ally of this.s.team) if (live(ally)) ally.qi = 100;
          this.emit('synergy', pos(this.h), '破釜战鼓 · 全队满气!', '#ff6b6b');
        }
        this.emit('message', def.name + '入关 · 踏风打断，金光亮起时招架');
        this.emit('sfx', 'boss');
      }
      return e;
    }
    advance(kind) {
      const s = this.s;
      const lead = this.spawn(kind);
      s.escort = !s.escort;
      if (!s.escort) return lead;
      // 轻兵早期分批加入，留出单点清兵和首次研习的时间。
      const t = this.time, waveSize = t < 18 ? 1 : t < 38 ? 2 : Math.min(6, 3 + Math.floor(t / 55));
      const count = Math.min(waveSize, 85 - s.enemies.length);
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
      return lead;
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
        const roll = Math.random();
        let kind = 0;
        const first = debuts[s.debuts];
        const debut = first && t >= first[0];
        if (debut) { kind = first[1]; s.debuts++; }
        else if (s.debuts >= 4 && roll < .085) kind = 4;
        else if (s.debuts >= 2 && roll < .21) kind = 3;
        else if (s.debuts >= 3 && roll < .21 + Math.min(.23, Math.max(.08, t / 1200))) kind = 2;
        else if (s.debuts >= 1 && roll < .52) kind = 1;
        if (s.enemies.length < 85) {
          const lead = this.advance(kind);
          if (debut && kind === 2 && s.enemies.length < 85) this.spawn(3, lead.y > 0 ? -21 : 21);
        }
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
    addLotusMark(e, n = 1, allowBloom = true, focused = false) {
      if (!live(e)) return;
      if ((e.lotusMarkEnd || 0) <= this.time) e.lotusMark = 0;
      e.lotusMark = (e.lotusMark || 0) + n;
      e.lotusMarkEnd = this.time + 6;
      if (allowBloom && e.lotusMark >= 3) this.triggerFlowerBloom(e, focused);
    }
    triggerFlowerBloom(e, focused = false) {
      const emei = this.bySchool('emei');
      if (!emei || !live(emei) || !live(e) || !e.lotusMark || (e.bloomCd || 0) > this.time) return;
      const stacks = e.lotusMark;
      e.lotusMark = 0;
      e.bloomCd = this.time + .28;
      this.as(emei, () => {
        const p = this.p, r = focused ? 8 : Math.min(34, (15 * p.areaScale) * (CM.hasWeapon(p, 'yitian') ? 1.28 : 1));
        const scale = (.58 + stacks * .28) * (CM.hasWeapon(p, 'yitian') ? 1.45 : 1);
        this.emit('form', 'lotus', { to: pos(e), radius: r });
        this.emit('synergy', pos(e), '花绽', '#ff9ac8');
        for (const f of focused ? [e] : this.s.enemies) {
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
        const greedMul = this.relicCount('greed_box') ? 1.12 : 1;
        const loss = Math.min(this.s.oil, Math.max(1, Math.round(amount * 1.45 * balance.incoming * this.difficulty.damage * greedMul)));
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
      const greedMul = this.relicCount('greed_box') ? 1.12 : 1;
      // 防御只能削去部分原始威力，招架、减伤与护盾仍能继续抵消这一击。
      const afterArmor = Math.max(amount - p.def, amount * (e.boss ? .65 : .35));
      const incoming = Math.max(1, Math.round(afterArmor * balance.incoming * this.difficulty.damage * reduction * greedMul));
      if (e.boss && !groundFire && this.parrying(h)) {
        h.parryBlock += incoming;
        if (!h.parryHit) {
          h.parryHit = true;
          h.parries++;
          h.focusEnd = this.s.tick + PARRY.duration;
          const gained = this.parryGain(PARRY.gain + 4 * this.martialRank('hunyuan_breath'));
          this.addZen(h, 25);
          if (this.canPursue(h)) this.addSwordMark(e);
          if (this.hero.id === 'shaolin' && this.isManual(h)) {
            h.cooldowns[0] = t;
            h.riposteUntil = t + 2.4;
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
      if (p.rebound && !groundFire && live(e)) {
        this.emit('form', 'bellReturn', { from: pos(h), to: pos(e), radius: 3 });
        this.damage(e, p.def * (CM.hasWeapon(p, 'vajra') ? 5 : 3) / p.atk, true);
      }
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
        h.chainCue = null;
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
    // 计算命格、装备、武功和遗物对伤害的影响。
    damage(e, scale, pure = false, source = this.h, link = -1, forceCrit = false, meta = null) {
      if (!live(e)) return;
      const h = this.h, p = this.p, s = this.s, t = this.time;
      let critChance = p.crit + (this.hero.id === 'beggar' ? (h.passive || 0) * 4 : 0);
      if (this.hero.id === 'beggar' && h.fast > t && (h.skillRanks[2] || 1) >= 3) critChance += 20;
      if (this.hero.id === 'tang' && CM.hasWeapon(p, 'soulsting') && e.poison > 0) critChance += 25;
      if ((h.dashCritUntil || 0) > t) critChance += 20 * this.relicCount('wind_boots');
      if ((s.frostBoostUntil || 0) > t) critChance += 35;
      if (p.gearEffect === 'fortune') critChance += Math.min(25, Math.floor(s.gold / 100) * 2.5);
      // 装备【绝影】：对满血(>80%)或残血(<30%)敌军必暴击且大幅增伤；断魂绯珠 5 星踏风后下击必暴
      const hpRatio = e.hp / Math.max(1, e.max);
      const executeEdge = p.gearEffect === 'execute_edge' && (hpRatio >= .8 || hpRatio <= .3);
      const gemDashCrit = !!h.dashCritReady;
      if (gemDashCrit) h.dashCritReady = false;
      const crit = forceCrit || executeEdge || gemDashCrit || Math.random() < critChance / 100;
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
      // 命格、流派、禁宝与装备动态倍率
      let buildMul = 1;
      if (p.keystone === 'blood_asura') {
        const lostPct = Math.max(0, Math.min(95, (1 - h.hp / Math.max(1, p.max)) * 100));
        buildMul *= 1 + lostPct * .012;
      }
      if (p.keystone === 'gold_rain') {
        buildMul *= 1 + Math.min(1.2, Math.floor(s.gold / 100) * .08);
      }
      if (p.keystone === 'endless_qi' && meta?.basic) buildMul *= .6;
      if (!e.prop && e.broken > t) buildMul *= 1 + .08 * this.martialRank('fumo_staff');
      if (this.relicCount('gu_altar')) {
        let sickCnt = 0;
        for (const f of s.enemies) if (live(f) && ((f.poison > 0 && f.poisonEnd > t) || f.burn > 0)) sickCnt++;
        if (sickCnt > 0) buildMul *= 1 + Math.min(.8, sickCnt * .04);
      }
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
      const critMult = balance.critPower;
      if (meta?.basic && p.gem5?.gem_fire) {
        burn(e, 2, t, 1);
        this.tryElementFusion(e, 'fire');
      }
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
    awardKillGold(e, p) {
      const s = this.s;
      const base = e.boss ? balance.chiefGold : e.elite ? balance.eliteGold : e.light ? balance.lightGold : balance.troopGold;
      const fortune = p.gearEffect !== 'fortune' || e.light ? 0 : e.elite || e.boss ? 2 : 1;
      if (!base && !fortune) return;
      // 各项加成相加，零头攒够一两再入账，避免小额掉落逐次取整放大收益。
      const bonus = (this.relicCount('abacus') ? 20 : 0) +
        (this.relicCount('greed_box') ? 40 : 0) + 4 * this.martialRank('shangjing') +
        this.stats.reduce((sum, stat) => sum + stat.gemGoldBonus, 0);
      const extra = (s.goldRemainder || 0) + base * bonus;
      s.gold += base + fortune + Math.floor(extra / 100);
      s.goldRemainder = extra % 100;
    }
    // 伤害和斩杀共用一次扣血、击败奖励、流派联动与首领掉落结算。
    applyHit(e, value, source, crit, scale, link, meta = null) {
      if (!live(e)) return;
      const h = this.h, p = this.p, s = this.s, t = this.time;
      if (meta?.sweep) value = e.hp;
      const effective = Math.min(value, e.hp), contribution = s.links[link];
      h.damage += effective;
      if (contribution) contribution.damage += effective;
      const previousPhase = e.boss && phaseOf(e);
      e.hp = Math.max(0, e.hp - value);
      // 会心引雷、合招等会递归命中同一目标，只有亲自扣完最后一点气血的那一击结算。
      const killingBlow = !live(e);
      if (live(e) && e.boss && phaseOf(e) > previousPhase) {
        if (!e.cast) e.castAt = Math.min(e.castAt, t + .8);
        this.emit('text', pos(e), phaseOf(e) === 3 ? '殊死一搏' : '进入二阶段', '#ffab66');
      }
      // 跳毒、灼烧只扣血。它们不能覆盖重击动作、制造连击数或打断下一次起手。
      const tickDamage = !!meta?.periodic;
      const counter = !!(meta?.direct && this.isManual() && e.wind && !e.boss && !e.elite && !e.prop);
      if (counter) {
        e.wind = 0;
        e.stun = Math.max(e.stun, t + .28);
      }
      const lift = airHeight(e, t);
      const chain = meta?.chain || '';
      const heavy = !tickDamage && (crit || counter || chain === 'slam' || chain === 'rise' || chain === 'inferno' ||
        chain === 'quake' || (!meta?.lightImpact && scale >= 1.8));
      if (!e.prop && !tickDamage) {
        if (!s.series || s.series.until <= s.tick) s.series = { hits: 0, damage: 0 };
        s.series.hits++;
        s.series.damage += effective;
        if (meta?.sweep) {
          s.series.swept = (s.series.swept || 0) + 1;
          // 弹射与延迟段按发动时的流派记账，中途切换主修不会让另一条路线拿走斩杀。
          const record = h.routeStats?.[meta.sweep];
          if (record) record.swept++;
        }
        s.series.until = s.tick + CHAIN.hits;
        s.bestHits = Math.max(s.bestHits || 0, s.series.hits);
      }
      if (e.boss && heavy) e.fracture = t + .28;
      e.hitTick = s.tick;
      const length = dist(e, source);
      const dir = source.x <= e.x ? 1 : -1;
      if (!tickDamage && (heavy || !(e.hardHit && e.hurt > t + .06))) {
        // 针镖短促偏身，杖掌压低重心。只改变受击姿态，不延长小兵的硬控时间。
        e.hurtSpan = chain === 'slam' ? .2 : chain === 'bolt' ? .086 : heavy ? .15 : .112;
        e.hurt = t + e.hurtSpan;
        e.hardHit = heavy;
        e.reaction = chain;
        e.recoil = dir;
      }
      this.emit('impact', pos(e), {
        value: effective, crit, down: killingBlow, color: this.hero.color,
        weapon: this.hero.id, heavy, counter, chain, awake: !!meta?.awake, sweep: !!meta?.sweep, lift, tickDamage, active: h === s.team[s.active],
        id: e.id, kind: e.kind, boss: e.boss, elite: e.elite, light: e.light, face: e.left ? -1 : 1, dir,
        dx: length ? (e.x - source.x) / length : dir, dy: length ? (e.y - source.y) / length : 0,
      });
      if (e.prop) return;
      // 会心命中还可触发武功、装备与元素效果。
      if (crit) {
        const zmRank = this.martialRank('zhemei');
        if (zmRank && t >= (s.zhemeiReady || 0) && Math.random() < .25) {
          s.zhemeiReady = t + 3;
          s.gold += zmRank;
          this.emit('text', pos(e), '+' + zmRank + '两', '#ffe052');
        }
        // 天雷紫珠 5 星：暴击必劈 2 链闪电
        if (p.gem5?.gem_thunder && live(e)) {
          this.triggerThunder(e, 1.2, h, 2);
        } else if (p.gearEffect === 'arc_crit' && live(e)) {
          const cut = p.gearMythic ? .65 : .4;
          h.cooldowns = h.cooldowns.map(d => Math.max(t, d - cut));
          this.triggerThunder(e, 1.05, h, 1);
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
      // 自动检测全部 12 组新跨派合招的自然状态触发条件
      if (live(e) && link < 0) this.tryCrossDuosOnHit(e);
      const poisoned = e.poison > 0 && e.poisonEnd > t;
      if (poisoned && (!live(e) || this.hero.id === 'spear')) this.ignite(e);
      if (!killingBlow) return;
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
      if (p.gearEffect === 'scorch' && roomForZone(s)) {
        s.zones.push({ id: 'flameSea', area: { to: pos(e), radius: p.gearMythic ? 17 : 13 }, by: h.index, start: s.tick, gap: 28, count: 3, scale: .52, step: 0, rank: 1 });
      }
      const owner = poisoned && s.team.find(a => a.index === e.poisonBy);
      const explode = owner && this.stats[s.team.indexOf(owner)].plague;
      e.poison = 0;
      s.kills++;
      h.kills++;
      if (contribution) contribution.kills++;
      this.awardKillGold(e, p);
      // 聚宝黄珠 5 星：击败敌军 20% 概率爆射 2 枚穿刺金镖
      if (p.gem5?.gem_gold && Math.random() < .2) {
        this.fireExtraShot('coin', e, 2, 1.05 * this.qimenPowerMul());
      }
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
      if (!e.light) this.grantExperience(e.boss ? 9 : e.elite ? 3 : 1);
      if (e.boss) {
        s.bosses++;
        s.forgeStones = (s.forgeStones || 0) + 1;
        this.addOil(balance.chiefOil);
        // 以立令时约定的倍率结算，旧局尚未结算的军令状也保留原赏金。
        if (s.bounty && s.bounty.bossId === e.id && t <= s.bounty.deadline) {
          const bMult = s.bounty.mult || this.bountyMultiplier;
          const prize = Math.round(s.bounty.stake * bMult);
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
        const lowest = Math.min(...s.books);
        const candidates = books.map((_, id) => id).filter(id => s.books[id] === lowest);
        const reward = candidates[Math.floor(Math.random() * candidates.length)];
        s.books[reward]++;
        this.recalcTeam();
        const start = s.voyages.length ? Math.max(t, s.voyages.at(-1).start + .9) : t;
        s.voyages.push({ no: s.bosses, start, awarded: true });
        this.clearSummons(e);
        this.emit('bossBook', reward, s.books[reward]);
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
      if (!e.poison) e.poisonAt = this.time + (.75);
      e.poisonBy = this.h.index;
      e.poison = Math.min(cap, e.poison + n);
      e.poisonEnd = this.time + 4.5;
      this.tryElementFusion(e, 'poison');
    }
    isManual() {
      return false;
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
    carriedWhirl() {
      if (this.hero.id !== 'beggar' || !this.isManual() || !this.canDash()) return null;
      return this.s.zones.find(z => z.by === this.h.index && z.carry && z.start > this.s.tick &&
        this.s.enemies.some(e => live(e) && e.airEnd > this.time && z.carry[e.id]));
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
      const across = Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? HERO_MAX_X : 3) - h.x) / dx;
      const vertical = Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? field.bottom : field.top) - h.y) / dy;
      const part = Math.max(0, Math.min(1, range / length, across, vertical));
      return { x: clamp(h.x + dx * part, 3, HERO_MAX_X), y: clamp(h.y + dy * part, field.top, field.bottom) };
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
      h.manualHoldUntil = Math.max(h.manualHoldUntil || 0, t + .55);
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
        if (p.schoolStyle?.id === 'zen_charge' && p.schoolRelic && roomForZone(s)) {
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
        if (p.gem5?.gem_blade) h.dashCritReady = true;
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
      const focused = this.openingForm(h) && !p.schoolStyle && !p.ladder && !p.rush && !p.trap && !p.whirl && !follow;
      const dashTarget = focused ? marked || this.focusEnemy([{ from: before, to: end, radius: DASH_WIDTH }]) : null;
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
        }
        if (execute && e === marked) {
          this.applyHit(e, e.hp, before, false, 3, -1);
          this.emit('execution', pos(e), before, h.index);
        } else if (!focused || e === dashTarget) {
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
      const mul = (ap.gearEffect === 'vitality' ? 1.3 : 1) * (this.relicCount('war_drum_oath') ? .5 : 1);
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
      const cap = .38;
      ally.shield = Math.min(ap.max * cap, ally.shield + gainShield);
      // 【以守代攻】命格：每次获盾向附近发射追踪金钟震弹
      if (ap.keystone === 'iron_bastion' && gainShield > 2) {
        this.as(ally, () => this.fireExtraShot('orb', ally, 2, .85 + ap.def * 1.4 / Math.max(1, ap.atk), { color: '#ffd166' }));
      }
    }
    focusEnemy(areas) {
      let target = null, distance = Infinity;
      for (const e of this.s.enemies) {
        if (!live(e)) continue;
        for (const area of areas) {
          if (!contains(area, e)) continue;
          const near = dist(area.from || area.to, e);
          if (near < distance) { target = e; distance = near; }
        }
      }
      return target;
    }
    zoneTargets(zone, area = zone.area) {
      if (zone.focusId === undefined) return this.s.enemies;
      // 空地上放出的初式等第一个人进范围，一旦锁定便不会在每次脉冲时换人。
      const target = zone.focusId ? this.s.enemies.find(e => e.id === zone.focusId && live(e)) : this.focusEnemy([area]);
      if (!target) return [];
      zone.focusId = target.id;
      return [target];
    }
    // 瞄准、预览与结算共用同一套技能范围。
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
        clampHero(point);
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
      // 遗物给一次插招机会，过期不改原调息。实际出手后与普通技能一样重新调息。
      if (this.chainCue(h)?.extra === slot) return true;
      if (slot === 2 && this.p.schoolStyle?.id === 'drunk_return' && echoOf(h, 'drunk_return', this.time)) return true;
      const ultCost = this.p?.keystone === 'endless_qi' ? 75 : 100;
      return slot === 3 ? h.qi >= ultCost : this.time >= h.cooldowns[slot];
    }
    chaseAim(spec, stick) {
      if (!spec.guide || !stick) return null;
      const point = along(this.h, stick.angle, spec.aimRange * stick.power);
      push(point, 0);
      let foe, best = 22;
      for (const e of this.s.enemies) {
        if (!live(e) || e.prop || dist(this.h, e) > spec.aimRange) continue;
        const d = dist(e, point);
        if (d < best) { foe = e; best = d; }
      }
      return { point, foe: foe?.id || 0, to: foe ? pos(foe) : point };
    }
    ultimate(stick) { return this.cast(3, stick); }
    cast(slot, stick = null) {
      if (!this.canCast(slot)) return false;
      const s = this.s, h = this.h, p = this.p, t = this.time;
      const skill = this.skillInfo(slot, h), areas = this.aimSkill(slot, stick, skill), area = areas[0];
      const { id, name, power, rank, school } = skill, kills = s.kills;
      const focused = skill.focusIntro;
      const locked = focused ? this.focusEnemy(areas) : null;
      const targets = focused ? (locked ? [locked] : []) : s.enemies;
      const zoneFocus = focused ? (locked?.id || 0) : undefined;
      if (skill.backStep) return this.drunkBack(area.to, power);
      const art = this.chainArt(), cue = this.chainCue();
      const extra = cue?.extra === slot;
      const linking = !!art && (extra || cue?.slot === slot && (slot !== 3 || h.skillRanks[3] >= CHAIN.ultRank));
      const opening = art?.first === slot ? this.captureOpener(areas, skill) : null;
      const linkAim = linking && art.wake && slot !== 3 ? this.captureOpener(areas, skill) : null;
      const guide = this.chaseAim(skill, stick);
      let healedAlly;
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
        const zidianRank = this.martialRank('zidian_breath');
        if (zidianRank && h.dashAt > t) h.dashAt = Math.max(t, h.dashAt - .35 * zidianRank);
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
        // 混元苍珠 5 星：施放绝技额外返 18 气并令全队小技能调息 -1 秒
        if (p.gem5?.gem_qi) {
          h.qi = Math.min(85, h.qi + 18);
          for (const ally of s.team) if (live(ally)) ally.cooldowns = ally.cooldowns.map(d => Math.max(t, d - 1));
          this.emit('synergy', pos(h), '混元苍珠 · 返气缩冷', '#6ef0e0');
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
            this.area(pt, 24, 2.1 * this.qimenPowerMul(), e => { burn(e, 3, t, 2); e.broken = Math.max(e.broken, t + 2.5); }, null, true);
          }
        }
        if (!linking) this.emit('special', name, pos(h), h.index);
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
        // 万剑青珠 5 星：施放小技能额外射出 3 柄追踪星刃
        if (p.gem5?.gem_sword) {
          this.fireExtraShot('star', h, 3, 1.05 * this.qimenPowerMul(), { color: '#7ce8ff' });
        }
        // 【合招宗师】命格：每次施放小技能 40% 概率无视条件立即引爆 1 组已凑齐跨派合招！
        if (p.keystone === 'duo_master' && Math.random() < .4) {
          this.triggerRandomActiveDuo(area.to || pos(h));
        }
        if (tide) {
          const before = h.tideSlots || 0;
          h.tideSlots = before | (1 << slot);
          if (before !== 7 && h.tideSlots === 7) this.emit('synergy', pos(h), '潮汐已满', '#9ce9d0');
        }
        if (!linking) this.emit('technique', name, pos(h), h.index);
      }
      // 装备【巧工】：自身每施放 2 次技能，全场已建工事立即额外齐射一次！
      if (p.gearEffect === 'craftsman' && ((h.skillCastSolo || 0) % 2 === 0 || slot === 3)) {
        s.fortTimers.ballista = Math.min(s.fortTimers.ballista || 0, t);
        s.fortTimers.barricade = Math.min(s.fortTimers.barricade || 0, t);
        s.fortTimers.tower = Math.min(s.fortTimers.tower || 0, t);
        if (s.forts.ballista || s.forts.barricade || s.forts.tower) this.emit('synergy', pos(h), '巧工 · 工事即刻齐射', '#80e5b8');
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
          const damage = mineDmg(s.books[6]) * (1 + .12 * this.martialRank('gongshu_manual'));
          this.emit('gadgetFx', 'bomb', pt, 18);
          this.area(pt, 18, damage, e => { e.broken = Math.max(e.broken, t + 2.5); }, 'ignite', true);
          this.qimenShock(mineTarget, pt, damage * .85);
        }
      }
      this.pose(linking ? (slot === 3 ? 'awaken' : 'link') :
        slot === 3 ? 'ult' : skill.aimable ? 'skill' : 'guard', slot === 3 ? .54 : .37);
      h.facingUntil = t + .22;
      h.nextCast = t + .5;

      const shackleMul = this.relicCount('thunder_shackle') ? 1.55 : 1;
      const dmgScale = base => base * chainMul * zenBoost * shackleMul;
      const castForm = (form, a) => {
        this.emit('form', form, a);
      };
      const zoneBurst = (center, radius, scale, act, form, pure = false) => {
        if (!focused) return this.area(center, radius, scale, act, form, pure);
        if (!live(locked) || dist(center, locked) > radius) return;
        castForm(form, { to: pos(center), radius });
        act?.(locked);
        this.damage(locked, scale, pure, center);
      };
      const hit = (pow, act, pure = false, forceCrit = false) => {
        for (const a of areas) castForm(id, a);
        let hits = 0;
        for (const e of targets) {
          if (!live(e)) continue;
          const region = areas.find(a => contains(a, e));
          if (!region) continue;
          hits++;
          const scale = dmgScale(typeof pow === 'function' ? pow(e) : pow);
          act?.(e, region);
          this.damage(e, scale, pure, region.from || region.to, -1, forceCrit, { direct: true });
        }
        if (hits >= 3) {
          const ang = area.arc ? area.angle : area.from ? aim(area.from, area.to) : (h.left ? Math.PI : 0);
          this.emit('slashMulti', pos(area.from || area.to), this.hero.color, hits, this.hero.id, ang, area.radius || 22);
        }
        return hits;
      };
      const slow = (e, time) => { e.slow = Math.max(e.slow, t + time); };
      const zone = (count, gap, scale, extra = {}) => {
        const z = { id, area, by: h.index, start: s.tick, gap, count, scale: dmgScale(scale), step: 0, rank,
          focusId: focused && id === 'wheel' ? 0 : zoneFocus, ...extra };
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
            if (!focused && splitCountTriggered < 2 && (e.root > t || throughField)) {
              splitCountTriggered++;
              const splitCount = rank >= 3 ? 4 : 3;
              const extraTargets = s.enemies.filter(f => live(f) && f !== e && dist(f, e) <= 44 * p.areaScale)
                .sort((a, b) => dist(a, e) - dist(b, e)).slice(0, splitCount);
              if (extraTargets.length) {
                if (splitCountTriggered === 1) this.emit('synergy', pos(e), '剑牢分光', '#ffb54a');
                for (const f of extraTargets) this.shoot('sword', e, f, power * .72, { addMark: true, bladeSkill: true, bend: -9 });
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
          s.zones.push({ id: 'prisonField', area: { ...area }, by: h.index, start: s.tick, gap: 30, count: Math.ceil(dur),
            scale: power * .22, step: 0, rank, focusId: zoneFocus, frostArray: school === 'frost_array' });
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
            const dest = pos(center);
            clampHero(dest);
            this.emit('dash', returnFrom, dest, h.index);
            Object.assign(h, dest);
          }
          this.protect(h, skill.shield / 100);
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
            clampHero(dest);
            this.emit('dash', chargeOrigin, dest, h.index);
            Object.assign(h, dest);
            h.invuln = Math.max(h.invuln, t + .45);
            if (p.schoolRelic && roomForZone(s)) {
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
            zoneBurst(h, r, dmgScale(power * .75), f => { f.broken = Math.max(f.broken, t + breakTime); }, 'quake');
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
              castForm('roar', { to: pos(src), radius: waveR });
              for (const f of targets) {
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
            for (const e of targets) {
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
            this.addLotusMark(e, rank >= 3 ? 2 : 1, true, focused);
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
            if (!focused) this.emit('form', 'lotus', { to: pos(hitSpring.area.to), radius: hitSpring.area.radius });
            for (const e of targets) {
              if (live(e) && contains(hitSpring.area, e)) {
                this.addLotusMark(e, 1, false);
                this.triggerFlowerBloom(e, focused);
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
          healedAlly = ally;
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
          // 初式只引绽护援目标附近的一处印记。
          let bloomed = 0;
          const marked = s.enemies.filter(e => live(e) && e.lotusMark > 0 && e.lotusMarkEnd > t);
          const seeds = focused ? marked.sort((a, b) => dist(a, ally) - dist(b, ally)).slice(0, 1) : marked;
          for (const e of seeds) if (live(e) && e.lotusMark > 0) {
            bloomed++;
            this.triggerFlowerBloom(e, focused);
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
              this.damage(e, dmgScale(power * .95), false, area.from, -1, false, { direct: true });
            }
            if (roomForZone(s)) {
              s.zones.push({ id: 'rodWheel', area: { ...area }, by: h.index, start: s.tick + 12, gap: 14, count: 2, scale: dmgScale(power * .75), step: 0, rank });
            }
            if (hitCount >= 3) {
              this.addDrunk(h, 2);
              this.emit('synergy', mid, '旋风卷敌 · 醉意+2', '#b9e98d');
            }
            // 翠竹酒旗：行云流水或醉意满层时抛出 2 只燃火酒坛！
            const drunkCap = CM.hasWeapon(p, 'jade_rod') ? 7 : 5;
            if (p.schoolRelic && (h.comboChain >= 1 || (h.passive || 0) >= drunkCap) && roomForZone(s, 26)) {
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
            castForm(id, a);
            for (const e of targets) {
              if (!live(e) || !contains(a, e)) continue;
              const pushed = displace(e, a.from, rank >= 5 ? 20 : 15);
              this.damage(e, dmgScale(power * mult), false, a.from, -1, false, { direct: true });
              if (!focused && pushed && live(e)) {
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
            const takeoff = pos(h), dest = pos(area.to);
            clampHero(dest);
            this.pose('dash', .29);
            this.emit('dash', takeoff, dest, h.index);
            Object.assign(h, dest);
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
            clampHero(dest);
            this.emit('dash', startPt, dest, h.index);
            Object.assign(h, dest);
            h.invuln = Math.max(h.invuln, t + .4);
            const crossedFire = s.zones.some(z => (z.id === 'wall' || z.id === 'flameSea') && areasOverlap(area, z.area));
            if (roomForZone(s)) {
              s.zones.push({ id: 'wall', area: { from: startPt, to: pos(h), radius: 7.5 }, by: h.index, start: s.tick, gap: 28, count: 3, scale: dmgScale(power * .48), step: 0, rank });
            }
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
              s.zones.push({ id: 'flameSea', area: { to: seaCenter, radius: seaR }, by: h.index, start: s.tick, gap: 25, count: 4,
                scale: dmgScale(power * .55), step: 0, rank, focusId: zoneFocus });
              zoneBurst(seaCenter, seaR, dmgScale(power * .95), e => burn(e, 4, t, 2), 'ignite', true);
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
              scale: dmgScale(power * (i ? .85 : 1)), step: 0, rank, focusId: zoneFocus, transverse: transverse && i === 0 };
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
          const wallIndex = !focused && this.isManual(h) ? s.zones.findIndex(z =>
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
      // 出招途中击杀升级可能刚好切换主修，旧起手不能交给新连式。
      if (art && live(h) && art === this.chainArt(h)) {
        if (opening) {
          h.chainCue = { ...opening, slot: art.next, until: s.tick + CHAIN.window };
          if (art.id === 'moon' || art.id === 'throw') this.chainStrike('rise', { to: opening.point, radius: area.arc ? 16 : area.radius }, .38);
        } else if (linking) {
          const final = slot === 3;
          const quick = !final && !extra && this.isManual() && s.tick <= cue.until - CHAIN.window + CHAIN.quick;
          const bonus = !final && !extra && art.wake && p.schoolRelic ? art.extra : undefined;
          const path = final ? cue : extra ? { ...cue, enhanced: true } :
            art.wake ? { ...cue, link: linkAim } : {};
          h.chainCue = !final && (h.skillRanks[3] >= CHAIN.ultRank || bonus !== undefined)
            ? { ...path, slot: 3, extra: bonus, until: s.tick + CHAIN.awaken } : null;
          if (quick) {
            this.gain(10);
            h.ready = Math.min(h.ready, t + .1);
          }
          const title = final ? awakeningFor(this.hero, art).name : extra ? art.follow : art.name;
          const seven = final && art.wake && this.sevenStars();
          const sweep = seven && cue.enhanced ? art.id : undefined;
          h.routeStats ??= {};
          const record = h.routeStats[art.id] ??= { links: 0, extras: 0, wakes: 0, swept: 0 };
          record[final ? 'wakes' : extra ? 'extras' : 'links']++;
          this.emit('chainCast', pos(h), h.index, title, final, quick, h.left, art.id, !!sweep);
          if (art.wake) {
            if (art.id === 'petal_relay' && !final) {
              if (extra) this.chainVolley('petal', linkAim.point, 2, .74, 2);
              else this.chainVolley('petal', path.link.point, 3, .68, 3);
            } else {
              this.stylePattern(art, path, areas, extra ? linkAim : null, final, (motion, zone, power, delay, opts) =>
                this.chainStrike(motion, zone, power, delay, { awake: final, sweep, style: art.id, ...opts,
                  guide: motion === 'pursue' && guide?.foe ? guide : undefined }));
            }
            if (seven) {
              h.cooldowns[art.first] = h.cooldowns[art.next] = t;
              this.emit('synergy', pos(h), '七星 · ' + art.name + '再起', this.hero.color);
            }
          } else if (final) this.awaken(areas);
          else this.followThrough(art, cue, area, healedAlly);
        } else if (slot === 3 && cue?.extra !== undefined) h.chainCue = null;
      }
      this.finishSweep(area.from || area.to, this.hero.color, kills);
      return true;
    }
    captureOpener(areas, skill) {
      const a = skill.shape === 'rays' ? areas[Math.floor(areas.length / 2)] : areas[0], h = this.h;
      const foe = this.focusEnemy(areas);
      const from = pos(a.from || h), angle = a.angle ?? (a.from ? aim(a.from, a.to) : aim(h, foe || a.to));
      const point = pos(['flurry', 'flame'].includes(skill.id) && skill.shape !== 'line' ? foe || along(from, angle, skill.reach * .6) : a.to);
      push(point, 0);
      const ally = this.s.team.find(m => m.index === a.target) || (skill.id === 'heal' && this.weakest()) || h;
      return { from, point, angle, ally: ally.index, foe: foe?.id || 0 };
    }
    // 追式的落点印记与实际结算取同一处。燕返和回轮可在两招之间踏风来改变整条回收路径。
    chainAnchor(art, cue, aimed = null) {
      const h = this.h;
      if (cue.slot === 3 && cue.link) {
        const link = cue.link;
        switch (art.id) {
          case 'frost_array': return { point: cue.point, to: aimed?.to };
          case 'carry_mist': return { point: cue.point, to: link.point };
          case 'wheel_lance': return { point: cue.point, to: along(cue.point, link.angle, 55) };
          case 'mine_mist': case 'dragon_spot': case 'array_yin': case 'karma_flurry': return { point: cue.point };
          case 'petal_relay': case 'fuse_line': return { point: link.point };
          case 'sword_return': case 'drunk_return': return { point: cue.from, to: h };
          case 'flame_lance': return { point: link.from, to: aimed?.to || link.point };
          case 'cyclone_rod': return { point: along(cue.from, cue.angle, dist(cue.from, cue.point) / 2) };
          case 'zen_charge': return { point: h };
          case 'moving_spring':
            if (this.p.schoolRelic) return { point: this.s.team.find(m => live(m) && m.index === link.ally) || h };
            break;
        }
      }
      switch (art.id) {
        case 'shadow': return { point: cue.from, to: aimed && along(cue.from, aim(aimed.from, aimed.to), dist(aimed.from, aimed.to)) };
        case 'vortex': return { point: cue.from, to: aimed?.to || h };
        case 'fault': return { point: cue.from, to: along(cue.from, cue.angle, 40) };
        case 'mountain': case 'temple': case 'twins': case 'guardian_bell': case 'moving_spring':
          return { point: this.s.team.find(a => live(a) && a.index === cue.ally) || h };
        case 'ember': return { point: this.s.enemies.find(e => live(e) && e.id === cue.foe) || cue.point };
        case 'sheathe': case 'scissors': return { point: cue.point, to: h };
        case 'snare': return { point: cue.point, to: aimed?.to };
        case 'pillar': case 'beacon': return { point: cue.from, to: cue.point };
        case 'drunk_return': case 'sword_return': case 'zen_charge': case 'cyclone_rod':
          return { point: cue.from, to: cue.point };
        case 'carry_mist': case 'flame_lance': case 'mine_mist': case 'wheel_lance':
          return { point: cue.point, to: aimed?.to };
        case 'roar_route': return { point: cue.from, to: along(cue.from, cue.angle, 50) };
        case 'cross_wall': return { point: cue.from, to: cue.point };
        default: return { point: cue.point };
      }
    }
    // 所有追击按战斗帧排队。落招时才判定范围，暂停、变速、续守和换人都不会丢失后续段。
    chainStrike(motion, area, scale, delay = 0, extra = {}) {
      const s = this.s;
      const z = { id: 'chain', motion, area, by: this.h.index, born: s.tick, start: s.tick + delay,
        gap: 1, count: 1, step: 0, scale, ...extra };
      if (!delay) this.pulse(z);
      if (z.step < z.count) s.zones.push(z);
    }
    chainVolley(type, from, count, scale, hops = 0, { wing, awake, sweep } = {}) {
      const center = wing?.center || from, poison = e => e.poisonEnd > this.time ? e.poison : 0;
      const foes = this.s.enemies.filter(e => live(e) && !e.prop && dist(e, center) <= 50)
        .sort((a, b) => (wing ? poison(b) - poison(a) : 0) || dist(a, center) - dist(b, center));
      // 两翼分别索敌。带毒者少时允许齐射一人，清空后下一翼重新选敌。
      const marked = wing && foes.filter(e => poison(e) > 0);
      const targets = marked?.length ? marked : foes;
      for (let i = 0; targets.length && i < count && this.s.shots.length < 96; i++) {
        this.shoot(type, from, targets[i % targets.length], scale, {
          hops, addLotus: type === 'petal', launchDelay: i * 2, chain: true, awake, sweep,
          bend: wing ? wing.side * (i - 1.5) * 5 : (i % 2 ? -1 : 1) * (8 + i * 2),
        });
      }
    }
    followThrough(art, cue, area, healedAlly) {
      const h = this.h, point = cue.point, from = cue.from;
      const anchor = this.chainAnchor(art, cue, area), ward = anchor.point;
      const field = (to, radius) => ({ to: pos(to), radius });
      const line = (a, b, radius) => ({ from: pos(a), to: pos(b), radius });
      const part = n => ({ x: from.x + (point.x - from.x) * n, y: from.y + (point.y - from.y) * n });
      switch (art.id) {
        case 'moon':
          for (const [i, a] of [-.58, .58].entries()) {
            this.chainStrike('cut', line(along(point, a, -21), along(point, a, 21), 8), .88, 2 + 5 * i);
          }
          break;
        case 'sheathe':
          this.chainStrike('cut', line(anchor.point, anchor.to, 9), 1.85, 3);
          break;
        case 'bind':
          this.chainStrike('pull', field(point, 34), .55, 2);
          this.chainStrike('freeze', field(point, 18), 1.1, 9);
          break;
        case 'mountain':
          this.chainStrike('rise', field(ward, 21), .8, 2);
          this.chainStrike('slam', field(ward, 25), 1.15, 15);
          break;
        case 'fault':
          for (let i = 0; i < 3; i++) this.chainStrike(i === 2 ? 'rise' : 'quake', field(along(from, cue.angle, 10 + i * 15), 14), .95, 2 + i * 5);
          break;
        case 'temple':
          this.chainStrike('ward', field(ward, 20), .54, 2, { follow: ward.index, count: 3, gap: 18 });
          break;
        case 'scatter':
          this.chainVolley('dart', point, 4, .68);
          break;
        case 'scissors':
          this.chainStrike('toxin', line(anchor.point, anchor.to, 7), .94, 2);
          this.chainStrike('toxin', line(anchor.to, anchor.point, 7), .94, 8);
          break;
        case 'snare':
          this.chainStrike('snare', line(anchor.point, anchor.to, 9), .48, 3, { count: 3, gap: 12 });
          break;
        case 'relay':
          this.chainVolley('petal', point, 2, .62, 2);
          this.heal(this.stats[this.s.team.indexOf(healedAlly)].max * .09, healedAlly);
          break;
        case 'root':
          this.chainStrike('root', field(point, 21), .54, 2, { count: 3, gap: 13 });
          break;
        case 'twins':
          this.chainStrike('spring', field(ward, 16), .36, 2, { follow: ward.index, count: 3, gap: 22 });
          break;
        case 'throw':
          this.chainStrike('slam', field(point, 32), 1.68, 3);
          break;
        case 'shadow': {
          const to = anchor.to;
          this.emit('ghost', from, to, h.index);
          this.chainStrike('push', line(from, to, area.radius), 1.48, 5);
          break;
        }
        case 'vortex':
          this.chainStrike('pull', line(from, anchor.to, 16), .66, 2);
          this.chainStrike('slam', field(anchor.to, 23), 1.1, 9);
          break;
        case 'pillar':
          for (let i = 0; i < 3; i++) this.chainStrike('rise', field(part((i + .5) / 3), 14), .87, 2 + i * 5);
          break;
        case 'ember':
          this.chainStrike('inferno', field(anchor.point, 17), 1.03, 4, { foe: cue.foe, count: 2, gap: 10 });
          break;
        case 'beacon':
          this.chainStrike('pull', line(from, part(.5), 14), .55, 2);
          this.chainStrike('pull', line(point, part(.5), 14), .55, 2);
          this.chainStrike('inferno', field(part(.5), 21), 1.05, 9);
          break;
      }
    }
    // 只描述轨迹。施法时排入战斗帧，瞄准时只画落点，预览不能发射弹道或消耗状态。
    stylePattern(art, cue, areas, extra, awake, hit) {
      const h = this.h, { from, point, angle, link, enhanced } = cue;
      const a = areas[Math.floor(areas.length / 2)], end = link.point;
      const size = Math.min(1.32, this.p.areaScale);
      const mid = (u, v) => ({ x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 });
      const offset = (o, dir, n) => along(o, dir + Math.PI / 2, n);
      const burst = (motion, center, r, power, delay, opts) =>
        hit(motion, { to: pos(center), radius: r * size }, power, delay, opts);
      const slash = (motion, u, v, r, power, delay, opts) =>
        hit(motion, { from: pos(u), to: pos(v), radius: r * size }, power, delay, opts);
      const chase = (center, count, gap, delay) =>
        burst('pursue', center, 76, 1, delay, { style: art.id, enhanced, count, gap, seen: [] });
      const rep = (count, gap, follow) => ({ count, gap, follow });
      const guard = this.s.team.find(m => live(m) && m.index === cue.ally) || h;
      const sides = [-1, 1];
      switch (art.id) {
        case 'frost_array': {
          if (extra) burst('shard', point, 26, 1.5, 3);
          else if (!awake) {
            burst('freeze', point, 20, .6, 2);
            for (let i = -1; i <= 1; i++) slash('cut', point, along(point, link.angle + i * .68, 44), 7, .78, 6 + i * 2);
          } else {
            const dir = dist(point, a.to) < 6 ? link.angle : aim(point, a.to);
            const span = clamp(dist(point, a.to), 57, 100);
            for (let i = 0; i < 4; i++) {
              const p = along(point, dir, i * span / 3);
              burst('freeze', p, 21, .65, 2 + i * 5);
              burst('shard', p, 23, 1.42, 8 + i * 5);
            }
            if (enhanced) chase(along(point, dir, span), 3, 6, 26);
          }
          break;
        }
        case 'array_yin':
          if (extra) slash('cut', point, along(point, extra.angle, 73), 10, 1.55, 2);
          else if (!awake) {
            for (let i = 0; i < 3; i++) slash('cut', along(point, angle + i * Math.PI * 2 / 3, 42), point, 8, .76, 2 + i * 2);
            burst('pull', point, 34, .65, 8);
          } else {
            for (let i = 0; i < 6; i++) {
              const dir = angle + i * Math.PI / 6;
              slash('cut', along(point, dir, -53), along(point, dir, 53), 8, .86, 3 + i * 4);
            }
            if (enhanced) burst('slam', point, 34, 2.1, 29);
          }
          break;
        case 'sword_return':
          if (extra) slash('cut', h, extra.point, 11, 1.44, 2);
          else if (awake) chase(from, 5, 5, 2);
          else {
            slash('cut', dist(from, h) < 4 ? along(h, link.angle, -24) : from, h, 10, 1.1, 2);
            slash('cut', h, along(h, link.angle, 64), 10, 1.42, 6);
          }
          break;
        case 'guardian_bell':
          if (extra) {
            burst('rise', guard, 24, .6, 2, { follow: guard.index });
            burst('slam', guard, 26, 1.25, 13, { follow: guard.index });
          } else if (awake) {
            burst('pull', guard, 38, .67, 3, { follow: guard.index });
            burst('slam', guard, 29, 1.6, 10, rep(3, 13, guard.index));
            if (enhanced) burst('ward', h, 26, .84, 12, rep(3, 13, h.index));
          } else burst('ward', guard, 25, .96, 2, rep(2, 14, guard.index));
          break;
        case 'roar_route':
          if (extra) slash('pull', along(from, angle, 70), along(from, angle, 22), 23, 1.22, 3);
          else if (awake) {
            for (let i = 0; i < 4; i++) {
              const p = along(from, angle, 12 + i * 21);
              burst('quake', p, 17, 1.24, 2 + 5 * i);
              for (const side of sides) burst('quake', offset(p, angle, side * 24), 16, 1, 5 + 5 * i);
            }
            if (enhanced) slash('push', along(from, angle, 85), from, 23, 1.54, 26);
          } else {
            for (let i = 0; i < 3; i++) burst(i === 2 ? 'rise' : 'quake', along(from, angle, 16 + i * 18), 17, .96, 2 + i * 4);
          }
          break;
        case 'zen_charge':
          if (extra) slash('pull', from, h, 18, 1.18, 2);
          else if (awake) burst('quake', h, 26, 1.08, 3, { ...rep(5, 10, h.index), trail: !!enhanced, last: pos(from) });
          else {
            for (const p of [from, point]) burst('pull', p, 22, .56, 2);
            for (let i = 0; i < 3; i++) burst('quake', [from, mid(from, point), point][i], 16, .85, 5 + 4 * i);
          }
          break;
        case 'carry_mist': {
          const center = mid(point, end);
          if (extra) {
            for (const p of [point, end]) slash('toxin', p, along(p, extra.angle, 64), 9, .93, 2);
          } else if (awake) {
            for (const side of sides) slash('volley', center, side < 0 ? point : end, 50, .79, side < 0 ? 3 : 10,
              { side, ...rep(2, 14) });
            if (enhanced) slash('snare', point, end, 16, .82, 6, rep(3, 9));
          } else {
            slash('snare', point, end, 12, .72, 2, rep(2, 7));
            for (const p of [point, end]) burst('mine', p, 18, .94, 10);
          }
          break;
        }
        case 'wheel_lance':
          if (extra) slash('toxin', extra.point, point, 11, 1.4, 3);
          else if (awake) {
            for (let i = -3; i <= 3; i++) {
              const tip = along(point, link.angle + i * .36, 77);
              slash('toxin', point, tip, 7, 1.04, 3 + (i + 3) * 2);
              if (enhanced) slash('toxin', tip, point, 6, .58, 22 + (3 - i) * 2);
            }
          } else {
            slash('toxin', link.from, point, 9, .82, 2);
            slash('toxin', point, along(h, aim(point, h), 22), 11, 1.37, 7);
          }
          break;
        case 'mine_mist':
          if (extra) slash('snare', extra.from, extra.point, 13, 1.21, 3);
          else if (awake) chase(point, 5, 7, 3);
          else for (let i = 0; i < 3; i++) burst('mine', along(point, link.angle, i * 19), 16, 1.06, 4 + i * 6);
          break;
        case 'moving_spring': {
          // 双蒂莲坠已将莲池转给莲心的目标，连式随之改跟新主人。
          const carrier = this.p.schoolRelic ? this.s.team.find(m => live(m) && m.index === link.ally) || guard : guard;
          if (extra) burst('root', carrier, 26, 1.16, 3, { follow: carrier.index });
          else if (awake) {
            burst('lotus', carrier, 24, .93, 4, { ...rep(4, 12, carrier.index), petals: 2 });
            if (enhanced) burst('spring', h, 24, .5, 7, rep(4, 12, h.index));
          } else burst('spring', carrier, 22, .63, 3, rep(3, 15, carrier.index));
          break;
        }
        case 'petal_relay': chase(end, 5, 7, 3); break;
        case 'karma_flurry':
          if (extra) burst('karma', extra.point, 23, 1.46, 2);
          else if (awake) {
            burst('karma', point, 24, 1.45, 2);
            for (let i = 0; i < 6; i++) burst('karma', along(point, link.angle + i * Math.PI / 3, 29), 19, 1.23, 6 + i * 3);
            if (enhanced) {
              burst('pull', point, 47, .64, 24);
              burst('karma', point, 29, 1.8, 30);
            }
          } else for (let i = 0; i < 3; i++) burst('karma', along(point, link.angle, i * 16), 15, .94, 3 + i * 5);
          break;
        case 'drunk_return':
          if (extra) slash('pull', from, h, 18, 1.18, 3);
          else if (awake) {
            chase(from, 5, 5, 2);
            slash('phantom', from, h, 14, 1.68, 29, { follow: h.index });
          } else {
            const meet = along(h, link.angle, 29);
            slash('phantom', from, meet, 11, 1.14, 2);
            slash('phantom', h, meet, 11, 1.14, 5);
          }
          break;
        case 'dragon_spot':
          if (extra) slash('push', point, along(point, extra.angle, 55), 13, 1.25, 2);
          else if (awake) {
            burst('pull', point, 42, .76, 2);
            burst('rise', point, 30, 1.11, 7, { side: h.left ? -1 : 1, slamRadius: 34 * size, reel: true, enhanced });
          } else {
            burst('rise', point, 23, .78, 2);
            burst('slam', point, 28, 1.43, 14, { side: 1 });
          }
          break;
        case 'cyclone_rod': {
          const center = mid(from, point);
          if (extra) burst('wine', center, 24, 1.24, 2, rep(2, 12));
          else if (awake) {
            for (let i = 0; i < 5; i++) {
              const dir = angle + i * Math.PI / 5, tip = along(center, dir, 43);
              slash('staff', along(center, dir, -43), tip, 12, 1.02, 2 + i * 4);
              if (enhanced) burst('wine', tip, 19, .98, 6 + i * 4);
            }
            burst('slam', center, 27, 1.52, 24, { side: 1 });
          } else {
            for (const p of [from, point]) slash('pull', p, center, 14, .63, 2);
            slash('staff', point, from, 14, 1.12, 7);
          }
          break;
        }
        case 'cross_wall': {
          const center = mid(from, point), dir = angle - Math.PI / 2;
          if (extra) slash('fire', along(center, dir, -25), along(center, dir, 61), 12, 1.39, 2);
          else if (awake) {
            for (let i = 0; i < 4; i++) {
              const u = along(from, dir, i * 18), v = along(point, dir, i * 18);
              slash('fire', u, v, 13, 1.43, 3 + i * 6);
              if (enhanced) for (const p of [u, v]) burst('inferno', p, 15, .98, 10 + i * 6);
            }
          } else {
            for (const p of [from, point]) slash('fire', p, along(p, dir, 42), 12, 1.11, 3);
            burst('inferno', center, 23, 1.14, 3);
          }
          break;
        }
        case 'fuse_line':
          if (extra) {
            for (let i = 0; i < 3; i++) burst('inferno', [extra.from, mid(extra.from, extra.point), extra.point][i], 17, .86, 3 + i * 4);
          } else if (awake) chase(end, 6, 6, 2);
          else {
            slash('fire', link.from, end, 10, 1.06, 2);
            chase(end, 2, 6, 6);
          }
          break;
        case 'flame_lance':
          if (extra) slash('fire', end, link.from, 13, 1.5, 2);
          else if (awake) {
            const dir = aim(a.from, a.to);
            for (let i = -1; i <= 1; i++) {
              const u = offset(link.from, dir, i * 20), v = along(u, dir, 88);
              slash('fire', u, v, 13, 1.66, 4 + i * 2);
              if (enhanced) slash('fire', v, u, 12, 1.28, 23 - i * 2);
            }
            burst('rise', along(link.from, dir, 77), 27, 1.76, 14);
          } else {
            slash('fire', link.from, end, 13, 1.09, 2);
            burst('rise', end, 22, 1.14, 6);
          }
          break;
      }
    }
    awaken(areas) {
      const a = areas[Math.floor(areas.length / 2)], h = this.h;
      const circle = n => ({ to: pos(a.to), radius: a.radius * n });
      // 起势、落点预览和伤害共用同一条战斗时间轴，倍速、暂停和续守时仍然对拍。
      const strike = (motion, area, scale, delay, extra) =>
        this.chainStrike(motion, area, scale, delay, { awake: true, ...extra });
      switch (this.hero.id) {
        case 'wudang':
          for (const [i, angle] of [-.72, .85].entries()) {
            strike('cut', { from: along(a.to, angle, -a.radius * 1.5), to: along(a.to, angle, a.radius * 1.5), radius: 10 }, 1.2, 3 + i * 5);
          }
          strike('slam', circle(1), 1.8, 18);
          break;
        case 'shaolin':
          strike('pull', circle(1.45), .55, 2);
          strike('rise', circle(1), 1.1, 7);
          strike('slam', circle(1.1), 1.8, 22);
          break;
        case 'tang': {
          const center = along(a.to, a.angle, a.radius * .65);
          push(center, 0);
          for (const side of [-1, 1]) {
            const to = along(center, a.angle + side * Math.PI / 2, 19);
            push(to, 0);
            strike('volley', { from: center, to, radius: 50 }, .76, side < 0 ? 4 : 12, { side });
          }
          break;
        }
        case 'emei': {
          const allies = this.s.team.map((m, i) => ({ m, ratio: m.hp / this.stats[i].max }))
            .filter(({ m }) => live(m)).sort((x, y) => x.ratio - y.ratio);
          for (const [i, { m }] of allies.entries()) {
            const origin = i ? allies[i - 1].m : h;
            strike('lotus', { to: pos(m), radius: 23 }, 1.15, 4 + i * 4, { follow: m.index, source: origin.index });
          }
          break;
        }
        case 'beggar':
          strike('rise', circle(1.08), 1.15, 8, { follow: h.index, side: h.left ? -1 : 1, slamRadius: a.radius * 1.22 });
          break;
        case 'spear':
          for (const [i, ray] of areas.entries()) {
            const pair = Math.min(i, areas.length - 1 - i);
            strike('fire', { from: pos(ray.to), to: pos(ray.from), radius: ray.radius * .74 }, .69, 6 + pair * 3);
          }
          strike('rise', { to: pos(h), radius: 22 }, 1.65, 18);
          break;
      }
    }
    // 每拍重选活敌。优先掠过未命中的一群，场上只剩首领时允许回头集火。
    pursueStyle(z) {
      const from = z.area.to, { style, awake, enhanced } = z;
      const lead = z.step === 1 && z.guide;
      let target, best = Infinity;
      for (const e of this.s.enemies) {
        if (!live(e) || e.prop) continue;
        if (lead && lead.foe === e.id) { target = e; break; }
        // 原绝技可能先打倒锁定者，此时优先打同一片敌群，再退回通常的索敌范围。
        const nearby = lead && dist(e, lead.to);
        if (lead && nearby <= 22) {
          if (nearby - 500 < best) { best = nearby - 500; target = e; }
          continue;
        }
        const distance = dist(e, from);
        if (distance > z.area.radius) continue;
        const marked = sweepMarks[this.hero.id].has(e, this.time);
        const score = distance + (z.seen.includes(e.id) ? 200 : 0) + (z.step > 1 && distance < 16 ? 50 : 0) - (marked ? 34 : 0);
        if (score < best) { best = score; target = e; }
      }
      if (!target) return;
      const to = z.area.to = pos(target), side = z.step % 2 ? 1 : -1;
      z.seen.push(target.id);
      const hit = (motion, area, scale, delay = 0) => this.chainStrike(motion, area, scale, delay, { awake, side, sweep: z.sweep });
      const splash = (motion, radius, scale, delay) => hit(motion, { to, radius }, scale, delay);
      const dir = dist(from, to) < 4 ? z.step * 2.4 : aim(from, to);
      switch (style) {
        case 'sword_return': case 'drunk_return': {
          const blade = style === 'sword_return', tip = along(to, dir, blade ? 21 : 12);
          const start = along(from, dir, -12);
          hit(blade ? 'cut' : 'phantom', { from: start, to: tip, radius: blade ? 10 : 13 }, 1.34);
          if (enhanced && blade && z.step === z.count) hit('cut', { from: tip, to: along(start, dir, -36), radius: 14 }, 1.85, 5);
          if (enhanced && !blade) splash('quake', 16, .79, 3);
          break;
        }
        case 'frost_array':
          splash('freeze', 20, .62);
          splash('shard', 22, 1.07, 4);
          break;
        case 'mine_mist':
          splash('mine', 21, 1.47);
          if (enhanced) this.chainVolley('dart', to, 2, .73, 1, z);
          break;
        case 'petal_relay':
          this.emit('schoolTrail', from, to, '#ff9ac8');
          splash('root', 18, .89);
          this.chainVolley('petal', to, 2, .69, 2, z);
          if (enhanced) splash('root', 22, 1.06, 10);
          break;
        case 'dragon_spot':
          hit('push', { from, to: along(to, dir, 14), radius: 13 }, 1.31);
          break;
        case 'fuse_line':
          hit('fire', { from, to, radius: 8 }, .64);
          splash('inferno', 17, awake ? 1.08 : .73);
          if (enhanced) splash('inferno', 19, .86, 10);
          break;
      }
    }
    // 卷入的只有起手时真正被挑空的小兵。绕身半径逐渐收紧，位置与后续碰撞判定同步。
    carryWhirl(z) {
      const u = clamp((this.s.tick - z.born) / (z.start - z.born), 0, 1);
      const center = z.reelFrom ? along(z.reelFrom, aim(z.reelFrom, z.area.to), dist(z.reelFrom, z.area.to) * u) : z.area.to;
      for (const e of this.s.enemies) {
        const caught = z.carry[e.id];
        if (!caught || !live(e) || !(e.airEnd > this.time)) continue;
        const radius = caught.radius * (1 - u * .56) + 3 * Math.sin(Math.PI * u);
        Object.assign(e, along(center, caught.angle + z.side * u * 5.5, radius));
        push(e, 0);
      }
    }
    resolveChain(z) {
      const { area, motion, scale } = z, t = this.time, s = this.s, id = this.hero.id;
      if (motion === 'pursue') return this.pursueStyle(z);
      if (z.trail) {
        this.chainStrike('staff', { from: z.last, to: pos(area.to), radius: 13 }, .74, 4, { awake: true, sweep: z.sweep });
        z.last = pos(area.to);
      }
      const carry = z.awake && id === 'beggar' && motion === 'rise' ? {} : null;
      const origin = z.source === undefined ? null : s.team.find(m => m.index === z.source);
      if (z.foe) {
        const target = s.enemies.find(e => e.id === z.foe && live(e));
        if (target) area.to = pos(target);
      }
      this.emit('chainHit', motion, { ...area }, this.h.index, z.step, {
        awake: !!z.awake, side: z.side, style: z.style, origin: origin && pos(origin), active: this.h === s.team[s.active],
      });
      if (motion === 'volley') return this.chainVolley('dart', area.to, 4, scale, 0,
        { awake: true, sweep: z.sweep, wing: { center: area.from || area.to, side: z.side || 1 } });
      if (z.petals) this.chainVolley('petal', area.to, z.petals, .67, 2, z);
      if (['ward', 'spring', 'lotus'].includes(motion)) {
        s.team.forEach((m, i) => {
          if (!live(m) || !contains(area, m)) return;
          if (motion === 'spring') {
            this.heal(this.stats[i].max * .042, m);
            m.fast = Math.max(m.fast, t + .9);
          } else this.protect(m, motion === 'lotus' ? .12 : .05);
        });
      }
      for (const e of s.enemies) {
        if (!live(e) || !contains(area, e)) continue;
        const movable = !e.prop && !e.boss && !e.elite && !e.cast;
        // 收敌、冰封和卷起阶段保留目标，让收尾的碎冰与带摔接管斩杀。
        const sweep = z.sweep && motion !== 'pull' && motion !== 'freeze' && !carry && canSweep(id, e, t) ? z.sweep : undefined;
        if (movable && motion === 'pull') {
          const d = dist(e, area.to);
          if (d > 3) Object.assign(e, along(e, aim(e, area.to), Math.min(32, d - 3)));
          push(e, 0);
        }
        if (movable && motion === 'rise' && (!(e.airEnd > t) || carry)) {
          e.airStart = t;
          e.airEnd = t + .64;
          e.airForce = carry ? 1.24 : id === 'shaolin' ? 1.33 : id === 'spear' ? 1.14 : 1;
          e.wind = 0;
          if (carry) carry[e.id] = { angle: aim(area.to, e), radius: dist(area.to, e) };
        }
        if (motion === 'slam' && movable) {
          e.stun = Math.max(e.stun, t + .4);
          // 落地重击的碎屑、飘字和击杀抛飞要从脚下开始。
          if (e.airEnd > t) e.airEnd = t;
        }
        if (motion === 'push' || motion === 'ward') displace(e, area.from || area.to, motion === 'push' ? 14 : 7);
        if (['root', 'lotus', 'snare', 'freeze'].includes(motion) && !e.boss) {
          e.root = Math.max(e.root, t + (motion === 'freeze' ? 1.8 : .62));
        }
        if (motion === 'karma' || motion === 'wine') burn(e, 3, t, 2);
        if (motion === 'wine' || motion === 'mine') e.slow = Math.max(e.slow, t + 2);
        if (id === 'wudang' && (motion === 'cut' || motion === 'shard')) this.addSwordMark(e, 1);
        if (id === 'shaolin') e.broken = Math.max(e.broken, t + 2.5);
        if (id === 'tang') this.poison(e, motion === 'mine' ? 2 : 1);
        if (id === 'emei' && motion !== 'spring') this.addLotusMark(e, 1);
        if (id === 'beggar') e.expose = Math.max(e.expose || 0, t + 3);
        if (id === 'spear') burn(e, 3, t, 2);
        this.damage(e, scale, motion === 'cut' || motion === 'toxin', area.from || area.to, -1, false,
          { chain: motion, awake: z.awake, sweep });
      }
      if (carry) {
        this.chainStrike('slam', { to: pos(area.to), radius: z.slamRadius }, 2.2, 15,
          { awake: true, follow: z.reel ? this.h.index : z.follow, side: z.side, carry,
            reelFrom: z.reel ? pos(area.to) : undefined, enhanced: z.enhanced, sweep: z.sweep });
      } else if (z.reelFrom && z.enhanced) {
        this.chainStrike('pursue', { to: pos(area.to), radius: 76 }, 1, 4,
          { awake: true, style: 'dragon_spot', count: 3, gap: 6, seen: [], sweep: z.sweep });
      }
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
      const h = this.h, t = this.time, from = pos(h), dest = pos(to), kills = this.s.kills;
      clampHero(dest);
      h.schoolEcho = null;
      this.pose('dash', .24);
      const shadow = this.p.schoolRelic;
      this.emit(shadow ? 'ghost' : 'dash', from, dest, h.index);
      this.emit('technique', shadow ? '鬼影闪' : '醉影归步', dest, h.index);
      Object.assign(h, dest);
      h.nextCast = t + .5;
      h.facingUntil = t + .18;
      if (shadow) {
        h.invuln = Math.max(h.invuln, t + .36);
        const sweep = { from, to: dest, radius: 8 };
        for (const e of this.s.enemies) if (live(e) && contains(sweep, e)) {
          e.expose = Math.max(e.expose || 0, t + 3.5);
          this.damage(e, power * .75, false, from, -1, false, { direct: true });
        }
      }
      this.finishSweep(dest, this.hero.color, kills);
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
        if (z.focusId === undefined && (z.enhanced || z.rank >= 5 || CM.hasWeapon(p, 'stormbox'))) {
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
      for (const e of this.zoneTargets(z, { from, to, radius: z.area.radius })) {
        if (!live(e) || z.seen.includes(e.id) || lineDist(from, to, e) > z.area.radius) continue;
        z.seen.push(e.id);
        this.poison(e, z.enhanced ? 2 : 1);
        this.damage(e, z.scale * (z.enhanced ? 1.35 : 1), false, from, -1, false, { direct: z.guided });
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
      if (id === 'chain') return this.resolveChain(z);
      if (id === 'whirl') area.to = pos(this.h);
      if (id === 'bagua') {
        // 墨家奇门阵：每跳朝周围 3 名敌军射出穿透星刃，并给阵内队友持续加盾！
        this.emit('ring', pos(area.to), '#8cf0b8', area.radius);
        this.fireExtraShot('star', area.to, 3, scale * this.qimenPowerMul(), { color: '#8cf0b8' });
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
          this.damage(e, scale, true, area.from, -1, false, { periodic: true });
        }
        return;
      }
      if (id === 'wineFire') {
        this.emit('form', 'ignite', area);
        for (const e of this.s.enemies) if (live(e) && contains(area, e)) {
          e.slow = Math.max(e.slow, t + 1.5);
          burn(e, 2.5, t, 1);
          this.damage(e, scale, true, area.to, -1, false, { periodic: true });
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
      for (const e of this.zoneTargets(z)) {
        if (!live(e) || !contains(area, e)) continue;
        if (id === 'prisonField') {
          if (z.rank >= 3 || z.frostArray) e.slow = Math.max(e.slow, t + 1.2);
          this.damage(e, scale, false, area.to, -1, false, { periodic: true });
          continue;
        }
        if (id === 'array' && !step) e.root = Math.max(e.root, t + (e.boss ? .5 : 1));
        if (id === 'mist') e.slow = Math.max(e.slow, t + (z.rank >= 3 ? 1.8 : 1.3));
        if (id === 'needles' || id === 'mist') this.poison(e, z.doublePoison ? 2 : 1);
        if (id === 'needles' && e.poison >= 3) {
          this.emit('venom', pos(e), 12 * this.p.areaScale);
          this.damage(e, scale * .55, true, area.to, -1, z.rank >= 5);
        }
        if (id === 'spring') this.addLotusMark(e, 1, true, z.focusId !== undefined);
        if (id === 'lotusRoots' && !e.boss && !e.elite && !e.prop) e.root = Math.max(e.root, t + .7);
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
        const pure = id === 'mist' || id === 'wall' || id === 'flameSea' || id === 'lotusRoots';
        const periodic = pure || id === 'spring';
        this.damage(e, scale + taie, pure, area.from || area.to, -1, id === 'needles' && z.rank >= 5,
          { periodic, direct: !periodic && step === 0 });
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
      const art = this.chainArt(), cue = this.chainCue();
      if (cue?.extra === undefined && h.cooldowns.every(due => due > this.time) && !this.canCast(3) && !this.canCast(2)) return;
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
      const preferred = cue?.extra ?? cue?.slot ?? (art && h.cooldowns[art.next] <= this.time + 1.6 ? art.first : -1);
      const order = comboOrders[id].slice();
      if (preferred >= 0) order.unshift(...order.splice(order.indexOf(preferred), 1));
      for (const slot of order) {
        if (!this.canCast(slot)) continue;
        const spec = this.skillInfo(slot, h);
        const sid = spec.id;
        if (spec.backStep) {
          if (near.some(e => dist(h, e) <= 13) && !near.some(e => dist(spec.anchor, e) <= 13)) return this.cast(slot);
          continue;
        }
        if (cue?.extra === slot || (cue?.slot === 3 && slot === 3 && art?.wake && near.length)) return this.cast(slot);
        // 主修连式的第二招可能在自身空场时施放。给起手和觉醒留出接招窗口。
        if (art?.wake) {
          if (cue && slot !== cue.slot && cue.slot !== 3) continue;
          if (cue?.slot === 3 && slot === art.first) continue;
          if (!cue) {
            // 两招调息错开时，短暂保留先就绪的那一招，避免自动模式永远单放。
            const pairWait = Math.max(h.cooldowns[art.first], h.cooldowns[art.next]) - this.time;
            if (slot === 3 && h.skillRanks[3] >= CHAIN.ultRank && (pairWait <= 2 ||
                this.p.schoolRelic && this.sevenStars() && !danger && !hurt && !near.some(e => e.x < 24))) continue;
            if (slot === art.next && pairWait < spec.cooldown && !(hurt && sid === 'heal')) continue;
            if (slot === art.first) {
              if (pairWait > 1.6 && pairWait < spec.cooldown && !hurt) continue;
              if (preferred === slot && near.some(e => dist(e, h) <= Math.max(32, spec.reach, spec.aimRange || 0))) return this.cast(slot);
            }
          }
        }
        // 追式可以在远处的剑牢、雾心或队友身边命中，不以自己身边有人为必要条件。
        if (cue?.slot === slot && slot !== 3 && (near.length || hurt)) return this.cast(slot);
        if (preferred === slot && (sid === 'heal' || sid === 'taunt') &&
            near.some(e => dist(h, e) <= (sid === 'taunt' ? spec.reach : this.skillInfo(art.next, h).reach))) return this.cast(slot);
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
      if (p.keystone === 'blood_asura') {
        const lostPct = Math.max(0, Math.min(95, (1 - h.hp / Math.max(1, p.max)) * 100));
        speedMul *= 1 / (1 + lostPct * .009);
      }
      if (this.relicCount('gu_altar')) {
        let sickCnt = 0;
        for (const f of s.enemies) if (live(f) && ((f.poison > 0 && f.poisonEnd > t) || f.burn > 0)) sickCnt++;
        if (sickCnt > 0) speedMul *= 1 / (1 + Math.min(.6, sickCnt * .03));
      }
      const period = Math.max(.12, p.period * speedMul);
      const swordForm = this.hero.id === 'wudang' && (p.swordMark || p.united) ? swordForms[h.swings % swordForms.length] : '';
      const ticks = clamp(Math.round(period * 9), 2, 4) + (swordForm === 'drawSword' ? 1 : 0);
      this.pose('swing', ticks * STEP / CONTACT);
      if (swordForm) h.action = swordForm;
      h.strikeAt = this.s.tick + ticks;
      h.ready = t + period;
    }
    shoot(type, from, e, scale, options = {}) {
      const s = this.s, start = s.tick + (options.launchDelay || 0);
      const flight = type === 'dart' || type === 'coin' ? 5 : type === 'petal' ? 7 : 6;
      if (!options.launchDelay && (!options.hops || from === this.h)) {
        this.emit('launch', pos(from), options.via || pos(e), this.h.index, type);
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
      const { type, scale } = shot, from = shot.via || shot.from;
      this.emit('strike', from, point, h.index, shot.basic ? 'light' : undefined, airHeight(e, t));
      if (!e.boss && !e.cast && !e.prop) {
        push(e, (from.x <= e.x ? 1 : -1) * (type === 'petal' ? 2.5 : type === 'sword' || type === 'star' ? 2.2 : 1.5));
      }
      const meta = { basic: !!shot.basic, extraShot: ['star', 'coin', 'orb'].includes(type) || !!shot.extraShot,
        lightImpact: shot.lightImpact === true, chain: shot.chain ? 'bolt' : '', awake: !!shot.awake,
        sweep: shot.sweep && canSweep(this.hero.id, e, t) ? shot.sweep : undefined };
      if (type === 'sword') {
        if (shot.addMark || shot.cold) this.addSwordMark(e, 1);
        if (shot.thirdSword || shot.cold) this.shatter(point);
        if (shot.cold) {
          e.slow = Math.max(e.slow, t + 2.3);
          if (shot.ice) e.root = Math.max(e.root, t + (e.boss ? .9 : 1.8));
          if (shot.winter) this.area(point, 24 * this.p.areaScale, 3, f => { f.root = Math.max(f.root, t + (f.boss ? .7 : 1.5)); }, 'prison');
          this.tryElementFusion(e, 'ice');
        }
        const markedBonus = shot.mark && (e.hp <= e.max / 2 || (e.swordMark || 0) >= 2) ? 1.6 : 1;
        this.damage(e, scale * markedBonus, shot.pure, from, -1, false, meta);
      } else if (type === 'dart') {
        const splash = shot.venomSplash && e.poison >= 3 && e.poisonEnd > t && t >= (h.venomSplashAt || 0);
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
        if (splash) {
          h.venomSplashAt = t + 1.6;
          this.attackSplash(e, point, 15, .65, 'venomSpill', foe => this.poison(foe, 1));
        }
      } else if (type === 'star' || type === 'coin' || type === 'orb') {
        if (shot.addLotus) this.addLotusMark(e, 1);
        this.damage(e, scale, true, from, -1, false, meta);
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
            chain: shot.chain, awake: shot.awake, sweep: shot.sweep,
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
        if (zone.carry) this.carryWhirl(zone);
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
      s.zones = s.zones.filter(z => z.id === 'chain' ? z.step < z.count : s.tick < z.start + z.gap * z.count);
      if (!s.shots.length) return;
      const shots = s.shots;
      s.shots = [];
      for (const shot of shots) {
        if (s.tick < shot.start) { s.shots.push(shot); continue; }
        let e = s.enemies.find(f => f.id === shot.target && live(f));
        if (!e) e = s.enemies.find(f => live(f) && !shot.seen.includes(f.id) && dist(f, shot.to) < 18);
        if (!e) continue;
        shot.target = e.id; shot.to = pos(e);
        if (shot.launchDelay && s.tick === shot.start) this.emit('launch', shot.from, shot.to, shot.by, shot.type);
        if (s.tick < shot.end) {
          if (shot.via && !shot.viaFlashed && 2 * (s.tick - shot.start) >= shot.end - shot.start) {
            shot.viaFlashed = true;
            this.emit('form', 'dartTurn', { to: shot.via, radius: 8, angle: aim(shot.via, shot.to) });
          }
          s.shots.push(shot);
        } else this.as(s.team.find(h => h.index === shot.by), () => this.landShot(shot, e));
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
    // 只在满足任一路线时计数。换兵暂停计数，切回、换人和续守都不会重置首击。
    breakthroughIn() { return 0; }
    tryBreakthrough(target, point, angle) {
      const h = this.h, left = this.breakthroughIn(h);
      if (!left) return;
      if (left > 1) {
        h.breakthroughLeft = left - 1;
        return;
      }
      const first = h.breakthroughLeft === undefined;
      h.breakthroughLeft = CM.BREAKTHROUGH_GAP;
      const s = this.s, p = this.p, t = this.time;
      const spread = Math.min(1.55, p.areaScale);
      const nearby = () => s.enemies.filter(e => live(e) && dist(e, point) <= 54 * spread)
        .sort((a, b) => dist(a, point) - dist(b, point));
      this.emit('breakthrough', h.index, pos(h), first);
      switch (this.hero.id) {
        case 'wudang': {
          const foes = nearby();
          for (let i = 0; i < 7 && foes.length && s.shots.length < 76; i++) {
            this.shoot('sword', h, foes[i % foes.length], 1.65, {
              bend: (i - 3) * 8, delay: Math.abs(i - 3) * 2, addMark: true, pure: true, extraShot: true, splash: true,
            });
          }
          break;
        }
        case 'shaolin':
          this.area(h, 36 * spread, 2.1 + 2 * p.def / p.atk, e => {
            e.broken = Math.max(e.broken, t + 3);
            if (!e.boss) e.stun = Math.max(e.stun, t + 1);
          }, 'quake', true);
          this.protect(h, .08);
          break;
        case 'tang': {
          // 先锁定爆点，前一个毒爆击杀相邻目标时，后续爆炸仍会发生。
          const centers = nearby().slice(0, 3).map(pos);
          const radius = 18 * spread;
          for (const center of centers) {
            this.emit('venom', center, radius);
            this.area(center, radius, 1.6, e => this.poison(e, 2), null, true);
          }
          break;
        }
        case 'emei': {
          this.addLotusMark(target, 3);
          const foes = nearby();
          for (let i = 0; i < 3 && foes.length && s.shots.length < 76; i++) {
            this.shoot('petal', h, foes[i % foes.length], 1.15, {
              bend: (i - 1) * 16, hops: 2, addLotus: i === 0, extraShot: true,
            });
          }
          break;
        }
        case 'beggar':
          for (const offset of [0, -.34, .34]) this.thrust(angle + offset, 84 * spread, 10 * spread, 1.85, 'dragon');
          break;
        case 'spear':
          this.thrust(angle, 88 * spread, 13 * spread, 2.4, 'blaze', true);
          s.zones.push({ id: 'flameSea', area: { to: point, radius: 22 * spread }, by: h.index,
            start: s.tick, gap: 30, count: 3, scale: .85, step: 0, rank: 1 });
          break;
      }
    }
    swordAttack(target, angle) {
      const h = this.h, p = this.p, s = this.s, t = this.time;
      const empowered = h.empowered, third = h.swings % 3 === 0;
      h.empowered = false;
      if (!p.swordMark && !p.united) {
        this.shoot('sword', h, target, 3 * (p.comet ? .8 : 1) * (empowered ? 1.35 : 1), {
          pure: empowered, addMark: empowered || third, thirdSword: third, basic: true, lightImpact: true,
          cold: third && !!(p.ice || p.winter), ice: !!p.ice, winter: !!p.winter,
        });
        return;
      }
      const swing = third ? 3 : h.swings % 3;
      const form = swordForms[swing - 1];
      const range = dist(h, target);
      const area = swing === 2 ? sector(h, angle, range + 8, .76) :
        { from: pos(h), to: along(h, angle, range + (swing === 3 ? 20 : 0)), radius: swing === 3 ? 5.5 : 2.3 };
      const side = swing === 1 ? [] : s.enemies.filter(e => live(e) && e !== target && contains(area, e))
        .sort((a, b) => dist(a, h) - dist(b, h)).slice(0, swing === 2 ? 2 : 4);
      this.emit('form', form, area);
      for (const e of [target, ...side]) {
        if (!live(e)) continue;
        if (empowered || third) this.addSwordMark(e, 1);
        const marked = e.hp <= e.max * .5 || e.swordMark >= 2;
        const main = [0, 2.75, 2.55, p.united ? 4.35 : 3.3][swing];
        const power = main * (e === target ? 1 : swing === 2 ? .46 : .66) * (p.comet ? .8 : 1) *
          (marked && p.swordMark ? 1.6 : 1) * (empowered ? 1.35 : 1);
        this.damage(e, power, empowered || (third && !!p.united), h, -1, false, { basic: true });
        if (swing === 1 && live(e)) e.broken = Math.max(e.broken, t + 1.3);
      }
      if (third) {
        const point = pos(target);
        this.shatter(point);
        if (live(target) && p.ice) {
          target.root = Math.max(target.root, t + (target.boss ? .9 : 1.8));
          this.tryElementFusion(target, 'ice');
        }
        if (p.winter) this.area(point, 24 * p.areaScale, 3, e => { e.root = Math.max(e.root, t + (e.boss ? .7 : 1.5)); }, 'prison');
      }
    }
    refractDart(target, excluded) {
      const h = this.h, s = this.s;
      // 毒雾是折点。镖出雾后找侧面的敌人，落点不与主镖或子母镖重复。
      const mist = s.zones.find(z => z.id === 'mist' && z.by === h.index && activeZone(z, s.tick) &&
        dist(h, z.area.to) >= 8 && lineDist(h, target, z.area.to) <= z.area.radius);
      if (!mist) return;
      const via = mist.area.to, direction = aim(h, via);
      const side = s.enemies.filter(e => live(e) && !excluded.includes(e.id) && dist(via, e) <= 37 &&
        Math.cos(aim(via, e) - direction) < .88).sort((a, b) => dist(via, a) - dist(via, b))[0];
      if (side) this.shoot('dart', h, side, .85, { via: pos(via), delay: 5, seen: excluded, bounced: true, extraShot: true });
    }
    attackSplash(target, point, radius, scale, form, status) {
      this.emit('form', form, { to: point, radius });
      for (const e of this.s.enemies) if (e !== target && live(e) && dist(e, point) <= radius) {
        status(e);
        this.damage(e, scale, true, point, -1, false, { basic: true, extraShot: true });
      }
    }
    rodCollision(target, from, angle) {
      if (target.boss || target.elite || target.cast || target.prop) return;
      const t = this.time, heavy = CM.hasWeapon(this.p, 'dragon_staff');
      const length = heavy ? 28 : 23;
      const to = along(from, angle, length);
      push(to, 0);
      const bump = this.s.enemies.filter(e => live(e) && e !== target && !e.prop &&
        Math.cos(aim(from, e) - angle) > .65 && lineDist(from, to, e) <= 6.5)
        .sort((a, b) => dist(from, a) - dist(from, b))[0];
      const contact = bump ? pos(bump) : to;
      const radius = heavy ? 19 : 14;
      Object.assign(target, bump ? along(from, aim(from, bump), Math.max(0, dist(from, bump) - 3)) : to);
      push(target, 0);
      target.stun = Math.max(target.stun, t + .55);
      this.emit('form', 'rodRush', { from, to: pos(target), radius: 4 });
      if (bump || dist(from, to) < length - .6) {
        this.emit('form', 'rodCrash', { to: contact, radius, angle });
        for (const e of this.s.enemies) if (live(e) && dist(contact, e) <= radius) {
          if (!e.boss) e.stun = Math.max(e.stun, t + .65);
          this.damage(e, heavy ? 2.2 : 1.4, false, contact, -1, false, { basic: true });
        }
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
          this.swordAttack(target, angle);
          if (p.comet) others().slice(0, 4).forEach((e, i) => this.shoot('sword', h, e, 2, {
            bend: (i % 2 ? 1 : -1) * (7 + i * 2), delay: i, extraShot: true,
          }));
          break;
        }
        case 'shaolin': {
          this.addZen(h, 8);
          const quake = (p.quake || p.roar) && h.swings % (p.roar ? 2 : 3) === 0;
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
            }, 'staffRing');
            if (hits >= 2) this.emit('slashMulti', pos(h), this.hero.color, hits, 'shaolin', angle, radius);
          } else {
            this.emit('form', 'staffTap', { to: start, angle, radius: 9 }, h.swings % 2 ? 1 : -1);
            displace(target, h, 3.2);
            this.damage(target, power, false, h, -1, false, { basic: true });
          }
          break;
        }
        case 'tang': {
          const extraCount = (p.fork ? 2 : 0) + (CM.hasWeapon(p, 'stormbox') && h.swings % 2 === 0 ? 1 : 0);
          const extra = extraCount ? others().slice(0, extraCount) : [];
          const excluded = [target.id, ...extra.map(e => e.id)];
          this.shoot('dart', h, target, p.plague ? .8 : 1, {
            detonate: !!p.detonate, basic: true, venomSplash: CM.hasWeapon(p, 'peacock'), bend: 0, seen: excluded,
          });
          extra.forEach((e, i) => this.shoot('dart', h, e, p.plague ? .8 : 1, {
            detonate: !!p.detonate, basic: true, bend: (i % 2 ? 1 : -1) * (10 + i * 3), delay: i + 1, seen: excluded,
          }));
          if (p.virulent && h.swings % 3 === 0) this.refractDart(target, excluded);
          break;
        }
        case 'emei': {
          this.shoot('petal', h, target, p.mirror ? 1.65 : 1, {
            hops: p.petals ? 4 : 0, bend: 7, mirror: !!p.mirror, basic: true, addLotus: !!p.petals,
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
          }
          if ((p.bloom || CM.hasWeapon(p, 'jadeflute')) && h.swings % 4 === 0) {
            s.zones = s.zones.filter(z => z.id !== 'lotusRoots' || z.by !== h.index);
            s.zones.push({ id: 'lotusRoots', area: { to: start, radius: Math.min(24, 15 * p.areaScale) },
              by: h.index, start: s.tick + 6, gap: 25, count: 2, step: 0, rank: 1,
              scale: Math.min(2.1, .48 + p.max * .025 / p.atk) });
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
          const sweepR = p.range + 8;
          const arc = sector(h, angle + side * .24, sweepR, 1.12);
          const nearFoes = p.sweep ? s.enemies.filter(e => live(e) && e !== target && contains(arc, e)).slice(0, 4) : [];
          const targets = [target, ...nearFoes];
          if (p.sweep) this.emit('form', 'sweep', arc, side);
          else this.emit('form', 'rodTap', { to: start, angle, radius: 9 }, side);
          const slam = p.dragon && h.swings % 4 === 0;
          for (const e of targets) {
            if (!live(e)) continue;
            if (e.root > t) this.shatter(pos(e));
            if (!slam || e !== target) displace(e, h, 3.6);
            const scale = p.snare && (e.slow > t || (e.expose || 0) > t) ? 1.65 : 1;
            this.damage(e, scale * (slam && e === target ? 1.7 : 1), false, h, -1, false, { basic: true });
            e.slow = Math.max(e.slow, t + 2);
          }
          if (targets.length >= 2) this.emit('slashMulti', pos(h), this.hero.color, targets.length, 'beggar', angle, sweepR);
          if (slam) this.rodCollision(target, start, angle);
          break;
        }
        case 'spear': {
          const crimson = CM.hasWeapon(p, 'crimson_spear');
          const charged = h.charged || (h.fireAvatar || 0) > t || (p.fury || p.ember || p.execution) && h.swings % (p.fury ? 3 : 4) === 0;
          h.charged = false;
          const piercing = charged && (p.fury || p.execution || p.cavalry || crimson);
          const power = (charged ? p.execution ? 3.5 : 2 : 1) * (p.inferno ? .8 : 1);
          if (piercing) {
            const length = (p.range + 11) * 1.75 * (crimson ? 1.3 : 1);
            const width = Math.min(13, (p.execution ? 5.2 : 7) * p.areaScale);
            this.thrust(this.firingAngle(target, length, width), length, width, power, 'blaze', !!p.ember, !!p.execution, true);
          } else {
            this.emit('form', 'spearPoint', { from: pos(h), to: start, radius: charged ? 4 : 2.6 });
            displace(target, h, 3.2);
            if (charged && p.ember) burn(target, 3, t, 2);
            this.damage(target, power, false, h, -1, false, { basic: true });
          }
          if (charged && p.ember) this.attackSplash(target, start, 14, .76, 'emberSpill', e => burn(e, 2.5, t, 1));
          break;
        }
      }
      this.tryBreakthrough(target, start, angle);
      if (s.books[1] && h.swings % 3 === 0) this.chaseSwords();
      // 装备【剑雨】：每 3 次普攻追加 2/3 柄追踪飞剑
      if (p.gearEffect === 'sword_rain' && h.swings % 3 === 0) {
        this.fireExtraShot('star', h, p.gearMythic ? 3 : 2, .92, { color: '#7ce8ff' });
      }
      // 【金镖散财】命格：每 3 次普攻撒出 3 枚穿刺金镖
      if (p.keystone === 'gold_rain' && h.swings % 3 === 0) {
        const gMul = 1 + Math.min(1.5, Math.floor(s.gold / 100) * .08);
        this.fireExtraShot('coin', h, 3, .85 * gMul);
      }
      // 天工翠珠 5 星：每 3 次普攻召出 1 枚追踪神机火雷轰炸敌群
      if (p.gem5?.gem_siege && h.swings % 3 === 0 && live(target)) {
        const pt = pos(target);
        this.emit('gadgetFx', 'bomb', pt, 16);
        this.area(pt, 16, 1.45 * this.qimenPowerMul(), f => { f.broken = Math.max(f.broken, t + 2.5); burn(f, 2, t, 1); }, 'ignite', true);
      }
      // 遗物【万剑归宗匣】：全队每累计 6 次普攻自动齐射 4 柄追踪飞剑！
      if (this.relicCount('sword_box')) {
        s.swordBoxSwings = (s.swordBoxSwings || 0) + 1;
        if (s.swordBoxSwings >= 6) {
          s.swordBoxSwings = 0;
          this.fireExtraShot('star', h, 4, 1.05 * this.qimenPowerMul(), { color: '#7ce8ff' });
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
        const voyage = s.voyages.shift();
        s.docked++;
        if (!voyage.awarded) {
          const { no, options, rerolled, picksLeft = 1, paidRerolls = 0, boughtExtra = false } = voyage;
          s.cargo.push({ no, options, rerolled, picksLeft, paidRerolls, boughtExtra, picked: [] });
          this.emit('boat', no);
        }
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
      if (e.poison && t >= e.poisonAt) {
        const owner = s.team.find(h => h.index === e.poisonBy) || s.team[0];
        e.poisonAt += .75;
        if (owner) this.as(owner, () => {
          const wp = (CM.hasWeapon(this.p, 'peacock') ? 1.4 : 1) * (1 + (this.p.gemBurnMul || 0));
          this.damage(e, e.poison * (this.p.virulent ? .45 : .25) * wp, true, owner, -1, false, { extraShot: true, periodic: true });
        });
      }
      if (live(e) && e.burn && t >= (e.burnAt || 0)) {
        const owner = this.bySchool('spear') || s.team[0];
        e.burn = this.relicCount('gu_worm') ? Math.max(1, e.burn - 1) : Math.max(0, e.burn - 1);
        if (!e.burn) e.burnStacks = 0;
        e.burnAt = t + 1;
        if (owner) this.as(owner, () => {
          const stacks = Math.max(1, e.burnStacks || 1);
          const wp = (CM.hasWeapon(this.p, 'sacred_order') ? 1.45 : 1) * (1 + (this.p.gemBurnMul || 0));
          this.damage(e, (this.p.inferno ? 1.25 : .42) * (1 + (stacks - 1) * .28) * wp, true, owner, -1, false, { extraShot: true, periodic: true });
        });
      }
      if (!live(e) || e.stun > t || e.airEnd > t) { e.wind = 0; return; }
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
      // 密集兵线的轻微推挤不应反复取消小兵已经起手的攻击。
      if (dist(e, target) > range + (e.wind ? (e.boss ? 2 : 3.5) : .15)) {
        e.wind = 0;
        const haste = (drums && e.kind !== 4 ? 1.25 : 1) * (rallied ? 1.22 : 1) * (this.relicCount('greed_box') ? 1.15 : 1);
        if (e.root <= t) move(e, target, STEP * def.speed * 1.8 * haste * this.difficulty.speed * (e.slow > t ? .48 : 1) * Math.min(1.65, 1 + t / 680), range - 1);
      } else if (e.wind && s.tick >= e.wind) {
        e.wind = 0;
        e.ready = t + def.period / attackSpeed;
        this.hurt(e, e.atk * (rallied ? 1.24 : 1), h);
      } else {
        const lead = windupTicks(e);
        const impact = (s.tick + lead) * STEP;
        if (!e.wind && e.ready <= impact && (!e.boss || e.castAt > impact)) {
          e.wind = s.tick + lead;
          e.windTarget = h?.index;
        }
      }
    }
    // 结算战场工事和可自动触发的遗物。
    stepFortifications() {
      const s = this.s, t = this.time;
      const lead = s.team[0];
      if (!lead) return;
      const bookFort = s.books[6] ? .14 * Math.sqrt(s.books[6]) : 0;
      const moziBoost = .18 * this.martialRank('mozi');
      const gemSiege = s.team.reduce((sum, _, i) => sum + (this.stats[i]?.gemSiegeBonus || 0), 0);
      const loneBannerBoost = this.relicCount('lone_banner') ? .6 : 0;
      const fortBoost = 1 + .35 * this.relicCount('dragon_banner') + bookFort + moziBoost + gemSiege + loneBannerBoost;
      // 黑市禁宝【孤城绝旗】：城灯每 10 秒自动震退近城敌人
      if (this.relicCount('lone_banner') && t >= (s.loneBannerAt || 10)) {
        s.loneBannerAt = t + 10;
        const closeFoes = s.enemies.filter(e => live(e) && e.x <= 48 && !e.prop);
        if (closeFoes.length) {
          this.emit('toll', pos(origin), 48);
          this.emit('synergy', pos(origin), '孤城绝旗 · 震敌护城', '#ff7f50');
          this.as(lead, () => {
            for (const f of closeFoes) {
              if (!f.boss) { push(f, 24); f.stun = Math.max(f.stun, t + 1.1); }
              this.damage(f, 1.4, true, origin);
            }
          });
        }
      }
      // 1. 悬赏军令状超时核验
      if (s.bounty && (t > s.bounty.deadline || !s.enemies.some(e => e.id === s.bounty.bossId && live(e)))) {
        if (t > s.bounty.deadline) this.emit('message', '军令状超时失利，押银未返');
        s.bounty = null;
      }
      // 红利只按实有存银发放，清空银袋不会凭空生息。
      if (this.relicCount('treasure_basin') && t >= (s.interestAt || 20)) {
        s.interestAt = t + 20;
        const gain = Math.min(35, Math.floor(s.gold * .03));
        s.gold += gain;
        if (gain) this.emit('synergy', pos(lead), '聚宝生息 +' + gain + '两', '#ffe052');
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
      // 墨家机关图：每 4.5 秒发射 1 枚追踪【神机火雷】爆破敌群
      const anyFort = (s.forts?.barricade || 0) + (s.forts?.ballista || 0) + (s.forts?.censer || 0) + (s.forts?.tower || 0) > 0;
      if (this.relicCount('mohist_blueprint') && anyFort && t >= (s.mohistMineAt || 4.5)) {
        const target = s.enemies.find(live);
        if (target) {
          s.mohistMineAt = t + 4.5;
          const pt = pos(target);
          this.as(lead, () => {
            this.emit('gadgetFx', 'bomb', pt, 19);
            this.area(pt, 19, 1.85 * this.qimenPowerMul(), e => {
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
          s.fireCartAt = t + 5;
          this.as(lead, () => {
            for (const target of targets) {
              const pt = pos(target);
              this.emit('fortShot', { x: 8, y: 12 }, pt, 3);
              burn(target, 3.5, t, 2);
              this.damage(target, 1.35 * this.qimenPowerMul(), true, origin, -1, false);
              this.tryElementFusion(target, 'fire');
              this.qimenShock(target, pt, 1.0);
            }
            if (roomForZone(s)) {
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
            const scale = (def.dps[bLv - 1] * fortBoost) / Math.max(1, this.stats[0].atk) * (1 + (lead.level - 1) * .12);
            this.as(lead, () => {
              for (const e of inside) {
                e.slow = Math.max(e.slow, t + 1.3);
                e.broken = Math.max(e.broken, t + 2);
                if (bLv >= 2) burn(e, 2.5, t, 1);
                if ((bLv >= 3) && s.tick % 90 === 0) displace(e, pt, 10);
                this.damage(e, scale, bLv >= 2, pt, -1, false);
              }
            });
            if ((bLv >= 3) && s.tick % 90 === 0) this.emit('form', 'ignite', { to: pt, radius: r });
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
          const shotCount = (aLv >= 2 ? 2 : 1) + (volley ? 2 : 0);
          const scale = (def.dmg[aLv - 1] * fortBoost) / Math.max(1, this.stats[0].atk) * (1 + (lead.level - 1) * .13);
          this.as(lead, () => {
            let fired = 0;
            for (const target of pool) {
              if (!live(target)) continue;
              this.emit('fortShot', pt, pos(target), aLv);
              if (aLv >= 2) target.broken = Math.max(target.broken, t + 4);
              this.damage(target, scale, true, pt, -1, false);
              this.qimenShock(target, pt, scale * .75);
              if (aLv >= 3) {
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
      // 6. 天雷八卦塔 (tower)：链电减速 + Lv2 4跳破甲计入劫雷 + Lv3 每3次展开雷狱定身并全队回 6 气！
      const tLv = s.forts?.tower || 0;
      if (tLv > 0 && t >= (s.fortTimers.tower || 0)) {
        const def = CM.fortDefs[3], pt = { x: def.x, y: def.y };
        const pool = s.enemies.filter(e => live(e) && dist(e, pt) <= 175).sort((a, b) => dist(a, pt) - dist(b, pt));
        if (pool.length) {
          s.fortTimers.tower = t + def.period[tLv - 1] / fortBoost;
          s.towerShots = (s.towerShots || 0) + 1;
          const main = pool[0];
          const chains = def.chains[tLv - 1];
          const scale = (def.dmg[tLv - 1] * fortBoost) / Math.max(1, this.stats[0].atk) * (1 + (lead.level - 1) * .13);
          this.as(lead, () => {
            this.emit('bookArc', pt, pos(main), '#b8a4ff');
            main.slow = Math.max(main.slow, t + 2);
            if (tLv >= 2) main.broken = Math.max(main.broken, t + 3.5);
            if (tLv >= 2) this.triggerThunder(main, scale, lead, chains - 1);
            else {
              this.emit('thunder', pos(main));
              this.damage(main, scale, true, pt, -1, false);
              let prev = pos(main);
              for (const hop of pool.slice(1, chains)) {
                this.emit('bookArc', prev, pos(hop), '#b8a4ff');
                hop.slow = Math.max(hop.slow, t + 1.8);
                this.damage(hop, scale * .72, true, prev, -1, false);
                prev = pos(hop);
              }
            }
            this.qimenShock(main, pt, scale * .75);
            // Lv3 每第 3 次展开雷狱磁场定身并给全队回复 6 点真气
            if (tLv >= 3 && s.towerShots % 3 === 0) {
              const zp = pos(main);
              this.emit('fusion', 'thunderTower', zp, 26);
              this.emit('synergy', zp, '雷狱磁场 · 全队回气', '#c4a0ff');
              for (const f of s.enemies) if (live(f) && dist(f, zp) <= 26) {
                if (!f.boss) f.root = Math.max(f.root, t + 1.8);
                f.broken = Math.max(f.broken, t + 4);
                this.damage(f, scale * 1.25, true, zp, -1, true);
              }
              for (const ally of s.team) if (live(ally)) this.as(ally, () => this.gain(6));
            }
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
          if (!this.relicCount('gu_altar')) this.heal(this.p.heal + (t - h.hit >= 4 ? this.p.max * .015 : 0));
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
        // 玄武金珠 5 星：每 4 秒自动获得 14% 护盾并反震周围敌军
        if (live(h) && this.p.gem5?.gem_shield && t >= (h.gemShieldAt || 4)) {
          h.gemShieldAt = t + 4;
          this.protect(h, .14);
          this.area(h, 20, .85 + this.p.def * 1.4 / Math.max(1, this.p.atk), null, 'roar', true);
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
              this.area(ph, 18, 1.35 * this.qimenPowerMul(), null, null, true);
            });
            continue;
          }
          if (t >= ph.nextShot) {
            ph.nextShot = t + .65;
            const foe = s.enemies.filter(live).sort((a, b) => dist(a, ph) - dist(b, ph))[0];
            if (foe && dist(foe, ph) <= 92) {
              this.as(owner, () => this.fireExtraShot('star', ph, 1, .95 * this.qimenPowerMul(), { color: CM.heroes[owner.index].color }));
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
        // 人物出场在战场中间，开战后以当前位置动态迎敌，清完敌人或走位后留在原地，且最右不超过屏幕 65%（HERO_MAX_X）。
        const guardMaxX = ranged ? Math.min(HERO_MAX_X, Math.max(anchor + 24, h.x + 28, 58)) : Math.min(HERO_MAX_X, Math.max(anchor + 36, h.x + 36, 74));
        const engageX = Math.min(208, Math.max(anchor + 66, h.x + 66, 118));
        const target = this.target(reach + (h.strikeAt ? 2 : 0));
        const inRange = target && dist(h, target) <= reach;
        const shouldEngage = target && (
          inRange ||
          dist(h, target) <= reach + 4 ||
          target.x <= engageX ||
          (target.x <= Math.min(205, engageX + 26) && (foes[target.kind].reach >= 30 || target.boss))
        );
        const gap = reach * spacing[id];
        const side = id === 'beggar' ? (h.swings % 2 ? -8 : 8) : id === 'tang' ? (slot % 2 ? 7 : -7) : id === 'emei' ? 6 : 0;
        const capX = Math.min(HERO_MAX_X, target && foes[target.kind].reach >= reach && target.x <= Math.min(205, engageX + 26) ? guardMaxX + 20 : guardMaxX);
        // 迎敌时若目标在右侧，不因保持射程间距或阵位上限而向左倒退，同时严格不超过最右 65% 边界。
        const engageXTo = target
          ? (target.x >= h.x ? Math.min(HERO_MAX_X, target.x, Math.max(h.x, clamp(target.x - gap, 4, capX))) : clamp(target.x - gap, 4, capX))
          : Math.min(h.x, HERO_MAX_X);
        const to = shouldEngage ? {
          x: engageXTo,
          y: clamp(target.y + side, field.top, field.bottom),
        } : null;
        const casting = h.facingUntil > t;
        const stick = slot === s.active ? this.moveStick : null;
        if (stick) {
          // 手机横屏左手摇杆手动走位：略高于自动巡防速度以便拉扯躲红圈与绕背，最右不超出屏幕 65%，松手后原地稳住片刻。
          const stepLen = this.p.walk * 1.18 * STEP * stick.power;
          const nx = clamp(h.x + stick.x * stepLen, 4, HERO_MAX_X);
          const ny = clamp(h.y + stick.y * stepLen, field.top, field.bottom);
          const moved = Math.hypot(nx - h.x, ny - h.y);
          h.x = nx;
          h.y = ny;
          if (moved > 1e-4) h.walk = (h.walk || 0) + moved * .35;
          if (!casting && Math.abs(stick.x) > .12) h.left = stick.x < 0;
          h.manualHoldUntil = t + 1.15;
        } else if (slot === s.active && (h.manualHoldUntil || 0) > t) {
          // 松开摇杆后的短时稳位：避免刚躲开首领红圈就被自动寻路拉回危险区。
        } else if (to && !h.strikeAt && !casting && !inRange) {
          // 目标已在普攻射程内时原地站定出招；无迎敌目标时留在原地，不再走回初始位置。
          move(h, to, this.p.walk * STEP, 1);
        }
        clampHero(h);
        if (h.strikeAt && s.tick >= h.strikeAt) {
          h.strikeAt = 0;
          if (target && dist(h, target) <= reach + 2) this.attack(target);
          else h.ready = t + .08;
        }
        if (target) {
          if (!casting && !stick && Math.abs(target.x - h.x) > .4) h.left = target.x < h.x;
          if (live(target) && !h.strikeAt && dist(h, target) <= reach && t >= h.ready) this.prepare();
        }
      }
      this.actor = null;
      s.enemies = s.enemies.filter(live);
    }
  }
  Object.assign(CM, {
    Run, foes, dist, field, MAX_OIL: balance.oil, STEP, CONTACT, need, duos, books, bookSets, bookSetRank, STARTER_KILLS, hasPair,
    CHAIN, chainArts, chainAt, chainOptions, awakeningFor, chainReady, chainMotions, awakenings, sweepMarks, canSweep, airHeight,
    difficulties, difficultyOf, difficultyCurve, ROUND_TICKS, shotTypes, zoneTypes, along, wheelPoint, windupTicks,
    DOCK_TIME: balance.dockTime, FLAG_RADIUS: balance.flagRadius, chiefMoves, chiefTactics, chiefChains,
    chiefChainLabel, chainMoveName, phaseOf, PARRY, PURSUIT, DASH_WIDTH,
    DEFAULT_ANCHOR_X, ANCHOR_MIN_X, ANCHOR_MAX_X,
  });
})();
