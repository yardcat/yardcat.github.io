import {
  act, activeRegion, BALANCE, BIRTH, BOOKS, bookPower, breakthrough, COST, dateLabel, enemy, FATES, FRIENDS, friendStage,
  goal, GOODS, isChallenge, isMember, jobs, LEVELS, moveError, moveInfo, newGame, PATHS, PLACES, practiceBattle, rank, recordResult,
  readSave, REALMS, REGIONS, REGION_IDS, SEALS, sect, sellPrice, SLOTS, stats, STORIES, travelCost,
} from './rules.mjs?v=3.3.0';
import { defense, landscape, point, routeTo, tieName, warError, whereabouts } from './world.mjs?v=3.2.0';
import { createArena } from './arena.js?v=1.0.0';
import { createWorldView } from './world-view.js?v=3.3.0';

// 配置接口只由 newbee/start.mjs 在本机根目录提供。公开的 /newbee/ 直接使用内置规则。
const local = ['127.0.0.1', 'localhost'].includes(location.hostname) && ['/', '/index.html'].includes(location.pathname);
const previewGame = local && new URLSearchParams(location.search).get('preview') === '1';
let configMessage = '';
let sessionOnly = previewGame;
if (local) {
  try {
    // 管理页嵌入的预览只读取本标签页的草稿，关闭后由管理页清理。
    const draft = previewGame && window.parent !== window && sessionStorage.getItem('newbee:preview');
    let config;
    if (draft) config = JSON.parse(draft);
    else {
      const response = await fetch('/api/config', { cache: 'no-store' });
      if (response.ok) config = (await response.json()).config;
      else if (response.status !== 404) throw new Error('配置不可用');
    }
    if (config) {
      const { applyConfig } = await import('./config.mjs?v=3.3.0');
      applyConfig(config);
      configMessage = draft ? '已载入草稿' : '已载入本地配置';
    }
  } catch {
    configMessage = '本地配置读取失败，使用内置规则';
  }
}

const $ = selector => document.querySelector(selector);
const map = $('#map');
const hero = $('#hero');
const partner = $('#partner');
const page = $('#page');
const sheet = $('#sheet');
// 新旧页面可能同时打开，分开保存，旧页面不能把新版进度覆盖掉。
const storageKey = 'newbee:taoxi:v3';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const locations = {
  bridge: [40, 83, 20], town: [30, 84, 17], sect: [24, 22, 12], cave: [75, 38, 14],
};
let saving = true;
let needsWorldSave = false;
let state = load();
let tab = 'world';
let noticeTimer;
let feedbackTimer;
let preview = '';
let choices = [];
let bookSlot = 'strike';

function load() {
  if (previewGame) return newGame();
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem('newbee:taoxi:v2') ??
      localStorage.getItem('newbee:taoxi:v1'));
    needsWorldSave = s?.version !== 3 || !s.world?.people;
    if (!s) return newGame();
    const restored = readSave(s);
    if (restored) {
      saving = true;
      return restored;
    }
  } catch {
    // 隐私模式下浏览器可能直接拒绝访问本地存储。
  }
  saving = false;
  // 例如调低了战斗中的敌人血量，旧局可能无法按新规则载入。先保留原档，避免被空白新局覆盖。
  if (local) sessionOnly = true;
  return newGame();
}

function save() {
  if (sessionOnly) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    saving = true;
  } catch {
    saving = false;
    notify('浏览器未能保存进度，关闭页面后可能丢失');
  }
}

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const icon = name => `<i class="icon ${name}" aria-hidden="true"></i>`;
const cast = name => `<i class="cast ${name}" aria-hidden="true"></i>`;
function button(cmd, label, art = '', id = '', tone = '') {
  const cost = COST[cmd] ? `<small>行动 −${COST[cmd]}</small>` : '';
  return `<button class="btn ${tone}" data-cmd="${cmd}" data-id="${id}">${art ? icon(art) : ''}${label}${cost}</button>`;
}
function stamp(label) {
  return `<span class="stamp">${label}</span>`;
}
function meter(node, value, max) {
  node.style.setProperty('--fill', `${Math.min(100, value / max * 100)}%`);
  node.textContent = `${value}/${max}`;
  node.setAttribute('aria-valuenow', String(value));
  node.setAttribute('aria-valuemax', String(max));
}

function notify(text) {
  if (sheet.open) {
    clearTimeout(feedbackTimer);
    $('#feedback').textContent = text;
    feedbackTimer = setTimeout(() => $('#feedback').textContent = '', 3300);
    return;
  }
  clearTimeout(noticeTimer);
  $('#notice').textContent = text;
  noticeTimer = setTimeout(() => $('#notice').textContent = '', text.length > 32 ? 4800 : 2800);
}

// 落脚点用地图的百分比，远处人物随景缩小。跨河时御剑越过水面。
function moveHero(point, fly) {
  const [x, y, width] = point;
  const old = fly && !reducedMotion.matches ? hero.getBoundingClientRect() : null;
  Object.assign(hero.style, { left: x + '%', top: y + '%', width: width + '%' });
  if (!old) return;
  const dest = hero.getBoundingClientRect();
  const dx = old.left - dest.left;
  const dy = old.bottom - dest.bottom;
  if (!dx && !dy) return;
  hero.animate([
    { translate: `${dx}px ${dy}px`, scale: old.width / dest.width },
    { translate: `${dx / 2}px ${dy / 2 - 38}px`, scale: 1.1 },
    { translate: '0px 0px', scale: 1 },
  ], { duration: 550, easing: 'ease-in-out' });
}

const realmView = createWorldView({ getState: () => state, button, icon, cast, stamp, esc, showSheet });

function selectedCell() {
  const s = state;
  if (s.fight || s.story !== null || s.pending.length) return null;
  if (!preview && s.place !== 'field') return null;
  return landscape(s)[preview === '' ? s.world.pos : Number(preview)];
}

