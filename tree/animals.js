// 小动物：小鸟、蝴蝶（SVG）+ 毛绒小狗、小猫、熊猫、卡皮巴拉、水獭（10帧手绘 Sprite Atlas + 真实自主行为）
import { buildAtlases } from './atlas.js';

const art = {
  bird: `<svg viewBox="0 0 34 24" aria-hidden="true">
    <path class="wing" d="M15 11C11 3 5 3 2 5c4 1 6 4 9 8Z" fill="#5e7f95"/>
    <ellipse cx="17" cy="13" rx="9" ry="5.5" fill="#6f95ae"/>
    <circle cx="25" cy="10" r="4.2" fill="#6f95ae"/>
    <path d="M28.6 9.4l4.4 1.4-4.4 1.6Z" fill="#e9a93b"/>
    <circle cx="26" cy="9.4" r=".9" fill="#1f2a24"/>
    <path d="M9 14L1 19l9-1.5Z" fill="#5e7f95"/>
    <ellipse cx="18" cy="15" rx="5" ry="2.6" fill="#f2ead8"/>
  </svg>`,
  butterfly: `<svg viewBox="0 0 24 20" aria-hidden="true">
    <g class="wings">
      <path d="M12 10C8 1 1 1 1 6s5 7 11 4Z" fill="#f2a65a"/>
      <path d="M12 10C16 1 23 1 23 6s-5 7-11 4Z" fill="#f2a65a"/>
      <path d="M12 10C6 12 4 18 8 18s4-4 4-8Z" fill="#e4813c"/>
      <path d="M12 10c6 2 8 8 4 8s-4-4-4-8Z" fill="#e4813c"/>
    </g>
    <rect x="11.2" y="5" width="1.6" height="11" rx=".8" fill="#4a3a2c"/>
  </svg>`,
};

const LINES = [
  { text: '沙沙，来一起玩呀', act: 'play' },
  { text: '沙沙，今天心情好吗', act: 'tilt' },
  { text: '沙沙，记得起来站一站嗷', act: 'stand' },
  { text: '沙沙，不要吃我', act: 'tremble' },
  { text: '沙沙，你真好看', act: 'blush' },
  { text: '看沙沙仙女来了', act: 'fairy' },
  { text: '沙沙来啦，大家快跑呀', act: 'flee' },
  { text: '沙沙，给你一片金叶子', act: 'gift' },
  { text: '沙沙，陪我睡一会儿吧', act: 'sleep' },
  { text: '沙沙，去河边玩水吧', act: 'splash' },
];

const PETS = [
  { kind: 'dog', label: '小狗', x: 14, y: 6, facing: 1, width: 'clamp(5.2rem, 12vw, 8.0rem)', area: [6, 92, 2, 16] },
  { kind: 'panda', label: '熊猫', x: 27, y: 3, facing: 1, width: 'clamp(5.2rem, 12vw, 7.8rem)', area: [10, 88, 2, 13] },
  { kind: 'cat', label: '小猫', x: 82, y: 6, facing: -1, width: 'clamp(4.8rem, 11vw, 7.4rem)', area: [8, 94, 2, 16] },
  { kind: 'capybara', label: '卡皮巴拉', x: 68, y: 14, facing: -1, width: 'clamp(5.4rem, 12.5vw, 8.4rem)', area: [14, 88, 7, 17] },
  { kind: 'otter', label: '水獭', x: 18, y: 21, facing: 1, width: 'clamp(4.6rem, 10.5vw, 7.0rem)', area: [10, 88, 19.5, 22.5] },
];

