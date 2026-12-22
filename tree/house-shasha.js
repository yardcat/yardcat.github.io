import { CLOTH_COLORS, HAIR_COLORS, ROOM_PARTS } from './house-outfit.mjs?v=1.0.0';

// 立绘以脚底为原点，头发分前后两层。每个部位只画一次，换色和动作沿用同一组关节。
const sides = [-1, 1];
const pair = fn => sides.map(fn).join('');
const mirror = shape => pair(sign => `<g transform="scale(${sign} 1)">${shape}</g>`);
const paint = ['hair', 'top', 'skirt', 'shoe'].map(part => `
  <linearGradient id="ss-${part}" x1=".15" y1="0" x2=".65" y2="1">
    <stop stop-color="var(--ss-${part})"/>
    <stop offset=".52" stop-color="var(--ss-${part})"/>
    <stop offset="1" stop-color="color-mix(in srgb,var(--ss-${part}),#30172e 46%)"/>
  </linearGradient>`).join('');

const face = `
  <defs>
    ${paint}
    <radialGradient id="ss-skin" cx=".48" cy=".6" r=".59">
      <stop stop-color="#fff9e9"/><stop offset=".74" stop-color="#ffebd8"/><stop offset="1" stop-color="#ecb392"/>
    </radialGradient>
    <radialGradient id="ss-blush"><stop stop-color="#ff827e" stop-opacity=".65"/><stop offset="1" stop-color="#ff9388" stop-opacity="0"/></radialGradient>
    <linearGradient id="ss-iris" x2="0" y2="1">
      <stop stop-color="#271d2d"/><stop offset=".47" stop-color="#623b43"/><stop offset=".86" stop-color="#b27048"/><stop offset="1" stop-color="#ffcb80"/>
    </linearGradient>
    <g id="ss-flower">
      ${Array.from({ length: 5 }, (_, i) => `<ellipse cy="-5.5" rx="4.3" ry="6.2" transform="rotate(${i * 72})" fill="var(--petal,#fff9e6)" stroke="#ca9b68" stroke-width=".7"/>`).join('')}
      <circle r="3" fill="#ffbf49" stroke="#c87937"/>
    </g>
  </defs>
  <ellipse id="ss-ground" rx="51" ry="11" fill="url(#hr-shadow)"/>
  <g id="ss-hair-back" fill="url(#ss-hair)" stroke="#352032" stroke-width="1.4">
    <path data-style="hair-long" d="M-50-4C-57 22-37 44-57 70Q-61 82-46 80Q-57 94-32 95Q-28 108-7 96Q10 112 25 96Q48 105 51 86Q62 88 60 72C40 58 56 22 50-6Z"/>
    <path data-style="hair-bob" d="M-52-10Q-48 39-57 51Q-53 58-37 55Q-32 65 0 59Q32 65 40 55Q54 56 58 50Q48 36 52-10Z"/>
    <g data-style="hair-buns">
      ${mirror(`<path d="M24 11Q61 19 48 54T56 86Q31 95 35 57T24 11Z"/>
        <circle cx="43" cy="-36" r="20"/><path d="M28-45Q46-64 60-32Q46-52 28-45Z" fill="#fff2de" stroke="none" opacity=".22"/>
        <path d="M34-22Q42-34 56-26" fill="none" stroke="#ffdc7b" stroke-width="4"/>`)}
    </g>
    ${mirror(`<path data-style="hair-long" d="M45 30Q40 62 48 70T41 89M34 44Q29 79 39 81" stroke="#ffefd8" stroke-width="1.6" opacity=".16"/>`)}
  </g>`;

