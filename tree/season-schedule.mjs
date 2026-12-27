const DAY = 86400000;
export const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const CYCLE = 4 * WEEK;
// 北京时间 12 月 14 日是周一。切换周制时把前一天并入首个冬季。
const FIRST_MONDAY = Date.UTC(2026, 11, 13, 16);
const FIRST_SUNDAY = FIRST_MONDAY - DAY;
export const STOCKING_INTERVAL = DAY / 2;
export const STOCKING_REWARD = 50;

export const WEATHER_IDS = ['sunny', 'breeze', 'rain', 'storm', 'fog', 'rainbow', 'meteor', 'snow'];
const RAINY_WEATHERS = new Set(['rain', 'storm']);
// 冬季不下雨以雪为主，既贴合时令也避免干扰现有冬季农场的手动浇水测试。
const SEASON_WEATHER_TABLES = [
  [['snow', 48], ['sunny', 22], ['breeze', 10], ['fog', 10], ['meteor', 10]],
  [['sunny', 28], ['breeze', 22], ['rain', 28], ['fog', 8], ['rainbow', 7], ['meteor', 7]],
  [['sunny', 30], ['breeze', 14], ['rain', 24], ['storm', 14], ['rainbow', 10], ['meteor', 8]],
  [['sunny', 26], ['breeze', 28], ['rain', 22], ['fog', 12], ['rainbow', 5], ['meteor', 7]],
];

export const isRainyWeather = id => RAINY_WEATHERS.has(id);

// 按北京时间自然日确定性算出天气：零存储、免轮询、各端与服务端结果一致。
export function weatherIdAt(now) {
  if (christmasDay(now)) return 'snow';
  const day = Math.floor((now + BEIJING_OFFSET) / DAY);
  let h = Math.imul(day ^ 0x51ed270b, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  let roll = ((h ^ (h >>> 13)) >>> 0) % 100;
  const table = SEASON_WEATHER_TABLES[seasonIndex(now)];
  for (const [id, weight] of table) {
    if ((roll -= weight) < 0) return id;
  }
  return table[0][0];
}

export const isRainyAt = now => isRainyWeather(weatherIdAt(now));

// 布景和礼盒都按北京时间切日，平安夜与圣诞节各有一份礼物。
export function christmasDay(now) {
  const date = new Date(now + BEIJING_OFFSET);
  if (date.getUTCMonth() !== 11 || ![24, 25].includes(date.getUTCDate())) return null;
  return date.toISOString().slice(0, 10);
}

export function seasonIndex(now) {
  if (now >= FIRST_SUNDAY && now < FIRST_MONDAY) return 0;
  const week = Math.floor((now - FIRST_MONDAY) / WEEK);
  return ((week % 4) + 4) % 4;
}

// 只累计冬天经过的毫秒，跨季保留未领的袜子和未走完的 12 小时。
export function winterTime(now) {
  if (now < FIRST_MONDAY) return Math.max(0, now - FIRST_SUNDAY);
  const elapsed = now - FIRST_MONDAY;
  return DAY + Math.floor(elapsed / CYCLE) * WEEK + Math.min(WEEK, elapsed % CYCLE);
}

export function stockingCount(due, now) {
  if (!Number.isSafeInteger(due) || seasonIndex(now) !== 0) return 0;
  return Math.max(0, 1 + Math.floor((winterTime(now) - due) / STOCKING_INTERVAL));
}
