import {
  W, CELLS, col, row, pads, starNames, stars, colors, towers, enemies, waves,
  newGame, buildable, canRefresh, refresh, buy, sell, refund, refreshPrice, difficulties, options, merge,
  roster, withdraw, place, placementError, capacity, BENCH_SIZE, SHOP_SIZE, formation, bonds, bonuses, statsFor,
  slotPrice, slotPrices, expand, interest, fieldFusion, placementPlan, canStartBattle, mergeSavedField,
} from './rules.mjs?v=0.5.0';
import { startBattle, step, STEP, CHAT_DURATION } from './battle.mjs?v=0.5.0';
import { createScene } from './scene.js?v=0.5.0';
import { createRecords } from './records.js?v=0.5.0';

const $ = id => document.getElementById(id);
const records = createRecords();
const { book } = records;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene($('board'), $('map'), paint);
const { camera } = scene;
const ui = { shop: false, placing: null, drag: null, pick: 0, cell: -1, cursor: -1, time: 0, introUntil: 0, calm: motion.matches };
let resume = records.load();
let selectedDifficulty = resume?.difficulty ?? book.unlocked;
let game = null;
let speed = 1;
let back = null;
let timer;
let raf;
let replay = null;
let cancelDrag = null;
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
  cancelDrag?.();
  const sheet = $('sheet');
  $('toast').hidden = true;
  $('sheet-title').textContent = title;
  $('back').hidden = !previous;
  back = previous;
  replay = null;
  $('content').replaceChildren();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  loop();
  return $('content');
}
function close() {
  replay = null;
  if ($('sheet').open) $('sheet').close();
  loop();
}
function paint() {
  scene.paint(game, ui);
}
function save() {
  if (!game) return;
  game.viewport = camera.fraction;
  records.save(game);
}
function follow(enabled) {
  game.tracking = enabled;
  $('follow').hidden = game.phase !== 'battle' || enabled;
}
function pan(left) {
  if (game?.tracking) follow(false);
  ui.cursor = -1;
  camera.move(left);
  paint();
}

// 自动保存和后台暂停都只触及本机；防止恢复时把离开页面的整段时间算成漏怪。
function loop() {
  cancelAnimationFrame(raf);
  lastTime = performance.now();
  if (document.hidden) return;
  if ($('sheet').open) {
    if (replay) raf = requestAnimationFrame(replay);
    return;
  }
  if (!ui.calm || game?.phase === 'battle' || (game?.phase === 'ready' && ui.time < ui.introUntil)) {
    raf = requestAnimationFrame(tick);
  }
}
function tick(now) {
  const fighting = game?.phase === 'battle';
  const idle = game && !fighting && ui.time >= ui.introUntil;
  if (now - lastTime < (idle ? 45 : fighting && speed === 2 ? 14 : 30)) {
    raf = requestAnimationFrame(tick);
    return;
  }
  const dt = Math.min((now - lastTime) / 1000, .16);
  lastTime = now;
  if (!ui.calm || game?.phase === 'ready') ui.time += dt;
  if (fighting) {
    const round = game.fight;
    elapsed += dt * speed;
    while (elapsed >= STEP && game.phase === 'battle') {
      step(game);
      scene.record(game);
      elapsed -= STEP;
    }
    if (game.phase !== 'battle') {
      if (game.phase === 'ready') {
        ui.cell = -1;
        chime(523, 659, 784);
        enterFormation('赏金 +' + round.bounty + '　过波 +' + (2 + round.buffs.harvest) + '　利息 +' + round.interest);
      } else finish();
      return;
    }
    if (now > nextSave) {
      save();
      nextSave = now + 4000;
    }
    if (game.tracking && !cancelDrag) scene.follow(game, dt * speed);
    battleHud();
  }
  paint();
  // 减少动态效果时也要让出场白到期，随后停掉布阵页的刷新。
  if (fighting || !ui.calm || ui.time < ui.introUntil) raf = requestAnimationFrame(tick);
}
function battleHud() {
  const f = scene.current(game);
  const left = f.queue.length + f.units.filter(m => m.kind === 'person').length;
  const chief = f.units.find(m => m.type === 9);
  const t = f.defenses.find(item => item.cell === ui.cell);
  const key = [left, f.coins, f.minutes, f.stopped, chief?.id, ui.cell, t?.off > f.time].join('/');
  if (chief) $('boss-bar').value = chief.hp / chief.max;
  if (key === lastHud) return;
  lastHud = key;
  $('coins').textContent = f.coins;
  $('boss').hidden = !chief;
  $('minutes').textContent = f.minutes;
  $('prompt').textContent = t ? towers[t.type].name + (t.off > f.time ? ' · 停工' : ' · 射程 ' + t.range)
    : chief ? '首领' : '剩余 ' + left + ' 人';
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
  $('difficulty').textContent = '难度 ' + mode.level + ' ›';
  $('nickname').textContent = book.name + ' · 自动上榜 ✎';
  $('best').hidden = !resume && !book.best;
  $('best').textContent = resume ? '第 ' + (resume.wave + 1) + ' 波 · 剩余 ' + resume.minutes + ' 分钟'
    : '最高分 ' + (book.best ?? 0).toLocaleString();
  $('start').textContent = resume ? '继续游戏' : '开始游戏';
}
function home() {
  if (game) { save(); resume = game; }
  game = null;
  camera.move(camera.limit);
  ui.cell = -1;
  ui.cursor = -1;
  ui.placing = null;
  $('home').hidden = false;
  $('board').tabIndex = -1;
  $('hud').hidden = true;
  ui.shop = false;
  homeText();
  paint();
  close();
}

