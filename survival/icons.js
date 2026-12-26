(() => {
  'use strict';

  const ns = 'http://www.w3.org/2000/svg';
  const sprites = new Map();
  const overrides = new Map();

  function makeSheet(url, width, height) {
    const sheet = document.createElementNS(ns, 'image');
    sheet.setAttribute('href', url);
    sheet.setAttribute('width', width);
    sheet.setAttribute('height', height);
    return sheet;
  }

  // 按行登记两张图标集，中文名称供配置页选择。
  function addSheet(url, columns, entries) {
    const sheet = makeSheet(url, columns * 100, Math.ceil(entries.length / columns) * 100);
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
    ['timmy', '儿子'], ['pancake', '旺财'], ['sharikov', '招财'],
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

  function crop(sheet, viewBox, x, y, width, height) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('x', x);
    svg.setAttribute('y', y);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('overflow', 'hidden');
    svg.setAttribute('viewBox', viewBox);
    if (sheet) svg.appendChild(sheet.cloneNode());
    return svg;
  }

  const BROKEN_FALLBACK = {
    map_broken: 'map',
    cards_broken: 'cards',
    checkers_broken: 'checkers',
    harmonica_broken: 'harmonica',
  };

  function icon(id, size = 18, x = 0, y = 0) {
    const key = overrides.get(id) || BROKEN_FALLBACK[id] || id;
    const sprite = sprites.get(key);
    if (!sprite) return document.createTextNode('');
    const svg = crop(sprite.sheet, sprite.viewBox, x, y, size, size);
    svg.setAttribute('class', 'survival-icon');
    svg.setAttribute('data-icon', key);
    return svg;
  }

  // 仅内联游戏自带的场景图，让页面能控制内部图层的播放和暂停。
  async function readArt(url) {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const art = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
      if (art.namespaceURI === ns && art.localName === 'svg') return art;
    } catch {
      // 无法读取图层时仍可用静态 SVG 显示场景。
    }
    return null;
  }

  async function prepareBunker(host) {
    const url = host.dataset.src;
    const art = await readArt(url);
    if (!art) {
      host.replaceChildren(makeSheet(url, 360, 200));
      return;
    }
    const room = document.importNode(art, true);
    room.setAttribute('width', 360);
    room.setAttribute('height', 200);
    host.replaceChildren(room);
    host.classList.add('has-lamp');
  }

  // 搜救期间预取画册。只挂载当日插画，切换日志或重新配给不打断动效。
  function createEventArt(host) {
    let sheet;
    let frame;
    const layer = document.createElementNS(ns, 'g');
    let current = null;
    function paint() {
      if (!current) {
        layer.replaceChildren();
        host.replaceChildren();
        return;
      }
      const scene = sheet?.getElementById('story-' + current.id) || sheet?.getElementById('story-custom');
      const symbol = sprites.has(current.icon) ? current.icon : 'event';
      if (!scene) {
        // 加载期间或离线时仍可直接做选择。
        host.replaceChildren(icon(symbol, 92));
        return;
      }
      const picture = document.importNode(scene, true);
      picture.querySelector('[data-event-icon]')?.append(icon(symbol, 92, -46, -46));
      layer.replaceChildren(picture);
      if (!frame.isConnected) host.replaceChildren(frame);
    }
    readArt(host.dataset.src).then((art) => {
      if (!art) return;
      // 只复制一次共用的背景、人物和道具，换天仅替换一组剧情图层。
      sheet = art.ownerDocument;
      frame = document.importNode(art, false);
      frame.append(document.importNode(art.querySelector('defs'), true), layer);
      paint();
    });
    return (event) => {
      if (event === current) return;
      current = event;
      host.hidden = !event;
      if (event) host.setAttribute('aria-label', event.title);
      else host.removeAttribute('aria-label');
      paint();
    };
  }

  // 每个角色只挂载自己的图层，脚底都在第 210 行，身高不同也能踩在同一块地面上。
  const castUrl = 'bunker-cast.svg?v=4';
  const cast = ['dolores', 'mary_jane', 'timmy', 'ted', 'mary_jane_mutant', 'pancake', 'sharikov'];
  let castSheet;

  // 图集中的手势、表情和女儿的两种肤色共用笔画。展开本地图层后才可独立控制每个角色。
  function copyLayer(sheet, source) {
    const part = document.importNode(source, true);
    part.removeAttribute('id');
    for (const ref of part.querySelectorAll('use')) {
      const layer = sheet.querySelector(ref.getAttribute('href'));
      const copy = copyLayer(sheet, layer);
      for (const { name, value } of ref.attributes) {
        if (name !== 'href') copy.setAttribute(name, value);
      }
      ref.replaceWith(copy);
    }
    return part;
  }

  function mountFigure(svg, sheet, key) {
    const source = sheet?.querySelector('#' + key);
    if (!source) {
      svg.appendChild(makeSheet(castUrl, cast.length * 120, 216));
      return;
    }
    for (const name of ['fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap']) {
      svg.setAttribute(name, sheet.getAttribute(name));
    }
    svg.setAttribute('overflow', 'visible');
    svg.appendChild(copyLayer(sheet, source));
  }

  function figure(id, center, ground, scale) {
    const custom = overrides.get(id);
    const key = cast.includes(custom) ? custom : id;
    const index = cast.indexOf(key);
    if (index < 0) return document.createTextNode('');
    const svg = crop(null, `${index * 120} 0 120 216`,
      center - 60 * scale, ground - 210 * scale, 120 * scale, 216 * scale);
    svg.setAttribute('data-figure', key);
    castSheet ||= readArt(castUrl);
    castSheet.then((sheet) => mountFigure(svg, sheet, key));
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
  window.SurvivalIcons = { icon, figure, prepareBunker, createEventArt, withIcons, configure, options };
})();
