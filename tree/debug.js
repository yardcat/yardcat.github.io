import { requestMahjongRecords } from './shared-garden.js?v=3.5.5';

const LOG_LIMIT = 40;
const BARRAGE_LIMIT = 100;
const TITLE_CLICKS = 5;
const MAX_CLICK_GAP = 1200;
const TAP_SLOP = 10;
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium', hour12: false });
const mahjongDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
const mahjongTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const mahjongReasons = {
  playing: '进行中', cleared: '通关', failed: '未过关', left: '收手', expired: '超时结算', abandoned: '已放弃',
};
const mahjongModes = { garden: '后院', free: '独立' };

export function mountGardenDebug({ snapshot, refresh, barrage, setTreeAge, setLeaf, sky, seasons, visitors, catalog, previewItem, previewOutfit }) {
  const panel = document.querySelector('#debug-panel');
  const title = document.querySelector('#care-title');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'debug-title-trigger';
  toggle.textContent = title.textContent;
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', 'false');
  title.replaceChildren(toggle);
  const version = document.querySelector('#version-badge');
  const periodPanel = document.querySelector('#time-switch');
  const age = document.querySelector('#debug-age-hours');
  const liveState = document.querySelector('#debug-snapshot');
  const log = document.querySelector('#debug-log');
  const logTotal = document.querySelector('#debug-log-total');
  const barrageDetails = document.querySelector('#debug-barrage');
  const barrageTotal = document.querySelector('#debug-barrage-total');
  const barrageList = document.querySelector('#debug-barrage-list');
  const mahjongDetails = document.querySelector('#debug-mahjong');
  const mahjongRefresh = document.querySelector('#debug-mahjong-refresh');
  const mahjongStatus = document.querySelector('#debug-mahjong-status');
  const mahjongTable = mahjongDetails.querySelector('table');
  const reload = document.querySelector('#debug-refresh');
  const reopen = document.querySelector('#debug-reopen');
  const guestSelect = document.querySelector('#debug-visitor');
  const history = [];
  let lastRenderedEntry = null;

  function show(canShow) {
    panel.hidden = periodPanel.hidden = version.hidden = !canShow;
    reopen.hidden = true;
    toggle.setAttribute('aria-expanded', String(canShow));
    if (!canShow) return;
    render();
    renderBarrage();
    loadMahjongRecords();
  }

  function runPreview(action) {
    show(false);
    reopen.hidden = false;
    reopen.focus({ preventScroll: true });
    action();
  }

  visitors.guests.forEach(guest => guestSelect.add(new Option(guest.name, guest.id)));
  document.querySelector('#debug-visitor-form').addEventListener('submit', event => {
    event.preventDefault();
    runPreview(() => visitors.preview(guestSelect.value));
  });
  reopen.addEventListener('click', () => {
    show(true);
    guestSelect.focus({ preventScroll: true });
  });

  function buildCatalog(listId, entries, label, artwork) {
    document.querySelector(`#${listId}-total`).textContent = String(entries.length);
    const rows = entries.map(entry => {
      const row = document.createElement('li');
      const art = artwork(entry);
      art.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.textContent = entry.name;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', `${label}${entry.name}`);
      button.addEventListener('click', () => runPreview(() => previewItem(entry.id)));
      row.append(art, name, button);
      return row;
    });
    document.querySelector(`#${listId}`).replaceChildren(...rows);
  }

  buildCatalog('debug-goods', catalog.goods, '试用', catalog.goodsIcon);
  buildCatalog('debug-loot', catalog.loot, '预览', entry => catalog.treasureIcon(entry.id, entry.stars));

  const outfitSelectors = [...panel.querySelectorAll('[data-debug-outfit]')];
  outfitSelectors.forEach(select => select.addEventListener('change', () => {
    runPreview(() => previewOutfit(select.dataset.debugOutfit, select.value));
  }));

  function record(label, data = {}) {
    const entry = { at: Date.now(), label, data };
    history.unshift(entry);
    if (history.length > LOG_LIMIT) history.pop();
    if (!panel.hidden) console.debug('[garden:debug]', label, data);
    render();
  }

  function render() {
    if (panel.hidden) return;
    const current = JSON.stringify(snapshot(), null, 2);
    if (liveState.textContent !== current) liveState.textContent = current;
    if (lastRenderedEntry === history[0]) return;
    lastRenderedEntry = history[0];
    logTotal.textContent = String(history.length);
    log.textContent = history.map(entry =>
      `${time.format(entry.at)} ${entry.label} ${JSON.stringify(entry.data)}`).join('\n');
  }

  function renderBarrage() {
    if (panel.hidden) return;
    const messages = barrage.list()
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    barrageTotal.textContent = messages.length > BARRAGE_LIMIT
      ? `${BARRAGE_LIMIT} / ${messages.length}` : String(messages.length);
    if (!barrageDetails.open) return;

    const items = messages.slice(0, BARRAGE_LIMIT).map(message => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = message.text;
      button.title = '在小院里试播';
      button.addEventListener('click', () => {
        barrage.preview(message);
        record('试播弹幕', { id: message.id });
      });
      const postedAt = new Date(Number(message.createdAt));
      if (Number(message.createdAt) > 0 && Number.isFinite(postedAt.getTime())) {
        const timestamp = document.createElement('time');
        timestamp.dateTime = postedAt.toISOString();
        timestamp.textContent = time.format(postedAt);
        button.append(timestamp);
      }
      item.append(button);
      return item;
    });
    if (!items.length) {
      const empty = document.createElement('li');
      empty.className = 'is-empty';
      empty.textContent = '当前没有弹幕。可以重新拉取或试播示例。';
      items.push(empty);
    }
    barrageList.replaceChildren(...items);
  }

  async function loadMahjongRecords() {
    if (panel.hidden || !mahjongDetails.open || mahjongRefresh.disabled) return;
    mahjongRefresh.disabled = true;
    mahjongStatus.textContent = '正在读取记录…';
    try {
      const { date, records } = await requestMahjongRecords();
      const formatTime = timestamp => {
        const day = mahjongDate.format(timestamp);
        const clock = mahjongTime.format(timestamp);
        return day === date ? clock : `${day} ${clock}`;
      };
      const rows = records.map(({ mode, startedAt, endedAt, points, reason }) => {
        const row = document.createElement('tr');
        const cells = [
          mahjongModes[mode] ?? '后院',
          Number.isFinite(startedAt) ? formatTime(startedAt) : '未记录',
          Number.isFinite(endedAt) ? formatTime(endedAt) : '—',
          Number.isFinite(points) ? points.toLocaleString('zh-CN') : '—',
          mahjongReasons[reason] ?? '已结束',
        ];
        for (const value of cells) row.insertCell().textContent = value;
        return row;
      });
      mahjongTable.tBodies[0].replaceChildren(...rows);
      mahjongTable.hidden = !rows.length;
      mahjongStatus.textContent = `${date} · 北京时间 · ${rows.length ? `${rows.length} 场` : '暂无记录'}`;
    } catch {
      mahjongTable.hidden = true;
      mahjongStatus.textContent = '暂时无法读取记录，请刷新麻将记录重试。';
    } finally {
      mahjongRefresh.disabled = false;
    }
  }

  const ageButtons = [...panel.querySelectorAll('[data-tree-age]')];
  const leafButtons = [...panel.querySelectorAll('[data-leaf]')];
  const periodButtons = [...periodPanel.querySelectorAll('[data-period]')];
  const seasonButtons = [...panel.querySelectorAll('button[data-season]')];
  const weatherButtons = [...panel.querySelectorAll('button[data-weather]')];

  function press(buttons, key, value) {
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset[key] === value)));
  }

  function changeAge(hours) {
    age.value = hours ?? '';
    press(ageButtons, 'treeAge', hours === null ? 'auto' : String(hours));
    setTreeAge(hours);
    record('预览树龄', { hours });
  }

  function changeLeaf(leaf) {
    press(leafButtons, 'leaf', leaf);
    setLeaf(leaf === 'auto' ? null : leaf);
    record('预览树叶', { leaf });
  }

  function changePeriod(period) {
    press(periodButtons, 'period', period);
    sky.setOverride(period === 'auto' ? null : period);
    record('预览时段', { period });
  }

  function changeSeason(season) {
    press(seasonButtons, 'season', season);
    seasons.setOverride(season);
    record('预览四季', { season });
  }

  function changeWeather(weather) {
    press(weatherButtons, 'weather', weather);
    seasons.setWeatherOverride(weather);
    record('预览天气', { weather });
  }

  ageButtons.forEach(button => button.addEventListener('click', () => {
    changeAge(button.dataset.treeAge === 'auto' ? null : Number(button.dataset.treeAge));
  }));
  leafButtons.forEach(button => button.addEventListener('click', () => changeLeaf(button.dataset.leaf)));
  periodButtons.forEach(button => button.addEventListener('click', () => changePeriod(button.dataset.period)));
  seasonButtons.forEach(button => button.addEventListener('click', () => changeSeason(button.dataset.season)));
  weatherButtons.forEach(button => button.addEventListener('click', () => changeWeather(button.dataset.weather)));
  document.querySelector('#debug-custom-age').addEventListener('submit', event => {
    event.preventDefault();
    changeAge(age.valueAsNumber);
  });
  document.querySelector('#debug-reset').addEventListener('click', () => {
    visitors.stopPreview();
    outfitSelectors.forEach(select => { select.value = 'follow'; });
    previewOutfit();
    changeAge(null);
    changeLeaf('auto');
    changePeriod('auto');
    changeSeason('auto');
    changeWeather('auto');
  });
  document.querySelector('#debug-print').addEventListener('click', () => {
    console.info('[garden:debug] 庭院快照', snapshot());
    record('打印庭院快照');
  });
  document.querySelector('#debug-barrage-sample').addEventListener('click', () => {
    barrage.preview({ id: 'local-debug-sample', text: '河风吹过，银杏轻轻响。' });
    record('试播本地示例');
  });
  reload.addEventListener('click', async () => {
    reload.disabled = true;
    try {
      record('手动重新拉取');
      await refresh();
    } finally {
      reload.disabled = false;
    }
  });
  barrageDetails.addEventListener('toggle', renderBarrage);
  mahjongDetails.addEventListener('toggle', loadMahjongRecords);
  mahjongRefresh.addEventListener('click', loadMahjongRecords);
  let lastClickAt = -Infinity;
  let titleClicks = 0;
  function activateTitle() {
    const now = performance.now();
    titleClicks = now - lastClickAt <= MAX_CLICK_GAP ? titleClicks + 1 : 1;
    lastClickAt = now;
    if (titleClicks < TITLE_CLICKS) return;

    titleClicks = 0;
    show(panel.hidden);
    if (!panel.hidden) {
      const { top, bottom } = panel.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) panel.closest('.scene').scrollIntoView();
    }
  }
  toggle.addEventListener('click', activateTitle);

  // Cancel only stationary taps on the heading. Older mobile WebViews can
  // still magnify on double-tap when the heading uses touch-action.
  let tap;
  function stayedOnTitle(touch) {
    return tap && touch?.identifier === tap.id &&
      Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) <= TAP_SLOP &&
      toggle.contains(document.elementFromPoint(touch.clientX, touch.clientY));
  }
  toggle.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    tap = event.touches.length === 1 ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  toggle.addEventListener('touchmove', event => {
    if (event.touches.length !== 1 || !stayedOnTitle(event.touches[0])) tap = null;
  }, { passive: true });
  toggle.addEventListener('touchcancel', () => { tap = null; });
  toggle.addEventListener('touchend', event => {
    const tapped = event.cancelable && event.touches.length === 0 && stayedOnTitle(event.changedTouches[0]);
    tap = null;
    if (!tapped) return;
    event.preventDefault();
    activateTitle();
  }, { passive: false });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden || document.querySelector('dialog[open]')) return;
    const moveFocus = panel.contains(document.activeElement) || periodPanel.contains(document.activeElement);
    show(false);
    if (moveFocus) toggle.focus();
  });

  return { record, render, renderBarrage };
}
