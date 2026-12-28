import { LANES, DIRECTIONS, chapter, difficultyIds, countEnemies, textOf, covers, opposite, enemyHealth, enemyHint } from './rules.mjs?v=1.4.0';
import { level, difficulty, power, cost, crossed, uncovered, pending, remainingByLane, FPS, isBoss, swapLimit } from './engine.mjs?v=1.5.0';
import { seat, gate } from './scene.js?v=1.5.0';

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
const position = ([x, y]) => `style="--x:${x}%;--y:${y}%"`;
const roads = keys => keys.map(key => DIRECTIONS[LANES.indexOf(key)]).join('、') + '路';
const selecting = ui => ui.mode === 'drop' || ui.mode === 'move';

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

export function lanes(s, ui, formation = s) {
  const picking = selecting(ui);
  const planning = s.phase === 'ready';
  const visible = planning || picking || ui.mode === 'detail';
  const seats = LANES.map((key, lane) => {
    const h = formation.party.find(unit => unit.lane === lane);
    const info = h && s.config.heroes[h.id];
    if (!h && !visible) return '';
    const changed = formation !== s && h?.id !== s.party.find(unit => unit.lane === lane)?.id;
    const highlight = ui.lane === lane || (h && h.id === ui.selected);
    const label = (changed ? '预览 · ' : '') + DIRECTIONS[lane] + (h ? ' · ' + info.school : ' · 空阵位');
    return button('seat', h ? `<span class="nameplate">${esc(info.school)}${stars(h)}</span>` :
      `<span class="vacant">${changed ? '原位' : picking ? icon('plus') : DIRECTIONS[lane]}</span>`,
    lane, 'seat ' + (h ? 'occupied ' : '') + (highlight ? 'active ' : '') + (changed ? 'trial' : ''),
    `${position(seat(lane))} aria-label="${esc(label)}"`);
  }).join('');
  if (!planning && !picking && !ui.paused && ui.mode !== 'rearrange') return { seats, gates: '' };
  const counts = remainingByLane(s);
  const warning = bossWarning(formation);
  const gates = LANES.map((name, lane) => {
    const n = counts[lane];
    const target = warning?.lane === lane;
    if (!n && !target) return '';
    const linked = crossed(formation, lane);
    const open = target ? !warning.safe : !formation.party.some(h => covers(lane, h.lane));
    const linkState = s.links[lane] > s.elapsed ? '合招冷却中' : '可合招';
    const label = DIRECTIONS[lane] + '路余敌 ' + n + ' 人，' + (target ? warning.text : open ? '无人防守' : linked ? linkState : '有人防守');
    const mark = target ? warning.name : icon(linked ? 'swords' : 'banner');
    return button('waves', mark + ' ' + DIRECTIONS[lane] + (n ? ' ' + n : ''), lane,
      'gate ' + (open ? 'unsafe' : linked ? 'linked' : 'safe'), `${position(gate(lane))} aria-label="${label}，查看军情"`);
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

export function enemyInfo(s) {
  const counts = new Map(s.plan.map(g => [g.enemy, 0]));
  for (const g of pending(s)) counts.set(g.enemy, counts.get(g.enemy) + g.each * g.lanes.length);
  for (const e of s.foes) if (e.hp > 0) counts.set(e.kind, (counts.get(e.kind) || 0) + 1);
  return [...counts].map(([id, amount]) => {
    const enemy = s.config.enemies[id];
    return button('enemy', foe(enemy) + `<span>${esc(enemy.name)} <b>${s.phase === 'battle' ? '余' : '×'} ${amount}</b></span>`, id,
      'enemy ' + (enemy.boss ? 'boss ' : '') + (amount ? '' : 'cleared'));
  }).join('');
}

// 同时分多路出兵只算一批。同一兵种可在某一路单独加人，例如第十二波的北路。
function batches(rows, lane = null) {
  const list = [];
  for (const [index, g] of rows.entries()) {
    const keys = lane == null ? g.lanes : g.lanes.filter(k => k === LANES[lane]);
    if (!keys.length) continue;
    let group = list.at(-1);
    if (!group || group.at !== g.at) {
      group = { at: g.at, index, units: new Map(), total: 0 };
      list.push(group);
    }
    if (!group.units.has(g.enemy)) group.units.set(g.enemy, { count: 0, lanes: {} });
    const unit = group.units.get(g.enemy);
    for (const key of keys) {
      unit.lanes[key] = (unit.lanes[key] || 0) + g.each;
      unit.count += g.each;
      group.total += g.each;
    }
  }
  return list;
}

function laneGuard(s, lane) {
  const guards = s.party.filter(h => covers(h.lane, lane)).sort((a, b) => Number(b.lane === lane) - Number(a.lane === lane));
  if (!guards.length) return `<p class="warning">${icon('banner')} ${DIRECTIONS[lane]}路无人防守，请调一位侠客照看。</p>`;
  const readyIn = Math.ceil((s.links[lane] - s.elapsed) / FPS);
  return `<div class="watch">${guards.map(h => {
    const hero = s.config.heroes[h.id];
    return `<span>${face(hero)}<span>${esc(hero.school)}<small>${h.lane === lane ? '正守' : DIRECTIONS[h.lane] + '支援'}</small></span></span>`;
  }).join('')}${crossed(s, lane) ? `<b>${icon('swords')} ${readyIn > 0 ? '合招冷却 ' + readyIn + ' 秒' : '两翼可合招'}</b>` : ''}</div>`;
}

export function enemyStats(s, id) {
  const e = s.config.enemies[id];
  const hp = enemyHealth(s.config, s.diff, s.wave, e);
  const timing = +(e.seconds / difficulty(s).speed).toFixed(2);
  const stats = ['气血 ' + hp, e.armor ? '护甲 ' + e.armor + '%' : '', (e.boss ? '抵达后每两秒伤火 ' : '触火损失 ') + e.damage];
  return `${stats.filter(Boolean).join('　·　')}<br>${esc(enemyHint({ ...e, seconds: timing }))}`;
}

function reportUnit(s, id, count, places = '') {
  const e = s.config.enemies[id];
  return `<details class="wave-unit" ${e.boss ? 'open' : ''}>
    <summary>${foe(e)}<span>${e.boss ? '首领 · ' : ''}${esc(e.name)}${places ? '<small>' + places + '</small>' : ''}</span>
    <strong>× ${count}</strong></summary><p>${enemyStats(s, id)}</p></details>`;
}

export function waveReport(s, lane = null, preview = false) {
  const all = lane == null;
  const counts = remainingByLane(s);
  const warning = bossWarning(s);
  const total = counts.reduce((a, b) => a + b, 0);
  const tab = (index, name, n) => button('waves', `${name} <b>${n}</b>`, index ?? '', index === lane ? 'chosen' : '',
    `aria-pressed="${index === lane}"`);
  const filters = tab(null, '全部', total) + LANES.map((key, i) =>
    counts[i] || warning?.lane === i || s.plan.some(g => g.lanes.includes(key)) ? tab(i, DIRECTIONS[i], counts[i]) : '').join('');
  const groups = batches(s.plan, lane);
  const current = new Map();
  for (const e of s.foes) {
    if (e.hp > 0 && (all || e.lane === lane)) current.set(e.kind, (current.get(e.kind) || 0) + 1);
  }
  const active = [...current].map(([id, n]) => esc(s.config.enemies[id].name) + ' × ' + n).join('、');
  // 转向或分身后的首领可能出现在原定批次之外，仍要能从当前山道查看招式。
  const extra = [...current].filter(([id]) => !groups.some(g => g.units.has(id)))
    .map(([id, n]) => reportUnit(s, id, n)).join('');
  const timeline = groups.map(g => {
    const sent = g.index < s.batch;
    const time = g.at === 0 ? '开场' : g.at + ' 秒';
    const when = sent ? '已出兵' : s.phase === 'battle' ? Math.max(0, Math.ceil(g.at - s.elapsed / FPS)) + ' 秒后' : '共 ' + g.total + ' 人';
    const units = [...g.units].map(([id, unit]) => {
      const places = LANES.filter(k => unit.lanes[k]).map(k => DIRECTIONS[LANES.indexOf(k)] + ' ' + unit.lanes[k]);
      return reportUnit(s, id, unit.count, all ? places.join('　') : '');
    }).join('');
    return `<div class="wave-row ${sent ? 'sent' : ''}"><div><b>${time}</b><small>${when}</small></div><div>${units}</div></div>`;
  }).join('');
  return `<div class="scout">
    <div class="route-tabs" role="group" aria-label="按山道查看余敌">${filters}</div>
    <div class="watch-post">${preview ? '<strong>试排阵形 · 尚未确认</strong>' : ''}
      ${all ? defence(s) : counts[lane] ? laneGuard(s, lane) : '<p>此路暂无余敌。</p>'}
      ${warning && lane === warning.lane ? warning.html : ''}
      ${s.phase === 'battle' ? `<p>余敌含尚未出兵的批次。当前在场　${active || '无'}</p>` : ''}
    </div>
    ${extra ? '<h3>临时来敌</h3>' + extra : ''}
    <h3>${all ? '全路' : DIRECTIONS[lane] + '路'}出兵时刻 ${groups.length ? '<small>' + groups.length + ' 批 · 点兵种看招式</small>' : ''}</h3>
    ${timeline || '<p>此路没有预定批次，留意转向、分身与援兵。</p>'}
  </div>`;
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

function bossWarning(s) {
  let lane, name, safe, text;
  if (s.aim) {
    lane = s.aim.lane;
    name = '火矢';
    const guard = s.party.find(h => h.lane === lane);
    safe = !!guard;
    text = DIRECTIONS[lane] + '路火矢 · ' + Math.ceil((s.aim.due - s.elapsed) / FPS) + ' 秒后 · ' +
      (safe ? s.config.heroes[guard.id].school + '可拦截' : '需正面布防');
  } else {
    const wind = s.foes.find(e => e.kind === 'wind' && e.stage > 0);
    if (!wind) return null;
    lane = opposite(wind.lane);
    name = '转向';
    safe = s.party.some(h => covers(h.lane, lane));
    text = s.config.enemies.wind.name + ' ' + Math.ceil((wind.stage - wind.age) / FPS) + ' 秒后转向' +
      DIRECTIONS[lane] + '路 · ' + (safe ? '已有照应' : '无人防守');
  }
  return { lane, name, safe, text: esc(text), html: `<p class="${safe ? '' : 'warning'}">${esc(text)}</p>` };
}

function defence(s, previous = null) {
  const counts = remainingByLane(s);
  const gaps = uncovered(s, counts);
  const links = team => LANES.filter((key, lane) => counts[lane] && crossed(team, lane));
  const linked = links(s);
  const lines = [];
  function line(symbol, label, keys, warning = false) {
    if (keys.length) lines.push(`<p class="${warning ? 'warning' : ''}">${icon(symbol)} ${label}　${roads(keys)}</p>`);
  }
  if (previous) {
    const oldGaps = uncovered(previous, counts);
    const oldLinks = links(previous);
    line('banner', '新缺口', gaps.filter(k => !oldGaps.includes(k)), true);
    line('tick', '补上防守', oldGaps.filter(k => !gaps.includes(k)));
    line('banner', '仍无人防守', gaps.filter(k => oldGaps.includes(k)), true);
    line('swords', '新增合招', linked.filter(k => !oldLinks.includes(k)));
    line('swords', '失去合招', oldLinks.filter(k => !linked.includes(k)), true);
    if (!lines.length) lines.push('<p>各路均有照应，合招方位不变。</p>');
  } else {
    line('banner', '无人防守', gaps, true);
    if (!gaps.length) lines.push('<p>各路来敌均在射界内</p>');
    line('swords', '可合招', linked.filter(k => s.links[LANES.indexOf(k)] <= s.elapsed));
    line('swords', '合招冷却', linked.filter(k => s.links[LANES.indexOf(k)] > s.elapsed));
  }
  return (bossWarning(s)?.html || '') + lines.join('');
}

export function panel(s, ui, formation = s) {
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
  } else if (selecting(ui)) {
    const hire = ui.mode === 'drop';
    const hero = s.config.heroes[ui.selected];
    const to = !hire && s.party.find(a => a.lane === ui.lane);
    const preview = formation !== s;
    const target = to ? esc(s.config.heroes[to.id].school) + '换至' + DIRECTIONS[h.lane] + '位' :
      '支援' + DIRECTIONS[(ui.lane + 7) % 8] + '、' + DIRECTIONS[(ui.lane + 1) % 8] + '路';
    body = `<div class="pad arrange">${close('cancel')}<h2>${hire ? '选定阵位' : '调兵换阵'}</h2>
      <div class="brief">${face(hero)}<span><strong>${esc(hero.name)}</strong><small>${esc(hero.school)} · ${esc(h ? pathName(hero, h) : hero.move)}</small></span></div>
      <p>${hire ? '点空位试排，确认后上阵。' : '点空位移动，点另一位侠客互换。'}实线为正面，虚线为邻路。</p>
      <div class="compass">${LANES.map((key, i) => {
        const a = s.party.find(x => x.lane === i);
        return button('seat', DIRECTIONS[i] + (a ? ' · ' + esc(s.config.heroes[a.id].school) : ''), i,
          ui.lane === i ? 'chosen' : '', `aria-pressed="${ui.lane === i}" ${a && (hire || a === h) ? 'disabled' : ''}`);
      }).join('')}</div>
      <div class="trial-note" role="status">${preview ? `<strong>试排 · ${esc(hero.school)}正守${DIRECTIONS[ui.lane]}路，${target}</strong>
        ${defence(formation, s)}` : '请选择落点'}</div>
      ${button('place', hire ? price(cost(s)) + '　确认上阵' : to ? '确认互换' : '确认换位', '', 'gold', preview ? '' : 'disabled')}</div>`;
  } else if (ui.mode === 'rearrange') {
    body = `<div class="pad">${close('cancel')}<h2>选择换位侠客</h2><p>${ready ? '迎战前可自由调整阵形。' : '战中还可以换位 ' + s.moves + ' 次。'}</p>
      <div class="choices">${s.party.map(p => button('move', face(s.config.heroes[p.id]) + esc(s.config.heroes[p.id].name) + '　' + DIRECTIONS[p.lane] + '位', p.id, 'choice')).join('')}</div></div>`;
  } else {
    const boss = s.config.enemies[s.config.waves[Math.ceil(s.wave / 5) * 5 - 1].spawns.find(r => s.config.enemies[r.enemy].boss)?.enemy];
    body = `<div class="pad briefing">
      <div class="chapter">第 ${digits(Math.ceil(s.wave / 5))} 章　·　${chapter(s.wave)}</div>
      <h2>${ready ? '山道来报' : ui.paused ? '已暂停' : '烽台战况'}</h2>
      <div id="status">${ready ? '共 ' + countEnemies(s.plan) + ' 人　·　' + batches(s.plan).length + ' 批来敌' : statusText(s)}</div>
      <div class="enemy-list" id="enemy-list">${enemyInfo(s)}</div>
      ${button('waves', '分路军情与出兵时刻　›', '', 'minor')}
      <div class="intel">
        ${ready ? defence(s) : ''}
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
  const next = waiting.length ? batches(waiting.filter(g => g.at === waiting[0].at))[0] : null;
  const leaders = s.foes.filter(e => isBoss(s, e) || e.kind === 'iron');
  const bars = leaders.map(e => `<span class="leader">${DIRECTIONS[e.lane]} · ${esc(s.config.enemies[e.kind].name)}
    <b>${e.hp} / ${e.max}</b><i style="width:${100 * e.hp / e.max}%"></i></span>`).join('');
  const countdown = next ? Math.max(0, Math.ceil(next.at - s.elapsed / FPS)) + ' 秒后再来 ' + next.total + ' 人' : '最后一批';
  const arrivals = next ? [...next.units].map(([id, unit]) =>
    `<small>${roads(Object.keys(unit.lanes))} · ${esc(s.config.enemies[id].name)} × ${unit.count}</small>`).join('') : '';
  return `${bars}余敌 ${s.foes.length + countEnemies(waiting)}　·　${countdown}${arrivals}
    <div class="live-defence">${defence(s)}</div>`;
}
