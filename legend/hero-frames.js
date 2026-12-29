// 战场、选人和小头像共用同一份线稿。脚底为原点，朝右，100 单位约为一身高。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const ink = '#35261f', milk = '#fff1c9', gold = '#ffc44b', skin = '#ffce91';
  const paths = new Map();
  const tau = 2 * Math.PI;
  function pens(ctx) {
    function paint(path, fill, stroke, width) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
      if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(path); }
    }
    function shape(data, fill, stroke = ink, width = 3.5) {
      if (!paths.has(data)) paths.set(data, new Path2D(data));
      paint(paths.get(data), fill, stroke, width);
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
    ['#74cfcc','#358e9d','#353243','#f4fbda','#9be0db'],
    ['#ffba39','#d87729','#6e4336','#bc402b','#ffda79'],
    ['#a58ae1','#654886','#392d47','#6cf0d8','#cdb7f4'],
    ['#f797a1','#d7516a','#4a3030','#fff2ce','#ffbdba'],
    ['#95c454','#4f824c','#69402c','#ffd259','#b9dc85'],
    ['#f2573e','#b63532','#733334','#ffc645','#ffa35c'],
  ];
  // 每列为倾身角、重心横移、下沉、抬膝、主手坐标、兵器角、副手坐标。
  // 每派各有预备、蓄势、出手、命中、越过目标和回势，帧间按实际时间补间。
  const forms = [
    // 武当提腕挑剑
    [[0,0,0,0,21,5,-44,-18,7],[-12,-5,4,10,8,11,-102,-24,2],[-4,-3,6,7,14,13,-60,-19,-4],
      [13,12,-3,0,34,-6,-13,-26,7],[17,15,-5,2,31,-15,-36,-23,13],[5,5,-2,4,26,-10,-63,-14,9]],
    // 少林抡杖，落地时压低膝盖
    [[-3,0,0,0,20,3,-72,-14,8],[-14,-6,3,10,-15,-15,-113,19,-9],[-8,-3,-9,16,13,-22,-79,22,0],
      [19,7,7,0,25,4,16,12,-1],[13,8,10,0,22,7,18,10,2],[2,1,4,0,23,4,-26,-10,6]],
    // 唐门收肩，腾身甩镖
    [[-5,0,0,0,17,4,-24,-17,8],[-21,-5,6,4,-18,-3,-89,22,2],[-12,-3,-4,12,-9,-16,-73,21,4],
      [15,9,-9,13,35,-10,-7,-21,3],[20,12,-4,5,32,0,8,-24,14],[8,5,4,0,18,8,33,-13,9]],
    // 峨眉翻袖推掌
    [[0,0,0,0,20,4,-32,-18,1],[-8,-5,3,8,5,-2,-64,14,9],[-14,-4,-3,12,10,-14,-79,-12,12],
      [9,9,-6,2,32,-8,-17,-25,-14],[14,11,-2,0,34,-3,-6,-18,-20],[-3,3,3,2,22,6,-22,-20,5]],
    // 丐帮错步横扫
    [[8,0,0,0,19,9,18,-15,0],[0,-4,7,5,-21,4,161,18,-6],[-8,-5,9,9,-5,16,111,21,-7],
      [18,9,4,0,31,5,4,-23,1],[7,14,1,3,27,-5,-24,-26,-9],[-7,4,4,0,12,3,-68,-15,-5]],
    // 明教蹬地送令
    [[4,0,0,0,20,5,-26,-14,8],[-16,-7,4,10,-12,5,-53,18,-7],[-9,-9,7,8,-7,7,-20,24,-3],
      [18,16,-2,0,35,-4,-16,-23,7],[22,18,4,0,36,-1,-12,-19,14],[4,6,3,2,23,7,-35,-17,5]],
  ];
  const times = [0, .16, .26, CM.CONTACT, .46, .69, 1];
  function pose(index, phase) {
    const seq = forms[index];
    if (phase < 0 || phase >= 1) return seq[0];
    let k = 0;
    while (phase > times[k+1]) k++;
    const a = seq[k], b = seq[k+1] || seq[0];
    const t = (phase-times[k]) / (times[k+1]-times[k]);
    const mix = k === 2 ? t*t : t*t*(3-2*t);
    return a.map((v, i) => v + (b[i]-v)*mix);
  }

  // 绝技与合招的第二个重拍。挑剑、沉杖、扬镖、展袖、反扫、送令各有落点。
  const releases = [
    [-9, 9,-5,14, 22,-22,-67,-24,13],
    [15, 9, 9, 0, 27,  6, 12, 18,-8],
    [ 9,11,-5,18, 33, -9,-24,-28,-14],
    [-6, 1,-8,10, 26,-18,-43,-25,-18],
    [-9,14, 3, 6, 23,-11,-74,-26, 1],
    [24,19, 0, 1, 40,-14,-27,-24, 8],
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
  const tips = [48,45,7,6,45,35];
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
    const frame=pose(i,phase);
    const release=mode==='ult'?beat(phase,.27,.5,.79):
      mode==='guard' || mode==='skill' ? beat(phase,.19,.38,.85) : 0;
    const accent=mode==='guard'?guards[i]:releases[i];
    const dash=mode==='dash'?beat(phase,.16,CM.CONTACT,.63):0;
    const land=beat(phase,.49,.67,.91);
    const push=beat(phase,.22,.38,.6);
    const coil=beat(phase,.035,.17,.31);
    const [lean,dx,dip,knee,hx,hy,angle,ox,oy]=release
      ?frame.map((v,j)=>v+(accent[j]-v)*release):frame;
    const hop=mode==='ult'?leaps[i]*beat(phase,.27,.46,.65):dash*8;
    const tilt=lean+Math.abs(stride)*9+dash*15-brace*11;
    const lift=dip-hop-Math.abs(stride)*4+Math.sin(time*3+i)*1.35+
      land*(mode==='swing'?2:6)+brace*5;
    return {
      tilt, dx:dx+dash*8-coil*2, lift, knee:knee+dash*11, hop, push, coil,
      hx:hx+stride*8+dash*4-brace*7, hy:hy+Math.abs(stride)*3-brace*6,
      angle:(angle+stride*12-dash*9-brace*23)*radians,
      ox:ox-stride*9-dash*7+brace*9, oy:oy+stride*4-brace*11,
      drag:beat(phase,.28,.48,.71)*.33-land*.17+dash*.27
    };
  }
  // 取和画人物相同的肩、腕、兵器旋转。反向追击时由外层画布一起镜像。
  function tip(i,p) {
    const a=p.tilt*radians, b=a+p.angle;
    return {
      x:p.dx*.64+p.hx*Math.cos(a)-p.hy*Math.sin(a)+tips[i]*Math.cos(b),
      y:p.lift-38+p.hx*Math.sin(a)+p.hy*Math.cos(a)+tips[i]*Math.sin(b)
    };
  }

  function illustrator(ctx) {
    const { shape: d, oval: o, line, at } = pens(ctx);
    // 发髻、花钗和发带保持大轮廓，即使缩小也能认出各派。
    function head(i, blink, force, sway) {
      const [cloth, dark, hair, trim] = fabrics[i];
      const face = i === 4 || i === 1 ? '#f7b978' : skin;
      if (i === 0 || i === 5) {
        at(-10,-16,sway,()=>{
          d('M2 1Q-21-16-25 4Q-29 16-38 13Q-30 28-16 16L-18 22Q-4 19 2 1Z',hair);
          d('M-6 0Q-17-4-19 7',null,'#fff1c944',3);
          d('M-3-4Q-24-9-34 3L-24 2L-25 8L-2 1Z',cloth,ink,2.6);
        });
      }
      if (i === 0 || i === 3) {
        o(-5,-21,10,9,hair,ink);
        d('M-16-21L6-23L8-17L-15-14Z',i===0?gold:cloth,ink,2.6);
      }
      if (i === 2) for (const side of [-1,1]) {
        o(16*side,-14,8,9,hair,ink); o(17*side,-13,3,3,trim);
      }
      if (i === 3) {
        d('M-17-9Q-26 8-21 25Q-12 20-10 5M14-6Q24 6 20 23L12 15',hair);
      }
      o(0,0,21,20,face,ink);
      d('M-17 0Q-12 18 13 13Q-8 27-18 8Z','#dd785c65',null);
      if (i === 1) {
        d('M-13-9Q-9-15-3-15',null,'#ffe8ae',3);
        for (let j=-1;j<=1;j++) o(5+j*5,-10,1.6,1.6,'#a15132');
      } else if (i === 4) {
        d('M-20 4Q-30-6-23-13L-28-15Q-21-23-13-20L-15-26L-2-22Q8-29 16-19L24-20L20-12L25-6L15-7L12-13Q4-5-5-5L-5-10L-14-3L-15 6Z',hair);
        d('M-21-9Q1-18 21-13L22-8Q1-12-20-2Z',cloth,ink,2.5);
        d('M-19-7L-30-11L-27-4L-35 0L-20 0Z',trim,ink,2.4);
      } else {
        d('M-20 5C-28-21-8-27 5-23Q24-22 22-2L14-10L15-5Q5-7 2-14Q0-7-10-4L-9-10Q-14-5-15 6Z',hair);
        d('M-14-12Q-11-17-6-17',null,'#ffffff50',3.3);
        if (i === 5) d('M-18-6Q1-13 21-10L22-6L9-6L6-1L2-6L-17-1Z',gold,ink,2.4);
        if (i === 2) d('M-20-6L-13-16L-6-10L-12-4Z',trim,ink,2.4);
        if (i === 3) {
          for (let j=0;j<5;j++) o(-15+Math.sin(j*tau/5)*5,-12+Math.cos(j*tau/5)*5,4,4,'#ff99aa',ink,1.6);
          o(-15,-12,3.5,3.5,gold);
        }
      }
      d('M-16 2Q-24-4-23 5Q-22 10-15 10',face,ink,2.7);
      for (const a of [-4,13]) {
        o(a+(a<0?-4:3),8,4,2.6,'#ed8162');
        if (blink) line(a-2,4,a+2,3,ink,2.9);
        else line(a,1,a,5,ink,3.8);
        if (force) line(a-3,a<0?-4:-2,a+3,a<0?-2:-4,ink,2.4);
      }
      if (i===2) d('M-12 8Q6 12 20 6Q19 18 5 20Q-7 19-12 8Z',dark,ink,2.2);
      else if (force) o(5,12,3,3,'#a8442f',ink,2);
      else if (i===4 || i===1) d('M0 10Q6 12 11 9Q6 20 0 10Z','#d86249',ink,2);
      else d('M1 11Q5 15 9 10',null,ink,2.4);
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
      } else if (i === 1 || i === 4) {
        const len = tier >= 3 ? 51 : tier >= 2 ? 48 : 45;
        const color = tier >= 2 ? accent : i === 1 ? '#e69b45' : '#8abd53';
        line(-21, 0, len, 0, ink, tier >= 2 ? 10.5 : 9);
        line(-21, 0, len, 0, color, tier >= 2 ? 5.2 : 4);
        for (const x of [-18, 16, len - 8]) line(x, -3, x, 3, tier >= 1 ? gold : ink, 2.3);
        if (i === 1) {
          o(len - 2, 0, tier >= 2 ? 10 : 8, tier >= 2 ? 9 : 7, tier >= 3 ? '#ffe878' : gold, ink, 2.8);
          o(len - 2, 0, 3.5, 3.5, tier >= 2 ? accent : '#603322');
          o(len - 5, 9, 3.5, 4.5, gold, ink, 1.8); o(len + 3, 8, 3.5, 4.5, gold, ink, 1.8);
        } else if (tier >= 2) {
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
        const len = tier >= 3 ? 42 : tier >= 2 ? 38 : 35;
        d(`M-10-4H${len-15}L${len} 0L${len-15} 5H-10Z`, tier >= 2 ? '#ffe066' : gold);
        d(`M5-1L13-9L18-4L${len-7}-8L${len-10} 0L${len-7} 8L14 5Z`, tier >= 2 ? accent : '#ff5839', ink, 2.2);
        d('M11 0L24-2.4L20 2.4Z', milk, null);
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
    function blade(i, phase, mode, time, brace, body, step, tier = 0, tint = null) {
      const contact = CM.CONTACT, color = tint || CM.heroes[i].color;
      const shine = beat(phase, .1, contact, .74);
      if (!shine) return;
      const end = tip(i, body);
      ctx.save();
      ctx.globalAlpha *= Math.min(1, shine * 1.25);
      if (phase > .2) {
        const points = [];
        for (let j = 0; j < 10; j++) {
          const t = phase - (10 - j) * .024;
          points.push(tip(i, stance(i, t, mode, actionStride(step, t), time, brace)));
        }
        points.push(end);
        // 饱满三层挥砍光刃残影：暗色轮廓 + 高饱和刀气带 + 纯白锐利刃心，刀剑棍棒一眼可见！
        const boost = (1 + tier * .16) * (mode === 'ult' ? 1.45 : mode === 'skill' ? 1.2 : 1.05);
        for (const [width, c] of [[24 * boost, '#35261f88'], [19 * boost, color + 'dd'], [7.5 * boost, '#ffffff']]) {
          for (let j = 1; j < points.length; j++) {
            const a = points[j - 1], b = points[j];
            line(a.x, a.y, b.x, b.y, c, width * (j / 10) * (.45 + .55 * shine));
          }
        }
      }
      at(end.x, end.y, phase * 8, () => {
        const s = (.65 + shine * .75) * (1 + tier * .15);
        ctx.scale(s, s);
        d('M0-18L4-4L15 0L4 4L0 18L-4 4L-15 0L-4-4Z', '#ffffff', color, 2.8);
      });
      ctx.restore();
    }
    function hero(i, phase, gait, moving, time, mode, fx = false, brace = 0, weaponTier = 0, weaponTint = null, weaponSubTint = null) {
      const [cloth, dark, , trim] = fabrics[i];
      const action = phase >= 0 && phase < 1;
      const step = moving ? Math.sin(gait) : 0;
      const stride = actionStride(step, phase);
      const force = action && phase > .24 && phase < .58;
      const body = stance(i, phase, mode, stride, time, brace);
      const { tilt, dx, lift, knee, hop, push, coil, hx, hy, angle, ox, oy, drag } = body;
      const [reach, rise] = steps[i];
      const swing = Math.sin(time * 4 + i) * .09 + stride * .2 + tilt * .012 + drag;
      leg(-8, -23 + lift, -stride * reach - dx * .34 - push * 5, Math.max(0, -stride) * rise + hop + push * 3, dark,
        stride * .16 + push * .23);
      leg(9, -23 + lift, stride * reach + dx * .54 + push * 5, Math.max(0, stride) * rise + knee + hop, cloth,
        -stride * .16 - knee * .022 - coil * .12);
      at(dx * .64, -38 + lift, tilt * radians, () => {
        at(-10, -5, swing, () => {
          d('M4-5Q-11-10-21-3L-33-3L-26 3L-32 8Q-19 11-9 4L4 4Z', trim, ink, 2.7);
        });
        sleeve(7, -3, ox, oy, dark, trim, false);
        d('M-12-11L9-10Q15-3 13 8L-14 7Z', cloth, ink, 2.7);
        at(0, 7, -swing * .41, () => {
          d('M-14-1L13-2L20 12Q2 19-20 12Z', cloth);
          d('M-13 0L-6 3L14 1L17 10L-16 12Z', dark, null);
          d('M-15 9L-5 11L-1 7L4 11L14 9', null, trim, 3.1);
        });
        d('M-10-8L4 4L12-8', null, trim, 3.1);
        d('M-14 4Q0 7 14 4V10Q0 13-14 10Z', '#784238', ink, 2);
        o(5, 8, 4, 4, gold, ink, 2);
        if (i === 1) for (let j = -1; j <= 1; j++) o(7 * j, -2 - Math.abs(j) * 3, 3.5, 3.5, '#9a5436', ink, 2);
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
      const coat = ['#945149','#db7145','#586579','#7d5991','#c7863e','#ba4030','#569494','#556284','#d47735','#735087','#a93a40'][k];
      const trim = boss ? gold : '#ec6345';
      const step = Math.sin(phase);
      const bob = Math.abs(step)*4;
      if (horse && !fallen) {
        for (let j=-1;j<=1;j+=2) {
          leg(14*j,-20,j*step*11,Math.max(0,j*step)*7,'#a46135');
        }
        at(0,-23-bob,0,()=>{
          d('M-18-8Q-34-21-39 1Q-31-2-24 6Z','#61382d');
          d('M-22-7Q-11-15 11-8L15-22L11-32L23-26L32-28L30-21L39-8Q41-1 31 0L23-2L17 12Q-28 19-22-7Z','#c67d45');
          d('M14-23L19-14L10 0L6-10ZM31-14L38-11Q42-4 35-2L27-3Z','#ffe2ab',ink,2.3);
          o(26,-17,2.5,3,ink);
        });
        if (part==='mount') return;
      } else {
        leg(-9,-24,-10*step,Math.max(0,-step)*9,coat);
        leg(9,-24,10*step,Math.max(0,step)*9,coat);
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
    if (!faces.has(i)) {
      const ctx = tile(180,180);
      ctx.fillStyle=fabrics[i][4];ctx.fillRect(0,0,180,180);
      ctx.translate(90,89);
      for (let n=0;n<12;n++) {
        ctx.rotate(tau/12);
        pens(ctx).shape('M0 0L-14-140H14Z','#fff5d941',null);
      }
      ctx.scale(2.48,2.48); ctx.translate(-1,69);
      illustrator(ctx).hero(i,-1,0,false,0);
      faces.set(i,ctx.canvas.toDataURL());
    }
    return faces.get(i);
  }
  function createActors(ctx) {
    const art = illustrator(ctx);
    const frames = new Map();
    // 小兵多时，同一兵种的同一动作只描一次。侠客则逐帧调整关节。
    function soldier(kind, stride, hit, cast, part, stagger=0) {
      // 22、23 是骑手和坐骑，24、25 是接触闪光与后仰。群攻时复用着色后的帧。
      const n = part==='fallen' ? 22 : part==='mount' ? 23 :
        stagger>0 ? (stagger>.6 ? 24 : 25) :
        hit>0 ? 12+Math.round(hit*5) : cast>0 ? 18+Math.round(cast*3) : Math.round(stride*12/tau)%12;
      const key = kind*26+n;
      if (!frames.has(key)) {
        const brush = tile(204,168);
        brush.scale(1.35,1.35);brush.translate(62,120);
        illustrator(brush).enemy(kind,n<12?n*tau/12:0,n>=12&&n<18?(n-12)/5:0,
          n>=18&&n<22?(n-18)/3:0,part,n===24 ? .46 : n===25 ? 1 : 0);
        if(n===24) {
          // 经典动作游戏高对比纯白受击闪帧，打中瞬间极具肉感。
          brush.globalCompositeOperation='source-atop';
          brush.fillStyle='#ffffffec';brush.fillRect(-62,-120,152,125);
        }
        frames.set(key,brush.canvas);
      }
      ctx.drawImage(frames.get(key),-62,-120,204/1.35,168/1.35);
    }
    return { hero:art.hero, soldier };
  }
  Object.assign(CM, { pens, portrait, createActors });
})();
