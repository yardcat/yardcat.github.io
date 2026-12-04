import { requestBarrage, requestId } from './shared-garden.js?v=3.0.0';

const PLAY_INTERVAL = 4500;
const MAX_LENGTH = 32;
const PALETTE = ['mint', 'rose', 'peach', 'lilac', 'blue'];
// B 站弹幕以白字为主，彩色只作点缀，避免整屏花掉。
const COLOR_RATE = .28;
// 每条弹幕的滚动速度在区间内随机（px/秒），时长由「路程 ÷ 速度」算出，
// 这样长短不一的弹幕都能完整划出屏幕，不会被提前裁掉。
const SPEED_MIN = 88;
const SPEED_MAX = 152;
const DURATION_MIN = 6500;
const DURATION_MAX = 15000;
const LANES = 4;
// 同一泳道里新弹幕追上前一条的安全余量（秒），小于它就算会撞。
const SAFE_GAP = .35;

function shuffled(messages) {
  const order = [...messages];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function createBarrage(feedback, { poll = true } = {}) {
  const layer = document.querySelector('#barrage-layer');
  const open = document.querySelector('#open-barrage');
  const editor = document.querySelector('#barrage-dialog');
  const form = document.querySelector('#barrage-form');
  const input = document.querySelector('#barrage-input');
  const count = document.querySelector('#barrage-count');
  const status = document.querySelector('#barrage-feedback');
  const playback = document.querySelector('#barrage-enabled');
  const toggle = document.querySelector('#barrage-toggle');
  const close = document.querySelector('#close-barrage');
  const send = document.querySelector('#send-barrage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let messages = new Map();
  let queue = [];
  let priority;
  let lastId;
  let lastPlayed = -Infinity;
  let lane = 0;
  let refreshing = false;
  let pending;
  let quiet = false;
  const playbackKey = 'garden-barrage-enabled:v1';
  try {
    playback.checked = localStorage.getItem(playbackKey) !== 'off';
  } catch { /* Respect the initial checkbox when storage is unavailable. */ }
  toggle.setAttribute('aria-pressed', String(playback.checked));

  // 速度不一致时，后发的快弹幕会追上前面的慢弹幕，所以要挑一条撞不上的泳道：
  // 用「追上所需时间 − 前一条完全离场时间」算余量，余量够就选，否则选余量最大的。
  function pickLane(speed, now) {
    const width = layer.clientWidth;
    let best = null;
    for (let step = 0; step < LANES; step += 1) {
      const index = (lane + step) % LANES;
      let slack = Infinity;
      for (const item of layer.children) {
        if (Number(item.dataset.lane) !== index) continue;
        const ahead = Number(item.dataset.speed);
        const elapsed = (now - Number(item.dataset.started)) / 1000;
        const left = width - ahead * elapsed;
        const tail = item.offsetWidth;
        const exit = (left + tail) / ahead;
        const catchUp = speed > ahead ? (width - left - tail) / (speed - ahead) : Infinity;
        slack = Math.min(slack, catchUp - exit);
      }
      if (slack > SAFE_GAP) {
        lane = (index + 1) % LANES;
        return index;
      }
      if (!best || slack > best.slack) best = { index, slack };
    }
    lane = (best.index + 1) % LANES;
    return best.index;
  }

  function playNext() {
    const now = performance.now();
    if (quiet || !playback.checked || document.hidden || now - lastPlayed < PLAY_INTERVAL) return;

    queue = queue.filter(id => messages.has(id));
    if (!queue.length) queue = shuffled(messages.keys());
    if (queue.length > 1 && queue[0] === lastId) queue.push(queue.shift());
    const visible = new Set([...layer.children].map(item => item.dataset.messageId));
    const ready = queue.findIndex(id => !visible.has(id));
    const next = priority ?? messages.get(queue[ready]);
    priority = undefined;
    if (!next) return;
    queue = queue.filter(id => id !== next.id);
    lastId = next.id;
    lastPlayed = now;

    const item = document.createElement('span');
    item.className = 'barrage-item';
    item.dataset.messageId = next.id;
    if (Math.random() < COLOR_RATE) {
      item.dataset.color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    }
    item.textContent = next.text;
    // 先挂住动画量出真实宽度，再按随机速度反推时长，弹幕之间就不会一个速度。
    item.style.animationName = 'none';
    if (reduced.matches) layer.replaceChildren();
    layer.append(item);

    const width = layer.clientWidth;
    const speed = SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN);
    const duration = Math.min(DURATION_MAX, Math.max(DURATION_MIN, (width + item.offsetWidth) / speed * 1000));
    const index = pickLane(speed, now);
    item.dataset.lane = index;
    item.dataset.speed = speed;
    item.dataset.started = now;
    item.style.setProperty('--barrage-lane', index);
    item.style.setProperty('--barrage-width', `${width}px`);
    item.style.setProperty('--barrage-duration', `${Math.round(duration)}ms`);
    item.style.animationName = '';

    const removal = setTimeout(() => item.remove(), reduced.matches ? PLAY_INTERVAL : duration + 900);
    item.addEventListener('animationend', () => {
      clearTimeout(removal);
      item.remove();
    }, { once: true });
  }

  async function refresh() {
    if (refreshing || !playback.checked || document.hidden) return;
    refreshing = true;
    try {
      const { messages: latest } = await requestBarrage();
      messages = new Map(latest.map(message => [message.id, message]));
      playNext();
    } catch { /* Keep the unexpired messages and retry on the next refresh. */ }
    finally { refreshing = false; }
  }

  // 由庭院轮询顺带喂进来，省掉一条独立的弹幕请求。
  function setMessages(list) {
    if (!Array.isArray(list)) return;
    messages = new Map(list.map(message => [message.id, message]));
  }

  function updateCount() {
    const chars = Array.from(input.value);
    if (chars.length > MAX_LENGTH) input.value = chars.slice(0, MAX_LENGTH).join('');
    count.textContent = `${Math.min(chars.length, MAX_LENGTH)} / ${MAX_LENGTH}`;
    input.setCustomValidity('');
    status.textContent = '';
  }

  open.addEventListener('click', () => editor.showModal());
  close.addEventListener('click', () => editor.close());
  editor.addEventListener('cancel', event => {
    if (send.disabled) event.preventDefault();
  });
  input.addEventListener('input', updateCount);
  playback.addEventListener('change', () => {
    toggle.setAttribute('aria-pressed', String(playback.checked));
    try {
      localStorage.setItem(playbackKey, playback.checked ? 'on' : 'off');
    } catch { /* The toggle still applies to this page. */ }
    if (!playback.checked) layer.replaceChildren();
    else if (poll) refresh();
    else playNext();
  });
  toggle.addEventListener('click', () => {
    playback.checked = !playback.checked;
    playback.dispatchEvent(new Event('change'));
  });
  reduced.addEventListener?.('change', () => layer.replaceChildren());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const text = input.value.trim();
    if (!text) {
      input.setCustomValidity('请输入弹幕文字。');
      input.reportValidity();
      return;
    }
    if (pending?.text !== text) pending = { id: requestId(), text };
    send.disabled = close.disabled = true;
    input.readOnly = true;
    try {
      const { message } = await requestBarrage(pending);
      priority = message;
      messages.set(message.id, priority);
      pending = undefined;
      input.value = '';
      updateCount();
      editor.close();
      feedback.textContent = '弹幕已发送。';
      playNext();
    } catch (error) {
      status.textContent = error.message;
      input.focus();
    } finally {
      send.disabled = close.disabled = false;
      input.readOnly = false;
    }
  });

  if (poll) refresh();
  setInterval(playNext, PLAY_INTERVAL);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) layer.replaceChildren();
    else if (poll) refresh();
    else playNext();
  });

  // 调试用的两个口子：拿到全部弹幕原文，以及立刻播放指定的一条。
  function list() {
    return [...messages.values()];
  }

  function play(id) {
    const message = messages.get(id);
    if (!message) return;
    priority = message;
    lastId = message.id;
    lastPlayed = -Infinity;
    playNext();
  }

  function setQuiet(value) {
    quiet = value;
    if (quiet) layer.replaceChildren();
    else playNext();
  }

  return { setMessages, list, play, setQuiet };
}
