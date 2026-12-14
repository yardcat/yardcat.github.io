import * as T from './vendor/three-r180.js?v=2.0.0';
import { seed, tau, group, box, oval, pot, ring, pole, tube, vessel, bake, ease, clamp, clearModel, modelFish } from './fish-models.js?v=1.0.0';
import { diner } from './fish-guests.js?v=1.2.0';
import { species } from './fishery.mjs?v=1.2.0';

export const counter = [5.55, 1.31, 2.62];
const wood = 0x75391e, dark = 0x43251e, bamboo = 0xeaa345, jade = 0x20837c, white = 0xfff5d4;
const colors = [0x873829, 0x535d64, 0xf4e9cd, 0x1f676c];

function porcelain(parent, x, z, size, color) {
  const bowl = group(parent,x,0,z);
  bowl.scale.setScalar(size);
  vessel(bowl,white,0,0,0,[[0,0],[.061,0],[.068,.026],[.11,.06],[.13,.133],[.12,.134],[.097,.069],[0,.025]]);
  ring(bowl,jade,0,.121,0,.127,.006);
  pot(bowl,color,0,.098,0,.115,.08,.019);
}

function bottle(parent, color, x, y, z, size) {
  const jug = group(parent,x,y,z);
  jug.scale.setScalar(size);
  vessel(jug,color,0,0,0,[[0,0],[.072,0],[.096,.061],[.087,.18],[.034,.216],[.032,.292],[.043,.296],[.039,.316],[.025,.316],[.027,.261]]);
  ring(jug,0xffc858,0,.165,0,.089,.009);
  oval(jug,white,0,.091,.091,.046,.052,.006);
  oval(jug,0xc64925,0,.09,.097,.019,.029,.004);
  return jug;
}

