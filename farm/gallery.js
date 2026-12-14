import { createPainter, frame, clamp } from './paint.js?v=1.4.0';
import { openingCamera } from './world.js?v=1.4.0';
import { createSound } from './sound.js?v=1.1.0';
import { heightAt, house, routeToHouse, stepOnLand } from './land.js?v=1.4.0';

const title = '风吹麦浪';
const styles = ['厚涂油彩', '刮刀油画', '柔和粉彩', '淡彩水绘', '琥珀罩染', '水墨浅绛'];
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gallery = $('gallery');
let painter = createPainter($('painting'));
const canvas = painter.canvas;
const view = {
  style: 0, mode: 'gallery', time: 0, speed: .45, shine: .42, dust: .5,
  light: [.42, .36], x: .5, y: .5, zoom: 1,
  camera: { x: 0, z: 0, yaw: 0, pitch: 0 },
};
let image;
let paused = reduced.matches;
let dirty = true;
let atEntrance = false;
let tour = null;
let noticeTimer;
let lastFrame = 0;
let animation = 0;
const keys = new Set();
const stick = { x: 0, y: 0 };
const dialogOpen = () => document.querySelector('dialog[open]');

function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 2800);
}

function icon(button, name, label) {
  button.querySelector('use').setAttribute('href', '#' + name);
  if (label) {
    button.setAttribute('aria-label', label);
    button.title = label;
  }
}

