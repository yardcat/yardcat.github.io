export const HOUR = 3600000;
export const MINUTE = 60000;
export const VISIT_WINDOW = 5 * MINUTE;
export const SLOTS_PER_HOUR = HOUR / MINUTE;
export const LIU_GIFTS = ['liu-integrity', 'liu-peanut-cake', 'liu-fried-rice', 'liu-keyboard', 'liu-lamb-noodles'];

const VISITORS = ['wukong', 'daiyu', 'guanyu', 'gojo', 'naruto', 'liu-suifeng'];
// 已入库和待领取的旧礼物仍可使用，不再依赖当前送礼名单。
export const GIFT_GOODS = ['peach', 'ninja-ramen'];
export const visitSlotAt = time => Math.floor(time / HOUR) * SLOTS_PER_HOUR;

export function visitForSlot(slot, claims = {}) {
  const id = VISITORS[Math.floor(slot / SLOTS_PER_HOUR) % VISITORS.length];
  const visit = { id, slot, at: slot * MINUTE, claimed: claims?.[id] === slot, gift: null };
  if (id !== 'liu-suifeng') return visit;
  // 由来访时段决定礼物，客户端预测、离线补记和重试使用同一个结果。
  const hash = Math.imul(slot ^ (slot >>> 16), 0x45d9f3b);
  const index = ((hash ^ (hash >>> 16)) >>> 0) % LIU_GIFTS.length;
  return { ...visit, gift: { id: LIU_GIFTS[index], collection: 'items' } };
}
