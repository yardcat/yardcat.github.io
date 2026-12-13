import { requestBarrage, requestId } from './shared-garden.js?v=3.5.5';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';

const PLAY_INTERVAL = 1300;
const MESSAGE_LIMIT = 100;
// 场景滚出视口 / 弹窗打开 / 页面隐藏，任一成立就停帧。
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';
const MAX_LENGTH = 32;
const PALETTE = ['mint', 'rose', 'peach', 'lilac', 'blue'];
// B 站弹幕以白字为主，彩色只作点缀，避免整屏花掉。
const COLOR_RATE = .28;
// 用穿过一屏的时间区分快慢，避免手机上的短句全被最短时长拉成同速。
const CROSS_TIMES = [3.6, 5.8, 9];
const LANES = CROSS_TIMES.length;

// 缓存和旧快照的顺序不一定可靠，缺时间戳时保持原顺序。
function latestFirst(list) {
  return list
    .map((message, index) => ({ id: message.id, at: Number(message.createdAt) || 0, index }))
    .sort((a, b) => b.at - a.at || a.index - b.index)
    .map(entry => entry.id);
}

export function createBarrage(notify, { poll = true, onMessages } = {}) {
  const layer = document.querySelector('#barrage-layer');
  const open = document.querySelector('#open-barrage');
  const editor = document.querySelector('#barrage-dialog');
  const form = document.querySelector('#barrage-form');
  const input = document.querySelector('#barrage-input');
  const count = document.querySelector('#barrage-count');
  const status = document.querySelector('#barrage-feedback');
  const close = document.querySelector('#close-barrage');
  const send = document.querySelector('#send-barrage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let messages = new Map();
  let queue = [];
  let priority;
  let lastId;
  let lastPlayed = -Infinity;
  let timer;
  let refreshing = false;
  let pending;

  // 一条轨道只放一条，离场后补位。首屏错开出现，避免三条同时挤在右边。
  function schedule() {
    clearTimeout(timer);
    if (isPaused() || layer.childElementCount >= LANES || (!messages.size && !priority)) return;
    const delay = Math.max(0, lastPlayed + PLAY_INTERVAL - performance.now());
    timer = setTimeout(() => playNext(), delay);
  }

  function playNext(preview) {
    if (isPaused()) return;
    if (!preview && layer.childElementCount >= LANES) return;
    queue = queue.filter(id => messages.has(id));
    // 一轮播完再从最新的一条重新开始，而不是随机抽。
    if (!queue.length) queue = latestFirst([...messages.values()]);
    if (queue.length > 1 && queue[0] === lastId) queue.push(queue.shift());
    const visible = new Set([...layer.children].map(item => item.dataset.messageId));
    const ready = queue.findIndex(id => !visible.has(id));
    if (priority && visible.has(priority.id)) priority = undefined;
    const next = preview ?? priority ?? messages.get(queue[ready]);
    if (!next) return;
    if (!preview) {
      priority = undefined;
      queue = queue.filter(id => id !== next.id);
      lastId = next.id;
      lastPlayed = performance.now();
    }

    const item = document.createElement('span');
    item.className = 'barrage-item';
    item.dataset.messageId = next.id;
    if (Math.random() < COLOR_RATE) {
      item.dataset.color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    }
    item.textContent = next.text;
    // 先挂住动画量出真实宽度，再按随机速度反推时长，弹幕之间就不会一个速度。
    item.style.animationName = 'none';
    if (preview && layer.childElementCount >= LANES) layer.firstElementChild.remove();
    const occupied = new Set([...layer.children].map(entry => Number(entry.dataset.lane)));
    let index = 0;
    while (occupied.has(index)) index += 1;
    layer.append(item);

    const width = layer.clientWidth;
    const used = new Set([...layer.children].map(entry => Number(entry.dataset.pace)));
    const available = CROSS_TIMES.filter(time => !used.has(time));
    const pace = available[Math.floor(Math.random() * available.length)];
    item.dataset.pace = pace;
    const speed = Math.max(width, 360) / pace * (.89 + Math.random() * .22);
    const duration = (width + item.offsetWidth) / speed * 1000;
    item.dataset.lane = index;
    item.style.setProperty('--barrage-lane', index);
    item.style.setProperty('--barrage-width', `${width}px`);
    item.style.setProperty('--barrage-duration', `${Math.round(duration)}ms`);
    item.style.animationName = '';

    function finish() {
      clearTimeout(removal);
      if (item.parentNode !== layer) return;
      item.remove();
      schedule();
    }
    const removal = setTimeout(finish, reduced.matches ? 6500 : duration + 900);
    item.addEventListener('animationend', finish, { once: true });
    schedule();
  }

  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try {
      const { messages: latest } = await requestBarrage();
      setMessages(latest);
    } catch { /* Keep the unexpired messages and retry on the next refresh. */ }
    finally { refreshing = false; }
  }

  // 由庭院快照顺带喂进来，省掉一条独立的弹幕请求。
  function setMessages(list) {
    if (!Array.isArray(list)) return;
    const previous = messages;
    const byId = new Map(list.map(message => [message.id, message]));
    const ids = [...new Set(latestFirst(list))].slice(0, MESSAGE_LIMIT);
    messages = new Map(ids.map(id => [id, byId.get(id)]));
    // 从旧缓存扩到 100 条时，补回的历史消息应排在未播的新消息之后。
    const waiting = new Set(queue);
    queue = ids.filter(id => !previous.has(id) || waiting.has(id));
    onMessages?.();
    schedule();
  }

  const limit = bindCharacterLimit(input, count, MAX_LENGTH, () => {
    status.textContent = '';
  });

  open.addEventListener('click', () => editor.showModal());
  close.addEventListener('click', () => editor.close());
  editor.addEventListener('cancel', event => {
    if (send.disabled) event.preventDefault();
  });
  reduced.addEventListener?.('change', () => {
    layer.replaceChildren();
    schedule();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled || !limit.canSubmit()) return;
    const text = limit.sync().trim();
    if (!text) {
      input.setCustomValidity('请输入弹幕文字。');
      input.reportValidity();
      return;
    }
    if (pending?.text !== text) pending = { id: requestId(), text };
    send.disabled = close.disabled = true;
    send.textContent = '发送中…';
    input.readOnly = true;
    try {
      const { message } = await requestBarrage(pending);
      priority = message;
      setMessages([message, ...list().filter(entry => entry.id !== message.id)]);
      pending = undefined;
      input.value = '';
      limit.sync();
      editor.close();
      notify('弹幕已发送。');
      schedule();
    } catch (error) {
      status.textContent = error.message;
      input.focus();
    } finally {
      send.disabled = close.disabled = false;
      send.textContent = '发送';
      input.readOnly = false;
    }
  });

  if (poll) refresh();
  function syncPause() {
    if (isPaused()) {
      clearTimeout(timer);
      layer.replaceChildren();
      lastPlayed = -Infinity;
      return;
    }
    if (poll) refresh();
    schedule();
  }
  document.addEventListener('visibilitychange', syncPause);
  document.addEventListener('garden:pause', syncPause);

  // 本机调试器可以查看已加载的弹幕和独立试播。
  function list() {
    return [...messages.values()];
  }

  return { setMessages, list, preview: playNext };
}
