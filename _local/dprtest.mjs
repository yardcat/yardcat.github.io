import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'RecalcStyleDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(34)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}

console.log('canvas 实际像素尺寸（dpr=2）:');
console.log(await page.evaluate(() => ['fx-layer', 'river-motion', 'leaf-layer', 'firework-layer'].map(id => {
  const c = document.getElementById(id);
  return `${id}: ${c.width}x${c.height} css ${Math.round(c.getBoundingClientRect().width)}x${Math.round(c.getBoundingClientRect().height)}`;
})));

await sample('当前（全 dpr=2）');
await sample('当前（重复一次核对）');

// 把 fx / leaf 画布降到 1x
await page.evaluate(() => {
  for (const id of ['fx-layer', 'leaf-layer']) {
    const c = document.getElementById(id);
    const r = c.getBoundingClientRect();
    c.width = Math.round(r.width);
    c.height = Math.round(r.height);
  }
});
await page.waitForTimeout(800);
await sample('fx/leaf 降到 1x 后');

await browser.close();