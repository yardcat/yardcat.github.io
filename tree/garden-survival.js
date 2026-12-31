import {
  CRAFT_RECIPES, EDIBLE_EXTRAS, HOUSE_LEVELS, ITEM_SOURCES, REVIVE_COST_COINS,
  SHASHA_LEVEL_XP, SKILL_TASKS, SPELLS, STATION_NAMES,
  SURVIVAL_ITEMS, TASK_BY_ID, WORK_QUEUE_LIMIT, computeStats,
  isBeijingNight, nextSleepChangeAt, shashaLevel, skillLevel, workDuration,
} from './survival-rules.mjs?v=1.4.2';
import { MATERIALS } from './growth-rules.mjs?v=1.1.0';
import { GIFT_NAMES, SHOP_COPY, TREASURE_COPY } from './garden-copy.mjs?v=1.10.0';
import { beastSvg, houseSvg, towerSvg } from './survival-art.js?v=2.5.0';
import { visitorImage } from './shasha-art.js?v=1.1.1';

const PET_NAMES = { dog: '旺财', cat: '小猫', panda: '熊猫', capybara: '卡皮巴拉', otter: '水獭' };
const TOWER_SPOTS = [[3, 12], [30, 17], [70, 18], [97, 14]];
const HOUSE_URL = '/house/';
const WORKSHOP_RECIPES = CRAFT_RECIPES.filter(({ id }) => !SURVIVAL_ITEMS[id].furniture);

const itemName = id => SURVIVAL_ITEMS[id]?.name ?? MATERIALS[id] ?? TREASURE_COPY[id]?.name ?? SHOP_COPY[id]?.name ?? GIFT_NAMES[id] ?? id;
const itemGlyph = id => SURVIVAL_ITEMS[id]?.glyph ?? ({ wood: '🪵', gold: '🍂', crystal: '❄️', fruit: '🍑', flower: '🌸', bookmark: '🔖' })[id] ?? '📦';