function choices(group, current) {
  Array.from(group.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
}

function addButton(group, text, select) {
  const button = document.createElement('button');
  button.textContent = text;
  button.addEventListener('click', select);
  group.append(button);
  return button;
}

const sound = createSound((active, name, local) => {
  $('music').setAttribute('aria-pressed', String(active));
  $('listen').textContent = active ? '暂停' : '播放';
  $('track').textContent = name;
  $('original').hidden = !local;
}, notify);

async function loadArt(file) {
  const art = new Image();
  art.src = './art/' + file;
  await art.decode();
  return art;
}

// 先展示原画，漫游材质只在支持 WebGL 的设备上加载，失败时仍能放大观赏。
let loadingPaint = false;
let pendingWalk = false;
function waitForWalk(waiting) {
  pendingWalk = waiting;
  canvas.setAttribute('aria-busy', String(waiting));
}

async function loadPaint() {
  if (loadingPaint) return;
  loadingPaint = true;
  try {
    view.materials = await Promise.all([
      loadArt('sky.webp?v=1'), loadArt('pigments.webp?v=1'), loadArt('limewash.webp?v=1'),
    ]);
    if (pendingWalk) mode('walk');
  } catch (error) {
    console.warn(error);
    if (pendingWalk) notify('漫游材质加载失败，请再点一次画面');
    waitForWalk(false);
  } finally {
    loadingPaint = false;
  }
}

async function loadWheat() {
  gallery.setAttribute('aria-busy', 'true');
  $('retry').hidden = true;
  try {
    image = await loadArt('wheat.webp?v=2');
    draw();
    $('poster').hidden = true;
  } catch (error) {
    image = null;
    waitForWalk(false);
    console.warn(error);
    $('retry').hidden = false;
    notify('麦田暂时无法显示，请重新加载');
  } finally {
    $('wallpaper').disabled = $('enter').disabled = $('inspect').disabled = !image;
    gallery.setAttribute('aria-busy', 'false');
    if (image && painter.canWalk) loadPaint();
    else if (image && pendingWalk) mode('zoom');
  }
}

function changeStyle(i) {
  view.style = i % styles.length;
  choices($('finishes'), view.style);
  dirty = true;
}

function setTour(next) {
  tour = next;
  if (tour) atEntrance = false;
  const headingHome = !!tour && !tour.orbit;
  $('tour').querySelector('span').textContent = headingHome ? '停止行走' : '去红瓦小屋';
  $('tour').setAttribute('aria-pressed', String(headingHome));
  $('orbit').textContent = tour?.orbit ? '停止绕行' : '绕屋一周';
  $('orbit').setAttribute('aria-pressed', String(!!tour?.orbit));
}

function reset() {
  setTour(false);
  Object.assign(view, { x: .5, y: .5, zoom: 1 });
  atEntrance = view.mode === 'walk';
  if (atEntrance) {
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const crop = frame(aspect, image.width / image.height, { ...view, mode: 'gallery' });
    view.camera = openingCamera(aspect, crop);
  }
  $('scale').value = '100%';
  dirty = true;
}

function mode(next) {
  waitForWalk(false);
  releaseControls();
  view.mode = next;
  reset();
  gallery.dataset.mode = next;
  const walking = next === 'walk';
  const zooming = next === 'zoom';
  gallery.querySelector('footer').hidden = next === 'gallery';
  canvas.setAttribute('role', next === 'gallery' ? 'button' : 'img');
  canvas.setAttribute('aria-label', title + (walking ? '，3D 漫游' : zooming ? '，细看' : painter.canWalk ? '，进入 3D' : '，放大原画'));
  $('route').hidden = $('stick').hidden = !walking;
  $('zoom').hidden = !zooming;
  $('enter').hidden = !painter.canWalk;
  $('enter').querySelector('span').textContent = walking ? '退出 3D' : '进入 3D';
  $('inspect').querySelector('span').textContent = zooming ? '退出细看' : '细看';
  icon($('enter'), walking ? 'back' : 'cube');
  icon($('inspect'), zooming ? 'back' : 'lens');
  $('motion').hidden = zooming || !painter.canWalk;
  if (zooming) {
    view.x = frame(canvas.clientWidth / canvas.clientHeight, image.width / image.height, { ...view, mode: 'gallery' })[0];
    view.zoom = 2;
    $('scale').value = '200%';
  }
}

function toggleWalk() {
  if (view.mode === 'walk') return mode('gallery');
  // 点击封面和点击原画共用一次入场请求，材质加载完后无需再次点击。
  if (!image) return waitForWalk(true);
  if (!painter.canWalk) return toggleInspect();
  if (view.materials) return mode('walk');
  waitForWalk(true);
  loadPaint();
}

function toggleTour(orbit = false) {
  if (view.mode !== 'walk') return;
  if (tour?.orbit === orbit) return setTour(null);
  const route = routeToHouse(view.camera, orbit);
  if (!route.length) {
    setTour(null);
    notify('请先离开障碍物，再开始漫游');
    return;
  }
  setTour({ orbit, route, angle: 0 });
}

function toggleInspect() {
  if (image) mode(view.mode === 'zoom' ? 'gallery' : 'zoom');
}

function setPaused(value) {
  paused = value;
  icon($('motion'), paused ? 'play' : 'pause', paused ? '播放画面' : '暂停画面');
  dirty = true;
}

function crop() {
  return frame(canvas.clientWidth / canvas.clientHeight, image.width / image.height, view);
}

function pan(dx, dy) {
  const [x, y, w, h] = crop();
  view.x = clamp(x - dx * w, w / 2, 1 - w / 2);
  view.y = clamp(y - dy * h, h / 2, 1 - h / 2);
  dirty = true;
}

function zoomBy(factor, x = .5, y = .5) {
  if (!image) return;
  const [cx, cy, w, h] = crop();
  const zoom = clamp(view.zoom * factor, 1, 6);
  if (view.mode !== 'zoom') mode('zoom');
  view.zoom = zoom;
  const [, , nw, nh] = crop();
  view.x = clamp(cx + (x - .5) * (w - nw), nw / 2, 1 - nw / 2);
  view.y = clamp(cy + (y - .5) * (h - nh), nh / 2, 1 - nh / 2);
  $('scale').value = Math.round(zoom * 100) + '%';
  dirty = true;
}

function look(dx, dy) {
  atEntrance = false;
  const c = view.camera;
  c.yaw = (c.yaw + dx) % (2 * Math.PI);
  c.pitch = clamp(c.pitch + dy, -Math.PI / 2, Math.PI / 2);
  dirty = true;
}

function move(side, forward) {
  atEntrance = false;
  const c = view.camera;
  stepOnLand(c, Math.cos(c.yaw) * side + Math.sin(c.yaw) * forward,
    Math.cos(c.yaw) * forward - Math.sin(c.yaw) * side);
  dirty = true;
}

function followRoute(c, dt) {
  let target = tour.route[0];
  const circling = !target && tour.orbit;
  if (circling) {
    tour.angle = Math.min(Math.PI * 2, tour.angle + dt * .32);
    target = { x: house.x + 10 * Math.sin(tour.angle), z: house.z - 10 * Math.cos(tour.angle) };
  }
  if (target) {
    const dx = target.x - c.x;
    const dz = target.z - c.z;
    const distance = Math.hypot(dx, dz);
    const t = Math.min(1, 3.5 * dt / Math.max(.0001, distance));
    stepOnLand(c, dx * t, dz * t);
    if (t === 1 && !circling) tour.route.shift();
  }
  const aim = circling || !tour.route.length ? house : tour.route[Math.min(3, tour.route.length - 1)];
  const dx = aim.x - c.x;
  const dz = aim.z - c.z;
  const yaw = Math.atan2(dx, dz) - c.yaw;
  const dy = heightAt(aim.x, aim.z) - heightAt(c.x, c.z) - (aim === house ? .3 : 0);
  const pitch = -Math.atan2(dy, Math.max(2, Math.hypot(dx, dz)));
  // 经过正后方时走最短转角，避免镜头突然转一整圈。
  look(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * dt * 5, (pitch - c.pitch) * dt * 4);
  if (!tour.route.length && (!tour.orbit || tour.angle >= Math.PI * 2)) {
    if (Math.abs(Math.sin(yaw * .5)) < .015 && Math.abs(pitch - c.pitch) < .02) setTour(null);
  }
}

function walk(dt) {
  const c = view.camera;
  if (tour) return followRoute(c, dt);
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  const x = clamp(stick.x + axis('d', 'a'), -1, 1);
  const z = clamp(stick.y + axis('w', 's'), -1, 1);
  const speed = dt * 3.3 / Math.max(1, Math.hypot(x, z));
  if (x || z) move(x * speed, z * speed);
  const yaw = axis('arrowright', 'arrowleft');
  const pitch = axis('arrowdown', 'arrowup');
  if (yaw || pitch) look(yaw * dt * 1.85, pitch * dt * 1.22);
}

function draw() {
  if (!image) return;
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(devicePixelRatio, Math.sqrt(3000000 / (w * h)));
  painter.draw(image, view, Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)));
  dirty = false;
}

