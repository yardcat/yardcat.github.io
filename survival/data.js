// 避难所（Reatomized 完整对齐版）配置表
// 所有数值、难度、角色、宠物、物品、损坏链、事件、外出定向表与多结局均集中在此；可在 admin.html 中可视化调整并保存为 config.json。

window.SURVIVAL_DATA = {
  CONFIG: {
    // 切换房间和思考不扣时。补给包和一份随机散装补给独立于装备池。
    rush: {
      seconds: 60,
      familySeconds: 12,
      supplySeconds: 12,
      supplyWater: 1,
      supplySoup: 1,
      gearCount: 6,
      mustIncludeItems: [],
      riskyPenalty: 'injured',
    },
    // 核心生存生理与事件参数（全部可在 admin.html 中控制）
    survival: {
      portionPerUnit: 4,
      thirstDaysToThirsty: 2,
      thirstDaysToDehydrated: 4,
      thirstDaysToDie: 6,
      hungerDaysToHungry: 3,
      hungerDaysToStarving: 7,
      hungerDaysToDie: 11,
      hungerSoupRecoverDays: 4, // 极饿时喝 1 份汤抵消几天饥饿（非瞬间清零）
      sickDaysGrace: 12,
      sickDeathChance: 0.15,
      injuredDaysGrace: 6,
      injuredDeathChance: 0.25,
      // 崩溃后果（Reatomized 强化）
      crazyEventChance: 0.35,
      crazySpillChance: 0.4,
      crazyDropItemChance: 0.25,
      crazyHurtChance: 0.2,
      crazyLeaveChance: 0.15,
      // Mary Jane 变异
      mutantChanceOnDustOrSoup: 0.45,
      // 外出与疲劳
      minExpeditionDays: 3,
      maxExpeditionDays: 6,
      fatigueDaysAfterExpedition: 2,
      expeditionSoupMin: 0,
      expeditionSoupMax: 2,
      expeditionWaterMin: 0,
      expeditionWaterMax: 2,
      expeditionBaseTools: 1,
      expeditionMapCarryBonus: 1,
      expeditionGearLoseChance: 0.35,
      expeditionBonusChance: 0.3,
      expeditionMaskBreakChance: 0.25,
      expeditionMaskSickChance: 0.2, // 辐射期戴防毒面具仍生病的概率（wiki 约 20%）
      expeditionMaskMissingChance: 0.1, // 辐射期戴防毒面具失踪概率（wiki 约 10%）
      expeditionSickChanceNoMask: 0.45,
      expeditionInjureChanceNoWeapon: 0.25,
      expeditionMissingChance: 0.12, // 无武器/地图外出失踪基础概率
      expeditionBadStatusMissingBonus: 0.15, // 带病/伤/崩溃外出额外增加的失踪概率
      expeditionSafeWeapons: ['axe', 'rifle', 'flashlight'],
      radiationSafeDayMin: 16,
      radiationSafeDayMax: 30,
      radiationSafeChance: 0.12,
      // 理智无聊阶段（bored → crazy）与绿皮玛丽自主外出
      boredDaysToWarn: 5,
      boredDaysToCrazy: 8,
      boredCrazyChance: 0.25,
      mutantWanderChance: 0.15,
      // 宠物与猫咪克隆
      petPancakeFindChance: 0.15,
      petPancakeDefendChance: 0.65,
      petSharikovCalmChance: 0.45,
      catCloneGoal: 8,
      // 事件节奏
      firstEventDay: 1,
      raiderStartDay: 6,
      raiderBonusWeight: 2,
      raiderStealItemChance: 0.55,
      raiderOverrunFails: 2, // 连续几次无力抵御强盗直接触发占领团灭
      armyFakeKnockChance: 0.35, // 最终敲门未用收音机核对时，遇到伪装强盗的概率
      drivenAwayChance: 0.55, // 无人守家且未留挂锁时，归来发现避难所被占领/锁死的概率（对齐原版高风险）
      drivenAwayWithLockChance: 0.12, // 无人守家但屋内留有挂锁时，仍被强行撬门占领的概率
      vehicleFuelSoup: 20, // 房车逃生所需燃料（5 罐 = 20 份汤）
      eventTriggerChance: 1, // 每个有成员留守的生存日都有一件待处理事件
      // 5 条主线结局目标步数（另加跨局房车逃生结局）
      rescueGoal: 4,
      twinsGoal: 4,
      agentGoal: 3,
      scientistGoal: 3,
      catsGoal: 3,
    },
  },

  // 5 档难度（简单 / 正常 / 困难 / 噩梦 / 炼狱）
  DIFFICULTIES: [
    {
      id: 'little_boy',
      name: '简单',
      icon: 'easy',
      rushSecondsBonus: 12,
      riskMult: 0.6,
      desc: '搜救时间充裕，生病、受伤和失踪的概率较低。',
    },
    {
      id: 'fat_man',
      name: '正常',
      icon: 'normal',
      rushSecondsBonus: 0,
      riskMult: 1,
      desc: '常规搜救时间和生存风险。',
    },
    {
      id: 'hard',
      name: '困难',
      icon: 'hard',
      rushSecondsBonus: -12,
      riskMult: 1.5,
      desc: '搜救时间吃紧，强盗、生病和失踪风险显著上升。',
    },
    {
      id: 'nightmare',
      name: '噩梦',
      icon: 'hard',
      rushSecondsBonus: -18,
      riskMult: 1.9,
      desc: '时间极度紧张，疾病、崩溃与强盗接连来袭。',
    },
    {
      id: 'tsar_bomba',
      name: '炼狱',
      icon: 'end_wipe',
      rushSecondsBonus: -24,
      riskMult: 2.3,
      desc: '极致短时搜救与高压风险，每一步都游走在团灭边缘！',
    },
  ],

  // 经典 4 人家庭（开局可选 Ted 或 Dolores 作为主控守门人）
  FAMILY: [
    {
      id: 'ted',
      name: '爸爸 铁柱',
      short: '爸爸',
      color: '#5f86a6',
      room: 'hatch',
      selectableLead: true,
      perk: '均衡稳健，与家人拥有相同的外出搜刮基础概率。',
      stats: { carryBonus: 0, sickResist: 0, sanityResist: 0 },
    },
    {
      id: 'dolores',
      name: '妈妈 翠花',
      short: '妈妈',
      color: '#b86b62',
      room: 'living',
      selectableLead: true,
      perk: '冷静细腻，与家人拥有相同的外出搜刮基础概率。',
      stats: { carryBonus: 0, sickResist: 0, sanityResist: 0 },
    },
    {
      id: 'mary_jane',
      name: '女儿 春妮',
      short: '女儿',
      color: '#c9934c',
      room: 'bedroom',
      selectableLead: false,
      isChild: true,
      canMutate: true,
      perk: '受辐射/毒汤有概率变异成无敌「绿皮玛丽」（免渴/免疲劳/免疫病伤崩溃）。',
      stats: { carryBonus: 0, sickResist: 0, sanityResist: 0 },
    },
    {
      id: 'timmy',
      name: '儿子 小明',
      short: '儿子',
      color: '#6b9468',
      room: 'kitchen',
      selectableLead: false,
      isChild: true,
      perk: '基础搜刮概率与大人相同；若长期断水断粮会离家出走。',
      stats: { carryBonus: 0, sickResist: 0, sanityResist: 0 },
    },
  ],

  // 宠物伙伴（Reatomized 经典双宠）
  PETS: {
    pancake: {
      name: '狗狗「旺财」',
      desc: '可帮你吓退强盗，并偶尔顺手找回罐头汤或矿泉水。',
    },
    sharikov: {
      name: '猫咪「招财」',
      desc: '安抚全家情绪，持续投喂可达成「猫咪帝国」隐藏结局！',
    },
  },

  // 经典 17 件物品 + 5 种损坏态（均可由百科手册修复）
  ITEMS: {
    soup: {
      name: '罐头汤', kind: 'consumable', room: 'kitchen', rushSeconds: 6,
      desc: '生命之源。1 罐可分 4 份口粮，缓解饥饿。',
    },
    water: {
      name: '矿泉水', kind: 'consumable', room: 'kitchen', rushSeconds: 6,
      desc: '最重要资源！1 瓶可分 4 口水，脱水致命。',
    },
    medkit: {
      name: '急救包', kind: 'tool', room: 'bedroom', rushSeconds: 6,
      desc: '在分配页治愈生病或受伤的家庭成员。',
    },
    axe: {
      name: '斧头', kind: 'tool', room: 'hatch', rushSeconds: 6,
      breakableTo: 'axe_broken',
      desc: '防身、抵御强盗、外出防伤（可能崩柄损坏）。',
    },
    axe_broken: {
      name: '断柄斧头', kind: 'broken', room: 'hatch',
      repairTo: 'axe',
      desc: '斧柄劈断了，可用「百科手册」修好。',
    },
    rifle: {
      name: '步枪', kind: 'tool', room: 'living', rushSeconds: 12,
      breakableTo: 'rifle_broken',
      desc: '强力防身武器，配弹药震慑强盗最稳。',
    },
    rifle_broken: {
      name: '卡壳步枪', kind: 'broken', room: 'living',
      repairTo: 'rifle',
      desc: '枪栓卡死了，可用「百科手册」修好。',
    },
    ammo: {
      name: '弹药', kind: 'consumable', room: 'living', rushSeconds: 6,
      desc: '配合步枪使用；外出携带可定向搜出枪械/手提箱/面具等。',
    },
    lock: {
      name: '挂锁', kind: 'tool', room: 'hatch', rushSeconds: 6,
      desc: '一次性无伤抵御强盗；外出携带可额外搜出水/步枪/手册。',
    },
    bug_spray: {
      name: '杀虫剂', kind: 'tool', room: 'kitchen', rushSeconds: 6,
      desc: '驱赶蟑螂/蜘蛛；外出携带可额外搜出地图/罐头/收音机。',
    },
    gas_mask: {
      name: '防毒面具', kind: 'tool', room: 'hatch', rushSeconds: 6,
      breakableTo: 'gas_mask_broken',
      desc: '早期外部辐射未散时外出必备，防止生病。',
    },
    gas_mask_broken: {
      name: '破面具', kind: 'broken', room: 'hatch',
      repairTo: 'gas_mask',
      desc: '滤芯裂了，可用「百科手册」修好。',
    },
    radio: {
      name: '收音机', kind: 'tool', room: 'living', rushSeconds: 12,
      breakableTo: 'radio_broken',
      desc: '播报辐射消退、触发救援结局；外出可定向找水/急救/步枪。',
    },
    radio_broken: {
      name: '坏收音机', kind: 'broken', room: 'living',
      repairTo: 'radio',
      desc: '滋啦不出声，可用「百科手册」修好。',
    },
    book: {
      name: '百科手册', kind: 'tool', room: 'bedroom', rushSeconds: 6,
      unbreakable: true,
      desc: '多功能神器（永不损坏丢失）！可修理所有损坏装备、应对事件。',
    },
    map: {
      name: '地图', kind: 'tool', room: 'bedroom', rushSeconds: 6,
      breakableTo: 'map_broken',
      desc: '辅助探险降低失踪风险，也是军队/双胞胎结局关键。',
    },
    map_broken: {
      name: '破损地图', kind: 'broken', room: 'bedroom',
      repairTo: 'map',
      desc: '被雨水泡烂了边角，可用「百科手册」修补。',
    },
    flashlight: {
      name: '手电筒', kind: 'tool', room: 'bedroom', rushSeconds: 6,
      breakableTo: 'flashlight_broken',
      desc: '探索暗处、打光求救或收养狗狗「旺财」。',
    },
    flashlight_broken: {
      name: '坏手电', kind: 'broken', room: 'bedroom',
      repairTo: 'flashlight',
      desc: '接触不良了，可用「百科手册」修好。',
    },
    suitcase: {
      name: '手提箱', kind: 'tool', room: 'bedroom', rushSeconds: 12,
      desc: '带入避难所后自动开出多件随机物资组合。',
    },
    cards: {
      name: '扑克牌', kind: 'tool', room: 'living', rushSeconds: 6,
      breakableTo: 'cards_broken',
      desc: '防止发疯；外出携带可额外带回 1 瓶水/手册/地图。',
    },
    cards_broken: {
      name: '缺张扑克', kind: 'broken', room: 'living',
      repairTo: 'cards',
      desc: '散落缺了好几张，可用「百科手册」重新拼凑。',
    },
    checkers: {
      name: '跳棋', kind: 'tool', room: 'living', rushSeconds: 6,
      breakableTo: 'checkers_broken',
      desc: '保持理智；外出携带可额外带回 1 罐汤/收音机/弹药。',
    },
    checkers_broken: {
      name: '残缺跳棋', kind: 'broken', room: 'living',
      repairTo: 'checkers',
      desc: '棋子丢了大半，可用「百科手册」做替代棋子。',
    },
    harmonica: {
      name: '口琴', kind: 'tool', room: 'living', rushSeconds: 6,
      breakableTo: 'harmonica_broken',
      desc: '安抚情绪，还能应对强盗或换取物资。',
    },
    harmonica_broken: {
      name: '走音口琴', kind: 'broken', room: 'living',
      repairTo: 'harmonica',
      desc: '簧片卡住了，可用「百科手册」校正修好。',
    },
  },

  // 手提箱开箱组合（weight 决定相对出现概率）
  SUITCASE_LOOT_TABLES: [
    { label: '弹药 + 手电筒', weight: 20, items: ['ammo', 'flashlight'] },
    { label: '步枪 + 地图', weight: 10, items: ['rifle', 'map'] },
    { label: '矿泉水 + 地图', weight: 25, water: 4, items: ['map'] },
    { label: '罐头汤 + 急救包', weight: 20, soup: 4, items: ['medkit'] },
    { label: '防毒面具 + 扑克牌', weight: 15, items: ['gas_mask', 'cards'] },
    { label: '挂锁 + 口琴', weight: 15, items: ['lock', 'harmonica'] },
  ],

  // 原作 6 组外出定向额外掉落表（weight 为组内相对权重，如水高步枪低）
  EXPEDITION_GEAR_BONUSES: {
    cards: [
      { label: '1 瓶水', weight: 50, water: 4 },
      { label: '百科手册', weight: 20, items: ['book'] },
      { label: '地图', weight: 30, items: ['map'] },
    ],
    checkers: [
      { label: '1 罐汤', weight: 50, soup: 4 },
      { label: '收音机', weight: 25, items: ['radio'] },
      { label: '弹药', weight: 25, items: ['ammo'] },
    ],
    radio: [
      { label: '1 瓶水', weight: 55, water: 4 },
      { label: '急救包', weight: 30, items: ['medkit'] },
      { label: '步枪', weight: 15, items: ['rifle'] },
    ],
    lock: [
      { label: '1 瓶水', weight: 55, water: 4 },
      { label: '步枪', weight: 15, items: ['rifle'] },
      { label: '百科手册', weight: 30, items: ['book'] },
    ],
    ammo: [
      { label: '步枪', weight: 10, items: ['rifle'] },
      { label: '手提箱', weight: 12, items: ['suitcase'] },
      { label: '防毒面具', weight: 18, items: ['gas_mask'] },
      { label: '跳棋', weight: 15, items: ['checkers'] },
      { label: '斧头', weight: 15, items: ['axe'] },
      { label: '1 瓶水', weight: 30, water: 4 },
    ],
    bug_spray: [
      { label: '地图', weight: 35, items: ['map'] },
      { label: '1 罐汤', weight: 45, soup: 4 },
      { label: '收音机', weight: 20, items: ['radio'] },
    ],
  },

  // 完整避难所事件池（105 个独立事件：随机指派军方链/真假敲门、双胞胎4步+黑暗面、双宠互斥、招财3分支+猫咪克隆潮、跨局房车、外星/广播/邻居/生物/灾害/家庭心理）
  EVENTS: [
    // --- 军队救援线：0→1 建联 → 从 5 个随机指派任务中完成任意 2 个（1→3） → army_knock 真假敲门（3→4） ---
    {
      id: 'radio_broadcast', icon: 'antenna', tag: '军队救援', minDay: 4, weight: 2,
      requiresItem: 'radio', maxProgress: { rescue: 0 },
      title: '收音机传出军方频道！',
      desc: '杂音中有人重复：“幸存者请调频至 94.5 并保持回应……”',
      choices: [
        { id: 'listen', label: '守着收音机记录暗号', needItem: 'radio', result: { log: '我们屏息记下了军队撤离频率，接下来留意军方随机指派的核验任务！', rescueDelta: 1, breakChance: { item: 'radio', chance: 0.2 } } },
        { id: 'ignore', label: '省着点别折腾它', result: { log: '我们关掉了收音机，地下室又回到死寂。' } },
      ],
    },
    {
      id: 'signal_flare', icon: 'antenna', tag: '军方任务', minDay: 8, weight: 2,
      militaryTask: true, requiresItem: 'radio', requiresProgress: { rescue: 1 }, maxProgress: { rescue: 2 },
      title: '门外传来直升机轰鸣！',
      desc: '螺旋桨声隐约掠过头顶，军方要求我们发出可见信号……',
      choices: [
        { id: 'use_flash', label: '用手电筒打光求救', needItem: 'flashlight', result: { log: '手电筒连闪三下！远方闪回了确认灯号，军方认可了我们的坐标！', rescueDelta: 1, breakChance: { item: 'flashlight', chance: 0.2 } } },
        { id: 'use_map', label: '用地图确认汇合点', needItem: 'map', result: { log: '对照广播里的地标，圈出了安全撤离点，完成一项军方指派！', rescueDelta: 1 } },
        { id: 'wait', label: '不敢开门，继续躲着', result: { log: '直升机声渐行渐远，大家沉默了很久。', crazyChance: 0.2 } },
      ],
    },
    {
      id: 'army_drop_signal', icon: 'antenna', tag: '军方任务', minDay: 9, weight: 2,
      militaryTask: true, requiresItem: 'radio', requiresProgress: { rescue: 1 }, maxProgress: { rescue: 2 },
      title: '天亮时天空掠过侦察机！',
      desc: '军方已经收到大致坐标，要求我们在附近留下可识别的地面标记！',
      choices: [
        { id: 'paint_axe', label: '用斧头劈出求救大字', needItem: 'axe', result: { log: '我们在草坪砍出大大的 SOS，侦察机盘旋确认！', rescueDelta: 1, breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'use_cards_fire', label: '点几张旧纸冒烟', needItem: 'cards', result: { log: '一缕白烟缓缓升空，侦察机闪灯回应！', rescueDelta: 1 } },
        { id: 'stay', label: '怕引来强盗，算了', result: { log: '我们按捺住冲动，安静待在地下室。' } },
      ],
    },
    {
      id: 'army_knock', icon: 'antenna', tag: '军队救援', minDay: 15, weight: 3,
      requiresProgress: { rescue: 3 }, maxProgress: { rescue: 3 },
      title: '有人按三长两短敲门！',
      desc: '这正是收音机里约定的最终救援暗号……但废土里也有伪装成军队的强盗！用收音机核对口令最稳妥。',
      choices: [
        { id: 'answer_radio', label: '用收音机核对口令（安全识真假）', needItem: 'radio', result: { log: '口令分毫不差！门外响起了重型装甲车的引擎声！', armyVerifyRadio: true, breakChance: { item: 'radio', chance: 0.15 } } },
        { id: 'open_careful', label: '直接隔门回应（小心伪装强盗！）', result: { log: '我们屏息推开一丝门缝……', armyBlindOpen: true } },
        { id: 'stay_quiet', label: '太可疑了，保持沉默', result: { log: '敲门声停了，也许我们错过了一次机会，也或许避开了一场伏击。' } },
      ],
    },

    // --- 双胞胎线（严格顺序 0→1→2→3→4；走黑暗面抢劫邻居/流浪汉会永久锁死） ---
    {
      id: 'twins_call', icon: 'twins', tag: '双胞胎', minDay: 4, weight: 2,
      twinsChain: true, maxProgress: { twins: 0 },
      title: '对讲频道传来稚嫩童声',
      desc: '“我们躲在废墟学校里，有人能拿地图或手册帮我们汇合吗？”',
      choices: [
        { id: 'help_book', label: '照百科手册教他们求生', needItem: 'book', result: { log: '我们认真转述了净化水和发信号的步骤，双胞胎兴奋道谢！', twinsDelta: 1 } },
        { id: 'help_map', label: '用地图标注汇合路线', needItem: 'map', result: { log: '双胞胎记下了地下水道捷径，约定好暗号！', twinsDelta: 1 } },
        { id: 'help_radio', label: '保持收音机通话鼓励他们', needItem: 'radio', result: { log: '断断续续的对话让我们和这对双胞胎越来越信任。', twinsDelta: 1 } },
        { id: 'skip', label: '自身难保，先挂断', result: { log: '频道归于静默，心里略微发酸。' } },
      ],
    },
    {
      id: 'twins_supply', icon: 'twins', tag: '双胞胎', minDay: 8, weight: 2,
      twinsChain: true, requiresProgress: { twins: 1 }, maxProgress: { twins: 1 },
      title: '双胞胎托信使送来纸条',
      desc: '他们正在清理前往避难所的通道，需要一点补给或防身工具支援。',
      choices: [
        { id: 'give_soup', label: '送出 2 份罐头汤', result: { log: '信使收下汤快速离开，并约定几天后再联系。', requireSupply: { soup: 2 }, loseSupply: { soup: 2 }, twinsDelta: 1 } },
        { id: 'give_axe', label: '借出斧头帮他们破障', needItem: 'axe', consumeItem: 'axe', result: { log: '有斧头清障快多了，双胞胎的营地已经靠近！', twinsDelta: 1 } },
        { id: 'refuse', label: '这次实在拿不出来', result: { log: '我们咬牙拒绝，只希望他们能自己撑住。' } },
      ],
    },
    {
      id: 'twins_academy', icon: 'twins', tag: '双胞胎', minDay: 12, weight: 2,
      twinsChain: true, requiresProgress: { twins: 2 }, maxProgress: { twins: 2 },
      title: '双胞胎筹建「废土学院」',
      desc: '“我们想整理好新社区的路线和教材！能借地图或百科手册帮个忙吗？”',
      choices: [
        { id: 'lend_map', label: '献出地图规划路线', needItem: 'map', result: { log: '双胞胎激动地描下了完整路线图，约好很快来接我们！', twinsDelta: 1, breakChance: { item: 'map', chance: 0.15 } } },
        { id: 'lend_book', label: '用百科手册传授生存课', needItem: 'book', result: { log: '手册里的知识让他们如获至宝，社区终于成型！', twinsDelta: 1 } },
        { id: 'lend_cards', label: '送一副扑克牌哄孩子们', needItem: 'cards', consumeItem: 'cards', result: { log: '久违的笑声飘出学校，大家都非常信任我们！', twinsDelta: 1 } },
        { id: 'skip', label: '这次实在腾不出东西', result: { log: '双胞胎点点头说下次再问我们。' } },
      ],
    },
    {
      id: 'twins_meet', icon: 'twins', tag: '双胞胎', minDay: 16, weight: 2,
      twinsChain: true, requiresProgress: { twins: 3 }, maxProgress: { twins: 3 },
      title: '双胞胎敲响地下室铁门！',
      desc: '“我们照着地图找来了！快收拾东西，大家一起离开这里！”',
      choices: [
        { id: 'open', label: '打开铁门与他们会合', result: { log: '终于等到这一天，两家人紧紧相拥！', twinsDelta: 1 } },
        { id: 'delay', label: '再犹豫一下', result: { log: '他们说会在附近多等两天。' } },
      ],
    },

    // --- 旺财（Pancake）完整 4 步收养链 + 入住后遛狗事件 ---
    {
      id: 'pancake_growling', icon: 'pancake', tag: '旺财', minDay: 2, weight: 2,
      requiresPancakeStep: 0,
      title: '门外传来一阵低吼声！',
      desc: '漆黑的台阶上似乎蹲着什么毛茸茸的东西，发出不安的低吼……',
      choices: [
        { id: 'use_flash', label: '拿手电筒照清楚是什么', needItem: 'flashlight', result: { log: '灯光下是只眼神温柔的金毛小狗，看起来又怕又饿，我们喊它「旺财」！', pancakeStep: 1 } },
        { id: 'use_rifle', label: '隔门朝声音开一枪', needItem: 'rifle', consumeItem: 'ammo', result: { log: '一声凄厉呜咽划破夜空，门外再也没有动静……我们可能永远失去了一个朋友。', pancakeFail: true } },
        { id: 'use_spray', label: '朝门缝狂喷杀虫剂', needItem: 'bug_spray', result: { log: '一阵剧烈咳嗽后，那只小动物慌张逃进了废墟。', pancakeFail: true } },
        { id: 'ignore', label: '不敢开门，装作没听见', result: { log: '低吼声慢慢消失在夜色里。' } },
      ],
    },
    {
      id: 'pancake_hungry', icon: 'pancake', tag: '旺财', minDay: 4, weight: 2,
      requiresPancakeStep: 1,
      title: '那只小狗饿得又找上门了',
      desc: '旺财瘦了一圈，正盯着门缝可怜巴巴地摇尾巴。',
      choices: [
        { id: 'feed', label: '忍痛喂它 1 整罐汤（4 份）', result: { log: '旺财狼吞虎咽舔光罐头，开心地绕着门转了两圈！', requireSupply: { soup: 4 }, loseSupply: { soup: 4 }, pancakeStep: 2 } },
        { id: 'ignore', label: '我们自己都不够吃', result: { log: '旺财垂下耳朵，默默退进了灰雾中。' } },
      ],
    },
    {
      id: 'pancake_walk', icon: 'pancake', tag: '旺财', minDay: 7, weight: 2,
      requiresPancakeStep: 2,
      title: '旺财咬住裤脚想带我们去哪！',
      desc: '它回头望了好几次，像是发现了藏着好东西的地方。带什么陪它去？',
      choices: [
        { id: 'with_map', label: '带地图跟着它走', needItem: 'map', result: { log: '旺财把我们领到一处废墟地窖，白捡了 1 罐汤！', loot: { soup: 4 }, pancakeStep: 3 } },
        { id: 'with_book', label: '带百科手册跟着它走', needItem: 'book', result: { log: '对照手册确认周边安全后，我们带回 1 罐汤！', loot: { soup: 4 }, pancakeStep: 3 } },
        { id: 'with_axe', label: '带斧头护身同行', needItem: 'axe', result: { log: '旺财刨开废墟砖堆，帮我们翻出了 1 瓶水！', loot: { water: 4 }, pancakeStep: 3 } },
        { id: 'with_rifle', label: '端着步枪小心跟上', needItem: 'rifle', result: { log: '旺财吓得夹起尾巴狂奔而去，再也没回头……', pancakeFail: true } },
        { id: 'skip', label: '今天还是算了', result: { log: '旺财有些失望地趴在了门口。' } },
      ],
    },
    {
      id: 'pancake_injured', icon: 'pancake', tag: '旺财', minDay: 10, weight: 2,
      requiresPancakeStep: 3,
      title: '旺财浑身是伤地爬回门口！',
      desc: '它似乎在替我们拦下了什么危险，虚弱得连站都站不稳……',
      choices: [
        { id: 'heal', label: '立刻用急救包救它', needItem: 'medkit', consumeItem: 'medkit', result: { log: '包扎完后旺财蹭了蹭我们的手，从今往后它就是家里的一员！', adoptPet: 'pancake', pancakeStep: 4 } },
        { id: 'ignore', label: '实在舍不得急救包', result: { log: '我们关上门，心里沉甸甸的……' } },
      ],
    },
    {
      id: 'pancake_fetch', icon: 'pancake', tag: '旺财', minDay: 12, weight: 1,
      requiresPet: 'pancake',
      title: '旺财叼着牵引绳想出门遛弯',
      desc: '派狗狗出去转一圈，不消耗家人体力，也许能叼回意外惊喜！',
      choices: [
        { id: 'go_soup', label: '放它去旧超市碰运气', result: { log: '旺财兴冲冲跑回来，嘴里叼着半罐汤！', loot: { soup: 2 } } },
        { id: 'go_water', label: '放它去街角找水', result: { log: '旺财拖回了一小瓶干净的矿泉水！', loot: { water: 2 } } },
        { id: 'stay', label: '外面危险，在家歇着', result: { log: '旺财趴回毯子打起了呼噜。' } },
      ],
    },

    // --- 招财（Sharikov）收养与经典「项圈/尾随/剪断」三分支 ---
    {
      id: 'adopt_sharikov', icon: 'sharikov', tag: '招财', minDay: 2, weight: 2,
      title: '废墟里响起傲娇的“喵～”',
      desc: '一只圆滚滚的橘猫蹲在通风口，盯着我们的罐头汤。',
      choices: [
        { id: 'feed_cat', label: '分 1 份汤收养它', result: { log: '橘猫跳进地下室霸占了毯子，我们喊它「招财」！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, adoptPet: 'sharikov', catsDelta: 1 } },
        { id: 'lure_cards', label: '拿扑克牌逗它进来', needItem: 'cards', result: { log: '招财一爪拍住梅花A，顺理成章住下了！', adoptPet: 'sharikov', catsDelta: 1 } },
        { id: 'shoo', label: '挥手赶走', result: { log: '猫冷漠地看了我们一眼，转身走了。' } },
      ],
    },
    {
      id: 'sharikov_collar', icon: 'sharikov', tag: '招财', minDay: 4, weight: 3,
      requiresPet: 'sharikov', requiresCatBranch: 'none',
      title: '招财的项圈居然在闪微光！',
      desc: '它脖子下面藏着一只微型信号器，半夜还总往外溜。我们要怎么处理？（三条路线互斥）',
      choices: [
        { id: 'trace_wire', label: '顺着信号与可疑电线追查', result: { log: '我们沿着电线记下了加密频率，很快引来了黑衣人的注意！', setCatBranch: 'agent' } },
        { id: 'follow_quiet', label: '拆掉追踪器，悄悄尾随它外出', result: { log: '招财带我们钻进后巷实验室，撞见了白大褂怪老头！', setCatBranch: 'scientist' } },
        { id: 'cut_collar', label: '剪掉项圈，留它安心陪我们', result: { log: '没有信号打扰，招财心满意足地蜷在炉边当起了小霸王。', setCatBranch: 'cats' } },
      ],
    },

    // --- 招财分支一：秘密特工线（需选 trace_wire） ---
    {
      id: 'agent_knock', icon: 'shades', tag: '特工', minDay: 6, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'agent', maxProgress: { agent: 0 },
      title: '黑衣墨镜人追踪信号找上门',
      desc: '“这只猫身上带着关键实验数据。配合我们，你们就能住进总统避难所。”',
      choices: [
        { id: 'give_water', label: '递出半瓶水建立联络', result: { log: '特工点点头，留下一枚加密徽章！', requireSupply: { water: 2 }, loseSupply: { water: 2 }, agentDelta: 1 } },
        { id: 'check_book', label: '用百科手册查验暗号', needItem: 'book', result: { log: '暗号是真的！我们正式加入特工协作名单！', agentDelta: 1 } },
        { id: 'refuse', label: '拒绝陌生来客', result: { log: '黑衣人压低帽檐转身消失在灰雾中。', catRefuse: true } },
      ],
    },
    {
      id: 'agent_mission', icon: 'shades', tag: '特工', minDay: 11, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'agent', requiresProgress: { agent: 1 }, maxProgress: { agent: 1 },
      title: '特工发来秘密指令',
      desc: '“我们需要一点弹药或挂锁封锁追踪器，完成后立刻安排撤离。”',
      choices: [
        { id: 'give_ammo', label: '交出弹药配合行动', needItem: 'ammo', consumeItem: 'ammo', result: { log: '特工收走弹药，在密码本上划下确认记号。', agentDelta: 1 } },
        { id: 'give_lock', label: '交出挂锁协助封门', needItem: 'lock', consumeItem: 'lock', result: { log: '特工满意离开，表示下一次就是撤离时刻！', agentDelta: 1 } },
        { id: 'skip', label: '暂不配合', result: { log: '特工冷冷记下一笔后离开了。' } },
      ],
    },
    {
      id: 'agent_extract', icon: 'shades', tag: '特工', minDay: 16, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'agent', requiresProgress: { agent: 2 }, maxProgress: { agent: 2 },
      title: '夜色下的黑色轿车停在门外',
      desc: '“一切就绪，带上招财，现在就走。”',
      choices: [
        { id: 'go', label: '跟随特工撤离', result: { log: '车门合上，我们在未知的保护中驶向夜色深处……', agentDelta: 1 } },
        { id: 'stay', label: '还是留在这里吧', result: { log: '黑色轿车缓缓驶离了废墟。' } },
      ],
    },

    // --- 招财分支二：疯狂科学家火箭线（需选 follow_quiet） ---
    {
      id: 'scientist_contact', icon: 'radiation', tag: '科学家', minDay: 6, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'scientist', maxProgress: { scientist: 0 },
      title: '白大褂怪老头趴在门缝喊',
      desc: '“招财以前是我实验室的猫！给我 4 份水或百科手册，我带你们坐火箭逃离地球！”',
      choices: [
        { id: 'help_book', label: '借百科手册给他查公式', needItem: 'book', result: { log: '老头激动得手舞足蹈，当场画出了火箭草图！', scientistDelta: 1 } },
        { id: 'help_water', label: '给他 4 份水（1 整瓶）', result: { log: '科学家一口喝光，发誓给我们留舱位！', requireSupply: { water: 4 }, loseSupply: { water: 4 }, scientistDelta: 1 } },
        { id: 'ignore', label: '疯子，别理他', result: { log: '科学家嘟囔着奇怪的方程式走了。', catRefuse: true } },
      ],
    },
    {
      id: 'scientist_build', icon: 'radiation', tag: '科学家', minDay: 11, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'scientist', requiresProgress: { scientist: 1 }, maxProgress: { scientist: 1 },
      title: '火箭外壳缺了最后一组组件',
      desc: '“快给我收音机当导航、手电筒当点火器，或者派一名家人来做最后一次活体测试！”',
      choices: [
        { id: 'give_radio', label: '献出收音机', needItem: 'radio', consumeItem: 'radio', result: { log: '火箭控制台成功通电！倒计时准备开始！', scientistDelta: 1 } },
        { id: 'give_flash', label: '献出手电筒', needItem: 'flashlight', consumeItem: 'flashlight', result: { log: '点火器改造完毕！老头竖起大拇指！', scientistDelta: 1 } },
        { id: 'volunteer', label: '派家人当实验志愿者（高风险）', result: { log: '志愿者灰头土脸地回来了，嘴里不停念叨着奇怪公式……但测试总算成功！', scientistDelta: 1, injureRandomChance: 0.65, crazyChance: 0.65 } },
        { id: 'wait', label: '舍不得拆装备也不敢冒险', result: { log: '发射计划被迫推迟。' } },
      ],
    },
    {
      id: 'scientist_launch', icon: 'radiation', tag: '科学家', minDay: 16, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'scientist', requiresProgress: { scientist: 2 }, maxProgress: { scientist: 2 },
      title: '后院传来震耳欲聋的预热声！',
      desc: '自制火箭竟然真的立起来了！科学家大喊：“最后 10 秒，上不上船？”',
      choices: [
        { id: 'board', label: '抱起招财登船！', result: { log: '舱门封闭、引擎轰鸣——你们化作一道火光冲向星辰！', scientistDelta: 1 } },
        { id: 'stay', label: '看着不太靠谱，留下来', result: { log: '火箭独自咆哮着飞走了……' } },
      ],
    },

    // --- 招财分支三：猫咪帝国线（克隆冰箱 → 每日新增猫口并消耗汤，断粮触发被猫咪统治坏结局） ---
    {
      id: 'cat_empire_feast', icon: 'sharikov', tag: '猫咪帝国', minDay: 7, weight: 2,
      requiresPet: 'sharikov', requiresCatBranch: 'cats', requiresProgress: { cats: 1 }, maxProgress: { cats: 1 }, requiresMinSoup: 12,
      title: '招财发现了克隆金属冰箱！',
      desc: '地下室里突然冒出第 2 只一模一样的胖猫！从此每天都会多来 1 只猫（每只每天吃 1 份汤），喂满 8 只即登基称王，断汤则会被猫咪统治！',
      choices: [
        { id: 'feed_more', label: '喂 4 份汤启动猫咪克隆潮！', result: { log: '猫群发出震耳欲聋的呼噜声，克隆冰箱正式启动！', requireSupply: { soup: 4 }, loseSupply: { soup: 4 }, catsDelta: 1, startCatClone: true, cureCrazyAll: true } },
        { id: 'pet_only', label: '只摸摸头，先不启动', result: { log: '猫咪们不满地甩甩尾巴散去了。' } },
      ],
    },
    // --- 手提箱开箱事件（对齐原版：带进避难所后通过后续事件打开） ---
    {
      id: 'open_suitcase', icon: 'wrench', tag: '物资', minDay: 2, weight: 4,
      requiresItem: 'suitcase',
      title: '角落的手提箱松开了锁扣',
      desc: '之前带回来的神秘手提箱沉甸甸的，要不要现在撬开看看里面装着什么？',
      choices: [
        { id: 'open_now', label: '立刻打开手提箱', result: { log: '咔哒一声弹开了锁扣！', openSuitcase: true } },
        { id: 'keep_sealed', label: '先放着，改天再开', result: { log: '你把箱子推回墙角，保留这份小小的期待。' } },
      ],
    },

    // --- 跨局房车逃生（Reatomized 专属） ---
    {
      id: 'vehicle_part', icon: 'wrench', tag: '房车', minDay: 5, weight: 1,
      requiresVehicleIncomplete: true,
      title: '废墟车库里发现一辆废弃房车',
      desc: '这辆房车跨局保存进度！集齐 4 个零件并加满 20 份汤即可开车逃生。',
      choices: [
        { id: 'search_axe', label: '用斧头撬开后备箱找零件', needItem: 'axe', result: { log: '我们成功拆下一件稀有的房车改装件！', vehiclePart: true, breakChance: { item: 'axe', chance: 0.25 } } },
        { id: 'search_map', label: '对照地图搜索车库角落', needItem: 'map', result: { log: '按图索骥找到了一件保存完好的房车零件！', vehiclePart: true } },
        { id: 'skip', label: '没时间折腾这个', result: { log: '我们记下车库位置，转身回了地下室。' } },
      ],
    },
    {
      id: 'vehicle_escape', icon: 'wrench', tag: '房车', minDay: 6, weight: 3,
      requiresVehicleReady: true,
      title: '改装房车已经准备就绪！',
      desc: '4 件零件全部就位！只需灌入 5 罐汤（20 份）当燃料，就能轰鸣冲出废土！',
      choices: [
        { id: 'launch', label: '加满 20 份汤开车逃生！', result: { log: '引擎爆响，房车冲破沙尘暴驶向远方！', requireSupply: { soup: 20 }, loseSupply: { soup: 20 }, vehicleEscape: true } },
        { id: 'wait', label: '等攒够燃料再出发', result: { log: '房车静静停在车库，等待启程。' } },
      ],
    },

    // --- 纯彩蛋随机事件（原版非通关结局） ---
    {
      id: 'icecream_truck', icon: 'cone', tag: '彩蛋', minDay: 6, weight: 1,
      title: '废墟街角竟响起冰淇淋车音乐！',
      desc: '叮叮咚咚的旋律在荒芜的世界里格外诡异……要去看看吗？',
      choices: [
        { id: 'go_check', label: '带 1 份水去碰碰运气', result: { log: '居然真的是辆神秘冰淇淋车！司机送了我们一点甜点，全员心情舒缓！', requireSupply: { water: 1 }, loseSupply: { water: 1 }, cureCrazyAll: true, loot: { soup: 2 } } },
        { id: 'use_harmonica', label: '吹口琴跟着节奏合奏', needItem: 'harmonica', result: { log: '司机开心极了，塞给我们半瓶水和 1 罐汤！', loot: { water: 2, soup: 4 }, cureCrazyAll: true } },
        { id: 'no', label: '肯定是陷阱，别去', result: { log: '音乐慢慢消散在风里。' } },
      ],
    },

    // --- Mary Jane 变异事件 ---
    {
      id: 'mutant_soup', icon: 'radiation', tag: '异变', minDay: 3, weight: 2,
      title: '角落多了一罐发绿光的汤',
      desc: '不知道哪来的怪异汤罐头，闻着竟然还挺香，要不要试试？',
      choices: [
        { id: 'drink', label: '壮着胆子喝一口', result: { log: '浑身噼里啪啦泛起绿光——奇迹发生了还是中招了？', mutateMaryJane: true, loot: { soup: 2 } } },
        { id: 'throw', label: '赶紧丢出通风口', result: { log: '保命要紧，大家决定不碰可疑的东西。' } },
      ],
    },

    // --- 寻回失踪家人 ---
    {
      id: 'missing_family_clue', icon: 'compass', tag: '营救', minDay: 3, weight: 3, requiresMissing: true,
      title: '门缝里塞进一张熟悉笔迹的纸条！',
      desc: '外出失踪的家人还活着，正躲在附近的废弃地铁站等我们！',
      choices: [
        { id: 'rescue_map', label: '按地图派人接应', needItem: 'map', result: { log: '顺着路线成功接回了失踪的家人，全员拥抱痛哭！', recoverMissing: true } },
        { id: 'rescue_flash', label: '打手电筒接应', needItem: 'flashlight', result: { log: '熟悉的身影循着光跑了回来！', recoverMissing: true } },
        { id: 'rescue_wait', label: '先等等再说', result: { log: '我们犹豫了，但愿下次还有机会。' } },
      ],
    },

    // --- 强盗 / 灾害 / 心理 / 交易 / 延迟后果 ---
    {
      id: 'raider_knock', icon: 'warning', tag: '强盗', minDay: 4, weight: 3,
      title: '门外传来暴力踹门声！',
      desc: '一伙暴徒疯狂砸门：“把吃的、水和好东西都交出来！”（连续失守可能被占领！）',
      choices: [
        { id: 'use_rifle', label: '步枪鸣枪威慑（耗1弹药）', needItem: 'rifle', consumeItem: 'ammo', result: { log: '清脆的枪声吓得暴徒四散奔逃！', breakChance: { item: 'rifle', chance: 0.15 } } },
        { id: 'use_axe', label: '举斧头死守门口', needItem: 'axe', result: { log: '暴徒见我们拼命不敢硬闯，骂骂咧咧走了。', injureRandomChance: 0.3, breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'use_lock', label: '靠挂锁挡门（耗锁）', needItem: 'lock', consumeItem: 'lock', result: { log: '挂锁砸变形了，好在彻底保住了避难所！' } },
        { id: 'use_harmonica', label: '吹口琴分散注意', needItem: 'harmonica', result: { log: '悠扬琴声居然让暴徒愣住退走了！' } },
        { id: 'pay', label: '无力抵抗，任其洗劫', result: { log: '暴徒强行掠走了我们的物资……', raiderSteal: true, crazyChance: 0.3 } },
      ],
    },
    {
      id: 'cockroach_swarm', icon: 'roach', tag: '灾害', minDay: 2, weight: 2,
      title: '蟑螂军团从通风口涌出！',
      desc: '黑压压一片啃向食物堆，再不管管大家都会崩溃。',
      choices: [
        { id: 'spray', label: '用杀虫剂全屋喷射', needItem: 'bug_spray', result: { log: '虫群瞬间退散，食物保住了！' } },
        { id: 'book', label: '拿百科手册一顿拍', needItem: 'book', result: { log: '拍跑了大半蟑螂（手册依然完好无损）。' } },
        { id: 'ignore', label: '捂耳朵不管了', result: { log: '蟑螂啃坏了罐头汤，还有人被虫子吓病了——甚至可能沾上辐射虫毒。', loseSupply: { soup: 2 }, sickRandomChance: 0.35, crazyChance: 0.25, mutateMaryJane: true } },
      ],
    },
    {
      id: 'spider_web', icon: 'spider', tag: '灾害', minDay: 3, weight: 2,
      title: '巨大变异蜘蛛在墙角结网！',
      desc: '它看起来比一只成年橘猫还大，正在逼近货架……',
      choices: [
        { id: 'spray', label: '喷杀虫剂驱赶', needItem: 'bug_spray', result: { log: '蜘蛛抽搐两下钻回通风管了。' } },
        { id: 'axe', label: '抄斧头果断解决', needItem: 'axe', result: { log: '一斧下去干净利落！', breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'leave', label: '装没看见绕着走', result: { log: '大家整晚睡不着，有人崩溃并被变异蜘蛛咬了一口！', injureRandomChance: 0.35, crazyChance: 0.3, mutateMaryJane: true } },
      ],
    },
    {
      id: 'neighbor_borrow', icon: 'handshake', tag: '邻居', minDay: 3, weight: 2,
      title: '隔壁老邻居敲门借东西',
      desc: '“行行好，借半瓶水应急，过两天肯定还你们双倍！”',
      choices: [
        { id: 'lend', label: '借出 2 份水', result: { log: '我们借给了邻居半瓶水，期待他信守承诺。', requireSupply: { water: 2 }, loseSupply: { water: 2 }, delay: { days: 2, log: '[[handshake]] 老邻居果然信守承诺，悄悄在门口塞回 4 份汤和 2 份水！', tone: 'good', loot: { soup: 4, water: 2 } } } },
        { id: 'rob', label: '趁他虚弱反抢补给（走黑暗面）', result: { log: '我们狠心夺走了老邻居的包，彻底断绝了与善良幸存者（双胞胎线）的缘分……', loot: { soup: 2, water: 1 }, crazyChance: 0.3, twinsFail: true } },
        { id: 'refuse', label: '抱歉我们也不够', result: { log: '邻居失落地离开了。' } },
      ],
    },
    {
      id: 'stranger_beggar', icon: 'handshake', tag: '门外', minDay: 4, weight: 2,
      title: '门外蹲着个发抖的流浪汉',
      desc: '他声称知道附近藏着罐头，讨一口水喝就行。',
      choices: [
        { id: 'give_water', label: '递出 1 份水', result: { log: '流浪汉千恩万谢地离开，说几天后报答我们。', requireSupply: { water: 1 }, loseSupply: { water: 1 }, delay: { days: 2, log: '[[handshake]] 门缝里塞进了几份罐头汤——那位流浪汉没有食言！', tone: 'good', loot: { soup: 3 } } } },
        { id: 'rob', label: '反过来搜刮流浪汉（走黑暗面）', result: { log: '我们抢走了流浪汉藏着的罐头，善良的幸存者们不会再信任我们了……', loot: { soup: 2 }, crazyChance: 0.25, twinsFail: true } },
        { id: 'refuse', label: '闭门不开', result: { log: '外面渐渐没了声响，大家心里有些愧疚。', crazyChance: 0.15 } },
      ],
    },
    {
      id: 'water_leak', icon: 'wrench', tag: '避难所', minDay: 1, weight: 2,
      title: '天花板管道渗水了！',
      desc: '水滴嗒嗒往下落，看着像能接水，但也可能是脏水。',
      choices: [
        { id: 'fix_book', label: '照百科手册修管子', needItem: 'book', result: { log: '缠紧接口后接了半瓶干净水！', loot: { water: 2 } } },
        { id: 'collect', label: '拿盆接住喝', result: { log: '接了 1 瓶水，但味道有点铁锈，有人生病了。', loot: { water: 4 }, sickRandomChance: 0.45 } },
        { id: 'seal', label: '直接堵死漏点', result: { log: '屋里干爽了些，无事发生。' } },
      ],
    },
    {
      id: 'trader_visit', icon: 'handshake', tag: '交易', minDay: 3, weight: 2,
      title: '神秘流浪商人敲门',
      desc: '“汤换水、水换汤，或者用扑克/口琴换急救包？”',
      choices: [
        { id: 'soup_for_water', label: '1 罐汤换 1 瓶水', result: { log: '公平交易！换回 4 份水。', requireSupply: { soup: 4 }, loseSupply: { soup: 4 }, loot: { water: 4 } } },
        { id: 'water_for_soup', label: '1 瓶水换 1 罐汤', result: { log: '公平交易！换回 4 份汤。', requireSupply: { water: 4 }, loseSupply: { water: 4 }, loot: { soup: 4 } } },
        { id: 'cards_for_med', label: '扑克牌换急救包', needItem: 'cards', consumeItem: 'cards', result: { log: '商人爽快递来急救包！', lootItems: ['medkit'] } },
        { id: 'harmonica_for_med', label: '口琴换急救包', needItem: 'harmonica', consumeItem: 'harmonica', result: { log: '商人爱不释手，递来急救包！', lootItems: ['medkit'] } },
        { id: 'medkit_for_supplies', label: '急救包换 4 份汤+4 份水', needItem: 'medkit', consumeItem: 'medkit', result: { log: '商人如获至宝，立刻留下 4 份汤和 4 份水！', loot: { soup: 4, water: 4 } } },
        { id: 'refuse', label: '谢绝交易', result: { log: '商人消失在废墟里。' } },
      ],
    },
    {
      id: 'bored_night', icon: 'brain', tag: '心理', minDay: 2, weight: 2,
      title: '压抑的漫长黑夜',
      desc: '连续待在窄小地下室里，大家眼神开始发直、互相埋怨……',
      choices: [
        { id: 'play_cards', label: '来一局扑克牌！', needItem: 'cards', result: { log: '大家笑出声来，所有人的崩溃与无聊情绪都缓解了！', cureCrazyAll: true, breakChance: { item: 'cards', chance: 0.1 } } },
        { id: 'play_checkers', label: '下两盘跳棋', needItem: 'checkers', result: { log: '棋盘叮当响了半宿，紧张气氛一扫而空。', cureCrazyAll: true, breakChance: { item: 'checkers', chance: 0.1 } } },
        { id: 'play_harmonica', label: '吹一段口琴', needItem: 'harmonica', result: { log: '淡淡琴声抚平了焦虑。', cureCrazyAll: true, breakChance: { item: 'harmonica', chance: 0.1 } } },
        { id: 'read_book', label: '念百科手册', needItem: 'book', result: { log: '听着人声大家睡得安稳多了。', cureCrazyOne: true } },
        { id: 'endure', label: '各自发呆', result: { log: '沉默让人喘不过气，有人精神濒临崩溃。', crazyChance: 0.5 } },
      ],
    },
    {
      id: 'broken_gear', icon: 'wrench', tag: '修理', minDay: 1, weight: 2,
      title: '闲暇时光：整理物资',
      desc: '趁今天风平浪静，要不要对照百科手册修点东西？',
      choices: [
        { id: 'repair_all', label: '用手册修理所有损坏装备', needItem: 'book', result: { log: '一番敲打粘贴，所有破损装备全修好了！', repairAll: true } },
        { id: 'check_supply', label: '翻找角落缝隙', result: { log: '在旧箱底翻出 1 份罐头汤！', loot: { soup: 1 } } },
      ],
    },
    {
      id: 'strange_dust', icon: 'radiation', tag: '辐射', minDay: 3, weight: 2,
      title: '通风滤网吹进黄色粉尘',
      desc: '空气骤然刺鼻，不处理的话可能会生病——或者发生奇怪变化……',
      choices: [
        { id: 'use_mask_filter', label: '借面具滤芯堵住', needItem: 'gas_mask', result: { log: '粉尘被稳稳挡住，全员安然无恙。', breakChance: { item: 'gas_mask', chance: 0.2 } } },
        { id: 'tough_out', label: '憋气硬扛', result: { log: '呛得直咳嗽，果然出状况了！', sickRandomChance: 0.5, mutateMaryJane: true } },
      ],
    },

    // --- 新增经典原版日常与负面压力事件 ---
    {
      id: 'radio_news', icon: 'antenna', tag: '广播', minDay: 3, weight: 2, requiresItem: 'radio',
      title: '收音机传来令人窒息的消息',
      desc: '沙哑的播音员称邻近避难所已经沦陷，地下室气压骤降……',
      choices: [
        { id: 'turn_off', label: '赶紧关掉收音机', result: { log: '及时止损，但大家心里还是发毛。', crazyChance: 0.25 } },
        { id: 'listen_all', label: '强撑着听完情报', result: { log: '虽听说有人崩溃，但记下了附近物资点的方位，顺带稳住了一点希望。', crazyChance: 0.4, loot: { water: 1 } } },
      ],
    },
    {
      id: 'canned_food_rot', icon: 'warning', tag: '变质', minDay: 4, weight: 2,
      title: '货架底层几罐汤鼓包了！',
      desc: '潮湿加上停电让罐头开始变质，必须立刻处置。',
      choices: [
        { id: 'toss', label: '忍痛扔掉 2 份汤', result: { log: '虽然心疼，但保住了大家的肠胃。', loseSupply: { soup: 2 } } },
        { id: 'risk_eat', label: '勉强刮掉霉斑凑合着放', result: { log: '省下了食物，却有人当晚直拉肚子。', sickRandomChance: 0.55 } },
      ],
    },
    {
      id: 'flu_outbreak', icon: 'sick', tag: '疾病', minDay: 5, weight: 2,
      title: '地下室响起此起彼伏的咳嗽声',
      desc: '空气不流通加上昼夜温差，流感眼看就要蔓延开了。',
      choices: [
        { id: 'use_mask', label: '拿防毒面具隔离过滤', needItem: 'gas_mask', result: { log: '总算压住了病毒扩散。', breakChance: { item: 'gas_mask', chance: 0.15 } } },
        { id: 'use_med', label: '消耗急救包提前预防', needItem: 'medkit', consumeItem: 'medkit', result: { log: '及时处置，全员安然无恙！' } },
        { id: 'endure', label: '硬扛过去', result: { log: '流感席卷了狭窄的地下室，有人病倒了。', sickRandomChance: 0.6 } },
      ],
    },
    {
      id: 'bad_water_pipe', icon: 'wrench', tag: '故障', minDay: 4, weight: 2,
      title: '污水管道倒灌渗进角落！',
      desc: '刺鼻气味直冲鼻腔，不赶紧处理会污染水库存！',
      choices: [
        { id: 'fix_book', label: '按手册紧急封堵', needItem: 'book', result: { log: '手忙脚乱缠紧胶带，总算守住了水源！' } },
        { id: 'ignore', label: '先挪开箱子不管', result: { log: '脏水泡坏了 2 份水，大家气味熏得头晕。', loseSupply: { water: 2 }, sickRandomChance: 0.35 } },
      ],
    },
    {
      id: 'door_banging_night', icon: 'warning', tag: '惊魂', minDay: 3, weight: 2,
      title: '凌晨三点，门板猛烈震动',
      desc: '分不清是野兽、游魂还是喝醉的掠夺者，漆黑中连呼吸都停滞了。',
      choices: [
        { id: 'shine_flash', label: '打手电从窥孔照出去', needItem: 'flashlight', result: { log: '强光惊跑了门外的东西，大家松了一口气。', breakChance: { item: 'flashlight', chance: 0.15 } } },
        { id: 'hold_axe', label: '紧握斧头守到天亮', needItem: 'axe', result: { log: '一整夜无人敢睡，好在门外慢慢没了动静。', crazyChance: 0.2 } },
        { id: 'hide', label: '捂紧被子祈祷天亮', result: { log: '恐怖的撞击持续了半宿，有人濒临崩溃。', crazyChance: 0.55 } },
      ],
    },
    {
      id: 'fire_alarm', icon: 'warning', tag: '事故', minDay: 5, weight: 1,
      title: '角落电线短路冒出黑烟！',
      desc: '再不扑灭，浓烟和火星就会点燃整间避难所！',
      choices: [
        { id: 'use_water', label: '泼 2 份水灭火', result: { log: '滋啦一声白烟腾起，火势扑灭了！', requireSupply: { water: 2 }, loseSupply: { water: 2 } } },
        { id: 'smother', label: '用旧衣服硬拍熄灭', result: { log: '呛得眼泪直流，还有人烫伤了手！', injureRandomChance: 0.45, sickRandomChance: 0.2 } },
      ],
    },
    {
      id: 'rat_infestation', icon: 'roach', tag: '害虫', minDay: 3, weight: 2,
      title: '成群废墟老鼠钻进储物架！',
      desc: '尖锐的啃咬声不断传来，再不管管存粮就要遭殃。',
      choices: [
        { id: 'spray', label: '狂喷杀虫剂驱鼠', needItem: 'bug_spray', result: { log: '刺鼻气味吓跑了老鼠，粮食保住了！' } },
        { id: 'axe', label: '抄斧头围剿', needItem: 'axe', result: { log: '总算赶走了大部分老鼠。', injureRandomChance: 0.2 } },
        { id: 'ignore', label: '管不了那么多', result: { log: '老鼠偷啃了不少罐头汤……', loseSupply: { soup: 2 }, sickRandomChance: 0.2 } },
      ],
    },
    {
      id: 'heatwave', icon: 'warning', tag: '高温', minDay: 6, weight: 1,
      title: '地下室闷热得像蒸笼',
      desc: '通风口吹不进一丝凉风，所有人浑身湿透、烦躁不安。',
      choices: [
        { id: 'drink_more', label: '泼 1 份水降温', result: { log: '清凉感让大家缓过劲来，总算熬过这一晚。', requireSupply: { water: 1 }, loseSupply: { water: 1 } } },
        { id: 'play_checkers', label: '下跳棋转移注意力', needItem: 'checkers', result: { log: '心静自然凉，没人闹情绪。' } },
        { id: 'endure', label: '光着膀子硬熬', result: { log: '燥热让人脾气暴躁，有人精神崩溃了。', crazyChance: 0.35 } },
      ],
    },
    {
      id: 'mold_growth', icon: 'radiation', tag: '霉菌', minDay: 6, weight: 1,
      title: '墙角长出一大片诡异黑霉',
      desc: '每吸一口气都像吞进灰尘，整个地下室弥漫着腐味。',
      choices: [
        { id: 'spray', label: '喷杀虫剂强力消杀', needItem: 'bug_spray', result: { log: '霉菌迅速枯萎脱落，空气清新多了！' } },
        { id: 'book', label: '按手册调配除霉水', needItem: 'book', result: { log: '费了番功夫总算擦干净了。' } },
        { id: 'ignore', label: '装作没看见', result: { log: '霉孢子让家人不断咳嗽。', sickRandomChance: 0.45, crazyChance: 0.2 } },
      ],
    },
    // 外星人 / UFO 奇遇事件（3 个）
    {
      id: 'alien_lights', icon: 'radiation', tag: '异象', minDay: 8, weight: 1,
      title: '通风口外闪过诡异绿光！',
      desc: '低沉的嗡鸣震得铁皮发颤，一道不属于人间的光束正缓缓扫过门口。',
      choices: [
        { id: 'flash', label: '用手电筒回打摩尔斯信号', needItem: 'flashlight', result: { log: '绿光闪烁三下后悄然离去，门缝下竟多出两份汤和水。', loot: { soup: 2, water: 2 }, breakChance: { item: 'flashlight', chance: 0.25 } } },
        { id: 'radio', label: '开收音机尝试接收频段', needItem: 'radio', result: { log: '扬声器里传出一串难以理解的回响，虽然吓得够呛，门外还是留下了一点水。', loot: { water: 2 }, crazyChance: 0.25 } },
        { id: 'ignore', label: '关灯屏住呼吸装死', result: { log: '嗡鸣持续了整夜，刺眼绿光透过门缝渗了进来……', crazyChance: 0.4, mutateMaryJane: true } },
      ],
    },
    {
      id: 'alien_abduct_soup', icon: 'warning', tag: '外星', minDay: 10, weight: 1,
      title: '天外低语：“交出两份罐头汤”',
      desc: '墙角突然传来金属共振般的意念声，点名要你们的罐头汤，还承诺会给“等价回礼”。',
      choices: [
        { id: 'offer', label: '摆出 2 份罐头汤做交易', result: { log: '一阵蓝光闪过，汤罐消失，原处多出 1 瓶水和一只完好的手电筒！', requireSupply: { soup: 2 }, loseSupply: { soup: 2 }, loot: { water: 4 }, lootItems: ['flashlight'] } },
        { id: 'defy_rifle', label: '举起步枪对准通风口', needItem: 'rifle', result: { log: '尖锐嗡鸣震得枪栓发烫，但对方似乎退却了。', breakChance: { item: 'rifle', chance: 0.2 }, crazyChance: 0.15 } },
        { id: 'refuse', label: '冷笑拒绝并捂住耳朵', result: { log: '脑海里的嗡鸣久久不散，家人被折磨得心神不宁。', crazyChance: 0.45 } },
      ],
    },
    {
      id: 'alien_transmission', icon: 'antenna', tag: '信号', minDay: 12, weight: 1, requiresItem: 'radio',
      title: '收音机截获大气层外脉冲',
      desc: '频率自动跳到了不存在的波段，规律的滴答声听起来像某种远古坐标。',
      choices: [
        { id: 'decode_book', label: '翻百科手册破译脉冲', needItem: 'book', result: { log: '照着频段找到门口藏着的金属小盒，里面装着水和罐头，还带点怪异辐射尘。', loot: { soup: 2, water: 2 }, mutateMaryJane: true } },
        { id: 'listen', label: '凑近喇叭死记硬背', result: { log: '大家被诡异旋律绕得头晕眼花，空气里也泛起淡绿色微尘。', crazyChance: 0.45, mutateMaryJane: true } },
        { id: 'turn_off', label: '立刻关掉收音机', result: { log: '电流啪地断开，地下室重新陷入死寂。' } },
      ],
    },
    // 广播剧 / 收音机节目事件（4 个）
    {
      id: 'radio_drama', icon: 'antenna', tag: '广播', minDay: 3, weight: 2, requiresItem: 'radio',
      title: '深夜响起老牌废土广播剧',
      desc: '沙沙电流声里，居然传来久违的配音演员插科打诨，紧张的气氛一下子松了下来。',
      choices: [
        { id: 'listen', label: '围成一圈认真听完', result: { log: '大家跟着剧情又哭又笑，压抑多日的心情彻底舒缓！', cureCrazyAll: true } },
        { id: 'book_notes', label: '边听边查手册补背景', needItem: 'book', result: { log: '全家心情大好，还顺着节目彩蛋找到了应急滤水技巧。', cureCrazyAll: true, loot: { water: 1 } } },
      ],
    },
    {
      id: 'radio_quiz', icon: 'antenna', tag: '广播', minDay: 5, weight: 1, requiresItem: 'radio',
      title: '神秘电台举办有奖知识问答',
      desc: '主播笑称答对暗号就能去街角垃圾桶领“文明遗物”。',
      choices: [
        { id: 'answer_book', label: '翻百科手册核对暗号', needItem: 'book', result: { log: '答案全中！按提示果然在门口捡到一份小补给，大家兴奋不已。', cureCrazyOne: true, loot: { soup: 2, water: 2 } } },
        { id: 'guess', label: '靠直觉瞎猜凑个热闹', result: { log: '虽然没拿奖，但久违的互动让大家开心了不少。', cureCrazyOne: true } },
      ],
    },
    {
      id: 'radio_weather', icon: 'antenna', tag: '广播', minDay: 4, weight: 2, requiresItem: 'radio',
      title: '应急气象台播报辐射云层走向',
      desc: '平稳的播音腔宣布今晚无酸雨，适合清理通风口的冷凝水。',
      choices: [
        { id: 'log_book', label: '照手册接冷凝水并记录', needItem: 'book', result: { log: '成功攒下 2 份清澈的水，大家心里也踏实多了。', cureCrazyOne: true, loot: { water: 2 } } },
        { id: 'listen', label: '光听天气定定心', result: { log: '得知外面风平浪静，紧张的神经放松了一点。', cureCrazyOne: true } },
      ],
    },
    {
      id: 'radio_cooking', icon: 'antenna', tag: '广播', minDay: 6, weight: 1, requiresItem: 'radio',
      title: '电台播起“废土罐头花式吃法”',
      desc: '主播一本正经地教大家把普通罐头汤摇晃加热出米其林质感。',
      choices: [
        { id: 'try_recipe', label: '拿 1 份罐头汤照着试试', result: { log: '没想到味道竟然还挺惊艳，多煮出一锅好喝的热汤，全员振奋！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, cureCrazyAll: true, loot: { soup: 2 } } },
        { id: 'just_listen', label: '光听解馋当精神食粮', result: { log: '咽了咽口水，心情倒是轻快了不少。', cureCrazyOne: true } },
      ],
    },
    // 具体军方随机指派任务（与 signal_flare / army_drop_signal 共同构成 rescue 1→3 任务池，各完成一次即可推进）
    {
      id: 'military_item_drop', icon: 'compass', tag: '军方任务', minDay: 8, weight: 2,
      militaryTask: true, requiresItem: 'radio', requiresProgress: { rescue: 1 }, maxProgress: { rescue: 2 },
      title: '军方要求核验一项补给物资',
      desc: '指挥部来信：若能支援门锁或弹药，或提供地图核对，将立即发放战时口粮并推进救援进度。',
      choices: [
        { id: 'send_lock', label: '交付 1 把挂锁换补给与进度', consumeItem: 'lock', result: { log: '军方收走挂锁加固了哨卡，回礼留下 4 份汤与 4 份水，并登记了救援坐标！', loot: { soup: 4, water: 4 }, rescueDelta: 1 } },
        { id: 'send_ammo', label: '支援 1 份弹药换补给与进度', consumeItem: 'ammo', result: { log: '哨兵对弹药感激不尽，塞来 4 份汤与 4 份水，并推进了救援核验！', loot: { soup: 4, water: 4 }, rescueDelta: 1 } },
        { id: 'show_map', label: '出示地图协助核对路线', needItem: 'map', result: { log: '军方记下你的情报，留下一只急救包并确认了救援路线！', lootItems: ['medkit'], rescueDelta: 1 } },
        { id: 'skip', label: '暂时无法配合', result: { log: '你收起信件，等待下一次联络机会。' } },
      ],
    },
    {
      id: 'military_patrol_check', icon: 'handshake', tag: '军方任务', minDay: 8, weight: 2,
      militaryTask: true, requiresItem: 'radio', requiresProgress: { rescue: 1 }, maxProgress: { rescue: 2 },
      title: '军方巡逻队隔门核查身份',
      desc: '厚重军靴停在门口：“报出避难所编号，配合核验的居民可领基础配给并录入撤离名单！”',
      choices: [
        { id: 'verify_book', label: '按百科手册对答暗号', needItem: 'book', result: { log: '核验满分通过！巡逻队放下 2 份汤和 2 份水，将你们列入撤离优先名单！', loot: { soup: 2, water: 2 }, rescueDelta: 1 } },
        { id: 'verify_lock', label: '展示完好挂锁证明安全', needItem: 'lock', result: { log: '队长满意地点点头，递进来 2 份水并登记了核验！', loot: { water: 2 }, rescueDelta: 1 } },
        { id: 'verify_radio', label: '报出收音机应急频段', needItem: 'radio', result: { log: '确认你们仍保持联络，巡逻队留下 2 份汤并推进了救援进度！', loot: { soup: 2 }, rescueDelta: 1 } },
        { id: 'ignore', label: '沉默装作无人居住', result: { log: '脚步声在门外停留片刻后渐渐远去。' } },
      ],
    },
    {
      id: 'military_scout_supply', icon: 'compass', tag: '军方任务', minDay: 9, weight: 2,
      militaryTask: true, requiresItem: 'radio', requiresProgress: { rescue: 1 }, maxProgress: { rescue: 2 },
      title: '侦察机要求标记地面空投点',
      desc: '无线电传来急促指令：“请在附近做好显眼标记，既推进撤离核验，两天内还将空投补给！”',
      choices: [
        { id: 'mark_flash', label: '用手电筒打光定位坐标', needItem: 'flashlight', result: { log: '高空机翼轻轻摇晃示意收到，静候空投落地！', rescueDelta: 1, delay: { days: 2, log: '军方按你的闪光坐标精准空投了一只补给手提箱！', tone: 'good', lootItems: ['suitcase'] } } },
        { id: 'mark_axe', label: '用斧头在木板上刻路标', needItem: 'axe', result: { log: '显眼的箭头刻好了，期待巡逻兵路过。', rescueDelta: 1, delay: { days: 2, log: '你在门口刻下的路标奏效了，巡逻兵留下 3 份汤和 3 份水！', tone: 'good', loot: { soup: 3, water: 3 } } } },
        { id: 'mark_cards', label: '拿扑克牌贴成特殊暗号', needItem: 'cards', result: { log: '五颜六色的牌面格外醒目，等消息吧。', rescueDelta: 1, delay: { days: 2, log: '贴在门上的扑克暗号被发现，侦察兵塞进了 2 份汤和 2 份水！', tone: 'good', loot: { soup: 2, water: 2 } } } },
        { id: 'ignore', label: '担心暴露位置放弃标记', result: { log: '侦察机呼啸着掠过头顶，飞向了远方。' } },
      ],
    },

    // =========================================================================
    // 扩展原版经典独立随机事件池（+48 个，共 105 个独立事件）
    // =========================================================================

    // --- 一、邻居 / 废土社区连环与善恶道德事件（10 个） ---
    {
      id: 'elderly_neighbor_tea', icon: 'handshake', tag: '邻居', minDay: 3, weight: 2,
      title: '街角老太太颤巍巍敲门',
      desc: '她想借 1 份水泡药，并说如果好心帮她，几天后会把老伴的旧箱子送过来。',
      choices: [
        { id: 'help', label: '递出 1 份水帮老人', result: { log: '老太太泪眼婆娑地道谢，说很快回报我们。', requireSupply: { water: 1 }, loseSupply: { water: 1 }, cureCrazyOne: true, delay: { days: 3, log: '[[handshake]] 老太太守约在门口留下了 1 只急救包和 2 份汤！', tone: 'good', loot: { soup: 2 }, lootItems: ['medkit'] } } },
        { id: 'rob', label: '抢走她提着的布袋（走黑暗面）', result: { log: '我们抢走了老人的口粮，全家良心难安，双胞胎绝不会原谅这种行径……', loot: { soup: 3, water: 1 }, crazyChance: 0.35, twinsFail: true } },
        { id: 'refuse', label: '抱歉，我们也紧巴巴的', result: { log: '老人叹了口气慢慢转身离去。' } },
      ],
    },
    {
      id: 'teacher_books', icon: 'handshake', tag: '邻里', minDay: 4, weight: 2,
      title: '避难前的小学老师找上门',
      desc: '他正给废墟里的孩子上课，想借扑克牌或跳棋当教具，换几份存粮。',
      choices: [
        { id: 'give_cards', label: '借出扑克牌换补给', needItem: 'cards', consumeItem: 'cards', result: { log: '老师感激地留下 4 份汤和 2 份水！', loot: { soup: 4, water: 2 }, cureCrazyOne: true } },
        { id: 'give_checkers', label: '借出跳棋换补给', needItem: 'checkers', consumeItem: 'checkers', result: { log: '老师递来 3 份汤和 3 份水，说孩子们一定会开心！', loot: { soup: 3, water: 3 }, cureCrazyOne: true } },
        { id: 'rob', label: '趁机夺走他的背包（走黑暗面）', result: { log: '我们硬抢了老师的背包，善意彻底破产（双胞胎线永久锁死）……', loot: { soup: 2, water: 2 }, crazyChance: 0.35, twinsFail: true } },
        { id: 'refuse', label: '留着自己解闷吧', result: { log: '老师礼貌告别，消失在灰雾里。' } },
      ],
    },
    {
      id: 'mailman_letter', icon: 'compass', tag: '邮差', minDay: 5, weight: 1,
      title: '末日邮差竟然还在送信！',
      desc: '一名穿着破烂制服的邮差敲门，说只要给 1 份水，就告诉我们附近哪栋楼藏着物资。',
      choices: [
        { id: 'pay_water', label: '请他喝 1 份水换情报', result: { log: '邮差痛快喝完，在纸上画了处藏匿点——我们翻出不少好东西！', requireSupply: { water: 1 }, loseSupply: { water: 1 }, loot: { soup: 3 }, lootItems: ['ammo'] } },
        { id: 'check_map', label: '拿出地图请他直接标注', needItem: 'map', result: { log: '邮差顺手标了好几个旧仓库，我们在门口就捡到了半瓶水和 2 份汤！', loot: { soup: 2, water: 2 }, breakChance: { item: 'map', chance: 0.1 } } },
        { id: 'ignore', label: '末日哪来的邮差，别信', result: { log: '邮差吹着口哨蹬车走了。' } },
      ],
    },
    {
      id: 'neighborhood_watch', icon: 'handshake', tag: '社区', minDay: 6, weight: 2,
      title: '街区守望队发起互助倡议',
      desc: '几位邻居组织起夜间巡逻，希望借把斧头或挂锁，承诺若遇险优先照应我们。',
      choices: [
        { id: 'lend_axe', label: '把斧头借给巡逻队', needItem: 'axe', consumeItem: 'axe', result: { log: '守望队连声道谢，临走留下一箱罐头汤和 2 份水！', loot: { soup: 4, water: 2 } } },
        { id: 'show_rifle', label: '展示步枪表示愿意联防', needItem: 'rifle', result: { log: '大家士气大振，邻里分给我们 2 份水做联防补贴。', loot: { water: 2 }, cureCrazyOne: true } },
        { id: 'skip', label: '各扫门前雪，不参与', result: { log: '守望队成员摇摇头走开了。' } },
      ],
    },
    {
      id: 'barber_scissors', icon: 'handshake', tag: '访客', minDay: 5, weight: 1,
      title: '疯癫理发师敲门求生意',
      desc: '“只要 1 份汤，就能帮全家理出体面发型，保准精神焕发！”',
      choices: [
        { id: 'haircut', label: '花 1 份汤全家剪头发', result: { log: '虽然刘海有点狗啃，但大家照着盆水笑成一团，压力全散！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, cureCrazyAll: true } },
        { id: 'shoo', label: '挥手请他离开', result: { log: '理发师咔嚓咔嚓剪着空气走了。' } },
      ],
    },
    {
      id: 'lost_backpack_door', icon: 'door', tag: '门外', minDay: 3, weight: 2,
      title: '门口台阶躺着一只鼓囊囊的背包',
      desc: '四周悄无声息，这可能是逃难者落下的，也可能是强盗设下的诱饵。',
      choices: [
        { id: 'check_flash', label: '先打手电观察四周再捡', needItem: 'flashlight', result: { log: '确认没有埋伏！包里装满 2 份汤、2 份水和一把备用挂锁！', loot: { soup: 2, water: 2 }, lootItems: ['lock'], breakChance: { item: 'flashlight', chance: 0.1 } } },
        { id: 'grab_quick', label: '冲出去一把拽进来', result: { log: '拿到 2 份汤，但被包上的铁丝划破了手！', loot: { soup: 2 }, injureRandomChance: 0.45 } },
        { id: 'leave', label: '多半是陷阱，别碰', result: { log: '第二天早上背包已经不知去向。' } },
      ],
    },
    {
      id: 'refugee_water_plea', icon: 'handshake', tag: '逃难者', minDay: 7, weight: 2,
      title: '一对逃难父子在门外苦苦哀求',
      desc: '“求求你们给口水吧，孩子快撑不住了……我们用随身带的东西换！”',
      choices: [
        { id: 'give_water', label: '大方递出 2 份水', result: { log: '父亲泣不成声，留下了一副旧地图和几张手绘安全标记！', requireSupply: { water: 2 }, loseSupply: { water: 2 }, lootItems: ['map'], cureCrazyOne: true } },
        { id: 'rob', label: '威胁他们交出包里存货（走黑暗面）', result: { log: '他们哭着丢下罐头跑了。这笔恶行彻底断送了双胞胎线……', loot: { soup: 3 }, crazyChance: 0.4, twinsFail: true } },
        { id: 'refuse', label: '紧闭铁门不予理会', result: { log: '门外哭声渐远，屋里气氛压抑极了。', crazyChance: 0.25 } },
      ],
    },
    {
      id: 'bunker_swap_meet', icon: 'handshake', tag: '黑市', minDay: 6, weight: 2,
      title: '废墟以物易物摊开张',
      desc: '戴防毒面具的摊主摆出稀罕货：“杀虫剂、弹药、手电，随便换！”',
      choices: [
        { id: 'spray_for_water', label: '杀虫剂换 4 份水', needItem: 'bug_spray', consumeItem: 'bug_spray', result: { log: '换回整整 1 瓶清澈矿泉水！', loot: { water: 4 } } },
        { id: 'ammo_for_soup', label: '弹药换 4 份汤 + 2 份水', needItem: 'ammo', consumeItem: 'ammo', result: { log: '军火硬通货真值钱，满载而归！', loot: { soup: 4, water: 2 } } },
        { id: 'soup_for_lock', label: '3 份汤换 1 把挂锁', result: { log: '买到一把沉甸甸的防盗挂锁！', requireSupply: { soup: 3 }, loseSupply: { soup: 3 }, lootItems: ['lock'] } },
        { id: 'leave', label: '逛逛就走，什么也不买', result: { log: '摊主耸耸肩收起帆布。' } },
      ],
    },
    {
      id: 'black_market_radio', icon: 'antenna', tag: '交易', minDay: 8, weight: 1,
      title: '拾荒电子商贩沿街叫卖',
      desc: '他背着一堆拆机件，声称愿意用完好收音机或防毒面具换吃喝。',
      choices: [
        { id: 'buy_radio', label: '4 份汤换一台收音机', result: { log: '拧开旋钮居然信号满格，太值了！', requireSupply: { soup: 4 }, loseSupply: { soup: 4 }, lootItems: ['radio'] } },
        { id: 'buy_mask', label: '4 份水换一套防毒面具', result: { log: '崭新滤芯散发着橡胶味，外出踏实多了！', requireSupply: { water: 4 }, loseSupply: { water: 4 }, lootItems: ['gas_mask'] } },
        { id: 'skip', label: '太贵了，不买', result: { log: '商贩嘟囔着走向下一条街。' } },
      ],
    },
    {
      id: 'charity_scammer', icon: 'warning', tag: '骗局', minDay: 7, weight: 2,
      title: '自称“避难所慈善会”的人来募捐',
      desc: '几个眼神闪烁的家伙穿着皱巴巴的背心，张口就要 3 份汤做“公益配给”。',
      choices: [
        { id: 'verify_book', label: '按手册盘问官方编号', needItem: 'book', result: { log: '他们支支吾吾露了馅，灰溜溜跑了，还慌忙掉下 1 份水！', loot: { water: 1 } } },
        { id: 'scare_rifle', label: '拉响步枪枪栓送客', needItem: 'rifle', result: { log: '这伙骗子吓得抱头鼠窜！' } },
        { id: 'donate', label: '信以为真交出 3 份汤', result: { log: '他们笑着接过罐头，转角就听见狂笑——被强盗骗子耍了！', requireSupply: { soup: 3 }, loseSupply: { soup: 3 }, crazyChance: 0.25 } },
        { id: 'ignore', label: '不搭理直接关窥孔', result: { log: '外面骂骂咧咧踹了两脚门就走了。' } },
      ],
    },

    // --- 二、变异生物 / 废土动物 / 虫害（9 个） ---
    {
      id: 'mutant_raccoon', icon: 'warning', tag: '变异兽', minDay: 4, weight: 2,
      title: '一只长着两根尾巴的浣熊溜进来了！',
      desc: '它正抱着罐头汤打算往通风管里拖，眼神凶巴巴的！',
      choices: [
        { id: 'chase_axe', label: '挥斧头把它赶出去', needItem: 'axe', result: { log: '浣熊丢下罐头尖叫逃窜，食物保住了！', breakChance: { item: 'axe', chance: 0.15 } } },
        { id: 'scare_harmonica', label: '吹尖锐口琴声吓唬它', needItem: 'harmonica', result: { log: '刺耳的高音让浣熊捂着耳朵逃走了！', breakChance: { item: 'harmonica', chance: 0.1 } } },
        { id: 'let_go', label: '别被咬伤，让它拿走吧', result: { log: '浣熊大摇大摆叼走了 2 份汤……', loseSupply: { soup: 2 } } },
      ],
    },
    {
      id: 'mutant_ants', icon: 'roach', tag: '虫害', minDay: 3, weight: 2,
      title: '拳头大的红色行军蚁爬满地板！',
      desc: '它们顺着门缝排成长队，直奔我们的口粮箱！',
      choices: [
        { id: 'spray', label: '用杀虫剂沿门缝封杀', needItem: 'bug_spray', result: { log: '蚁群迅速溃散，一根毛都没伤到我们的粮食！' } },
        { id: 'use_water', label: '泼 1 份水冲断蚁路', result: { log: '总算冲跑了大部分蚂蚁。', requireSupply: { water: 1 }, loseSupply: { water: 1 } } },
        { id: 'ignore', label: '等它们自己爬走', result: { log: '蚂蚁搬空了不少汤，还咬伤了家人。', loseSupply: { soup: 2 }, injureRandomChance: 0.35 } },
      ],
    },
    {
      id: 'mutant_mushrooms', icon: 'radiation', tag: '异变', minDay: 5, weight: 2,
      title: '潮湿墙根长出一簇发光荧光蘑菇',
      desc: '幽幽蓝绿光照亮了角落，闻起来竟有点像奶油蘑菇汤……',
      choices: [
        { id: 'check_book', label: '查百科手册辨别毒性', needItem: 'book', result: { log: '按手册去掉毒帽煮熟，白赚 2 份鲜美蘑菇汤！', loot: { soup: 2 } } },
        { id: 'eat_raw', label: '不管了，摘下来煮了吃！', result: { log: '吃下去浑身发绿发热，既饱腹又诡异……', loot: { soup: 3 }, sickRandomChance: 0.45, mutateMaryJane: true } },
        { id: 'burn_spray', label: '喷杀虫剂彻底清除', needItem: 'bug_spray', result: { log: '荧光蘑菇瞬间枯萎，免了后患。' } },
        { id: 'leave', label: '留在那当夜灯算了', result: { log: '荧光孢子飘了满屋……', crazyChance: 0.2, mutateMaryJane: true } },
      ],
    },
    {
      id: 'basement_moths', icon: 'roach', tag: '虫害', minDay: 4, weight: 1,
      title: '成群巨型飞蛾扑向唯一的大灯泡！',
      desc: '扑棱棱的翅膀拍打着灯罩，再不管管屋里要彻底黑了。',
      choices: [
        { id: 'lure_flash', label: '用手电筒把它们引出通风口', needItem: 'flashlight', result: { log: '飞蛾成群结队追着光束飞了出去！', breakChance: { item: 'flashlight', chance: 0.1 } } },
        { id: 'spray', label: '拿杀虫剂一通狂喷', needItem: 'bug_spray', result: { log: '飞蛾噼里啪啦全掉下来了。' } },
        { id: 'turn_off', label: '关灯摸黑熬一晚', result: { log: '漆黑一片让大家神经紧绷。', crazyChance: 0.3 } },
      ],
    },
    {
      id: 'mutant_flies', icon: 'roach', tag: '虫害', minDay: 5, weight: 1,
      title: '嗡嗡作响的变异苍蝇铺天盖地',
      desc: '吵得人脑仁发疼，还不停往水壶口里钻。',
      choices: [
        { id: 'spray', label: '喷杀虫剂清场', needItem: 'bug_spray', result: { log: '空气瞬间安静下来！' } },
        { id: 'use_mask', label: '轮流戴面具捂紧水壶', needItem: 'gas_mask', result: { log: '好歹保住了水源没被污染。' } },
        { id: 'endure', label: '挥手赶着硬扛', result: { log: '苍蝇毁了 1 份水，还带来了病菌。', loseSupply: { water: 1 }, sickRandomChance: 0.4, crazyChance: 0.2 } },
      ],
    },
    {
      id: 'stray_pigeon', icon: 'compass', tag: '偶遇', minDay: 3, weight: 2,
      title: '一只脚环带纸条的信鸽飞进通风口',
      desc: '它看起来精疲力竭，腿上绑着一只小金属筒。',
      choices: [
        { id: 'feed_read', label: '喂它一点碎屑并拆开纸条', result: { log: '纸条标着附近废弃报亭的暗格，居然摸回 2 份水和 1 份汤！', loot: { soup: 1, water: 2 }, cureCrazyOne: true } },
        { id: 'map_check', label: '对照地图破译鸽环坐标', needItem: 'map', result: { log: '精准定位补给箱！白赚 3 份汤和 2 份水！', loot: { soup: 3, water: 2 } } },
        { id: 'shoo', label: '怕带辐射，赶紧放飞', result: { log: '信鸽扑棱着翅膀消失在灰雾里。' } },
      ],
    },
    {
      id: 'glowing_beetle', icon: 'radiation', tag: '异变', minDay: 6, weight: 1,
      title: '桌角爬出一只发出霓虹光的甲虫',
      desc: '甲壳像玻璃珠一样透亮，好奇的家人凑近想抓它。',
      choices: [
        { id: 'jar_book', label: '照手册用罐头盒扣住丢出去', needItem: 'book', result: { log: '安全清理，还顺便把全家逗乐了！', cureCrazyOne: true } },
        { id: 'poke', label: '伸手戳一戳看看', result: { log: '甲虫喷出一股荧光粘液，沾了一身！', sickRandomChance: 0.35, mutateMaryJane: true } },
        { id: 'ignore', label: '离远点别管它', result: { log: '它慢吞吞爬进了墙缝。' } },
      ],
    },
    {
      id: 'sewer_crab', icon: 'spider', tag: '变异兽', minDay: 8, weight: 1,
      title: '排水沟里爬出一只脸盆大的变异蟹！',
      desc: '两只大钳子咔嚓作响，把整个洗手池占领了。',
      choices: [
        { id: 'chop_axe', label: '抄斧头一举拿下加餐！', needItem: 'axe', result: { log: '居然煮出满满一锅鲜汤（+3 份），全员大呼过瘾！', loot: { soup: 3 }, breakChance: { item: 'axe', chance: 0.15 } } },
        { id: 'shoot', label: '开枪轰走它（耗 1 弹药）', needItem: 'rifle', consumeItem: 'ammo', result: { log: '一枪解决，屋里总算安全了！' } },
        { id: 'hide', label: '缩在角落等它自己爬回去', result: { log: '巨蟹夹破了一桶水才满意离去，还有人被钳伤。', loseSupply: { water: 2 }, injureRandomChance: 0.3, mutateMaryJane: true } },
      ],
    },
    {
      id: 'stray_cat_visit', icon: 'sharikov', tag: '动物', minDay: 4, weight: 1,
      title: '门外蹲着一只瘦骨嶙峋的野猫',
      desc: '它隔着铁门喵喵叫，嘴边还叼着一只亮晶晶的金属罐。',
      choices: [
        { id: 'trade_water', label: '倒 1 份水换它嘴里的东西', result: { log: '野猫喝完水放下战利品走了——居然是 2 份完好的罐头汤！', requireSupply: { water: 1 }, loseSupply: { water: 1 }, loot: { soup: 2 } } },
        { id: 'pet', label: '隔门逗一逗它', result: { log: '毛茸茸的小家伙让大家心情放松不少。', cureCrazyOne: true } },
        { id: 'ignore', label: '装没听见', result: { log: '喵叫声渐渐消失在废墟里。' } },
      ],
    },

    // --- 三、地下室设施 / 极端气候 / 医疗急救（9 个） ---
    {
      id: 'generator_flicker', icon: 'wrench', tag: '故障', minDay: 4, weight: 2,
      title: '备用发电机滋啦冒火花停转了！',
      desc: '通风扇和电灯同时熄灭，如果不修好，空气会迅速变得浑浊。',
      choices: [
        { id: 'fix_book', label: '对照百科手册重新接线', needItem: 'book', result: { log: '嗡的一声重新亮灯！大家齐声欢呼！', cureCrazyOne: true } },
        { id: 'use_flash', label: '先打手电照明凑合检修', needItem: 'flashlight', result: { log: '勉强接通了应急线路，但手电损耗不小。', breakChance: { item: 'flashlight', chance: 0.25 } } },
        { id: 'slap_it', label: '摸黑照着机器猛拍两巴掌', result: { log: '电弧闪了一下差点触电，好在灯亮了……有人受了轻伤。', injureRandomChance: 0.4, crazyChance: 0.2 } },
      ],
    },
    {
      id: 'ceiling_crack', icon: 'warning', tag: '隐患', minDay: 5, weight: 2,
      title: '天花板震落大片水泥块！',
      desc: '远处似乎又发生了余震或建筑倒塌，裂缝正不断往下掉灰。',
      choices: [
        { id: 'brace_axe', label: '用斧头砍木板撑住横梁', needItem: 'axe', result: { log: '临时支柱稳稳顶住了裂缝！', breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'hide_mask', label: '戴面具躲到铁桌底下', needItem: 'gas_mask', result: { log: '漫天灰尘被面具挡住，无人受伤。' } },
        { id: 'dodge', label: '抱头各凭运气躲避', result: { log: '碎石砸伤了人，还砸瘪了 1 份罐头汤！', loseSupply: { soup: 1 }, injureRandomChance: 0.45 } },
      ],
    },
    {
      id: 'cold_snap', icon: 'warning', tag: '寒潮', minDay: 6, weight: 2,
      title: '核冬天寒潮突袭，地下室冷如冰窖',
      desc: '呼出的白气凝成霜花，冻得大家牙齿直打颤。',
      choices: [
        { id: 'warm_soup', label: '多热 2 份汤暖暖身子', result: { log: '热腾腾的汤下肚，全员暖和过来没人生病！', requireSupply: { soup: 2 }, loseSupply: { soup: 2 }, cureCrazyOne: true } },
        { id: 'burn_cards', label: '忍痛烧掉扑克牌取暖', needItem: 'cards', consumeItem: 'cards', result: { log: '小小火苗撑过了最冷的凌晨！' } },
        { id: 'huddle', label: '挤成一团硬扛严寒', result: { log: '熬到天亮，有人冻出了重感冒。', sickRandomChance: 0.55 } },
      ],
    },
    {
      id: 'acid_rain_vent', icon: 'radiation', tag: '酸雨', minDay: 5, weight: 2,
      title: '外面下起刺鼻的黑色酸雨！',
      desc: '腐蚀性雨水正顺着通风管道滴滴答答往里渗。',
      choices: [
        { id: 'seal_book', label: '按手册拿塑料布封死风道', needItem: 'book', result: { log: '滴水不漏！顺便过滤出了 1 份可用水。', loot: { water: 1 } } },
        { id: 'use_mask', label: '戴防毒面具冲上去堵口', needItem: 'gas_mask', result: { log: '成功堵住渗水，但面具被酸雨腐蚀了不少。', breakChance: { item: 'gas_mask', chance: 0.3 } } },
        { id: 'ignore', label: '放个铁桶接住不管了', result: { log: '酸雾弥漫全屋，有人呛病，还毁了 2 份水。', loseSupply: { water: 2 }, sickRandomChance: 0.45 } },
      ],
    },
    {
      id: 'rust_dust_storm', icon: 'radiation', tag: '沙尘', minDay: 7, weight: 1,
      title: '红褐色辐射尘暴席卷地表',
      desc: '铁门缝里不断灌进细沙，每吸一口都嗓子发辣。',
      choices: [
        { id: 'use_mask', label: '靠防毒面具滤芯硬撑', needItem: 'gas_mask', result: { log: '安稳度过尘暴，全家平安无事！' } },
        { id: 'wet_towel', label: '沾 1 份水把门缝塞严实', result: { log: '湿布挡住了大半灰尘，总算挺过去了。', requireSupply: { water: 1 }, loseSupply: { water: 1 } } },
        { id: 'cough', label: '捂嘴忍耐等风停', result: { log: '尘土呛得全家咳个不停，有人病倒了。', sickRandomChance: 0.5 } },
      ],
    },
    {
      id: 'damp_mattress', icon: 'sick', tag: '卫生', minDay: 4, weight: 1,
      title: '床垫受潮长满白毛，奇痒无比',
      desc: '睡了一晚浑身起红疹，再不处理会传染皮肤病。',
      choices: [
        { id: 'spray', label: '用杀虫剂彻底消杀晾干', needItem: 'bug_spray', result: { log: '除螨杀菌一步到位，今晚总算睡个安稳觉！', cureCrazyOne: true } },
        { id: 'wash_water', label: '花 1 份水擦洗换床单', result: { log: '虽然费了点水，但清爽多了。', requireSupply: { water: 1 }, loseSupply: { water: 1 } } },
        { id: 'bear', label: '忍着痒继续睡', result: { log: '越挠越糟，有人发炎生病了。', sickRandomChance: 0.45, crazyChance: 0.2 } },
      ],
    },
    {
      id: 'broken_shelf', icon: 'wrench', tag: '事故', minDay: 3, weight: 2,
      title: '储物架轰然塌了一半！',
      desc: '罐头和杂物滚了满地，幸好还能抢救一部分。',
      choices: [
        { id: 'fix_axe', label: '用斧背重新钉牢木架', needItem: 'axe', result: { log: '架子修得比以前还结实，还在最底下捡回 1 份遗漏的汤！', loot: { soup: 1 } } },
        { id: 'fix_book', label: '照手册用绳子重新捆稳', needItem: 'book', result: { log: '整整齐齐码好了所有物资，一点没浪费！' } },
        { id: 'pick_up', label: '徒手慌忙收拾', result: { log: '摔瘪了 1 份汤，还有人被木刺扎伤了手。', loseSupply: { soup: 1 }, injureRandomChance: 0.35 } },
      ],
    },
    {
      id: 'toxic_fog', icon: 'radiation', tag: '毒雾', minDay: 9, weight: 1,
      title: '门外弥漫着诡异的紫绿色浓雾',
      desc: '哪怕隔着厚铁门都能闻到甜腻的怪味，让人头昏脑涨。',
      choices: [
        { id: 'mask', label: '戴防毒面具封紧气阀', needItem: 'gas_mask', result: { log: '稳稳隔绝了毒雾！', breakChance: { item: 'gas_mask', chance: 0.2 } } },
        { id: 'lock_door', label: '扣紧挂锁压死门缝', needItem: 'lock', result: { log: '厚重的门闩卡得严严实实，毒雾没渗进来。' } },
        { id: 'breathe', label: '屏息等雾散去', result: { log: '头晕目眩了一整天，有人病倒或产生幻觉！', sickRandomChance: 0.45, crazyChance: 0.35 } },
      ],
    },
    {
      id: 'medical_emergency', icon: 'sick', tag: '急救', minDay: 6, weight: 2,
      title: '半夜突发高烧与剧痛！',
      desc: '地下室闷湿加营养不良，家里人突然冷汗直流、几乎昏厥！',
      choices: [
        { id: 'use_medkit', label: '立刻拆一只急救包施救', needItem: 'medkit', consumeItem: 'medkit', result: { log: '及时退烧止痛！不仅化险为夷，还顺手治好了一名病伤家人！', healOne: true, cureCrazyOne: true } },
        { id: 'use_water_book', label: '用手册物理降温（耗 2 份水）', needItem: 'book', result: { log: '忙活半宿总算把烧退下来了！', requireSupply: { water: 2 }, loseSupply: { water: 2 }, healOne: true } },
        { id: 'wait', label: '只能拿湿布硬扛', result: { log: '熬了一整夜，病情更重了……', sickRandomChance: 0.65, crazyChance: 0.2 } },
      ],
    },

    // --- 四、家庭温情 / 理智 / 娱乐互动（10 个） ---
    {
      id: 'timmy_nightmare', icon: 'brain', tag: '心理', minDay: 2, weight: 2,
      title: '孩子半夜被噩梦惊醒哭个不停',
      desc: '梦里全是刺耳防空警报和蘑菇云，屋里所有人瞬间睡意全无。',
      choices: [
        { id: 'play_harmonica', label: '吹一首轻柔口琴曲哄睡', needItem: 'harmonica', result: { log: '温柔的旋律回荡在地下室，全家睡得格外香甜！', cureCrazyAll: true } },
        { id: 'read_book', label: '翻百科手册讲露营故事', needItem: 'book', result: { log: '听着有趣的小故事，大家慢慢笑出了声。', cureCrazyAll: true } },
        { id: 'shine_flash', label: '开手电筒当小夜灯', needItem: 'flashlight', result: { log: '暖黄光晕安抚了恐惧，很快重新睡着了。', cureCrazyOne: true, breakChance: { item: 'flashlight', chance: 0.1 } } },
        { id: 'comfort', label: '轻拍后背低声安慰', result: { log: '好不容易哄睡，但大人整晚神经紧绷。', crazyChance: 0.25 } },
      ],
    },
    {
      id: 'family_argument', icon: 'brain', tag: '争执', minDay: 4, weight: 2,
      title: '谁多喝了一口水？家里爆发激烈争吵！',
      desc: '狭小空间放大了所有委屈，眼看就要闹翻天。',
      choices: [
        { id: 'play_checkers', label: '摆开跳棋用胜负化解火气', needItem: 'checkers', result: { log: '三局两胜下来大家笑作一团，矛盾烟消云散！', cureCrazyAll: true, breakChance: { item: 'checkers', chance: 0.1 } } },
        { id: 'play_cards', label: '洗副扑克牌转移注意力', needItem: 'cards', result: { log: '打牌吵着吵着就笑开了，气氛重回融洽！', cureCrazyAll: true, breakChance: { item: 'cards', chance: 0.1 } } },
        { id: 'share_soup', label: '多开 1 份汤当和解加餐', result: { log: '热汤暖胃也暖心，大家互相道了歉。', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, cureCrazyAll: true } },
        { id: 'let_fight', label: '任由大家发泄情绪', result: { log: '争吵不欢而散，有人气得躲在墙角崩溃了。', crazyChance: 0.5 } },
      ],
    },
    {
      id: 'mary_jane_diary', icon: 'brain', tag: '日常', minDay: 3, weight: 1,
      title: '春妮悄悄写起了“末日吐槽日记”',
      desc: '她一本正经地把罐头汤评为“最难吃但最救命的液体”，问大家要不要一起写。',
      choices: [
        { id: 'join_write', label: '全家轮流写段幽默寄语', result: { log: '笑声在地下室回响，苦中作乐最能撑过难关！', cureCrazyAll: true } },
        { id: 'draw_map', label: '顺便对照地图画未来旅行计划', needItem: 'map', result: { log: '大家约定获救后去海边度假，士气满满！', cureCrazyAll: true } },
      ],
    },
    {
      id: 'old_photo_album', icon: 'brain', tag: '回忆', minDay: 5, weight: 1,
      title: '箱底翻出一本核战前的家庭相册',
      desc: '泛黄的照片里阳光灿烂、绿草如茵，看得人既温暖又心酸。',
      choices: [
        { id: 'reminisce', label: '围坐一起慢慢翻看回忆', result: { log: '虽然眼眶湿润，但活下去的信念更坚定了！', cureCrazyAll: true } },
        { id: 'check_back', label: '翻翻相册夹层看有没有私房货', result: { log: '居然在旧封皮里找到张小地图线索，门口捡到 1 份水！', loot: { water: 1 } } },
      ],
    },
    {
      id: 'birthday_memory', icon: 'cone', tag: '温情', minDay: 7, weight: 1,
      title: '翻日历才想起——今天是家人生日！',
      desc: '虽然没有蛋糕和蜡烛，但哪怕一点小小的仪式感也很珍贵。',
      choices: [
        { id: 'soup_cake', label: '拿 1 份罐头汤当“生日大餐”', result: { log: '全员齐唱生日歌，所有压抑与崩溃一扫而空！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, cureCrazyAll: true } },
        { id: 'harmonica_song', label: '吹口琴奏响生日快乐歌', needItem: 'harmonica', result: { log: '悠扬琴声让人热泪盈眶，全员重振精神！', cureCrazyAll: true } },
        { id: 'skip', label: '活下去要紧，不过了', result: { log: '大家默默低头，空气有点冷清。', crazyChance: 0.25 } },
      ],
    },
    {
      id: 'shadow_puppet_night', icon: 'brain', tag: '娱乐', minDay: 3, weight: 1,
      title: '停电半小时，墙面成了大幕布',
      desc: '不如趁机演一场皮影戏，给大家找点乐子？',
      choices: [
        { id: 'use_flash', label: '用手电筒打光演皮影戏', needItem: 'flashlight', result: { log: '笨拙的小狗和小鸟影子逗得大家前仰后合！', cureCrazyAll: true, breakChance: { item: 'flashlight', chance: 0.1 } } },
        { id: 'tell_jokes', label: '摸黑讲冷笑话', result: { log: '虽然笑话很冷，但紧张感缓解了不少。', cureCrazyOne: true } },
      ],
    },
    {
      id: 'card_tournament', icon: 'brain', tag: '娱乐', minDay: 4, weight: 1, requiresItem: 'cards',
      title: '“第一届避难所扑克锦标赛”开幕！',
      desc: '赢家可以决定今晚谁睡最暖和的铺位！',
      choices: [
        { id: 'play', label: '热热闹闹打三圈！', needItem: 'cards', result: { log: '欢声笑语充满地下室，所有人精神焕发！', cureCrazyAll: true, breakChance: { item: 'cards', chance: 0.1 } } },
        { id: 'skip', label: '今天太累了，改天再玩', result: { log: '大家各自躺下休息了。' } },
      ],
    },
    {
      id: 'checkers_rematch', icon: 'brain', tag: '娱乐', minDay: 5, weight: 1, requiresItem: 'checkers',
      title: '跳棋冠军复仇战打响',
      desc: '输家不服气，非要再来一局定胜负。',
      choices: [
        { id: 'play', label: '爽快应战！', needItem: 'checkers', result: { log: '一盘绝地大翻盘赢得满堂喝彩，烦恼全消！', cureCrazyAll: true, breakChance: { item: 'checkers', chance: 0.1 } } },
        { id: 'skip', label: '歇会儿吧', result: { log: '棋盘收回了箱子上。' } },
      ],
    },
    {
      id: 'harmonica_lullaby', icon: 'brain', tag: '娱乐', minDay: 4, weight: 1, requiresItem: 'harmonica',
      title: '安静夜晚，有人想听口琴',
      desc: '没有电子噪音的地下室里，一点乐声胜过千言万语。',
      choices: [
        { id: 'play', label: '吹一首老歌安抚大家', needItem: 'harmonica', result: { log: '曲终人静，每个人脸上都重新有了笑意。', cureCrazyAll: true, breakChance: { item: 'harmonica', chance: 0.08 } } },
        { id: 'skip', label: '怕引来强盗，算了', result: { log: '地下室重新归于寂静。' } },
      ],
    },
    {
      id: 'whispering_pipes', icon: 'brain', tag: '惊魂', minDay: 6, weight: 2,
      title: '铁水管里传来断断续续的低语声',
      desc: '像是风声，又像有人隔着几条街对着管道呼救，听得人脊背发凉。',
      choices: [
        { id: 'knock_back', label: '照百科手册敲摩尔斯回音', needItem: 'book', result: { log: '对方居然是另一户幸存者！大家互相打气，心里踏实多了！', cureCrazyAll: true } },
        { id: 'play_music', label: '开收音机盖过怪声', needItem: 'radio', result: { log: '音乐声压住了诡异回响，无人惊慌。', cureCrazyOne: true } },
        { id: 'listen', label: '竖起耳朵反复听', result: { log: '越听越毛骨悚然，有人彻底慌神了。', crazyChance: 0.45 } },
      ],
    },

    // --- 五、神秘异闻 / 强盗变体 / 彩蛋 / 电台节目扩展（10 个） ---
    {
      id: 'time_capsule', icon: 'compass', tag: '奇遇', minDay: 5, weight: 1,
      title: '松动地砖下藏着一只旧铁盒！',
      desc: '上面写着“1985 年时间胶囊”，里面装的说不定是救命老物件。',
      choices: [
        { id: 'pry_axe', label: '用斧头撬开锈死的铁盒', needItem: 'axe', result: { log: '撬开了！里面竟藏着一只保存完好的手提箱和 1 份罐头！', loot: { soup: 1 }, lootItems: ['suitcase'], breakChance: { item: 'axe', chance: 0.1 } } },
        { id: 'open_hand', label: '拿铁勺慢慢磨开', result: { log: '磨破了手指，但掏出 2 份水和一副怀旧扑克牌！', loot: { water: 2 }, lootItems: ['cards'], injureRandomChance: 0.25 } },
        { id: 'leave', label: '别破坏地板结构', result: { log: '我们把地砖重新压平了。' } },
      ],
    },
    {
      id: 'mysterious_package', icon: 'door', tag: '神秘', minDay: 6, weight: 1,
      title: '门口凭空出现一只没署名的木箱',
      desc: '箱身上画着一个大大的笑脸，听不见滴答声，但谁也不敢保证安全。',
      choices: [
        { id: 'inspect_book', label: '按手册先检查引线再拆箱', needItem: 'book', result: { log: '安全！里面是 3 份汤和 2 份水，好心人真是雪中送炭！', loot: { soup: 3, water: 2 } } },
        { id: 'open_direct', label: '赌一把直接拆开！', result: { log: '啪地弹出一团彩带和 2 份水，吓得大家魂飞魄散但赚了补给！', loot: { water: 2 }, crazyChance: 0.2 } },
        { id: 'ignore', label: '绝对是恶作剧或炸弹，别碰', result: { log: '第二天木箱不见了。' } },
      ],
    },
    {
      id: 'fortune_teller_voice', icon: 'brain', tag: '异闻', minDay: 7, weight: 1,
      title: '门缝塞进一张手写塔罗预言卡',
      desc: '卡片写着：“交出 1 份水，命运将在两天后加倍赐福于你。”',
      choices: [
        { id: 'pay_water', label: '按指示在门口放 1 份水', result: { log: '第二天清晨水不见了，纸上多了一句“静候佳音”。', requireSupply: { water: 1 }, loseSupply: { water: 1 }, delay: { days: 2, log: '[[celebrate]] 门口真的放着 3 份汤和 2 份水！神秘预言灵验了！', tone: 'good', loot: { soup: 3, water: 2 } } } },
        { id: 'ignore', label: '装神弄鬼，扔一边', result: { log: '我们把纸片撕碎当柴引了。' } },
      ],
    },
    {
      id: 'clown_outside', icon: 'warning', tag: '惊魂', minDay: 6, weight: 1,
      title: '窥孔外站着一个面带怪笑的小丑！',
      desc: '他手里攥着干瘪气球，一动不动地盯着避难所铁门……',
      choices: [
        { id: 'scare_rifle', label: '拉栓鸣枪警告（不耗弹药）', needItem: 'rifle', result: { log: '小丑惊慌失措丢下背包狂奔而去，白捡 2 份汤！', loot: { soup: 2 } } },
        { id: 'play_harmonica', label: '吹口琴跟他比谁更怪', needItem: 'harmonica', result: { log: '小丑鼓掌鞠躬后放下 1 瓶水蹦跳着走了！', loot: { water: 4 }, cureCrazyOne: true } },
        { id: 'hide', label: '捂住眼睛躲进角落', result: { log: '那双笑眼让人做了一整晚噩梦……', crazyChance: 0.45 } },
      ],
    },
    {
      id: 'ghost_knock', icon: 'brain', tag: '灵异', minDay: 8, weight: 1,
      title: '午夜钟声般规律的轻叩声',
      desc: '开门看却空无一人，只剩门把手上凝着一层诡异冰霜。',
      choices: [
        { id: 'shine_flash', label: '拿手电筒照亮整个楼梯间', needItem: 'flashlight', result: { log: '原来只是松动的铁皮被风吹动，虚惊一场！', cureCrazyOne: true } },
        { id: 'read_book', label: '翻手册用科学解释给大家听', needItem: 'book', result: { log: '热胀冷缩原理让大家安心睡去了。', cureCrazyOne: true } },
        { id: 'shiver', label: '裹紧被子念叨保平安', result: { log: '阴森气氛让人精神紧张。', crazyChance: 0.35 } },
      ],
    },
    {
      id: 'ufo_crop_circle', icon: 'radiation', tag: '外星', minDay: 11, weight: 1,
      title: '后院废墟一夜之间出现几何焦痕',
      desc: '完美的同心圆中心摆着一只亮闪闪的铁罐，仿佛在邀请你们去拿。',
      choices: [
        { id: 'mask_fetch', label: '戴防毒面具出去拿回铁罐', needItem: 'gas_mask', result: { log: '里面装满 3 份汤与 3 份水，完全没沾上辐射！', loot: { soup: 3, water: 3 }, breakChance: { item: 'gas_mask', chance: 0.15 } } },
        { id: 'bare_fetch', label: '直接冲出去抱回来', result: { log: '赚了 3 份汤，但圆环残留的辐射尘让人头晕发绿……', loot: { soup: 3 }, sickRandomChance: 0.35, mutateMaryJane: true } },
        { id: 'ignore', label: '太邪门了，坚决不出门', result: { log: '次日清晨焦痕和铁罐都凭空消失了。' } },
      ],
    },
    {
      id: 'raider_night_lock', icon: 'warning', tag: '强盗', minDay: 7, weight: 2,
      title: '半夜听见铁丝撬门锁的细微响动！',
      desc: '有偷盗团伙想趁我们熟睡悄悄潜入避难所！',
      choices: [
        { id: 'use_lock', label: '反扣防盗挂锁（耗 1 挂锁）', needItem: 'lock', consumeItem: 'lock', result: { log: '铁丝嘎嘣折断，窃贼低骂一声溜走了！' } },
        { id: 'use_axe', label: '猛拉开门挥斧头喝退', needItem: 'axe', result: { log: '窃贼吓得连滚带爬逃跑！', injureRandomChance: 0.2, breakChance: { item: 'axe', chance: 0.15 } } },
        { id: 'use_flash', label: '手电强光直射门缝诈称有人巡逻', needItem: 'flashlight', result: { log: '窃贼以为撞见武装守卫，立刻撤退！', breakChance: { item: 'flashlight', chance: 0.2 } } },
        { id: 'sleep', label: '装睡不敢出声', result: { log: '窃贼溜进来摸走了一批物资！', raiderSteal: true, crazyChance: 0.25 } },
      ],
    },
    {
      id: 'radio_static_poem', icon: 'antenna', tag: '广播', minDay: 4, weight: 1, requiresItem: 'radio',
      title: '深夜电台飘来无名幸存者的诗朗诵',
      desc: '沙哑但温柔的声音念着关于春天和重逢的诗句。',
      choices: [
        { id: 'listen', label: '静静听完这期深夜节目', result: { log: '眼角微湿，大家彼此握紧了手，所有焦虑散去。', cureCrazyAll: true } },
      ],
    },
    {
      id: 'radio_music_hour', icon: 'antenna', tag: '广播', minDay: 5, weight: 1, requiresItem: 'radio',
      title: '奇迹！地下电台放起经典老摇滚！',
      desc: '熟悉的鼓点穿过电流传进地下室，连灰尘都跟着节奏抖动。',
      choices: [
        { id: 'dance', label: '跟着节奏甩掉烦恼！', result: { log: '大家在狭窄屋里笨拙地跳起舞，笑声震落墙灰！', cureCrazyAll: true, breakChance: { item: 'radio', chance: 0.08 } } },
        { id: 'turn_low', label: '调小音量静静欣赏', result: { log: '轻快旋律抚平了疲惫。', cureCrazyOne: true } },
      ],
    },
    {
      id: 'radio_survivor_story', icon: 'antenna', tag: '广播', minDay: 7, weight: 1, requiresItem: 'radio',
      title: '电台连线另一座避难所交流经验',
      desc: '对方分享了节水技巧和修理旧装备的心得。',
      choices: [
        { id: 'note_book', label: '拿百科手册记下修理窍门', needItem: 'book', result: { log: '茅塞顿开！顺手把屋里所有损坏装备全修好了！', repairAll: true, cureCrazyOne: true } },
        { id: 'just_listen', label: '认真听完做个参考', result: { log: '学到了省水小妙招，凭空多攒下 1 份水！', loot: { water: 1 }, cureCrazyOne: true } },
      ],
    },
  ],

  // 外出探索地点与差异化掉落池（对齐原版不同废墟搜刮风味）
  EXPEDITION_LOCATIONS: [
    {
      id: 'supermarket',
      name: '旧超市',
      desc: '偏重汤罐头、矿泉水与杀虫剂',
      soupBonus: 1,
      waterBonus: 1,
      pool: ['soup', 'soup', 'water', 'water', 'bug_spray', 'lock', 'cards', 'flashlight'],
      stories: [
        '穿过倒塌的货架，总算从废墟超市角落扒出几样好东西！',
        '避开超市里游荡的拾荒者，顺着收银台摸回了一批补给。',
      ],
    },
    {
      id: 'hospital',
      name: '废墟医院',
      desc: '偏重急救包、防毒面具与矿泉水',
      soupBonus: 0,
      waterBonus: 1,
      pool: ['medkit', 'medkit', 'gas_mask', 'gas_mask', 'water', 'flashlight', 'book'],
      stories: [
        '戴着警惕搜完半塌的药房，好在顺利退了出来！',
        '在旧救护车后厢翻找了半天，收获了不少医疗与防护用品。',
      ],
    },
    {
      id: 'police',
      name: '废弃警局',
      desc: '偏重步枪、弹药、斧头与挂锁',
      soupBonus: 0,
      waterBonus: 0,
      pool: ['rifle', 'ammo', 'ammo', 'axe', 'lock', 'lock', 'radio', 'gas_mask'],
      stories: [
        '沿着破碎的封锁线溜进证物室，居然还留着可用的防身装备！',
        '警局大厅冷飕飕的，好在拿完东西没撞见掠夺者。',
      ],
    },
    {
      id: 'school',
      name: '废墟学校',
      desc: '偏重地图、手册、娱乐道具与手提箱',
      soupBonus: 0,
      waterBonus: 0,
      pool: ['map', 'map', 'book', 'cards', 'checkers', 'harmonica', 'suitcase', 'soup'],
      stories: [
        '在积灰的教室与储物柜里东翻西找，扒出不少有用小物件。',
        '废墟操场寂静得吓人，好在带回了一些稀罕物资。',
      ],
    },
  ],

  // 外出探索基础掉落池
  EXPEDITION_LOOT: {
    baseItems: ['soup', 'water', 'medkit', 'map', 'flashlight', 'cards', 'checkers', 'harmonica', 'lock', 'bug_spray', 'radio', 'gas_mask', 'axe', 'rifle', 'ammo', 'book', 'suitcase'],
    stories: [
      '穿过废墟超市，居然在货架最底层扒出不少好东西！',
      '躲过两波掠夺者，沿废弃小路摸回了一批物资。',
      '在一辆翻倒的救援车旁搜刮到了意外收获！',
      '天快黑时顺着排水沟爬回地下室，满身灰但成果不错。',
    ],
  },

  // 对齐原版结局体系（6 胜利/中性 + 3 失败）
  ENDINGS: {
    rescue: {
      icon: 'end_rescue',
      title: '军队破门救援！',
      desc: '熟悉的敲门暗号响起，全副武装的救援队撬开了地下室门锁——你们熬过废土，成功获救了！',
    },
    twins: {
      icon: 'end_twins',
      title: '双胞胎汇合大团圆！',
      desc: '你们和废弃学校里的双胞胎成功接上头，一起踏上了重建新社区的旅途！',
    },
    agent: {
      icon: 'end_agent',
      title: '秘密特工撤离！',
      desc: '黑衣墨镜特工在夜色中打开了秘密通道，护送你们和招财前往最高机密的安全区！',
    },
    scientist: {
      icon: 'radiation',
      title: '疯狂科学家火箭升空！',
      desc: '自制火箭轰鸣点火，你们抱着招财冲出大气层，飞向未知的星辰大海！',
    },
    cats: {
      icon: 'end_cats',
      title: '招财猫咪帝国！',
      desc: '全城的流浪猫都来这间地下室朝拜，你们被尊称为猫王的御用铲屎官，衣食无忧！',
    },
    vehicle: {
      icon: 'wrench',
      title: '改装房车冲出废土！',
      desc: '4 件零件拼合完毕、燃料加满！引擎爆响，你们驾着房车头也不回地驶向地平线！',
    },
    wipe: {
      icon: 'end_wipe',
      title: '避难所归于寂静',
      desc: '地下室的最后一盏灯慢慢熄灭，再也没有人翻开这本发黄的生存日志……',
    },
    raider_overrun: {
      icon: 'warning',
      title: '避难所被强盗占领',
      desc: '连续无力抵御让暴徒看穿了你们的虚弱，铁门被彻底撬开，你们被赶出了避难所……',
    },
    driven_away: {
      icon: 'door',
      title: '避难所被占领，无家可归',
      desc: '无人守家的避难所被人趁虚而入——铁门被彻底锁死，里面传出陌生的声音：“这里现在归我们了！”',
    },
    feline_domination: {
      icon: 'end_cats',
      title: '被猫咪统治！',
      desc: '克隆猫群越聚越多，最后一口罐头汤也没能喂饱它们——你被一群胖猫彻底挤出了避难所！',
    },
  },
};
