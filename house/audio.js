/* 檐下 · 7 路独立混音台 + 声学空间联动声音引擎（Web Audio 全程现场合成） */
(function (global) {
  'use strict';

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  var DEFAULT_VOLUMES = {
    rain: 0.75,
    fire: 0.55,
    purr: 0.30,
    wind: 0.25,
    thunder: 0.35,
    tv: 0.30,
    music: 0.45
  };

  function CozyAudio() {
    this.ctx = null;
    this.started = false;
    this.enabled = true;
    this.sleepFade = 1;

    this.volumes = Object.assign({}, DEFAULT_VOLUMES);
    this.env = {
      scenery: 'forest',
      weather: 'snow',
      fire: 72,
      curtainOpen: true,
      windowOpen: false,
      blanket: false,
      tvOn: false,
      tvChannel: 0,
      musicOn: false,
      fireProximity: 0.5,
      catNear: true,
      catPurring: true
    };

    this.master = null;
    this.blanketLP = null;
    this.outdoorLP = null;
    this.outdoorGain = null;
    this.fireBus = null;
    this.tvBus = null;
    this.musicBus = null;
    this.layers = {};

    this.crackleAcc = 0;
    this.bubbleAcc = 0;
    this.dropAcc = 0;
    this.birdAcc = 0;
    this.radioAcc = 0;
    this.radioStep = 0;
    this.applyAcc = 0;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicNext = 0;
    this.noiseBuffer = null;
    this.videoEl = null;
  }

  CozyAudio.DEFAULT_VOLUMES = DEFAULT_VOLUMES;

  CozyAudio.prototype.attachVideo = function (el) {
    this.videoEl = el;
    this.syncVideoVolume();
  };

  CozyAudio.prototype.setVolume = function (key, val) {
    if (!(key in this.volumes)) return;
    this.volumes[key] = clamp(Number(val), 0, 1);
    this.apply(false);
    this.syncVideoVolume();
  };

  CozyAudio.prototype.setVolumes = function (map) {
    if (!map || typeof map !== 'object') return;
    for (var k in this.volumes) {
      if (k in map && Number.isFinite(Number(map[k]))) {
        this.volumes[k] = clamp(Number(map[k]), 0, 1);
      }
    }
    this.apply(false);
    this.syncVideoVolume();
  };

  CozyAudio.prototype.setSleepFade = function (v) {
    this.sleepFade = clamp(Number(v), 0, 1);
    this.applyMaster();
    this.syncVideoVolume();
  };

  CozyAudio.prototype.syncVideoVolume = function () {
    if (!this.videoEl) return;
    var active = this.enabled && this.env.tvOn && this.env.tvChannel === 8;
    var blanketMul = this.env.blanket ? 0.78 : 1;
    this.videoEl.volume = active ? clamp(this.volumes.tv * this.sleepFade * blanketMul, 0, 1) : 0;
    this.videoEl.muted = !active;
  };

  CozyAudio.prototype.start = function () {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    this.started = true;
    var ctx = this.ctx;

    // 主输出链：blanketLP -> master -> compressor -> destination
    this.blanketLP = ctx.createBiquadFilter();
    this.blanketLP.type = 'lowpass';
    this.blanketLP.frequency.value = 18000;
    this.blanketLP.Q.value = 0.5;

    this.master = ctx.createGain();
    // 首次开声从静音柔和淡入，避免突兀惊扰
    this.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    if (this.enabled) {
      this.master.gain.setTargetAtTime(0.92 * this.sleepFade, ctx.currentTime + 0.03, 0.32);
    }

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;

    this.blanketLP.connect(this.master);
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // 室外总线（受窗帘与开窗影响）
    this.outdoorLP = ctx.createBiquadFilter();
    this.outdoorLP.type = 'lowpass';
    this.outdoorLP.frequency.value = 2800;
    this.outdoorGain = ctx.createGain();
    this.outdoorGain.gain.value = 1;
    this.outdoorLP.connect(this.outdoorGain);
    this.outdoorGain.connect(this.blanketLP);

    // 壁炉总线
    this.fireBus = ctx.createGain();
    this.fireBus.gain.value = 1;
    this.fireBus.connect(this.blanketLP);

    // 电视氛围总线
    this.tvBus = ctx.createGain();
    this.tvBus.gain.value = 1;
    this.tvBus.connect(this.blanketLP);

    this.noiseBuffer = this.makeNoise(3.5);
    this.buildAmbient();
    this.buildPurrLoop();
    this.buildMusicBus();

    if (ctx.state === 'suspended') ctx.resume();
    this.apply(true);
    if (this.env.musicOn) this.startMusic();
  };

  CozyAudio.prototype.makeNoise = function (seconds) {
    var ctx = this.ctx;
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      // 柔和粉红噪 + 少量暖棕噪，比纯白噪更像自然雨风
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = clamp((b0 + b1 + b2 + white * 0.14) * 1.4, -1, 1);
    }
    return buf;
  };

  CozyAudio.prototype.loopNoise = function (filterType, freq, q, dest) {
    var ctx = this.ctx;
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    if (q != null) filter.Q.value = q;
    var gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest || this.blanketLP);
    src.start();
    return { src: src, filter: filter, gain: gain };
  };

  CozyAudio.prototype.buildAmbient = function () {
    var ctx = this.ctx;
    var L = this.layers;

    // 室外雨声与风声接入 outdoorLP
    L.rainHigh = this.loopNoise('highpass', 1050, 0.5, this.outdoorLP);
    L.rainBody = this.loopNoise('lowpass', 420, 0.4, this.outdoorLP);
    L.windLow = this.loopNoise('bandpass', 360, 1.3, this.outdoorLP);
    L.windAir = this.loopNoise('bandpass', 1450, 1.6, this.outdoorLP);

    // 慢风 LFO 呼吸起伏
    var windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.13;
    var windDepth = ctx.createGain();
    windDepth.gain.value = 140;
    windLfo.connect(windDepth);
    windDepth.connect(L.windLow.filter.frequency);
    windLfo.start();

    // 海边专属：慢节奏海浪潮汐拍岸声（接在 outdoorLP 下，随窗帘/开窗滤波联动）
    var oceanAmp = ctx.createGain();
    oceanAmp.gain.value = 0.72;
    oceanAmp.connect(this.outdoorLP);

    L.oceanSurf = this.loopNoise('lowpass', 360, 0.55, oceanAmp);
    L.oceanFoam = this.loopNoise('bandpass', 1420, 0.85, oceanAmp);

    var surfFreqLfo = ctx.createOscillator();
    surfFreqLfo.frequency.value = 0.105; // 约 9.5 秒一轮涨落海浪
    var surfFreqDepth = ctx.createGain();
    surfFreqDepth.gain.value = 210;
    surfFreqLfo.connect(surfFreqDepth);
    surfFreqDepth.connect(L.oceanSurf.filter.frequency);

    var surfVolDepth = ctx.createGain();
    surfVolDepth.gain.value = 0.26;
    surfFreqLfo.connect(surfVolDepth);
    surfVolDepth.connect(oceanAmp.gain);
    surfFreqLfo.start();

    // 宇宙专属：极度静谧治愈的深空暖低频氛围垫（双失谐正弦/三角 + 极慢呼吸 LFO）
    var cosmosLP = ctx.createBiquadFilter();
    cosmosLP.type = 'lowpass';
    cosmosLP.frequency.value = 230;
    var cosmosBreath = ctx.createGain();
    cosmosBreath.gain.value = 0.78;
    var cosmosGain = ctx.createGain();
    cosmosGain.gain.value = 0;

    var cOsc1 = ctx.createOscillator();
    cOsc1.type = 'sine';
    cOsc1.frequency.value = 65.41; // C2
    var cOsc2 = ctx.createOscillator();
    cOsc2.type = 'triangle';
    cOsc2.frequency.value = 98.0;  // G2
    cOsc2.detune.value = 4;
    var cOsc3 = ctx.createOscillator();
    cOsc3.type = 'sine';
    cOsc3.frequency.value = 196.0; // G3 极微泛音
    cOsc3.detune.value = -5;
    var cOsc3G = ctx.createGain();
    cOsc3G.gain.value = 0.16;

    var cosmosLfo = ctx.createOscillator();
    cosmosLfo.type = 'sine';
    cosmosLfo.frequency.value = 0.065;
    var cosmosLfoG = ctx.createGain();
    cosmosLfoG.gain.value = 0.22;
    cosmosLfo.connect(cosmosLfoG);
    cosmosLfoG.connect(cosmosBreath.gain);

    cOsc1.connect(cosmosLP);
    cOsc2.connect(cosmosLP);
    cOsc3.connect(cOsc3G);
    cOsc3G.connect(cosmosLP);
    cosmosLP.connect(cosmosBreath);
    cosmosBreath.connect(cosmosGain);
    cosmosGain.connect(this.outdoorLP);

    cOsc1.start();
    cOsc2.start();
    cOsc3.start();
    cosmosLfo.start();
    L.cosmosDrone = { gain: cosmosGain };

    // 壁炉低频轰鸣接入 fireBus
    L.fireRumble = this.loopNoise('lowpass', 170, 0.5, this.fireBus);

    // 电视海浪/自然/水下/电台氛围接入 tvBus
    L.tvWave = this.loopNoise('lowpass', 580, 0.7, this.tvBus);
    L.tvHiss = this.loopNoise('bandpass', 1900, 0.9, this.tvBus);

    // 海浪起伏 LFO
    var waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.14;
    var waveLfoGain = ctx.createGain();
    waveLfoGain.gain.value = 260;
    waveLfo.connect(waveLfoGain);
    waveLfoGain.connect(L.tvWave.filter.frequency);
    waveLfo.start();
  };

  // 持续温柔的猫咪呼噜循环层（随猫咪距离与状态实时调音量）
  CozyAudio.prototype.buildPurrLoop = function () {
    var ctx = this.ctx;
    var osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 46;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 210;
    var modAmp = ctx.createGain();
    modAmp.gain.value = 0.55;

    var lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 24.5;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.42;
    lfo.connect(lfoGain);
    lfoGain.connect(modAmp.gain);

    // 呼吸节律（每 2.4 秒一吸一呼）
    var breath = ctx.createOscillator();
    breath.type = 'sine';
    breath.frequency.value = 0.42;
    var breathGain = ctx.createGain();
    breathGain.gain.value = 0.25;
    var outGain = ctx.createGain();
    outGain.gain.value = 0;

    var breathWrap = ctx.createGain();
    breathWrap.gain.value = 0.72;
    breath.connect(breathGain);
    breathGain.connect(breathWrap.gain);

    osc.connect(lp);
    lp.connect(modAmp);
    modAmp.connect(breathWrap);
    breathWrap.connect(outGain);
    outGain.connect(this.blanketLP);

    osc.start();
    lfo.start();
    breath.start();
    this.layers.purrLoop = { gain: outGain, lp: lp };
  };

  CozyAudio.prototype.buildMusicBus = function () {
    var ctx = this.ctx;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.volumes.music;
    var delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.43;
    var fb = ctx.createGain();
    fb.gain.value = 0.24;
    var wet = ctx.createGain();
    wet.gain.value = 0.22;
    this.musicBus.connect(this.blanketLP);
    this.musicBus.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(this.blanketLP);
  };

  CozyAudio.prototype.applyMaster = function () {
    if (!this.started) return;
    var now = this.ctx.currentTime;
    var target = this.enabled ? 0.92 * this.sleepFade : 0;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.12);
  };

  CozyAudio.prototype.setEnabled = function (on) {
    this.enabled = !!on;
    this.applyMaster();
    this.syncVideoVolume();
  };

  CozyAudio.prototype.apply = function (force) {
    if (!this.started) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var L = this.layers;
    var e = this.env;
    var v = this.volumes;
    var t = force ? 0.02 : 0.4;

    // 1. 窗帘 / 开窗 / 毛毯声学滤波器联动
    var outCutoff = e.windowOpen ? 9200 : (e.curtainOpen ? 3000 : 780);
    var outAmp = e.windowOpen ? 1.42 : (e.curtainOpen ? 1.0 : 0.56);
    this.outdoorLP.frequency.setTargetAtTime(outCutoff, now, t);
    this.outdoorGain.gain.setTargetAtTime(outAmp, now, t);

    var blanketCutoff = e.blanket ? 2150 : 18500;
    this.blanketLP.frequency.setTargetAtTime(blanketCutoff, now, t);

    // 2. 窗外雨声（小雨/大雨/雷雨自然变强；宇宙真空静默，云海略柔化）
    var w = e.weather;
    var sc = e.scenery || 'forest';
    var rainScale = 0;
    if (sc !== 'cosmos') {
      if (w === 'rain') rainScale = 0.88;
      else if (w === 'heavy_rain') rainScale = 1.38;
      else if (w === 'thunder') rainScale = 1.48;
      else if (w === 'morning') rainScale = 0.04;
      if (sc === 'clouds') rainScale *= 0.56;
    }
    L.rainHigh.gain.gain.setTargetAtTime(v.rain * rainScale * 0.15, now, t);
    L.rainBody.gain.gain.setTargetAtTime(v.rain * rainScale * 0.12, now, t);

    // 3. 窗外风声 + 海边海浪 + 宇宙深空氛围声联动
    var windScale = 0.3;
    if (w === 'blizzard') windScale = 1.55;
    else if (w === 'thunder') windScale = 1.1;
    else if (w === 'heavy_rain') windScale = 0.85;
    else if (w === 'snow') windScale = 0.55;
    else if (w === 'rain') windScale = 0.4;
    else if (w === 'clear_night') windScale = 0.24;
    else if (w === 'morning') windScale = 0.22;

    if (sc === 'cosmos') {
      windScale = 0;
    } else if (sc === 'clouds') {
      // 万米云海：高空轻风更绵长空灵
      windScale = Math.max(windScale, 0.62);
    } else if (sc === 'ocean') {
      windScale = Math.max(windScale * 0.85, 0.34);
    }
    var airMul = sc === 'clouds' ? 0.056 : 0.042;
    L.windLow.gain.gain.setTargetAtTime(v.wind * windScale * 0.16, now, t);
    L.windAir.gain.gain.setTargetAtTime(v.wind * windScale * airMul, now, t);

    // 海边专属：海浪拍岸潮汐声（由风/雨主滑块联合驱动，暴风雨更澎湃、晴夜轻柔）
    if (L.oceanSurf && L.oceanFoam) {
      var oceanOn = sc === 'ocean';
      var surfEnergy = Math.max(0.24, v.wind * 0.65 + v.rain * 0.48);
      var surfWeatherMul = (w === 'thunder' || w === 'blizzard' || w === 'heavy_rain') ? 1.28 : (w === 'clear_night' || w === 'morning' ? 0.78 : 1.0);
      L.oceanSurf.gain.gain.setTargetAtTime(oceanOn ? surfEnergy * surfWeatherMul * 0.19 : 0, now, t);
      L.oceanFoam.gain.gain.setTargetAtTime(oceanOn ? surfEnergy * surfWeatherMul * 0.032 : 0, now, t);
    }

    // 宇宙专属：极柔和深空低频氛围垫
    if (L.cosmosDrone) {
      var cosmosBase = Math.max(0.28, v.wind * 0.55 + v.rain * 0.45);
      L.cosmosDrone.gain.gain.setTargetAtTime(sc === 'cosmos' ? cosmosBase * 0.058 : 0, now, t);
    }

    // 4. 壁炉低频（靠近壁炉视角更清晰）
    var fireNorm = clamp(e.fire / 100, 0, 1);
    var prox = 0.78 + clamp(e.fireProximity || 0.5, 0, 1) * 0.48;
    this.fireBus.gain.setTargetAtTime(prox, now, t);
    L.fireRumble.gain.gain.setTargetAtTime(v.fire * (0.02 + fireNorm * 0.12), now, t);

    // 5. 猫咪呼噜（爬上床或靠近时从耳边传来）
    var purrGain = 0;
    if (e.catPurring) {
      var nearBoost = e.catNear ? 1.55 : 0.72;
      purrGain = v.purr * 0.12 * nearBoost;
    }
    if (L.purrLoop) {
      L.purrLoop.gain.gain.setTargetAtTime(purrGain, now, t);
      L.purrLoop.lp.frequency.setTargetAtTime(e.catNear ? 280 : 180, now, t);
    }

    // 6. 电视声音（按频道差异化音色；频道 8 交给 <video>）
    var tvVol = e.tvOn && e.tvChannel !== 8 ? v.tv : 0;
    var waveAmp = 0, hissAmp = 0, waveFreq = 540;
    if (tvVol > 0) {
      if (e.tvChannel === 1) { waveAmp = 0.13; hissAmp = 0.015; waveFreq = 620; } // 海边日落海浪
      else if (e.tvChannel === 2) { waveAmp = 0.08; hissAmp = 0.024; waveFreq = 720; } // 自然溪风
      else if (e.tvChannel === 3) { waveAmp = 0.09; hissAmp = 0.008; waveFreq = 320; } // 水族馆低鸣
      else if (e.tvChannel === 4) { waveAmp = 0.04; hissAmp = 0.012; waveFreq = 480; } // 猫咪频道
      else if (e.tvChannel === 5) { waveAmp = 0.07; hissAmp = 0.018; waveFreq = 260; } // 壁炉频道
      else if (e.tvChannel === 6) { waveAmp = 0.05; hissAmp = 0.025; waveFreq = 420; } // 怀旧动画胶片
      else if (e.tvChannel === 7) { waveAmp = 0.04; hissAmp = 0.028; waveFreq = 520; } // 深夜电台
    }
    L.tvWave.filter.frequency.setTargetAtTime(waveFreq, now, t);
    L.tvWave.gain.gain.setTargetAtTime(tvVol * waveAmp, now, t);
    L.tvHiss.gain.gain.setTargetAtTime(tvVol * hissAmp, now, t);

    // 7. 背景音乐音量
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(v.music * (e.musicOn ? 1 : 0), now, t);
    }
    this.syncMusic();
    this.syncVideoVolume();
  };

  CozyAudio.prototype.syncMusic = function () {
    if (!this.started) return;
    if (this.env.musicOn && this.volumes.music > 0.01 && !this.musicTimer) this.startMusic();
    if ((!this.env.musicOn || this.volumes.music <= 0.01) && this.musicTimer) this.stopMusic();
  };

  CozyAudio.prototype.update = function (dt, info) {
    if (info) {
      for (var k in info) {
        if (k in this.env) this.env[k] = info[k];
      }
    }
    if (!this.started || !this.enabled || this.sleepFade <= 0.005) return;
    this.applyAcc += dt;
    if (this.applyAcc >= 0.22) {
      this.applyAcc = 0;
      this.apply(false);
    }
    if (this.ctx.state !== 'running') return;

    // 木柴噼啪声
    var intensity = clamp(this.env.fire / 100, 0, 1);
    if (intensity > 0.06 && this.volumes.fire > 0.02) {
      this.crackleAcc += dt * (0.35 + intensity * 4.4);
      var guard = 0;
      while (this.crackleAcc >= 1 && guard < 3) {
        this.crackleAcc -= 1;
        guard++;
        this.crackle(0.028 + Math.random() * 0.055, (0.04 + intensity * 0.09) * this.volumes.fire);
      }
    }

    // 水族馆频道偶发柔和气泡音
    if (this.env.tvOn && this.env.tvChannel === 3 && this.volumes.tv > 0.05) {
      this.bubbleAcc += dt * 0.9;
      if (this.bubbleAcc >= 1) {
        this.bubbleAcc = 0;
        this.waterBubble(this.volumes.tv * 0.025);
      }
    }

    // 雨天偶发细碎水滴轻敲玻璃与屋檐（宇宙真空不敲雨）
    var w = this.env.weather;
    var sc = this.env.scenery || 'forest';
    if (sc !== 'cosmos' && (w === 'rain' || w === 'heavy_rain' || w === 'thunder') && this.volumes.rain > 0.05) {
      var dropRate = w === 'rain' ? 1.5 : 3.4;
      this.dropAcc += dt * dropRate * (0.6 + Math.random() * 0.8);
      if (this.dropAcc >= 1) {
        this.dropAcc = 0;
        this.raindropPlink(this.volumes.rain * (w === 'rain' ? 0.022 : 0.032));
      }
    }

    // 清晨森林轻柔鸟鸣（随窗帘/开窗滤波实时变化）
    if (sc === 'forest' && w === 'morning' && this.volumes.wind > 0.04) {
      this.birdAcc += dt * 0.22;
      if (this.birdAcc >= 1) {
        this.birdAcc = -Math.random() * 0.6;
        this.birdChirp(clamp(this.volumes.wind * 0.045, 0.008, 0.032));
      }
    }

    // 深夜电台低保真 Lo-Fi 柔暖电钢和弦
    if (this.env.tvOn && this.env.tvChannel === 7 && this.volumes.tv > 0.06) {
      this.radioAcc += dt;
      if (this.radioAcc >= 3.8) {
        this.radioAcc = 0;
        this.radioChord(this.volumes.tv * 0.026);
      }
    }
  };

  CozyAudio.prototype.raindropPlink = function (vol) {
    if (!this.started || !this.enabled || vol <= 0.001) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    var f0 = 1050 + Math.random() * 1450;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * (1.18 + Math.random() * 0.16), now + 0.036);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g);
    g.connect(this.outdoorLP);
    osc.start(now);
    osc.stop(now + 0.06);
  };

  CozyAudio.prototype.birdChirp = function (vol) {
    if (!this.started || !this.enabled || vol <= 0.001) return;
    var ctx = this.ctx;
    var now = ctx.currentTime + 0.02;
    var notes = Math.random() < 0.5 ? [2450, 3100, 2780] : [2680, 3320];
    for (var i = 0; i < notes.length; i++) {
      var t0 = now + i * 0.14;
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i] * 0.92, t0);
      osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.08, t0 + 0.055);
      osc.frequency.exponentialRampToValueAtTime(notes[i] * 0.96, t0 + 0.11);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(g);
      g.connect(this.outdoorLP);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    }
  };

  CozyAudio.prototype.radioChord = function (vol) {
    if (!this.started || !this.enabled || vol <= 0.001) return;
    var ctx = this.ctx;
    var now = ctx.currentTime + 0.02;
    var prog = [
      [53, 57, 60, 64],
      [50, 53, 57, 60],
      [48, 52, 55, 59],
      [55, 59, 62, 65]
    ];
    var chord = prog[this.radioStep % prog.length];
    this.radioStep++;
    for (var i = 0; i < chord.length; i++) {
      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midi(chord[i]);
      osc.detune.value = (Math.random() - 0.5) * 6;
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 680;
      var g = ctx.createGain();
      var t0 = now + i * 0.06;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.1);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.tvBus);
      osc.start(t0);
      osc.stop(t0 + 3.2);
    }
  };

  CozyAudio.prototype.crackle = function (dur, vol) {
    if (!this.started || !this.enabled || vol <= 0.001) return;
    var ctx = this.ctx;
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 950 + Math.random() * 1900;
    f.Q.value = 1.3;
    var g = ctx.createGain();
    var now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.fireBus);
    src.start(now, Math.random() * 2.2, dur + 0.03);
  };

  CozyAudio.prototype.waterBubble = function (vol) {
    if (!this.started || !this.enabled) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    var f0 = 320 + Math.random() * 260;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.8, now + 0.08);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.tvBus);
    osc.start(now);
    osc.stop(now + 0.11);
  };

  CozyAudio.prototype.thunder = function (strength) {
    if (!this.started || !this.enabled || this.volumes.thunder <= 0.01) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var s = clamp(strength || 0.8, 0.3, 1) * this.volumes.thunder;
    var dur = 3.2 + Math.random() * 1.6;

    // 远方滚雷：低通滤波噪声 + 亚低音震颤
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, now);
    lp.frequency.exponentialRampToValueAtTime(75, now + dur);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.36 * s, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.18 * s, now + 0.9);
    g.gain.linearRampToValueAtTime(0.24 * s, now + 1.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.outdoorLP);
    src.start(now);
    src.stop(now + dur + 0.1);
  };

  CozyAudio.prototype.burst = function (vol) {
    if (!this.started || !this.enabled) return;
    var scale = Math.max(0.25, this.volumes.fire);
    for (var i = 0; i < 5; i++) {
      var self = this;
      setTimeout(function () {
        self.crackle(0.05 + Math.random() * 0.07, (vol || 0.11) * scale);
      }, i * 48 + Math.random() * 35);
    }
  };

  CozyAudio.prototype.bell = function (freq, start, dur, vol, type) {
    if (!this.started) return;
    var ctx = this.ctx;
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(this.blanketLP);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  };

  CozyAudio.prototype.chime = function (kind) {
    if (!this.started || !this.enabled) return;
    var now = this.ctx.currentTime + 0.02;
    var notes;
    if (kind === 'big') notes = [62, 66, 69, 74, 78];
    else if (kind === 'milestone') notes = [62, 66, 69, 74];
    else if (kind === 'soft') notes = [69, 74];
    else if (kind === 'low') notes = [57, 62];
    else notes = [66, 69];
    for (var i = 0; i < notes.length; i++) {
      this.bell(midi(notes[i]), now + i * 0.11, 1.5, 0.05, 'sine');
      this.bell(midi(notes[i] + 12), now + i * 0.11, 0.8, 0.01, 'triangle');
    }
  };

  CozyAudio.prototype.click = function () {
    if (!this.started || !this.enabled) return;
    var now = this.ctx.currentTime;
    this.bell(520, now, 0.065, 0.022, 'sine');
  };

  CozyAudio.prototype.kettle = function () {
    if (!this.started || !this.enabled) return;
    var ctx = this.ctx;
    var now = ctx.currentTime + 0.02;
    for (var k = 0; k < 2; k++) {
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      var g = ctx.createGain();
      var t0 = now + k * 0.55;
      osc.frequency.setValueAtTime(880, t0);
      osc.frequency.linearRampToValueAtTime(1175, t0 + 0.18);
      osc.frequency.linearRampToValueAtTime(1100, t0 + 0.4);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.032, t0 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.48);
      osc.connect(g);
      g.connect(this.blanketLP);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    }
  };

  // 被抚摸时的贴耳温暖呼噜声
  CozyAudio.prototype.purr = function () {
    if (!this.started || !this.enabled) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var dur = 2.0;
    var vol = Math.max(0.11, this.volumes.purr * 0.24);
    var osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.linearRampToValueAtTime(42, now + dur);
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 250;
    var amp = ctx.createGain();
    amp.gain.value = 0.5;
    var lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 25;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain);
    lfoGain.connect(amp.gain);
    var out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(vol, now + 0.18);
    out.gain.setValueAtTime(vol, now + dur - 0.45);
    out.gain.linearRampToValueAtTime(0.0001, now + dur);
    osc.connect(lp);
    lp.connect(amp);
    amp.connect(out);
    out.connect(this.blanketLP);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.05);
    lfo.stop(now + dur + 0.05);
  };

  CozyAudio.prototype.tvClick = function () {
    if (!this.started || !this.enabled) return;
    var now = this.ctx.currentTime;
    this.bell(180, now, 0.055, 0.036, 'square');
  };

  CozyAudio.prototype.whoosh = function () {
    if (!this.started || !this.enabled) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(380, now);
    f.frequency.linearRampToValueAtTime(1450, now + 0.42);
    f.Q.value = 0.85;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.18);
    g.gain.linearRampToValueAtTime(0.0001, now + 0.62);
    src.connect(f);
    f.connect(g);
    g.connect(this.blanketLP);
    src.start(now, 0, 0.68);
  };

  /* ---------- 温柔的八音盒 ---------- */
  CozyAudio.prototype.startMusic = function () {
    if (!this.started || this.musicTimer) return;
    this.musicStep = 0;
    this.musicNext = this.ctx.currentTime + 0.15;
    var self = this;
    this.musicTimer = setInterval(function () { self.scheduleMusic(); }, 110);
    this.scheduleMusic();
  };

  CozyAudio.prototype.stopMusic = function () {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  };

  CozyAudio.prototype.pluck = function (note, start, vol, dur) {
    var ctx = this.ctx;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = midi(note);
    var osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = midi(note + 12);
    var g = ctx.createGain();
    var g2 = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    g2.gain.setValueAtTime(0.0001, start);
    g2.gain.exponentialRampToValueAtTime(vol * 0.18, start + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.45);
    osc.connect(g);
    osc2.connect(g2);
    g.connect(this.musicBus);
    g2.connect(this.musicBus);
    osc.start(start);
    osc2.start(start);
    osc.stop(start + dur + 0.05);
    osc2.stop(start + dur + 0.05);
  };

  CozyAudio.prototype.pad = function (notes, start, dur, vol) {
    var ctx = this.ctx;
    for (var i = 0; i < notes.length; i++) {
      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midi(notes[i]);
      osc.detune.value = (i - 1) * 3;
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 1.1);
      g.gain.setValueAtTime(vol, start + dur - 1.2);
      g.gain.linearRampToValueAtTime(0.0001, start + dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.musicBus);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    }
  };

  CozyAudio.prototype.scheduleMusic = function () {
    if (!this.started || !this.env.musicOn || this.volumes.music <= 0.01) return;
    var ctx = this.ctx;
    if (ctx.state !== 'running') return;
    var stepDur = 0.44;
    var melody = [
      74, 0, 78, 81, 0, 78, 76, 74,
      69, 0, 71, 74, 76, 0, 74, 0,
      74, 0, 78, 81, 83, 0, 81, 78,
      76, 74, 71, 0, 74, 0, 0, 0
    ];
    var chords = {
      0: [50, 57, 62, 66],
      8: [47, 54, 62, 66],
      16: [43, 50, 59, 62],
      24: [45, 52, 57, 61]
    };
    var guard = 0;
    while (this.musicNext < ctx.currentTime + 0.6 && guard < 8) {
      var step = this.musicStep % 32;
      var t = this.musicNext;
      if (chords[step]) this.pad(chords[step], t, stepDur * 8 + 0.4, 0.028);
      var n = melody[step];
      if (n) this.pluck(n, t, 0.075, 1.7);
      if (step === 6 || step === 22) this.pluck(melody[step] - 12, t + 0.03, 0.03, 1.2);
      this.musicNext += stepDur;
      this.musicStep++;
      guard++;
    }
  };

  global.CozyAudio = CozyAudio;
})(typeof window !== 'undefined' ? window : globalThis);
