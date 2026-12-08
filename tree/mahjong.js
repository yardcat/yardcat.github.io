import { requestId, requestMahjong } from './shared-garden.js?v=3.5.5';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';
import {
  MIN_EDITED_WALL, availablePlanets, createRun, moveRun, publicRun, recordMove, scoringContext,
} from './mahjong-engine.mjs?v=1.4.33';
import { mahjongTileSvg } from './mahjong-art.js?v=2.0.6';
import {
  BLINDS, BOSS_MODIFIERS, CHECKPOINT,
  BUILD_ROUTES, CURRENT_RULES, ELITE_TARGET, ENHANCEMENTS, HAND_LIMIT, JOKERS, MAX_JOKERS, PROPS, TICKET_ITEM_ID,
  MELD_BY_ID, MELDS, PAID_TILE_CHIPS, PLANET_COST, SUITS, TAROTS,
  bestMeldInHand, blindsFor, discardTileLimitFor, extraDrawCost, hasBalancedRules, hasDeckRules, hasDrawChoice, hasFinalContinuation, isSingleSuit,
  meldStats, planetName, propCountFor, propEffectText, resolvePlaySelection, selfDrawMultiplierFor, tileName, tileSuit, waitingTiles,
} from './mahjong-rules.mjs?v=3.6.29';

const TOKEN_KEY = 'garden-mahjong-token:v1';
const PENDING_KEY = 'garden-mahjong-pending:v1';
const RUN_KEY = 'garden-mahjong-run:v1';
const COIN_KEY = 'majiang-coins:v1';
const COIN_HOUR = 60 * 60 * 1000;
const COIN_LIMIT = 10000;
const END_TITLES = { cleared: '全关通关 · 花开半夏', failed: '本局未过', left: '放弃结算', expired: '牌桌久未落子，已结算' };
const RARITY_LABELS = { common: '普通', rare: '稀有', legendary: '传说' };

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function choiceButton(label, action, disabled, primary = false) {
  const button = make('button', label, primary ? 'button primary' : 'button hang');
  button.type = 'button';
  button.disabled = disabled;
  button.addEventListener('click', action);
  return button;
}

function formatMultiplier(text) {
  return text.replace(/\+(?=\d+(?:\.\d+)?\s*倍)/g, '').replace(/×\s*/g, 'x ');
}

function jokerDescription(joker, rulesVersion) {
  if (hasBalancedRules(rulesVersion) && joker.balancedDescription) return joker.balancedDescription;
  if (joker.id === 'lastStand') return '只剩 1 次出牌机会时，6 倍，x 1.5';
  if (joker.id === 'double') {
    return `${formatMultiplier(joker.description)}。七对、龙七对、清七对、将七对、清龙七对也各触发一次`;
  }
  if (joker.id === 'clay') {
    return '打出刻子、四同杠、三带二、清一色三带二、对对胡、清对、将对时，倍率 x 1.5';
  }
  return formatMultiplier(joker.description);
}

function jokerGrowthText(id, growth) {
  if (id === 'tea') return `连势 ${growth} 次 · ${growth * 1.5} 倍`;
  if (id === 'bloom') return `成长 ${growth} 次 · x ${1 + growth * 0.25}`;
  if (id === 'scrap') return `成长 ${growth} 次 · ${growth * 15} 底分`;
  return '';
}

function fillPairs(list, pairs) {
  list.replaceChildren(...pairs.flatMap(([key, value]) => [make('dt', key), make('dd', value)]));
}

function tableStat(label, value, tone = '') {
  const stat = make('span', '', tone ? `mahjong-stat is-${tone}` : 'mahjong-stat');
  stat.append(make('span', label), make('strong', value));
  return stat;
}

function selfDrawText(meld) {
  return `自摸！${meld.name} · ${meld.score} 分（奖励 +${meld.selfDrawBonus} 分）`;
}

