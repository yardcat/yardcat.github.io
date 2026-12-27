import { ITEM_EFFECT_COPY, SHOP_COPY } from './garden-copy.mjs?v=1.10.0';
import { createCampfireFlame } from './campfire-flame.js?v=1.0.2';
import { shashaImage, shashaOutfit } from './shasha-art.js?v=1.1.1';

export function createHotpotMeal(dialog) {
  const portrait = dialog.querySelector('#hotpot-shasha');
  const line = dialog.querySelector('#hotpot-line');
  const progress = dialog.querySelector('progress');
  const bite = dialog.querySelector('#hotpot-bite');
  const close = dialog.querySelector('#hotpot-close');
  let timer;
  let outfit = '';
  let expression = 'idle';
  progress.max = ITEM_EFFECT_COPY.hotpotBites.length;

  function showPortrait(next) {
    expression = next;
    portrait.onerror = outfit ? () => {
      portrait.onerror = null;
      portrait.src = shashaImage(expression);
    } : null;
    portrait.src = shashaImage(expression, outfit);
  }

  bite.addEventListener('click', () => {
    const next = progress.value + 1;
    if (timer || next > ITEM_EFFECT_COPY.hotpotBites.length) return;
    bite.setAttribute('aria-busy', 'true');
    showPortrait('eating');
    progress.value = next;
    line.textContent = ITEM_EFFECT_COPY.hotpotBites[next - 1];
    timer = setTimeout(() => {
      timer = null;
      bite.removeAttribute('aria-busy');
      showPortrait('happy');
      const finished = next === ITEM_EFFECT_COPY.hotpotBites.length;
      bite.disabled = finished;
      if (finished) {
        bite.textContent = '吃饱啦';
        close.focus({ preventScroll: true });
      }
    }, 640);
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    timer = null;
    bite.removeAttribute('aria-busy');
  });

  function open() {
    if (dialog.open) return;
    showPortrait('idle');
    line.textContent = ITEM_EFFECT_COPY.hotpotIntro;
    progress.value = 0;
    bite.textContent = '夹一口';
    bite.disabled = false;
    dialog.showModal();
  }

  function dress(id) {
    const next = shashaOutfit(id);
    if (next === outfit) return;
    outfit = next;
    if (dialog.open) showPortrait(expression);
  }

  return { open, dress };
}

