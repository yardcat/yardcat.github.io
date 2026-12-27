import { EXPLORATIONS, SEASONS } from './growth-rules.mjs?v=1.1.0';
import { RIVER_COPY } from './garden-copy.mjs?v=1.10.0';
import { describe } from './growth-ui.js?v=1.0.6';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';

// 手势只绑定在独立画板上，不截获小院的横向滚动。一次游戏只在完成时结算。
export function playRiver(ui, id) {
  const { el, button, sheet, petIcon } = ui;
  const { day, season } = ui.growth.daily;
  const facility = id === 'sky' || id === 'house';
  const kind = facility ? 'use-prop' : 'explore';
  const title = facility ? id === 'sky' ? '云上摘星' : '窗边摘星' : EXPLORATIONS[season][id]?.[0];
  if (!title) return ui.announce('季节换了，请重新挑一项活动。');
  const dialog = sheet(title);
  const stage = el('div', 'river-play');
  stage.dataset.season = facility ? 'night' : SEASONS[season];
  stage.dataset.play = id;
  const hint = el('p', 'growth-hint', RIVER_COPY[id]);
  const actions = el('div', 'yard-actions');
  const status = el('p', 'river-status');
  status.setAttribute('role', 'status');
  dialog.append(hint, stage, actions, status);
  let finished = false;

  async function finish(message) {
    if (finished) return;
    finished = true;
    status.textContent = message;
    for (const node of dialog.querySelectorAll('.river-play button, .yard-actions button, input')) node.disabled = true;
    const again = () => {
      dialog.close();
      playRiver(ui, id);
    };
    const already = day === ui.growth.daily.day && ui.done(kind + ':' + id);
    const result = already ? null : await ui.submit({ kind, id, day });
    const event = result?.growthEvent;
    if (event) status.textContent += '　' + describe(event.gain) + ' · 经验 +' + event.xp + (event.wish ? ' · 心愿达成' : '');
    else if (already || result?.alreadyDone) status.textContent += '　今天已经领过奖励。';
    else status.textContent += '　未记入进度，请同步后再来。';
    actions.replaceChildren(button('再玩一次', again, 'growth-pick'), button('收好回忆', () => dialog.close()));
  }

  function at(node, x, y) {
    node.style.left = x + '%';
    node.style.top = y + '%';
    stage.append(node);
    return node;
  }
  function piece(label, glyph, x, y, tap) {
    const target = button(glyph, () => { if (!finished) tap(target); }, 'river-piece');
    target.setAttribute('aria-label', label);
    return at(target, x, y);
  }
  function mark(node) {
    node.disabled = true;
    node.classList.add('is-found');
  }

  if (id === 'iceDraw') {
    const canvas = el('canvas');
    canvas.width = 800;
    canvas.height = 490;
    canvas.setAttribute('aria-label', '在这里画画或写字，也可以点下方按钮印雪花');
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#3883a1';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 5;
    let pointer, start, moved;
    const save = button('画好了', () => finish('冰面上多了一幅画。'));
    save.disabled = true;
    function flake(x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 47);
        ctx.moveTo(-13, 38);
        ctx.lineTo(0, 26);
        ctx.lineTo(13, 38);
      }
      ctx.stroke();
      ctx.restore();
      save.disabled = false;
    }
    function pos(e) {
      const rect = canvas.getBoundingClientRect();
      return [(e.clientX - rect.left) * 800 / rect.width, (e.clientY - rect.top) * 490 / rect.height];
    }
    canvas.addEventListener('pointerdown', e => {
      if (finished || !e.isPrimary) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      start = pos(e);
      moved = false;
    });
    canvas.addEventListener('pointermove', e => {
      if (finished || e.pointerId !== pointer) return;
      const next = pos(e);
      if (Math.hypot(next[0] - start[0], next[1] - start[1]) < 3) return;
      ctx.beginPath();
      ctx.moveTo(...start);
      ctx.lineTo(...next);
      ctx.stroke();
      start = next;
      moved = true;
      save.disabled = false;
    });
    canvas.addEventListener('pointerup', e => {
      if (finished || e.pointerId !== pointer) return;
      if (!moved) flake(...start);
      pointer = undefined;
    });
    canvas.addEventListener('pointercancel', () => { pointer = undefined; });
    actions.append(button('印雪花', () => flake(70 + Math.random() * 660, 70 + Math.random() * 350)),
      button('重画', () => { ctx.clearRect(0, 0, 800, 490); save.disabled = true; }, 'growth-pick'), save);
  } else if (id === 'curling') {
    const aim = 55 + Math.floor(Math.random() * 26);
    at(el('i', 'curl-target'), aim, 55);
    const stone = at(el('i', 'curl-stone'), 8, 55);
    const power = el('input');
    power.type = 'range';
    power.value = '50';
    power.setAttribute('aria-label', '冰壶力度');
    const launch = button('推冰壶', () => {
      // 阻力恒定时，滑行距离与出手速度的平方成正比。
      const x = 8 + 88 * (Number(power.value) / 100) ** 2;
      stone.style.left = x + '%';
      power.disabled = launch.disabled = true;
      setTimeout(() => {
        if (Math.abs(aim - x) < 8) finish('正中靶心！');
        else {
          status.textContent = aim > x ? '差一点，再用力些。' : '滑远了，轻一点试试。';
          power.disabled = launch.disabled = false;
        }
      }, 850);
    });
    power.addEventListener('input', () => {
      stone.style.left = '8%';
      status.textContent = '力度 ' + power.value;
    });
    actions.append(power, launch);
  } else if (id === 'boat') {
    const paper = at(el('div', 'river-boat'), 15, 65);
    const note = el('input');
    note.placeholder = '给河流一句悄悄话';
    note.setAttribute('aria-label', note.placeholder);
    const counter = el('small');
    const sail = button('放流', () => {
      if (!limit.canSubmit() || !note.value.trim()) return;
      at(el('span', 'boat-note', note.value.trim()), 50, 27);
      paper.classList.add('is-sailing');
      note.value = '';
      finish('纸船载着心事出发了。');
    });
    const limit = bindCharacterLimit(note, counter, 24, () => { sail.disabled = !note.value.trim(); });
    limit.sync();
    actions.append(note, counter, sail);
  } else if (id === 'snowman') {
    const snow = at(el('div', 'snow-friend'), 50, 60);
    const parts = {};
    for (const [part, options] of [['帽子', ['🎩', '👒']], ['围巾', ['🧣', '🎀']], ['鼻子', ['🥕']]]) {
      const node = el('span');
      snow.append(node);
      for (const option of options) {
        const control = button(option, () => {
          node.textContent = option;
          parts[part] = option;
          if (Object.keys(parts).length === 3) finish('雪人穿好啦！');
        }, 'growth-pick');
        control.setAttribute('aria-label', part + option);
        actions.append(control);
      }
    }
  } else if (id === 'frog') {
    const frog = at(el('span', 'river-frog tadpole', '●﹏'), 50, 52);
    let step = 0;
    actions.append(button('喂一点水草', () => {
      step++;
      frog.textContent = ['●﹏', '●〰', '●≋', '🐸'][step];
      frog.style.left = [50, 35, 65, 50][step] + '%';
      frog.dataset.step = step;
      status.textContent = ['', '长出后腿啦。', '现在有四条腿了。'][step] ?? '';
      if (step === 3) finish('小青蛙在荷叶上唱起了歌。');
    }));
  } else if (['snow', 'bottle', 'nuts', 'sky'].includes(id)) {
    const [cover, treasure, message] = ({
      snow: ['❄', '💎', '雪下面亮晶晶的！'], bottle: ['🌿', '🫙', '纸条写着「等下一场春雨，我们再见。」'],
      nuts: ['🍂', '🌰', '留一颗坚果给松鼠吧。'], sky: ['☁', '✦', '带着星光回家啦。'],
    })[id];
    const spots = new Set();
    const total = id === 'sky' ? 3 : 1;
    while (spots.size < total) spots.add(Math.floor(Math.random() * 6));
    for (let i = 0; i < 6; i++) {
      piece('查看第 ' + (i + 1) + ' 处', cover, 20 + i % 3 * 30, i < 3 ? 34 : 73, node => {
        node.disabled = true;
        node.textContent = spots.delete(i) ? treasure : '·';
        if (!spots.size) finish(message);
      });
    }
  } else if (id === 'wreath' || id === 'leaves' || id === 'drift') {
    const flowers = id === 'wreath';
    const shapes = flowers ? ['🌸', '🌼', '🌺', '🌷', '🪻'] : ['扇', '掌', '心'];
    const tray = at(el('div', 'leaf-tray'), 50, 29);
    let count = 0;
    shapes.forEach((shape, i) => {
      const pick = piece((flowers ? '花朵' : '叶子') + shape, flowers ? shape : '', 50 + (i - (shapes.length - 1) / 2) * (flowers ? 18 : 27), 69, node => {
        if (id === 'drift') {
          node.classList.add('is-sailing');
          finish('小小的叶船顺水去了。');
          return;
        }
        const cut = node.cloneNode(true);
        cut.disabled = true;
        tray.append(cut);
        mark(node);
        if (++count === 3) finish(flowers ? '一圈春天，戴在头上。' : '三种形状的秋叶集齐了。');
      });
      if (!flowers) pick.dataset.leaf = i;
    });
  } else {
    const [glyph, total, message] = ({
      willow: ['✽', 3, '接住了三团软绵绵的春风。'], shrimp: ['🦐', 3, '今天的小网满了。'],
      firefly: ['✦', 4, '萤火虫点亮了小灯。'], skate: ['✦', 3, '水獭轻轻滑过了冰面。'],
      splash: ['◎', 3, '水花溅到岸上啦！'], house: ['✦', 3, '把星星挂在树屋的窗前。'],
    })[id];
    const otter = ['skate', 'splash'].includes(id) ? at(petIcon('otter'), 12, 75) : null;
    const lantern = id === 'firefly' ? at(el('i', 'river-light'), 50, 33) : null;
    let count = 0;
    const target = piece('点第一个目标', glyph, 25, 50, node => {
      count++;
      status.textContent = count + ' / ' + total;
      if (otter) {
        otter.style.left = node.style.left;
        otter.style.top = node.style.top;
      }
      if (lantern) lantern.style.opacity = count / total;
      if (count === total) {
        mark(node);
        finish(message);
        return;
      }
      node.style.left = (otter ? 25 + count * 28 : [25, 78, 42, 62][count]) + '%';
      node.style.top = [50, 67, 36, 75][count] + '%';
      node.setAttribute('aria-label', '点第 ' + (count + 1) + ' 个目标');
    });
    target.classList.add('river-floating');
  }
}
