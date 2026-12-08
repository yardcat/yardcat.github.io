import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);
await page.waitForTimeout(12000);

const state = await page.evaluate(() => {
  const pets = [...document.querySelectorAll('.pet')];
  return {
    petCount: pets.length,
    // 动物是否在动：比较两次 translate
    translates: pets.map(p => p.style.translate),
    butterflies: document.querySelectorAll('.butterfly').length,
    butterflyTransforms: [...document.querySelectorAll('.butterfly')].map(b => b.style.transform),
    errors: 0,
  };
});
const before = state.translates;
await page.waitForTimeout(2500);
const after = await page.evaluate(() => [...document.querySelectorAll('.pet')].map(p => p.style.translate));
const moved = before.filter((t, i) => t !== after[i]).length;
console.log('动物数量:', state.petCount, ' 2.5秒内位置变化的:', moved);
console.log('蝴蝶数量:', state.butterflies);
console.log('蝴蝶 transform:', state.butterflyTransforms.slice(0, 2));
console.log('JS 报错:', errors.length ? errors.slice(0, 5) : '无');
await browser.close();