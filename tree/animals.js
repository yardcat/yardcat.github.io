import { TREE_BASE_Y, VIEW } from './tree-art.js?v=3.0.0';

const ENCOUNTERS = {
  dog: { text: '走呀，带你看蝴蝶！', night: '嘘，蝴蝶也睡啦。', act: 'butterfly' },
  cat: { text: '我对你慢慢眨了下眼。', act: 'blink' },
  panda: { text: '这片叶子送给你。', act: 'gift' },
  capybara: { text: '晒暖的石头，还有一点位置。', night: '借你一点晚风。', act: 'stone' },
  otter: { text: '看，我最喜欢的圆石头。', act: 'hold' },
};

// 进门问候：按本地时间挑一句，白天活泼、深夜轻声。
const GREETINGS = {
  morning: ['沙沙，早上好呀', '沙沙早安，喝口水吧', '沙沙，太阳晒屁股啦'],
  noon: ['沙沙，中午好呀', '沙沙，吃饭了没有', '沙沙，中午好，歇一会儿'],
  afternoon: ['沙沙，下午好呀', '沙沙，风正好，出来玩', '沙沙，下午好，叶子在响'],
  evening: ['沙沙，晚上好呀', '沙沙，晚上好，灯亮了', '沙沙，星星出来了'],
  late: ['沙沙，夜深了，早点睡', '沙沙，晚安呀', '沙沙，这么晚还没睡'],
};

// 每句都对应一种真实习性，读起来像是它自己在碎碎念。
const CHATTER = {
  dog: [
    { text: '我鼻子能闻出你三步前的脚印', act: 'tilt' },
    { text: '我往右摇尾巴，是见到你高兴', act: 'blush' },
    { text: '我的鼻纹跟你指纹一样独一份', act: 'stand' },
    { text: '我不出汗，热了就吐舌头', act: 'stand' },
    { text: '你出门多久，我闻一闻就知道', act: 'tilt' },
    { text: '汪！我刚才在梦里追蝴蝶', act: 'play' },
  ],
  cat: [
    { text: '慢眨眼是猫的亲吻，你试试', act: 'blush' },
    { text: '我呼噜的频率能治骨头哦', act: 'tilt' },
    { text: '我的胡须刚好能量出这道缝', act: 'stand' },
    { text: '我尝不出甜味，别给我糖', act: 'tilt' },
    { text: '我一天要睡十六个小时', act: 'sleep' },
    { text: '喵是专门说给你一个人听的', act: 'blush' },
  ],
  panda: [
    { text: '我一天要吃三十公斤竹子', act: 'stand' },
    { text: '我有伪拇指，抓竹子很稳', act: 'stand' },
    { text: '我一天能拉四十次便便', act: 'tremble' },
    { text: '我咩咩叫，是心情很好', act: 'play' },
    { text: '别看我胖，咬合力三百五十斤', act: 'stand' },
    { text: '我一半时间在睡，一半在吃', act: 'sleep' },
  ],
  capybara: [
    { text: '我是世界上最大的老鼠', act: 'stand' },
    { text: '泡柚子温泉的时候别叫我', act: 'sleep' },
    { text: '谁都能骑我背上，我不生气', act: 'tilt' },
    { text: '我在水下能憋五分钟', act: 'splash' },
    { text: '情绪稳定，是我的职业素养', act: 'tilt' },
    { text: '跑起来我也能到三十五码', act: 'play' },
  ],
  otter: [
    { text: '睡觉要牵手，不然会飘走', act: 'sleep' },
    { text: '我腋下藏着一块最爱的石头', act: 'gift' },
    { text: '我每平方厘米十几万根毛', act: 'stand' },
    { text: '胸口碎大石，说的是我', act: 'play' },
    { text: '我一天能吃五十只海胆', act: 'stand' },
    { text: '前爪合十不是祈祷，是冷', act: 'tremble' },
  ],
};

// 喂食之后的反应：只给狗写了台词，别的动物暂时用通用的一句。
const CHEERS = {
  dog: ['汪！这也太好吃啦', '尾巴停不下来了', '再来一碗嘛', '沙沙你最好了'],
};
const CHEER_FALLBACK = ['好吃！谢谢你'];

// 碎碎念的间隔：8–20 秒，随机，热闹一点但不至于刷屏。
const CHATTER_MIN = 8;
const CHATTER_MAX = 20;

