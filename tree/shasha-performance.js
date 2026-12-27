import { groundDistance, groundScale } from './ground-depth.js?v=1.1.0';
import { PERFORMANCE_COPY } from './garden-copy.mjs?v=1.10.0';
import { shashaImage, shashaOutfit } from './shasha-art.js?v=1.1.1';

// 起点留给沙沙和小狗相遇，沿石径绕行。
const WALK_SOLE = .91;
const STROLL_POINTS = [
  { x: 41, bottom: 24 },
  { x: 50, bottom: 34 },
  { x: 53, bottom: 22 },
  { x: 47, bottom: 16 },
];

function touchDirection(walkerRect, targetRect) {
  if (!walkerRect.width || !walkerRect.height || !targetRect.width || !targetRect.height) return 0;
  const dx = (targetRect.left + targetRect.width / 2) - (walkerRect.left + walkerRect.width / 2);
  if (Math.abs(dx) > (walkerRect.width + targetRect.width) * .45) return 0;
  if (walkerRect.bottom < targetRect.top || walkerRect.top > targetRect.bottom) return 0;
  if (Math.abs(walkerRect.bottom - targetRect.bottom) > walkerRect.height * .38) return 0;
  return dx < 0 ? -1 : 1;
}

function createStroll(scene, loadSheet, getOutfit, critters, groundDepth) {
  const walker = scene.querySelector('#shasha-walker');
  const sprite = walker.querySelector('.shasha-walk-sprite');
  const fire = scene.querySelector('#campfire');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let spot = STROLL_POINTS[0];
  let next = 1;
  let ready = false;
  let performing = false;
  let sleeping = false;
  let waiting = false;
  let supervision = null;
  let facing = 1;
  let timer;
  let leg;
  let activity = 0;
  let pose = 'walk';
  let artRequest = 0;
  let depthFrame;
  let touchedKey = null;
  let petCooldownUntil = 0;
  let snackCooldownUntil = 0;
  let releasePaw;

  function setPose(next) {
    pose = next;
    const request = ++artRequest;
    const outfit = getOutfit();
    return loadSheet(next, outfit).then(sheet => {
      // 换装或动作切换后，较早结束的图片加载不能覆盖当前造型。
      if (request !== artRequest || outfit !== getOutfit() || !sheet) return false;
      sprite.style.backgroundImage = `url("${sheet.src}")`;
      if (!ready) { ready = true; update(); }
      return true;
    });
  }

  function findTouchTarget(walkerRect = walker.getBoundingClientRect()) {
    if (!walkerRect.width || !walkerRect.height) return null;
    const pet = critters?.petNear(walkerRect);
    if (pet) return { ...pet, key: `pet:${pet.id}`, kind: 'reach' };
    if (fire && !fire.hidden) {
      const direction = touchDirection(walkerRect, fire.getBoundingClientRect());
      if (direction) return { key: 'campfire', kind: 'pet', direction };
    }
    return null;
  }

  let lastGlow = -1;
  let soleInset = 0;
  function syncDepth(rect = walker.getBoundingClientRect()) {
    if (!rect.height) return;
    // 行走图的鞋底在画面高度约 91% 处，下面是透明留白。
    const foot = rect.top + rect.height * WALK_SOLE;
    const yard = walker.parentElement.getBoundingClientRect();
    if (yard.height) soleInset = rect.height * (1 - WALK_SOLE) / yard.height * 100;
    const bottomPct = yard.height ? (yard.bottom - foot) / yard.height * 100 : 0;
    const scale = groundScale(bottomPct).toFixed(3);
    groundDepth.place(walker, foot - yard.top, 7);
    if (yard.width && yard.height) {
      const xPct = (rect.left + rect.width / 2 - yard.left) / yard.width * 100;
      if (leg) critters?.followWalker(xPct);
      // 靠近树下暖光区时平滑提亮沙沙。
      const glow = Math.max(0, 1 - Math.hypot((xPct - 49) / 18, (bottomPct - 44) / 16));
      if (Math.abs(glow - lastGlow) >= .04) {
        lastGlow = glow;
        walker.style.setProperty('--tree-glow', glow.toFixed(2));
      }
    }
    if (walker.style.getPropertyValue('--depth-scale') !== scale) walker.style.setProperty('--depth-scale', scale);
  }

  function trackDepth() {
    cancelAnimationFrame(depthFrame);
    let lastCheck = 0;
    const update = now => {
      if (!leg) return;
      if (now - lastCheck >= 80) {
        lastCheck = now;
        // 相遇和遮挡共用同一帧的位置，先读完周围的布局，再改角色样式。
        const rect = walker.getBoundingClientRect();
        const target = supervision ? null : findTouchTarget(rect);
        syncDepth(rect);
        if (!target) {
          touchedKey = null;
        } else if (target.key !== touchedKey && performance.now() >= petCooldownUntil) {
          // 每次新碰到动物或火堆只判定一次，避免走路穿过时每帧重复触发。
          touchedKey = target.key;
          if (Math.random() < .5) {
            stopWalking();
            startActivity(target.kind);
            return;
          }
        }
      }
      depthFrame = requestAnimationFrame(update);
    };
    update(performance.now());
  }

  function place() {
    walker.style.left = `${spot.x}%`;
    walker.style.bottom = `${spot.bottom}%`;
    syncDepth();
  }

  function clearActivity() {
    releasePaw?.();
    releasePaw = null;
    walker.classList.remove('is-petting', 'is-mirroring', 'is-reaching', 'is-snacking');
  }

  // 沿途坐标直接来自当前路段的动画进度，护卫跟随时不用每帧测量沙沙的 DOM。
  function currentSpot() {
    if (!leg) return spot;
    const time = Math.min(1, Math.max(0, (leg.animation.currentTime ?? 0) / leg.duration));
    const segment = leg.stops.findIndex(offset => time <= offset);
    const previous = Math.max(0, segment - 1);
    const start = leg.stops[previous];
    const end = leg.stops[segment];
    const fraction = end > start ? (time - start) / (end - start) : 0;
    const progress = (previous + fraction) / (leg.stops.length - 1);
    return {
      x: spot.x + (leg.destination.x - spot.x) * progress,
      bottom: spot.bottom + (leg.destination.bottom - spot.bottom) * progress,
    };
  }

  function stopWalking() {
    critters?.followWalker(0);
    clearTimeout(timer);
    cancelAnimationFrame(depthFrame);
    activity += 1;
    clearActivity();
    setPose('walk');
    if (!leg) return;
    // 表演或切后台时停在当前脚下，恢复以后继续走完这一段。
    spot = currentSpot();
    const animation = leg.animation;
    leg = null;
    animation.cancel();
    walker.classList.remove('is-strolling');
    place();
  }

  function walk(destination = STROLL_POINTS[next]) {
    // 远处的步幅在屏幕上更短。按各小段的景深分配时间，护卫也读取同样的进度。
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    const dx = (destination.x - spot.x) * width / 100;
    const dy = (spot.bottom - destination.bottom) * height / 100;
    const segments = 6;
    const distance = groundDistance(dx, dy) / segments;
    const speed = Math.max(1, walker.offsetWidth * (supervision ? 1.15 : .43));
    const stops = [0];
    let duration = 0;
    for (let step = 0; step < segments; step += 1) {
      const bottom = spot.bottom + soleInset + (destination.bottom - spot.bottom) * (step + .5) / segments;
      duration += distance / (speed * groundScale(bottom)) * 1000;
      stops.push(duration);
    }
    const offsets = stops.map(elapsed => duration ? elapsed / duration : 0);
    offsets[segments] = 1;
    duration = Math.max(420, duration);
    facing = destination.x < spot.x ? -1 : 1;
    walker.style.setProperty('--shasha-facing', String(facing));
    walker.classList.add('is-strolling');
    const keyframes = offsets.map((offset, step) => ({
      offset,
      transform: `translate3d(${dx * step / segments}px, ${dy * step / segments}px, 0)`,
    }));
    const animation = walker.animate(keyframes, { duration, fill: 'forwards' });
    leg = { animation, destination, duration, stops: offsets, width, height };
    // 只在长路段中途偶尔停下来吃一口，续走同一段时不重复抽中。
    if (!supervision && duration > 3500 && performance.now() >= snackCooldownUntil && Math.random() < .26) {
      timer = setTimeout(() => {
        if (leg?.animation !== animation) return;
        snackCooldownUntil = performance.now() + 45000;
        stopWalking();
        startActivity('snack');
      }, duration * (.35 + Math.random() * .3));
    }
    trackDepth();
    animation.onfinish = () => {
      if (leg?.animation !== animation) return;
      spot = destination;
      leg = null;
      critters?.followWalker(0);
      cancelAnimationFrame(depthFrame);
      animation.cancel();
      walker.classList.remove('is-strolling');
      place();
      if (supervision) {
        facing = supervision.facing;
        walker.style.setProperty('--shasha-facing', String(facing));
        return;
      }
      next = (next + 1) % STROLL_POINTS.length;
      timer = setTimeout(rest, 1100 + next * 210);
    };
  }

  async function startActivity(kind) {
    const current = ++activity;
    const paws = kind === 'reach' ? critters.preparePaws() : true;
    let sheet;
    let pawsReady;
    let outfit;
    do {
      outfit = getOutfit();
      [sheet, pawsReady] = await Promise.all([loadSheet(kind, outfit), paws]);
      if (current !== activity || performing || document.hidden || motion.matches) return;
    } while (outfit !== getOutfit());
    if (!sheet || !pawsReady) { walk(); return; }
    let target;
    if (kind === 'pet' || kind === 'reach') {
      target = findTouchTarget();
      if (target?.kind !== kind) { walk(); return; }
      petCooldownUntil = performance.now() + 9000;
      touchedKey = target.key;
      walker.style.setProperty('--shasha-facing', target.direction);
    }
    setPose(kind);
    walker.classList.add({ pet: 'is-petting', reach: 'is-reaching', mirror: 'is-mirroring', snack: 'is-snacking' }[kind]);
    if (kind === 'reach') releasePaw = target.offerPaw(walker, sprite);
    timer = setTimeout(async () => {
      const current = activity;
      let outfit;
      do {
        outfit = getOutfit();
        await setPose('walk');
        if (current !== activity || performing || document.hidden || motion.matches) return;
      } while (outfit !== getOutfit());
      clearActivity();
      walk();
    }, kind === 'snack' ? 2800 : 3200);
  }

  function rest() {
    if (Math.random() >= .6) { walk(); return; }
    const nearby = performance.now() >= petCooldownUntil ? findTouchTarget() : null;
    startActivity(nearby && Math.random() < .75 ? nearby.kind : 'mirror');
  }

  function update() {
    const shown = ready && !performing && (!sleeping || waiting);
    const paused = document.hidden
      || document.documentElement.dataset.scenePaused === '1'
      || document.documentElement.dataset.sceneOffscreen === '1';
    walker.hidden = !shown;
    if (!shown || waiting) {
      stopWalking();
      return;
    }
    if (motion.matches) {
      stopWalking();
      if (supervision) {
        spot = supervision;
        facing = supervision.facing;
        walker.style.setProperty('--shasha-facing', String(facing));
        place();
      }
      return;
    }
    if (paused) {
      // 弹出菜单/弹窗时保留沙沙定格在当前画面，只暂停动画与定时任务，关闭后无缝续走。
      clearTimeout(timer);
      cancelAnimationFrame(depthFrame);
      leg?.animation.pause();
      return;
    }
    if (leg) {
      leg.animation.play();
      trackDepth();
      return;
    }
    syncDepth();
    if (supervision) {
      if (spot !== supervision) walk(supervision);
      return;
    }
    if (pose === 'walk') {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const target = findTouchTarget();
        if (target?.kind === 'reach' && performance.now() >= petCooldownUntil) startActivity('reach');
        else walk();
      }, 700);
    }
  }

  const resize = new ResizeObserver(() => {
    if (leg && (leg.width !== scene.clientWidth || leg.height !== scene.clientHeight)) {
      stopWalking();
      update();
    } else syncDepth();
  });
  resize.observe(walker.parentElement);
  resize.observe(walker);
  place();
  setPose('walk');
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  document.addEventListener('garden:pause', update);
  return {
    position: () => {
      const { x, bottom } = currentSpot();
      const foot = bottom + soleInset;
      return { x, bottom: foot, scale: groundScale(foot), facing, walking: Boolean(leg), visible: !walker.hidden };
    },
    wait: () => { waiting = true; update(); },
    perform: active => { waiting = false; performing = active; update(); },
    setSleeping(active) {
      if (sleeping === active) return;
      sleeping = active;
      update();
    },
    supervise(destination) {
      if (supervision === destination) return;
      stopWalking();
      supervision = destination;
      walker.classList.toggle('is-supervising', Boolean(destination));
      update();
    },
    dress: () => {
      if (pose !== 'walk') loadSheet('walk', getOutfit());
      setPose(pose);
    },
  };
}

