import { MAHJONG_SHASHA_COPY as lines } from './garden-copy.mjs?v=1.10.0';
import { shashaImage } from './shasha-art.js?v=1.1.1';

const STORAGE_KEY = 'garden-mahjong-shasha:v1';
// 图集每行四格。待机动作占相邻两格，站立和出牌表情各占一格。
const poses = {
  stand: [0, '站着发呆'],
  tile: [2, '在玩麻将牌', 1.2],
  rice: [4, '在大口吃饭', 1.4],
  tea: [6, '在喝奶茶', 2.1],
  phone: [8, '在刷手机', 1.8],
  book: [10, '在倒着看历史书', 2.4],
  yawn: [12, '在打哈欠', 2.6],
  sleep: [14, '睡着了', 3.8],
  mirror: [16, '在照镜子', 2],
  snack: [18, '在吃辣条', 1.5],
  sing: [0, '在唱歌'],
  low: [20, '抱着胳膊嘟嘴'],
  tenThousand: [21, '摊了摊手'],
  hundredThousand: [22, '竖起了大拇指'],
  million: [23, '举起双手欢呼'],
};
const activities = ['tile', 'rice', 'tea', 'phone', 'book', 'mirror', 'snack', 'sing', 'yawn'];
const clamp = (n, max) => Math.max(0, Math.min(n, max));

