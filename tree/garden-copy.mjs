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
  liuSendoff: '柳随风俯身轻吻沙沙的鞋尖，起身去巡逻了。',
  noGift: '来院里坐了坐',
};

// 见面先按院内时段问安，再轮换随行时的短句。
export const GUARD_COPY = {
  morning: '沙沙小姐，早安！',
  noon: '沙沙小姐，树荫下凉快些。',
  dusk: '沙沙小姐，晚霞正好，一起走走吧。',
  night: '沙沙小姐，晚安。今夜我来守。',
  lines: [
    '保护您是我的荣耀。',
    '光明终将战胜黑暗。',
    '您慢慢走，我就在身后。',
    '石阶上有露水，当心脚下。',
    '听，风铃也在向您问好。',
    '披风借您挡风，剑留给我。',
    '您只管赏花，身后有我。',
  ],
  acts: {
    hand: '能牵着您的手走一段吗？',
    shoe: '沙沙小姐，请受我一礼。',
    carry: '走累了吧？这段路我抱您。',
    dance: '沙沙，愿意和我跳一支舞吗？',
    kiss: '随风俯身，轻轻吻了吻沙沙。',
    pat: '今天辛苦啦，摸摸头。',
    backHug: '别怕，是我。让我抱一会儿。',
    spin: '抱紧我。看，银杏叶也在转圈。',
    sword: '这一式，叫「银杏随风」。',
    oath: '我以此剑起誓，永远忠于您。',
  },
  unavailable: ['随风已在您身边', '动作画面暂时没能加载'],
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
  'shasha-call': { name: '沙沙的呼唤', caption: '轻唤随风，回复他最大生命和最大法力的各一半，并触发互动。', note: '回复一半最大生命和法力。' },
  'vase-clay': { name: '双耳陶瓶', caption: '暖红陶土，瓶肩绕一圈麦穗纹。' },
  'vase-glass': { name: '水滴玻璃瓶', caption: '透过浅蓝的玻璃，能看见水里的花茎。' },
  'vase-celadon': { name: '青瓷玉壶春瓶', caption: '细长的瓶颈，托起一抹雨后青。' },
  'vase-peach': { name: '桃粉花口瓶', caption: '粉釉分成一瓣瓣，瓶口也开了花。' },
  'vase-blue': { name: '青花梅瓶', caption: '白瓷上青枝舒展，落着几朵小蓝花。' },
  'vase-night': { name: '星月鎏金瓶', caption: '深蓝釉里藏着一弯金月和点点繁星。' },
  'vase-catnap': { name: '白瓷眠猫', caption: '一只白瓷猫枕着尾巴，依在青瓷瓶边。' },
  'vase-pleats': { name: '折雪', caption: '素白瓶身如一张折起的信纸，棱角染着浅浅的粉。' },
  'vase-jadeRing': { name: '碧玉环', caption: '温润的青瓷环抱一弯空隙，能望见身后的景色。' },
  'vase-ginkgo': { name: '银杏折扇', caption: '两片淡金色的银杏叶，在瓶口下轻轻合拢。' },
  'vase-nautilus': { name: '潮汐海螺', caption: '一圈螺纹慢慢展开，透出柔和的贝母光。' },
  'vase-carp': { name: '锦鲤衔花', caption: '白瓷鱼尾轻扬，额前留着一点朱红。' },
  'vase-swan': { name: '白羽天鹅', caption: '天鹅微微低头，花从叠起的白羽间探出来。' },
  'vase-crescent': { name: '月牙藏星', caption: '一颗小星悬在月牙里，釉色从月白渐入湖蓝。' },
  'vase-mistPeak': { name: '远山抱月', caption: '青山隐入薄雾，瓷面上只留一轮小小的金月。' },
  'vase-crystalwing': { name: '雾紫蝶翼', caption: '浅紫色的双翼薄如蝉翼，迎光能看见细细的脉络。' },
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
  shashaCall: ['沙沙轻声唤道「随风」', '「我在，沙沙小姐。」'],
};