const head = `
  <g id="ss-head">
    <path d="M-51 19C-70-78 64-81 52 13L41 32H-37Z" fill="url(#ss-hair)" stroke="#362333" stroke-width="1.7"/>
    ${mirror(`<ellipse cx="44" cy="19" rx="7.6" ry="9.2" fill="#f6bc9e" stroke="#a65f53" stroke-width="1.2"/>
      <circle cx="45" cy="26" r="2.7" fill="#ffdc77" stroke="#ab6448"/>`)}
    <path d="M-45 1C-45-54 44-48 45-1L44 17Q43 42 0 44Q-42 42-44 17Z" fill="url(#ss-skin)" stroke="#a96353" stroke-width="1.4"/>
    ${mirror(`<ellipse cx="30" cy="24" rx="14" ry="7.4" fill="url(#ss-blush)"/>
      <path d="M28 23l-1 3m5-3-1 3m5-3-1 3" stroke="#d77768" opacity=".62" stroke-width="1.1"/>
      <path d="M12-6Q21-12 30-7" stroke="#734535" stroke-width="2.2"/>`)}
    <g id="ss-eyes">
      ${mirror(`<path d="M10 12Q10 1 22 1Q35 1 33 12Q33 23 20 23Q10 23 10 12Z" fill="#fffdf6"/>
        <ellipse cx="21" cy="11" rx="9.1" ry="11.4" fill="url(#ss-iris)" stroke="#4c2432" stroke-width=".9"/>
        <ellipse cx="20" cy="9" rx="5.3" ry="7.8" fill="#271829"/>
        <path d="M14 15Q20 23 28 15Q24 26 14 15Z" fill="#ffd990"/>
        <path d="M8 10Q13-2 24 0Q31 1 36-4L33 3 38 1 33 8Q20-2 8 10Z" fill="#311c2a" stroke="#39212d" stroke-width="1.3"/>
        <circle cx="17" cy="6" r="3.8" fill="white"/><circle cx="25.5" cy="13.5" r="2" fill="#ffefc4"/>
        <circle cx="15" cy="15.5" r="1.25" fill="#fff4d5"/>`)}
    </g>
    <path id="ss-shut" d="M-32 11q10 11 21 1M11 12q11 10 21-1" stroke="#3a2032" stroke-width="2.8"/>
    <path d="M-4.5 30Q0 34 4.5 30" stroke="#ac554f" stroke-width="2"/>
    <path id="ss-smile" d="M-6 29Q0 31 6 29Q5 37 0 37T-6 29" fill="#ef8781" stroke="#a05547" stroke-width="1.3"/>
    <g fill="url(#ss-hair)" stroke="#392131" stroke-width="1.1">
      <path d="M-50 20C-61-17-41-56-1-54C29-57 63-36 51 21Q45 38 52 48Q36 44 40 15Q40-8 12-28Q4-11-26-6Q-15-13-16-18Q-43-6-40 16Q-36 38-49 45Q-43 33-50 20Z"/>
      <path data-style="hair-bob" d="M-43-9Q-17-47 17-39Q33-31 40-8Q25-4 9-4L5-11 4-4Q-23-1-43-9Z" stroke="none"/>
      <path data-style="hair-buns" d="M-42-7Q-28-50 14-40Q36-30 39-12L19-9 10-17 13-8Q6-4-8-5L-9-14-17-6Z" stroke="none"/>
    </g>
    <path d="M-47-19Q-38-43-15-45L-22-40-11-43Q-18-36-33-29L-30-34ZM18-44Q34-40 43-25L32-31 34-27Z" fill="#fff2e7" opacity=".27"/>
    <path d="M-48-13l4-5m4-4 2-2m-7 50q2 7-2 12M-22-18Q-3-26 1-39M24-28Q43-15 44 6" stroke="#fff3dd" stroke-width="1.7" opacity=".24"/>
    <g transform="translate(41 -17)">
      <g data-style="pin-leaf">
        <path d="M7 15Q5 0-15-3Q-11-14 0-16L5-9 8-16Q20-12 19-3Q7 0 7 15Z" fill="var(--ss-pin)" stroke="#a06038" stroke-width="1.3"/>
        <path d="M6 7L-6-6M6 7L1-9M6 7L12-8M5 12v15" stroke="#fff2a7" stroke-width="1.25"/>
        <circle cx="5" cy="27" r="3" fill="#a6dfc1" stroke="#715748"/>
      </g>
      <g data-style="pin-bloom" style="--petal:var(--ss-pin)">
        <path d="M-7-3Q-25-5-18-18Q-4-15-7-3M2 4Q21-10 19-2Q19 7 2 4" fill="#52ad87" stroke="#2c665b"/>
        <use href="#ss-flower"/><use href="#ss-flower" transform="translate(10 9) scale(.65)"/>
        <path d="M10 13Q14 21 9 32" stroke="#edba4e" stroke-width="2"/>
        <ellipse cx="9" cy="33" rx="3" ry="5" fill="#9bdfc2"/>
      </g>
      <g data-style="pin-bow" fill="var(--ss-pin)" stroke="#653543" stroke-width="1.3" transform="rotate(31)">
        <path d="M-2 0Q-25-22-19 7Q-20 17-2 3L-7 22 1 18 4 23 3 3Q24 18 19-3Q22-15 2 0Z"/>
        <circle r="5" fill="#fff3bd"/>
      </g>
    </g>
  </g>`;