function enterFormation(message = '') {
  const upgraded = mergeSavedField(game);
  for (const t of upgraded) {
    if (t.rank === 2) records.discover(t.type);
    summon(t);
  }
  update();
  const lines = upgraded.map(t => towers[t.type].name + ' 自动升至' + starNames[t.rank]);
  if (message) lines.unshift(message);
  if (lines.length) toast(lines.join(' · '));
}

function play(round) {
  close();
  game = round;
  selectedDifficulty = game.difficulty;
  resume = null;
  ui.pick = 0;
  ui.cell = -1;
  ui.cursor = -1;
  ui.placing = null;
  ui.shop = game.phase === 'ready' && !roster(game).length;
  speed = 1;
  elapsed = 0;
  $('home').hidden = true;
  $('board').tabIndex = 0;
  $('hud').hidden = false;
  camera.move((game.viewport ?? 0) * camera.limit);
  follow(game.phase === 'battle' && game.tracking && !ui.calm);
  if (game.phase === 'ready') enterFormation();
  else update();
  if (!records.writable) toast('本机无法保存，关闭页面会丢失进度。');
}
function nextWave() {
  if (!canStartBattle(game)) return;
  ui.shop = false;
  ui.placing = null;
  ui.cell = -1;
  ui.cursor = -1;
  elapsed = 0;
  ui.time = Math.max(ui.time, ui.introUntil);
  startBattle(game);
  camera.move(0);
  follow(!ui.calm);
  chime(784, 587);
  update();
}
function selectCell(cell) {
  if (!game || cell < 0) return;
  if (game.phase === 'battle') {
    const f = scene.current(game);
    const t = f.defenses.find(item => item.cell === cell);
    if (t && ui.cell === cell) return towerDetails(t);
    ui.cell = t ? cell : -1;
    battleHud();
    paint();
    if (!t && row(cell) && ui.cursor >= 0) {
      const gap = m => Math.abs(col(cell) - m.x);
      const m = f.units.filter(n => gap(n) < .65).sort((a, b) => gap(a) - gap(b))[0];
      if (m) inspectVisitor(m);
    }
    return;
  }
  if (!buildable(cell)) return toast('路上不能放人，请点草岸的圆台。');
  const tower = game.towers.find(t => t.cell === cell);
  if (ui.placing) {
    if (ui.placing === tower) return towerDetails(tower);
    return deploy(ui.placing, cell);
  }
  ui.cell = ui.cell === cell ? -1 : cell;
  if (tower) {
    ui.shop = false;
    ui.placing = tower;
  } else if (!game.bench.length && !game.towers.length) ui.shop = true;
  update();
}

function summon(t, entering = false) {
  scene.summon(t, ui.time, entering);
  ui.introUntil = Math.max(ui.introUntil, ui.time + (entering ? CHAT_DURATION : .66));
}

function clearSelection() {
  ui.placing = null;
  ui.cell = -1;
  update();
}

function selectCard(t) {
  if (ui.placing === t) return towerDetails(t);
  if (buildable(ui.cell)) return deploy(t, ui.cell);
  ui.placing = t;
  ui.cell = -1;
  update();
}

// 点选、拖放和先选地再买牌都在松手或确认时执行一次，经过同一套羁绊判断。
function deploy(t, cell) {
  if (game.phase !== 'ready') return;
  const before = formation(game.towers);
  const entering = t.cell === undefined;
  const rank = t.rank;
  const error = place(game, t, cell);
  if (error) return toast(error);
  const upgraded = t.rank > rank;
  if (upgraded && t.rank === 2) records.discover(t.type);
  close();
  ui.shop = false;
  summon(t, entering && !upgraded);
  clearSelection();
  const after = formation(game.towers);
  const gained = after.filter((b, i) => b.level > before[i].level);
  const separate = after.some(b => b.misplaced && b.members.includes(t.type));
  const messages = [];
  if (upgraded) messages.push(towers[t.type].name + (t.rank - rank > 1 ? ' 连升至' : ' 升至') + starNames[t.rank]);
  if (gained.length) messages.push('激活 ' + gained.map(b => b.name).join(' · '));
  if (separate) messages.push('悟空与哪吒靠近到两格内可激活风火。');
  if (messages.length) toast(messages.join(' · '));
  if (upgraded) chime(392, 523, 659, 784, 988, 1047);
  else if (gained.length) chime(523, 659, 784, 1047);
  else chime(523, 784);
}

