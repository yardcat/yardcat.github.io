import { waters, methods, species, gear, guest, dishPrice, basketValue, fame } from './fishery.mjs?v=1.2.0';
import { pairPanel, randomId } from './together.js?v=1.1.0';

const total = values => values.reduce((n, value) => n + value, 0);
const habitats = ['河鱼', '海鱼'];
const actionName = {
  ready: '抛竿', air: '抛线中', wait: '收回鱼饵', bite: '提竿！', reel: '按住收线', saving: '收鱼中',
  landed: '再抛一竿', menu: '开始料理', prep: '把鱼下锅', season: '调味', heat: '按住加火',
  turn: '翻面', finish: '按住收火', plate: '上菜', serving: '上菜中', thanks: '迎接下一位',
};
const season = ['撒姜葱 · 盖笼', '沿锅边淋酱', '均匀撒海盐'];
const turn = ['揭盖 · 挑去姜丝', '舀汁浇鱼', '夹起翻面'];
const held = ['reel','heat','finish'];
const locked = ['air','saving','serving'];
const active = value => 'aria-pressed="'+value+'"';
function button(key, label, options = '') {
  return '<button type="button" data-fish="'+key+'" '+options+'>'+label+'</button>';
}

function basket(s, confirmSale) {
  const value = basketValue(s);
  return '<div class="f-row stats"><b>图鉴 '+s.caught.filter(Boolean).length+' / '+species.length+'</b>'+
    (value ? button('all',(confirmSale ? '确认清空鱼篓 ＋' : '全部卖出 ＋')+value) : '鱼篓空空')+'</div>'+
    waters.map((name,i) => '<h3>'+name+' · '+habitats[i]+'</h3>'+species.filter(f => f.spot === i).map(f =>
      '<div class="f-row stock"><i style="--scale:'+f.color+'"></i><div><b>'+f.name+' × '+s.stock[f.id]+'</b><small>'+f.price+' 渔钱 / 条</small></div>'+
      (s.stock[f.id] ? button('sell-'+f.id,'卖一条')+button('dish-'+f.id,'做菜') :
        '<small>'+(f.level > s.levels[0] ? f.level+' 级竿解锁' : s.caught[f.id] ? '累计 '+s.caught[f.id]+' 条' : '未钓到')+'</small>')+'</div>'
    ).join('')).join('');
}

function cookbook(s) {
  return '<h3>招牌菜谱 · '+s.recipes.filter(Boolean).length+' / '+species.length+'</h3>'+
    '<p>已招待 '+s.served+' 位，口碑加价 '+fame(s)*10+'%。'+(fame(s) < 5 ? '再接待 '+(5-s.served%5)+' 位提升口碑。' : '口碑已满。')+'</p>'+
    '<p>鱼种合意加价 30%，做法合意加价 40%。按招牌做法加价 20%，首次再奖 25 渔钱。报价已含奖励。</p>'+
    species.map(f => '<div class="f-row stock"><b>'+methods[f.style]+f.name+'</b><span>'+(s.recipes[f.id] ? '已点亮' : habitats[f.spot]+' · '+f.level+' 级竿')+'</span></div>').join('');
}

function shop(s) {
  return gear.map(({ name, tiers, costs }, i) => {
    const level = s.levels[i], cost = costs[level-1], next = Math.min(level+1,tiers.length);
    const benefit = [
      (cost ? '解锁 ' : '可钓 ') + species.filter(f => f.level === next).map(f => f.name).join('、'),
      '提竿时间 '+(2+(next-1)*.5)+' 秒，双鱼概率 '+(next-1)*10+'%',
      '每道菜的基础售价为鲜鱼的 '+(130+(next-1)*20)+'%',
    ][i];
    return '<section class="equipment"><div class="f-row"><b>'+name+' · '+tiers[level-1]+'</b><span>'+level+' / '+tiers.length+' 级</span></div>'+
      '<p>'+(cost ? '下一级' : '已满级')+' · '+benefit+'</p>'+
      (cost ? button('upgrade-'+i,'换'+tiers[level]+' · '+cost+' 渔钱'+(s.coins < cost ? '（还差 '+(cost-s.coins)+'）' : ''),s.coins < cost ? 'disabled' : 'class="buy"') : '')+'</section>';
  }).join('');
}

