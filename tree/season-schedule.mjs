const DAY = 86400000;
export const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const CYCLE = 4 * WEEK;
// 北京时间 12 月 14 日是周一。切换周制时把前一天并入首个冬季。
const FIRST_MONDAY = Date.UTC(2026, 11, 13, 16);
const FIRST_SUNDAY = FIRST_MONDAY - DAY;
export const STOCKING_INTERVAL = DAY / 2;
export const STOCKING_REWARD = 50;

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
