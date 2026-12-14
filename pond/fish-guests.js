import { tau, ease, group, oval, pot, ring, pole, tube, bake } from './fish-models.js?v=1.0.0';

// 六位常客共用坐姿关节，头发、服饰和随身物件随订单轮换。
const costumes = [
  [0x306772, 0xe29c64, 0xede1c5],
  [0xd55853, 0xffc395, 0x3c2531],
  [0x3e776e, 0xf79434, 0x9f471e],
  [0x213d5d, 0xc07a4a, 0x382c2e],
  [0x798347, 0xf6b781, 0xb9b7ad],
  [0x2c9ca3, 0xe99860, 0x482a22],
];
const cream = 0xffe9b7, black = 0x251923, gold = 0xfbb537;

function flower(parent, x, y, z) {
  for (let i = 0; i < 5; i++) {
    const a = tau*i/5;
    oval(parent, 0xff736d, x+.054*Math.sin(a), y+.054*Math.cos(a), z, .038, .052, .029).rotation.z = -a;
  }
  oval(parent, gold, x, y, z+.03, .036, .036, .024);
}

function portrait(head, id, skin, hair) {
  const cat = id === 2;
  const face = group(head);
  oval(face, skin, 0, 0, 0, .318, .291, .28, 26);
  for (const s of [-1, 1]) {
    if (cat) {
      pot(face, skin, s*.214,.226,0,.012,.117,.31, 9).rotation.z = -s*.37;
      pot(face, 0xff957d, s*.218,.245,.048,.006,.066,.205, 8).rotation.z = -s*.37;
      oval(face, cream, s*.066,-.107,.235,.126,.094,.055);
      for (let j = -1; j <= 1; j++) {
        pole(face, 0x563224,[s*.154,-.104+j*.014,.28],[s*.418,-.098+j*.054,.273],.005,.002);
        if (s > 0) oval(face, hair, j*.062,.198,.194,.018,.083,.03).rotation.x = -.61;
      }
    } else {
      oval(face, skin, s*.306,-.028,0,.055,.081,.062);
      oval(face, hair, s*.261,.084,.044,.048,.154,.105).rotation.z = .2*s;
      tube(face,hair,[[s*.065,.051,.278],[s*.121,.073,.261],[s*.18,.053,.223]],.011,8);
    }
    oval(face, cat ? 0xffbc83 : 0xf7816f, s*.185,-.086,.214,.053,.025,.022).rotation.y = s*.48;
  }
  if (!cat) {
    oval(face, hair, 0,.119,-.062,.332,.232,.288,20);
    for (let j = -2; j <= 2; j++) {
      oval(face,hair,j*.101,.186-Math.abs(j)*.021,.193-j*j*.018,.097,.083,.071).rotation.z = .41;
    }
  }
  oval(face, cat ? 0x853c34 : 0xe89465,0,-.068,.278,.033,.021,.019);
  if (id === 0 || id === 3) {
    oval(face, hair, 0,-.197,.168,.19,.142,.088);
    for (const s of [-1,1]) oval(face,hair,s*.069,-.11,.273,.089,.028,.034).rotation.z = -s*.23;
  }
  if (id === 0) {
    pot(face,0xe1a443,0,.384,0,.044,.514,.259,32);
    for (let j = 0; j < 5; j++) ring(face,0xb87626,0,.257+j*.041,0,.506-j*.074,.009);
    for (const s of [-1,1]) pole(face,0x8a4d22,[s*.334,.254,.107],[s*.197,-.217,.116],.009);
  } else if (id === 1) {
    for (const s of [-1,1]) {
      oval(face,hair,s*.206,.255,-.085,.132,.144,.133);
      ring(face,0xf9ab4a,s*.206,.226,-.085,.134,.015);
      flower(face,s*.272,.205,.105);
      pole(face,gold,[s*.311,-.077,.04],[s*.311,-.169,.04],.008);
      oval(face,0x60bb9f,s*.311,-.174,.04,.022,.032,.022);
    }
  } else if (id === 3) {
    pot(face,cream,0,.308,-.036,.361,.295,.161,24);
    pot(face,0x1e354b,0,.241,-.031,.322,.301,.079,24);
    oval(face,0x162836,0,.195,.208,.298,.035,.194);
    ring(face,gold,0,.294,.31,.048,.014).rotation.x = 0;
    pole(face,gold,[0,.231,.305],[0,.351,.305],.009);
  } else if (id === 4) {
    oval(face,hair,0,.311,-.123,.154,.147,.149);
    pole(face,0xb4732e,[-.22,.266,-.108],[.23,.399,-.106],.012);
    oval(face,0x54a880,.229,.399,-.106,.039,.039,.039);
    for (const s of [-1,1]) ring(face,0x754827,s*.121,-.037,.275,.088,.009).rotation.x = 0;
    pole(face,0x754827,[-.038,-.034,.281],[.038,-.034,.281],.01);
  } else if (id === 5) {
    pot(face,0xef5d26,0,.161,-.021,.332,.331,.085,22);
    for (const s of [-1,1]) {
      oval(face,0x364455,s*.117,.171,.257,.119,.09,.057);
      oval(face,0x55cbdf,s*.117,.171,.281,.098,.069,.047);
      oval(face,cream,s*.117-.028,.19,.323,.037,.012,.008).rotation.z = .42;
    }
  }
  bake(face);
  const eyes = group(head,0,-.023,0);
  for (const s of [-1,1]) {
    oval(eyes,black,s*.119,0,.256,.032,.049,.022);
    oval(eyes,0xfff8d4,s*.119-.008,.018,.275,.011,.013,.006);
  }
  bake(eyes);
  const mouth = group(head,0,-.144,.254);
  tube(mouth,0x7f3327,[[-.05,.016,0],[0,-.005,.015],[.05,.016,0]],.009,8);
  oval(mouth,0xa83f35,0,.002,.006,.031,.014,.011);
  bake(mouth);
  return { eyes, mouth };
}

