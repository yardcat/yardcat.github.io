import { requestId, requestMahjong } from './shared-garden.js?v=3.5.5';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';
import {
  availablePlanets, canSettleRun, createRun, moveRun, playRewardsFor, publicRun, recordMove, scoringContext,
} from './mahjong-engine.mjs?v=1.4.124';
import { createPorcelainSound } from './mahjong-celadon.js?v=1.0.49';
import { exampleIdFor, exampleTerms, handExample, mahjongTileSvg, tileGlassFor } from './mahjong-art.js?v=2.0.83';
import {
  BIG_PAIRS_PLANET_RULES, BLINDS, BOSS_MODIFIERS, BUILD_ROUTES, CURRENT_RULES, ELITE_TARGET, ENHANCEMENTS, FOUR_CARD_SHOP_RULES, HAND_LIMIT, HU_PLANETS, HU_TIERS, KIT_REFRESH_RULES,
  JOKERS, MAX_KITS, MELD_BY_ID, MELDS, PAID_TILE_CHIPS, PLANET_COST, PROPS, PROP_SHELF_RULES, PROP_SHELF_SIZE,
  SELF_DRAW_MULTIPLIER, PLANET_UPGRADE_RULES, PLAY_REWARDS_RULES, SEPARATE_LONG_PLANET_RULES, SHOP_CARD_COUNT, SINGLE_PROP_PURCHASE_RULES, SUITS,
  TAROTS, TICKET_ITEM_ID, bestMeldInHand, bloomMultiplier, diamondChipsFor, diamondChipsPerPlayFor, discardTileLimitFor, enhancementFor, extraDrawCost, isFreeSequence, isSingleSuit, isSupportedRulesVersion,
  growthChipsPerTrigger, itemAvailableInRules, jokerFor, jokerRoom, lastResortFactor, meldGoldFor, meldStats, planetIdFor, planetName, propCapFor, propCostFor, propCountFor, propDescription,
  propEffectText, quicksandChipsFor,
  resolvePlaySelection, selfDrawMultiplierFor, straightRunFactor, tarotCostFor, tarotDescriptionFor, tarotGoldFor, tileName, tileRank, tileSuit,
  WEALTH_BOOK, WEALTH_CONVERSION_RULES, hasWealthConversion, wealthBookDescription, wealthBookEffects,
} from './mahjong-rules.mjs?v=3.6.117';

const TOKEN_KEY = 'garden-mahjong-token:v1';
const PENDING_KEY = 'garden-mahjong-pending:v1';
const RUN_KEY = 'garden-mahjong-run:v1';
const COIN_KEY = 'majiang-coins:v1';
const APPEARANCE_KEY = 'mahjong-appearance:v1';
const EYE_REST_KEY = 'mahjong-eye-rest:v1';
const SELECTION_TIP_KEY = 'mahjong-selection-tip-dismissed:v1';
const EYE_REST_WINDOW = 2 * 60 * 60 * 1000;
const EYE_REST_DURATION = 60 * 1000;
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

// 结算明细是纯文本，保留原来的乘号写法。
function formatMultiplier(text) {
  return text.replace(/\+(?=\d+(?:\.\d+)?\s*倍)/g, '').replace(/×\s*/g, 'x ');
}

// 道具描述里的参数统一高亮，卡片、指南共用同一份文案。
function statText(text) {
  return String(text)
    .replace(/x\s*(?=\d)/g, '×')
    .replace(/([+×]?\d+(?:\.\d+)?\s*(?:底分|倍|金币|张))/g, '<strong class="mahjong-param">$1</strong>');
}

function familyLabel(family) {
  return `${family === '川麻胡牌' ? '胡牌' : family}类`;
}

// 增益页顶部的总览：只汇总每手都会吃到的底分、加倍和乘倍。
// 按牌型、留牌或点化触发的条件加成不在这里假装成常驻数值。
function fixedBonusTotals(game) {
  const kits = game.jokers ?? [];
  const growth = game.jokerGrowth ?? {};
  const rules = game.rulesVersion ?? CURRENT_RULES;
  let chips = (game.roundQuicksandChips ?? 0) + (game.roundWealthChips ?? 0);
  let addMult = 0;
  let xMult = 1;
  if (kits.includes('grandmaster')) {
    chips += 40;
    xMult *= 1.8;
  }
  if (kits.includes('wealthChips') && game.gold > 0) chips += game.gold * 5;
  // 旧牌局的守财猫锦囊按出牌前金币给底分；新规则已改成过关时结算的牌灵。
  if (kits.includes('hoarder') && rules < PLAY_REWARDS_RULES && game.gold >= 2) {
    chips += Math.min(90, Math.floor(game.gold / 2) * 6);
  }
  if (kits.includes('scrap')) chips += (growth.scrap ?? 0) * 15;
  if (kits.includes('cutSuit')) addMult += 2 * Math.floor((game.removedCount ?? 0) / 6);
  if (kits.includes('drunkenPairs')) chips += (growth.drunkenPairs ?? 0) * growthChipsPerTrigger('drunkenPairs', rules);
  if (kits.includes('blankVerse')) chips += (growth.blankVerse ?? 0) * growthChipsPerTrigger('blankVerse', rules);
  if (kits.includes('jadeCraft')) chips += (growth.jadeCraft ?? 0) * growthChipsPerTrigger('jadeCraft', rules);
  if (kits.includes('bloom')) xMult *= bloomMultiplier(growth.bloom, rules);
  if (kits.includes('earlyFinish')) addMult += (growth.earlyFinish ?? 0) * 0.5;
  // 茶馆老客的连势在规则 31 之后已随旧机制停用，只在续局里显示。
  if (kits.includes('tea') && rules < 31) addMult += (growth.tea ?? 0) * 1.5;
  if (kits.includes('discardMomentum')) addMult += growth.discardMomentum ?? 0;
  if (kits.includes('lastResort')) xMult *= lastResortFactor(rules) ** (growth.lastResort ?? 0);
  const wealthLevel = game.levels?.[WEALTH_BOOK.id];
  if (wealthLevel) {
    const book = wealthBookEffects(wealthLevel, game.gold, rules);
    addMult += book.mult;
    xMult *= book.factor;
  }
  return { chips: Math.round(chips), addMult, xMult };
}

function jokerGrowthText(id, growth, rulesVersion) {
  if (id === 'tea') return `连势 ${growth} 次 · ${growth * 1.5} 倍`;
  if (id === 'bloom') return `后续出牌 ×${bloomMultiplier(growth, rulesVersion)} 倍`;
  if (id === 'scrap') return `成长 ${growth} 次 · ${growth * 15} 底分`;
  if (id === 'drunkenPairs') return `已打出 ${growth} 对 · 后续出牌 +${growth * growthChipsPerTrigger(id, rulesVersion)} 底分`;
  if (id === 'blankVerse' || id === 'jadeCraft') return `本局永久 +${growth * growthChipsPerTrigger(id, rulesVersion)} 底分`;
  if (id === 'earlyFinish') return `本局永久 +${growth * 0.5} 倍`;
  if (id === 'lastResort') return `触发 ${growth} 次 · 本局永久 ×${Number((lastResortFactor(rulesVersion) ** growth).toFixed(3))} 倍`;
  if (id === 'selfDrawBloom') return `已自摸 ${growth} 次 · 下次自摸 ×${SELF_DRAW_MULTIPLIER + growth + 1}`;
  if (id === 'discardMomentum') return `本关后续出牌 +${growth} 倍`;
  if (id === 'threeSuitDiscard') return growth ? '下一手 +4 倍' : '';
  if (id === 'pairKing') return `本关已累计 +${growth} 底分 · 下手对子继续累加`;
  if (id === 'straightRun') return `连顺 ${growth} 手 · 当前 ×${Number((straightRunFactor(rulesVersion) ** growth).toFixed(2))} 倍`;
  return '';
}

function tarotTriggerTag(tarot, kind, boss, rulesVersion) {
  if (tarot.trigger === 'quicksand') return `弃+${quicksandChipsFor(kind, boss)}底`;
  if (tarot.trigger === 'dustSeal') return `留+${tarot.chips}底`;
  if (tarot.trigger === 'yearKeeper') return `留+${tarotGoldFor(tarot.id, rulesVersion)}积`;
  if (tarot.trigger === 'fullRefill') return '补至14张';
  return tarot.trigger === 'gold' ? `+${tarotGoldFor(tarot.id, rulesVersion)}积` : '复制';
}

function tileChoiceLabel(tile, rulesVersion) {
  const chips = diamondChipsFor(tile, rulesVersion);
  return [tileName(tile.kind), ENHANCEMENTS[tile.enhance]?.tag, chips && `+${chips}底`,
    tile.tempJade && '临时翠', tile.tempRuby && '临时朱'].filter(Boolean).join(' · ');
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
  const name = meld.huTier ? `${meld.huTier} · ${meld.name}` : meld.name;
  return `自摸 ×${meld.selfDrawMultiplier ?? SELF_DRAW_MULTIPLIER} · ${name} · ${meld.score} 分（奖励 +${meld.selfDrawBonus} 分）`;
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

function bindEyeRest(tableDialog, find) {
  const dialog = find('eye-rest');
  const timer = find('eye-rest-timer');
  const close = find('eye-rest-close');
  const status = find('eye-rest-status');
  let record = { games: [], reminders: [], until: 0 };
  let tick;

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(EYE_REST_KEY));
      if (Array.isArray(saved?.games) && Array.isArray(saved?.reminders) && Number.isFinite(saved?.until)) record = saved;
    } catch {
      // 存储不可用时，本页仍可累计完局和执行倒计时。
    }
    return record;
  }

  function sync() {
    clearTimeout(tick);
    const remaining = read().until - Date.now();
    if (!tableDialog.open || (remaining <= 0 && !dialog.open)) return;

    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    timer.textContent = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
    const locked = remaining > 0;
    if (close.disabled !== locked) {
      close.disabled = locked;
      close.textContent = locked ? '倒计时结束后可关闭' : '继续打牌';
      status.textContent = locked ? '' : '休息结束，可以关闭提醒。';
    }
    if (!dialog.open) dialog.showModal();
    if (locked) tick = setTimeout(sync, remaining % 1000 || 1000);
  }

  function countGame(id) {
    const now = Date.now();
    const cutoff = now - EYE_REST_WINDOW;
    const { games, reminders, until } = read();
    const recentGames = games.filter(game => game.at >= cutoff);
    if (recentGames.some(game => game.id === id)) return;
    recentGames.push({ id, at: now });
    const recentReminders = reminders.filter(reminder => reminder.at >= cutoff);
    const count = recentGames.length;
    const milestone = count >= 20 ? Math.floor(count / 10) * 10 : count >= 11 ? 11 : 0;
    // 旧牌局移出窗口时，避免刚提示过的档位又触发一次。
    const shouldRemind = milestone > 0 && recentReminders.every(reminder => reminder.milestone < milestone);
    if (shouldRemind) recentReminders.push({ milestone, at: now });
    record = { games: recentGames, reminders: recentReminders, until: shouldRemind ? now + EYE_REST_DURATION : until };
    try {
      localStorage.setItem(EYE_REST_KEY, JSON.stringify(record));
    } catch {
      // 当前页面继续使用内存中的完局记录。
    }
  }

  close.addEventListener('click', () => {
    if (read().until <= Date.now()) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (read().until > Date.now()) event.preventDefault();
  });
  tableDialog.addEventListener('close', () => {
    clearTimeout(tick);
    if (dialog.open) dialog.close();
  });
  window.addEventListener('storage', event => {
    if (event.key === EYE_REST_KEY) sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });
  return { countGame, sync };
}