// 按下时只确定一次手势类型。路上、空地和水面都能拖镜头，只有备战时拿起英雄才调位。
function draggable(node, getCard, tap = node.onclick) {
  let origin;
  let ghost;
  let moved = false;
  let edgeFrame;
  let lastPointer;
  node.onclick = e => {
    if (!moved || (!e.detail && node !== $('board'))) tap(e);
  };
  node.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || cancelDrag) return;
    moved = false;
    const card = game?.phase === 'ready' && getCard(e);
    if (!card && node !== $('board')) return;
    origin = { id: e.pointerId, x: e.clientX, y: e.clientY, left: camera.left, card };
    node.setPointerCapture(e.pointerId);
    cancelDrag = () => {
      moved = true;
      reset();
    };
  };
  function dropAt(e) {
    const card = origin.card;
    const box = $('tray').getBoundingClientRect();
    const overTray = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    const recall = card.cell !== undefined && overTray;
    const cell = overTray ? -1 : camera.cellAt(e, game.towers);
    const plan = placementPlan(game, card, cell);
    return { card, cell, overTray, recall, plan, valid: !plan.error };
  }
  // 长按在屏幕边缘时地图继续滚动，即使手指停住，松手也按滚动后的落点结算。
  function edgeScroll(now) {
    if (!origin || !lastPointer) return;
    const b = $('board').getBoundingClientRect();
    const margin = Math.min(52, b.width * .09);
    const x = lastPointer.clientX - b.left;
    const y = lastPointer.clientY - b.top;
    const dir = x < margin ? -1 : x > b.width - margin ? 1 : 0;
    if (dir && y > 0 && y < b.height * .7) {
      const dt = Math.min(45, now - origin.lastPan);
      const before = camera.left;
      camera.move(before + dir * dt * .52);
      if (camera.left !== before) preview(lastPointer, true);
    }
    origin.lastPan = now;
    edgeFrame = requestAnimationFrame(edgeScroll);
  }
  node.onpointermove = e => {
    if (origin?.id !== e.pointerId) return;
    if (!moved && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 9) return;
    moved = true;
    if (!origin.card) {
      pan(origin.left + (origin.x - e.clientX) * camera.scale);
      return;
    }
    if (!lastPointer) {
      origin.lastPan = performance.now();
      edgeFrame = requestAnimationFrame(edgeScroll);
    }
    lastPointer = e;
    preview(e);
  };
  function preview(e, scrolled = false) {
    const drag = dropAt(e);
    // 尚未进入格子时用跟手头像，进入地图以后由画布预览真实站位。
    if (drag.cell < 0 && !drag.recall && !ui.calm) {
      if (!ghost) {
        ghost = artwork(drag.card);
        ghost.classList.replace('portrait', 'held');
        ghost.setAttribute('aria-hidden', 'true');
        $('stage').append(ghost);
      }
      ghost.hidden = false;
      ghost.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0) translate(-50%,-110%)';
    } else if (ghost) ghost.hidden = true;
    if (!scrolled && ui.drag && drag.cell === ui.drag.cell && drag.recall === ui.drag.recall) return;
    ui.drag = drag;
    ui.cursor = -1;
    node.classList.add('dragging');
    $('recall').hidden = drag.card.cell === undefined || game.bench.length === BENCH_SIZE;
    $('recall').classList.toggle('over', drag.recall);
    paint();
  }
  function reset() {
    cancelAnimationFrame(edgeFrame);
    lastPointer = null;
    origin = null;
    cancelDrag = null;
    ghost?.remove();
    ghost = null;
    if (!ui.drag) return;
    ui.drag = null;
    node.classList.remove('dragging');
    $('recall').hidden = true;
    paint();
  }
  node.onpointercancel = node.onlostpointercapture = e => {
    if (origin?.id === e.pointerId) cancelDrag();
  };
  node.onpointerup = e => {
    if (origin?.id !== e.pointerId) return;
    const up = origin.y - e.clientY;
    moved ||= Math.hypot(e.clientX - origin.x, up) >= 9;
    if (!origin.card) {
      if (moved) pan(origin.left + (origin.x - e.clientX) * camera.scale);
      reset();
      return;
    }
    const fling = up > 28 && up > Math.abs(e.clientX - origin.x) * .9;
    const { card, cell, recall, overTray } = dropAt(e);
    reset();
    if (!moved) return;
    if (recall) {
      if (game.bench.length === BENCH_SIZE) return toast('暂存已满。');
      return toBench(card);
    }
    if (cell >= 0) {
      if (cell !== card.cell) deploy(card, cell);
    } else if (fling && overTray && game.bench.includes(card) && buildable(ui.cell)) {
      deploy(card, ui.cell);
    }
  };
}

