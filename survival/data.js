// 避难所（Reatomized 完整对齐版）配置表
// 所有数值、难度、角色、宠物、物品、损坏链、事件、外出定向表与多结局均集中在此；可在 admin.html 中可视化调整并保存为 config.json。

window.SURVIVAL_DATA = {
  CONFIG: {
    // 切换房间和思考不扣时。补给包和一份随机散装补给独立于装备池。
    rush: {
      seconds: 60,
      familySeconds: 12,
      supplySeconds: 12,
      supplyWater: 2,
      supplySoup: 1,
      gearCount: 6,
      mustIncludeItems: ['gas_mask', 'radio', 'medkit', 'axe'],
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
      minExpeditionDays: 2,
      maxExpeditionDays: 4,
      fatigueDaysAfterExpedition: 2,
      expeditionSoupMin: 2,
      expeditionSoupMax: 5,
      expeditionWaterMin: 2,
      expeditionWaterMax: 5,
      expeditionBaseTools: 1,
      expeditionMapCarryBonus: 1,
      expeditionGearLoseChance: 0.25,
      expeditionBonusChance: 0.65,
      expeditionMaskBreakChance: 0.25,
      expeditionMaskSickChance: 0.2, // 辐射期戴防毒面具仍生病的概率（wiki 约 20%）
      expeditionMaskMissingChance: 0.1, // 辐射期戴防毒面具失踪概率（wiki 约 10%）
      expeditionSickChanceNoMask: 0.45,
      expeditionInjureChanceNoWeapon: 0.25,
      expeditionMissingChance: 0.12, // 无武器/地图外出失踪基础概率
      expeditionBadStatusMissingBonus: 0.15, // 带病/伤/崩溃外出额外增加的失踪概率
      expeditionSafeWeapons: ['axe', 'rifle', 'flashlight'],
      radiationSafeDay: 20,
      // 宠物
      petPancakeFindChance: 0.35,
      petPancakeDefendChance: 0.65,
      petSharikovCalmChance: 0.45,
      // 事件节奏
      firstEventDay: 2,
      raiderStartDay: 8,
      raiderBonusWeight: 2,
      raiderStealItemChance: 0.55,
      eventTriggerChance: 0.9,
      // 5 大胜利结局目标步数
      rescueGoal: 4,
      twinsGoal: 3,
      agentGoal: 3,
      catsGoal: 3,
      icecreamGoal: 2,
    },
  },

  // 3 档难度（简单 / 正常 / 困难）
  DIFFICULTIES: [
    {
      id: 'little_boy',
      name: '简单',
      icon: 'easy',
      rushSecondsBonus: 12,
      riskMult: 0.6,
      desc: '搜救时间更充裕，生病、受伤和失踪的概率降低。',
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
      id: 'tsar_bomba',
      name: '困难',
      icon: 'hard',
      rushSecondsBonus: -6,
      riskMult: 1.4,
      desc: '搜救时间更紧，强盗、生病和失踪的风险更高。',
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
      desc: '辅助探险降低失踪风险，也是军队/双胞胎结局关键。',
    },
    flashlight: {
      name: '手电筒', kind: 'tool', room: 'bedroom', rushSeconds: 6,
      breakableTo: 'flashlight_broken',
      desc: '探索暗处、打光求救或收养狗狗「煎饼」。',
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
      desc: '防止发疯；外出携带可额外带回 2 瓶水/手册/地图。',
    },
    checkers: {
      name: '跳棋', kind: 'tool', room: 'living', rushSeconds: 6,
      desc: '保持理智；外出携带可额外带回 3 罐头/收音机/弹药。',
    },
    harmonica: {
      name: '口琴', kind: 'tool', room: 'living', rushSeconds: 6,
      desc: '安抚情绪，还能应对强盗或换取物资。',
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
      { label: '2 瓶水', weight: 50, water: 8 },
      { label: '百科手册', weight: 20, items: ['book'] },
      { label: '地图', weight: 30, items: ['map'] },
    ],
    checkers: [
      { label: '3 罐汤', weight: 50, soup: 12 },
      { label: '收音机', weight: 25, items: ['radio'] },
      { label: '弹药', weight: 25, items: ['ammo'] },
    ],
    radio: [
      { label: '3 瓶水', weight: 55, water: 12 },
      { label: '急救包', weight: 30, items: ['medkit'] },
      { label: '步枪', weight: 15, items: ['rifle'] },
    ],
    lock: [
      { label: '2 瓶水', weight: 55, water: 8 },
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

  // 完整避难所事件池（覆盖 5 条胜利结局、双宠、变异、强盗随机偷、蜘蛛、邻居借物、寻回失踪家人）
  EVENTS: [
    // --- 军队救援线 ---
    {
      id: 'radio_broadcast', icon: 'antenna', tag: '军队救援', minDay: 2, weight: 3, requiresItem: 'radio',
      title: '收音机传出军方频道！',
      desc: '杂音中有人重复：“幸存者请调频至 94.5 并保持回应……”',
      choices: [
        { id: 'listen', label: '守着收音机记录暗号', needItem: 'radio', result: { log: '我们屏息记下了军队撤离频率，心里燃起希望。', rescueDelta: 1, breakChance: { item: 'radio', chance: 0.2 } } },
        { id: 'ignore', label: '省着点别折腾它', result: { log: '我们关掉了收音机，地下室又回到死寂。' } },
      ],
    },
    {
      id: 'signal_flare', icon: 'antenna', tag: '军队救援', minDay: 4, weight: 3,
      title: '门外传来直升机轰鸣！',
      desc: '螺旋桨声隐约掠过头顶，如果我们能发出信号……',
      choices: [
        { id: 'use_flash', label: '用手电筒打光求救', needItem: 'flashlight', result: { log: '手电筒连闪三下！远方似乎闪回了确认灯号。', rescueDelta: 1, breakChance: { item: 'flashlight', chance: 0.2 } } },
        { id: 'use_map', label: '用地图确认汇合点', needItem: 'map', result: { log: '对照广播里的地标，圈出了安全撤离点！', rescueDelta: 1 } },
        { id: 'wait', label: '不敢开门，继续躲着', result: { log: '直升机声渐行渐远，大家沉默了很久。', crazyChance: 0.2 } },
      ],
    },
    {
      id: 'army_knock', icon: 'antenna', tag: '军队救援', minDay: 6, weight: 2,
      title: '有人按三长两短敲门！',
      desc: '这正是收音机里约定的身份暗号……真的会是军队吗？',
      choices: [
        { id: 'answer_radio', label: '用收音机核对口令', needItem: 'radio', result: { log: '对上了口令！对方让我们做好撤离准备，救援近在眼前。', rescueDelta: 1 } },
        { id: 'open_careful', label: '隔门喊话回应', result: { log: '我们小心翼翼对上暗号，外面留下了标记和一瓶水！', rescueDelta: 1, loot: { water: 4 } } },
        { id: 'stay_quiet', label: '太可疑了，保持沉默', result: { log: '敲门声停了，也许我们错过了一次机会。' } },
      ],
    },
    {
      id: 'army_drop_signal', icon: 'antenna', tag: '军队救援', minDay: 5, weight: 2,
      title: '天亮时天空掠过侦察机！',
      desc: '如果避难所周围有显眼标记，军方就能定位我们！',
      choices: [
        { id: 'paint_axe', label: '用斧头劈出求救大字', needItem: 'axe', result: { log: '我们在草坪砍出大大的 SOS，侦察机盘旋了两圈！', rescueDelta: 1, breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'use_cards_fire', label: '点几张旧纸冒烟', needItem: 'cards', result: { log: '一缕白烟缓缓升空，希望能被看见。', rescueDelta: 1 } },
        { id: 'stay', label: '怕引来强盗，算了', result: { log: '我们按捺住冲动，安静待在地下室。' } },
      ],
    },

    // --- 双胞胎线 ---
    {
      id: 'twins_call', icon: 'twins', tag: '双胞胎', minDay: 3, weight: 2,
      title: '对讲频道传来稚嫩童声',
      desc: '“我们躲在废墟学校里，有人能拿地图或手册帮我们汇合吗？”',
      choices: [
        { id: 'help_book', label: '照百科手册教他们求生', needItem: 'book', result: { log: '我们认真转述了净化水和发信号的步骤，双胞胎兴奋道谢！', twinsDelta: 1 } },
        { id: 'help_map', label: '用地图标注汇合路线', needItem: 'map', result: { log: '双胞胎记下了地下水道捷径，约定好暗号！', twinsDelta: 1 } },
        { id: 'help_radio', label: '保持收音机通话鼓励他们', needItem: 'radio', result: { log: '断断续续的对话让我们和这对双胞胎越来越信任。', twinsDelta: 1 } },
        { id: 'skip', label: '自身难保，先挂断', result: { log: '频道归于静默，心里略微发酸。' } },
      ],
    },

    // --- 秘密特工线 ---
    {
      id: 'agent_knock', icon: 'shades', tag: '特工', minDay: 4, weight: 2,
      title: '黑衣墨镜人轻敲地下室门',
      desc: '“我们需要一点小协助，完成任务就带你们安全撤离。”',
      choices: [
        { id: 'give_ammo', label: '提供 1 份弹药协作', needItem: 'ammo', consumeItem: 'ammo', result: { log: '特工满意收下弹药，在笔记本上给你们记了一功！', agentDelta: 1 } },
        { id: 'give_water', label: '递出半瓶水建立联络', result: { log: '特工点点头，留下一枚加密徽章！', requireSupply: { water: 2 }, loseSupply: { water: 2 }, agentDelta: 1 } },
        { id: 'check_book', label: '用百科手册查验暗号', needItem: 'book', result: { log: '暗号是真的！你们正式进入秘密撤离名单！', agentDelta: 1 } },
        { id: 'refuse', label: '拒绝陌生来客', result: { log: '黑衣人压低帽檐转身消失在灰雾中。' } },
      ],
    },

    // --- 宠物收养 & 猫咪帝国线 ---
    {
      id: 'adopt_pancake', icon: 'pancake', tag: '宠物', minDay: 2, weight: 2,
      title: '门外传来虚弱的呜咽声',
      desc: '一只脏兮兮的小狗正扒拉着门缝，眼里闪烁着微光……',
      choices: [
        { id: 'use_flash', label: '开手电筒引导它进来', needItem: 'flashlight', result: { log: '小狗开心扑进来，我们给它取名「煎饼」！', adoptPet: 'pancake' } },
        { id: 'use_soup', label: '用 1 份罐头汤哄它进来', result: { log: '小狗舔完汤赖着不走了——「煎饼」正式入伙！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, adoptPet: 'pancake' } },
        { id: 'ignore', label: '地下室太挤了，算了', result: { log: '呜咽声渐渐远去，大家都有些难过。' } },
      ],
    },
    {
      id: 'adopt_sharikov', icon: 'sharikov', tag: '宠物', minDay: 2, weight: 2,
      title: '废墟里响起傲娇的“喵～”',
      desc: '一只圆滚滚的流浪猫蹲在通风口，盯着我们的罐头汤。',
      choices: [
        { id: 'feed_cat', label: '分 1 份汤收养它', result: { log: '猫咪跳进地下室霸占了毯子，叫它「沙里科夫」！', requireSupply: { soup: 1 }, loseSupply: { soup: 1 }, adoptPet: 'sharikov', catsDelta: 1 } },
        { id: 'lure_cards', label: '拿扑克牌逗它进来', needItem: 'cards', result: { log: '沙里科夫一爪拍住梅花A，顺理成章住下了！', adoptPet: 'sharikov', catsDelta: 1 } },
        { id: 'shoo', label: '挥手赶走', result: { log: '猫冷漠地看了我们一眼，转身走了。' } },
      ],
    },
    {
      id: 'cat_empire_feast', icon: 'sharikov', tag: '猫咪帝国', minDay: 4, weight: 2, requiresPet: 'sharikov',
      title: '沙里科夫又带回了猫朋友！',
      desc: '地下室门口聚集了好几只胖猫，只要再喂点汤它们好像要把这里当成基地……',
      choices: [
        { id: 'feed_more', label: '大方喂 2 份罐头汤', result: { log: '猫群发出震耳欲聋的呼噜声，沙里科夫加冕猫王！', requireSupply: { soup: 2 }, loseSupply: { soup: 2 }, catsDelta: 1, cureCrazyAll: true } },
        { id: 'pet_only', label: '只摸摸头不喂汤', result: { log: '猫咪们不满地甩甩尾巴散去了。', catsDelta: 1 } },
      ],
    },

    // --- 冰淇淋卡车隐藏结局 ---
    {
      id: 'icecream_truck', icon: 'cone', tag: '彩蛋', minDay: 6, weight: 1,
      title: '废墟街角竟响起冰淇淋车音乐！',
      desc: '叮叮咚咚的旋律在荒芜的世界里格外诡异……要去看看吗？',
      choices: [
        { id: 'go_check', label: '带 1 份水去碰碰运气', result: { log: '居然真的是辆神秘冰淇淋车！司机给了我们一张奇怪的票根！', requireSupply: { water: 1 }, loseSupply: { water: 1 }, icecreamDelta: 1 } },
        { id: 'use_harmonica', label: '吹口琴跟着节奏合奏', needItem: 'harmonica', result: { log: '音乐合拍极了，冰淇淋车缓缓停在了门口！', icecreamDelta: 1 } },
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

    // --- 强盗 / 灾害 / 心理 / 交易 ---
    {
      id: 'raider_knock', icon: 'warning', tag: '强盗', minDay: 4, weight: 3,
      title: '门外传来暴力踹门声！',
      desc: '一伙暴徒疯狂砸门：“把吃的、水和好东西都交出来！”',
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
        { id: 'ignore', label: '捂耳朵不管了', result: { log: '蟑螂啃坏了罐头汤，还有人吓病了。', loseSupply: { soup: 2 }, sickRandomChance: 0.35, crazyChance: 0.25 } },
      ],
    },
    {
      id: 'spider_web', icon: 'spider', tag: '灾害', minDay: 3, weight: 2,
      title: '巨大变异蜘蛛在墙角结网！',
      desc: '它看起来比一只成年橘猫还大，正在逼近货架……',
      choices: [
        { id: 'spray', label: '喷杀虫剂驱赶', needItem: 'bug_spray', result: { log: '蜘蛛抽搐两下钻回通风管了。' } },
        { id: 'axe', label: '抄斧头果断解决', needItem: 'axe', result: { log: '一斧下去干净利落！', breakChance: { item: 'axe', chance: 0.2 } } },
        { id: 'leave', label: '装没看见绕着走', result: { log: '大家整晚睡不着，有人崩溃并被咬伤。', injureRandomChance: 0.35, crazyChance: 0.3 } },
      ],
    },
    {
      id: 'neighbor_borrow', icon: 'handshake', tag: '邻居', minDay: 3, weight: 2,
      title: '隔壁老邻居敲门借东西',
      desc: '“行行好，借半瓶水应急，明天肯定还你们双倍！”',
      choices: [
        { id: 'lend', label: '借出 2 份水', result: { log: '邻居信守承诺，第二天多塞回 4 份汤和 2 份水！', requireSupply: { water: 2 }, loseSupply: { water: 2 }, loot: { soup: 4, water: 2 } } },
        { id: 'refuse', label: '抱歉我们也不够', result: { log: '邻居失落地离开了。' } },
      ],
    },
    {
      id: 'water_leak', icon: 'wrench', tag: '避难所', minDay: 2, weight: 2,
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
        { id: 'refuse', label: '谢绝交易', result: { log: '商人消失在废墟里。' } },
      ],
    },
    {
      id: 'bored_night', icon: 'brain', tag: '心理', minDay: 2, weight: 2,
      title: '压抑的漫长黑夜',
      desc: '连续待在窄小地下室里，大家眼神开始发直、互相埋怨……',
      choices: [
        { id: 'play_cards', label: '来一局扑克牌！', needItem: 'cards', result: { log: '大家笑出声来，所有人的崩溃情绪都缓解了！', cureCrazyAll: true } },
        { id: 'play_checkers', label: '下两盘跳棋', needItem: 'checkers', result: { log: '棋盘叮当响了半宿，紧张气氛一扫而空。', cureCrazyAll: true } },
        { id: 'play_harmonica', label: '吹一段口琴', needItem: 'harmonica', result: { log: '淡淡琴声抚平了焦虑。', cureCrazyAll: true } },
        { id: 'read_book', label: '念百科手册', needItem: 'book', result: { log: '听着人声大家睡得安稳多了。', cureCrazyOne: true } },
        { id: 'endure', label: '各自发呆', result: { log: '沉默让人喘不过气，有人精神濒临崩溃。', crazyChance: 0.5 } },
      ],
    },
    {
      id: 'broken_gear', icon: 'wrench', tag: '修理', minDay: 3, weight: 2,
      title: '闲暇时光：整理物资',
      desc: '趁今天风平浪静，要不要对照百科手册修点东西？',
      choices: [
        { id: 'repair_all', label: '用手册修理所有损坏装备', needItem: 'book', result: { log: '一番敲打粘贴，所有破损装备全修好了！', repairAll: true } },
        { id: 'check_supply', label: '翻找角落缝隙', result: { log: '在旧箱底翻出 2 份罐头汤！', loot: { soup: 2 } } },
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
  ],

  // 外出探索掉落池
  EXPEDITION_LOOT: {
    baseItems: ['soup', 'water', 'medkit', 'map', 'flashlight', 'cards', 'checkers', 'harmonica', 'lock', 'bug_spray', 'radio', 'gas_mask', 'axe', 'rifle', 'ammo', 'book', 'suitcase'],
    stories: [
      '穿过废墟超市，居然在货架最底层扒出不少好东西！',
      '躲过两波掠夺者，沿废弃小路摸回了一批物资。',
      '在一辆翻倒的救援车旁搜刮到了意外收获！',
      '天快黑时顺着排水沟爬回地下室，满身灰但成果不错。',
    ],
  },

  // 6 大结局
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
      desc: '黑衣墨镜特工在夜色中打开了秘密通道，护送你们前往最高机密的安全区！',
    },
    cats: {
      icon: 'end_cats',
      title: '沙里科夫猫咪帝国！',
      desc: '全城的流浪猫都向 402 地下室朝拜，你们被尊称为猫王的御用铲屎官，衣食无忧！',
    },
    icecream: {
      icon: 'end_icecream',
      title: '搭乘神秘冰淇淋卡车！',
      desc: '在叮叮咚咚的旋律中，你们拎着最后一罐汤登上了这辆荒诞又甜蜜的末日专车！',
    },
    wipe: {
      icon: 'end_wipe',
      title: '避难所归于寂静',
      desc: '地下室的最后一盏灯慢慢熄灭，再也没有人翻开这本发黄的生存日志……',
    },
  },
};
