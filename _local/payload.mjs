import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
const reqs = new Map();
cdp.on('Network.responseReceived', e => {
  if (e.type === 'Image' || e.type === 'Script' || e.type === 'Stylesheet' || e.type === 'Font') {
    reqs.set(e.requestId, { url: e.response.url.split('/').pop().split('?')[0], type: e.type });
  }
});
cdp.on('Network.loadingFinished', e => {
  const r = reqs.get(e.requestId);
  if (r) r.bytes = e.encodedDataLength;
});
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(5000);
const all = [...reqs.values()].filter(r => r.bytes);
const total = all.reduce((a, r) => a + r.bytes, 0);
console.log(`请求 ${all.length} 个，合计 ${(total / 1024).toFixed(0)} KB\n`);
const byType = {};
for (const r of all) byType[r.type] = (byType[r.type] || 0) + r.bytes;
console.log('按类型:', Object.entries(byType).map(([k, v]) => `${k} ${(v / 1024).toFixed(0)}KB`).join('  '), '\n');
all.sort((a, b) => b.bytes - a.bytes).slice(0, 22).forEach(r => console.log(`${(r.bytes / 1024).toFixed(1).padStart(7)} KB  ${r.type.padEnd(10)} ${r.url}`));
await browser.close();