function drawMap(fly) {
  const s = state;
  const battle = !!s.fight;
  const foe = battle ? enemy(s) : null;
  const region = REGIONS[s.place];
  const selected = selectedCell();
  const kind = foe?.art || region?.art || (isChallenge(s) ? 'cat' : '');
  map.dataset.place = s.place;
  map.classList.toggle('fighting', battle);
  map.classList.toggle('wilderness', !!region);
  map.classList.toggle('meeting', !!kind);
  map.setAttribute('aria-label', selected ? '天下图' : battle ? '斗法场' : region?.name || '桃溪谷地图');
  $('#atlas').hidden = !selected;
  if (selected) realmView.drawAtlas(selected.index);
  $('.locations').hidden = battle || !!region || !!selected || s.story !== null || !!s.pending.length;
  $('.map-tools').hidden = battle || !!selected || s.story !== null || !!s.pending.length;
  const { threat, mines, auction } = s.world;
  const danger = threat && isMember(s) && mines[threat.target].owner === 'cloud' && threat.power > defense(s, threat.target);
  $('#news-pin').textContent = danger ? '矿脉告急' : auction.month === s.month && auction.index < 3 ? '拍卖月报' : '月报';
  $('#news-pin').classList.toggle('alert', !!danger);
  $('#birth-pin').hidden = !!s.birth.length || !!region;
  $('#return').hidden = !region;
  $('#companion').hidden = !s.ally;
  $('#companion').innerHTML = s.ally ? cast(s.ally) + '同行' : '';
  $('.walkers').hidden = $('.locations').hidden;
  const position = battle || region || s.place === 'field' ? [34, 83, 23] : locations[s.place];
  moveHero(position, fly && !selected);
  partner.hidden = !kind;
  partner.firstElementChild.className = 'cast ' + kind;
  $('#enemy').hidden = !battle;
  $('#combat-tools').hidden = !battle;
  if (battle) {
    $('#enemy').innerHTML = `<strong>${foe.name}</strong><div class="meter" role="meter" aria-label="对手气血"></div>
      <button data-cmd="flee">撤退</button>`;
    meter($('#enemy .meter'), s.fight.hp, foe.hp);
    $('#timer').textContent = foe.hint || '回合制 · 点招式出手';
  }
  for (const pin of map.querySelectorAll('.pin')) {
    const here = pin.dataset.id === s.place;
    pin.hidden = here && s.place === 'bridge';
    pin.setAttribute('aria-current', here ? 'location' : 'false');
  }
}

function story(art, title, text, choices) {
  return `<article class="story ${art === 'swordsman' ? 'intro' : ''}"><div class="scene-copy">
      <div><h2>${stamp('奇遇')}<strong>${title}</strong></h2><p>${text}</p></div>${cast(art)}
    </div><div class="actions">${choices}</div></article>`;
}

const battleSlots = ['strike', 'skill', 'guard', 'ultimate', 'heal'];
function renderBattle() {
  const s = state;
  const foe = enemy(s);
  const bars = [1, 2, 3].map(n => `<i class="${s.fight.focus >= n ? 'charged' : ''}"></i>`).join('');
  const actions = battleSlots.map((slot, index) => {
    if (slot === 'heal') return button('heal', `用药<small>余 ${s.bag.pill}</small>`, 'pill');
    const move = moveInfo(s, slot);
    if (!move) return '';
    const error = moveError(s, slot);
    let hint = move.mp > 0 ? '回灵 ' + move.mp : move.mp ? '灵力 ' + move.mp : '耗剑势';
    if (slot === 'guard') hint = s.fight.rest ? '调息中' : move.immune ? '免伤' : '减伤';
    if (slot === 'ultimate' && s.fight.focus < 3) hint = `剑势 ${s.fight.focus}/3`;
    const label = `${move.name}<small>${hint}</small>`;
    const tone = error ? 'dim' : slot === 'guard' && foe.heavy ? 'gold' : slot === 'skill' || slot === 'ultimate' ? 'primary' : '';
    return button(slot, label, ['sword', 'scroll', 'boot', 'sun'][index], '', tone);
  }).join('');
  return `<article class="battle">
    <div class="duel-line">${stamp('交锋')}<b>第 ${s.fight.turn} 回合</b>
      <div class="charge" aria-label="剑势 ${s.fight.focus} 层">${bars}</div>
      <span class="${foe.heavy ? 'warning' : ''}">${foe.heavy ? '重击' : foe.move} · 伤害 ${foe.damage}</span></div>
    <div class="actions ${s.equipped.ultimate ? 'five' : ''}">${actions}</div></article>`;
}

function domainPage(id, viewing) {
  const s = state;
  const region = REGIONS[id];
  const surge = id === activeRegion(s);
  const foe = enemy({ ...s, fight: { kind: 'hunt', id, turn: 1 } });
  const done = s.hunted.includes(id);
  const travel = travelCost(s, id);
  const reward = [
    !s.auras.includes(id) && region.element + '灵气',
    !s.relics.includes(id) && region.treasure,
    !s.books[region.book] && `《${BOOKS[region.book].name}》`,
  ].filter(Boolean).join('、') || '修为、灵石和心得';
  const detail = done ? '本月已平定，下月守境兽再现。' : `${foe.name} · 气血 ${foe.hp}，击败可得${reward}。`;
  const leave = button('travel', s.place === id ? '留在此地' :
    `前往${region.name}<small>${travel ? '行动 −1' : '同行免费'}</small>`, 'boot', id, 'primary');
  const survey = s.auras.includes(id) ? button('explore', '寻奇遇', 'compass') : button('survey', '勘舆', 'compass');
  const actions = viewing ? button('books', '功法详情', 'scroll', BOOKS[region.book].slot) + leave :
    survey + (done ? button('atlas', '换一域', 'seal') : button('hunt', '讨伐', 'sword', '', 'primary')) + button('practice', '打坐', 'lotus');
  return `<article class="journey">
    <div class="place-title"><h2>${stamp(surge ? '灵潮' : '六域')}${region.name}</h2>
      ${button('materials', `灵气 ${s.auras.length}/6 · 奇珍 ${s.relics.length}/6 ›`)}</div>
    <p>${detail}${surge ? ' 灵潮中打坐多得五成修为。' : ''}</p>
    <div class="actions">${actions}</div></article>`;
}
function locationActions() {
  const s = state;
  const gather = button('gather', '采药', 'herb');
  const explore = button('explore', '寻奇遇', 'compass');
  switch (s.place) {
    case 'town':
      return button('shop', '集市', 'bag') + button('auction', '拍卖行', 'stones', '', 'primary') + gather;
    case 'sect':
      return (s.seals.includes('sect')
        ? button('sect', '宗务', 'scroll', '', 'primary')
        : button('teacher', '拜师', 'scroll', '', 'primary')) + gather + explore;
    case 'cave':
      return button('bat', '除蝠', 'sword', '', s.seals.includes('cave') ? '' : 'primary') +
        button('dragon', '战青麟', 'seal', '', s.seals.includes('cave') ? 'primary' : '') + explore;
    default:
      return button('fish', '垂钓', 'fish') + button('explore', '寻奇遇', 'compass', '', 'primary');
  }
}

