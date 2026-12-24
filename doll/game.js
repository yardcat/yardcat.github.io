import { createRound, GRIP_RULES_VERSION, SAFE } from './physics.mjs?v=1.3.0';
import { DOLL_BY_ID, DOLL_ITEMS, PLAY_COST, PRIZES, TIERS, dollId } from '../tree/doll-rules.mjs?v=1.0.0';
import { requestId, requestTreasure } from '../tree/shared-garden.js?v=3.5.5';
import { createSound } from './sound.js?v=1.0.0';

const byId = id => document.getElementById(id);
const canvas = byId('world');
const controls = { stick: byId('stick'), grab: byId('grab'), burst: byId('burst') };
const loading = byId('loading');
const guide = byId('guide'), collection = byId('collection');
const sounds = createSound();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const updates = typeof BroadcastChannel === 'function' ? new BroadcastChannel('garden-treasure') : null;
const sync = () => requestTreasure({ action: 'sync', withDoll: true, visitorHistory: 'paged' });
const pressed = new Set();
const directions = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
const front = .067;
let scene, joystick, rotation;
let jawX = 0, jawZ = 0, yaw = front, viewGoal = front, clock = 0;
let last = 0, lastDraw = 0, dirty = true, lost = false;
let result = '', until = 0, won = false;
let round, wallet, machine, receipt;
let pending = false, selling = false, selectedTier = 'normal';
let shelfOrder = [];

function resetRound() {
  round = createRound(onEvent, {
    pile: machine.pile, onTimeout: grab,
    restock: () => machine.pile.map(toy => ({ ...toy })),
  });
  dirty = true;
  scene?.resize();
}

function accept(data, playing = false) {
  if (!data?.treasure || (wallet && data.treasure.revision < wallet.revision)) return;
  wallet = data.treasure;
  byId('coins').textContent = wallet.coins;
  const changed = data.machine && data.machine.turn !== machine?.turn;
  if (data.machine) machine = data.machine;
  if (changed && !playing) resetRound();
  if (!playing) updateCount();
}

function notifyGarden(data) {
  // 只同步余额与背包给已打开的小院，不转发机柜里每只玩偶的坐标。
  try {
    const ownerKey = localStorage.getItem('garden-treasure-owner:v1');
    if (ownerKey) updates?.postMessage({ ownerKey, result: { ...data, machine: undefined } });
  } catch { /* 小院下次打开宝箱时仍会同步。 */ }
}

function updateCount() {
  const owned = DOLL_ITEMS.filter(item => wallet.items[item.id]);
  byId('count').textContent = owned.length + '/' + DOLL_ITEMS.length;
  byId('stock').textContent = '机内 ' + machine.pile.length + ' 只';
  return owned.reduce((n, item) => n + wallet.items[item.id], 0);
}

function showKeepsakes() {
  try {
    const old = JSON.parse(localStorage.getItem('doll:prizes:v1') || '{}');
    const names = Object.keys(PRIZES).filter(id => Number.isSafeInteger(old?.[id]) && old[id] > 0);
    if (!names.length) return;
    byId('keepsakes').hidden = false;
    byId('keepsakes').querySelector('p').textContent = names.map(id => PRIZES[id] + ' ×' + old[id]).join('、');
  } catch { /* 旧版免费机柜的收藏不参与共享宝箱结算。 */ }
}

async function sell(item) {
  if (selling || pending || !wallet.items[item.id]) return;
  selling = true;
  const status = byId('storage');
  status.textContent = '正在出售…';
  try {
    const data = await requestTreasure({
      action: 'sell', item: item.id, revision: wallet.revision, withDoll: true, visitorHistory: 'paged',
    });
    accept(data);
    notifyGarden(data);
    status.textContent = `已出售${item.name}，获得 ${data.soldFor} 沙币。`;
  } catch (error) {
    accept(error.snapshot);
    status.textContent = error.message;
  } finally {
    selling = false;
    showPrizes();
  }
}

function showPrizes() {
  byId('summary').textContent = `共 ${updateCount()} 只 · 小院余额 ${wallet.coins} 沙币`;
  for (const tab of byId('tiers').children) {
    const tier = tab.dataset.tier;
    const count = DOLL_ITEMS.filter(item => item.tier === tier && wallet.items[item.id]).length;
    tab.firstChild.textContent = `${TIERS[tier].name} ${count}/${Object.keys(PRIZES).length}`;
    tab.setAttribute('aria-pressed', String(tier === selectedTier));
  }
  const list = byId('prizes');
  list.replaceChildren();
  list.dataset.tier = selectedTier;
  const items = shelfOrder.filter(item => item.tier === selectedTier);
  for (const item of items) {
    const tile = document.createElement('li');
    const image = document.createElement('img');
    image.src = item.image;
    image.alt = '';
    tile.append(image, PRIZES[item.kind]);
    if (wallet.items[item.id]) {
      const amount = document.createElement('span');
      amount.textContent = '×' + wallet.items[item.id];
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '卖 +' + item.price;
      button.setAttribute('aria-label', `出售一只${item.name}，获得 ${item.price} 沙币`);
      button.addEventListener('click', () => sell(item));
      tile.append(amount, button);
    } else {
      tile.className = 'waiting';
      tile.setAttribute('aria-label', item.name + '，还没抓到');
    }
    list.append(tile);
  }
}