export function diner(parent, index) {
  const id = index%costumes.length;
  const [robe,skin,hair] = costumes[id];
  const base = group(parent,0,0,-1.14);
  const torso = group(base);
  oval(torso,robe,0,.156,0,.341,.444,.25,20);
  pot(torso,skin,0,.508,0,.119,.15,.29);
  for (const s of [-1,1]) {
    pole(torso, s > 0 ? gold : cream,[s*.156,.52,.079],[-s*.119,.192,.251],.036);
    oval(torso,robe,s*.283,.277,.07,.132,.197,.133).rotation.z = s*.26;
  }
  if (id === 2) {
    ring(torso,0xbb3825,0,.477,0,.223,.04);
    oval(torso,gold,0,.42,.245,.069,.069,.064);
  } else if (id === 1) flower(torso,.18,.329,.226);
  else if (id === 3) {
    for (let j = 0; j < 3; j++) oval(torso,gold,.18,.243-j*.069,.206,.019,.019,.015);
  } else if (id === 5) ring(torso,0xff8726,0,.289,0,.341,.059);
  bake(torso);
  const head = group(torso,0,.789,.033);
  const { eyes, mouth } = portrait(head,id,skin,hair);
  const arms = [-1,1].map(s => {
    const arm = group(torso,s*.289,.314,.067);
    pole(arm,robe,[0,0,0],[-s*.053,.009,.233],.13,.089,16);
    pole(arm,cream,[-s*.049,.01,.203],[-s*.059,.011,.253],.094,.09,16);
    oval(arm,skin,-s*.07,.016,.295,.076,.074,.084,16);
    if (s < 0) {
      for (const t of [-1,1]) pole(arm,0x672f1c,[-.057,.084,.268+t*.032],[.269,0,.376+t*.01],.011,.006);
    }
    bake(arm);
    return arm;
  });
  const morsel = oval(arms[0],0xffc584,.269,0,.376,.039,.028,.027);
  return function pose(t, served, wave, gaze, still) {
    const bite = served < 0 ? 0 : ease((served-.79)/.65)*(1-ease((served-1.83)/.55));
    const joy = served > 1.51 ? ease((served-1.51)/.46) : 0;
    const hello = wave < 2 && !still ? Math.sin(Math.PI*wave/2) : 0;
    torso.rotation.x = .14*bite;
    head.rotation.y = gaze*.41+(still ? 0 : Math.sin(t*.83)*.112);
    head.rotation.x = .05+.197*bite+joy*(still ? 0 : .089*Math.sin(t*7.4));
    head.rotation.z = (still ? 0 : .039*Math.cos(t*1.44))+.16*hello;
    eyes.scale.y = !still && t%3.62 < .14 ? .046 : 1-joy*.76;
    mouth.scale.y = 1+1.64*bite+joy;
    morsel.visible = served >= .8 && served < 1.49;
    arms[0].rotation.x = -1.02*bite;
    arms[0].rotation.y = .042*bite;
    arms[1].rotation.x = -1.48*hello;
    arms[1].rotation.z = hello*Math.sin(t*10)*.66;
  };
}