function world() {
  const s = state;
  if (s.fight) return renderBattle();
  if (s.story !== null) {
    const event = STORIES[s.story];
    return story(event.art, event.title, event.text, event.choices.map(([choice, effects], i) => {
      const cost = effects.hp || effects.mp;
      const hint = cost < 0 ? `<small>${effects.hp ? '气血' : '灵力'} ${cost}</small>` : '';
      return button('choose', choice + hint, '', i, i ? '' : 'primary');
    }).join(''));
  }
  const selected = selectedCell();
  if (selected) {
    const details = selected.kind === 'portal' ? domainPage(selected.region, true) : realmView.cellPage(selected.index);
    return realmView.atCell(selected.index) + details;
  }
  if (REGIONS[s.place]) return domainPage(s.place, false);
  if (isChallenge(s)) {
    return story('swordsman', '桥头论剑', '“想过桥？先接喵一剑！”',
      button('duel', '接招', 'sword', '', 'primary') + button('offer', '递上鱼干', 'fish'));
  }
  return `<article class="journey">
    <div class="place-title"><h2>${stamp('游历')}${PLACES[s.place]}</h2>
      ${s.place === 'town' ? button('explore', '寻奇遇') : ''}
      ${button('quest', `三印 ${s.seals.length}/3 ›`, 'seal')}</div>
    <p>${goal(s)}</p>
    <div class="actions">${locationActions()}</div>
  </article>`;
}

function train() {
  const s = state;
  const p = stats(s);
  const next = REALMS[s.stage + 1];
  const materials = p.major ? `灵气 ${s.auras.length}/6 · 奇珍 ${s.relics.length} 种` : `灵草 ${s.bag.herb} 株`;
  const detail = next ? `下境 · ${next}　${materials}<br>凝露丹 ${s.bag.dew}/1 · 灵石 ${s.stones}/${p.cost} · 打坐 +${p.practice}` : '登仙圆满。故人犹在，随时可以重游桃溪。';
  return `<article class="cultivation">
    <div class="place-title"><h2>${icon('lotus')}${REALMS[s.stage]}</h2>
      ${button('books', '功法 ›', 'scroll')}</div>
    <div class="xp-line"><div class="progress"><i style="width:${next ? Math.min(100, s.xp / p.target * 100) : 100}%"></i></div>
      <b>${next ? `修为 ${s.xp}/${p.target}` : '修为圆满'}</b></div>
    <p>${detail}</p>
    <div class="actions">
      ${button('practice', '打坐', 'lotus')}
      ${button('brew', '炼丹<small>灵草 −2</small>', 'dew')}
      ${next ? button(p.major ? 'paths' : 'advance', p.major ? '破境' : '突破', 'seal', '', 'primary') : button('profile', '道途', 'seal')}
    </div></article>`;
}

function bag() {
  const s = state;
  return `<div class="friend-heading"><b>遗府古玉 ×${s.world.jade}</b>
    ${button('auction', s.world.auction.consignment ? '查看寄拍 ›' : '前往寄拍 ›', 'stones')}</div>
    <div class="inventory">${Object.entries(GOODS).map(([key, item]) =>
    `<button data-cmd="item" data-id="${key}">${icon(key)}<b>${item.name}</b><span>×${s.bag[key]}</span></button>`
  ).join('')}</div><div class="actions">
    ${button('heal', '服回春散', 'pill', '', 'primary')}
    ${button('materials', '寻材录', 'seal')}
    ${button('market', '集市', 'bag')}</div>`;
}

function friends() {
  return `<div class="friend-heading"><b>${state.world.sworn ? '金兰 · ' + FRIENDS[state.world.sworn].name : '桃溪道友'}</b>
    ${button('network', '人物关系 ›', 'friends')}</div>
    <div class="friends-grid">${Object.entries(FRIENDS).map(([key, npc]) =>
    `<button data-cmd="friend" data-id="${key}">${cast(key)}<span><b>${npc.name}</b>
       <small>${whereabouts(state, key).area} · ${state.ally === key ? '同行' : tieName(state.favor[key])}</small></span></button>`
  ).join('')}</div>`;
}

const views = { world, train, bag, friends };

function fatePage() {
  return `<article class="journey"><div class="place-title"><h2>${stamp('破境')}${REALMS[state.stage]}</h2></div>
    <p>天机初现，从三道气运中择一。选定后终身相随。</p>
    ${button('fates', '逆天改命', 'seal', '', 'primary')}</article>`;
}

