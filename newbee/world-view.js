import {
  auctionRivals, COLS, commissionFor, CONSIGN, currentCell, defense, ECONOMY, FRIENDS, holding, HOUSES, isMember, landscape, lotDetails, LOTS,
  opportunity, PEOPLE, PLACES, point, pointName, REGIONS, relation, routeTo, SUPPLY_COST, TERRAINS, tieName,
  warWitnesses, whereabouts,
} from './world.mjs?v=3.2.0';
import { activeRegion, dateLabel } from './rules.mjs?v=3.3.0';

// 每格只画一个识别度最高的地标，路线、势力旗和人物落点另叠在地表上。
const marks = {
  hill: '<path fill="#a99670" d="M1 28L12 7L17 14L22 9L31 28Z"/><path fill="#fff2d8" d="M8 15L12 7L16 14L12 12Z"/>',
  forest: '<path fill="#508355" d="M11 3L2 18H6L1 25H21L16 18H20Z"/><path fill="#82ab65" d="M21 8L14 19H17L12 27H30L25 19H28Z"/>',
  pool: '<path stroke="#e8ffff" fill="none" d="M2 13Q6 9 10 13T18 13T26 13M8 20Q12 16 16 20T24 20T32 20"/>',
  plain: '<path fill="none" stroke="#8f9b52" d="M6 21L9 24L12 17M21 12L24 15L26 10"/>',
  home: '<path fill="#ffedb1" d="M6 14H26V28H6Z"/><path fill="#cb5534" d="M2 15L16 4L30 15Z"/><path fill="#845131" d="M13 28V19H19V28Z"/>',
  mine: '<path fill="#76c6c5" d="M2 23L4 11L13 17L17 3L22 9L21 18L30 12L27 26L11 29Z"/><path fill="none" d="M13 17L11 29M21 18L17 26M18 10L17 16"/>',
  gate: '<path fill="#ebc269" d="M7 13H25V28H20V16H12V28H7Z"/><path fill="#bc5032" d="M2 14L7 9H12L16 3L20 9H25L30 14Z"/>',
  ruin: '<path fill="#94755b" d="M3 27L6 12L12 6L22 5L29 16L30 27Z"/><path fill="#49392e" d="M10 27V20A6 7 0 0 1 22 20V27Z"/><path stroke="#ffe88a" d="M16 13V21M12 17H20"/>',
  herbs: '<path fill="#4c995b" d="M16 28Q1 27 2 13Q16 13 16 28Q17 13 30 13Q29 27 16 28Z"/><circle fill="#ff9487" cx="16" cy="10" r="6"/>',
  spring: '<path fill="#71d6f0" d="M16 2Q27 15 26 20A10 10 0 1 1 6 20Q5 15 16 2Z"/><path stroke="white" d="M10 21L12 24"/>',
  cache: '<rect x="4" y="9" width="24" height="18" rx="4" fill="#c78136"/><path fill="#ffcf4d" d="M4 15H28V19H19V22H13V19H4Z"/>',
  fog: '<path stroke="#acb69c" fill="#c1c8b5" d="M4 20Q4 14 10 15C11 5 24 8 22 15Q30 13 29 20Z"/>',
};
function symbol(name) {
  return `<svg aria-hidden="true" viewBox="0 0 32 32" stroke="#59442c" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">${marks[name]}</svg>`;
}
const openAuction = s => s.world.auction.month === s.month;
const tileButton = (cmd, label, id) => `<button class="waypoint" data-cmd="${cmd}" data-id="${id}">${label} ›</button>`;
const label = id => id === 'hero' ? '沙沙' : FRIENDS[id].name;
const visible = (s, cell) => s.world.seen.includes(cell.index) || ['home', 'portal', 'gate'].includes(cell.kind) ||
  (cell.kind === 'mine' && (isMember(s) || s.world.threat?.target === cell.region));

