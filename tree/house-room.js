import { addHouseFacade } from './survival-art.js?v=2.3.0';

// 触点和人物用室内原画的坐标，镜头移动时按钮与插画一起移动。
const slots = [
  ['furn-bed', 320, 673, 365, 249],
  ['furn-shelf', 123, 399, 194, 262],
  ['furn-lamp', 470, 402, 116, 265],
  ['furn-window', 449, 203, 122, 157],
  ['furn-painting', 1251, 191, 147, 116],
  ['furn-hearth', 1382, 547, 231, 252],
  ['furn-rug', 952, 866, 163, 92],
  ['furn-table', 1205, 810, 214, 172],
  ['furn-sofa', 1077, 644, 281, 160],
];
export const ROOM_FURNITURE = slots.map(([id]) => id);
const asset = path => new URL(path, import.meta.url).href;
const roomImage = asset('./yard-art/tea-room.webp?v=1');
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
    const fit = (offset, size, limit) => size <= limit ? (limit - size) / 2
      : Math.max(limit - size, Math.min(0, offset));
    left = fit(x, width, view.clientWidth);
    top = fit(y, height, view.clientHeight);
    stage.style.transform = `translate(${left}px, ${top}px)`;
  }

  function frameRoom() {
    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!state || !w || !h) return;
    const { outside, fitting, selected, sleeping, overview } = state;
    const slot = slots.find(([id]) => id === selected);
    const target = slot || (sleeping && !fitting ? slots[0] : null);
    if (outside) {
      width = Math.min(w * 1.06, h * 1.72);
      height = width * 610 / 987;
    } else {
      // 竖屏按高度看近景，布置时跟随选中的家具。全景和试衣分别保证整屋和全身入镜。
      const full = view.parentElement;
      const near = Math.max(full.clientHeight / 1024, Math.min(full.clientWidth / 1536, h / 748));
      const scale = fitting ? Math.min(w / 370, h / 354)
        : overview ? Math.min(w / 1536, h / 1024) : near;
      width = 1536 * scale;
      height = 1024 * scale;
    }
    stage.style.width = width + 'px';
    stage.style.height = height + 'px';
    const x = !outside && target ? target[1] / 1536 : .5;
    const y = !outside && target ? target[2] / 1024 : fitting ? 565 / 1024 : .5;
    position(w / 2 - x * width, h / 2 - y * height);
  }

  new ResizeObserver(frameRoom).observe(view);
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    if (state.outside || state.fitting) return;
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
    const x = (event.clientX - rect.left) * 1536 / width;
    const y = (event.clientY - rect.top) * 1024 / height;
    if (x > 483 && x < 1030 && y > 465 && y < 963) move(x, y);
  }, true);
  // 键盘从工具栏移到画面时，让焦点和选中的家具一样可见。
  stage.addEventListener('focusin', event => {
    if (!event.target.matches(':focus-visible') || event.target === stage) return;
    const box = event.target.getBoundingClientRect();
    const bounds = view.getBoundingClientRect();
    if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom) {
      position(view.clientWidth / 2 - event.target.offsetLeft, view.clientHeight / 2 - event.target.offsetTop);
    }
  });
  return next => {
    state = next;
    const key = [state.outside, state.fitting, state.selected, state.sleeping, state.overview].join('/');
    if (key !== focus) frameRoom();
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
  hint.textContent = '拖动看两侧 · 点地板走动 · 点沙沙挥手';
  hint.hidden = true;
  element.append(stage, notice, hint);
  let hinted = false;
  let current;
  let resident;
  let active = true;
  const drawings = {};
  const loading = new Set();
  const camera = createCamera(element, stage, (x, y) => resident?.move(x, y));
  const buttons = new Map();

  function target(cls, width, height) {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.className = cls;
    button.style.width = width / 1536 * 100 + '%';
    button.style.height = height / 1024 * 100 + '%';
    stage.append(button);
    return button;
  }
  for (const [id, x, y, w, h] of slots) {
    const button = target('house-slot', w, h);
    button.style.left = x / 1536 * 100 + '%';
    button.style.top = y / 1024 * 100 + '%';
    button.addEventListener('click', () => select(id));
    buttons.set(id, button);
  }
  const hit = target('house-slot house-shasha', 154, 264);
  hit.setAttribute('aria-label', '和沙沙挥手，方向键走动');
  hit.title = '和沙沙挥手';

  function furnish(svg) {
    const { wall, floor, placed, selected, sleeping, fitting } = current;
    for (const key of ['wallA', 'wallB', 'trim', 'dado', 'beam']) {
      element.style.setProperty('--' + key, wall[key]);
    }
    for (const key of ['floorA', 'floorB', 'plank']) element.style.setProperty('--' + key, floor[key]);
    svg.querySelector('#hr-wall-finish').style.display = current.defaultWall ? 'none' : '';
    svg.querySelector('#hr-floor-finish').style.display = current.defaultFloor ? 'none' : '';
    const plank = floor.style === 'plank';
    const base = svg.querySelector('#hr-floor-base');
    base.style.mixBlendMode = plank ? 'multiply' : 'normal';
    base.setAttribute('opacity', plank ? '.81' : '.74');
    const print = svg.querySelector('#hr-floor-print');
    print.setAttribute('fill', plank ? 'none' : 'url(#hr-' + floor.style + ')');
    print.setAttribute('opacity', '.74');
    const bed = placed.has('furn-bed') || selected === 'furn-bed';
    const sleeper = svg.querySelector('#hr-sleeper');
    sleeper.style.display = sleeping && !fitting ? '' : 'none';
    sleeper.setAttribute('transform', bed ? 'translate(220 584)' : 'translate(246 633)');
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
    svg.setAttribute('aria-label', '河畔茶室，窗边有茶席，右侧是莲池。' +
      (fitting ? '沙沙正在试衣。' : sleeping ? '沙沙正在睡觉。' : '点地板走动，点沙沙挥手。'));
  }

  // 打开哪个场景才加载哪一组素材。快速切换后，晚到的响应只缓存，不抢当前镜头。
  async function load(key) {
    notice.textContent = key === 'outside' ? '正在打开河景…' : '正在打开茶室…';
    if (loading.has(key)) return;
    loading.add(key);
    try {
      if (key === 'outside') {
        const [svg] = await Promise.all([
          loadScene('./house-exterior.svg?v=1.0.0', { 'hr-river-image': river, 'hr-meadow': meadow }),
          loadImage(facade),
        ]);
        addHouseFacade(svg, facade);
        svg.setAttribute('aria-label', '银杏树下的河畔小屋，石径通向门廊。');
        drawings.outside = svg;
      } else {
        const [svg, { createRoomShasha }] = await Promise.all([
          loadScene('./house-room.svg?v=3.0.0', { 'hr-interior': roomImage, 'hr-pieces': furnishings }),
          import('./house-shasha.js?v=1.0.0'),
        ]);
        resident = createRoomShasha(svg, hit);
        drawings.inside = svg;
      }
      if (key === current.view) display();
    } catch {
      if (key !== current.view) return;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'house-icon-pill';
      retry.textContent = '重试';
      retry.addEventListener('click', () => load(key));
      notice.replaceChildren('场景暂时没打开。', retry);
    } finally {
      loading.delete(key);
    }
  }

  function display() {
    const { view, outside, fitting, level, period, season } = current;
    const drawing = drawings[view];
    element.dataset.period = period;
    element.dataset.season = season;
    element.dataset.level = level;
    element.classList.toggle('is-outside', outside);
    element.classList.toggle('is-fitting', fitting);
    element.style.setProperty('--room-backdrop', outside ? 'none' : `url("${roomImage}")`);
    if (outside) {
      for (const button of buttons.values()) button.hidden = true;
    }
    if (!outside && drawing) furnish(drawing);
    if (stage.firstElementChild !== drawing) {
      stage.querySelector('.house-bg-svg')?.remove();
      if (drawing) stage.prepend(drawing);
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
    if (!drawing) load(view);
  }

  function update(state) {
    current = { ...state, view: state.outside ? 'outside' : 'inside' };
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
