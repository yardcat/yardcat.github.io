const DAY = 24 * 60 * 60 * 1000;
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
// 以北京时间 2026-12-05 的冬天为轮换起点。
const FIRST_DAY = Date.UTC(2026, 11, 5) / DAY;
const SEASONS = [
  { id: 'winter', name: '冬天', icon: '❄', weather: '落雪 · 河面结冰' },
  { id: 'spring', name: '春天', icon: '✿', weather: '春风 · 河岸开花' },
  { id: 'summer', name: '夏天', icon: '☀', weather: '晴暖 · 水波闪亮' },
  { id: 'autumn', name: '秋天', icon: '🍂', weather: '清秋 · 银杏泛金' },
];

export function seasonAt(now) {
  const day = Math.floor((now + BEIJING_OFFSET) / DAY) - FIRST_DAY;
  return SEASONS[((day % SEASONS.length) + SEASONS.length) % SEASONS.length];
}

export function createSeasons(scene) {
  const badge = scene.querySelector('#season-badge');
  const name = badge.querySelector('#season-name');
  const icon = badge.querySelector('#season-icon');
  const weather = badge.querySelector('#season-weather');
  const layer = scene.querySelector('#season-weather-layer');
  let timer;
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
        speck.style.setProperty('--flake-size', `${2 + (index * 3 % 5)}px`);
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
    const now = Date.now();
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
  return { current: () => current.id, setOverride };
}