function benchCard(t) {
  const card = artwork(t, () => selectCard(t));
  draggable(card, () => t);
  card.setAttribute('aria-pressed', String(ui.placing === t));
  return card;
}

function changeSpeed() {
  speed = speed === 1 ? 2 : 1;
  $('rate').textContent = speed + '×';
  $('rate').setAttribute('aria-label', '当前 ' + speed + ' 倍速，点击切换');
  toast(speed === 2 ? '战斗已切换到二倍速' : '战斗已恢复一倍速');
}
function update() {
  cancelDrag?.();
  const fighting = game.phase === 'battle';
  $('hud').classList.toggle('fighting', fighting);
  if (!fighting) follow(false);
  const excess = game.towers.length - capacity(game);
  const over = !fighting && excess > 0;
  $('capacity').textContent = '上阵 ' + game.towers.length + '/' + capacity(game);
  $('capacity').classList.toggle('over', over);
  $('limit-note').hidden = !over;
  if (over) {
    const choices = ['合成', '出售'];
    if (game.bench.length < BENCH_SIZE) choices.unshift('暂存');
    if (slotPrice(game)) choices.push('扩位');
    const last = choices.pop();
    $('limit-note').textContent = '超出 ' + excess + ' 人，请先' + choices.join('、') + '或' + last + '再迎战';
  } else $('limit-note').textContent = '';
  $('draft').hidden = !ui.shop;
  $('toolbar').hidden = ui.shop;
  $('formation').hidden = fighting;
  $('combat').hidden = !fighting;
  $('rate').hidden = !fighting;
  $('commands').hidden = fighting;
  $('boss').hidden = true;
  $('minutes').textContent = game.minutes;
  $('coins').textContent = game.coins;
  $('rate').textContent = speed + '×';
  $('rate').setAttribute('aria-label', '当前 ' + speed + ' 倍速，点击切换');
  $('wave').textContent = '第 ' + (game.wave + 1) + ' / ' + waves.length + ' 波';
  $('wave').setAttribute('aria-label', '第 ' + (game.wave + 1) + ' 波，查看来客');
  const selected = !fighting && ui.placing;
  $('details').hidden = !selected;
  if (selected) {
    $('details').textContent = towers[selected.type].name + ' ›';
    $('details').onclick = () => towerDetails(selected);
  }
  if (fighting) {
    lastHud = '';
    battleHud();
  } else if (ui.shop) renderShop();
  else {
    const sets = options(game);
    const buttons = [button('抽牌', openShop, 'draw-button')];
    if (sets.length) {
      const name = sets.length === 1 ? towers[sets[0][0].type].name : '';
      buttons.push(button(name + '升星', () => workshop(), 'fuse'));
    }
    if (selected || ui.cell >= 0) buttons.push(button('取消', clearSelection));
    const start = button('迎战', nextWave, 'primary');
    start.disabled = !canStartBattle(game);
    if (over) start.setAttribute('aria-describedby', 'limit-note');
    buttons.push(start);
    $('commands').replaceChildren(...buttons);
    const price = slotPrice(game);
    $('expand').hidden = !price;
    $('expand').textContent = price ? '扩位 ' + price + '块' : '';
    $('expand').disabled = !price || game.coins < price;
  }
  lineup();
  save();
  paint();
  loop();
}

function openShop() {
  ui.shop = true;
  ui.placing = null;
  if (game.towers.some(t => t.cell === ui.cell)) ui.cell = -1;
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
    draggable(node, () => card);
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
    $('chosen').textContent = '已售完';
    $('card-info').textContent = '刷新可更换本手的 ' + SHOP_SIZE + ' 张牌';
    return;
  }
  const def = towers[card.type];
  const full = game.bench.length === BENCH_SIZE;
  const matched = completes(card);
  const fusion = fieldFusion(game.towers, card);
  const canDeploy = buildable(ui.cell) && !placementError(game, card, ui.cell);
  let hint = '拖到圆台上阵，左右滑动看全路';
  if (game.coins < def.cost) hint = '还差 ' + (def.cost - game.coins) + ' 块';
  else if (fusion.rank > card.rank) hint = '拖上场自动合成' + starNames[fusion.rank] + '，保留落点';
  else if (canDeploy) hint = '购买后放在选中的位置';
  else if (full) hint = matched ? '可买入升星，也可拖到空地直接购买' : '暂存已满，拖到空地仍可购买上阵';
  else if (matched) hint = '包含暂存牌，买入后可点「升星」合成';
  else if (game.towers.length >= capacity(game)) hint = '仍可拖上场购买，超员时无法迎战';
  else if (roster(game).length) {
    const current = formation(game.towers);
    const unlocked = formation([...game.towers, card]).filter((b, j) => b.level > current[j].level);
    hint = unlocked.length ? '上阵激活 ' + unlocked.map(b => b.name).join(' · ') : affinities(card.type);
    if (copies(card)) hint += ' · 已有 ' + copies(card) + ' 张';
  }
  $('chosen').textContent = def.name + ' · ' + def.role;
  if (card.type >= 12 && !roster(game).length) hint = def.rarity + ' 星卡 · ' + hint;
  $('card-info').textContent = hint;
  $('purchase').disabled = game.coins < def.cost || (full && !matched && !canDeploy);
  const action = canDeploy ? '购买上阵' : full && matched ? '购买升星' : '购买';
  $('purchase').textContent = action + ' · ' + def.cost + ' 块';
}
function purchase() {
  const t = game.cards[ui.pick];
  if (!t || game.coins < towers[t.type].cost) return;
  if (buildable(ui.cell) && !placementError(game, t, ui.cell)) return deploy(t, ui.cell);
  if (game.bench.length === BENCH_SIZE && completes(t)) return workshop(t);
  if (!buy(game, t)) return;
  chime(659, 988);
  ui.cell = -1;
  ui.shop = false;
  ui.placing = t;
  update();
  toast('已暂存，点圆台上阵或点场上人物交换');
}
function reroll() {
  if (!refresh(game)) return;
  chime(392, 494, 587);
  openShop();
}

