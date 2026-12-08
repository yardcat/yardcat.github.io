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
  return Object.fromEntries(r.metrics.filter(x => x.name === 'TaskDuration').map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await task();
  await page.waitForTimeout(ms);
  const b = await task();
  console.log(`${label.padEnd(30)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s / ${ms / 1000}s`);
}
await sample('① 全开');

// 逐个把 canvas 从渲染树里摘掉（display:none 会让 rAF 里的 draw 变空操作但不改 resize 逻辑）
for (const id of ['fx-layer', 'leaf-layer', 'river-motion', 'ginkgo-tree']) {
  await page.evaluate(i => { document.getElementById(i).style.visibility = 'hidden'; }, id);
  await sample(`② 隐藏 ${id}`);
  await page.evaluate(i => { document.getElementById(i).style.visibility = ''; }, id);
}

// 把三张画布的 CSS 尺寸缩小一半（填充率降 75%），看 fill rate 到底多重要
await page.addStyleTag({ content: '#fx-layer, #leaf-layer { transform: scale(.5); transform-origin: 0 0; }' });
await sample('② 两张全屏画布缩半');
await browser.close();