export function createMahjongShasha(dialog) {
  const field = dialog.querySelector('.mahjong-shasha');
  const anchor = field.querySelector('.mahjong-shasha-anchor');
  const pet = field.querySelector('button');
  const bubble = field.querySelector('.mahjong-shasha-bubble');
  const toggle = dialog.querySelector('#mahjong-shasha-switch');
  const finish = dialog.querySelector('#mahjong-finish');
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const occupied = dialog.querySelectorAll(
    '.mahjong-header, .mahjong-round-actions, .mahjong-lobby-actions, .mahjong-hand-wrap, '
    + '.mahjong-choices, .mahjong-shop-bonuses, .mahjong-controls',
  );
  // 暖灯把计数栏放到了手牌上方，默认站位也要避开最右一格的总得分。
  const lampObstacles = dialog.querySelectorAll('.mahjong-counts, .mahjong-play-area');
  pet.style.setProperty('--sing-sheet', `url("${shashaImage('sing')}")`);

  let enabled = true;
  let position;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    enabled = saved?.enabled !== false;
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) position = { x: saved.x, y: saved.y };
  } catch { /* 存储不可用时只在本页保留位置。 */ }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...position, enabled })); } catch { /* 不影响打牌。 */ }
  }

  let timer;
  let reacting = false;
  let remaining = [];
  let untilTalk = 2;
  const lastLines = {};

  function show(action, duration, group) {
    clearTimeout(timer);
    const [frame, label, beat] = poses[action];
    pet.dataset.action = action;
    pet.setAttribute('aria-label', `小沙沙${label}，${pet.title}`);
    pet.style.setProperty('--column', frame % 4);
    pet.style.setProperty('--row', Math.floor(frame / 4));
    pet.toggleAttribute('data-pair', Boolean(beat));
    pet.toggleAttribute('data-reacting', reacting);
    if (beat) pet.style.setProperty('--beat', `${beat}s`);
    let line = '';
    if (group) {
      const options = lines[group].filter(text => text !== lastLines[group]);
      line = options[Math.floor(Math.random() * options.length)] ?? lines[group][0];
      lastLines[group] = line;
    }
    bubble.textContent = line;
    // 连续打出百万分时台词相同，气泡仍须逐手出现。
    if (line && motion.matches) {
      bubble.animate?.([{ opacity: 0, transform: 'translateY(.25rem)' }, { opacity: 1, transform: 'none' }],
        { duration: 200, easing: 'ease-out' });
    }
    timer = setTimeout(idle, duration);
  }

  function idle() {
    if (reacting && finish.open) return;
    reacting = false;
    if (pet.dataset.action === 'yawn') return show('sleep', 7600);
    if (!untilTalk) {
      untilTalk = 2 + Math.floor(Math.random() * 3);
      return show('stand', 3500, 'idle');
    }
    untilTalk--;
    // 一轮内不重复，打哈欠后自然地睡一会儿。
    if (!remaining.length) remaining = [...activities];
    const [action] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
    show(action, action === 'yawn' ? 2600 : action === 'sing' ? 6480 : 4800);
  }

  function react(score) {
    if (field.hidden) return;
    const tier = score > 1_000_000 ? 'million' : score > 100_000 ? 'hundredThousand'
      : score > 10_000 ? 'tenThousand' : 'low';
    reacting = true;
    untilTalk = Math.max(1, untilTalk);
    show(tier, 3800, tier);
  }

  // 通关弹窗可能紧跟着最后一手出现，关掉后仍要读得到这一手的点评。
  finish.addEventListener('close', () => {
    if (!reacting || field.hidden) return;
    clearTimeout(timer);
    timer = setTimeout(idle, 3800);
  });

  let x = 0;
  let y = 0;
  let maxX = 0;
  let maxY = 0;
  let drag;
  let moved = false;

  function place(left, top) {
    x = clamp(left, maxX);
    y = clamp(top, maxY);
    anchor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    // 气泡永远朝空位更多的一侧展开，靠边时也能读完长台词。
    anchor.classList.toggle('is-right', x > maxX / 2);
    anchor.style.setProperty('--room', `${Math.max(x, maxX - x)}px`);
  }

  function layout() {
    if (field.hidden) return;
    const bounds = field.getBoundingClientRect();
    const { width, height } = anchor.getBoundingClientRect();
    maxX = Math.max(0, bounds.width - width);
    maxY = Math.max(0, bounds.height - height);
    field.style.visibility = bounds.height < height ? 'hidden' : '';
    if (drag) return place(x, y);
    if (position) return place(position.x * maxX, position.y * maxY);
    // 只在还没拖动时自动找位置。从下往上让开手牌、定缺和终局选择等操作区。
    const lamp = dialog.dataset.appearance === 'winter-lamp';
    const obstacles = lamp ? [...occupied, ...lampObstacles] : [...occupied];
    const boxes = obstacles.map(el => el.getBoundingClientRect())
      .filter(box => box.height && box.top < bounds.bottom && box.bottom > bounds.top)
      .sort((a, b) => b.bottom - a.bottom);
    for (const left of [maxX, 0, maxX / 2]) {
      let feet = bounds.bottom;
      for (const box of boxes) {
        if (box.right <= bounds.left + left || box.left >= bounds.left + left + width) continue;
        if (box.bottom > feet - height && box.top < feet) feet = box.top;
      }
      if (feet - height >= bounds.top) return place(left, feet - bounds.top - height);
    }
    place(lamp ? 0 : maxX, dialog.querySelector('.mahjong-header').offsetHeight);
  }

  function remember() {
    position = { x: x / (maxX || 1), y: y / (maxY || 1) };
    save();
  }

  pet.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    pet.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y };
    moved = false;
  });
  function move(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    pet.classList.add('is-dragging');
    place(drag.x + dx, drag.y + dy);
  }
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === 'pointerup') move(event);
    drag = null;
    pet.classList.remove('is-dragging');
    if (moved) remember();
  }
  pet.addEventListener('pointermove', move);
  pet.addEventListener('pointerup', release);
  pet.addEventListener('pointercancel', release);
  pet.addEventListener('lostpointercapture', release);
  pet.addEventListener('click', event => {
    if (!reacting && (!event.detail || !moved)) idle();
  });
  pet.addEventListener('keydown', event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    place(x + step[0] * 16, y + step[1] * 16);
    remember();
  });

  const resize = new ResizeObserver(layout);
  function sync() {
    toggle.setAttribute('aria-checked', String(enabled));
    field.hidden = !enabled || !dialog.open || document.hidden;
    if (field.hidden) {
      resize.disconnect();
      clearTimeout(timer);
      reacting = false;
      drag = null;
      pet.classList.remove('is-dragging');
      bubble.textContent = '';
      return;
    }
    for (const el of [field, anchor, ...occupied, ...lampObstacles]) resize.observe(el);
    layout();
    idle();
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    save();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  return { react, sync };
}
