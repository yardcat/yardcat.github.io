/* 檐下 · 小屋规则核心（无 DOM 依赖，可在浏览器与 Node 中运行） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CozyCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var MINUTES_PER_SECOND = 1;

  var WEATHER_ORDER = ['rain', 'heavy_rain', 'thunder', 'snow', 'blizzard', 'clear_night', 'morning'];

  var SCENERY_ORDER = ['forest', 'ocean', 'clouds', 'cosmos'];

  var SCENERIES = {
    forest: { id: 'forest', label: '森林', fullLabel: '幽深森林', desc: '针叶松林、山谷微雾与远方暖灯', icon: '🌲' },
    ocean: { id: 'ocean', label: '海边', fullLabel: '辽阔海边', desc: '碎银海面、近岸浪花与远方灯塔', icon: '🌊' },
    clouds: { id: 'clouds', label: '云海', fullLabel: '万米云海', desc: '绵延翻涌的云层、远方雪峰与轻风', icon: '☁️' },
    cosmos: { id: 'cosmos', label: '宇宙', fullLabel: '浩瀚宇宙', desc: '静谧深空星河、冰环行星与流星', icon: '🌌' }
  };

  var SCENERY_LINES = {
    ocean: [
      '潮水一遍遍推上岸又轻轻退去，远处岬角的灯塔不紧不慢地转着暖光。',
      '整片海面在窗外铺开，浪花在玻璃下面拍碎成淡淡的银白。',
      '不用急着去任何地方，就坐在炉火旁，把一整晚的海浪慢慢听完。',
      '海风从遥远的水面吹过来，屋里只剩柴火噼啪和潮汐平稳的呼吸。'
    ],
    clouds: [
      '窗外是望不到尽头的柔软云海，仿佛整间木屋都轻轻浮在半空里。',
      '翻涌的白云从窗台下方缓缓流过，远方的雪峰只露出安静的一角。',
      '尘世的喧嚣都被隔在万米云层之下，这里只剩高空微风与暖灯。',
      '云海像一层永远不会散去的棉被，把今夜和疲惫都温柔地托住了。'
    ],
    cosmos: [
      '巨大的冰环行星静静悬在窗外，整条银河像一条无声流淌的细沙。',
      '在几万光年之外的寂静深空里，这间亮着炉火的小木屋正把你稳稳护住。',
      '一颗流星悄悄滑过深空，时间在星海面前慢得几乎停了下来。',
      '窗外是浩瀚宇宙，屋里是暖炉、毛毯和呼噜着的小猫，世界刚好够大也够小。'
    ]
  };

  var WEATHER = {
    rain: { id: 'rain', label: '小雨', verb: '听雨', desc: '细密的雨丝，水珠缓缓划过玻璃', group: 'rain' },
    heavy_rain: { id: 'heavy_rain', label: '大雨', verb: '听大雨', desc: '远处山林被雨雾笼罩，玻璃上淌出水流', group: 'rain' },
    thunder: { id: 'thunder', label: '雷雨', verb: '听雷雨', desc: '偶有闪电照亮整个房间，几秒后传来闷雷', group: 'rain' },
    snow: { id: 'snow', label: '小雪', verb: '看雪', desc: '雪花缓慢飘落，远处村庄亮着暖黄色的灯', group: 'snow' },
    blizzard: { id: 'blizzard', label: '暴雪', verb: '看暴雪', desc: '狂风卷着雪花，窗台逐渐积起厚雪', group: 'snow' },
    clear_night: { id: 'clear_night', label: '晴夜', verb: '看星空', desc: '星空与弯月静静悬着，偶尔划过流星', group: 'clear' },
    morning: { id: 'morning', label: '清晨', verb: '沐晨光', desc: '阳光穿过窗户，在床和地板上洒下光斑', group: 'morning' }
  };

  var TV_CHANNELS = [
    null,
    { id: 1, name: '海边日落', title: '海边日落频道', caption: '晚风把海浪推上沙滩，落日慢慢沉进金色水面', glow: [255, 168, 92] },
    { id: 2, name: '自然风景', title: '自然风景频道', caption: '微风拂过青翠山谷，远处溪水静静流淌', glow: [130, 198, 152] },
    { id: 3, name: '水族馆', title: '深蓝水族馆', caption: '热带鱼穿过柔和的水光，气泡慢慢升起', glow: [96, 178, 232] },
    { id: 4, name: '猫咪频道', title: '猫咪观察频道', caption: '小猫的日常：打盹、舔毛与纸箱的一百种睡法', glow: [255, 196, 162] },
    { id: 5, name: '壁炉频道', title: '慢燃壁炉频道', caption: '慢慢烧，今晚不赶时间', glow: [255, 146, 72] },
    { id: 6, name: '怀旧动画', title: '怀旧动画《夜班电车》', caption: '“去一个灯还亮着的地方。”', glow: [224, 184, 134] },
    { id: 7, name: '深夜电台', title: 'FM 98.6 · 檐下夜话', caption: '今晚的电波很温柔，陪你把思绪放轻', glow: [176, 152, 224] },
    { id: 8, name: '本地视频', title: '本地视频播放', caption: '挑一段喜欢的视频，留在小屋的屏幕里放', glow: [188, 198, 222] }
  ];

  var CAT_SPOTS = ['bed', 'window', 'fire', 'rug'];
  var CAT_STATES = ['sleep', 'wake', 'watch_rain', 'watch_snow', 'warm_fire', 'cozy_bed', 'petted', 'scared'];

  var TASKS = [
    { id: 'listen', label: '听一听窗外的声音' },
    { id: 'log', label: '给壁炉添一根柴' },
    { id: 'blanket', label: '把自己裹进毛毯里' },
    { id: 'tea', label: '喝一杯刚泡好的热茶' },
    { id: 'cat', label: '摸摸小猫，听它呼噜' },
    { id: 'tv', label: '打开电视，看一小会儿' },
    { id: 'read', label: '读一页书，让心慢下来' },
    { id: 'sleep', label: '到床上好好休息' }
  ];
  var TASK_LABEL = {};
  TASKS.forEach(function (t) { TASK_LABEL[t.id] = t.label; });

  var QUOTES = [
    '雨不会一直下，但今晚可以一直听。',
    '把肩膀放下来，柔软的床和毛毯会接住你。',
    '你不必急着变好，先把自己烘暖。',
    '猫在炉边睡着了，世界就暂时没有急事。',
    '有些夜晚不需要答案，只需要一盏暖黄的灯。',
    '慢一点也没关系，雪也是这样落下来的。',
    '允许自己什么都不做，也是一种好好生活。',
    '门关上了，外面的风雨就只是风景。',
    '外面的世界再冷，这里也永远温暖。',
    '不用赶路的时候，连窗上的水雾都很温柔。'
  ];

  var WINDOW_LINES = {
    rain: [
      '细雨轻敲在玻璃上，像有人在远处慢慢翻书。',
      '水珠顺着玻璃滑落，把远处的微光拉成温柔的线条。',
      '雨声把外面的世界洗得很远，只留下窗边这一小块安静。',
      '你听见雨落在树叶与屋檐上，也落在终于放松下来的肩膀上。'
    ],
    heavy_rain: [
      '大雨织起白茫茫的雨雾，山林都藏进一片温润的蓝灰色里。',
      '水流顺着玻璃窗连成一道道亮晶晶的溪线，屋里却干爽又温暖。',
      '窗外雨势越大，越觉得这间木屋把你护得严严实实。',
      '听着绵密的大雨声，心里的杂音反倒一点一点沉下去了。'
    ],
    thunder: [
      '远天掠过一道白光，几秒后沉沉的闷雷从山谷那边滚过来。',
      '闪电照亮了窗外的松林，也照见屋里暖融融的炉火与毛毯。',
      '雷雨夜最适合关上灯，窝在被子里听外面的雷声由近到远。',
      '小猫往床上缩了缩，外头再大风雷，门窗都替你们挡着呢。'
    ],
    snow: [
      '雪落下来的时候没有声音，山林像被盖上了一层厚厚的棉被。',
      '远处小村庄亮着零星的暖黄灯火，跟屋里的壁炉遥遥相望。',
      '一片雪花贴在玻璃上，停了一小会儿，才化成一颗亮晶晶的水珠。',
      '你听见的只有柴火轻响、猫咪呼噜，和雪把夜晚慢慢垫厚的声音。'
    ],
    blizzard: [
      '狂风卷着大片雪花斜斜掠过窗前，窗台上的积雪越来越厚了。',
      '外头寒风呼啸，屋里却只有炉火噼啪和毛毯的柔软温度。',
      '暴雪把山林与尘世都隔在了玻璃外面，今晚哪里也不必去。',
      '越是风雪交加的夜晚，这间小屋就越像一座永远不会熄灯的灯塔。'
    ],
    clear_night: [
      '云散开了，深蓝夜空挂着清亮的弯月和眨眼的星群。',
      '刚刚是不是有一颗流星划过山脊？许个慢慢变好的心愿吧。',
      '晴朗的深夜安静极了，连松林的轮廓都镀着一层温柔月色。',
      '不需要说话，就看着星星一点点挪过窗框，也觉得很安心。'
    ],
    morning: [
      '柔和的晨光穿过玻璃，在床尾和木地板上留下暖洋洋的光斑。',
      '山林披着淡金色的薄雾，新的一天不慌不忙地开始了。',
      '阳光落在毛毯上，仿佛连空气里都有晒过太阳的暖香。',
      '清晨的小屋清亮又安静，想赖床的话，再多待一会儿也没关系。'
    ]
  };

  var CAT_LINES = [
    '呼噜……呼噜……',
    '（它眯起眼睛，尾巴尖轻轻晃了晃）',
    '再摸一下，就一下。',
    '狸花猫把毛茸茸的脑袋往你手心里蹭了蹭。',
    '呼噜声像一台贴在耳边的小暖炉。',
    '它翻了个身，把软乎乎的白肚皮留给你。',
    '今晚不用想别的事，归我管了。',
    '（小猫打了个小小的哈欠，又安心地合上眼）'
  ];

  var CALM_TITLES = [
    { min: 100, label: '被好好接住' },
    { min: 75, label: '心已经落稳' },
    { min: 50, label: '暖意正在升起' },
    { min: 30, label: '慢慢坐下来' },
    { min: 0, label: '刚刚推门进来' }
  ];

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function num(v, fallback) {
    if (v === null || v === '' || typeof v === 'boolean' || typeof v === 'undefined') return fallback;
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function boolFlag(v) { return v === true || v === 1; }
  function normMinutes(m) {
    m = Number(m);
    if (!Number.isFinite(m)) return 0;
    m = m % 1440;
    return m < 0 ? m + 1440 : m;
  }

  function emptyTasks() {
    var t = {};
    TASKS.forEach(function (x) { t[x.id] = false; });
    return t;
  }
  function emptyMilestones() { return { 25: false, 50: false, 75: false }; }
  function emptyStats() {
    return { logs: 0, pets: 0, teas: 0, listens: 0, nights: 0, naps: 0, channels: 0, books: 0 };
  }

  function createState(overrides) {
    var o = overrides || {};
    var s = {
      v: VERSION,
      day: 1,
      minutes: 1230,
      scenery: 'forest',
      weather: 'rain',
      fire: 62,
      eternalFire: false,
      carefree: false,
      warmth: 68,
      calm: 26,
      energy: 74,
      blanket: false,
      curtainOpen: true,
      windowOpen: false,
      lampOn: true,
      bedView: false,
      tvOn: false,
      tvChannel: 0,
      tvWatch: 0,
      tvWatchToday: 0,
      tvCalmToday: 0,
      musicOn: false,
      musicCalmToday: 0,
      musicStartsToday: 0,
      kettleHeat: 48,
      tea: 0,
      teaWarmth: 0,
      snowDepth: 0.35,
      catState: 'sleep',
      catSpot: 'bed',
      listenCooldown: 0,
      petCooldown: 0,
      readCooldown: 0,
      petsToday: 0,
      logsToday: 0,
      teasToday: 0,
      listensToday: 0,
      blanketWrapsToday: 0,
      readsToday: 0,
      tasks: emptyTasks(),
      tasksAllDone: false,
      calmFullShown: false,
      milestones: emptyMilestones(),
      quoteIndex: 0,
      stats: emptyStats(),
      t: 0
    };

    Object.keys(o).forEach(function (k) {
      if (k === 'tasks' || k === 'stats' || k === 'milestones') return;
      if (k in s && k !== 'v') s[k] = o[k];
    });
    if (o.tasks) Object.keys(o.tasks).forEach(function (k) { if (k in s.tasks) s.tasks[k] = boolFlag(o.tasks[k]); });
    if (o.stats) Object.keys(o.stats).forEach(function (k) { if (k in s.stats) s.stats[k] = Math.max(0, Math.floor(num(o.stats[k], 0))); });
    if (o.milestones) Object.keys(o.milestones).forEach(function (k) { if (k in s.milestones) s.milestones[k] = boolFlag(o.milestones[k]); });

    s.day = Math.max(1, Math.floor(num(s.day, 1)));
    s.minutes = normMinutes(s.minutes);
    if (!SCENERIES[s.scenery]) s.scenery = 'forest';
    if (!WEATHER[s.weather]) s.weather = 'rain';
    ['fire', 'warmth', 'calm', 'energy', 'kettleHeat', 'tvCalmToday', 'musicCalmToday'].forEach(function (k) {
      s[k] = clamp(num(s[k], 0), 0, 100);
    });
    s.snowDepth = clamp(num(s.snowDepth, s.weather === 'snow' || s.weather === 'blizzard' ? 0.35 : 0), 0, 1);
    s.tvWatch = Math.max(0, num(s.tvWatch, 0));
    s.tvWatchToday = Math.max(0, num(s.tvWatchToday, 0));
    s.teaWarmth = Math.max(0, num(s.teaWarmth, 0));
    s.listenCooldown = Math.max(0, num(s.listenCooldown, 0));
    s.petCooldown = Math.max(0, num(s.petCooldown, 0));
    s.readCooldown = Math.max(0, num(s.readCooldown, 0));
    s.tea = clamp(Math.floor(num(s.tea, 0)), 0, 1);
    s.tvChannel = clamp(Math.floor(num(s.tvChannel, 0)), 0, TV_CHANNELS.length - 1);
    s.tvOn = boolFlag(s.tvOn);
    if (s.tvOn && s.tvChannel === 0) s.tvChannel = 1;
    if (!s.tvOn) s.tvChannel = 0;
    s.blanket = boolFlag(s.blanket);
    s.curtainOpen = s.curtainOpen !== false;
    s.windowOpen = boolFlag(s.windowOpen) && s.curtainOpen;
    s.lampOn = s.lampOn !== false;
    s.eternalFire = boolFlag(s.eternalFire);
    s.carefree = boolFlag(s.carefree);
    s.bedView = boolFlag(s.bedView);
    s.musicOn = boolFlag(s.musicOn);
    s.tasksAllDone = boolFlag(s.tasksAllDone);
    s.calmFullShown = boolFlag(s.calmFullShown);
    s.quoteIndex = Math.max(0, Math.floor(num(s.quoteIndex, 0)));
    if (CAT_STATES.indexOf(s.catState) < 0) s.catState = 'sleep';
    if (CAT_SPOTS.indexOf(s.catSpot) < 0) s.catSpot = 'bed';
    ['petsToday', 'logsToday', 'teasToday', 'listensToday', 'blanketWrapsToday', 'readsToday', 'musicStartsToday'].forEach(function (k) {
      s[k] = Math.max(0, Math.floor(num(s[k], 0)));
    });
    s.t = Math.max(0, num(s.t, 0));
    if (s.calm >= 100) s.calmFullShown = true;
    return s;
  }

  function getPhase(minutes) {
    var m = normMinutes(minutes);
    if (m >= 300 && m < 480) return 'morning';
    if (m >= 480 && m < 1020) return 'day';
    if (m >= 1020 && m < 1200) return 'dusk';
    return 'night';
  }

  function formatClock(minutes) {
    var m = Math.floor(normMinutes(minutes));
    var h = Math.floor(m / 60);
    var mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function calmTitle(calm) {
    for (var i = 0; i < CALM_TITLES.length; i++) if (calm >= CALM_TITLES[i].min) return CALM_TITLES[i].label;
    return CALM_TITLES[CALM_TITLES.length - 1].label;
  }

  function addCalm(s, amount, events) {
    if (!(amount > 0)) return;
    var before = s.calm;
    s.calm = clamp(s.calm + amount, 0, 100);
    [25, 50, 75].forEach(function (m) {
      if (before < m && s.calm >= m && !s.milestones[m]) {
        s.milestones[m] = true;
        events.push({ type: 'milestone', value: m });
      }
    });
    if (before < 100 && s.calm >= 100 && !s.calmFullShown) {
      s.calmFullShown = true;
      events.push({ type: 'calmFull' });
    }
  }

  function completeTask(s, id, events) {
    if (s.tasks[id]) return false;
    s.tasks[id] = true;
    events.push({ type: 'task', id: id, label: TASK_LABEL[id] });
    addCalm(s, 2, events);
    if (!s.tasksAllDone && TASKS.every(function (t) { return s.tasks[t.id]; })) {
      s.tasksAllDone = true;
      addCalm(s, 4, events);
      events.push({ type: 'allTasks' });
    }
    return true;
  }

  function resetDaily(s) {
    s.petsToday = 0;
    s.logsToday = 0;
    s.teasToday = 0;
    s.listensToday = 0;
    s.blanketWrapsToday = 0;
    s.readsToday = 0;
    s.musicStartsToday = 0;
    s.tvWatch = 0;
    s.tvWatchToday = 0;
    s.tvCalmToday = 0;
    s.musicCalmToday = 0;
    s.tasks = emptyTasks();
    s.tasksAllDone = false;
    s.milestones = emptyMilestones();
    s.calmFullShown = s.calm >= 100;
    s.listenCooldown = 0;
    s.petCooldown = 0;
    s.readCooldown = 0;
  }

  function advanceClock(s, deltaMinutes) {
    var total = s.minutes + deltaMinutes;
    var days = Math.floor(total / 1440);
    s.day += days;
    s.minutes = total - days * 1440;
  }

  /* ---------- 每帧推进 ---------- */
  function tick(s, dt) {
    var events = [];
    dt = Number(dt);
    if (!Number.isFinite(dt) || dt <= 0) return events;
    dt = Math.min(dt, 3600);
    s.t += dt;

    s.listenCooldown = Math.max(0, s.listenCooldown - dt);
    s.petCooldown = Math.max(0, s.petCooldown - dt);
    s.readCooldown = Math.max(0, s.readCooldown - dt);
    s.teaWarmth = Math.max(0, s.teaWarmth - dt);

    // 壁炉：永久燃烧模式保持恒暖火势，否则缓缓燃尽为暗红炭火
    if (s.eternalFire) {
      if (s.fire < 74) s.fire = Math.min(74, s.fire + 2.4 * dt);
      else if (s.fire > 78) s.fire = Math.max(76, s.fire - 0.14 * dt);
    } else {
      s.fire = clamp(s.fire - 0.2 * dt, 0, 100);
    }

    // 窗台积雪随天气自然增减
    if (s.weather === 'blizzard') s.snowDepth = clamp(s.snowDepth + 0.025 * dt, 0, 1);
    else if (s.weather === 'snow') s.snowDepth = clamp(s.snowDepth + 0.008 * dt, 0, 0.85);
    else if (s.weather === 'morning') s.snowDepth = clamp(s.snowDepth - 0.018 * dt, 0, 1);
    else if (WEATHER[s.weather] && WEATHER[s.weather].group === 'rain') s.snowDepth = clamp(s.snowDepth - 0.03 * dt, 0, 1);

    if (s.fire > 18) {
      if (s.kettleHeat < 100) {
        s.kettleHeat = Math.min(100, s.kettleHeat + 7 * dt);
        if (s.kettleHeat >= 100) events.push({ type: 'kettleReady' });
      }
    } else if (s.kettleHeat < 100) {
      s.kettleHeat = Math.max(0, s.kettleHeat - 2.5 * dt);
    }

    var target = 18 + s.fire * 0.58 + (s.blanket ? 14 : 0) + (s.teaWarmth > 0 ? 7 : 0) - (s.windowOpen ? 6 : 0);
    s.warmth = clamp(s.warmth + (target - s.warmth) * Math.min(1, dt * 0.12), 0, 100);

    if (!s.carefree) {
      s.energy = clamp(s.energy - 0.03 * dt, 0, 100);
      if (s.warmth < 40) s.calm = clamp(s.calm - 0.04 * dt, 0, 100);
    } else {
      s.energy = Math.max(s.energy, 76);
    }

    if (s.tvOn) {
      s.tvWatch += dt;
      s.tvWatchToday += dt;
      if (!s.tasks.tv && s.tvWatchToday >= 12) completeTask(s, 'tv', events);
      if (s.tvCalmToday < 10) {
        var tvGain = Math.min(0.04 * dt, 10 - s.tvCalmToday);
        s.tvCalmToday += tvGain;
        addCalm(s, tvGain, events);
      }
    }
    if (s.musicOn && s.musicCalmToday < 6) {
      var musicGain = Math.min(0.025 * dt, 6 - s.musicCalmToday);
      s.musicCalmToday += musicGain;
      addCalm(s, musicGain, events);
    }

    advanceClock(s, dt * MINUTES_PER_SECOND);
    return events;
  }

  /* ---------- 壁炉 ---------- */
  function addLog(s) {
    var events = [];
    if (s.fire >= 96) {
      events.push({ type: 'toast', text: '炉火已经很旺了，让它慢慢烧一会儿吧。' });
      return events;
    }
    s.fire = Math.min(100, s.fire + 24);
    s.logsToday++;
    s.stats.logs++;
    events.push({ type: 'log', fire: s.fire });
    addCalm(s, s.logsToday <= 6 ? 1.2 : 0.4, events);
    completeTask(s, 'log', events);
    return events;
  }

  function toggleEternalFire(s, force) {
    s.eternalFire = typeof force === 'boolean' ? force : !s.eternalFire;
    if (s.eternalFire && s.fire < 72) s.fire = 72;
    return [{ type: 'eternalFire', on: s.eternalFire }];
  }

  function toggleCarefree(s, force) {
    s.carefree = typeof force === 'boolean' ? force : !s.carefree;
    if (s.carefree) {
      s.eternalFire = true;
      if (s.fire < 72) s.fire = 72;
    }
    return [{ type: 'carefree', on: s.carefree }];
  }

  /* ---------- 毛毯 ---------- */
  function toggleBlanket(s, force) {
    var events = [];
    s.blanket = typeof force === 'boolean' ? force : !s.blanket;
    events.push({ type: 'blanket', wrapped: s.blanket });
    if (s.blanket) {
      s.warmth = clamp(s.warmth + 3, 0, 100);
      s.blanketWrapsToday++;
      addCalm(s, s.blanketWrapsToday === 1 ? 3 : 0.6, events);
      completeTask(s, 'blanket', events);
    }
    return events;
  }

  /* ---------- 窗边、窗帘与灯光 ---------- */
  function setScenery(s, scenery) {
    if (!SCENERIES[scenery]) return [{ type: 'toast', text: '窗外目前可以切往森林、海边、云海和宇宙。' }];
    if (s.scenery === scenery) return [];
    s.scenery = scenery;
    s.curtainOpen = true;
    return [{ type: 'scenery', scenery: scenery }];
  }

  function setWeather(s, weather) {
    if (!WEATHER[weather]) return [{ type: 'toast', text: '窗外只有这几种温柔的天气。' }];
    if (s.weather === weather) return [];
    s.weather = weather;
    s.curtainOpen = true;
    if (weather === 'snow') s.snowDepth = Math.max(s.snowDepth, 0.35);
    else if (weather === 'blizzard') s.snowDepth = Math.max(s.snowDepth, 0.55);
    else if (weather === 'morning' || weather === 'rain' || weather === 'heavy_rain' || weather === 'thunder') {
      s.snowDepth = Math.min(s.snowDepth, 0.15);
    }
    return [{ type: 'weather', weather: weather }];
  }

  function toggleCurtain(s, force) {
    s.curtainOpen = typeof force === 'boolean' ? force : !s.curtainOpen;
    if (!s.curtainOpen) s.windowOpen = false;
    return [{ type: 'curtain', open: s.curtainOpen }];
  }

  function toggleWindowOpen(s, force) {
    s.windowOpen = typeof force === 'boolean' ? force : !s.windowOpen;
    if (s.windowOpen) s.curtainOpen = true;
    return [{ type: 'windowOpen', open: s.windowOpen }];
  }

  function toggleLamp(s, force) {
    s.lampOn = typeof force === 'boolean' ? force : !s.lampOn;
    return [{ type: 'lamp', on: s.lampOn }];
  }

  function toggleBedView(s, force) {
    s.bedView = typeof force === 'boolean' ? force : !s.bedView;
    return [{ type: 'bedView', on: s.bedView }];
  }

  function setCatBehavior(s, catState, catSpot) {
    if (CAT_STATES.indexOf(catState) >= 0) s.catState = catState;
    if (CAT_SPOTS.indexOf(catSpot) >= 0) s.catSpot = catSpot;
    return [{ type: 'catState', state: s.catState, spot: s.catSpot }];
  }

  function listenWindow(s) {
    if (s.listenCooldown > 0) {
      return [{ type: 'toast', text: '再安静地听一会儿，让窗外的声音慢慢落下来。' }];
    }
    var events = [];
    s.listenCooldown = 8;
    s.listensToday++;
    s.stats.listens++;
    var lines = (s.scenery !== 'forest' && SCENERY_LINES[s.scenery])
      ? SCENERY_LINES[s.scenery]
      : (WINDOW_LINES[s.weather] || WINDOW_LINES.rain);
    var lineIndex = (s.listensToday - 1) % lines.length;
    var gain = s.listensToday === 1 ? 6 : 2;
    events.push({ type: 'listen', weather: s.weather, scenery: s.scenery, lineIndex: lineIndex, line: lines[lineIndex], gain: gain });
    addCalm(s, gain, events);
    completeTask(s, 'listen', events);
    return events;
  }

  /* ---------- 小猫 ---------- */
  function petCat(s) {
    if (s.petCooldown > 0) {
      return [{ type: 'toast', text: '小猫正眯着眼享受呢，等一小下再摸。' }];
    }
    var events = [];
    s.petCooldown = 1.2;
    s.petsToday++;
    s.stats.pets++;
    s.catState = 'petted';
    var gain = s.petsToday === 1 ? 4 : (s.petsToday <= 6 ? 2.5 : 1.5);
    var lineIndex = (s.petsToday - 1) % CAT_LINES.length;
    var mood = Math.min(5, 1 + Math.floor((s.petsToday - 1) / 2));
    events.push({ type: 'pet', gain: gain, count: s.stats.pets, lineIndex: lineIndex, mood: mood });
    addCalm(s, gain, events);
    completeTask(s, 'cat', events);
    return events;
  }

  /* ---------- 水壶与热茶 ---------- */
  function clickKettle(s) {
    if (s.tea >= 1) return [{ type: 'toast', text: '刚泡好的那杯热茶还冒着气呢。' }];
    if (s.fire <= 18) return [{ type: 'toast', text: '炉火太小了，水壶只是温温的。先添一根柴吧。' }];
    if (s.kettleHeat < 100) return [{ type: 'toast', text: '热水正在壁炉旁慢慢烧热，再等一小会儿。' }];
    var events = [{ type: 'teaPoured' }];
    s.tea = 1;
    s.kettleHeat = 0;
    addCalm(s, 1.5, events);
    return events;
  }

  function drinkTea(s) {
    if (s.tea <= 0) {
      return [{ type: 'toast', text: '茶杯空了，等炉边的水烧开，再泡一杯热茶吧。' }];
    }
    var events = [];
    s.tea = 0;
    s.teaWarmth = 45;
    s.teasToday++;
    s.stats.teas++;
    s.warmth = clamp(s.warmth + 6, 0, 100);
    s.energy = clamp(s.energy + 3, 0, 100);
    var gain = s.teasToday === 1 ? 7 : 4;
    events.push({ type: 'teaDrunk', gain: gain });
    addCalm(s, gain, events);
    completeTask(s, 'tea', events);
    return events;
  }

  /* ---------- 电视 ---------- */
  function setTVChannel(s, ch) {
    var maxCh = TV_CHANNELS.length - 1;
    ch = Math.floor(num(ch, 0));
    var events = [];
    if (ch <= 0 || ch > maxCh) {
      s.tvOn = false;
      s.tvChannel = 0;
      events.push({ type: 'tv', on: false, channel: 0 });
      return events;
    }
    var wasOff = !s.tvOn;
    s.tvOn = true;
    s.tvChannel = ch;
    if (wasOff) {
      s.stats.channels++;
      addCalm(s, s.tasks.tv ? 0.5 : 2, events);
    }
    events.push({ type: 'tv', on: true, channel: ch });
    return events;
  }

  function cycleTV(s) {
    var maxCh = TV_CHANNELS.length - 1;
    if (!s.tvOn) return setTVChannel(s, 1);
    if (s.tvChannel < maxCh) return setTVChannel(s, s.tvChannel + 1);
    return setTVChannel(s, 0);
  }

  /* ---------- 读书 ---------- */
  function readBook(s) {
    if (s.readCooldown > 0) {
      return [{ type: 'toast', text: '书页还停在刚才那一行，先让那句话待一会儿。' }];
    }
    var events = [];
    s.readCooldown = 10;
    s.readsToday++;
    s.stats.books++;
    var idx = s.quoteIndex % QUOTES.length;
    s.quoteIndex = (idx + 1) % QUOTES.length;
    var gain = s.readsToday === 1 ? 5 : 2.5;
    events.push({ type: 'book', quoteIndex: idx, gain: gain });
    addCalm(s, gain, events);
    completeTask(s, 'read', events);
    return events;
  }

  /* ---------- 唱片机 / 背景音乐 ---------- */
  function toggleMusic(s, force) {
    var events = [];
    s.musicOn = typeof force === 'boolean' ? force : !s.musicOn;
    events.push({ type: 'music', on: s.musicOn });
    if (s.musicOn) {
      s.musicStartsToday++;
      addCalm(s, s.musicStartsToday === 1 ? 2 : 0.5, events);
    }
    return events;
  }

  /* ---------- 休息 ---------- */
  function nap(s, minutes) {
    minutes = Number(minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return [{ type: 'toast', text: '现在还不困，可以再坐一会儿。' }];
    }
    minutes = Math.min(minutes, 600);
    var events = [];
    var gain = 4;
    advanceClock(s, minutes);
    if (!s.eternalFire) s.fire = clamp(s.fire - minutes * 0.07, 6, 100);
    s.kettleHeat = Math.max(0, s.kettleHeat - minutes * 0.5);
    s.tea = 0;
    s.teaWarmth = 0;
    s.energy = clamp(s.energy + minutes * 0.18, 0, 100);
    s.tvOn = false;
    s.tvChannel = 0;
    s.blanket = false;
    s.listenCooldown = 0;
    s.petCooldown = 0;
    s.readCooldown = 0;
    s.stats.naps++;
    events.push({
      type: 'sleep', kind: 'nap', minutes: minutes, gain: gain,
      clock: formatClock(s.minutes), day: s.day, weather: s.weather
    });
    addCalm(s, gain, events);
    completeTask(s, 'sleep', events);
    return events;
  }

  function sleepUntilMorning(s) {
    var events = [];
    var prevWeather = s.weather;
    var nextWeather = (prevWeather === 'rain' || prevWeather === 'heavy_rain' || prevWeather === 'thunder') ? 'snow' : 'rain';
    var target = 420;
    var delta = s.minutes < target ? target - s.minutes : 1440 - s.minutes + target;
    advanceClock(s, delta);
    s.weather = nextWeather;
    s.curtainOpen = true;
    s.windowOpen = false;
    s.fire = s.eternalFire ? 74 : 24;
    s.warmth = 58;
    s.energy = 100;
    s.kettleHeat = 0;
    s.tea = 0;
    s.teaWarmth = 0;
    s.tvOn = false;
    s.tvChannel = 0;
    s.musicOn = false;
    s.blanket = false;
    resetDaily(s);
    s.stats.nights++;
    events.push({
      type: 'sleep', kind: 'morning', day: s.day, clock: '07:00', weather: nextWeather,
      prevWeather: prevWeather, gain: 5
    });
    addCalm(s, 5, events);
    return events;
  }

  function sleepToEvening(s) {
    if (getPhase(s.minutes) === 'night') {
      return [{ type: 'toast', text: '已经是晚上了，不用再等黄昏。' }];
    }
    var events = [];
    var target = 1140;
    var delta = (target - s.minutes + 1440) % 1440;
    advanceClock(s, delta);
    s.fire = s.eternalFire ? 74 : 52;
    s.warmth = 64;
    s.energy = 100;
    s.kettleHeat = 35;
    s.tea = 0;
    s.teaWarmth = 0;
    s.tvOn = false;
    s.tvChannel = 0;
    s.musicOn = false;
    s.blanket = false;
    resetDaily(s);
    events.push({
      type: 'sleep', kind: 'evening', day: s.day, clock: '19:00', weather: s.weather, gain: 5
    });
    addCalm(s, 5, events);
    return events;
  }

  /* ---------- 存档 ---------- */
  function toJSON(s) {
    return JSON.stringify(s);
  }

  function fromJSON(text) {
    if (typeof text !== 'string' || !text) return null;
    var raw;
    try { raw = JSON.parse(text); } catch (e) { return null; }
    if (!raw || typeof raw !== 'object' || raw.v !== VERSION) return null;
    var required = ['minutes', 'fire'];
    for (var i = 0; i < required.length; i++) {
      if (raw[required[i]] === null || raw[required[i]] === '' || typeof raw[required[i]] === 'boolean' || !Number.isFinite(Number(raw[required[i]]))) return null;
    }
    var defaults = createState();
    var s = createState();
    Object.keys(s).forEach(function (k) {
      if (k === 'v') return;
      if (k === 'tasks' || k === 'stats' || k === 'milestones') return;
      if (raw[k] === undefined) return;
      if (typeof s[k] === 'boolean') s[k] = boolFlag(raw[k]);
      else if (typeof s[k] === 'number') s[k] = num(raw[k], defaults[k]);
      else if (typeof s[k] === 'string') s[k] = String(raw[k]);
    });
    s.minutes = clamp(Math.floor(num(raw.minutes, defaults.minutes)), 0, 1439);
    s.day = Math.max(1, Math.floor(num(raw.day, 1)));
    s.scenery = SCENERIES[raw.scenery] ? raw.scenery : 'forest';
    s.weather = WEATHER[raw.weather] ? raw.weather : 'rain';
    ['fire', 'warmth', 'calm', 'energy', 'kettleHeat', 'tvCalmToday', 'musicCalmToday'].forEach(function (k) {
      s[k] = clamp(num(raw[k], defaults[k]), 0, 100);
    });
    s.snowDepth = clamp(num(raw.snowDepth, s.weather === 'snow' || s.weather === 'blizzard' ? 0.35 : 0), 0, 1);
    s.tvWatch = Math.max(0, num(raw.tvWatch, 0));
    s.tvWatchToday = Math.max(0, num(raw.tvWatchToday, 0));
    s.teaWarmth = Math.max(0, num(raw.teaWarmth, 0));
    s.listenCooldown = Math.max(0, num(raw.listenCooldown, 0));
    s.petCooldown = Math.max(0, num(raw.petCooldown, 0));
    s.readCooldown = Math.max(0, num(raw.readCooldown, 0));
    s.tea = clamp(Math.floor(num(raw.tea, 0)), 0, 1);
    s.tvOn = boolFlag(raw.tvOn);
    s.tvChannel = clamp(Math.floor(num(raw.tvChannel, s.tvOn ? 1 : 0)), 0, TV_CHANNELS.length - 1);
    if (s.tvOn && s.tvChannel === 0) s.tvChannel = 1;
    if (!s.tvOn) s.tvChannel = 0;
    s.curtainOpen = raw.curtainOpen !== false;
    s.windowOpen = boolFlag(raw.windowOpen) && s.curtainOpen;
    s.lampOn = raw.lampOn !== false;
    s.eternalFire = boolFlag(raw.eternalFire);
    s.carefree = boolFlag(raw.carefree);
    s.bedView = boolFlag(raw.bedView);
    s.blanket = boolFlag(raw.blanket);
    s.musicOn = boolFlag(raw.musicOn);
    if (CAT_STATES.indexOf(s.catState) < 0) s.catState = 'sleep';
    if (CAT_SPOTS.indexOf(s.catSpot) < 0) s.catSpot = 'bed';
    s.quoteIndex = Math.max(0, Math.floor(num(raw.quoteIndex, 0)));
    ['petsToday', 'logsToday', 'teasToday', 'listensToday', 'blanketWrapsToday', 'readsToday', 'musicStartsToday'].forEach(function (k) {
      s[k] = Math.max(0, Math.floor(num(raw[k], 0)));
    });
    s.t = Math.max(0, num(raw.t, 0));

    s.tasks = emptyTasks();
    if (raw.tasks && typeof raw.tasks === 'object') {
      Object.keys(s.tasks).forEach(function (k) { s.tasks[k] = boolFlag(raw.tasks[k]); });
    }
    s.tasksAllDone = boolFlag(raw.tasksAllDone);
    s.stats = emptyStats();
    if (raw.stats && typeof raw.stats === 'object') {
      Object.keys(s.stats).forEach(function (k) { s.stats[k] = Math.max(0, Math.floor(num(raw.stats[k], 0))); });
    }
    s.milestones = emptyMilestones();
    if (raw.milestones && typeof raw.milestones === 'object') {
      Object.keys(s.milestones).forEach(function (k) { s.milestones[k] = boolFlag(raw.milestones[k]); });
    }
    s.calmFullShown = boolFlag(raw.calmFullShown);
    if (s.calm >= 100) s.calmFullShown = true;
    return s;
  }

  return {
    VERSION: VERSION,
    MINUTES_PER_SECOND: MINUTES_PER_SECOND,
    SCENERY_ORDER: SCENERY_ORDER,
    SCENERIES: SCENERIES,
    SCENERY_LINES: SCENERY_LINES,
    WEATHER_ORDER: WEATHER_ORDER,
    WEATHER: WEATHER,
    TV_CHANNELS: TV_CHANNELS,
    CAT_SPOTS: CAT_SPOTS,
    CAT_STATES: CAT_STATES,
    TASKS: TASKS,
    TASK_LABEL: TASK_LABEL,
    QUOTES: QUOTES,
    WINDOW_LINES: WINDOW_LINES,
    CAT_LINES: CAT_LINES,
    createState: createState,
    tick: tick,
    addLog: addLog,
    toggleEternalFire: toggleEternalFire,
    toggleCarefree: toggleCarefree,
    toggleBlanket: toggleBlanket,
    setScenery: setScenery,
    setWeather: setWeather,
    toggleCurtain: toggleCurtain,
    toggleWindowOpen: toggleWindowOpen,
    toggleLamp: toggleLamp,
    toggleBedView: toggleBedView,
    setCatBehavior: setCatBehavior,
    listenWindow: listenWindow,
    petCat: petCat,
    clickKettle: clickKettle,
    drinkTea: drinkTea,
    setTVChannel: setTVChannel,
    cycleTV: cycleTV,
    readBook: readBook,
    toggleMusic: toggleMusic,
    nap: nap,
    sleepUntilMorning: sleepUntilMorning,
    sleepToEvening: sleepToEvening,
    getPhase: getPhase,
    formatClock: formatClock,
    calmTitle: calmTitle,
    toJSON: toJSON,
    fromJSON: fromJSON
  };
});
