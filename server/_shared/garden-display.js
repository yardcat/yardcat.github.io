import { PAGE_DESCRIPTIONS } from '../../tree/garden-copy.mjs';

export const GARDEN_DISPLAY_KEY = 'garden-display';

// 标题和横幅的默认值与 tree/index.html 一致，让纯静态预览也有文案。
export const GARDEN_DISPLAY_FIELDS = [
  { id: 'welcomeBanner', label: '日常横幅', fallback: '谢谢沙沙宝贝', limit: 9 },
  { id: 'christmasGreeting', label: '圣诞横幅', fallback: '沙沙宝贝，圣诞快乐', limit: 12 },
  { id: 'pageTitle', label: '浏览器标题', fallback: '沙沙的后院', limit: 32 },
  { id: 'emptyChimes', label: '风铃空状态', fallback: PAGE_DESCRIPTIONS.emptyChimes, limit: 100 },
  { id: 'emptyTreasure', label: '宝箱空状态', fallback: PAGE_DESCRIPTIONS.emptyTreasure, limit: 100 },
  { id: 'shop', label: '小卖部说明', fallback: PAGE_DESCRIPTIONS.shop, limit: 100 },
];

export function displayOverrides(stored) {
  const display = {};
  for (const { id } of GARDEN_DISPLAY_FIELDS) {
    const text = stored?.[id];
    if (typeof text === 'string' && text.trim()) display[id] = text;
  }
  return display;
}