function tick(now) {
  animation = requestAnimationFrame(tick);
  const elapsed = now - lastFrame;
  if (!dirty && elapsed < 1000 / 32) return;
  lastFrame = now;
  const dt = Math.min(.065, elapsed / 1000);
  if (!dialogOpen() || $('settings').open) {
    if (view.mode === 'walk') walk(dt);
    if (painter.canWalk && !paused && view.mode !== 'zoom' && view.speed) {
      view.time += dt * view.speed * 2;
      dirty = true;
    }
  }
  if (dirty) draw();
}

const pointers = new Map();
let moved = false;
let lastTap = -Infinity;
let distance = 0;
const separation = () => {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, travel: 0 });
  moved = pointers.size > 1;
  if (view.mode === 'walk') setTour(false);
  if (pointers.size === 2) distance = separation();
});

canvas.addEventListener('pointermove', event => {
  if (!image) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const x = event.clientX;
  const y = event.clientY;
  const pointer = pointers.get(event.pointerId);
  if (view.mode === 'gallery') {
    if (!paused && !reduced.matches) {
      view.light = [x / w, y / h];
      dirty = true;
    }
    sound.strum(x / w);
  }
  if (!pointer) return;
  const dx = (x - pointer.x) / w;
  const dy = (y - pointer.y) / h;
  pointer.travel += Math.hypot(x - pointer.x, y - pointer.y);
  pointer.x = x;
  pointer.y = y;
  if (pointer.travel > 6) moved = true;
  if (pointers.size === 2) {
    const [a, b] = pointers.values();
    const next = separation();
    if (distance > 4 && next > 4) zoomBy(next / distance, (a.x + b.x) / (2 * w), (a.y + b.y) / (2 * h));
    distance = next;
  } else if (view.mode === 'zoom') {
    pan(dx, dy);
  } else if (view.mode === 'walk') {
    look(-dx * Math.PI * 1.25, -dy * Math.PI * .86);
  }
});

