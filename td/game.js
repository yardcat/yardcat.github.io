import {
  W, CELLS, col, row, stops, trees, address, starNames, stars, colors, towers, enemies, waves,
  newGame, buildable, canRefresh, refresh, buy, sell, refund, refreshPrice, difficulties, options, merge,
  roster, withdraw, place, capacity, BENCH_SIZE, formation, bonds, bonuses, statsFor,
  slotPrice, slotPrices, expand, payout, interest,
} from './rules.mjs?v=3.0.0';
import { startBattle, step, STEP } from './battle.mjs?v=3.0.0';
import { cellAt, createScene } from './scene.js?v=3.0.0';
import { createRecords } from './records.js?v=3.0.0';

const $ = id => document.getElementById(id);
const records = createRecords();
const { book } = records;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene($('board'), paint);
const ui = { shop: false, placing: null, pick: 0, cell: -1, cursor: -1, time: 0, calm: motion.matches };
let resume = records.load();
let selectedDifficulty = resume?.difficulty ?? book.unlocked;
let game = null;
let speed = 1;
let back = null;
let timer;
let raf;
let lastTime;
let elapsed = 0;
let nextSave = 0;
let lastHud = '';
let audio;

// 只在玩家操作时启动音频，短音符由本机生成，静音状态随图鉴一起保存。
function chime(...tones) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || book.sound === false) return;
  try {
    audio ??= new Context();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    tones.forEach((tone, i) => {
      const start = audio.currentTime + i * .085;
      const voice = audio.createOscillator();
      const volume = audio.createGain();
      voice.frequency.value = tone;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(.036, start + .008);
      volume.gain.exponentialRampToValueAtTime(.0001, start + .34);
      voice.connect(volume).connect(audio.destination);
      voice.start(start);
      voice.stop(start + .36);
    });
  } catch { /* 内置浏览器禁用音频时仍可正常对局。 */ }
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, fn, cls = 'pill') {
  const node = el('button', text, cls);
  node.onclick = fn;
  return node;
}
function bar(...items) {
  const node = el('div', undefined, 'actions');
  node.append(...items);
  return node;
}
function notes(text) { return el('p', text, 'sub'); }
function toast(text) {
  clearTimeout(timer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  timer = setTimeout(() => { $('toast').hidden = true; }, 2300);
}
function show(title, previous = null) {
  const sheet = $('sheet');
  $('toast').hidden = true;
  $('sheet-title').textContent = title;
  $('back').hidden = !previous;
  back = previous;
  $('content').replaceChildren();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  loop();
  return $('content');
}
function close() {
  if ($('sheet').open) $('sheet').close();
  loop();
}
function paint() {
  scene.paint(game, ui);
}
function save() {
  if (game) records.save(game);
}

// 自动保存和后台暂停都只触及本机；防止恢复时把离开页面的整段时间算成漏怪。
function loop() {
  cancelAnimationFrame(raf);
  lastTime = performance.now();
  if (document.hidden || $('sheet').open) return;
  const idle = !ui.calm && (!game || game.towers.length > 0);
  if (idle || game?.phase === 'battle') raf = requestAnimationFrame(tick);
}
function tick(now) {
  const fighting = game?.phase === 'battle';
  if (now - lastTime < (game && !fighting ? 120 : 30)) {
    raf = requestAnimationFrame(tick);
    return;
  }
  const dt = Math.min((now - lastTime) / 1000, .16);
  lastTime = now;
  if (fighting) {
    const round = game.fight;
    elapsed += dt * speed;
    while (elapsed >= STEP && game.phase === 'battle') {
      step(game);
      elapsed -= STEP;
    }
    if (game.phase !== 'battle') {
      if (game.phase === 'ready') {
        ui.cell = -1;
        chime(523, 659, 784);
        update();
        toast('赏金 +' + round.bounty + '　过波 +' + (2 + round.buffs.harvest) + '　利息 +' + round.interest);
      } else finish();
      return;
    }
    if (now > nextSave) {
      save();
      nextSave = now + 4000;
    }
    battleHud();
  } else ui.time += dt;
  paint();
  raf = requestAnimationFrame(tick);
}
function battleHud() {
  const f = game.fight;
  const left = f.queue.length + f.units.filter(m => m.kind === 'person').length;
  const chief = f.units.find(m => m.type === 9);
  const t = f.defenses.find(item => item.cell === ui.cell);
  const key = [left, game.coins, game.minutes, game.stats.stopped, chief?.id, ui.cell, t?.off > f.time].join('/');
  if (chief) $('boss-bar').value = chief.hp / chief.max;
  if (key === lastHud) return;
  lastHud = key;
  $('coins').textContent = game.coins;
  economy();
  $('boss').hidden = !chief;
  $('minutes').textContent = game.minutes;
  if (t) {
    $('prompt').textContent = towers[t.type].name + (t.off > f.time ? ' · 停工' : ' · ' + towers[t.type].role);
    $('route').textContent = '射程 ' + t.range + ' 格';
    return;
  }
  $('prompt').textContent = '还有 ' + left + ' 人';
  $('route').textContent = '已劝退 ' + game.stats.stopped + ' 人';
}
function pickDifficulty() {
  const page = show('选择难度');
  page.append(notes('守住全部十二波可解锁下一档。解锁进度保存在本机，最高难度为 5。'));
  for (const { name, level, health, speed, gap } of difficulties) {
    const locked = level > book.unlocked;
    const option = button('', () => {
      if (resume && resume.difficulty !== level) {
        const confirm = show('切换到难度 ' + level + '？', pickDifficulty);
        confirm.append(notes('开始新难度将放弃正在进行的对局。'),
          bar(button('取消', pickDifficulty), button('开始新局', () => play(newGame(level)), 'primary')));
        return;
      }
      selectedDifficulty = level;
      homeText();
      close();
    }, 'row mode');
    const title = el('span', '难度 ' + level + ' · ' + name);
    title.append(el('div', '血量 ' + Math.round(health * 100) + '% · 移速 ' + Math.round(speed * 100)
      + '% · 间隔 ' + Math.round(gap * 100) + '%', 'sub'));
    option.append(title, el('strong', locked ? '未解锁' : selectedDifficulty === level ? '已选' : '选择'));
    option.disabled = locked;
    option.setAttribute('aria-pressed', String(selectedDifficulty === level));
    page.append(option);
  }
}

function homeText() {
  const mode = difficulties[selectedDifficulty - 1];
  $('difficulty').textContent = '难度 ' + mode.level + ' · ' + mode.name + '　已解锁 ' + book.unlocked + '/5　›';
  $('nickname').textContent = book.name + '　·　局末自动上榜　✎';
  $('best').textContent = resume ? '第 ' + (resume.wave + 1) + ' 波　·　还剩 ' + resume.minutes + ' 分钟'
    : book.best ? '本机最高分　' + book.best.toLocaleString() : '守住十二波，赶上六点的末班车';
  $('start').textContent = resume ? '继续值日' : '开始值日';
}
function home() {
  if (game) { save(); resume = game; }
  game = null;
  ui.cell = -1;
  ui.cursor = -1;
  ui.placing = null;
  $('home').hidden = false;
  $('board').tabIndex = -1;
  $('hud').hidden = true;
  $('stage').classList.remove('drawing');
  homeText();
  paint();
  close();
}

function play(round) {
  close();
  game = round;
  selectedDifficulty = game.difficulty;
  resume = null;
  ui.pick = 0;
  ui.cell = -1;
  ui.placing = null;
  ui.shop = false;
  speed = 1;
  elapsed = 0;
  $('home').hidden = true;
  $('board').tabIndex = 0;
  $('hud').hidden = false;
  update();
  if (!records.writable) toast('本机无法保存，关闭页面会丢失进度。');
}
function nextWave() {
  if (game.phase !== 'ready' || !game.towers.length) return;
  ui.shop = false;
  ui.placing = null;
  ui.cell = -1;
  elapsed = 0;
  startBattle(game);
  chime(784, 587);
  update();
}
function selectCell(cell) {
  if (!game || cell < 0) return;
  if (game.phase === 'battle') {
    const f = game.fight;
    const t = f.defenses.find(item => item.cell === cell);
    if (t && ui.cell === cell) return towerDetails(t);
    ui.cell = t ? cell : -1;
    battleHud();
    paint();
    if (!t) {
      // 手指通常点在头顶，按人物中心而非脚底寻找最近的来客。
      const gap = m => Math.hypot(col(cell) - m.x, row(cell) - m.y + .32);
      const m = f.units.filter(n => gap(n) < .87).sort((a, b) => gap(a) - gap(b))[0];
      if (m) inspectVisitor(m);
    }
    return;
  }
  if (!buildable(cell)) return toast(trees.includes(cell) ? '银杏花坛不能上阵。' : '这里是固定路线，请点路旁空地。');
  if (ui.placing) return deploy(ui.placing, cell);
  const tower = game.towers.find(t => t.cell === cell);
  if (tower && ui.cell === cell) return towerDetails(tower);
  ui.cell = ui.cell === cell ? -1 : cell;
  ui.shop = false;
  update();
}

// 选格后，轻点「上阵」和向上甩牌落在同一个位置。也可以先选人，再点地面。
function deploy(t, cell = ui.cell) {
  if (game.phase !== 'ready') return;
  close();
  ui.shop = false;
  if (!buildable(cell)) {
    ui.placing = t;
    ui.cell = -1;
    update();
    toast('点路旁空地上阵，点场上人物可互换。');
    return;
  }
  const before = formation(game.towers);
  const error = place(game, t, cell);
  ui.placing = error ? t : null;
  ui.cell = -1;
  update();
  if (error) return toast(error);
  const after = formation(game.towers);
  const gained = after.filter((b, i) => b.level > before[i].level);
  const separate = after.some(b => b.misplaced && b.members.includes(t.type));
  if (gained.length) {
    toast('激活 ' + gained.map(b => b.name + (b.kind === '奇缘' ? '' : ' ' + b.count + ' 人')).join(' · ') + (separate ? ' · 风火需靠近' : ''));
    chime(523, 659, 784, 1047);
  } else {
    if (separate) toast('孙悟空和哪吒靠近到两格内可激活风火。');
    chime(523, 784);
  }
}

function benchCard(t) {
  const card = artwork(t, e => {
    if (!moved || !e.detail) towerDetails(t);
  });
  let origin = null;
  let moved = false;
  card.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    origin = { id: e.pointerId, x: e.clientX, y: e.clientY };
    card.setPointerCapture(e.pointerId);
  };
  card.onpointermove = e => {
    if (origin?.id !== e.pointerId) return;
    const x = e.clientX - origin.x, y = e.clientY - origin.y;
    if (Math.hypot(x, y) > 9) moved = true;
    if (!moved || ui.calm) return;
    card.classList.add('swiping');
    card.style.transform = 'translate(' + x * .25 + 'px,' + Math.max(-72, Math.min(0, y)) + 'px) scale(1.1)';
  };
  function reset() {
    origin = null;
    card.classList.remove('swiping');
    card.style.removeProperty('transform');
  }
  card.onpointerup = e => {
    if (origin?.id !== e.pointerId) return;
    const dx = e.clientX - origin.x;
    const up = origin.y - e.clientY;
    reset();
    if (up < 28 || up < Math.abs(dx) * .9) return;
    moved = true;
    const drop = cellAt($('board'), e);
    deploy(t, buildable(ui.cell) ? ui.cell : drop);
  };
  card.onpointercancel = card.onlostpointercapture = reset;
  return card;
}

