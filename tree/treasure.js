import { requestId, requestTreasure } from './shared-garden.js?v=3.4.0';

const OWNER_KEY = 'garden-treasure-owner:v1';
const STORAGE_KEY = 'garden-treasure:v1';
const REFILL_INTERVAL = 60 * 60 * 1000;
const LOOT = [
  { id: 'panties', name: '小裤裤', caption: '此物只因天上有，人间能得几回闻', stars: 5 },
  { id: 'lingerie', name: '沙沙内衣', caption: '刘遥寻迹一声不可能之物', stars: 5 },
  { id: 'jelly', name: '秀山冰粉', caption: '域外之物，神秘且酸爽', stars: 4 },
  { id: 'soup', name: '鸡汤饭', caption: '沙沙捕获器', stars: 3 },
  { id: 'amethyst', name: '紫水晶', caption: '泥土里藏着一小片晚霞', stars: 3 },
  { id: 'old-coin', name: '旧铜钱', caption: '不知道是谁落下的零钱', stars: 3 },
  { id: 'mahjong', name: '麻将', caption: '沙沙的宝贝', stars: 2 },
  { id: 'glass', name: '海玻璃', caption: '河流磨圆了它的棱角', stars: 2 },
  { id: 'medal', name: '迟到勋章', caption: '每一次迟到，都是沙沙我的荣耀', stars: 2 },
  { id: 'shell', name: '贝壳', caption: '把耳朵凑近，听一听', stars: 1 },
  { id: 'bone', name: '骨头', caption: '旺财谗哭了', stars: 1 },
  { id: 'pebble', name: '花纹石', caption: '石头上有一条小小的河', stars: 1 },
];

