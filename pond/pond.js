import { createFishing } from './fishing.js?v=1.0.0';
import { applyCare, pondState } from './progress.mjs?v=1.0.0';
import { KOI, dayNumber } from './rules.mjs?v=2.0.0';
import { SIDE, clamp } from './shoal.js?v=2.0.0';

const $ = selector => document.querySelector(selector);
const scene = $('#scene');
const speech = $('#speech');
const status = $('#status');
const dialog = $('dialog');
const panel = $('#panel');
const sound = $('#sound');
const view = $('#view');
let water;
const storageKey = 'pond:care:v1';
const modeKey = 'pond:shared:v1';
let saved = true;
let shared = false;
let pending = false;
let revision = 0;
let lastPull = 0;
let page = '';
let selected = 0;
let speechTimer;
let messageTimer;
let dayTimer;
let audio;
let state = readState();
const fishing = createFishing(panel, {
  read: () => state.fishery,
  mode: () => shared ? '共享' : saved ? '本机' : '暂时无法保存',
  commit: care, drop,
});

function readState() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    saved = false;
  }
  return pondState(raw);
}

function writeState() {
  if (shared) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    saved = true;
  } catch {
    saved = false;
  }
}

function notice(text) {
  if (dialog.open) panel.querySelector('.note').textContent = text;
  else say(text);
}

// 两份存档互不覆盖，进入共享方塘只读服务器存档。写操作只发送本次动作。
async function remote(command) {
  if (pending) {
    notice('上一次照料还在保存，请稍等');
    return false;
  }
  pending = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch('/api/pond', {
      signal: controller.signal,
      ...(command ? {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ ...command, revision }),
      } : {}),
    });
    if (!response.ok && response.status !== 409) throw new Error();
    const snapshot = await response.json();
    if (!snapshot.state || !Number.isSafeInteger(snapshot.revision)) throw new Error();
    shared = true;
    state = pondState(snapshot.state);
    revision = snapshot.revision;
    lastPull = Date.now();
    refresh();
    if (response.status === 409) {
      if (page === 'home') home();
      if (page === 'album') album();
      if (page === 'fishing') fishing.refresh();
      notice('有人刚照料过方塘，已更新进度，请再点一次');
      return false;
    }
    return true;
  } catch {
    notice(shared ? '暂时连不上共享方塘，请稍后再试' : '共享方塘暂不可用，仍在本机方塘');
    return false;
  } finally {
    clearTimeout(timeout);
    pending = false;
  }
}

async function changeMode() {
  if (pending) return;
  if (shared) {
    shared = false;
    state = readState();
  } else if (!await remote()) return;
  try {
    localStorage.setItem(modeKey, shared ? 'yes' : 'no');
  } catch {
    saved = false;
  }
  refresh();
  status.textContent = hint();
  if (page === 'home') home();
}

async function care(command) {
  if (shared) return remote(command);
  if (pending || !applyCare(state, command)) return false;
  writeState();
  return true;
}

function points() {
  return state.feeds + state.pets;
}

function age() {
  return (shared ? '共养第 ' : '相伴第 ') + (state.day - state.since + 1) + ' 天';
}

function refresh() {
  const today = dayNumber();
  if (!shared && state.day !== today) {
    state.day = today;
    state.meals = 0;
    state.cat = state.dog = false;
  }
  $('#age').textContent = age();
  water?.grow(points(), state.feeds);
}

function hint() {
  if (!shared && !saved) return '当前浏览器无法保存，进度仅在本次停留时有效';
  if (water?.project && !points()) return '拖动旋转，双指或滚轮缩放，轻点水面喂鱼';
  if (!points()) return '轻点水面喂鱼，摸摸岸边的猫狗';
  if (state.meals === 3) return '鱼儿吃饱了，点点小船，去塘里转转';
  return '今天喂了 ' + state.meals + ' 次鱼 · 轻点锦鲤翻看鱼册';
}

