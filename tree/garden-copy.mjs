// 沙沙的后院文案。按场景分段，修改引号里的文字即可。
// 键与宝物、访客等程序 ID 对应。更新文案后，统一更新前端对本文件的 ?v= 引用。

// 访客台词与来访记录
export const VISITOR_COPY = {
  guests: {
    wukong: {
      name: '孙悟空',
      lines: [
        '俺老孙听说沙沙的后院很漂亮，特来参观一下！',
        '好一棵银杏！连俺的筋斗云都想在这儿多歇一会儿。',
      ],
    },
    daiyu: {
      name: '林黛玉',
      lines: [
        '我沿着河慢慢走来，倒数沙沙院里的风最温柔。',
        '这样的好景，合该坐一会儿，听听树叶说话。',
        '沙沙若得空，咱们下回一起看花。',
      ],
    },
    guanyu: {
      name: '关羽',
      lines: [
        '关某路过此地，赤兔听见风铃，自己便慢了下来。',
        '沙沙姑娘好。此处风景甚好，值得驻足。',
      ],
    },
    gojo: {
      name: '五条悟',
      lines: [
        '哟，沙沙！这就是传说中让人想翘课的后院？',
        '我宣布，这里的松弛感是特级。',
        '连我都想在树下放个假，下回还来！',
      ],
    },
    naruto: {
      name: '漩涡鸣人',
      lines: [
        '我沿着河跑过来的，这里真适合修炼！',
        '你相信吗, 我一定会当上火影的！',
        '沙沙, 你也要努力哦, 我们一起加油！',
      ],
    },
    'liu-suifeng': {
      name: '柳随风',
      lines: ['沙沙，你看这河水, 像不像我对你的仰慕, 连绵不绝'],
    },
  },
  farewell: '沙沙再见！',
  liuSendoff: '柳随风亲了亲沙沙的脚，冒着爱心跑开了。',
  noGift: '来院里坐了坐',
};

// 动物的气泡台词。act 对应这句台词配合的动作。
export const ANIMAL_COPY = {
  names: { dog: '小狗', panda: '熊猫', cat: '小猫', capybara: '卡皮巴拉', otter: '水獭' },
  lines: [
    { text: '沙沙，来一起玩呀', act: 'play' },
    { text: '沙沙，今天心情好吗', act: 'tilt' },
    { text: '沙沙，记得起来站一站嗷', act: 'stand' },
    { text: '沙沙，不要吃我', act: 'tremble' },
    { text: '沙沙，你真好看', act: 'blush' },
    { text: '看沙沙仙女来了', act: 'fairy' },
    { text: '沙沙来啦，大家快跑呀', act: 'flee' },
    { text: '沙沙，给你一片金叶子', act: 'gift' },
    { text: '沙沙，陪我睡一会儿吧', act: 'sleep' },
    { text: '沙沙，去河边玩水吧', act: 'splash' },
  ],
  greetings: {
    morning: [
      '沙沙，早上好，你的笑比晨光还暖',
      '沙沙仙女早安，今天也好漂亮呀',
      '沙沙，你一笑，院子里的花都精神啦',
    ],
    noon: [
      '沙沙，中午好，你比阳光还耀眼',
      '沙沙仙女来啦，午后的花都为你开',
      '沙沙，你一笑，中午的风都变甜啦',
    ],
    afternoon: [
      '沙沙，下午好，你的声音比风铃还好听',
      '沙沙，你笑起来真好看',
      '沙沙，你一来，连风都变温柔了',
    ],
    evening: [
      '沙沙，晚上好，星星都没你的眼睛亮',
      '沙沙，你一笑，整个院子都亮啦',
      '沙沙，月光底下的你真好看',
    ],
    late: [
      '沙沙，晚安，你今天也很棒呀',
      '沙沙，你的笑比月光还温柔',
      '晚安呀，最可爱的沙沙仙女',
    ],
  },
  chatter: {
    dog: [
      { text: '沙沙这么可爱，我一见你尾巴就停不下来啦', act: 'blush' },
      { text: '沙沙，你笑起来比阳光还暖', act: 'tilt' },
      { text: '沙沙是全世界最可爱的仙女', act: 'play' },
    ],
    cat: [
      { text: '沙沙，你的眼睛比星星还好看', act: 'blush' },
      { text: '沙沙这么温柔，想一直窝在你身边', act: 'sleep' },
      { text: '喵，今天也最喜欢漂亮的沙沙', act: 'tilt' },
    ],
    panda: [
      { text: '沙沙，你比我最爱的竹子还招人喜欢', act: 'gift' },
      { text: '沙沙一笑，整个院子都亮起来啦', act: 'blush' },
      { text: '沙沙仙女，今天也可爱得不得了', act: 'play' },
    ],
    capybara: [
      { text: '沙沙，你一来，风都变温柔啦', act: 'tilt' },
      { text: '沙沙，你真好，陪着你就很安心', act: 'sleep' },
      { text: '沙沙这么可爱，连小花都想贴贴', act: 'blush' },
    ],
    otter: [
      { text: '沙沙，你比河面闪闪的光还漂亮', act: 'splash' },
      { text: '最漂亮的小石头，要送给最漂亮的沙沙', act: 'gift' },
      { text: '沙沙，你笑起来真好看，我都开心得打滚了', act: 'play' },
    ],
  },
  cheers: {
    dog: [
      '汪！沙沙挑的狗粮真好吃',
      '沙沙对我真好，尾巴都摇个不停啦',
      '沙沙最懂我爱吃什么啦',
      '沙沙你最好了',
    ],
  },
  cheerFallback: ['沙沙真贴心，这一口太好吃啦'],
  praise: [
    { kind: 'dog', text: '汪！今天也要夸夸漂亮的沙沙！' },
    { kind: 'cat', text: '喵，沙沙一笑，整条河都亮了。' },
    { kind: 'capybara', text: '我投沙沙第一可爱一票。' },
  ],
};