export function mountTreasure(scene, isTreeAt) {
  const meadow = document.querySelector('#dig-meadow');
  const shovel = document.querySelector('#shovel');
  const shovelCount = document.querySelector('#shovel-dig-count');
  const quota = document.querySelector('#treasure-dig-quota');
  const caption = document.querySelector('#dig-caption');
  const open = document.querySelector('#open-treasure');
  const chest = document.querySelector('#treasure');
  const close = document.querySelector('#close-treasure');
  const list = document.querySelector('#treasure-items');
  const balance = document.querySelector('#treasure-balance');
  const empty = document.querySelector('#treasure-empty');
  const feedback = document.querySelector('#treasure-feedback');
  const storageWarning = document.querySelector('#treasure-storage');
  let ownerKey;
  let saved;
  let prices;
  let receivedAt;
  let serverTime;
  let loading;
  let changing = false;
  const updates = typeof BroadcastChannel === 'function' ? new BroadcastChannel('garden-treasure') : null;
  updates?.addEventListener('message', ({ data }) => {
    if (ownerKey && ownerKey === data.ownerKey) accept(data.result);
  });
  let active = false;
  let nextDigAt = 0;
  let captionTimeout;
  let lastMark;

  function identity() {
    const existing = localStorage.getItem(OWNER_KEY);
    if (existing) return existing;
    const key = requestId();
    localStorage.setItem(OWNER_KEY, key);
    return key;
  }

  function accept(result) {
    if (saved && result.treasure.revision < saved.revision) return;
    saved = result.treasure;
    prices = result.prices;
    receivedAt = performance.now();
    serverTime = result.serverTime;
    storageWarning.hidden = true;
    render();
  }

  function reportError(error) {
    if (error.snapshot?.treasure) accept(error.snapshot);
    storageWarning.textContent = error.message;
    storageWarning.hidden = false;
  }

  async function load() {
    try {
      if (!ownerKey) {
        try {
          ownerKey = navigator.locks ? await navigator.locks.request(OWNER_KEY, identity) : identity();
        } catch {
          throw new Error('请允许浏览器保存访客标识，再打开宝箱。');
        }
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      let legacy;
      try { legacy = JSON.parse(raw); } catch { /* Ignore malformed old saves. */ }
      accept(await requestTreasure({ ownerKey, action: 'sync', legacy }));
      if (raw !== null) localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  }

  function sync() {
    loading ??= load().finally(() => { loading = undefined; });
    return loading;
  }

  async function change(action, item) {
    if (changing || !saved) return;
    changing = true;
    try {
      const result = await requestTreasure({ ownerKey, action, item, revision: saved.revision });
      accept(result);
      updates?.postMessage({ ownerKey, result });
      return result;
    } catch (error) {
      reportError(error);
      if (action === 'dig') showCaption(error.message);
    } finally {
      changing = false;
    }
  }

  function quotaNow() {
    const elapsed = Math.max(0, serverTime - saved.digRefilledAt + performance.now() - receivedAt);
    return {
      count: saved.digs + Math.floor(elapsed / REFILL_INTERVAL),
      minutes: Math.ceil((REFILL_INTERVAL - elapsed % REFILL_INTERVAL) / 60000),
    };
  }

  function renderQuota() {
    if (!saved) return;
    const { count, minutes } = quotaNow();
    shovelCount.textContent = String(count);
    shovel.setAttribute('aria-label', `小铲子，剩余 ${count} 次`);
    quota.textContent = `剩余 ${count} 次 · 约 ${minutes} 分钟后补 1 次`;
  }

  function icon(id, stars) {
    const element = document.createElement('span');
    element.className = 'treasure-icon';
    element.dataset.sprite = id;
    if (stars) element.dataset.rarity = String(stars);
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  // 五颗星，亮的按稀有度上色，没拿到的压暗。
  function starsNode(stars) {
    const element = document.createElement('span');
    element.className = 'treasure-stars';
    element.dataset.rarity = String(stars);
    element.setAttribute('aria-label', `稀有度 ${stars} 星`);
    const filled = document.createElement('span');
    filled.textContent = '★'.repeat(stars);
    const rest = document.createElement('span');
    rest.className = 'off';
    rest.textContent = '★'.repeat(5 - stars);
    element.append(filled, rest);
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
      amount.textContent = `× ${saved.items[item.id]} · 单件 ${prices[item.id]} 沙币`;
      details.append(name, starsNode(item.stars), amount);
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'button hang treasure-sell';
      sell.textContent = '出售';
      sell.setAttribute('aria-label', `出售一件${item.name}，获得 ${prices[item.id]} 沙币`);
      sell.addEventListener('click', () => sellOne(item, sell));
      row.append(icon(item.id, item.stars), details, sell);
      return row;
    });
    list.replaceChildren(...rows);
    empty.hidden = rows.length !== 0;
  }

  async function sellOne(item, button) {
    const returnFocus = button === document.activeElement;
    feedback.textContent = '';
    button.disabled = true;
    const sold = await change('sell', item.id);
    button.disabled = false;
    if (sold) feedback.textContent = `已出售 ${item.name}，获得 ${prices[item.id]} 沙币。`;
    if (returnFocus && chest.open) {
      (list.querySelector(`[data-item="${item.id}"] button`) ?? list.querySelector('button') ?? close).focus();
    }
  }

  function showCaption(title, line = '', item = null) {
    clearTimeout(captionTimeout);
    const titleNode = document.createElement('strong');
    titleNode.textContent = title;
    const copy = document.createElement('span');
    copy.append(titleNode);
    if (item) copy.append(starsNode(item.stars));
    if (line) {
      const subtitle = document.createElement('span');
      subtitle.textContent = line;
      copy.append(subtitle);
    }
    caption.replaceChildren(...(item ? [icon(item.id, item.stars), copy] : [copy]));
    captionTimeout = setTimeout(() => caption.replaceChildren(), 3200);
  }

  function setActive(next) {
    active = next;
    shovel.setAttribute('aria-pressed', String(next));
    scene.classList.toggle('is-digging', next);
    // 拿起铲子后整片草地都能挖，把焦点交给场景，键盘用户按回车就能挖一铲。
    if (next) scene.setAttribute('tabindex', '-1');
    else scene.removeAttribute('tabindex');
    clearTimeout(captionTimeout);
    caption.replaceChildren();
    if (next) showCaption('小铲子已拿起', `点草地挖一铲 · 剩余 ${quotaNow().count} 次`);
  }

  async function dig(x, y) {
    if (performance.now() < nextDigAt) return;
    nextDigAt = performance.now() + 430;
    const result = await change('dig');
    if (!result) return;
    const item = LOOT.find(entry => entry.id === result.found);
    const box = scene.getBoundingClientRect();
    lastMark?.remove();
    const mark = document.createElement('span');
    mark.className = 'dig-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.style.left = `${(x - box.left) / box.width * 100}%`;
    mark.style.top = `${(y - box.top) / box.height * 100}%`;
    mark.append(icon(item.id, item.stars));
    scene.append(mark);
    lastMark = mark;
    setTimeout(() => mark.remove(), 1800);
    showCaption(`挖到了${item.name}`, item.caption, item);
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

  // 键盘挖宝：焦点在场景上时回车/空格，挖右侧草地那一小片（原虚线圆圈的位置）。
  scene.addEventListener('keydown', event => {
    if (!active || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    const box = scene.getBoundingClientRect();
    dig(box.left + box.width * .83, box.top + box.height * .83);
  });
  shovel.addEventListener('click', async event => {
    if (active) {
      setActive(false);
    } else {
      shovel.disabled = true;
      const ready = await sync();
      shovel.disabled = false;
      if (!ready) {
        showCaption(storageWarning.textContent);
        return;
      }
      const { count, minutes } = quotaNow();
      if (count === 0) {
        showCaption('挖宝次数用完了', `约 ${minutes} 分钟后补 1 次`);
        return;
      }
      if (chest.open) return;
      setActive(true);
      if (event.detail === 0) scene.focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || document.querySelector('dialog[open]')) return;
    setActive(false);
    shovel.focus({ preventScroll: true });
  });
  open.addEventListener('click', () => {
    setActive(false);
    feedback.textContent = '';
    chest.showModal();
    sync();
  });
  close.addEventListener('click', () => chest.close());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });
  setInterval(() => {
    if (!document.hidden) renderQuota();
  }, 15000);
  sync();
}
