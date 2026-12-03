import { VIEW, branchPositions, drawTree } from './tree-art.js';
import { createLeafLayer } from './leaves.js';
import { createCritters } from './animals.js';
import { createSky } from './sky.js';
import { createFx } from './fx.js';

const STORAGE_KEY = 'yardcat.peach-garden.v1';
const HOUR = 60 * 60 * 1000;
const CYCLE = 24 * HOUR;
const BLOOM = 16 * HOUR;
const FRUIT = 22 * HOUR;
const MAX_CHIMES = branchPositions.length;
const clock = new Intl.NumberFormat('zh-CN', { minimumIntegerDigits: 2 });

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
const critters = createCritters(scene, document.querySelector('#critters'), artwork, artwork, { fx, leaves, ripple });
const chimesOnTree = document.querySelector('#branch-chimes');
const chimeList = document.querySelector('#chime-list');
const chimeCount = document.querySelector('#chime-count');
const emptyChimes = document.querySelector('#empty-chimes');
const editor = document.querySelector('#chime-dialog');
const editorTitle = document.querySelector('#dialog-title');
const chimeForm = document.querySelector('#chime-form');
const chimeText = document.querySelector('#chime-text');
const characterCount = document.querySelector('#character-count');

function readState(raw) {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    if (!Number.isSafeInteger(saved?.plantedAt) || saved.plantedAt <= 0 ||
        !Number.isSafeInteger(saved.waters) || saved.waters < 0 || !Array.isArray(saved.chimes)) {
      return null;
    }
    return {
      plantedAt: saved.plantedAt,
      waters: saved.waters,
      chimes: saved.chimes.filter(text => typeof text === 'string' && text.trim())
        .slice(0, MAX_CHIMES).map(text => Array.from(text.trim()).slice(0, 6).join("")),
    };
  } catch {
    return null;
  }
}