// 宝箱、访客礼物与小卖部
export const TREASURE_COPY = {
  'liu-integrity': { name: '柳随风的节操', caption: '柳随风的节操裂开了' },
  'liu-fried-rice': { name: '柳随风的蛋炒饭', caption: '蛋炒饭没有糟辣椒,不如不吃' },
  panties: { name: '沙沙小裤裤', caption: '此物只因天上有，人间能得几回闻' },
  lingerie: { name: '沙沙内衣', caption: '柳随风寻迹一生不可得之物' },
  jelly: { name: '秀山冰粉', caption: '域外之物，神秘且酸爽' },
  'liu-peanut-cake': { name: '随风花生饼', caption: '掰开一块，里头全是烤香的花生碎' },
  'liu-lamb-noodles': { name: '习水羊肉粉', caption: '吃过一次, 便忘却人间烦恼' },
  soup: { name: '鸡汤饭', caption: '沙沙捕获器' },
  amethyst: { name: '紫水晶', caption: '泥土里藏着一小片晚霞' },
  'old-coin': { name: '旧铜钱', caption: '不知道是谁落下的零钱' },
  'liu-keyboard': { name: '柳随风的键盘', caption: '拿起键盘没法抱你, 放下键盘没法养你' },
  mahjong: { name: '麻将', caption: '沙沙爱它胜过所有' },
  glass: { name: '海玻璃', caption: '河流磨圆了它的棱角' },
  medal: { name: '迟到勋章', caption: '每一次迟到，都是沙沙我的荣耀' },
  shell: { name: '贝壳', caption: '把耳朵凑近，听一听' },
  bone: { name: '骨头', caption: '旺财谗哭了' },
  pebble: { name: '花纹石', caption: '石头上有一条小小的河' },
};

