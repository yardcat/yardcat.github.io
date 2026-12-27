// 河边垂钓小游戏、鱼图鉴与实时玻璃鱼缸（按需懒加载，零首屏负担）。
import {
  FISH_BY_ID, FISH_LIST, RARITY_META, TANK_CAPACITY, beijingPeriodAt, fishMatchesCondition, fishPool,
} from './fishing-rules.mjs?v=1.0.0';
import { seasonIndex, weatherIdAt } from './season-schedule.mjs?v=1.2.0';
import { SEASON_COPY, WEATHER_COPY } from './garden-copy.mjs?v=1.10.0';

const SEASON_NAMES = ['冬', '春', '夏', '秋'];
const SEASON_KEYS = ['winter', 'spring', 'summer', 'autumn'];
const PERIOD_NAMES = { morning: '早晨', noon: '白天', dusk: '黄昏', night: '夜晚' };
const RARITY_STARS = { common: '★', fine: '★★', rare: '★★★', legend: '★★★★' };

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function btn(text, onClick, cls = 'growth-action') {
  const node = el('button', cls, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

// 轻量 Web Audio 提示音：无需外部音频文件，失败静默跳过。
let audioCtx;
function playTone(notes) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audioCtx ??= new Audio();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const start = audioCtx.currentTime;
    for (const [freq, delay, dur, gain = 0.06, type = 'sine'] of notes) {
      const osc = audioCtx.createOscillator();
      const vol = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start + delay);
      vol.gain.setValueAtTime(0.0001, start + delay);
      vol.gain.exponentialRampToValueAtTime(gain, start + delay + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.0001, start + delay + dur);
      osc.connect(vol).connect(audioCtx.destination);
      osc.start(start + delay);
      osc.stop(start + delay + dur + 0.02);
    }
  } catch { /* 浏览器静音策略或不支持时跳过。 */ }
}

const sfxCast = () => playTone([[320, 0, 0.14, 0.05], [180, 0.06, 0.18, 0.04]]);
const sfxBite = () => playTone([[660, 0, 0.1, 0.07], [880, 0.08, 0.16, 0.08]]);
const sfxCatch = rare => playTone(rare
  ? [[523, 0, 0.16, 0.07], [659, 0.1, 0.16, 0.07], [784, 0.2, 0.2, 0.08], [1046, 0.3, 0.36, 0.09]]
  : [[523, 0, 0.14, 0.06], [659, 0.09, 0.22, 0.07]]);

