const GUESTS = {
  wukong: {
    name: '孙悟空', fallback: '🐵', arrival: 2100, color: '#ffdc7a', previewGift: 'peach',
    lines: ['俺老孙听说沙沙的后院很漂亮，特来参观一下！', '好一棵银杏！连俺的筋斗云都想在这儿多歇一会儿。'],
    parting: '顺便带个蟠桃给沙沙仙女，尝尝鲜！',
  },
  daiyu: {
    name: '林黛玉', fallback: '🌸', arrival: 3800, color: '#ffd1df',
    lines: ['我沿着河慢慢走来，倒数沙沙院里的风最温柔。', '这样的好景，合该坐一会儿，听听树叶说话。', '沙沙若得空，咱们下回一起看花。'],
  },
  guanyu: {
    name: '关羽', fallback: '🐎', arrival: 1900, color: '#f6ce9e', previewGift: 'old-coin',
    lines: ['关某路过此地，赤兔听见风铃，自己便慢了下来。', '沙沙姑娘好。此处风景甚好，值得驻足。'],
    parting: '这枚旧铜钱随关某走过不少地方，今日留在沙沙的院中。',
  },
  gojo: {
    name: '五条悟', fallback: '🕶️', arrival: 1000, color: '#a9d3ff',
    lines: ['哟，沙沙！这就是传说中让人想翘课的后院？', '我宣布，这里的松弛感是特级。', '连我都想在树下放个假，下次带甜点来。'],
  },
  naruto: {
    name: '漩涡鸣人', fallback: '🍥', arrival: 1000, color: '#ffb375', previewGift: 'ninja-ramen',
    lines: ['沙沙！我沿着河跑过来的，这里真适合修炼！', '不过今天的任务是让沙沙开心，先休息一下吧！'],
    parting: '这碗忍者拉面留给你，记得趁热吃！',
  },
};

const GIFTS = {
  peach: { name: '蟠桃', glyph: '🍑' },
  'old-coin': { name: '旧铜钱', glyph: '🪙' },
  'ninja-ramen': { name: '忍者拉面', glyph: '🍜' },
};
const visitTime = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

