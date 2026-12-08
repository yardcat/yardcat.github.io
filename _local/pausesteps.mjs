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
async function sample(label, ms = 6000) {
  const a = await task();
  await page.waitForTimeout(ms);
  const b = await task();
  console.log(`${label.padEnd(34)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}

await sample('① 基线');
await page.evaluate(() => { document.documentElement.dataset.sceneOffscreen = '1'; });
await page.waitForTimeout(400);
await sample('② 仅 sceneOffscreen');
await page.evaluate(() => { document.documentElement.dataset.scenePaused = '1'; document.id = document.id; });
await page.waitForTimeout(400);
await sample('③ + scenePaused');
await page.evaluate(() => { document.getElementById('scene').classList.add('is-hidden'); });
await page.waitForTimeout(400);
await sample('④ + is-hidden（暂停 CSS 动画）');
await page.evaluate(() => { document.dispatchEvent(new Event('garden:pause')); });
await page.waitForTimeout(400);
await sample('⑤ + garden:pause 事件');
await page.addStyleTag({ content: '.scene *, .scene *::before, .scene *::after { animation: none !important; }' });
await page.waitForTimeout(400);
await sample('⑥ 换成 animation:none');
await browser.close();