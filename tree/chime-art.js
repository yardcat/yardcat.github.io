// 风铃造型：6 种外形 × 6 套配色 × 3 种铃牌版式。
// 按 id 做稳定散列挑选，刷新页面不会变，但每只风铃彼此不同。

const SHAPES = ['bell', 'tube', 'shell', 'star', 'ceramic', 'crystal'];
const TAGS = ['slip', 'round', 'card'];

const PALETTES = [
  { a: '#b3d0ac', b: '#7d9c69', c: '#eaf4e2', ink: '#3d5340' },
  { a: '#f4d79b', b: '#cfa250', c: '#fff5d8', ink: '#6b5423' },
  { a: '#f6c8d3', b: '#d98fa3', c: '#fdeef2', ink: '#6e3f4a' },
  { a: '#bfdbe9', b: '#7fa9c4', c: '#ecf6fb', ink: '#35505f' },
  { a: '#d9caea', b: '#a98cc4', c: '#f4eefb', ink: '#4b3a5c' },
  { a: '#e8c4a8', b: '#bd8b64', c: '#f8eadd', ink: '#5e4230' },
];

const STROKE = {
  line: 'fill="none" stroke="var(--chime-ink)" stroke-width="1" stroke-linecap="round" opacity=".82"',
  ring: 'fill="none" stroke="var(--chime-ink)" stroke-width="1"',
  face: 'fill="var(--chime-a)" stroke="var(--chime-ink)" stroke-width="1.1" stroke-linejoin="round"',
  shade: 'fill="var(--chime-b)" stroke="var(--chime-ink)" stroke-width="1.1" stroke-linejoin="round"',
  bead: 'fill="var(--chime-b)" stroke="var(--chime-ink)" stroke-width=".9"',
  shine: 'fill="none" stroke="var(--chime-c)" stroke-width="1.5" stroke-linecap="round" opacity=".95"',
};

const hang = (to, ring = true) => `${ring ? `<circle cx="20" cy="3" r="2.1" ${STROKE.ring}/>` : ''}<path d="M20 5v${to}" ${STROKE.line}/>`;

const DRAW = {
  // 玻璃铃：一个圆顶钟形，下挂铃舌
  bell: () => `${hang(11)}
    <path d="M7 11h26" ${STROKE.line}/>
    <path d="M9 11c0 10.5 4 17 11 17s11-6.5 11-17z" ${STROKE.face}/>
    <path d="M13.5 14.5c-.7 5.4.4 8.6 1.8 10.6" ${STROKE.shine}/>
    <path d="M20 28v7" ${STROKE.line}/>
    <circle cx="20" cy="37.6" r="2.5" ${STROKE.bead}/>
    <path d="M20 40v8" ${STROKE.line}/>`,

  // 竹管：三根长短不一的管子
  tube: () => `${hang(11, false)}
    <path d="M6 11h28" ${STROKE.line}/>
    <path d="M11 11v6M20 11v4M29 11v8" ${STROKE.line}/>
    <rect x="7.5" y="17" width="7" height="23" rx="3.5" ${STROKE.face}/>
    <rect x="16.5" y="15" width="7" height="27" rx="3.5" ${STROKE.shade}/>
    <rect x="25.5" y="19" width="7" height="21" rx="3.5" ${STROKE.face}/>
    <path d="M9.8 20v16M18.8 18v20M27.8 22v14" ${STROKE.shine}/>`,

  // 贝壳：三片扇形贝壳，铰口朝上、扇面朝下垂
  shell: () => `${hang(8, false)}
    <path d="M5 8h30" ${STROKE.line}/>
    <path d="M10 8v6M20 8v9M30 8v4" ${STROKE.line}/>
    <g transform="translate(10 14)">
      <path d="M-6 0a6 6 0 0 0 12 0z" ${STROKE.face}/>
      <path d="M0 0v5.6M-3.1 0l-2.2 4.6M3.1 0l2.2 4.6" ${STROKE.line}/>
    </g>
    <g transform="translate(20 17)">
      <path d="M-7 0a7 7 0 0 0 14 0z" ${STROKE.shade}/>
      <path d="M0 0v6.6M-3.6 0l-2.6 5.4M3.6 0l2.6 5.4" ${STROKE.line}/>
    </g>
    <g transform="translate(30 12)">
      <path d="M-5 0a5 5 0 0 0 10 0z" ${STROKE.face}/>
      <path d="M0 0v4.6M-2.6 0l-1.8 3.8M2.6 0l1.8 3.8" ${STROKE.line}/>
    </g>`,

  // 星星：一枚五角星配小坠子
  star: () => `${hang(13)}
    <path d="M20 14l2.3 5.9 6.3.4-4.9 4 1.6 6.1L20 26.9l-5.3 3.5 1.6-6.1-4.9-4 6.3-.4z" ${STROKE.face}/>
    <path d="M18 18.5l1.2 3" ${STROKE.shine}/>
    <path d="M20 33.4v6" ${STROKE.line}/>
    <circle cx="20" cy="42" r="2.2" ${STROKE.bead}/>`,

  // 陶罐：圆肚子小罐，罐口一圈釉色
  ceramic: () => `${hang(12)}
    <ellipse cx="20" cy="12" rx="9" ry="2.3" ${STROKE.shade}/>
    <path d="M11 12.4c0 7-1.2 9.8-1.2 13.2 0 4.6 4.6 7.2 10.2 7.2s10.2-2.6 10.2-7.2c0-3.4-1.2-6.2-1.2-13.2z" ${STROKE.face}/>
    <path d="M14 16c-.6 4.6-.9 7-1 9.6" ${STROKE.shine}/>
    <path d="M20 32.8v6" ${STROKE.line}/>
    <circle cx="20" cy="41" r="2.2" ${STROKE.bead}/>`,

  // 水晶：三枚菱形水滴
  crystal: () => `${hang(9, false)}
    <path d="M5 9h30" ${STROKE.line}/>
    <path d="M11 9v6M20 9v4M29 9v8" ${STROKE.line}/>
    <g transform="translate(11 20)">
      <path d="M0-5l4 5-4 6-4-6z" ${STROKE.face}/>
      <path d="M-1.6-2.4l1.2-1.6" ${STROKE.shine}/>
    </g>
    <g transform="translate(20 19)">
      <path d="M0-6l4.6 6-4.6 7-4.6-7z" ${STROKE.shade}/>
      <path d="M-2-3l1.4-1.8" ${STROKE.shine}/>
    </g>
    <g transform="translate(29 23)">
      <path d="M0-4.6l3.6 4.6-3.6 5.6-3.6-5.6z" ${STROKE.face}/>
    </g>`,
};

function hash(text, seed = 0) {
  let value = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function chimeArt(id, slot) {
  const key = String(id ?? '');
  // 造型优先按挂位分配，六只风铃挂满时正好六种都不重样；
  // 配色和铃牌版式按 id 散列，看起来仍是随机的。
  const shape = SHAPES[(Number.isInteger(slot) ? slot : hash(key)) % SHAPES.length];
  const palette = PALETTES[hash(key, 0x9e37) % PALETTES.length];
  const tag = TAGS[hash(key, 0x51ed) % TAGS.length];
  return {
    shape,
    tag,
    colors: palette,
    svg: `<svg viewBox="0 0 40 64" role="presentation" focusable="false" aria-hidden="true">${DRAW[shape]()}</svg>`,
  };
}
