// 首屏性能测量：4G 模拟下统计资源体积、请求数、FCP/DCL/load，以及 30 秒 CPU 占用。
import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const url = process.argv[2] ?? 'http://127.0.0.1:8123/tree/';
const label = process.argv[3] ?? '';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const requests = new Map();
page.on('response', async res => {
  const req = res.request();
  try {
    const body = await res.body().catch(() => null);
    const size = body ? body.length : 0;
    requests.set(res.url(), { type: req.resourceType(), status: res.status(), size, url: res.url() });
  } catch { /* ignore */ }
});

const t0 = Date.now();
await page.goto(url, { waitUntil: 'load', timeout: 90000 }).catch(e => console.error('goto:', e.message));
const loadMs = Date.now() - t0;

const metrics = await page.evaluate(() => {
  const paint = performance.getEntriesByType('paint').map(p => [p.name, Math.round(p.startTime)]);
  const nav = performance.getEntriesByType('navigation')[0];
  return {
    paint,
    dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
    load: nav ? Math.round(nav.loadEventEnd) : null,
    resources: performance.getEntriesByType('resource').length,
  };
});

// 空闲 6 秒后统计 20 秒内的脚本时长 + 布局重绘
const cpu = await page.evaluate(async () => {
  const start = performance.now();
  let script = 0, layout = 0, style = 0;
  const obs = new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      script += e.duration;
    }
  });
  try { obs.observe({ entryTypes: ['longtask'] }); } catch { /* ignore */ }
  await new Promise(r => setTimeout(r, 20000));
  obs.disconnect();
  const frames = await new Promise(resolve => {
    let n = 0;
    const begin = performance.now();
    const tick = () => { n += 1; if (performance.now() - begin < 3000) requestAnimationFrame(tick); else resolve(n); };
    requestAnimationFrame(tick);
  });
  return { longTaskMs: Math.round(script), windowMs: Math.round(performance.now() - start), fps3s: Math.round(frames / 3) };
});

const list = [...requests.values()];
const total = list.reduce((s, r) => s + r.size, 0);
const byType = {};
for (const r of list) {
  byType[r.type] = byType[r.type] ?? { n: 0, size: 0 };
  byType[r.type].n += 1;
  byType[r.type].size += r.size;
}

console.log(`\n===== ${label || url} =====`);
console.log('paint:', JSON.stringify(metrics.paint));
console.log(`DCL ${metrics.dcl}ms  load ${metrics.load}ms  goto ${loadMs}ms`);
console.log(`请求 ${list.length} 个 / 传输 ${(total / 1024).toFixed(0)} KB`);
for (const [k, v] of Object.entries(byType).sort((a, b) => b[1].size - a[1].size)) {
  console.log(`  ${k.padEnd(10)} ${String(v.n).padStart(3)} 个  ${(v.size / 1024).toFixed(0).padStart(6)} KB`);
}
console.log(`空闲 20s 长任务累计 ${cpu.longTaskMs}ms，空闲 3s 平均帧率 ${cpu.fps3s}fps`);
console.log('--- TOP 15 资源 ---');
for (const r of list.sort((a, b) => b.size - a.size).slice(0, 15)) {
  console.log(`  ${(r.size / 1024).toFixed(1).padStart(7)} KB  ${r.type.padEnd(9)} ${r.url.replace('http://127.0.0.1:8123', '')}`);
}
const nonOk = list.filter(r => r.status >= 400);
if (nonOk.length) console.log('--- 非 200 ---\n' + nonOk.map(r => `  ${r.status} ${r.url}`).join('\n'));

await browser.close();