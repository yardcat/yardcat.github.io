import { tileRank, tileSuit } from './mahjong-rules.mjs?v=3.6.101';

// 青瓷釉下彩。笔画按 48 × 66 的牌面绘制，不依赖手机上安装的书法字体。
const ink = '#103e4a';
const cobalt = '#15537e';
const green = '#09664f';
const cinnabar = '#b33223';
const numerals = [
  'M7 17Q21 16 35 13Q39 13 41 17Q39 18 34 17Q21 18 11 21Z',
  'M13 10L32 7L36 10L15 14ZM6 23L36 20L42 24L37 25L10 27Z',
  'M11 7L33 4L37 7L14 11ZM14 16L30 13L34 16L16 20ZM6 26L36 23L41 27L37 28L9 30Z',
  'M8 7L12 8L37 5L41 8L38 27L34 29L34 26L14 28L13 30L10 28ZM13 11L14 25L34 23L36 9L29 10L29 16Q29 18 34 17L33 20Q25 22 25 17L25 10L22 11Q22 19 15 22L14 20Q18 17 18 11Z',
  'M10 7L34 4L38 7L25 9L23 15L32 13L36 16L33 25L38 24L42 28L8 30L6 27L15 26L18 19L13 20L11 16L19 15L21 10L13 11ZM22 18L19 26L29 25L31 17Z',
  'M20 3Q30 4 27 11Q23 10 20 3ZM6 14L36 10L41 14L37 15L10 18ZM18 18L22 20Q17 27 9 30Q14 25 18 18ZM28 17Q39 21 38 29Q34 30 28 17Z',
  'M16 5L22 7L22 15L36 10L41 13L22 19L22 23Q22 28 33 25L36 19L39 27Q36 31 22 30Q17 29 17 24L17 20L9 23L5 20L17 16Z',
  'M16 10L21 13Q16 26 6 29Q14 20 16 10ZM25 6L31 6Q32 17 43 25L36 28Q30 22 25 6Z',
  'M18 3L24 5L23 12L32 10L36 13L32 24Q31 28 38 26L40 20L42 28Q40 31 31 30Q26 30 28 23L30 15L22 16Q19 27 7 31Q15 24 17 17L10 19L7 15L18 13Z',
];

function characters(rank) {
  return `<path fill="${ink}" fill-rule="evenodd" d="${numerals[rank - 1]}"/>
    <g transform="translate(0 1)" stroke="${cinnabar}" stroke-width="2.9" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M10 37L38 35M17 33L18 40M31 32L30 39M15 42L33 41L32 49L16 50ZM16 46L32 45M24 41V57M11 61L10 54L38 52L37 62L33 60M17 58L30 56L32 59"/>
    </g>`;
}

const dots = [
  [],
  [[24, 19], [24, 47]],
  [[13, 15], [24, 33], [35, 51]],
  [[14, 18], [34, 18], [14, 48], [34, 48]],
  [[13, 15], [35, 15], [24, 33], [13, 51], [35, 51]],
  [[14, 14], [34, 14], [14, 33], [34, 33], [14, 52], [34, 52]],
  [[10, 11], [24, 16], [38, 21], [14, 36], [34, 36], [14, 53], [34, 53]],
  [10, 25, 41, 56].flatMap(y => [[14, y], [34, y]]),
  [14, 33, 52].flatMap(y => [[10, y], [24, y], [38, y]]),
];

function circles(rank) {
  if (rank === 1) {
    const petals = Array.from({ length: 8 }, (_, i) =>
      `<path transform="rotate(${i * 45})" d="M0-5Q-6-11 0-15Q6-11 0-5" fill="${i % 2 ? cobalt : green}"/>`).join('');
    return `<g transform="translate(24 33)"><circle r="18" fill="none" stroke="${cobalt}" stroke-width="2.8"/>${petals}<circle r="4.6" fill="${cinnabar}"/></g>`;
  }
  const radius = [0, 0, 10.3, 8.5, 8.4, 7.7, 7.6, 6.1, 6.5, 6.1][rank];
  return dots[rank - 1].map(([x, y], i) => {
    const red = (rank === 3 && i === 1) || (rank === 5 && i === 2) || (rank === 7 && i >= 3)
      || (rank === 9 && y === 33) || (rank === 6 && y === 14);
    const color = red ? cinnabar : rank === 2 || rank === 4 || rank === 8 ? cobalt : green;
    return `<g transform="translate(${x} ${y}) scale(${radius / 10})" fill="none" stroke="${color}">
      <circle r="8.5" stroke-width="3"/><circle r="3.65" stroke-width="2.25"/></g>`;
  }).join('');
}

