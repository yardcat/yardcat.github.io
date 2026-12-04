// 风铃造型：14 种手绘小铃 + 4 种「原版风格」玻璃铃（青玻璃 + 黄铜 + 银杏纹）。
// 原版 wind-chime.webp 保留为 classic，其余三种按同一套材质语言新画。
// 挂风铃时可以在弹窗里挑样式；没挑就按挂位 + 花园种子轮转，六只挂满时六种不重样。
// 配色与铃牌版式按 id 散列，和样式无关，所以同一种造型也会有两种颜色。

const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];
const GLASS_SHAPES = new Set(['classic', 'orb', 'drop', 'fan']);
const TAGS = ['slip', 'round', 'card'];

// 样式在弹窗里的中文名，顺序与 SHAPES 一致。
const NAMES = {
  bell: '玻璃铃',
  tube: '竹管',
  shell: '贝壳',
  star: '星星',
  ceramic: '陶罐',
  crystal: '水晶',
  ginkgo: '银杏叶',
  gourd: '葫芦',
  lantern: '灯笼',
  feather: '羽毛',
  pinwheel: '风车',
  lily: '铃兰',
  fish: '小鱼',
  moon: '月亮',
  classic: '原版',
  orb: '玻璃球',
  drop: '水滴',
  fan: '折扇',
};

const PALETTES = [
  { a: '#b3d0ac', b: '#7d9c69', c: '#eaf4e2', ink: '#3d5340' },
  { a: '#f4d79b', b: '#cfa250', c: '#fff5d8', ink: '#6b5423' },
  { a: '#f6c8d3', b: '#d98fa3', c: '#fdeef2', ink: '#6e3f4a' },
  { a: '#bfdbe9', b: '#7fa9c4', c: '#ecf6fb', ink: '#35505f' },
  { a: '#d9caea', b: '#a98cc4', c: '#f4eefb', ink: '#4b3a5c' },
  { a: '#e8c4a8', b: '#bd8b64', c: '#f8eadd', ink: '#5e4230' },
];

// 玻璃铃专用的料色：都比手绘小铃通透，太暖的琥珀会被误认成铜器，所以只留蜜蜡一支。
const GLASS_PALETTES = [
  { a: '#cfe9df', b: '#7fb2a3', c: '#f5fbf8', ink: '#33544a' },
  { a: '#dbe8cf', b: '#94b183', c: '#f8fbf1', ink: '#3f5340' },
  { a: '#d3e5f2', b: '#87aac4', c: '#f4f9fd', ink: '#33505f' },
  { a: '#f4dbe1', b: '#cf9fae', c: '#fdf5f7', ink: '#5e4048' },
  { a: '#e2daf1', b: '#a795c5', c: '#f8f5fd', ink: '#463a5c' },
  { a: '#f1e2bd', b: '#c6a968', c: '#fffbf0', ink: '#5e4c26' },
];

