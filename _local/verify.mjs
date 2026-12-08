import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return +r.metrics.find(x => x.name === 'TaskDuration').value.toFixed(3);
};
const a = await pick();
await page.waitForTimeout(12000);
console.log(`手机视口 12 秒 Task: +${(await pick() - a).toFixed(2)}s`);

console.log('画布:', await page.evaluate(() => ['fx-layer','leaf-layer','river-motion'].map(id => {
  const c = document.getElementById(id); const r = c.getBoundingClientRect();
  return `${id} ${c.width}x${c.height} (css ${Math.round(r.width)}x${Math.round(r.height)}, ratio ${(c.width / r.width).toFixed(2)})`;
})));

await browser.close();