function render(fly = false) {
  const s = state;
  const p = stats(s);
  const locked = !!s.fight || s.story !== null || !!s.pending.length;
  $('#realm').textContent = REALMS[s.stage];
  meter($('#health'), s.hp, p.hp);
  meter($('#mana'), s.mp, p.mp);
  $('#stones').textContent = s.stones;
  $('#month').textContent = dateLabel(s.month);
  $('#ap').textContent = `${s.ap}/30`;
  $('#next').disabled = locked;
  $('#next').classList.toggle('urgent', s.ap < 3);
  drawMap(fly);
  for (const el of document.querySelectorAll('.tabs button')) {
    el.setAttribute('aria-pressed', String(tab === el.dataset.id));
    el.disabled = locked && el.dataset.id !== 'world';
    el.classList.toggle('alert', el.dataset.id === 'train' && p.target > 0 && s.xp >= p.target && !s.fight);
  }
  const focused = page.contains(document.activeElement) ? document.activeElement.dataset : null;
  page.innerHTML = s.pending.length ? fatePage() : views[tab]();
  if (focused) {
    const replacement = [...page.querySelectorAll('button')].find(el =>
      el.dataset.cmd === focused.cmd && el.dataset.id === focused.id);
    replacement?.focus({ preventScroll: true });
  }
  page.scrollTop = 0;
}

function showSheet(title, body) {
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = body;
  $('#sheet-body').scrollTop = 0;
  $('#feedback').textContent = '';
  if (!sheet.open) sheet.showModal();
}

function showShop() {
  const top = sheet.open && $('#sheet-title').textContent === '桃溪集市' ? $('#sheet-body').scrollTop : 0;
  showSheet('桃溪集市', `<p class="balance">${icon('stones')} 灵石 ${state.stones}</p>
    ${Object.entries(GOODS).map(([key, item]) => `<div class="product">
    ${icon(key)}<div><b>${item.name} ×${state.bag[key]}</b><small>${item.use}</small></div>
    ${key !== 'sword' && state.bag[key] ? button('sell', '卖 ' + sellPrice(key), '', key) : ''}
    ${key === 'sword' && state.bag.sword ? '<b>已佩戴</b>' : button('buy', '买 ' + item.price, '', key, 'primary')}
    </div>`).join('')}`);
  $('#sheet-body').scrollTop = top;
}

function quest() {
  showSheet('桃溪三印', `<p>${goal(state)}</p>
    ${Object.entries(SEALS).map(([place, [name, hint]]) =>
      `<div class="task">${icon('seal')}<div><b>${name}${state.seals.includes(place) ? ' · 已获得' : ''}</b>
        <small>${hint}</small></div>${button('travel', PLACES[place], '', place)}</div>`
    ).join('')}
    <p>三印齐聚，筑基后可在灵竹洞挑战青麟。已守护桃溪 ${state.wins} 次。</p>`);
}

function showBirth() {
  const taken = choices.length;
  showSheet('先天气运 · 六选三', `<p>选三种与你相伴的气运，定下后这次游历中无法更改。</p>
    <div class="birth-grid">${Object.entries(BIRTH).map(([id, [name, desc]]) =>
      `<button data-cmd="trait" data-id="${id}" aria-pressed="${choices.includes(id)}">
        <b>${name}</b><small>${desc}</small></button>`).join('')}</div>
    ${button('birth', `定下气运（${taken}/3）`, 'seal', choices.join(','), taken === 3 ? 'primary' : '')}`);
}

function showFates() {
  const s = state;
  const path = PATHS[s.paths.at(-1)];
  showSheet('逆天改命', `<p>${path.name}破境，修至${REALMS[s.stage]}。择一气运，余下两道将随风散去。</p>
    ${s.pending.map(id => `<button class="fate" data-cmd="fate" data-id="${id}">${icon('seal')}
      <span><b>${FATES[id][0]}</b><small>${FATES[id][1]}</small></span>›</button>`).join('')}`);
}

function showPaths() {
  const s = state;
  const p = stats(s);
  const key = p.trial?.source;
  const source = REGIONS[key];
  showSheet(`破境 · ${LEVELS[rank(s) + 1]}`, `<div class="summary">
    <p>修为 ${s.xp}/${p.target}　灵石 ${s.stones}/${p.cost}</p>
    <p>凝露丹 ${s.bag.dew}/1　灵气 ${s.auras.length} 种　奇珍 ${s.relics.length} 种</p></div>
    ${source ? `<div class="task"><div><b>劫灵 · ${p.trial.name}</b><small>${p.trial.hint}。落败不扣材料。</small>
        <small>${source.treasure}为必需品，计入奇珍总数${s.relics.includes(key) ? ' ✓' : ''}</small></div>${button('preview', source.name, '', key)}</div>` : ''}
    <small>${source ? '' : '筑基后可领悟神通「落星阵」。'}破境后本境灵气和奇珍全部炼化，每点道基永久增加 6 剑攻、40 气血。</small>
    ${Object.entries(PATHS).map(([id, path]) => {
      const { error } = breakthrough(s, id);
      return `<div class="task path"><div><b>${path.name} · ${path.quality ? `道基 +${path.quality}` : '普通道基'}</b>
        <small>${path.treasures} 种奇珍${path.aura ? `、${path.aura} 种灵气` : ''}</small>
        ${error ? `<small class="missing">${error}</small>` : ''}</div>
        ${button('advance', p.trial ? '渡劫' : '突破', '', id, error ? 'dim' : 'primary')}</div>`;
    }).join('')}
    <div class="actions">${button('materials', '寻材录', 'scroll')}${button('atlas', '前往六域', 'compass')}</div>`);
}

