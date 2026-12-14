import { createPainter, frame, clamp } from './paint.js?v=1.0.0';
import { createSound } from './sound.js?v=1.0.0';
import { pathAt } from './scenery.js?v=1.0.0';

const works = [
  ['wheat', '风吹麦浪', 'Wind in the Wheat', '红瓦小屋', '云朵在蓝天翻卷，一条小路穿过金色麦田，通向柏树旁的农舍。'],
  ['lotus', '睡莲初醒', 'Water Lilies', '睡莲深处', '粉色睡莲浮在水面，柳树的倒影映着晨光。'],
  ['night', '星河入梦', 'Sea of Stars', '湖畔灯火', '弯月和星云照亮了蓝色山谷里的一座小镇。'],
  ['sea', '潮声灯塔', 'Beacon at Sea', '白色灯塔', '巨浪拍向礁石，云层间的阳光落在灯塔上。'],
  ['maple', '枫林晚照', 'Amber Forest', '林间小溪', '斜阳穿过红叶，溪水在林间闪着金光。'],
  ['bridge', '春水江南', 'Spring Canal', '石拱桥', '桃花盛开，一艘乌篷船正穿过柳树下的石拱桥。'],
  ['rain', '巴黎听雨', 'Paris in the Rain', '街角咖啡馆', '红伞下的两个人走在巴黎雨夜，石板路上倒映着街灯。'],
  ['snow', '雪峰晨曦', 'Alpine Dawn', '雪山湖畔', '日光染红山尖，松林旁的小木屋亮着灯。'],
];
const styles = ['厚涂油彩', '刮刀油画', '柔和粉彩', '淡彩水绘', '琥珀罩染', '水墨浅绛'];
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const gallery = $('gallery');
let painter = createPainter($('painting'));
const canvas = painter.canvas;
const view = {
  scene: 0, style: 0, mode: 'gallery', time: 0, speed: .45, shine: .42, dust: .5,
  light: [.42, .36], x: .5, y: .5, zoom: 1,
  camera: { x: 0, z: 0, yaw: 0, pitch: 0 },
};
let image;
let requested = 0;
let paused = reduced.matches;
let dirty = true;
let tour = false;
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

function metadata() {
  const i = view.scene;
  const [, name, english, , description] = works[i];
  document.querySelector('h1').textContent = name;
  $('english').textContent = english;
  canvas.setAttribute('aria-label', name + '。' + description);
  $('number').textContent = String(i + 1).padStart(2, '0');
  gallery.style.setProperty('--progress', (i + 1) / works.length * 100 + '%');
  choices($('works'), i);
  const strip = $('works');
  const button = strip.children[i];
  if (strip.scrollWidth > strip.clientWidth) {
    strip.scrollTo({
      left: button.offsetLeft - strip.offsetLeft + (button.offsetWidth - strip.clientWidth) / 2,
      behavior: reduced.matches ? 'instant' : 'smooth',
    });
  }
  sound.select(i);
}

let loadToken = 0;
async function showWork(number) {
  const i = (number + works.length) % works.length;
  const token = ++loadToken;
  requested = i;
  gallery.classList.toggle('loading', !!image && i !== view.scene);
  gallery.setAttribute('aria-busy', 'true');
  $('wallpaper').disabled = true;
  try {
    const next = new Image();
    next.src = './art/' + works[i][0] + '.webp?v=1';
    await next.decode();
    // 连续切换时较早的下载可能最后完成，不能让旧图覆盖新选择。
    if (token !== loadToken) return;
    image = next;
    view.scene = i;
    metadata();
    mode(view.mode === 'zoom' ? 'gallery' : view.mode);
    draw();
    $('poster').hidden = true;
  } catch (error) {
    if (token !== loadToken) return;
    console.warn(error);
    requested = view.scene;
    notify('画作暂时无法显示，点缩略图重试');
  } finally {
    if (token === loadToken) {
      $('wallpaper').disabled = $('enter').disabled = $('inspect').disabled = !image;
      gallery.classList.remove('loading');
      gallery.setAttribute('aria-busy', 'false');
    }
  }
}

function changeStyle(i) {
  view.style = i % styles.length;
  choices($('finishes'), view.style);
  $('cycle').querySelector('span').textContent = styles[view.style];
  dirty = true;
}

function setTour(active) {
  tour = active;
  $('tour').querySelector('span').textContent = active ? '停止行走' : '去' + works[view.scene][3];
  $('tour').setAttribute('aria-pressed', String(active));
}

function reset() {
  setTour(false);
  Object.assign(view.camera, { x: 0, z: 0, yaw: 0, pitch: 0 });
  Object.assign(view, { x: .5, y: .5, zoom: 1 });
  $('scale').value = '100%';
  dirty = true;
}

function mode(next) {
  if (next === 'walk' && !painter.canWalk) {
    notify('此设备暂不支持 WebGL 2，可使用细看模式');
    next = 'zoom';
  }
  reset();
  releaseControls();
  view.mode = next;
  gallery.dataset.mode = next;
  const walking = next === 'walk';
  const zooming = next === 'zoom';
  $('route').hidden = $('stick').hidden = !walking;
  $('zoom').hidden = !zooming;
  $('enter').hidden = !painter.canWalk;
  $('enter').querySelector('span').textContent = walking ? '退出 3D' : '进入 3D';
  $('inspect').querySelector('span').textContent = zooming ? '退出细看' : '细看';
  icon($('enter'), walking ? 'back' : 'cube');
  icon($('inspect'), zooming ? 'back' : 'lens');
  $('motion').hidden = zooming || !painter.canWalk;
  const zoomHint = touch.matches ? '双指缩放' : '滚轮缩放';
  $('hint').textContent = walking ? '拖动转头 · ' + (touch.matches ? '摇杆行走' : 'WASD 行走')
    : zooming ? '拖动平移 · 双击还原' : (painter.canWalk ? '点击入画' : '点击细看') + '　·　' + zoomHint;
  if (zooming) {
    view.zoom = 2;
    $('scale').value = '200%';
  }
}

