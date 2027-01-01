import { PAGE_DESCRIPTIONS, TREE_COPY } from './garden-copy.mjs?v=1.10.0';
﻿import { TREE_BASE_Y, VIEW, branchPositions, drawTree } from './tree-art.js?v=3.4.1';
import { createSceneView } from './scene-motion.js?v=1.0.0';
import { createLeafLayer } from './leaves.js?v=3.4.0';
import { createGroundDepth } from './ground-depth.js?v=1.1.0';
import { createLiuGuard } from './liu-guard.js?v=1.4.2';
import { createCritters } from './animals.js?v=3.10.0';
import { createSky } from './sky.js?v=3.1.7';
import { createFx } from './fx.js?v=3.3.0';
import { requestGarden, requestFeed, requestId, requestTreasure, createChimeIdentity } from './shared-garden.js?v=3.5.5';
import { createBarrage } from './barrage.js?v=3.4.12';
import { chimeArt, chimeImage, CHIME_STYLES, isChimeShape } from './chime-art.js?v=2.9.14';
import { createFeed, readCache, writeCache } from './feed.js?v=3.3.0';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';
import { mountTreasure } from './treasure.js?v=3.38.1';
import { createCampfire, createHotpotMeal, createItemEffects } from './item-effects.js?v=1.9.20';
import { createShashaPerformance } from './shasha-performance.js?v=1.8.5';
import { createVisitors } from './visitors.js?v=1.8.10';
import { mountGardenDebug } from './debug.js?v=3.5.0';
import { createSeasons } from './seasons.js?v=1.6.1';
import { createRiver } from './river.js?v=1.6.0';
import { createMeadowTexture, plantVerge } from './meadow.js?v=1.1.0';
import { createRailway } from './railway.js?v=1.0.2';
import { createGardenGrowth } from './garden-growth.js?v=1.4.24';
import { createSurvival } from './garden-survival.js?v=2.8.1';
import { createFarm } from './garden-farm.js?v=1.21.1';
import { createFlowerPlacement } from './garden-flowers.js?v=1.2.5';
import { createEstate } from './garden-estate.js?v=1.2.2';
import { createEntertainment } from './garden-entertainment.js?v=1.4.6';
// 麻将的 dial 和逻辑都改到首次开牌桌时再 import，见 ensureMahjong()。

const HOUR = 60 * 60 * 1000;
const CYCLE = 24 * HOUR;
const BLOOM = 16 * HOUR;
const FRUIT = 22 * HOUR;
const MAX_CHIMES = branchPositions.length;
const MATURE_SCALE = 1.04;

const depthLayer = document.querySelector('#scene-depth');
const stage = document.querySelector('#tree-stage');
stage.dataset.ground = String(TREE_BASE_Y / VIEW.h);
depthLayer.style.setProperty('--tree-base', `${TREE_BASE_Y / VIEW.h * 100}%`);
const groundDepth = createGroundDepth(depthLayer);
const artwork = document.querySelector('#tree-art');
const canvas = document.querySelector('#ginkgo-tree');
const phaseLabel = document.querySelector('#phase');
const growthMeter = document.querySelector('#growth-meter');
const growthValue = document.querySelector('#growth-value');
const growthLabel = document.querySelector('#growth-label');
const countdown = document.querySelector('#countdown');
const mobileTreeSummary = document.querySelector('#mobile-tree-summary');
const addButton = document.querySelector('#add-chime');
const feedback = document.querySelector('#feedback');
const actionsBar = document.querySelector('#garden-actions');
const actionsToggle = document.querySelector('#actions-toggle');
const scene = document.querySelector('#scene');
const MOBILE_LAYOUT = matchMedia('(max-width: 800px), (max-width: 950px) and (pointer: coarse)');
const sceneScroll = document.querySelector('#scene-scroll');
const sceneView = createSceneView(scene, sceneScroll, MOBILE_LAYOUT);
const themeColor = document.querySelector('meta[name="theme-color"]');
let mahjong;
for (const description of document.querySelectorAll('[data-garden-copy]')) {
  description.textContent = PAGE_DESCRIPTIONS[description.dataset.gardenCopy];
}
const displayFields = Array.from(document.querySelectorAll('title, [data-garden-display]'), element => ({
  element, id: element.dataset.gardenDisplay ?? 'pageTitle', fallback: element.textContent,
}));
let display;
let displayReadAt = 0;

function applyDisplay(next, readAt = 0) {
  if (!next || typeof next !== 'object' || Array.isArray(next) || readAt < displayReadAt) return;
  display = next;
  displayReadAt = readAt;
  for (const { element, id, fallback } of displayFields) {
    const text = typeof display[id] === 'string' && display[id] ? display[id] : fallback;
    if (element.textContent !== text) element.textContent = text;
  }
}

const riverCanvas = document.querySelector('#river-motion');
const newYearEntry = document.querySelector('#menu-new-year');
const fireworkLaunch = document.querySelector('#firework-launch');
let newYearShow;
let launching = false;
let rain;
const seasons = createSeasons(scene, scene.closest('.scene-frame'), {
  onWeatherClick: text => growthBook?.announce(text),
  onRainChange: updateRain,
  onNewYearChange(enabled) {
    // 日期只控制元旦快捷菜单，进入小院、校时和跨日都不触发演出。
    newYearEntry.hidden = !enabled;
  },
});
const leaves = createLeafLayer(document.querySelector('#leaf-layer'), document.querySelector('#ground-leaves'), scene, artwork);
const sky = createSky(scene, {
  onPeriodChange(period) {
    document.documentElement.dataset.period = period;
    if (!document.documentElement.classList.contains('mahjong-open')) {
      themeColor.content = period === 'night' ? '#141b30' : '#ecf0ff';
    }
    mahjong?.setGardenPeriod(period);
  },
});
const waterline = document.querySelector('#river-outline');
const river = createRiver(riverCanvas, scene, sky.state, waterline, sceneView);
createMeadowTexture(document.querySelector('#meadow-texture'), scene);
const verge = plantVerge(depthLayer, document.querySelector('#wild-sprig'));
createRailway(document.querySelector('#railway'));
const fx = createFx(document.querySelector('#fx-layer'), scene, sky, sceneView, verge);
const identity = createChimeIdentity();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
try {
  localStorage.removeItem('garden-journal:v1');
} catch { /* Storage can be disabled. */ }

