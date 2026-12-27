// 购买、装备和抛竿都沿用共享宝箱；这里只保留本次打开的分类和购买份数。
import { BAITS, BAIT_BY_ID, BAIT_PACKS, RARITY_META, RODS, ROD_BY_ID, fishWeight } from './fishing-rules.mjs?v=1.1.0';

const BAIT_ART = {
  dough: `<path d="M8 33Q21 19 40 34L31 42H16Z" fill="#b77532"/>
    <circle cx="16" cy="29" r="11" fill="#e7a54a"/><circle cx="32" cy="29" r="10" fill="#f4bc60"/>
    <circle cx="25" cy="18" r="12" fill="#f9ce7a"/><path d="M17 17q2-6 8-7M10 29l3-3m17 1 4-1" stroke="#fff2bb" stroke-width="3"/>
    <path d="M19 21h1m7-5h1m-4 8h1M14 34h1m20-3h1" stroke="#bd7636" stroke-width="2.5"/>`,
  worm: `<path d="M10 36C6 19 39 32 37 17S7 6 13 19s28 5 24 19" fill="none" stroke="#9e392c" stroke-width="10"/>
    <path d="M10 34C6 17 39 30 37 15S7 4 13 17s28 5 24 19" fill="none" stroke="#f17e62" stroke-width="6"/>
    <path d="M12 11l5 3m4-7 1 5m9-4-1 4m5 4 5 1M9 28l5 3m19 2 6-3" stroke="#ffd0a0" stroke-width="2"/>`,
  corn: `<path d="M6 39Q20 43 37 17L22 28Z" fill="#46833b"/>
    <g transform="rotate(34 24 24)" fill="#f6bd2f" stroke="#b57615" stroke-width="1.4">
    <rect x="14" y="4" width="20" height="36" rx="10"/>
    <path d="M15 13h18M14 22h20M15 31h18M21 5v34M28 5v34"/>
    <path d="M16 17h2m4-9h2m-1 9h2m-8 9h1m5-1h2" stroke="#fff5a3" stroke-width="3"/></g>
    <path d="M6 39Q1 24 12 14Q10 27 17 31Q22 28 35 29Q22 42 6 39" fill="#71a64b"/>`,
  shrimp: `<path d="M39 14C30 3 10 5 7 20S18 43 28 34C11 34 12 16 25 20L30 24Z" fill="#fc8858" stroke="#bb472b" stroke-width="1.7"/>
    <path d="M24 35q9-12 14-4l-4 3 6 6q-9 3-16-5" fill="#eb5c43"/>
    <path d="m10 15 7 5m1-11 3 9M7 24l8 1m12-14 7 2M32 16Q50 23 40 27" stroke="#ffdeb1" stroke-width="2"/>
    <circle cx="29" cy="14" r="2.3" fill="#482a1d"/><path d="m37 3 1.5 4L43 9l-4.5 1.5L37 15l-2-4.5L31 9l4-2Z" fill="#ffcc40"/>`,
};

function gearIcon(item) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'fish-gear-art');
  // 只从规则表取固定颜色，竿和线轮与河面上的配色一致。
  if (item.colors) {
    const [grip, shaft, shine] = item.colors;
    svg.innerHTML = `<path d="M9 36Q29 6 42 6L12 38Z" fill="${shaft}" stroke="${grip}" stroke-width="1.5"/>
      <path d="M14 29 38 8" stroke="${shine}" stroke-width="2"/>
      <path d="M6 41 16 29" stroke="${grip}" stroke-width="7"/>
      <path d="m9 33 5 4m-8 0 4 4" stroke="${shine}" stroke-width="2"/>
      <circle cx="22" cy="32" r="7" fill="${shaft}" stroke="${grip}" stroke-width="2"/>
      <circle cx="22" cy="32" r="3.4" fill="${shine}"/>
      <path d="M42 6v25a4 4 0 0 1-8 0l1-3" stroke="currentColor" stroke-width="1.6" fill="none"/>`;
  } else {
    svg.innerHTML = BAIT_ART[item.id];
  }
  return svg;
}

function baitEffect(bait, { pool, weather }) {
  if (!bait.rarity) return '通用鱼饵，所有鱼种按原有概率出现。';
  const rarity = RARITY_META[bait.rarity].name;
  const targets = pool.filter(fish => fish.rarity === bait.rarity);
  if (!targets.length) return `${rarity}鱼权重 ×${bait.multiplier}，当前水域没有这类鱼。`;
  // 权重翻倍并不等于概率翻倍，分母也要按同一份鱼池重新计算。
  function chance(scent) {
    const sum = list => list.reduce((n, fish) => n + fishWeight(fish, weather, scent), 0);
    return (sum(targets) * 100 / sum(pool)).toFixed(1) + '%';
  }
  return `${rarity}鱼权重 ×${bait.multiplier}，当前占比 ${chance(BAITS[0])} → ${chance(bait)}`;
}

function rodEffect(rod) {
  return `捕获框 ${Math.round(rod.radius * 200)}% · 扬竿 ${rod.biteMs / 1000} 秒 · 跑鱼每秒掉 ${Math.round(rod.loss * 100)}%`;
}

