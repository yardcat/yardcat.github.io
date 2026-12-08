import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
for (const vp of [{ width: 390, height: 844, isMobile: true }, { width: 1280, height: 800 }, { width: 1280, height: 620 }]) {
  const context = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.isMobile ? 2 : 1, isMobile: !!vp.isMobile, hasTouch: !!vp.isMobile });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const s = document.getElementById('scene');
    const r = s.getBoundingClientRect();
    const de = document.documentElement;
    return {
      sceneTop: Math.round(r.top + window.scrollY),
      sceneH: Math.round(r.height),
      sceneW: Math.round(r.width),
      maxScroll: de.scrollHeight - de.clientHeight,
      docH: de.scrollHeight,
      clientH: de.clientHeight,
    };
  });
  // 滚到底后 scene 相对视口的位置
  const after = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const r = document.getElementById('scene').getBoundingClientRect();
      res({ top: Math.round(r.top), bottom: Math.round(r.bottom) });
    })));
  });
  await page.waitForTimeout(800);
  const off = await page.evaluate(() => document.documentElement.dataset.sceneOffscreen ?? null);
  console.log(JSON.stringify({ vp, info, scrolledScene: after, offscreen: off }));
  await context.close();
}
await browser.close();