async function launchFireworks(consume, message) {
  if (launching || newYearShow?.playing) {
    if (message) message.textContent = '烟花已经点燃了。';
    return false;
  }
  launching = fireworkLaunch.disabled = newYearEntry.disabled = true;
  try {
    treasure.putAwayTools();
    // 在点击手势内解锁声音，模块和扣款请求可能要等一会儿。
    try { getAudioContext().resume().catch(() => {}); } catch { /* 支持无声播放 */ }
    const { createNewYearShow } = await import('./new-year-fireworks.js?v=1.10.0');
    newYearShow ??= createNewYearShow({
      scene, sceneScroll, river, reducedMotion, getAudioContext,
      sound: document.querySelector('#new-year-sound'),
      canvas: document.querySelector('#new-year-sky'),
      greeting: document.querySelector('#new-year-greeting'),
      skip: document.querySelector('#new-year-skip'),
      menu: document.querySelector('#pouch-toggle'),
      getShashaOutfit: shashaPerformance.outfit,
    });
    // 先备好演出。河岸按次扣款，已购道具只扣库存，解锁的故事不重复消费。
    if (consume && !await consume()) return false;
    newYearShow.play(true);
    return true;
  } catch (error) {
    console.warn('新年烟花加载失败', error);
    const text = '烟花暂时没能点亮，稍后再试试。';
    if (message) message.textContent = text;
    else growthBook.announce(text);
    return false;
  } finally {
    launching = fireworkLaunch.disabled = newYearEntry.disabled = false;
  }
}

async function updateRain(weather) {
  if (weather && !rain) {
    // 晴天不下载雨景模块。慢网下切走预览时，不能把刚加载完的雨景挂回去。
    const module = await import('./rain.js?v=1.0.0').catch(error => {
      console.warn('雨景加载失败，保留近景雨丝和雾气。', error);
    });
    if (!module || rain || !river || scene.dataset.weather !== weather) return;
    rain = module.createRain({
      scene, river: riverCanvas, tree: canvas, treeBase: TREE_BASE_Y / VIEW.h,
      field: document.querySelector('#rain-field'),
      pools: document.querySelector('#rain-pools'),
      lens: document.querySelector('#rain-lens'),
    });
  }
  if (!rain) return;
  rain.setWeather(weather);
  river.setRain(weather ? rain : null);
}

let feedbackTimer;
function notify(text, tone = 'success') {
  clearTimeout(feedbackTimer);
  feedback.dataset.tone = tone;
  feedback.textContent = text;
  if (tone === 'success') feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 3600);
}

// 手机底栏可以向左收成一枚把手，点一下再弹出来；桌面端菜单在面板里，始终展开。
const ACTIONS_COLLAPSED_KEY = 'garden-actions-collapsed:v1';

