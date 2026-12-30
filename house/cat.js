/* 檐下 · 狸花猫的姿态与落点 */
(function (global) {
  'use strict';

  // 六个姿态在原画中的边界不同，按脚底定位，伸懒腰时不会悬空。
  var FRAMES = {
    sleep: [6, 45, 552, 329],
    wake: [559, 0, 563, 413],
    watch: [93, 414, 395, 511],
    paw: [579, 416, 506, 509],
    cozy: [25, 941, 522, 400],
    scared: [567, 948, 548, 391]
  };
  var POSE_MAP = {
    sleep: { frame: 'sleep', anim: 'sleep', label: '在安稳打盹' },
    wake: { frame: 'wake', anim: 'wake', label: '刚醒，伸了个懒腰' },
    watch_rain: { frame: 'watch', anim: 'rain', label: '坐在窗台看风景' },
    watch_snow: { frame: 'paw', anim: 'snow', label: '在窗台伸爪扑雪' },
    warm_fire: { frame: 'sleep', anim: 'fire', label: '蜷在壁炉旁烤火' },
    cozy_bed: { frame: 'cozy', anim: 'cozy', label: '在被窝里撒娇' },
    petted: { frame: 'cozy', anim: 'pet', label: '眯起眼睛打呼噜' },
    scared: { frame: 'scared', anim: 'scared', label: '被雷声吓了一跳，躲到了床上' }
  };
  function CozyCat(el, opts) {
    this.el = el;
    this.spriteEl = el.querySelector('.cat-sprite');
    this.spots = opts.spots;
    this.sheet = new Image();
    this.sheet.onload = this.applyVisual.bind(this);
    this.sheet.src = 'assets/cat-poses.webp?v=5.0.0';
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
    if (this.spots[catSpot]) this.spot = catSpot;
    this.applyVisual();
  };

  CozyCat.prototype.getAnchor = function () {
    return [this.bounds[0] + this.bounds[2] / 2, this.bounds[1] + this.bounds[3] / 2];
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
    var pose = POSE_MAP[this.state];
    var frame = FRAMES[pose.frame];
    var spot = this.spots[this.spot];
    var scale = spot[2] / 552;
    var w = frame[2] * scale, h = frame[3] * scale;
    this.bounds = [spot[0] - w / 2, spot[1] - h, w, h];
    this.el.style.left = this.bounds[0] + 'px';
    this.el.style.top = this.bounds[1] + 'px';
    this.el.style.width = w + 'px';
    this.el.style.height = h + 'px';
    this.el.className = 'cat-actor cat-anim-' + pose.anim + ' spot-' + this.spot;
    this.el.setAttribute('aria-label', '摸摸狸花猫，' + pose.label);
    this.purrEl.hidden = this.state !== 'petted';
    if (this.sheet.naturalWidth) {
      var canvas = this.spriteEl;
      canvas.width = frame[2];
      canvas.height = frame[3];
      canvas.getContext('2d').drawImage(this.sheet, ...frame, 0, 0, canvas.width, canvas.height);
    }
  };

  CozyCat.prototype.draw = function (ctx) {
    if (!this.sheet.naturalWidth) return;
    ctx.save();
    ctx.shadowColor = 'rgba(39, 13, 24, .66)';
    ctx.shadowOffsetY = this.bounds[2] * 0.024;
    ctx.shadowBlur = this.bounds[2] * 0.035;
    ctx.drawImage(this.spriteEl, ...this.bounds);
    ctx.restore();
  };

  CozyCat.prototype.transition = function (nextState, nextSpot, duration) {
    if (!POSE_MAP[nextState]) return;
    var moved = nextSpot && this.spots[nextSpot] && nextSpot !== this.spot;
    this.state = nextState;
    if (moved) this.spot = nextSpot;
    if (duration) this.timer = duration;
    this.applyVisual();
    if (moved && this.el.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.el.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
    }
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
