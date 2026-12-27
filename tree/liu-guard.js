import { groundDistance, groundScale } from './ground-depth.js?v=1.1.0';
import { GUARD_COPY } from './garden-copy.mjs?v=1.10.0';
import { shashaImage } from './shasha-art.js?v=1.1.1';
import { loadGuardPair } from './guard-pair.js?v=1.0.0';
import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

// 坐标是脚底离左边、底边的百分比，沿菜圃、沙沙的小房子门前、银杏树与牧场之间的草坪石径绕一圈。
const ROUTE = [[36, 26], [34, 41], [34, 46], [40, 46], [55, 41], [64, 34], [62, 20], [52, 15], [41, 17]];
const WORK_SITES = {
  logging: { x: 54, bottom: 43, supervisor: { x: 47, bottom: 38, facing: 1 }, tool: '🪓', art: './yard-art/work/liu-woodcutter.webp?v=1' },
  mining: { x: 62, bottom: 19, supervisor: { x: 56, bottom: 24, facing: 1 }, tool: '⛏️', art: './yard-art/mining/liu-miner.webp?v=1' },
};
const SUPERVISOR_ART = './yard-art/work/shasha-whip.webp?v=1';
const CRACK_AT = .34;
const WHIP_POSES = [[.98, '0'], [.56, '3'], [CRACK_AT, '2'], [0, '1']];
const WORK_CUES = {
  crack: './yard-art/work/whip-crack.wav?v=1',
  reply: './yard-art/work/liu-whip-line.wav?v=1',
};
// 单人或原双人动作按图集编号，新动作按双人姿势编号。
const ACTS = {
  hand:  { poses: [[0, 0], [.5, 1], [1.15, 2], [2.8, 1], [3.5, 0]], peak: 2 },
  shoe:  { together: true, poses: [[0, 16], [.5, 17], [1.2, 18], [2.9, 17], [3.5, 16]], peak: 18 },
  carry: { poses: [[0, 0], [.48, 6], [.93, 7], [1.36, 8], [3, 7], [3.45, 6]], peak: 8 },
  oath:  { poses: [[0, 0], [.5, 5], [1.6, 3], [2.65, 5], [3.65, 0]], peak: 5 },
  dance: { together: true, poses: [[0, 0], [.48, 1], [.92, 2], [1.48, 3], [1.98, 1], [2.45, 2], [3, 3], [3.62, 0]], peak: 2 },
  kiss: { together: true, poses: [[0, 4], [.85, 5], [2.5, 6], [3.65, 4]], peak: 5 },
  pat: { together: true, poses: [[0, 6], [.5, 7], [1.08, 8], [1.75, 7], [2.05, 8], [2.85, 7], [3.45, 6]], peak: 8 },
  backHug: { together: true, poses: [[0, 9], [.72, 10], [3.05, 11]], peak: 10 },
  spin: { together: true, poses: [[0, 12], [.6, 13], [1.03, 14], [1.49, 15], [1.97, 12],
    [2.4, 13], [2.8, 14], [3.27, 15], [3.67, 12]], peak: 12 },
  sword: { poses: [[0, 8], [.55, 9], [1, 10], [1.33, 11], [1.82, 9],
    [2.1, 10], [2.36, 11], [2.92, 9], [3.4, 2], [3.7, 3]], peak: 10 },
};

function shuffledPick(values) {
  let bag = [];
  let last;
  return () => {
    if (!bag.length) bag = values.slice();
    let index = Math.floor(Math.random() * bag.length);
    if (bag.length > 1 && bag[index] === last) index = (index + 1) % bag.length;
    [last] = bag.splice(index, 1);
    return last;
  };
}

