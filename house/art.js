/* 檐下 · 巨幕万象窗景（森林/海边/云海/宇宙 × 7 天气）、雾玻璃画画、贝塞尔真火舌与 8 频道电视引擎 */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function softBlob(ctx, x, y, rx, ry, color, alpha) {
    if (alpha <= 0.002) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, hexA(color, alpha));
    g.addColorStop(0.55, hexA(color, alpha * 0.42));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ================= 1. 巨幕万象窗景（852x504：森林 / 海边 / 云海 / 宇宙 × 7 天气） ================= */
  function WeatherScene(canvas, room, options) {
    this.room = room;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onThunder = options && options.onThunder;
    this.W = 852;
    this.H = 504;
    this.dpr = 1.5;
    this.powerSaver = false;
    this.resizeCanvas();

    this.scenery = 'forest'; // 'forest' | 'ocean' | 'clouds' | 'cosmos'
    this.weather = 'snow';
    this.phase = 'night';
    this.t = 0;
    this.snowDepth = 0.42;
    this.parallaxX = 0;
    this.lakeLayers = options && options.lakeLayers;
    this.lakeSkyX = 0;
    this.lakeValleyX = 0;
    if (this.lakeLayers && !('maskImage' in this.lakeLayers.style || 'webkitMaskImage' in this.lakeLayers.style)) {
      this.lakeLayers = null;
    }

    this.flash = 0;
    this.bolt = null;
    this.nextLightning = 4.2;
    this.meteors = [];
    this.nextMeteor = 2.6;

    this.stars = [];
    this.birds = [];
    this.cloudBands = [];
    this.cosmosLayer = null;
    this.planetLayer = null;

    this.buildStatic();
    this.sprites = makeWeatherSprites();
    this.initParticles();
  }

  WeatherScene.prototype.resizeCanvas = function () {
    this.dpr = this.powerSaver ? 1 : clamp(window.devicePixelRatio || 1, 1.5, 2);
    var glass = this.room.glass;
    this.canvas.width = Math.ceil(glass[2] * this.dpr);
    this.canvas.height = Math.ceil(glass[3] * this.dpr);
  };

  WeatherScene.prototype.setPowerSaver = function (on) {
    var next = !!on;
    if (this.powerSaver === next) return;
    this.powerSaver = next;
    this.resizeCanvas();
    this.initParticles();
  };

  WeatherScene.prototype.setPan = function (x) {
    if (this.parallaxX === x) return;
    this.parallaxX = x;
    if (!this.lakeLayers) return;
    if (this.lakeLayers.hidden !== (x === 0)) this.lakeLayers.hidden = x === 0;
    var shift = this.room.lakeShift;
    this.lakeSkyX = x * shift.sky;
    this.lakeValleyX = x * shift.valley;
    this.lakeLayers.style.setProperty('--valley-x', this.lakeValleyX + 'px');
    // 远山嵌在林带内，只补两层的位移差。
    this.lakeLayers.style.setProperty('--sky-x', (this.lakeSkyX - this.lakeValleyX) + 'px');
  };

  WeatherScene.prototype.setScenery = function (scenery) {
    if (scenery && scenery !== this.scenery) {
      this.scenery = scenery;
      if (scenery === 'cosmos' && !this.cosmosLayer) this.buildCosmosCache();
      this.meteors = [];
      this.nextMeteor = scenery === 'cosmos' ? 1.2 : 3.2;
    }
  };

  WeatherScene.prototype.setState = function (weather, phase, snowDepth, scenery) {
    if (scenery) this.setScenery(scenery);
    var changed = weather !== this.weather;
    if (weather) this.weather = weather;
    if (phase) this.phase = phase;
    if (typeof snowDepth === 'number') this.snowDepth = clamp(snowDepth, 0, 1);
    if (changed) {
      this.flash = 0;
      this.bolt = null;
      this.nextLightning = 2.4 + Math.random() * 4.5;
      this.initParticles();
    }
  };

  WeatherScene.prototype.buildStatic = function () {
    var r = rng(2026);
    var i;
    for (i = 0; i < 110; i++) {
      this.stars.push({
        x: -30 + r() * (this.W + 60),
        y: 8 + r() * 250,
        r: 0.55 + r() * 1.4,
        p: r() * TAU,
        tw: 0.8 + r() * 2.2
      });
    }
    for (i = 0; i < 6; i++) {
      this.birds.push({ x: 40 + i * 145, y: 58 + (i % 3) * 32, speed: 15 + i * 3, p: i * 1.7 });
    }
    // 云海 5 层不同深度体积云簇数据
    var rc = rng(9911);
    for (var layer = 0; layer < 5; layer++) {
      var puffs = [];
      var count = 14 + layer * 4;
      for (var j = 0; j < count; j++) {
        puffs.push({
          x: -140 + (j / count) * (this.W + 280) + (rc() - 0.5) * 70,
          y: 235 + layer * 52 + (rc() - 0.5) * 28,
          rx: 82 + rc() * (90 + layer * 24),
          ry: 34 + rc() * (34 + layer * 10),
          seed: rc() * TAU
        });
      }
      this.cloudBands.push({
        depth: (layer + 1) / 5,
        speed: 3.5 + layer * 3.8,
        puffs: puffs
      });
    }
  };

  // 银河与行星分别缓存，拖动时能从星环的间隙看到后方的星光移动。
  WeatherScene.prototype.buildCosmosCache = function () {
    var CW = this.W + 80;
    var CH = this.H + 40;
    var c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    var g = c.getContext('2d');
    var r = rng(4242);

    // 1. 深空冷墨基底
    var bg = g.createLinearGradient(0, 0, CW * 0.8, CH);
    bg.addColorStop(0, '#04060d');
    bg.addColorStop(0.45, '#070b18');
    bg.addColorStop(0.75, '#0c1020');
    bg.addColorStop(1, '#050710');
    g.fillStyle = bg;
    g.fillRect(0, 0, CW, CH);

    // 2. 斜贯天际的真实低饱和银河尘光与暖琥珀银心（写实克制，绝不荧光霓虹）
    g.save();
    g.translate(CW * 0.42, CH * 0.52);
    g.rotate(-0.42);
    for (var b = 0; b < 52; b++) {
      var bx = (r() - 0.5) * CW * 1.18;
      var by = (r() - 0.5) * 146;
      var brx = 75 + r() * 145;
      var bry = 30 + r() * 60;
      var col = r() < 0.42 ? '#a6c4f0' : (r() < 0.74 ? '#e2c9a2' : '#8598c8');
      softBlob(g, bx, by, brx, bry, col, 0.048 + r() * 0.062);
    }
    // 银河暗尘埃带（暗裂隙增强天文摄影真实感）
    for (var d = 0; d < 22; d++) {
      var dx = (r() - 0.5) * CW * 1.05;
      var dy = (r() - 0.5) * 44;
      softBlob(g, dx, dy, 45 + r() * 80, 9 + r() * 18, '#03050a', 0.30 + r() * 0.24);
    }
    g.restore();

    // 3. 1800 颗真实黑体色温恒星（银河带内密度更高）
    var starCols = ['#cadcff', '#e6efff', '#ffffff', '#fff3dc', '#ffd8a8'];
    for (var i = 0; i < 1800; i++) {
      var sx, sy;
      if (i < 950) {
        // 沿银河带分布
        var u = (r() - 0.5) * 1.25;
        var v = (r() + r() + r() - 1.5) * 0.28;
        sx = CW * 0.42 + (u * Math.cos(-0.42) - v * Math.sin(-0.42)) * CW;
        sy = CH * 0.52 + (u * Math.sin(-0.42) + v * Math.cos(-0.42)) * CW * 0.7;
      } else {
        sx = r() * CW;
        sy = r() * CH;
      }
      var rad = r() < 0.9 ? (0.35 + r() * 0.75) : (1.1 + r() * 1.05);
      var al = 0.25 + r() * 0.72;
      g.fillStyle = hexA(starCols[Math.floor(r() * starCols.length)], al);
      g.beginPath();
      g.arc(sx, sy, rad, 0, TAU);
      g.fill();
      if (rad > 1.75) {
        softBlob(g, sx, sy, rad * 4.5, rad * 4.5, '#dbe8ff', 0.16);
      }
    }

    this.cosmosLayer = c;
    c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    g = c.getContext('2d');

    // 行星的阴影只投在星环上。
    var px = CW * 0.67;
    var py = CH * 0.44;
    var R = 94;
    var tilt = -0.30;

    // 行星微弱大气外晕
    softBlob(g, px - R * 0.35, py - R * 0.25, R * 1.9, R * 1.9, '#a6cef8', 0.17);

    // 使用独立小离屏画布绘制半环，确保行星投射在后环上的黑影仅作用于冰环自身，绝不遮挡背后星空
    var drawRingHalf = function (front) {
      var rw = Math.ceil(R * 6.4);
      var rh = Math.ceil(R * 3.4);
      var rc = document.createElement('canvas');
      rc.width = rw;
      rc.height = rh;
      var rg = rc.getContext('2d');
      rg.translate(rw * 0.5, rh * 0.5);
      rg.beginPath();
      if (front) rg.rect(-R * 3.1, 0, R * 6.2, R * 1.6);
      else rg.rect(-R * 3.1, -R * 1.6, R * 6.2, R * 1.6);
      rg.clip();

      var ringBands = [
        [1.30, 1.46, 'rgba(198,184,162,0.28)'],
        [1.48, 1.72, 'rgba(232,218,194,0.62)'],
        [1.74, 1.98, 'rgba(246,232,208,0.78)'],
        [2.05, 2.24, 'rgba(212,200,180,0.52)'],
        [2.26, 2.42, 'rgba(180,174,164,0.30)'],
        [2.46, 2.54, 'rgba(162,166,174,0.18)']
      ];
      for (var k = 0; k < ringBands.length; k++) {
        var rb = ringBands[k];
        var mid = (rb[0] + rb[1]) * 0.5 * R;
        var thick = (rb[1] - rb[0]) * R;
        rg.strokeStyle = rb[2];
        rg.lineWidth = thick * 0.36;
        rg.beginPath();
        rg.ellipse(0, 0, mid, mid * 0.28, 0, 0, TAU);
        rg.stroke();
      }
      if (!front) {
        // source-atop：仅把后环被行星挡住的部分压成深影，完全不遮盖透明区域后面的星空！
        rg.globalCompositeOperation = 'source-atop';
        rg.fillStyle = 'rgba(4,6,12,0.88)';
        rg.beginPath();
        rg.moveTo(R * 0.35, 2);
        rg.lineTo(R * 2.75, -R * 0.42);
        rg.lineTo(R * 2.75, -R * 1.3);
        rg.lineTo(R * 0.05, -R * 0.95);
        rg.closePath();
        rg.fill();
      }
      g.save();
      g.translate(px, py);
      g.rotate(tilt);
      g.drawImage(rc, -rw * 0.5, -rh * 0.5);
      g.restore();
    };

    // 先画后半冰环
    drawRingHalf(false);

    // 再画气态巨行星本体（真实条纹 + 球体明暗交界 Terminator + 瑞利蓝边）
    g.save();
    g.beginPath();
    g.arc(px, py, R, 0, TAU);
    g.clip();

    var pBase = g.createLinearGradient(px - R, py - R * 0.7, px + R, py + R * 0.8);
    pBase.addColorStop(0, '#dfd2bd');
    pBase.addColorStop(0.32, '#b69f84');
    pBase.addColorStop(0.58, '#6a5d52');
    pBase.addColorStop(0.82, '#1f222d');
    pBase.addColorStop(1, '#070910');
    g.fillStyle = pBase;
    g.fillRect(px - R, py - R, R * 2, R * 2);

    // 气态云带细纹
    g.save();
    g.translate(px, py);
    g.rotate(tilt);
    for (var s = -12; s <= 12; s++) {
      var sy2 = s * (R / 11.5);
      g.fillStyle = s % 2 === 0 ? 'rgba(235,216,188,0.12)' : 'rgba(54,46,40,0.16)';
      g.fillRect(-R * 1.2, sy2, R * 2.4, 4.5 + (s % 3) * 1.4);
    }
    g.restore();

    // 真实球形昼夜阴影遮罩（右侧深邃背光面）
    var term = g.createRadialGradient(px - R * 0.42, py - R * 0.34, R * 0.16, px + R * 0.12, py + R * 0.14, R * 1.25);
    term.addColorStop(0, 'rgba(255,246,230,0.16)');
    term.addColorStop(0.45, 'rgba(0,0,0,0)');
    term.addColorStop(0.72, 'rgba(6,8,15,0.72)');
    term.addColorStop(1, 'rgba(3,5,10,0.97)');
    g.fillStyle = term;
    g.fillRect(px - R, py - R, R * 2, R * 2);

    // 边缘极细大气散射蓝光
    g.strokeStyle = 'rgba(176,214,255,0.34)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(px, py, R - 1, Math.PI * 0.78, Math.PI * 1.62);
    g.stroke();
    g.restore();

    // 最后画前半冰环
    drawRingHalf(true);

    // 远方静谧小卫星
    var mx = CW * 0.28, my = CH * 0.66, mr = 14;
    g.save();
    g.beginPath();
    g.arc(mx, my, mr, 0, TAU);
    g.clip();
    var mGrad = g.createRadialGradient(mx - 6, my - 5, 1, mx + 2, my + 2, mr * 1.3);
    mGrad.addColorStop(0, '#c8d2de');
    mGrad.addColorStop(0.55, '#596375');
    mGrad.addColorStop(1, '#080b12');
    g.fillStyle = mGrad;
    g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    g.restore();

    this.planetLayer = c;
  };

  // 将细小的渐变光斑预先画好，暴雪时也不必每帧创建几百个渐变。
  function makeWeatherSprites() {
    function sprite(paint) {
      var el = document.createElement('canvas');
      el.width = el.height = 48;
      var g = el.getContext('2d');
      g.translate(24, 24);
      paint(g);
      return el;
    }

    function flake(soft) {
      return sprite(function (g) {
        var glow = g.createRadialGradient(0, 0, 0, 0, 0, 24);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(soft ? 0.24 : 0.55, soft ? '#ebf6ffab' : '#f2fafff0');
        glow.addColorStop(0.82, soft ? '#bfdeff1c' : '#dceeff80');
        glow.addColorStop(1, '#badaff00');
        g.fillStyle = glow;
        g.fillRect(-24, -24, 48, 48);
      });
    }

    function bead(warm) {
      return sprite(function (g) {
        // 上缘映出深色窗棂，下缘兜住月光或灯火，保留水珠中央的透明度。
        var lens = g.createLinearGradient(0, -21, 0, 21);
        lens.addColorStop(0, '#0c193aca');
        lens.addColorStop(0.53, '#17325b30');
        lens.addColorStop(0.83, warm ? '#ffcf89bd' : '#b7dcffb8');
        lens.addColorStop(1, '#f2fbffeb');
        g.beginPath();
        g.arc(0, 0, 21, 0, TAU);
        g.fillStyle = lens;
        g.fill();
        g.strokeStyle = '#0d204494';
        g.lineWidth = 2;
        g.stroke();
        g.beginPath();
        g.ellipse(-7, -11, 6.5, 3.5, -0.5, 0, TAU);
        g.fillStyle = '#ffffffef';
        g.fill();
      });
    }

    var streak = sprite(function (g) {
      var tail = g.createLinearGradient(0, -24, 0, 24);
      tail.addColorStop(0, '#b4ddff00');
      tail.addColorStop(0.74, '#d8edffca');
      tail.addColorStop(0.95, '#f5fbff');
      tail.addColorStop(1, '#f5fbff00');
      g.fillStyle = tail;
      g.fillRect(-24, -24, 48, 48);
    });
    return { snow: flake(false), softSnow: flake(true), rain: streak, cool: bead(false), warm: bead(true) };
  }

  WeatherScene.prototype.initParticles = function () {
    var r = rng(this.weather.length * 149 + 73);
    var W = this.room.glass[2], H = this.room.glass[3];
    var factor = this.powerSaver ? 0.5 : 1;
    var i, z;
    this.rain = [];
    this.droplets = [];
    this.ripples = [];
    this.snow = [];
    this.slant = 0;
    if (/^(rain|heavy_rain|thunder)$/.test(this.weather)) {
      var heavy = this.weather !== 'rain';
      for (i = 0; i < (heavy ? 420 : 190) * factor; i++) {
        z = Math.pow(r(), 1.6);
        var speed = (heavy ? 330 : 210) + z * (heavy ? 540 : 390) + r() * 60;
        this.rain.push({
          x: r() * W, y: r() * H, speed: speed, z: z,
          len: speed * (0.022 + r() * 0.016), width: 0.6 + z * 1.05,
          alpha: (0.14 + z * 0.43) * (0.7 + r() * 0.3)
        });
      }
      for (i = 0; i < (heavy ? 185 : 99) * factor; i++) {
        var sliding = i < (heavy ? 35 : 16) * factor;
        var size = sliding ? 2.1 + r() * 2.8 : 0.6 + r() * 1.3;
        this.droplets.push({
          x: r() * W, y: r() * H, r: size, p: r() * TAU,
          speed: sliding ? size * (heavy ? 20 : 11) : 0,
          trail: 0, rate: 0.45 + r() * 1.3, warm: r() < 0.21
        });
      }
      for (i = 0; i < (heavy ? 52 : 23) * factor; i++) {
        this.ripples.push({
          x: 702 + r() * 520, y: 400 + r() * 110, age: r(),
          rate: 0.9 + r() * 1.2, size: 4 + r() * 7
        });
      }
    } else if (this.weather === 'snow' || this.weather === 'blizzard') {
      var storm = this.weather === 'blizzard';
      // 深度同时决定速度、大小和透光度。近景只留少量柔焦雪片。
      for (i = 0; i < (storm ? 610 : 310) * factor; i++) {
        z = Math.pow(r(), 1.65);
        var soft = z > 0.88;
        this.snow.push({
          x: r() * (W + 56) - 28, y: r() * (H + 30) - 15, z: z,
          size: soft ? 9 + r() * 10 : 1.4 + z * 4.6 + r() * 0.9,
          speed: (12 + z * 35 + r() * 11) * (storm ? 2.25 : 1),
          p: r() * TAU, wob: 0.65 + r() * 1.45,
          alpha: soft ? 0.40 + r() * 0.24 : 0.42 + z * 0.38 + r() * 0.18,
          sprite: soft ? this.sprites.softSnow : this.sprites.snow
        });
      }
    }
  };

  WeatherScene.prototype.updateRain = function (dt) {
    var W = this.room.glass[2], H = this.room.glass[3], t = this.t;
    var wind = this.weather === 'rain' ? 0.14 : (this.weather === 'heavy_rain' ? 0.27 : 0.39);
    this.slant = wind * (1 + 0.23 * Math.sin(t * 0.95) + 0.15 * Math.sin(t * 2.3));
    var i;
    for (i = 0; i < this.rain.length; i++) {
      var d = this.rain[i];
      d.y += d.speed * dt;
      d.x -= d.speed * this.slant * dt;
      if (d.x < -20) d.x += W + 40;
      if (d.y > H) {
        d.y -= H + d.len;
        d.x = Math.random() * (W + 40) - 20;
      }
    }
    for (i = 0; i < this.droplets.length; i++) {
      var g = this.droplets[i];
      if (!g.speed) continue;
      // 附着的水珠先积聚再滑落，留下的水痕在停顿时缓缓收短。
      var pulse = Math.pow(0.5 + 0.5 * Math.sin(t * g.rate + g.p), 4);
      var dy = g.speed * (0.04 + pulse) * dt;
      g.y += dy;
      g.x += Math.sin(g.y * 0.095 + g.p) * dy * 0.085;
      g.trail = Math.min(95, g.trail * Math.exp(-dt * 0.52) + dy);
      if (g.y - g.trail > H + 12) {
        g.y = -10;
        g.x = Math.random() * W;
        g.trail = 0;
      }
    }
    for (i = 0; i < this.ripples.length; i++) {
      var ripple = this.ripples[i];
      ripple.age += dt * ripple.rate;
      if (ripple.age >= 1) {
        ripple.age -= 1;
        ripple.x = 702 + Math.random() * 520;
        ripple.y = 400 + Math.random() * 110;
      }
    }
  };

  WeatherScene.prototype.updateSnow = function (dt) {
    var W = this.room.glass[2], H = this.room.glass[3], t = this.t;
    var storm = this.weather === 'blizzard';
    var gust = Math.sin(t * 0.81) + 0.55 * Math.sin(t * 1.87);
    var wind = storm ? 162 + 58 * gust : 6 + 8 * gust;
    for (var i = 0; i < this.snow.length; i++) {
      var f = this.snow[i];
      var turn = t * f.wob + f.p;
      f.x += (wind * (0.55 + f.z) + Math.sin(turn) * (7 + f.z * 17)) * dt;
      f.y += f.speed * (1 + 0.18 * Math.cos(turn * 1.6) + 0.1 * Math.sin(t + f.x * 0.016)) * dt;
      if (f.y > H + 15) {
        f.y = -15;
        f.x = Math.random() * (W + 56) - 28;
      }
      if (f.x > W + 28) f.x -= W + 56;
      if (f.x < -28) f.x += W + 56;
    }
  };

  WeatherScene.prototype.triggerLightning = function () {
    this.flash = 1.0;
    var startX = 120 + Math.random() * (this.W - 240);
    var pts = [{ x: startX, y: 0 }];
    var x = startX, y = 0;
    var branch = null;
    while (y < 290) {
      y += 18 + Math.random() * 24;
      x += (Math.random() - 0.5) * 42;
      pts.push({ x: x, y: y });
      if (!branch && y > 80 && y < 180 && Math.random() < 0.75) {
        var bx = x, by = y;
        branch = [{ x: bx, y: by }];
        for (var k = 0; k < 3; k++) {
          by += 18 + Math.random() * 20;
          bx += (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 22);
          branch.push({ x: bx, y: by });
        }
      }
    }
    this.bolt = { pts: pts, branch: branch, life: 0.28 };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.flash = 0;
      this.bolt = null;
    }
    var delayMs = 1300 + Math.random() * 2100;
    var strength = 0.65 + Math.random() * 0.35;
    var self = this;
    setTimeout(function () {
      if (self.weather === 'thunder' && self.onThunder) self.onThunder(strength);
    }, delayMs);
  };

  WeatherScene.prototype.update = function (dt) {
    dt = clamp(dt, 0, 0.1);
    this.t += dt;
    var W = this.W, i;

    if (this.rain.length && this.scenery !== 'cosmos') {
      this.updateRain(dt);
      if (this.weather === 'thunder') {
        this.nextLightning -= dt;
        if (this.nextLightning <= 0) {
          this.triggerLightning();
          this.nextLightning = 6.2 + Math.random() * 9.2;
        }
      }
    } else if (this.snow.length && this.scenery !== 'cosmos') {
      this.updateSnow(dt);
    }

    if (this.weather === 'clear_night' || this.scenery === 'cosmos') {
      this.nextMeteor -= dt;
      if (this.nextMeteor <= 0) {
        this.nextMeteor = this.scenery === 'cosmos' ? (1.8 + Math.random() * 3.4) : (3.6 + Math.random() * 5.6);
        // 湖景只有山脊以上的一小片天空，流星落到山前就该消失。
        var forest = this.scenery === 'forest';
        this.meteors.push({
          x: forest ? 475 + Math.random() * 210 : 140 + Math.random() * (W - 200),
          y: forest ? 60 + Math.random() * 22 : 16 + Math.random() * 140,
          vx: forest ? -210 : -(240 + Math.random() * 160),
          vy: forest ? 69 : 68 + Math.random() * 62,
          life: 0, max: 0.72 + Math.random() * 0.38
        });
      }
      for (i = this.meteors.length - 1; i >= 0; i--) {
        var m = this.meteors[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life >= m.max) this.meteors.splice(i, 1);
      }
    }

    if (this.weather === 'morning' || this.scenery === 'ocean' || this.scenery === 'clouds') {
      for (i = 0; i < this.birds.length; i++) {
        var b = this.birds[i];
        b.x += b.speed * dt;
        if (b.x > W + 40) { b.x = -40; b.y = 48 + Math.random() * 120; }
      }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.8);
    if (this.bolt) {
      this.bolt.life -= dt;
      if (this.bolt.life <= 0) this.bolt = null;
    }
  };

  WeatherScene.prototype.getFlash = function () { return this.flash; };

  /* --- 写实风景 B：辽阔海边（实时动态海浪波光 + 远方灯塔扫光 + 海鸥 + 大气云层） --- */
  WeatherScene.prototype.drawOceanBackdrop = function (ctx, W, H, t, px, py) {
    var w = this.weather;
    var isMorning = w === 'morning';
    var isNight = w === 'clear_night' || w === 'snow' || w === 'thunder';
    var horizon = Math.round(H * 0.49 - py * 8);

    // 1. 海天大气散射渐变
    var sky = ctx.createLinearGradient(0, 0, 0, horizon + 6);
    if (isMorning) {
      sky.addColorStop(0, '#5a88b4');
      sky.addColorStop(0.45, '#b6b8c4');
      sky.addColorStop(0.82, '#e8be96');
      sky.addColorStop(1, '#fbe0b4');
    } else if (w === 'thunder' || w === 'heavy_rain') {
      sky.addColorStop(0, '#0a121e');
      sky.addColorStop(0.55, '#192938');
      sky.addColorStop(1, '#2f4556');
    } else if (w === 'snow' || w === 'blizzard') {
      sky.addColorStop(0, '#101d32');
      sky.addColorStop(0.55, '#253954');
      sky.addColorStop(1, '#4f6882');
    } else if (w === 'clear_night') {
      sky.addColorStop(0, '#050b18');
      sky.addColorStop(0.55, '#0e1f3d');
      sky.addColorStop(1, '#203b5d');
    } else {
      // 默认黄昏蓝调海边（电影冷暖微光）
      sky.addColorStop(0, '#101e34');
      sky.addColorStop(0.48, '#28415c');
      sky.addColorStop(0.82, '#645c6c');
      sky.addColorStop(1, '#b68468');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 8);

    // 远天落日/朝阳或月色倒影光源
    var sunX = W * 0.56 + px * 20;
    var sunY = isMorning ? horizon - 38 : (isNight ? 88 : horizon - 18);
    if (isMorning) {
      softBlob(ctx, sunX, sunY, 240, 120, '#ffdfa0', 0.52);
      softBlob(ctx, sunX, sunY, 72, 62, '#fff7dc', 0.72);
    } else if (w === 'rain') {
      softBlob(ctx, sunX, horizon - 4, 260, 75, '#e89d6c', 0.34);
    }

    // 柔和摄影云层
    var cloudCol = isMorning ? '#ffead2' : (w === 'blizzard' ? '#a6bad2' : '#4a627a');
    for (var ci = 0; ci < 7; ci++) {
      var cx = ((ci * 165 + t * (2.5 + ci * 0.4) + px * (18 - ci) + W + 260) % (W + 260)) - 130;
      var cy = 54 + (ci % 3) * 46 - py * 4;
      softBlob(ctx, cx, cy, 125 + (ci % 2) * 55, 22 + (ci % 3) * 8, cloudCol, isNight ? 0.18 : 0.34);
    }

    // 2. 远方海岸岬角与微弱旋转暖黄灯塔
    var capeOffX = px * 12;
    ctx.fillStyle = isMorning ? '#4e6372' : '#0d1926';
    ctx.beginPath();
    ctx.moveTo(W * 0.68 + capeOffX, horizon + 2);
    ctx.quadraticCurveTo(W * 0.80 + capeOffX, horizon - 32, W + 40, horizon - 18);
    ctx.lineTo(W + 40, horizon + 4);
    ctx.closePath();
    ctx.fill();

    // 遥远灯塔微光 + 缓慢扫射薄光束
    var lhX = W * 0.79 + capeOffX;
    var lhY = horizon - 24;
    if (!isMorning) {
      var sweep = Math.sin(t * 0.75);
      var beamA = clamp(0.14 * (1 - Math.abs(sweep) * 0.5), 0.04, 0.16);
      ctx.save();
      var bGrad = ctx.createLinearGradient(lhX, lhY, lhX + sweep * 220, lhY - 26);
      bGrad.addColorStop(0, 'rgba(255,226,158,' + (beamA * 2.2) + ')');
      bGrad.addColorStop(1, 'rgba(255,226,158,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(lhX, lhY);
      ctx.lineTo(lhX + sweep * 220, lhY - 38);
      ctx.lineTo(lhX + sweep * 220, lhY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      softBlob(ctx, lhX, lhY, 18, 18, '#ffd98a', 0.65);
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(lhX, lhY, 2.2, 0, TAU);
      ctx.fill();
    }

    // 3. 辽阔深邃海面渐变
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    if (isMorning) {
      sea.addColorStop(0, '#a8b0b8');
      sea.addColorStop(0.28, '#4e7694');
      sea.addColorStop(0.7, '#274864');
      sea.addColorStop(1, '#183044');
    } else if (w === 'thunder' || w === 'heavy_rain') {
      sea.addColorStop(0, '#223646');
      sea.addColorStop(0.45, '#132230');
      sea.addColorStop(1, '#08111a');
    } else if (w === 'snow' || w === 'blizzard') {
      sea.addColorStop(0, '#3a526e');
      sea.addColorStop(0.45, '#1d3048');
      sea.addColorStop(1, '#0e1b2d');
    } else {
      sea.addColorStop(0, '#5a5c6c');
      sea.addColorStop(0.25, '#27425c');
      sea.addColorStop(0.68, '#14293d');
      sea.addColorStop(1, '#0a1622');
    }
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, W, H - horizon);

    // 4. 透视分布的物理级海面波光与涌浪（近宽远密！）
    var glCol = isMorning ? '255,232,178' : (w === 'rain' ? '242,188,138' : '206,226,248');
    var rows = this.powerSaver ? 36 : 64;
    for (var i = 0; i < rows; i++) {
      var p = i / rows;
      var persp = Math.pow(p, 1.75);
      var wy = horizon + 3 + persp * (H - horizon - 12);
      var waveThick = 0.8 + persp * 3.8;
      // 远端波光跟住光源，近岸的相对位移逐渐接近窗框。
      var xShift = Math.sin(t * (1.1 + persp * 1.4) + i * 0.9) * (6 + persp * 18) - px * (3 + persp * 14);

      // 主反光带碎波（月光/日落银波道更澄亮有层次）
      var spread = 46 + persp * 240;
      var sw = (28 + persp * 112) * (0.65 + 0.35 * Math.sin(t * 2.4 + i * 1.3));
      var alpha = (0.48 - persp * 0.16) * (0.65 + 0.35 * Math.sin(t * 1.9 + i * 2.1));
      ctx.fillStyle = 'rgba(' + glCol + ',' + clamp(alpha, 0.08, 0.62) + ')';
      ctx.fillRect(sunX + xShift - sw * 0.5, wy, sw, waveThick);

      // 两侧广阔海面细涌浪纹
      for (var s = -2; s <= 2; s++) {
        if (s === 0) continue;
        var sx = sunX + s * spread * 0.95 + Math.sin(t * 0.85 + i + s * 2) * 26 - px * (4 + persp * 14);
        var w2 = 38 + persp * 140;
        ctx.fillStyle = 'rgba(218,236,255,' + (0.075 + persp * 0.085) + ')';
        ctx.fillRect(sx - w2 * 0.5, wy + 1, w2, waveThick * 0.82);
      }
    }

    // 5. 近岸轻拍白浪泡沫线 + 一角暗湿海岸礁石剪影
    for (var wf = 0; wf < 3; wf++) {
      var phase = (t * 0.24 + wf * 0.33) % 1;
      var fy = H - 78 + phase * 68;
      var fa = Math.sin(phase * Math.PI) * 0.48;
      ctx.strokeStyle = 'rgba(240,248,255,' + fa + ')';
      ctx.lineWidth = 2.4 + phase * 2.8;
      ctx.beginPath();
      ctx.moveTo(-20, fy);
      for (var fx = 0; fx <= W + 20; fx += 60) {
        ctx.lineTo(fx + px * 4, fy + Math.sin(fx * 0.015 + t * 1.4 + wf) * 6);
      }
      ctx.stroke();
    }

    // 左侧近景一角湿润深色海岸礁石（增强前中后 2.5D 纵深）
    var rockX = px * 2;
    ctx.fillStyle = '#0c1218';
    ctx.beginPath();
    ctx.moveTo(-30 + rockX, H);
    ctx.lineTo(-30 + rockX, H - 68);
    ctx.quadraticCurveTo(60 + rockX, H - 84, 148 + rockX, H - 36);
    ctx.quadraticCurveTo(210 + rockX, H - 14, 260 + rockX, H);
    ctx.closePath();
    ctx.fill();

    // 海天薄雾软融合
    var haze = ctx.createLinearGradient(0, horizon - 24, 0, horizon + 28);
    haze.addColorStop(0, 'rgba(210,225,240,0)');
    haze.addColorStop(0.5, isMorning ? 'rgba(255,232,196,0.22)' : 'rgba(155,180,206,0.16)');
    haze.addColorStop(1, 'rgba(210,225,240,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - 24, W, 52);

    // 掠过海面的剪影海鸥
    ctx.strokeStyle = isMorning ? 'rgba(52,58,68,0.55)' : 'rgba(220,235,250,0.42)';
    ctx.lineWidth = 1.4;
    for (var bi = 0; bi < this.birds.length; bi++) {
      var bd = this.birds[bi];
      var fl = Math.sin(t * 5.2 + bd.p) * 3.2;
      ctx.beginPath();
      var birdX = bd.x + px * 8;
      ctx.moveTo(birdX - 7, bd.y + fl);
      ctx.quadraticCurveTo(birdX - 2.5, bd.y - 3, birdX, bd.y);
      ctx.quadraticCurveTo(birdX + 2.5, bd.y - 3, birdX + 7, bd.y + fl);
      ctx.stroke();
    }
  };

  /* --- 写实风景 C：万米云海（5 层体积光影翻涌白云 + 远雪山尖 + 柔和天光） --- */
  WeatherScene.prototype.drawCloudsBackdrop = function (ctx, W, H, t, px, py) {
    var w = this.weather;
    var isMorning = w === 'morning';
    var isNight = w === 'clear_night' || w === 'thunder';
    var isStorm = w === 'thunder' || w === 'heavy_rain';

    // 1. 高空澄澈天际渐变
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    if (isMorning) {
      sky.addColorStop(0, '#4f82b8');
      sky.addColorStop(0.42, '#9ec0d8');
      sky.addColorStop(0.76, '#f2d0a8');
      sky.addColorStop(1, '#fff0d2');
    } else if (isStorm) {
      sky.addColorStop(0, '#0c1524');
      sky.addColorStop(0.55, '#1e3046');
      sky.addColorStop(1, '#3b5169');
    } else if (w === 'clear_night') {
      sky.addColorStop(0, '#050b1c');
      sky.addColorStop(0.55, '#13254a');
      sky.addColorStop(1, '#2d4672');
    } else {
      // 清爽治愈高空晴蓝白云海（小雪/小雨也保持云海明朗银白质感）
      sky.addColorStop(0, '#2c5584');
      sky.addColorStop(0.48, '#6692bd');
      sky.addColorStop(0.84, '#b8cfe2');
      sky.addColorStop(1, '#e8eef5');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 高空柔光日轮或云间微光
    if (isMorning || w === 'rain' || w === 'snow') {
      var lx = W * 0.64 + px * 20;
      var ly = isMorning ? 156 : 112;
      softBlob(ctx, lx, ly, 240, 140, isMorning ? '#ffe4aa' : '#eef5ff', isMorning ? 0.56 : 0.34);
    }

    // 2. 穿透云海露出的两座遥远写实雪山峰尖（极强万米海拔参照感！）
    var mtX = px * 17;
    var mtY = -py * 4;
    ctx.save();
    ctx.translate(mtX, mtY);
    var peaks = [
      [180, 268, 250, 198, 330, 272],
      [620, 266, 705, 186, 800, 270]
    ];
    for (var pk = 0; pk < peaks.length; pk++) {
      var p = peaks[pk];
      ctx.fillStyle = isNight ? '#1b2b48' : (isMorning ? '#8a9fb4' : '#6c849c');
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]);
      ctx.closePath();
      ctx.fill();
      // 峰顶向阳雪面
      ctx.fillStyle = isNight ? 'rgba(186,208,240,0.42)' : (isMorning ? 'rgba(255,242,222,0.78)' : 'rgba(246,250,255,0.68)');
      ctx.beginPath();
      ctx.moveTo(p[2], p[3]);
      ctx.lineTo(p[2] + (p[4] - p[2]) * 0.55, p[3] + (p[5] - p[3]) * 0.58);
      ctx.lineTo(p[2] - 8, p[3] + (p[5] - p[3]) * 0.48);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. 5 层不同深度、不同飘速的蓬松体积云海（每团具备顶部高光受光面 + 底部冷灰体阴影，层次更分明！）
    var topCol = isMorning ? '#fff6e4' : (isStorm ? '#6f859e' : (isNight ? '#8ba4cc' : '#ffffff'));
    var midCol = isMorning ? '#dfbca6' : (isStorm ? '#3c4e64' : (isNight ? '#445d86' : '#c8d9ea'));
    var botCol = isMorning ? '#707896' : (isStorm ? '#1b2738' : (isNight ? '#1c2b48' : '#738dab'));

    for (var bi = 0; bi < this.cloudBands.length; bi++) {
      var band = this.cloudBands[bi];
      var bxOff = px * (18 - band.depth * 16);
      var byOff = -py * (4 + band.depth * 10);
      var span = W + 320;

      for (var pi = 0; pi < band.puffs.length; pi++) {
        var pf = band.puffs[pi];
        var cx = ((pf.x + t * band.speed + bxOff + 160) % span + span) % span - 160;
        var cy = pf.y + byOff + Math.sin(t * 0.25 + pf.seed) * 4;

        // 体积云底部柔和阴影
        softBlob(ctx, cx, cy + pf.ry * 0.36, pf.rx * 1.05, pf.ry * 0.92, botCol, 0.58 + band.depth * 0.26);
        // 体积云中层柔过渡
        softBlob(ctx, cx, cy, pf.rx, pf.ry * 0.88, midCol, 0.65 + band.depth * 0.24);
        // 体积云顶部明亮蓬松受光面
        softBlob(ctx, cx + pf.rx * 0.08, cy - pf.ry * 0.32, pf.rx * 0.86, pf.ry * 0.64, topCol, 0.72 + band.depth * 0.22);
      }
      // 雷暴天云层内部隐隐透出电光
      if (this.flash > 0.05 && bi === 2) {
        softBlob(ctx, W * 0.5 + bxOff, 320, 320, 95, '#d8ebff', this.flash * 0.55);
      }
    }
  };

  /* --- 写实风景 D：浩瀚宇宙（调用离屏高清深空星河与冰环行星 + 实时星尘视差闪烁） --- */
  WeatherScene.prototype.drawCosmosBackdrop = function (ctx, W, H, t, px, py) {
    if (this.cosmosLayer) {
      var oy = -20 - py * 8;
      ctx.drawImage(this.cosmosLayer, -40 + px * 20, oy);
      ctx.drawImage(this.planetLayer, -40 + px * 10, oy);
    }
    // 近景缓慢视差闪烁恒星与深空星尘微粒（带来震撼的 2.5D 深空立体漂浮感）
    var nearOffX = px * 4;
    var nearOffY = -py * 14;
    for (var i = 0; i < this.stars.length; i++) {
      var st = this.stars[i];
      var sy = (st.y * 1.95) % H;
      var al = 0.28 + 0.7 * Math.abs(Math.sin(t * st.tw + st.p));
      ctx.fillStyle = 'rgba(235,244,255,' + al.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x + nearOffX, sy + nearOffY, st.r, 0, TAU);
      ctx.fill();
    }
  };

  // 天光跟着远山，灯窗、湖面和水中的倒影共用林带的位移。
  WeatherScene.prototype.drawLake = function (ctx) {
    var room = this.room, t = this.t;
    var pane = room.glass;
    var morning = this.weather === 'morning';
    var raining = this.rain.length > 0;
    ctx.save();
    ctx.translate(-pane[0] + this.lakeSkyX, -pane[1]);
    var lights = morning || raining ? room.seasonLights : room.lights;
    if (morning) {
      softBlob(ctx, 1210, 145, 140, 94, '#fff1be', 0.18 + Math.sin(t * 0.65) * 0.05);
    } else if (this.weather === 'blizzard') {
      softBlob(ctx, room.moon[0] + 28 * Math.cos(t * 0.35), room.moon[1], 192, 94, '#354b6a', 0.65);
    } else if (!raining) {
      softBlob(ctx, room.moon[0], room.moon[1], 100, 86, '#b4ceff', 0.08 + 0.035 * Math.sin(t * 0.7));
      ctx.fillStyle = '#f8fcff';
      for (var i = 0; i < 34; i++) {
        var star = this.stars[i];
        ctx.globalAlpha = (this.weather === 'snow' ? 0.15 : 0.32) * (1 + Math.sin(t * star.tw + star.p));
        ctx.beginPath();
        ctx.arc(700 + star.x * 0.51, 100 + star.y * 0.39, star.r * 0.53, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.translate(this.lakeValleyX - this.lakeSkyX, 0);
    for (var j = 0; j < lights.length; j++) {
      var light = lights[j];
      softBlob(ctx, light[0], light[1], 29, 17, '#ffae42', 0.13 + 0.045 * Math.cos(t * 1.8 + j));
    }

    // 岸边轮廓不规则，水光和涟漪共享水域裁剪，远处水圈更扁、更小。
    // 使用基础画布路径，避免手机内置浏览器缺少 Path2D 时阻断整个小屋的启动。
    ctx.beginPath();
    ctx.moveTo(room.water[0][0], room.water[0][1]);
    for (var point = 1; point < room.water.length; point++) {
      ctx.lineTo(room.water[point][0], room.water[point][1]);
    }
    ctx.closePath();
    ctx.clip();
    for (var k = 0; k < lights.length; k++) {
      var lamp = lights[k];
      for (var line = 0; line < 18; line++) {
        var phase = line * 7.13 + k * 2.4;
        var wave = Math.sin(t * (raining ? 3.4 : 1.65) + phase);
        var x = lamp[0] + Math.sin(line * 11) * lamp[3] * 0.42 + 3 * wave;
        var y = lamp[2] + lamp[4] * (line / 18) + Math.cos(phase + t) * 1.2;
        ctx.globalAlpha = (0.17 + 0.16 * wave) * (1 - line / 24);
        ctx.fillStyle = line % 3 ? '#ffcd74' : '#fff2cb';
        ctx.fillRect(x - 4, y, (wave + 1.4) * 6, 1.1);
      }
    }
    ctx.lineWidth = 0.85;
    for (var n = 0; n < this.ripples.length; n++) {
      var ripple = this.ripples[n];
      var depth = (ripple.y - 395) / 120;
      var radius = ripple.size * (0.45 + depth) * Math.sqrt(ripple.age);
      ctx.globalAlpha = 0.47 * Math.sin(Math.PI * Math.sqrt(ripple.age));
      ctx.strokeStyle = Math.abs(ripple.x - lights[1][0]) < 31 ? '#ffdc91' : '#bbdcff';
      ctx.beginPath();
      ctx.ellipse(ripple.x, ripple.y, radius, radius * (0.1 + depth * 0.14), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  };

  WeatherScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var px = this.parallaxX;
    var py = 0;
    var w = this.weather;
    var sc = this.scenery;
    var pane = this.room.glass;
    var dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, pane[2], pane[3]);
    if (sc === 'forest') this.drawLake(ctx);

    // 其它窗景仍按原有画布等比绘制，粒子稍后切回玻璃坐标。
    var scale = Math.max(pane[2] / W, pane[3] / H);
    var focus = sc === 'cosmos' ? 0.82 : (sc === 'ocean' ? 0.7 : 0.5);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale,
      (pane[2] - W * scale) * focus * dpr, (pane[3] - H * scale) * 0.5 * dpr);
    if (sc === 'ocean') this.drawOceanBackdrop(ctx, W, H, t, px, py);
    else if (sc === 'clouds') this.drawCloudsBackdrop(ctx, W, H, t, px, py);
    else if (sc === 'cosmos') this.drawCosmosBackdrop(ctx, W, H, t, px, py);

    // 2. 远天星月、流星与清晨丁达尔阳光（非宇宙模式下叠加天象）
    var skyOffX = sc === 'forest' ? this.lakeSkyX / scale : px * 20;
    var skyOffY = -py * 3;

    if (sc !== 'cosmos' && sc !== 'forest' && (w === 'clear_night' || w === 'snow')) {
      var starMul = w === 'clear_night' ? 0.92 : 0.45;
      for (var i = 0; i < this.stars.length; i++) {
        var st = this.stars[i];
        ctx.globalAlpha = clamp((0.3 + 0.6 * Math.sin(t * st.tw + st.p)) * starMul, 0, 1);
        ctx.fillStyle = '#fff8e6';
        ctx.beginPath();
        ctx.arc(st.x + skyOffX, st.y + skyOffY, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      var moonX = W * 0.72 + skyOffX, moonY = 82 + skyOffY;
      softBlob(ctx, moonX, moonY, 76, 76, '#ffe9b2', w === 'clear_night' ? 0.30 : 0.22);
      if (w === 'clear_night') {
        // 用独立离屏微画布绘制弯月，绝不使用 destination-out 擦穿主画面星空/海天背景
        if (!this.crescentCanvas) {
          var mc = document.createElement('canvas');
          mc.width = 48; mc.height = 48;
          var mg = mc.getContext('2d');
          mg.fillStyle = '#fcf4df';
          mg.beginPath();
          mg.arc(24, 24, 16, 0, TAU);
          mg.fill();
          mg.globalCompositeOperation = 'destination-out';
          mg.beginPath();
          mg.arc(31, 19.5, 14, 0, TAU);
          mg.fill();
          this.crescentCanvas = mc;
        }
        ctx.drawImage(this.crescentCanvas, moonX - 24, moonY - 24);
      } else {
        ctx.fillStyle = '#fcf4df';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 16, 0, TAU);
        ctx.fill();
      }
    }

    // 晴夜与宇宙的真实流星尾迹
    if ((w === 'clear_night' || sc === 'cosmos') && this.meteors.length) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var mi = 0; mi < this.meteors.length; mi++) {
        var mt = this.meteors[mi];
        var ma = Math.sin((mt.life / mt.max) * Math.PI);
        var mx = mt.x + skyOffX, my = mt.y + skyOffY;
        var mg = ctx.createLinearGradient(mx, my, mx - mt.vx * 0.26, my - mt.vy * 0.26);
        mg.addColorStop(0, 'rgba(255,252,240,' + (ma * 0.96) + ')');
        mg.addColorStop(1, 'rgba(180,215,255,0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - mt.vx * 0.26, my - mt.vy * 0.26);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (w === 'morning' && sc !== 'cosmos' && sc !== 'forest') {
      softBlob(ctx, W * 0.68 + skyOffX, 96, 360, 220, '#fff0cc', 0.22);
    }

    if (sc !== 'cosmos') {
      // 雨雾和吹雪只掠过边缘，视野中央留给山脊和松针的细节。
      if (w === 'heavy_rain' || w === 'thunder' || w === 'blizzard') {
        var veil = ctx.createLinearGradient(0, 0, W, 0);
        var edge = w === 'blizzard' ? '#c9e0ff36' : '#6988aa20';
        veil.addColorStop(0, edge);
        veil.addColorStop(0.48, '#829ec000');
        veil.addColorStop(1, edge);
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, W, H);
      }

      if (this.flash > 0.01) {
        ctx.fillStyle = 'rgba(225,238,255,' + (this.flash * 0.54) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      if (this.bolt) {
        ctx.save();
        var ba = clamp(this.bolt.life / 0.28, 0, 1);
        ctx.strokeStyle = 'rgba(240,248,255,' + ba + ')';
        ctx.shadowColor = '#9ecaff';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var pi = 0; pi < this.bolt.pts.length; pi++) {
          var pt = this.bolt.pts[pi];
          if (pi === 0) ctx.moveTo(pt.x + skyOffX, pt.y);
          else ctx.lineTo(pt.x + skyOffX, pt.y);
        }
        ctx.stroke();
        if (this.bolt.branch) {
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          for (var bk = 0; bk < this.bolt.branch.length; bk++) {
            var bp = this.bolt.branch[bk];
            if (bk === 0) ctx.moveTo(bp.x + skyOffX, bp.y);
            else ctx.lineTo(bp.x + skyOffX, bp.y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.rain.length) this.drawRain(ctx);
      else if (this.snow.length) this.drawSnow(ctx, pane[2], pane[3]);
    }
  };

  WeatherScene.prototype.drawRain = function (ctx) {
    ctx.save();
    // 雨丝朝向和下落轨迹共用风向。一次错切整层，保留每滴雨各自的速度和长度。
    ctx.transform(1, 0, -this.slant, 1, 0, 0);
    for (var i = 0; i < this.rain.length; i++) {
      var d = this.rain[i];
      ctx.globalAlpha = d.alpha;
      var x = d.x + this.parallaxX * (10 - d.z * 9) + this.slant * d.y;
      ctx.drawImage(this.sprites.rain, x, d.y, d.width, d.len);
    }
    ctx.restore();

    // 水珠附着在玻璃上，不跟随室外的阵风。
    ctx.save();
    ctx.lineCap = 'round';
    for (var j = 0; j < this.droplets.length; j++) {
      var bead = this.droplets[j];
      var r = bead.r;
      if (bead.trail > 3) {
        var start = bead.y - bead.trail;
        var trail = ctx.createLinearGradient(0, start, 0, bead.y);
        trail.addColorStop(0, '#b0d6ff00');
        trail.addColorStop(0.83, '#c1e4ff2e');
        trail.addColorStop(1, '#edfcff69');
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = r * 0.55;
        ctx.strokeStyle = trail;
        ctx.beginPath();
        ctx.moveTo(bead.x + Math.sin(bead.p) * 1.5, start);
        ctx.bezierCurveTo(bead.x - 2, start + bead.trail * 0.3,
          bead.x + 2, bead.y - bead.trail * 0.3, bead.x, bead.y);
        ctx.stroke();
      }
      ctx.globalAlpha = bead.speed ? 0.9 : 0.45 + 0.24 * Math.sin(this.t * bead.rate + bead.p);
      var ry = r * (1 + Math.min(0.5, bead.trail / 110));
      ctx.drawImage(bead.warm ? this.sprites.warm : this.sprites.cool, bead.x - r, bead.y - ry, r * 2, ry * 2);
    }
    ctx.restore();
  };

  WeatherScene.prototype.drawSnow = function (ctx, W, H) {
    ctx.save();
    for (var i = 0; i < this.snow.length; i++) {
      var f = this.snow[i];
      var roll = Math.sin(this.t * f.wob * 2.1 + f.p);
      var x = f.x + this.parallaxX * (10 - 9 * f.z);
      var height = f.size * (0.83 + 0.17 * roll);
      ctx.globalAlpha = f.alpha * (0.9 + 0.1 * roll);
      ctx.drawImage(f.sprite, x - f.size / 2, f.y - height / 2, f.size, height);
    }
    ctx.restore();
    if (this.snowDepth > 0.06) {
      var frost = ctx.createLinearGradient(0, H - 36, 0, H);
      frost.addColorStop(0, '#dcefff00');
      frost.addColorStop(0.86, '#dcefff17');
      frost.addColorStop(1, 'rgba(237,248,255,' + (0.1 + 0.45 * this.snowDepth) + ')');
      ctx.fillStyle = frost;
      ctx.fillRect(0, H - 36, W, 36);
    }
  };

  /* ================= 2. 玻璃起雾与画画 ================= */
  // 只有主动呵气和画画才起雾。玻璃尺寸固定，转屏时随原画缩放，笔迹原位保留。
  function GlassFogCanvas(canvas, pane) {
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width = pane[2];
    this.H = canvas.height = pane[3];
    this.fogLevel = 0;
    this.brushRadius = 18;
    this.lastPt = null;
    this.refogAcc = 0;
  }

  GlassFogCanvas.prototype.setBrushSize = function (radius) {
    this.brushRadius = clamp(Number(radius) || 18, 8, 36);
  };

  GlassFogCanvas.prototype.fillFog = function (alpha) {
    var ctx = this.ctx, W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);
    if (alpha <= 0.01) return;
    var g = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.25, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, 'rgba(224,236,246,' + (alpha * 0.38) + ')');
    g.addColorStop(0.68, 'rgba(226,238,248,' + (alpha * 0.72) + ')');
    g.addColorStop(1, 'rgba(232,242,250,' + Math.min(0.8, alpha * 1.08) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  GlassFogCanvas.prototype.clearFog = function () {
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.fogLevel = 0;
  };

  GlassFogCanvas.prototype.breatheFog = function () {
    this.fogLevel = Math.max(this.fogLevel, 0.56);
    this.fillFog(0.56);
  };

  GlassFogCanvas.prototype.beginDraw = function (nx, ny) {
    this.lastPt = { x: nx * this.W, y: ny * this.H };
    this.eraseAt(this.lastPt.x, this.lastPt.y);
  };

  GlassFogCanvas.prototype.moveDraw = function (nx, ny) {
    var x = nx * this.W, y = ny * this.H;
    if (!this.lastPt) {
      this.lastPt = { x: x, y: y };
      this.eraseAt(x, y);
      return;
    }
    var dx = x - this.lastPt.x, dy = y - this.lastPt.y;
    var dist = Math.hypot(dx, dy);
    var steps = Math.max(1, Math.ceil(dist / 4));
    for (var i = 1; i <= steps; i++) {
      this.eraseAt(this.lastPt.x + dx * (i / steps), this.lastPt.y + dy * (i / steps));
    }
    this.lastPt = { x: x, y: y };
  };

  GlassFogCanvas.prototype.endDraw = function () { this.lastPt = null; };

  GlassFogCanvas.prototype.eraseAt = function (x, y, radius) {
    var ctx = this.ctx;
    var r = radius || this.brushRadius;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    var g = ctx.createRadialGradient(x, y, r * 0.18, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.94)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.48)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  GlassFogCanvas.prototype.drawHeart = function (centerX) {
    if (this.fogLevel < 0.34) this.breatheFog();
    var cx = this.W * clamp(centerX, 0.28, 0.8);
    var cy = this.H * 0.45;
    var scale = 5.4;
    for (var a = 0; a <= TAU; a += 0.045) {
      var hx = 16 * Math.pow(Math.sin(a), 3);
      var hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      this.eraseAt(cx + hx * scale, cy + hy * scale, 15);
    }
  };

  GlassFogCanvas.prototype.update = function (dt) {
    if (this.fogLevel < 0.01) {
      if (this.fogLevel) this.clearFog();
      return;
    }
    this.refogAcc += dt;
    if (this.refogAcc < 0.4) return;
    var step = this.refogAcc;
    this.refogAcc = 0;

    var ctx = this.ctx, W = this.W, H = this.H;
    var k = clamp(step * 0.032, 0.004, 0.075);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + k.toFixed(4) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    this.fogLevel *= 1 - k;
  };

  /* ================= 3. 炉火和余烬 ================= */
  function FireScene(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 154;
    this.H = 204;
    this.powerSaver = false;
    this.dpr = 2;
    this.resizeCanvas();
    this.fire = 76;
    this.t = 0;
    this.embers = [];
    this.emberAcc = 0;
    this.flicker = 0.75;
    this.boost = 0;

    this.tongues = [
      { ox: -39, w: 23, h: 58, spd: 4.5, ph: 2.4, tilt: 0.24 },
      { ox: 37, w: 24, h: 61, spd: 5.1, ph: 0.2, tilt: -0.22 },
      { ox: -20, w: 34, h: 95, spd: 4.8, ph: 2.1, tilt: 0.14 },
      { ox: 17, w: 32, h: 84, spd: 4.3, ph: 3.7, tilt: -0.06 },
      { ox: -1, w: 40, h: 126, spd: 4.1, ph: 5.0, tilt: 0.03 }
    ];
  }
  FireScene.prototype.resizeCanvas = function () {
    this.dpr = this.powerSaver ? 1.25 : 2;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
  };

  FireScene.prototype.setPowerSaver = function (on) {
    if (this.powerSaver === !!on) return;
    this.powerSaver = !!on;
    this.resizeCanvas();
  };

  FireScene.prototype.setFire = function (v) { this.fire = clamp(v, 0, 100); };

  FireScene.prototype.burstSparks = function () {
    this.boost = 1.0;
    var baseX = this.W * 0.5;
    var baseY = this.H - 42;
    for (var i = 0; i < 20; i++) {
      this.embers.push({
        x: baseX + (Math.random() - 0.5) * 48,
        y: baseY - Math.random() * 20,
        vx: (Math.random() - 0.5) * 34,
        vy: -(52 + Math.random() * 82),
        life: 0, max: 0.9 + Math.random() * 1.2,
        r: 0.9 + Math.random() * 1.7, seed: Math.random() * 8
      });
    }
  };

  FireScene.prototype.update = function (dt) {
    dt = clamp(dt, 0, 0.05);
    this.t += dt;
    if (this.boost > 0) this.boost = Math.max(0, this.boost - dt * 0.9);
    var intensity = clamp(this.fire / 100 + this.boost * 0.2, 0, 1.15);
    var baseX = this.W * 0.5;
    var baseY = this.H - 42;
    var rateMul = this.powerSaver ? 0.55 : 1;

    var wave = 0.5 + 0.26 * Math.sin(this.t * 4.5) + 0.14 * Math.sin(this.t * 9.8) + 0.1 * Math.cos(this.t * 14.3);
    this.flicker = clamp(0.14 + Math.min(1, intensity) * (0.68 + wave * 0.24), 0.1, 1);

    if (intensity > 0.08) {
      this.emberAcc += dt * (2 + intensity * 13) * rateMul;
      while (this.emberAcc >= 1) {
        this.emberAcc -= 1;
        this.embers.push({
          x: baseX + (Math.random() - 0.5) * 46,
          y: baseY - 6 - Math.random() * 16,
          vx: (Math.random() - 0.5) * 16,
          vy: -(44 + Math.random() * 57),
          life: 0, max: 1.15 + Math.random() * 1.3,
          r: 0.85 + Math.random() * 1.35, seed: Math.random() * 6
        });
      }
    }

    for (var i = this.embers.length - 1; i >= 0; i--) {
      var e = this.embers[i];
      e.life += dt;
      if (e.life >= e.max) { this.embers.splice(i, 1); continue; }
      e.y += e.vy * dt;
      e.x += (e.vx + Math.sin(this.t * 4.6 + e.seed) * 15) * dt;
      e.vy *= (1 - dt * 0.22);
    }
  };

  FireScene.prototype.getFlicker = function () { return this.flicker; };

  FireScene.prototype.drawTongue = function (ctx, bx, by, w, h, sway, cBot, cMid, cTop) {
    var grad = ctx.createLinearGradient(bx, by + 6, bx + sway * 0.6, by - h);
    grad.addColorStop(0, cBot);
    grad.addColorStop(0.55, cMid);
    grad.addColorStop(1, cTop);
    ctx.fillStyle = grad;
    ctx.beginPath();
    // 根部连成一片，火尖随上升的热气转向。
    var bend = Math.sin(this.t * 6 + bx * 0.24) * w * 0.38;
    ctx.moveTo(bx - w * 0.55, by);
    ctx.bezierCurveTo(bx - w, by - h * 0.39, bx - w * 0.12 - bend, by - h * 0.4, bx - w * 0.2 - bend, by - h * 0.64);
    ctx.quadraticCurveTo(bx - w * 0.34 + bend, by - h * 0.77, bx + sway, by - h);
    ctx.bezierCurveTo(bx + sway + w * 0.08, by - h * 0.74, bx + w * 0.52 - bend, by - h * 0.74, bx + w * 0.3, by - h * 0.46);
    ctx.quadraticCurveTo(bx + w * 0.92, by - h * 0.21, bx + w * 0.5, by);
    ctx.quadraticCurveTo(bx, by + w * 0.45, bx - w * 0.55, by);
    ctx.closePath();
    ctx.fill();
  };

  FireScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var intensity = clamp(this.fire / 100 + this.boost * 0.18, 0, 1.12);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var baseX = W * 0.5;
    var baseY = H - 38;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    softBlob(ctx, baseX, baseY - 46, 76, 84, '#ff6818', 0.18 + Math.min(1, intensity) * 0.34);
    softBlob(ctx, baseX, baseY - 12, 64, 34, '#ff4508', 0.26 + Math.min(1, intensity) * 0.32);

    for (var k = 0; k < 11; k++) {
      var cx = baseX - 38 + k * 7.6;
      var cy = baseY - 2 + Math.sin(k * 2.2) * 5;
      var ca = (0.34 + Math.min(1, intensity) * 0.6) * (0.55 + 0.45 * Math.sin(t * 2.7 + k * 1.8));
      ctx.fillStyle = 'rgba(255,' + Math.round(62 + Math.min(1, intensity) * 86) + ',18,' + clamp(ca, 0, 0.95) + ')';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5.4, 2.5, (k % 3 - 1) * 0.25, 0, TAU);
      ctx.fill();
    }

    if (intensity > 0.06) {
      var scaleH = 0.17 + intensity * 1.02;
      var scaleW = 0.42 + intensity * 0.74;
      var flames = this.tongues.map(function (tg) {
        return {
          x: baseX + tg.ox * (0.7 + intensity * 0.35),
          y: baseY - 4 - tg.ox * 0.16,
          w: tg.w * scaleW,
          h: tg.h * scaleH * (0.96 + 0.11 * Math.sin(t * tg.spd + tg.ph) + 0.07 * Math.cos(t * 8 + tg.ph)),
          sway: Math.sin(t * tg.spd * 0.82 + tg.ph) * (8 + intensity * 5) + tg.tilt * 32
        };
      });
      ctx.globalCompositeOperation = 'source-over';
      for (var i = 0; i < flames.length; i++) {
        var f = flames[i];
        this.drawTongue(ctx, f.x, f.y, f.w, f.h, f.sway, '#ffbc24', '#ff8011', 'rgba(255,104,8,.76)');
      }
      for (var j = 0; j < flames.length; j++) {
        var inner = flames[j];
        this.drawTongue(ctx, inner.x, inner.y, inner.w * 0.69, inner.h * 0.72, inner.sway * 0.8,
          '#ffffc3', '#ffdf44', 'rgba(255,208,48,.87)');
        this.drawTongue(ctx, inner.x, inner.y, inner.w * 0.4, inner.h * 0.52, inner.sway * 0.52,
          '#fffde4', '#fff9ad', '#ffec72');
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    for (var m = 0; m < this.embers.length; m++) {
      var e = this.embers[m];
      var ep = e.life / e.max;
      ctx.globalAlpha = Math.sin(Math.PI * ep);
      softBlob(ctx, e.x, e.y, 6, 7, '#ff6217', 0.45);
      ctx.fillStyle = ep < 0.55 ? '#fff4c4' : '#ff9432';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.r * 0.55, e.r * 1.7, Math.sin(t * 4 + e.seed) * 0.48, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  /* ================= 4. 宽屏平板电视 8 频道实时渲染 ================= */
  var ANIME_SUBS = [
    '“雨这么大，你要去哪儿？”',
    '“去一个灯还亮着的地方。”',
    '“炉火刚好烧旺，进来暖一暖吧。”',
    '—— 怀旧动画《夜班电车》'
  ];
  var RADIO_LINES = [
    '此刻窗外很冷，愿你手边一直有温热。',
    '不必着急把所有事想明白，先听一首歌吧。',
    'FM 98.6 · 今晚把疲惫都留在门外。',
    '小猫已经睡熟了，你也慢慢放松下来。'
  ];

  function TVScene(canvas, videoEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.video = videoEl || null;
    this.W = 260;
    this.H = 204;
    canvas.width = this.W;
    canvas.height = this.H;
    this.on = false;
    this.channel = 0;
    this.t = 0;
    this.hasVideo = false;
    this.ambientRGB = [255, 168, 92];

    this.fishes = [
      { x: 46, y: 70, vx: 20, col: '#ff9b52', s: 0.95, p: 0 },
      { x: 182, y: 118, vx: -16, col: '#ffd466', s: 0.84, p: 1.8 },
      { x: 112, y: 146, vx: 13, col: '#ff7b8a', s: 0.74, p: 3.1 },
      { x: 220, y: 58, vx: -22, col: '#9bf2ff', s: 0.78, p: 4.4 }
    ];
    this.bubbles = [];
    for (var i = 0; i < 14; i++) {
      this.bubbles.push({ x: 22 + Math.random() * 216, y: Math.random() * 204, r: 1.5 + Math.random() * 3.0, vy: 14 + Math.random() * 22, p: Math.random() * TAU });
    }
  }

  TVScene.prototype.setState = function (on, channel) { this.on = !!on; this.channel = this.on ? channel : 0; };
  TVScene.prototype.setHasVideo = function (has) { this.hasVideo = !!has; };
  TVScene.prototype.getAmbientRGB = function () { return this.ambientRGB; };

  TVScene.prototype.update = function (dt) {
    dt = clamp(dt, 0, 0.1);
    this.t += dt;
    if (!this.on) return;
    if (this.channel === 3) {
      for (var i = 0; i < this.fishes.length; i++) {
        var f = this.fishes[i];
        f.x += f.vx * dt;
        if (f.vx > 0 && f.x > this.W + 24) f.x = -24;
        if (f.vx < 0 && f.x < -24) f.x = this.W + 24;
      }
      for (var j = 0; j < this.bubbles.length; j++) {
        var b = this.bubbles[j];
        b.y -= b.vy * dt;
        if (b.y < -8) { b.y = this.H + 8; b.x = 20 + Math.random() * (this.W - 40); }
      }
    }
  };

  TVScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    ctx.clearRect(0, 0, W, H);
    if (!this.on) {
      var off = ctx.createRadialGradient(W * 0.3, H * 0.25, 6, W * 0.5, H * 0.5, W * 0.78);
      off.addColorStop(0, '#202630');
      off.addColorStop(0.6, '#0f1117');
      off.addColorStop(1, '#07080c');
      ctx.fillStyle = off;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    switch (this.channel) {
      case 1: this.drawSunset(ctx, W, H, t); break;
      case 2: this.drawNature(ctx, W, H, t); break;
      case 3: this.drawAquarium(ctx, W, H, t); break;
      case 4: this.drawCatTV(ctx, W, H, t); break;
      case 5: this.drawFireplaceTV(ctx, W, H, t); break;
      case 6: this.drawRetroAnime(ctx, W, H, t); break;
      case 7: this.drawNightRadio(ctx, W, H, t); break;
      case 8: this.drawLocalVideo(ctx, W, H, t); break;
      default: this.drawSunset(ctx, W, H, t); break;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (var sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
    var vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, W * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  };

  TVScene.prototype.drawSunset = function (ctx, W, H, t) {
    var pulse = Math.sin(t * 0.9) * 8;
    this.ambientRGB = [255, Math.round(166 + pulse), Math.round(92 + pulse * 0.5)];
    var horizon = H * 0.56;
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#493c69'); sky.addColorStop(0.45, '#c7645c');
    sky.addColorStop(0.82, '#f5a15b'); sky.addColorStop(1, '#ffe29c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);
    var sunY = horizon - 14 + Math.sin(t * 0.2) * 3;
    softBlob(ctx, W * 0.5, sunY, 72, 54, '#ffdf92', 0.48);
    ctx.fillStyle = '#fff0b8'; ctx.beginPath(); ctx.arc(W * 0.5, sunY, 22, 0, TAU); ctx.fill();
    softBlob(ctx, 56 + Math.sin(t * 0.14) * 16, 44, 58, 12, '#ffbc8c', 0.45);
    softBlob(ctx, 206 - Math.sin(t * 0.12) * 14, 56, 54, 10, '#f49a7e', 0.4);
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, '#d87a52'); sea.addColorStop(0.45, '#7e485c'); sea.addColorStop(1, '#2f2947');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, W, H - horizon);
    for (var i = 0; i < 16; i++) {
      var wy = horizon + 5 + i * 5.2;
      var wx = W * 0.5 + Math.sin(t * 2.2 + i * 1.3) * 8;
      var ww = (20 + i * 2.2) * (0.65 + 0.35 * Math.sin(t * 3.1 + i * 0.9));
      ctx.fillStyle = 'rgba(255,232,168,' + (0.68 - i * 0.032) + ')';
      ctx.fillRect(wx - ww / 2, wy, ww, 2.2);
    }
    ctx.strokeStyle = 'rgba(255,240,210,0.42)'; ctx.lineWidth = 1.6; ctx.beginPath();
    var waveY = H - 18 + Math.sin(t * 1.6) * 4;
    ctx.moveTo(0, waveY); ctx.bezierCurveTo(W * 0.33, waveY - 5, W * 0.66, waveY + 5, W, waveY - 2); ctx.stroke();
  };

  TVScene.prototype.drawNature = function (ctx, W, H, t) {
    this.ambientRGB = [126, 200, 152];
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.6);
    sky.addColorStop(0, '#5a9cc4'); sky.addColorStop(1, '#cbe7ec');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    softBlob(ctx, ((t * 6) % (W + 100)) - 50, 44, 52, 16, '#ffffff', 0.72);
    ctx.fillStyle = '#65988a'; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 114);
    ctx.quadraticCurveTo(80, 76, 160, 110); ctx.quadraticCurveTo(215, 84, W, 108); ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = '#477b59'; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 142);
    ctx.quadraticCurveTo(130, 112, W, 138); ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = '#8ccde2'; ctx.beginPath(); ctx.moveTo(128, 126);
    ctx.quadraticCurveTo(154, 158, 104, H); ctx.lineTo(168, H); ctx.quadraticCurveTo(176, 158, 142, 126); ctx.fill();
  };

  TVScene.prototype.drawAquarium = function (ctx, W, H, t) {
    this.ambientRGB = [88, 178, 236];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#10567d'); bg.addColorStop(0.55, '#0b3a5c'); bg.addColorStop(1, '#07223a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (var r = 0; r < 4; r++) {
      var rx = 38 + r * 60 + Math.sin(t * 0.8 + r) * 14;
      var rg = ctx.createLinearGradient(rx, 0, rx - 20, H * 0.78);
      rg.addColorStop(0, 'rgba(170,236,255,0.22)'); rg.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = rg; ctx.beginPath();
      ctx.moveTo(rx - 12, 0); ctx.lineTo(rx + 14, 0); ctx.lineTo(rx + 2, H * 0.8); ctx.lineTo(rx - 32, H * 0.8); ctx.fill();
    }
    ctx.strokeStyle = '#2d936c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (var w = 0; w < 6; w++) {
      var wx = 22 + w * 42, sway = Math.sin(t * 1.6 + w) * 8;
      ctx.beginPath(); ctx.moveTo(wx, H); ctx.quadraticCurveTo(wx + sway, H - 36, wx - sway * 0.5, H - 62 - (w % 2) * 16); ctx.stroke();
    }
    for (var fi = 0; fi < this.fishes.length; fi++) {
      var f = this.fishes[fi], fy = f.y + Math.sin(t * 2.2 + f.p) * 5, dir = f.vx >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(f.x, fy); ctx.scale(dir * f.s, f.s); ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, TAU); ctx.fill();
      var tailW = Math.sin(t * 8 + f.p) * 3;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, -7 + tailW); ctx.lineTo(-22, 7 + tailW); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#182430'; ctx.beginPath(); ctx.arc(7, -2, 1.8, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.strokeStyle = 'rgba(210,245,255,0.68)'; ctx.lineWidth = 1;
    for (var bi = 0; bi < this.bubbles.length; bi++) {
      var b = this.bubbles[bi];
      ctx.beginPath(); ctx.arc(b.x + Math.sin(t * 2 + b.p) * 3, b.y, b.r, 0, TAU); ctx.stroke();
    }
  };

  TVScene.prototype.drawCatTV = function (ctx, W, H, t) {
    this.ambientRGB = [255, 198, 166];
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#ffe8d4'); bg.addColorStop(1, '#f4bfa8');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var cats = [{ x: 66, y: 88, col: '#ec9f58', delay: 0 }, { x: 130, y: 80, col: '#fff5e4', delay: 0.9 }, { x: 194, y: 88, col: '#7d7888', delay: 1.8 }];
    for (var i = 0; i < cats.length; i++) {
      var c = cats[i], bob = Math.sin(t * 2.4 + c.delay) * 4;
      ctx.save(); ctx.translate(c.x, c.y + bob); ctx.fillStyle = c.col;
      ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-22, -28); ctx.lineTo(-6, -16);
      ctx.moveTo(20, -8); ctx.lineTo(22, -28); ctx.lineTo(6, -16); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c.col === '#7d7888' ? '#f7f1e6' : '#3d2a20';
      ctx.beginPath(); ctx.arc(-8, -2, 2.4, 0, TAU); ctx.arc(8, -2, 2.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#7c4334'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CAT TV · 慢猫时光', W / 2, 178);
  };

  TVScene.prototype.drawFireplaceTV = function (ctx, W, H, t) {
    var fl = Math.sin(t * 6.5) * 14;
    this.ambientRGB = [255, Math.round(145 + fl), 66];
    ctx.fillStyle = '#180c08'; ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W / 2, H * 0.68, 108, 92, '#ff7d26', 0.45 + 0.1 * Math.sin(t * 5));
    ctx.fillStyle = '#4c2918'; ctx.fillRect(56, 150, 148, 18);
    ctx.fillStyle = '#683921'; ctx.fillRect(72, 140, 116, 14);
    var tongues = [[W * 0.5, 144, 30, 86, '#ff7d28', 0], [W * 0.37, 146, 22, 62, '#ff9836', 1.4], [W * 0.63, 146, 24, 66, '#ff8a2e', 2.6], [W * 0.5, 146, 16, 52, '#ffe18c', 0.7]];
    for (var i = 0; i < tongues.length; i++) {
      var tg = tongues[i], sw = Math.sin(t * 6 + tg[5]) * 7, sh = tg[3] * (0.9 + 0.14 * Math.sin(t * 8.4 + tg[5]));
      ctx.fillStyle = tg[4]; ctx.beginPath(); ctx.moveTo(tg[0] - tg[2], tg[1]);
      ctx.quadraticCurveTo(tg[0] - tg[2] * 0.6, tg[1] - sh * 0.55, tg[0] + sw, tg[1] - sh);
      ctx.quadraticCurveTo(tg[0] + tg[2] * 0.6, tg[1] - sh * 0.55, tg[0] + tg[2], tg[1]); ctx.closePath(); ctx.fill();
    }
  };

  TVScene.prototype.drawRetroAnime = function (ctx, W, H, t) {
    this.ambientRGB = [226, 188, 136];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e2438'); bg.addColorStop(0.65, '#3b3c54'); bg.addColorStop(1, '#1a1a24');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var scroll = (t * 22) % 160;
    ctx.fillStyle = '#121520';
    for (var i = -1; i < 3; i++) {
      var bx = i * 160 - scroll;
      ctx.fillRect(bx + 10, 78, 34, 62); ctx.fillRect(bx + 52, 64, 42, 76); ctx.fillRect(bx + 104, 86, 46, 54);
      ctx.fillStyle = '#ffd584'; ctx.fillRect(bx + 18, 90, 8, 8); ctx.fillRect(bx + 62, 78, 9, 9); ctx.fillRect(bx + 116, 100, 10, 8);
      ctx.fillStyle = '#121520';
    }
    ctx.fillStyle = '#7c4332'; ctx.fillRect(38, 114, 184, 44);
    ctx.fillStyle = '#ffdfa0'; for (var w = 0; w < 5; w++) ctx.fillRect(50 + w * 33, 122, 22, 18);
    ctx.fillStyle = '#09090c'; ctx.fillRect(0, 0, W, 22); ctx.fillRect(0, H - 34, W, 34);
    var sub = ANIME_SUBS[Math.floor(t / 4.2) % ANIME_SUBS.length];
    ctx.fillStyle = '#f5eedc'; ctx.font = '11.5px serif'; ctx.textAlign = 'center'; ctx.fillText(sub, W / 2, H - 13);
  };

  TVScene.prototype.drawNightRadio = function (ctx, W, H, t) {
    this.ambientRGB = [178, 152, 224];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1a152e'); bg.addColorStop(1, '#2d2142');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W * 0.5, H * 0.42, 86, 60, '#b894f6', 0.2);
    ctx.fillStyle = '#ffdca2'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('FM 98.6 · 深夜电台', W / 2, 40);
    ctx.strokeStyle = 'rgba(255,220,162,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(24, 56); ctx.lineTo(W - 24, 56); ctx.stroke();
    ctx.fillStyle = '#ff8e72'; ctx.fillRect(W * 0.52 + Math.sin(t * 0.4) * 8, 50, 2.5, 12);
    var bars = 17;
    for (var i = 0; i < bars; i++) {
      var bh = 12 + Math.abs(Math.sin(t * 2.6 + i * 0.65) * Math.cos(t * 1.1 - i * 0.3)) * 48;
      ctx.fillStyle = 'rgba(255,214,148,' + (0.45 + (bh / 60) * 0.5) + ')';
      ctx.fillRect(28 + i * 12, 130 - bh, 7, bh);
    }
    var line = RADIO_LINES[Math.floor(t / 5) % RADIO_LINES.length];
    ctx.fillStyle = 'rgba(248,236,214,0.88)'; ctx.font = '11px serif';
    ctx.fillText(line.slice(0, 16), W / 2, 162);
    if (line.length > 16) ctx.fillText(line.slice(16), W / 2, 180);
  };

  TVScene.prototype.drawLocalVideo = function (ctx, W, H, t) {
    this.ambientRGB = [194, 206, 232];
    if (this.hasVideo && this.video && this.video.readyState >= 2) {
      var vw = this.video.videoWidth || W, vh = this.video.videoHeight || H;
      var scale = Math.max(W / vw, H / vh);
      var dw = vw * scale, dh = vh * scale;
      ctx.drawImage(this.video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return;
    }
    ctx.fillStyle = '#151b26'; ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W / 2, H / 2, 82, 62, '#88b4e6', 0.16 + 0.05 * Math.sin(t * 2));
    ctx.strokeStyle = 'rgba(255,226,174,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, H * 0.42, 22, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffe0a8'; ctx.beginPath();
    ctx.moveTo(W / 2 - 6, H * 0.42 - 9); ctx.lineTo(W / 2 + 10, H * 0.42); ctx.lineTo(W / 2 - 6, H * 0.42 + 9); ctx.closePath(); ctx.fill();
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f2dfc0';
    ctx.fillText('本地视频频道', W / 2, H * 0.72);
    ctx.font = '10px sans-serif'; ctx.fillStyle = 'rgba(242,223,192,0.7)';
    ctx.fillText('打开电视遥控器选择文件', W / 2, H * 0.84);
  };

  global.CozyArt = {
    WeatherScene: WeatherScene,
    GlassFogCanvas: GlassFogCanvas,
    FireScene: FireScene,
    TVScene: TVScene
  };
})(typeof window !== 'undefined' ? window : globalThis);