// 绘制矢量鱼侧影：既用于图鉴卡片，也兼容未发现剪影态。
function fishSvg(fish, locked = false) {
  const shapes = {
    round: ['M18 28Q38 11 64 26Q40 44 18 28Z', 'M60 26 76 15 72 26 76 38Z', 'M34 19Q43 10 51 19Z'],
    slim: ['M12 27Q36 16 66 26Q38 37 12 27Z', 'M62 26 77 16 73 26 77 36Z', 'M35 20Q44 13 52 21Z'],
    eel: ['M10 27Q28 19 46 26T74 26Q56 34 40 28T10 27Z', 'M68 26 80 20 77 26 80 32Z', 'M24 22Q44 15 64 22Q44 25 24 22Z'],
    bass: ['M15 28Q37 10 64 25Q43 42 15 28Z', 'M61 25 77 14 73 25 77 37Z', 'M30 18Q42 9 54 18Z'],
    carp: ['M15 28Q38 9 65 25Q42 43 15 28Z', 'M60 25Q74 11 78 20Q72 26 78 33Q73 41 60 27Z', 'M31 18Q44 8 56 19Z'],
    fan: ['M18 27Q36 10 58 26Q37 44 18 27Z', 'M54 26Q72 6 80 20Q72 26 80 33Q71 46 54 27Z', 'M33 17Q43 8 50 18Z'],
  };
  const [body, tail, dorsal] = shapes[fish.shape] ?? shapes.round;
  const fill = locked ? '#536572' : fish.color;
  const accent = locked ? '#536572' : fish.accent;
  const fin = locked ? '#42525e' : fish.fin;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 86 52');
  svg.setAttribute('class', locked ? 'fish-art is-locked' : 'fish-art');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<path d="${dorsal}" fill="${fin}" opacity="${locked ? 0.65 : 0.9}"/>`
    + `<path d="${tail}" fill="${fin}" opacity="${locked ? 0.65 : 0.92}"/>`
    + `<path d="${body}" fill="${fill}"/>`
    + (locked ? '' : `<path d="M24 27Q41 20 56 26Q41 33 24 27Z" fill="${accent}" opacity=".55"/>`)
    + (locked ? '' : `<circle cx="24" cy="24.5" r="2.3" fill="#fff"/><circle cx="23.4" cy="24.5" r="1.25" fill="#1d2d35"/>`);
  return svg;
}

// Canvas 绘制实时游动鱼体（用于鱼缸与钓起瞬间）。
function drawFishBody(ctx, fish, x, y, size, dir, tailPhase, time, isLegend) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const w = fish.shape === 'eel' ? size * 1.45 : fish.shape === 'slim' ? size * 1.18 : size;
  const h = fish.shape === 'eel' ? size * 0.24 : fish.shape === 'slim' ? size * 0.34 : fish.shape === 'fan' ? size * 0.48 : size * 0.42;
  const wag = Math.sin(tailPhase) * h * 0.45;

  if (isLegend) {
    const glow = ctx.createRadialGradient(0, 0, h * 0.3, 0, 0, w * 0.9);
    glow.addColorStop(0, 'rgba(255, 240, 178, 0.34)');
    glow.addColorStop(1, 'rgba(255, 240, 178, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // 尾鳍
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, 0);
  const tailSpan = fish.shape === 'fan' ? w * 0.46 : w * 0.32;
  ctx.quadraticCurveTo(-w * 0.56, -h * 0.72 + wag * 0.6, -w * 0.45 - tailSpan, -h * 0.85 + wag);
  ctx.quadraticCurveTo(-w * 0.54, wag * 0.8, -w * 0.45 - tailSpan, h * 0.85 + wag);
  ctx.quadraticCurveTo(-w * 0.56, h * 0.72 + wag * 0.6, -w * 0.42, 0);
  ctx.fill();

  // 背鳍
  ctx.beginPath();
  ctx.moveTo(-w * 0.18, -h * 0.72);
  ctx.quadraticCurveTo(w * 0.04, -h * 1.48, w * 0.22, -h * 0.76);
  ctx.closePath();
  ctx.fill();

  // 身体
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, h);
  bodyGrad.addColorStop(0, fish.color);
  bodyGrad.addColorStop(0.6, fish.id === 'rainbowKoi' ? `hsl(${(time * 50) % 360}, 78%, 72%)` : fish.accent);
  bodyGrad.addColorStop(1, fish.color);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.quadraticCurveTo(w * 0.18, -h * 1.05, -w * 0.46, 0);
  ctx.quadraticCurveTo(w * 0.18, h * 1.05, w * 0.5, 0);
  ctx.fill();

  // 鱼眼与小高光
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(w * 0.28, -h * 0.16, Math.max(1.8, h * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2d35';
  ctx.beginPath();
  ctx.arc(w * 0.31, -h * 0.16, Math.max(1, h * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function conditionText(fish) {
  const seasons = fish.seasons.length === 4 ? '四季' : fish.seasons.map(i => SEASON_NAMES[i]).join('');
  const periods = fish.periods.length === 4 ? '全天' : fish.periods.map(p => PERIOD_NAMES[p]).join('/');
  const weathers = !fish.weathers ? '任意天气' : fish.weathers.map(w => WEATHER_COPY[w]?.name ?? w).join('/');
  return `${seasons} · ${periods} · ${weathers}`;
}

export function createFishingView(dialog, hooks) {
  const { treasure, getSnapshot, now, seasons, sky, announce } = hooks;
  const body = document.getElementById('fishing-body');
  const status = document.getElementById('fishing-status');
  const tabs = [...dialog.querySelectorAll('[data-fish-pane]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  let pane = 'cast';
  let dexFilter = 'all';
  let busy = false;
  let lastCatch = null;

  // 垂钓小游戏状态机
  let gameState = 'idle'; // idle | waiting | bite | reel | settling
  let waitTimer = 0;
  let biteTimer = 0;
  let fishX = 0.5;
  let fishTarget = 0.7;
  let fishSpeed = 0.32;
  let barX = 0.5;
  let holding = false;
  let progress = 0.28;
  let castRaf = 0;
  let castLastTime = 0;
  let bobberPhase = 0;
  let castCanvas;
  let castActionBtn;
  let catchCardBox;

  // 鱼缸动画状态
  let tankCanvas;
  let tankActors = [];
  let tankFoods = [];
  let tankBubbles = [];
  let tankRaf = 0;
  let tankLastTime = 0;
  let tankKey = '';

  const fishingData = () => getSnapshot()?.growth?.fishing ?? { total: 0, caught: {}, bestLen: {}, bag: {}, tank: [] };

  function stopLoops() {
    clearTimeout(waitTimer);
    clearTimeout(biteTimer);
    cancelAnimationFrame(castRaf);
    cancelAnimationFrame(tankRaf);
    castRaf = 0;
    tankRaf = 0;
    holding = false;
  }

  function showMsg(text) {
    if (status) status.textContent = text ?? '';
    announce?.(text);
  }

  async function run(payload) {
    if (busy || !getSnapshot()) return null;
    busy = true;
    try {
      const res = await treasure().fishing(payload, status);
      if (res?.growthEvent?.message) showMsg(res.growthEvent.message);
      return res;
    } finally {
      busy = false;
    }
  }

  function envInfo() {
    const t = now();
    const sIdx = seasonIndex(t);
    const period = beijingPeriodAt(t);
    const weather = weatherIdAt(t);
    const pool = fishPool(sIdx, period, weather);
    return {
      sIdx,
      seasonKey: SEASON_KEYS[sIdx],
      seasonName: SEASON_COPY[SEASON_KEYS[sIdx]].name,
      period,
      periodName: PERIOD_NAMES[period],
      weather,
      weatherName: WEATHER_COPY[weather]?.name ?? '晴朗',
      pool,
    };
  }

  function updateCastButton() {
    if (!castActionBtn) return;
    castActionBtn.classList.remove('is-bite', 'is-reel', 'is-waiting');
    castActionBtn.disabled = gameState === 'settling';
    if (gameState === 'idle') castActionBtn.textContent = '抛竿垂钓';
    else if (gameState === 'waiting') {
      castActionBtn.classList.add('is-waiting');
      castActionBtn.textContent = '静候咬钩…（点此收竿）';
    } else if (gameState === 'bite') {
      castActionBtn.classList.add('is-bite');
      castActionBtn.textContent = '！咬钩啦，快扬竿';
    } else if (gameState === 'reel') {
      castActionBtn.classList.add('is-reel');
      castActionBtn.textContent = holding ? '收线中… 松开向左回落' : '按住向右收线（套住小鱼）';
    } else {
      castActionBtn.textContent = '正在收起渔获…';
    }
  }

  function resetCast() {
    clearTimeout(waitTimer);
    clearTimeout(biteTimer);
    gameState = 'idle';
    holding = false;
    progress = 0.28;
    updateCastButton();
  }

  function startWait() {
    if (gameState !== 'idle') return;
    lastCatch = null;
    if (catchCardBox) catchCardBox.replaceChildren();
    if (status) status.textContent = '浮标落水啦，留意水波晃动…';
    sfxCast();
    gameState = 'waiting';
    updateCastButton();
    const delay = 1400 + Math.random() * 1700;
    waitTimer = setTimeout(() => {
      if (gameState !== 'waiting' || !dialog.open || pane !== 'cast') return;
      gameState = 'bite';
      sfxBite();
      if (status) status.textContent = '！有鱼咬钩了，快点扬竿！';
      updateCastButton();
      if (!castRaf) startCastLoop();
      biteTimer = setTimeout(() => {
        if (gameState !== 'bite') return;
        resetCast();
        if (status) status.textContent = '小鱼松口跑掉啦，再甩一竿试试。';
      }, 1750);
    }, delay);
  }

  function startReel() {
    clearTimeout(biteTimer);
    gameState = 'reel';
    fishX = 0.45 + Math.random() * 0.25;
    fishTarget = Math.random() > 0.5 ? 0.78 : 0.22;
    fishSpeed = 0.24 + Math.random() * 0.14;
    barX = 0.42;
    progress = 0.3;
    holding = false;
    if (status) status.textContent = '按住画面或按钮向右追住小鱼，进度满就上钩啦！';
    updateCastButton();
    if (!castRaf) startCastLoop();
  }

  async function finishCatch() {
    if (gameState !== 'reel') return;
    gameState = 'settling';
    holding = false;
    updateCastButton();
    const res = await run({ op: 'catch' });
    const info = res?.growthEvent?.fishing;
    if (info?.kind === 'catch') {
      lastCatch = info;
      const spec = FISH_BY_ID.get(info.species);
      sfxCatch(spec?.rarity === 'rare' || spec?.rarity === 'legend');
      renderCatchCard(info);
    }
    gameState = 'idle';
    updateCastButton();
  }

  function onCastPress(event) {
    if (event?.cancelable && event.pointerType === 'touch') event.preventDefault();
    if (pane !== 'cast' || !dialog.open) return;
    if (gameState === 'idle') startWait();
    else if (gameState === 'waiting') {
      resetCast();
      if (status) status.textContent = '提前收回了鱼线，随时再抛竿。';
    } else if (gameState === 'bite') startReel();
    else if (gameState === 'reel') {
      holding = true;
      updateCastButton();
    }
  }

  function onCastRelease() {
    if (holding) {
      holding = false;
      updateCastButton();
    }
  }

  function renderCatchCard(info) {
    if (!catchCardBox) return;
    const spec = FISH_BY_ID.get(info.species);
    if (!spec) return;
    const data = fishingData();
    const card = el('div', `fish-catch-card is-${spec.rarity}`);
    const head = el('div', 'fish-catch-head');
    head.append(fishSvg(spec, false));
    const meta = el('div', 'fish-catch-meta');
    const title = el('strong', '', `${spec.name} `);
    title.append(el('span', `fish-rarity is-${spec.rarity}`, RARITY_STARS[spec.rarity]));
    meta.append(title, el('small', '', `${info.len} cm · 售价 ${spec.price} 沙币`));
    if (info.first) meta.append(el('span', 'fish-tag is-new', `首次发现 +${info.firstBonus} 币`));
    else if (info.record) meta.append(el('span', 'fish-tag is-rec', '新纪录！'));
    meta.append(el('p', 'fish-desc', spec.desc));
    head.append(meta);

    const actions = el('div', 'yard-actions fish-catch-actions');
    const tankBtn = btn(data.tank.length >= TANK_CAPACITY ? '鱼缸已满' : '放进鱼缸', async () => {
      const res = await run({ op: 'tank-in', id: spec.id, len: info.len });
      if (res?.growthEvent?.fishing?.kind === 'tank-in') {
        lastCatch = null;
        catchCardBox.replaceChildren();
        tankBtn.disabled = true;
      }
    }, 'growth-action');
    tankBtn.disabled = data.tank.length >= TANK_CAPACITY || !(data.bag[spec.id] > 0);
    const sellBtn = btn(`卖掉 +${spec.price} 币`, async () => {
      const res = await run({ op: 'sell', id: spec.id });
      if (res?.growthEvent?.fishing?.kind === 'sell') {
        lastCatch = null;
        catchCardBox.replaceChildren();
      }
    }, 'growth-pick');
    sellBtn.disabled = !(data.bag[spec.id] > 0);
    const againBtn = btn('继续抛竿', () => startWait(), 'growth-pick');
    actions.append(tankBtn, sellBtn, againBtn);
    card.append(head, actions);
    catchCardBox.replaceChildren(card);
  }

  function drawCastFrame(ts) {
    if (!castCanvas || !dialog.open || pane !== 'cast') {
      castRaf = 0;
      return;
    }
    const dt = castLastTime ? Math.min(0.05, (ts - castLastTime) / 1000) : 0.016;
    castLastTime = ts;
    bobberPhase += dt * (gameState === 'bite' ? 14 : 2.6);

    if (gameState === 'reel') {
      // 小鱼平滑游动并偶发变向，手感轻柔不抽搐。
      if (Math.abs(fishTarget - fishX) < 0.04 || Math.random() < dt * 0.9) {
        fishTarget = 0.09 + Math.random() * 0.82;
      }
      fishX += Math.sign(fishTarget - fishX) * Math.min(Math.abs(fishTarget - fishX), fishSpeed * dt);
      barX = Math.max(0.11, Math.min(0.89, barX + (holding ? 0.58 : -0.44) * dt));
      const hit = Math.abs(fishX - barX) <= 0.135;
      progress = Math.max(0, Math.min(1, progress + (hit ? 0.38 : -0.14) * dt));
      if (progress >= 1) {
        finishCatch();
      } else if (progress <= 0) {
        resetCast();
        if (status) status.textContent = '小鱼挣脱游走啦，再来一竿吧。';
      }
    }

    const ctx = castCanvas.getContext('2d');
    const w = castCanvas.width;
    const h = castCanvas.height;
    const env = envInfo();
    const isNight = env.period === 'night';
    const isDusk = env.period === 'dusk';
    const isWinter = env.sIdx === 0;

    // 背景天空与河面色调跟随季节和昼夜。
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.42);
    if (isNight) { skyGrad.addColorStop(0, '#132142'); skyGrad.addColorStop(1, '#31446b'); }
    else if (isDusk) { skyGrad.addColorStop(0, '#6a5b88'); skyGrad.addColorStop(1, '#f4a87e'); }
    else if (isWinter) { skyGrad.addColorStop(0, '#b5d4e8'); skyGrad.addColorStop(1, '#e8f4fa'); }
    else { skyGrad.addColorStop(0, '#8cc8eb'); skyGrad.addColorStop(1, '#e4f2f7'); }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.42);

    const waterGrad = ctx.createLinearGradient(0, h * 0.42, 0, h);
    if (isWinter) { waterGrad.addColorStop(0, '#8db9d4'); waterGrad.addColorStop(1, '#355f80'); }
    else if (isNight) { waterGrad.addColorStop(0, '#2a4d70'); waterGrad.addColorStop(1, '#12263f'); }
    else if (isDusk) { waterGrad.addColorStop(0, '#b8857d'); waterGrad.addColorStop(1, '#36586e'); }
    else { waterGrad.addColorStop(0, '#72b8bd'); waterGrad.addColorStop(1, '#2d6c7a'); }
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, h * 0.42, w, h * 0.58);

    // 柔和岸边线条与冬季冰洞。
    ctx.fillStyle = isWinter ? '#e9f4fa' : '#7ba06c';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.36);
    ctx.quadraticCurveTo(w * 0.28, h * 0.45, w * 0.52, h * 0.42);
    ctx.lineTo(0, h * 0.42);
    ctx.closePath();
    ctx.fill();

    // 远方微光波纹或雨天涟漪
    const raining = env.weather === 'rain' || env.weather === 'storm';
    ctx.strokeStyle = isNight ? 'rgba(190,220,255,0.22)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i += 1) {
      const rx = ((i * 93 + bobberPhase * 6) % (w + 60)) - 30;
      const ry = h * (0.48 + (i % 3) * 0.14);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 28, ry);
      ctx.stroke();
    }
    if (raining) {
      ctx.strokeStyle = 'rgba(232,246,255,0.45)';
      for (let i = 0; i < 16; i += 1) {
        const rx = (i * 47 + Math.floor(ts / 80) * 19) % w;
        const ry = (i * 31 + Math.floor(ts / 55) * 17) % h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 14);
        ctx.stroke();
      }
    }

    // 冰钓洞
    const bx = w * 0.58;
    const by = h * 0.62 + (gameState === 'bite' ? 6 + Math.sin(bobberPhase) * 3 : Math.sin(bobberPhase) * 2.2);
    if (isWinter) {
      ctx.fillStyle = '#d7eef9';
      ctx.beginPath();
      ctx.ellipse(bx, h * 0.64, 52, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#264d6d';
      ctx.beginPath();
      ctx.ellipse(bx, h * 0.64, 42, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 游近浮标的模糊鱼影
    if (gameState === 'waiting' || gameState === 'bite') {
      const shadowX = gameState === 'bite' ? bx - 10 : w * 0.25 + Math.sin(bobberPhase * 0.5) * 58;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 42, 56, 0.34)';
      ctx.beginPath();
      ctx.ellipse(shadowX, h * 0.67, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 钓竿与鱼线
    ctx.strokeStyle = '#6c492e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.56);
    ctx.quadraticCurveTo(w * 0.24, h * 0.24, w * 0.43, gameState === 'bite' || gameState === 'reel' ? h * 0.22 : h * 0.16);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, gameState === 'bite' || gameState === 'reel' ? h * 0.22 : h * 0.16);
    ctx.lineTo(bx, by - 4);
    ctx.stroke();

    // 浮标涟漪
    const ring = (bobberPhase * 0.35) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - ring) * (gameState === 'bite' ? 0.85 : 0.42)})`;
    ctx.lineWidth = gameState === 'bite' ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.ellipse(bx, by + 2, 8 + ring * (gameState === 'bite' ? 36 : 22), 3 + ring * 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 红白浮标
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e85b50';
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, Math.PI, 0);
    ctx.fill();

    if (gameState === 'bite') {
      ctx.fillStyle = '#ffe56e';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('！', bx, by - 22);
    }

    // 横向控鱼拉条（单手拇指友好）
    if (gameState === 'reel') {
      const rx = 28;
      const rw = w - 56;
      const ry = h - 54;
      const rh = 24;
      const hit = Math.abs(fishX - barX) <= 0.135;

      ctx.fillStyle = 'rgba(12, 32, 46, 0.72)';
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 12);
      ctx.fill();

      // 捕获区滑块
      const bw = rw * 0.24;
      const bx0 = Math.max(rx, Math.min(rx + rw - bw, rx + barX * rw - bw / 2));
      ctx.fillStyle = hit ? 'rgba(98, 224, 152, 0.82)' : 'rgba(148, 206, 228, 0.56)';
      ctx.beginPath();
      ctx.roundRect(bx0, ry + 2, bw, rh - 4, 10);
      ctx.fill();

      // 小鱼标记
      const fx = rx + fishX * rw;
      ctx.fillStyle = hit ? '#fff7c2' : '#ffcf7a';
      ctx.beginPath();
      ctx.ellipse(fx, ry + rh / 2, 9, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 8, ry + rh / 2);
      ctx.lineTo(fx - 14, ry + rh / 2 - 4);
      ctx.lineTo(fx - 14, ry + rh / 2 + 4);
      ctx.closePath();
      ctx.fill();

      // 进度条
      const py = ry - 12;
      ctx.fillStyle = 'rgba(12, 32, 46, 0.65)';
      ctx.beginPath();
      ctx.roundRect(rx, py, rw, 7, 4);
      ctx.fill();
      ctx.fillStyle = hit ? '#ffd666' : '#58c996';
      ctx.beginPath();
      ctx.roundRect(rx, py, rw * progress, 7, 4);
      ctx.fill();
    }

    if (!motion.matches || gameState === 'reel' || gameState === 'bite') {
      castRaf = requestAnimationFrame(drawCastFrame);
    } else {
      castRaf = 0;
    }
  }

  function startCastLoop() {
    cancelAnimationFrame(castRaf);
    castLastTime = 0;
    castRaf = requestAnimationFrame(drawCastFrame);
  }

  function renderCastPane() {
    const env = envInfo();
    const banner = el('div', 'fish-env-bar');
    banner.append(
      el('strong', '', `${env.seasonName} · ${env.periodName} · ${env.weatherName}`),
      el('small', '', `当前水域可遇 ${env.pool.length} 种鱼`),
    );
    if (seasons.isWeatherOverridden()) {
      banner.append(el('span', 'fish-env-tip', '提示：渔获按今日真实天气结算'));
    } else if (['rain', 'storm', 'fog', 'rainbow', 'meteor', 'snow'].includes(env.weather)) {
      banner.append(el('span', 'fish-env-tip is-bonus', `✨ ${env.weatherName}天气限定鱼儿正活跃！`));
    }

    castCanvas = el('canvas', 'fish-cast-canvas');
    castCanvas.width = 460;
    castCanvas.height = 240;
    castCanvas.setAttribute('aria-label', '河边垂钓画面，点击抛竿或按住收线');
    castCanvas.addEventListener('pointerdown', onCastPress);
    castCanvas.addEventListener('pointerup', onCastRelease);
    castCanvas.addEventListener('pointercancel', onCastRelease);
    castCanvas.addEventListener('pointerleave', onCastRelease);

    castActionBtn = el('button', 'growth-action fish-cast-btn', '抛竿垂钓');
    castActionBtn.type = 'button';
    castActionBtn.addEventListener('pointerdown', onCastPress);
    castActionBtn.addEventListener('pointerup', onCastRelease);
    castActionBtn.addEventListener('pointercancel', onCastRelease);
    castActionBtn.addEventListener('pointerleave', onCastRelease);
    castActionBtn.addEventListener('keydown', e => {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        onCastPress();
      }
    });
    castActionBtn.addEventListener('keyup', e => {
      if (e.code === 'Space' || e.code === 'Enter') onCastRelease();
    });

    catchCardBox = el('div', 'fish-catch-slot');
    if (lastCatch) renderCatchCard(lastCatch);

    const data = fishingData();
    const discovered = Object.keys(data.caught).length;
    const summary = el('p', 'growth-hint', `图鉴 ${discovered}/${FISH_LIST.length} · 累计钓获 ${data.total} 条 · 鱼缸 ${data.tank.length}/${TANK_CAPACITY}`);
    body.append(banner, castCanvas, castActionBtn, catchCardBox, summary);
    updateCastButton();
    startCastLoop();
  }

  function renderDexPane() {
    const data = fishingData();
    const env = envInfo();
    const discovered = Object.keys(data.caught).length;

    const head = el('div', 'fish-dex-head');
    head.append(el('strong', '', `鱼图鉴 · ${discovered} / ${FISH_LIST.length}`), el('small', '', `累计钓获 ${data.total} 条`));
    const meter = el('progress', 'fish-dex-progress');
    meter.max = FISH_LIST.length;
    meter.value = discovered;
    meter.setAttribute('aria-label', '鱼图鉴收集进度');

    const filters = el('div', 'yard-chips fish-filters');
    for (const [id, label] of [['all', '全部'], ['now', '此刻可得'], ['missing', '未发现']]) {
      const chip = btn(label, () => { dexFilter = id; render(); }, 'growth-pick');
      chip.setAttribute('aria-pressed', String(dexFilter === id));
      filters.append(chip);
    }

    const grid = el('div', 'fish-dex-grid');
    for (const fish of FISH_LIST) {
      const count = data.caught[fish.id] ?? 0;
      const inNow = fishMatchesCondition(fish, env.sIdx, env.period, env.weather);
      if (dexFilter === 'now' && !inNow) continue;
      if (dexFilter === 'missing' && count > 0) continue;
      const card = el('div', `fish-dex-card is-${fish.rarity}${count ? '' : ' is-locked'}`);
      card.append(fishSvg(fish, !count));
      const title = el('strong', '', count ? fish.name : '？？？');
      title.append(el('span', `fish-rarity is-${fish.rarity}`, ` ${RARITY_STARS[fish.rarity]}`));
      card.append(title);
      if (count) {
        card.append(
          el('small', '', `最大 ${data.bestLen[fish.id] ?? fish.lengthMin} cm · 共 ${count} 条 · ${fish.price}币`),
          el('small', 'fish-cond', conditionText(fish)),
        );
      } else {
        card.append(
          el('small', 'fish-cond', `线索：${conditionText(fish)}`),
          el('small', '', inNow ? '此刻河里就有！' : '换个时节再来'),
        );
      }
      grid.append(card);
    }
    if (!grid.childElementCount) grid.append(el('p', 'growth-hint', '这一筛选下暂时没有鱼儿哦。'));

    // 鱼桶库存区
    const bagEntries = Object.entries(data.bag).filter(([, qty]) => qty > 0);
    const bagSection = el('section', 'fish-bag-section');
    const bagTitle = el('h3', '', `鱼桶库存 · ${bagEntries.reduce((s, [, n]) => s + n, 0)} 条`);
    bagSection.append(bagTitle);
    if (!bagEntries.length) {
      bagSection.append(el('p', 'growth-hint', '鱼桶还是空的，鱼缸里的观赏鱼不会在这里被卖掉。'));
    } else {
      const totalValue = bagEntries.reduce((s, [id, n]) => s + (FISH_BY_ID.get(id)?.price ?? 0) * n, 0);
      const sellAll = btn(`全部卖出 +${totalValue} 沙币`, () => run({ op: 'sell-all' }), 'growth-action');
      bagSection.append(el('div', 'yard-actions', ''), el('p', 'growth-hint', '鱼缸里的鱼单独保护，不会被一键卖出。'));
      bagSection.querySelector('.yard-actions').append(sellAll);
      for (const [id, qty] of bagEntries) {
        const fish = FISH_BY_ID.get(id);
        if (!fish) continue;
        const row = el('div', 'growth-row fish-bag-row');
        row.append(fishSvg(fish, false));
        const info = el('div');
        info.append(el('strong', '', `${fish.name} ×${qty}`), el('small', '', `单价 ${fish.price} 沙币 · ${RARITY_META[fish.rarity].name}`));
        const acts = el('div', 'fm-row-btns');
        const toTank = btn('入缸', () => run({ op: 'tank-in', id }), 'growth-pick');
        toTank.disabled = data.tank.length >= TANK_CAPACITY;
        acts.append(toTank, btn(`卖 +${fish.price}`, () => run({ op: 'sell', id }), 'growth-action yard-recipe-btn'));
        row.append(info, acts);
        bagSection.append(row);
      }
    }
    body.append(head, meter, filters, grid, bagSection);
  }

  function syncTankActors(tank) {
    const nextKey = tank.map(entry => `${entry.id}:${entry.species}:${entry.len}`).join('|');
    if (nextKey === tankKey) return;
    tankKey = nextKey;
    const prevById = new Map(tankActors.map(actor => [actor.id, actor]));
    tankActors = tank.map((entry, idx) => {
      const existing = prevById.get(entry.id);
      if (existing) return existing;
      return {
        ...entry,
        spec: FISH_BY_ID.get(entry.species),
        x: 0.16 + ((idx * 0.23) % 0.68),
        y: 0.26 + ((idx * 0.19) % 0.52),
        dir: idx % 2 ? 1 : -1,
        speed: 0.055 + (idx % 3) * 0.02,
        bobPhase: idx * 1.3,
        tailPhase: idx * 2.1,
        targetX: 0.2 + Math.random() * 0.6,
        targetY: 0.22 + Math.random() * 0.56,
      };
    }).filter(a => a.spec);
    if (!tankBubbles.length) {
      tankBubbles = Array.from({ length: 14 }, (_, i) => ({
        x: 0.08 + ((i * 19) % 86) / 100,
        y: Math.random(),
        r: 1.8 + (i % 3) * 1.2,
        v: 0.08 + (i % 4) * 0.025,
      }));
    }
  }

  function drawTankFrame(ts) {
    if (!tankCanvas || !dialog.open || pane !== 'tank') {
      tankRaf = 0;
      return;
    }
    const dt = tankLastTime ? Math.min(0.05, (ts - tankLastTime) / 1000) : 0.016;
    tankLastTime = ts;
    const t = ts / 1000;
    const ctx = tankCanvas.getContext('2d');
    const w = tankCanvas.width;
    const h = tankCanvas.height;
    const period = sky?.state?.period ?? beijingPeriodAt(now());
    const night = period === 'night';
    const dusk = period === 'dusk';

    // 水体背景渐变
    const water = ctx.createLinearGradient(0, 0, 0, h);
    if (night) {
      water.addColorStop(0, '#1e4268');
      water.addColorStop(0.55, '#122c4a');
      water.addColorStop(1, '#0d1f36');
    } else if (dusk) {
      water.addColorStop(0, '#6c9ca8');
      water.addColorStop(0.55, '#2b5f70');
      water.addColorStop(1, '#1d3e4d');
    } else {
      water.addColorStop(0, '#8ad5de');
      water.addColorStop(0.52, '#3a90a6');
      water.addColorStop(1, '#205b6d');
    }
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, w, h);

    // 柔和顶部光束
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const gx = w * (0.22 + i * 0.28) + Math.sin(t * 0.6 + i) * 14;
      const beam = ctx.createLinearGradient(gx, 0, gx + 42, h * 0.78);
      beam.addColorStop(0, night ? 'rgba(170,218,255,0.14)' : 'rgba(255,252,226,0.22)');
      beam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(gx - 22, 0);
      ctx.lineTo(gx + 22, 0);
      ctx.lineTo(gx + 68, h * 0.85);
      ctx.lineTo(gx - 6, h * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 底部细沙与鹅卵石
    const sand = ctx.createLinearGradient(0, h * 0.84, 0, h);
    sand.addColorStop(0, night ? '#3c4a52' : '#c6b48e');
    sand.addColorStop(1, night ? '#273238' : '#9c8a66');
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.88);
    ctx.quadraticCurveTo(w * 0.28, h * 0.83, w * 0.56, h * 0.89);
    ctx.quadraticCurveTo(w * 0.82, h * 0.93, w, h * 0.86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 摇曳水草
    ctx.strokeStyle = night ? '#2a6b62' : '#3d9970';
    ctx.lineCap = 'round';
    for (const [bx, heightRatio, width] of [[0.09, 0.34, 5], [0.13, 0.24, 4], [0.83, 0.38, 5.5], [0.88, 0.26, 4.2], [0.54, 0.2, 3.8]]) {
      const sway = Math.sin(t * 1.4 + bx * 10) * 10;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(w * bx, h * 0.9);
      ctx.quadraticCurveTo(w * bx + sway, h * (0.9 - heightRatio * 0.5), w * bx + sway * 1.5, h * (0.9 - heightRatio));
      ctx.stroke();
    }

    // 鱼食颗粒
    for (let i = tankFoods.length - 1; i >= 0; i -= 1) {
      const f = tankFoods[i];
      f.y += dt * 0.08;
      f.life -= dt;
      ctx.fillStyle = '#ffe091';
      ctx.beginPath();
      ctx.arc(f.x * w, f.y * h, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (f.y > 0.88 || f.life <= 0) tankFoods.splice(i, 1);
    }

    // 鱼缸里的鱼儿
    for (const actor of tankActors) {
      const food = tankFoods[0];
      if (food) {
        actor.targetX = food.x;
        actor.targetY = Math.max(0.16, Math.min(0.8, food.y));
      } else if (Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y) < 0.04 || Math.random() < dt * 0.3) {
        actor.targetX = 0.1 + Math.random() * 0.8;
        actor.targetY = 0.18 + Math.random() * 0.6;
      }
      const dx = actor.targetX - actor.x;
      const dy = actor.targetY - actor.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, actor.speed * (food ? 1.7 : 1) * dt);
      actor.x += dx / dist * step;
      actor.y += dy / dist * step;
      if (Math.abs(dx) > 0.015) actor.dir = dx >= 0 ? 1 : -1;
      actor.tailPhase += dt * (food ? 11 : 6.5);
      actor.bobPhase += dt * 2;
      const size = Math.max(24, Math.min(46, 20 + actor.len * 0.32));
      drawFishBody(
        ctx,
        actor.spec,
        actor.x * w,
        actor.y * h + Math.sin(actor.bobPhase) * 3,
        size,
        actor.dir,
        actor.tailPhase,
        t,
        actor.spec.rarity === 'legend',
      );
    }

    // 气泡
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.48)';
    ctx.lineWidth = 1.2;
    for (const b of tankBubbles) {
      b.y -= b.v * dt;
      if (b.y < 0.03) b.y = 0.9;
      ctx.beginPath();
      ctx.arc(b.x * w + Math.sin(t * 2 + b.r) * 4, b.y * h, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 玻璃水波顶面反光
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, w, 6);

    if (!motion.matches) tankRaf = requestAnimationFrame(drawTankFrame);
    else tankRaf = 0;
  }

  function renderTankPane() {
    const data = fishingData();
    syncTankActors(data.tank);

    const wrap = el('div', 'fish-tank-wrap');
    tankCanvas = el('canvas', 'fish-tank-canvas');
    tankCanvas.width = 480;
    tankCanvas.height = 270;
    tankCanvas.setAttribute('aria-label', '玻璃鱼缸，轻点水面撒鱼食逗鱼儿游过来');
    tankCanvas.addEventListener('pointerdown', e => {
      const rect = tankCanvas.getBoundingClientRect();
      const x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0.1, Math.min(0.7, (e.clientY - rect.top) / rect.height));
      tankFoods.push({ x, y, life: 7 });
      if (tankFoods.length > 6) tankFoods.shift();
      playTone([[580, 0, 0.08, 0.03]]);
    });
    wrap.append(tankCanvas);
    if (!data.tank.length) {
      const empty = el('div', 'fish-tank-empty');
      empty.append(el('p', '', '鱼缸还空着呢，去河边钓几条放进来吧～'), btn('去河边垂钓', () => switchPane('cast'), 'growth-action'));
      wrap.append(empty);
    }

    body.append(wrap, el('p', 'growth-hint', `玻璃鱼缸 · ${data.tank.length} / ${TANK_CAPACITY} 条（轻点水面可撒鱼食逗鱼儿过来）`));

    if (data.tank.length) {
      body.append(el('h3', '', '缸中游鱼'));
      for (const entry of data.tank) {
        const fish = FISH_BY_ID.get(entry.species);
        if (!fish) continue;
        const row = el('div', 'growth-row fish-bag-row');
        row.append(fishSvg(fish, false));
        const info = el('div');
        info.append(el('strong', '', fish.name), el('small', '', `${entry.len} cm · ${RARITY_META[fish.rarity].name}`));
        row.append(info, btn('捞回鱼桶', () => run({ op: 'tank-out', id: entry.id }), 'growth-pick'));
        body.append(row);
      }
    }

    const bagEntries = Object.entries(data.bag).filter(([, qty]) => qty > 0);
    body.append(el('h3', '', '从鱼桶放进鱼缸'));
    if (!bagEntries.length) {
      body.append(el('p', 'growth-hint', '鱼桶里暂时没有新鱼，去垂钓看看吧。'));
    } else {
      for (const [id, qty] of bagEntries) {
        const fish = FISH_BY_ID.get(id);
        if (!fish) continue;
        const row = el('div', 'growth-row fish-bag-row');
        row.append(fishSvg(fish, false));
        const info = el('div');
        info.append(el('strong', '', `${fish.name} ×${qty}`), el('small', '', `${RARITY_META[fish.rarity].name} · 鱼桶`));
        const put = btn('放进鱼缸', () => run({ op: 'tank-in', id }), 'growth-action yard-recipe-btn');
        put.disabled = data.tank.length >= TANK_CAPACITY;
        row.append(info, put);
        body.append(row);
      }
    }

    cancelAnimationFrame(tankRaf);
    tankLastTime = 0;
    tankRaf = requestAnimationFrame(drawTankFrame);
  }

  function render() {
    if (!dialog.open) return;
    stopLoops();
    const scrollTop = body.scrollTop;
    body.replaceChildren();
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.fishPane === pane));
    if (pane === 'cast') renderCastPane();
    else if (pane === 'dex') renderDexPane();
    else renderTankPane();
    if (pane !== 'cast') body.scrollTop = scrollTop;
  }

  function switchPane(next) {
    if (pane === next && body.childElementCount) return;
    pane = next;
    if (status) status.textContent = '';
    if (gameState !== 'idle') resetCast();
    render();
  }

  for (const tab of tabs) tab.addEventListener('click', () => switchPane(tab.dataset.fishPane));
  dialog.addEventListener('close', stopLoops);
  document.addEventListener('keydown', e => {
    if (!dialog.open || pane !== 'cast' || e.code !== 'Space' || e.repeat) return;
    if (e.target.closest('button')) return;
    e.preventDefault();
    onCastPress();
  });
  document.addEventListener('keyup', e => {
    if (!dialog.open || pane !== 'cast' || e.code !== 'Space') return;
    onCastRelease();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoops();
    else if (dialog.open) render();
  });

  function open(nextPane = 'cast') {
    pane = nextPane;
    if (status) status.textContent = '';
    if (!dialog.open) dialog.showModal();
    render();
  }

  function accept() {
    if (!dialog.open) return;
    // 垂钓正在进行时不重绘画布以免打断手感，只在闲置或其它页签时刷新。
    if (pane === 'cast' && gameState !== 'idle') return;
    if (pane === 'tank') {
      const data = fishingData();
      syncTankActors(data.tank);
      const countHint = body.querySelector('.growth-hint');
      if (countHint) countHint.textContent = `玻璃鱼缸 · ${data.tank.length} / ${TANK_CAPACITY} 条（轻点水面可撒鱼食逗鱼儿过来）`;
      render();
      return;
    }
    render();
  }

  return { open, accept };
}
