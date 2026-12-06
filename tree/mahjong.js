import { requestId, requestMahjong } from './shared-garden.js?v=3.5.0';
import { createRun, moveRun, publicRun } from './mahjong-engine.mjs?v=1.2.9';
import { mahjongTileSvg } from './mahjong-art.js?v=1.0.9';
import {
  BLINDS, BOSS_MODIFIERS, ENHANCEMENTS, HAND_LIMIT, JOKERS, MAX_JOKERS,
  MELD_BY_ID, MELDS, PLANET_COST, SUITS, TAROTS,
  bestMeldInHand, evaluateMeld, extraDrawCost, jokerSellValue, meldStats, tileName, tileSuit, waitingTiles,
} from './mahjong-rules.mjs?v=3.4.9';

const TOKEN_KEY = 'garden-mahjong-token:v1';
const PENDING_KEY = 'garden-mahjong-pending:v1';
const RUN_KEY = 'garden-mahjong-run:v1';
const END_TITLES = { cleared: '五局全通 · 花开半夏', failed: '本局未过', left: '收手计算', expired: '牌桌久未落子，已结算' };
const RARITY_LABELS = { common: '普通', rare: '稀有', legendary: '传说' };

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function fillPairs(list, pairs) {
  list.replaceChildren(...pairs.flatMap(([key, value]) => [make('dt', key), make('dd', value)]));
}

function tableStat(label, value, tone = '') {
  const stat = make('span', '', tone ? `mahjong-stat is-${tone}` : 'mahjong-stat');
  stat.append(make('span', label), make('strong', value));
  return stat;
}