export function createFishing(panel, { read, together, commit, drop }) {
  const dialog = panel.closest('dialog');
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.className = 'f-world';
  canvas.setAttribute('aria-label','第一视角。拖动转头，WASD 行走，方向键调整视线，空格操作，Home 回正。');
  const state = {
    spot: 0, place: 0, phase: 'ready', sheet: '', result: null, greeted: -10, spin: 0,
    holding: false, drag: 0, release: 0, progress: 0, age: 0, tension: 0, choice: -1, style: 0,
    relaxed: matchMedia('(prefers-reduced-motion: reduce)').matches, peer: false, wave: 0,
  };
  let world, session = 0, busy = false, confirmSale = false, wait = 0;
  let controls, bar, note, drawer, tray, meter, stress;
  let unavailable = false, loading = false, slip = 0, receipt = '', noteTime = 0;

  function announce(text, duration = 4.3) {
    note.textContent = text;
    noteTime = duration;
  }

  function phase(name) {
    state.phase = name;
    state.age = state.drag = 0;
    state.holding = false;
  }

  function station(place, choice) {
    world?.cancelInput();
    const s = read(), order = guest(s);
    state.levels = s.levels.slice();
    state.customer = s.served;
    state.place = place;
    state.choice = s.stock[choice] ? choice : (species.find(f => s.stock[f.id] && f.spot === order.spot) || species.find(f => s.stock[f.id]))?.id ?? -1;
    state.style = order.style;
    state.result = null;
    state.sheet = '';
    state.progress = state.tension = state.spin = state.release = slip = 0;
    confirmSale = false;
    phase(place ? 'menu' : 'ready');
  }

  function fishControls(s) {
    const { phase: p, result, relaxed, spot } = state;
    const fish = result && species[result.id];
    const type = gear[0].tiers[s.levels[0]-1];
    const amount = species.filter(f => f.spot === spot && f.level <= s.levels[0]).length;
    const guide = {
      ready: state.peer ? '点同伴的小船挥手 · 点水面抛竿' : '拖动看四周，点水面抛竿 · 摇杆或 WASD 移动',
      air: '鱼饵飞向水面…', wait: '看好浮漂，等它沉下去再提竿',
      bite: relaxed ? '鱼咬钩了，随时可以提竿' : '向上划或点水面，快提竿！',
      reel: relaxed ? '正在慢慢收线…' : '按住收线，张力变红时松一松',
      landed: fish && (result.first ? '初遇 · ' : '')+fish.name+' × '+result.amount+'　每条 '+fish.price+' 渔钱',
      saving: '正在放入鱼篓…',
    }[p];
    const top = '<div class="f-locations">'+waters.map((name,i) => button('spot-'+i,name,active(spot === i))).join('')+'</div>'+
      '<div class="f-sub">'+button('relax',relaxed ? '悠闲 · 不限时' : '悠闲模式',active(relaxed))+
      button('reset','回正')+'</div>';
    const actions = fish && s.stock[fish.id] ? '<div class="f-options">'+button('sell-'+fish.id,'卖一条 ＋'+fish.price)+button('dish-'+fish.id,'带去食堂')+'</div>' : '';
    return { top, guide, actions, caption: p === 'ready' ? type+' · 可钓 '+amount+' 种' : p === 'landed' ? '拖动查看渔获' : '', label: p === 'reel' && relaxed ? '自动收线' : actionName[p] };
  }

  function diningControls(s) {
    const { phase: p, choice, style } = state;
    const order = guest(s), fish = species[choice];
    const menu = p === 'menu', done = p === 'thanks';
    const top = '<div class="f-order"><b>'+(done ? receipt : order.name)+'</b>'+
      (menu ? '<span>'+order.line+'</span>' : !done ? '<span>'+methods[style]+fish.name+'</span>' : '')+'</div>'+
      (menu ? '<div class="f-sub">'+button('book','菜谱 · '+s.recipes.filter(Boolean).length+'/'+species.length)+button('reset','回正')+'</div>' :
        done ? '' : '<div class="f-sub">'+button('restart','重新选菜')+'</div>');
    let actions = '', caption = '', label = actionName[p];
    if (menu && fish) {
      const available = species.filter(f => s.stock[f.id]);
      // 只有一种食材时直接放上案板，给竖屏留出看鱼的位置。
      actions = (available.length > 1 ? '<div class="f-options ingredients">'+available.map(f =>
        button('pick-'+f.id,f.name+' ×'+s.stock[f.id],active(f.id === choice))).join('')+'</div>' : '')+
        '<div class="f-options methods">'+methods.map((m,i) => button('style-'+i,m+' ＋'+dishPrice(s,fish,i),active(style === i))).join('')+'</div>';
      caption = fish.name+' ×'+s.stock[fish.id]+' · 招牌做法 '+methods[fish.style];
    }
    const guide = {
      menu: fish ? '' : '还没有食材，去'+waters[order.spot]+'钓条'+habitats[order.spot]+'吧',
      prep: '把案板上的鱼向上推，或轻点鱼身', season: '点锅调味 · '+season[style],
      heat: '按住灶台加火，松手可暂停', turn: '轻点或向上划 · '+turn[style],
      finish: ['按住灶台蒸至熟透','按住灶台把酱汁收浓','按住灶台烤香另一面'][style],
      plate: '将盘子推向食客，或点食客上菜', serving: '正在上菜…', thanks: '已招待 '+s.served+' 位 · 口碑加价 '+fame(s)*10+'%',
    }[p];
    if (menu && !fish) label = '去钓鱼备菜';
    if (p === 'season') label = season[style];
    if (p === 'turn') label = turn[style];
    if (p === 'plate') label = '上菜 · ＋'+dishPrice(s,fish,style)+' 渔钱';
    return { top, guide, actions, caption, label };
  }

  function badge() {
    return together.peer ? '同伴在线 ♡' : '渔记';
  }

  function render(message = '', focus = '') {
    const s = read();
    state.peer = together.peer;
    const { place, sheet, phase: p } = state;
    const prev = focus || document.activeElement?.dataset.fish;
    panel.dataset.phase = p;
    panel.dataset.place = place;
    canvas.inert = !!sheet;
    bar.innerHTML = '<div class="f-nav">'+button('spotview','垂钓',active(!place && !sheet))+
      button('dine','食堂',active(place && !sheet))+button('basket','鱼篓 '+total(s.stock),active(sheet === 'basket'))+
      button('shop','升级',active(sheet === 'shop'))+'</div><div class="purse"><b>'+s.coins+' 渔钱</b></div>'+
      button('pair',badge(),'class="pair-badge" aria-label="两个人的渔记，'+badge()+'"');
    controls.hidden = tray.hidden = !!sheet || loading || unavailable;
    const view = place ? diningControls(s) : fishControls(s);
    tray.innerHTML = view.top;
    const gauge = p === 'reel' || ['heat','turn','finish'].includes(p);
    const hold = held.includes(p) && !(p === 'reel' && state.relaxed);
    controls.innerHTML = (view.guide ? '<div class="f-hint" role="status">'+view.guide+'</div>' : '')+view.actions+
      (gauge ? '<div class="f-gauge"><label>'+(place ? '火候' : '收线')+'<progress max="1" value="'+state.progress+'"></progress></label>'+
        (!place ? '<label>张力<progress class="stress" max="1" value="'+state.tension+'"></progress></label>' : '')+'</div>' : '')+
      '<div class="f-primary">'+(view.caption ? '<span>'+view.caption+'</span>' : '')+
      button('action',view.label,'class="primary" '+(hold ? 'data-hold ' : '')+(locked.includes(p) || (p === 'reel' && state.relaxed) ? 'disabled' : ''))+'</div>';
    meter = controls.querySelector('progress');
    stress = controls.querySelector('.stress');
    drawer.hidden = !sheet;
    if (sheet) {
      const offset = drawer.dataset.open === sheet ? drawer.scrollTop : 0;
      const heading = { basket: '共同鱼篓', shop: '共用渔具', book: '食堂菜谱', pair: '我们的方塘' };
      drawer.innerHTML = '<div class="f-row drawer-heading"><b>'+heading[sheet]+'</b>'+button('back','收起 ↑')+'</div>'+
        (sheet === 'basket' ? basket(s,confirmSale) : sheet === 'shop' ? shop(s) : sheet === 'book' ? cookbook(s) : pairPanel(together,s,true));
      drawer.scrollTop = offset;
    }
    drawer.dataset.open = sheet;
    panel.querySelector('.f-stick').hidden = sheet || loading || unavailable || p !== 'ready';
    panel.querySelector('.f-target').hidden = sheet || loading || unavailable || p !== 'ready';
    announce(message || (loading ? '正在搭建水岸…' : unavailable ? '无法进入三维场景，请开启 WebGL 2 后重新进入。' : ''),unavailable || loading ? Infinity : 4.3);
    const target = prev && panel.querySelector('[data-fish="'+prev+'"]');
    if (target && !target.disabled && !target.closest('[hidden]')) target.focus({ preventScroll: true });
    else if (!sheet && !loading && !unavailable && !canvas.matches(':focus')) canvas.focus({ preventScroll: true });
    if (p === 'menu') {
      const picked = controls.querySelector('.ingredients [aria-pressed="true"]');
      if (picked) picked.parentNode.scrollLeft = picked.offsetLeft-picked.parentNode.clientWidth*.5+picked.offsetWidth*.5;
    }
  }

  function advance(dt) {
    const s = state;
    if (noteTime > 0 && !busy && (noteTime -= dt) <= 0) note.textContent = '';
    if (s.sheet || busy || loading || unavailable) return;
    s.age += dt;
    const p = s.phase;
    if (p === 'air' && s.age >= .66) {
      phase('wait');
      drop(320);
      render();
    } else if (p === 'wait' && s.age >= wait) {
      phase('bite');
      drop(880);
      render();
    } else if (p === 'bite' && !s.relaxed && s.age >= 2+(s.levels[1]-1)*.5) {
      phase('ready');
      render('鱼跑啦。开启悠闲模式就能不限时提竿。');
    } else if (p === 'reel') {
      slip = Math.max(0,slip-dt);
      const winding = s.relaxed || (s.holding && !slip);
      s.tension = s.relaxed ? .38 : Math.max(.09,s.tension+dt*(winding ? .75+.17*Math.sin(s.age*6) : -1.24));
      if (s.tension >= 1) {
        s.tension = 1;
        slip = .64;
        s.progress = Math.max(0,s.progress-.09);
        announce('鱼线绷得太紧，先松一下',1);
      }
      if (winding) s.progress = Math.min(1,s.progress+dt*(.39+.022*s.levels[1]));
      if (s.progress >= 1) {
        phase('saving');
        render();
        trade({ op: 'catch', spot: s.spot, ticket: randomId() });
      }
    } else if (p === 'heat' || p === 'finish') {
      const goal = p === 'heat' ? .5 : 1;
      if (s.holding && s.age > .49) s.progress = Math.min(goal,s.progress+dt*.415);
      if (s.progress >= goal) {
        phase(goal === 1 ? 'plate' : 'turn');
        drop(goal === 1 ? 709 : 485);
        render();
      }
    }
    if (meter) meter.value = s.progress;
    if (stress) {
      stress.value = s.tension;
      stress.classList.toggle('taut',s.tension > .73);
    }
  }

  function act(event, distance = 0) {
    if (state.sheet || busy || loading || unavailable) return;
    if (!together.ready) {
      together.sync();
      return announce('正在读取共同鱼篓，请稍后再试。');
    }
    const p = state.phase;
    if (locked.includes(p) || held.includes(p)) return;
    state.release = distance;
    if (p === 'ready' || p === 'landed') {
      const cast = world.cast(event);
      if (cast === null) return;
      if (!cast) return announce('选一处开阔水面，或点下方抛竿');
      state.result = null;
      state.tension = state.progress = state.spin = slip = 0;
      wait = 1+Math.random()*1.72;
      phase('air');
    } else if (p === 'wait') {
      phase('ready');
      return render('提早了，鱼饵还在，再试一次。');
    } else if (p === 'bite') {
      phase('reel');
      state.tension = .26;
    } else if (p === 'menu' && !read().stock[state.choice]) {
      state.spot = guest(read()).spot;
      station(0);
    } else if (p === 'plate') {
      phase('serving');
      render();
      return trade({ op: 'cook', id: state.choice, style: state.style });
    } else if (p === 'thanks') station(1);
    else phase(({ menu: 'prep', prep: 'season', season: 'heat', turn: 'finish' })[p]);
    drop(411);
    render();
  }

  async function trade(command) {
    const token = session;
    const before = read();
    const order = guest(before);
    busy = true;
    announce('正在记账…');
    const result = await commit({ action: 'fishery', ...command });
    busy = false;
    if (token !== session || !dialog.open) return;
    const s = read();
    if (!result) {
      if (state.phase === 'saving') phase('ready');
      if (state.phase === 'serving') phase('plate');
      return reconcile(note.textContent === '正在记账…' ? '库存或渔钱不足，请重新选择。' : note.textContent);
    }
    const income = result.coins;
    let message = '鲜鱼售出，收入 '+income+' 渔钱';
    if (command.op === 'catch') {
      // 两人同时收线时，累计数量可能包含了对方的鱼，只展示本次回执。
      state.levels = s.levels.slice();
      state.result = result;
      phase('landed');
      message = '';
    } else if (command.op === 'cook') {
      const fish = species[command.id];
      const pleased = order.style === command.style && fish.spot === order.spot;
      receipt = order.name+(pleased ? '「正合我意！」' : '「多谢款待！」')+' ＋'+income+' 渔钱';
      phase('thanks');
      message = result.debut ? '新招牌 · '+methods[command.style]+fish.name : '';
    } else if (command.op === 'wave') {
      message = '向同伴挥了挥手 ♡';
      state.sheet = '';
    } else {
      const sheet = state.sheet;
      station(state.place);
      state.sheet = sheet;
      if (command.op === 'upgrade') message = '已换上'+gear[command.id].tiers[s.levels[command.id]-1];
    }
    drop(590);
    render(message);
  }

  function reconcile(message = '') {
    const s = read();
    state.levels = s.levels.slice();
    confirmSale = false;
    // 同伴钓鱼时保留当前的抛竿、火候和视角。只有换了食客或食材已用完才重选。
    if (state.place && state.phase !== 'thanks' &&
        (state.customer !== s.served || !s.stock[state.choice])) {
      const sheet = state.sheet;
      const interrupted = state.phase !== 'menu';
      station(1);
      state.sheet = sheet;
      if (interrupted) message = '客人或食材有变化，请重新选菜。';
    }
    render(message);
  }

  function closeSheet() {
    state.sheet = '';
    confirmSale = false;
    render();
  }

  function greet() {
    const order = guest(read());
    announce(order.name+'想吃'+methods[order.style]+habitats[order.spot]);
    drop(606);
  }

  function enter(destination) {
    if (destination === 'wave') return trade({ op: 'wave' });
    if (destination === 'basket') {
      world.cancelInput();
      state.sheet = 'basket';
      render('', 'back');
    } else {
      station(1);
      render();
    }
  }

  panel.addEventListener('click', event => {
    const target = event.target.closest('[data-fish]');
    if (!target || busy) return;
    const [key,index] = target.dataset.fish.split('-');
    const id = Number(index);
    if (key === 'wave') return trade({ op: 'wave' });
    if (key === 'action') return act();
    if (key === 'reset') return world?.reset();
    if (key !== 'all') confirmSale = false;
    if (['basket','shop','book','pair'].includes(key)) {
      world?.cancelInput();
      if (state.sheet === key) return closeSheet();
      state.sheet = key;
      return render('', 'back');
    }
    if (key === 'back') return closeSheet();
    if (key === 'all') {
      if (!confirmSale) {
        confirmSale = true;
        return render('将卖掉所有食材，收起鱼篓可取消。');
      }
      confirmSale = false;
      return trade({ op: 'sellAll' });
    }
    if (key === 'sell' || key === 'upgrade') return trade({ op: key, id });
    if (key === 'spotview' || key === 'spot') {
      if (key === 'spot') state.spot = id;
      station(0);
      world?.reset();
    }
    if (key === 'dine' || key === 'dish' || key === 'restart') station(1,id);
    if (key === 'relax') state.relaxed = !state.relaxed;
    if (key === 'pick') state.choice = id;
    if (key === 'style') state.style = id;
    render();
  });

  // 按住操作保留指针捕获。即使滑出按钮或浏览器中断触摸也能松线、停火。
  let touch, keyHeld;
  panel.addEventListener('pointerdown', e => {
    const pad = e.target.closest('.f-stick');
    const hold = e.target.closest('[data-hold]');
    if ((!pad && !hold) || !e.isPrimary || e.button !== 0 || busy) return;
    e.preventDefault();
    panel.setPointerCapture(e.pointerId);
    touch = { id: e.pointerId, pad };
    if (pad) steer(e);
    else state.holding = true;
  });
  function steer(e) {
    const pad = touch.pad, r = pad.getBoundingClientRect();
    let dx = (e.clientX-r.left)/r.width*2-1, dz = 1-(e.clientY-r.top)/r.height*2;
    const d = Math.max(1,Math.hypot(dx,dz));
    dx /= d;
    dz /= d;
    pad.firstChild.style.transform = 'translate('+dx*76+'%,'+-dz*76+'%)';
    world.walk(dx,dz);
  }
  function release() {
    if (touch?.pad) touch.pad.firstChild.style.transform = '';
    world?.walk(0,0);
    touch = keyHeld = null;
    state.holding = false;
  }
  panel.addEventListener('pointermove', e => {
    if (touch?.pad && touch.id === e.pointerId) steer(e);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    panel.addEventListener(type, e => { if (touch?.id === e.pointerId) release(); });
  }
  panel.addEventListener('keydown', e => {
    if (!e.target.closest('[data-hold]') || ![' ','Enter'].includes(e.key)) return;
    e.preventDefault();
    if (!e.repeat) keyHeld = state.holding = true;
  });
  panel.addEventListener('keyup', e => {
    if (keyHeld && [' ','Enter'].includes(e.key)) release();
  });
  window.addEventListener('blur', release);
  dialog.addEventListener('cancel', e => {
    if (state.sheet && dialog.classList.contains('fishing')) {
      e.preventDefault();
      closeSheet();
    }
  });

  function failure(error) {
    console.warn('无法打开三维渔场',error);
    unavailable = true;
    loading = false;
    render();
  }

  return {
    async open() {
      const token = ++session;
      loading = true;
      unavailable = false;
      station(0);
      dialog.scrollTop = 0;
      panel.innerHTML = '<div class="f-shade"></div><div class="f-bar"></div><div class="f-tray"></div>'+
        '<i class="f-target" aria-hidden="true"></i><div class="f-stick" aria-hidden="true"><i></i></div>'+
        '<div class="f-controls"></div><section class="f-drawer" hidden></section><p class="note" role="status"></p>';
      panel.prepend(canvas);
      bar = panel.querySelector('.f-bar');
      tray = panel.querySelector('.f-tray');
      controls = panel.querySelector('.f-controls');
      drawer = panel.querySelector('.f-drawer');
      note = panel.querySelector('.note');
      render();
      try {
        const { createFishWorld } = await import('./fish-world.js?v=1.2.0');
        if (session !== token || !dialog.open) return;
        world ??= createFishWorld(canvas,state,{ act, advance, greet, enter, failure });
        world.start();
        loading = false;
        render();
      } catch (error) {
        if (session !== token) return;
        world?.stop();
        failure(error);
      }
    },
    refresh(event) {
      if (event?.op === 'wave') {
        state.wave++;
        drop(742);
      }
      reconcile(event ? together.describe(event) : '');
    },
    presence() {
      if (!bar?.isConnected) return;
      const before = state.peer;
      state.peer = together.peer;
      if (busy) return;
      if (state.sheet === 'pair') render();
      else {
        const mark = bar.querySelector('.pair-badge');
        mark.textContent = badge();
        mark.setAttribute('aria-label','两个人的渔记，'+badge());
        if (state.phase === 'ready') controls.querySelector('.f-hint').textContent = fishControls(read()).guide;
        if (state.peer && !before) announce('同伴也来方塘了 ♡');
      }
    },
    stop() {
      session++;
      release();
      world?.stop();
      state.sheet = '';
      panel.replaceChildren();
      delete panel.dataset.phase;
      delete panel.dataset.place;
    },
  };
}