function changeSpeed() {
  speed = speed === 1 ? 2 : 1;
  $('rate').textContent = '×' + speed;
  toast(speed === 2 ? '战斗已切换到二倍速' : '战斗已恢复一倍速');
}
function update() {
  const fighting = game.phase === 'battle';
  $('stage').classList.toggle('drawing', ui.shop);
  $('draft').hidden = !ui.shop;
  $('toolbar').hidden = ui.shop;
  $('boss').hidden = true;
  $('minutes').textContent = game.minutes;
  $('coins').textContent = game.coins;
  $('rate').textContent = '×' + speed;
  $('wave').textContent = '第 ' + (game.wave + 1) + ' 波 / 12';
  $('forecast').textContent = '难度 ' + game.difficulty + ' · ' + waves[game.wave].title;
  if (fighting) {
    lastHud = '';
    battleHud();
    $('commands').replaceChildren(button('本波来客', inspectWave), button('图鉴', () => gallery()), button('暂停', pause, 'primary'));
  } else if (ui.shop) renderShop();
  else {
    const tower = game.towers.find(t => t.cell === ui.cell);
    const count = options(game).length;
    const moving = ui.placing;
    const full = game.towers.length >= capacity(game);
    const buttons = [];
    $('route').textContent = game.wave === waves.length - 1 ? '最终波' : '过波 +' + payout(game) + ' 块';
    if (moving) {
      $('prompt').textContent = towers[moving.type].name + (full && game.bench.includes(moving) ? ' · 点人物交换' : ' · 点地面上阵');
      buttons.push(button('取消', () => { ui.placing = null; update(); }));
    } else {
      $('prompt').textContent = tower ? stars[tower.rank] + ' ' + towers[tower.type].name
        : ui.cell >= 0 ? address(ui.cell) + (game.bench.length ? ' · 上滑暂存牌' : ' · 已选中')
        : !roster(game).length ? '先抽牌购买' : full ? '已满员 · 可换人' : game.bench.length ? '点地面选格' : '上阵位有空余';
      buttons.push(button('抽牌', openShop, 'draw-button'));
      if (tower) buttons.push(button('详情', () => towerDetails(tower)));
      else buttons.push(button(count ? '升星 ' + count : '合成', () => workshop(), count ? 'fuse' : 'pill'));
      const start = button('迎战', nextWave, 'primary');
      start.disabled = !game.towers.length;
      buttons.push(start);
    }
    $('commands').replaceChildren(...buttons);
  }
  economy();
  lineup();
  save();
  paint();
  loop();
}