export function createFishingGear({ el, btn, switchPane, run }) {
  let category = 'bait';
  let qty = BAIT_PACKS[0];
  const strip = el('div', 'fish-gear-strip');
  const baitButton = btn('', () => open('bait'), 'fish-gear-slot');
  const rodButton = btn('', () => open('rod'), 'fish-gear-slot');
  strip.append(baitButton, rodButton);
  let previous;

  function open(next) {
    category = next;
    switchPane('gear');
  }

  function update(data, cast, enabled) {
    const bait = BAIT_BY_ID.get(cast?.baitId ?? data.baitId) ?? BAITS[0];
    const rod = ROD_BY_ID.get(cast?.rodId ?? data.rodId) ?? RODS[0];
    const stock = data.baits?.[bait.id] ?? 0;
    const rest = Object.values(data.baits ?? {}).reduce((sum, n) => sum + n, 0);
    const key = `${bait.id}/${stock}/${rest}/${rod.id}/${enabled}`;
    if (key === previous) return;
    previous = key;
    baitButton.disabled = rodButton.disabled = !enabled;
    const label = stock || cast ? bait.name : rest ? '另有鱼饵' : '鱼饵用完';
    baitButton.replaceChildren(gearIcon(bait), el('span', '', label), el('b', '', `×${cast ? stock : stock || rest}`));
    baitButton.classList.toggle('is-empty', !stock && !cast);
    baitButton.setAttribute('aria-label', `鱼饵，${bait.name}剩余 ${stock} 份，每竿消耗一份。打开钓具铺`);
    rodButton.replaceChildren(gearIcon(rod), el('span', '', rod.name));
    rodButton.setAttribute('aria-label', `当前鱼竿，${rod.name}。打开钓具铺`);
  }

  function render(body, data, coins, env) {
    const head = el('div', 'fish-stats fish-gear-head');
    head.append(btn('‹ 返回垂钓', () => switchPane('cast'), 'fish-secondary'),
      el('strong', '', '钓具铺'), el('span', '', `${coins} 沙币`));
    const tabs = el('div', 'fish-filters fish-gear-tabs');
    const packs = el('div', 'fish-packs');
    const list = el('div', 'fish-gear-list');
    const note = el('p', 'fish-note');
    function draw() {
      const buyingBait = category === 'bait';
      for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.type === category));
      for (const pack of packs.querySelectorAll('button')) pack.setAttribute('aria-pressed', String(Number(pack.value) === qty));
      packs.hidden = !buyingBait;
      note.textContent = buyingBait ? '买后自动装饵。每次抛竿用 1 份，提前收竿或跑鱼也会消耗。'
        : '鱼竿买一次就永久拥有，购买后自动装备，随时可以切换。';
      list.replaceChildren();
      for (const item of buyingBait ? BAITS : RODS) {
        const stock = data.baits?.[item.id] ?? 0;
        const owned = buyingBait ? stock > 0 : data.rods?.includes(item.id);
        const active = owned && item.id === (buyingBait ? data.baitId : data.rodId);
        const row = el('div', 'fish-gear-row');
        if (active) row.classList.add('is-equipped');
        const info = el('div', 'fish-gear-info');
        const name = el('strong', '', item.name);
        if (active) name.append(el('span', 'fish-equipped', '使用中'));
        const price = buyingBait ? `${item.price} 沙币 / 份 · 库存 ${stock} 份`
          : !item.price ? '初始鱼竿' : owned ? '永久拥有' : `${item.price} 沙币 · 永久`;
        info.append(name, el('small', '', price));
        const actions = el('div', 'fish-gear-actions');
        if (owned && !active) {
          const equip = btn('换用', () => run({ op: `equip-${category}`, id: item.id }), 'fish-secondary');
          equip.setAttribute('aria-label', `换用${item.name}`);
          actions.append(equip);
        }
        if (buyingBait || !owned) {
          const cost = item.price * (buyingBait ? qty : 1);
          const buy = btn(coins < cost ? `差 ${cost - coins} 币` : `买 · ${cost} 币`,
            () => run(buyingBait ? { op: 'buy-bait', id: item.id, qty } : { op: 'buy-rod', id: item.id }), 'growth-action');
          buy.disabled = coins < cost;
          buy.setAttribute('aria-label', `购买${buyingBait ? qty + ' 份' : ''}${item.name}，${cost} 沙币`);
          actions.append(buy);
        }
        row.append(gearIcon(item), info, actions,
          el('small', 'fish-gear-effect', buyingBait ? baitEffect(item, env) : rodEffect(item)));
        list.append(row);
      }
    }
    for (const [type, label] of [['bait', '鱼饵'], ['rod', '鱼竿']]) {
      const tab = btn(label, () => { category = type; draw(); }, 'fish-secondary');
      tab.dataset.type = type;
      tabs.append(tab);
    }
    packs.append(el('span', '', '每次购买'));
    for (const n of BAIT_PACKS) {
      const pack = btn(`${n} 份`, () => { qty = n; draw(); }, 'fish-secondary');
      pack.value = n;
      packs.append(pack);
    }
    draw();
    body.append(head, tabs, note, packs, list);
  }

  return { strip, open, update, render };
}
