import { seasonIndex } from './season-schedule.mjs?v=1.0.0';
import { SEASON_COPY } from './garden-copy.mjs?v=1.3.3';
const DAY = 24 * 60 * 60 * 1000;
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
const SEASONS = [
  { id: 'winter', icon: '❄' },
  { id: 'spring', icon: '✿' },
  { id: 'summer', icon: '☀' },
  { id: 'autumn', icon: '🍂' },
].map(season => ({ ...season, ...SEASON_COPY[season.id] }));

// 每种雪晶只画一根冰枝，旋转六次，避免不同设备把雪花字符显示成彩色表情。
const ICE_BRANCHES = [
  'M0 0V-14M-4-11 0-7 4-11',
  'M0 0V-14M-3-13 0-10 3-13M-4-8 0-5 4-8',
  'M0 0-3-7 0-14 3-7Z',
  'M0 0V-14M-3-5 0-8 3-5M-2-12H2',
];

function snowCrystal(shape) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '-16 -16 32 32');
  for (let angle = 0; angle < 360; angle += 60) {
    const branch = document.createElementNS(ns, 'path');
    branch.setAttribute('d', ICE_BRANCHES[shape]);
    branch.setAttribute('transform', `rotate(${angle})`);
    svg.append(branch);
  }
  return svg;
}

export function seasonAt(now) {
  return SEASONS[seasonIndex(now)];
}

export function createSeasons(scene) {
  const badge = document.querySelector('#season-badge');
  const name = badge.querySelector('#season-name');
  const icon = badge.querySelector('#season-icon');
  const weather = badge.querySelector('#season-weather');
  const layer = scene.querySelector('#season-weather-layer');
  let timer;
  let clockOffset = 0;
  let override = null;
  let current;

  function makeWeather(season) {
    const count = season === 'winter' ? 46 : season === 'spring' ? 18 : 0;
    return Array.from({ length: count }, (_, index) => {
      const speck = document.createElement('i');
      // 给雪花错开的初始高度和速度，切到冬天时不用等第一场雪慢慢落下来。
      speck.style.setProperty('--x', `${(index * 37 + 5) % 101}%`);
      if (season === 'winter') {
        speck.className = 'season-flake';
        const duration = 8 + (index * 13 % 14);
        speck.style.setProperty('--fall-time', `${duration}s`);
        speck.style.setProperty('--fall-delay', `${-duration * ((index * 21 % 47) / 47)}s`);
        const crystal = index % 3 === 0;
        if (crystal) {
          speck.append(snowCrystal(index % ICE_BRANCHES.length));
          speck.style.setProperty('--spin', index % 2 ? '-240deg' : '300deg');
        }
        speck.style.setProperty('--flake-size', `${crystal ? 12 + index % 10 : 2 + (index * 3 % 5)}px`);
        speck.style.setProperty('--rest-y', `${(index * 23 + 8) % 95}%`);
        speck.style.setProperty('--drift', `${(index % 2 ? -1 : 1) * (12 + index % 23)}px`);
      } else {
        speck.className = 'season-blossom';
        speck.textContent = index % 3 ? '✿' : '❀';
        speck.style.setProperty('--y', `${4 + (index * 7 % 10)}%`);
      }
      return speck;
    });
  }

  function apply(season) {
    if (season === current) return;
    current = season;
    scene.dataset.season = season.id;
    icon.textContent = season.icon;
    name.textContent = season.name;
    weather.textContent = season.weather;
    layer.replaceChildren(...makeWeather(season.id));
  }

  function update() {
    clearTimeout(timer);
    const now = Date.now() + clockOffset;
    apply(override ?? seasonAt(now));
    const toMidnight = DAY - (now + BEIJING_OFFSET) % DAY;
    timer = setTimeout(update, toMidnight + 50);
  }

  function setOverride(id) {
    override = SEASONS.find(season => season.id === id) ?? null;
    update();
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  update();
  function syncClock(serverTime) {
    if (!Number.isFinite(serverTime)) return;
    clockOffset = serverTime - Date.now();
    update();
  }
  return { current: () => current.id, setOverride, syncClock };
}