for (const [tier, spec] of Object.entries(TIERS)) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.dataset.tier = tier;
  const price = document.createElement('small');
  price.textContent = spec.price + ' 沙币 / 只';
  tab.append(spec.name, price);
  tab.addEventListener('click', () => {
    selectedTier = tier;
    showPrizes();
  });
  byId('tiers').append(tab);
}

function celebrate() {
  if (reduced.matches) return;
  controls.burst.replaceChildren();
  const colors = ['#ffc745', '#ff6a69', '#78f2d0', '#fff4c2'];
  for (let i = 0; i < 29; i++) {
    const bit = document.createElement('i');
    bit.style.setProperty('--x', (Math.random() - .5) * 62 + 'vmin');
    bit.style.setProperty('--y', -11 - Math.random() * 38 + 'vmin');
    bit.style.background = colors[i % colors.length];
    bit.addEventListener('animationend', () => bit.remove(), { once: true });
    controls.burst.append(bit);
  }
}

function onEvent(name, detail) {
  sounds.play(name);
  dirty = true;
  if (name === 'lower') {
    clearMovement();
    result = '';
    won = false;
  } else if (name === 'win') {
    const item = DOLL_BY_ID.get(receipt.won);
    selectedTier = item.tier;
    updateCount();
    won = true;
    until = clock + 3.4;
    result = `抓到${item.name}！已收入宝箱`;
    celebrate();
  } else if (name === 'ready') {
    // 滑落后的碰撞在不同设备上可能相差一帧，下一局始终从服务端落点开始。
    // 保留原对象，避免每次归位都让场景重建整柜模型。补货已由 restock 处理。
    if (receipt.refilled) {
      result = '最后一只已入库，机柜已随机补满！';
    } else {
      round.pile.forEach((toy, i) => Object.assign(toy, machine.pile[i]));
    }
    updateCount();
  } else if (name === 'miss' || name === 'slip') {
    until = clock + 2.8;
    result = name === 'miss' ? '抓空了，换个角度试试'
      : detail === 'lift' ? '夹住了，但提起时滑掉了！'
        : detail === 'carry' ? '差一点，玩偶在搬运途中滑掉了！'
          : '差一点！下爪时再对准一些';
  }
}

const hints = {
  lower: '正在下爪…', close: '收紧爪子…', lift: '正在提起…',
  carry: '抓住了！正往落奖口移动', open: '松爪…', drop: '看看下面的取物口！',
};
function updateMessage() {
  const output = byId('message');
  const showResult = result && clock < until && !round.aiming;
  let text = showResult ? result : hints[round.phase];
  const hit = round.phase === 'aim' ? round.target() : null;
  const targetName = hit && DOLL_BY_ID.get(dollId(hit.toy)).name;
  const tier = showResult && won ? DOLL_BY_ID.get(receipt.won).tier : hit?.toy.tier ?? '';
  if (output.dataset.tier !== tier) output.dataset.tier = tier;
  if (!text && round.phase === 'aim') {
    if (wallet.coins < PLAY_COST) {
      text = '沙币不足，卖出玩偶或回小院赚沙币';
    } else if (round.aiming && round.seconds <= 5) {
      text = `${round.seconds} 秒后自动下爪 · 花费 ${PLAY_COST} 沙币`;
    } else if (round.aiming) {
      text = !hit ? '移到玩偶正上方' : hit.offset <= SAFE
        ? '已对准' + targetName + '，按「抓取」下爪'
        : '靠近' + targetName + '，再移一点点';
    } else {
      text = targetName ? `${targetName} · 摇杆移动，按「抓取」下爪` : '摇杆移动 · 滑动换视角 · 按「抓取」下爪';
    }
  }
  if (output.textContent !== (text || '')) {
    output.textContent = text || '';
    output.toggleAttribute('data-win', Boolean(showResult && won));
  }
}

function paused() {
  return document.hidden || guide.open || collection.open || lost || pending || selling;
}

function clearMovement() {
  joystick = null;
  pressed.clear();
  jawX = jawZ = 0;
  dirty = true;
}

