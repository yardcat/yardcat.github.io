import { DEFAULTS, LANES, DIRECTIONS, budget, textOf } from './rules.mjs?v=1.4.0';
import { FPS, choose, createRun, difficulty, level, previewPlacement, result, step, uncovered } from './engine.mjs?v=1.5.0';
import { createScene } from './scene.js?v=1.5.0';
import { previewMove } from './hero-frames.js?v=1.5.0';
import { createRecords, loadHall, loadPreview, read, write } from './records.js?v=1.5.0';
import {
  esc, icon, button, close, face, foe, timeText, difficultyPicker,
  hud, lanes, commands, panel, statusText, waveReport, enemyInfo, enemyStats,
} from './ui.js?v=1.5.0';

const $ = id => document.getElementById(id);
const ui = {
  mode: 'home', selected: null, lane: null, path: null, paused: false,
  speed: 1, sound: read('sound', true), demo: false,
};
let config = DEFAULTS;
let custom = false;
let hall = null;
let records;
let s = null;
let formation = null;
let lastStatus = '';
let run = null;
let demo = null;
let diff = read('difficulty', 'normal');
let scene;
let localService = false;
let dialog = '';
let busy = true;
let boardDiff = '';
let localBoard = false;
const newEnemies = [];
let lastTime = 0, accumulator = 0, opening = 0, lastSaved = 0;
let frameId = 0, toastId, alertId;
let warningUntil = 0;
let audio;
const isLive = () => s?.phase === 'battle' && !ui.paused && ui.mode === 'home' && !dialog;
const finished = () => s && ['won', 'lost'].includes(s.phase);

function sound(kind) {
  if (!ui.sound || !window.AudioContext) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const notes = { pick: [440, 659], wave: [293, 440, 587], link: [740, 1108], bell: [196, 294, 392, 587], hurt: [110, 82], rider: [113, 83, 117, 85, 118, 88] };
    (notes[kind] || [392]).forEach((freq, i) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime + (kind === 'rider' ? Math.floor(i / 2) * .24 + i % 2 * .08 : i * (kind === 'bell' ? .2 : .065));
      tone.type = kind === 'hurt' || kind === 'rider' ? 'triangle' : 'sine';
      tone.frequency.value = freq;
      if (kind === 'rider') tone.frequency.exponentialRampToValueAtTime(42, now + .092);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'bell' ? 1.4 : kind === 'rider' ? .13 : .34));
      tone.connect(gain).connect(audio.destination);
      tone.start(now);
      tone.stop(now + 1.5);
    });
  } catch { /* 没有 Web Audio 时照常显示战斗提示。 */ }
}

