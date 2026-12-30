/* 檐下 · 雪夜小屋主控（环视、玻璃涂鸦、混音台、睡眠定时与节能帧率） */
(function () {
  'use strict';

  var C = window.CozyCore;
  var SAVE_KEY = 'yanxia.save.v1';
  var SOUND_KEY = 'yanxia.sound';
  var MIXER_KEY = 'yanxia.mixer.v1';
  var PREFS_KEY = 'yanxia.prefs.v1';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var room;
  var WEATHER_ICONS = { rain: 'rain', heavy_rain: 'rain', thunder: 'thunder', snow: 'snow', blizzard: 'snow', clear_night: 'moon', morning: 'sun' };

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }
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
  var wideViewBtn = $('#wideViewBtn');
  var zoomResetPill = $('#zoomResetPill');
  var floatLayer = $('#floatLayer');
  var windowLine = $('#windowLine');
  var catActor = $('#catActor');
  var catBubble = $('#catBubble');
  var landscape = $('.landscape');
  var motes = $('.dust-motes');
  var glassDrawZone = $('#glassDrawZone');
  var fgBlanketParallax = $('#fgBlanketParallax');
  var fgWrapNote = $('#fgBlanketWrap .wrap-note');
  var lightningFlash = $('#lightningFlash');
  var fireRoomGlow = $('#fireRoomGlow');
  var fireShadow = $('#fireShadowSway');
  var tvRoomGlow = $('#tvRoomGlow');
  var tvVideo = $('#tvVideo');
  var tvBadge = $('#tvBadge');
  var localVideoInput = $('#localVideoInput');
  var sheetBackdrop = $('#sheetBackdrop');
  var sheetBody = $('#sheetBody');
  var sleepOverlay = $('#sleepOverlay');
  var sleepInner = $('#sleepInner');
  var sleepExitPill = $('#sleepExitPill');
  var sleepExitTimer = $('#sleepExitTimer');

  /* ---------- 持久化状态与偏好 ---------- */
  function startNight() {
    // 床边机位看不到电视，新存档不在画面外自动播放。读档仍沿用用户的频道。
    var hasTV = !!window.CozyRoom.choose(window.innerWidth, window.innerHeight, 'room').tv;
    return C.createState({
      minutes: 1338, scenery: 'forest', weather: 'snow', fire: 76, warmth: 78,
      eternalFire: true, carefree: true, tvOn: hasTV, tvChannel: hasTV ? 1 : 0,
      catState: 'sleep', catSpot: 'bed', snowDepth: 0.42
    });
  }
  var state = C.fromJSON(read(SAVE_KEY) || '') || startNight();

  var prefs = { gyro: false, powerSaver: false };
  try {
    var rawPrefs = JSON.parse(read(PREFS_KEY) || '{}');
    if (rawPrefs && typeof rawPrefs === 'object') {
      prefs.gyro = !!rawPrefs.gyro;
      prefs.powerSaver = !!rawPrefs.powerSaver;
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
  var tvCanvas = $('#tvCanvas');
  var tvScene = new window.CozyArt.TVScene(tvCanvas, tvVideo);
  var tvPreview = null;

  var cat = new window.CozyCat(catActor, {
    spots: window.CozyRoom.choose(window.innerWidth, window.innerHeight, 'room').spots,
    onChange: function (cState, cSpot) {
      C.setCatBehavior(state, cState, cSpot);
    },
    onSpeak: function (msg) {
      showCatBubble(msg);
    }
  });
  cat.setInitial(state.catState, state.catSpot);

  var weatherScene = new window.CozyArt.WeatherScene($('#weatherCanvas'), {
    onThunder: function (strength) {
      if (state.scenery === 'cosmos') return;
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
  var sheetKind = null;
  var sleepOverlayOpen = false;
  var sleepPureMode = false;
  var viewMode = state.bedView ? 'bed' : 'room';
  var localVideoUrl = null;
  var localVideoName = '';
  var brushSizes = [{ label: '细', r: 10 }, { label: '中', r: 18 }, { label: '粗', r: 28 }];
  var brushIdx = 1;
  // 睡眠倒计时（毫秒时间戳）
  var sleepTimerMin = 0;
  var sleepTimerEnd = 0;
  var sleepEnded = false;

  // 自动淡出计时
  var idleTimer = null;
  var sleepPeekTimer = null;
  var tvBadgeTimer = null;
  var wrapNoteTimer = null;

  function isTickPaused() { return sleepOverlayOpen; }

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
    if (sheetKind || viewMode === 'window') return;
    idleTimer = setTimeout(function () {
      if (!sheetKind && viewMode !== 'window' && !app.querySelector(':focus-visible')) {
        app.classList.add('ui-faded');
      }
    }, 8500);
  }

  var lookHint = $('#lookHint');
  var panorama = window.createPanorama(cameraEl, world, zoomResetPill, lookHint);
  var cam = {
    vw: window.innerWidth, vh: window.innerHeight,
    pointerX: 0, pointerY: 0, gyroX: 0, gyroY: 0, curPx: 0, curPy: 0
  };

  function updateParallax(dt) {
    // 周期函数让飘雪和前景跟着视线自然越过正后方。
    var smooth = reducedMotion.matches ? 1 : clamp(dt * 10, 0.08, 0.48);
    var px = Math.sin(panorama.view.yaw) + cam.pointerX * 0.65 + cam.gyroX;
    var py = Math.sin(panorama.view.pitch) + cam.pointerY * 0.55 + cam.gyroY;
    cam.curPx = lerp(cam.curPx, reducedMotion.matches ? 0 : clamp(px, -1, 1), smooth);
    cam.curPy = lerp(cam.curPy, reducedMotion.matches ? 0 : clamp(py, -1, 1), smooth);
    weatherScene.setParallax(cam.curPx, cam.curPy);
    fgBlanketParallax.style.setProperty('--fg-px', (-cam.curPx * 24).toFixed(1) + 'px');
    viewport.classList.toggle('looking-vertical', Math.abs(panorama.view.pitch) > 0.55);
    if (world.hidden) return;

    // 正面分为被面、炉边、玻璃和湖面。视线落到景物内部才转焦，避免
    // 窗台和猫同时在画面里时，默认机位把其中一个主体虚化得太重。
    var focus = panorama.view.focus;
    if (viewMode === 'window') focus = drawMode ? 'glass' : 'far';
    else if (cat.state === 'petted' || (viewMode === 'bed' && focus === 'room')) focus = 'near';
    if (focus === 'far' && !state.curtainOpen) focus = 'room';
    if (cameraEl.dataset.focus !== focus) cameraEl.dataset.focus = focus;
    // 远处的雪山比窗框移动得慢，近处的猫与金色光尘则更快。
    var x = prefs.powerSaver ? 0 : cam.curPx;
    var y = prefs.powerSaver ? 0 : cam.curPy;
    landscape.style.setProperty('--lake-x', (x * room.glass[2] * 0.026).toFixed(1) + 'px');
    landscape.style.setProperty('--lake-y', (-y * 7).toFixed(1) + 'px');
    catActor.style.transform = cat.spot === 'bed' ?
      'translate(' + (-x * 17).toFixed(1) + 'px,' + (y * 8).toFixed(1) + 'px)' : '';
    motes.style.transform = 'translate(' + (-x * 26).toFixed(1) + 'px,' + (y * 11).toFixed(1) + 'px)';
  }

  function mountRoom() {
    room = window.CozyRoom.choose(cam.vw, cam.vh, viewMode);
    window.CozyRoom.mount(world, room);
    cameraEl.classList.toggle('wide-room', !!room.tv);
    panorama.mount(room);
    cat.spots = room.spots;
    cat.applyVisual();
    weatherScene.setRoom(room);
    fogScene.resize(room.glass[2], room.glass[3]);
  }

  // 只在取景区域变化时读取布局。刘海、手账和换行后的工具栏都要留出空间。
  function frameCamera() {
    var top = 0, bottom = cam.vh;
    if (viewMode === 'window') {
      top = $('.view-info').getBoundingClientRect().bottom + 6;
      bottom = $('#windowTools').getBoundingClientRect().top - 6;
    }
    panorama.frame(cam.vw, cam.vh, viewMode, top, bottom);
  }

  function onResize() {
    cam.vw = viewport.clientWidth || window.innerWidth;
    cam.vh = viewport.clientHeight || window.innerHeight;
    cancelGesture();
    if (room !== window.CozyRoom.choose(cam.vw, cam.vh, viewMode)) mountRoom();
    // 转屏只更换原画和焦距，保留原来的朝向。
    frameCamera();
    panorama.render(0, true);
  }
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) {
    var layoutObserver = new ResizeObserver(function (entries) {
      if (entries.some(function (entry) { return entry.target === viewport; })) onResize();
      else if (viewMode === 'window') frameCamera();
    });
    layoutObserver.observe(viewport);
    layoutObserver.observe($('.view-info'));
    layoutObserver.observe($('#windowTools'));
  }

  var activePointers = new Map();
  var drag = null;
  var pinch = null;
  var suppressClickUntil = 0;
  var drawMode = false;
  var stroke = null;

  function setDrawMode(on) {
    drawMode = on;
    viewport.classList.toggle('draw-mode', on);
    $('#wtDrawBtn').setAttribute('aria-pressed', String(on));
    $('#wtDrawBtn').textContent = on ? '停止画画' : '雾上画画';
    if (on && fogScene.fogLevel < 0.3) fogScene.breatheFog();
    if (!on) endStroke();
  }

  function endStroke() {
    stroke = null;
    fogScene.endDraw();
  }

  function cancelGesture() {
    activePointers.clear();
    pinch = drag = null;
    endStroke();
    viewport.classList.remove('dragging');
  }

  function pinchMetrics() {
    var pts = Array.from(activePointers.values());
    return {
      x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2,
      dist: Math.max(20, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
    };
  }

  function beginDrag(id, point, moved) {
    drag = { id: id, start: panorama.start(point.x, point.y), moved: moved };
  }

  viewport.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 || sheetKind || sleepOverlayOpen || sleepPureMode || activePointers.size >= 2) return;
    ensureAudio();
    wakeUI();
    var point = { x: ev.clientX, y: ev.clientY };
    activePointers.set(ev.pointerId, point);
    if (activePointers.size === 2) {
      endStroke();
      drag = null;
      var mid = pinchMetrics();
      pinch = { start: panorama.start(mid.x, mid.y), dist: mid.dist };
      activePointers.forEach(function (_, id) { viewport.setPointerCapture(id); });
      viewport.classList.add('dragging');
      return;
    }
    if (drawMode && ev.target === glassDrawZone) {
      var uv = panorama.glassPoint(point.x, point.y);
      if (uv) {
        stroke = ev.pointerId;
        glassDrawZone.setPointerCapture(ev.pointerId);
        fogScene.beginDraw(uv[0], uv[1]);
        return;
      }
    }
    beginDrag(ev.pointerId, point, false);
  });

  viewport.addEventListener('pointermove', function (ev) {
    if (!activePointers.has(ev.pointerId)) {
      if (ev.pointerType === 'mouse') {
        cam.pointerX = ev.clientX / cam.vw * 2 - 1;
        cam.pointerY = ev.clientY / cam.vh * 2 - 1;
      }
      return;
    }
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch) {
      var mid = pinchMetrics();
      panorama.zoomAt(pinch.start, pinch.start.zoom * mid.dist / pinch.dist, mid.x, mid.y);
    } else if (stroke === ev.pointerId) {
      var uv = panorama.glassPoint(ev.clientX, ev.clientY);
      if (uv) fogScene.moveDraw(uv[0], uv[1]);
    } else if (drag && drag.id === ev.pointerId) {
      if (!drag.moved) {
        if (Math.hypot(ev.clientX - drag.start.x, ev.clientY - drag.start.y) < 6) return;
        // 确认是拖动再捕获。点猫、书和炉火时，点击仍能落到原物件上。
        viewport.setPointerCapture(ev.pointerId);
        viewport.classList.add('dragging');
        drag.moved = true;
      }
      panorama.drag(drag.start, ev.clientX, ev.clientY);
    }
  });

  function endDrag(ev) {
    if (!activePointers.delete(ev.pointerId)) return;
    if (stroke === ev.pointerId) endStroke();
    if (pinch || (drag && drag.moved)) suppressClickUntil = performance.now() + 240;
    if (pinch && activePointers.size === 1) {
      // 双指结束后，留在屏幕上的手指可以直接继续环视。
      activePointers.forEach(function (point, id) { beginDrag(id, point, true); });
      pinch = null;
      return;
    }
    pinch = drag = null;
    viewport.classList.remove('dragging');
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', cancelGesture);

  viewport.addEventListener('wheel', function (ev) {
    if (sheetKind || sleepOverlayOpen || sleepPureMode) return;
    ev.preventDefault();
    wakeUI();
    var start = panorama.start(ev.clientX, ev.clientY);
    var unit = ev.deltaMode === 1 ? 16 : (ev.deltaMode === 2 ? cam.vh : 1);
    if (!ev.ctrlKey && (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY))) {
      panorama.turn((ev.deltaX || ev.deltaY) * unit / start.f, 0);
      return;
    }
    panorama.zoomAt(start, start.zoom * Math.exp(-ev.deltaY * unit * 0.0014), start.x, start.y);
  }, { passive: false });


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
  function anchor(key) {
    if (key === 'cat') return cat.getAnchor();
    var box = key === 'window' ? room.glass : room.hits[key === 'blanket' ? 'bed' : key];
    return box ? [box[0] + box[2] * 0.5, box[1] + box[3] * 0.5] : [room.width / 2, room.height / 2];
  }
  function scheduleRemove(el, ms) {
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, ms);
  }
  function floatAt(key, text, opts) {
    opts = opts || {};
    var a = anchor(key);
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
    cancelGesture();
    setDrawMode(false);
    viewMode = mode;
    lookHint.hidden = true;
    panorama.reset();
    state.bedView = mode === 'bed';
    viewport.classList.toggle('view-window', mode === 'window');
    viewport.classList.toggle('view-bed', mode === 'bed');
    viewport.classList.toggle('view-wide', mode === 'wide');
    $('#viewBackPill').hidden = mode === 'room';
    $('#windowTools').hidden = mode !== 'window';
    $('.bottom-dock').hidden = mode === 'window';
    var switchRoom = window.CozyRoom.choose(cam.vw, cam.vh, mode) !== room;
    if (switchRoom) mountRoom();
    closeSheet();
    if (mode === 'window') {
      if (!state.curtainOpen) act('curtain');
    } else if (mode === 'bed') {
      cat.onBedToggle(true);
      if (!state.blanket) act('blanket');
    }
    saveState();
    syncUI();
    frameCamera();
    if (switchRoom) panorama.render(0, true);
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
    cancelGesture();
    sleepPureMode = !sleepPureMode;
    app.classList.toggle('sleep-pure', sleepPureMode);
    $('#uiChrome').inert = sleepPureMode;
    cameraEl.inert = sleepPureMode;
    sleepExitPill.hidden = !sleepPureMode;
    if (sleepPureMode) {
      setDrawMode(false);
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
        case 'scenery':
          audio.whoosh();
          weatherScene.setScenery(e.scenery);
          fogScene.setWeather(state.weather, e.scenery);
          if (e.scenery === 'cosmos') fogScene.clearFog();
          cat.onWeatherChange(state.weather, e.scenery);
          var scInfo = C.SCENERIES[e.scenery];
          toast('窗外世界已切往 ' + scInfo.icon + ' ' + scInfo.fullLabel + ' · ' + scInfo.desc, 3400);
          break;
        case 'weather':
          audio.whoosh();
          fogScene.setWeather(e.weather, state.scenery);
          cat.onWeatherChange(e.weather, state.scenery);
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
          showWindowLine(e.line || list[e.lineIndex % list.length], 6800);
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
    // 在背向窗户时操作窗边工具，先把相机带回玻璃前。
    if (viewMode === 'window' && (name === 'fog-heart' || name === 'fog-breathe' || name === 'fog-clear' ||
      name === 'listen' || name === 'scenery-next' || name === 'curtain' || name === 'window-open' ||
      (name === 'fog-draw' && !drawMode))) {
      if (world.hidden || Math.abs(panorama.view.yaw) > 0.42 || Math.abs(panorama.view.pitch) > 0.4) {
        panorama.reset();
      }
    }
    var events;
    switch (name) {
      case 'view-window': setViewMode('window'); return;
      case 'view-tv':
        if (!state.tvOn) handleEvents(C.setTVChannel(state, 1));
        setViewMode('tv');
        return;
      case 'fog-draw':
        if (!state.curtainOpen) act('curtain');
        setDrawMode(!drawMode);
        return;
      case 'view-room': setViewMode('room'); return;
      case 'view-wide': setViewMode(viewMode === 'wide' ? 'room' : 'wide'); return;
      case 'view-bed': setViewMode(viewMode === 'bed' ? 'room' : 'bed'); return;
      case 'zoom-reset':
        cancelGesture();
        panorama.reset();
        audio.click();
        return;
      case 'scenery':
        events = C.setScenery(state, arg);
        break;
      case 'scenery-next':
        var idx = C.SCENERY_ORDER.indexOf(state.scenery);
        var nextSc = C.SCENERY_ORDER[(idx + 1) % C.SCENERY_ORDER.length];
        events = C.setScenery(state, nextSc);
        break;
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
        if (!state.curtainOpen) act('curtain');
        audio.whoosh();
        fogScene.breatheFog();
        toast('在冷玻璃上哈了一口气，水雾蒙上来了。');
        return;
      case 'fog-heart':
        if (!state.curtainOpen) act('curtain');
        fogScene.drawHeart();
        toast('留一颗心，等水雾慢慢散去。');
        return;
      case 'fog-brush':
        brushIdx = (brushIdx + 1) % brushSizes.length;
        fogScene.setBrushSize(brushSizes[brushIdx].r);
        if ($('#wtBrushBtn')) $('#wtBrushBtn').textContent = '画笔 · ' + brushSizes[brushIdx].label;
        audio.click();
        return;
      case 'fog-clear':
        setDrawMode(false);
        audio.whoosh();
        fogScene.clearFog();
        toast('玻璃擦得干干净净，远处的山林更清晰了。');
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
      case 'curtain':
        setDrawMode(false);
        events = C.toggleCurtain(state);
        break;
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

  /* ---------- 声景预设与呼唤小猫 ---------- */
  function applyPreset(id) {
    ensureAudio();
    if (id === 'snow_hearth') {
      C.setScenery(state, 'forest');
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
      toast('已切换：风雪壁炉夜 · 幽深雪林与暖黄壁炉');
    } else if (id === 'ocean_tide') {
      C.setScenery(state, 'ocean');
      C.setWeather(state, 'clear_night');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, true);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, false);
      C.toggleBlanket(state, false);
      C.setTVChannel(state, 0);
      C.toggleMusic(state, false);
      audio.setVolumes({ rain: 0.45, fire: 0.48, purr: 0.32, wind: 0.72, thunder: 0.0, tv: 0.2, music: 0.25 });
      setViewMode('room');
      toast('已切换：海边听涛夜 · 辽阔海面、旋转灯塔与潮汐浪声');
    } else if (id === 'cloud_drift') {
      C.setScenery(state, 'clouds');
      C.setWeather(state, 'morning');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, true);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, true);
      C.toggleBlanket(state, false);
      C.setTVChannel(state, 0);
      C.toggleMusic(state, true);
      audio.setVolumes({ rain: 0.1, fire: 0.32, purr: 0.30, wind: 0.64, thunder: 0.0, tv: 0.18, music: 0.42 });
      setViewMode('room');
      toast('已切换：云端漫步 · 万米云海、晨光光斑与高空微风');
    } else if (id === 'cosmos_voyage') {
      C.setScenery(state, 'cosmos');
      C.setWeather(state, 'clear_night');
      C.toggleCurtain(state, true);
      C.toggleWindowOpen(state, false);
      C.toggleEternalFire(state, true);
      C.toggleLamp(state, false);
      C.toggleBlanket(state, true);
      C.setTVChannel(state, 0);
      C.toggleMusic(state, false);
      fogScene.clearFog();
      audio.setVolumes({ rain: 0.35, fire: 0.54, purr: 0.40, wind: 0.55, thunder: 0.0, tv: 0.15, music: 0.22 });
      setViewMode('room');
      toast('已切换：宇宙漫游 · 冰环行星、浩瀚星河与深空静谧');
    } else if (id === 'rain_alone') {
      C.setScenery(state, 'forest');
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
      C.setScenery(state, 'forest');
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
    }
    weatherScene.setScenery(state.scenery);
    fogScene.setWeather(state.weather, state.scenery);
    cat.onWeatherChange(state.weather, state.scenery);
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
  var sheetOpener = null;
  function openSheet(kind) {
    cancelGesture();
    if (!sheetKind) sheetOpener = document.activeElement;
    sheetKind = kind;
    sheetBackdrop.dataset.panel = kind;
    refreshSheet();
    sheetBackdrop.hidden = false;
    sheetBackdrop.inert = false;
    viewport.inert = true;
    $('#uiChrome').inert = true;
    $('.sheet-card').scrollTop = 0;
    sheetBackdrop.classList.add('open');
    $('#sheetClose').focus({ preventScroll: true });
    app.classList.remove('ui-faded');
    clearTimeout(idleTimer);
    audio.click();
  }

  function closeSheet() {
    if (!sheetKind) return;
    sheetKind = null;
    tvPreview = null;
    sheetBackdrop.classList.remove('open');
    sheetBackdrop.inert = true;
    viewport.inert = false;
    $('#uiChrome').inert = sleepPureMode;
    if (sheetOpener && !sleepPureMode) sheetOpener.focus({ preventScroll: true });
    sheetOpener = null;
    setTimeout(function () { if (!sheetKind) sheetBackdrop.hidden = true; }, 240);
    wakeUI();
  }

  function refreshSheet() {
    if (!sheetKind) return;
    var active = document.activeElement;
    var index = $$('button', sheetBody).indexOf(active);
    sheetBody.innerHTML = renderSheet(sheetKind);
    tvPreview = $('#tvPreview', sheetBody);
    if (tvPreview) tvPreview.getContext('2d').drawImage(tvCanvas, 0, 0);
    var replacement = index >= 0 && $$('button', sheetBody)[index];
    if (replacement) replacement.focus({ preventScroll: true });
  }
  function renderSheet(kind) {
    if (kind === 'weather') {
      var sceneryCards = C.SCENERY_ORDER.map(function (id) {
        var sc = C.SCENERIES[id];
        var on = state.scenery === id;
        var symbol = { forest: 'peaks', ocean: 'waves', clouds: 'cloud', cosmos: 'night' }[id];
        return '<button class="sc-card sc-' + id + (on ? ' active' : '') + '" data-sheet-act="scenery" data-arg="' + id + '" aria-pressed="' + on + '">' +
          icon(symbol) + '<b>' + sc.label + '</b></button>';
      }).join('');
      var cards = C.WEATHER_ORDER.map(function (id) {
        var w = C.WEATHER[id];
        var on = state.weather === id;
        return '<button class="w-card' + (on ? ' active' : '') + '" data-sheet-act="weather" data-arg="' + id + '" aria-pressed="' + on + '">' +
          icon(WEATHER_ICONS[id]) + w.label + '</button>';
      }).join('');
      var weather = state.scenery === 'cosmos'
        ? '<p class="s-desc">星空下没有雨雪。回到森林、海边或云海就能切换天气。</p>'
        : '<p class="s-subhead">天气</p><div class="weather-grid">' + cards + '</div>';
      return '<h2 class="s-title" id="sheetTitle">窗外</h2>' +
        '<div class="scenery-grid">' + sceneryCards + '</div>' + weather +
        '<div class="btn-row full window-options">' +
        '<button class="ghost-btn" data-sheet-act="window-open">' + (state.windowOpen ? '关好窗户' : '推开窗缝') + '</button>' +
        '<button class="ghost-btn" data-sheet-act="curtain">' + (state.curtainOpen ? '拉上窗帘' : '拉开窗帘') + '</button></div>' +
        '<button class="primary-btn window-near" data-sheet-act="view-window">走近窗边</button>';
    }
    if (kind === 'audio') {
      var rows = [
        ['rain', '窗外雨声'], ['fire', '壁炉柴火'], ['purr', '猫咪呼噜'], ['wind', '窗外风声'],
        ['thunder', '远处雷声'], ['tv', '电视声音'], ['music', '背景音乐']
      ].map(function (item) {
        var k = item[0], pct = Math.round((audio.volumes[k] || 0) * 100);
        return '<div class="mixer-row">' +
          '<span class="mixer-label">' + item[1] + '</span>' +
          '<input class="mixer-range" aria-label="' + item[1] + '" type="range" min="0" max="100" value="' + pct + '" data-mixer="' + k + '">' +
          '<span class="mixer-val" data-mixer-val="' + k + '">' + pct + '%</span>' +
          '</div>';
      }).join('');

      var notes = [];
      if (state.scenery === 'ocean') notes.push('海边世界（海浪潮汐拍岸声已自动融入）');
      else if (state.scenery === 'clouds') notes.push('万米云海（高空轻风空灵绵长）');
      else if (state.scenery === 'cosmos') notes.push('浩瀚宇宙（室外雨风静默，深空静谧低频轻鸣）');
      if (!state.curtainOpen) notes.push('窗帘已拉上（窗外声变闷柔和）');
      if (state.windowOpen) notes.push('窗户开着缝（窗外声放大清亮）');
      if (state.blanket) notes.push('已盖毛毯（整体环境声柔和包裹）');
      if (cat.isNearUser()) notes.push('小猫在床边（呼噜声贴近耳畔）');
      if (!notes.length) notes.push('声音会随四大窗外世界、拉窗帘、开窗、盖毛毯与猫咪位置实时变化。');

      var presets = [
        ['snow_hearth', '雪夜炉火'], ['ocean_tide', '夜听潮声'], ['cloud_drift', '云上清晨'],
        ['cosmos_voyage', '漫游星空'], ['rain_alone', '深夜听雨'], ['thunder_cozy', '雷雨被窝']
      ].map(function (p) {
        return '<button class="preset-btn" data-sheet-act="preset" data-arg="' + p[0] + '">' + p[1] + '</button>';
      }).join('');
      return '<h2 class="s-title" id="sheetTitle">声音</h2>' +
        '<p class="s-subhead">切换场景与声音</p><div class="preset-grid">' + presets + '</div>' +
        '<div class="mixer-list">' + rows + '</div>' +
        '<div class="acoustic-note">' + notes.join(' · ') + '</div>' +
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
        '<button class="tv-watch" data-sheet-act="view-tv">' +
        (state.tvOn ? '<canvas id="tvPreview" width="260" height="204" aria-hidden="true"></canvas>' : '') +
        icon('expand') + (state.tvOn ? '去看电视' : '打开电视，坐近一点') + '</button>' +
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
      return '<h2 class="s-title" id="sheetTitle">我的小屋</h2>' +
        '<p class="s-desc">狸花猫' + cat.getStatusLabel() + '。左右滑动可在窗前转动 120°，上下滑动看星灯和手账。双指或滚轮缩放，点「回正」恢复视角。</p>' +
        '<div class="toggle-list">' +
        '<div class="toggle-row"><div><b>「什么都不用做」随心模式</b><small>无任务、无数值焦虑、炉火常燃，纯享陪伴</small></div>' +
        '<button class="switch-btn' + (state.carefree ? ' on' : '') + '" data-sheet-act="carefree">' + (state.carefree ? '已开启' : '手账模式') + '</button></div>' +
        '<div class="toggle-row"><div><b>手机陀螺仪 2.5D 视差</b><small>轻轻倾斜手机，房间空间随之微微变化</small></div>' +
        '<button class="switch-btn' + (prefs.gyro ? ' on' : '') + '" data-sheet-act="gyro">' + (prefs.gyro ? '已开启' : '已关闭') + '</button></div>' +
        '<div class="toggle-row"><div><b>长时间挂机省电模式</b><small>降为 18 FPS 与轻量化粒子，进一步降低发热</small></div>' +
        '<button class="switch-btn' + (prefs.powerSaver ? ' on' : '') + '" data-sheet-act="power-saver">' + (prefs.powerSaver ? '省电中' : '标准 30fps') + '</button></div>' +
        '</div>' +
        '<div class="btn-row full">' +
        '<button class="ghost-btn" data-sheet-act="view-wide">' + (viewMode === 'wide' ? '返回标准视角' : '拉远宽景总览') + '</button>' +
        '<button class="ghost-btn" data-sheet-act="view-window">走近窗边</button>' +
        '<button class="ghost-btn" data-sheet-act="fire-panel">照看炉火</button>' +
        '<button class="ghost-btn" data-sheet-act="view-bed">躺床视角</button>' +
        '</div>' +
        '<div class="btn-row trio">' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="bed">唤猫上床</button>' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="window">唤猫看窗</button>' +
        '<button class="ghost-btn" data-sheet-act="cat-call" data-arg="fire">唤猫烤火</button>' +
        '</div>' +
        '<div class="btn-row trio">' +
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
        state = startNight();
        tvVideo.pause();
        cat.setInitial('sleep', 'bed');
        fogScene.clearFog();
        setViewMode('room');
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
    viewport.inert = true;
    $('#uiChrome').inert = true;
    var nextLabel = C.WEATHER[e.weather].label;
    sleepInner.innerHTML =
      '<h2>早安，第 ' + e.day + ' 天</h2>' +
      '<p>一觉睡到自然醒，窗外换成了' + nextLabel + '。壁炉还留着温柔余温。</p>' +
      '<button class="primary-btn" id="sleepDoneBtn">伸个懒腰，看看窗外</button>';
    sleepOverlay.hidden = false;
    void sleepOverlay.offsetWidth;
    sleepOverlay.classList.add('show');
    $('#sleepDoneBtn').focus({ preventScroll: true });
    $('#sleepDoneBtn').addEventListener('click', function () {
      audio.click();
      sleepOverlay.classList.remove('show');
      setTimeout(function () {
        sleepOverlayOpen = false;
        sleepOverlay.hidden = true;
        viewport.inert = false;
        $('#uiChrome').inert = false;
        setViewMode('room');
      }, 520);
    });
  }

  /* ---------- UI 同步 ---------- */
  function syncUI() {
    var w = state.weather;
    var sc = state.scenery || 'forest';
    var wInfo = C.WEATHER[w] || C.WEATHER.snow;
    var scInfo = C.SCENERIES[sc] || C.SCENERIES.forest;
    var phase = C.getPhase(state.minutes);

    $('#clockLabel').textContent = C.formatClock(state.minutes);
    $('#sceneryLabel').textContent = scInfo.label;
    $('#weatherIcon use').setAttribute('href', '#i-' + (sc === 'cosmos' ? 'moon' : WEATHER_ICONS[w]));
    $('#weatherLabel').textContent = sc === 'cosmos' ? '星空' : wInfo.label;
    $('#statusPill').setAttribute('aria-label', scInfo.label + '，' + (sc === 'cosmos' ? '星空' : wInfo.label) + '，切换窗景和天气');
    if (state.blanket && !$('.fg-blanket-img').hasAttribute('src')) {
      $('.fg-blanket-img').src = 'assets/knit.webp?v=5.0.0';
    }
    // 房间状态类
    world.className = 'world weather-' + w + ' scenery-' + sc +
      (state.lampOn ? ' lamp-on' : ' lamp-off') +
      (state.curtainOpen ? '' : ' curtain-closed') +
      (state.windowOpen ? ' window-open' : '') +
      (state.tvOn ? ' tv-on' : '') +
      (state.fire > 18 && state.kettleHeat >= 99.5 && state.tea <= 0 ? ' kettle-ready' : (state.kettleHeat >= 45 && state.tea <= 0 ? ' kettle-hot' : ''));

    app.classList.toggle('blanket-wrapped', !!state.blanket);
    app.classList.toggle('lamp-off', !state.lampOn);
    app.classList.toggle('power-saver', !!prefs.powerSaver);

    // 顶部与底部按钮高亮
    if (wideViewBtn) wideViewBtn.classList.toggle('active', viewMode === 'wide');
    $('#lampBtn').setAttribute('aria-pressed', String(state.lampOn));
    $('#soundQuickBtn').setAttribute('aria-pressed', String(soundOn));
    $('#dockBlanket').setAttribute('aria-pressed', String(state.blanket));
    $('#lampBtn').classList.toggle('off', !state.lampOn);
    var soundUse = $('#soundQuickBtn use');
    if (soundUse) soundUse.setAttribute('href', soundOn ? '#i-sound' : '#i-mute');
    $('#soundQuickBtn').classList.toggle('off', !soundOn);

    $('#dockBlanket').classList.toggle('active', !!state.blanket);
    $('#dockTv').classList.toggle('active', !!state.tvOn);
    $('#teaReadyChip').hidden = !(state.tea > 0);

    // 观景工具栏文字同步
    var wtSc = $('#wtSceneryBtn');
    if (wtSc) wtSc.textContent = '换窗景 · ' + scInfo.label;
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
    weatherScene.setState(w, phase, state.snowDepth, sc);
    fogScene.setWeather(w, sc);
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
  var lastLookTs = performance.now();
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

    // 手势跟随屏幕刷新。即使粒子降到 18 FPS，也不让手指拖着镜头等下一帧。
    var direct = reducedMotion.matches || !!pinch || !!(drag && drag.moved);
    panorama.render(clamp((now - lastLookTs) / 1000, 0, 0.1), direct);
    lastLookTs = now;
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
        scenery: state.scenery,
        weather: state.weather,
        curtainOpen: state.curtainOpen,
        fire: state.fire,
        bedView: viewMode === 'bed',
        blanket: state.blanket
      });
    }

    updateParallax(dt);

    // 转向背面仍推进时间和声音，只省去视野外的像素绘制。
    weatherScene.setState(state.weather, C.getPhase(state.minutes), state.snowDepth, state.scenery);
    weatherScene.update(reducedMotion.matches ? dt * 0.24 : dt);
    if (!world.hidden) weatherScene.draw();

    fogScene.update(dt);

    fireScene.setFire(state.fire);
    fireScene.update(reducedMotion.matches ? dt * 0.25 : dt);
    if (!world.hidden) fireScene.draw();

    tvScene.setState(state.tvOn, state.tvChannel);
    tvScene.update(dt);
    if (((room.tv && !world.hidden) || tvPreview) && state.tvOn) {
      tvScene.draw();
      if (tvPreview) tvPreview.getContext('2d').drawImage(tvCanvas, 0, 0);
    }
    // 动态光影实时同步：炉火跳动 + 电视屏幕色映射 + 闪电全屋照亮
    // 仅更新发光图层，避免逐帧改变整棵场景 DOM 的继承样式。
    var fl = fireScene.getFlicker().toFixed(3);
    fireRoomGlow.style.setProperty('--flicker', fl);
    fireShadow.style.setProperty('--flicker', fl);
    if (state.tvOn && room.tv) {
      var rgb = tvScene.getAmbientRGB();
      tvRoomGlow.style.setProperty('--tv-r', String(rgb[0]));
      tvRoomGlow.style.setProperty('--tv-g', String(rgb[1]));
      tvRoomGlow.style.setProperty('--tv-b', String(rgb[2]));
    }
    var lFlash = reducedMotion.matches || state.scenery === 'cosmos' ? 0 : weatherScene.getFlash();
    if (lightningFlash) {
      lightningFlash.style.opacity = lFlash > 0.01 ? (lFlash * 0.85).toFixed(3) : '0';
    }

    var fireProx = panorama.fireProximity();
    if (viewMode === 'window') fireProx *= 0.7;
    if (viewMode === 'bed') fireProx *= 0.5;
    audio.update(dt, {
      scenery: state.scenery,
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
        app.classList.add('power-saver');
        weatherScene.setPowerSaver(true);
        fireScene.setPowerSaver(true);
      }
    } else {
      slowFrameCount = Math.max(0, slowFrameCount - 1);
    }
  }

  function startLoop() {
    if (rafId !== null || document.hidden) return;
    lastLookTs = lastFrameTs = performance.now();
    lastLogicTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      cancelGesture();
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
    if (sleepPureMode && !sleepExitPill.contains(ev.target)) { wakeUI(); return; }
    if (performance.now() < suppressClickUntil && viewport.contains(ev.target)) return;
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (el) {
      act(el.getAttribute('data-act'));
      return;
    }
    if (ev.target && ev.target.closest && ev.target.closest('#catActor')) {
      act('cat');
      return;
    }
  });

  catActor.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      act('cat');
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (sleepOverlayOpen) $('#sleepDoneBtn').click();
      else if (sheetKind) closeSheet();
      else if (sleepPureMode) togglePureSleep();
      else if (drawMode) setDrawMode(false);
      else if (viewMode !== 'room') setViewMode('room');
      else panorama.reset();
      return;
    }
    if (sheetKind || sleepOverlayOpen || sleepPureMode || ev.altKey || ev.metaKey || ev.ctrlKey) return;
    var step = Math.PI / 8;
    switch (ev.key) {
      case 'ArrowLeft': panorama.turn(-step, 0); break;
      case 'ArrowRight': panorama.turn(step, 0); break;
      case 'ArrowUp': panorama.turn(0, step); break;
      case 'ArrowDown': panorama.turn(0, -step); break;
      case 'Home': panorama.reset(); break;
      default: return;
    }
    ev.preventDefault();
    wakeUI();
  });

  // 首次触摸解锁声音。沉浸时第一次轻触只唤醒界面，不误点画中的物件。
  document.addEventListener('pointerdown', function (ev) {
    if (sleepPureMode) { wakeUI(); return; }
    if (app.classList.contains('ui-faded') && viewport.contains(ev.target)) {
      suppressClickUntil = performance.now() + 420;
    }
    wakeUI();
  }, true);
  document.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'mouse' && !sleepPureMode) wakeUI();
  });
  document.addEventListener('focusin', wakeUI);

  /* ---------- 初始化启动 ---------- */
  if (viewMode === 'bed') {
    viewport.classList.add('view-bed');
    $('#viewBackPill').hidden = false;
  }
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
