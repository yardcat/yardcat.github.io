// 小卖部两件道具的手绘小图标，沿用风铃那套柔和渐变。
const uidOf = text => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0).toString(36);
};

const firework = uid => `
<svg viewBox="0 0 48 48" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="fw-body-${uid}" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#f6d9a2"/><stop offset=".55" stop-color="#e0a55c"/><stop offset="1" stop-color="#b4703a"/>
    </linearGradient>
    <radialGradient id="fw-glow-${uid}" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9a8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="27" cy="17" r="13" fill="url(#fw-glow-${uid})"/>
  <g stroke-linecap="round" fill="none">
    <g stroke="#e8a23c" stroke-width="1.5">
      <path d="M27 6.4v4.2M27 23.4v4.2M16.4 17h4.2M33.4 17h4.2"/>
      <path d="M19.5 9.5l3 3M31.5 21.5l3 3M34.5 9.5l-3 3M22.5 21.5l-3 3"/>
    </g>
    <g stroke="#e0728f" stroke-width="1.2" opacity=".95">
      <path d="M27 3.6v3.1M27 27.3v3.1M13.6 17h3.1M37.3 17h3.1"/>
      <path d="M17.5 7.5l2.2 2.2M34.3 24.3l2.2 2.2M36.5 7.5l-2.2 2.2M19.7 24.3l-2.2 2.2"/>
    </g>
  </g>
  <g fill="#fff6d8">
    <circle cx="27" cy="4.2" r="1.35"/><circle cx="27" cy="29.8" r="1.2"/>
    <circle cx="12.4" cy="17" r="1.2"/><circle cx="41.6" cy="17" r="1.35"/>
    <circle cx="15.4" cy="5.6" r="1"/><circle cx="38.6" cy="28.4" r="1"/>
    <circle cx="38.6" cy="5.6" r="1"/><circle cx="15.4" cy="28.4" r="1"/>
  </g>
  <circle cx="27" cy="17" r="2.6" fill="#fff3c4"/>
  <circle cx="27" cy="17" r="1.2" fill="#fffdf3"/>
  <g transform="rotate(24 27 17)">
    <path d="M14.6 43.4c-.5-3.4.4-7 2.5-9.8l4.3-5.6 3.4 2.6-3.6 6.1c-1.6 2.7-3.9 4.9-6.6 6.7Z" fill="url(#fw-body-${uid})" stroke="#a9682f" stroke-width=".7"/>
    <path d="M21.4 28 18 25.4l2.5-3.3 3.5 2.6-2.6 3.3Z" fill="#e2606f" stroke="#b04452" stroke-width=".6"/>
    <path d="M13.4 45.6c-1.9.5-3.7.4-5.4-.3 1-1.5 1.6-3.2 1.8-5 1.4 1.9 2.7 3.6 3.6 5.3Z" fill="#f0b45e" opacity=".9"/>
    <circle cx="15.8" cy="41.8" r="1" fill="#fff3c4"/>
  </g>
</svg>`;

