export const HOUR = 3600000;
export const MINUTE = 60000;
export const VISIT_WINDOW = 5 * MINUTE;
export const SLOTS_PER_HOUR = HOUR / MINUTE;
export const LIU_GIFTS = ['liu-integrity', 'liu-peanut-cake', 'liu-fried-rice', 'liu-keyboard', 'liu-lamb-noodles'];

const VISITORS = [
  { id: 'wukong', gift: { id: 'peach', collection: 'goods' } },
  { id: 'daiyu' },
  { id: 'guanyu', gift: { id: 'old-coin', collection: 'items' }, cooldown: SLOTS_PER_HOUR },
  { id: 'gojo' },
  { id: 'naruto', gift: { id: 'ninja-ramen', collection: 'goods' } },
  { id: 'liu-suifeng', gifts: LIU_GIFTS },
];

export const GIFT_GOODS = VISITORS.filter(({ gift }) => gift?.collection === 'goods').map(({ gift }) => gift.id);
export const visitSlotAt = time => Math.floor(time / HOUR) * SLOTS_PER_HOUR;

export function visitForSlot(slot, claims = {}) {
  // 保留分钟序号，旧版领取记录仍可参与冷却判断。
  const { id, gift, gifts, cooldown = 1 } = VISITORS[Math.floor(slot / SLOTS_PER_HOUR) % VISITORS.length];
  const lastClaim = claims?.[id] ?? -Infinity;
  const claimed = lastClaim === slot;
  const at = slot * MINUTE;
  const visit = { id, slot, at, claimed, gift: null };
  if (!claimed && slot - lastClaim < cooldown) return visit;
  if (gifts) {
    // 由来访时段决定礼物，客户端预测、离线补记和重试使用同一个结果。
    const hash = Math.imul(slot ^ (slot >>> 16), 0x45d9f3b);
    const index = ((hash ^ (hash >>> 16)) >>> 0) % gifts.length;
    return { ...visit, gift: { id: gifts[index], collection: 'items' } };
  }
  return { ...visit, gift: gift ?? null };
}