function showMaterials() {
  const s = state;
  showSheet('六域寻材录', `<p>本境已有 ${s.auras.length} 种灵气、${s.relics.length} 种奇珍。勘舆获得当地灵气和灵草，讨伐可同时取得灵气和奇珍。</p>
    <small>每种只收一次，跨大境界后重新收集。每月每域可讨伐成功一次。灵潮之地打坐多得五成修为，讨伐多得灵石和心得。</small>
    ${REGION_IDS.map(id => {
      const area = REGIONS[id];
      return `<div class="task"><i class="element ${id}">${area.element}</i><div><b>${area.name}${id === activeRegion(s) ? ' · 灵潮' : ''}</b>
        <small>${area.element}灵气${s.auras.includes(id) ? ' ✓' : ''} · ${area.treasure}${s.relics.includes(id) ? ' ✓' : ''}</small></div>
        ${button('preview', '查看 ›', '', id)}</div>`;
    }).join('')}
    ${stats(s).major ? button('paths', '查看破境条件', 'seal') : button('tab', '前往修炼', 'lotus', 'train')}`);
}

function showSect() {
  const s = state;
  const office = sect(s);
  showSheet('栖云宗 · ' + office.name, `<div class="summary">
    <p>可用贡献 ${s.contribution}　累计 ${s.merit}${office.next ? '/' + office.next : ''}</p>
    <small>${office.next ? `再积 ${office.next - s.merit} 贡献晋升。` : '已晋至长老。'}月俸 ${office.stipend} 灵石，打坐修为 +${office.bonus}。</small></div>
    ${button('warPanel', '宗门战局 · 灵矿与山门', 'sword', '', 'primary')}
    <h3>本月宗务</h3>
    ${Object.entries(jobs(s)).map(([id, job]) => {
      const here = s.place === 'sect';
      const where = id === 'bats' ? 'cave' : id === 'beast' ? activeRegion(s) : 'sect';
      const go = where === 'sect' && here ? button('gather', '采药') :
        button(where === activeRegion(s) ? 'preview' : 'travel', '前往', '', where);
      const submit = here ? button('submit', '交付', '', id, 'primary') : button('travel', '回宗', '', 'sect');
      return `<div class="task"><div><b>${job.name}</b><small>${job.need} · 贡献 +${job.reward} · 灵石 +${job.reward * 2}</small></div>
        ${s.jobs.includes(id) ? '<small>已交付</small>' : job.ready ? submit : go}</div>`;
    }).join('')}
    <h3>藏经阁</h3>
    ${Object.entries(BOOKS).filter(([, book]) => book.price).map(([id, book]) =>
      `<div class="task"><div><b>${SLOTS[book.slot]} · ${book.name}</b><small>${bookDescription(id)}</small></div>
        ${s.books[id] ? button('books', '已习得', '', book.slot) : s.place !== 'sect' ? button('travel', '回宗', '', 'sect')
          : button('redeem', book.price + ' 贡献', '', id)}</div>`).join('')}`);
}

function bookDescription(id) {
  const book = BOOKS[id];
  const power = book.power ? `${Number(bookPower(state, id).toFixed(2))} 倍剑攻` : '';
  return [power, book.cost && '耗灵 ' + book.cost, book.recover && '回灵 ' + book.recover, book.effect].filter(Boolean).join(' · ');
}

function showBooks(slot) {
  const s = state;
  bookSlot = slot || bookSlot;
  showSheet('功法 · 心得 ' + s.insight, `<div class="slots">${Object.entries(SLOTS).map(([id, name]) =>
    `<button data-cmd="books" data-id="${id}" aria-pressed="${id === bookSlot}">${name}</button>`).join('')}</div>
    ${Object.entries(BOOKS).filter(([, book]) => book.slot === bookSlot).map(([id, book]) => {
      const level = s.books[id];
      const enabled = s.equipped[bookSlot] === id;
      const source = book.region ? `讨伐${PLACES[book.region]}的${REGIONS[book.region].foe}` : book.price ? '栖云宗藏经阁' : book.source;
      const trainable = bookSlot !== 'mind';
      const tag = level && trainable ? ` · ${level} 重` : '';
      const equip = enabled ? '<small class="equipped">已装备</small>' : button('equip', '装备', '', id, 'primary');
      const upgrade = trainable && level < 3 ? button('study', '参悟 ' + level * 3, '', id) : '';
      const teacher = Object.keys(FRIENDS).filter(key => s.world.people[key].manuals.includes(id))
        .sort((a, b) => s.favor[b] - s.favor[a])[0];
      const visit = book.region ? button('preview', '查看', '', book.region) : teacher ? button('friend', '请教', '', teacher) :
        book.source === '桃溪镇拍卖会' ? button('auction', '拍卖行') : '';
      return `<div class="task"><div><b>${book.name}${tag}</b><small>${bookDescription(id)}</small>
        ${!level ? `<small>${source}</small>` : ''}</div>${level ? equip + upgrade : visit}</div>`;
    }).join('')}
    <small>每类装备一本，神通筑基后可用。与道友论道、切磋或讨伐守境兽可得心得。参悟主动招式每重增加基础伤害的两成，最高三重。心法常驻生效。</small>`);
}

function showProfile() {
  const s = state;
  const p = stats(s);
  const talents = [...s.birth.map(id => BIRTH[id]), ...s.fates.map(id => FATES[id])];
  const equipped = Object.entries(SLOTS).map(([slot, name]) => {
    const book = BOOKS[s.equipped[slot]];
    const move = book && slot !== 'mind' ? moveInfo(s, slot) : null;
    return `<button data-cmd="books" data-id="${slot}"><small>${name}</small>${book?.name || '未领悟'}
      <small>${move ? '伤害 ' + move.damage : '查看 ›'}</small></button>`;
  }).join('');
  showSheet('沙沙 · ' + REALMS[s.stage], `<div class="detail">${cast('girl')}
    <p>剑攻 ${p.attack} · ${s.bag.sword ? '青锋剑' : '木剑'}<br>道基 ${p.root} · 心得 ${s.insight}<br>${isMember(s) ? '栖云宗 · ' + sect(s).name : '桃溪散修'}</p></div>
    <div class="loadout">${equipped}</div>
    <div class="actions">${button('books', '参悟功法', 'scroll')}${button('tab', '修炼', 'lotus', 'train', 'primary')}</div>
    <h3>修行之路</h3>
    <div class="road">${LEVELS.map((name, i) =>
      `<span class="${i === rank(s) ? 'current' : i < rank(s) ? 'past' : ''}">${name}<small>${i === 0 ? '起点' : PATHS[s.paths[i - 1]]?.name || '未至'}</small></span>`).join('')}</div>
    <h3>先天与后天气运</h3>
    ${!s.birth.length ? button('birthPanel', '选择先天气运', 'seal', '', 'primary') : ''}
    ${talents.map(([name, desc]) => `<div class="task">${icon('seal')}<div><b>${name}</b><small>${desc}</small></div></div>`).join('')}`);
}

