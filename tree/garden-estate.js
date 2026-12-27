import { ESTATE_COPY } from './garden-copy.mjs?v=1.10.0';
import { DECOR, UPGRADES, upgradeCost, upgradeSpeed } from './estate-rules.mjs?v=1.0.2';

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
  'fountain': `<svg viewBox="0 0 160 146" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <linearGradient id="fountain-stone">
        <stop stop-color="#928675"/><stop offset=".14" stop-color="#ddc9a8"/>
        <stop offset=".35" stop-color="#fff0cc"/><stop offset=".65" stop-color="#d9c6a7"/>
        <stop offset=".91" stop-color="#a59681"/><stop offset="1" stop-color="#807969"/>
      </linearGradient>
      <linearGradient id="fountain-pool" x2="0" y2="1">
        <stop stop-color="#237b91"/><stop offset=".55" stop-color="#47bac7"/><stop offset="1" stop-color="#abecda"/>
      </linearGradient>
      <radialGradient id="fountain-light">
        <stop stop-color="#fffce0"/><stop offset=".28" stop-color="#ffe583" stop-opacity=".94"/>
        <stop offset="1" stop-color="#ffab35" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="80" cy="130" rx="74" ry="14" fill="#344438" opacity=".26"/>
    <g stroke="#736959" stroke-width="2" fill="url(#fountain-stone)">
      <path d="M10 111L15 125C21 147 139 147 145 125L150 111Z"/>
      <path d="M6 102L9 115C14 138 146 138 151 115L154 102Z"/>
      <path d="M23 117l3 6m20 0 1 6m33-4v7m33-9-1 6m25-12-3 6" opacity=".5"/>
      <ellipse cx="80" cy="103" rx="74" ry="21" fill="#fff0cd"/>
      <ellipse cx="80" cy="103" rx="65" ry="15.5" fill="url(#fountain-pool)" stroke="#af9a76" stroke-width="3"/>
    </g>
    <path d="M18 108Q75 130 142 108M58 112q16 4 28 1m6 0 7-1" fill="none" stroke="#e0ffff" stroke-width="2"/>
    <ellipse cx="82" cy="101" rx="28" ry="7" fill="#225d70" opacity=".42"/>
    <g fill="url(#fountain-stone)" stroke="#8a7558" stroke-width="2">
      <path d="M70 62Q76 87 60 94L58 100Q78 107 102 100L100 94Q84 87 90 62Z"/>
      <path d="M63 94Q80 99 97 94M70 75Q80 78 90 75" fill="none" stroke="#bb863e" stroke-width="4"/>
      <path d="M47 54Q50 69 80 71Q110 69 113 54Z"/>
      <ellipse cx="80" cy="53" rx="34" ry="9" fill="#fff3d4"/>
      <ellipse cx="80" cy="53" rx="28" ry="6" fill="url(#fountain-pool)" stroke="none"/>
    </g>
    <g class="fountain-jet" fill="#8be2f3" stroke="#eaffff" stroke-width="2">
      <path d="M75 53Q81 34 75 22Q70 13 80 7Q90 13 85 22Q79 34 85 53Z"/>
      <path d="M80 51V17" stroke-width="3"/>
    </g>
    ${['translate(0 0)', 'translate(160 0) scale(-1 1)'].map((mirror, i) => `
      <g transform="${mirror}" style="--phase: ${i ? '-.48s' : '0s'}">
        <g fill="none">
          <path d="M78 51Q63 -8 32 99" stroke="#328fae" stroke-width="6" opacity=".65"/>
          <path d="M78 51Q63 -8 32 99M78 49Q65 10 59 53" stroke="#8be8ff" stroke-width="4"/>
          <path d="M56 57Q44 56 50 107M65 60Q61 69 64 82" stroke="#83dcef" stroke-width="7"/>
          <path class="fountain-flow" d="M78 51Q63 -8 32 99M78 49Q65 10 59 53M56 57Q44 56 50 107M65 60Q61 69 64 82" stroke="#f4ffff" stroke-width="3"/>
          <g stroke="#edffff" stroke-width="2">
            <ellipse class="fountain-wave" cx="32" cy="100" rx="10" ry="3"/>
            <ellipse class="fountain-wave" cx="50" cy="108" rx="11" ry="3"/>
          </g>
        </g>
        <g fill="#eaffff" stroke="#83dcef" stroke-width="1">
          <circle class="fountain-drop" cx="26" cy="96" r="2.7"/>
          <circle class="fountain-drop" cx="42" cy="104" r="2.4"/>
          <circle class="fountain-drop" cx="66" cy="22" r="3"/>
          <ellipse cx="49" cy="107" rx="5" ry="2.6"/>
        </g>
        <circle cx="45" cy="126" r="4.5" fill="#ffdc7c" stroke="#ac7536" stroke-width="2"/>
        <circle cx="45" cy="126" r="17" fill="url(#fountain-light)" class="estate-glow"/>
      </g>`).join('')}
    <path d="M80 59l4 6-4 6-4-6Z" fill="#ffdd7e" stroke="#aa753a" stroke-width="1.5"/>
    <circle cx="80" cy="65" r="21" fill="url(#fountain-light)" class="estate-glow"/>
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
  let busy = false;

  const estateState = () => snapshot?.growth?.estate;
  const coins = () => snapshot?.coins ?? 0;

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

  function render(preserveScroll = false) {
    if (!body) return;
    const scrollTop = body.scrollTop;
    const estate = estateState();
    body.replaceChildren();
    if (!estate) {
      body.append(el('p', 'growth-hint', '正在整理小院，请稍候…'));
      return;
    }
    renderBuild(estate);
    if (preserveScroll) body.scrollTop = scrollTop;
  }

  function open() {
    treasure()?.putAwayTools?.();
    if (status) status.textContent = '';
    if (dialog && !dialog.open) dialog.showModal();
    render();
  }

  document.getElementById('estate-close')?.addEventListener('click', () => dialog?.close());
  dialog?.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  function accept(treasureState) {
    snapshot = treasureState;
    syncDecor();
    if (dialog?.open) render(true);
  }

  return { accept, open };
}