export function createVisitors(scene, { fx, refresh, claim, previewItem }) {
  const layer = scene.querySelector('#visitor-layer');
  const logToggle = scene.querySelector('#visit-log-toggle');
  const logPanel = scene.querySelector('#visit-log-panel');
  const logList = scene.querySelector('#visit-log-list');
  const logStatus = scene.querySelector('#visit-log-status');
  let current;
  let records = [];
  let renderedLog;
  let latestTime = 0;
  let shownSlot;
  let refreshTimer;
  let startTimer;
  let previewTimer;
  let previewing = false;
  let actor;
  let giftButton;
  let groundSlot;
  let departedSlot;
  let nextLine;
  const cues = [];

  function clearActor() {
    cues.splice(0).forEach(clearTimeout);
    if (actor?.contains(document.activeElement)) scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
    actor?.remove();
    actor = null;
    nextLine = null;
  }

  function clearGift() {
    if (giftButton === document.activeElement) scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
    giftButton?.remove();
    giftButton = null;
    groundSlot = null;
  }

  function showLog(open) {
    logPanel.hidden = !open;
    logToggle.setAttribute('aria-expanded', String(open));
  }

  function renderHistory(log) {
    logStatus.textContent = log.length ? '' : '还没有访客来过。';
    const data = JSON.stringify(log);
    if (data === renderedLog) return;
    renderedLog = data;
    records = [...log].sort((a, b) => b.slot - a.slot);
    const focusedSlot = logList.contains(document.activeElement) ? document.activeElement.dataset.visitSlot : null;
    const rows = records.map(record => {
      const row = document.createElement('li');
      const details = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = GUESTS[record.id]?.name ?? '访客';
      const timestamp = document.createElement('time');
      const date = new Date(record.at);
      timestamp.dateTime = date.toISOString();
      timestamp.textContent = visitTime.format(date);
      const status = document.createElement('small');
      const gift = GIFTS[record.gift?.id];
      status.textContent = gift ? `${gift.glyph} ${gift.name} · ${record.claimed ? '已领取' : '待领取'}` : '来院里坐了坐';
      details.append(name, timestamp, status);
      row.append(details);
      if (gift && !record.claimed) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button hang shop-use';
        button.textContent = '领取';
        button.setAttribute('aria-label', `领取${name.textContent}留下的${gift.name}`);
        button.dataset.visitSlot = record.slot;
        button.addEventListener('click', async () => {
          button.disabled = true;
          await claim(record.slot);
          if (button.isConnected) button.disabled = false;
        });
        row.append(button);
      }
      return row;
    });
    logList.replaceChildren(...rows);
    if (focusedSlot && !logPanel.hidden) {
      (logList.querySelector(`button[data-visit-slot="${focusedSlot}"]`) ?? logToggle).focus({ preventScroll: true });
    }
  }

  logToggle.addEventListener('click', async () => {
    const open = logPanel.hidden;
    showLog(open);
    if (open && !await refresh() && !logPanel.hidden) logStatus.textContent = '暂时没能更新访客记录，请稍后再试。';
  });
  logToggle.parentElement.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || logPanel.hidden) return;
    event.stopPropagation();
    showLog(false);
    logToggle.focus();
  });
  document.addEventListener('click', event => {
    if (!logToggle.contains(event.target) && !logPanel.contains(event.target)) showLog(false);
  });
  // 访客按整点排期，开场/收场由 update() 排好定时器；不再每 15 秒轮询。
  // 云函数 V2 按实例存活时长计费，周期性请求会让实例一直不销毁。

  function sparkle(node, color, kind = 'star') {
    const box = node.getBoundingClientRect();
    const yard = scene.getBoundingClientRect();
    fx.burst(box.left - yard.left + box.width / 2, box.top - yard.top + box.height * .52, kind, 18, color);
  }

  function dropGift(id, collect, label = '领取') {
    const gift = GIFTS[id];
    if (!gift || giftButton) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visitor-gift';
    const glyph = document.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = gift.glyph;
    button.append(glyph, `${label}${gift.name}`);
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      const claimed = await collect();
      if (button !== giftButton) return;
      if (claimed) clearGift();
      else {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    });
    giftButton = button;
    layer.append(button);
    sparkle(button, '#ffd470');
  }

  function showGroundGift() {
    if (previewing) return;
    const record = records.find(entry => entry.gift && !entry.claimed && (entry.slot !== current?.slot || entry.slot === departedSlot));
    if (record?.slot === groundSlot || (!record && !giftButton)) return;
    clearGift();
    if (record) {
      groundSlot = record.slot;
      dropGift(record.gift.id, () => claim(record.slot));
    }
  }

  function startVisit(visit, deadline) {
    const guest = GUESTS[visit.id];
    if (previewing || document.hidden || deadline - performance.now() < guest.arrival + 14000 || shownSlot === visit.slot) return;
    if (document.querySelector('dialog[open]')) {
      startTimer = setTimeout(() => startVisit(current, deadline), 1400);
      return;
    }
    shownSlot = visit.slot;
    drawVisit(visit.id, Boolean(visit.gift), () => {
      departedSlot = visit.slot;
      showGroundGift();
    });
  }

  function drawVisit(id, hasGift, leaveGift) {
    const guest = GUESTS[id];
    const lines = hasGift && guest.parting ? [...guest.lines, guest.parting] : guest.lines;
    const figure = document.createElement('div');
    figure.className = 'visitor is-arriving';
    figure.dataset.guest = id;
    figure.style.setProperty('--arrival', `${guest.arrival}ms`);
    figure.style.setProperty('--visitor-accent', guest.color);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visitor-portrait';
    button.setAttribute('aria-label', `和${guest.name}说话`);
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', () => {
      const fallback = document.createElement('span');
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = guest.fallback;
      image.replaceWith(fallback);
    }, { once: true });
    image.src = `./visitors/${id}.webp`;
    button.append(image);
    const name = document.createElement('span');
    name.className = 'visitor-name';
    name.textContent = guest.name;
    name.setAttribute('aria-hidden', 'true');
    const bubble = document.createElement('p');
    bubble.className = 'visitor-speech';
    bubble.setAttribute('role', 'status');
    figure.append(button, name, bubble);
    layer.append(figure);
    actor = figure;
    let line = 0;
    nextLine = () => {
      bubble.textContent = `${guest.name}：${lines[line]}`;
      line = (line + 1) % lines.length;
    };
    button.addEventListener('click', () => {
      nextLine?.();
      sparkle(button, guest.color, 'heart');
    });
    cues.push(setTimeout(() => {
      figure.classList.remove('is-arriving');
      sparkle(button, guest.color, id === 'daiyu' ? 'heart' : 'star');
      nextLine();
    }, guest.arrival));
    for (let i = 1; i < lines.length; i += 1) {
      cues.push(setTimeout(() => nextLine(), guest.arrival + i * 3800));
    }
    cues.push(setTimeout(() => {
      leaveGift();
      figure.classList.add('is-leaving');
      button.disabled = true;
    }, guest.arrival + 11700));
    cues.push(setTimeout(clearActor, guest.arrival + 13200));
  }

  // 断网时按 30/60/120/240 秒退避，别用固定的 12 秒重试去反复拉起实例。
  let retryFailures = 0;
  async function refreshWhenDue() {
    if (document.hidden) return;
    const ok = await refresh();
    if (ok) {
      retryFailures = 0;
      return;
    }
    retryFailures += 1;
    refreshTimer = setTimeout(refreshWhenDue, Math.min(30000 * 2 ** (retryFailures - 1), 240000));
  }

  function stopPreview() {
    if (!previewing) return;
    previewing = false;
    clearTimeout(previewTimer);
    clearActor();
    clearGift();
    showGroundGift();
  }

  function preview(id) {
    if (!Object.hasOwn(GUESTS, id)) return;
    clearTimeout(startTimer);
    clearTimeout(previewTimer);
    clearActor();
    clearGift();
    previewing = true;
    const gift = GUESTS[id].previewGift;
    drawVisit(id, Boolean(gift), () => dropGift(gift, () => {
      previewItem(gift);
      return true;
    }, '试领'));
    previewTimer = setTimeout(stopPreview, 45000);
  }

  function update(visit, serverTime, nextVisitAt, log) {
    renderHistory(log);
    if (serverTime < latestTime) return;
    clearTimeout(refreshTimer);
    clearTimeout(startTimer);
    if (!Number.isFinite(serverTime)) return;
    latestTime = serverTime;
    const live = Object.hasOwn(GUESTS, visit?.id) ? visit : null;
    if (current?.slot !== live?.slot) {
      if (live) stopPreview();
      if (!previewing) clearActor();
    }
    current = live;
    if (live && !previewing) {
      startVisit(live, performance.now() + live.endsAt - serverTime);
    }
    showGroundGift();
    const nextCheck = live?.endsAt ?? nextVisitAt;
    if (Number.isFinite(nextCheck)) refreshTimer = setTimeout(refreshWhenDue, Math.max(250, nextCheck - serverTime + 125));
  }

  // 首屏同步会由 update() 排好下一次整点；万一失败，隔 90 秒再兜底一次。
  refreshTimer = setTimeout(refreshWhenDue, 90000);
  return { update, preview, stopPreview, guests: Object.entries(GUESTS).map(([id, guest]) => ({ id, name: guest.name })) };
}
