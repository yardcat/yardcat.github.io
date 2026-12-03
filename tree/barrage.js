import { requestBarrage, requestId } from './shared-garden.js?v=2.4.0';

const DAY = 24 * 60 * 60 * 1000;
const PLAY_INTERVAL = 2700;
const MAX_LENGTH = 32;
const PALETTE = ['mint', 'rose', 'peach', 'lilac', 'blue'];
// B 站弹幕以白字为主，彩色只作点缀，避免整屏花掉。
const COLOR_RATE = .28;

function shuffled(messages) {
  const order = [...messages];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function createBarrage(feedback) {
  const layer = document.querySelector('#barrage-layer');
  const open = document.querySelector('#open-barrage');
  const editor = document.querySelector('#barrage-dialog');
  const form = document.querySelector('#barrage-form');
  const input = document.querySelector('#barrage-input');
  const count = document.querySelector('#barrage-count');
  const status = document.querySelector('#barrage-feedback');
  const playback = document.querySelector('#barrage-enabled');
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

  function withExpiry(message, serverTime) {
    return { ...message, expires: performance.now() + DAY - (serverTime - message.createdAt) };
  }

  function playNext() {
    const now = performance.now();
    if (!playback.checked || document.hidden || now - lastPlayed < PLAY_INTERVAL) return;

    for (const [id, message] of messages) {
      if (message.expires <= now) messages.delete(id);
    }
    queue = queue.filter(id => messages.has(id));
    if (!queue.length) queue = shuffled(messages.keys());
    if (queue.length > 1 && queue[0] === lastId) queue.push(queue.shift());
    const visible = new Set([...layer.children].map(item => item.dataset.messageId));
    const ready = queue.findIndex(id => !visible.has(id));
    const next = priority?.expires > now ? priority : messages.get(queue[ready]);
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
    item.style.setProperty('--barrage-lane', lane);
    item.style.setProperty('--barrage-width', `${layer.clientWidth}px`);
    item.textContent = next.text;
    lane = (lane + 1) % 4;
    if (reduced.matches) layer.replaceChildren();
    layer.append(item);
    const removal = setTimeout(() => item.remove(), Math.min(next.expires - now, reduced.matches ? PLAY_INTERVAL : 10500));
    item.addEventListener('animationend', () => {
      clearTimeout(removal);
      item.remove();
    }, { once: true });
  }

  async function refresh() {
    if (refreshing || !playback.checked || document.hidden) return;
    refreshing = true;
    try {
      const { messages: latest, serverTime } = await requestBarrage();
      messages = new Map(latest.map(message => [message.id, withExpiry(message, serverTime)]));
      playNext();
    } catch { /* Keep the unexpired messages and retry on the next refresh. */ }
    finally { refreshing = false; }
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
    if (playback.checked) refresh();
    else layer.replaceChildren();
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
      const { message, serverTime } = await requestBarrage(pending);
      priority = withExpiry(message, serverTime);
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

  refresh();
  setInterval(refresh, 30000);
  setInterval(playNext, PLAY_INTERVAL);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) layer.replaceChildren();
    else refresh();
  });
}
