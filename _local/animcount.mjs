import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });  // 不开 --disable-gpu，看带合成加速时的开销
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);
await cdp.send('Performance.enable');
const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration', 'LayoutCount'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(22)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s  Script +${(b.ScriptDuration - a.ScriptDuration).toFixed(2)}s  Layout ${b.LayoutCount - a.LayoutCount}`);
}
await sample('GPU 默认 · 全开');
await page.evaluate(() => document.getElementById('scene').classList.add('is-hidden'));
await page.waitForTimeout(500);
await sample('GPU 默认 · 停动画');
await page.evaluate(() => document.getElementById('scene').classList.remove('is-hidden'));

// 统计同时在跑的动画及其目标
await cdp.send('Animation.enable');
const anims = [];
cdp.on('Animation.animationStarted', e => anims.push(e.animation));
await page.waitForTimeout(1200);
await cdp.send('Animation.disable');
const rows = [];
for (const a of anims) {
  const name = a.name || '(unnamed)';
  let target = '';
  try {
    const { result } = await cdp.send('Runtime.evaluate', { expression: '1' });
    target = result.type;
  } catch { /* ignore */ }
  rows.push(name);
}
const counts = {};
for (const n of rows) counts[n] = (counts[n] || 0) + 1;
console.log('运行中的 CSS 动画总数:', rows.length);
console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v}x ${k}`).join('\n'));
await browser.close();