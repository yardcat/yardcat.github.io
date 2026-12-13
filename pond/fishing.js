import { waters, methods, species, gear, guest, dishPrice, basketValue, fame } from './fishery.mjs?v=1.0.0';

const tabs = ['垂钓', '鱼篓', '食堂', '升级'];
const total = values => values.reduce((n, value) => n + value, 0);
const habitats = ['河鱼', '海鱼'];

function art({ id, color, height: h }) {
  const sword = id === 15;
  const pattern = [3, 6, 7, 13].includes(id)
    ? '<path d="M36 -4h1m8 5h1m9 -7h1m7 9h1m7 -6h1" stroke="#372817" stroke-width="4" stroke-linecap="round" opacity=".46"/>'
    : [2, 5, 9, 12].includes(id)
      ? '<path d="M34 -10l6 13m7 -16 5 15m7 -14 5 13m6 -10 4 10" stroke="#28372b" stroke-width="4" opacity=".34"/>'
      : '<path d="M29 1Q54 -5 85 0" fill="none" stroke="#ffdc8d" stroke-width="2"/>';
  return `<svg class="fish-art" viewBox="-12 -33 128 66" aria-hidden="true" fill="${color}">
    <path d="M32 -8Q51 ${sword ? -50 : -h - 12} 69 -9L74 9 60 17 43 9Z"/>
    <path d="M81 0Q97 -5 111 -17L105 0 111 17Q95 6 81 0"/>
    <path d="M3 1Q29 ${-2*h} 90 0Q35 ${2*h} 3 1"/>
    <path d="M4 2Q31 7 89 0Q35 ${2*h} 4 2" fill="#fff4d2" opacity=".72"/>
    ${pattern}<path d="M32 1l16 13 6-6Z" stroke="#fff6df" stroke-width=".7"/>
    <path d="M26 -7q5 8-2 14" fill="none" stroke="#352610" opacity=".5"/>
    <circle cx="17" cy="-2" r="3.4" fill="#212b29" stroke="#fff7ce" stroke-width="1.5"/>
    ${sword ? '<path d="M9 -2L-12 2 9 2Z"/>' : ''}
    ${id === 2 ? '<path d="M6 2q-9 12 3 14M9 4q1 14 13 13" fill="none" stroke="#583619"/>' : ''}
  </svg>`;
}

function button(key, label, options = '') {
  return `<button type="button" data-fish="${key}" ${options}>${label}</button>`;
}
const active = value => `aria-pressed="${value}"`;
const primary = 'class="primary"';