const STROKE = {
  line: 'fill="none" stroke="var(--chime-ink)" stroke-width="1" stroke-linecap="round" opacity=".82"',
  ring: 'fill="none" stroke="var(--chime-ink)" stroke-width="1"',
  face: 'fill="var(--chime-a)" stroke="var(--chime-ink)" stroke-width="1.1" stroke-linejoin="round"',
  shade: 'fill="var(--chime-b)" stroke="var(--chime-ink)" stroke-width="1.1" stroke-linejoin="round"',
  bead: 'fill="var(--chime-b)" stroke="var(--chime-ink)" stroke-width=".9"',
  shine: 'fill="none" stroke="var(--chime-c)" stroke-width="1.5" stroke-linecap="round" opacity=".95"',
};
// 铜口、木片一类的粗横条，比 STROKE 那几种粗。
const CAP = 'fill="var(--chime-b)" stroke="var(--chime-ink)" stroke-width="2.2" stroke-linecap="round"';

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

  // 银杏叶：叶柄朝上、扇面朝下，叶面带中缝和下缘的小缺口
  ginkgo: () => `${hang(12)}
    <path d="M20 12v4.4" ${STROKE.line}/>
    <path d="M20 16.6C15 18.6 9.4 23.4 8 29.8c3.6-1.2 8.4-1.4 12 1.2 3.6-2.6 8.4-2.4 12-1.2-1.4-6.4-7-11.2-12-13.2Z" ${STROKE.face}/>
    <path d="M20 17v10.4" ${STROKE.line}/>
    <path d="M20 27.4c-3.2 1-5.6 3.4-6.4 6.4M20 27.4c3.2 1 5.6 3.4 6.4 6.4" ${STROKE.line}/>
    <path d="M18.4 21c-1.4.9-2.6 2.4-3 4.2" ${STROKE.shine}/>`,

  // 葫芦：上小下大，腰间一道绳结
  gourd: () => `${hang(12)}
    <path d="M20 12c-2.6 0-4.2 1.8-4.2 4 0 1.6.6 2.8 1.7 3.7-3 1.5-4.9 4.2-4.9 7.7 0 5.8 3.3 8.4 7.4 8.4s7.4-2.6 7.4-8.4c0-3.5-1.9-6.2-4.9-7.7 1.1-.9 1.7-2.1 1.7-3.7 0-2.2-1.6-4-4.2-4Z" ${STROKE.face}/>
    <path d="M15.9 19.7h8.2" ${STROKE.line}/>
    <path d="M17.4 15.4c-.5.8-.7 1.7-.7 2.6" ${STROKE.shine}/>`,

  // 灯笼：椭圆的灯身，上下铜口，底下垂一缕穗子
  lantern: () => `${hang(9, false)}
    <path d="M6 9h28" ${STROKE.line}/>
    <path d="M20 9v3.4" ${STROKE.line}/>
    <path d="M15.4 12.4h9.2" ${CAP}/>
    <ellipse cx="20" cy="22.6" rx="8.6" ry="8.2" ${STROKE.face}/>
    <path d="M20 14.6v16M14.6 16.8c1.3 3.4 1.3 8.2 0 11.6M25.4 16.8c-1.3 3.4-1.3 8.2 0 11.6" ${STROKE.line}/>
    <path d="M15.4 32.8h9.2" ${CAP}/>
    <path d="M20 32.8v3.6" ${STROKE.line}/>
    <path d="M20 36.4l-2 6.2M20 36.4v6.6M20 36.4l2 6.2" ${STROKE.line}/>`,

  // 羽毛：细长羽片，羽轴两侧排着羽枝
  feather: () => `${hang(11)}
    <path d="M20 11c-3.8 3.4-5.8 7.8-5.8 12.6 0 6 2.3 10.8 5.8 13.8 3.5-3 5.8-7.8 5.8-13.8C25.8 18.8 23.8 14.4 20 11Z" ${STROKE.face}/>
    <path d="M20 12.6v24.6" ${STROKE.line}/>
    <path d="M20 17.6l-2.9 3.4M20 17.6l2.9 3.4M20 24.4l-3.6 4.2M20 24.4l3.6 4.2M20 31.2l-2.9 3.4M20 31.2l2.9 3.4" ${STROKE.line}/>
    <path d="M17.6 16.6c-1 1.8-1.6 3.8-1.8 5.6" ${STROKE.shine}/>`,

  // 风车：四片叶子绕着铜钉，穿在一根细竹签上
  pinwheel: () => `${hang(8, false)}
    <path d="M20 8v32" ${STROKE.line}/>
    <g transform="translate(20 16)">
      <path d="M0 0v-8.6l5.8 3z" ${STROKE.face}/>
      <path d="M0 0h8.6l-3 5.8z" ${STROKE.shade}/>
      <path d="M0 0v8.6l-5.8-3z" ${STROKE.face}/>
      <path d="M0 0h-8.6l3-5.8z" ${STROKE.shade}/>
      <circle cx="0" cy="0" r="1.4" ${STROKE.bead}/>
    </g>
    <circle cx="20" cy="41.6" r="2" ${STROKE.bead}/>`,

  // 铃兰：细茎垂下三只小钟花
  lily: () => `${hang(6, false)}
    <path d="M20 6c-.4 8-2.6 12.4-6.8 15.6M20 6c.4 8 2.6 12.4 6.8 15.6M20 6v21.4" ${STROKE.line}/>
    <g transform="translate(13.2 23.4) rotate(-16)">
      <path d="M0-3.6c-2.1 0-3.4 1.9-3.4 3.8 0 1.6 1.6 2.6 3.4 2.6s3.4-1 3.4-2.6c0-1.9-1.3-3.8-3.4-3.8Z" ${STROKE.face}/>
    </g>
    <g transform="translate(26.8 23.4) rotate(16)">
      <path d="M0-3.6c-2.1 0-3.4 1.9-3.4 3.8 0 1.6 1.6 2.6 3.4 2.6s3.4-1 3.4-2.6c0-1.9-1.3-3.8-3.4-3.8Z" ${STROKE.shade}/>
    </g>
    <g transform="translate(20 32)">
      <path d="M0-3.8c-2.2 0-3.6 2-3.6 4 0 1.7 1.7 2.8 3.6 2.8s3.6-1.1 3.6-2.8c0-2-1.4-4-3.6-4Z" ${STROKE.face}/>
      <path d="M-1.6-1.4c-.4.7-.6 1.4-.6 2.2" ${STROKE.shine}/>
    </g>`,

  // 小鱼：圆身、扇尾，从背上垂下来
  fish: () => `${hang(13)}
    <path d="M20 13v6.4" ${STROKE.line}/>
    <path d="M11.8 26.6c0-4.2 3.8-7.4 8.6-7.4 3.8 0 6.8 1.7 8.6 3.9l5.2-3.5c-.7 2.8-.7 5 0 7.6l-5.4-3.2c-1.8 2.1-4.8 3.3-8.4 3.3-4.8 0-8.6-3.2-8.6-7.3Z" ${STROKE.face}/>
    <path d="M19.4 20.4c1.1 3.6 1.1 7.8 0 11.4" ${STROKE.line}/>
    <circle cx="15" cy="24.4" r=".95" fill="var(--chime-ink)"/>
    <path d="M14.6 19.6c-1.4 1.8-2.2 4-2.4 6.4" ${STROKE.shine}/>`,

  // 月亮：一弯月牙，凹面朝右
  moon: () => `${hang(13)}
    <path d="M24.6 13.4a9.8 9.8 0 1 0 0 19.6 10.6 10.6 0 0 1 0-19.6Z" ${STROKE.face}/>
    <path d="M19.4 19.6c-1.4 2.2-1.6 5.6-.4 8.2" ${STROKE.shine}/>`,
};

