import {
  COLS, ROWS, SIZE, DEPLOY, REALMS, ROLES, BEASTS, RELICS, FATES, QUALITIES,
  stats, newRun, price, canPromote, upgrade, deploy, chances, claim, descend, carry, canCarry, bank,
} from './rules.mjs?v=1.2.0';
import { col, row, step, startWave } from './battle.mjs?v=1.2.0';
import { createScene, loadArt } from './scene.js?v=1.2.0';
import { fitTile } from './terrace.js?v=1.1.0';

const KEY = 'shanhai:kunlun:v2';
const $ = id => document.getElementById(id);
const gem = '<i class="gem" aria-hidden="true"></i>';
const face = id => `<i class="face" style="--who:${id}" aria-hidden="true"></i>`;
const relic = id => `<i class="relic" style="--x:${id % 4};--y:${Math.floor(id / 4)}" aria-hidden="true"></i>`;
const btn = (action, label, main = false) =>
  `<button type="button" data-do="${action}" class="${main ? 'gold' : ''}">${label}</button>`;
const buttons = (...items) => `<div class="buttons">${items.join('')}</div>`;
const locationName = p => `第 ${row(p) + 1} 行第 ${col(p) + 1} 列`;
const moving = r => r.phase === 'battle' || r.phase === 'return';
const compulsory = ['loot', 'won', 'lost', 'fate'];

// 十列旧局可能有角色站在要移除的两列。回到各自阵位，存活妖兽按原行和前后顺序重排。
// 不重开这一波，避免重复领灵气或丢失已取得的装备和伤害进度。
function fromTenColumns(data) {
  if (!data) return null;
  const r = data.run;
  for (const h of r.crew) {
    h.home = Math.floor(h.home / 10) * COLS + h.home % 10;
    h.p = h.home;
  }
  for (let y = 0; y < ROWS; y++) {
    const lane = r.foes.filter(e => Math.floor(e.p / 10) === y).sort((a, b) => a.p - b.p);
    let left = DEPLOY;
    lane.forEach((e, i) => {
      const last = COLS - lane.length + i;
      const x = Math.min(last, Math.max(left, e.p % 10 - (10 - COLS)));
      e.p = y * COLS + x;
      left = x + 1;
    });
  }
  r.steps = ['battle', 'insight'].includes(r.phase) ? [r.crew.map(h => h.home)] : [];
  return data;
}

function load() {
  const blank = { run: newRun(), best: 0, vault: [], sound: false, speed: 1 };
  try {
    const data = JSON.parse(localStorage.getItem(KEY)) ??
      fromTenColumns(JSON.parse(localStorage.getItem('shanhai:kunlun:v1')));
    if (!data) return blank;
    const r = data.run;
    // 旧版在灵气够用时会停在传功界面，保留当时的阵位和灵气继续打。
    if (r.phase === 'insight') r.phase = 'battle';
    const cell = n => Number.isInteger(n) && n >= 0 && n < SIZE;
    const count = n => Number.isSafeInteger(n) && n >= 0;
    const item = a => count(a.id) && RELICS[a.id] && count(a.n) && count(a.quality) && QUALITIES[a.quality];
    if (![r.level, r.ward, r.qi, r.kills, data.best].every(count) ||
        r.level < 1 || r.ward > 3 || ![1, 2, 3].includes(r.wave) ||
        ![1, 2].includes(data.speed) || !data.vault.every(item) ||
        !['setup', 'battle', 'return', ...compulsory].includes(r.phase) ||
        !Number.isInteger(r.pick) || !ROLES[r.pick] || r.crew.length !== ROLES.length ||
        !r.crew.every((h, id) => h.id === id && cell(h.home) && col(h.home) < DEPLOY &&
          cell(h.p) && count(h.rank) && REALMS[h.rank] && [h.hp, h.hits, h.revives].every(count) && h.gear.every(item)) ||
        new Set(r.crew.map(h => h.home)).size !== r.crew.length ||
        !r.foes.every(e => cell(e.p) && count(e.kind) && BEASTS[e.kind] &&
          [e.hp, e.max, e.hits, e.power].every(count) && e.hp <= e.max) ||
        !r.steps.every(a => a.length === ROLES.length && a.every(cell)) ||
        (r.phase === 'battle' && !r.steps.length) ||
        !r.drops.every(item) || !r.booty.every(item) ||
        !r.fates.concat(r.choices).every(i => Number.isInteger(i) && FATES[i]) ||
        (r.phase === 'loot' && r.drops.length !== 3) || (r.phase === 'fate' && r.choices.length !== 3)) return blank;
    const occupied = r.crew.concat(r.foes).filter(u => u.hp > 0).map(u => u.p);
    if (new Set(occupied).size !== occupied.length) return blank;
    return data;
  } catch {
    return blank;
  }
}

