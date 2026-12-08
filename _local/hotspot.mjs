import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);

await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
await page.waitForTimeout(6000);
const { profile } = await cdp.send('Profiler.stop');

// 把采样按 nodeId 累计 selfTime
const byId = new Map();
for (const n of profile.nodes) byId.set(n.id, n);
const self = new Map();
for (const n of profile.nodes) {
  const f = n.callFrame;
  const key = `${f.functionName || '(anon)'} @ ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}`;
  self.set(key, (self.get(key) || 0) + (n.hitCount || 0));
}
const total = [...self.values()].reduce((a, b) => a + b, 0);
console.log(`总采样 ${total} 次`);
[...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22).forEach(([k, v]) => {
  console.log(`${((v / total) * 100).toFixed(1).padStart(5)}%  ${v.toString().padStart(5)}  ${k}`);
});
await browser.close();