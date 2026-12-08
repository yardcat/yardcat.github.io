import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const results = [];
for (let round = 0; round < 3; round += 1) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  // 4G 模拟
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(2500);
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const res = performance.getEntriesByType('resource');
    const bytes = res.reduce((a, r) => a + (r.encodedBodySize || 0), 0);
    return {
      fcp: fcp ? Math.round(fcp.startTime) : null,
      dcl: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      requests: res.length + 1,
      kb: Math.round(bytes / 1024),
    };
  });
  results.push(timing);
  console.log(`第 ${round + 1} 轮:`, JSON.stringify(timing));
  await context.close();
}
const avg = k => (results.reduce((a, r) => a + r[k], 0) / results.length).toFixed(0);
console.log(`\n4G + 4x CPU 降速平均值: FCP ${avg('fcp')}ms  DCL ${avg('dcl')}ms  load ${avg('load')}ms  ${avg('requests')} 请求 / ${avg('kb')} KB`);
await browser.close();