function openShop() {
  ui.shop = true;
  ui.placing = null;
  ui.pick = game.cards.findIndex(t => t && towers[t.type].cost <= game.coins);
  update();
}
function foldShop() {
  ui.shop = false;
  update();
}
function renderShop() {
  $('hand').replaceChildren(...game.cards.map((card, i) => {
    if (!card) return el('span', '已售', 'sold');
    const node = artwork(card, () => choose(i));
    node.style.setProperty('--i', i);
    if (completes(card)) node.append(el('span', '升星', 'match'));
    return node;
  }));
  choose(game.cards[ui.pick] ? ui.pick : game.cards.findIndex(Boolean));
}
function choose(i) {
  const card = game.cards[i];
  if (i >= 0 && !card) return;
  ui.pick = i;
  $('inspect').hidden = !card;
  $('reroll').textContent = '刷新 · ' + refreshPrice(game) + ' 块';
  $('reroll').disabled = !canRefresh(game);
  $('purchase').disabled = !card;
  $('purchase').textContent = '购买';
  Array.from($('hand').children).forEach((node, k) => {
    if (game.cards[k]) node.setAttribute('aria-pressed', String(k === i));
  });
  if (!card) {
    $('chosen').textContent = '本手已售完';
    $('card-info').textContent = '花 ' + refreshPrice(game) + ' 块刷新五张新牌。过波后商店保留原样。';
    return;
  }
  const def = towers[card.type];
  const full = game.bench.length === BENCH_SIZE;
  const matched = completes(card);
  const hints = [affinities(card.type)];
  if (game.coins < def.cost) hints.push('还差 ' + (def.cost - game.coins) + ' 块');
  else if (full && !matched) hints.push('暂存区已满，请先上阵、合成或出售');
  else if (matched) hints.push(full ? '可直接买入升星' : '买入后可升二星');
  else {
    const current = formation(game.towers);
    const preview = game.towers.filter(t => t.cell !== ui.cell);
    const unlocked = formation([...preview, { ...card, cell: buildable(ui.cell) ? ui.cell : undefined }])
      .filter((b, index) => b.level > current[index].level);
    if (unlocked.length) hints.push('可激活' + unlocked.map(b => b.name).join('、'));
    if (copies(card)) hints.push('已有 ' + copies(card) + ' 张一星');
  }
  $('chosen').textContent = def.name + ' · ' + def.role;
  $('card-info').replaceChildren(el('b', hints.join('　')), el('span', def.details[0]));
  $('purchase').disabled = game.coins < def.cost || (full && !matched);
  $('purchase').textContent = (full && matched ? '购买升星' : '购买') + ' · ' + def.cost + ' 块';
}
function purchase() {
  const t = game.cards[ui.pick];
  if (!t || game.coins < towers[t.type].cost) return;
  if (game.bench.length === BENCH_SIZE && completes(t)) return workshop(t);
  if (!buy(game, t)) return;
  chime(659, 988);
  ui.pick = game.cards.findIndex(card => card && towers[card.type].cost <= game.coins);
  update();
  toast(towers[t.type].name + ' 已暂存' + (copies(t) >= 3 ? '，可合成二星。' : '，选格后上滑卡牌上阵。'));
}
function reroll() {
  if (!refresh(game)) return;
  chime(392, 494, 587);
  openShop();
}