function formatRankingDate(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function getToken(key) {
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const token = requestId();
  localStorage.setItem(key, token);
  return token;
}

export function mountMahjong(dialog, { free = false, showRanking = true, syncWallet, openShop, onToggle, onRunChange } = {}) {
  const storageKey = key => free ? `majiang:${key}` : key;
  const find = name => dialog.querySelector(`#mahjong-${name}`);
  const body = dialog.querySelector('.mahjong-body');
  const hand = find('hand');
  const table = find('table');
  const shop = find('shop');
  const confirmation = find('confirm');
  const status = find('status');
  const retry = find('retry');
  const closeButton = dialog.querySelector('#close-mahjong');
  const guideDialog = find('guide-dialog');
  const tileDetails = find('tile-details');
  const tileDetailsTitle = find('tile-details-title');
  const tileDetailsList = find('tile-details-list');
  const guideOpenButton = find('guide-open');
  const guideCloseButton = find('guide-close');
  const rankingDialog = find('ranking');
  const rankingOpenButton = find('ranking-open');
  const finishDialog = find('finish');
  const finishForm = find('finish-form');
  const finishClose = find('finish-close');
  const finishInput = find('finish-message');
  const finishSave = find('finish-save');
  const finishStatus = find('finish-status');
  const messageLimit = showRanking
    ? bindCharacterLimit(finishInput, find('finish-count'), 12, () => {
      finishSave.disabled = finishInput.readOnly || !finishInput.value.trim();
    })
    : null;
  if (!showRanking) {
    rankingOpenButton.remove();
    rankingDialog.remove();
    finishSave.remove();
    finishForm.replaceWith(finishClose.parentElement);
  }
  const jokerDialog = find('joker-dialog');
  const jokerOpenButton = find('joker-open');
  const jokerCloseButton = find('joker-close');
  const buyTicketButton = find('buy-ticket');
  buyTicketButton.hidden = free;
  find('reward-guide').hidden = free;
  if (free) {
    closeButton.querySelector('span').textContent = '返回';
    dialog.setAttribute('aria-label', '老四川麻将');
    find('lobby').querySelector('h3').textContent = '老四川麻将';
    find('shop').querySelector('h3').textContent = '老四川麻将小铺';
    find('finish-title').textContent = '全关通关 · 老四川麻将';
    find('final-guide').textContent = `终局达标后锁定通关。可以立即结算，也可以继续打剩余手数。追加得分计入总分${showRanking ? '和排行' : ''}。`;
  }
  const selection = new Set();
  const buttons = Object.fromEntries(
    ['start', 'draw', 'discard', 'play', 'hint', 'clear', 'settle', 'reroll', 'next-round'].map(action => [action, find(action)]),
  );
  let token;
  let state;
  let rankingRequest = 0;
  let localRun = null;
  let pending;
  let busy = false;
  let dirtyWallet = false;
  let message = '';
  let resumeNotice = '';
  let resumeNoticeTimer;
  let confirmAction;
  let confirmDetails;
  let lastTrigger = null;
  let jokerOrder = null;
  let playIds = [];
  let lastHintIds = [];
  let lastDrawnKey = '';
  let legacyRunClosed = false;
  let localTableReady = false;
  let coinTimer;
  let coinWallet;

  function updateCoins(change) {
    const now = Date.now();
    const saved = localStorage.getItem(COIN_KEY);
    const wallet = saved ? JSON.parse(saved) : { balance: 100, updatedAt: now, rewards: [] };
    const hours = Math.max(0, Math.floor((now - wallet.updatedAt) / COIN_HOUR));
    wallet.balance = Math.min(COIN_LIMIT, wallet.balance + hours * 20);
    wallet.updatedAt += hours * COIN_HOUR;
    change?.(wallet);
    wallet.balance = Math.min(COIN_LIMIT, wallet.balance);
    localStorage.setItem(COIN_KEY, JSON.stringify(wallet));
    coinWallet = wallet;
    return wallet;
  }

  function refreshCoins() {
    if (!free) return;
    try {
      updateCoins();
      clearTimeout(coinTimer);
      if (dialog.open) coinTimer = setTimeout(() => { refreshCoins(); render(); },
        Math.max(1000, coinWallet.updatedAt + COIN_HOUR - Date.now()));
    } catch {
      message = '浏览器无法保存麻币，请允许本站保存数据。';
      coinWallet = null;
    }
  }
  const soundButton = find('sound');
  let soundEnabled = true;
  let audioContext;
  try { soundEnabled = localStorage.getItem('mahjong-sound:v1') !== 'off'; } catch { /* 本次页面内仍可切换声音。 */ }

  function renderSound() {
    soundButton.textContent = soundEnabled ? '声音开' : '静音';
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    soundButton.setAttribute('aria-label', soundEnabled ? '关闭麻将声音' : '开启麻将声音');
  }

  function playSound(action) {
    if (!soundEnabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext ??= new Audio();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      const start = audioContext.currentTime;
      const tones = action === 'play' ? [680, 460] : action === 'draw' ? [520, 740] : [560];
      tones.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const volume = audioContext.createGain();
        const time = start + index * 0.045;
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(frequency, time);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.6, time + 0.055);
        volume.gain.setValueAtTime(0.0001, time);
        volume.gain.exponentialRampToValueAtTime(0.13, time + 0.004);
        volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
        oscillator.connect(volume);
        volume.connect(audioContext.destination);
        oscillator.start(time);
        oscillator.stop(time + 0.08);
      });
    } catch { /* 浏览器不支持音频时继续打牌。 */ }
  }

  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem('mahjong-sound:v1', soundEnabled ? 'on' : 'off'); } catch { /* 仅保留本次设置。 */ }
    renderSound();
    if (soundEnabled) playSound('select');
  });
  renderSound();

  function clearResumeNotice() {
    clearTimeout(resumeNoticeTimer);
    resumeNotice = '';
  }

  function showResumeNotice(text) {
    clearResumeNotice();
    if (!dialog.open) return;
    resumeNotice = text;
    resumeNoticeTimer = setTimeout(() => {
      clearResumeNotice();
      if (status.textContent === text) status.textContent = '';
    }, 3000);
  }

  function showGains(feedback, goldChange) {
    const entries = [];
    if (feedback?.score) {
      entries.push({ kind: 'score', label: '本局得分', amount: feedback.score, anchor: find('score') });
    }
    const goldAnchor = find('counts').querySelector('.mahjong-stat.is-gold strong');
    if (feedback) {
      if (feedback.huGold) entries.push({ kind: 'gold', label: '胡牌积分', amount: feedback.huGold, anchor: goldAnchor });
      if (feedback.jokerGold) entries.push({ kind: 'gold', label: '增益积分', amount: feedback.jokerGold, anchor: goldAnchor });
      if (feedback.roundGold) entries.push({ kind: 'gold', label: '过关积分', amount: feedback.roundGold, anchor: goldAnchor });
      if (feedback.refundGold) entries.push({ kind: 'gold', label: '返还积分', amount: feedback.refundGold, anchor: goldAnchor });
    } else if (goldChange > 0) {
      entries.push({ kind: 'gold', label: '获得积分', amount: goldChange, anchor: goldAnchor });
    }
    if (!entries.length || !dialog.open) return;

    const layer = find('feedback-layer');
    const bounds = dialog.getBoundingClientRect();
    const announcement = [];
    let goldIndex = 0;
    for (const entry of entries) {
      if (!entry.anchor) continue;
      const rect = entry.anchor.getBoundingClientRect();
      const popup = make('span', '', `mahjong-feedback-float is-${entry.kind}`);
      const amount = entry.amount.toLocaleString('zh-CN');
      popup.append(make('strong', `+${amount}`), make('small', entry.label));
      const x = Math.min(Math.max(rect.left + rect.width / 2 - bounds.left, 48), bounds.width - 48);
      const y = Math.max(rect.top - bounds.top, 52);
      popup.style.left = `${x}px`;
      popup.style.top = `${y}px`;
      if (entry.kind === 'gold') {
        popup.style.setProperty('--feedback-offset', `${goldIndex * 24}px`);
        popup.style.setProperty('--feedback-delay', `${goldIndex * 100}ms`);
        goldIndex += 1;
      }
      layer.append(popup);
      setTimeout(() => popup.remove(), 2200);
      announcement.push(`${entry.label}增加 ${amount}`);
    }
    find('gain-status').textContent = announcement.join('，');
  }

  function renderGuide(game) {
    const levels = game?.levels ?? {};
    const rulesVersion = game?.rulesVersion ?? CURRENT_RULES;
    find('final-guide').hidden = !hasFinalContinuation(rulesVersion);
    find('draw-guide').textContent = hasBalancedRules(rulesVersion)
      ? `加摸需要积分。手牌保留至多 13 张，摸到第 14 张后可用新牌胡牌，或打出一张。${hasDrawChoice(rulesVersion) ? '摸打消耗 1 次换牌，摸到后选择一张牌打出。' : ''}`
      : '手牌满 14 张时，先出牌腾出位置再加摸。';
    find('guide-planet-cost').textContent = `过关后可在小铺花 ${PLANET_COST} 积分研读一本。短手按牌型升级，胡牌按平胡系、七对系、大番胡系升级。第四关精英桌考「熟张」，过关可自选一本牌谱，并${hasDrawChoice(rulesVersion) ? '从候选牌中选择' : '随机'}点化一组翡翠。`;
    find('guide-joker-limit').textContent = `过关后可在小铺花积分收增益，本场最多持有 ${MAX_JOKERS} 件，收下后不能退换。持有时，每次出牌都会自动检查触发条件。牌灵不占增益栏，买下即在本局常驻。`;
    find('melds').replaceChildren(...MELDS.flatMap(({ id, name, family, description, levelChips, levelMult }) => {
      const stats = meldStats(id, levels, game?.rulesVersion ?? CURRENT_RULES);
      const term = make('dt', `${name} · ${stats.level}阶`);
      term.append(make('small', `${family}类 · ${description}`));
      const value = make('dd', `${stats.chips} 底分 x ${stats.mult} 倍`);
      value.append(make('small', `每阶 +${levelChips} 底分、${levelMult} 倍`));
      return [term, value];
    }));
    find('guide-jokers').replaceChildren(...Object.values(JOKERS).flatMap(joker => {
      const term = make('dt', joker.name);
      term.append(make('small', `${joker.cost} 积分`));
      return [term, make('dd', jokerDescription(joker, game?.rulesVersion ?? CURRENT_RULES))];
    }));
    find('guide-props').replaceChildren(...Object.values(PROPS).flatMap(prop => {
      const term = make('dt', prop.name);
      term.append(make('small', `${prop.cost} 积分 · 本局最多 ${prop.cap} 件`));
      return [term, make('dd', `${prop.description} 买满后${propEffectText(prop.id, prop.cap)}。`)];
    }));
    find('guide-prop-limit').textContent = '牌灵和增益摆在同一个小铺菜单里，花积分买下后在本局常驻，不占增益栏。每关各能买 1 件，备满后不再上架；买下的换牌次数从下一关起每关沿用。';
  }

  function readRun() {
    try {
      const run = JSON.parse(localStorage.getItem(storageKey(RUN_KEY)));
      if (!run || run.rulesVersion === CURRENT_RULES) return run;
      localStorage.removeItem(storageKey(RUN_KEY));
      legacyRunClosed = true;
    } catch { /* 存档不可读取时回到大厅。 */ }
    return null;
  }

  function writeRun(run) {
    if (run) localStorage.setItem(storageKey(RUN_KEY), JSON.stringify(run));
    else localStorage.removeItem(storageKey(RUN_KEY));
    onRunChange?.();
  }

  function readPending() {
    try {
      const operation = JSON.parse(sessionStorage.getItem(storageKey(PENDING_KEY)));
      if (!operation || operation.rulesVersion === CURRENT_RULES) return operation;
      sessionStorage.removeItem(storageKey(PENDING_KEY));
      legacyRunClosed = true;
    } catch { /* 无法读取时由牌桌状态恢复。 */ }
    return null;
  }

  function setPending(operation) {
    pending = operation;
    try {
      if (pending) sessionStorage.setItem(storageKey(PENDING_KEY), JSON.stringify(pending));
      else sessionStorage.removeItem(storageKey(PENDING_KEY));
    } catch { /* 本页仍可用原请求编号重试。 */ }
  }

  function dismissConfirm() {
    const action = confirmAction;
    if (!action) return;
    const details = confirmDetails;
    confirmAction = null;
    confirmDetails = null;
    confirmation.close();
    if (dialog.open) {
      render();
      const trigger = action === 'settle' && buttons.settle.hidden ? find('checkpoint-settle') : buttons[action];
      trigger?.focus({ preventScroll: true });
    }
  }

  function renderFormula(meld, selectedCount, game, context, sameSuit, playedCount) {
    const formula = find('formula');
    const breakdown = find('breakdown');
    const triggers = find('triggers');
    breakdown.hidden = !meld;
    if (meld) {
      const selfDraw = meld.selfDrawBonus !== undefined;
      const handType = meld.family !== '川麻胡牌' ? '短手' : playedCount === 14 ? '整胡' : playedCount === 5 ? '小胡' : '简式胡';
      const kept = selectedCount - playedCount;
      const handLabel = `${playedCount} 张${handType}${kept ? ` · ${kept} 张留手` : ''}`;
      const summary = make('div', '', 'mahjong-preview-summary');
      const handInfo = make('div');
      handInfo.append(make('small', handLabel), make('strong', `${meld.name} ${meld.level}阶`, 'mahjong-meld-tag'));
      const chips = make('span', `底分 ${meld.chips}`, 'mahjong-chip-box');
      const times = make('span', '×', 'mahjong-op');
      const displayMultiplier = Number(meld.actualMultiplier.toFixed(3));
      const mult = make('span', `${displayMultiplier === meld.actualMultiplier ? '' : '约 '}${displayMultiplier} 倍`, 'mahjong-mult-box');
      const target = game.target ?? blindsFor(game.rulesVersion)[game.round].target;
      const remaining = Math.max(0, target - game.roundPoints - meld.score);
      const resultText = game.cleared === game.totalRounds ? '已通关' : remaining ? `还差 ${remaining}` : '可过关';
      const scoreInfo = make('div', '', 'mahjong-preview-score');
      scoreInfo.append(make('strong', `${meld.score} 分`, 'mahjong-total-box'), make('small', resultText));
      summary.append(handInfo, scoreInfo);
      const adjustment = meld.repeatFactor === 0.8 ? [make('span', '× 0.8', 'mahjong-op')] : [];
      if (selfDraw) adjustment.push(make('span', meld.selfDrawCapped
        ? `自摸封顶 ${meld.selfDrawBonus} 分`
        : `× ${selfDrawMultiplierFor(game.rulesVersion)}`, 'mahjong-op'));
      const calculation = make('div', '', 'mahjong-preview-calculation');
      calculation.append(chips, times, mult, ...adjustment);
      if (selfDraw) calculation.append(make('strong', `自摸 +${meld.selfDrawBonus} 分`, 'mahjong-self-draw-preview'));
      formula.replaceChildren(summary, calculation);
      const chipDetail = `底分：${formatMultiplier(meld.chipParts.join(' + '))} = ${meld.chips}`;
      const multSteps = meld.multParts.map((part, index) => {
        if (!index) return part;
        const position = part.lastIndexOf('(');
        const name = part.slice(0, position);
        const effect = formatMultiplier(part.slice(position + 1, -1)).split(', ');
        return `${name} ${effect.join(' 然后 ')}`;
      });
      const multDetail = `倍率顺序 ${multSteps.join(' → ')}`;
      const result = selfDraw ? `自摸奖励 ${meld.selfDrawBonus} 分${meld.selfDrawCapped ? '\n已达上限' : ''}`
        : meld.repeatFactor === 0.8 ? '熟张按八折计分后取整' : '底分乘以实际倍率后取整';
      triggers.replaceChildren(make('span', chipDetail), make('span', multDetail), make('span', result));
    } else {
      breakdown.open = false;
      const text = game.openingStep ? '先完成开局选择' : selectedCount
        ? (game.boss === 'minThree' && selectedCount < 3
          ? `已选 ${selectedCount} 张 · 「重手令」需至少 3 张`
          : selectedCount >= 7 && context.huBlocked
            ? `还需清掉缺门牌（${SUITS[game.missingSuit]}）才能胡牌`
            : sameSuit ? '清一色要用同一花色凑齐面子和一对将。'
              : `已选 ${selectedCount} 张 · 还未组成有效牌型`)
        : '';
      formula.replaceChildren(...(text ? [make('span', text, 'mahjong-placeholder')] : []));
      triggers.replaceChildren();
    }
  }

  function renderRoundChoices(game, selected, blocked) {
    const node = find('round-choices');
    node.hidden = false;
    if (game.openingStep === 'exchange') {
      const valid = selected.length === 3 && selected.every(tile => tileSuit(tile.kind) === tileSuit(selected[0].kind));
      node.replaceChildren(make('p', '选同一门三张牌，花一次换牌随机换回一组同门牌。'),
        choiceButton('换三张', () => act('opening-exchange', { ids: [...selection] }), blocked || !valid, true),
        choiceButton('跳过换三张', () => act('skip-exchange'), blocked));
    } else if (game.openingStep === 'suit') {
      let chosen = null;
      const confirmSuit = choiceButton('确认定缺', () => act('choose-suit', { item: chosen }), true, true);
      const choices = SUITS.map((suit, item) => {
        const kinds = game.hand.filter(tile => tileSuit(tile.kind) === item).map(tile => tile.kind);
        const preview = () => {
          for (const tile of hand.children) tile.classList.toggle('is-suit-preview', Number(tile.dataset.suit) === item);
          const group = [...new Set(kinds)].map(kind => `${tileName(kind)}×${kinds.filter(entry => entry === kind).length}`);
          node.firstChild.textContent = group.length ? `定缺后需处理 · ${group.join('、')}` : `缺${suit}已经清干净`;
        };
        const button = choiceButton(`缺${suit} · ${kinds.length} 张`, () => {
          chosen = item;
          choices.forEach((entry, index) => entry.setAttribute('aria-pressed', String(index === item)));
          confirmSuit.textContent = `确认缺${suit}`;
          confirmSuit.disabled = false;
          preview();
        }, blocked);
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('focus', preview);
        button.addEventListener('pointerenter', preview);
        return button;
      });
      node.replaceChildren(make('p', '选定本关要舍的一门。手里清掉这一门后才能胡牌。'), ...choices, confirmSuit);
    } else {
      node.hidden = true;
      node.replaceChildren();
    }
  }

  function waitingForPeekDiscard() {
    return Boolean(state?.game?.pendingDraw && localRun?.moves?.at(-1)?.[0] === recordMove('peek-draw')[0]);
  }

  function positionRecommendedMenu() {
    const menu = find('selection-actions');
    if (menu.hidden || !menu.classList.contains('is-recommended')) return;
    const actionsRect = find('play-actions').getBoundingClientRect();
    const hintRect = buttons.hint.getBoundingClientRect();
    const handRect = hand.getBoundingClientRect();
    const dialogRect = dialog.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const left = Math.max(dialogRect.left, Math.min(dialogRect.right - width,
      hintRect.left + hintRect.width / 2 - width / 2));
    let top = hintRect.top - height - 6;
    if (left < handRect.right && left + width > handRect.left
      && top < handRect.bottom && top + height > handRect.top) {
      top = handRect.top - height - 6;
    }
    menu.style.left = `${left - actionsRect.left}px`;
    menu.style.top = `${Math.max(dialogRect.top, top) - actionsRect.top}px`;
  }

  function renderSelection() {
    const game = state?.game;
    if (!game || game.phase !== 'playing') return;
    const context = scoringContext(game);
    const locked = Boolean(game.openingStep);
    const singleDrawDiscard = waitingForPeekDiscard();
    const selected = game.hand.filter(entry => selection.has(entry.id));
    let play = locked ? null : resolvePlaySelection(selected, context);
    if (game.pendingDraw && !selected.some(tile => tile.id === game.pendingDraw.id)) {
      play = null;
    } else if (game.pendingDraw && (play?.meld.family !== '川麻胡牌'
      || !play.tiles.some(tile => tile.id === game.pendingDraw.id))) {
      play = bestMeldInHand(selected, context, {
        huOnly: true, accepts: (_, tiles) => tiles.some(tile => tile.id === game.pendingDraw.id),
      });
    }
    const meld = play?.meld;
    playIds = play?.tiles.map(tile => tile.id) ?? [];
    const played = new Set(playIds);
    const sameSuit = selected.length >= 8 && isSingleSuit(selected);
    const drawCost = game.nextDrawCost ?? extraDrawCost(game.roundDraws ?? 0);
    const fullHand = game.hand.length >= HAND_LIMIT;
    const canReplaceOnDraw = fullHand && hasBalancedRules(game.rulesVersion);
    const waiting = locked || game.pendingDraw ? { hits: 0, matches: [] }
      : waitingTiles(selected, game.remaining, context, game.remainingEnhanced,
        { paid: drawCost > 0 });
    const blocked = !localTableReady || busy || Boolean(pending) || Boolean(confirmAction) || Boolean(localRun?.settledReason);
    for (const tile of hand.children) {
      const button = tile.querySelector('[data-tile]');
      const id = Number(button.dataset.tile);
      const isSelected = selection.has(id);
      button.setAttribute('aria-pressed', String(isSelected));
      tile.classList.toggle('is-selected', isSelected);
      tile.classList.toggle('is-kept', Boolean(play && isSelected && !played.has(id)));
      button.disabled = blocked || (locked && game.openingStep !== 'exchange');
    }
    const drawLabel = canReplaceOnDraw ? '打出所选' : '加摸';
    const drawHint = find('draw-hint');
    drawHint.hidden = locked || (!game.pendingDraw && (!canReplaceOnDraw || !game.deckCount));
    drawHint.textContent = singleDrawDiscard ? '请选择一张牌打出。'
      : game.pendingDraw ? '选一张打出，或用新摸的牌胡牌。'
      : drawHint.hidden ? '' : '手牌已满，选 1 张打出后继续加摸。';
    buttons.draw.textContent = !game.deckCount ? '牌墙已空' : fullHand && !canReplaceOnDraw
      ? `手牌已满 (${HAND_LIMIT})`
      : canReplaceOnDraw ? drawLabel : `${drawLabel} · ${drawCost} 积分`;
    buttons.draw.disabled = blocked || locked || Boolean(game.pendingDraw)
      || (fullHand ? !canReplaceOnDraw || selected.length !== 1 : !game.deckCount || game.gold < drawCost);
    const discardLimit = discardTileLimitFor(game.props);
    const canDiscardSelection = selected.length >= 1 && selected.length <= discardLimit;
    const hintCancels = lastHintIds.length && selection.size === lastHintIds.length
      && lastHintIds.every(id => selection.has(id));
    buttons.discard.disabled = blocked || locked || Boolean(game.pendingDraw) || !game.discards || !game.deckCount || !canDiscardSelection;
    buttons.discard.textContent = canDiscardSelection ? `换牌 (${selected.length})` : '换牌';
    buttons.discard.hidden = locked || !canDiscardSelection || selected.length > 3 || !game.discards
      || !game.deckCount || Boolean(game.pendingDraw);
    buttons.play.hidden = singleDrawDiscard ? selected.length !== 1 : !meld;
    buttons.play.disabled = blocked || (singleDrawDiscard ? selected.length !== 1 : !meld);
    const selfDraw = meld?.selfDrawBonus !== undefined;
    const playLabel = playIds.length < selected.length ? `出 ${playIds.length} 张` : '出牌';
    buttons.play.classList.toggle('is-self-draw', selfDraw);
    buttons.play.textContent = singleDrawDiscard ? '打出' : meld
      ? `${selfDraw ? '自摸' : playLabel} · ${meld.score} 分`
      : '出牌';
    const selectionActions = find('selection-actions');
    const recommended = Boolean(hintCancels && meld && !locked);
    const menuParent = recommended ? find('play-actions') : find('hand-actions');
    if (selectionActions.parentElement !== menuParent) menuParent.append(selectionActions);
    selectionActions.classList.toggle('is-recommended', recommended);
    selectionActions.hidden = !selected.length;
    buttons.hint.disabled = blocked || locked || singleDrawDiscard;
    // 选中的正好是上次推荐的牌时，再点一次是撤销，按钮改为「取消」。
    buttons.hint.textContent = hintCancels ? '取消' : '推荐';
    buttons.hint.title = hintCancels ? '撤销推荐选中的牌' : '';
    buttons.clear.hidden = !selection.size || recommended;
    buttons.clear.disabled = blocked;
    positionRecommendedMenu();
    buttons.settle.disabled = blocked;
    const peek = find('peek-draw');
    peek.hidden = !hasDrawChoice(game.rulesVersion) || locked;
    peek.textContent = game.pendingDraw && !singleDrawDiscard ? '打出所选' : '摸打';
    peek.disabled = blocked || singleDrawDiscard || (game.pendingDraw ? selected.length !== 1 : !game.discards || !game.deckCount);
    renderFormula(meld, selected.length, game, context, sameSuit, playIds.length);
    renderRoundChoices(game, selected, blocked);

    const waits = find('waits');
    const len = selected.length;
    waits.hidden = locked || !((len >= 1 && len <= 4) || [7, 10, 13].includes(len)) || !waiting.matches.length;
    waits.replaceChildren(...(waits.hidden ? [] : waiting.matches.map(({ kind, count, meld }) =>
      make('span', `${tileName(kind)} ×${count} · ${meld.name}${meld.selfDrawBonus !== undefined ? ' · 自摸' : ''}`))));
    find('preview').hidden = !locked && !selected.length;
  }

  function renderHand(game) {
    const focusedTile = document.activeElement?.dataset.tile;
    const recent = new Set(game.recentIds ?? []);
    // 渲染会随选牌反复重画，只有新一次摸打才让新牌重新入场。
    const drawnKey = [game.id, game.version, ...recent].join(':');
    const animateDraw = drawnKey !== lastDrawnKey;
    lastDrawnKey = drawnKey;
    const { selfDrawAvailable, selfDrawTileId } = scoringContext(game);
    const sorted = [...game.hand].sort((a, b) => a.kind - b.kind || a.id - b.id);
    find('hand-count').textContent = game.pendingDraw
      ? `${sorted.length - 1} 张 · 新摸 1 张` : `${sorted.length} / ${HAND_LIMIT} 张`;
    hand.replaceChildren(...sorted.map(({ id, kind, enhance, paid, tempRuby }) => {
      const suit = tileSuit(kind);
      const tile = make('div', '', 'mahjong-tile');
      const button = make('button', '', 'mahjong-tile-pick');
      button.type = 'button';
      button.dataset.tile = id;
      tile.dataset.suit = suit;
      if (enhance || tempRuby) tile.dataset.enhance = enhance ?? 'ruby';
      const details = [];
      const effect = ENHANCEMENTS[enhance];
      if (effect) details.push([effect.name, effect.description]);
      if (tempRuby) details.push(['临时朱砂', `借东风赋予这张牌临时朱砂。打出时倍率加 ${ENHANCEMENTS.ruby.addMult}，可和原有点化叠加。`]);
      const wild = game.jokers.includes('wildcard') && kind === game.wildKind;
      if (wild) details.push(['听用', JOKERS.wildcard.description]);
      if (paid) details.push(['手气牌', `付费加摸获得。打出时额外增加 ${PAID_TILE_CHIPS} 底分。`]);
      const isSelfDrawTile = selfDrawAvailable && id === selfDrawTileId;
      const selfDrawMultiplier = selfDrawMultiplierFor(game.rulesVersion);
      if (isSelfDrawTile) {
        details.push(['自摸候选', `用这张牌胡牌时，当手得分 ×${selfDrawMultiplier}。每关可触发一次。`]);
        tile.classList.add('is-self-draw');
      }
      const tags = details.map(([name]) => name);
      if (!isSelfDrawTile && recent.has(id)) tags.push('新摸');
      if (suit === game.missingSuit) {
        tags.push('缺门');
        tile.classList.add('is-missing-suit');
      }
      const name = tileName(kind);
      button.setAttribute('aria-label', [name, ...tags].join('，'));
      const face = make('span', '', 'mahjong-tile-face');
      face.innerHTML = mahjongTileSvg(kind);
      tile.append(button, face);
      const chips = (effect?.chips ?? 0) + (paid ? PAID_TILE_CHIPS : 0);
      const addMult = (effect?.addMult ?? 0) + (tempRuby ? ENHANCEMENTS.ruby.addMult : 0);
      const effects = [
        effect?.multiply && `×${effect.multiply}`,
        effect?.holdMultiply && `留×${effect.holdMultiply}`,
        addMult && `+${addMult}倍`,
        chips && `+${chips}底`,
      ].filter(Boolean);
      const effectButton = className => {
        const trigger = make('button', '', className);
        trigger.type = 'button';
        trigger.setAttribute('aria-label', `查看${name}的牌面效果`);
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-controls', tileDetails.id);
        trigger.addEventListener('click', () => {
          tileDetailsTitle.textContent = `${name} · 牌面效果`;
          tileDetailsList.replaceChildren(...details.flatMap(([title, description]) => [make('dt', title), make('dd', description)]));
          tileDetails.showModal();
          tileDetailsList.parentElement.scrollTop = 0;
        });
        return trigger;
      };
      if (effects.length) {
        const strip = effectButton('mahjong-tile-effects');
        strip.append(...effects.map(value => make('span', value)));
        tile.classList.add('has-effects');
        tile.append(strip);
      }
      if (wild || isSelfDrawTile) {
        const status = effectButton('mahjong-tile-status');
        if (wild) status.append(make('span', '听'));
        if (isSelfDrawTile) status.append(make('span', `自摸 ×${selfDrawMultiplier}`, 'mahjong-tile-self-draw'));
        if (effects.length) status.tabIndex = -1;
        tile.append(status);
      }
      if (recent.has(id)) {
        tile.classList.add('is-recent');
        if (animateDraw) tile.classList.add('is-drawn');
      }
      return tile;
    }));
    renderSelection();
    if (focusedTile) hand.querySelector(`[data-tile="${focusedTile}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function renderJokers(game, blocked) {
    const jokers = game.jokers ?? [];
    find('joker-count').textContent = `${jokers.length}/${MAX_JOKERS}`;
    const enhanced = game.enhancedCounts ?? {};
    const parts = [
      enhanced.gold ? `金×${enhanced.gold}` : '',
      enhanced.ruby ? `朱×${enhanced.ruby}` : '',
      enhanced.jade ? `翠×${enhanced.jade}` : '',
      enhanced.bamboo ? `竹×${enhanced.bamboo}` : '',
    ].filter(Boolean);
    find('deck-enhances').textContent = parts.join(' · ');

    const nodes = jokers.length
      ? jokers.map(id => {
        const joker = JOKERS[id];
        const card = make('div', '', `mahjong-joker is-${joker.rarity}`);
        const head = make('div', '', 'mahjong-joker-title');
        head.append(make('strong', joker.name), make('em', RARITY_LABELS[joker.rarity]));
        const growth = game.jokerGrowth?.[id] ?? 0;
        const wild = id === 'wildcard' && game.wildKind != null ? ` · 本关听用 ${tileName(game.wildKind)}` : '';
        const value = id === 'cutSuit'
          ? `已移除 ${game.removedCount ?? 0} 张 · ${2 * Math.floor((game.removedCount ?? 0) / 6)} 倍`
          : jokerGrowthText(id, growth);
        const desc = make('small', [jokerDescription(joker, game.rulesVersion), value, wild].filter(Boolean).join(' · '));
        card.append(head, desc);
        return card;
      })
      : [make('p', '过局后可在小铺收增益。', 'mahjong-joker-empty')];
    find('jokers').replaceChildren(...nodes);

    const props = game.props ?? {};
    const owned = Object.keys(PROPS).filter(id => propCountFor(props, id) > 0);
    const propNodes = owned.length
      ? owned.map(id => {
        const prop = PROPS[id];
        const count = propCountFor(props, id);
        const card = make('div', '', 'mahjong-joker is-prop');
        const head = make('div', '', 'mahjong-joker-title');
        head.append(make('strong', prop.name), make('em', `牌灵 · ${count}/${prop.cap}`));
        card.append(head, make('small', `${propEffectText(id, count)} · ${prop.description}`));
        return card;
      })
      : [make('p', '本局还没请牌灵，过关后可在小铺买下。', 'mahjong-joker-empty')];
    find('props').replaceChildren(...propNodes);
    find('prop-count').textContent = owned.length ? `${owned.length} 件` : '';

    const levels = Object.entries(game.levels ?? {})
      .filter(([, level]) => Number(level) > 1)
      .sort((left, right) => MELDS.findIndex(meld => meld.id === left[0])
        - MELDS.findIndex(meld => meld.id === right[0]));
    const levelNodes = levels.length
      ? levels.map(([id, level]) => {
        const stats = meldStats(id, game.levels, game.rulesVersion);
        const row = make('div', '', 'mahjong-planet-row');
        row.append(make('strong', `${planetName(id, game.rulesVersion)}牌谱 · ${level} 阶`),
          make('span', `${stats.chips} 底分 × ${stats.mult} 倍`));
        return row;
      })
      : [make('p', '本局还没研读牌谱，小铺里每本 3 积分。', 'mahjong-joker-empty')];
    find('planet-levels').replaceChildren(...levelNodes);
    find('planet-count').textContent = levels.length ? `${levels.length} 本` : '';
  }

  function makeDeckEditor(game, id, cost, blocked) {
    const edit = TAROTS[id].enhance ? 'enhance' : TAROTS[id].edit;
    const deck = game.deckTiles;
    const needs = edit === 'dye' ? 3 : edit === 'copy' ? 2 : 0;
    const panel = make('div', '', 'mahjong-deck-editor');
    const label = make('label', edit === 'dye' || edit === 'banish' ? '目标花色' : '目标牌种');
    const target = make('select');
    target.disabled = blocked;
    label.append(target);
    panel.append(label);
    const options = edit === 'dye' || edit === 'banish' ? SUITS.map((name, index) => [index, name])
      : (edit === 'enhance' ? [...game.shop.enhanceKinds[TAROTS[id].enhance]] : [...new Set(deck.map(tile => tile.kind))])
        .sort((a, b) => a - b).map(kind => [kind, tileName(kind)]);
    for (const [value, name] of options) {
      const option = make('option', name);
      option.value = value;
      target.append(option);
    }
    const picks = make('div', '', 'mahjong-deck-picks');
    const sources = new Set();
    const apply = choiceButton(cost ? `施展 · ${cost} 积分` : '免费施展',
      () => act('edit-tarot', { ids: [id, Number(target.value), ...sources] }), true, true);
    const update = () => {
      const kind = Number(target.value);
      const suitCount = edit === 'banish' ? deck.filter(tile => tileSuit(tile.kind) === kind).length : 0;
      apply.disabled = blocked || game.gold < cost || !options.length || sources.size !== needs
        || (edit === 'banish' && (suitCount < 6 || game.deckSize - 6 < MIN_EDITED_WALL));
    };
    const renderPicks = () => {
      sources.clear();
      const kind = Number(target.value);
      picks.replaceChildren();
      if (needs) {
        picks.append(make('p', `选择 ${needs} 张候选实体牌`));
        for (const tile of deck.filter(tile => game.shop.editIds.includes(tile.id))) {
          if (edit === 'dye' ? tileSuit(tile.kind) === kind : tile.kind === kind) continue;
          const pick = make('label', `${tileName(tile.kind)}${tile.enhance ? ` · ${ENHANCEMENTS[tile.enhance].tag}` : ''}`);
          const checkbox = make('input');
          checkbox.type = 'checkbox';
          checkbox.disabled = blocked;
          checkbox.addEventListener('change', () => {
            if (checkbox.checked && sources.size < needs) sources.add(tile.id);
            else sources.delete(tile.id);
            checkbox.checked = sources.has(tile.id);
            update();
          });
          pick.prepend(checkbox);
          picks.append(pick);
        }
      }
      update();
    };
    target.addEventListener('change', renderPicks);
    panel.append(picks, apply);
    renderPicks();
    return panel;
  }

  function renderShop(game, blocked) {
    const shop = game.shop;
    if (!shop) return;
    const summary = shop.rewardSummary;
    find('shop-reward').textContent = summary
      ? `过局 +${summary.base} · 余手 +${summary.handsBonus} · 利息 +${summary.interest} = +${summary.total} 积分`
      : '';
    const routeName = game.buildRoute && BUILD_ROUTES[game.buildRoute]?.name;
    find('shop-notice').textContent = [routeName && `本把方向 · ${routeName}`, shop.notice].filter(Boolean).join(' · ');

    const jokerCards = shop.jokers.length
      ? shop.jokers.map(id => {
        const joker = JOKERS[id];
        const card = make('div', '', `mahjong-shop-card is-${joker.rarity}`);
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', joker.name), make('em', RARITY_LABELS[joker.rarity]));
        const desc = make('small', jokerDescription(joker, game.rulesVersion));
        const btn = make('button', `收下 · ${joker.cost} 积分`, 'button hang');
        btn.type = 'button';
        btn.dataset.buyJoker = id;
        btn.disabled = blocked || game.gold < joker.cost || game.jokers.length >= MAX_JOKERS;
        if (game.jokers.length >= MAX_JOKERS) btn.textContent = '增益栏已满';
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批增益已挑完，可点下方刷新。', 'mahjong-shop-empty')];
    find('shop-jokers').replaceChildren(...jokerCards);

    const propCards = shop.props?.length
      ? shop.props.map(id => {
        const prop = PROPS[id];
        const cost = prop.cost;
        const owned = propCountFor(game.props, id);
        const card = make('div', '', 'mahjong-shop-card is-prop');
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', prop.name), make('em', `牌灵 · 已备 ${owned}/${prop.cap}`));
        const desc = make('small', prop.description);
        const btn = make('button', `买下 · ${cost} 积分`, 'button hang');
        btn.type = 'button';
        btn.dataset.buyProp = id;
        btn.disabled = blocked || game.gold < cost;
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '牌灵都已备满，本局不会再上架。', 'mahjong-shop-empty')];
    find('shop-props').replaceChildren(...propCards);

    const planetCards = shop.planets.length
      ? shop.planets.map(id => {
        const meld = MELD_BY_ID[id];
        const stats = meldStats(id, game.levels, game.rulesVersion);
        const card = make('div', '', 'mahjong-shop-card is-planet');
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', `${planetName(id, game.rulesVersion)}牌谱`), make('em', `${stats.level}阶 → ${stats.level + 1}阶`));
        const desc = make('small', hasDeckRules(game.rulesVersion) && meld.family === '川麻胡牌'
          ? '该系胡牌各升一阶' : `永久 +${meld.levelChips} 底分、${meld.levelMult} 倍`);
        const btn = make('button', `研读 · ${PLANET_COST} 积分`, 'button hang');
        btn.type = 'button';
        btn.dataset.buyPlanet = id;
        btn.disabled = blocked || game.gold < PLANET_COST;
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批牌谱已研读完。', 'mahjong-shop-empty')];
    find('shop-planets').replaceChildren(...planetCards);

    const tarotCards = shop.tarots.length
      ? shop.tarots.map(id => {
        const tarot = TAROTS[id];
        const cost = tarot.cost - (shop.tarotDiscount ?? 0);
        const card = make('div', '', 'mahjong-shop-card is-tarot');
        const head = make('div', '', 'mahjong-card-head');
        const enhances = hasDeckRules(game.rulesVersion) && Boolean(tarot.enhance);
        const editsDeck = hasDeckRules(game.rulesVersion) && Boolean(tarot.edit) && !enhances;
        head.append(make('strong', tarot.name), make('em', enhances ? '点化符' : editsDeck ? '改牌符' : '符箓'));
        const desc = make('small', enhances
          ? `${hasDrawChoice(game.rulesVersion) ? '从候选牌中选一种' : '随机选一种牌'}，将牌库中同种的实体牌全部点化为${ENHANCEMENTS[tarot.enhance].name}`
          : formatMultiplier(tarot.description));
        if (editsDeck || (enhances && hasDrawChoice(game.rulesVersion))) {
          const editor = makeDeckEditor(game, id, cost, blocked);
          editor.hidden = true;
          const unavailable = enhances && !shop.enhanceKinds[tarot.enhance].length;
          const open = choiceButton(unavailable ? '牌库已全部具有此点化' : `选择${enhances ? '点化' : '改牌'} · ${cost} 积分`, () => {
            editor.hidden = !editor.hidden;
            open.setAttribute('aria-expanded', String(!editor.hidden));
            if (!editor.hidden) editor.querySelector('select').focus();
          }, blocked || game.gold < cost || unavailable);
          open.setAttribute('aria-expanded', 'false');
          card.append(head, desc, open, editor);
          return card;
        }
        const btn = make('button', cost ? `施展 · ${cost} 积分` : '免费施展', 'button hang');
        btn.type = 'button';
        btn.dataset.buyTarot = id;
        const fullyEnhanced = enhances && game.deckTiles.every(tile => tile.enhance === tarot.enhance);
        btn.disabled = blocked || game.gold < cost || fullyEnhanced;
        if (fullyEnhanced) btn.textContent = '牌库已全部具有此点化';
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批点化符已用完。', 'mahjong-shop-empty')];
    find('shop-tarots').replaceChildren(...tarotCards);

    buttons.reroll.textContent = shop.rerollCost ? `刷新 · ${shop.rerollCost} 积分` : '免费刷新';
    buttons.reroll.disabled = blocked || game.gold < shop.rerollCost;
    const nextBlind = blindsFor(game.rulesVersion)[game.round + 1];
    buttons['next-round'].textContent = nextBlind
      ? `${game.cleared === 3 ? '普通桌' : `赴${nextBlind.name}`} · ${nextBlind.target.toLocaleString('zh-CN')} 分`
      : '进入下一局';
    buttons['next-round'].disabled = blocked || game.elitePrize || game.eliteRune;
    renderShopChoices(game, blocked);
  }

  function renderShopChoices(game, blocked) {
    const nextBoss = find('next-boss');
    const boss = BOSS_MODIFIERS[game.nextBoss];
    nextBoss.hidden = !boss;
    nextBoss.textContent = boss ? `下一关 · ${boss.name} · ${boss.description}` : '';
    const choices = find('shop-choices');
    choices.hidden = true;
    choices.replaceChildren();

    if (game.cleared === 3) {
      const target = ELITE_TARGET.toLocaleString('zh-CN');
      const reward = hasDeckRules(game.rulesVersion)
        ? `考题为「熟张」，连续打同名牌型时计八折。过关后自选牌谱、${hasDrawChoice(game.rulesVersion) ? '从候选牌中选择' : '随机'}点化一组翡翠，`
        : '过关后额外自选一本牌谱。';
      choices.append(make('p', `第四关精英桌目标 ${target} 分。${reward}`),
        choiceButton(`赴精英桌 · ${target} 分`, () => act('next-round', { item: 'elite' }), blocked));
    } else if (game.elitePrize || game.eliteRune) {
      const label = make('label', '精英桌奖励 · 任选一本牌谱 ');
      const select = make('select');
      select.disabled = blocked;
      for (const id of availablePlanets(game.rulesVersion)) {
        const option = make('option', `${planetName(id, game.rulesVersion)}牌谱`);
        option.value = id;
        select.append(option);
      }
      label.append(select);
      if (game.elitePrize) choices.append(label, choiceButton('领取牌谱', () => act('claim-planet', { item: select.value }), blocked, true));
      if (game.eliteRune) {
        const candidates = game.shop.enhanceKinds?.jade;
        if (hasDrawChoice(game.rulesVersion) && candidates?.length) {
          const runeLabel = make('label', '精英桌奖励 · 选择翡翠牌种 ');
          const runeSelect = make('select');
          runeSelect.disabled = blocked;
          for (const kind of candidates) {
            const option = make('option', tileName(kind));
            option.value = kind;
            runeSelect.append(option);
          }
          runeLabel.append(runeSelect);
          choices.append(runeLabel, choiceButton('领取翡翠点化',
            () => act('claim-elite-rune', { ids: ['emerald', Number(runeSelect.value)] }), blocked, true));
        } else {
          choices.append(make('p', hasDrawChoice(game.rulesVersion) ? '牌库已全部点化为翡翠。' : '精英桌奖励 · 随机点化一组翡翠'),
            choiceButton('领取翡翠点化', () => act('claim-elite-rune'), blocked, true));
        }
      }
    } else if (game.cleared === CHECKPOINT) {
      const settle = choiceButton('在第五关收手', () => confirm('settle'), blocked);
      settle.id = 'mahjong-checkpoint-settle';
      choices.append(make('p', free ? '已过五关，可以在这里结算成绩，也可以继续闯关。'
        : `已过五关，现在收手预计返 ${game.payout} 沙币。继续闯关后，在本把结束时统一结算。`),
        settle);
    } else if (game.cleared === game.totalRounds - 1 && !game.reorderUsed && game.jokers.length > 1) {
      if (!jokerOrder || jokerOrder.length !== game.jokers.length || jokerOrder.some(id => !game.jokers.includes(id))) {
        jokerOrder = [...game.jokers];
      }
      const list = make('ol', '', 'mahjong-order');
      jokerOrder.forEach((id, index) => {
        const row = make('li');
        const earlier = choiceButton('前移', () => {
          [jokerOrder[index - 1], jokerOrder[index]] = [jokerOrder[index], jokerOrder[index - 1]];
          renderShopChoices(game, blocked);
          choices.querySelectorAll('li')[index - 1]?.querySelector('button:not(:disabled)')?.focus();
        }, blocked || index === 0);
        earlier.setAttribute('aria-label', `前移${JOKERS[id].name}`);
        const later = choiceButton('后移', () => {
          [jokerOrder[index], jokerOrder[index + 1]] = [jokerOrder[index + 1], jokerOrder[index]];
          renderShopChoices(game, blocked);
          choices.querySelectorAll('li')[index + 1]?.querySelector('button:not(:disabled)')?.focus();
        }, blocked || index === jokerOrder.length - 1);
        later.setAttribute('aria-label', `后移${JOKERS[id].name}`);
        row.append(make('span', JOKERS[id].name), earlier, later);
        list.append(row);
      });
      choices.append(make('p', '终局前可保存一次增益顺序。计分按顺序触发。'), list,
        choiceButton('保存增益顺序', () => act('move-joker', { ids: jokerOrder }),
          blocked || jokerOrder.every((id, index) => id === game.jokers[index])));
    }
    choices.hidden = !choices.childElementCount;
  }

  function renderRanking(ranking, statusText) {
    const list = find('ranking-list');
    const scores = ranking?.scores ?? [];
    if (!scores.length) {
      list.replaceChildren(make('li', statusText ?? '暂无上榜记录。', 'mahjong-ranking-empty'));
      return;
    }
    list.replaceChildren(...scores.map((entry, index) => {
      const item = make('li', '', `mahjong-ranking-item is-rank-${index + 1}`);
      const rank = make('span', `第 ${index + 1} 名`, 'mahjong-ranking-pos');
      const score = make('strong', `${entry.points} 分`, 'mahjong-ranking-score');
      const metaParts = [`过 ${entry.cleared ?? 0}/${entry.totalRounds} 关`];
      const dateText = formatRankingDate(entry.settledAt);
      if (dateText) metaParts.push(dateText);
      const meta = make('span', metaParts.join(' · '), 'mahjong-ranking-meta');
      item.append(rank, score, meta);
      if (entry.message) item.append(make('span', entry.message, 'mahjong-ranking-message'));
      return item;
    }));
  }

  function showFinish(receipt) {
    const reward = free ? ` · 获得 ${receipt.coinReward ?? 0} 麻币` : '';
    find('finish-score').textContent = `本场总分 ${receipt.points.toLocaleString('zh-CN')} 分${reward}`;
    if (messageLimit) {
      finishInput.value = receipt.message ?? '';
      finishInput.readOnly = Boolean(receipt.message);
      finishStatus.textContent = receipt.message ? '留言已保存。' : '';
      messageLimit.sync();
    }
    finishDialog.showModal();
  }

  function render() {
    const game = state?.game;
    const receipt = state?.receipt;
    const tickets = state?.tickets ?? 0;
    const playing = game?.phase === 'playing';
    const inShop = game?.phase === 'shop';
    const finalChoice = game?.phase === 'final-choice';
    const finalPassed = game && game.cleared === game.totalRounds;
    const finalPanel = find('final-choice');
    const ordinaryActions = playing && !game.openingStep;
    const viewChanged = table.hidden !== !game || shop.hidden !== !inShop || finalPanel.hidden !== !finalChoice;
    const blocked = !localTableReady || busy || Boolean(pending) || Boolean(confirmAction) || Boolean(localRun?.settledReason);
    status.textContent = busy ? '正在更新牌桌…' : message || (pending ? '上一笔操作尚未确认，请按原编号重试。'
      : state?.table === 'busy' ? '有访客正在打牌，结算后才能开新一把。本次未消耗入场券。' : resumeNotice);
    retry.hidden = busy || (!pending && Boolean(state) && !localRun?.settledReason);
    retry.textContent = pending ? '重试本次操作' : '重试连接';
    find('lobby').hidden = state?.table !== 'open';
    const walletDisplay = find('wallet');
    walletDisplay.hidden = !free;
    if (free) walletDisplay.textContent = coinWallet
      ? `麻币 ${coinWallet.balance} / ${COIN_LIMIT} · 每小时增加 20 麻币 · 每 10000 分奖励 10 麻币` : '麻币暂不可用';
    buttons.start.disabled = blocked || (free ? !coinWallet || coinWallet.balance < 20 : tickets < 1);
    buttons.start.textContent = free ? '开局 · 20 麻币' : tickets > 0 ? `使用入场券开局（剩 ${tickets} 张）` : '暂无花开半夏入场券';
    table.hidden = !game;
    find('hud').hidden = !game;
    shop.hidden = !inShop;
    finalPanel.hidden = !finalChoice;
    if (finalChoice) {
      const summary = find('final-summary');
      const text = `还可出牌 ${game.plays} 次。${free ? '' : `现在结算预计返 ${game.payout} 沙币。`}继续打也可以随时结算。`;
      if (summary.textContent !== text) summary.textContent = text;
      find('final-settle').disabled = blocked;
      find('final-continue').disabled = blocked;
    }
    find('play-area').hidden = !playing;
    find('controls').hidden = !ordinaryActions && !inShop;
    find('play-actions').hidden = !ordinaryActions;
    find('shop-actions').hidden = !inShop;
    buttons.settle.hidden = (!playing && !inShop) || (inShop && game.cleared === CHECKPOINT);
    buttons.settle.disabled = blocked;
    buttons.settle.textContent = finalPassed ? '结算通关' : '放弃';
    find('receipt').hidden = !receipt;
    if (viewChanged) {
      body.scrollTop = 0;
      if (finalChoice && !blocked) find('final-settle').focus({ preventScroll: true });
    }

    if (receipt) {
      find('receipt-title').textContent = free && receipt.reason === 'cleared'
        ? '全关通关 · 老四川麻将' : END_TITLES[receipt.reason];
      const selfDrawResult = find('receipt-self-draw');
      const receiptSelfDrawText = receipt.lastPlay?.selfDrawBonus === undefined ? '' : selfDrawText(receipt.lastPlay);
      selfDrawResult.hidden = !receiptSelfDrawText;
      if (selfDrawResult.textContent !== receiptSelfDrawText) selfDrawResult.textContent = receiptSelfDrawText;
      fillPairs(find('receipt-totals'), [
        ['已过局数', `${receipt.cleared}/${receipt.totalRounds ?? BLINDS.length}`],
        ['本场总分', String(receipt.points)],
        ['收入增益', `${receipt.jokersCount ?? 0} 件`],
        ...(free ? [['获得麻币', `${receipt.coinReward ?? 0} 麻币`]] : []),
        ...(!free ? [
          ['入场券价值', `${receipt.entryFee} 沙币`],
          ['沙币返还', `${receipt.payout} 沙币`],
          ['净盈亏', `${receipt.net > 0 ? '+' : ''}${receipt.net} 沙币`],
        ] : []),
      ]);
    }
    const selfDrawGuide = find('self-draw-guide');
    selfDrawGuide.hidden = false;
    const guideRules = game?.rulesVersion ?? CURRENT_RULES;
    selfDrawGuide.textContent = `从第三关起，用最后一次加摸的牌完成胡牌，即为自摸，五张小胡增益也可触发。每关一次，得分 x ${selfDrawMultiplierFor(guideRules)}。普通换牌和出牌补手会结束当前自摸机会。`;
    if (!game) return;

    const blinds = blindsFor(game.rulesVersion);
    const blind = blinds[game.round] ?? blinds[0];
    const target = game.target ?? blind.target;
    const roundStatus = finalPassed ? ' · 已通关' : inShop ? ' · 已过关' : '';
    find('round').textContent = `${game.round + 1}/${game.totalRounds ?? blinds.length} · ${blind.name}${game.elite ? ' · 精英' : ''}${roundStatus}`;
    find('score').textContent = (game.roundPoints ?? 0).toLocaleString('zh-CN');
    find('target').textContent = `/ ${target.toLocaleString('zh-CN')}`;
    find('progress').max = target;
    find('progress').value = Math.min(game.roundPoints ?? 0, target);
    find('counts').replaceChildren(
      tableStat('可出牌', String(game.plays)),
      tableStat('可换牌', String(game.discards)),
      tableStat('余牌', `${game.deckCount}/${game.deckSize ?? 108}`),
      tableStat('积分', String(game.gold ?? 0), 'gold'),
      tableStat('总得分', (game.points ?? 0).toLocaleString('zh-CN')),
    );
    const bossNode = find('boss');
    if (game.boss && !inShop) {
      const mod = BOSS_MODIFIERS[game.boss];
      bossNode.hidden = false;
      const missingCount = game.missingSuit == null ? 0
        : game.hand.filter(tile => tileSuit(tile.kind) === game.missingSuit).length;
      const suit = SUITS[game.missingSuit];
      const missing = suit ? ` · 缺${suit}${missingCount ? ` · 剩 ${missingCount} 张` : '已清'}` : '';
      bossNode.textContent = `本局考题 · ${mod.name} · ${mod.description}${missing}`;
    } else {
      bossNode.hidden = true;
    }

    const lastPlay = find('last-play');
    const lastSelfDraw = game.lastPlay?.selfDrawBonus !== undefined;
    lastPlay.classList.toggle('is-self-draw', lastSelfDraw);
    const lastPlayText = lastSelfDraw ? selfDrawText(game.lastPlay) : playing && game.lastPlay
      ? `上手 ${game.lastPlay.name}（${game.lastFamily}类） · ${game.lastPlay.score} 分 · 换类触发连势` : '';
    if (lastPlay.textContent !== lastPlayText) lastPlay.textContent = lastPlayText;

    renderJokers(game, blocked || Boolean(game.pendingDraw));
    if (inShop) renderShop(game, blocked);
    if (playing) renderHand(game);
  }

  async function send(operation = { action: 'status', rulesVersion: CURRENT_RULES }) {
    if (busy) return null;
    busy = true;
    message = '';
    clearResumeNotice();
    const mutation = operation.action !== 'status';
    if (mutation) setPending(operation);
    render();
    try {
      if (free && operation.action === 'start') {
        updateCoins(wallet => {
          const savedRun = readRun();
          if (savedRun?.id === operation.operationId) return;
          if (savedRun) throw new Error('这个浏览器已有一局牌，请先回到该牌局。');
          if (wallet.start?.operationId === operation.operationId) return;
          if (wallet.start) throw new Error('已有一局正在开局，请先恢复。');
          if (wallet.balance < 20) throw new Error('麻币不足，每小时增加 20 麻币。');
          wallet.balance -= 20;
          wallet.start = operation;
        });
      }
      const response = await requestMahjong({ ...operation, token, rulesVersion: CURRENT_RULES }, { free });
      localTableReady = response.localRulesVersion === CURRENT_RULES;
      if (!localTableReady) {
        state = { ...response, table: 'open', game: undefined };
        message = '麻将馆规则版本不一致，请刷新页面。';
        return null;
      }
      if (operation.action === 'start' || (operation.action === 'status' && !localRun && response.localResume)) {
        const ticket = response.localStart ?? response.localResume;
        const seed = ticket?.seed;
        const id = ticket?.id ?? operation.operationId;
        if (!Number.isInteger(seed) || ticket.rulesVersion !== CURRENT_RULES) {
          state = response;
          setPending(null);
          dirtyWallet = !free;
          message = '这张入场凭证不可用，请刷新页面。';
          return null;
        }
        if (!localRun || localRun.id !== id) {
          localRun = createRun(id, { seed, rulesVersion: ticket.rulesVersion });
          localRun.moves = [];
          writeRun(localRun);
        }
        if (free) updateCoins(wallet => { delete wallet.start; });
        state = { ...response, table: 'playing', game: publicRun(localRun), receipt: undefined };
        if (response.localResume) showResumeNotice('已恢复这张入场券的起手，出牌进度以本浏览器存档为准。');
      } else if (operation.action === 'settle' || operation.action === 'restart') {
        if (free && operation.action === 'settle' && !response.receipt) throw new Error('暂时无法确认结算，请重试。');
        if (free && operation.action === 'settle' && response.receipt) {
          updateCoins(wallet => {
            const previous = wallet.rewards.find(entry => entry === operation.runId || entry.id === operation.runId);
            if (previous) {
              response.receipt.coinReward = previous.amount ?? 0;
              return;
            }
            const amount = Math.min(COIN_LIMIT - wallet.balance, Math.floor(response.receipt.points / 10000) * 10);
            wallet.balance += amount;
            wallet.rewards.push({ id: operation.runId, amount });
            response.receipt.coinReward = amount;
          });
        }
        localRun = null;
        writeRun(null);
        state = operation.action === 'restart' ? { ...response, receipt: undefined } : response;
        if (dialog.open && operation.action === 'settle' && response.receipt?.reason === 'cleared') {
          showFinish(response.receipt);
        }
      } else {
        // status 会带回上次结算单，重开牌局时不该显示旧数据。
        state = localRun
          ? { ...response, table: 'playing', game: publicRun(localRun), receipt: undefined }
          : { ...response, receipt: undefined };
        if (legacyRunClosed && !localRun && operation.action === 'status' && localTableReady) {
          message = '规则版本已更新，请使用当前规则开新局。';
          legacyRunClosed = false;
        }
      }
      if (state.receipt?.reason === 'expired') dirtyWallet = !free;
      if (mutation) {
        dirtyWallet = !free;
        setPending(null);
        selection.clear();
        lastHintIds = [];
      }
      return state;
    } catch (error) {
      if (error.status === 410 && error.snapshot?.localRulesVersion !== CURRENT_RULES) localTableReady = false;
      if (error.snapshot?.table) {
        if (error.snapshot.localRulesVersion === CURRENT_RULES) localTableReady = true;
        state = localRun
          ? { ...error.snapshot, table: 'playing', game: publicRun(localRun) }
          : error.snapshot;
        const ids = new Set(state.game?.hand.map(entry => entry.id));
        for (const id of selection) if (!ids.has(id)) selection.delete(id);
      }
      if (mutation && error.status >= 400 && error.status < 500) {
        if (free && operation.action === 'start') updateCoins(wallet => {
          if (wallet.start?.operationId !== operation.operationId) return;
          wallet.balance += 20;
          delete wallet.start;
        });
        setPending(null);
      }
      if (free && operation.action === 'start' && !coinWallet?.start) setPending(null);
      message = pending ? '这次操作的结果还未确认，请重试本次操作。' : error.message;
      return null;
    } finally {
      busy = false;
      render();
      if (!dialog.open && dirtyWallet) {
        dirtyWallet = false;
        syncWallet?.();
      }
    }
  }

  function settleRun(reason) {
    if (!localRun) return;
    localRun.settledReason = reason;
    localRun.settleOpId ??= requestId();
    writeRun(localRun);
    state = { ...(state ?? {}), table: 'playing', game: publicRun(localRun) };
    send({
      action: 'settle',
      local: true,
      runId: localRun.id,
      operationId: localRun.settleOpId,
      rulesVersion: localRun.rulesVersion,
      moves: localRun.moves,
    });
  }

  function act(action, details) {
    if (!localTableReady || busy || pending || (localRun?.settledReason && action !== 'restart')) return;
    if (action === 'restart') {
      if (localRun) {
        send({ action: 'restart', local: true, rulesVersion: localRun.rulesVersion,
          runId: localRun.id, operationId: requestId(), moves: localRun.moves });
        return;
      }
      return;
    }
    if (action === 'start') {
      send({ action: 'start', local: true, rulesVersion: CURRENT_RULES, operationId: requestId(),
        ...(!free && { walletRevision: state?.walletRevision ?? 0 }) });
      return;
    }
    if (!localRun) return;
    if (action === 'settle') {
      settleRun(moveRun(localRun, { action }).reason);
      return;
    }
    const previousGold = localRun.gold;
    const next = { ...localRun };
    const { error, reason, notice, feedback } = moveRun(next, { action, ...details });
    if (error) {
      message = error;
      render();
      return;
    }
    if (['play', 'discard', 'draw', 'paid-draw', 'trim-hand', 'peek-draw', 'finish-draw'].includes(action)) {
      playSound(action === 'paid-draw' ? 'draw' : action === 'trim-hand' ? 'finish-draw' : action);
    }
    next.version += 1;
    next.updatedAt = Date.now();
    next.moves = [...next.moves, recordMove(action, details)];
    const growthNotices = Object.entries(next.jokerGrowth ?? {})
      .filter(([id, value]) => value > (localRun.jokerGrowth?.[id] ?? 0))
      .map(([id, value]) => `${JOKERS[id].name} · ${jokerGrowthText(id, value)}`);
    localRun = next;
    selection.clear();
    lastHintIds = [];
    const actionNotice = action === 'peek-draw' ? '已摸牌，请选择一张打出。' : notice;
    message = [actionNotice, ...growthNotices].filter(Boolean).join(' · ');
    showGains(feedback, next.gold - previousGold);
    if (reason) {
      settleRun(reason);
      return;
    }
    writeRun(localRun);
    state = { ...(state ?? {}), table: 'playing', game: publicRun(localRun) };
    render();
    if (action === 'continue-final') hand.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function confirm(action, details) {
    confirmAction = action;
    confirmDetails = details;
    const game = state?.game;
    const finalPassed = game && game.cleared === game.totalRounds;
    const titles = { start: '使用入场券', settle: finalPassed ? '结算通关' : '放弃本局' };
    find('confirm-title').textContent = titles[action];
    find('confirm-action').textContent = action === 'start' ? '开局' : '确认';
    let description;
    if (action === 'start') {
      description = '使用 1 张「花开半夏入场券」开新局？';
    } else {
      description = free ? `确定${finalPassed ? '结算通关成绩' : '结束这局并结算当前成绩'}？`
        : `现在${finalPassed ? '结算' : '放弃'}预计返 ${game.payout} 沙币。结算后结束这把牌。`;
    }
    find('confirm-text').textContent = description;
    confirmation.showModal();
    render();
  }

  async function open({ useTicket = false, returnFocus = null } = {}) {
    lastTrigger = returnFocus;
    // 结算单只留在刚结算完的那次会话里，再次打开先收起来，别闪一下旧数据。
    if (state?.receipt) state = { ...state, receipt: undefined };
    if (!dialog.open) {
      dialog.showModal();
      body.scrollTop = 0;
    }
    document.documentElement.classList.add('mahjong-open');
    onToggle?.(true);
    try {
      token ??= getToken(storageKey(TOKEN_KEY));
      localRun = readRun();
      pending = readPending();
      if (free) {
        refreshCoins();
        if (coinWallet?.start && !localRun) pending = coinWallet.start;
        else if (coinWallet?.start && localRun?.id === coinWallet.start.operationId) {
          updateCoins(wallet => { delete wallet.start; });
        }
      }
    } catch {
      message = '浏览器无法保存续局凭证，请允许本站保存数据后再进入。';
      render();
      retry.hidden = true;
      return;
    }
    if (localRun) {
      state = { ...(state ?? {}), table: 'playing', game: publicRun(localRun) };
    }
    if (pending) {
      render();
      return;
    }
    const latest = await send();
    if (!latest) return;
    if (localRun?.settledReason) {
      settleRun(localRun.settledReason);
      return;
    }
    if (useTicket && !localRun && latest.table === 'open' && (latest.tickets ?? 0) > 0) {
      act('start');
    } else if (useTicket && localRun) {
      showResumeNotice('已回到进行中的牌局，本次未消耗入场券。');
      render();
    }
  }

  dialog.addEventListener('pointerdown', () => { dialog.dataset.pointerFocus = ''; }, true);
  dialog.addEventListener('keydown', () => { delete dialog.dataset.pointerFocus; }, true);
  dialog.addEventListener('close', () => {
    clearTimeout(coinTimer);
    document.documentElement.classList.remove('mahjong-open');
    delete dialog.dataset.pointerFocus;
    clearResumeNotice();
    find('feedback-layer').replaceChildren();
    find('gain-status').textContent = '';
    onToggle?.(false);
    dismissConfirm();
    if (guideDialog.open) guideDialog.close();
    if (tileDetails.open) tileDetails.close();
    if (rankingDialog.open) rankingDialog.close();
    if (finishDialog.open) finishDialog.close();
    if (jokerDialog.open) jokerDialog.close();
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
    lastTrigger = null;
    if (dirtyWallet) {
      dirtyWallet = false;
      syncWallet?.();
    }
  });
  closeButton.addEventListener('click', () => dialog.close());
  guideOpenButton.addEventListener('click', () => {
    if (!guideDialog.open) {
      renderGuide(state?.game);
      guideDialog.showModal();
      guideDialog.querySelector('.mahjong-guide-body').scrollTop = 0;
    }
  });
  guideCloseButton.addEventListener('click', () => guideDialog.close());
  find('tile-details-close').addEventListener('click', () => tileDetails.close());
  if (showRanking) {
    rankingOpenButton.addEventListener('click', async () => {
      const requestNumber = ++rankingRequest;
      renderRanking(null, '正在读取排行…');
      rankingDialog.showModal();
      try {
        const ranking = await requestMahjong(undefined, { free });
        if (requestNumber === rankingRequest && rankingDialog.open) renderRanking(ranking);
      } catch {
        if (requestNumber === rankingRequest && rankingDialog.open) renderRanking(null, '暂时无法读取排行，请关闭后重试。');
      }
    });
    find('ranking-close').addEventListener('click', () => rankingDialog.close());
    rankingDialog.addEventListener('close', () => {
      if (dialog.open) rankingOpenButton.focus({ preventScroll: true });
    });
  }
  finishClose.addEventListener('click', () => finishDialog.close());
  finishDialog.addEventListener('close', () => {
    if (dialog.open) buttons.start.focus({ preventScroll: true });
  });
  if (messageLimit) finishForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (finishInput.readOnly || !messageLimit.canSubmit()) return;
    const message = messageLimit.sync().trim();
    const runId = state?.receipt?.id;
    if (!message || !runId) return;
    finishInput.readOnly = true;
    finishSave.disabled = true;
    finishStatus.textContent = '正在保存留言…';
    try {
      const result = await requestMahjong({ action: 'message', token, runId, message,
        operationId: requestId(), rulesVersion: CURRENT_RULES }, { free });
      if (state?.receipt?.id !== runId || !finishDialog.open) return;
      finishInput.value = result.receipt.message;
      finishStatus.textContent = '留言已保存。';
      finishClose.focus({ preventScroll: true });
    } catch (error) {
      if (state?.receipt?.id !== runId || !finishDialog.open) return;
      const savedMessage = error.snapshot?.receipt?.message;
      if (savedMessage) finishInput.value = savedMessage;
      finishInput.readOnly = Boolean(savedMessage);
      finishStatus.textContent = savedMessage ? '留言已保存。' : error.message;
    } finally {
      if (state?.receipt?.id === runId && finishDialog.open) messageLimit.sync();
    }
  });
  jokerOpenButton.addEventListener('click', () => {
    if (!jokerDialog.open) {
      jokerDialog.showModal();
      jokerDialog.querySelector('.mahjong-guide-body').scrollTop = 0;
    }
  });
  jokerCloseButton.addEventListener('click', () => jokerDialog.close());
  jokerDialog.addEventListener('close', () => {
    if (dialog.open) jokerOpenButton.focus({ preventScroll: true });
  });
  buyTicketButton.addEventListener('click', () => {
    lastTrigger = null;
    dialog.close();
    openShop?.(TICKET_ITEM_ID);
  });
  // 沿每两个触点之间的线段找牌，快速滑动时也能覆盖浏览器跳过的中间位置。
  const tapSlop = 8;
  let drag = null;
  let dragFrame = 0;
  let suppressHandClick = false;

  function tileEntry(from, to, tile) {
    let entry = 0;
    let exit = 1;
    for (const [axis, start, end] of [['x', tile.left, tile.right], ['y', tile.top, tile.bottom]]) {
      const travel = to[axis] - from[axis];
      if (!travel) {
        if (from[axis] < start || from[axis] > end) return null;
        continue;
      }
      const first = (start - from[axis]) / travel;
      const last = (end - from[axis]) / travel;
      entry = Math.max(entry, Math.min(first, last));
      exit = Math.min(exit, Math.max(first, last));
      if (entry > exit) return null;
    }
    return entry;
  }

  hand.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    suppressHandClick = false;
    if (waitingForPeekDiscard()) return;
    const button = event.target.closest('.mahjong-tile')?.querySelector('[data-tile]');
    if (!button) return;
    const origin = hand.getBoundingClientRect();
    const first = Number(button.dataset.tile);
    const selectableTiles = button.disabled ? [] : hand.querySelectorAll('[data-tile]:not(:disabled)');
    const tiles = [...selectableTiles].map(tile => {
      const rect = tile.getBoundingClientRect();
      return { id: Number(tile.dataset.tile), left: rect.left - origin.left, right: rect.right - origin.left,
        top: rect.top - origin.top, bottom: rect.bottom - origin.top };
    });
    drag = {
      pointerId: event.pointerId, from: { x: event.clientX - origin.left, y: event.clientY - origin.top },
      startX: event.clientX, startY: event.clientY, pastTapSlop: false,
      tiles, first, trail: [first], original: new Set(selection), adding: !selection.has(first), moved: false,
    };
  });

  function moveDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= tapSlop) drag.pastTapSlop = true;
    const origin = hand.getBoundingClientRect();
    const to = { x: event.clientX - origin.left, y: event.clientY - origin.top };
    const crossed = drag.tiles.map(tile => ({ id: tile.id, entry: tileEntry(drag.from, to, tile) }))
      .filter(tile => tile.entry !== null)
      .sort((left, right) => left.entry - right.entry);
    drag.from = to;
    let changed = false;
    for (const { id } of crossed) {
      if (drag.trail.at(-1) === id) continue;
      const previous = drag.trail.indexOf(id);
      if (previous === -1) drag.trail.push(id);
      else drag.trail.length = previous + 1;
      changed = true;
    }
    if (!changed) return;
    drag.moved = true;
    // 从手势开始时的选牌重建，回滑时不会误改原本就选中的牌。
    selection.clear();
    for (const id of drag.original) selection.add(id);
    for (const id of drag.trail) {
      if (drag.adding && selection.size < HAND_LIMIT) selection.add(id);
      else if (!drag.adding) selection.delete(id);
    }
    if (!dragFrame) dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      renderSelection();
    });
  }

  window.addEventListener('pointermove', moveDrag);
  body.addEventListener('scroll', positionRecommendedMenu, { passive: true });
  window.addEventListener('resize', positionRecommendedMenu);
  function endDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') moveDrag(event);
    suppressHandClick = drag.moved || drag.pastTapSlop || event.type === 'pointercancel';
    drag = null;
    if (dragFrame) {
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
      renderSelection();
    }
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  // 在牌面按钮收到点击前拦截滑动结束后产生的点击。
  hand.addEventListener('click', event => {
    if (!suppressHandClick || event.detail === 0) return;
    suppressHandClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  hand.addEventListener('click', event => {
    const button = event.target.closest('[data-tile]');
    if (!button || button.disabled) return;
    const id = Number(button.dataset.tile);
    if (selection.has(id)) selection.delete(id);
    else if (waitingForPeekDiscard()) {
      selection.clear();
      selection.add(id);
    } else if (selection.size < HAND_LIMIT) selection.add(id);
    else return;
    playSound('select');
    renderSelection();
  });
  dialog.addEventListener('click', event => {
    if (!selection.size || state?.game?.phase !== 'playing') return;
    if (event.target.closest('dialog') !== dialog
      || event.target.closest('.mahjong-tile, .mahjong-selection-actions, button, input, select, textarea, summary, a')) return;
    selection.clear();
    lastHintIds = [];
    renderSelection();
  });
  shop.addEventListener('click', event => {
    const joker = event.target.closest('[data-buy-joker]');
    if (joker && !joker.disabled) return act('buy-joker', { item: joker.dataset.buyJoker });
    const prop = event.target.closest('[data-buy-prop]');
    if (prop && !prop.disabled) return act('buy-prop', { item: prop.dataset.buyProp });
    const planet = event.target.closest('[data-buy-planet]');
    if (planet && !planet.disabled) return act('buy-planet', { item: planet.dataset.buyPlanet });
    const tarot = event.target.closest('[data-buy-tarot]');
    if (tarot && !tarot.disabled) return act('buy-tarot', { item: tarot.dataset.buyTarot });
  });
  buttons.start.addEventListener('click', () => free ? act('start') : confirm('start'));
  buttons.settle.addEventListener('click', () => confirm('settle'));
  find('final-settle').addEventListener('click', () => act('settle'));
  find('final-continue').addEventListener('click', () => act('continue-final'));
  buttons.draw.addEventListener('click', () => {
    const full = state?.game?.hand.length >= HAND_LIMIT;
    act(full ? 'trim-hand' : 'paid-draw', full ? { ids: [...selection] } : undefined);
  });
  find('peek-draw').addEventListener('click', () => {
    if (state?.game?.pendingDraw) act('finish-draw', { ids: [...selection] });
    else act('peek-draw');
  });
  buttons.discard.addEventListener('click', () => act('discard', { ids: [...selection] }));
  buttons.play.addEventListener('click', () => {
    if (waitingForPeekDiscard()) act('finish-draw', { ids: [...selection] });
    else act('play', { ids: playIds });
  });
  buttons.reroll.addEventListener('click', () => act('reroll'));
  buttons['next-round'].addEventListener('click', () => act('next-round'));
  buttons.hint.addEventListener('click', () => {
    const game = state?.game;
    if (!game || game.phase !== 'playing' || buttons.hint.disabled) return;
    // 连点第二次，且选中的还是上次推荐的牌，就撤销选中。
    if (lastHintIds.length && selection.size === lastHintIds.length
      && lastHintIds.every(id => selection.has(id))) {
      selection.clear();
      lastHintIds = [];
      renderSelection();
      return;
    }
    const suggestion = bestMeldInHand(game.hand, scoringContext(game), game.pendingDraw
      ? { huOnly: true, accepts: (_, tiles) => tiles.some(tile => tile.id === game.pendingDraw.id) } : {});
    selection.clear();
    lastHintIds = [];
    if (!suggestion) {
      renderSelection();
      const text = game.pendingDraw ? '新摸的牌暂不能胡，可选一张打出。' : '当前手牌暂无成牌，可先免费换牌或加摸一张。';
      find('formula').replaceChildren(make('span', text, 'mahjong-placeholder'));
      find('preview').hidden = false;
      return;
    }
    for (const tile of suggestion.tiles) selection.add(tile.id);
    lastHintIds = suggestion.tiles.map(tile => tile.id);
    renderSelection();
  });
  buttons.clear.addEventListener('click', () => {
    selection.clear();
    lastHintIds = [];
    renderSelection();
  });
  confirmation.addEventListener('cancel', event => {
    event.preventDefault();
    dismissConfirm();
  });
  find('cancel').addEventListener('click', dismissConfirm);
  find('confirm-action').addEventListener('click', () => {
    const action = confirmAction;
    const details = confirmDetails;
    dismissConfirm();
    if (action) act(action, details);
  });
  retry.addEventListener('click', () => {
    if (!pending && localRun?.settledReason) settleRun(localRun.settledReason);
    else send(pending ?? undefined);
  });
  window.addEventListener('storage', event => {
    if (free && event.key === COIN_KEY && dialog.open) { refreshCoins(); render(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (free && dialog.open && !document.hidden) { refreshCoins(); render(); }
  });

  return { open, hasActive: () => Boolean(localRun ?? readRun()) };
}
