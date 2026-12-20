import { MATERIALS, RECIPES, CHAPTERS, SOUVENIRS, levelOf, stock, visible } from './growth-rules.mjs?v=1.1.0';
import { artwork } from './garden-art.js?v=1.1.0';
import { nameOf } from './growth-ui.js?v=1.0.0';
import { shashaImage } from './shasha-art.js?v=1.1.0';

// 树上的小物用树冠坐标，随树干缩放。地上物件用院子坐标，由 groundDepth 接管遮挡。
const spots = {
  path: [38, 5, 15], chime: [73, 45, 10, true], toy: [40, 8, 6], ice: [74, 22, 6],
  plot: [19, 16, 11], nest: [31, 51, 12, true], den: [36, 21, 10], dock: [67, 20, 13],
  bench: [27, 23, 10], lamp: [59, 13, 11], grill: [58, 5, 8], burrow: [9, 22, 8],
  sky: [89, 60, 8], house: [58, 51, 19, true], twig: [35, 35, 14, true],
  light: [49, 44, 72, true], wrap: [50, 13, 13, true], ring: [50, 9, 7, true],
  wukong: [36, 17, 8], daiyu: [43, 10, 5], guanyu: [64, 5, 5], 'liu-suifeng': [68, 3, 7],
  snowman: [31, 11, 8], wreath: [42, 32, 12, true], firefly: [65, 27, 9, true], leaves: [42, 32, 12, true],
};
const actions = {
  path: '找星星', chime: '听风铃', toy: '扔骨头', ice: '赏雪', plot: '去花圃', nest: '听鸟鸣', den: '找水獭',
  dock: '打水漂', bench: '看晚霞', lamp: '试灯', grill: '烤果子', burrow: '打招呼', sky: '上云端', house: '进树屋', swing: '荡秋千',
};
const repeatable = ['bench', 'dock', 'nest', 'grill'];

