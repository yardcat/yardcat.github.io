import { seasonIndex } from './season-schedule.mjs?v=1.0.0';
import { SEASON_COPY } from './garden-copy.mjs?v=1.7.3';
import { snowCrystal } from './snow-art.js?v=1.0.0';
const DAY = 24 * 60 * 60 * 1000;
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
const CHRISTMAS_KEY = 'garden-christmas:v1';
const SEASONS = [
  { id: 'winter', icon: '❄' },
  { id: 'spring', icon: '✿' },
  { id: 'summer', icon: '☀' },
  { id: 'autumn', icon: '🍂' },
].map(season => ({ ...season, ...SEASON_COPY[season.id] }));

export function seasonAt(now) {
  return SEASONS[seasonIndex(now)];
}

function readChristmasMode() {
  try {
    const value = localStorage.getItem(CHRISTMAS_KEY);
    if (value === 'on' || value === 'off') return value;
  } catch { /* 禁用本地存储时，仍可在当前页面切换。 */ }
  return 'auto';
}

export function createSeasons(scene, frame) {
  const badge = document.querySelector('#season-badge');
  const name = badge?.querySelector('#season-name');
  const icon = badge?.querySelector('#season-icon');
  const weather = badge?.querySelector('#season-weather');
  const layer = scene.querySelector('#season-weather-layer');
  let timer;
  let clockOffset = 0;
  let override = null;
  let current;
  let christmasMode = readChristmasMode();

  function makeWeather(season) {
    const mobile = matchMedia('(max-width: 950px) and (pointer: coarse)').matches;
    const count = season === 'winter' ? (mobile ? 28 : 44) : season === 'spring' ? (mobile ? 12 : 18) : 0;
    return Array.from({ length: count }, (_, index) => {
      const speck = document.createElement('i');
      // 给雪花错开的初始高度和速度，切到冬天时不用等第一场雪慢慢落下来。
      speck.style.setProperty('--x', `${(index * 37 + 5) % 101}%`);
      if (season === 'winter') {
        // 分远、中、近三层景深：圆点用羽化径向渐变模拟光学虚化，避免满屏 blur 滤镜导致手机发烫。
        const roll = index % 10;
        const depth = roll < 2 ? 'near' : roll < 6 ? 'mid' : 'far';
        speck.className = `season-flake is-${depth}`;
        const duration = depth === 'near'
          ? 7.5 + (index * 7 % 30) / 10
          : depth === 'mid'
            ? 12 + (index * 11 % 50) / 10
            : 19 + (index * 13 % 80) / 10;
        speck.style.setProperty('--fall-time', `${duration.toFixed(1)}s`);
        speck.style.setProperty('--fall-delay', `${(-duration * ((index * 21 % 47) / 47)).toFixed(2)}s`);
        const crystal = depth === 'mid' && index % 4 === 0;
        if (crystal) {
          speck.append(snowCrystal(index));
          speck.style.setProperty('--spin', index % 2 ? '-220deg' : '260deg');
        }
        const size = depth === 'near'
          ? 8 + index % 7
          : depth === 'mid'
            ? (crystal ? 10 + index % 5 : 4 + index % 4)
            : 2.5 + index % 3;
        speck.style.setProperty('--flake-size', `${size}px`);
        speck.style.setProperty('--flake-alpha', depth === 'near'
          ? (0.28 + (index % 3) * .08).toFixed(2)
          : depth === 'mid'
            ? (0.68 + (index % 3) * .08).toFixed(2)
            : (0.34 + (index % 3) * .08).toFixed(2));
        speck.style.setProperty('--rest-y', `${(index * 23 + 8) % 95}%`);
        const driftSpan = depth === 'near' ? 28 + index % 26 : depth === 'mid' ? 14 + index % 18 : 6 + index % 12;
        speck.style.setProperty('--drift', `${(index % 2 ? -1 : 1) * driftSpan}px`);
      } else {
        speck.className = 'season-blossom';
        speck.textContent = index % 3 ? '✿' : '❀';
        speck.style.setProperty('--y', `${4 + (index * 7 % 10)}%`);
      }
      return speck;
    });
  }

  function apply(season, christmas) {
    if (season === current && frame.hasAttribute('data-christmas') === christmas) return;
    // 圣诞节可能正逢游戏里的春天。积雪是布景，河面结冰、探索和袜子仍看原来的季节。
    const snow = christmas || season.id === 'winter';
    frame.toggleAttribute('data-christmas', christmas);
    scene.toggleAttribute('data-snow', snow);
    if (current !== season) scene.dataset.season = season.id;
    current = season;
    if (icon) icon.textContent = season.icon;
    if (name) name.textContent = season.name;
    if (weather) weather.textContent = season.weather;
    layer.replaceChildren(...makeWeather(snow ? 'winter' : season.id));
  }

  function update() {
    clearTimeout(timer);
    const now = Date.now() + clockOffset;
    const date = new Date(now + BEIJING_OFFSET);
    const holiday = date.getUTCMonth() === 11 && [24, 25].includes(date.getUTCDate());
    apply(override ?? seasonAt(now), christmasMode === 'auto' ? holiday : christmasMode === 'on');
    const toMidnight = DAY - (now + BEIJING_OFFSET) % DAY;
    timer = setTimeout(update, toMidnight + 50);
  }

  function setOverride(id) {
    override = SEASONS.find(season => season.id === id) ?? null;
    update();
  }

  function setChristmasMode(mode) {
    christmasMode = mode;
    try {
      if (mode === 'auto') localStorage.removeItem(CHRISTMAS_KEY);
      else localStorage.setItem(CHRISTMAS_KEY, mode);
    } catch { /* 本次选择只在当前页面生效。 */ }
    update();
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  update();
  function syncClock(serverTime) {
    if (!Number.isFinite(serverTime)) return;
    clockOffset = serverTime - Date.now();
    update();
  }
  return { current: () => current.id, setOverride, syncClock, christmasMode: () => christmasMode, setChristmasMode };
}
