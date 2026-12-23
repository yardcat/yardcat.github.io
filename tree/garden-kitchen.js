import { FARM_PRODUCTS, FRUIT_LIST } from './farm-rules.mjs?v=1.2.0';
import { kitchenStallSvg } from './farm-art.js?v=1.7.0';
import {
  KITCHEN_DISH_LIMIT, KITCHEN_INTERVAL, KITCHEN_RECIPES, kitchenIngredients, kitchenMood, kitchenQueue,
} from './kitchen-rules.mjs?v=1.2.0';

const DISH_IDS = Object.keys(KITCHEN_RECIPES);
const MOOD_MARK = { new: '…', waiting: '…', urge: '!', ready: '✓' };

export function createKitchen(depthLayer, { now, getSnapshot, open, run, el, btn, fmtLeft }) {
  const body = document.getElementById('kitchen-body');
  const dialog = document.getElementById('kitchen-dialog');
  const node = el('div', 'garden-prop yard-kitchen-stall');
  node.dataset.ground = '.92';
  const entry = btn('', () => open(null), 'kitchen-stall-entry');
  entry.setAttribute('aria-label', '打开田边小铺');
  entry.setAttribute('aria-controls', 'kitchen-dialog');
  entry.setAttribute('aria-haspopup', 'dialog');
  const badge = el('span', 'kitchen-queue-badge');
  badge.setAttribute('aria-hidden', 'true');
  badge.hidden = true;
  entry.append(kitchenStallSvg(), badge);
  node.append(entry);
  depthLayer.append(node);
  const queueLayer = el('div', 'garden-prop yard-kitchen-queue');
  queueLayer.dataset.ground = '.98';
  queueLayer.hidden = true;
  depthLayer.append(queueLayer);

  let tab = 'orders';
  let fruit = '';
  let focusOrder = null;
  let sceneKey = '';
  let panelKey = '';

  function view() {
    const snapshot = getSnapshot();
    const kitchen = snapshot?.growth?.kitchen;
    const dishes = kitchen?.dishes ?? {};
    const products = snapshot?.growth?.farm?.products ?? {};
    const time = now();
    const queue = snapshot ? kitchenQueue(kitchen, time).map(order => {
      const ready = order.ids.every(id => dishes[id] > 0);
      return { ...order, ready, mood: kitchenMood(order, time, ready) };
    }) : [];
    return { kitchen, time, dishes, products, queue };
  }

  const keyFor = queue => queue.map(order => `${order.slot}:${order.index}:${order.mood[0]}`).join('|');

  function dishSprite(id) {
    const index = DISH_IDS.indexOf(id);
    const node = el('span', 'kitchen-dish-sprite');
    node.style.backgroundPosition = `${(index % 4) / 3 * 100}% ${Math.floor(index / 4) * 100}%`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function guestSprite(index, cls) {
    const node = el('span', cls);
    node.style.backgroundPosition = `${(index % 7) / 6 * 100}% ${Math.floor(index / 7) / 3 * 100}%`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function timer(end, prefix, time) {
    const label = el('small', 'kitchen-timer', prefix + fmtLeft(end - time));
    label.dataset.until = String(end);
    label.dataset.prefix = prefix;
    return label;
  }

  function tabs() {
    const bar = el('div', 'growth-subtabs');
    for (const [id, text] of [['orders', '候餐队伍'], ['cook', '灶台菜谱']]) {
      const pick = btn(text, () => { tab = id; focusOrder = null; render(); body.querySelector('[aria-pressed="true"]')?.focus(); }, 'growth-subtab');
      pick.setAttribute('aria-pressed', String(tab === id));
      pick.dataset.kitchenFocus = id;
      bar.append(pick);
    }
    return bar;
  }

  function renderOrders({ time, dishes, queue }) {
    const next = (Math.floor(time / KITCHEN_INTERVAL) + 1) * KITCHEN_INTERVAL;
    body.append(timer(next, '下一位客人还有 ', time));
    if (!queue.length) body.append(el('p', 'growth-hint', '眼下没有客人，可以先去灶台备几份菜。'));
    for (const order of queue) {
      const card = el('article', `kitchen-ticket is-${order.mood[0]}`);
      if (order.slot === focusOrder) card.classList.add('is-selected');
      const head = el('div', 'kitchen-ticket-head');
      const person = el('div', 'kitchen-ticket-person');
      const who = el('div', 'kitchen-ticket-who');
      who.append(el('strong', '', order.name), el('span', '', order.group));
      person.append(guestSprite(order.index, 'kitchen-guest-avatar'), who);
      head.append(person, el('span', 'kitchen-ticket-tag', `${order.ids.length} 道菜`));
      const requested = el('ul', 'kitchen-request');
      for (const id of order.ids) {
        const dish = KITCHEN_RECIPES[id];
        const item = el('li', dishes[id] ? 'is-plated' : '');
        item.append(dishSprite(id), document.createTextNode(` ${dish.name} · ${dishes[id] ? '已备' : '待做'}`));
        requested.append(item);
      }
      const foot = el('div', 'kitchen-ticket-foot');
      const action = order.ready
        ? btn(`上齐菜 · +${order.price} 沙币`, () => run({ op: 'serve', slot: order.slot }))
        : btn(`去做菜 · 赏 ${order.price} 沙币`, () => {
          tab = 'cook';
          focusOrder = order.slot;
          render();
          body.querySelector('.kitchen-cook-title')?.focus();
        }, 'growth-pick');
      action.dataset.kitchenFocus = `order-${order.slot}`;
      foot.append(timer(order.expires, '离店还有 ', time), action);
      card.append(head, el('p', 'kitchen-quote', `「${order.mood[1]}」`), requested, foot);
      body.append(card);
    }
  }

  function renderRecipes({ products, dishes, queue }) {
    const heading = el('h3', 'kitchen-cook-title', '灶台菜谱');
    heading.tabIndex = -1;
    body.append(heading);
    const order = queue.find(item => item.slot === focusOrder);
    if (order) body.append(el('p', 'growth-hint', `${order.name}点了：${order.ids.map(id => KITCHEN_RECIPES[id].name).join('、')}。`));
    const fruits = FRUIT_LIST.filter(item => products[item.id] > 0);
    if (!fruits.some(item => item.id === fruit)) fruit = fruits[0]?.id ?? '';
    const label = el('label', 'kitchen-fruit-select', '水果菜使用');
    const select = el('select');
    if (!fruits.length) {
      select.disabled = true;
      select.append(el('option', '', '仓库没有水果'));
    }
    for (const item of fruits) {
      const option = el('option', '', `${item.name} ×${products[item.id]}`);
      option.value = item.id;
      select.append(option);
    }
    if (fruit) select.value = fruit;
    select.addEventListener('change', () => {
      fruit = select.value;
      render();
      body.querySelector('.kitchen-fruit-select select')?.focus();
    });
    label.append(select);
    body.append(label, el('p', 'growth-hint', '按菜谱扣除仓库食材，成品先放在备餐架，凑齐一桌再上菜。'));
    for (const [id, recipe] of Object.entries(KITCHEN_RECIPES)) {
      const row = el('div', 'growth-row kitchen-recipe');
      if (order?.ids.includes(id) && !dishes[id]) row.classList.add('is-requested');
      const info = el('div');
      const needs = Object.entries(kitchenIngredients(recipe, fruit));
      const ingredients = needs.map(([key, qty]) => `${FARM_PRODUCTS[key].name} ×${qty}（有 ${products[key] ?? 0}）`);
      if (recipe.fruit && !fruit) ingredients.push('任一水果 ×1（缺）');
      const title = el('strong', 'kitchen-recipe-title');
      title.append(dishSprite(id), document.createTextNode(` ${recipe.name} · 已备 ${dishes[id] ?? 0}`));
      info.append(title, el('small', '', ingredients.join('、')));
      const full = (dishes[id] ?? 0) >= KITCHEN_DISH_LIMIT;
      const cook = btn(full ? '备餐架满' : '做一份', () => run({ op: 'cook', id, ...(recipe.fruit ? { fruit } : {}) }));
      cook.setAttribute('aria-label', full ? `${recipe.name}备餐架已满` : `做一份${recipe.name}`);
      cook.dataset.kitchenFocus = `recipe-${id}`;
      cook.disabled = full || (recipe.fruit && !fruit) || needs.some(([key, qty]) => (products[key] ?? 0) < qty);
      row.append(info, cook);
      body.append(row);
    }
  }

  function render(data = view()) {
    if (!dialog.open) return;
    panelKey = keyFor(data.queue);
    const focus = body.contains(document.activeElement) ? document.activeElement.dataset.kitchenFocus : null;
    body.replaceChildren(tabs());
    if (!getSnapshot()) {
      body.append(el('p', 'growth-hint', '等后院同步好，就能开灶啦。'));
      return;
    }
    body.append(el('p', 'growth-hint', `每刻钟来一位客人，每桌等 45 分钟。已招待 ${data.kitchen?.total ?? 0} 桌。`));
    if (tab === 'orders') renderOrders(data);
    else renderRecipes(data);
    if (focus) {
      const active = [...body.querySelectorAll('[data-kitchen-focus]:not(:disabled)')].find(button => button.dataset.kitchenFocus === focus)
        ?? body.querySelector('[aria-pressed="true"]');
      active?.focus({ preventScroll: true });
    }
  }

  function tick(refresh = false) {
    const data = view();
    const { queue, time } = data;
    const nextKey = keyFor(queue);
    if (sceneKey !== nextKey) {
      sceneKey = nextKey;
      const first = queue[0];
      badge.hidden = !first;
      badge.textContent = first ? `${first.name} · ${queue.length} 桌` : '';
      badge.classList.toggle('is-urging', Boolean(queue.some(order => order.mood[0] === 'urge')));
      entry.setAttribute('aria-label', first ? `打开田边小铺，${first.name}等 ${queue.length} 桌客人` : '打开田边小铺');
      queueLayer.hidden = !queue.length;
      queueLayer.replaceChildren(...queue.map((order, index) => {
        const guest = btn('', () => open(order.slot), `kitchen-guest is-${order.mood[0]}`);
        guest.style.setProperty('--q', String(index));
        guest.title = `${order.name}：${order.mood[1]}`;
        guest.setAttribute('aria-label', `${order.name}，${order.mood[1]}，点击查看点单`);
        guest.append(guestSprite(order.index, 'kitchen-guest-sprite'), el('span', 'kitchen-guest-mark', MOOD_MARK[order.mood[0]] ?? '…'));
        return guest;
      }));
    }
    if (!dialog.open) return;
    if (refresh || (tab === 'orders' && panelKey !== nextKey)) render(data);
    else body.querySelectorAll('.kitchen-timer').forEach(label => {
      label.textContent = label.dataset.prefix + fmtLeft(Number(label.dataset.until) - time);
    });
  }

  function select(slot = null) {
    tab = 'orders';
    focusOrder = slot;
  }

  return { tick, render, select };
}