// 四季、银杏与风铃
export const SEASON_COPY = {
  winter: { name: '冬天', weather: '落雪 · 河面结冰' },
  spring: { name: '春天', weather: '春风 · 河岸开花' },
  summer: { name: '夏天', weather: '晴暖 · 水波闪亮' },
  autumn: { name: '秋天', weather: '清秋 · 银杏泛金' },
};

export const WEATHER_COPY = {
  sunny: { name: '晴朗', desc: '阳光暖融融的，适合出门散步。' },
  breeze: { name: '微风', desc: '轻风拂过银杏，风铃叮当轻响。' },
  rain: { name: '小雨', desc: '细雨润物，河面泛起一圈圈涟漪。', effect: '雨天免浇水 · 成熟缩短 25%' },
  storm: { name: '雷雨', desc: '骤雨伴着远天微光，记得进屋歇歇。', effect: '雨天免浇水 · 成熟缩短 25%' },
  fog: { name: '薄雾', desc: '远山笼着一层柔雾，小院像水墨画。' },
  rainbow: { name: '彩虹', desc: '雨后天晴，天空架起一道柔和彩弧。' },
  meteor: { name: '流星雨', desc: '夜空偶尔划过流星，快许个愿吧。' },
  snow: { name: '落雪', desc: '漫天飘雪，小院静悄悄地落满银白。' },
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
  vases: '用仓库里的花搭配一瓶，也能先摆空瓶。点院里的花瓶可以换花、换瓶、移动或收回。',
  wardrobe: '买下一次，就能随时切换穿搭。',
  barrageNotice: '弹幕会在共享庭院播放。',
};