function showFriend(id) {
  const s = state;
  const npc = FRIENDS[id];
  const { place, name, index, here, area } = whereabouts(s, id);
  const person = s.world.people[id];
  const done = s.favor[id] >= 3;
  const talk = s.discussed.includes(id) ? '<span>已论道</span>' : button('discuss', '论道', 'scroll', id);
  const spar = s.sparred.includes(id) ? '<span>已切磋</span>' : button('spar', '切磋', 'sword', id);
  const cost = place === 'field' ? routeTo(s, index).cost : travelCost(s, place);
  const visit = here ? `<div class="actions visit">${talk}${spar}</div>` :
    button('visit', '去' + name + '拜访' + (cost ? ' · 行动 −' + cost : ''), 'compass', id, 'primary');
  const stage = friendStage(s, id);
  const ally = s.ally === id;
  const sworn = s.world.sworn === id;
  showSheet(`${npc.name} · ${sworn ? '金兰' : tieName(s.favor[id])} ${s.favor[id]}`, `<div class="detail">
    ${cast(id)}<p>“${npc.quote}”</p></div>
    <p>${REALMS[stage]} · ${ally ? '本月同行' : stage === REALMS.length - 1 ? '修为圆满' : '每 ' + npc.pace + ' 个月进一阶'}<br>知己之礼 · ${npc.boon}</p>
    <div class="where"><span>${area}${place === 'field' ? ' · ' + name : ''}　${person.stones} 灵石</span>
      ${button('cell', '定位', 'compass', index)}</div>
    <small>切磋胜利可获好感和心得。好感达到 1 后可以论道，交情越深，心得越多。</small>
    ${visit}
    <div class="actions">${button('network', '查看关系', 'friends', id)}
      ${sworn || (done && !s.world.sworn) ? button('pact', sworn ? '解除金兰契' : '义结金兰', 'seal', id) : ''}</div>
    <p>同行至月底 · ${npc.assist}</p>
    ${done && !s.ally && here ? button('invite', '邀约同行', 'friends', id, 'primary') : ''}
    ${done || s.gifted[id] ? '' : button('gift', '赠送' + GOODS[npc.gift].name + `（有 ${s.bag[npc.gift]}）`, npc.gift, id)}
    ${person.manuals.length ? '<h3>拍得的秘籍</h3>' : ''}
    ${person.manuals.map(key => {
      const requirement = s.books[key] ? '已习得' : s.favor[id] < 2 ? '需好感 2' : !here ? '需当面请教' : '';
      return `<div class="task"><div>${BOOKS[key].name}<small>${key === 'gale' ? '对方切磋攻击 +15' : '对方切磋气血 +90'}</small>
        <small>${sworn ? '金兰相授免心得' : '请教需 4 心得'}</small></div>
        ${requirement ? '<small>' + requirement + '</small>' : button('apprentice', '请教', '', id + ':' + key, 'primary')}</div>`;
    }).join('')}`);
}

function showMenu() {
  const s = state;
  showSheet('沙沙问道', `<div class="menu-grid">
    ${!s.fight && !s.pending.length && s.story === null ? button('training', '自由试剑', 'sword', '', 'primary') : ''}
    ${button('news', '天下月报', 'scroll')}
    ${button('warPanel', '宗门战局', 'sword')}
    ${button('auction', '拍卖行', 'stones')}
    ${button('network', '人物关系', 'friends')}
    ${button('quest', '桃溪三印', 'seal')}
    ${button('profile', '人物气运', 'sword')}
    ${button('materials', '六域寻材', 'compass')}
    ${button('books', '功法参悟', 'scroll')}
    ${isMember(s) ? button('sect', '宗门事务', 'lotus') : button('travel', '拜访山门', 'lotus', 'sect')}
    ${button('log', '游历手记', 'scroll')}
    </div>
    <p>${goal(s)}</p>
    ${button('help', '玩法说明')}
    <div class="save-line"><small>v3.3.0 · ${sessionOnly ? '临时游历，不写入存档' : saving ? '自动存档在当前浏览器' : '未能读写本机存档'}</small>
    ${button('confirm', '重新开始')}</div>`);
}

