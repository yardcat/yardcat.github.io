import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(36)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s`);
}

console.log('画布尺寸:', await page.evaluate(() => ['fx-layer', 'river-motion', 'leaf-layer', 'ginkgo-tree'].map(id => {
  const c = document.getElementById(id);
  const r = c.getBoundingClientRect();
  return `${id} ${c.width}x${c.height} css ${Math.round(r.width)}x${Math.round(r.height)}`;
})));

await sample('全开');

// 停 JS 循环
await page.evaluate(() => { document.documentElement.dataset.scenePaused = '1'; document.dispatchEvent(new Event('garden:pause')); });
await sample('停 JS 循环（CSS 动画仍在）');
await page.evaluate(() => { document.documentElement.dataset.scenePaused = ''; document.dispatchEvent(new Event('garden:pause')); });

// 停 CSS 动画
await page.addStyleTag({ content: '.scene *, .scene *::before, .scene *::after { animation: none !important; }' });
await sample('停 CSS 动画（JS 循环仍在）');

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(3500);

// 两者都停
await page.evaluate(() => { document.documentElement.dataset.scenePaused = '1'; document.dispatchEvent(new Event('garden:pause')); });
await page.addStyleTag({ content: '.scene *, .scene *::before, .scene *::after { animation: none !important; }' });
await sample('两者都停（理论下界）');

await browser.close();