export function createCampfire(scene, say, openMeal) {
  const fire = scene.querySelector('#campfire');
  const pot = scene.querySelector('#yard-hotpot');
  const setFlameVisible = createCampfireFlame(fire.querySelector('.campfire-flames'));
  let deadline = 0;
  let previewDeadline = 0;
  let sharedHotpot = false;
  let previewHotpot = false;
  let timer;

  function render() {
    clearTimeout(timer);
    const now = performance.now();
    const live = deadline > now;
    const previewing = previewDeadline > now;
    fire.hidden = !live && !previewing;
    setFlameVisible(!fire.hidden);
    pot.hidden = !(live && sharedHotpot) && !(previewing && previewHotpot);
    if ((fire.hidden && document.activeElement === fire) || (pot.hidden && document.activeElement === pot)) {
      scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
    }
    const next = Math.min(live ? deadline : Infinity, previewing ? previewDeadline : Infinity);
    if (Number.isFinite(next)) timer = setTimeout(render, next - now);
  }

  function sync(until, serverTime, hotpotUntil) {
    deadline = performance.now() + Math.max(0, until - serverTime);
    sharedHotpot = hotpotUntil > serverTime;
    render();
  }

  function preview(withHotpot = false) {
    previewDeadline = performance.now() + 15000;
    previewHotpot = withHotpot;
    render();
  }

  fire.addEventListener('click', () => {
    const remaining = deadline - performance.now();
    if (remaining > 0) say('火堆还亮着', `还能暖 ${Math.ceil(remaining / 60000)} 分钟`);
    else if (previewDeadline > performance.now()) say(...ITEM_EFFECT_COPY.campfirePreview);
  });
  pot.addEventListener('click', () => {
    render();
    if (!pot.hidden) openMeal();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  return { sync, preview };
}

export function createItemEffects(scene, { fireworks, critters, fx, sky, leaves, fishJump, reducedMotion, campfire, shasha, callGuard }) {
  const toys = scene.querySelector('.yard-toys');
  const cup = scene.querySelector('#milk-tea');
  const cupLabel = scene.querySelector('#milk-tea-sips');
  const horse = scene.querySelector('#crying-horse');
  const horseLabel = scene.querySelector('#horse-hugs');
  let sips = 0;
  let hugs = 0;
  let teaCaption;
  let horseCaption;
  let flowers;
  let flowerTimer;

  function renderToys() {
    cup.hidden = sips === 0;
    cupLabel.textContent = `喝一口 · 还剩 ${sips} 口`;
    horse.hidden = hugs === 0;
    horseLabel.textContent = hugs > 1 ? `抱抱哭哭马 × ${hugs}` : '抱抱哭哭马';
    toys.hidden = !sips && !hugs;
  }

  function heartsAbove(button, count) {
    const buttonBox = button.getBoundingClientRect();
    const sceneBox = scene.getBoundingClientRect();
    fx.burst(buttonBox.x - sceneBox.x + buttonBox.width / 2, buttonBox.y - sceneBox.y, 'heart', count);
  }

  function restoreFocus(button) {
    if (document.activeElement === button) scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
  }

  cup.addEventListener('click', () => {
    if (!sips) return;
    const index = (ITEM_EFFECT_COPY.teaNotes.length - sips % ITEM_EFFECT_COPY.teaNotes.length) % ITEM_EFFECT_COPY.teaNotes.length;
    const note = ITEM_EFFECT_COPY.teaNotes[index];
    heartsAbove(cup, 12);
    sips -= 1;
    if (!sips) restoreFocus(cup);
    renderToys();
    teaCaption(sips ? ITEM_EFFECT_COPY.teaSip : ITEM_EFFECT_COPY.teaFinished, note);
  });

  horse.addEventListener('click', () => {
    if (!hugs) return;
    heartsAbove(horse, 20);
    hugs -= 1;
    if (!hugs) restoreFocus(horse);
    renderToys();
    horseCaption(...ITEM_EFFECT_COPY.horseHug);
  });

  function growFlowers() {
    clearTimeout(flowerTimer);
    flowers?.remove();
    flowers = document.createElement('div');
    flowers.className = 'yard-flowers';
    flowers.setAttribute('aria-hidden', 'true');
    const colors = ['#f6bccb', '#f7d2d8', '#fff0db', '#db9daa'];
    for (let index = 0; index < 24; index += 1) {
      const flower = document.createElement('span');
      flower.textContent = '✿';
      flower.style.left = `${5 + index * 3.9}%`;
      flower.style.top = `${(index % 3) * 29 + Math.random() * 12}%`;
      flower.style.color = colors[index % colors.length];
      flower.style.animationDelay = `${Math.random() * .7}s`;
      flowers.append(flower);
    }
    scene.append(flowers);
    flowerTimer = setTimeout(() => flowers.remove(), 15000);
  }

  const effects = {
    peach: say => shasha.dance(say, 'peach'),
    latiao: say => shasha.dance(say, 'latiao'),
    microphone: shasha.sing,
    'ninja-ramen'(say) {
      const { width, height } = scene.getBoundingClientRect();
      fx.burst(width * .5, height * .65, 'heart', 22, '#ffb58c');
      fx.burst(width * .5, height * .66, 'note', 9, '#ffe4a9');
      say(...ITEM_EFFECT_COPY.ramen);
    },
    fireworks(say) {
      fireworks.launch(5);
      say(...ITEM_EFFECT_COPY.fireworks);
    },
    dogfood(say) {
      critters.cheer('dog');
      say(...ITEM_EFFECT_COPY.dogfood);
    },
    megaphone(say) {
      critters.praise();
      say(...ITEM_EFFECT_COPY.megaphone);
    },
    'milk-tea'(say) {
      sips += ITEM_EFFECT_COPY.teaNotes.length;
      teaCaption = say;
      renderToys();
      say(...ITEM_EFFECT_COPY.milkTea);
    },
    'luck-spray'(say) {
      const { width, height } = scene.getBoundingClientRect();
      for (const x of [.28, .5, .72]) fx.burst(x * width, height * .52, 'star', 18, '#ffd66b');
      if (!reducedMotion.matches) fishJump(width * .56, height * .4);
      say(ITEM_EFFECT_COPY.fortuneTitle, ITEM_EFFECT_COPY.fortunes[Math.floor(Math.random() * ITEM_EFFECT_COPY.fortunes.length)]);
    },
    'sunset-battery'(say) {
      sky.showTemporarily('dusk', 20000);
      say(...ITEM_EFFECT_COPY.sunset);
    },
    'crying-horse'(say) {
      hugs += 1;
      horseCaption = say;
      renderToys();
      say(...ITEM_EFFECT_COPY.horseArrives);
    },
    'sigh-pinwheel'(say) {
      const { width, height } = scene.getBoundingClientRect();
      leaves.gust(1.25);
      for (const x of [.34, .5, .66]) fx.burst(x * width, height * .42, 'note', 7, '#ffe4a9');
      say(...ITEM_EFFECT_COPY.pinwheel);
    },
    'flower-hack'(say) {
      growFlowers();
      say(...ITEM_EFFECT_COPY.flowers);
    },
    campfire(say, { preview } = {}) {
      if (preview) {
        campfire.preview();
        say(...ITEM_EFFECT_COPY.campfirePreview);
      } else say(...ITEM_EFFECT_COPY.campfireLit);
    },
    hotpot(say, { preview } = {}) {
      if (!preview) return;
      campfire.preview(true);
      say(...ITEM_EFFECT_COPY.hotpotPreview);
    },
    'shasha-call'(say, { message } = {}) {
      const [title, reply] = ITEM_EFFECT_COPY.shashaCall;
      if (!callGuard) {
        leaves.gust(.8);
        say(title, message || SHOP_COPY['shasha-call'].note);
        return;
      }
      say(title, message ? `${reply} ${message}` : reply);
      callGuard(say);
    },
  };
  return (id, say, options) => effects[id]?.(say, options);
}
