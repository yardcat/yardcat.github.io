import { addHouseFacade } from './survival-art.js?v=2.4.0';

// 触点和人物用室内原画的坐标，镜头移动时按钮与插画一起移动。
const plan = { width: 987, top: 60, height: 610 };
const slots = [
  ['furn-bed', 310, 451, 163, 78],
  ['furn-shelf', 111, 451, 78, 142],
  ['furn-lamp', 462, 339, 57, 130],
  ['furn-window', 552, 294, 128, 78],
  ['furn-painting', 680, 325, 76, 61],
  ['furn-hearth', 662, 418, 82, 79],
  ['furn-rug', 383, 550, 61, 40],
  ['furn-table', 344, 503, 89, 62],
  ['furn-sofa', 218, 528, 164, 65],
];
export const ROOM_FURNITURE = slots.map(([id]) => id);
const asset = path => new URL(path, import.meta.url).href;
const furnishings = asset('./yard-art/tea-furniture.webp?v=1');
const meadow = asset('./yard-art/river-meadow.webp?v=1');
const river = asset('./yard-art/house-river.webp?v=1');
const facade = asset('./yard-art/house-atlas.webp?v=1');

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = resolve;
    image.onerror = reject;
    image.src = src;
  });
}

async function loadScene(file, images) {
  const [response] = await Promise.all([fetch(asset(file)), ...Object.values(images).map(loadImage)]);
  if (!response.ok) throw new Error(file);
  const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  if (doc.documentElement.localName !== 'svg') throw new Error(file);
  const drawing = document.importNode(doc.documentElement, true);
  drawing.setAttribute('role', 'img');
  for (const [id, path] of Object.entries(images)) drawing.querySelector('#' + id).setAttribute('href', path);
  return drawing;
}

function createCamera(view, stage, move) {
  let state;
  let focus = '';
  let drag;
  let dragged = false;
  let left = 0;
  let top = 0;
  let width = 0;
  let height = 0;

  function position(x, y) {
    left = x;
    top = y;
    if (view.classList.contains('can-pan')) {
      const limit = (offset, size, space) => size <= space ? (space - size) / 2
        : Math.max(space - size, Math.min(0, offset));
      left = limit(x, width, view.clientWidth);
      top = limit(y, height, view.clientHeight);
    }
    stage.style.transform = `translate(${left}px, ${top}px)`;
  }

  function frameRoom() {
    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!state || !w || !h) return;
    const { outside, fitting, selected, sleeping, overview } = state;
    const slot = slots.find(([id]) => id === selected);
    const full = outside || (overview && !fitting && !slot);
    // 屋顶、墙脚和台阶的外接范围是 x=31…860、y=123…612。先完整入镜，再让河景向四周延伸。
    const panorama = Math.min(w / 932, h / 578);
    const closer = Math.max(panorama * 1.42, Math.min(w / 366, h / 315));
    const scale = full ? panorama : fitting ? Math.min(w / 160, h / 196) : closer;
    width = plan.width * scale;
    height = plan.height * scale;
    stage.style.width = width + 'px';
    stage.style.height = height + 'px';
    view.classList.toggle('can-pan', !full && !fitting);
    const target = slot ?? (sleeping ? slots[0] : null);
    const [cx, cy] = full ? [452, 365] : fitting ? [501, 429]
      : target ? [target[1], target[2]] : [490, 405];
    position(w / 2 - cx * scale, h / 2 - (cy - plan.top) * scale);
  }

  new ResizeObserver(frameRoom).observe(view);
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    if (!view.classList.contains('can-pan')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left, top };
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || !event.buttons) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    if (!dragged) stage.setPointerCapture(event.pointerId);
    dragged = true;
    position(drag.left + dx, drag.top + dy);
  });
  const release = event => { if (event.pointerId === drag?.id) drag = null; };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.stopPropagation();
      dragged = false;
      return;
    }
    if (event.target !== stage || state.outside || state.sleeping || state.fitting) return;
    const rect = stage.getBoundingClientRect();
    const x = (event.clientX - rect.left) * plan.width / width;
    const y = plan.top + (event.clientY - rect.top) * plan.height / height;
    if (x >= 375 && x < 632 && y >= 404 && y <= Math.max(490, 585 - (x - 296) * .352)) move(x, y);
  }, true);
  // 键盘从工具栏移到画面时，让焦点和选中的家具一样可见。
  stage.addEventListener('focusin', event => {
    if (!view.classList.contains('can-pan') || !event.target.matches(':focus-visible') || event.target === stage) return;
    const box = event.target.getBoundingClientRect();
    const bounds = view.getBoundingClientRect();
    if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom) {
      position(view.clientWidth / 2 - event.target.offsetLeft, view.clientHeight / 2 - event.target.offsetTop);
    }
  });
  return next => {
    state = next;
    const key = [state.outside, state.fitting, state.selected, state.sleeping, state.overview].join('/');
    if (key !== focus) {
      drag = null;
      dragged = false;
      frameRoom();
    }
    focus = key;
  };
}