export function createWorldView({ getState, button, icon, cast, stamp, esc, showSheet }) {
  function atCell(index) {
    const s = getState();
    const people = PEOPLE.filter(id => whereabouts(s, id).index === index);
    if (!people.length) return '';
    return `<nav class="travelers" aria-label="附近的道友">${people.map(id =>
      `<button data-cmd="friend" data-id="${id}">${cast(id)}${label(id)} ›</button>`).join('')}</nav>`;
  }

  function drawAtlas(selected) {
    const s = getState();
    const w = s.world;
    const path = routeTo(s, selected).path;
    const cells = landscape(s);
    const event = opportunity(s);
    const groups = cells.map(() => []);
    for (const id of PEOPLE) groups[whereabouts(s, id).index].push(id);
    const walking = !['home', 'portal'].includes(cells[selected].kind);
    document.querySelector('#discovery').textContent = `探明 ${w.seen.length}/${cells.length} · 图例`;
    document.querySelector('#map-home').textContent = s.place === 'field' ? '‹ 回桃溪' : '‹ 收图';
    document.querySelector('#regions').innerHTML = cells.map(cell => {
      const { index, region, kind, land } = cell;
      const active = event?.cell.index === index;
      const known = visible(s, cell);
      const mark = !known ? 'fog' : kind === 'wild' ? land : kind;
      const mine = kind === 'mine' && w.mines[region];
      const house = mine ? mine.owner : kind === 'gate' ? (w.branches.includes(cell.house) ? 'cloud' : cell.house) : null;
      const spent = w.tapped.includes(index) || w.cleared.includes(index);
      const warning = mine && w.threat?.target === region;
      const current = w.pos === index;
      const guests = groups[index];
      const title = (current ? '所在 · ' : '') + (active ? event.title : known ? pointName(cell) : '迷雾') +
        (known && house ? ' · ' + HOUSES[house].name : '') + (warning ? ' · 有敌来袭' : '') + (spent ? ' · 已搜寻' : '') +
        (guests.length ? ' · ' + guests.map(label).join('、') : '');
      const art = mark === 'portal' ? `<i class="element ${region}">${REGIONS[region].element}</i>` : symbol(mark);
      return `<button data-cmd="cell" data-id="${index}" title="${title}" aria-label="${title}，第 ${Math.floor(index / COLS) + 1} 行第 ${index % COLS + 1} 列"
        class="tile ${known ? land : 'fog'} ${walking && path.includes(index) ? 'route' : ''} ${spent ? 'spent' : ''}"
        aria-current="${current ? 'location' : 'false'}" aria-pressed="${index === selected}">
        ${art}${house && known ? `<i class="flag" style="background:${HOUSES[house].color}"></i>` : ''}
        ${active ? '<b class="chance">缘</b>' : warning && known ? '<b>!</b>' : mark === 'portal' && activeRegion(s) === region ? '<b>潮</b>' : ''}
        ${current ? cast('portrait') : ''}
        ${guests.length ? `<span class="pin-person">${cast(guests[0])}${guests.length > 1 ? guests.length : ''}</span>` : ''}
      </button>`;
    }).join('');
  }

  function cellPage(to) {
    const s = getState();
    const w = s.world;
    const cell = landscape(s)[to];
    const { region, kind, land } = cell;
    const known = visible(s, cell);
    const event = opportunity(s);
    const active = event?.cell.index === to;
    const here = to === w.pos;
    const mine = w.mines[region];
    const group = HOUSES[mine.owner];
    const gate = HOUSES[cell.house];
    const cost = routeTo(s, to).cost;
    const actions = [];
    let detail = '';
    const war = (action, name) => {
      const spend = SUPPLY_COST[action];
      const text = spend ? name + ' · 军资 ' + spend : name;
      actions.push(button('warConfirm', text, 'sword', action, 'primary'));
    };
    if (kind === 'home') {
      detail = '点选山野查看路程。金色光圈标出沙沙，格内小旗显示灵矿归属。';
      actions.push(button('travel', '回桃溪桥', 'boot', 'bridge'), button('auction', '桃溪拍卖行', 'stones', '', 'primary'));
    } else if (active) {
      detail = event.detail;
      if (here) actions.push(button('aid', event.left, '', event.token, 'primary'), button('claim', event.right, '', event.token));
    } else if (!known) {
      detail = '云雾未散。沿途两格内的地貌和去处都会显现。';
    } else if (kind === 'mine') {
      const ours = mine.owner === 'cloud';
      const danger = w.threat?.target === region;
      detail = `${group.name}占领 · 守势 ${defense(s, region)}。` +
        (danger ? `月底${HOUSES[w.threat.from].name}来袭，攻势 ${w.threat.power}。` : '每月产出军资和灵石。');
      if (here && isMember(s)) {
        if (!ours) war('raid', '夺矿');
        else {
          if (danger) war('defend', '迎战');
          if (mine.fort < 2) actions.push(button('fortify', '增兵 · 军资 1', 'seal'));
        }
      }
    } else if (kind === 'gate') {
      const taken = w.branches.includes(cell.house);
      detail = taken ? `此处已设栖云宗分舵，每月分红 ${ECONOMY.branchIncome} 灵石。` :
        `${gate.name}由${label(gate.lord)}执掌。真传以上，占两座灵矿可攻山。`;
      if (here && !taken && isMember(s)) war('siege', '攻山');
    } else if (kind === 'ruin') {
      const cleared = w.cleared.includes(to);
      detail = cleared ? '遗府已空，古玉可以拿到桃溪镇寄拍。' : `击败傀儡可得遗府古玉、${ECONOMY.ruinInsight} 心得和 ${ECONOMY.ruinStones} 灵石。`;
      if (here && !cleared) actions.push(button('delve', '闯遗府', 'sword', '', 'primary'));
      if (here && cleared) actions.push(button('auction', '寄拍古玉', 'stones'));
    } else {
      const spent = w.tapped.includes(to);
      detail = spent ? '本月已搜寻，下月可再来。' :
        { wild: '搜寻可能找到鱼干、回春散或灵草。', herbs: '可采集 4 株灵草。', spring: '可凝成一枚凝露丹。', cache: '箱中藏着行商遗落的灵石。' }[kind];
      if (here && !spent) actions.push(button('search', '搜寻', 'compass', '', 'primary'));
    }
    if (!here && kind !== 'home') actions.push(button('walk', `前往<small>行动 −${cost}</small>`, 'boot', to, 'primary'));
    if (actions.length < 2 && kind !== 'home') actions.push(button(here ? 'materials' : 'cell', here ? '六域传送' : '回到脚下', 'compass', w.pos));
    const title = active ? event.title : known ? pointName(cell) : '迷雾';
    return `<article class="journey map-page">
      <div class="place-title"><h2>${stamp(here ? '所在' : '舆图')}${title}</h2>
        ${button('news', '天下月报 ›', 'scroll')}</div>
      <p>${known && kind !== 'home' ? `${PLACES[region]} · ${TERRAINS[land][0]}　` : ''}${detail}</p>
      <div class="actions">${actions.join('')}</div></article>`;
  }

  function guide() {
    const s = getState();
    const symbols = { home: '桃溪谷', fog: '待探索', mine: '灵矿', gate: '宗门', ruin: '遗府', cache: '遗箱', herbs: '药园', spring: '灵泉' };
    showSheet('天下图 · 图例', `<div class="legend">${Object.entries(symbols).map(([key, text]) =>
      `<span>${symbol(key)}${text}</span>`).join('')}</div>
      <p>点击格子预览，沿金色路线赶路。草甸、松林每格花 1 行动，山岭、水泽每格花 2 行动。途经处揭开周围两格迷雾。</p>
      <p>点带字圆印可传送到六域，「潮」为当月灵潮。「缘」为本月机缘，过月即消失。「!」表示有敌来袭，入宗后可见所有矿旗。</p>
      <p>右下角的小头像标出道友行踪。点该格可在下方查看附近的人，桃溪谷一格包含谷内四个去处。</p>
      <small>世界种子 ${s.world.seed} · 遗府已探 ${s.world.cleared.length}/6 · 古玉 ${s.world.jade} 枚。重新开始会生成新地图。</small>
      ${button('materials', '六域传送', 'compass')}`);
  }

  function news() {
    const s = getState();
    const w = s.world;
    const t = w.threat;
    const a = w.auction;
    const event = opportunity(s);
    const auctionText = openAuction(s) ? `本月开拍，余 ${3 - a.index} 件` : `${dateLabel(a.month)}开拍`;
    const battle = t ? `${HOUSES[t.from].name}进攻${REGIONS[t.target].element}灵矿，攻 ${t.power} / 守 ${defense(s, t.target)}` :
      w.branches.length === 2 ? '六域归一' : '本月暂无战事';
    showSheet(dateLabel(s.month) + ' · 天下月报', `<div class="summary">
      <b>${PLACES[activeRegion(s)]}灵潮涌动</b>
      <small>${auctionText}${a.consignment ? ' · 已寄拍' : ''}</small>
      <small>${battle}</small></div>
      ${event ? tileButton('cell', '本月机缘 · ' + PLACES[event.cell.region] + ' · ' + event.title, event.cell.index) : ''}
      <div class="menu-grid">${button('atlas', '天下图', 'compass')}${button('warPanel', '宗门战局', 'sword')}
        ${button('auction', '拍卖行', 'stones', '', openAuction(s) ? 'primary' : '')}${button('network', '人物关系', 'friends')}</div>
      <h3>本月见闻</h3>${w.news.map(line => `<p class="log">${esc(line)}</p>`).join('')}
      ${button('log', '游历手记', 'scroll')}`);
  }

  function warfare() {
    const s = getState();
    const w = s.world;
    const t = w.threat;
    const ours = holding(s);
    const income = ours.length * ECONOMY.mineIncome + w.branches.length * ECONOMY.branchIncome;
    const lord = t && HOUSES[t.from].lord;
    const parley = t && isMember(s) && w.mines[t.target].owner === 'cloud' ?
      `<small>与${label(lord)}好感达到 2 可议和。消耗 1 好感，双方从本月起停战三个月，期间不能互夺灵矿或攻山。</small>
      ${s.favor[lord] >= 2 ? button('parley', '议和撤兵', '', t.from) : button('friend', '拜访' + label(lord), '', lord)}` : '';
    const front = t ? `<div class="front"><b>${HOUSES[t.from].name}将袭${REGIONS[t.target].element}灵矿</b>
      <small>月底结算 · 攻 ${t.power} / 守 ${defense(s, t.target)} · ${t.power > defense(s, t.target) ? '守势不足' : '可守住'}</small>
      ${tileButton('cell', '前往战场', point(s, 'mine', t.target).index)}${parley}</div>` :
      `<p>${w.branches.length === 2 ? '两处分舵已立，六域归一。' : '本月暂无敌军来犯。'}</p>`;
    showSheet('宗门战局', `<div class="summary">
      <b>栖云宗　军资 ${w.supplies} · 灵矿 ${ours.length}/6</b>
      <small>分舵 ${w.branches.length}/2 · 按现有领地，月增军资 ${ours.length + ECONOMY.monthlySupply}、弟子分红 ${income} 灵石</small></div>
      ${!isMember(s) ? button('travel', '前往栖云宗拜师', 'lotus', 'sect', 'primary') : ''}
      ${front}
      <h3>各宗领地</h3>${Object.entries(HOUSES).map(([id, house]) => {
        const mines = holding(s, id);
        const conquered = w.branches.includes(id);
        const gate = id === 'cloud' ? button('travel', '回宗', '', 'sect') : tileButton('cell', conquered ? '分舵' : '山门', point(s, 'gate', id).index);
        return `<section class="house-block" style="--house:${house.color}">
          <div><b>${house.name} · ${label(house.lord)}</b>${gate}</div>
          ${w.peace[id] >= s.month ? `<small>与栖云宗停战至${dateLabel(w.peace[id])}底</small>` : ''}
          <div class="mine-list">${mines.map(key => tileButton('cell', REGIONS[key].element + '矿 · 守' + defense(s, key), point(s, 'mine', key).index)).join('') ||
            `<small>${conquered ? '已归入栖云宗' : '暂无灵矿'}</small>`}</div></section>`;
      }).join('')}
      <small>驻守方平局取胜。增兵每次花 1 军资，最多两层，自动守住一次消耗一层。金兰可额外助守 1 点，对方领兵时除外。军资每月最多补到 40。</small>
      <small>入宗后可争夺灵矿。累计贡献 100 且占两矿可攻山，破阵后连战掌门。夺矿与收服宗门会影响对方掌门及其亲友的好感。</small>`);
  }

  function warConfirm(action) {
    const s = getState();
    const cell = currentCell(s);
    const w = s.world;
    const defend = action === 'defend';
    const target = defend ? w.threat.from : cell.house || w.mines[cell.region].owner;
    const house = HOUSES[target];
    const affected = warWitnesses(s, target);
    const title = { raid: '争夺灵矿', defend: '迎击来敌', siege: '攻打山门' }[action];
    const cost = SUPPLY_COST[action];
    showSheet(title + ' · ' + pointName(cell), `<div class="detail">${cast(house.lord)}
      <div><b>${house.name} · ${label(house.lord)}</b>
      <small>需要军资 ${cost}，现有 ${w.supplies}</small></div></div>
      <p>${action === 'siege' ? '先破护阵再战掌门，中途不恢复气血。获胜后此地设为分舵，接管该宗灵矿。' :
        defend ? '亲自击退来犯之敌可保住灵矿。若落败，灵矿当场易主。' : `击败守将即可占矿。胜利后增加 ${ECONOMY.battleMerit} 贡献和 ${ECONOMY.battleMerit * 2} 灵石。`}</p>
      ${defend || !affected.length ? '' : `<small>获胜后好感各降 1 · ${affected.map(label).join('、')}</small>`}
      ${s.ally === house.lord ? '<small>同行者是对方掌门，本战不会助阵。</small>' : ''}
      <small>出征消耗不退，撤离后可以重新出征。</small>
      ${button(action, '出征', 'sword', '', 'primary')}`);
  }

  function auction() {
    const s = getState();
    const w = s.world;
    const a = w.auction;
    const live = openAuction(s);
    const local = s.place === 'town';
    const lot = lotDetails(s);
    const p = a.consignment;
    let sale = '';
    if (!local) sale = button('toAuction', '前往桃溪镇', 'boot', '', 'primary');
    else if (live && lot) {
      const status = a.leader ? `${label(a.leader)}出价 ${a.price} 灵石` : `起拍 ${lot.base} 灵石`;
      const rivals = auctionRivals(s).map(({ id, estimate }) =>
        `<button data-cmd="friend" data-id="${id}">${cast(id)}${label(id)}<small>${estimate === null ? '估价未知' : estimate < lot.base ? '无意竞拍' : '上限 ' + estimate}</small></button>`
      ).join('');
      sale = `<div class="lot"><small>第 ${a.index + 1} 件 / 共 3 件</small>
        <div class="detail">${icon(lot.art)}<div><b>${lot.name}</b><small>${lot.book && s.books[lot.id] ? '已习得，将化为 6 心得' : lot.hint}</small></div></div>
        <div class="rivals">${rivals}</div>
        <p>${status}</p><div class="actions">
          ${button('bid', '出价 ' + lot.next, '', lot.token, 'primary')}
          ${button('jumpBid', '跳价 ' + (lot.next + 2 * lot.step), '', lot.token)}
          ${button('passLot', '让拍', '', lot.token)}</div></div>
        <small>无人跟价便落槌，只在成交时扣款。好友会透露自己的出价上限，与陆行舟成为知己可看所有人的估价。跳价夺宝会伤好感，主动让拍可能增进交情。</small>`;
    } else if (live) sale = '<p>本场竞拍已结束，仍可处理寄拍。</p>';
    const consignment = p ? `<div class="task"><div>${CONSIGN[p.id].name} ×${CONSIGN[p.id].amount}<small>托管中 · 底价 ${p.reserve}</small></div>
        ${local ? button('withdraw', '撤拍') + (live ? button('hammer', '落槌', '', '', 'primary') : '') : ''}</div>` :
      a.sold ? '<small>本场寄拍已结算。</small>' : local ? button('lots', '选择寄拍物', 'bag') : '';
    showSheet('桃溪拍卖行', `<div class="summary"><b>${live ? '本月开拍' : dateLabel(a.month) + '开拍'}　灵石 ${s.stones}</b>
      <small>${a.lots.slice(a.index).map(key => LOTS[key].name).join(' · ') || '本场拍品已售罄'}</small></div>
      ${sale}<h3>寄拍 · 每场一件</h3>${consignment}
      <small>每年三、六、九、十二月开拍。可提前寄拍，错过本场会自动结算。成交抽佣 ${commissionFor(s)}%，流拍原物退还。</small>
      <small>道友拍下秘籍后会自行修习。与其好感达到 2，可当面请教。点击道友头像查看藏书和行踪。</small>
      ${w.history.length ? '<h3>成交簿</h3>' : ''}${w.history.map(text => `<small class="log">${esc(text)}</small>`).join('')}`);
  }

  function chooseLot() {
    const s = getState();
    showSheet('寄拍 · 选择底价', `<p>每行两档底价，高价更容易流拍。寄拍时先收走物品，可在落槌前撤拍。</p>
      ${Object.entries(CONSIGN).map(([id, item]) => {
        const count = id === 'jade' ? s.world.jade : s.bag[id];
        return `<div class="task"><div><b>${item.name} ×${item.amount}</b><small>现有 ${count}</small></div>
          ${button('consign', item.base, '', id, 'primary')}${button('reserve', Math.round(item.base * 1.4), '', id)}</div>`;
      }).join('')}${button('auction', '回到拍卖行')}`);
  }

  function network(id = 'hero') {
    const s = getState();
    const focus = id || 'hero';
    const w = s.world;
    const peers = ['hero', ...PEOPLE].filter(key => key !== focus);
    const positions = [[50, 14], [84, 32], [84, 68], [50, 86], [16, 68], [16, 32]];
    const lines = [];
    const nodes = peers.map((key, i) => {
      const [x, y] = positions[i];
      const score = relation(s, focus, key);
      const color = score < 0 ? '#b93420' : score > 0 ? '#398062' : '#97734d';
      const bond = (key === 'hero' && w.sworn === focus) || (focus === 'hero' && key === w.sworn);
      lines.push(`<line x1="50" y1="50" x2="${x}" y2="${y}" stroke="${color}" stroke-width="${0.45 + Math.abs(score) * 0.32}"
        stroke-dasharray="${score <= 0 ? '2 1.3' : 'none'}"/>`);
      return `<button class="person-node" data-cmd="network" data-id="${key}" style="left:${x}%;top:${y}%;--bond:${color}">
        ${cast(key === 'hero' ? 'portrait' : key)}<b>${label(key)}</b><small>${bond ? '金兰' : tieName(score)} ${score > 0 ? '+' : ''}${score}</small></button>`;
    }).join('');
    const social = w.sworn && w.sworn !== focus && focus !== 'hero' && !w.social;
    const hostile = social && relation(s, w.sworn, focus) < 0;
    const interact = social && (hostile || s.favor[focus] < 3) ? button(hostile ? 'mediate' : 'introduce',
      hostile ? '出面调停' : '请金兰引荐', 'friends', focus) : '';
    const visit = focus === 'hero' ? button('tab', '道友名册', 'friends', 'friends') : button('friend', '拜访' + label(focus), '', focus, 'primary');
    const site = focus !== 'hero' && whereabouts(s, focus);
    showSheet('人物关系 · ' + label(focus), `<div class="network">
      <svg aria-hidden="true" viewBox="0 0 100 100">${lines.join('')}</svg>${nodes}
      <div class="person-node focus">${cast(focus === 'hero' ? 'portrait' : focus)}<b>${label(focus)}</b></div></div>
      <small>点头像查看对方的交情。绿线为友，红线为敌，线越粗关系越深。</small>
      ${site ? tileButton('cell', '天下图定位 · ' + site.name, site.index) : ''}
      <div class="actions">${visit}${interact}</div>
      <p>${w.sworn ? `金兰 · ${label(w.sworn)}。${w.social ? '本月已托付过。' : '每月可以引荐或调停一次。'}` : '与一位知己结义，可请其引荐、助守矿脉，或调解其与别人的嫌隙。'}</p>
      ${interact ? `<small>${hostile ? '调停使双方交情 +2' : '引荐使双方交情 +1'}，你与${label(focus)}好感 +1，交情和好感最高为 3。</small>` : ''}
      ${focus === 'hero' ? '' : button('network', '回到沙沙的关系图', '', 'hero')}`);
  }

  function pact(id) {
    const s = getState();
    const isSworn = s.world.sworn === id;
    const peers = PEOPLE.filter(key => key !== id && relation(s, id, key) >= 2 && s.favor[key] < 3);
    const text = isSworn ? '解契会使你们的好感降低 2 点，失去引荐和助守。' :
      `与${label(id)}结为金兰，${peers.length ? peers.map(label).join('、') + '对你的好感各升 1 点。' : '可以互相引荐。'}只能结义一人，好感降至 0 时解契。`;
    showSheet(isSworn ? '解除金兰契' : '义结金兰', `<div class="detail">${cast(id)}<p>${text}</p></div>
      <div class="actions">${button('friend', '再想想', '', id)}${button(isSworn ? 'part' : 'swear', isSworn ? '确认解契' : '结义', '', id, 'primary')}</div>`);
  }

  return { drawAtlas, cellPage, atCell, guide, news, warfare, warConfirm, auction, chooseLot, network, pact };
}