/* ---------- 原版风格：青玻璃 + 黄铜 + 银杏纹 ---------- */

const brass = (uid) => `url(#b${uid})`;

function glassDefs(uid) {
  return `<defs>
    <radialGradient id="g${uid}" cx="33%" cy="20%" r="90%">
      <stop offset="0" style="stop-color:#ffffff;stop-opacity:.8"/>
      <stop offset=".26" style="stop-color:var(--chime-c);stop-opacity:.86"/>
      <stop offset=".64" style="stop-color:var(--chime-a);stop-opacity:.82"/>
      <stop offset="1" style="stop-color:var(--chime-b);stop-opacity:.94"/>
    </radialGradient>
    <linearGradient id="r${uid}" x1=".1" y1="0" x2=".9" y2="1">
      <stop offset="0" style="stop-color:#ffffff;stop-opacity:.9"/>
      <stop offset=".5" style="stop-color:#ffffff;stop-opacity:0"/>
    </linearGradient>
    <linearGradient id="b${uid}" x1="0" y1="0" x2=".85" y2="1">
      <stop offset="0" style="stop-color:#fbeec6"/>
      <stop offset=".38" style="stop-color:#d9b166"/>
      <stop offset=".72" style="stop-color:#b98f3f"/>
      <stop offset="1" style="stop-color:#8d6a2b"/>
    </linearGradient>
  </defs>`;
}

