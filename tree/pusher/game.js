import { chipArt } from './art.js?v=1.0.0';
import { createMachine, STEP, SUPPLY } from './machine.mjs?v=1.1.0';

const byId = id => document.getElementById(id);
const help = byId('guide');
const result = byId('result');
const tip = byId('tip');
const drop = byId('drop');
const effects = byId('effects');
const lane = byId('lane');
const laneNames = ['左槽', '中槽', '右槽'];
const viewButton = byId('view');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const recordKey = 'garden-pusher:best:v1';
const embedded = window.parent !== window && new URLSearchParams(location.search).has('embed');
const art = {};
let canvas = byId('table');
let machine = createMachine(collect);
let view, pointer;
let held = null, repeatAt = Infinity;
let best = 0, previousBest = 0, streak = 0, lastWin = -Infinity;
let streakPoints = 0, longest = 0, doubles = 0;
let last = 0, elapsed = 0, clock = 0, frame = 0;
let angle = .83;
let overhead = false;

document.body.classList.toggle('embed', embedded);
byId('back').hidden = embedded;
byId('supply').textContent = SUPPLY;
for (const icon of document.querySelectorAll('[data-value]')) {
  const value = icon.dataset.value;
  art[value] = chipArt(Number(value));
  icon.width = icon.height = 80;
  icon.getContext('2d').drawImage(art[value].face, 0, 0, 80, 80);
}

function readBest() {
  try {
    const value = Number(localStorage.getItem(recordKey));
    if (Number.isSafeInteger(value) && value > best) best = value;
  } catch { /* 禁用本地存储时，保留当前机柜内的纪录。 */ }
  byId('best').textContent = best;
}

function hint() {
  tip.classList.remove('win');
  tip.textContent = !machine.state.stock ? '最后一推，等筹码落稳…'
    : matchMedia('(pointer: coarse)').matches ? '拖动瞄准，松手投放 · 按住按钮连投'
      : '点台面投放，或按 ← → 瞄准、空格投放';
}

function collect(chip, points) {
  streak = clock - lastWin < .65 ? streak + 1 : 1;
  longest = Math.max(longest, streak);
  streakPoints = streak === 1 ? points : streakPoints + points;
  lastWin = clock;
  const { score } = machine.state;
  byId('score').textContent = score;
  if (score > best) {
    readBest();
    if (score > best) {
      best = score;
      byId('best').textContent = best;
      try { localStorage.setItem(recordKey, String(best)); } catch { /* 仍可继续玩。 */ }
    }
  }
  const [x, y] = view.payout(chip.x);
  const label = document.createElement('b');
  label.style.left = x * 100 + '%';
  label.style.top = y * 100 + '%';
  label.textContent = '+' + points;
  const double = points > chip.value;
  if (double) doubles++;
  label.classList.toggle('double', double);
  effects.append(label);
  setTimeout(() => label.remove(), 960);
  tip.classList.add('win');
  tip.textContent = streak > 1 ? streak + ' 枚连落！共 +' + streakPoints + ' 分'
    : (double ? '双倍得分' : '筹码入槽') + '  +' + points;
}

function syncStock() {
  const { stock } = machine.state;
  byId('stock').textContent = stock;
  byId('left').disabled = byId('right').disabled = drop.disabled = !stock;
  drop.querySelector('span').textContent = stock ? '投一枚' : '结算中';
}

function shoot() {
  if (!view || document.hidden || help.open || result.open) return;
  if (machine.state.finished) return start();
  if (!machine.drop()) return;
  syncStock();
  if (!machine.state.stock) {
    release();
    hint();
  }
}

function release() {
  held = null;
  repeatAt = Infinity;
  drop.classList.remove('held');
}

function cancelInput() {
  pointer = null;
  release();
}

function start() {
  if (result.open) result.close();
  readBest();
  previousBest = best;
  if (machine.state.finished) machine = createMachine(collect);
  byId('score').textContent = '0';
  effects.replaceChildren();
  lastWin = -Infinity;
  elapsed = clock = streak = longest = doubles = 0;
  lane.textContent = laneNames[machine.state.bonus];
  syncStock();
  hint();
  document.querySelector('main').focus({ preventScroll: true });
  updateLoop();
}

function finish() {
  const { score, collected } = machine.state;
  byId('summary').textContent = score > previousBest ? '刷新本机纪录！' : '本局得分';
  byId('total').textContent = score;
  byId('receipt').textContent = '共收集 ' + collected + ' 枚筹码 · 本机最高 ' + best + ' 分';
  byId('breakdown').textContent = '双倍入槽 ' + doubles + ' 枚　最长连落 ' + longest + ' 枚';
  drop.querySelector('span').textContent = '再来一局';
  drop.disabled = false;
  tip.textContent = byId('receipt').textContent;
  result.showModal();
}