function formatRankingDate(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function getToken() {
  const existing = localStorage.getItem(TOKEN_KEY);
  if (existing) return existing;
  const token = requestId();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}

export function mountMahjong(dialog, { syncWallet, openShop, onToggle, onRunChange }) {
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
  const guideOpenButton = find('guide-open');
  const guideCloseButton = find('guide-close');
  const buyTicketButton = find('buy-ticket');
  const selection = new Set();
  const buttons = Object.fromEntries(
    ['start', 'restart', 'draw', 'discard', 'play', 'hint', 'clear', 'settle', 'reroll', 'next-round'].map(action => [action, find(action)]),
  );
  let token;
  let state;
  let localRun = null;
  let pending;
  let busy = false;
  let dirtyWallet = false;
  let message = '';
  let confirmAction;
  let lastTrigger = null;

  function renderMeldGuide(levels = {}) {
    find('melds').replaceChildren(...MELDS.flatMap(({ id, name, family, description }) => {
      const stats = meldStats(id, levels);
      const term = make('dt', `${name} · ${stats.level}阶`);
      term.append(make('small', `${family}类 · ${description}`));
      return [term, make('dd', `底分 ${stats.chips} × ${stats.mult}倍`)];
    }));
  }
  renderMeldGuide();

  function readRun() {
    try { return JSON.parse(localStorage.getItem(RUN_KEY)); }
    catch { return null; }
  }

  function writeRun(run) {
    if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run));
    else localStorage.removeItem(RUN_KEY);
    onRunChange?.();
  }

  function readPending() {
    try { return JSON.parse(sessionStorage.getItem(PENDING_KEY)); }
    catch { return null; }
  }

  function setPending(operation) {
    pending = operation;
    try {
      if (pending) sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
      else sessionStorage.removeItem(PENDING_KEY);
    } catch { /* 本页仍可用原请求编号重试。 */ }
  }

  function dismissConfirm() {
    const action = confirmAction;
    if (!action) return;
    confirmAction = null;
    confirmation.close();
    if (dialog.open) {
      render();
      buttons[action].focus({ preventScroll: true });
    }
  }

  function evalContext(game) {
    return {
      jokers: game.jokers,
      levels: game.levels,
      lastFamily: game.lastFamily,
      gold: game.gold,
      playsLeft: game.plays,
      boss: game.boss,
    };
  }

  function renderFormula(meld, selectedCount, boss) {
    const formula = find('formula');
    const breakdown = find('breakdown');
    const triggers = find('triggers');
    breakdown.hidden = !meld;
    if (meld) {
      const name = make('span', `${meld.name} ${meld.level}阶`, 'mahjong-meld-tag');
      const chips = make('span', `底分 ${meld.chips}`, 'mahjong-chip-box');
      const times = make('span', '×', 'mahjong-op');
      const mult = make('span', `${meld.multiplier} 倍`, 'mahjong-mult-box');
      const equals = make('span', '=', 'mahjong-op');
      const total = make('strong', `${meld.score} 分`, 'mahjong-total-box');
      formula.replaceChildren(name, chips, times, mult, equals, total);
      const chipDetail = `底分：${meld.chipParts.join(' + ')} = ${meld.chips}`;
      const multDetail = `倍数：${meld.multParts.join(' + ')} = ${meld.multiplier} 倍`;
      triggers.replaceChildren(make('span', chipDetail), make('span', multDetail));
    } else {
      breakdown.open = false;
      const text = selectedCount
        ? (boss === 'minThree' && selectedCount < 3
          ? `已选 ${selectedCount} 张 · 「重手令」需至少 3 张`
          : `已选 ${selectedCount} 张 · 还未组成有效牌型`)
        : '点选手牌，或用「推荐一手」找牌型';
      formula.replaceChildren(make('span', text, 'mahjong-placeholder'));
      triggers.replaceChildren();
    }
  }

  function renderSelection() {
    const game = state?.game;
    if (!game || game.phase !== 'playing') return;
    const context = evalContext(game);
    const selected = game.hand.filter(entry => selection.has(entry.id));
    const meld = evaluateMeld(selected, context);
    const waiting = waitingTiles(selected, game.remaining, context);
    const blocked = busy || Boolean(pending) || Boolean(confirmAction);
    for (const button of hand.children) {
      button.setAttribute('aria-pressed', String(selection.has(Number(button.dataset.tile))));
      button.disabled = blocked;
    }
    const drawCost = game.nextDrawCost ?? extraDrawCost(game.roundDraws ?? 0);
    buttons.draw.textContent = game.hand.length >= HAND_LIMIT
      ? `手牌已满 (${HAND_LIMIT})`
      : `加摸 · ${drawCost} 积分`;
    buttons.draw.disabled = blocked || game.hand.length >= HAND_LIMIT || !game.deckCount || game.gold < drawCost;
    buttons.discard.disabled = blocked || !game.discards || !selected.length || selected.length > 3;
    buttons.discard.textContent = selected.length >= 1 && selected.length <= 3 ? `换牌 (${selected.length})` : '换牌';
    buttons.play.disabled = blocked || !meld;
    buttons.play.textContent = meld ? `出牌 · ${meld.score} 分` : '出牌';
    buttons.hint.disabled = blocked;
    buttons.clear.hidden = !selected.length;
    buttons.clear.disabled = blocked;
    buttons.settle.disabled = blocked;

    renderFormula(meld, selected.length, game.boss);

    const waits = find('waits');
    const len = selected.length;
    waits.hidden = !((len >= 1 && len <= 4) || len === 7 || len === 10 || len === 13);
    waits.replaceChildren(...(waits.hidden ? [] : [
      make('p', waiting.hits
        ? `听口 · ${waiting.hits}/${waiting.total} 张有效牌 · ${(waiting.chance * 100).toFixed(1)}% 命中`
        : '听口 · 再摸一张也暂时凑不成牌型'),
      ...waiting.matches.slice(0, 10).map(match => make('span', `${tileName(match.kind)} ×${match.count} · ${match.meld.name}`)),
    ]));
  }

  function renderHand(game) {
    const focusedTile = document.activeElement?.dataset.tile;
    const recent = new Set(game.recentIds ?? []);
    const sorted = [...game.hand].sort((a, b) => a.kind - b.kind || a.id - b.id);
    find('hand-count').textContent = `${sorted.length} / ${HAND_LIMIT} 张`;
    hand.replaceChildren(...sorted.map(({ id, kind, enhance, paid }) => {
      const suit = tileSuit(kind);
      const button = make('button', '', 'mahjong-tile');
      button.type = 'button';
      button.dataset.tile = id;
      button.dataset.suit = suit;
      if (enhance) button.dataset.enhance = enhance;
      const tags = [];
      if (enhance) tags.push(ENHANCEMENTS[enhance].name);
      if (paid) tags.push('手气牌 +10底');
      if (recent.has(id)) tags.push('新摸');
      button.setAttribute('aria-label', tileName(kind) + (tags.length ? `，${tags.join('、')}` : ''));
      const face = make('span', '', 'mahjong-tile-face');
      face.innerHTML = mahjongTileSvg(kind);
      button.append(face);
      if (enhance) button.append(make('i', ENHANCEMENTS[enhance].tag, 'mahjong-tile-tag'));
      if (paid) button.append(make('i', '运', 'mahjong-tile-paid'));
      if (recent.has(id)) button.classList.add('is-recent');
      return button;
    }));
    renderSelection();
    if (focusedTile) hand.querySelector(`[data-tile="${focusedTile}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function renderJokers(game, blocked) {
    const jokers = game.jokers ?? [];
    find('joker-count').textContent = `锦囊 ${jokers.length} / ${MAX_JOKERS}`;
    const enhanced = game.enhancedCounts ?? {};
    const parts = [
      enhanced.gold ? `金×${enhanced.gold}` : '',
      enhanced.ruby ? `朱×${enhanced.ruby}` : '',
      enhanced.jade ? `翠×${enhanced.jade}` : '',
    ].filter(Boolean);
    find('deck-enhances').textContent = parts.length ? `已点化：${parts.join(' ')}` : '';

    const nodes = jokers.length
      ? jokers.map(id => {
        const joker = JOKERS[id];
        const card = make('div', '', `mahjong-joker is-${joker.rarity}`);
        const head = make('div', '', 'mahjong-joker-title');
        head.append(make('strong', joker.name), make('em', RARITY_LABELS[joker.rarity]));
        const desc = make('small', joker.description);
        const sell = make('button', `退换 +${jokerSellValue(id)} 积分`, 'button hang');
        sell.type = 'button';
        sell.dataset.sellJoker = id;
        sell.disabled = blocked;
        card.append(head, desc, sell);
        return card;
      })
      : [make('p', '过局后可在小铺收锦囊。', 'mahjong-joker-empty')];
    find('jokers').replaceChildren(...nodes);
  }

  function renderShop(game, blocked) {
    const shop = game.shop;
    if (!shop) return;
    const summary = shop.rewardSummary;
    find('shop-reward').textContent = summary
      ? `过局 +${summary.base} · 余手 +${summary.handsBonus} · 利息 +${summary.interest} = +${summary.total} 积分`
      : '';
    find('shop-notice').textContent = shop.notice || '';

    const jokerCards = shop.jokers.length
      ? shop.jokers.map(id => {
        const joker = JOKERS[id];
        const card = make('div', '', `mahjong-shop-card is-${joker.rarity}`);
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', joker.name), make('em', RARITY_LABELS[joker.rarity]));
        const desc = make('small', joker.description);
        const btn = make('button', `收下 · ${joker.cost} 积分`, 'button hang');
        btn.type = 'button';
        btn.dataset.buyJoker = id;
        btn.disabled = blocked || game.gold < joker.cost || game.jokers.length >= MAX_JOKERS;
        if (game.jokers.length >= MAX_JOKERS) btn.textContent = '锦囊栏已满';
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批锦囊已挑完，可点下方刷新。', 'mahjong-shop-empty')];
    find('shop-jokers').replaceChildren(...jokerCards);

    const planetCards = shop.planets.length
      ? shop.planets.map(id => {
        const meld = MELD_BY_ID[id];
        const stats = meldStats(id, game.levels);
        const card = make('div', '', 'mahjong-shop-card is-planet');
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', `${meld.name}牌谱`), make('em', `${stats.level}阶 → ${stats.level + 1}阶`));
        const desc = make('small', `永久 +${meld.levelChips} 底分、+${meld.levelMult} 倍`);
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
        const card = make('div', '', 'mahjong-shop-card is-tarot');
        const head = make('div', '', 'mahjong-card-head');
        head.append(make('strong', tarot.name), make('em', '点化符'));
        const desc = make('small', tarot.description);
        const btn = make('button', `施展 · ${tarot.cost} 积分`, 'button hang');
        btn.type = 'button';
        btn.dataset.buyTarot = id;
        btn.disabled = blocked || game.gold < tarot.cost;
        card.append(head, desc, btn);
        return card;
      })
      : [make('p', '这批点化符已用完。', 'mahjong-shop-empty')];
    find('shop-tarots').replaceChildren(...tarotCards);

    buttons.reroll.textContent = `刷新 · ${shop.rerollCost} 积分`;
    buttons.reroll.disabled = blocked || game.gold < shop.rerollCost;
    const nextBlind = BLINDS[game.round + 1];
    buttons['next-round'].textContent = nextBlind
      ? `赴${nextBlind.name}（目标 ${nextBlind.target} 分）`
      : '进入下一局';
    buttons['next-round'].disabled = blocked;
  }

  function renderRanking(topScores = []) {
    const ranking = find('ranking');
    ranking.hidden = !state;
    if (!state) return;
    const list = find('ranking-list');
    if (!topScores.length) {
      list.replaceChildren(make('li', '暂无上榜记录，打完一局即可入榜。', 'mahjong-ranking-empty'));
      return;
    }
    list.replaceChildren(...topScores.slice(0, 3).map((entry, index) => {
      const item = make('li', '', `mahjong-ranking-item is-rank-${index + 1}`);
      const rank = make('span', `第 ${index + 1} 名`, 'mahjong-ranking-pos');
      const score = make('strong', `${entry.points} 分`, 'mahjong-ranking-score');
      const metaParts = [`过 ${entry.cleared ?? 0}/${BLINDS.length} 局`];
      const dateText = formatRankingDate(entry.settledAt);
      if (dateText) metaParts.push(dateText);
      const meta = make('span', metaParts.join(' · '), 'mahjong-ranking-meta');
      item.append(rank, score, meta);
      return item;
    }));
  }

  function render() {
    const game = state?.game;
    const receipt = state?.receipt;
    const tickets = state?.tickets ?? 0;
    const playing = game?.phase === 'playing';
    const inShop = game?.phase === 'shop';
    const viewChanged = table.hidden !== !game || shop.hidden !== !inShop;
    const blocked = busy || Boolean(pending) || Boolean(confirmAction);
    find('balance').textContent = state ? `入场券 ${tickets} 张 · ${state.coins} 沙币` : '';
    closeButton.textContent = game ? '先回后院' : '回后院';
    status.textContent = busy ? '正在更新牌桌…' : message || (pending ? '上一笔操作尚未确认，请按原编号重试。'
      : state?.table === 'busy' ? '有访客正在打牌，结算后才能开新一把。本次未消耗入场券。' : '');
    retry.hidden = busy || (!pending && Boolean(state));
    retry.textContent = pending ? '重试本次操作' : '重试连接';
    buttons.restart.hidden = state?.table !== 'playing' && state?.table !== 'busy';
    buttons.restart.disabled = busy || Boolean(confirmAction);
    find('lobby').hidden = state?.table !== 'open';
    buttons.start.disabled = blocked || tickets < 1;
    buttons.start.textContent = tickets > 0 ? `使用入场券开局（剩 ${tickets} 张）` : '暂无花开半夏入场券';
    buyTicketButton.hidden = tickets > 0;
    table.hidden = !game;
    find('hud').hidden = !game;
    shop.hidden = !inShop;
    find('play-area').hidden = !playing;
    find('controls').hidden = !playing && !inShop;
    find('play-actions').hidden = !playing;
    find('shop-actions').hidden = !inShop;
    buttons.settle.hidden = !playing;
    find('receipt').hidden = !receipt;
    if (viewChanged) body.scrollTop = 0;

    if (receipt) {
      find('receipt-title').textContent = END_TITLES[receipt.reason];
      fillPairs(find('receipt-totals'), [
        ['已过局数', `${receipt.cleared}/${receipt.totalRounds ?? BLINDS.length}`],
        ['本场总分', String(receipt.points)],
        ['收入锦囊', `${receipt.jokersCount ?? 0} 枚`],
        ['入场券价值', `${receipt.entryFee} 沙币`],
        ['沙币返还', `${receipt.payout} 沙币`],
        ['净盈亏', `${receipt.net > 0 ? '+' : ''}${receipt.net} 沙币`],
      ]);
    }
    renderRanking(state?.topScores ?? []);
    if (!game) return;

    renderMeldGuide(game.levels ?? {});
    const blind = BLINDS[game.round] ?? BLINDS[0];
    find('round').textContent = inShop ? `${blind.name} · 已过局` : blind.name;
    find('score').textContent = String(game.roundPoints ?? 0);
    find('target').textContent = ` / ${blind.target} 分`;
    find('progress').max = blind.target;
    find('progress').value = Math.min(game.roundPoints ?? 0, blind.target);
    find('counts').replaceChildren(
      tableStat('积分', String(game.gold ?? 0), 'gold'),
      tableStat('总得分', String(game.points)),
      tableStat('可出牌', String(game.plays)),
      tableStat('可换牌', String(game.discards)),
      tableStat('余牌', String(game.deckCount)),
    );

    const bossNode = find('boss');
    if (game.boss && !inShop) {
      const mod = BOSS_MODIFIERS[game.boss];
      bossNode.hidden = false;
      bossNode.textContent = `本局考题 · ${mod.name}：${mod.description}`;
    } else {
      bossNode.hidden = true;
    }

    find('last-play').textContent = playing && game.lastPlay
      ? `上手 ${game.lastPlay.name}（${game.lastFamily}类）· ${game.lastPlay.score} 分 · 换类触发连势`
      : '';

    renderJokers(game, blocked);
    if (inShop) renderShop(game, blocked);
    if (playing) renderHand(game);
  }

  async function send(operation = { action: 'status' }) {
    if (busy) return null;
    busy = true;
    message = '';
    const mutation = operation.action !== 'status';
    if (mutation) setPending(operation);
    render();
    try {
      const response = await requestMahjong({ ...operation, token });
      if (operation.action === 'start') {
        localRun = createRun(operation.operationId);
        writeRun(localRun);
        state = { ...response, table: 'playing', game: publicRun(localRun), receipt: undefined };
      } else if (operation.action === 'settle') {
        localRun = null;
        writeRun(null);
        state = response;
      } else {
        state = localRun
          ? { ...response, table: 'playing', game: publicRun(localRun) }
          : response;
      }
      if (state.receipt?.reason === 'expired') dirtyWallet = true;
      if (mutation) {
        dirtyWallet = true;
        setPending(null);
        selection.clear();
      }
      return state;
    } catch (error) {
      if (error.snapshot?.table) {
        state = localRun
          ? { ...error.snapshot, table: 'playing', game: publicRun(localRun) }
          : error.snapshot;
        const ids = new Set(state.game?.hand.map(entry => entry.id));
        for (const id of selection) if (!ids.has(id)) selection.delete(id);
      }
      if (mutation && error.status >= 400 && error.status < 500) setPending(null);
      message = pending ? '这次操作的结果还未确认，请重试本次操作。' : error.message;
      return null;
    } finally {
      busy = false;
      render();
      if (!dialog.open && dirtyWallet) {
        dirtyWallet = false;
        syncWallet();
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
      operationId: localRun.settleOpId,
      points: localRun.points,
      cleared: localRun.cleared,
      jokersCount: localRun.jokers.length,
      reason,
    });
  }

  function act(action, details) {
    if (busy || (pending && action !== 'restart')) return;
    if (action === 'restart') {
      if (localRun) {
        localRun = null;
        writeRun(null);
        setPending(null);
        selection.clear();
        message = '';
        state = { ...(state ?? {}), table: 'open', game: undefined };
        render();
        return;
      }
      send({ action: 'restart', operationId: requestId() });
      return;
    }
    if (action === 'start') {
      send({ action: 'start', local: true, operationId: requestId(), walletRevision: state?.walletRevision ?? 0 });
      return;
    }
    if (!localRun) return;
    if (action === 'settle') {
      settleRun('left');
      return;
    }
    const next = { ...localRun };
    const { error, reason } = moveRun(next, { action, ...details });
    if (error) {
      message = error;
      render();
      return;
    }
    next.version += 1;
    next.updatedAt = Date.now();
    localRun = next;
    selection.clear();
    message = '';
    if (reason) {
      settleRun(reason);
      return;
    }
    writeRun(localRun);
    state = { ...(state ?? {}), table: 'playing', game: publicRun(localRun) };
    render();
  }

  function confirm(action) {
    confirmAction = action;
    const titles = { start: '使用入场券', restart: '放弃本局并重开', settle: '收手计算' };
    find('confirm-title').textContent = titles[action];
    find('confirm-action').textContent = action === 'start' ? '开局' : '确认';
    find('confirm-text').textContent = action === 'start'
      ? '使用 1 张「花开半夏入场券」开新局？过局可得积分，在小铺收锦囊、读牌谱、点化手牌。'
      : action === 'restart'
        ? '确定放弃之前的数据并重开？当前牌局进度、积分、锦囊与手牌将全部清空，不会返还入场券或沙币。'
        : '现在收手计算？本场得分会折算为沙币返还，当前锦囊与手牌将收起。';
    confirmation.showModal();
    render();
  }

  async function open({ useTicket = false, returnFocus = null } = {}) {
    lastTrigger = returnFocus;
    if (!dialog.open) {
      dialog.showModal();
      body.scrollTop = 0;
    }
    onToggle?.(true);
    try {
      token ??= getToken();
      pending = readPending();
      localRun = readRun();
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
      message = '已回到进行中的牌局，本次未消耗入场券。';
      render();
    }
  }

  dialog.addEventListener('close', () => {
    onToggle?.(false);
    dismissConfirm();
    if (guideDialog.open) guideDialog.close();
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
    lastTrigger = null;
    if (dirtyWallet) {
      dirtyWallet = false;
      syncWallet();
    }
  });
  closeButton.addEventListener('click', () => dialog.close());
  guideOpenButton.addEventListener('click', () => {
    if (!guideDialog.open) {
      guideDialog.showModal();
      guideDialog.querySelector('.mahjong-guide-body').scrollTop = 0;
    }
  });
  guideCloseButton.addEventListener('click', () => guideDialog.close());
  buyTicketButton.addEventListener('click', () => {
    lastTrigger = null;
    dialog.close();
    openShop?.();
  });
  hand.addEventListener('click', event => {
    const button = event.target.closest('[data-tile]');
    if (!button || button.disabled) return;
    const id = Number(button.dataset.tile);
    if (selection.has(id)) selection.delete(id);
    else if (selection.size < HAND_LIMIT) selection.add(id);
    else return;
    renderSelection();
  });
  find('jokers').addEventListener('click', event => {
    const button = event.target.closest('[data-sell-joker]');
    if (button && !button.disabled) act('sell-joker', { item: button.dataset.sellJoker });
  });
  shop.addEventListener('click', event => {
    const joker = event.target.closest('[data-buy-joker]');
    if (joker && !joker.disabled) return act('buy-joker', { item: joker.dataset.buyJoker });
    const planet = event.target.closest('[data-buy-planet]');
    if (planet && !planet.disabled) return act('buy-planet', { item: planet.dataset.buyPlanet });
    const tarot = event.target.closest('[data-buy-tarot]');
    if (tarot && !tarot.disabled) return act('buy-tarot', { item: tarot.dataset.buyTarot });
  });
  buttons.start.addEventListener('click', () => confirm('start'));
  buttons.restart.addEventListener('click', () => confirm('restart'));
  buttons.settle.addEventListener('click', () => confirm('settle'));
  buttons.draw.addEventListener('click', () => act('draw'));
  buttons.discard.addEventListener('click', () => act('discard', { ids: [...selection] }));
  buttons.play.addEventListener('click', () => act('play', { ids: [...selection] }));
  buttons.reroll.addEventListener('click', () => act('reroll'));
  buttons['next-round'].addEventListener('click', () => act('next-round'));
  buttons.hint.addEventListener('click', () => {
    const game = state?.game;
    if (!game || game.phase !== 'playing' || busy || pending) return;
    const suggestion = bestMeldInHand(game.hand, evalContext(game));
    selection.clear();
    if (suggestion) {
      for (const tile of suggestion.tiles) selection.add(tile.id);
      renderSelection();
      hand.scrollIntoView({ block: 'nearest' });
    } else {
      renderSelection();
      find('formula').replaceChildren(make('span', '当前手牌暂无成牌，可先免费换牌或加摸一张。', 'mahjong-placeholder'));
    }
  });
  buttons.clear.addEventListener('click', () => {
    selection.clear();
    renderSelection();
  });
  confirmation.addEventListener('cancel', event => {
    event.preventDefault();
    dismissConfirm();
  });
  find('cancel').addEventListener('click', dismissConfirm);
  find('confirm-action').addEventListener('click', () => {
    const action = confirmAction;
    dismissConfirm();
    if (action) act(action);
  });
  retry.addEventListener('click', () => send(pending ?? undefined));

  return { open, hasActive: () => Boolean(localRun ?? readRun()) };
}