function economy() {
  const f = game.fight;
  const price = slotPrice(game);
  $('capacity').textContent = '上阵 ' + game.towers.length + '/' + capacity(game);
  $('earnings').textContent = game.wave === waves.length - 1 ? (f ? '击退 +' + f.bounty + ' ›' : '最终波 · 钱袋 ›') : f ? '击退 +' + f.bounty + ' · 利息 +' + f.interest + ' ›'
    : '预计利息 +' + interest(game.coins) + ' ›';
  $('expand').hidden = !!f;
  $('expand').textContent = price ? '解锁一位 · ' + price + ' 块' : '位置已全开';
  $('expand').disabled = !price || game.coins < price;
}
function budget() {
  const page = show('钱袋 · ' + game.coins + ' 块');
  const f = game.fight;
  const earned = f ? f.interest : interest(game.coins);
  const final = game.wave === waves.length - 1;
  const harvest = bonuses(game.towers).harvest;
  const lines = [
    [f ? '本波已到账的赏金' : '上阵人数', f ? '+' + f.bounty : game.towers.length + '/' + capacity(game)],
  ];
  if (final) lines.push(['最终波', '不再发放过波奖励和利息']);
  else lines.push(['过波奖励', '+2'], ['山河加成', '+' + harvest], [f ? '本波锁定利息' : '预计利息', '+' + earned]);
  for (const [title, value] of lines) {
    const line = el('div', undefined, 'row');
    line.append(el('span', title), el('strong', value));
    page.append(line);
  }
  page.append(notes('每击退一位来客立即得 1 块，首领 5 块。分身和占座包没有赏金。'),
    notes('按开战时的钱计息，每存 10 块得 1 块，最多 4 块。赏金从下一波开始计息。过波奖励和利息在进入下一波时发放。'),
    notes('初始两位。第 3 至 7 个上阵位依次花 ' + slotPrices.join('、') + ' 块解锁，本局内一直有效。商店只在付费刷新时换牌。'),
    bar(button('知道了', close, 'primary')));
}
function unlockSlot() {
  if (!expand(game)) return;
  chime(523, 784, 1047);
  update();
  toast('已解锁第 ' + capacity(game) + ' 个上阵位。');
}

function lineup() {
  const team = formation(game.towers);
  const pairs = team.filter(b => b.kind === '奇缘' && b.level);
  const nodes = team.filter(b => b.kind !== '奇缘').map(b => {
    const chip = el('span', b.name + b.count, 'bond level-' + b.level);
    chip.title = b.level ? b.describe(b.value) : '凑齐两人激活';
    return chip;
  });
  const title = el('b', '羁绊 ›');
  if (pairs.length) title.append(el('small', '奇缘 ' + pairs.length));
  $('synergies').replaceChildren(title, ...nodes);
  $('reserves').hidden = game.phase === 'battle';
  if ($('reserves').hidden) return;
  $('bench-count').replaceChildren(el('b', '暂存区'), el('span', game.bench.length + ' / ' + BENCH_SIZE));
  const fusible = new Set(options(game).flat());
  const slots = Array.from({ length: BENCH_SIZE }, (_, i) => {
    const t = game.bench[i];
    if (!t) {
      const slot = button('＋', fillSlot, 'vacancy');
      slot.setAttribute('aria-label', '将场上人物移到暂存区');
      return slot;
    }
    const card = benchCard(t);
    if (t === ui.placing) card.classList.add('selected');
    if (fusible.has(t)) card.classList.add('lit');
    return card;
  });
  $('bench').replaceChildren(...slots);
}

function fillSlot() {
  if (!game.towers.length) return benchView();
  const selected = game.towers.find(t => t.cell === ui.cell);
  if (selected) return toBench(selected);
  const page = show('选择暂存的人物');
  const grid = el('div', undefined, 'collection');
  for (const t of game.towers) {
    const slot = el('div', undefined, 'entry');
    slot.append(artwork(t, () => toBench(t)), el('span', address(t.cell)));
    grid.append(slot);
  }
  page.append(notes('点一张场上人物牌将其收回暂存区。'), grid);
}
function toBench(t) {
  if (!withdraw(game, t)) return;
  ui.placing = null;
  ui.cell = -1;
  close();
  update();
}

