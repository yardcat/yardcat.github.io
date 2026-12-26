(() => {
  'use strict';

  const ns = 'http://www.w3.org/2000/svg';
  const sprites = new Map();
  const overrides = new Map();

  // 按行登记两张图集，中文名称供配置页选择。
  function addSheet(url, columns, entries) {
    const sheet = document.createElementNS(ns, 'image');
    sheet.setAttribute('href', url);
    sheet.setAttribute('width', columns * 100);
    sheet.setAttribute('height', Math.ceil(entries.length / columns) * 100);
    entries.forEach(([id, name], i) => {
      const viewBox = `${i % columns * 100} ${Math.floor(i / columns) * 100} 100 100`;
      sprites.set(id, { sheet, viewBox, name });
    });
  }

  addSheet('icons.svg?v=1', 6, [
    ['soup', '罐头汤'], ['water', '矿泉水'], ['medkit', '急救包'],
    ['supply_pack', '补给包'], ['gas_mask', '防毒面具'], ['radio', '收音机'],
    ['flashlight', '手电筒'], ['harmonica', '口琴'], ['gas_mask_broken', '破面具'],
    ['radio_broken', '坏收音机'], ['flashlight_broken', '坏手电'], ['book', '百科手册'],
    ['axe', '斧头'], ['rifle', '步枪'], ['ammo', '弹药'],
    ['lock', '挂锁'], ['axe_broken', '断柄斧头'], ['rifle_broken', '卡壳步枪'],
    ['bug_spray', '杀虫剂'], ['suitcase', '手提箱'], ['map', '地图'],
    ['cards', '扑克牌'], ['checkers', '跳棋'], ['gear', '装备'],
    ['ted', '爸爸'], ['dolores', '妈妈'], ['mary_jane', '女儿'],
    ['timmy', '儿子'], ['pancake', '煎饼'], ['sharikov', '沙里科夫'],
    ['mary_jane_mutant', '变异女儿'], ['family', '家人'], ['sick', '生病'],
    ['injured', '受伤'], ['crazy', '崩溃'], ['fatigue', '疲惫'],
  ]);

  addSheet('icons-ui.svg?v=1', 9, [
    ['diary', '日志'], ['rations', '分配'], ['event', '事件'],
    ['exp', '外出'], ['thirst', '口渴'], ['hunger', '饥饿'],
    ['easy', '简单'], ['normal', '正常'], ['hard', '困难'],
    ['trophy', '奖杯'], ['gold', '金牌'], ['silver', '银牌'],
    ['bronze', '铜牌'], ['restart', '重新开始'], ['flag', '终点'],
    ['strong', '力量'], ['celebrate', '团聚'], ['panic', '惊慌'],
    ['antenna', '军队救援'], ['twins', '双胞胎'], ['shades', '特工'],
    ['cone', '冰淇淋'], ['radiation', '辐射'], ['compass', '营救'],
    ['warning', '警告'], ['roach', '蟑螂'], ['spider', '蜘蛛'],
    ['handshake', '握手'], ['wrench', '扳手'], ['brain', '心理'],
    ['end_rescue', '军队救援徽章'], ['end_twins', '双胞胎会合徽章'], ['end_agent', '特工撤离徽章'],
    ['end_cats', '猫咪帝国徽章'], ['end_icecream', '冰淇淋车徽章'], ['end_wipe', '熄灯徽章'],
    ['door', '出入避难所'], ['bonus', '定向加成'], ['backpack', '背包'],
    ['pin', '图钉'], ['siren', '警报'], ['chart', '数值'],
    ['settings', '设置'], ['sliders', '难度配置'], ['save', '保存'],
  ]);

  function icon(id, size = 18, x = 0, y = 0) {
    const key = overrides.get(id) || id;
    const sprite = sprites.get(key);
    if (!sprite) return document.createTextNode('');
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'survival-icon');
    svg.setAttribute('data-icon', key);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('x', x);
    svg.setAttribute('y', y);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('overflow', 'hidden');
    svg.setAttribute('viewBox', sprite.viewBox);
    svg.appendChild(sprite.sheet.cloneNode());
    return svg;
  }

  function configure(data) {
    overrides.clear();
    const members = data.FAMILY.map((fm) => [fm.id, fm]);
    for (const [id, meta] of [...members, ...Object.entries(data.ITEMS), ...Object.entries(data.PETS || {})]) {
      if (sprites.has(meta.icon)) overrides.set(id, meta.icon);
    }
  }

  // 用 [[图标ID]] 标记行内图标，正文始终作为文本节点插入。
  function withIcons(text, size = 18) {
    const fragment = document.createDocumentFragment();
    const source = String(text);
    const tokens = /\[\[([a-z0-9_-]+)\]\]/g;
    let offset = 0;
    for (const match of source.matchAll(tokens)) {
      const id = match[1];
      if (!sprites.has(id) && !overrides.has(id)) continue;
      fragment.append(source.slice(offset, match.index), icon(id, size));
      offset = match.index + match[0].length;
    }
    fragment.append(source.slice(offset));
    return fragment;
  }

  for (const host of document.querySelectorAll('[data-symbol]')) {
    host.prepend(icon(host.dataset.symbol, Number(host.dataset.size) || 20), ' ');
  }

  const options = Array.from(sprites, ([id, sprite]) => [id, sprite.name]);
  window.SurvivalIcons = { icon, withIcons, configure, options };
})();