function say(message, who = '') {
  clearTimeout(speechTimer);
  clearTimeout(messageTimer);
  status.textContent = message;
  messageTimer = setTimeout(() => { status.textContent = hint(); }, 4600);
  speech.hidden = !who;
  if (who) {
    speech.toggleAttribute('data-pet', who === 'cat' || who === 'dog');
    const [x, y] = water?.project?.(who) ?? { cat: [25, 39], dog: [66, 30], boat: [66, 43], tree: [67, 24], feed: [50, 48] }[who];
    speech.style.left = clamp(x, 25, 75) + '%';
    speech.style.top = clamp(y - (water?.project ? 10 : 0), 12, 85) + '%';
    speech.textContent = message;
    speechTimer = setTimeout(() => { speech.hidden = true; }, 2350);
  }
}

// 只有用户开启声音后才创建音频上下文。滤过的水声一直在底层，互动时点一声水滴。
function createStream() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const context = new Audio();
  const source = context.createBufferSource();
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < samples.length; i++) {
    previous = .95 * previous + .05 * (Math.random() * 2 - 1);
    samples[i] = previous * .13;
  }
  source.buffer = buffer;
  source.loop = true;
  source.connect(context.destination);
  source.start();
  return context;
}

function drop(frequency) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const note = audio.createOscillator();
  const gain = audio.createGain();
  note.frequency.setValueAtTime(frequency, start);
  note.frequency.exponentialRampToValueAtTime(frequency * 1.48, start + .085);
  gain.gain.setValueAtTime(.001, start);
  gain.gain.exponentialRampToValueAtTime(.09, start + .018);
  gain.gain.exponentialRampToValueAtTime(.001, start + .48);
  note.connect(gain).connect(audio.destination);
  note.start();
  note.stop(start + .5);
}

sound.addEventListener('click', async () => {
  try {
    if (!audio) audio = createStream();
    const enabled = sound.getAttribute('aria-pressed') === 'false';
    if (enabled) await audio.resume();
    else await audio.suspend();
    sound.setAttribute('aria-pressed', String(enabled));
    if (enabled) drop(488);
  } catch {
    say('此浏览器暂时无法播放流水声');
  }
});

function toggleView() {
  const quiet = $('main').classList.toggle('quiet');
  view.setAttribute('aria-pressed', String(quiet));
  view.title = quiet ? '退出静赏' : '静赏';
}
view.addEventListener('click', toggleView);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open && $('main').classList.contains('quiet')) toggleView();
});

function showPanel(title, name) {
  dialog.classList.toggle('fishing', name === 'fishing');
  page = name;
  $('#panel-title').textContent = title;
  if (!dialog.open) {
    water?.pause(true);
    dialog.showModal();
  }
}

function home() {
  refresh();
  const next = KOI.find(type => type.unlock > points());
  const tasks = [
    ['feed', '喂喂锦鲤', state.meals + ' / 3', state.meals === 3],
    ['cat', '摸摸橘猫', state.cat ? '摸过啦' : '去摸摸', state.cat],
    ['dog', '揉揉小狗', state.dog ? '揉过啦' : '去揉揉', state.dog],
  ];
  panel.innerHTML = '<p>' + age() + ' · 攒下了 ' + points() + ' 点亲密度</p>' +
    '<progress aria-label="亲密度" max="' + (next?.unlock ?? 15) + '" value="' + Math.min(15, points()) + '"></progress>' +
    '<p>' + (next ? '再攒 ' + (next.unlock - points()) + ' 点，「' + next.name + '」就会游进方塘。' : '八尾锦鲤都来啦，点开鱼册给它们取个名字吧。') +
    '每天前三次喂鱼、首次摸猫和揉狗，各得一点亲密度。</p>' +
    tasks.map(([action, label, value, done]) =>
      '<button class="care" data-care="' + action + '">' + label +
      '<strong class="' + (done ? 'done' : '') + '">' + value + ' ›</strong></button>'
    ).join('') +
    '<p class="note" role="status">' + (shared ? '共养中，所有访客共用渔钱、鱼篓和钓具，也能照料和改名。' :
      (saved ? '当前进度仅保存在本机。进入共享方塘后，所有访客一起照料，也共用鱼篓、渔钱和钓具。两份进度独立。' : '此浏览器无法保存本机进度。')) +
    '每日次数按北京时间零点更新。</p><button class="mode">' + (shared ? '回到本机方塘' : '进入共享方塘') + '</button>';
  showPanel('方塘小院', 'home');
}

