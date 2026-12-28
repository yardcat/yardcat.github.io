import { moveInfo, stats } from './rules.mjs?v=3.3.0';
import { createField, clamp, COOLDOWN, destination } from './arena-engine.mjs?v=1.0.0';
import { createPainter } from './arena-art.js?v=1.0.0';

const keys = {
  KeyQ: 'skill', Space: 'guard', KeyR: 'ultimate', KeyE: 'heal', Digit1: 'strike',
};
const arrows = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const slots = {
  strike: ['1', 'sword', '武技'], skill: ['Q', 'scroll', '绝技'], guard: ['空格', 'boot', '身法'],
  ultimate: ['R', 'sun', '神通'], heal: ['E', 'pill', '回春散'],
};
const stepTime = 1 / 90;

function label(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

function life(el, value, max, title = '') {
  if (el.dataset.value === value + '/' + max) return;
  el.dataset.value = value + '/' + max;
  el.setAttribute('aria-valuenow', value);
  el.setAttribute('aria-valuemax', max);
  el.style.setProperty('--life', clamp(value / max, 0, 1));
  if (title) label(el.lastElementChild, `${title}　${value} / ${max}`);
}

export function createArena(root, { checkpoint, onExit }) {
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas');
  const menu = $('#arena-menu');
  const stick = $('#arena-stick');
  const touch = matchMedia('(pointer: coarse)');
  const held = new Set();
  const skills = {};
  let painter;
  let s, field, cap, practice;
  let frame, previous, checkpointAt, hudAt, elapsed;
  let aim, pad, loaded;

  for (const [slot, [key, art, name]] of Object.entries(slots)) {
    const btn = document.createElement('button');
    btn.className = 'arts ' + slot;
    btn.innerHTML = `<kbd>${key}</kbd><i class="icon ${art}" aria-hidden="true"></i><b></b><small>${name}</small>`;
    btn.addEventListener('pointerdown', e => {
      if (e.button === 0) use(slot);
    });
    btn.addEventListener('click', e => {
      if (e.detail === 0) use(slot);
    });
    $('#arena-skills').append(btn);
    skills[slot] = { btn, countdown: btn.querySelector('b'), caption: btn.querySelector('small') };
  }

  function showHud() {
    const { foe, time, cd, note, noteUntil, auto, rage } = field;
    const hp = s.fight.hp;
    const focus = s.fight.focus;
    label($('#target-value'), `${hp} / ${foe.hp}`);
    life($('#target-life'), hp, foe.hp);
    life($('#actor-life'), s.hp, cap.hp, '气血');
    life($('#actor-mana'), s.mp, cap.mp, '灵力');
    label($('#arena-note'), time < noteUntil ? note : '');
    label($('#arena-clock'), (practice ? '试剑 ' : '') + Math.floor(time) + ' 秒');
    root.classList.toggle('rage', rage);
    root.classList.toggle('hurt', field.hero.flash > 0);
    $('#arena-hint').hidden = time > 6;
    const bars = $('#arena-focus');
    if (bars.dataset.focus !== String(focus)) {
      bars.dataset.focus = focus;
      bars.setAttribute('aria-label', `剑势 ${focus} 层`);
      [...bars.children].forEach((el, i) => el.classList.toggle('lit', i < focus));
    }
    for (const slot of Object.keys(skills)) {
      const { btn, countdown, caption, spell } = skills[slot];
      const remaining = cd[slot];
      const ready = !remaining && (slot === 'heal' ? s.bag.pill : spell && s.mp + spell.mp >= 0) &&
        (slot !== 'ultimate' || focus >= 3);
      btn.classList.toggle('ready', !!ready);
      btn.style.setProperty('--wait', Math.round(remaining / COOLDOWN[slot] * 100) + '%');
      if (slot === 'strike') {
        label(caption, auto ? '自动出剑' : '手动出剑');
        if (btn.getAttribute('aria-pressed') !== String(auto)) btn.setAttribute('aria-pressed', String(auto));
      } else {
        label(countdown, remaining ? remaining.toFixed(1) : '');
        const name = slot === 'heal' ? '回春散 ×' + s.bag.pill : !spell ? '未领悟' :
          slot === 'ultimate' && focus < 3 ? `剑势 ${focus}/3` : spell.name;
        label(caption, name);
      }
    }
  }

  function resize() {
    if (!field) return;
    painter.resize();
    painter.draw(field);
  }

  function controls() {
    const { input } = field;
    input.x = Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft'));
    input.y = Number(held.has('KeyS') || held.has('ArrowDown')) - Number(held.has('KeyW') || held.has('ArrowUp'));
    if (pad?.drag) {
      input.x = pad.x;
      input.y = pad.y;
    }
    input.aim = aim && painter.point(aim.x, aim.y);
  }

  function release() {
    held.clear();
    pad = aim = null;
    stick.classList.remove('drag');
    stick.firstElementChild.style.transform = '';
    if (field) {
      controls();
      field.input.target = null;
    }
  }

  function close() {
    if (!field) return;
    cancelAnimationFrame(frame);
    if (menu.open) menu.close();
    release();
    field = s = null;
    canvas.width = canvas.height = 1;
    root.hidden = true;
    document.body.classList.remove('in-arena');
    document.querySelector('.game').inert = false;
  }

  function exit(mode) {
    if (!field) return;
    const { result, hits, time } = field;
    close();
    onExit({ mode, result, practice, hits, time });
  }

  function update(now) {
    if (!field || menu.open) return;
    // 限制补帧，切回前台或设备卡顿时不会瞬间结算数秒弹幕。
    elapsed += Math.min((now - previous) / 1000, 0.09);
    previous = now;
    controls();
    while (elapsed >= stepTime) {
      field.step(stepTime);
      elapsed -= stepTime;
      if (field.result) return exit('finish');
    }
    painter.draw(field);
    if (field.time >= hudAt) {
      hudAt = field.time + 0.05;
      showHud();
    }
    if (!practice && field.time >= checkpointAt) {
      checkpointAt = field.time + 2;
      field.snapshot();
      checkpoint();
    }
    frame = requestAnimationFrame(update);
  }

  function run() {
    if (!loaded || menu.open || !field) return;
    if (document.hidden) return pause();
    canvas.focus({ preventScroll: true });
    previous = performance.now();
    frame = requestAnimationFrame(update);
  }

  function pause() {
    if (!field || menu.open) return;
    cancelAnimationFrame(frame);
    release();
    if (!practice && loaded) {
      field.snapshot();
      checkpoint();
    }
    menu.showModal();
  }

  function resume() {
    if (!menu.open) return;
    menu.close();
    run();
  }

  function start(state, paused, message) {
    if (field) close();
    s = state;
    cap = stats(s);
    practice = s.fight.kind === 'practice';
    root.hidden = false;
    document.body.classList.add('in-arena');
    document.querySelector('.game').inert = true;
    painter ||= createPainter(canvas, matchMedia('(prefers-reduced-motion: reduce)'));
    const round = createField(s, canvas.clientWidth < canvas.clientHeight);
    field = round;
    loaded = false;
    elapsed = 0;
    checkpointAt = field.time + 2;
    hudAt = 0;
    const { foe } = field;
    label($('#target-name'), foe.name);
    label($('#arena-title'), practice ? '桃溪试剑' : '斗法暂停');
    label($('#arena-rule'), practice ? '借用三份回春散，未学神通可试用落星阵。试剑不写入游历进度。' :
      (foe.hint || '与' + foe.name + '交手中').replaceAll('回合', '波次'));
    label($('#arena-leave'), practice ? '离开试剑场' : '撤退');
    $('#arena-turns').hidden = practice;
    label($('#arena-hint'), touch.matches ? '左手摇杆移动 · 右手点招 · 躲开金翎' :
      'WASD 移动　左键瞄准　空格突进　Esc 暂停');
    for (const [slot, entry] of Object.entries(skills)) {
      entry.spell = moveInfo(s, slot);
      const info = entry.spell;
      const [key, , name] = slots[slot];
      entry.btn.title = slot === 'strike' ? `${info.name} · 切换自动出剑（1）` :
        (info?.name || name) + `（${key}）` + (info?.mp < 0 ? ` · 耗灵 ${-info.mp}` : '');
    }
    field.say('正在进入斗法场…');
    resize();
    showHud();
    if (paused || document.hidden) pause();
    painter.ready.then(() => {
      if (field !== round) return;
      loaded = true;
      field.say(message || (practice ? '自由试剑 · 不消耗存档物品' : foe.hint?.replaceAll('回合', '波次') || ''), 2.4);
      showHud();
      resize();
      run();
    });
  }

  function use(slot) {
    if (!field || !loaded || menu.open) return;
    controls();
    if (slot === 'strike') {
      field.auto = !field.auto;
      field.say(field.auto ? '自动瞄准出剑' : '按住左键或长按地面瞄准出剑');
    } else field.cast(slot);
  }

  function target(x, y) {
    const p = painter.point(x, y);
    field.input.target = destination(p.x, p.y);
  }

  function pointDown(e) {
    if (!field || !loaded || menu.open) return;
    e.preventDefault();
    const { pointerId: id, clientX: x, clientY: y } = e;
    const onPad = e.currentTarget === stick;
    const manual = e.pointerType === 'mouse' || (!field.auto && x > canvas.clientWidth * 0.47);
    e.currentTarget.setPointerCapture(id);
    if (!onPad && e.button === 2) return target(x, y);
    if (!onPad && manual) {
      aim = { id, x, y };
    } else if (!pad) {
      const rect = stick.getBoundingClientRect();
      const ox = onPad ? rect.x + rect.width / 2 : x;
      const oy = onPad ? rect.y + rect.height / 2 : y;
      pad = { id, ox, oy, drag: onPad, radius: rect.width / 3 || 34 };
      pointMove(e);
    }
  }

  function pointMove(e) {
    const { pointerId: id, clientX: x, clientY: y } = e;
    if (aim?.id === id) aim = { id, x, y };
    if (pad?.id !== id) return;
    const dx = x - pad.ox;
    const dy = y - pad.oy;
    const dist = Math.hypot(dx, dy);
    if (!pad.drag && dist < 8) return;
    pad.drag = true;
    pad.x = dist > 4 ? dx / dist : 0;
    pad.y = dist > 4 ? dy / dist : 0;
    stick.classList.add('drag');
    const r = Math.min(dist, pad.radius);
    stick.firstElementChild.style.transform = `translate(${pad.x * r}px, ${pad.y * r}px)`;
  }

  function pointEnd(e) {
    if (aim?.id === e.pointerId) aim = null;
    if (pad?.id !== e.pointerId) return;
    if (!pad.drag && e.type === 'pointerup') target(e.clientX, e.clientY);
    pad = null;
    stick.classList.remove('drag');
    stick.firstElementChild.style.transform = '';
  }

  for (const el of [canvas, stick]) {
    el.addEventListener('pointerdown', pointDown);
    el.addEventListener('pointermove', pointMove);
    el.addEventListener('pointerup', pointEnd);
    el.addEventListener('pointercancel', pointEnd);
    el.addEventListener('lostpointercapture', pointEnd);
  }
  root.addEventListener('contextmenu', event => event.preventDefault());
  document.addEventListener('keydown', event => {
    if (!field || event.altKey || event.metaKey || event.ctrlKey || menu.open) return;
    const key = event.code;
    if (key === 'Escape' || key === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) pause();
    } else if (arrows.includes(key) || keys[key]) {
      event.preventDefault();
      if (keys[key]) {
        if (!event.repeat) use(keys[key]);
      } else held.add(key);
    }
  });
  document.addEventListener('keyup', e => held.delete(e.code));
  menu.addEventListener('cancel', event => {
    event.preventDefault();
    resume();
  });
  $('#arena-pause').addEventListener('click', pause);
  $('#arena-resume').addEventListener('click', resume);
  $('#arena-turns').addEventListener('click', () => exit('turns'));
  $('#arena-leave').addEventListener('click', () => exit('flee'));
  window.addEventListener('blur', pause);
  window.addEventListener('pagehide', pause);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  return { start, close };
}
