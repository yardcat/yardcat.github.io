import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(4000);

// 拦截 CSSStyleDeclaration.setProperty / style 属性 setter，记录调用者
const report = await page.evaluate(async () => {
  const counters = new Map();
  const bump = key => {
    const cur = counters.get(key) ?? { n: 0 };
    cur.n += 1;
    counters.set(key, cur);
  };
  const stackTag = () => {
    const s = new Error().stack.split('\n');
    // 找到第一个 http:// 的栈帧
    const frame = s.find(l => l.includes('127.0.0.1:8123')) ?? s[3] ?? '';
    return frame.trim().replace(/^at\s+/, '').replace(/\(http:\/\/127\.0\.0\.1:8123/, '(').slice(0, 110);
  };

  // monkeypatch setProperty
  const proto = CSSStyleDeclaration.prototype;
  const origSet = proto.setProperty;
  proto.setProperty = function (...args) {
    bump('setProperty ' + stackTag());
    return origSet.apply(this, args);
  };
  const origRemove = proto.removeProperty;
  proto.removeProperty = function (...args) {
    bump('removeProperty ' + stackTag());
    return origRemove.apply(this, args);
  };

  await new Promise(r => setTimeout(r, 10000));
  proto.setProperty = origSet;
  proto.removeProperty = origRemove;
  return [...counters.entries()].map(([k, v]) => ({ k, n: v.n })).sort((a, b) => b.n - a.n).slice(0, 15);
});

console.log('10 秒内 style 写入最多的地方：');
for (const r of report) console.log(`  ${String(r.n).padStart(5)}x  ${r.k}`);

// 再看 class 变化
const cls = await page.evaluate(async () => {
  const counters = new Map();
  const obs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type !== 'attributes') continue;
      const el = m.target;
      const desc = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter(Boolean).slice(0, 2).join('.') : ''} [${m.attributeName}]`;
      counters.set(desc, (counters.get(desc) ?? 0) + 1);
    }
  });
  obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class', 'style', 'data-season', 'data-period'] });
  await new Promise(r => setTimeout(r, 10000));
  obs.disconnect();
  return [...counters.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
});
console.log('\n10 秒内属性突变最多的元素：');
for (const [k, n] of cls) console.log(`  ${String(n).padStart(5)}x  ${k}`);

await browser.close();