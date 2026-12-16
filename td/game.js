import {
  W, CELLS, col, row, stops, trees, address, quality, colors, towers, enemies, waves,
  route, newGame, togglePlot, suggest, reveal, redraw, retain, reserve, options, merge,
  roster, withdraw, place, capacity, BENCH_SIZE, formation, bonds, bonuses, statsFor,
} from './rules.mjs?v=2.0.0';
import { startBattle, step, STEP } from './battle.mjs?v=2.0.0';
import { cellAt, createScene } from './scene.js?v=2.0.0';
import { createRecords } from './records.js?v=2.0.0';

const $ = id => document.getElementById(id);
const { path } = route();
const records = createRecords();
const { book } = records;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene($('board'), paint);
const ui = { pick: 0, cell: -1, cursor: -1, time: 0, calm: motion.matches };
let resume = records.load();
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
    elapsed += dt * speed;
    while (elapsed >= STEP && game.phase === 'battle') {
      step(game);
      elapsed -= STEP;
    }
    if (game.phase !== 'battle') {
      if (game.phase === 'plan') {
        ui.cell = -1;
        chime(523, 659, 784);
        update();
        toast('守住了！下一波 · ' + waves[game.wave].title);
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
  const key = [left, game.minutes, game.stats.stopped, chief?.id, ui.cell, t?.off > f.time].join('/');
  if (chief) $('boss-bar').value = chief.hp / chief.max;
  if (key === lastHud) return;
  lastHud = key;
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
function homeText() {
  $('nickname').textContent = book.name + '　·　局末自动上榜　✎';
  $('best').textContent = resume ? '第 ' + (resume.wave + 1) + ' 波　·　还剩 ' + resume.minutes + ' 分钟'
    : book.best ? '本机最高分　' + book.best.toLocaleString() : '守住十二波，赶上六点的末班车';
  $('start').textContent = resume ? '继续值日' : '开始布阵';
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
  resume = null;
  ui.pick = 0;
  ui.cell = -1;
  ui.placing = null;
  speed = 1;
  elapsed = 0;
  $('home').hidden = true;
  $('board').tabIndex = 0;
  $('hud').hidden = false;
  update();
  if (!records.writable) toast('本机无法保存，关闭页面会丢失进度。');
}
function nextWave() {
  if (game.phase !== 'ready') return;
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
  if (game.phase === 'reserve') return;
  if (game.phase === 'draw') {
    const index = game.picks.indexOf(cell);
    if (index >= 0) choose(index);
    return;
  }
  const tower = game.towers.find(t => t.cell === cell);
  const desk = game.desks.indexOf(cell);
  if (ui.placing) {
    const error = place(game, ui.placing, cell);
    if (error) return toast(error);
    ui.placing = null;
    ui.cell = cell;
  } else if (tower || desk !== -1) {
    if (tower && ui.cell === cell) return towerDetails(tower);
    ui.cell = cell === ui.cell ? -1 : cell;
  } else if (path.includes(cell)) {
    return toast('这是来客的固定路线，请在路旁空地布阵。');
  } else if (trees.includes(cell)) {
    return toast('银杏花坛是固定地形。');
  } else if (game.phase === 'plan') {
    const error = togglePlot(game, cell);
    if (error) return toast(error);
    ui.cell = -1;
  } else ui.cell = -1;
  update();
}
function autoPlace() {
  const error = suggest(game);
  ui.cell = -1;
  update();
  if (error) toast(error);
}
function prepare() {
  ui.pick = 0;
  ui.cell = -1;
  reveal(game);
  chime(392, 494, 587, 659, 784);
  update();
}
function removeDesk() {
  game.desks = game.desks.filter(c => c !== ui.cell);
  ui.cell = -1;
  update();
}
function changeSpeed() {
  speed = speed === 1 ? 2 : 1;
  $('rate').textContent = '×' + speed;
  toast(speed === 2 ? '战斗已切换到二倍速' : '战斗已恢复一倍速');
}
function update() {
  const phase = game.phase;
  const drafting = phase === 'draw' || phase === 'reserve';
  $('stage').classList.toggle('drawing', drafting);
  $('draft').hidden = !drafting;
  $('toolbar').hidden = $('lineup').hidden = drafting;
  $('boss').hidden = true;
  $('minutes').textContent = game.minutes;
  $('flowers').textContent = game.flowers;
  $('rate').textContent = '×' + speed;
  $('wave').textContent = '第 ' + (game.wave + 1) + ' 波 / 12';
  $('forecast').textContent = waves[game.wave].title;
  if (drafting) {
    const first = phase === 'draw';
    $('draw-title').textContent = first ? '① 选一张上阵' : '② 选一张暂存';
    $('reroll').hidden = !first;
    $('skip').hidden = first;
    $('hand').replaceChildren(...game.cards.map((card, i) => {
      const node = artwork(card, () => choose(i));
      node.style.setProperty('--i', i);
      if (first) node.dataset.num = i + 1;
      if (completes(card)) node.append(el('span', '可合成', 'match'));
      return node;
    }));
    choose(ui.pick);
  } else if (phase === 'battle') {
    lastHud = '';
    battleHud();
    $('commands').replaceChildren(button('本波来客', inspectWave), button('图鉴', () => gallery()), button('暂停', pause, 'primary'));
  } else {
    const ready = phase === 'ready';
    const tower = game.towers.find(t => t.cell === ui.cell);
    const desk = game.desks.includes(ui.cell);
    const count = game.picks.length;
    const combos = options(game);
    const moving = ui.placing;
    const mustSwap = moving && game.bench.includes(moving) && game.towers.length >= capacity(game);
    $('prompt').textContent = moving ? towers[moving.type].name + ' · 选位置' : tower ? quality[tower.rank] + ' · ' + towers[tower.type].name
      : desk ? address(ui.cell) + ' · 课桌' : ready ? (game.towers.length ? '布阵完成' : '请从备战区上阵') : '点路旁空地 ' + count + '/5';
    $('route').textContent = moving ? (mustSwap ? '点人物交换' : '点空地或人物') : !game.wave && !ready
      ? '翻牌选人上阵' : '上阵 ' + game.towers.length + '/' + capacity(game) + (ready ? '' : ' · 翻牌 +1');
    const buttons = [];
    if (moving) {
      buttons.push(button('取消调位', () => { ui.placing = null; update(); }));
    } else {
      const action = tower ? button('详情', () => towerDetails(tower)) : desk ? button('收起课桌', removeDesk)
        : ready ? button('图鉴', () => gallery()) : button(count ? '撤回' : '玩法', () => {
          if (!count) return help();
          game.picks.pop();
          update();
        });
      buttons.push(action, button(combos.length ? '合成 ' + combos.length : '三合一', () => workshop(), combos.length ? 'fuse' : 'pill'));
      if (ready) {
        const start = button('开始迎战', nextWave, 'primary');
        start.disabled = !game.towers.length;
        buttons.push(start);
      } else if (count === 5) buttons.push(button('翻牌', prepare, 'primary'));
      else buttons.push(button('推荐布阵', autoPlace, 'primary'));
    }
    $('commands').replaceChildren(...buttons);
  }
  if (!drafting) lineup();
  save();
  paint();
  loop();
}

function lineup() {
  const team = formation(game.towers);
  const nodes = team.map(b => {
    const chip = el('span', b.name + b.count, 'bond level-' + b.level);
    chip.title = b.level ? b.describe(b.value) : '凑齐两人激活';
    return chip;
  });
  $('synergies').replaceChildren(el('b', '羁绊 ›'), ...nodes);
  $('reserves').hidden = game.phase === 'battle';
  if ($('reserves').hidden) return;
  $('bench-count').replaceChildren(el('b', '备战区'), el('span', game.bench.length + ' / ' + BENCH_SIZE));
  const fusible = new Set(options(game).flat());
  const slots = Array.from({ length: BENCH_SIZE }, (_, i) => {
    const t = game.bench[i];
    if (!t) {
      const slot = button('＋', fillSlot, 'vacancy');
      slot.setAttribute('aria-label', '将场上人物暂存到备战区');
      return slot;
    }
    const card = artwork(t, () => towerDetails(t));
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
  page.append(notes('点一张场上人物牌将其收回备战区。'), grid);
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
  card.dataset.rank = rank;
  card.setAttribute('aria-label', quality[rank] + ' · ' + towers[type].name);
  card.style.setProperty('--frame', rank * 50 + '%');
  card.style.setProperty('--rarity', colors[rank]);
  const figure = el('span', undefined, 'figure');
  figure.setAttribute('aria-hidden', 'true');
  if (type >= 6) figure.classList.add('second');
  figure.style.setProperty('--cx', type % 3 * 50 + '%');
  figure.style.setProperty('--cy', type % 6 >= 3 ? '100%' : '0%');
  card.append(figure, el('b', towers[type].name, 'hero-name'), el('span', quality[rank], 'grade'));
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
function choose(i) {
  const card = game.cards[i];
  if (!card) return;
  ui.pick = i;
  const first = game.phase === 'draw';
  const def = towers[card.type];
  const chance = game.rare ? '已出稀有' : '稀有保底 ' + (game.dry + 1) + '/4';
  $('chance').textContent = (first ? chance + ' · ' : '') + '备战区 ' + game.bench.length + '/' + BENCH_SIZE + ' ›';
  $('chosen').textContent = def.name + ' · ' + def.role;
  const hints = [affinities(card.type)];
  if (completes(card)) hints.push('可合成' + quality[card.rank + 1] + def.name);
  else if (copies(card)) hints.push('已有 ' + copies(card) + ' 张同级');
  if (first) {
    const current = bonuses(game.towers);
    const unlocked = formation([...game.towers, card]).filter(b => b.value !== current[b.key]);
    if (unlocked.length) hints.push(unlocked.map(b => b.name + ' ' + b.count + ' 人').join('、') + '生效');
  } else hints.push('暂存不触发羁绊');
  $('card-info').replaceChildren(el('b', hints.join('　')), el('span', def.details[card.rank]));
  $('reroll').disabled = game.flowers < 2;
  $('keep').textContent = first ? '上阵 ' + def.name : game.bench.length < BENCH_SIZE ? '暂存 ' + def.name
    : completes(card) ? '合成 / 替换' : '替换暂存牌';
  Array.from($('hand').children).forEach((node, k) => node.setAttribute('aria-pressed', String(k === i)));
  paint();
}
function keep() {
  if (game.phase === 'reserve') {
    if (game.bench.length < BENCH_SIZE) return storeCard(ui.pick);
    const card = game.cards[ui.pick];
    const page = show('备战区已满');
    if (completes(card)) page.append(bar(button('直接合成' + quality[card.rank + 1] + towers[card.type].name, () => workshop(card), 'fuse')));
    page.append(notes('选一张要移出的牌，腾出位置给' + quality[card.rank] + towers[card.type].name + '。'));
    const grid = el('div', undefined, 'collection');
    for (const t of game.bench) {
      grid.append(artwork(t, () => {
        const confirm = show('替换暂存牌？', keep);
        confirm.append(el('p', quality[t.rank] + towers[t.type].name + ' 将离开本局，换入' + quality[card.rank] + towers[card.type].name + '。'),
          bar(button('取消', close), button('确认替换', () => storeCard(ui.pick, t), 'primary')));
      }));
    }
    page.append(grid, bar(button('返回选牌', close)));
    return;
  }
  const t = retain(game, ui.pick);
  if (!t) return;
  chime(659, 988);
  ui.cell = t.cell;
  ui.pick = Math.max(0, game.cards.findIndex(completes));
  update();
}
function storeCard(index, replace) {
  if (!reserve(game, index, replace)) return;
  close();
  ui.pick = 0;
  ui.cell = -1;
  update();
  if (options(game).length) toast('三张同名同级已齐，点「合成」选落点。');
}
function locationOf(t) {
  if (game.cards.includes(t)) return '新牌';
  return game.bench.includes(t) ? '备战 ' + (game.bench.indexOf(t) + 1) : address(t.cell);
}
function benchView() {
  const page = show('备战区 · ' + game.bench.length + '/' + BENCH_SIZE);
  const here = () => benchView();
  const editable = ['plan', 'ready'].includes(game.phase);
  page.append(notes('每波上阵后可暂存一张。备战牌能跨波保留和合成，上场后才计入羁绊。'));
  if (game.bench.length) {
    const grid = el('div', undefined, 'collection');
    for (const t of game.bench) grid.append(artwork(t, () => editable ? towerDetails(t, here) : inspectCard(t, here)));
    page.append(grid);
  } else page.append(notes('还没有暂存的牌。'));
  page.append(bar(button('羁绊详情', () => gallery(1, here)), button('返回', close, 'primary')));
}
function profile(page, t, active) {
  const def = towers[t.type];
  const stats = statsFor(t, bonuses(active ? game.towers : []));
  page.append(artwork(t), el('p', def.role + '　·　' + affinities(t.type), 'center'),
    notes((active ? '含羁绊' : '基础') + '　威力 ' + Math.round(stats.power) + '　射程 ' + stats.range + ' 格　间隔 ' + stats.cooldown.toFixed(2) + ' 秒'),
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
  if (options(game).some(group => group.includes(t))) actions.push(button('合成', () => workshop(t), 'fuse'));
  if (!benched && game.bench.length < BENCH_SIZE) actions.push(button('暂存', () => toBench(t)));
  actions.push(button(benched ? '上阵 / 换人' : '调位', () => {
    ui.placing = t;
    ui.cell = t.cell ?? -1;
    close();
    update();
  }, 'primary'));
  page.append(bar(...actions), bar(button('查看三级技能', () => inspectCard(t, () => towerDetails(t, previous)))));
}

function workshop(filter = null) {
  const incoming = game.phase === 'reserve' ? filter : null;
  const groups = options(game, incoming).filter(group => !filter || group.includes(filter));
  const page = show('三合一', incoming ? keep : filter ? () => towerDetails(filter) : null);
  page.append(notes(incoming ? '用新牌和两张同名同级牌直接合成。选择要保留的位置，无需另外腾出空格。'
    : '三张同名、同级的人物牌可合成。选择想保留的位置，另两张会消耗。传说已满级。'));
  if (!groups.length) {
    page.append(el('h3', '普通 × 3 → 稀有　稀有 × 3 → 传说'));
    const owned = roster(game);
    for (const [i, t] of owned.entries()) {
      if (t.rank === 2 || owned.findIndex(c => c.type === t.type && c.rank === t.rank) !== i) continue;
      const line = el('div', undefined, 'row');
      line.append(el('span', quality[t.rank] + ' · ' + towers[t.type].name), el('strong', copies(t) + ' / 3'));
      page.append(line);
    }
    page.append(bar(button('人物图鉴', () => gallery(0, () => workshop()))));
    return;
  }
  for (const group of groups) {
    const { type, rank } = group[0];
    const selected = new Set(filter ? [filter] : []);
    for (const t of group) if (selected.size < 3) selected.add(t);
    const heading = quality[rank + 1] + ' · ' + towers[type].name;
    page.append(el('h3', heading), notes(towers[type].details[rank + 1]));
    const choices = el('div', undefined, 'choices');
    const actions = bar();
    function commit(keep) {
      const t = merge(game, [...selected], keep);
      if (!t) return;
      if (t.rank === 2) records.discover(t.type);
      chime(392, 523, 659, 784, 988, 1047);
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
  quality.forEach((name, rank) => {
    tabs.append(button(name, () => inspectCard({ type: t.type, rank }, previous), rank === t.rank ? 'current' : ''));
  });
  page.append(tabs);
  profile(page, t, false);
  page.append(bar(button('羁绊详情', () => gallery(1, () => inspectCard(t, previous))), button('返回', previous ?? close)));
}

function bondsInto(page) {
  const team = game?.towers ?? [];
  const deployed = new Set(team.map(t => t.type));
  page.append(notes('只计算上场的不同人物。同一人物上场多次只算一人。凑齐两人激活，四人时改用更强的效果。'));
  const list = formation(team).sort((a, b) => b.count - a.count);
  for (const b of list) {
    const box = el('section', undefined, 'bond-info level-' + b.level);
    const header = el('div', undefined, 'summary');
    header.append(el('strong', b.name), el('b', b.count + '/4' + (b.level ? ' · 已激活' : '')));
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
    page.append(notes('传说收集 ' + book.legends.length + '/' + towers.length + '　·　点人物查看三级卡面和技能'));
    towers.forEach((def, type) => {
      const owned = game ? roster(game).filter(t => t.type === type) : [];
      const rank = book.legends.includes(type) ? 2 : Math.max(0, ...owned.map(t => t.rank));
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
    ['一、沿路布阵', '十二波来客都走固定路线，从校门出发，经过食堂和广场，最后到车站。点路旁的五块空地，或用「推荐布阵」选位。再点一次编号可撤回。'],
    ['二、先上阵，再暂存', '每波翻五张，选一人上阵，其余位置变成可收起的课桌。剩下四张可暂存一张，备战区有六格。布阵时点暂存牌可以上阵或换人，点两次场上人物可以调位或暂存。每波增加一个上阵位。'],
    ['三、同名同级三合一', '三张普通合成稀有，三张稀有合成传说。场上和备战区可以一起用，选择其中一个位置保留。点羁绊栏看搭配，场上不同人物凑齐两人或四人有加成。'],
    ['四、抽卡和重抽', '普通 90%，稀有 10%。首手有一张优先出已持有且未满级的人物。连续三轮没见稀有，下轮保底。上阵前花两朵小红花锁一张重抽其余四张。每过一波送一朵，第六波另送两朵。'],
    ['五、认准家庭编号', '孩子写下检讨后，对应的家长踩中会清盾、发呆三秒并损失三成嘴硬值。迎战时点来客可暂停看状态。'],
    ['六、守住十五分钟', '孩子、成年人、首领到站分别扣 1、2、5 分钟。守完十二波还有余量就通关。每守住一波得一万分，每剩一分钟得三百分，每劝退一人得十二分，场上每位传说加一百分。'],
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
    ['守住的波次', record.cleared + ' / 12'],
    ['剩余时间', record.minutes + ' 分钟'],
    ['成功劝退', record.stopped + ' 人'],
    ['检讨书生效', record.stats.notes + ' 次'],
    ['收走占座包', record.stats.bags + ' 个'],
    ['传说人物', record.heroes + ' 位'],
  ];
  for (const [title, value] of rows) {
    const line = el('div', undefined, 'row');
    line.append(el('span', title), el('strong', value));
    page.append(line);
  }
  for (const badge of record.badges) page.append(el('span', badge, 'seal'));
  page.append(state, bar(button('下班榜', () => ranking(results)), button('再来一局', () => play(newGame()), 'primary')));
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
  game = null;
  resume = null;
  home();
  results();
}
function restart() {
  const page = show('重新开局？', pause);
  page.append(el('p', '当前这局将被放弃，不会提交成绩。图鉴和历史最高分会保留。'),
    bar(button('继续本局', close), button('重新开始', () => play(newGame()), 'primary')));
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
  help: () => help(), gallery: () => gallery(), rank: () => ranking(), rename, pause, enemy: inspectWave,
  close, back: () => back?.(), rate: changeSpeed, keep,
  inspect: () => inspectCard(game.cards[ui.pick]), skip: () => storeCard(null),
  bonds: () => gallery(1), bench: benchView,
  reroll: () => { redraw(game, ui.pick); chime(392, 494, 587, 784); update(); },
};
for (const node of document.querySelectorAll('[data-action]')) node.onclick = commands[node.dataset.action];
$('start').onclick = () => play(resume ?? newGame());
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
  if (e.key === 'Escape') pause();
  if (['draw', 'reserve'].includes(game.phase) && /^[1-5]$/.test(e.key)) choose(Number(e.key) - 1);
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