// 银杏叶：扇形叶面带中缝，原版玻璃上那枚金箔纹样
const ginkgo = (x, y, s, rot = 0, opacity = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" opacity="${opacity}">
  <path d="M-3.4-9.9Q-1-8.6 0-9.2 1-8.6 3.4-9.9 3.7-6.3 0-4.4-3.7-6.3-3.4-9.9Z" fill="#e8c268" stroke="#b58a34" stroke-width=".28" stroke-linejoin="round"/>
  <path d="M0 0V-4.4" stroke="#b58a34" stroke-width=".42" fill="none"/>
  <path d="M0-4.6V-8.6" stroke="#b58a34" stroke-width=".24" opacity=".7"/>
</g>`;

const rod = (uid, d, w = 1.3) => `<path d="${d}" fill="none" stroke="${brass(uid)}" stroke-width="${w}" stroke-linecap="round"/>`;
const loop = (uid) => `<circle cx="20" cy="4" r="2.1" fill="none" stroke="${brass(uid)}" stroke-width="1.1"/>`;

function glassBell(uid, shape) {
  const body = `fill="url(#g${uid})" stroke="${brass(uid)}" stroke-width="1.2" stroke-linejoin="round"`;
  const rim = (d) => `<path d="${d}" fill="none" stroke="url(#r${uid})" stroke-width="1.5" stroke-linecap="round"/>`;
  const spark = (cx, cy, rx, ry, rot) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".62"/>`;

  if (shape === 'orb') {
    // 圆球玻璃铃：铜盖、内部铜锤、底口铜圈
    return `${rod(uid, 'M20 0v11')}${loop(uid)}
      <path d="M13.8 11.6h12.4" stroke="${brass(uid)}" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="20" cy="25.4" r="12.4" ${body}/>
      ${rim('M9.6 20.4a11.4 11.4 0 0 1 10.2-9.2')}
      ${spark(14.2, 18.6, 2.6, 4.2, -24)}
      <circle cx="20" cy="29" r="3.1" fill="${brass(uid)}" opacity=".92"/>
      <circle cx="19" cy="27.9" r=".85" fill="#fff8e2" opacity=".8"/>
      <ellipse cx="20" cy="35.6" rx="6" ry="2" fill="${brass(uid)}"/>
      <ellipse cx="20" cy="35" rx="6" ry="1.4" fill="#f7e3b0" opacity=".4"/>
      ${ginkgo(26.2, 28.8, .7, 12)}
      ${rod(uid, 'M20 36.2v8.2')}
      <circle cx="20" cy="46.6" r="2" fill="${brass(uid)}"/>`;
  }

  if (shape === 'drop') {
    // 水滴玻璃铃：收颈、垂肚，铜口与底圈各一道
    return `${rod(uid, 'M20 0v9.2')}${loop(uid)}
      <path d="M16.4 9.8h7.2" stroke="${brass(uid)}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M20 9.8c3.4 0 4.6 6.4 6.6 10.8 2.6 3.6 2.8 6 2.8 8 0 6-4.2 9.6-9.4 9.6s-9.4-3.6-9.4-9.6c0-2 .2-4.4 2.8-8C15.4 16.2 16.6 9.8 20 9.8Z" ${body}/>
      ${rim('M14.2 19.4c1-3.2 2-5.6 3.6-7.6')}
      ${spark(16.2, 24.4, 2.2, 4, -12)}
      <circle cx="20" cy="30.2" r="2.7" fill="${brass(uid)}" opacity=".92"/>
      <circle cx="19.1" cy="29.2" r=".78" fill="#fff8e2" opacity=".8"/>
      <ellipse cx="20" cy="35.6" rx="6.4" ry="2.1" fill="${brass(uid)}"/>
      ${ginkgo(23.8, 29.6, .62, 18)}
      ${rod(uid, 'M20 37.6v6.4')}
      <circle cx="20" cy="46.2" r="2" fill="${brass(uid)}"/>`;
  }

  // fan：一片折扇玻璃，铰口在上，扇面垂下
  return `${rod(uid, 'M20 0v9.8')}${loop(uid)}
    <path d="M20 10 6.8 26.8Q20 43.6 33.2 26.8Z" ${body}/>
    <path d="M20 10 6.8 26.8Q20 43.6 33.2 26.8" fill="none" stroke="${brass(uid)}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M13.6 21.4Q20 26.8 26.4 21.4" fill="none" stroke="#fff" stroke-width="2.4" opacity=".4" stroke-linecap="round"/>
    <path d="M20 10.8 12.4 28.6M20 10.8l7.6 17.8M20 10.8v26.4" fill="none" stroke="#a9803a" stroke-width=".6" opacity=".6"/>
    <path d="M9.8 27.2Q20 42 30.2 27.2" fill="none" stroke="url(#r${uid})" stroke-width="1.4"/>
    <path d="M16.6 12.2h6.8" stroke="${brass(uid)}" stroke-width="2" stroke-linecap="round"/>
    ${ginkgo(20, 25.2, .58, 0, .95)}
    ${rod(uid, 'M20 35.4v3.8')}
    <circle cx="20" cy="41.6" r="2.3" fill="${brass(uid)}"/>`;
}

