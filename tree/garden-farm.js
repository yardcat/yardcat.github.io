import {
  CROPS, CROP_LIST, FARM_PLOTS, FARM_PRODUCTS, FEED_COST_COINS, FEEDER_CAPACITY, FEEDER_PRICE, FLOWER_LIST, FRUIT_LIST, MEAT_YIELD,
  RANCH_ANIMALS, RANCH_CAPACITY, SOILS, VASE_PRICES, WATER_SPEED_RATIO, animalReady, canPlaceFlower, cropGrowMs, cropStage, feedCost,
  isAnimalUnlocked, isCropUnlocked, plantingPlan, soilAt,
} from './farm-rules.mjs?v=1.9.0';
import {
  FIELD_SIZE, PLOT_SLOTS, cropStageSvg, farmBedSvg, fieldFrontSvg, ranchAnimalSvg, ranchFeederSvg, ranchPenSvg, vaseSvg,
} from './farm-art.js?v=1.15.0';
import { SHOP_COPY } from './garden-copy.mjs?v=1.9.0';
import { createKitchen } from './garden-kitchen.js?v=1.9.4';
import { readEstate, upgradeSpeed } from './estate-rules.mjs?v=1.0.2';

const SPRITE_CROPS = { wheat: 0, carrot: 1, pumpkin: 3, strawberry: 4, sapling: 5 };
// 向日葵与其他花枝共用独立插画，保留旧图集各格的原始编号。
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
  const { treasure, announce, flowers } = hooks;
  const farmDialog = document.getElementById('farm-dialog');
  const farmBody = document.getElementById('farm-body');
  const farmPlots = document.getElementById('farm-plots');
  const sowDock = document.getElementById('farm-sow-dock');
  const farmStatus = document.getElementById('farm-status');
  const farmCoins = document.getElementById('farm-coins');
  const farmPlant = document.getElementById('farm-plant');
  const farmTabs = farmDialog.querySelectorAll('[data-pane]');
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
  let farmPane = 'seeds';
  let selectedAnimal = null;
  let busy = false;
  const openSeedGroups = new Set();
  let timer;
  let cropKey = '';
  let soilKey = Array(FARM_PLOTS).fill('normal').join('|');
  let herdKey = null;

  const now = () => Date.now() + clockOffset;
  const farmState = () => snapshot?.growth?.farm;
  // 小院营造的设施等级和神奇口袋的温室大棚会缩短成熟时间，这里只改展示，结算仍由服务端按同一规则计算。
  const speed = () => {
    const upgrades = readEstate(snapshot?.growth?.estate).upgrades;
    const greenhouse = Boolean(snapshot?.growth?.entertainment?.pocket?.greenhouse);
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
      const unit = kind === 'ranch' ? '份产物' : '块菜地';
      count.setAttribute('aria-label', total ? `一键收获 ${total} ${unit}` : '暂无可收获');
      entry.setAttribute('aria-label', '打开' + label + details + (total ? '，可收获 ' + total + ' ' + unit : ''));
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
  const kitchen = createKitchen(depthLayer, { now, getSnapshot: () => snapshot, open: slot => open('kitchen', null, null, slot), run, announce, el, btn, fmtLeft });

  function syncSceneProps() {
    const f = farmState();
    if (!f) return;
    const t = now();
    // 倒计时每秒更新，只有品种、生长阶段或可收状态变化时才替换立绘，避免牛羊动画每秒从头开始。
    const stages = f.plots.map(plot => plot && cropStage(plot, t));
    const ready = f.animals.map(animal => animalReady(animal, t));
    const nextSoils = f.plots.map((_, i) => soilAt(f, i).id).join('|');
    const nextCrops = nextSoils + ':' + f.plots.map((plot, i) => plot && plot.crop + '-' + stages[i]).join('|');
    const nextHerd = (f.feeder?.wheat ?? '-') + ':' + f.animals.map((animal, i) => `${animal.id}-${animal.kind}-${animal.fed}-${ready[i]}`).join('|');
    if (nextCrops === cropKey && nextHerd === herdKey) return;
    const readyCrops = stages.filter(stage => stage === 'ready').length;
    const readyGoods = ready.filter(Boolean).length;
    if (nextCrops !== cropKey) {
      cropKey = nextCrops;
      if (nextSoils !== soilKey) {
        soilKey = nextSoils;
        beds.node.querySelector('.farm-bed-svg').replaceWith(farmBedSvg(f));
      }
      if (farmDialog.open) updateFarmActions(f, t);
      const plants = PLOT_SLOTS.map(({ left, top, width, height, outline }, i) => {
        const plot = f.plots[i];
        const stage = stages[i];
        const slot = btn('', () => open('farm', i), 'plot-slot');
        const soil = soilAt(f, i);
        placeAt(slot, [left, top]);
        slot.style.width = width / FIELD_SIZE.width * 100 + '%';
        slot.style.height = height / FIELD_SIZE.height * 100 + '%';
        slot.style.setProperty('--plot-outline', `polygon(${outline})`);
        slot.setAttribute('aria-haspopup', 'dialog');
        slot.setAttribute('aria-label', `第 ${i + 1} 块${soil.name}，${plot ? CROPS[plot.crop].name + (stage === 'ready' ? '，可以收获' : '，生长中') : '空地，选择种子'}`);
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

  function closeWarehouse() {
    if (farmDialog.open) farmDialog.close();
    if (ranchDialog.open) ranchDialog.close();
  }

  function arrangeFlower(crop, id) {
    if (busy) return;
    closeWarehouse();
    flowers.start({ crop, id });
  }

  const hasEmptyVase = () => Object.keys(VASE_PRICES).some(id => snapshot.goods?.[id] > 0);

  function vaseButton(crop, slot) {
    const harvest = slot !== undefined;
    const button = btn(harvest ? '收获并插瓶' : '插瓶', async () => {
      if (busy) return;
      if (harvest) {
        const result = await run({ op: 'harvest', slot });
        if (!result?.growthEvent || !farmDialog.open) return;
      }
      flowers.openVase({ crop, leave: closeWarehouse });
    }, 'growth-pick fm-arrange');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'vase-dialog');
    return button;
  }

  function renderWarehouse(target) {
    const f = farmState();
    const entries = Object.entries(f?.products ?? {}).filter(([k, n]) => Object.hasOwn(FARM_PRODUCTS, k) && n > 0);
    target.append(el('h3', '', `农牧仓库${entries.length ? '' : '（空）'}`));
    // 换屏幕后即使花或花瓶被建筑挡住，也能从仓库重新布置。
    if (f?.placedFlowers?.length) {
      const placed = el('details', 'fm-seed-catalog fm-flowers');
      placed.append(el('summary', '', `院里的花与花瓶 · ${f.placedFlowers.length} 件 · 布置或收回`));
      placed.addEventListener('toggle', () => {
        if (!placed.open || placed.querySelector('.fm-seed-grid')) return;
        const grid = el('div', 'fm-seed-grid');
        for (const { id, crop, vase, stems } of f.placedFlowers) {
          const choice = btn('', () => arrangeFlower(crop, id), 'fm-seed-chip');
          if (vase) {
            const names = stems.map(key => CROPS[key].name).join('、') || '空瓶';
            choice.append(vaseSvg(vase, stems, !stems.length), el('strong', '', SHOP_COPY[vase].name), el('small', '', names));
          } else choice.append(cropStageSvg(crop, 'ready'), el('strong', '', CROPS[crop].name));
          grid.append(choice);
        }
        placed.append(grid);
      });
      target.append(placed);
    }
    if (!entries.length) {
      target.append(el('p', 'growth-hint', '收获的花可以插瓶或摆在草地上，食材可以留给饭店做菜，也可以在这里卖出。'));
      return;
    }
    const bar = el('div', 'yard-actions');
    const hasVase = hasEmptyVase();
    if (!hasVase && entries.some(([id]) => canPlaceFlower(id))) {
      bar.append(btn('去商店选花瓶', () => {
        if (busy) return;
        closeWarehouse();
        treasure().openShop('vases');
      }, 'growth-pick'));
    }
    const totalCoins = entries.reduce((sum, [k, n]) => sum + FARM_PRODUCTS[k].price * n, 0);
    bar.append(btn(`全部卖出 +${totalCoins} 沙币`, () => run({ op: 'sell-all-products' }), 'growth-action'));
    target.append(bar);
    for (const [id, qty] of entries) {
      const spec = FARM_PRODUCTS[id];
      const row = el('div', 'growth-row');
      const info = el('div');
      const edible = spec.stamina > 0 || spec.hp > 0 || spec.mana > 0;
      const parts = [];
      if (spec.stamina) parts.push(`体力+${spec.stamina}`);
      if (spec.hp) parts.push(`生命+${spec.hp}`);
      if (spec.mana) parts.push(`法力+${spec.mana}`);
      const flower = canPlaceFlower(id);
      if (flower) {
        row.classList.add('fm-flower-product');
        row.append(cropStageSvg(id, 'ready'));
      }
      const fruit = fruitArt(id);
      const name = el('strong', '', `${fruit || flower ? '' : spec.glyph + ' '}${spec.name} ×${qty}`);
      if (fruit) name.prepend(fruit);
      info.append(name,
        el('small', '', `售价 ${spec.price} 沙币${parts.length ? ` · ${parts.join(' ')}` : ''}`),
      );
      const acts = el('div', 'fm-row-btns');
      if (flower && hasVase) acts.append(vaseButton(id));
      if (flower) acts.append(btn('摆放', () => arrangeFlower(id), 'growth-pick fm-arrange'));
      if (edible) acts.append(btn('给随风', () => run({ op: 'eat-product', id }), 'growth-pick'));
      acts.append(btn(`卖 +${spec.price}`, () => run({ op: 'sell-product', id }), 'growth-action yard-recipe-btn'));
      row.append(info, acts);
      target.append(row);
    }
  }

  function updateFarmActions(f, t) {
    const spec = CROPS[selectedCrop];
    const plan = plantingPlan(f, spec);
    const coins = snapshot.coins ?? 0;
    farmCoins.textContent = `${coins} 沙币`;
    if (farmPane === 'soils') farmStatus.dataset.hint = '点选一块空地，再选择要购买的土地。';
    else if (farmPane === 'stock') farmStatus.dataset.hint = '收获的花可以插瓶或摆在草地上，食材可以留给饭店做菜。';
    else if (!plan.slots.length) farmStatus.dataset.hint = '菜地已种满，成熟后可一键收获。';
    else if (coins < plan.cost) farmStatus.dataset.hint = `种满空地还差 ${plan.cost - coins} 沙币，可改为单块播种。`;
    else farmStatus.dataset.hint = '选好种子后可一键播种，长按种子可拖到上方空地。';
    farmPlant.disabled = !plan.slots.length || coins < plan.cost;
    farmPlant.querySelector('small').textContent = !plan.slots.length ? '没有空地'
      : `${spec.name} ${plan.slots.length}块 · ${plan.cost}币`;
    farmPlant.onclick = () => run({ op: 'plant-all', crop: spec.id, quote: plan.quote });
  }

  function soilLabel(soil, text = soil.name) {
    const label = el('span', 'fm-soil-label', text);
    label.dataset.soil = soil.id;
    return label;
  }

  function yieldLabel(crop, soil) {
    return crop.sellCoins > 0 ? `${crop.name} ×${soil.yield}` : `木材 ×${crop.bonusCount * soil.yield}`;
  }

  function seedBox(f, body) {
    const { farm, greenhouse } = speed();
    const empty = plantingPlan(f, CROPS[selectedCrop]).slots;
    const soil = selectedPlot === null ? SOILS.normal : soilAt(f, selectedPlot);
    const minutes = crop => Math.round(cropGrowMs(crop, soil, farm, greenhouse) / 60000);
    const box = el('div', 'fm-seed-groups');
    const single = btn('', () => run({ op: 'plant', slot: selectedPlot, crop: selectedCrop, quote: soil.id }));
    single.dataset.focus = 'plant';
    const preview = el('small', 'fm-sow-preview');
    const target = el('select', 'fm-target');
    target.setAttribute('aria-label', '单块播种位置');
    target.dataset.focus = 'target';
    target.disabled = !empty.length;
    if (!empty.length) target.append(el('option', '', '暂无空地'));
    for (const i of empty) {
      const option = el('option', '', `第 ${i + 1} 块 · ${soilAt(f, i).name}`);
      option.value = String(i);
      option.selected = i === selectedPlot;
      target.append(option);
    }
    target.addEventListener('change', () => {
      selectedPlot = Number(target.value);
      render();
    });
    const row = el('div', 'fm-single');
    row.append(target, single, preview);
    if (selectedPlot !== null && empty.includes(selectedPlot)) body.append(row);

    // 只改选中态和报价，长列表不重建，键盘焦点和果种图鉴的阅读位置都保留。
    function selectCrop(crop) {
      selectedCrop = crop.id;
      for (const chip of box.querySelectorAll('[data-crop]')) {
        chip.setAttribute('aria-pressed', String(chip.dataset.crop === crop.id));
      }
      single.textContent = `种${crop.name} · ${crop.seedCost}币`;
      single.disabled = !empty.length || snapshot.coins < crop.seedCost;
      preview.textContent = empty.length
        ? `约 ${minutes(crop)} 分钟成熟 · 收获${yieldLabel(crop, soil)}${greenhouse ? ' · 温室生效' : ''}`
        : '菜地已种满，种子用时按普通地显示。';
      updateFarmActions(f, now());
    }

    function choicesFor(crops) {
      const choices = el('div', 'fm-seed-grid');
      for (const crop of crops) {
        const locked = !isCropUnlocked(f, crop.id);
        const choice = btn('', () => {
          if (locked) run({ op: 'unlock-crop', crop: crop.id });
          else {
            farmStatus.textContent = '';
            selectCrop(crop);
          }
        }, 'fm-seed-chip');
        choice.dataset.focus = crop.id;
        if (locked) choice.classList.add('is-locked');
        else {
          choice.dataset.crop = crop.id;
          choice.setAttribute('aria-pressed', String(selectedCrop === crop.id));
          choice.draggable = true;
          choice.addEventListener('dragstart', event => {
            event.dataTransfer.setData('text/plain', crop.id);
            event.dataTransfer.effectAllowed = 'copy';
          });
          let touchStart = null;
          let ghost = null;
          let suppressClick = false;
          choice.addEventListener('click', event => {
            if (suppressClick) {
              event.preventDefault();
              event.stopImmediatePropagation();
              suppressClick = false;
            }
          }, true);
          choice.addEventListener('touchstart', event => {
            const touch = event.touches[0];
            touchStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
          }, { passive: true });
          choice.addEventListener('touchmove', event => {
            if (!touchStart || event.touches.length !== 1) return;
            const touch = event.touches[0];
            if (!ghost && (Date.now() - touchStart.time < 250 || Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) < 12)) return;
            if (!ghost) {
              ghost = el('div', 'fm-drag-ghost', crop.name);
              farmDialog.append(ghost);
            }
            event.preventDefault();
            ghost.style.left = touch.clientX + 'px';
            ghost.style.top = touch.clientY + 'px';
          }, { passive: false });
          const finishTouch = event => {
            if (ghost) {
              const touch = event.changedTouches[0];
              const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('[data-farm-slot]');
              ghost.remove();
              ghost = null;
              suppressClick = true;
              setTimeout(() => { suppressClick = false; }, 700);
              if (event.type !== 'touchcancel' && target && !farmState().plots[Number(target.dataset.farmSlot)]) {
                const slot = Number(target.dataset.farmSlot);
                run({ op: 'plant', slot, crop: crop.id, quote: soilAt(farmState(), slot).id });
              }
            }
            touchStart = null;
          };
          choice.addEventListener('touchend', finishTouch);
          choice.addEventListener('touchcancel', finishTouch);
        }
        choice.append(cropArt(crop.id, 'ready'), el('strong', '', crop.name), el('small', '', locked
          ? `解锁 ${crop.unlockCost}币` : `${crop.seedCost}币 · ${minutes(crop)}分`));
        if (crop.flower) choice.append(el('small', '', `售价 ${crop.sellCoins} 币`));
        const effects = [crop.stamina && `体+${crop.stamina}`, crop.hp && `命+${crop.hp}`, crop.mana && `法+${crop.mana}`].filter(Boolean).join(' ');
        if (crop.fruit) choice.append(el('small', 'fm-fruit-effects', effects));
        if (locked) choice.setAttribute('aria-label', `解锁${crop.name}，需要 ${crop.unlockCost} 沙币${crop.fruit ? '，食用效果：' + effects : ''}`);
        choices.append(choice);
      }
      return choices;
    }
    // 收起的图鉴不创建整组插画。浇水、收获等操作刷新菜单时，保留展开状态。
    function seedGroup(kind, title, hint, crops) {
      const group = el('details', `fm-seed-catalog fm-${kind}`);
      const heading = el('summary', '', title);
      heading.dataset.focus = kind;
      group.append(heading, el('p', 'growth-hint', hint));
      group.open = openSeedGroups.has(kind);
      if (group.open) group.append(choicesFor(crops));
      group.addEventListener('toggle', () => {
        if (!group.isConnected) return;
        if (group.open) {
          openSeedGroups.add(kind);
          if (!group.querySelector('.fm-seed-grid')) group.append(choicesFor(crops));
        } else openSeedGroups.delete(kind);
      });
      return group;
    }

    const fieldCrops = CROP_LIST.filter(crop => !crop.fruit && !crop.flower);
    const unlocked = FRUIT_LIST.filter(crop => isCropUnlocked(f, crop.id)).length;
    box.append(
      el('h4', 'fm-seed-title', '普通作物'), choicesFor(fieldCrops.filter(crop => !crop.unlockCost)),
      seedGroup('flowers', `鲜花 · ${FLOWER_LIST.length} 种`,
        '收获的花可以插瓶、摆在草地上或卖出。每枝另得 1 份鲜花材料。', FLOWER_LIST),
      seedGroup('orchard', `果种图鉴 · 已解锁 ${unlocked}/${FRUIT_LIST.length}`,
        '花沙币永久解锁果种。水果可以恢复柳随风的体力、生命或法力，也能给饭店供货。', FRUIT_LIST),
      el('h4', 'fm-seed-title', '高级作物 · 沙币解锁'), choicesFor(fieldCrops.filter(crop => crop.unlockCost)),
    );
    body.append(box);
    selectCrop(CROPS[selectedCrop]);
  }

  function renderSoils(f, body) {
    const slot = selectedPlot ?? 0;
    const current = soilAt(f, slot);
    const grid = el('div', 'fm-soil-grid');
    for (const [i, plot] of f.plots.entries()) {
      const soil = soilAt(f, i);
      const tile = btn('', () => {
        selectedPlot = i;
        render();
      }, 'growth-pick');
      tile.dataset.focus = 'soil-' + i;
      tile.setAttribute('aria-pressed', String(i === slot));
      tile.append(soilLabel(soil, `${i + 1} · ${soil.name}`), el('small', '', plot ? CROPS[plot.crop].name : '空地'));
      grid.append(tile);
    }
    body.append(grid, el('h3', '', `第 ${slot + 1} 块 · ${current.name}`),
      el('p', 'growth-hint', f.plots[slot] ? '请收获后再升级这块地，或选择其他空地。'
        : '每块地单独购买，永久生效。升级只补差价，无法降级。用时和产量均以普通地为准。'));
    for (const soil of Object.values(SOILS)) {
      if (!soil.price) continue;
      const cost = soil.price - current.price;
      const row = el('div', 'growth-row fm-upgrade');
      const info = el('div');
      info.append(soilLabel(soil), el('small', '', `成熟用时 ×${soil.time} · 产量 ×${soil.yield}`));
      const buy = btn(cost > 0 ? `${current.price ? '补' : '买'} ${cost} 沙币` : cost === 0 ? '当前土地' : '已超过', () => {
        if (window.confirm(`花 ${cost} 沙币将第 ${slot + 1} 块地升级为${soil.name}？成熟用时变为普通地的 ${soil.time} 倍，产量为 ${soil.yield} 倍。购买后不能降级。`)) {
          run({ op: 'buy-soil', slot, soil: soil.id, cost });
        }
      });
      buy.disabled = cost <= 0 || Boolean(f.plots[slot]) || snapshot.coins < cost;
      row.append(info, buy);
      body.append(row);
    }
  }

  function renderPlots(f, body, t) {
    const grid = el('div', 'fm-plot-grid');
    const { farm, greenhouse } = speed();
    const seed = CROPS[selectedCrop];
    for (const [i, plot] of f.plots.entries()) {
      if (i !== selectedPlot) continue;
      const soil = soilAt(f, i);
      const card = el('div', 'fm-plot-card');
      if (selectedPlot === i) card.classList.add('is-current');
      card.append(soilLabel(soil, `${i + 1} · ${soil.name}`));
      if (!plot) {
        const plant = btn(`种${seed.name}`, () => run({ op: 'plant', slot: i, crop: seed.id, quote: soil.id }), 'growth-pick');
        plant.disabled = snapshot.coins < seed.seedCost;
        const minutes = Math.round(cropGrowMs(seed, soil, farm, greenhouse) / 60000);
        card.append(el('span', 'fm-plot-empty', '空菜地'), el('strong', '', `产量 ×${soil.yield}`),
          el('small', 'fm-cd-info', `约 ${minutes} 分钟`), plant);
      } else {
        const spec = CROPS[plot.crop];
        const stage = cropStage(plot, t);
        card.classList.add('is-' + stage);
        card.append(cropArt(plot.crop, stage), el('strong', '', yieldLabel(spec, soil)));
        if (stage === 'ready') {
          card.append(el('small', 'fm-cd-info', '已成熟'), btn('收获', () => run({ op: 'harvest', slot: i }), 'growth-action'));
          if (canPlaceFlower(plot.crop)) {
            card.append(btn('收获并摆放', async () => {
              const result = await run({ op: 'harvest', slot: i });
              if (result?.growthEvent && farmDialog.open) arrangeFlower(plot.crop);
            }, 'growth-pick'));
            if (hasEmptyVase()) card.append(vaseButton(plot.crop, i));
          }
        } else {
          const cd = el('small', 'fm-cd', fmtLeft(plot.readyAt - t));
          cd.dataset.readyAt = String(plot.readyAt);
          card.append(cd);
          if (!plot.watered) card.append(btn('浇水', () => run({ op: 'water', slot: i }), 'growth-pick'));
          else card.append(el('span', 'growth-done', '已浇水'));
        }
      }
      const action = card.querySelector('button');
      if (action) action.dataset.focus = 'slot-' + i;
      grid.append(card);
    }
    body.append(el('p', 'growth-hint', `当前选种 ${seed.name} · 每块 ${seed.seedCost} 沙币。每块地可浇一次水，剩余用时缩短 ${WATER_SPEED_RATIO * 100}%。`), grid);
  }

  function updateSowVisibility() {
    const seeds = farmBody.querySelector('.fm-seed-groups');
    const view = farmBody.getBoundingClientRect();
    const area = seeds?.getBoundingClientRect();
    sowDock.hidden = farmPane !== 'seeds' || selectedPlot !== null || !area || area.bottom <= view.top || area.top >= view.bottom;
  }

  function renderFixedPlots(f, t) {
    farmPlots.replaceChildren();
    for (const [i, plot] of f.plots.entries()) {
      const stage = plot && cropStage(plot, t);
      const tile = btn('', () => {
        selectedPlot = selectedPlot === i ? null : i;
        if (farmPane !== 'soils') farmPane = selectedPlot === null || !f.plots[i] ? 'seeds' : 'plots';
        render(true);
        farmPlots.querySelector(`[data-farm-slot="${i}"]`)?.focus();
      }, 'fm-fixed-plot' + (stage ? ' is-' + stage : ''));
      tile.dataset.farmSlot = String(i);
      tile.setAttribute('aria-pressed', String(selectedPlot === i));
      tile.setAttribute('aria-label', `第 ${i + 1} 块地，${soilAt(f, i).name}，${plot ? CROPS[plot.crop].name + (stage === 'ready' ? '，可以收获' : '，生长中') : '空地'}`);
      if (plot) {
        tile.append(cropArt(plot.crop, stage), el('span', '', CROPS[plot.crop].name));
        if (stage === 'ready') tile.append(el('small', '', '可收获'));
        else {
          const cd = el('small', 'fm-cd', fmtLeft(plot.readyAt - t));
          cd.dataset.readyAt = String(plot.readyAt);
          tile.append(cd);
        }
      } else tile.append(soilLabel(soilAt(f, i), String(i + 1)), el('small', '', '空地'));
      tile.addEventListener('dragover', event => {
        if (farmState().plots[i]) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        tile.classList.add('is-drop-target');
      });
      tile.addEventListener('dragleave', () => tile.classList.remove('is-drop-target'));
      tile.addEventListener('drop', event => {
        event.preventDefault();
        tile.classList.remove('is-drop-target');
        const crop = event.dataTransfer.getData('text/plain');
        if (Object.hasOwn(CROPS, crop) && isCropUnlocked(farmState(), crop) && !farmState().plots[i]) {
          run({ op: 'plant', slot: i, crop, quote: soilAt(farmState(), i).id });
        }
      });
      farmPlots.append(tile);
    }
  }

  function renderFarmPane(body) {
    const f = farmState();
    const t = now();
    if (!isCropUnlocked(f, selectedCrop)) selectedCrop = 'wheat';
    renderFixedPlots(f, t);
    for (const tab of farmTabs) tab.setAttribute('aria-pressed', String(tab.dataset.pane === farmPane));
    if (farmPane === 'seeds') return seedBox(f, body);
    updateFarmActions(f, t);
    if (farmPane === 'plots') {
      if (selectedPlot === null) body.append(el('p', 'growth-hint', '请先选择上方的一块菜地。'));
      else renderPlots(f, body, t);
    }
    if (farmPane === 'soils') renderSoils(f, body);
    if (farmPane === 'stock') renderWarehouse(body);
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

  function render(resetFarm = false) {
    if (!snapshot) return;
    if (farmDialog?.open && farmBody) {
      // 先在离屏片段中装好内容，再替换。解锁种子或同步快照时避免滚动容器被清空后回到顶部。
      const top = resetFarm ? 0 : farmBody.scrollTop;
      const focus = !resetFarm && farmBody.contains(document.activeElement) && document.activeElement.dataset.focus;
      const content = document.createDocumentFragment();
      renderFarmPane(content);
      farmBody.replaceChildren(content);
      if (focus) farmBody.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
      farmBody.scrollTop = top;
      updateSowVisibility();
      if (resetFarm && farmPane === 'plots') {
        farmBody.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' });
      }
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
    if (nextTab === 'farm') farmPane = plot !== null && farmState()?.plots[plot] ? 'plots' : 'seeds';
    selectedAnimal = nextTab === 'ranch' ? animal : null;
    treasure()?.putAwayTools?.();
    const [target, targetStatus] = nextTab === 'kitchen' ? [kitchenDialog, kitchenStatus]
      : nextTab === 'ranch' ? [ranchDialog, ranchStatus] : [farmDialog, farmStatus];
    for (const other of [farmDialog, ranchDialog, kitchenDialog]) if (other !== target && other?.open) other.close();
    if (targetStatus) targetStatus.textContent = '';
    if (target && !target.open) target.showModal();
    if (target === kitchenDialog) {
      kitchen.select(orderSlot);
    } else render(true);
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
  for (const tab of farmTabs) {
    tab.addEventListener('click', () => {
      if (farmPane === tab.dataset.pane) return;
      farmPane = tab.dataset.pane;
      farmStatus.textContent = '';
      render(true);
    });
  }
  farmBody.addEventListener('scroll', updateSowVisibility, { passive: true });
  document.getElementById('farm-to-kitchen').addEventListener('click', () => open('kitchen'));
  document.getElementById('kitchen-to-farm')?.addEventListener('click', () => open('farm'));

  function accept(treasureState, time) {
    snapshot = treasureState;
    clockOffset = time == null ? 0 : time - Date.now();
    flowers.sync(farmState(), snapshot.goods);
    syncSceneProps();
    kitchen.tick(true);
    if (farmDialog?.open || ranchDialog?.open) render();
    startTicker();
  }

  return { accept, open, fields: [beds.node, pen.node] };
}