const leg = `
  <g class="ss-thigh">
    <path d="M0 0V23" stroke="#b57059" stroke-width="14"/>
    <path d="M0 0V23" stroke="#ffdabf" stroke-width="11.5"/>
    <path data-style="skirt-shorts" d="M-9-3H9L10 15Q0 19-10 15Z" fill="url(#ss-skirt)" stroke="#542937" stroke-width="1.3"/>
  </g>
  <g class="ss-calf">
    <path d="M0 0V21" stroke="#a55b4a" stroke-width="12"/>
    <path d="M0-1V21" stroke="#ffdfc3" stroke-width="10"/>
    <path d="M-6 4Q0 6 6 4L5 21H-5Z" stroke="#a98571" stroke-width="1.1" fill="#fffae6"/>
    <path d="M-5 7Q0 9 5 7" stroke="#edc59b" stroke-width="1.3"/>
  </g>
  <g class="ss-foot" fill="url(#ss-shoe)" stroke="#4a2631" stroke-width="1.35">
    <path d="M-6-2Q0 3 6-2L10 0Q16 1 14 7Q12 11-6 8Z"/>
    <path data-style="shoes-boots" d="M-6 5L-8-12H7L6-3 10 1Q6 4-6 5Z"/>
    <path data-style="shoes-boots" d="M-8-11H7" stroke="#fff5d7" stroke-width="4"/>
    <path data-style="shoes-strap" d="M-5-2Q0-7 7-2L7 0Q1-3-5 1Z"/>
    <circle data-style="shoes-strap" cx="5" cy="-1" r="1.7" fill="#ffcf5f" stroke="none"/>
    <use data-style="shoes-silk" href="#ss-flower" transform="translate(6 1) scale(.36)"/>
    <path d="M-5 6Q6 8 12 6" stroke="#eeb979" stroke-width="1.4"/>
  </g>`;

const body = `
  <g id="ss-body">
    <path d="M-7-40V-28H7V-40Z" fill="#f2bb95"/>
    <g id="ss-hem" stroke="#58313b" stroke-width="1.4">
      <g data-style="skirt-pleats">
        <path d="M-14-6L-27 22Q-11 28 0 26Q12 28 27 22L14-6Z" fill="url(#ss-skirt)"/>
        <path d="M-11 1L-19 23M-5 2L-7 25M6 2L9 25M12 0L18 23" stroke="#2c1634" opacity=".4" stroke-width="3.5"/>
        <path d="M-24 19Q0 27 24 19" stroke="#ffe9b1" stroke-width="1.4"/>
      </g>
      <g data-style="skirt-petals">
        <path d="M-15-7Q-19 15-34 29Q0 42 34 29Q20 15 15-7Z" fill="url(#ss-skirt)"/>
        <path d="M-12 2L-20 27Q0 34 20 27L11 2" fill="#fffaed" opacity=".32" stroke="none"/>
        <path d="M-16-5Q-23 12-34 22Q-19 29 0 0Q19 29 34 22Q23 12 16-5Z" fill="var(--ss-skirt)" stroke="#f6d48e"/>
        <path d="M-29 27Q0 38 29 27" stroke="#ffd98b" stroke-width="2"/>
        <use href="#ss-flower" transform="translate(-10 23) scale(.41)"/>
        <use href="#ss-flower" transform="translate(13 26) scale(.3)"/>
      </g>
      <path data-style="skirt-shorts" d="M-16-6H16L20 8Q11 11 0 8Q-10 11-20 8Z" fill="var(--ss-skirt)" stroke="none"/>
    </g>
    <path d="M-8-36Q-16-37-22-29L-16-17-18 0Q0 4 18 0L16-17 22-29Q16-36 8-36L0-32Z" fill="url(#ss-top)" stroke="#58303a" stroke-width="1.5"/>
    <g data-style="top-coat">
      <path d="M-13-34L-15-21-9-21-12-16 1-5 11-17 9-21 15-21 13-34Z" fill="var(--ss-top)" stroke="#6d3e32"/>
      <path d="M-10-35L0-13 10-35 0-32Z" fill="#b4daeb" stroke="#45344a"/>
      <path d="M-1-31L-7-24-13-34M1-31L7-24 13-34" fill="#ffefd3" stroke="#876458"/>
      <circle cx="3" cy="-4" r="2" fill="#ffd77d" stroke="#754a30"/>
    </g>
    <g data-style="top-robe">
      <path d="M-12-34L3-16M12-34L-12-8" stroke="#fff6dd" stroke-width="6"/>
      <path d="M15-32L-10-5" stroke="#dfac4f" stroke-width="1.5"/>
      <path d="M-17-7Q2-2 17-7V0Q0 5-17 0Z" fill="#ffe5a4" stroke="#91613d"/>
      <path d="M7-2L2 17 10 12 16 21 12-2Z" fill="var(--ss-top)" stroke="#eabc7d"/>
      <use href="#ss-flower" transform="translate(8 -4) scale(.44)"/>
    </g>
    <g data-style="top-sailor">
      <path d="M-19-30L0-12 19-30 10-35H-10Z" fill="#fff6df" stroke="#602c33"/>
      <path d="M-15-30L0-17 15-30" stroke="#35415f" stroke-width="2"/>
      <path d="M0-14Q-16-24-10-9L0-12Q14-4 11-18Z" fill="#cc515b" stroke="#6d303d"/>
      <circle cy="-14" r="3.2" fill="#edbc63" stroke="#8c5236"/>
    </g>
  </g>`;

