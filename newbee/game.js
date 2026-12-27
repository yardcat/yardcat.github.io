import {
  act, COST, dateLabel, enemy, FRIENDS, goal, GOODS, isChallenge, newGame, PLACES,
  REALMS, SEALS, stats, STORIES, validSave,
} from './rules.mjs?v=1.0.0';

const $ = selector => document.querySelector(selector);
const map = $('#map');
const hero = $('#hero');
const partner = $('#partner');
const page = $('#page');
const sheet = $('#sheet');
const storageKey = 'newbee:taoxi:v1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const locations = {
  bridge: [40, 83, 20], town: [30, 84, 17], sect: [24, 22, 12], cave: [75, 38, 14],
};
let saving = true;
let state = load();
let tab = 'world';
let noticeTimer;
let feedbackTimer;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey));
    if (!s) return newGame();
    if (validSave(s)) return s;
  } catch {
    // 隐私模式下浏览器可能直接拒绝访问本地存储。
  }
  saving = false;
  return newGame();
}

function save() {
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
  noticeTimer = setTimeout(() => $('#notice').textContent = '', 2800);
}

// 落脚点用地图的百分比，远处人物随景缩小。跨河时御剑越过水面。
function moveHero(point, fly) {
  const [x, y, width] = point;
  const old = hero.getBoundingClientRect();
  Object.assign(hero.style, { left: x + '%', top: y + '%', width: width + '%' });
  if (!fly || reducedMotion.matches) return;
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

function drawMap(fly) {
  const s = state;
  const battle = Boolean(s.fight);
  const challenge = isChallenge(s);
  const kind = s.fight?.kind || (challenge ? 'cat' : '');
  map.dataset.place = s.place;
  map.classList.toggle('fighting', battle);
  map.classList.toggle('meeting', !!kind);
  $('.walkers').hidden = battle;
  moveHero(battle ? [37, 83, 24] : locations[s.place], fly);
  partner.hidden = !kind;
  partner.firstElementChild.className = 'cast ' + kind;
  $('#enemy').hidden = !battle;
  if (battle) {
    const foe = enemy(s);
    $('#enemy').innerHTML = `<strong>${foe.name}</strong><div class="meter" role="meter" aria-label="对手气血"></div>
      <button data-cmd="flee">撤退</button>`;
    meter($('#enemy .meter'), s.fight.hp, foe.hp);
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

function renderBattle() {
  const s = state;
  const foe = enemy(s);
  const p = stats(s);
  return `<article class="battle">
    <div class="duel-line">${stamp('交锋')}<b>第 ${s.fight.turn} 回合</b>
      <span class="${foe.heavy ? 'warning' : ''}">${foe.heavy ? '重击' : foe.move} · 伤害 ${foe.damage}</span></div>
    <div class="actions">
      ${button('strike', '出剑<small>回灵 12</small>', 'sword')}
      ${button('skill', p.skill + '<small>灵力 −45</small>', 'scroll', '', 'primary')}
      ${button('guard', '格挡<small>回灵 45</small>', 'seal', '', foe.heavy ? 'gold' : '')}
      ${button('heal', `用药<small>余 ${s.bag.pill}</small>`, 'pill')}
    </div></article>`;
}

function locationActions() {
  const s = state;
  const gather = button('gather', '采药', 'herb');
  const explore = button('explore', '寻奇遇', 'compass');
  switch (s.place) {
    case 'town':
      return button('shop', '集市', 'bag', '', 'primary') + gather + explore;
    case 'sect':
      return (s.seals.includes('sect')
        ? button('tab', '修炼', 'lotus', 'train', 'primary')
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
  if (isChallenge(s)) {
    return story('swordsman', '桥头论剑', '“想过桥？先接喵一剑！”',
      button('duel', '接招', 'sword', '', 'primary') + button('offer', '递上鱼干', 'fish'));
  }
  return `<article class="journey">
    <div class="place-title"><h2>${stamp('游历')}${PLACES[s.place]}</h2>
      ${button('quest', `三印 ${s.seals.length}/3 ›`, 'seal')}</div>
    <p>${goal(s)}</p>
    <div class="actions">${locationActions()}</div>
  </article>`;
}

function train() {
  const s = state;
  const p = stats(s);
  const next = REALMS[s.stage + 1];
  return `<article class="cultivation">
    <div class="place-title"><h2>${icon('lotus')}${REALMS[s.stage]}</h2>
      <b>${next ? `修为 ${s.xp}/${p.target}` : '修为圆满'}</b></div>
    <div class="progress"><i style="width:${next ? Math.min(100, s.xp / p.target * 100) : 100}%"></i></div>
    <p>${next ? `突破至${next}需凝露丹 1 枚、灵石 ${p.cost}。现有凝露丹 ${s.bag.dew} 枚，灵草 ${s.bag.herb} 株。` : '元婴已成。桃溪谷中，仍有故友等你。'}</p>
    <div class="actions">
      ${button('practice', '打坐', 'lotus')}
      ${button('brew', '炼丹<small>灵草 −2</small>', 'dew')}
      ${next ? button('advance', '突破', 'scroll', '', 'primary') : button('profile', '功法', 'scroll')}
    </div></article>`;
}

function bag() {
  const s = state;
  return `<div class="inventory">${Object.entries(GOODS).map(([key, item]) =>
    `<button data-cmd="item" data-id="${key}">${icon(key)}<b>${item.name}</b><span>×${s.bag[key]}</span></button>`
  ).join('')}</div><div class="actions">
    ${button('heal', '服回春散', 'pill', '', 'primary')}
    ${button('market', '去集市', 'bag')}</div>`;
}

function friends() {
  return `<div class="friends-grid">${Object.entries(FRIENDS).map(([key, npc]) =>
    `<button data-cmd="friend" data-id="${key}">${cast(key)}<span><b>${npc.name}</b>
       <small>${state.favor[key] === 3 ? '已成知己' : `好感 ${state.favor[key]}/3`}</small></span></button>`
  ).join('')}</div>`;
}

const views = { world, train, bag, friends };

function render(fly = false) {
  const s = state;
  const p = stats(s);
  $('#realm').textContent = REALMS[s.stage];
  meter($('#health'), s.hp, p.hp);
  meter($('#mana'), s.mp, p.mp);
  $('#stones').textContent = s.stones;
  $('#month').textContent = dateLabel(s.month);
  $('#ap').textContent = `${s.ap}/30`;
  $('#next').disabled = !!s.fight || s.story !== null;
  $('#next').classList.toggle('urgent', s.ap < 3);
  drawMap(fly);
  for (const el of document.querySelectorAll('.tabs button')) {
    el.setAttribute('aria-pressed', String(tab === el.dataset.id));
    el.disabled = !!s.fight && el.dataset.id !== 'world';
    el.classList.toggle('alert', el.dataset.id === 'train' && p.target > 0 && s.xp >= p.target && !s.fight);
  }
  const focused = page.contains(document.activeElement) ? document.activeElement.dataset : null;
  page.innerHTML = views[tab]();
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
  const top = $('#sheet-body').scrollTop;
  showSheet('桃溪集市', `<p class="balance">${icon('stones')} 灵石 ${state.stones}</p>
    ${Object.entries(GOODS).map(([key, item]) => `<div class="product">
    ${icon(key)}<div><b>${item.name} ×${state.bag[key]}</b><small>${item.use}</small></div>
    ${key !== 'sword' && state.bag[key] ? button('sell', '卖 ' + Math.floor(item.price * 0.6), '', key) : ''}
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

function showMenu() {
  showSheet('沙沙问道', `<div class="menu-grid">
    ${button('quest', '桃溪三印', 'seal')}
    ${button('profile', '人物功法', 'sword')}
    ${button('log', '游历手记', 'scroll')}
    ${button('help', '玩法说明', 'compass')}
    </div>
    <p>${goal(state)}</p>
    <div class="save-line"><small>v1.0.0 · ${saving ? '自动存档在当前浏览器' : '未能读取本机存档'}</small>
    ${button('confirm', '重新开始')}</div>`);
}

function openPanel(cmd, id) {
  const s = state;
  const p = stats(s);
  switch (cmd) {
    case 'menu': return showMenu();
    case 'quest': return quest();
    case 'profile':
      return showSheet('沙沙 · ' + REALMS[s.stage], `<div class="detail">${cast('girl')}
        <p>剑攻 ${p.attack} · ${s.bag.sword ? '青锋剑' : '木剑'}<br>${p.skill} · ${p.skill === '松风剑诀' ? '2.4' : '2'} 倍剑攻<br>${p.target ? `修为 ${s.xp}/${p.target}` : '修为圆满'}</p></div>
        <p>普通出剑回复 12 灵力，剑诀消耗 45 灵力。格挡可减免约 87% 伤害，同时反击并回复 45 灵力。</p>
        <p>打坐一次获得 ${p.practice} 修为，回复 60 气血和 45 灵力。</p>
        ${button('tab', '前往修炼', 'lotus', 'train', 'primary')}`);
    case 'log':
      return showSheet('游历手记', s.log.map(line => `<p class="log">${esc(line)}</p>`).join(''));
    case 'help':
      return showSheet('玩法说明', `<p><b>寻三印</b>　点地图上的地名来往各处，赶路不消耗行动。点头像查看功法，菜单里可看三印线索。</p>
        <p><b>修行</b>　垂钓、采药和寻奇遇各花 3 点行动，打坐花 5 点。两株灵草炼一枚凝露丹。修为够了，带上丹药和灵石即可突破。</p>
        <p><b>斗法</b>　除蝠花 4 点行动，战青麟花 6 点。敌人重击前试试格挡。撤退不返还行动，惜败保留 1 点气血。</p>
        <p><b>结交</b>　每月可给每位道友送一次礼，三点好感结为知己。下个月会补满行动、气血与灵力，不累积剩余行动。</p>
        <p>进度只保存在当前浏览器。清除本网站数据会清空存档。</p>${button('quest', '查看三印', 'seal')}`);
    case 'confirm':
      return showSheet('重新开始？', `<p>会清空这台设备上当前的桃溪游记，回到元年三月的桥头。此操作无法撤销。</p>
        <div class="actions">${button('close', '继续游历', '', '', 'primary')}${button('reset', '清空重来')}</div>`);
    case 'teacher':
      return showSheet('拜入栖云宗', `<div class="detail">${cast('master')}<p>“随我学一式松风剑诀，这枚流云印也交给你了。”</p></div>
        <p>拜师礼需灵草 2 株、灵石 60。行囊中有灵草 ${s.bag.herb} 株、灵石 ${s.stones}。</p>
        ${button('join', '行拜师礼', 'scroll', '', 'primary')}`);
    case 'friend': {
      const npc = FRIENDS[id];
      const done = s.favor[id] >= 3;
      return showSheet(npc.name + (done ? ' · 知己' : ` · 好感 ${s.favor[id]}/3`), `<div class="detail">
        ${cast(id)}<p>“${npc.quote}”</p></div><p>结为知己后，${npc.boon}。</p>
        ${done || s.gifted[id] ? button('close', done ? '下次再聊' : '本月已送礼') :
          button('gift', '赠送' + GOODS[npc.gift].name + `（有 ${s.bag[npc.gift]}）`, npc.gift, id, 'primary')}`);
    }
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
        ${button('market', '前往集市', 'bag', '', 'primary')}`);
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

function handle(cmd, id) {
  if (cmd === 'close') return sheet.close();
  if (cmd === 'reset') {
    state = newGame();
    tab = 'world';
    sheet.close();
    save();
    render();
    return;
  }
  if (cmd === 'tab') {
    if (state.fight && id !== 'world') return notify('战斗中请使用下方招式');
    tab = id;
    sheet.close();
    render();
    return;
  }
  if (openPanel(cmd, id) !== false) return;
  const market = cmd === 'market';
  if (market) {
    cmd = 'travel';
    id = 'town';
  }
  const before = state.place;
  const result = act(state, cmd, id);
  if (result.error) {
    if (!sheet.open && state.story !== null && tab !== 'world') {
      tab = 'world';
      render();
    }
    return notify(result.error);
  }
  if (cmd === 'travel' || state.fight) tab = 'world';
  if (!['buy', 'sell'].includes(cmd)) sheet.close();
  save();
  render(before !== state.place);
  clearTimeout(noticeTimer);
  $('#notice').textContent = '';
  if (market || sheet.open) showShop();
  if (result.message && !result.victory) notify(result.message);
  if (state.fight && (result.dealt || result.taken)) {
    if (result.dealt) battleEffect(partner, '−' + result.dealt);
    if (result.taken) battleEffect(hero, '−' + result.taken);
    if (!reducedMotion.matches) {
      hero.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(45%) rotate(10deg)' },
        { transform: 'translateX(0)' }], { duration: 300 });
      partner.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-35%)' },
        { transform: 'translateX(0)' }], { duration: 260, delay: 240 });
    }
  }
  if (result.victory) {
    showSheet('桃溪守山人', `<div class="detail">${cast('dragon')}<p>“这山谷，往后就托付给你和那只橘猫了。”</p></div>
      <p>${dateLabel(state.month)}，沙沙集齐三印，第 ${state.wins} 次守住桃溪。${esc(result.message)}</p>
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
  if (event.key !== storageKey || !event.newValue) return;
  state = load();
  if (state.fight || state.story !== null) tab = 'world';
  sheet.close();
  render();
  notify('已同步另一个页面的进度');
});

render();
if (!saving) notify('没有读到有效存档，已在桥头重新启程');
