// 小动物：小鸟、蝴蝶、毛绒小狗、小猫、熊猫、卡皮巴拉、水獭（多姿态 Sprite + 真实自主行为）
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

// ---- 毛绒玩偶风：大头小身、蓬松绒边、亮晶晶的豆豆眼、腮红、多姿态 Sprite ----
const DEFS_SVG = `<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs>
  <filter id="fuzz" x="-15%" y="-15%" width="130%" height="130%">
    <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="3" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <radialGradient id="g-dog" cx="40%" cy="32%" r="68%"><stop offset="0%" stop-color="#f5cc96"/><stop offset="60%" stop-color="#d89b58"/><stop offset="100%" stop-color="#b47438"/></radialGradient>
  <radialGradient id="g-dogdark" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#b97b44"/><stop offset="100%" stop-color="#8c5629"/></radialGradient>
  <radialGradient id="g-cream" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#fff8ec"/><stop offset="100%" stop-color="#f0dab8"/></radialGradient>
  <radialGradient id="g-cat" cx="40%" cy="32%" r="68%"><stop offset="0%" stop-color="#cfd4dd"/><stop offset="60%" stop-color="#a2a9b6"/><stop offset="100%" stop-color="#7e8592"/></radialGradient>
  <radialGradient id="g-white" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#f3f0e8"/><stop offset="100%" stop-color="#ded8cc"/></radialGradient>
  <radialGradient id="g-black" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#4b4952"/><stop offset="65%" stop-color="#2c2a30"/><stop offset="100%" stop-color="#1b191e"/></radialGradient>
  <radialGradient id="g-cap" cx="40%" cy="32%" r="68%"><stop offset="0%" stop-color="#d59f6d"/><stop offset="60%" stop-color="#b67f4c"/><stop offset="100%" stop-color="#905e34"/></radialGradient>
  <radialGradient id="g-capdark" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#ac7648"/><stop offset="100%" stop-color="#80512c"/></radialGradient>
  <radialGradient id="g-otter" cx="40%" cy="32%" r="68%"><stop offset="0%" stop-color="#ae7954"/><stop offset="60%" stop-color="#8a5837"/><stop offset="100%" stop-color="#683e24"/></radialGradient>
  <radialGradient id="g-otterdark" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#7f5031"/><stop offset="100%" stop-color="#58341c"/></radialGradient>
</defs></svg>`;

const eye = (x, y, r = 3.2) => `<g transform="translate(${x} ${y})"><g class="eye"><ellipse rx="${r}" ry="${r * 1.15}" fill="#1d1a1f"/><circle cx="${-r * .3}" cy="${-r * .4}" r="${r * .38}" fill="#fff"/><circle cx="${r * .35}" cy="${r * .4}" r="${r * .2}" fill="#fff"/></g></g>`;
const happyEye = (x, y, color = '#2b2420') => `<path d="M${x - 3.5} ${y + 1}q3.5-4.5 7 0" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`;
const sleepEye = (x, y, color = '#2b2420') => `<path d="M${x - 3.5} ${y}q3.5 3.2 7 0" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="2.7" fill="#ff8fa8" opacity=".45"/><ellipse class="cheek" cx="${x}" cy="${y}" rx="4.6" ry="3" fill="#ff6f93"/>`;
const shadow = (cx, cy, rx) => `<ellipse class="pet-shadow" cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * .13}" fill="#1d2b2230"/>`;
const stitch = d => `<path d="${d}" fill="none" stroke="#00000026" stroke-width=".8" stroke-dasharray="1.6 1.6" stroke-linecap="round"/>`;
const fuzz = inner => `<g filter="url(#fuzz)">${inner}</g>`;