const PETS = [
  { kind: 'dog', label: '小狗', x: 14, y: 6, facing: 1, width: 'clamp(5.2rem, 12vw, 8.0rem)', area: [6, 92, 2, 16] },
  { kind: 'panda', label: '熊猫', x: 27, y: 3, facing: 1, width: 'clamp(5.2rem, 12vw, 7.8rem)', area: [10, 88, 2, 13] },
  { kind: 'cat', label: '小猫', x: 82, y: 6, facing: -1, width: 'clamp(4.8rem, 11vw, 7.4rem)', area: [8, 94, 2, 16] },
  { kind: 'capybara', label: '卡皮巴拉', x: 68, y: 14, facing: -1, width: 'clamp(5.4rem, 12.5vw, 8.4rem)', area: [14, 88, 7, 17] },
  { kind: 'otter', label: '水獭', x: 18, y: 21, facing: 1, width: 'clamp(4.6rem, 10.5vw, 7.0rem)', area: [10, 88, 19.5, 22.5] },
];

function makeFlyingCritter(className) {
  const box = document.createElement('div');
  box.className = `critter critter-sprite ${className}`;
  box.setAttribute('aria-hidden', 'true');
  return box;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const ATLAS_BASE_INSET = .08;
// 同一深度从下到上留给树、飘叶和五只动物。
const LAYERS_PER_DEPTH = 8;
const depthIndex = bottom => Math.round(Math.max(0, Math.min(100, 100 - bottom)) * 100) * LAYERS_PER_DEPTH;

export function createCritters(scene, host, stage, perchedHost, hooks = {}) {
  const sceneBox = () => scene.getBoundingClientRect();
  const agents = [];
  const treeBase = TREE_BASE_Y / VIEW.h;
  stage.style.setProperty('--tree-base', `${treeBase * 100}%`);
  let treeDepth;

  function center(el, top = false) {
    const s = sceneBox();
    const r = el.getBoundingClientRect();
    return [r.left - s.left + r.width / 2, r.top - s.top + (top ? 0 : r.height * .4)];
  }

  function say(el, text) {
    const [x, y] = center(el, true);
    const bubble = document.createElement('span');
    bubble.className = 'critter-bubble';
    bubble.textContent = text;
    const s = sceneBox();
    host.append(bubble);
    const half = bubble.offsetWidth / 2;
    const top = Math.max(8, y - 6) - bubble.offsetHeight;
    const paper = [...scene.querySelectorAll('.chime-striker')].map(tag => tag.getBoundingClientRect());
    const candidates = [x, x + half + 12, x - half - 12]
      .map(candidate => Math.min(s.width - half - 8, Math.max(half + 8, candidate)));
    const left = candidates.find(candidate => !paper.some(rect =>
      rect.left < s.left + candidate + half && rect.right > s.left + candidate - half &&
      rect.top < s.top + y && rect.bottom > s.top + top)) ?? candidates[0];
    bubble.style.left = `${left}px`;
    bubble.style.top = `${Math.max(8, y - 6)}px`;
    bubble.style.setProperty('--bubble-tail', `${Math.max(8, Math.min(half * 2 - 8, x - left + half))}px`);
    bubble.addEventListener('animationend', () => bubble.remove(), { once: true });
    setTimeout(() => bubble.remove(), 3000);
  }

  function play(el, name, ms) {
    const inner = el.firstElementChild ?? el;
    inner.classList.remove(`a-${name}`);
    void inner.offsetWidth;
    inner.classList.add(`a-${name}`);
    setTimeout(() => inner.classList.remove(`a-${name}`), ms);
  }

  function setPose(agent, pose) {
    agent.el.classList.remove('is-in-leaves', 'is-on-stone');
    if (agent.pose) agent.inner.classList.remove(`b-${agent.pose}`);
    agent.pose = pose;
    if (pose) agent.inner.classList.add(`b-${pose}`);
  }

  function pauseAI(agent, ms) {
    setPose(agent, null);
    agent.mode = 'busy';
    agent.timer = ms / 1000;
  }

  const actions = {
    butterfly(el, a) {
      if (motion.matches || scene.dataset.period === 'night') {
        pauseAI(a, 1500);
        play(el, 'tilt', 1400);
        return;
      }
      chaseButterfly(a);
    },
    blink(el, a) {
      pauseAI(a, 2000);
      play(el, 'slow-blink', 1850);
      hooks.fx?.burst(...center(el, true), 'heart', 3);
    },
    hold(el, a) {
      pauseAI(a, 2500);
      play(el, 'hold-stone', 2400);
    },
    stone(el, a) {
      if (motion.matches || scene.dataset.period === 'night') {
        pauseAI(a, 1800);
        play(el, 'tilt', 1600);
        return;
      }
      headForProp(a, 'stone');
    },
    async play() {
      for (const a of agents) {
        pauseAI(a, 900);
        play(a.el, 'hop', 700);
        hooks.fx?.burst(...center(a.el), 'heart', 4);
        await wait(140);
      }
    },
    tilt(el, a) {
      pauseAI(a, 1900);
      play(el, 'tilt', 1800);
      hooks.fx?.burst(...center(el, true), 'note', 5);
    },
    stand(el, a) {
      pauseAI(a, 2300);
      play(el, 'stand', 2200);
      hooks.fx?.burst(...center(el), 'spark', 8);
    },
    tremble(el, a) {
      pauseAI(a, 1600);
      play(el, 'tremble', 1500);
      hooks.fx?.burst(...center(el, true), 'drop', 6);
    },
    blush(el, a) {
      pauseAI(a, 2500);
      play(el, 'blush', 2400);
      play(el, 'hop', 700);
      hooks.fx?.burst(...center(el, true), 'heart', 12);
    },
    gift(el, a) {
      pauseAI(a, 900);
      const [x, y] = center(el, true);
      play(el, 'hop', 700);
      hooks.leaves?.burstAt(x, y);
      hooks.fx?.burst(x, y + 20, 'star', 10, '#ffd24a');
    },
    async sleep(el, a) {
      pauseAI(a, 3900);
      play(el, 'sleep', 3800);
      for (let i = 0; i < 3; i += 1) {
        hooks.fx?.burst(...center(el, true), 'zzz', 1);
        await wait(1100);
      }
    },
    splash(el, a) {
      pauseAI(a, 900);
      play(el, 'hop', 700);
      const [x, y] = center(el);
      hooks.fx?.burst(x, y + 16, 'drop', 14);
      hooks.ripple?.(x, y + 18);
    },
  };

  function greetingPool() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) return GREETINGS.morning;
    if (hour >= 11 && hour < 14) return GREETINGS.noon;
    if (hour >= 14 && hour < 18) return GREETINGS.afternoon;
    if (hour >= 18 && hour < 23) return GREETINGS.evening;
    return GREETINGS.late;
  }

  // 已经有一只动物在说话，就先不插嘴，免得气泡叠在一起。
  function quiet() {
    return document.hidden || Boolean(host.querySelector('.critter-bubble'));
  }

  // 进门问候：随机挑一只动物开口，配一个小动作。
  function greet() {
    if (quiet()) return;
    const agent = agents[Math.floor(Math.random() * agents.length)];
    const pool = greetingPool();
    say(agent.el, pool[Math.floor(Math.random() * pool.length)]);
    pauseAI(agent, 1100);
    play(agent.el, 'hop', 700);
    hooks.fx?.burst(...center(agent.el, true), 'heart', 5);
  }

  // 投喂：指定动物蹦跳摇尾，冒爱心和星星。
  function cheer(kind) {
    const agent = agents.find(entry => entry.kind === kind);
    if (!agent) return false;
    host.querySelectorAll('.critter-bubble').forEach(bubble => bubble.remove());
    pauseAI(agent, 2800);
    setPose(agent, null);
    const pool = CHEERS[kind] ?? CHEER_FALLBACK;
    say(agent.el, pool[Math.floor(Math.random() * pool.length)]);
    play(agent.el, 'wag', 2500);
    hooks.fx?.burst(...center(agent.el, true), 'heart', 10);
    hooks.fx?.burst(...center(agent.el), 'spark', 8);
    return true;
  }

  // 每种动物各自抽签，抽完一轮再洗牌，短时间内不重复同一句。
  const chatterBags = new Map();
  function nextChatter(kind) {
    const pool = CHATTER[kind];
    if (!pool) return null;
    let picked = chatterBags.get(kind);
    if (!picked?.length) {
      picked = pool.map((_, index) => index).sort(() => Math.random() - .5);
      chatterBags.set(kind, picked);
    }
    return pool[picked.pop()];
  }

  function chatter() {
    if (quiet()) return;
    const agent = agents[Math.floor(Math.random() * agents.length)];
    const line = nextChatter(agent.kind);
    if (!line) return;
    say(agent.el, line.text);
    actions[line.act](agent.el, agent);
  }

  function scheduleChatter() {
    setTimeout(() => {
      chatter();
      scheduleChatter();
    }, rand(CHATTER_MIN, CHATTER_MAX) * 1000);
  }
  scheduleChatter();

  PETS.forEach((config, index) => {
    const el = document.createElement('div');
    el.className = `critter pet ${config.kind}`;
    el.style.width = config.width;
    const inner = document.createElement('div');
    inner.className = 'pet-inner';
    const sprite = document.createElement('div');
    sprite.className = 'critter-sprite pet-sprite';
    inner.append(sprite);
    if (config.kind === 'cat') {
      const eyelids = document.createElement('i');
      eyelids.className = 'cat-eyelids';
      eyelids.setAttribute('aria-hidden', 'true');
      sprite.append(eyelids);
    }
    if (config.kind === 'otter') {
      const stone = document.createElement('i');
      stone.className = 'pet-stone';
      stone.setAttribute('aria-hidden', 'true');
      inner.append(stone);
    }
    el.append(inner);
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `和${config.label}说话`);

    const agent = {
      ...config, index, el, inner,
      tx: config.x, ty: config.y,
      mode: 'idle', pose: null,
      timer: rand(1.2, 3.8),
      target: null,
      groundInset: 0,
      lastX: '', lastY: '', lastZ: '', lastF: '',
    };

    const react = () => {
      const line = ENCOUNTERS[config.kind];
      const night = scene.dataset.period === 'night';
      host.querySelectorAll('.critter-bubble').forEach(bubble => bubble.remove());
      say(el, (night && line.night) || line.text);
      actions[line.act](el, agent);
    };
    el.addEventListener('click', react);
    el.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); react(); }
    });
    host.append(el);
    agents.push(agent);
  });

  // 停在枝头的小鸟：受惊会飞走，过一会儿回来
  const perched = makeFlyingCritter('bird perch');
  perchedHost.append(perched);
  let away = false;
  function scare() {
    if (away) return;
    away = true;
    perched.classList.add('is-away');
    setTimeout(() => {
      perched.classList.remove('is-away');
      away = false;
    }, 9000 + Math.random() * 6000);
  }

  // 天上飞过的小鸟
  function flyBird() {
    const box = sceneBox();
    const bird = makeFlyingCritter('bird flying');
    const fromLeft = Math.random() > .5;
    bird.style.top = `${box.height * (.1 + Math.random() * .25)}px`;
    bird.style.left = '0';
    host.append(bird);
    const flip = fromLeft ? 1 : -1;
    const [a, b] = fromLeft ? [-60, box.width + 60] : [box.width + 60, -60];
    bird.animate([
      { transform: `translate(${a}px, 0) scaleX(${flip})` },
      { transform: `translate(${box.width * .5}px, -${box.height * .08}px) scaleX(${flip})` },
      { transform: `translate(${b}px, ${box.height * .04}px) scaleX(${flip})` },
    ], { duration: 9000 + Math.random() * 5000, easing: 'linear' }).onfinish = () => bird.remove();
  }
  // 蝴蝶：白天在草地与树周围漫游
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visitBird = () => {
    if (!document.hidden && !motion.matches && scene.dataset.period !== 'night') flyBird();
  };
  setTimeout(visitBird, 2500);
  setInterval(visitBird, 16000);
  const butterflies = [0, 1, 2].map(index => {
    const el = makeFlyingCritter('butterfly');
    el.style.setProperty('--flap', `${.28 + index * .06}s`);
    host.append(el);
    const box = sceneBox();
    return { el, x: box.width * (.25 + index * .22), y: box.height * (.55 + index * .05), tx: 0, ty: 0, wait: 0, phase: index * 2 };
  });
  function retarget(b) {
    const box = sceneBox();
    b.tx = box.width * (.1 + Math.random() * .8);
    b.ty = box.height * (.42 + Math.random() * .42);
    b.wait = 2 + Math.random() * 3;
  }
  butterflies.forEach(retarget);

  function chaseButterfly(agent) {
    agent.mode = 'chase-butterfly';
    agent.target = butterflies[Math.floor(Math.random() * butterflies.length)];
    agent.timer = rand(4, 6);
    setPose(agent, 'run');
  }

  function headForProp(agent, prop) {
    agent.mode = 'follow-prop';
    agent.target = prop;
    agent.timer = 12;
    setPose(agent, prop === 'stone' ? 'walk' : 'run');
  }

  // ---- 动物自主行为决策 ----
  function pickWalk(agent) {
    const [x0, x1, y0, y1] = agent.area;
    agent.tx = rand(x0, x1);
    agent.ty = rand(y0, y1);
    agent.mode = 'walk';
    agent.timer = rand(2.5, 5.5);
    setPose(agent, agent.kind === 'panda' ? 'waddle' : agent.kind === 'otter' ? 'swim' : 'walk');
  }

  function decide(agent) {
    const night = scene.dataset.period === 'night';
    const roll = Math.random();

    if (agent.kind === 'cat') {
      if (roll < .30) { pickWalk(agent); return; }
      if (roll < .50) { agent.mode = 'pose'; agent.timer = rand(3.0, 4.2); setPose(agent, 'lick'); return; }
      if (roll < .68) { agent.mode = 'pose'; agent.timer = rand(3.0, 4.0); setPose(agent, 'wash'); return; }
      if (roll < .88) {
        agent.mode = 'pose'; agent.timer = rand(2.8, 3.8); setPose(agent, 'roll');
        hooks.fx?.burst(...center(agent.el), 'heart', 3);
        return;
      }
      agent.mode = 'pose'; agent.timer = rand(4, 6); setPose(agent, 'nap'); return;
    }

    if (agent.kind === 'dog') {
      if (roll < .34) { pickWalk(agent); return; }
      if (roll < .49) { headForProp(agent, 'leaves'); return; }
      if (roll < .72 && !night) { chaseButterfly(agent); return; }
      if (roll < .88) {
        agent.mode = 'pose'; agent.timer = rand(2.8, 3.8); setPose(agent, 'roll');
        hooks.fx?.burst(...center(agent.el), 'spark', 4);
        return;
      }
      agent.mode = 'pose'; agent.timer = rand(3.5, 5.0); setPose(agent, 'nap'); return;
    }

    if (agent.kind === 'panda') {
      if (roll < .34) { pickWalk(agent); return; }
      if (roll < .64) {
        agent.mode = 'pose'; agent.timer = rand(2.8, 3.8); setPose(agent, 'roll');
        hooks.fx?.burst(...center(agent.el), 'spark', 4);
        return;
      }
      agent.mode = 'pose'; agent.timer = rand(4.0, 6.0); setPose(agent, 'nap'); return;
    }

    if (agent.kind === 'capybara') {
      if (roll < .20) { pickWalk(agent); return; }
      if (roll < .46 && !night) { headForProp(agent, 'stone'); return; }
      if (roll < .68) { agent.mode = 'pose'; agent.timer = rand(4.5, 7.0); setPose(agent, 'nap'); return; }
      agent.mode = 'idle'; agent.timer = rand(3.0, 5.0); setPose(agent, null); return;
    }

    if (agent.kind === 'otter') {
      if (roll < .52) { pickWalk(agent); return; }
      if (roll < .84) {
        agent.mode = 'pose'; agent.timer = rand(3.0, 4.0); setPose(agent, 'roll');
        hooks.ripple?.(...center(agent.el));
        return;
      }
      agent.mode = 'pose'; agent.timer = rand(3.5, 5.0); setPose(agent, 'nap'); return;
    }
  }

  function moveToward(agent, tx, ty, speed, dt) {
    const dx = tx - agent.x;
    const dy = ty - agent.y;
    const dist = Math.hypot(dx, dy);
    if (dist < .8) return true;
    const stepDist = Math.min(dist, speed * dt);
    agent.x += (dx / dist) * stepDist;
    agent.y += (dy / dist) * stepDist;
    if (Math.abs(dx) > .35) {
      agent.facing = dx >= 0 ? 1 : -1;
    }
    return false;
  }

  function renderPet(agent) {
    const lx = `${agent.x.toFixed(2)}%`;
    const ly = `${agent.y.toFixed(2)}%`;
    const lz = String(depthIndex(agent.y + agent.groundInset) + agent.index + 2);
    const lf = String(agent.facing);
    if (lx !== agent.lastX) { agent.el.style.left = lx; agent.lastX = lx; }
    if (ly !== agent.lastY) { agent.el.style.bottom = ly; agent.lastY = ly; }
    if (lz !== agent.lastZ) { agent.el.style.zIndex = lz; agent.lastZ = lz; }
    if (lf !== agent.lastF) { agent.el.style.setProperty('--facing', lf); agent.lastF = lf; }
  }
  function measureDepth() {
    const ground = host.getBoundingClientRect();
    if (!ground.height) return;
    const tree = stage.getBoundingClientRect();
    const rootY = tree.top + tree.height * treeBase;
    treeDepth = depthIndex((ground.bottom - rootY) / ground.height * 100);
    stage.parentElement.style.setProperty('--tree-depth', treeDepth);
    for (const agent of agents) {
      agent.groundInset = agent.el.offsetHeight * ATLAS_BASE_INSET / ground.height * 100;
      renderPet(agent);
    }
  }
  measureDepth();
  const depthObserver = new ResizeObserver(measureDepth);
  depthObserver.observe(host);
  depthObserver.observe(stage);
  agents.forEach(agent => depthObserver.observe(agent.el));

  let last = performance.now();
  let motionFrame;
  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const box = sceneBox();
    const night = Number.parseFloat(scene.style.getPropertyValue('--night')) || 0;

    for (const b of butterflies) {
      b.wait -= dt;
      if (b.wait <= 0) retarget(b);
      b.phase += dt * 3;
      b.x += (b.tx - b.x) * dt * .5 + Math.cos(b.phase * 1.3) * 18 * dt;
      b.y += (b.ty - b.y) * dt * .5 + Math.sin(b.phase) * 22 * dt;
      b.el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${Math.sin(b.phase) * 12}deg)`;
      b.el.style.opacity = String(Math.max(0, 1 - night * 1.3));
    }

    for (const a of agents) {
      a.timer -= dt;
      if (a.mode === 'busy') {
        if (a.timer <= 0) { a.mode = 'idle'; a.timer = rand(.8, 2); }
        continue;
      }
      if (a.mode === 'walk') {
        const speed = a.kind === 'capybara' ? 3.2 : a.kind === 'panda' ? 4.2 : a.kind === 'otter' ? 7 : 6.2;
        if (moveToward(a, a.tx, a.ty, speed, dt) || a.timer <= 0) {
          a.mode = 'idle'; a.timer = rand(1.5, 3.5); setPose(a, null);
        }
      } else if (a.mode === 'follow-prop') {
        const stone = a.target === 'stone';
        if (moveToward(a, stone ? 71 : 24, (stone ? 10.8 : 3) - a.groundInset, stone ? 8 : 14, dt)) {
          a.mode = 'pose';
          a.timer = stone ? 7 : 2.5;
          setPose(a, stone ? 'nap' : 'roll');
          a.el.classList.add(stone ? 'is-on-stone' : 'is-in-leaves');
          if (!stone) hooks.leaves?.burstAt(...center(a.el));
        } else if (a.timer <= 0) {
          pickWalk(a);
        }
      } else if (a.mode === 'chase-butterfly' && a.target && box.width > 0) {
        const b = a.target;
        const bx = Math.max(8, Math.min(92, (b.x / box.width) * 100));
        const by = Math.max(2, Math.min(16, ((box.height - b.y) / box.height) * 100));
        const reached = moveToward(a, bx, by, 14, dt);
        if (reached) {
          play(a.el, 'hop', 600);
          retarget(b);
          a.timer = Math.min(a.timer, 1.2);
        }
        if (a.timer <= 0) { a.mode = 'idle'; a.timer = rand(2, 3.5); setPose(a, null); }
      } else if (a.timer <= 0) {
        decide(a);
      }
      renderPet(a);
    }

    motionFrame = requestAnimationFrame(step);
  }
  function updateMotion() {
    cancelAnimationFrame(motionFrame);
    if (motion.matches) {
      butterflies.forEach(b => { b.el.style.transform = `translate(${b.x}px, ${b.y}px)`; });
    } else {
      last = performance.now();
      motionFrame = requestAnimationFrame(step);
    }
  }
  motion.addEventListener('change', updateMotion);
  updateMotion();

  return { scare, greet, cheer, isBehindTree: pet => Number(pet.style.zIndex) < treeDepth };
}