function make(kind, className) {
  const box = document.createElement('div');
  box.className = `critter ${className ?? kind}`;
  box.innerHTML = art[kind];
  return box;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const rand = (a, b) => a + Math.random() * (b - a);

export function createCritters(scene, host, tree, perchedHost, hooks = {}) {
  const atlases = buildAtlases();
  const sceneBox = () => scene.getBoundingClientRect();
  const agents = [];
  const byKind = {};
  let bag = [];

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
    bubble.style.left = `${Math.min(s.width - 90, Math.max(90, x))}px`;
    bubble.style.top = `${Math.max(8, y - 6)}px`;
    host.append(bubble);
    bubble.addEventListener('animationend', () => bubble.remove());
  }

  function play(el, name, ms) {
    const inner = el.firstElementChild ?? el;
    inner.classList.remove(`a-${name}`);
    void inner.offsetWidth;
    inner.classList.add(`a-${name}`);
    setTimeout(() => inner.classList.remove(`a-${name}`), ms);
  }

  function setPose(agent, pose) {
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
      pauseAI(a, 2700);
      play(el, 'fairy', 2600);
      const [x, y] = center(el);
      hooks.fx?.burst(x, y, 'star', 22);
      hooks.fx?.burst(x, y - 30, 'spark', 12);
    },
    async flee() {
      const s = sceneBox();
      for (const a of agents) {
        pauseAI(a, 3800);
        const r = a.el.getBoundingClientRect();
        const mid = r.left + r.width / 2 - s.left;
        const distance = mid < s.width / 2 ? -(r.right - s.left + 30) : s.right - r.left + 30;
        a.el.style.setProperty('--run', `${distance}px`);
        a.el.classList.add('a-flee');
      }
      scare();
      await wait(3600);
      for (const a of agents) a.el.classList.remove('a-flee');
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

  function nextLine() {
    if (!bag.length) bag = LINES.map((_, index) => index).sort(() => Math.random() - .5);
    return LINES[bag.pop()];
  }

  PETS.forEach((config, index) => {
    const el = document.createElement('div');
    el.className = `critter pet ${config.kind}`;
    el.style.width = config.width;
    const inner = document.createElement('div');
    inner.className = 'pet-inner';
    const sprite = document.createElement('div');
    sprite.className = 'pet-sprite';
    sprite.style.backgroundImage = `url(${atlases[config.kind]})`;
    inner.append(sprite);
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
      lastX: '', lastY: '', lastZ: '', lastF: '',
    };

    const react = () => {
      const line = nextLine();
      say(el, line.text);
      actions[line.act](el, agent);
    };
    el.addEventListener('click', react);
    el.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); react(); }
    });
    host.append(el);
    agents.push(agent);
    byKind[config.kind] = agent;
  });

  // 停在枝头的小鸟：受惊会飞走，过一会儿回来
  const perched = make('bird', 'bird perch');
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
    const bird = make('bird', 'bird flying');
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
  setTimeout(flyBird, 2500);
  setInterval(() => { if (!document.hidden && scene.dataset.period !== 'night') flyBird(); }, 14000);

  // 蝴蝶：白天在草地与树周围漫游
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const butterflies = [0, 1, 2].map(index => {
    const el = make('butterfly');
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
      if (roll < .26) { pickWalk(agent); return; }
      if (roll < .50 && byKind.cat && byKind.cat.mode !== 'busy') {
        agent.mode = 'chase-cat'; agent.target = byKind.cat; agent.timer = rand(4.5, 6.5);
        setPose(agent, 'run'); return;
      }
      if (roll < .72 && !night) {
        agent.mode = 'chase-butterfly';
        agent.target = butterflies[Math.floor(Math.random() * butterflies.length)];
        agent.timer = rand(4.0, 6.0);
        setPose(agent, 'run'); return;
      }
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
      if (roll < .32) { pickWalk(agent); return; }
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
    const lz = String(Math.round((30 - agent.y) * 100) + agent.index);
    const lf = String(agent.facing);
    if (lx !== agent.lastX) { agent.el.style.left = lx; agent.lastX = lx; }
    if (ly !== agent.lastY) { agent.el.style.bottom = ly; agent.lastY = ly; }
    if (lz !== agent.lastZ) { agent.el.style.zIndex = lz; agent.lastZ = lz; }
    if (lf !== agent.lastF) { agent.el.style.setProperty('--facing', lf); agent.lastF = lf; }
  }
  agents.forEach(renderPet);

  let last = performance.now();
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
      } else if (a.mode === 'chase-cat' && a.target) {
        const cat = a.target;
        const dist = Math.hypot(cat.x - a.x, cat.y - a.y);
        if (dist < 11 && cat.mode !== 'busy') {
          const [x0, x1, y0, y1] = cat.area;
          cat.tx = cat.x < 50 ? rand(58, x1) : rand(x0, 42);
          cat.ty = rand(y0, y1);
          cat.mode = 'walk';
          cat.timer = 2.6;
          setPose(cat, 'run');
          play(a.el, 'hop', 600);
        }
        moveToward(a, cat.x, cat.y, 13, dt);
        if (a.timer <= 0) { a.mode = 'idle'; a.timer = rand(2, 3.5); setPose(a, null); }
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

    requestAnimationFrame(step);
  }
  if (!reduced) requestAnimationFrame(step);
  else butterflies.forEach(b => { b.el.style.transform = `translate(${b.x}px, ${b.y}px)`; });

  return { scare };
}
