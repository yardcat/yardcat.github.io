import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);

const m = () => cdp.send('Performance.getMetrics');
await cdp.send('Performance.enable');
const pick = r => Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount', 'JSHeapUsedSize'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));

const a = pick(await m());
await page.waitForTimeout(30000);
const b = pick(await m());

console.log('空闲 30 秒增量（未节流的真实耗时）：');
for (const k of Object.keys(a)) {
  const d = b[k] - a[k];
  const unit = k.endsWith('Duration') ? 's' : '';
  console.log(`  ${k.padEnd(20)} +${d.toFixed(3)}${unit}`);
}

// 再测「场景滚出视口」后的占用
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(1500);
const c = pick(await m());
await page.waitForTimeout(30000);
const d = pick(await m());
console.log('\n场景滚出视口后 30 秒增量：');
for (const k of Object.keys(c)) {
  console.log(`  ${k.padEnd(20)} +${(d[k] - c[k]).toFixed(3)}`);
}

await browser.close();