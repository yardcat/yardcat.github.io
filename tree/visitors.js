const GUESTS = {
  wukong: {
    name: '孙悟空', fallback: '🐵', arrival: 2100, color: '#ffdc7a',
    lines: ['俺老孙听说沙沙的后院很漂亮，特来参观一下！', '好一棵银杏！连俺的筋斗云都想在这儿多歇一会儿。'],
    parting: '顺便带个蟠桃给沙沙仙女，尝尝鲜！',
  },
  daiyu: {
    name: '林黛玉', fallback: '🌸', arrival: 3800, color: '#ffd1df',
    lines: ['我沿着河慢慢走来，倒数沙沙院里的风最温柔。', '这样的好景，合该坐一会儿，听听树叶说话。', '沙沙若得空，咱们下回一起看花。'],
  },
  guanyu: {
    name: '关羽', fallback: '🐎', arrival: 1900, color: '#f6ce9e',
    lines: ['关某路过此地，赤兔听见风铃，自己便慢了下来。', '沙沙姑娘好。此处风景甚好，值得驻足。'],
    parting: '这枚旧铜钱随关某走过不少地方，今日留在沙沙的院中。',
  },
  gojo: {
    name: '五条悟', fallback: '🕶️', arrival: 1000, color: '#a9d3ff',
    lines: ['哟，沙沙！这就是传说中让人想翘课的后院？', '我宣布，这里的松弛感是特级。', '连我都想在树下放个假，下次带甜点来。'],
  },
  naruto: {
    name: '漩涡鸣人', fallback: '🍥', arrival: 1000, color: '#ffb375',
    lines: ['沙沙！我沿着河跑过来的，这里真适合修炼！', '不过今天的任务是让沙沙开心，先休息一下吧！'],
    parting: '这碗忍者拉面留给你，记得趁热吃！',
  },
};

const GIFTS = {
  peach: { name: '蟠桃', glyph: '🍑' },
  'old-coin': { name: '旧铜钱', glyph: '🪙' },
  'ninja-ramen': { name: '忍者拉面', glyph: '🍜' },
};

export function createVisitors(scene, { fx, refresh, claim }) {
  const layer = scene.querySelector('#visitor-layer');
  let current;
  let latestTime = 0;
  let shownSlot;
  let refreshTimer;
  let startTimer;
  let actor;
  let giftButton;
  let nextLine;
  const cues = [];

  function clearActor() {
    cues.splice(0).forEach(clearTimeout);
    if (actor?.contains(document.activeElement)) scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
    actor?.remove();
    actor = null;
    nextLine = null;
  }

  function clearGift() {
    if (giftButton === document.activeElement) scene.querySelector('#pouch-toggle').focus({ preventScroll: true });
    giftButton?.remove();
    giftButton = null;
  }

  function sparkle(node, color, kind = 'star') {
    const box = node.getBoundingClientRect();
    const yard = scene.getBoundingClientRect();
    fx.burst(box.left - yard.left + box.width / 2, box.top - yard.top + box.height * .52, kind, 18, color);
  }

  function dropGift(slot) {
    const gift = current.slot === slot ? GIFTS[current.gift?.id] : null;
    if (!gift || giftButton) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visitor-gift';
    const glyph = document.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = gift.glyph;
    button.append(glyph, `领取${gift.name}`);
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      const claimed = await claim(slot);
      if (button !== giftButton) return;
      if (claimed) clearGift();
      else {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    });
    giftButton = button;
    layer.append(button);
    sparkle(button, '#ffd470');
  }

  function startVisit(visit, deadline) {
    const guest = GUESTS[visit.id];
    if (document.hidden || deadline - performance.now() < guest.arrival + 14000 || shownSlot === visit.slot) return;
    if (document.querySelector('dialog[open]')) {
      startTimer = setTimeout(() => startVisit(current, deadline), 1400);
      return;
    }
    shownSlot = visit.slot;
    const lines = visit.gift && guest.parting ? [...guest.lines, guest.parting] : guest.lines;
    const figure = document.createElement('div');
    figure.className = 'visitor is-arriving';
    figure.dataset.guest = visit.id;
    figure.style.setProperty('--arrival', `${guest.arrival}ms`);
    figure.style.setProperty('--visitor-accent', guest.color);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visitor-portrait';
    button.setAttribute('aria-label', `和${guest.name}说话`);
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', () => {
      const fallback = document.createElement('span');
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = guest.fallback;
      image.replaceWith(fallback);
    }, { once: true });
    image.src = `./visitors/${visit.id}.webp`;
    button.append(image);
    const name = document.createElement('span');
    name.className = 'visitor-name';
    name.textContent = guest.name;
    name.setAttribute('aria-hidden', 'true');
    const bubble = document.createElement('p');
    bubble.className = 'visitor-speech';
    bubble.setAttribute('role', 'status');
    figure.append(button, name, bubble);
    layer.append(figure);
    actor = figure;
    let line = 0;
    nextLine = () => {
      bubble.textContent = `${guest.name}：${lines[line]}`;
      line = (line + 1) % lines.length;
    };
    button.addEventListener('click', () => {
      nextLine?.();
      sparkle(button, guest.color, 'heart');
    });
    cues.push(setTimeout(() => {
      figure.classList.remove('is-arriving');
      sparkle(button, guest.color, visit.id === 'daiyu' ? 'heart' : 'star');
      nextLine();
    }, guest.arrival));
    for (let i = 1; i < lines.length; i += 1) {
      cues.push(setTimeout(() => nextLine(), guest.arrival + i * 3800));
    }
    cues.push(setTimeout(() => {
      dropGift(visit.slot);
      figure.classList.add('is-leaving');
      button.disabled = true;
    }, guest.arrival + 11700));
    cues.push(setTimeout(clearActor, guest.arrival + 13200));
  }

  async function refreshWhenDue() {
    if (document.hidden) return;
    if (!await refresh()) refreshTimer = setTimeout(refreshWhenDue, 12000);
  }

  function update(visit, serverTime) {
    if (serverTime < latestTime || (current && visit?.slot < current.slot)) return;
    clearTimeout(refreshTimer);
    clearTimeout(startTimer);
    if (!GUESTS[visit?.id]) return;
    latestTime = serverTime;
    if (current?.slot !== visit.slot) {
      clearActor();
      clearGift();
    }
    current = visit;
    if (!visit.gift) clearGift();
    const left = Math.max(0, visit.endsAt - serverTime);
    startVisit(visit, performance.now() + left);
    refreshTimer = setTimeout(refreshWhenDue, Math.max(250, left + 125));
  }

  refreshTimer = setTimeout(refreshWhenDue, 12000);
  return { update };
}
