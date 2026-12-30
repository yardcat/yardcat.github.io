/* 檐下 · 2.5D 窗外大气粒子、起雾玻璃涂鸦、贝塞尔跃动壁炉与 8 频道电视渲染引擎 */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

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

  /* ================= 1. 窗外动态大气与多层粒子（透明叠在手绘水彩实景之上） ================= */
  // 对应 winter_night_mountain_village 的雪村暖灯与路灯归一化坐标，叠加呼吸光晕与炊烟
  var SNOW_LIGHTS = [
    { x: 0.365, y: 0.785, r: 22, smoke: true },
    { x: 0.492, y: 0.758, r: 18, smoke: false },
    { x: 0.596, y: 0.756, r: 18, smoke: false },
    { x: 0.678, y: 0.768, r: 26, smoke: true }
  ];
  var RAIN_LIGHTS = [
    { x: 0.268, y: 0.742, r: 16, smoke: false },
    { x: 0.364, y: 0.755, r: 24, smoke: true },
    { x: 0.654, y: 0.804, r: 26, smoke: true }
  ];

  function WeatherScene(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks || {};
    this.W = 460;
    this.H = 290;
    this.dpr = 2;
    this.powerSaver = false;
    this.resizeCanvas();

    this.weather = 'snow';
    this.phase = 'night';
    this.t = 0;
    this.snowDepth = 0.42;
    this.parallaxX = 0;
    this.parallaxY = 0;

    this.flash = 0;
    this.bolt = null;
    this.nextLightning = 4.2;
    this.meteors = [];
    this.nextMeteor = 3.0;

    this.stars = [];
    this.dropsFar = [];
    this.dropsNear = [];
    this.droplets = [];
    this.streams = [];
    this.flakesFar = [];
    this.flakesNear = [];
    this.birds = [];

    this.buildStatic();
    this.initParticles();
  }

  WeatherScene.prototype.resizeCanvas = function () {
    this.dpr = this.powerSaver ? 1.25 : 2;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
  };

  WeatherScene.prototype.setPowerSaver = function (on) {
    var next = !!on;
    if (this.powerSaver === next) return;
    this.powerSaver = next;
    this.resizeCanvas();
    this.initParticles();
  };

  WeatherScene.prototype.setParallax = function (nx, ny) {
    this.parallaxX = clamp(nx || 0, -1.5, 1.5);
    this.parallaxY = clamp(ny || 0, -1.5, 1.5);
  };

  WeatherScene.prototype.setState = function (weather, phase, snowDepth) {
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
    for (i = 0; i < 64; i++) {
      this.stars.push({
        x: -18 + r() * (this.W + 36),
        y: 6 + r() * 114,
        r: 0.5 + r() * 1.25,
        p: r() * TAU,
        tw: 0.8 + r() * 2.0
      });
    }
    for (i = 0; i < 5; i++) {
      this.birds.push({ x: 40 + i * 86, y: 36 + (i % 3) * 20, speed: 11 + i * 2.5, p: i * 1.6 });
    }
  };

  WeatherScene.prototype.initParticles = function () {
    var r = rng(this.weather.length * 149 + 73);
    var W = this.W, H = this.H;
    var factor = this.powerSaver ? 0.5 : 1;
    var i;
    this.dropsFar = [];
    this.dropsNear = [];
    this.droplets = [];
    this.streams = [];
    this.flakesFar = [];
    this.flakesNear = [];

    if (this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'thunder') {
      var heavy = this.weather !== 'rain';
      var farN = Math.round((heavy ? 128 : 72) * factor);
      var nearN = Math.round((heavy ? 98 : 50) * factor);
      var dropN = Math.round((heavy ? 26 : 20) * factor);
      var streamN = heavy ? Math.round(13 * factor) : 3;

      for (i = 0; i < farN; i++) {
        this.dropsFar.push({
          x: r() * (W + 120) - 40, y: r() * H,
          len: (heavy ? 11 : 7) + r() * 9,
          speed: (heavy ? 280 : 195) + r() * 145,
          alpha: (heavy ? 0.25 : 0.16) + r() * 0.22,
          w: 0.6 + r() * 0.45
        });
      }
      for (i = 0; i < nearN; i++) {
        this.dropsNear.push({
          x: r() * (W + 140) - 50, y: r() * H,
          len: (heavy ? 18 : 11) + r() * 15,
          speed: (heavy ? 400 : 285) + r() * 200,
          alpha: (heavy ? 0.36 : 0.26) + r() * 0.36,
          w: (heavy ? 1.15 : 0.85) + r() * 0.8
        });
      }
      for (i = 0; i < dropN; i++) {
        this.droplets.push({
          x: 16 + r() * (W - 32), y: r() * H,
          r: 1.6 + r() * 2.6,
          speed: (heavy ? 11 : 3.2) + r() * (heavy ? 24 : 10),
          trail: 10 + r() * 28,
          wob: r() * TAU,
          warm: r() < 0.35
        });
      }
      for (i = 0; i < streamN; i++) {
        this.streams.push({
          x: 24 + r() * (W - 48), y: r() * H,
          len: 36 + r() * 64,
          speed: (heavy ? 42 : 22) + r() * 42,
          w: 1.1 + r() * 1.1,
          phase: r() * TAU
        });
      }
    } else if (this.weather === 'snow' || this.weather === 'blizzard') {
      var blizz = this.weather === 'blizzard';
      var sFarN = Math.round((blizz ? 136 : 86) * factor);
      var sNearN = Math.round((blizz ? 104 : 62) * factor);
      for (i = 0; i < sFarN; i++) {
        this.flakesFar.push({
          x: r() * (W + 60) - 30, y: r() * H,
          r: 0.75 + r() * 1.35,
          speed: (blizz ? 36 : 13) + r() * (blizz ? 42 : 17),
          wind: (blizz ? 98 : 7) + r() * (blizz ? 76 : 10),
          p: r() * TAU, wob: 0.7 + r() * 1.4,
          alpha: 0.36 + r() * 0.38
        });
      }
      for (i = 0; i < sNearN; i++) {
        this.flakesNear.push({
          x: r() * (W + 80) - 40, y: r() * H,
          r: 1.8 + r() * (blizz ? 3.4 : 2.6),
          speed: (blizz ? 58 : 22) + r() * (blizz ? 56 : 25),
          wind: (blizz ? 150 : 13) + r() * (blizz ? 96 : 16),
          p: r() * TAU, wob: 0.5 + r() * 1.1,
          alpha: 0.6 + r() * 0.38
        });
      }
    }
  };

  WeatherScene.prototype.triggerLightning = function () {
    this.flash = 1.0;
    var startX = 68 + Math.random() * (this.W - 136);
    var pts = [{ x: startX, y: 0 }];
    var x = startX, y = 0;
    var branch = null;
    while (y < 180) {
      y += 15 + Math.random() * 18;
      x += (Math.random() - 0.5) * 30;
      pts.push({ x: x, y: y });
      if (!branch && y > 55 && y < 120 && Math.random() < 0.72) {
        var bx = x, by = y;
        branch = [{ x: bx, y: by }];
        for (var k = 0; k < 3; k++) {
          by += 14 + Math.random() * 15;
          bx += (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 16);
          branch.push({ x: bx, y: by });
        }
      }
    }
    this.bolt = { pts: pts, branch: branch, life: 0.28 };
    if (this.cb.onLightning) this.cb.onLightning(1.0);
    var delayMs = 1300 + Math.random() * 2100;
    var strength = 0.65 + Math.random() * 0.35;
    var self = this;
    setTimeout(function () {
      if (self.weather === 'thunder' && self.cb.onThunder) self.cb.onThunder(strength);
    }, delayMs);
  };

  WeatherScene.prototype.update = function (dt) {
    dt = clamp(dt, 0, 0.1);
    this.t += dt;
    var W = this.W, H = this.H, i;

    if (this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'thunder') {
      var slant = this.weather === 'rain' ? 0.22 : (this.weather === 'heavy_rain' ? 0.34 : 0.42);
      for (i = 0; i < this.dropsFar.length; i++) {
        var df = this.dropsFar[i];
        df.y += df.speed * dt;
        df.x -= df.speed * slant * dt;
        if (df.y > H + 18) { df.y = -20 - Math.random() * 26; df.x = Math.random() * (W + 130) - 20; }
      }
      for (i = 0; i < this.dropsNear.length; i++) {
        var dn = this.dropsNear[i];
        dn.y += dn.speed * dt;
        dn.x -= dn.speed * (slant + 0.05) * dt;
        if (dn.y > H + 26) { dn.y = -30 - Math.random() * 34; dn.x = Math.random() * (W + 150) - 20; }
      }
      for (i = 0; i < this.droplets.length; i++) {
        var g = this.droplets[i];
        // 真实雨珠“停顿-突然滑下”的重力停滞感
        var pulse = Math.pow(0.5 + 0.5 * Math.sin(this.t * 1.5 + g.wob), 2);
        g.y += g.speed * (0.28 + 1.3 * pulse) * dt;
        g.x += Math.sin(this.t * 2.4 + g.wob) * 1.4 * dt;
        if (g.y > H + 10) { g.y = -12; g.x = 16 + Math.random() * (W - 32); }
      }
      for (i = 0; i < this.streams.length; i++) {
        var st = this.streams[i];
        st.y += st.speed * dt;
        if (st.y - st.len > H + 10) { st.y = -10; st.x = 24 + Math.random() * (W - 48); }
      }
      if (this.weather === 'thunder') {
        this.nextLightning -= dt;
        if (this.nextLightning <= 0) {
          this.triggerLightning();
          this.nextLightning = 6.2 + Math.random() * 9.2;
        }
      }
    } else if (this.weather === 'snow' || this.weather === 'blizzard') {
      for (i = 0; i < this.flakesFar.length; i++) {
        var ff = this.flakesFar[i];
        ff.y += ff.speed * dt;
        ff.x += (ff.wind + Math.sin(this.t * ff.wob + ff.p) * 11) * dt;
        if (ff.y > H + 8) { ff.y = -8; ff.x = Math.random() * (W + 80) - 40; }
        if (ff.x > W + 30) ff.x = -25;
        if (ff.x < -30) ff.x = W + 25;
      }
      for (i = 0; i < this.flakesNear.length; i++) {
        var fn = this.flakesNear[i];
        fn.y += fn.speed * dt;
        fn.x += (fn.wind + Math.sin(this.t * fn.wob + fn.p) * 17) * dt;
        if (fn.y > H + 14) { fn.y = -12; fn.x = Math.random() * (W + 100) - 50; }
        if (fn.x > W + 40) fn.x = -35;
        if (fn.x < -40) fn.x = W + 35;
      }
    } else if (this.weather === 'clear_night') {
      this.nextMeteor -= dt;
      if (this.nextMeteor <= 0) {
        this.nextMeteor = 3.8 + Math.random() * 5.8;
        this.meteors.push({
          x: 90 + Math.random() * (W - 140),
          y: 12 + Math.random() * 68,
          vx: -(165 + Math.random() * 95),
          vy: 52 + Math.random() * 44,
          life: 0, max: 0.72 + Math.random() * 0.35
        });
      }
      for (i = this.meteors.length - 1; i >= 0; i--) {
        var m = this.meteors[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life >= m.max) this.meteors.splice(i, 1);
      }
    } else if (this.weather === 'morning') {
      for (i = 0; i < this.birds.length; i++) {
        var b = this.birds[i];
        b.x += b.speed * dt;
        if (b.x > W + 30) { b.x = -30; b.y = 32 + Math.random() * 56; }
      }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.8);
    if (this.bolt) {
      this.bolt.life -= dt;
      if (this.bolt.life <= 0) this.bolt = null;
    }
  };

  WeatherScene.prototype.getFlash = function () { return this.flash; };

  WeatherScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var px = this.parallaxX;
    var py = this.parallaxY;
    var w = this.weather;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 1. 远天层（最小视差 ±4px）：星群、弯月、流星、朝阳与闪电
    var skyOffX = -px * 4;
    var skyOffY = -py * 2;

    if (w === 'clear_night' || w === 'snow') {
      var starMul = w === 'clear_night' ? 0.95 : 0.55;
      for (var i = 0; i < this.stars.length; i++) {
        var st = this.stars[i];
        ctx.globalAlpha = clamp((0.3 + 0.62 * Math.sin(t * st.tw + st.p)) * starMul, 0, 1);
        ctx.fillStyle = '#fff8e6';
        ctx.beginPath();
        ctx.arc(st.x + skyOffX, st.y + skyOffY, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      var moonX = 342 + skyOffX, moonY = 52 + skyOffY;
      softBlob(ctx, moonX, moonY, 62, 62, '#ffe9b2', w === 'clear_night' ? 0.28 : 0.22);
      ctx.fillStyle = '#fcf4df';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 14.5, 0, TAU);
      ctx.fill();
      if (w === 'clear_night') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(moonX + 6.5, moonY - 4.2, 12.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    if (w === 'clear_night' && this.meteors.length) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var mi = 0; mi < this.meteors.length; mi++) {
        var mt = this.meteors[mi];
        var ma = Math.sin((mt.life / mt.max) * Math.PI);
        var mx = mt.x + skyOffX, my = mt.y + skyOffY;
        var mg = ctx.createLinearGradient(mx, my, mx - mt.vx * 0.24, my - mt.vy * 0.24);
        mg.addColorStop(0, 'rgba(255,252,238,' + (ma * 0.96) + ')');
        mg.addColorStop(1, 'rgba(180,215,255,0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - mt.vx * 0.24, my - mt.vy * 0.24);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (w === 'morning') {
      // 清晨柔暖朝霞光晕 + 斜射阳光光束 + 飞鸟
      softBlob(ctx, 336 + skyOffX, 92 + skyOffY, 150, 96, '#ffe5a8', 0.36);
      ctx.save();
      var beam = ctx.createLinearGradient(350, 0, 120, H);
      beam.addColorStop(0, 'rgba(255,244,205,0.28)');
      beam.addColorStop(0.65, 'rgba(255,232,175,0.10)');
      beam.addColorStop(1, 'rgba(255,232,175,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(240, 0); ctx.lineTo(445, 0); ctx.lineTo(255, H); ctx.lineTo(40, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(78,66,76,0.52)';
      ctx.lineWidth = 1.25;
      for (var bi = 0; bi < this.birds.length; bi++) {
        var bd = this.birds[bi];
        var fl = Math.sin(t * 5.2 + bd.p) * 2.8;
        ctx.beginPath();
        ctx.moveTo(bd.x - 5.5, bd.y + fl);
        ctx.quadraticCurveTo(bd.x - 2, bd.y - 2.6, bd.x, bd.y);
        ctx.quadraticCurveTo(bd.x + 2, bd.y - 2.6, bd.x + 5.5, bd.y + fl);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 匹配手绘山村灯火的暖光呼吸晕与袅袅炊烟（随中景视差 ±14px 精准咬合）
    var midOffX = -px * 14;
    var midOffY = -py * 6;
    if (w !== 'morning') {
      var list = (w === 'snow' || w === 'blizzard') ? SNOW_LIGHTS : RAIN_LIGHTS;
      for (var li = 0; li < list.length; li++) {
        var lp = list[li];
        var lx = lp.x * W + midOffX;
        var ly = lp.y * H + midOffY;
        var tw = 0.72 + 0.28 * Math.sin(t * 2.1 + li * 1.9);
        softBlob(ctx, lx, ly, lp.r, lp.r * 0.78, '#ffd27e', 0.24 * tw);
        if (lp.smoke && w !== 'blizzard') {
          for (var sk = 0; sk < 3; sk++) {
            var sp = (t * 0.22 + sk * 0.33 + li * 0.17) % 1;
            ctx.fillStyle = 'rgba(232,240,252,' + ((1 - sp) * 0.18) + ')';
            ctx.beginPath();
            ctx.arc(lx + Math.sin(t + sk) * 4 + sp * 11, ly - 14 - sp * 24, 2 + sp * 5, 0, TAU);
            ctx.fill();
          }
        }
      }
    }

    // 3. 大雨/雷雨/暴雪大气薄雾与闪电
    if (w === 'heavy_rain' || w === 'thunder') {
      var mist = ctx.createLinearGradient(0, 60, 0, H);
      mist.addColorStop(0, 'rgba(30,48,66,0.18)');
      mist.addColorStop(0.6, 'rgba(84,114,138,0.26)');
      mist.addColorStop(1, 'rgba(30,48,66,0.14)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W, H);
    } else if (w === 'blizzard') {
      var bMist = ctx.createLinearGradient(0, 0, W, H);
      bMist.addColorStop(0, 'rgba(218,232,250,0.26)');
      bMist.addColorStop(0.55, 'rgba(210,226,248,0.14)');
      bMist.addColorStop(1, 'rgba(225,238,255,0.34)');
      ctx.fillStyle = bMist;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.flash > 0.01) {
      ctx.fillStyle = 'rgba(225,238,255,' + (this.flash * 0.56) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.bolt) {
      ctx.save();
      var ba = clamp(this.bolt.life / 0.28, 0, 1);
      ctx.strokeStyle = 'rgba(240,248,255,' + ba + ')';
      ctx.shadowColor = '#9ecaff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (var pi = 0; pi < this.bolt.pts.length; pi++) {
        var pt = this.bolt.pts[pi];
        if (pi === 0) ctx.moveTo(pt.x + skyOffX, pt.y);
        else ctx.lineTo(pt.x + skyOffX, pt.y);
      }
      ctx.stroke();
      if (this.bolt.branch) {
        ctx.lineWidth = 1.2;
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

    // 4. 多层景深雨雪与晶莹玻璃水珠/水流
    if (w === 'rain' || w === 'heavy_rain' || w === 'thunder') {
      var slant = w === 'rain' ? 0.22 : 0.38;
      this.drawRainLayer(ctx, this.dropsFar, slant);
      this.drawRainLayer(ctx, this.dropsNear, slant + 0.05);
      this.drawGlassRain(ctx);
    } else if (w === 'snow' || w === 'blizzard') {
      this.drawSnowLayer(ctx, this.flakesFar, false);
      this.drawSnowLayer(ctx, this.flakesNear, true);
    }

    // 5. 窗台渐厚蓬松积雪
    if (this.snowDepth > 0.02 && (w === 'snow' || w === 'blizzard' || this.snowDepth > 0.16)) {
      var sd = this.snowDepth;
      var sillH = 7 + sd * 24;
      ctx.save();
      var sGrad = ctx.createLinearGradient(0, H - sillH - 6, 0, H);
      sGrad.addColorStop(0, 'rgba(248,252,255,' + (0.72 + sd * 0.25) + ')');
      sGrad.addColorStop(1, 'rgba(196,214,240,' + (0.68 + sd * 0.26) + ')');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - sillH * 0.72);
      ctx.bezierCurveTo(95, H - sillH * 1.15, 175, H - sillH * 0.65, 235, H - sillH * 0.95);
      ctx.bezierCurveTo(305, H - sillH * 1.2, 385, H - sillH * 0.7, W, H - sillH * 0.88);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. 窗洞四边柔和内暗角
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.45, H * 0.34, W * 0.5, H * 0.5, W * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,9,18,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  };

  WeatherScene.prototype.drawRainLayer = function (ctx, list, slant) {
    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      ctx.strokeStyle = 'rgba(214,235,252,' + d.alpha + ')';
      ctx.lineWidth = d.w;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * slant, d.y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  };

  WeatherScene.prototype.drawGlassRain = function (ctx) {
    var i;
    for (i = 0; i < this.streams.length; i++) {
      var s = this.streams[i];
      var sg = ctx.createLinearGradient(s.x, s.y - s.len, s.x, s.y);
      sg.addColorStop(0, 'rgba(210,235,255,0)');
      sg.addColorStop(0.7, 'rgba(220,242,255,0.24)');
      sg.addColorStop(1, 'rgba(255,255,255,0.56)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = s.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.len);
      ctx.bezierCurveTo(
        s.x + Math.sin(s.phase) * 4.5, s.y - s.len * 0.65,
        s.x - Math.cos(s.phase) * 4.5, s.y - s.len * 0.3,
        s.x, s.y
      );
      ctx.stroke();
    }
    for (i = 0; i < this.droplets.length; i++) {
      var g = this.droplets[i];
      // 水痕
      var tg = ctx.createLinearGradient(g.x, g.y - g.trail, g.x, g.y);
      tg.addColorStop(0, 'rgba(220,238,252,0)');
      tg.addColorStop(1, 'rgba(225,242,255,0.22)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = g.r * 0.72;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - g.trail);
      ctx.lineTo(g.x, g.y);
      ctx.stroke();
      // 水珠主体（轻微折射室内暖黄光或窗外天光）
      var rg = ctx.createRadialGradient(g.x - g.r * 0.3, g.y - g.r * 0.35, 0.2, g.x, g.y, g.r * 1.45);
      rg.addColorStop(0, 'rgba(255,255,255,0.82)');
      rg.addColorStop(0.5, g.warm ? 'rgba(255,222,168,0.34)' : 'rgba(204,232,252,0.32)');
      rg.addColorStop(1, 'rgba(130,175,215,0.06)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, g.r, g.r * 1.38, 0, 0, TAU);
      ctx.fill();
    }
  };

  WeatherScene.prototype.drawSnowLayer = function (ctx, list, bokeh) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (bokeh && f.r > 2.3) {
        softBlob(ctx, f.x, f.y, f.r * 2.2, f.r * 2.2, '#ffffff', f.alpha * 0.3);
      }
      ctx.fillStyle = 'rgba(252,254,255,' + f.alpha + ')';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TAU);
      ctx.fill();
    }
  };

  /* ================= 2. 起雾玻璃手指画画层 ================= */
  function GlassFogCanvas(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 460;
    this.H = 290;
    canvas.width = this.W;
    canvas.height = this.H;
    this.fogLevel = 0.26;
    this.targetFog = 0.26;
    this.brushRadius = 13;
    this.lastPt = null;
    this.refogAcc = 0;
    this.fillFog(0.24);
  }

  GlassFogCanvas.prototype.setBrushSize = function (radius) {
    this.brushRadius = clamp(Number(radius) || 13, 6, 26);
  };

  GlassFogCanvas.prototype.fillFog = function (alpha) {
    var ctx = this.ctx, W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);
    if (alpha <= 0.01) return;
    var g = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.2, W * 0.5, H * 0.5, W * 0.65);
    g.addColorStop(0, 'rgba(224,236,246,' + (alpha * 0.42) + ')');
    g.addColorStop(0.65, 'rgba(226,238,248,' + (alpha * 0.76) + ')');
    g.addColorStop(1, 'rgba(232,242,250,' + Math.min(0.82, alpha * 1.12) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  GlassFogCanvas.prototype.clearFog = function () {
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.fogLevel = 0;
  };

  GlassFogCanvas.prototype.setWeather = function (weather) {
    if (weather === 'blizzard') this.targetFog = 0.42;
    else if (weather === 'snow' || weather === 'heavy_rain' || weather === 'thunder') this.targetFog = 0.30;
    else if (weather === 'rain') this.targetFog = 0.24;
    else if (weather === 'morning') this.targetFog = 0.12;
    else this.targetFog = 0.14;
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
    var steps = Math.max(1, Math.ceil(dist / 3.5));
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

  GlassFogCanvas.prototype.drawHeart = function () {
    if (this.fogLevel < 0.34) this.breatheFog();
    var cx = this.W * 0.34;
    var cy = this.H * 0.48;
    var scale = 3.2;
    for (var a = 0; a <= TAU; a += 0.055) {
      var hx = 16 * Math.pow(Math.sin(a), 3);
      var hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      this.eraseAt(cx + hx * scale, cy + hy * scale, 10);
    }
  };

  GlassFogCanvas.prototype.update = function (dt) {
    this.refogAcc += dt;
    if (this.refogAcc < 0.4) return;
    var step = this.refogAcc;
    this.refogAcc = 0;

    // 渐近收敛复雾算法：手指画出的痕迹缓慢融合，未画区域稳定在目标水雾浓度
    var ctx = this.ctx, W = this.W, H = this.H;
    var k = clamp(step * 0.032, 0.004, 0.075);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + k.toFixed(4) + ')';
    ctx.fillRect(0, 0, W, H);

    var target = this.targetFog;
    if (target > 0.01) {
      ctx.globalCompositeOperation = 'source-over';
      var add = target * k;
      var g = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.2, W * 0.5, H * 0.5, W * 0.65);
      g.addColorStop(0, 'rgba(224,236,246,' + (add * 0.42).toFixed(4) + ')');
      g.addColorStop(0.65, 'rgba(226,238,248,' + (add * 0.76).toFixed(4) + ')');
      g.addColorStop(1, 'rgba(232,242,250,' + Math.min(0.84, add * 1.12).toFixed(4) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    this.fogLevel = lerp(this.fogLevel, target, k);
  };

  /* ================= 3. 真实跃动贝塞尔火舌壁炉 ================= */
  function FireScene(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 162;
    this.H = 248;
    this.powerSaver = false;
    this.dpr = 2;
    this.resizeCanvas();
    this.fire = 76;
    this.t = 0;
    this.embers = [];
    this.emberAcc = 0;
    this.flicker = 0.75;
    this.boost = 0;

    // 5 股错峰相位的真实火舌配置
    this.tongues = [
      { ox: -22, w: 22, h: 66, spd: 5.2, ph: 0.4, tilt: -0.14 },
      { ox: 20, w: 21, h: 62, spd: 4.8, ph: 2.1, tilt: 0.14 },
      { ox: -7, w: 26, h: 88, spd: 6.1, ph: 1.3, tilt: -0.05 },
      { ox: 9, w: 24, h: 80, spd: 5.6, ph: 3.7, tilt: 0.06 },
      { ox: 1, w: 20, h: 98, spd: 6.8, ph: 5.0, tilt: 0.0 }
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
    var baseX = this.W * 0.54;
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
    var baseX = this.W * 0.54;
    var baseY = this.H - 42;
    var rateMul = this.powerSaver ? 0.55 : 1;

    var wave = 0.5 + 0.26 * Math.sin(this.t * 4.5) + 0.14 * Math.sin(this.t * 9.8) + 0.1 * Math.cos(this.t * 14.3);
    this.flicker = clamp(0.14 + Math.min(1, intensity) * (0.68 + wave * 0.24), 0.1, 1);

    if (intensity > 0.08) {
      this.emberAcc += dt * (1.2 + intensity * 5.2) * rateMul;
      while (this.emberAcc >= 1) {
        this.emberAcc -= 1;
        this.embers.push({
          x: baseX + (Math.random() - 0.5) * 46,
          y: baseY - 6 - Math.random() * 16,
          vx: (Math.random() - 0.5) * 16,
          vy: -(34 + Math.random() * 54),
          life: 0, max: 0.85 + Math.random() * 1.2,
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
    ctx.moveTo(bx - w * 0.5, by);
    ctx.bezierCurveTo(
      bx - w * 0.72, by - h * 0.34,
      bx - w * 0.25 + sway * 0.6, by - h * 0.72,
      bx + sway, by - h
    );
    ctx.bezierCurveTo(
      bx + w * 0.32 + sway * 0.5, by - h * 0.66,
      bx + w * 0.74, by - h * 0.30,
      bx + w * 0.5, by
    );
    ctx.quadraticCurveTo(bx, by + w * 0.36, bx - w * 0.5, by);
    ctx.closePath();
    ctx.fill();
  };

  FireScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var intensity = clamp(this.fire / 100 + this.boost * 0.18, 0, 1.12);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var baseX = W * 0.54;
    var baseY = H - 36;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. 拱形砖炉壁暖橙反射光晕
    softBlob(ctx, baseX, baseY - 46, 76, 84, '#ff6818', 0.18 + Math.min(1, intensity) * 0.34);
    softBlob(ctx, baseX, baseY - 12, 64, 34, '#ff4508', 0.26 + Math.min(1, intensity) * 0.32);

    // 2. 木柴缝隙暗红呼吸炭火（即便燃尽仍留一床暗红余烬）
    for (var k = 0; k < 11; k++) {
      var cx = baseX - 38 + k * 7.6;
      var cy = baseY - 2 + Math.sin(k * 2.2) * 5;
      var ca = (0.34 + Math.min(1, intensity) * 0.6) * (0.55 + 0.45 * Math.sin(t * 2.7 + k * 1.8));
      ctx.fillStyle = 'rgba(255,' + Math.round(62 + Math.min(1, intensity) * 86) + ',18,' + clamp(ca, 0, 0.95) + ')';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5.4, 2.5, (k % 3 - 1) * 0.25, 0, TAU);
      ctx.fill();
    }

    // 3. 分层跃动贝塞尔火舌（外层红橙 -> 中层琥珀 -> 内层亮金白芯）
    if (intensity > 0.06) {
      var scaleH = 0.26 + intensity * 0.88;
      var scaleW = 0.48 + intensity * 0.58;
      for (var i = 0; i < this.tongues.length; i++) {
        var tg = this.tongues[i];
        var hPulse = 0.84 + 0.18 * Math.sin(t * tg.spd + tg.ph) + 0.08 * Math.cos(t * (tg.spd * 1.7) + tg.ph);
        var sway = Math.sin(t * (tg.spd * 0.82) + tg.ph) * (9 + intensity * 6) + tg.tilt * 26;
        var tw = tg.w * scaleW;
        var th = tg.h * scaleH * hPulse;
        var bx = baseX + tg.ox * (0.65 + intensity * 0.35);
        var by = baseY - 4 + Math.abs(tg.ox) * 0.12;

        // 外焰深橙红
        this.drawTongue(ctx, bx, by, tw * 1.18, th * 1.05, sway * 1.08,
          'rgba(225,52,10,0.72)', 'rgba(255,112,24,0.58)', 'rgba(255,68,14,0)');
        // 中焰暖琥珀金
        this.drawTongue(ctx, bx, by - 1, tw * 0.82, th * 0.82, sway * 0.86,
          'rgba(255,146,32,0.82)', 'rgba(255,204,76,0.72)', 'rgba(255,168,42,0)');
        // 内芯亮暖白金
        if (i >= 2 && intensity > 0.24) {
          this.drawTongue(ctx, bx, by - 2, tw * 0.44, th * 0.50, sway * 0.52,
            'rgba(255,234,154,0.86)', 'rgba(255,248,214,0.75)', 'rgba(255,224,120,0)');
        }
      }
    }

    // 4. 飘升金色火星
    for (var m = 0; m < this.embers.length; m++) {
      var e = this.embers[m];
      var ep = e.life / e.max;
      ctx.globalAlpha = (1 - ep) * 0.96;
      ctx.fillStyle = ep < 0.42 ? '#fff4c4' : '#ff9432';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (1 - ep * 0.35), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  /* ================= 4. 复古电视 8 频道实时渲染 ================= */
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
    this.W = 230;
    this.H = 214;
    canvas.width = this.W;
    canvas.height = this.H;
    this.on = false;
    this.channel = 0;
    this.t = 0;
    this.hasVideo = false;
    this.ambientRGB = [255, 168, 92];

    this.fishes = [
      { x: 40, y: 76, vx: 18, col: '#ff9b52', s: 1.0, p: 0 },
      { x: 150, y: 122, vx: -14, col: '#ffd466', s: 0.85, p: 1.8 },
      { x: 96, y: 150, vx: 12, col: '#ff7b8a', s: 0.72, p: 3.1 },
      { x: 188, y: 64, vx: -20, col: '#9bf2ff', s: 0.78, p: 4.4 }
    ];
    this.bubbles = [];
    for (var i = 0; i < 14; i++) {
      this.bubbles.push({ x: 24 + Math.random() * 182, y: Math.random() * 214, r: 1.5 + Math.random() * 3.2, vy: 14 + Math.random() * 22, p: Math.random() * TAU });
    }
  }

  TVScene.prototype.setState = function (on, channel) {
    this.on = !!on;
    this.channel = this.on ? channel : 0;
  };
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
      off.addColorStop(0, '#222832');
      off.addColorStop(0.6, '#101218');
      off.addColorStop(1, '#08090d');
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

    ctx.fillStyle = 'rgba(0,0,0,0.11)';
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
    sky.addColorStop(0, '#493c69');
    sky.addColorStop(0.45, '#c7645c');
    sky.addColorStop(0.82, '#f5a15b');
    sky.addColorStop(1, '#ffe29c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 2);

    var sunY = horizon - 14 + Math.sin(t * 0.2) * 3;
    softBlob(ctx, W * 0.5, sunY, 72, 54, '#ffdf92', 0.48);
    ctx.fillStyle = '#fff0b8';
    ctx.beginPath();
    ctx.arc(W * 0.5, sunY, 24, 0, TAU);
    ctx.fill();

    softBlob(ctx, 48 + Math.sin(t * 0.14) * 16, 46, 52, 12, '#ffbc8c', 0.45);
    softBlob(ctx, 182 - Math.sin(t * 0.12) * 14, 58, 48, 10, '#f49a7e', 0.4);

    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, '#d87a52');
    sea.addColorStop(0.45, '#7e485c');
    sea.addColorStop(1, '#2f2947');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, W, H - horizon);

    for (var i = 0; i < 16; i++) {
      var wy = horizon + 5 + i * 5.6;
      var spread = 20 + i * 2.2;
      var wx = W * 0.5 + Math.sin(t * 2.2 + i * 1.3) * 8;
      var ww = spread * (0.65 + 0.35 * Math.sin(t * 3.1 + i * 0.9));
      ctx.fillStyle = 'rgba(255,232,168,' + (0.68 - i * 0.032) + ')';
      ctx.fillRect(wx - ww / 2, wy, ww, 2.2);
    }

    ctx.strokeStyle = 'rgba(255,240,210,0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    var waveY = H - 18 + Math.sin(t * 1.6) * 4;
    ctx.moveTo(0, waveY);
    ctx.bezierCurveTo(W * 0.33, waveY - 5, W * 0.66, waveY + 5, W, waveY - 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(54,30,44,0.68)';
    ctx.lineWidth = 1.4;
    for (var b = 0; b < 2; b++) {
      var bx = ((t * (14 + b * 4) + b * 120) % (W + 40)) - 20;
      var by = 44 + b * 22 + Math.sin(t * 2 + b) * 4;
      var fl = Math.sin(t * 6 + b * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + fl);
      ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 2, by - 3, bx + 6, by + fl);
      ctx.stroke();
    }
  };

  TVScene.prototype.drawNature = function (ctx, W, H, t) {
    this.ambientRGB = [126, 200, 152];
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.6);
    sky.addColorStop(0, '#5a9cc4');
    sky.addColorStop(1, '#cbe7ec');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, ((t * 6) % (W + 100)) - 50, 44, 52, 16, '#ffffff', 0.72);
    softBlob(ctx, ((t * 4.2 + 120) % (W + 100)) - 50, 66, 44, 13, '#ffffff', 0.56);

    ctx.fillStyle = '#65988a';
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, 118);
    ctx.quadraticCurveTo(70, 82, 140, 114);
    ctx.quadraticCurveTo(190, 90, W, 112);
    ctx.lineTo(W, H); ctx.fill();

    ctx.fillStyle = '#477b59';
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, 146);
    ctx.quadraticCurveTo(115, 116, W, 142);
    ctx.lineTo(W, H); ctx.fill();

    ctx.fillStyle = '#8ccde2';
    ctx.beginPath();
    ctx.moveTo(116, 132);
    ctx.quadraticCurveTo(138, 164, 94, H);
    ctx.lineTo(148, H);
    ctx.quadraticCurveTo(156, 164, 126, 132);
    ctx.fill();
    for (var i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(108 + Math.sin(t * 2 + i) * 10, 146 + i * 11, 14, 1.8);
    }
  };

  TVScene.prototype.drawAquarium = function (ctx, W, H, t) {
    this.ambientRGB = [88, 178, 236];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#10567d');
    bg.addColorStop(0.55, '#0b3a5c');
    bg.addColorStop(1, '#07223a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (var r = 0; r < 4; r++) {
      var rx = 36 + r * 54 + Math.sin(t * 0.8 + r) * 14;
      var rg = ctx.createLinearGradient(rx, 0, rx - 20, H * 0.78);
      rg.addColorStop(0, 'rgba(170,236,255,0.22)');
      rg.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - 12, 0); ctx.lineTo(rx + 14, 0);
      ctx.lineTo(rx + 2, H * 0.8); ctx.lineTo(rx - 32, H * 0.8);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#2d936c';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (var w = 0; w < 6; w++) {
      var wx = 22 + w * 38;
      var sway = Math.sin(t * 1.6 + w) * 8;
      ctx.beginPath();
      ctx.moveTo(wx, H);
      ctx.quadraticCurveTo(wx + sway, H - 36, wx - sway * 0.5, H - 62 - (w % 2) * 16);
      ctx.stroke();
    }

    for (var fi = 0; fi < this.fishes.length; fi++) {
      var f = this.fishes[fi];
      var fy = f.y + Math.sin(t * 2.2 + f.p) * 5;
      var dir = f.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(f.x, fy);
      ctx.scale(dir * f.s, f.s);
      ctx.fillStyle = f.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 8, 0, 0, TAU);
      ctx.fill();
      var tailW = Math.sin(t * 8 + f.p) * 3;
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(-22, -7 + tailW); ctx.lineTo(-22, 7 + tailW);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#182430';
      ctx.beginPath();
      ctx.arc(7, -2, 1.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(210,245,255,0.68)';
    ctx.lineWidth = 1;
    for (var bi = 0; bi < this.bubbles.length; bi++) {
      var b = this.bubbles[bi];
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(t * 2 + b.p) * 3, b.y, b.r, 0, TAU);
      ctx.stroke();
    }
  };

  TVScene.prototype.drawCatTV = function (ctx, W, H, t) {
    this.ambientRGB = [255, 198, 166];
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#ffe8d4');
    bg.addColorStop(1, '#f4bfa8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    var cats = [
      { x: 56, y: 94, col: '#ec9f58', delay: 0 },
      { x: 115, y: 86, col: '#fff5e4', delay: 0.9 },
      { x: 174, y: 96, col: '#7d7888', delay: 1.8 }
    ];
    for (var i = 0; i < cats.length; i++) {
      var c = cats[i];
      var bob = Math.sin(t * 2.4 + c.delay) * 4;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.fillStyle = c.col;
      ctx.beginPath();
      ctx.moveTo(-20, -8); ctx.lineTo(-22, -28); ctx.lineTo(-6, -16);
      ctx.moveTo(20, -8); ctx.lineTo(22, -28); ctx.lineTo(6, -16);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 18, 0, 0, TAU);
      ctx.fill();
      var blink = Math.sin(t * 1.1 + c.delay * 2) > 0.92;
      ctx.strokeStyle = c.col === '#7d7888' ? '#f7f1e6' : '#3d2a20';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 2;
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(-11, -2); ctx.lineTo(-5, -2);
        ctx.moveTo(5, -2); ctx.lineTo(11, -2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-8, -2, 2.4, 0, TAU);
        ctx.arc(8, -2, 2.4, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 4, 3, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    var yarnX = 48 + (Math.sin(t * 1.4) * 0.5 + 0.5) * (W - 96);
    ctx.fillStyle = '#d96b6b';
    ctx.beginPath();
    ctx.arc(yarnX, 152, 11, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffd5d5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(yarnX, 152, 6, t * 2, t * 2 + 4);
    ctx.stroke();

    ctx.fillStyle = '#7c4334';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAT TV · 慢猫时光', W / 2, 190);
  };

  TVScene.prototype.drawFireplaceTV = function (ctx, W, H, t) {
    var fl = Math.sin(t * 6.5) * 14;
    this.ambientRGB = [255, Math.round(145 + fl), 66];
    ctx.fillStyle = '#180c08';
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W / 2, H * 0.68, 108, 92, '#ff7d26', 0.45 + 0.1 * Math.sin(t * 5));
    ctx.fillStyle = '#4c2918';
    ctx.fillRect(46, 154, 138, 18);
    ctx.fillStyle = '#683921';
    ctx.fillRect(62, 144, 106, 14);
    var tongues = [
      [W * 0.5, 148, 28, 86, '#ff7d28', 0],
      [W * 0.38, 150, 20, 62, '#ff9836', 1.4],
      [W * 0.62, 150, 22, 66, '#ff8a2e', 2.6],
      [W * 0.5, 150, 15, 52, '#ffe18c', 0.7]
    ];
    for (var i = 0; i < tongues.length; i++) {
      var tg = tongues[i];
      var sw = Math.sin(t * 6 + tg[5]) * 7;
      var sh = tg[3] * (0.9 + 0.14 * Math.sin(t * 8.4 + tg[5]));
      ctx.fillStyle = tg[4];
      ctx.beginPath();
      ctx.moveTo(tg[0] - tg[2], tg[1]);
      ctx.quadraticCurveTo(tg[0] - tg[2] * 0.6, tg[1] - sh * 0.55, tg[0] + sw, tg[1] - sh);
      ctx.quadraticCurveTo(tg[0] + tg[2] * 0.6, tg[1] - sh * 0.55, tg[0] + tg[2], tg[1]);
      ctx.closePath();
      ctx.fill();
    }
  };

  TVScene.prototype.drawRetroAnime = function (ctx, W, H, t) {
    this.ambientRGB = [226, 188, 136];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e2438');
    bg.addColorStop(0.65, '#3b3c54');
    bg.addColorStop(1, '#1a1a24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    var scroll = (t * 22) % 160;
    ctx.fillStyle = '#121520';
    for (var i = -1; i < 3; i++) {
      var bx = i * 160 - scroll;
      ctx.fillRect(bx + 10, 82, 34, 62);
      ctx.fillRect(bx + 52, 68, 42, 76);
      ctx.fillRect(bx + 104, 90, 46, 54);
      ctx.fillStyle = '#ffd584';
      ctx.fillRect(bx + 18, 94, 8, 8);
      ctx.fillRect(bx + 62, 82, 9, 9);
      ctx.fillRect(bx + 76, 102, 8, 8);
      ctx.fillRect(bx + 116, 104, 10, 8);
      ctx.fillStyle = '#121520';
    }

    ctx.fillStyle = '#7c4332';
    ctx.fillRect(30, 118, 170, 46);
    ctx.fillStyle = '#ffdfa0';
    for (var w = 0; w < 5; w++) ctx.fillRect(42 + w * 31, 126, 22, 18);
    ctx.fillStyle = '#09090c';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillRect(0, H - 36, W, 36);
    var sub = ANIME_SUBS[Math.floor(t / 4.2) % ANIME_SUBS.length];
    ctx.fillStyle = '#f5eedc';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, W / 2, H - 14);
  };

  TVScene.prototype.drawNightRadio = function (ctx, W, H, t) {
    this.ambientRGB = [178, 152, 224];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1a152e');
    bg.addColorStop(1, '#2d2142');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    softBlob(ctx, W * 0.5, H * 0.42, 86, 60, '#b894f6', 0.2);

    ctx.fillStyle = '#ffdca2';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FM 98.6 · 深夜电台', W / 2, 42);

    ctx.strokeStyle = 'rgba(255,220,162,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, 58); ctx.lineTo(W - 24, 58);
    ctx.stroke();
    ctx.fillStyle = '#ff8e72';
    ctx.fillRect(W * 0.52 + Math.sin(t * 0.4) * 8, 52, 2.5, 12);

    var bars = 15;
    for (var i = 0; i < bars; i++) {
      var bh = 12 + Math.abs(Math.sin(t * 2.6 + i * 0.65) * Math.cos(t * 1.1 - i * 0.3)) * 50;
      var bx = 28 + i * 12;
      ctx.fillStyle = 'rgba(255,214,148,' + (0.45 + (bh / 64) * 0.5) + ')';
      ctx.fillRect(bx, 134 - bh, 7, bh);
    }

    var line = RADIO_LINES[Math.floor(t / 5) % RADIO_LINES.length];
    ctx.fillStyle = 'rgba(248,236,214,0.88)';
    ctx.font = '11px serif';
    ctx.fillText(line.slice(0, 16), W / 2, 168);
    if (line.length > 16) ctx.fillText(line.slice(16), W / 2, 186);
  };

  TVScene.prototype.drawLocalVideo = function (ctx, W, H, t) {
    this.ambientRGB = [194, 206, 232];
    if (this.hasVideo && this.video && this.video.readyState >= 2) {
      var vw = this.video.videoWidth || W;
      var vh = this.video.videoHeight || H;
      var scale = Math.max(W / vw, H / vh);
      var dw = vw * scale, dh = vh * scale;
      ctx.drawImage(this.video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return;
    }
    ctx.fillStyle = '#151b26';
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W / 2, H / 2, 82, 62, '#88b4e6', 0.16 + 0.05 * Math.sin(t * 2));
    ctx.strokeStyle = 'rgba(255,226,174,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.42, 22, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffe0a8';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 6, H * 0.42 - 9);
    ctx.lineTo(W / 2 + 10, H * 0.42);
    ctx.lineTo(W / 2 - 6, H * 0.42 + 9);
    ctx.closePath();
    ctx.fill();
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2dfc0';
    ctx.fillText('本地视频频道', W / 2, H * 0.72);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = 'rgba(242,223,192,0.7)';
    ctx.fillText('打开电视遥控器选择文件', W / 2, H * 0.84);
  };

  global.CozyArt = {
    WeatherScene: WeatherScene,
    GlassFogCanvas: GlassFogCanvas,
    FireScene: FireScene,
    TVScene: TVScene
  };
})(typeof window !== 'undefined' ? window : globalThis);