const arm = `
  <g class="ss-arm">
    <path d="M0 0V19" stroke="#643840" stroke-width="17"/>
    <path d="M0 0V19" stroke="var(--ss-top)" stroke-width="14"/>
    <path d="M-4 1V13" stroke="white" opacity=".22" stroke-width="2"/>
  </g>
  <g class="ss-hand">
    <path d="M-5-2Q-9 6-5 9Q-5 14 0 13Q7 13 6 6L5-2Z" fill="#ffe1c9" stroke="#9e6356" stroke-width="1.3"/>
    <path d="M-4 3Q-8 0-8 5Q-8 7-5 7" fill="#ffe1c9" stroke="#9e6356" stroke-width="1.1"/>
  </g>
  <g class="ss-forearm">
    <path d="M-7 0Q0-8 7 0L8 16Q0 19-8 16Z" fill="url(#ss-top)" stroke="#63363b" stroke-width="1.4"/>
    <path d="M-7 14Q0 17 7 14" stroke="#fff2cc" stroke-width="3"/>
    <path data-style="top-robe" d="M-7 0Q0-8 7 0L14 15Q3 20-13 16Z" fill="url(#ss-top)" stroke="#744648"/>
    <path data-style="top-robe" d="M-11 14Q4 17 12 13" stroke="#ffdd92" stroke-width="3"/>
  </g>`;

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const radians = 180 / Math.PI;
const point = (x, y) => ({ x, y });
const mix = (a, b, t) => a + (b - a) * t;
const angle = (a, b) => Math.atan2(a.x - b.x, b.y - a.y) * radians;
const pose = (node, x, y, rotation = 0) => {
  node.setAttribute('transform', `translate(${x} ${y}) rotate(${rotation})`);
};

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

function limbNodes(node, sign) {
  const get = name => node.querySelector('.ss-' + name);
  return { sign, thigh: get('thigh'), calf: get('calf'), foot: get('foot'),
    arm: get('arm'), forearm: get('forearm'), hand: get('hand') };
}

