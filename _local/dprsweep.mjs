import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

// 通过覆盖 devicePixelRatio，模拟「真实屏幕 2x 但画布按 n 倍绘制」
async function run(fakeDpr) {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  if (fakeDpr !== null) {
    await page.addInitScript(d => {
      Object.defineProperty(window, 'devicePixelRatio', { get: () => d, configurable: true });
    }, fakeDpr);
  }
  const cdp = await context.newCDPSession(page);
  await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(3500);
  await cdp.send('Performance.enable');
  const pick = async () => {
    const r = await cdp.send('Performance.getMetrics');
    return Object.fromEntries(r.metrics.filter(x => x.name === 'TaskDuration').map(x => [x.name, +x.value.toFixed(3)]));
  };
  const canvases = await page.evaluate(() => ['fx-layer', 'river-motion', 'leaf-layer'].map(id => {
    const c = document.getElementById(id);
    return `${id} ${c.width}x${c.height}`;
  }));
  const a = await pick();
  await page.waitForTimeout(8000);
  const b = await pick();
  const t = b.TaskDuration - a.TaskDuration;
  console.log(`DPR ${String(fakeDpr ?? '真实2').padEnd(8)} Task +${t.toFixed(2)}s / 8s   ${canvases.join('  ')}`);
  await context.close();
  await browser.close();
  return t;
}

const t2 = await run(null);
const t15 = await run(1.5);
const t125 = await run(1.25);
const t1 = await run(1);
console.log(`\n相对 1.5x：1.25x ${((t125 / t15 - 1) * 100).toFixed(0)}%   1.0x ${((t1 / t15 - 1) * 100).toFixed(0)}%`);