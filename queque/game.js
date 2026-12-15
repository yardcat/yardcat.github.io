(() => {
  'use strict';

  const rules = QuequeRules;
  const { columns, rows, names, top, feathers } = rules;
  const byId = id => document.getElementById(id);
  const table = byId('table');
  const guide = byId('guide');
  const current = byId('current');
  const pieces = byId('pieces');
  const lanes = byId('lanes');
  const reserve = [byId('next'), byId('later')];
  const flyButton = byId('fly');
  const undoButton = byId('undo-move');
  const soundButton = byId('sound');
  const panel = byId('panel');
  const callout = byId('callout');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const icon = id => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
  const number = n => n.toLocaleString('en-US');
  const center = Math.floor(columns / 2);
  const storageKey = 'queque:table:v1';

  // 每张牌的花纹只拼一次。筒、条、万交替出现，从远处也能分清前后两阶。
  function drawFace(rank) {
    const green = '#087050';
    const red = '#c52621';
    const blue = '#154474';
    const black = '#152c36';
    const dot = (x, y, r, color) => `<g transform="translate(${x} ${y})">
      <circle r="${r}" fill="${color}"/>
      <circle r="${r * .56}" fill="none" stroke="#fff3ce" stroke-width="${r * .18}"/>
      <circle r="${r * .21}" fill="${color === blue ? green : red}"/></g>`;
    const stalk = (x, y, w, h, color = green, rotation = 0) =>
      `<use href="#bamboo" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" color="${color}" transform="rotate(${rotation} ${x} ${y})"/>`;
    const numerals = {
      3: 'M20 8 59 6M24 21 56 20M13 35Q40 32 68 33',
      6: 'M36 4 44 10M12 18 68 16M31 25 18 36M50 24Q57 28 63 36',
      9: 'M34 3Q34 28 15 36M15 15 54 11 49 31Q50 36 65 33L68 25',
    };
    if (numerals[rank]) {
      return `<path d="${numerals[rank]}" fill="none" stroke="${black}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
        <use href="#wan" x="9" y="42" width="62" height="54" color="${red}"/>`;
    }
    switch (rank) {
      case 1:
        return `<g transform="translate(40 48)">
          <circle r="35" fill="${green}"/><circle r="30" fill="none" stroke="#ffebad" stroke-width="1.6"/>
          ${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" fill="#fff0bd" d="M0-28Q9-23 0-18-9-23 0-28Z"/>`).join('')}
          <circle r="17.5" fill="#fff1cb"/><circle r="14.5" fill="${red}"/><circle r="9.8" fill="none" stroke="#841e18" stroke-width="1.4"/>
          <path d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" fill="#ffe7ae"/></g>`;
      case 2:
        return stalk(24, 48, 26, 73) + stalk(56, 48, 26, 73);
      case 4:
        return dot(21, 25, 16.8, blue) + dot(59, 25, 16.8, green) +
          dot(21, 71, 16.8, green) + dot(59, 71, 16.8, blue);
      case 5:
        return [13, 67].map(x => stalk(x, 24, 17, 44) + stalk(x, 72, 17, 44)).join('') + stalk(40, 48, 20, 54, red);
      case 7:
        return dot(14, 12, 11, red) + dot(40, 23, 11, red) + dot(66, 34, 11, red) +
          [21, 59].map(x => dot(x, 55, 12, green) + dot(x, 83, 12, green)).join('');
      case 8:
        return [10, 30, 50, 70].map((x, i) => {
          const angle = [14, -14, 14, -14][i];
          return stalk(x, 25, 13, 40, green, angle) + stalk(x, 71, 13, 40, green, -angle);
        }).join('');
      case 10:
        return `<path d="M10 24H70V67H10ZM40 5V91" stroke="${red}" fill="none" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>`;
      case 11:
        return `<text x="40" y="75" style="font:900 76px var(--brush)" text-anchor="middle" fill="${green}">發</text>`;
      default:
        return '';
    }
  }

  const tiles = names.map((_, rank) => {
    const image = rank === top
      ? '<img alt="" src="sparrow.webp?v=1.0.0">'
      : `<svg viewBox="0 0 80 96">${drawFace(rank)}</svg>`;
    return `<i class="tile" data-rank="${rank}" aria-hidden="true">${image}</i>`;
  });

  function createSound() {
    let context;
    let master;
    let noise;
    function enable() {
      if (!sound) return;
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!context) {
          context = new Audio();
          master = context.createGain();
          master.connect(context.destination);
          noise = context.createBuffer(1, Math.ceil(context.sampleRate * .042), context.sampleRate);
          const data = noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        master.gain.value = .53;
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch {
        context = null;
      }
    }
    function mute() {
      if (master) master.gain.value = 0;
    }
    function note(hz, volume, duration, delay = 0, type = 'sine') {
      if (!sound || !context) return;
      const start = context.currentTime + delay;
      const source = context.createOscillator();
      const gain = context.createGain();
      source.type = type;
      source.frequency.value = hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + .004);
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
      source.connect(gain).connect(master);
      source.start(start);
      source.stop(start + duration + .02);
    }
    function clack() {
      if (!sound || !context) return;
      const start = context.currentTime;
      const hit = context.createBufferSource();
      hit.buffer = noise;
      const gain = context.createGain();
      gain.gain.setValueAtTime(.23, start);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .038);
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2310;
      hit.connect(filter).connect(gain).connect(master);
      hit.start(start);
      note(344, .18, .093, 0, 'triangle');
      note(895, .14, .063, .014);
    }
    function chord(chain) {
      const scale = [392, 493.88, 587.33, 783.99, 880, 987.77, 1174.66, 1567.98];
      const root = scale[Math.min(chain - 1, scale.length - 1)];
      clack();
      note(root, .31, .52);
      note(root * 2, .08, .38);
      note(root * 1.5, .11, .41, .074);
      if (chain >= 3) note(root * 2, .12, .56, .15);
    }
    function flourish() {
      [523.25, 659.25, 784, 1046.5].forEach((hz, i) => note(hz, .17, .48, i * .073));
    }
    return { enable, mute, note, clack, chord, flourish };
  }

  function read() {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  }

  const saved = read();
  let state = rules.valid(saved.game) ? saved.game : rules.deal();
  let previous = rules.valid(saved.undo) && saved.undo.moves + 1 === state.moves ? saved.undo : null;
  let best = Math.max(state.score, Number.isSafeInteger(saved.best) ? saved.best : 0);
  let sound = saved.sound !== false;
  const audio = createSound();
  let aim = center;
  let flying = rules.full(state) && !rules.over(state);
  let busy = false;
  let drag = null;
  let hintTimer;
  let nodes = new Map();
  let available = new Set();
  let ready = false;

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ game: state, undo: previous, best: Math.max(best, state.score), sound }));
    } catch {
      // 隐私浏览器可能禁用存储，当前打开的牌桌仍能继续。
    }
  }

  function paintSound() {
    soundButton.setAttribute('aria-pressed', String(sound));
    soundButton.title = sound ? '关闭声音' : '开启声音';
    soundButton.setAttribute('aria-label', soundButton.title);
    soundButton.innerHTML = icon(sound ? 'volume' : 'quiet');
  }

  function paintScore(points) {
    const value = byId('points');
    value.textContent = number(points);
    value.dataset.length = Math.min(7, String(points).length);
    byId('best').textContent = number(Math.max(best, points));
    byId('best').setAttribute('aria-label', `最高分 ${byId('best').textContent}`);
  }

  function paintPeak(peak) {
    byId('goal').innerHTML = tiles[peak] + (peak === top ? '' : icon('arrow') + tiles[peak + 1]);
    byId('album').setAttribute('aria-label', `查看牌谱，本局最高${names[peak]}${peak < top ? '，下一阶' + names[peak + 1] : ''}`);
  }

  function paintEnergy(energy) {
    const charged = energy === feathers;
    [...byId('energy').children].forEach((part, i) => part.classList.toggle('lit', i < energy));
    flyButton.classList.toggle('ready', charged);
    flyButton.setAttribute('aria-pressed', String(flying));
    flyButton.title = flying ? '取消飞碰' : `飞碰，羽毛 ${energy}/${feathers}`;
    flyButton.setAttribute('aria-label', flyButton.title);
  }

  function paintHand() {
    current.innerHTML = tiles[state.hand[0]];
    reserve.forEach((button, i) => {
      const rank = state.hand[i + 1];
      button.innerHTML = tiles[rank];
      button.title = `用${names[rank]}交换手里的${names[state.hand[0]]}`;
      button.setAttribute('aria-label', button.title);
    });
  }

  function paintBoard(board, targeting = false) {
    const fragment = document.createDocumentFragment();
    nodes = new Map();
    for (const tile of rules.cells(board)) {
      const { x, y, rank } = tile;
      const canFly = targeting && available.has(rank);
      const el = document.createElement(canFly ? 'button' : 'div');
      el.className = 'piece';
      if (canFly) {
        el.type = 'button';
        el.setAttribute('aria-label', `飞碰${names[rank]}，第${x + 1}列，从下往上第${y + 1}张`);
        el.dataset.x = x;
        el.dataset.y = y;
      } else if (targeting) {
        el.classList.add('fade');
      }
      el.style.left = `${x / columns * 100}%`;
      el.style.bottom = `${y / rows * 100}%`;
      el.innerHTML = tiles[rank];
      nodes.set(rules.key(tile), el);
      fragment.append(el);
    }
    pieces.replaceChildren(fragment);
  }

  function highlight(group) {
    const ids = new Set(group.map(rules.key));
    for (const [id, node] of nodes) node.classList.toggle('target', ids.has(id));
  }

  function select(x) {
    if (busy || flying) return;
    aim = x;
    const height = state.board[x].length;
    const group = rules.preview(state.board, x, state.hand[0]);
    current.style.transform = guide.style.transform = `translateX(${x * 100}%)`;
    guide.hidden = height === rows;
    guide.style.setProperty('--level', `${height / rows * 100}%`);
    guide.classList.toggle('match', group.length >= 3);
    highlight(group.length >= 3 ? group : []);
    for (const [i, button] of [...lanes.children].entries()) {
      button.classList.toggle('aimed', i === x);
      button.tabIndex = i === x ? 0 : -1;
    }
  }

  function hint(message = '', duration = 0) {
    clearTimeout(hintTimer);
    if (!message) {
      if (rules.over(state)) message = '牌桌已满，可以撤回或重新开局';
      else if (flying) message = '点一张亮牌，另两张会飞来合成';
      else if (state.moves === 0 && state.hand[0] === 1) message = '点中间一列，试试三连碰';
      else if (ready && available.size) message = '飞碰已就绪，可以隔空合三张';
      else if (state.board.some(col => col.length === rows)) message = '满列不能落牌，试试旁边的空位';
      else message = '点一列落牌，三张同牌相连就碰';
    }
    byId('hint').textContent = message;
    if (duration) hintTimer = setTimeout(() => hint(), duration);
  }

  function render() {
    available = rules.flyable(state.board);
    ready = state.energy === feathers;
    table.dataset.mode = flying ? 'fly' : 'drop';
    paintScore(state.score);
    paintPeak(state.peak);
    paintEnergy(state.energy);
    paintHand();
    paintBoard(state.board, flying);
    reserve.forEach(button => { button.disabled = flying || rules.full(state); });
    undoButton.disabled = !previous;
    flyButton.disabled = rules.over(state);
    guide.querySelector('span').innerHTML = tiles[state.hand[0]];
    current.hidden = false;
    guide.hidden = flying;
    for (let x = 0; x < columns; x++) {
      const lane = lanes.children[x];
      const column = state.board[x];
      const full = column.length === rows;
      const content = column.length ? column.map(n => names[n]).join('、') : '空列';
      const canMerge = !full && rules.preview(state.board, x, state.hand[0]).length >= 3;
      lane.setAttribute('aria-label', `第${x + 1}列，从下到上${content}。手牌${names[state.hand[0]]}，${full ? '该列已满' : canMerge ? '可以碰牌' : '可以落牌'}`);
      lane.setAttribute('aria-disabled', String(full));
    }
    if (!flying) {
      if (state.board[aim].length === rows && !rules.full(state)) aim = state.board.findIndex(col => col.length < rows);
      select(aim);
    }
    hint();
  }

  function animate(el, frames, duration, options = {}) {
    if (!el?.animate || reduced.matches || document.hidden) return Promise.resolve();
    const animation = el.animate(frames, { duration, easing: 'ease-out', ...options });
    return animation.finished.catch(() => {});
  }

  function pause(ms) {
    return new Promise(resolve => setTimeout(resolve, document.hidden ? 0 : reduced.matches ? 85 : ms));
  }

  function label(text, kind = '') {
    callout.textContent = text;
    callout.className = kind;
    animate(callout, [
      { opacity: 0, transform: 'scale(.6) rotate(-6deg)' },
      { opacity: 1, transform: 'scale(1.13) rotate(-3deg)', offset: .58 },
      { opacity: 1, transform: 'scale(1)' },
    ], 200);
  }

  function celebrateBird(chain) {
    const amount = Math.min(32, 5 + chain * 6);
    animate(document.querySelector('.bird'), [
      { transform: 'translateY(0) scale(1.08, .9)' },
      { transform: `translateY(-${amount}%) rotate(7deg)`, offset: .42 },
      { transform: 'translateY(0) rotate(-3deg)', offset: .83 },
      { transform: 'translateY(0)' },
    ], 360);
  }

  function collectFeathers(event) {
    const meter = byId('energy');
    const first = meter.querySelectorAll('.lit').length;
    paintEnergy(event.energy);
    if (first >= event.energy || reduced.matches || document.hidden) return;
    const origin = nodes.get(rules.key(event.sets[0].anchor)).getBoundingClientRect();
    const x = origin.left + origin.width / 2;
    const y = origin.top + origin.height / 2;
    for (let i = first; i < event.energy; i++) {
      const end = meter.children[i].getBoundingClientRect();
      const feather = document.createElement('span');
      feather.className = 'flying-feather';
      feather.innerHTML = icon('feather');
      document.body.append(feather);
      const dx = end.left + end.width / 2 - x;
      const dy = end.top + end.height / 2 - y;
      const lift = Math.min(92, origin.height) + 13 * (i - first);
      animate(feather, [
        { transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${x + dx * .32}px,${y + dy * .32 - lift}px) rotate(-15deg)`, opacity: 1, offset: .38 },
        { transform: `translate(${x + dx}px,${y + dy}px) rotate(35deg) scale(.25)`, opacity: .8 },
      ], 415, { delay: (i - first) * 41, easing: 'ease-in-out', fill: 'backwards' }).then(() => feather.remove());
    }
  }

  function burst({ x, y }, gain, chain) {
    if (reduced.matches || document.hidden) return;
    const effects = byId('effects');
    const size = effects.clientWidth / columns;
    const left = (x + .5) / columns * 100;
    const bottom = (y + .5) / rows * 100;
    const count = Math.min(26, 10 + chain * 4);
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('i');
      const theta = (i + Math.random()) * Math.PI * 2 / count;
      const radius = size * (.47 + Math.random() * .9);
      const dx = radius * Math.cos(theta);
      const dy = radius * Math.sin(theta);
      const w = Math.max(2, size * (.025 + .05 * Math.random()));
      spark.style.cssText = `left:${left}%;bottom:${bottom}%;width:${w}px;height:${w * 1.62}px`;
      if (i % 3 === 0) spark.style.background = '#ffab32';
      effects.append(spark);
      animate(spark, [
        { transform: 'translate(0,0) scale(.6)', opacity: 1 },
        { transform: `translate(${dx * .74}px,${dy * .74}px) rotate(80deg)`, opacity: 1, offset: .45 },
        { transform: `translate(${dx}px,${dy + .65 * size}px) rotate(210deg) scale(.4)`, opacity: 0 },
      ], 440 + Math.random() * 280).then(() => spark.remove());
    }
    const pop = document.createElement('b');
    pop.textContent = '+' + number(gain);
    pop.style.cssText = `left:${Math.max(15, Math.min(left, 85))}%;bottom:${Math.min(bottom, 84)}%`;
    effects.append(pop);
    animate(pop, [
      { transform: 'translate(-50%, 0) scale(.65)', opacity: 0 },
      { transform: 'translate(-50%,-47%) scale(1.14)', opacity: 1, offset: .26 },
      { transform: 'translate(-50%,-70%) scale(1)', opacity: 1, offset: .61 },
      { transform: 'translate(-50%,-142%) scale(.97)', opacity: 0 },
    ], 700).then(() => pop.remove());
  }

  async function drop(event) {
    const height = rows - event.y;
    const ms = Math.round(55 + Math.sqrt(height) * 92);
    paintBoard(event.board);
    const node = nodes.get(rules.key(event));
    await animate(node, [
      { transform: `translateY(-${height * 100}%) scale(.95)` },
      { transform: 'translateY(0) scale(1)' },
    ], ms, { easing: 'cubic-bezier(.45,0,.82,.46)' });
    audio.clack();
    await animate(node, [
      { transform: 'scale(1.07,.9)' }, { transform: 'scale(.97,1.04)' }, { transform: 'scale(1)' },
    ], 96);
  }

  function chainName(event) {
    if (event.sets.some(set => !set.result)) return '满贯！';
    if (event.flying) return '飞碰！';
    if (event.sets.length > 1) return event.chain + ' 连碰 · ' + event.sets.length + ' 响！';
    if (event.chain > 1) return event.chain + ' 连碰！';
    return event.sets[0].group.length >= 4 ? '杠！' : '碰！';
  }

  async function combine(event) {
    const { chain, sets, flying: launch } = event;
    const pulls = [];
    const duration = launch ? 315 : Math.max(126, 221 - chain * 17);
    for (const { group, anchor } of sets) {
      for (const cell of group) {
        const node = nodes.get(rules.key(cell));
        node.style.zIndex = cell === anchor ? 3 : 2;
        node.classList.add('target');
        if (cell === anchor) {
          pulls.push(animate(node, [
            { transform: 'scale(1)' }, { transform: 'scale(1.09)', offset: .64 },
            { transform: 'scale(.78)', filter: 'brightness(1.5)' },
          ], duration, { fill: 'forwards' }));
          continue;
        }
        const dx = anchor.x - cell.x;
        const dy = cell.y - anchor.y;
        pulls.push(animate(node, [
          { transform: 'translate(0,0)' },
          { transform: `translate(${dx * 32}%,${dy * 32 - (launch ? 48 : 7)}%) scale(1.04) rotate(${dx * 3}deg)`, offset: .45 },
          { transform: `translate(${dx * 100}%,${dy * 100}%) scale(.54)`, opacity: .35 },
        ], duration, { easing: 'cubic-bezier(.52,0,.76,.41)', fill: 'forwards' }));
      }
    }
    await Promise.all(pulls);
    audio.chord(chain);
    label(chainName(event), chain >= 3 ? 'big' : '');
    paintScore(event.score);
    collectFeathers(event);
    animate(byId('points'), [{ transform: 'scale(1.14)', color: '#fff' }, { transform: 'scale(1)' }], 256);
    celebrateBird(chain);
    if (chain > 1 || launch) {
      animate(table, [
        { transform: 'translateY(0)' }, { transform: 'translateY(3px)' },
        { transform: 'translateY(-2px)' }, { transform: 'translateY(0)' },
      ], 153);
    }
    paintBoard(event.board);
    for (const set of sets) burst(set.anchor, set.gain, chain);
    const arrivals = new Set(event.promoted.map(rules.key));
    const offsets = new Map(event.falls.map(cell => [rules.key(cell), cell.y - cell.from]));
    for (const id of new Set([...arrivals, ...offsets.keys()])) {
      const node = nodes.get(id);
      const start = `translateY(${(offsets.get(id) || 0) * 100}%)`;
      const born = arrivals.has(id);
      if (born) node.style.zIndex = 2;
      animate(node, [
        { transform: start + (born ? ' scale(.44)' : ''), filter: born ? 'brightness(1.9)' : 'none' },
        { transform: start + (born ? ' scale(1.14)' : ''), offset: .34 },
        { transform: 'translateY(0) scale(1.02,.96)', offset: .85 },
        { transform: 'translateY(0)' },
      ], 238, { easing: 'ease-in-out' });
    }
    await pause(Math.max(239, 324 - chain * 18));
  }

  async function rise(event) {
    label(`全桌升阶 · ${names[event.peak]}`, 'rise');
    audio.flourish();
    paintPeak(event.peak);
    paintBoard(event.board);
    for (const tile of event.raised) {
      animate(nodes.get(rules.key(tile)), [
        { transform: 'rotateY(90deg)', filter: 'brightness(2)' },
        { transform: 'rotateY(-12deg) scale(1.12)', offset: .7 },
        { transform: 'rotateY(0)' },
      ], 380, { delay: 28 * tile.x, fill: 'backwards' });
    }
    animate(byId('goal'), [{ transform: 'scale(1.26)' }, { transform: 'scale(1)' }], 455);
    await pause(670);
  }

  function showHand() {
    animate(current.firstElementChild, [
      { opacity: .1, transform: 'translateY(-36%) scale(.83)' },
      { opacity: 1, transform: 'translateY(5%) scale(1.06)', offset: .72 },
      { transform: 'translateY(0)' },
    ], 206);
  }

  async function move(action) {
    if (busy || panel.open || rules.over(state)) return;
    const turn = rules.play(state, action);
    if (!turn) {
      hint(action.kind === 'fly' ? '同牌要有三张才能飞碰' : '这列满了，换一列吧', 1500);
      return;
    }
    busy = true;
    flying = false;
    audio.enable();
    const old = state;
    previous = old;
    state = turn.state;
    // 即使在一半动画时关闭页面，再进来也会是一副已经结算好的牌。
    save();
    clearTimeout(hintTimer);
    callout.textContent = '';
    table.dataset.mode = 'busy';
    current.hidden = guide.hidden = true;
    highlight([]);
    reserve.forEach(button => { button.disabled = true; });
    flyButton.disabled = undoButton.disabled = true;
    if (action.kind === 'fly') paintEnergy(0);
    try {
      for (const event of turn.events) {
        if (event.kind === 'drop') await drop(event);
        if (event.kind === 'merge') await combine(event);
        if (event.kind === 'rise') await rise(event);
      }
      if (turn.chain) await pause(112);
    } finally {
      best = Math.max(best, state.score);
      flying = rules.full(state) && !rules.over(state);
      busy = false;
      callout.textContent = '';
      render();
    }
    showHand();
    const gain = state.score - old.score;
    const spoken = turn.chain ? `${turn.chain}连碰，得${gain}分。` : '';
    byId('status').textContent = `${spoken}本局${state.score}分。当前手牌${names[state.hand[0]]}。`;
    if (ready && old.energy < feathers) {
      audio.flourish();
      animate(flyButton, [{ transform: 'scale(1)' }, { transform: 'scale(1.17)' }, { transform: 'scale(1)' }], 405);
    }
    if (state.peak === top && old.peak < top) showResult(true);
    else if (rules.over(state)) showResult(false);
    else if (flying) hint('桌面已满，点一张亮牌飞碰解围');
    else if (state.peak > old.peak) hint(`合出${names[state.peak]}，现在从${names[rules.floor(state.peak)]}起摸`, 3000);
    else if (turn.chain >= 2) hint(`${turn.chain} 连碰  +${number(gain)} 分${ready ? '  ·  飞碰就绪' : ''}`, 2300);
  }

  function swap(index) {
    if (busy || flying || rules.full(state)) return;
    const hand = state.hand;
    if (hand[0] === hand[index]) {
      hint('两张牌一样，手牌没变', 1200);
      return;
    }
    audio.enable();
    audio.note(554, .13, .16);
    audio.note(739, .13, .16, .062);
    [hand[0], hand[index]] = [hand[index], hand[0]];
    save();
    render();
    showHand();
    byId('status').textContent = `换成了${names[hand[0]]}`;
    animate(reserve[index - 1], [{ transform: 'rotateY(88deg)' }, { transform: 'rotateY(0deg)' }], 208);
  }

  function toggleFly(fromKey = false) {
    if (busy || rules.over(state)) return;
    if (!ready) {
      hint(`还差 ${feathers - state.energy} 根羽毛，连碰攒得更快`, 2300);
      return;
    }
    if (!available.size) {
      hint('桌面还没有三张相同的牌', 2200);
      return;
    }
    audio.enable();
    audio.note(660, .19, .23);
    flying = !flying;
    render();
    if (flying && (fromKey || flyButton.matches(':focus-visible'))) pieces.querySelector('button')?.focus();
    if (!flying && fromKey) lanes.children[aim].focus();
  }

  function resetBoard(next) {
    state = next;
    previous = null;
    flying = rules.full(state) && !rules.over(state);
    aim = center;
    drag = null;
    save();
    render();
    showHand();
    audio.enable();
    audio.clack();
  }

  function undo() {
    if (!busy && previous) {
      resetBoard(previous);
      hint('已撤回上一步', 1200);
    }
  }

  function showPanel(heading, html, choices) {
    if (busy) return;
    drag = null;
    byId('panel-heading').textContent = heading;
    byId('content').innerHTML = html;
    const buttons = choices.map(([text, run], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      if (index === 0 && choices.length > 1) button.className = 'minor';
      button.addEventListener('click', () => {
        panel.close();
        run?.();
      });
      return button;
    });
    byId('choices').replaceChildren(...buttons);
    panel.showModal();
    panel.scrollTop = 0;
  }

  function howToPlay() {
    showPanel('连碰玩法', `
      <div class="example" aria-label="三张一筒合成一张二条">${tiles[1].repeat(3)}<strong>→</strong>${tiles[2]}</div>
      <div class="directions">
        <p><b>落牌</b><span>点一列，手牌就落到底。点「下两张」里的任意一张，可以免费换到手里。</span></p>
        <p><b>连碰</b><span>至少三张同牌上下左右相连，拐弯也算。新牌留在落点，空位上方的牌继续落。第二碰得双倍，第三碰得三倍。</span></p>
        <p><b>攒羽毛</b><span>一手里第一碰攒一根，第二碰攒两根，依次增加。四张起叫杠，每多一张再送一根。</span></p>
        <p><b>飞碰</b><span>用六根羽毛，点一张亮牌，把最近两张同牌吸过来。飞碰不耗手牌，从第二碰起又能攒羽毛。</span></p>
        <p><b>登顶</b><span>合出金雀就登顶。没时间限制，满桌又不能飞碰才结束。</span></p>
      </div>
      <p class="keys">← → 选列　空格落牌　1–7 直选　F 飞碰</p>
    `, [['看牌谱', showAlbum], ['回到牌桌']]);
  }

  function showAlbum() {
    const gallery = names.slice(1).map((name, i) => {
      const rank = i + 1;
      const kind = rank === state.peak ? 'peak' : rank > state.peak ? 'future' : '';
      return `<span class="${kind}">${tiles[rank]}${name}</span>`;
    }).join('');
    showPanel('升阶牌谱', `
      <div class="gallery">${gallery}</div>
      <p>本局最高 <b>${names[state.peak]}</b>　最长 <b>${state.longest} 连碰</b></p>
      <p>从六万开始，每次突破本局最高阶，桌上和手里的最低阶牌都会一起升一级。升完还能接着碰。</p>
      <p>三张金雀碰成满贯，腾出空位并补满羽毛。</p>
    `, [['看玩法', howToPlay], ['回到牌桌']]);
  }

  function confirmRestart() {
    showPanel('重新开局？', '<p>当前这局会清空，最高分会保留。</p>',
      [['接着玩'], ['重新开局', () => resetBoard(rules.deal())]]);
  }

  function showResult(won) {
    const choices = won
      ? [['再开一局', confirmRestart], ['继续冲分']]
      : [...(previous ? [['撤回一步', undo]] : []), ['再开一局', () => resetBoard(rules.deal())]];
    showPanel(won ? '金雀登顶！' : '牌桌满了', `
      <div class="example">${tiles[state.peak]}</div>
      <div class="summary">${number(state.score)}</div>
      <p>最高牌 <b>${names[state.peak]}</b>　最长 <b>${state.longest} 连碰</b>　共 ${state.moves} 手</p>
      <p>${won ? '凑齐三张金雀，冲一次满贯！' : '没有空位可以落牌了。'}</p>
    `, choices);
  }

  function dropAt(x) {
    if (busy || flying || panel.open) return;
    select(x);
    move({ kind: 'drop', x });
  }

  function columnAt(event) {
    const rect = pieces.getBoundingClientRect();
    return Math.min(columns - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * columns)));
  }

  for (let x = 0; x < columns; x++) {
    const lane = document.createElement('button');
    lane.type = 'button';
    lane.addEventListener('focus', () => select(x));
    lane.addEventListener('click', event => {
      // 手指滑到另一列后松开，由 pointerup 决定落点。键盘和读屏仍走原生按钮。
      if (event.detail === 0) dropAt(x);
    });
    lanes.append(lane);
  }

  table.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || busy || flying) return;
    audio.enable();
    drag = event.pointerId;
    table.setPointerCapture(drag);
    select(columnAt(event));
  });
  table.addEventListener('pointermove', event => {
    if (busy || flying || (event.pointerType !== 'mouse' && event.pointerId !== drag)) return;
    const x = columnAt(event);
    if (x !== aim) select(x);
  });
  table.addEventListener('pointerup', event => {
    if (event.pointerId !== drag) return;
    drag = null;
    const rect = table.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
    dropAt(columnAt(event));
  });
  table.addEventListener('lostpointercapture', event => {
    if (event.pointerId === drag) drag = null;
  });
  table.addEventListener('pointercancel', () => { drag = null; });

  function previewFly(event) {
    if (!flying || busy) return;
    const target = event.target.closest('button.piece');
    if (target) highlight(rules.fly(state.board, Number(target.dataset.x), Number(target.dataset.y)));
  }

  pieces.addEventListener('pointerover', previewFly);
  pieces.addEventListener('focusin', previewFly);
  pieces.addEventListener('pointerleave', () => {
    if (flying) highlight([]);
  });
  pieces.addEventListener('click', event => {
    if (!flying || busy) return;
    const target = event.target.closest('button.piece');
    if (!target) return;
    move({ kind: 'fly', x: Number(target.dataset.x), y: Number(target.dataset.y) });
  });
  reserve.forEach((button, i) => button.addEventListener('click', () => swap(i + 1)));
  flyButton.addEventListener('click', () => toggleFly());
  undoButton.addEventListener('click', undo);
  byId('how').addEventListener('click', howToPlay);
  byId('album').addEventListener('click', showAlbum);
  byId('restart-game').addEventListener('click', confirmRestart);
  byId('close-panel').addEventListener('click', () => panel.close());
  soundButton.addEventListener('click', () => {
    sound = !sound;
    if (sound) {
      audio.enable();
      audio.note(659, .2, .34);
    } else {
      audio.mute();
    }
    paintSound();
    save();
  });
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
  });

  document.addEventListener('keydown', event => {
    if (busy || panel.open || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    const key = event.key;
    if (key.toLowerCase() === 'f' || (flying && key === 'Escape')) {
      if (!event.repeat) toggleFly(true);
      return;
    }
    if (flying) return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      const x = (aim + columns + (key === 'ArrowLeft' ? -1 : 1)) % columns;
      select(x);
      lanes.children[x].focus({ preventScroll: true });
    } else if (/^[1-7]$/.test(key) && !event.repeat) {
      dropAt(Number(key) - 1);
    } else if ((key === ' ' || key === 'Enter') && (event.target === document.body || lanes.contains(event.target))) {
      event.preventDefault();
      if (!event.repeat) dropAt(aim);
    }
  });

  paintSound();
  render();
  if (rules.over(state)) showResult(false);
})();