export function createFishing(panel, { read, mode, commit, drop }) {
  let tab = 0;
  let spot = 0;
  let choice = 0;
  let receipt;
  let style = 0;
  let phase = '';
  let timer;
  let busy = false;
  let result;
  let confirmSale = false;
  let relaxed = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function cancelCast() {
    clearTimeout(timer);
    phase = '';
  }

  function lake(s) {
    const fish = result && species[result.id];
    const badge = fish ? `<div class="landing">${art(fish)}<b>${result.first ? '初遇 · ' : ''}${fish.name} × ${result.amount}</b>
      <span>每条 ${fish.price} 渔钱</span></div>` : '<i class="float"></i>';
    const pool = species.filter(f => f.spot === spot && f.level <= s.levels[0]);
    return `<div class="f-row spots">${waters.map((name, i) => button('spot-'+i, name, active(spot === i))).join('')}</div>
      <div class="vista ${spot ? 'sea' : 'river'} ${phase}">${badge}</div>
      <div class="f-row stats"><span>${gear[0].tiers[s.levels[0]-1]} · 可钓 ${pool.length} 种</span>
      ${button('relax', relaxed ? '悠闲模式 · 不限时' : '切换悠闲模式', active(relaxed))}</div>
      ${button('cast', phase === 'wait' ? '等鱼儿咬钩…' : phase === 'bite' ? '咬钩了，快提竿！' : fish ? '再抛一竿' : '抛竿', primary)}
      ${fish ? `<div class="f-row actions">${button('sell-'+fish.id, '卖一条 ＋'+fish.price)}${button('dish-'+fish.id, '带去食堂')}</div>` :
        '<p class="guide">抛竿免费。等鱼漂下沉、按钮变橙再提竿。<br>钓到的鱼能卖钱，也能做菜招待客人。</p>'}`;
  }

  function basket(s) {
    const value = basketValue(s);
    return `<div class="f-row stats"><b>图鉴 ${s.caught.filter(Boolean).length} / ${species.length}</b>
      ${value ? button('all', (confirmSale ? '确认清空鱼篓 ＋' : '全部卖出 ＋') + value) : '鱼篓空空'}</div>
      ${waters.map((name, i) => `<h3>${name} · ${habitats[i]}</h3>
        ${species.filter(f => f.spot === i).map(f => `<div class="f-row stock ${s.caught[f.id] ? '' : 'unknown'}">
        ${art(f)}<div><b>${f.name} × ${s.stock[f.id]}</b><small>${f.price} 渔钱 / 条</small></div>
        ${s.stock[f.id] ? button('sell-'+f.id, '卖一条') + button('dish-'+f.id, '做菜') :
          `<small>${f.level > s.levels[0] ? f.level + ' 级竿解锁' : s.caught[f.id] ? '累计 '+s.caught[f.id]+' 条' : '未钓到'}</small>`}</div>`).join('')}`).join('')}`;
  }

  function kitchen(s) {
    const order = guest(s);
    const available = species.filter(f => s.stock[f.id]);
    if (!s.stock[choice]) choice = available[0]?.id;
    const fish = species[choice];
    const cookbook = `<details class="cookbook"><summary>招牌菜谱 · ${s.recipes.filter(Boolean).length} / ${species.length}</summary>
      <p>首次按招牌做法上菜，额外奖励 25 渔钱，已计入报价。</p>
      ${species.map(f => `<div class="f-row"><span>${methods[f.style]}${f.name}</span><b>${s.recipes[f.id] ? '已点亮' : habitats[f.spot]+' · '+f.level+' 级竿'}</b></div>`).join('')}
      </details>`;
    const plate = receipt ? `<div class="plate">${art(receipt.fish)}<i></i></div>` : '';
    return `<div class="vista diner">${plate}<div><b>${order.name}</b><br>${order.line}</div></div>
      <div class="f-row stats"><b>已招待 ${s.served} 位</b>口碑加价 ${fame(s)*10}% · ${fame(s) === 5 ? '满级' : '再接待 '+(5-s.served%5)+' 位提升'}</div>
      ${!fish ? button('tab-0', '去钓鱼备菜', primary) : `<h3>挑鱼 · ${habitats[order.spot]}加价 30%</h3>
        <div class="ingredients">${available.map(f => button('pick-'+f.id, art(f)+f.name+' ×'+s.stock[f.id], active(choice === f.id))).join('')}</div>
        <h3>做法 · 客人爱${methods[order.style]}，加价 40%</h3>
        <div class="f-row methods">${methods.map((m,i) => button('style-'+i, m+'<br>＋'+dishPrice(s, fish, i), active(style === i))).join('')}</div>
        <p class="guide">${fish.name}最适合${methods[fish.style]}，额外加价 20%${s.recipes[fish.id] ? '' : '，首次再奖 25 渔钱'}</p>
        ${button('cook', '上菜 · '+methods[style]+fish.name+' ＋'+dishPrice(s, fish, style), primary)}`}${cookbook}`;
  }

  function shop(s) {
    return gear.map(({ name, tiers, costs }, i) => {
      const level = s.levels[i];
      const cost = costs[level-1];
      const next = Math.min(level+1, tiers.length);
      const benefit = [
        (cost ? '解锁 ' : '可钓 ') + species.filter(f => f.level === next).map(f => f.name).join('、'),
        '提竿时间 '+(2+(next-1)*.5)+' 秒，双鱼概率 '+(next-1)*10+'%',
        '每道菜的基础售价为鲜鱼的 '+(130+(next-1)*20)+'%',
      ][i];
      return `<section class="equipment"><div class="f-row"><b>${name} · ${tiers[level-1]}</b><span>${level} / ${tiers.length} 级</span></div>
        <p>${cost ? '下一级' : '已满级'} · ${benefit}</p>
        ${cost ? button('upgrade-'+i, '换'+tiers[level]+' · '+cost+' 渔钱'+(s.coins < cost ? '（还差 '+(cost-s.coins)+'）' : ''), s.coins < cost ? 'disabled' : primary) : ''}</section>`;
    }).join('');
  }

  function render(message = '', focus = '') {
    const s = read();
    const key = focus || document.activeElement?.dataset.fish;
    panel.dataset.fishingTab = tab;
    panel.innerHTML = `<div class="f-row purse"><span>${mode()} · 鱼篓 ${total(s.stock)} 条</span><b>${s.coins} 渔钱</b></div>
      <div class="f-row tabs">${tabs.map((name,i) => button('tab-'+i, name, active(i === tab))).join('')}</div>
      <p class="note" role="status"></p>
      ${[lake, basket, kitchen, shop][tab](s)}`;
    panel.querySelector('.note').textContent = message;
    if (key) panel.querySelector('[data-fish="'+key+'"]')?.focus({ preventScroll: true });
  }

  function cast() {
    if (phase === 'bite') {
      cancelCast();
      return trade({ op: 'catch', spot });
    }
    if (phase === 'wait') {
      cancelCast();
      render('提早了，鱼饵还在，再试一次。', 'cast');
      return;
    }
    result = null;
    phase = 'wait';
    drop(320);
    render('看好鱼漂…', 'cast');
    timer = setTimeout(() => {
      phase = 'bite';
      drop(880);
      const seconds = 2 + (read().levels[1]-1)*.5;
      render(relaxed ? '鱼咬钩了，随时可以提竿！' : '鱼儿上钩了！'+seconds+' 秒内提竿。');
      if (!relaxed) timer = setTimeout(() => {
        cancelCast();
        render('鱼跑啦，下一竿试试悠闲模式。');
      }, seconds*1000);
    }, 900 + Math.random()*1600);
  }

  async function trade(command) {
    const before = read();
    const coins = before.coins;
    const caught = before.caught.slice();
    const order = guest(before);
    const debut = command.op === 'cook' && !before.recipes[command.id] && command.style === species[command.id].style;
    busy = true;
    panel.querySelector('.note').textContent = '正在记账…';
    const ok = await commit({ action: 'fishery', ...command });
    busy = false;
    if (!panel.closest('dialog[open].fishing')) return;
    if (!ok) {
      const text = panel.querySelector('.note').textContent;
      render(text === '正在记账…' ? '库存或渔钱不足，请重新选择。' : text);
      return;
    }
    const s = read();
    const income = s.coins - coins;
    let message = '鲜鱼售出，收入 '+income+' 渔钱';
    result = null;
    if (command.op === 'catch') {
      const id = s.caught.findIndex((n,i) => n > caught[i]);
      if (id < 0) return render('未收到渔获，请稍后再试。');
      result = { id, first: !caught[id], amount: s.caught[id]-caught[id] };
      message = species[id].name+' × '+result.amount+' 已放入鱼篓';
    } else if (command.op === 'upgrade') {
      message = '已换上'+gear[command.id].tiers[s.levels[command.id]-1];
    } else if (command.op === 'cook') {
      receipt = { fish: species[command.id] };
      const pleased = order.style === command.style && receipt.fish.spot === order.spot;
      message = order.name + (pleased ? '「正合我意！」' : '「多谢款待！」')+' ＋'+income+' 渔钱';
      if (debut) message += ' · 新招牌「'+methods[command.style]+receipt.fish.name+'」';
      panel.closest('dialog').scrollTop = 0;
      style = guest(s).style;
    }
    drop(590);
    render(message, tab === 0 ? 'cast' : '');
  }

  panel.addEventListener('click', event => {
    const target = event.target.closest('[data-fish]');
    if (!target || busy) return;
    const [key, index] = target.dataset.fish.split('-');
    const id = Number(index);
    receipt = null;
    if (key === 'cast') return cast();
    cancelCast();
    if (key !== 'all') confirmSale = false;
    if (key === 'all') {
      if (!confirmSale) {
        confirmSale = true;
        return render('将卖掉所有食材。切换页面可取消。');
      }
      confirmSale = false;
      return trade({ op: 'sellAll' });
    }
    if (key === 'sell' || key === 'upgrade') return trade({ op: key, id });
    if (key === 'cook') return trade({ op: 'cook', id: choice, style });
    if (key === 'tab' || key === 'dish') {
      tab = key === 'dish' ? 2 : id;
      if (key === 'dish') choice = id;
      if (tab === 2) {
        const s = read();
        const order = guest(s);
        if (key === 'tab') choice = species.find(f => s.stock[f.id] && f.spot === order.spot)?.id;
        style = order.style;
      }
      panel.closest('dialog').scrollTop = 0;
    }
    if (key === 'spot') spot = id;
    if (key === 'relax') relaxed = !relaxed;
    if (key === 'pick') choice = id;
    if (key === 'style') style = id;
    result = null;
    render();
  });

  return {
    open() {
      panel.closest('dialog').scrollTop = 0;
      receipt = null;
      tab = 0;
      cancelCast();
      result = null;
      confirmSale = false;
      render();
    },
    refresh() {
      receipt = null;
      cancelCast();
      result = null;
      confirmSale = false;
      render();
    },
    stop() {
      cancelCast();
      delete panel.dataset.fishingTab;
    },
  };
}
