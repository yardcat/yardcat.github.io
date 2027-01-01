import {
  CROPS, FLOWER_GROUND, VASE_CAPACITY, VASE_PRICES, canPlaceFlower, flowerSpotError, flowerStock, sameVase,
} from './farm-rules.mjs?v=1.10.0';
import { cropStageSvg, vaseSvg, vaseThumbnail } from './farm-art.js?v=1.15.2';
import { SHOP_COPY } from './garden-copy.mjs?v=1.10.0';

const OBSTACLES = [
  '.yard-farm-plot', '.yard-ranch-pen', '.yard-kitchen-stall', '.yard-shasha-house', '.yard-tower',
  '.yard-decor', '.basking-stone', '.campfire', '.christmas-tree', '.christmas-presents', '.winter-snowman',
  '.yard-plot', '.yard-doll', '.tree-drop', '#firework-launch',
].join(', ');

function drawVase(node, { vase, stems }) {
  node.dataset.vase = vase;
  node.dataset.stems = stems.join();
  node.replaceChildren(vaseSvg(vase, stems));
  if (node.matches('button')) {
    const bouquet = stems.map(id => CROPS[id].name).join('、') || '空瓶';
    node.setAttribute('aria-label', `${SHOP_COPY[vase].name}，${bouquet}，插花、换瓶、移动或收回`);
  }
}

function flowerNode(flower, preview = false) {
  const { crop, vase } = flower;
  // 花根和瓶底各自对准投影中心，透视和遮挡不会随花束高度变化。
  const foot = vase ? 88 / 96 : 41 / 48;
  const node = document.createElement(preview ? 'span' : 'button');
  node.className = 'garden-prop yard-flower';
  node.dataset.ground = String(foot);
  node.dataset.perspective = '';
  node.style.translate = `-50% -${foot * 100}%`;
  if (preview) {
    node.classList.add('is-preview');
    node.setAttribute('aria-hidden', 'true');
  } else node.type = 'button';
  if (vase) {
    node.classList.add('has-vase');
    drawVase(node, flower);
  } else {
    if (!preview) node.setAttribute('aria-label', `${CROPS[crop].name}，移动或收回仓库`);
    node.append(cropStageSvg(crop, 'ready'));
  }
  return node;
}

function position(node, { x, y }) {
  node.style.left = x + '%';
  node.style.top = y + '%';
}

