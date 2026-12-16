import {
  W, CELLS, col, row, stops, trees, address, quality, colors, towers, lines, enemies, waves,
  recipes, route, newGame, togglePlot, suggest, reveal, redraw, retain, options, merge,
} from './rules.mjs?v=1.0.0';
import { startBattle, step, STEP } from './battle.mjs?v=1.0.0';
import { cellAt, createScene } from './scene.js?v=1.0.0';
import { createRecords } from './records.js?v=1.0.0';

const $ = id => document.getElementById(id);
const records = createRecords();
const { book } = records;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene($('board'), paint);
const ui = { pick: 0, cell: -1, cursor: -1, time: 0, calm: motion.matches };
let resume = records.load();
let game = null;
let speed = 1;
let swap = null;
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
  const idle = !ui.calm && (!game || game.towers.some(t => t.type >= 9));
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
  const key = [left, game.minutes, game.stats.stopped, chief?.id, f.quiet > f.time, ui.cell, t?.off > f.time].join('/');
  if (chief) $('boss-bar').value = chief.hp / chief.max;
  if (key === lastHud) return;
  lastHud = key;
  $('boss').hidden = !chief;
  $('minutes').textContent = game.minutes;
  if (t) {
    $('prompt').textContent = towers[t.type].name + (t.off > f.time ? ' · 停工' : ' · ' + towers[t.type].role);
    $('route').textContent = '射程 ' + towers[t.type].range + ' 格';
    return;
  }
  $('prompt').textContent = f.quiet > f.time ? '全员禁言中' : '还有 ' + left + ' 人';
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
  swap = null;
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
  swap = null;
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
  swap = null;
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
  if (game.phase === 'draw') {
    const index = game.picks.indexOf(cell);
    if (index >= 0) choose(index);
    return;
  }
  const tower = game.towers.find(t => t.cell === cell);
  const desk = game.desks.indexOf(cell);
  if (swap) {
    if (desk < 0) return toast('选一张普通课桌交换位置。');
    game.desks[desk] = swap.cell;
    swap.cell = cell;
    game.exchanged = true;
    swap = null;
    ui.cell = cell;
  } else if (tower || desk !== -1) {
    if (tower && ui.cell === cell) return towerDetails(tower);
    ui.cell = cell === ui.cell ? -1 : cell;
  } else if (stops.includes(cell)) {
    return toast('校门 → 食堂 → 广场 → 车站，途经点不能摆放。');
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
  const drafting = phase === 'draw';
  $('stage').classList.toggle('drawing', drafting);
  $('draft').hidden = !drafting;
  $('toolbar').hidden = drafting;
  $('boss').hidden = true;
  $('minutes').textContent = game.minutes;
  $('flowers').textContent = game.flowers;
  $('rate').textContent = '×' + speed;
  $('wave').textContent = '第 ' + (game.wave + 1) + ' 波 / 12';
  $('forecast').textContent = waves[game.wave].title;
  if (drafting) {
    $('hand').replaceChildren(...game.cards.map((card, i) => {
      const node = artwork(card.type, () => choose(i));
      node.dataset.num = i + 1;
      node.style.setProperty('--i', i);
      const grade = el('span', quality[card.rank], 'grade');
      grade.style.setProperty('--rarity', colors[card.rank]);
      node.setAttribute('aria-label', (i + 1) + '号 ' + quality[card.rank] + towers[card.type].name);
      node.append(grade);
      return node;
    }));
    choose(ui.pick);
  } else if (phase === 'battle') {
    lastHud = '';
    battleHud();
    $('commands').replaceChildren(button('本波来客', () => inspectWave()), button('图鉴', () => gallery()), button('暂停', pause, 'primary'));
  } else {
    const ready = phase === 'ready';
    const tower = game.towers.find(t => t.cell === ui.cell);
    const desk = game.desks.includes(ui.cell);
    const count = game.picks.length;
    const combos = options(game.towers);
    $('prompt').textContent = swap ? '点课桌完成调座' : tower ? address(tower.cell) + ' · ' + towers[tower.type].name
      : desk ? '普通课桌 · 挡路' : ready ? '布阵完成' : '点空地摆五格　' + count + '/5';
    $('route').textContent = '路线 ' + (route(game).path.length - 1) + ' 格';
    const buttons = [];
    if (swap) {
      buttons.push(button('取消调座', () => { swap = null; update(); }));
    } else {
      const action = tower ? button('塔详情', () => towerDetails(tower)) : desk ? button('收起课桌', removeDesk)
        : ready ? button('图鉴', () => gallery()) : button(count ? '撤回一格' : '玩法', () => {
          if (!count) return help();
          game.picks.pop();
          update();
        });
      buttons.push(action, button(combos.length ? '合成 · ' + combos.length : '配方', () => workshop()));
      if (ready) buttons.push(button('开始迎战', nextWave, 'primary'));
      else if (count === 5) buttons.push(button('翻牌', prepare, 'primary'));
      else buttons.push(button('推荐布阵', autoPlace, 'primary'));
    }
    $('commands').replaceChildren(...buttons);
  }
  save();
  paint();
  loop();
}

