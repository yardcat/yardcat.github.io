import { PERFORMANCE_COPY } from './garden-copy.mjs?v=1.1.0';
const ASSETS = {
  dance: new URL('./shasha-frames/dance.webp?v=2', import.meta.url).href,
  sing: new URL('./shasha-frames/sing.webp?v=2', import.meta.url).href,
  walk: new URL('./shasha-frames/walk.webp?v=2', import.meta.url).href,
  pet: new URL('./shasha-frames/pet.webp?v=1', import.meta.url).href,
  mirror: new URL('./shasha-frames/mirror.webp?v=1', import.meta.url).href,
};
const IDLE = new URL('../feed/assets/shasha-idle.webp', import.meta.url).href;
const EATING = new URL('../feed/assets/shasha-eating.webp', import.meta.url).href;

const STROLL_POINTS = [
  { x: 29, bottom: 13 },
  { x: 55, bottom: 16 },
  { x: 76, bottom: 16 },
  { x: 43, bottom: 12 },
];

function createStroll(scene, loading, loadSheet, critters) {
  const walker = scene.querySelector('#shasha-walker');
  const sprite = walker.querySelector('.shasha-walk-sprite');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let spot = STROLL_POINTS[0];
  let next = 1;
  let ready = false;
  let performing = false;
  let timer;
  let leg;
  let activity = 0;
  let walkSheet;
  let depthFrame;

  function syncDepth() {
    const rect = walker.getBoundingClientRect();
    if (rect.height) walker.style.zIndex = String((critters?.depthAt(rect.bottom) ?? 0) + 7);
  }

  function trackDepth() {
    cancelAnimationFrame(depthFrame);
    const update = () => {
      if (!leg) return;
      syncDepth();
      depthFrame = requestAnimationFrame(update);
    };
    update();
  }

  function place() {
    walker.style.left = `${spot.x}%`;
    walker.style.bottom = `${spot.bottom}%`;
    syncDepth();
  }

  function stopWalking() {
    clearTimeout(timer);
    cancelAnimationFrame(depthFrame);
    activity += 1;
    walker.classList.remove('is-petting', 'is-mirroring');
    if (walkSheet) sprite.style.backgroundImage = `url("${walkSheet.src}")`;
    if (!leg) return;
    // 表演或切后台时停在当前脚下，恢复以后继续走完这一段。
    const progress = Math.min(1, Math.max(0, (leg.animation.currentTime ?? 0) / leg.duration));
    spot = {
      x: spot.x + (leg.destination.x - spot.x) * progress,
      bottom: spot.bottom + (leg.destination.bottom - spot.bottom) * progress,
    };
    const animation = leg.animation;
    leg = null;
    place();
    animation.cancel();
    syncDepth();
    walker.classList.remove('is-strolling');
  }

  function walk() {
    const destination = STROLL_POINTS[next];
    const distance = Math.abs(destination.x - spot.x) * scene.clientWidth / 100;
    const duration = Math.max(420, distance / (walker.offsetWidth * .43) * 1000);
    walker.style.setProperty('--shasha-facing', destination.x < spot.x ? '-1' : '1');
    walker.classList.add('is-strolling');
    const animation = walker.animate([
      { left: `${spot.x}%`, bottom: `${spot.bottom}%` },
      { left: `${destination.x}%`, bottom: `${destination.bottom}%` },
    ], { duration, fill: 'forwards' });
    leg = { animation, destination, duration };
    trackDepth();
    animation.onfinish = () => {
      if (leg?.animation !== animation) return;
      spot = destination;
      place();
      leg = null;
      cancelAnimationFrame(depthFrame);
      animation.cancel();
      walker.classList.remove('is-strolling');
      next = (next + 1) % STROLL_POINTS.length;
      timer = setTimeout(rest, 1100 + next * 210);
    };
  }

  async function rest() {
    if (Math.random() >= .6) { walk(); return; }
    const nearby = critters?.petNear(spot.x, spot.bottom, walker.offsetWidth * .85);
    const kind = nearby && Math.random() < .75 ? 'pet' : 'mirror';
    const current = ++activity;
    const sheet = await loadSheet(kind);
    if (current !== activity || performing || document.hidden || motion.matches) return;
    if (!sheet) { walk(); return; }
    if (kind === 'pet') {
      const pet = critters.petNear(spot.x, spot.bottom, walker.offsetWidth * .85, true);
      if (!pet) { walk(); return; }
      walker.style.setProperty('--shasha-facing', pet.direction);
    }
    sprite.style.backgroundImage = `url("${sheet.src}")`;
    walker.classList.add(kind === 'pet' ? 'is-petting' : 'is-mirroring');
    timer = setTimeout(() => {
      walker.classList.remove('is-petting', 'is-mirroring');
      sprite.style.backgroundImage = `url("${walkSheet.src}")`;
      walk();
    }, 3200);
  }

  function update() {
    const visible = ready && !performing && !document.hidden;
    if (!visible || motion.matches) stopWalking();
    walker.hidden = !visible;
    if (visible) syncDepth();
    if (visible && !motion.matches && !leg) {
      clearTimeout(timer);
      timer = setTimeout(walk, 700);
    }
  }

  place();
  loading.then(sheet => {
    if (!sheet) return;
    walkSheet = sheet;
    sprite.style.backgroundImage = `url("${sheet.src}")`;
    ready = true;
    update();
  });
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  return active => { performing = active; update(); };
}

export function createShashaPerformance(scene, { fx, critters }) {
  const stage = scene.querySelector('#shasha-stage');
  const portrait = stage.querySelector('.shasha-portrait');
  const frames = stage.querySelector('.shasha-frames');
  const lyrics = stage.querySelector('.shasha-lyrics');
  const sheets = new Map();
  let sequence = 0;
  let endTimer;

  function loadSheet(id) {
    if (sheets.has(id)) return sheets.get(id);
    const sheet = new Image();
    sheet.src = ASSETS[id];
    const loading = sheet.decode().then(() => sheet, () => {
      sheets.delete(id);
      return null;
    });
    sheets.set(id, loading);
    return loading;
  }

  const setPerforming = createStroll(scene, loadSheet('walk'), loadSheet, critters);

  function stop() {
    sequence += 1;
    clearTimeout(endTimer);
    setPerforming(false);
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
    setPerforming(true);
    portrait.src = danceLines ? EATING : IDLE;
    portrait.hidden = false;
    frames.hidden = true;
    stage.hidden = false;
    const ready = loadSheet(id);
    if (danceLines) {
      caption(...danceLines.intro);
      await new Promise(resolve => setTimeout(resolve, 950));
    }
    const sheet = await ready;
    if (run !== sequence) return;
    if (!sheet) {
      stop();
      caption('沙沙的立绘暂时没加载出来', '稍后再来看一场吧');
      return;
    }
    frames.style.backgroundImage = `url("${sheet.src}")`;
    if (id === 'dance') frames.style.setProperty('--dance-sheet', `url("${sheet.src}")`);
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
    dance: (caption, food = 'peach') => play('dance', caption, PERFORMANCE_COPY.dance[food]),
    sing: caption => play('sing', caption),
  };
}
