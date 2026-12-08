import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);
await cdp.send('Performance.enable');
const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => x.name === 'TaskDuration').map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(26)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}
await sample('全开');
// 手动模拟「滚出视口」：直接写 dataset + 加 is-hidden（与 IntersectionObserver 回调等价）
await page.evaluate(() => {
  document.documentElement.dataset.sceneOffscreen = '1';
  document.getElementById('scene').classList.add('is-hidden');
});
await page.waitForTimeout(600);
await sample('模拟滚出视口');
await page.evaluate(() => {
  document.documentElement.dataset.sceneOffscreen = '';
  document.getElementById('scene').classList.remove('is-hidden');
});
await page.waitForTimeout(600);
await sample('恢复可见');
await browser.close();