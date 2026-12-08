import { requestId, requestShashaMatch } from './shared-garden.js?v=3.5.5';
import { shashaImage } from './shasha-art.js?v=1.0.0';
import {
  CELL_COUNT, SIZE, TILE_IDS, STAGE_COUNT, TICKET_ID, ENTRY_FEE, RULES_VERSION,
  adjacent, applyMove, goalProgress, hint, replayRun, stageOptions, totalScore,
} from './shasha-match-engine.mjs?v=1.0.0';

const STORAGE = 'garden-shasha-match:v1';
const STAGES = ['银杏树下', '院中小径', '河边听风', '风铃小摊', '沙沙的小篮子', '走过小木桥', '晚风起', '给沙沙挂风铃'];
const TILES = ['银杏', '月牙', '星星', '锦鲤', '铃兰', '风车'];
const SPECIALS = { row: ['↔', '清一横排'], col: ['↕', '清一竖列'], area: ['✣', '清周围九格'], color: ['✧', '清同类挂件'] };
const GOALS = { tiles: '消除棋子', specials: '触发特殊风铃', leaves: '扫掉落叶', cascades: '下落连消' };
const STORIES = {
  2: ['沙沙在石凳旁等你，沿河岸慢慢找吧。', '河边积了更多落叶，扫开它们也许能找到挂件。'],
  4: ['小花替沙沙看着篮子，挑够两种挂件就回来。', '沙沙想把风铃串得更满，这条路要多找几枚挂件。'],
  6: ['陪沙沙等一阵晚风，听听挂件相碰的声音。', '沿着风大的小径走，试着让更多挂件一起响。'],
};
const goalName = goal => goal.type === 'collect' ? '收集' + TILES[goal.color] : GOALS[goal.type];
const number = value => value.toLocaleString('zh-CN');
const end = run => run?.phase === 'won' || run?.phase === 'lost';

function readSave() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE);
    const saved = JSON.parse(raw);
    if (saved?.token && Array.isArray(saved.moves)) return { saved, raw };
  } catch { /* 存储不可用时仍可看大厅。 */ }
  return { saved: { token: requestId(), active: null, moves: [], pending: null }, raw };
}

