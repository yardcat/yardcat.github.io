import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const url = process.argv[2] ?? 'http://127.0.0.1:8123/tree/';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const imgs = [];
page.on('response', async res => {
  if (res.request().resourceType() !== 'image') return;
  const b = await res.body().catch(() => null);
  imgs.push({ url: res.url(), size: b?.length ?? 0, at: Date.now() });
});
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
console.log('images loaded at first paint:');
for (const i of imgs) console.log(`  ${(i.size / 1024).toFixed(1).padStart(7)} KB  +${i.at - t0}ms  ${i.url.replace('http://127.0.0.1:8123', '')}`);

// 分段 long task
const taskLog = await page.evaluate(async () => {
  const buckets = {};
  const entries = [];
  const obs = new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      const t = Math.round(e.startTime);
      const bucket = Math.floor(t / 5000) * 5;
      buckets[`${bucket}-${bucket + 5}s`] = (buckets[`${bucket}-${bucket + 5}s`] ?? 0) + Math.round(e.duration);
      entries.push({ t, d: Math.round(e.duration), name: e.name });
    }
  });
  obs.observe({ entryTypes: ['longtask'] });
  await new Promise(r => setTimeout(r, 20000));
  obs.disconnect();
  return { buckets, top: entries.sort((a, b) => b.d - a.d).slice(0, 10), count: entries.length };
});
console.log('\nlong task 分桶:', JSON.stringify(taskLog.buckets));
console.log('最长的几个:', JSON.stringify(taskLog.top));

// 各动画循环是否还在跑：统计 5 秒内 canvas 重绘次数（用 rAF 计数近似不行，改测 CPU）
const effects = await page.evaluate(async () => {
  const probe = async () => {
    const t = performance.now();
    let n = 0;
    await new Promise(res => {
      const step = () => { n += 1; if (performance.now() - t < 2000) requestAnimationFrame(step); else res(); };
      requestAnimationFrame(step);
    });
    return Math.round(n / 2);
  };
  const before = await probe();
  document.documentElement.dataset.scenePaused = '1';
  document.dispatchEvent(new Event('garden:pause'));
  const paused = await probe();
  document.documentElement.dataset.scenePaused = '';
  document.dispatchEvent(new Event('garden:pause'));
  const resumed = await probe();
  return { before, paused, resumed };
});
console.log('fps 可见:', effects.before, ' 暂停后:', effects.paused, ' 恢复后:', effects.resumed);

await browser.close();