canvas.addEventListener('pointerup', event => {
  if (!pointers.delete(event.pointerId) || moved || pointers.size) return;
  if (view.mode === 'walk') {
    move((event.clientX / canvas.clientWidth - .5) * 1.9, .81);
  } else if (view.mode === 'zoom') {
    if (event.timeStamp - lastTap < 330) reset();
    lastTap = event.timeStamp;
  }
});
canvas.addEventListener('pointercancel', event => pointers.delete(event.pointerId));
canvas.onclick = event => {
  if (view.mode === 'gallery' && (!event.detail || !moved)) toggleWalk();
};
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  zoomBy(Math.exp(-clamp(event.deltaY * (event.deltaMode ? .04 : .0018), -.48, .48)),
    event.clientX / canvas.clientWidth, event.clientY / canvas.clientHeight);
}, { passive: false });

function releaseControls() {
  keys.clear();
  stick.x = stick.y = 0;
  $('stick').firstElementChild.style.transform = '';
}

function steer(event) {
  const control = $('stick');
  const rect = control.getBoundingClientRect();
  const dx = event.clientX - rect.x - rect.width / 2;
  const dy = event.clientY - rect.y - rect.height / 2;
  const max = rect.width * .33;
  const divisor = Math.max(max, Math.hypot(dx, dy));
  stick.x = dx / divisor;
  stick.y = -dy / divisor;
  control.firstElementChild.style.transform = 'translate(' + stick.x * max + 'px,' + -stick.y * max + 'px)';
}

$('stick').addEventListener('pointerdown', event => {
  setTour(false);
  $('stick').setPointerCapture(event.pointerId);
  steer(event);
});
$('stick').addEventListener('pointermove', event => {
  if ($('stick').hasPointerCapture(event.pointerId)) steer(event);
});
$('stick').addEventListener('lostpointercapture', releaseControls);
window.addEventListener('blur', releaseControls);

function openDialog(id) {
  releaseControls();
  $(id).showModal();
}

for (const dialog of document.querySelectorAll('dialog')) {
  const close = addButton(dialog, '', () => dialog.close());
  close.className = 'close';
  close.innerHTML = '<svg aria-hidden="true"><use href="#cross"/></svg>';
  close.setAttribute('aria-label', '关闭');
  close.autofocus = true;
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
}

let format = matchMedia('(orientation: portrait)').matches ? 1 : 0;
let pixels = 3840;
function dimensions() {
  const aspect = [16 / 9, 9 / 16, canvas.clientWidth / canvas.clientHeight][format];
  return aspect > 1 ? [pixels, Math.round(pixels / aspect)] : [Math.round(pixels * aspect), pixels];
}

function preview() {
  const [w, h] = dimensions();
  choices($('formats'), format);
  choices($('pixels'), pixels === 3840 ? 0 : 1);
  $('work-name').textContent = title;
  $('size').textContent = 'PNG · ' + w + ' × ' + h;
  $('result').textContent = '';
  const scale = 680 / pixels;
  painter.capture(image, view, Math.round(w * scale), Math.round(h * scale), $('preview'));
}

function wallpaper() {
  if (!image || $('wallpaper').disabled) return;
  openDialog('export');
  preview();
}

async function download() {
  $('save').disabled = true;
  $('result').textContent = '正在绘制壁纸…';
  const [w, h] = dimensions();
  const name = title + '-' + styles[view.style] + '-' + w + 'x' + h + '.png';
  try {
    const blob = await painter.capture(image, view, w, h);
    if (!blob) throw new Error('图片生成失败');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.textContent = '若未自动下载，点此打开图片保存';
    link.target = '_blank';
    link.rel = 'noopener';
    link.style.color = 'inherit';
    $('result').replaceChildren(link);
    link.click();
    link.removeAttribute('download');
    setTimeout(() => URL.revokeObjectURL(link.href), 120000);
  } catch {
    $('result').textContent = '导出失败，请尝试高清尺寸或换用系统浏览器。';
  } finally {
    $('save').disabled = false;
  }
}

function fullIcon() {
  const full = document.fullscreenElement || gallery.classList.contains('immersive');
  icon($('full'), full ? 'shrink' : 'expand', full ? '退出全屏' : '全屏');
}

