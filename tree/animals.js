import { groundDistance, groundScale } from './ground-depth.js?v=1.1.0';
import { ANIMAL_COPY, GROWTH_COPY } from './garden-copy.mjs?v=1.10.0';
import { bondStage } from './growth-rules.mjs?v=1.1.0';
import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';
import { isRainyWeather } from './season-schedule.mjs?v=1.2.0';

// 碎碎念的间隔：8–20 秒，随机，热闹一点但不至于刷屏。
const CHATTER_MIN = 8;
const CHATTER_MAX = 20;

// 伙伴活动在两侧围栏之间的中央草坪，水獭在银杏树右后方的河水里游泳。
const PETS = [
  { kind: 'dog', x: 44, y: 26, facing: 1, width: 'clamp(4.4rem, 9.2cqw, 7.6rem)', area: [34, 66, 12, 38] },
  { kind: 'panda', x: 51, y: 35, facing: -1, width: 'clamp(4.6rem, 9.5cqw, 7.8rem)', area: [34, 66, 18, 40] },
  { kind: 'cat', x: 50, y: 12, facing: -1, width: 'clamp(4.2rem, 8.5cqw, 7.0rem)', area: [34, 66, 10, 34] },
  { kind: 'capybara', x: 63, y: 40, facing: -1, width: 'clamp(4.6rem, 9.4cqw, 7.8rem)', area: [34, 66, 22, 41] },
  { kind: 'otter', x: 57, y: 57.5, facing: -1, width: 'clamp(3.6rem, 6.8cqw, 5.6rem)', area: [35, 65, 56, 59.5] },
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

export function createCritters(scene, host, stage, perchedHost, hooks = {}) {
  const sceneBox = () => scene.getBoundingClientRect();
  const agents = [];
  let swing, den, toy;
  let walkerX = 0;
  // 动物定位换算成像素偏移，需要知道 .critters 的实际尺寸；尺寸变化时在 measureDepth 里更新。
  const pixelRatio = Math.min(3, window.devicePixelRatio || 1);
  let hostWidth = 1;
  let hostHeight = 1;
  let hostBottom = 0;
  const { groundDepth } = hooks;
  const stone = host.querySelector('.basking-stone');
  const leafPile = host.querySelector('.leaf-pile');
  let fields = [];
  let leafX = 37.5, leafY = 37;
  let stoneX = 63.5, stoneY = 37;

  // 两侧围栏从河面一直延伸到前景，所有伙伴都在中间这段活动。
  function lawnX(agent, x) {
    return Math.max(agent.left, Math.min(agent.right, x));
  }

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
      if (motion.matches || !butterfliesOut) {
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
    fairy(el, a) {
      pauseAI(a, 2600);
      play(el, 'blush', 2400);
      hooks.fx?.burst(...center(el, true), 'star', 14, '#ffd24a');
      hooks.fx?.burst(...center(el), 'heart', 8);
    },
    flee() {
      for (const a of agents) {
        setPose(a, null);
        a.tx = a.x < 50 ? a.right : a.left;
        a.ty = rand(a.area[2], a.area[3]);
        a.mode = 'run';
        a.timer = 2.5;
        setPose(a, 'run');
        play(a.el, 'hop', 700);
      }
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
    if (hour >= 5 && hour < 11) return ANIMAL_COPY.greetings.morning;
    if (hour >= 11 && hour < 14) return ANIMAL_COPY.greetings.noon;
    if (hour >= 14 && hour < 18) return ANIMAL_COPY.greetings.afternoon;
    if (hour >= 18 && hour < 23) return ANIMAL_COPY.greetings.evening;
    return ANIMAL_COPY.greetings.late;
  }

  // 已经有一只动物在说话，就先不插嘴，免得气泡叠在一起。
  function quiet() {
    return document.hidden || Boolean(host.querySelector('.critter-bubble'));
  }

  const praiseQueue = [];
  let praising = false;
  function playNextPraise() {
    const next = praiseQueue.shift();
    if (!next) {
      praising = false;
      return;
    }
    praising = true;
    host.querySelector('.critter-bubble')?.remove();
    const agent = agents.find(entry => entry.kind === next.kind);
    say(agent.el, next.text);
    actions.blush(agent.el, agent);
    setTimeout(playNextPraise, 3100);
  }

  function praise() {
    praiseQueue.push(...ANIMAL_COPY.praise);
    if (!praising) playNextPraise();
  }

  // 进门问候：随机挑一只动物开口，配一个小动作。
  function greet() {
    if (quiet()) return;
    const friends = agents.filter(a => a.bond >= 1);
    const group = friends.length ? friends : agents;
    const agent = group[Math.floor(Math.random() * group.length)];
    const pool = greetingPool();
    say(agent.el, agent.bond ? GROWTH_COPY.pets[agent.kind].hello : pool[Math.floor(Math.random() * pool.length)]);
    if (agent.mode !== 'shade') pauseAI(agent, 1100);
    play(agent.el, 'hop', 700);
    hooks.fx?.burst(...center(agent.el, true), 'heart', 5);
  }

  function companion(kind, activity) {
    const agent = agents.find(a => a.kind === kind);
    const pet = GROWTH_COPY.pets[kind];
    if (!agent) return;
    host.querySelectorAll('.critter-bubble').forEach(bubble => bubble.remove());
    say(agent.el, pet.reply);
    if (activity === 'trick' && agent.bond >= 3) {
      if (pet.pose === 'splash') actions.splash(agent.el, agent);
      else {
        pauseAI(agent, 3200);
        setPose(agent, pet.pose);
      }
      hooks.fx?.burst(...center(agent.el), 'star', 12, '#ffdc72');
    } else if (activity === 'pat') actions.blush(agent.el, agent);
    else if (pet.act === 'wag') {
      pauseAI(agent, 2100);
      play(agent.el, 'wag', 2100);
    } else actions[pet.act](agent.el, agent);
    hooks.fx?.burst(...center(agent.el, true), 'heart', 6);
    return agent.el;
  }

  // 投喂：指定动物蹦跳摇尾，冒爱心和星星。
  function cheer(kind) {
    const agent = agents.find(entry => entry.kind === kind);
    if (!agent) return false;
    host.querySelectorAll('.critter-bubble').forEach(bubble => bubble.remove());
    pauseAI(agent, 2800);
    setPose(agent, null);
    const pool = ANIMAL_COPY.cheers[kind] ?? ANIMAL_COPY.cheerFallback;
    say(agent.el, pool[Math.floor(Math.random() * pool.length)]);
    play(agent.el, 'wag', 2500);
    hooks.fx?.burst(...center(agent.el, true), 'heart', 10);
    hooks.fx?.burst(...center(agent.el), 'spark', 8);
    return true;
  }

  // 每种动物各自抽签，抽完一轮再洗牌，短时间内不重复同一句。
  const chatterBags = new Map();
  function nextChatter(kind) {
    const pool = ANIMAL_COPY.chatter[kind];
    if (!pool) return null;
    let picked = chatterBags.get(kind);
    if (!picked?.length) {
      picked = pool.map((_, index) => index).sort(() => Math.random() - .5);
      chatterBags.set(kind, picked);
    }
    return pool[picked.pop()];
  }

  function chatter() {
    if (praising || quiet()) return;
    const agent = agents[Math.floor(Math.random() * agents.length)];
    if (agent.el.classList.contains('is-greeting')) return;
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
    el.dataset.pet = config.kind;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `和${GROWTH_COPY.pets[config.kind].name}说话，长按或按向下键查看亲密度`);

    const agent = {
      ...config, index, el, inner, bond: 0,
      tx: config.x, ty: config.y, left: config.area[0], right: config.area[1],
      mode: 'idle', pose: null,
      timer: rand(1.2, 3.8),
      target: null,
      groundInset: 0,
      lastXY: '', lastScale: '', lastF: '',
    };

    const react = () => {
      if (agent.bond && Math.random() < .5) companion(agent.kind, 'pat');
      else {
        const line = ANIMAL_COPY.lines[Math.floor(Math.random() * ANIMAL_COPY.lines.length)];
        host.querySelectorAll('.critter-bubble').forEach(bubble => bubble.remove());
        say(el, line.text);
        actions[line.act](el, agent);
      }
      hooks.onPet?.(agent.kind);
    };
    el.addEventListener('click', react);
    el.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); hooks.onPetDetails?.(agent.kind); }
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
    bird.style.top = `${box.height * (.08 + Math.random() * .16)}px`;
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
    if (!isPaused() && !motion.matches && scene.dataset.period !== 'night' && scene.dataset.weather !== 'storm') flyBird();
  };
  setTimeout(visitBird, 2500);
  setInterval(visitBird, 16000);
  const initialBox = sceneBox();
  const butterflies = [0, 1, 2].map(index => {
    const el = makeFlyingCritter('butterfly');
    el.style.setProperty('--flap', `${.28 + index * .06}s`);
    host.append(el);
    return { el, x: initialBox.width * (.25 + index * .22), y: initialBox.height * (.55 + index * .05), tx: 0, ty: 0, wait: 0, phase: index * 2 };
  });
  const flowers = (hooks.verge ?? []).filter(root => root.kind === 'blooms' && root.y < .91);
  let butterfliesOut;
  function shelterButterflies() {
    const { weather, period } = scene.dataset;
    butterfliesOut = period !== 'night' && !scene.hasAttribute('data-snow')
      && weather !== 'snow' && !isRainyWeather(weather);
    for (const b of butterflies) b.el.hidden = !butterfliesOut;
  }
  new MutationObserver(shelterButterflies).observe(scene, {
    attributes: true, attributeFilter: ['data-weather', 'data-snow', 'data-period'],
  });
  shelterButterflies();

  function retarget(b) {
    // 飞一段再寻一簇花，悬停时收小振幅，保留沿途偶尔追蝶的机会。
    const flower = !b.hover && flowers[Math.floor(Math.random() * flowers.length)];
    b.hover = Boolean(flower);
    b.tx = flower ? hostWidth * flower.x - 10 : hostWidth * rand(.1, .9);
    b.ty = flower ? hostHeight * flower.y - 22 * flower.scale - 12 : hostHeight * rand(.42, .84);
    b.wait = flower ? rand(5, 8) : rand(2, 5);
  }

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

  // 水獭能游到对岸，其余伙伴在近岸的草地上歇脚。只在启程时量一次岸线。
  function visitShade(agent) {
    if (!swing) return;
    agent.home = false;
    const water = agent.kind === 'otter';
    agent.tx = lawnX(agent, water ? 36 : 40);
    agent.ty = water ? 57.5 : 41;
    agent.mode = 'shade';
    agent.timer = 10;
    setPose(agent, water ? 'swim' : 'walk');
    if (motion.matches) {
      agent.x = agent.tx;
      agent.y = agent.ty;
      restInShade(agent);
      renderPet(agent);
    }
  }

  function restInShade(agent) {
    agent.mode = 'pose';
    agent.timer = 7;
    agent.facing = agent.kind === 'otter' ? 1 : -1;
    setPose(agent, 'nap');
    if (!quiet() && !isPaused()) say(agent.el, agent.home ? GROWTH_COPY.home : GROWTH_COPY.shade);
  }

  function gather() {
    if (!swing) return;
    visitShade(agents.find(a => a.kind === 'otter'));
    const others = agents.filter(a => a.kind !== 'otter');
    visitShade(others[Math.floor(Math.random() * others.length)]);
  }

  function setGrowth(growth, seat) {
    for (const agent of agents) {
      agent.bond = bondStage(growth.bonds[agent.kind]);
      agent.el.classList.toggle('is-best-friend', agent.bond === 5);
    }
    const previous = swing;
    swing = growth.swing.built && !growth.hidden.includes('swing') ? seat : null;
    if (swing && !previous) gather();
    const next = scene.querySelector('.yard-den');
    if (den !== next) {
      den = next;
      if (den) visitDen();
    }
    if (growth.hidden.includes('toy')) finishFetch();
  }

  function visitDen() {
    if (!den) return;
    const a = agents.find(a => a.kind === 'otter');
    const house = den.getBoundingClientRect();
    a.tx = (house.left + house.width / 2 - host.getBoundingClientRect().left) / hostWidth * 100;
    a.ty = depthPercentAt(house.bottom) - a.groundInset;
    a.mode = 'shade';
    a.timer = 10;
    a.home = true;
    setPose(a, 'swim');
    if (motion.matches) {
      a.x = a.tx;
      a.y = a.ty;
      restInShade(a);
      renderPet(a);
    }
  }

  function finishFetch() {
    if (!toy) return;
    toy.node.remove();
    const dog = toy.dog;
    toy = null;
    if (dog.mode === 'fetch') pauseAI(dog, 600);
  }

  function leadToTreasure() {
    const dog = agents.find(a => a.kind === 'dog');
    finishFetch();
    if (motion.matches) {
      cheer('dog');
    } else {
      dog.tx = dog.x > 48 ? dog.x - 18 : dog.x + 18;
      dog.ty = 20;
      dog.mode = 'lead';
      setPose(dog, 'run');
    }
    return dog.el;
  }

  function placeToy() {
    if (!toy || toy.returning) return;
    const { dog, target, node } = toy;
    const x = target === 'stone' ? stoneX : target === 'leaves' ? leafX : 50;
    dog.tx = lawnX(dog, x);
    dog.ty = 17 - dog.groundInset;
    node.style.left = dog.tx + '%';
  }

  function fetchToy(target, bone) {
    finishFetch();
    const dog = agents.find(a => a.kind === 'dog');
    if (motion.matches) return cheer('dog');
    const node = document.createElement('span');
    node.className = 'garden-prop yard-bone';
    node.style.bottom = '17%';
    node.append(bone);
    host.append(node);
    toy = { node, dog, target, x: dog.x, y: dog.y, returning: false };
    dog.mode = 'fetch';
    placeToy();
    setPose(dog, 'run');
  }

  // ---- 动物自主行为决策 ----
  function pickWalk(agent) {
    agent.ty = rand(agent.area[2], agent.area[3]);
    agent.tx = rand(agent.left, agent.right);
    agent.mode = 'walk';
    agent.timer = rand(2.5, 5.5);
    setPose(agent, agent.kind === 'panda' ? 'waddle' : agent.kind === 'otter' ? 'swim' : 'walk');
  }

  function decide(agent) {
    const night = scene.dataset.period === 'night';
    if (den && agent.kind === 'otter' && Math.random() < .22) return visitDen();
    if (swing && Math.random() < .07 && !agents.some(a => a.mode === 'shade')) return visitShade(agent);
    if (agent.bond >= 2 && walkerX && Math.abs(agent.x - walkerX) < 35
        && !agents.some(a => a.mode === 'follow-shasha')) {
      agent.mode = 'follow-shasha';
      agent.timer = 7;
      setPose(agent, agent.kind === 'otter' ? 'swim' : 'walk');
      return;
    }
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
      if (roll < .72 && butterfliesOut) { chaseButterfly(agent); return; }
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
    tx = lawnX(agent, tx);
    const dx = tx - agent.x;
    const dy = ty - agent.y;
    const dist = groundDistance(dx, dy);
    if (dist < .8) {
      agent.x = tx;
      agent.y = ty;
      return true;
    }
    const stepDist = Math.min(dist, speed * groundScale(agent.y + agent.groundInset) * dt);
    agent.x += (dx / dist) * stepDist;
    agent.y += (dy / dist) * stepDist;
    if (Math.abs(dx) > .35) {
      agent.facing = dx >= 0 ? 1 : -1;
    }
    return false;
  }

  function renderPet(agent) {
    agent.x = lawnX(agent, agent.x);
    const footDepth = agent.y + agent.groundInset;
    const scale = groundScale(footDepth);
    const ls = scale.toFixed(3);
    const lf = String(agent.facing);
    // 按设备像素取整，慢走时也能在高密度屏上平滑移动。
    const px = Math.round(agent.x * hostWidth * pixelRatio / 100) / pixelRatio;
    const py = Math.round(agent.y * hostHeight * pixelRatio / 100) / pixelRatio;
    const lx = `${px},${py}`;
    if (lx !== agent.lastXY) {
      agent.el.style.translate = `calc(-50% + ${px}px) ${-py}px`;
      agent.lastXY = lx;
    }
    // 用实际平移量和缩放后的脚底留白，避免每帧重新读取五只动物的布局。
    const inset = agent.groundInset * hostHeight / 100 * scale;
    groundDepth.place(agent.el, hostBottom - py - inset, agent.index + 1,
      agent.el.classList.contains('is-on-stone') ? stone : null);
    if (ls !== agent.lastScale) { agent.el.style.setProperty('--depth-scale', ls); agent.lastScale = ls; }
    if (lf !== agent.lastF) { agent.el.style.setProperty('--facing', lf); agent.lastF = lf; }
    // 靠近银杏树根 (49%, 44%) 时写入柔和提亮系数，变化足够大才写 DOM。
    const glow = Math.max(0, 1 - Math.hypot((agent.x - 49) / 18, (agent.y - 44) / 16));
    if (Math.abs(glow - (agent.lastGlow ?? -1)) >= .04) {
      agent.lastGlow = glow;
      agent.el.style.setProperty('--tree-glow', glow.toFixed(2));
    }
  }

  function depthPercentAt(sceneY) {
    const ground = host.getBoundingClientRect();
    if (!ground.height) return 0;
    return (ground.bottom - sceneY) / ground.height * 100;
  }
  function measureDepth() {
    const ground = host.getBoundingClientRect();
    if (!ground.height || !ground.width) return;
    hostWidth = ground.width;
    hostHeight = ground.height;
    hostBottom = ground.bottom - stage.parentElement.getBoundingClientRect().top;
    // 用同一次布局读数换算成宠物层的百分比。横向滑动会一起平移，不需要监听滚动或逐帧测量。
    const [farm, ranch] = fields.map(node => node.getBoundingClientRect());
    const left = farm?.width ? farm.right - ground.left : 0;
    const right = ranch?.width ? ranch.left - ground.left : hostWidth;
    if (leafPile?.offsetWidth) {
      leafX = leafPile.offsetLeft / hostWidth * 100;
      const pile = leafPile.getBoundingClientRect();
      leafY = depthPercentAt(pile.top + pile.height * .61);
    }
    if (stone?.offsetWidth) {
      stoneX = stone.offsetLeft / hostWidth * 100;
      const rock = stone.getBoundingClientRect();
      stoneY = depthPercentAt(rock.top + rock.height * .48);
    }
    for (const agent of agents) {
      const gap = agent.el.offsetWidth / 2 + 4;
      // 握手动画保存的是旧布局下的像素偏移，围栏重排时统一清理并回到当前安全落点。
      agent.clearPaw?.();
      agent.left = Math.max(agent.area[0], (left + gap) / hostWidth * 100);
      agent.right = Math.min(agent.area[1], (right - gap) / hostWidth * 100);
      agent.groundInset = agent.el.offsetHeight * ATLAS_BASE_INSET / ground.height * 100;
    }
    placeToy();
    for (const agent of agents) renderPet(agent);
  }
  measureDepth();
  const depthObserver = new ResizeObserver(measureDepth);
  depthObserver.observe(host);
  depthObserver.observe(stage.parentElement);
  agents.forEach(agent => depthObserver.observe(agent.el));

  function setFields(nodes) {
    fields.forEach(node => depthObserver.unobserve(node));
    fields = nodes;
    fields.forEach(node => depthObserver.observe(node));
    measureDepth();
  }

  const frames = createFrameClock(60);
  let motionFrame = 0;
  let lastOpacity = -1;
  function step(now) {
    motionFrame = requestAnimationFrame(step);
    const elapsed = frames.tick(now);
    if (elapsed === null) return;
    const dt = Math.min(.08, elapsed);
    const night = Number.parseFloat(scene.style.getPropertyValue('--night')) || 0;
    const butterflyOpacity = Math.max(0, 1 - night * 1.3);

    if (butterflyOpacity !== lastOpacity) {
      lastOpacity = butterflyOpacity;
      for (const b of butterflies) b.el.style.opacity = String(butterflyOpacity);
    }
    if (butterfliesOut && butterflyOpacity > 0) {
      for (const b of butterflies) {
        b.wait -= dt;
        if (b.wait <= 0) retarget(b);
        b.phase += dt * 3;
        const hover = b.hover && b.wait < 3;
        const approach = Math.min(hover ? 1.4 : .78, 136 / Math.max(1, Math.hypot(b.tx - b.x, b.ty - b.y)));
        b.x += ((b.tx - b.x) * approach + Math.cos(b.phase * 1.3) * (hover ? 6 : 18)) * dt;
        b.y += ((b.ty - b.y) * approach + Math.sin(b.phase) * (hover ? 8 : 22)) * dt;
        b.el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${Math.sin(b.phase) * 12}deg)`;
      }
    }

    for (const a of agents) {
      if (a.eaten) continue;
      a.timer -= dt;
      if (toy?.dog === a && a.mode !== 'fetch') finishFetch();
      // 原地动作由精灵动画播放。场地尺寸变化会由 measureDepth 单独重排。
      if (a.timer > 0 && (a.mode === 'idle' || a.mode === 'pose')) continue;
      if (a.mode === 'busy') {
        if (a.timer <= 0) { a.mode = 'idle'; a.timer = rand(.8, 2); }
        continue;
      }
      if (a.mode === 'approach-paw') {
        if (moveToward(a, a.tx, a.ty, 13, dt) || a.timer <= 0) {
          a.onPawArrived?.();
        }
      } else if (a.mode === 'lead') {
        if (moveToward(a, a.tx, a.ty, 16, dt)) {
          cheer('dog');
          hooks.leaves?.burstAt(...center(a.el));
          say(a.el, GROWTH_COPY.found);
        }
      } else if (a.mode === 'fetch' && toy) {
        if (moveToward(a, a.tx, a.ty, 29, dt)) {
          if (toy.returning) {
            finishFetch();
            cheer('dog');
          } else {
            toy.returning = true;
            toy.node.className = 'yard-carry';
            toy.node.removeAttribute('style');
            a.inner.append(toy.node);
            a.tx = toy.x;
            a.ty = toy.y;
          }
        }
      } else if (a.mode === 'shade') {
        if (moveToward(a, a.tx, a.ty, 15, dt) || a.timer <= 0) restInShade(a);
      } else if (a.mode === 'follow-shasha') {
        const near = Math.abs(lawnX(a, walkerX) - a.x) < 6;
        if (!walkerX || a.timer <= 0) { a.mode = 'idle'; a.timer = 2; setPose(a, null); }
        else if (!near) moveToward(a, walkerX, a.kind === 'otter' ? 57.5 : 27, 9, dt);
      } else if (a.mode === 'walk' || a.mode === 'run') {
        const speed = a.mode === 'run' ? 22 : a.kind === 'capybara' ? 3.2 : a.kind === 'panda' ? 4.2 : a.kind === 'otter' ? 7 : 6.2;
        if (moveToward(a, a.tx, a.ty, speed, dt) || a.timer <= 0) {
          a.mode = 'idle'; a.timer = rand(1.5, 3.5); setPose(a, null);
        }
      } else if (a.mode === 'follow-prop') {
        const stone = a.target === 'stone';
        if (moveToward(a, stone ? stoneX : leafX, (stone ? stoneY : leafY) - a.groundInset, stone ? 8 : 14, dt)) {
          a.mode = 'pose';
          a.timer = stone ? 7 : 2.5;
          setPose(a, stone ? 'nap' : 'roll');
          a.el.classList.add(stone ? 'is-on-stone' : 'is-in-leaves');
          if (!stone) hooks.leaves?.burstAt(...center(a.el));
        } else if (a.timer <= 0) {
          pickWalk(a);
        }
      } else if (a.mode === 'chase-butterfly' && a.target && hostWidth > 1) {
        if (!butterfliesOut) { pickWalk(a); continue; }
        const b = a.target;
        const bx = Math.max(8, Math.min(92, (b.x / hostWidth) * 100));
        const by = Math.max(a.area[2], Math.min(a.area[3], ((hostHeight - b.y) / hostHeight) * 100));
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
  }
  function updateMotion() {
    cancelAnimationFrame(motionFrame);
    motionFrame = 0;
    frames.reset();
    if (isPaused()) return;
    if (motion.matches) {
      butterflies.forEach(b => { b.el.style.transform = `translate(${b.x}px, ${b.y}px)`; });
    } else {
      motionFrame = requestAnimationFrame(step);
    }
  }
  document.addEventListener('visibilitychange', updateMotion);
  document.addEventListener('garden:pause', updateMotion);
  motion.addEventListener('change', updateMotion);
  updateMotion();

  function dress(equipped) {
    for (const pet of agents) {
      if (pet.kind !== 'dog' && pet.kind !== 'cat') continue;
      const outfit = equipped[pet.kind];
      if (outfit === `${pet.kind}-suit` || outfit === `${pet.kind}-hanfu`) pet.el.dataset.skin = outfit;
      else delete pet.el.dataset.skin;
    }
  }

  let pawSheet;
  function preparePaws() {
    if (!pawSheet) {
      const image = new Image();
      image.src = new URL('./pet-skins/paws.webp?v=1', import.meta.url).href;
      pawSheet = image.decode().then(() => true, () => { pawSheet = null; return false; });
    }
    return pawSheet;
  }

  function offerPaw(agent, direction, walker, sprite) {
    const { el } = agent;
    // 清掉旧的握手状态，避免连续触发导致定时器或姿态重叠。
    agent.clearPaw?.();
    const pet = el.getBoundingClientRect();
    const girl = sprite.getBoundingClientRect();
    // 两张图都按右朝向制作。算出沙沙手心对应的真实草坪坐标（限制在动物活动区内），
    // 全程走 step() + moveToward 迈腿走过去，不使用 transform 平移制造漂移感。
    const palmX = girl.left + girl.width * (.5 + direction * .31);
    const pawX = pet.left + pet.width * (.5 - direction * .30);
    const targetX = lawnX(agent, agent.x + (palmX - pawX) / hostWidth * 100);
    const girlFootY = girl.top + girl.height * .91;
    const rawTargetY = depthPercentAt(girlFootY) - agent.groundInset;
    const targetY = Math.max(agent.area[2], Math.min(agent.area[3], rawTargetY));
    const walkPose = agent.kind === 'panda' ? 'waddle' : 'walk';
    let done = false;
    let arrived = false;
    let lowerTimer;

    const arrive = () => {
      if (done || arrived) return;
      arrived = true;
      agent.onPawArrived = null;
      setPose(agent, null);
      agent.facing = -direction;
      agent.mode = 'busy';
      agent.timer = 4.5;
      renderPet(agent);
      el.classList.add('is-giving-paw');
      hooks.fx?.burst(...center(el, true), 'heart', 4);
      lowerTimer = setTimeout(() => {
        if (!done) el.classList.remove('is-giving-paw');
      }, 2200);
    };

    const clear = () => {
      if (done) return;
      done = true;
      clearTimeout(lowerTimer);
      agent.onPawArrived = null;
      agent.clearPaw = null;
      el.classList.remove('is-greeting', 'is-giving-paw');
      el.style.removeProperty('--paw-depth');
      if (agent.mode === 'approach-paw' || agent.mode === 'busy') {
        setPose(agent, null);
        agent.mode = 'idle';
        agent.tx = agent.x;
        agent.ty = agent.y;
        agent.timer = rand(1.6, 2.8);
      }
      renderPet(agent);
    };

    agent.clearPaw = clear;
    el.style.setProperty('--paw-depth', Number(walker.style.zIndex) + 1);
    el.classList.add('is-greeting');

    if (Math.hypot(targetX - agent.x, targetY - agent.y) < .8) {
      arrive();
    } else {
      agent.mode = 'approach-paw';
      agent.tx = targetX;
      agent.ty = targetY;
      agent.timer = 1.6;
      agent.onPawArrived = arrive;
      setPose(agent, walkPose);
    }
    return clear;
  }

  function petNear(walkerRect) {
    if (!walkerRect?.width || !walkerRect.height) return null;
    const walkerX = walkerRect.left + walkerRect.width / 2;
    // 用渲染后的尺寸判断接触，透视缩放后仍以脚下的位置为准。
    const candidates = agents.filter(agent => !agent.eaten && agent.kind !== 'otter' && agent.mode !== 'busy')
      .map(agent => {
        const rect = agent.el.getBoundingClientRect();
        return { agent, rect, dx: (rect.left + rect.width / 2) - walkerX };
      })
      .filter(({ rect, dx }) => rect.width && rect.height
        && Math.abs(dx) <= (walkerRect.width + rect.width) * .45
        && walkerRect.bottom >= rect.top && walkerRect.top <= rect.bottom
        && Math.abs(walkerRect.bottom - rect.bottom) <= walkerRect.height * .38)
      .sort((a, b) => Math.abs(a.dx) - Math.abs(b.dx));
    const nearby = candidates[0];
    if (!nearby) return null;
    const direction = nearby.dx < 0 ? -1 : 1;
    return { id: nearby.agent.kind, direction,
      offerPaw: (walker, sprite) => offerPaw(nearby.agent, direction, walker, sprite) };
  }

  function setEatenPets(list = []) {
    const eaten = new Set(list);
    for (const a of agents) {
      a.eaten = eaten.has(a.kind);
      a.el.hidden = a.eaten;
    }
  }

  return { scare, greet, cheer, praise, dress, petNear, preparePaws, setGrowth, setFields, setEatenPets, gather, companion, visitDen, fetchToy, leadToTreasure,
    followWalker: x => { walkerX = x; },
    isBehindTree: pet => Number(pet.style.zIndex) < Number(stage.style.zIndex) };
}
