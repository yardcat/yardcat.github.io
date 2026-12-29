import { CROPS, FLOWER_LIST, FRUIT_LIST } from './farm-rules.mjs?v=1.10.0';
import { FISH_LIST } from './fishing-rules.mjs?v=1.2.0';
import { kitchenStallSvg } from './farm-art.js?v=1.15.2';
import { createKitchenRush } from './kitchen-rush.js?v=1.0.1';
import {
  KITCHEN_DISH_LIMIT, KITCHEN_FINE, KITCHEN_RECIPES, kitchenChoiceKind, kitchenIngredientName, kitchenIngredients,
  kitchenMood, kitchenQueue, kitchenMealWindow, kitchenRating, kitchenStock, nextKitchenArrival, planKitchenOrder,
  readKitchen,
} from './kitchen-rules.mjs?v=1.10.0';

const DISH_IDS = Object.keys(KITCHEN_RECIPES);
const KITCHEN_FLOWERS = [CROPS.sunflower, ...FLOWER_LIST];
const CHOICE_META = {
  fruit: { label: '农场水果', short: '水果', empty: '仓库没有水果', placeholder: '请选择水果' },
  fish: { label: '河鱼（鱼桶）', short: '河鱼', empty: '鱼桶里没有鱼', placeholder: '请选择河鱼' },
  flower: { label: '鲜花（仓库）', short: '鲜花', empty: '仓库没有鲜花', placeholder: '请选择鲜花' },
};
const MOOD_MARK = { new: '…', waiting: '…', urge: '!', ready: '✓' };
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function createKitchen(depthLayer, { now, getSnapshot, open, run, announce, el, btn, fmtLeft }) {
  const body = document.getElementById('kitchen-body');
  const dialog = document.getElementById('kitchen-dialog');
  const status = document.getElementById('kitchen-status');
  const reviews = document.getElementById('kitchen-reviews');
  const tabs = dialog.querySelectorAll('[data-pane]');
  const rush = createKitchenRush(body, { el, now, getSnapshot, run, onOrders: () => switchTab('orders') });
  dialog.addEventListener('close', () => { if (!dialog.open) rush.hide(); });
  const node = el('div', 'garden-prop yard-kitchen-stall');
  node.dataset.ground = '.92';
  node.dataset.perspective = '';
  const entry = btn('', () => open(null), 'kitchen-stall-entry');
  entry.setAttribute('aria-label', '打开沙沙饭店');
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
  // 队尾可能在小院左界之外，键盘仍可通过店铺里的完整列表访问这些订单。
  const visibility = new IntersectionObserver(entries => {
    for (const item of entries) item.target.tabIndex = item.isIntersecting ? 0 : -1;
  });

  let tab = 'orders';
  const selectedChoices = { fruit: '', fish: '', flower: '' };
  let focusOrder = null;
  let prepSlot = null;
  let prepChoices = {};
  let submittingPrep = false;
  let sceneKey = '';
  let panelKey = '';
  let cachedMinute;
  let cachedQueue;
  let announcedMeal;

  for (const pick of tabs) pick.addEventListener('click', () => {
    if (tab !== pick.dataset.pane) switchTab(pick.dataset.pane);
  });

  function view(refresh = false) {
    const snapshot = getSnapshot();
    const kitchen = snapshot?.growth?.kitchen;
    const dishes = kitchen?.dishes ?? {};
    const growth = snapshot?.growth;
    const time = now();
    // 来客、催菜和离店都在整分钟发生。长队只在跨分钟或收到新库存时重算。
    const minute = Math.floor(time / 60_000);
    if (refresh || minute !== cachedMinute) {
      cachedMinute = minute;
      cachedQueue = snapshot ? kitchenQueue(kitchen, time).map(order => {
        const ready = order.ids.every(id => dishes[id] > 0);
        return { ...order, ready, mood: kitchenMood(order, time, ready) };
      }) : [];
    }
    const meal = kitchen && Number.isSafeInteger(kitchen.mealAfter) ? kitchenMealWindow(time) : null;
    return { kitchen, time, dishes, growth, queue: cachedQueue, meal };
  }

  const keyFor = ({ meal, queue }) => `${meal?.start ?? ''}|${queue.map(order => `${order.slot}:${order.index}:${order.mood[0]}`).join('|')}`;

  function dishSprite(id) {
    const index = DISH_IDS.indexOf(id);
    const node = el('span', 'kitchen-dish-sprite');
    if (index >= 24) node.classList.add('is-garden');
    else if (index >= 16) node.classList.add('is-ranch');
    else if (index >= 8) node.classList.add('is-extra');
    node.style.backgroundPosition = `${(index % 4) / 3 * 100}% ${Math.floor(index % 8 / 4) * 100}%`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function availableChoices(growth, kind) {
    if (kind === 'fruit') {
      const products = growth?.farm?.products ?? {};
      return FRUIT_LIST.filter(item => (products[item.id] ?? 0) > 0).map(item => ({ id: item.id, name: item.name, qty: products[item.id] }));
    }
    if (kind === 'fish') {
      const bag = growth?.fishing?.bag ?? {};
      return FISH_LIST.filter(item => (bag[item.id] ?? 0) > 0).map(item => ({ id: item.id, name: item.name, qty: bag[item.id] }));
    }
    if (kind === 'flower') {
      const products = growth?.farm?.products ?? {};
      return KITCHEN_FLOWERS.filter(item => (products[item.id] ?? 0) > 0).map(item => ({ id: item.id, name: item.name, qty: products[item.id] }));
    }
    return [];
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

  function resetPrep() {
    prepSlot = null;
    prepChoices = {};
  }

  function switchTab(id, slot = null) {
    resetPrep();
    if (id === 'cook') status.textContent = '';
    tab = id;
    focusOrder = slot;
    render();
    body.scrollTop = 0;
    dialog.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  function serveButton(order) {
    const serve = btn('上菜结账', async () => {
      const result = await run({ op: 'serve', slot: order.slot });
      if (result?.growthEvent && dialog.open && tab === 'cook' && focusOrder === order.slot) switchTab('orders');
    });
    serve.setAttribute('aria-label', `给${order.name}上菜结账，收取 ${order.price} 沙币`);
    serve.dataset.kitchenFocus = `serve-${order.slot}`;
    return serve;
  }

  function renderReviews(kitchen, time) {
    const current = readKitchen(kitchen, time);
    const score = kitchenRating(current);
    const stars = el('span', 'kitchen-stars', '★★★★★');
    stars.style.setProperty('--filled', `${score * 20}%`);
    stars.setAttribute('aria-hidden', 'true');
    const rating = el('strong', '', `${score.toFixed(1)} 分`);
    const totals = el('span', '', `好评 ${current.total} · 差评 ${current.badReviews}`);
    reviews.replaceChildren(stars, rating, totals);
    if (current.badReviews > (kitchen?.badReviews ?? 0)) {
      reviews.append(el('small', '', '新增差评将在下次同步时扣款'));
    }
  }

  function focusOrderControl(key) {
    body.querySelector(`[data-kitchen-focus="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function renderPrep(order, growth, dishes) {
    let plan = planKitchenOrder(order, dishes, prepChoices);
    const panel = el('section', 'kitchen-prep');
    panel.setAttribute('aria-label', `为${order.name}备齐并上菜`);
    const title = el('div', 'kitchen-prep-title');
    title.append(el('strong', '', '出餐清单'), el('strong', 'kitchen-price', `可得 ${order.price} 沙币`));
    panel.append(title, el('p', 'kitchen-prep-summary', `用已备好的菜 ${plan.ready.length} 道 · 现做 ${plan.cook.length} 道`));

    const poolByKind = {
      fruit: availableChoices(growth, 'fruit'),
      fish: availableChoices(growth, 'fish'),
      flower: availableChoices(growth, 'flower'),
    };
    for (const { id: dish, kind } of plan.choiceDishes) {
      const meta = CHOICE_META[kind];
      const options = poolByKind[kind];
      const selected = prepChoices[dish];
      const label = el('label', 'kitchen-fruit-select', `${KITCHEN_RECIPES[dish].name}用的${meta.short}`);
      const input = el('select');
      input.dataset.kitchenFocus = `${kind}-${dish}-${order.slot}`;
      const hasOption = options.some(item => item.id === selected);
      const placeholder = el('option', '', options.length ? meta.placeholder : meta.empty);
      placeholder.value = '';
      placeholder.disabled = true;
      input.append(placeholder);
      for (const item of options) {
        const option = el('option', '', `${item.name} · 库存 ${item.qty}`);
        option.value = item.id;
        input.append(option);
      }
      input.value = hasOption ? selected : '';
      input.disabled = !options.length || submittingPrep;
      input.addEventListener('change', () => {
        prepChoices[dish] = input.value;
        plan = planKitchenOrder(order, dishes, prepChoices);
        updateIngredients();
      });
      label.append(input);
      panel.append(label);
    }

    const ingredients = el('div', 'kitchen-ingredients kitchen-prep-ingredients');
    panel.append(ingredients);

    const actions = el('div', 'kitchen-prep-actions');
    const cancel = btn('取消', () => {
      resetPrep();
      render();
      focusOrderControl(`prep-${order.slot}`);
    }, 'growth-pick');
    cancel.disabled = submittingPrep;
    const confirm = btn('确认上菜', async () => {
      const payload = { op: 'prepare-serve', slot: order.slot, choices: { ...prepChoices }, fruits: { ...prepChoices }, quote: plan.quote };
      submittingPrep = true;
      render();
      try {
        const result = await run(payload);
        if (result?.growthEvent && prepSlot === order.slot) resetPrep();
      } finally {
        submittingPrep = false;
        render();
        if (prepSlot === order.slot) focusOrderControl(`confirm-${order.slot}`);
      }
    });
    confirm.dataset.kitchenFocus = `confirm-${order.slot}`;

    function updateIngredients() {
      const missingChoice = plan.choiceDishes.find(({ id: dish, kind }) => !poolByKind[kind].some(item => item.id === prepChoices[dish]));
      let short = false;
      ingredients.replaceChildren();
      for (const [id, amount] of Object.entries(plan.needs)) {
        const have = kitchenStock(growth, id)?.[id] ?? 0;
        const name = kitchenIngredientName(id);
        const missing = have < amount;
        short ||= missing;
        ingredients.append(el('span', missing ? 'is-missing' : '', `${name} ×${amount}（${missing ? '缺 ' + (amount - have) : '库存 ' + have}）`));
      }
      if (!ingredients.childElementCount && !missingChoice) ingredients.textContent = '无需额外食材';
      ingredients.hidden = !ingredients.textContent;
      confirm.disabled = Boolean(missingChoice) || short || submittingPrep;
      if (submittingPrep) confirm.textContent = '正在上菜…';
      else if (missingChoice) confirm.textContent = CHOICE_META[missingChoice.kind].placeholder;
      else if (short) confirm.textContent = '食材不足';
      else confirm.textContent = '确认上菜';
    }

    updateIngredients();
    actions.append(cancel, confirm);
    panel.append(actions);
    return panel;
  }

  function renderOrders({ time, dishes, queue, kitchen, growth, meal }) {
    const next = nextKitchenArrival(time, kitchen);
    if (meal?.start != null) {
      const alert = el('div', 'kitchen-meal-alert');
      alert.append(el('strong', '', '饭点到了'), timer(meal.end, '还有 ', time),
        el('small', '', '十分钟内陆续来五桌，饭点客人只等一小时。'));
      body.append(alert);
    }
    const schedule = el('div', 'kitchen-schedule');
    schedule.append(el('strong', '', `下一位 ${clock.format(next)} 到店`), timer(next, '还有 ', time));
    body.append(schedule, el('p', 'kitchen-hours', `饭点客人等 1 小时，其他客人等 12 小时。超时给差评并离店，每条扣 ${KITCHEN_FINE} 沙币。`));
    if (!queue.length) {
      const empty = el('div', 'kitchen-empty');
      empty.append(dishSprite('carrotBun'), dishSprite('pumpkinPorridge'), dishSprite('fruitPie'),
        el('strong', '', '暂时没有客人候餐'), btn('去灶台备菜', () => switchTab('cook')));
      body.append(empty);
    }
    for (const order of queue) {
      const card = el('article', `kitchen-ticket is-${order.mood[0]}${order.meal ? ' is-meal' : ''}`);
      if (order.slot === focusOrder) card.classList.add('is-selected');
      const head = el('div', 'kitchen-ticket-head');
      const who = el('div', 'kitchen-ticket-who');
      who.append(el('strong', '', order.name), el('span', '', order.meal ? `${order.group} · 饭点` : order.group));
      head.append(guestSprite(order.index, 'kitchen-guest-avatar'), who, timer(order.expires, '距差评 ', time));
      const requested = el('ul', 'kitchen-request');
      for (const id of order.ids) {
        const item = el('li', dishes[id] ? 'is-plated' : '');
        item.append(dishSprite(id), el('span', '', KITCHEN_RECIPES[id].name), el('small', '', dishes[id] ? '已备好' : '待做'));
        requested.append(item);
      }
      card.append(head, el('p', 'kitchen-quote', `「${order.mood[1]}」`), requested);
      if (prepSlot === order.slot) {
        card.append(renderPrep(order, growth, dishes));
      } else {
        const foot = el('div', 'kitchen-ticket-foot');
        const action = order.ready ? serveButton(order) : btn('备齐并上菜', () => {
          prepSlot = order.slot;
          prepChoices = {};
          render();
          const panel = body.querySelector('.kitchen-prep');
          panel?.scrollIntoView({ block: 'nearest' });
          const control = panel?.querySelector('select:not(:disabled)')
            ?? panel?.querySelector('[data-kitchen-focus^="confirm-"]:not(:disabled)')
            ?? panel?.querySelector('button:not(:disabled)');
          control?.focus({ preventScroll: true });
        });
        if (!order.ready) action.dataset.kitchenFocus = `prep-${order.slot}`;
        foot.append(el('strong', 'kitchen-price', `${order.price} 沙币`), action);
        card.append(foot);
      }
      body.append(card);
    }
    body.append(el('p', 'kitchen-hours', '饭点为北京时间 12:00–12:10 和 17:00–17:10。'));
  }

  function renderRecipes({ growth, dishes, queue, time }) {
    const order = queue.find(item => item.slot === focusOrder);
    if (order) {
      const summary = el('div', 'kitchen-summary');
      const info = el('div');
      const count = order.ids.filter(id => dishes[id]).length;
      info.append(el('strong', '', `${order.name} · 已备 ${count}/${order.ids.length}`), timer(order.expires, '距差评 ', time));
      summary.append(guestSprite(order.index, 'kitchen-guest-avatar'), info);
      if (order.ready) summary.append(serveButton(order));
      summary.append(el('span', '', order.ids.map(id => KITCHEN_RECIPES[id].name).join('、') + ` · ${order.price} 沙币`));
      body.append(summary);
    } else if (focusOrder !== null) {
      body.append(el('p', 'growth-hint', '这桌已结账或离店，没用完的菜会留在备餐架上。'));
    }
    const updaters = { fruit: [], fish: [], flower: [] };
    const stack = el('div', 'kitchen-choice-stack');
    for (const kind of ['fruit', 'fish', 'flower']) {
      const meta = CHOICE_META[kind];
      const options = availableChoices(growth, kind);
      if (!options.some(item => item.id === selectedChoices[kind])) selectedChoices[kind] = options[0]?.id ?? '';
      const label = el('label', 'kitchen-fruit-select', meta.label);
      const select = el('select');
      select.dataset.kitchenFocus = kind;
      if (!options.length) {
        select.disabled = true;
        select.append(el('option', '', meta.empty));
      }
      for (const item of options) {
        const option = el('option', '', `${item.name} ×${item.qty}`);
        option.value = item.id;
        select.append(option);
      }
      if (selectedChoices[kind]) select.value = selectedChoices[kind];
      // 保留原生下拉框，避免移动端在选完后因重建和恢复焦点而再次弹出选择器。
      select.addEventListener('change', () => {
        selectedChoices[kind] = select.value;
        for (const update of updaters[kind]) update();
      });
      label.append(select);
      stack.append(label);
    }
    body.append(stack, el('p', 'kitchen-guide', '柳随风采集树果，农场供应蔬果、小麦与鲜花，河边垂钓供应鱼桶河鱼（不碰鱼缸）。牧场可收蛋、奶和松露，动物出栏可得鲜肉。数量为库存 / 所需。'));
    // 按点单顺序置顶，做好一道后保留原位，避免连续点击时误做下一道。
    const ids = order ? [...order.ids, ...DISH_IDS.filter(id => !order.ids.includes(id))] : DISH_IDS;
    for (const id of ids) {
      const recipe = KITCHEN_RECIPES[id];
      const kind = kitchenChoiceKind(recipe);
      const requested = order?.ids.includes(id);
      const row = el('div', 'kitchen-recipe');
      if (requested && !dishes[id]) row.classList.add('is-requested');
      const info = el('div');
      const title = el('div', 'kitchen-recipe-title');
      title.append(el('strong', '', recipe.name),
        el('small', '', requested && !dishes[id] ? '本桌待做' : `已备 ${dishes[id] ?? 0}`));
      const ingredients = el('div', 'kitchen-ingredients');
      const full = (dishes[id] ?? 0) >= KITCHEN_DISH_LIMIT;
      const cook = btn('', () => run({ op: 'cook', id, ...(kind ? { [kind]: selectedChoices[kind] } : {}) }));
      cook.dataset.kitchenFocus = `recipe-${id}`;

      function updateIngredients() {
        const chosen = kind ? selectedChoices[kind] : '';
        let missing = false;
        ingredients.replaceChildren();
        for (const [key, qty] of Object.entries(kitchenIngredients(recipe, chosen))) {
          const have = kitchenStock(growth, key)?.[key] ?? 0;
          const name = kitchenIngredientName(key);
          if (have < qty) missing = true;
          ingredients.append(el('span', have < qty ? 'is-missing' : '', `${name} ${have}/${qty}`));
        }
        if (kind && !chosen) {
          missing = true;
          ingredients.append(el('span', 'is-missing', `${CHOICE_META[kind].short} 0/1`));
        }
        cook.textContent = full ? '架已满' : missing ? '缺食材' : '做一份';
        cook.setAttribute('aria-label', `${recipe.name}，${cook.textContent}`);
        cook.disabled = full || missing;
      }

      updateIngredients();
      if (kind) updaters[kind].push(updateIngredients);
      info.append(title, ingredients);
      row.append(dishSprite(id), info, cook);
      body.append(row);
    }
  }

  function render(data = view()) {
    if (!dialog.open) return;
    panelKey = keyFor(data);
    if (prepSlot !== null && !data.queue.some(order => order.slot === prepSlot)) resetPrep();
    const focus = body.contains(document.activeElement) ? document.activeElement.dataset.kitchenFocus : null;
    for (const pick of tabs) {
      pick.setAttribute('aria-pressed', String(tab === pick.dataset.pane));
      if (pick.dataset.pane === 'orders') pick.textContent = `候餐队伍 · ${data.queue.length}`;
    }
    const rushTab = tab === 'rush';
    reviews.hidden = rushTab;
    dialog.classList.toggle('is-rush', rushTab);
    if (rushTab) {
      if (!getSnapshot()) {
        rush.hide();
        body.replaceChildren(el('p', 'growth-hint', '等后院同步好，就能开勺啦。'));
        return;
      }
      rush.show();
      return;
    }
    rush.hide();
    body.replaceChildren();
    if (!getSnapshot()) {
      body.append(el('p', 'growth-hint', '等后院同步好，就能开灶啦。'));
      return;
    }
    renderReviews(data.kitchen, data.time);
    if (tab === 'orders') renderOrders(data);
    else renderRecipes(data);
    if (focus) {
      const active = [...body.querySelectorAll('[data-kitchen-focus]:not(:disabled)')].find(button => button.dataset.kitchenFocus === focus)
        ?? body.querySelector('.kitchen-summary button')
        ?? dialog.querySelector('[aria-pressed="true"]');
      active?.focus({ preventScroll: true });
    }
  }

  function tick(refresh = false) {
    const data = view(refresh);
    const { queue, time, meal } = data;
    const nextKey = keyFor(data);
    const mealtime = meal?.start != null;
    if (mealtime && announcedMeal !== meal.start && !document.hidden && !(dialog.open && tab === 'rush')) {
      announcedMeal = meal.start;
      announce?.('饭点到了！接下来会陆续来客，饭点这批只等一小时。');
    }
    if (sceneKey !== nextKey) {
      sceneKey = nextKey;
      const first = queue[0];
      badge.hidden = !first && !mealtime;
      badge.textContent = mealtime ? `饭点 · ${queue.length} 桌候餐` : first ? `${first.name} · ${queue.length} 桌` : '';
      badge.classList.toggle('is-mealtime', mealtime);
      badge.classList.toggle('is-urging', Boolean(queue.some(order => order.mood[0] === 'urge')));
      entry.setAttribute('aria-label', mealtime ? `饭点到了，打开沙沙饭店，${queue.length} 桌候餐`
        : first ? `打开沙沙饭店，${first.name}等 ${queue.length} 桌客人` : '打开沙沙饭店');
      queueLayer.hidden = !queue.length;
      visibility.disconnect();
      queueLayer.replaceChildren(...queue.map((order, index) => {
        const guest = btn('', () => open(order.slot), `kitchen-guest is-${order.mood[0]}`);
        visibility.observe(guest);
        guest.style.setProperty('--q', String(index));
        guest.dataset.perspective = '';
        guest.dataset.ground = '.94';
        guest.title = `${order.name}：${order.mood[1]}`;
        guest.setAttribute('aria-label', `${order.name}，${order.mood[1]}，点击查看点单`);
        guest.append(guestSprite(order.index, 'kitchen-guest-sprite'), el('span', 'kitchen-guest-mark', MOOD_MARK[order.mood[0]] ?? '…'));
        return guest;
      }));
    }
    if (!dialog.open || tab === 'rush') return;
    if (refresh || panelKey !== nextKey) render(data);
    else body.querySelectorAll('.kitchen-timer').forEach(label => {
      const text = label.dataset.prefix + fmtLeft(Number(label.dataset.until) - time);
      if (label.textContent !== text) label.textContent = text;
    });
  }

  function select(slot = null) {
    resetPrep();
    tab = 'orders';
    focusOrder = slot;
    tick(true);
    body.scrollTop = 0;
    body.querySelector('.kitchen-ticket.is-selected')?.scrollIntoView({ block: 'nearest' });
  }

  return { tick, render, select };
}
