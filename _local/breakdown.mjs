import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'RecalcStyleCount', 'LayoutCount'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};

async function sample(label, ms = 15000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(28)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s  Style ${(b.RecalcStyleDuration - a.RecalcStyleDuration).toFixed(2)}s/${Math.round(b.RecalcStyleCount - a.RecalcStyleCount)}次  Layout ${(b.LayoutDuration - a.LayoutDuration).toFixed(2)}s/${Math.round(b.LayoutCount - a.LayoutCount)}次  Script ${(b.ScriptDuration - a.ScriptDuration).toFixed(2)}s`);
}

await sample('① 原样');

// 只停 CSS 动画
await page.addStyleTag({ content: '.scene, .scene * { animation-play-state: paused !important; }' });
await sample('② 仅停 CSS 动画');
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(4000);

// 只停 JS 循环（模拟 scenePaused）
await page.evaluate(() => {
  document.documentElement.dataset.scenePaused = '1';
  document.dispatchEvent(new Event('garden:pause'));
});
await sample('③ 仅停 JS 循环');
await page.evaluate(() => {
  document.documentElement.dataset.scenePaused = '';
  document.dispatchEvent(new Event('garden:pause'));
});

// 停掉星空生成的那些小元素动画（逐个排查）
await page.evaluate(() => {
  const hide = ids => ids.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  hide(['stars', 'fx-layer', 'river-motion', 'leaf-layer']);
});
await sample('④ 停 canvas 层+星空');

await browser.close();