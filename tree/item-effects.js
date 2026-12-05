const FORTUNES = [
  '今日上上签：今天的快乐加倍，奶茶多一颗珍珠。',
  '今日上上签：出门有好天气，回家有小狗等你。',
  '今日上上签：沙沙想要的好事，正在路上。',
];

const TEA_NOTES = [
  '沙沙今天已经很棒啦。',
  '别赶时间，珍珠要慢慢嚼。',
  '爱你老己，明天见。',
];

const SHASHA_EATING = new URL('../feed/assets/shasha-eating.webp', import.meta.url).href;
const SHASHA_HAPPY = new URL('../feed/assets/shasha-happy.webp', import.meta.url).href;
const SHASHA_IDLE = new URL('../feed/assets/shasha-idle.webp', import.meta.url).href;
const HOTPOT_BITES = ['这片牛肉烫得刚刚好，真香！', '豆腐吸满了汤，给你也留一块。', '吃饱啦，有你陪我，心里也暖乎乎的。'];

export function createHotpotMeal(dialog) {
  const portrait = dialog.querySelector('#hotpot-shasha');
  const line = dialog.querySelector('#hotpot-line');
  const progress = dialog.querySelector('progress');
  const bite = dialog.querySelector('#hotpot-bite');
  const close = dialog.querySelector('#hotpot-close');
  let timer;

  bite.addEventListener('click', () => {
    const next = progress.value + 1;
    if (timer || next > HOTPOT_BITES.length) return;
    bite.setAttribute('aria-busy', 'true');
    portrait.src = SHASHA_EATING;
    progress.value = next;
    line.textContent = HOTPOT_BITES[next - 1];
    timer = setTimeout(() => {
      timer = null;
      bite.removeAttribute('aria-busy');
      portrait.src = SHASHA_HAPPY;
      const finished = next === HOTPOT_BITES.length;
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

  return () => {
    if (dialog.open) return;
    portrait.src = SHASHA_IDLE;
    line.textContent = '火锅咕嘟咕嘟的，给沙沙夹一口吧！';
    progress.value = 0;
    bite.textContent = '夹一口';
    bite.disabled = false;
    dialog.showModal();
  };
}

export function createCampfire(scene, say, openMeal) {
  const fire = scene.querySelector('#campfire');
  const pot = scene.querySelector('#yard-hotpot');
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
    else if (previewDeadline > performance.now()) say('火堆预览', '只在当前页面亮 15 秒');
  });
  pot.addEventListener('click', () => {
    render();
    if (!pot.hidden) openMeal();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  return { sync, preview };
}

export function createItemEffects(scene, { fireworks, critters, fx, sky, leaves, fishJump, reducedMotion, campfire }) {
  const toys = scene.querySelector('.yard-toys');
  const cup = scene.querySelector('#milk-tea');
  const cupLabel = scene.querySelector('#milk-tea-sips');
  const horse = scene.querySelector('#crying-horse');
  const horseLabel = scene.querySelector('#horse-hugs');
  const danceStage = scene.querySelector('#shasha-stage');
  const dancer = danceStage.querySelector('img');
  let sips = 0;
  let hugs = 0;
  let teaCaption;
  let horseCaption;
  let flowers;
  let flowerTimer;
  let danceStart;
  let danceEnd;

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
    const index = (TEA_NOTES.length - sips % TEA_NOTES.length) % TEA_NOTES.length;
    const note = TEA_NOTES[index];
    heartsAbove(cup, 12);
    sips -= 1;
    if (!sips) restoreFocus(cup);
    renderToys();
    teaCaption(sips ? '奶茶甜甜的' : '奶茶喝完啦', note);
  });

  horse.addEventListener('click', () => {
    if (!hugs) return;
    heartsAbove(horse, 20);
    hugs -= 1;
    if (!hugs) restoreFocus(horse);
    renderToys();
    horseCaption('哭哭马变笑笑马啦', '小马被沙沙哄好啦，也回你一个大大的抱抱。');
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

  function danceAfterPeach(say) {
    clearTimeout(danceStart);
    clearTimeout(danceEnd);
    danceStage.classList.remove('is-dancing');
    dancer.src = SHASHA_EATING;
    danceStage.hidden = false;
    say('沙沙咬了一口蟠桃', '孙悟空送的桃子，甜得刚刚好');
    danceStart = setTimeout(() => {
      dancer.src = SHASHA_HAPPY;
      danceStage.classList.add('is-dancing');
      heartsAbove(dancer, 18);
      say('沙沙开心得跳起舞来', '♪ 沙沙仙女的蟠桃舞 ♫');
      danceEnd = setTimeout(() => {
        danceStage.hidden = true;
        danceStage.classList.remove('is-dancing');
      }, 7000);
    }, 1150);
  }

  const effects = {
    peach: danceAfterPeach,
    'ninja-ramen'(say) {
      const { width, height } = scene.getBoundingClientRect();
      fx.burst(width * .5, height * .65, 'heart', 22, '#ffb58c');
      fx.burst(width * .5, height * .66, 'note', 9, '#ffe4a9');
      say('沙沙的忍者拉面开盖啦', '鸣人的独门配方：加双倍叉烧和一大勺好心情！');
    },
    fireworks(say) {
      fireworks.launch(5);
      say('放起了烟花', '五束，都放给沙沙看');
    },
    dogfood(say) {
      critters.cheer('dog');
      say('旺财吃得正香', '尾巴摇成了小风扇');
    },
    megaphone(say) {
      critters.praise();
      say('沙沙夸夸大会开场啦', '听三只小动物接力');
    },
    'milk-tea'(say) {
      sips += TEA_NOTES.length;
      teaCaption = say;
      renderToys();
      say('沙沙的奶茶到了', '点院里的奶茶，慢慢喝');
    },
    'luck-spray'(say) {
      const { width, height } = scene.getBoundingClientRect();
      for (const x of [.28, .5, .72]) fx.burst(x * width, height * .52, 'star', 18, '#ffd66b');
      if (!reducedMotion.matches) fishJump(width * .5, height * .74);
      say('锦鲤给沙沙送好运', FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
    },
    'sunset-battery'(say) {
      sky.showTemporarily('dusk', 20000);
      say('正在给沙沙充电', '橘子味晚霞，陪你歇 20 秒');
    },
    'crying-horse'(say) {
      hugs += 1;
      horseCaption = say;
      renderToys();
      say('哭哭马来找沙沙了', '点院里的小马，给它一个抱抱');
    },
    'sigh-pinwheel'(say) {
      const { width, height } = scene.getBoundingClientRect();
      leaves.gust(1.25);
      for (const x of [.34, .5, .66]) fx.burst(x * width, height * .42, 'note', 7, '#ffe4a9');
      say('唉↗', '沙沙的烦恼和尾音一起飞走啦');
    },
    'flower-hack'(say) {
      growFlowers();
      say('沙沙的邪修种花成功', '草地上的小花会开 15 秒');
    },
    campfire(say, { preview } = {}) {
      if (preview) {
        campfire.preview();
        say('火堆预览', '只在当前页面亮 15 秒');
      } else say('火堆点亮啦', '一小时的暖光，留在沙沙的后院');
    },
    hotpot(say, { preview } = {}) {
      if (!preview) return;
      campfire.preview(true);
      say('火锅预览', '点火堆上的锅，请沙沙吃火锅');
    },
  };
  return (id, say, options) => effects[id]?.(say, options);
}
