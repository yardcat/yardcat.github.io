(() => {
  'use strict';

  const DEFAULT_DATA = window.SURVIVAL_DATA;
  const { icon, figure, prepareBunker, createEventArt, withIcons, configure } = window.SurvivalIcons;
  let DATA = DEFAULT_DATA;
  const SAVE_KEY = 'sixty-sec:save';
  const SAVE_TAG = '2026-12-27-r11'; // 更新版本时改此标记，自动丢弃旧档重开
  const TOP_KEY = 'sixty-sec:top-records'; // 历史排行榜本地缓存，不随版本重置
  const ACH_KEY = 'sixty-sec:achievements'; // 成就与已解锁结局，不随版本重置
  const VEHICLE_KEY = 'sixty-sec:vehicle'; // 跨局保存房车逃生零件
  const VEHICLE_PARTS = ['armor', 'weapons', 'decor', 'wheels'];
  const VEHICLE_PART_NAMES = { armor: '装甲板', weapons: '车载防卫器', decor: '涂装饰件', wheels: '越野轮胎' };
  const LOSE_ENDINGS = new Set(['wipe', 'raider_overrun', 'driven_away', 'feline_domination']);
  const LEADERBOARD_API = '/api/survival/leaderboard';

  const ACHIEVEMENTS = [
    { id: 'full_house', icon: 'family', name: '全员到齐', desc: '开局搜救把 4 名家人全部带进避难所' },
    { id: 'risk_taker', icon: 'siren', name: '铤而走险', desc: '搜救时间归零后仍冒险带回最后一份补给/家人' },
    { id: 'survivor_10', icon: 'diary', name: '十日煎熬', desc: '单局坚持到第 10 天' },
    { id: 'survivor_20', icon: 'compass', name: '二十日老兵', desc: '单局坚持到第 20 天' },
    { id: 'survivor_30', icon: 'trophy', name: '地下室传奇', desc: '单局坚持到第 30 天' },
    { id: 'survivor_50', icon: 'trophy', name: '五十日活化石', desc: '单局坚持到第 50 天' },
    { id: 'rad_clear', icon: 'radio', name: '重见蓝天', desc: '坚持到外部辐射彻底消退' },
    { id: 'first_expedition', icon: 'exp', name: '初探废墟', desc: '首次派人外出探索并平安返回' },
    { id: 'lucky_suitcase', icon: 'suitcase', name: '神秘大箱子', desc: '首次打开手提箱获得物资组合' },
    { id: 'handyman', icon: 'wrench', name: '全能修理工', desc: '使用百科手册修好损坏的装备' },
    { id: 'mutant_mary', icon: 'mary_jane_mutant', name: '绿皮奇迹', desc: '见证女儿春妮变异成「绿皮玛丽」' },
    { id: 'pet_pancake', icon: 'pancake', name: '旺财入伙', desc: '收养狗狗「旺财」' },
    { id: 'pet_sharikov', icon: 'sharikov', name: '猫王降临', desc: '收养猫咪「招财」' },
    { id: 'dark_side', icon: 'warning', name: '黑暗面', desc: '在废土中抢劫了无辜的邻居或流浪汉' },
    { id: 'first_win', icon: 'end_rescue', name: '重见天日', desc: '达成任意 1 个胜利结局' },
    { id: 'win_rescue', icon: 'end_rescue', name: '正规军驾到', desc: '达成「军队破门救援」结局' },
    { id: 'win_twins', icon: 'end_twins', name: '新社区伙伴', desc: '达成「双胞胎汇合大团圆」结局' },
    { id: 'win_agent', icon: 'end_agent', name: '绝密护送', desc: '达成「秘密特工撤离」结局' },
    { id: 'win_scientist', icon: 'radiation', name: '冲向星辰', desc: '达成「疯狂科学家火箭升空」结局' },
    { id: 'win_cats', icon: 'end_cats', name: '猫王御用铲屎官', desc: '达成「招财猫咪帝国」结局' },
    { id: 'win_vehicle', icon: 'wrench', name: '废土狂飙', desc: '集齐零件并达成「改装房车逃生」结局' },
    { id: 'all_alive_win', icon: 'celebrate', name: '一个都不能少', desc: '4 名家人全部存活并达成胜利结局' },
    { id: 'hard_win', icon: 'hard', name: '绝境求生', desc: '在「困难」及以上难度达成任意胜利结局' },
    { id: 'grade_s', icon: 'gold', name: 'S 级守门人', desc: '单局综合评级达到 S 级（≥780 分）' },
    { id: 'endings_3', icon: 'flag', name: '多线大师', desc: '累计解锁 3 种不同的胜利结局' },
    { id: 'endings_all', icon: 'gold', name: '全结局制霸', desc: '累计解锁全部 6 种不同的胜利结局' },
    { id: 'lone_survivor', icon: 'brain', name: '孤胆守门人', desc: '仅剩 1 名家人存活时达成胜利结局' },
    { id: 'lose_cats', icon: 'sharikov', name: '猫奴惨案', desc: '克隆猫群断汤，触发「被猫咪统治」结局' },
    { id: 'lose_raiders', icon: 'warning', name: '门户失守', desc: '连续失守触发「被强盗占领」结局' },
    { id: 'lose_driven', icon: 'door', name: '无家可归', desc: '独自外出未锁门触发「被驱逐」结局' },
  ];

  const $ = (id) => document.getElementById(id);
  const dom = {
    dayPill: $('day-pill'),
    pillSoup: $('pill-soup'),
    pillWater: $('pill-water'),
    btnRankings: $('btn-rankings'),
    btnMenu: $('btn-menu'),
    eventPicture: $('event-picture'),
    bunkerSvg: $('bunker-svg'),
    bunkerRoom: $('bunker-room'),
    bunkerProps: $('bunker-props'),
    bunkerFeedback: $('bunker-feedback'),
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
    btnHomeAch: $('btn-home-ach'),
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
    btnAchievements: $('btn-achievements'),
    dialogRecords: $('dialog-records'),
    recordsStatus: $('records-status'),
    menuTopRecords: $('menu-top-records'),
    dialogAchievements: $('dialog-achievements'),
    achProgressFill: $('ach-progress-fill'),
    achStatus: $('ach-status'),
    achList: $('ach-list'),
    btnRestart: $('btn-restart'),
    dialogEnd: $('dialog-end'),
    endCard: $('end-card'),
    endScene: $('end-scene'),
    endBadge: $('end-badge'),
    endTitle: $('end-title'),
    endDesc: $('end-desc'),
    endMeta: $('end-meta'),
    endRoster: $('end-roster'),
    btnEndRestart: $('btn-end-restart'),
    toast: $('toast'),
  };

  const illustrateEvent = createEventArt(dom.eventPicture);
  let state = null;
  let activeTab = 'diary';
  let diaryViewDay = null; // null 表示始终看当天日志
  const journalScroll = new Map();
  const journalPages = { diary: renderDiaryTab, rations: renderRationsTab, event: renderEventTab, exp: renderExpTab };
  let leaderboardRequest = null;
  let rush = null;
  let expDraft = { memberId: null, gearId: '', locationId: 'supermarket' };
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

  function diffMultFor(diff, diffId) {
    if (diffId === 'tsar_bomba' || diff === '炼狱') return 2.5;
    if (diffId === 'nightmare' || diff === '噩梦') return 2.0;
    if (diffId === 'hard' || diff === '困难') return 1.6;
    if (diffId === 'fat_man' || diff === '正常') return 1.3;
    if (diffId === 'little_boy' || diff === '简单') return 1.0;
    return 1.3;
  }

  function gradeFor(score) {
    if (score >= 780) return 'S';
    if (score >= 580) return 'A';
    if (score >= 400) return 'B';
    if (score >= 200) return 'C';
    return 'D';
  }

  function computeRating(day, survivors, win, diff, diffId) {
    const mult = diffMultFor(diff, diffId);
    const raw = win
      ? 200 + Math.max(0, 60 - day) * 6 + survivors * 40
      : Math.min(day, 60) * 2;
    const score = Math.round(raw * mult);
    return { score, grade: gradeFor(score) };
  }

  function normalizeRecord(rec) {
    const day = Number.isSafeInteger(rec.day) ? rec.day : 1;
    const win = Boolean(rec.win);
    const diff = rec.diff || '正常';
    const diffId = rec.diffId || '';
    const survivors = Number.isSafeInteger(rec.survivors) && rec.survivors >= 0 && rec.survivors <= 4
      ? rec.survivors
      : (win ? 1 : 0);
    const { score, grade } = computeRating(day, survivors, win, diff, diffId);
    return { ...rec, day, win, diff, diffId, survivors, score, grade };
  }

  function compareRecords(a, b) {
    return (b.score - a.score) ||
      (Number(b.win) - Number(a.win)) ||
      (a.win ? (a.day - b.day) : (b.day - a.day)) ||
      (b.survivors - a.survivors) ||
      ((a.ts || 0) - (b.ts || 0));
  }

  function loadTopRecords() {
    try {
      const raw = localStorage.getItem(TOP_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.map(normalizeRecord).sort(compareRecords) : [];
    } catch {
      return [];
    }
  }

  function saveTopRecords(list) {
    try {
      localStorage.setItem(TOP_KEY, JSON.stringify(list.map(normalizeRecord).sort(compareRecords).slice(0, 5)));
    } catch {
      // 忽略
    }
  }

  function loadAchievements() {
    try {
      const raw = localStorage.getItem(ACH_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        unlocked: parsed && typeof parsed.unlocked === 'object' && parsed.unlocked ? parsed.unlocked : {},
        endings: Array.isArray(parsed?.endings) ? parsed.endings : [],
      };
    } catch {
      return { unlocked: {}, endings: [] };
    }
  }

  function saveAchievements(store) {
    try {
      localStorage.setItem(ACH_KEY, JSON.stringify(store));
    } catch {
      // 忽略
    }
  }

  function updateAchCountLabels() {
    const store = loadAchievements();
    const got = ACHIEVEMENTS.filter((a) => store.unlocked[a.id]).length;
    const total = ACHIEVEMENTS.length;
    if (dom.btnHomeAch) dom.btnHomeAch.lastChild.textContent = `成就 ${got}/${total}`;
    if (dom.btnAchievements) dom.btnAchievements.lastChild.textContent = `成就徽章 ${got}/${total}`;
  }

  function unlockAchievements(ids, endingsToAdd = []) {
    const list = Array.isArray(ids) ? ids : [ids];
    const store = loadAchievements();
    const newly = [];
    let changed = false;
    for (const endKey of endingsToAdd) {
      if (endKey && endKey !== 'wipe' && !store.endings.includes(endKey)) {
        store.endings.push(endKey);
        changed = true;
      }
    }
    const allIds = [...list];
    if (store.endings.length >= 3) allIds.push('endings_3');
    if (store.endings.length >= 6) allIds.push('endings_all');
    for (const id of allIds) {
      if (!id || store.unlocked[id]) continue;
      const meta = ACHIEVEMENTS.find((a) => a.id === id);
      if (!meta) continue;
      store.unlocked[id] = Date.now();
      newly.push(meta);
      changed = true;
    }
    if (!changed) return;
    saveAchievements(store);
    updateAchCountLabels();
    if (newly.length) {
      playSfx('tap');
      const names = newly.map((a) => a.name).join('、');
      showToast(`[[gold]] 成就解锁：${names}`, 3200);
    }
  }

  function checkDayAchievements() {
    const got = [];
    if (state.day >= 10) got.push('survivor_10');
    if (state.day >= 20) got.push('survivor_20');
    if (state.day >= 30) got.push('survivor_30');
    if (state.day >= 50) got.push('survivor_50');
    if (got.length) unlockAchievements(got);
  }

  function renderAchievements() {
    if (!dom.achList) return;
    const store = loadAchievements();
    const got = ACHIEVEMENTS.filter((a) => store.unlocked[a.id]).length;
    const total = ACHIEVEMENTS.length;
    dom.achStatus.textContent = `已解锁 ${got} / ${total}`;
    dom.achProgressFill.style.width = `${Math.round((got / total) * 100)}%`;

    const frag = document.createDocumentFragment();
    for (const ach of ACHIEVEMENTS) {
      const ts = store.unlocked[ach.id];
      const unlocked = Boolean(ts);
      const card = document.createElement('div');
      card.className = 'ach-card' + (unlocked ? ' is-unlocked' : '');
      const ico = document.createElement('span');
      ico.className = 'ach-icon';
      ico.appendChild(icon(ach.icon, 24));
      const body = document.createElement('div');
      body.className = 'ach-body';
      const name = document.createElement('div');
      name.className = 'ach-name';
      name.textContent = ach.name;
      const desc = document.createElement('div');
      desc.className = 'ach-desc';
      desc.textContent = ach.desc;
      body.append(name, desc);
      const flag = document.createElement('span');
      flag.className = 'ach-flag';
      if (unlocked) {
        const d = new Date(ts);
        flag.textContent = `${d.getMonth() + 1}/${d.getDate()}`;
      } else {
        flag.textContent = '未解锁';
      }
      card.append(ico, body, flag);
      frag.appendChild(card);
    }
    dom.achList.replaceChildren(frag);
  }

  function openAchievements() {
    if (dom.dialogMenu.open) dom.dialogMenu.close();
    renderAchievements();
    dom.dialogAchievements.showModal();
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
      renderTopRecords(payload.top.map(normalizeRecord).sort(compareRecords), '全服榜单 · Top 5');
      if (entry && payload.rank >= 1 && payload.rank <= 5) {
        showToast(`[[trophy]] 已登上全服生存榜第 ${payload.rank} 名（${entry.grade}级）！`, 3000);
      }
    } catch {
      if (leaderboardRequest === request) renderTopRecords(cached, '离线 · 本机缓存', '暂时无法获取榜单');
    } finally {
      if (leaderboardRequest === request) leaderboardRequest = null;
    }
  }

  function loadVehicleParts() {
    try {
      const raw = localStorage.getItem(VEHICLE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((p) => VEHICLE_PARTS.includes(p)) : [];
    } catch {
      return [];
    }
  }

  function saveVehicleParts(parts) {
    try {
      localStorage.setItem(VEHICLE_KEY, JSON.stringify([...new Set(parts)]));
    } catch {
      // 忽略
    }
  }

  function recordSurvivalRun(endingKey, endingMeta) {
    const runId = state.runId || (state.runId = newRunId());
    const diff = currentDiff();
    const survivors = aliveTotal().length;
    const win = !LOSE_ENDINGS.has(endingKey);
    const { score, grade } = computeRating(state.day, survivors, win, diff.name, diff.id);
    const entry = {
      id: runId,
      day: state.day,
      survivors,
      score,
      grade,
      win,
      icon: (endingMeta && endingMeta.icon) || 'flag',
      ending: (endingMeta && endingMeta.title) || endingKey,
      diff: diff.name,
      diffId: diff.id,
      ts: Date.now(),
    };
    const next = [...loadTopRecords(), entry].sort(compareRecords).slice(0, 5);
    saveTopRecords(next);
    syncTopRecords(entry);
    return entry;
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
    records.slice(0, 5).forEach((rawRec, i) => {
      const rec = normalizeRecord(rawRec);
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
      const badge = document.createElement('span');
      badge.className = `grade-badge grade-${rec.grade}`;
      badge.textContent = rec.grade;
      badge.setAttribute('aria-label', `${rec.grade} 级评级`);

      const body = document.createElement('div');
      body.className = 'tr-body';
      const topLine = document.createElement('div');
      topLine.className = 'tr-top';
      const scoreEl = document.createElement('span');
      scoreEl.className = 'tr-score';
      scoreEl.textContent = `${rec.score}分`;
      const days = document.createElement('span');
      days.className = 'tr-days';
      days.textContent = `回合 ${rec.day} · 人数 ${rec.survivors} · 难度 ${rec.diff}`;
      topLine.append(scoreEl, days);

      const meta = document.createElement('span');
      meta.className = 'tr-meta';
      const ending = document.createElement('span');
      ending.textContent = rec.ending;
      meta.append(icon(rec.icon, 18), ending);
      body.append(topLine, meta);

      row.append(rank, badge, body);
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

  function openOneSuitcase() {
    if ((state.items.suitcase || 0) <= 0) return;
    const tables = DATA.SUITCASE_LOOT_TABLES || [];
    if (!tables.length) return;
    removeItem('suitcase', 1);
    const bundle = pickWeighted(tables);
    if (!bundle) return;
    if (bundle.soup) state.soup += bundle.soup;
    if (bundle.water) state.water += bundle.water;
    if (Array.isArray(bundle.items)) {
      for (const id of bundle.items) addItem(id, 1);
    }
    addDiary(`[[suitcase]] 打开手提箱，惊喜翻出：${bundle.label}！`, 'good');
    unlockAchievements('lucky_suitcase');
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
    resetBunker();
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
        boredDays: 0,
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
      progress: { rescue: 0, twins: 0, agent: 0, scientist: 0, cats: 0 },
      pancakeStep: 0,
      pancakeFailed: false,
      twinsFailed: false,
      catBranch: 'none',
      catRefuses: 0,
      catsActive: false,
      catCount: 0,
      radiationSafe: false,
      militaryDone: [],
      raiderFails: 0,
      scheduledEvents: [],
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
    const rushAch = [];
    if (family.every((m) => m.alive)) rushAch.push('full_house');
    if (result.overtime) rushAch.push('risk_taker');
    if (rushAch.length) unlockAchievements(rushAch);
    addDiary(`清点物资，罐头汤 ${state.soup} 份、矿泉水 ${state.water} 份、装备 ${Object.values(state.items).reduce((a, b) => a + b, 0)} 件。`);
    if (hasItem('suitcase')) addDiary('[[suitcase]] 手提箱已放进角落，留意后续开箱机会。', '');
    pickDailyEvent();
    resetJournal();
    expDraft = { memberId: null, gearId: '', locationId: 'supermarket' };
    playSfx('boom');
    saveState();
    render();
    focusActiveTab();
  }

  // ========== 阶段二：每日生存结算 ==========
  function currentEvent() {
    return state.currentEventId ? DATA.EVENTS.find((ev) => ev.id === state.currentEventId) : null;
  }

  function pendingEvent() {
    if (state.over) return null;
    const ev = currentEvent();
    return selectedChoice(ev) ? null : ev;
  }

  function selectedChoice(ev) {
    // 翻页前还可以修改配给和外出装备，缺了必要物资就得重选或撤销配给。
    const choice = ev?.choices.find((ch) => ch.id === state.chosenOptionId);
    return choice && canChoose(choice) ? choice : null;
  }

  function canChoose(ch) {
    const supply = ch.result?.requireSupply;
    return (!ch.needItem || hasItem(ch.needItem)) && (!ch.consumeItem || hasItem(ch.consumeItem))
      && state.soup >= (supply?.soup || 0) && state.water >= (supply?.water || 0);
  }

  function pickDailyEvent() {
    const s = cfg().survival;
    state.currentEventId = null;
    state.chosenOptionId = null;
    if (!aliveInShelter().length || state.day < (s.firstEventDay ?? 1) || Math.random() >= (s.eventTriggerChance ?? 1)) return;

    const hasMissing = state.family.some((m) => m.location === 'missing');
    const vehicleParts = loadVehicleParts();
    const checkProgress = (map, mode) => {
      if (!map || typeof map !== 'object') return true;
      for (const [k, v] of Object.entries(map)) {
        const cur = state.progress[k] || 0;
        if (mode === 'min' && cur < v) return false;
        if (mode === 'max' && cur > v) return false;
        if (mode === 'exclude' && cur >= v) return false;
      }
      return true;
    };
    const canMatch = (ev) => {
      if (state.day < (ev.minDay || 1)) return false;
      if (ev.requiresItem && !hasItem(ev.requiresItem)) return false;
      if (ev.requiresPet && !hasPet(ev.requiresPet)) return false;
      if (ev.requiresMinSoup && state.soup < ev.requiresMinSoup) return false;
      if (ev.requiresVehicleIncomplete && vehicleParts.length >= VEHICLE_PARTS.length) return false;
      if (ev.requiresVehicleReady && vehicleParts.length < VEHICLE_PARTS.length) return false;
      if (ev.twinsChain && state.twinsFailed) return false;
      if (ev.militaryTask && Array.isArray(state.militaryDone) && state.militaryDone.includes(ev.id)) return false;
      if (ev.requiresPancakeStep !== undefined && (state.pancakeFailed || hasPet('sharikov') || hasPet('pancake') || (state.pancakeStep || 0) !== ev.requiresPancakeStep)) return false;
      if (ev.requiresCatBranch && (state.catBranch || 'none') !== ev.requiresCatBranch) return false;
      if (!checkProgress(ev.requiresProgress, 'min')) return false;
      if (!checkProgress(ev.maxProgress, 'max')) return false;
      if (!checkProgress(ev.excludeProgress, 'exclude')) return false;
      // 有人外出探索时，不再触发需要派人接应失踪家人的事件
      if (ev.requiresMissing && (!hasMissing || state.expedition)) return false;
      if (ev.id === 'adopt_sharikov' && hasPet('sharikov')) return false;
      return ev.choices.some(canChoose);
    };
    let pool = DATA.EVENTS.filter((ev) => !state.recentEvents.includes(ev.id) && canMatch(ev));
    if (!pool.length) {
      pool = DATA.EVENTS.filter(canMatch);
    }
    if (!pool.length) return;

    const weighted = [];
    for (const ev of pool) {
      let w = ev.weight || 1;
      if (ev.id === 'raider_knock' && state.day >= (s.raiderStartDay || 8)) w += (s.raiderBonusWeight ?? 2);
      for (let i = 0; i < w; i++) weighted.push(ev);
    }
    const chosen = pick(weighted);
    state.currentEventId = chosen.id;
    state.recentEvents = [...state.recentEvents.slice(-15), chosen.id];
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
      mj.boredDays = 0;
      addDiary('[[radiation]] 惊呆了！女儿春妮发生良性变异成为「绿皮玛丽」：免渴、免疲劳、不生病、不发疯、能徒手打跑强盗，偶尔还会自己出门带回补给！', 'good');
      unlockAchievements('mutant_mary');
      const mjSlot = castSlots.get('mary_jane');
      if (mjSlot) {
        const tf = mjSlot.group.getAttribute('transform')?.match(/translate\(([\d.-]+)\s+([\d.-]+)\)/);
        if (tf) burstParticles(Number(tf[1]), Number(tf[2]) - 42, { count: 14, color: '#c8ff6e', spread: 34, size: 2.6, dur: 0.9, ring: true });
      }
      return true;
    }
    return false;
  }

  function applyChoiceOutcome() {
    const ev = currentEvent();
    const ch = selectedChoice(ev);
    if (!ch) return;

    const s = cfg().survival;
    const r = ch.result || {};

    // 强盗来袭时的自动防卫（变异玛丽 / 狗狗旺财）与连续失守占领计数
    if (ev.id === 'raider_knock') {
      if (ch.id === 'pay') {
        if (hasMutantMary()) {
          state.raiderFails = 0;
          addDiary('[[strong]] 绿皮玛丽一怒之下掀翻门板，徒手把强盗全部吓跑！一分物资没丢！', 'good');
          return;
        }
        if (hasPet('pancake') && Math.random() < (s.petPancakeDefendChance ?? 0.65)) {
          state.raiderFails = 0;
          addDiary('[[pancake]] 狗狗「旺财」冲门口一阵狂吠，强盗以为有狼群连夜跑路！', 'good');
          return;
        }
        state.raiderFails = (state.raiderFails || 0) + 1;
      } else {
        state.raiderFails = 0;
      }
    }

    // 招财在老鼠入侵时偶尔帮忙吓跑老鼠
    if (ev.id === 'rat_infestation' && ch.id === 'ignore' && hasPet('sharikov') && Math.random() < 0.6) {
      addDiary('[[sharikov]] 招财敏捷一扑吓跑了大部分老鼠，存粮保住了！', 'good');
      return;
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
    }
    if (r.openSuitcase) openOneSuitcase();
    if (r.startCatClone) {
      state.catsActive = true;
      state.catCount = 2;
      addDiary(`[[sharikov]] 克隆冰箱开始运转！当前共有 2 只猫，明天起每天都会多 1 只猫（每只吃 1 份汤）！`, 'warn');
    }
    if (r.adoptPet && !hasPet(r.adoptPet)) {
      state.pets.push(r.adoptPet);
      if (r.adoptPet === 'pancake') {
        unlockAchievements('pet_pancake');
      } else if (r.adoptPet === 'sharikov') {
        unlockAchievements('pet_sharikov');
        // 原版双宠互斥：收养招财会永久吓跑旺财并阻断收养狗线
        state.pancakeFailed = true;
        if (state.pets.includes('pancake')) {
          state.pets = state.pets.filter((p) => p !== 'pancake');
          addDiary('[[sharikov]] 傲娇的招财一进门，就把旺财吓得连夜跑出了避难所……', 'warn');
        }
      }
    }
    if (r.pancakeStep !== undefined) state.pancakeStep = r.pancakeStep;
    if (r.pancakeFail) state.pancakeFailed = true;
    if (r.twinsFail) {
      state.twinsFailed = true;
      unlockAchievements('dark_side');
    }
    if (r.setCatBranch) {
      state.catBranch = r.setCatBranch;
      state.catRefuses = 0;
    }
    if (r.catRefuse) {
      state.catRefuses = (state.catRefuses || 0) + 1;
      if (state.catRefuses >= 3 && (state.catBranch === 'agent' || state.catBranch === 'scientist')) {
        state.catBranch = 'cats';
        addDiary('[[sharikov]] 我们多次拒绝了神秘势力的要求，对方彻底断了联系——招财安心留在了我们身边。', '');
      }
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

    // 5 条主线结局进度累加
    if (r.armyVerifyRadio) {
      state.progress.rescue = clamp(state.progress.rescue + 1, 0, s.rescueGoal || 4);
      state.raiderFails = 0;
    } else if (r.armyBlindOpen) {
      const fakeChance = risk(s.armyFakeKnockChance ?? 0.35);
      if (Math.random() < fakeChance) {
        addDiary('[[warning]] 糟糕！敲门暗号是伪造的——门外竟然是冒充军队的强盗！', 'warn');
        state.raiderFails = (state.raiderFails || 0) + 1;
        const sLost = Math.min(state.soup, 2 + Math.floor(Math.random() * 3));
        const wLost = Math.min(state.water, 2 + Math.floor(Math.random() * 3));
        state.soup -= sLost;
        state.water -= wLost;
        let stealNote = `抢走了汤 ${sLost} 份、水 ${wLost} 份`;
        const stealable = Object.keys(state.items).filter((id) => !DATA.ITEMS[id].unbreakable && DATA.ITEMS[id].kind !== 'broken');
        if (stealable.length && Math.random() < risk(s.raiderStealItemChance ?? 0.55)) {
          const stolen = pick(stealable);
          removeItem(stolen, 1);
          stealNote += `，还顺走了 ${diaryItem(stolen)}`;
        }
        addDiary(`伪装强盗${stealNote}！我们得等真正的救援再次敲门……`, 'warn');
        return;
      }
      state.progress.rescue = clamp(state.progress.rescue + 1, 0, s.rescueGoal || 4);
      state.raiderFails = 0;
      addDiary('[[antenna]] 赌对了！门外正是全副武装的正规救援队！', 'good');
    }
    if (r.rescueDelta) {
      state.progress.rescue = clamp(state.progress.rescue + r.rescueDelta, 0, s.rescueGoal || 4);
      if (ev.militaryTask) {
        if (!Array.isArray(state.militaryDone)) state.militaryDone = [];
        if (!state.militaryDone.includes(ev.id)) state.militaryDone.push(ev.id);
      }
    }
    if (r.twinsDelta) state.progress.twins = clamp(state.progress.twins + r.twinsDelta, 0, s.twinsGoal || 4);
    if (r.agentDelta) state.progress.agent = clamp(state.progress.agent + r.agentDelta, 0, s.agentGoal || 3);
    if (r.scientistDelta) state.progress.scientist = clamp((state.progress.scientist || 0) + r.scientistDelta, 0, s.scientistGoal || 3);
    if (r.catsDelta) state.progress.cats = clamp(state.progress.cats + r.catsDelta, 0, s.catsGoal || 3);

    // 跨局房车零件与逃生
    if (r.vehiclePart) {
      const parts = loadVehicleParts();
      const missingParts = VEHICLE_PARTS.filter((p) => !parts.includes(p));
      if (missingParts.length) {
        const gained = pick(missingParts);
        parts.push(gained);
        saveVehicleParts(parts);
        addDiary(`[[wrench]] 获得跨局房车零件「${VEHICLE_PART_NAMES[gained]}」（${parts.length}/${VEHICLE_PARTS.length}）！`, 'good');
      }
    }
    if (r.vehicleEscape) {
      state.pendingVehicleEscape = true;
    }

    // 延迟反馈事件（如邻居隔 2 天还水）
    if (r.delay && r.delay.days > 0) {
      if (!Array.isArray(state.scheduledEvents)) state.scheduledEvents = [];
      state.scheduledEvents.push({ ...r.delay, dueDay: state.day + r.delay.days });
    }

    if (r.repairAll) {
      let repairedAny = false;
      for (const [id, it] of Object.entries(DATA.ITEMS)) {
        if (it.repairTo && hasItem(id)) {
          const n = state.items[id];
          removeItem(id, n);
          addItem(it.repairTo, n);
          repairedAny = true;
        }
      }
      if (repairedAny) unlockAchievements('handyman');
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
    if (r.healOne) {
      const target = inside.find((m) => m.sick || m.injured);
      if (target) {
        target.sick = false;
        target.sickDays = 0;
        target.injured = false;
        target.injuredDays = 0;
        addDiary(`[[medkit]] ${familyMeta(target.id).short}的病伤在抢救中彻底痊愈了！`, 'good');
      }
    }
    if (r.cureCrazyAll) inside.forEach((m) => { m.crazy = false; m.boredDays = 0; });
    else if (r.cureCrazyOne) {
      const c = inside.find((m) => m.crazy) || inside.find((m) => (m.boredDays || 0) >= 3);
      if (c) { c.crazy = false; c.boredDays = 0; }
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
    if (pendingEvent()) {
      openPendingEvent();
      return;
    }
    // 结算后用真正回到屋内的成员播放进门动作。读档和变异都不会触发归来。
    const previous = new Set([...aliveInShelter().map((m) => m.id), ...(state.pets || [])]);
    const expedition = state.expedition?.memberId;
    clearBunkerActions();
    const s = cfg().survival;
    if (!Array.isArray(state.diaryHistory)) state.diaryHistory = [];
    if (state.diaryToday && state.diaryToday.length) {
      state.diaryHistory.push({ day: state.day, entries: state.diaryToday });
    }
    state.diaryToday = [];

    applyChoiceOutcome();

    const emptyShelterAtStart = aliveInShelter().length === 0;
    if (!emptyShelterAtStart) {
      // 宠物每日小福利（仅屋内有人照料与响应时触发）
      if (hasPet('pancake') && Math.random() < (s.petPancakeFindChance ?? 0.15)) {
        if (Math.random() < 0.5) {
          state.soup += 1;
          addDiary('[[pancake]] 旺财叼回了 1 份罐头汤！', 'good');
        } else {
          state.water += 1;
          addDiary('[[pancake]] 旺财拖回了 1 份矿泉水！', 'good');
        }
      }
      if (hasPet('sharikov') && Math.random() < (s.petSharikovCalmChance ?? 0.45)) {
        const c = aliveInShelter().find((m) => m.crazy || (m.boredDays || 0) >= 3);
        if (c) {
          c.crazy = false;
          c.boredDays = 0;
          addDiary(`[[sharikov]] 招财跳上${familyMeta(c.id).short}膝头打呼噜，安抚了焦躁崩溃的情绪！`, 'good');
        }
      }

      // 原版猫咪克隆潮：每天 +1 只猫，每只每天吃 1 份汤；断汤则被猫咪统治，喂满 catCloneGoal 只即获胜
      if (state.catsActive && hasPet('sharikov')) {
        const goal = s.catCloneGoal || 8;
        state.catCount = (state.catCount || 2) + 1;
        if (state.soup < state.catCount) {
          addDiary(`[[sharikov]] 克隆冰箱又吐出 1 只胖猫（共 ${state.catCount} 只）！存汤不够喂饱猫群了……`, 'warn');
          return finishGame('feline_domination');
        }
        state.soup -= state.catCount;
        addDiary(`[[sharikov]] 克隆猫群增至 ${state.catCount}/${goal} 只，今天共吃掉了 ${state.catCount} 份罐头汤！`, 'good');
        if (state.catCount >= goal) {
          state.catsActive = false;
          state.progress.cats = s.catsGoal || 3;
        }
      }

      // 绿皮玛丽原版行为：偶尔自己溜出去带回补给，但怪异举动也可能吓到家人
      const mutantMj = state.family.find((m) => m.alive && m.location === 'shelter' && m.mutant);
      if (mutantMj && Math.random() < (s.mutantWanderChance ?? 0.15)) {
        if (Math.random() < 0.7) {
          const gain = 1 + Math.floor(Math.random() * 2);
          if (Math.random() < 0.5) {
            state.soup += gain;
            addDiary(`[[radiation]] 变异春妮半夜自己钻出通风口，竟带回了 ${gain} 份罐头汤！`, 'good');
          } else {
            state.water += gain;
            addDiary(`[[radiation]] 变异春妮半夜自己溜出去，拖回了 ${gain} 份矿泉水！`, 'good');
          }
        } else {
          const scared = aliveInShelter().filter((x) => !x.mutant);
          if (scared.length) {
            const victim = pick(scared);
            victim.boredDays = (victim.boredDays || 0) + 2;
            addDiary(`[[radiation]] 变异春妮半夜盯着墙角抓虫啃，把${familyMeta(victim.id).short}吓得一宿没睡……`, 'warn');
          }
        }
      }
    }

    // 生理结算
    for (const m of state.family) {
      if (!m.alive || m.location !== 'shelter') continue;
      const fm = familyMeta(m.id);

      if (m.mutant) m.fatigueDays = 0;
      else if (m.fatigueDays > 0) m.fatigueDays -= 1;

      if (!m.mutant && !m.crazy) {
        m.boredDays = (m.boredDays || 0) + 1;
        if (m.boredDays >= (s.boredDaysToCrazy ?? 8) && Math.random() < risk(s.boredCrazyChance ?? 0.25)) {
          m.crazy = true;
          m.boredDays = 0;
          addDiary(`${fm.short}长期憋闷无聊，眼神开始发直，终于崩溃了……`, 'warn');
        }
      } else if (m.mutant) {
        m.boredDays = 0;
      }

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

    // 连续失守被强盗占领
    if ((state.raiderFails || 0) >= (s.raiderOverrunFails ?? 2)) {
      return finishGame('raider_overrun');
    }
    if (state.pendingVehicleEscape) {
      delete state.pendingVehicleEscape;
      return finishGame('vehicle');
    }

    // 触发到期的延迟反馈事件
    if (Array.isArray(state.scheduledEvents) && state.scheduledEvents.length) {
      const due = [];
      const later = [];
      for (const item of state.scheduledEvents) {
        if ((item.dueDay || 0) <= state.day + 1) due.push(item);
        else later.push(item);
      }
      state.scheduledEvents = later;
      for (const item of due) {
        if (item.loot?.soup) state.soup += item.loot.soup;
        if (item.loot?.water) state.water += item.loot.water;
        if (Array.isArray(item.lootItems)) {
          for (const id of item.lootItems) addItem(id, 1);
        }
        if (item.log) addDiary(item.log, item.tone || '');
      }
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
          const hadOtherInside = aliveInShelter().length > 0;
          // 原版高风险：无人守家归来时极易门被锁死或被强盗/幸存者/政府/邪教占领
          if (!hadOtherInside) {
            const hasLockHome = hasItem('lock');
            const takeoverChance = risk(hasLockHome ? (s.drivenAwayWithLockChance ?? 0.12) : (s.drivenAwayChance ?? 0.55));
            if (Math.random() < takeoverChance) {
              const takeovers = [
                '铁门从里面被死死反锁，敲门再也没人回应！',
                '一伙强盗趁虚而入占领了这里，门闩早已换了新锁。',
                '另一队幸存者霸占了我们的地下室，隔门把我们赶走了。',
                '政府人员在门口贴上冷冰冰的封条——避难所已被强制征用！',
                '一群诡异的邪教徒占据了屋子，在门外立起禁止靠近的木牌！',
              ];
              addDiary(`[[door]] ${fm.short}千辛万苦回到家，却发现${pick(takeovers)}`, 'warn');
              return finishGame('driven_away');
            }
            if (hasLockHome && Math.random() < 0.5) {
              removeItem('lock', 1);
              addDiary(`[[lock]] 门上满是撬棍砸痕！幸好留在家里的挂锁撑住了（已报废），避难所侥幸保住！`, 'warn');
            }
          }
          const gear = exp.gearId;
          const hasMask = gear === 'gas_mask';
          const hasMap = gear === 'map';
          const safeWeapons = Array.isArray(s.expeditionSafeWeapons) ? s.expeditionSafeWeapons : ['axe', 'rifle', 'flashlight'];
          const hasSafeGear = safeWeapons.includes(gear) || hasMap || m.mutant;
          const inRadiation = !m.mutant && !state.radiationSafe;
          const loc = (DATA.EXPEDITION_LOCATIONS || []).find((x) => x.id === exp.locationId) || DATA.EXPEDITION_LOCATIONS?.[0];
          const hasBadStatus = !m.mutant && (m.sick || m.injured || m.crazy);
          const badBonus = hasBadStatus ? (s.expeditionBadStatusMissingBonus ?? 0.15) : 0;
          const missingChance = inRadiation && hasMask
            ? (s.expeditionMaskMissingChance ?? 0.1) + badBonus
            : (!hasSafeGear ? (s.expeditionMissingChance ?? 0.12) + badBonus : badBonus);

          // 外出失踪风险（辐射期戴面具仍约 10% 失踪；带病/伤/崩溃额外增加失踪概率）
          if (missingChance > 0 && hadOtherInside && Math.random() < risk(missingChance)) {
            m.location = 'missing';
            addDiary(`[[panic]] 坏消息！${fm.short}外出超时未归，暂时失踪了！（留意门外求救纸条）`, 'warn');
          } else {
            m.location = 'shelter';
            m.fatigueDays = m.mutant ? 0 : (s.fatigueDaysAfterExpedition ?? 2);
            const carryBonus = (fm.stats.carryBonus || 0) + (hasMap ? (s.expeditionMapCarryBonus ?? 1) : 0);

            const soupMin = s.expeditionSoupMin ?? 2;
            const soupMax = Math.max(soupMin, (s.expeditionSoupMax ?? 5) + (loc?.soupBonus || 0));
            const waterMin = s.expeditionWaterMin ?? 2;
            const waterMax = Math.max(waterMin, (s.expeditionWaterMax ?? 5) + (loc?.waterBonus || 0));
            const soupBack = soupMin + Math.floor(Math.random() * (soupMax - soupMin + 1));
            const waterBack = waterMin + Math.floor(Math.random() * (waterMax - waterMin + 1));
            state.soup += soupBack;
            state.water += waterBack;
            const toolCount = Math.max(0, (s.expeditionBaseTools ?? 1) + (carryBonus >= 1 ? 1 : 0));
            const gotNames = [];
            const itemPool = (loc && Array.isArray(loc.pool) && loc.pool.length) ? loc.pool : DATA.EXPEDITION_LOOT.baseItems;
            for (let i = 0; i < toolCount; i++) {
              const id = pick(itemPool);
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

            const lootParts = [];
            if (soupBack > 0) lootParts.push(`汤 ${soupBack} 份`);
            if (waterBack > 0) lootParts.push(`水 ${waterBack} 份`);
            if (gotNames.length) lootParts.push(gotNames.join('、'));
            const lootSummary = lootParts.length ? `带回${lootParts.join('、')}` : '没能找到额外物资';
            const locName = loc ? `从${loc.name}` : '';
            const stories = (loc && Array.isArray(loc.stories) && loc.stories.length) ? loc.stories : DATA.EXPEDITION_LOOT.stories;
            addDiary(`[[door]] ${fm.short}${locName}回来了！${lootParts.length ? pick(stories) + ' ' : ''}${lootSummary}${bonusNote}`, 'good');
            unlockAchievements('first_expedition');
          }
        }
      }
    }

    // 推进天数 & 动态辐射消退（有完好收音机才会得知） & 结局检查
    state.day += 1;
    checkDayAchievements();
    if (!state.radiationSafe && (state.day >= (s.radiationSafeDayMax ?? 30) || (state.day >= (s.radiationSafeDayMin ?? 16) && Math.random() < (s.radiationSafeChance ?? 0.12)))) {
      state.radiationSafe = true;
      unlockAchievements('rad_clear');
      if (hasItem('radio')) {
        addDiary('[[radio]] 收音机播报：外部辐射已大幅消退！现在不戴防毒面具出门也安全多了。', 'good');
      }
    }

    if (state.progress.rescue >= (s.rescueGoal || 4)) return finishGame('rescue');
    if (state.progress.twins >= (s.twinsGoal || 4)) return finishGame('twins');
    if (state.progress.agent >= (s.agentGoal || 3)) return finishGame('agent');
    if ((state.progress.scientist || 0) >= (s.scientistGoal || 3)) return finishGame('scientist');
    if (state.progress.cats >= (s.catsGoal || 3)) return finishGame('cats');
    if (aliveTotal().length === 0) return finishGame('wipe');

    pickDailyEvent();
    if (!aliveInShelter().length && state.expedition) {
      const expMember = familyMeta(state.expedition.memberId);
      state.diaryToday.push({
        text: `[[door]] 避难所目前无人留守，家内事件暂停；外出中的 ${expMember.short} 还需 ${state.expedition.daysLeft} 天返回。`,
        tone: 'warn',
      });
    } else if (!state.diaryToday.length && !state.currentEventId) {
      state.diaryToday.push({ text: '风平浪静的一天，只有灯泡在头顶微微摇晃。', tone: '' });
    }

    resetJournal();
    saveState();
    render({ previous, expedition });
    if (pendingEvent()) focusActiveTab();
  }

  function finishGame(endingKey) {
    state.over = true;
    state.ending = endingKey;
    saveState();
    const end = DATA.ENDINGS[endingKey];
    const runRecord = recordSurvivalRun(endingKey, end);
    const isWin = !LOSE_ENDINGS.has(endingKey);
    const endAch = [];
    if (state.day >= 10) endAch.push('survivor_10');
    if (state.day >= 20) endAch.push('survivor_20');
    if (state.day >= 30) endAch.push('survivor_30');
    if (state.day >= 50) endAch.push('survivor_50');
    if (runRecord.grade === 'S') endAch.push('grade_s');
    if (endingKey === 'feline_domination') endAch.push('lose_cats');
    else if (endingKey === 'raider_overrun') endAch.push('lose_raiders');
    else if (endingKey === 'driven_away') endAch.push('lose_driven');
    if (isWin) {
      endAch.push('first_win', `win_${endingKey}`);
      if (runRecord.survivors === DATA.FAMILY.length) endAch.push('all_alive_win');
      if (runRecord.survivors === 1) endAch.push('lone_survivor');
      if (['hard', 'nightmare', 'tsar_bomba'].includes(currentDiff().id) || ['困难', '噩梦', '炼狱'].includes(currentDiff().name)) {
        endAch.push('hard_win');
      }
    }
    unlockAchievements(endAch, isWin ? [endingKey] : []);
    dom.endCard.classList.toggle('is-win', isWin);
    dom.endBadge.replaceChildren(icon(end.icon, 84));
    dom.endTitle.replaceChildren(withIcons(end.title, 24));
    dom.endDesc.replaceChildren(withIcons(end.desc));
    const ratingLine = document.createElement('div');
    ratingLine.className = 'end-meta-rating';
    const gradeEl = document.createElement('span');
    gradeEl.className = `grade-badge grade-${runRecord.grade}`;
    gradeEl.textContent = runRecord.grade;
    const scoreText = document.createElement('span');
    scoreText.textContent = `综合评级 ${runRecord.grade} · ${runRecord.score} 分`;
    ratingLine.append(gradeEl, scoreText);
    const detailLine = document.createElement('div');
    detailLine.textContent = `坚持到第 ${state.day} 天 · ${runRecord.survivors} 人存活 · ${currentDiff().name}`;
    dom.endMeta.replaceChildren(ratingLine, detailLine);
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
    // 结局使用原场景，避免弹窗挡住门，也无需复制 SVG 中的渐变和图案 ID。
    dom.endScene.appendChild(dom.bunkerSvg);
    dom.bunkerSvg.dataset.ending = endingKey;
    renderBunkerSvg();
    dom.dialogEnd.showModal();
    dom.dialogEnd.scrollTop = 0;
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

  // 货架每个位置单独更新，喝完最后一份水也不会重置收音机和门锁的动作。
  const propSlots = new Map(bunkerProps.map(([id]) => [id, castElement('g', {}, dom.bunkerProps)]));
  function drawProps() {
    for (const [id, x, y, size, angle] of bunkerProps) {
      const present = id === 'soup' || id === 'water' ? state[id] > 0 : hasItem(id);
      const broken = DATA.ITEMS[id]?.breakableTo;
      const key = present ? id : (broken && hasItem(broken) ? broken : '');
      const prop = propSlots.get(id);
      if (prop.dataset.prop === key) continue;
      prop.dataset.prop = key;
      prop.replaceChildren();
      if (!key) continue;
      // 破损武器保留右下角的红叉，缩小后正放在挂板上。
      const width = angle && key !== id ? 24 : size;
      const item = icon(key, width, x - width / 2, y - width / 2);
      if (angle && key === id) item.setAttribute('transform', `rotate(${angle} ${x} ${y})`);
      prop.appendChild(item);
      if (key === 'radio') {
        const light = castElement('g', { class: 'radio-lamp', transform: 'translate(305.5 90.6)' }, prop);
        castElement('circle', { r: 4, fill: '#ffdc68', opacity: .48 }, light);
        castElement('circle', { r: 1.65, fill: '#fffbd0', stroke: '#ea782c', 'stroke-width': .75 }, light);
      }
    }
  }

  let endingComplete = false;
  function syncBunkerMotion() {
    const paused = document.hidden || !state || endingComplete || !dom.rushOverlay.hidden;
    dom.eventPicture.classList.toggle('is-paused', paused);
    dom.bunkerSvg.classList.toggle('is-paused', paused || !dom.eventPicture.hidden);
  }

  function castElement(tag, attributes, parent = dom.bunkerLabels) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.appendChild(node);
    return node;
  }

  // 只在成员进出时增删立绘，避免分配物资和跨天时重新播放待机动作。
  const castSlots = new Map();
  const motionEnabled = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const sceneEvents = {
    radio_broadcast: 'rescue', signal_flare: 'rescue', army_drop_signal: 'rescue', army_knock: 'rescue',
    raider_knock: 'raid', strange_dust: 'radiation', mutant_soup: 'soup', water_leak: 'leak',
    cockroach_swarm: 'roaches', spider_web: 'spider', bored_night: 'night',
    twins_call: 'signal', missing_family_clue: 'note', icecream_truck: 'music',
    adopt_sharikov: 'cat', cat_empire_feast: 'cat', pancake_growling: 'dog', pancake_hungry: 'dog',
  };
  const knockEvents = new Set(['army_knock', 'raider_knock', 'agent_knock', 'neighbor_borrow', 'trader_visit']);

  function setBunkerEvent(id) {
    const scene = dom.bunkerSvg;
    scene.dataset.event = sceneEvents[id] || '';
    scene.classList.toggle('is-knock', knockEvents.has(id));
    scene.classList.toggle('is-broadcast', state.ending === 'rescue' || scene.dataset.event === 'rescue'
      || id === 'twins_call' || state.day === (cfg().survival.radiationSafeDay || 20));
  }

  function refreshPoses() {
    const atRest = !state?.over && dom.bunkerSvg.dataset.event !== 'raid';
    for (const { group } of castSlots.values()) {
      const { action, trip, condition } = group.dataset;
      group.classList.toggle('at-ease', atRest && !action && !trip && !condition);
    }
  }

  // 短动作以 CSS 的实际结束时间为准，页面切到后台后会与呼吸一起暂停。
  function clearBunkerActions() {
    const scene = dom.bunkerSvg;
    scene.classList.remove('is-dawn', 'in-passage');
    dom.bunkerFeedback.replaceChildren();
    for (const actor of dom.bunkerCast.querySelectorAll('[data-trip="out"]')) actor.remove();
    for (const slot of castSlots.values()) {
      delete slot.group.dataset.trip;
      delete slot.group.dataset.action;
      slot.queue.length = 0;
    }
    refreshPoses();
  }

  function resetBunker() {
    illustrateEvent(null);
    clearBunkerActions();
    endingComplete = false;
    delete dom.bunkerSvg.dataset.ending;
    if (dom.endScene.contains(dom.bunkerSvg)) dom.gearStrip.before(dom.bunkerSvg);
    castSlots.clear();
    dom.bunkerCast.replaceChildren();
    dom.bunkerLabels.replaceChildren();
    dom.bunkerShadows.replaceChildren();
    displayedCast = '';
  }

  function onBunkerAnimationEnd(event) {
    const { target, animationName } = event;
    if (state?.over && (animationName === 'bunker-finale' || animationName === 'bunker-lights-out')) {
      endingComplete = true;
      syncBunkerMotion();
    }
    if (animationName === 'bunker-day') dom.bunkerSvg.classList.remove('is-dawn');
    if (animationName === 'bunker-prop') target.remove();
    const actor = target.closest('.bunker-actor');
    if (!actor) return;
    if (animationName === 'bunker-depart') actor.remove();
    if (animationName === 'bunker-arrive' || target.classList.contains('cast-response')) {
      if (animationName === 'bunker-arrive') delete actor.dataset.trip;
      else delete actor.dataset.action;
      const slot = castSlots.get(actor.dataset.id);
      if (slot?.queue.length) actor.dataset.action = slot.queue.shift();
      refreshPoses();
    }
    // 门板图片还在加载、或家人和宠物同时进门时，也由最后一位到达者关门。
    if ((animationName === 'bunker-depart' || animationName === 'bunker-arrive')
        && !dom.bunkerCast.querySelector('[data-trip]')) dom.bunkerSvg.classList.remove('in-passage');
  }

  function pulseProp(key) {
    if (!motionEnabled.matches || !key) return;
    // 单独保留这次使用的图标，即使用掉最后一份也有取走的反馈。
    const prop = propSlots.get(key);
    if (prop?.dataset.prop !== key) return;
    const copy = prop.firstElementChild.cloneNode(true);
    const pulse = castElement('g', { class: 'prop-pulse' }, dom.bunkerFeedback);
    pulse.appendChild(copy);
  }

  function burstParticles(x, y, { count = 7, color = '#ffe594', spread = 24, size = 2.1, dur = 0.68, ring = false } = {}) {
    if (!motionEnabled.matches || !dom.bunkerFeedback) return;
    if (ring) {
      const circle = castElement('circle', {
        class: 'bunker-ripple',
        cx: x, cy: y, r: 9,
        fill: 'none', stroke: color, 'stroke-width': 1.8,
      }, dom.bunkerFeedback);
      const drop = () => circle.remove();
      circle.addEventListener('animationend', drop, { once: true });
      setTimeout(drop, 850);
    }
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const dist = spread * (0.45 + Math.random() * 0.65);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 6;
      const r = size * (0.65 + Math.random() * 0.55);
      const pDur = dur * (0.78 + Math.random() * 0.4);
      const dot = castElement('circle', {
        class: 'bunker-spark',
        cx: x, cy: y, r: r.toFixed(2),
        fill: i % 3 === 0 ? '#fff9d6' : color,
      }, dom.bunkerFeedback);
      dot.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      dot.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      dot.style.setProperty('--dur', `${pDur.toFixed(2)}s`);
      const drop = () => dot.remove();
      dot.addEventListener('animationend', drop, { once: true });
      setTimeout(drop, Math.ceil(pDur * 1000) + 180);
    }
  }

  function showRation(m, key, assigned) {
    const slot = castSlots.get(m.mutant ? 'mary_jane_mutant' : m.id);
    if (!slot || !motionEnabled.matches) return;
    const actor = slot.group;
    if (!assigned) {
      slot.queue = slot.queue.filter((item) => item !== key);
      if (actor.dataset.action === key) {
        delete actor.dataset.action;
        if (slot.queue.length) actor.dataset.action = slot.queue.shift();
      }
      return;
    }
    pulseProp(key);
    const tf = actor.getAttribute('transform')?.match(/translate\(([\d.-]+)\s+([\d.-]+)\)/);
    if (tf) {
      const palette = { water: '#9be4ff', soup: '#ffd479', medkit: '#9ef09a' };
      burstParticles(Number(tf[1]), Number(tf[2]) - 52, {
        count: 8,
        color: palette[key] || '#ffe594',
        spread: 22,
        size: 2.2,
        ring: true,
      });
    }
    if (actor.dataset.action || actor.dataset.trip) slot.queue.push(key);
    else actor.dataset.action = key;
  }

  function travel(slot, trip) {
    if (!motionEnabled.matches) return;
    slot.queue.length = 0;
    delete slot.group.dataset.action;
    slot.group.classList.remove('at-ease');
    if (trip === 'out') dom.bunkerCast.appendChild(slot.group);
    slot.group.dataset.trip = trip;
    dom.bunkerSvg.classList.add('in-passage');
  }

  function placeFigure(id, center, ground, scale, trip) {
    let slot = castSlots.get(id);
    if (!slot) {
      const group = castElement('g', { class: 'bunker-actor', 'data-id': id }, dom.bunkerCast);
      const path = castElement('g', { class: 'cast-path' }, group);
      castElement('ellipse', { class: 'walking-shadow', rx: scale * 48, ry: scale * 8,
        fill: '#41261a', opacity: .4, display: 'none' }, path);
      const step = castElement('g', { class: 'cast-step' }, path);
      const response = castElement('g', { class: 'cast-response' }, step);
      const body = figure(id, 0, 0, scale);
      response.appendChild(body);
      slot = { group, key: body.dataset?.figure || id, queue: [] };
      castSlots.set(id, slot);
    }
    slot.group.setAttribute('transform', `translate(${center} ${ground})`);
    // 宠物靠门边跑，给同一天回来的家人让出中间的位置。
    const entrance = id === 'pancake' ? 166 : id === 'sharikov' ? 194 : 180;
    slot.group.style.setProperty('--to-door-x', (entrance - center) + 'px');
    slot.group.style.setProperty('--to-door-y', (143 - ground) + 'px');
    slot.group.style.setProperty('--look', center <= 180 ? 1 : -1);
    if (trip) travel(slot, trip);
    const shadow = castElement('ellipse', { cx: center, cy: ground, rx: scale * 48, ry: scale * 8 }, dom.bunkerShadows);
    if (slot.group.dataset.trip) shadow.setAttribute('class', 'await-arrival');
    return slot.key;
  }

  // 父母站在两侧，孩子往前半步。按头顶定位状态，兼顾帽檐、马尾和身高差。
  const familyOrder = ['dolores', 'mary_jane', 'timmy', 'ted'];
  const figureHeights = { dolores: 194, mary_jane: 181, mary_jane_mutant: 181, timmy: 164, ted: 205 };

  function bunkerMember(m) {
    const member = familyMeta(m.id);
    const s = cfg().survival;
    const marks = ['sick', 'injured', 'crazy'].filter((key) => m[key]);
    if (!m.mutant && m.fatigueDays > 0) marks.push('fatigue');
    const conditions = marks.filter((key) => !(m.medToday && (key === 'sick' || key === 'injured')));
    if (!m.mutant && !m.wateredToday && m.daysNoWater >= (s.thirstDaysToThirsty || 2)) conditions.push('thirst');
    if (!m.fedToday && m.daysNoSoup >= (s.hungerDaysToHungry || 3)) conditions.push('hunger');
    return {
      memberId: m.id,
      id: m.mutant ? 'mary_jane_mutant' : m.id,
      name: m.mutant ? '变异女儿' : member.short,
      ground: member.isChild ? 174 : 168,
      marks: state.over ? [] : marks,
      conditions: state.over ? [] : conditions,
    };
  }

  function drawBunkerMember({ id, name, ground, marks, conditions }, center, trip) {
    const scale = .48;
    const figureKey = placeFigure(id, center, ground, scale, trip);
    const actor = castSlots.get(id).group;
    actor.dataset.condition = conditions.join(' ');
    const labels = castElement('g', { class: actor.dataset.trip ? 'await-arrival' : '' });
    const label = castElement('text', { x: center, y: ground + 14, class: 'bunker-name' }, labels);
    label.textContent = name;

    if (!marks.length) return;
    const cols = Math.min(marks.length, 2);
    const width = cols * 16 + 4;
    const height = Math.ceil(marks.length / cols) * 16 + 4;
    const top = ground - (figureHeights[figureKey] || 205) * scale - height - 3.5;
    castElement('rect', {
      x: center - width / 2, y: top, width, height, rx: 7,
      fill: '#fff0c7', stroke: '#493225', 'stroke-width': 1.3,
    }, labels);
    marks.forEach((key, i) => {
      const row = Math.floor(i / cols);
      const count = Math.min(cols, marks.length - row * cols);
      const x = center - count * 8 + (i % cols) * 16;
      labels.appendChild(icon(key, 16, x, top + 2 + row * 16));
    });
  }

  let displayedCast = '';
  function renderBunkerSvg({ previous, expedition, leaving } = {}) {
    const pending = pendingEvent();
    illustrateEvent(pending);
    syncBunkerMotion();
    setBunkerEvent(pending?.id);
    if (previous && motionEnabled.matches) {
      dom.bunkerSvg.classList.add('is-dawn');
      burstParticles(180, 48, { count: 10, color: '#fff1a6', spread: 64, size: 2.4, dur: 1.15 });
    }
    drawProps();
    updateCast(previous, expedition, leaving);
    refreshPoses();
  }

  function updateCast(previous, expedition, leaving) {
    // 获救合影与结算名册一致，包含结算时尚在探索的幸存者。
    const inside = (state.over ? aliveTotal() : aliveInShelter())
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
      if (id === leaving && motionEnabled.matches) travel(slot, 'out');
      else slot.group.remove();
      castSlots.delete(id);
    }
    // 只剩两三人时分站门边，给门闩上的挂锁和头顶的状态图标留出空间。
    const gap = inside.length === 2 ? 128 : inside.length === 3 ? 64 : 49;
    inside.forEach((m, i) => {
      const entering = previous && !previous.has(m.memberId);
      const trip = entering ? (expedition === m.memberId ? 'return' : 'found') : '';
      drawBunkerMember(m, 180 + (i - (inside.length - 1) / 2) * gap, trip);
    });
    for (const [id, x, y, scale] of [['pancake', 60, 184, .39], ['sharikov', 300, 181, .38]]) {
      if (hasPet(id)) placeFigure(id, x, y, scale, previous && !previous.has(id) ? 'pet' : '');
    }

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

    const ev = page.current && currentEvent();
    if (ev) {
      const choice = selectedChoice(ev);
      const decision = document.createElement('div');
      decision.className = 'diary-entry';
      decision.append(icon(ev.icon), ' ', withIcons(ev.title), document.createElement('br'));
      if (choice) decision.append('已选择「', withIcons(choice.label), '」');
      else decision.append('等待决定');
      wrap.appendChild(decision);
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

    if (!aliveInShelter().length) {
      const note = document.createElement('div');
      note.className = 'diary-entry is-warn';
      note.textContent = state.expedition
        ? `避难所目前无人留守，无需分配口粮；翻页即可推进 ${familyMeta(state.expedition.memberId).short} 的探险进度（还剩 ${state.expedition.daysLeft} 天）。`
        : '避难所目前无人留守，无需分配口粮。';
      wrap.appendChild(note);
    }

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
        else if (!m.mutant && (m.boredDays || 0) >= Math.max(1, (s.boredDaysToCrazy ?? 8) - 1)) tag('不安', 'is-bad', 'crazy');
        else if (!m.mutant && (m.boredDays || 0) >= (s.boredDaysToWarn ?? 5)) tag('无聊', 'is-tired', 'crazy');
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
            showRation(m, 'water', m.wateredToday);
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
          showRation(m, 'soup', m.fedToday);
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
          showRation(m, 'medkit', m.medToday);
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
    const ev = currentEvent();
    if (!ev) {
      const calm = document.createElement('div');
      const isEmpty = !aliveInShelter().length;
      calm.className = 'diary-entry' + (isEmpty ? ' is-warn' : '');
      calm.textContent = isEmpty
        ? '避难所目前无人留守，家内事件暂停；翻页推进探险天数，等待探险者归来（无人守家极易被占领！）。'
        : '今天没有突发事件，安心分配物资或派人外出吧！';
      wrap.appendChild(calm);
      return wrap;
    }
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
      btn.disabled = !canChoose(ch);
      const picked = !btn.disabled && state.chosenOptionId === ch.id;
      btn.className = 'choice-btn' + (picked ? ' is-picked' : '');
      if (picked) btn.append('✓ ');
      btn.appendChild(withIcons(ch.label));
      if (ch.needItem) btn.append(' [', icon(ch.needItem, 20), DATA.ITEMS[ch.needItem].name, ']');
      btn.addEventListener('click', () => {
        if (state.chosenOptionId !== ch.id) {
          const supplies = Object.keys(ch.result?.loseSupply || {});
          for (const key of new Set([ch.needItem, ch.consumeItem, ...supplies])) pulseProp(key);
        }
        state.chosenOptionId = ch.id;
        playSfx('tap');
        saveState();
        diaryViewDay = null;
        journalScroll.delete('diary');
        render({ tab: 'diary' });
        focusActiveTab();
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
      const loc = (DATA.EXPEDITION_LOCATIONS || []).find((x) => x.id === state.expedition.locationId);
      box.append(portrait(member, 26), ` ${fm.name} 正在探索${loc ? `「${loc.name}」` : '废墟'}（`);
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
      const hint = document.createElement('div');
      hint.style.fontSize = '11.5px';
      hint.style.color = '#2f6b2c';
      hint.style.fontWeight = '700';
      const detail = list.map((x) => x.label).join(' / ');
      hint.append(icon('bonus', 16), withIcons(` 定向加成：${detail}`));
      s2.appendChild(hint);
    }
    wrap.appendChild(s2);

    const locs = Array.isArray(DATA.EXPEDITION_LOCATIONS) ? DATA.EXPEDITION_LOCATIONS : [];
    if (locs.length) {
      if (!locs.some((x) => x.id === expDraft.locationId)) expDraft.locationId = locs[0].id;
      const s3 = document.createElement('div');
      s3.className = 'exp-section';
      s3.innerHTML = '<div class="exp-title">③ 选择探索地点（不同地点掉落侧重不同）</div>';
      const r3 = document.createElement('div');
      r3.className = 'chip-row';
      for (const loc of locs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pick-chip' + (expDraft.locationId === loc.id ? ' active' : '');
        b.textContent = loc.name;
        b.addEventListener('click', () => { expDraft.locationId = loc.id; render(); });
        r3.appendChild(b);
      }
      const curLoc = locs.find((x) => x.id === expDraft.locationId);
      s3.appendChild(r3);
      if (curLoc && curLoc.desc) {
        const hint = document.createElement('div');
        hint.style.fontSize = '11.5px';
        hint.style.color = '#63533d';
        hint.style.fontWeight = '600';
        hint.textContent = `地点特色：${curLoc.desc}`;
        s3.appendChild(hint);
      }
      wrap.appendChild(s3);
    }

    if (inside.length === 1) {
      const warn = document.createElement('div');
      warn.className = 'diary-entry is-warn';
      const lockKept = hasItem('lock') && expDraft.gearId !== 'lock';
      warn.textContent = lockKept
        ? '⚠️ 这是最后一位成员！无人守家仍有被撬门占领风险，好在屋内留有挂锁可大幅降低概率。'
        : '⚠️ 警告：这是最后一位成员且屋内未留挂锁！归来时极易遇到门被锁死或被强盗/幸存者/政府/邪教占领（直接失败）。';
      wrap.appendChild(warn);
    }

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'primary-btn';
    goBtn.append(icon('door', 22), ` 立刻派 ${familyMeta(expDraft.memberId).short} 出发！`);
    goBtn.addEventListener('click', () => {
      const pending = pendingEvent();
      if (pending && (inside.length === 1 || pending.requiresMissing)) {
        showToast('出发前请先处理今天的事件');
        openPendingEvent();
        return;
      }
      if (inside.length === 1) {
        const lockKept = hasItem('lock') && expDraft.gearId !== 'lock';
        const tip = lockKept
          ? '这是避难所最后一位成员！无人守家仍有小概率被撬门占领（留屋挂锁可护门一次），确定派 TA 出发吗？'
          : '这是避难所最后一位成员且屋内未留挂锁！归来极易遭遇避难所被占领/锁死直接失败，确定冒险出发吗？';
        if (!confirm(tip)) return;
      }
      const m = state.family.find((x) => x.id === expDraft.memberId);
      const fm = familyMeta(m.id);
      const s = cfg().survival;
      const minD = s.minExpeditionDays || 2;
      const maxD = s.maxExpeditionDays || 4;
      const daysLeft = minD + Math.floor(Math.random() * (maxD - minD + 1));
      pulseProp(expDraft.gearId);
      if (expDraft.gearId) removeItem(expDraft.gearId, 1);
      m.location = 'expedition';
      const chosenLoc = (DATA.EXPEDITION_LOCATIONS || []).find((x) => x.id === expDraft.locationId);
      state.expedition = { memberId: m.id, gearId: expDraft.gearId, locationId: chosenLoc ? chosenLoc.id : 'supermarket', daysLeft };
      addDiary(`已派 ${fm.short} 前往${chosenLoc ? `「${chosenLoc.name}」` : '废墟'}搜刮物资，希望平安归来。`, 'good');
      expDraft.gearId = '';
      playSfx('tap');
      showToast(`[[exp]] ${fm.short}已出发，预计 ${daysLeft} 天后返回！`);
      saveState();
      render({ leaving: m.mutant ? 'mary_jane_mutant' : m.id });
    });
    wrap.appendChild(goBtn);
    return wrap;
  }

  function render(transition = {}) {
    if (!state) return;
    dom.dayPill.textContent = `第 ${state.day} 天`;
    dom.pillSoup.replaceChildren(icon('soup'), String(state.soup));
    dom.pillWater.replaceChildren(icon('water'), String(state.water));
    dom.pillSoup.setAttribute('aria-label', `罐头汤 ${state.soup} 份`);
    dom.pillWater.setAttribute('aria-label', `矿泉水 ${state.water} 份`);
    renderBunkerSvg(transition);
    renderGearStrip();
    renderJournal(transition.tab);
  }

  function focusActiveTab() {
    dom.journalTabs.find((btn) => btn.dataset.tab === activeTab).focus({ preventScroll: true });
  }

  function openPendingEvent() {
    renderJournal('event');
    focusActiveTab();
  }

  function resetJournal() {
    activeTab = pendingEvent() ? 'event' : 'diary';
    diaryViewDay = null;
    journalScroll.clear();
    dom.journalContent.scrollTop = 0;
  }

  function renderJournal(tab = activeTab) {
    // 在替换内容前记住各页的位置，避免切换事件或连续分配物资时滚回顶部。
    const content = dom.journalContent;
    journalScroll.set(activeTab, content.scrollTop);
    activeTab = tab;
    const pending = Boolean(pendingEvent());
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

    const choosing = pending && activeTab === 'event';
    dom.btnNextDay.disabled = choosing;
    if (pending) {
      dom.btnNextDay.textContent = choosing ? '请先选择' : '处理事件 →';
      dom.footerHint.textContent = choosing ? '选定后回到地下室' : '今天的事件还没处理';
      if (state.chosenOptionId) dom.footerHint.textContent = '物资不足，请重新选择';
    } else {
      dom.btnNextDay.textContent = `进入第 ${state.day + 1} 天 →`;
      if (!aliveInShelter().length && state.expedition) {
        dom.footerHint.textContent = `无人守家 · ${familyMeta(state.expedition.memberId).short}还需 ${state.expedition.daysLeft} 天`;
      } else {
        dom.footerHint.textContent = state.chosenOptionId ? '事件已选，翻页时结算' : '确认配给后翻页';
      }
    }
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
    dom.bunkerSvg.addEventListener('animationend', onBunkerAnimationEnd);
    dom.bunkerSvg.addEventListener('pointerdown', (event) => {
      if (!motionEnabled.matches || state?.over) return;
      const rect = dom.bunkerSvg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((event.clientX - rect.left) / rect.width) * 360;
      const y = ((event.clientY - rect.top) / rect.height) * 200;
      burstParticles(x, y, { count: 7, color: '#ffe594', spread: 20, size: 2.0, dur: 0.62, ring: true });
    });
    if (motionEnabled.addEventListener) motionEnabled.addEventListener('change', clearBunkerActions);
    else motionEnabled.addListener(clearBunkerActions);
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
    dom.btnHomeAch.addEventListener('click', openAchievements);
    dom.btnTopRecords.addEventListener('click', openTopRecords);
    dom.btnAchievements.addEventListener('click', openAchievements);
    dom.btnRestart.addEventListener('click', () => {
      dom.dialogMenu.close();
      startNewGame();
    });
    dom.btnEndRestart.addEventListener('click', () => {
      dom.dialogEnd.close();
      startNewGame();
    });
    dom.dialogEnd.addEventListener('close', () => {
      if (dom.endScene.contains(dom.bunkerSvg)) dom.gearStrip.before(dom.bunkerSvg);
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
    dom.dialogAchievements.addEventListener('click', (e) => {
      if (e.target === dom.dialogAchievements) dom.dialogAchievements.close();
    });
  }

  async function init() {
    prepareBunker(dom.bunkerRoom);
    await loadExternalConfig();
    configure(DATA);
    bindEvents();
    updateAchCountLabels();
    const saved = loadState();
    if (saved && saved._tag === SAVE_TAG && saved.rushDone && !saved.over) {
      state = saved;
      resetJournal();
      render();
    } else {
      startNewGame();
    }
  }

  init();
})();
