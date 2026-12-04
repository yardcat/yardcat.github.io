import { VIEW, branchPositions, drawTree } from './tree-art.js?v=2.8.1';
import { createLeafLayer } from './leaves.js?v=2.8.1';
import { createCritters } from './animals.js?v=2.8.5';
import { createSky } from './sky.js?v=2.8.1';
import { createFx } from './fx.js?v=2.8.1';
import { requestGarden, requestFeed, requestId } from './shared-garden.js?v=2.8.2';
import { createBarrage } from './barrage.js?v=2.8.6';
import { chimeArt, chimePreview, CHIME_STYLES, isChimeShape } from './chime-art.js?v=2.9.0';
import { createFeed, readCache, writeCache } from './feed.js?v=2.8.4';

const HOUR = 60 * 60 * 1000;
const CYCLE = 24 * HOUR;
const BLOOM = 16 * HOUR;
const FRUIT = 22 * HOUR;
const MAX_CHIMES = branchPositions.length;
const clock = new Intl.NumberFormat('zh-CN', { minimumIntegerDigits: 2 });
const PHASE_NAMES = { growing: '枝叶生长', flowering: '银杏渐黄', fruiting: '金叶满树' };
// 调试面板最多列最新的 50 条弹幕，够看又不至于把面板撑爆。
const DEBUG_BARRAGE_LIMIT = 50;

const stage = document.querySelector('#tree-stage');
const artwork = document.querySelector('#tree-art');
const canvas = document.querySelector('#ginkgo-tree');
const phaseLabel = document.querySelector('#phase');
const growthMeter = document.querySelector('#growth-meter');
const growthValue = document.querySelector('#growth-value');
const countdown = document.querySelector('#countdown');
const waterButton = document.querySelector('#water');
const addButton = document.querySelector('#add-chime');
const feedback = document.querySelector('#feedback');
const scene = document.querySelector('#scene');
const leaves = createLeafLayer(document.querySelector('#leaf-layer'), scene, artwork);
const sky = createSky(scene);
const fx = createFx(document.querySelector('#fx-layer'), scene, sky);

function ripple(x, y) {
  const ring = document.createElement('i');
  ring.className = 'ripple';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  scene.append(ring);
  ring.addEventListener('animationend', () => ring.remove());
}
const critters = createCritters(scene, document.querySelector('#critters'), stage, document.querySelector('#perched-bird'), { fx, leaves, ripple });
const chimesOnTree = document.querySelector('#branch-chimes');
const chimeList = document.querySelector('#chime-list');
const chimeCount = document.querySelector('#chime-count');
const emptyChimes = document.querySelector('#empty-chimes');
const editor = document.querySelector('#chime-dialog');
const editorTitle = document.querySelector('#dialog-title');
const chimeForm = document.querySelector('#chime-form');
const chimeText = document.querySelector('#chime-text');
const characterCount = document.querySelector('#character-count');
const styleGrid = document.querySelector('#chime-styles');
const styleNote = document.querySelector('#chime-style-note');
const chimeFeedback = document.querySelector('#chime-feedback');
const cancelChime = document.querySelector('#cancel-chime');
const saveChime = document.querySelector('#save-chime');
const debugPanel = document.querySelector('#debug-panel');
const debugBarrageList = document.querySelector('#debug-barrage-list');
const debugBarrageTotal = document.querySelector('#debug-barrage-total');
const debugBarrageToggle = document.querySelector('#debug-barrage-toggle');
const leafButtons = [...document.querySelectorAll('.debug-panel [data-leaf]')];

let state;
let lastPhase;
let greeted;
let editingId;
let chimeRequestId;
let editorTrigger;
let watering = false;
let waterRequestId;
// 弹窗里挑的铃铛样式；空字符串表示「随机」，跟没挑过一样。
let pickedShape = '';
const STYLE_NOTE_AUTO = styleNote.textContent;
// 调试面板里强制切换的树叶阶段；null 表示跟随真实周期。
let phaseOverride = null;
// 最近一次拿到的弹幕，和庭院快照一起写进本地缓存。
let barrageMessages = [];
let barrage;
let feed;

