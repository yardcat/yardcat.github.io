import { LANES, DIRECTIONS, chapter, difficultyIds, countEnemies, textOf, covers } from './rules.mjs?v=1.1.0';
import { level, difficulty, power, cost, crossed, uncovered, pending, FPS, isBoss, swapLimit } from './engine.mjs?v=1.1.0';
import { seat, gate } from './scene.js?v=1.1.0';

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const icon = id => `<svg class="ico i-${id}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const button = (action, text, key = '', cls = '', attrs = '') =>
  `<button type="button" data-action="${action}" data-key="${esc(key)}" class="${cls}" ${attrs}>${text}</button>`;
export const price = n => n ? icon('coin') + n + ' 两' : '免费';
export const close = (action = 'close') => button(action, icon('cross'), '', 'close', 'aria-label="关闭"');
export const timeText = ticks => Math.floor(ticks / FPS / 60) + ' 分 ' + Math.floor(ticks / FPS % 60) + ' 秒';
export const digits = n => String(n).padStart(2, '0');
const stars = (h, max = level(h)) => `<span class="stars" aria-label="${level(h)} 星">${icon('star').repeat(level(h))}<i>${icon('star').repeat(max - level(h))}</i></span>`;
export const face = (hero, extra = '') => `<span aria-hidden="true" class="face ${extra}" style="--fx:${hero.art % 3 * 50}%;--fy:${hero.art > 2 ? '100' : '0'}%"></span>`;
export const foe = e => `<span class="foe" aria-hidden="true" style="background-position:${e.art % 4 * 100 / 3}% ${Math.floor(e.art / 4) * 50}%"></span>`;
const pathName = (info, h) => h.path == null ? info.move : info.paths[h.path].name;
export const bookCount = s => Object.values(s.books).reduce((n, i) => n + i, 0);
const position = ([x, y]) => `style="left:${x}%;top:${y}%"`;

export function difficultyPicker(config, diff, action = 'difficulty') {
  return difficultyIds.map(id => button(action, esc(config.difficulties[id].name), id,
    id === diff ? 'active' : '', `aria-pressed="${id === diff}"`)).join('');
}

export function hud(s, ui) {
  const { name, life } = difficulty(s);
  const lamps = Array.from({ length: 6 }, (_, i) =>
    `<i class="${s.cleared >= (i + 1) * 5 ? 'lit' : ''}" style="left:${(i + 1) * 100 / 6}%"></i>`).join('');
  const running = s.phase === 'battle' && !ui.paused && ui.mode === 'home';
  return `<button class="wordmark" data-action="menu" aria-label="守关菜单"><img src="art/title.webp?v=1" alt=""></button>
    <button data-action="waves" class="meter wave-meter">
      <span>${icon('banner')}第 <b>${s.wave}</b> 波 <small>/ 30</small> <em>${esc(name)}</em></span>
      <span class="bar"><i style="width:${s.wave / 30 * 100}%"></i>${lamps}</span>
    </button>
    <div class="meter fire-meter"><span>${icon('bonfire')}<strong>盟火</strong> <b id="life">${s.life}</b><small>/ ${life}</small>
      <span id="shield">${s.shield ? '+' + s.shield : ''}</span></span>
      <span class="bar"><i id="life-bar" style="width:${s.life / life * 100}%"></i></span></div>
    <div class="purse">${icon('coin')}<span>银两<b>${s.gold}</b></span></div>
    <nav class="speed">
      ${button('speed', ui.speed + '×', '', 'speed-rate', 'aria-label="切换倍速"')}
      ${button('sound', icon(ui.sound ? 'horn' : 'mute'), '', 'sound', 'aria-label="切换音效"')}
      ${s.phase === 'battle' ? button('pause', icon(running ? 'pause' : 'play') + '<span>' + (running ? '暂停' : '继续') + '</span>', '', 'pause', 'aria-label="暂停或继续"') : ''}
      ${button('menu', icon('menu'), '', 'menu', 'aria-label="守关菜单"')}
    </nav>`;
}

export function lanes(s, ui) {
  const picking = ['drop', 'move'].includes(ui.mode);
  const planning = s.phase === 'ready';
  const active = s.party.find(h => h.id === ui.selected);
  const visible = planning || picking || ui.mode === 'detail';
  const seats = LANES.map((key, lane) => {
    const h = s.party.find(unit => unit.lane === lane);
    const info = h && s.config.heroes[h.id];
    if (!h && !visible) return '';
    const highlight = ui.lane === lane || (h && active === h);
    const label = DIRECTIONS[lane] + (h ? ' · ' + info.school : ' · 空阵位');
    return button('seat', h ? `<span class="nameplate">${esc(info.school)}${stars(h)}</span>` :
      `<span class="vacant">${picking ? icon('plus') : DIRECTIONS[lane]}</span>`,
    lane, 'seat ' + (h ? 'occupied ' : '') + (highlight ? 'active ' : '') + (picking ? 'picking' : ''),
    `${position(seat(lane))} aria-label="${esc(label)}"`);
  }).join('');
  const gates = LANES.map((name, lane) => {
    const n = s.plan.reduce((sum, g) => sum + (g.lanes.includes(name) ? g.each : 0), 0);
    if (!n || !planning) return '';
    const open = !s.party.some(h => covers(lane, h.lane));
    return button('waves', (crossed(s, lane) ? icon('swords') : icon('banner')) + DIRECTIONS[lane] + ' ' + n, lane,
      'gate ' + (open ? 'unsafe' : 'safe'), position(gate(lane)));
  }).join('');
  return { seats, gates };
}

export function commands(s, ui) {
  const noMove = s.phase === 'battle' && !s.moves;
  return button('rearrange', icon('switch') + '换位 ' + (s.phase === 'battle' ? s.moves + '/' + swapLimit(s) : ''), '',
    'chip', !s.party.length || noMove ? 'disabled' : '') +
    (ui.demo ? '<span class="demo-note">本机演练</span>' : '') +
    button('books', icon('book') + '秘籍 ' + bookCount(s), '', 'chip');
}

export function enemyInfo(s, rows) {
  const ids = [...new Set(rows.map(r => r.enemy))];
  return ids.map(id => {
    const enemy = s.config.enemies[id];
    const amount = countEnemies(rows.filter(r => r.enemy === id));
    return button('enemy', foe(enemy) + `<span>${esc(enemy.name)} <b>× ${amount}</b></span>`, id,
      'enemy ' + (enemy.boss ? 'boss' : ''));
  }).join('');
}

function squad(s, selected) {
  const max = s.config.economy.slots;
  return `<div class="squad"><h3>上阵侠客 <span>${s.party.length} / ${max}</span><small>点头像查看武学</small></h3>
    <div class="portraits">${s.party.map(h => {
      const info = s.config.heroes[h.id];
      return button('hero', `<span class="tile">${face(info)}<i>${icon('star')}${level(h)}</i></span>${esc(info.school)}`,
        h.id, selected === h.id ? 'chosen' : '');
    }).join('')}
    ${s.party.length < max ? button('hire', `<span class="tile empty">${icon('plus')}<i>${icon('coin')}${cost(s)}</i></span>招募`, '', 'invite') : ''}
    </div></div>`;
}

function detail(s, ui, h) {
  const info = s.config.heroes[h.id];
  const { economy } = s.config;
  const unlock = level(h) === 2;
  const fee = h.up ? economy.third : economy.second;
  const path = info.paths[h.path];
  const shown = path ? [path] : info.paths;
  const enough = s.gold >= fee;
  return `<div class="bio">${face(info)}${close('cancel')}
      <span>${icon('taiji')} ${esc(info.school)}　·　${DIRECTIONS[h.lane]}位</span>
      <h2>${esc(info.name)}</h2>${stars(h, 3)}
      <p>${esc(pathName(info, h))}　${+power(s, h).toFixed(2)} 威力 / ${info.interval} 秒</p></div>
    <div class="pad profile">
      <h3 class="rule">${path ? '已习绝学' : unlock ? '突破三星' : '门派武学'}</h3>
      ${!h.up ? `<p>${esc(textOf(info))}</p>` : ''}
      <div class="paths">${shown.map((p, index) => {
        const active = unlock && index === ui.path;
        const deco = icon(h.id === 'wudang' ? (p.effect === 'rain' ? 'rain' : 'unite') : index === 0 ? 'taiji' : 'swords');
        return button('branch', `${deco}<span><strong>${esc(p.name)}<em>${esc(p.tag)}</em></strong>
          <small>${esc(textOf(p))}</small></span>${active ? icon('tick') : ''}`, index, 'path ' + (active ? 'chosen' : ''),
          unlock ? `aria-pressed="${active}"` : 'disabled');
      }).join('')}</div>
      ${path ? `<p class="center">本局已定　·　累计伤害 ${h.damage}</p>` :
        `<p class="center">${unlock ? '两式择一，本局不可更换' : '升二星，基础威力提升 ' + s.config.combat.boost + '%'}　·　${enough ? '剩 ' + (s.gold - fee) : '还差 ' + (fee - s.gold)} 两</p>
        ${button('upgrade', price(fee) + '　' + (unlock ? '确认突破' : '升至二星'), h.id, 'gold', !enough || (unlock && ui.path == null) ? 'disabled' : '')}`}
      ${button('move', icon('switch') + ' 更换阵位', h.id, 'minor', s.phase === 'battle' && !s.moves ? 'disabled' : '')}
    </div>`;
}

export function panel(s, ui) {
  const h = s.party.find(a => a.id === ui.selected);
  const ready = s.phase === 'ready';
  let body;
  if (ui.mode === 'detail' && h) body = detail(s, ui, h);
  else if (ui.mode === 'hire') {
    const first = !s.party.length;
    body = `<div class="pad recruit">${first ? '' : close('cancel')}<h2>${first ? '首位侠客' : '广发英雄帖'}</h2>
      <p>${first ? '任选一人免费上阵，先守' + s.plan[0].lanes.map(l => DIRECTIONS[LANES.indexOf(l)]).join('、') + '路。' : '挑一位侠客，点空位上阵。每波更新。'}</p>
      <div class="choices">${s.pool.map(id => {
        const item = s.config.heroes[id];
        return button('pick', `${face(item)}<span><strong>${esc(item.name)}<em>${esc(item.school)}</em></strong>
          <small>${esc(item.move)} · ${esc(textOf(item))}</small></span>`, id, 'choice', s.gold < cost(s) ? 'disabled' : '');
      }).join('')}</div>
      <div class="center">${s.pool.length ? (s.gold < cost(s) ? '还差 ' + (cost(s) - s.gold) + ' 两' : '本次招募　' + price(cost(s))) : '本波已无候选，下波再来。'}</div></div>`;
  } else if (ui.mode === 'move' || ui.mode === 'drop') {
    const hire = ui.mode === 'drop';
    const hero = s.config.heroes[ui.selected];
    const to = s.party.find(a => a.lane === ui.lane);
    body = `<div class="pad arrange">${close('cancel')}<h2>${hire ? '选定阵位' : '调兵换阵'}</h2>
      <div class="brief">${face(hero)}<span><strong>${esc(hero.name)}</strong><small>${esc(hero.school)} · ${esc(hero.move)}</small></span></div>
      <p>${hire ? '点选战场上的空位，确认后上阵。' : '选空位移动，选另一位侠客则互换。'}实线为正面，虚线为邻路。</p>
      <div class="compass">${LANES.map((key, i) => {
        const a = s.party.find(x => x.lane === i);
        return button('seat', DIRECTIONS[i] + (a ? ' · ' + esc(s.config.heroes[a.id].school) : ''), i,
          ui.lane === i ? 'chosen' : '', (hire && a || a && a === h) ? 'disabled' : '');
      }).join('')}</div>
      ${ui.lane == null ? '<p class="center">请选择落点</p>' : `<p class="center">正守${DIRECTIONS[ui.lane]}路，支援${DIRECTIONS[(ui.lane+7)%8]}与${DIRECTIONS[(ui.lane+1)%8]}路</p>`}
      ${button('place', hire ? price(cost(s)) + '　确认上阵' : to ? '确认互换' : '确认换位', '', 'gold', ui.lane == null ? 'disabled' : '')}</div>`;
  } else if (ui.mode === 'rearrange') {
    body = `<div class="pad">${close('cancel')}<h2>选择换位侠客</h2><p>${ready ? '迎战前可自由调整阵形。' : '战中还可以换位 ' + s.moves + ' 次。'}</p>
      <div class="choices">${s.party.map(p => button('move', face(s.config.heroes[p.id]) + esc(s.config.heroes[p.id].name) + '　' + DIRECTIONS[p.lane] + '位', p.id, 'choice')).join('')}</div></div>`;
  } else {
    const gaps = uncovered(s).map(key => DIRECTIONS[LANES.indexOf(key)]);
    const boss = s.config.enemies[s.config.waves[Math.ceil(s.wave / 5) * 5 - 1].spawns.find(r => s.config.enemies[r.enemy].boss)?.enemy];
    const links = DIRECTIONS.filter((d, i) => crossed(s, i));
    body = `<div class="pad briefing">
      <div class="chapter">第 ${digits(Math.ceil(s.wave / 5))} 章　·　${chapter(s.wave)}</div>
      <h2>${ready ? '山道来报' : ui.paused ? '已暂停' : '烽台战况'}</h2>
      <p id="status">${ready ? '共 ' + countEnemies(s.plan) + ' 人　·　' + [...new Set(s.plan.map(row => row.at))].length + ' 批来敌' : statusText(s)}</p>
      <div class="enemy-list">${enemyInfo(s, s.plan)}</div>
      ${button('waves', '查看出兵时刻　›', '', 'minor')}
      <div class="intel">
        ${gaps.length ? `<p class="warning">${icon('banner')} ${gaps.join('、')}路尚无人防守</p>` : '<p>各路来敌均在射界内</p>'}
        ${links.length ? `<p>${icon('swords')} 可合招　${links.join('、')}路</p>` : ''}
        <small>${s.wave <= 2 ? '左右两翼在 ' + s.config.combat.window + ' 秒内命中同一人可触发合招。' : '本章首领　' + esc(boss?.name || '')}</small>
        ${ready && s.wave % 5 === 0 && !swapLimit(s) ? '<p class="warning">本波开战后无法换位</p>' : ''}
      </div>
      ${ready ? button('start', icon('swords') + '　迎战第 ' + s.wave + ' 波', '', 'gold', !s.party.length ? 'disabled' : '')
        : button('pause', icon(ui.paused ? 'play' : 'pause') + (ui.paused ? '　继续迎战' : '　暂停布阵'), '', 'gold')}
    </div>`;
  }
  return `<div class="panel-body">${body}</div>${squad(s, ui.selected)}`;
}

export function statusText(s) {
  const waiting = pending(s);
  const next = waiting[0];
  const leaders = s.foes.filter(e => isBoss(s, e));
  const bars = leaders.map(e => `<span class="leader">${DIRECTIONS[e.lane]} · ${esc(s.config.enemies[e.kind].name)}
    <b>${e.hp} / ${e.max}</b><i style="width:${100 * e.hp / e.max}%"></i></span>`).join('');
  const countdown = next ? Math.max(0, Math.ceil(next.at - s.elapsed / FPS)) + ' 秒后 · ' +
    esc(s.config.enemies[next.enemy].name) + ' × ' + countEnemies([next]) : '最后一批';
  return bars + '余敌 ' + (s.foes.length + countEnemies(waiting)) + '　·　' + countdown;
}