function restaurant(parent) {
  const room = group(parent);
  const rng = seed(705);
  for (const s of [-1,1]) {
    for (const z of [-1.77, 2.87]) {
      box(room,wood,s*2.53, .69,z,.24,3.31,.23);
      for (const y of [.09, 1.73, 2.06]) box(room,bamboo,s*2.53,y,z,.264,.072,.25);
    }
    box(room,0x814127,s*2.49,2.19,.55,.23,.31,5.96);
    box(room,dark,s*1.5,2.57,.51,3.28,.16,6.37).rotation.z = -s*.29;
    for (let i = 0; i < 7; i++) {
      box(room,0x9b512c,s*1.42,2.395,i*.85-2.02,3.27,.14,.128).rotation.z = -s*.29;
    }
    for (const z of [-1.38, .36]) {
      const x = s*(z < 0 ? 1.18 : 2.11);
      pole(room,0x41241e,[x,2.26,z],[x,1.64,z],.017);
      const lamp = new T.MeshStandardMaterial({ color: 0xff6727, emissive: 0xff5012, emissiveIntensity: .53 });
      oval(parent,lamp,x,1.414,z,.173,.258,.173,20);
      for (let j = -2; j <= 2; j++) ring(room,0xd1421d,x,1.414+j*.079,z,.178-.009*j*j,.007);
      for (const dy of [-.239,.239]) pot(room,dark,x,1.414+dy,z,.097,.097,.054);
      pot(room,0xe84019,x,1.066,z,.017,.036,.16);
      oval(room,0xffb530,x,1.138,z,.043,.039,.043);
    }
  }
  for (const z of [-1.78, 2.71]) box(room,wood,0,2.1,z,5.4,.24,.19);
  box(room,wood,0,-.182,-1.86,5.41,.14,.195);
  for (let i = -10; i <= 10; i++) box(room,0x91482b,i*.24,-.51,-1.86,.066,.66,.085);
  for (let i = -5; i <= 5; i++) {
    const x = i*.424;
    box(room,i%2 ? 0x165b60 : 0x207576,x,1.796,-1.71,.41,.495,.027);
    box(room,0xd6ae60,x,1.595,-1.69,.413,.022,.017);
    oval(room,0xffd67a,x,1.777,-1.685,.096,.053,.017);
    pot(room,0xffd67a,x+.089,1.777,-1.68,.059,0,.081,5).rotation.z = -1.57;
    oval(room,0x274d4b,x-.039,1.79,-1.666,.009,.009,.008);
  }
  box(room,0x6e351c,0,-.45,0,4.62,.78,1.27);
  for (let i = -4; i <= 4; i++) {
    box(room,i%2 ? 0xb46b38 : 0xc87a42,0,-.061,i*.155,4.87,.122,.154,.006);
    for (let j = 0; j < 7; j++) {
      box(room,0x9e582d,rng()*4.3-2.15,.001,i*.155+rng()*.131-.061,.11+rng()*.39,.001,.003);
    }
  }
  // 客人这一侧留出递盘的空位，两边摆蘸碟和茶具。
  box(room,wood,0,.068,-.821,1.39,.254,.398);
  box(room,0x175752,0,.198,-.821,.908,.014,.396);
  box(room,0xa0592a,0,-.364,-1.29,.85,.108,.528);
  box(room,wood,0,-.102,-1.528,.84,.643,.091);
  for (const s of [-1,1]) {
    box(room,0x864425,s*1.64,.062,-.46,1.31,.119,.386);
    for (let j = 0; j < 4; j++) bottle(room,[jade,0x702729,0xd6aa63,0x366e83][j],s*(1.13+j*.29),.12,-.472,.69+rng()*.69);
    porcelain(room,s*.549,-.47,.75,s>0 ? 0x69291c : 0xffcf63);
  }
  for (let j = 0; j < 3; j++) {
    porcelain(room,-.571,j*.289-.169,1,[0x64ac35,0xf6c847,0xd73e1b][j]);
    for (let k = 0; k < 12; k++) {
      box(room,[0x91d246,0xffda79,0xfb5b27][j],-.571+.07*Math.cos(k*4),.112+rng()*.03,j*.289-.169+.071*Math.sin(k*4),.021,.026,.063).rotation.y = k;
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = .83+j*.119;
    pole(room,0xd8ed86,[x,.037,-.11],[x+.154,.039,.299],.023);
    pole(room,0x3e8e39,[x+.154,.039,.299],[x+.203,.049,.549],.033,.012);
    oval(room,0xe2431c,1.58+rng()*.4,.083,.06+rng()*.36,.071,.081,.079);
  }
  bottle(room,0x326457,.69,0,.127,1.17);
  bottle(room,0x733229,.516,0,.269,.79);
  pot(room,0x297963,-.807,.133,.179,.099,.082,.26);
  for (let j = 0; j < 9; j++) pole(room,0x6a321e,[-.806,.193,.18],[-.96+rng()*.245,.46+rng()*.12,.11+rng()*.139],.007,.013);
  box(room,0xd7944b,0,.029,.437,.764,.049,.329,.022);
  box(room,0xffbd66,0,.055,.437,.699,.005,.293,.002);
  return bake(room);
}

function cooker(parent, style, level) {
  const stove = group(parent,0,0,-.135);
  pot(stove,colors[level-1],0,.074,0,.341,.301,.148,32);
  ring(stove,level === 4 ? 0xffbf38 : dark,0,.127,0,.329,.019);
  for (let j = 0; j < 12; j++) {
    const a = j*tau/12;
    box(stove,0x412823,.287*Math.sin(a),.159,.287*Math.cos(a),.081,.067,.094).rotation.y = a;
  }
  if (style === 0) {
    pot(stove,bamboo,0,.238,0,.341,.328,.131,32);
    vessel(stove,bamboo,0,0,0,[[.342,.299],[.342,.457],[.321,.457],[.321,.299]]);
    ring(stove,0x95552a,0,.443,0,.341,.008);
    for (const y of [.184,.243,.313]) ring(stove,0x95552a,0,y,0,.34,.014);
    pot(stove,white,0,.31,0,.301,.282,.015,32);
    ring(stove,jade,0,.318,0,.283,.009);
  } else if (style === 1) {
    vessel(stove,0x292d35,0,.16,0,[[0,0],[.115,.001],[.252,.055],[.366,.19],[.351,.205],[.235,.081],[.11,.041],[0,.041]]);
    ring(stove,0x555055,0,.356,0,.356,.012);
    pot(stove,0x9e3313,0,.266,0,.271,.248,.022,32);
    for (const s of [-1,1]) tube(stove,0x282630,[[.321*s,.323,-.073],[.449*s,.378,0],[.321*s,.323,.073]],.021);
  } else {
    for (let i = -8; i <= 8; i++) {
      const w = Math.sqrt(.34**2-(i*.039)**2);
      pole(stove,0x3a3937,[i*.039,.229,-w],[i*.039,.229,w],.009);
    }
    ring(stove,0x303037,0,.231,0,.342,.016);
  }
  bake(stove);
}

function garnish(parent, style) {
  const herbs = group(parent);
  for (let i = -3; i <= 3; i++) {
    const x = i*.058;
    if (style === 2) {
      box(herbs,0x793310,x,.071,.001,.012,.011,.125).rotation.y = .33;
    } else {
      box(herbs,[0x57a732,0xffd453,0xeb4a1c][(i+3)%3],x,.083,.007,.013,.012,.137).rotation.y = Math.sin(i*17)*.76;
    }
    for (const s of [-1,1]) {
      oval(herbs, i%3 ? 0x6cb436 : 0xe44826,x,.007,s*.128,.047,.011,.03,8).rotation.y = i;
    }
  }
  for (const x of [-.199,.199]) {
    pot(herbs,0xffe590,x,.016,.101,.057,.057,.019);
    ring(herbs,0xffa72d,x,.024,.101,.056,.006,14);
  }
  bake(herbs);
  return herbs;
}

export function createTable(scene) {
  const base = group(scene, ...counter);
  const room = restaurant(base);
  const stool = group(base), stove = group(base), meal = group(base), herbs = group(base);
  const plate = group(base);
  vessel(plate,white,0,0,0,[[0,.002],[.226,.003],[.316,.022],[.371,.05],[.365,.059],[.292,.034],[.211,.026],[0,.024]]);
  ring(plate,jade,0,.049,0,.342,.009);
  pot(plate,0xbd5a1d,0,.027,0,.252,.25,.005);
  plate.scale.z = .648;
  bake(plate);
  const lid = group(base);
  pot(lid,bamboo,0,0,0,.33,.354,.063,32);
  for (let i = 1; i < 8; i++) ring(lid,0xb46b2c,0,.033,0,.041*i,.007);
  tube(lid,wood,[[-.063,.024,0],[-.043,.111,0],[.043,.111,0],[.063,.024,0]],.018);
  bake(lid);
  const tool = group(base);
  const pour = group(base);
  const flames = [], steam = [], drops = [], bubbles = [];
  for (let i = 0; i < 12; i++) {
    const a = tau*i/12;
    const flame = oval(base,new T.MeshBasicMaterial({ color: i%2 ? 0xffb316 : 0xf55d14 }),.266*Math.sin(a),.17,-.135+.266*Math.cos(a),.03,.07,.04,7);
    flames.push(flame);
    steam.push(oval(base,new T.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, depthWrite: false }),0,0,0,1,1,1,9));
    drops.push(oval(base,white,0,0,0,.011,.011,.011,7));
    const bubble = oval(base,0xe48339,.216*Math.cos(a),.275,-.135+.215*Math.sin(a),1,1,1,7);
    bubble.castShadow = false;
    bubbles.push(bubble);
  }
  const glow = new T.PointLight(0xff7926,0,1.4);
  glow.position.set(0,.37,-.072);
  base.add(glow);
  const lamp = new T.PointLight(0xffd099,1.41,3.39);
  lamp.position.set(-.67,1.51,.06);
  base.add(lamp);
  let pose, guestId, fishId, preparation, level, browned;
  let model;
  function updateModels(s) {
    if (guestId !== s.customer) {
      clearModel(stool);
      guestId = s.customer;
      pose = diner(stool,guestId);
    }
    if (preparation !== s.style || level !== s.levels[2]) {
      for (const root of [stove,herbs,tool,pour]) clearModel(root);
      preparation = s.style;
      level = s.levels[2];
      cooker(stove,preparation,level);
      garnish(herbs,preparation);
      if (preparation === 1) {
        bottle(pour,0x77352b,0,0,0,1.15);
        vessel(tool,0x706457,0,0,0,[[0,0],[.074,.025],[.093,.091],[.086,.092],[.062,.033],[0,.014]]);
        pot(tool,0xb3471b,0,.075,0,.079,.076,.021);
        pole(tool,dark,[.073,.066,0],[.591,.245,.19],.019,.033);
      } else {
        porcelain(pour,0,0,.94,preparation === 0 ? 0x7eae3d : 0xfffada);
        for (const z of [-.049,.049]) pole(tool,wood,[-.041,0,z*.51],[.682,.193,z],.009,.017);
      }
      bake(tool);
      bake(pour);
      fishId = null;
    }
    const done = s.place && s.progress >= .5;
    if (fishId !== s.choice || done !== browned) {
      clearModel(meal);
      fishId = s.choice;
      browned = done;
      model = species[fishId] && modelFish(meal,species[fishId],done ? s.style : -1);
      if (model) model.root.scale.setScalar(.549);
    }
  }

  function tick(s,t,still,gaze) {
    updateModels(s);
    const { phase, age, progress, style, holding, drag } = s;
    const serving = phase === 'serving' || phase === 'thanks';
    const plating = serving || phase === 'plate';
    const cooking = ['heat','turn','finish'].includes(phase);
    const active = cooking || plating;
    const delivered = phase === 'thanks' ? (still ? 3 : age) : -1;
    // 拖到一半松手后从当前位置继续，上菜的后半程等存档成功再交到食客手上。
    const slide = phase === 'plate' ? .45*drag : phase === 'serving' ? .45*s.release :
      delivered < 0 ? 0 : .45*s.release+(1-.45*s.release)*ease(delivered/.91);
    const rise = phase === 'plate' && !still ? ease(age/.58) : 1;
    const step = still ? 1 : s.release+(1-s.release)*ease(age/.58);
    const placed = phase === 'prep' ? drag : phase === 'season' ? step : 1;
    const tossed = phase === 'finish' ? step : 0;
    const mix = phase === 'season' ? drag : phase === 'heat' ? step : 0;
    const middle = phase === 'turn' ? drag : tossed;
    const onBoard = !s.place || phase === 'menu' ? 0 : placed;
    const z = .437-.572*onBoard;
    const height = [.318,.269,.236][style];
    const dishZ = -.135+.201*rise-slide*.866;
    const dishY = .49+Math.sin(slide*Math.PI)*.14-.284*ease((slide-.55)/.45);
    const heat = cooking ? (holding ? 1 : .48) : 0;
    pose(t,delivered,t-s.greeted,gaze,still);
    plate.visible = plating;
    plate.position.set(0,dishY-(1-rise)*.109,dishZ);
    plate.scale.x = Math.max(.003,rise);
    plate.scale.z = plate.scale.x*.648;
    meal.visible = !!model;
    meal.position.set(0, .114+(height-.049)*onBoard + .176*Math.sin(onBoard*Math.PI),z);
    if (plating) meal.position.set(0,dishY+.087+.094*Math.sin(rise*Math.PI),dishZ);
    const flip = style === 2 ? middle : 0;
    meal.position.y += .182*Math.sin(flip*Math.PI);
    meal.rotation.x = Math.PI*(.5+flip+(style === 2 && plating ? 1 : 0));
    meal.rotation.z = -.093;
    if (model) model.tail.rotation.y = 0;
    herbs.visible = active && (progress >= .5 || style === 0 || plating) && !(flip > 0 && flip < 1);
    herbs.position.copy(meal.position);
    herbs.position.y += .002;
    const closed = (phase === 'heat' ? ease((step-.52)*2.1) : phase === 'turn' ? 1-drag : phase === 'finish' ? 1-step : 0);
    lid.visible = style === 0 && closed > 0;
    lid.position.set(.67*(1-closed),.489+.55*(1-closed),-.135);
    lid.rotation.z = -.96*(1-closed);
    tool.visible = middle > 0 && middle < 1;
    tool.position.set(.021+.477*(1-Math.sin(Math.PI*middle)),meal.position.y+.028+(style === 1 ? .169 : 0),-.143);
    tool.rotation.z = .63*Math.sin(Math.PI*middle);
    pour.visible = mix > 0 && mix < 1;
    pour.position.set(.514-.262*Math.sin(Math.PI*mix),.65, -.14);
    pour.rotation.z = 2.05*Math.sin(Math.PI*mix);
    glow.intensity = heat*.49;
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i], puff = steam[i], drop = drops[i];
      f.visible = cooking;
      f.scale.y = heat*(.106+.052*Math.sin(14*t+i*3.4));
      const a = i*2.399, u = (t*.84+i*.341)%1;
      bubbles[i].visible = cooking && style === 1;
      if (bubbles[i].visible) bubbles[i].scale.setScalar((.01+heat*.017)*Math.sin(u*Math.PI));
      const radius = closed > .73 ? .318 : .21*(i%4)/3;
      puff.visible = !still && active;
      puff.position.set(radius*Math.cos(a)+.059*Math.sin(t+i)*u,meal.position.y+.057+u*.489,meal.position.z+radius*Math.sin(a));
      puff.material.opacity = .269*Math.sin(u*Math.PI);
      puff.scale.set(.026+u*.041,.041+u*.081,.029+u*.053);
      const pouring = style === 1 && middle > 0 ? middle : mix;
      drop.visible = pouring > .21 && pouring < .89;
      drop.material.color.set([0x77b128,0xa94419,0xfffdf2][style]);
      drop.position.set(.145*Math.cos(a),.605-.286*((t*3.2+i*.133)%1),-.13+.09*Math.sin(a));
      drop.scale.y = style === 1 ? .035 : .013;
    }
  }
  return { tick, room, guest: stool, objects: [meal,plate,stove,lid,tool,pour] };
}