function artwork({ type, rank }, fn) {
  const card = fn ? button('', fn, 'card') : el('div', undefined, 'card portrait');
  const def = towers[type];
  card.dataset.cost = def.cost;
  card.setAttribute('aria-label', def.name + ' · ' + starNames[rank] + ' · ' + def.cost + ' 块');
  card.style.setProperty('--rarity', colors[def.cost - 1]);
  const figure = el('span', undefined, 'figure');
  figure.setAttribute('aria-hidden', 'true');
  if (type >= 6) figure.classList.add('second');
  figure.style.setProperty('--cx', type % 3 * 50 + '%');
  figure.style.setProperty('--cy', type % 6 >= 3 ? '100%' : '0%');
  card.append(figure, el('b', towers[type].name, 'hero-name'), el('span', stars[rank], 'grade'), el('span', String(def.cost), 'price'));
  return card;
}
function affinities(type) {
  return bonds.filter(b => b.members.includes(type)).map(b => b.name).join(' · ');
}
function copies(card) {
  return roster(game).filter(t => card.type === t.type && card.rank === t.rank).length;
}
function completes(card) {
  return card.rank < 2 && copies(card) >= 2;
}
function locationOf(t) {
  if (game.cards.includes(t)) return '新牌';
  return game.bench.includes(t) ? '暂存 ' + (game.bench.indexOf(t) + 1) : address(t.cell);
}
function benchView() {
  const page = show('暂存区 · ' + game.bench.length + '/' + BENCH_SIZE);
  const here = () => benchView();
  page.append(notes('购买的牌保存在这里。点地面高亮格子，向上滑动暂存牌或点「上阵」。上场后才计入羁绊。'));
  if (game.bench.length) {
    const grid = el('div', undefined, 'collection');
    for (const t of game.bench) grid.append(artwork(t, () => towerDetails(t, here)));
    page.append(grid);
  } else page.append(notes('还没有暂存的牌。'));
  page.append(bar(button('羁绊详情', () => gallery(1, here)), button('返回', close, 'primary')));
}
function profile(page, t, active) {
  const def = towers[t.type];
  const stats = statsFor(t, bonuses(active ? game.towers : []), active ? game.wave : 0, active ? game.towers : []);
  page.append(artwork(t), el('p', def.cost + ' 费 · ' + def.role + ' · ' + affinities(t.type), 'center'),
    notes((active ? '本波' : '基础') + '　威力 ' + Math.round(stats.power) + '　射程 ' + stats.range + ' 格　间隔 ' + stats.cooldown.toFixed(2) + ' 秒'),
    el('p', def.details[t.rank]));
}
function towerDetails(t, previous) {
  const benched = game.bench.includes(t);
  const page = show(towers[t.type].name + ' · ' + locationOf(t), previous);
  profile(page, t, !benched);
  if (game.phase === 'battle') {
    const time = game.fight.time;
    if (t.off > time) page.append(notes('停工中，还剩 ' + (t.off - time).toFixed(1) + ' 秒。'));
    page.append(bar(button('继续迎战', close, 'primary')));
    return;
  }
  const actions = [];
  if (options(game).some(group => group.includes(t))) actions.push(button('合成升星', () => workshop(t), 'fuse'));
  if (!benched && game.bench.length < BENCH_SIZE) actions.push(button('暂存', () => toBench(t)));
  const target = benched && buildable(ui.cell) ? ' · ' + address(ui.cell) : '';
  actions.push(button(benched ? '上阵' + target : '调位', () => deploy(t, benched ? ui.cell : -1), 'primary'));
  const sale = button('出售 · ' + refund(t) + ' 块', () => {
    const confirm = show('出售人物？', () => towerDetails(t, previous));
    confirm.append(el('p', '出售' + starNames[t.rank] + towers[t.type].name + '，收回 ' + refund(t) + ' 块。'),
      bar(button('取消', () => towerDetails(t, previous)), button('出售', () => {
        if (!sell(game, t)) return;
        ui.placing = null;
        if (ui.cell === t.cell) ui.cell = -1;
        close();
        update();
      }, 'primary')));
  });
  sale.disabled = roster(game).length < 2;
  page.append(bar(...actions), bar(button('查看各星技能', () => inspectCard(t, () => towerDetails(t, previous))), sale));
}
function workshop(filter = null) {
  const incoming = filter && game.cards.includes(filter) ? filter : null;
  const groups = options(game, incoming).filter(group => !filter || group.includes(filter));
  const page = show('三合一升星', filter && !incoming ? () => towerDetails(filter) : null);
  page.append(notes(incoming ? '选位置后支付 ' + towers[incoming.type].cost + ' 块，使用新牌和两张同名一星牌直接升星。'
    : '三张同名同星人物可合成，最多三星。选择要保留的位置，另两张会消耗。'));
  if (!groups.length) {
    page.append(el('h3', '一星 × 3 → 二星　二星 × 3 → 三星'));
    const owned = roster(game);
    for (const [i, t] of owned.entries()) {
      if (t.rank === 2 || owned.findIndex(c => c.type === t.type && c.rank === t.rank) !== i) continue;
      const line = el('div', undefined, 'row');
      line.append(el('span', starNames[t.rank] + ' · ' + towers[t.type].name), el('strong', copies(t) + ' / 3'));
      page.append(line);
    }
    page.append(bar(button('人物图鉴', () => gallery(0, () => workshop()))));
    return;
  }
  for (const group of groups) {
    const { type, rank } = group[0];
    const selected = new Set(filter ? [filter] : []);
    for (const t of group) if (selected.size < 3) selected.add(t);
    const heading = starNames[rank + 1] + ' · ' + towers[type].name;
    page.append(el('h3', heading), notes(towers[type].details[rank + 1]));
    const choices = el('div', undefined, 'choices');
    const actions = bar();
    function commit(keep) {
      const t = merge(game, [...selected], keep);
      if (!t) return;
      if (t.rank === 2) records.discover(t.type);
      chime(392, 523, 659, 784, 988, 1047);
      ui.shop = false;
      ui.cell = t.cell ?? -1;
      ui.pick = 0;
      ui.placing = null;
      close();
      update();
      towerDetails(t);
    }
    function refresh() {
      choices.replaceChildren(...group.map(t => {
        const choice = button(locationOf(t), () => {
          if (selected.has(t)) selected.delete(t);
          else if (selected.size < 3) selected.add(t);
          refresh();
        });
        choice.disabled = t === filter || (!selected.has(t) && selected.size === 3);
        choice.setAttribute('aria-pressed', String(selected.has(t)));
        return choice;
      }));
      actions.replaceChildren(...(selected.size === 3
        ? [...selected].filter(t => t !== incoming).map(t => button('留在' + locationOf(t), () => commit(t), 'primary'))
        : [notes('已选 ' + selected.size + '/3，请再选 ' + (3 - selected.size) + ' 张。')]));
    }
    if (group.length > 3) page.append(notes('先取消一个选中位置，再选另一张同级牌。'), choices);
    page.append(actions);
    refresh();
  }
}

