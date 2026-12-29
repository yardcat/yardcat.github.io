import {
  KITCHEN_RUSH, KITCHEN_RUSH_GUESTS, KITCHEN_RUSH_DISHES, kitchenRushClaimedToday,
} from './kitchen-rush-rules.mjs?v=1.0.1';
import {
  createRushRound, rushAdvance, rushChop, rushComboMultiplier, rushDiscardDish, rushFinishBurner, rushPickup,
  rushRecipe, rushResult, rushSelectTicket, rushServeDish, rushStartCook, rushStoveAction, rushTargetDish,
} from './kitchen-rush-engine.mjs?v=1.0.1';

const PASS_SIZE = KITCHEN_RUSH.passSize;
const GUEST_ATLAS_COLS = 7;
const GUEST_ATLAS_ROWS = 4;
const RUSH_RANKS = ['手忙脚乱', '初出茅庐', '小铺好手', '掌勺大师'];
const clockLabel = ms => `${Math.max(0, Math.ceil(ms / 1000))} 秒`;

function dishHtml(id, extra = '') {
  const index = KITCHEN_RUSH_DISHES.indexOf(id);
  const variant = index >= 24 ? ' is-garden' : index >= 16 ? ' is-ranch' : index >= 8 ? ' is-extra' : '';
  const x = (index % 4) / 3 * 100;
  const y = Math.floor(index % 8 / 4) * 100;
  return `<span class="kitchen-dish-sprite rush-dish${variant}${extra ? ` ${extra}` : ''}" style="background-position:${x}% ${y}%" aria-hidden="true"></span>`;
}

function avatarHtml(index) {
  const i = ((index % KITCHEN_RUSH_GUESTS.length) + KITCHEN_RUSH_GUESTS.length) % KITCHEN_RUSH_GUESTS.length;
  const x = (i % GUEST_ATLAS_COLS) / (GUEST_ATLAS_COLS - 1) * 100;
  const y = Math.floor(i / GUEST_ATLAS_COLS) / (GUEST_ATLAS_ROWS - 1) * 100;
  return `<span class="kitchen-guest-avatar rush-avatar" style="background-position:${x}% ${y}%" aria-hidden="true"></span>`;
}

function createAudio() {
  let ctx = null;
  function context() {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }
  function tone(freq, duration, { type = 'sine', gain = .03, slide = 0, delay = 0 } = {}) {
    try {
      const audio = context();
      if (!audio) return;
      const start = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const env = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + duration);
      env.gain.setValueAtTime(.0001, start);
      env.gain.exponentialRampToValueAtTime(gain, start + .012);
      env.gain.exponentialRampToValueAtTime(.0001, start + duration);
      osc.connect(env).connect(audio.destination);
      osc.start(start);
      osc.stop(start + duration + .03);
    } catch { /* 静音或旧浏览器不影响操作。 */ }
  }
  function noise(duration, { gain = .04, freq = 1800, q = .8, delay = 0 } = {}) {
    try {
      const audio = context();
      if (!audio) return;
      const sampleRate = audio.sampleRate;
      const buffer = audio.createBuffer(1, Math.max(1, Math.floor(sampleRate * duration)), sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const t = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.min(1, t * 12) * Math.min(1, (1 - t) * 6);
      }
      const start = audio.currentTime + delay;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const env = audio.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      env.gain.value = gain;
      source.connect(filter).connect(env).connect(audio.destination);
      source.start(start);
    } catch { /* 同上。 */ }
  }
  const arp = (notes, step = .07, opts = {}) => notes.forEach((freq, i) => tone(freq, step * 2.2, { ...opts, delay: i * step }));
  return {
    tap: () => tone(560, .05, { type: 'triangle', gain: .018 }),
    pickup: () => { noise(.07, { freq: 760, gain: .03 }); tone(430, .08, { gain: .025, delay: .02 }); },
    chop: hit => { noise(.055, { freq: 320 + hit * 130, q: 1.2, gain: .045 }); tone(170 + hit * 34, .06, { type: 'square', gain: .014 }); },
    chopped: () => arp([660, 880], .06, { type: 'triangle', gain: .03 }),
    sizzle: () => { noise(.38, { freq: 2500, q: .45, gain: .035 }); tone(220, .1, { type: 'sawtooth', gain: .012 }); },
    ready: () => arp([1046, 1318], .08, { type: 'triangle', gain: .032 }),
    warning: () => arp([466, 415], .07, { type: 'triangle', gain: .024 }),
    plated: perfect => perfect ? arp([784, 988, 1318], .055, { type: 'triangle', gain: .03 }) : tone(700, .08, { type: 'triangle', gain: .028 }),
    serve: (combo, completed, perfect) => {
      if (perfect) tone(1568, .12, { type: 'triangle', gain: .024 });
      tone(523, .1, { type: 'triangle', gain: .028 });
      tone(659, .12, { gain: .024, delay: .05 });
      if (completed) tone(Math.min(1568, 784 + combo * 45), .18, { gain: .028, delay: .1 });
    },
    error: () => tone(185, .11, { type: 'sawtooth', gain: .018, slide: -35 }),
    burn: () => { noise(.45, { freq: 1100, q: .35, gain: .045 }); tone(150, .3, { type: 'sawtooth', gain: .02, slide: -70 }); },
    expire: () => arp([392, 311, 247], .09, { type: 'triangle', gain: .024 }),
    arrive: () => tone(740, .05, { gain: .012 }),
    peak: () => arp([392, 523, 659], .08, { type: 'triangle', gain: .028 }),
    finish: () => arp([523, 659, 784, 1046], .1, { type: 'triangle', gain: .03 }),
  };
}

