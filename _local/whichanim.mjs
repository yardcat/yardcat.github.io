import { chromium } from 'file:///C:/Users/5518/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';

const groups = [
  ['星空 #stars i', '.star'],
  ['云 .cloud', '.cloud'],
  ['雾 .mist', '.mist'],
  ['烟囱烟 .cabin-smoke', '.cabin-smoke'],
  ['春风筝', '.spring-kite, .spring-kite-sail, .spring-kite-tail i'],
  ['飞机航线', '.sky-flyby-track, .sky-flyby-track::before'],
  ['动物 .pet-sprite 系', '.pet-sprite, .pet-inner'],
  ['沙沙 .shasha-walker 系', '.shasha-walker, .shasha-walk-sway, .shasha-walk-sprite'],
  ['火堆余烬', '.campfire-embers i, .campfire-flames'],
  ['风铃摆动', '.tree-chime, .chime-bell, .chime-striker'],
  ['季节飘落', '.season-flake'],
  ['呼吸光晕', '.rays, .sun, .moon'],
];

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto('http://127.0.0.1:8123/tree/', { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(3500);
await cdp.send('Performance.enable');

const pick = async () => {
  const r = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(r.metrics.filter(x => ['TaskDuration', 'RecalcStyleDuration'].includes(x.name)).map(x => [x.name, +x.value.toFixed(3)]));
};

let base = await pick();
await page.waitForTimeout(10000);
let now = await pick();
const baseTask = now.TaskDuration - base.TaskDuration;
console.log(`基线 10 秒 Task ${baseTask.toFixed(2)}s\n`);

for (const [label, sel] of groups) {
  await page.evaluate(s => {
    const st = document.getElementById('kill') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'kill' }));
    st.textContent = `${s} { animation: none !important; }`;
  }, sel);
  await page.waitForTimeout(700);
  const a = await pick();
  await page.waitForTimeout(6000);
  const b = await pick();
  console.log(`${label.padEnd(26)} Task +${(b.TaskDuration - a.TaskDuration).toFixed(2)}s (6s)`);
  await page.evaluate(() => document.getElementById('kill')?.remove());
  await page.waitForTimeout(300);
}

await browser.close();