function inspectCard(t, previous) {
  const page = show(towers[t.type].name, previous);
  const tabs = el('div', undefined, 'tabs');
  starNames.forEach((name, rank) => {
    tabs.append(button(name, () => inspectCard({ type: t.type, rank }, previous), rank === t.rank ? 'current' : ''));
  });
  page.append(tabs);
  profile(page, t, false);
  page.append(bar(button('羁绊详情', () => gallery(1, () => inspectCard(t, previous))), button('返回', previous ?? close)));
}

function bondsInto(page) {
  const team = game?.towers ?? [];
  const deployed = new Set(team.map(t => t.type));
  page.append(notes('每人有一个阵营、一个职业和一组奇缘。同名只算一人。阵营和职业凑齐两人激活、四人强化。奇缘由指定两人触发。'));
  const list = formation(team).sort((a, b) => b.level - a.level || b.count - a.count);
  for (const b of list) {
    const box = el('section', undefined, 'bond-info level-' + b.level);
    const header = el('div', undefined, 'summary');
    const status = b.misplaced ? ' · 靠近生效' : b.level ? ' · 已激活' : '';
    header.append(el('strong', b.kind + ' · ' + b.name), el('b', b.count + '/' + b.members.length + status));
    const names = el('div', undefined, 'member-list');
    for (const id of b.members) {
      const member = el('span', towers[id].name, deployed.has(id) ? 'on' : '');
      if (deployed.has(id)) member.prepend('✓ ');
      names.append(member);
    }
    box.append(header, names);
    b.values.forEach((n, i) => box.append(el('p', (i + 1) * 2 + ' 人　' + b.describe(n), b.level === i + 1 ? 'enabled' : 'sub')));
    page.append(box);
  }
}
function gallery(tab = 0, previous = null) {
  const page = show('校园图鉴', previous);
  const here = () => gallery(tab, previous);
  const tabs = el('div', undefined, 'tabs');
  ['人物', '羁绊', '来客'].forEach((text, i) => {
    tabs.append(button(text, () => gallery(i, previous), tab === i ? 'current' : ''));
  });
  page.append(tabs);
  if (tab === 2) {
    for (const enemy of enemies) page.append(el('h3', enemy.name), notes(enemy.detail), el('p', '「' + enemy.line + '」'));
  } else if (tab === 1) bondsInto(page);
  else {
    const grid = el('div', undefined, 'collection');
    page.append(notes('三星收集 ' + book.threeStars.length + '/' + towers.length + '　·　点人物查看各星属性和技能'));
    const entries = towers.map((def, type) => ({ type, cost: def.cost }));
    entries.sort((a, b) => a.cost - b.cost).forEach(({ type }) => {
      const owned = game ? roster(game).filter(t => t.type === type) : [];
      const rank = book.threeStars.includes(type) ? 2 : Math.max(0, ...owned.map(t => t.rank));
      const t = { type, rank };
      const slot = el('div', undefined, 'entry');
      slot.append(artwork(t, () => inspectCard(t, here)), el('span', affinities(type)));
      grid.append(slot);
    });
    page.append(grid);
    if (book.badges.length) {
      page.append(el('h3', '值日印章'));
      for (const badge of book.badges) page.append(el('span', badge, 'seal'));
    }
  }
}
function inspectVisitor(m) {
  const enemy = enemies[m.type];
  const bag = m.kind === 'bag';
  const page = show(bag ? '占座包' : m.kind === 'echo' ? '复读分身' : enemy.name);
  page.append(el('h3', '嘴硬值 ' + Math.ceil(m.hp) + ' / ' + m.max + (m.shield > 0 ? '　护盾 ' + Math.ceil(m.shield) : '')));
  if (bag) page.append(el('p', '打掉这个包可以阻止大爷插队。'));
  else if (m.kind === 'echo') page.append(el('p', '纸分身会骗走攻击，抵达车站不会扣时间。'));
  else page.append(el('p', '「' + enemy.line + '」'), notes(enemy.detail));
  if (m.family) page.append(notes('家庭编号 ' + m.family + '，孩子的检讨书能让同编号的家长破防。'));
  const f = game.fight;
  const effects = { arrive: '即将插队', stun: '发呆', marked: '已点名', silent: '禁言', claim: '坐地', breath: '吸气' };
  for (const [key, text] of Object.entries(effects)) {
    if (m[key] > f.time) page.append(notes(text + '　' + (m[key] - f.time).toFixed(1) + ' 秒'));
  }
  page.append(bar(button('继续迎战', close, 'primary')));
}
function inspectWave() {
  const wave = waves[game.wave];
  const page = show('第 ' + (game.wave + 1) + ' 波');
  page.append(el('h3', wave.title), notes('预计到访 ' + wave.order.length + ' 人，不含增援。'));
  for (const type of new Set(wave.order)) {
    const enemy = enemies[type];
    page.append(el('h3', enemy.name + ' × ' + wave.order.filter(i => i === type).length), notes(enemy.detail));
  }
  page.append(bar(button('返回校园', close)));
}
function help(previous = null) {
  const page = show('准时下班指南', previous);
  for (const [heading, text] of [
    ['五档难度', '初次从难度 1 开始。通关已解锁的最高难度才能开启下一档，最高难度 5。可在首页切换。'],
    ['一、先抽牌', '开局 6 块。点「抽牌」看五张卡，选中后点「购买」放入六格暂存区。可以连买，刷新一次 2 块。跨波保留当前手牌和已售位置，只有付费刷新才会换牌。'],
    ['二、点地面，上滑出战', '选中路边空格，再把暂存牌往上甩，或点卡牌选「上阵」。也可先点上阵，再点位置。选中场上人物后上阵可以换人。点两次场上人物可调位、暂存或出售。初始两个上阵位，点「解锁一位」花钱扩充到最多七位。'],
    ['三、费用看颜色，实力看星级', '1 块白色、2 块浅蓝、3 块深蓝、4 块紫色、5 块金色。买到的都是一星。三张同名同星合成一张，最多三星。每次升星增加威力、射程与攻速，并强化技能。满仓时也能购买第三张直接合成。'],
    ['四、搭配与收入', '阵营和职业两人激活、四人强化，指定两人还能触发奇缘。击退来客得 1 块，首领 5 块，分身和占座包不计。进入下一波得 2 块，加山河奖励及利息。开战时每存 10 块得 1 块利息，最多 4 块。卖出一星返原价，二星、三星分别比合成总价少 1、3 块。至少留一人。'],
    ['五、守住固定路线', '来客从校门经过食堂、广场去车站。孩子的检讨书能让同编号的家长清盾、发呆三秒并损失三成嘴硬值。迎战时点来客可暂停看状态。'],
    ['六、守住十五分钟', '孩子、成年人、首领到站分别扣 1、2、5 分钟。守完十二波还有余量就通关。每守住一波得一万分，每剩一分钟得三百分，每劝退一人得十二分，场上每位三星人物加一百分。'],
  ]) page.append(el('h3', heading), el('p', text));
  page.append(bar(button('查看羁绊', () => gallery(1, () => help(previous))), button('知道了', close, 'primary')));
}