async function fullscreen() {
  try {
    if (gallery.classList.contains('immersive')) gallery.classList.remove('immersive');
    else if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
    else gallery.classList.toggle('immersive');
  } catch {
    gallery.classList.toggle('immersive');
  }
  fullIcon();
}
document.addEventListener('fullscreenchange', fullIcon);
Array.from($('formats').children).forEach((button, i) => {
  button.onclick = () => { format = i; preview(); };
});
Array.from($('pixels').children).forEach((button, i) => {
  button.onclick = () => { pixels = i ? 1920 : 3840; preview(); };
});

styles.forEach((style, i) => addButton($('finishes'), style, () => changeStyle(i)));
for (const range of document.querySelectorAll('input[type="range"]')) {
  range.oninput = () => {
    const value = range.valueAsNumber / 100;
    range.nextElementSibling.value = range.value;
    if (range.id === 'volume') sound.setVolume(value);
    else view[range.id] = value;
    dirty = true;
  };
  range.oninput();
}
$('defaults').onclick = () => {
  changeStyle(0);
  for (const range of document.querySelectorAll('input[type="range"]')) {
    range.value = range.defaultValue;
    range.oninput();
  }
};

$('music').onclick = $('listen').onclick = sound.toggle;
$('choose').onclick = () => $('file').click();
$('file').onchange = () => {
  const file = $('file').files[0];
  if (file) sound.useFile(file);
  $('file').value = '';
};
$('original').onclick = () => sound.useFile(null);
$('styles').onclick = () => openDialog('settings');
$('wallpaper').onclick = wallpaper;
$('save').onclick = download;
$('full').onclick = fullscreen;
$('guide').onclick = () => openDialog('manual');
$('motion').onclick = () => setPaused(!paused);
$('enter').onclick = toggleWalk;
$('inspect').onclick = toggleInspect;
$('tour').onclick = () => toggleTour();
$('orbit').onclick = () => toggleTour(true);
$('home').onclick = $('restore').onclick = reset;
$('less').onclick = () => zoomBy(.8);
$('more').onclick = () => zoomBy(1.25);
$('retry').onclick = loadWheat;

const shortcuts = {
  enter: toggleWalk, z: toggleInspect, f: fullscreen, e: wallpaper, m: sound.toggle,
  r: $('tour').onclick, b: $('orbit').onclick,
  p: $('styles').onclick, v: () => changeStyle(view.style + 1), ' ': $('motion').onclick, '0': reset,
  '=': $('more').onclick, '+': $('more').onclick, '-': $('less').onclick,
  escape: () => {
    gallery.classList.remove('immersive');
    fullIcon();
    mode('gallery');
  },
};
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || dialogOpen()) return;
  const key = event.key.toLowerCase();
  if ((key === 'enter' || key === ' ') && event.target.closest('button, a')) return;
  if (key === ' ' && event.target === canvas && view.mode === 'gallery') {
    event.preventDefault();
    if (!event.repeat) toggleWalk();
    return;
  }
  if (view.mode === 'walk' && /^(w|a|s|d|arrow(up|down|left|right))$/.test(key)) {
    setTour(false);
    keys.add(key);
  } else if (view.mode === 'zoom' && key.startsWith('arrow')) {
    pan((Number(key === 'arrowleft') - Number(key === 'arrowright')) * .1,
      (Number(key === 'arrowup') - Number(key === 'arrowdown')) * .1);
  } else if (Object.hasOwn(shortcuts, key)) {
    if (!event.repeat || ['+', '=', '-'].includes(key)) shortcuts[key]();
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));

window.addEventListener('resize', () => {
  // 只有尚未移动过的入场镜头跟随原画重新构图，行走中转屏不打断漫游。
  if (atEntrance) reset();
  dirty = true;
  if ($('export').open) preview();
});
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(animation);
  releaseControls();
  if (!document.hidden) {
    dirty = true;
    animation = requestAnimationFrame(tick);
  }
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  cancelAnimationFrame(animation);
  notify('画面暂时中断，正在恢复');
});
canvas.addEventListener('webglcontextrestored', () => {
  painter = createPainter(canvas);
  dirty = true;
  cancelAnimationFrame(animation);
  animation = requestAnimationFrame(tick);
});

$('wallpaper').disabled = $('enter').disabled = $('inspect').disabled = true;
changeStyle(0);
setPaused(paused);
mode('gallery');
if (canvas.dataset.enter) {
  delete canvas.dataset.enter;
  toggleWalk();
}
loadWheat();
animation = requestAnimationFrame(tick);