function draw(now) {
  // 部分内置浏览器挂起画面时不派发松手事件，恢复后不能沿用挂起前的拖动或连投。
  if (last && now - last > 500) {
    cancelInput();
    last = 0;
  }
  // 高刷屏无需反复绘制同一物理帧，未投第一枚时也降低空转开销。
  const interval = machine.state.stock === SUPPLY && pointer == null && !overhead && angle === .83 ? 32 : 15;
  if (last && now - last < interval) {
    frame = requestAnimationFrame(draw);
    return;
  }
  const dt = last ? Math.min((now - last) / 1000, .1) : 0;
  last = now;
  elapsed += dt;
  const bonus = machine.state.bonus;
  while (elapsed >= STEP && !machine.state.finished) {
    machine.step();
    clock += STEP;
    elapsed -= STEP;
    // 连投跟随物理时钟，慢帧和页面恢复时不会累积定时器任务。
    if (clock >= repeatAt && !machine.state.cooldown) shoot();
  }
  if (bonus !== machine.state.bonus) lane.textContent = laneNames[machine.state.bonus];
  const goal = overhead ? 1.24 : .83;
  angle = reduced.matches || Math.abs(angle - goal) < .001 ? goal : angle + (goal - angle) * (1 - Math.exp(-12 * dt));
  view.render(machine.state, angle);
  drop.classList.toggle('cool', !!machine.state.cooldown);
  if (tip.classList.contains('win') && clock - lastWin > 1.3) hint();
  if (machine.state.finished) finish();
  else frame = requestAnimationFrame(draw);
}

function updateLoop() {
  cancelAnimationFrame(frame);
  last = 0;
  cancelInput();
  if (document.hidden || help.open || !view || machine.state.finished) return;
  frame = requestAnimationFrame(draw);
}

function move(delta) {
  if (view && !help.open && !result.open) machine.aim(machine.state.aim + delta);
}

function aimAt(event) {
  const box = canvas.getBoundingClientRect();
  const x = view.aimAt((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  if (Number.isFinite(x)) machine.aim(x);
}

function bindTable() {
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || !machine.state.stock || pointer != null) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    aimAt(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (pointer === event.pointerId || (pointer == null && event.pointerType === 'mouse' && !event.buttons)) aimAt(event);
  });
  canvas.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    aimAt(event);
    shoot();
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  canvas.addEventListener('pointercancel', () => { pointer = null; });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
}

function changeView() {
  overhead = !overhead;
  viewButton.setAttribute('aria-pressed', String(overhead));
  viewButton.querySelector('span').textContent = overhead ? '正面' : '俯视';
  if (machine.state.finished) view?.render(machine.state, overhead ? 1.24 : .83);
}

byId('left').addEventListener('click', () => move(-.5));
byId('right').addEventListener('click', () => move(.5));
drop.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !machine.state.stock || !view) return;
  held = event.pointerId;
  repeatAt = clock + .55;
  drop.classList.add('held');
  drop.setPointerCapture(held);
  shoot();
});
drop.addEventListener('pointermove', event => {
  if (event.pointerId !== held) return;
  const box = drop.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) release();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  drop.addEventListener(type, event => { if (event.pointerId === held) release(); });
}
drop.addEventListener('contextmenu', event => event.preventDefault());
drop.addEventListener('click', event => {
  // 触摸和鼠标按下时已投过一枚，键盘与读屏软件仍走原生 click。
  if (!event.detail || machine.state.finished) shoot();
});
window.addEventListener('blur', cancelInput);
window.addEventListener('pagehide', cancelInput);
viewButton.addEventListener('click', changeView);
byId('again').addEventListener('click', start);
byId('help').addEventListener('click', () => {
  help.showModal();
  updateLoop();
});
help.addEventListener('close', updateLoop);
document.addEventListener('visibilitychange', updateLoop);
document.addEventListener('keydown', event => {
  if (help.open || result.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape' && embedded) {
    event.preventDefault();
    window.frameElement?.closest('dialog')?.close();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    move(event.key === 'ArrowLeft' ? -.5 : .5);
  } else if (event.code === 'KeyV' && !event.repeat) {
    changeView();
  } else if (event.code === 'Space' || (event.key === 'Enter' && event.target.matches('canvas, main'))) {
    if (event.target.closest('button, a') && event.target !== drop) return;
    event.preventDefault();
    if (!event.repeat) shoot();
  }
});

async function loadView(flat = false) {
  const loading = byId('loading');
  loading.hidden = false;
  if (!flat && window.WebGL2RenderingContext) {
    try {
      const { createView } = await import('./scene.js?v=1.1.0');
      view = createView(canvas, art, machine.state.chips.length + machine.state.stock);
      view.render(machine.state, angle);
      canvas.addEventListener('webglcontextlost', () => {
        view = null;
        updateLoop();
        loadView(true);
      }, { once: true });
    } catch (error) {
      console.warn('三维机柜加载失败，改用兼容视图。', error);
      view = null;
    }
  }
  if (!view) {
    // 已经绑定 WebGL 上下文的画布无法直接改用 2D。换画布，保留当前局面和得分。
    const next = canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas = next;
    try {
      const { createFlatView } = await import('./flat-view.js?v=1.0.1');
      view = createFlatView(canvas, art);
      view.render(machine.state, angle);
    } catch {
      view = null;
      loading.textContent = '机柜加载失败，请退出后重试。';
      return;
    }
  }
  bindTable();
  loading.hidden = true;
  if (flat) updateLoop();
  else start();
}

readBest();
loadView();
