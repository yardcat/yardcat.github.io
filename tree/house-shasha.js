import { shashaLayers } from './house-shasha-art.js?v=1.2.3';

const sides = [-1, 1];
const home = { x: 501, y: 503 };
const ground = { x: 39, y: 149 };
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const radians = 180 / Math.PI;
const point = (x, y) => ({ x, y });
const mix = (a, b, t) => a + (b - a) * t;
const angle = (a, b) => Math.atan2(a.x - b.x, b.y - a.y) * radians;

function place(node, from, to, turn = 0) {
  node.setAttribute('transform', `translate(${to.x} ${to.y}) rotate(${turn}) translate(${-from.x} ${-from.y})`);
}

// 两段骨的解析 IK。将末端约束在可达圆环内，bend 决定肘、膝向哪一侧弯曲。
function solveLimb(root, target, first, second, bend) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const length = Math.hypot(dx, dy);
  const d = clamp(length, Math.abs(first - second) + .001, first + second - .001);
  const ux = length ? dx / length : 0;
  const uy = length ? dy / length : 1;
  const along = (first * first - second * second + d * d) / (2 * d);
  const offset = Math.sqrt(Math.max(0, first * first - along * along)) * bend;
  const joint = point(root.x + ux * along - uy * offset, root.y + uy * along + ux * offset);
  const end = point(root.x + ux * d, root.y + uy * d);
  return { joint, end, upper: angle(root, joint), lower: angle(joint, end) };
}

function bindLimb(group, joints, {
  upper = group.querySelector('.ss-upper'),
  tips = [group.querySelector('.ss-end')],
} = {}) {
  const [root, joint, end] = joints.map(([x, y]) => point(x, y));
  const first = Math.hypot(joint.x - root.x, joint.y - root.y);
  const second = Math.hypot(end.x - joint.x, end.y - joint.y);
  const bend = Math.sign((end.x - root.x) * (joint.y - root.y) - (end.y - root.y) * (joint.x - root.x)) || 1;
  const lower = group.querySelector('.ss-lower');
  const upperAngle = angle(root, joint);
  const lowerAngle = angle(joint, end);

  const wrist = point(end.x, end.y);
  let upperTurn = upperAngle;
  let lowerTurn = lowerAngle;
  let tipTurn = 0;
  function reach(start, goal, side = bend, handTurn = null, ease = 1) {
    const k = solveLimb(start, goal, first, second, side);
    // 在关节角度上缓动，跨过肩线时沿短弧转动，肘、腕仍严格接在骨段末端。
    const approach = (from, to) => ease === 1 ? to : from + (((to - from) % 360 + 540) % 360 - 180) * ease;
    upperTurn = approach(upperTurn, k.upper);
    lowerTurn = approach(lowerTurn, k.lower);
    tipTurn = approach(tipTurn, handTurn ?? k.lower - lowerAngle);
    const elbow = ease === 1 ? k.joint : point(start.x - first * Math.sin(upperTurn / radians), start.y + first * Math.cos(upperTurn / radians));
    wrist.x = ease === 1 ? k.end.x : elbow.x - second * Math.sin(lowerTurn / radians);
    wrist.y = ease === 1 ? k.end.y : elbow.y + second * Math.cos(lowerTurn / radians);
    place(upper, root, start, upperTurn - upperAngle);
    place(lower, joint, elbow, lowerTurn - lowerAngle);
    for (const tip of tips) place(tip, end, wrist, tipTurn);
    return wrist;
  }
  return { group, root, end, wrist, bend, length: first + second, reach };
}

