import {
  CRAFT_RECIPES, EDIBLE_EXTRAS, HOUSE_LEVELS, ITEM_SOURCES, REVIVE_COST_COINS,
  ROOM_FLOORS, ROOM_WALLS, SHASHA_LEVEL_XP, SKILL_TASKS, SKILL_XP_TABLE, SPELLS, STATION_NAMES,
  SURVIVAL_ITEMS, TASK_BY_ID, WORK_QUEUE_LIMIT, computeHouseRating, computeStats,
  isBeijingNight, shashaLevel, skillLevel, workDuration,
} from './survival-rules.mjs?v=1.4.1';
import { MATERIALS } from './growth-rules.mjs?v=1.1.0';
import { GIFT_NAMES, SHOP_COPY, TREASURE_COPY } from './garden-copy.mjs?v=1.7.2';
import { beastSvg, furnitureSvg, houseSvg, towerSvg } from './survival-art.js?v=2.4.0';
import { ROOM_FURNITURE, createHouseRoom } from './house-room.js?v=1.2.4';
import { CLOTH_COLORS, ROOM_PARTS, ROOM_PRESETS, readRoomOutfit, roomDefault } from './house-outfit.mjs?v=1.1.1';
import { visitorImage } from './shasha-art.js?v=1.1.1';

const PET_NAMES = { dog: '旺财', cat: '小猫', panda: '熊猫', capybara: '卡皮巴拉', otter: '水獭' };
const TOWER_SPOTS = [[3, 12], [30, 17], [70, 18], [97, 14]];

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