function rename() {
  const page = show('值日昵称');
  const input = el('input', undefined, 'input');
  input.value = book.name;
  input.setAttribute('aria-label', '上榜昵称');
  input.autocomplete = 'off';
  const tip = notes('用 1 至 12 个字起个昵称。局末昵称和成绩会显示在公共榜单上。');
  function submit() {
    const name = input.value.trim();
    if (!name || [...name].length > 12 || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name)) {
      tip.textContent = '请使用 1 至 12 个字的昵称，不含控制符。';
      return;
    }
    records.rename(name);
    homeText();
    close();
  }
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) submit(); };
  page.append(tip, input, bar(button('保存昵称', submit, 'primary')));
  input.select();
}

function describeRank(record) {
  if (record.rank === null) return '成绩已在本机，等待上榜。';
  return record.rank ? '提交时排名第 ' + record.rank + ' 位' : '本局未进入前五十。';
}

async function ranking(previous = null) {
  const page = show('准点下班榜', previous);
  const state = notes('正在读取全服前五十…');
  const list = el('div');
  page.append(state, list);
  function draw(rows) {
    list.replaceChildren();
    if (book.last) list.append(el('h3', '上次值日 · ' + book.last.score + ' 分'), notes(describeRank(book.last)));
    if (!rows) return;
    if (!rows.length) list.append(el('p', '还没人上榜，来当第一位值日老师吧。'));
    rows.forEach((entry, i) => {
      const line = el('div', undefined, 'row');
      const player = el('span', (i + 1) + '　' + entry.name);
      player.append(el('div', entry.cleared + ' 波 · 余 ' + entry.minutes + ' 分钟 · 劝退 ' + entry.stopped + ' 人', 'sub'));
      line.append(player, el('strong', entry.score.toLocaleString()));
      list.append(line);
    });
  }
  draw(records.cachedTop);
  try {
    const rows = await records.ranking();
    if (!state.isConnected) return;
    draw(rows);
    state.textContent = '前五十局按分数排名，同分时先上榜的排在前面。';
  } catch {
    if (!state.isConnected) return;
    state.textContent = '暂时连不上服务器。' + (book.pending.length ? '待提交 ' + book.pending.length + ' 局。' : '');
    if (records.cachedTop) state.append(' 下方为上次读取的榜单。');
    state.append(button('重新连接', () => ranking(previous), 'link'));
  }
}

