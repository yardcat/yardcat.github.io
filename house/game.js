/* 檐下 · 2.5D 治愈系安全屋主控（全屏视差、手势浏览、玻璃涂鸦、混音台、睡眠定时与节能帧率） */
(function () {
  'use strict';

  var C = window.CozyCore;
  var SAVE_KEY = 'yanxia.save.v1';
  var INTRO_KEY = 'yanxia.intro.seen';
  var SOUND_KEY = 'yanxia.sound';
  var MIXER_KEY = 'yanxia.mixer.v1';
  var PREFS_KEY = 'yanxia.prefs.v1';

  var ROOM_W = 1600;
  var ROOM_H = 900;

  var WEATHER_EMOJI = {
    rain: '🌧',
    heavy_rain: '🌧',
    thunder: '⛈',
    snow: '❄',
    blizzard: '🌨',
    clear_night: '✦',
    morning: '☀'
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

  /* ---------- DOM 引用 ---------- */
  var app = $('#app');
  var viewport = $('#viewport');
  var cameraEl = $('#camera');
  var world = $('#world');
  var outsideScenery = $('#outsideScenery');
  var scenerySnow = $('#scenerySnow');
  var sceneryRain = $('#sceneryRain');
  var sceneryMorning = $('#sceneryMorning');
  var subScenerySnow = $('#subScenerySnow');
  var subSceneryRain = $('#subSceneryRain');
  var subSceneryMorning = $('#subSceneryMorning');
  var roomShellImg = $('#roomShellImg');
  var panDots = $('#panDots');
  var floatLayer = $('#floatLayer');
  var windowLine = $('#windowLine');
  var catActor = $('#catActor');
  var catBubble = $('#catBubble');
  var glassDrawZone = $('#glassDrawZone');
  var fgBlanketParallax = $('#fgBlanketParallax');
  var fgWrapNote = $('#fgBlanketWrap .wrap-note');
  var lightningFlash = $('#lightningFlash');
  var tvVideo = $('#tvVideo');
  var tvBadge = $('#tvBadge');
  var localVideoInput = $('#localVideoInput');
  var sheetBackdrop = $('#sheetBackdrop');
  var sheetBody = $('#sheetBody');
  var intro = $('#intro');
  var sleepOverlay = $('#sleepOverlay');
  var sleepInner = $('#sleepInner');
  var sleepExitPill = $('#sleepExitPill');
  var sleepExitTimer = $('#sleepExitTimer');
  var swipeHint = $('#swipeHint');

  /* ---------- 持久化状态与偏好 ---------- */
  var savedState = C.fromJSON(read(SAVE_KEY) || '');
  var state = savedState || C.createState({
    minutes: 1338,
    weather: 'snow',
    fire: 76,
    warmth: 78,
    eternalFire: true,
    carefree: true,
    tvOn: true,
    tvChannel: 1,
    catState: 'sleep',
    catSpot: 'bed',
    snowDepth: 0.42
  });

  var prefs = { gyro: false, powerSaver: false, swipedOnce: false };
  try {
    var rawPrefs = JSON.parse(read(PREFS_KEY) || '{}');
    if (rawPrefs && typeof rawPrefs === 'object') {
      prefs.gyro = !!rawPrefs.gyro;
      prefs.powerSaver = !!rawPrefs.powerSaver;
      prefs.swipedOnce = !!rawPrefs.swipedOnce;
    }
  } catch (e) {}

  function savePrefs() { store(PREFS_KEY, JSON.stringify(prefs)); }

  var soundOn = read(SOUND_KEY) !== 'off';
  var audio = new window.CozyAudio();
  audio.enabled = soundOn;
  audio.attachVideo(tvVideo);
  try {
    var rawMixer = JSON.parse(read(MIXER_KEY) || 'null');
    if (rawMixer) audio.setVolumes(rawMixer);
  } catch (e) {}

  function saveMixer() { store(MIXER_KEY, JSON.stringify(audio.volumes)); }
  function saveState() { store(SAVE_KEY, C.toJSON(state)); }

  /* ---------- 视觉与行为子系统 ---------- */
  var fogScene = new window.CozyArt.GlassFogCanvas($('#fogCanvas'));
  var fireScene = new window.CozyArt.FireScene($('#fireCanvas'));
  var tvScene = new window.CozyArt.TVScene($('#tvCanvas'), tvVideo);

  var cat = new window.CozyCat(catActor, {
    onChange: function (cState, cSpot) {
      C.setCatBehavior(state, cState, cSpot);
    },
    onSpeak: function (msg) {
      showCatBubble(msg);
    }
  });
  cat.setInitial(state.catState, state.catSpot);

  var weatherScene = new window.CozyArt.WeatherScene($('#weatherCanvas'), {
    onLightning: function () {
      if (lightningFlash) {
        lightningFlash.style.opacity = '0.92';
      }
    },
    onThunder: function (strength) {
      audio.thunder(strength);
      if (state.weather === 'thunder') {
        cat.onThunder();
      }
    }
  });

  if (prefs.powerSaver) {
    weatherScene.setPowerSaver(true);
    fireScene.setPowerSaver(true);
  }

  /* ---------- 交互与界面运行态 ---------- */
  var introSeen = read(INTRO_KEY) === '1' || !!savedState;
  var introOpen = !introSeen;
  var sheetKind = null;
  var sleepOverlayOpen = false;
  var sleepPureMode = false;
  var viewMode = state.bedView ? 'bed' : 'room'; // 'room' | 'window' | 'bed'
  var localVideoUrl = null;
  var localVideoName = '';
  var brushSizes = [{ label: '细', r: 9 }, { label: '中', r: 15 }, { label: '粗', r: 23 }];
  var brushIdx = 1;
  var catSpriteImg = new Image();
  catSpriteImg.src = 'assets/cat-sprites.webp?v=3.0.0';

  // 睡眠倒计时（毫秒时间戳）
  var sleepTimerMin = 0;
  var sleepTimerEnd = 0;
  var sleepEnded = false;

  // 自动淡出计时
  var idleTimer = null;
  var sleepPeekTimer = null;
  var tvBadgeTimer = null;
  var wrapNoteTimer = null;

  function isTickPaused() { return introOpen || sleepOverlayOpen; }

  function ensureAudio() {
    if (!soundOn || audio.started) return;
    audio.enabled = true;
    audio.start();
  }

  function wakeUI() {
    app.classList.remove('ui-faded');
    clearTimeout(idleTimer);
    if (sleepPureMode) {
      sleepExitPill.classList.add('peek');
      clearTimeout(sleepPeekTimer);
      sleepPeekTimer = setTimeout(function () { sleepExitPill.classList.remove('peek'); }, 3600);
      return;
    }
    if (sheetKind || introOpen || viewMode === 'window') return;
    idleTimer = setTimeout(function () {
      if (!sheetKind && !introOpen && viewMode !== 'window') {
        app.classList.add('ui-faded');
      }
    }, 6500);
  }

  /* ---------- 2.5D 相机、视差与手势滑动 ---------- */
  var cam = {
    vw: window.innerWidth,
    vh: window.innerHeight,
    pan: -0.58,       // -1(左侧大落地窗) ~ -0.58(大窗+毛石壁炉黄金首帧) ~ +0.85(右壁挂电视与实木大床)
    targetPan: -0.58,
    pointerX: 0,      // -1..1（桌面鼠标微视差）
    pointerY: 0,
    gyroX: 0,
    gyroY: 0,
    curScale: 1,
    curTx: 0,
    curTy: 0,
    curPx: 0,
    curPy: 0,
    canPan: false,
    initialized: false
  };

  function computeCameraTarget() {
    var vw = cam.vw, vh = cam.vh;
    var baseScale = Math.max(vw / ROOM_W, vh / ROOM_H);
    var scale, tx, ty;

    if (viewMode === 'window') {
      // 近距离观景模式：精准聚焦左侧通顶大落地窗（0..304, 82..798）
      var fitW = vw / 390;
      var fitH = vh / 760;
      scale = Math.max(baseScale * 1.04, Math.min(fitW, fitH));
      tx = vw * 0.5 - 156 * scale;
      ty = vh * 0.49 - 442 * scale;
      cam.canPan = false;
    } else if (viewMode === 'bed') {
      // 躺床视角：柔和聚焦右侧床尾针织毛毯与壁炉/落地窗远景
      scale = baseScale * (vw < vh ? 1.06 : 1.12);
      tx = vw * 0.5 - 920 * scale;
      ty = vh * 0.52 - 510 * scale;
      cam.canPan = false;
    } else {
      // 默认全景房间：竖屏全屏左右滑，横屏完整呈现略带视差余量
      var overflowX = ROOM_W * baseScale - vw;
      if (overflowX > 48) {
        scale = baseScale;
        cam.canPan = true;
        var halfOver = overflowX * 0.5;
        // pan: -1 -> 靠左(tx=0), 0 -> 居中正对窗户, +1 -> 靠右(tx=-overflowX)
        tx = -halfOver - cam.targetPan * halfOver;
        ty = (vh - ROOM_H * scale) * 0.5;
      } else {
        scale = baseScale * 1.035;
        cam.canPan = false;
        var extraX = ROOM_W * scale - vw;
        var extraY = ROOM_H * scale - vh;
        tx = -extraX * 0.5 - (cam.pointerX + cam.gyroX) * Math.min(26, extraX * 0.45);
        ty = -extraY * 0.5 - (cam.pointerY + cam.gyroY) * Math.min(16, extraY * 0.45);
      }
    }

    // 限制相机绝不露出房间外黑边
    var minTx = Math.min(0, vw - ROOM_W * scale);
    var maxTx = Math.max(0, vw - ROOM_W * scale);
    var minTy = Math.min(0, vh - ROOM_H * scale);
    var maxTy = Math.max(0, vh - ROOM_H * scale);
    tx = clamp(tx, minTx, maxTx);
    ty = clamp(ty, minTy, maxTy);

    return { scale: scale, tx: tx, ty: ty };
  }

  function updateCamera(dt, instant) {
    var tgt = computeCameraTarget();
    var smooth = instant ? 1 : clamp(dt * 8.5, 0.08, 0.35);

    cam.curScale = lerp(cam.curScale, tgt.scale, smooth);
    cam.curTx = lerp(cam.curTx, tgt.tx, smooth);
    cam.curTy = lerp(cam.curTy, tgt.ty, smooth);

    // 计算综合 2.5D 视差向量（驱动窗外多层景深 + 前景毛毯大位移）
    var targetPx = clamp(cam.targetPan * 0.85 + cam.pointerX * 0.65 + cam.gyroX * 0.9, -1.25, 1.25);
    var targetPy = clamp(cam.pointerY * 0.55 + cam.gyroY * 0.75, -1, 1);
    cam.curPx = lerp(cam.curPx, targetPx, smooth);
    cam.curPy = lerp(cam.curPy, targetPy, smooth);

    cameraEl.style.transform =
      'translate3d(' + cam.curTx.toFixed(2) + 'px,' + cam.curTy.toFixed(2) + 'px,0) scale(' + cam.curScale.toFixed(5) + ')';

    weatherScene.setParallax(cam.curPx, cam.curPy);
    if (outsideScenery) {
      outsideScenery.style.setProperty('--bg-px', (-cam.curPx * 14).toFixed(2) + 'px');
      outsideScenery.style.setProperty('--bg-py', (-cam.curPy * 6).toFixed(2) + 'px');
    }
    fgBlanketParallax.style.setProperty('--fg-px', (-cam.curPx * 46).toFixed(1) + 'px');

    // 显示或隐藏竖屏左右滑动轻引导与 3 点快切导航（左窗 / 中炉 / 右床）
    var showPanNav = cam.canPan && viewMode === 'room' && !introOpen && !sleepPureMode;
    if (panDots) {
      panDots.hidden = !showPanNav;
      if (showPanNav) {
        var activeVal = cam.targetPan < -0.6 ? -1 : (cam.targetPan > 0.35 ? 0.85 : -0.2);
        $$('button', panDots).forEach(function (b) {
          b.classList.toggle('active', Math.abs(Number(b.getAttribute('data-pan')) - activeVal) < 0.05);
        });
      }
    }
    if (swipeHint) {
      swipeHint.classList.toggle('show', showPanNav && !prefs.swipedOnce);
    }
  }

  function onResize() {
    cam.vw = window.innerWidth;
    cam.vh = window.innerHeight;
    updateCamera(0.016, !cam.initialized);
    cam.initialized = true;
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () { setTimeout(onResize, 120); });

  /* ---------- 手指左右滑动 + 桌面鼠标视差 + 陀螺仪 ---------- */
  var drag = { active: false, id: null, startX: 0, startY: 0, startPan: 0, moved: false, vx: 0, lastX: 0, lastT: 0 };
  var suppressClickUntil = 0;

  viewport.addEventListener('pointerdown', function (ev) {
    ensureAudio();
    wakeUI();
    if (sleepPureMode) return;
    if (viewMode === 'window' && ev.target === glassDrawZone) return;
    if (ev.button && ev.button !== 0) return;

    drag.active = true;
    drag.id = ev.pointerId;
    drag.startX = ev.clientX;
    drag.startY = ev.clientY;
    drag.lastX = ev.clientX;
    drag.lastT = performance.now();
    drag.startPan = cam.targetPan;
    drag.moved = false;
    drag.vx = 0;
  });

  viewport.addEventListener('pointermove', function (ev) {
    // 桌面鼠标平滑 2.5D 微视差
    if (ev.pointerType === 'mouse' && !drag.active) {
      cam.pointerX = (ev.clientX / Math.max(1, cam.vw) - 0.5) * 2;
      cam.pointerY = (ev.clientY / Math.max(1, cam.vh) - 0.5) * 2;
      return;
    }
    if (!drag.active || ev.pointerId !== drag.id) return;
    var dx = ev.clientX - drag.startX;
    var dy = ev.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
      viewport.classList.add('dragging');
    }
    if (!drag.moved) return;

    var now = performance.now();
    var dtMs = Math.max(8, now - drag.lastT);
    drag.vx = (ev.clientX - drag.lastX) / dtMs;
    drag.lastX = ev.clientX;
    drag.lastT = now;

    if (cam.canPan && viewMode === 'room') {
      var span = Math.max(260, (ROOM_W * cam.curScale - cam.vw) * 0.5);
      cam.targetPan = clamp(drag.startPan - dx / span, -1, 1);
      if (!prefs.swipedOnce && Math.abs(dx) > 28) {
        prefs.swipedOnce = true;
        savePrefs();
      }
    } else if (viewMode === 'room') {
      cam.pointerX = clamp(-dx / 240, -1, 1);
      cam.pointerY = clamp(-dy / 240, -1, 1);
    }
  });

  function endDrag(ev) {
    if (!drag.active || (ev && ev.pointerId !== drag.id)) return;
    if (drag.moved) {
      suppressClickUntil = performance.now() + 260;
      if (cam.canPan && viewMode === 'room') {
        cam.targetPan = clamp(cam.targetPan - drag.vx * 0.24, -1, 1);
      }
    }
    drag.active = false;
    drag.moved = false;
    viewport.classList.remove('dragging');
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  /* ---------- 起雾窗玻璃手指写字画画 ---------- */
  var glassDrawing = false;
  function glassNormPt(ev) {
    var r = glassDrawZone.getBoundingClientRect();
    return {
      x: clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1),
      y: clamp((ev.clientY - r.top) / Math.max(1, r.height), 0, 1)
    };
  }
  glassDrawZone.addEventListener('pointerdown', function (ev) {
    if (viewMode !== 'window') return;
    ev.stopPropagation();
    ensureAudio();
    glassDrawing = true;
    try { glassDrawZone.setPointerCapture(ev.pointerId); } catch (e) {}
    var p = glassNormPt(ev);
    fogScene.beginDraw(p.x, p.y);
  });
  glassDrawZone.addEventListener('pointermove', function (ev) {
    if (!glassDrawing) return;
    ev.stopPropagation();
    var p = glassNormPt(ev);
    fogScene.moveDraw(p.x, p.y);
  });
  function stopGlassDraw(ev) {
    if (!glassDrawing) return;
    glassDrawing = false;
    fogScene.endDraw();
    if (ev) ev.stopPropagation();
  }
  glassDrawZone.addEventListener('pointerup', stopGlassDraw);
  glassDrawZone.addEventListener('pointercancel', stopGlassDraw);

  /* ---------- 手机陀螺仪视差（默认关闭） ---------- */
  function onDeviceOrientation(ev) {
    if (!prefs.gyro) return;
    if (typeof ev.gamma === 'number') cam.gyroX = clamp(ev.gamma / 28, -1, 1);
    if (typeof ev.beta === 'number') cam.gyroY = clamp((ev.beta - 45) / 36, -1, 1);
  }
  function bindGyro(enable) {
    window.removeEventListener('deviceorientation', onDeviceOrientation);
    cam.gyroX = 0;
    cam.gyroY = 0;
    if (!enable) return;
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (res) {
        if (res === 'granted') {
          prefs.gyro = true;
          savePrefs();
          window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
          toast('已开启轻倾手机 2.5D 视差。');
        } else {
          prefs.gyro = false;
          savePrefs();
          toast('未获得手机姿态权限，已保持静态视角。');
        }
        refreshSheet();
      }).catch(function () {
        prefs.gyro = false;
        savePrefs();
        refreshSheet();
      });
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
      prefs.gyro = true;
      savePrefs();
      window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
      toast('已开启轻倾手机 2.5D 视差。');
    } else {
      prefs.gyro = false;
      toast('当前设备不支持陀螺仪。');
    }
  }
  if (prefs.gyro && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
  }

  /* ---------- 飘字、气泡、窗边诗句与 Toast ---------- */
  var ANCHORS = {
    window: [160, 420], fire: [615, 580], kettle: [1520, 740], blanket: [1080, 680],
    tv: [1242, 380], bed: [1080, 640], books: [840, 440], lamp: [1458, 500], center: [800, 450]
  };
  function scheduleRemove(el, ms) {
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, ms);
  }
  function floatAt(key, text, opts) {
    opts = opts || {};
    var a = key === 'cat' ? cat.getAnchor() : (ANCHORS[key] || ANCHORS.center);
    var el = document.createElement('div');
    el.className = 'float-item' + (opts.small ? ' small' : '');
    el.style.left = (a[0] + (Math.random() - 0.5) * 40).toFixed(0) + 'px';
    el.style.top = (a[1] + (Math.random() - 0.5) * 20).toFixed(0) + 'px';
    el.innerHTML = (opts.heart ? '<svg class="icon"><use href="#i-heart"></use></svg>' : '') + text;
    floatLayer.appendChild(el);
    scheduleRemove(el, 1900);
  }

  var lineTimer = null;
  function showWindowLine(text, ms) {
    windowLine.textContent = text;
    windowLine.classList.add('show');
    clearTimeout(lineTimer);
    lineTimer = setTimeout(function () { windowLine.classList.remove('show'); }, ms || 6200);
  }

  var bubbleTimer = null;
  function showCatBubble(text) {
    catBubble.textContent = text;
    catBubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { catBubble.classList.remove('show'); }, 3200);
  }

  function toast(text, ms) {
    if (sleepPureMode) return;
    var box = $('#toasts');
    while (box.children.length >= 2) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    box.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 340);
    }, ms || 2600);
  }

  function showTvBadge(text) {
    if (!tvBadge) return;
    tvBadge.textContent = text;
    tvBadge.classList.add('show');
    clearTimeout(tvBadgeTimer);
    tvBadgeTimer = setTimeout(function () { tvBadge.classList.remove('show'); }, 3200);
  }

  /* ---------- 视角切换与睡眠定时 ---------- */
  function setViewMode(mode) {
    viewMode = mode;
    state.bedView = mode === 'bed';
    viewport.classList.toggle('view-window', mode === 'window');
    viewport.classList.toggle('view-bed', mode === 'bed');
    $('#viewBackPill').hidden = mode === 'room';
    $('#windowTools').hidden = mode !== 'window';
    if (mode === 'window') {
      closeSheet();
      if (!state.curtainOpen) act('curtain');
      toast('用手指可以在起雾的玻璃上写字、画爱心。', 3200);
    } else if (mode === 'bed') {
      cat.onBedToggle(true);
      if (!state.blanket) act('blanket');
    }
    syncUI();
    wakeUI();
  }

  function setSleepTimer(minutes) {
    sleepTimerMin = minutes;
    sleepEnded = false;
    audio.setSleepFade(1);
    if (minutes > 0) {
      sleepTimerEnd = Date.now() + minutes * 60 * 1000;
      toast('已定时 ' + minutes + ' 分钟，结束前声音会缓缓淡出。');
    } else {
      sleepTimerEnd = 0;
      toast('已关闭睡眠定时。');
    }
    syncUI();
    refreshSheet();
  }

  function togglePureSleep() {
    sleepPureMode = !sleepPureMode;
    app.classList.toggle('sleep-pure', sleepPureMode);
    sleepExitPill.hidden = !sleepPureMode;
    if (sleepPureMode) {
      closeSheet();
      sleepExitPill.classList.add('peek');
      clearTimeout(sleepPeekTimer);
      sleepPeekTimer = setTimeout(function () { sleepExitPill.classList.remove('peek'); }, 2800);
    } else {
      wakeUI();
    }
  }

  /* ---------- 核心事件响应 ---------- */
  function handleEvents(events) {
    if (!events || !events.length) return;
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      switch (e.type) {
        case 'toast':
          toast(e.text);
          break;
        case 'log':
          audio.burst(0.16);
          fireScene.burstSparks();
          floatAt('fire', '火苗更旺了', { small: true });
          toast('添了一根木柴，炉火“噼啪”窜起几颗火星。');
          break;
        case 'eternalFire':
          audio.click();
          toast(e.on ? '壁炉已设为永久燃烧，睡前挂机也不必添柴。' : '壁炉恢复自然燃烧，柴尽后会留下一床暗红炭火。');
          break;
        case 'carefree':
          audio.click();
          toast(e.on ? '已切至「什么都不用做」随心模式：无任务、无压力、炉火常燃。' : '已切至手账陪伴模式，可查看温暖状态与今晚小事。');
          break;
        case 'blanket':
          audio.click();
          if (e.wrapped) {
            if (fgWrapNote) {
              fgWrapNote.classList.add('show');
              clearTimeout(wrapNoteTimer);
              wrapNoteTimer = setTimeout(function () { fgWrapNote.classList.remove('show'); }, 3600);
            }
            toast('拉上厚针织毛毯，世界和声音都变得柔和了。');
          } else {
            toast('掀开了毛毯。');
          }
          break;
        case 'weather':
          audio.whoosh();
          fogScene.setWeather(e.weather);
          cat.onWeatherChange(e.weather);
          toast('窗外换成了' + C.WEATHER[e.weather].label + ' · ' + C.WEATHER[e.weather].desc, 3200);
          break;
        case 'curtain':
          audio.whoosh();
          toast(e.open ? '拉开了窗帘，窗外风景回来了。' : '拉上了窗帘，窗外的雨风声变得沉闷柔和。');
          break;
        case 'windowOpen':
          audio.whoosh();
          toast(e.open ? '把窗户推开了一条缝，雨风声瞬间清晰了起来。' : '关好窗户，只留下室内暖意。');
          break;
        case 'lamp':
          audio.click();
          toast(e.on ? '打开了暖黄灯光，房间亮堂起来。' : '关掉了房间灯，只剩壁炉与电视的光温柔映着。');
          break;
        case 'listen':
          var list = C.WINDOW_LINES[e.weather] || C.WINDOW_LINES.rain;
          showWindowLine(list[e.lineIndex % list.length], 6800);
          audio.chime('soft');
          break;
        case 'pet':
          cat.onPet();
          showCatBubble(C.CAT_LINES[e.lineIndex]);
          floatAt('cat', '呼噜 ♥', { small: true });
          audio.purr();
          break;
        case 'teaPoured':
          audio.kettle();
          floatAt('kettle', '热茶泡好了', { small: true });
          toast('热水冲开茶叶，床头的陶瓷茶杯冒出暖暖热气，端起来喝一口吧。');
          break;
        case 'teaDrunk':
          audio.chime('soft');
          floatAt('kettle', '暖手暖心 ♥', { small: true });
          toast('一口热茶下去，从手心一直暖到心里。');
          break;
        case 'tv':
          audio.tvClick();
          if (e.on) {
            var ch = C.TV_CHANNELS[e.channel];
            showTvBadge(ch.id + ' · ' + ch.name);
            toast('电视 · ' + ch.name + '：' + ch.caption);
            if (e.channel === 8 && localVideoUrl) {
              try { tvVideo.play(); } catch (err) {}
            }
          } else {
            try { tvVideo.pause(); } catch (err) {}
            toast('电视关上了。');
          }
          break;
        case 'book':
          audio.chime('soft');
          toast('“' + C.QUOTES[e.quoteIndex] + '”', 5200);
          break;
        case 'music':
          audio.click();
          toast(e.on ? '背景八音盒轻轻响起来了。' : '背景音乐已暂停。');
          break;
        case 'sleep':
          handleSleepOverlay(e);
          break;
        case 'task':
          if (!state.carefree) {
            toast('小事完成：' + e.label + ' ✓');
            audio.chime('task');
          }
          break;
        case 'allTasks':
          if (!state.carefree) {
            toast('今晚的八件小事，全都做到了。', 3400);
            audio.chime('big');
          }
          break;
        case 'kettleReady':
          if (!state.carefree) {
            audio.kettle();
            toast('壁炉边的水烧开了，点床头茶杯就能泡一杯热茶。');
          }
          break;
      }
    }
    syncUI();
  }

  /* ---------- 动作统一分发 ---------- */
  function act(name, arg) {
    ensureAudio();
    wakeUI();
    var events;
    switch (name) {
      case 'view-window': setViewMode('window'); return;
      case 'view-room': setViewMode('room'); return;
      case 'view-bed': setViewMode(viewMode === 'bed' ? 'room' : 'bed'); return;
      case 'bed-click':
        if (viewMode === 'bed') openSheet('sleep');
        else setViewMode('bed');
        return;
      case 'panel-weather': openSheet('weather'); return;
      case 'panel-audio': openSheet('audio'); return;
      case 'tv-panel': openSheet('tv'); return;
      case 'fire-panel': openSheet('fire'); return;
      case 'panel-sleep': openSheet('sleep'); return;
      case 'panel-more': openSheet('more'); return;
      case 'journal': openSheet('journal'); return;
      case 'sleep-mode': togglePureSleep(); return;
      case 'fog-breathe':
        audio.whoosh();
        fogScene.breatheFog();
        toast('在冷玻璃上哈了一口气，水雾蒙上来了。');
        return;
      case 'fog-heart':
        fogScene.drawHeart();
        toast('在雾气玻璃上画了一颗爱心，过一会儿水雾又会慢慢盖回来。');
        return;
      case 'fog-brush':
        brushIdx = (brushIdx + 1) % brushSizes.length;
        fogScene.setBrushSize(brushSizes[brushIdx].r);
        if ($('#wtBrushBtn')) $('#wtBrushBtn').textContent = '画笔 · ' + brushSizes[brushIdx].label;
        audio.click();
        return;
      case 'fog-clear':
        audio.whoosh();
        fogScene.clearFog();
        toast('玻璃擦得干干净净，远处的山林更清晰了。');
        return;
      case 'postcard':
        savePostcard();
        return;
      case 'preset':
        applyPreset(arg);
        return;
      case 'cat-call':
        callCatTo(arg);
        return;
      case 'tv-prev':
        events = C.setTVChannel(state, state.tvOn ? (state.tvChannel <= 1 ? C.TV_CHANNELS.length - 1 : state.tvChannel - 1) : 1);
        break;
      case 'tv-next':
        events = C.setTVChannel(state, state.tvOn ? (state.tvChannel >= C.TV_CHANNELS.length - 1 ? 1 : state.tvChannel + 1) : 1);
        break;
      case 'video-toggle':
        if (localVideoUrl) {
          if (tvVideo.paused) tvVideo.play().catch(function () {});
          else tvVideo.pause();
          refreshSheet();
        }
        return;
      case 'local-video':
        localVideoInput.click();
        return;
      case 'sound': toggleSound(); return;
      case 'gyro':
        if (prefs.gyro) {
          prefs.gyro = false;
          savePrefs();
          bindGyro(false);
          toast('已关闭手机陀螺仪视差。');
          refreshSheet();
        } else {
          bindGyro(true);
        }
        return;
      case 'power-saver':
        prefs.powerSaver = !prefs.powerSaver;
        savePrefs();
        weatherScene.setPowerSaver(prefs.powerSaver);
        fireScene.setPowerSaver(prefs.powerSaver);
        toast(prefs.powerSaver ? '已开启省电模式（18 FPS，降低发热）。' : '已切换为标准流畅模式（30 FPS）。');
        refreshSheet();
        return;
      case 'fire': events = C.addLog(state); break;
      case 'eternal-fire': events = C.toggleEternalFire(state); break;
      case 'carefree': events = C.toggleCarefree(state); break;
      case 'blanket': events = C.toggleBlanket(state); break;
      case 'cat': events = C.petCat(state); break;
      case 'tv-cycle': events = C.cycleTV(state); break;
      case 'tv-set': events = C.setTVChannel(state, Number(arg)); break;
      case 'tea': events = state.tea > 0 ? C.drinkTea(state) : C.clickKettle(state); break;
      case 'kettle': events = state.tea > 0 ? C.drinkTea(state) : C.clickKettle(state); break;
      case 'read': events = C.readBook(state); break;
      case 'music': events = C.toggleMusic(state); break;
      case 'weather': events = C.setWeather(state, arg); break;
      case 'curtain': events = C.toggleCurtain(state); break;
      case 'window-open': events = C.toggleWindowOpen(state); break;
      case 'lamp': events = C.toggleLamp(state); break;
      case 'listen': events = C.listenWindow(state); break;
      case 'nap': events = C.nap(state, 120); break;
      case 'sleep-morning': events = C.sleepUntilMorning(state); break;
      default: return;
    }
    handleEvents(events);
    saveState();
    refreshSheet();
  }

  function toggleSound() {
    soundOn = !soundOn;
    store(SOUND_KEY, soundOn ? 'on' : 'off');
    if (soundOn) {
      if (!audio.started) { audio.enabled = true; audio.start(); }
      audio.setEnabled(true);
      audio.setSleepFade(1);
      sleepEnded = false;
      audio.chime('soft');
    } else {
      audio.setEnabled(false);
    }
    syncUI();
    refreshSheet();
  }

  /* ---------- 一键治愈声景预设、呼唤小猫与明信片留念 ---------- */
  function applyPreset(id) {
    ensureAudio();
    if (id === 'snow_hearth') {
      C.setWeather(state, 'snow');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, false);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, true);
      C.toggleBlanket(state, false);
      C.setTVChannel(state, 1);
      C.toggleMusic(state, false);
      audio.setVolumes({ rain: 0.25, fire: 0.65, purr: 0.35, wind: 0.28, thunder: 0.2, tv: 0.32, music: 0.35 });
      setViewMode('room');
      toast('已切换：风雪壁炉夜 · 漫天飞雪与海边日落');
    } else if (id === 'rain_alone') {
      C.setWeather(state, 'rain');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, false);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, true);
      C.setTVChannel(state, 7);
      C.toggleMusic(state, true);
      audio.setVolumes({ rain: 0.80, fire: 0.42, purr: 0.25, wind: 0.22, thunder: 0.15, tv: 0.38, music: 0.42 });
      setViewMode('room');
      toast('已切换：听雨独处 · 细雨敲窗与深夜电台');
    } else if (id === 'thunder_cozy') {
      C.setWeather(state, 'thunder');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, false);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, false);
      C.toggleBlanket(state, true);
      C.setTVChannel(state, 1);
      audio.setVolumes({ rain: 0.85, fire: 0.68, purr: 0.45, wind: 0.48, thunder: 0.52, tv: 0.18, music: 0.2 });
      setViewMode('bed');
      toast('已切换：雷雨躲被窝 · 关灯盖好厚毛毯');
    } else if (id === 'morning_bed') {
      C.setWeather(state, 'morning');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, true);
      C.toggleLamp(state, true);
      C.toggleBlanket(state, false);
      C.setTVChannel(state, 0);
      C.toggleMusic(state, true);
      audio.setVolumes({ rain: 0.1, fire: 0.25, purr: 0.32, wind: 0.58, thunder: 0.0, tv: 0.2, music: 0.38 });
      setViewMode('room');
      toast('已切换：清晨赖床 · 阳光光斑与远山鸟鸣');
    }
    fogScene.setWeather(state.weather);
    cat.onWeatherChange(state.weather);
    saveMixer();
    saveState();
    syncUI();
    refreshSheet();
  }

  function callCatTo(spot) {
    ensureAudio();
    audio.purr();
    if (spot === 'bed') {
      cat.transition('cozy_bed', 'bed', 36);
      showCatBubble('蹭蹭，来床尾陪你啦。');
    } else if (spot === 'window') {
      var st = (state.weather === 'snow' || state.weather === 'blizzard') ? 'watch_snow' : 'watch_rain';
      cat.transition(st, 'window', 32);
      showCatBubble('跳上窗台看看外面～');
    } else if (spot === 'fire') {
      cat.transition('warm_fire', 'fire', 34);
      showCatBubble('壁炉边最暖和了。');
    }
    saveState();
    refreshSheet();
  }

  function savePostcard() {
    try {
      var c = document.createElement('canvas');
      c.width = ROOM_W;
      c.height = ROOM_H;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#0c1320';
      ctx.fillRect(0, 0, ROOM_W, ROOM_H);

      // 1. 左侧落地大窗与副窗实景 + 动态雨雪 + 雾玻璃画画
      var bgImg = (state.weather === 'snow' || state.weather === 'blizzard') ? scenerySnow
        : (state.weather === 'morning' ? sceneryMorning : sceneryRain);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 82, 304, 716);
      ctx.clip();
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        var sc = Math.max(360 / bgImg.naturalWidth, 780 / bgImg.naturalHeight);
        var sw = bgImg.naturalWidth * sc, sh = bgImg.naturalHeight * sc;
        ctx.drawImage(bgImg, 152 - sw * 0.5, 440 - sh * 0.5, sw, sh);
      }
      ctx.drawImage($('#weatherCanvas'), 0, 82, 304, 716);
      ctx.drawImage($('#fogCanvas'), 0, 82, 304, 716);
      ctx.restore();

      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(714, 294, 32, 186);
        ctx.clip();
        ctx.drawImage(bgImg, 660, 280, 240, 200);
        ctx.restore();
      }

      // 2. 写实石木安全屋室内主体
      if (roomShellImg && roomShellImg.complete && roomShellImg.naturalWidth > 0) {
        ctx.drawImage(roomShellImg, 0, 0, ROOM_W, ROOM_H);
      }

      // 3. 毛石壁炉火焰与壁挂平板电视画面
      ctx.drawImage($('#fireCanvas'), 540, 500, 154, 204);
      ctx.drawImage($('#tvCanvas'), 1110, 300, 263, 158);

      // 4. 关灯氛围或壁炉暖橙柔光
      if (!state.lampOn && state.weather !== 'morning') {
        ctx.fillStyle = 'rgba(6, 10, 20, 0.56)';
        ctx.fillRect(0, 0, ROOM_W, ROOM_H);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var fg = ctx.createRadialGradient(615, 620, 20, 615, 620, 440);
      fg.addColorStop(0, 'rgba(255,148,58,0.44)');
      fg.addColorStop(1, 'rgba(255,112,34,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(220, 280, 780, 620);
      ctx.restore();

      // 5. 当前位置和姿态的写实狸花猫
      if (catSpriteImg.complete && catSpriteImg.naturalWidth > 0) {
        var cw = catSpriteImg.naturalWidth / 3;
        var ch = catSpriteImg.naturalHeight / 2;
        var poseCoords = {
          sleep: [0, 0], wake: [1, 0], watch_rain: [2, 0], watch_snow: [0, 1],
          warm_fire: [0, 0], cozy_bed: [1, 1], petted: [1, 1], scared: [2, 1]
        }[cat.state] || [0, 0];
        var lx = parseFloat(catActor.style.left) || 928;
        var ty = parseFloat(catActor.style.top) || 526;
        var dw = parseFloat(catActor.style.width) || 176;
        var dh = parseFloat(catActor.style.height) || 143;
        ctx.save();
        if (cat.spot === 'window') {
          ctx.translate(lx + dw, ty);
          ctx.scale(-1, 1);
          ctx.drawImage(catSpriteImg, poseCoords[0] * cw, poseCoords[1] * ch, cw, ch, 0, 0, dw, dh);
        } else {
          ctx.drawImage(catSpriteImg, poseCoords[0] * cw, poseCoords[1] * ch, cw, ch, lx, ty, dw, dh);
        }
        ctx.restore();
      }

      // 6. 温柔角落印记
      ctx.fillStyle = 'rgba(14, 18, 24, 0.56)';
      ctx.fillRect(ROOM_W - 252, ROOM_H - 48, 228, 30);
      ctx.fillStyle = '#ffebc8';
      ctx.font = '15px serif';
      ctx.textAlign = 'right';
      ctx.fillText('檐下 · ' + C.formatClock(state.minutes) + ' · ' + C.WEATHER[state.weather].label, ROOM_W - 36, ROOM_H - 28);

      var url = c.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = url;
      a.download = 'yanxia-' + state.weather + '-' + C.formatClock(state.minutes).replace(':', '') + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      audio.chime('soft');
      toast('已保存今晚的安全屋明信片。');
    } catch (e) {
      toast('本地文件打开模式下浏览器禁止导出图片，通过网址打开即可保存明信片。', 3600);
    }
  }

  /* ---------- 本地视频导入（频道 8） ---------- */
  localVideoInput.addEventListener('change', function () {
    var file = localVideoInput.files && localVideoInput.files[0];
    if (!file) return;
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    localVideoUrl = URL.createObjectURL(file);
    localVideoName = file.name;
    tvVideo.src = localVideoUrl;
    tvVideo.load();
    tvScene.setHasVideo(true);
    handleEvents(C.setTVChannel(state, 8));
    audio.syncVideoVolume();
    tvVideo.play().catch(function () {});
    saveState();
    refreshSheet();
  });

  /* ---------- 暗夜暖光抽屉面板渲染 ---------- */
  function openSheet(kind) {
    sheetKind = kind;
    sheetBody.innerHTML = renderSheet(kind);
    sheetBackdrop.hidden = false;
    void sheetBackdrop.offsetWidth;
    sheetBackdrop.classList.add('open');
    app.classList.remove('ui-faded');
    clearTimeout(idleTimer);
    audio.click();
  }

  function closeSheet() {
    if (!sheetKind) return;
    sheetKind = null;
    sheetBackdrop.classList.remove('open');
    setTimeout(function () { if (!sheetKind) sheetBackdrop.hidden = true; }, 240);
    wakeUI();
  }

  function refreshSheet() {
    if (!sheetKind) return;
    sheetBody.innerHTML = renderSheet(sheetKind);
  }

  function renderSheet(kind) {
    if (kind === 'weather') {
      var cards = C.WEATHER_ORDER.map(function (id) {
        var w = C.WEATHER[id];
        var on = state.weather === id;
        return '<button class="w-card' + (on ? ' active' : '') + '" data-sheet-act="weather" data-arg="' + id + '">' +
          '<b><span>' + WEATHER_EMOJI[id] + '</span>' + w.label + '</b>' +
          '<small>' + w.desc + '</small></button>';
      }).join('');
      return '<p class="s-eyebrow">窗外的世界</p>' +
        '<h2 class="s-title" id="sheetTitle">选一种今夜的天气</h2>' +
        '<div class="weather-grid">' + cards + '</div>' +
        '<div class="btn-row full">' +
        '<button class="primary-btn" data-sheet-act="view-window">靠近窗户 · 雾玻璃画画</button>' +
        '<button class="ghost-btn" data-sheet-act="window-open">' + (state.windowOpen ? '关好窗户' : '推开一条窗缝') + '</button>' +
        '<button class="ghost-btn" data-sheet-act="curtain">' + (state.curtainOpen ? '拉上窗帘' : '拉开窗帘') + '</button>' +
        '</div>';
    }

    if (kind === 'audio') {
      var rows = [
        ['rain', '🌧️ 窗外雨声'],
        ['fire', '🔥 壁炉柴火'],
        ['purr', '🐈 猫咪呼噜'],
        ['wind', '🌬️ 窗外风声'],
        ['thunder', '⛈️ 远处雷声'],
        ['tv', '📺 电视声音'],
        ['music', '🎵 背景音乐']
      ].map(function (item) {
        var k = item[0], pct = Math.round((audio.volumes[k] || 0) * 100);
        return '<div class="mixer-row">' +
          '<span class="mixer-label">' + item[1] + '</span>' +
          '<input class="mixer-range" type="range" min="0" max="100" value="' + pct + '" data-mixer="' + k + '">' +
          '<span class="mixer-val" data-mixer-val="' + k + '">' + pct + '%</span>' +
          '</div>';
      }).join('');

      var notes = [];
      if (!state.curtainOpen) notes.push('窗帘已拉上（雨风声变得沉闷柔和）');
      if (state.windowOpen) notes.push('窗户开着缝（雨风声放大清亮）');
      if (state.blanket) notes.push('已盖毛毯（整体环境声柔和包裹）');
      if (cat.isNearUser()) notes.push('小猫在床边（呼噜声贴近耳畔）');
      if (!notes.length) notes.push('声音会随拉窗帘、开窗、盖毛毯、靠近壁炉和猫咪位置实时变化。');

      return '<p class="s-eyebrow">今晚的声音</p>' +
        '<h2 class="s-title" id="sheetTitle">每一道声响都可以慢慢调</h2>' +
        '<div class="preset-grid">' +
        '<button class="preset-btn" data-sheet-act="preset" data-arg="snow_hearth"><b>❄ 风雪壁炉夜</b><small>小雪 · 旺火 · 海边日落</small></button>' +
        '<button class="preset-btn" data-sheet-act="preset" data-arg="rain_alone"><b>🌧 听雨独处</b><small>细雨 · 深夜电台 · 八音盒</small></button>' +
        '<button class="preset-btn" data-sheet-act="preset" data-arg="thunder_cozy"><b>⛈ 雷雨躲被窝</b><small>关灯 · 厚毛毯 · 远雷</small></button>' +
        '<button class="preset-btn" data-sheet-act="preset" data-arg="morning_bed"><b>☀ 清晨赖床</b><small>晨光 · 窗缝 · 山谷鸟鸣</small></button>' +
        '</div>' +
        '<div class="mixer-list">' + rows + '</div>' +
        '<div class="acoustic-note">声学联动：' + notes.join(' · ') + '</div>' +
        '<div class="btn-row full">' +
        '<button class="ghost-btn" data-sheet-act="sound">' + (soundOn ? '全部静音' : '恢复声音') + '</button>' +
        '<button class="ghost-btn" data-sheet-act="music">' + (state.musicOn ? '暂停背景八音盒' : '打开背景八音盒') + '</button>' +
        '</div>';
    }

    if (kind === 'tv') {
      var list = '';
      for (var ch = 1; ch < C.TV_CHANNELS.length; ch++) {
        var c = C.TV_CHANNELS[ch];
        var on = state.tvOn && state.tvChannel === ch;
        list += '<button class="tv-card' + (on ? ' active' : '') + '" data-sheet-act="tv-set" data-arg="' + ch + '">' +
          '<b>' + ch + ' · ' + c.name + '</b>' +
          '<small>' + (ch === 8 && localVideoName ? ('已选：' + localVideoName.slice(0, 14)) : c.caption.slice(0, 18)) + '</small>' +
          '</button>';
      }
      var vidBtn = (state.tvOn && state.tvChannel === 8 && localVideoUrl)
        ? '<button class="ghost-btn" data-sheet-act="video-toggle">' + (tvVideo.paused ? '继续播放视频' : '暂停视频') + '</button>'
        : '';
      return '<p class="s-eyebrow">壁挂电视遥控器</p>' +
        '<h2 class="s-title" id="sheetTitle">' + (state.tvOn ? ('正在播放 · ' + C.TV_CHANNELS[state.tvChannel].name) : '电视已关闭') + '</h2>' +
        '<p class="s-desc">电视屏幕的柔光会真实映射到旁边的柜子和地板上，关掉房间灯之后特别舒服。</p>' +
        '<div class="tv-grid">' + list + '</div>' +
        '<div class="btn-row full">' +
        '<button class="ghost-btn" data-sheet-act="tv-prev">‹ 上一台</button>' +
        '<button class="ghost-btn" data-sheet-act="tv-next">下一台 ›</button>' +
        vidBtn +
        '</div>' +
        '<div class="btn-row full">' +
        '<button class="primary-btn" data-sheet-act="local-video">选择本地视频播放</button>' +
        '<button class="ghost-btn" data-sheet-act="tv-set" data-arg="' + (state.tvOn ? 0 : 1) + '">' + (state.tvOn ? '关闭电视' : '打开海边日落') + '</button>' +
        '</div>';
    }

    if (kind === 'fire') {
      var fireTxt = state.eternalFire ? '永久燃烧中' : (state.fire <= 12 ? '仅剩暗红炭火' : ('当前火势 ' + Math.round(state.fire) + '%'));
      return '<p class="s-eyebrow">天然毛石壁炉</p>' +
        '<h2 class="s-title" id="sheetTitle">' + fireTxt + '</h2>' +
        '<p class="s-desc">木柴噼啪作响，跳动的火光会微微照亮整个房间的地板、石墙与厚毛毯。开启永久燃烧后，睡前挂机也不必操心添柴。</p>' +
        '<div class="toggle-list">' +
        '<div class="toggle-row"><div><b>壁炉永久燃烧</b><small>火势始终保持温暖适中，不会熄灭</small></div>' +
        '<button class="switch-btn' + (state.eternalFire ? ' on' : '') + '" data-sheet-act="eternal-fire">' + (state.eternalFire ? '已开启' : '已关闭') + '</button></div>' +
        '</div>' +
        '<div class="btn-row full">' +
        '<button class="primary-btn" data-sheet-act="fire">添一根木柴</button>' +
        '<button class="ghost-btn" data-sheet-act="kettle">' + (state.tea > 0 ? '喝一杯热茶' : '泡一杯床头热茶') + '</button>' +
        '</div>';
    }

    if (kind === 'sleep') {
      var timers = [0, 15, 30, 60].map(function (m) {
        return '<button class="chip-btn' + (sleepTimerMin === m ? ' active' : '') + '" data-sleep-timer="' + m + '">' + (m === 0 ? '不定时' : (m + ' 分钟')) + '</button>';
      }).join('');
      return '<p class="s-eyebrow">床、毛毯与晚安模式</p>' +
        '<h2 class="s-title" id="sheetTitle">今晚慢慢睡个好觉</h2>' +
        '<div class="toggle-list">' +
        '<div class="toggle-row"><div><b>躺在床上视角</b><small>切换近床低视角，猫咪常会跳上床陪睡</small></div>' +
        '<button class="switch-btn' + (viewMode === 'bed' ? ' on' : '') + '" data-sheet-act="view-bed">' + (viewMode === 'bed' ? '已躺下' : '去躺着') + '</button></div>' +
        '<div class="toggle-row"><div><b>盖上厚针织毛毯</b><small>毛毯升到视野下方，环境声音也更柔和</small></div>' +
        '<button class="switch-btn' + (state.blanket ? ' on' : '') + '" data-sheet-act="blanket">' + (state.blanket ? '已盖好' : '未盖上') + '</button></div>' +
        '<div class="toggle-row"><div><b>房间暖黄主灯</b><small>关灯后只剩壁炉火光、电视柔光与窗外月雪</small></div>' +
        '<button class="switch-btn' + (state.lampOn ? ' on' : '') + '" data-sheet-act="lamp">' + (state.lampOn ? '亮着' : '已关灯') + '</button></div>' +
        '<div class="toggle-row"><div><b>壁炉永久燃烧</b><small>整夜保持温暖噼啪声</small></div>' +
        '<button class="switch-btn' + (state.eternalFire ? ' on' : '') + '" data-sheet-act="eternal-fire">' + (state.eternalFire ? '常燃' : '自然燃尽') + '</button></div>' +
        '</div>' +
        '<p class="s-eyebrow">定时渐弱关闭声音</p>' +
        '<div class="chip-row">' + timers + '</div>' +
        '<div class="btn-row full">' +
        '<button class="primary-btn" data-sheet-act="sleep-mode">进入纯净睡眠模式（隐藏按钮）</button>' +
        '<button class="ghost-btn" data-sheet-act="curtain">' + (state.curtainOpen ? '拉上窗帘' : '拉开窗帘') + '</button>' +
        '</div>';
    }

    if (kind === 'more') {
      return '<p class="s-eyebrow">檐下安全屋 · 设置与生活</p>' +
        '<h2 class="s-title" id="sheetTitle">一切按你舒服的方式来</h2>' +
        '<p class="s-desc">狸花猫此刻：' + cat.getStatusLabel() + '。</p>' +
        '<div class="toggle-list">' +
        '<div class="toggle-row"><div><b>「什么都不用做」随心模式</b><small>无任务、无数值焦虑、炉火常燃，纯享陪伴</small></div>' +
        '<button class="switch-btn' + (state.carefree ? ' on' : '') + '" data-sheet-act="carefree">' + (state.carefree ? '已开启' : '手账模式') + '</button></div>' +
        '<div class="toggle-row"><div><b>手机陀螺仪 2.5D 视差</b><small>轻轻倾斜手机，房间空间随之微微变化</small></div>' +
        '<button class="switch-btn' + (prefs.gyro ? ' on' : '') + '" data-sheet-act="gyro">' + (prefs.gyro ? '已开启' : '已关闭') + '</button></div>' +
        '<div class="toggle-row"><div><b>长时间挂机省电模式</b><small>降为 18 FPS 与轻量化粒子，进一步降低发热</small></div>' +
        '<button class="switch-btn' + (prefs.powerSaver ? ' on' : '') + '" data-sheet-act="power-saver">' + (prefs.powerSaver ? '省电中' : '标准 30fps') + '</button></div>' +
        '</div>' +
        '<div class="btn-row full">' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="bed">唤猫上床</button>' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="window">唤猫看窗</button>' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="fire">唤猫烤火</button>' +
        '</div>' +
        '<div class="btn-row full">' +
        '<button class="ghost-btn" data-sheet-act="postcard">保存小屋明信片</button>' +
        '<button class="ghost-btn" data-sheet-act="read">读一页书</button>' +
        '<button class="ghost-btn" data-sheet-act="journal">安心手账</button>' +
        '<button class="ghost-btn" data-sheet-act="sleep-morning">睡到天亮</button>' +
        '</div>';
    }

    if (kind === 'journal') {
      var tasksHtml = C.TASKS.map(function (t) {
        return '<li class="' + (state.tasks[t.id] ? 'done' : '') + '"><i>✓</i>' + t.label + '</li>';
      }).join('');
      var st = state.stats;
      var cells = [['添过柴', st.logs], ['摸过猫', st.pets], ['喝过热茶', st.teas], ['听过窗', st.listens], ['住过夜', st.nights], ['读过书', st.books]]
        .map(function (c) { return '<div class="j-cell"><b>' + c[1] + '</b><span>' + c[0] + '</span></div>'; }).join('');
      return '<p class="s-eyebrow">安心手账</p>' +
        '<h2 class="s-title" id="sheetTitle">' + C.calmTitle(state.calm) + ' · 安心 ' + Math.round(state.calm) + '</h2>' +
        '<p class="s-desc">第 ' + state.day + ' 夜 · ' + C.formatClock(state.minutes) + ' · 窗外' + C.WEATHER[state.weather].label + '</p>' +
        '<ul class="j-tasks">' + tasksHtml + '</ul>' +
        '<div class="j-stats">' + cells + '</div>' +
        '<div class="btn-row">' +
        '<button class="ghost-btn danger-btn" data-sheet-act="reset-game">重新开始今晚</button>' +
        '</div>';
    }

    return '';
  }

  sheetBackdrop.addEventListener('click', function (ev) { if (ev.target === sheetBackdrop) closeSheet(); });
  $('#sheetClose').addEventListener('click', closeSheet);

  sheetBody.addEventListener('click', function (ev) {
    var timerBtn = ev.target.closest ? ev.target.closest('[data-sleep-timer]') : null;
    if (timerBtn) {
      setSleepTimer(Number(timerBtn.getAttribute('data-sleep-timer')));
      return;
    }
    var btn = ev.target.closest ? ev.target.closest('[data-sheet-act]') : null;
    if (!btn) return;
    var a = btn.getAttribute('data-sheet-act');
    var arg = btn.getAttribute('data-arg');
    if (a === 'reset-game') {
      if (btn.getAttribute('data-confirm') === '1') {
        state = C.createState({
          minutes: 1338, weather: 'snow', fire: 76, warmth: 78,
          eternalFire: true, carefree: true, tvOn: true, tvChannel: 1,
          catState: 'sleep', catSpot: 'bed', snowDepth: 0.42
        });
        cat.setInitial('sleep', 'bed');
        saveState();
        closeSheet();
        syncUI();
        toast('今晚重新开始了，壁炉燃得正暖。');
      } else {
        btn.setAttribute('data-confirm', '1');
        btn.textContent = '再点一次确认重置';
      }
      return;
    }
    if (a === 'view-window' || a === 'sleep-mode' || a === 'sleep-morning') closeSheet();
    act(a, arg);
  });

  sheetBody.addEventListener('input', function (ev) {
    var rngEl = ev.target && ev.target.getAttribute ? ev.target : null;
    var key = rngEl && rngEl.getAttribute('data-mixer');
    if (!key) return;
    ensureAudio();
    var pct = Number(rngEl.value);
    audio.setVolume(key, pct / 100);
    if (key === 'music' && pct > 0 && !state.musicOn) {
      state.musicOn = true;
      audio.update(0, { musicOn: true });
      audio.apply(false);
      saveState();
    }
    var valEl = sheetBody.querySelector('[data-mixer-val="' + key + '"]');
    if (valEl) valEl.textContent = pct + '%';
    saveMixer();
  });

  sheetBody.addEventListener('change', function (ev) {
    var rngEl = ev.target && ev.target.getAttribute ? ev.target : null;
    if (rngEl && rngEl.getAttribute('data-mixer') === 'thunder' && Number(rngEl.value) >= 15) {
      ensureAudio();
      audio.thunder(0.65);
    }
  });

  /* ---------- 睡到天亮过场 ---------- */
  function handleSleepOverlay(e) {
    sleepOverlayOpen = true;
    var nextLabel = C.WEATHER[e.weather].label;
    sleepInner.innerHTML =
      '<h2>早安，第 ' + e.day + ' 天</h2>' +
      '<p>一觉睡到自然醒，窗外换成了' + nextLabel + '。壁炉还留着温柔余温。</p>' +
      '<button class="primary-btn" id="sleepDoneBtn">伸个懒腰，看看窗外</button>';
    sleepOverlay.hidden = false;
    void sleepOverlay.offsetWidth;
    sleepOverlay.classList.add('show');
    $('#sleepDoneBtn').addEventListener('click', function () {
      audio.click();
      sleepOverlay.classList.remove('show');
      setTimeout(function () {
        sleepOverlayOpen = false;
        sleepOverlay.hidden = true;
        syncUI();
        saveState();
      }, 520);
    });
  }

  /* ---------- UI 同步 ---------- */
  function syncUI() {
    var w = state.weather;
    var wInfo = C.WEATHER[w] || C.WEATHER.snow;
    var phase = C.getPhase(state.minutes);

    $('#clockLabel').textContent = C.formatClock(state.minutes);
    $('#weatherLabel').textContent = (WEATHER_EMOJI[w] || '❄') + ' ' + wInfo.label;

    // 房间状态类
    world.className = 'world weather-' + w +
      (state.lampOn ? ' lamp-on' : ' lamp-off') +
      (state.curtainOpen ? '' : ' curtain-closed') +
      (state.windowOpen ? ' window-open' : '') +
      (state.tvOn ? ' tv-on' : '') +
      (state.fire > 18 && state.kettleHeat >= 99.5 && state.tea <= 0 ? ' kettle-ready' : (state.kettleHeat >= 45 && state.tea <= 0 ? ' kettle-hot' : ''));

    app.classList.toggle('blanket-wrapped', !!state.blanket);
    app.classList.toggle('lamp-off', !state.lampOn);
    app.classList.toggle('power-saver', !!prefs.powerSaver);

    // 窗外三套写实森林实景平滑交叉切换（主落地窗 + 扶手椅后副窗同步）
    var isSnowScene = w === 'snow' || w === 'blizzard';
    var isMorningScene = w === 'morning';
    if (scenerySnow) scenerySnow.classList.toggle('active', isSnowScene);
    if (sceneryMorning) sceneryMorning.classList.toggle('active', isMorningScene);
    if (sceneryRain) sceneryRain.classList.toggle('active', !isSnowScene && !isMorningScene);
    if (subScenerySnow) subScenerySnow.classList.toggle('active', isSnowScene);
    if (subSceneryMorning) subSceneryMorning.classList.toggle('active', isMorningScene);
    if (subSceneryRain) subSceneryRain.classList.toggle('active', !isSnowScene && !isMorningScene);

    // 顶部与底部按钮高亮
    $('#lampBtn').classList.toggle('active', !!state.lampOn);
    $('#lampBtn').classList.toggle('off', !state.lampOn);
    var soundUse = $('#soundQuickBtn use');
    if (soundUse) soundUse.setAttribute('href', soundOn ? '#i-sound' : '#i-mute');
    $('#soundQuickBtn').classList.toggle('off', !soundOn);

    $('#dockBlanket').classList.toggle('active', !!state.blanket);
    $('#dockTv').classList.toggle('active', !!state.tvOn);
    $('#teaReadyChip').hidden = !(state.tea > 0);

    // 观景工具栏文字同步
    var wtOpen = $('#wtOpenBtn');
    if (wtOpen) {
      wtOpen.textContent = state.windowOpen ? '关好窗缝' : '推开窗缝';
      wtOpen.classList.toggle('active', !!state.windowOpen);
    }
    var wtCur = $('#wtCurtainBtn');
    if (wtCur) wtCur.textContent = state.curtainOpen ? '拉上窗帘' : '拉开窗帘';

    // 手账陪伴模式数值条（随心模式完全隐藏，保持极简纯净）
    var strip = $('#journalStrip');
    if (strip) {
      strip.hidden = !!state.carefree;
      if (!state.carefree) syncBars();
    }

    // 同步渲染引擎参数
    weatherScene.setState(w, phase, state.snowDepth);
    fogScene.setWeather(w);
    fireScene.setFire(state.fire);
    tvScene.setState(state.tvOn, state.tvChannel);

    var cold = state.carefree ? 0 : clamp((48 - state.warmth) / 42, 0, 1) * 0.72;
    world.style.setProperty('--cold', cold.toFixed(3));
  }

  function syncBars() {
    var map = { fire: state.fire, warmth: state.warmth, calm: state.calm };
    for (var k in map) {
      var v = clamp(map[k], 0, 100);
      $$('[data-bar="' + k + '"]').forEach(function (el) { el.style.width = v.toFixed(1) + '%'; });
      $$('[data-val="' + k + '"]').forEach(function (el) { el.textContent = String(Math.round(v)); });
    }
    var done = 0;
    for (var i = 0; i < C.TASKS.length; i++) if (state.tasks[C.TASKS[i].id]) done++;
    var chip = $('#taskCountChip');
    if (chip) chip.textContent = '手账 ' + done + '/' + C.TASKS.length;
  }

  function updateSleepTimer() {
    var badge = $('#sleepTimerBadge');
    if (!sleepTimerEnd) {
      badge.hidden = true;
      sleepExitTimer.textContent = '';
      return;
    }
    var remainSec = Math.max(0, (sleepTimerEnd - Date.now()) / 1000);
    var mm = Math.floor(remainSec / 60);
    var ss = Math.floor(remainSec % 60);
    var txt = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    badge.hidden = false;
    badge.textContent = txt;
    sleepExitTimer.textContent = '· ' + txt;

    if (remainSec <= 30 && remainSec > 0) {
      audio.setSleepFade(remainSec / 30);
    } else if (remainSec <= 0 && !sleepEnded) {
      sleepEnded = true;
      sleepTimerEnd = 0;
      sleepTimerMin = 0;
      audio.setSleepFade(0);
      badge.hidden = true;
      sleepExitTimer.textContent = '已静音安睡';
    }
  }

  /* ---------- 智能节流主循环（默认 30 FPS / 省电 18 FPS / 后台暂停） ---------- */
  var rafId = null;
  var lastFrameTs = performance.now();
  var lastLogicTs = performance.now();
  var uiAcc = 0;
  var saveAcc = 0;
  var slowFrameCount = 0;

  function loop(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(loop);

    var minInterval = prefs.powerSaver ? 54 : 32; // 省电 ~18fps，标准 ~30fps
    if (now - lastFrameTs < minInterval) return;
    lastFrameTs = now;

    var dt = clamp((now - lastLogicTs) / 1000, 0, 0.12);
    lastLogicTs = now;

    var t0 = performance.now();

    if (!isTickPaused()) {
      var evs = C.tick(state, dt);
      if (evs.length) handleEvents(evs);
      cat.update(dt, {
        weather: state.weather,
        curtainOpen: state.curtainOpen,
        fire: state.fire,
        bedView: viewMode === 'bed',
        blanket: state.blanket
      });
    }

    // 相机平滑阻尼与 2.5D 视差更新
    updateCamera(dt, false);

    // 渲染窗外多层天气、雾气复雾、炉火、8频道电视
    weatherScene.setState(state.weather, C.getPhase(state.minutes), state.snowDepth);
    weatherScene.update(dt);
    weatherScene.draw();

    fogScene.update(dt);

    fireScene.setFire(state.fire);
    fireScene.update(dt);
    fireScene.draw();

    tvScene.setState(state.tvOn, state.tvChannel);
    tvScene.update(dt);
    tvScene.draw();

    // 动态光影实时同步：炉火跳动 + 电视屏幕色映射 + 闪电全屋照亮
    var fl = fireScene.getFlicker();
    world.style.setProperty('--flicker', fl.toFixed(3));
    if (state.tvOn) {
      var rgb = tvScene.getAmbientRGB();
      world.style.setProperty('--tv-r', String(rgb[0]));
      world.style.setProperty('--tv-g', String(rgb[1]));
      world.style.setProperty('--tv-b', String(rgb[2]));
    }
    var lFlash = weatherScene.getFlash();
    if (lightningFlash) {
      lightningFlash.style.opacity = lFlash > 0.01 ? (lFlash * 0.85).toFixed(3) : '0';
    }

    // 空间声学焦点同步（壁炉位于中左 pan ≈ -0.25，越靠近它柴火声越清晰）
    var fireProx = viewMode === 'window' ? 0.52 : (viewMode === 'bed' ? 0.42 : clamp(1 - Math.abs(cam.targetPan + 0.25) * 0.72, 0.25, 1));
    audio.update(dt, {
      weather: state.weather,
      fire: state.fire,
      curtainOpen: state.curtainOpen,
      windowOpen: state.windowOpen,
      blanket: state.blanket,
      tvOn: state.tvOn,
      tvChannel: state.tvChannel,
      musicOn: state.musicOn,
      fireProximity: fireProx,
      catNear: cat.isNearUser() || viewMode === 'bed',
      catPurring: cat.isPurring()
    });

    uiAcc += dt;
    if (uiAcc >= 0.45) {
      uiAcc = 0;
      $('#clockLabel').textContent = C.formatClock(state.minutes);
      if (!state.carefree) syncBars();
      updateSleepTimer();
    }

    saveAcc += dt;
    if (saveAcc >= 6) {
      saveAcc = 0;
      saveState();
    }

    // 自动低性能降级保护
    var drawCost = performance.now() - t0;
    if (!prefs.powerSaver && drawCost > 26) {
      slowFrameCount++;
      if (slowFrameCount > 24) {
        prefs.powerSaver = true;
        weatherScene.setPowerSaver(true);
        fireScene.setPowerSaver(true);
      }
    } else {
      slowFrameCount = Math.max(0, slowFrameCount - 1);
    }
  }

  function startLoop() {
    if (rafId !== null || document.hidden) return;
    lastFrameTs = performance.now();
    lastLogicTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      saveState();
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    } else {
      startLoop();
    }
  });
  window.addEventListener('pagehide', saveState);
  window.addEventListener('beforeunload', function () {
    saveState();
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
  });

  /* ---------- 全局点击与快捷键 ---------- */
  document.addEventListener('click', function (ev) {
    if (performance.now() < suppressClickUntil) return;
    var panBtn = ev.target && ev.target.closest ? ev.target.closest('[data-pan]') : null;
    if (panBtn) {
      ensureAudio();
      wakeUI();
      cam.targetPan = Number(panBtn.getAttribute('data-pan')) || 0;
      if (!prefs.swipedOnce) { prefs.swipedOnce = true; savePrefs(); }
      audio.click();
      return;
    }
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (el) {
      act(el.getAttribute('data-act'));
      return;
    }
    if (ev.target && ev.target.closest && ev.target.closest('#catActor')) {
      act('cat');
      return;
    }
    if (sleepPureMode) wakeUI();
  });

  catActor.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      act('cat');
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (sheetKind) closeSheet();
      else if (sleepPureMode) togglePureSleep();
      else if (viewMode !== 'room') setViewMode('room');
    }
  });

  /* ---------- 开场欢迎卡 ---------- */
  if (introSeen) {
    intro.hidden = true;
    setTimeout(function () { toast('欢迎回到檐下，炉火一直为你亮着。', 3200); }, 500);
  } else {
    intro.hidden = false;
    $('#enterBtn').addEventListener('click', function () {
      ensureAudio();
      audio.whoosh();
      store(INTRO_KEY, '1');
      intro.classList.add('hide');
      introOpen = false;
      setTimeout(function () { intro.hidden = true; }, 680);
      wakeUI();
    });
  }

  /* ---------- 初始化启动 ---------- */
  onResize();
  syncUI();
  weatherScene.update(0.016);
  weatherScene.draw();
  fireScene.update(0.016);
  fireScene.draw();
  tvScene.update(0.016);
  tvScene.draw();
  wakeUI();
  startLoop();

  window.Yanxia = {
    getState: function () { return state; },
    act: act,
    setViewMode: setViewMode,
    setSleepTimer: setSleepTimer
  };
})();