function budget() {
  const f = scene.current(game);
  const page = show('钱袋 · ' + (f?.coins ?? game.coins) + ' 块');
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
  const count = formation(game.towers).filter(b => b.level).length;
  $('synergies').textContent = count ? '羁绊 ' + count : '羁绊';
  $('synergies').classList.toggle('active', count > 0);
  $('reserves').hidden = game.phase === 'battle' || ui.shop || !game.bench.length;
  if ($('reserves').hidden) return;
  $('bench-count').replaceChildren(el('b', '暂存'), el('span', game.bench.length + '/' + BENCH_SIZE));
  const fusible = new Set(options(game).flat());
  $('bench').replaceChildren(...game.bench.map(t => {
    const card = benchCard(t);
    if (fusible.has(t)) card.classList.add('lit');
    return card;
  }));
}

function toBench(t) {
  if (!withdraw(game, t)) return;
  ui.shop = false;
  ui.placing = null;
  ui.cell = -1;
  close();
  update();
}

function artwork({ type, rank }, fn) {
  const card = fn ? button('', fn, 'card') : el('div', undefined, 'card portrait');
  const def = towers[type];
  card.dataset.cost = def.cost;
  card.setAttribute('aria-label', def.name + ' · 稀有度 ' + def.rarity + ' 星 · ' + starNames[rank] + ' · ' + def.cost + ' 块');
  card.style.setProperty('--rarity', colors[def.cost - 1]);
  const figure = el('span', undefined, 'figure');
  figure.setAttribute('aria-hidden', 'true');
  if (type >= 12) {
    card.classList.add('campus-card');
    figure.style.setProperty('--cx', type % 2 * 100 + '%');
    figure.style.setProperty('--cy', type >= 14 ? '100%' : '0%');
    card.append(el('span', def.rarity + '★', 'rarity'));
  } else {
    if (type >= 6) figure.classList.add('second');
    figure.style.setProperty('--cx', type % 3 * 50 + '%');
    figure.style.setProperty('--cy', type % 6 >= 3 ? '100%' : '0%');
  }
  card.append(figure, el('b', towers[type].name, 'hero-name'), el('span', stars[rank], 'grade'), el('span', String(def.cost), 'price'));
  return card;
}
function affinities(type) {
  return bonds.filter(b => b.members.includes(type)).map(b => b.name).join(' · ') || '独立作战';
}
function copies(card) {
  return roster(game).filter(t => card.type === t.type && card.rank === t.rank).length;
}
function completes(card) {
  return card.rank < 2 && copies(card) >= 2;
}
function locationOf(t) {
  if (game.cards.includes(t)) return '新牌';
  if (game.bench.includes(t)) return '暂存 ' + (game.bench.indexOf(t) + 1);
  const deployed = game.towers.filter(c => c.type === t.type && c.rank === t.rank).sort((a, b) => a.cell - b.cell);
  if (deployed.length < 2) return '场上';
  const index = deployed.findIndex(c => c.cell === t.cell);
  if (index === 0) return '场上最左侧';
  if (index === deployed.length - 1) return '场上最右侧';
  return '场上第 ' + (index + 1) + ' 位';
}
function benchView() {
  const page = show('暂存区 · ' + game.bench.length + '/' + BENCH_SIZE);
  const here = () => benchView();
  page.append(notes('拖人物到圆台，或先点人物再点空地。上阵后才计入羁绊。'));
  if (game.bench.length) {
    const grid = el('div', undefined, 'collection');
    for (const t of game.bench) grid.append(artwork(t, () => towerDetails(t, here)));
    page.append(grid);
  } else page.append(notes('还没有暂存的牌。'));
  page.append(bar(button('羁绊详情', () => gallery(1, here)), button('返回', close, 'primary')));
}
function showSkill(page, t) {
  const art = artwork(t);
  const stage = el('canvas', undefined, 'skill-stage');
  stage.width = 840;
  stage.height = 412;
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', towers[t.type].name + ' · ' + towers[t.type].role + '招式演示');
  const toggle = button('', () => display(stage.hidden), 'skill-toggle');
  page.append(art, stage, toggle);
  function display(playing) {
    art.hidden = playing;
    stage.hidden = !playing;
    toggle.textContent = playing ? '查看卡面' : '演示招式';
    let seconds = 0;
    replay = playing ? now => {
      if (now - lastTime >= 30) {
        seconds += Math.min(.12, (now - lastTime) / 1000);
        lastTime = now;
        const loaded = scene.preview(stage, t, seconds, ui.calm);
        if (ui.calm && loaded) return;
      }
      raf = requestAnimationFrame(replay);
    } : null;
    loop();
  }
  display(!ui.calm);
}
function profile(page, t, active) {
  const def = towers[t.type];
  const stats = statsFor(t, bonuses(active ? game.towers : []), active ? game.wave : 0, active ? game.towers : []);
  showSkill(page, t);
  page.append(el('p', def.rarity + ' 星卡 · ' + def.cost + ' 费 · ' + def.role + ' · ' + affinities(t.type), 'center'),
    notes((active ? '本波' : '基础') + '　威力 ' + Math.round(stats.power) + '　射程 ' + stats.range + ' 格　间隔 ' + stats.cooldown.toFixed(2) + ' 秒'),
    el('p', def.details[t.rank]));
}
function towerDetails(t, previous) {
  const benched = game.bench.includes(t);
  const page = show(towers[t.type].name + ' · ' + locationOf(t), previous);
  profile(page, t, !benched);
  if (game.phase === 'battle') {
    const time = scene.current(game).time;
    if (t.off > time) page.append(notes('停工中，还剩 ' + (t.off - time).toFixed(1) + ' 秒。'));
    page.append(bar(button('继续迎战', close, 'primary')));
    return;
  }
  const actions = [];
  if (options(game).some(group => group.includes(t))) actions.push(button('合成升星', () => workshop(t), 'fuse'));
  if (!benched && game.bench.length < BENCH_SIZE) actions.push(button('暂存', () => toBench(t)));
  actions.push(button(benched ? '上阵' : '调位', () => {
    close();
    if (benched && buildable(ui.cell)) return deploy(t, ui.cell);
    ui.placing = t;
    ui.cell = t.cell ?? -1;
    update();
    toast('点圆台放置，点人物交换');
  }, 'primary'));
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
function upgrade(members, keep) {
  const t = merge(game, members, keep);
  if (!t) return;
  if (t.rank === 2) records.discover(t.type);
  if (t.cell !== undefined) summon(t);
  chime(392, 523, 659, 784, 988, 1047);
  ui.shop = false;
  ui.pick = 0;
  close();
  clearSelection();
  toast(towers[t.type].name + ' 升至' + starNames[t.rank]);
}
function workshop(filter = null) {
  const incoming = filter && game.cards.includes(filter) ? filter : null;
  const groups = options(game, incoming).filter(group => !filter || group.includes(filter));
  // 只有一组材料且最多一人在场时，保留上阵位置就不必再让玩家选一次。
  if (groups.length === 1 && groups[0].length === 3) {
    const group = groups[0];
    const field = group.filter(t => t.cell !== undefined);
    if (field.length <= 1) return upgrade(group, field[0] ?? group.find(t => t !== incoming));
  }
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
        ? [...selected].filter(t => t !== incoming).map(t => button('留在' + locationOf(t), () => upgrade([...selected], t), 'primary'))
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
    tabs.append(button('合成' + name, () => inspectCard({ type: t.type, rank }, previous), rank === t.rank ? 'current' : ''));
  });
  page.append(tabs);
  profile(page, t, false);
  page.append(bar(button('羁绊详情', () => gallery(1, () => inspectCard(t, previous))), button('返回', previous ?? close)));
}

