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
  return +r.metrics.find(x => x.name === 'TaskDuration').value.toFixed(3);
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  console.log(`${label.padEnd(34)} +${(await pick() - a).toFixed(2)}s / ${ms / 1000}s`);
}

await sample('基线');

// A. 把三个画布降为 1x
await page.evaluate(() => {
  for (const id of ['fx-layer', 'leaf-layer', 'river-motion']) {
    const c = document.getElementById(id);
    const r = c.getBoundingClientRect();
    c.width = Math.round(r.width);
    c.height = Math.round(r.height);
  }
});
await sample('A: 画布降 1x');

// B. 再砍掉 canvas 尺寸写死后的重绘（改 CSS 让 fx-layer 不可见 → 循环仍跑但零填充）
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: '#fx-layer { display: none !important; }' });
await sample('B: 仅隐藏 fx 层');

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: '#leaf-layer { display: none !important; }' });
await sample('C: 仅隐藏 leaf 层');

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: '#river-motion { display: none !important; }' });
await sample('D: 仅隐藏 river 层');

await browser.close();