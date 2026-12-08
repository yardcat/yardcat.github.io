import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
// 手机视口：面板竖排在场景下面，页面可滚动
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 12000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(30)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}

console.log('页面高度:', await page.evaluate(() => ({ scroll: document.documentElement.scrollHeight, client: document.documentElement.clientHeight })));
await sample('场景在视口内');

await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(1500);
console.log('滚到底后:', await page.evaluate(() => ({
  y: Math.round(window.scrollY),
  offscreen: document.documentElement.dataset.sceneOffscreen ?? null,
  hidden: document.getElementById('scene').classList.contains('is-hidden'),
})));
await sample('场景滚出视口');

await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(1500);
console.log('回到顶部:', await page.evaluate(() => ({
  offscreen: document.documentElement.dataset.sceneOffscreen ?? null,
  hidden: document.getElementById('scene').classList.contains('is-hidden'),
})));
await sample('回到场景内');

await browser.close();