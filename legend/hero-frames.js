// 侠客的整身图集和线稿共用落脚点。脚底为原点，朝右，100 单位约为一身高。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const ink = '#35261f', milk = '#fff1c9', gold = '#ffc44b', skin = '#ffce91';
  const paths = new Map();
  const tau = 2 * Math.PI;
  // 每格的落脚点对齐在 (170, 336)，打击高光使用出手帧的兵刃末端。
  const spriteWidth = 512, spriteHeight = 352, spriteScale = 5 / 16;
  const heroSprites = new Map([
    [0, { school: 'wudang', tip: { x: 54, y: -78 } }],
    [5, { school: 'mingjiao', tip: { x: 104, y: -44 } }],
  ]);
  for (const art of heroSprites.values()) {
    art.image = new Image();
    art.image.src = `art/fighter-${art.school}.webp?v=2`;
    art.portrait = `art/avatar-${art.school}.webp?v=2`;
  }

  function pathFor(data) {
    if (!paths.has(data)) paths.set(data, new Path2D(data));
    return paths.get(data);
  }
  function pens(ctx) {
    function paint(path, fill, stroke, width) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
      if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(path); }
    }
    function shape(data, fill, stroke = ink, width = 3.5) {
      paint(pathFor(data), fill, stroke, width);
    }
    function oval(x, y, rx, ry, fill, stroke = null, width = 3.5) {
      const p = new Path2D();
      p.ellipse(x, y, rx, ry, 0, 0, tau);
      paint(p, fill, stroke, width);
    }
    function line(x, y, xx, yy, color, width) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    function at(x, y, angle, draw) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle); draw(); ctx.restore();
    }
    return { shape, oval, line, at };
  }

  // 袍色、背光、发色、系带、头像底色
  const fabrics = [
    ['#68cac8','#2f7c8f','#2c2d40','#f6fae0','#95dfd9'],
    ['#f7ad34','#c96722','#5f3a2e','#c43b28','#ffd670'],
    ['#987ad9','#573b7a','#2d233b','#64eed4','#c6aff2'],
    ['#f58e9e','#cf4964','#43282b','#fff4d4','#ffb8b8'],
    ['#88ba4b','#457543','#573424','#ffd054','#b3d97e'],
    ['#eb4e36','#aa2d2b','#5e2729','#ffc845','#ff9d57'],
  ];
  // 每列为倾身角、重心横移、下沉、抬膝、主手坐标、兵器角、副手坐标。
  // 每派各有预备、蓄势、出手、命中、越过目标和回势，帧间按实际时间补间。
  const forms = [
    // 武当提腕挑剑
    [[0,0,0,0,21,5,-44,-18,7],[-12,-5,4,10,8,11,-102,-24,2],[-4,-3,6,7,14,13,-60,-19,-4],
      [13,12,-3,0,34,-6,-13,-26,7],[17,15,-5,2,31,-15,-36,-23,13],[5,5,-2,4,26,-10,-63,-14,9]],
    // 少林收棍转腰，木棍从身侧扫到前方，再顺势收回腰间。
    [[-3,0,0,0,17,6,-32,-14,8],[-11,-6,5,4,-12,11,151,19,-9],[-6,-3,6,7,-2,12,95,22,0],
      [16,10,4,0,27,6,2,12,-1],[11,12,7,2,21,12,-40,10,2],[2,2,4,0,16,8,-37,-10,6]],
    // 唐门收肩，腾身甩镖
    [[-5,0,0,0,17,4,-24,-17,8],[-21,-5,6,4,-18,-3,-89,22,2],[-12,-3,-4,12,-9,-16,-73,21,4],
      [15,9,-9,13,35,-10,-7,-21,3],[20,12,-4,5,32,0,8,-24,14],[8,5,4,0,18,8,33,-13,9]],
    // 峨眉翻袖推掌
    [[0,0,0,0,20,4,-32,-18,1],[-8,-5,3,8,5,-2,-64,14,9],[-14,-4,-3,12,10,-14,-79,-12,12],
      [9,9,-6,2,32,-8,-17,-25,-14],[14,11,-2,0,34,-3,-6,-18,-20],[-3,3,3,2,22,6,-22,-20,5]],
    // 丐帮错步横扫
    [[8,0,0,0,19,9,18,-15,0],[0,-4,7,5,-21,4,161,18,-6],[-8,-5,9,9,-5,16,111,21,-7],
      [18,9,4,0,31,5,4,-23,1],[7,14,1,3,27,-5,-24,-26,-9],[-7,4,4,0,12,3,-68,-15,-5]],
    // 明教双手挺持红缨长枪：收腰蓄枪 → 蹬地猛刺 → 抖枪回势
    [[4,0,0,0,18,5,-16,-14,6],[-18,-8,5,10,-14,7,-22,16,-2],[-11,-10,7,8,-10,8,-12,20,0],
      [20,17,-1,0,38,-3,-5,-18,5],[24,20,3,0,40,0,-2,-15,10],[5,6,3,2,22,6,-19,-15,5]],
  ];
  const swordPoses = {
    swordPoint: [[0,0,0,0,21,5,-44,-18,7],[-9,-5,5,7,7,-2,-18,-20,6],[-4,1,4,4,14,-3,-8,-21,7],
      [18,15,-1,0,37,-5,1,-24,9],[15,16,0,1,34,-4,2,-22,7],[3,6,1,3,24,2,-17,-17,8]],
    swordArc: forms[0],
    drawSword: [[0,0,0,0,21,5,-44,-18,7],[-16,-9,10,0,-8,17,146,-20,13],[-18,-8,11,1,-7,17,140,-22,13],
      [15,13,3,0,31,-1,-12,-21,15],[24,19,-2,4,32,-22,-57,-24,13],[9,10,1,2,24,-10,-76,-17,8]],
  };
  // 觉醒按接触、转势、收势取姿。脚、袖口和武器拖尾仍从同一个肩腕位置求出。
  const finishingForms = [
    // 引剑上举，挥腕令剑坠落
    [[-12,3,-4,13,12,-24,-109,-23,-4],[-6,5,-8,17,19,-25,-83,-24,9],[19,14,4,0,33,7,18,-24,-13]],
    // 杖尾落地，沉胯撑住钟劲
    [[-6,-4,-7,11,11,-23,-106,21,-4],[22,11,9,0,24,7,32,11,-6],[12,6,11,0,19,2,46,8,-12]],
    // 交腕开匣，空中分向甩镖
    [[-16,-3,1,12,-8,-13,-91,11,-10],[3,4,-7,19,27,-19,-42,-24,-16],[18,10,-3,10,34,4,16,-25,5]],
    // 双袖托花，再由内向外推开
    [[-7,-2,-1,3,7,-18,-64,-8,-19],[-8,1,-6,9,17,-24,-56,-18,-21],[7,8,-4,4,33,-9,-22,-25,-3]],
    // 低身抄棍，拧腰回扫
    [[16,6,8,0,24,11,41,-24,1],[-6,10,4,8,9,0,-76,-22,10],[-13,3,-1,12,-12,-7,-164,19,-2]],
    // 前刺后抽回枪身，挑枪升焰
    [[23,17,5,0,37,2,-4,-17,7],[-12,-5,7,6,-2,9,-18,17,2],[-10,5,-8,14,23,-22,-64,-21,10]],
  ];
  const times = [0, .16, .26, CM.CONTACT, .46, .69, 1];
  function pose(index, phase, mode) {
    if (phase < 0 || phase >= 1) return forms[index][0];
    const seq = swordPoses[mode] || forms[index];
    let k = 0;
    while (phase > times[k+1]) k++;
    const frame = n => mode === 'awaken' && n >= 3 && n <= 5 ? finishingForms[index][n-3] : seq[n] || seq[0];
    const a = frame(k), b = frame(k+1);
    const t = (phase-times[k]) / (times[k+1]-times[k]);
    const mix = k === 2 ? t*t : t*t*(3-2*t);
    return a.map((v, i) => v + (b[i]-v)*mix);
  }

  // 绝技的第二个重拍。挑剑、沉棍、扬镖、展袖、反扫、送令各有落点。
  const releases = [
    [-9, 9,-5,14, 22,-22,-67,-24,13],
    [15, 9, 9, 0, 27,  6, 12, 18,-8],
    [ 9,11,-5,18, 33, -9,-24,-28,-14],
    [-6, 1,-8,10, 26,-18,-43,-25,-18],
    [-9,14, 3, 6, 23,-11,-74,-26, 1],
    [24,19, 0, 1, 42,-8,-10,-20, 6],
  ];
  // 护身技收势回到胸前，定向招式则将兵刃送出，和普攻的重心变化分开。
  const guards = [
    [-6,0,-3,13,11,-16,-92,-18,-11],
    [ 2,0, 8, 0,12,-11,-83,  3, -4],
    [-9,1, 4,10,12, -7,-72, -9,-14],
    [-5,0,-5, 8, 9,-15,-28,-11,-16],
    [-8,2, 5,12,14,  7,-52,-25,-13],
    [ 4,3, 2, 1,13,-18,-76,-17,-12],
  ];
  const tips = [48,51,7,6,45,76];
  const staffTip = tier => tips[1] + tier * 3;
  const leaps = [15,0,22,17,6,9];
  // 步幅和抬脚高度随各派的身法变化，防御门派的支撑脚落得更稳。
  const steps = [[13,8],[9,5],[16,11],[11,10],[15,8],[15,7]];
  const radians = Math.PI/180;
  function beat(t,start,peak,end) {
    if(t<=start || t>=end)return 0;
    const v=t<peak?(t-start)/(peak-start):(end-t)/(end-peak);
    return v*v*(3-2*v);
  }
  function actionStride(step,phase) {
    return step*(1-beat(phase,0,CM.CONTACT,1));
  }
  function stance(i,phase,mode,stride,time,brace) {
    const frame=pose(i,phase,mode);
    const release=mode==='link'?beat(phase,.16,CM.CONTACT,.61):mode==='ult'?beat(phase,.27,.5,.79):
      mode==='guard' || mode==='skill' ? beat(phase,.19,.38,.85) : 0;
    const accent=mode==='guard'?guards[i]:releases[i];
    const dash=mode==='dash'?beat(phase,.16,CM.CONTACT,.63):0;
    const land=beat(phase,.49,.67,.91);
    const push=beat(phase,.22,.38,.6);
    const coil=beat(phase,.035,.17,.31);
    const [lean,dx,dip,knee,hx,hy,angle,ox,oy]=release
      ?frame.map((v,j)=>v+(accent[j]-v)*release):frame;
    const hop=mode==='awaken'?leaps[i]*1.28*beat(phase,.23,.5,.85):
      mode==='ult'?leaps[i]*beat(phase,.27,.46,.65):dash*8;
    const tilt=lean+Math.abs(stride)*9+dash*15-brace*11;
    const lift=dip-hop-Math.abs(stride)*4+Math.sin(time*3+i)*1.35+
      land*(mode==='swing'||swordPoses[mode]?2:6)+brace*5;
    const handX=hx+stride*8+dash*4-brace*7, handY=hy+Math.abs(stride)*3-brace*6;
    const weaponAngle=(angle+stride*12-dash*9-brace*23)*radians;
    return {
      tilt, dx:dx+dash*8-coil*2, lift, knee:knee+dash*11, hop, push, coil,
      hx:handX, hy:handY, angle:weaponAngle,
      ox:i===1?handX-22*Math.cos(weaponAngle):ox-stride*9-dash*7+brace*9,
      oy:i===1?handY-22*Math.sin(weaponAngle):oy+stride*4-brace*11,
      drag:beat(phase,.28,.48,.71)*.33-land*.17+dash*.27
    };
  }
  // 取和画人物相同的肩、腕、兵器旋转。反向追击时由外层画布一起镜像。
  function tip(i,p,tier) {
    const a=p.tilt*radians, b=a+p.angle;
    const reach = i === 1 ? staffTip(tier) : tips[i];
    return {
      x:p.dx*.64+p.hx*Math.cos(a)-p.hy*Math.sin(a)+reach*Math.cos(b),
      y:p.lift-38+p.hx*Math.sin(a)+p.hy*Math.cos(a)+reach*Math.sin(b)
    };
  }

  // 眼线和眼白共用同一段上缘，避免小头像里的粗眼线压住瞳孔。
  const eyes = [
    // 武当
    { iris: '#2a8a9c', glow: '#a6f8ff', lid: 'M-5 .4C-4.6-4.6 .8-5 4.9-2.1',
      lower: 'C5.1 2 3.2 4.2 .1 4.2Q-4.2 4.2-5 .4Z' },
    // 少林
    { iris: '#7a3d14', glow: '#e8a854', lid: 'M-5 0Q-4.8-2.4-3.2-2.9Q.3-4.1 4.8-3.6',
      lower: 'L4.7 1Q4.5 4.1 .1 4.1Q-4.6 4.1-5 0Z' },
    // 唐门
    { iris: '#9348de', glow: '#e3b2ff', lid: 'M-5 .6C-4.4-4.5 .3-4.6 5.2-3.4',
      lower: 'C5.4 1 3.5 4.2 .1 4.2Q-4.1 4.2-5 .6Z' },
    // 峨眉
    { iris: '#db5a84', glow: '#ffd0df', lid: 'M-4.8 .2C-4.8-6.2 4.9-6.6 4.9-.5',
      lower: 'C4.9 6.4-4.8 6.5-4.8 .2Z' },
    // 丐帮
    { iris: '#3f7d2f', glow: '#aee868', lid: 'M-5 0C-4.6-4.3-.3-4.5 2.2-3.9Q4.1-3.5 5.3-2.2',
      lower: 'C5 2 3.5 3.9 .5 4Q-4 4.1-5 0Z' },
    // 明教
    { iris: '#d9381e', glow: '#ffca59', lid: 'M-5.1 .6C-4.7-3.2-1.7-5.9 5.2-2.7',
      lower: 'C4.5 2.3 3.2 4.4-.5 4.4Q-4.8 4.4-5.1 .6Z' },
  ];

  function illustrator(ctx) {
    const { shape: d, oval: o, line, at } = pens(ctx);
    function drawEye(ex, ey, i, blink, right) {
      const dir = right ? 1 : -1;
      const sx = right ? .92 : 1;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(dir * sx, 1);
      if (blink) {
        if (i === 2 || i === 3 || i === 5) {
          d('M-4.6 .8Q0-2.4 4.8 .3', null, ink, 2.4);
          line(4.2, .1, 6.4, -1.5, ink, 1.8);
        } else {
          d('M-4.6 .2Q0 1.8 4.6 .1', null, ink, 2.7);
        }
        ctx.restore();
        return;
      }
      const { iris, glow, lid, lower } = eyes[i];
      const outline = lid + lower;
      d(outline, '#fffef8', null);
      ctx.save();
      ctx.clip(pathFor(outline));
      // 眼型左右镜像，瞳孔和高光仍朝同一方向。
      ctx.scale(dir, 1);
      o(.55, .1, 3.15, i === 3 ? 4.2 : 3.8, iris, '#38252a', .7);
      o(.55, 1.85, 2.25, 1.4, glow);
      o(.6, -.05, 1.9, 2.45, '#261a20');
      o(-.7, -1.15, 1.2, 1.2, '#fff');
      o(1.85, 1.6, .55, .55, '#fff9df');
      ctx.restore();

      d(outline, null, '#55342b', 1.25);
      d(lid, null, ink, i === 1 ? 2.3 : 2);
      if (i === 2) {
        d('M3.6-3.8Q5.8-3.5 7.4-5.7Q6.4-1.9 4.6-1.6Z', ink, null);
      } else if (i === 3) {
        line(4.7, -1.1, 6.5, -2.6, ink, 1.6);
        line(4, -2.8, 5.3, -4, ink, 1.3);
      } else if (i === 5) {
        d('M3.3-3.4Q5.9-3.7 7.6-5.6Q6.7-2.2 4.9-1.6Z', '#df3825', null);
      }
      ctx.restore();
    }

    function head(i, blink, force, sway) {
      const [cloth, dark, hair, trim] = fabrics[i];
      const face = i === 1 ? '#e8a261' : i === 4 ? '#edb070' : i === 0 ? '#f6cca0' : i === 3 || i === 2 ? '#ffe3c4' : '#ffdbb0';
      const female = i === 2 || i === 3 || i === 5;
      if (i === 0) {
        // 武当：飘逸长发尾 + 青白道家飘带
        at(-12, -14, sway, () => {
          d('M2 0Q-19-12-23 7Q-26 21-35 19Q-25 32-13 19L-14 27Q-1 22 4 3Z', hair);
          d('M-5 2Q-15-2-18 10', null, '#8ce8e655', 2.6);
          d('M-2-5Q-25-11-38 2L-26 3L-28 9L0 1Z', trim, ink, 2.2);
          d('M-4-2Q-22-4-33 8L-23 8L-1 2Z', cloth, ink, 2);
        });
      } else if (i === 5) {
        // 明教燕红缨：高扬飒爽大马尾 + 鲜红鎏金飘带
        at(-12, -17, sway * 1.15, () => {
          d('M4 0Q-18-22-28-4Q-35 11-44 9Q-33 27-16 14L-21 24Q-4 22 5 2Z', hair);
          d('M-6-6Q-19-10-24 4', null, '#ff9f6e55', 2.8);
          d('M-1-5Q-24-18-40-4L-27-2L-34 6L2 0Z', '#e83826', ink, 2.4);
          d('M-3-2Q-20-6-32 4', null, gold, 1.8);
        });
      }
      if (i === 0) {
        // 武当鎏金莲花道冠与玉簪
        o(-4, -22, 9.5, 8.5, hair, ink, 2.8);
        d('M-13-19L-10-28L-4-24L2-28L5-19Z', gold, ink, 2.3);
        line(-18, -22, 11, -22, '#9ef3ee', 3.4);
        o(11, -22, 3, 3, gold, ink, 1.5);
      } else if (i === 3) {
        // 峨眉青莲双环仙髻与垂肩长发
        o(-8, -21, 9, 8.5, hair, ink, 2.6);
        o(7, -21, 7.5, 7.5, hair, ink, 2.4);
        d('M-17-7Q-26 10-21 28Q-12 24-10 7M14-5Q25 8 20 26L12 16', hair);
        d('M-19 6Q-22 16-18 24', null, '#ffbfd044', 2.2);
      } else if (i === 2) {
        // 唐门高双丸子发髻与银铃发饰
        for (const side of [-1, 1]) {
          o(16 * side, -15, 8.5, 8.5, hair, ink, 2.8);
          o(17 * side, -14, 4, 4, cloth, ink, 1.8);
          o(17 * side, -14, 1.8, 1.8, trim);
        }
        d('M-19-8L-25 14L-17 9M18-8L24 12L17 8', hair, ink, 2.3);
      }

      // 男女分明的立体骨相脸廓：女侠纤巧尖下颌 / 少林刚方厚颌 / 丐帮硬朗棱颌 / 武当清瘦俊颌
      if (female) {
        d('M-19-2C-20-16-9-22 2-22C14-22 21-14 20-1C19 11 11 19 3 21C-7 20-18 12-19-2Z', face, ink, 3.1);
      } else if (i === 1) {
        d('M-21-1C-21-17-10-22 1-22C15-22 22-14 22 0L20 12C17 19 10 21 2 21C-10 21-19 17-21 8Z', face, ink, 3.4);
      } else if (i === 4) {
        d('M-20-1C-21-17-10-22 1-22C15-22 22-14 21 0L18 12C14 19 8 21 2 21C-10 21-19 15-20 6Z', face, ink, 3.3);
      } else {
        d('M-19-1C-20-17-9-22 1-22C14-22 21-14 20 0L17 12C13 18 7 21 2 21C-8 21-18 14-19 4Z', face, ink, 3.2);
      }
      d('M-18-1Q-14 18 12 15Q-8 25-19 7Z', female ? '#e07a6838' : '#b8623e4a', null);
      o(4, -12, 8, 3.8, '#fff8e838');

      // 左耳与耳饰（女侠精致玉坠/翠钉，少林大金环，男侠硬朗耳廓）
      d('M-16 1Q-24-4-23 5Q-22 11-15 10', face, ink, 2.6);
      d('M-19 4Q-21 6-17 8', null, '#bd6a4d', 1.6);
      if (i === 1) o(-19, 12, 3.6, 4.2, null, gold, 2.6);
      if (i === 3) { line(-18, 10, -18, 16, gold, 1.8); o(-18, 17, 2.5, 3, '#ff9bb5', ink, 1.3); }
      if (i === 2) o(-18, 11, 2.4, 2.4, trim, ink, 1.4);

      // 颊部处理：女侠淡雅胭脂腮红，男侠去粉腮改用硬朗颧骨立体影（丐帮略带豪迈微醺）
      if (female) {
        o(-9, 8.5, 4.2, 2.4, i === 3 ? '#ff7d9688' : '#f5788266');
        o(15.5, 8.5, 3.5, 2.1, i === 3 ? '#ff7d9688' : '#f5788266');
      } else if (i === 4) {
        o(-9.5, 8.8, 3.8, 2.0, '#d8663f48');
        o(15.5, 8.8, 3.2, 1.8, '#d8663f48');
      } else {
        d('M-13 6Q-10 11-5 12', null, '#b8684440', 2.4);
      }

      drawEye(-3.6, 2.2, i, blink, false);
      drawEye(12.2, 2.2, i, blink, true);

      // 男女差异鼻型：男侠硬朗高挺鼻梁线，女侠小巧秀气鼻影
      if (female) {
        d('M5.5 5.4Q6.6 7.4 5.2 8.0', null, '#c2795e', 1.6);
        o(6.0, 6.7, .9, .7, '#fff9ec88');
      } else if (i === 1) {
        // 少林厚实挺阔雄鼻
        d('M4.7 1.6L7.2 7.5Q5.4 9.0 3.4 8.0', null, '#944f2f', 2.4);
        o(5.2, 6.4, 1.3, 1.0, '#ffe4ba70');
      } else {
        // 武当清挺鼻 / 丐帮英朗鼻
        d('M5.0 2.1L6.8 7.5Q5.4 8.7 4.1 8.1', null, '#9f5738', 2.1);
        o(5.8, 6.3, 1.1, .9, '#fff2d878');
      }

      // 男侠下颌青胡茬细节（少林硬汉短茬、丐帮洒脱胡茬）
      if (i === 1) {
        d('M-9 16Q3 22 15 15Q11 21 2 21Q-6 21-9 16Z', '#5c463c40', null);
        for (const bx of [-4, 0, 5, 10]) line(bx, 17.5, bx + .5, 19.3, '#523a3088', 1.2);
      } else if (i === 4) {
        for (const bx of [-2, 2, 6, 9]) line(bx, 18, bx + .6, 19.6, '#573a2985', 1.2);
      }

      // 六派专属眉型与脸部标志印记
      const tiltF = force ? 2.2 : 0;
      if (i === 0) {
        // 武当：狭长入鬓剑眉 + 淡青太极印
        d(`M-10.4 ${-3.8-tiltF*.4}L-3.2 ${-6.2}L1.5 ${-3.8+tiltF*.6}`, null, hair, 2.5);
        d(`M7.6 ${-3.8+tiltF*.6}L12.8 ${-6.3}L19.0 ${-4.2-tiltF*.4}`, null, hair, 2.5);
        d('M4.6-8.8L6.5-6.0L4.6-3.4L2.7-6.0Z', '#4fd4d8', '#1f6473', 1.1);
      } else if (i === 1) {
        // 少林：粗厚威猛金刚虎眉 + 六点戒疤 + 光头亮斑
        d(`M-11.0 ${-4.8-tiltF*.5}L-3.4 ${-7.6}L2.0 ${-3.4+tiltF}`, null, '#3b221a', 4.6);
        d(`M7.4 ${-3.4+tiltF}L13.2 ${-7.6}L19.6 ${-4.6-tiltF*.5}`, null, '#3b221a', 4.6);
        d('M-13-12Q-8-18-1-18', null, '#fff4cf88', 3.4);
        for (let r = 0; r < 2; r++) for (let c = -1; c <= 1; c++) {
          o(4.5 + c * 4.4, -14.2 + r * 3.8, 1.35, 1.35, '#8f4628');
        }
      } else if (i === 2) {
        // 唐门：纤细冷艳挑眉 + 眼下绯红泪痣
        d(`M-9.2 ${-5.0-tiltF*.3}Q-3.5 ${-7.3} 1.2 ${-4.6+tiltF*.5}`, null, hair, 1.9);
        d(`M7.8 ${-4.6+tiltF*.5}Q13.5 ${-7.6} 18.8 ${-5.4-tiltF*.3}`, null, hair, 1.9);
        o(16.2, 5.95, .9, .9, '#c9344e');
      } else if (i === 3) {
        // 峨眉：温柔远山弯柳黛眉 + 眉心朱红花钿
        d(`M-8.8 ${-4.4}Q-3.4 ${-7.6+tiltF*.5} .8 ${-5.2}`, null, '#5a3638', 1.9);
        d(`M8.2 ${-5.2}Q13.0 ${-7.6+tiltF*.5} 17.8 ${-4.4}`, null, '#5a3638', 1.9);
        d('M4.6-9.4Q6.5-6.8 4.6-4.2Q2.7-6.8 4.6-9.4Z', '#eb4d6e', null);
        o(2.6, -6.2, 1.05, 1.05, '#ff9cb4'); o(6.6, -6.2, 1.05, 1.05, '#ff9cb4');
      } else if (i === 4) {
        // 丐帮：飞扬浓眉配右断眉缺口 + 帅气左颊斜疤
        d(`M-10.2 ${-4.6-tiltF*.5}Q-4 ${-8.0} 1.5 ${-4.4+tiltF}`, null, '#462a1d', 3.6);
        line(7.6, -4.6 + tiltF, 12.0, -7.0, '#462a1d', 3.6);
        line(14.5, -6.9, 19.0, -5.0 - tiltF * .4, '#462a1d', 3.5);
        line(-12.5, 5.2, -7.2, 10.4, '#b34b34', 1.9);
        line(-11.2, 8.8, -9.0, 6.6, '#b34b34', 1.4);
      } else if (i === 5) {
        // 明教燕红缨：纤锐英气剑挑眉（额心由圣火鎏金抹额饰点缀）
        d(`M-9.6 ${-4.8-tiltF*.5}L-3.0 ${-7.3}L1.5 ${-4.2+tiltF*.8}`, null, hair, 2.3);
        d(`M7.8 ${-4.2+tiltF*.8}L13.2 ${-7.5}L19.0 ${-5.5-tiltF*.5}`, null, hair, 2.3);
      }

      // 嘴巴：男侠薄唇/豪爽大口/叼竹叶，女侠樱桃粉唇/英气红唇/绣纹面纱
      if (i === 2) {
        d('M-13 7.5Q5 11.5 21 6.8Q19.5 19.5 4 21.5Q-9.5 20-13 7.5Z', dark, ink, 2.4);
        d('M-9 10.5Q5 14 17.5 10.2', null, trim, 1.7);
        d('M2 14.5L5 12.2L8 14.5L5 17.2Z', gold, ink, 1.1);
      } else if (force) {
        if (i === 1 || i === 4 || i === 5) {
          d('M0 10.8Q5.5 9.6 11 10.8Q10.5 17.8 5.5 18.2Q.5 17.8 0 10.8Z', '#9c3226', ink, 2);
          line(1.8, 11.7, 9.2, 11.7, '#fff8e2', 2);
        } else {
          o(5.2, 13, 2.9, 3.1, '#a8442f', ink, 2);
        }
      } else if (i === 4) {
        d('M-.5 11.4Q6 13.0 12.2 10.2Q9.6 17.2 3.5 17.0Q-.2 15-.5 11.4Z', '#c9533c', ink, 2);
        line(1.5, 12.1, 10.1, 11.5, '#fff9e6', 2);
        d('M11 12.5Q19 10.5 25 14.5Q18.5 17.5 11 12.5Z', '#69c94a', '#265c29', 1.8);
        line(11.5, 12.8, 21.5, 14.2, '#d8ff99', 1.2);
      } else if (i === 1) {
        // 少林硬朗宽口
        d('M-.5 12.0Q5.5 13.5 11.8 11.4Q9.8 16.6 5.5 16.8Q1.2 16.6-.5 12.0Z', '#b84b36', ink, 2.1);
        line(2.0, 12.6, 9.4, 12.4, '#fff8e0', 1.6);
      } else if (i === 3) {
        // 峨眉娇嫩樱桃粉唇
        d('M2.4 12.2Q5.3 15.0 8.6 12.2', null, '#b54652', 2.2);
        o(5.5, 13.6, 2.3, 1.3, '#ff7f9b');
      } else if (i === 5) {
        // 明教明艳英气红唇轻勾
        d('M1.6 12.4Q5.8 15.2 11.2 10.8', null, '#a82a2a', 2.4);
        o(6.0, 13.4, 2.6, 1.2, '#e64949');
      } else {
        // 武当清冷淡然薄唇
        d('M1.4 12.6Q5.4 13.9 9.8 11.8', null, ink, 2.2);
      }

      // 前额发型与精致头饰
      if (i === 1) {
        // 少林光头留净
      } else if (i === 4) {
        d('M-20 2Q-30-7-23-14L-28-16Q-21-24-12-21L-14-27L-1-23Q9-30 17-20L24-21L20-13L25-7L15-9L11-15Q4-8-5-9L-6-13L-14-6L-15 4Z', hair);
        d('M-13-16Q-6-21 4-19', null, '#ffffff38', 2.6);
        d('M-21-10Q1-18 21-13L22-8Q1-13-20-4Z', cloth, ink, 2.4);
        d('M-19-8L-31-12L-27-5L-35-1L-20-1Z', trim, ink, 2.2);
      } else {
        d('M-20 3C-27-21-8-27 5-24Q24-22 22-3L16-11L15-6Q8-9 4-15Q1-8-7-7L-8-12Q-14-6-15 4Z', hair);
        d('M-13-14Q-6-20 5-18', null, '#ffffff48', 3);
        d('M-17-6Q-18-1-16 4', null, '#ffffff28', 1.8);
        if (i === 0) d('M-18-2Q-20 9-16 15L-13 5Z M19-4Q22 6 19 13L16 4Z', hair, ink, 1.8);
        if (i === 5) {
          d('M-19-8Q1-16 21-11L22-7L9-7L5-2L1-7L-18-3Z', gold, ink, 2.4);
          d('M-3-13L5-21L13-13L5-9Z', '#ff5b2b', gold, 2);
          o(5, -13.5, 2.6, 3.2, '#e62222', '#fff19c', 1.3);
        }
        if (i === 2) {
          d('M-20-7L-12-18L-4-11L-11-5Z', trim, ink, 2.2);
          o(-12, -11, 2.2, 2.2, '#ffffff');
        }
        if (i === 3) {
          for (let j = 0; j < 5; j++) o(-14 + Math.sin(j * tau / 5) * 5.2, -13 + Math.cos(j * tau / 5) * 5.2, 4.2, 4.2, '#ff9cb4', '#9e3852', 1.5);
          o(-14, -13, 3.4, 3.4, gold, ink, 1.2);
          line(-17, -9, -20, 1, gold, 1.8);
          o(-20, 2, 2, 2, '#ff8aa6');
        }
      }
    }
    function weapon(i, force, tier = 0, tint = null, subTint = null) {
      const accent = tint || ['#7ce3e4', '#ffcb75', '#d8a0ff', '#ffadcc', '#b9e98d', '#ff9165'][i];
      if (tier >= 2) {
        ctx.save();
        ctx.globalAlpha *= tier >= 3 ? .55 : .32;
        o(22, 0, tier >= 3 ? 28 : 20, tier >= 3 ? 11 : 8, accent);
        if (subTint) {
          ctx.globalAlpha = .58;
          o(28, 0, 20, 7, subTint);
        }
        ctx.restore();
      }
      if (i === 0) {
        const len = tier >= 3 ? 54 : tier >= 2 ? 51 : 48;
        const bladeFill = tier >= 3 ? '#fff6c4' : tier >= 2 ? accent : tier === 1 ? '#d4fbfa' : '#b5f1f0';
        d(`M0-3L${len-12}-4.4L${len} 0L${len-12} 4.4H0Z`, bladeFill);
        d(`M8 0L${len-8} 0L${len-15}-2L8-2Z`, '#fff', null);
        if (tier >= 1) line(10, 0, len - 6, 0, tier >= 3 ? accent : '#ffffff', tier >= 2 ? 2.2 : 1.4);
        d('M-8-2H3V2H-8ZM4-8H9V8H4Z', tier >= 2 ? '#ffe066' : gold, ink, 2.6);
        if (tier >= 3) {
          o(6, 0, 3.4, 3.4, accent, ink, 1.5);
          d(`M${len-10}-7L${len+4} 0L${len-10} 7`, null, '#fff8c7', 1.8);
        }
      } else if (i === 1) {
        const len = staffTip(tier);
        d(`M-33 -3.6Q-15 -4.4 4 -3.8L${len - 2} -3Q${len} -3 ${len} 0Q${len} 3 ${len - 2} 3
          Q8 3.4 -33 4Q-36 4 -36 0Q-36 -3 -33 -3.6Z`, '#b87543', '#55311f', 2.5);
        line(-31, -1.45, len - 4, -1.2, '#eabb79', 1.65);
        d(`M-32 1.4Q-13 2.4 -1 1.5T${len - 4} 1.65`, null, '#8a4c2a', 1.05);
        o(-22, 0, 4.7, 4.5, skin, '#55311f', 1.35);
        d('M-25-1L-20-1.4M-25 1.4L-20 1.2', null, '#c98f62', .8);
      } else if (i === 4) {
        const len = tier >= 3 ? 51 : tier >= 2 ? 48 : 45;
        const color = tier >= 2 ? accent : '#8abd53';
        line(-21, 0, len, 0, ink, tier >= 2 ? 10.5 : 9);
        line(-21, 0, len, 0, color, tier >= 2 ? 5.2 : 4);
        for (const x of [-18, 16, len - 8]) line(x, -3, x, 3, tier >= 1 ? gold : ink, 2.3);
        if (tier >= 2) {
          d(`M${len-6}-5L${len+6} 0L${len-6} 5Z`, '#fff6b2', ink, 2);
        }
      } else if (i === 2 && !force) {
        const sc = tier >= 3 ? 1.25 : tier >= 2 ? 1.12 : 1;
        ctx.save(); ctx.scale(sc, sc);
        d('M2-1L5-10L10-4L19-1L11 3L7 10L4 4L-3 3Z', tier >= 2 ? accent : '#91f2df', ink, 2.5);
        if (tier >= 1) o(8, 0, 2.4, 2.4, '#fff9c4', ink, 1.2);
        ctx.restore();
      } else if (i === 3 && tier >= 1) {
        // 峨眉进阶后显现青莲玉剑/玉笛/金顶环光
        const len = tier >= 3 ? 40 : tier >= 2 ? 34 : 26;
        d(`M2-2.5L${len-6}-3.5L${len} 0L${len-6} 3.5L2 2.5Z`, tier >= 2 ? accent : '#ffe2ef', ink, 2.2);
        line(6, 0, len - 4, 0, '#fffdf0', 1.6);
      } else if (i === 5) {
        // 明教醒目超长红缨长枪：超长枪杆(-42 ~ neck) + 尾鐏 + 大簇鲜红飘缨 + 亮银炽金大枪头！
        const len = tier >= 3 ? 86 : tier >= 2 ? 82 : tier === 1 ? 78 : 74;
        const neck = len - 24;
        const shaftCol = tier >= 2 ? '#c97e38' : '#8f462d';
        // 枪尾铁鐏
        d('M-48 0L-38-5L-38 5Z', tier >= 2 ? '#ffe066' : '#cfdce2', ink, 2.4);
        // 超长粗实枪杆 + 鎏金缠环
        line(-38, 0, neck + 3, 0, ink, tier >= 2 ? 10 : 9);
        line(-38, 0, neck + 3, 0, shaftCol, tier >= 2 ? 4.8 : 4);
        line(-36, -1.2, neck, -1.2, '#ffd9a088', 1.4);
        for (const gx of [-22, 4, neck - 6]) line(gx, -4, gx, 4, gold, 3);
        // 饱满醒目的朱红大枪缨（燕红缨招牌红缨，一眼辨认长枪！）
        d(`M${neck-2}-3Q${neck-13}-15 ${neck-26}-10Q${neck-17}-5 ${neck-22}-2L${neck-3}-1Z`, '#ef3224', ink, 2.2);
        d(`M${neck-2} 3Q${neck-14} 16 ${neck-28} 11Q${neck-18} 6 ${neck-23} 2L${neck-3} 1Z`, '#ff4b2b', ink, 2.2);
        d(`M${neck-5}-2Q${neck-15}-9 ${neck-21}-6M${neck-5} 2Q${neck-15} 10 ${neck-22} 7`, null, '#ffba42', 1.8);
        // 枪颈金箍与双翼月牙枪锷
        d(`M${neck-4}-5H${neck+3}V5H${neck-4}Z`, tier >= 2 ? '#ffe36e' : gold, ink, 2.4);
        d(`M${neck+1}-4Q${neck+6}-12 ${neck+12}-8Q${neck+7}-4 ${neck+6}-3Z`, tier >= 2 ? accent : '#ff7b38', ink, 2);
        d(`M${neck+1} 4Q${neck+6} 12 ${neck+12} 8Q${neck+7} 4 ${neck+6} 3Z`, tier >= 2 ? accent : '#ff7b38', ink, 2);
        // 锐利硕大的三棱钢枪头 + 中脊寒光
        const tipFill = tier >= 3 ? '#fff3b8' : tier >= 2 ? accent : '#eaf6fa';
        d(`M${neck+2}-6.5L${neck+11}-7.5L${len} 0L${neck+11} 7.5L${neck+2} 6.5Z`, tipFill, ink, 2.8);
        d(`M${neck+4}-4L${neck+11}-5L${len-2} 0H${neck+4}Z`, '#ffffff', null);
        line(neck + 4, 0, len - 4, 0, tier >= 2 ? '#ff6224' : '#9dc4d1', 1.8);
        if (tier >= 3) {
          d(`M${len-14}-10L${len+6} 0L${len-14} 10`, null, '#fff8bf', 2.2);
        }
      }
    }
    function sleeve(x, y, xx, yy, color, trim, palm) {
      const angle = Math.atan2(yy-y,xx-x), length = Math.hypot(xx-x,yy-y);
      at(x,y,angle,()=>{
        ctx.beginPath();ctx.moveTo(0,-7);
        ctx.quadraticCurveTo(length*.36,-10,length-2,-8);
        ctx.lineTo(length-2,9);
        ctx.quadraticCurveTo(1,13,-4,5);ctx.quadraticCurveTo(-8,0,0,-7);
        ctx.fillStyle=color;ctx.fill();ctx.lineWidth=3.2;ctx.strokeStyle=ink;ctx.stroke();
        line(length-6,-6,length-6,7,trim,3.5);
        o(length,0,5,palm?8:5,skin,ink,2.7);
      });
    }
    function leg(x, y, dx, up, color, roll=-up*.028) {
      const fx=x+dx, fy=-5-up;
      const knee=x+4+dx*.48;
      for (const [width,c] of [[14,ink],[8,color]]) {
        ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(knee,(y+fy)/2-1);ctx.lineTo(fx,fy);ctx.stroke();
      }
      at(fx,fy,roll,()=>{
        d('M-6-4H3L9 0Q11 5 5 5H-6Z','#593931',ink,2.8);
        line(-4,2,6,2,milk,2);
      });
    }
    function bladeFlash(end, phase, shine, tier, color) {
      at(end.x, end.y, phase * 8, () => {
        const s = (.4 + shine * .47) * (1 + tier * .12);
        ctx.scale(s, s);
        d('M0-18L4-4L15 0L4 4L0 18L-4 4L-15 0L-4-4Z', '#ffffff', color, 2.8);
      });
    }
    function blade(i, phase, mode, time, brace, body, step, tier = 0, tint = null) {
      const contact = CM.CONTACT, color = tint || CM.heroes[i].color;
      const shine = beat(phase, .1, contact, .74);
      if (!shine) return;
      const end = tip(i, body, tier);
      ctx.save();
      ctx.globalAlpha *= Math.min(1, shine * 1.25);
      if (phase > .2) {
        const points = [];
        for (let j = 0; j < 10; j++) {
          const t = phase - (10 - j) * .024;
          points.push(tip(i, stance(i, t, mode, actionStride(step, t), time, brace), tier));
        }
        points.push(end);
        // 细刃心先亮，收招时外层尾迹先断成短段。
        const boost = (1 + tier * .12) * (mode === 'awaken' ? 1.82 : mode === 'ult' ? 1.65 : mode === 'link' || mode === 'skill' ? 1.26 : 1);
        for (const [width, c] of [[11 * boost, '#35261f55'], [7.4 * boost, color + 'af'], [2.6 * boost, '#ffffff']]) {
          for (let j = 1; j < points.length; j++) {
            if (phase > .46 && j < 5 && j % 2 === 0) continue;
            const a = points[j - 1], b = points[j];
            line(a.x, a.y, b.x, b.y, c, width * (j / 10) * (.45 + .55 * shine));
          }
        }
      }
      bladeFlash(end, phase, shine, tier, color);
      ctx.restore();
    }

    function spriteHero(art, i, phase, mode, action, step, body, fx, tier, tint) {
      let frame = 0;
      if (action && mode === 'guard') frame = 3;
      else if (action && phase >= .12 && phase < .83) {
        frame = phase < CM.CONTACT - .04 ? 1 : phase < .56 ? 2 : 3;
      }
      const shift = body.dx * .35 + step * 1.5;
      const hop = -body.hop * .65 - Math.abs(step) * 2.2;
      const lean = (body.tilt * .23 + step * 4) * radians;
      at(shift, hop, lean, () => {
        ctx.drawImage(art.image, (frame % 2) * spriteWidth, Math.floor(frame / 2) * spriteHeight,
          spriteWidth, spriteHeight, -170 * spriteScale, -336 * spriteScale,
          spriteWidth * spriteScale, spriteHeight * spriteScale);
        if (fx && frame === 2) {
          const shine = beat(phase, CM.CONTACT - .04, CM.CONTACT, .53);
          if (shine) {
            ctx.globalAlpha *= shine;
            bladeFlash(art.tip, phase, shine, tier, tint || CM.heroes[i].color);
          }
        }
      });
    }

    function hero(i, phase, gait, moving, time, mode, fx = false, brace = 0, weaponTier = 0, weaponTint = null, weaponSubTint = null) {
      const [cloth, dark, , trim] = fabrics[i];
      const action = phase >= 0 && phase < 1;
      const step = moving ? Math.sin(gait) : 0;
      const stride = actionStride(step, phase);
      const force = action && phase > .24 && phase < .58;
      const body = stance(i, phase, mode, stride, time, brace);
      const art = heroSprites.get(i);
      if (art?.image.naturalWidth) {
        spriteHero(art, i, phase, mode, action, stride, body, fx, weaponTier, weaponSubTint || weaponTint);
        return;
      }
      const { tilt, dx, lift, knee, hop, push, coil, hx, hy, angle, ox, oy, drag } = body;
      const [reach, rise] = steps[i];
      const swing = Math.sin(time * 4 + i) * .09 + stride * .2 + tilt * .012 + drag;
      leg(-8, -23 + lift, -stride * reach - dx * .34 - push * 5, Math.max(0, -stride) * rise + hop + push * 3, dark,
        stride * .16 + push * .23);
      leg(9, -23 + lift, stride * reach + dx * .54 + push * 5, Math.max(0, stride) * rise + knee + hop, cloth,
        -stride * .16 - knee * .022 - coil * .12);
      at(dx * .64, -38 + lift, tilt * radians, () => {
        // 门派专属披风/飘带
        at(-10, -5, swing, () => {
          if (i === 5) {
            d('M4-6Q-14-12-26-2L-40 4L-29 10L-36 16Q-18 17-7 6L5 5Z', '#d63022', ink, 2.6);
            d('M-3-2Q-18 1-30 9', null, gold, 2);
          } else {
            d('M4-5Q-11-10-21-3L-33-3L-26 3L-32 8Q-19 11-9 4L4 4Z', trim, ink, 2.5);
          }
        });
        sleeve(7, -3, ox, oy, i === 1 ? '#e8a260' : dark, trim, false);
        // 门派定制上衣与下摆质感
        d('M-13-11L10-10Q16-3 14 8L-15 7Z', cloth, ink, 2.7);
        d('M-11-9L6-8L10 6L-12 6Z', '#ffffff24', null);
        at(0, 7, -swing * .41, () => {
          d('M-14-1L13-2L21 13Q2 20-21 13Z', cloth, ink, 2.6);
          d('M-13 0L-6 3L14 1L18 11L-17 13Z', dark, null);
          d('M-16 9L-5 12L-1 7L4 12L15 9', null, trim, 3);
        });
        // 各派标志性胸饰、肩甲与腰挂，一眼分辨人物风采！
        if (i === 0) {
          d('M-13-10Q0-5 11-10L8-3Q0 0-10-3Z', trim, ink, 2);
          d('M-10-8L4 4L12-8', null, gold, 2.8);
          o(4, 1, 4.4, 4.4, '#ffffff', ink, 1.6);
          d('M4-3.4A3.4 3.4 0 0 1 4 3.4A1.7 1.7 0 0 1 4 0A1.7 1.7 0 0 0 4-3.4Z', '#2d6e7e', null);
        } else if (i === 1) {
          d('M-13-10L11 5L14 8L-15 7Z', '#c93c28', ink, 2.2);
          d('M-11-9L10 4', null, gold, 2.2);
          for (let j = -2; j <= 2; j++) {
            o(5.5 * j + 1, -3 + Math.abs(j) * 2.2, 3.6, 3.6, '#7a351c', ink, 1.8);
            o(5.5 * j, -4 + Math.abs(j) * 2.2, 1.1, 1.1, '#ffd499');
          }
        } else if (i === 2) {
          d('M-14-11Q-4-15 5-9L-12-4Z', trim, ink, 2);
          line(-11, -8, 11, 5, '#3b244d', 4);
          for (const k of [-3, 1, 5]) line(k - 2, k * .6 - 3, k + 3, k * .6 - 7, '#d8fff8', 2);
        } else if (i === 3) {
          d('M-13-10Q0-3 12-9L9-2Q0 2-11-2Z', trim, ink, 2);
          d('M-10-8L4 4L12-8', null, gold, 2.4);
          o(3, 2, 3.2, 4, '#8cf5df', '#237568', 1.4);
        } else if (i === 4) {
          d('M-10-8L3 4L11-8', null, '#c94c32', 3);
          d('M-10-1H-3V5H-10Z', '#c99754', ink, 1.6);
          at(-12, 9, -.25 - swing * .4, () => {
            o(0, 4, 6.2, 6.8, '#e87828', ink, 2.2);
            o(0, -4, 4.2, 4.4, '#f59238', ink, 2);
            o(-2, 2, 1.8, 2.2, '#ffe099');
            line(-4, -1, 4, -1, '#c93324', 2.4);
          });
        } else if (i === 5) {
          d('M-15-11Q-5-16 4-10L-12-3Z', gold, ink, 2.2);
          d('M4-10Q13-14 16-6L7-3Z', gold, ink, 2);
          d('M-10-8L4 4L12-8', null, gold, 2.8);
          o(3, -1, 5.2, 5.2, '#ffd659', ink, 2);
          d('M3-4.2Q5.4-1 3 2.2Q.6-1 3-4.2Z', '#e83822', null);
        }
        d('M-14 4Q0 7 14 4V10Q0 13-14 10Z', i === 5 ? '#8f2920' : i === 0 ? '#2b5e6b' : '#6d3b30', ink, 2);
        o(5, 8, 4.2, 4.2, i === 0 || i === 2 ? trim : gold, ink, 2);
        at(2, -29, -tilt * .009 + Math.sin(time * 2 + i) * .034, () => {
          head(i, !action && (time + i * .6) % 3.7 > 3.56, force, swing);
        });
        at(hx, hy, angle, () => weapon(i, force, weaponTier, weaponTint, weaponSubTint));
        sleeve(-10, 0, hx, hy, cloth, trim, i === 3);
      });
      if (fx && action) blade(i, phase, mode, time, brace, body, step, weaponTier, weaponSubTint || weaponTint);
    }

    // 不同军种共用步态和受击动作，靠坐骑、武器和盔冠辨认身份。
    function enemy(k, phase, hit, cast, part, stagger) {
      const boss = k >= 5, horse = k===1 || k===6;
      const fallen = part==='fallen';
      const air = part==='up' ? 1 : part==='drop' ? -1 : 0;
      const coat = ['#945149','#db7145','#586579','#7d5991','#c7863e','#ba4030','#569494','#556284','#d47735','#735087','#a93a40'][k];
      const trim = boss ? gold : '#ec6345';
      const step = Math.sin(phase);
      const bob = Math.abs(step)*4;
      if (horse && !fallen) {
        for (let j=-1;j<=1;j+=2) {
          leg(14*j,-20,air ? -j*6 : j*step*11,air ? 8+j*air*3 : Math.max(0,j*step)*7,'#a46135');
        }
        at(0,-23-bob,0,()=>{
          d('M-18-8Q-34-21-39 1Q-31-2-24 6Z','#61382d');
          d('M-22-7Q-11-15 11-8L15-22L11-32L23-26L32-28L30-21L39-8Q41-1 31 0L23-2L17 12Q-28 19-22-7Z','#c67d45');
          d('M14-23L19-14L10 0L6-10ZM31-14L38-11Q42-4 35-2L27-3Z','#ffe2ab',ink,2.3);
          o(26,-17,2.5,3,ink);
        });
        if (part==='mount') return;
      } else {
        leg(-9,-24,air ? 11*air : -10*step,air ? 10+air*5 : Math.max(0,-step)*9,coat);
        leg(9,-24,air ? -8*air : 10*step,air ? 9-air*5 : Math.max(0,step)*9,coat);
      }
      at(hit*10-stagger*8,-37-bob-(horse&&!fallen?15:0)+cast*5+stagger*4,
        .17*hit+.08*step-.24*cast-stagger*.25,()=>{
        if(horse)ctx.scale(.81,.81);
        d('M-13-15H13L20 15Q0 23-18 14Z',coat);
        d('M-15 4Q1 7 15 4L16 10L-16 9Z','#532f28',ink,2.6);
        o(4,7,4,4,gold,ink,2);
        if (boss) d('M-10-6Q-30-9-35 14L-42 19Q-25 24-11 13Z','#cc4c39');
        at(0,-27,-hit*.16-stagger*.17,()=>{
          o(0,0,22,20,'#613b34',ink);
          d('M-11-3Q5-7 22-3Q25 11 8 11Q-10 11-11-3Z','#ffcd8b',ink,2.7);
          for (const x of [0,14]) {
            line(x-3,x===0?0:2,x+3,x===0?2:0,ink,3.8);
            if(fallen || stagger)line(x-2,4,x+2,-2,ink,2.6);
          }
          d('M-17 8Q4 4 20 9Q9 28-12 15Z',coat,ink,2.7);
          if(fallen && k!==3 && k!==4) return;
          if (boss || k===2 || horse) {
            d('M-20-10Q-33-23-8-26Q-2-41 5-26Q23-27 25-5Q8-9-12-6L-17 2L-24 0Z',coat);
            d('M-17-10L-10-15Q4-11 24-14L25-6L-14-5Z',trim,ink,2.5);
            d('M1-27Q-4-45-28-33L-37-36Q-29-20-14-28L-5-24Z',trim);
            if (k===7 || k===10) d('M-12-17Q-23-17-27-29Q-29-8-7-10L1-5L8-10Q28-9 30-29Q22-15 10-17L2-26Z',gold);
            if (k===5 || k===8) d('M-14-23L2-34L18-22L3-13Z',gold,ink,2.6);
            if (k===9) d('M-22-11L-29-24L-6-16L2-8L19-19L27-24L24-11L3 0Z',gold);
          } else if (k===3) {
            d('M-29-6Q-22-22 4-28L30-8Q2-3-29-6Z','#eba34d');
            d('M-13-12L0-22L14-12',null,'#98572d',3);
          } else {
            d('M-18-14Q-31-23-39-15L-28-9L-39-3L-18-6Z',trim);
            d('M-22-14Q-10-19 21-12L23-6Q2-9-21-5Z',trim,ink,2.6);
          }
        });
        const reach = 20 + hit*10 - cast*12 - step*4-stagger*7;
        if (k===4) {
          o(11,1,17,17,trim,ink);o(14,0,13,14,milk,ink,2.6);
          o(14,0,6,6,coat);
          if (!fallen) for (const side of [-1,1]) {
            const top=14+side*(11-hit*6);
            line(14-side*6,5,top,-17+hit*10,ink,4);
            o(top,-17+hit*10,4,4,gold,ink,2.5);
          }
        } else if (k===3 || k===8) {
          if(!fallen) at(reach,1,.12*step,()=>{
            d('M-5-19Q19-1-5 18L-14 0Z',null,ink,3.5);line(-12,0,13,0,gold,3);
          });
        } else if(!fallen || k!==0) {
          at(reach,2,-.76+hit*1.06-cast*.9-stagger*.65,()=>{
            if (k===5 || k===10) {
              line(-19,0,49,0,ink,6);
              d('M24 0Q16-18 6-22L14-24L8-31Q34-28 41 0Z','#e95035');
              d('M38-5L53 0L38 5Z',gold,ink,2.5);
            } else {
              d('M-8 2L34-6Q35 5 8 7H-8Z','#eaeedc');
              line(6,-5,6,9,ink,5);line(6,-4,6,8,gold,2);
            }
          });
        }
        sleeve(-9,1,reach,3,coat,trim);
        if (!fallen && (k===2 || k===7)) {
          d('M-21-7L-8-11L4-5L1 12L-9 17L-20 10Z','#788da2');
          d('M-15 2L-9-3L-3 3L-9 9Z',gold,ink,2.2);
        }
      });
    }
    return { hero, enemy };
  }
  function tile(width,height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.lineJoin = ctx.lineCap = 'round';
    return ctx;
  }
  const faces = new Map();
  function portrait(hero) {
    const i = hero.index;
    const art = heroSprites.get(i);
    if (art) return art.portrait;
    if (!faces.has(i)) {
      const ctx = tile(180,180);
      const grad = ctx.createRadialGradient(90, 78, 14, 90, 90, 118);
      grad.addColorStop(0, '#fff7dc');
      grad.addColorStop(.52, fabrics[i][4]);
      grad.addColorStop(1, fabrics[i][1]);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 180, 180);
      ctx.save();
      ctx.translate(90, 86);
      for (let n = 0; n < 12; n++) {
        ctx.rotate(tau / 12);
        pens(ctx).shape('M0 0L-13-145H13Z', '#fff7df3a', null);
      }
      ctx.restore();
      // 胸像特写取景：放大脸部五官、头饰与肩部配饰，小头像亦清晰明艳一眼辨认！
      ctx.save();
      ctx.translate(90, 92);
      ctx.scale(2.95, 2.95);
      ctx.translate(-4, 67);
      illustrator(ctx).hero(i, -1, 0, false, 0);
      ctx.restore();
      faces.set(i, ctx.canvas.toDataURL());
    }
    return faces.get(i);
  }
  function createActors(ctx) {
    const art = illustrator(ctx);
    const frames = new Map();
    // 小兵多时，同一兵种的同一动作只描一次。侠客则逐帧调整关节。
    function soldier(kind, stride, hit, cast, part, stagger=0) {
      // 群攻时同兵种复用命中、后仰和两张腾空帧，抬腿与落地时的姿势分开绘制。
      const n = part==='fallen' ? 22 : part==='mount' ? 23 :
        part==='up' ? 26 : part==='drop' ? 27 :
        stagger>0 ? (stagger>.6 ? 24 : 25) :
        hit>0 ? 12+Math.round(hit*5) : cast>0 ? 18+Math.round(cast*3) : Math.round(stride*12/tau)%12;
      const key = kind*28+n;
      if (!frames.has(key)) {
        const brush = tile(204,168);
        brush.scale(1.35,1.35);brush.translate(62,120);
        illustrator(brush).enemy(kind,n<12?n*tau/12:0,n>=12&&n<18?(n-12)/5:0,
          n>=18&&n<22?(n-18)/3:0,part,n===24 ? .46 : n===25 || n===26 ? 1 : n===27 ? .36 : 0);
        frames.set(key,brush.canvas);
      }
      ctx.drawImage(frames.get(key),-62,-120,204/1.35,168/1.35);
    }
    return { hero:art.hero, soldier };
  }
  Object.assign(CM, { pens, portrait, createActors });
})();