function miniature(type) {
  return '<svg viewBox="0 0 80 48" aria-hidden="true">' +
    '<path fill="#edbf76" d="M49 21Q68 21 78 10Q74 22 67 25Q76 30 76 40Q64 30 50 30M31 17L36 4L43 16M28 32L36 43L42 31"/>' +
    '<path fill="#fffdfa" stroke="#cb9a60" d="M5 25Q8 13 24 13Q40 12 60 25Q44 37 24 37Q8 37 5 25Z"/>' +
    '<path fill="' + type.color + '" d="M7 22Q13 12 23 14Q23 24 15 28ZM28 15Q34 12 42 19L39 29Q28 33 28 21ZM46 21L57 25L47 31Z"/>' +
    '<circle cx="14" cy="22" r="2.4" fill="#493822"/></svg>';
}

function album(id = selected) {
  refresh();
  const residents = KOI.filter(type => type.unlock <= points());
  selected = Math.min(id, residents.length - 1);
  const stage = state.feeds >= 18 ? '长成' : state.feeds >= 6 ? '成长中' : '初来';
  panel.innerHTML = '<p>共 ' + residents.length + ' 尾 · 已投喂 ' + state.feeds + ' 次 · ' + stage + '</p>' +
    '<div class="entries">' + residents.map((fish, index) =>
      '<button class="entry" aria-pressed="' + (selected === index) + '" data-id="' + index + '">' +
      miniature(fish) + '<span></span></button>').join('') + '</div>' +
    '<p id="kind">' + KOI[selected].kind + '锦鲤 · ' +
    (state.feeds < 18 ? '每天前三次喂食，鱼儿都会长大一点。' : '鱼儿已经长大，来陪它们游一会儿吧。') + '</p>' +
    '<form class="rename"><input name="nickname" aria-label="锦鲤名字" required autocomplete="off">' +
    '<button type="submit">改名</button></form><p class="note" role="status">最多取八个字</p>';
  panel.querySelectorAll('.entry span').forEach((span, index) => { span.textContent = state.names[index]; });
  panel.querySelector('input').value = state.names[selected];
  showPanel('锦鲤鱼册', 'album');
}

panel.addEventListener('submit', async event => {
  event.preventDefault();
  const input = panel.querySelector('input');
  const name = input.value.trim();
  const note = panel.querySelector('.note');
  // 等输入法提交完整内容后才校验，中文拼音和代理对都不会被中途切断。
  if (!name || Array.from(name).length > 8) {
    note.textContent = '请取一个一到八个字的名字';
    input.focus();
    return;
  }
  if (!await care({ action: 'rename', id: selected, name }) || !input.isConnected) return;
  panel.querySelector('[aria-pressed="true"] span').textContent = name;
  note.textContent = shared || saved ? '记住啦，以后就叫「' + name + '」' : '本次改名只能在当前页面保留';
});

panel.addEventListener('click', event => {
  if (event.target.closest('.mode')) return changeMode();
  const entry = event.target.closest('[data-id]');
  const care = event.target.closest('[data-care]');
  if (entry) {
    album(Number(entry.dataset.id));
    panel.querySelector('[aria-pressed="true"]').focus();
  } else if (care) {
    dialog.close();
    act(care.dataset.care);
  }
});
dialog.addEventListener('close', () => {
  if (page === 'fishing') fishing.stop();
  page = '';
  water?.pause(false);
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});