function hash(text, seed = 0) {
  let value = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function svgFor(shape, uid) {
  const wrapper = (inner) => `<svg viewBox="0 0 40 64" role="presentation" focusable="false" aria-hidden="true">${inner}</svg>`;
  if (!GLASS_SHAPES.has(shape)) return wrapper(DRAW[shape]());
  return wrapper(`${glassDefs(uid)}${shape === 'classic'
    ? '<image href="./wind-chime.webp" x="5.3" y="2" width="29.4" height="44.1" preserveAspectRatio="xMidYMid meet"/>'
    : glassBell(uid, shape)}`);
}

// 弹窗里的样式清单，顺序就是挑选面板的顺序。
export const CHIME_STYLES = SHAPES.map(key => ({ key, name: NAMES[key] }));
export const isChimeShape = value => SHAPES.includes(value);

// 挑选面板的缩略图：统一用第一套配色，这样比较的是造型而不是颜色。
export function chimePreview(shape) {
  if (!isChimeShape(shape)) return null;
  const glass = GLASS_SHAPES.has(shape);
  return {
    shape,
    colors: (glass ? GLASS_PALETTES : PALETTES)[0],
    svg: svgFor(shape, `p${shape}`),
  };
}

export function chimeArt(id, slot, seed, preferred) {
  const key = String(id ?? '');
  // 造型：挑过就用挑的；没挑过按挂位 + 花园种子轮转。
  // 六只挂满时取到的是六个连续下标，必然不重样；不同花园从不同造型起手。
  const index = Number.isInteger(slot) ? slot : hash(key);
  const turn = hash(String(seed ?? ''), 0x2f1d) % SHAPES.length;
  const shape = isChimeShape(preferred) ? preferred : SHAPES[(index + turn) % SHAPES.length];
  const glass = GLASS_SHAPES.has(shape);
  const pool = glass ? GLASS_PALETTES : PALETTES;
  const palette = pool[hash(key, 0x9e37) % pool.length];
  const tag = TAGS[hash(key, 0x51ed) % TAGS.length];
  return { shape, tag, colors: palette, svg: svgFor(shape, `${shape[0]}${hash(key).toString(36)}`) };
}