const dogfood = uid => `
<svg viewBox="0 0 48 48" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="bowl-${uid}" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#fdf6e6"/><stop offset=".5" stop-color="#ecdcc0"/><stop offset="1" stop-color="#c9b291"/>
    </linearGradient>
    <linearGradient id="rim-${uid}" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#f7e3ae"/><stop offset=".5" stop-color="#d3ae67"/><stop offset="1" stop-color="#a9823c"/>
    </linearGradient>
  </defs>
  <g>
    <path d="M11 25h26c0 8.3-5.4 14-13 14S11 33.3 11 25Z" fill="url(#bowl-${uid})" stroke="#a68d6c" stroke-width=".9"/>
    <path d="M13.5 27.5h21c-.4 1.2-1 2.3-1.6 3.3H15.1c-.6-1-1.1-2.1-1.6-3.3Z" fill="#fffdf6" opacity=".55"/>
    <ellipse cx="24" cy="25" rx="13" ry="4.2" fill="url(#rim-${uid})" stroke="#9b7736" stroke-width=".7"/>
    <ellipse cx="24" cy="24.6" rx="10.6" ry="2.9" fill="#8b5e34"/>
    <g fill="#a9702f">
      <circle cx="18.4" cy="24.4" r="1.7"/><circle cx="22.4" cy="25.1" r="1.5"/>
      <circle cx="26.4" cy="24.3" r="1.8"/><circle cx="30" cy="25" r="1.4"/>
      <circle cx="20.6" cy="22.6" r="1.2"/><circle cx="25" cy="22.4" r="1.3"/><circle cx="28.8" cy="22.8" r="1.1"/>
    </g>
    <g fill="#c98c46">
      <circle cx="18.4" cy="23.7" r=".6"/><circle cx="26.4" cy="23.6" r=".6"/><circle cx="22.4" cy="24.4" r=".5"/>
    </g>
    <g transform="rotate(-18 31 15.4)">
      <path d="M31 10.6c1.3-1.3 3.3-1.2 4.4 0 1.1-1.2 3.1-1.3 4.4 0 1.3 1.3 1.2 3.3-.1 4.5l-4.3 4.1-4.4-4.1c-1.3-1.2-1.3-3.2 0-4.5Z" fill="#fffaf0" stroke="#c9bda2" stroke-width=".8"/>
      <path d="M33.2 12.1c.6-.7 1.7-.7 2.3 0" stroke="#ddd2b8" stroke-width=".7" fill="none" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;

const mahjongTicket = uid => `
<svg viewBox="0 0 48 48" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="tk-card-${uid}" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#fdf3d3"/><stop offset=".55" stop-color="#f2d699"/><stop offset="1" stop-color="#d5a95f"/>
    </linearGradient>
    <linearGradient id="tk-jade-${uid}" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#3f7a5d"/><stop offset="1" stop-color="#224a38"/>
    </linearGradient>
  </defs>
  <g transform="rotate(-8 24 24)">
    <path d="M7 14h34v6.2a3.8 3.8 0 0 0 0 7.6V34H7v-6.2a3.8 3.8 0 0 0 0-7.6V14Z" fill="url(#tk-card-${uid})" stroke="#9e7434" stroke-width="1.1"/>
    <path d="M18 15.5v17" stroke="#b58942" stroke-width="1" stroke-dasharray="2.4 2.2"/>
    <rect x="21.5" y="17.5" width="14.5" height="13" rx="2.2" fill="url(#tk-jade-${uid})" stroke="#d9b772" stroke-width=".8"/>
    <text x="28.7" y="26.5" text-anchor="middle" fill="#fff5d4" font-size="8.2" font-weight="700" font-family="serif">發</text>
    <circle cx="12.6" cy="24" r="2.2" fill="#e06b7d" opacity=".88"/>
    <circle cx="12.6" cy="24" r=".9" fill="#ffe7a8"/>
  </g>
</svg>`;

const shashaCall = uid => `
<svg viewBox="0 0 48 48" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="wx-bg-${uid}" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#a7f27b"/><stop offset="1" stop-color="#87dc56"/>
    </linearGradient>
  </defs>
  <path d="M8 13h28a4 4 0 0 1 4 4v5.2l4.5 2.3-4.5 2.3V31a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V17a4 4 0 0 1 4-4Z" fill="url(#wx-bg-${uid})" stroke="#6ebe40" stroke-width="1"/>
  <path d="M8 14.3h28a2.7 2.7 0 0 1 2.7 2.7v1" fill="none" stroke="#d8fcc0" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
  <text x="22" y="26.5" text-anchor="middle" fill="#172710" font-size="7.2" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">我想你了</text>
</svg>`;

const ART = { fireworks: firework, dogfood, 'mahjong-ticket': mahjongTicket, 'shasha-call': shashaCall };

export function shopArt(id) {
  const draw = ART[id];
  return draw ? draw(uidOf(id)) : '';
}