export function createLiuGuard(scene, { scroller, shasha, sky, groundDepth, fx, reducedMotion, getAudioContext }) {
  const guard = scene.querySelector('#liu-guard');
  const walker = scene.querySelector('#shasha-walker');
  const yard = guard.parentElement;
  const speech = guard.querySelector('.liu-greeting');
  const tool = guard.querySelector('.liu-work-tool');
  const duet = scene.querySelector('#liu-duet');
  const actor = duet.querySelector('.liu-duet-actor');
  const lady = duet.querySelector('.liu-duet-shasha');
  const words = duet.querySelector('.liu-duet-words');
  const pair = document.createElement('canvas');
  pair.className = 'liu-duet-pair';
  pair.width = pair.height = 336;
  pair.hidden = true;
  pair.setAttribute('aria-hidden', 'true');
  words.before(pair);
  const frames = createFrameClock(60);
  const greeting = shuffledPick(GUARD_COPY.lines);
  const pickAct = shuffledPick(Object.keys(ACTS));
  let width = 0;
  let height = 0;
  let gap = 0;
  let x = 0;
  let y = 0;
  let frameId;
  let mode = '';
  let route = [];
  let patrolIn = 24 + Math.random() * 14;
  let greetIn = 2.5;
  let speaking = 0;
  let greetedPeriod = '';
  let action = null;
  let work = null;
  const workArt = new Map();
  const workAudio = new Map();
  let workAudioContext;
  let playingCue;
  let whipIn = 0;
  let whipElapsed = null;

  function pose(next) {
    if (mode === next) return;
    mode = next;
    guard.dataset.pose = next;
  }

  function face(direction) {
    const sign = String(direction);
    if (guard.dataset.facing !== sign) guard.dataset.facing = sign;
  }

  function place() {
    // 单独用 translate 落脚，远近缩放只影响立绘，避免把位移也一起缩小。
    guard.style.translate = `calc(-50% + ${x.toFixed(1)}px) ${(-y).toFixed(1)}px`;
    const scale = groundScale(y * 100 / height).toFixed(3);
    if (guard.style.scale !== scale) guard.style.scale = scale;
    groundDepth.place(guard, height - y, 6);
  }

  function measure() {
    const w = yard.clientWidth;
    const h = yard.clientHeight;
    if (!w || !h) return;
    const pos = shasha.position();
    gap = Math.max(1, guard.offsetWidth);
    x = width ? x * w / width : pos.x * w / 100 - gap;
    y = height ? y * h / height : pos.bottom * h / 100 + gap * .23;
    width = w;
    height = h;
    place();
  }

  function moveTo(tx, ty, speed, dt) {
    const dx = tx - x;
    const dy = ty - y;
    const distance = groundDistance(dx, dy);
    if (distance < 1) return true;
    const fraction = reducedMotion.matches ? 1 : Math.min(1, speed * groundScale(y * 100 / height) * dt / distance);
    x += dx * fraction;
    y += dy * fraction;
    if (Math.abs(dx) > 2) face(Math.sign(dx));
    place();
    return fraction === 1;
  }

  function silence() {
    speaking = 0;
    speech.textContent = '';
  }

  function resetWhip() {
    whipElapsed = null;
    guard.classList.remove('is-work-recoil');
    delete walker.dataset.whipFrame;
    stopWorkCue();
    silence();
  }

  function primeWorkAudio() {
    try {
      workAudioContext ??= getAudioContext();
      if (workAudioContext.state !== 'running') workAudioContext.resume().catch(() => {});
      for (const [key, path] of Object.entries(WORK_CUES)) {
        if (workAudio.has(key)) continue;
        workAudio.set(key, null);
        fetch(new URL(path, import.meta.url)).then(res => {
          if (!res.ok) throw new Error('无法读取采集音频');
          return res.arrayBuffer();
        }).then(bytes => workAudioContext.decodeAudioData(bytes)).then(
          buffer => workAudio.set(key, buffer),
          () => workAudio.delete(key),
        );
      }
    } catch { /* 浏览器未开放音频时，仍保留气泡与动作。 */ }
  }

  function stopWorkCue() {
    if (!playingCue) return;
    playingCue.stop();
    playingCue = null;
  }

  function playWorkCue(key) {
    const buffer = workAudio.get(key);
    if (!buffer || workAudioContext?.state !== 'running' || isPaused()) return;
    stopWorkCue();
    const source = workAudioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(workAudioContext.destination);
    source.onended = () => { if (playingCue === source) playingCue = null; };
    playingCue = source;
    source.start();
  }

  function loadWorkArt(path) {
    if (!workArt.has(path)) {
      const image = new Image();
      image.src = new URL(path, import.meta.url).href;
      workArt.set(path, image.decode().catch(error => {
        workArt.delete(path);
        throw error;
      }));
    }
    return workArt.get(path);
  }

  function stepWhip(dt, supervisor) {
    if (!scene.classList.contains('supervisor-art-ready') || !supervisor.visible || supervisor.walking) {
      if (whipElapsed !== null) resetWhip();
      return;
    }
    if (whipElapsed === null) {
      whipIn -= dt;
      if (whipIn > 0) return;
      whipElapsed = 0;
    }
    const previous = whipElapsed;
    whipElapsed += dt;
    const [, frame] = WHIP_POSES.find(([at]) => at <= whipElapsed);
    if (walker.dataset.whipFrame !== frame) walker.dataset.whipFrame = frame;
    if (previous < CRACK_AT && whipElapsed >= CRACK_AT) playWorkCue('crack');
    // 先等鞭梢甩出去，再给柳随风震动和对白，两个采集场景共用时序。
    if (previous < .64 && whipElapsed >= .64) guard.classList.add('is-work-recoil');
    if (previous < 1.04 && whipElapsed >= 1.04) {
      playWorkCue('reply');
      speech.textContent = '沙沙大小姐别打了！';
      speaking = 3.6;
      fitSpeech();
    }
    if (previous < 1.45 && whipElapsed >= 1.45) guard.classList.remove('is-work-recoil');
    if (whipElapsed >= 4.65) {
      resetWhip();
      whipIn = 8 + Math.random() * 6;
    }
  }

  // 只在开口和视口滑动时量气泡。气泡靠边时往里移，尾尖仍对准护卫。
  function fitSpeech() {
    if (!speaking || !scroller?.clientWidth) return;
    const screenX = x - scroller.scrollLeft;
    const half = speech.offsetWidth / 2;
    const scale = groundScale(y * 100 / height);
    const left = (8 - screenX) / scale + half;
    const right = (scroller.clientWidth - screenX - 8) / scale - half;
    const shift = Math.max(10 - half, Math.min(half - 10, Math.max(left, Math.min(0, right))));
    speech.style.setProperty('--speech-shift', `${shift}px`);
  }

  function salute(period) {
    speech.textContent = period === greetedPeriod ? greeting() : GUARD_COPY[period];
    greetedPeriod = period;
    speaking = 3.6;
    greetIn = 20 + Math.random() * 16;
    pose('salute');
    fitSpeech();
  }

  function patrol() {
    // 从最近的路口出发，不穿过整个院子去找固定起点。
    const path = Math.random() < .5 ? ROUTE.slice() : ROUTE.slice().reverse();
    const distance = ([px, py]) => Math.hypot(px * width / 100 - x, py * height / 100 - y);
    const start = path.reduce((best, point, i) => distance(point) < distance(path[best]) ? i : best, 0);
    route = path.slice(start).concat(path.slice(0, start));
    patrolIn = 42 + Math.random() * 28;
  }

  function finishCall() {
    action = null;
    duet.hidden = true;
    duet.classList.remove('is-cutting');
    words.textContent = '';
    actor.style.backgroundImage = '';
    pair.hidden = true;
    actor.hidden = false;
    lady.style.backgroundImage = '';
    scene.classList.remove('guard-called', 'guard-playing');
    greetIn = 16;
    patrolIn = 24 + Math.random() * 20;
    pose('idle');
    refresh();
  }

  function call(say) {
    if (work) {
      say('柳随风正在忙', '沙沙在一旁监工，等收工了再叫他吧。');
      return;
    }
    action?.release();
    silence();
    route = [];
    const kind = pickAct();
    const request = { kind, say, ready: false, elapsed: 0, index: -1 };
    request.release = shasha.waitForGuard(finishCall);
    action = request;
    scene.classList.add('guard-called');
    const pos = shasha.position();
    const focus = pos.x * width / 100 - gap * pos.scale * .45;
    const visible = scroller?.clientWidth;
    if (visible && (Math.abs(focus - scroller.scrollLeft - visible / 2) + gap * 1.3 > visible / 2)) {
      scroller.scrollTo({ left: focus - visible / 2, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
    dress();
    refresh();
  }

  function dress() {
    const request = action;
    if (!request) return;
    const sword = request.kind === 'sword';
    const outfit = shasha.outfit();
    if (request.outfit === outfit) return;
    request.outfit = outfit;
    request.ready = false;
    request.drawn = -1;
    const load = ACTS[request.kind].together ? loadGuardPair(outfit) : loadDuetImage(sword, outfit);
    request.load = load;
    // 换装或重新呼唤时，只接受仍属于当前动作的结果。
    load.then(draw => {
      if (action?.load !== load) return;
      if (ACTS[request.kind].together) request.drawPair = draw;
      else draw();
      request.ready = true;
    }, () => {
      if (action?.load !== load) return;
      request.release();
      request.say(...GUARD_COPY.unavailable);
    });
  }

  async function loadDuetImage(sword, outfit) {
    const image = new Image();
    image.src = shashaImage(sword ? 'walk' : 'guardCall', outfit);
    await image.decode();
    const target = sword ? lady : actor;
    return () => { target.style.backgroundImage = `url("${image.src}")`; };
  }

  function perform(dt, sx, sy, sceneGap) {
    const { kind } = action;
    const { poses, peak, together } = ACTS[kind];
    const sword = kind === 'sword';
    if (action.index >= 0 && !action.ready) return;
    if (action.index < 0) {
      const behind = Math.max(0, sceneGap - Math.abs(sx - x)) * .45;
      if (!moveTo(sx - sceneGap, sy + behind, Math.max(width * .29, gap * 2.4), dt)) {
        pose('walk');
        return;
      }
      face(1);
      pose('idle');
      if (!action.ready) return;
      const center = sx - sceneGap * .45;
      duet.style.left = `${center / width * 100}%`;
      duet.style.bottom = `${sy / height * 100}%`;
      duet.style.scale = groundScale(sy * 100 / height).toFixed(3);
      groundDepth.place(duet, height - sy, 7);
      duet.dataset.act = kind;
      actor.hidden = together ?? false;
      pair.hidden = !together;
      words.textContent = GUARD_COPY.acts[kind];
      duet.hidden = false;
      scene.classList.add('guard-playing');
    }
    action.elapsed += dt;
    if (action.elapsed >= 4.25) {
      action.release();
      return;
    }
    // 减弱动态时只展示该动作的代表帧，并保留完整对白。
    let index = 0;
    while (index + 1 < poses.length && poses[index + 1][0] <= action.elapsed) index++;
    if (reducedMotion.matches) index = poses.findIndex(([, frame]) => frame === peak);
    if (action.drawn === index) return;
    action.index = index;
    action.drawn = index;
    const frame = poses[index][1];
    if (together) action.drawPair(pair, frame);
    else {
      const cols = sword ? 4 : 3;
      actor.style.backgroundPosition = `${frame % cols * 100 / (cols - 1)}% ${Math.floor(frame / cols) * 50}%`;
    }
    duet.classList.toggle('is-cutting', sword && frame === 11);
    if (reducedMotion.matches) return;
    if (sword && frame === 11) fx.burst(sx - 1.48 * sceneGap, height - sy - .55 * sceneGap, 'star', 9, '#ffe9ad');
    if (!sword && frame === peak) fx.burst(sx - sceneGap * .45, height - sy - sceneGap * 1.18, kind === 'oath' ? 'star' : 'heart', 9);
  }

  function step(now) {
    frameId = requestAnimationFrame(step);
    const elapsed = frames.tick(now, reducedMotion.matches ? 8 : mode === 'walk' || whipElapsed !== null ? 60 : 20);
    if (elapsed === null || !width || !height) return;
    const dt = Math.min(.16, elapsed);
    const pos = shasha.position();
    const sx = pos.x * width / 100;
    // 使用沙沙报告的鞋底坐标，跟随距离和双人动作随景深缩放。
    const sy = pos.bottom * height / 100;
    const sceneGap = gap * pos.scale;
    if (action) {
      perform(dt, sx, sy, sceneGap);
      return;
    }
    if (work) {
      const arrived = moveTo(width * work.x / 100, height * work.bottom / 100, gap * 1.7, dt);
      if (arrived) face(work.x < work.supervisor.x ? -1 : 1);
      pose(arrived ? 'work' : 'walk');
      if (arrived) stepWhip(dt, pos);
      return;
    }
    const alert = guard.classList.contains('is-alert');
    const resting = guard.classList.contains('is-resting');
    const period = sky.state.period;
    if (route.length && (alert || reducedMotion.matches)) route = [];
    if (alert && speaking) silence();
    if (speaking > 0) {
      speaking -= dt;
      if (speaking <= 0) { silence(); pose('idle'); }
      return;
    }
    if (route.length) {
      const [px, py] = route[0];
      pose('walk');
      if (moveTo(px * width / 100, py * height / 100, gap * .97, dt)) route.shift();
      return;
    }

    // 转向时从沙沙身后绕过，缩小两人水平距离时相应抬高护卫的落脚点。
    const waiting = !pos.visible || resting;
    const side = alert ? 1 : -pos.facing;
    const inset = width * .316 + sceneGap * .38;
    const tx = waiting ? width * .57 : Math.max(inset, Math.min(width - inset, sx + side * sceneGap));
    const crossing = Math.max(0, 1 - Math.abs(x - sx) / Math.max(1, sceneGap));
    const ty = waiting ? height * .28 : sy + sceneGap * (.08 + crossing * .42);
    const arrived = moveTo(tx, ty, gap * 1.45, dt);
    const walking = !reducedMotion.matches && (!arrived || (!waiting && pos.walking));
    pose(walking ? 'walk' : 'idle');
    if (arrived) face(alert ? 1 : x > sx ? -1 : 1);
    if (alert || (!pos.visible && !resting)) return;
    greetIn -= dt;
    patrolIn -= dt;
    if (greetedPeriod && period !== greetedPeriod) greetIn = Math.min(greetIn, 1);
    if (greetIn <= 0 && arrived && (!resting || period !== greetedPeriod)) {
      face(x > sx ? -1 : 1);
      salute(period);
    } else if (patrolIn <= 0 && !reducedMotion.matches) patrol();
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frames.reset();
    // 整点来访和手记邀请暂时借用同一角色，只让可见的那一位活动。
    if (!action && !work && scene.querySelector('.visitor[data-guest="liu-suifeng"]')) {
      silence();
      pose('idle');
      return;
    }
    if (isPaused()) stopWorkCue();
    else frameId = requestAnimationFrame(step);
  }
  new MutationObserver(refresh).observe(scene.querySelector('#visitor-layer'), { childList: true });
  const resize = new ResizeObserver(measure);
  resize.observe(yard);
  resize.observe(guard);
  scroller?.addEventListener('scroll', fitSpeech, { passive: true });
  measure();
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  reducedMotion.addEventListener('change', refresh);
  refresh();
  function setWork(skill) {
    const site = WORK_SITES[skill] ?? null;
    if (site === work) return;
    work = site;
    action?.release();
    resetWhip();
    route = [];
    scene.dataset.yardWork = work ? skill : '';
    guard.classList.remove('has-work-art');
    whipIn = 3.5 + Math.random() * 2.5;
    if (site) {
      loadWorkArt(site.art).then(() => {
        if (work !== site) return;
        guard.style.setProperty('--liu-work-art', `url("${new URL(site.art, import.meta.url).href}")`);
        guard.classList.add('has-work-art');
      }, () => {});
      loadWorkArt(SUPERVISOR_ART).then(() => scene.classList.add('supervisor-art-ready'), () => {});
    }
    guard.classList.toggle('is-working', Boolean(work));
    tool.textContent = work?.tool ?? '';
    shasha.supervise(work?.supervisor ?? null);
    pose('idle');
    refresh();
  }

  function focusWork() {
    if (!work || !scroller?.clientWidth || scroller.scrollWidth <= scroller.clientWidth) return;
    const left = width * Math.min(work.x, work.supervisor.x) / 100 - gap;
    const right = width * Math.max(work.x, work.supervisor.x) / 100 + gap;
    if (left < scroller.scrollLeft || right > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollTo({
        left: (left + right - scroller.clientWidth) / 2,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    }
  }
  return { call, dress, setWork, focusWork, primeWorkAudio };
}