export function createSurvival(scene, hooks) {
  const { treasure, shasha, guard, critters, groundDepth, announce, onAlertChange, onRerender, openBook } = hooks;
  const houseDialog = document.getElementById('shasha-house-dialog');
  const houseBody = document.getElementById('house-body');
  const houseStatus = document.getElementById('house-status');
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
  const menuHouseLabel = document.getElementById('menu-house-label');
  const beastAlert = document.getElementById('beast-alert');
  const guardNode = document.getElementById('liu-guard');
  const guardTag = document.getElementById('liu-guard-tag');
  const liuHpFill = document.getElementById('liu-hp-fill');
  const liuHpText = document.getElementById('liu-hp-text');
  const liuMpFill = document.getElementById('liu-mp-fill');
  const liuMpText = document.getElementById('liu-mp-text');
  const liuStaFill = document.getElementById('liu-sta-fill');
  const liuStaText = document.getElementById('liu-sta-text');
  const depthLayer = document.getElementById('scene-depth');

  let craftFilter = 'station';
  let craftMode = 'all'; // all | ready | unlocked
  let sourceTip = null;
  let liuTab = 'magic';
  let room;
  let fitting = null;
  let overview = true;
  let decorating = false;
  let outside = false;
  let houseNoticeTimer;
  let selectedFurniture = 'furn-bed';
  let houseTrayTab = 'furniture'; // furniture | wall | floor
  let previewWall = null;
  let previewFloor = null;
  let snapshot;
  let serverTime = Date.now();
  let clockOffset = 0;
  let pending = false;
  let timer;
  let activeHost = null;
  let plannedWork = [];
  let workReportDismissed = false;
  let workSyncTimer;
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

  function showMsg(msg, isHouse = false) {
    if (isHouse && houseStatus) {
      clearTimeout(houseNoticeTimer);
      houseStatus.textContent = msg ?? '';
      houseNoticeTimer = setTimeout(() => { houseStatus.textContent = ''; }, 3600);
    }
    if (!isHouse && liuDialog?.open && liuStatus) liuStatus.textContent = msg ?? '';
    if (!isHouse && shashaDialog?.open && shashaStatus) shashaStatus.textContent = msg ?? '';
    announce?.(msg);
  }

  async function run(op, id, isHouse = false, extra = null) {
    if (pending || !snapshot) return;
    pending = true;
    try {
      const payload = extra ? { op, id, ...extra } : { op, id };
      const res = await treasure().survive(payload);
      const msg = res?.growthEvent?.message;
      if (msg) showMsg(msg, isHouse);
      return res;
    } finally {
      pending = false;
    }
  }

  function syncSceneProps() {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    // 沙沙的小房子
    let houseNode = depthLayer.querySelector('#yard-shasha-house');
    const path = scene.querySelector('#yard-house-path');
    if (path) path.style.display = sv.houseLevel > 0 ? '' : 'none';
    if (sv.houseLevel > 0) {
      if (!houseNode || houseNode.dataset.level !== String(sv.houseLevel)) {
        houseNode?.remove();
        houseNode = el('button', 'garden-prop yard-shasha-house');
        houseNode.id = 'yard-shasha-house';
        houseNode.type = 'button';
        houseNode.dataset.ground = '.95';
        houseNode.dataset.perspective = '';
        houseNode.dataset.level = String(sv.houseLevel);
        houseNode.setAttribute('aria-label', '进入沙沙的小房子');
        houseNode.append(houseSvg(sv.houseLevel));
        const zzz = el('span', 'house-zzz', 'Zzz');
        zzz.setAttribute('aria-hidden', 'true');
        houseNode.append(zzz);
        houseNode.addEventListener('click', () => openHouse());
        depthLayer.append(houseNode);
      }
      houseNode.classList.toggle('is-sleeping', Boolean(sv.sleeping));
    } else {
      houseNode?.remove();
    }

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
      guardNode.classList.toggle('is-resting', Boolean(!alert && sv.houseLevel > 0 && (sv.sleeping || isBeijingNight(now()))));
      const detail = skill ? `正在${workLabel}` : alert ? `戒备${sv.activeBeast.name}` : '查看战备与防卫';
      const stats = computeStats(sv);
      guardNode.setAttribute('aria-label', `柳随风，${detail}，体力 ${sv.stamina} / ${stats.maxStamina}`);
      if (guardTag) guardTag.textContent = skill ? `柳随风 · ${workLabel}` : alert ? '柳随风 · 迎战' : '护卫 · 柳随风';
    }
    critters?.setEatenPets?.(sv.eatenPets ?? []);
    shasha?.setSleeping?.(Boolean(!sv.activeTask && sv.houseLevel > 0 && (sv.sleeping || isBeijingNight(now()))));
    guard?.setWork(skill);
  }

  function renderEntry() {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    const stats = computeStats(sv);
    if (miniSummary) {
      if (sv.activeBeast) {
        miniSummary.replaceChildren(el('span', 'sv-inline-alert', `⚠ ${sv.activeBeast.name}来袭 · 随风迎战`));
      } else {
        const meter = (cls, label, val, max) => {
          const row = el('span', 'hud-meter ' + cls);
          const lbl = el('small', '', label);
          const bar = el('span', 'hud-track');
          const fill = el('i');
          fill.style.width = `${Math.max(0, Math.min(100, Math.round(val / Math.max(1, max) * 100)))}%`;
          bar.append(fill);
          const num = el('b', '', `${val}/${max}`);
          row.append(lbl, bar, num);
          return row;
        };
        miniSummary.replaceChildren(
          meter('is-sta', '柳随风体力', sv.stamina, stats.maxStamina),
        );
      }
    }
    const pct = (val, max) => `${Math.max(0, Math.min(100, Math.round(val / Math.max(1, max) * 100)))}%`;
    if (liuHpFill) liuHpFill.style.width = pct(sv.hp, stats.maxHp);
    if (liuHpText) liuHpText.textContent = `${sv.hp}/${stats.maxHp}`;
    if (liuMpFill) liuMpFill.style.width = pct(sv.mana, stats.maxMana);
    if (liuMpText) liuMpText.textContent = `${sv.mana}/${stats.maxMana}`;
    if (liuStaFill) liuStaFill.style.width = pct(sv.stamina, stats.maxStamina);
    if (liuStaText) liuStaText.textContent = `${sv.stamina}/${stats.maxStamina}`;
    if (menuBeastDot) menuBeastDot.hidden = !sv.activeBeast;
    if (menuHouseLabel) menuHouseLabel.textContent = sv.houseLevel ? (sv.sleeping ? '进入小房子（熟睡）' : '进入小房子') : '建造小房子';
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
      if (meta.hp) badges.append(el('span', 'sv-chip is-hp', `随风命 +${meta.hp}`));
      if (meta.mana) badges.append(el('span', 'sv-chip is-mp', `随风法 +${meta.mana}`));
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
    const card = el('section', 'sv-stats-card');
    const head = el('div', 'sv-stamina-head');
    const xp = sv.shashaXp ?? 0;
    const level = shashaLevel(xp);
    const next = SHASHA_LEVEL_XP[level];
    head.append(el('small', '', `沙沙 Lv.${level}`), el('strong', '', next ? `经验 ${xp} / ${next}` : '已满级'));
    card.append(head);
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
    svBody.append(el('p', 'growth-hint', '柳随风负责采集，沙沙在旁监工。'));
    const skGrid = el('div', 'sv-skills-bar');
    for (const [key, label] of [['logging', '伐木'], ['mining', '挖矿'], ['building', '建筑']]) {
      const xp = sv.skills[key] ?? 0;
      const lv = skillLevel(xp);
      const next = SKILL_XP_TABLE[lv] ?? xp;
      const box = el('div', 'sv-skill-pill');
      box.append(el('small', '', `${label} Lv.${lv}`), el('strong', '', next > xp ? `${xp}/${next}` : '满级'));
      skGrid.append(box);
    }
    svBody.append(skGrid);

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
      actions.append(btn('取消剩余工作', () => run('cancel-task', taskId, false, { endsAt }), 'growth-pick'));
      (footer ?? svBody).append(dock);
      return;
    }

    const taskButtons = new Map();
    const depart = btn('出发', async () => {
      const tasks = plannedWork.slice();
      refreshPlan(true);
      try {
        const result = await run('start-work', undefined, false, { tasks });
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

    for (const [groupKey, groupTitle, groupGlyph] of [
      ['logging', '伐木任务 · 木材 / 金叶 / 树果', '🪓'],
      ['mining', '挖矿任务 · 煤炭 / 石材 / 金属', '⛏'],
    ]) {
      svBody.append(el('h3', '', groupTitle));
      for (const task of SKILL_TASKS.filter(t => t.skill === groupKey)) {
        const card = el('div', 'growth-row sv-rich-row');
        const icon = el('span', 'sv-glyph', groupGlyph);
        const info = el('div', 'sv-item-copy');
        const title = el('div', 'sv-item-title');
        title.append(
          el('strong', '', task.name),
          el('span', 'sv-chip is-time', fmtSec(task.durationMs)),
          el('span', 'sv-chip is-sta', `体力 -${task.staminaCost}`),
          el('span', 'sv-chip', `经验 +${task.shashaXp}`),
        );
        const lootRow = el('div', 'sv-meta-row');
        for (const [k, a, b] of task.loot) {
          lootRow.append(el('span', 'sv-chip is-loot', `${itemName(k)} ${a}-${b}`));
        }
        info.append(title, el('small', 'sv-item-desc', task.desc), lootRow);
        const arrange = btn('安排', () => {
          plannedWork.push(task.id);
          workReportDismissed = true;
          refreshPlan();
          list.scrollTop = list.scrollHeight;
          if (arrange.disabled) depart.focus({ preventScroll: true });
        }, 'growth-pick');
        arrange.setAttribute('aria-label', `安排一项${task.name}`);
        taskButtons.set(task.id, arrange);
        card.append(icon, info, arrange);
        svBody.append(card);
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

  function renderCraft(targetBody, isHouse = false) {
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
      ['station', '工作站'], ['smelt', '熔炼加工'], ['gear', '武器防具'], ['tower', '防御塔'], ['food', '食物药剂'], ['furniture', '房屋家具'],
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
    modeBar.append(el('span', 'sv-craft-progress', `图鉴 ${unlockedSet.size}/${CRAFT_RECIPES.length}`));
    targetBody.append(modeBar);

    const list = CRAFT_RECIPES.filter(r => {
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
      const stackable = !m.station && !m.tower && !m.furniture;

      const card = el('section', 'yard-recipe' + (hasStation && canPay ? ' is-ready' : '') + (!hasStation ? ' is-locked-station' : ''));
      const iconBox = el('div', 'yard-art-frame');
      if (m.tower) iconBox.append(towerSvg(r.id));
      else if (m.furniture) iconBox.append(furnitureSvg(r.id));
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
      const action = btn(ownedTag, () => run('craft-item', r.id, isHouse), 'growth-action yard-recipe-btn');
      action.disabled = isOwnedStation || !hasStation || !canPay;
      actWrap.append(action);
      if (stackable && hasStation && maxTimes >= 2) {
        const batchRow = el('div', 'sv-batch-row');
        if (maxTimes >= 5) batchRow.append(btn('×5', () => run('craft-item', r.id, isHouse, { count: 5 }), 'sv-batch-btn'));
        batchRow.append(btn(`最大×${maxTimes}`, () => run('craft-item', r.id, isHouse, { count: maxTimes }), 'sv-batch-btn'));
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
      el('small', '', sv.activeBeast ? '正在戒备猛兽，随时可以迎战！' : (sv.houseLevel && (sv.sleeping || isBeijingNight(now())) ? '守夜休整中，生命缓慢恢复。' : '常驻小院，守护沙沙与伙伴们。')),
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
    const stamina = el('div', 'sv-stamina-head');
    stamina.append(el('small', '', '体力'), el('strong', '', `${sv.stamina} / ${stats.maxStamina}`));
    const bar = document.createElement('progress');
    bar.className = 'sv-stamina-bar';
    bar.max = stats.maxStamina;
    bar.value = sv.stamina;
    bar.setAttribute('aria-label', '柳随风体力');
    card.append(head, stamina, bar, grid);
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

  function chooseFurniture(id) {
    outside = false;
    decorating = true;
    houseTrayTab = 'furniture';
    previewWall = null;
    previewFloor = null;
    selectedFurniture = id;
    renderHouse();
  }

  function renderHouse() {
    const sv = snapshot?.growth?.survival;
    if (!sv || !houseBody || !houseDialog?.open) return;
    // 切换装扮只重建工具栏。保留画布和焦点，避免水纹跳回起点。
    const focused = houseBody.contains(document.activeElement) ? document.activeElement.dataset.control : '';
    const dockGrid = houseBody.querySelector('.house-dock-grid, .house-closet');
    const previousScroll = [dockGrid?.scrollLeft ?? 0, dockGrid?.scrollTop ?? 0];
    for (const child of Array.from(houseBody.children)) {
      if (!sv.houseLevel || child !== room?.element) child.remove();
    }
    const stats = computeStats(sv);
    const period = scene.dataset.period || (isBeijingNight(now()) ? 'night' : 'noon');
    const night = period === 'night';
    const nextLv = HOUSE_LEVELS[sv.houseLevel];
    const currentLv = HOUSE_LEVELS[sv.houseLevel - 1];
    houseDialog.classList.toggle('is-night', night);
    houseBody.classList.toggle('is-decorating', decorating);

    if (!sv.houseLevel) {
      room?.pause();
      const wrap = el('div', 'house-unbuilt-card');
      const hero = el('section', 'growth-project');
      hero.append(houseSvg(1));
      const info = el('div');
      const costRow = el('div', 'yard-cost');
      for (const [k, n] of Object.entries(HOUSE_LEVELS[0].cost)) {
        const have = stock(k);
        costRow.append(el('small', 'yard-cost-pill ' + (have < n ? 'yard-short' : 'is-ready'), `${itemName(k)} ${have}/${n}`));
      }
      info.append(el('h3', '', '给沙沙造一间小房子'), el('p', '', HOUSE_LEVELS[0].desc), costRow);
      hero.append(info);
      const b = btn('建造暖木小屋', () => run('house-build', '1', true), 'growth-action growth-wide');
      b.disabled = !Object.entries(HOUSE_LEVELS[0].cost).every(([k, n]) => stock(k) >= n);
      wrap.append(hero, b);
      houseBody.append(wrap);
      return;
    }

    const placed = new Set(sv.placedFurniture ?? []);
    const activeWallId = previewWall && ROOM_WALLS[previewWall] ? previewWall : (sv.roomWall || 'wall-cream');
    const activeFloorId = previewFloor && ROOM_FLOORS[previewFloor] ? previewFloor : (sv.roomFloor || 'floor-oak');
    const rating = stats.houseRating ?? computeHouseRating(sv);

    room ??= createHouseRoom(SURVIVAL_ITEMS, chooseFurniture);
    if (!room.element.parentNode) houseBody.append(room.element);
    const outfit = fitting ? fitting.outfit : readRoomOutfit(sv.roomOutfit);
    // 左侧工具栏和底栏都会改变可见范围，等控件归位后再计算镜头。
    const updateRoom = () => room.update({
      outside, fitting: Boolean(fitting), overview: overview && !fitting,
      wall: ROOM_WALLS[activeWallId] ?? ROOM_WALLS['wall-cream'],
      floor: ROOM_FLOORS[activeFloorId] ?? ROOM_FLOORS['floor-oak'],
      period, season: scene.dataset.season, level: sv.houseLevel, placed,
      selected: decorating && houseTrayTab === 'furniture' ? selectedFurniture : null,
      sleeping: sv.sleeping,
      outfit: outfit ?? roomDefault(shasha.outfit()),
    });
    const hudTL = el('div', 'house-hud-tl');
    const rateChip = el('span', `house-chip is-grade is-grade-${rating.grade}`, `${rating.grade} · ${rating.score}`);
    rateChip.title = `${rating.title}（睡眠回体 ×${rating.sleepMult.toFixed(2)}）${rating.nextGrade ? `，距${rating.nextGrade}级还差 ${rating.nextMin - rating.score} 分` : '（已达最高评级！）'}`;
    hudTL.append(
      el('span', 'house-chip is-level', `${currentLv?.name ?? `Lv.${sv.houseLevel}`}`),
      rateChip,
      el('span', 'house-chip is-coins', `${snapshot.coins ?? 0} 沙币`),
    );
    if (sv.sleeping) hudTL.append(el('span', 'house-chip is-night', `沙沙熟睡 · 柳随风休整体力 +${stats.sleepRate}/时`));
    if (!decorating && !fitting) {
      const viewButton = btn(outside ? '进屋' : '看外观', () => {
        outside = !outside;
        overview = true;
        renderHouse();
      }, 'house-view-switch');
      viewButton.dataset.control = 'view';
      hudTL.append(viewButton);
      if (!outside) {
        const zoom = btn(overview ? '近看' : '全景', () => {
          overview = !overview;
          renderHouse();
        }, 'house-view-switch');
        zoom.dataset.control = 'zoom';
        zoom.setAttribute('aria-label', overview ? '近看小屋' : '恢复全景');
        hudTL.append(zoom);
      }
    }
    houseBody.append(hudTL);

    const bottomBar = el('div', 'house-bottom-bar');
    if (fitting) {
      renderFitting(bottomBar);
      houseBody.querySelector('.house-closet').scrollTop = previousScroll[1];
      houseBody.append(bottomBar);
      updateRoom();
      if (focused) houseBody.querySelector(`[data-control="${focused}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (decorating) renderDecorTools(bottomBar, sv, placed);
    const quickActs = el('div', 'house-quick-acts');
    const toggle = btn(decorating ? '完成布置' : '布置小屋', () => {
      outside = false;
      decorating = !decorating;
      previewWall = null;
      previewFloor = null;
      renderHouse();
    }, 'house-icon-pill house-edit');
    toggle.dataset.control = 'edit';
    toggle.setAttribute('aria-pressed', String(decorating));
    const sleep = btn(sv.activeTask ? '沙沙监工中' : sv.sleeping ? '轻唤起床' : '哄沙沙睡',
      () => run('house-sleep', 'toggle', true), 'house-icon-pill');
    sleep.disabled = Boolean(sv.activeTask);
    sleep.dataset.control = 'sleep';
    quickActs.append(toggle);
    if (!outside && !decorating) {
      const dress = btn('沙沙换装', () => {
        fitting = { part: 'presets', outfit: readRoomOutfit(sv.roomOutfit), saving: false };
        renderHouse();
        houseBody.querySelector('[data-control="presets"]')?.focus({ preventScroll: true });
      }, 'house-icon-pill house-fit');
      dress.dataset.control = 'dress';
      quickActs.append(dress);
    }
    quickActs.append(sleep, btn('合成台', () => { houseDialog.close(); craftFilter = 'furniture'; open('craft'); }, 'house-icon-pill'));
    if (nextLv) {
      const canUp = Object.entries(nextLv.cost).every(([k, n]) => stock(k) >= n);
      const cost = Object.entries(nextLv.cost).map(([k, n]) => `${itemName(k)} ${stock(k)}/${n}`).join(' · ');
      // 手机没有悬停提示，材料不足时也能点开查看需求。
      const upBtn = btn(canUp ? `升为${nextLv.name}` : '升级需求', () => {
        if (canUp) run('house-build', String(nextLv.level), true);
        else showMsg(`${nextLv.name} · ${cost}`, true);
      }, 'house-icon-pill');
      upBtn.dataset.control = 'upgrade';
      upBtn.title = `${nextLv.name} · ${cost}`;
      quickActs.append(upBtn);
    }
    bottomBar.append(quickActs);
    houseBody.append(bottomBar);
    updateRoom();
    if (decorating) {
      const grid = houseBody.querySelector('.house-dock-grid');
      [grid.scrollLeft, grid.scrollTop] = previousScroll;
      grid.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (focused) houseBody.querySelector(`[data-control="${focused}"]`)?.focus({ preventScroll: true });
  }

  function renderFitting(bottomBar) {
    const draft = fitting;
    const outfit = draft.outfit ?? roomDefault(shasha.outfit());
    const dock = el('aside', 'house-dock house-closet');
    dock.setAttribute('aria-label', '室内换装');
    const tabs = el('div', 'house-parts');
    const showPresets = draft.part === 'presets';
    const styles = el('div', showPresets ? 'house-presets' : 'house-cuts');
    const colors = el('div', 'house-dyes');
    const { name, styles: choices, tint } = ROOM_PARTS[draft.part] ?? {};
    const canDye = tint && outfit[draft.part] !== 'none';
    function option(label, control, checked, action) {
      const button = btn(label, action, 'house-choice');
      button.dataset.control = control;
      button.setAttribute('aria-pressed', String(checked));
      button.disabled = draft.saving;
      return button;
    }
    for (const [id, part] of Object.entries({ presets: { name: '套装' }, ...ROOM_PARTS })) {
      tabs.append(option(part.name, id, draft.part === id, () => {
        draft.part = id;
        renderHouse();
      }));
    }
    let description = '自由混搭';
    if (showPresets) {
      for (const [id, preset] of Object.entries(ROOM_PRESETS)) {
        const selected = Object.entries(preset.outfit).every(([key, value]) => outfit[key] === value);
        if (selected) description = preset.name;
        const choice = option(preset.name, 'preset-' + id, selected, () => {
          draft.outfit = { ...preset.outfit };
          renderHouse();
        });
        for (const key of ['topColor', 'skirtColor', 'pinColor']) {
          choice.style.setProperty('--' + key, CLOTH_COLORS[preset.outfit[key]][1]);
        }
        styles.append(choice);
      }
    } else {
      description = choices[outfit[draft.part]] + (canDye ? ' · ' + CLOTH_COLORS[outfit[tint]][0] : '');
      for (const [id, label] of Object.entries(choices)) {
        styles.append(option(label, 'cut-' + id, outfit[draft.part] === id, () => customize(draft.part, id)));
      }
    }
    function customize(key, value) {
      draft.outfit = { ...outfit, [key]: value };
      renderHouse();
    }
    dock.append(tabs, styles);
    if (canDye) {
      for (const [id, [label, color]] of Object.entries(CLOTH_COLORS)) {
        const b = option('', 'dye-' + id, outfit[tint] === id, () => customize(tint, id));
        b.style.setProperty('--dye', color);
        b.title = name + ' · ' + label;
        b.setAttribute('aria-label', b.title);
        colors.append(b);
      }
      dock.append(colors);
    }
    dock.append(
      el('div', 'house-fitting-note', draft.outfit ? description + ' · 仅在屋内穿' : '跟随院里的衣柜'),
      el('div', 'house-fitting-hint', '拖动手腕试动作，轻点沙沙挥手'),
    );
    houseBody.append(dock);
    const actions = el('div', 'house-quick-acts');
    function finish() {
      fitting = null;
      renderHouse();
      houseBody.querySelector('[data-control="dress"]')?.focus({ preventScroll: true });
    }
    const cancel = btn('取消', finish, 'house-icon-pill');
    cancel.dataset.control = 'cancel-fit';
    const reset = btn('跟随衣柜', () => {
      draft.outfit = null;
      renderHouse();
    }, 'house-icon-pill');
    reset.dataset.control = 'follow';
    const save = btn(draft.saving ? '保存中…' : '保存搭配', async () => {
      if (pending || draft.saving) return;
      draft.saving = true;
      renderHouse();
      const result = await run('house-outfit', 'room', true, { outfit: draft.outfit });
      if (fitting !== draft || !houseDialog.open) return;
      draft.saving = false;
      if (result?.growthEvent) return finish();
      showMsg('搭配没能保存，试穿已保留，请再试一次。', true);
      renderHouse();
    }, 'house-icon-pill house-edit');
    save.dataset.control = 'save-fit';
    cancel.disabled = reset.disabled = save.disabled = draft.saving;
    actions.append(cancel, reset, save);
    bottomBar.append(actions);
  }

  function renderDecorTools(bottomBar, sv, placed) {
    const unlockedWalls = new Set(sv.unlockedWalls ?? ['wall-cream']);
    const unlockedFloors = new Set(sv.unlockedFloors ?? ['floor-oak']);
    const dock = el('aside', 'house-dock');
    dock.setAttribute('aria-label', '小屋装扮');
    const dockTabs = el('div', 'house-dock-tabs');
    for (const [k, label] of [['furniture', '家具'], ['wall', '墙纸'], ['floor', '地板']]) {
      const tb = btn(label, () => {
        houseTrayTab = k;
        previewWall = null;
        previewFloor = null;
        renderHouse();
      }, 'house-dock-tab');
      tb.dataset.control = k;
      tb.setAttribute('aria-label', label);
      tb.setAttribute('aria-pressed', String(houseTrayTab === k));
      dockTabs.append(tb);
    }
    dock.append(dockTabs);

    const dockGrid = el('div', 'house-dock-grid');
    if (houseTrayTab === 'wall' || houseTrayTab === 'floor') {
      const isWall = houseTrayTab === 'wall';
      const table = isWall ? ROOM_WALLS : ROOM_FLOORS;
      const unlocked = isWall ? unlockedWalls : unlockedFloors;
      const equippedId = isWall ? (sv.roomWall || 'wall-cream') : (sv.roomFloor || 'floor-oak');
      const targetId = (isWall ? previewWall : previewFloor) || equippedId;
      for (const [id, d] of Object.entries(table)) {
        const own = unlocked.has(id);
        const cur = id === equippedId;
        const sel = id === targetId;
        const cell = el('button', 'house-dock-item ' + (cur ? 'is-placed' : own ? 'is-owned' : 'is-craftable') + (sel ? ' is-selected' : ''));
        cell.type = 'button';
        cell.title = `${d.name}${cur ? '（使用中）' : own ? '（已拥有）' : `（${d.price} 沙币）`}`;
        cell.dataset.control = id;
        cell.setAttribute('aria-label', cell.title);
        cell.setAttribute('aria-pressed', String(sel));
        const sw = el('span', 'house-decor-chip');
        sw.style.background = d.swatch;
        cell.append(sw, el('i', 'house-dock-dot'));
        cell.addEventListener('click', () => {
          if (isWall) previewWall = id;
          else previewFloor = id;
          renderHouse();
        });
        dockGrid.append(cell);
      }
    } else {
      for (const id of ROOM_FURNITURE) {
        const m = SURVIVAL_ITEMS[id];
        const has = stock(id) > 0;
        const isPlaced = placed.has(id);
        const recipe = CRAFT_RECIPES.find(r => r.id === id);
        const canCraft = Boolean(recipe && (recipe.station === 'hand' || sv.stations.includes(recipe.station))
          && Object.entries(recipe.cost).every(([k, n]) => stock(k) >= n));
        const stateCls = isPlaced ? 'is-placed' : has ? 'is-owned' : canCraft ? 'is-craftable' : 'is-locked';
        const cell = el('button', `house-dock-item ${stateCls}` + (selectedFurniture === id ? ' is-selected' : ''));
        cell.type = 'button';
        cell.title = `${m.name}（${isPlaced ? '已摆放' : has ? '可摆放' : canCraft ? '可合成' : '缺材料'}）`;
        cell.dataset.control = id;
        cell.setAttribute('aria-label', cell.title);
        cell.setAttribute('aria-pressed', String(selectedFurniture === id));
        const art = el('span', 'house-dock-art');
        art.append(furnitureSvg(id));
        cell.append(art, el('i', 'house-dock-dot'));
        cell.addEventListener('click', () => chooseFurniture(id));
        dockGrid.append(cell);
      }
    }
    dock.append(dockGrid);
    houseBody.append(dock);

    const selBox = el('div', 'house-sel-box');
    if (houseTrayTab === 'wall' || houseTrayTab === 'floor') {
      const isWall = houseTrayTab === 'wall';
      const table = isWall ? ROOM_WALLS : ROOM_FLOORS;
      const unlocked = isWall ? unlockedWalls : unlockedFloors;
      const equippedId = isWall ? (sv.roomWall || 'wall-cream') : (sv.roomFloor || 'floor-oak');
      const targetId = (isWall ? previewWall : previewFloor) || equippedId;
      const spec = table[targetId];
      const isOwned = unlocked.has(targetId);
      const isUsing = targetId === equippedId;
      const sw = el('span', 'house-sel-swatch');
      sw.style.background = spec.swatch;
      const txt = el('div', 'house-sel-text');
      txt.append(el('strong', '', spec.name), el('small', '', isUsing ? '当前使用中' : isOwned ? '正在预览 · 已拥有' : `正在预览 · ${spec.price} 沙币`));
      const act = isUsing
        ? btn('已使用', () => {}, 'growth-pick house-mini-btn')
        : btn(isOwned ? '换上' : `解锁 ${spec.price}币`, async () => {
          const res = await run('house-decor', targetId, true);
          if (res && !res.error) { previewWall = null; previewFloor = null; renderHouse(); }
        }, 'growth-action house-mini-btn');
      if (isUsing || (!isOwned && (snapshot.coins ?? 0) < spec.price)) act.disabled = true;
      selBox.append(sw, txt, act);
    } else {
      const selSpec = SURVIVAL_ITEMS[selectedFurniture];
      const selHas = stock(selectedFurniture) > 0;
      const selPlaced = placed.has(selectedFurniture);
      const selRecipe = CRAFT_RECIPES.find(r => r.id === selectedFurniture);
      const selCanCraft = Boolean(selRecipe && (selRecipe.station === 'hand' || sv.stations.includes(selRecipe.station))
        && Object.entries(selRecipe.cost).every(([k, n]) => stock(k) >= n));
      const th = el('span', 'house-sel-thumb');
      th.append(furnitureSvg(selectedFurniture));
      const txt = el('div', 'house-sel-text');
      txt.append(el('strong', '', selPlaced ? selSpec.name : `预览 · ${selSpec.name}`));
      if (!selPlaced && !selHas && selRecipe) {
        const miss = Object.entries(selRecipe.cost).filter(([k, n]) => stock(k) < n).map(([k, n]) => `${itemName(k)}${stock(k)}/${n}`);
        const stMiss = selRecipe.station !== 'hand' && !sv.stations.includes(selRecipe.station) ? `需${STATION_NAMES[selRecipe.station]} · ` : '';
        txt.append(el('small', '', miss.length ? `${stMiss}缺 ${miss.join(' ')}` : `${stMiss}材料已备齐`));
      } else {
        txt.append(el('small', '', selSpec.desc));
      }
      // 服务端合成家具时已经摆好，再调一次 house-furniture 会把它收回。
      const act = selPlaced
        ? btn('收起', () => run('house-furniture', selectedFurniture, true), 'growth-pick house-mini-btn')
        : selHas
          ? btn('摆进房间', () => run('house-furniture', selectedFurniture, true), 'growth-action house-mini-btn')
          : btn(selCanCraft ? '合成摆放' : '缺材料', () => run('craft-item', selectedFurniture, true), 'growth-action house-mini-btn');
      if (!selPlaced && !selHas && !selCanCraft) act.disabled = true;
      selBox.append(th, txt, act);
    }

    selBox.querySelector('button').dataset.control = 'apply';
    bottomBar.append(selBox);
  }

  function renderHouseCard(target) {
    const sv = snapshot?.growth?.survival;
    if (!sv) return;
    const card = el('section', 'growth-project sv-house-card');
    card.append(houseSvg(sv.houseLevel || 1));
    const info = el('div');
    if (!sv.houseLevel) {
      const costRow = el('div', 'yard-cost');
      for (const [k, n] of Object.entries(HOUSE_LEVELS[0].cost)) {
        const have = stock(k);
        costRow.append(el('small', 'yard-cost-pill ' + (have < n ? 'yard-short' : 'is-ready'), `${itemName(k)} ${have}/${n}`));
      }
      const b = btn('建造暖木小屋', () => run('house-build', '1'), 'growth-action yard-recipe-btn');
      b.disabled = !Object.entries(HOUSE_LEVELS[0].cost).every(([k, n]) => stock(k) >= n);
      info.append(el('h3', '', '沙沙的小房子'), el('p', '', HOUSE_LEVELS[0].desc), costRow, b);
    } else {
      const lv = HOUSE_LEVELS[sv.houseLevel - 1];
      info.append(
        el('h3', '', `沙沙的小房子 · ${lv?.name ?? `${sv.houseLevel}级`}`),
        el('p', '', sv.sleeping ? '沙沙正在屋里熟睡，柳随风休整恢复体力和生命。' : '点院内小房子或下方按钮进入屋内布置、休息。'),
        btn(sv.sleeping ? '进屋看看（熟睡中）' : '进入小房子', () => openHouse(), 'growth-action yard-recipe-btn'),
      );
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
      renderCraft(target, false);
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
    if (houseDialog?.open) renderHouse();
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

  function openHouse() {
    outside = false;
    fitting = null;
    overview = true;
    decorating = false;
    houseTrayTab = 'furniture';
    previewWall = null;
    previewFloor = null;
    houseStatus.textContent = '';
    if (!houseDialog.open) houseDialog.showModal();
    renderHouse();
  }

  houseDialog?.addEventListener('close', () => {
    room?.pause();
    fitting = null;
    clearTimeout(houseNoticeTimer);
  });
  document.getElementById('house-close')?.addEventListener('click', () => houseDialog.close());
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
    renderCurrent();
  }

  const hasBeast = () => Boolean(snapshot?.growth?.survival?.activeBeast);
  const isHouseBuilt = () => Boolean(snapshot?.growth?.survival?.houseLevel > 0);
  const eatenPets = () => snapshot?.growth?.survival?.eatenPets ?? [];
  return { accept, open, openLiu, openShasha, openHouse, renderSub, renderHouseCard, renderEatenPets, hasBeast, isHouseBuilt, eatenPets };
}
