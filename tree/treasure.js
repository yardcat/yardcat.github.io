import { GIFT_NAMES, SHOP_COPY, TREASURE_COPY, WARDROBE_COPY } from './garden-copy.mjs?v=1.10.0';
import { requestId, requestTreasure } from './shared-garden.js?v=3.5.5';
import { shopArt } from './shop-art.js?v=3.8.0';
import { paintGoldenApple } from './tree-art.js?v=3.4.1';
import { VASE_CAPACITY, VASE_PRICES, isVase } from './farm-rules.mjs?v=1.10.0';
import { vaseThumbnail } from './farm-art.js?v=1.15.2';
import { shashaImage } from './shasha-art.js?v=1.1.1';
import { STOCKING_INTERVAL, STOCKING_REWARD, stockingCount, winterTime, seasonIndex } from './season-schedule.mjs?v=1.2.0';
import { SURVIVAL_ITEMS, BASE_MATERIAL_PRICES } from './survival-rules.mjs?v=1.4.2';
import { MATERIALS } from './growth-rules.mjs?v=1.1.0';
import { DOLL_ITEMS, DOLL_BY_ID } from './doll-rules.mjs?v=1.0.0';
import { TREE_DROP_KINDS, TREE_INGOT_ID, TREE_INGOT_PRICE, treeDropWindow } from './tree-drop-rules.mjs?v=1.0.2';

// 宝箱现在全院共用一份，这个标识只用来区分同浏览器里的多个标签页。
const OWNER_KEY = 'garden-treasure-owner:v1';
const STORAGE_KEY = 'garden-treasure:v1';
const REFILL_INTERVAL = 60 * 60 * 1000;
const LOOT = [
  ['liu-integrity', 5],
  ['liu-fried-rice', 5],
  ['panties', 5],
  ['lingerie', 5],
  ['jelly', 4],
  ['liu-peanut-cake', 4],
  ['liu-lamb-noodles', 4],
  ['soup', 3],
  ['amethyst', 3],
  ['old-coin', 3],
  ['liu-keyboard', 3],
  ['mahjong', 2],
  ['glass', 2],
  ['medal', 2],
  ['shell', 1],
  ['bone', 1],
  ['pebble', 1],
].map(([id, stars]) => ({ id, stars, ...TREASURE_COPY[id] }));
LOOT.push({ id: TREE_INGOT_ID, stars: 4, name: '元宝' });
const lootById = new Map(LOOT.map(item => [item.id, item]));

// 商店价格和可购买的商品以服务端返回的为准。

const SHOP = [
  { id: 'fireworks', glyph: '🎆' },
  { id: 'dogfood', glyph: '🦴' },
  { id: 'megaphone', glyph: '📣' },
  { id: 'microphone', glyph: '🎤' },
  { id: 'latiao', image: './shop-icons/weilong-latiao.webp' },
  { id: 'milk-tea', glyph: '🧋' },
  { id: 'luck-spray', glyph: '✨' },
  { id: 'sunset-battery', glyph: '🔋' },
  { id: 'crying-horse', glyph: '🐴' },
  { id: 'sigh-pinwheel', glyph: '🍃' },
  { id: 'flower-hack', glyph: '🌸' },
  { id: 'campfire', glyph: '🔥' },
  { id: 'hotpot', glyph: '🍲', placeOnFire: true },
  { id: 'mahjong-ticket', glyph: '🀄', opensMahjong: true },
  { id: 'shasha-match-ticket', glyph: '🍃', opensMatch: true },
  { id: 'shasha-call', glyph: '💬' },
  ...Object.keys(VASE_PRICES).map(id => ({ id, vase: true, note: `可插 ${VASE_CAPACITY} 枝` })),
].map(item => ({ ...item, ...SHOP_COPY[item.id] }));

const GIFT_GOODS = [
  { id: 'peach', name: GIFT_NAMES.peach, glyph: '🍑' },
  { id: 'ninja-ramen', name: GIFT_NAMES['ninja-ramen'], glyph: '🍜' },
];
const CATALOG_GOODS = [...GIFT_GOODS, ...SHOP];
const POUCH_GOODS = CATALOG_GOODS.filter(item => !item.placeOnFire);
const WARDROBE_GROUPS = [{ id: 'shasha', name: '沙沙' }, ...Object.entries(WARDROBE_COPY.pets).map(([id, name]) => ({ id, name }))];
const OUTFIT_STYLES = Object.entries(WARDROBE_COPY.styles).map(([id, name]) => ({ id, name }));

function goodsIcon(item, className = 'pouch-glyph') {
  const icon = document.createElement('span');
  icon.className = className;
  icon.setAttribute('aria-hidden', 'true');
  if (item.vase) {
    icon.append(vaseThumbnail(item.id));
  } else if (item.image) {
    icon.classList.add('goods-icon-art');
    icon.style.backgroundImage = `url('${item.image}')`;
  } else {
    const drawing = className === 'shop-icon' ? shopArt(item.id) : '';
    if (drawing) icon.innerHTML = drawing;
    else icon.textContent = item.glyph;
  }
  return icon;
}

