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
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  const d = k => (b[k] - a[k]).toFixed(2);
  console.log(`${label.padEnd(24)} Task +${d('TaskDuration')}s  Script +${d('ScriptDuration')}s  Style +${d('RecalcStyleDuration')}s  Layout +${d('LayoutDuration')}s`);
}

await sample('全开');
// 只停 CSS 动画，不停 JS
await page.evaluate(() => document.getElementById('scene').classList.add('is-hidden'));
await page.waitForTimeout(600);
await sample('只停 CSS 动画');
await page.evaluate(() => document.getElementById('scene').classList.remove('is-hidden'));
await page.waitForTimeout(600);

// 只停 JS 循环，不停 CSS
await page.evaluate(() => { document.documentElement.dataset.sceneOffscreen = '1'; });
await page.waitForTimeout(600);
await sample('只停 JS 循环');
await page.evaluate(() => { document.documentElement.dataset.sceneOffscreen = ''; });
await page.waitForTimeout(600);

// 两者都停
await page.evaluate(() => {
  document.documentElement.dataset.sceneOffscreen = '1';
  document.getElementById('scene').classList.add('is-hidden');
});
await page.waitForTimeout(600);
await sample('两者都停');
await browser.close();