Object.assign(art, {
  dog: `<svg class="pose pose-default" viewBox="0 0 80 84" aria-hidden="true">${shadow(40, 82, 28)}
    <path class="tail dog-tail" d="M58 70C72 68 76 54 70 46" fill="none" stroke="#d49a5a" stroke-width="9" stroke-linecap="round" filter="url(#fuzz)"/>
    ${fuzz(`<ellipse cx="40" cy="65" rx="21" ry="16" fill="url(#g-dog)"/><ellipse cx="40" cy="69" rx="11" ry="9" fill="url(#g-cream)"/>
      <ellipse class="paw-l" cx="29" cy="78" rx="8" ry="5.5" fill="url(#g-cream)"/><ellipse class="paw-r" cx="51" cy="78" rx="8" ry="5.5" fill="url(#g-cream)"/>`)}
    ${stitch('M40 56V80')}
    <g class="head">
      ${fuzz(`<ellipse class="ear-l" cx="17" cy="30" rx="8.5" ry="16" transform="rotate(16 17 30)" fill="url(#g-dogdark)"/><ellipse class="ear-r" cx="63" cy="30" rx="8.5" ry="16" transform="rotate(-16 63 30)" fill="url(#g-dogdark)"/>
        <ellipse cx="40" cy="38" rx="27" ry="23" fill="url(#g-dog)"/><ellipse cx="53" cy="31" rx="8.5" ry="8" fill="#b97a44" opacity=".75"/>
        <ellipse cx="40" cy="47" rx="13" ry="9.5" fill="url(#g-cream)"/>`)}
      ${eye(29, 37)}${eye(51, 37)}
      <ellipse cx="40" cy="42.5" rx="4.4" ry="3.2" fill="#2b2420"/><ellipse cx="38.8" cy="41.4" rx="1.4" ry=".8" fill="#fff" opacity=".8"/>
      <path d="M40 45.5v2.5M40 48q-3.4 3.4-6.4 0M40 48q3.4 3.4 6.4 0" fill="none" stroke="#6b4328" stroke-width="1.3" stroke-linecap="round"/>
      <ellipse class="tongue" cx="40" cy="53" rx="3" ry="3.6" fill="#ff8fa0"/>
      ${blush(21, 46)}${blush(59, 46)}
    </g></svg>
  <svg class="pose pose-roll" viewBox="0 0 92 76" aria-hidden="true">${shadow(46, 72, 36)}
    <g class="roll-body">
      <path class="tail dog-tail" d="M74 56C86 52 88 40 80 34" fill="none" stroke="#d49a5a" stroke-width="8" stroke-linecap="round" filter="url(#fuzz)"/>
      ${fuzz(`<ellipse cx="54" cy="50" rx="25" ry="16" fill="url(#g-dog)"/>
        <ellipse cx="54" cy="48" rx="16" ry="10" fill="url(#g-cream)"/>
        <ellipse class="kick-a" cx="44" cy="32" rx="6.5" ry="9" transform="rotate(-18 44 32)" fill="url(#g-cream)"/>
        <ellipse class="kick-b" cx="62" cy="31" rx="6.5" ry="9" transform="rotate(14 62 31)" fill="url(#g-cream)"/>
        <ellipse class="kick-b" cx="38" cy="60" rx="7" ry="5.5" fill="url(#g-cream)"/>
        <ellipse class="kick-a" cx="68" cy="58" rx="7" ry="5.5" fill="url(#g-cream)"/>`)}
      ${stitch('M40 48H68')}
      <g class="head">
        ${fuzz(`<ellipse cx="14" cy="48" rx="13" ry="7" transform="rotate(-22 14 48)" fill="url(#g-dogdark)"/>
          <ellipse cx="32" cy="24" rx="12" ry="6.5" transform="rotate(24 32 24)" fill="url(#g-dogdark)"/>
          <ellipse cx="26" cy="40" rx="21" ry="18" transform="rotate(-20 26 40)" fill="url(#g-dog)"/>
          <ellipse cx="29" cy="44" rx="10" ry="7.5" fill="url(#g-cream)"/>`)}
        ${happyEye(20, 35)}${happyEye(33, 33)}
        <ellipse cx="28" cy="41" rx="3.8" ry="2.8" fill="#2b2420"/>
        <ellipse cx="32" cy="48" rx="2.8" ry="3.4" transform="rotate(-15 32 48)" fill="#ff8fa0"/>
        ${blush(16, 42)}${blush(38, 40)}
      </g>
    </g></svg>
  <svg class="pose pose-nap" viewBox="0 0 88 68" aria-hidden="true">${shadow(44, 65, 34)}
    <g class="nap-body">
      ${fuzz(`<ellipse cx="48" cy="48" rx="28" ry="15" fill="url(#g-dog)"/>
        <ellipse cx="28" cy="42" rx="19" ry="15" fill="url(#g-dog)"/>
        <ellipse cx="15" cy="46" rx="7" ry="11" transform="rotate(18 15 46)" fill="url(#g-dogdark)"/>
        <ellipse cx="41" cy="42" rx="7" ry="11" transform="rotate(-18 41 42)" fill="url(#g-dogdark)"/>
        <ellipse cx="28" cy="48" rx="10" ry="6" fill="url(#g-cream)"/>
        <ellipse cx="21" cy="58" rx="7.5" ry="4.5" fill="url(#g-cream)"/><ellipse cx="36" cy="58" rx="7.5" ry="4.5" fill="url(#g-cream)"/>`)}
      <path class="tail dog-tail" d="M72 48C82 46 82 36 74 34" fill="none" stroke="#d49a5a" stroke-width="7" stroke-linecap="round" filter="url(#fuzz)"/>
      ${sleepEye(21, 41)}${sleepEye(34, 41)}
      <ellipse cx="28" cy="46" rx="3.6" ry="2.5" fill="#2b2420"/>
      ${blush(17, 47)}${blush(39, 47)}
    </g></svg>`,

  cat: `<svg class="pose pose-default" viewBox="0 0 80 84" aria-hidden="true">${shadow(40, 82, 27)}
    <path class="tail cat-tail" d="M58 72C78 74 78 50 66 44" fill="none" stroke="#9aa1ad" stroke-width="9" stroke-linecap="round" filter="url(#fuzz)"/>
    ${fuzz(`<ellipse cx="40" cy="66" rx="20" ry="15.5" fill="url(#g-cat)"/><ellipse cx="40" cy="70" rx="10.5" ry="8.5" fill="url(#g-cream)"/>
      <ellipse class="paw-l" cx="30" cy="78" rx="7.5" ry="5.2" fill="url(#g-cat)"/><ellipse class="paw-r" cx="50" cy="78" rx="7.5" ry="5.2" fill="url(#g-cat)"/>`)}
    ${stitch('M40 58V80')}
    <g class="head">
      ${fuzz(`<path d="M13 28L16 5Q18 2 21 4L35 17Z" fill="url(#g-cat)"/><path d="M67 28L64 5Q62 2 59 4L45 17Z" fill="url(#g-cat)"/>
        <path d="M18 22L19 10 29 18Z" fill="#ffb3c0"/><path d="M62 22L61 10 51 18Z" fill="#ffb3c0"/>
        <ellipse cx="40" cy="39" rx="28" ry="22" fill="url(#g-cat)"/><ellipse cx="40" cy="48" rx="10" ry="6.5" fill="url(#g-cream)"/>`)}
      <path d="M34 20q1.5 5 0 9M40 18v10M46 20q-1.5 5 0 9" fill="none" stroke="#7f8692" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
      ${eye(28, 38, 3.5)}${eye(52, 38, 3.5)}
      <path d="M37.4 44h5.2L40 47Z" fill="#ff8fa0"/>
      <path d="M40 47q-2.6 3-5.4 .6M40 47q2.6 3 5.4 .6" fill="none" stroke="#7a5560" stroke-width="1.1" stroke-linecap="round"/>
      <ellipse class="cat-tongue" cx="40" cy="51.5" rx="2.3" ry="2.8" fill="#ff8fa8"/>
      <path d="M21 44l-11-2.5M21 47.5l-11 2.5M59 44l11-2.5M59 47.5l11 2.5" stroke="#fff" stroke-width="1" opacity=".85" stroke-linecap="round"/>
      ${blush(19, 47)}${blush(61, 47)}
    </g>
    <g class="groom-paw">
      <ellipse cx="52" cy="64" rx="6.2" ry="5.5" fill="url(#g-cat)"/>
      <ellipse cx="52" cy="63" rx="3.4" ry="2.6" fill="#ffb3c0"/>
    </g></svg>
  <svg class="pose pose-roll" viewBox="0 0 92 76" aria-hidden="true">${shadow(46, 72, 35)}
    <g class="roll-body">
      <path class="tail cat-tail" d="M74 56C88 54 88 38 78 34" fill="none" stroke="#9aa1ad" stroke-width="8" stroke-linecap="round" filter="url(#fuzz)"/>
      ${fuzz(`<ellipse cx="54" cy="50" rx="24" ry="15.5" fill="url(#g-cat)"/>
        <ellipse cx="54" cy="48" rx="15" ry="9.5" fill="url(#g-cream)"/>
        <g class="kick-a"><ellipse cx="44" cy="31" rx="6" ry="8.5" transform="rotate(-16 44 31)" fill="url(#g-cat)"/><ellipse cx="44" cy="27" rx="3.2" ry="2.4" fill="#ffb3c0"/></g>
        <g class="kick-b"><ellipse cx="62" cy="30" rx="6" ry="8.5" transform="rotate(14 62 30)" fill="url(#g-cat)"/><ellipse cx="62" cy="26" rx="3.2" ry="2.4" fill="#ffb3c0"/></g>
        <ellipse class="kick-b" cx="40" cy="60" rx="6.5" ry="5" fill="url(#g-cat)"/>
        <ellipse class="kick-a" cx="68" cy="59" rx="6.5" ry="5" fill="url(#g-cat)"/>`)}
      ${stitch('M42 48H66')}
      <g class="head">
        ${fuzz(`<path d="M10 38L4 22L20 26Z" fill="url(#g-cat)"/><path d="M26 22L34 8L38 24Z" fill="url(#g-cat)"/>
          <ellipse cx="26" cy="40" rx="21" ry="17" transform="rotate(-18 26 40)" fill="url(#g-cat)"/>
          <ellipse cx="28" cy="45" rx="8.5" ry="5.5" fill="url(#g-cream)"/>`)}
        ${happyEye(20, 35)}${happyEye(33, 33)}
        <path d="M25 41h4l-2 2.5Z" fill="#ff8fa0"/>
        <path d="M27 43.5q-2 2.4-4 .4M27 43.5q2 2.4 4 .4" fill="none" stroke="#7a5560" stroke-width="1.1" stroke-linecap="round"/>
        ${blush(15, 42)}${blush(37, 40)}
      </g>
    </g></svg>
  <svg class="pose pose-nap" viewBox="0 0 84 66" aria-hidden="true">${shadow(42, 62, 32)}
    <g class="nap-body">
      ${fuzz(`<ellipse cx="42" cy="44" rx="28" ry="17" fill="url(#g-cat)"/>
        <path d="M18 30L18 14L29 24Z" fill="url(#g-cat)"/><path d="M46 24L57 14L57 30Z" fill="url(#g-cat)"/>
        <path d="M20 26L20 18L26 23Z" fill="#ffb3c0"/><path d="M55 26L55 18L49 23Z" fill="#ffb3c0"/>
        <ellipse cx="38" cy="40" rx="20" ry="15" fill="url(#g-cat)"/>`)}
      <path class="tail cat-tail" d="M62 48C72 54 44 60 28 54" fill="none" stroke="#9aa1ad" stroke-width="8" stroke-linecap="round" filter="url(#fuzz)"/>
      ${sleepEye(30, 39)}${sleepEye(45, 39)}
      <path d="M35.5 44h4l-2 2.4Z" fill="#ff8fa0"/>
      ${blush(24, 44)}${blush(51, 44)}
    </g></svg>`,

  panda: `<svg class="pose pose-default" viewBox="0 0 80 84" aria-hidden="true">${shadow(40, 82, 28)}
    ${fuzz(`<ellipse cx="40" cy="65" rx="22" ry="16.5" fill="url(#g-white)"/>
      <ellipse class="paw-l" cx="27" cy="78" rx="9" ry="6" fill="url(#g-black)"/><ellipse class="paw-r" cx="53" cy="78" rx="9" ry="6" fill="url(#g-black)"/>
      <ellipse class="arm arm-l" cx="17" cy="64" rx="7.5" ry="13" transform="rotate(14 17 64)" fill="url(#g-black)"/><ellipse class="arm arm-r" cx="63" cy="64" rx="7.5" ry="13" transform="rotate(-14 63 64)" fill="url(#g-black)"/>`)}
    ${stitch('M40 56V78')}
    <g class="bamboo">
      <path d="M58 64L68 42" stroke="#5b9b49" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M64 50q6-5 9-1-4 4-9 1Z" fill="#77b85e"/>
    </g>
    <g class="head">
      ${fuzz(`<circle cx="19" cy="18" r="10" fill="url(#g-black)"/><circle cx="61" cy="18" r="10" fill="url(#g-black)"/>
        <ellipse cx="40" cy="39" rx="28" ry="23" fill="url(#g-white)"/>
        <ellipse cx="28" cy="38" rx="7.5" ry="10" transform="rotate(22 28 38)" fill="url(#g-black)"/><ellipse cx="52" cy="38" rx="7.5" ry="10" transform="rotate(-22 52 38)" fill="url(#g-black)"/>`)}
      <circle cx="29" cy="37.5" r="3.9" fill="#fff"/><circle cx="51" cy="37.5" r="3.9" fill="#fff"/>
      ${eye(29.4, 37.8, 2.6)}${eye(50.6, 37.8, 2.6)}
      <ellipse cx="40" cy="47" rx="4.6" ry="3.3" fill="#26252a"/><ellipse cx="38.7" cy="45.9" rx="1.5" ry=".8" fill="#fff" opacity=".7"/>
      <path d="M40 50q-3.6 3.6-7 0M40 50q3.6 3.6 7 0" fill="none" stroke="#26252a" stroke-width="1.3" stroke-linecap="round"/>
      ${blush(19, 49)}${blush(61, 49)}
    </g></svg>
  <svg class="pose pose-roll" viewBox="0 0 92 76" aria-hidden="true">${shadow(46, 72, 36)}
    <g class="roll-body">
      ${fuzz(`<ellipse cx="54" cy="50" rx="25" ry="17" fill="url(#g-white)"/>
        <ellipse class="kick-a" cx="44" cy="30" rx="7" ry="9.5" transform="rotate(-16 44 30)" fill="url(#g-black)"/>
        <ellipse class="kick-b" cx="62" cy="29" rx="7" ry="9.5" transform="rotate(14 62 29)" fill="url(#g-black)"/>
        <ellipse class="kick-b" cx="42" cy="61" rx="8" ry="6" fill="url(#g-black)"/>
        <ellipse class="kick-a" cx="68" cy="60" rx="8" ry="6" fill="url(#g-black)"/>`)}
      ${stitch('M40 48H68')}
      <g class="head">
        ${fuzz(`<circle cx="10" cy="28" r="8" fill="url(#g-black)"/><circle cx="34" cy="18" r="8" fill="url(#g-black)"/>
          <ellipse cx="26" cy="40" rx="22" ry="18" transform="rotate(-18 26 40)" fill="url(#g-white)"/>
          <ellipse cx="18" cy="36" rx="6" ry="8" transform="rotate(10 18 36)" fill="url(#g-black)"/>
          <ellipse cx="33" cy="34" rx="6" ry="8" transform="rotate(-30 33 34)" fill="url(#g-black)"/>`)}
        ${happyEye(19, 36, '#fff')}${happyEye(33, 34, '#fff')}
        <ellipse cx="28" cy="43" rx="3.8" ry="2.8" fill="#26252a"/>
        ${blush(15, 45)}${blush(38, 43)}
      </g>
    </g></svg>`,

  capybara: `<svg class="pose pose-default" viewBox="0 0 104 72" aria-hidden="true">${shadow(52, 70, 40)}
    ${fuzz(`<ellipse cx="42" cy="50" rx="35" ry="19" fill="url(#g-cap)"/>
      <ellipse class="paw-l" cx="22" cy="65" rx="7.5" ry="6" fill="url(#g-capdark)"/><ellipse class="paw-r" cx="58" cy="65" rx="7.5" ry="6" fill="url(#g-capdark)"/>
      <ellipse cx="42" cy="58" rx="22" ry="10" fill="#d7ab7c" opacity=".55"/>`)}
    ${stitch('M18 46Q42 36 66 46')}
    <g class="head">
      ${fuzz(`<ellipse cx="62" cy="22" rx="5" ry="4.4" fill="url(#g-capdark)"/>
        <ellipse cx="74" cy="39" rx="25" ry="21" fill="url(#g-cap)"/>
        <ellipse cx="91" cy="44" rx="13" ry="11" fill="url(#g-capdark)"/>`)}
      <g class="orange">
        <circle cx="77" cy="14" r="7.2" fill="#ffb02e"/><circle cx="75" cy="12" r="2" fill="#ffd77a"/>
        <path d="M77 7q2-4 6-3-1 4-6 3Z" fill="#5fa04e"/>
      </g>
      ${eye(79, 34, 3.4)}
      <ellipse cx="99" cy="40" rx="3.6" ry="2.8" fill="#2b2420"/><ellipse cx="98" cy="39" rx="1.2" ry=".7" fill="#fff" opacity=".8"/>
      <path d="M88 51q4 3.4 8.4 0" fill="none" stroke="#5c3a20" stroke-width="1.4" stroke-linecap="round"/>
      ${blush(86, 44)}
    </g></svg>`,

  otter: `<svg class="pose pose-default" viewBox="0 0 80 68" aria-hidden="true">
    <ellipse class="ripple-a" cx="40" cy="58" rx="36" ry="7" fill="#ffffff55"/><ellipse class="ripple-b" cx="40" cy="58" rx="26" ry="5" fill="#ffffff66"/>
    <path class="tail" d="M16 52C2 52 0 38 8 33" fill="none" stroke="#7a4e30" stroke-width="8" stroke-linecap="round" filter="url(#fuzz)"/>
    ${fuzz(`<ellipse cx="40" cy="52" rx="24" ry="13" fill="url(#g-otter)"/><ellipse cx="40" cy="54" rx="14" ry="9" fill="url(#g-cream)" opacity=".85"/>`)}
    <g class="head">
      ${fuzz(`<circle cx="23" cy="14" r="5" fill="url(#g-otterdark)"/><circle cx="57" cy="14" r="5" fill="url(#g-otterdark)"/>
        <ellipse cx="40" cy="30" rx="23" ry="19" fill="url(#g-otter)"/><ellipse cx="40" cy="37" rx="14" ry="10.5" fill="url(#g-cream)"/>`)}
      ${eye(29, 28, 3.3)}${eye(51, 28, 3.3)}
      <ellipse cx="40" cy="33.5" rx="4.4" ry="3.2" fill="#2b2420"/><ellipse cx="38.8" cy="32.4" rx="1.4" ry=".8" fill="#fff" opacity=".8"/>
      <path d="M40 36.5v2M40 38.5q-3.4 3.6-6.6 0M40 38.5q3.4 3.6 6.6 0" fill="none" stroke="#6b4328" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M28 36l-10-2M28 39l-10 2.5M52 36l10-2M52 39l10 2.5" stroke="#fff" stroke-width="1" opacity=".85" stroke-linecap="round"/>
      ${blush(22, 36)}${blush(58, 36)}
    </g>
    ${fuzz(`<ellipse class="paw-l" cx="31" cy="50" rx="6.5" ry="5" fill="url(#g-otterdark)"/><ellipse class="paw-r" cx="49" cy="50" rx="6.5" ry="5" fill="url(#g-otterdark)"/>`)}
  </svg>
  <svg class="pose pose-roll" viewBox="0 0 92 68" aria-hidden="true">
    <ellipse class="ripple-a" cx="46" cy="56" rx="40" ry="7" fill="#ffffff55"/><ellipse class="ripple-b" cx="46" cy="56" rx="28" ry="5" fill="#ffffff66"/>
    <g class="roll-body">
      <path class="tail" d="M74 48C86 48 88 36 80 32" fill="none" stroke="#7a4e30" stroke-width="7" stroke-linecap="round" filter="url(#fuzz)"/>
      ${fuzz(`<ellipse cx="52" cy="46" rx="24" ry="13" fill="url(#g-otter)"/>
        <ellipse cx="52" cy="44" rx="15" ry="8.5" fill="url(#g-cream)" opacity=".9"/>
        <ellipse class="kick-a" cx="42" cy="31" rx="5.5" ry="6.5" fill="url(#g-otterdark)"/>
        <ellipse class="kick-b" cx="62" cy="31" rx="5.5" ry="6.5" fill="url(#g-otterdark)"/>`)}
      <circle cx="52" cy="37" r="4.5" fill="#ffd2dc"/><path d="M48 39h8l-4 3Z" fill="#f2a7b8"/>
      <g class="head">
        ${fuzz(`<circle cx="14" cy="24" r="4.5" fill="url(#g-otterdark)"/><circle cx="34" cy="22" r="4.5" fill="url(#g-otterdark)"/>
          <ellipse cx="26" cy="37" rx="18" ry="15" fill="url(#g-otter)"/><ellipse cx="26" cy="42" rx="11" ry="8" fill="url(#g-cream)"/>`)}
        ${happyEye(19, 34)}${happyEye(32, 34)}
        <ellipse cx="26" cy="39" rx="3.6" ry="2.6" fill="#2b2420"/>
        ${blush(14, 40)}${blush(37, 40)}
      </g>
    </g>
  </svg>`,
});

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
  { kind: 'dog', label: '小狗', x: 14, y: 6, facing: 1, width: 'clamp(3.4rem, 8vw, 5.2rem)', area: [6, 92, 2, 16] },
  { kind: 'panda', label: '熊猫', x: 27, y: 3, facing: 1, width: 'clamp(3.4rem, 8vw, 5rem)', area: [10, 88, 2, 13] },
  { kind: 'cat', label: '小猫', x: 82, y: 6, facing: -1, width: 'clamp(3.2rem, 7.5vw, 4.8rem)', area: [8, 94, 2, 16] },
  { kind: 'capybara', label: '卡皮巴拉', x: 68, y: 14, facing: -1, width: 'clamp(3.4rem, 8.5vw, 5.4rem)', area: [14, 88, 7, 17] },
  { kind: 'otter', label: '水獭', x: 18, y: 21, facing: 1, width: 'clamp(3rem, 7vw, 4.4rem)', area: [10, 88, 19.5, 22.5] },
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
  host.insertAdjacentHTML('afterbegin', DEFS_SVG);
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
    inner.innerHTML = art[config.kind];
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

  // ---- 动物自主行为决策（走动、追猫、追蝴蝶、舔爪、洗脸、露肚皮打滚、蜷缩睡觉、吃竹子、游泳等） ----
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
      if (roll < .52) { agent.mode = 'pose'; agent.timer = rand(3.2, 4.5); setPose(agent, 'lick'); return; }
      if (roll < .72) { agent.mode = 'pose'; agent.timer = rand(3.0, 4.2); setPose(agent, 'wash'); return; }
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
      if (roll < .32) { pickWalk(agent); return; }
      if (roll < .56) {
        agent.mode = 'pose'; agent.timer = rand(2.8, 3.8); setPose(agent, 'roll');
        hooks.fx?.burst(...center(agent.el), 'spark', 4);
        return;
      }
      if (roll < .82) { agent.mode = 'pose'; agent.timer = rand(3.8, 5.5); setPose(agent, 'snack'); return; }
      agent.mode = 'pose'; agent.timer = rand(4.0, 6.0); setPose(agent, 'nap'); return;
    }

    if (agent.kind === 'capybara') {
      if (roll < .30) { pickWalk(agent); return; }
      if (roll < .65) { agent.mode = 'pose'; agent.timer = rand(4.5, 7.0); setPose(agent, 'nap'); return; }
      agent.mode = 'idle'; agent.timer = rand(3.0, 5.0); setPose(agent, null); return;
    }

    if (agent.kind === 'otter') {
      if (roll < .52) { pickWalk(agent); return; }
      if (roll < .82) {
        agent.mode = 'pose'; agent.timer = rand(3.0, 4.0); setPose(agent, 'roll');
        hooks.ripple?.(...center(agent.el));
        return;
      }
      agent.mode = 'pose'; agent.timer = rand(3.0, 4.2); setPose(agent, 'wash'); return;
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