function renderTree() {
  if (!state) return;
  const elapsed = Math.max(0, Date.now() - state.plantedAt);
  const cycleAge = elapsed % CYCLE;
  const growth = Math.min(1, elapsed / BLOOM + state.waters * .01);
  const progress = Math.floor(growth * 100);
  artwork.style.setProperty('--tree-scale', (.76 + growth * .28).toFixed(3));
  growthMeter.value = progress;
  growthValue.textContent = `${progress}%`;

  let phase = 'growing';
  let name = growth < .3 ? '树苗生长' : '枝叶生长';
  let next = '距离转黄';
  let remaining = BLOOM - cycleAge;
  if (cycleAge >= FRUIT) {
    phase = 'fruiting';
    name = '金叶满树';
    next = '距离新周期';
    remaining = CYCLE - cycleAge;
  } else if (cycleAge >= BLOOM) {
    phase = 'flowering';
    name = '银杏渐黄';
    next = '距离金黄';
    remaining = FRUIT - cycleAge;
  }

  // 调试面板可以强制某个阶段，只看叶子颜色，不影响真实周期的倒计时。
  const shown = phaseOverride ?? phase;
  if (shown !== lastPhase) {
    drawTree(canvas, shown);
    leaves.setPhase(shown);
    stage.dataset.phase = shown;
    phaseLabel.dataset.phase = shown;
    lastPhase = shown;
  }
  phaseLabel.textContent = phaseOverride ? `${PHASE_NAMES[phaseOverride]}（调试）` : name;
  const seconds = Math.ceil(remaining / 1000);
  const hours = clock.format(Math.floor(seconds / 3600));
  const minutes = clock.format(Math.floor(seconds / 60) % 60);
  const secondPart = clock.format(seconds % 60);
  countdown.textContent = `${next} ${hours}:${minutes}:${secondPart} · 24 小时一轮`;
}

// 调试面板：按时间倒序列出最新的 50 条弹幕，点一条就立刻播一条。
function renderDebugBarrage() {
  if (debugPanel.hidden) return;
  const all = barrage.list();
  const latest = [...all]
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .slice(0, DEBUG_BARRAGE_LIMIT);
  debugBarrageTotal.textContent = all.length > latest.length ? `${latest.length} / ${all.length}` : `${all.length}`;
  if (debugBarrageList.hidden) return;
  debugBarrageList.replaceChildren();
  if (!latest.length) {
    const empty = document.createElement('li');
    empty.className = 'is-empty';
    empty.textContent = '还没有读到弹幕。';
    debugBarrageList.append(empty);
    return;
  }
  for (const message of latest) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = message.text;
    button.title = '点击立刻播放这条弹幕';
    button.addEventListener('click', () => barrage.play(message.id));
    item.append(button);
    debugBarrageList.append(item);
  }
}

// 弹窗里的样式挑选：第一格「随机」，后面每格一张缩略图，点一下换一次选中。
function buildStylePicker() {
  const tiles = [];

  const random = document.createElement('button');
  random.type = 'button';
  random.className = 'chime-style is-auto';
  random.dataset.shape = '';
  random.title = '随机样式';
  random.setAttribute('aria-label', '随机样式');
  random.setAttribute('aria-pressed', 'true');
  const mark = document.createElement('span');
  const markName = document.createElement('span');
  mark.className = 'chime-style-art is-mark';
  mark.textContent = '?';
  markName.className = 'chime-style-name';
  markName.textContent = '随机';
  random.append(mark, markName);
  tiles.push(random);

  for (const { key, name } of CHIME_STYLES) {
    const art = chimePreview(key);
    if (!art) continue;
    const tile = document.createElement('button');
    const bell = document.createElement('span');
    const caption = document.createElement('span');
    tile.type = 'button';
    tile.className = 'chime-style';
    tile.dataset.shape = key;
    tile.title = name;
    tile.setAttribute('aria-label', name);
    tile.setAttribute('aria-pressed', 'false');
    // 缩略图统一用同一套颜色，比较的是造型本身。
    tile.style.setProperty('--chime-a', art.colors.a);
    tile.style.setProperty('--chime-b', art.colors.b);
    tile.style.setProperty('--chime-c', art.colors.c);
    tile.style.setProperty('--chime-ink', art.colors.ink);
    bell.className = 'chime-style-art';
    bell.innerHTML = art.svg;
    caption.className = 'chime-style-name';
    caption.textContent = name;
    tile.append(bell, caption);
    tiles.push(tile);
  }

  styleGrid.replaceChildren(...tiles);
  styleGrid.addEventListener('click', event => {
    const tile = event.target.closest('.chime-style');
    if (!tile) return;
    selectShape(tile.dataset.shape ?? '');
    chimeFeedback.textContent = '';
  });
}

