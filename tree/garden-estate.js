import { ESTATE_COPY, TREASURE_COPY } from './garden-copy.mjs?v=1.7.2';
import {
  DECOR, MERCHANT_ROTATE_MS, UPGRADES, WHEEL_COST, WHEEL_REFRESH_COST, WHEEL_ROTATE_MS,
  merchantOffers, merchantSlot, upgradeCost, upgradeSpeed, wheelPrizes, wheelSlot,
} from './estate-rules.mjs?v=1.0.2';

// 小院装饰的内联 SVG（viewBox 底部即落地点，和菜圃、牧场同一套绘本画风）。
// 路灯、石灯笼和喷泉的暖光层由 CSS 的 --night 控制，入夜才亮。
const DECOR_SVG = {
  'street-lamp': `<svg viewBox="0 0 44 100" aria-hidden="true">
    <ellipse cx="18" cy="97" rx="11" ry="2.6" fill="#3c4a3f" opacity=".22"/>
    <rect x="15" y="36" width="4.4" height="60" rx="2" fill="#3f4f55"/>
    <path d="M17 38q0-12 12-12h5" fill="none" stroke="#3f4f55" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M29 21h13l3 10H26Z" fill="#37464c"/>
    <rect x="28" y="31" width="14" height="7" rx="2" fill="#ffe6a0" class="estate-glow"/>
    <circle cx="35" cy="36" r="8" fill="#ffe08a" opacity=".4" class="estate-glow"/>
    <rect x="12" y="88" width="10" height="9" rx="2.4" fill="#55675c"/>
  </svg>`,
  'stone-lantern': `<svg viewBox="0 0 60 100" aria-hidden="true">
    <ellipse cx="30" cy="96" rx="21" ry="4" fill="#3c4a3f" opacity=".22"/>
    <path d="M15 96h30l-4-9H19Z" fill="#96a191"/>
    <rect x="24" y="62" width="12" height="27" fill="#a7b1a0"/>
    <path d="M11 62h38l-5-9H16Z" fill="#8a9686"/>
    <rect x="16" y="40" width="28" height="22" rx="3" fill="#b3bdab"/>
    <rect x="23" y="46" width="14" height="12" rx="2" fill="#ffdf8e" class="estate-glow"/>
    <path d="M5 40h50L38 21H22Z" fill="#879484"/>
    <circle cx="30" cy="18" r="4" fill="#79877a"/>
  </svg>`,
  'flowerbed': `<svg viewBox="0 0 120 72" aria-hidden="true">
    <ellipse cx="60" cy="68" rx="54" ry="4" fill="#3c4a3f" opacity=".2"/>
    <path d="M12 44h96l-4 22H16Z" fill="#a67a52"/>
    <path d="M12 44h96v6H12Z" fill="#b98c62"/>
    <path d="M17 38q23-8 43-2t43 2v6H17Z" fill="#6e5a45"/>
    <g stroke="#5f8b4c" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M26 40v-12m20 12V20m22 20V16m22 24V22"/>
    </g>
    <g>
      <circle cx="26" cy="24" r="6" fill="#f39ab0"/><circle cx="26" cy="24" r="2.4" fill="#ffe38a"/>
      <circle cx="46" cy="18" r="6" fill="#ffd76b"/><circle cx="46" cy="18" r="2.4" fill="#e8853f"/>
      <circle cx="68" cy="14" r="6" fill="#c79bf0"/><circle cx="68" cy="14" r="2.4" fill="#ffe38a"/>
      <circle cx="90" cy="20" r="6" fill="#f27d6c"/><circle cx="90" cy="20" r="2.4" fill="#ffe38a"/>
    </g>
  </svg>`,
  'bench': `<svg viewBox="0 0 120 70" aria-hidden="true">
    <ellipse cx="60" cy="66" rx="52" ry="4" fill="#3c4a3f" opacity=".2"/>
    <g fill="#b98c62">
      <rect x="16" y="16" width="88" height="7" rx="3"/><rect x="16" y="27" width="88" height="7" rx="3"/>
      <rect x="12" y="42" width="96" height="8" rx="3"/>
    </g>
    <g fill="#8c6542">
      <rect x="20" y="50" width="7" height="17" rx="2"/><rect x="93" y="50" width="7" height="17" rx="2"/>
      <rect x="16" y="14" width="6" height="30" rx="2"/><rect x="98" y="14" width="6" height="30" rx="2"/>
    </g>
  </svg>`,
  'mailbox': `<svg viewBox="0 0 50 100" aria-hidden="true">
    <ellipse cx="25" cy="96" rx="15" ry="3" fill="#3c4a3f" opacity=".22"/>
    <rect x="22" y="52" width="6" height="44" rx="2" fill="#7a5b41"/>
    <path d="M9 52V30q0-16 16-16t16 16v22Z" fill="#4f8a63"/>
    <path d="M9 36h32v8H9Z" fill="#3f7453"/>
    <rect x="15" y="27" width="20" height="5" rx="2" fill="#1f3327"/>
    <rect x="29" y="12" width="3" height="12" fill="#e7d27c"/>
  </svg>`,
  'pinwheel': `<svg viewBox="0 0 60 100" aria-hidden="true">
    <ellipse cx="30" cy="96" rx="10" ry="2.6" fill="#3c4a3f" opacity=".22"/>
    <rect x="28" y="32" width="4" height="64" rx="2" fill="#9a7c58"/>
    <g class="estate-pinwheel" style="transform-origin:30px 30px">
      <path d="M30 30 30 6 44 22Z" fill="#f07f6a"/>
      <path d="M30 30 54 30 40 44Z" fill="#ffd76b"/>
      <path d="M30 30 30 54 16 38Z" fill="#7cc0e8"/>
      <path d="M30 30 6 30 20 16Z" fill="#8fd08a"/>
      <circle cx="30" cy="30" r="4" fill="#fff3cf"/>
    </g>
  </svg>`,
  'birdbath': `<svg viewBox="0 0 80 92" aria-hidden="true">
    <ellipse cx="40" cy="88" rx="22" ry="4" fill="#3c4a3f" opacity=".22"/>
    <path d="M32 88h16l-4-8H36Z" fill="#98a292"/>
    <rect x="36" y="44" width="8" height="38" fill="#a9b3a2"/>
    <path d="M10 34q0 12 30 12t30-12Z" fill="#b9c3b2"/>
    <ellipse cx="40" cy="34" rx="30" ry="8" fill="#c8d1c0"/>
    <ellipse cx="40" cy="33" rx="22" ry="5" fill="#8fc3d8"/>
    <ellipse cx="40" cy="33" rx="14" ry="2.6" fill="#c4e6f2"/>
  </svg>`,
  'telescope': `<svg viewBox="0 0 80 100" aria-hidden="true">
    <ellipse cx="40" cy="96" rx="20" ry="3.4" fill="#3c4a3f" opacity=".22"/>
    <path d="M40 58 20 94m20-36 20 36m-20-36v36" stroke="#6b5a48" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g transform="rotate(-24 40 48)">
      <rect x="14" y="40" width="54" height="16" rx="6" fill="#4b6a86"/>
      <rect x="58" y="36" width="12" height="24" rx="4" fill="#37516a"/>
      <rect x="10" y="44" width="10" height="8" rx="3" fill="#8fa8bd"/>
      <circle cx="70" cy="48" r="4" fill="#cfe6f5"/>
    </g>
  </svg>`,
  'bonsai': `<svg viewBox="0 0 80 92" aria-hidden="true">
    <ellipse cx="40" cy="88" rx="26" ry="4" fill="#3c4a3f" opacity=".22"/>
    <path d="M18 66h44l-5 20H23Z" fill="#8b6a4c"/>
    <path d="M16 66h48v6H16Z" fill="#a37d59"/>
    <path d="M40 66V48q0-8-10-12m10 12q2-10 12-12" stroke="#6b4f37" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g fill="#f0c64f">
      <ellipse cx="26" cy="34" rx="16" ry="10"/><ellipse cx="50" cy="28" rx="18" ry="12"/>
      <ellipse cx="40" cy="18" rx="14" ry="9"/>
    </g>
    <g fill="#ffdf7d">
      <ellipse cx="34" cy="14" rx="6" ry="3.4"/><ellipse cx="56" cy="26" rx="5" ry="3"/>
    </g>
  </svg>`,
  'koi-pond': `<svg viewBox="0 0 140 72" aria-hidden="true">
    <ellipse cx="70" cy="44" rx="64" ry="24" fill="#9aa893"/>
    <ellipse cx="70" cy="46" rx="56" ry="20" fill="#78b8d2"/>
    <ellipse cx="70" cy="48" rx="44" ry="13" fill="#93cbe0"/>
    <g fill="#f08a5a">
      <path d="M40 48q8-6 16 0t-16 0Z"/><path d="M78 54q9-6 17 0t-17 0Z"/>
    </g>
    <g fill="#ffe7a3">
      <ellipse cx="58" cy="42" rx="6" ry="3.4"/><ellipse cx="92" cy="46" rx="6" ry="3.4"/>
    </g>
    <g fill="#6fae7e">
      <ellipse cx="100" cy="40" rx="9" ry="4"/><ellipse cx="34" cy="56" rx="8" ry="3.6"/>
    </g>
    <circle cx="100" cy="39" r="2.6" fill="#f7b7c8"/>
  </svg>`,
  'fountain': `<svg viewBox="0 0 140 112" aria-hidden="true">
    <ellipse cx="70" cy="106" rx="62" ry="5" fill="#3c4a3f" opacity=".22"/>
    <path d="M8 78h124l-8 26H16Z" fill="#a8b2a1"/>
    <ellipse cx="70" cy="78" rx="62" ry="14" fill="#bcc6b4"/>
    <ellipse cx="70" cy="77" rx="50" ry="10" fill="#7fb9d4"/>
    <rect x="62" y="44" width="16" height="34" rx="4" fill="#c3ccbb"/>
    <path d="M46 50h48l-6-10H52Z" fill="#aab4a2"/>
    <ellipse cx="70" cy="40" rx="26" ry="7" fill="#bcc6b4"/>
    <ellipse cx="70" cy="39" rx="18" ry="4.4" fill="#8fc6dd"/>
    <path d="M70 36V20" stroke="#d7edf6" stroke-width="4" stroke-linecap="round" class="estate-water"/>
    <g fill="#cfe9f4" class="estate-water">
      <circle cx="56" cy="28" r="3"/><circle cx="84" cy="28" r="3"/>
      <circle cx="48" cy="40" r="2.4"/><circle cx="92" cy="40" r="2.4"/>
      <circle cx="70" cy="14" r="3.4"/>
    </g>
  </svg>`,
  'gazebo': `<svg viewBox="0 0 140 120" aria-hidden="true">
    <ellipse cx="70" cy="112" rx="62" ry="6" fill="#3c4a3f" opacity=".22"/>
    <rect x="26" y="72" width="88" height="8" rx="2" fill="#b08a62"/>
    <g fill="#8d6a48">
      <rect x="30" y="46" width="7" height="66" rx="2"/><rect x="103" y="46" width="7" height="66" rx="2"/>
      <rect x="58" y="46" width="6" height="66" rx="2"/><rect x="76" y="46" width="6" height="66" rx="2"/>
    </g>
    <path d="M10 46h120L70 8Z" fill="#6f8d5d"/>
    <path d="M24 42h92L70 14Z" fill="#83a26e"/>
    <circle cx="70" cy="8" r="5" fill="#d9b05a"/>
    <path d="M64 80h12v24H64Z" fill="#6f8d5d" opacity=".35"/>
  </svg>`,
  'pool': `<svg viewBox="0 0 240 112" aria-hidden="true">
    <ellipse cx="120" cy="104" rx="112" ry="7" fill="#3c4a3f" opacity=".2"/>
    <path d="M10 44h220v52q0 8-10 8H20q-10 0-10-8Z" fill="#c6cfd2"/>
    <path d="M18 48h204v44q0 6-8 6H26q-8 0-8-6Z" fill="#6fb6dc"/>
    <path d="M18 62q30-6 60 0t60 0 60 0 24 0v-14H18Z" fill="#8ccbe8" opacity=".8"/>
    <path d="M32 86q22-5 44 0t44 0 44 0 28 0" stroke="#d4eef8" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="188" y="20" width="5" height="42" rx="2" fill="#a9b3b6"/>
    <rect x="204" y="20" width="5" height="42" rx="2" fill="#a9b3b6"/>
    <path d="M188 30h21M188 40h21" stroke="#a9b3b6" stroke-width="3"/>
    <circle cx="74" cy="58" r="11" fill="#f5a25d"/>
    <path d="M63 58h22" stroke="#fff3d6" stroke-width="3"/>
  </svg>`,
};

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function btn(text, onClick, cls = 'growth-action') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}时${Math.floor((s % 3600) / 60)}分`;
  if (s >= 60) return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
  return `${s}秒`;
}

export function createEstate(scene, hooks) {
  const { treasure } = hooks;
  const depthLayer = scene.querySelector('#scene-depth');
  const dialog = document.getElementById('estate-dialog');
  const body = document.getElementById('estate-body');
  const status = document.getElementById('estate-status');
  let snapshot = null;
  let clockOffset = 0;
  let tab = 'build';
  let busy = false;
  let spinning = false;
  let wheelResult = null;
  let timer;

  const now = () => Date.now() + clockOffset;
  const estateState = () => snapshot?.growth?.estate;
  const coins = () => snapshot?.coins ?? 0;
  const nameOf = id => TREASURE_COPY[id]?.name ?? id;
  const icon = id => {
    const node = treasure()?.catalog?.treasureIcon?.(id);
    return node ?? el('span', 'treasure-icon');
  };

  const decorNodes = new Map();
  function syncDecor() {
    const owned = estateState()?.decor ?? {};
    for (const item of DECOR) {
      const existing = decorNodes.get(item.id);
      if (owned[item.id] && !existing) {
        const node = el('div', 'garden-prop yard-decor');
        node.dataset.decor = item.id;
        node.style.left = item.x + '%';
        node.style.bottom = item.y + '%';
        node.style.width = item.w + 'cqw';
        node.setAttribute('aria-hidden', 'true');
        node.innerHTML = DECOR_SVG[item.id] ?? '';
        depthLayer.append(node);
        decorNodes.set(item.id, node);
      } else if (!owned[item.id] && existing) {
        existing.remove();
        decorNodes.delete(item.id);
      }
    }
  }

  async function run(payload) {
    if (busy || !snapshot) return null;
    busy = true;
    try {
      const res = await treasure().estate(payload, status);
      if (res?.growthEvent?.message && status) status.textContent = res.growthEvent.message;
      return res;
    } finally {
      busy = false;
    }
  }

  function renderTabs() {
    const tabs = el('div', 'growth-subtabs estate-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of [['build', '小院营造'], ['wish', '许愿池']]) {
      const button = btn(label, () => { tab = id; status.textContent = ''; render(); }, 'growth-subtab');
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(tab === id));
      tabs.append(button);
    }
    body.append(tabs);
  }

  function renderBuild(estate) {
    body.append(el('h3', '', '设施升级'));
    for (const [id, spec] of Object.entries(UPGRADES)) {
      const copy = ESTATE_COPY.upgrades[id];
      const level = estate.upgrades[id];
      const cur = Math.round(upgradeSpeed(level) * 100);
      const row = el('div', 'growth-row');
      const info = el('div');
      info.append(el('strong', '', `${copy.name} · Lv.${level}/${spec.maxLevel}`));
      if (level >= spec.maxLevel) {
        info.append(el('small', '', `${copy.effect}已缩短 ${cur}%，已经满级。`));
        row.append(info, el('span', 'growth-done', '已满级'));
      } else {
        const next = Math.round(upgradeSpeed(level + 1) * 100);
        const cost = upgradeCost(id, level);
        info.append(el('small', '', `${copy.effect}缩短 ${cur}% → ${next}%`));
        const button = btn(`升级 · ${cost} 沙币`, () => run({ op: 'upgrade', id }));
        button.disabled = coins() < cost;
        row.append(info, button);
      }
      body.append(row);
    }

    body.append(el('h3', '', '小院装饰'));
    body.append(el('p', 'growth-hint', '买下的装饰会直接摆进小院，每个位置只放一件。攒够沙币就来挑一样吧。'));
    const list = el('div', 'estate-decor-list');
    for (const item of DECOR) {
      const copy = ESTATE_COPY.decor[item.id];
      const row = el('div', 'growth-row');
      const info = el('div');
      info.append(el('strong', '', copy?.name ?? item.id), el('small', '', copy?.caption ?? ''));
      if (estate.decor[item.id]) {
        row.append(info, el('span', 'growth-done', '已摆放'));
      } else {
        const button = btn(`${item.price} 沙币`, () => run({ op: 'decor', id: item.id }));
        button.disabled = coins() < item.price;
        row.append(info, button);
      }
      list.append(row);
    }
    body.append(list);
  }

  function wheelState(t) {
    const estate = estateState();
    const slot = wheelSlot(t);
    const refresh = estate.wheel.slot === slot ? estate.wheel.refresh : 0;
    return { slot, refresh, prizes: wheelPrizes(slot, refresh), nextAt: (slot + 1) * WHEEL_ROTATE_MS };
  }

  function renderWish(estate, t) {
    const wheel = wheelState(t);
    const title = el('h3', '', '许愿池转盘');
    const cd = el('small', 'estate-cd', '');
    cd.dataset.estateCd = String(wheel.nextAt);
    title.append(cd);
    body.append(title);

    const grid = el('div', 'estate-wheel');
    // 只在转盘当前这一批和抽奖结果一致时才标中奖格；抽奖动画进行中先不标。
    const samePrizes = wheelResult?.prizes?.length === wheel.prizes.length
      && wheelResult.prizes.every((id, i) => id === wheel.prizes[i]);
    const winner = !spinning && samePrizes ? wheelResult.index : -1;
    wheel.prizes.forEach((id, i) => {
      const cell = el('div', 'estate-wheel-cell' + (i === winner ? ' is-winner' : ''));
      cell.dataset.index = String(i);
      cell.append(icon(id), el('span', '', nameOf(id)));
      grid.append(cell);
    });
    body.append(grid);

    const actions = el('div', 'yard-actions estate-wheel-actions');
    const spin = btn(`转一次 · ${WHEEL_COST} 沙币`, spinWheel);
    spin.disabled = coins() < WHEEL_COST || spinning;
    const refresh = btn(`刷新宝物 · ${WHEEL_REFRESH_COST} 沙币`, async () => {
      wheelResult = null;
      await run({ op: 'wheel-refresh' });
    }, 'growth-pick estate-refresh');
    refresh.disabled = coins() < WHEEL_REFRESH_COST || spinning;
    actions.append(spin, refresh);
    body.append(actions);
    body.append(el('p', 'growth-hint', `转盘每 2 小时自动换一批宝物，转到的宝物直接放进宝箱。当前沙币：${coins()}。`));

    const mSlot = merchantSlot(t);
    const offers = merchantOffers(mSlot);
    const bought = estate.merchant.slot === mSlot ? estate.merchant.bought : [];
    const mTitle = el('h3', '', '神秘商人随柳风');
    const mCd = el('small', 'estate-cd', '');
    mCd.dataset.estateCd = String((mSlot + 1) * MERCHANT_ROTATE_MS);
    mTitle.append(mCd);
    body.append(mTitle);
    for (const offer of offers) {
      const row = el('div', 'growth-row');
      const info = el('div', 'estate-merchant-info');
      info.append(icon(offer.id), el('strong', '', nameOf(offer.id)));
      if (bought.includes(offer.id)) {
        row.append(info, el('span', 'growth-done', '已售出'));
      } else {
        const button = btn(`${offer.price} 沙币`, () => run({ op: 'merchant', id: offer.id }));
        button.disabled = coins() < offer.price;
        row.append(info, button);
      }
      body.append(row);
    }
    body.append(el('p', 'growth-hint', '神秘商人随柳风每 4 小时带三件稀有宝物来，价格是出售价的 2 倍，每轮每件只卖一次。'));
  }

  function render(preserveScroll = false) {
    if (!body) return;
    const scrollTop = body.scrollTop;
    const estate = estateState();
    body.replaceChildren();
    if (!estate) {
      body.append(el('p', 'growth-hint', '正在整理小院，请稍候…'));
      return;
    }
    renderTabs();
    const t = now();
    if (tab === 'wish') renderWish(estate, t);
    else renderBuild(estate);
    updateCountdowns(t);
    if (preserveScroll) body.scrollTop = scrollTop;
  }

  function updateCountdowns(t) {
    if (!body) return;
    let expired = false;
    body.querySelectorAll('[data-estate-cd]').forEach(node => {
      const at = Number(node.dataset.estateCd);
      const left = at - t;
      if (left <= 0) expired = true;
      else node.textContent = `下一批 ${fmtLeft(left)}`;
    });
    if (expired && !spinning) render(true);
  }

  function animateWheel(index) {
    const cells = [...body.querySelectorAll('.estate-wheel-cell')];
    if (!cells.length || !cells[index]) return Promise.resolve();
    cells.forEach(cell => cell.classList.remove('is-active', 'is-winner'));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cells[index].classList.add('is-winner');
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const total = cells.length * 2 + index;
      let step = 0;
      const tick = () => {
        cells.forEach(cell => cell.classList.remove('is-active'));
        cells[step % cells.length].classList.add('is-active');
        if (step >= total) {
          cells.forEach(cell => cell.classList.remove('is-active'));
          cells[index].classList.add('is-winner');
          resolve();
          return;
        }
        step += 1;
        setTimeout(tick, step > total - cells.length ? 170 : 75);
      };
      tick();
    });
  }

  async function spinWheel() {
    if (busy || spinning || !snapshot) return;
    // 从发请求到动画结束都算「旋转中」：期间同步回来的快照不能把旧的 winner 标上去。
    spinning = true;
    render(true);
    let res;
    try {
      res = await run({ op: 'wheel' });
    } catch (error) {
      spinning = false;
      throw error;
    }
    const info = res?.growthEvent?.estate;
    if (!info) {
      spinning = false;
      if (dialog?.open) render(true);
      return;
    }
    wheelResult = { index: info.index, id: info.id, prizes: info.prizes };
    await animateWheel(info.index);
    spinning = false;
    if (dialog?.open) render(true);
  }

  function startTicker() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden || !dialog?.open) return;
      updateCountdowns(now());
    }, 1000);
  }

  function open(nextTab = 'build') {
    tab = nextTab === 'wish' ? 'wish' : 'build';
    treasure()?.putAwayTools?.();
    if (status) status.textContent = '';
    if (dialog && !dialog.open) dialog.showModal();
    render();
    startTicker();
  }

  document.getElementById('estate-close')?.addEventListener('click', () => dialog?.close());
  dialog?.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  function accept(treasureState, time) {
    snapshot = treasureState;
    clockOffset = time == null ? 0 : time - Date.now();
    syncDecor();
    if (dialog?.open) render(true);
  }

  return { accept, open };
}
