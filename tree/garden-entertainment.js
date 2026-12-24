import {
  GOURMET_COST, GOURMET_LIMIT, GOURMET_TIERS, ITEM_BOX_COST, ITEM_BOX_POOL, POCKET_COST, POCKET_ITEMS,
  SCRATCH_COST, WHEEL_COST, WHEEL_DISH_COPY, WHEEL_MAX_SPINS, WHEEL_ROTATE_MS, wheelItems, wheelSlot,
} from './entertainment-rules.mjs?v=1.2.0';
import {
  MERCHANT_ROTATE_MS, WHEEL_COST as ESTATE_WHEEL_COST, WHEEL_REFRESH_COST, WHEEL_ROTATE_MS as ESTATE_WHEEL_ROTATE_MS,
  merchantOffers, merchantSlot, wheelPrizes, wheelSlot as estateWheelSlot,
} from './estate-rules.mjs?v=1.0.2';
import { TREASURE_COPY } from './garden-copy.mjs?v=1.7.2';

const TABS = ['wheel', 'gourmet', 'pocket', 'scratch', 'itembox', 'wish', 'doll'];

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function btn(text, onClick, cls = 'growth-action') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 60) return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
  return `${s}秒`;
}

export function createEntertainment(scene, hooks) {
  const { treasure } = hooks;
  const dialog = document.getElementById('entertainment-dialog');
  const body = document.getElementById('entertainment-body');
  const status = document.getElementById('entertainment-status');
  const coinsNode = document.getElementById('entertainment-coins');
  const tabs = [...document.querySelectorAll('[data-ent-tab]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let snapshot = null;
  let clockOffset = 0;
  let tab = 'wheel';
  let busy = false;
  let spinning = false;
  let wishSpinning = false;
  let estateWheelResult = null;
  let scratching = false;
  let wheelRotation = 0;
  let lastWheel = null;
  let lastPocket = null;
  let lastGourmetId = null;
  let scratchTicket = null;
  let lastItemBox = null;
  let timer;

  const now = () => Date.now() + clockOffset;
  const coins = () => snapshot?.coins ?? 0;
  const funState = () => snapshot?.growth?.entertainment;

  async function run(payload) {
    if (busy || !snapshot) return null;
    busy = true;
    try {
      const res = await treasure().entertainment(payload, status);
      if (res?.growthEvent?.message && status) status.textContent = res.growthEvent.message;
      return res;
    } finally {
      busy = false;
    }
  }

  function updateTabs() {
    for (const node of tabs) {
      const active = node.dataset.entTab === tab;
      node.setAttribute('aria-selected', String(active));
      node.tabIndex = active ? 0 : -1;
    }
  }

  function selectTab(next) {
    tab = TABS.includes(next) ? next : 'wheel';
    if (status) status.textContent = '';
    if (dialog?.open) render();
  }

  function render(preserveScroll = false) {
    if (!body) return;
    updateTabs();
    if (coinsNode) coinsNode.textContent = String(coins());
    dialog?.classList.toggle('is-doll', tab === 'doll');
    // 娃娃机在 iframe 里运行，快照同步时不能重建 iframe，否则会打断抓取动画。
    if (tab === 'doll') {
      if (!body.querySelector('.ent-doll-frame')) {
        body.replaceChildren();
        renderDoll();
      }
      return;
    }
    const scrollTop = body.scrollTop;
    const state = funState();
    body.replaceChildren();
    if (!state) {
      body.append(el('p', 'growth-hint', '正在整理娱乐项目，请稍候…'));
      return;
    }
    const t = now();
    if (tab === 'wheel') renderWheel(state, t);
    else if (tab === 'gourmet') renderGourmet(state, t);
    else if (tab === 'pocket') renderPocket(state, t);
    else if (tab === 'scratch') renderScratch(state, t);
    else if (tab === 'itembox') renderItemBox(state, t);
    else renderWish(state, t);
    updateCountdowns(t);
    if (preserveScroll) body.scrollTop = scrollTop;
  }

  // ---------- 大转盘 ----------
  function renderWheel(state, t) {
    const slot = wheelSlot(t);
    const items = wheelItems(slot);
    const nextAt = (slot + 1) * WHEEL_ROTATE_MS;
    const used = state.wheel.slot === slot ? state.wheel.spins : 0;
    const remaining = Math.max(0, WHEEL_MAX_SPINS - used);

    const title = el('h3', 'ent-title');
    title.append(el('span', '', '美食大转盘'), el('small', 'ent-cd', ''));
    title.lastChild.dataset.entCd = String(nextAt);
    body.append(title);

    const stage = el('div', 'ent-wheel-stage');
    const pointer = el('div', 'ent-wheel-pointer', '▼');
    pointer.setAttribute('aria-hidden', 'true');
    const wheel = el('div', 'ent-wheel');
    const rotor = el('div', 'ent-wheel-rotor');
    const colors = ['#ffe7b5', '#f7d39a', '#ffd2b3', '#d8efcb', '#f3e0ff', '#ffe9a6', '#cfeaf7', '#ffd6e1'];
    const step = 360 / Math.max(1, items.length);
    rotor.style.background = `conic-gradient(from ${-step / 2}deg, ${colors.map((color, i) => `${color} ${i * step}deg ${(i + 1) * step}deg`).join(', ')})`;
    rotor.style.transform = `rotate(${wheelRotation}deg)`;
    const sameWinner = !spinning && lastWheel?.slot === slot && lastWheel.items.length === items.length
      && lastWheel.items.every((id, i) => id === items[i]);
    items.forEach((id, i) => {
      const dish = WHEEL_DISH_COPY[id] ?? { name: id, glyph: '🍲' };
      const angle = (i * step * Math.PI) / 180;
      const label = el('div', 'ent-wheel-label');
      label.style.left = `${50 + Math.sin(angle) * 34}%`;
      label.style.top = `${50 - Math.cos(angle) * 34}%`;
      if (sameWinner) label.classList.add(i === lastWheel.index ? 'is-winner' : 'dimmed');
      label.append(el('span', 'ent-wheel-glyph', dish.glyph), el('strong', '', dish.name));
      rotor.append(label);
    });
    wheel.append(rotor, el('div', 'ent-wheel-hub', '转'));
    stage.append(pointer, wheel);
    body.append(stage);

    const actions = el('div', 'yard-actions ent-actions');
    const spin = btn(remaining ? `转一次 · ${WHEEL_COST} 沙币` : '本轮已转完', spinWheel, 'growth-action ent-primary');
    spin.disabled = coins() < WHEEL_COST || spinning || remaining <= 0 || busy;
    actions.append(spin);
    body.append(actions);
    body.append(el('p', 'growth-hint',
      `本轮剩余 ${remaining}/${WHEEL_MAX_SPINS} 次 · 每整点随机换一批菜圃田园菜品（只用种植作物与树果） · 转到的菜品直接放上沙沙饭店备餐架。当前沙币：${coins()}。`));
  }

  function spinWheel() {
    if (busy || spinning || !snapshot) return;
    spinning = true;
    lastWheel = null;
    render(true);
    const runPromise = run({ op: 'wheel' }).catch(error => {
      spinning = false;
      throw error;
    });
    return runPromise.then(async res => {
      const info = res?.growthEvent?.entertainment;
      if (!info || info.kind !== 'wheel') {
        spinning = false;
        if (dialog?.open) render(true);
        return;
      }
      const slot = wheelSlot(now());
      const count = Math.max(1, info.items.length);
      const step = 360 / count;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const targetMod = ((360 - info.index * step) % 360 + 360) % 360;
      let delta = targetMod - currentMod;
      while (delta < 0) delta += 360;
      const finalRotation = wheelRotation + 360 * 4 + delta;
      const duration = reducedMotion.matches ? 0 : 3000;
      const rotor = body?.querySelector('.ent-wheel-rotor');
      if (rotor) {
        rotor.style.transition = duration ? `transform ${duration}ms cubic-bezier(.16,.84,.28,1)` : 'none';
        rotor.getBoundingClientRect();
        rotor.style.transform = `rotate(${finalRotation}deg)`;
      }
      if (duration) await new Promise(resolve => setTimeout(resolve, duration + 40));
      wheelRotation = finalRotation;
      lastWheel = { slot, index: info.index, items: info.items };
      spinning = false;
      if (dialog?.open) render(true);
    });
  }

  // ---------- 美食盲盒 ----------
  function renderGourmet(state) {
    const gourmet = state.gourmet;
    body.append(el('h3', '', '美食盲盒'));
    body.append(el('p', 'growth-hint',
      `每次 ${GOURMET_COST} 沙币随机合成一道菜：从时令果蔬与农牧食材中抽两种搭配，再按食材价值和品质估算沙币，可出售换沙币。`));

    const box = el('div', 'ent-box-stage');
    const art = el('div', 'ent-box-art');
    art.setAttribute('aria-hidden', 'true');
    art.append(el('span', '', '🍱'));
    box.append(art, el('strong', '', `已开 ${gourmet.opened} 盒 · 已售 ${gourmet.sold} 份`));
    body.append(box);

    const actions = el('div', 'yard-actions ent-actions');
    const open = btn(`开一盒 · ${GOURMET_COST} 沙币`, openGourmet, 'growth-action ent-primary');
    open.disabled = coins() < GOURMET_COST || busy || gourmet.dishes.length >= GOURMET_LIMIT;
    actions.append(open);
    body.append(actions);

    body.append(el('h3', '', `合成菜品架 · ${gourmet.dishes.length}/${GOURMET_LIMIT}`));
    if (!gourmet.dishes.length) {
      body.append(el('p', 'growth-hint', '还没有合成菜品。开一盒试试今天的奇妙搭配吧。'));
      return;
    }
    for (const dish of gourmet.dishes) {
      const tier = GOURMET_TIERS[dish.tier] ?? { name: dish.tier, stars: 1 };
      const row = el('div', 'growth-row ent-dish-row' + (dish.id === lastGourmetId ? ' is-new' : ''));
      row.dataset.dish = dish.id;
      const glyph = el('span', 'ent-dish-glyph', dish.glyph);
      glyph.setAttribute('aria-hidden', 'true');
      const info = el('div');
      info.append(el('strong', '', `${tier.name}「${dish.name}」`),
        el('small', '', `${dish.ingredients.map(item => `${item.glyph}${item.name}`).join(' + ')} · 品质 ${'★'.repeat(tier.stars)} · 估值 ${dish.value} 沙币`));
      const sell = btn(`出售 +${dish.value} 沙币`, () => sellDish(dish), 'growth-pick');
      sell.disabled = busy;
      sell.setAttribute('aria-label', `出售${dish.name}，获得 ${dish.value} 沙币`);
      row.append(glyph, info, sell);
      body.append(row);
    }
  }

  async function openGourmet() {
    if (busy || !snapshot) return;
    const res = await run({ op: 'gourmet' });
    const dish = res?.growthEvent?.entertainment?.dish;
    if (!dish) return;
    lastGourmetId = dish.id;
    if (dialog?.open) render(true);
    const row = body?.querySelector(`[data-dish="${dish.id}"]`);
    row?.scrollIntoView?.({ block: 'nearest' });
  }

  async function sellDish(dish) {
    if (busy) return;
    const res = await run({ op: 'gourmet-sell', id: dish.id });
    if (res && lastGourmetId === dish.id) lastGourmetId = null;
  }

  // ---------- 哆啦A梦的神奇口袋 ----------
  function renderPocket(state) {
    const pocket = state.pocket;
    body.append(el('h3', '', '哆啦A梦的神奇口袋'));
    body.append(el('p', 'growth-hint',
      `翻一次口袋花费 ${POCKET_COST} 沙币，随机掏出一件神奇道具。温室大棚是唯一道具，拥有后不再从口袋出现。`));

    const stage = el('div', 'ent-pocket-stage');
    const art = el('div', 'ent-pocket-art');
    art.setAttribute('aria-hidden', 'true');
    art.append(el('span', 'ent-pocket-star', '✦'), el('span', 'ent-pocket-mouth', '🪄'));
    stage.append(art, el('strong', '', `已翻 ${pocket.draws} 次${pocket.greenhouse ? ' · 温室大棚生效中' : ''}`));
    body.append(stage);

    if (lastPocket?.item) {
      const item = POCKET_ITEMS[lastPocket.item];
      const banner = el('div', 'ent-result-banner');
      banner.setAttribute('role', 'status');
      banner.append(el('span', '', item.glyph), el('strong', '', `开出「${item.name}」${lastPocket.unique ? '（唯一，已自动生效）' : '×1'}`));
      body.append(banner);
    }

    if (pocket.greenhouse) {
      const active = el('div', 'ent-greenhouse-banner');
      active.append(el('span', '', '🏡'), el('strong', '', '温室大棚 · 已拥有'), el('small', '', '所有菜地作物成熟速度永久 +20%'));
      body.append(active);
    }

    const actions = el('div', 'yard-actions ent-actions');
    const open = btn(`翻一翻口袋 · ${POCKET_COST} 沙币`, drawPocket, 'growth-action ent-primary');
    open.disabled = coins() < POCKET_COST || busy;
    actions.append(open);
    body.append(actions);

    const owned = Object.entries(pocket.items).filter(([, qty]) => qty > 0);
    body.append(el('h3', '', `神奇道具栏 · ${owned.reduce((sum, [, qty]) => sum + qty, 0)} 件`));
    if (!owned.length) {
      body.append(el('p', 'growth-hint', '道具栏还是空的，去翻翻神奇口袋吧。'));
    } else {
      for (const [id, qty] of owned) {
        const item = POCKET_ITEMS[id];
        if (!item) continue;
        const row = el('div', 'growth-row');
        const info = el('div');
        info.append(el('strong', '', `${item.glyph} ${item.name} ×${qty}`), el('small', '', item.desc));
        const use = btn('使用', () => usePocketItem(id), 'growth-action');
        use.disabled = busy;
        use.setAttribute('aria-label', `使用一份${item.name}`);
        row.append(info, use);
        body.append(row);
      }
    }

    body.append(el('h3', '', '口袋图鉴'));
    const catalog = el('ul', 'ent-pocket-catalog');
    for (const item of Object.values(POCKET_ITEMS)) {
      const li = el('li');
      const key = el('strong', '', `${item.glyph} ${item.name}`);
      if (item.unique && pocket.greenhouse) key.append(el('span', 'ent-tag', '已拥有'));
      li.append(key, el('span', '', item.desc));
      catalog.append(li);
    }
    body.append(catalog);
  }

  async function drawPocket() {
    if (busy || !snapshot) return;
    const res = await run({ op: 'pocket' });
    const info = res?.growthEvent?.entertainment;
    if (!info?.item) return;
    lastPocket = info;
    if (dialog?.open) render(true);
  }

  async function usePocketItem(id) {
    if (busy) return;
    const res = await run({ op: 'pocket-use', id });
    if (res) {
      lastPocket = null;
      if (dialog?.open) render(true);
    }
  }

  // ---------- 刮刮乐 ----------
  function scratchCover(index, open) {
    const cover = el('button', 'ent-scratch-cover' + (open ? ' is-open' : ''), open ? '' : '刮开');
    cover.type = 'button';
    cover.dataset.index = String(index);
    cover.setAttribute('aria-label', open ? `第 ${index + 1} 格已刮开` : `刮开第 ${index + 1} 格`);
    return cover;
  }

  function renderScratch(state) {
    const scratch = state.scratch;
    body.append(el('h3', '', '刮刮乐'));
    body.append(el('p', 'growth-hint',
      `每张 ${SCRATCH_COST} 沙币。3×3 九宫格中，横、竖、斜连成三个相同金额即中奖，奖金直接存入宝箱。`));
    const prizes = el('div', 'ent-prize-chips');
    for (const value of [2, 5, 10, 20, 50, 100]) prizes.append(el('span', '', `${value} 沙币`));
    body.append(prizes);

    if (!scratchTicket) {
      const stage = el('div', 'ent-scratch-empty');
      stage.append(el('span', '', '🎫'), el('strong', '', '买一张试试手气'));
      body.append(stage);
      const actions = el('div', 'yard-actions ent-actions');
      const buy = btn(`买一张刮刮乐 · ${SCRATCH_COST} 沙币`, buyScratch, 'growth-action ent-primary');
      buy.disabled = coins() < SCRATCH_COST || busy;
      actions.append(buy);
      body.append(actions);
    } else {
      const grid = el('div', 'ent-scratch-grid');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', '刮刮乐九宫格');
      scratchTicket.grid.forEach((value, index) => {
        const cell = el('div', 'ent-scratch-cell' + (value === null ? ' is-blank' : ''));
        cell.dataset.index = String(index);
        const symbol = el('span', 'ent-scratch-symbol', value === null ? '🍀' : '🪙');
        symbol.setAttribute('aria-hidden', 'true');
        cell.append(symbol, el('strong', '', value === null ? '谢谢惠顾' : `${value} 沙币`));
        cell.append(scratchCover(index, scratchTicket.revealed.has(index)));
        grid.append(cell);
      });
      grid.addEventListener('pointerdown', event => {
        const cover = event.target.closest('.ent-scratch-cover');
        if (!cover || !scratchTicket) return;
        scratching = true;
        revealScratchCover(cover);
        event.preventDefault();
      });
      grid.addEventListener('click', event => {
        const cover = event.target.closest('.ent-scratch-cover');
        if (cover) revealScratchCover(cover);
      });
      body.append(grid);

      const outcome = el('p', 'ent-scratch-outcome');
      outcome.dataset.scratchOutcome = 'true';
      body.append(outcome);

      const actions = el('div', 'yard-actions ent-actions');
      const all = btn('一键刮开', revealAllScratch, 'growth-pick');
      all.disabled = scratchTicket.revealed.size >= 9;
      const again = btn(`再买一张 · ${SCRATCH_COST} 沙币`, buyScratch, 'growth-action ent-primary');
      again.disabled = coins() < SCRATCH_COST || busy;
      actions.append(all, again);
      body.append(actions);
      updateScratchOutcome();
    }
    body.append(el('p', 'growth-hint', `已刮 ${scratch.played} 张 · 中奖 ${scratch.won} 张 · 累计奖金 ${scratch.totalPrize} 沙币。`));
  }

  function updateScratchOutcome() {
    if (!scratchTicket || !body) return;
    const node = body.querySelector('[data-scratch-outcome]');
    if (!node) return;
    const total = scratchTicket.revealed.size;
    if (total >= 9) {
      node.classList.toggle('is-win', scratchTicket.prize > 0);
      node.textContent = scratchTicket.prize > 0
        ? `🎉 中奖 ${scratchTicket.prize} 沙币！奖金已存入宝箱。`
        : '这次是「谢谢惠顾」，下次再试试手气吧。';
    } else {
      node.classList.remove('is-win');
      node.textContent = `按住拖动刮开涂层 · 已刮开 ${total}/9 格`;
    }
  }

  function revealScratchCover(cover) {
    if (!scratchTicket) return;
    const index = Number(cover.dataset.index);
    if (!Number.isSafeInteger(index) || index < 0 || index > 8) return;
    if (scratchTicket.revealed.has(index)) return;
    scratchTicket.revealed.add(index);
    cover.classList.add('is-open');
    cover.textContent = '';
    cover.setAttribute('aria-label', `第 ${index + 1} 格已刮开`);
    updateScratchOutcome();
  }

  function revealScratchAt(x, y) {
    const cover = document.elementFromPoint(x, y)?.closest?.('.ent-scratch-cover');
    if (cover) revealScratchCover(cover);
  }

  function revealAllScratch() {
    if (!scratchTicket) return;
    for (let index = 0; index < 9; index += 1) scratchTicket.revealed.add(index);
    if (dialog?.open) render(true);
  }

  async function buyScratch() {
    if (busy || !snapshot) return;
    const res = await run({ op: 'scratch', });
    const info = res?.growthEvent?.entertainment;
    if (info?.kind !== 'scratch') return;
    scratchTicket = { grid: info.grid, prize: info.prize, line: info.line, revealed: new Set() };
    if (status) status.textContent = '刮开涂层看看中了多少吧。';
    if (dialog?.open) render(true);
  }

  // ---------- 物品盲盒 ----------
  function renderItemBox(state) {
    const itemBox = state.itemBox;
    body.append(el('h3', '', '物品盲盒'));
    body.append(el('p', 'growth-hint',
      `每次 ${ITEM_BOX_COST} 沙币，随机开出木材、矿石、树果等采集物品，直接放进工坊背包与材料库。`));

    const stage = el('div', 'ent-box-stage');
    const art = el('div', 'ent-box-art is-item');
    art.setAttribute('aria-hidden', 'true');
    art.append(el('span', '', '📦'));
    stage.append(art, el('strong', '', `已开 ${itemBox.opened} 盒`));
    body.append(stage);

    if (lastItemBox) {
      const banner = el('div', 'ent-result-banner');
      banner.setAttribute('role', 'status');
      banner.append(el('span', '', lastItemBox.glyph), el('strong', '', `开出 ${lastItemBox.name} ×${lastItemBox.qty}`));
      body.append(banner);
    }

    const actions = el('div', 'yard-actions ent-actions');
    const open = btn(`开一盒 · ${ITEM_BOX_COST} 沙币`, openItemBox, 'growth-action ent-primary');
    open.disabled = coins() < ITEM_BOX_COST || busy;
    actions.append(open);
    body.append(actions);

    body.append(el('h3', '', '可能开出的采集物品'));
    const pool = el('ul', 'ent-item-pool');
    for (const entry of ITEM_BOX_POOL) {
      const li = el('li');
      li.append(el('span', 'ent-item-glyph', entry.glyph), el('strong', '', entry.name), el('small', '', `×${entry.min}–${entry.max}`));
      pool.append(li);
    }
    body.append(pool);
  }

  async function openItemBox() {
    if (busy || !snapshot) return;
    const res = await run({ op: 'item-box' });
    const info = res?.growthEvent?.entertainment;
    if (!info || info.kind !== 'item-box') return;
    lastItemBox = info;
    if (dialog?.open) render(true);
  }

  // ---------- 娃娃机（嵌入娱乐，不再摆在院子里） ----------
  function renderDoll() {
    const wrap = el('div', 'ent-doll-wrap');
    const frame = el('iframe', 'ent-doll-frame');
    frame.src = '/doll/?embed=1';
    frame.title = '沙沙娃娃机';
    wrap.append(frame);
    body.append(wrap);
  }

  // ---------- 许愿池（从「小院营造」移入娱乐） ----------
  const treasureName = id => TREASURE_COPY[id]?.name ?? id;
  const treasureIcon = id => treasure()?.catalog?.treasureIcon?.(id) ?? el('span', 'treasure-icon');

  function wishWheelState(t) {
    const estate = snapshot?.growth?.estate;
    if (!estate) return null;
    const slot = estateWheelSlot(t);
    const refresh = estate.wheel.slot === slot ? estate.wheel.refresh : 0;
    return { slot, refresh, prizes: wheelPrizes(slot, refresh), nextAt: (slot + 1) * ESTATE_WHEEL_ROTATE_MS };
  }

  function renderWish(state, t) {
    const estate = snapshot?.growth?.estate;
    const wheel = wishWheelState(t);
    if (!estate || !wheel) {
      body.append(el('p', 'growth-hint', '正在整理许愿池，请稍候…'));
      return;
    }
    const title = el('h3', '', '许愿池转盘');
    const cd = el('small', 'estate-cd', '');
    cd.dataset.wishCd = String(wheel.nextAt);
    title.append(cd);
    body.append(title);

    const grid = el('div', 'estate-wheel');
    // 只在转盘当前这一批和抽奖结果一致时才标中奖格；抽奖动画进行中先不标。
    const samePrizes = estateWheelResult?.prizes?.length === wheel.prizes.length
      && estateWheelResult.prizes.every((id, i) => id === wheel.prizes[i]);
    const winner = !wishSpinning && samePrizes ? estateWheelResult.index : -1;
    wheel.prizes.forEach((id, i) => {
      const cell = el('div', 'estate-wheel-cell' + (i === winner ? ' is-winner' : ''));
      cell.dataset.index = String(i);
      cell.append(treasureIcon(id), el('span', '', treasureName(id)));
      grid.append(cell);
    });
    body.append(grid);

    const actions = el('div', 'yard-actions estate-wheel-actions');
    const spin = btn(`转一次 · ${ESTATE_WHEEL_COST} 沙币`, spinWish);
    spin.disabled = coins() < ESTATE_WHEEL_COST || wishSpinning || busy;
    const refresh = btn(`刷新宝物 · ${WHEEL_REFRESH_COST} 沙币`, async () => {
      if (busy || wishSpinning) return;
      estateWheelResult = null;
      await runWish({ op: 'wheel-refresh' });
    }, 'growth-pick estate-refresh');
    refresh.disabled = coins() < WHEEL_REFRESH_COST || wishSpinning || busy;
    actions.append(spin, refresh);
    body.append(actions);
    body.append(el('p', 'growth-hint', `转盘每 2 小时自动换一批宝物，转到的宝物直接放进宝箱。当前沙币：${coins()}。`));

    const mSlot = merchantSlot(t);
    const offers = merchantOffers(mSlot);
    const bought = estate.merchant.slot === mSlot ? estate.merchant.bought : [];
    const mTitle = el('h3', '', '神秘商人随柳风');
    const mCd = el('small', 'estate-cd', '');
    mCd.dataset.wishCd = String((mSlot + 1) * MERCHANT_ROTATE_MS);
    mTitle.append(mCd);
    body.append(mTitle);
    for (const offer of offers) {
      const row = el('div', 'growth-row');
      const info = el('div', 'estate-merchant-info');
      info.append(treasureIcon(offer.id), el('strong', '', treasureName(offer.id)));
      if (bought.includes(offer.id)) {
        row.append(info, el('span', 'growth-done', '已售出'));
      } else {
        const button = btn(`${offer.price} 沙币`, () => runWish({ op: 'merchant', id: offer.id }));
        button.disabled = coins() < offer.price || wishSpinning || busy;
        row.append(info, button);
      }
      body.append(row);
    }
    body.append(el('p', 'growth-hint', '神秘商人随柳风每 4 小时带三件稀有宝物来，价格是出售价的 2 倍，每轮每件只卖一次。'));
  }

  async function runWish(payload) {
    if (busy || !snapshot) return null;
    busy = true;
    try {
      const res = await treasure().estate(payload, status);
      if (res?.growthEvent?.message && status) status.textContent = res.growthEvent.message;
      return res;
    } finally {
      busy = false;
    }
  }

  function animateEstateWheel(index) {
    const cells = [...(body?.querySelectorAll('.estate-wheel-cell') ?? [])];
    if (!cells.length || !cells[index]) return Promise.resolve();
    cells.forEach(cell => cell.classList.remove('is-active', 'is-winner'));
    if (reducedMotion.matches) {
      cells[index].classList.add('is-winner');
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const total = cells.length * 2 + index;
      let step = 0;
      const tick = () => {
        cells.forEach(cell => cell.classList.remove('is-active'));
        cells[step % cells.length].classList.add('is-active');
        if (step >= total) {
          cells.forEach(cell => cell.classList.remove('is-active'));
          cells[index].classList.add('is-winner');
          resolve();
          return;
        }
        step += 1;
        setTimeout(tick, step > total - cells.length ? 170 : 75);
      };
      tick();
    });
  }

  async function spinWish() {
    if (busy || wishSpinning || !snapshot) return;
    // 从发请求到动画结束都算「旋转中」：期间同步回来的快照不能把旧的 winner 标上去。
    wishSpinning = true;
    estateWheelResult = null;
    render(true);
    let res;
    try {
      res = await runWish({ op: 'wheel' });
    } catch (error) {
      wishSpinning = false;
      throw error;
    }
    const info = res?.growthEvent?.estate;
    if (!info) {
      wishSpinning = false;
      if (dialog?.open) render(true);
      return;
    }
    estateWheelResult = { index: info.index, id: info.id, prizes: info.prizes };
    await animateEstateWheel(info.index);
    wishSpinning = false;
    if (dialog?.open) render(true);
  }

  // ---------- 倒计时与弹窗 ----------
  function updateCountdowns(t) {
    if (!body) return;
    let expired = false;
    body.querySelectorAll('[data-ent-cd]').forEach(node => {
      const at = Number(node.dataset.entCd);
      const left = at - t;
      if (left <= 0) {
        expired = true;
        node.textContent = '即将刷新';
      } else {
        node.textContent = `${fmtLeft(left)}后刷新`;
      }
    });
    body.querySelectorAll('[data-wish-cd]').forEach(node => {
      const at = Number(node.dataset.wishCd);
      const left = at - t;
      if (left <= 0) expired = true;
      else node.textContent = `下一批 ${fmtLeft(left)}`;
    });
    if (expired && !spinning && !wishSpinning && dialog?.open) render(true);
  }

  function startTicker() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden || !dialog?.open) return;
      updateCountdowns(now());
    }, 1000);
  }

  function open(nextTab = 'wheel') {
    tab = TABS.includes(nextTab) ? nextTab : 'wheel';
    treasure()?.putAwayTools?.();
    if (status) status.textContent = '';
    if (dialog && !dialog.open) dialog.showModal();
    render();
    startTicker();
  }

  for (const node of tabs) {
    node.addEventListener('click', () => selectTab(node.dataset.entTab));
    node.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const idx = tabs.indexOf(node);
      const next = event.key === 'Home' ? tabs[0]
        : event.key === 'End' ? tabs.at(-1)
          : tabs[(idx + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      selectTab(next.dataset.entTab);
      next.focus();
    });
  }
  document.getElementById('entertainment-close')?.addEventListener('click', () => dialog?.close());
  dialog?.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  document.addEventListener('pointermove', event => {
    if (scratching) revealScratchAt(event.clientX, event.clientY);
  });
  document.addEventListener('pointerup', () => { scratching = false; });
  document.addEventListener('pointercancel', () => { scratching = false; });

  function accept(treasureState, time) {
    snapshot = treasureState;
    clockOffset = time == null ? 0 : time - Date.now();
    if (dialog?.open) render(true);
  }

  return { accept, open };
}