async function act(action, x, y) {
  if (typeof action === 'number') return album(action);
  if (action === 'fishing') {
    if (pending) return say('正在同步方塘，请稍等');
    fishing.open();
    return showPanel('柳湾渔家', 'fishing');
  }
  if (action === 'album') return album();
  if (action === 'home') return home();
  if (!water) return say('小院还在布置，请稍等');
  if (action === 'tree') {
    water.shake();
    drop(658);
    say('一阵风，落了满塘金', 'tree');
    return;
  }
  if (action === 'boat') {
    water.launch();
    drop(330);
    say('小船荡开了水纹', 'boat');
    return;
  }
  refresh();
  const before = points();
  const hungry = state.meals < 3;
  if (!await care({ action })) return;
  let text;
  if (action === 'feed') {
    if (hungry) {
      text = state.meals === 3 ? '吃饱啦，明天再长大一点' : '锦鲤围过来了 · 今日投喂 ' + state.meals + '/3';
    } else {
      text = '鱼儿吃饱了，游来陪陪你';
    }
    water.feed(x, y, hungry);
    drop(465);
  } else {
    water.pet(action);
    text = action === 'cat' ? '呼噜呼噜…' : '汪！再摸一下';
    drop(action === 'cat' ? 588 : 395);
  }
  const arrival = KOI.find(f => f.unlock > before && f.unlock <= points());
  if (points() !== before) refresh();
  if (arrival) text = '新伙伴「' + arrival.name + '」游来啦';
  say(text, action === 'feed' && !arrival && !$('main').classList.contains('quiet') ? '' : action);
}

function coordinates(event) {
  const bounds = scene.getBoundingClientRect();
  return [event.clientX - bounds.left, event.clientY - bounds.top].map(value => clamp(value / bounds.width * SIDE, 0, SIDE));
}

$('#days').addEventListener('click', home);
$('main').addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) return act(button.dataset.action);
  if (event.target !== scene || !water?.targetAt) return;
  const [x, y] = coordinates(event);
  const target = water.targetAt(x, y);
  if (target === 'feed') act('feed', x, y);
  else if (typeof target === 'number') album(target);
});
scene.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !water?.targetAt) return;
  scene.style.cursor = water.targetAt(...coordinates(event)) === null ? '' : 'pointer';
});

async function sync() {
  if (shared) {
    if (pending || (Date.now() - lastPull < 300000 && state.day === dayNumber())) return;
    if (!await remote()) return;
  } else if (saved) state = readState();
  refresh();
  if (page === 'home') home();
  if (page === 'fishing') fishing.refresh();
  if (page === 'album' && document.activeElement?.tagName !== 'INPUT') album(selected);
  status.textContent = hint();
}

function scheduleDayChange() {
  clearTimeout(dayTimer);
  const midnight = (dayNumber() + 1) * 86400000 - 8 * 3600000;
  dayTimer = setTimeout(() => {
    sync();
    scheduleDayChange();
  }, midnight - Date.now() + 100);
}

window.addEventListener('storage', event => {
  if (!shared && (event.key === storageKey || event.key === null)) sync();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(dayTimer);
    audio?.suspend();
  } else {
    sync();
    scheduleDayChange();
    if (sound.getAttribute('aria-pressed') === 'true') audio?.resume();
  }
});
// 首次打开就记下相伴日期，即使当天只是看了一会儿鱼。
if (saved) writeState();
if (saved && localStorage.getItem(modeKey) === 'yes') changeMode();
scheduleDayChange();

async function start() {
  try {
    if (!window.WebGL2RenderingContext || !window.WebAssembly) throw new Error('浏览器缺少 WebGL 2 或 WebAssembly');
    // 模型和引擎并行下载，避免弱网下等 JS 全部解析完才开始请求模型。
    const [{ createScene }, model] = await Promise.all([
      import('./scene.js?v=2.0.6'),
      fetch(new URL('./garden.glb?v=2.0.1', import.meta.url)).then(response => {
        if (!response.ok) throw new Error('方塘模型加载失败');
        return response.arrayBuffer();
      }),
    ]);
    water = await createScene(scene, $('#world'), model, act);
    $('main').classList.add('live');
    $('#reset').addEventListener('click', water.reset);
    $('#sun').addEventListener('click', () => {
      const label = water.light();
      $('#sun').setAttribute('aria-label', '切换昼夜，当前' + label);
      say(label === '随时间' ? '光线跟随北京时间变化' : '方塘 · ' + label);
    });
  } catch (error) {
    console.warn('三维场景不可用，切换至画卷', error);
    const { createWater } = await import('./water.js?v=2.0.0');
    water = createWater(scene, $('#water'), $('.spot[data-action="boat"]'));
    say('已切换至画卷模式，仍可喂鱼和照料小院');
  }
  refresh();
  if (dialog.open) water.pause(true);
  if (!messageTimer) status.textContent = hint();
}
start();