function fmtSec(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}时${Math.floor((s % 3600) / 60)}分`;
  if (s >= 60) return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
  return `${s}秒`;
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function btn(text, onClick, cls = 'growth-action') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

export function createSurvival(hooks) {
  const { treasure, shasha, guard, critters, groundDepth, announce, onAlertChange, onRerender, openBook } = hooks;
  const liuDialog = document.getElementById('liu-dialog');
  const liuBody = document.getElementById('liu-body');
  const liuStatus = document.getElementById('liu-status');
  const liuTabButtons = Array.from(liuDialog?.querySelectorAll('[data-liu-tab]') ?? []);
  const shashaDialog = document.getElementById('shasha-dialog');
  const shashaBody = document.getElementById('shasha-body');
  const shashaWork = document.getElementById('shasha-work');
  const shashaStatus = document.getElementById('shasha-status');
  const miniSummary = document.getElementById('sv-mini-summary');
  const menuBeastDot = document.getElementById('menu-beast-dot');
  const beastAlert = document.getElementById('beast-alert');
  const guardNode = document.getElementById('liu-guard');
  const guardTag = document.getElementById('liu-guard-tag');
  const liuHpFill = document.getElementById('liu-hp-fill');
  const liuHpText = document.getElementById('liu-hp-text');
  const liuMpFill = document.getElementById('liu-mp-fill');
  const liuMpText = document.getElementById('liu-mp-text');
  const depthLayer = document.getElementById('scene-depth');
  const houseLink = el('a', 'garden-prop yard-shasha-house');
  houseLink.id = 'yard-shasha-house';
  houseLink.href = HOUSE_URL;
  houseLink.dataset.ground = '.95';
  houseLink.dataset.perspective = '';
  houseLink.setAttribute('aria-label', '进入雪夜小屋');
  const houseSnooze = el('span', 'house-zzz', 'Zzz');
  houseSnooze.setAttribute('aria-hidden', 'true');
  houseLink.append(houseSvg(), houseSnooze);
  depthLayer.append(houseLink);

  let craftFilter = 'station';
  let craftMode = 'all'; // all | ready | unlocked
  let sourceTip = null;
  let liuTab = 'magic';
  let snapshot;
  let serverTime = Date.now();
  let clockOffset = 0;
  let pending = false;
  let timer;
  let activeHost = null;
  let plannedWork = [];
  let workSkill = 'logging';
  let workReportDismissed = false;
  let workSyncTimer;
  let sleepTimer;
  let requestedWorkDeadline = 0;

  const now = () => Date.now() + clockOffset;

  function stock(id) {
    if (!snapshot) return 0;
    const sv = snapshot.growth?.survival;
    if (SURVIVAL_ITEMS[id]) return sv?.inventory?.[id] ?? 0;
    if (MATERIALS[id]) return snapshot.growth?.materials?.[id] ?? 0;
    if (snapshot.goods?.[id]) return snapshot.goods[id];
    return snapshot.items?.[id] ?? 0;
  }

  function showMsg(msg) {
    if (liuDialog?.open && liuStatus) liuStatus.textContent = msg ?? '';
    if (shashaDialog?.open && shashaStatus) shashaStatus.textContent = msg ?? '';
    announce?.(msg);
  }

  async function run(op, id, extra = null) {
    if (pending || !snapshot) return;
    pending = true;
    try {
      const payload = extra ? { op, id, ...extra } : { op, id };
      const res = await treasure().survive(payload);
      const msg = res?.growthEvent?.message;
      if (msg) showMsg(msg);
      return res;
    } finally {
      pending = false;
    }
  }

  function guardStatus(sv, resting) {
    if (sv.activeBeast) return '正在戒备猛兽，随时可以迎战！';
    return resting ? '守夜休整中，生命缓慢恢复。' : '常驻小院，守护沙沙与伙伴们。';
  }

  // 跨过作息边界时只更新当前画面，恢复前台时按校准后的时间重算。
  function syncSleepScene() {
    clearTimeout(sleepTimer);
    const sv = snapshot?.growth?.survival;
    if (!sv || document.hidden) return;
    const time = now();
    const resting = sv.houseLevel > 0 && isBeijingNight(time);
    const sleeping = resting && !sv.activeTask;
    houseLink.classList.toggle('is-sleeping', sleeping);
    guardNode?.classList.toggle('is-resting', resting && !sv.activeBeast);
    shasha?.setSleeping?.(sleeping);
    const status = liuBody?.querySelector('.sv-guard-status');
    if (status) status.textContent = guardStatus(sv, resting);
    if (sv.houseLevel > 0) sleepTimer = setTimeout(syncSleepScene, nextSleepChangeAt(time) - time);
  }

  function syncSceneProps() {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    // 建造等级仍影响屋顶外观和休整，入口本身不依赖小院进度。
    houseLink.firstElementChild.dataset.level = sv.houseLevel || 1;

    // 防御塔
    depthLayer.querySelectorAll('.yard-tower').forEach(n => n.remove());
    (sv.towers ?? []).slice(0, TOWER_SPOTS.length).forEach((id, i) => {
      const [x, bottom] = TOWER_SPOTS[i];
      const node = el('button', 'garden-prop yard-tower');
      node.type = 'button';
      node.dataset.ground = '.92';
      node.dataset.perspective = '';
      node.style.left = x + '%';
      node.style.bottom = `max(${bottom}%, var(--field-back))`;
      node.title = SURVIVAL_ITEMS[id]?.name ?? '防御塔';
      node.setAttribute('aria-label', `查看${node.title}`);
      node.append(towerSvg(id));
      node.addEventListener('click', () => open('defense'));
      depthLayer.append(node);
    });

    // 来袭猛兽
    let beastNode = depthLayer.querySelector('#yard-active-beast');
    if (sv.activeBeast) {
      if (!beastNode || beastNode.dataset.beast !== sv.activeBeast.id) {
        beastNode?.remove();
        beastNode = el('button', 'garden-prop yard-beast');
        beastNode.id = 'yard-active-beast';
        beastNode.type = 'button';
        beastNode.dataset.ground = '1';
        beastNode.dataset.perspective = '';
        beastNode.dataset.beast = sv.activeBeast.id;
        beastNode.setAttribute('aria-label', `迎战${sv.activeBeast.name}`);
        beastNode.append(beastSvg(sv.activeBeast.id), el('span', 'beast-tag', `${sv.activeBeast.name} · 迎战`));
        beastNode.addEventListener('click', () => open('defense'));
        depthLayer.append(beastNode);
      }
    } else {
      beastNode?.remove();
    }
    groundDepth?.refresh?.();

    const skill = TASK_BY_ID[sv.activeTask?.taskId]?.skill;
    const workLabel = skill === 'logging' ? '伐木' : '挖矿';
    if (guardNode) {
      const alert = Boolean(sv.activeBeast);
      guardNode.classList.toggle('is-alert', alert);
      const detail = skill ? `正在${workLabel}` : alert ? `戒备${sv.activeBeast.name}` : '查看战备与防卫';
      guardNode.setAttribute('aria-label', `柳随风，${detail}`);
      if (guardTag) guardTag.textContent = skill ? `柳随风 · ${workLabel}` : alert ? '柳随风 · 迎战' : '护卫 · 柳随风';
    }
    critters?.setEatenPets?.(sv.eatenPets ?? []);
    guard?.setWork(skill);
  }

  function renderEntry() {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    const stats = computeStats(sv);
    if (miniSummary) {
      miniSummary.replaceChildren(...(sv.activeBeast
        ? [el('span', 'sv-inline-alert', `⚠ ${sv.activeBeast.name}来袭 · 随风迎战`)]
        : []));
    }
    const pct = (val, max) => `${Math.max(0, Math.min(100, Math.round(val / Math.max(1, max) * 100)))}%`;
    if (liuHpFill) liuHpFill.style.width = pct(sv.hp, stats.maxHp);
    if (liuHpText) liuHpText.textContent = `${sv.hp}/${stats.maxHp}`;
    if (liuMpFill) liuMpFill.style.width = pct(sv.mana, stats.maxMana);
    if (liuMpText) liuMpText.textContent = `${sv.mana}/${stats.maxMana}`;
    if (menuBeastDot) menuBeastDot.hidden = !sv.activeBeast;
    onAlertChange?.(Boolean(sv.activeBeast));

    if (beastAlert) {
      if (sv.activeBeast) {
        beastAlert.hidden = false;
        beastAlert.textContent = `⚠ 猛兽「${sv.activeBeast.name}」闯进后院了！生命 ${sv.activeBeast.hp}/${sv.activeBeast.maxHp} · 柳随风迎战`;
      } else {
        beastAlert.hidden = true;
      }
    }
  }

  function renderFoodList(svBody, filterFn, heading, emptyHint) {
    const stats = computeStats(snapshot.growth.survival);
    svBody.append(el('h3', '', heading));
    const foods = Object.keys(SURVIVAL_ITEMS).filter(k => SURVIVAL_ITEMS[k].category === 'food')
      .concat(Object.keys(EDIBLE_EXTRAS))
      .filter((id, i, arr) => arr.indexOf(id) === i && stock(id) > 0 && filterFn(
        SURVIVAL_ITEMS[id]?.category === 'food' ? SURVIVAL_ITEMS[id] : EDIBLE_EXTRAS[id],
      ));
    if (!foods.length) {
      svBody.append(el('p', 'growth-hint', emptyHint));
      return;
    }
    const list = el('div', 'sv-food-grid');
    for (const id of foods) {
      const meta = SURVIVAL_ITEMS[id]?.category === 'food' ? SURVIVAL_ITEMS[id] : EDIBLE_EXTRAS[id];
      const badges = el('div', 'sv-meta-row');
      if (meta.stamina) badges.append(el('span', 'sv-chip is-sta', `体力 +${meta.stamina + stats.foodBonus}`));
      if (meta.hp) badges.append(el('span', 'sv-chip is-hp', `生命 +${meta.hp}`));
      if (meta.mana) badges.append(el('span', 'sv-chip is-mp', `法力 +${meta.mana}`));
      const row = el('div', 'sv-food-item');
      row.append(el('span', 'sv-glyph', itemGlyph(id)),
        (() => {
          const d = el('div', 'sv-item-copy');
          const title = el('div', 'sv-item-title');
          title.append(el('strong', '', itemName(id)), el('span', 'sv-qty-badge', `×${stock(id)}`));
          d.append(title, badges);
          return d;
        })(),
        btn('给随风', () => run('eat-food', id), 'growth-action yard-recipe-btn'));
      list.append(row);
    }
    svBody.append(list);
  }

  function renderStatus(svBody) {
    const sv = snapshot.growth.survival;
    const { maxStamina } = computeStats(sv);
    const card = el('section', 'sv-collect-overview');
    const head = el('div', 'sv-stamina-head');
    const xp = sv.shashaXp ?? 0;
    const level = shashaLevel(xp);
    const next = SHASHA_LEVEL_XP[level];
    head.append(el('small', '', '柳随风体力'), el('strong', '', `${sv.stamina} / ${maxStamina}`));
    const bar = document.createElement('progress');
    bar.className = 'sv-stamina-bar';
    bar.max = maxStamina;
    bar.value = sv.stamina;
    bar.setAttribute('aria-label', '柳随风体力');
    card.append(head, bar, el('p', 'sv-collect-supervisor', `沙沙监工 · Lv.${level} · ${next ? `经验 ${xp} / ${next}` : '已满级'}`));
    if (sv.stamina <= 0 && !sv.activeTask) card.append(el('p', 'sv-warn', '柳随风体力不足，补给后可以继续采集。'));
    svBody.append(card);

    // 被吃掉的伙伴统一在手记「伙伴」页花 500 沙币购买唤回
    if (sv.eatenPets?.length) {
      svBody.append(el('p', 'sv-warn', `⚠ 有 ${sv.eatenPets.length} 位伙伴被猛兽叼走了，请前往手记「伙伴」页花 ${REVIVE_COST_COINS} 沙币购买唤回。`));
    }
  }

  function renderEatenPets(target) {
    const sv = snapshot?.growth?.survival;
    if (!sv?.eatenPets?.length) return;
    target.append(el('h3', '', '待唤回的伙伴'));
    for (const petId of sv.eatenPets) {
      const r = el('div', 'growth-row sv-eaten-row');
      const info = el('div');
      info.append(
        el('strong', '', PET_NAMES[petId] ?? petId),
        el('small', '', `被猛兽吃掉啦 · 需花费 ${REVIVE_COST_COINS} 沙币购买唤回`),
      );
      r.append(info, btn(`${REVIVE_COST_COINS} 沙币购回`, () => run('revive-pet', petId), 'growth-action sv-danger-btn'));
      target.append(r);
    }
  }

  function workReportText(report) {
    if (!report?.completed) return '';
    const gains = Object.entries(report.gain).map(([id, amount]) => `${itemName(id)} ×${amount}`);
    if (report.xp) gains.push(`沙沙经验 +${report.xp}`);
    return `已完成 ${report.completed} 项，${gains.length ? '已入库 ' + gains.join(' · ') : '没有新增收获'}`;
  }

  function workList() {
    const list = el('ol', 'sv-work-list');
    list.tabIndex = 0;
    list.setAttribute('aria-label', '任务顺序');
    return list;
  }

  function workRow(id) {
    const task = TASK_BY_ID[id];
    const row = el('li');
    const line = el('div', 'sv-work-row');
    const details = el('span', 'sv-work-details');
    details.append(el('span', '', task.name), el('small', '', `${task.staminaCost} 体力`));
    line.append(details);
    row.append(line);
    return row;
  }

  function renderSkills(svBody, footer) {
    const sv = snapshot.growth.survival;
    const dock = el('section', 'sv-work-dock');
    dock.setAttribute('aria-label', '采集任务栏');
    const summary = el('strong', 'sv-work-title');
    summary.setAttribute('aria-live', 'polite');
    const status = el('p', 'sv-work-status');
    const list = workList();
    const actions = el('div', 'sv-work-actions');
    const report = workReportText(sv.workReport);
    const receipt = el('p', 'sv-work-receipt', report);
    receipt.hidden = !report;
    dock.append(summary, status, list, receipt, actions);

    if (sv.activeTask) {
      const { taskId, endsAt } = sv.activeTask;
      const remaining = sv.taskQueue ?? [];
      summary.textContent = `柳随风 · ${TASK_BY_ID[taskId].name} · 沙沙监工`;
      const left = endsAt - now();
      status.classList.add('sv-task-countdown');
      status.textContent = left > 0 ? `预计还需 ${fmtSec(left)}` : '收获将自动入库';
      for (const id of remaining) list.append(workRow(id));
      list.hidden = !remaining.length;
      actions.append(btn('取消剩余工作', () => run('cancel-task', taskId, { endsAt }), 'growth-pick'));
      (footer ?? svBody).append(dock);
      return;
    }

    const taskButtons = new Map();
    const depart = btn('出发', async () => {
      const tasks = plannedWork.slice();
      guard?.primeWorkAudio();
      refreshPlan(true);
      try {
        const result = await run('start-work', undefined, { tasks });
        if (result?.treasure?.growth?.survival?.activeTask && shashaDialog?.open) {
          shashaDialog.close();
          if (guard) requestAnimationFrame(guard.focusWork);
        }
      } finally {
        refreshPlan();
      }
    });
    const clear = btn('取消安排', () => {
      const first = taskButtons.get(plannedWork[0]);
      plannedWork = [];
      workReportDismissed = true;
      refreshPlan();
      first?.focus({ preventScroll: true });
    }, 'growth-pick');
    const dismiss = btn('收起', () => {
      workReportDismissed = true;
      refreshPlan();
      taskButtons.values().next().value?.focus({ preventScroll: true });
    }, 'growth-pick');
    actions.append(clear, dismiss, depart);

    function refreshPlan(submitting = false) {
      const count = plannedWork.length;
      const showReceipt = !count && Boolean(report) && !workReportDismissed;
      dock.hidden = !(count || showReceipt);
      clear.hidden = !count;
      depart.hidden = !count;
      dismiss.hidden = !showReceipt;
      receipt.hidden = !showReceipt;
      list.hidden = !count;
      status.hidden = !count;
      summary.textContent = count ? `已安排 ${count} 项` : '本批工作已结束';

      let cost = 0;
      let duration = 0;
      const skills = { ...sv.skills };
      const scroll = list.scrollTop;
      list.replaceChildren();
      for (const [index, id] of plannedWork.entries()) {
        const task = TASK_BY_ID[id];
        cost += task.staminaCost;
        duration += workDuration(task, skills[task.skill]);
        skills[task.skill] += task.xp;
        const row = workRow(id);
        const remove = btn('移除', () => {
          plannedWork.splice(index, 1);
          refreshPlan();
          const next = list.children[Math.min(index, list.children.length - 1)];
          (next?.querySelector('button') ?? taskButtons.get(id))?.focus();
        }, 'growth-pick');
        remove.disabled = submitting;
        remove.setAttribute('aria-label', `移除第 ${index + 1} 项${task.name}`);
        row.firstElementChild.append(remove);
        list.append(row);
      }
      list.scrollTop = scroll;
      const remaining = sv.stamina - cost;
      status.textContent = remaining >= 0
        ? `约 ${fmtSec(duration)} · 柳随风消耗 ${cost} 体力，剩余 ${remaining}`
        : `约 ${fmtSec(duration)} · 柳随风还差 ${-remaining} 体力`;
      depart.disabled = submitting || !count || remaining < 0;
      clear.disabled = submitting;
      for (const [id, button] of taskButtons) {
        button.disabled = submitting || count >= WORK_QUEUE_LIMIT || remaining < TASK_BY_ID[id].staminaCost;
      }
    }

    const categories = el('div', 'sv-collect-switch');
    categories.setAttribute('role', 'group');
    categories.setAttribute('aria-label', '采集类型');
    svBody.append(categories);
    const panels = new Map();
    for (const [groupKey, groupTitle, groupGlyph] of [['logging', '伐木', '🪓'], ['mining', '挖矿', '⛏️']]) {
      const level = skillLevel(sv.skills[groupKey] ?? 0);
      const category = btn('', () => {
        workSkill = groupKey;
        for (const [key, { category, panel }] of panels) {
          category.setAttribute('aria-pressed', String(key === workSkill));
          panel.hidden = key !== workSkill;
        }
      }, 'sv-collect-category');
      const glyph = el('span', '', groupGlyph);
      glyph.setAttribute('aria-hidden', 'true');
      category.append(glyph, el('strong', '', groupTitle), el('small', '', `Lv.${level}`));
      category.setAttribute('aria-pressed', String(groupKey === workSkill));
      categories.append(category);
      const panel = el('section', 'sv-collect-tasks');
      panel.setAttribute('aria-label', `${groupTitle}任务`);
      panel.hidden = groupKey !== workSkill;
      panels.set(groupKey, { category, panel });
      svBody.append(panel);
      for (const task of SKILL_TASKS.filter(t => t.skill === groupKey)) {
        const card = el('div', 'sv-collect-task');
        const info = el('div', 'sv-item-copy');
        const title = el('div', 'sv-item-title');
        title.append(
          el('strong', '', task.name),
        );
        const goods = task.loot.map(([id]) => itemName(id)).join('、');
        info.append(title, el('small', 'sv-item-desc', goods));
        const arrange = btn(`安排 · ${task.staminaCost} 体力`, () => {
          plannedWork.push(task.id);
          workReportDismissed = true;
          refreshPlan();
          list.scrollTop = list.scrollHeight;
          if (arrange.disabled) depart.focus({ preventScroll: true });
        }, 'growth-pick');
        arrange.setAttribute('aria-label', `安排一项${task.name}，消耗 ${task.staminaCost} 体力`);
        taskButtons.set(task.id, arrange);
        const controls = el('div', 'sv-collect-task-action');
        controls.append(el('small', '', fmtSec(workDuration(task, sv.skills[groupKey]))), arrange);
        card.append(info, controls);
        panel.append(card);
      }
    }
    (footer ?? svBody).append(dock);
    refreshPlan();
  }

  function closeSourceTip(restoreFocus = false) {
    if (!sourceTip) return;
    const { box, trigger } = sourceTip;
    sourceTip = null;
    box.remove();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-controls');
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  }

  function showSourceTip(host, trigger, id) {
    if (sourceTip?.trigger === trigger) {
      closeSourceTip(true);
      return;
    }
    closeSourceTip();
    const source = ITEM_SOURCES[id];
    const box = el('div', 'sv-source-tip');
    box.id = 'sv-source-tip';
    box.tabIndex = -1;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-labelledby', 'sv-source-title');
    box.setAttribute('aria-describedby', 'sv-source-description');
    const copy = el('div', 'sv-source-copy');
    const title = el('strong', '', `${itemGlyph(id)} ${itemName(id)} 怎么获取？`);
    title.id = 'sv-source-title';
    const description = el('small', '', source?.tip ?? '可通过采集、挖宝或商店购买获得。');
    description.id = 'sv-source-description';
    copy.append(title, description);
    const actions = el('div', 'sv-source-acts');
    const destinations = {
      shasha: () => openShasha('logging'),
      defense: () => openLiu('defense'),
      'filter:smelt': () => { craftFilter = 'smelt'; renderCurrent(); },
    };
    const go = destinations[source?.go];
    if (go) actions.append(btn(source.label, () => {
      closeSourceTip();
      go();
    }, 'growth-pick sv-mini-btn'));
    actions.append(btn('收起', () => closeSourceTip(true), 'sv-mode-chip'));
    box.append(copy, actions);
    host.append(box);

    // 用列表的可视范围定位，空间不足就翻到材料按钮上方。
    const bounds = host.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    const left = bounds.left + host.clientLeft;
    const top = bounds.top + host.clientTop;
    const gap = 8;
    const spaceBelow = top + host.clientHeight - anchor.bottom - gap * 2;
    const spaceAbove = anchor.top - top - gap * 2;
    const below = box.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
    box.style.maxHeight = Math.max(0, below ? spaceBelow : spaceAbove) + 'px';
    const x = Math.max(gap, Math.min(anchor.left - left, host.clientWidth - box.offsetWidth - gap));
    const y = below ? anchor.bottom + gap : anchor.top - gap - box.offsetHeight;
    box.style.left = host.scrollLeft + x + 'px';
    box.style.top = host.scrollTop + y - top + 'px';
    sourceTip = { box, trigger, host };
    trigger.setAttribute('aria-controls', box.id);
    trigger.setAttribute('aria-expanded', 'true');
    box.focus({ preventScroll: true });
  }

  document.addEventListener('pointerdown', event => {
    if (sourceTip && !sourceTip.box.contains(event.target) && !sourceTip.trigger.contains(event.target)) closeSourceTip();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !sourceTip?.box.isConnected || !sourceTip.box.closest('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    closeSourceTip(true);
  }, true);
  document.addEventListener('scroll', event => {
    if (event.target === sourceTip?.host) closeSourceTip();
  }, true);
  window.addEventListener('resize', () => closeSourceTip());

  function renderCraft(targetBody) {
    closeSourceTip();
    targetBody.classList.add('sv-craft-host');
    const sv = snapshot.growth.survival;
    const unlockedSet = new Set(sv.unlockedRecipes ?? []);
    // 工作站进度
    const stBar = el('div', 'sv-stations');
    for (const [id, name] of Object.entries(STATION_NAMES)) {
      const has = id === 'hand' || sv.stations.includes(id);
      stBar.append(el('span', 'sv-station-chip' + (has ? ' is-owned' : ''), has ? `✓ ${name}` : name));
    }
    targetBody.append(stBar);

    // 分类 + 状态筛选（可制作 / 已解锁 / 全部）
    const chips = el('div', 'yard-chips');
    for (const [key, label] of [
      ['station', '工作站'], ['smelt', '熔炼加工'], ['gear', '武器防具'], ['tower', '防御塔'], ['food', '食物药剂'],
    ]) {
      const b = btn(label, () => { craftFilter = key; renderCurrent(); }, 'growth-pick');
      b.setAttribute('aria-pressed', String(craftFilter === key));
      chips.append(b);
    }
    targetBody.append(chips);

    const modeBar = el('div', 'sv-craft-modes');
    for (const [m, label] of [['all', '全部配方'], ['ready', '现在可做'], ['unlocked', '工作站已解']]) {
      const mb = btn(label, () => { craftMode = m; renderCurrent(); }, 'sv-mode-chip');
      mb.setAttribute('aria-pressed', String(craftMode === m));
      modeBar.append(mb);
    }
    const unlockedCount = WORKSHOP_RECIPES.filter(({ id }) => unlockedSet.has(id)).length;
    modeBar.append(el('span', 'sv-craft-progress', `图鉴 ${unlockedCount}/${WORKSHOP_RECIPES.length}`));
    targetBody.append(modeBar);

    const list = WORKSHOP_RECIPES.filter(r => {
      const m = SURVIVAL_ITEMS[r.id];
      const matchCat = craftFilter === 'smelt' ? m.category === 'bar' : m.category === craftFilter;
      if (!matchCat) return false;
      const hasStation = r.station === 'hand' || sv.stations.includes(r.station);
      const canPay = Object.entries(r.cost).every(([k, n]) => stock(k) >= n);
      if (craftMode === 'ready') return hasStation && canPay && !(m.station && sv.stations.includes(r.id));
      if (craftMode === 'unlocked') return hasStation;
      return true;
    });

    if (!list.length) {
      targetBody.append(el('p', 'growth-hint', '当前筛选下暂无配方，可切回「全部配方」或点击缺料胶囊查看获取途径。'));
      return;
    }

    for (const r of list) {
      const m = SURVIVAL_ITEMS[r.id];
      const hasStation = r.station === 'hand' || sv.stations.includes(r.station);
      const maxTimes = Math.min(50, ...Object.entries(r.cost).map(([k, n]) => Math.floor(stock(k) / n)));
      const canPay = maxTimes >= 1;
      const isOwnedStation = m.station && sv.stations.includes(r.id);
      const isFirst = !unlockedSet.has(r.id);
      const stackable = !m.station && !m.tower;

      const card = el('section', 'yard-recipe' + (hasStation && canPay ? ' is-ready' : '') + (!hasStation ? ' is-locked-station' : ''));
      const iconBox = el('div', 'yard-art-frame');
      if (m.tower) iconBox.append(towerSvg(r.id));
      else iconBox.append(el('span', 'sv-craft-glyph', m.glyph));

      const body = el('div', 'yard-recipe-body');
      const head = el('div', 'yard-recipe-head');
      head.append(el('strong', '', r.count > 1 ? `${m.name} ×${r.count}` : m.name));
      if (isFirst && !isOwnedStation) head.append(el('span', 'sv-new-badge', '新配方'));
      head.append(el('span', 'yard-badge', `需${STATION_NAMES[r.station]}`));
      const ownQty = stock(r.id);
      if (ownQty > 0 && !m.station) head.append(el('span', 'sv-own-badge', `已拥×${ownQty}`));

      const metaDesc = m.desc ?? (m.atk ? `攻击 +${m.atk}` : m.def ? `防御 +${m.def}` : m.stamina ? `体力 +${m.stamina}` : `可售 ${m.price} 沙币`);
      const costRow = el('div', 'yard-cost');
      for (const [k, n] of Object.entries(r.cost)) {
        const have = stock(k);
        const pill = el('button', 'yard-cost-pill sv-cost-btn ' + (have < n ? 'yard-short' : 'is-ready'), `${itemName(k)} ${have}/${n}`);
        pill.type = 'button';
        pill.title = '点击查看获取方式';
        pill.setAttribute('aria-haspopup', 'dialog');
        pill.setAttribute('aria-expanded', 'false');
        pill.addEventListener('click', () => showSourceTip(targetBody, pill, k));
        costRow.append(pill);
      }
      body.append(head, el('small', 'yard-recipe-use', metaDesc), costRow);

      const actWrap = el('div', 'sv-recipe-acts');
      const ownedTag = isOwnedStation ? '已拥有' : !hasStation ? `缺${STATION_NAMES[r.station]}` : '合成';
      const action = btn(ownedTag, () => run('craft-item', r.id), 'growth-action yard-recipe-btn');
      action.disabled = isOwnedStation || !hasStation || !canPay;
      actWrap.append(action);
      if (stackable && hasStation && maxTimes >= 2) {
        const batchRow = el('div', 'sv-batch-row');
        if (maxTimes >= 5) batchRow.append(btn('×5', () => run('craft-item', r.id, { count: 5 }), 'sv-batch-btn'));
        batchRow.append(btn(`最大×${maxTimes}`, () => run('craft-item', r.id, { count: maxTimes }), 'sv-batch-btn'));
        actWrap.append(batchRow);
      }
      card.append(iconBox, body, actWrap);
      targetBody.append(card);
    }
  }

  function renderGuardCard(target) {
    const sv = snapshot.growth.survival;
    const stats = computeStats(sv);
    const card = el('section', 'sv-stats-card sv-guard-card');
    const head = el('div', 'sv-guard-head');
    const avatar = el('img', 'sv-guard-avatar');
    avatar.src = visitorImage('liu-suifeng');
    avatar.alt = '护卫柳随风';
    const meta = el('div');
    meta.append(
      el('strong', '', '护卫 · 柳随风'),
      el('small', 'sv-guard-status', guardStatus(sv, sv.houseLevel > 0 && isBeijingNight(now()))),
    );
    head.append(avatar, meta);
    const grid = el('div', 'sv-stats-grid');
    for (const [label, val, cls] of [
      ['生命', `${sv.hp} / ${stats.maxHp}`, 'is-hp'],
      ['法力', `${sv.mana} / ${stats.maxMana}`, 'is-mp'],
      ['攻击', String(stats.atk), 'is-atk'],
      ['防御', String(stats.def), 'is-def'],
      ['法伤+', String(stats.magicBonus), 'is-mag'],
      ['塔火力', String(stats.towerAtk), 'is-tower'],
    ]) {
      const box = el('div', 'sv-stat-box ' + cls);
      box.append(el('small', '', label), el('strong', '', val));
      grid.append(box);
    }
    card.append(head, grid);
    target.append(card);
  }

  function renderMagic(svBody) {
    const sv = snapshot.growth.survival;
    renderGuardCard(svBody);
    svBody.append(el('h3', '', '柳随风装备穿戴'));
    const eqCard = el('div', 'sv-equip-row');
    for (const [slot, label, emptyHint] of [['weapon', '武器', '未穿戴'], ['armor', '防具', '未穿戴']]) {
      const id = sv.equipped[slot];
      const box = el('div', 'sv-stat-box sv-equip-slot ' + (id ? (slot === 'weapon' ? 'is-atk is-equipped' : 'is-def is-equipped') : 'is-empty'));
      box.append(el('small', '', label), el('strong', '', id ? `${itemGlyph(id)} ${itemName(id)}` : emptyHint));
      eqCard.append(box);
    }
    svBody.append(eqCard);

    const ownedGear = Object.keys(SURVIVAL_ITEMS).filter(k => SURVIVAL_ITEMS[k].slot && stock(k) > 0);
    if (!ownedGear.length) {
      svBody.append(el('p', 'growth-hint', '还没合成武器或防具，去「工坊 → 生存合成 → 武器防具」为柳随风锻造吧！'));
    } else {
      for (const id of ownedGear) {
        const m = SURVIVAL_ITEMS[id];
        const wearing = sv.equipped[m.slot] === id;
        const r = el('div', 'growth-row sv-rich-row' + (wearing ? ' is-active-row' : ''));
        const info = el('div', 'sv-item-copy');
        const title = el('div', 'sv-item-title');
        title.append(el('strong', '', m.name));
        if (wearing) title.append(el('span', 'sv-chip is-def', '已穿戴'));
        const statsRow = el('div', 'sv-meta-row');
        if (m.atk) statsRow.append(el('span', 'sv-chip is-atk', `攻击 +${m.atk}`));
        if (m.def) statsRow.append(el('span', 'sv-chip is-def', `防御 +${m.def}`));
        if (m.maxMana) statsRow.append(el('span', 'sv-chip is-mp', `法力 +${m.maxMana}`));
        info.append(title, statsRow);
        r.append(el('span', 'sv-glyph', m.glyph), info, btn(wearing ? '卸下' : '装备', () => run('equip-gear', id), wearing ? 'growth-pick' : 'growth-action yard-recipe-btn'));
        svBody.append(r);
      }
    }

    svBody.append(el('h3', '', '柳随风魔法书'));
    for (const [id, sp] of Object.entries(SPELLS)) {
      const learned = sv.spells.includes(id);
      const r = el('div', 'growth-row sv-rich-row' + (learned ? ' is-active-row' : ''));
      const info = el('div', 'sv-item-copy');
      const title = el('div', 'sv-item-title');
      title.append(el('strong', '', sp.name), el('span', 'sv-chip is-mp', `法力 ${sp.manaCost}`));
      if (learned) title.append(el('span', 'sv-chip is-def', '已掌握'));
      info.append(title, el('small', 'sv-item-desc', sp.desc));
      if (!learned) {
        const costRow = el('div', 'sv-meta-row');
        for (const [k, n] of Object.entries(sp.cost)) {
          const have = stock(k);
          costRow.append(el('span', 'sv-chip ' + (have < n ? 'is-short' : 'is-loot'), `${itemName(k)} ${have}/${n}`));
        }
        info.append(costRow);
      }
      const can = Object.entries(sp.cost).every(([k, n]) => stock(k) >= n);
      const b = btn(learned ? '已学会' : '学习', () => run('learn-spell', id), learned ? 'growth-pick' : 'growth-action yard-recipe-btn');
      b.disabled = learned || !can;
      r.append(el('span', 'sv-glyph', '✨'), info, b);
      svBody.append(r);
    }

    renderFoodList(
      svBody,
      meta => meta.stamina > 0 || meta.hp > 0 || meta.mana > 0,
      '柳随风补给',
      '暂时没有补给，可在「工坊 → 生存合成 → 食物药剂」制作。',
    );
  }

  function renderDefense(svBody) {
    const sv = snapshot.growth.survival;
    const stats = computeStats(sv);
    renderGuardCard(svBody);
    if (sv.activeBeast) {
      const b = sv.activeBeast;
      const arena = el('section', 'sv-beast-arena');
      arena.append(beastSvg(b.id));
      const info = el('div', 'sv-item-copy');
      const statusRow = el('div', 'sv-meta-row');
      statusRow.append(
        el('span', 'sv-chip is-hp', `血量 ${b.hp}/${b.maxHp}`),
        el('span', 'sv-chip is-atk', `攻击 ${b.atk}`),
      );
      if (b.slowed) statusRow.append(el('span', 'sv-chip is-mp', '冰霜减速'));
      if (b.shielded) statusRow.append(el('span', 'sv-chip is-gold', '护盾激活'));
      info.append(el('h3', '', `第 ${b.wave} 波 · ${b.name}`), statusRow);
      const hpBar = document.createElement('progress');
      hpBar.className = 'sv-beast-hp';
      hpBar.max = b.maxHp;
      hpBar.value = Math.max(0, b.hp);
      info.append(hpBar);
      const acts = el('div', 'yard-actions');
      acts.append(btn('⚔ 随风挥击', () => run('beast-attack', b.id), 'growth-action sv-danger-btn'));
      for (const spId of sv.spells) {
        const sp = SPELLS[spId];
        const sb = btn(`✨ ${sp.name}`, () => run('beast-cast', spId), 'growth-pick');
        sb.disabled = sv.mana < sp.manaCost;
        acts.append(sb);
      }
      info.append(acts);
      arena.append(info);
      svBody.append(arena);
    }

    svBody.append(el('h3', '', `已部署防御塔 · 火力 ${stats.towerAtk} / 防御 ${stats.towerDef}`));
    if (!sv.towers.length) {
      svBody.append(el('p', 'growth-hint', '尚未建造防御塔。去「工坊 → 生存合成 → 防御塔」造一座木箭塔护院吧！'));
    } else {
      const grid = el('div', 'sv-tower-grid');
      for (const id of sv.towers) {
        const card = el('div', 'sv-tower-card');
        const statsRow = el('div', 'sv-meta-row');
        statsRow.append(
          el('span', 'sv-chip is-atk', `攻+${SURVIVAL_ITEMS[id].towerAtk}`),
          el('span', 'sv-chip is-def', `防+${SURVIVAL_ITEMS[id].towerDef}`),
        );
        card.append(towerSvg(id), el('strong', '', SURVIVAL_ITEMS[id].name), statsRow);
        grid.append(card);
      }
      svBody.append(grid);
    }
    if (sv.battleLog?.length) {
      svBody.append(el('h3', '', '防卫日志'));
      const ul = el('ul', 'sv-log');
      for (const line of sv.battleLog) ul.append(el('li', '', line));
      svBody.append(ul);
    }
  }

  function renderHouseCard(target) {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    const card = el('section', 'growth-project sv-house-card');
    card.append(houseSvg(sv.houseLevel || 1));
    const info = el('div');
    const current = HOUSE_LEVELS[sv.houseLevel - 1];
    const next = HOUSE_LEVELS[sv.houseLevel];
    const link = el('a', 'growth-action yard-recipe-btn sv-house-link', '进入雪夜小屋');
    link.href = HOUSE_URL;
    info.append(el('h3', '', current?.name ?? '沙沙的小房子'), link);
    if (next) {
      const costRow = el('div', 'yard-cost');
      const costs = Object.entries(next.cost);
      for (const [k, n] of costs) {
        const have = stock(k);
        costRow.append(el('small', 'yard-cost-pill ' + (have < n ? 'yard-short' : 'is-ready'), `${itemName(k)} ${have}/${n}`));
      }
      const b = btn(`${current ? '升级为' : '建造'}${next.name}`, () => run('house-build', String(next.level)), 'growth-action yard-recipe-btn');
      b.disabled = !costs.every(([k, n]) => stock(k) >= n);
      const hint = current ? '升级可加快柳随风夜间恢复。' : '建造后，柳随风可在夜间恢复体力和生命。';
      info.append(el('p', '', hint), costRow, b);
    }
    card.append(info);
    target.append(card);
  }

  function renderSub(target, sub) {
    if (!snapshot?.growth?.survival) {
      target.append(el('p', 'growth-hint', '正在读取沙沙的状态…'));
      return;
    }
    activeHost = target;
    if (sub === 'skills' || sub === 'status') {
      renderStatus(target);
      renderSkills(target);
      startTicker();
    } else if (sub === 'magic') {
      renderMagic(target);
    } else if (sub === 'defense') {
      renderDefense(target);
    } else if (sub === 'craft') {
      renderCraft(target);
    }
  }

  function renderLiuDialog() {
    if (!liuDialog || !liuBody) return;
    const defenseBtn = liuTabButtons.find(b => b.dataset.liuTab === 'defense');
    if (defenseBtn) defenseBtn.textContent = hasBeast() ? '⚠ 迎战猛兽' : '防卫迎战';
    for (const b of liuTabButtons) b.setAttribute('aria-selected', String(b.dataset.liuTab === liuTab));
    liuBody.replaceChildren();
    if (!snapshot?.growth?.survival) {
      liuBody.append(el('p', 'growth-hint', '正在读取柳随风的状态…'));
      return;
    }
    if (liuTab === 'defense') renderDefense(liuBody);
    else renderMagic(liuBody);
  }

  function renderShashaDialog() {
    if (!shashaDialog || !shashaBody) return;
    shashaBody.replaceChildren();
    shashaWork?.replaceChildren();
    if (!snapshot?.growth?.survival) {
      shashaBody.append(el('p', 'growth-hint', '正在读取沙沙的状态…'));
      return;
    }
    activeHost = shashaBody;
    renderStatus(shashaBody);
    renderSkills(shashaBody, shashaWork);
    startTicker();
  }

  function renderCurrent() {
    if (!snapshot) return;
    if (liuDialog?.open) renderLiuDialog();
    if (shashaDialog?.open) renderShashaDialog();
    onRerender?.();
  }

  function startTicker() {
    clearInterval(timer);
    timer = setInterval(() => {
      const sv = snapshot?.growth?.survival;
      if (!sv?.activeTask || !activeHost?.isConnected) return;
      const panel = shashaDialog?.open ? shashaWork : activeHost;
      const node = panel?.querySelector('.sv-task-countdown');
      if (!node) return;
      const left = sv.activeTask.endsAt - now();
      node.textContent = left > 0 ? `预计还需 ${fmtSec(left)}` : '收获将自动入库';
    }, 1000);
  }

  // 每个完工时间只安排一次同步，离线补结算走原有宝箱同步。
  function scheduleWorkSync() {
    clearTimeout(workSyncTimer);
    const deadline = snapshot?.growth?.survival?.activeTask?.endsAt;
    if (!deadline || deadline === requestedWorkDeadline || document.hidden) return;
    workSyncTimer = setTimeout(() => {
      if (document.hidden) return;
      requestedWorkDeadline = deadline;
      treasure()?.sync();
    }, Math.max(0, deadline - now()) + 250);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestedWorkDeadline = 0;
    scheduleWorkSync();
    syncSleepScene();
  });
  window.addEventListener('online', () => {
    requestedWorkDeadline = 0;
    scheduleWorkSync();
  });

  function openLiu(nextTab) {
    if (!liuDialog) return;
    if (nextTab === 'magic' || nextTab === 'defense') liuTab = nextTab;
    else liuTab = hasBeast() ? 'defense' : 'magic';
    if (liuStatus) liuStatus.textContent = '';
    if (!liuDialog.open) liuDialog.showModal();
    renderLiuDialog();
  }

  function openShasha() {
    if (!shashaDialog) return;
    if (snapshot?.growth?.survival?.activeTask) guard?.primeWorkAudio();
    if (shashaStatus) shashaStatus.textContent = '';
    if (!shashaDialog.open) shashaDialog.showModal();
    requestedWorkDeadline = 0;
    scheduleWorkSync();
    renderShashaDialog();
  }

  function open(nextTab = 'skills') {
    if (nextTab === 'craft') {
      openBook?.('craft', 'survival');
      return;
    }
    if (nextTab === 'magic' || nextTab === 'defense') {
      openLiu(nextTab);
      return;
    }
    openShasha();
  }

  document.getElementById('liu-close')?.addEventListener('click', () => liuDialog.close());
  document.getElementById('shasha-close')?.addEventListener('click', () => shashaDialog.close());
  const bindBackdropClose = dialog => dialog?.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  bindBackdropClose(liuDialog);
  bindBackdropClose(shashaDialog);
  for (const node of document.querySelectorAll('#shasha-walker, .stage-wishes')) {
    node.addEventListener('click', () => openShasha());
  }
  for (const b of liuTabButtons) {
    b.addEventListener('click', () => {
      liuTab = b.dataset.liuTab;
      if (liuStatus) liuStatus.textContent = '';
      renderLiuDialog();
      if (liuBody) liuBody.scrollTop = 0;
    });
  }
  beastAlert?.addEventListener('click', () => openLiu('defense'));
  guardNode?.addEventListener('click', () => openLiu(hasBeast() ? 'defense' : 'magic'));

  function accept(treasureState, time) {
    snapshot = treasureState;
    serverTime = time ?? Date.now();
    clockOffset = serverTime - Date.now();
    if (snapshot?.growth?.survival?.activeTask) {
      plannedWork = [];
      workReportDismissed = false;
    }
    scheduleWorkSync();
    renderEntry();
    syncSceneProps();
    syncSleepScene();
    renderCurrent();
  }

  const hasBeast = () => Boolean(snapshot?.growth?.survival?.activeBeast);
  const eatenPets = () => snapshot?.growth?.survival?.eatenPets ?? [];
  return { accept, open, openLiu, openShasha, renderSub, renderHouseCard, renderEatenPets, hasBeast, eatenPets };
}