function createSound(data) {
  let audio;
  function wake() {
    if (!data.sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio && !audio) audio = new Audio();
      if (audio?.state === 'suspended') audio.resume().catch(() => {});
    } catch { /* 无音频权限的内置浏览器仍可继续游戏。 */ }
  }
  function play(notes, delay = .065, length = .22) {
    if (!data.sound || audio?.state !== 'running') return;
    const time = audio.currentTime;
    notes.forEach((hz, i) => {
      const wave = audio.createOscillator();
      const gain = audio.createGain();
      const at = time + i * delay;
      wave.type = hz < 180 ? 'triangle' : 'sine';
      wave.frequency.setValueAtTime(hz, at);
      wave.frequency.exponentialRampToValueAtTime(hz * (hz < 180 ? .4 : .99), at + length);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(.058, at + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, at + length);
      wave.connect(gain).connect(audio.destination);
      wave.start(at);
      wave.stop(at + length);
    });
  }
  return { wake, play };
}

function createGame(art) {
  const data = load();
  const run = () => data.run;
  const hero = () => run().crew[run().pick];
  const scene = createScene($('battle'), $('terrace'), art);
  const sound = createSound(data);
  const panel = $('panel');
  const command = $('command');
  const detail = $('detail');
  let page = '';
  let timer;
  let storageWarning = false;
  let drag = null;
  let ignoreClick = false;
  let incoming = null;
  let owner = run().pick;

  function tell(text, duration = 1600) {
    clearTimeout(timer);
    $('toast').textContent = text;
    $('toast').hidden = false;
    timer = setTimeout(() => { $('toast').hidden = true; }, duration);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      if (!storageWarning) tell('本机存储不可用，本局仅在页面内保留', 3200);
      storageWarning = true;
    }
  }

  const tiles = Array.from({ length: SIZE }, (_, p) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.dataset.cell = p;
    fitTile(tile, p);
    $('tiles').append(tile);
    return tile;
  });
  const cards = ROLES.map((c, i) => {
    const slot = document.createElement('div');
    slot.className = 'hero-slot';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'hero';
    card.innerHTML = face(i) + `<span class="caption">${c.name}<small></small></span>`;
    card.addEventListener('click', () => {
      if (run().pick === i) showHero();
      else select(i);
    });
    // 选人与花灵气分开，灵气刚够时手指下的头像仍然只选人。
    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'up';
    up.hidden = true;
    up.addEventListener('click', () => empower(i));
    slot.append(card, up);
    $('party').append(slot);
    return { card, up };
  });

  function updateTiles() {
    const r = run();
    const byCell = new Map(r.crew.concat(r.foes).filter(u => u.hp).map(u => [u.p, u]));
    tiles.forEach((tile, p) => {
      const u = byCell.get(p);
      const free = r.phase === 'setup' && col(p) < DEPLOY;
      const name = u ? (u.kind === undefined ? ROLES[u.id].name : BEASTS[u.kind].name) : '';
      const disabled = !u && !free;
      const label = locationName(p) + (u ? `，${name}，生命 ${u.hp}` :
        free ? '，部署' + ROLES[r.pick].name : '，空地');
      if (tile.disabled !== disabled) tile.disabled = disabled;
      if (tile.getAttribute('aria-label') !== label) tile.setAttribute('aria-label', label);
    });
  }

  function hud() {
    const r = run();
    const h = hero();
    const remaining = r.foes.filter(e => e.hp).length;
    const phase = r.phase;
    const title = { setup: '布阵', return: '归阵' }[phase];
    const stage = r.level > 1 ? r.level + '重 · ' : '';
    $('waveLabel').textContent = (title ? title + ' · ' : stage) + `第 ${r.wave} / 3 波`;
    const part = r.foes.length ? 1 - remaining / r.foes.length : 1;
    $('progress').style.width = ((r.wave - 1 + part) * 100 / 3) + '%';
    $('count').textContent = r.qi;
    $('qi').classList.toggle('ready', r.crew.some(u => canPromote(r, u)));
    $('ward').setAttribute('aria-label', '镇妖碑耐久 ' + r.ward + '，上限 3');
    [...$('ward').children].forEach((shield, i) => shield.classList.toggle('empty', i >= r.ward));
    $('speed').textContent = data.speed + '×';
    cards.forEach(({ card, up }, id) => {
      const u = r.crew[id];
      const ready = canPromote(r, u);
      card.classList.toggle('fallen', !u.hp);
      card.setAttribute('aria-pressed', String(h.id === id));
      if (ready && up.dataset.rank !== String(u.rank)) {
        up.dataset.rank = u.rank;
        up.innerHTML = '附灵' + gem + price(u);
        up.setAttribute('aria-label', `为${ROLES[id].name}附灵，消耗 ${price(u)} 灵气，领悟${ROLES[id].skills[u.rank + 1][0]}`);
      }
      if (!ready && document.activeElement === up) card.focus({ preventScroll: true });
      up.hidden = !ready;
      card.querySelector('small').textContent = u.hp ? REALMS[u.rank] : '倒下';
      card.setAttribute('aria-label', `${ROLES[id].name}，${REALMS[u.rank]}，生命 ${u.hp}${ready ? '，可附灵' : ''}`);
    });
    const role = ROLES[h.id];
    const can = canPromote(r, h);
    const cost = price(h);
    const action = !h.hp ? '倒下' : Number.isFinite(cost) ? '附灵' : '圆满';
    const name = Number.isFinite(cost) && h.hp ? action + gem + cost : action;
    if (detail.dataset.label !== name) {
      detail.querySelector('span').innerHTML = name;
      detail.dataset.label = name;
    }
    detail.setAttribute('aria-label', can ? role.name + '附灵，消耗 ' + cost + ' 灵气' :
      role.name + '，查看附灵条件');
    detail.classList.toggle('lit', can);
    command.disabled = !['setup', 'battle'].includes(phase);
    command.classList.toggle('lit', phase === 'setup');
    command.querySelector('span').textContent = {
      setup: '开战', battle: '敌情', return: '归阵中',
    }[phase] || '休整';
    updateTiles();
  }

  function select(id) {
    run().pick = id;
    if (incoming) incoming.pick = id;
    hud();
    scene.focus();
    sound.play([660], 0, .09);
    save();
  }

  function position(id, p) {
    if (!deploy(run(), id, p)) return;
    scene.sync(run());
    scene.glow(p);
    hud();
    sound.play([440, 659]);
    save();
  }

  // 点击可选中并落位，拖动才交换两个已占用的阵位。用命中的格子兼容竖持时的旋转。
  const tileAt = event => document.elementFromPoint(event.clientX, event.clientY)?.closest('#tiles button');
  $('tiles').addEventListener('pointerdown', e => {
    if (!e.isPrimary || run().phase !== 'setup') return;
    const tile = e.target.closest('button');
    const hit = scene.pickUnit(e);
    if (hit?.enemy) return;
    const h = hit || run().crew.find(u => u.p === Number(tile?.dataset.cell));
    if (!h) return;
    drag = { pointer: e.pointerId, id: h.id, x: e.clientX, y: e.clientY, moved: false };
    $('tiles').setPointerCapture(e.pointerId);
  });
  $('tiles').addEventListener('pointermove', e => {
    if (drag?.pointer !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
    if (drag.moved) {
      const p = Number(tileAt(e)?.dataset.cell);
      scene.target(col(p) < DEPLOY ? p : null);
    }
  });
  function release(e) {
    if (drag?.pointer !== e.pointerId) return;
    const { id, moved } = drag;
    drag = null;
    scene.target(null);
    if (e.type === 'pointercancel') return;
    ignoreClick = true;
    setTimeout(() => { ignoreClick = false; }, 100);
    if (moved) position(id, Number(tileAt(e)?.dataset.cell));
    else select(id);
  }
  $('tiles').addEventListener('pointerup', release);
  $('tiles').addEventListener('pointercancel', release);
  $('tiles').addEventListener('click', e => {
    if (ignoreClick && e.detail !== 0) return;
    const hit = e.detail && scene.pickUnit(e);
    if (hit) {
      if (hit.enemy) openPanel('scout');
      else select(hit.id);
      return;
    }
    const tile = e.target.closest('button');
    if (!tile) return;
    const p = Number(tile.dataset.cell);
    const u = run().crew.find(h => h.hp && h.p === p);
    if (u) select(u.id);
    else if (run().foes.some(f => f.p === p && f.hp)) openPanel('scout');
    else position(run().pick, p);
  });

  function commit(r, events) {
    incoming = null;
    data.run = r;
    if (events.some(e => e.type === 'breach')) {
      tell('妖兽闯关，镇妖碑受损');
      sound.play([120, 85]);
    } else if (events.some(e => e.kill)) {
      sound.play([116, 554, 830], .09);
    } else if (events.some(e => e.type === 'hit')) {
      sound.play([115], .03, .15);
    }
    if (r.phase === 'loot' && r.wave === 3) data.best = Math.max(data.best, r.level);
    hud();
    save();
    if (moving(r)) scene.cue(0, advance);
    else if (compulsory.includes(r.phase)) {
      sound.play(r.phase === 'loot' ? [440, 554, 659, 880] : [330, 277, 165]);
      openPanel(r.phase);
    }
  }

  function advance() {
    const r = run();
    if (!moving(r)) return;
    // 先排演这一拍。弹道飞行中切人、暂停、存档，读取的仍是命中前的状态。
    const next = {
      ...r, crew: r.crew.map(h => ({ ...h })), foes: r.foes.map(e => ({ ...e })), steps: r.steps.slice(),
    };
    const events = step(next);
    const duration = (r.phase === 'return' ? 370 : 650) / data.speed;
    const hit = events.some(e => e.type === 'hit' || e.type === 'breach');
    incoming = hit ? next : null;
    scene.sync(next, events, duration, hit ? () => commit(next, events) : null);
    if (!hit) commit(next, events);
  }

  function begin() {
    const r = run();
    if (r.phase !== 'setup') return;
    startWave(r);
    $('toast').hidden = true;
    sound.play([165, 220, 330]);
    hud();
    save();
    scene.cue(210, advance);
  }

  function showHero() {
    const r = run();
    if (!moving(r)) return openPanel('hero');
    if (r.phase === 'return') return tell('归阵中 · 灵气保留至下一波');
    const h = hero();
    const role = ROLES[h.id];
    if (!h.hp) return tell(role.name + '本波已倒下');
    const next = role.skills[h.rank + 1];
    if (!next) return tell(role.name + ' · 已达大乘');
    const need = price(h) - r.qi;
    const hint = need > 0 ? '还需 ' + need + ' 灵气' : '点附灵领悟';
    tell(`${role.name} · ${next[0]}　${hint}`);
  }

  function empower(id = run().pick) {
    const r = run();
    if (!upgrade(r, incoming, id)) return;
    const h = r.crew[id];
    const role = ROLES[id];
    scene.glow(h.p, id);
    scene.focus();
    tell(`${role.name} · ${REALMS[h.rank]}　领悟${role.skills[h.rank][0]}`);
    hud();
    sound.play([523, 659, 784, 1047], .085, .42);
    save();
  }

  const nameOf = item => RELICS[item.id][0];
  const effectOf = item => RELICS[item.id][3](item.n);
  function lineup() {
    return '<div class="picks">' + ROLES.map((role, i) =>
      `<button class="pick" type="button" data-do="owner" data-i="${i}" aria-pressed="${owner === i}">${face(i)}${role.name}</button>`).join('') + '</div>';
  }
  function itemButton(item, i, action, selected = false) {
    return `<button type="button" class="offer" ${action ? 'data-do="' + action + '"' : 'disabled'} data-i="${i}" data-quality="${item.quality}"
      aria-pressed="${selected}">${relic(item.id)}<em>${QUALITIES[item.quality]}</em>
      <b>${nameOf(item)}</b><small>${effectOf(item)}</small></button>`;
  }
  function owned(items, showEffect = false) {
    return '<div class="owned">' + items.map(item =>
      `<span data-quality="${item.quality}">${relic(item.id)}${nameOf(item)}${showEffect ? '<small>' + effectOf(item) + '</small>' : ''}</span>`).join('') + '</div>';
  }

  function content(kind) {
    const r = run();
    const h = hero();
    const role = ROLES[h.id];
    const info = stats(r, h);
    const fateNames = r.fates.map(i => FATES[i][0]).join('、');
    switch (kind) {
      case 'loot':
        return [`第 ${r.wave} 波告捷 · 择宝`, lineup() +
          `<p>为<strong>${ROLES[owner].name}</strong>选一件法宝，立即装备</p>
           <div class="offers">${r.drops.map((item, i) => itemButton(item, i, 'get')).join('')}</div>`];
      case 'won':
        return [`第 ${r.level} 重 · 守关成功`,
          `<p>斩妖 <strong>${r.kills}</strong>　镇妖碑 <strong>${r.ward} / 3</strong>　最高纪录 <strong>${data.best} 重</strong></p>
           ${owned(r.booty.slice(-3))}
           <p>携宝回山可收存本局的 ${r.booty.length} 件法宝。深入下一重可悟道并修复一层镇妖碑。</p>
           <p class="note">深入后若失守，本局尚未入藏的法宝将遗失。</p>` +
          buttons(btn('bank', '携宝回山', true), btn('deeper', '深入下一重'))];
      case 'lost':
        return ['镇妖碑破碎', `<p>守至第 ${r.level} 重第 ${r.wave} 波，共斩妖 ${r.kills} 只。</p>
          <p>未入藏的法宝散落山间，藏珍阁中的法宝仍可使用。</p>` + buttons(btn('reset', '重整旗鼓', true))];
      case 'fate':
        return ['登峰悟道', '<p>选择一种全队机缘，本局持续生效。</p><div class="offers">' +
          r.choices.map((key, i) => {
            const [name, , text, artId] = FATES[key];
            return `<button type="button" class="offer" data-do="bless" data-i="${i}">${relic(artId)}<b>${name}</b><small>${text}</small></button>`;
          }).join('') + '</div>'];
      case 'menu':
        return ['山海镇妖录', `<p>昆仑山门 · 第 ${r.level} 重　斩妖 ${r.kills}　最高通关 ${data.best} 重</p>` +
          (fateNames ? `<p class="note">已悟道　${fateNames}</p>` : '') +
          buttons(btn('close', moving(r) ? '继续战斗' : '返回战场', true), btn('hero', '英雄'), btn('help', '玩法'), btn('vault', '藏珍阁')) +
          buttons(btn('audio', data.sound ? '音效开' : '音效关'), btn('speed', '速度 ' + data.speed + '×'),
            document.fullscreenEnabled ? btn('screen', document.fullscreenElement ? '退出全屏' : '全屏') : '', btn('confirm', '重新开局')) +
          `<p class="note">${storageWarning ? '本机未能保存进度' : '进度与藏品保存在当前浏览器'}</p>`];
      case 'confirm':
        return ['重新开局', '<p>放弃本局境界和未入藏法宝，保留阵型和藏珍阁。</p>' +
          buttons(btn('menu', '返回'), btn('reset', '确定重开', true))];
      case 'hero':
        return [role.name + ' · ' + REALMS[h.rank], lineup() +
          `<div class="row"><span>生命 ${h.hp} / ${info.max}</span><span>攻击 ${info.power}</span>
          <span>攻距 ${info.reach} 格</span><span>减伤 ${info.guard}</span><span>暴击 ${info.crit}%</span></div>
          <div class="info"><h3>已习招式</h3><p>${role.skills.slice(0, h.rank + 1).map(([name, effect]) =>
            '<strong>' + name + '</strong>　' + effect).join('<br>')}</p></div>` +
          (role.skills[h.rank + 1] ? `<div class="info"><h3>${REALMS[h.rank + 1]} · ${role.skills[h.rank + 1][0]}</h3>
            <p>${role.skills[h.rank + 1][1]}，攻击 +3</p></div>` : '') +
          owned(h.gear, true) + buttons(
            canCarry(r) ? btn('vault', '藏珍阁') : '',
            canPromote(r, h) ? btn('upgrade', '附灵 · ' + price(h) + ' 灵气', true) :
              btn('close', !h.hp ? '本波倒下 · 返回' : r.phase === 'return' ? '归阵中 · 返回' :
                Number.isFinite(price(h)) ? '附灵需 ' + price(h) + ' 灵气 · 返回' : '已圆满 · 返回'))];
      case 'vault': {
        const ready = canCarry(r);
        const list = data.vault.map((it, i) =>
          itemButton(it, i, ready ? 'carry' : null, r.carry?.item.id === it.id)).join('');
        return [`藏珍阁 · ${data.vault.length} / ${RELICS.length}`,
          (ready ? lineup() : '') +
          (list ? `<p>${ready ? '点选一件法宝，交给' + ROLES[owner].name + '带入本局。开战前可更换。' : '每次新开局，可带一件藏品出战。'}</p>` :
            '<p>守过第三波后携宝回山，法宝就会收录在这里。</p>') +
          '<p class="note">同名法宝保留效果最强的一件。出战不会消耗藏品。</p>' +
          `<div class="offers shelf">${list}</div>` +
          buttons(ready && r.carry ? btn('unload', '卸下藏品') : '', btn('close', '返回战场', true))];
      }
      case 'scout': {
        const foes = r.foes.filter(e => e.hp);
        return ['山门敌情', `<p class="note">镇妖碑耐久 ${r.ward} / 3　普通妖兽闯关扣 1 点，妖王闯关扣 3 点</p>` +
          BEASTS.map((beast, i) => {
            const pack = foes.filter(e => e.kind === i);
            if (!pack.length) return '';
            return `<div class="info"><h3>${beast.name} × ${pack.length}　生命 ${pack[0].max}　攻击 ${pack[0].power}</h3><p>${beast.skill}</p></div>`;
          }).join('') + buttons(btn('close', '返回战场', true))];
      }
      case 'help':
        return ['守山要诀', [
          ['布阵迎敌', '战场四行八列。点英雄再点左四列空格，或拖动英雄互换阵位。浅金色标出攻距。英雄会逐格接敌，清场后归阵并回满生命。'],
          ['守住镇妖碑', '妖兽向左推进，接触英雄便停下交战。漏过一只损失一层护盾，妖王可直接破碑。守过三波即为通关。'],
          ['战中附灵', '每斩一妖，全队获得 1 点灵气。点头像上方的「附灵」即可突破，战斗照常进行。右下莲花可给选中的英雄附灵。灵气可以留到下一波。'],
          ['查看招式', '战斗中再点选中的头像，可查看下一招和所需灵气。布阵时再点头像，或从暂停菜单进入「英雄」，可查阅完整招式和装备。'],
          ['择宝与悟道', '每波选一件法宝交给指定英雄。每重通关可携宝回山，或继续悟道挑战。下一局开战前可从藏珍阁带走一件藏品。'],
        ].map(([name, text]) => `<div class="info"><h3>${name}</h3><p>${text}</p></div>`).join('') +
          buttons(btn('vault', '藏珍阁'), btn('close', '返回战场', true))];
    }
  }

  function openPanel(kind, retain = false) {
    if (!retain) owner = run().pick;
    page = kind;
    scene.freeze(true);
    const [title, html] = content(kind);
    $('panelTitle').textContent = title;
    $('content').innerHTML = html;
    panel.querySelector('.close').hidden = compulsory.includes(kind);
    if (!panel.open) panel.showModal();
    if (!retain) panel.scrollTop = 0;
  }
  function closePanel() {
    page = '';
    if (panel.open) panel.close();
    scene.freeze(false);
  }
  function changeSpeed() {
    data.speed = data.speed === 1 ? 2 : 1;
    hud();
    save();
    if (page === 'menu') openPanel('menu', true);
  }
  function transition(message) {
    const r = run();
    incoming = null;
    scene.cue(0, null);
    scene.sync(r);
    hud();
    save();
    closePanel();
    if (compulsory.includes(r.phase)) openPanel(r.phase);
    else if (message) tell(message);
  }

  panel.addEventListener('cancel', e => {
    e.preventDefault();
    if (!compulsory.includes(page)) closePanel();
  });
  panel.addEventListener('click', e => {
    const el = e.target.closest('[data-do]');
    if (!el) return;
    const i = Number(el.dataset.i);
    const r = run();
    switch (el.dataset.do) {
      case 'close': closePanel(); break;
      case 'menu': case 'hero': case 'help': case 'confirm': case 'vault': openPanel(el.dataset.do); break;
      case 'owner':
        owner = i;
        if (page === 'hero') select(i);
        openPanel(page, true);
        panel.querySelector('[data-do="owner"][aria-pressed="true"]')?.focus({ preventScroll: true });
        break;
      case 'upgrade':
        closePanel();
        empower();
        break;
      case 'get': {
        const item = r.drops[i];
        if (!item) return;
        r.pick = owner;
        claim(r, i);
        sound.play([523, 659, 784]);
        transition(ROLES[owner].name + ' 获得 ' + nameOf(item));
        scene.glow(hero().p);
        break;
      }
      case 'bank':
        bank(data);
        transition('法宝已入藏 · 本局可携一件出战');
        openPanel('vault');
        break;
      case 'deeper':
        r.choices = chances();
        r.phase = 'fate';
        save();
        openPanel('fate');
        break;
      case 'bless': {
        const key = r.choices[i];
        descend(r, i);
        transition(`第 ${r.level} 重 · 领悟${FATES[key][0]}`);
        break;
      }
      case 'reset':
        data.run = newRun(r.crew.map(u => u.home));
        transition('阵型已保留');
        break;
      case 'carry': case 'unload':
        r.pick = owner;
        carry(r, data.vault[i]);
        transition(r.carry ? ROLES[owner].name + ' 携带 ' + nameOf(r.carry.item) : '已卸下藏品');
        break;
      case 'audio':
        data.sound = !data.sound;
        sound.wake();
        sound.play([523, 784]);
        save();
        openPanel('menu', true);
        break;
      case 'speed': changeSpeed(); break;
      case 'screen': {
        closePanel();
        const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        request.catch(() => tell('当前浏览器不支持全屏'));
        break;
      }
    }
  });

  $('menu').addEventListener('click', () => openPanel('menu'));
  $('speed').addEventListener('click', changeSpeed);
  $('title').addEventListener('click', () => openPanel('help'));
  $('compass').addEventListener('click', () => openPanel('help'));
  $('ward').addEventListener('click', () => openPanel('scout'));
  $('wave').addEventListener('click', () => openPanel('scout'));
  $('qi').addEventListener('click', showHero);
  detail.addEventListener('click', () => {
    if (canPromote(run(), hero())) empower();
    else showHero();
  });
  command.addEventListener('click', () => {
    if (run().phase === 'battle') openPanel('scout');
    else begin();
  });
  document.addEventListener('pointerdown', sound.wake, { passive: true });
  document.addEventListener('keydown', e => {
    if (panel.open || e.repeat) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      openPanel('menu');
    } else if (/^[1-4]$/.test(e.key)) {
      select(Number(e.key) - 1);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !panel.open && moving(run())) openPanel('menu');
  });
  window.addEventListener('pagehide', save);
  scene.sync(run());
  hud();
  $('loading').hidden = true;
  if (compulsory.includes(run().phase)) openPanel(run().phase);
  else if (moving(run())) {
    scene.cue(320, advance);
    openPanel('menu');
  } else if (run().phase === 'setup') {
    tell('左四列布阵 · 拖动可换位', 2600);
  }
}

loadArt().then(createGame).catch(() => {
  $('loading').innerHTML = '<strong>山门尚未开启</strong><button type="button" class="gold">重新加载</button>';
  $('loading').querySelector('button').onclick = () => location.reload();
});
