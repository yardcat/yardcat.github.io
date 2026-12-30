/* 檐下 · 2.5D 窗外天气、起雾玻璃涂鸦、壁炉火焰与 8 频道电视渲染引擎 */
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

  /* ================= 1. 2.5D 窗外天气（7 种天气 + 多层视差） ================= */
  var WEATHER_PALETTES = {
    rain: {
      skyTop: '#081426', skyMid: '#152d43', skyBot: '#2d4b5e',
      mountainFar: '#0f2133', mountainNear: '#0b1928',
      treeFar: '#0d202f', treeNear: '#07141e',
      ground: '#162d3a', ground2: '#0a1721',
      cloud: '#4c687d', glow: '#ffc76e', mist: '#7ca3be',
      snowy: false, stars: false, moon: false, sun: false, fogAlpha: 0.14
    },
    heavy_rain: {
      skyTop: '#060e1c', skyMid: '#132434', skyBot: '#2a3e4d',
      mountainFar: '#162736', mountainNear: '#0d1b28',
      treeFar: '#10212e', treeNear: '#09151e',
      ground: '#142632', ground2: '#09141c',
      cloud: '#566d7e', glow: '#ffbe66', mist: '#9ab4c6',
      snowy: false, stars: false, moon: false, sun: false, fogAlpha: 0.36
    },
    thunder: {
      skyTop: '#050914', skyMid: '#111a2c', skyBot: '#222f45',
      mountainFar: '#111a2c', mountainNear: '#0a111f',
      treeFar: '#0c1524', treeNear: '#060c16',
      ground: '#121d2b', ground2: '#070e17',
      cloud: '#43526e', glow: '#ffbe68', mist: '#7d92b2',
      snowy: false, stars: false, moon: false, sun: false, fogAlpha: 0.32
    },
    snow: {
      skyTop: '#070e29', skyMid: '#16234d', skyBot: '#354878',
      mountainFar: '#273666', mountainNear: '#1b2852',
      treeFar: '#1d2d57', treeNear: '#111c3c',
      ground: '#cfd9f2', ground2: '#8f9fc9',
      cloud: '#5c6d9c', glow: '#ffd78e', mist: '#c7d5f4',
      snowy: true, stars: true, moon: true, sun: false, fogAlpha: 0.16
    },
    blizzard: {
      skyTop: '#16213c', skyMid: '#2c3d62', skyBot: '#5e7399',
      mountainFar: '#3d4f78', mountainNear: '#2b3b60',
      treeFar: '#2d3f64', treeNear: '#1c2947',
      ground: '#dfe7f8', ground2: '#a4b4d6',
      cloud: '#8ca0c4', glow: '#ffd386', mist: '#dce6fa',
      snowy: true, stars: false, moon: false, sun: false, fogAlpha: 0.44
    },
    clear_night: {
      skyTop: '#04091b', skyMid: '#0c1a3c', skyBot: '#203763',
      mountainFar: '#13244a', mountainNear: '#0c1936',
      treeFar: '#0f1f40', treeNear: '#081228',
      ground: '#182b47', ground2: '#0c182c',
      cloud: '#354b76', glow: '#ffdc96', mist: '#6f8ec2',
      snowy: false, stars: true, moon: true, sun: false, fogAlpha: 0.08
    },
    morning: {
      skyTop: '#6d94be', skyMid: '#c4b8c8', skyBot: '#f8d2a2',
      mountainFar: '#7e93b2', mountainNear: '#536c88',
      treeFar: '#4d6a7b', treeNear: '#2f4854',
      ground: '#7e9485', ground2: '#4d6259',
      cloud: '#ffefd9', glow: '#ffe29c', mist: '#ffebd0',
      snowy: false, stars: false, moon: false, sun: true, fogAlpha: 0.22
    }
  };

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
    this.snowDepth = 0.35;
    this.parallaxX = 0;
    this.parallaxY = 0;

    // 闪电与流星状态
    this.flash = 0;
    this.bolt = null;
    this.nextLightning = 4.5;
    this.meteors = [];
    this.nextMeteor = 3.2;

    this.stars = [];
    this.farPines = [];
    this.midPines = [];
    this.village = [];
    this.dropsFar = [];
    this.dropsNear = [];
    this.droplets = [];
    this.streams = [];
    this.flakesFar = [];
    this.flakesNear = [];
    this.birds = [];

    this.buildStaticLandscape();
    this.initParticles();
  }

  WeatherScene.prototype.resizeCanvas = function () {
    var scale = this.powerSaver ? 1.25 : 2;
    this.dpr = scale;
    this.canvas.width = Math.round(this.W * scale);
    this.canvas.height = Math.round(this.H * scale);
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
    if (WEATHER_PALETTES[weather]) this.weather = weather;
    if (phase) this.phase = phase;
    if (typeof snowDepth === 'number') this.snowDepth = clamp(snowDepth, 0, 1);
    if (changed) {
      this.flash = 0;
      this.bolt = null;
      this.nextLightning = 2.4 + Math.random() * 4.5;
      this.initParticles();
    }
  };

  WeatherScene.prototype.buildStaticLandscape = function () {
    var r = rng(2026);
    var i;
    for (i = 0; i < 68; i++) {
      this.stars.push({
        x: -20 + r() * (this.W + 40),
        y: 8 + r() * 140,
        r: 0.55 + r() * 1.35,
        p: r() * TAU,
        tw: 0.9 + r() * 2.1
      });
    }
    var x = -35;
    while (x < this.W + 45) {
      this.farPines.push({ x: x, h: 20 + r() * 22 });
      x += 12 + r() * 11;
    }
    x = -40;
    while (x < this.W + 45) {
      this.midPines.push({ x: x, h: 30 + r() * 28 });
      x += 22 + r() * 18;
    }
    // 远处亮着零星暖黄灯火的小村庄（4 间错落小木屋）
    this.village = [
      { x: 118, y: 214, w: 22, h: 14, smoke: true },
      { x: 148, y: 218, w: 18, h: 12, smoke: false },
      { x: 306, y: 212, w: 26, h: 16, smoke: true },
      { x: 340, y: 217, w: 20, h: 13, smoke: false },
      { x: 368, y: 221, w: 15, h: 10, smoke: false }
    ];
    for (i = 0; i < 4; i++) {
      this.birds.push({ x: 60 + i * 95, y: 54 + (i % 2) * 24, speed: 12 + i * 3, p: i * 1.7 });
    }
  };

  WeatherScene.prototype.initParticles = function () {
    var r = rng(this.weather.length * 137 + 91);
    var W = this.W, H = this.H;
    var factor = this.powerSaver ? 0.52 : 1;
    var i;
    this.dropsFar = [];
    this.dropsNear = [];
    this.droplets = [];
    this.streams = [];
    this.flakesFar = [];
    this.flakesNear = [];

    if (this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'thunder') {
      var heavy = this.weather !== 'rain';
      var farN = Math.round((heavy ? 120 : 68) * factor);
      var nearN = Math.round((heavy ? 95 : 48) * factor);
      var dropN = Math.round((heavy ? 24 : 18) * factor);
      var streamN = heavy ? Math.round(12 * factor) : 0;

      for (i = 0; i < farN; i++) {
        this.dropsFar.push({
          x: r() * (W + 120) - 40, y: r() * H,
          len: (heavy ? 11 : 7) + r() * 9,
          speed: (heavy ? 270 : 190) + r() * 140,
          alpha: (heavy ? 0.24 : 0.16) + r() * 0.22,
          w: 0.6 + r() * 0.45
        });
      }
      for (i = 0; i < nearN; i++) {
        this.dropsNear.push({
          x: r() * (W + 140) - 50, y: r() * H,
          len: (heavy ? 18 : 11) + r() * 15,
          speed: (heavy ? 390 : 280) + r() * 200,
          alpha: (heavy ? 0.34 : 0.25) + r() * 0.35,
          w: (heavy ? 1.1 : 0.85) + r() * 0.8
        });
      }
      for (i = 0; i < dropN; i++) {
        this.droplets.push({
          x: 16 + r() * (W - 32), y: r() * H,
          r: 1.5 + r() * 2.5,
          speed: (heavy ? 10 : 3) + r() * (heavy ? 22 : 10),
          trail: 8 + r() * 24,
          wob: r() * TAU
        });
      }
      for (i = 0; i < streamN; i++) {
        this.streams.push({
          x: 24 + r() * (W - 48), y: r() * H,
          len: 34 + r() * 58,
          speed: 38 + r() * 44,
          w: 1.2 + r() * 1.1,
          phase: r() * TAU
        });
      }
    } else if (this.weather === 'snow' || this.weather === 'blizzard') {
      var blizz = this.weather === 'blizzard';
      var sFarN = Math.round((blizz ? 130 : 84) * factor);
      var sNearN = Math.round((blizz ? 96 : 58) * factor);
      for (i = 0; i < sFarN; i++) {
        this.flakesFar.push({
          x: r() * (W + 60) - 30, y: r() * H,
          r: 0.8 + r() * 1.35,
          speed: (blizz ? 36 : 14) + r() * (blizz ? 42 : 18),
          wind: (blizz ? 95 : 8) + r() * (blizz ? 75 : 10),
          p: r() * TAU, wob: 0.7 + r() * 1.4,
          alpha: 0.35 + r() * 0.38
        });
      }
      for (i = 0; i < sNearN; i++) {
        this.flakesNear.push({
          x: r() * (W + 80) - 40, y: r() * H,
          r: 1.8 + r() * (blizz ? 3.2 : 2.5),
          speed: (blizz ? 55 : 22) + r() * (blizz ? 56 : 26),
          wind: (blizz ? 145 : 14) + r() * (blizz ? 95 : 16),
          p: r() * TAU, wob: 0.5 + r() * 1.1,
          alpha: 0.58 + r() * 0.4
        });
      }
    }
  };

  WeatherScene.prototype.triggerLightning = function () {
    this.flash = 1.0;
    // 生成分叉闪电折线
    var startX = 70 + Math.random() * (this.W - 140);
    var pts = [{ x: startX, y: 0 }];
    var x = startX, y = 0;
    var branch = null;
    while (y < 195) {
      y += 16 + Math.random() * 20;
      x += (Math.random() - 0.5) * 32;
      pts.push({ x: x, y: y });
      if (!branch && y > 60 && y < 130 && Math.random() < 0.7) {
        var bx = x, by = y;
        branch = [{ x: bx, y: by }];
        for (var k = 0; k < 3; k++) {
          by += 15 + Math.random() * 16;
          bx += (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 16);
          branch.push({ x: bx, y: by });
        }
      }
    }
    this.bolt = { pts: pts, branch: branch, life: 0.28 };
    if (this.cb.onLightning) this.cb.onLightning(1.0);
    var delayMs = 1300 + Math.random() * 2200;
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
        g.y += g.speed * (0.7 + 0.5 * Math.sin(this.t * 1.4 + g.wob)) * dt;
        g.x += Math.sin(this.t * 2.2 + g.wob) * 1.2 * dt;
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
          this.nextLightning = 6.5 + Math.random() * 9.5;
        }
      }
    } else if (this.weather === 'snow' || this.weather === 'blizzard') {
      for (i = 0; i < this.flakesFar.length; i++) {
        var ff = this.flakesFar[i];
        ff.y += ff.speed * dt;
        ff.x += (ff.wind + Math.sin(this.t * ff.wob + ff.p) * 12) * dt;
        if (ff.y > H + 8) { ff.y = -8; ff.x = Math.random() * (W + 80) - 40; }
        if (ff.x > W + 30) ff.x = -25;
        if (ff.x < -30) ff.x = W + 25;
      }
      for (i = 0; i < this.flakesNear.length; i++) {
        var fn = this.flakesNear[i];
        fn.y += fn.speed * dt;
        fn.x += (fn.wind + Math.sin(this.t * fn.wob + fn.p) * 18) * dt;
        if (fn.y > H + 14) { fn.y = -12; fn.x = Math.random() * (W + 100) - 50; }
        if (fn.x > W + 40) fn.x = -35;
        if (fn.x < -40) fn.x = W + 35;
      }
    } else if (this.weather === 'clear_night') {
      this.nextMeteor -= dt;
      if (this.nextMeteor <= 0) {
        this.nextMeteor = 4.2 + Math.random() * 6.5;
        this.meteors.push({
          x: 80 + Math.random() * (W - 140),
          y: 16 + Math.random() * 75,
          vx: -(160 + Math.random() * 90),
          vy: 55 + Math.random() * 45,
          life: 0, max: 0.75 + Math.random() * 0.35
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
        if (b.x > W + 30) { b.x = -30; b.y = 38 + Math.random() * 62; }
      }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.8);
    if (this.bolt) {
      this.bolt.life -= dt;
      if (this.bolt.life <= 0) this.bolt = null;
    }
  };

  WeatherScene.prototype.getFlash = function () { return this.flash; };

  WeatherScene.prototype.pine = function (ctx, x, baseY, h, color, snowy, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x - h * 0.04, baseY - h * 0.14, h * 0.08, h * 0.14);
    var tiers = [
      [baseY - h, baseY - h * 0.56, h * 0.24],
      [baseY - h * 0.78, baseY - h * 0.32, h * 0.32],
      [baseY - h * 0.54, baseY - h * 0.09, h * 0.40]
    ];
    for (var i = 0; i < tiers.length; i++) {
      var apex = tiers[i][0], base = tiers[i][1], hw = tiers[i][2];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, apex);
      ctx.lineTo(x + hw, base);
      ctx.quadraticCurveTo(x, base + h * 0.04, x - hw, base);
      ctx.closePath();
      ctx.fill();
      if (snowy) {
        var capH = (base - apex) * 0.44;
        var capW = hw * 0.44;
        ctx.fillStyle = 'rgba(244,248,255,0.84)';
        ctx.beginPath();
        ctx.moveTo(x, apex);
        ctx.lineTo(x + capW, apex + capH);
        ctx.quadraticCurveTo(x, apex + capH + h * 0.03, x - capW, apex + capH);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  };

  WeatherScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var pal = WEATHER_PALETTES[this.weather] || WEATHER_PALETTES.snow;
    var px = this.parallaxX;
    var py = this.parallaxY;
    var snowy = pal.snowy;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // ===== L1: 远景天空、星星、月亮/朝阳（最小视差 ±3px） =====
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.85);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 雷电照亮天空
    if (this.flash > 0.01) {
      ctx.fillStyle = 'rgba(220,235,255,' + (this.flash * 0.55) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    var farOffX = -px * 3.5;
    var farOffY = -py * 2;

    if (pal.stars) {
      var starMul = this.weather === 'clear_night' ? 1.0 : 0.6;
      for (var i = 0; i < this.stars.length; i++) {
        var st = this.stars[i];
        ctx.globalAlpha = clamp((0.35 + 0.55 * Math.sin(t * st.tw + st.p)) * starMul, 0, 1);
        ctx.fillStyle = '#f8f2e2';
        ctx.beginPath();
        ctx.arc(st.x + farOffX, st.y + farOffY, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 晴夜流星
    if (this.weather === 'clear_night' && this.meteors.length) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var mi = 0; mi < this.meteors.length; mi++) {
        var mt = this.meteors[mi];
        var mp = mt.life / mt.max;
        var ma = Math.sin(mp * Math.PI);
        var mx = mt.x + farOffX, my = mt.y + farOffY;
        var mg = ctx.createLinearGradient(mx, my, mx - mt.vx * 0.24, my - mt.vy * 0.24);
        mg.addColorStop(0, 'rgba(255,252,235,' + (ma * 0.95) + ')');
        mg.addColorStop(1, 'rgba(180,210,255,0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - mt.vx * 0.24, my - mt.vy * 0.24);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 月亮或清晨朝阳
    if (pal.moon) {
      var moonX = 338 + farOffX, moonY = 58 + farOffY;
      softBlob(ctx, moonX, moonY, 64, 64, pal.glow, this.weather === 'clear_night' ? 0.28 : 0.2);
      ctx.fillStyle = '#faf3df';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, TAU);
      ctx.fill();
      if (this.weather === 'clear_night') {
        ctx.fillStyle = pal.skyMid;
        ctx.beginPath();
        ctx.arc(moonX + 6, moonY - 4, 13, 0, TAU);
        ctx.fill();
      }
    } else if (pal.sun) {
      var sunX = 310 + farOffX, sunY = 112 + farOffY;
      softBlob(ctx, sunX, sunY, 140, 105, '#ffe4a8', 0.45);
      softBlob(ctx, sunX, sunY, 65, 58, '#fff7dc', 0.65);
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 20, 0, TAU);
      ctx.fill();
      // 清晨飞鸟剪影
      ctx.strokeStyle = 'rgba(72,66,78,0.52)';
      ctx.lineWidth = 1.3;
      for (var bi = 0; bi < this.birds.length; bi++) {
        var bd = this.birds[bi];
        var flap = Math.sin(t * 5.2 + bd.p) * 3;
        ctx.beginPath();
        ctx.moveTo(bd.x - 6, bd.y + flap);
        ctx.quadraticCurveTo(bd.x - 2, bd.y - 3, bd.x, bd.y);
        ctx.quadraticCurveTo(bd.x + 2, bd.y - 3, bd.x + 6, bd.y + flap);
        ctx.stroke();
      }
    }

    // 远云
    var clouds = [[72, 54, 102, 28, 0.28], [220, 40, 128, 28, 0.22], [380, 74, 96, 26, 0.25], [150, 96, 90, 22, 0.18]];
    for (var ci = 0; ci < clouds.length; ci++) {
      var cl = clouds[ci];
      var drift = Math.sin(t * 0.05 + ci * 1.4) * 14;
      softBlob(ctx, cl[0] + drift + farOffX * 1.4, cl[1] + farOffY, cl[2], cl[3], pal.cloud, cl[4] * (this.weather === 'clear_night' ? 0.45 : 1.1));
    }

    // 闪电分叉
    if (this.bolt) {
      ctx.save();
      var ba = clamp(this.bolt.life / 0.28, 0, 1);
      ctx.strokeStyle = 'rgba(235,244,255,' + ba + ')';
      ctx.shadowColor = '#a8d0ff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (var pi = 0; pi < this.bolt.pts.length; pi++) {
        var pt = this.bolt.pts[pi];
        if (pi === 0) ctx.moveTo(pt.x + farOffX, pt.y);
        else ctx.lineTo(pt.x + farOffX, pt.y);
      }
      ctx.stroke();
      if (this.bolt.branch) {
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (var bk = 0; bk < this.bolt.branch.length; bk++) {
          var bp = this.bolt.branch[bk];
          if (bk === 0) ctx.moveTo(bp.x + farOffX, bp.y);
          else ctx.lineTo(bp.x + farOffX, bp.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ===== L2: 远山（视差 ±9px） =====
    var mtOffX = -px * 9;
    var mtOffY = -py * 3;
    ctx.save();
    ctx.translate(mtOffX, mtOffY);
    ctx.fillStyle = pal.mountainFar;
    ctx.beginPath();
    ctx.moveTo(-40, H);
    ctx.lineTo(-40, 185);
    for (var mx = -40; mx <= W + 40; mx += 12) {
      var my = 178 - 28 * Math.sin(mx * 0.012 + 0.9) - 13 * Math.sin(mx * 0.032 + 0.4);
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(W + 40, H);
    ctx.closePath();
    ctx.fill();

    // 雪山远脊微亮边
    if (snowy) {
      ctx.strokeStyle = 'rgba(230,240,255,0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var sx = -40; sx <= W + 40; sx += 12) {
        var sy = 178 - 28 * Math.sin(sx * 0.012 + 0.9) - 13 * Math.sin(sx * 0.032 + 0.4);
        if (sx === -40) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // 近一层山坡
    ctx.fillStyle = pal.mountainNear;
    ctx.beginPath();
    ctx.moveTo(-40, H);
    ctx.lineTo(-40, 212);
    for (var mx2 = -40; mx2 <= W + 40; mx2 += 12) {
      var my2 = 208 - 17 * Math.sin(mx2 * 0.017 + 2.7) - 8 * Math.sin(mx2 * 0.044);
      ctx.lineTo(mx2, my2);
    }
    ctx.lineTo(W + 40, H);
    ctx.closePath();
    ctx.fill();

    // 山间雨雾 / 晨雾 / 暴雪雾
    if (pal.fogAlpha > 0) {
      var fog = ctx.createLinearGradient(0, 140, 0, 235);
      fog.addColorStop(0, hexA(pal.mist, 0));
      fog.addColorStop(0.6, hexA(pal.mist, pal.fogAlpha * 0.72));
      fog.addColorStop(1, hexA(pal.mist, pal.fogAlpha));
      ctx.fillStyle = fog;
      ctx.fillRect(-40, 140, W + 80, 100);
    }
    ctx.restore();

    // ===== L3: 中景松林 + 远处小村庄暖黄灯火（视差 ±16px） =====
    var midOffX = -px * 16;
    var midOffY = -py * 4.5;
    ctx.save();
    ctx.translate(midOffX, midOffY);

    for (var fp = 0; fp < this.farPines.length; fp++) {
      this.pine(ctx, this.farPines[fp].x, 224, this.farPines[fp].h, pal.treeFar, snowy, 0.92);
    }

    // 山谷地面
    var gGrad = ctx.createLinearGradient(0, 210, 0, H + 20);
    gGrad.addColorStop(0, pal.ground);
    gGrad.addColorStop(1, pal.ground2);
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.moveTo(-40, 220);
    ctx.bezierCurveTo(90, 208, 190, 224, 290, 215);
    ctx.bezierCurveTo(360, 209, 430, 222, W + 40, 214);
    ctx.lineTo(W + 40, H + 20);
    ctx.lineTo(-40, H + 20);
    ctx.closePath();
    ctx.fill();

    // 远处亮着零星暖黄灯火的小村庄
    var nightFactor = this.weather === 'morning' ? 0.25 : 1.0;
    for (var vi = 0; vi < this.village.length; vi++) {
      var v = this.village[vi];
      var twinkle = 0.84 + 0.16 * Math.sin(t * 1.8 + vi * 2.1);
      // 灯光暖晕
      softBlob(ctx, v.x, v.y - v.h * 0.45, v.w * 1.35, v.w * 0.95, pal.glow, 0.34 * nightFactor * twinkle);
      // 屋身
      ctx.fillStyle = pal.treeNear;
      ctx.fillRect(v.x - v.w / 2, v.y - v.h, v.w, v.h);
      // 屋顶
      ctx.beginPath();
      ctx.moveTo(v.x - v.w * 0.68, v.y - v.h + 1);
      ctx.lineTo(v.x, v.y - v.h - v.h * 0.68);
      ctx.lineTo(v.x + v.w * 0.68, v.y - v.h + 1);
      ctx.closePath();
      ctx.fill();
      if (snowy) {
        ctx.fillStyle = 'rgba(246,250,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(v.x - v.w * 0.68, v.y - v.h + 1);
        ctx.lineTo(v.x, v.y - v.h - v.h * 0.68);
        ctx.lineTo(v.x + v.w * 0.68, v.y - v.h + 1);
        ctx.lineTo(v.x + v.w * 0.5, v.y - v.h + 2);
        ctx.lineTo(v.x, v.y - v.h - v.h * 0.42);
        ctx.lineTo(v.x - v.w * 0.5, v.y - v.h + 2);
        ctx.closePath();
        ctx.fill();
      }
      // 暖黄色小窗格灯火
      ctx.fillStyle = hexA(pal.glow, 0.95 * nightFactor * twinkle);
      ctx.fillRect(v.x - v.w * 0.28, v.y - v.h * 0.64, Math.max(3, v.w * 0.22), Math.max(3, v.h * 0.34));
      if (v.w >= 20) {
        ctx.fillRect(v.x + v.w * 0.08, v.y - v.h * 0.6, Math.max(2.5, v.w * 0.18), Math.max(2.5, v.h * 0.3));
      }
      // 淡淡炊烟
      if (v.smoke) {
        for (var sk = 0; sk < 3; sk++) {
          var sp = ((t * 0.25 + sk * 0.33) % 1);
          ctx.fillStyle = 'rgba(235,240,250,' + ((1 - sp) * 0.18) + ')';
          ctx.beginPath();
          ctx.arc(v.x + v.w * 0.26 + Math.sin(t + sk) * 4 + sp * 10, v.y - v.h * 1.6 - sp * 22, 2 + sp * 4.5, 0, TAU);
          ctx.fill();
        }
      }
    }

    // 中景松树
    for (var mp2 = 0; mp2 < this.midPines.length; mp2++) {
      var mpp = this.midPines[mp2];
      // 避开正中村庄视线
      if (mpp.x > 102 && mpp.x < 166) continue;
      if (mpp.x > 290 && mpp.x < 382) continue;
      this.pine(ctx, mpp.x, 246, mpp.h, pal.treeNear, snowy, 0.96);
    }
    ctx.restore();

    // ===== L4: 远景雨雪粒子 + 近处大松树剪影（视差 ±24px） =====
    if (this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'thunder') {
      this.drawRainLayer(ctx, this.dropsFar, this.weather === 'rain' ? 0.22 : 0.36);
    } else if (snowy) {
      this.drawSnowLayer(ctx, this.flakesFar, false);
    }

    var nearOffX = -px * 24;
    var nearOffY = -py * 6;
    ctx.save();
    ctx.translate(nearOffX, nearOffY);
    var nearPines = [
      [14, 286, 108], [56, 276, 82], [408, 280, 96], [448, 290, 114]
    ];
    for (var np = 0; np < nearPines.length; np++) {
      this.pine(ctx, nearPines[np][0], nearPines[np][1], nearPines[np][2], pal.treeNear, snowy, 1);
    }
    ctx.restore();

    // ===== L5: 近景雨雪粒子 + 晨光光束 + 玻璃水珠与水流 =====
    if (this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'thunder') {
      this.drawRainLayer(ctx, this.dropsNear, this.weather === 'rain' ? 0.26 : 0.42);
      this.drawGlassRain(ctx, pal);
    } else if (snowy) {
      this.drawSnowLayer(ctx, this.flakesNear, true);
      if (this.weather === 'blizzard') {
        var bHaze = ctx.createLinearGradient(0, 0, W, H);
        bHaze.addColorStop(0, 'rgba(235,244,255,0.16)');
        bHaze.addColorStop(0.5, 'rgba(220,235,255,0.06)');
        bHaze.addColorStop(1, 'rgba(235,244,255,0.22)');
        ctx.fillStyle = bHaze;
        ctx.fillRect(0, 0, W, H);
      }
    } else if (this.weather === 'morning') {
      // 清晨斜射阳光光束
      ctx.save();
      var beam = ctx.createLinearGradient(340, 0, 110, H);
      beam.addColorStop(0, 'rgba(255,244,205,0.28)');
      beam.addColorStop(0.65, 'rgba(255,232,175,0.10)');
      beam.addColorStop(1, 'rgba(255,232,175,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(230, 0);
      ctx.lineTo(440, 0);
      ctx.lineTo(250, H);
      ctx.lineTo(30, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 窗台底部积雪（随 snowDepth 渐厚）
    if (this.snowDepth > 0.02) {
      var sd = this.snowDepth;
      var sillH = 8 + sd * 24;
      ctx.save();
      ctx.fillStyle = 'rgba(242,248,255,' + (0.62 + sd * 0.34) + ')';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - sillH * 0.72);
      ctx.bezierCurveTo(95, H - sillH * 1.15, 175, H - sillH * 0.65, 235, H - sillH * 0.95);
      ctx.bezierCurveTo(305, H - sillH * 1.2, 385, H - sillH * 0.7, W, H - sillH * 0.88);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      // 柔和的雪顶阴影层
      ctx.fillStyle = 'rgba(182,202,232,' + (0.35 + sd * 0.25) + ')';
      ctx.fillRect(0, H - 5, W, 6);
      ctx.restore();
    }

    // 玻璃柔和暗角与细微斜光
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.45, H * 0.3, W * 0.5, H * 0.5, W * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(3,8,16,0.38)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  };

  WeatherScene.prototype.drawRainLayer = function (ctx, list, slant) {
    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      ctx.strokeStyle = 'rgba(212,234,252,' + d.alpha + ')';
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
    // 大雨/雷雨玻璃水流
    for (i = 0; i < this.streams.length; i++) {
      var s = this.streams[i];
      var sg = ctx.createLinearGradient(s.x, s.y - s.len, s.x, s.y);
      sg.addColorStop(0, 'rgba(210,235,255,0)');
      sg.addColorStop(0.7, 'rgba(220,240,255,0.22)');
      sg.addColorStop(1, 'rgba(255,255,255,0.48)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = s.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.len);
      ctx.bezierCurveTo(
        s.x + Math.sin(s.phase) * 4, s.y - s.len * 0.65,
        s.x - Math.cos(s.phase) * 4, s.y - s.len * 0.3,
        s.x, s.y
      );
      ctx.stroke();
    }
    // 晶莹玻璃水珠
    for (i = 0; i < this.droplets.length; i++) {
      var g = this.droplets[i];
      var tg = ctx.createLinearGradient(g.x, g.y - g.trail, g.x, g.y);
      tg.addColorStop(0, 'rgba(220,238,252,0)');
      tg.addColorStop(1, 'rgba(220,238,252,0.2)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = g.r * 0.8;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - g.trail);
      ctx.lineTo(g.x, g.y);
      ctx.stroke();

      var rg = ctx.createRadialGradient(g.x - g.r * 0.3, g.y - g.r * 0.35, 0.2, g.x, g.y, g.r * 1.4);
      rg.addColorStop(0, 'rgba(255,255,255,0.68)');
      rg.addColorStop(0.5, 'rgba(204,230,248,0.28)');
      rg.addColorStop(1, 'rgba(150,196,230,0.04)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, g.r, g.r * 1.35, 0, 0, TAU);
      ctx.fill();
    }
  };

  WeatherScene.prototype.drawSnowLayer = function (ctx, list, bokeh) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (bokeh && f.r > 2.4) {
        softBlob(ctx, f.x, f.y, f.r * 2.1, f.r * 2.1, '#ffffff', f.alpha * 0.28);
      }
      ctx.fillStyle = 'rgba(250,253,255,' + f.alpha + ')';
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
    this.fogLevel = 0.28;
    this.targetFog = 0.28;
    this.dirtyStrokes = false;
    this.lastPt = null;
    this.refogAcc = 0;
    this.fillFog(0.26);
  }

  GlassFogCanvas.prototype.fillFog = function (alpha) {
    var ctx = this.ctx, W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);
    if (alpha <= 0.01) return;
    // 边缘较厚、中央微透的真实窗玻璃水雾
    var g = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.2, W * 0.5, H * 0.5, W * 0.65);
    g.addColorStop(0, 'rgba(224,236,246,' + (alpha * 0.45) + ')');
    g.addColorStop(0.65, 'rgba(226,238,248,' + (alpha * 0.78) + ')');
    g.addColorStop(1, 'rgba(232,242,250,' + Math.min(0.82, alpha * 1.15) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  GlassFogCanvas.prototype.setWeather = function (weather) {
    if (weather === 'blizzard') this.targetFog = 0.46;
    else if (weather === 'snow' || weather === 'heavy_rain' || weather === 'thunder') this.targetFog = 0.36;
    else if (weather === 'rain') this.targetFog = 0.28;
    else if (weather === 'morning') this.targetFog = 0.14;
    else this.targetFog = 0.16;
  };

  GlassFogCanvas.prototype.breatheFog = function () {
    this.fogLevel = Math.max(this.fogLevel, 0.58);
    this.fillFog(0.58);
    this.dirtyStrokes = false;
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

  GlassFogCanvas.prototype.endDraw = function () {
    this.lastPt = null;
  };

  GlassFogCanvas.prototype.eraseAt = function (x, y, radius) {
    var ctx = this.ctx;
    var r = radius || 13;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    var g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.92)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.48)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
    this.dirtyStrokes = true;
  };

  GlassFogCanvas.prototype.drawHeart = function () {
    // 贴心浪漫功能：在玻璃水雾上缓缓画一颗爱心
    if (this.fogLevel < 0.35) this.breatheFog();
    var cx = this.W * 0.34;
    var cy = this.H * 0.48;
    var scale = 3.2;
    for (var a = 0; a <= TAU; a += 0.06) {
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

    // 渐近收敛复雾算法：a_next = a*(1-k) + target*k，
    // 既让手指擦出的字和爱心在 30~40 秒内柔和消融，又保证未擦区域永不过曝发白
    var ctx = this.ctx, W = this.W, H = this.H;
    var k = clamp(step * 0.036, 0.004, 0.08);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + k.toFixed(4) + ')';
    ctx.fillRect(0, 0, W, H);

    var target = this.targetFog;
    if (target > 0.01) {
      ctx.globalCompositeOperation = 'source-over';
      var add = target * k;
      var g = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.2, W * 0.5, H * 0.5, W * 0.65);
      g.addColorStop(0, 'rgba(224,236,246,' + (add * 0.45).toFixed(4) + ')');
      g.addColorStop(0.65, 'rgba(226,238,248,' + (add * 0.78).toFixed(4) + ')');
      g.addColorStop(1, 'rgba(232,242,250,' + Math.min(0.85, add * 1.15).toFixed(4) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    this.fogLevel = lerp(this.fogLevel, target, k);
  };

  /* ================= 3. 壁炉实时火焰、火星与暗红炭火 ================= */
  function makeSprite(inner, mid, outer) {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(32, 36, 1, 32, 32, 30);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(32, 32, 30, 0, TAU);
    g.fill();
    return c;
  }

  function FireScene(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 162;
    this.H = 248;
    this.powerSaver = false;
    this.dpr = 2;
    this.resizeCanvas();
    this.fire = 72;
    this.t = 0;
    this.flames = [];
    this.embers = [];
    this.acc = 0;
    this.emberAcc = 0;
    this.flicker = 0.72;
    this.spriteWarm = makeSprite('rgba(255,248,214,1)', 'rgba(255,180,70,0.92)', 'rgba(255,84,20,0)');
    this.spriteRed = makeSprite('rgba(255,205,120,0.88)', 'rgba(255,102,24,0.82)', 'rgba(180,26,6,0)');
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
    var baseX = this.W * 0.52;
    var baseY = this.H - 46;
    for (var i = 0; i < 16; i++) {
      this.embers.push({
        x: baseX + (Math.random() - 0.5) * 44,
        y: baseY - Math.random() * 16,
        vx: (Math.random() - 0.5) * 32,
        vy: -(48 + Math.random() * 72),
        life: 0, max: 0.9 + Math.random() * 1.1,
        r: 1.0 + Math.random() * 1.8, seed: Math.random() * 8
      });
    }
  };

  FireScene.prototype.update = function (dt) {
    dt = clamp(dt, 0, 0.05);
    this.t += dt;
    var intensity = clamp(this.fire / 100, 0, 1);
    var baseX = this.W * 0.52;
    var baseY = this.H - 44;
    var rateMul = this.powerSaver ? 0.55 : 1;

    // 火焰自然摇曳脉冲，用于带动整个房间的动态光影和阴影晃动
    var wave = 0.5 + 0.25 * Math.sin(this.t * 4.3) + 0.15 * Math.sin(this.t * 9.7) + 0.1 * Math.cos(this.t * 14.1);
    this.flicker = clamp(0.14 + intensity * (0.68 + wave * 0.24), 0.1, 1);

    if (intensity > 0.08) {
      this.acc += dt * (14 + intensity * 68) * rateMul;
      var guard = 0;
      while (this.acc >= 1 && guard < 8) {
        this.acc -= 1;
        guard++;
        var spread = 24 + intensity * 24;
        this.flames.push({
          x: baseX + (Math.random() - 0.5) * spread * 1.35,
          y: baseY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 12,
          vy: -(38 + Math.random() * 48) * (0.55 + intensity * 0.65),
          life: 0, max: 0.48 + Math.random() * 0.52,
          size: (8 + Math.random() * 11) * (0.55 + intensity * 0.62),
          seed: Math.random() * 10, red: Math.random() < 0.36
        });
      }
      this.emberAcc += dt * (1.0 + intensity * 4.8) * rateMul;
      while (this.emberAcc >= 1) {
        this.emberAcc -= 1;
        this.embers.push({
          x: baseX + (Math.random() - 0.5) * 48,
          y: baseY - Math.random() * 14,
          vx: (Math.random() - 0.5) * 16,
          vy: -(28 + Math.random() * 48),
          life: 0, max: 0.85 + Math.random() * 1.15,
          r: 0.9 + Math.random() * 1.4, seed: Math.random() * 6
        });
      }
    }

    var i;
    for (i = this.flames.length - 1; i >= 0; i--) {
      var f = this.flames[i];
      f.life += dt;
      if (f.life >= f.max) { this.flames.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.x += f.vx * dt + Math.sin(this.t * 5.2 + f.seed) * 12 * dt;
      f.vy *= (1 - dt * 0.42);
    }
    for (i = this.embers.length - 1; i >= 0; i--) {
      var e = this.embers[i];
      e.life += dt;
      if (e.life >= e.max) { this.embers.splice(i, 1); continue; }
      e.y += e.vy * dt;
      e.x += (e.vx + Math.sin(this.t * 4.4 + e.seed) * 16) * dt;
      e.vy *= (1 - dt * 0.25);
    }
    if (this.flames.length > 150) this.flames.splice(0, this.flames.length - 150);
  };

  FireScene.prototype.getFlicker = function () { return this.flicker; };

  FireScene.prototype.draw = function () {
    var ctx = this.ctx, W = this.W, H = this.H, t = this.t;
    var intensity = clamp(this.fire / 100, 0, 1);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var baseX = W * 0.52;
    var baseY = H - 36;

    // 1. 炉膛底部暗红炭火余烬（即便燃尽也留存柔和暗红余温）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var coalAlpha = 0.22 + intensity * 0.34 + 0.08 * Math.sin(t * 2.4);
    ctx.globalAlpha = clamp(coalAlpha, 0, 0.8);
    ctx.drawImage(this.spriteRed, baseX - 72, baseY - 46, 144, 72);

    // 暗红余炭亮点
    for (var k = 0; k < 10; k++) {
      var cx = baseX - 38 + k * 8.5;
      var cy = baseY - 2 + Math.sin(k * 2.1) * 5;
      var ca = (0.3 + intensity * 0.65) * (0.55 + 0.45 * Math.sin(t * 2.8 + k * 1.7));
      ctx.fillStyle = 'rgba(255,' + Math.round(76 + intensity * 78) + ',24,' + clamp(ca, 0, 1) + ')';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5.2, 2.5, 0, 0, TAU);
      ctx.fill();
    }

    // 2. 跳动主火焰
    for (var i = 0; i < this.flames.length; i++) {
      var f = this.flames[i];
      var p = f.life / f.max;
      var fade = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
      var r = f.size * (0.64 + Math.sin(Math.min(1, p) * Math.PI) * 0.62) * (1 - p * 0.28);
      ctx.globalAlpha = clamp(fade * (0.45 + intensity * 0.45), 0, 1);
      var sp = f.red ? this.spriteRed : this.spriteWarm;
      ctx.drawImage(sp, f.x - r * 1.9, f.y - r * 1.9, r * 3.8, r * 3.8);
    }

    // 3. 亮芯
    for (var j = 0; j < this.flames.length; j += 3) {
      var f2 = this.flames[j];
      var p2 = f2.life / f2.max;
      if (p2 > 0.58) continue;
      var r2 = f2.size * 0.52;
      ctx.globalAlpha = (1 - p2 / 0.58) * 0.55 * (0.35 + intensity * 0.65);
      ctx.drawImage(this.spriteWarm, f2.x - r2 * 1.6, f2.y - r2 * 1.6, r2 * 3.2, r2 * 3.2);
    }

    // 4. 上升火星
    for (var m = 0; m < this.embers.length; m++) {
      var e = this.embers[m];
      var ep = e.life / e.max;
      ctx.globalAlpha = (1 - ep) * 0.95;
      ctx.fillStyle = ep < 0.45 ? '#fff0b8' : '#ff9838';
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

  TVScene.prototype.setHasVideo = function (has) {
    this.hasVideo = !!has;
  };

  TVScene.prototype.getAmbientRGB = function () {
    return this.ambientRGB;
  };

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
      // 关机暗玻璃质感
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

    // 轻微复古扫描线与屏幕边缘暗角
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (var sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
    var vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, W * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  };

  // 频道 1：海边日落（画面标杆！）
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

    // 落日
    var sunY = horizon - 14 + Math.sin(t * 0.2) * 3;
    softBlob(ctx, W * 0.5, sunY, 72, 54, '#ffdf92', 0.48);
    ctx.fillStyle = '#fff0b8';
    ctx.beginPath();
    ctx.arc(W * 0.5, sunY, 24, 0, TAU);
    ctx.fill();

    // 柔云
    softBlob(ctx, 48 + Math.sin(t * 0.14) * 16, 46, 52, 12, '#ffbc8c', 0.45);
    softBlob(ctx, 182 - Math.sin(t * 0.12) * 14, 58, 48, 10, '#f49a7e', 0.4);

    // 海面
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, '#d87a52');
    sea.addColorStop(0.45, '#7e485c');
    sea.addColorStop(1, '#2f2947');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, W, H - horizon);

    // 闪烁金色落日海面碎光
    for (var i = 0; i < 16; i++) {
      var wy = horizon + 5 + i * 5.6;
      var spread = 20 + i * 2.2;
      var wx = W * 0.5 + Math.sin(t * 2.2 + i * 1.3) * 8;
      var ww = spread * (0.65 + 0.35 * Math.sin(t * 3.1 + i * 0.9));
      ctx.fillStyle = 'rgba(255,232,168,' + (0.68 - i * 0.032) + ')';
      ctx.fillRect(wx - ww / 2, wy, ww, 2.2);
    }

    // 轻柔岸浪
    ctx.strokeStyle = 'rgba(255,240,210,0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    var waveY = H - 18 + Math.sin(t * 1.6) * 4;
    ctx.moveTo(0, waveY);
    ctx.bezierCurveTo(W * 0.33, waveY - 5, W * 0.66, waveY + 5, W, waveY - 2);
    ctx.stroke();

    // 掠过海面的剪影海鸥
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

  // 频道 2：自然风景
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
    ctx.moveTo(0, H);
    ctx.lineTo(0, 118);
    ctx.quadraticCurveTo(70, 82, 140, 114);
    ctx.quadraticCurveTo(190, 90, W, 112);
    ctx.lineTo(W, H);
    ctx.fill();

    ctx.fillStyle = '#477b59';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 146);
    ctx.quadraticCurveTo(115, 116, W, 142);
    ctx.lineTo(W, H);
    ctx.fill();

    // 溪水反光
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

  // 频道 3：水族馆
  TVScene.prototype.drawAquarium = function (ctx, W, H, t) {
    this.ambientRGB = [88, 178, 236];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#10567d');
    bg.addColorStop(0.55, '#0b3a5c');
    bg.addColorStop(1, '#07223a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 顶光焦散
    ctx.save();
    for (var r = 0; r < 4; r++) {
      var rx = 36 + r * 54 + Math.sin(t * 0.8 + r) * 14;
      var rg = ctx.createLinearGradient(rx, 0, rx - 20, H * 0.78);
      rg.addColorStop(0, 'rgba(170,236,255,0.22)');
      rg.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - 12, 0);
      ctx.lineTo(rx + 14, 0);
      ctx.lineTo(rx + 2, H * 0.8);
      ctx.lineTo(rx - 32, H * 0.8);
      ctx.fill();
    }
    ctx.restore();

    // 水草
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

    // 游鱼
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
      ctx.moveTo(-12, 0);
      ctx.lineTo(-22, -7 + tailW);
      ctx.lineTo(-22, 7 + tailW);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#182430';
      ctx.beginPath();
      ctx.arc(7, -2, 1.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 气泡
    ctx.strokeStyle = 'rgba(210,245,255,0.68)';
    ctx.lineWidth = 1;
    for (var bi = 0; bi < this.bubbles.length; bi++) {
      var b = this.bubbles[bi];
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(t * 2 + b.p) * 3, b.y, b.r, 0, TAU);
      ctx.stroke();
    }
  };

  // 频道 4：猫咪频道
  TVScene.prototype.drawCatTV = function (ctx, W, H, t) {
    this.ambientRGB = [255, 198, 166];
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#ffe8d4');
    bg.addColorStop(1, '#f4bfa8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 三只可爱摇晃猫头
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

    // 滚动毛线球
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

  // 频道 5：壁炉频道
  TVScene.prototype.drawFireplaceTV = function (ctx, W, H, t) {
    var fl = Math.sin(t * 6.5) * 14;
    this.ambientRGB = [255, Math.round(145 + fl), 66];
    ctx.fillStyle = '#180c08';
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W / 2, H * 0.68, 108, 92, '#ff7d26', 0.45 + 0.1 * Math.sin(t * 5));
    // 木柴
    ctx.fillStyle = '#4c2918';
    ctx.fillRect(46, 154, 138, 18);
    ctx.fillStyle = '#683921';
    ctx.fillRect(62, 144, 106, 14);
    // 火焰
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

  // 频道 6：怀旧动画《夜班电车》
  TVScene.prototype.drawRetroAnime = function (ctx, W, H, t) {
    this.ambientRGB = [226, 188, 136];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e2438');
    bg.addColorStop(0.65, '#3b3c54');
    bg.addColorStop(1, '#1a1a24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 远景亮灯小镇剪影滚动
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

    // 复古电车窗框与暖黄车厢
    ctx.fillStyle = '#7c4332';
    ctx.fillRect(30, 118, 170, 46);
    ctx.fillStyle = '#ffdfa0';
    for (var w = 0; w < 5; w++) ctx.fillRect(42 + w * 31, 126, 22, 18);
    // 电影上下黑边与字幕
    ctx.fillStyle = '#09090c';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillRect(0, H - 36, W, 36);
    var sub = ANIME_SUBS[Math.floor(t / 4.2) % ANIME_SUBS.length];
    ctx.fillStyle = '#f5eedc';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, W / 2, H - 14);
  };

  // 频道 7：深夜电台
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

    // 频率刻线
    ctx.strokeStyle = 'rgba(255,220,162,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, 58); ctx.lineTo(W - 24, 58);
    ctx.stroke();
    ctx.fillStyle = '#ff8e72';
    ctx.fillRect(W * 0.52 + Math.sin(t * 0.4) * 8, 52, 2.5, 12);

    // 温柔律动声波柱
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

  // 频道 8：本地视频
  TVScene.prototype.drawLocalVideo = function (ctx, W, H, t) {
    this.ambientRGB = [194, 206, 232];
    if (this.hasVideo && this.video && this.video.readyState >= 2) {
      // 等比居中裁切填满电视框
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