export function mountMahjong(dialog, { free = false, showRanking = true, showRankingDetails = true, showFinishDialog = true,
  gardenPeriod, syncWallet, openShop, onToggle, onRunChange, onPlay } = {}) {
  const storageKey = key => free ? `majiang:${key}` : key;
  const find = name => dialog.querySelector(`#mahjong-${name}`);
  const eyeRest = bindEyeRest(dialog, find);
  const body = dialog.querySelector('.mahjong-body');
  const hand = find('hand');
  const playActions = find('play-actions');
  const table = find('table');
  const shop = find('shop');
  const confirmation = find('confirm');
  const status = find('status');
  const retry = find('retry');
  const closeButton = dialog.querySelector('#close-mahjong');
  const settings = find('settings');
  const settingsOpen = find('settings-open');
  const guideDialog = find('guide-dialog');
  const exampleDialog = find('example-dialog');
  const exampleTitle = find('example-title');
  const exampleTiles = find('example-tiles');
  const exampleDescription = find('example-description');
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
  const messageLimit = showRanking && showRankingDetails
    ? bindCharacterLimit(finishInput, find('finish-count'), 12, () => {
      finishSave.disabled = finishInput.readOnly || !finishInput.value.trim();
    })
    : null;
  if (!showRanking) {
    rankingOpenButton.remove();
    rankingDialog.remove();
  }
  if (!messageLimit) {
    finishSave.remove();
    finishForm.replaceWith(finishClose.parentElement);
  }
  const jokerDialog = find('joker-dialog');
  find('bonus-totals').replaceChildren(
    tableStat('固定底分', '+0', 'gold'),
    tableStat('加倍', '+0'),
    tableStat('乘倍', '×1'),
  );
  const jokerOpenButton = find('joker-open');
  const jokerCloseButton = find('joker-close');
  const buyTicketButton = find('buy-ticket');
  buyTicketButton.hidden = free;
  find('reward-guide').hidden = free;
  if (free) {
    closeButton.querySelector('span').textContent = '返回';
    find('title').textContent = '老四川麻将';
    find('shop').querySelector('h3').textContent = '老四川麻将小铺';
    find('finish-title').textContent = '全关通关 · 老四川麻将';
    find('final-guide').textContent = `终局达标后锁定通关。可以立即结算，也可以继续打剩余手数。追加得分计入总分${showRanking ? '和排行' : ''}。`;
  }
  const selection = new Set();
  const buttons = Object.fromEntries(
    ['start', 'draw', 'discard', 'play', 'wealth', 'hint', 'settle', 'reroll', 'next-round', 'elite'].map(action => [action, find(action)]),
  );
  let selectionTipDismissed = false;
  try { selectionTipDismissed = localStorage.getItem(SELECTION_TIP_KEY) === '1'; } catch { /* 偏好不可读时仍显示提示。 */ }
  let token;
  let state;
  let rankingRequest = 0;
  let localRun = null;
  let rejectedRun = null;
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
  const appearanceOptions = [...settings.querySelectorAll('input[name="mahjong-appearance"]')];
  const systemAppearance = gardenPeriod === undefined ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const root = document.documentElement;
  const standalone = root.classList.contains('mahjong-launch');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let appearance = 'system';
  let porcelainSound;

  function paintFace(face, kind) {
    face.dataset.motif = kind;
    face.innerHTML = mahjongTileSvg(kind, dialog.dataset.appearance);
  }

  function tileTriggers(game, kind) {
    return Object.keys(game.tarotTriggers ?? {})
      .filter(id => TAROTS[id]?.trigger && game.tarotTriggers[id].includes(kind));
  }

  function paintTile(tile, entry, triggers) {
    const glass = tileGlassFor(entry, triggers);
    if (glass) tile.dataset.glass = glass;
    else if (tile.classList.contains('mahjong-tile')) {
      const surface = make('span', '', 'mahjong-tile-surface');
      surface.setAttribute('aria-hidden', 'true');
      tile.prepend(surface);
    }
    const face = make('span', '', 'mahjong-tile-face');
    paintFace(face, entry.kind);
    tile.append(face);
    if (triggers.includes('yearKeeper')) {
      tile.dataset.yearKeeper = 'true';
      const stamp = make('span', '岁', 'mahjong-year-keeper-stamp');
      stamp.setAttribute('aria-hidden', 'true');
      tile.append(stamp);
    }
  }

  function paintAppearanceSample() {
    const kinds = dialog.hasAttribute('data-lamp-scene') ? [19, 4, 14]
      : dialog.dataset.appearance === 'celadon' ? [3, 9, 18] : [1, 2];
    find('appearance-tiles').replaceChildren(...kinds.map(kind => {
      const tile = make('span', '', 'mahjong-tile-face');
      paintFace(tile, kind);
      return tile;
    }));
  }

  // Safari 的工具栏和页面边缘都取当前主题底色，退出牌桌时恢复后院当前时段的颜色。
  function syncBrowserTheme() {
    const surface = dialog.open ? dialog : root;
    const style = getComputedStyle(surface);
    const color = style.getPropertyValue('--ui-bg').trim();
    if (dialog.open) {
      root.style.setProperty('--mahjong-browser-bg', color);
      root.style.setProperty('--mahjong-browser-scheme', style.colorScheme);
    } else {
      root.style.removeProperty('--mahjong-browser-bg');
      root.style.removeProperty('--mahjong-browser-scheme');
    }
    if (themeColor && color) themeColor.content = color;
  }

  // 樱花图集只用于牌框，牌面与其他主题共用矢量图案。
  let sakuraAtlas;
  function loadSakuraAtlas() {
    if (sakuraAtlas) return;
    sakuraAtlas = new Image();
    sakuraAtlas.onload = () => {
      dialog.style.setProperty('--sakura-atlas', `url("${sakuraAtlas.src}")`);
      dialog.dataset.sakuraReady = '';
    };
    sakuraAtlas.onerror = () => { sakuraAtlas = null; };
    sakuraAtlas.src = new URL('./mahjong-sakura-atlas.webp?v=1.0.0', import.meta.url).href;
  }

  // 末排居中、横屏换行都会改变受光位置。先读完整排的落点，再一次写回亮度。
  function lightHand() {
    if (!dialog.open || !dialog.hasAttribute('data-lamp-scene')) return;
    const width = hand.clientWidth;
    if (!width) return;
    const tiles = [...hand.children];
    const positions = tiles.map(tile => (tile.offsetLeft + tile.offsetWidth / 2) / width);
    tiles.forEach((tile, index) => {
      tile.style.setProperty('--lamp-light', (.1 + .9 * positions[index] ** 1.2).toFixed(2));
    });
  }

  // 暖灯的场景、图集和专属排版仅在首次选用时加载。
  let lampSheet;
  let lampObserver;
  function loadLampSheet() {
    if (lampSheet) return;
    lampSheet = document.createElement('link');
    lampSheet.rel = 'stylesheet';
    lampSheet.href = new URL('./mahjong-winter-lamp.css?v=1.1.3', import.meta.url).href;
    lampSheet.onload = () => {
      if (dialog.hasAttribute('data-lamp-scene') && (standalone || dialog.open)) syncBrowserTheme();
    };
    lampSheet.onerror = () => {
      lampSheet.remove();
      lampSheet = null;
      if (dialog.hasAttribute('data-lamp-scene')) applyAppearance('dark');
    };
    document.head.append(lampSheet);
  }

  function applyAppearance(preference) {
    const option = appearanceOptions.find(input => input.value === preference) ?? appearanceOptions[0];
    appearance = option.value;
    option.checked = true;
    const useDark = systemAppearance?.matches ?? (gardenPeriod === 'night');
    const resolved = appearance === 'system' ? (useDark ? 'dark' : 'light') : appearance;
    const wasCeladon = dialog.dataset.appearance === 'celadon';
    const wasLamp = dialog.dataset.appearance === 'winter-lamp';
    dialog.dataset.appearance = resolved;
    if (wasCeladon !== (resolved === 'celadon')) porcelainSound?.stop();
    if (resolved === 'sakura') loadSakuraAtlas();
    const lamp = resolved === 'winter-lamp';
    const snowGlass = resolved === 'snow-glass';
    dialog.toggleAttribute('data-lamp-scene', lamp || snowGlass);
    if (wasLamp !== lamp) {
      for (const face of dialog.querySelectorAll('.mahjong-tile-face[data-motif]')) {
        paintFace(face, Number(face.dataset.motif));
      }
    }
    if (lamp || snowGlass) {
      loadLampSheet();
      lampObserver ??= new ResizeObserver(lightHand);
      lampObserver.observe(hand);
    } else {
      lampObserver?.disconnect();
    }
    // 只有冬夜暖灯把摸打放在手牌旁，切回其他主题时恢复默认顺序。
    const peek = find('peek-draw');
    if (lamp) dialog.querySelector('.mahjong-hand-head').append(peek);
    else if (peek.nextElementSibling !== buttons.hint) buttons.hint.before(peek);
    paintAppearanceSample();
    dialog.toggleAttribute('data-framed', resolved === 'sakura' || resolved === 'blue-gold');
    dialog.toggleAttribute('data-docked', lamp || snowGlass || resolved === 'celadon');
    if (standalone) root.dataset.appearance = resolved;
    if (standalone || dialog.open) syncBrowserTheme();
    if (dialog.open) placeSelectionActions(find('selection-actions'));
    requestAnimationFrame(positionRecommendedMenu);
  }

  try { appearance = localStorage.getItem(APPEARANCE_KEY); } catch { /* 储存不可用时仍可切换。 */ }
  applyAppearance(appearance);
  const onSystemAppearance = () => { if (appearance === 'system') applyAppearance(appearance); };
  if (systemAppearance?.addEventListener) systemAppearance.addEventListener('change', onSystemAppearance);
  else systemAppearance?.addListener(onSystemAppearance);
  for (const option of appearanceOptions) {
    option.addEventListener('change', () => {
      if (!option.checked) return;
      applyAppearance(option.value);
      if (appearance === 'celadon') playSound('enter');
      try { localStorage.setItem(APPEARANCE_KEY, appearance); } catch { /* 仅保留本次设置。 */ }
    });
  }
  const soundButton = find('sound');
  let soundEnabled = true;
  let audioContext;
  try { soundEnabled = localStorage.getItem('mahjong-sound:v1') !== 'off'; } catch { /* 本次页面内仍可切换声音。 */ }

  function renderSound() {
    soundButton.setAttribute('aria-checked', String(soundEnabled));
  }

  function playSound(action) {
    if (!soundEnabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext ??= new Audio();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      if (dialog.dataset.appearance === 'celadon') {
        porcelainSound ??= createPorcelainSound(audioContext);
        porcelainSound.play(action, selection.size);
        return;
      }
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
    else porcelainSound?.stop();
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
      if (feedback.huGold) entries.push({ kind: 'gold', label: '胡牌金币', amount: feedback.huGold, anchor: goldAnchor });
      if (feedback.meldGold) entries.push({ kind: 'gold', label: '牌型金币', amount: feedback.meldGold, anchor: goldAnchor });
      if (feedback.jokerGold) entries.push({ kind: 'gold', label: '增益金币', amount: feedback.jokerGold, anchor: goldAnchor });
      if (feedback.hoarderGold) entries.push({ kind: 'gold', label: '守财猫', amount: feedback.hoarderGold, anchor: goldAnchor });
      if (feedback.wealthGold) entries.push({ kind: 'gold', label: '八方来财', amount: feedback.wealthGold, anchor: goldAnchor });
      if (feedback.wealthBookGold) entries.push({ kind: 'gold', label: '聚财牌谱', amount: feedback.wealthBookGold, anchor: goldAnchor });
      if (feedback.fewerDiscardsGold) entries.push({ kind: 'gold', label: '惜换生财', amount: feedback.fewerDiscardsGold, anchor: goldAnchor });
      if (feedback.siphonGold) entries.push({ kind: 'gold', label: '吸金符', amount: feedback.siphonGold, anchor: goldAnchor });
      if (feedback.roundGold) entries.push({ kind: 'gold', label: '过关金币', amount: feedback.roundGold, anchor: goldAnchor });
      if (feedback.yearKeeperGold) entries.push({ kind: 'gold', label: '守岁符', amount: feedback.yearKeeperGold, anchor: goldAnchor });
      if (feedback.refundGold) entries.push({ kind: 'gold', label: '返还金币', amount: feedback.refundGold, anchor: goldAnchor });
    } else if (goldChange > 0) {
      entries.push({ kind: 'gold', label: '获得金币', amount: goldChange, anchor: goldAnchor });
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
      // 2s 动画 + 最多 400ms 的错峰延迟，留一点余量再摘掉节点。
      setTimeout(() => popup.remove(), 2600);
      announcement.push(`${entry.label}增加 ${amount}`);
    }
    find('gain-status').textContent = announcement.join('，');
  }

  function spawnFireworkBurst(layer, xPct, yPct, count, delayMs, soft = false) {
    const colors = soft
      ? ['#ffe484', '#9ee8ff', '#ffffff', '#ffd070']
      : ['#ffd859', '#ff647c', '#5ce6b4', '#72d6ff', '#ff9f5a', '#e4b8ff'];
    const burst = make('div', '', soft ? 'mahjong-firework is-soft' : 'mahjong-firework');
    burst.style.left = `${xPct}%`;
    burst.style.top = `${yPct}%`;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (i % 2 ? 0.12 : -0.08);
      const distance = (soft ? 38 : 66) + (i % 4) * (soft ? 10 : 20);
      const spark = make('span', '', 'mahjong-spark');
      spark.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      spark.style.setProperty('--dy', `${(Math.sin(angle) * distance).toFixed(1)}px`);
      spark.style.setProperty('--spark-color', colors[i % colors.length]);
      spark.style.setProperty('--spark-delay', `${delayMs + (i % 3) * 24}ms`);
      burst.append(spark);
    }
    layer.append(burst);
    setTimeout(() => burst.remove(), delayMs + (soft ? 900 : 1300));
  }

  function playPlayEffect(lastPlay) {
    if (!lastPlay || !dialog.open || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const layer = find('feedback-layer');
    const scoreText = `+${Number(lastPlay.score ?? 0).toLocaleString('zh-CN')}`;
    if (lastPlay.huTier) {
      const tagText = `${lastPlay.selfDrawBonus !== undefined ? '自摸胡牌' : '胡牌'} · ${lastPlay.huTier}`;
      const banner = make('div', '', 'mahjong-hu-banner');
      banner.append(
        make('span', tagText, 'mahjong-hu-tag'),
        make('strong', lastPlay.name, 'mahjong-hu-name'),
        make('span', `${scoreText} 分${lastPlay.selfDrawBonus !== undefined ? ` · 自摸 ×${lastPlay.selfDrawMultiplier ?? SELF_DRAW_MULTIPLIER}` : ''}`, 'mahjong-hu-score'),
      );
      layer.append(banner);
      setTimeout(() => banner.remove(), 2200);
      spawnFireworkBurst(layer, 24, 29, 16, 0);
      spawnFireworkBurst(layer, 76, 27, 16, 130);
      spawnFireworkBurst(layer, 50, 19, 20, 260);
      spawnFireworkBurst(layer, 36, 44, 14, 410);
      return;
    }
    const banner = make('div', '', 'mahjong-play-banner');
    banner.append(make('strong', lastPlay.name), make('span', scoreText, 'mahjong-play-score'));
    if (lastPlay.chain) banner.append(make('em', '连势', 'mahjong-play-chain'));
    layer.append(banner);
    setTimeout(() => banner.remove(), 1150);
    spawnFireworkBurst(layer, 50, 52, 10, 0, true);
  }

  const exampleTextPattern = new RegExp(`(${exampleTerms})`, 'g');

  function exampleButton(label, id, { count, suit } = {}) {
    const button = make('button', label, 'mahjong-example-link');
    button.type = 'button';
    button.dataset.example = id;
    if (count) button.dataset.count = count;
    if (suit != null) button.dataset.suit = suit;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', exampleDialog.id);
    button.setAttribute('aria-label', `查看${count ? `${count} 张` : ''}${label}示例`);
    return button;
  }

  function renderExampleText(node, text, { highlight = false, suit } = {}) {
    node.replaceChildren(...text.split(exampleTextPattern).map((part, index) => {
      if (index % 2) return exampleButton(part, exampleIdFor(part), { suit });
      if (!highlight) return part;
      const segment = make('span');
      segment.innerHTML = statText(part);
      return segment;
    }));
    return node;
  }

  function jokerName(tag, joker) {
    const node = make(tag);
    const id = exampleIdFor(joker.name);
    node.append(id ? exampleButton(joker.name, id) : joker.name);
    return node;
  }

  for (const paragraph of guideDialog.querySelectorAll('[data-example-text]')) {
    renderExampleText(paragraph, paragraph.textContent);
  }

  function renderGuide(game) {
    const levels = game?.levels ?? {};
    const fourCardShop = (game?.rulesVersion ?? CURRENT_RULES) >= FOUR_CARD_SHOP_RULES;
    find('guide-small-pairs').hidden = game?.rulesVersion < 31;
    renderExampleText(find('guide-hu-tiers'), Object.entries(HU_TIERS).map(([count, tier]) =>
      `${count} 张${tier.name}加 ${tier.chips} 底分、${tier.mult} 倍，奖励 ${tier.gold} 金币`).join('。') + '。');
    const drawCostCap = extraDrawCost(Infinity, null, game?.rulesVersion);
    find('draw-guide').textContent = `每关加摸从 1 金币起，每次加 1 金币，最高 ${drawCostCap} 金币。摸到第 14 张后，可用新牌胡牌或打一张。摸打消耗 1 次换牌机会。`;
    const drawGrowth = itemAvailableInRules(JOKERS.selfDrawBloom, game?.rulesVersion)
      ? '持有「妙手生花」时，首次自摸 ×3，以后每次自摸再加 1 倍，跨关保留。' : '';
    renderExampleText(find('self-draw-guide'), `从第一关起，用摸打或加摸新摸到的牌完成胡牌，即为自摸，五张小胡也可触发。每关一次，基础得分 ×${SELF_DRAW_MULTIPLIER}。${drawGrowth}普通换牌和出牌补手会结束当前自摸机会。`);
    const planetShelf = fourCardShop ? `每轮上架 ${SHOP_CARD_COUNT} 本。` : '';
    renderExampleText(find('guide-planet-cost'), `过关后可在小铺花 ${PLANET_COST} 金币研读一本。${planetShelf}${game?.rulesVersion < 31 ? '短手按牌型升级，胡牌按平胡系、七对系、大番胡系升级。' : (game?.rulesVersion ?? CURRENT_RULES) >= BIG_PAIRS_PLANET_RULES
        ? '对子、两对、三对和四对共用对子牌谱；五对、六对和七对系列共用大对牌谱，其余胡牌按张数使用小胡、大胡或超级胡牌谱。'
        : '对子、两对、三对和四对共用对子牌谱；胡牌按张数使用小胡、大胡或超级胡牌谱。'}第四关精英桌考「熟张」，过关可自选一本牌谱，并随机指定一种牌点化为翡翠。`);
    const wealthJoker = jokerFor('wealthConvert', game?.rulesVersion);
    const hasWealthJoker = itemAvailableInRules(wealthJoker, game?.rulesVersion);
    const wealthGuide = find('guide-wealth');
    wealthGuide.hidden = !hasWealthJoker && game?.rulesVersion < WEALTH_CONVERSION_RULES;
    wealthGuide.textContent = hasWealthJoker
      ? `稀有锦囊「${wealthJoker.name}」售价 ${wealthJoker.cost} 金币。${wealthJoker.description}`
      : `研读聚财牌谱后，${wealthJoker.description}`;
    const jokerShelf = fourCardShop ? `小铺每轮上架 ${SHOP_CARD_COUNT} 个。` : '';
    find('guide-joker-limit').textContent = `${jokerShelf}锦囊属于增益，最多持有 ${MAX_KITS} 个。收下后在本局常驻，每次出牌都会检查触发条件。`;
    find('guide-mult-order').textContent = game?.rulesVersion === 29
      ? '本局锦囊按栏内顺序结算。' : '倍率加成先相加，再计算倍率乘数。';
    const guideMelds = MELDS.filter(meld => game?.rulesVersion < 31
      ? !['threePair', 'fourPair', 'fivePairsHu', 'sixPairsHu'].includes(meld.id) : !['house', 'pureHouse'].includes(meld.id)).flatMap(({ id, name, family, description, levelChips, levelMult }) => {
      const current = !(game?.rulesVersion < 31);
      const sevenOnly = ['sevenPairs', 'longQiDui', 'qingQiDui', 'jiangQiDui', 'qingLongQiDui'].includes(id);
      const counts = current && family === '川麻胡牌'
        ? id === 'fivePairsHu' ? [10] : id === 'sixPairsHu' ? [12] : sevenOnly ? [14] : [8, 11, 14]
        : [undefined];
      return counts.flatMap(count => {
        const stats = meldStats(id, levels, count, game?.rulesVersion);
        const category = count ? `${planetName(planetIdFor(id, game?.rulesVersion, count))} · ` : '';
        const bigPairs = count && planetIdFor(id, game?.rulesVersion, count) === 'bigPairsBook';
        const term = make('dt');
        term.append(category, exampleButton(name, id, { count }), ` · ${stats.level}阶`);
        term.dataset.guideGroup = String(!count ? 0 : bigPairs ? 4 : count === 14 ? 3 : count === 11 || count === 12 ? 2 : 1);
        const gold = meldGoldFor(id, game?.rulesVersion, stats.level);
        const reward = gold ? ` · 奖励 ${gold} 金币` : '';
        term.append(make('small', `${familyLabel(family)} · ${description}${reward}`));
        const value = make('dd', `${stats.chips} 底分 x ${stats.mult} 倍`);
        value.append(make('small', `每阶 +${levelChips} 底分、${levelMult} 倍`));
        return [[term, value]];
      });
    });
    guideMelds.sort((a, b) => Number(a[0].dataset.guideGroup) - Number(b[0].dataset.guideGroup));
    find('melds').replaceChildren(...guideMelds.flat());
    find('guide-jokers').replaceChildren(...Object.keys(JOKERS)
      .map(id => jokerFor(id, game?.rulesVersion))
      .filter(joker => itemAvailableInRules(joker, game?.rulesVersion)
        && (!['wildcard', 'tea', 'chainMaster', 'flexSevenPairs'].includes(joker.id) || game?.rulesVersion < 31)
        && (!['pairKing', 'untouched'].includes(joker.id) || !game || game.rulesVersion >= 31)).flatMap(joker => {
      const term = jokerName('dt', joker);
      term.append(make('small', `${joker.cost} 金币`));
      return [term, renderExampleText(make('dd'), joker.description, { highlight: true })];
    }));
    find('guide-props').replaceChildren(...Object.values(PROPS)
      .filter(prop => itemAvailableInRules(prop, game?.rulesVersion))
      .flatMap(prop => {
        const term = make('dt', prop.name);
        const cap = propCapFor(prop, game?.rulesVersion);
        term.append(make('small', `${propCostFor(prop, game?.rulesVersion)} 金币 · 持有上限 ${cap} 张`));
        const description = propDescription(prop, game?.rulesVersion);
        const effect = ['discardBoost', 'discardRebate', 'carryDiscards', 'matchingDraw', 'freeReroll', 'sealDiscard'].includes(prop.id)
          ? '' : propEffectText(prop.id, cap, game?.rulesVersion);
        return [term, renderExampleText(make('dd'), effect ? `${description} 买满后${effect}。` : description)];
      }));
    const shelfHint = (game?.rulesVersion ?? CURRENT_RULES) >= PROP_SHELF_RULES
      ? `每次最多上架 ${PROP_SHELF_SIZE} 种，购买后可刷新补货。` : '';
    const purchaseHint = (game?.rulesVersion ?? CURRENT_RULES) >= SINGLE_PROP_PURCHASE_RULES
      ? '每局每种限买 1 件，买过后本局不再上架。'
      : '每次上架每种限买 1 件，备满后不再上架。';
    find('guide-prop-limit').textContent = `牌灵买下后在本局常驻。${purchaseHint}${shelfHint}`;
  }

  function readRun() {
    try {
      const run = JSON.parse(localStorage.getItem(storageKey(RUN_KEY)));
      if (!run || isSupportedRulesVersion(run.rulesVersion)) return run;
      localStorage.removeItem(storageKey(RUN_KEY));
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
      if (!operation || isSupportedRulesVersion(operation.rulesVersion)) return operation;
      sessionStorage.removeItem(storageKey(PENDING_KEY));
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
      buttons[action]?.focus({ preventScroll: true });
    }
  }

  function renderFormula(meld, selectedCount, game, context, sameSuit, playedCount, playGold) {
    const formula = find('formula');
    const breakdown = find('breakdown');
    const triggers = find('triggers');
    breakdown.hidden = !meld;
    if (meld) {
      const selfDraw = meld.selfDrawBonus !== undefined;
      const handType = meld.huTier ?? (meld.family !== '川麻胡牌' ? '短手' : playedCount === 5 ? '小胡' : '胡牌');
      const kept = selectedCount - playedCount;
      const handLabel = `${playedCount} 张${handType}${kept ? ` · ${kept} 张留手` : ''}`;
      const summary = make('div', '', 'mahjong-preview-summary');
      const handInfo = make('div');
      handInfo.append(make('small', handLabel), make('strong', `${meld.name} ${meld.level}阶`, 'mahjong-meld-tag'));
      const chips = make('span', `底分 ${meld.chips}`, 'mahjong-chip-box');
      const times = make('span', '×', 'mahjong-op');
      const displayMultiplier = Number(meld.actualMultiplier.toFixed(3));
      const mult = make('span', `${displayMultiplier === meld.actualMultiplier ? '' : '约 '}${displayMultiplier} 倍`, 'mahjong-mult-box');
      const target = game.target ?? BLINDS[game.round].target;
      const remaining = Math.max(0, target - game.roundPoints - meld.score);
      const resultText = game.cleared === game.totalRounds ? '已通关' : remaining ? `还差 ${remaining}` : '可过关';
      const scoreInfo = make('div', '', 'mahjong-preview-score');
      scoreInfo.append(make('strong', `${meld.score} 分`, 'mahjong-total-box'), make('small', resultText));
      if (playGold) scoreInfo.append(make('strong', `出牌金币 +${playGold}`, 'mahjong-preview-reward'));
      summary.append(handInfo, scoreInfo);
      const adjustment = meld.repeatFactor === 0.8 ? [make('span', '× 0.8', 'mahjong-op')] : [];
      if (selfDraw) adjustment.push(make('span', '× ' + meld.selfDrawMultiplier, 'mahjong-op'));
      const calculation = make('div', '', 'mahjong-preview-calculation');
      calculation.append(chips, times, mult, ...adjustment);
      if (selfDraw) calculation.append(make('strong', `自摸 +${meld.selfDrawBonus} 分`, 'mahjong-self-draw-preview'));
      const recommended = lastHintIds.length === selection.size && lastHintIds.length > 0
        && lastHintIds.every(id => selection.has(id));
      const crystal = make('div', '', 'mahjong-crystal-formula');
      const crystalHead = make('div', '', 'mahjong-crystal-formula-head');
      const heading = make('strong', '本手牌计分');
      if (recommended) heading.append(make('small', meld.family === '川麻胡牌' ? '（推荐胡牌）' : '（推荐出牌）'));
      const crystalScore = make('div', '', 'mahjong-crystal-formula-score');
      crystalScore.append(make('span', '预计得分'), make('strong', meld.score.toLocaleString('zh-CN')),
        make('span', '分'), make('small', resultText));
      crystalHead.append(heading, crystalScore);
      const crystalRows = make('dl', '', 'mahjong-crystal-formula-rows');
      const multiplierText = `${displayMultiplier === meld.actualMultiplier ? '' : '约 '}${displayMultiplier} 倍`
        + (meld.repeatFactor === 0.8 ? ' · 熟张 ×0.8' : '')
        + (selfDraw ? ` · 自摸 ×${meld.selfDrawMultiplier}` : '');
      const rewards = [selfDraw && `自摸 +${meld.selfDrawBonus} 分`].filter(Boolean);
      for (const [label, value] of [
        ['牌型', `${meld.name} · ${meld.level} 阶${rewards.length ? ` · ${rewards.join(' · ')}` : ''}`],
        ['底分', String(meld.chips)],
        ['倍率', multiplierText],
      ]) {
        crystalRows.append(make('dt', label), make('dd', value));
      }
      crystal.append(crystalHead);
      if (playGold) crystal.append(make('strong', `出牌金币 +${playGold}`, 'mahjong-preview-reward'));
      crystal.append(crystalRows);
      formula.replaceChildren(summary, calculation, crystal);
      const chipDetail = `底分：${formatMultiplier(meld.chipParts.join(' + '))} = ${meld.chips}`;
      const multSteps = meld.multParts.map((part, index) => {
        if (!index) return part;
        const position = part.lastIndexOf('(');
        const name = part.slice(0, position);
        const effect = formatMultiplier(part.slice(position + 1, -1)).split(', ');
        return `${name} ${effect.join(' 然后 ')}`;
      });
      const multDetail = `倍率顺序 ${multSteps.join(' → ')}`;
      const result = selfDraw ? `自摸 ×${meld.selfDrawMultiplier}，奖励 ${meld.selfDrawBonus} 分`
        : meld.repeatFactor === 0.8 ? '熟张按八折计分后取整' : '底分乘以实际倍率后取整';
      triggers.replaceChildren(make('span', chipDetail), make('span', multDetail), make('span', result));
    } else {
      breakdown.open = false;
      const text = game.openingStep ? '先完成开局选择' : selectedCount
        ? (selectedCount >= 7 && context.huBlocked
            ? `还需清掉缺门牌（${SUITS[game.missingSuit]}）才能胡牌`
            : sameSuit ? '清一色要用同一花色凑齐面子和一对将。'
              : `已选 ${selectedCount} 张 · 还未组成有效牌型`)
        : '';
      formula.replaceChildren(...(text ? [make('span', text, 'mahjong-placeholder')] : []));
      triggers.replaceChildren();
    }
  }

  function renderRoundChoices(game, blocked) {
    const node = find('round-choices');
    node.hidden = false;
    if (game.pendingCopy) {
      const choices = game.hand.map(tile => {
        const button = choiceButton(tileChoiceLabel(tile, game.rulesVersion), () => act('copy-tile', { ids: [tile.id] }), blocked, true);
        button.dataset.copyTile = String(tile.id);
        return button;
      });
      const skip = choiceButton('不复制，直接补牌', () => act('copy-tile', { ids: [] }), blocked);
      node.replaceChildren(make('p', '复制符已触发 · 选一张手牌复制（复制后不超过 14 张）'), ...choices, skip);
      return;
    }
    if (game.pendingPick?.tiles?.length) {
      let chosen = null;
      const preview = make('p', '点一张牌，预览收下后的推荐。');
      preview.setAttribute('role', 'status');
      const confirm = choiceButton('确认收下', () => {
        if (chosen != null) act('pick-draw', { ids: [chosen] });
      }, true, true);
      const choices = game.pendingPick.tiles.map(tile => {
        const price = tile.drawCost == null ? '' : ` · ${tile.drawCost} 金币`;
        const label = tileChoiceLabel(tile, game.rulesVersion) + price;
        const button = choiceButton(label, () => {
          chosen = tile.id;
          choices.forEach(entry => entry.setAttribute('aria-pressed', String(entry === button)));
          confirm.textContent = `确认收下 ${tileName(tile.kind)}${price}`;
          confirm.disabled = blocked;
          // 只在副本上推演，包含相思引和满手摸牌，不改变真实牌墙或牌谱。
          const projection = JSON.parse(JSON.stringify(localRun));
          const result = moveRun(projection, { action: 'pick-draw', ids: [tile.id] });
          if (result.error) {
            preview.textContent = result.error;
            return;
          }
          let projectedHand = projection.pendingDraw ? [...projection.hand, projection.pendingDraw] : projection.hand;
          let context = scoringContext(projection);
          const drawnIds = [projection.selfDrawTileId, ...context.selfDrawCompanionIds];
          let suggestion = bestMeldInHand(projectedHand, context, projection.pendingDraw
            ? { huOnly: true, accepts: (_, tiles) => tiles.some(entry => drawnIds.includes(entry.id)) } : {});
          let prefix = '';
          if (!suggestion && projection.pendingDraw) {
            const provisional = bestMeldInHand(projectedHand, { ...context, huOnly: false, selfDrawAvailable: false }, {
              accepts: (_, tiles) => tiles.length < projectedHand.length,
            });
            const used = new Set(provisional?.tiles.map(entry => entry.id) ?? []);
            const discard = projectedHand.find(entry => !used.has(entry.id));
            if (discard) {
              moveRun(projection, { action: 'finish-draw', ids: [discard.id] });
              projectedHand = projection.hand;
              context = scoringContext(projection);
              suggestion = bestMeldInHand(projectedHand, context);
              prefix = `先打出 ${tileName(discard.kind)}，`;
            }
          }
          preview.textContent = suggestion
            ? `${prefix}推荐 ${suggestion.meld.name} · ${suggestion.tiles.map(entry => tileName(entry.kind)).join('、')} · 预计 ${suggestion.meld.score} 分`
            : '收下后暂时没有可推荐的牌型。';
        }, blocked || (tile.drawCost != null && game.gold < tile.drawCost));
        button.dataset.pickTile = String(tile.id);
        button.setAttribute('aria-pressed', 'false');
        return button;
      });
      node.replaceChildren(make('p', '三选一 · 点牌预览，确认后收入手牌（其余放回牌底）'), ...choices, preview, confirm);
      return;
    }
    if (game.openingStep === 'suit') {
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
        return button;
      });
      node.replaceChildren(make('p', '选定本关要舍的一门。手里清掉这一门后才能胡牌。'), ...choices, confirmSuit);
    } else {
      node.hidden = true;
      node.replaceChildren();
    }
  }

  let pendingHuGame;
  let pendingHu;

  function findPendingHu(game) {
    if (!game?.pendingDraw) return null;
    if (pendingHuGame !== game) {
      pendingHuGame = game;
      const context = scoringContext(game);
      const drawnIds = [game.pendingDraw.id, ...context.selfDrawCompanionIds];
      pendingHu = bestMeldInHand(game.hand, context, {
        huOnly: true, accepts: (_, tiles) => tiles.some(tile => drawnIds.includes(tile.id)),
      });
    }
    return pendingHu;
  }

  function waitingForPeekDiscard() {
    const game = state?.game;
    return Boolean(game?.pendingDraw && !findPendingHu(game));
  }

  function placeSelectionActions(menu) {
    const selfDraw = menu.classList.contains('is-self-draw-ready');
    const recommended = menu.classList.contains('is-recommended');
    const useHandActions = dialog.dataset.appearance === 'blue-gold' && Boolean(state?.game?.pendingDraw);
    const floating = dialog.hasAttribute('data-framed') && !selfDraw && !useHandActions;
    menu.classList.toggle('is-floating', floating);
    const docked = dialog.hasAttribute('data-docked');
    const parent = docked || floating || recommended || selfDraw ? playActions : find('hand-actions');
    if (menu.parentElement !== parent) parent.append(menu);
  }

  function positionRecommendedMenu() {
    if (dialog.hasAttribute('data-docked')) return;
    const menu = find('selection-actions');
    if (menu.hidden || menu.parentElement !== playActions || !menu.matches('.is-recommended, .is-floating')) return;
    const actionsRect = playActions.getBoundingClientRect();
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
      top = hintRect.top - handRect.bottom >= height + 2
        ? handRect.bottom + 2
        : handRect.top - height - 6;
    }
    menu.style.left = `${left - actionsRect.left}px`;
    menu.style.top = `${Math.max(dialogRect.top, top) - actionsRect.top}px`;
  }

  function renderSelection() {
    const game = state?.game;
    const scoreGain = find('score-gain');
    if (!game || game.phase !== 'playing') {
      scoreGain.hidden = true;
      return;
    }
    const context = scoringContext(game);
    const locked = Boolean(game.openingStep);
    const singleDrawDiscard = waitingForPeekDiscard();
    const selected = game.hand.filter(entry => selection.has(entry.id));
    find('selected-count').textContent = selected.length ? `已选 ${selected.length} 张` : '';
    const drawnIds = [game.pendingDraw?.id, ...context.selfDrawCompanionIds];
    let play = locked ? null : resolvePlaySelection(selected, context);
    if (game.pendingDraw && !selected.some(tile => drawnIds.includes(tile.id))) {
      play = null;
    } else if (game.pendingDraw && (play?.meld.family !== '川麻胡牌'
      || !play.tiles.some(tile => drawnIds.includes(tile.id)))) {
      play = bestMeldInHand(selected, context, {
        huOnly: true, accepts: (_, tiles) => tiles.some(tile => drawnIds.includes(tile.id)),
      });
    }
    const meld = play?.meld;
    scoreGain.hidden = !meld;
    scoreGain.textContent = meld ? `+${meld.score.toLocaleString('zh-CN')}` : '';
    scoreGain.setAttribute('aria-label', meld ? `本手预计增加 ${meld.score.toLocaleString('zh-CN')} 分` : '');
    const isHu = meld?.family === '川麻胡牌';
    playIds = play?.tiles.map(tile => tile.id) ?? [];
    const played = new Set(playIds);
    const sameSuit = selected.length >= 8 && isSingleSuit(selected);
    const drawCost = game.nextDrawCost ?? extraDrawCost(game.roundDraws ?? 0, game.props, game.rulesVersion);
    const fullHand = game.hand.length >= HAND_LIMIT;
    const tableBlocked = !localTableReady || busy || Boolean(pending) || Boolean(confirmAction)
      || Boolean(localRun?.settledReason);
    const blocked = tableBlocked || Boolean(game.pendingCopy) || Boolean(game.pendingPick);
    for (const tile of hand.children) {
      const button = tile.querySelector('[data-tile]');
      const id = Number(button.dataset.tile);
      const isSelected = selection.has(id);
      button.setAttribute('aria-pressed', String(isSelected));
      tile.classList.toggle('is-selected', isSelected);
      tile.classList.toggle('is-hu', isHu && played.has(id));
      tile.classList.toggle('is-kept', Boolean(play && isSelected && !played.has(id)));
      button.disabled = blocked || locked;
    }
    const drawHint = find('draw-hint');
    drawHint.hidden = locked || (!game.pendingDraw && (!fullHand || !game.deckCount));
    drawHint.textContent = singleDrawDiscard ? '请选择一张牌打出。'
      : game.pendingDraw ? '选一张打出，或用新摸的牌胡牌。'
      : drawHint.hidden ? '' : '手牌已满，选 1 张打出后继续加摸。';
    find('draw-label').textContent = !game.deckCount ? '牌墙已空' : fullHand && !game.pendingDraw ? '打出所选' : '加摸';
    const drawPrice = find('draw-price');
    drawPrice.hidden = !game.deckCount || Boolean(game.pendingDraw) || fullHand;
    if (!drawPrice.hidden) drawPrice.textContent = game.nextDrawMaxCost == null
      ? `${drawCost} 金币` : `${drawCost}–${game.nextDrawMaxCost} 金币`;
    buttons.draw.disabled = blocked || locked || Boolean(game.pendingDraw) || !game.deckCount
      || (fullHand ? selected.length !== 1 : game.gold < drawCost);
    const discardLimit = discardTileLimitFor(game.props, game.discardBoostUsed ?? false);
    const canDiscardSelection = selected.length >= 1 && selected.length <= discardLimit;
    const hintCancels = lastHintIds.length && selection.size === lastHintIds.length
      && lastHintIds.every(id => selection.has(id));
    buttons.discard.hidden = locked || !canDiscardSelection || !game.discards
      || !game.deckCount || Boolean(game.pendingDraw);
    buttons.discard.disabled = blocked || buttons.discard.hidden;
    const discardLabel = selected.length > discardTileLimitFor(game.props) ? PROPS.discardBoost.name : '换牌';
    buttons.discard.textContent = canDiscardSelection ? `${discardLabel} (${selected.length})` : '换牌';
    const canFinishDraw = Boolean(game.pendingDraw) && selected.length === 1;
    buttons.play.hidden = !canFinishDraw && !meld;
    buttons.play.disabled = blocked || buttons.play.hidden;
    const selfDraw = meld?.selfDrawBonus !== undefined;
    const playGold = meld ? playRewardsFor(meld, play.tiles, game).total : 0;
    const wealthChips = play?.tiles.reduce((total, tile) => total + tileRank(tile.kind) * 2, 0) ?? 0;
    buttons.wealth.hidden = !meld || !game.discards || !hasWealthConversion(game);
    buttons.wealth.disabled = blocked || buttons.wealth.hidden || !game.discards || !game.deckCount;
    buttons.wealth.textContent = `聚财 · +${play?.tiles.length ?? 0} 金币`;
    buttons.wealth.title = `消耗 1 次换牌机会，换回同样张数的牌；本关后续每手底分 +${wealthChips}。`;
    const playLabel = playIds.length < selected.length ? `出 ${playIds.length} 张` : '出牌';
    const freeSequence = isFreeSequence(meld, game);
    buttons.play.classList.toggle('is-self-draw', selfDraw);
    buttons.play.textContent = canFinishDraw ? '打出所选' : !meld ? '出牌'
      : `${selfDraw ? '自摸' : playLabel} · ${meld.score.toLocaleString('zh-CN')} 分${playGold ? ` · +${playGold} 金币` : ''}${freeSequence ? ' · 不扣次数' : ''}`;
    const selectionActions = find('selection-actions');
    const recommended = Boolean(hintCancels && meld && !locked && !game.pendingDraw && !selfDraw);
    selectionActions.classList.toggle('is-recommended', recommended);
    selectionActions.classList.toggle('is-self-draw-ready', selfDraw);
    selectionActions.hidden = !selected.length;
    placeSelectionActions(selectionActions);
    buttons.hint.disabled = blocked || locked || singleDrawDiscard;
    find('hint-label').textContent = hintCancels ? '撤销选牌' : '推荐选牌';
    buttons.hint.setAttribute('aria-pressed', String(Boolean(hintCancels)));
    buttons.hint.title = hintCancels ? '撤销推荐选中的牌' : '自动选牌，出牌需另行确认';
    find('selection-tip').hidden = selectionTipDismissed || !selection.size || Boolean(hintCancels);
    if (rejectedRun !== localRun) buttons.settle.disabled = blocked;
    const peek = find('peek-draw');
    peek.hidden = locked || Boolean(game.pendingDraw);
    playActions.classList.toggle('has-no-peek', peek.hidden);
    peek.disabled = blocked || peek.hidden || !game.discards || !game.deckCount;
    renderFormula(meld, selected.length, game, context, sameSuit, playIds.length, playGold);
    renderRoundChoices(game, tableBlocked);

    find('preview').hidden = !locked && !selected.length;
    // 预览和选项会改变牌桌高度，等它们更新后再定位，避免弹窗压住手牌。
    positionRecommendedMenu();
    requestAnimationFrame(positionRecommendedMenu);
  }

  function renderHand(game) {
    resetDrag();
    const focusedTile = document.activeElement?.dataset.tile;
    const recent = new Set(game.recentIds ?? []);
    // 渲染会随选牌反复重画，只有新一次摸打才让新牌重新入场。
    const drawnKey = [game.id, game.version, ...recent].join(':');
    const animateDraw = drawnKey !== lastDrawnKey;
    lastDrawnKey = drawnKey;
    const { selfDrawAvailable, selfDrawTileId, selfDrawCompanionIds } = scoringContext(game);
    const selfDrawMultiplier = selfDrawMultiplierFor(game);
    const sorted = [...game.hand].sort((a, b) => a.kind - b.kind || a.id - b.id);
    find('hand-count').textContent = `${sorted.length} / ${HAND_LIMIT} 张`;
    const jade = enhancementFor('jade', game.rulesVersion);
    hand.replaceChildren(...sorted.map(entry => {
      const { id, kind, enhance, paid, tempRuby, tempJade } = entry;
      const suit = tileSuit(kind);
      const tile = make('div', '', 'mahjong-tile');
      const button = make('button', '', 'mahjong-tile-pick');
      button.type = 'button';
      button.dataset.tile = id;
      tile.dataset.suit = suit;
      tile.dataset.kind = kind;
      if (enhance || tempRuby || tempJade) tile.dataset.enhance = enhance ?? (tempJade ? 'jade' : 'ruby');
      const details = [];
      const effect = enhancementFor(enhance, game.rulesVersion);
      const diamondChips = diamondChipsFor(entry, game.rulesVersion);
      if (enhance === 'diamond') {
        details.push([effect.name, `此前打出 ${entry.diamondPlays ?? 0} 次，本次打出共 +${diamondChips} 底分。${tarotDescriptionFor(TAROTS.diamond, game.rulesVersion)}`]);
      } else {
        if (effect) details.push([effect.name, effect.description]);
        if (diamondChips) details.push(['钻石符', `已永久获得 +${diamondChips} 底分，更换点化后仍然保留。`]);
      }
      const triggers = tileTriggers(game, kind);
      for (const id of triggers) details.push([TAROTS[id].name, tarotDescriptionFor(TAROTS[id], game.rulesVersion)]);
      if (tempRuby) details.push(['临时朱砂', `${jokerFor('wind', game.rulesVersion).name}赋予这张牌临时朱砂。打出时倍率加 ${ENHANCEMENTS.ruby.addMult}。`]);
      if (tempJade) details.push(['临时翡翠', `玄玉手赋予这张牌临时翡翠。打出时倍率 ×${jade.multiply}。`]);
      const wild = game.jokers.includes('wildcard') && kind === game.wildKind;
      if (wild) details.push(['听用', JOKERS.wildcard.description]);
      if (paid) details.push(['手气牌', `付费加摸获得。打出时额外增加 ${PAID_TILE_CHIPS} 底分。`]);
      const isSelfDrawTile = selfDrawAvailable && (id === selfDrawTileId || selfDrawCompanionIds.includes(id));
      if (isSelfDrawTile) {
        details.push(['自摸候选', `用这张牌胡牌时，当手得分 ×${selfDrawMultiplier}。每关可触发一次。`]);
        tile.classList.add('is-self-draw');
      }
      const tags = details.map(([name]) => name);
      if (suit === game.missingSuit) {
        tags.push('缺门');
        tile.classList.add('is-missing-suit');
      }
      const name = tileName(kind);
      button.setAttribute('aria-label', [name, ...tags].join('，'));
      tile.append(button);
      paintTile(tile, entry, triggers);
      const chips = (effect?.chips ?? 0) + diamondChips + (paid ? PAID_TILE_CHIPS : 0);
      const addMult = (effect?.addMult ?? 0) + (tempRuby ? ENHANCEMENTS.ruby.addMult : 0);
      const effects = [
        effect?.multiply && `×${effect.multiply}`,
        tempJade && `×${jade.multiply}`,
        effect?.holdMultiply && `留×${effect.holdMultiply}`,
        addMult && `+${addMult}倍`,
        chips && `+${chips}底`,
      ].filter(Boolean);
      for (const trigger of triggers) {
        const tag = tarotTriggerTag(TAROTS[trigger], kind, game.boss, game.rulesVersion);
        effects.push(tag);
        // 换牌前就能看见流沙收益，多符牌的其他加成仍等选中后再显示。
        if (trigger === 'quicksand') tile.append(make('span', tag, 'mahjong-tile-quicksand'));
      }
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
        if (triggers.includes('yearKeeper')) strip.classList.add('is-year-keeper');
        // 多重效果换行会挤掉小屏上的花色，收在原有的牌面详情里。
        if (tile.dataset.glass === 'prism' && effects.length > 2) {
          strip.textContent = `${effects.length} 项`;
          strip.setAttribute('aria-label', `查看${name}的 ${effects.length} 项加成，${effects.join('，')}`);
        } else {
          strip.append(...effects.map(value => make('span', value)));
        }
        tile.append(strip);
      }
      if (wild || isSelfDrawTile) {
        const status = effectButton('mahjong-tile-status');
        if (wild) status.append(make('span', '听'));
        if (isSelfDrawTile) status.append(make('span', `自摸 ×${selfDrawMultiplier}`, 'mahjong-tile-self-draw'));
        tile.append(status);
      }
      if (animateDraw && recent.has(id)) tile.classList.add('is-drawn');
      return tile;
    }));
    let drawIndex = 0;
    for (const tile of hand.children) {
      if (!tile.classList.contains('is-drawn')) continue;
      tile.style.setProperty('--draw-delay', `${drawIndex * 45}ms`);
      drawIndex += 1;
    }
    renderSelection();
    if (dialog.hasAttribute('data-lamp-scene')) requestAnimationFrame(lightHand);
    if (focusedTile) hand.querySelector(`[data-tile="${focusedTile}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function captureHandSnapshot(discardIds) {
    if (!discardIds?.length || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
    const discardSet = new Set(discardIds);
    const ghosts = [];
    const keptRects = new Map();
    for (const tile of hand.children) {
      const id = Number(tile.querySelector('[data-tile]')?.dataset.tile);
      if (!id) continue;
      const rect = tile.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (discardSet.has(id)) {
        const ghost = tile.cloneNode(true);
        ghost.classList.remove('is-selected', 'is-drawn');
        ghost.classList.add('mahjong-tile-ghost');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.querySelectorAll('button').forEach(btn => { btn.disabled = true; btn.tabIndex = -1; });
        ghosts.push({ ghost, rect, index: ghosts.length });
      } else {
        keptRects.set(id, rect);
      }
    }
    return ghosts.length ? { ghosts, keptRects } : null;
  }

  function playHandTransition(snapshot, mode = 'discard') {
    if (!snapshot) return;
    const { ghosts, keptRects } = snapshot;
    for (const { ghost, rect, index } of ghosts) {
      if (mode === 'play') ghost.classList.add('is-playing-out');
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.setProperty('--discard-delay', `${index * 28}ms`);
      ghost.style.setProperty('--discard-tilt', `${(index % 2 ? -1 : 1) * (4 + (index % 3) * 2)}deg`);
      dialog.append(ghost);
      const cleanup = () => ghost.remove();
      ghost.addEventListener('animationend', cleanup, { once: true });
      setTimeout(cleanup, 500);
    }
    if (!hand.offsetParent) return;
    for (const tile of hand.children) {
      const id = Number(tile.querySelector('[data-tile]')?.dataset.tile);
      const prev = keptRects.get(id);
      if (!prev) continue;
      const next = tile.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      tile.animate?.(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' },
      );
    }
  }

  function renderBonuses(game) {
    const kits = (game.jokers ?? []);
    const fixed = fixedBonusTotals(game);
    find('bonus-totals').replaceChildren(
      tableStat('固定底分', `+${fixed.chips}`, 'gold'),
      tableStat('加倍', `+${Number(fixed.addMult.toFixed(2))}`),
      tableStat('乘倍', `×${Number(fixed.xMult.toFixed(2))}`),
    );
    find('joker-count').textContent = `${kits.length}/${MAX_KITS}`;
    const enhanced = game.enhancedCounts ?? {};
    const parts = [
      enhanced.gold ? `金×${enhanced.gold}` : '',
      enhanced.ruby ? `朱×${enhanced.ruby}` : '',
      enhanced.jade ? `翠×${enhanced.jade}` : '',
      enhanced.bamboo ? `竹×${enhanced.bamboo}` : '',
      enhanced.diamond ? `钻石×${enhanced.diamond}` : '',
      game.changedCount ? `改牌 ×${game.changedCount}` : '',
      game.removedCount ? `移除 ×${game.removedCount}` : '',
      game.roundQuicksandChips ? `流沙符 · 本关每手 +${game.roundQuicksandChips} 底分` : '',
      game.roundWealthChips ? `聚财 · 本关每手 +${game.roundWealthChips} 底分` : '',
    ].filter(Boolean);
    find('deck-enhances').textContent = parts.join(' · ') || '当前牌库没有牌符改动。';

    const cardFor = id => {
      const joker = jokerFor(id, game.rulesVersion);
      const card = make('div', '', `mahjong-joker is-${joker.rarity}`);
      const head = make('div', '', 'mahjong-joker-title');
      head.append(jokerName('strong', joker), make('em', RARITY_LABELS[joker.rarity]));
      const growth = game.jokerGrowth?.[id] ?? 0;
      const wild = id === 'wildcard' && game.wildKind != null ? ` · 本关听用 ${tileName(game.wildKind)}` : '';
      const value = id === 'cutSuit'
        ? `已移除 ${game.removedCount ?? 0} 张 · ${2 * Math.floor((game.removedCount ?? 0) / 6)} 倍`
        : jokerGrowthText(id, growth, game.rulesVersion);
      const desc = make('small');
      renderExampleText(desc, joker.description, { highlight: true });
      const extra = [value, wild].filter(Boolean).join(' · ');
      if (extra) desc.append(` · ${extra}`);
      if (id === 'drawStreak') {
        const draws = game.roundDraws + game.roundPeekDraws;
        desc.append(` · 本关已摸 ${draws} 次，当前 ×${Number((1.2 ** draws).toFixed(3))} 倍`);
      }
      if (id === 'singleSuitRound' && game.roundPlayedSuit != null) {
        desc.append(game.roundPlayedSuit === -1 ? ' · 本关已混色' : ` · 本关已打出${SUITS[game.roundPlayedSuit]}`);
      }
      card.append(head, desc);
      return card;
    };
    find('jokers').replaceChildren(...(kits.length ? kits.map(cardFor)
      : [make('p', '本局尚未收下锦囊。', 'mahjong-joker-empty')]));

    const props = game.props ?? {};
    const owned = Object.keys(PROPS).filter(id => propCountFor(props, id) > 0);
    const propNodes = owned.length
      ? owned.map(id => {
        const prop = PROPS[id];
        const count = propCountFor(props, id);
        const card = make('div', '', 'mahjong-joker is-prop');
        const head = make('div', '', 'mahjong-joker-title');
        const used = id === 'discardBoost' ? game.discardBoostUsed
          : id === 'discardRebate' ? game.discardRebateUsed
          : id === 'freeReroll' && game.shop ? game.shop.rerollCost > 0 : null;
        const availability = used == null ? `${count}/${propCapFor(prop, game.rulesVersion)}` : used ? '本关已用' : '本关可用';
        head.append(make('strong', prop.name), make('em', `牌灵 · ${availability}`));
        const effect = id === 'carryDiscards' ? `本关带入的次数还剩 ${game.carriedDiscards} 次`
          : used == null && id !== 'freeReroll' && id !== 'sealDiscard' ? propEffectText(id, count, game.rulesVersion) : '';
        const description = [effect, propDescription(prop, game.rulesVersion)].filter(Boolean).join(' · ');
        card.append(head, renderExampleText(make('small'), description));
        return card;
      })
      : [make('p', '本局还没请牌灵，过关后可在小铺买下。', 'mahjong-joker-empty')];
    find('props').replaceChildren(...propNodes);
    find('prop-count').textContent = owned.length ? `${owned.length} 件` : '';

    const levels = Object.entries(game.levels ?? {})
      .filter(([id, level]) => Number(level) > (id === WEALTH_BOOK.id ? 0 : 1))
      .sort((left, right) => MELDS.findIndex(meld => meld.id === left[0])
        - MELDS.findIndex(meld => meld.id === right[0]));
    const levelNodes = levels.length
      ? levels.map(([id, level]) => {
        const row = make('div', '', 'mahjong-planet-row');
        if (id === WEALTH_BOOK.id) {
          const effects = wealthBookEffects(level, game.gold, game.rulesVersion);
          row.append(make('strong', `${WEALTH_BOOK.name}牌谱 · ${level} 阶`),
            make('span', `过关 +${effects.roundGold} 金币 · 按余额 +${effects.mult} 倍 · ×${Number(effects.factor.toFixed(4))}`));
          return row;
        }
        const stats = HU_PLANETS[id] ? null : meldStats(id, game.levels, undefined, game.rulesVersion);
        row.append(renderExampleText(make('strong'), `${planetName(id)}牌谱 · ${level} 阶`),
          make('span', stats ? `${stats.chips} 底分 × ${stats.mult} 倍` : id === 'bigPairsBook' ? '五对、六对和七对系列各升一阶' : '该类胡牌各升一阶'));
        return row;
      })
      : [make('p', '本局还没研读牌谱，可在小铺购买。', 'mahjong-joker-empty')];
    find('planet-levels').replaceChildren(...levelNodes);
    find('planet-count').textContent = levels.length ? `${levels.length} 本` : '';
  }

  // 牌符上架就锁定了牌种：卡片直接画出这张牌，右边写明效果和加成。
  function tarotPreview(game, kind, tarot) {
    const box = make('div', '', 'mahjong-tarot-tile');
    // 新点化会替换旧点化，触发符则与已有点化、其他触发符共存。
    const enhance = tarot.enhance ?? game.deckTiles?.find(tile => tile.kind === kind)?.enhance;
    const triggers = tileTriggers(game, kind);
    if (tarot.trigger && !triggers.includes(tarot.id)) triggers.push(tarot.id);
    if (enhance) box.dataset.enhance = enhance;
    paintTile(box, { kind, enhance }, triggers);
    return box;
  }

  function renderTarotDetail(card, game, id, blocked) {
    const tarot = TAROTS[id];
    const enhance = tarot.enhance;
    const trigger = tarot.trigger;
    if (!enhance && !trigger) return;
    const locked = enhance ? game.tarotKinds?.[id] : game.triggerKinds?.[id];
    const kind = enhance ? locked?.kind : locked;
    const cost = tarotCostFor(tarot, game.rulesVersion);
    const done = enhance && locked && game.shop?.enhanceKinds?.[enhance]
      && !game.shop.enhanceKinds[enhance].includes(locked.kind);
    const row = make('div', '', 'mahjong-tarot-preview');
    if (Number.isInteger(kind)) {
      const copy = make('div', '', 'mahjong-tarot-copy');
      const triggerBonuses = {
        copy: '复制 1 张',
        gold: `${game.rulesVersion >= PLAY_REWARDS_RULES ? '每张 ' : ''}+${tarotGoldFor(id, game.rulesVersion)} 金币`,
        quicksand: `弃牌 +${quicksandChipsFor(kind)} 底分`,
      };
      const bonus = enhance === 'diamond' ? `每次打出 +${diamondChipsPerPlayFor(game.rulesVersion)} 底分`
        : enhance ? enhancementFor(enhance, game.rulesVersion)?.bonus : triggerBonuses[trigger] ?? tarotTriggerTag(tarot, kind, undefined, game.rulesVersion);
      if (bonus) copy.append(make('span', bonus, 'mahjong-tarot-bonus'));
      const name = tileName(kind);
      const triggerNotes = {
        quicksand: `弃掉 ${name} 时触发`,
        dustSeal: `出牌后手中每留一张 ${name} 时触发`,
        yearKeeper: `过关后手中仍留有 ${name} 时触发`,
      };
      const note = enhance ? `牌库里的 ${tileName(kind)} 全变`
        : triggerNotes[trigger] ?? `打出 ${name} 时触发`;
      copy.append(make('div', note, 'mahjong-tarot-note'));
      row.append(tarotPreview(game, kind, tarot), copy);
    } else {
      row.append(make('div', enhance ? '牌库里已经没有可点化的牌种了。'
        : '牌库里已经没有可触发的牌种了。', 'mahjong-tarot-note'));
    }
    const btn = make('button', `施展 · ${cost} 金币`, 'button primary');
    btn.type = 'button';
    btn.disabled = blocked || game.gold < cost || !Number.isInteger(kind) || Boolean(done);
    btn.addEventListener('click', () => act('buy-tarot', { item: id }));
    card.append(row, btn);
  }

  function renderShop(game, blocked) {
    const shop = game.shop;
    if (!shop) return;
    find('shop-balance').textContent = `${game.gold ?? 0} 金币`;
    find('shop-kit-count').textContent = `${game.jokers.length} / ${MAX_KITS}`;
    const summary = shop.rewardSummary;
    find('shop-reward').textContent = summary
      ? `过局 +${summary.base} · 余手 +${summary.handsBonus} · 利息 +${summary.interest} = +${summary.total} 金币`
      : '';
    const routeName = game.buildRoute && BUILD_ROUTES[game.buildRoute]?.name;
    const carry = game.nextRoundCarry && `长明匣 · 下一关多 ${game.nextRoundCarry} 次换牌机会`;
    find('shop-notice').textContent = [routeName && `本把方向 · ${routeName}`, shop.notice, carry].filter(Boolean).join(' · ');

    const full = !jokerRoom(game.jokers);
    const cardFor = id => {
      const joker = jokerFor(id, game.rulesVersion);
      const owned = game.jokers.includes(id);
      const card = make('div', '', `mahjong-shop-card is-${joker.rarity}`);
      const head = make('div', '', 'mahjong-card-head');
      head.append(jokerName('strong', joker), make('em', RARITY_LABELS[joker.rarity]));
      const desc = renderExampleText(make('small'), joker.description, { highlight: true });
      const label = owned ? '已收下' : full ? '锦囊位已满' : `收下 · ${joker.cost} 金币`;
      const btn = make('button', label, 'button primary');
      btn.type = 'button';
      btn.dataset.buyJoker = id;
      btn.disabled = blocked || game.gold < joker.cost || full || owned;
      card.append(head, desc, btn);
      return card;
    };
    const displayedJokers = shop.offeredJokers ?? shop.jokers;
    find('shop-jokers').replaceChildren(...(displayedJokers.length
      ? displayedJokers.map(cardFor)
      : [make('p', '这件货架已挑完，可点下方刷新。', 'mahjong-shop-empty')]));

    const propCards = shop.props?.length
      ? shop.props.map(id => {
        const prop = PROPS[id];
        const cost = propCostFor(prop, game.rulesVersion);
        const owned = propCountFor(game.props, id);
        const card = make('div', '', 'mahjong-shop-card is-prop');
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', prop.name), make('em', `牌灵 · 已备 ${owned}/${propCapFor(prop, game.rulesVersion)}`));
        const suit = id === 'clearSuit' && Number.isInteger(game.propSuits?.clearSuit)
          ? game.propSuits.clearSuit : undefined;
        const desc = renderExampleText(make('small'), propDescription(prop, game.rulesVersion), { highlight: true, suit });
        card.append(head, desc);
        const btn = make('button', `买下 · ${cost} 金币`, 'button primary');
        btn.type = 'button';
        btn.dataset.buyProp = id;
        btn.disabled = blocked || game.gold < cost;
        if (id === 'clearSuit') {
          // 花色在货架上架时就锁定了，卡片直接写明买下会清掉哪一门。
          const lock = make('div', '', 'mahjong-suit-lock');
          if (suit !== undefined) {
            lock.append(make('span', SUITS[suit], 'mahjong-suit-lock-name'));
            lock.append(make('span', `买下后移除牌库里所有${SUITS[suit]}牌`, 'mahjong-suit-lock-note'));
          } else {
            lock.append(make('span', '这门牌已经不在牌库里了。', 'mahjong-suit-lock-note'));
            btn.disabled = true;
          }
          card.append(lock);
        }
        card.append(btn);
        return card;
      })
      : [make('p', Object.values(PROPS).some(prop => itemAvailableInRules(prop, game.rulesVersion)
        && propCountFor(game.props, prop.id) < propCapFor(prop, game.rulesVersion))
        ? '本轮牌灵已售罄，可刷新货架。' : '牌灵都已备满，本局不会再上架。', 'mahjong-shop-empty')];
    find('shop-props').replaceChildren(...propCards);

    const displayedPlanets = shop.offeredPlanets ?? shop.planets;
    const planetCards = displayedPlanets.length
      ? displayedPlanets.map(id => {
        const bought = !shop.planets.includes(id);
        const meld = MELD_BY_ID[id] ?? HU_PLANETS[id];
        const wealthBook = id === WEALTH_BOOK.id;
        const level = wealthBook ? (game.levels?.[id] ?? 0)
          : HU_PLANETS[id] ? (game.levels?.[id] ?? 1) : meldStats(id, game.levels, undefined, game.rulesVersion).level;
        const card = make('div', '', 'mahjong-shop-card is-planet');
        const head = make('div', '', 'mahjong-card-head');
        head.append(renderExampleText(make('strong'), `${planetName(id)}牌谱`),
          make('em', bought ? `已升至 ${level} 阶` : level ? `${level}阶 → ${level + 1}阶` : '研读至 1 阶'));
        const upgradeText = game.rulesVersion >= PLANET_UPGRADE_RULES
          ? id === 'long' ? '每升一阶，长顺出牌奖励 +1 金币'
            : id === 'triple' ? '每升一阶，刻子得分额外 ×1.5 倍' : ''
          : '';
        const description = wealthBook
          ? wealthBookDescription(game.rulesVersion)
            + (game.rulesVersion >= WEALTH_CONVERSION_RULES && !itemAvailableInRules(JOKERS.wealthConvert, game.rulesVersion)
              ? JOKERS.wealthConvert.description : '')
          : upgradeText || (id === 'bigPairsBook' ? '五对、六对和七对系列各升一阶 · 每种牌型加成不同' : HU_PLANETS[id] ? '该类胡牌各升一阶 · 每种牌型加成不同' : meld.family === '川麻胡牌'
          ? `该系胡牌各升一阶 · +${meld.levelChips} 底分、+${meld.levelMult} 倍/阶`
          : id === 'pair' && game.rulesVersion >= 31
            ? '对子、两对、三对、四对各升一阶 · 每种牌型加成不同'
            : id === 'sequence' && game.rulesVersion >= KIT_REFRESH_RULES && game.rulesVersion < SEPARATE_LONG_PLANET_RULES
              ? '顺子和长顺各升一阶 · 每种牌型加成不同'
              : `永久 +${meld.levelChips} 底分、+${meld.levelMult} 倍`);
        const desc = renderExampleText(make('small'), description, { highlight: true });
        const btn = make('button', bought ? '已研读' : `研读 · ${PLANET_COST} 金币`, 'button primary');
        btn.type = 'button';
        btn.dataset.buyPlanet = id;
        btn.disabled = blocked || game.gold < PLANET_COST || bought;
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批牌谱已研读完。', 'mahjong-shop-empty')];
    find('shop-planets').replaceChildren(...planetCards);

    const displayedTarots = shop.offeredTarots ?? shop.tarots;
    const tarotCards = displayedTarots.length
      ? displayedTarots.map(id => {
        const tarot = TAROTS[id];
        const cost = tarotCostFor(tarot, game.rulesVersion);
        const card = make('div', '', 'mahjong-shop-card is-tarot');
        const head = make('div', '', 'mahjong-card-head');
        const enhances = Boolean(tarot.enhance);
        const trigger = Boolean(tarot.trigger);
        const bought = !shop.tarots.includes(id);
        head.append(make('strong', tarot.name), make('em', enhances ? '点化符' : trigger ? '触发符' : '牌符'));
        const desc = make('small');
        desc.innerHTML = statText(tarotDescriptionFor(tarot, game.rulesVersion));
        if (bought) {
          card.append(head, desc, choiceButton('已施展', () => {}, true, true));
          return card;
        }
        // 点化符与触发符：画出锁定的牌，写明加成，买下即生效。
        if (enhances || trigger) {
          card.append(head, desc);
          renderTarotDetail(card, game, id, blocked);
          return card;
        }
        const btn = make('button', cost ? `施展 · ${cost} 金币` : '免费施展', 'button primary');
        btn.type = 'button';
        btn.dataset.buyTarot = id;
        btn.disabled = blocked || game.gold < cost;
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批点化符已用完。', 'mahjong-shop-empty')];
    find('shop-tarots').replaceChildren(...tarotCards);

    buttons.reroll.textContent = shop.rerollCost ? `刷新 · ${shop.rerollCost} 金币` : '免费刷新';
    buttons.reroll.disabled = blocked || game.gold < shop.rerollCost;
    const nextBlind = BLINDS[game.round + 1];
    buttons['next-round'].textContent = nextBlind
      ? `${game.cleared === 3 ? '普通桌' : `赴${nextBlind.name}`} · ${nextBlind.target.toLocaleString('zh-CN')} 分`
      : '进入下一局';
    buttons['next-round'].disabled = blocked || game.elitePrize || game.eliteRune;
    buttons.elite.hidden = game.cleared !== 3;
    buttons.elite.disabled = blocked || Boolean(game.elitePrize || game.eliteRune);
    buttons.elite.textContent = `赴精英桌 · ${ELITE_TARGET.toLocaleString('zh-CN')} 分`;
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
    choices.classList.toggle('is-elite-option', game.cleared === 3);

    if (game.cleared === 3) {
      const target = ELITE_TARGET.toLocaleString('zh-CN');
      const reward = '考题为「熟张」，连续打同名牌型时计八折。过关后可自选牌谱，并随机指定一种牌点化为翡翠。';
      choices.append(make('strong', '第四关 · 精英桌'),
        make('p', `目标 ${target} 分。${reward}`));
    } else if (game.elitePrize || game.eliteRune) {
      const label = make('label', '精英桌奖励 · 任选一本牌谱 ');
      const select = make('select');
      select.disabled = blocked;
      for (const id of availablePlanets(game.rulesVersion)) {
        const option = make('option', `${planetName(id)}牌谱`);
        option.value = id;
        select.append(option);
      }
      label.append(select);
      if (game.elitePrize) choices.append(label, choiceButton('领取牌谱', () => act('claim-planet', { item: select.value }), blocked, true));
      if (game.eliteRune) {
        // 翡翠点化与货架上的点化符一致：上架就随机锁定牌种，卡片画出那张牌并标加成。
        const runeKind = game.eliteRuneKind;
        if (Number.isInteger(runeKind)) {
          const row = make('div', '', 'mahjong-tarot-preview');
          const copy = make('div', '', 'mahjong-tarot-copy');
          copy.append(make('span', enhancementFor('jade', game.rulesVersion).bonus, 'mahjong-tarot-bonus'));
          copy.append(make('div', `牌库里的 ${tileName(runeKind)} 全变`, 'mahjong-tarot-note'));
          row.append(tarotPreview(game, runeKind, TAROTS.emerald), copy);
          choices.append(make('p', '精英桌奖励 · 翡翠点化'), row);
          choices.append(choiceButton('领取翡翠点化',
            () => act('claim-elite-rune', { ids: ['emerald'] }), blocked, true));
        } else {
          choices.append(make('p', '牌库已全部点化为翡翠。'),
            choiceButton('领取翡翠点化', () => act('claim-elite-rune'), blocked, true));
        }
      }
    } else if (game.rulesVersion === 29 && game.cleared === game.totalRounds - 1 && !game.reorderUsed && game.jokers.length > 1) {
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
      choices.append(make('p', '终局前可保存一次锦囊顺序。计分按顺序触发。'), list,
        choiceButton('保存锦囊顺序', () => act('move-joker', { ids: jokerOrder }),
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
      item.append(rank, score);
      if (showRankingDetails) {
        const dateText = formatRankingDate(entry.settledAt);
        item.append(make('span', entry.message ?? '', 'mahjong-ranking-message'));
        if (dateText) item.append(make('span', dateText, 'mahjong-ranking-meta'));
      }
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
    retry.textContent = pending ? '重试本次操作' : localRun?.settledReason ? '重试结算' : '重试连接';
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
    playActions.hidden = !ordinaryActions;
    find('shop-actions').hidden = !inShop;
    const rejected = localRun && rejectedRun === localRun;
    buttons.settle.hidden = !rejected && ((!playing && !inShop) || !canSettleRun(game));
    buttons.settle.disabled = rejected ? !localTableReady || busy || Boolean(pending || confirmAction) : blocked;
    buttons.settle.textContent = rejected ? '放弃本局' : finalPassed ? '结算通关' : '放弃';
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
        ['收下锦囊', `${receipt.jokersCount ?? 0} 个`],
        ...(free ? [['获得麻币', `${receipt.coinReward ?? 0} 麻币`]] : []),
        ...(!free ? [
          ['入场券价值', `${receipt.entryFee} 沙币`],
          ['沙币返还', `${receipt.payout} 沙币`],
          ['净盈亏', `${receipt.net > 0 ? '+' : ''}${receipt.net} 沙币`],
        ] : []),
      ]);
    }
    if (!game) return;

    const blinds = BLINDS;
    const blind = blinds[game.round] ?? blinds[0];
    const target = game.target ?? blind.target;
    const roundStatus = finalPassed ? ' · 已通关' : inShop ? ' · 已过关' : '';
    find('round').textContent = `${game.round + 1}/${game.totalRounds ?? blinds.length} · ${blind.name}${game.elite ? ' · 精英' : ''}${roundStatus}`;
    find('score').textContent = (game.roundPoints ?? 0).toLocaleString('zh-CN');
    find('target').replaceChildren(make('span', '/ '), target.toLocaleString('zh-CN'));
    find('progress').max = target;
    find('progress').value = Math.min(game.roundPoints ?? 0, target);
    find('counts').replaceChildren(
      tableStat('可出牌', String(game.plays)),
      tableStat('换牌/摸打', String(game.discards)),
      tableStat('余牌', `${game.deckCount}/${game.deckSize ?? 108}`),
      tableStat('金币', String(game.gold ?? 0), 'gold'),
      tableStat('总得分', (game.points ?? 0).toLocaleString('zh-CN')),
    );
    renderBonuses(game);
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
      const response = await requestMahjong({ ...operation, token, rulesVersion: operation.rulesVersion ?? CURRENT_RULES }, { free });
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
        if (!Number.isInteger(seed) || !isSupportedRulesVersion(ticket.rulesVersion)) {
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
        rejectedRun = null;
        writeRun(null);
        state = operation.action === 'restart' ? { ...response, receipt: undefined } : response;
        if (operation.action === 'settle' && response.receipt?.id) eyeRest.countGame(response.receipt.id);
        if (showFinishDialog && dialog.open && operation.action === 'settle' && response.receipt?.reason === 'cleared') {
          showFinish(response.receipt);
        }
      } else {
        // status 会带回上次结算单，重开牌局时不该显示旧数据。
        state = localRun
          ? { ...response, table: 'playing', game: publicRun(localRun), receipt: undefined }
          : { ...response, receipt: undefined };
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
        if (operation.action === 'settle' && error.snapshot?.code === 'invalid_replay'
          && operation.runId === localRun?.id) rejectedRun = localRun;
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
      eyeRest.sync();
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
      // 在开局手势内触发，避免 Safari 在等待入场凭证后拦截首个音效。
      if (dialog.dataset.appearance === 'celadon') playSound('enter');
      send({ action: 'start', local: true, rulesVersion: CURRENT_RULES, operationId: requestId(),
        ...(!free && { walletRevision: state?.walletRevision ?? 0 }) });
      return;
    }
    if (!localRun) return;
    if (localRun.pendingCopy && action !== 'copy-tile' && action !== 'settle') {
      message = '请先选择要复制的手牌。';
      render();
      return;
    }
    if (localRun.pendingPick && action !== 'pick-draw' && action !== 'settle') {
      message = '请先从翻开的牌中选 1 张收入手牌。';
      render();
      return;
    }
    if (action === 'settle') {
      const { reason, error } = moveRun(localRun, { action });
      if (error) {
        message = error;
        render();
        return;
      }
      settleRun(reason);
      return;
    }
    const shopScrollProgress = action === 'reroll' || action === 'buy-prop'
      ? Math.min(1, Math.max(0, body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight)))
      : null;
    const previousGold = localRun.gold;
    const next = { ...localRun };
    const { error, reason, notice, feedback } = moveRun(next, { action, ...details });
    if (error) {
      message = error;
      render();
      return;
    }
    if (['play', 'discard', 'draw', 'paid-draw', 'pick-draw', 'trim-hand', 'peek-draw', 'finish-draw'].includes(action)) {
      if (dialog.dataset.appearance === 'celadon') {
        const passed = next.cleared > localRun.cleared || reason === 'cleared';
        const cue = ['draw', 'paid-draw', 'pick-draw', 'peek-draw'].includes(action) ? 'draw'
          : action === 'play' ? 'play' : 'discard';
        playSound(passed ? 'clearRound' : cue);
      } else {
        playSound(['paid-draw', 'pick-draw'].includes(action) ? 'draw' : action === 'trim-hand' ? 'finish-draw' : action);
      }
    }
    next.version += 1;
    next.updatedAt = Date.now();
    next.moves = [...next.moves, recordMove(action, details)];
    const growthNotices = Object.entries(next.jokerGrowth ?? {})
      .filter(([id, value]) => value > (localRun.jokerGrowth?.[id] ?? 0))
      .map(([id, value]) => `${JOKERS[id].name} · ${jokerGrowthText(id, value, next.rulesVersion)}`);
    if (feedback?.diamondCount) {
      growthNotices.push(`钻石符 · ${feedback.diamondCount} 张牌每张永久 +${diamondChipsPerPlayFor(next.rulesVersion)} 底分`);
    }
    const transitionMode = action === 'play' ? 'play' : 'discard';
    const transition = ['play', 'discard', 'trim-hand', 'finish-draw'].includes(action)
      ? captureHandSnapshot(details?.ids)
      : null;
    const usedDiscardBoost = action === 'discard' && next.discardBoostUsed && !localRun.discardBoostUsed;
    localRun = next;
    selection.clear();
    lastHintIds = [];
    const hideDiscardNotice = ['discard', 'trim-hand', 'finish-draw'].includes(action)
      || (action === 'paid-draw' && notice?.includes('换出 '));
    message = [hideDiscardNotice ? '' : notice, ...growthNotices].filter(Boolean).join(' · ');
    showGains(feedback, next.gold - previousGold);
    if (action === 'play') {
      playPlayEffect(feedback.sandPlay ?? next.lastPlay);
      onPlay?.(feedback.score);
    }
    if (usedDiscardBoost && dialog.open) {
      const banner = make('div', '', 'mahjong-play-banner mahjong-discard-boost-banner');
      banner.append(make('strong', PROPS.discardBoost.name));
      find('feedback-layer').append(banner);
      setTimeout(() => banner.remove(), 1850);
    }
    if (reason) {
      settleRun(reason);
      return;
    }
    writeRun(localRun);
    state = { ...(state ?? {}), table: 'playing', game: publicRun(localRun) };
    render();
    if (shopScrollProgress !== null) requestAnimationFrame(() => {
      body.scrollTop = shopScrollProgress * Math.max(0, body.scrollHeight - body.clientHeight);
    });
    playHandTransition(transition, transitionMode);
    if (action === 'continue-final') hand.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function confirm(action, details) {
    confirmAction = action;
    confirmDetails = details;
    const game = state?.game;
    const finalPassed = game && game.cleared === game.totalRounds;
    const titles = { start: '使用入场券', settle: finalPassed ? '结算通关' : '放弃本局', restart: '放弃本局' };
    find('confirm-title').textContent = titles[action];
    find('confirm-action').textContent = action === 'start' ? '开局' : '确认';
    let description;
    if (action === 'start') {
      description = '使用 1 张「花开半夏入场券」开新局？';
    } else if (action === 'restart') {
      description = `放弃后将删除本局进度，不记录成绩，也不返还${free ? '麻币' : '入场券或沙币'}。确定放弃吗？`;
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
    root.classList.add('mahjong-open');
    syncBrowserTheme();
    eyeRest.sync();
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
    porcelainSound?.stop();
    resetDrag();
    clearTimeout(coinTimer);
    root.classList.remove('mahjong-open');
    syncBrowserTheme();
    delete dialog.dataset.pointerFocus;
    clearResumeNotice();
    find('feedback-layer').replaceChildren();
    find('gain-status').textContent = '';
    onToggle?.(false);
    dismissConfirm();
    if (exampleDialog.open) exampleDialog.close();
    if (settings.open) settings.close();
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
  settingsOpen.addEventListener('click', () => { if (!settings.open) settings.showModal(); });
  find('settings-close').addEventListener('click', () => settings.close());
  settings.addEventListener('close', () => { if (dialog.open) settingsOpen.focus({ preventScroll: true }); });
  guideOpenButton.addEventListener('click', () => {
    if (!guideDialog.open) {
      renderGuide(state?.game);
      guideDialog.showModal();
      guideDialog.querySelector('.mahjong-guide-body').scrollTop = 0;
    }
  });
  guideCloseButton.addEventListener('click', () => guideDialog.close());
  let exampleTrigger;
  dialog.addEventListener('click', event => {
    const trigger = event.target.closest('[data-example]');
    if (!trigger || exampleDialog.open) return;
    const { example, count, suit } = trigger.dataset;
    const sample = handExample(example, count ? Number(count) : undefined, suit ? Number(suit) : undefined);
    exampleTitle.textContent = `${count ? `${count} 张` : ''}${sample.title}示例`;
    exampleDescription.textContent = sample.description;
    exampleTiles.replaceChildren(...sample.groups.map(kinds => {
      const group = make('div', '', 'mahjong-appearance-tiles');
      group.setAttribute('role', 'img');
      group.setAttribute('aria-label', kinds.map(tileName).join('、'));
      for (const kind of kinds) {
        const tile = make('span', '', 'mahjong-tile-face');
        paintFace(tile, kind);
        group.append(tile);
      }
      return group;
    }));
    exampleTrigger = trigger;
    exampleDialog.showModal();
    exampleTiles.parentElement.scrollTop = 0;
  });
  find('example-close').addEventListener('click', () => exampleDialog.close());
  exampleDialog.addEventListener('close', () => {
    if (dialog.open && exampleTrigger?.isConnected) exampleTrigger.focus({ preventScroll: true });
    exampleTrigger = null;
  });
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
      state = { ...state, receipt: { ...state.receipt, message: result.receipt.message } };
      finishDialog.close();
    } catch (error) {
      if (state?.receipt?.id !== runId || !finishDialog.open) return;
      const savedMessage = error.snapshot?.receipt?.message;
      if (savedMessage) {
        state = { ...state, receipt: { ...state.receipt, message: savedMessage } };
        finishDialog.close();
        return;
      }
      finishInput.readOnly = false;
      finishStatus.textContent = error.message;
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
    if (!event.isPrimary || event.button !== 0) return;
    resetDrag();
    suppressHandClick = false;
    // 让加成按钮自己接收点击，避免选牌手势把详情点击转为取消选牌。
    if (event.target.closest('.mahjong-tile-effects, .mahjong-tile-status')) return;
    const button = event.target.closest('.mahjong-tile')?.querySelector('[data-tile]');
    if (!button || button.disabled) return;
    const origin = hand.getBoundingClientRect();
    const first = Number(button.dataset.tile);
    lastHintIds = [];
    const selectableTiles = hand.querySelectorAll('[data-tile]:not(:disabled)');
    const tiles = [...selectableTiles].map(tile => {
      const rect = tile.getBoundingClientRect();
      return { id: Number(tile.dataset.tile), left: rect.left - origin.left, right: rect.right - origin.left,
        top: rect.top - origin.top, bottom: rect.bottom - origin.top };
    });
    drag = {
      button, pointerId: event.pointerId, from: { x: event.clientX - origin.left, y: event.clientY - origin.top },
      startX: event.clientX, startY: event.clientY, pastTapSlop: false,
      tiles, trail: [first], original: new Set(selection), adding: !selection.has(first),
      single: waitingForPeekDiscard(), moved: false,
    };
    // 用起手牌接住后续事件，滑出手牌区也能收到手势结束。
    button.setPointerCapture?.(event.pointerId);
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
    const previousCount = selection.size;
    // 从手势开始时的选牌重建，回滑时不会误改原本就选中的牌。
    selection.clear();
    if (drag.single) {
      selection.add(drag.trail.at(-1));
    } else {
      for (const id of drag.original) selection.add(id);
      for (const id of drag.trail) {
        if (drag.adding && selection.size < HAND_LIMIT) selection.add(id);
        else if (!drag.adding) selection.delete(id);
      }
    }
    if (dialog.dataset.appearance === 'celadon' && selection.size !== previousCount) {
      playSound(selection.size > previousCount ? 'trail' : 'backtrack');
    }
    if (!dragFrame) dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      renderSelection();
    });
  }

  window.addEventListener('pointermove', moveDrag, true);
  body.addEventListener('scroll', positionRecommendedMenu, { passive: true });
  window.addEventListener('resize', positionRecommendedMenu);
  find('breakdown').addEventListener('toggle', positionRecommendedMenu);
  function endDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') moveDrag(event);
    suppressHandClick = drag.moved || drag.pastTapSlop || event.type !== 'pointerup';
    finishDrag();
  }
  function resetDrag() {
    const active = drag;
    drag = null;
    if (active?.button.hasPointerCapture?.(active.pointerId)) active.button.releasePointerCapture(active.pointerId);
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
  }
  function finishDrag() {
    const needsRender = Boolean(dragFrame);
    resetDrag();
    if (needsRender) renderSelection();
  }
  window.addEventListener('pointerup', endDrag, true);
  window.addEventListener('pointercancel', endDrag, true);
  hand.addEventListener('lostpointercapture', event => {
    if (event.target === drag?.button && !drag.button.hasPointerCapture(event.pointerId)) endDrag(event);
  });
  window.addEventListener('blur', finishDrag);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      porcelainSound?.stop();
      finishDrag();
    }
  });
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
    lastHintIds = [];
    if (selection.has(id)) selection.delete(id);
    else if (waitingForPeekDiscard()) {
      selection.clear();
      selection.add(id);
    } else if (selection.size < HAND_LIMIT) selection.add(id);
    else return;
    playSound(dialog.dataset.appearance === 'celadon' && !selection.has(id) ? 'release' : 'select');
    renderSelection();
  });
  dialog.addEventListener('click', event => {
    if (!selection.size || state?.game?.phase !== 'playing') return;
    if (event.target.closest('dialog') !== dialog
      || event.target.closest('.mahjong-tile, .mahjong-selection-actions, .mahjong-selection-tip, button, input, select, textarea, summary, a')) return;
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
  buttons.settle.addEventListener('click', () => confirm(localRun && rejectedRun === localRun ? 'restart' : 'settle'));
  find('final-settle').addEventListener('click', () => act('settle'));
  find('final-continue').addEventListener('click', () => act('continue-final'));
  buttons.draw.addEventListener('click', () => {
    const full = state?.game?.hand.length >= HAND_LIMIT;
    act(full ? 'trim-hand' : 'paid-draw', full ? { ids: [...selection] } : undefined);
  });
  find('peek-draw').addEventListener('click', () => act('peek-draw'));
  buttons.discard.addEventListener('click', () => act('discard', { ids: [...selection] }));
  buttons.wealth.addEventListener('click', () => act('wealth-convert', { ids: playIds }));
  buttons.play.addEventListener('click', () => {
    if (state?.game?.pendingDraw && selection.size === 1) act('finish-draw', { ids: [...selection] });
    else act('play', { ids: playIds });
  });
  buttons.reroll.addEventListener('click', () => act('reroll'));
  buttons.elite.addEventListener('click', () => act('next-round', { item: 'elite' }));
  buttons['next-round'].addEventListener('click', () => act('next-round'));
  buttons.hint.addEventListener('click', () => {
    const game = state?.game;
    if (!game || game.phase !== 'playing' || buttons.hint.disabled) return;
    // 连点第二次，且选中的还是上次推荐的牌，就撤销选中。
    if (lastHintIds.length && selection.size === lastHintIds.length
      && lastHintIds.every(id => selection.has(id))) {
      selection.clear();
      lastHintIds = [];
      if (dialog.dataset.appearance === 'celadon') playSound('release');
      renderSelection();
      return;
    }
    const suggestion = game.pendingDraw ? findPendingHu(game) : bestMeldInHand(game.hand, scoringContext(game));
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
    if (dialog.dataset.appearance === 'celadon') playSound('hint');
    renderSelection();
  });
  find('selection-tip-dismiss').addEventListener('click', () => {
    selectionTipDismissed = true;
    try { localStorage.setItem(SELECTION_TIP_KEY, '1'); } catch { /* 本次页面仍记住选择。 */ }
    find('selection-tip').hidden = true;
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
    if (event.key === APPEARANCE_KEY) applyAppearance(event.newValue);
    if (free && event.key === COIN_KEY && dialog.open) { refreshCoins(); render(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (free && dialog.open && !document.hidden) { refreshCoins(); render(); }
  });

  return {
    open,
    hasActive: () => Boolean(localRun ?? readRun()),
    setGardenPeriod(period) {
      gardenPeriod = period;
      if (appearance === 'system') applyAppearance(appearance);
    },
  };
}
