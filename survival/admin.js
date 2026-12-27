(() => {
  'use strict';

  const DEFAULT_DATA = window.SURVIVAL_DATA;
  const { icon, withIcons, options } = window.SurvivalIcons;
  const $ = (id) => document.getElementById(id);

  const dom = {
    connBadge: $('conn-badge'),
    dirtyBadge: $('dirty-badge'),
    btnValidate: $('btn-validate'),
    btnRawJson: $('btn-raw-json'),
    btnImport: $('btn-import'),
    btnExport: $('btn-export'),
    btnReset: $('btn-reset'),
    btnSave: $('btn-save'),
    fileImport: $('file-import'),
    mainPanel: $('main-panel'),
    cntFamily: $('cnt-family'),
    cntItems: $('cnt-items'),
    cntEvents: $('cnt-events'),
    dialogIssues: $('dialog-issues'),
    issuesBody: $('issues-body'),
    dialogJson: $('dialog-json'),
    rawJsonArea: $('raw-json-area'),
    btnJsonCopy: $('btn-json-copy'),
    btnJsonApply: $('btn-json-apply'),
    toast: $('toast'),
  };

  let data = clone(DEFAULT_DATA);
  let serverOnline = false;
  let dirty = false;
  let activeTab = 'config';
  let searchText = '';
  let selectedEventIdx = 0;
  let selectedItemId = '';
  let toastTimer = null;

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function showToast(msg, ms = 2200) {
    dom.toast.replaceChildren(withIcons(msg));
    dom.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { dom.toast.hidden = true; }, ms);
  }

  function h(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'className') el.className = v;
      else if (k === 'text') el.textContent = String(v);
      else if (k === 'checked' || k === 'selected' || k === 'disabled') el[k] = Boolean(v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = String(v);
      else el.setAttribute(k, String(v));
    }
    for (const c of Array.isArray(children) ? children : [children]) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return el;
  }

  function itemLabel(id) {
    const it = data.ITEMS[id];
    return it ? it.name : `缺少物品 ${id}`;
  }

  function iconPicker(entry, fallback, label) {
    const value = entry.icon || fallback;
    const select = h('select', {
      'aria-label': label,
      onChange: (e) => {
        entry.icon = e.target.value;
        markDirty();
        render();
      },
    }, options.map(([id, name]) => h('option', { value: id, text: name, selected: id === value })));
    return h('div', { className: 'icon-picker' }, [icon(value, 32), select]);
  }

  function markDirty() {
    dirty = true;
    dom.dirtyBadge.hidden = false;
    updateCounts();
  }

  function clearDirty() {
    dirty = false;
    dom.dirtyBadge.hidden = true;
    updateCounts();
  }

  function validate() {
    const issues = [];
    const itemIds = new Set(Object.keys(data.ITEMS || {}));
    const rc = data.CONFIG.rush;
    if (!data.FAMILY.some((fm) => fm.selectableLead)) issues.push('请至少保留一名可选主控。');
    const required = rc.mustIncludeItems || [];
    if (rc.gearCount < required.length) issues.push('必出装备超过设定件数，将优先放入全部必出装备。');
    for (const id of required) {
      if (!itemIds.has(id) || id === 'soup' || id === 'water' || data.ITEMS[id].kind === 'broken') {
        issues.push(`无法作为搜救装备放入房间：${id}`);
      }
    }
    for (const [id, it] of Object.entries(data.ITEMS || {})) {
      if (it.breakableTo && !itemIds.has(it.breakableTo)) issues.push(`物品「${it.name}」损坏目标不存在：${it.breakableTo}`);
      if (it.repairTo && !itemIds.has(it.repairTo)) issues.push(`物品「${it.name}」修复目标不存在：${it.repairTo}`);
    }
    const evIds = new Set();
    for (const ev of data.EVENTS || []) {
      if (evIds.has(ev.id)) issues.push(`事件 ID 重复：${ev.id}`);
      evIds.add(ev.id);
      if (ev.requiresItem && !itemIds.has(ev.requiresItem)) issues.push(`事件「${ev.title}」前提物品不存在：${ev.requiresItem}`);
      for (const ch of ev.choices || []) {
        if (ch.needItem && !itemIds.has(ch.needItem)) issues.push(`事件「${ev.title}」选项需求物品不存在：${ch.needItem}`);
        if (ch.consumeItem && !itemIds.has(ch.consumeItem)) issues.push(`事件「${ev.title}」消耗物品不存在：${ch.consumeItem}`);
      }
    }
    for (const id of (data.EXPEDITION_LOOT && data.EXPEDITION_LOOT.baseItems) || []) {
      if (!itemIds.has(id)) issues.push(`外出掉落池包含不存在物品：${id}`);
    }
    return issues;
  }

  function updateCounts() {
    dom.cntFamily.textContent = String((data.FAMILY || []).length);
    dom.cntItems.textContent = String(Object.keys(data.ITEMS || {}).length);
    dom.cntEvents.textContent = String((data.EVENTS || []).length);
    const issues = validate();
    dom.btnValidate.className = 'status-pill ' + (issues.length ? 'is-err' : 'is-ok');
    if (issues.length) dom.btnValidate.replaceChildren(icon('warning', 16), ` ${issues.length} 个问题`);
    else dom.btnValidate.textContent = '✓ 校验通过';
  }

  function numField(label, value, onChange, { min, max, step = 1 } = {}) {
    return h('div', { className: 'field' }, [
      h('span', { className: 'field-label', text: label }),
      h('input', {
        type: 'number', value: value ?? 0, min, max, step,
        onInput: (e) => { onChange(Number(e.target.value) || 0); markDirty(); },
      }),
    ]);
  }

  function textField(label, value, onChange, full = false) {
    return h('div', { className: 'field' + (full ? ' full' : '') }, [
      h('span', { className: 'field-label', text: label }),
      h('input', { type: 'text', value: value || '', onInput: (e) => { onChange(e.target.value); markDirty(); } }),
    ]);
  }

  function makeItemSelect(value, onChange, includeEmpty = true) {
    const sel = h('select', { onChange: (e) => { onChange(e.target.value); markDirty(); } });
    if (includeEmpty) sel.appendChild(h('option', { value: '', text: '（无）' }));
    for (const id of Object.keys(data.ITEMS)) {
      sel.appendChild(h('option', { value: id, text: itemLabel(id), selected: id === value }));
    }
    return sel;
  }

  function renderConfigTab() {
    const rc = data.CONFIG.rush;
    const sv = data.CONFIG.survival;
    const kpi = h('div', { className: 'kpi-strip' }, [
      ['家庭成员', data.FAMILY.length],
      ['经典物品', Object.keys(data.ITEMS).length],
      ['避难所事件', data.EVENTS.length],
      ['救援步数', sv.rescueGoal],
    ].map(([l, n]) => h('div', { className: 'kpi-box' }, [
      h('div', { className: 'kpi-num', text: n }),
      h('div', { className: 'kpi-label', text: l }),
    ])));

    const rushCard = h('section', { className: 'section-card' }, [
      h('h3', { className: 'section-title' }, [icon('siren', 23), ' 开局房间搜救']),
      h('div', { className: 'form-grid' }, [
        numField('基础时间（秒）', rc.seconds ?? 60, (v) => { rc.seconds = Math.max(1, Math.round(v)); }, { min: 1 }),
        numField('救一名家人（秒）', rc.familySeconds ?? 12, (v) => { rc.familySeconds = Math.max(1, Math.round(v)); }, { min: 1 }),
        numField('拿补给包（秒）', rc.supplySeconds ?? 12, (v) => { rc.supplySeconds = Math.max(1, Math.round(v)); }, { min: 1 }),
        numField('包内矿泉水（瓶）', rc.supplyWater ?? 2, (v) => { rc.supplyWater = Math.max(0, Math.round(v)); }, { min: 0 }),
        numField('包内罐头汤（罐）', rc.supplySoup ?? 1, (v) => { rc.supplySoup = Math.max(0, Math.round(v)); }, { min: 0 }),
        numField('装备件数（含必出）', rc.gearCount ?? 6, (v) => { rc.gearCount = Math.max(0, Math.round(v)); }, { min: 0 }),
        h('div', { className: 'field' }, [
          h('span', { className: 'field-label', text: '超时再抢一次的代价' }),
          h('select', { onChange: (e) => { rc.riskyPenalty = e.target.value; markDirty(); } }, [
            ['none', '无代价'],
            ['injured', '主控轻伤'],
            ['sick', '主控生病'],
            ['crazy', '主控崩溃'],
          ].map(([k, l]) => h('option', { value: k, text: l, selected: (rc.riskyPenalty || 'injured') === k }))),
        ]),
      ]),
      textField('必出装备 ID（逗号分隔，不含水和汤）', (rc.mustIncludeItems || []).join(', '), (v) => {
        rc.mustIncludeItems = [...new Set(v.split(/[,，]/).map((s) => s.trim()).filter(Boolean))];
      }, true),
      h('p', { className: 'field-label', text: '每局额外放一瓶水或一罐汤。单件耗时在「经典物品」里调整。房间随机分配，同样空闲时优先选偏好房间。' }),
    ]);

    const survCard = h('section', { className: 'section-card' }, [
      h('h3', { className: 'section-title' }, [icon('settings', 23), ' 生存生理、事件与外出参数（全量可控）']),
      h('div', { className: 'form-grid' }, [
        numField('每罐汤/瓶水份数', sv.portionPerUnit, (v) => { sv.portionPerUnit = Math.max(1, v); }),
        numField('几天不喝水→口渴', sv.thirstDaysToThirsty, (v) => { sv.thirstDaysToThirsty = v; }),
        numField('几天不喝水→脱水', sv.thirstDaysToDehydrated, (v) => { sv.thirstDaysToDehydrated = v; }),
        numField('几天不喝水→渴死', sv.thirstDaysToDie, (v) => { sv.thirstDaysToDie = v; }),
        numField('几天不喝汤→饥饿', sv.hungerDaysToHungry, (v) => { sv.hungerDaysToHungry = v; }),
        numField('几天不喝汤→极饿', sv.hungerDaysToStarving, (v) => { sv.hungerDaysToStarving = v; }),
        numField('几天不喝汤→饿死', sv.hungerDaysToDie, (v) => { sv.hungerDaysToDie = v; }),
        numField('极饿时喝汤抵消天', sv.hungerSoupRecoverDays ?? 4, (v) => { sv.hungerSoupRecoverDays = Math.max(1, v); }, { min: 1 }),
        numField('生病宽限天数', sv.sickDaysGrace, (v) => { sv.sickDaysGrace = v; }),
        numField('生病死亡率(0-1)', sv.sickDeathChance, (v) => { sv.sickDeathChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('受伤宽限天数', sv.injuredDaysGrace ?? 6, (v) => { sv.injuredDaysGrace = Math.max(0, v); }),
        numField('受伤死亡率(0-1)', sv.injuredDeathChance, (v) => { sv.injuredDeathChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('崩溃捣乱率(0-1)', sv.crazyEventChance, (v) => { sv.crazyEventChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('崩溃打翻汤率(0-1)', sv.crazySpillChance ?? 0.4, (v) => { sv.crazySpillChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('崩溃丢装备率(0-1)', sv.crazyDropItemChance ?? 0.25, (v) => { sv.crazyDropItemChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('崩溃伤家人率(0-1)', sv.crazyHurtChance ?? 0.2, (v) => { sv.crazyHurtChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('崩溃出走率(0-1)', sv.crazyLeaveChance ?? 0.15, (v) => { sv.crazyLeaveChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('玛丽变异概率(0-1)', sv.mutantChanceOnDustOrSoup ?? 0.45, (v) => { sv.mutantChanceOnDustOrSoup = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('首次事件起始天', sv.firstEventDay ?? 1, (v) => { sv.firstEventDay = Math.max(1, v); }, { min: 1 }),
        numField('匪徒高发起始天', sv.raiderStartDay, (v) => { sv.raiderStartDay = v; }),
        numField('匪徒额外权重', sv.raiderBonusWeight ?? 2, (v) => { sv.raiderBonusWeight = v; }, { min: 0 }),
        numField('强盗偷装备率(0-1)', sv.raiderStealItemChance ?? 0.55, (v) => { sv.raiderStealItemChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('每日事件概率(0-1)', sv.eventTriggerChance ?? 1, (v) => { sv.eventTriggerChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('旺财找物资率(0-1)', sv.petPancakeFindChance ?? 0.35, (v) => { sv.petPancakeFindChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('旺财防强盗率(0-1)', sv.petPancakeDefendChance ?? 0.65, (v) => { sv.petPancakeDefendChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('招财安抚率', sv.petSharikovCalmChance ?? 0.45, (v) => { sv.petSharikovCalmChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('强盗占领连败次', sv.raiderOverrunFails ?? 2, (v) => { sv.raiderOverrunFails = Math.max(1, v); }, { min: 1 }),
        numField('假救援敲门概率(0-1)', sv.armyFakeKnockChance ?? 0.35, (v) => { sv.armyFakeKnockChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('空屋被占领率', sv.drivenAwayChance ?? 0.55, (v) => { sv.drivenAwayChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('留锁空屋被占率', sv.drivenAwayWithLockChance ?? 0.12, (v) => { sv.drivenAwayWithLockChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('房车燃料汤份数', sv.vehicleFuelSoup ?? 20, (v) => { sv.vehicleFuelSoup = Math.max(4, v); }, { min: 4 }),
        numField('救援结局步数', sv.rescueGoal ?? 4, (v) => { sv.rescueGoal = Math.max(1, v); }),
        numField('双胞胎结局步数', sv.twinsGoal ?? 4, (v) => { sv.twinsGoal = Math.max(1, v); }),
        numField('特工结局步数', sv.agentGoal ?? 3, (v) => { sv.agentGoal = Math.max(1, v); }),
        numField('科学家结局步数', sv.scientistGoal ?? 3, (v) => { sv.scientistGoal = Math.max(1, v); }),
        numField('猫咪帝国步数', sv.catsGoal ?? 3, (v) => { sv.catsGoal = Math.max(1, v); }),
        numField('外出最少天数', sv.minExpeditionDays, (v) => { sv.minExpeditionDays = Math.max(1, v); }),
        numField('外出最多天数', sv.maxExpeditionDays, (v) => { sv.maxExpeditionDays = Math.max(1, v); }),
        numField('外出疲劳天数', sv.fatigueDaysAfterExpedition ?? 2, (v) => { sv.fatigueDaysAfterExpedition = Math.max(0, v); }),
        numField('外出失踪概率(0-1)', sv.expeditionMissingChance ?? 0.12, (v) => { sv.expeditionMissingChance = v; }, { min: 0, max: 1, step: 0.02 }),
        numField('带负面外出失踪+', sv.expeditionBadStatusMissingBonus ?? 0.15, (v) => { sv.expeditionBadStatusMissingBonus = v; }, { min: 0, max: 1, step: 0.02 }),
        numField('外出汤最少份数', sv.expeditionSoupMin ?? 2, (v) => { sv.expeditionSoupMin = Math.max(0, v); }),
        numField('外出汤最多份数', sv.expeditionSoupMax ?? 5, (v) => { sv.expeditionSoupMax = Math.max(0, v); }),
        numField('外出水最少份数', sv.expeditionWaterMin ?? 2, (v) => { sv.expeditionWaterMin = Math.max(0, v); }),
        numField('外出水最多份数', sv.expeditionWaterMax ?? 5, (v) => { sv.expeditionWaterMax = Math.max(0, v); }),
        numField('外出基础工具数', sv.expeditionBaseTools ?? 1, (v) => { sv.expeditionBaseTools = Math.max(0, v); }),
        numField('地图携带加成', sv.expeditionMapCarryBonus ?? 1, (v) => { sv.expeditionMapCarryBonus = Math.max(0, v); }),
        numField('带出物品丢失率(0-1)', sv.expeditionGearLoseChance ?? 0.25, (v) => { sv.expeditionGearLoseChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('定向加成触发率(0-1)', sv.expeditionBonusChance ?? 0.65, (v) => { sv.expeditionBonusChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('面具外出损坏率(0-1)', sv.expeditionMaskBreakChance ?? 0.25, (v) => { sv.expeditionMaskBreakChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('戴面具仍生病率', sv.expeditionMaskSickChance ?? 0.2, (v) => { sv.expeditionMaskSickChance = v; }, { min: 0, max: 1, step: 0.02 }),
        numField('戴面具仍失踪率', sv.expeditionMaskMissingChance ?? 0.1, (v) => { sv.expeditionMaskMissingChance = v; }, { min: 0, max: 1, step: 0.02 }),
        numField('无面具外出生病率', sv.expeditionSickChanceNoMask ?? 0.45, (v) => { sv.expeditionSickChanceNoMask = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('无武器外出受伤率', sv.expeditionInjureChanceNoWeapon ?? 0.25, (v) => { sv.expeditionInjureChanceNoWeapon = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('辐射消退最早天', sv.radiationSafeDayMin ?? 16, (v) => { sv.radiationSafeDayMin = Math.max(1, v); }),
        numField('辐射消退最晚天', sv.radiationSafeDayMax ?? 30, (v) => { sv.radiationSafeDayMax = Math.max(1, v); }),
        numField('每日辐射消退概率', sv.radiationSafeChance ?? 0.12, (v) => { sv.radiationSafeChance = v; }, { min: 0, max: 1, step: 0.02 }),
        numField('无聊提示天数', sv.boredDaysToWarn ?? 5, (v) => { sv.boredDaysToWarn = Math.max(1, v); }),
        numField('无聊转崩溃天数', sv.boredDaysToCrazy ?? 8, (v) => { sv.boredDaysToCrazy = Math.max(1, v); }),
        numField('无聊每日崩溃率', sv.boredCrazyChance ?? 0.25, (v) => { sv.boredCrazyChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('变异春妮自主外出率', sv.mutantWanderChance ?? 0.15, (v) => { sv.mutantWanderChance = v; }, { min: 0, max: 1, step: 0.05 }),
        numField('猫咪克隆获胜数量', sv.catCloneGoal ?? 8, (v) => { sv.catCloneGoal = Math.max(2, v); }),
        textField('外出防伤武器 IDs（逗号分隔）', (sv.expeditionSafeWeapons || ['axe', 'rifle', 'flashlight']).join(', '), (v) => {
          sv.expeditionSafeWeapons = v.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        }, true),
      ]),
    ]);

    const diffCard = h('section', { className: 'section-card' }, [
      h('h3', { className: 'section-title' }, [icon('sliders', 23), ' 3 档难度配置 (DIFFICULTIES)']),
      h('div', { className: 'table-wrap' }, [
        h('table', { className: 'cfg-table' }, [
          h('thead', {}, [h('tr', {}, ['警戒等级', '名称', '搜救时间 ± 秒', '风险倍率'].map((t) => h('th', { text: t })))]),
          h('tbody', {}, (data.DIFFICULTIES || []).map((d) => h('tr', {}, [
            h('td', {}, [icon(d.icon, 26)]),
            h('td', {}, [h('input', { type: 'text', value: d.name, onInput: (e) => { d.name = e.target.value; markDirty(); } })]),
            h('td', {}, [h('input', { type: 'number', value: d.rushSecondsBonus || 0, style: 'width:68px', onInput: (e) => { d.rushSecondsBonus = Math.round(Number(e.target.value) || 0); markDirty(); } })]),
            h('td', {}, [h('input', { type: 'number', step: 0.1, value: d.riskMult ?? 1, style: 'width:68px', onInput: (e) => { d.riskMult = Number(e.target.value) || 1; markDirty(); } })]),
          ]))),
        ]),
      ]),
    ]);

    return h('div', { className: 'scroll-page' }, [kpi, diffCard, rushCard, survCard]);
  }

  function renderFamilyTab() {
    const rows = data.FAMILY.map((fm) => h('tr', {}, [
      h('td', {}, [iconPicker(fm, fm.id, fm.name + '头像')]),
      h('td', {}, [h('input', { type: 'text', value: fm.name, onInput: (e) => { fm.name = e.target.value; markDirty(); } })]),
      h('td', {}, [h('select', { onChange: (e) => { fm.room = e.target.value; markDirty(); } }, [
        ['bedroom', '卧室'], ['kitchen', '厨房'], ['living', '客厅'], ['hatch', '地下室口'],
      ].map(([k, l]) => h('option', { value: k, text: l, selected: fm.room === k })))]),
      h('td', {}, [h('input', { type: 'checkbox', checked: Boolean(fm.selectableLead), onChange: (e) => { fm.selectableLead = e.target.checked; markDirty(); } })]),
      h('td', {}, [h('input', { type: 'number', value: fm.stats.carryBonus, style: 'width:58px', onInput: (e) => { fm.stats.carryBonus = Number(e.target.value) || 0; markDirty(); } })]),
      h('td', {}, [h('input', { type: 'number', step: 0.05, min: 0, max: 1, value: fm.stats.sickResist || 0, style: 'width:62px', onInput: (e) => { fm.stats.sickResist = Number(e.target.value) || 0; markDirty(); } })]),
      h('td', {}, [h('input', { type: 'number', step: 0.05, min: 0, max: 1, value: fm.stats.sanityResist || 0, style: 'width:62px', onInput: (e) => { fm.stats.sanityResist = Number(e.target.value) || 0; markDirty(); } })]),
      h('td', {}, [h('input', { type: 'text', value: fm.perk, onInput: (e) => { fm.perk = e.target.value; markDirty(); } })]),
    ]));

    return h('div', { className: 'scroll-page' }, [
      h('section', { className: 'section-card' }, [
        h('h3', { className: 'section-title' }, [icon('family', 23), ' 经典 4 人家庭配置']),
        h('div', { className: 'table-wrap' }, [
          h('table', { className: 'cfg-table' }, [
            h('thead', {}, [h('tr', {}, ['头像', '姓名', '偏好房间', '可选主控', '外出加成', '耐病率', '耐崩率', '特性说明'].map((t) => h('th', { text: t })))]),
            h('tbody', {}, rows),
          ]),
        ]),
      ]),
    ]);
  }

  function renderItemsTab() {
    const keys = Object.keys(data.ITEMS);
    if (!selectedItemId || !data.ITEMS[selectedItemId]) selectedItemId = keys[0] || '';
    const list = h('div', { className: 'item-list' }, keys.map((id) => {
      const it = data.ITEMS[id];
      return h('button', {
        type: 'button',
        className: 'list-row' + (id === selectedItemId ? ' active' : ''),
        onClick: () => { selectedItemId = id; render(); },
      }, [
        h('div', { className: 'list-row-top' }, [
          h('span', {}, [icon(it.icon || id, 23), ' ', it.name]),
          h('span', { className: 'kind-pill', text: it.kind }),
        ]),
        h('div', { className: 'list-row-sub', text: `${id} · ${it.room}` }),
      ]);
    }));

    const it = data.ITEMS[selectedItemId];
    const editor = h('div', { className: 'editor-pane' });
    if (it) {
      editor.appendChild(h('section', { className: 'section-card' }, [
        h('h3', { className: 'section-title' }, [icon(it.icon || selectedItemId, 38), ` ${it.name} (${selectedItemId})`]),
        h('div', { className: 'form-grid' }, [
          textField('名称', it.name, (v) => { it.name = v; }),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '物品图标' }),
            iconPicker(it, selectedItemId, it.name + '图标'),
          ]),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '类型' }),
            h('select', { onChange: (e) => { it.kind = e.target.value; markDirty(); } },
              [['consumable', '消耗品'], ['tool', '工具'], ['broken', '损坏件']].map(([k, l]) => h('option', { value: k, text: l, selected: it.kind === k }))),
          ]),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '偏好房间' }),
            h('select', { onChange: (e) => { it.room = e.target.value; markDirty(); } },
              [['bedroom', '卧室'], ['kitchen', '厨房'], ['living', '客厅'], ['hatch', '地下室口']].map(([k, l]) => h('option', { value: k, text: l, selected: it.room === k }))),
          ]),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '损坏变为' }),
            makeItemSelect(it.breakableTo || '', (v) => { if (v) it.breakableTo = v; else delete it.breakableTo; }),
          ]),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '修复变为' }),
            makeItemSelect(it.repairTo || '', (v) => { if (v) it.repairTo = v; else delete it.repairTo; }),
          ]),
          it.kind !== 'broken' && numField('搜救耗时（秒）', it.rushSeconds ?? 6, (v) => { it.rushSeconds = Math.max(1, Math.round(v)); }, { min: 1 }),
          h('label', { className: 'check-label' }, [
            h('input', { type: 'checkbox', checked: Boolean(it.unbreakable), onChange: (e) => { it.unbreakable = e.target.checked; markDirty(); } }),
            '不会损坏/丢失',
          ]),
          textField('说明', it.desc, (v) => { it.desc = v; }, true),
        ]),
      ]));
    }
    return h('div', { className: 'split-view' }, [
      h('div', { className: 'list-pane' }, [list]),
      editor,
    ]);
  }

  function renderEventsTab() {
    const q = searchText.trim().toLowerCase();
    const filtered = data.EVENTS.map((ev, idx) => ({ ev, idx })).filter(({ ev }) => !q || `${ev.id} ${ev.title} ${ev.desc}`.toLowerCase().includes(q));
    if (selectedEventIdx >= data.EVENTS.length) selectedEventIdx = 0;

    const listEl = h('div', { className: 'item-list' }, filtered.map(({ ev, idx }) => h('button', {
      type: 'button',
      className: 'list-row' + (idx === selectedEventIdx ? ' active' : ''),
      onClick: () => { selectedEventIdx = idx; render(); },
    }, [
      h('div', { className: 'list-row-top' }, [
        h('span', {}, [withIcons(ev.title)]),
        h('span', { className: 'kind-pill' }, [icon(ev.icon, 16), ' ', ev.tag]),
      ]),
      h('div', { className: 'list-row-sub', text: `D${ev.minDay}+ · ${ev.choices.length} 个选项` }),
    ])));

    const leftPane = h('div', { className: 'list-pane' }, [
      h('div', { className: 'list-toolbar' }, [
        h('div', { className: 'toolbar-row' }, [
          h('input', {
            type: 'text', className: 'search-input', placeholder: '搜索事件…', value: searchText,
            onInput: (e) => { searchText = e.target.value; render(); },
          }),
          h('button', {
            type: 'button', className: 'tool-btn is-sm is-primary', text: '+ 新增',
            onClick: () => {
              data.EVENTS.unshift({
                id: `ev_${Date.now().toString(36).slice(-4)}`,
                icon: 'pin', tag: '事件', minDay: 2, weight: 2, title: '新避难所事件', desc: '门外传来新的动静……',
                choices: [{ id: 'ok', label: '应对', result: { log: '事情顺利过去了。' } }],
              });
              selectedEventIdx = 0; markDirty(); render();
            },
          }),
        ]),
      ]),
      listEl,
    ]);

    const ev = data.EVENTS[selectedEventIdx];
    const editor = h('div', { className: 'editor-pane' });
    if (ev) {
      editor.appendChild(h('section', { className: 'section-card' }, [
        h('div', { className: 'section-head' }, [
          h('h3', { className: 'section-title' }, [icon(ev.icon, 23), ' ', withIcons(ev.title)]),
          h('button', {
            type: 'button', className: 'tool-btn is-sm is-danger', text: '删除',
            onClick: () => { data.EVENTS.splice(selectedEventIdx, 1); selectedEventIdx = 0; markDirty(); render(); },
          }),
        ]),
        h('div', { className: 'form-grid' }, [
          textField('ID', ev.id, (v) => { ev.id = v.trim(); }),
          textField('标签', ev.tag, (v) => { ev.tag = v; }),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '事件图标' }),
            iconPicker(ev, 'pin', '事件图标'),
          ]),
          numField('最早出现天', ev.minDay, (v) => { ev.minDay = Math.max(1, v); }, { min: 1 }),
          numField('权重', ev.weight, (v) => { ev.weight = Math.max(1, v); }, { min: 1 }),
          h('div', { className: 'field' }, [
            h('span', { className: 'field-label', text: '前提物品' }),
            makeItemSelect(ev.requiresItem || '', (v) => { if (v) ev.requiresItem = v; else delete ev.requiresItem; }),
          ]),
          textField('标题', ev.title, (v) => { ev.title = v; }, true),
          textField('描述', ev.desc, (v) => { ev.desc = v; }, true),
        ]),
      ]));

      const chCard = h('section', { className: 'section-card' }, [
        h('div', { className: 'section-head' }, [
          h('h3', { className: 'section-title', text: '选项列表' }),
          h('button', {
            type: 'button', className: 'tool-btn is-sm is-sage', text: '+ 新增选项',
            onClick: () => {
              ev.choices.push({ id: `c_${Date.now().toString(36).slice(-3)}`, label: '新选项', result: { log: '写下结果日志。' } });
              markDirty(); render();
            },
          }),
        ]),
      ]);
      ev.choices.forEach((ch, ci) => {
        if (!ch.result) ch.result = {};
        chCard.appendChild(h('div', { className: 'sub-card' }, [
          h('div', { className: 'sub-card-head' }, [
            h('strong', { text: `选项 ${ci + 1}` }),
            h('button', { type: 'button', className: 'tool-btn is-sm is-danger', text: '删', onClick: () => { ev.choices.splice(ci, 1); markDirty(); render(); } }),
          ]),
          h('div', { className: 'form-grid' }, [
            textField('按钮文案', ch.label, (v) => { ch.label = v; }),
            h('div', { className: 'field' }, [
              h('span', { className: 'field-label', text: '需拥有物品' }),
              makeItemSelect(ch.needItem || '', (v) => { if (v) ch.needItem = v; else delete ch.needItem; }),
            ]),
            h('div', { className: 'field' }, [
              h('span', { className: 'field-label', text: '消耗物品' }),
              makeItemSelect(ch.consumeItem || '', (v) => { if (v) ch.consumeItem = v; else delete ch.consumeItem; }),
            ]),
            numField('军队救援±', ch.result.rescueDelta || 0, (v) => { ch.result.rescueDelta = v; }),
            numField('双胞胎±', ch.result.twinsDelta || 0, (v) => { ch.result.twinsDelta = v; }),
            numField('特工±', ch.result.agentDelta || 0, (v) => { ch.result.agentDelta = v; }),
            numField('科学家±', ch.result.scientistDelta || 0, (v) => { ch.result.scientistDelta = v; }),
            numField('猫咪帝国±', ch.result.catsDelta || 0, (v) => { ch.result.catsDelta = v; }),
            numField('生病概率(0-1)', ch.result.sickRandomChance || 0, (v) => { ch.result.sickRandomChance = v; }, { min: 0, max: 1, step: 0.05 }),
            numField('受伤概率(0-1)', ch.result.injureRandomChance || 0, (v) => { ch.result.injureRandomChance = v; }, { min: 0, max: 1, step: 0.05 }),
            numField('崩溃概率(0-1)', ch.result.crazyChance || 0, (v) => { ch.result.crazyChance = v; }, { min: 0, max: 1, step: 0.05 }),
            numField('得汤份数', (ch.result.loot && ch.result.loot.soup) || 0, (v) => { ch.result.loot = { ...(ch.result.loot || {}), soup: v }; }),
            numField('得水份数', (ch.result.loot && ch.result.loot.water) || 0, (v) => { ch.result.loot = { ...(ch.result.loot || {}), water: v }; }),
            numField('失汤份数', (ch.result.loseSupply && ch.result.loseSupply.soup) || 0, (v) => { ch.result.loseSupply = { ...(ch.result.loseSupply || {}), soup: v }; }),
            numField('失水份数', (ch.result.loseSupply && ch.result.loseSupply.water) || 0, (v) => { ch.result.loseSupply = { ...(ch.result.loseSupply || {}), water: v }; }),
            numField('需汤份数', (ch.result.requireSupply && ch.result.requireSupply.soup) || 0, (v) => { ch.result.requireSupply = { ...(ch.result.requireSupply || {}), soup: v }; }),
            numField('需水份数', (ch.result.requireSupply && ch.result.requireSupply.water) || 0, (v) => { ch.result.requireSupply = { ...(ch.result.requireSupply || {}), water: v }; }),
            textField('奖励物品 IDs', (ch.result.lootItems || []).join(', '), (v) => {
              const arr = v.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
              if (arr.length) ch.result.lootItems = arr; else delete ch.result.lootItems;
            }),
            h('div', { className: 'field' }, [
              h('span', { className: 'field-label', text: '可能损坏物品' }),
              makeItemSelect((ch.result.breakChance && ch.result.breakChance.item) || '', (v) => {
                if (!v) delete ch.result.breakChance;
                else ch.result.breakChance = { item: v, chance: (ch.result.breakChance && ch.result.breakChance.chance) || 0.2 };
              }),
            ]),
            numField('损坏概率(0-1)', (ch.result.breakChance && ch.result.breakChance.chance) || 0, (v) => {
              if (ch.result.breakChance) ch.result.breakChance.chance = v;
            }, { min: 0, max: 1, step: 0.05 }),
            textField('结果日志', ch.result.log || '', (v) => { ch.result.log = v; }, true),
          ]),
          h('div', { className: 'check-row' }, [
            h('label', { className: 'check-label' }, [
              h('input', { type: 'checkbox', checked: Boolean(ch.result.repairAll), onChange: (e) => { ch.result.repairAll = e.target.checked; markDirty(); } }),
              '修复所有损坏件',
            ]),
            h('label', { className: 'check-label' }, [
              h('input', { type: 'checkbox', checked: Boolean(ch.result.cureCrazyAll), onChange: (e) => { ch.result.cureCrazyAll = e.target.checked; markDirty(); } }),
              '安抚全员崩溃',
            ]),
            h('label', { className: 'check-label' }, [
              h('input', { type: 'checkbox', checked: Boolean(ch.result.cureCrazyOne), onChange: (e) => { ch.result.cureCrazyOne = e.target.checked; markDirty(); } }),
              '安抚 1 人崩溃',
            ]),
          ]),
        ]));
      });
      editor.appendChild(chCard);
    }

    return h('div', { className: 'split-view' }, [leftPane, editor]);
  }

  function renderEndingsTab() {
    const eRows = Object.entries(data.ENDINGS).map(([k, end]) => h('tr', {}, [
      h('td', {}, [h('strong', { text: k })]),
      h('td', {}, [iconPicker(end, 'end_' + k, end.title + '徽章')]),
      h('td', {}, [h('input', { type: 'text', value: end.title, onInput: (e) => { end.title = e.target.value; markDirty(); } })]),
      h('td', {}, [h('input', { type: 'text', value: end.desc, onInput: (e) => { end.desc = e.target.value; markDirty(); } })]),
    ]));
    return h('div', { className: 'scroll-page' }, [
      h('section', { className: 'section-card' }, [
        h('h3', { className: 'section-title' }, [icon('end_rescue', 25), ' 结局文案配置']),
        h('div', { className: 'table-wrap' }, [
          h('table', { className: 'cfg-table' }, [
            h('thead', {}, [h('tr', {}, ['Key', '图标', '标题', '描述'].map((t) => h('th', { text: t })))]),
            h('tbody', {}, eRows),
          ]),
        ]),
      ]),
      h('section', { className: 'section-card' }, [
        h('div', { className: 'section-head' }, [
          h('h3', { className: 'section-title' }, [icon('suitcase', 24), ' 手提箱开箱组合 (SUITCASE_LOOT_TABLES)']),
          h('button', {
            type: 'button', className: 'tool-btn is-sm is-sage', text: '+ 新增组合',
            onClick: () => {
              data.SUITCASE_LOOT_TABLES = data.SUITCASE_LOOT_TABLES || [];
              data.SUITCASE_LOOT_TABLES.push({ label: '新组合', weight: 15, soup: 0, water: 0, items: ['flashlight'] });
              markDirty(); render();
            },
          }),
        ]),
        (() => {
          const list = data.SUITCASE_LOOT_TABLES || [];
          const totalW = list.reduce((acc, x) => acc + Math.max(0, Number(x.weight) || 0), 0);
          return h('div', { className: 'table-wrap' }, [
            h('table', { className: 'cfg-table' }, [
              h('thead', {}, [h('tr', {}, ['组合文案', '权重', '概率', '汤份数', '水份数', '物品 IDs', ''].map((t) => h('th', { text: t })))]),
              h('tbody', {}, list.map((b, bi) => {
                const pctEl = h('span', { style: 'font-weight:800;white-space:nowrap', text: totalW > 0 ? `${((Math.max(0, Number(b.weight) || 0) / totalW) * 100).toFixed(1)}%` : '0%' });
                return h('tr', {}, [
                  h('td', {}, [h('input', { type: 'text', value: b.label, onInput: (e) => { b.label = e.target.value; markDirty(); } })]),
                  h('td', {}, [h('input', {
                    type: 'number', min: 0, step: 1, value: b.weight ?? 10, style: 'width:64px',
                    onInput: (e) => { b.weight = Math.max(0, Number(e.target.value) || 0); markDirty(); render(); },
                  })]),
                  h('td', {}, [pctEl]),
                  h('td', {}, [h('input', { type: 'number', value: b.soup || 0, style: 'width:58px', onInput: (e) => { b.soup = Number(e.target.value) || 0; markDirty(); } })]),
                  h('td', {}, [h('input', { type: 'number', value: b.water || 0, style: 'width:58px', onInput: (e) => { b.water = Number(e.target.value) || 0; markDirty(); } })]),
                  h('td', {}, [h('input', { type: 'text', value: (b.items || []).join(', '), onInput: (e) => { b.items = e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean); markDirty(); } })]),
                  h('td', {}, [h('button', { type: 'button', className: 'tool-btn is-sm is-danger', text: '删', onClick: () => { data.SUITCASE_LOOT_TABLES.splice(bi, 1); markDirty(); render(); } })]),
                ]);
              })),
            ]),
          ]);
        })(),
      ]),
      h('section', { className: 'section-card' }, [
        h('div', { className: 'section-head' }, [
          h('h3', { className: 'section-title' }, [icon('bonus', 23), ' 外出定向额外掉落表 (EXPEDITION_GEAR_BONUSES)']),
          (() => {
            const sel = makeItemSelect('', () => {}, true);
            return h('div', { className: 'inline-add' }, [
              sel,
              h('button', {
                type: 'button', className: 'tool-btn is-sm is-sage', text: '+ 新增定向物品',
                onClick: () => {
                  if (!sel.value) return;
                  data.EXPEDITION_GEAR_BONUSES = data.EXPEDITION_GEAR_BONUSES || {};
                  if (!data.EXPEDITION_GEAR_BONUSES[sel.value]) {
                    data.EXPEDITION_GEAR_BONUSES[sel.value] = [{ label: '1 瓶水', weight: 50, water: 4 }];
                    markDirty(); render();
                  }
                },
              }),
            ]);
          })(),
        ]),
        h('p', {
          className: 'section-sub',
          text: `当前总体定向触发率：${Math.round(((data.CONFIG.survival && data.CONFIG.survival.expeditionBonusChance) ?? 0.65) * 100)}%（可在「数值与节奏」修改）。「实得概率」= 总触发率 × (该条权重 ÷ 组内总权重)。`,
        }),
        ...Object.entries(data.EXPEDITION_GEAR_BONUSES || {}).map(([gid, list]) => {
          const totalW = list.reduce((acc, x) => acc + Math.max(0, Number(x.weight) || 0), 0);
          const bonusChance = (data.CONFIG.survival && data.CONFIG.survival.expeditionBonusChance) ?? 0.65;
          return h('div', { className: 'sub-card' }, [
            h('div', { className: 'sub-card-head' }, [
              h('strong', {}, ['携带 ', icon(data.ITEMS[gid]?.icon || gid, 23), ` ${itemLabel(gid)} (${gid}) · 总权重 ${totalW}`]),
              h('div', { className: 'inline-add' }, [
                h('button', {
                  type: 'button', className: 'tool-btn is-sm is-sage', text: '+ 加掉落',
                  onClick: () => { list.push({ label: '新掉落', weight: 20, items: ['soup'] }); markDirty(); render(); },
                }),
                h('button', {
                  type: 'button', className: 'tool-btn is-sm is-danger', text: '删整组',
                  onClick: () => { delete data.EXPEDITION_GEAR_BONUSES[gid]; markDirty(); render(); },
                }),
              ]),
            ]),
            h('div', { className: 'table-wrap' }, [
              h('table', { className: 'cfg-table' }, [
                h('thead', {}, [h('tr', {}, ['文案', '权重', '实得概率', '汤份数', '水份数', '物品 IDs', ''].map((t) => h('th', { text: t })))]),
                h('tbody', {}, list.map((b, bi) => {
                  const w = Math.max(0, Number(b.weight) || 0);
                  const realPct = totalW > 0 ? ((bonusChance * (w / totalW)) * 100).toFixed(1) : '0.0';
                  const sharePct = totalW > 0 ? ((w / totalW) * 100).toFixed(1) : '0.0';
                  return h('tr', {}, [
                    h('td', {}, [h('input', { type: 'text', value: b.label, onInput: (e) => { b.label = e.target.value; markDirty(); } })]),
                    h('td', {}, [h('input', {
                      type: 'number', min: 0, step: 1, value: b.weight ?? 10, style: 'width:64px',
                      onInput: (e) => { b.weight = Math.max(0, Number(e.target.value) || 0); markDirty(); render(); },
                    })]),
                    h('td', {}, [h('span', { style: 'font-weight:800;white-space:nowrap', text: `${realPct}% (${sharePct}%)` })]),
                    h('td', {}, [h('input', { type: 'number', value: b.soup || 0, style: 'width:58px', onInput: (e) => { b.soup = Number(e.target.value) || 0; markDirty(); } })]),
                    h('td', {}, [h('input', { type: 'number', value: b.water || 0, style: 'width:58px', onInput: (e) => { b.water = Number(e.target.value) || 0; markDirty(); } })]),
                    h('td', {}, [h('input', { type: 'text', value: (b.items || []).join(', '), onInput: (e) => { b.items = e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean); markDirty(); } })]),
                    h('td', {}, [h('button', { type: 'button', className: 'tool-btn is-sm is-danger', text: '删', onClick: () => { list.splice(bi, 1); markDirty(); render(); } })]),
                  ]);
                })),
              ]),
            ]),
          ]);
        }),
      ]),
      h('section', { className: 'section-card' }, [
        h('h3', { className: 'section-title' }, [icon('backpack', 23), ' 外出基础掉落池 (EXPEDITION_LOOT.baseItems)']),
        textField('物品 IDs（逗号分隔）', (data.EXPEDITION_LOOT.baseItems || []).join(', '), (v) => {
          data.EXPEDITION_LOOT.baseItems = v.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        }, true),
      ]),
      h('section', { className: 'section-card' }, [
        h('h3', { className: 'section-title' }, [icon('exp', 23), ' 外出故事文案（每行一条）']),
        h('textarea', {
          className: 'json-area', style: 'min-height:140px',
          onInput: (e) => { data.EXPEDITION_LOOT.stories = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean); markDirty(); },
        }, (data.EXPEDITION_LOOT.stories || []).join('\n')),
      ]),
    ]);
  }

  function render(resetScroll = false) {
    const prevListScroll = resetScroll ? 0 : (dom.mainPanel.querySelector('.item-list')?.scrollTop || 0);
    const prevEditorScroll = resetScroll ? 0 : (dom.mainPanel.querySelector('.editor-pane')?.scrollTop || 0);
    const prevPageScroll = resetScroll ? 0 : (dom.mainPanel.querySelector('.scroll-page')?.scrollTop || 0);

    updateCounts();
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
    dom.mainPanel.innerHTML = '';
    if (activeTab === 'config') dom.mainPanel.appendChild(renderConfigTab());
    else if (activeTab === 'family') dom.mainPanel.appendChild(renderFamilyTab());
    else if (activeTab === 'items') dom.mainPanel.appendChild(renderItemsTab());
    else if (activeTab === 'events') dom.mainPanel.appendChild(renderEventsTab());
    else dom.mainPanel.appendChild(renderEndingsTab());

    if (!resetScroll) {
      const nextList = dom.mainPanel.querySelector('.item-list');
      const nextEditor = dom.mainPanel.querySelector('.editor-pane');
      const nextPage = dom.mainPanel.querySelector('.scroll-page');
      if (nextList) nextList.scrollTop = prevListScroll;
      if (nextEditor) nextEditor.scrollTop = prevEditorScroll;
      if (nextPage) nextPage.scrollTop = prevPageScroll;
    }
  }

  async function initLoad() {
    try {
      const res = await fetch('/api/config', { cache: 'no-store' });
      if (res.ok) {
        serverOnline = true;
        const payload = await res.json();
        if (payload.exists && payload.config && payload.config.FAMILY) {
          data = payload.config;
          dom.connBadge.className = 'status-pill is-ok';
          dom.connBadge.textContent = '● 已连接 config.json';
        } else {
          dom.connBadge.className = 'status-pill is-ok';
          dom.connBadge.textContent = '● 本地服务（默认配置）';
        }
      }
    } catch {
      serverOnline = false;
      dom.connBadge.className = 'status-pill is-warn';
      dom.connBadge.textContent = '● 离线模式';
    }
    clearDirty();
    render();
  }

  async function save() {
    if (!serverOnline) {
      showToast('当前离线，请用「导出」下载 config.json');
      return;
    }
    const res = await fetch('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const payload = await res.json();
    if (!res.ok || !payload.ok) {
      showToast(`保存失败：${payload.error || res.status}`);
      return;
    }
    dom.connBadge.textContent = '● 已保存 config.json';
    clearDirty();
    showToast('[[save]] 已保存到 config.json！刷新游戏生效。');
  }

  async function reset() {
    if (!confirm('确定恢复到 data.js 默认配置？')) return;
    if (serverOnline) await fetch('/api/config', { method: 'DELETE' });
    data = clone(DEFAULT_DATA);
    clearDirty();
    render();
    showToast('已恢复默认配置！');
  }

  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.addEventListener('click', () => { activeTab = b.dataset.tab; searchText = ''; render(true); });
  });
  dom.btnSave.addEventListener('click', save);
  dom.btnReset.addEventListener('click', reset);
  dom.btnExport.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }));
    a.download = 'config.json';
    a.click();
  });
  dom.btnImport.addEventListener('click', () => dom.fileImport.click());
  dom.fileImport.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        data = JSON.parse(String(r.result));
        markDirty(); render(); showToast('导入成功，记得保存！');
      } catch {
        showToast('JSON 解析失败');
      }
    };
    r.readAsText(f);
    e.target.value = '';
  });
  dom.btnValidate.addEventListener('click', () => {
    const issues = validate();
    dom.issuesBody.innerHTML = '';
    if (!issues.length) dom.issuesBody.appendChild(h('div', { className: 'issue-row issue-ok', text: '✓ 所有配置引用均正常！' }));
    else issues.forEach((m) => dom.issuesBody.appendChild(h('div', { className: 'issue-row' }, [icon('warning'), ' ', m])));
    dom.dialogIssues.showModal();
  });
  dom.btnRawJson.addEventListener('click', () => {
    dom.rawJsonArea.value = JSON.stringify(data, null, 2);
    dom.dialogJson.showModal();
  });
  dom.btnJsonCopy.addEventListener('click', () => navigator.clipboard?.writeText(dom.rawJsonArea.value).then(() => showToast('已复制 JSON')));
  dom.btnJsonApply.addEventListener('click', () => {
    try {
      data = JSON.parse(dom.rawJsonArea.value);
      dom.dialogJson.close(); markDirty(); render(); showToast('已应用 JSON！');
    } catch (err) {
      showToast(`JSON 错误：${err.message}`);
    }
  });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });

  initLoad();
})();