function results() {
  const record = book.last;
  const page = show(record.minutes ? '准点下班！' : '末班车开走了');
  const state = notes(describeRank(record));
  page.append(el('p', record.minutes ? '「走嘛，火锅都开了！」' : '柳随风发来消息「没事，我等你。」', 'center'),
    el('div', record.score.toLocaleString() + ' 分', 'medal'));
  const rows = [
    ['本局难度', record.difficulty + ' · ' + difficulties[record.difficulty - 1].name],
    ['守住的波次', record.cleared + ' / 12'],
    ['剩余时间', record.minutes + ' 分钟'],
    ['成功劝退', record.stopped + ' 人'],
    ['检讨书生效', record.stats.notes + ' 次'],
    ['收走占座包', record.stats.bags + ' 个'],
    ['三星人物', record.heroes + ' 位'],
  ];
  for (const [title, value] of rows) {
    const line = el('div', undefined, 'row');
    line.append(el('span', title), el('strong', value));
    page.append(line);
  }
  for (const badge of record.badges) page.append(el('span', badge, 'seal'));
  if (record.unlocked) page.append(el('p', '已解锁难度 ' + book.unlocked + ' · ' + difficulties[book.unlocked - 1].name, 'center'));
  const next = record.unlocked ? book.unlocked : record.difficulty;
  page.append(state, bar(button('下班榜', () => ranking(results)),
    button(record.unlocked ? '挑战难度 ' + next : '再来一局', () => play(newGame(next)), 'primary')));
  if (record.rank === null) {
    state.textContent = '正在提交 ' + record.name + ' 的成绩…';
    records.sync().then(() => {
      state.textContent = describeRank(record);
    }).catch(() => {
      state.textContent = records.writable ? '成绩已保存在本机，联网后可在下班榜补交。' : '暂时无法提交或保存，请保持页面开启。';
    });
  }
}
function finish() {
  if (game.minutes) chime(523, 659, 784, 1047);
  else chime(494, 392, 330);
  records.settle(game);
  if (book.last.unlocked) selectedDifficulty = book.unlocked;
  game = null;
  resume = null;
  home();
  results();
}
function restart() {
  const page = show('重新开局？', pause);
  page.append(el('p', '当前这局将被放弃，不会提交成绩。图鉴和历史最高分会保留。'),
    bar(button('继续本局', close), button('重新开始', () => play(newGame(game.difficulty)), 'primary')));
}
function pause() {
  save();
  const page = show('值日暂停');
  const stack = el('div', undefined, 'stack');
  const sound = button('', () => {
    records.sound(book.sound === false);
    sound.textContent = book.sound ? '音效 · 开' : '音效 · 关';
    chime(523, 784);
  });
  sound.textContent = book.sound === false ? '音效 · 关' : '音效 · 开';
  stack.append(button('继续', close, 'primary'), button('玩法说明', () => help(pause)),
    button('校园图鉴', () => gallery(0, pause)), button('下班榜', () => ranking(pause)),
    sound, button('重新开局', restart), button('保存并回首页', home));
  page.append(stack, notes(records.writable ? '进度只保存在这个浏览器中。' : '本机存储不可用，关闭页面后无法续局。'));
}

const commands = {
  difficulty: pickDifficulty, help: () => help(), gallery: () => gallery(), rank: () => ranking(), rename, pause, enemy: inspectWave,
  close, back: () => back?.(), rate: changeSpeed, purchase, reroll, fold: foldShop, budget, expand: unlockSlot,
  inspect: () => inspectCard(game.cards[ui.pick]), bonds: () => gallery(1), bench: benchView,
};
for (const node of document.querySelectorAll('[data-action]')) node.onclick = commands[node.dataset.action];
$('start').onclick = () => play(resume ?? newGame(selectedDifficulty));
$('sheet').addEventListener('cancel', e => { e.preventDefault(); close(); });
$('sheet').addEventListener('click', e => {
  if (e.target !== $('sheet')) return;
  const r = $('sheet').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
$('board').onclick = e => {
  ui.cursor = -1;
  selectCell(cellAt($('board'), e));
};
$('board').onfocus = () => {
  if (!game || !$('board').matches(':focus-visible')) return;
  ui.cursor = ui.cell >= 0 ? ui.cell : stops[0];
  paint();
};
$('board').onblur = () => { ui.cursor = -1; paint(); };
$('board').addEventListener('keydown', event => {
  if (!game) return;
  const dir = { ArrowUp: -W, ArrowDown: W, ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (ui.cursor < 0) ui.cursor = ui.cell >= 0 ? ui.cell : stops[0];
  if (dir) {
    event.preventDefault();
    const next = ui.cursor + dir;
    if (next >= 0 && next < CELLS && Math.abs(col(next) - col(ui.cursor)) <= 1) ui.cursor = next;
    paint();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) selectCell(ui.cursor);
  }
});
document.addEventListener('keydown', e => {
  if (!game || $('sheet').open) return;
  if (e.key === 'Escape') {
    if (ui.shop) foldShop();
    else if (ui.placing) { ui.placing = null; update(); }
    else pause();
  }
  if (ui.shop && /^[1-5]$/.test(e.key)) choose(Number(e.key) - 1);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save();
    if (game?.phase === 'battle' && !$('sheet').open) pause();
  }
  loop();
});
window.addEventListener('pagehide', save);
window.addEventListener('online', () => { if (book.pending.length) records.sync().catch(() => {}); });
motion.addEventListener('change', () => {
  ui.calm = motion.matches;
  paint();
  loop();
});
home();
if (book.pending.length && navigator.onLine) records.sync().catch(() => {});