// 后院手记。纪念只保存发生时间、事件和对象，展示时用对应的短句。
export const GROWTH_COPY = {
  levels: ['初见小院', '春风拂院', '鸟语花香', '柳岸人家', '温馨家园', '星光小院', '烟火人间', '林间秘境', '云上人家', '沙沙的世外桃源'],
  stages: ['初相识', '等你回家', '形影相随', '小小默契', '有礼相赠', '一生挚友'],
  milestones: ['会主动迎接你', '会跟着沙沙散步', '学会专属动作', '送来一份珍藏', '留下专属回忆和金花印记'],
  pets: {
    dog: {
      name: '旺财', play: '摇尾巴', act: 'wag', trick: '转个圈', pose: 'roll',
      wish: '旺财叼着尾巴追了半天，陪它玩一会儿吧。',
      hello: '听见你的脚步啦，汪！', reply: '我把今天最开心的摇尾巴留给你了！',
      story: '旺财能从一百种脚步声里听出沙沙的那一种。还没推开门，尾巴就先摇起来了。',
    },
    cat: {
      name: '小猫', play: '眨眨眼', act: 'blink', trick: '翻肚皮', pose: 'roll',
      wish: '小猫趴在石头上，替我和它眨眨眼好吗？',
      hello: '喵，给你留了半块暖石头。', reply: '呼噜噜，再摸一下嘛。',
      story: '小猫把最暖的地方分给了沙沙。一个长长的午觉过去，手心里还留着呼噜声。',
    },
    panda: {
      name: '熊猫', play: '伸懒腰', act: 'stand', trick: '抱抱打滚', pose: 'roll',
      wish: '熊猫刚睡醒，我们一起伸个懒腰吧。',
      hello: '留了一根最脆的竹笋给你。', reply: '软乎乎的抱抱，接住啦！',
      story: '熊猫翻过草坡，怀里紧紧抱着一根小竹子。它把最嫩的那一头递给了沙沙。',
    },
    capybara: {
      name: '卡皮巴拉', play: '陪它发呆', act: 'tilt', trick: '一起打盹', pose: 'nap',
      wish: '今天也想和卡皮巴拉一起，什么都不想。',
      hello: '你来得刚好，云还没飘走。', reply: '不急，我们再看一朵云。',
      story: '从一朵云坐到满天星，卡皮巴拉没说话。沙沙一挪身子，它就挨得更近了一点。',
    },
    otter: {
      name: '水獭', play: '看它捧石头', act: 'hold', trick: '河畔小跳', pose: 'splash',
      wish: '水獭藏了一颗漂亮石头，快去瞧瞧。',
      hello: '今天的第一朵水花送给你！', reply: '这颗圆石头，像不像小月亮？',
      story: '水獭把石头从左爪换到右爪，终于腾出一只小爪，轻轻握住了沙沙的手指。',
    },
  },
  wishes: {
    plot: '在花圃里留一点颜色，等明天再来看它吧。',
    tree: '去看看银杏吧，树下有好多事可以一起做。',
    explore: '河岸又有新发现了，陪我去玩一次吧。',
    visit: '有点想念柳随风，替我捎句话吧。',
    swing: '风正好，陪我去柳树下荡秋千吧。',
    'milk-tea': '想喝一口茉莉奶白，陪我在树下歇歇吧。',
    fireworks: '想和你一起看一场烟花。',
    dogfood: '旺财一直盯着小碗，给它一份狗粮吧。',
    dig: '草地里好像有什么在发光，挖一次宝看看吧。',
  },
  project: '想在河边的柳树下挂一架秋千。等风来了，你推我一下，好吗？',
  prepare: '把树下的落枝磨成木板，再用岸边的草编好绳。可以分头做，也可以一个人慢慢来。',
  ready: '坐上木板，把脚抬高一点，让风从鞋底溜过去。',
  growth: '后院升到 2 级，绳结会开花。3 级有小鸟来歇脚，6 级树枝上会挂起一盏小灯。',
  today: '大家一起完成，奖励自动入账。每天北京时间零点换新心愿，秋千的进度会保留。',
  petHelp: '轻点院里的伙伴也能抚摸，长按或聚焦后按 ↓ 可查看详情。给旺财喂狗粮也算一次抚摸。',
  replies: {
    plot: '明天要来看看小花呀。',
    tree: '树叶在说谢谢你呢。',
    explore: '这一季的河岸，我会记很久。',
    visit: '他还记得上次的事！',
    dig: '原来小院的泥土里藏着惊喜！',
    dogfood: '你看，旺财把小碗舔得好干净。',
    'milk-tea': '好香呀，第一口分给你。',
    fireworks: '刚才那一朵，像不像银杏开了花？',
    swing: '再高一点，我好像碰到云啦！',
    pet: '有你陪它，它今天好开心。',
  },
  built: '今天，柳树下有了我们的第一架秋千。',
  ride: '你轻轻一推，我就碰到了柳树梢的风。',
  shade: '我来陪沙沙乘凉啦。',
  home: '窝里好暖和，捧着小石头睡一会儿。',
  found: '闻到啦！宝贝就在这里，汪！',
  seasons: ['冬日', '春日', '夏日', '秋日'],
};