export function createKitchenRush(body, { el, now, getSnapshot, run, onOrders }) {
  const root = el('section', 'kitchen-rush');
  root.tabIndex = -1;
  root.setAttribute('aria-label', '掌勺大作战');
  const sound = createAudio();

  let active = false;
  let screen = 'intro';
  let round = null;
  let paused = false;
  let raf = 0;
  let lastFrame = 0;
  let note = '';
  let feedback = null;
  let result = null;
  let bestBefore = 0;
  let localBest = 0;
  let submitting = false;
  let submitState = 'idle';
  let submitReward = 0;
  let submitNote = '';
  let refs = {};
  let ticketRefs = [];
  let burnerRefs = [];

  const rushRecord = () => getSnapshot()?.growth?.kitchen?.rush ?? null;
  const nameOf = id => rushRecipe(id)?.name ?? id;

  /* ---------- 渲染 ---------- */

  function introHtml() {
    const rush = rushRecord();
    const best = Math.max(rush?.bestScore ?? 0, localBest);
    const claimed = Boolean(rush && kitchenRushClaimedToday(rush, now()));
    const stars = [3, 2, 1].map(n => `${n}★ ${KITCHEN_RUSH.starScores[n]}`).join(' · ');
    const rewards = [3, 2, 1].map(n => `${n}★ +${KITCHEN_RUSH.rewards[n]}`).join(' / ');
    const bestLine = best > 0
      ? `<div class="rush-best"><small>最佳营业额</small><strong>${best}</strong><span>上菜 ${rush?.bestDishes ?? 0} 道 · 最高 ${rush?.bestCombo ?? 0} 连击</span></div>`
      : '<div class="rush-best is-empty"><small>最佳营业额</small><strong>—</strong><span>还没开过张</span></div>';
    return `<div class="rush-intro">
      <div class="rush-hero">
        <div class="rush-hero-copy">
          <span class="rush-kicker">午市高峰 · ${Math.round(KITCHEN_RUSH.durationMs / 1000)} 秒限时出餐</span>
          <h3>掌勺大作战</h3>
          <p>点单、取料、切配、看火、上菜，一个人守好整间小铺的灶台。</p>
        </div>
        ${bestLine}
      </div>
      <div class="rush-steps">
        <div class="rush-step-card"><b>1</b><strong>点单</strong><small>点一张订单，选定要做的菜</small></div>
        <div class="rush-step-card"><b>2</b><strong>取料切配</strong><small>备菜台取料，切配台连点切好</small></div>
        <div class="rush-step-card"><b>3</b><strong>看火</strong><small>两个灶眼同时开火，别让菜糊锅</small></div>
        <div class="rush-step-card"><b>4</b><strong>上菜</strong><small>出餐口点成品，送对菜拿小费</small></div>
      </div>
      <div class="rush-rules">
        <p><b>连击</b>：连续完成订单，营业额最高 ×1.5；跑单或糊锅会断连击。</p>
        <p><b>火候正好</b>：刚出锅的菜有额外奖励；<b>今日招牌</b>每局随机，相关订单 +25%；<b>加急单</b> +50%。</p>
        <p><b>高峰期</b>：最后 30 秒来客更密、耐心更短，稳住别慌。</p>
        <p class="rush-rules-muted">练习食材由小铺免费供应，不扣仓库库存。成绩记入小铺账本。</p>
      </div>
      <div class="rush-reward-row${claimed ? ' is-claimed' : ''}">
        <span class="rush-reward-stars">${stars}</span>
        <strong>${claimed ? `今日首胜奖励已领取${rush?.lastReward ? ` · +${rush.lastReward} 沙币` : ''}` : `今日首胜奖励：${rewards} 沙币`}</strong>
      </div>
      <div class="rush-intro-actions">
        <button type="button" class="rush-btn is-jade is-big" data-act="start" data-rf="start">开始掌勺</button>
        <small class="rush-keys">键盘：<kbd>A</kbd> 取料 · <kbd>S</kbd> 切配 · <kbd>D</kbd> 灶台 · <kbd>F</kbd> 上菜 · <kbd>1/2/3</kbd> 选单 · <kbd>P</kbd> 暂停</small>
      </div>
    </div>`;
  }

  function ticketHtml(ticket, index) {
    const selected = round.selectedId === ticket.id;
    const remaining = ticket.dishes.filter(dish => !dish.served);
    const dishes = ticket.dishes.map(dish => {
      const name = nameOf(dish.id);
      return `<span class="rush-ticket-dish${dish.served ? ' is-done' : ''}">${dishHtml(dish.id)}<span>${name}</span><i aria-hidden="true">${dish.served ? '✓' : ''}</i></span>`;
    }).join('');
    const bonusBits = [
      ticket.urgent ? '加急单报酬 ×1.5' : '',
      ticket.signature ? '今日招牌报酬 ×1.25' : '',
    ].filter(Boolean);
    const label = `${ticket.name}，${remaining.length ? remaining.map(dish => nameOf(dish.id)).join('、') : '已上齐'}，剩 ${Math.ceil((ticket.expiresAt - round.elapsed) / 1000)} 秒，预估 ${ticket.estimate} 沙币${selected ? '，当前选中' : ''}${bonusBits.length ? `，${bonusBits.join('，')}` : ''}`;
    const corner = ticket.urgent ? '<span class="rush-corner is-urgent" aria-hidden="true">急</span>'
      : ticket.signature ? '<span class="rush-corner is-signature" aria-hidden="true">招</span>' : '';
    return `<button type="button" class="rush-ticket${selected ? ' is-selected' : ''}${ticket.urgent ? ' is-urgent' : ''}${ticket.signature ? ' is-signature' : ''}" data-act="ticket" data-id="${ticket.id}" data-rf="ticket-${ticket.id}" data-ticket-id="${ticket.id}" data-expires="${ticket.expiresAt}" data-patience="${ticket.patience}" aria-pressed="${selected}" aria-label="${label}" title="${bonusBits.join(' · ')}">
      <span class="rush-ticket-top">${avatarHtml(ticket.guestIndex)}<b class="rush-ticket-name">${ticket.name}</b>${corner}</span>
      <span class="rush-ticket-dishes">${dishes}</span>
      <span class="rush-ticket-foot"><span data-ticket-time>${clockLabel(ticket.expiresAt - round.elapsed)}</span><strong>+${ticket.estimate}</strong></span>
      <span class="rush-bar is-patience" aria-hidden="true"><i data-ticket-bar></i></span>
    </button>`;
  }

  function ordersHtml() {
    const ordered = [...round.tickets].sort((a, b) => a.expiresAt - b.expiresAt);
    const cards = ordered.map(ticketHtml);
    while (cards.length < KITCHEN_RUSH.maxTickets) cards.push('<div class="rush-ticket is-empty" aria-hidden="true"><span class="rush-ticket-empty-mark">…</span><span>下一位客人马上到</span></div>');
    return `<div class="rush-orders" role="group" aria-label="候餐订单">${cards.join('')}</div>`;
  }

  function passHtml() {
    const slots = [];
    for (let i = 0; i < PASS_SIZE; i += 1) {
      const item = round.pass[i];
      if (!item) {
        slots.push('<div class="rush-pass-slot is-empty" aria-hidden="true"><span>空位</span></div>');
        continue;
      }
      const name = nameOf(item.dish);
      const match = round.tickets.some(ticket => ticket.dishes.some(dish => !dish.served && dish.id === item.dish));
      slots.push(`<div class="rush-pass-slot${item.perfect ? ' is-perfect' : ''}${match ? ' is-match' : ''}">
        <button type="button" class="rush-pass-serve" data-act="serve" data-index="${i}" data-rf="serve-${i}" ${match ? '' : 'disabled'} aria-label="${match ? `上菜：${name}${item.perfect ? '，火候正好' : ''}` : `${name}现在没有客人点，可以倒掉`}">
          ${dishHtml(item.dish)}
          <span class="rush-pass-name">${name}</span>
          <small>${match ? (item.perfect ? '火候正好！' : '点我上菜') : '无人点'}</small>
        </button>
        <button type="button" class="rush-discard" data-act="discard" data-index="${i}" data-rf="discard-${i}" aria-label="倒掉${name}" title="倒掉这道菜">×</button>
      </div>`);
    }
    return `<section class="rush-pass" aria-label="出餐口">
      <header class="rush-pass-head"><strong>出餐口</strong><small>点成品直接上给点这道菜的客人 · ${round.pass.length}/${PASS_SIZE}</small></header>
      <div class="rush-pass-slots">${slots.join('')}</div>
    </section>`;
  }

  function prepHtml() {
    const target = rushTargetDish(round);
    const meta = target ? rushRecipe(target.id) : null;
    const occupied = round.board;
    const enabled = !occupied && Boolean(meta);
    let body;
    if (occupied) {
      const own = rushRecipe(occupied.dish);
      body = `<div class="rush-station-main">${dishHtml(occupied.dish)}<span><b>${own.name}</b><small>${occupied.chopped ? '切好了，去下锅' : '还在案板上'}</small></span></div>`;
    } else if (meta) {
      body = `<div class="rush-station-main">${dishHtml(meta.id)}<span><b>${meta.name}</b><small>${meta.ingredients.map(item => `${item.name}${item.amount > 1 ? `×${item.amount}` : ''}`).join(' + ')}</small></span></div>`;
    } else {
      body = '<div class="rush-station-empty"><span>选一桌客人</span></div>';
    }
    return `<section class="rush-station rush-prep${enabled ? ' is-active' : ''}">
      <header class="rush-station-head"><span class="rush-step">1</span><strong>备菜台</strong><kbd class="rush-key">A</kbd></header>
      <div class="rush-station-body">${body}</div>
      <button type="button" class="rush-btn is-jade" data-act="pickup" data-rf="pickup" ${enabled ? '' : 'disabled'}>${occupied ? '案板占用' : meta ? '取料装筐' : '取料'}</button>
    </section>`;
  }

  function chopHtml() {
    const board = round.board;
    if (!board) {
      return `<section class="rush-station rush-chop">
        <header class="rush-station-head"><span class="rush-step">2</span><strong>切配台</strong><kbd class="rush-key">S</kbd></header>
        <div class="rush-station-body"><div class="rush-station-empty"><span class="rush-empty-glyph" aria-hidden="true">◌</span><span>等取料</span></div></div>
        <button type="button" class="rush-btn is-amber" data-act="chop" data-rf="chop" disabled>切配</button>
      </section>`;
    }
    const meta = rushRecipe(board.dish);
    if (board.chopped) {
      return `<section class="rush-station rush-chop is-chopped">
        <header class="rush-station-head"><span class="rush-step">2</span><strong>切配台</strong><kbd class="rush-key">S</kbd></header>
        <div class="rush-station-body"><div class="rush-station-main">${dishHtml(board.dish)}<span><b>${meta.name}</b><small>切好了，去灶台</small></span></div></div>
        <button type="button" class="rush-btn is-amber" data-act="chop" data-rf="chop" disabled>切好了</button>
      </section>`;
    }
    const dots = Array.from({ length: board.chops }, (_, i) => `<i class="${i < board.hits ? 'is-hit' : ''}"></i>`).join('');
    return `<section class="rush-station rush-chop is-active">
      <header class="rush-station-head"><span class="rush-step">2</span><strong>切配台</strong><kbd class="rush-key">S</kbd></header>
      <div class="rush-station-body">
        <div class="rush-station-main">${dishHtml(board.dish)}<span><b>${meta.name}</b><small>再切 ${board.chops - board.hits} 刀</small></span></div>
        <div class="rush-chop-dots" aria-hidden="true">${dots}</div>
      </div>
      <button type="button" class="rush-btn is-amber is-pulse" data-act="chop" data-rf="chop">切一刀 <small>${board.hits}/${board.chops}</small></button>
    </section>`;
  }

  function burnerHtml(burner, slot) {
    if (!burner) {
      const chopped = round.board?.chopped;
      const label = chopped ? `空灶，把切好的${nameOf(round.board.dish)}下锅` : `空灶 ${slot + 1}`;
      return `<button type="button" class="rush-burner is-empty${chopped ? ' is-actionable' : ''}" data-act="burner" data-slot="${slot}" data-rf="burner-${slot}" data-burner="${slot}" ${chopped ? '' : 'disabled'} aria-label="${label}">
        <span class="rush-burner-empty" aria-hidden="true">＋</span><small>${chopped ? '点我下锅' : '空灶'}</small>
      </button>`;
    }
    const name = nameOf(burner.dish);
    if (burner.burnt) {
      return `<button type="button" class="rush-burner is-burnt" data-act="burner" data-slot="${slot}" data-rf="burner-${slot}" data-burner="${slot}" aria-label="${name}糊锅了，点我倒掉">
        <span class="rush-burner-smoke" aria-hidden="true">≋</span>${dishHtml(burner.dish)}
        <span class="rush-burner-label" data-burner-state>糊了</span>
        <small data-burner-time>点我倒掉</small>
      </button>`;
    }
    const ready = round.elapsed >= burner.readyAt;
    const perfect = ready && round.elapsed <= burner.perfectUntil;
    const phase = ready ? (perfect ? 'is-perfect' : 'is-hurry') : 'is-cooking';
    const stateText = ready ? (perfect ? '出锅！' : '快糊了！') : '烹饪中';
    const timeText = ready ? `${Math.max(0, (burner.burnAt - round.elapsed) / 1000).toFixed(1)}s` : `${Math.max(0, (burner.readyAt - round.elapsed) / 1000).toFixed(1)}s`;
    const aria = ready ? `${name}可以出锅了，点我装盘${perfect ? '，火候正好' : ''}` : `${name}烹饪中，还要 ${Math.ceil((burner.readyAt - round.elapsed) / 1000)} 秒`;
    return `<button type="button" class="rush-burner ${phase}" data-act="burner" data-slot="${slot}" data-rf="burner-${slot}" data-burner="${slot}" aria-label="${aria}">
      ${dishHtml(burner.dish)}
      <span class="rush-burner-label" data-burner-state>${stateText}</span>
      <span class="rush-bar is-burner" aria-hidden="true"><i data-burner-bar></i></span>
      <small data-burner-time>${timeText}</small>
    </button>`;
  }

  function gameHtml() {
    const multiplier = rushComboMultiplier(round);
    const timeLeft = Math.max(0, round.durationMs - round.elapsed);
    const signature = rushRecipe(round.signature);
    const feedbackHtml = feedback ? `<div class="rush-feedback is-${feedback.tone}" aria-hidden="true">${feedback.text}</div>` : '';
    return `<div class="rush-game">
      <header class="rush-hud">
        <div class="rush-hud-time${timeLeft <= 15_000 ? ' is-low' : ''}">
          <div class="rush-hud-row"><span>打烊倒计时</span><strong data-rush-time>${Math.ceil(timeLeft / 1000)}</strong></div>
          <span class="rush-bar is-time" aria-hidden="true"><i data-rush-timebar style="width:${timeLeft / round.durationMs * 100}%"></i></span>
        </div>
        <div class="rush-hud-stat"><small>营业额</small><strong data-rush-score>${round.score}</strong></div>
        <div class="rush-hud-stat is-combo${round.combo >= 2 ? ' is-hot' : ''}"><small>连击</small><strong data-rush-combo>×${multiplier.toFixed(1)}</strong></div>
        <button type="button" class="rush-pause" data-act="pause" data-rf="pause" aria-label="暂停游戏">暂停</button>
      </header>
      <div class="rush-banner-row">
        <span class="rush-signature">${dishHtml(round.signature, 'is-mini')}<span>今日招牌 <b>${signature.name}</b></span><em>订单 +25%</em></span>
        <span class="rush-peak" ${round.peak ? '' : 'hidden'}>高峰期！来客更密、耐心更短</span>
      </div>
      ${ordersHtml()}
      ${passHtml()}
      <div class="rush-stations">
        ${prepHtml()}
        ${chopHtml()}
        <section class="rush-station rush-stove">
          <header class="rush-station-head"><span class="rush-step">3</span><strong>灶台</strong><kbd class="rush-key">D</kbd></header>
          <div class="rush-burners">${round.burners.map(burnerHtml).join('')}</div>
        </section>
      </div>
      <p class="rush-note" role="status" aria-live="polite">${note || '点订单选菜 → 取料 → 切配 → 看火出锅 → 出餐口上菜'}</p>
      ${feedbackHtml}
      <div class="rush-overlay" ${paused ? '' : 'hidden'}>
        <div class="rush-pause-card">
          <strong>已暂停</strong>
          <p>客人会等你回来再继续，连击和火候都停在这一刻。</p>
          <div class="rush-overlay-actions">
            <button type="button" class="rush-btn is-jade" data-act="resume" data-rf="resume">继续掌勺</button>
            <button type="button" class="rush-btn is-ghost" data-act="quit" data-rf="quit">提前打烊并结算</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function resultHtml() {
    if (!result) return '';
    const rush = rushRecord();
    const stars = result.stars;
    const starHtml = [1, 2, 3].map(n => `<span class="${n <= stars ? 'is-on' : ''}" aria-hidden="true">★</span>`).join('');
    const bestNow = Math.max(rush?.bestScore ?? 0, localBest);
    const newBest = result.newBestLocal || bestNow > bestBefore;
    const bestLine = newBest
      ? (bestBefore > 0 ? `新纪录！超过之前的 ${bestBefore} 沙币` : '首次开张，成绩已记入小铺账本')
      : `最佳纪录 ${Math.max(bestNow, bestBefore)} 沙币`;
    let rewardLine;
    let rewardTone = '';
    if (submitState === 'sending' || submitting) rewardLine = '正在把战绩记入小铺账本…';
    else if (submitState === 'error') { rewardLine = submitNote || '结算请求没送达，可以重试一次。'; rewardTone = ' is-error'; }
    else if (submitReward > 0) { rewardLine = `今日首胜奖励 +${submitReward} 沙币已入账！`; rewardTone = ' is-reward'; }
    else if (stars === 0) rewardLine = `营业额达到 ${KITCHEN_RUSH.starScores[1]} 即可领取每日首胜奖励，再试一局吧。`;
    else rewardLine = '今日奖励已经领过啦，明天再来刷新纪录。';
    const busy = submitting || submitState === 'sending';
    return `<div class="rush-result">
      <header class="rush-result-head">
        <span class="rush-kicker">打烊啦</span>
        <div class="rush-result-stars" role="img" aria-label="${stars} 星">${starHtml}</div>
        <h3>${RUSH_RANKS[stars]}</h3>
        <div class="rush-result-score"><small>本局营业额</small><strong>${result.score}</strong><span>沙币</span></div>
        <p class="rush-result-best">${bestLine}</p>
      </header>
      <div class="rush-result-grid">
        <div><small>上菜</small><strong>${result.dishes} 道</strong></div>
        <div><small>完成订单</small><strong>${result.served} 桌</strong></div>
        <div><small>最高连击</small><strong>×${(1 + Math.min(result.maxCombo, 5) * .1).toFixed(1)}</strong></div>
        <div><small>火候正好</small><strong>${result.perfects} 次</strong></div>
        <div><small>跑单</small><strong>${result.missed} 桌</strong></div>
        <div><small>糊锅</small><strong>${result.burnt} 次</strong></div>
      </div>
      <p class="rush-result-reward${rewardTone}" role="status">${rewardLine}</p>
      <div class="rush-result-actions">
        <button type="button" class="rush-btn is-jade is-big" data-act="again" data-rf="again" ${busy ? 'disabled' : ''}>再来一局</button>
        ${submitState === 'error' ? '<button type="button" class="rush-btn is-amber" data-act="retry" data-rf="retry">重试结算</button>' : ''}
        <button type="button" class="rush-btn is-ghost" data-act="orders" data-rf="orders" ${busy ? 'disabled' : ''}>去候餐队伍</button>
      </div>
    </div>`;
  }

  function bindRefs() {
    const query = selector => root.querySelector(selector);
    refs = {
      time: query('[data-rush-time]'),
      timeBar: query('[data-rush-timebar]'),
      timeWrap: query('.rush-hud-time'),
      score: query('[data-rush-score]'),
      combo: query('[data-rush-combo]'),
      comboStat: query('.rush-hud-stat.is-combo'),
      note: query('.rush-note'),
    };
    ticketRefs = [...root.querySelectorAll('[data-ticket-id]')].map(node => ({
      node,
      id: Number(node.dataset.ticketId),
      expiresAt: Number(node.dataset.expires),
      patience: Number(node.dataset.patience),
      bar: node.querySelector('[data-ticket-bar]'),
      time: node.querySelector('[data-ticket-time]'),
    }));
    burnerRefs = [...root.querySelectorAll('[data-burner]')].map(node => ({
      node,
      slot: Number(node.dataset.burner),
      bar: node.querySelector('[data-burner-bar]'),
      time: node.querySelector('[data-burner-time]'),
      state: node.querySelector('[data-burner-state]'),
    }));
  }

  function paint() {
    if (screen !== 'game' || !round || !refs.time) return;
    const left = Math.max(0, round.durationMs - round.elapsed);
    refs.time.textContent = String(Math.ceil(left / 1000));
    refs.timeBar.style.width = `${Math.max(0, Math.min(100, left / round.durationMs * 100))}%`;
    refs.timeWrap.classList.toggle('is-low', left <= 15_000);
    refs.score.textContent = String(round.score);
    refs.combo.textContent = `×${rushComboMultiplier(round).toFixed(1)}`;
    refs.comboStat.classList.toggle('is-hot', round.combo >= 2);
    for (const item of ticketRefs) {
      const remaining = Math.max(0, item.expiresAt - round.elapsed);
      item.bar.style.width = `${Math.max(0, Math.min(1, remaining / item.patience)) * 100}%`;
      const text = clockLabel(remaining);
      if (item.time.textContent !== text) item.time.textContent = text;
      item.node.classList.toggle('is-hurry', remaining <= item.patience * .25);
    }
    for (const entry of burnerRefs) {
      const burner = round.burners[entry.slot];
      if (!burner || !entry.bar) continue;
      if (burner.burnt) {
        entry.node.className = 'rush-burner is-burnt';
        entry.state.textContent = '糊了';
        entry.time.textContent = '点我倒掉';
        entry.bar.style.width = '0%';
        continue;
      }
      if (round.elapsed < burner.readyAt) {
        const progress = Math.max(0, Math.min(1, (round.elapsed - burner.startedAt) / (burner.readyAt - burner.startedAt)));
        entry.node.className = 'rush-burner is-cooking';
        entry.state.textContent = '烹饪中';
        entry.bar.style.width = `${progress * 100}%`;
        entry.time.textContent = `${Math.max(0, (burner.readyAt - round.elapsed) / 1000).toFixed(1)}s`;
        continue;
      }
      const perfect = round.elapsed <= burner.perfectUntil;
      const total = Math.max(1, burner.burnAt - burner.readyAt);
      const remaining = Math.max(0, burner.burnAt - round.elapsed);
      entry.node.className = `rush-burner ${perfect ? 'is-perfect' : 'is-hurry'}`;
      entry.state.textContent = perfect ? '出锅！' : '快糊了！';
      entry.bar.style.width = `${remaining / total * 100}%`;
      entry.time.textContent = `${(remaining / 1000).toFixed(1)}s`;
    }
  }

  function render() {
    const activeNode = document.activeElement;
    const hadFocus = activeNode === root || root.contains(activeNode);
    const focusKey = hadFocus ? activeNode?.dataset?.rf : null;
    if (screen === 'intro') {
      root.innerHTML = introHtml();
      refs = {};
      ticketRefs = [];
      burnerRefs = [];
    } else if (screen === 'game') {
      root.innerHTML = gameHtml();
      bindRefs();
      paint();
    } else {
      root.innerHTML = resultHtml();
      refs = {};
      ticketRefs = [];
      burnerRefs = [];
    }
    if (!active) return;
    let target = null;
    if (screen === 'game' && paused) target = root.querySelector('[data-act="resume"]');
    if (!target && focusKey) target = root.querySelector(`[data-rf="${focusKey}"]:not(:disabled)`);
    if (!target && hadFocus) target = root;
    if (!target && screen === 'result') target = root;
    target?.focus({ preventScroll: true });
  }

  /* ---------- 循环与结算 ---------- */

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
  }

  function startLoop() {
    stopLoop();
    lastFrame = 0;
    raf = requestAnimationFrame(frame);
  }

  function burnerPhases() {
    return round.burners.map(burner => {
      if (!burner) return 'empty';
      if (burner.burnt) return 'burnt';
      if (round.elapsed < burner.readyAt) return 'cooking';
      return round.elapsed <= burner.perfectUntil ? 'perfect' : 'okay';
    });
  }

  function frame(stamp) {
    raf = 0;
    if (!active || document.hidden || paused || screen !== 'game' || !round || round.phase !== 'playing') return;
    if (!lastFrame) lastFrame = stamp;
    const delta = Math.min(250, Math.max(0, stamp - lastFrame));
    lastFrame = stamp;
    const before = burnerPhases();
    const events = rushAdvance(round, delta);
    if (round.phase === 'ended') {
      finishRound();
      return;
    }
    const after = burnerPhases();
    let needRender = false;
    let critical = null;
    let peak = false;
    let arrived = false;
    let urgentArrival = false;
    for (const event of events) {
      if (event.event === 'peak') {
        peak = true;
        sound.peak();
      } else if (event.event === 'burned') {
        critical = { note: `${nameOf(event.dish)}糊锅了！点灶台倒掉，连击清零。`, text: '糊锅了！', tone: 'bad' };
        sound.burn();
        needRender = true;
      } else if (event.event === 'expired') {
        if (!critical) critical = { note: `${event.name}等不及走了……连击中断。`, text: '跑单了！', tone: 'bad' };
        sound.expire();
        needRender = true;
      } else if (event.event === 'arrived') {
        arrived = true;
        needRender = true;
        urgentArrival ||= event.urgent;
        sound.arrive();
      }
    }
    for (let i = 0; i < after.length; i += 1) {
      if (before[i] === after[i]) continue;
      const burner = round.burners[i];
      if (after[i] === 'perfect' && burner) {
        needRender = true;
        if (!critical) {
          note = `叮！${nameOf(burner.dish)}可以出锅了，趁火候正好赶紧装盘。`;
          feedback = { text: '叮！可以出锅了', tone: 'gold' };
        }
        sound.ready();
      } else if (after[i] === 'okay' && burner) {
        needRender = true;
        if (!critical && !peak) {
          note = `快糊了！${nameOf(burner.dish)}还在灶上，赶快出锅！`;
          feedback = { text: '快糊了！', tone: 'warn' };
        }
        sound.warning();
      }
    }
    if (critical) {
      note = critical.note;
      feedback = { text: critical.text, tone: critical.tone };
    } else if (peak) {
      note = '高峰期来啦！客人更多、耐心更短，稳住别慌！';
      feedback = { text: '高峰期！', tone: 'hot' };
    } else if (urgentArrival && !needRenderFromBurner(after, before)) {
      note = '来了一桌加急单，报酬 ×1.5，但耐心更短！';
      if (!feedback) feedback = { text: '加急单！', tone: 'hot' };
    } else if (arrived && !feedback && !needRenderFromBurner(after, before)) {
      note = '新客人到店，看看有没有顺路能一起做的菜。';
    }
    if (needRender) {
      if (!critical && !peak && !feedback) feedback = null;
      render();
    } else {
      paint();
    }
    raf = requestAnimationFrame(frame);
  }

  function needRenderFromBurner(after, before) {
    return after.some((phase, index) => phase !== before[index]);
  }

  async function submitResult() {
    if (submitting || !result) return;
    submitting = true;
    submitState = 'sending';
    submitNote = '';
    render();
    let response;
    try {
      response = await run({
        op: 'rush-result',
        result: { score: result.score, dishes: result.dishes, maxCombo: result.maxCombo, missed: result.missed, burnt: result.burnt },
      });
    } catch {
      response = null;
    }
    submitting = false;
    if (response?.growthEvent?.rush) {
      submitReward = Number(response.growthEvent.rush.reward) || 0;
      submitNote = response.growthEvent.message ?? '';
      submitState = 'done';
    } else {
      submitState = 'error';
      submitNote = response?.error || '结算请求没送达，可以重试一次。';
    }
    if (screen === 'result') render();
  }

  function finishRound() {
    stopLoop();
    if (!round) return;
    paused = false;
    feedback = null;
    result = rushResult(round);
    result.newBestLocal = result.score > bestBefore;
    screen = 'result';
    submitting = false;
    submitState = 'sending';
    submitReward = 0;
    submitNote = '';
    note = '';
    sound.finish();
    render();
    submitResult();
  }

  function startRound() {
    if (submitting) return;
    const rush = rushRecord();
    bestBefore = Math.max(rush?.bestScore ?? 0, localBest);
    round = createRushRound(Math.random);
    screen = 'game';
    paused = false;
    note = '先点订单选菜，再取料、切配、下锅、上菜。';
    feedback = null;
    result = null;
    submitting = false;
    submitState = 'idle';
    submitReward = 0;
    submitNote = '';
    render();
    root.focus({ preventScroll: true });
    startLoop();
    sound.tap();
  }

  /* ---------- 操作 ---------- */

  function fail(resultValue) {
    note = resultValue.reason || '现在做不了这个。';
    feedback = null;
    sound.error();
    render();
    return false;
  }

  function doPickup() {
    if (paused) return;
    feedback = null;
    const resultValue = rushPickup(round);
    if (!resultValue.ok) return fail(resultValue);
    note = `取到${nameOf(resultValue.dish)}，去切配台连点切好。`;
    sound.pickup();
    render();
    return true;
  }

  function doChop() {
    if (paused) return;
    feedback = null;
    const resultValue = rushChop(round);
    if (!resultValue.ok) return fail(resultValue);
    if (resultValue.event === 'chopped') {
      note = `${nameOf(resultValue.dish)}切好了，快去灶台下锅！`;
      feedback = { text: '切好了！', tone: 'good' };
      sound.chopped();
    } else {
      note = `切配 ${resultValue.hits}/${resultValue.chops}，再切 ${resultValue.chops - resultValue.hits} 刀。`;
      sound.chop(resultValue.hits);
    }
    render();
    return true;
  }

  function handleStove(resultValue) {
    if (!resultValue.ok) return fail(resultValue);
    feedback = null;
    if (resultValue.event === 'cook') {
      const meta = rushRecipe(resultValue.dish);
      note = `${meta.name}下锅了，${(meta.cookMs / 1000).toFixed(1)} 秒后可以出锅。`;
      feedback = { text: '滋啦～', tone: 'hot' };
      sound.sizzle();
    } else if (resultValue.event === 'taken') {
      const name = nameOf(resultValue.dish);
      note = resultValue.perfect ? `火候正好！${name}已装盘，快去出餐口上菜。` : `${name}出锅装盘，趁还没糊赶紧上菜。`;
      feedback = { text: resultValue.perfect ? '火候正好！' : '出锅！', tone: resultValue.perfect ? 'gold' : 'good' };
      sound.plated(resultValue.perfect);
    } else if (resultValue.event === 'cleared') {
      note = '糊锅清干净了，重新来一份。';
      sound.tap();
    }
    render();
    return true;
  }

  function doStove(slot = -1) {
    if (paused) return;
    if (slot < 0) return handleStove(rushStoveAction(round));
    handleStove(round.burners[slot] ? rushFinishBurner(round, slot) : rushStartCook(round, slot));
  }

  function doServe(index) {
    if (paused) return;
    feedback = null;
    const resultValue = rushServeDish(round, index);
    if (!resultValue.ok) return fail(resultValue);
    const name = nameOf(resultValue.dish);
    const bits = [`+${resultValue.totalGain} 沙币`];
    if (resultValue.completed) bits.push(`${resultValue.combo} 连击`);
    feedback = { text: bits.join(' · '), tone: resultValue.perfect ? 'gold' : 'good' };
    if (resultValue.completed) {
      note = `${resultValue.guest}的菜上齐啦！${resultValue.perfect ? '火候正好，' : ''}小费 +${resultValue.tip}，连击 ×${resultValue.combo}。`;
    } else {
      note = `${resultValue.guest}先收下${name}，还差${resultValue.remaining}道，别让这桌跑了。`;
    }
    sound.serve(resultValue.combo, resultValue.completed, resultValue.perfect);
    render();
    return true;
  }

  function doServeFirst() {
    if (paused || !round) return;
    const preferred = round.pass.findIndex(item => round.tickets.some(ticket => ticket.id === round.selectedId
      && ticket.dishes.some(dish => !dish.served && dish.id === item.dish)));
    if (preferred >= 0) return doServe(preferred);
    const any = round.pass.findIndex(item => round.tickets.some(ticket => ticket.dishes.some(dish => !dish.served && dish.id === item.dish)));
    if (any >= 0) return doServe(any);
    feedback = null;
    note = round.pass.length ? '出餐口没有客人点的菜，可以点 × 倒掉。' : '出餐口还是空的，先出锅一份菜。';
    sound.error();
    render();
  }

  function doDiscard(index) {
    if (paused) return;
    feedback = null;
    const resultValue = rushDiscardDish(round, index);
    if (!resultValue.ok) return fail(resultValue);
    note = `倒掉了${nameOf(resultValue.dish)}，腾出餐口位置。`;
    sound.tap();
    render();
  }

  function doSelect(id) {
    if (paused) return;
    feedback = null;
    const resultValue = rushSelectTicket(round, id);
    if (!resultValue.ok) return fail(resultValue);
    const target = rushTargetDish(round);
    note = target ? `已选这桌：先做${nameOf(target.id)}。` : '这桌已经上齐了。';
    sound.tap();
    render();
  }

  function pause() {
    if (!active || screen !== 'game' || paused || !round || round.phase !== 'playing') return;
    paused = true;
    feedback = null;
    stopLoop();
    render();
    sound.tap();
  }

  function resume() {
    if (!active || screen !== 'game' || !paused) return;
    paused = false;
    note = '继续掌勺！';
    feedback = null;
    render();
    startLoop();
    sound.tap();
  }

  function onClick(event) {
    const control = event.target.closest('[data-act]');
    if (!control || !root.contains(control) || control.disabled) return;
    const action = control.dataset.act;
    if (screen === 'intro') {
      if (action === 'start') startRound();
      return;
    }
    if (screen === 'result') {
      if (action === 'again') startRound();
      else if (action === 'retry') submitResult();
      else if (action === 'orders') onOrders?.();
      return;
    }
    if (action === 'pause') pause();
    else if (action === 'resume') resume();
    else if (action === 'quit') finishRound();
    else if (paused) return;
    else if (action === 'ticket') doSelect(Number(control.dataset.id));
    else if (action === 'pickup') doPickup();
    else if (action === 'chop') doChop();
    else if (action === 'burner') doStove(Number(control.dataset.slot));
    else if (action === 'serve') doServe(Number(control.dataset.index));
    else if (action === 'discard') doDiscard(Number(control.dataset.index));
  }

  function onKeyDown(event) {
    if (!active || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (screen === 'intro') {
      if (key === 'enter' && event.target === root) {
        event.preventDefault();
        startRound();
      }
      return;
    }
    if (screen === 'result') {
      if (key === 'enter' && event.target === root && !submitting) {
        event.preventDefault();
        startRound();
      }
      return;
    }
    if (paused) {
      if (key === 'p') {
        event.preventDefault();
        resume();
      }
      return;
    }
    if (key === 'a') { event.preventDefault(); doPickup(); }
    else if (key === 's') { event.preventDefault(); doChop(); }
    else if (key === 'd') { event.preventDefault(); doStove(-1); }
    else if (key === 'f') { event.preventDefault(); doServeFirst(); }
    else if (key === 'p') { event.preventDefault(); pause(); }
    else if (key === '1' || key === '2' || key === '3') {
      event.preventDefault();
      const ordered = [...round.tickets].sort((a, b) => a.expiresAt - b.expiresAt);
      const ticket = ordered[Number(key) - 1];
      if (ticket) doSelect(ticket.id);
      else { note = `第 ${key} 桌还没来客人。`; render(); }
    }
  }

  function pauseForVisibility() {
    if (document.hidden && active && screen === 'game' && !paused) pause();
  }

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', pauseForVisibility);

  return {
    show() {
      if (active) return;
      active = true;
      body.replaceChildren(root);
      if (screen === 'game' && round?.phase === 'playing') paused = true;
      render();
      if (screen === 'game' && !paused) startLoop();
    },
    hide() {
      if (!active) return;
      if (screen === 'game' && round?.phase === 'playing') paused = true;
      active = false;
      stopLoop();
    },
  };
}
