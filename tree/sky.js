// 昼夜系统：根据时间插值出整个场景的色彩、日月位置、雾气与夜色
const N = {
  skyTop: '#0f1b3f', skyMid: '#1d2e5d', skyBot: '#3a4a7c',
  far: '#3b4b73', mid: '#303f63', near: '#2f4a4c',
  meadowA: '#3f5e4a', meadowB: '#2f4a3b', waterA: '#4a6a9c', waterB: '#27406e',
  mist: '#9fb2e0', sun: '#ffffff',
  night: 1, mistO: .5, cloudO: .22,
};

const KEYS = [
  [0, N],
  [4.8, N],
  [5.8, {
    skyTop: '#5d6fa5', skyMid: '#e8a79f', skyBot: '#fbd7a2', far: '#a6a4c2', mid: '#97a1bc', near: '#8aa398',
    meadowA: '#aab98b', meadowB: '#8fa67a', waterA: '#d3b8c0', waterB: '#8ea3bd',
    mist: '#ffe6dc', sun: '#ffc48a', night: .3, mistO: .85, cloudO: .6,
  }],
  [7.5, {
    skyTop: '#a9d0ea', skyMid: '#f0ecd9', skyBot: '#fde9c4', far: '#cdd9de', mid: '#b8c9cf', near: '#a8bfae',
    meadowA: '#cad7a8', meadowB: '#aac08b', waterA: '#b3d3d2', waterB: '#78aab2',
    mist: '#ffffff', sun: '#fff0c0', night: 0, mistO: .65, cloudO: .85,
  }],
  [12, {
    skyTop: '#86c3ec', skyMid: '#cde8f2', skyBot: '#f1f6ee', far: '#c3d8e2', mid: '#a9c6d0', near: '#98bba0',
    meadowA: '#bfd39e', meadowB: '#9fba83', waterA: '#a0c8c6', waterB: '#689c9f',
    mist: '#ffffff', sun: '#fffbe6', night: 0, mistO: .12, cloudO: 1,
  }],
  [16.5, {
    skyTop: '#9fc9e6', skyMid: '#efe9cf', skyBot: '#fbe1ac', far: '#c6d4d6', mid: '#b0c2c6', near: '#9fb89c',
    meadowA: '#c4d29a', meadowB: '#a5ba81', waterA: '#a8cdca', waterB: '#6aa0a6',
    mist: '#fff6e6', sun: '#fff0b0', night: 0, mistO: .22, cloudO: .9,
  }],
  [18.4, {
    skyTop: '#4a4f87', skyMid: '#e68e79', skyBot: '#fcc178', far: '#8a7fa0', mid: '#756e92', near: '#66767a',
    meadowA: '#8f9a6c', meadowB: '#76855c', waterA: '#d99b8b', waterB: '#6d7194',
    mist: '#f6d3cc', sun: '#ff9a5c', night: .2, mistO: .4, cloudO: .7,
  }],
  [19.8, { ...N, night: .9 }],
  [24, N],
];

