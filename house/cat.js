/* 檐下 · 写实狸花猫行为状态机与多位置精灵动画 */
(function (global) {
  'use strict';

  // 精灵图 3x2 网格坐标（对应 cat-sprites.webp: 0=sleep, 1=wake, 2=watch, 3=paw, 4=petted, 5=scared）
  var POSE_MAP = {
    sleep: { col: 0, row: 0, anim: 'cat-anim-sleep', label: '在安稳打盹' },
    wake: { col: 1, row: 0, anim: 'cat-anim-wake', label: '刚睡醒伸个大懒腰' },
    watch_rain: { col: 2, row: 0, anim: 'cat-anim-rain', label: '蹲在巨幕窗台看窗外风景' },
    watch_snow: { col: 0, row: 1, anim: 'cat-anim-snow', label: '在窗台伸爪扑窗外飘雪' },
    warm_fire: { col: 0, row: 0, anim: 'cat-anim-fire', label: '在毛石壁炉旁蜷成一团烤火' },
    cozy_bed: { col: 1, row: 1, anim: 'cat-anim-cozy', label: '钻到床尾毛毯边撒娇' },
    petted: { col: 1, row: 1, anim: 'cat-anim-pet', label: '眯起眼睛呼噜呼噜' },
    scared: { col: 2, row: 1, anim: 'cat-anim-scared', label: '被雷声吓了一跳，躲到床上' }
  };

  // 1600x900 巨幕全景安全屋中写实狸花猫的 4 个精准站位（避开底部悬浮控制栏）
  var SPOTS = {
    bed: { x: 938, y: 526, w: 176, flip: false },
    window: { x: 526, y: 526, w: 146, flip: false },
    fire: { x: 256, y: 636, w: 158, flip: true },
    rug: { x: 640, y: 650, w: 164, flip: false }
  };

  function CozyCat(el, opts) {
    this.el = el;
    this.flipEl = el.querySelector('.cat-flip');
    this.spriteEl = el.querySelector('.cat-sprite');
    this.zzzEl = el.querySelector('.cat-zzz');
    this.purrEl = el.querySelector('.cat-purr');
    this.opts = opts || {};

    this.state = 'sleep';
    this.spot = 'bed';
    this.prevState = 'sleep';
    this.timer = 18 + Math.random() * 14;
    this.overrideTimer = 0;
    this.lastRainWatch = 0;

    this.applyVisual();
  }

  CozyCat.prototype.setInitial = function (catState, catSpot) {
    if (POSE_MAP[catState]) this.state = catState;
    if (SPOTS[catSpot]) this.spot = catSpot;
    this.applyVisual();
  };

  CozyCat.prototype.getAnchor = function () {
    var s = SPOTS[this.spot] || SPOTS.bed;
    return [s.x + s.w * 0.5, s.y + s.w * 0.35];
  };

  CozyCat.prototype.isNearUser = function () {
    return this.spot === 'bed' || this.state === 'cozy_bed' || this.state === 'petted';
  };

  CozyCat.prototype.isPurring = function () {
    return this.state === 'petted' || this.state === 'cozy_bed' || this.state === 'warm_fire' || this.state === 'sleep';
  };

  CozyCat.prototype.getStatusLabel = function () {
    return (POSE_MAP[this.state] && POSE_MAP[this.state].label) || '在屋里安静待着';
  };

  CozyCat.prototype.applyVisual = function () {
    var pose = POSE_MAP[this.state] || POSE_MAP.sleep;
    var spot = SPOTS[this.spot] || SPOTS.bed;
    var h = Math.round(spot.w * (260 / 320));

    this.el.style.left = spot.x + 'px';
    this.el.style.top = spot.y + 'px';
    this.el.style.width = spot.w + 'px';
    this.el.style.height = h + 'px';

    // 精灵图 3x2 background-position
    var px = pose.col === 0 ? '0%' : (pose.col === 1 ? '50%' : '100%');
    var py = pose.row === 0 ? '0%' : '100%';
    if (this.spriteEl) {
      this.spriteEl.style.backgroundPosition = px + ' ' + py;
    }
    if (this.flipEl) {
      this.flipEl.style.transform = spot.flip ? 'scaleX(-1)' : '';
    }

    this.el.className = 'cat-actor ' + pose.anim + ' spot-' + this.spot;
    if (this.zzzEl) this.zzzEl.hidden = !(this.state === 'sleep' || this.state === 'warm_fire');
    if (this.purrEl) this.purrEl.hidden = !(this.state === 'petted' || this.state === 'cozy_bed');
  };

  CozyCat.prototype.transition = function (nextState, nextSpot, duration) {
    if (!POSE_MAP[nextState]) return;
    this.state = nextState;
    if (nextSpot && SPOTS[nextSpot]) this.spot = nextSpot;
    if (duration) this.timer = duration;
    this.applyVisual();
    if (this.opts.onChange) this.opts.onChange(this.state, this.spot);
  };

  CozyCat.prototype.onPet = function () {
    if (this.state !== 'petted') this.prevState = this.state === 'scared' ? 'cozy_bed' : this.state;
    this.overrideTimer = 5.5;
    this.transition('petted', this.spot);
  };

  CozyCat.prototype.onThunder = function () {
    // 雷雨天被雷声惊醒，跑到床上躲起来
    this.overrideTimer = 9.5;
    this.transition('scared', 'bed');
    if (this.opts.onSpeak) this.opts.onSpeak('喵呜！（它被雷声惊醒，小跑躲到了床上）');
  };

  CozyCat.prototype.onBedToggle = function (inBed) {
    if (inBed && Math.random() < 0.78 && this.state !== 'scared') {
      this.overrideTimer = 0;
      this.transition('cozy_bed', 'bed', 32);
      if (this.opts.onSpeak) this.opts.onSpeak('狸花猫轻轻跳上床，蜷在你身边的厚毛毯上。');
    }
  };

  CozyCat.prototype.onWeatherChange = function (weather, scenery) {
    if (this.overrideTimer > 0) return;
    if (scenery && scenery !== 'forest' && Math.random() < 0.72) {
      this.transition('watch_rain', 'window', 30);
      return;
    }
    if ((weather === 'snow' || weather === 'blizzard') && Math.random() < 0.65) {
      this.transition('watch_snow', 'window', 28);
    } else if ((weather === 'rain' || weather === 'heavy_rain') && Math.random() < 0.6) {
      this.transition('watch_rain', 'window', 28);
    }
  };

  CozyCat.prototype.update = function (dt, env) {
    if (this.overrideTimer > 0) {
      this.overrideTimer -= dt;
      if (this.overrideTimer <= 0) {
        this.overrideTimer = 0;
        var recover = this.prevState === 'scared' ? 'cozy_bed' : (this.prevState || 'sleep');
        this.transition(recover, this.spot, 18 + Math.random() * 14);
      }
      return;
    }

    this.timer -= dt;
    if (this.timer > 0) return;

    // 自主生活状态机：根据天气、炉火和用户是否躺在床上自然切换
    if (this.state === 'sleep' || this.state === 'warm_fire') {
      // 刚睡醒先伸个懒腰打哈欠，再决定去哪儿
      if (Math.random() < 0.55) {
        this.transition('wake', this.spot === 'window' ? 'rug' : this.spot, 6.5);
        return;
      }
    }

    var pool = [];
    var w = env.weather || 'snow';
    var sc = env.scenery || 'forest';
    var curtainOpen = env.curtainOpen !== false;
    var fire = env.fire || 0;

    if (curtainOpen && (sc !== 'forest' || w === 'rain' || w === 'heavy_rain' || w === 'clear_night')) {
      pool.push(['watch_rain', 'window'], ['watch_rain', 'window']);
    }
    if (curtainOpen && sc !== 'cosmos' && (w === 'snow' || w === 'blizzard')) {
      pool.push(['watch_snow', 'window'], ['watch_snow', 'window']);
    }
    if (fire >= 35) {
      pool.push(['warm_fire', 'fire'], ['warm_fire', 'fire']);
    }
    if (env.bedView || env.blanket) {
      pool.push(['cozy_bed', 'bed'], ['cozy_bed', 'bed']);
    } else {
      pool.push(['sleep', 'bed'], ['cozy_bed', 'bed']);
    }
    pool.push(['sleep', 'rug']);

    var pick = pool[Math.floor(Math.random() * pool.length)];
    // 尽量避免重复一模一样的状态和地点
    if (pick[0] === this.state && pick[1] === this.spot && pool.length > 1) {
      pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    }
    this.transition(pick[0], pick[1], 22 + Math.random() * 22);
  };

  global.CozyCat = CozyCat;
})(typeof window !== 'undefined' ? window : globalThis);
