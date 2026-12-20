import {
  CROPS, CROP_LIST, FARM_PLOTS, FARM_PRODUCTS, FEED_COST_COINS,
  RANCH_ANIMALS, RANCH_CAPACITY, animalReady, cropStage,
} from './farm-rules.mjs?v=1.0.0';
import { cropStageSvg, farmBedSvg, ranchAnimalSvg, ranchPenSvg } from './farm-art.js?v=1.0.0';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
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

const PLOT_SLOTS = [
  [27, 45], [49, 45], [71, 45],
  [25, 65], [49, 65], [73, 65],
];
const RANCH_SLOTS = [
  [28, 56], [56, 62], [44, 44], [69, 51],
];

export function createFarm(scene, hooks) {
  const { treasure, groundDepth, announce } = hooks;
  const dialog = document.getElementById('farm-dialog');
  const body = document.getElementById('farm-body');
  const status = document.getElementById('farm-status');
  const depthLayer = document.getElementById('scene-depth');
  const menuFarmDot = document.getElementById('menu-farm-dot');

  let snapshot = null;
  let serverTime = Date.now();
  let clockOffset = 0;
  let tab = 'farm';
  let selectedCrop = 'wheat';
  let busy = false;
  let timer;
  let farmNode = null;
  let ranchNode = null;

  const now = () => Date.now() + clockOffset;
  const farmState = () => snapshot?.growth?.farm;

  function showMsg(msg) {
    if (dialog?.open && status) status.textContent = msg ?? '';
    announce?.(msg);
  }

  async function run(payload) {
    if (busy || !snapshot) return;
    busy = true;
    try {
      const res = await treasure().farm(payload);
      if (res?.growthEvent?.message) showMsg(res.growthEvent.message);
      return res;
    } finally {
      busy = false;
    }
  }

  function ensureSceneNodes() {
    if (!depthLayer) return;
    if (!farmNode) {
      farmNode = el('button', 'garden-prop yard-farm-plot');
      farmNode.id = 'yard-farm-plot';
      farmNode.type = 'button';
      farmNode.dataset.ground = '.95';
      farmNode.setAttribute('aria-label', '打开田园菜圃种植作物');
      farmNode.append(farmBedSvg(), el('span', 'yard-plot-crops'), el('span', 'farm-float-tag', '菜圃种植'));
      farmNode.addEventListener('click', () => open('farm'));
      depthLayer.append(farmNode);
    }
    if (!ranchNode) {
      ranchNode = el('button', 'garden-prop yard-ranch-pen');
      ranchNode.id = 'yard-ranch-pen';
      ranchNode.type = 'button';
      ranchNode.dataset.ground = '.95';
      ranchNode.setAttribute('aria-label', '打开牧场照顾牛羊');
      ranchNode.append(ranchPenSvg(), el('span', 'yard-ranch-herd'), el('span', 'farm-float-tag', '牧场牛羊'));
      ranchNode.addEventListener('click', () => open('ranch'));
      depthLayer.append(ranchNode);
    }
    groundDepth?.refresh?.();
  }

  function syncSceneProps() {
    ensureSceneNodes();
    const f = farmState();
    if (!f) return;
    const t = now();

    // 渲染菜地里的 6 格实时作物
    const cropLayer = farmNode.querySelector('.yard-plot-crops');
    let readyCrops = 0;
    const nodes = [];
    for (let i = 0; i < FARM_PLOTS; i += 1) {
      const plot = f.plots[i];
      if (!plot) continue;
      const stage = cropStage(plot, t);
      if (stage === 'ready') readyCrops += 1;
      const slot = el('span', `plot-crop is-${stage}`);
      slot.style.left = PLOT_SLOTS[i][0] + '%';
      slot.style.top = PLOT_SLOTS[i][1] + '%';
      slot.append(cropStageSvg(plot.crop, stage));
      nodes.push(slot);
    }
    cropLayer.replaceChildren(...nodes);
    const fTag = farmNode.querySelector('.farm-float-tag');
    fTag.textContent = readyCrops ? `✨ 可收 ${readyCrops}` : '菜圃种植';
    fTag.classList.toggle('is-ready', readyCrops > 0);

    // 渲染牧场里的牛羊
    const herdLayer = ranchNode.querySelector('.yard-ranch-herd');
    let readyGoods = 0;
    const animals = [];
    (f.animals ?? []).forEach((animal, i) => {
      const ready = animalReady(animal, t);
      if (ready) readyGoods += 1;
      const wrap = el('span', `ranch-critter is-${animal.kind}${ready ? ' is-ready' : ''}`);
      wrap.style.left = RANCH_SLOTS[i % RANCH_SLOTS.length][0] + '%';
      wrap.style.top = RANCH_SLOTS[i % RANCH_SLOTS.length][1] + '%';
      wrap.append(ranchAnimalSvg(animal.kind));
      if (ready) {
        const bubble = el('i', 'ranch-bubble', RANCH_ANIMALS[animal.kind].productGlyph);
        wrap.append(bubble);
      }
      animals.push(wrap);
    });
    herdLayer.replaceChildren(...animals);
    const rTag = ranchNode.querySelector('.farm-float-tag');
    rTag.textContent = readyGoods ? `🥛 可收 ${readyGoods}` : f.animals.length ? `牧场 ${f.animals.length}/${RANCH_CAPACITY}` : '养牛养羊';
    rTag.classList.toggle('is-ready', readyGoods > 0);

    if (menuFarmDot) {
      const total = readyCrops + readyGoods;
      menuFarmDot.textContent = total > 99 ? '99+' : String(total);
      menuFarmDot.hidden = total === 0;
    }
  }

  function renderWarehouse(target) {
    const f = farmState();
    const entries = Object.entries(f?.products ?? {}).filter(([k, n]) => Object.hasOwn(FARM_PRODUCTS, k) && n > 0);
    target.append(el('h3', '', `农牧仓库${entries.length ? '' : '（空）'}`));
    if (!entries.length) {
      target.append(el('p', 'growth-hint', '收获的小麦、蔬果、鲜牛奶和绵羊毛都会先存在这里。'));
      return;
    }
    const bar = el('div', 'yard-actions');
    const totalCoins = entries.reduce((sum, [k, n]) => sum + FARM_PRODUCTS[k].price * n, 0);
    bar.append(btn(`全部卖出 +${totalCoins} 沙币`, () => run({ op: 'sell-all-products' }), 'growth-action'));
    target.append(bar);
    const grid = el('div', 'fm-warehouse');
    for (const [id, qty] of entries) {
      const spec = FARM_PRODUCTS[id];
      const row = el('div', 'growth-row');
      const info = el('div');
      const edible = spec.stamina > 0 || spec.hp > 0 || spec.mana > 0;
      info.append(
        el('strong', '', `${spec.glyph} ${spec.name} ×${qty}`),
        el('small', '', `售价 ${spec.price} 沙币${edible ? ` · 吃: 体力+${spec.stamina}` : ''}`),
      );
      const acts = el('div', 'fm-row-btns');
      if (edible) acts.append(btn('喂沙沙', () => run({ op: 'eat-product', id }), 'growth-pick'));
      acts.append(btn(`卖 +${spec.price}`, () => run({ op: 'sell-product', id }), 'growth-action yard-recipe-btn'));
      row.append(info, acts);
      target.append(row);
    }
  }

  function renderFarmPane() {
    const f = farmState();
    const t = now();
    body.append(el('p', 'growth-hint', `沙币余额：${snapshot.coins ?? 0} · 选好种子点空地即可播种，成熟收获入库；银杏树苗收获 5 根木材。`));

    // 种子选择器
    const picker = el('div', 'fm-seed-grid');
    for (const crop of CROP_LIST) {
      const b = btn('', () => { selectedCrop = crop.id; render(); }, 'fm-seed-chip');
      b.setAttribute('aria-pressed', String(selectedCrop === crop.id));
      b.append(
        el('span', 'fm-seed-glyph', crop.glyph),
        el('strong', '', crop.name),
        el('small', '', `${crop.seedCost}币 · ${Math.round(crop.growMs / 60000)}分`),
      );
      picker.append(b);
    }
    body.append(picker);

    // 快捷操作
    const hasWaterable = f.plots.some(p => p && !p.watered && t < p.readyAt);
    const hasReady = f.plots.some(p => p && t >= p.readyAt);
    if (hasWaterable || hasReady) {
      const quick = el('div', 'yard-actions');
      if (hasReady) quick.append(btn('一键收获成熟', () => run({ op: 'harvest-all' }), 'growth-action'));
      if (hasWaterable) quick.append(btn('一键浇水加速', () => run({ op: 'water-all' }), 'growth-pick'));
      body.append(quick);
    }

    // 6 格农田
    const grid = el('div', 'fm-plot-grid');
    for (let i = 0; i < FARM_PLOTS; i += 1) {
      const plot = f.plots[i];
      const card = el('div', 'fm-plot-card');
      if (!plot) {
        const spec = CROPS[selectedCrop];
        card.append(
          el('span', 'fm-plot-empty', '空菜地'),
          btn(`种${spec.name}(${spec.seedCost})`, () => run({ op: 'plant', slot: i, crop: selectedCrop }), 'growth-pick'),
        );
      } else {
        const spec = CROPS[plot.crop];
        const stage = cropStage(plot, t);
        const left = plot.readyAt - t;
        card.classList.add('is-' + stage);
        card.append(
          cropStageSvg(plot.crop, stage),
          el('strong', '', spec.name),
        );
        if (stage === 'ready') {
          card.append(btn('收获', () => run({ op: 'harvest', slot: i }), 'growth-action yard-recipe-btn'));
        } else {
          const cd = el('small', 'fm-cd', fmtLeft(left));
          cd.dataset.readyAt = String(plot.readyAt);
          card.append(cd);
          if (!plot.watered) card.append(btn('浇水', () => run({ op: 'water', slot: i }), 'growth-pick'));
        }
      }
      grid.append(card);
    }
    body.append(grid);
    renderWarehouse(body);
  }

  function renderRanchPane() {
    const f = farmState();
    const t = now();
    body.append(el('p', 'growth-hint', `沙币余额：${snapshot.coins ?? 0} · 牧场容量 ${f.animals.length} / ${RANCH_CAPACITY} · 用自家小麦或 ${FEED_COST_COINS} 沙币草料加速产出。`));

    // 购买牛羊
    const shop = el('div', 'fm-animal-shop');
    for (const spec of Object.values(RANCH_ANIMALS)) {
      const card = el('div', 'growth-row');
      const iconWrap = el('span', 'fm-animal-thumb');
      iconWrap.append(ranchAnimalSvg(spec.id));
      const info = el('div');
      info.append(
        el('strong', '', `${spec.name} · ${spec.cost} 沙币`),
        el('small', '', `每 ${Math.round(spec.produceMs / 60000)} 分产${spec.productName}（售 ${spec.productPrice}）`),
      );
      const buy = btn('领养', () => run({ op: 'buy-animal', id: spec.id }), 'growth-action yard-recipe-btn');
      buy.disabled = f.animals.length >= RANCH_CAPACITY || (snapshot.coins ?? 0) < spec.cost;
      card.append(iconWrap, info, buy);
      shop.append(card);
    }
    body.append(shop);

    const anyReady = f.animals.some(a => animalReady(a, t));
    if (anyReady) {
      const quick = el('div', 'yard-actions');
      quick.append(btn('一键收取鲜奶与羊毛', () => run({ op: 'collect-all' }), 'growth-action'));
      body.append(quick);
    }

    // 牧场动物列表
    if (f.animals.length) {
      body.append(el('h3', '', '牧场里的伙伴'));
      for (const animal of f.animals) {
        const spec = RANCH_ANIMALS[animal.kind];
        const ready = animalReady(animal, t);
        const row = el('div', 'growth-row');
        const thumb = el('span', 'fm-animal-thumb');
        thumb.append(ranchAnimalSvg(animal.kind));
        const info = el('div');
        info.append(el('strong', '', spec.name));
        if (ready) {
          info.append(el('small', '', `${spec.productGlyph} ${spec.productName}已备好！`));
        } else {
          const cd = el('small', 'fm-cd', `还需 ${fmtLeft(animal.readyAt - t)}${animal.fed ? '（已喂饱）' : ''}`);
          cd.dataset.readyAt = String(animal.readyAt);
          info.append(cd);
        }
        const action = ready
          ? btn('收取', () => run({ op: 'collect', id: animal.id }), 'growth-action yard-recipe-btn')
          : btn(animal.fed ? '已喂饱' : '喂草料', () => run({ op: 'feed-animal', id: animal.id }), 'growth-pick');
        if (!ready && animal.fed) action.disabled = true;
        row.append(thumb, info, action);
        body.append(row);
      }
    }
    renderWarehouse(body);
  }

  function render() {
    if (!dialog?.open || !snapshot) return;
    body.replaceChildren();
    dialog.querySelectorAll('[data-farm-tab]').forEach(t => {
      t.setAttribute('aria-selected', String(t.dataset.farmTab === tab));
    });
    if (tab === 'ranch') renderRanchPane();
    else renderFarmPane();
  }

  function startTicker() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden) return;
      if (farmState()) syncSceneProps();
      if (!dialog?.open) return;
      let becameReady = false;
      dialog.querySelectorAll('.fm-cd').forEach(node => {
        const target = Number(node.dataset.readyAt);
        const left = target - now();
        if (left <= 0) becameReady = true;
        else node.textContent = (tab === 'ranch' ? '还需 ' : '') + fmtLeft(left);
      });
      if (becameReady) render();
    }, 1000);
  }

  function open(nextTab = 'farm') {
    tab = nextTab === 'ranch' ? 'ranch' : 'farm';
    treasure()?.putAwayTools?.();
    if (status) status.textContent = '';
    if (!dialog.open) dialog.showModal();
    render();
    startTicker();
  }

  dialog?.querySelectorAll('[data-farm-tab]').forEach(t => {
    t.addEventListener('click', () => {
      tab = t.dataset.farmTab;
      if (status) status.textContent = '';
      render();
    });
  });
  document.getElementById('farm-close')?.addEventListener('click', () => dialog.close());
  dialog?.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  function accept(treasureState, time) {
    snapshot = treasureState;
    serverTime = time ?? Date.now();
    clockOffset = serverTime - Date.now();
    syncSceneProps();
    if (dialog?.open) render();
    startTicker();
  }

  ensureSceneNodes();
  return { accept, open };
}