function stopInput() {
  clearMovement();
  rotation = null;
  sounds.running(false);
  last = 0;
}

function dialog(panel) {
  stopInput();
  if (panel === collection) {
    // 只在打开时排序。卖完一只后不把别的玩偶移到手指下，避免连点误售。
    shelfOrder = [...DOLL_ITEMS].sort((a, b) => (wallet.items[b.id] ?? 0) - (wallet.items[a.id] ?? 0));
    byId('storage').textContent = '与小院宝箱的「我的宝物」共享库存。';
    showPrizes();
  }
  panel.showModal();
  panel.scrollTop = 0;
}

function changeView() {
  sounds.unlock();
  sounds.play('click');
  viewGoal = Math.abs(viewGoal) < .43 ? .66 : viewGoal > 0 ? -.66 : front;
}

async function grab() {
  if (paused() || !scene || round.phase !== 'aim') return;
  sounds.unlock();
  pending = true;
  stopInput();
  controls.grab.disabled = controls.stick.disabled = byId('shelf').disabled = true;
  byId('message').textContent = '正在投币…';
  const operation = {
    action: 'doll-grab', revision: wallet.revision, visitorHistory: 'paged',
    item: { requestId: requestId(), turn: machine.turn, x: round.claw.x, z: round.claw.z, rulesVersion: GRIP_RULES_VERSION },
  };
  try {
    let data;
    try {
      data = await requestTreasure(operation);
    } catch (error) {
      // 版本冲突只换宝箱版本，绝不换掉瞄准时的机柜轮次。超时重发复用同一编号。
      if (error.snapshot?.code === 'conflict') operation.revision = error.snapshot.treasure.revision;
      else if (error.status) throw error;
      data = await requestTreasure(operation);
    }
    receipt = data.grab;
    accept(data, true);
    notifyGarden(data);
    round.grab(receipt.slip);
  } catch (error) {
    if (!error.snapshot?.machine) {
      showProblem('暂时无法核对扣币和奖品，请重新加载查看宝箱。');
      lost = true;
      return;
    }
    accept(error.snapshot, true);
    resetRound();
    updateCount();
    won = false;
    result = error.message;
    until = clock + 3.5;
  } finally {
    pending = false;
    last = 0;
    controls.grab.disabled = controls.stick.disabled = byId('shelf').disabled = lost || round.phase !== 'aim';
    updateMessage();
  }
}

function setJoy(event) {
  const dx = event.clientX - joystick.x, dz = event.clientY - joystick.y;
  const len = Math.hypot(dx, dz);
  const force = Math.max(0, Math.min(1, (len / joystick.radius - .13) / .87));
  jawX = dx * force / (len || 1);
  jawZ = dz * force / (len || 1);
}

controls.stick.addEventListener('pointerdown', event => {
  if (joystick || event.button !== 0 || paused() || round.phase !== 'aim') return;
  event.preventDefault();
  sounds.unlock();
  controls.stick.setPointerCapture(event.pointerId);
  const rect = controls.stick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const radius = rect.height * .37;
  // 从球头起拖时以手指为原点，直接按周围的箭头也能移动。
  const onKnob = Math.hypot(event.clientX - cx, event.clientY - cy) < radius * .68;
  joystick = {
    pointer: event.pointerId, radius, x: onKnob ? event.clientX : cx, y: onKnob ? event.clientY : cy,
  };
  setJoy(event);
});
controls.stick.addEventListener('pointermove', event => {
  if (joystick?.pointer === event.pointerId) setJoy(event);
});
canvas.addEventListener('pointerdown', event => {
  if (!scene || rotation || event.button !== 0 || paused()) return;
  canvas.setPointerCapture(event.pointerId);
  rotation = { pointer: event.pointerId, x: event.clientX, yaw };
});
canvas.addEventListener('pointermove', event => {
  if (rotation?.pointer !== event.pointerId) return;
  const shift = (event.clientX - rotation.x) * 2.5 / Math.min(canvas.clientWidth, canvas.clientHeight);
  viewGoal = Math.max(-1.035, Math.min(1.035, rotation.yaw - shift));
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  controls.stick.addEventListener(type, event => {
    if (joystick?.pointer === event.pointerId) {
      joystick = null;
      jawX = jawZ = 0;
      dirty = true;
    }
  });
  canvas.addEventListener(type, event => {
    if (rotation?.pointer === event.pointerId) rotation = null;
  });
}

controls.grab.addEventListener('click', grab);
byId('view').addEventListener('click', changeView);
byId('help').addEventListener('click', () => dialog(guide));
byId('shelf').addEventListener('click', () => {
  if (pending || selling) return;
  dialog(collection);
  refresh();
});
byId('sound').addEventListener('click', event => {
  event.currentTarget.setAttribute('aria-pressed', String(sounds.toggle()));
});
for (const panel of [guide, collection]) {
  panel.addEventListener('close', stopInput);
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) panel.close();
  });
}

