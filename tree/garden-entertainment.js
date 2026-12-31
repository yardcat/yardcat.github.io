import {
  GOURMET_COST, GOURMET_LIMIT, GOURMET_TIERS, ITEM_BOX_COST, POCKET_COST, POCKET_ITEMS,
  SCRATCH_COST, WHEEL_COST, WHEEL_ROTATE_MS, wheelItems, wheelSlot,
} from './entertainment-rules.mjs?v=1.3.7';
import { CROPS } from './farm-rules.mjs?v=1.10.0';
import {
  MERCHANT_ROTATE_MS, WHEEL_COST as ESTATE_WHEEL_COST, WHEEL_REFRESH_COST, WHEEL_ROTATE_MS as ESTATE_WHEEL_ROTATE_MS,
  merchantOffers, merchantSlot, wheelPrizes, wheelSlot as estateWheelSlot,
} from './estate-rules.mjs?v=1.0.2';
import { TREASURE_COPY } from './garden-copy.mjs?v=1.10.0';

const TABS = ['wheel', 'gourmet', 'pocket', 'scratch', 'itembox', 'wish'];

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
      const event = res?.growthEvent;
      if (event?.message && status && payload.op !== 'wheel') {
        status.textContent = event.entertainment?.item === 'greenhouse'
          ? '开出温室大棚，已生效。'
          : event.message;
      }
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
      if (active) body.setAttribute('aria-labelledby', node.id);
    }
  }

  function selectTab(next) {
    tab = TABS.includes(next) ? next : 'wheel';
    if (status) status.textContent = '';
    if (dialog?.open) render();
  }

  function render(preserveScroll = false, wheelResult = null) {
    if (!body) return;
    updateTabs();
    if (coinsNode) coinsNode.textContent = String(coins());
    const scrollTop = body.scrollTop;
    const restoreWheelFocus = document.activeElement?.classList.contains('ent-wheel-hub');
    const state = funState();
    body.replaceChildren();
    if (!state) {
      body.append(el('p', 'growth-hint', '正在整理娱乐项目，请稍候…'));
      return;
    }
    const t = now();
    if (tab === 'wheel') renderWheel(t, wheelResult);
    else if (tab === 'gourmet') renderGourmet(state, t);
    else if (tab === 'pocket') renderPocket(state, t);
    else if (tab === 'scratch') renderScratch(state, t);
    else if (tab === 'itembox') renderItemBox(state, t);
    else renderWish(state, t);
    updateCountdowns(t);
    if (preserveScroll) body.scrollTop = scrollTop;
    if (restoreWheelFocus) body.querySelector('.ent-wheel-hub')?.focus({ preventScroll: true });
  }

  // ---------- 大转盘 ----------
  function renderWheel(t, result) {
    const slot = result?.slot ?? wheelSlot(t);
    const items = result?.items ?? wheelItems(slot);
    const nextAt = (slot + 1) * WHEEL_ROTATE_MS;

    const title = el('h3', 'ent-title');
    title.append(el('span', '', '美食大转盘'), el('small', 'ent-cd', ''));
    title.lastChild.dataset.entCd = String(nextAt);
    body.append(title);

    const stage = el('div', 'ent-wheel-stage');
    const pointer = el('div', 'ent-wheel-pointer');
    pointer.setAttribute('aria-hidden', 'true');
    const wheel = el('div', 'ent-wheel');
    const rotor = el('div', 'ent-wheel-rotor');
    const colors = ['#fce4a9', '#d8e8ba', '#ffcbb4', '#ede3ab', '#f7cada', '#d3e7cf', '#ffddab', '#e3d7f1'];
    const step = 360 / Math.max(1, items.length);
    const slices = items.map((_, i) => `#fff9 ${i * step}deg ${i * step + .5}deg, ${colors[i]} ${i * step + .5}deg ${(i + 1) * step}deg`);
    rotor.style.background = `radial-gradient(circle, #fff7 5%, transparent 72%), conic-gradient(from ${-step / 2}deg, ${slices.join(', ')})`;
    rotor.style.setProperty('--wheel-turn', `${wheelRotation}deg`);
    const sameWinner = !spinning && lastWheel?.slot === slot && items[lastWheel.index] === lastWheel.id;
    items.forEach((id, i) => {
      const crop = CROPS[id] ?? { name: id, glyph: '🌱' };
      const angle = (i * step * Math.PI) / 180;
      const label = el('div', 'ent-wheel-label');
      label.style.left = `${50 + Math.sin(angle) * 34}%`;
      label.style.top = `${50 - Math.cos(angle) * 34}%`;
      if (sameWinner && i === lastWheel.index) label.classList.add('is-winner');
      const caption = el('div', 'ent-wheel-caption');
      const glyph = el('span', 'ent-wheel-glyph', crop.glyph);
      glyph.setAttribute('aria-hidden', 'true');
      caption.append(glyph, el('strong', '', crop.name));
      label.append(caption);
      rotor.append(label);
    });
    const spin = btn('', spinWheel, 'ent-wheel-hub');
    spin.append(el('strong', '', '转'), el('small', '', spinning ? '转动中' : `${WHEEL_COST} 沙币`));
    spin.setAttribute('aria-label', spinning ? '转盘转动中' : `转一次，${WHEEL_COST} 沙币`);
    spin.setAttribute('aria-disabled', String(coins() < WHEEL_COST || spinning || busy));
    wheel.append(rotor, spin);
    stage.append(pointer, wheel);
    body.append(stage);
    if (coins() < WHEEL_COST && !spinning) body.append(el('p', 'ent-wheel-hint', '沙币不足'));
  }

  async function spinWheel() {
    if (busy || spinning || !snapshot || coins() < WHEEL_COST) return;
    spinning = true;
    lastWheel = null;
    if (status) status.textContent = '';
    render(true);
    try {
      const res = await run({ op: 'wheel' });
      const info = res?.growthEvent?.entertainment;
      if (info?.kind !== 'wheel') return;
      const result = { ...info, slot: info.slot ?? wheelSlot(now()) };
      if (dialog?.open && tab === 'wheel') render(true, result);
      const step = 360 / result.items.length;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const targetMod = (360 - result.index * step) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const finalRotation = wheelRotation + 360 * 4 + delta;
      const duration = reducedMotion.matches ? 0 : 3000;
      const rotor = body?.querySelector('.ent-wheel-rotor');
      if (rotor) {
        rotor.style.setProperty('--wheel-duration', `${duration}ms`);
        rotor.getBoundingClientRect();
        rotor.style.setProperty('--wheel-turn', `${finalRotation}deg`);
        if (duration) await new Promise(resolve => setTimeout(resolve, duration + 40));
      }
      wheelRotation = finalRotation % 360;
      lastWheel = result;
      if (status && dialog?.open && tab === 'wheel') status.textContent = res.growthEvent.message;
    } finally {
      spinning = false;
      if (dialog?.open && tab === 'wheel') render(true, lastWheel);
    }
  }

  // ---------- 美食盲盒 ----------
  function renderGourmet(state) {
    const gourmet = state.gourmet;
    body.append(el('h3', '', '美食盲盒'));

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

    const stage = el('div', 'ent-pocket-stage');
    const art = el('div', 'ent-pocket-art');
    art.setAttribute('aria-hidden', 'true');
    art.append(el('span', 'ent-pocket-star', '✦'), el('span', 'ent-pocket-mouth', '🪄'));
    stage.append(art, el('strong', '', `已翻 ${pocket.draws} 次`));
    body.append(stage);

    if (lastPocket?.item) {
      const item = POCKET_ITEMS[lastPocket.item];
      const banner = el('div', 'ent-result-banner');
      banner.setAttribute('role', 'status');
      banner.append(el('span', '', item.glyph), el('strong', '', `开出「${item.name}」${lastPocket.unique ? '，已生效' : ' ×1'}`));
      body.append(banner);
    }

    if (pocket.greenhouse) {
      const active = el('div', 'ent-greenhouse-banner');
      active.append(el('span', '', '🏡'), el('strong', '', '温室大棚已生效'));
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
  }

  async function openItemBox() {
    if (busy || !snapshot) return;
    const res = await run({ op: 'item-box' });
    const info = res?.growthEvent?.entertainment;
    if (!info || info.kind !== 'item-box') return;
    lastItemBox = info;
    if (dialog?.open) render(true);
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
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const idx = tabs.indexOf(node);
      const row = tabs.filter(other => other.offsetTop === node.offsetTop);
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row.length, ArrowDown: row.length }[event.key];
      if (row.length === tabs.length && ['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0]
        : event.key === 'End' ? tabs.at(-1)
          : tabs[(idx + offset + tabs.length) % tabs.length];
      selectTab(next.dataset.entTab);
      next.focus();
    });
  }
  function bindArcade(id, url) {
    const game = document.getElementById('entertainment-' + id);
    const launcher = document.getElementById('entertainment-open-' + id);
    launcher?.addEventListener('click', () => {
      if (!game || game.open) return;
      // 只在进入机柜后加载 3D 资源，退出时连同渲染循环一起卸载。
      game.querySelector('iframe')?.remove();
      const frame = el('iframe', 'ent-doll-frame');
      frame.title = game.getAttribute('aria-label');
      frame.src = url;
      game.append(frame);
      game.showModal();
    });
    document.getElementById('entertainment-close-' + id)?.addEventListener('click', () => game?.close());
    game?.addEventListener('close', () => {
      if (game.open) return;
      game.querySelector('iframe')?.remove();
      if (dialog?.open) launcher?.focus();
    });
  }
  bindArcade('doll', '/doll/?embed=1');
  bindArcade('pusher', '/tree/pusher/?embed=1');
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
    if (dialog?.open && spinning && tab === 'wheel') {
      if (coinsNode) coinsNode.textContent = String(coins());
    } else if (dialog?.open) {
      render(true);
    }
  }

  return { accept, open };
}