function bondsInto(page) {
  const team = game?.towers ?? [];
  const deployed = new Set(team.map(t => t.type));
  page.append(notes('只计算场上不同人物。阵营和职业两人激活、四人强化。奇缘由指定两人触发。沙沙的朋友圈两人激活、三人强化，沙沙本人独立作战。'));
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
    b.values.forEach((n, i) => box.append(el('p', b.thresholds[i] + ' 人　' + b.describe(n), b.level === i + 1 ? 'enabled' : 'sub')));
    page.append(box);
  }
}
function gallery(tab = 0, previous = null) {
  const page = show('河岸图鉴', previous);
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
    page.append(notes('三星收集 ' + book.threeStars.length + '/' + towers.length + '　·　点人物查看招式演示和各星属性'));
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
  else if (m.kind === 'echo') page.append(el('p', '纸分身会骗走攻击，走进小院不会扣时间。'));
  else page.append(el('p', '「' + enemy.line + '」'), notes(enemy.detail));
  if (m.family) page.append(notes('家庭编号 ' + m.family + '，孩子的检讨书能让同编号的家长破防。'));
  const f = scene.current(game);
  const effects = { arrive: '即将插队', stun: '发呆', marked: '已点名', silent: '禁言', claim: '坐地', breath: '吸气', skating: '滑板冲刺', jump: '跳跃闪避' };
  for (const [key, text] of Object.entries(effects)) {
    if (m[key] > f.time) page.append(notes(text + '　' + (m[key] - f.time).toFixed(1) + ' 秒'));
  }
  page.append(bar(button('继续迎战', close, 'primary')));
}
function inspectWave() {
  const wave = waves[game.wave];
  const page = show('第 ' + (game.wave + 1) + ' 波');
  page.append(el('h3', '难度 ' + game.difficulty + ' · ' + wave.title), notes('预计到访 ' + wave.order.length + ' 人，不含增援。'));
  for (const type of new Set(wave.order)) {
    const enemy = enemies[type];
    page.append(el('h3', enemy.name + ' × ' + wave.order.filter(i => i === type).length), notes(enemy.detail));
  }
  page.append(bar(button('返回河岸', close)));
}
function help(previous = null) {
  const page = show('沙沙塔防 · 玩法', previous);
  for (const [heading, text] of [
    ['五档难度', '初次从难度 1 开始。通关已解锁的最高难度才能开启下一档，最高难度 5。可在首页切换。'],
    ['查看战场', '在空地、路面或水面左右滑动，也可以拖动小地图。绿点是英雄，红点是来客，金框是当前视野。迎战时镜头跟随领头的来客，手动滑动后点「跟随」恢复。'],
    ['一、拖牌上阵', '开局有 6 块。从商店拖到草岸的圆台，松手直接购买并上阵，暂存满了也能买。落在路上不扣钱。也可以点「购买」放入暂存。每手三张，付费刷新才换牌，跨波保留。'],
    ['二、布阵和迎战', '拖动场上人物调位、互换，在屏幕边缘稍作停留可以跨屏移动，拖回底部暂存。点两次人物可查看详情或出售。布阵时可以超员，迎战前须把人数降到上限以内，或点「扩位」。初始可带两人迎战，最多扩到七人。'],
    ['三、三合一升星', '卡牌稀有度从 1 到 5 星，依次对应白、浅蓝、深蓝、紫、金，费用等于稀有度。合成等级从一星起步。场上三张同名同星自动合成，保留最后的落点。可以直接拖到同名材料身上，凑齐三张二星还能连升三星。要用暂存牌可点「升星」手动合成。升星强化属性与技能，卡牌稀有度和费用不变。'],
    ['朋友圈 · 一起下班', '柳随风、00后小姐姐和沙沙室友，任意两位同时上阵，成员攻速提升 15%，三人到齐提升 30%。沙沙独立作战，飞腿暴击专治嘴硬。'],
    ['四、搭配与收入', '阵营和职业两人激活、四人强化，指定两人还能触发奇缘。击退来客得 1 块，首领 5 块，分身和占座包不计。进入下一波得 2 块，加山河奖励及利息。开战时每存 10 块得 1 块利息，最多 4 块。卖出一星返原价，二星、三星分别比合成总价少 1、3 块。至少留一人。'],
    ['五、守住河岸路', '来客从左侧校门走向右侧的沙沙小院。两处银杏路标会触发来客技能。孩子的检讨书能让同编号的家长清盾、发呆三秒并损失三成嘴硬值。迎战时点来客可暂停看状态。'],
    ['六、守住十五分钟', '孩子、成年人、首领进入小院分别扣 1、2、5 分钟。守完十二波还有余量就通关。每守住一波得一万分，每剩一分钟得三百分，每劝退一人得十二分，场上每位三星人物加一百分。'],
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
  const page = show(record.minutes ? '准点下班！' : '小院挤满了来客');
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
  const page = show('游戏暂停');
  const stack = el('div', undefined, 'stack');
  const sound = button('', () => {
    records.sound(book.sound === false);
    sound.textContent = book.sound ? '音效 · 开' : '音效 · 关';
    chime(523, 784);
  });
  sound.textContent = book.sound === false ? '音效 · 关' : '音效 · 开';
  stack.append(button('继续', close, 'primary'), button('玩法说明', () => help(pause)),
    button('河岸图鉴', () => gallery(0, pause)), button('下班榜', () => ranking(pause)),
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
const board = $('board');
const map = $('map');
draggable(board, e => {
  const cell = camera.cellAt(e, game.towers);
  return game.towers.find(t => t.cell === cell);
}, e => {
  if (!game) return;
  ui.cursor = -1;
  if (game.phase === 'battle') {
    const visitor = camera.visitorAt(e, scene.current(game).units);
    if (visitor) return inspectVisitor(visitor);
  }
  const cell = camera.cellAt(e, game.towers);
  if (cell < 0) {
    if (game.phase === 'ready' && (ui.placing || ui.cell >= 0)) clearSelection();
    return;
  }
  if (game.phase === 'battle' && buildable(cell)) follow(false);
  selectCell(cell);
});

$('follow').onclick = () => {
  follow(true);
  ui.cursor = ui.cell = -1;
  scene.follow(game, .3);
  battleHud();
  paint();
};
$('school').onclick = () => pan(0);
$('yard').onclick = () => pan(camera.limit);

// 抓住视野框时保留按下位置，点击框外则让所点的路段居中。
let scrub;
function moveMap(e) {
  const b = map.getBoundingClientRect();
  const world = camera.limit + camera.width;
  const x = ((e.clientX - b.left) / b.width * map.width - 4) / (map.width - 8) * world;
  if (!scrub) {
    const start = x - camera.left;
    scrub = { id: e.pointerId, offset: start >= 0 && start <= camera.width ? start : camera.width / 2 };
  }
  pan(x - scrub.offset);
}
map.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0 || cancelDrag) return;
  map.setPointerCapture(e.pointerId);
  moveMap(e);
  cancelDrag = () => {
    scrub = null;
    cancelDrag = null;
  };
};
map.onpointermove = e => { if (scrub?.id === e.pointerId) moveMap(e); };
map.onpointercancel = map.onlostpointercapture = map.onpointerup = e => {
  if (scrub?.id === e.pointerId) cancelDrag();
};
map.onkeydown = e => {
  const delta = camera.width * .24;
  const to = { ArrowLeft: camera.left - delta, ArrowRight: camera.left + delta,
    Home: 0, End: camera.limit, PageUp: camera.left - camera.width, PageDown: camera.left + camera.width }[e.key];
  if (typeof to !== 'number') return;
  e.preventDefault();
  pan(to);
};
for (const node of [board, map]) {
  node.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || cancelDrag) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? camera.width : camera.scale;
    pan(camera.left + delta * unit);
  }, { passive: false });
}
board.onfocus = () => {
  if (!game || !board.matches(':focus-visible')) return;
  ui.cursor = ui.cell >= 0 ? ui.cell : camera.middle;
  camera.reveal(ui.cursor);
  paint();
};
board.onblur = () => { ui.cursor = -1; paint(); };
board.addEventListener('keydown', event => {
  if (!game) return;
  const dir = { ArrowUp: -W, ArrowDown: W, ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (ui.cursor < 0) ui.cursor = ui.cell >= 0 ? ui.cell : camera.middle;
  if (dir || event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    follow(false);
    const next = event.key === 'Home' ? pads[0] : event.key === 'End' ? pads.at(-1) : ui.cursor + dir;
    if (buildable(next) || (next >= W && next < CELLS && Math.abs(col(next) - col(ui.cursor)) <= 1)) {
      ui.cursor = next;
    } else if (dir === -W && row(ui.cursor)) {
      ui.cursor = Math.min(pads.at(-1), Math.max(pads[0], col(ui.cursor)));
    }
    camera.reveal(ui.cursor);
    paint();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) selectCell(ui.cursor);
  }
});
new ResizeObserver(() => {
  cancelDrag?.();
  camera.resize();
  paint();
}).observe(board);
new ResizeObserver(([entry]) => {
  const { width, height } = entry.contentRect;
  if (!width || !height) return;
  map.width = Math.max(64, Math.round(width * 56 / height));
  paint();
}).observe(map);
document.addEventListener('keydown', e => {
  if (!game || $('sheet').open) return;
  if (e.key === 'Escape') {
    if (cancelDrag) cancelDrag();
    else if (ui.shop) foldShop();
    else if (game.phase === 'ready' && (ui.placing || ui.cell >= 0)) clearSelection();
    else pause();
  }
  if (ui.shop && Number(e.key) >= 1 && Number(e.key) <= SHOP_SIZE) choose(Number(e.key) - 1);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelDrag?.();
    save();
    if (game?.phase === 'battle' && !$('sheet').open) pause();
  }
  loop();
});
window.addEventListener('pagehide', save);
window.addEventListener('online', () => { if (book.pending.length) records.sync().catch(() => {}); });
motion.addEventListener('change', () => {
  ui.calm = motion.matches;
  if (ui.calm && game) follow(false);
  paint();
  loop();
});
home();
if (book.pending.length && navigator.onLine) records.sync().catch(() => {});