export function createFlowerPlacement(scene, { depthLayer, isTreeAt, treasure, announce }) {
  const surface = scene.querySelector('#flower-surface');
  const tools = document.getElementById('flower-tools');
  const title = document.getElementById('flower-title');
  const hint = document.getElementById('flower-hint');
  const confirm = document.getElementById('flower-confirm');
  const arrange = document.getElementById('flower-arrange');
  const takeBack = document.getElementById('flower-return');
  const cancel = document.getElementById('flower-cancel');
  const dialog = document.getElementById('vase-dialog');
  const vaseSelect = document.getElementById('vase-select');
  const vaseName = document.getElementById('vase-name');
  const bouquet = document.getElementById('vase-preview');
  const count = document.getElementById('vase-count');
  const stemsRow = document.getElementById('vase-stems');
  const guide = document.getElementById('vase-guide');
  const choices = document.getElementById('vase-choices');
  const reset = document.getElementById('vase-reset');
  const next = document.getElementById('vase-next');
  const placeDialog = document.getElementById('flower-place-dialog');
  const placeChoices = document.getElementById('flower-place-choices');
  const placeButton = document.createElement('button');
  placeButton.type = 'button';
  placeButton.className = 'flower-place-entry';
  placeButton.textContent = '放置';
  placeButton.hidden = true;
  scene.append(placeButton);
  let placePoint = null;
  const nodes = new Map();
  let flowers = [];
  let products = {};
  let goods = {};
  let editor = null;
  let draft = null;
  let saving = false;

  function sync(farm, inventory) {
    flowers = farm?.placedFlowers ?? [];
    products = farm?.products ?? {};
    goods = inventory ?? {};
    const ids = new Set(flowers.map(f => f.id));
    for (const [id, node] of nodes) {
      if (ids.has(id)) continue;
      node.remove();
      nodes.delete(id);
    }
    for (const flower of flowers) {
      let node = nodes.get(flower.id);
      if (!node) {
        node = flowerNode(flower);
        node.addEventListener('click', () => start({ id: flower.id }));
        nodes.set(flower.id, node);
        depthLayer.append(node);
      } else if (flower.vase && (node.dataset.vase !== flower.vase || node.dataset.stems !== flower.stems.join())) {
        drawVase(node, flower);
      }
      position(node, flower);
    }
    if (!saving) checkInventory();
    if (dialog.open) refreshVase();
  }

  function checkInventory() {
    if (!draft) return;
    const { id, vase, crop, previous } = draft;
    if (id) {
      const placed = flowers.find(f => f.id === id);
      if (placed && !vase) return;
      if (sameVase(placed, previous) && (vase === previous.vase || goods[vase] > 0)) return;
    } else if (vase ? goods[vase] : products[crop]) return;
    if (dialog.open) dialog.close();
    finish();
    announce(vase ? '花瓶或花枝有变化，已同步小院和仓库。' : '这株花已经不在原处，院子和仓库已同步。');
  }

  // 围栏和房屋在不同屏幕上的占地会变化，以当前画面判断花根是否落在空地。
  function spotError(x, y) {
    const error = flowerSpotError(flowers, x, y, draft?.id, draft?.vase);
    if (error) return error;
    // 原地换花不受另一台设备上建筑显示尺寸的影响。
    if (draft?.id && flowers.some(f => f.id === draft.id && f.x === x && f.y === y)) return '';
    const yard = depthLayer.getBoundingClientRect();
    const px = yard.left + yard.width * x / 100;
    const py = yard.top + yard.height * y / 100;
    if (isTreeAt(px, py)) return '避开银杏树，选一块空地吧。';
    for (const prop of depthLayer.querySelectorAll(OBSTACLES)) {
      const box = prop.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      if (px >= box.left && px <= box.right && py >= box.top && py <= box.bottom) return '这里有东西了，换块草地吧。';
    }
    return '';
  }

  function preview(x, y) {
    draft.x = Math.round(x * 100) / 100;
    draft.y = Math.round(y * 100) / 100;
    const error = spotError(draft.x, draft.y);
    position(draft.node, draft);
    draft.node.hidden = Boolean(error);
    surface.classList.toggle('is-blocked', Boolean(error));
    surface.style.setProperty('--target-x', draft.x + '%');
    surface.style.setProperty('--target-y', draft.y + '%');
    confirm.disabled = Boolean(error);
    hint.textContent = error || (draft.vase ? '点草地调整瓶底的位置' : '点草地调整花根的位置');
  }

  function start(item) {
    if (draft || saving) return;
    const { id } = item;
    const placed = id && flowers.find(f => f.id === id);
    if (id && !placed) return;
    treasure().putAwayTools();
    const flower = placed || item;
    const node = flowerNode(flower, true);
    draft = { ...flower, node, previous: placed?.vase ? placed : undefined, previousFocus: document.activeElement };
    const { vase, crop } = draft;
    const name = vase ? SHOP_COPY[vase].name : CROPS[crop].name;
    title.textContent = (placed ? (vase ? '布置' : '移动') : '摆放') + name;
    arrange.hidden = !vase;
    takeBack.textContent = vase ? '收回' : '收回仓库';
    takeBack.hidden = !placed;
    confirm.textContent = placed && vase ? '保存' : '放这里';
    confirm.disabled = true;
    tools.hidden = surface.hidden = false;
    node.hidden = true;
    depthLayer.append(node);
    if (placed) {
      nodes.get(id).hidden = true;
      position(node, placed);
      node.hidden = false;
      node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      scene.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    hint.textContent = placed ? (vase ? '可以换瓶或重新插花，也可以点草地换位置' : '点草地换位置，或收回仓库') : '点一下草地预览，再确认摆放';
    if (!placed && Number.isFinite(item.x) && Number.isFinite(item.y)) preview(item.x, item.y);
    surface.focus({ preventScroll: true });
  }

  function finish() {
    if (!draft) return;
    const original = nodes.get(draft.id);
    const focus = original ?? draft.previousFocus;
    if (original) original.hidden = false;
    draft.node.remove();
    draft = null;
    surface.classList.remove('is-blocked');
    tools.hidden = surface.hidden = true;
    if (focus?.isConnected) focus.focus({ preventScroll: true });
  }

  async function save(remove) {
    if (!draft || saving || (!remove && confirm.disabled)) return;
    const { id, crop, vase, stems, previous, x, y } = draft;
    if (!remove && spotError(x, y)) return preview(x, y);
    const item = remove ? { op: 'return-flower', id, previous }
      : vase ? { op: id ? 'arrange-vase' : 'place-vase', id, vase, stems, previous, x, y }
      : id ? { op: 'move-flower', id, x, y } : { op: 'place-flower', crop, x, y };
    saving = cancel.disabled = arrange.disabled = takeBack.disabled = confirm.disabled = true;
    hint.textContent = '正在保存…';
    try {
      const result = await treasure().farm(item, hint);
      if (result?.growthEvent) finish();
    } finally {
      saving = cancel.disabled = arrange.disabled = takeBack.disabled = false;
      checkInventory();
      if (draft) confirm.disabled = draft.x == null || draft.node.hidden;
    }
  }

  function openVase({ vase, crop, leave, position } = {}) {
    if (saving || dialog.open || (draft && !draft.vase)) return;
    // 插花面板可以反复开关。只有点击地面的确认按钮才会真正转移库存。
    editor = {
      vase: draft?.vase ?? vase,
      stems: draft ? [...draft.stems] : crop ? [crop] : [],
      leave,
      position,
    };
    refreshVase();
    dialog.showModal();
    choices.parentElement.scrollTop = 0;
  }

  function refreshVase() {
    // 已摆好的那一只也可以选回来。切换预览时不占用道具栏里的空瓶。
    const original = draft?.previous?.vase;
    const ids = Object.keys(VASE_PRICES).filter(id => id === original || goods[id] > 0);
    if (!ids.includes(editor.vase)) editor.vase = original ?? ids[0];
    vaseSelect.hidden = ids.length < 2;
    vaseSelect.replaceChildren(...ids.map(id => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.vase = id;
      const label = SHOP_COPY[id].name + (id === original ? '，原瓶' : `，可用 ${goods[id]} 只`);
      button.setAttribute('aria-label', label);
      button.title = label;
      button.append(vaseThumbnail(id));
      button.addEventListener('click', () => {
        editor.vase = id;
        renderBouquet();
      });
      return button;
    }));
    // 只把存档中的原花束算回可用量，尚未保存的预览不增加库存。
    editor.stock = flowerStock(products, draft?.previous?.stems ?? []);
    const crops = Object.keys(editor.stock).filter(id => canPlaceFlower(id) && editor.stock[id] > 0);
    choices.replaceChildren(...crops.map(id => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fm-seed-chip';
      button.dataset.crop = id;
      const name = document.createElement('strong');
      name.textContent = CROPS[id].name;
      button.append(cropStageSvg(id, 'ready'), name, document.createElement('small'));
      button.addEventListener('click', () => {
        editor.stems.push(id);
        renderBouquet();
      });
      return button;
    }));
    renderBouquet();
  }

  function renderBouquet() {
    const { stems, stock, vase } = editor;
    for (const button of vaseSelect.children) button.setAttribute('aria-pressed', String(button.dataset.vase === vase));
    const original = draft?.previous?.vase;
    vaseName.textContent = vase ? SHOP_COPY[vase].name + (vase === original ? ' · 原瓶' : ` ×${goods[vase]}`) : '暂无花瓶';
    const left = { ...stock };
    for (const id of stems) left[id] = (left[id] ?? 0) - 1;
    const missing = stems.find(id => left[id] < 0);
    const full = stems.length === VASE_CAPACITY;
    bouquet.replaceChildren(...(vase ? [vaseSvg(vase, stems)] : []));
    count.textContent = `已插 ${stems.length} / ${VASE_CAPACITY} 枝`;
    stemsRow.replaceChildren(...stems.map((id, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = CROPS[id].name + ' ×';
      button.setAttribute('aria-label', `取下第 ${index + 1} 枝${CROPS[id].name}`);
      button.addEventListener('click', () => {
        stems.splice(index, 1);
        renderBouquet();
        (stemsRow.children[index] ?? stemsRow.lastElementChild ?? choices.querySelector('button:enabled') ?? next).focus();
      });
      return button;
    }));
    for (const button of choices.children) {
      const id = button.dataset.crop;
      const available = Math.max(0, left[id]);
      button.disabled = full || !available;
      button.lastElementChild.textContent = `剩 ${available} 枝`;
      button.setAttribute('aria-label', `插入一枝${CROPS[id].name}，剩 ${available} 枝`);
    }
    reset.disabled = !stems.length;
    next.disabled = !vase || Boolean(missing);
    next.textContent = draft ? '预览调整' : stems.length ? '去摆放' : '摆放空瓶';
    if (!vase) guide.textContent = '空花瓶已经用完了，请先去商店选一只。';
    else if (missing) guide.textContent = `${CROPS[missing].name}不够了，请取下缺少的花枝。`;
    else if (original && vase !== original) guide.textContent = `保存后，${SHOP_COPY[original].name}会放回道具栏。`;
    else if (!choices.childElementCount) guide.textContent = '仓库里还没有花。可以先摆空瓶，等收获后再来插花。';
    else if (full) guide.textContent = '花瓶已满。点上方的花名取下一枝，就能换花。';
    else guide.textContent = '点花枝插入，点花名取下。同一种花可以选多枝。';
  }

  // 只在空地上提供入口，位置仍由已有的摆放校验和确认流程处理。
  scene.addEventListener('click', event => {
    if (draft || saving || scene.classList.contains('is-digging') || !event.detail
      || event.target.closest('button, a, input, select, dialog, .pet, .tree-art, .item-pouch')) return;
    const box = depthLayer.getBoundingClientRect();
    const point = { x: (event.clientX - box.left) * 100 / box.width, y: (event.clientY - box.top) * 100 / box.height };
    if (spotError(point.x, point.y)) {
      placeButton.hidden = true;
      return;
    }
    placePoint = point;
    placeButton.style.left = point.x + '%';
    placeButton.style.top = point.y + '%';
    placeButton.hidden = false;
  });

  placeButton.addEventListener('click', event => {
    event.stopPropagation();
    if (!placePoint) return;
    placeButton.hidden = true;
    placeChoices.replaceChildren();
    const stock = Object.entries(products).filter(([id, qty]) => canPlaceFlower(id) && qty > 0);
    const vases = Object.keys(VASE_PRICES).filter(id => goods[id] > 0);
    if (stock.length) {
      const heading = document.createElement('h3');
      heading.textContent = '花朵';
      const grid = document.createElement('div');
      grid.className = 'fm-seed-grid';
      for (const [crop, qty] of stock) {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.className = 'fm-seed-chip';
        const label = document.createElement('strong');
        label.textContent = `${CROPS[crop].name} ×${qty}`;
        choice.append(cropStageSvg(crop, 'ready'), label);
        choice.addEventListener('click', () => {
          placeDialog.close();
          start({ crop, ...placePoint });
        });
        grid.append(choice);
      }
      placeChoices.append(heading, grid);
    }
    if (vases.length) {
      const heading = document.createElement('h3');
      heading.textContent = '花瓶';
      const grid = document.createElement('div');
      grid.className = 'fm-seed-grid';
      for (const vase of vases) {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.className = 'fm-seed-chip';
        const label = document.createElement('strong');
        label.textContent = `${SHOP_COPY[vase].name} ×${goods[vase]}`;
        choice.append(vaseThumbnail(vase), label);
        choice.addEventListener('click', () => {
          placeDialog.close();
          openVase({ vase, position: placePoint });
        });
        grid.append(choice);
      }
      placeChoices.append(heading, grid);
    }
    if (!stock.length && !vases.length) {
      const empty = document.createElement('p');
      empty.className = 'growth-hint';
      empty.textContent = '仓库里还没有花朵或花瓶，收获鲜花或在商店购买花瓶后即可摆放。';
      placeChoices.append(empty);
    }
    placeDialog.showModal();
  });
  document.getElementById('flower-place-close').addEventListener('click', () => placeDialog.close());
  document.addEventListener('pointerdown', event => {
    if (!placeButton.hidden && event.target !== placeButton) placeButton.hidden = true;
  }, true);

  document.getElementById('vase-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (!dialog.open) editor = null; });
  reset.addEventListener('click', () => {
    editor.stems = [];
    renderBouquet();
  });
  next.addEventListener('click', () => {
    const { vase, stems, leave, position } = editor;
    dialog.close();
    if (!draft) {
      leave?.();
      start({ vase, stems, ...position });
      return;
    }
    Object.assign(draft, { vase, stems });
    drawVase(draft.node, draft);
    title.textContent = (draft.id ? '布置' : '摆放') + SHOP_COPY[vase].name;
    if (draft.x != null) preview(draft.x, draft.y);
    surface.focus({ preventScroll: true });
  });
  arrange.addEventListener('click', () => openVase());

  // 只响应点击，横向滑动交给全景滚动容器，不让落点跟着视口移动。
  surface.addEventListener('click', event => {
    event.stopPropagation();
    if (!draft || saving) return;
    if (!event.detail && !event.clientX && !event.clientY) return save(false);
    const box = depthLayer.getBoundingClientRect();
    preview((event.clientX - box.left) * 100 / box.width, (event.clientY - box.top) * 100 / box.height);
  });
  surface.addEventListener('keydown', event => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta || !draft || saving) return;
    event.preventDefault();
    const yard = depthLayer.getBoundingClientRect();
    const frame = tools.parentElement.getBoundingClientRect();
    const center = (frame.left + frame.width / 2 - yard.left) * 100 / yard.width;
    const step = event.shiftKey ? 3 : .5;
    const { left, right, top, bottom } = FLOWER_GROUND;
    preview(Math.min(right, Math.max(left, (draft.x ?? center) + delta[0] * step)),
      Math.min(bottom, Math.max(top, (draft.y ?? 73) + delta[1] * step)));
    draft.node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  confirm.addEventListener('click', () => save(false));
  takeBack.addEventListener('click', () => save(true));
  cancel.addEventListener('click', finish);
  document.addEventListener('keydown', event => {
    if (draft && !saving && !dialog.open && event.key === 'Escape') finish();
  });
  document.addEventListener('pointerdown', event => {
    if (draft && !saving && !dialog.open && event.target !== surface && !tools.contains(event.target)) finish();
  }, true);
  return { start, sync, openVase };
}
