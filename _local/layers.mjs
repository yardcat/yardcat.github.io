import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 12000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  console.log(`${label.padEnd(30)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s  Script +${(b.ScriptDuration - a.ScriptDuration).toFixed(2)}s  Style +${(b.RecalcStyleDuration - a.RecalcStyleDuration).toFixed(2)}s`);
}

await sample('基线');

for (const id of ['river-motion', 'leaf-layer', 'fx-layer']) {
  await page.evaluate(i => { const el = document.getElementById(i); if (el) el.remove(); }, id);
  await page.waitForTimeout(500);
  await sample(`移除 #${id}`);
}

await page.evaluate(() => {
  document.querySelectorAll('.mountains, .yard-scenery, .river, .sky-city, .stars, .mist').forEach(el => el.remove());
});
await page.waitForTimeout(500);
await sample('再移除全部 SVG 场景层');

await page.addStyleTag({ content: '.scene *, .scene *::before, .scene *::after { animation: none !important; }' });
await page.waitForTimeout(500);
await sample('再停全部 CSS 动画');

await browser.close();