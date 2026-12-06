import { requestId, requestMahjong } from './shared-garden.js?v=3.5.0';
import { DRAW_FEE, DRAW_LIMIT, ENTRY_FEE, HAND_LIMIT, MELDS, PERKS, SUITS, TARGETS,
  evaluateMeld, tileName, tileRank, tileSuit, waitingTiles } from './mahjong-rules.mjs?v=1.0.0';

const TOKEN_KEY = 'garden-mahjong-token:v1';
const PENDING_KEY = 'garden-mahjong-pending:v1';
const END_TITLES = { cleared: '三关通关', failed: '本关未过', left: '已收手', expired: '牌桌超时，已结算' };

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function fillPairs(list, pairs) {
  list.replaceChildren(...pairs.flatMap(([key, value]) => [make('dt', key), make('dd', value)]));
}

function getToken() {
  const existing = localStorage.getItem(TOKEN_KEY);
  if (existing) return existing;
  const token = requestId();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}

export function mountMahjong(dialog, entry, chest, syncWallet) {
  const find = name => dialog.querySelector(`#mahjong-${name}`);
  const hand = find('hand');
  const status = find('status');
  const retry = find('retry');
  const selection = new Set();
  const buttons = Object.fromEntries(['start', 'draw', 'discard', 'play', 'settle'].map(action => [action, find(action)]));
  let token;
  let state;
  let pending;
  let busy = false;
  let dirtyWallet = false;
  let message = '';
  let confirmAction;

  find('melds').replaceChildren(...MELDS.flatMap(({ name, description, base, multiplier }) => {
    const term = make('dt', name);
    term.append(make('small', description));
    return [term, make('dd', `${base} × ${multiplier}`)];
  }));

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
    const restore = confirmAction;
    confirmAction = null;
    find('confirm').hidden = true;
    if (restore && document.activeElement?.closest('#mahjong-confirm')) buttons[restore].focus({ preventScroll: true });
  }

  function renderSelection() {
    const game = state?.game;
    if (!game) return;
    const selected = game.hand.filter(entry => selection.has(entry.id));
    const meld = evaluateMeld(selected, game.perks, game.lastFamily);
    const waiting = waitingTiles(selected, game.remaining, game.perks, game.lastFamily);
    const blocked = busy || Boolean(pending) || Boolean(confirmAction);
    const choosing = game.offers.length > 0;
    for (const button of hand.children) {
      button.setAttribute('aria-pressed', String(selection.has(Number(button.dataset.tile))));
      button.disabled = blocked || choosing;
    }
    buttons.draw.disabled = blocked || choosing || game.hand.length >= HAND_LIMIT || game.draws >= DRAW_LIMIT || state.coins < DRAW_FEE;
    buttons.discard.disabled = blocked || choosing || !game.discards || !selected.length || selected.length > 3;
    buttons.play.disabled = blocked || choosing || !meld;
    buttons.settle.disabled = blocked;
    const info = find('selection');
    info.textContent = choosing ? '选好强化后进入下一关。' : meld
      ? `${meld.name} · ${meld.base} × ${meld.multiplier} = ${meld.score} 分${meld.chain ? ' · 连势' : ''}${meld.boosts.length ? ' · ' + meld.boosts.join('、') : ''}`
      : selected.length ? `已选 ${selected.length} 张 · 还未组成牌型` : '选牌查看得分和听口';
    const waits = find('waits');
    waits.hidden = choosing || !selected.length || selected.length > 4;
    waits.replaceChildren(...(waits.hidden ? [] : [
      make('p', waiting.hits
        ? `听口 · ${waiting.hits}/${waiting.total} 张有效牌 · ${(waiting.chance * 100).toFixed(1)}% 命中`
        : '听口 · 再摸一张也暂时凑不成牌型'),
      ...waiting.matches.map(match => make('span', `${tileName(match.kind)} ×${match.count} · ${match.meld.name}`)),
    ]));
  }

  function renderHand(game) {
    const oldScroll = hand.scrollLeft;
    const focusedTile = document.activeElement?.dataset.tile;
    const sorted = [...game.hand].sort((a, b) => a.kind - b.kind || a.id - b.id);
    hand.replaceChildren(...sorted.map(({ id, kind, paid }) => {
      const suit = tileSuit(kind);
      const button = make('button', '', 'mahjong-tile');
      button.type = 'button';
      button.dataset.tile = id;
      button.dataset.suit = suit;
      button.setAttribute('aria-label', tileName(kind) + (paid ? '，付费摸来' : ''));
      button.append(make('strong', String(tileRank(kind))), make('span', SUITS[suit]));
      if (paid) button.classList.add('is-paid');
      return button;
    }));
    hand.scrollLeft = oldScroll;
    renderSelection();
    if (focusedTile) hand.querySelector(`[data-tile="${focusedTile}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function render() {
    const game = state?.game;
    const receipt = state?.receipt;
    const blocked = busy || Boolean(pending) || Boolean(confirmAction);
    find('balance').textContent = state ? `共享余额 · ${state.coins} 沙币` : '';
    status.textContent = busy ? '正在更新牌桌…' : message || (pending ? '上一笔操作尚未确认，请按原编号重试。'
      : state?.table === 'busy' ? '有访客正在打牌，结算后才能开新一把。' : '');
    retry.hidden = busy || (!pending && Boolean(state));
    retry.textContent = pending ? '重试本次操作' : '重试连接';
    find('lobby').hidden = state?.table !== 'open';
    buttons.start.disabled = blocked || (state?.coins ?? 0) < ENTRY_FEE;
    find('table').hidden = !game;
    find('receipt').hidden = !receipt;

    if (receipt) {
      find('receipt-title').textContent = END_TITLES[receipt.reason];
      fillPairs(find('receipt-totals'), [
        ['已过关', `${receipt.cleared}/3`], ['总积分', String(receipt.points)],
        ['开局费', `${receipt.entryFee} 沙币`], ['摸牌费', `${receipt.drawCost} 沙币`],
        ['返还', `${receipt.payout} 沙币`], ['净盈亏', `${receipt.net > 0 ? '+' : ''}${receipt.net} 沙币`],
      ]);
    }
    if (!game) return;
    find('round').textContent = `第 ${game.round + 1} / ${TARGETS.length} 关`;
    find('score').textContent = `${game.roundPoints} / ${TARGETS[game.round]} 分`;
    find('progress').max = TARGETS[game.round];
    find('progress').value = game.roundPoints;
    find('counts').textContent = `总分 ${game.points} · 出牌 ${game.plays} 次 · 弃牌 ${game.discards} 次 · 已摸 ${game.draws}/${DRAW_LIMIT} 张`;
    find('last-play').textContent = game.lastPlay ? `上一手 ${game.lastPlay.name} · +${game.lastPlay.score} 分` : '';
    const perks = find('perks');
    perks.hidden = !game.perks.length;
    perks.replaceChildren(...game.perks.map(id => {
      const item = make('li', PERKS[id].name);
      item.title = PERKS[id].description;
      item.setAttribute('aria-label', `${PERKS[id].name}，${PERKS[id].description}`);
      return item;
    }));
    find('offers').hidden = !game.offers.length;
    find('choices').replaceChildren(...game.offers.map(id => {
      const button = make('button', '', 'button hang');
      button.type = 'button';
      button.dataset.perk = id;
      button.disabled = blocked;
      button.append(make('strong', PERKS[id].name), make('small', PERKS[id].description));
      return button;
    }));
    renderHand(game);
  }

  async function send(operation = { action: 'status' }) {
    if (busy) return;
    busy = true;
    message = '';
    const mutation = operation.action !== 'status';
    if (mutation) setPending(operation);
    render();
    try {
      state = await requestMahjong({ ...operation, token });
      if (state.receipt?.reason === 'expired') dirtyWallet = true;
      if (mutation) {
        dirtyWallet = true;
        setPending(null);
        selection.clear();
      }
    } catch (error) {
      if (error.snapshot?.table) {
        state = error.snapshot;
        const ids = new Set(state.game?.hand.map(entry => entry.id));
        for (const id of selection) if (!ids.has(id)) selection.delete(id);
      }
      // 超时或服务端故障可能发生在存档成功后，用原编号重试。
      if (mutation && error.status >= 400 && error.status < 500) setPending(null);
      message = pending ? '这次操作的结果还未确认，请重试本次操作。' : error.message;
    } finally {
      busy = false;
      render();
      if (!dialog.open && dirtyWallet) {
        dirtyWallet = false;
        syncWallet();
      }
    }
  }

  function act(action, details) {
    if (busy || pending) return;
    const operation = { action, operationId: requestId(), ...details };
    if (action === 'start') {
      operation.walletRevision = state.walletRevision;
    } else {
      if (!state?.game) return;
      operation.runId = state.game.id;
      operation.version = state.game.version;
    }
    send(operation);
  }

  function confirm(action) {
    confirmAction = action;
    find('confirm-text').textContent = action === 'start'
      ? '花 20 沙币开一把？开局后每摸一张还需要 1 沙币。'
      : '现在结算？本把积分会换成沙币，剩余手牌将清空。';
    find('confirm').hidden = false;
    find('cancel').focus({ preventScroll: true });
    render();
  }

  entry.addEventListener('click', () => {
    chest.close();
    dialog.showModal();
    try {
      token ??= getToken();
      pending = readPending();
      send();
    } catch {
      message = '浏览器无法保存续局凭证，请允许本站保存数据后再进入。';
      render();
      retry.hidden = true;
    }
  });
  dialog.addEventListener('close', () => {
    dismissConfirm();
    if (!chest.open) chest.showModal();
    entry.focus({ preventScroll: true });
    if (dirtyWallet) {
      dirtyWallet = false;
      syncWallet();
    }
  });
  dialog.querySelector('#close-mahjong').addEventListener('click', () => dialog.close());
  hand.addEventListener('click', event => {
    const button = event.target.closest('[data-tile]');
    if (!button || button.disabled) return;
    const id = Number(button.dataset.tile);
    if (selection.has(id)) selection.delete(id);
    else if (selection.size < 5) selection.add(id);
    else return;
    renderSelection();
  });
  buttons.start.addEventListener('click', () => confirm('start'));
  buttons.settle.addEventListener('click', () => confirm('settle'));
  buttons.draw.addEventListener('click', () => act('draw'));
  buttons.discard.addEventListener('click', () => act('discard', { ids: [...selection] }));
  buttons.play.addEventListener('click', () => act('play', { ids: [...selection] }));
  find('choices').addEventListener('click', event => {
    const choice = event.target.closest('[data-perk]');
    if (choice && !choice.disabled) act('choose', { perk: choice.dataset.perk });
  });
  find('cancel').addEventListener('click', () => { dismissConfirm(); render(); });
  find('confirm-action').addEventListener('click', () => {
    const action = confirmAction;
    dismissConfirm();
    if (action) act(action);
  });
  retry.addEventListener('click', () => send(pending ?? undefined));
}