function node(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function mountShashaMatch(dialog, { applyWallet, openShop, onToggle, getShashaOutfit }) {
  const find = key => dialog.querySelector('[data-match="' + key + '"]');
  const board = find('board');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const timeFormat = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  let { saved, raw } = readSave();
  let run;
  let wallet;
  let result;
  let returnFocus;
  let selected = null;
  let marked = [];
  let focusIndex = 0;
  let sound;
  let muted = true;
  let busy = false;
  let animation = 0;
  let animating = false;
  let pointer;
  let drag;
  let tileAnimations = [];
  let ignoreClick = false;
  let retryAction;
  let message = '';
  const cells = Array.from({ length: CELL_COUNT }, (_, index) => {
    if (index % SIZE === 0) {
      const row = node('div', '', 'shasha-match-row');
      row.setAttribute('role', 'row');
      board.append(row);
    }
    const cell = node('div', '', 'shasha-match-cell');
    cell.setAttribute('role', 'gridcell');
    const button = node('button', '', 'shasha-match-tile');
    button.type = 'button';
    button.dataset.index = index;
    button.tabIndex = index ? -1 : 0;
    button.setAttribute('aria-pressed', 'false');
    const art = node('span', '', 'shasha-match-art');
    const badge = node('span', '', 'shasha-match-special');
    art.setAttribute('aria-hidden', 'true');
    badge.setAttribute('aria-hidden', 'true');
    button.append(art, badge);
    cell.append(button);
    board.lastElementChild.append(cell);
    return { button, badge, cell };
  });

  function say(text = '', retry) {
    find('status').textContent = text;
    find('status').hidden = !text;
    find('retry').hidden = !retry;
    retryAction = retry;
  }

  function restore() {
    const active = saved.active;
    run = active?.rulesVersion === RULES_VERSION ? replayRun(active.seed, saved.moves) : null;
  }

  function persist(next) {
    try {
      const existing = localStorage.getItem(STORAGE);
      if (raw !== undefined && existing !== raw) {
        ({ saved, raw } = readSave());
        restore();
        say('另一标签页更新了这一轮，已读取最新进度。', sync);
        render();
        return false;
      }
      const json = JSON.stringify(next);
      localStorage.setItem(STORAGE, json);
      raw = json;
      saved = next;
      return true;
    } catch {
      say('浏览器暂时存不了进度，请恢复本地存储后重试。');
      return false;
    }
  }

  function renderBoard(frame = run) {
    for (const [index, { button, badge, cell }] of cells.entries()) {
      const { color, special } = frame.board[index];
      const leaf = frame.leaves.includes(index);
      const cleared = frame.cleared?.has?.(index) ?? false;
      const offset = frame.offsets?.[index] ?? 0;
      const chosen = selected === index;
      cell.classList.toggle('has-leaf', leaf);
      cell.classList.toggle('is-hinted', marked.includes(index));
      button.dataset.tile = TILE_IDS[color];
      button.classList.toggle('is-clearing', cleared);
      button.classList.toggle('is-falling', offset > 0);
      button.style.setProperty('--fall', String(offset));
      button.tabIndex = index === focusIndex ? 0 : -1;
      button.setAttribute('aria-pressed', String(chosen));
      button.setAttribute('aria-label', [
        '第 ' + (Math.floor(index / SIZE) + 1) + ' 行，第 ' + (index % SIZE + 1) + ' 列',
        TILES[color], special && SPECIALS[special][1], leaf && '下方有落叶',
      ].filter(Boolean).join('，'));
      badge.textContent = special ? SPECIALS[special][0] : '';
      badge.hidden = !special;
    }
  }

  function dataList(list, values) {
    list.replaceChildren(...values.map(([term, value]) => {
      const item = document.createElement('div');
      item.append(node('dt', term), node('dd', value));
      return item;
    }));
  }

  function render() {
    const page = result || end(run) || saved.pending?.action === 'abandon' ? 'result' : !run
      ? 'lobby' : run.phase === 'between' ? 'route' : 'game';
    for (const view of ['lobby', 'game', 'route', 'result']) find(view).hidden = view !== page;
    dialog.dataset.page = page;
    if (page === 'lobby') {
      find('wallet').textContent = wallet
        ? '持有 ' + wallet.tickets + ' 张入场券 · ' + number(wallet.coins) + ' 沙币'
        : '入场券每张 ' + ENTRY_FEE + ' 沙币';
      find('start').disabled = busy || Boolean(saved.pending) || Boolean(saved.active) || !(wallet?.tickets > 0);
      const ranks = wallet?.top ?? [];
      find('ranking').replaceChildren(...ranks.map(entry => node('li',
        number(entry.score) + ' 分 · ' + entry.cleared + '/' + STAGE_COUNT + ' 关 · ' + timeFormat.format(entry.settledAt))));
      find('rank-empty').hidden = !wallet || ranks.length > 0;
      return;
    }
    if (page === 'result') {
      const outcome = result?.outcome ?? run?.phase;
      find('result-title').textContent = outcome === 'won' ? '风铃挂好啦' : outcome === 'lost' ? '今天先捡到这里'
        : '本轮已放弃';
      if (!result) find('result-title').textContent = '等待确认结算';
      find('result-message').textContent = outcome === 'won' ? '我把风铃挂在银杏树上啦。谢谢你陪我走这一圈。'
        : outcome === 'lost' ? '今天就先捡到这里吧，我把找回来的挂件收好啦。' : '';
      dataList(find('receipt'), [
        ['本轮总分', number(result?.score ?? (run ? totalScore(run) : 0))],
        ['过关', (result?.cleared ?? run?.cleared ?? 0) + '/' + STAGE_COUNT],
        ['实返沙币', result ? number(result.payout) : '待确认'],
        ['净收益', result ? (result.net > 0 ? '+' : '') + number(result.net) : '待确认'],
      ]);
      find('lobby-return').hidden = !result;
      return;
    }
    if (page === 'route') {
      const stories = STORIES[run.stage];
      find('route-title').textContent = '第 ' + (run.stage + 1) + ' 关 · ' + STAGES[run.stage];
      find('route-message').textContent = '前一关已完成 · 本轮 ' + number(totalScore(run)) + ' 分';
      find('choices').replaceChildren(...stageOptions(run).map((option, choice) => {
        const button = node('button', '', 'shasha-match-choice');
        button.type = 'button';
        button.append(
          node('strong', !stories ? '继续找风铃' : choice ? '挑战路线 · 达标多 250 分' : '普通路线'),
          node('span', option.steps + ' 步 · ' + option.goals.map(goal => goalName(goal) + ' ' + goal.target).join('、')),
        );
        if (stories) button.append(node('span', stories[choice], 'shasha-match-message'));
        button.addEventListener('click', () => play([choice], true));
        return button;
      }));
      return;
    }
    find('stage').textContent = '第 ' + (run.stage + 1) + ' 关 · ' + STAGES[run.stage];
    find('steps').textContent = run.steps;
    find('score').textContent = number(totalScore(run));
    find('goals').replaceChildren(...run.goals.map(goal => {
      const current = Math.min(goal.target, goalProgress(run, goal));
      const item = node('li', goalName(goal) + ' ' + current + '/' + goal.target);
      item.classList.toggle('is-met', current === goal.target);
      return item;
    }));
    find('play-message').textContent = message;
    renderBoard();
  }

  async function send(action) {
    if (busy) return;
    busy = true;
    render();
    const rawAtSend = raw;
    try {
      const runId = action === 'start' ? saved.pending.runId : saved.active?.id ?? saved.pending?.runId;
      const response = await requestShashaMatch({
        action, token: saved.token, runId, rulesVersion: saved.active?.rulesVersion ?? RULES_VERSION,
        ...(action === 'start' && { walletRevision: saved.pending.walletRevision }),
        ...(action === 'settle' && { moves: saved.moves }),
      });
      wallet = response;
      if (response.wallet) applyWallet(response.wallet);
      if (raw !== rawAtSend) return;
      if (response.receipt) {
        if (persist({ ...saved, active: null, moves: [], pending: null, receipt: response.receipt })) {
          run = null;
          result = response.receipt;
        } else return;
      } else if (response.active) {
        if (saved.active?.id !== response.active.id || saved.pending?.action === 'start') {
          const same = saved.active?.id === response.active.id;
          if (!persist({ ...saved, active: response.active, moves: same ? saved.moves : [], pending: null, receipt: null })) return;
          restore();
          result = null;
          if (run && saved.moves.length === 0) marked = hint(run.board) ?? [];
        }
      } else if (action === 'status' && saved.active) {
        say('服务器上找不到这一轮的续局记录。', sync);
        return;
      }
      if (saved.active && !run) {
        if (saved.active.rulesVersion === RULES_VERSION) {
          say('本机的游玩记录已损坏，可以用这轮已核销的门票从第一关恢复。', () => {
            if (!persist({ ...saved, moves: [] })) return;
            restore();
            marked = hint(run.board) ?? [];
            say();
            render();
          });
        } else say('这轮使用了其他版本的规则，请刷新页面重试。', sync);
        return;
      }
      if (action === 'status' && saved.pending?.action === 'start') {
        say('上次开局尚未确认。', () => send('start'));
      } else say();
    } catch (error) {
      if (raw !== rawAtSend) return;
      if (action === 'start' && error.status === 409) {
        const snapshot = error.snapshot;
        wallet = snapshot;
        if (snapshot.active) {
          if (persist({ ...saved, active: snapshot.active, pending: null, moves: [], receipt: null })) {
            restore();
            result = null;
          }
        } else persist({ ...saved, pending: null });
        say(error.message, sync);
      } else {
        say(end(run) ? '沙沙先把成绩记在这儿，连上小院后可以重试结算。' : error.message, () => send(action));
      }
    } finally {
      busy = false;
      render();
    }
  }

  function sync() {
    if (saved.pending?.action === 'abandon') return send('abandon');
    if (end(run)) return send('settle');
    if (run && !navigator.onLine) return;
    return send('status');
  }

  function ring(wave) {
    if (muted || sound?.state !== 'running') return;
    const tone = sound.createOscillator();
    const gain = sound.createGain();
    const start = sound.currentTime;
    tone.type = 'sine';
    tone.frequency.value = 660 + 110 * Math.min(wave, 4);
    gain.gain.setValueAtTime(0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    tone.connect(gain).connect(sound.destination);
    tone.start(start);
    tone.stop(start + 0.15);
  }

  function tileShift(from, to) {
    const start = cells[from].cell.getBoundingClientRect();
    const end = cells[to].cell.getBoundingClientRect();
    return { x: end.left - start.left, y: end.top - start.top };
  }

  function showDrag(next) {
    if (drag?.from !== next?.from || drag?.to !== next?.to) {
      for (const index of [drag?.from, drag?.to]) {
        if (index === undefined) continue;
        const { button, cell } = cells[index];
        button.style.removeProperty('transform');
        cell.classList.remove('is-drag-source', 'is-drag-target');
      }
      if (next) {
        cells[next.from].cell.classList.add('is-drag-source');
        if (next.to !== undefined) cells[next.to].cell.classList.add('is-drag-target');
      }
    }
    drag = next;
    if (!drag || reduced.matches) return;
    const { from, to, x, y } = drag;
    cells[from].button.style.transform = translate(x, y);
    if (to !== undefined) cells[to].button.style.transform = translate(-x, -y);
  }

  function translate(x, y) {
    return 'translate(' + x + 'px, ' + y + 'px)';
  }

  function resetMotion() {
    for (const effect of tileAnimations) effect.cancel();
    tileAnimations = [];
    showDrag(null);
  }

  async function slide(from, to, valid, retract = false) {
    if (reduced.matches || !cells[from].button.animate) {
      resetMotion();
      return;
    }
    const current = drag?.from === from ? drag : null;
    const start = current && (to === undefined || current.to === to) ? current : { x: 0, y: 0 };
    const shift = retract ? { x: 0, y: 0 } : tileShift(from, to);
    showDrag({ from, to, x: start.x, y: start.y });
    const rebound = !valid && !retract;
    tileAnimations = (to === undefined ? [from] : [from, to]).map((index, i) => {
      const direction = i === 0 ? 1 : -1;
      const frames = [
        { transform: translate(start.x * direction, start.y * direction) },
        { transform: translate(shift.x * direction, shift.y * direction) },
      ];
      if (rebound) {
        frames[1].offset = .5;
        frames.push({ transform: translate(0, 0) });
      }
      return cells[index].button.animate(frames, {
        duration: rebound ? 240 : 130,
        easing: rebound ? 'ease-in-out' : 'ease-out',
        fill: 'both',
      });
    });
    await Promise.allSettled(tileAnimations.map(effect => effect.finished));
  }

  async function play(move, fromRoute = false) {
    if (animating || busy || !run || saved.pending) {
      if (!animating) resetMotion();
      return;
    }
    const frames = [];
    const valid = applyMove(run, move, frame => frames.push({ ...frame, board: [...frame.board] }));
    selected = null;
    if (valid && !persist({ ...saved, moves: [...saved.moves, move] })) {
      resetMotion();
      restore();
      render();
      return;
    }
    message = '';
    marked = fromRoute && run.stage === 3 ? [2, 9] : [];
    const id = ++animation;
    animating = true;
    if (!fromRoute) {
      await slide(move[0], move[1], valid);
      if (id !== animation) return;
      resetMotion();
    }
    if (!valid) {
      animating = false;
      message = '这一步还连不起来，换两个挂件试试。';
      render();
      return;
    }
    let waves = 0;
    let shuffled = false;
    for (const frame of frames) {
      waves = Math.max(waves, frame.wave ?? 0);
      shuffled ||= Boolean(frame.shuffled);
      if (frame.cleared) ring(frame.wave);
      if (reduced.matches) continue;
      renderBoard(frame);
      await new Promise(resolve => setTimeout(resolve, frame.offsets ? 170 : 100));
      if (id !== animation) return;
    }
    animating = false;
    message = shuffled ? '沙沙重新摆好了挂件，接着找吧。' : waves > 1 ? waves + ' 波连消！'
      : fromRoute && run.stage === 3 ? '试试交换高亮的挂件，凑出一个四连。' : '';
    render();
    if (run.phase === 'playing' && fromRoute) cells[focusIndex].button.focus({ preventScroll: true });
    if (run.phase === 'between') find('route-title').focus({ preventScroll: true });
    if (end(run)) {
      find('result-title').focus({ preventScroll: true });
      void send('settle');
    }
  }

  function select(index) {
    if (pointer || animating || run?.phase !== 'playing') return;
    focusIndex = index;
    if (selected !== null && adjacent(selected, index)) {
      void play([selected, index]);
      return;
    }
    selected = selected === index ? null : index;
    marked = [];
    renderBoard();
  }

  function abandon() {
    if (busy || animating || !run || end(run) || !window.confirm('放弃这轮消消乐？这张入场券已使用，本轮返还 0 沙币。')) return;
    if (persist({ ...saved, pending: { action: 'abandon' } })) void send('abandon');
  }

  board.addEventListener('click', event => {
    const button = event.target.closest('button[data-index]');
    if (button && (!ignoreClick || event.detail === 0)) select(Number(button.dataset.index));
  });
  board.addEventListener('keydown', event => {
    const button = event.target.closest('button[data-index]');
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -SIZE, ArrowDown: SIZE };
    if (!button || !Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const from = Number(button.dataset.index);
    const to = from + offsets[event.key];
    if (!adjacent(from, to) || animating) return;
    focusIndex = to;
    cells[to].button.focus({ preventScroll: true });
    renderBoard();
  });
  board.addEventListener('pointerdown', event => {
    const button = event.target.closest('button[data-index]');
    if (!button || !event.isPrimary || event.button !== 0 || animating || busy || run?.phase !== 'playing') return;
    ignoreClick = false;
    const { x, y } = tileShift(0, SIZE + 1);
    pointer = {
      id: event.pointerId, index: Number(button.dataset.index),
      x: event.clientX, y: event.clientY, stepX: x, stepY: y,
    };
    button.setPointerCapture(event.pointerId);
  });

  function dragPosition(event) {
    const { x, y, index, stepX, stepY } = pointer;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const delta = horizontal ? dx : dy;
    const step = horizontal ? stepX : stepY;
    const neighbor = index + Math.sign(delta) * (horizontal ? 1 : SIZE);
    const to = adjacent(index, neighbor) ? neighbor : undefined;
    const distance = to === undefined ? Math.min(step * .2, Math.abs(delta) * .25) : Math.min(step, Math.abs(delta));
    return {
      from: index, to, distance: Math.abs(delta), threshold: Math.min(15, step * .34),
      x: horizontal ? distance * Math.sign(delta) : 0,
      y: horizontal ? 0 : distance * Math.sign(delta),
    };
  }

  async function releaseDrag() {
    if (!drag) return;
    const id = ++animation;
    animating = true;
    // 取消时只把当前位移收回，不提交棋盘操作。
    await slide(drag.from, drag.to, false, true);
    if (id !== animation) return;
    resetMotion();
    animating = false;
  }

  board.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const position = dragPosition(event);
    if (position.distance < 4) {
      showDrag(null);
      return;
    }
    pointer.moved = true;
    showDrag(position);
  });
  board.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const position = dragPosition(event);
    ignoreClick = pointer.moved || position.distance >= 4;
    pointer = null;
    const { from, to, distance, threshold } = position;
    if (distance >= threshold && to !== undefined) {
      showDrag(position);
      focusIndex = to;
      void play([from, to]);
    } else {
      void releaseDrag();
    }
  });
  function cancelPointer(event) {
    if (pointer?.id !== event.pointerId) return;
    pointer = null;
    void releaseDrag();
  }
  board.addEventListener('pointercancel', cancelPointer);
  board.addEventListener('lostpointercapture', cancelPointer);
  find('hint').addEventListener('click', () => {
    if (animating || run?.phase !== 'playing') return;
    marked = hint(run.board) ?? [];
    selected = null;
    if (marked.length) {
      focusIndex = marked[0];
      const coordinates = marked.map(index => '第 ' + (Math.floor(index / SIZE) + 1) + ' 行第 ' + (index % SIZE + 1) + ' 列');
      message = '试试交换' + coordinates.join('和') + '。';
    }
    render();
  });
  find('sound').addEventListener('click', async () => {
    if (muted) {
      try {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        sound ??= new Audio();
        await sound.resume();
        muted = false;
        ring(1);
      } catch {
        message = '当前浏览器暂时无法播放风铃声。';
        render();
      }
    } else muted = true;
    find('sound').setAttribute('aria-pressed', String(!muted));
  });
  find('start').addEventListener('click', () => {
    if (busy || saved.pending || saved.active || !wallet?.tickets
      || !window.confirm('使用一张入场券，陪沙沙找一轮风铃挂件？')) return;
    if (persist({ ...saved, pending: { action: 'start', runId: requestId(), walletRevision: wallet.walletRevision } })) {
      void send('start');
    }
  });
  find('abandon').addEventListener('click', abandon);
  find('abandon-route').addEventListener('click', abandon);
  find('retry').addEventListener('click', () => retryAction?.());
  find('close').addEventListener('click', () => dialog.close());
  find('shop').addEventListener('click', () => {
    returnFocus = null;
    dialog.close();
    void openShop(TICKET_ID);
  });
  find('lobby-return').addEventListener('click', () => {
    if (!persist({ ...saved, receipt: null })) return;
    result = null;
    render();
    (find('start').disabled ? find('shop') : find('start')).focus({ preventScroll: true });
    void sync();
  });
  dialog.addEventListener('close', () => {
    animation += 1;
    resetMotion();
    animating = false;
    pointer = null;
    ignoreClick = false;
    onToggle(false);
    returnFocus?.focus({ preventScroll: true });
  });
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE || event.newValue === raw) return;
    animation += 1;
    resetMotion();
    pointer = null;
    animating = false;
    ({ saved, raw } = readSave());
    restore();
    result = saved.receipt ?? null;
    selected = null;
    marked = [];
    if (dialog.open) {
      say('另一标签页更新了这一轮，已读取最新进度。', sync);
      render();
    }
  });
  window.addEventListener('online', () => {
    if (dialog.open && !animating && !pointer) void sync();
  });
  function dress(outfit) {
    if (!dialog.open) return;
    const portrait = find('portrait');
    const src = shashaImage('idle', outfit);
    if (portrait.src === src) return;
    portrait.onerror = () => {
      portrait.onerror = null;
      portrait.src = shashaImage('idle');
    };
    portrait.src = src;
  }

  return {
    open(focus) {
      if (dialog.open) return;
      returnFocus = focus;
      if (raw === undefined) ({ saved, raw } = readSave());
      restore();
      result = saved.receipt ?? null;
      marked = run?.stage === 0 && saved.moves.length === 0 ? hint(run.board) ?? [] : [];
      selected = null;
      message = '';
      say();
      render();
      dialog.showModal();
      dress(getShashaOutfit());
      onToggle(true);
      void sync();
    },
    dress,
  };
}