window.addEventListener('keydown', event => {
  if (!scene || paused() || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.code;
  if (directions[key]) {
    event.preventDefault();
    if (round.phase !== 'aim' || event.repeat) return;
    sounds.unlock();
    pressed.add(key);
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  } else if (key === 'Space' || key === 'Enter') {
    if (event.target.closest('a, button') && event.target !== controls.stick) return;
    event.preventDefault();
    if (!event.repeat) grab();
  } else if (key === 'KeyV' && !event.repeat) {
    changeView();
  } else if (key === 'Home') {
    event.preventDefault();
    viewGoal = front;
  }
});
window.addEventListener('keyup', event => {
  if (pressed.delete(event.code)) dirty = true;
});
window.addEventListener('blur', stopInput);
document.addEventListener('visibilitychange', stopInput);
async function refresh() {
  if (!scene || pending || selling || round.phase !== 'aim') return;
  try {
    const data = await sync();
    if (pending || selling || round.phase !== 'aim') return;
    const previous = wallet.revision;
    accept(data);
    if (collection.open && previous !== wallet.revision) showPrizes();
  } catch (error) {
    if (collection.open) byId('storage').textContent = error.message;
  }
}
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

function draw(dx = 0, dz = 0) {
  scene.render(round, reduced.matches ? 0 : clock, dx, dz, yaw);
  lastDraw = clock;
  dirty = false;
}

function frame(now) {
  if (!paused()) {
    const dt = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    let dx = jawX, dz = jawZ;
    for (const key of pressed) {
      dx += directions[key][0];
      dz += directions[key][1];
    }
    const length = Math.max(1, Math.hypot(dx, dz));
    dx /= length;
    dz /= length;
    const viewing = yaw !== viewGoal;
    if (viewing) {
      const ease = reduced.matches || rotation ? 1 : 1 - Math.exp(-11 * dt);
      yaw += (viewGoal - yaw) * ease;
      if (Math.abs(viewGoal - yaw) < .0005) yaw = viewGoal;
    }
    const busy = round.phase !== 'aim';
    const before = round.seconds;
    round.step(dt, dx, dz);
    const locked = pending || round.phase !== 'aim';
    if (controls.grab.disabled !== locked) {
      controls.grab.disabled = controls.stick.disabled = byId('shelf').disabled = locked;
    }
    sounds.running(round.moving || ['lift', 'lower', 'carry', 'home'].includes(round.phase));
    if (!pending) updateMessage();
    // 静止时只让灯泡低帧率闪动，减少动作模式下完全停绘。
    if (dirty || viewing || busy || locked || round.moving || round.seconds !== before ||
        (!reduced.matches && clock - lastDraw > (round.flash ? .085 : .19))) {
      draw(dx, dz);
    }
  }
  requestAnimationFrame(frame);
}

function showProblem(message) {
  loading.textContent = message;
  const retry = document.createElement('button');
  retry.textContent = '重新加载';
  retry.addEventListener('click', () => location.reload());
  loading.append(retry);
  loading.hidden = false;
}

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lost = true;
  stopInput();
  showProblem('画面暂时中断，正在等待图形设备恢复。');
});
canvas.addEventListener('webglcontextrestored', () => {
  lost = false;
  loading.hidden = true;
  scene?.resize();
  dirty = true;
});

async function openArcade() {
  try {
    const [{ createScene }, data] = await Promise.all([import('./scene.js?v=1.3.0'), sync()]);
    if (!data.machine) throw new Error('娃娃机服务暂未就绪，请稍后重新加载。');
    accept(data);
    showKeepsakes();
    byId('price').textContent = PLAY_COST + ' 沙币 / 爪';
    scene = createScene(canvas, controls);
    draw();
    new ResizeObserver(() => {
      scene.resize();
      dirty = true;
    }).observe(canvas);
    for (const id of ['shelf', 'sound', 'view', 'grab', 'stick']) byId(id).disabled = false;
    loading.hidden = true;
    requestAnimationFrame(frame);
  } catch (error) {
    console.error('娃娃机初始化失败', error);
    scene = null;
    if (!machine) return showProblem(error.message);
    showProblem(window.WebGL2RenderingContext
      ? '娃娃机加载失败，请检查网络和浏览器的硬件加速设置。'
      : '请使用支持 WebGL 2 的浏览器打开娃娃机。');
  }
}

openArcade();
