import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3000);

// 给每个 requestAnimationFrame 回调打点，统计谁最耗时
const result = await page.evaluate(async () => {
  const stats = new Map();
  const origRaf = window.requestAnimationFrame;
  const stackOf = () => {
    const e = new Error().stack.split('\n').slice(2, 6).map(s => s.trim()).join(' | ');
    return e;
  };
  const wrap = cb => function (ts) {
    const t0 = performance.now();
    try { return cb.call(this, ts); } finally {
      const d = performance.now() - t0;
      const key = stackOf();
      const cur = stats.get(key) ?? { n: 0, total: 0, max: 0 };
      cur.n += 1; cur.total += d; cur.max = Math.max(cur.max, d);
      stats.set(key, cur);
    }
  };
  window.requestAnimationFrame = cb => origRaf(wrap(cb));
  // 已注册的循环下一帧会继续调用 window.requestAnimationFrame，能捕捉到
  await new Promise(r => setTimeout(r, 6000));
  window.requestAnimationFrame = origRaf;
  return [...stats.entries()]
    .map(([k, v]) => ({ k, n: v.n, avg: +(v.total / v.n).toFixed(2), max: +v.max.toFixed(1), total: +v.total.toFixed(0) }))
    .sort((a, b) => b.total - a.total).slice(0, 12);
});
console.log('rAF 回调耗时排行（6 秒）:');
for (const r of result) console.log(`  total ${String(r.total).padStart(5)}ms  n=${String(r.n).padStart(4)}  avg ${String(r.avg).padStart(6)}ms  max ${String(r.max).padStart(5)}ms\n      ${r.k.slice(0, 210)}`);

await browser.close();