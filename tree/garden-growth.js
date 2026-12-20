import { GROWTH_COPY as copy, SHOP_COPY, TREASURE_COPY } from './garden-copy.mjs?v=1.5.0';
import { BOND_GAIN, BOND_MARKS, LEVEL_XP, PET_IDS, XP, bondStage, gardenDay, levelOf } from './growth-rules.mjs?v=1.1.0';
import { addControls, describe } from './growth-ui.js?v=1.0.0';
import { createWorkshop } from './garden-workshop.js?v=1.1.0';
import { createJourney } from './garden-journey.js?v=1.0.1';
import { createMemories } from './garden-memories.js?v=1.0.2';
import { shashaImage } from './shasha-art.js?v=1.1.0';

const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
});
const wishText = id => copy.pets[id]?.wish ?? copy.wishes[id];
const row = { dog: 0, panda: 20, cat: 40, capybara: 60, otter: 80 };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action, className = 'growth-action') {
  const node = el('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function petIcon(id) {
  const icon = el('span', 'critter-sprite growth-pet-icon');
  icon.style.setProperty('--sprite-row', row[id] + '%');
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function memoryText({ type, subject, gift }) {
  const pet = copy.pets[subject];
  switch (type) {
    case 'built': return ['秋千落成', copy.built];
    case 'first-ride': return ['第一次荡秋千', copy.ride];
    case 'first-wish': return ['第一次帮沙沙圆梦', wishText(subject)];
    case 'first-care': return ['初次陪伴 · ' + pet.name, pet.reply];
    case 'level': return ['后院升到 ' + subject + ' 级', copy.levels[subject - 1]];
    case 'pet-gift': return [pet.name + '的第一份回礼', '收到了一件' + TREASURE_COPY[gift].name + '，收进了共同的宝箱。'];
    case 'close-friend': return [pet.name + '的故事', pet.story];
    default: return null;
  }
}

// 抬手前移出手指容差就交还横向滚动。长按只读详情，不能再触发同一次短按。
function bindHold(scene, isTreeAt, critters, open) {
  let timer, point, ignoreUntil = 0;
  function cancel() {
    clearTimeout(timer);
    point = null;
  }
  scene.addEventListener('pointerdown', e => {
    cancel();
    ignoreUntil = 0;
    if (!e.isPrimary || e.button !== 0 || scene.classList.contains('is-digging')
        || e.target.closest('button, a, .debug-panel, .item-pouch')) return;
    const pet = e.target.closest('[data-pet]');
    const x = e.clientX, y = e.clientY;
    point = { x, y };
    timer = setTimeout(() => {
      const tree = (!pet || critters.isBehindTree(pet)) && isTreeAt(x, y);
      if (!tree && !pet) return;
      ignoreUntil = performance.now() + 1500;
      if (tree) open('tree');
      else open('pets', pet.dataset.pet);
    }, 550);
  }, { passive: true });
  scene.addEventListener('pointermove', e => {
    if (point && Math.hypot(e.clientX - point.x, e.clientY - point.y) > 10) cancel();
  }, { passive: true });
  for (const name of ['pointerup', 'pointercancel', 'pointerleave']) scene.addEventListener(name, cancel);
  scene.addEventListener('contextmenu', e => {
    if (e.target.closest('[data-pet]') || performance.now() < ignoreUntil) e.preventDefault();
  });
  scene.addEventListener('click', e => {
    if (e.detail && performance.now() < ignoreUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
      ignoreUntil = 0;
    }
  }, true);
}

export function createGardenGrowth(scene, book, hooks) {
  const { treasure, shasha, critters, fx, isTreeAt, plantedAt, isPreview, survival, visitors } = hooks;
  const get = id => document.getElementById(id);
  const entry = get('growth-entry');
  const seat = get('swing-entry');
  const rider = get('swing-rider');
  const seatArt = rider.parentElement;
  const body = get('growth-body');
  const status = get('growth-status');
  const syncButton = get('growth-sync');
  const tabs = [...book.querySelectorAll('[data-page]')];
  const notice = get('growth-notice');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let page = 'wishes';
  let shashaSub = 'wish';
  let craftSub = 'workshop';
  let exploreSub = 'river';
  let guestSub = 'records';
  let selected = 'dog';
  let growth, wallet;
  let pending = false;
  let clockOffset = 0;
  let noticeTimer, rolloverTimer;
  const stale = () => !growth || gardenDay(Date.now() + clockOffset) !== growth.daily.day;

  const ui = {
    ...hooks, scene, book, body, get, el, button, petIcon, memoryText, date, submit, announce, render, open, switchPage, showScene, burst, ride,
    get growth() { return growth; }, get wallet() { return wallet; }, get page() { return page; },
    now: () => Date.now() + clockOffset,
  };
  addControls(ui);
  const album = createMemories(ui);
  const journey = createJourney(ui, album);
  ui.play = journey.play;
  const workshop = createWorkshop(ui, journey, album);

  function announce(message) {
    if (book.open) status.textContent = message;
    else {
      notice.textContent = message;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.textContent = ''; }, 3700);
    }
  }

  function reward(event) {
    const lines = [];
    if (event.message) lines.push(event.message);
    if (event.affinity) lines.push('好感度 +' + event.affinity);
    if (event.gain && describe(event.gain)) lines.push('获得' + describe(event.gain));
    if (event.wish) lines.push('心愿达成 · 沙沙说「' + (copy.replies[event.wish] ?? copy.replies.pet) + '」');
    if (event.pet) lines.push(copy.pets[event.pet].name + '亲密度 +' + BOND_GAIN);
    if (event.gift) lines.push('收到' + TREASURE_COPY[event.gift].name);
    if (event.xp) lines.push('后院经验 +' + event.xp);
    if (event.level) lines.push('升至 ' + event.level + ' 级 · ' + copy.levels[event.level - 1]);
    announce(lines.join('　'));
  }

  function dress() {
    if (seatArt.classList.contains('is-riding')) get('swing-shasha').setAttribute('href', shashaImage('swing', shasha.outfit()));
  }

  function accept(snapshot, serverTime, inventory) {
    wallet = inventory;
    growth = snapshot;
    clockOffset = serverTime - Date.now();
    const level = levelOf(growth.xp);
    get('yard-level').textContent = '后院 ' + level + ' 级';
    get('yard-title').textContent = copy.levels[level - 1];
    const badgeNum = get('growth-level-badge')?.querySelector('strong');
    if (badgeNum) badgeNum.textContent = String(level);
    const head = book.querySelector('.growth-head');
    if (head) head.dataset.tier = level >= 10 ? 'legend' : level >= 7 ? 'warm' : level >= 4 ? 'sky' : 'jade';
    entry.setAttribute('aria-label', `后院 ${level} 级，${copy.levels[level - 1]}，打开后院手记`);
    const { plank, rope, built } = growth.swing;
    const shown = built && !growth.hidden.includes('swing');
    get('willow-entry').hidden = growth.daily.season !== 1;
    seat.hidden = built ? !shown : !plank && !rope;
    seat.title = built ? '陪沙沙荡秋千' : '查看秋千的准备进度';
    seat.setAttribute('aria-label', seat.title);
    get('swing-on-bank').style.display = shown ? '' : 'none';
    get('swing-plank').style.display = plank && !built ? '' : 'none';
    get('swing-rope').style.display = rope && !built ? '' : 'none';
    get('swing-vine').style.display = level >= 2 ? '' : 'none';
    get('swing-bird').style.display = level >= 3 ? '' : 'none';
    get('swing-lamp').style.display = level >= 6 ? '' : 'none';
    workshop.update();
    critters.setGrowth(growth, seat);
    if (book.open) render();
    // 跨零点只把旧心愿标成已过期。等玩家再次操作再同步，不在后台轮询。
    clearTimeout(rolloverTimer);
    const tomorrow = (Math.floor((serverTime + 8 * 3600000) / 86400000) + 1) * 86400000 - 8 * 3600000;
    rolloverTimer = setTimeout(() => {
      if (book.open && stale()) {
        status.textContent = '新的一天到了，点同步看看今天的心愿。';
        render();
      }
    }, tomorrow - serverTime + 50);
  }

  async function refresh(manual = false) {
    if (syncButton.disabled) return;
    syncButton.disabled = true;
    try {
      const ok = await (manual || stale() ? treasure().sync() : treasure().syncThrottled());
      if (!book.open) return;
      if (!ok || !growth) status.textContent = '暂时没能同步手记，稍后点同步重试。';
      else if (manual) status.textContent = '已同步到最新进度。';
    } finally {
      syncButton.disabled = false;
    }
  }

  function resolveRoute(next = 'wishes', kind) {
    if (next === 'tree' || next === 'memories') {
      exploreSub = next;
      return 'river';
    }
    if (next === 'river') {
      if (kind === 'tree' || kind === 'memories' || kind === 'river') exploreSub = kind;
      return 'river';
    }
    if (next === 'wishes') {
      if (kind && ['wish', 'skills', 'magic', 'defense'].includes(kind)) shashaSub = kind;
      else if (kind === 'status') shashaSub = 'skills';
      else if (!kind) shashaSub = survival?.()?.hasBeast?.() ? 'defense' : 'wish';
      return 'wishes';
    }
    if (next === 'craft') {
      if (kind === 'workshop' || kind === 'survival') craftSub = kind;
      return 'craft';
    }
    if (next === 'guests') {
      if (kind) {
        journey.select(kind);
        guestSub = 'stories';
      } else {
        guestSub = 'records';
      }
      return 'guests';
    }
    if (kind && next === 'pets') selected = kind;
    return tabs.some(tab => tab.dataset.page === next) ? next : 'wishes';
  }

  function open(next = 'wishes', kind) {
    page = resolveRoute(next, kind);
    status.textContent = '';
    treasure().putAwayTools();
    if (!book.open) book.showModal();
    render();
    body.scrollTop = 0;
    tabs.find(tab => tab.dataset.page === page)?.focus({ preventScroll: true });
    // 建设可以分头准备，主动进屋时直接核对另一人的贡献。
    refresh(page === 'build' || page === 'guests');
  }

  function showScene(target) {
    if (book.open) book.close();
    const scroller = get('scene-scroll');
    if (scroller.scrollWidth > scroller.clientWidth) {
      const rect = target.getBoundingClientRect();
      const left = scroller.scrollLeft + rect.left - scroller.getBoundingClientRect().left
        + (rect.width - scroller.clientWidth) / 2;
      scroller.scrollTo({ left, behavior: calm.matches ? 'instant' : 'smooth' });
    }
    target.focus({ preventScroll: true });
  }

  function burst(target, kind = 'star') {
    const box = scene.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    fx.burst(rect.left - box.left + rect.width / 2, rect.top - box.top + rect.height * .4, kind, 14);
  }

  async function submit(item) {
    if (pending) return;
    if (isPreview()) {
      announce('调试预览中，退出调试后再记录共同进度。');
      return;
    }
    pending = true;
    body.setAttribute('aria-busy', 'true');
    try {
      const result = await treasure().grow({ day: growth.daily.day, ...item });
      if (result?.alreadyDone) announce('这一步已经完成，进度已同步。');
      return result;
    } finally {
      body.removeAttribute('aria-busy');
      pending = false;
    }
  }

  // 普通点击的动画立即由动物自己播放。只在当天第一次有效互动时写入。
  async function pat(id) {
    if (!growth || pending || isPreview() || scene.classList.contains('is-digging')) return;
    if (stale() && !await treasure().sync()) return announce('暂时没能同步，稍后再试试。');
    if (!growth.daily.care.includes(id + ':pat')) await submit({ kind: 'care', pet: id, activity: 'pat' });
  }

  function care(id, activity) {
    const target = critters.companion(id, activity);
    showScene(target);
    if (activity === 'trick' || growth.daily.care.includes(id + ':' + activity) || isPreview()) return;
    submit({ kind: 'care', pet: id, activity });
  }

  async function ride() {
    if (pending || !growth?.swing.built) return;
    if (growth.hidden.includes('swing')) return open('build');
    if (stale() && !await treasure().sync()) return announce('暂时没能同步，稍后再试试。');
    showScene(seat);
    shasha.ride(() => {
      seatArt.classList.remove('is-riding');
      rider.style.display = 'none';
    });
    seatArt.classList.add('is-riding');
    dress();
    rider.style.display = '';
    critters.gather();
    burst(seat, 'heart');
    treasure().showCaption('沙沙坐上了秋千', copy.ride);
    const { daily, swing } = growth;
    if (!isPreview() && (!swing.ride || (daily.wishes.includes('swing') && !daily.done.includes('swing')))) {
      await submit({ kind: 'ride' });
    }
  }

  async function build() {
    const result = await submit({ kind: 'build' });
    if (!result || !book.open || page !== 'build') return;
    showScene(seat);
    burst(seat);
    treasure().showCaption(result.alreadyDone ? '秋千已经搭好啦' : copy.built, '点秋千，推沙沙一把。');
    if (result.growthEvent) reward(result.growthEvent);
  }

  function wishAction(id) {
    if (PET_IDS.includes(id)) return button('陪它玩', () => care(id, 'play'));
    if (id === 'swing') return button(growth.hidden.includes(id) ? '去摆放' : '荡秋千', ride);
    if (id === 'tree') return button('去养护', () => open('tree'));
    if (id === 'explore') return button('去河边', () => open('river', 'river'));
    if (id === 'plot') return button('去花圃', () => switchPage('build'));
    if (id === 'visit') return button('去叙旧', () => open('guests', 'liu-suifeng'));
    if (id === 'dig') return button('拿铲子', () => {
      book.close();
      get('shovel').click();
    });
    return button('去宝箱道具', () => {
      book.close();
      requestAnimationFrame(() => treasure().findGood(id));
    });
  }

  function subTabs(items, current, onPick) {
    const bar = el('div', 'growth-subtabs');
    bar.setAttribute('role', 'tablist');
    for (const [key, label] of items) {
      const b = button(label, () => {
        onPick(key);
        render();
        body.scrollTop = 0;
      }, 'growth-subtab');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(key === current));
      bar.append(b);
    }
    return bar;
  }

  function drawWishes() {
    body.append(subTabs([
      ['wish', '心愿'],
      ['skills', '状态·技能'],
      ['magic', '魔法·装备'],
      ['defense', survival?.()?.hasBeast?.() ? '⚠ 防卫' : '防卫'],
    ], shashaSub, key => { shashaSub = key; }));
    if (shashaSub !== 'wish') {
      survival?.()?.renderSub?.(body, shashaSub);
      return;
    }
    if (survival?.()?.hasBeast?.()) {
      const alert = el('section', 'growth-project sv-inline-banner');
      const d = el('div');
      d.append(el('strong', '', '⚠ 有猛兽闯进后院了！'), el('p', '', '快去防卫页迎战，守护院里的小动物。'));
      alert.append(d, button('去迎战', () => { shashaSub = 'defense'; render(); }, 'growth-action sv-danger-btn'));
      body.append(alert);
    }
    const { daily, swing } = growth;
    album.reminders();
    if (!swing.ride) {
      const project = el('section', 'growth-project');
      project.append(get('growth-postcard').content.cloneNode(true));
      const words = el('div');
      words.append(el('small', '', '长久心愿 · 柳树下的秋千'), el('p', '', swing.built ? copy.wishes.swing : copy.project),
        swing.built ? wishAction('swing') : button('一起准备', () => switchPage('build')));
      project.append(words);
      body.append(project);
    }
    body.append(el('h3', '', `${copy.seasons[daily.season]}心愿 · ${daily.done.length} / ${daily.wishes.length}`));
    for (const id of daily.wishes) {
      const done = daily.done.includes(id);
      const card = el('div', 'growth-row');
      const description = el('div');
      const detail = SHOP_COPY[id] ? '使用 1 份' + SHOP_COPY[id].name : id === 'dig' ? '消耗 1 次挖宝机会' : '免费';
      description.append(el('p', '', wishText(id)), el('small', '', detail + ' · 后院经验 +' + XP.wish));
      if (PET_IDS.includes(id)) card.append(petIcon(id));
      card.append(description, done ? el('strong', 'growth-done', '已完成') : wishAction(id));
      body.append(card);
    }
    body.append(el('p', 'growth-hint', copy.today));
  }

  function drawPets() {
    const picker = el('div', 'growth-pets');
    for (const id of PET_IDS) {
      const pick = button('', () => {
        selected = id;
        render();
      }, 'growth-pick');
      pick.setAttribute('aria-pressed', String(selected === id));
      pick.append(petIcon(id), el('span', '', copy.pets[id].name), el('strong', '', '♥ ' + growth.bonds[id]));
      picker.append(pick);
    }
    const pet = copy.pets[selected];
    const score = growth.bonds[selected];
    const stage = bondStage(score);
    const next = BOND_MARKS[stage + 1];
    const info = el('section', 'growth-friend');
    const progress = el('progress');
    progress.max = next ?? BOND_MARKS.at(-1);
    progress.value = Math.min(score, progress.max);
    progress.setAttribute('aria-label', pet.name + '亲密度');
    info.append(el('h3', '', `${pet.name} · ${copy.stages[stage]}`), el('p', '', stage ? pet.hello : pet.reply), progress,
      el('small', '', next ? `亲密度 ${score} / ${next}，达到后${copy.milestones[stage]}。` : pet.story));
    const actions = el('div', 'growth-care');
    for (const activity of ['pat', 'play', 'trick']) {
      if (activity === 'trick' && stage < 3) continue;
      const name = activity === 'pat' ? '摸摸头' : activity === 'trick' ? pet.trick : pet.play;
      const earned = growth.daily.care.includes(selected + ':' + activity);
      const action = button(name, () => care(selected, activity));
      action.append(el('small', '', activity === 'trick' ? '专属动作' : earned ? '再陪一会儿' : '亲密度 +' + BOND_GAIN));
      actions.append(action);
    }
    body.append(picker, info, actions,
      el('p', 'growth-hint', `每天首次抚摸、首次陪玩各得 ${BOND_GAIN} 点亲密度和 ${XP.care} 点后院经验。之后可以一直玩，离开也不会掉亲密度。`),
      el('p', 'growth-hint', copy.petHelp));
    journey.drawPet(selected);
  }

  function drawBuild() {
    const { swing } = growth;
    survival?.()?.renderHouseCard?.(body);
    workshop.drawBuild();
    const project = el('section', 'growth-project');
    const words = el('div');
    words.append(el('h3', '', '柳树下的秋千'), el('p', '', swing.built ? copy.ready : copy.prepare));
    if (swing.built) words.append(workshop.manage('swing', ride));
    else words.append(el('small', '', '免费准备，不扣沙币和宝箱里的物品。'));
    project.append(get('growth-postcard').content.cloneNode(true), words);
    body.append(project);
    if (!swing.built) for (const [part, label, action] of [['plank', '银杏树下的木板', '磨木板'], ['rope', '河岸边的草绳', '编草绳']]) {
      const line = el('div', 'growth-row');
      const text = el('div');
      text.append(el('p', '', label), el('small', '', swing[part] ? date.format(swing[part]) : '后院经验 +' + XP.prepare));
      line.append(text, swing[part] ? el('strong', 'growth-done', '已备好') : button(action, async () => {
        const result = await submit({ kind: 'prepare', part });
        if (result?.growthEvent && book.open && page === 'build') {
          status.textContent = label + '准备好了。' + status.textContent;
          if (growth.swing.plank && growth.swing.rope) status.textContent += '。可以挂秋千啦！';
        }
      }));
      body.append(line);
    }
    if (!swing.built) {
      const ready = swing.plank && swing.rope;
      const assemble = button(ready ? '挂上秋千 · 经验 +' + XP.build : '备齐木板和草绳后搭建', build, 'growth-action growth-wide');
      assemble.disabled = !ready;
      body.append(assemble);
    } else {
      body.append(el('p', 'growth-hint', date.format(swing.built) + ' 落成'),
        el('p', 'growth-hint', copy.growth));
    }
    const planted = plantedAt();
    if (planted) {
      const age = Math.max(0, Math.floor((Date.now() + clockOffset - planted) / 86400000));
      body.append(el('h3', '', '院里的银杏'), el('p', 'growth-hint', `种于${date.format(planted)}，已相伴 ${age} 天。`));
    }
  }

  function drawCraft() {
    body.append(subTabs([
      ['workshop', '庭院工坊'],
      ['survival', '生存合成'],
    ], craftSub, key => { craftSub = key; }));
    if (craftSub === 'survival') survival?.()?.renderSub?.(body, 'craft');
    else workshop.drawCraft();
  }

  function drawExplore() {
    body.append(subTabs([
      ['river', '四季探索'],
      ['tree', '银杏养护'],
      ['memories', '共同回忆'],
    ], exploreSub, key => { exploreSub = key; }));
    if (exploreSub === 'tree') journey.drawTree();
    else if (exploreSub === 'memories') album.draw();
    else journey.drawRiver();
  }

  function drawGuests() {
    body.append(subTabs([
      ['records', '来访记录'],
      ['stories', '访客故事'],
    ], guestSub, key => { guestSub = key; }));
    if (guestSub === 'records') {
      const box = el('div', 'growth-visit-log');
      body.append(box);
      visitors?.()?.mountLog?.(box);
    } else {
      journey.drawGuests();
    }
  }

  function render() {
    const focus = body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    body.replaceChildren();
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.page === page));
    if (!growth || stale()) {
      body.append(el('p', 'growth-hint', growth ? '点同步，翻开新的一天。' : '正在读取大家的后院手记…'));
      return;
    }
    const level = levelOf(growth.xp);
    const next = LEVEL_XP[level];
    const meter = get('growth-xp');
    meter.max = next ? next - LEVEL_XP[level - 1] : 1;
    meter.value = next ? growth.xp - LEVEL_XP[level - 1] : 1;
    const total = next ? `${growth.xp} / ${next}` : `已满级 · ${growth.xp}`;
    const badgeNum = get('growth-level-badge')?.querySelector('strong');
    if (badgeNum) badgeNum.textContent = String(level);
    const head = book.querySelector('.growth-head');
    if (head) head.dataset.tier = level >= 10 ? 'legend' : level >= 7 ? 'warm' : level >= 4 ? 'sky' : 'jade';
    get('growth-rank').textContent = `${level} 级 · ${copy.levels[level - 1]}`;
    const xpText = get('growth-xp-text');
    if (xpText) xpText.textContent = next ? `经验 ${total}` : total;
    ({ wishes: drawWishes, pets: drawPets, build: drawBuild, craft: drawCraft,
      river: drawExplore, guests: drawGuests })[page]();
    const buttons = [...body.querySelectorAll('button')];
    for (const [i, node] of buttons.entries()) node.dataset.key = String(i);
    if (focus != null) {
      const nextButton = buttons[Number(focus)];
      (nextButton && !nextButton.disabled ? nextButton : tabs.find(tab => tab.dataset.page === page)).focus({ preventScroll: true });
    }
  }

  function switchPage(next, fresh = false) {
    page = resolveRoute(next, next === 'river' ? exploreSub : undefined);
    status.textContent = '';
    render();
    body.scrollTop = 0;
    if (stale() || (!fresh && (page === 'build' || page === 'guests'))) refresh(page === 'build' || page === 'guests');
  }

  get('season-badge').addEventListener('click', () => open('river'));
  get('willow-entry').addEventListener('click', () => stale() ? open('river') : journey.play('willow'));
  get('treasure-craft').addEventListener('click', () => {
    get('treasure').close();
    open('craft');
  });
  entry.addEventListener('click', () => open());
  get('cabin-entry').addEventListener('click', () => open('build'));
  for (const node of scene.querySelectorAll('#shasha-walker, .stage-wishes')) node.addEventListener('click', () => open());
  seat.addEventListener('click', () => growth?.swing.built ? ride() : open('build'));
  syncButton.addEventListener('click', () => refresh(true));
  get('growth-close').addEventListener('click', () => book.close());
  tabs.forEach(tab => tab.addEventListener('click', () => switchPage(tab.dataset.page)));
  book.addEventListener('click', event => {
    if (event.target !== book) return;
    const rect = book.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) book.close();
  });
  bindHold(scene, isTreeAt, critters, open);
  function gardenChanged() {
    if (!growth) return;
    workshop.update();
    if (book.open && page === 'river') render();
  }
  function refreshSurvivalView() {
    if (book.open && (page === 'wishes' || page === 'craft' || page === 'build')) render();
  }
  return { accept, reward, announce, dress, pat, gardenChanged, refreshSurvivalView, open, openGuest: id => open('guests', id), openPet: id => open('pets', id) };
}