const hex = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
const toHex = rgb => `#${rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const smooth = t => t * t * (3 - 2 * t);

function blend(a, b, t) {
  const result = {};
  for (const key of Object.keys(a)) {
    if (typeof a[key] === 'number') result[key] = a[key] + (b[key] - a[key]) * t;
    else {
      const x = hex(a[key]);
      const y = hex(b[key]);
      result[key] = toHex(x.map((v, i) => v + (y[i] - v) * t));
    }
  }
  return result;
}

export function paletteAt(hour) {
  for (let i = 1; i < KEYS.length; i += 1) {
    if (hour <= KEYS[i][0]) {
      const [h0, p0] = KEYS[i - 1];
      const [h1, p1] = KEYS[i];
      return blend(p0, p1, smooth((hour - h0) / (h1 - h0)));
    }
  }
  return N;
}

export const PERIODS = [
  { id: 'morning', label: '早晨', hour: 7.3 },
  { id: 'noon', label: '中午', hour: 12.3 },
  { id: 'dusk', label: '黄昏', hour: 18.3 },
  { id: 'night', label: '夜晚', hour: 22.5 },
];

export function periodOf(hour) {
  if (hour >= 5 && hour < 9.5) return 'morning';
  if (hour >= 9.5 && hour < 16.5) return 'noon';
  if (hour >= 16.5 && hour < 19.3) return 'dusk';
  return 'night';
}

const realHour = () => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
};

export function createSky(scene, { onPeriodChange } = {}) {
  let override = null;
  let shown = realHour();
  let tween = null;
  let temporary = null;
  let temporaryTimer;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { hour: shown, night: 0, period: periodOf(shown), onChange: () => {} };

  function apply(hour) {
    const p = paletteAt(hour);
    const style = scene.style;
    const vars = {
      'sky-top': p.skyTop, 'sky-mid': p.skyMid, 'sky-bot': p.skyBot,
      far: p.far, mid: p.mid, near: p.near,
      'meadow-a': p.meadowA, 'meadow-b': p.meadowB, 'water-a': p.waterA, 'water-b': p.waterB,
      mist: p.mist, sun: p.sun,
    };
    for (const [key, value] of Object.entries(vars)) style.setProperty(`--${key}`, value);
    style.setProperty('--night', p.night.toFixed(3));
    style.setProperty('--day', (1 - p.night).toFixed(3));
    style.setProperty('--mist-o', p.mistO.toFixed(3));
    style.setProperty('--cloud-o', p.cloudO.toFixed(3));

    // 太阳：5:30 - 19:00；月亮：17:30 - 06:30（跨午夜）
    const sunT = (hour - 5.5) / 13.5;
    const sunUp = sunT >= 0 && sunT <= 1;
    const sunX = .08 + sunT * .84;
    const sunOpacity = sunUp ? Math.min(1, Math.sin(Math.PI * sunT) * 5) : 0;
    style.setProperty('--sun-x', `${(sunX * 100).toFixed(2)}%`);
    style.setProperty('--sun-y', `${(64 - Math.sin(Math.PI * Math.min(1, Math.max(0, sunT))) * 52).toFixed(2)}%`);
    style.setProperty('--sun-o', sunOpacity.toFixed(3));
    const shifted = hour < 12 ? hour + 24 : hour;
    const moonT = (shifted - 17.5) / 13;
    const moonUp = moonT >= 0 && moonT <= 1;
    const moonX = .08 + moonT * .84;
    const moonOpacity = moonUp ? Math.min(1, Math.sin(Math.PI * moonT) * 5) * Math.min(1, p.night * 1.4) : 0;
    style.setProperty('--moon-x', `${(moonX * 100).toFixed(2)}%`);
    style.setProperty('--moon-y', `${(64 - Math.sin(Math.PI * Math.min(1, Math.max(0, moonT))) * 52).toFixed(2)}%`);
    style.setProperty('--moon-o', moonOpacity.toFixed(3));

    const period = periodOf(hour);
    state.hour = hour;
    state.night = p.night;
    state.period = period;
    // 河面反光与天空使用同一位置和色温，黄昏时暖光随太阳向西移动。
    state.sunlight = { x: sunX, strength: sunOpacity * (1 - p.night * .65), color: p.sun };
    state.moonlight = { x: moonX, strength: moonOpacity * .48, color: '#d5e7ff' };
    if (period !== scene.dataset.period) {
      scene.dataset.period = period;
      onPeriodChange?.(period);
    }
    state.onChange(state);
  }

  function showPeriod(period) {
    const target = period ? PERIODS.find(item => item.id === period).hour : realHour();
    const from = shown;
    const delta = (target - from + 24) % 24;
    const start = performance.now();
    cancelAnimationFrame(tween);
    if (motion.matches) {
      shown = target;
      apply(shown);
      return;
    }
    const step = now => {
      const t = Math.min(1, (now - start) / 1800);
      shown = (from + delta * smooth(t)) % 24;
      apply(shown);
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  function setOverride(period) {
    override = period;
    if (!temporary) showPeriod(period);
  }

  function showTemporarily(period, duration) {
    clearTimeout(temporaryTimer);
    temporary = period;
    cancelAnimationFrame(tween);
    shown = PERIODS.find(item => item.id === period).hour;
    apply(shown);
    temporaryTimer = setTimeout(() => {
      temporary = null;
      cancelAnimationFrame(tween);
      shown = override ? PERIODS.find(item => item.id === override).hour : realHour();
      apply(shown);
    }, duration);
  }

  setInterval(() => {
    if (temporary || override || document.hidden
      || document.documentElement.dataset.scenePaused === '1'
      || document.documentElement.dataset.sceneOffscreen === '1') return;
    shown = realHour();
    apply(shown);
  }, 15000);

  const param = new URLSearchParams(location.search).get('period');
  if (PERIODS.some(item => item.id === param)) {
    override = param;
    shown = PERIODS.find(item => item.id === param).hour;
  }
  apply(shown);
  return { state, setOverride, showTemporarily, current: () => override };
}