function openPanel(cmd, id) {
  const s = state;
  switch (cmd) {
    case 'menu': return showMenu();
    case 'news': return realmView.news();
    case 'mapGuide': return realmView.guide();
    case 'warPanel': return realmView.warfare();
    case 'warConfirm': {
      const error = warError(s, id);
      return error ? notify(error) : realmView.warConfirm(id);
    }
    case 'auction': return realmView.auction();
    case 'lots': return realmView.chooseLot();
    case 'network': return realmView.network(id);
    case 'pact': return realmView.pact(id);
    case 'quest': return quest();
    case 'profile': return showProfile();
    case 'friend': return showFriend(id);
    case 'books': return showBooks(id);
    case 'paths': return showPaths();
    case 'materials': return showMaterials();
    case 'fates': return showFates();
    case 'sect': return showSect();
    case 'birthPanel':
      choices = [];
      return showBirth();
    case 'trait': {
      if (choices.includes(id)) choices = choices.filter(key => key !== id);
      else if (choices.length < 3) choices.push(id);
      else return notify('已选三种，点选中的气运可以取消');
      showBirth();
      $(`[data-cmd="trait"][data-id="${id}"]`).focus({ preventScroll: true });
      return;
    }
    case 'log':
      return showSheet('游历手记', s.log.map(line => `<p class="log">${esc(line)}</p>`).join(''));
    case 'help':
      return showSheet('玩法说明', `<p><b>起步</b>　先天气运六选三，点头像也能选。桥头接招或送鱼，栖云宗拜师，灵竹洞除蝠。集齐三印，筑基再战青麟。</p>
        <p><b>六域</b>　谷内往来免费，前往新的一域花 1 行动。点图上地名预览，勘舆取灵气，讨伐得奇珍和功法。灵潮每月移至下一域。</p>
        <p><b>天下图</b>　从传送阵出发，走入迷雾，找药园、灵矿和遗府。每格路线有行动消耗，点图例可查。搜寻每月刷新，遗府仅能通关一次。</p>
        <p><b>宗门战</b>　入宗后从战局定位灵矿，亲征或增兵。结交敌方掌门可在来袭时议和，双方停战三个月。每月结算矿权与分红，真传弟子可以攻山设分舵。</p>
        <p><b>拍卖与人情</b>　从月报查看当季拍品、战况与道友交情。跳价夺宝或出征可能结怨，赠礼、切磋、引荐可以改善关系。道友拍走秘籍后，可以在功法页找到持有者，登门请教。</p>
        <p><b>修行</b>　打坐积修为，两株灵草炼一枚凝露丹。由后期迈入下个大境界须选破境之道，结晶起还要渡劫。破境成功后从三道气运中挑选一道。</p>
        <p><b>自由斗法</b>　方向键、WASD 或摇杆移动，左键瞄准，右键移动，触屏可点地赶路。默认自动出剑，避开金色飞羽和红色预警。点暂停或按 Esc 可以切回合制。</p>
        <p><b>功法</b>　Q 绝技，空格身法，E 回春散。武技、绝技和身法积累剑势，筑基后攒满三层按 R 发动神通。地图上点「自由试剑」可以提前体验，不消耗行动和丹药。</p>
        <p><b>交游</b>　可远程赠礼，在同一地点可切磋、论道。三点好感结为知己，每月可邀一位同行，切磋时不助战。入宗后交宗务累积贡献，晋升增加月俸和打坐修为。</p>
        <p><b>过月</b>　恢复气血、灵力和行动，刷新宗务、道友行踪与讨伐。未交宗务和剩余行动不保留。进度仅存当前浏览器。</p>${button('quest', '查看三印', 'seal')}`);
    case 'confirm':
      if (previewGame) {
        return showSheet('重新预览？', `<p>只会重开当前预览局，原游戏存档不受影响。</p>
          <div class="actions">${button('close', '继续游历') }${button('reset', '重新预览', '', '', 'primary')}</div>`);
      }
      return showSheet('重新开始？', `<p>会清空这台设备上当前的桃溪游记，回到元年三月的桥头。此操作无法撤销。</p>
        <div class="actions">${button('close', '继续游历', '', '', 'primary')}${button('reset', '清空重来')}</div>`);
    case 'teacher':
      return showSheet('拜入栖云宗', `<div class="detail">${cast('master')}<p>“随我学一式松风剑诀，这枚流云印也交给你了。”</p></div>
        <p>拜师礼需灵草 ${BALANCE.joinHerbs} 株、灵石 ${BALANCE.joinStones}。行囊中有灵草 ${s.bag.herb} 株、灵石 ${s.stones}。</p>
        ${button('join', '行拜师礼', 'scroll', '', 'primary')}`);
    case 'item': {
      const item = GOODS[id];
      const choices = {
        pill: button('heal', '服用', 'pill'), dew: button('tab', '前往修炼', 'lotus', 'train'),
        herb: button('brew', '炼制凝露丹', 'dew'), fish: button('friend', '拜访橘大侠', 'fish', 'cat'),
        sword: button('profile', '查看剑攻', 'sword'),
      };
      return showSheet(item.name + ' ×' + s.bag[id], `<div class="detail">${icon(id)}<p>${item.use}。桃溪镇售价 ${item.price} 灵石。</p></div>${choices[id]}`);
    }
    case 'wallet':
      return showSheet('灵石 · ' + s.stones, `<p>卖出灵草、钓来的鱼干，或击退紫翼蝠都能获得灵石。桃溪镇集市可以买到丹药和青锋剑。</p>
        <div class="actions">${button('market', '前往集市', 'bag', '', 'primary')}${button('auction', '拍卖行', 'stones')}</div>`);
    case 'shop': return showShop();
    default: return false;
  }
}

function battleEffect(target, text) {
  const tag = document.createElement('strong');
  tag.className = 'damage';
  tag.textContent = text;
  target.append(tag);
  setTimeout(() => tag.remove(), 850);
}

const arena = createArena($('#arena'), { checkpoint: save, onExit: leaveArena });

function enterArena(training = false, paused = false, message = '') {
  if (training && (state.fight || state.pending.length || state.story !== null)) return notify('请先完成当前事件');
  if (!training && !state.fight) return;
  sheet.close();
  clearTimeout(noticeTimer);
  $('#notice').textContent = '';
  arena.start(training ? practiceBattle(state) : state, paused, message);
}

function leaveArena({ mode, result, practice, hits, time }) {
  if (practice) {
    if (!result) return;
    return showSheet('桃溪试剑', `<div class="detail">${cast('dragon')}<p>${esc(result.message)}</p></div>
      <p>用时 ${time.toFixed(1)} 秒，受击 ${hits} 次。试剑不计入游历进度。</p>
      <div class="actions">${button('close', '返回桃溪')}${button('training', '再战一次', 'sword', '', 'primary')}</div>`);
  }
  if (mode === 'flee') return execute('flee');
  if (result) recordResult(state, result);
  save();
  render();
  if (mode === 'turns') return;
  // 攻山破阵后沿用当前气血和灵力接战掌门，清除上一场的飞弹与判定。
  if (state.fight) return enterArena(false, false, result.message);
  finishResult(result, true, `<p>本场用时 ${time.toFixed(1)} 秒，受击 ${hits} 次。</p>`);
}

