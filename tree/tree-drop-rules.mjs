import { seasonIndex } from './season-schedule.mjs?v=1.0.0';

export const TREE_INGOT_ID = 'tree-ingot';
export const TREE_INGOT_PRICE = 50;
export const TREE_DROP_KINDS = { 'tree-gold': 'coin', 'tree-money': 'ingot' };

const MINUTE = 60_000;
const SLOT_MS = 15 * MINUTE;
const WINDOW_MS = 8 * MINUTE;
const SEASON_SPACING = [0, 4, 3, 1];

export function treeDropWindow(now) {
  const slot = Math.floor(now / SLOT_MS);
  const nextSlotAt = (slot + 1) * SLOT_MS;
  const spacing = SEASON_SPACING[seasonIndex(now)];
  if (!spacing || slot % spacing !== 0) return { at: null, nextAt: nextSlotAt };

  // 在时段内错开落地时间，使各设备看到同一次掉落。
  const at = slot * SLOT_MS + (1 + slot % 6) * MINUTE;
  if (now < at) return { at: null, nextAt: at };
  if (now >= at + WINDOW_MS) return { at: null, nextAt: nextSlotAt };
  return { at, nextAt: at + WINDOW_MS };
}
