// 河边垂钓小游戏、鱼图鉴与实时玻璃鱼缸（按需懒加载，零首屏负担）。
import {
  BAIT_BY_ID, FISH_BY_ID, FISH_LIST, RARITY_META, ROD_BY_ID, RODS, TANK_CAPACITY, beijingPeriodAt, fishPool, readFishing,
} from './fishing-rules.mjs?v=1.1.0';
import { createFishingGear } from './fishing-gear.js?v=1.0.0';
import { seasonIndex, weatherIdAt } from './season-schedule.mjs?v=1.2.0';
import { SEASON_COPY, WEATHER_COPY } from './garden-copy.mjs?v=1.10.0';
import { createFrameClock } from './scene-motion.js?v=1.0.0';
import { createFishingWater } from './fishing-water.js?v=1.1.0';
import { drawSchool, fishPortrait, loadFishArt } from './fish-art.js?v=1.0.0';

const SEASON_NAMES = ['冬', '春', '夏', '秋'];
const SEASON_KEYS = ['winter', 'spring', 'summer', 'autumn'];
const PERIOD_NAMES = { morning: '早晨', noon: '白天', dusk: '黄昏', night: '夜晚' };
const RARITY_STARS = { common: '★', fine: '★★', rare: '★★★', legend: '★★★★' };
const ICONS = {
  cast: 'M3 20 8 15m-2-2 4 4M8 15Q15 4 21 4v12a3 3 0 0 1-6 0v-1l2 1M5 21h6',
  dex: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5.5 9 9 10m-3.5 3L9 14',
  tank: 'M4 4h16M6 4c0 4-4 5-4 10 0 3 2 5 4 6h12a7 7 0 0 0 4-6c0-5-4-6-4-10M4 9q4-2 8 0t8 0M8 15q4-5 8 0-4 5-8 0M8 15l-2-2v4Z',
  bag: 'M3 7h18l-2 13H5ZM7 7a5 5 0 0 1 10 0M8 11q4 5 8 0',
  fish: 'M6 12Q14 2 22 12 14 22 6 12L2 8v8ZM16 7.5q-4 4.5 0 9M18 11h.2',
  hook: 'M14 2a2 2 0 1 0 0 4 2 2 0 1 0 0-4Zm0 4v10a5 5 0 0 1-10 0v-4l3 3m11-5 3-3m-3 7h4',
  reel: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0Zm5 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm6 2 6 6h2',
  sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  night: 'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12ZM17 3v6m-3-3h6',
  rain: 'M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 19 14M9 14l-2 5m7-5-3 7m7-4-1 3',
  snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
  breeze: 'M3 8h10a3 3 0 1 0-3-3M2 12h17a2 2 0 1 0-2-2M5 16h9a2.5 2.5 0 1 1-2.5 2.5',
  fog: 'M3 7h14M6 12h15M3 17h14',
  rainbow: 'M2 18a10 10 0 1 1 20 0M6 18a6 6 0 1 1 12 0M10 18a2 2 0 1 1 4 0',
};

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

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
  const frames = createFrameClock(30);
  const weatherLabel = dialog.querySelector('#fishing-env');
  const bagCount = dialog.querySelector('#fishing-count');
  const castSummary = el('small');
  let water;

  let pane = 'cast';
  let dexFilter = 'all';
  let busy = false;
  let lastCatch = null;

  // 垂钓小游戏状态机
  let gameState = 'idle'; // idle | casting | waiting | bite | reel | settling
  let activeCast = null;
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
  let castStart = 0;
  let biteStart = 0;
  let castOverview;
  let phaseHint;
  let castActionBtn;
  let catchCardBox;

  // 鱼缸动画状态
  let tankActors = [];
  let tankFoods = [];
  let tankBubbles = [];
  let tankRaf = 0;
  let tankKey = null;

  const emptyFishing = readFishing();
  const fishingData = () => getSnapshot()?.growth?.fishing ?? emptyFishing;
  const currentRod = () => ROD_BY_ID.get(activeCast?.rodId ?? fishingData().rodId) ?? RODS[0];
  const gear = createFishingGear({ el, btn, switchPane, run });

  function stopLoops() {
    clearTimeout(waitTimer);
    clearTimeout(biteTimer);
    cancelAnimationFrame(castRaf);
    cancelAnimationFrame(tankRaf);
    castRaf = 0;
    tankRaf = 0;
    water = null;
    frames.reset();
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
      const event = res?.growthEvent;
      // 鱼桶和钓获卡可以操作同一条鱼，处理完后一起撤下旧卡片。
      const usedCatch = ['sell', 'tank-in'].includes(payload.op) && payload.id === lastCatch?.species;
      if (event?.fishing && lastCatch && (payload.op === 'sell-all' || usedCatch)) {
        lastCatch = null;
        catchCardBox?.replaceChildren();
        updateCastButton();
      }
      if (event?.message && (event.fishing?.kind !== 'catch' || pane !== 'cast')) showMsg(event.message);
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
      seasonKey: SEASON_KEYS[sIdx],
      seasonName: SEASON_COPY[SEASON_KEYS[sIdx]].name,
      period,
      periodName: PERIOD_NAMES[period],
      weather,
      weatherName: WEATHER_COPY[weather]?.name ?? '晴朗',
      pool,
    };
  }

  function updateBagCount() {
    const count = Object.values(fishingData().bag).reduce((sum, qty) => sum + qty, 0);
    bagCount.hidden = !count;
    bagCount.textContent = count > 99 ? '99+' : String(count);
    bagCount.parentElement.setAttribute('aria-label', `鱼桶，${count} 条`);
  }

  function updateCastButton() {
    if (!castActionBtn || pane !== 'cast') return;
    const idle = gameState === 'idle';
    const data = fishingData();
    const ready = Boolean(getSnapshot());
    const hasBait = Boolean(data.baits?.[data.baitId]);
    const refill = Object.values(data.baits ?? {}).some(n => n > 0) ? '换用鱼饵' : '补充鱼饵';
    const idleAction = !ready ? '同步中' : !hasBait ? refill : lastCatch ? '再抛一竿' : '抛竿垂钓';
    gear.update(data, activeCast, idle && ready);
    const states = {
      idle: [hasBait ? 'cast' : 'hook', idleAction],
      casting: ['cast', '抛竿中', '正在挂饵', '每次抛竿消耗 1 份'],
      waiting: ['hook', '收回鱼线', '静候咬钩', '浮标下沉时扬竿'],
      bite: ['hook', '立即扬竿', '鱼儿咬钩了！', '趁浮标下沉，快扬竿'],
      reel: ['reel', holding ? '收线中' : '按住收线', '让小鱼留在框里', '按住右移，松开左移'],
      settling: ['fish', '收竿中', '钓到了！', '正在查看渔获'],
    };
    const [symbol, action, title, tip] = states[gameState];
    castOverview.hidden = !idle;
    if (phaseHint.dataset.state !== gameState) {
      phaseHint.dataset.state = gameState;
      phaseHint.replaceChildren();
      if (!idle) phaseHint.append(el('strong', '', title), el('small', '', tip));
    }
    castActionBtn.dataset.state = gameState;
    // 挂饵、结算时仍保留键盘焦点，重复输入由当前阶段拦住。
    castActionBtn.disabled = !ready;
    castActionBtn.setAttribute('aria-busy', String(gameState === 'casting' || gameState === 'settling'));
    castActionBtn.replaceChildren(icon(symbol), action);
  }

  function resetCast() {
    clearTimeout(waitTimer);
    clearTimeout(biteTimer);
    gameState = 'idle';
    activeCast = null;
    holding = false;
    progress = 0.28;
    updateCastButton();
    if (!castRaf && water && pane === 'cast') startCastLoop();
  }

  async function startWait() {
    if (gameState !== 'idle' || busy || !getSnapshot()) return;
    const data = fishingData();
    if (!data.baits?.[data.baitId]) return gear.open('bait');
    status.textContent = '';
    // 等服务器实际扣掉一份饵再开始计时，慢网不吃掉玩家的扬竿时间。
    const attempt = { baitId: data.baitId, rodId: data.rodId };
    activeCast = attempt;
    gameState = 'casting';
    updateCastButton();
    const res = await run({ op: 'cast', ...attempt });
    if (activeCast !== attempt) return;
    const receipt = res?.growthEvent?.fishing;
    if (receipt?.kind !== 'cast' || !receipt.castId) return resetCast();
    activeCast = receipt;
    lastCatch = null;
    if (catchCardBox) catchCardBox.replaceChildren();
    sfxCast();
    castStart = performance.now();
    gameState = 'waiting';
    updateCastButton();
    if (!castRaf) startCastLoop();
    const delay = 1400 + Math.random() * 1700;
    waitTimer = setTimeout(() => {
      if (gameState !== 'waiting' || !dialog.open || pane !== 'cast') return;
      gameState = 'bite';
      biteStart = performance.now();
      sfxBite();
      updateCastButton();
      if (!castRaf) startCastLoop();
      biteTimer = setTimeout(() => {
        if (gameState !== 'bite') return;
        resetCast();
        if (status) status.textContent = '小鱼松口跑掉啦，再甩一竿试试。';
      }, currentRod().biteMs);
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
    updateCastButton();
    if (!castRaf) startCastLoop();
  }

  async function finishCatch() {
    if (gameState !== 'reel') return;
    gameState = 'settling';
    holding = false;
    updateCastButton();
    const res = await run({ op: 'catch', castId: activeCast.castId });
    const info = res?.growthEvent?.fishing;
    if (info?.kind === 'catch') {
      lastCatch = info;
      const spec = FISH_BY_ID.get(info.species);
      sfxCatch(spec?.rarity === 'rare' || spec?.rarity === 'legend');
      if (dialog.open && pane === 'cast') renderCatchCard(info);
    }
    resetCast();
  }

  function onCastPress(event) {
    if (event && (event.button !== 0 || !event.isPrimary)) return;
    if (event?.cancelable && (event.pointerType === 'touch' || gameState === 'reel')) event.preventDefault();
    if (pane !== 'cast' || !dialog.open) return;
    // 收线时手指可滑出按钮，直到实际抬手或系统取消才回落。
    if (event && gameState === 'reel') event.currentTarget.setPointerCapture?.(event.pointerId);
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
    head.append(fishPortrait(spec));
    const meta = el('div', 'fish-catch-meta');
    const title = el('strong', '', `${spec.name} `);
    title.append(el('span', `fish-rarity is-${spec.rarity}`, RARITY_STARS[spec.rarity]));
    meta.append(title, el('small', '', `${info.len} cm · 售价 ${spec.price} 沙币`));
    const bait = BAIT_BY_ID.get(info.baitId);
    const rod = ROD_BY_ID.get(info.rodId);
    if (bait && rod) meta.append(el('small', '', `${rod.name} · ${bait.name}`));
    if (info.first) meta.append(el('span', 'fish-tag is-new', `首次发现 +${info.firstBonus} 沙币`));
    else if (info.record) meta.append(el('span', 'fish-tag is-rec', '新纪录！'));
    meta.append(el('p', 'fish-desc', spec.desc));
    head.append(meta);

    const actions = el('div', 'fish-catch-actions');
    const full = data.tank.length >= TANK_CAPACITY;
    const tankBtn = btn(full ? '鱼缸已满' : '放进鱼缸',
      () => run({ op: 'tank-in', id: spec.id, len: info.len }), 'growth-action');
    const sellBtn = btn(`卖出 +${spec.price} 沙币`, () => run({ op: 'sell', id: spec.id }), 'fish-secondary');
    tankBtn.disabled = full || !(data.bag[spec.id] > 0);
    sellBtn.disabled = !(data.bag[spec.id] > 0);
    actions.append(tankBtn, sellBtn);
    card.append(head, actions);
    catchCardBox.replaceChildren(card);
  }

  function drawCastFrame(ts) {
    if (!water || !dialog.open || pane !== 'cast') {
      castRaf = 0;
      return;
    }
    // 闲时水波按 30 帧绘制，咬钩和收线仍跟随屏幕刷新，保留原来的操作节奏。
    if (!motion.matches && gameState !== 'bite' && gameState !== 'reel' && frames.tick(ts) === null) {
      castRaf = requestAnimationFrame(drawCastFrame);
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
      const equipment = currentRod();
      const hit = Math.abs(fishX - barX) <= equipment.radius;
      progress = Math.max(0, Math.min(1, progress + (hit ? 0.38 : -equipment.loss) * dt));
      if (progress >= 1) {
        finishCatch();
      } else if (progress <= 0) {
        resetCast();
        if (status) status.textContent = '小鱼挣脱游走啦，再来一竿吧。';
      }
    }

    const t = motion.matches ? 0 : ts / 1000;
    const { w, h } = water;
    const under = water.begin(t);
    const biting = gameState === 'bite';
    const bx = w * .58;
    const by = h * .62 + (biting ? 6 + Math.sin(bobberPhase) * 3 : Math.sin(bobberPhase) * 2.2);
    const approaching = gameState === 'waiting' || biting;
    if (approaching) {
      // 鱼种要等服务器结算，咬钩之前只让水下的剪影游近浮标。
      const approach = biting ? 1 : motion.matches ? .68 : Math.min(.94, (ts - castStart) / 1700);
      const beat = Math.sin(bobberPhase * 2.2);
      under.save();
      under.translate(bx - 19 - (1 - approach) ** 2 * 146, by + 10 + (1 - approach) * 42);
      under.rotate(-.28 + beat * .04);
      under.fillStyle = '#042c39';
      under.globalAlpha = .32 + .29 * approach;
      under.beginPath();
      under.moveTo(21, 0);
      under.bezierCurveTo(12, -11, -4, -7, -16, -1.8);
      under.lineTo(-28, -7 + beat * 4);
      under.quadraticCurveTo(-23, beat * 4, -28, 7 + beat * 4);
      under.lineTo(-16, 1.8);
      under.bezierCurveTo(-4, 7, 12, 11, 21, 0);
      under.fill();
      under.restore();
    }

    const ctx = water.finish(t, approaching);
    if (seasons.current() === 'winter') {
      const ice = ctx.createLinearGradient(0, h * .64 - 17, 0, h * .64 + 17);
      ice.addColorStop(0, '#f3ffff');
      ice.addColorStop(.55, '#96d8f5');
      ice.addColorStop(1, '#e2f7ff');
      ctx.fillStyle = ice;
      ctx.beginPath();
      ctx.ellipse(bx, h * .64, 53, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(bx, h * .64, 43, 12, 0, 0, Math.PI * 2);
      ctx.fill('evenodd');
    }

    // 竿身从近处伸进画面，鱼线在明亮的天际线前也要清楚。
    const tipY = biting || gameState === 'reel' ? h * .22 : h * .16;
    ctx.lineCap = 'round';
    const rod = ctx.createLinearGradient(0, h * .74, w * .43, tipY);
    const [grip, shaft, shine] = currentRod().colors;
    rod.addColorStop(0, grip);
    rod.addColorStop(.27, shaft);
    rod.addColorStop(.48, shine);
    rod.addColorStop(.73, shaft);
    rod.addColorStop(1, grip);
    ctx.beginPath();
    ctx.moveTo(-5, h * .72);
    ctx.quadraticCurveTo(w * .23, h * .23, w * .43, tipY - .5);
    ctx.lineTo(w * .43, tipY + .7);
    ctx.quadraticCurveTo(w * .23, h * .25, -5, h * .76);
    ctx.fillStyle = rod;
    ctx.fill();
    ctx.strokeStyle = '#2d201cc9';
    ctx.lineWidth = .8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * .43, tipY);
    ctx.lineTo(bx, by - 5);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#164c645c';
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fffff3ec';
    ctx.stroke();

    // 红白浮标在水面投下破碎的倒影，咬钩时涟漪加快、加宽。
    ctx.save();
    ctx.translate(bx, by);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < 2 ? '#ecffff89' : '#e94c4088';
      ctx.beginPath();
      ctx.ellipse(Math.sin(i * 4 + t * 3) * 1.6, 7 + i * 1.9, 7 - i, .86, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2; i++) {
      const ring = (bobberPhase * .18 + i * .5) % 1;
      ctx.globalAlpha = (1 - ring) * (biting ? 1 : .75);
      ctx.beginPath();
      ctx.ellipse(0, 4, 8 + ring * (biting ? 38 : 26), 2 + ring * 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#105979aa';
      ctx.lineWidth = biting ? 3.6 : 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#e6ffff';
      ctx.lineWidth = biting ? 2 : 1.2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const floatShade = ctx.createRadialGradient(2, -3, 0, 0, 0, 7);
    floatShade.addColorStop(0, '#ffb08b');
    floatShade.addColorStop(.54, '#ff4935');
    floatShade.addColorStop(1, '#ac1c32');
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#f2fffc';
    ctx.fill();
    ctx.strokeStyle = '#12476399';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = floatShade;
    ctx.beginPath();
    ctx.arc(0, 0, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, -3.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (biting) {
      const remaining = Math.max(0, Math.min(1, 1 - (ts - biteStart) / currentRod().biteMs));
      ctx.save();
      ctx.translate(bx, by - 37);
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, 2 * Math.PI);
      ctx.fillStyle = '#913921';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 17, -Math.PI / 2, (remaining * 2 - .5) * Math.PI);
      ctx.strokeStyle = '#ffdc74';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fff9dd';
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('!', 0, 9);
      ctx.restore();
    }
    if (gameState === 'reel') drawReelMeter(ctx, w, h);

    if (!motion.matches || gameState === 'reel' || gameState === 'bite') {
      castRaf = requestAnimationFrame(drawCastFrame);
    } else {
      castRaf = 0;
    }
  }

  function drawReelMeter(ctx, w, h) {
    // 以鱼标中心判定命中。捕获框和逻辑共用同一半径，到了两端只裁去超出轨道的部分。
    const { radius } = currentRod();
    const hit = Math.abs(fishX - barX) <= radius;
    const x = 30;
    const width = w - x * 2;
    const left = x + width * Math.max(0, barX - radius);
    const right = x + width * Math.min(1, barX + radius);
    const y = h - 44;
    function bar(px, py, span, height, fill) {
      ctx.beginPath();
      ctx.roundRect(px, py, span, height, Math.min(span, height) / 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.save();
    bar(x - 15, y - 21, width + 30, 54, '#072c35eb');
    bar(x, y - 3, width, 6, '#c1f6fb42');
    bar(left, y - 14, right - left, 28, hit ? '#159266' : '#397492');
    ctx.lineWidth = 2;
    ctx.strokeStyle = hit ? '#85ffc5' : '#b3efff';
    ctx.stroke();
    // 深色描边保证逆光和浅色鱼框中都能分辨鱼标。
    ctx.save();
    ctx.translate(x + width * fishX, y);
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.bezierCurveTo(-2, -10, 8, -8, 13, 0);
    ctx.bezierCurveTo(8, 8, -2, 10, -8, 0);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-15, -6);
    ctx.closePath();
    ctx.strokeStyle = '#0d3941';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = hit ? '#fff4a5' : '#ffb34c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -1, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#082f33';
    ctx.fill();
    ctx.restore();
    bar(x, y + 20, width - 44, 6, '#ffffff40');
    bar(x, y + 20, (width - 44) * progress, 6, hit ? '#7cf8bb' : '#ffbd62');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${Math.floor(progress * 100)}%`, x + width, y + 27);
    ctx.restore();
  }

  function startCastLoop() {
    cancelAnimationFrame(castRaf);
    castLastTime = 0;
    castRaf = requestAnimationFrame(drawCastFrame);
  }

  function updateCastSummary() {
    const data = fishingData();
    const discovered = Object.keys(data.caught).length;
    castSummary.textContent = `累计 ${data.total} 条 · 图鉴 ${discovered}/${FISH_LIST.length}`;
  }

  function renderCastPane(env) {
    const layout = el('div', 'fish-cast-layout');
    const castCanvas = el('canvas', 'fish-cast-canvas');
    water = createFishingWater(castCanvas, pane, sky, seasons, repaintWater);
    castCanvas.setAttribute('aria-label', '河边垂钓画面，点击抛竿或按住收线');

    const dock = el('div', 'fish-cast-dock');
    castOverview = btn('', () => {
      dexFilter = 'now';
      switchPane('dex');
    }, 'fish-overview');
    const available = el('span', 'fish-available');
    available.append(icon('fish'), `可钓 ${env.pool.length} 种`);
    castOverview.title = '查看当前可钓的鱼种';
    castOverview.append(available, castSummary);
    phaseHint = el('div', 'fish-phase');
    phaseHint.id = 'fish-instruction';
    phaseHint.setAttribute('role', 'status');
    phaseHint.setAttribute('aria-atomic', 'true');

    castActionBtn = el('button', 'fish-cast-btn');
    castActionBtn.type = 'button';
    castActionBtn.setAttribute('aria-describedby', 'fish-instruction');
    for (const target of [castCanvas, castActionBtn]) {
      // 如果按下就换到钓具铺，手机松手产生的 click 可能落在新出现的购买按钮上。
      // 抛竿和打开钓具铺等完整点击，扬竿、收线仍在按下时立即响应。
      let tapToCast = false;
      target.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        tapToCast = gameState === 'idle';
        if (!tapToCast) onCastPress(e);
      });
      target.addEventListener('click', e => {
        if (e.detail === 0) {
          if (holding) onCastRelease();
          else onCastPress();
        } else if (tapToCast && gameState === 'idle') {
          startWait();
        }
        tapToCast = false;
      });
      target.addEventListener('pointerup', onCastRelease);
      target.addEventListener('pointercancel', onCastRelease);
      target.addEventListener('lostpointercapture', onCastRelease);
    }
    castActionBtn.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) onCastPress();
    });
    castActionBtn.addEventListener('keyup', e => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      onCastRelease();
    });
    castActionBtn.addEventListener('blur', onCastRelease);
    dock.append(castOverview, phaseHint, castActionBtn);
    layout.append(castCanvas, dock);
    body.append(layout, gear.strip);

    catchCardBox = el('div', 'fish-catch-slot');
    catchCardBox.setAttribute('aria-live', 'polite');
    body.append(catchCardBox);
    if (lastCatch) renderCatchCard(lastCatch);
    if (seasons.isWeatherOverridden() || seasons.current() !== env.seasonKey || sky.state.period !== env.period) {
      body.append(el('p', 'fish-note', '渔获按北京时间和真实天气结算'));
    } else if (env.pool.some(fish => fish.weathers?.includes(env.weather)) && !['sunny', 'breeze'].includes(env.weather)) {
      body.append(el('p', 'fish-note', `${env.weatherName}限定鱼种正在河湾出没`));
    }
    updateCastSummary();
    updateCastButton();
    startCastLoop();
  }

  function renderDexPane(env) {
    const data = fishingData();
    const discovered = Object.keys(data.caught).length;
    const head = el('div', 'fish-stats');
    head.append(el('strong', '', `已发现 ${discovered} / ${FISH_LIST.length} 种`), el('small', '', `累计钓获 ${data.total} 条`));
    const meter = el('progress', 'fish-dex-progress');
    meter.max = FISH_LIST.length;
    meter.value = discovered;
    meter.setAttribute('aria-label', '鱼图鉴收集进度');

    const filters = el('div', 'fish-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', '筛选鱼种');
    const grid = el('div', 'fish-dex-grid');
    // 筛选时只替换卡片，保留手指下的按钮和键盘焦点。
    function filterCards() {
      for (const chip of filters.children) chip.setAttribute('aria-pressed', String(chip.dataset.filter === dexFilter));
      grid.replaceChildren();
      for (const fish of FISH_LIST) {
        const count = data.caught[fish.id] ?? 0;
        const inNow = env.pool.includes(fish);
        if (dexFilter === 'now' && !inNow) continue;
        if (dexFilter === 'missing' && count) continue;
        const card = el('div', `fish-dex-card is-${fish.rarity}${count ? '' : ' is-locked'}`);
        const line = el('div', 'fish-dex-label');
        const stars = el('span', `fish-rarity is-${fish.rarity}`, RARITY_STARS[fish.rarity]);
        stars.setAttribute('aria-label', RARITY_META[fish.rarity].name);
        line.append(stars);
        if (inNow) line.append(el('span', 'fish-in-season', '可钓'));
        card.append(line, fishPortrait(fish, !count), el('strong', '', count ? fish.name : '未发现'));
        if (count) {
          card.append(el('small', 'fish-best', `最大 ${data.bestLen[fish.id] ?? fish.lengthMin} cm · ${count} 条`),
            el('small', '', `单价 ${fish.price} 沙币`));
        }
        card.append(el('small', 'fish-cond', conditionText(fish)));
        grid.append(card);
      }
      if (!grid.childElementCount) grid.append(el('p', 'fish-note', '所有鱼种都已发现。'));
    }
    for (const [id, label] of [['all', '全部'], ['now', `当前可钓 ${env.pool.length}`], ['missing', `未发现 ${FISH_LIST.length - discovered}`]]) {
      const chip = btn(label, () => {
        dexFilter = id;
        filterCards();
      }, 'fish-secondary');
      chip.dataset.filter = id;
      filters.append(chip);
    }
    filterCards();
    body.append(head, meter, filters, grid);
  }

  function stockRow(fish, title, description, ...buttons) {
    const row = el('div', 'fish-stock');
    const info = el('div', 'fish-stock-info');
    info.append(el('strong', '', title), el('small', '', description));
    const actions = el('div', 'fish-stock-actions');
    for (const button of buttons) {
      button.setAttribute('aria-label', `${button.textContent}，${title}`);
      actions.append(button);
    }
    row.append(fishPortrait(fish), info, actions);
    return row;
  }

  function renderBucket(data, allowSale) {
    const entries = FISH_LIST.filter(fish => data.bag[fish.id] > 0);
    if (!entries.length) {
      if (allowSale) {
        const empty = el('div', 'fish-empty');
        empty.append(icon('bag'), el('strong', '', '鱼桶空空的'), el('small', '', '新钓到的鱼会先放在这里。'),
          btn('去抛竿', () => switchPane('cast'), 'growth-action'));
        body.append(empty);
      }
      return;
    }
    const full = data.tank.length >= TANK_CAPACITY;
    const count = entries.reduce((sum, fish) => sum + data.bag[fish.id], 0);
    const value = entries.reduce((sum, fish) => sum + fish.price * data.bag[fish.id], 0);
    if (allowSale) {
      const head = el('div', 'fish-stats');
      head.append(el('strong', '', `鱼桶里有 ${count} 条鱼`), el('small', '', `价值 ${value} 沙币`));
      body.append(head);
    } else {
      body.append(el('h3', '', `从鱼桶放入 · ${count} 条`));
    }
    const list = el('div', 'fish-stock-list');
    for (const fish of entries) {
      const put = btn(full ? '缸满' : allowSale ? '入缸' : '放进鱼缸',
        () => run({ op: 'tank-in', id: fish.id }), 'fish-secondary');
      put.disabled = full;
      const actions = [put];
      if (allowSale) actions.push(btn(`卖 +${fish.price}`, () => run({ op: 'sell', id: fish.id }), 'growth-action'));
      list.append(stockRow(fish, `${fish.name} ×${data.bag[fish.id]}`,
        `${RARITY_META[fish.rarity].name} · ${fish.price} 沙币`, ...actions));
    }
    body.append(list);
    if (allowSale) {
      body.append(btn(`全部卖出 · +${value} 沙币`, () => run({ op: 'sell-all' }), 'fish-secondary fish-sell-all'),
        el('p', 'fish-note', '只出售鱼桶里的鱼，鱼缸里的鱼会保留。'));
    }
  }

  // 初次入缸和后续巡游使用相同的水层，减少动态时也能看出各物种的习性。
  function swimLevel(id, offset) {
    if (id === 'loach' || id === 'thunderEel') return .62 + offset * .17;
    if (id === 'goldenDragon' || id === 'minnow') return .18 + offset * .21;
    return .23 + offset * .48;
  }

  function syncTankActors(tank) {
    const nextKey = tank.map(entry => `${entry.id}:${entry.species}:${entry.len}`).join('|');
    if (nextKey === tankKey) return;
    tankKey = nextKey;
    const prevById = new Map(tankActors.map(actor => [actor.id, actor]));
    // 减少动态时只画第一帧。优先挑水层合适且没有同伴遮挡的入缸位置。
    const occupied = tank.map(entry => prevById.get(entry.id)).filter(Boolean);
    const positions = [[.23, .23], [.78, .26], [.5, .2], [.34, .46], [.66, .46], [.23, .68], [.76, .69], [.5, .72]];
    tankActors = tank.map((entry, idx) => {
      const existing = prevById.get(entry.id);
      if (existing) return existing;
      const level = swimLevel(entry.species, (.24 + idx * .56) % 1);
      function score([x, y]) {
        const clearance = Math.min(.25, ...occupied.map(fish => Math.hypot(x - fish.x, y - fish.y)));
        return clearance * 4 - Math.abs(level - y);
      }
      const [x, y] = positions.reduce((best, next) => score(next) > score(best) ? next : best);
      occupied.push({ x, y });
      return {
        ...entry,
        spec: FISH_BY_ID.get(entry.species),
        x, y,
        dir: idx % 2 ? -1 : 1,
        turn: idx % 2 ? Math.PI : 0,
        vx: 0,
        vy: 0,
        pitch: 0,
        bobPhase: idx * 1.7,
        tailPhase: idx * 2.1,
        targetX: idx % 2 ? .16 : .84,
        targetY: swimLevel(entry.species, (.42 + idx * .39) % 1),
      };
    }).filter(a => a.spec);
    if (!tankBubbles.length) {
      tankBubbles = Array.from({ length: 19 }, (_, i) => ({
        x: (i % 2 ? .15 : .8) + .085 * Math.sin(i * 5.2),
        y: .1 + Math.random() * .8,
        r: .65 + (i % 4) ** 2 * .23,
        v: .065 + (i % 4) * .029,
      }));
    }
  }

  function steerFish(actor, food, dt, w, h) {
    const { spec } = actor;
    const eel = spec.shape === 'eel';
    const slim = spec.shape === 'slim';
    const pace = (slim ? .105 : eel ? .075 : .062) * (food ? 1.72 : 1);
    actor.bobPhase += dt * (slim ? 1.95 : 1.25);
    actor.depth = .46 + .32 * Math.sin(actor.bobPhase * .31);
    actor.length = Math.min(142, 46 + actor.len * 1.24) * (1 - actor.depth * .22);
    const margin = actor.length * .53 / w;
    const clearance = (.29 * actor.length + 9) / h;

    if (food) {
      // 鱼嘴靠近饵料即可，给身后和两侧的鱼留出转身空间。
      const side = actor.x < food.x ? -1 : 1;
      actor.targetX = food.x + side * margin * .72;
      actor.targetY = food.y + Math.sin(actor.bobPhase) * .055;
    } else if (Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y) < .055 || Math.random() < dt * .13) {
      actor.targetX = actor.x < .5 ? .59 + Math.random() * .31 : .1 + Math.random() * .31;
      actor.targetY = swimLevel(spec.id, Math.random());
    }
    actor.targetX = Math.max(margin, Math.min(1 - margin, actor.targetX));
    actor.targetY = Math.max(clearance, Math.min(.92 - clearance, actor.targetY));

    let dx = actor.targetX - actor.x;
    let dy = actor.targetY - actor.y;
    for (const other of tankActors) {
      if (actor === other) continue;
      const sx = actor.x - other.x;
      const sy = actor.y - other.y;
      const distance = Math.hypot(sx, sy * .95);
      const space = (actor.length + (other.length ?? actor.length)) * .46 / w;
      if (distance > 0 && distance < space) {
        const push = (space - distance) / distance * (food ? .72 : 1.35);
        dx += sx * push;
        dy += sy * push;
      }
    }
    const distance = Math.max(.09, Math.hypot(dx, dy));
    const response = 1 - Math.exp(-(food ? 5.8 : 3.2) * dt);
    actor.vx += (pace * dx / distance - actor.vx) * response;
    actor.vy += (pace * dy / distance - actor.vy) * response;
    actor.x = Math.max(margin, Math.min(1 - margin, actor.x + actor.vx * dt));
    actor.y = Math.max(clearance, Math.min(.94 - clearance, actor.y + actor.vy * dt));
    if (food && Math.abs(food.x - actor.x) < margin * 1.3) {
      // 接近饵料时即使被同伴挤退，也保持鱼嘴朝向饵料。
      if (Math.abs(food.x - actor.x) > .01) actor.dir = food.x > actor.x ? 1 : -1;
    } else if (Math.abs(actor.vx) > .012) {
      actor.dir = actor.vx > 0 ? 1 : -1;
    }
    const heading = actor.dir > 0 ? 0 : Math.PI;
    actor.turn += (heading - actor.turn) * (1 - Math.exp(-5.6 * dt));
    actor.yaw = actor.turn + .25 * Math.sin(actor.bobPhase * .68);
    const tilt = Math.atan2(actor.vy * h, Math.abs(actor.vx) * w + 5);
    actor.pitch += (actor.dir * Math.max(-.34, Math.min(.34, tilt)) - actor.pitch) * response;
    actor.tailPhase += dt * ((slim ? 6.4 : eel ? 4.4 : 3.7) + Math.hypot(actor.vx, actor.vy) * 32);
    actor.px = actor.x * w;
    actor.py = actor.y * h + Math.sin(actor.bobPhase) * 2.7;
  }

  function drawTankFrame(ts) {
    if (!water || !dialog.open || pane !== 'tank') {
      tankRaf = 0;
      return;
    }
    const elapsed = frames.tick(ts);
    if (elapsed === null) {
      tankRaf = requestAnimationFrame(drawTankFrame);
      return;
    }
    const dt = Math.min(.05, elapsed);
    const t = motion.matches ? 0 : ts / 1000;
    const { w, h } = water;
    const ctx = water.begin(t);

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

    for (const actor of tankActors) steerFish(actor, tankFoods[0], dt, w, h);
    const visible = [...tankActors].sort((a, b) => b.depth - a.depth);
    for (const actor of visible) water.shadow(actor);
    drawSchool(ctx, visible, water.light, t);

    // 透明气泡保留一侧的弧光，碰到水线即消散。
    for (const b of tankBubbles) {
      b.y -= b.v * dt;
      if (b.y < .09) b.y = .9;
      const x = b.x * w + Math.sin(t * 1.8 + b.r + b.y * 13) * 5;
      const y = b.y * h;
      ctx.lineWidth = .62;
      ctx.strokeStyle = '#cbfaff80';
      const rim = ctx.createRadialGradient(x, y, 0, x, y, b.r);
      rim.addColorStop(0, '#2d8da112');
      rim.addColorStop(.71, '#03425c42');
      rim.addColorStop(1, '#c1fffe77');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffffd9';
      ctx.beginPath();
      const shine = x < water.light.x ? 5.25 : 4.15;
      ctx.arc(x, y, b.r * .65, shine - .55, shine + .55);
      ctx.stroke();
    }
    water.finish(t);

    if (!motion.matches) tankRaf = requestAnimationFrame(drawTankFrame);
    else tankRaf = 0;
  }

  function renderTankPane() {
    const data = fishingData();
    syncTankActors(data.tank);

    const tankCanvas = el('canvas', 'fish-tank-canvas');
    water = createFishingWater(tankCanvas, pane, sky, seasons, repaintWater);
    if (tankActors.length) loadFishArt().then(repaintWater);
    tankCanvas.setAttribute('aria-label', '玻璃鱼缸，轻点水面或按空格投喂');
    tankCanvas.setAttribute('role', 'button');
    tankCanvas.tabIndex = 0;
    function feedAt(x, y) {
      tankFoods.push({ x, y, life: 7 });
      if (tankFoods.length > 6) tankFoods.shift();
      if (!motion.matches) water.ripple(x);
      if (!tankRaf) tankRaf = requestAnimationFrame(drawTankFrame);
      playTone([[580, 0, 0.08, 0.03]]);
    }
    // 点击才撒食，手指从鱼缸上划过时还能滚到下方的鱼桶。
    tankCanvas.addEventListener('click', e => {
      if (!e.detail) return feedAt(.5, .16);
      const rect = tankCanvas.getBoundingClientRect();
      feedAt(Math.max(.08, Math.min(.92, (e.clientX - rect.left) / rect.width)),
        Math.max(.1, Math.min(.7, (e.clientY - rect.top) / rect.height)));
    });
    tankCanvas.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) feedAt(.5, .16);
    });
    const caption = el('div', 'fish-stats');
    caption.append(el('strong', '', `缸中游鱼 ${data.tank.length} / ${TANK_CAPACITY}`));
    if (data.tank.length) {
      caption.append(el('small', '', '轻点水面投喂'));
    } else {
      caption.append(btn('去河边垂钓', () => switchPane('cast'), 'fish-secondary'));
    }
    body.append(tankCanvas, caption);
    if (data.tank.length) {
      const list = el('div', 'fish-stock-list');
      for (const entry of data.tank) {
        const fish = FISH_BY_ID.get(entry.species);
        if (!fish) continue;
        list.append(stockRow(fish, fish.name, `${entry.len} cm · ${RARITY_META[fish.rarity].name}`,
          btn('捞回鱼桶', () => run({ op: 'tank-out', id: entry.id }), 'fish-secondary')));
      }
      body.append(list);
    }
    renderBucket(data, false);

    cancelAnimationFrame(tankRaf);
    tankRaf = requestAnimationFrame(drawTankFrame);
  }

  function render(keepScroll = false) {
    if (!dialog.open) return;
    stopLoops();
    const scrollTop = keepScroll ? body.scrollTop : 0;
    body.replaceChildren();
    const env = envInfo();
    const weatherIcon = { storm: 'rain', meteor: 'night' }[env.weather] ??
      (ICONS[env.weather] ? env.weather : env.period === 'night' ? 'night' : 'sun');
    weatherLabel.replaceChildren(icon(weatherIcon), `${env.seasonName} · ${env.periodName} · ${env.weatherName}`);
    updateBagCount();
    const selected = pane === 'gear' ? 'cast' : pane;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.fishPane === selected));
    if (pane === 'cast') renderCastPane(env);
    else if (pane === 'gear') gear.render(body, fishingData(), getSnapshot()?.coins ?? 0, env);
    else if (pane === 'dex') renderDexPane(env);
    else if (pane === 'bag') renderBucket(fishingData(), true);
    else renderTankPane();
    body.scrollTop = scrollTop;
  }

  function switchPane(next) {
    if (pane === next && body.childElementCount) return;
    pane = next;
    status.textContent = '';
    if (gameState !== 'idle' && gameState !== 'settling') resetCast();
    render();
    const target = pane === 'cast' ? castActionBtn : pane === 'gear' ? body.querySelector('button')
      : tabs.find(tab => tab.dataset.fishPane === pane);
    target?.focus({ preventScroll: true });
  }

  function suspend() {
    stopLoops();
    // 关闭或切到后台后旧计时器已取消，恢复时不能停留在永远等不到咬钩的状态。
    if (['casting', 'waiting', 'bite'].includes(gameState) || (!dialog.open && gameState === 'reel')) resetCast();
  }

  for (const tab of tabs) {
    tab.prepend(icon(tab.dataset.fishPane));
    tab.addEventListener('click', () => switchPane(tab.dataset.fishPane));
  }
  dialog.addEventListener('close', suspend);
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
    if (document.hidden) suspend();
    else if (dialog.open) render(true);
  });
  // 减弱动态时只有单帧，等水景或鳞纹下载完成后补画一次。
  function repaintWater() {
    if (!water || !dialog.open || document.hidden) return;
    if (pane === 'cast' && !castRaf) startCastLoop();
    if (pane === 'tank' && !tankRaf) tankRaf = requestAnimationFrame(drawTankFrame);
  }
  motion.addEventListener('change', repaintWater);

  function open(nextPane = 'cast') {
    pane = nextPane;
    if (status) status.textContent = '';
    if (!dialog.open) dialog.showModal();
    render();
    if (pane === 'cast') castActionBtn.focus({ preventScroll: true });
  }

  function accept() {
    if (!dialog.open) return;
    // 结算快照在收竿结束前到达，垂钓页只更新数量和钓获卡，避免打断收线。
    if (pane === 'cast') {
      updateBagCount();
      updateCastSummary();
      if (gameState === 'idle') {
        updateCastButton();
        repaintWater();
      }
      if (lastCatch) renderCatchCard(lastCatch);
    } else {
      render(true);
    }
  }

  return { open, accept };
}