export function createRoomShasha(svg, hit, plan) {
  const actor = svg.querySelector('#hr-resident');
  const pillow = svg.querySelector('#hr-pillow');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const defs = document.createElementNS(svg.namespaceURI, 'defs');
  svg.prepend(defs);
  let clothes = '';
  let legs, arms, body, head, hair, hem, blink, shadow, cup;
  let grip = null;
  let posed = false;
  let frame = 0;
  let running = false;
  let sleeping = false;
  let fitting = false;
  let waveStart = -Infinity;
  let waveTimer = 0;
  let walk;
  let location = home;
  let lastTick = -Infinity;
  let layeredFront;

  function dress(outfit, hanfu) {
    const key = JSON.stringify([hanfu, outfit]);
    if (key === clothes) return;
    grip = null;
    const layers = shashaLayers(outfit, hanfu);
    pillow.replaceChildren();
    defs.innerHTML = layers.defs;
    actor.innerHTML = layers.image;
    const get = id => actor.querySelector('#ss-' + id);
    // 远侧肢体先画，计算落点时统一按画面从左到右排列。
    const bind = (name, parts, options) => [...actor.querySelectorAll('.ss-' + name)].reverse()
      .map((node, i) => bindLimb(node, parts[i], options?.[i]));
    legs = bind('leg', layers.legs, ['left', 'right'].map(side => ({
      tips: [get('shaft-' + side), get('foot-' + side)].filter(Boolean),
    })));
    arms = bind('arm', layers.arms, [{}, { upper: get('far-shoulder') }]);
    body = get('body');
    hem = get('hem');
    head = get('head');
    hair = get('hair');
    blink = get('blink');
    shadow = get('shadow');
    cup = get('cup');
    layeredFront = undefined;
    clothes = key;
  }

  function step(t) {
    if (!walk) return { stride: 0, feet: [point(0, 0), point(0, 0)] };
    const { start, delta, count, since } = walk;
    const u = Math.max(0, (t - since) / 177);
    if (u >= count + 1 || reduced.matches) {
      location = point(start.x + delta.x, start.y + delta.y);
      walk = null;
      return step(t);
    }
    // 脚掌的落点在房间坐标中锁定。躯干在两脚之间前进，摆动脚跨过支撑脚。
    const progress = clamp((u - .5) / count, 0, 1);
    location = point(start.x + delta.x * progress, start.y + delta.y * progress);
    const feet = sides.map((_, i) => {
      const n = 2 * Math.floor((u - i) / 2) + i;
      const swing = clamp(u - n, 0, 1);
      const landing = mix(clamp(n - 1, 0, count), clamp(n + 1, 0, count), .5 - .5 * Math.cos(swing * Math.PI));
      const shift = landing / count - progress;
      return point(delta.x * shift, delta.y * shift - Math.sin(swing * Math.PI) * 5.4);
    });
    return { feet, stride: Math.sin(u * Math.PI) };
  }

  // 捧杯时先放开近侧的手。经过手臂伸直的姿势再切换肘的弯曲方向，避免肘部突然翻转。
  function greeting(arm, root, rest, lift, swing) {
    const reach = arm.length;
    const release = cup ? .25 : 0;
    if (lift < release) {
      const u = lift / release;
      return { target: point(mix(rest.x, root.x, u), mix(rest.y, root.y + reach, u)), bend: arm.bend };
    }
    const u = (lift - release) / (1 - release);
    const turn = u * 2.15 + swing * .15;
    const length = reach * (1 - u * .1);
    const target = point(root.x - length * Math.sin(turn), root.y + length * Math.cos(turn));
    if (!cup) {
      target.x += (rest.x - root.x) * (1 - u);
      target.y += (rest.y - root.y - reach) * (1 - u);
    }
    return { target, bend: -1 };
  }

  function draw(t) {
    const { feet, stride } = step(t);
    const time = reduced.matches || sleeping ? 0 : t / 1000;
    const breath = Math.sin(time * 2.5);
    const phase = clamp((t - waveStart) / 1660, 0, 1);
    const lift = sleeping ? 0 : reduced.matches ? Number(phase < .5) : Math.sin(phase * Math.PI);
    const swing = Math.sin(phase * Math.PI * 8) * lift;
    const pos = fitting ? home : location;
    actor.setAttribute('transform', `translate(${pos.x - ground.x} ${pos.y - ground.y})`);
    hit.style.left = pos.x / plan.width * 100 + '%';
    hit.style.top = (pos.y - 72 - plan.top) / plan.height * 100 + '%';

    const dx = stride * .85;
    let dy = .25 + .22 * breath + Math.abs(stride) * .36;
    const ankles = legs.map(({ root, end, length }, i) => {
      const ankle = point(end.x + feet[i].x, end.y + feet[i].y);
      // 斜向走动时让身体跟着落脚点起伏，支撑脚留在地板上。
      const span = Math.sqrt(Math.max(0, length ** 2 - (ankle.x - root.x - dx) ** 2));
      dy = Math.max(dy, ankle.y - root.y - span);
      return ankle;
    });
    legs.forEach(({ root, reach }, i) => {
      reach(point(root.x + dx, root.y + dy), ankles[i], undefined, feet[i].y < -1 ? -stride * 6 : 0);
    });
    const lean = .65 * breath + 1.6 * stride - 2.6 * lift;
    const turn = lean / radians;
    const hip = point(41, 97);
    const follow = p => point(hip.x + dx + (p.x - hip.x) * Math.cos(turn) - (p.y - hip.y) * Math.sin(turn),
      hip.y + dy + (p.x - hip.x) * Math.sin(turn) + (p.y - hip.y) * Math.cos(turn));
    place(body, hip, follow(hip), lean);
    hem.setAttribute('transform', `rotate(${stride * 3 - lean * .6} 41 87)`);
    // 头部绕下巴内侧的颈根转动，衣领和颈部下端随躯干一起动。
    const neck = point(42, 48);
    const tilt = lean * .84 + Math.sin(time * 1.45) * .82 + lift * 3;
    place(head, neck, follow(neck), tilt);
    place(hair, neck, follow(neck), tilt + stride * 2.5);
    shadow.setAttribute('rx', 27 - Math.abs(stride) * 1.8);
    blink.style.display = sleeping || (time + 1.47) % 3.95 < .14 ? 'inline' : 'none';

    const [near, far] = arms;
    if (grip?.released && (t - grip.released >= 300 || reduced.matches)) grip = null;
    let ease = 1;
    if (grip?.target && !reduced.matches) {
      ease = 1 - Math.exp(-Math.max(0, t - grip.last) / (grip.released ? 60 : 45));
      grip.last = t;
    }
    const dragging = grip?.target && !grip.released;
    const waving = lift > .65 && !dragging;
    near.group.classList.toggle('is-waving', waving);
    const front = grip?.target ? grip.arm : lift > .01 ? near : null;
    // 仅在动作层变化时调整绘制顺序，不能只看最后一个节点（睡醒后头部会重新挂回）。
    if (!sleeping && head.parentNode === actor && layeredFront !== front) {
      if (cup) actor.append(far.group);
      else actor.insertBefore(far.group, body);
      if (cup) actor.append(cup);
      actor.append(near.group, head);
      if (front) actor.append(front.group);
      if (front === far && cup) actor.append(cup);
      layeredFront = front;
    }
    const right = follow(far.root);
    const left = follow(near.root);
    const rightGoal = follow(far.end);
    const leftGoal = follow(near.end);
    if (!cup) {
      rightGoal.x -= stride * 5;
      leftGoal.x += stride * 5;
    }
    const farGoal = dragging && grip.arm === far ? grip.target : rightGoal;
    const rightHand = far.reach(right, farGoal, far.bend, cup ? 0 : null, grip?.arm === far ? ease : 1);
    if (cup) {
      place(cup, far.end, rightHand);
      leftGoal.x = rightHand.x + near.end.x - far.end.x;
      leftGoal.y = rightHand.y + near.end.y - far.end.y;
    }
    if (dragging && grip.arm === near) {
      near.reach(left, grip.target, cup && grip.target.x >= left.x ? 1 : -1, null, ease);
    } else if (lift > .001) {
      const { target, bend } = greeting(near, left, leftGoal, lift, swing);
      near.reach(left, target, bend, waving ? -53 + swing * 16 : null);
    } else {
      near.reach(left, leftGoal, near.bend, cup ? 0 : null, grip?.arm === near ? ease : 1);
    }
  }

  function tick(now) {
    frame = 0;
    if (!running || sleeping || document.hidden || reduced.matches) return;
    // 闲置时只需呼吸和眨眼，走动或挥手时再恢复逐帧求解。
    if (walk || grip || now - waveStart < 1700 || now - lastTick >= 66) {
      lastTick = now;
      draw(now);
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!running || document.hidden) return;
    if (!sleeping && head.parentNode !== actor) actor.append(head);
    draw(performance.now());
    if (sleeping) {
      pillow.append(head);
      head.setAttribute('transform', 'translate(-38 -33)');
      layeredFront = undefined;
    } else if (!reduced.matches) {
      frame = requestAnimationFrame(tick);
    }
  }

  function wave() {
    waveStart = performance.now();
    clearTimeout(waveTimer);
    if (reduced.matches) waveTimer = setTimeout(refresh, 850);
    refresh();
  }

  function move(x, y) {
    if (fitting || sleeping || !running) return;
    // 沙沙在床脚、写字台和壁炉之间走动，脚底随斜向门槛收进屋内。
    const endX = clamp(x, 439, 597);
    const back = endX < 478 || endX > 538 ? 451 : 439;
    const endY = clamp(y, back, Math.max(483, 579 - (endX - 296) * .352));
    const dx = endX - location.x;
    const dy = endY - location.y;
    const distance = Math.hypot(dx, dy * 1.45);
    if (distance < 5) return wave();
    walk = { start: location, delta: point(dx, dy), count: Math.ceil(distance / 13), since: performance.now() };
    refresh();
  }

  function pause() {
    running = false;
    grip = null;
    walk = null;
    waveStart = -Infinity;
    clearTimeout(waveTimer);
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function update(state) {
    const nextSleep = state.sleeping && !state.fitting;
    if (state.fitting !== fitting || sleeping !== nextSleep) {
      walk = null;
      grip = null;
      waveStart = -Infinity;
    }
    if (!running) location = home;
    sleeping = nextSleep;
    fitting = state.fitting;
    running = state.active && !state.outside;
    dress(state.outfit, state.hanfu);
    actor.style.display = sleeping ? 'none' : '';
    hit.hidden = !running || sleeping;
    if (running) refresh();
    else pause();
  }

  // 试衣镜头下把指尖还原到骨架局部坐标，拖手腕时肩膀仍随呼吸移动。
  function localPoint(event) {
    const p = svg.createSVGPoint();
    p.x = event.clientX;
    p.y = event.clientY;
    return p.matrixTransform(actor.getScreenCTM().inverse());
  }
  hit.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    posed = false;
    if (!fitting || !running) return;
    const start = localPoint(event);
    const distance = arm => Math.hypot(arm.wrist.x - start.x, arm.wrist.y - start.y);
    const arm = distance(arms[0]) <= distance(arms[1]) ? arms[0] : arms[1];
    if (distance(arm) > 14) return;
    grip = { pointer: event.pointerId, arm, start, offset: point(arm.wrist.x - start.x, arm.wrist.y - start.y) };
    hit.setPointerCapture(event.pointerId);
  });
  hit.addEventListener('pointermove', event => {
    if (grip?.pointer !== event.pointerId) return;
    const p = localPoint(event);
    if (!posed && Math.hypot(p.x - grip.start.x, p.y - grip.start.y) < 1.6) return;
    posed = true;
    waveStart = -Infinity;
    const right = grip.arm === arms[1];
    if (!grip.target) grip.last = performance.now();
    grip.target = point(clamp(p.x + grip.offset.x, right ? 44 : -5, right ? 83 : 47), clamp(p.y + grip.offset.y, 28, 99));
    if (reduced.matches) refresh();
  });
  function releaseHand(event) {
    if (grip?.pointer !== event.pointerId) return;
    if (grip.target && !reduced.matches) {
      grip.pointer = null;
      grip.released = performance.now();
    } else {
      grip = null;
    }
    refresh();
  }
  hit.addEventListener('pointerup', releaseHand);
  hit.addEventListener('pointercancel', releaseHand);
  hit.addEventListener('lostpointercapture', releaseHand);
  hit.addEventListener('click', event => {
    if (!posed || !event.detail) wave();
    posed = false;
  });
  hit.addEventListener('keydown', event => {
    const delta = { ArrowUp: [0, -22], ArrowDown: [0, 22], ArrowLeft: [-22, 0], ArrowRight: [22, 0] }[event.key];
    if (!delta || fitting) return;
    event.preventDefault();
    move(location.x + delta[0], location.y + delta[1]);
  });
  document.addEventListener('visibilitychange', refresh);
  if (reduced.addEventListener) reduced.addEventListener('change', refresh);
  else reduced.addListener(refresh);
  return { update, pause, move };
}
