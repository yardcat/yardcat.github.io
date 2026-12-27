import { guardShoePortrait } from './guard-pair.js?v=1.0.0';
import { GIFT_NAMES, TREASURE_COPY, VISITOR_COPY } from './garden-copy.mjs?v=1.10.0';
import { HOUR, LIU_GIFTS, MINUTE, VISIT_WINDOW, visitForSlot, visitSlotAt } from './visitor-schedule.mjs?v=1.0.1';
import { shashaOutfit, visitorImage } from './shasha-art.js?v=1.1.1';

const GUESTS = {
  wukong: { fallback: '🐵', arrival: 2100, color: '#ffdc7a' },
  daiyu: { fallback: '🌸', arrival: 3800, color: '#ffd1df' },
  guanyu: { fallback: '🐎', arrival: 1900, color: '#f6ce9e' },
  gojo: { fallback: '🕶️', arrival: 1000, color: '#a9d3ff' },
  naruto: { fallback: '🍥', arrival: 1000, color: '#ffb375' },
  'liu-suifeng': { fallback: '🛡️', arrival: 1600, color: '#f19ab9', previewGifts: LIU_GIFTS },
};

const GIFTS = {
  peach: { name: GIFT_NAMES.peach, glyph: '🍑' },
  'old-coin': { name: TREASURE_COPY['old-coin'].name, glyph: '🪙' },
  'ninja-ramen': { name: GIFT_NAMES['ninja-ramen'], glyph: '🍜' },
  ...Object.fromEntries(LIU_GIFTS.map(sprite => [sprite, { name: TREASURE_COPY[sprite].name, sprite }])),
};
const SPEECH_DURATION = 3800;
const READ_STAY = 30000;
const SUMMON_STAY = 30000;
const READ_VISIT_KEY = 'garden-visitor-read:v1';
const EXIT_DURATION = 1500;
const KISS_DURATION = 1250;
const visitTime = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