function toggleWalk() {
  if (!image) return;
  if (!painter.canWalk) return toggleInspect();
  mode(view.mode === 'walk' ? 'gallery' : 'walk');
}

function toggleTour() {
  if (view.mode !== 'walk') return;
  if (view.camera.z >= 10) reset();
  setTour(!tour);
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
  const c = view.camera;
  c.yaw = clamp(c.yaw + dx, -.42, .42);
  c.pitch = clamp(c.pitch + dy, -.17, .24);
  dirty = true;
}

function move(side, forward) {
  const c = view.camera;
  c.x = clamp(c.x + Math.cos(c.yaw) * side + Math.sin(c.yaw) * forward, -3.2, 3.2);
  c.z = clamp(c.z + Math.cos(c.yaw) * forward - Math.sin(c.yaw) * side, 0, 10);
  dirty = true;
}

function walk(dt) {
  const c = view.camera;
  if (tour) {
    const target = view.scene === 0 ? pathAt(c.z + .5) : Math.sin(c.z * .6) * .46;
    const ahead = view.scene === 0 ? pathAt(c.z + 3) : target;
    c.x += (target - c.x) * dt * 2.5;
    c.yaw += ((ahead - target) * .075 - c.yaw) * dt * 3;
    c.pitch *= 1 - dt * 3;
    c.z = Math.min(10, c.z + dt * 1.3);
    if (c.z >= 10) setTour(false);
    dirty = true;
    return;
  }
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  const x = clamp(stick.x + axis('d', 'a'), -1, 1);
  const z = clamp(stick.y + axis('w', 's'), -1, 1);
  if (x || z) move(x * dt * 2.4, z * dt * 2.4);
  const yaw = axis('arrowright', 'arrowleft');
  const pitch = axis('arrowdown', 'arrowup');
  if (yaw || pitch) look(yaw * dt * .51, pitch * dt * .38);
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
  if (!image || event.button !== 0) return;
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
    look(-dx * 1.35, -dy * .95);
  }
});

canvas.addEventListener('pointerup', event => {
  if (!pointers.delete(event.pointerId) || moved || pointers.size) return;
  if (view.mode === 'walk') {
    move((event.clientX / canvas.clientWidth - .5) * 1.9, .81);
  } else if (view.mode === 'zoom') {
    if (event.timeStamp - lastTap < 330) reset();
    lastTap = event.timeStamp;
  } else {
    mode(painter.canWalk ? 'walk' : 'zoom');
  }
});
canvas.addEventListener('pointercancel', event => pointers.delete(event.pointerId));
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
  $('work-name').textContent = works[view.scene][1];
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
  const name = works[view.scene][1] + '-' + styles[view.style] + '-' + w + 'x' + h + '.png';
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

works.forEach(([, name], i) => {
  const button = addButton($('works'), '', () => showWork(i));
  button.setAttribute('aria-label', name);
  button.title = name;
  button.style.setProperty('--pos', i / (works.length - 1) * 100 + '%');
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
$('cycle').onclick = () => changeStyle(view.style + 1);
$('enter').onclick = toggleWalk;
$('inspect').onclick = toggleInspect;
$('tour').onclick = toggleTour;
$('home').onclick = $('restore').onclick = reset;
$('less').onclick = () => zoomBy(.8);
$('more').onclick = () => zoomBy(1.25);
$('prev').onclick = () => showWork(requested - 1);
$('next').onclick = () => showWork(requested + 1);

const shortcuts = {
  enter: toggleWalk, z: toggleInspect, f: fullscreen, e: wallpaper, m: sound.toggle, r: toggleTour,
  p: $('styles').onclick, v: $('cycle').onclick, ' ': $('motion').onclick, '0': reset,
  '=': $('more').onclick, '+': $('more').onclick, '-': $('less').onclick,
  arrowleft: $('prev').onclick, arrowright: $('next').onclick,
  escape: () => {
    gallery.classList.remove('immersive');
    fullIcon();
    mode('gallery');
  },
};
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || dialogOpen()) return;
  const key = event.key.toLowerCase();
  if ((key === 'enter' || key === ' ') && event.target.closest('button')) return;
  if (view.mode === 'walk' && /^(w|a|s|d|arrow(up|down|left|right))$/.test(key)) {
    setTour(false);
    keys.add(key);
  } else if (view.mode === 'zoom' && key.startsWith('arrow')) {
    pan((Number(key === 'arrowleft') - Number(key === 'arrowright')) * .1,
      (Number(key === 'arrowup') - Number(key === 'arrowdown')) * .1);
  } else if (/^[1-8]$/.test(key)) {
    if (!event.repeat) showWork(Number(key) - 1);
  } else if (Object.hasOwn(shortcuts, key)) {
    if (!event.repeat || ['+', '=', '-'].includes(key)) shortcuts[key]();
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));

window.addEventListener('resize', () => {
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
metadata();
changeStyle(0);
setPaused(paused);
mode('gallery');
showWork(0);
animation = requestAnimationFrame(tick);