function readActionsCollapsed() {
  try {
    return localStorage.getItem(ACTIONS_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function applyActionsCollapsed(collapsed) {
  if (!actionsBar || !actionsToggle) return;
  const value = MOBILE_LAYOUT.matches ? collapsed : false;
  actionsBar.dataset.collapsed = String(value);
  actionsToggle.setAttribute('aria-expanded', String(!value));
  const label = value ? '展开菜单' : '收起菜单';
  actionsToggle.setAttribute('aria-label', label);
  actionsToggle.title = label;
}

if (actionsBar && actionsToggle) {
  applyActionsCollapsed(readActionsCollapsed());
  actionsToggle.addEventListener('click', () => {
    const collapsed = actionsBar.dataset.collapsed !== 'true';
    applyActionsCollapsed(collapsed);
    try {
      localStorage.setItem(ACTIONS_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch { /* Storage can be disabled. */ }
  });
  MOBILE_LAYOUT.addEventListener('change', () => applyActionsCollapsed(readActionsCollapsed()));
}

function ripple(x, y) {
  if (seasons.current() === 'winter') {
    fx.burst(x, y, 'star', 8, '#d3efff');
    return;
  }
  if (reducedMotion.matches) return;
  const ring = document.createElement('i');
  ring.className = 'ripple';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  scene.append(ring);
  ring.addEventListener('animationend', () => ring.remove());
}
const critters = createCritters(scene, document.querySelector('#critters'), stage, document.querySelector('#perched-bird'), {
  fx, leaves, ripple, groundDepth, verge,
  onPet: id => growthBook.pat(id),
  onPetDetails: id => growthBook.openPet(id),
});
const chimesOnTree = document.querySelector('#branch-chimes');
const chimeList = document.querySelector('#chime-list');
const chimeCount = document.querySelector('#chime-count');
const emptyChimes = document.querySelector('#empty-chimes');
const archiveDetails = document.querySelector('#chime-archive');
const archiveList = document.querySelector('#chime-archive-list');
const archiveCount = document.querySelector('#chime-archive-count');
const archiveDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' });
const editor = document.querySelector('#chime-dialog');
const editorTitle = document.querySelector('#dialog-title');
const chimeForm = document.querySelector('#chime-form');
const chimeText = document.querySelector('#chime-text');
const characterCount = document.querySelector('#character-count');
const styleGrid = document.querySelector('#chime-styles');
const styleNote = document.querySelector('#chime-style-note');
const stylePicker = document.querySelector('#chime-style-picker');
const stylePreview = document.querySelector('#chime-style-preview');
const chimeFeedback = document.querySelector('#chime-feedback');
const cancelChime = document.querySelector('#cancel-chime');
const saveChime = document.querySelector('#save-chime');
const chimeNotice = document.querySelector('#chime-notice');
const reading = document.querySelector('#chime-reading');
const readingArt = document.querySelector('#reading-art');
const readingText = document.querySelector('#reading-text');
const readingEdit = document.querySelector('#reading-edit');
const readingRemove = document.querySelector('#reading-remove');
const readingClose = document.querySelector('#reading-close');
const readingFeedback = document.querySelector('#reading-feedback');
let readingId;
let readingTrigger;

let state;
let lastPhase;
let treeOutfit = '';
let treeDensity = treePixelScale();

function treePixelScale() {
  const pixels = stage.clientWidth * MATURE_SCALE * (window.devicePixelRatio || 1);
  return Math.min(3.5, Math.max(2, Math.ceil(pixels * 4 / VIEW.w) / 4));
}

function resizeTree() {
  const next = treePixelScale();
  if (treeDensity === next) return;
  treeDensity = next;
  paintTree(lastPhase ?? 'growing');
}

function watchPixelRatio() {
  const resolution = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  resolution.addEventListener('change', () => {
    resizeTree();
    leaves.resize();
    river?.resize();
    watchPixelRatio();
  }, { once: true });
}
new ResizeObserver(resizeTree).observe(stage);
watchPixelRatio();

function paintTree(phase) {
  const season = seasons.current();
  scene.dataset.treeStyle = treeOutfit.startsWith('tree-') ? treeOutfit.slice(5) : 'ginkgo';
  drawTree(canvas, phase, treeOutfit, season, treeDensity);
  rain?.reflect();
}

function repaintTreeStyle() {
  paintTree(lastPhase ?? 'growing');
  leaves.setTreeStyle(treeOutfit, seasons.current());
}
new MutationObserver(repaintTreeStyle).observe(scene, { attributes: true, attributeFilter: ['data-season'] });
document.addEventListener('garden:tree-ornament-ready', () => {
  repaintTreeStyle();
  leaves.refreshArt();
});
let greeted;
let editingId;
let chimeRequestId;
let editorTrigger;
// 弹窗里挑的铃铛样式；空字符串表示「随机」，跟没挑过一样。
let pickedShape = '';
// 调试面板里强制切换的树叶阶段；null 表示跟随真实周期。
let phaseOverride = null;
let treeAgeOverride = null;
let debug;
let feedStatus = '等待首次请求';
let snapshotSource = null;
let renderedTree = null;
// 最近一次拿到的弹幕，和庭院快照一起写进本地缓存。
let barrageMessages = [];
let barrage;
let feed;
let feedLoaded = false;

// 首屏的庭院快照由宝箱同步顺带带回，不再单独发一次请求；
// 拿不到（老版本后端、断网、浏览器禁了 localStorage）再退回独立请求。
function ensureFeed() {
  if (feedLoaded) return;
  feedLoaded = true;
  feed.start();
}

function renderTree() {
  const previewing = treeAgeOverride !== null || phaseOverride !== null;
  if (!state && !previewing && !lastPhase) return;
  const now = Date.now();
  const actualAge = state ? Math.max(0, now - state.plantedAt) : 0;
  const elapsed = treeAgeOverride ?? actualAge;
  const cycleAge = elapsed % CYCLE;
  const growth = Math.min(1, elapsed / BLOOM);
  const progress = Math.floor(growth * 100);
  const treeScale = (.76 + growth * (MATURE_SCALE - .76)).toFixed(3);
  if (treeScale !== depthLayer.style.getPropertyValue('--tree-scale')) {
    depthLayer.style.setProperty('--tree-scale', treeScale);
    // 减弱动态时没有缩放过渡结束事件，树龄预览仍需同步倒影大小。
    if (reducedMotion.matches) rain?.reflect();
  }
  growthMeter.value = progress;
  growthValue.textContent = `${progress}%`;
  growthMeter.hidden = growthLabel.hidden = progress === 100;

  let phase = 'growing';
  let name = growth < .3 ? TREE_COPY.stages.seedling : TREE_COPY.stages.growing;
  let next = TREE_COPY.next.growing;
  let remaining = BLOOM - cycleAge;
  if (cycleAge >= FRUIT) {
    phase = 'fruiting';
    name = TREE_COPY.stages.fruiting;
    next = TREE_COPY.next.fruiting;
    remaining = CYCLE - cycleAge;
  } else if (cycleAge >= BLOOM) {
    phase = 'flowering';
    name = TREE_COPY.stages.flowering;
    next = TREE_COPY.next.flowering;
    remaining = FRUIT - cycleAge;
  }

  // 调试面板可以强制某个阶段，只看叶子颜色，不影响真实周期的倒计时。
  const shown = phaseOverride ?? phase;
  if (shown !== lastPhase) {
    paintTree(shown);
    leaves.setPhase(shown);
    stage.dataset.phase = shown;
    phaseLabel.dataset.phase = shown;
    lastPhase = shown;
  }
  phaseLabel.textContent = previewing ? `${phaseOverride ? TREE_COPY.stages[shown] : name}（预览）` : name;
  const totalMinutes = Math.ceil(remaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const time = remaining < 60000 ? '不到 1 分钟' : `约 ${hours ? `${hours} 小时` : ''}${minutes ? ` ${minutes} 分钟` : ''}`;
  countdown.textContent = state || previewing ? `${next}还有${time}` : TREE_COPY.offline;
  mobileTreeSummary.textContent = state || previewing
    ? `${phaseLabel.textContent} · ${progress < 100 ? `${progress}% · ` : ''}${countdown.textContent}`
    : countdown.textContent;
  if (debug) {
    renderedTree = { growthPercent: progress, leafPhase: shown, cyclePhase: phase,
      ageHours: Number((elapsed / HOUR).toFixed(3)), nextPhaseInSeconds: Math.ceil(remaining / 1000) };
    debug.render();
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
    const tile = document.createElement('button');
    const bell = document.createElement('span');
    const caption = document.createElement('span');
    tile.type = 'button';
    tile.className = 'chime-style';
    tile.dataset.shape = key;
    tile.title = name;
    tile.setAttribute('aria-label', name);
    tile.setAttribute('aria-pressed', 'false');
    bell.className = 'chime-style-art';
    bell.append(chimeImage(key, true));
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
  styleNote.textContent = name ?? '随机样式';
  stylePreview.replaceChildren(name ? chimeImage(pickedShape) : document.createTextNode('?'));
}

function renderArchive(chimes = []) {
  archiveDetails.hidden = !chimes.length;
  archiveCount.textContent = String(chimes.length);
  archiveList.replaceChildren(...chimes.map(chime => {
    const item = document.createElement('li');
    item.textContent = chime.text;
    if (Number.isFinite(chime.archivedAt) && chime.archivedAt > 0) {
      const date = document.createElement('time');
      date.dateTime = new Date(chime.archivedAt).toISOString();
      date.textContent = archiveDate.format(chime.archivedAt);
      item.append(date);
    }
    return item;
  }));
}

function highlightChime(id) {
  const chime = chimesOnTree.querySelector(`[data-chime-id="${CSS.escape(id)}"]`);
  if (!chime) return;
  chime.classList.add('is-new');
  setTimeout(() => chime.classList.remove('is-new'), 1350);
}

function renderChimes() {
  const focused = document.activeElement;
  chimesOnTree.replaceChildren();
  chimeList.replaceChildren();
  state.chimes.forEach(({ id, slot, text, shape }) => {
    if (!branchPositions[slot]) return;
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
    chime.style.setProperty('--chime-ink', art.colors.ink);
    chime.style.setProperty('--paper-tint', art.colors.a);
    chime.style.setProperty('--paper-edge', art.colors.b);
    if (art.attachment) {
      chime.style.setProperty('--chime-art-aspect', art.attachment.aspect);
      chime.style.setProperty('--chime-tag-offset', `${art.attachment.offset}%`);
    }
    chime.dataset.shape = art.shape;
    chime.dataset.tag = art.tag;
    body.className = 'chime-body';
    bell.className = 'chime-bell';
    bell.append(chimeImage(art.shape));
    caption.className = 'chime-striker';
    caption.textContent = text;
    caption.setAttribute('aria-hidden', 'true');
    body.append(bell, caption);
    chime.append(body);
    chime.type = 'button';
    chime.dataset.chimeId = id;
    chime.setAttribute('aria-label', `读风铃：${text}`);
    chime.addEventListener('click', () => openReading(id, chime));
    chimesOnTree.append(chime);

    const item = document.createElement('li');
    const entry = document.createElement('button');
    const label = document.createElement('span');
    label.textContent = text;
    entry.type = 'button';
    entry.className = 'chime-open';
    entry.dataset.chimeId = id;
    entry.append(label);
    entry.addEventListener('click', () => openReading(id, entry));
    item.append(entry);
    chimeList.append(item);
  });
  emptyChimes.hidden = state.chimes.length > 0;
  chimeCount.textContent = `${state.chimes.length} / ${MAX_CHIMES}`;
  addButton.disabled = !Array.isArray(state.archive) && state.chimes.length >= MAX_CHIMES;
  const id = focused?.dataset?.chimeId;
  if (id && !focused.isConnected && !editor.open) {
    const parent = focused.classList.contains('tree-chime') ? chimesOnTree : chimeList;
    parent.querySelector(`[data-chime-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }
}

function openReading(id, trigger) {
  const chime = state?.chimes.find(entry => entry.id === id);
  if (!chime) return;
  const art = chimeArt(id, chime.slot, state.plantedAt, chime.shape);
  readingId = id;
  readingTrigger = trigger;
  readingArt.replaceChildren(chimeImage(art.shape));
  readingText.textContent = chime.text;
  readingFeedback.textContent = '';
  readingRemove.textContent = '取下';
  readingEdit.hidden = readingRemove.hidden = chime.protected && !identity.keyFor(id);
  reading.showModal();
  playChime(chime.slot);
}

for (const dialog of document.querySelectorAll('dialog')) {
  function outside(event) {
    const box = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < box.left || event.clientX >= box.right
      || event.clientY < box.top || event.clientY >= box.bottom);
  }
  let startedOutside = false;
  dialog.addEventListener('pointerdown', event => { startedOutside = outside(event); });
  dialog.addEventListener('click', event => {
    if (startedOutside && outside(event) && dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) {
      dialog.close();
    }
    startedOutside = false;
  });
}

readingClose.addEventListener('click', () => reading.close());
reading.addEventListener('close', () => {
  if (editor.open) return;
  const selector = `[data-chime-id="${CSS.escape(readingId)}"]`;
  const origin = readingTrigger?.isConnected ? readingTrigger : chimesOnTree.querySelector(selector);
  (origin ?? chimeList.querySelector(selector) ?? addButton).focus({ preventScroll: true });
});
reading.addEventListener('cancel', event => {
  if (readingRemove.disabled) event.preventDefault();
});
readingEdit.addEventListener('click', () => {
  const chime = state?.chimes.find(entry => entry.id === readingId);
  if (!chime) return;
  reading.close();
  openEditor(chime, readingTrigger?.closest('.branch-chimes, .chime-list') ?? chimeList);
});
readingRemove.addEventListener('click', async () => {
  if (readingRemove.textContent !== '确认取下') {
    readingRemove.textContent = '确认取下';
    readingFeedback.textContent = '取下后，这条寄语会从小院消失。';
    return;
  }
  readingClose.disabled = readingEdit.disabled = readingRemove.disabled = true;
  try {
    applyGarden(await requestGarden({ action: 'remove', id: readingId, ownerKey: identity.keyFor(readingId) }));
    reading.close();
    notify('风铃已取下。');
  } catch (error) {
    applyGarden(error.snapshot);
    readingRemove.textContent = '取下';
    readingFeedback.textContent = error.message;
  } finally {
    readingClose.disabled = readingEdit.disabled = readingRemove.disabled = false;
  }
});

function applyGarden(snapshot, source = '操作响应') {
  if (!Number.isSafeInteger(snapshot?.revision) || !Number.isSafeInteger(snapshot.plantedAt) ||
      !Array.isArray(snapshot.chimes) ||
      (state && snapshot.revision < state.revision)) return;
  const changedChimes = !state || Array.isArray(state.archive) !== Array.isArray(snapshot.archive) ||
    JSON.stringify(state.chimes) !== JSON.stringify(snapshot.chimes);
  const changedArchive = !state || JSON.stringify(state.archive) !== JSON.stringify(snapshot.archive);
  state = snapshot;
  snapshotSource = source;
  if (source === '本地缓存') notify('正在看上次的小院…', 'network');
  renderTree();
  if (changedChimes) renderChimes();
  if (changedArchive) renderArchive(snapshot.archive);
  growthBook.gardenChanged();
  debug?.record('应用庭院快照', { source, revision: state.revision,
    chimes: state.chimes.length, archive: state.archive?.length ?? 0 });
  // 首次读到共享庭院后再打招呼，避免页面还没立起来就冒气泡。
  if (!greeted) {
    greeted = true;
    setTimeout(() => critters.greet(), 900);
  }
  writeCache({
    garden: { plantedAt: state.plantedAt, revision: state.revision,
      archive: state.archive, chimes: state.chimes },
    messages: barrageMessages,
    display,
  });
}

// 联网失败时继续显示本地快照。
function reportLink(failures) {
  if (!failures) {
    if (feedback.dataset.tone === 'network') {
      feedback.textContent = '';
    }
    return;
  }
  notify(state
    ? '暂时连不上，正在显示上次的小院。'
    : '暂时连不上小院，联网后会再试。', 'network');
  if (!state && treeAgeOverride === null && phaseOverride === null) countdown.textContent = TREE_COPY.offline;
}

function applyFeed(data) {
  applyDisplay(data?.display, data?.serverTime);
  if (Array.isArray(data?.messages)) {
    barrageMessages = data.messages;
    barrage.setMessages(barrageMessages);
  }
  applyGarden(data, '网络');
}

const chimeLimit = bindCharacterLimit(chimeText, characterCount, 6, () => {
  chimeFeedback.textContent = '';
});

function openEditor(chime, trigger) {
  editingId = chime?.id;
  chimeRequestId = editingId ?? requestId();
  editorTrigger = trigger;
  editorTitle.textContent = chime ? '编辑风铃' : '挂上风铃';
  saveChime.textContent = chime ? '保存修改' : '挂上风铃';
  chimeNotice.textContent = chime ? PAGE_DESCRIPTIONS.chimeEdit : state?.archive
    ? state.chimes.length >= MAX_CHIMES
      ? PAGE_DESCRIPTIONS.chimeFull
      : PAGE_DESCRIPTIONS.chimeEditable
    : PAGE_DESCRIPTIONS.chimeNotice;
  chimeText.value = chime?.text ?? '';
  stylePicker.open = false;
  // 没存过样式（老风铃）就停在「随机」，保存时会把样式一起补上。
  selectShape(chime?.shape ?? '');
  chimeLimit.sync();
  fitChimeEditor();
  editor.showModal();
}

function fitChimeEditor() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  editor.style.setProperty('--dialog-height', `${Math.max(160, viewport.height - 24)}px`);
  editor.style.setProperty('--dialog-center', `${viewport.offsetTop + viewport.height / 2}px`);
}
window.visualViewport?.addEventListener('resize', fitChimeEditor);
window.visualViewport?.addEventListener('scroll', fitChimeEditor);

addButton.addEventListener('click', () => openEditor(null, chimesOnTree));
cancelChime.addEventListener('click', () => editor.close());
editor.addEventListener('cancel', event => {
  if (saveChime.disabled) event.preventDefault();
});

chimeForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (saveChime.disabled || !chimeLimit.canSubmit()) return;
  const text = chimeLimit.sync().trim();
  if (!text) {
    chimeText.setCustomValidity('请写下风铃文字。');
    chimeText.reportValidity();
    return;
  }
  const isNew = !editingId;
  if (isNew) identity.remember(chimeRequestId);
  saveChime.disabled = cancelChime.disabled = true;
  saveChime.textContent = '正在保存…';
  chimeText.readOnly = true;
  try {
    const snapshot = await requestGarden({
      action: isNew ? 'hang' : 'edit',
      id: chimeRequestId,
      text,
      ownerKey: identity.keyFor(chimeRequestId),
      // null = 交还给散列去挑，和从没挑过一样。
      shape: pickedShape || null,
    });
    applyGarden(snapshot);
    const saved = snapshot.chimes.find(chime => chime.id === chimeRequestId);
    if (isNew && saved && saved.text !== text) {
      editingId = chimeRequestId;
      editorTitle.textContent = '编辑风铃';
      chimeFeedback.textContent = '上一次提交的风铃已挂好。可以再次保存以更新文字。';
      return;
    }
    if (isNew && !saved) {
      notify('这只风铃已收好，可在风铃列表查看。');
      editor.close();
      return;
    }
  } catch (error) {
    applyGarden(error.snapshot);
    chimeFeedback.textContent = error.message;
    chimeText.focus();
    return;
  } finally {
    saveChime.disabled = cancelChime.disabled = false;
    saveChime.textContent = editingId ? '保存修改' : '挂上风铃';
    chimeText.readOnly = false;
  }
  notify(isNew ? '风铃挂好啦。' : '风铃文字已保存。');
  editingId = chimeRequestId;
  editor.close();
  if (isNew) highlightChime(editingId);
});

editor.addEventListener('close', () => {
  const nextFocus = editingId && editorTrigger?.querySelector(`[data-chime-id="${CSS.escape(editingId)}"]`);
  (nextFocus ?? addButton).focus({ preventScroll: true });
});

repaintTreeStyle();
buildStylePicker();
barrage = createBarrage(notify, { poll: false, onMessages: () => debug?.renderBarrage() });

const hotpotMeal = createHotpotMeal(document.querySelector('#hotpot-meal'));
const campfire = createCampfire(scene, (title, line) => treasure.showCaption(title, line), hotpotMeal.open);
const shashaPerformance = createShashaPerformance(scene, { fx, critters, groundDepth });
const guard = createLiuGuard(scene, {
  scroller: sceneScroll, shasha: shashaPerformance, sky, groundDepth, fx, reducedMotion, getAudioContext,
});
const useItem = createItemEffects(scene, {
  watchFireworks: () => launchFireworks(), critters, fx, sky, leaves, fishJump, reducedMotion, campfire,
  shasha: shashaPerformance,
  callGuard: guard.call,
});
let pendingGiftsCount = 0;
let beastIncoming = false;
function syncMenuDot() {
  const dot = document.querySelector('#menu-pending-dot');
  const toggle = document.querySelector('#pouch-toggle');
  const active = pendingGiftsCount > 0 || beastIncoming;
  if (dot) dot.hidden = !active;
  if (toggle) {
    const hints = [];
    if (beastIncoming) hints.push('有猛兽来袭');
    if (pendingGiftsCount > 0) hints.push(`有 ${pendingGiftsCount} 份访客礼物待领取`);
    toggle.setAttribute('aria-label', hints.length ? `快捷菜单，${hints.join('，')}` : '快捷菜单');
  }
}
const visitors = createVisitors(scene, {
  onStory: id => growthBook.openGuest(id),
  onPendingChange: count => { pendingGiftsCount = count; syncMenuDot(); },
  fx,
  refresh: () => treasure.syncThrottled(),
  fetchVisits: before => requestTreasure({ action: 'visits', before }),
  claim: slot => treasure.claimVisitor(slot),
  previewItem: id => treasure.previewItem(id),
});
let shashaMatch;
let loadingShashaMatch;
async function openShashaMatch(returnFocus, beforeOpen) {
  if (loadingShashaMatch) return;
  if (!shashaMatch) {
    loadingShashaMatch = import('./shasha-match.js?v=1.0.6');
    try {
      const { mountShashaMatch } = await loadingShashaMatch;
      shashaMatch = mountShashaMatch(document.querySelector('#shasha-match'), {
        applyWallet: treasure.applySnapshot,
        openShop: treasure.openShop,
        onToggle: setScenePaused,
        getShashaOutfit: shashaPerformance.outfit,
      });
    } catch {
      return false;
    } finally {
      loadingShashaMatch = null;
    }
  }
  beforeOpen?.();
  shashaMatch.open(returnFocus);
}
let sharedOutfits = {};
const previewOutfits = {};
function applyOutfits() {
  const outfits = { ...sharedOutfits, ...previewOutfits };
  critters.dress(outfits);
  shashaPerformance.dress(outfits.shasha);
  newYearShow?.dress();
  guard.dress();
  growthBook.dress();
  hotpotMeal.dress(outfits.shasha);
  visitors.dress(outfits.shasha);
  if (shashaMatch) shashaMatch.dress(outfits.shasha);
  const next = outfits.tree ?? '';
  if (next !== treeOutfit) { treeOutfit = next; repaintTreeStyle(); }
}
function previewOutfit(group, value) {
  if (!group) {
    Object.keys(previewOutfits).forEach(key => delete previewOutfits[key]);
  } else if (value === 'follow') {
    delete previewOutfits[group];
  } else {
    previewOutfits[group] = value === 'default' ? '' : value;
  }
  applyOutfits();
}
const growthBook = createGardenGrowth(scene, document.querySelector('#growth-book'), {
  treasure: () => treasure, survival: () => survival, visitors: () => visitors,
  shasha: shashaPerformance, critters, fx, isTreeAt,
  garden: () => state, sky, watchFireworks: () => launchFireworks(), playChime, ripple, playRustle, summon: () => visitors.summonLiu(true),
  plantedAt: () => state?.plantedAt,
  isPreview: () => !document.querySelector('#debug-panel').hidden || !document.querySelector('#debug-reopen').hidden,
});
const survival = createSurvival({
  treasure: () => treasure, shasha: shashaPerformance, guard, critters, groundDepth, announce: growthBook.announce,
  openBook: (target, sub) => growthBook.open(target, sub),
  onRerender: () => growthBook.refreshSurvivalView(),
  onAlertChange: active => { beastIncoming = active; syncMenuDot(); },
});
const flowers = createFlowerPlacement(scene, { depthLayer, isTreeAt, treasure: () => treasure, announce: growthBook.announce });
const farm = createFarm(scene, { treasure: () => treasure, announce: growthBook.announce, flowers });
const estate = createEstate(scene, { treasure: () => treasure });
const entertainment = createEntertainment(scene, { treasure: () => treasure });
critters.setFields(farm.fields);
function buyFireworksShow() {
  return launchFireworks(treasure.payForFireworks);
}
newYearEntry.addEventListener('click', buyFireworksShow);
fireworkLaunch.addEventListener('click', buyFireworksShow);
document.querySelector('#menu-open-pouch')?.addEventListener('click', () => treasure.openPouch());
document.querySelector('#menu-open-guests')?.addEventListener('click', () => growthBook.open('guests', null));
document.querySelector('#menu-open-survival')?.addEventListener('click', () => survival.openLiu(survival.hasBeast() ? 'defense' : 'magic'));
document.querySelector('#menu-open-craft')?.addEventListener('click', () => growthBook.open('craft'));
let fishingView;
let fishingLoading;
let lastFishingSnapshot = null;
async function openFishing(pane = 'cast') {
  treasure?.putAwayTools?.();
  const dialog = document.querySelector('#fishing-dialog');
  if (!dialog) return;
  if (!fishingView) {
    fishingLoading ??= import('./garden-fishing.js?v=1.4.0')
      .then(({ createFishingView }) => {
        fishingView = createFishingView(dialog, {
          treasure: () => treasure,
          getSnapshot: () => lastFishingSnapshot,
          now: () => Date.now() + fishingClockOffset,
          seasons,
          sky,
          announce: growthBook.announce,
        });
        document.querySelector('#fishing-close')?.addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', e => {
          if (e.target !== dialog) return;
          const r = dialog.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
        });
        return fishingView;
      })
      .catch(() => {
        fishingLoading = null;
        growthBook.announce('垂钓界面暂时打不开，请稍后再试。');
      });
    await fishingLoading;
  }
  fishingView?.open(pane);
}
let fishingClockOffset = 0;

document.querySelector('#menu-open-estate')?.addEventListener('click', () => estate.open());
document.querySelector('#menu-open-entertainment')?.addEventListener('click', () => entertainment.open('wheel'));
document.querySelector('#menu-open-fishing')?.addEventListener('click', () => openFishing('cast'));
document.querySelector('#river-fish-entry')?.addEventListener('click', () => openFishing('cast'));
const treasure = mountTreasure(scene, isTreeAt, {
  onGrowth: growthBook.accept,
  onGrowthEvent: growthBook.reward,
  onGrowthError: growthBook.announce,
  onSurvival: survival.accept,
  onFarm: farm.accept,
  openVase: flowers.openVase,
  onEstate: (saved, time) => estate.accept(saved, time),
  onEntertainment: (saved, time) => entertainment.accept(saved, time),
  onFishing: (saved, time) => {
    lastFishingSnapshot = saved;
    if (Number.isFinite(time)) fishingClockOffset = time - Date.now();
    fishingView?.accept(saved, time);
  },
  onServerTime: seasons.syncClock,
  onPickup: rect => {
    const box = scene.getBoundingClientRect();
    fx.burst(rect.left + rect.width / 2 - box.left, rect.top + rect.height / 2 - box.top, 'star', 14, '#ffdc72');
  },
  useItem, launchFireworks,
  openShashaMatch,
  openMahjong: async options => (await ensureMahjong()).open(options),
  // 麻将模块没加载时返回 null 表示「不确定」，让 treasure 沿用服务端快照里的 mahjongActive。
  // 这里若返回 false，会把「继续牌局」误判成已结算而从商店和道具栏里抹掉。
  hasActiveMahjong: () => (mahjong ? mahjong.hasActive() : null),
  onVisitor: visitors.update,
  onOutfits: outfits => {
    sharedOutfits = { ...outfits };
    applyOutfits();
  },
  onCampfire: campfire.sync,
  onFeed: data => {
    feedLoaded = true;
    feedStatus = '已连接';
    // 记下这次同步的时间，切回前台时不会在 5 分钟内又拉一遍。
    feed?.touch();
    debug?.record('收到庭院数据', { serverTime: data?.serverTime ?? null, messages: data?.messages?.length ?? 0 });
    reportLink(0);
    applyFeed(data);
  },
  onFeedFailed: () => ensureFeed(),
});
// 场景滚出视口 / 页面隐藏 / 任意菜单或弹窗打开，任一成立即暂停院子动画与 canvas 渲染。
let sceneOffscreen = false;
let externalPaused = false;
let lastPaused = false;
const pouchPanelEl = document.querySelector('#pouch-panel');
const hasBlockingOverlay = () => Boolean(
  document.querySelector('dialog[open]')
  || (pouchPanelEl && !pouchPanelEl.hidden),
);
const isScenePaused = () => sceneOffscreen
  || document.hidden
  || externalPaused
  || hasBlockingOverlay();
function syncScenePause(forceDispatch = false) {
  const paused = isScenePaused();
  const overlayPaused = externalPaused || hasBlockingOverlay();
  document.documentElement.dataset.scenePaused = overlayPaused ? '1' : '';
  scene.classList.toggle('is-hidden', paused);
  if (forceDispatch || paused !== lastPaused) {
    lastPaused = paused;
    document.dispatchEvent(new Event('garden:pause'));
  }
}
function setScenePaused(paused) {
  externalPaused = Boolean(paused);
  syncScenePause(true);
}
// 统一监听原生 <dialog open> 与右上角快捷菜单 #pouch-panel hidden 变化，
// 覆盖宝箱、手记、房子、农场、挂/读风铃、发弹幕、菜单等全部弹出层。
const overlayObserver = new MutationObserver(() => syncScenePause());
overlayObserver.observe(document.body, {
  subtree: true,
  attributes: true,
  attributeFilter: ['open'],
});
if (pouchPanelEl) overlayObserver.observe(pouchPanelEl, { attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('visibilitychange', () => syncScenePause());
syncScenePause();
// 用 rootMargin 提前一点恢复，滑回场景时不会先看到一帧静止画面。
if ('IntersectionObserver' in window) {
  const visibility = new IntersectionObserver(entries => {
    const next = !entries.some(entry => entry.isIntersecting);
    if (next === sceneOffscreen) return;
    sceneOffscreen = next;
    // 各模块的 isPaused() 都读这两个 dataset，写入后才能一起停/一起起。
    document.documentElement.dataset.sceneOffscreen = next ? '1' : '';
    syncScenePause(true);
  }, { rootMargin: '120px 0px' });
  visibility.observe(scene);
}
// 麻将按需加载：mahjong + rules + engine + view 加起来 gzip 后约 50 KB，
// 但只有主动开牌桌的人才会用到，而消消乐早就是这么做的。
let loadingMahjong;
function ensureMahjong() {
  if (mahjong) return Promise.resolve(mahjong);
  if (loadingMahjong) return loadingMahjong;
  loadingMahjong = Promise.all([
    import('./mahjong-view.js?v=1.0.49'),
    import('./mahjong.js?v=3.7.231'),
    import('./mahjong-shasha.js?v=1.0.9'),
  ]).then(([{ createMahjongDialog }, { mountMahjong }, { createMahjongShasha }]) => {
    const dialog = createMahjongDialog({ followGarden: true, gardenScene: scene });
    const shasha = createMahjongShasha(dialog);
    mahjong = mountMahjong(dialog, {
      gardenPeriod: sky.state.period,
      syncWallet: treasure.sync,
      openShop: treasure.openShop,
      onRunChange: () => treasure.refreshMahjong(),
      onPlay: shasha.react,
      onToggle(open) {
        setScenePaused(open);
        shasha.sync();
      },
    });
    return mahjong;
  }).catch(error => {
    loadingMahjong = undefined;
    throw error;
  });
  return loadingMahjong;
}

async function requestTrackedFeed() {
  const start = performance.now();
  feedStatus = '拉取中';
  debug.record('请求庭院数据');
  try {
    const data = await requestFeed();
    feedStatus = '已连接';
    debug.record('收到庭院数据', { durationMs: Math.round(performance.now() - start),
      serverTime: data?.serverTime ?? null, messages: data?.messages?.length ?? 0 });
    return data;
  } catch (error) {
    feedStatus = '拉取失败';
    debug.record('庭院请求失败', { durationMs: Math.round(performance.now() - start), message: error.message });
    throw error;
  }
}

feed = createFeed({ request: requestTrackedFeed, onData: applyFeed, onState: reportLink });
debug = mountGardenDebug({
  snapshot: () => ({
    version: document.querySelector('#version-badge').textContent,
    network: feedStatus,
    source: snapshotSource,
    revision: state?.revision ?? null,
    plantedAt: state?.plantedAt ?? null,
    chimes: state?.chimes.length ?? 0,
    archivedChimes: state?.archive?.length ?? 0,
    barrage: { loaded: barrage.list().length, enabled: true },
    sky: { period: sky.state.period, override: sky.current() },
    season: seasons.current(),
    weather: { id: seasons.weather(), real: seasons.realWeather(), preview: seasons.isWeatherOverridden() },
    preview: { treeAgeHours: treeAgeOverride === null ? null : treeAgeOverride / HOUR, leafPhase: phaseOverride },
    tree: renderedTree,
  }),
  refresh: () => feed.refresh(true),
  barrage,
  setTreeAge: hours => {
    treeAgeOverride = hours === null ? null : hours * HOUR;
    renderTree();
  },
  setLeaf: phase => {
    phaseOverride = phase;
    renderTree();
  },
  sky,
  seasons,
  visitors,
  catalog: treasure.catalog,
  previewItem: treasure.previewItem,
  previewOutfit,
});

// 先拿本地快照把树和风铃画出来，再去服务器核对；首次访问才等网络。
const cached = readCache();
if (cached?.garden) {
  applyDisplay(cached.display);
  barrageMessages = Array.isArray(cached.messages) ? cached.messages : [];
  barrage.setMessages(barrageMessages);
  applyGarden(cached.garden, '本地缓存');
}
// 宝箱同步会带回首屏数据（见 mountTreasure 的 onFeed）；4 秒还没回来就单独拉一次兜底。
setTimeout(ensureFeed, 4000);

setInterval(() => {
  if (!isScenePaused()) renderTree();
}, 15000);

// 数据只在进入页面时拉一次；切回前台再补一次（5 分钟内不重复）。
document.addEventListener('visibilitychange', () => {
  syncScenePause();
  if (document.hidden) return;
  renderTree();
  feed.refresh();
});
window.addEventListener('online', () => {
  feed.refresh();
  treasure.syncThrottled();
});

// ---- 天气环境音与场景交互共用浏览器的音频上下文 ----
let audioContext;
function getAudioContext() {
  audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
  return audioContext;
}

const weatherSoundButton = document.querySelector('#weather-sound');
const WEATHER_SOUND_KEY = 'garden-weather-sound:v1';
let weatherSoundOn = false;
let weatherAudio;
let loadingWeatherAudio = false;
try { weatherSoundOn = localStorage.getItem(WEATHER_SOUND_KEY) === 'on'; } catch { /* 仅在本页保存选择。 */ }

function showWeatherSound() {
  weatherSoundButton.setAttribute('aria-checked', String(weatherSoundOn));
  weatherSoundButton.title = weatherSoundOn ? '关闭天气环境音' : '开启天气环境音';
}

function setWeatherSound(on) {
  weatherSoundOn = on;
  showWeatherSound();
  try { localStorage.setItem(WEATHER_SOUND_KEY, on ? 'on' : 'off'); } catch { /* 存储不可用时仍能切换。 */ }
  if (on) unlockWeatherAudio();
  else weatherAudio?.setEnabled(false);
}

async function unlockWeatherAudio() {
  try {
    // 微信和 Safari 需要在真实点击里先唤醒声音，不能等模块下载完再创建上下文。
    const ctx = getAudioContext();
    if (ctx.state !== 'running') await ctx.resume();
    if (!weatherSoundOn || loadingWeatherAudio) return;
    if (!weatherAudio) {
      loadingWeatherAudio = true;
      try {
        const { createWeatherAudio } = await import('./weather-audio.js?v=1.0.0');
        weatherAudio = createWeatherAudio(scene, ctx);
      } finally {
        loadingWeatherAudio = false;
      }
    }
    // 网络慢时可能已经关掉开关，不能用点击时的旧状态。
    weatherAudio.setEnabled(weatherSoundOn);
  } catch {
    if (weatherSoundOn) {
      setWeatherSound(false);
      growthBook.announce('暂时无法播放天气环境音，请稍后再试。');
    }
  }
}

showWeatherSound();
weatherSoundButton.addEventListener('click', () => setWeatherSound(!weatherSoundOn));
// 记住开启偏好，重新进院时等首次交互再播放。点开关本身只切换一次。
function resumeWeatherSound(event) {
  if (!event.isTrusted || !weatherSoundOn || (weatherAudio && audioContext.state === 'running')) return;
  if (!weatherSoundButton.contains(event.target)) unlockWeatherAudio();
}
document.addEventListener('click', resumeWeatherSound, true);
document.addEventListener('keydown', resumeWeatherSound, true);

function playChime(slot) {
  try {
    getAudioContext();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const start = audioContext.currentTime;
    const fundamental = [523.25, 587.33, 659.25, 698.46, 783.99, 880][slot] ?? 659.25;
    for (const [ratio, level, duration] of [[1, .06, .72], [2.01, .019, .46], [2.76, .006, .23]]) {
      const tone = audioContext.createOscillator();
      const envelope = audioContext.createGain();
      tone.frequency.value = fundamental * ratio;
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(level, start + .018);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
      tone.connect(envelope).connect(audioContext.destination);
      tone.start(start);
      tone.stop(start + duration);
    }
  } catch { /* Keep the written note available without audio. */ }
}

function playRustle() {
  try {
    getAudioContext();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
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
  word.textContent = TREE_COPY.rustle[Math.floor(Math.random() * TREE_COPY.rustle.length)];
  word.style.left = `${event.clientX - box.left + (Math.random() - .5) * 60}px`;
  word.style.top = `${event.clientY - box.top - 10}px`;
  word.style.setProperty('--drift', `${(Math.random() - .5) * 50}px`);
  stage.append(word);
  word.addEventListener('animationend', () => word.remove());
  setTimeout(() => word.remove(), 1900);
}

function isTreeAt(clientX, clientY) {
  if (scene.closest('.new-year-show')) return false;
  const tree = canvas.getBoundingClientRect();
  const x = (clientX - tree.left) / tree.width;
  const y = (clientY - tree.top) / tree.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return false;
  const pixel = canvas.getContext('2d').getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1);
  return pixel.data[3] >= 128;
}

scene.addEventListener('click', event => {
  if (event.target.closest('button, a, .time-switch, .debug-panel, .item-pouch')) return;
  const pet = event.target.closest('.pet');
  if (pet && (event.detail === 0 || !critters.isBehindTree(pet))) return;
  if (!isTreeAt(event.clientX, event.clientY)) return;
  event.stopPropagation();
  depthLayer.classList.remove('is-shaking');
  void artwork.offsetWidth;
  depthLayer.classList.add('is-shaking');
  showRustleWord(event);
  playRustle();
  const box = scene.getBoundingClientRect();
  leaves.burstAt(event.clientX - box.left, event.clientY - box.top);
  critters.scare();
  fx.burst(event.clientX - box.left, event.clientY - box.top, 'spark', 8);
}, true);
artwork.addEventListener('animationend', event => {
  if (event.target === artwork) depthLayer.classList.remove('is-shaking', 'is-breeze');
});

// 阵风：树轻轻摇动，叶子飘落，小鸟受惊
leaves.onGust(strength => {
  fx.gust(strength);
  if (seasons.weather() === 'breeze') {
    river?.gust();
    weatherAudio?.gust(strength);
  }
  if (strength > .9) critters.scare();
  if (depthLayer.classList.contains('is-shaking')) return;
  depthLayer.classList.remove('is-breeze');
  void artwork.offsetWidth;
  depthLayer.classList.add('is-breeze');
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

function fishJump(x, y) {
  if (seasons.current() === 'winter') {
    fx.burst(x, y, 'star', 12, '#d3efff');
    return;
  }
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
  if (event.target.closest('button, a, .tree-art, .pet, .time-switch, .debug-panel, .item-pouch')) return;
  const box = scene.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  // 以河面 SVG 的坐标系判断，defs 下的路径在部分 WebView 没有独立变换矩阵。
  const ratio = y / box.height;
  const transform = waterline.ownerSVGElement.getScreenCTM();
  const point = transform && new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  const inRiver = point ? waterline.isPointInFill(point) : (ratio > .365 && ratio < .445);
  if (inRiver) {
    ripple(x, y);
    if (seasons.current() !== 'winter') {
      fx.burst(x, y, 'drop', 8);
      if (!reducedMotion.matches && Math.random() > .4) fishJump(x, y);
    }
  } else if (ratio < .365) {
    fx.burst(x, y, 'star', 14);
    leaves.gust(.8);
  } else {
    fx.stirGrass(x, y);
  }
});

// 横向触摸滑动交给浏览器。鼠标光晕的局部变量也不用让整个场景继承。
const pointerGlow = scene.querySelector('.pointer-glow');
scene.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return;
  const box = scene.getBoundingClientRect();
  pointerGlow.style.setProperty('--mx', `${event.clientX - box.left}px`);
  pointerGlow.style.setProperty('--my', `${event.clientY - box.top}px`);
  pointerGlow.style.setProperty('--glow-o', '1');
}, { passive: true });
scene.addEventListener('pointerleave', () => pointerGlow.style.setProperty('--glow-o', '0'));

// 禁用页面文本选择与复制，保留输入框编辑与选字能力。
for (const type of ['selectstart', 'copy', 'cut']) {
  document.addEventListener(type, event => {
    if (event.target.closest?.('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
  });
}

