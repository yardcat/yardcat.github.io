import {
  CROPS, CROP_LIST, FARM_PLOTS, FARM_PRODUCTS, FEED_COST_COINS, FEEDER_CAPACITY, FEEDER_PRICE, FRUIT_LIST, MEAT_YIELD,
  RANCH_ANIMALS, RANCH_CAPACITY, animalReady, cropStage, feedCost, isAnimalUnlocked, isCropUnlocked,
} from './farm-rules.mjs?v=1.5.0';
import {
  FIELD_SIZE, PLOT_SLOTS, cropStageSvg, farmBedSvg, fieldFrontSvg, ranchAnimalSvg, ranchFeederSvg, ranchPenSvg,
} from './farm-art.js?v=1.11.0';
import { createKitchen } from './garden-kitchen.js?v=1.7.3';
import { readEstate, upgradeSpeed } from './estate-rules.mjs?v=1.0.2';

const SPRITE_CROPS = { wheat: 0, carrot: 1, sunflower: 2, pumpkin: 3, strawberry: 4, sapling: 5 };
// 旧作物沿用图集，新品种走矢量插画。
// 四张 3×2 图集按行排版，最后一张的最后一格留空。
const FRUIT_SPRITES = [
  'tangerine', 'pear', 'redApple', 'greenApple', 'lemon', 'lime',
  'apricot', 'plum', 'peach', 'persimmon', 'banana', 'blueberry',
  'raspberry', 'mulberry', 'hawthorn', 'kiwi', 'cherry', 'grapefruit',
  'mango', 'pineapple', 'pomegranate', 'grape', 'watermelon',
];

function sprite(cell) {
  const node = document.createElement('span');
  node.className = 'farm-sprite';
  node.setAttribute('aria-hidden', 'true');
  node.style.backgroundPosition = (cell % 4) * 100 / 3 + '% ' + Math.floor(cell / 4) * 50 + '%';
  return node;
}
function fruitArt(id) {
  const index = FRUIT_SPRITES.indexOf(id);
  if (index === -1) return null;
  const file = Math.floor(index / 6) + 1;
  const cell = index % 6;
  const art = el('span', 'farm-fruit-sprite');
  art.setAttribute('aria-hidden', 'true');
  art.style.backgroundImage = `url("${new URL(`./yard-art/fruit-${file}.webp?v=1`, import.meta.url).href}")`;
  art.style.backgroundPosition = `${cell % 3 * 50}% ${Math.floor(cell / 3) * 100}%`;
  return art;
}
function svgArt(svg) {
  const node = document.createElement('span');
  node.className = 'farm-svg-art';
  node.setAttribute('aria-hidden', 'true');
  node.append(svg);
  return node;
}
function cropArt(id, stage) {
  const fruit = stage === 'ready' ? fruitArt(id) : null;
  if (fruit) return fruit;
  if (!Object.hasOwn(SPRITE_CROPS, id)) return svgArt(cropStageSvg(id, stage));
  return sprite(stage === 'sprout' ? 6 : stage === 'growing' ? 7 : SPRITE_CROPS[id]);
}
function animalArt(kind, alternate) {
  if (kind === 'cow' || kind === 'sheep') return sprite((kind === 'cow' ? 8 : 10) + Number(alternate));
  const art = el('img', 'ranch-animal-art');
  art.alt = '';
  art.decoding = 'async';
  art.src = new URL(`./yard-art/ranch/${kind}.webp?v=1`, import.meta.url).href;
  return art;
}

function animalThumb(kind) {
  return kind === 'cow' || kind === 'sheep' ? ranchAnimalSvg(kind) : animalArt(kind, false);
}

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

// 满栏时后排留出干草堆和水槽的位置，按落脚点从后往前绘制。
const HERD_SPOTS = [
  [[230, 252]],
  [[176, 212], [312, 268]],
  [[192, 200], [142, 274], [326, 260]],
  [[177, 192], [301, 205], [128, 278], [308, 295]],
  [[187, 184], [304, 199], [111, 268], [243, 287], [385, 290]],
  [[177, 172], [288, 184], [102, 249], [224, 255], [345, 262], [270, 313]],
  [[176, 169], [281, 175], [101, 230], [225, 236], [346, 244], [165, 304], [301, 311]],
  [[174, 166], [276, 172], [98, 230], [224, 234], [347, 239], [157, 303], [273, 309], [395, 298]],
];