export function createShashaPerformance(scene, { fx, critters, groundDepth }) {
  const stage = scene.querySelector('#shasha-stage');
  const portrait = stage.querySelector('.shasha-portrait');
  const frames = stage.querySelector('.shasha-frames');
  const lyrics = stage.querySelector('.shasha-lyrics');
  const sheets = new Map();
  let outfit = '';
  let portraitExpression = 'idle';
  let sequence = 0;
  let endTimer;
  let leavePartner;

  function loadSheet(id, selected = outfit) {
    const key = `${selected}:${id}`;
    if (sheets.has(key)) return sheets.get(key);
    const sheet = new Image();
    sheet.src = shashaImage(id, selected);
    const loading = sheet.decode().then(() => sheet, () => {
      sheets.delete(key);
      return selected ? loadSheet(id, '') : null;
    });
    sheets.set(key, loading);
    return loading;
  }

  const stroll = createStroll(scene, loadSheet, () => outfit, critters, groundDepth);

  function showPortrait(expression) {
    portraitExpression = expression;
    portrait.onerror = outfit ? () => {
      portrait.onerror = null;
      portrait.src = shashaImage(portraitExpression);
    } : null;
    portrait.src = shashaImage(expression, outfit);
  }

  function showSheet(id, sheet) {
    frames.style.backgroundImage = `url("${sheet.src}")`;
    if (id === 'dance') frames.style.setProperty('--dance-sheet', `url("${sheet.src}")`);
  }

  async function refreshStageArt() {
    const id = stage.dataset.performance;
    if (!id) return;
    const run = sequence;
    const selected = outfit;
    const sheet = await loadSheet(id, selected);
    if (run !== sequence || stage.hidden || stage.dataset.performance !== id || selected !== outfit || !sheet) return;
    showSheet(id, sheet);
  }

  function stop() {
    sequence += 1;
    clearTimeout(endTimer);
    leavePartner?.();
    leavePartner = null;
    stroll.perform(false);
    stage.hidden = true;
    delete stage.dataset.performance;
    lyrics.replaceChildren();
  }

  function showLyrics() {
    const line = PERFORMANCE_COPY.lyrics[Math.floor(Math.random() * PERFORMANCE_COPY.lyrics.length)];
    const characters = Array.from(line);
    const beat = 6500 / characters.length;
    lyrics.replaceChildren(...characters.map((character, index) => {
      const glyph = document.createElement('span');
      glyph.textContent = character;
      glyph.style.animationDelay = `${350 + index * beat}ms`;
      return glyph;
    }));
  }

  async function play(id, caption, danceLines) {
    stop();
    const run = sequence;
    stroll.perform(true);
    showPortrait(danceLines ? 'eating' : 'idle');
    portrait.hidden = false;
    frames.hidden = true;
    stage.hidden = false;
    const bounds = stage.getBoundingClientRect();
    const stageGround = stage.parentElement.getBoundingClientRect();
    const foot = bounds.top + bounds.height * WALK_SOLE;
    const depth = stageGround.height ? (stageGround.bottom - foot) / stageGround.height * 100 : 0;
    stage.style.setProperty('--depth-scale', groundScale(depth).toFixed(3));
    let selected = outfit;
    let ready = loadSheet(id, selected);
    if (danceLines) {
      caption(...danceLines.intro);
      await new Promise(resolve => setTimeout(resolve, 950));
    }
    let sheet = await ready;
    while (run === sequence && selected !== outfit) {
      selected = outfit;
      ready = loadSheet(id, selected);
      sheet = await ready;
    }
    if (run !== sequence) return;
    if (!sheet) {
      stop();
      caption('沙沙的立绘暂时没加载出来', '稍后再来看一场吧');
      return;
    }
    showSheet(id, sheet);
    portrait.hidden = true;
    frames.hidden = false;
    stage.dataset.performance = id;
    const box = stage.getBoundingClientRect();
    const yard = scene.getBoundingClientRect();
    fx.burst(box.left - yard.left + box.width * .5, box.top - yard.top + box.height * .26, danceLines ? 'heart' : 'note', 14);
    if (danceLines) caption(...danceLines.finale);
    else showLyrics();
    endTimer = setTimeout(stop, danceLines ? 7600 : 8200);
  }

  return {
    position: stroll.position,
    waitForGuard(onLeave) {
      stop();
      const run = sequence;
      stroll.wait();
      // 被唱歌、跳舞、秋千或下一次呼唤打断时，旧动作不能再结束新表演。
      leavePartner = onLeave;
      return () => { if (run === sequence) stop(); };
    },
    ride(dismount) {
      stop();
      stroll.perform(true);
      leavePartner = dismount;
      endTimer = setTimeout(stop, 8500);
    },
    setSleeping: active => stroll.setSleeping(active),
    supervise: stroll.supervise,
    dance: (caption, food = 'peach') => play('dance', caption, PERFORMANCE_COPY.dance[food]),
    sing: caption => play('sing', caption),
    outfit: () => outfit,
    dress: id => {
      const next = shashaOutfit(id);
      if (next === outfit) return;
      outfit = next;
      stroll.dress();
      if (!stage.hidden && !portrait.hidden) showPortrait(portraitExpression);
      refreshStageArt();
    },
  };
}
