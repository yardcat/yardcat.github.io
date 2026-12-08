import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const bad = [];
page.on('response', r => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().split('/').pop()}`); });
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);

const check = await page.evaluate(async () => {
  const urls = [
    './animals.webp?v=2', './treasure-atlas.webp?v=2',
    './shasha-frames/walk.webp?v=3', './shasha-frames/dance.webp?v=3', './shasha-frames/sing.webp?v=3',
  ];
  const out = [];
  for (const u of urls) {
    const img = new Image();
    const ok = await new Promise(res => {
      img.onload = () => res(true);
      img.onerror = () => res(false);
      img.src = u;
      setTimeout(() => res(false), 8000);
    });
    out.push({ u, ok, w: img.naturalWidth, h: img.naturalHeight });
  }
  // 动物图集是否真的渲染出来（背景图加载成功）
  const petSprite = document.querySelector('.pet .pet-sprite');
  const bg = petSprite ? getComputedStyle(petSprite).backgroundImage : '';
  return { out, bg: bg.slice(0, 90) };
});
console.log('素材加载:');
check.out.forEach(r => console.log(`  ${r.ok ? 'OK  ' : '失败'} ${r.u}  ${r.w}x${r.h}`));
console.log('\n宠物精灵背景:', check.bg);
console.log('HTTP 错误:', bad.filter(b => !b.startsWith('501')).length ? bad : '无');
await page.screenshot({ path: '_local/cmp/after-compress.png' });
await browser.close();