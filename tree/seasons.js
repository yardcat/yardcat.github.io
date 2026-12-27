import { BEIJING_OFFSET, WEATHER_IDS, christmasDay, isRainyWeather, seasonIndex, weatherIdAt } from './season-schedule.mjs?v=1.2.0';
import { SEASON_COPY, WEATHER_COPY } from './garden-copy.mjs?v=1.10.0';
import { snowCrystal } from './snow-art.js?v=1.0.0';
const DAY = 24 * 60 * 60 * 1000;
const SEASONS = [
  { id: 'winter', icon: '❄' },
  { id: 'spring', icon: '✿' },
  { id: 'summer', icon: '☀' },
  { id: 'autumn', icon: '🍂' },
].map(season => ({ ...season, ...SEASON_COPY[season.id] }));
const WEATHER_ICONS = {
  sunny: '☀',
  breeze: '🍃',
  rain: '🌧',
  storm: '⛈',
  fog: '🌫',
  rainbow: '🌈',
  meteor: '☄',
  snow: '❄',
};

export function seasonAt(now) {
  return SEASONS[seasonIndex(now)];
}

export function createSeasons(scene, frame, { onWeatherClick } = {}) {
  const weatherBadge = document.querySelector('#weather-badge');
  const weatherBadgeIcon = weatherBadge?.querySelector('.weather-badge-icon');
  const weatherBadgeText = weatherBadge?.querySelector('.weather-badge-text');
  const weatherBadgeDot = weatherBadge?.querySelector('.weather-badge-dot');
  const layer = scene.querySelector('#season-weather-layer');
  let timer;
  let clockOffset = 0;
  let override = null;
  let weatherOverride = null;
  let current;
  let currentWeather;
  let actualWeather;

  function makeSnow(mobile) {
    const count = mobile ? 28 : 44;
    return Array.from({ length: count }, (_, index) => {
      const speck = document.createElement('i');
      // 给雪花错开的初始高度和速度，切到冬天时不用等第一场雪慢慢落下来。
      speck.style.setProperty('--x', `${(index * 37 + 5) % 101}%`);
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
      return speck;
    });
  }

  function makeRain(mobile, storm) {
    const count = storm ? (mobile ? 42 : 64) : (mobile ? 28 : 44);
    const nodes = Array.from({ length: count }, (_, index) => {
      const drop = document.createElement('i');
      const near = index % 4 === 0;
      drop.className = `season-rain${near ? ' is-near' : ''}${storm ? ' is-storm' : ''}`;
      drop.style.setProperty('--x', `${(index * 29 + 3) % 104 - 2}%`);
      drop.style.setProperty('--rest-y', `${(index * 19 + 4) % 92}%`);
      const duration = storm
        ? (near ? 0.56 + (index % 4) * 0.06 : 0.8 + (index % 5) * 0.08)
        : (near ? 0.85 + (index % 4) * 0.08 : 1.2 + (index % 5) * 0.12);
      drop.style.setProperty('--rain-time', `${duration.toFixed(2)}s`);
      drop.style.setProperty('--rain-delay', `${(-duration * ((index * 17 % 41) / 41)).toFixed(2)}s`);
      drop.style.setProperty('--rain-len', `${near ? (storm ? 30 : 24) : (storm ? 20 : 16)}px`);
      return drop;
    });
    if (storm) {
      const flash = document.createElement('i');
      flash.className = 'season-lightning';
      nodes.push(flash);
    }
    return nodes;
  }

  function makeBreeze(mobile) {
    const count = mobile ? 8 : 12;
    return Array.from({ length: count }, (_, index) => {
      const gust = document.createElement('i');
      gust.className = 'season-breeze';
      gust.style.setProperty('--y', `${10 + (index * 17) % 62}%`);
      gust.style.setProperty('--breeze-time', `${(5.5 + (index % 4) * 1.4).toFixed(1)}s`);
      gust.style.setProperty('--breeze-delay', `${(-index * 0.9).toFixed(1)}s`);
      gust.style.setProperty('--breeze-size', `${(38 + (index % 3) * 18)}px`);
      return gust;
    });
  }

  function makeMeteors(mobile) {
    const count = mobile ? 5 : 7;
    return Array.from({ length: count }, (_, index) => {
      const streak = document.createElement('i');
      streak.className = 'season-meteor';
      streak.style.setProperty('--x', `${16 + (index * 19) % 74}%`);
      streak.style.setProperty('--y', `${4 + (index * 9) % 24}%`);
      const duration = 5.4 + (index % 4) * 1.7;
      streak.style.setProperty('--meteor-time', `${duration.toFixed(1)}s`);
      streak.style.setProperty('--meteor-delay', `${(-duration * ((index * 13 % 29) / 29)).toFixed(2)}s`);
      return streak;
    });
  }

  function makeWeather(seasonId, weatherId, snow) {
    const mobile = matchMedia('(max-width: 950px) and (pointer: coarse)').matches;
    const nodes = [];
    // 春季非雪天保留河岸边原有花瓣点缀。
    if (!snow && seasonId === 'spring') {
      const count = mobile ? 12 : 18;
      for (let index = 0; index < count; index += 1) {
        const speck = document.createElement('i');
        speck.className = 'season-blossom';
        speck.textContent = index % 3 ? '✿' : '❀';
        speck.style.setProperty('--x', `${(index * 37 + 5) % 101}%`);
        speck.style.setProperty('--y', `${4 + (index * 7 % 10)}%`);
        nodes.push(speck);
      }
    }
    if (weatherId === 'snow') nodes.push(...makeSnow(mobile));
    else if (weatherId === 'rain' || weatherId === 'storm') nodes.push(...makeRain(mobile, weatherId === 'storm'));
    else if (weatherId === 'breeze') nodes.push(...makeBreeze(mobile));
    else if (weatherId === 'rainbow') {
      const arc = document.createElement('i');
      arc.className = 'season-rainbow';
      nodes.push(arc);
    } else if (weatherId === 'meteor') nodes.push(...makeMeteors(mobile));
    return nodes;
  }

  function updateBadge(season, weatherId) {
    if (!weatherBadge) return;
    const info = WEATHER_COPY[weatherId] ?? WEATHER_COPY.sunny;
    const rainy = isRainyWeather(weatherId);
    const preview = Boolean(override || weatherOverride);
    if (weatherBadgeIcon) weatherBadgeIcon.textContent = WEATHER_ICONS[weatherId] ?? '☀';
    if (weatherBadgeText) weatherBadgeText.textContent = `${season.name} · ${info.name}${preview ? '（预览）' : ''}`;
    if (weatherBadgeDot) weatherBadgeDot.hidden = !rainy;
    weatherBadge.dataset.weather = weatherId;
    weatherBadge.setAttribute(
      'aria-label',
      `${season.name}，${info.name}。${info.desc}${info.effect ? ` ${info.effect}` : ''}${preview ? ' 当前为调试预览。' : ''}`,
    );
  }

  function apply(season, weatherId, realId, day) {
    if (frame.getAttribute('data-christmas') !== day) {
      if (day) frame.dataset.christmas = day;
      else frame.removeAttribute('data-christmas');
    }
    // 圣诞节可能正逢游戏里的春天。积雪是布景，河面结冰、探索和袜子仍看原来的季节。
    const snow = Boolean(day) || season.id === 'winter';
    actualWeather = realId;
    const keyChanged = season !== current || weatherId !== currentWeather || scene.hasAttribute('data-snow') !== snow;
    if (!keyChanged) {
      updateBadge(season, weatherId);
      return;
    }
    scene.toggleAttribute('data-snow', snow);
    if (current !== season) scene.dataset.season = season.id;
    scene.dataset.weather = weatherId;
    current = season;
    currentWeather = weatherId;
    updateBadge(season, weatherId);
    layer.replaceChildren(...makeWeather(season.id, weatherId, snow));
  }

  function update() {
    clearTimeout(timer);
    const now = Date.now() + clockOffset;
    const realSeason = seasonAt(now);
    const realId = weatherIdAt(now);
    const day = christmasDay(now);
    const season = override ?? realSeason;
    // 手动切换四季预览时默认展示该季常见天气；若单独指定天气预览则以指定为准。
    const fallbackBySeason = season.id === 'winter' ? 'snow' : realId === 'snow' ? 'sunny' : realId;
    const weatherId = weatherOverride ?? (override ? fallbackBySeason : realId);
    apply(season, weatherId, realId, day);
    const toMidnight = DAY - (now + BEIJING_OFFSET) % DAY;
    timer = setTimeout(update, toMidnight + 50);
  }

  function setOverride(id) {
    override = SEASONS.find(season => season.id === id) ?? null;
    update();
  }

  function setWeatherOverride(id) {
    weatherOverride = WEATHER_IDS.includes(id) ? id : null;
    update();
  }

  weatherBadge?.addEventListener('click', () => {
    const info = WEATHER_COPY[currentWeather] ?? WEATHER_COPY.sunny;
    const realInfo = WEATHER_COPY[actualWeather] ?? WEATHER_COPY.sunny;
    const parts = [`${current.name} · ${info.name}：${info.desc}`];
    if (weatherOverride) parts.push(`调试预览中，真实今日为${realInfo.name}，菜圃仍按真实天气结算。`);
    else if (info.effect) parts.push(info.effect);
    onWeatherClick?.(parts.join(' '));
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  update();
  function syncClock(serverTime) {
    if (!Number.isFinite(serverTime)) return;
    clockOffset = serverTime - Date.now();
    update();
  }
  return {
    current: () => current.id,
    weather: () => currentWeather,
    realWeather: () => actualWeather,
    isWeatherOverridden: () => Boolean(weatherOverride),
    setOverride,
    setWeatherOverride,
    syncClock,
  };
}