export function createVisitors(scene, { fx, refresh, fetchVisits, claim, previewItem, onStory, onPendingChange, showLiu = true }) {
  const canAppear = id => showLiu || id !== 'liu-suifeng';
  const layer = scene.querySelector('#visitor-layer');
  const menuToggle = document.querySelector('#pouch-toggle');
  const logDot = document.querySelector('#visit-log-dot');
  const guestsTabDot = document.querySelector('#guests-tab-dot');
  const logStatus = document.createElement('p');
  logStatus.className = 'pouch-status';
  logStatus.setAttribute('role', 'status');
  logStatus.textContent = '正在查看来访记录…';
  const logList = document.createElement('ul');
  logList.className = 'visit-log-pane';
  logList.setAttribute('aria-label', '后院访客记录');
  const logMore = document.createElement('button');
  logMore.type = 'button';
  logMore.className = 'pouch-shop button';
  logMore.textContent = '加载更早的来访';
  logMore.hidden = true;
  let logContainer = null;
  let current;
  let pending = [];
  let latestSlot;
  let projectedGift;
  let visitorClaims;
  let legacyLog = [];
  let latestTime = 0;
  let clockOffset;
  let history = [];
  let nextBefore = null;
  let historyLoading = false;
  let shownSlot;
  let refreshTimer;
  let startTimer;
  let nextVisitTimer;
  let previewTimer;
  let previewing = false;
  let actor;
  let outfit = '';
  let giftButton;
  let groundSlot;
  let departedSlot;
  let nextLine;
  let checkReading;
  let readingTimer;
  let departureTimer;
  let readingObserver;
  const cues = [];

  function readDeparture(slot) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(READ_VISIT_KEY));
      return saved?.slot === slot && Number.isFinite(saved.at) ? saved.at : null;
    } catch { return null; }
  }

  function saveDeparture(slot, at) {
    try { sessionStorage.setItem(READ_VISIT_KEY, JSON.stringify({ slot, at })); }
    catch { /* 浏览器无法保存时，当前页面仍照常告别。 */ }
  }

  function clearActor() {
    cues.splice(0).forEach(clearTimeout);
    clearTimeout(readingTimer);
    clearTimeout(departureTimer);
    readingObserver?.disconnect();
    readingObserver = null;
    if (actor?.contains(document.activeElement)) menuToggle?.focus({ preventScroll: true });
    actor?.remove();
    actor = null;
    nextLine = null;
    checkReading = null;
  }

  function clearGift() {
    if (giftButton === document.activeElement) menuToggle?.focus({ preventScroll: true });
    giftButton?.remove();
    giftButton = null;
    groundSlot = null;
  }

  function renderPendingBadge() {
    const count = pending.length;
    const text = count > 99 ? '99+' : String(count);
    for (const dot of [logDot, guestsTabDot]) {
      if (!dot) continue;
      dot.textContent = text;
      dot.hidden = count === 0;
    }
    onPendingChange?.(count);
  }

  function mountLog(container) {
    logContainer = container;
    container.replaceChildren(logStatus, logList, logMore);
    renderHistory();
    loadHistory();
  }

  function renderHistory() {
    logStatus.textContent = history.length ? '' : '还没有访客来过。';
    logMore.hidden = nextBefore === null;
    const focusedSlot = logList.contains(document.activeElement) ? document.activeElement.dataset.visitSlot : null;
    const rows = history.map(record => {
      const row = document.createElement('li');
      const details = document.createElement('span');
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'visit-story';
      name.addEventListener('click', () => onStory(record.id));
      name.textContent = VISITOR_COPY.guests[record.id]?.name ?? '访客';
      const timestamp = document.createElement('time');
      const date = new Date(record.at);
      timestamp.dateTime = date.toISOString();
      timestamp.textContent = visitTime.format(date);
      const status = document.createElement('small');
      const gift = GIFTS[record.gift?.id];
      if (gift) {
        const label = gift.glyph ? `${gift.glyph} ${gift.name}` : gift.name;
        status.textContent = `${label} · ${record.claimed ? '已领取' : '待领取'}`;
      } else {
        status.textContent = VISITOR_COPY.noGift;
      }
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
          if (await claim(record.slot)) {
            history = history.map(entry => entry.slot === record.slot ? { ...entry, claimed: true } : entry);
            pending = pending.filter(entry => entry.slot !== record.slot);
            renderPendingBadge();
            renderHistory();
          }
          if (button.isConnected) button.disabled = false;
        });
        row.append(button);
      }
      return row;
    });
    logList.replaceChildren(...rows);
    if (focusedSlot && logContainer?.isConnected) {
      logList.querySelector(`button[data-visit-slot="${focusedSlot}"]`)?.focus({ preventScroll: true });
    }
  }

  async function loadHistory(more = false) {
    if (historyLoading || (more && nextBefore === null)) return;
    if (!more && latestSlot === undefined && latestTime) {
      history = legacyLog;
      renderHistory();
      return;
    }
    historyLoading = true;
    logMore.disabled = true;
    logStatus.textContent = '正在查看来访记录…';
    try {
      const page = await fetchVisits(more ? nextBefore : undefined);
      const visits = new Map((more ? history : []).map(entry => [entry.slot, entry]));
      for (const entry of page.visits) visits.set(entry.slot, entry);
      history = [...visits.values()];
      nextBefore = page.nextBefore;
      renderHistory();
    } catch {
      logStatus.textContent = '暂时没能更新访客记录，请稍后再试。';
    } finally {
      historyLoading = false;
      logMore.disabled = false;
    }
  }

  logMore.addEventListener('click', () => loadHistory(true));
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
    if (gift.sprite) {
      glyph.className = 'treasure-icon';
      glyph.dataset.sprite = gift.sprite;
    } else {
      glyph.textContent = gift.glyph;
    }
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
    const currentIsLive = current && current.endsAt > Date.now() + clockOffset;
    const liveSlot = actor ? shownSlot : currentIsLive ? current.slot : null;
    const record = projectedGift ?? pending.find(entry => entry.slot !== liveSlot || entry.slot === departedSlot);
    if (record?.slot === groundSlot || (!record && !giftButton)) return;
    clearGift();
    if (record) {
      groundSlot = record.slot;
      dropGift(record.gift.id, () => claim(record.slot));
    }
  }

  function startVisit(visit, deadline) {
    if (previewing || document.hidden || deadline <= performance.now() || shownSlot === visit.slot) return;
    const readAt = readDeparture(visit.slot);
    const leaveGift = () => {
      departedSlot = visit.slot;
      // 本地排到的礼物先显示，领取时仍由服务端补记来访并校验资格。
      if (visit.gift && visit.slot > latestSlot) projectedGift = visit;
      showGroundGift();
    };
    // 隐藏期间保留整点排期和礼物，不写入已读时间，恢复后仍能正常来访。
    if (!canAppear(visit.id) || (readAt !== null && readAt <= Date.now())) {
      shownSlot = visit.slot;
      if (actor) clearActor();
      leaveGift();
      return;
    }
    if (document.querySelector('dialog[open]')) {
      startTimer = setTimeout(() => startVisit(visit, deadline), 1400);
      return;
    }
    if (actor) clearActor();
    shownSlot = visit.slot;
    const remaining = readAt === null ? deadline : Math.min(deadline, performance.now() + readAt - Date.now());
    drawVisit(visit.id, remaining, leaveGift, {
      browsed: readAt !== null,
      onRead: delay => saveDeparture(visit.slot, Date.now() + delay),
    });
  }

  function dressSendoff(image) {
    const selected = outfit;
    guardShoePortrait(selected).then(src => {
      if (outfit === selected) image.src = src;
    }, () => {
      if (outfit === selected && selected) {
        guardShoePortrait('').then(src => {
          if (outfit === selected) image.src = src;
        }).catch(() => {});
      }
    });
  }

  function createLiuSendoff(figure, bubble) {
    const kiss = document.createElement('img');
    kiss.className = 'visitor-kiss';
    kiss.alt = '';
    kiss.hidden = true;
    dressSendoff(kiss);
    const hearts = document.createElement('span');
    hearts.className = 'visitor-hearts';
    hearts.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i += 1) {
      const heart = document.createElement('i');
      heart.textContent = '♥';
      hearts.append(heart);
    }
    figure.append(kiss, hearts);
    return depart => {
      bubble.textContent = VISITOR_COPY.liuSendoff;
      if (kiss.naturalWidth) {
        kiss.hidden = false;
        figure.classList.add('is-kissing');
      }
      cues.push(setTimeout(() => {
        figure.classList.remove('is-kissing');
        kiss.hidden = true;
        depart();
      }, KISS_DURATION));
    };
  }

  function drawVisit(id, deadline, leaveGift, { browsed = false, onRead, invited = false } = {}) {
    const guest = GUESTS[id];
    const { name: guestName, lines } = VISITOR_COPY.guests[id];
    const stay = Math.max(0, deadline - performance.now());
    // 快到告别时间时直接显示访客，给告别留出完整的展示时间。
    const arrival = stay >= guest.arrival + SPEECH_DURATION ? guest.arrival : 0;
    const figure = document.createElement('div');
    figure.className = 'visitor';
    if (arrival) figure.classList.add('is-arriving');
    figure.dataset.guest = id;
    // 悟空乘云，其他访客按立绘脚底排序，忽略下方的姓名牌。
    if (id !== 'wukong') figure.dataset.ground = '.94';
    figure.style.setProperty('--arrival', `${arrival}ms`);
    figure.style.setProperty('--visitor-accent', guest.color);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visitor-portrait';
    button.dataset.foot = '';
    button.setAttribute('aria-label', `和${guestName}说话`);
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', () => {
      const fallback = document.createElement('span');
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = guest.fallback;
      image.replaceWith(fallback);
    }, { once: true });
    image.src = visitorImage(id);
    button.append(image);
    const name = document.createElement(previewing && !invited ? 'span' : 'button');
    name.className = 'visitor-name';
    name.textContent = guestName;
    if (!previewing || invited) {
      name.type = 'button';
      name.setAttribute('aria-label', '打开' + guestName + '的故事');
      name.addEventListener('click', () => onStory(id));
    }
    const bubble = document.createElement('p');
    bubble.className = 'visitor-speech';
    bubble.setAttribute('role', 'status');
    figure.append(button, name, bubble);
    const sendoff = id === 'liu-suifeng' ? createLiuSendoff(figure, bubble) : null;
    layer.append(figure);
    actor = figure;
    let line = 0;
    let lastLineVisible = false;
    let leaving = false;
    let inView = !window.IntersectionObserver;
    const canRead = () => inView && !document.hidden && !document.querySelector('dialog[open]');
    checkReading = () => {
      clearTimeout(readingTimer);
      if (browsed || leaving || !lastLineVisible || !canRead()) return;
      readingTimer = setTimeout(() => {
        if (actor !== figure || !canRead()) return;
        browsed = true;
        const delay = Math.max(0, Math.min(READ_STAY, deadline - performance.now()));
        onRead?.(delay);
        clearTimeout(departureTimer);
        departureTimer = setTimeout(farewell, delay);
      }, SPEECH_DURATION);
    };
    if (window.IntersectionObserver) {
      readingObserver = new IntersectionObserver(([entry]) => {
        if (actor !== figure) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= .5;
        if (inView === visible) return;
        inView = visible;
        checkReading?.();
      }, { threshold: .5 });
      readingObserver.observe(bubble);
    }
    nextLine = () => {
      bubble.textContent = `${guestName}：${lines[line]}`;
      lastLineVisible = line === lines.length - 1;
      line = (line + 1) % lines.length;
      checkReading?.();
    };
    button.addEventListener('click', () => {
      nextLine?.();
      sparkle(button, guest.color, 'heart');
    });
    cues.push(setTimeout(() => {
      figure.classList.remove('is-arriving');
      sparkle(button, guest.color, id === 'daiyu' ? 'heart' : 'star');
      nextLine?.();
    }, arrival));
    for (let i = 1; i < lines.length; i += 1) {
      const at = arrival + i * SPEECH_DURATION;
      if (at < stay) cues.push(setTimeout(() => nextLine?.(), at));
    }
    function farewell() {
      leaving = true;
      clearTimeout(readingTimer);
      nextLine = null;
      button.disabled = true;
      bubble.textContent = `${guestName}：${VISITOR_COPY.farewell}`;
      function depart() {
        if (!sendoff) leaveGift();
        figure.classList.add('is-leaving');
        cues.push(setTimeout(() => {
          if (sendoff) leaveGift();
          clearActor();
        }, EXIT_DURATION));
      }
      cues.push(setTimeout(() => {
        if (sendoff) sendoff(depart);
        else depart();
      }, SPEECH_DURATION));
    }
    departureTimer = setTimeout(farewell, stay);
  }

  // 断网时按 30/60/120/240 秒退避，别用固定的 12 秒重试去反复拉起实例。
  let retryFailures = 0;
  async function refreshWhenDue() {
    refreshTimer = undefined;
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
    scheduleVisit();
  }

  function preview(id, fixedStay, invited = false) {
    if (!Object.hasOwn(GUESTS, id) || !canAppear(id)) return;
    clearTimeout(startTimer);
    clearTimeout(previewTimer);
    clearActor();
    clearGift();
    previewing = true;
    const { arrival, previewGifts } = GUESTS[id];
    const gift = previewGifts ? previewGifts[Math.floor(Math.random() * previewGifts.length)] : null;
    const deadline = performance.now() + (fixedStay ?? (arrival + VISIT_WINDOW));
    drawVisit(id, deadline, () => {
      if (!gift) {
        // 让访客先走出画面，再恢复正常排期。
        previewTimer = setTimeout(stopPreview, EXIT_DURATION + 50);
        return;
      }
      dropGift(gift, () => {
        previewItem(gift);
        return true;
      }, '试领');
      previewTimer = setTimeout(stopPreview, 30000);
    }, { browsed: fixedStay !== undefined, invited });
  }

  function summonLiu(invited = false) {
    preview('liu-suifeng', SUMMON_STAY, invited);
  }

  function scheduleVisit() {
    clearTimeout(nextVisitTimer);
    clearTimeout(startTimer);
    if (document.hidden || clockOffset === undefined) return;
    const now = Date.now() + clockOffset;
    if (latestSlot === undefined) {
      if (current) startVisit(current, performance.now() + current.endsAt - now);
      return;
    }
    const slot = visitSlotAt(now);
    const start = slot * MINUTE;
    nextVisitTimer = setTimeout(scheduleVisit, start + HOUR - now);
    const endsAt = start + VISIT_WINDOW;
    if (now >= endsAt) return;
    // 已入库的场次以服务器快照为准，新场次用同一份排期本地开场。
    const planned = slot > latestSlot ? visitForSlot(slot, visitorClaims) : current?.slot === slot ? current : null;
    if (planned) startVisit(planned, performance.now() + endsAt - now);
  }

  function update(result) {
    const { visitor, serverTime, visitSummary, treasure } = result;
    if (!Number.isFinite(serverTime) || serverTime < latestTime) return;
    clearTimeout(refreshTimer);
    refreshTimer = undefined;
    latestTime = serverTime;
    clockOffset = serverTime - Date.now();
    current = Object.hasOwn(GUESTS, visitor?.id) ? visitor : null;
    latestSlot = visitSummary?.latestSlot;
    visitorClaims = treasure.visitorClaims;
    legacyLog = treasure.visitorLog ?? [];
    pending = visitSummary?.pending ?? legacyLog.filter(entry => entry.gift && !entry.claimed);
    if (projectedGift && projectedGift.slot <= latestSlot) projectedGift = null;
    renderPendingBadge();
    scheduleVisit();
    showGroundGift();
  }

  document.addEventListener('visibilitychange', () => {
    checkReading?.();
    scheduleVisit();
    showGroundGift();
    if (!document.hidden && !latestTime && !refreshTimer) refreshTimer = setTimeout(refreshWhenDue, 90000);
  });
  document.addEventListener('close', () => checkReading?.(), true);
  // 仅首屏失败时兜底重试。整点入场由本地排期驱动。
  refreshTimer = setTimeout(refreshWhenDue, 90000);
  const guests = Object.keys(GUESTS).filter(canAppear).map(id => ({ id, name: VISITOR_COPY.guests[id].name }));
  function dress(id) {
    const next = shashaOutfit(id);
    if (outfit === next) return;
    outfit = next;
    const kiss = actor?.querySelector('.visitor-kiss');
    if (kiss) dressSendoff(kiss);
  }

  return { update, loadHistory, mountLog, preview, summonLiu, stopPreview, guests, dress };
}
