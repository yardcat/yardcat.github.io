import { branchPositions, drawTree } from './tree-art.js';

const STORAGE_KEY = 'yardcat.peach-garden.v1';
const HOUR = 60 * 60 * 1000;
const CYCLE = 24 * HOUR;
const BLOOM = 16 * HOUR;
const FRUIT = 22 * HOUR;
const MAX_CHIMES = branchPositions.length;
const clock = new Intl.NumberFormat('zh-CN', { minimumIntegerDigits: 2 });

const stage = document.querySelector('#tree-stage');
const artwork = document.querySelector('#tree-art');
const canvas = document.querySelector('#peach-tree');
const phaseLabel = document.querySelector('#phase');
const growthMeter = document.querySelector('#growth-meter');
const growthValue = document.querySelector('#growth-value');
const countdown = document.querySelector('#countdown');
const waterButton = document.querySelector('#water');
const addButton = document.querySelector('#add-chime');
const feedback = document.querySelector('#feedback');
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
        .slice(0, MAX_CHIMES).map(text => text.slice(0, chimeText.maxLength)),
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
  const growth = Math.min(1, elapsed / BLOOM + state.waters * .07);
  const progress = Math.floor(growth * 100);
  artwork.style.setProperty('--tree-scale', (.62 + growth * .38).toFixed(3));
  growthMeter.value = progress;
  growthValue.textContent = `${progress}%`;

  let phase = 'growing';
  let name = growth < .3 ? '树苗生长' : '枝叶生长';
  let next = '距离开花';
  let remaining = BLOOM - cycleAge;
  if (cycleAge >= FRUIT) {
    phase = 'fruiting';
    name = '桃子成熟';
    next = '距离新周期';
    remaining = CYCLE - cycleAge;
  } else if (cycleAge >= BLOOM) {
    phase = 'flowering';
    name = '桃花盛开';
    next = '距离结果';
    remaining = FRUIT - cycleAge;
  }

  if (phase !== lastPhase) {
    drawTree(canvas, phase);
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
    chime.style.setProperty('--branch-x', `${x / canvas.width * 100}%`);
    chime.style.setProperty('--branch-y', `${y / canvas.height * 100}%`);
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
  characterCount.textContent = `${chimeText.value.length} / ${chimeText.maxLength}`;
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
  saveState(growthMeter.value === 100 ? '浇好啦，桃树已经长成。' : '浇好啦，桃树又长大了一点。');
  stage.classList.remove('is-watering');
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-watering')));
});

addButton.addEventListener('click', () => openEditor(null, 'add'));
chimeText.addEventListener('input', updateCharacterCount);
document.querySelector('#cancel-chime').addEventListener('click', () => editor.close());

chimeForm.addEventListener('submit', event => {
  event.preventDefault();
  const text = chimeText.value.trim();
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
