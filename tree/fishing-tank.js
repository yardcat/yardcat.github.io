import {
  MAX_MEALS, MEAL_MS, MEAL_GAIN, RARITY_META, TANK_LEVELS, canFeed, mealProgress, tankCapacity, tankLength,
} from './fishing-rules.mjs?v=1.2.0';
import { drawSchool, loadFishArt } from './fish-art.js?v=1.1.0';
import { createFishingWater } from './fishing-water.js?v=1.2.0';
import { createFrameClock } from './scene-motion.js?v=1.0.0';
import { scatterMeal, swim, syncSchool } from './tank-motion.mjs?v=1.0.0';

export function createFishingTank({
  dialog, body, sky, seasons, motion, now, getSnapshot, fishingData, run, status,
  el, btn, icon, playTone, stockRow, renderBucket, switchPane,
}) {
  // 快照只更新鱼群和管理区。更换全屏中的节点会让浏览器强制退出全屏。
  const stage = el('div', 'fish-tank-stage');
  const canvas = el('canvas', 'fish-tank-canvas');
  const expand = btn('', toggleView, 'fish-tank-expand');
  const tip = el('span', 'fish-tank-tip');
  const details = el('div', 'fish-tank-details');
  const summary = el('div', 'fish-stats');
  const title = el('strong');
  const upgrade = btn('升级鱼缸', () => preview(confirmBox.hidden), 'fish-secondary');
  const confirmBox = el('div', 'fish-tank-offer');
  const offer = el('strong');
  const balance = el('small');
  const confirm = btn('确认升级', upgradeTank);
  const cancel = btn('取消', () => preview(false), 'fish-secondary');
  const care = el('div', 'fish-tank-care');
  const hint = el('strong');
  const feed = btn('投喂全缸', () => {
    if (actors.length) feedAt(.5, .16);
    else if (bucket.childElementCount) showBucket();
    else switchPane('cast');
  });
  const jump = btn('从鱼桶放入', showBucket, 'fish-secondary');
  const heading = el('div', 'fish-stats');
  const list = el('div', 'fish-stock-list');
  const bucket = el('div', 'fish-tank-bucket');
  const frames = createFrameClock(30);
  let actors = [];
  let pellets = [];
  let rows = [];
  let water;
  let mounted = false;
  let viewing = false;
  let nativeView = false;
  let feeding = false;
  let upgrading = false;
  let offerLevel = 0;
  let offset = 0;
  let raf = 0;
  let tipTimer = 0;
  let growthTimer = 0;
  let viewport = '';
  const tankBubbles = Array.from({ length: 19 }, (_, i) => ({
    x: (i % 2 ? .15 : .8) + .085 * Math.sin(i * 5.2),
    y: .1 + Math.random() * .8,
    r: .65 + (i % 4) ** 2 * .23,
    v: .065 + (i % 4) * .029,
  }));
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'button');
  canvas.setAttribute('aria-label', '鱼缸，轻点水面或按空格投喂');
  tip.setAttribute('role', 'status');
  stage.append(canvas, expand, tip);
  summary.append(title, upgrade);
  upgrade.setAttribute('aria-expanded', 'false');
  confirmBox.hidden = true;
  confirmBox.append(offer, balance, cancel, confirm);
  const instructions = el('div');
  instructions.append(hint, el('small', '',
    `点水面免费投喂。每餐消化 ${MEAL_MS / 60000} 分钟，体长增加初始值的 ${MEAL_GAIN * 100}%，喂满 ${MAX_MEALS} 餐成年。`));
  care.append(instructions, feed);
  heading.append(el('h3', '', '缸中游鱼'), jump);
  details.append(summary, confirmBox, care, heading, list, bucket);

  function showBucket() {
    const first = bucket.querySelector('button:enabled');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'nearest' });
  }

  function notify(message) {
    clearTimeout(tipTimer);
    tip.textContent = message;
    tipTimer = setTimeout(() => { tip.textContent = ''; }, 3200);
  }

  function resize() {
    if (!mounted || document.hidden) return;
    let view = null;
    if (viewing) {
      const { width, height } = stage.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.max(.3, Math.min(3.5, width / height));
      const w = Math.round(Math.sqrt(480 * 270 * ratio));
      view = { w, h: Math.round(w / ratio) };
    }
    const key = view ? `${view.w}x${view.h}` : 'compact';
    if (viewport === key) return;
    viewport = key;
    water = createFishingWater(canvas, 'tank', sky, seasons, repaint, view);
    if (motion.matches) actors = syncSchool(fishingData().tank, actors, water.w / water.h, true);
    repaint();
  }

  function setView(active) {
    viewing = active;
    dialog.classList.toggle('is-viewing', active);
    expand.replaceChildren(icon(active ? 'collapse' : 'expand'), active ? '退出全屏' : '全屏观赏');
    body.scrollTop = active ? 0 : offset;
    resize();
    if (active) notify(actors.length ? '轻点水面投喂' : '鱼缸空空的，可以从鱼桶放鱼进来');
    else tip.textContent = '';
  }

  function leaveView() {
    if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
    nativeView = false;
    setView(false);
    if (mounted && dialog.open) expand.focus({ preventScroll: true });
  }

  function toggleView() {
    if (viewing) return leaveView();
    offset = body.scrollTop;
    setView(true);
    // 微信等环境可能没有全屏 API，也可能只允许视频全屏，保留铺满视口的布局。
    if (document.fullscreenEnabled && stage.requestFullscreen) {
      stage.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === stage) {
      nativeView = true;
      if (!viewing) leaveView();
    } else if (nativeView) leaveView();
  });
  dialog.addEventListener('cancel', event => {
    if (!viewing) return;
    event.preventDefault();
    leaveView();
  });
  const observer = window.ResizeObserver && new ResizeObserver(resize);

  function preview(open) {
    confirmBox.hidden = !open;
    upgrade.setAttribute('aria-expanded', String(open));
    if (!open) {
      offerLevel = 0;
      upgrade.focus({ preventScroll: true });
      return;
    }
    const data = fishingData();
    const level = data.tankLevel ?? 1;
    const next = TANK_LEVELS[level];
    if (!next) return;
    offerLevel = level + 1;
    const coins = getSnapshot()?.coins ?? 0;
    offer.textContent = `升到 ${offerLevel} 级 · ${tankCapacity(data)} → ${next.capacity} 条`;
    balance.textContent = `花费 ${next.price} 沙币 · 余额 ${coins} 沙币`;
    confirm.disabled = upgrading || coins < next.price;
    confirm.textContent = coins < next.price ? `还差 ${next.price - coins} 沙币` : '确认升级';
    cancel.focus({ preventScroll: true });
    confirmBox.scrollIntoView({ block: 'nearest' });
  }

  async function upgradeTank() {
    if (upgrading || !offerLevel) return;
    upgrading = true;
    upgrade.disabled = true;
    cancel.disabled = true;
    confirm.disabled = true;
    try {
      await run({ op: 'tank-upgrade', level: offerLevel });
    } finally {
      upgrading = false;
      cancel.disabled = false;
      upgrade.disabled = !TANK_LEVELS[fishingData().tankLevel ?? 1];
      if (mounted && offerLevel) preview(true);
    }
  }

  function paintGrowth() {
    clearTimeout(growthTimer);
    if (!mounted || document.hidden) return;
    const time = now();
    let hungry = 0;
    let readyAt = Infinity;
    let growing = 0;
    for (const { entry, label, meter } of rows) {
      const progress = mealProgress(entry, time);
      const ready = canFeed(entry, time);
      const adult = progress >= MAX_MEALS;
      let state = '已成年';
      if (ready) {
        hungry++;
        state = '可投喂';
      } else if (!adult) {
        growing++;
        const end = entry.fedAt + MEAL_MS;
        state = `成长中 · ${Math.ceil((end - time) / 60000)} 分钟`;
        if (entry.meals < MAX_MEALS) readyAt = Math.min(readyAt, end);
      }
      meter.value = progress;
      label.textContent = `${tankLength(entry, time).toFixed(1)} cm · ${state}`;
    }
    if (!rows.length) {
      hint.textContent = '放几条鱼进来吧';
      feed.textContent = bucket.childElementCount ? '从鱼桶放入' : '去垂钓';
    } else {
      hint.textContent = hungry ? `${hungry} 条鱼可以进食` : Number.isFinite(readyAt)
        ? `约 ${Math.ceil((readyAt - time) / 60000)} 分钟后可再喂` : growing ? '最后一餐，快要成年了' : '鱼儿都长大了';
      feed.textContent = feeding ? '投喂中…' : hungry ? '投喂全缸' : growing ? '成长中' : '已成年';
    }
    feed.disabled = feeding || (!!rows.length && !hungry);
    // 按服务端校准的时间推算体长，页面停留期间只刷新本地显示。
    if (growing) {
      growthTimer = setTimeout(() => {
        paintGrowth();
        if (motion.matches) repaint();
      }, Math.max(250, Math.min(15000, readyAt - time)));
    }
  }

  async function feedAt(x, y) {
    if (!actors.length) {
      notify(viewing ? '退出全屏后，可以从鱼桶放鱼进来' : '先放几条鱼进缸吧');
      return;
    }
    if (feeding) return;
    if (!motion.matches) {
      water.ripple(x);
      pellets = scatterMeal(actors, x, y);
      repaint();
    }
    playTone([[580, 0, .08, .03]]);
    const time = now();
    if (!actors.some(actor => canFeed(actor.entry, time))) {
      paintGrowth();
      notify(hint.textContent);
      return;
    }
    feeding = true;
    paintGrowth();
    try {
      const result = await run({ op: 'tank-feed' });
      if (mounted) notify(result?.growthEvent?.message || status.textContent || '暂时无法投喂，请稍后再试');
    } finally {
      feeding = false;
      paintGrowth();
    }
  }

  // 只在点击时撒食，手指划过水面时仍能滚动到鱼桶。
  canvas.addEventListener('click', event => {
    if (!event.detail) return feedAt(.5, .16);
    const rect = canvas.getBoundingClientRect();
    feedAt(Math.max(.08, Math.min(.92, (event.clientX - rect.left) / rect.width)),
      Math.max(.1, Math.min(.7, (event.clientY - rect.top) / rect.height)));
  });
  canvas.addEventListener('keydown', event => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) feedAt(.5, .16);
  });

  function update() {
    if (!mounted) return;
    const data = fishingData();
    const scroll = body.scrollTop;
    const level = data.tankLevel ?? 1;
    const next = TANK_LEVELS[level];
    title.textContent = `${level} 级鱼缸 · ${data.tank.length} / ${tankCapacity(data)} 条`;
    upgrade.disabled = !next;
    upgrade.textContent = next ? `扩容至 ${next.capacity} 条` : '已满级';
    if (offerLevel) preview(false);
    actors = syncSchool(data.tank, actors, water ? water.w / water.h : 16 / 9);
    if (actors.length) loadFishArt().then(repaint);
    list.hidden = !actors.length;
    list.replaceChildren();
    rows = actors.map(({ entry, spec }) => {
      const row = stockRow(spec, `${spec.name} · ${RARITY_META[spec.rarity].name}`, '',
        btn('捞回鱼桶', () => run({ op: 'tank-out', id: entry.id }), 'fish-secondary'));
      const meter = el('progress', 'fish-dex-progress');
      meter.max = MAX_MEALS;
      meter.setAttribute('aria-label', `${spec.name}成长进度`);
      row.querySelector('.fish-stock-info').append(meter);
      list.append(row);
      return { entry, label: row.querySelector('small'), meter };
    });
    bucket.replaceChildren();
    renderBucket(data, false, bucket);
    heading.hidden = !actors.length;
    jump.hidden = !bucket.childElementCount || actors.length >= tankCapacity(data);
    body.scrollTop = scroll;
    paintGrowth();
    repaint();
  }

  function repaint() {
    if (mounted && water && dialog.open && !document.hidden && !raf) raf = requestAnimationFrame(draw);
  }

  function draw(ts) {
    raf = 0;
    if (!mounted || !dialog.open || document.hidden) return;
    const elapsed = frames.tick(ts);
    if (elapsed === null) return repaint();
    const dt = motion.matches ? 0 : Math.min(.05, elapsed);
    const t = motion.matches ? 0 : ts / 1000;
    const { w, h } = water;
    const ctx = water.begin(t);
    for (const pellet of pellets) {
      if (pellet.eaten || pellet.age >= 9) continue;
      pellet.age += dt;
      pellet.y = Math.min(.86, pellet.y + pellet.fall * dt);
      pellet.x += Math.sin(pellet.age * 2 + pellet.drift) * dt * .012;
      ctx.globalAlpha = Math.max(0, Math.min(1, 9 - pellet.age));
      ctx.fillStyle = '#975125';
      ctx.beginPath();
      ctx.arc(pellet.x * w, pellet.y * h, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe094';
      ctx.beginPath();
      ctx.arc(pellet.x * w - .4, pellet.y * h - .6, 1.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    swim(actors, dt, w, h, now());
    const visible = [...actors].sort((a, b) => b.depth - a.depth);
    for (const actor of visible) water.shadow(actor);
    drawSchool(ctx, visible, water, t);

    // 透明气泡保留一侧的弧光，碰到水线即消散。
    for (const b of tankBubbles) {
      b.y -= b.v * dt;
      if (b.y < .09) b.y = .9;
      const x = b.x * w + Math.sin(t * 1.8 + b.r + b.y * 13) * 5;
      const y = b.y * h;
      ctx.lineWidth = .62;
      ctx.strokeStyle = '#cbfaff80';
      const rim = ctx.createRadialGradient(x, y, 0, x, y, b.r);
      rim.addColorStop(0, '#2d8da112');
      rim.addColorStop(.71, '#03425c42');
      rim.addColorStop(1, '#c1fffe77');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffffd9';
      ctx.beginPath();
      const shine = x < water.light.x ? 5.25 : 4.15;
      ctx.arc(x, y, b.r * .65, shine - .55, shine + .55);
      ctx.stroke();
    }
    water.finish(t);
    if (!motion.matches) repaint();
  }

  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
    frames.reset();
    clearTimeout(growthTimer);
  }

  function resume() {
    if (!mounted) return;
    resize();
    paintGrowth();
    repaint();
  }

  function mount() {
    mounted = true;
    body.append(stage, details);
    offset = 0;
    setView(false);
    observer?.observe(stage);
    if (!observer) window.addEventListener('resize', resize);
    update();
  }

  function detach() {
    if (!mounted) return;
    mounted = false;
    if (viewing) leaveView();
    pause();
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    clearTimeout(tipTimer);
    confirmBox.hidden = true;
    upgrade.setAttribute('aria-expanded', 'false');
    offerLevel = 0;
    pellets = [];
    for (const actor of actors) actor.food = null;
    water = null;
    viewport = '';
  }

  return { mount, update, pause, resume, detach, repaint };
}