export function createRoomShasha(svg, hit) {
  const actor = svg.querySelector('#hr-resident');
  actor.setAttribute('stroke-linejoin', 'round');
  actor.innerHTML = face + pair(() => `<g class="ss-leg">${leg}</g>`) + body
    + pair(() => `<g class="ss-sleeve">${arm}</g>`) + head;
  // 入睡时将同一颗头和发型移到枕上，颜色定义和分层引用始终有效。
  svg.prepend(actor.querySelector('defs'));
  const layers = Array.from(actor.querySelectorAll('[data-style]'), node => {
    const [part, style] = node.dataset.style.split('-');
    return { node, part, style };
  });
  const get = id => actor.querySelector('#ss-' + id);
  const legs = Array.from(actor.querySelectorAll('.ss-leg'), (node, i) => limbNodes(node, sides[i]));
  const arms = Array.from(actor.querySelectorAll('.ss-sleeve'), (node, i) => limbNodes(node, sides[i]));
  const torso = get('body');
  const hem = get('hem');
  const eyes = get('eyes');
  const shut = get('shut');
  const smile = get('smile');
  const headNode = get('head');
  const hair = get('hair-back');
  const shadow = get('ground');
  const pillow = svg.querySelector('#hr-pillow');
  let grip = null;
  let posed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let clothes;
  let frame = 0;
  let running = false;
  let sleeping = false;
  let fitting = false;
  let waveStart = -Infinity;
  let walk;
  let location = point(765, 702);
  let lastTick = -Infinity;

  function dress(outfit) {
    if (clothes === outfit) return;
    clothes = outfit;
    for (const [part, { tint }] of Object.entries(ROOM_PARTS)) {
      if (!tint) continue;
      const palette = part === 'hair' ? HAIR_COLORS : CLOTH_COLORS;
      svg.style.setProperty('--ss-' + tint.replace('Color', ''), palette[outfit[tint]][1]);
    }
    for (const { node, part, style } of layers) {
      node.style.display = outfit[part] === style ? '' : 'none';
    }
  }

  function step(t) {
    if (!walk) return { stride: 0, feet: [point(0, 0), point(0, 0)] };
    const { start, delta, count, since } = walk;
    const u = Math.max(0, (t - since) / 155);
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
      const shift = (landing / count - progress) / scale;
      return point(delta.x * shift, delta.y * shift - Math.sin(swing * Math.PI) * 9);
    });
    return { feet, stride: Math.sin(u * Math.PI) };
  }

  const scale = 1.44;
  function draw(t) {
    const { feet, stride } = step(t);
    const time = reduced.matches || sleeping ? 0 : t / 1000;
    const breath = Math.sin(time * 2.5);
    const wave = reduced.matches || sleeping ? 0 : clamp((t - waveStart) / 1540, 0, 1);
    const lift = Math.sin(wave * Math.PI);
    // 抬手到脸侧时，袖口需要盖住垂下的发梢。
    const front = grip?.target ? grip.sign : lift > .08 ? 1 : 0;
    const nearest = front ? arms[front === 1 ? 1 : 0].arm.parentNode : headNode;
    if (!sleeping && actor.lastElementChild !== nearest) {
      if (headNode !== actor.lastElementChild) actor.append(headNode);
      if (front) actor.append(nearest);
    }
    const sway = Math.sin(wave * Math.PI * 8) * lift;
    const position = fitting ? point(768, 710) : location;
    actor.setAttribute('transform', `translate(${position.x} ${position.y}) scale(${scale})`);
    hit.style.left = position.x / 1536 * 100 + '%';
    hit.style.top = (position.y - 91 * scale) / 1024 * 100 + '%';
    const lean = 1.2 * breath + 2 * stride - 3.5 * lift;
    const hipX = stride * 1.7;
    let hipY = -51 + .6 * breath + Math.abs(stride) * 1.2;
    const ankles = legs.map(({ sign }, i) => point(sign * 11 + feet[i].x, -9 + feet[i].y));
    // 沿纵深走动时，髋部随较低的脚下沉，以免支撑腿被拉长。
    for (const [i, ankle] of ankles.entries()) {
      const reachX = ankle.x - (hipX + sides[i] * 9);
      hipY = Math.max(hipY, ankle.y - Math.sqrt(Math.max(0, 43.9 ** 2 - reachX ** 2)));
    }
    legs.forEach(({ thigh, calf, foot, sign }, i) => {
      const hip = point(hipX + sign * 9, hipY);
      const k = solveLimb(hip, ankles[i], 23, 21, -sign);
      pose(thigh, hip.x, hip.y, k.upper);
      pose(calf, k.joint.x, k.joint.y, k.lower);
      foot.setAttribute('transform', `translate(${k.end.x} ${k.end.y}) scale(${sign} 1)`);
    });
    pose(torso, hipX, hipY, lean);
    pose(hem, 0, 0, stride * 5 - lean * .6);
    const shoulderX = hipX + 31 * Math.sin(lean / radians);
    for (const { sign, arm, forearm, hand } of arms) {
      const shoulder = point(shoulderX + sign * 16, hipY - 30 + sign * lean * .29);
      const raised = sign === 1 ? lift : 0;
      const wrist = point(shoulder.x + sign * (16 + breath * 1.5 + stride * 9 * sign + raised * 12 + sway * 5),
        shoulder.y + 32 - Math.abs(stride) * 3 - raised * 44);
      const goal = grip?.sign === sign ? grip.target : null;
      const e = solveLimb(shoulder, goal ?? wrist, 19, 18, sign);
      pose(arm, shoulder.x, shoulder.y, e.upper);
      pose(forearm, e.joint.x, e.joint.y, e.lower);
      pose(hand, e.end.x, e.end.y, goal ? e.lower : mix(e.lower, -163, raised) + sway * 27);
    }
    const tilt = lean * 1.2 + Math.sin(time * 1.47) * 2;
    pose(headNode, shoulderX + lean, hipY - 75 + .5 * breath, tilt);
    pose(hair, shoulderX + lean, hipY - 75, tilt + stride * 4 + breath * 1.5);
    shadow.setAttribute('rx', 51 - Math.abs(stride) * 4);
    const blink = sleeping || (time + 1.47) % 3.95 < .14;
    eyes.style.display = blink ? 'none' : '';
    shut.style.display = blink ? '' : 'none';
    smile.style.display = lift > .2 ? '' : 'none';
  }

  function tick(now) {
    frame = 0;
    if (!running || sleeping || document.hidden || reduced.matches) return;
    // 闲置时只需呼吸和眨眼，走动或挥手时再恢复逐帧求解。
    if (walk || grip || now - waveStart < 1600 || now - lastTick >= 66) {
      lastTick = now;
      draw(now);
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!running || document.hidden) return;
    draw(performance.now());
    if (sleeping) {
      pillow.append(hair, headNode);
      hair.setAttribute('transform', 'rotate(-48) scale(.93 .8)');
      headNode.setAttribute('transform', 'rotate(-48) scale(.96)');
    } else {
      if (hair.parentNode !== actor) shadow.after(hair);
      if (!reduced.matches) frame = requestAnimationFrame(tick);
    }
  }

  function wave() {
    waveStart = performance.now();
    if (reduced.matches) {
      smile.style.display = '';
      return;
    }
    refresh();
  }

  function move(x, y) {
    if (fitting || sleeping || !running) return;
    // 通道两侧是卧榻、池沿和坐具，点击较远处只走到通道边。
    const dx = clamp(x, 580, 922) - location.x;
    const dy = clamp(y, 553, 900) - location.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 8) return wave();
    walk = { start: location, delta: point(dx, dy), count: Math.ceil(distance / 21), since: performance.now() };
    refresh();
  }

  function pause() {
    running = false;
    grip = null;
    walk = null;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function update(state) {
    const nextSleep = state.sleeping && !state.fitting;
    if (state.fitting !== fitting || sleeping !== nextSleep) {
      walk = null;
      grip = null;
    }
    sleeping = nextSleep;
    fitting = state.fitting;
    running = state.active && !state.outside;
    dress(state.outfit);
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
    if (Math.abs(start.x) < 12 || start.y < -102 || start.y > -22) return;
    grip = { pointer: event.pointerId, sign: Math.sign(start.x), start };
    hit.setPointerCapture(event.pointerId);
  });
  hit.addEventListener('pointermove', event => {
    if (grip?.pointer !== event.pointerId) return;
    const p = localPoint(event);
    if (!posed && Math.hypot(p.x - grip.start.x, p.y - grip.start.y) < 3) return;
    posed = true;
    waveStart = -Infinity;
    grip.target = point(grip.sign * clamp(grip.sign * p.x, 3, 68), clamp(p.y, -119, -32));
    if (reduced.matches) refresh();
  });
  function releaseHand(event) {
    if (grip?.pointer !== event.pointerId) return;
    grip = null;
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
    const delta = { ArrowUp: [0, -65], ArrowDown: [0, 65], ArrowLeft: [-65, 0], ArrowRight: [65, 0] }[event.key];
    if (!delta || fitting) return;
    event.preventDefault();
    move(location.x + delta[0], location.y + delta[1]);
  });
  document.addEventListener('visibilitychange', refresh);
  if (reduced.addEventListener) reduced.addEventListener('change', refresh);
  else reduced.addListener(refresh);
  return { update, pause, move };
}
