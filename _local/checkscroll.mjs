import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);

console.log('暂停前 dataset:', await page.evaluate(() => ({
  paused: document.documentElement.dataset.scenePaused ?? null,
  offscreen: document.documentElement.dataset.sceneOffscreen ?? null,
  scrollHeight: document.documentElement.scrollHeight,
  clientHeight: document.documentElement.clientHeight,
})));

// 滚到页面底部
await page.evaluate(() => window.scrollTo(0, 99999));
await page.waitForTimeout(1200);
console.log('滚到底后 dataset:', await page.evaluate(() => ({
  scrollY: window.scrollY,
  paused: document.documentElement.dataset.scenePaused ?? null,
  offscreen: document.documentElement.dataset.sceneOffscreen ?? null,
  sceneHidden: document.getElementById('scene').classList.contains('is-hidden'),
})));

// 测 rAF 帧率
const fps = await page.evaluate(async () => {
  const t = performance.now();
  let n = 0;
  await new Promise(res => {
    const step = () => { n += 1; if (performance.now() - t < 2000) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
  return Math.round(n / 2);
});
console.log('滚出视口后 fps:', fps);

await browser.close();