// 小船是同伴在线时的化身，只表现相遇和挥手，不推测对方的钓点或游戏进度。
export function companion(scene) {
  const coat = 0x386888;
  const skin = 0xffc89e;
  const hair = 0x332827;
  const boat = group(scene,-1.47,0,-5.35);
  const hull = group(boat);
  pot(hull,0x713720,0,.083,0,1,.77,.421,14).scale.set(1.071,1,.534);
  pot(hull,0xf2bd68,0,.306,0,1,1,.061,14).scale.set(1.095,1,.55);
  pot(hull,0x965124,0,.342,0,1,1,.03,14).scale.set(.977,1,.46);
  for (const s of [-1,1]) {
    pole(hull,0x763a23,[s*.837,.376,-.28],[s*.837,.376,.28],.044);
    oval(hull,0xf5bf50,s*.837,.398,0,.071,.078,.07);
  }
  bake(hull);
  const figure = group(boat,0,.57,0);
  figure.rotation.y = .5;
  const body = group(figure);
  oval(body,coat,0,.145,0,.341,.386,.261,20);
  ring(body,cream,0,.442,0,.191,.032);
  for (const s of [-1,1]) {
    oval(body,0x263e4d,s*.165,-.081,.204,.152,.136,.221);
    oval(body,cream,s*.186,-.129,.362,.094,.081,.121);
  }
  pole(body,coat,[-.262,.282,0],[-.328,.236,.223],.115);
  oval(body,skin,-.328,.243,.294,.08,.082,.085);
  tube(body,0xd79c3c,[[-.312,.16,.281],[-.479,.792,.343],[-.899,1.11,.425]],.019);
  pole(body,cream,[-.899,1.11,.425],[-1.1,-.556,.715],.004);
  oval(body,0xf04e25,-1.1,-.527,.715,.036,.077,.036);
  bake(body);
  const head = group(figure,0,.752,0);
  const { eyes } = portrait(head,6,skin,hair);
  const hat = group(head);
  pot(hat,0xdda550,0,.356,0,.064,.488,.292,28);
  ring(hat,0x976134,0,.211,0,.482,.017);
  for (let j = 1; j < 5; j++) ring(hat,0xeec273,0,.21+j*.052,0,.49-j*.076,.009);
  bake(hat);
  const hand = group(figure,.269,.275,0);
  pole(hand,coat,[0,0,0],[.193,-.059,.2],.116,.086);
  oval(hand,skin,.216,-.061,.239,.082,.101,.07);
  bake(hand);
  let pulse, greeting;
  function tick(t, wave, still) {
    if (wave !== pulse) {
      pulse = wave;
      greeting = t;
    }
    const elapsed = t-greeting;
    const hello = still || elapsed > 2.4 ? 0 : Math.sin(Math.PI*elapsed/2.4);
    boat.position.y = .032*Math.sin(t*1.76);
    boat.rotation.z = .028*Math.cos(t*1.43);
    head.rotation.y = -.24+.14*Math.sin(t*.95);
    head.rotation.z = .16*hello;
    eyes.scale.y = !still && t%3.41 < .126 ? .05 : 1;
    hand.rotation.x = -1.41*hello;
    hand.rotation.z = hello*(.81+.63*Math.sin(12*t));
  }
  return { boat, tick };
}