const FEEDER_SPOT = [116, 178];

function placeAt(node, [x, y]) {
  node.style.left = x / FIELD_SIZE.width * 100 + '%';
  node.style.top = y / FIELD_SIZE.height * 100 + '%';
}

function placeInPen(node, spot) {
  placeAt(node, spot);
  // 同一牧场层内按落脚点排序，前面的动物可以遮住后面的机器。
  node.style.zIndex = String(spot[1]);
}

export function createFarm(scene, hooks) {
  const { treasure, announce } = hooks;
  const farmDialog = document.getElementById('farm-dialog');
  const farmBody = document.getElementById('farm-body');
  const farmStatus = document.getElementById('farm-status');
  const ranchDialog = document.getElementById('ranch-dialog');
  const ranchBody = document.getElementById('ranch-body');
  const ranchStatus = document.getElementById('ranch-status');
  const kitchenDialog = document.getElementById('kitchen-dialog');
  const kitchenStatus = document.getElementById('kitchen-status');
  const depthLayer = scene.querySelector('#scene-depth');
  const menuFarmDot = document.getElementById('menu-farm-dot');
  const menuRanchDot = document.getElementById('menu-ranch-dot');

  let snapshot = null;
  let clockOffset = 0;
  let selectedCrop = 'wheat';
  let selectedPlot = null;
  let selectedAnimal = null;
  let busy = false;
  let orchardOpen = false;
  let timer;
  let cropKey = '';
  let herdKey = null;

  const now = () => Date.now() + clockOffset;
  const farmState = () => snapshot?.growth?.farm;
  // 小院营造的设施等级和神奇口袋的温室大棚会缩短成熟时间，这里只改展示，结算仍由服务端按同一规则计算。
  const speed = () => {
    const upgrades = readEstate(snapshot?.growth?.estate).upgrades;
    const greenhouse = snapshot?.growth?.entertainment?.pocket?.greenhouse ? 0.2 : 0;
    return { farm: upgradeSpeed(upgrades.farm), greenhouse, ranch: upgradeSpeed(upgrades.ranch) };
  };

  function activeStatus() {
    if (kitchenDialog?.open) return kitchenStatus;
    if (ranchDialog?.open) return ranchStatus;
    if (farmDialog?.open) return farmStatus;
    return null;
  }

  function showMsg(msg) {
    const target = activeStatus();
    if (target) target.textContent = msg ?? '';
    announce?.(msg);
  }

  async function run(payload) {
    if (busy || !snapshot) return;
    busy = true;
    try {
      const res = await treasure().farm(payload, activeStatus());
      if (res?.growthEvent?.message) showMsg(res.growthEvent.message);
      return res;
    } finally {
      busy = false;
    }
  }

  function mountField(kind, id, label, landscape, layerClass) {
    const node = el('div', 'garden-prop ' + id);
    node.id = id;
    node.dataset.ground = '.95';
    const entry = btn('', () => open(kind), 'farm-field-entry');
    entry.setAttribute('aria-haspopup', 'dialog');
    entry.setAttribute('aria-controls', kind === 'ranch' ? 'ranch-dialog' : 'farm-dialog');
    const contents = el('span', layerClass);
    // 场景上的「可收 N」直接一键收获，不必先打开弹窗。
    const count = btn('', () => run({ op: kind === 'ranch' ? 'collect-all' : 'harvest-all' }), 'farm-harvest');
    count.hidden = true;
    node.append(landscape, entry, contents, fieldFrontSvg(kind, label), count);
    if (kind === 'farm') node.append(el('span', 'farm-scarecrow'));
    depthLayer.append(node);
    function updateCount(total, details = '') {
      count.hidden = !total;
      count.textContent = total ? '一键收获 ' + total : '';
      count.setAttribute('aria-label', total ? `一键收获 ${total} 份成熟${kind === 'ranch' ? '产物' : '作物'}` : '暂无可收获');
      entry.setAttribute('aria-label', '打开' + label + details + (total ? '，可收获 ' + total + ' 份' : ''));
    }
    updateCount(0);
    return { node, contents, updateCount };
  }

  const beds = mountField('farm', 'yard-farm-plot', '菜圃', farmBedSvg(), 'yard-plot-crops');
  const pen = mountField('ranch', 'yard-ranch-pen', '牧场', ranchPenSvg(), 'yard-ranch-herd');
  const feeder = btn('', () => open('ranch'), 'ranch-machine');
  feeder.hidden = true;
  feeder.append(ranchFeederSvg());
  feeder.setAttribute('aria-haspopup', 'dialog');
  placeInPen(feeder, FEEDER_SPOT);
  pen.contents.append(feeder);
  const kitchen = createKitchen(depthLayer, { now, getSnapshot: () => snapshot, open: slot => open('kitchen', null, null, slot), run, el, btn, fmtLeft });

  function syncSceneProps() {
    const f = farmState();
    if (!f) return;
    const t = now();
    // 倒计时每秒更新，只有品种、生长阶段或可收状态变化时才替换立绘，避免牛羊动画每秒从头开始。
    const stages = f.plots.map(plot => plot && cropStage(plot, t));
    const ready = f.animals.map(animal => animalReady(animal, t));
    const nextCrops = f.plots.map((plot, i) => plot && plot.crop + '-' + stages[i]).join('|');
    const nextHerd = (f.feeder?.wheat ?? '-') + ':' + f.animals.map((animal, i) => `${animal.id}-${animal.kind}-${animal.fed}-${ready[i]}`).join('|');
    if (nextCrops === cropKey && nextHerd === herdKey) return;
    const readyCrops = stages.filter(stage => stage === 'ready').length;
    const readyGoods = ready.filter(Boolean).length;
    if (nextCrops !== cropKey) {
      cropKey = nextCrops;
      const plants = PLOT_SLOTS.map(({ left, top, width, height, outline }, i) => {
        const plot = f.plots[i];
        const stage = stages[i];
        const slot = btn('', () => open('farm', i), 'plot-slot');
        placeAt(slot, [left, top]);
        slot.style.width = width / FIELD_SIZE.width * 100 + '%';
        slot.style.height = height / FIELD_SIZE.height * 100 + '%';
        slot.style.setProperty('--plot-outline', `polygon(${outline})`);
        slot.setAttribute('aria-haspopup', 'dialog');
        slot.setAttribute('aria-label', `第 ${i + 1} 块地，${plot ? CROPS[plot.crop].name + (stage === 'ready' ? '，可以收获' : '，生长中') : '空地，选择种子'}`);
        if (plot) {
          const plant = cropArt(plot.crop, stage);
          plant.classList.add('plot-crop', 'is-' + stage);
          slot.append(plant);
        }
        return slot;
      });
      beds.contents.replaceChildren(...plants);
      beds.updateCount(readyCrops, `，已种 ${f.plots.filter(Boolean).length} 块，共 ${FARM_PLOTS} 块`);
    }
    if (nextHerd !== herdKey) {
      herdKey = nextHerd;
      feeder.hidden = !f.feeder;
      feeder.classList.toggle('is-empty', f.feeder?.wheat === 0);
      feeder.setAttribute('aria-label', `投喂机剩余小麦 ${f.feeder?.wheat ?? 0} 份，打开牧场补粮`);
      const slots = HERD_SPOTS[f.animals.length - 1];
      pen.contents.dataset.size = String(f.animals.length);
      const animals = f.animals.map((animal, i) => {
        const wrap = btn('', () => open('ranch', null, animal.id), 'ranch-critter is-' + animal.kind);
        wrap.setAttribute('aria-haspopup', 'dialog');
        wrap.setAttribute('aria-label', RANCH_ANIMALS[animal.kind].name + (ready[i] ? '，可以收取' : animal.fed ? '，生产中' : '，等你喂食'));
        wrap.append(animalArt(animal.kind, i % 2 === 1));
        placeInPen(wrap, slots[i]);
        if (ready[i] || !animal.fed) {
          const bubble = el('i', 'ranch-bubble' + (ready[i] ? '' : ' is-hungry'), ready[i] ? RANCH_ANIMALS[animal.kind].productGlyph : '🌾');
          bubble.setAttribute('aria-hidden', 'true');
          wrap.append(bubble);
        }
        return wrap;
      });
      for (const animal of pen.contents.querySelectorAll('.ranch-critter')) animal.remove();
      feeder.before(...animals);
      pen.updateCount(readyGoods, `，已有 ${animals.length} 只，共可养 ${RANCH_CAPACITY} 只`);
    }
    if (menuFarmDot) {
      menuFarmDot.textContent = String(readyCrops);
      menuFarmDot.hidden = readyCrops === 0;
    }
    if (menuRanchDot) {
      menuRanchDot.textContent = String(readyGoods);
      menuRanchDot.hidden = readyGoods === 0;
    }
  }

  function renderWarehouse(target) {
    const f = farmState();
    const entries = Object.entries(f?.products ?? {}).filter(([k, n]) => Object.hasOwn(FARM_PRODUCTS, k) && n > 0);
    target.append(el('h3', '', `农牧仓库${entries.length ? '' : '（空）'}`));
    if (!entries.length) {
      target.append(el('p', 'growth-hint', '农场和牧场的收获都存在这里，可以卖出或留给饭店做菜。'));
      return;
    }
    const bar = el('div', 'yard-actions');
    const totalCoins = entries.reduce((sum, [k, n]) => sum + FARM_PRODUCTS[k].price * n, 0);
    bar.append(btn(`全部卖出 +${totalCoins} 沙币`, () => run({ op: 'sell-all-products' }), 'growth-action'));
    target.append(bar);
    for (const [id, qty] of entries) {
      const spec = FARM_PRODUCTS[id];
      const row = el('div', 'growth-row');
      const info = el('div');
      const edible = spec.stamina > 0 || spec.hp > 0 || spec.mana > 0;
      const parts = [];
      if (spec.stamina) parts.push(`沙沙体+${spec.stamina}`);
      if (spec.hp) parts.push(`随风命+${spec.hp}`);
      if (spec.mana) parts.push(`随风法+${spec.mana}`);
      const fruit = fruitArt(id);
      const name = el('strong', '', `${fruit ? '' : spec.glyph + ' '}${spec.name} ×${qty}`);
      if (fruit) name.prepend(fruit);
      info.append(name,
        el('small', '', `售价 ${spec.price} 沙币${parts.length ? ` · ${parts.join(' ')}` : ''}`),
      );
      const acts = el('div', 'fm-row-btns');
      if (edible) acts.append(btn(spec.stamina ? '享用' : '给随风', () => run({ op: 'eat-product', id }), 'growth-pick'));
      acts.append(btn(`卖 +${spec.price}`, () => run({ op: 'sell-product', id }), 'growth-action yard-recipe-btn'));
      row.append(info, acts);
      target.append(row);
    }
  }

  function seedBox(pick, withSelected) {
    const f = farmState();
    const box = el('div', 'fm-seed-groups');
    function choicesFor(crops) {
      const choices = el('div', 'fm-seed-grid');
      for (const crop of crops) {
        const locked = !isCropUnlocked(f, crop.id);
        const choice = btn('', () => {
          if (locked) run({ op: 'unlock-crop', crop: crop.id });
          else pick(crop);
        }, 'fm-seed-chip');
        if (withSelected && !locked) choice.setAttribute('aria-pressed', String(selectedCrop === crop.id));
        if (locked) choice.classList.add('is-locked');
        choice.append(cropArt(crop.id, 'ready'), el('strong', '', crop.name), el('small', '', locked
          ? `🔒 ${crop.unlockCost} 币解锁` : `${crop.seedCost}币 · ${Math.max(1, Math.round(crop.growMs * (1 - speed().farm) * (1 - speed().greenhouse) / 60000))}分`));
        const effects = [crop.stamina && `体+${crop.stamina}`, crop.hp && `命+${crop.hp}`, crop.mana && `法+${crop.mana}`].filter(Boolean).join(' ');
        if (crop.fruit) choice.append(el('small', 'fm-fruit-effects', effects));
        if (locked) choice.setAttribute('aria-label', `解锁${crop.name}，需要 ${crop.unlockCost} 沙币${crop.fruit ? `，食用效果：${effects}` : ''}`);
        choices.append(choice);
      }
      return choices;
    }
    box.append(el('h4', 'fm-seed-title', '普通作物'), choicesFor(CROP_LIST.filter(crop => !crop.unlockCost)));
    const orchard = el('details', 'fm-orchard');
    orchard.open = orchardOpen;
    orchard.addEventListener('toggle', () => { if (orchard.isConnected) orchardOpen = orchard.open; });
    const unlocked = FRUIT_LIST.filter(crop => isCropUnlocked(f, crop.id)).length;
    orchard.append(el('summary', '', `果种图鉴 · 已解锁 ${unlocked}/${FRUIT_LIST.length}`),
      el('p', 'growth-hint', '每种水果用沙币单独解锁。食用可恢复沙沙体力、柳随风生命或法力，也能给饭店供货。'), choicesFor(FRUIT_LIST));
    box.append(orchard, el('h4', 'fm-seed-title', '高级作物 · 沙币解锁'), choicesFor(CROP_LIST.filter(crop => crop.unlockCost && !crop.fruit)));
    return box;
  }

  function renderFarmPane(body) {
    const f = farmState();
    const t = now();
    const readyCount = f.plots.filter(p => p && t >= p.readyAt).length;
    const hasWaterable = f.plots.some(p => p && !p.watered && t < p.readyAt);
    body.append(el('p', 'growth-hint', `沙币余额：${snapshot.coins ?? 0} · 成熟后点「一键收获」统一入库 · 高级作物与水果需沙币逐种解锁。${speed().greenhouse ? ' 温室大棚生效中：作物成熟速度 +20%。' : ''}`));

    if (selectedPlot === null) {
      const quick = el('div', 'yard-actions fm-quick');
      const harvestAll = btn(readyCount ? `一键收获（${readyCount} 块成熟）` : '一键收获', () => run({ op: 'harvest-all' }), 'growth-action fm-harvest-all');
      harvestAll.disabled = !readyCount;
      quick.append(harvestAll);
      if (hasWaterable) quick.append(btn('一键浇水加速', () => run({ op: 'water-all' }), 'growth-pick'));
      quick.append(btn('去沙沙饭店', () => open('kitchen'), 'growth-pick'));
      body.append(quick);
    }

    if (selectedPlot !== null && !f.plots[selectedPlot]) {
      body.append(el('h3', '', `第 ${selectedPlot + 1} 块地 · 选择种子`));
      body.append(seedBox(crop => run({ op: 'plant', slot: selectedPlot, crop: crop.id }), false));
      return;
    }

    if (selectedPlot === null) {
      body.append(seedBox(crop => { selectedCrop = crop.id; render(); }, true));
    }

    // 6 格农田
    const grid = el('div', 'fm-plot-grid');
    for (let i = 0; i < FARM_PLOTS; i += 1) {
      if (selectedPlot !== null && selectedPlot !== i) continue;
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
          (stage === 'ready' ? fruitArt(plot.crop) : null) ?? cropStageSvg(plot.crop, stage),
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
    if (selectedPlot === null) renderWarehouse(body);
  }

  function renderFeeder(body, farm) {
    const panel = el('div', 'ranch-dispenser');
    const info = el('div');
    const controls = el('div', 'yard-actions');
    panel.append(ranchFeederSvg(), info);
    if (!farm.feeder) {
      info.append(el('strong', '', '自动投喂机'), el('small', '', '一次购买，永久使用。装入小麦后，领养和收取时自动喂食。'));
      const buy = btn(`购买 · ${FEEDER_PRICE} 沙币`, () => run({ op: 'buy-feeder' }));
      buy.disabled = snapshot.coins < FEEDER_PRICE;
      controls.append(buy);
    } else {
      const stored = farm.feeder.wheat;
      const max = Math.min(FEEDER_CAPACITY - stored, farm.products.wheat ?? 0);
      const gauge = el('progress');
      gauge.max = FEEDER_CAPACITY;
      gauge.value = stored;
      gauge.setAttribute('aria-label', '投喂机小麦余量');
      info.append(el('strong', '', `投喂机 · ${stored} / ${FEEDER_CAPACITY} 份`), gauge,
        el('small', '', '装粮后先喂待喂的动物，领养或收取后自动续喂。粮尽停喂，不扣沙币。'));
      for (const amount of new Set([1, 8, max])) {
        if (amount <= 0 || amount > max) continue;
        controls.append(btn(`装入 ${amount} 份`, () => run({ op: 'load-feeder', amount }), 'growth-pick'));
      }
      if (!max) controls.append(el('small', '', stored === FEEDER_CAPACITY ? '粮仓已满' : '仓库没有小麦，去菜圃种一些吧。'));
    }
    info.append(controls);
    body.append(panel);
  }

  async function slaughter(animal) {
    const spec = RANCH_ANIMALS[animal.kind];
    const extra = animalReady(animal, now()) ? `会同时收取${spec.productName}。` : animal.fed ? '未完成的生产将终止。' : '';
    if (!window.confirm(`确认让这只${spec.name}出栏？将获得 ${MEAT_YIELD[animal.kind]} 份鲜肉，动物将永久离开牧场。${extra}`)) return;
    await run({ op: 'slaughter', id: animal.id });
    if (ranchDialog.open && selectedAnimal === animal.id && !farmState().animals.some(a => a.id === animal.id)) {
      selectedAnimal = null;
      render();
    }
  }

  function renderRanchPane(body) {
    const f = farmState();
    const t = now();
    const coins = snapshot.coins ?? 0;
    const speedRatio = 1 - speed().ranch;
    const readyCount = f.animals.filter(a => animalReady(a, t)).length;
    const hungryCount = f.animals.filter(a => !a.fed).length;
    const overview = selectedAnimal === null;

    function feedButton(animal) {
      const cost = feedCost(f, animal ? 1 : hungryCount);
      const price = [cost.wheat && `小麦 ×${cost.wheat}`, cost.coins && `${cost.coins} 沙币`].filter(Boolean).join(' + ');
      const payload = animal ? { op: 'feed-animal', id: animal.id } : { op: 'feed-all' };
      const button = btn(animal ? '喂食' : `一键喂食 · ${hungryCount} 只`, () => run({ ...payload, ...cost }), 'growth-action ranch-feed');
      button.append(el('small', '', price));
      button.disabled = coins < cost.coins;
      return button;
    }

    body.append(el('p', 'growth-hint', `牧场 ${f.animals.length}/${RANCH_CAPACITY} · 小麦 ${f.products.wheat ?? 0} 份 · 沙币 ${coins}`),
      el('p', 'ranch-guide', `喂一餐产一份。手动喂食优先用 1 份小麦，不足时每只花 ${FEED_COST_COINS} 沙币买饲料。`));
    if (overview) renderFeeder(body, f);
    if (overview && f.animals.length) {
      const quick = el('div', 'yard-actions ranch-quick');
      const collect = btn(readyCount ? `一键收取 · ${readyCount} 份` : '暂无可收取', () => run({ op: 'collect-all' }));
      collect.disabled = !readyCount;
      quick.append(collect);
      if (hungryCount) quick.append(feedButton(null));
      body.append(quick);
    } else if (!overview) {
      body.append(btn('查看全部动物', () => open('ranch'), 'growth-pick ranch-back'));
    }

    if (f.animals.length) {
      body.append(el('h3', '', overview ? `牧场伙伴 · ${hungryCount} 只待喂` : '牧场伙伴'));
      for (const animal of f.animals) {
        if (!overview && animal.id !== selectedAnimal) continue;
        const spec = RANCH_ANIMALS[animal.kind];
        const row = el('div', 'growth-row');
        const thumb = el('span', 'fm-animal-thumb');
        thumb.append(animalThumb(animal.kind));
        const info = el('div');
        info.append(el('strong', '', spec.name));
        row.append(thumb, info);
        if (animalReady(animal, t)) {
          info.append(el('small', '', `${spec.productGlyph} ${spec.productName}可收取`));
          row.append(btn('收取', () => run({ op: 'collect', id: animal.id }), 'growth-action yard-recipe-btn'));
        } else if (!animal.fed) {
          row.classList.add('ranch-hungry');
          const duration = Math.min(animal.remainingMs ?? Infinity, Math.round(spec.produceMs * speedRatio));
          info.append(el('small', '', '待喂食 · 已停产'), el('small', '', `喂后 ${fmtLeft(duration)} 产${spec.productName}`));
          row.append(feedButton(animal));
        } else {
          const cd = el('small', 'fm-cd', `还需 ${fmtLeft(animal.readyAt - t)}`);
          cd.dataset.readyAt = String(animal.readyAt);
          info.append(el('small', '', animal.kind === 'pig' ? '正在找松露' : `正在产${spec.productName}`), cd);
          row.append(el('span', 'growth-done', '已喂饱'));
        }
        const release = btn(`出栏 · 鲜肉 ×${MEAT_YIELD[animal.kind]}`, () => slaughter(animal), 'ranch-release');
        release.setAttribute('aria-label', `${spec.name}出栏，获得鲜肉 ${MEAT_YIELD[animal.kind]} 份`);
        info.append(release);
        body.append(row);
      }
    }
    if (!overview) return;
    body.append(el('h3', '', '领养动物'));
    for (const spec of Object.values(RANCH_ANIMALS)) {
      const unlocked = isAnimalUnlocked(f, spec.id);
      const row = el('div', 'growth-row');
      const thumb = el('span', 'fm-animal-thumb');
      thumb.append(animalThumb(spec.id));
      const info = el('div');
      info.append(el('strong', '', `${spec.name} · ${spec.cost} 沙币`),
        el('small', '', `约 ${Math.round(spec.produceMs * speedRatio / 60000)} 分钟收取${spec.productName}，售价 ${spec.productPrice} 沙币`),
        el('small', '', `出栏可得鲜肉 ×${MEAT_YIELD[spec.id]}`));
      const action = unlocked
        ? btn('领养', () => run({ op: 'buy-animal', id: spec.id }), 'growth-action yard-recipe-btn')
        : btn(`解锁 ${spec.unlockCost}`, () => run({ op: 'unlock-animal', id: spec.id }), 'growth-pick');
      action.disabled = unlocked ? f.animals.length >= RANCH_CAPACITY || coins < spec.cost : coins < spec.unlockCost;
      row.append(thumb, info, action);
      body.append(row);
    }
    renderWarehouse(body);
  }

  function render() {
    if (!snapshot) return;
    if (farmDialog?.open && farmBody) {
      farmBody.replaceChildren();
      renderFarmPane(farmBody);
    }
    if (ranchDialog?.open && ranchBody) {
      ranchBody.replaceChildren();
      renderRanchPane(ranchBody);
    }
  }

  function startTicker() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden) return;
      if (farmState()) syncSceneProps();
      kitchen.tick();
      const openList = [];
      if (farmDialog?.open) openList.push([farmDialog, '']);
      if (ranchDialog?.open) openList.push([ranchDialog, '还需 ']);
      if (!openList.length) return;
      let becameReady = false;
      for (const [dlg, prefix] of openList) {
        dlg.querySelectorAll('.fm-cd').forEach(node => {
          const target = Number(node.dataset.readyAt);
          const left = target - now();
          if (left <= 0) becameReady = true;
          else node.textContent = prefix + fmtLeft(left);
        });
      }
      if (becameReady) render();
    }, 1000);
  }

  function open(nextTab = 'farm', plot = null, animal = null, orderSlot = null) {
    selectedPlot = nextTab === 'farm' ? plot : null;
    selectedAnimal = nextTab === 'ranch' ? animal : null;
    treasure()?.putAwayTools?.();
    const [target, targetStatus] = nextTab === 'kitchen' ? [kitchenDialog, kitchenStatus]
      : nextTab === 'ranch' ? [ranchDialog, ranchStatus] : [farmDialog, farmStatus];
    for (const other of [farmDialog, ranchDialog, kitchenDialog]) if (other !== target && other?.open) other.close();
    if (targetStatus) targetStatus.textContent = '';
    if (target && !target.open) target.showModal();
    if (target === kitchenDialog) {
      kitchen.select(orderSlot);
    } else render();
    startTicker();
  }

  function bindDialog(dlg, closeId) {
    document.getElementById(closeId)?.addEventListener('click', () => dlg?.close());
    dlg?.addEventListener('click', e => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
  }
  bindDialog(farmDialog, 'farm-close');
  bindDialog(ranchDialog, 'ranch-close');
  bindDialog(kitchenDialog, 'kitchen-close');
  document.getElementById('kitchen-to-farm')?.addEventListener('click', () => open('farm'));

  function accept(treasureState, time) {
    snapshot = treasureState;
    clockOffset = time == null ? 0 : time - Date.now();
    syncSceneProps();
    kitchen.tick(true);
    if (farmDialog?.open || ranchDialog?.open) render();
    startTicker();
  }

  return { accept, open, fields: [beds.node, pen.node] };
}
