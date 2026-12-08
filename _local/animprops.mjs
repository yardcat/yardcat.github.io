import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
// 先订阅再导航，才能捕获全部动画启动事件
await cdp.send('Animation.enable');
const seen = new Map();
cdp.on('Animation.animationStarted', e => {
  const a = e.animation;
  const key = `${a.name || '(unnamed)'} | ${a.source?.backendNodeId ?? '?'}`;
  seen.set(key, a);
});
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);

// 用 getAnimations 直接问浏览器：哪些动画在跑、动的是哪个属性
const list = await page.evaluate(() => {
  return document.getAnimations().map(a => {
    const el = a.effect?.target;
    const kf = a.effect?.getKeyframes?.() || [];
    const props = new Set();
    for (const f of kf) for (const k of Object.keys(f)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) props.add(k);
    const cs = el ? getComputedStyle(el) : null;
    return {
      name: a.animationName || a.transitionProperty || '(unknown)',
      playState: a.playState,
      tag: el ? el.tagName.toLowerCase() : '?',
      cls: el ? (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 46) : '',
      props: [...props],
      willChange: cs ? cs.willChange : '',
      iterations: a.effect?.getTiming?.().iterations,
    };
  });
});
console.log('动画总数:', list.length);
const running = list.filter(a => a.playState === 'running');
console.log('运行中:', running.length);
const byProp = {};
for (const a of running) {
  for (const p of a.props) {
    byProp[p] = byProp[p] || [];
    byProp[p].push(`${a.name}(${a.tag}.${a.cls})`);
  }
}
for (const [p, arr] of Object.entries(byProp).sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n[${p}] ${arr.length} 个:`);
  console.log('  ' + [...new Set(arr)].join('\n  '));
}
await browser.close();