function handle(cmd, id) {
  if (cmd === 'close') return sheet.close();
  if (cmd === 'reset') {
    sessionOnly = previewGame;
    state = newGame();
    preview = '';
    tab = 'world';
    sheet.close();
    save();
    render();
    return;
  }
  if (cmd === 'training') return enterArena(true);
  if (cmd === 'arena') return enterArena();
  if (['tab', 'preview', 'cell', 'back', 'atlas'].includes(cmd)) {
    if (state.pending.length) return showFates();
    if (state.fight || state.story !== null) return notify('请先完成当前斗法或奇遇');
    if (cmd === 'back' && state.place === 'field') return execute('travel', 'bridge');
    tab = cmd === 'tab' ? id : 'world';
    preview = '';
    if (cmd === 'cell') preview = id;
    if (cmd === 'preview') preview = String(point(state, 'portal', id).index);
    if (cmd === 'atlas') preview = String(state.world.pos);
    sheet.close();
    render();
    if (preview) $(`.tile[data-id="${preview}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (openPanel(cmd, id) !== false) return;
  execute(cmd, id);
}

function execute(command, id) {
  const market = command === 'market' || command === 'toAuction';
  const cmd = market ? 'travel' : command;
  const before = state.place;
  const inBattle = !!state.fight;
  const result = act(state, cmd, market ? 'town' : id);
  if (result.error) return notify(result.error);
  if (['travel', 'visit', 'walk'].includes(cmd) || state.fight || state.pending.length) {
    tab = 'world';
    preview = '';
  }
  const reopen = {
    buy: showShop, sell: showShop, market: showShop, visit: () => showFriend(id),
    equip: () => showBooks(BOOKS[id].slot), study: () => showBooks(BOOKS[id].slot),
    submit: showSect, redeem: showSect, join: showSect, discuss: () => showFriend(id), gift: () => showFriend(id),
    toAuction: realmView.auction, bid: realmView.auction, jumpBid: realmView.auction, passLot: realmView.auction,
    consign: realmView.auction, reserve: realmView.auction, withdraw: realmView.auction, hammer: realmView.auction,
    introduce: () => realmView.network(id), mediate: () => realmView.network(id),
    swear: () => realmView.network(id), part: () => showFriend(id),
    apprentice: () => showFriend(id.split(':')[0]), parley: realmView.warfare,
  }[command];
  if (!reopen) sheet.close();
  clearTimeout(noticeTimer);
  $('#notice').textContent = '';
  save();
  render(before !== state.place);
  if (state.fight && !inBattle) return enterArena();
  if (reopen) reopen();
  finishResult(result, inBattle);
}

function finishResult(result, inBattle, recap = '') {
  if (state.pending.length) return showFates();
  if (result.war) return showSheet('捷报', `<p>${esc(result.message)}</p>${recap}
    <div class="actions">${button('warPanel', '查看战局', 'sword')}${button('network', '查看关系', 'friends')}</div>`);
  if (result.spoils) {
    const region = REGIONS[result.spoils];
    return showSheet('平定' + region.name, `<div class="detail">${cast(region.art)}<p>${esc(result.message)}</p></div>${recap}
      <div class="actions">${button('books', '查看功法', 'scroll', BOOKS[region.book].slot)}
      ${button('tab', '前往修炼', 'lotus', 'train', 'primary')}</div>`);
  }
  if (recap && !result.victory) {
    return showSheet(result.dealt ? '斗法得胜' : '斗法惜败', `<p>${esc(result.message)}</p>${recap}
      ${button('close', '继续游历', 'compass', '', 'primary')}`);
  }
  if (result.message && !result.victory && (!state.fight || inBattle)) notify(result.message);
  if (state.fight && inBattle && result.taken !== undefined) {
    if (result.dealt) battleEffect(partner, '−' + result.dealt);
    battleEffect(hero, result.taken ? '−' + result.taken : '闪避');
    if (!reducedMotion.matches) {
      hero.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(45%) rotate(10deg)' },
        { transform: 'translateX(0)' }], { duration: 300 });
      partner.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-35%)' },
        { transform: 'translateX(0)' }], { duration: 260, delay: 240 });
    }
  }
  if (result.victory) {
    showSheet('桃溪守山人', `<div class="detail">${cast('dragon')}<p>“这山谷，往后就托付给你和那只橘猫了。”</p></div>
      <p>${dateLabel(state.month)}，沙沙集齐三印，第 ${state.wins} 次守住桃溪。${esc(result.message)}</p>${recap}
      <p>可以继续突破境界，青麟下次会更强。</p>${button('close', '继续游历', 'compass', '', 'primary')}`);
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-cmd]');
  if (button) handle(button.dataset.cmd, button.dataset.id);
});
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return;
  const rect = sheet.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
});

// 同一游戏开在多个标签页时，避免旧页面下一步把更新过的进度写回去。
window.addEventListener('storage', event => {
  if (sessionOnly || event.key !== storageKey || !event.newValue) return;
  arena.close();
  preview = '';
  state = load();
  if (state.fight || state.story !== null || state.pending.length) tab = 'world';
  sheet.close();
  render();
  if (state.pending.length) showFates();
  notify('已同步另一个页面的进度');
});

// 新局在首次绘图前锁定种子，即使只看了地图就刷新，也能回到同一片山川。
if (saving && needsWorldSave) save();
render();
if (state.fight) enterArena(false, true);
if (state.pending.length) showFates();
if (!saving) notify(sessionOnly ? '旧档无法按当前规则读取，已保留原档。本局暂不保存。' : '没有读到有效存档，已在桥头重新启程');
else if (previewGame || configMessage) notify([configMessage, previewGame && '新局预览 · 不写入存档'].filter(Boolean).join(' · '));