function artwork(type, fn) {
  const index = type >= 9 ? type - 9 : type;
  const card = fn ? button('', fn, 'card') : el('div', undefined, 'card portrait');
  card.classList.add(type >= 9 ? 'myth' : 'item');
  card.setAttribute('aria-label', towers[type].name);
  card.style.setProperty('--cx', index % 3 * 50 + '%');
  card.style.setProperty('--cy', index >= 3 ? '100%' : '0%');
  return card;
}
function choose(i) {
  ui.pick = i;
  const card = game.cards[i];
  const def = towers[card.type];
  const possible = options([...game.towers, card]).filter(o => o.first === card || o.second === card);
  $('chance').textContent = game.epic ? '本轮已出现史诗' : '史诗保底 ' + (game.dry + 1) + '/4';
  $('chosen').textContent = def.name + ' · ' + def.role;
  $('chosen').style.color = colors[card.rank];
  $('card-info').textContent = '射程 ' + def.range + ' 格　' + (possible.length
    ? '可合成 ' + [...new Set(possible.map(o => towers[o.type].name))].join('、') : def.detail);
  $('reroll').disabled = game.flowers < 2;
  $('keep').textContent = '留用 ' + (i + 1) + ' 号';
  Array.from($('hand').children).forEach((node, k) => node.setAttribute('aria-pressed', String(k === i)));
  paint();
}
function keep() {
  const t = retain(game, ui.pick);
  if (!t) return;
  chime(659, 988);
  ui.cell = t.cell;
  update();
  if (options(game.towers).some(o => o.first === t || o.second === t)) toast('材料齐了！点「合成」选择落点。');
}
function towerDetails(t, previous) {
  const def = towers[t.type];
  const page = show(def.name, previous);
  if (t.type < 6 || t.type >= 9) page.append(artwork(t.type));
  page.append(notes(quality[t.rank] + ' · ' + def.role + ' · 射程 ' + def.range + ' 格'), el('p', def.detail));
  if (game.phase === 'battle') {
    const time = game.fight.time;
    if (t.off > time) page.append(notes('停工中，还剩 ' + (t.off - time).toFixed(1) + ' 秒。'));
    if (t.special !== null) page.append(notes('技能冷却剩余 ' + Math.max(0, t.special - time).toFixed(1) + ' 秒。'));
    page.append(bar(button('继续迎战', close, 'primary')));
    return;
  }
  const actions = [];
  if (options(game.towers).some(o => o.first === t || o.second === t)) actions.push(button('合成', () => workshop(t), 'primary'));
  if (!game.exchanged && game.desks.length && game.towers.some(o => o.type === 13)) {
    actions.push(button('与课桌调座', () => { swap = t; close(); update(); }));
  }
  if (!actions.length) actions.push(button('知道了', close));
  page.append(bar(...actions));
}
function workshop(filter = null) {
  const list = options(game.towers).filter(o => !filter || o.first === filter || o.second === filter);
  const page = show(list.length ? '教具合成' : '合成配方', filter ? () => towerDetails(filter) : null);
  if (list.length) {
    page.append(notes('选择保留的塔位，另一格变成可拆的课桌。合成必定成功。'));
    for (const option of list) {
      const { first, second, type } = option;
      const commit = c => {
        const t = merge(game, option, c);
        if (!t) return;
        records.discover(type);
        if (type >= 9) chime(392, 523, 659, 784, 988, 1047);
        else chime(523, 659, 784);
        ui.cell = c;
        close();
        update();
        if (type >= 9) inspectCard(type, null, true);
        else toast('炼成了「' + towers[type].name + '」');
      };
      page.append(el('h3', towers[type].name), notes(towers[type].detail));
      page.append(bar(...[first, second].map(t => button('留在 ' + address(t.cell) + ' · ' + towers[t.type].name, () => commit(t.cell)))));
    }
    page.append(el('h3', '全部配方'));
  }
  recipesInto(page);
}
function recipesInto(page) {
  page.append(notes('传说塔可用任意品质。召唤柳随风需要传说塔和指定史诗牌，史诗点名册可代替任意一张史诗牌。同一情绪每局限一位。'));
  for (const [a, b, type] of recipes) {
    const line = el('div', undefined, 'row');
    const name = el('strong', towers[type].name);
    name.style.color = type >= 9 ? '#ff997a' : '#ffcd72';
    line.append(el('span', towers[a].name + ' ＋ ' + (type >= 9 ? '紫·' : '') + towers[b].name, 'sub'), name);
    page.append(line);
  }
}