export function createWorkshop(ui, journey, album) {
  const { el, button, body, get, submit, done, pay, row, sheet, shasha, critters, showScene, burst, announce } = ui;
  const figures = new Map();
  let filter = 'all';

  function place(id, show, years = 0) {
    let node = figures.get(id);
    if (!show) {
      if (node) node.remove();
      figures.delete(id);
      return;
    }
    const plot = ui.growth.plot;
    if (node) {
      if (id === 'plot') node.replaceChildren(artwork(id, plot));
      if (id === 'ring' && node.dataset.years !== String(years)) {
        node.dataset.years = years;
        node.replaceChildren(artwork(id, plot, years));
      }
      return;
    }
    const [x, bottom, width, inTree] = spots[id];
    const label = RECIPES[id]?.name ?? SOUVENIRS[id] ?? (id === 'ring' ? '回看银杏年轮' : '');
    const cls = 'yard-figure yard-' + id + (inTree ? '' : ' garden-prop');
    node = label ? button('', () => interact(id), cls) : el('span', cls);
    if (label) {
      node.title = label;
      node.setAttribute('aria-label', label);
    } else node.setAttribute('aria-hidden', 'true');
    node.style.left = x + '%';
    node.style.bottom = ['plot', 'bench', 'ice', 'burrow'].includes(id)
      ? `max(${bottom}%, var(--field-back))` : bottom + '%';
    node.style.width = width + '%';
    if (!inTree) node.dataset.ground = '.86';
    if (id === 'ring') node.dataset.years = years;
    node.append(artwork(id, plot, years));
    figures.set(id, node);
    get(inTree ? 'tree-art' : 'scene-depth').append(node);
  }

  function update() {
    const g = ui.growth;
    for (const id of Object.keys(RECIPES)) if (id !== 'bookmark') place(id, visible(g, id));
    for (const id of Object.keys(SOUVENIRS)) place(id, g.friends[id].chapter === CHAPTERS[id].length);
    place('twig', g.treeCare >= 5);
    place('light', g.treeCare >= 15);
    place('wrap', done('tree:wrap'));
    const age = album.rings().length - 1;
    place('ring', age > 0, age);
    for (const id of ['snowman', 'wreath', 'firefly', 'leaves']) place(id, done('explore:' + id));
  }

  function manage(id, action) {
    const group = el('div', 'yard-actions');
    const show = !visible(ui.growth, id);
    if (!show) group.append(button(actions[id], action ?? (() => interact(id))));
    group.append(button(show ? '摆出来' : '收起', () => submit({ kind: 'display', id, show }), 'growth-pick'));
    return group;
  }

  function drawPlot() {
    const p = ui.growth.plot;
    const stage = ['空花圃', '冒芽了', p.color === 'pink' ? '粉花开了' : '金花开了'][p.stage];
    const hero = el('section', 'growth-project');
    const info = el('div');
    const options = el('div', 'yard-actions');
    const action = (id, name) => button(name, () => submit({ kind: 'plot', id }));
    if (p.stage === 1) options.append(action('water', '浇水开花'));
    else if (p.stage === 2) options.append(action('harvest', '采花 × 3'));
    else if (p.planted === ui.growth.daily.day) options.append(el('small', '', '明天再播种吧。'));
    else options.append(action('pink', '种粉花'), action('gold', '种金花'));
    info.append(el('h3', '', '花圃 · ' + stage), options);
    const frame = el('div', 'yard-art-frame is-hero');
    frame.append(artwork('plot', p));
    hero.append(frame, info);
    body.append(hero);
  }

  function drawBuild() {
    const g = ui.growth;
    const made = Object.entries(RECIPES).filter(([id, r]) => g.built[id] && !r.repeat);
    body.append(row('院里的作品 · ' + made.length, '摆放全院同步，收起后保留进度。', button('去工坊', () => ui.switchPage('craft'))));
    if (visible(g, 'plot')) drawPlot();
    for (const [id, r] of made) {
      const line = row(r.name, visible(g, id) ? r.use : '已收好', manage(id));
      line.classList.add('yard-built-card');
      const frame = el('div', 'yard-art-frame');
      frame.append(artwork(id, g.plot));
      line.prepend(frame);
      body.append(line);
    }
    body.append(el('h3', '', '最初的心愿'));
  }

  function drawCraft() {
    const g = ui.growth;
    const level = levelOf(g.xp);
    const bag = el('div', 'yard-inventory');
    for (const [id, name] of Object.entries(MATERIALS)) {
      const chip = el('span', 'yard-material');
      chip.dataset.mat = id;
      const dot = el('i');
      dot.setAttribute('aria-hidden', 'true');
      chip.append(dot, el('small', '', name), el('strong', '', String(g.materials[id] ?? 0)));
      bag.append(chip);
    }
    body.append(bag, el('p', 'growth-hint', '挖宝找石子和贝壳，银杏下拾木材和金叶，冬天去河边收集结晶。'),
      ui.chips([['all', '全部配方'], ['ready', '材料齐了'], ['new', '还没做过']], filter, key => {
        filter = key;
        ui.render();
      }));
    let count = 0;
    for (const [id, r] of Object.entries(RECIPES)) {
      const made = g.built[id] && !r.repeat;
      const locked = r.level > level;
      const ready = Object.entries(r.cost).every(([key, n]) => stock(g, ui.wallet, key) >= n);
      if ((filter === 'new' && g.built[id]) || (filter === 'ready' && (made || locked || !ready))) continue;
      const card = el('section', 'yard-recipe');
      if (made) card.classList.add('is-made');
      else if (locked) card.classList.add('is-locked');
      else if (ready) card.classList.add('is-ready');
      const frame = el('div', 'yard-art-frame');
      frame.append(artwork(id, id === 'plot' ? { stage: 2, color: 'pink' } : {}));
      const content = el('div', 'yard-recipe-body');
      const heading = el('div', 'yard-recipe-head');
      const label = el('strong', '', r.name);
      const badge = el('span', 'yard-badge', made ? '已建成' : locked ? `Lv.${r.level}` : ready ? '可制作' : '待集齐');
      heading.append(label, badge);
      const materials = el('div', 'yard-cost');
      for (const [key, n] of Object.entries(r.cost)) {
        const have = stock(g, ui.wallet, key);
        const pill = el('small', 'yard-cost-pill ' + (have < n ? 'yard-short' : 'is-ready'), `${nameOf(key)} ${have}/${n}`);
        materials.append(pill);
      }
      const action = button(made ? '管理' : locked ? r.level + ' 级' : ready ? '制作' : '看用料', async () => {
        if (made) return ui.switchPage('build');
        const result = await pay('制作' + r.name, { kind: 'craft', id }, r.cost);
        if (result?.growthEvent && !r.repeat && ui.book.open && ui.page === 'craft') {
          ui.switchPage('build', true);
          announce(r.name + '已摆好 · 后院经验 +' + result.growthEvent.xp);
        }
      }, 'growth-action yard-recipe-btn');
      action.disabled = locked;
      content.append(heading, el('small', 'yard-recipe-use', r.use));
      if (!made) content.append(materials);
      card.append(frame, content, action);
      count++;
      body.append(card);
    }
    if (!count) body.append(el('p', 'growth-hint', '这里暂时没有配方，换个分类看看。'));
  }

  function seatShasha(id, target) {
    const image = el('img', 'yard-sitting');
    image.src = shashaImage(id === 'grill' ? 'eating' : 'happy', shasha.outfit());
    image.alt = '';
    shasha.ride(() => image.remove());
    target.append(image);
    if (id === 'bench') ui.sky.showTemporarily('dusk', 20000);
    if (id === 'dock') {
      const rect = target.getBoundingClientRect(), bounds = ui.scene.getBoundingClientRect();
      for (let i = 0; i < 4; i++) setTimeout(() => {
        ui.ripple(rect.left - bounds.left + rect.width * (.4 + .16 * i), rect.top - bounds.top - i * 5);
      }, i * 300);
    }
  }

  function throwToy() {
    const dialog = sheet('把骨头扔到哪里？');
    const field = el('div', 'yard-throw');
    const toss = target => {
      dialog.close();
      const toy = figures.get('toy');
      if (!toy) return;
      showScene(toy);
      critters.fetchToy(target, artwork('toy'));
      if (!ui.growth.daily.care.includes('dog:play')) submit({ kind: 'care', pet: 'dog', activity: 'play' });
    };
    for (const [name, target] of [['草坪左边', 'leaves'], ['树旁', 'tree'], ['石头边', 'stone']]) {
      field.append(button(name, () => toss(target)));
    }
    dialog.append(el('p', 'growth-hint', '选一个落点，旺财会把骨头叼回去。'), field);
  }

  async function interact(id) {
    if (id === 'ring') return album.open('rings');
    if (SOUVENIRS[id]) return ui.open('guests', id);
    if (!visible(ui.growth, id)) return;
    if (id === 'plot') {
      if (!ui.book.open) ui.open('build');
      body.scrollTop = 0;
      return;
    }
    if (id === 'toy') return throwToy();
    if (id === 'house') return album.house();
    if (id === 'sky') return journey.play(id);
    const node = figures.get(id);
    if (!node) return;
    const first = !done('use-prop:' + id);
    if (id === 'grill' && first && !await pay('烤果子', { kind: 'use-prop', id }, { fruit: 1 })) return;
    if (!node.isConnected) return;
    showScene(node);
    burst(node);
    if (id === 'den') critters.visitDen();
    if (id === 'chime' || id === 'nest') {
      const tones = id === 'chime' ? [0, 2, 4, 5] : [5, 4, 5];
      tones.forEach((tone, i) => i ? setTimeout(() => ui.playChime(tone), i * 160) : ui.playChime(tone));
    }
    if (['bench', 'dock', 'grill'].includes(id)) seatShasha(id, node);
    if (id === 'lamp' || id === 'burrow' || id === 'chime') {
      node.classList.add('is-playing');
      setTimeout(() => node.classList.remove('is-playing'), 6000);
    }
    if (id === 'ice' || id === 'path') {
      const box = ui.scene.getBoundingClientRect(), rect = node.getBoundingClientRect();
      for (let i = 1; i <= 6; i++) setTimeout(() => ui.fx.burst(rect.left - box.left + rect.width * i / 7,
        rect.top - box.top + rect.height * (id === 'ice' ? .15 : .72), 'star', 4, id === 'ice' ? '#d9fbff' : '#ffe16e'), i * 125);
    }
    if (first && repeatable.includes(id) && id !== 'grill') submit({ kind: 'use-prop', id });
  }
  return { update, manage, drawBuild, drawCraft };
}