function toast(msg) {
  clearTimeout(toastId);
  const el = $('toast');
  (dialog ? $('modal') : document.body).append(el);
  el.textContent = msg;
  el.hidden = false;
  toastId = setTimeout(() => { el.hidden = true; }, 2400);
}
function alertField(msg, combat = false) {
  clearTimeout(alertId);
  warningUntil = combat ? s.ticks + Math.round(1.6 * FPS) : 0;
  $('alert').classList.toggle('combat', combat);
  $('alert').textContent = msg;
  $('alert').hidden = false;
  if (!combat) alertId = setTimeout(() => { $('alert').hidden = true; }, 2400);
}
function clearWarning() {
  if (!warningUntil) return;
  warningUntil = 0;
  $('alert').hidden = true;
}
function hide() {
  if ($('modal').contains($('toast'))) document.body.append($('toast'));
  $('modal').close();
  dialog = '';
  lastTime = performance.now();
}
function dismiss() {
  if (dialog === 'enemy' && newEnemies.length) return foeInfo(newEnemies.shift(), true);
  hide();
}
function show(id, title, content, wide = false, locked = false) {
  const el = $('modal');
  if (el.contains($('toast'))) document.body.append($('toast'));
  dialog = id;
  el.dataset.locked = String(locked);
  el.className = wide ? 'wide' : '';
  el.innerHTML = `<div class="paper">${locked ? '' : close()}<h2 id="dialog-title" class="rule">${esc(title)}</h2>${content}</div>`;
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
function ask(title, text, op, label) {
  show('confirm', title, `<p>${esc(text)}</p><div class="pair">${button('close', '取消', '', 'minor')}
    ${button(op, label, '', 'gold')}</div>`);
}
function setMode(mode = 'home', selected = null, lane = null) {
  Object.assign(ui, { mode, selected, lane, path: null });
}

function honours() {
  const area = $('honours');
  const shared = !custom && hall?.version === config.version;
  const rows = (shared ? hall.top : records.overview())[diff] || [];
  area.hidden = !rows.length;
  if (!rows.length) return;
  area.innerHTML = button('rank', icon('rank') + esc(config.difficulties[diff].name) + ' · ' +
    (shared ? '英雄榜' : '浏览器榜') + '<small>完整榜单　›</small>') + '<ol>' + rows.map((row, i) =>
    `<li><i>${i + 1}</i><span>${esc(row.name)}</span><small>${row.won ? '通关' : Number(row.cleared) + ' 波'}</small><b>${Number(row.score).toLocaleString()}</b></li>`).join('') + '</ol>';
}

function scoreReceived(receipt) {
  if (receipt.version !== config.version || custom) return;
  hall = { ...hall, version: receipt.version, top: receipt.top };
  if (!s) honours();
}

function renderLobby() {
  if (!Object.hasOwn(config.difficulties, diff)) diff = 'normal';
  const current = config.difficulties[diff];
  $('difficulties').innerHTML = difficultyPicker(config, diff);
  $('diff-hint').textContent = '盟火 ' + current.life + ' · 敌军气血 ' + Math.round(current.health * 100) +
    '% · 移速 ' + Math.round(current.speed * 100) + '% · ' + (current.lock ? '首领战禁换位' : '换位 ' + current.swaps + ' 次');
  const saved = records.saved();
  $('start-options').innerHTML = `${saved ? button('continue', '续守第 ' + Number(saved.state.wave) + ' 波', '', 'primary') : ''}
    ${button('new', icon('swords') + (saved ? '另开新局' : '开始守关'), '', saved ? 'secondary' : 'primary')}`;
  $('lobby').querySelector('.sound').innerHTML = icon(ui.sound ? 'horn' : 'mute');
  $('admin-link').hidden = !localService;
  const prev = records.last();
  $('previous').innerHTML = button('example', '第 12 波演练　›') +
    (prev ? button('report', '上局战报 · ' + Number(prev.cleared) + ' 波　›') : '');
  honours();
}

function setup() {
  $('lobby').hidden = true;
  $('war').hidden = false;
  $('alert').hidden = true;
  warningUntil = 0;
  scene ||= createScene($('arena'));
  scene.resize();
  scene.clear();
  newEnemies.length = 0;
  opening = accumulator = 0;
  lastTime = performance.now();
  lastSaved = s.ticks;
  ui.speed = 1;
  hide();
  render();
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
  if (s.phase === 'book') reward();
  if (finished()) settle();
}
function render(keepScroll = false) {
  if (!s) return;
  const placing = ui.lane != null && (ui.mode === 'drop' || ui.mode === 'move');
  formation = placing ? previewPlacement(s, ui.mode === 'drop' ? 'hire' : 'move', ui.selected, ui.lane) : s;
  $('hud').innerHTML = hud(s, ui);
  const field = lanes(s, ui, formation);
  $('seats').innerHTML = field.seats;
  $('gates').innerHTML = field.gates;
  $('commands').innerHTML = commands(s, ui);
  const area = $('panel');
  const offset = keepScroll ? area.scrollTop : 0;
  lastStatus = '';
  area.innerHTML = panel(s, ui, formation);
  area.dataset.mode = ui.mode;
  area.scrollTop = offset;
  $('war').classList.toggle('playing', s.phase === 'battle');
}
function save() {
  if (s && !ui.demo && !finished()) {
    if (!records.save(s, run)) toast('本机无法存档，请保持页面打开。');
    lastSaved = s.ticks;
  }
}

function newGame() {
  hide();
  const [seed, suffix] = crypto.getRandomValues(new Uint32Array(2));
  run = {
    id: Date.now().toString(36) + '-' + suffix.toString(36),
    name: read('name', '无名侠客'), ranked: !custom && navigator.onLine && !!hall,
  };
  s = createRun(config, diff, seed);
  setMode('hire');
  ui.paused = false;
  save();
  setup();
  sound('wave');
}

function resume() {
  const session = records.restore();
  if (!session) {
    renderLobby();
    return toast('当前规则下没有可续守的战局。');
  }
  s = session.state;
  run = session.run;
  setMode(s.party.length ? 'home' : 'hire');
  ui.paused = s.phase === 'battle';
  setup();
  if (ui.paused) alertField('已还原战局，点继续迎战');
}

function lobby(abandon = false) {
  if (ui.demo) {
    hide();
    return show('practice', '本机演练', `<p>演练不会影响正式存档与英雄榜。</p>${demoButtons()}`, false, true);
  }
  if (abandon) records.abandon();
  else save();
  hide();
  cancelAnimationFrame(frameId);
  s = formation = null;
  $('war').hidden = true;
  $('lobby').hidden = false;
  renderLobby();
}

function demoButtons() {
  return '<div class="stack">' + button('retryDemo', '重演本波', '', 'gold') +
    button('exitDemo', demo.example ? '返回大厅' : '返回工坊', '', 'minor') + '</div>';
}

function example() {
  demo = {
    example: true, wave: 12, diff: 'normal', seed: 1206,
    party: [
      { id: 'shaolin', lane: 7, up: true }, { id: 'wudang', lane: 1, up: true },
      { id: 'tang', lane: 5 }, { id: 'emei', lane: 3 },
    ],
  };
  practice();
}

function practice() {
  const { wave, seed, party } = demo;
  const rules = demo.example ? DEFAULTS : config;
  s = createRun(rules, demo.diff, seed, wave);
  s.gold = budget(rules, wave);
  for (const h of party) {
    s.pool = [h.id];
    choose(s, 'hire', h.id, h.lane);
    if (h.up) choose(s, 'star', h.id);
    if (h.path != null) choose(s, 'path', h.id, h.path);
  }
  s.pool = Object.keys(rules.heroes).filter(id => !s.party.some(h => h.id === id)).slice(0, 3);
  ui.demo = true;
  ui.paused = false;
  run = { ranked: false };
  setMode(s.party.length ? 'home' : 'hire');
  if (demo.example) {
    // 固定在首批进场、武当尚未出剑的时刻，方便比较同一阵形的三种决策。
    s.life = 820;
    s.books = { link: 1, shield: 1, move: 1, poison: 1 };
    choose(s, 'start');
    for (const h of s.party) h.ready = FPS;
    step(s);
    const ranks = Array(8).fill(0);
    for (const e of s.foes) e.progress = 0.20 - 0.045 * ranks[e.lane]++;
    ui.paused = true;
    setMode('detail', 'wudang');
    ui.path = 1;
  }
  setup();
}

function dispatch(op, key, value) {
  if (!choose(s, op, key, value)) {
    toast('当前无法执行，请检查银两与阵位。');
    return;
  }
  hide();
  if (op === 'start') {
    ui.paused = false;
    scene.clear();
    opening = scene.opening(s);
    sound('wave');
  } else sound('pick');
  if (op === 'book') alertField(key === 'heal' ? '添薪 · 盟火已修复' : '习得「' + s.config.books[key].name + '」');
  if (op === 'path') alertField('突破 · ' + s.config.heroes[key].paths[value].name);
  setMode();
  save();
  render();
}

function waveInfo(key) {
  const lane = key == null || key === '' ? null : Number(key);
  const switching = dialog === 'waves';
  show('waves', '第 ' + s.wave + ' 波 · 山道军情', waveReport(formation, lane, formation !== s), true);
  if (switching) $('modal').querySelector('.route-tabs .chosen').focus({ preventScroll: true });
}

function foeInfo(id, first = false) {
  const e = s.config.enemies[id];
  show('enemy', first ? '初遇 · ' + e.name : e.name, `<div class="threat">${foe(e)}
    <p>${enemyStats(s, id)}</p></div>${button('close', '知道了', '', 'gold')}`);
}

function guide() {
  const c = s?.config || config;
  show('guide', '守关须知', `<div class="guide">
    <h3>一夜烽火，六艘归舟</h3><p>朔夜军逼近雁回关。守住中央盟火，每击败一位首领便有一船百姓平安渡河，守过三十波即胜。</p>
    <h3>先选侠客，再点空位</h3><p>第一人免费。每人照看三路，正面全伤，邻路 ${c.combat.wing}%。波前自由调位，开战后侠客自动出招。</p>
    <h3>夹击与合招</h3><p>西北和东北的侠客在 ${c.combat.window} 秒内命中同一个北路敌人，就能合招。最前方三人各受 ${c.combat.combo} 点伤害，无视护甲。血条旁的金色尖角表示一翼已命中，双剑交会时金圈标出合招波及的敌人。</p>
    <h3>看清首领的下一招</h3><p>逐风使的蓝色虚影标出转向后的山道。烽镝侯点名时，倒计时圈标出火矢落点。正面站有侠客就会显示「可拦截」，守到箭落即可挡下。</p>
    <h3>这笔银两给谁</h3><p>每波得 ${c.economy.reward} 两，击败首领另得 ${c.economy.bounty} 两。招募花 ${c.economy.hire} 两，升星花 ${c.economy.second} 两，突破花 ${c.economy.third} 两。每章第二、第四波后挑选秘籍。</p>
    <h3>看旗与试排</h3><p>点山道旗帜看该路出兵时刻，点波次看全部。朱旗表示无人防守，双剑表示两翼可合招。暂停后旗上显示余敌，包含后续批次。</p>
    <p>选定落点后，战场会先显示新阵形和防守变化。点确认才会花银两或换位次数，取消可恢复原阵。</p>
    <h3>键鼠与触屏</h3><p>点侠客换位或突破。方向键选阵位，回车确认，空格暂停，Esc 返回。切到后台会暂停并存档。</p>
    <p>每守一波得 ${c.score.wave} 分，另按剩余盟火或失守波击败比例加分。同分时战斗用时短者优先。</p>
    </div>${button('close', '知道了', '', 'gold')}`);
}

function library(id) {
  const c = s?.config || config;
  id ||= Object.keys(c.heroes)[0];
  const hero = c.heroes[id];
  show('heroes', '门派图鉴', `<div class="gallery">${Object.entries(c.heroes).map(([k, v]) =>
    button('heroes', face(v) + esc(v.school), k, k === id ? 'chosen' : '')).join('')}</div>
    <div class="library">
      <div><span>${esc(hero.school)}</span><h2>${esc(hero.name)}</h2>
        <b>${esc(hero.move)}</b><p>${hero.power} 威力 / ${hero.interval} 秒</p>
        <div class="move-controls"><button type="button" id="move-replay" disabled>${icon('play')} 慢放</button>
          <button type="button" id="move-step" disabled>下一帧</button></div>
      </div>
      <div class="move-stage"><img id="move-sheet" alt="${esc(hero.name + ' · ' + hero.move)}">
        <span id="move-frame" role="status"></span></div>
    </div>
    <p>${esc(textOf(hero))}</p><h3 class="rule">三星绝学</h3>
    ${hero.paths.map(v => `<div class="skill-row"><b>${esc(v.name)}　·　${esc(v.tag)}</b><p>${esc(textOf(v))}</p></div>`).join('')}`, true);
  previewMove(hero.art, $('move-sheet'), $('move-replay'), $('move-step'), $('move-frame'));
}

function reward() {
  const c = s.config;
  show('reward', '秘籍择一', `<p class="center">第 ${s.wave} 波守住了　·　银两 +${s.reward}</p>
    <div class="rewards">${s.choices.map(id => {
      const card = c.books[id] || { name: '添薪', desc: '立刻修复 ' + c.combat.heal + ' 点盟火。' };
      return button('book', `${icon(id === 'heal' ? 'bonfire' : 'book')}<b>${esc(card.name)}</b>
        <em>${card.needs ? esc(c.heroes[card.needs].school) : '通用'} ${card.limit ? '· 第 ' + ((s.books[id] || 0) + 1) + ' 层' : ''}</em>
        <small>${esc(textOf(card))}</small>`, id, 'reward');
    }).join('')}</div>`, true, true);
}

function books() {
  const rows = Object.entries(s.books).map(([id, n]) => {
    const item = s.config.books[id];
    return `<div class="skill-row"><b>${esc(item.name)}　× ${n}</b><p>每层　${esc(textOf(item))}</p></div>`;
  });
  show('books', '随身秘籍', rows.join('') || '<p>还没有获得秘籍。每章的第二和第四波结束后可选一本。</p>');
}

function menu() {
  show('menu', ui.demo ? '本机演练' : '雁回关', `<p class="center">第 ${s.wave} 波　·　${esc(difficulty(s).name)}　·　${run.ranked ? '英雄榜对局' : '本机对局'}</p>
    <div class="stack">${button('close', '返回战场', '', 'gold')}
    ${button('guide', '守关须知')}${button('heroes', '门派图鉴')}${button('sound', ui.sound ? '关闭音效' : '打开音效')}
    ${ui.demo ? button('retryDemo', '重演本波') + button('exitDemo', demo.example ? '返回大厅' : '返回工坊') :
      button('lobby', '保存并返回大厅') + button('giveUp', '放弃本局', '', 'danger')}</div>`);
}

function reportBody(row) {
  const party = [...row.party].sort((a, b) => b.damage - a.damage);
  const team = party.map(h => `<div class="performance">${face(h)}<span>${esc(h.name)} · ${level(h)} 星
    <small>${DIRECTIONS[h.lane]} · ${esc(h.move)}</small></span><b>${Number(h.damage).toLocaleString()} 伤害</b></div>`).join('');
  const scrolls = Object.entries(row.books).map(([key, n]) => esc(row.bookNames[key]) + ' ×' + Number(n)).join('　');
  return `<div class="total">${Number(row.score).toLocaleString()} <small>分</small></div>
    <p class="center">守住 ${Number(row.cleared)} 波　·　盟火 ${Number(row.life)}　·　${timeText(row.ticks)}</p>
    <p class="center">击败 ${Number(row.kills)} 人　·　合招 ${Number(row.combo)} 次</p>
    ${team}<p>${scrolls}</p>${row.losses.length ? '<h3>最近受损</h3>' +
      row.losses.map(e => `<div class="loss">第 ${Number(e.wave)} 波　${DIRECTIONS[e.lane]}路 ${esc(e.name)}　−${Number(e.loss)}</div>`).join('') : ''}`;
}

function settle() {
  const row = result(s);
  const runId = run.id;
  const ending = row.won ? `<section class="dawn"><img src="art/dawn.webp?v=1" alt="日出时，第六艘渡船也靠了岸，船夫向山上的守关侠客挥手">
    <div><small>雁回关　·　破晓</small><strong>六舟归岸</strong>
    <p>「人都齐了，诸位也回家吧！」</p>${button('seeScore', '查看战报', '', 'gold')}</div></section>` : '';
  show('settle', row.won ? '六舟归岸' : '烽火已熄', `${ending}<p class="center">${row.won ? '六艘渡船皆已靠岸，雁回关守住了。' : '第 ' + s.wave + ' 波失守，余烬未冷，来日再战。'}</p>
    <div id="settle-status" class="center">正在记录战绩…</div>
    <div class="pair">${button('lobby', '返回大厅', '', 'minor')}${button('again', '再守一局', '', 'gold')}</div>
    ${reportBody(row)}${button('rank', '查看英雄榜', '', 'minor')}`, false, true);
  sound(row.won ? 'bell' : 'hurt');
  if (row.won) $('modal').classList.add('epilogue');
  records.finish(s, run).then(data => {
    if (run?.id !== runId) return;
    const target = $('settle-status');
    if (target) target.textContent = (data.local ? '浏览器榜' : '共享榜') +
      (data.rank ? ' · 第 ' + data.rank + ' 名' : ' · 未入前五十') + (data.retry ? '　联网后补交' : '');
  });
}

let requestOrder = 0;
async function rank(diffId = s?.diff || diff, local = false) {
  const c = s?.config || config;
  const order = ++requestOrder;
  boardDiff = diffId;
  localBoard = local;
  const back = finished();
  const selection = `<div class="difficulties dark">${difficultyPicker(c, diffId, 'rankDiff')}</div>`;
  show('rank', '英雄榜', selection + '<p class="center" id="loading">翻阅战绩中…</p>', true, back);
  const data = await records.list(diffId, local);
  if (order !== requestOrder || dialog !== 'rank') return;
  if (!data.local && hall?.version === data.version) {
    hall.top[diffId] = data.top.slice(0, 5);
    if (!s) honours();
  }
  const current = back ? run.id : data.mine;
  const mine = data.top.findIndex(r => current && (data.local ? r.id : r.entry) === current);
  const rows = data.top.map((r, i) =>
    `<details class="record ${i === mine ? 'mine' : ''}"><summary><b>${i + 1}</b><span>${esc(r.name)}${i === mine ? ' · 我' : ''}<small>${r.won ? '通关' : Number(r.cleared) + ' 波'}　盟火 ${Number(r.life)}</small></span>
      <strong>${Number(r.score).toLocaleString()} 分</strong></summary>${reportBody(r)}</details>`);
  const body = `<div class="board-head"><span>${data.local ? '浏览器榜' : '共享榜'}　·　${esc(data.version)}　·　前 50 名</span>
    ${records.custom ? '' : button('toggleBoard', local ? '查看共享榜' : '查看浏览器榜', '', 'text-button')}</div>
    ${!local && data.local && !records.custom ? '<p class="center">共享榜暂不可用，已显示本机战绩。</p>' : ''}
    ${mine >= 0 ? '<p class="my-rank">' + (back ? '本局' : '我的近期战绩') + ' · 第 ' + (mine + 1) + ' 名</p>' : ''}
    ${rows.join('') || '<p class="center empty-row">尚无战绩，等你守下第一关。</p>'}
    ${back ? button('lobby', '返回大厅', '', 'gold') : ''}`;
  $('loading').outerHTML = body;
}

function encounter(type, data) {
  if (type === 'spawn') {
    if (ui.demo || !records.firstEncounter(data.enemy)) return;
    if (dialog) newEnemies.push(data.enemy);
    else foeInfo(data.enemy, true);
    return;
  }
  if (type === 'warn') { alertField(data.message, true); return; }
  if (type === 'shift' || type === 'arrow' || (type === 'defeat' && data.boss)) clearWarning();
  if (type === 'hurt' || type === 'link') sound(type);
  scene.add(type, data, s.ticks);
}

function afterWave() {
  scene.finish();
  clearWarning();
  hide();
  if (ui.demo) {
    show('practice', s.life ? '演练守住了' : '演练失守', `<p>第 ${demo.wave} 波　·　剩余盟火 ${s.life}　·　合招 ${s.combo} 次</p>
      ${demoButtons()}`, false, true);
    return;
  }
  save();
  if (finished()) { settle(); return; }
  setMode();
  render();
  if (s.phase === 'book') reward();
  else {
    sound(s.cleared % 5 ? 'wave' : 'bell');
    const phrase = s.cleared % 5 ? '守住第 ' + s.cleared + ' 波' : '第 ' + s.cleared / 5 + ' 艘渡船平安靠岸';
    alertField(phrase + '　银两 +' + s.reward);
  }
}
function frame(now) {
  if (!s) return;
  const dt = Math.max(0, Math.min(180, now - lastTime));
  lastTime = now;
  if (isLive()) {
    const before = s.ticks;
    const spawned = s.serial, onField = s.foes.length;
    const prevLife = s.life, prevShield = s.shield;
    // 波首的起手只占画面时间，不使敌军提前行进，也不计入战斗成绩。
    const delta = dt * ui.speed;
    const lead = Math.min(opening, delta);
    opening -= lead;
    accumulator += delta - lead;
    while (accumulator >= 1000 / FPS && isLive()) {
      accumulator -= 1000 / FPS;
      if (s.plan.some(g => g.enemy === 'rider' && Math.max(0, Math.round((g.at - 2) * FPS)) === s.elapsed)) sound('rider');
      step(s, encounter);
      if (s.phase !== 'battle') {
        accumulator = 0;
        afterWave();
        break;
      }
    }
    if (warningUntil && s.ticks >= warningUntil) clearWarning();
    if (s.ticks - lastSaved >= 2 * FPS) save();
    if (before !== s.ticks && s.phase === 'battle' && $('status')) {
      // 浏览器会展开 SVG 的自闭合标签，直接比 innerHTML 会在每个战斗步长重画整栏。
      const status = statusText(s);
      if (lastStatus !== status) {
        lastStatus = status;
        $('status').innerHTML = status;
      }
      if (s.serial !== spawned || s.foes.length !== onField) {
        const enemies = $('enemy-list');
        const focused = enemies.contains(document.activeElement) ? document.activeElement.dataset.key : null;
        enemies.innerHTML = enemyInfo(s);
        if (focused) enemies.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
      }
    }
    if ((s.life !== prevLife || s.shield !== prevShield) && $('life')) {
      $('life').textContent = s.life;
      $('life-bar').style.width = s.life / difficulty(s).life * 100 + '%';
      $('shield').textContent = s.shield ? '+' + s.shield : '';
    }
  }
  scene.draw(formation, ui.lane ?? s.party.find(h => h.id === ui.selected)?.lane, accumulator * FPS / 1000, opening);
  frameId = requestAnimationFrame(frame);
}

function pickSeat(lane) {
  const h = s.party.find(h => h.lane === lane);
  const picking = ui.mode === 'move' || ui.mode === 'drop';
  const keyboard = document.activeElement?.matches('button:focus-visible');
  if (picking) {
    if (h && ui.mode === 'drop') return toast('请选择空位');
    ui.lane = h?.id === ui.selected ? null : lane;
  } else if (h) setMode(ui.mode === 'rearrange' ? 'move' : 'detail', h.id);
  else if (s.party.length >= s.config.economy.slots) {
    setMode('rearrange');
  } else setMode('hire', null, lane);
  render(picking);
  if (picking && formation !== s) {
    const confirm = $('panel').querySelector('[data-action="place"]');
    if (keyboard) confirm.focus({ preventScroll: true });
    confirm.scrollIntoView({ block: 'nearest' });
  }
}

function cancelPanel() {
  setMode(s.party.length ? 'home' : 'hire');
  render();
}
function togglePause() {
  if (!s || dialog || s.phase !== 'battle') return;
  const live = isLive();
  setMode();
  ui.paused = live;
  save();
  render();
}

async function onCommand(op, key) {
  if (busy) return;
  switch (op) {
    case 'close': return dismiss();
    case 'example': return example();
    case 'sound':
      ui.sound = !ui.sound;
      write('sound', ui.sound);
      sound('pick');
      if (s) render();
      else renderLobby();
      if (dialog === 'menu') menu();
      return;
    case 'guide': return guide();
    case 'heroes': return library(key);
    case 'report': {
      const row = records.last();
      if (row) show('report', '上局战报', reportBody(row));
      return;
    }
    case 'rank': return rank();
    case 'rankDiff': return rank(key, localBoard);
    case 'toggleBoard': return rank(boardDiff, !localBoard);
    case 'seeScore':
      $('modal').classList.remove('epilogue');
      $('modal').querySelector('.dawn').remove();
      $('modal').querySelector('button').focus();
      return;
    case 'difficulty':
      diff = key;
      write('difficulty', key);
      sound('tap');
      renderLobby();
      return;
    case 'new':
      show('new', '接掌盟主令', `<p>${esc(config.difficulties[diff].name)}　·　${esc(config.difficulties[diff].hint)}</p>
        <label class="identity">${custom || !hall || !navigator.onLine ? '侠名 · 本局只记浏览器榜' : '侠名 · 结算后记入英雄榜'}<input id="alias" maxlength="12" placeholder="无名侠客" value="${esc(read('name', ''))}" autocomplete="off"></label>
        ${records.saved() ? '<p class="warning">确认后将覆盖尚未完成的守关进度。</p>' : ''}
        ${button('begin', '召集群侠', '', 'gold')}`);
      return;
    case 'begin':
      write('name', $('alias').value.trim() || '无名侠客');
      sound('pick');
      return newGame();
    case 'again':
      diff = s.diff;
      lobby();
      return newGame();
    case 'continue': return resume();
    case 'menu': return menu();
    case 'lobby': return lobby();
    case 'giveUp': return ask('放弃守关', '本局进度会被清除，放弃的战局不计入英雄榜。', 'abandon', '确认放弃');
    case 'abandon': return lobby(true);
    case 'retryDemo': return practice();
    case 'exitDemo':
      if (demo.example) {
        ui.demo = false;
        demo = s = run = null;
        return lobby();
      }
      window.close();
      location.assign('admin.html');
      return;
    case 'speed':
      ui.speed = ui.speed === 1 ? 2 : 1;
      break;
    case 'pause': return togglePause();
    case 'waves': return waveInfo(key);
    case 'enemy': return foeInfo(key);
    case 'books': return books();
    case 'book': return dispatch('book', key);
    case 'seat': return pickSeat(Number(key));
    case 'rearrange': setMode('rearrange'); break;
    case 'move': setMode('move', key); break;
    case 'hero': setMode(ui.mode === 'rearrange' ? 'move' : 'detail', key); break;
    case 'hire': setMode('hire'); break;
    case 'pick': setMode('drop', key, ui.lane); break;
    case 'cancel': return cancelPanel();
    case 'place': return dispatch(ui.mode === 'move' ? 'move' : 'hire', ui.selected, ui.lane);
    case 'branch': ui.path = Number(key); break;
    case 'upgrade': return dispatch(s.party.find(h => h.id === key).up ? 'path' : 'star', key, ui.path);
    case 'start': {
      const gap = uncovered(s);
      if (gap.length) return ask('仍有山道无人防守', gap.map(g => DIRECTIONS[LANES.indexOf(g)]).join('、') +
        '路来敌会直奔盟火。可以返回布阵，也可以直接迎战。', 'force', '直接迎战');
      return dispatch('start');
    }
    case 'force': return dispatch('start');
    default: return;
  }
  render(op === 'branch' || op === 'speed');
}

document.addEventListener('click', event => {
  const node = event.target.closest('button[data-action]');
  if (node && !node.disabled) onCommand(node.dataset.action, node.dataset.key);
});
$('modal').addEventListener('cancel', event => {
  event.preventDefault();
  if ($('modal').dataset.locked !== 'true') dismiss();
});
$('modal').addEventListener('click', event => {
  if (event.target === $('modal') && $('modal').dataset.locked !== 'true') dismiss();
});
document.addEventListener('keydown', event => {
  if (dialog) {
    if (dialog === 'new' && event.key === 'Enter' && !event.isComposing && event.target === $('alias')) {
      event.preventDefault();
      onCommand('begin');
    }
    return;
  }
  if (!s) return;
  if (event.key === 'Escape') {
    if (ui.mode === 'home' || !s.party.length && ui.mode === 'hire') menu();
    else cancelPanel();
  } else if (event.key === ' ' && s.phase === 'battle') {
    event.preventDefault();
    if (!event.repeat) togglePause();
  } else if (event.key.startsWith('Arrow')) {
    event.preventDefault();
    const seats = [...$('seats').querySelectorAll('button')];
    let index = seats.indexOf(document.activeElement);
    if (index < 0 && ui.lane != null) index = seats.findIndex(b => Number(b.dataset.key) === ui.lane);
    const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
    seats[index < 0 ? 0 : (index + delta + seats.length) % seats.length]?.focus();
  }
});
function suspend() {
  if (!s || finished()) return;
  if (s.phase === 'battle') { ui.paused = true; render(); }
  save();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
window.addEventListener('pagehide', suspend);
window.addEventListener('online', () => records?.retry());

async function init() {
  const key = new URLSearchParams(location.search).get('preview');
  if (key) {
    demo = loadPreview(key);
    if (demo) config = demo.config;
    else toast('演练草稿已失效，请从工坊重新打开。');
  }
  if (!demo && (location.pathname === '/' || location.pathname === '/index.html')) {
    try {
      const res = await fetch('/api/config', { cache: 'no-store' });
      if (res.ok || res.status === 422) {
        const data = await res.json();
        localService = data.game === 'legend';
        if (localService && data.error) toast('本机配置无效，请到配置工坊查看原因或恢复默认。');
        else if (localService && data.config) { config = data.config; custom = true; }
      } else if (res.status >= 500) toast('本地配置读取失败，暂用默认规则。');
    } catch { /* 普通静态服务器只使用内置规则。 */ }
  }
  if (!custom && !demo) {
    hall = await loadHall();
    if (hall?.rules) config = hall.rules;
  }
  records = createRecords(config, custom, scoreReceived);
  busy = false;
  if (demo) return practice();
  renderLobby();
  records.retry();
}
init();