function selectShape(shape) {
  pickedShape = isChimeShape(shape) ? shape : '';
  for (const tile of styleGrid.children) {
    tile.setAttribute('aria-pressed', String(tile.dataset.shape === pickedShape));
  }
  const name = CHIME_STYLES.find(style => style.key === pickedShape)?.name;
  styleNote.textContent = name ? `已选：${name}（挂上去以后还能换）` : STYLE_NOTE_AUTO;
}

function renderChimes() {
  const focused = document.activeElement;
  chimesOnTree.replaceChildren();
  chimeList.replaceChildren();
  state.chimes.forEach(({ id, slot, text, shape }) => {
    const [x, y] = branchPositions[slot];
    const art = chimeArt(id, slot, state.plantedAt, shape);
    const chime = document.createElement('button');
    const body = document.createElement('span');
    const bell = document.createElement('span');
    const caption = document.createElement('span');
    chime.className = 'tree-chime';
    chime.style.setProperty('--branch-x', `${x / VIEW.w * 100}%`);
    chime.style.setProperty('--branch-y', `${y / VIEW.h * 100}%`);
    chime.style.setProperty('--delay', `${slot * -.7}s`);
    chime.style.setProperty('--chime-period', `${4.6 + slot * .37}s`);
    // 每只风铃的外形、配色、铃牌版式都由 id 散列决定，彼此不重样，刷新也不变。
    chime.style.setProperty('--chime-a', art.colors.a);
    chime.style.setProperty('--chime-b', art.colors.b);
    chime.style.setProperty('--chime-c', art.colors.c);
    chime.style.setProperty('--chime-ink', art.colors.ink);
    chime.style.setProperty('--paper-tint', art.colors.a);
    chime.style.setProperty('--paper-edge', art.colors.b);
    chime.dataset.shape = art.shape;
    chime.dataset.tag = art.tag;
    body.className = 'chime-body';
    bell.className = 'chime-bell';
    bell.innerHTML = art.svg;
    caption.className = 'chime-striker';
    caption.textContent = text;
    body.append(bell, caption);
    chime.append(body);
    chime.type = 'button';
    chime.dataset.chimeId = id;
    chime.setAttribute('aria-label', `编辑风铃：${text}`);
    chime.addEventListener('click', () => openEditor({ id, text, shape }, chimesOnTree));
    chimesOnTree.append(chime);

    const item = document.createElement('li');
    const entry = document.createElement('button');
    const label = document.createElement('span');
    const action = document.createElement('span');
    const remove = document.createElement('button');
    label.textContent = text;
    action.textContent = '编辑';
    entry.type = 'button';
    entry.className = 'chime-open';
    entry.dataset.chimeId = id;
    entry.append(label, action);
    entry.addEventListener('click', () => openEditor({ id, text, shape }, chimeList));
    remove.type = 'button';
    remove.className = 'chime-remove';
    remove.dataset.chimeId = id;
    remove.textContent = '删除';
    remove.setAttribute('aria-label', `删除风铃：${text}`);
    remove.addEventListener('click', () => deleteChime(id, remove));
    item.append(entry, remove);
    chimeList.append(item);
  });
  emptyChimes.hidden = state.chimes.length > 0;
  chimeCount.textContent = `${state.chimes.length} / ${MAX_CHIMES}`;
  addButton.disabled = state.chimes.length >= MAX_CHIMES;
  const id = focused?.dataset?.chimeId;
  if (id && !focused.isConnected && !editor.open) {
    const parent = focused.classList.contains('tree-chime') ? chimesOnTree : chimeList;
    parent.querySelector(`[data-chime-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }
}

// 删除风铃：第一次点变成「确认删除」，4 秒内再点一次才真的删，避免误触。
const removeTimers = new WeakMap();

async function deleteChime(id, button) {
  if (!button.dataset.pending) {
    button.dataset.pending = 'yes';
    button.textContent = '确认删除';
    removeTimers.set(button, setTimeout(() => {
      delete button.dataset.pending;
      button.textContent = '删除';
    }, 4000));
    return;
  }
  clearTimeout(removeTimers.get(button));
  removeTimers.delete(button);
  button.disabled = true;
  button.textContent = '删除中';
  try {
    applyGarden(await requestGarden({ action: 'remove', id }));
    feedback.textContent = '风铃已取下。';
  } catch (error) {
    applyGarden(error.snapshot);
    button.disabled = false;
    delete button.dataset.pending;
    button.textContent = '删除';
    feedback.textContent = error.message;
  }
}

function applyGarden(snapshot) {
  if (!Number.isSafeInteger(snapshot?.revision) || !Number.isSafeInteger(snapshot.plantedAt) ||
      !Number.isSafeInteger(snapshot.waters) || !Array.isArray(snapshot.chimes) ||
      (state && snapshot.revision < state.revision)) return;
  const changedChimes = !state || JSON.stringify(state.chimes) !== JSON.stringify(snapshot.chimes);
  state = snapshot;
  waterButton.disabled = watering;
  if (feedback.dataset.loadingError) {
    feedback.textContent = '';
    delete feedback.dataset.loadingError;
  }
  renderTree();
  if (changedChimes) renderChimes();
  // 首次读到共享庭院后再打招呼，避免页面还没立起来就冒气泡。
  if (!greeted) {
    greeted = true;
    setTimeout(() => critters.greet(), 900);
  }
  writeCache({
    garden: { plantedAt: state.plantedAt, waters: state.waters, revision: state.revision, chimes: state.chimes },
    messages: barrageMessages,
  });
}

// 轮询失败时不清空已有内容：能画出什么就先画什么，只在连续失败后提示。
function reportLink(failures) {
  if (!failures) {
    if (feedback.dataset.loadingError) {
      feedback.textContent = '';
      delete feedback.dataset.loadingError;
    }
    return;
  }
  if (failures < 2) return;
  feedback.dataset.loadingError = 'true';
  feedback.textContent = state
    ? '共享庭院暂时连不上，正在重试；页面上是上次保存的样子。'
    : '共享庭院暂时无法读取，页面会自动重试。';
}

function applyFeed(data) {
  if (Array.isArray(data?.messages)) {
    barrageMessages = data.messages;
    barrage.setMessages(barrageMessages);
    renderDebugBarrage();
  }
  applyGarden(data);
}

function updateCharacterCount() {
  const chars = Array.from(chimeText.value);
  if (chars.length > 6) chimeText.value = chars.slice(0, 6).join('');
  characterCount.textContent = `${Array.from(chimeText.value).length} / 6`;
  chimeText.setCustomValidity('');
}

function openEditor(chime, trigger) {
  editingId = chime?.id;
  chimeRequestId = editingId ?? requestId();
  editorTrigger = trigger;
  editorTitle.textContent = chime ? '编辑风铃' : '挂上风铃';
  chimeText.value = chime?.text ?? '';
  // 没存过样式（老风铃）就停在「随机」，保存时会把样式一起补上。
  selectShape(chime?.shape ?? '');
  chimeFeedback.textContent = '';
  updateCharacterCount();
  editor.showModal();
}

waterButton.addEventListener('click', async () => {
  watering = true;
  waterButton.disabled = true;
  waterRequestId ??= requestId();
  try {
    applyGarden(await requestGarden({ action: 'water', id: waterRequestId }));
    waterRequestId = undefined;
  } catch {
    feedback.textContent = '这次浇水还未确认，请点浇水重试。';
    return;
  } finally {
    watering = false;
    waterButton.disabled = false;
  }
  feedback.textContent = growthMeter.value === 100 ? '浇好啦，银杏已经长成。' : '浇好啦，银杏又长大了一点。';
  const rect = artwork.getBoundingClientRect();
  const box = scene.getBoundingClientRect();
  fx.burst(rect.left - box.left + rect.width * .5, rect.top - box.top + rect.height * .9, 'drop', 14);
  stage.classList.remove('is-watering');
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-watering')));
});

addButton.addEventListener('click', () => openEditor(null, chimesOnTree));
chimeText.addEventListener('input', () => {
  updateCharacterCount();
  chimeFeedback.textContent = '';
});
cancelChime.addEventListener('click', () => editor.close());
editor.addEventListener('cancel', event => {
  if (saveChime.disabled) event.preventDefault();
});

chimeForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (saveChime.disabled) return;
  const text = Array.from(chimeText.value.trim()).slice(0, 6).join('');
  if (!text) {
    chimeText.setCustomValidity('请写下风铃文字。');
    chimeText.reportValidity();
    return;
  }
  const isNew = !editingId;
  saveChime.disabled = cancelChime.disabled = true;
  chimeText.readOnly = true;
  try {
    const snapshot = await requestGarden({
      action: isNew ? 'hang' : 'edit',
      id: chimeRequestId,
      text,
      // null = 交还给散列去挑，和从没挑过一样。
      shape: pickedShape || null,
    });
    applyGarden(snapshot);
    if (isNew && snapshot.chimes.find(chime => chime.id === chimeRequestId)?.text !== text) {
      editingId = chimeRequestId;
      editorTitle.textContent = '编辑风铃';
      chimeFeedback.textContent = '上一次提交的风铃已挂好。可以再次保存以更新文字。';
      return;
    }
  } catch (error) {
    applyGarden(error.snapshot);
    chimeFeedback.textContent = error.message;
    chimeText.focus();
    return;
  } finally {
    saveChime.disabled = cancelChime.disabled = false;
    chimeText.readOnly = false;
  }
  feedback.textContent = isNew ? '风铃挂好啦。' : '风铃文字已保存。';
  editingId = chimeRequestId;
  editor.close();
});

editor.addEventListener('close', () => {
  const nextFocus = editingId && editorTrigger?.querySelector(`[data-chime-id="${CSS.escape(editingId)}"]`);
  (nextFocus ?? addButton).focus({ preventScroll: true });
});

drawTree(canvas, 'growing');
buildStylePicker();
barrage = createBarrage(feedback, { poll: false });
feed = createFeed({ request: requestFeed, onData: applyFeed, onState: reportLink });

// 先拿本地快照把树和风铃画出来，再去服务器核对；首次访问才等网络。
const cached = readCache();
if (cached?.garden) {
  barrageMessages = Array.isArray(cached.messages) ? cached.messages : [];
  barrage.setMessages(barrageMessages);
  renderDebugBarrage();
  applyGarden(cached.garden);
}
feed.start();

setInterval(renderTree, 1000);

// 数据只在进入页面时拉一次；切回前台再补一次（5 秒内不重复）。
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  renderTree();
  feed.refresh();
});

// ---- 点击树：摇晃 + “沙沙”声 ----
let audioContext;
function playRustle() {
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const length = Math.floor(audioContext.sampleRate * 1.1);
    const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      const burst = .55 + .45 * Math.sin(t * Math.PI * 9);
      data[i] = (Math.random() * 2 - 1) * burst * Math.sin(t * Math.PI);
    }
    const source = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = 5200;
    filter.Q.value = .8;
    gain.gain.value = .22;
    source.connect(filter).connect(gain).connect(audioContext.destination);
    source.start();
  } catch { /* 浏览器不支持音频时只保留文字和动画 */ }
}

function showRustleWord(event) {
  const box = stage.getBoundingClientRect();
  const word = document.createElement('span');
  word.className = 'rustle-word';
  word.textContent = ['沙沙', '沙沙沙', '沙~沙~'][Math.floor(Math.random() * 3)];
  word.style.left = `${event.clientX - box.left + (Math.random() - .5) * 60}px`;
  word.style.top = `${event.clientY - box.top - 10}px`;
  word.style.setProperty('--drift', `${(Math.random() - .5) * 50}px`);
  stage.append(word);
  word.addEventListener('animationend', () => word.remove());
}

scene.addEventListener('click', event => {
  if (event.target.closest('.tree-chime, .time-switch, .debug-panel')) return;
  const pet = event.target.closest('.pet');
  if (pet && (event.detail === 0 || !critters.isBehindTree(pet))) return;
  const tree = canvas.getBoundingClientRect();
  const x = (event.clientX - tree.left) / tree.width;
  const y = (event.clientY - tree.top) / tree.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return;
  const pixel = canvas.getContext('2d').getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1);
  if (pixel.data[3] < 128) return;
  event.stopPropagation();
  artwork.classList.remove('is-shaking');
  void artwork.offsetWidth;
  artwork.classList.add('is-shaking');
  showRustleWord(event);
  playRustle();
  const box = scene.getBoundingClientRect();
  leaves.burstAt(event.clientX - box.left, event.clientY - box.top);
  critters.scare();
  fx.burst(event.clientX - box.left, event.clientY - box.top, 'spark', 8);
}, true);
artwork.addEventListener('animationend', event => {
  if (event.target === artwork) artwork.classList.remove('is-shaking', 'is-breeze');
});

// 阵风：树轻轻摇动，叶子飘落，小鸟受惊
leaves.onGust(strength => {
  if (strength > .9) critters.scare();
  if (artwork.classList.contains('is-shaking')) return;
  artwork.classList.remove('is-breeze');
  void artwork.offsetWidth;
  artwork.classList.add('is-breeze');
});

// ---- 昼夜切换、星星、点击河面/天空/草地、鼠标光晕 ----
const stars = document.querySelector('#stars');
for (let i = 0; i < 46; i += 1) {
  const star = document.createElement('i');
  star.className = 'star';
  star.style.left = `${Math.random() * 100}%`;
  star.style.top = `${Math.random() * 100}%`;
  star.style.animationDelay = `${-Math.random() * 3}s`;
  star.style.animationDuration = `${2 + Math.random() * 3}s`;
  stars.append(star);
}

// 页面标题已并入控制面板，找不到旧节点时退回到面板标题，别让尾部的彩蛋代码整段抛错。
const titleEl = document.querySelector('#garden-title') ?? document.querySelector('#care-title');
const timeSwitch = document.querySelector('#time-switch');
const versionBadge = document.querySelector('#version-badge');
const debugMode = new URLSearchParams(location.search).has('debug');
if (debugMode) {
  timeSwitch.hidden = false;
  versionBadge.hidden = false;
  debugPanel.hidden = false;
  renderDebugBarrage();
}

function pressLeaf(phase) {
  leafButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.leaf === phase)));
}
for (const button of leafButtons) {
  button.addEventListener('click', () => {
    phaseOverride = button.dataset.leaf === 'auto' ? null : button.dataset.leaf;
    pressLeaf(button.dataset.leaf);
    renderTree();
  });
}
pressLeaf(phaseOverride ?? 'auto');

debugBarrageToggle.addEventListener('click', () => {
  const open = debugBarrageList.hidden;
  debugBarrageList.hidden = !open;
  debugBarrageToggle.setAttribute('aria-expanded', String(open));
  debugBarrageToggle.setAttribute('aria-pressed', String(open));
  renderDebugBarrage();
});
let titleClicks = 0;
let lastTitleClick = 0;
titleEl.addEventListener('click', () => {
  const now = Date.now();
  titleClicks = now - lastTitleClick < 600 ? titleClicks + 1 : 1;
  lastTitleClick = now;
  if (titleClicks >= 5) {
    titleClicks = 0;
    const nextHidden = !timeSwitch.hidden;
    timeSwitch.hidden = nextHidden;
    versionBadge.hidden = nextHidden;
  }
});

const switchButtons = [...document.querySelectorAll('.time-switch button')];
function pressPeriod(period) {
  switchButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.period === period)));
}
for (const button of switchButtons) {
  button.addEventListener('click', () => {
    const period = button.dataset.period === 'auto' ? null : button.dataset.period;
    sky.setOverride(period);
    pressPeriod(button.dataset.period);
  });
}
pressPeriod(sky.current() ?? 'auto');

function fishJump(x, y) {
  const fish = document.createElement('i');
  fish.className = 'fish';
  scene.append(fish);
  const dir = Math.random() > .5 ? 1 : -1;
  const frames = [0, .25, .5, .75, 1].map(t => {
    const dx = dir * t * 60;
    const dy = -Math.sin(t * Math.PI) * 40;
    const angle = dir * (-50 + t * 100);
    return { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${angle}deg) scaleX(${dir})`, opacity: t === 0 || t === 1 ? 0 : 1 };
  });
  fish.animate(frames, { duration: 900, easing: 'ease-out' }).onfinish = () => {
    fish.remove();
    ripple(x + dir * 60, y);
    fx.burst(x + dir * 60, y, 'drop', 8);
  };
}

scene.addEventListener('click', event => {
  if (event.target.closest('.tree-art, .pet, .time-switch, .debug-panel')) return;
  const box = scene.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  const ratio = y / box.height;
  if (ratio > .66 && ratio < .82) {
    ripple(x, y);
    fx.burst(x, y, 'drop', 8);
    if (Math.random() > .4) fishJump(x, y);
  } else if (ratio < .6) {
    fx.burst(x, y, 'star', 14);
    leaves.gust(.8);
  } else {
    fx.burst(x, y, 'spark', 10);
    ripple(x, y);
  }
});

scene.addEventListener('pointermove', event => {
  const box = scene.getBoundingClientRect();
  scene.style.setProperty('--mx', `${event.clientX - box.left}px`);
  scene.style.setProperty('--my', `${event.clientY - box.top}px`);
  scene.style.setProperty('--glow-o', '1');
});
scene.addEventListener('pointerleave', () => scene.style.setProperty('--glow-o', '0'));