export const SHOP_COPY = {
  fireworks: { name: '烟花', caption: '在后院的夜空里炸开', note: '堵上耳朵' },
  dogfood: { name: '狗粮', caption: '旺财闻到就坐不住了', note: '喂给院里的小狗' },
  megaphone: { name: '沙沙彩虹屁', caption: '小动物的情绪价值拉满了', note: '三只小动物轮流夸沙沙' },
  microphone: { name: '话筒', caption: '给沙沙递个麦', note: '聆听沙沙的萝莉音' },
  latiao: { name: '卫龙辣条', caption: '辣妹沙沙', note: '沙沙吃了开心得跳起舞来' },
  'milk-tea': { name: '茉莉奶白', caption: '我chovy, 给我沙沙喝点好的呀', note: '谁是茉莉?' },
  'luck-spray': { name: '好运喷雾', caption: '好运附体', note: '打麻将之前来一瓶' },
  'sunset-battery': { name: '低电量充电包', caption: '累了就躺会儿，后院给你充电', note: '把小院变成 20 秒橘子晚霞' },
  'crying-horse': { name: '哭哭马抱枕', caption: '嘴角缝反，抱抱管用', note: '点一下抱小马，把它哄笑' },
  'sigh-pinwheel': { name: '向上叹气风车', caption: '唉↗，连尾音都被风吹上去了', note: '吹过银杏，卷起一阵叶子和音符' },
  'flower-hack': { name: '邪修种花券', caption: '拿落叶当肥料，此法竟然有用', note: '草地冒出 15 秒粉色小花' },
  campfire: { name: '火堆装扮', caption: '怕冷的沙沙啊', note: '烧起来啦' },
  hotpot: { name: '火锅', caption: '咕嘟咕嘟，等沙沙来开饭' },
  'mahjong-ticket': { name: '花开半夏入场券', caption: '花开半夏麻将馆的入场凭证', note: '使用后进入麻将模式' },
  'shasha-match-ticket': { name: '沙沙消消乐入场券', caption: '陪沙沙沿着后院找回风铃挂件', note: '在大厅确认后消耗一张开局' },
  'shasha-call': { name: '沙沙的呼唤', caption: '这谁能抵挡得住啊', note: '我来啦, mua' },
};

export const GIFT_NAMES = {
  peach: '蟠桃',
  'ninja-ramen': '忍者拉面',
};

export const TREASURE_GROUP_NAMES = {
  'night-outfit': '沙沙穿搭',
  'shasha-snacks': '沙沙零食铺',
  'yard-keepsakes': '后院纪念册',
  'river-finds': '河边拾趣',
  'buried-finds': '泥土秘藏',
  'liu-memories': '柳随风的思念',
};

export const WARDROBE_COPY = {
  pets: { dog: '旺财', cat: ANIMAL_COPY.names.cat },
  styles: { suit: '西装', hanfu: '汉服' },
};

// 沙沙的表演、火锅与道具互动
export const PERFORMANCE_COPY = {
  lyrics: [
    '有生之年, 狭路相逢终不能幸免',
    '我知道她不爱我',
    '用尽伤人的话去说',
  ],
  dance: {
    peach: {
      intro: ['沙沙咬了一口蟠桃', '孙大圣送的桃子，甜得刚刚好'],
      finale: ['沙沙开心得跳起舞来', '♪ 沙沙仙女真好看呀 ♫'],
    },
    latiao: {
      intro: ['沙沙咬了一口卫龙辣条', '好香！咦，后劲有点大'],
      finale: ['沙沙被辣得跳起舞来', '♪ 第一口香，第二口上场 ♫'],
    },
  },
};

export const MAHJONG_SHASHA_COPY = {
  idle: ['我饿了', '我困了', '我讨厌上班', '什么时候放假啊', '我又要迟到了'],
  million: ['嘻嘻，我真厉害'],
  hundredThousand: ['这一手有我的风采了', '普普通通啦'],
  tenThousand: ['小分而已', '不过如此'],
  low: ['哎呀，别打啦，不可能超过我啦', '小沙沙觉得你打得不行', '沙沙我呀，真是看不下去啦', '手机给我，我教你吧', '你真菜'],
};

