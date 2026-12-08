import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
await page.addInitScript(() => {
  window.__gbr = {};
  const orig = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const stack = (new Error().stack || '').split('\n').slice(2, 4).join(' <- ').replace(/\s+/g, ' ');
    window.__gbr[stack] = (window.__gbr[stack] || 0) + 1;
    return orig.call(this);
  };
});
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(() => { window.__gbr = {}; });
await page.waitForTimeout(5000);
const stats = await page.evaluate(() => window.__gbr);
const total = Object.values(stats).reduce((a, b) => a + b, 0);
console.log(`5 秒内 getBoundingClientRect 调用 ${total} 次（每秒 ${(total / 5).toFixed(0)} 次）`);
Object.entries(stats).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([k, v]) => console.log(`  ${String(v).padStart(5)}  ${k.slice(0, 150)}`));
await browser.close();