export function mountTreasure(scene, isTreeAt, hooks = {}) {
  const meadow = document.querySelector('#dig-meadow');
  const shovel = document.querySelector('#shovel');
  const frame = scene.closest('.scene-frame');
  const christmasGift = scene.querySelector('#christmas-gift');
  const giftLabel = christmasGift.querySelector('span');
  const stockings = scene.querySelector('#christmas-stockings');
  const stockingLabel = stockings.querySelector('span');
  let stockingClock = 0;
  let stockingTimer;
  const treeDropButton = scene.querySelector('#tree-drop');
  let treeDropTimer;
  let visibleTreeDrop;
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
  const tabItems = document.querySelector('#treasure-tab-items');
  const tabPouch = document.querySelector('#treasure-tab-pouch');
  const tabShop = document.querySelector('#treasure-tab-shop');
  const panelItems = document.querySelector('#treasure-panel-items');
  const panelPouch = document.querySelector('#treasure-panel-pouch');
  const panelShop = document.querySelector('#treasure-panel-shop');
  const treasureBody = chest.querySelector('.treasure-body');
  const shopTabGoods = document.querySelector('#shop-tab-goods');
  const shopTabVases = document.querySelector('#shop-tab-vases');
  const shopTabClothes = document.querySelector('#shop-tab-clothes');
  const shopPanelGoods = document.querySelector('#shop-panel-goods');
  const shopPanelVases = document.querySelector('#shop-panel-vases');
  const vaseList = document.querySelector('#vase-list');
  const shopList = document.querySelector('#shop-list');
  const wardrobePanel = document.querySelector('#pet-wardrobe');
  const wardrobeStatus = document.querySelector('#wardrobe-status');
  const wardrobeStock = document.querySelector('#wardrobe-stock');
  const wardrobePets = document.querySelector('#wardrobe-pets');
  const pouch = document.querySelector('#item-pouch');
  const pouchToggle = document.querySelector('#pouch-toggle');
  const pouchPanel = document.querySelector('#pouch-panel');
  const pouchCount = document.querySelector('#pouch-count');
  const pouchItems = document.querySelector('#pouch-items');
  const pouchShop = document.querySelector('#pouch-shop');
  const pouchStatus = document.querySelector('#pouch-status');
  let ownerKey;
  let saved;
  let prices;
  let sellPrices;
  let treasureSets = [];
  let shopPrices;
  let skinShop;
  let receivedAt;
  let serverTime;
  let loading;
  let changing = false;
  let mahjongActive = false;
  let lastHotpotStatus;
  let lastSyncAt = 0;
  let syncFailures = 0;
  // 与 PG 的 5 分钟计费窗口对齐：窗口内刷几次都只算一次访问，间隔比窗口短没有意义。
  const SYNC_GAP = 300000;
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

  function accept(result, force = false) {
    if (!force && saved && result.treasure.revision < saved.revision) return;
    saved = result.treasure;
    prices = result.prices;
    sellPrices = result.sellPrices ?? sellPrices;
    treasureSets = result.treasureSets ?? treasureSets;
    shopPrices = result.shop ?? shopPrices;
    skinShop = result.skinShop ?? skinShop;
    if (typeof result.mahjongActive === 'boolean') mahjongActive = result.mahjongActive;
    receivedAt = performance.now();
    serverTime = result.serverTime;
    stockingClock = serverTime - Date.now();
    hooks.onServerTime?.(serverTime);
    renderChristmasGift();
    renderStockings();
    renderTreeDrop();
    storageWarning.hidden = true;
    render();
    hooks.onVisitor?.(result);
    hooks.onOutfits?.(saved.wardrobe?.equipped ?? {});
    if (saved.growth) hooks.onGrowth?.(saved.growth, serverTime, {
      revision: saved.revision, items: saved.items, outfits: saved.wardrobe?.equipped ?? {}, treasureSets,
    });
    hooks.onCampfire?.(saved.campfireUntil ?? 0, serverTime, saved.hotpotUntil ?? 0);
    hooks.onSurvival?.(saved, serverTime);
    hooks.onFarm?.(saved, serverTime);
    hooks.onEstate?.(saved, serverTime);
    hooks.onEntertainment?.(saved, serverTime);
    hooks.onFishing?.(saved, serverTime);
    // 首屏的庭院快照跟着宝箱同步一起回来，省掉一次独立的云函数调用（见 load() 的 withFeed）。
    if (result.feed) hooks.onFeed?.(result.feed);
  }

  function reportError(error) {
    if (error.snapshot?.treasure) accept(error.snapshot);
    storageWarning.textContent = error.message;
    storageWarning.hidden = false;
    if (!skinShop) wardrobeStatus.textContent = error.message;
  }

  function setFeedback(text = '', tone = '') {
    feedback.dataset.tone = tone;
    feedback.textContent = text;
  }

  function purchaseMessage(name, price) {
    return `已购买${name}，花费 ${price} 沙币。`;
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
      // 首屏只发这一个请求：宝箱同步顺带把庭院快照和弹幕带回来（withFeed）。
      // 拿到过 snapshot 之后的同步不再附带，避免每次挖宝都多读四张表。
      accept(await requestTreasure({ ownerKey, action: 'sync', legacy, withFeed: !saved, visitorHistory: 'paged' }), !saved);
      if (raw !== null) localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      reportError(error);
      // 宝箱同步失败（断网、老版本后端）时退回单独的庭院请求，别让首屏停在缓存上。
      hooks.onFeedFailed?.();
      return false;
    }
  }

  function sync() {
    // 用户主动打开宝箱/道具栏也是一次同步，别让紧接着的 focus 事件再发一次。
    lastSyncAt = Date.now();
    loading ??= load().finally(() => { loading = undefined; });
    return loading;
  }

  // 宝箱全院共用，别的设备刚动过就会撞版本：接住最新状态，再用新版本重试一次。
  async function send(action, item) {
    const operation = { ownerKey, action, item, visitorHistory: 'paged' };
    try {
      return await requestTreasure({ ...operation, revision: saved.revision });
    } catch (error) {
      if (error.snapshot?.code !== 'conflict' || !error.snapshot.treasure) throw error;
      if (action === 'growth' && item.confirm !== undefined) {
        error.message = '共用库存有变化，已同步，请重新查看并确认用料。';
        throw error;
      }
      accept(error.snapshot);
      return requestTreasure({ ...operation, revision: saved.revision });
    }
  }

  async function change(action, item, message = feedback) {
    if (changing || !saved) return;
    changing = true;
    try {
      const result = await send(action, item);
      accept(result);
      updates?.postMessage({ ownerKey, result });
      // 奖励只在发起操作的页面播报，其他标签页同步数值即可。
      if (result.growthEvent) hooks.onGrowthEvent?.(result.growthEvent);
      return result;
    } catch (error) {
      if (action === 'launch-fireworks' && error.snapshot?.treasure) accept(error.snapshot);
      else reportError(error);
      if (action === 'claim-tree-drop' && error.snapshot?.treasure) accept(error.snapshot);
      if (action === 'growth' || action === 'survival') hooks.onGrowthError?.(error.message);
      else if (action === 'dig' || action === 'launch-fireworks' || action.startsWith('claim-')) showCaption(error.message);
      else if (message === feedback) setFeedback(error.message);
      else message.textContent = error.message;
    } finally {
      changing = false;
    }
  }

  async function payForFireworks() {
    if (!saved && !await sync()) return showCaption(storageWarning.textContent);
    if (changing) return showCaption('等一下，宝箱正在更新');
    return Boolean(await change('launch-fireworks'));
  }

  function grow(item) {
    if (changing || !saved) return hooks.onGrowthError?.(changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。');
    return change('growth', item);
  }

  function survive(item) {
    if (changing || !saved) return hooks.onGrowthError?.(changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。');
    return change('survival', item);
  }

  function farm(item, status) {
    if (changing || !saved) {
      const message = changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。';
      if (status) status.textContent = message;
      return hooks.onGrowthError?.(message);
    }
    return change('farm', item, status ?? feedback);
  }

  function estate(item, status) {
    if (changing || !saved) {
      const message = changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。';
      if (status) status.textContent = message;
      return hooks.onGrowthError?.(message);
    }
    return change('estate', item, status ?? feedback);
  }

  function entertainment(item, status) {
    if (changing || !saved) {
      const message = changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。';
      if (status) status.textContent = message;
      return hooks.onGrowthError?.(message);
    }
    return change('entertainment', item, status ?? feedback);
  }

  function fishing(item, status) {
    if (changing || !saved) {
      const message = changing ? '宝箱正在更新，请稍后再试。' : '请先同步后院。';
      if (status) status.textContent = message;
      return hooks.onGrowthError?.(message);
    }
    return change('fishing', item, status ?? feedback);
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
    const doll = DOLL_BY_ID.get(id);
    if (doll) {
      element.style.setProperty('--sprite', `url('${doll.image}')`);
      element.style.setProperty('--sprite-size', 'contain');
    }
    if (id === TREE_INGOT_ID) {
      element.style.setProperty('--sprite', "url('./tree-ornaments/ingot.webp?v=1')");
      element.style.setProperty('--sprite-size', 'contain');
    }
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
    renderLoot();
    renderShop();
    renderWardrobe();
    renderPouch();
  }

  function lootRow(item) {
    const quantity = saved.items[item.id] ?? 0;
    const row = document.createElement('li');
    row.dataset.item = item.id;
    if (item.tier) row.dataset.tier = item.tier;
    row.classList.toggle('is-missing', !quantity);
    const details = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = item.name;
    const amount = document.createElement('small');
    amount.className = 'treasure-amount';
    amount.textContent = quantity ? `× ${quantity} · 单件 ${prices[item.id]} 沙币` : '未收集';
    details.append(name);
    row.append(icon(item.id, quantity ? item.stars : null), details);
    if (quantity) {
      details.append(starsNode(item.stars));
      if (item.caption) {
        const caption = document.createElement('small');
        caption.className = 'treasure-caption';
        caption.textContent = item.caption;
        details.append(caption);
      }
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'button hang treasure-sell';
      sell.dataset.sell = item.id;
      sell.textContent = '出售';
      sell.setAttribute('aria-label', `出售一件${item.name}，获得 ${prices[item.id]} 沙币`);
      sell.addEventListener('click', () => sellLoot('sell', item, sell));
      row.append(sell);
    }
    details.append(amount);
    return row;
  }

  function lootList(items) {
    const node = document.createElement('ul');
    node.className = 'treasure-items';
    node.append(...items.map(lootRow));
    return node;
  }

  function renderLoot() {
    const owned = LOOT.filter(item => saved.items[item.id]);
    const grouped = new Set();
    const groups = [];
    const dolls = DOLL_ITEMS.filter(item => saved.items[item.id]);
    if (dolls.length) {
      const group = document.createElement('section');
      group.className = 'treasure-set';
      group.dataset.set = 'dolls';
      const header = document.createElement('div');
      header.className = 'treasure-set-head';
      const title = document.createElement('h3');
      title.textContent = `娃娃机 · ${dolls.length} / ${DOLL_ITEMS.length} 款`;
      header.append(title);
      group.append(header, lootList(dolls));
      groups.push(group);
    }
    for (const set of treasureSets) {
      const items = set.items.map(id => lootById.get(id));
      if (items.some(item => !item)) continue;
      const counts = items.map(item => saved.items[item.id] ?? 0);
      const collected = counts.filter(Boolean).length;
      if (!collected) continue;
      for (const item of items) grouped.add(item.id);
      const complete = Math.min(...counts);
      const group = document.createElement('section');
      group.className = 'treasure-set';
      group.dataset.set = set.id;
      const header = document.createElement('div');
      header.className = 'treasure-set-head';
      const details = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = set.name;
      const progress = document.createElement('small');
      progress.textContent = set.price !== null && complete ? `已集齐 · 可卖 ${complete} 套` : `已收集 ${collected}/${items.length} 件`;
      details.append(title, progress);
      header.append(details);
      if (set.price !== null) {
        const sell = document.createElement('button');
        sell.type = 'button';
        sell.className = 'button hang treasure-set-sell';
        sell.dataset.sell = set.id;
        sell.disabled = !complete;
        sell.setAttribute('aria-label', `整套出售${set.name}，获得 ${set.price} 沙币`);
        const payout = document.createElement('small');
        payout.textContent = `${set.price} 沙币 / 套`;
        sell.append(complete ? '出售一套' : '未集齐', payout);
        sell.addEventListener('click', () => sellLoot('sell-set', set, sell));
        header.append(sell);
      }
      group.append(header, lootList(items));
      groups.push(group);
    }
    const ungrouped = owned.filter(item => !grouped.has(item.id));
    if (ungrouped.length) groups.push(lootList(ungrouped));

    // 我的道具与访客礼物（购买道具半价回收，访客礼物 10–100 沙币）
    const ownedGoods = POUCH_GOODS.filter(item => (saved.goods?.[item.id] ?? 0) > 0);
    if (ownedGoods.length) {
      const group = document.createElement('section');
      group.className = 'treasure-set';
      const head = document.createElement('div');
      head.className = 'treasure-set-head';
      const info = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = '道具与访客礼物';
      const small = document.createElement('small');
      small.textContent = '购买道具半价卖出 · 访客礼物均已定价';
      info.append(h3, small);
      head.append(info);
      const ul = document.createElement('ul');
      ul.className = 'treasure-items';
      for (const item of ownedGoods) {
        const qty = saved.goods[item.id];
        const unit = sellPrices?.goods?.[item.id] ?? 1;
        const li = document.createElement('li');
        const txt = document.createElement('span');
        const nm = document.createElement('strong');
        nm.textContent = item.name;
        const amt = document.createElement('small');
        amt.className = 'treasure-amount';
        amt.textContent = `持有 × ${qty} · 单价 ${unit} 沙币`;
        txt.append(nm, amt);
        const sell = document.createElement('button');
        sell.type = 'button';
        sell.className = 'button hang treasure-sell';
        sell.textContent = `卖 +${unit}`;
        sell.addEventListener('click', () => sellLoot('sell-good', item, sell));
        li.append(goodsIcon(item, 'pouch-glyph'), txt, sell);
        ul.append(li);
      }
      group.append(head, ul);
      groups.push(group);
    }

    // 材料、矿石、锭、装备、家具等全部可卖出
    const matEntries = [
      ...Object.entries(saved.growth?.materials ?? {}),
      ...Object.entries(saved.growth?.survival?.inventory ?? {}),
    ].filter(([, qty]) => qty > 0);
    if (matEntries.length) {
      const group = document.createElement('section');
      group.className = 'treasure-set';
      const head = document.createElement('div');
      head.className = 'treasure-set-head';
      const info = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = '材料、矿石与合成产物';
      const small = document.createElement('small');
      small.textContent = '全部资源与装备都可单件卖出';
      info.append(h3, small);
      head.append(info);
      const ul = document.createElement('ul');
      ul.className = 'treasure-items';
      for (const [id, qty] of matEntries) {
        const name = SURVIVAL_ITEMS[id]?.name ?? MATERIALS[id] ?? id;
        const unit = sellPrices?.materials?.[id] ?? SURVIVAL_ITEMS[id]?.price ?? BASE_MATERIAL_PRICES[id] ?? 2;
        const glyph = SURVIVAL_ITEMS[id]?.glyph ?? '📦';
        const li = document.createElement('li');
        const iconEl = document.createElement('span');
        iconEl.className = 'pouch-glyph';
        iconEl.textContent = glyph;
        const txt = document.createElement('span');
        const nm = document.createElement('strong');
        nm.textContent = name;
        const amt = document.createElement('small');
        amt.className = 'treasure-amount';
        amt.textContent = `持有 × ${qty} · 单价 ${unit} 沙币`;
        txt.append(nm, amt);
        const sell = document.createElement('button');
        sell.type = 'button';
        sell.className = 'button hang treasure-sell';
        sell.textContent = `卖 +${unit}`;
        sell.addEventListener('click', () => sellLoot('sell-material', { id, name }, sell));
        li.append(iconEl, txt, sell);
        ul.append(li);
      }
      group.append(head, ul);
      groups.push(group);
    }

    list.replaceChildren(...groups);
    empty.hidden = groups.length !== 0;
  }

  function renderWardrobe() {
    wardrobeStatus.hidden = Boolean(skinShop);
    wardrobeStock.hidden = !skinShop;
    if (!skinShop) wardrobeStatus.textContent = '暂时无法读取装扮。';
    if (!skinShop) return;
    const { owned = [], equipped = {} } = saved.wardrobe ?? {};
    const focused = wardrobePets.contains(document.activeElement) ? document.activeElement.dataset.skin : null;
    const groups = WARDROBE_GROUPS.filter(pet => OUTFIT_STYLES.some(style => Number.isSafeInteger(skinShop[`${pet.id}-${style.id}`]?.price))).map(pet => {
      const group = document.createElement('section');
      const header = document.createElement('div');
      header.className = 'wardrobe-pet-heading';
      const title = document.createElement('h3');
      title.textContent = pet.name;
      const original = createWardrobeButton(`${pet.id}-default`, equipped[pet.id] ? '换回原样' : '原样', `给${pet.name}换回原样`, !equipped[pet.id]);
      original.addEventListener('click', () => changeOutfit(original, 'equip-skin', `${pet.name}换回原样啦。`));
      header.append(title, original);
      const cards = document.createElement('ul');
      cards.className = 'wardrobe-grid';
      for (const style of OUTFIT_STYLES) {
        const id = `${pet.id}-${style.id}`;
        const price = skinShop[id]?.price;
        if (!Number.isSafeInteger(price)) continue;
        const wearing = equipped[pet.id] === id;
        const purchased = owned.includes(id);
        const card = document.createElement('li');
        const image = document.createElement('img');
        image.src = pet.id === 'shasha' ? shashaImage('preview', id) : `./pet-skins/${id}.webp`;
        image.alt = `${pet.name}穿${style.name}`;
        image.loading = 'lazy';
        const name = document.createElement('strong');
        name.textContent = style.name;
        const label = wearing ? '穿着中' : purchased ? '换上' : `${price} 沙币`;
        const actionName = wearing ? `${pet.name}穿着${style.name}` : purchased ? `给${pet.name}换上${style.name}` : `花 ${price} 沙币买${pet.name}的${style.name}`;
        const button = createWardrobeButton(id, label, actionName, wearing || (!purchased && saved.coins < price));
        button.classList.add(purchased ? 'shop-use' : 'shop-buy');
        const message = purchased ? `${pet.name}已换上${style.name}。` : `${purchaseMessage(`${pet.name}的${style.name}`, price)}已自动穿上。`;
        button.addEventListener('click', () => changeOutfit(button, purchased ? 'equip-skin' : 'buy-skin', message));
        card.append(image, name, button);
        cards.append(card);
      }
      group.append(header, cards);
      return group;
    });
    const treeGroup = document.createElement('section');
    const treeHeader = document.createElement('div');
    treeHeader.className = 'wardrobe-pet-heading';
    const treeTitle = document.createElement('h3');
    treeTitle.textContent = '院中树木';
    const treeDefault = createWardrobeButton('tree-default', equipped.tree ? '换回银杏' : '银杏使用中', '换回银杏树', !equipped.tree);
    treeDefault.addEventListener('click', () => changeOutfit(treeDefault, 'equip-skin', '已换回银杏树。'));
    treeHeader.append(treeTitle, treeDefault);
    const treeCards = document.createElement('ul');
    treeCards.className = 'wardrobe-grid';
    for (const { id, title, name: treeName, icon: glyph, ornament } of [
      { id: 'tree-golden-apple', title: '金苹果树 · 四季金果', name: '金苹果树' },
      { id: 'tree-maple', title: '枫树 · 秋日红叶', name: '枫树', icon: '🍁' },
      { id: 'tree-cherry', title: '樱花树 · 粉樱飘落', name: '樱花树', icon: '🌸' },
      { id: 'tree-money', title: '元宝树', name: '元宝树', ornament: 'ingot' },
      { id: 'tree-gold', title: '金钱树', name: '金钱树', ornament: 'coin' },
      { id: 'tree-ginseng', title: '人参果树 · 秋日仙果', name: '人参果树', ornament: 'ginseng' },
    ]) {
      const price = skinShop[id]?.price;
      if (!Number.isSafeInteger(price)) continue;
      const wearing = equipped.tree === id;
      const purchased = owned.includes(id);
      const card = document.createElement('li');
      const icon = document.createElement('span');
      icon.className = 'wardrobe-tree-icon';
      icon.setAttribute('aria-hidden', 'true');
      if (id === 'tree-golden-apple') {
        const preview = document.createElement('canvas');
        preview.width = preview.height = 240;
        paintGoldenApple(preview.getContext('2d'), 120, 131, 108, -.1);
        icon.append(preview);
      } else if (ornament) {
        const preview = document.createElement('img');
        preview.src = `./tree-ornaments/${ornament}.webp?v=1`;
        preview.alt = '';
        preview.loading = 'lazy';
        icon.append(preview);
      } else {
        icon.textContent = glyph;
      }
      const name = document.createElement('strong');
      name.textContent = title;
      const actionName = wearing ? `${treeName}使用中` : purchased ? `换上${treeName}` : `花 ${price} 沙币购买${treeName}`;
      const button = createWardrobeButton(id, wearing ? '使用中' : purchased ? '换上' : `${price} 沙币`, actionName, wearing || (!purchased && saved.coins < price));
      button.classList.add(purchased ? 'shop-use' : 'shop-buy');
      button.addEventListener('click', () => changeOutfit(button, purchased ? 'equip-skin' : 'buy-skin', purchased ? `已换上${treeName}。` : purchaseMessage(`${treeName}装扮`, price) + '已自动换上。'));
      card.append(icon, name, button);
      treeCards.append(card);
    }
    treeGroup.append(treeHeader, treeCards);
    wardrobePets.replaceChildren(...groups, treeGroup);
    if (focused && chest.open && !wardrobePanel.hidden && !panelShop.hidden) {
      (wardrobePets.querySelector(`[data-skin="${focused}"]:not(:disabled)`) ?? shopTabClothes).focus({ preventScroll: true });
    }
  }

  function createWardrobeButton(id, label, accessibleName, disabled) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button hang wardrobe-action';
    button.dataset.skin = id;
    button.textContent = label;
    button.setAttribute('aria-label', accessibleName);
    button.disabled = disabled;
    return button;
  }

  async function changeOutfit(button, action, message) {
    if (changing) return;
    const returnFocus = button === document.activeElement;
    setFeedback();
    button.disabled = true;
    const result = await change(action, button.dataset.skin);
    if (result) {
      setFeedback(message, action === 'buy-skin' ? 'purchase' : '');
      if (returnFocus && chest.open && !wardrobePanel.hidden && !panelShop.hidden) shopTabClothes.focus({ preventScroll: true });
    } else if (button.isConnected) {
      button.disabled = false;
      if (returnFocus) button.focus({ preventScroll: true });
    }
  }

  const priceOf = item => shopPrices?.[item.id];

  const mahjongLive = () => mahjongActive || Boolean(hooks.hasActiveMahjong?.());

  function useButton(item, owned, message) {
    const resuming = Boolean(item.opensMahjong && mahjongLive() && owned === 0);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button hang shop-use';
    button.textContent = resuming ? '继续牌局' : '使用';
    button.disabled = owned === 0 && !resuming;
    button.setAttribute('aria-label', resuming ? '继续进行中的花开半夏麻将局' : `使用一份${item.name}`);
    if (item.vase) {
      button.textContent = '插花';
      button.setAttribute('aria-label', `用${item.name}插花`);
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'vase-dialog');
    }
    if (item.opensMatch) {
      // 开局就扣券，余票为零时也要能从入场券回到已有的游戏。
      button.textContent = '进入大厅';
      button.disabled = false;
      button.setAttribute('aria-label', '进入沙沙消消乐大厅');
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'shasha-match');
    }
    button.addEventListener('click', () => useOne(item, button, message));
    return button;
  }

  function renderShop() {
    const goods = saved.goods ?? {};
    lastHotpotStatus = hotpotStatus();
    const rows = [];
    const vases = [];
    for (const item of SHOP) {
      if (!Number.isSafeInteger(priceOf(item))) continue;
      const owned = goods[item.id] ?? 0;
      const price = priceOf(item);
      const row = document.createElement('li');
      row.dataset.shop = item.id;

      const art = goodsIcon(item, 'shop-icon');

      const details = document.createElement('span');
      details.className = 'shop-details';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const caption = document.createElement('small');
      caption.className = 'shop-caption';
      caption.textContent = item.caption;
      const ownedNode = document.createElement('small');
      ownedNode.className = 'shop-owned';
      ownedNode.textContent = item.placeOnFire ? {
        cold: '要先点燃火堆', ready: '买下就架到火堆上', serving: '已架好 · 点院里的火锅开饭',
      }[lastHotpotStatus] : `持有 × ${owned} · ${item.note}`;
      details.append(name, caption, ownedNode);

      const actions = document.createElement('span');
      actions.className = 'shop-actions';
      const buy = document.createElement('button');
      buy.type = 'button';
      buy.className = 'button hang shop-buy';
      buy.textContent = `${price} 沙币`;
      buy.disabled = saved.coins < price || (item.placeOnFire && lastHotpotStatus !== 'ready');
      buy.setAttribute('aria-label', `花 ${price} 沙币买一${item.vase ? '只' : '份'}${item.name}`);
      buy.addEventListener('click', () => buyOne(item, buy));
      actions.append(buy);
      if (!item.placeOnFire) actions.append(useButton(item, owned, feedback));

      row.append(art, details, actions);
      (item.vase ? vases : rows).push(row);
    }
    shopList.replaceChildren(...rows);
    vaseList.replaceChildren(...vases);
  }

  function hotpotStatus() {
    const now = serverTime + performance.now() - receivedAt;
    if (!(saved?.campfireUntil > now)) return 'cold';
    return saved.hotpotUntil > now ? 'serving' : 'ready';
  }

  function renderPouch() {
    const focusedItem = pouchItems.contains(document.activeElement)
      ? document.activeElement.closest('[data-shop]')?.dataset.shop : null;
    const goods = saved.goods ?? {};
    const isMahjongLive = mahjongLive();
    const owned = POUCH_GOODS.filter(item => goods[item.id] > 0 || (item.opensMahjong && isMahjongLive));
    const total = owned.reduce((count, item) => count + (goods[item.id] ?? 0), 0);
    const hasEntries = owned.length > 0;
    pouchCount.textContent = total > 99 ? '99+' : total ? String(total) : '局';
    pouchCount.hidden = !hasEntries;
    pouchShop.hidden = hasEntries;
    pouchStatus.textContent = hasEntries ? '' : '买来的道具和访客赠礼会放在这里。';
    pouchItems.replaceChildren(...owned.map(item => {
      const count = goods[item.id] ?? 0;
      const row = document.createElement('li');
      row.dataset.shop = item.id;
      const icon = goodsIcon(item);
      const details = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = item.name;
      const quantity = document.createElement('small');
      quantity.textContent = item.opensMahjong && isMahjongLive
        ? (count ? `持有 × ${count} · 牌局进行中` : '牌局进行中')
        : `持有 × ${count}`;
      details.append(name, quantity);
      const actWrap = document.createElement('span');
      actWrap.className = 'pouch-actions';
      actWrap.append(useButton(item, count, pouchStatus));
      if (count > 0 && sellPrices?.goods?.[item.id]) {
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'button hang pouch-sell';
        sellBtn.textContent = `卖+${sellPrices.goods[item.id]}`;
        sellBtn.setAttribute('aria-label', `卖出1份${item.name}获得${sellPrices.goods[item.id]}沙币`);
        sellBtn.addEventListener('click', () => sellLoot('sell-good', item, sellBtn));
        actWrap.append(sellBtn);
      }
      row.append(icon, details, actWrap);
      return row;
    }));
    if (focusedItem && chest.open && !panelPouch.hidden) {
      (pouchItems.querySelector(`[data-shop="${focusedItem}"] button`) ?? tabPouch).focus({ preventScroll: true });
    }
  }

  function setPouchOpen(expanded) {
    pouchToggle.setAttribute('aria-expanded', String(expanded));
    pouchPanel.hidden = !expanded;
  }

  function focusShop(id, which) {
    const target = panelShop.querySelector(`[data-shop="${id}"] .shop-${which}`);
    if (target && !target.disabled) target.focus();
  }

  async function buyOne(item, button) {
    const returnFocus = button === document.activeElement;
    if (changing) return;
    setFeedback();
    button.disabled = true;
    const result = await change('buy', item.id);
    if (result) {
      const placement = item.placeOnFire ? '已架在火堆上，回院点火锅开饭。' : '';
      setFeedback(purchaseMessage(item.name, priceOf(item)) + placement, 'purchase');
      if (returnFocus) focusShop(item.id, item.vase ? 'use' : 'buy');
    } else {
      button.disabled = false;
    }
  }

  async function useOne(item, button, message) {
    if (changing) return;
    const returnFocus = button === document.activeElement;
    const fromPouch = message === pouchStatus;
    if (item.vase) {
      hooks.openVase({ vase: item.id, leave: () => chest.close() });
      return;
    }
    if (item.opensMatch) {
      message.textContent = '';
      const opened = await hooks.openShashaMatch?.(fromPouch ? (open ?? pouchToggle) : shopTabGoods, () => {
        if (chest.open) chest.close();
      });
      if (opened === false) message.textContent = '暂时打不开沙沙消消乐，请重试。';
      return;
    }
    if (item.opensMahjong) {
      setPouchOpen(false);
      if (chest.open) chest.close();
      hooks.openMahjong?.({ useTicket: (saved?.goods?.[item.id] ?? 0) > 0, returnFocus: returnFocus ? (open ?? pouchToggle) : null });
      return;
    }
    if (fromPouch) message.textContent = `正在使用${item.name}…`;
    else setFeedback(`正在使用${item.name}…`);
    button.disabled = true;
    if (item.id === 'fireworks') {
      // 详情和道具栏共用演出锁，播放模块加载成功后才消耗已购买的一份烟花。
      const played = await hooks.launchFireworks(async () => {
        if (!await change('use', item.id, message)) return false;
        if (chest.open) chest.close();
        return true;
      }, message);
      if (!played) button.disabled = false;
      return;
    }
    const result = await change('use', item.id, message);
    if (!result) {
      button.disabled = false;
      if (returnFocus && fromPouch && chest.open && !panelPouch.hidden) {
        (pouchItems.querySelector(`[data-shop="${item.id}"] button`) ?? tabPouch).focus({ preventScroll: true });
      }
      return;
    }
    const surfaceOpen = chest.open;
    setPouchOpen(false);
    if (chest.open) chest.close();
    if (returnFocus && surfaceOpen) (open ?? pouchToggle)?.focus({ preventScroll: true });
    hooks.useItem?.(result.used ?? item.id, showCaption, { message: result.growthEvent?.message });
  }

  async function sellLoot(action, item, button) {
    if (changing) return;
    const returnFocus = button === document.activeElement;
    setFeedback();
    button.disabled = true;
    const sold = await change(action, item.id);
    if (button.isConnected) button.disabled = false;
    if (sold) {
      const msg = `已出售${action === 'sell-set' ? '一套' : '一件'}${item.name}，获得 ${sold.soldFor ?? prices[item.id] ?? 0} 沙币。`;
      setFeedback(msg);
      if (chest.open && !panelPouch.hidden) pouchStatus.textContent = msg;
    }
    if (returnFocus && chest.open && !panelItems.hidden) {
      (list.querySelector(`[data-sell="${item.id}"]:not(:disabled)`) ?? list.querySelector('button:not(:disabled)') ?? close).focus();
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

  function renderStockings() {
    clearTimeout(stockingTimer);
    const now = Date.now() + stockingClock;
    const due = saved?.stockingDue;
    const count = stockingCount(due, now);
    stockings.hidden = !count;
    if (!Number.isSafeInteger(due) || seasonIndex(now) !== 0 || document.hidden) return;
    if (count) {
      stockingLabel.textContent = count > 1 ? `×${count}` : '拆开';
      stockings.setAttribute('aria-label', `有 ${count} 双圣诞袜，打开一双获得 ${STOCKING_REWARD} 沙币`);
    }
    const wait = due + count * STOCKING_INTERVAL - winterTime(now);
    stockingTimer = setTimeout(renderStockings, wait + 20);
  }

  function renderTreeDrop() {
    clearTimeout(treeDropTimer);
    const tree = saved?.wardrobe?.equipped?.tree;
    const kind = TREE_DROP_KINDS[tree];
    const now = Date.now() + stockingClock;
    const { at, nextAt } = treeDropWindow(now);
    const showing = kind && prices?.[TREE_INGOT_ID] === TREE_INGOT_PRICE && !document.hidden;
    const available = showing && at !== null && at >= (saved.treeDropFrom ?? 0) && at > (saved.treeDropClaimed ?? 0);
    treeDropButton.hidden = !available;
    if (available && (visibleTreeDrop?.at !== at || visibleTreeDrop.kind !== kind)) {
      visibleTreeDrop = { at, kind };
      treeDropButton.dataset.kind = kind;
      treeDropButton.dataset.side = Math.floor(at / REFILL_INTERVAL) % 2 ? 'left' : 'right';
      const name = kind === 'coin' ? '金钱' : '元宝';
      treeDropButton.setAttribute('aria-label', `捡起${name}`);
      treeDropButton.title = `捡起${name}`;
      const falling = now - at < 2400;
      if (falling) {
        const art = scene.querySelector('#tree-art').getBoundingClientRect();
        const ground = treeDropButton.getBoundingClientRect();
        treeDropButton.style.setProperty('--drop-from-x', `${art.left + art.width / 2 - ground.left - ground.width / 2}px`);
        treeDropButton.style.setProperty('--drop-from-y', `${art.top + art.height * .55 - ground.top - ground.height / 2}px`);
      }
      treeDropButton.classList.toggle('is-falling', falling);
    }
    if (!available) visibleTreeDrop = null;
    if (showing) treeDropTimer = setTimeout(renderTreeDrop, nextAt - now + 20);
  }

  document.addEventListener('visibilitychange', renderTreeDrop);
  treeDropButton.addEventListener('click', async () => {
    if (!visibleTreeDrop || changing) return;
    const rect = treeDropButton.getBoundingClientRect();
    treeDropButton.disabled = true;
    try {
      const result = await change('claim-tree-drop', visibleTreeDrop);
      if (!result?.treeDrop) return;
      hooks.onPickup?.(rect);
      if (result.treeDrop.kind === 'coin') {
        showCaption(`捡到 ${result.treeDrop.coins} 沙币！`, `宝箱现有 ${result.treasure.coins} 沙币`);
      } else {
        showCaption('捡到一只元宝！', `已放入宝箱，出售可得 ${TREE_INGOT_PRICE} 沙币。`, lootById.get(TREE_INGOT_ID));
      }
    } finally {
      treeDropButton.disabled = false;
    }
  });

  function renderChristmasGift() {
    const day = frame.dataset.christmas;
    const hidden = !day || !saved;
    if (christmasGift.hidden !== hidden) christmasGift.hidden = hidden;
    if (hidden) return;
    const opened = saved.christmasGift?.day === day;
    christmasGift.disabled = opened;
    christmasGift.classList.toggle('is-open', opened);
    giftLabel.textContent = opened ? `+${saved.christmasGift.coins} 沙币` : '拆开';
    christmasGift.setAttribute('aria-label', opened
      ? `今日圣诞礼盒已拆开，获得 ${saved.christmasGift.coins} 沙币`
      : '拆开圣诞礼盒，领取随机沙币');
  }

  // 平安夜跨到圣诞节时沿用布景的零点计时，等实际拆盒时才请求服务端。
  new MutationObserver(renderChristmasGift).observe(frame, { attributes: true, attributeFilter: ['data-christmas'] });
  christmasGift.addEventListener('click', async () => {
    const day = frame.dataset.christmas;
    if (!day || saved?.christmasGift?.day === day) return;
    if (changing || !saved) return showCaption('等一下，宝箱正在更新');
    const rect = christmasGift.getBoundingClientRect();
    christmasGift.disabled = true;
    try {
      const result = await change('claim-christmas-gift', day);
      if (!result) return;
      hooks.onPickup?.(rect);
      showCaption(`拆开圣诞礼盒，获得 ${result.treasure.christmasGift.coins} 沙币！`, `宝箱现有 ${result.treasure.coins} 沙币`);
    } finally {
      renderChristmasGift();
    }
  });

  // 新袜子生成或换季时只更新本地，领奖才请求宝箱。
  new MutationObserver(renderStockings).observe(scene, { attributes: true, attributeFilter: ['data-season'] });
  document.addEventListener('visibilitychange', renderStockings);
  stockings.addEventListener('click', async () => {
    if (changing || !saved) return showCaption('等一下，宝箱正在更新');
    const now = Date.now() + stockingClock;
    if (!stockingCount(saved.stockingDue, now)) {
      renderStockings();
      showCaption('圣诞袜还在准备中', `冬天每 12 小时挂上一双，每双有 ${STOCKING_REWARD} 沙币。`);
      return;
    }
    // 领完最后一双后按钮会隐藏，先记住星光的位置。
    const rect = stockings.getBoundingClientRect();
    stockings.disabled = true;
    try {
      const result = await change('claim-stocking', saved.stockingDue);
      if (!result) return;
      hooks.onPickup?.(rect);
      showCaption(`圣诞袜里有 ${STOCKING_REWARD} 沙币！`, `宝箱现有 ${result.treasure.coins} 沙币`);
    } finally {
      stockings.disabled = false;
    }
  });

  async function claimVisitor(slot) {
    if (changing) {
      showCaption('等一下，宝箱正在更新');
      return false;
    }
    const result = await change('claim-visitor', slot);
    if (!result?.claimed) return false;
    const { id, collection } = result.claimed;
    const item = (collection === 'items' ? LOOT : GIFT_GOODS).find(entry => entry.id === id);
    showCaption(`收到了${item.name}`, collection === 'items' ? '已放进「我的宝物」' : '已放进右上角「道具」', item.stars ? item : null);
    return true;
  }

  function previewItem(id) {
    const item = LOOT.find(entry => entry.id === id);
    if (item) showCaption(`预览：${item.name}`, item.caption, item);
    else if (id === 'mahjong-ticket') showCaption('预览：花开半夏入场券', '在小卖部购买后使用，即可进入花开半夏麻将模式');
    else if (id === 'shasha-match-ticket') showCaption('预览：沙沙消消乐入场券', '在大厅确认后，陪沙沙找一轮风铃挂件。');
    else if (isVase(id)) showCaption(SHOP_COPY[id].name, SHOP_COPY[id].caption);
    else if (CATALOG_GOODS.some(entry => entry.id === id)) hooks.useItem?.(id, showCaption, { preview: true });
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
    if (!item) return;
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
    if (!active || event.target.closest('button, a, .pet, .debug-panel, .time-switch, .item-pouch')) return;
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

  // 键盘挖宝避开两侧围栏，把铲子落在石径旁的草地上。
  scene.addEventListener('keydown', event => {
    if (!active || event.target !== scene || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    const box = scene.getBoundingClientRect();
    dig(box.left + box.width * .54, box.top + box.height * .79);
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
  const chestTabs = [
    ['items', tabItems, panelItems],
    ['pouch', tabPouch, panelPouch],
    ['shop', tabShop, panelShop],
  ];
  function selectTab(target) {
    const key = target === true ? 'shop' : target === false ? 'items' : (chestTabs.some(([k]) => k === target) ? target : 'items');
    for (const [k, tab, panel] of chestTabs) {
      const selected = k === key;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.hidden = !selected;
    }
    treasureBody.scrollTop = 0;
    setFeedback();
  }

  const shopCategories = [[shopTabGoods, shopPanelGoods], [shopTabVases, shopPanelVases], [shopTabClothes, wardrobePanel]];
  function selectCategory(selected) {
    for (const [tab, panel] of shopCategories) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    }
    treasureBody.scrollTop = 0;
    setFeedback();
  }
  for (const [index, [tab]] of shopCategories.entries()) {
    tab.addEventListener('click', () => selectCategory(tab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const count = shopCategories.length;
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count;
      const [next] = shopCategories[nextIndex];
      selectCategory(next);
      next.focus();
    });
  }
  chestTabs.forEach(([key, tab], idx) => {
    tab.addEventListener('click', () => selectTab(key));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIdx = event.key === 'Home' ? 0
        : event.key === 'End' ? chestTabs.length - 1
          : (idx + (event.key === 'ArrowRight' ? 1 : -1) + chestTabs.length) % chestTabs.length;
      const [nextKey, nextTab] = chestTabs[nextIdx];
      selectTab(nextKey);
      nextTab.focus();
    });
  });

  open?.addEventListener('click', () => {
    setActive(false);
    setPouchOpen(false);
    setFeedback();
    chest.showModal();
    sync();
  });
  close.addEventListener('click', () => chest.close());
  pouchToggle.addEventListener('click', () => {
    const expanded = pouchPanel.hidden;
    setPouchOpen(expanded);
    if (expanded && active) setActive(false);
  });
  pouchShop.addEventListener('click', () => {
    selectTab('shop');
    tabShop.focus();
  });
  pouch.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || pouchPanel.hidden) return;
    event.stopPropagation();
    setPouchOpen(false);
    pouchToggle.focus();
  });
  document.addEventListener('click', event => {
    if (!pouchPanel.contains(event.target) && !pouchToggle.contains(event.target)) setPouchOpen(false);
  });
  // 云函数 V2 按实例存活时长计费：自动触发要节流，也不再定时轮询。
  // 别的设备改过的数据，在「打开宝箱/道具栏」「切回窗口」「自己写操作」时都会对表。
  function syncThrottled() {
    const now = Date.now();
    if (now - lastSyncAt < SYNC_GAP) return Promise.resolve(true);
    lastSyncAt = now;
    return sync().then(ok => {
      if (ok) {
        syncFailures = 0;
      } else {
        // 失败时才允许提前重试，且按 30/60/120/240 秒退避，别把断网变成请求风暴。
        syncFailures += 1;
        lastSyncAt = now - SYNC_GAP + Math.min(30000 * 2 ** (syncFailures - 1), 240000);
      }
      return ok;
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (hooks.onGrowth || chest.open || active || !pouchPanel.hidden)) syncThrottled();
  });
  // 切回窗口时对一次表：别的电脑挖到的、卖掉的，这边也能跟上。
  window.addEventListener('focus', () => {
    if (hooks.onGrowth || chest.open || active || !pouchPanel.hidden) syncThrottled();
  });
  // 只刷本地计时文案，不发请求。
  setInterval(() => {
    if (document.hidden) return;
    renderQuota();
    if (saved && hotpotStatus() !== lastHotpotStatus) renderShop();
  }, 15000);
  async function openShop(itemId) {
    setActive(false);
    setPouchOpen(false);
    setFeedback();
    if (!chest.open) chest.showModal();
    selectTab(true);
    const category = itemId === 'vases' || isVase(itemId) ? shopTabVases : shopTabGoods;
    selectCategory(category);
    category.focus({ preventScroll: true });
    await sync();
    if (!itemId || itemId === 'vases' || !chest.open || document.activeElement !== category) return;
    const buy = panelShop.querySelector(`[data-shop="${itemId}"] .shop-buy`);
    if (buy) {
      buy.closest('li').scrollIntoView({ block: 'nearest' });
      focusShop(itemId, 'buy');
    }
  }

  function refreshMahjong() {
    if (!saved) return;
    // 结算/重开后本地牌局已清，但快照里的 mahjongActive 还是开局的旧值，
    // 不清掉的话「继续牌局」会一直留在小卖部和道具栏里。
    if (hooks.hasActiveMahjong?.() === false) mahjongActive = false;
    renderShop();
    renderPouch();
  }

  function putAwayTools() {
    if (active) setActive(false);
    setPouchOpen(false);
  }

  async function openPouch() {
    setActive(false);
    setPouchOpen(false);
    setFeedback();
    if (!chest.open) chest.showModal();
    selectTab('pouch');
    tabPouch.focus({ preventScroll: true });
    if (!saved) pouchStatus.textContent = '正在查看道具…';
    if (!await sync() && chest.open && !panelPouch.hidden) pouchStatus.textContent = storageWarning.textContent;
  }

  // 心愿只定位到道具，仍由玩家在原来的使用按钮上确认消耗。
  async function findGood(id) {
    await openPouch();
    if (!chest.open || panelPouch.hidden) return;
    const target = pouchItems.querySelector(`[data-shop="${id}"] button`);
    if (!target) pouchStatus.textContent = '这份道具已经用完了，回去看看今天的心愿吧。';
    (target ?? tabPouch).focus();
  }

  syncThrottled();
  return { sync, syncThrottled, grow, survive, farm, estate, entertainment, fishing, putAwayTools, payForFireworks, openPouch, findGood, claimVisitor, previewItem, showCaption, openShop, refreshMahjong, applySnapshot: accept, catalog: { goods: CATALOG_GOODS, loot: LOOT, treasureIcon: icon, goodsIcon } };
}