export const ITEM_EFFECT_COPY = {
  fortunes: [
    '今日上上签：今天的快乐加倍， 打麻将赢钱多多。',
    '今日上上签：出门有好天气，回家有小狗等你。',
    '今日上上签：沙沙想要的好事，正在路上。',
  ],
  teaNotes: [
    '沙沙今天已经很棒啦。',
    '别赶时间，珍珠要慢慢嚼。',
    '爱你老己，明天见。',
  ],
  hotpotBites: [
    '这片牛肉烫得刚刚好，真香！',
    '豆腐吸满了汤，给你也留一块。',
    '吃饱啦，有你陪我，心里也暖乎乎的。',
  ],
  hotpotIntro: '火锅咕嘟咕嘟的，给沙沙夹一口吧！',
  teaSip: '奶茶甜甜的',
  teaFinished: '奶茶喝完啦',
  campfirePreview: ['火堆预览', '只在当前页面亮 15 秒'],
  horseHug: ['哭哭马变笑笑马啦', '小马被沙沙哄好啦，也回你一个大大的抱抱。'],
  ramen: ['沙沙的忍者拉面开盖啦', '鸣人的独门配方：加双倍叉烧和一大勺好心情！'],
  fireworks: ['放起了烟花', '五束，都放给沙沙看'],
  dogfood: ['旺财吃得正香', '尾巴摇成了小风扇'],
  megaphone: ['沙沙夸夸大会开场啦', '听三只小动物接力'],
  milkTea: ['沙沙的奶茶到了', '点院里的奶茶，慢慢喝'],
  sunset: ['正在给沙沙充电', '橘子味晚霞，陪你歇 20 秒'],
  horseArrives: ['哭哭马来找沙沙了', '点院里的小马，给它一个抱抱'],
  pinwheel: ['唉↗', '沙沙的烦恼和尾音一起飞走啦'],
  flowers: ['沙沙的邪修种花成功', '草地上的小花会开 15 秒'],
  campfireLit: ['火堆点亮啦', '一小时的暖光，留在沙沙的后院'],
  hotpotPreview: ['火锅预览', '点火堆上的锅，请沙沙吃火锅'],
  fortuneTitle: '锦鲤给沙沙送好运',
  shashaCall: ['沙沙发出了一条消息', '「我想你了」——柳随风马上赶来'],
};

// 四季、银杏与风铃
export const SEASON_COPY = {
  winter: { name: '冬天', weather: '落雪 · 河面结冰' },
  spring: { name: '春天', weather: '春风 · 河岸开花' },
  summer: { name: '夏天', weather: '晴暖 · 水波闪亮' },
  autumn: { name: '秋天', weather: '清秋 · 银杏泛金' },
};

export const CHIME_NAMES = {
  bell: '玻璃铃',
  tube: '竹管',
  shell: '贝壳',
  star: '星星',
  ceramic: '陶罐',
  crystal: '水晶',
  ginkgo: '银杏叶',
  gourd: '葫芦',
  lantern: '灯笼',
  feather: '羽毛',
  pinwheel: '风车',
  lily: '铃兰',
  fish: '小鱼',
  moon: '月亮',
  classic: '原版',
  orb: '玻璃球',
  drop: '水滴',
  fan: '折扇',
};

export const TREE_COPY = {
  stages: { seedling: '树苗生长', growing: '枝叶生长', flowering: '银杏渐黄', fruiting: '金叶满树' },
  next: { growing: '距离转黄', flowering: '距离金黄', fruiting: '距离新周期' },
  offline: '等网络连上，就能看见银杏的变化。',
  rustle: ['沙沙', '沙沙沙', '沙~沙~'],
};

// 页面说明
export const PAGE_DESCRIPTIONS = {
  debugPreview: '预览只在当前页面生效，不扣沙币或改变库存。',
  emptyChimes: '还没有风铃。挂上一个，写下想留的话。',
  chimeNotice: '风铃寄语会展示给所有访客。',
  chimeEdit: '保存后，所有访客都能看到新寄语。',
  chimeFull: '枝头已满，最早的寄语会移到「收好的风铃」。',
  chimeEditable: '寄语公开展示。用当前浏览器可以回来编辑。',
  emptyTreasure: '还没挖到东西。拿起小铲子去草地看看吧。',
  shop: '挖到宝物、卖掉换沙币，再来这里买点好玩的。',
  wardrobe: '买下一次，就能随时切换穿搭。',
  barrageNotice: '弹幕会在共享庭院播放。',
};
