(() => {
  'use strict';

  const DEFAULT_DATA = window.SURVIVAL_DATA;
  const { icon, figure, prepareBunker, withIcons, configure } = window.SurvivalIcons;
  let DATA = DEFAULT_DATA;
  const SAVE_KEY = 'sixty-sec:save';
  const SAVE_TAG = '2026-12-26-r6'; // 更新版本时改此标记，自动丢弃旧档重开
  const TOP_KEY = 'sixty-sec:top-records'; // 历史生存天数 Top 5 本地缓存，不随版本重置
  const LEADERBOARD_API = '/api/survival/leaderboard';

  const $ = (id) => document.getElementById(id);
  const dom = {
    dayPill: $('day-pill'),
    pillSoup: $('pill-soup'),
    pillWater: $('pill-water'),
    btnRankings: $('btn-rankings'),
    btnMenu: $('btn-menu'),
    bunkerSvg: $('bunker-svg'),
    bunkerRoom: $('bunker-room'),
    bunkerProps: $('bunker-props'),
    bunkerShadows: $('bunker-shadows'),
    bunkerCast: $('bunker-cast'),
    bunkerLabels: $('bunker-labels'),
    gearStrip: $('gear-strip'),
    journalTabs: Array.from(document.querySelectorAll('.j-tab')),
    journalContent: $('journal-content'),
    footerHint: $('footer-hint'),
    btnNextDay: $('btn-next-day'),
    rushOverlay: $('rush-overlay'),
    behindRush: document.querySelectorAll('.top-bar, .bunker-view, .journal-shell'),
    rushBarFill: $('rush-bar-fill'),
    rushSeconds: $('rush-seconds'),
    rushIntro: $('rush-intro'),
    rushIntroDesc: $('rush-intro-desc'),
    btnHomeRecords: $('btn-home-records'),
    leadPicker: $('lead-picker'),
    diffPicker: $('diff-picker'),
    btnRushStart: $('btn-rush-start'),
    rushSearch: $('rush-search'),
    rushRooms: $('rush-rooms'),
    rushRoom: $('rush-room'),
    rushRoomName: $('rush-room-name'),
    rushStatus: $('rush-status'),
    rushActions: $('rush-actions'),
    rushAction: $('rush-action'),
    rushTally: $('rush-tally'),
    btnRushUndo: $('btn-rush-undo'),
    btnRushFinish: $('btn-rush-finish'),
    dialogRush: $('dialog-rush'),
    rushReview: $('rush-review'),
    btnRushConfirm: $('btn-rush-confirm'),
    dialogMenu: $('dialog-menu'),
    btnTopRecords: $('btn-top-records'),
    dialogRecords: $('dialog-records'),
    recordsStatus: $('records-status'),
    menuTopRecords: $('menu-top-records'),
    btnRestart: $('btn-restart'),
    dialogEnd: $('dialog-end'),
    endCard: $('end-card'),
    endBadge: $('end-badge'),
    endTitle: $('end-title'),
    endDesc: $('end-desc'),
    endMeta: $('end-meta'),
    endRoster: $('end-roster'),
    btnEndRestart: $('btn-end-restart'),
    toast: $('toast'),
  };

  let state = null;
  let activeTab = 'diary';
  let diaryViewDay = null; // null 表示始终看当天日志
  const journalScroll = new Map();
  const journalPages = { diary: renderDiaryTab, rations: renderRationsTab, event: renderEventTab, exp: renderExpTab };
  let leaderboardRequest = null;
  let rush = null;
  let expDraft = { memberId: null, gearId: '' };
  let toastTimer = null;
  let audioCtx = null;

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function pickWeighted(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    const weights = arr.map((x) => Math.max(0, Number(x && x.weight) || 0));
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return pick(arr);
    let r = Math.random() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function cfg() {
    return DATA.CONFIG;
  }

  function currentDiff() {
    return DATA.DIFFICULTIES.find((d) => d.id === state.difficulty) || DATA.DIFFICULTIES[0];
  }

  function risk(prob) {
    return Math.min(0.95, Math.max(0, (prob || 0) * (currentDiff().riskMult || 1)));
  }

  function playSfx(kind) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === 'tick') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(860, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (kind === 'boom') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.32);
      } else if (kind === 'good') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(784, now + 0.08);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.24);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(700, now + 0.05);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.07);
      }
    } catch {
      // 忽略
    }
  }

  function showToast(msg, ms = 2400) {
    dom.toast.replaceChildren(withIcons(msg));
    dom.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { dom.toast.hidden = true; }, ms);
  }

  async function loadExternalConfig() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    // 线上 /survival/ 只开放游戏资源，本地配置工具通过 start.mjs 在根目录提供配置。
    if (location.pathname.startsWith('/survival/')) return;
    try {
      const res = await fetch('config.json', { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && parsed.CONFIG && Array.isArray(parsed.FAMILY) && parsed.ITEMS && Array.isArray(parsed.EVENTS)) {
          DATA = parsed;
        }
      }
    } catch {
      // 走默认 data.js
    }
  }

  function saveState() {
    if (!state) return;
    state._tag = SAVE_TAG;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // 忽略
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearState() {
    state = null;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // 忽略
    }
  }

  function newRunId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function loadTopRecords() {
    try {
      const raw = localStorage.getItem(TOP_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveTopRecords(list) {
    try {
      localStorage.setItem(TOP_KEY, JSON.stringify(list.slice(0, 5)));
    } catch {
      // 忽略
    }
  }

  function openTopRecords() {
    if (dom.dialogMenu.open) dom.dialogMenu.close();
    dom.dialogRecords.showModal();
    syncTopRecords();
  }

  // 多个入口共用同一次请求，避免较早发出的查询覆盖本局刚提交的成绩。
  async function syncTopRecords(entry) {
    if (!entry && leaderboardRequest) return;
    const cached = loadTopRecords();
    // 本地配置工具在根目录运行，没有全服榜单接口。
    if (!location.pathname.startsWith('/survival/') || !/^https?:$/.test(location.protocol)) {
      renderTopRecords(cached, '本机记录 · Top 5');
      return;
    }
    renderTopRecords(cached, '正在更新…', '');
    const request = fetch(LEADERBOARD_API, entry ? {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(entry),
    } : { cache: 'no-store' });
    leaderboardRequest = request;
    try {
      const res = await request;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      if (leaderboardRequest !== request) return;
      if (!Array.isArray(payload.top)) throw new Error('Invalid leaderboard payload');
      saveTopRecords(payload.top);
      renderTopRecords(payload.top, '全服榜单 · Top 5');
      if (entry && payload.rank >= 1 && payload.rank <= 5) {
        showToast(`[[trophy]] 已登上全服生存榜第 ${payload.rank} 名！`, 3000);
      }
    } catch {
      if (leaderboardRequest === request) renderTopRecords(cached, '离线 · 本机缓存', '暂时无法获取榜单');
    } finally {
      if (leaderboardRequest === request) leaderboardRequest = null;
    }
  }

  function recordSurvivalRun(endingKey, endingMeta) {
    const runId = state.runId || (state.runId = newRunId());
    const entry = {
      id: runId,
      day: state.day,
      win: endingKey !== 'wipe',
      icon: (endingMeta && endingMeta.icon) || 'flag',
      ending: (endingMeta && endingMeta.title) || endingKey,
      diff: currentDiff().name,
      ts: Date.now(),
    };
    const next = [...loadTopRecords(), entry]
      .sort((a, b) => (b.day - a.day) || (Number(b.win) - Number(a.win)) || ((a.ts || 0) - (b.ts || 0)))
      .slice(0, 5);
    saveTopRecords(next);
    syncTopRecords(entry);
  }

  function renderTopRecords(records, status, emptyText = '暂无成绩，完成一局后再来看看吧！') {
    dom.recordsStatus.textContent = status;
    const rows = document.createDocumentFragment();
    if (!records.length && emptyText) {
      const empty = document.createElement('div');
      empty.className = 'top-record-empty';
      empty.textContent = emptyText;
      rows.appendChild(empty);
    }
    const medals = ['gold', 'silver', 'bronze'];
    records.slice(0, 5).forEach((rec, i) => {
      const row = document.createElement('div');
      row.className = 'top-record-row' + (rec.win ? ' is-win' : '');
      const rank = document.createElement('span');
      rank.className = 'tr-rank' + (i === 0 ? ' is-gold' : '');
      if (medals[i]) {
        rank.setAttribute('role', 'img');
        rank.setAttribute('aria-label', `第 ${i + 1} 名`);
        rank.appendChild(icon(medals[i], 25));
      } else {
        rank.textContent = `#${i + 1}`;
      }
      const days = document.createElement('span');
      days.className = 'tr-days';
      days.textContent = `第 ${rec.day} 天`;
      const meta = document.createElement('span');
      meta.className = 'tr-meta';
      const ending = document.createElement('span');
      ending.textContent = rec.ending;
      meta.append(icon(rec.icon, 20), ending, `· ${rec.diff}`);
      row.append(rank, days, meta);
      rows.appendChild(row);
    });
    dom.menuTopRecords.replaceChildren(rows);
  }

  function hasItem(id, need = 1) {
    return (state.items[id] || 0) >= need;
  }

  function addItem(id, n = 1) {
    if (!DATA.ITEMS[id] || n <= 0) return;
    state.items[id] = (state.items[id] || 0) + n;
  }

  function removeItem(id, n = 1) {
    if (!state.items[id]) return;
    state.items[id] -= n;
    if (state.items[id] <= 0) delete state.items[id];
  }

  function hasPet(petId) {
    return Boolean(state.pets && state.pets.includes(petId));
  }

  function familyMeta(id) {
    return DATA.FAMILY.find((f) => f.id === id);
  }

  function aliveInShelter() {
    return state.family.filter((m) => m.alive && m.location === 'shelter');
  }

  function aliveTotal() {
    return state.family.filter((m) => m.alive && m.location === 'shelter' || m.alive && m.location === 'expedition');
  }

  function hasMutantMary() {
    const mj = state.family.find((m) => m.id === 'mary_jane');
    return Boolean(mj && mj.alive && mj.location === 'shelter' && mj.mutant);
  }

  function addDiary(text, tone = '') {
    state.diaryToday.push({ text, tone });
  }

  function diaryItem(id) {
    return `[[${id}]]${DATA.ITEMS[id].name}`;
  }

  function formatPortions(p) {
    return `${p}份`;
  }

  function openSuitcases() {
    const count = state.items.suitcase || 0;
    if (count <= 0) return;
    const tables = DATA.SUITCASE_LOOT_TABLES || [];
    if (!tables.length) return;
    removeItem('suitcase', count);
    for (let i = 0; i < count; i++) {
      const bundle = pickWeighted(tables);
      if (!bundle) continue;
      if (bundle.soup) state.soup += bundle.soup;
      if (bundle.water) state.water += bundle.water;
      if (Array.isArray(bundle.items)) {
        for (const id of bundle.items) addItem(id, 1);
      }
      addDiary(`[[suitcase]] 打开手提箱，惊喜翻出：${bundle.label}！`, 'good');
    }
  }

  // ========== 阶段一：房间搜救 ==========
  const RUSH_ROOMS = [
    ['kitchen', '厨房'],
    ['bedroom', '卧室'],
    ['living', '客厅'],
    ['hatch', '地下室口'],
  ];
  const RUSH_PENALTIES = { injured: '轻伤', sick: '生病', crazy: '情绪崩溃', none: '无代价' };

  function rushBudget(difficulty) {
    return Math.max(1, Math.round(rush.rules.seconds + (difficulty.rushSecondsBonus ?? 0)));
  }

  function showRushTime(left) {
    const clamped = Math.max(0, left);
    dom.rushSeconds.textContent = String(clamped);
    dom.rushBarFill.style.width = `${clamped / rushBudget(rush.difficulty) * 100}%`;
    dom.rushOverlay.classList.toggle('is-panic', left <= rush.rules.familySeconds);
  }

  function rushConsequence() {
    if (rush.penalty === 'none') return '无额外代价';
    return rush.lead.short + RUSH_PENALTIES[rush.penalty];
  }

  function renderRushIntro() {
    showRushTime(rushBudget(rush.difficulty));
    dom.rushIntroDesc.textContent = `${rush.lead.short}守在地下室口。救一名家人用 ${rush.rules.familySeconds} 秒，物资的搬运时间标在按钮上。`;
  }

  function fillPicker(host, key, options) {
    host.replaceChildren();
    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(option === rush[key]));
      if (key === 'lead') {
        button.append(icon(option.id, 34), option.short);
      } else {
        const [name, level] = option.name.split('（');
        button.append(icon(option.icon, 22), name);
        const detail = document.createElement('small');
        detail.textContent = (level ? level.replace('）', '') + ' · ' : '') + rushBudget(option) + ' 秒';
        button.appendChild(detail);
      }
      button.addEventListener('click', () => {
        rush[key] = option;
        for (const b of host.children) b.setAttribute('aria-pressed', String(b === button));
        renderRushIntro();
      });
      host.appendChild(button);
    }
  }

  function startNewGame() {
    clearState();
    const leads = DATA.FAMILY.filter((fm) => fm.selectableLead);
    if (!leads.length) leads.push(DATA.FAMILY[0]);
    const rules = { ...DEFAULT_DATA.CONFIG.rush, ...cfg().rush };
    rush = {
      lead: leads[0],
      difficulty: DATA.DIFFICULTIES.find((d) => d.id === 'little_boy') || DATA.DIFFICULTIES[0],
      rules,
      penalty: Object.hasOwn(RUSH_PENALTIES, rules.riskyPenalty) ? rules.riskyPenalty : 'injured',
      rooms: [],
      moves: [],
    };
    dom.behindRush.forEach((section) => { section.inert = true; });
    dom.rushOverlay.hidden = false;
    dom.rushOverlay.classList.remove('is-panic');
    syncBunkerMotion();
    dom.rushIntro.hidden = false;
    dom.rushSearch.hidden = true;
    dom.rushOverlay.scrollTop = 0;
    fillPicker(dom.leadPicker, 'lead', leads);
    fillPicker(dom.diffPicker, 'difficulty', DATA.DIFFICULTIES);
    renderRushIntro();
  }

  function buildRushRooms() {
    const rc = rush.rules;
    const rooms = RUSH_ROOMS.map(([id, name]) => ({ id, name, actions: [] }));
    // 先让各房间的目标数量相近，再给偏好房间加权。三名家人不会挤在一起。
    function place(preferred, action) {
      const minimum = Math.min(...rooms.map((room) => room.actions.length));
      const options = rooms.filter((room) => room.actions.length === minimum);
      const favorite = options.find((room) => room.id === preferred);
      const room = favorite && Math.random() < 0.5 ? favorite : pick(options);
      room.actions.push({ ...action, room, seconds: Math.max(1, Math.round(action.seconds ?? 6)) });
    }

    for (const fm of DATA.FAMILY) {
      if (fm.id === rush.lead.id) continue;
      place(fm.room, {
        person: fm.id, icon: fm.id, name: fm.short, label: '救出' + fm.short,
        seconds: rc.familySeconds,
      });
    }
    const loose = pick(['water', 'soup']);
    const supply = DATA.ITEMS[loose];
    place(supply.room, {
      [loose]: 1, icon: loose, name: supply.name, label: '拿走' + supply.name,
      seconds: supply.rushSeconds,
    });
    const water = rc.supplyWater;
    const soup = rc.supplySoup;
    if (water || soup) {
      const contents = [water && `${water} 瓶水`, soup && `${soup} 罐汤`].filter(Boolean);
      place('kitchen', {
        water, soup, icon: 'supply_pack', name: '补给包', label: '拿 ' + contents.join('和'),
        seconds: rc.supplySeconds,
      });
    }

    const gear = Object.keys(DATA.ITEMS).filter((id) =>
      id !== 'soup' && id !== 'water' && DATA.ITEMS[id].kind !== 'broken'
    );
    const chosen = new Set((rc.mustIncludeItems || []).filter((id) => gear.includes(id)));
    const pool = gear.filter((id) => !chosen.has(id));
    while (chosen.size < rc.gearCount && pool.length) {
      chosen.add(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    for (const id of chosen) {
      const item = DATA.ITEMS[id];
      place(item.room, {
        item: id, icon: id, name: item.name, label: '拿走' + item.name,
        seconds: item.rushSeconds,
      });
    }
    return rooms;
  }

  // 剩余时间、清点和落档都从同一份行动记录推算。撤回不会重抽房间或留下伤病。
  function rushResult() {
    const family = new Set([rush.lead.id]);
    const gear = [];
    let water = 0;
    let soup = 0;
    let spent = 0;
    for (const action of rush.moves) {
      if (action.person) family.add(action.person);
      if (action.item) gear.push(action.item);
      water += action.water || 0;
      soup += action.soup || 0;
      spent += action.seconds;
    }
    const budget = rushBudget(rush.difficulty);
    const unit = cfg().survival.portionPerUnit || 4;
    return {
      family, gear, water, soup,
      waterPortions: water * unit,
      soupPortions: soup * unit,
      left: Math.max(0, budget - spent),
      overtime: spent > budget,
      outside: DATA.FAMILY.filter((fm) => !family.has(fm.id)).map((fm) => fm.short),
    };
  }

  function startRush() {
    if (!rush || dom.rushIntro.hidden) return;
    rush.rooms = buildRushRooms();
    dom.rushRooms.replaceChildren();
    for (const room of rush.rooms) {
      const button = dom.rushRoom.content.firstElementChild.cloneNode(true);
      button.dataset.room = room.id;
      button.querySelector('.room-title').textContent = room.name;
      button.addEventListener('click', () => {
        selectRoom(room);
        playSfx('tap');
      });
      dom.rushRooms.appendChild(button);
    }
    dom.rushIntro.hidden = true;
    dom.rushSearch.hidden = false;
    dom.rushOverlay.scrollTop = 0;
    selectRoom(rush.rooms[0]);
    dom.rushRooms.firstElementChild.focus({ preventScroll: true });
    playSfx('boom');
  }

  function selectRoom(room) {
    rush.active = room;
    dom.rushRoomName.textContent = room.name;
    dom.rushActions.replaceChildren();
    for (const action of room.actions) {
      const button = dom.rushAction.content.firstElementChild.cloneNode(true);
      button.querySelector('.action-icon').append(icon(action.icon, action.person ? 28 : 25));
      button.querySelector('.action-title').textContent = action.label;
      button.addEventListener('click', () => takeAction(action));
      dom.rushActions.appendChild(button);
    }
    renderRush();
  }

  function setRushLabels(host, labels) {
    host.replaceChildren(...labels.map((text) => {
      const label = document.createElement('span');
      label.textContent = text;
      return label;
    }));
  }

  function renderRush() {
    const result = rushResult();
    const { left, overtime } = result;
    showRushTime(left);
    let remaining = 0;
    rush.rooms.forEach((room, index) => {
      const button = dom.rushRooms.children[index];
      const available = room.actions.filter((action) => !rush.moves.includes(action));
      remaining += available.length;
      button.setAttribute('aria-pressed', String(rush.active === room));
      button.classList.toggle('is-empty', !available.length);
      const personId = available.find((a) => a.person)?.person;
      button.querySelector('.room-person').replaceChildren(personId ? icon(personId, 38) : '');
      const names = available.length ? available.map((a) => a.name) : ['已搜完'];
      setRushLabels(button.querySelector('.room-contents'), names);
      button.setAttribute('aria-label', [room.name, ...names].join('，'));
    });

    const last = rush.moves[rush.moves.length - 1];
    const done = overtime || !remaining;
    dom.rushStatus.textContent = last ? `${last.name}已进屋` : `${rush.lead.short}已在避难所`;
    if (overtime) dom.rushStatus.textContent += ' · ' + rushConsequence();

    rush.active.actions.forEach((action, index) => {
      const button = dom.rushActions.children[index];
      const taken = rush.moves.includes(action);
      const risky = !taken && !done && action.seconds > left;
      button.disabled = taken || done;
      button.classList.toggle('is-risky', risky);
      const cost = button.querySelector('.action-cost');
      if (taken) cost.textContent = '✓ 已进屋';
      else if (done) cost.textContent = '来不及了';
      else if (risky) cost.textContent = '冒险 · ' + rushConsequence();
      else cost.textContent = `−${action.seconds} 秒`;
    });
    dom.btnRushUndo.disabled = !last;
    dom.btnRushFinish.textContent = done ? '清点并锁门 →' : '锁门进屋 →';
    const counts = [
      ['family', '家人', `${result.family.size}/${DATA.FAMILY.length}`],
      ['water', '矿泉水', `${result.water} 瓶`],
      ['soup', '罐头汤', `${result.soup} 罐`],
      ['gear', '装备', `${result.gear.length} 件`],
    ];
    dom.rushTally.replaceChildren('已进屋', ...counts.map(([id, name, count]) => {
      const label = document.createElement('span');
      label.setAttribute('role', 'img');
      label.setAttribute('aria-label', name + count);
      label.append(icon(id), count);
      return label;
    }));
  }

  function takeAction(action) {
    if (!rush || !rush.active.actions.includes(action) || rush.moves.includes(action)) return;
    const { left, overtime } = rushResult();
    if (overtime) return;
    rush.moves.push(action);
    renderRush();
    playSfx(action.seconds > left ? 'boom' : 'good');
  }

  function undoRush() {
    const last = rush.moves.pop();
    if (!last) return;
    selectRoom(last.room);
    dom.rushStatus.textContent = `已撤回「${last.name}」`;
    playSfx('tap');
  }

  function reviewRush() {
    const result = rushResult();
    const rows = [
      ['进屋家人', [...result.family].map((id) => familyMeta(id).short).join('、'), 'family'],
      ['还在屋外', result.outside.join('、') || '全家都到了'],
      ['矿泉水', `${result.water} 瓶 · ${result.waterPortions} 份`, 'water'],
      ['罐头汤', `${result.soup} 罐 · ${result.soupPortions} 份`, 'soup'],
      ['装备', result.gear.map((id) => DATA.ITEMS[id].name + (id === 'suitcase' ? '（进屋后打开）' : '')).join('、') || '无', 'gear'],
      ['主控状态', result.overtime ? `超时抢救 · ${rushConsequence()}` : `${rush.lead.short}健康`, rush.lead.id],
    ];
    dom.rushReview.replaceChildren();
    for (const [label, value, id] of rows) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      if (id) term.appendChild(icon(id, 19));
      term.append(label);
      if (id === rush.lead.id && result.overtime && rush.penalty !== 'none') {
        detail.append(icon(rush.penalty, 17), ' ');
      }
      detail.append(value);
      dom.rushReview.append(term, detail);
    }
    dom.dialogRush.showModal();
  }

  function finishRush() {
    if (!rush || !dom.dialogRush.open) return;
    const { lead, difficulty, penalty } = rush;
    const result = rushResult();
    const items = Object.fromEntries(result.gear.map((id) => [id, 1]));
    const family = DATA.FAMILY.map((fm) => {
      const inside = result.family.has(fm.id);
      const affected = result.overtime && fm.id === lead.id;
      return {
        id: fm.id,
        alive: inside,
        location: inside ? 'shelter' : 'left_behind',
        daysNoWater: 0,
        daysNoSoup: 0,
        sick: affected && penalty === 'sick',
        sickDays: 0,
        injured: affected && penalty === 'injured',
        injuredDays: 0,
        crazy: affected && penalty === 'crazy',
        mutant: false,
        fatigueDays: 0,
        fedToday: false,
        wateredToday: false,
        medToday: false,
      };
    });

    const diaryToday = [
      { text: `【${difficulty.name}】${lead.short}锁上了防空洞门。全家 ${family.length} 人，${result.family.size} 人进了避难所。`, tone: 'good' },
    ];
    if (result.overtime) {
      const last = rush.moves[rush.moves.length - 1];
      diaryToday.push({ text: `警报响到最后，${lead.short}又冲回${last.room.name}，带回了${last.name}。${rushConsequence()}。`, tone: penalty === 'none' ? '' : 'warn' });
    }
    if (result.outside.length) {
      diaryToday.push({ text: `没能赶进避难所的家人还有${result.outside.join('、')}。但愿他们平安。`, tone: 'warn' });
    }

    state = {
      runId: newRunId(),
      day: 1,
      difficulty: difficulty.id,
      leadId: lead.id,
      soup: result.soupPortions,
      water: result.waterPortions,
      items,
      family,
      pets: [],
      progress: { rescue: 0, twins: 0, agent: 0, cats: 0, icecream: 0 },
      expedition: null,
      currentEventId: null,
      chosenOptionId: null,
      recentEvents: [],
      diaryToday,
      diaryHistory: [],
      rushDone: true,
      over: false,
      ending: null,
    };

    dom.dialogRush.close();
    dom.rushOverlay.hidden = true;
    dom.behindRush.forEach((section) => { section.inert = false; });
    rush = null;
    openSuitcases();
    addDiary(`清点物资，罐头汤 ${state.soup} 份、矿泉水 ${state.water} 份、装备 ${Object.values(state.items).reduce((a, b) => a + b, 0)} 件。`);
    resetJournal();
    expDraft = { memberId: null, gearId: '' };
    playSfx('boom');
    saveState();
    render();
    dom.journalTabs[0].focus({ preventScroll: true });
  }

  // ========== 阶段二：每日生存结算 ==========
  function pickDailyEvent() {
    const s = cfg().survival;
    if (aliveInShelter().length === 0 || state.day < (s.firstEventDay ?? 2) || Math.random() > (s.eventTriggerChance ?? 0.9)) {
      state.currentEventId = null;
      state.chosenOptionId = null;
      return;
    }

    const hasMissing = state.family.some((m) => m.location === 'missing');
    const canMatch = (ev) => {
      if (state.day < (ev.minDay || 1)) return false;
      if (ev.requiresItem && !hasItem(ev.requiresItem)) return false;
      if (ev.requiresPet && !hasPet(ev.requiresPet)) return false;
      // 有人外出探索时，不再触发需要派人接应失踪家人的事件
      if (ev.requiresMissing && (!hasMissing || state.expedition)) return false;
      if (ev.id === 'adopt_pancake' && hasPet('pancake')) return false;
      if (ev.id === 'adopt_sharikov' && hasPet('sharikov')) return false;
      return true;
    };
    let pool = DATA.EVENTS.filter((ev) => !state.recentEvents.includes(ev.id) && canMatch(ev));
    if (!pool.length) {
      pool = DATA.EVENTS.filter(canMatch);
    }
    if (!pool.length) {
      state.currentEventId = null;
      return;
    }

    const weighted = [];
    for (const ev of pool) {
      let w = ev.weight || 1;
      if (ev.id === 'raider_knock' && state.day >= (s.raiderStartDay || 8)) w += (s.raiderBonusWeight ?? 2);
      for (let i = 0; i < w; i++) weighted.push(ev);
    }
    const chosen = pick(weighted);
    state.currentEventId = chosen.id;
    state.chosenOptionId = null;
    state.recentEvents = [...state.recentEvents.slice(-5), chosen.id];
  }

  function tryMutateMaryJane() {
    const mj = state.family.find((m) => m.id === 'mary_jane');
    if (!mj || !mj.alive || mj.location !== 'shelter' || mj.mutant) return false;
    if (Math.random() < (cfg().survival.mutantChanceOnDustOrSoup ?? 0.45)) {
      mj.mutant = true;
      mj.sick = false;
      mj.injured = false;
      mj.crazy = false;
      mj.daysNoWater = 0;
      mj.fatigueDays = 0;
      addDiary('[[radiation]] 惊呆了！女儿 Mary Jane 发生良性变异成为「绿皮玛丽」：免渴、免疲劳、不生病、不发疯、能徒手打跑强盗！', 'good');
      return true;
    }
    return false;
  }

  function applyChoiceOutcome() {
    if (!state.currentEventId) return;
    const ev = DATA.EVENTS.find((e) => e.id === state.currentEventId);
    if (!ev) return;
    const ch = ev.choices.find((c) => c.id === state.chosenOptionId) || ev.choices[ev.choices.length - 1];
    if (!ch) return;

    const s = cfg().survival;
    const r = ch.result || {};

    // 强盗来袭时的自动防卫（变异玛丽 / 狗狗煎饼）
    if (ev.id === 'raider_knock' && ch.id === 'pay') {
      if (hasMutantMary()) {
        addDiary('[[strong]] 绿皮玛丽一怒之下掀翻门板，徒手把强盗全部吓跑！一分物资没丢！', 'good');
        return;
      }
      if (hasPet('pancake') && Math.random() < (s.petPancakeDefendChance ?? 0.65)) {
        addDiary('[[pancake]] 狗狗「煎饼」冲门口一阵狂吠，强盗以为有狼群连夜跑路！', 'good');
        return;
      }
    }

    if (r.requireSupply) {
      if ((r.requireSupply.soup && state.soup < r.requireSupply.soup) || (r.requireSupply.water && state.water < r.requireSupply.water)) {
        addDiary(`「${ev.title}」物资不够，只好作罢。`, 'warn');
        return;
      }
    }
    if (ch.consumeItem && hasItem(ch.consumeItem)) removeItem(ch.consumeItem, 1);

    if (r.loseSupply) {
      if (r.loseSupply.soup) state.soup = Math.max(0, state.soup - r.loseSupply.soup);
      if (r.loseSupply.water) state.water = Math.max(0, state.water - r.loseSupply.water);
    }
    if (r.raiderSteal) {
      const sLost = Math.min(state.soup, 2 + Math.floor(Math.random() * 4));
      const wLost = Math.min(state.water, 2 + Math.floor(Math.random() * 4));
      state.soup -= sLost;
      state.water -= wLost;
      let stealNote = `抢走了汤 ${sLost} 份、水 ${wLost} 份`;
      const stealable = Object.keys(state.items).filter((id) => !DATA.ITEMS[id].unbreakable && DATA.ITEMS[id].kind !== 'broken');
      if (stealable.length && Math.random() < risk(s.raiderStealItemChance ?? 0.55)) {
        const stolen = pick(stealable);
        removeItem(stolen, 1);
        stealNote += `，还顺走了 ${diaryItem(stolen)}`;
      }
      addDiary(`强盗${stealNote}！`, 'warn');
    }

    if (r.loot) {
      if (r.loot.soup) state.soup += r.loot.soup;
      if (r.loot.water) state.water += r.loot.water;
    }
    if (Array.isArray(r.lootItems)) {
      for (const id of r.lootItems) addItem(id, 1);
      openSuitcases();
    }
    if (r.adoptPet && !hasPet(r.adoptPet)) {
      state.pets.push(r.adoptPet);
    }
    if (r.recoverMissing) {
      const miss = state.family.find((m) => m.location === 'missing');
      if (miss) {
        miss.alive = true;
        miss.location = 'shelter';
        miss.injured = true;
        addDiary(`[[celebrate]] 失踪的 ${familyMeta(miss.id).short} 终于平安归队（略微擦伤）！`, 'good');
      }
    }

    // 5 条胜利结局进度累加
    if (r.rescueDelta) state.progress.rescue = clamp(state.progress.rescue + r.rescueDelta, 0, s.rescueGoal || 4);
    if (r.twinsDelta) state.progress.twins = clamp(state.progress.twins + r.twinsDelta, 0, s.twinsGoal || 3);
    if (r.agentDelta) state.progress.agent = clamp(state.progress.agent + r.agentDelta, 0, s.agentGoal || 3);
    if (r.catsDelta) state.progress.cats = clamp(state.progress.cats + r.catsDelta, 0, s.catsGoal || 3);
    if (r.icecreamDelta) state.progress.icecream = clamp(state.progress.icecream + r.icecreamDelta, 0, s.icecreamGoal || 2);

    if (r.repairAll) {
      for (const [id, it] of Object.entries(DATA.ITEMS)) {
        if (it.repairTo && hasItem(id)) {
          const n = state.items[id];
          removeItem(id, n);
          addItem(it.repairTo, n);
        }
      }
    }
    if (r.breakChance && hasItem(r.breakChance.item) && !DATA.ITEMS[r.breakChance.item].unbreakable && Math.random() < risk(r.breakChance.chance)) {
      const it = DATA.ITEMS[r.breakChance.item];
      if (it && it.breakableTo) {
        removeItem(r.breakChance.item, 1);
        addItem(it.breakableTo, 1);
        addDiary(`糟糕，${diaryItem(r.breakChance.item)} 在使用中损坏，变成了${diaryItem(it.breakableTo)}。`, 'warn');
      }
    }

    if (r.mutateMaryJane) tryMutateMaryJane();

    const inside = aliveInShelter();
    if (r.cureCrazyAll) inside.forEach((m) => { m.crazy = false; });
    else if (r.cureCrazyOne) {
      const c = inside.find((m) => m.crazy);
      if (c) c.crazy = false;
    }

    if (r.sickRandomChance && inside.length && Math.random() < risk(r.sickRandomChance)) {
      const candidates = inside.filter((m) => !m.mutant);
      if (candidates.length) {
        const target = pick(candidates);
        const fm = familyMeta(target.id);
        if (Math.random() > (fm.stats.sickResist || 0)) {
          target.sick = true;
          addDiary(`${fm.short}感觉浑身发冷，好像生病了。`, 'warn');
        }
      }
    }
    if (r.injureRandomChance && inside.length && Math.random() < risk(r.injureRandomChance)) {
      const candidates = inside.filter((m) => !m.mutant);
      if (candidates.length) {
        const target = pick(candidates);
        target.injured = true;
        addDiary(`${familyMeta(target.id).short}在冲突中受伤了！`, 'warn');
      }
    }
    if (r.crazyChance && inside.length && Math.random() < risk(r.crazyChance)) {
      const sane = inside.filter((m) => !m.crazy && !m.mutant);
      if (sane.length) {
        const target = pick(sane);
        const fm = familyMeta(target.id);
        if (Math.random() > (fm.stats.sanityResist || 0)) {
          target.crazy = true;
          addDiary(`${fm.short}眼神开始发直，似乎崩溃了……`, 'warn');
        }
      }
    }

    if (r.log) addDiary(r.log, (r.rescueDelta || r.twinsDelta || r.agentDelta || r.catsDelta || r.icecreamDelta || r.adoptPet) ? 'good' : '');
  }

  function advanceDay() {
    if (state.over) return;
    const s = cfg().survival;
    if (!Array.isArray(state.diaryHistory)) state.diaryHistory = [];
    if (state.diaryToday && state.diaryToday.length) {
      state.diaryHistory.push({ day: state.day, entries: state.diaryToday });
    }
    state.diaryToday = [];

    applyChoiceOutcome();

    // 宠物每日小福利
    if (hasPet('pancake') && Math.random() < (s.petPancakeFindChance ?? 0.35)) {
      if (Math.random() < 0.5) {
        state.soup += 2;
        addDiary('[[pancake]] 煎饼叼回了 2 份罐头汤！', 'good');
      } else {
        state.water += 2;
        addDiary('[[pancake]] 煎饼拖回了 2 份矿泉水！', 'good');
      }
    }
    if (hasPet('sharikov') && Math.random() < (s.petSharikovCalmChance ?? 0.45)) {
      const c = aliveInShelter().find((m) => m.crazy);
      if (c) {
        c.crazy = false;
        addDiary(`[[sharikov]] 沙里科夫跳上${familyMeta(c.id).short}膝头打呼噜，安抚了崩溃情绪！`, 'good');
      }
    }

    // 生理结算
    for (const m of state.family) {
      if (!m.alive || m.location !== 'shelter') continue;
      const fm = familyMeta(m.id);

      if (m.mutant) m.fatigueDays = 0;
      else if (m.fatigueDays > 0) m.fatigueDays -= 1;

      if (m.mutant || m.wateredToday) m.daysNoWater = 0;
      else m.daysNoWater += 1;

      if (m.fedToday) {
        if (m.daysNoSoup >= (s.hungerDaysToStarving || 7)) {
          m.daysNoSoup = Math.max(0, m.daysNoSoup - (s.hungerSoupRecoverDays ?? 4));
        } else {
          m.daysNoSoup = 0;
        }
      } else {
        m.daysNoSoup += 1;
      }

      if (m.medToday) {
        m.sick = false;
        m.sickDays = 0;
        m.injured = false;
        m.injuredDays = 0;
        addDiary(`用了急救包，${fm.short}的气色明显好转！`, 'good');
      }

      if (!m.mutant && m.sick) {
        m.sickDays += 1;
        if (m.sickDays > (s.sickDaysGrace ?? 12) && Math.random() < risk(s.sickDeathChance ?? 0.15)) {
          m.alive = false;
          m.location = 'dead';
          addDiary(`悲痛的一天：${fm.short}久病未愈离开了我们……`, 'warn');
          continue;
        }
      }
      if (!m.mutant && m.injured) {
        m.injuredDays += 1;
        if (m.injuredDays > (s.injuredDaysGrace ?? 6) && Math.random() < risk(s.injuredDeathChance ?? 0.25)) {
          m.alive = false;
          m.location = 'dead';
          addDiary(`${fm.short}的伤口恶化，没能撑过昨晚……`, 'warn');
          continue;
        }
      }

      if (m.daysNoWater >= (s.thirstDaysToDie || 6)) {
        m.alive = false;
        if (fm.isChild && !m.mutant) {
          m.location = 'lost';
          addDiary(`${fm.short}因严重脱水趁夜离家出走，再也没回来……`, 'warn');
        } else {
          m.location = 'dead';
          addDiary(`${fm.short}最终倒在了脱水之中……`, 'warn');
        }
        continue;
      }
      if (m.daysNoSoup >= (s.hungerDaysToDie || 11)) {
        m.alive = false;
        if (fm.isChild && !m.mutant) {
          m.location = 'lost';
          addDiary(`${fm.short}饿得受不了，趁夜离家出走再也没回来……`, 'warn');
        } else {
          m.location = 'dead';
          addDiary(`${fm.short}饿得再也没能醒来……`, 'warn');
        }
        continue;
      }

      // 崩溃多元后果（打翻汤 / 乱丢装备 / 误伤他人 / 离家出走）
      if (!m.mutant && m.crazy && Math.random() < risk(s.crazyEventChance ?? 0.35)) {
        const roll = Math.random();
        const spill = s.crazySpillChance ?? 0.4;
        const drop = spill + (s.crazyDropItemChance ?? 0.25);
        const hurt = drop + (s.crazyHurtChance ?? 0.2);
        const leave = hurt + (s.crazyLeaveChance ?? 0.15);

        if (roll < spill && state.soup > 0) {
          state.soup = Math.max(0, state.soup - 1);
          addDiary(`${fm.short}发疯打翻了 1 份罐头汤！`, 'warn');
        } else if (roll < drop) {
          const dropPool = Object.keys(state.items).filter((id) => !DATA.ITEMS[id].unbreakable);
          if (dropPool.length) {
            const lostId = pick(dropPool);
            removeItem(lostId, 1);
            addDiary(`${fm.short}崩溃中把 ${diaryItem(lostId)} 扔出了门外！`, 'warn');
          }
        } else if (roll < hurt) {
          const others = aliveInShelter().filter((x) => x.id !== m.id && !x.mutant);
          if (others.length) {
            const victim = pick(others);
            victim.injured = true;
            addDiary(`${fm.short}神志不清挥东西误伤了 ${familyMeta(victim.id).short}！`, 'warn');
          }
        } else if (roll < leave && aliveInShelter().length > 1) {
          m.location = 'lost';
          m.alive = false;
          addDiary(`糟了！${fm.short}在崩溃中趁夜推门永久离家出走了……`, 'warn');
          continue;
        } else {
          addDiary(`${fm.short}对着墙嘀咕了一整晚，大家不敢合眼。`, 'warn');
        }
      }

      if (m.daysNoWater >= (s.thirstDaysToDehydrated || 4)) addDiary(`${fm.short}严重脱水，急需喝水！`, 'warn');
      else if (m.daysNoSoup >= (s.hungerDaysToStarving || 7)) addDiary(`${fm.short}饿得头晕，急需喝汤！`, 'warn');

      m.fedToday = false;
      m.wateredToday = false;
      m.medToday = false;
    }

    // 外出结算
    if (state.expedition) {
      state.expedition.daysLeft -= 1;
      if (state.expedition.daysLeft <= 0) {
        const exp = state.expedition;
        state.expedition = null;
        const m = state.family.find((x) => x.id === exp.memberId);
        const fm = familyMeta(exp.memberId);
        if (m && m.alive) {
          const gear = exp.gearId;
          const hasMask = gear === 'gas_mask';
          const hasMap = gear === 'map';
          const safeWeapons = Array.isArray(s.expeditionSafeWeapons) ? s.expeditionSafeWeapons : ['axe', 'rifle', 'flashlight'];
          const hasSafeGear = safeWeapons.includes(gear) || hasMap || m.mutant;
          const inRadiation = !m.mutant && state.day < (s.radiationSafeDay || 20);
          const hasBadStatus = !m.mutant && (m.sick || m.injured || m.crazy);
          const badBonus = hasBadStatus ? (s.expeditionBadStatusMissingBonus ?? 0.15) : 0;
          const missingChance = inRadiation && hasMask
            ? (s.expeditionMaskMissingChance ?? 0.1) + badBonus
            : (!hasSafeGear ? (s.expeditionMissingChance ?? 0.12) + badBonus : badBonus);

          // 外出失踪风险（辐射期戴面具仍约 10% 失踪；带病/伤/崩溃额外增加失踪概率）
          if (missingChance > 0 && aliveInShelter().length > 0 && Math.random() < risk(missingChance)) {
            m.location = 'missing';
            addDiary(`[[panic]] 坏消息！${fm.short}外出超时未归，暂时失踪了！（留意门外求救纸条）`, 'warn');
          } else {
            m.location = 'shelter';
            m.fatigueDays = m.mutant ? 0 : (s.fatigueDaysAfterExpedition ?? 2);
            const carryBonus = (fm.stats.carryBonus || 0) + (hasMap ? (s.expeditionMapCarryBonus ?? 1) : 0);

            const soupMin = s.expeditionSoupMin ?? 2;
            const soupMax = Math.max(soupMin, s.expeditionSoupMax ?? 5);
            const waterMin = s.expeditionWaterMin ?? 2;
            const waterMax = Math.max(waterMin, s.expeditionWaterMax ?? 5);
            const soupBack = soupMin + Math.floor(Math.random() * (soupMax - soupMin + 1));
            const waterBack = waterMin + Math.floor(Math.random() * (waterMax - waterMin + 1));
            state.soup += soupBack;
            state.water += waterBack;
            const toolCount = Math.max(0, (s.expeditionBaseTools ?? 1) + (carryBonus >= 1 ? 1 : 0));
            const gotNames = [];
            for (let i = 0; i < toolCount; i++) {
              const id = pick(DATA.EXPEDITION_LOOT.baseItems);
              if (id === 'soup') state.soup += 4;
              else if (id === 'water') state.water += 4;
              else addItem(id, 1);
              gotNames.push(diaryItem(id));
            }

            const bonusTable = gear && DATA.EXPEDITION_GEAR_BONUSES && DATA.EXPEDITION_GEAR_BONUSES[gear];
            let bonusNote = '';
            if (bonusTable && bonusTable.length && Math.random() < (s.expeditionBonusChance ?? 0.65)) {
              const bonus = pickWeighted(bonusTable);
              if (bonus && bonus.soup) state.soup += bonus.soup;
              if (bonus && bonus.water) state.water += bonus.water;
              if (bonus && Array.isArray(bonus.items)) {
                for (const bid of bonus.items) addItem(bid, 1);
              }
              if (bonus) bonusNote = `（携带${DATA.ITEMS[gear].name}额外发现：${bonus.label}！）`;
            }

            if (gear) {
              const gearMeta = DATA.ITEMS[gear];
              if (gear === 'gas_mask' && Math.random() < risk(s.expeditionMaskBreakChance ?? 0.25)) {
                addItem('gas_mask_broken', 1);
                addDiary(`${fm.short}的防毒面具滤芯裂了，变成了${diaryItem('gas_mask_broken')}。`, 'warn');
              } else if (!gearMeta.unbreakable && Math.random() < risk(s.expeditionGearLoseChance ?? 0.25)) {
                addDiary(`可惜，${fm.short}弄丢了随身带的${diaryItem(gear)}！`, 'warn');
              } else {
                addItem(gear, 1);
              }
            }

            openSuitcases();

            if (inRadiation && hasMask && Math.random() < risk(s.expeditionMaskSickChance ?? 0.2)) {
              m.sick = true;
              addDiary(`${fm.short}虽戴着防毒面具，但仍被强辐射侵袭生病了！`, 'warn');
            } else if (inRadiation && !hasMask && Math.random() < risk(s.expeditionSickChanceNoMask ?? 0.45)) {
              m.sick = true;
              addDiary(`${fm.short}没戴防毒面具外出，回来直咳嗽生病了！`, 'warn');
            } else if (!m.mutant && !safeWeapons.includes(gear) && Math.random() < risk(s.expeditionInjureChanceNoWeapon ?? 0.25)) {
              m.injured = true;
              addDiary(`${fm.short}在废墟里不小心划伤了手臂。`, 'warn');
            }

            addDiary(`[[door]] ${fm.short}回来了！${pick(DATA.EXPEDITION_LOOT.stories)} 带回汤 ${soupBack} 份、水 ${waterBack} 份，以及 ${gotNames.join('、')}${bonusNote}`, 'good');
          }
        }
      }
    }

    // 推进天数 & 收音机辐射播报 & 6 大结局检查
    state.day += 1;
    if (state.day === (s.radiationSafeDay || 20) && hasItem('radio')) {
      addDiary('[[radio]] 收音机播报：外部辐射已大幅消退！现在不戴防毒面具出门也安全多了。', 'good');
    }

    if (state.progress.rescue >= (s.rescueGoal || 4)) return finishGame('rescue');
    if (state.progress.twins >= (s.twinsGoal || 3)) return finishGame('twins');
    if (state.progress.agent >= (s.agentGoal || 3)) return finishGame('agent');
    if (state.progress.cats >= (s.catsGoal || 3)) return finishGame('cats');
    if (state.progress.icecream >= (s.icecreamGoal || 2)) return finishGame('icecream');
    if (aliveTotal().length === 0) return finishGame('wipe');

    if (!state.diaryToday.length) {
      state.diaryToday.push({ text: '风平浪静的一天，只有灯泡在头顶微微摇晃。', tone: '' });
    }

    pickDailyEvent();
    resetJournal();
    saveState();
    render();
  }

  function finishGame(endingKey) {
    state.over = true;
    syncBunkerMotion();
    state.ending = endingKey;
    saveState();
    const end = DATA.ENDINGS[endingKey];
    recordSurvivalRun(endingKey, end);
    const isWin = endingKey !== 'wipe';
    dom.endCard.classList.toggle('is-win', isWin);
    dom.endBadge.replaceChildren(icon(end.icon, 84));
    dom.endTitle.replaceChildren(withIcons(end.title, 24));
    dom.endDesc.replaceChildren(withIcons(end.desc));
    dom.endMeta.textContent = `坚持到第 ${state.day} 天 · ${currentDiff().name}`;
    dom.endRoster.innerHTML = '';
    for (const m of state.family) {
      const fm = familyMeta(m.id);
      const line = document.createElement('div');
      let st = '已遇难';
      if (m.location === 'left_behind') st = '留在屋外';
      else if (m.location === 'lost') st = '离家出走';
      else if (m.location === 'missing') st = '外出失踪';
      else if (m.alive) st = isWin ? (m.mutant ? '变异获救' : '成功获救') : '存活';
      line.append(portrait(m, 28), ` ${fm.name}：${st}`);
      dom.endRoster.appendChild(line);
    }
    dom.dialogEnd.showModal();
  }

  // ========== 渲染 ==========
  function portrait(member, size) {
    return icon(member.mutant ? 'mary_jane_mutant' : member.id, size);
  }

  // 与 bunker.svg 的家具对应，依次为物品、中心坐标、大小和挂放角度。
  const bunkerProps = [
    ['lock', 219, 67, 19],
    ['soup', 28, 59, 27], ['water', 56, 59, 27],
    ['medkit', 28, 91, 31], ['gas_mask', 56, 91, 28],
    ['book', 28, 122, 30], ['flashlight', 56, 123, 28],
    ['axe', 43, 28, 30, -43], ['rifle', 317, 29, 54, 32],
    ['map', 301, 55, 33], ['checkers', 333, 56, 31],
    ['radio', 301, 90, 32], ['cards', 333, 89, 27], ['harmonica', 332.5, 118, 25],
    ['ammo', 21, 158, 28], ['bug_spray', 340, 157, 30],
  ];

  // 汤和水只在用尽或重新获得时改变画面，逐份分配无需重建整面货架。
  let displayedProps = [];
  function drawProps() {
    const keys = bunkerProps.map(([id]) => {
      const present = id === 'soup' || id === 'water' ? state[id] > 0 : hasItem(id);
      if (present) return id;
      const broken = DATA.ITEMS[id]?.breakableTo;
      return broken && hasItem(broken) ? broken : null;
    });
    if (keys.every((key, i) => key === displayedProps[i])) return;
    displayedProps = keys;
    dom.bunkerProps.replaceChildren();
    for (const [i, key] of keys.entries()) {
      if (!key) continue;
      const [id, x, y, size, angle] = bunkerProps[i];
      // 破损武器保留右下角的红叉，缩小后正放在挂板上。
      const width = angle && key !== id ? 24 : size;
      const item = icon(key, width, x - width / 2, y - width / 2);
      if (angle && key === id) item.setAttribute('transform', `rotate(${angle} ${x} ${y})`);
      dom.bunkerProps.appendChild(item);
    }
  }

  function syncBunkerMotion() {
    const paused = document.hidden || !state || state.over || !dom.rushOverlay.hidden;
    dom.bunkerSvg.classList.toggle('is-paused', paused);
  }

  function castElement(tag, attributes, parent = dom.bunkerLabels) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.appendChild(node);
    return node;
  }

  // 只在成员进出时增删立绘，避免分配物资和跨天时重新播放待机动作。
  const castSlots = new Map();
  function placeFigure(id, center, ground, scale) {
    castElement('ellipse', { cx: center, cy: ground, rx: scale * 48, ry: scale * 8 }, dom.bunkerShadows);
    let slot = castSlots.get(id);
    if (!slot) {
      const group = castElement('g', {}, dom.bunkerCast);
      const body = figure(id, 0, 0, scale);
      group.appendChild(body);
      slot = { group, key: body.dataset?.figure || id };
      castSlots.set(id, slot);
    }
    slot.group.setAttribute('transform', `translate(${center} ${ground})`);
    return slot.key;
  }

  // 父母站在两侧，孩子往前半步。按头顶定位状态，兼顾帽檐、马尾和身高差。
  const familyOrder = ['dolores', 'mary_jane', 'timmy', 'ted'];
  const figureHeights = { dolores: 194, mary_jane: 181, mary_jane_mutant: 181, timmy: 164, ted: 205 };

  function bunkerMember(m) {
    const member = familyMeta(m.id);
    const marks = ['sick', 'injured', 'crazy'].filter((key) => m[key]);
    if (!m.mutant && m.fatigueDays > 0) marks.push('fatigue');
    return {
      id: m.mutant ? 'mary_jane_mutant' : m.id,
      name: m.mutant ? '变异女儿' : member.short,
      ground: member.isChild ? 174 : 168,
      marks,
    };
  }

  function drawBunkerMember({ id, name, ground, marks }, center) {
    const scale = .48;
    const figureKey = placeFigure(id, center, ground, scale);
    const label = castElement('text', { x: center, y: ground + 14, class: 'bunker-name' });
    label.textContent = name;

    if (!marks.length) return;
    const cols = Math.min(marks.length, 2);
    const width = cols * 16 + 4;
    const height = Math.ceil(marks.length / cols) * 16 + 4;
    const top = ground - (figureHeights[figureKey] || 205) * scale - height - 3.5;
    castElement('rect', {
      x: center - width / 2, y: top, width, height, rx: 7,
      fill: '#fff0c7', stroke: '#493225', 'stroke-width': 1.3,
    });
    marks.forEach((key, i) => {
      const row = Math.floor(i / cols);
      const count = Math.min(cols, marks.length - row * cols);
      const x = center - count * 8 + (i % cols) * 16;
      dom.bunkerLabels.appendChild(icon(key, 16, x, top + 2 + row * 16));
    });
  }

  let displayedCast = '';
  function renderBunkerSvg() {
    syncBunkerMotion();
    drawProps();
    const inside = aliveInShelter()
      .sort((a, b) => familyOrder.indexOf(a.id) - familyOrder.indexOf(b.id))
      .map(bunkerMember);
    const pets = state.pets || [];
    const layout = JSON.stringify([inside, pets]);
    if (layout === displayedCast) return;
    displayedCast = layout;

    dom.bunkerShadows.replaceChildren();
    dom.bunkerLabels.replaceChildren();
    const present = new Set([...inside.map((m) => m.id), ...pets]);
    for (const [id, slot] of castSlots) {
      if (present.has(id)) continue;
      slot.group.remove();
      castSlots.delete(id);
    }
    // 只剩两三人时分站门边，给门闩上的挂锁和头顶的状态图标留出空间。
    const gap = inside.length === 2 ? 128 : inside.length === 3 ? 64 : 49;
    inside.forEach((m, i) => drawBunkerMember(m, 180 + (i - (inside.length - 1) / 2) * gap));
    if (hasPet('pancake')) placeFigure('pancake', 60, 184, .39);
    if (hasPet('sharikov')) placeFigure('sharikov', 300, 181, .38);

    const names = inside.map((m) => m.name);
    for (const pet of pets) {
      if (DATA.PETS[pet]) names.push(DATA.PETS[pet].name);
    }
    dom.bunkerSvg.setAttribute('aria-label', '地下室，' + (names.join('、') || '暂时无人'));
  }

  function renderGearStrip() {
    dom.gearStrip.innerHTML = '';
    for (const pid of state.pets || []) {
      const p = DATA.PETS[pid];
      if (!p) continue;
      const b = document.createElement('span');
      b.className = 'gear-badge';
      b.append(icon(pid, 23), p.name);
      dom.gearStrip.appendChild(b);
    }
    const entries = Object.entries(state.items);
    if (!entries.length && !(state.pets || []).length) {
      const empty = document.createElement('span');
      empty.className = 'gear-badge';
      empty.textContent = '暂无工具装备';
      dom.gearStrip.appendChild(empty);
      return;
    }
    for (const [id, count] of entries) {
      const it = DATA.ITEMS[id];
      if (!it) continue;
      const b = document.createElement('span');
      b.className = 'gear-badge' + (it.kind === 'broken' ? ' is-broken' : '');
      b.append(icon(id, 20), it.name, count > 1 ? `×${count}` : '');
      dom.gearStrip.appendChild(b);
    }
  }

  function renderDiaryTab() {
    const wrap = document.createElement('div');
    const history = Array.isArray(state.diaryHistory) ? state.diaryHistory : [];
    const pages = [
      ...history.map((item) => ({ day: item.day, entries: item.entries || [], current: false })),
      { day: state.day, entries: state.diaryToday || [], current: true },
    ];
    let idx = pages.length - 1;
    if (diaryViewDay !== null) {
      const found = pages.findIndex((p) => p.day === diaryViewDay);
      if (found >= 0) idx = found;
      else diaryViewDay = null;
    }
    const page = pages[idx];

    if (pages.length > 1) {
      const pager = document.createElement('div');
      pager.className = 'diary-pager';

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'diary-page-btn';
      prevBtn.textContent = '← 前一天';
      prevBtn.disabled = idx <= 0;
      prevBtn.addEventListener('click', () => {
        diaryViewDay = pages[idx - 1].day;
        playSfx('tap');
        journalScroll.set('diary', 0);
        renderJournal('diary');
        dom.journalContent.scrollTop = 0;
      });

      const title = document.createElement('span');
      title.className = 'diary-page-title';
      title.textContent = `第 ${page.day} 天${page.current ? '（今天）' : ''}`;

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'diary-page-btn';
      nextBtn.textContent = '后一天 →';
      nextBtn.disabled = idx >= pages.length - 1;
      nextBtn.addEventListener('click', () => {
        const target = pages[idx + 1];
        diaryViewDay = target.current ? null : target.day;
        playSfx('tap');
        journalScroll.set('diary', 0);
        renderJournal('diary');
        dom.journalContent.scrollTop = 0;
      });

      pager.append(prevBtn, title, nextBtn);
      wrap.appendChild(pager);
    }

    for (const entry of page.entries) {
      const d = document.createElement('div');
      d.className = 'diary-entry' + (entry.tone === 'warn' ? ' is-warn' : entry.tone === 'good' ? ' is-good' : '');
      d.appendChild(withIcons(entry.text));
      wrap.appendChild(d);
    }
    if (page.current && state.expedition) {
      const fm = familyMeta(state.expedition.memberId);
      const d = document.createElement('div');
      d.className = 'diary-entry is-good';
      const member = state.family.find((m) => m.id === fm.id);
      d.append(portrait(member, 24), ` ${fm.short}外出探索中，预计 ${state.expedition.daysLeft} 天后返回。`);
      wrap.appendChild(d);
    }
    return wrap;
  }

  function renderRationsTab() {
    const s = cfg().survival;
    const wrap = document.createElement('div');

    const stock = document.createElement('div');
    stock.className = 'diary-entry ration-stock';
    stock.append('库存');
    for (const [id, label] of [
      ['soup', `汤 ${formatPortions(state.soup)}`],
      ['water', `水 ${formatPortions(state.water)}`],
      ['medkit', `急救 ${state.items.medkit || 0}`],
    ]) {
      const item = document.createElement('span');
      item.append(icon(id), label);
      stock.appendChild(item);
    }
    wrap.appendChild(stock);

    for (const m of state.family) {
      if (m.location === 'left_behind') continue;
      const fm = familyMeta(m.id);
      const card = document.createElement('div');
      card.className = 'member-card' + (!m.alive || m.location !== 'shelter' ? ' is-away' : '');

      const head = document.createElement('div');
      head.className = 'member-head';
      const nm = document.createElement('span');
      nm.className = 'member-name';
      nm.append(portrait(m, 32), fm.name);
      head.appendChild(nm);

      const states = document.createElement('div');
      states.className = 'member-states';
      const tag = (txt, cls = '', id = '') => {
        const sp = document.createElement('span');
        sp.className = `st-tag ${cls}`;
        if (id) sp.appendChild(icon(id, 16));
        sp.append(txt);
        states.appendChild(sp);
      };
      if (m.location === 'lost') tag('离家出走', 'is-bad');
      else if (m.location === 'missing') tag('外出失踪', 'is-bad');
      else if (!m.alive) tag('已遇难', 'is-bad');
      else if (m.location === 'expedition') tag('外出中', 'is-ok');
      else {
        if (m.mutant) tag('变异无敌', 'is-mutant');
        if (!m.mutant && m.fatigueDays > 0) tag(`疲惫(${m.fatigueDays})`, 'is-tired', 'fatigue');
        if (m.daysNoWater >= (s.thirstDaysToDehydrated || 4)) tag('脱水!', 'is-bad', 'thirst');
        else if (m.daysNoWater >= (s.thirstDaysToThirsty || 2)) tag('口渴', 'is-bad', 'thirst');
        if (m.daysNoSoup >= (s.hungerDaysToStarving || 7)) tag('极饿!', 'is-bad', 'hunger');
        else if (m.daysNoSoup >= (s.hungerDaysToHungry || 3)) tag('饥饿', 'is-bad', 'hunger');
        if (m.sick) tag('生病', 'is-bad', 'sick');
        if (m.injured) tag('受伤', 'is-bad', 'injured');
        if (m.crazy) tag('崩溃', 'is-bad', 'crazy');
        if (!states.children.length) tag('健康', 'is-ok');
      }
      head.appendChild(states);
      card.appendChild(head);

      if (m.alive && m.location === 'shelter') {
        const row = document.createElement('div');
        row.className = 'ration-btns';

        const wb = document.createElement('button');
        wb.type = 'button';
        wb.className = 'r-btn' + (m.wateredToday ? ' active-water' : '');
        if (m.mutant) {
          wb.append(icon('water'), '免疫渴');
          wb.disabled = true;
        } else {
          wb.append(icon('water'), m.wateredToday ? '已喝水' : '喝 1 口水');
          wb.disabled = !m.wateredToday && state.water <= 0;
          wb.addEventListener('click', () => {
            if (m.wateredToday) { m.wateredToday = false; state.water += 1; }
            else if (state.water > 0) { m.wateredToday = true; state.water -= 1; }
            playSfx('tap'); saveState(); render();
          });
        }

        const sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'r-btn' + (m.fedToday ? ' active-soup' : '');
        sb.append(icon('soup'), m.fedToday ? '已喝汤' : '喝 1 份汤');
        sb.disabled = !m.fedToday && state.soup <= 0;
        sb.addEventListener('click', () => {
          if (m.fedToday) { m.fedToday = false; state.soup += 1; }
          else if (state.soup > 0) { m.fedToday = true; state.soup -= 1; }
          playSfx('tap'); saveState(); render();
        });

        const mb = document.createElement('button');
        mb.type = 'button';
        mb.className = 'r-btn' + (m.medToday ? ' active-med' : '');
        const needsMed = (m.sick || m.injured) && !m.mutant;
        mb.append(icon('medkit'), m.medToday ? '已治疗' : '急救包');
        mb.disabled = !m.medToday && (!needsMed || !hasItem('medkit'));
        mb.addEventListener('click', () => {
          if (m.medToday) { m.medToday = false; addItem('medkit', 1); }
          else if (needsMed && hasItem('medkit')) { m.medToday = true; removeItem('medkit', 1); }
          playSfx('tap'); saveState(); render();
        });

        row.append(wb, sb, mb);
        card.appendChild(row);
      }

      wrap.appendChild(card);
    }
    return wrap;
  }

  function renderEventTab() {
    const wrap = document.createElement('div');
    if (!state.currentEventId) {
      const calm = document.createElement('div');
      calm.className = 'diary-entry';
      calm.textContent = '今天没有突发事件，安心分配物资或派人外出吧！';
      wrap.appendChild(calm);
      return wrap;
    }
    const ev = DATA.EVENTS.find((e) => e.id === state.currentEventId);
    const box = document.createElement('div');
    box.className = 'event-box';
    const badge = document.createElement('span');
    badge.className = 'event-badge';
    badge.append(icon(ev.icon), ' ', withIcons(ev.tag || '事件'));
    const title = document.createElement('h3');
    title.className = 'event-title';
    title.appendChild(withIcons(ev.title, 22));
    const desc = document.createElement('p');
    desc.className = 'event-desc';
    desc.appendChild(withIcons(ev.desc));
    const list = document.createElement('div');
    list.className = 'choice-list';

    for (const ch of ev.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const missingItem = ch.needItem && !hasItem(ch.needItem);
      const missingConsume = ch.consumeItem && !hasItem(ch.consumeItem);
      const req = ch.result && ch.result.requireSupply;
      const missingSupply = req && ((req.soup && state.soup < req.soup) || (req.water && state.water < req.water));
      btn.className = 'choice-btn' + (state.chosenOptionId === ch.id ? ' is-picked' : '');
      btn.disabled = Boolean(missingItem || missingConsume || missingSupply);
      if (state.chosenOptionId === ch.id) btn.append('✓ ');
      btn.appendChild(withIcons(ch.label));
      if (ch.needItem) btn.append(' [', icon(ch.needItem, 20), DATA.ITEMS[ch.needItem].name, ']');
      btn.addEventListener('click', () => {
        state.chosenOptionId = ch.id;
        playSfx('tap');
        saveState();
        render();
      });
      list.appendChild(btn);
    }

    box.append(badge, title, desc, list);
    wrap.appendChild(box);
    return wrap;
  }

  function renderExpTab() {
    const wrap = document.createElement('div');

    if (state.expedition) {
      const fm = familyMeta(state.expedition.memberId);
      const box = document.createElement('div');
      box.className = 'diary-entry is-good';
      const member = state.family.find((m) => m.id === fm.id);
      const gearId = state.expedition.gearId;
      box.append(portrait(member, 26), ` ${fm.name} 正在外出探索（`);
      if (gearId) box.append('携带 ', icon(gearId, 20), DATA.ITEMS[gearId].name);
      else box.append('空手出发');
      box.append(`），预计 ${state.expedition.daysLeft} 天后返回！`);
      wrap.appendChild(box);
      return wrap;
    }

    const inside = aliveInShelter();
    if (!inside.length) {
      wrap.appendChild(Object.assign(document.createElement('div'), { className: 'diary-entry is-warn', textContent: '避难所里没人可派啦！' }));
      return wrap;
    }
    const eligible = inside.filter((m) => m.mutant || m.fatigueDays <= 0 || inside.length === 1);
    if (!eligible.some((m) => m.id === expDraft.memberId)) expDraft.memberId = eligible[0]?.id || '';
    if (expDraft.gearId && !hasItem(expDraft.gearId)) expDraft.gearId = '';

    const s1 = document.createElement('div');
    s1.className = 'exp-section';
    s1.innerHTML = '<div class="exp-title">① 选择外出成员（疲惫中成员需先休息）</div>';
    const r1 = document.createElement('div');
    r1.className = 'chip-row';
    if (!eligible.length) {
      r1.appendChild(Object.assign(document.createElement('div'), {
        className: 'diary-entry is-warn',
        textContent: '大家都在休息恢复中，暂时没人可派。',
      }));
    } else {
      for (const m of eligible) {
        const fm = familyMeta(m.id);
        const tired = !m.mutant && m.fatigueDays > 0;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pick-chip' + (expDraft.memberId === m.id ? ' active' : '');
        b.append(portrait(m, 26), fm.short);
        if (m.mutant) b.append('变异');
        if (tired) b.append(icon('fatigue', 16), `累${m.fatigueDays}`);
        else if (fm.stats.carryBonus) b.append('+1');
        b.addEventListener('click', () => { expDraft.memberId = m.id; render(); });
        r1.appendChild(b);
      }
    }
    s1.appendChild(r1);
    wrap.appendChild(s1);
    if (!eligible.length) return wrap;

    const s2 = document.createElement('div');
    s2.className = 'exp-section';
    s2.innerHTML = '<div class="exp-title">② 随身带 1 件物品（有概率丢失）</div>';
    const r2 = document.createElement('div');
    r2.className = 'chip-row';
    const gearOpts = [''].concat(
      Object.keys(state.items).filter((id) => {
        const it = DATA.ITEMS[id];
        return it && it.kind !== 'broken' && id !== 'soup' && id !== 'water';
      })
    );
    for (const gid of gearOpts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick-chip' + (expDraft.gearId === gid ? ' active' : '');
      const hasBonus = gid && DATA.EXPEDITION_GEAR_BONUSES && DATA.EXPEDITION_GEAR_BONUSES[gid];
      if (gid) b.append(icon(gid, 21), DATA.ITEMS[gid].name);
      else b.textContent = '空手';
      if (hasBonus) b.appendChild(icon('bonus', 15));
      b.addEventListener('click', () => { expDraft.gearId = gid; render(); });
      r2.appendChild(b);
    }
    s2.appendChild(r2);
    if (expDraft.gearId && DATA.EXPEDITION_GEAR_BONUSES && DATA.EXPEDITION_GEAR_BONUSES[expDraft.gearId]) {
      const list = DATA.EXPEDITION_GEAR_BONUSES[expDraft.gearId];
      const totalW = list.reduce((acc, x) => acc + Math.max(0, Number(x.weight) || 0), 0);
      const chance = cfg().survival.expeditionBonusChance ?? 0.65;
      const hint = document.createElement('div');
      hint.style.fontSize = '11.5px';
      hint.style.color = '#2f6b2c';
      hint.style.fontWeight = '700';
      const detail = list.map((x) => {
        const w = Math.max(0, Number(x.weight) || 0);
        const pct = totalW > 0 ? (chance * (w / totalW) * 100).toFixed(1) : '0.0';
        return `${x.label}(${pct}%)`;
      }).join(' / ');
      hint.append(icon('bonus', 16), withIcons(` 定向加成（总 ${Math.round(chance * 100)}%）：${detail}`));
      s2.appendChild(hint);
    }
    wrap.appendChild(s2);

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'primary-btn';
    goBtn.append(icon('door', 22), ` 立刻派 ${familyMeta(expDraft.memberId).short} 出发！`);
    goBtn.addEventListener('click', () => {
      if (inside.length === 1 && !confirm('这是避难所最后一位成员，确定派 TA 冒险外出吗？')) return;
      const m = state.family.find((x) => x.id === expDraft.memberId);
      const fm = familyMeta(m.id);
      const s = cfg().survival;
      const minD = s.minExpeditionDays || 2;
      const maxD = s.maxExpeditionDays || 4;
      const daysLeft = minD + Math.floor(Math.random() * (maxD - minD + 1));
      if (expDraft.gearId) removeItem(expDraft.gearId, 1);
      m.location = 'expedition';
      state.expedition = { memberId: m.id, gearId: expDraft.gearId, daysLeft };
      // 若避难所已无人留守，或当前是失踪接应事件，清空当天待办事件
      const curEv = state.currentEventId ? DATA.EVENTS.find((ev) => ev.id === state.currentEventId) : null;
      if (aliveInShelter().length === 0 || curEv?.requiresMissing) {
        state.currentEventId = null;
        state.chosenOptionId = null;
      }
      addDiary(`已派 ${fm.short} 外出搜刮物资，希望平安归来。`, 'good');
      expDraft.gearId = '';
      playSfx('tap');
      showToast(`[[exp]] ${fm.short}已出发，预计 ${daysLeft} 天后返回！`);
      saveState();
      render();
    });
    wrap.appendChild(goBtn);
    return wrap;
  }

  function render() {
    if (!state) return;
    dom.dayPill.textContent = `第 ${state.day} 天`;
    dom.pillSoup.replaceChildren(icon('soup'), String(state.soup));
    dom.pillWater.replaceChildren(icon('water'), String(state.water));
    dom.pillSoup.setAttribute('aria-label', `罐头汤 ${state.soup} 份`);
    dom.pillWater.setAttribute('aria-label', `矿泉水 ${state.water} 份`);
    dom.btnNextDay.textContent = `进入第 ${state.day + 1} 天 →`;

    renderBunkerSvg();
    renderGearStrip();
    renderJournal();
  }

  function resetJournal() {
    activeTab = 'diary';
    diaryViewDay = null;
    journalScroll.clear();
    dom.journalContent.scrollTop = 0;
  }

  function renderJournal(tab = activeTab) {
    // 在替换内容前记住各页的位置，避免切换事件或连续分配物资时滚回顶部。
    const content = dom.journalContent;
    journalScroll.set(activeTab, content.scrollTop);
    activeTab = tab;
    const pending = Boolean(state.currentEventId && !state.chosenOptionId);
    dom.journalTabs.forEach((btn) => {
      const selected = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      btn.classList.toggle('has-dot', btn.dataset.tab === 'event' && pending);
    });

    content.setAttribute('aria-labelledby', 'tab-' + activeTab);
    content.replaceChildren(journalPages[activeTab]());
    content.scrollTop = journalScroll.get(activeTab) || 0;

    dom.footerHint.textContent = pending
      ? '提醒：事件页还有决定没选'
      : '确认配给与事件后翻页';
  }

  function bindTapGestures() {
    document.addEventListener('dblclick', (event) => event.preventDefault());

    // 部分内置浏览器仍会在文字和插画上双击放大。控件保留原生点击，滑动不参与判定。
    let lastTap = null;
    const clearTap = () => { lastTap = null; };
    document.addEventListener('touchmove', clearTap, { passive: true });
    document.addEventListener('touchcancel', clearTap, { passive: true });
    document.addEventListener('touchend', (event) => {
      if (event.touches.length || event.changedTouches.length !== 1 || event.target.closest?.('button, a')) {
        clearTap();
        return;
      }
      const { clientX: x, clientY: y } = event.changedTouches[0];
      const time = event.timeStamp;
      if (event.cancelable && lastTap && time - lastTap.time < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 24) {
        event.preventDefault();
      }
      lastTap = { x, y, time };
    }, { passive: false });
  }

  // 信息区无法滚动或已到边缘时拦住滚轮和触摸滚动，防止冒泡到外层页面引起回弹。
  function bindScrollContain(el) {
    let startY = 0;
    el.addEventListener('wheel', (event) => {
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) {
        event.preventDefault();
        return;
      }
      if ((event.deltaY < 0 && el.scrollTop <= 0) || (event.deltaY > 0 && el.scrollTop >= maxScroll)) {
        event.preventDefault();
      }
    }, { passive: false });
    el.addEventListener('touchstart', (event) => {
      startY = event.touches[0]?.clientY ?? 0;
    }, { passive: true });
    el.addEventListener('touchmove', (event) => {
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) {
        event.preventDefault();
        return;
      }
      const currentY = event.touches[0]?.clientY ?? startY;
      const dy = currentY - startY;
      startY = currentY;
      if ((dy > 0 && el.scrollTop <= 0) || (dy < 0 && el.scrollTop >= maxScroll - 1)) {
        event.preventDefault();
      }
    }, { passive: false });
  }

  function bindEvents() {
    document.addEventListener('visibilitychange', syncBunkerMotion);
    bindTapGestures();
    bindScrollContain(dom.journalContent);
    dom.journalTabs.forEach((btn, index, tabs) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.tab === activeTab) return;
        playSfx('tap');
        renderJournal(btn.dataset.tab);
      });
      btn.addEventListener('keydown', (event) => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = tabs[(index + step + tabs.length) % tabs.length];
        next.focus({ preventScroll: true });
        renderJournal(next.dataset.tab);
      });
    });

    dom.btnNextDay.addEventListener('click', advanceDay);
    dom.btnRushStart.addEventListener('click', startRush);
    dom.btnRushUndo.addEventListener('click', undoRush);
    dom.btnRushFinish.addEventListener('click', reviewRush);
    dom.btnRushConfirm.addEventListener('click', finishRush);
    dom.btnMenu.addEventListener('click', () => dom.dialogMenu.showModal());
    dom.btnRankings.addEventListener('click', openTopRecords);
    dom.btnHomeRecords.addEventListener('click', openTopRecords);
    dom.btnTopRecords.addEventListener('click', openTopRecords);
    dom.btnRestart.addEventListener('click', () => {
      dom.dialogMenu.close();
      startNewGame();
    });
    dom.btnEndRestart.addEventListener('click', () => {
      dom.dialogEnd.close();
      startNewGame();
    });
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => b.closest('dialog').close());
    });
    dom.dialogMenu.addEventListener('click', (e) => {
      if (e.target === dom.dialogMenu) dom.dialogMenu.close();
    });
    dom.dialogRecords.addEventListener('click', (e) => {
      if (e.target === dom.dialogRecords) dom.dialogRecords.close();
    });
  }

  async function init() {
    prepareBunker(dom.bunkerRoom);
    await loadExternalConfig();
    configure(DATA);
    bindEvents();
    const saved = loadState();
    if (saved && saved._tag === SAVE_TAG && saved.rushDone && !saved.over) {
      state = saved;
      render();
    } else {
      startNewGame();
    }
  }

  init();
})();
