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

export function createSeasons(scene, frame, { onWeatherClick, onRainChange, onNewYearChange } = {}) {
  const weatherBadge = document.querySelector('#weather-badge');
  const weatherBadgeIcon = weatherBadge?.querySelector('.weather-badge-icon');
  const weatherBadgeText = weatherBadge?.querySelector('.weather-badge-text');
  const weatherBadgeDot = weatherBadge?.querySelector('.weather-badge-dot');
  const skyLayer = scene.querySelector('.season-sky');
  const waterLayer = scene.querySelector('.season-water');
  const fieldLayer = scene.querySelector('.season-field');
  const layer = scene.querySelector('#season-weather-layer');
  let timer;
  let clockOffset;
  let newYear = false;
  let override = null;
  let weatherOverride = null;
  let current;
  let currentWeather;
  let actualWeather;

  function makeSnow(mobile) {
    const count = mobile ? 42 : 66;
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
      speck.style.setProperty('--fall-delay', `${(-duration * ((index * 29 % 67) / 67)).toFixed(2)}s`);
      // 远处落在近岸，中景落在脚边，只有靠近镜头的雪片飞出画幅。
      const landing = depth === 'far' ? 47 + index * 13 % 16 : 63 + index * 11 % 34;
      speck.style.setProperty('--landing', `${landing}cqh`);
      const crystal = depth === 'mid' && index % 4 === 0;
      if (crystal) {
        // 筛选雪晶后再编号，避免每次取到同一根冰枝和同一个旋转方向。
        const shape = index / 4;
        speck.append(snowCrystal(shape));
        speck.style.setProperty('--spin', shape % 2 ? '-180deg' : '360deg');
      }
      const size = depth === 'near'
        ? 8 + index % 7
        : depth === 'mid'
          ? (crystal ? 12 + index % 5 : 4 + index % 4)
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

  function makeNearRain(storm) {
    // 只让镜头前的虚焦雨丝穿过画幅，院内的雨由画布按实际落点截断。
    const count = storm ? 22 : 12;
    const nodes = Array.from({ length: count }, (_, index) => {
      const drop = document.createElement('i');
      drop.className = 'season-rain';
      drop.style.setProperty('--x', `${(index + .5) * 118 / count}%`);
      drop.style.setProperty('--rest-y', `${(index * 19 + 4) % 92}%`);
      const duration = (storm ? .48 : .72) + (index * 5 % 7) * .045;
      drop.style.setProperty('--rain-time', `${duration.toFixed(2)}s`);
      drop.style.setProperty('--rain-delay', `${(-duration * ((index * 17 % 41) / 41)).toFixed(2)}s`);
      drop.style.setProperty('--rain-len', `${(storm ? 28 : 18) + index % 5 * 3}px`);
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
    const count = mobile ? 6 : 9;
    return Array.from({ length: count }, (_, index) => {
      const gust = document.createElement('i');
      gust.className = 'season-breeze';
      gust.style.setProperty('--y', `${15 + (index * 19) % 62}%`);
      gust.style.setProperty('--rest-x', `${5 + (index * 31) % 82}%`);
      const duration = 7 + (index % 4) * 1.35;
      gust.style.setProperty('--breeze-time', `${duration}s`);
      gust.style.setProperty('--breeze-delay', `${-duration * (index + .5) / count}s`);
      gust.style.setProperty('--breeze-size', `${55 + (index % 3) * 18}px`);
      return gust;
    });
  }

  function makeMeteors(mobile) {
    const count = mobile ? 7 : 10;
    return Array.from({ length: count }, (_, index) => {
      const streak = document.createElement('i');
      streak.className = 'season-meteor';
      streak.style.setProperty('--x', `${14 + (42 + index * 31) % 83}%`);
      streak.style.setProperty('--y', `${6 + (index * 13) % 36}%`);
      streak.style.setProperty('--run', `${13 + (index * 7) % 11}cqw`);
      streak.style.setProperty('--starlight', ['#fff3c3', '#ceecff', '#e9daff'][index % 3]);
      const duration = 6.5 + (index % 5) * 1.27;
      streak.style.setProperty('--meteor-time', `${duration.toFixed(1)}s`);
      streak.style.setProperty('--meteor-delay', `${(-duration * ((index * 13 + 2) % 29) / 29).toFixed(2)}s`);
      return streak;
    });
  }

  function renderWeather(seasonId, weatherId, snow) {
    const mobile = matchMedia('(max-width: 950px) and (pointer: coarse)').matches;
    const near = [];
    const field = [];
    const meteors = weatherId === 'meteor' ? makeMeteors(mobile) : [];
    // 春天只在地上撒几簇落瓣，立起的野花由草地按景深排布。
    if (!snow && seasonId === 'spring') {
      const count = mobile ? 12 : 18;
      for (let index = 0; index < count; index += 1) {
        const speck = document.createElement('i');
        speck.className = 'season-blossom';
        speck.style.setProperty('--x', `${(index * 37 + 5) % 101}%`);
        speck.style.setProperty('--y', `${4 + (index * 7 % 10)}%`);
        field.push(speck);
      }
    }
    if (weatherId === 'snow') {
      for (const flake of makeSnow(mobile)) {
        (flake.classList.contains('is-near') ? near : field).push(flake);
      }
    } else if (isRainyWeather(weatherId)) near.push(...makeNearRain(weatherId === 'storm'));
    else if (weatherId === 'breeze') field.push(...makeBreeze(mobile));
    // 同一颗流星和它的水光共用位置、时长和相位，随弹窗一起暂停。
    skyLayer.replaceChildren(...meteors);
    waterLayer.replaceChildren(...meteors.map(streak => streak.cloneNode(false)));
    fieldLayer.replaceChildren(...field);
    layer.replaceChildren(...near);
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
    const previousRain = isRainyWeather(currentWeather) ? currentWeather : null;
    const rain = isRainyWeather(weatherId) ? weatherId : null;
    scene.toggleAttribute('data-snow', snow);
    if (current !== season) scene.dataset.season = season.id;
    scene.dataset.weather = weatherId;
    current = season;
    currentWeather = weatherId;
    updateBadge(season, weatherId);
    renderWeather(season.id, weatherId, snow);
    if (rain !== previousRain) onRainChange?.(rain);
  }

  function update() {
    clearTimeout(timer);
    const now = Date.now() + (clockOffset ?? 0);
    const realSeason = seasonAt(now);
    const realId = weatherIdAt(now);
    const day = christmasDay(now);
    const season = override ?? realSeason;
    // 手动切换四季预览时默认展示该季常见天气；若单独指定天气预览则以指定为准。
    const fallbackBySeason = season.id === 'winter' ? 'snow' : realId === 'snow' ? 'sunny' : realId;
    const weatherId = weatherOverride ?? (override ? fallbackBySeason : realId);
    apply(season, weatherId, realId, day);
    // 校时、切回页面和天气预览都会走这里，只有跨过元旦边界才切换烟花秀。
    const beijing = new Date(now + BEIJING_OFFSET);
    const isNewYear = beijing.getUTCMonth() === 0 && beijing.getUTCDate() === 1;
    // 首屏先等宝箱校时，以免设备时钟有偏差时误播。断网时仍能按本机推算的北京时间看烟花。
    if (isNewYear && clockOffset === undefined) {
      timer = setTimeout(() => {
        clockOffset = 0;
        update();
      }, 1500);
      return;
    }
    if (newYear !== isNewYear) {
      newYear = isNewYear;
      onNewYearChange?.(newYear);
    }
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
