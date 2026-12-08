import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
await page.addInitScript(() => {
  // 包一层 rAF，记录每个回调的调用栈首行，统计谁在跑
  window.__rafStats = {};
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => orig(t => {
    const stack = (new Error().stack || '').split('\n')[2] || '?';
    const key = stack.replace(/^.*?at\s+/, '').slice(0, 70);
    window.__rafStats[key] = (window.__rafStats[key] || 0) + 1;
    cb(t);
  });
});
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);
await cdp.send('Performance.enable');
const task = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => x.name === 'TaskDuration').map(x => [x.name, +x.value.toFixed(3)]));
};

await page.evaluate(() => { window.__rafStats = {}; });
let a = await task();
await page.waitForTimeout(5000);
let b = await task();
console.log(`全开 Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / 5s`);
console.log('rAF 调用次数 Top8:');
const s1 = await page.evaluate(() => window.__rafStats);
Object.entries(s1).sort((x, y) => y[1] - x[1]).slice(0, 8).forEach(([k, v]) => console.log(`  ${v}  ${k}`));

// 全部暂停
await page.evaluate(() => {
  document.documentElement.dataset.scenePaused = '1';
  document.documentElement.dataset.sceneOffscreen = '1';
  document.getElementById('scene').classList.add('is-hidden');
  document.dispatchEvent(new Event('garden:pause'));
  window.__rafStats = {};
});
await page.waitForTimeout(800);
a = await task();
await page.waitForTimeout(5000);
b = await task();
console.log(`\n全部暂停 Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / 5s`);
console.log('仍在跑的 rAF Top8:');
const s2 = await page.evaluate(() => window.__rafStats);
Object.entries(s2).sort((x, y) => y[1] - x[1]).slice(0, 8).forEach(([k, v]) => console.log(`  ${v}  ${k}`));
await browser.close();