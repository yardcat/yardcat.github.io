const STORAGE_KEY = 'garden-treasure:v1';
const INITIAL_DIGS = 6;
const REFILL_INTERVAL = 60 * 60 * 1000;
const LOOT = [
  { id: 'mahjong', name: '麻将', caption: '沙沙的宝贝', price: 16, weight: 17 },
  { id: 'bone', name: '骨头', caption: '旺财谗哭了', price: 8, weight: 23 },
  { id: 'glass', name: '海玻璃', caption: '河流磨圆了它的棱角', price: 12, weight: 16 },
  { id: 'shell', name: '贝壳', caption: '把耳朵凑近，听一听', price: 10, weight: 15 },
  { id: 'amethyst', name: '紫水晶', caption: '泥土里藏着一小片晚霞', price: 30, weight: 5 },
  { id: 'old-coin', name: '旧铜钱', caption: '不知道是谁落下的零钱', price: 20, weight: 8 },
  { id: 'pebble', name: '花纹石', caption: '石头上有一条小小的河', price: 5, weight: 16 },
];
const WEIGHT = LOOT.reduce((sum, item) => sum + item.weight, 0);

export function mountTreasure(scene, isTreeAt) {
  const meadow = document.querySelector('#dig-meadow');
  const shovel = document.querySelector('#shovel');
  const shovelCount = document.querySelector('#shovel-dig-count');
  const quota = document.querySelector('#treasure-dig-quota');
  const ground = document.querySelector('#dig-ground');
  const caption = document.querySelector('#dig-caption');
  const open = document.querySelector('#open-treasure');
  const chest = document.querySelector('#treasure');
  const close = document.querySelector('#close-treasure');
  const list = document.querySelector('#treasure-items');
  const balance = document.querySelector('#treasure-balance');
  const empty = document.querySelector('#treasure-empty');
  const feedback = document.querySelector('#treasure-feedback');
  const storageWarning = document.querySelector('#treasure-storage');
  let persistent = true;
  let saved = read() ?? { coins: 0, items: {} };
  let active = false;
  let nextDigAt = 0;
  let captionTimeout;
  let lastMark;

  function read() {
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      persistent = false;
      return null;
    }
    try {
      const data = JSON.parse(raw);
      const coins = Number.isSafeInteger(data?.coins) && data.coins >= 0 ? data.coins : 0;
      const items = Object.fromEntries(LOOT.flatMap(({ id }) => {
        const amount = data?.items?.[id];
        return Number.isSafeInteger(amount) && amount > 0 ? [[id, amount]] : [];
      }));
      const digs = Number.isSafeInteger(data?.digs) && data.digs >= 0 ? data.digs : null;
      const digRefilledAt = Number.isSafeInteger(data?.digRefilledAt) && data.digRefilledAt > 0 ? data.digRefilledAt : null;
      return { coins, items, digs, digRefilledAt };
    } catch {
      return { coins: 0, items: {} };
    }
  }

  function refill(state, now) {
    if (state.digs == null || state.digRefilledAt == null) {
      return { ...state, digs: INITIAL_DIGS, digRefilledAt: now };
    }
    const hours = Math.floor((now - state.digRefilledAt) / REFILL_INTERVAL);
    if (hours <= 0) return state;
    return { ...state, digs: state.digs + hours, digRefilledAt: state.digRefilledAt + hours * REFILL_INTERVAL };
  }

  function update(change) {
    function apply() {
      const previous = persistent ? read() ?? saved : saved;
      const current = refill(previous, Date.now());
      const changed = change?.(current);
      saved = changed || current;
      if (persistent && saved !== previous) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        } catch {
          persistent = false;
        }
      }
      if (changed) render();
      else renderQuota();
      return Boolean(changed);
    }
    return navigator.locks && persistent ? navigator.locks.request(STORAGE_KEY, apply) : apply();
  }

  function nextRefillText() {
    const remaining = (saved.digRefilledAt ?? Date.now()) + REFILL_INTERVAL - Date.now();
    const minutes = Math.max(1, Math.ceil(remaining / 60000));
    return `约 ${minutes} 分钟后补 1 次`;
  }

  function renderQuota() {
    const count = saved.digs ?? INITIAL_DIGS;
    shovelCount.textContent = String(count);
    shovel.setAttribute('aria-label', `小铲子，剩余 ${count} 次`);
    quota.textContent = `剩余 ${count} 次 · ${nextRefillText()}`;
    storageWarning.hidden = persistent;
  }

  function icon(id) {
    const element = document.createElement('span');
    element.className = 'treasure-icon';
    element.dataset.sprite = id;
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  function render() {
    balance.textContent = String(saved.coins);
    renderQuota();
    const rows = LOOT.filter(item => saved.items[item.id]).map(item => {
      const row = document.createElement('li');
      row.dataset.item = item.id;
      const details = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = item.name;
      const amount = document.createElement('small');
      amount.className = 'treasure-amount';
      amount.textContent = `× ${saved.items[item.id]} · 单件 ${item.price} 沙币`;
      details.append(name, amount);
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'button hang treasure-sell';
      sell.textContent = '出售';
      sell.setAttribute('aria-label', `出售一件${item.name}，获得 ${item.price} 沙币`);
      sell.addEventListener('click', () => sellOne(item, sell));
      row.append(icon(item.id), details, sell);
      return row;
    });
    list.replaceChildren(...rows);
    empty.hidden = rows.length !== 0;
  }

  async function sellOne(item, button) {
    const returnFocus = button === document.activeElement;
    button.disabled = true;
    const sold = await update(state => {
      if (!state.items[item.id]) return null;
      const items = { ...state.items };
      if (--items[item.id] === 0) delete items[item.id];
      return { ...state, coins: state.coins + item.price, items };
    });
    if (!sold) render();
    feedback.textContent = sold ? `已出售 ${item.name}，获得 ${item.price} 沙币。` : '这件物品已经售出。';
    if (returnFocus) {
      (list.querySelector(`[data-item="${item.id}"] button`) ?? list.querySelector('button') ?? close).focus();
    }
  }

  function showCaption(title, line = '', itemId = '') {
    clearTimeout(captionTimeout);
    const titleNode = document.createElement('strong');
    titleNode.textContent = title;
    const copy = document.createElement('span');
    copy.append(titleNode);
    if (line) {
      const subtitle = document.createElement('span');
      subtitle.textContent = line;
      copy.append(subtitle);
    }
    caption.replaceChildren(...(itemId ? [icon(itemId), copy] : [copy]));
    captionTimeout = setTimeout(() => caption.replaceChildren(), 3200);
  }

  function setActive(next) {
    active = next;
    shovel.setAttribute('aria-pressed', String(next));
    ground.hidden = !next;
    scene.classList.toggle('is-digging', next);
    clearTimeout(captionTimeout);
    caption.replaceChildren();
    if (next) showCaption('小铲子已拿起', `点草地挖一铲 · 剩余 ${saved.digs} 次`);
  }

  async function dig(x, y) {
    if (performance.now() < nextDigAt) return;
    nextDigAt = performance.now() + 430;
    let item;
    const found = await update(state => {
      if (!state.digs) return null;
      let roll = Math.random() * WEIGHT;
      item = LOOT.find(entry => (roll -= entry.weight) < 0) ?? LOOT.at(-1);
      return { ...state, digs: state.digs - 1, items: { ...state.items, [item.id]: (state.items[item.id] ?? 0) + 1 } };
    });
    if (!found) {
      showCaption('挖宝次数用完了', nextRefillText());
      return;
    }
    const box = scene.getBoundingClientRect();
    lastMark?.remove();
    const mark = document.createElement('span');
    mark.className = 'dig-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.style.left = `${(x - box.left) / box.width * 100}%`;
    mark.style.top = `${(y - box.top) / box.height * 100}%`;
    mark.append(icon(item.id));
    scene.append(mark);
    lastMark = mark;
    setTimeout(() => mark.remove(), 1800);
    showCaption(`挖到了${item.name}`, item.caption, item.id);
  }

  scene.addEventListener('click', event => {
    if (!active || event.target.closest('button, .pet, .debug-panel, .time-switch')) return;
    const box = scene.getBoundingClientRect();
    const groundBox = meadow.getBoundingClientRect();
    const x = event.clientX;
    const y = event.clientY;
    const distanceFromCenter = Math.abs((x - box.left) / box.width - .5) * 2;
    const shore = groundBox.top + 13 + distanceFromCenter ** 2 * 16;
    event.stopImmediatePropagation();
    if (y < shore || y > groundBox.bottom || isTreeAt(x, y)) {
      showCaption('这里挖不动', '在岸边草地上试试');
      return;
    }
    dig(x, y);
  }, true);

  ground.addEventListener('click', () => {
    const box = ground.getBoundingClientRect();
    dig(box.left + box.width / 2, box.bottom - 4);
  });
  shovel.addEventListener('click', async event => {
    if (!active) {
      await update();
      if (saved.digs === 0) {
        showCaption('挖宝次数用完了', nextRefillText());
        return;
      }
    }
    setActive(!active);
    if (active && event.detail === 0) ground.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || document.querySelector('dialog[open]')) return;
    setActive(false);
    shovel.focus({ preventScroll: true });
  });
  open.addEventListener('click', async () => {
    setActive(false);
    await update();
    feedback.textContent = '';
    render();
    chest.showModal();
  });
  close.addEventListener('click', () => chest.close());
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY && persistent) {
      saved = read() ?? saved;
      if (chest.open) render();
      else renderQuota();
    }
  });
  function refreshQuota() {
    if (document.hidden) return;
    if (Date.now() - saved.digRefilledAt >= REFILL_INTERVAL) update();
    else renderQuota();
  }
  document.addEventListener('visibilitychange', refreshQuota);
  setInterval(refreshQuota, 15_000);
  update();
}