export function createHouseRoom(items, select) {
  const element = document.createElement('div');
  element.className = 'house-iso-viewport';
  const stage = document.createElement('div');
  stage.className = 'house-iso-stage';
  const notice = document.createElement('div');
  notice.className = 'house-art-notice';
  notice.setAttribute('role', 'status');
  const hint = document.createElement('div');
  hint.className = 'house-room-hint';
  hint.textContent = '点地板走动 · 点沙沙挥手';
  hint.hidden = true;
  element.append(stage, notice, hint);
  let hinted = false;
  let current;
  let resident;
  let active = true;
  let drawing;
  let loading = false;
  const camera = createCamera(element, stage, (x, y) => resident?.move(x, y));
  const buttons = new Map();

  function target(cls, width, height) {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.className = cls;
    button.style.width = width / plan.width * 100 + '%';
    button.style.height = height / plan.height * 100 + '%';
    stage.append(button);
    return button;
  }
  for (const [id, x, y, w, h] of slots) {
    const button = target('house-slot', w, h);
    button.style.left = x / plan.width * 100 + '%';
    button.style.top = (y - plan.top) / plan.height * 100 + '%';
    button.addEventListener('click', () => select(id));
    buttons.set(id, button);
  }
  const hit = target('house-slot house-shasha', 76, 148);
  hit.setAttribute('aria-label', '和沙沙挥手，方向键走动');
  hit.title = '和沙沙挥手';

  function furnish(svg) {
    const { wall, floor, placed, selected, sleeping, fitting } = current;
    for (const key of ['wallA', 'wallB', 'trim', 'dado', 'beam']) {
      element.style.setProperty('--' + key, wall[key]);
    }
    for (const key of ['floorA', 'floorB', 'plank']) element.style.setProperty('--' + key, floor[key]);
    svg.querySelector('#hr-floor-print').setAttribute('fill', 'url(#hr-' + floor.style + ')');
    const bed = placed.has('furn-bed') || selected === 'furn-bed';
    const sleeper = svg.querySelector('#hr-sleeper');
    sleeper.style.display = sleeping && !fitting ? '' : 'none';
    sleeper.setAttribute('transform', bed ? 'translate(266 423)' : 'translate(266 446)');
    for (const prop of svg.querySelectorAll('[data-instead]')) {
      const id = prop.dataset.instead;
      prop.style.display = placed.has(id) || id === selected ? 'none' : '';
    }
    for (const part of svg.querySelectorAll('[data-furniture]')) {
      const id = part.dataset.furniture;
      const chosen = id === selected;
      part.style.display = chosen || placed.has(id) ? '' : 'none';
      part.classList.toggle('is-preview', chosen && !placed.has(id));
      part.classList.toggle('is-selected', chosen);
    }
    for (const [id, button] of buttons) {
      const visible = placed.has(id);
      button.hidden = fitting || (!visible && !selected);
      button.classList.toggle('is-empty', !visible);
      button.classList.toggle('is-selected', selected === id);
      button.title = items[id].name + (visible ? '（已摆放）' : '（预览）');
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(selected === id));
    }
    svg.setAttribute('aria-label', '河畔小屋，透过窗户能看见水面和石桥。' +
      (fitting ? '沙沙正在试衣。' : sleeping ? '沙沙正在睡觉。' : '点地板走动，点沙沙挥手。'));
  }

  // 共用河景和地基，进出小屋只切换墙体，河上的纸船也不会重新起航。
  async function load() {
    if (loading) return;
    loading = true;
    notice.textContent = '正在打开小屋…';
    try {
      const [scene, interior, { createRoomShasha }] = await Promise.all([
        loadScene('./house-exterior.svg?v=1.1.0', { 'hr-river-image': river, 'hr-meadow': meadow }),
        loadScene('./house-room.svg?v=3.1.0', { 'hr-pieces': furnishings }),
        import('./house-shasha.js?v=1.2.3'),
        loadImage(facade),
      ]);
      scene.append(interior.querySelector('defs'), interior.querySelector('#hr-inside'));
      addHouseFacade(scene, facade);
      resident = createRoomShasha(scene, hit, plan);
      drawing = scene;
      stage.prepend(drawing);
      display();
    } catch {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'house-icon-pill';
      retry.textContent = '重试';
      retry.addEventListener('click', load);
      notice.replaceChildren('小屋暂时没打开。', retry);
    } finally {
      loading = false;
    }
  }

  function display() {
    const { outside, fitting, level, period, season } = current;
    element.dataset.period = period;
    element.dataset.season = season;
    element.dataset.level = level;
    element.classList.toggle('is-outside', outside);
    element.classList.toggle('is-fitting', fitting);
    if (outside) {
      for (const button of buttons.values()) button.hidden = true;
      drawing?.setAttribute('aria-label', '银杏树下的河畔小屋，石径通向门廊。');
    } else if (drawing) {
      furnish(drawing);
    }
    camera(current);
    resident?.update({ ...current, active });
    notice.hidden = Boolean(drawing);
    if (outside || fitting || current.sleeping || current.selected) hint.hidden = true;
    else if (!hinted && drawing && active) {
      hinted = true;
      hint.hidden = false;
      setTimeout(() => { hint.hidden = true; }, 4800);
    }
    if (!drawing) load();
  }

  function update(state) {
    current = state;
    active = true;
    display();
  }
  function pause() {
    active = false;
    hint.hidden = true;
    resident?.pause();
  }
  return { element, update, pause };
}