function bamboo(rank) {
  if (rank === 1) {
    // 丹顶鹤的长喙与两根长腿在小尺寸下仍能辨认。
    return `<g stroke="${ink}" stroke-width="2" stroke-linejoin="round">
      <path d="M8 56Q23 61 40 53M27 40L19 55M32 39L31 56" fill="none"/>
      <path fill="#ffffe9" d="M42 44Q19 50 14 36C10 27 29 22 22 15L16 14Q17 6 26 10C38 16 21 26 22 28Q34 27 42 44Z"/>
      <path fill="${green}" d="M19 32Q27 28 38 40L29 38L34 43Q20 41 19 32"/>
      <path d="M17 12L4 17L18 15Z" fill="${ink}" stroke="none"/>
      <path d="M17 11Q22 3 28 10Z" fill="${cinnabar}" stroke="none"/><circle cx="21" cy="12" r=".7"/>
    </g>`;
  }
  const coords = rank === 7 ? [[24, 13], ...dots[8].slice(3)]
    : rank === 8 ? [19, 47].flatMap(y => [8, 18.7, 29.3, 40].map(x => [x, y]))
    : rank === 2 ? [[15, 33], [33, 33]]
    : rank === 3 ? [[24, 18], [14, 47], [34, 47]] : dots[rank - 1];
  const height = [0, 0, 48, 23, 23, 19, 16, 16, 23, 16][rank];
  return coords.map(([x, y], i) => {
    const color = rank === 7 && !i || rank === 5 && i === 2 ? cinnabar
      : rank === 9 && x === 24 ? cobalt : green;
    return `<g transform="translate(${x} ${y}) scale(${rank === 8 ? .76 : rank === 2 ? 1.17 : 1} ${height / 24})">
      <path d="M-4-9Q-6-12 0-12T4-9L3-2Q5 0 3 2L4 9Q6 12 0 12T-4 9L-3 2Q-5 0-3-2Z" fill="${color}"/>
      <path d="M-1.6-9V9M-3 0H3" stroke="#e6f4ca" opacity=".85" stroke-width="1.25"/>
    </g>`;
  }).join('');
}

const tiles = new Map();
export function celadonTileSvg(kind) {
  if (!tiles.has(kind)) {
    const draw = [characters, circles, bamboo][tileSuit(kind)];
    tiles.set(kind, `<svg viewBox="0 0 48 66" aria-hidden="true">${draw(tileRank(kind))}</svg>`);
  }
  return tiles.get(kind);
}

// 每个音由瓷胎的短促撞击和不等比泛音组成。连选沿五声音阶走，回滑时音高降低。
const scales = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const cues = {
  select: [[0, 659, .092, .19]],
  release: [[0, 440, .063, .12]],
  draw: [[0, 392, .066, .13], [.063, 587, .08, .24]],
  discard: [[0, 523, .071, .12], [.047, 392, .085, .16]],
  play: [[0, 330, .105, .16], [.042, 523, .086, .28], [.09, 784, .04, .31]],
  hint: [[0, 587, .05, .28], [.078, 880, .05, .36]],
  clearRound: [[0, 392, .07, .28], [.095, 523, .079, .45], [.2, 659, .068, .55], [.33, 1046, .04, .68]],
  enter: [[0, 523, .063, .37], [.145, 784, .054, .48]],
};

export function createPorcelainSound(context) {
  const active = new Set();
  let lastStroke = -Infinity;

  function strike(time, frequency, amplitude, duration) {
    for (const [ratio, level, decay] of [[1, 1, 1], [2.71, .33, .45], [4.18, .14, .19], [6.42, .09, .11]]) {
      const source = context.createOscillator();
      const envelope = context.createGain();
      const end = time + duration * decay;
      source.frequency.value = frequency * ratio;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(amplitude * level, time + .002);
      envelope.gain.exponentialRampToValueAtTime(.00005, end);
      source.connect(envelope);
      envelope.connect(context.destination);
      active.add(source);
      source.onended = () => {
        active.delete(source);
        source.disconnect();
        envelope.disconnect();
      };
      source.start(time);
      source.stop(end + .005);
    }
  }

  return {
    play(action, count) {
      const now = context.currentTime;
      if (action === 'trail' || action === 'backtrack') {
        if (now - lastStroke < .06) return;
        lastStroke = now;
        const pitch = scales[Math.min(count, scales.length - 1)];
        strike(now, action === 'trail' ? pitch : pitch * .75, .044, .145);
        return;
      }
      const cue = cues[action] ?? cues.select;
      for (const [delay, pitch, volume, length] of cue) strike(now + delay, pitch, volume, length);
    },
    stop() {
      for (const source of active) source.stop();
      lastStroke = -Infinity;
    },
  };
}
