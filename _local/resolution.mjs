import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return +r.metrics.find(x => x.name === 'TaskDuration').value.toFixed(3);
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  console.log(`${label.padEnd(36)} +${(await pick() - a).toFixed(2)}s / ${ms / 1000}s`);
}

async function reload() {
  await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(3500);
}

// 1x
await reload();
await page.evaluate(() => { for (const id of ['fx-layer','leaf-layer','river-motion']) { const c = document.getElementById(id); const r = c.getBoundingClientRect(); c.width = Math.round(r.width); c.height = Math.round(r.height * 0.75); } });
await sample('1x 全画布');

// 1.5x
await reload();
await page.evaluate(() => { for (const id of ['fx-layer','leaf-layer','river-motion']) { const c = document.getElementById(id); const r = c.getBoundingClientRect(); c.width = Math.round(r.width * 1.5); c.height = Math.round(r.height * 1.5); } });
await sample('1.5x 全画布');

// 只降 fx + leaf，river 保 2x（河面最显眼）
await reload();
await page.evaluate(() => { for (const id of ['fx-layer','leaf-layer']) { const c = document.getElementById(id); const r = c.getBoundingClientRect(); c.width = Math.round(r.width); c.height = Math.round(r.height); } });
await sample('fx/leaf 1x，river 2x');

// 1x + 20fps（用 CSS 无法限流，改为隐藏 fx 层测 20fps 上限参考）
await reload();
await page.evaluate(() => { for (const id of ['fx-layer','leaf-layer','river-motion']) { const c = document.getElementById(id); const r = c.getBoundingClientRect(); c.width = Math.round(r.width); c.height = Math.round(r.height); } });
await page.addStyleTag({ content: '.cloud, .mist, .star, .spring-kite, .sky-flyby { animation-duration: 0s !important; animation: none !important; }' });
await sample('1x + 停远景 CSS 动画');

await browser.close();