export const STORY_COPY = {
  wukong: [
    '树果滚到石桌边，客人接住一颗，笑着把一粒桃核藏进了沙沙手里。',
    '两人一起松了土。那粒从远方带来的种子，在窗边悄悄冒出两片小叶。',
  ],
  daiyu: [
    '黛玉把花别在鬓边，捡起一片叶子，说下次来要借它写首小诗。',
    '「风留一叶书中睡，月照双人树下归。」她把诗笺压在石子下面。',
  ],
  guanyu: [
    '茶汤正温。关羽在树下坐了许久，说下回要替小院刻一面护符。',
    '旧铜钱嵌进了小小的守护摆件。风从院门吹过，铜钱轻轻响了一声。',
  ],
  'liu-suifeng': [
    '沙沙把压平的金叶夹进书里。他把书签翻了个面，背后写着「下回见」。',
    '树影慢慢移过石阶。第二串脚步声响起时，沙沙没有回头就笑了。',
    '两个人沿着河走了好远。回来时，他特意放慢脚步，让两排脚印并齐。',
    '第一朵烟花像银杏叶，第二朵像一把伞。最后一朵开的时候，他们正看着彼此。',
    '锅里咕嘟咕嘟冒着热气。沙沙把最后一块喜欢吃的夹给他，碗里却多了一块一样的。',
    '风把秋千推得很高。沙沙说，等荡回来时，就一起做个能躲雨的地方。',
    '木屋最后一颗钉子敲下去，屋檐下刚好能坐两个人。以后下雨也有地方等你啦。',
  ],
};
// 小院营造：设施名称、装饰名称与说明。服务端结算提示也读这里的名字。
export const ESTATE_COPY = {
  upgrades: {
    farm: { name: '菜圃梯田', effect: '作物成熟时间' },
    ranch: { name: '牧场围栏', effect: '产物产出时间' },
  },
  decor: {
    'street-lamp': { name: '暖光路灯', caption: '入夜自动亮起，把石径照得暖暖的。' },
    'stone-lantern': { name: '石灯笼', caption: '从河边捡来的青石凿成，灯芯是一小截蜡烛。' },
    'flowerbed': { name: '木框花坛', caption: '四季换着开，冬天会覆上一层薄雪。' },
    'bench': { name: '柳木长椅', caption: '坐在树下听风铃，抬头就是金黄的树冠。' },
    'mailbox': { name: '绿色邮筒', caption: '偶尔会有远方寄来的明信片。' },
    'pinwheel': { name: '彩色风车', caption: '河风一吹就转个不停。' },
    'birdbath': { name: '鸟浴盆', caption: '院里的麻雀有了自己的小池子。' },
    'telescope': { name: '观星望远镜', caption: '天气好的夜里，能看见河对岸的灯火。' },
    'bonsai': { name: '金色盆景', caption: '一株袖珍银杏，秋来比大树先黄。' },
    'koi-pond': { name: '锦鲤池', caption: '几尾小锦鲤在睡莲下慢慢游。' },
    'fountain': { name: '喷水雕塑', caption: '水花一刻不停地落在石盆里，入夜会亮起水灯。' },
    'gazebo': { name: '竹影凉亭', caption: '遮风挡雨的小亭子，柳随风喜欢在这里喝茶。' },
    'pool': { name: '小游泳池', caption: '夏天沙沙和动物们泡在里头，水花四溅。' },
  },
};
export const RIVER_COPY = {
  iceDraw: '用指尖写字或画画，也可以点一下印上雪花。',
  snow: '拂去雪堆，找到埋在下面的小宝物。',
  skate: '沿着冰面亮起的星星，带水獭滑到对岸。',
  curling: '调整力度，让冰壶停在圆心附近。',
  snowman: '挑一顶帽子、一条围巾，再给它一根胡萝卜。',
  willow: '风从柳梢吹过，接住三团白白的柳絮。',
  frog: '喂蝌蚪吃水草，看它慢慢长出前后腿。',
  wreath: '挑三朵花，编成自己的春日花环。',
  bottle: '轻轻拨开水草，找找远方漂来的小瓶子。',
  boat: '把一句话折进纸船里。它只在这次放流时出现。',
  firefly: '把四点萤光引进小灯里。',
  shrimp: '看准河虾的位置，收网三次。',
  splash: '依次点亮三圈水波，和水獭一起拍水花。',
  leaves: '找到扇形、掌形和心形三片叶子。',
  drift: '选一片喜欢的叶子，送它顺水远行。',
  nuts: '松鼠把坚果藏在落叶下面了。',
  sky: '拨开云朵，找齐三颗藏在云里的星星。',
  house: '从树屋的窗边，依次摘下三颗星星。',
};