function inspectCard(type, previous, summoned = false) {
  const page = show(summoned ? '神话降临' : towers[type].name, previous);
  page.append(artwork(type));
  if (type >= 9) page.append(el('p', '「' + lines[type - 9] + '」', 'center'));
  page.append(notes(towers[type].detail));
  if (summoned) page.append(bar(button('回到战场', close, 'primary')));
  else if (previous) page.append(bar(button('返回', previous)));
}
function gallery(tab = 0, previous = null) {
  const page = show('校园图鉴', previous);
  const here = () => gallery(tab, previous);
  const tabs = el('div', undefined, 'tabs');
  ['神话', '教具', '来客', '配方'].forEach((text, i) => {
    tabs.append(button(text, () => gallery(i, previous), tab === i ? 'current' : ''));
  });
  page.append(tabs);
  if (tab === 2) {
    for (const enemy of enemies) page.append(el('h3', enemy.name), notes(enemy.detail), el('p', '「' + enemy.line + '」'));
  } else if (tab === 3) recipesInto(page);
  else {
    const grid = el('div', undefined, 'collection');
    const ids = tab === 0 ? [9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5];
    page.append(notes(tab === 0 ? '已召唤 ' + book.heroes.length + '/5　·　点卡片可先看立绘与技能' : '卡面星星为画面装饰，抽到的品质看牌面下方的标记。'));
    for (const type of ids) {
      const card = artwork(type, () => inspectCard(type, here));
      if (book.heroes.includes(type)) card.append(el('span', '已召唤', 'seal'));
      grid.append(card);
    }
    page.append(grid);
    if (tab === 0 && book.badges.length) {
      page.append(el('h3', '值日印章'));
      for (const badge of book.badges) page.append(el('span', badge, 'seal'));
    }
    if (tab === 1) for (const t of towers.slice(6, 9)) page.append(el('h3', t.name), notes(t.detail));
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
    ['一、摆五格，留一张', '点校园空地或用推荐布阵摆五格，再点翻牌。每张牌绑定一个编号，留一张成为塔，其余变成课桌。落点确认前可再点一次撤回。'],
    ['二、让来客多绕路', '每人依次经过校门、食堂、广场、车站。布阵时点课桌可免费收起，不能把路封死。点塔查看射程，再点一次看详情。迎战时点来客可暂停查看状态。'],
    ['三、留材料，召唤柳随风', '普通、精良、史诗概率为 70%、26%、4%，威力为 1、1.4、2 倍。三轮没见史诗，下轮保底。锁住一张花两朵小红花重抽，其余牌重发。每过一波送一朵，第六波另送两朵。'],
    ['四、认准家庭编号', '孩子写下检讨后，对应的家长踩中会清盾、沉默三秒并损失三成嘴硬值。提前教育小鬼很划算。'],
    ['五、守住十五分钟', '孩子、成年人、首领抵达车站分别扣 1、2、5 分钟。守完十二波还有余量就通关。每过一波得一万分，每剩一分钟得三百分，每劝退一人得十二分，每位柳随风加一百分。'],
  ]) page.append(el('h3', heading), el('p', text));
  page.append(bar(button('查看配方', () => gallery(3, () => help(previous))), button('知道了', close, 'primary')));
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
  if (record.minutes && book.heroes.length === 5) {
    const strip = el('div', undefined, 'reunion');
    for (let i = 0; i < 5; i++) {
      const card = artwork(9 + i, () => inspectCard(9 + i, results));
      card.style.setProperty('--i', i);
      strip.append(card);
    }
    page.append(strip, el('p', '校门口有五个柳随风在等你。', 'center'));
  }
  const rows = [
    ['守住的波次', record.cleared + ' / 12'],
    ['剩余时间', record.minutes + ' 分钟'],
    ['成功劝退', record.stopped + ' 人'],
    ['检讨书生效', record.stats.notes + ' 次'],
    ['收走占座包', record.stats.bags + ' 个'],
    ['召唤柳随风', record.heroes + ' 位'],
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
  inspect: () => inspectCard(game.cards[ui.pick].type),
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
  if (game.phase === 'draw' && /^[1-5]$/.test(e.key)) choose(Number(e.key) - 1);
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