function loadState() {
  try {
    return readState(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveState(message = '') {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    feedback.textContent = message;
  } catch {
    feedback.textContent = '浏览器暂时无法保存，刷新后可能丢失这次进度。';
  }
}

const savedState = loadState();
let state = savedState ?? { plantedAt: Date.now(), waters: 0, chimes: [] };
let lastPhase;
let editingIndex = null;
let editorTrigger;

function renderTree() {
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

  if (phase !== lastPhase) {
    drawTree(canvas, phase);
    leaves.setPhase(phase);
    stage.dataset.phase = phase;
    phaseLabel.dataset.phase = phase;
    lastPhase = phase;
  }
  phaseLabel.textContent = name;
  const seconds = Math.ceil(remaining / 1000);
  const hours = clock.format(Math.floor(seconds / 3600));
  const minutes = clock.format(Math.floor(seconds / 60) % 60);
  const secondPart = clock.format(seconds % 60);
  countdown.textContent = `${next} ${hours}:${minutes}:${secondPart} · 24 小时一轮`;
}

function renderChimes() {
  chimesOnTree.replaceChildren();
  chimeList.replaceChildren();
  state.chimes.forEach((text, index) => {
    const [x, y] = branchPositions[index];
    const chime = document.createElement('button');
    const body = document.createElement('span');
    const caption = document.createElement('span');
    chime.className = 'tree-chime';
    chime.type = 'button';
    chime.style.setProperty('--branch-x', `${x / VIEW.w * 100}%`);
    chime.style.setProperty('--branch-y', `${y / VIEW.h * 100}%`);
    chime.style.setProperty('--delay', `${index * -.7}s`);
    chime.setAttribute('aria-label', `编辑风铃：${text}`);
    body.className = 'chime-body';
    caption.textContent = text;
    body.append(caption);
    chime.append(body);
    chime.addEventListener('click', () => openEditor(index, 'tree'));
    chimesOnTree.append(chime);

    const item = document.createElement('li');
    const edit = document.createElement('button');
    const label = document.createElement('span');
    const action = document.createElement('span');
    edit.type = 'button';
    label.textContent = text;
    action.textContent = '编辑';
    edit.append(label, action);
    edit.addEventListener('click', () => openEditor(index, 'list'));
    item.append(edit);
    chimeList.append(item);
  });
  emptyChimes.hidden = state.chimes.length > 0;
  chimeCount.textContent = `${state.chimes.length} / ${MAX_CHIMES}`;
  addButton.disabled = state.chimes.length >= MAX_CHIMES;
}

function updateCharacterCount() {
  const chars = Array.from(chimeText.value);
  if (chars.length > 6) chimeText.value = chars.slice(0, 6).join('');
  characterCount.textContent = `${Array.from(chimeText.value).length} / 6`;
  chimeText.setCustomValidity('');
}

function openEditor(index, trigger) {
  editingIndex = index;
  editorTrigger = trigger;
  editorTitle.textContent = index === null ? '挂上风铃' : '编辑风铃';
  chimeText.value = index === null ? '' : state.chimes[index];
  updateCharacterCount();
  editor.showModal();
}

waterButton.addEventListener('click', () => {
  state.waters += 1;
  renderTree();
  saveState(growthMeter.value === 100 ? '浇好啦，银杏已经长成。' : '浇好啦，银杏又长大了一点。');
  const rect = artwork.getBoundingClientRect();
  const box = scene.getBoundingClientRect();
  fx.burst(rect.left - box.left + rect.width * .5, rect.top - box.top + rect.height * .9, 'drop', 14);
  stage.classList.remove('is-watering');
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-watering')));
});

addButton.addEventListener('click', () => openEditor(null, 'add'));
chimeText.addEventListener('input', updateCharacterCount);
document.querySelector('#cancel-chime').addEventListener('click', () => editor.close());

chimeForm.addEventListener('submit', event => {
  event.preventDefault();
  const text = Array.from(chimeText.value.trim()).slice(0, 6).join('');
  if (!text) {
    chimeText.setCustomValidity('请写下风铃文字。');
    chimeText.reportValidity();
    return;
  }
  if (editingIndex === null && state.chimes.length >= MAX_CHIMES) {
    feedback.textContent = '枝头已经挂满风铃，可以编辑已有的风铃。';
    editor.close();
    return;
  }
  const index = editingIndex ?? state.chimes.length;
  state.chimes[index] = text;
  saveState(editingIndex === null ? '风铃挂好啦。' : '风铃文字已保存。');
  editingIndex = index;
  renderChimes();
  editor.close();
});

editor.addEventListener('close', () => {
  const sceneChime = chimesOnTree.children[editingIndex];
  const listChime = chimeList.children[editingIndex]?.firstElementChild;
  const nextFocus = editorTrigger === 'tree' ? sceneChime : listChime;
  (nextFocus ?? addButton).focus({ preventScroll: true });
});

window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY) return;
  const updated = readState(event.newValue);
  if (!updated) return;
  state = updated;
  renderTree();
  renderChimes();
});

if (!savedState) saveState();
renderTree();
renderChimes();
waterButton.disabled = false;
setInterval(renderTree, 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) renderTree();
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

artwork.addEventListener('click', event => {
  if (event.target.closest('.tree-chime')) return;
  artwork.classList.remove('is-shaking');
  void artwork.offsetWidth;
  artwork.classList.add('is-shaking');
  showRustleWord(event);
  playRustle();
  const box = scene.getBoundingClientRect();
  leaves.burstAt(event.clientX - box.left, event.clientY - box.top);
  critters.scare();
  fx.burst(event.clientX - box.left, event.clientY - box.top, 'spark', 8);
});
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

const titleEl = document.querySelector('#garden-title');
const timeSwitch = document.querySelector('#time-switch');
const versionBadge = document.querySelector('#version-badge');
const debugMode = new URLSearchParams(location.search).has('debug');
if (debugMode) {
  timeSwitch.hidden = false;
  versionBadge.hidden = false;
}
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
  if (event.target.closest('.tree-art, .pet, .time-switch')) return;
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

