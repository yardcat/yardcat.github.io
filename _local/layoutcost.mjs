import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'LayoutCount', 'LayoutDuration', 'RecalcStyleCount'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};
async function sample(label, ms = 8000) {
  const a = await pick();
  await page.waitForTimeout(ms);
  const b = await pick();
  const d = k => (b[k] - a[k]).toFixed(2);
  console.log(`${label.padEnd(28)} Task +${d('TaskDuration')}s  Layout ${b.LayoutCount - a.LayoutCount}  LayoutT +${d('LayoutDuration')}s  Style ${b.RecalcStyleCount - a.RecalcStyleCount}`);
}

// 找出每个动画动的是哪个属性 + 目标尺寸，用来判断哪个最贵
const anims = await page.evaluate(() => document.getAnimations().map(a => {
  const el = a.effect?.target;
  const props = new Set();
  for (const f of (a.effect?.getKeyframes?.() || [])) {
    for (const k of Object.keys(f)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) props.add(k);
  }
  const r = el?.getBoundingClientRect?.();
  return { name: a.animationName || '(waapi)', props: [...props], area: r ? Math.round(r.width * r.height) : 0, cls: (el?.className?.baseVal ?? el?.className ?? '').toString().slice(0, 40) };
}));
const layoutAnims = anims.filter(a => a.props.some(p => ['left', 'bottom', 'top', 'right', 'width', 'height', 'margin', 'backgroundPositionX', 'backgroundPositionY'].includes(p)));
console.log('会触发重排/重绘的动画:', layoutAnims.length);
for (const a of layoutAnims) console.log(`  ${a.name} [${a.props}] ${a.cls} 面积${a.area}`);

await sample('基线 · 全开');

// 单独停掉 shasha 的 WAAPI（left/bottom）
await page.evaluate(() => {
  window.__paused = document.getAnimations().filter(a => {
    const p = new Set();
    for (const f of (a.effect?.getKeyframes?.() || [])) for (const k of Object.keys(f)) p.add(k);
    return p.has('left') || p.has('bottom');
  });
  window.__paused.forEach(a => a.pause());
});
await page.waitForTimeout(300);
await sample('停 left/bottom 动画');
await page.evaluate(() => window.__paused.forEach(a => a.play()));
await page.waitForTimeout(300);

// 单独停掉星星（opacity+scale 的量最大一批）
await page.addStyleTag({ content: '.star { animation: none !important; }' });
await sample('停星星 twinkle');

await browser.close();