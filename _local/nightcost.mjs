import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');
const task = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await task();
  await page.waitForTimeout(ms);
  const b = await task();
  console.log(`${label.padEnd(24)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}

const period = await page.evaluate(() => document.getElementById('scene').dataset.period);
console.log('当前时段:', period);
await sample('当前时段');

// 切到夜晚（星星全部亮起来）
await page.evaluate(() => {
  const s = document.getElementById('scene');
  s.dataset.period = 'night';
});
await page.waitForTimeout(1200);
await sample('夜晚（46 颗星在闪）');

// 夜晚但压掉星星动画
await page.addStyleTag({ content: '.star { animation: none !important; }' });
await sample('夜晚 · 停星星闪烁');

await browser.close();