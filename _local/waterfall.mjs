import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });

const rows = await page.evaluate(() => performance.getEntriesByType('resource').map(e => ({
  name: e.name.replace('http://127.0.0.1:8123/tree/', ''),
  start: Math.round(e.startTime),
  dur: Math.round(e.duration),
  type: e.initiatorType,
})).sort((a, b) => a.start - b.start));
console.log('start(ms)  dur(ms)  type        name');
for (const r of rows) console.log(`${String(r.start).padStart(7)}  ${String(r.dur).padStart(6)}  ${r.type.padEnd(10)}  ${r.name}`);

await browser.close();