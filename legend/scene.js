// 关城和大厅画在独立的底层，尺寸或场景改变时才重绘远景。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { field, heroes, foes, MAX_OIL } = CM;
  const tau = Math.PI*2, brown = '#3b2b23', paper = '#fff1cf';
  const X = x => 278 + 1322*x/field.right;
  const Y = y => 474 + 6.15*y;
  function landscape(canvas, lobby) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0);
    ctx.lineCap=ctx.lineJoin='round';
    const { shape:d, oval:o, line, at } = CM.pens(ctx);
    function grad(a,b,start,end) {
      const fill=ctx.createLinearGradient(0,a,0,b);
      fill.addColorStop(0,start);fill.addColorStop(1,end);return fill;
    }
    function box(x,y,w,h,c) { ctx.fillStyle=c;ctx.fillRect(x,y,w,h); }
    function place(x,y,s,fn) { at(x,y,0,()=>{ctx.scale(s,s);fn();}); }
    function cloud(x,y,k) {
      place(x,y,k,()=>{
        d('M-116 1Q-114-20-79-18Q-77-44-45-37C-31-90 38-78 44-36Q76-47 86-16Q145-12 119 1Z','#fff6cf','#ba8960',3.4);
        d('M-91-8H64M-48-21Q-30-39-16-20Q-8-33 17-23',null,'#efd399',6);
        line(82,1,146,1,'#fff7dc',5);
      });
    }
    function peak(x,y,k,c) {
      place(x,y,k,()=>{
        d('M-195 242C-151 188-111 178-67 86C-13-42 25-5 52 52Q112 180 209 242Z',c,'#52685b',4);
        d('M-65 88Q-11-37 30 21Q-3 16-12 77L-21 62L-42 104L-44 77Z','#fff4c798',null);
        d('M28 60Q29 81 51 116M60 130L74 149',null,'#355c5840',8);
      });
    }
    function tree(x,y,k,autumn=false) {
      place(x,y,k,()=>{
        d('M-15 3L-7-69L-28-99L0-84L21-113L10-75L10-10L22 3Z','#ae5b37');
        d('M-9-49L-32-70Q-68-54-70-91Q-90-125-52-135Q-57-163-19-160Q-6-196 30-167Q61-172 58-136Q92-120 75-93Q81-61 46-63Q34-34-9-49Z',autumn?'#d96332':'#478057',brown,5);
        d('M-65-105Q-82-128-49-132Q-54-160-17-157Q-2-191 27-164Q59-169 54-134Q75-126 71-109Q47-120 36-95Q14-109-1-85Q-28-111-46-88Z',autumn?'#ffaf31':'#98be51',null);
        d('M-43-130Q-48-149-20-148M-7-153Q6-174 22-152M46-103L53-111',null,autumn?'#ffe475':'#dced87',9);
        d('M-9-51L-37-81M4-51L7-85M5-49L35-78',null,brown,5);
      });
    }
    function roof(y,k) {
      place(0,y,k,()=>{
        d('M-151-31Q-91 0-5-74Q96 0 151-31Q140-6 117 2H-118Q-143-9-151-31Z','#2f6d6b',brown,6);
        d('M-116-24Q-58-28-6-66Q58-22 111-24Q59-9-93-13Z','#70a89a',null);
        for(let i=-4;i<=4;i++)line(i*19,-54+Math.abs(i)*9,i*25,-9,'#285559',4);
        d('M-153-30Q-127-4 0-13Q119-4 153-30L147-14Q117 11 0 4Q-116 11-148-14Z','#eba442',brown,5);
        d('M-135-17Q-103-5-33-7M24-8H86',null,'#ffe79a',4);
        for(const i of [-1,1])o(151*i,-29,7,8,'#ffc343',brown,4);
      });
    }
    function lantern(x,y,k) {
      place(x,y,k,()=>{
        line(0,-33,0,30,brown,5);
        line(0,19,0,35,'#eb862d',8);
        o(0,0,18,22,'#ef5333',brown,4);
        o(-1,0,10,19,'#ff9932');
        d('M-10-23H10V-17H-10ZM-10 17H10V23H-10Z','#ffd65c',brown,3);
        line(-8,-8,-10,0,'#ffeaa3',4);
      });
    }
    function gate() {
      d('M-124 12L-110-209H107L130 12Z','#af7653',brown,6);
      d('M-115-178H114L120-53H-120Z','#d59765',null);
      for(let j=0;j<4;j++) {
        line(-111,-166+j*37,110,-166+j*37,'#815534',4);
        for(let i=-1;i<=1;i++)line(i*73+(j%2?12:-24),-165+j*37,i*73+(j%2?12:-24),-132+j*37,'#815534',4);
      }
      d('M-73 12V-65C-73-163 73-163 73-65V12Z','#f7ce90',brown,6);
      d('M-56 11V-65C-56-141 56-141 56-65V11Z','#773b2b',brown,5);
      for(let j=-2;j<=2;j++)line(21*j,-112+9*Math.abs(j),21*j,7,'#482b21',5);
      for(const side of [-1,1]) {
        for(let i=0;i<3;i++)o(side*37,-72+i*30,4,4,'#ffcd64',brown,2);
        o(side*16,-44,9,11,'#633528','#f6bf4c',5);
      }
      d('M-105-185V-271H105V-185ZM-81-287V-344H81V-287Z','#cf5131',brown,6);
      for(const side of [-1,1]) {
        line(76*side,-250,76*side,-200,'#ffac47',8);
        lantern(112*side,-206,.89);
        lantern(79*side,-291,.68);
      }
      d('M-126-206H126V-177H-126Z','#d4472c',brown,5);
      line(-118,-196,115,-196,'#ffb446',5);
      d('M-64-245H64V-195H-64Z','#603426','#f7bf62',5);
      ctx.fillStyle='#ffe490';ctx.textAlign='center';ctx.font='900 32px "Microsoft YaHei",sans-serif';
      ctx.fillText('雁回关',0,-209);
      for(let i=-2;i<=2;i++)line(25*i,-322,25*i,-285,'#703a29',10);
      roof(-330,.73);roof(-255,1);
      line(0,-381,0,-424,brown,7);
      o(0,-426,8,10,'#ffb72e',brown,4);
    }
    function bush(x,y,k) {
      place(x,y,k,()=>{
        d('M-78 14Q-95-20-61-18Q-50-52-20-34Q4-73 29-34Q63-44 61-15Q88-14 79 12Z','#60904b',brown,4);
        d('M-59-12Q-52-42-23-25Q0-62 25-26Q51-34 54-12Q26-20 14-5Q3-27-23-10Q-39-24-59-12Z','#abc953',null);
        d('M-31 5L-39-5M20 4L29-7',null,'#355d41',5);
      });
    }
    const horizon=lobby?416:182;
    box(0,0,1600,900,grad(0,horizon,'#5eafb9','#ffe4a7'));
    o(1235,horizon*.46,81,81,'#ffe695','#ffefbc',8);
    cloud(298,horizon*.48,1.23);cloud(781,horizon*.3,.72);cloud(1454,horizon*.56,.88);
    at(0,horizon,0,()=>{
      for(let i=0;i<9;i++) {
        const k=[.61,.47,.79,.52,.66,.86,.51,.72,.65][i]*(lobby?1.61:.89);
        peak(70+199*i,-210*k,k,'#91b7a4');
      }
      for(let i=0;i<12;i++) {
        const k=(.36+(i%4)*.046)*(lobby?1.68:1);
        peak(150*i,-195*k,k,'#5e9582');
      }
      box(0,-15,1600,150,'#71c2bf');
      line(0,-15,1600,-15,'#4e705d',4);
      for(let j=0;j<32;j++)line((j*103)%1600,j*13%42,(j*103)%1600+26,j*13%42,'#d7eee0',4);
      for(const xx of [395,465,735,1395])place(xx,-11,.33,()=>{
        box(-85,-72,170,79,'#ffdfa3');
        box(-52,-48,38,46,'#743e29');box(17,-47,42,29,'#743e29');roof(-70,1);
      });
      place(1020,28,lobby?1.22:.86,()=>{
        d('M-187-7Q-3-143 187-7V13L102 20Q0-99-101 20L-187 13Z','#be7753',brown,4);
        d('M-185-6Q0-139 185-6',null,'#f6bd73',8);
        d('M-170-39Q0-159 170-39',null,brown,5);
        for(let i=-4;i<=4;i++)line(i*41,-63+i*i*3.25,i*41,-99+i*i*3.6,brown,6);
      });
      for(let i=0;i<22;i++) {
        const xx=i*79;
        if(xx<830 || xx>1215)tree(xx,37,.36+(i%3)*.085,i%4!==1);
      }
    });
    const edge=horizon+42;
    box(0,edge,1600,900-edge,grad(edge,880,'#bed166','#80b85e'));
    d(lobby?'M-70 538Q344 581 638 468Q985 426 1304 492L1662 470V910H-70Z':
      'M-70 297Q286 206 502 254Q722 287 955 235Q1121 218 1466 266L1640 239V770Q1290 710 1034 768T462 733Q122 681-70 759Z',
      grad(edge,790,'#ffdda0','#e6ac66'),'#b78849',4);
    // 让出交战区的对比度，碎石和草只在小路边缘成簇。
    for (let i=0;i<80;i++) {
      const xx=i*377%1600, yy=edge+42+i*133%Math.max(1,690-edge);
      o(xx,yy,7+i%19,2+i%3,i%3?'#ac693226':'#fff2bc77');
    }
    for(let i=0;i<25;i++) {
      const x=i*69,y=(i%2===0?edge+12:744)+17*Math.sin(i*3.36);
      place(x,y,.6+i%3*.2,()=>{
        d('M-13 1L-22-14L-5-8L-6-25L4-10L18-20L12 4Z','#94b94e','#587b3f',2.8);
        o(26,5,11,5,'#d5995f','#945b37',2.5);
      });
    }
    const base=lobby?651:573;
    for(let i=0;i<5;i++)tree(i*73-36,base-49,.78+.34*(i%3),i%2===0);
    box(0,base-151,209,172,'#965136');
    o(113,base+19,186,34,'#85502c65');
    place(124,base,lobby?1.05:.92,gate);
    tree(18,base+102,1.12,true);
    tree(1590,lobby?590:328,1.12,true);
    for(let j=0;j<16;j++)bush(106*j,851+Math.cos(j)*18,1.25+j%3*.26);
    box(0,853,1600,50,'#60904b');
    for(let j=0;j<7;j++) {
      bush(42*j-26,base+105+Math.sin(j)*29,.89);
      bush(1350+j*57,817+Math.cos(j)*31,1.15);
    }
    if(lobby) {
      place(1104,574,1,()=>{
        o(0,22,296,49,'#72412945');
        d('M-224 10L-180-49L-71-46L-19-66L159-58L212-18L229 32L163 44L-158 43Z','#a5704d',brown,6);
        d('M-224 10L-180-49L-71-46L-19-66L159-58L212-18L119-12L60-22L-43-3L-78-10Z','#ffdb91',brown,5);
        d('M131-10L114 17L88 28M-103-9L-121 15',null,'#71432c',6);
      });
      bush(884,626,1); bush(1293,624,1.24);
    }
  }

  function createScene(ground,canvas) {
    const ctx = canvas.getContext('2d');
    const { shape:d, oval:o, line, at } = CM.pens(ctx);
    const actors = CM.createActors(ctx);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const stride = new WeakMap();
    let w,h,size,rotated,shake=0,last=0,effects=[],serial=0;
    const x = p => X(p.x)*w/1600, y = p => Y(p.y)*h/900;
    function resize() {
      w=canvas.clientWidth; h=canvas.clientHeight;
      if (!w || !h) return;
      rotated = getComputedStyle(canvas).getPropertyValue('--turned').trim()==='1';
      const dpr=Math.min(devicePixelRatio||1,2,3000/w);
      ground.width=canvas.width=Math.round(w*dpr);
      ground.height=canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.lineJoin=ctx.lineCap='round';
      size=Math.min(h*.09,w*.062);
      landscape(ground,ground.parentElement.classList.contains('preview'));
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    function text(value,tx,ty,c,px,stroke=brown) {
      px = Math.max(10,px);
      ctx.font='900 '+px+'px "Trebuchet MS","Microsoft YaHei",sans-serif';
      ctx.textAlign='center';ctx.lineWidth=Math.max(2.6,px*.22);
      ctx.strokeStyle=stroke;ctx.fillStyle=c;
      const margin=ctx.measureText(value).width/2+2;
      const center=Math.max(margin,Math.min(w-margin,tx));
      ctx.strokeText(value,center,ty);ctx.fillText(value,center,ty);
    }
    function star(cx,cy,r,c,turn=0) {
      at(cx,cy,turn,()=>{
        ctx.scale(r/10,r/10);
        d('M0-12L3-3L10 0L3 3L0 12L-3 3L-10 0L-3-3Z',c,brown,1.65);
      });
    }
    function breeze(time) {
      for(let j=0;j<13;j++) {
        const px=(j*371+time*(23+3*(j%5)))%(w+65)-34;
        const py=h*((.219*j+.041*time)%.85)+Math.sin(time*1.6+j)*9;
        at(px,py,time*1.7+j,()=>{
          ctx.scale(size*.007,size*.007);
          d('M-14 0Q-2-15 13-2Q8 10-14 0Z',j%3?'#f29337':'#ffce43','#99542f',1.9);
          line(-15,0,3,-1,'#b87032',2.4);
        });
      }
      for(let j=0;j<4;j++) {
        const fx=(w*(.49+.049*j)+time*17)%(w+60)-30,fy=h*(.123+.036*(j%2));
        at(fx,fy,0,()=>{
          ctx.scale(size/68,size/68);
          const wing=Math.sin(time*4+j)*6;
          line(-10,wing-4,0,0,'#645043',3);line(0,0,11,wing-4,'#645043',3);
        });
      }
    }
    function lobby(index,clock,since) {
      if (!size) return;
      const time=still.matches?0:clock;
      ctx.clearRect(0,0,w,h);
      breeze(time);
      const n=Math.min(h*.357,w*.221);
      const cx=w*.684,cy=h*.59;
      o(cx,cy,n*.43,n*.066,'#572b2655');
      for (let j=0;j<5;j++) {
        const angle=3.32+j*.72;
        star(cx+n*.65*Math.cos(angle),cy-n*(.38-.54*Math.sin(angle)),n*(.032+.012*Math.sin(time*2+j)),'#ffeb85',.18);
      }
      at(cx,cy,0,()=>{
        ctx.scale(n/100,n/100);
        // 选中时演示完整招式，随后安静待机。
        actors.hero(index,still.matches?-1:since/.72,0,false,time,'swing');
      });
    }
    // 行走的落脚点跟随实际路程。只在相邻的逻辑帧之间补间，踏风、击退和归阵不会滑回原位。
    function stepPosition(u,tick,now,fraction) {
      let track=stride.get(u);
      if(!track) {
        track={tick,x:u.x,y:u.y,walk:u.walk,dx:0,dy:0,step:0,until:-1};
        stride.set(u,track);
      }
      if(track.tick!==tick || u.x!==track.x || u.y!==track.y) {
        const distance=u.walk-track.walk;
        const blend=distance>0 && tick===track.tick+1 &&
          Math.hypot(u.x-track.x,u.y-track.y)<=distance+1 && !still.matches;
        track.dx=blend?u.x-track.x:0;
        track.dy=blend?u.y-track.y:0;
        track.step=blend?distance:0;
        if(distance>0)track.until=now+.066;
        track.x=u.x; track.y=u.y; track.walk=u.walk; track.tick=tick;
      }
      const back=1-Math.min(1,fraction/CM.STEP);
      track.px=X(u.x-track.dx*back)*w/1600;
      track.py=Y(u.y-track.dy*back)*h/900;
      track.travel=u.walk-track.step*back;
      return track;
    }
    function bell(cx,cy,n,cracked) {
      at(cx,cy,0,()=>{
        ctx.scale(n/100,n/100);
        d('M-51 0Q-42-12-41-46Q-41-89-11-94Q-7-111 0-111Q8-111 11-94Q41-89 41-46Q42-12 51 0Z','#ffd54230','#ab6324',5);
        d('M-50 0Q-42-12-41-46Q-41-94 0-94Q41-94 41-46Q42-12 50 0',null,'#fff88b',3);
        d('M-35-48Q-34-73-19-80',null,'#fffce1',5);
        if(cracked)d('M31-77L19-58L32-53L11-25M21-37L33-31',null,'#ad5928',4);
        o(0,0,52,11,'#ffc44342','#975126',6);
        o(0,0,52,11,null,'#ffed75',3.4);
      });
    }
    // 首领蓄力锁定单人，瞄准线跟随目标。留到友方特效画完后再描边。
    function warning(u,now,time) {
      const n=size*1.36, cx=x(u), cy=y(u)-n*.2;
      const part=Math.max(0,(u.cast-now)/2.5);
      const tx=x(u.aim),ty=y(u.aim),r=size*(.37+.46*part);
      ctx.save();ctx.setLineDash([8,5]);ctx.lineDashOffset=-time*40;
      line(cx,cy,tx,ty,'#941e20',4);ctx.restore();
      ctx.beginPath();ctx.arc(cx,cy,n*.64,-Math.PI/2,tau*part-Math.PI/2);
      ctx.lineWidth=5;ctx.strokeStyle='#a12218';ctx.stroke();
      ctx.lineWidth=2.5;ctx.strokeStyle='#ff6330';ctx.stroke();
      o(tx,ty,r,r,null,'#fff3cf',5);
      o(tx,ty,r,r,null,'#c62c20',3);
      for(let j=0;j<4;j++)at(tx,ty,j*tau/4,()=>{
        ctx.translate(0,-r);ctx.scale(n*.01,n*.01);
        d('M-9-11H9L0 2Z','#ed3029','#7b2018',2);
      });
      text('打断 '+Math.max(0,u.cast-now).toFixed(1),cx,cy-n*.82,'#ffedaf',size*.28,'#971e19');
    }
    function unit(run,u,ally,now,time,tags) {
      const s=run.s,active=ally && s.team[s.active]===u;
      const walk=stepPosition(u,s.tick,now,now-run.time);
      const n=size*(ally ? 1 : u.boss ? 1.36 : u.elite ? .87 : u.light ? .61 : .74);
      const cx=walk.px,cy=walk.py+n*.28;
      const color=ally?heroes[u.index].color:u.boss?'#ffac39':'#ed5330';
      const facing=u.left?-1:1;
      const age=now-(ally?u.pose:u.swing);
      const pair=ally && !still.matches && effects.find(f=>f.type==='duo' && now>=f.at && now-f.at<.3 &&
        u.pose+u.span<=f.at && CM.duos[f.args[0]].pair.includes(heroes[u.index].id));
      // 空闲的搭档跟随合招出手，不改原有起手的命中时间。
      const phase=pair ? CM.CONTACT+(now-pair.at)*2.2 : ally && u.span && age>=0 && age<u.span?age/u.span:-1;
      const shock=ally?(now-u.hit)/.16:1-(u.hurt-now)/.13;
      const recoil=shock>=0 && shock<1 && !still.matches?Math.sin(shock*Math.PI):0;
      const moving=walk.until>now && !still.matches;
      const gait=moving ? walk.travel*(ally ? .29 : .41) : 0;
      o(cx,cy,n*.335,n*.086,'#603b2b63');
      if (active || u.boss || u===s.enemies[0]) {
        const pulse=1+Math.sin(time*5)*.048;
        o(cx,cy,n*.39,n*.127,color+'49',brown,3);
        o(cx,cy,n*.39,n*.127,null,'#fff2b4',1.6);
        o(cx,cy,n*.46*pulse,n*.162*pulse,null,color,1.8);
      }
      if (moving && Math.cos(gait*2)<0) {
        const r=n*.065;
        o(cx-facing*n*.28,cy-r,r*1.6,r,'#fff0c5c9');
        o(cx-facing*n*.4,cy-r*1.6,r*.74,r*.78,'#fff0c5aa');
      }
      if (u.cast) o(cx,cy,n*.73,n*.21,'#f33b2339','#d54628',3);
      if (u.shield>0) o(cx,cy-n*.45,n*.47,n*.55,'#9de9ff31','#93efff',2.5);
      if (u.invuln>now || u.root>now || u.stun>now) {
        o(cx,cy-n*.48,n*.45,n*.54,'#ffffdb55',u.root>now?'#40cfe4':'#fff789',2.2);
      }
      const shift=ally ? .12 : u.boss ? .04 : u.kind===2 ? .07 : u.light ? .32 : .19;
      at(cx+(ally?-facing:u.recoil||0)*n*shift*recoil,cy-n*.06*recoil,-facing*recoil*.21,()=>{
        ctx.scale(facing*n/100,n/100);
        if (ally) {
          actors.hero(u.index,phase,gait,moving,time,pair?'ult':u.action);
        } else {
          const hit=age>=0 && age<.22?(1-age/.22)**2:0;
          const charge=u.cast?1:u.wind?Math.max(0,1-(u.wind-s.tick)/4):0;
          actors.soldier(u.kind,gait,hit,charge);
        }
      });
      if (u.bell>0) bell(cx,cy,n*(1+.04*Math.sin(time*6)),now-u.hit<.56 || u.bellUntil-now<1);
      if (u.boss && (u.broken>now || u.fracture>now)) at(cx,cy-n*.48,0,()=>{
        ctx.scale(n/100,n/100);
        d('M-19-16L-5-6L-12 2L10 16L4 3L19 2',null,'#662b23',7);
        d('M-19-16L-5-6L-12 2L10 16L4 3L19 2',null,'#fff38b',3);
      });
      if (ally && u.qi>=100) {
        for(let j=0;j<3;j++) {
          const a=time*2.4+j*tau/3;
          star(cx+Math.cos(a)*n*.44,cy-n*.46+Math.sin(a)*n*.17,n*.061,'#fff078');
        }
      } else if (u.poison || u.stun>now) {
        for(let j=0;j<(u.stun>now?3:u.poison);j++) {
          const px=cx+Math.sin(time*5+j*2)*n*.3;
          if(u.stun>now) star(px,cy-n*.89,n*.08,'#ffd442');
          else o(px,cy-n*(.52+(j+1)*.12),n*.064,n*.064,'#c880ee','#673674',1);
        }
      }
      const name=ally?heroes[u.index].name:u.cast?'':u.stun>now?'破招':u.root>now?'定身':u.boss||u.elite?foes[u.kind].name:'';
      const ratio=Math.min(1,u.hp/(ally?run.stats[s.team.indexOf(u)].max:u.max));
      const colorBar=ally?'#69e78a':u.poison?'#dc84ff':u.boss?'#ffbc38':'#ff7150';
      const width=Math.max(14,n*(ally ? .69 : u.boss ? .84 : .61));
      const top=cy-n*(ally?1.08:1.06);
      if(ally)tags.push({cx,top,width,ratio,colorBar,name});
      else meter(cx,top,width,ratio,colorBar,name,'#ffeb93');
    }
    function meter(cx,top,width,ratio,color,name,ink) {
      const bh=Math.max(2.5,size*.054);
      line(cx-width/2,top,cx+width/2,top,brown,bh+2.5);
      line(cx-width/2,top,cx+width*(ratio-.5),top,color,bh);
      if(name)text(name,cx,top-bh-2,ink,size*.188);
    }
    function nameplates(tags) {
      const gap=Math.max(18,size*.31);
      // 从最靠下的一人向上排，已定位的名牌不再挪动。
      tags.sort((a,b)=>b.top-a.top);
      for(let i=0;i<tags.length;i++) {
        const tag=tags[i];
        for(let j=0;j<i;j++) {
          const prev=tags[j];
          if(Math.abs(tag.cx-prev.cx)<Math.max(34,tag.width+4)) {
            tag.top=Math.min(tag.top,prev.top-gap);
          }
        }
        meter(tag.cx,tag.top,tag.width,tag.ratio,tag.colorBar,tag.name,'#fff7dd');
      }
    }

    // 刀光的亮面始终贴着刃口，尾部收尖。朝向取出招两点，纵向追击也能读清。
    function slash(cx,cy,angle,r,c,t) {
      at(cx,cy,angle+(t-.38)*.92,()=>{
        ctx.scale(r*.01,r*.01);
        d('M-45-88Q114-30 57 92Q81-36-45-88Z',c,'#57382d',2);
        d('M-27-79Q99-24 59 80Q85-21-27-79Z','#ffffed',null);
        d('M48-44Q92-5 75 42Q82 1 48-44Z','#fff',null);
      });
    }
    function strike(a,b,i,t) {
      const cx=x(b),cy=y(b),angle=Math.atan2(cy-y(a),cx-x(a));
      const c=heroes[i].color,r=size*(.65+.44*Math.sin(t*Math.PI));
      if(i===0) {
        slash(cx,cy,angle-.58,r,c,t);
      } else if(i===1) {
        o(cx,cy+r*.22,r,r*.3,'#ffcd612e','#96562b',5);
        o(cx,cy+r*.22,r,r*.3,null,'#ffe783',3);
        for(let j=-2;j<=2;j++)o(cx+j*r*.39,cy-r*(.12+.8*t)+j*j*r*.09,r*.08,r*.11,'#cb8242',brown);
      } else if(i===2) {
        for(let j=-1;j<=1;j++)at(cx+Math.cos(angle+j*.65)*r*t,cy+Math.sin(angle+j*.65)*r*t,t*8+j,()=>{
          ctx.scale(r*.0031,r*.0031);
          d('M0-54L14-13L54 0L13 15L0 54L-14 14L-54 0L-14-14Z','#a9fff0',brown,5);
          o(0,0,9,9,'#ad5cc9',brown);
        });
      } else if(i===3) {
        for(let j=0;j<6;j++)at(cx,cy,j*tau/6+t,()=>{
          ctx.scale(r*.01,r*.01);
          d('M0-19Q-32-50-4-74L0-67L8-75Q28-42 0-19Z','#ff9bb5','#b64754',2.4);
          line(0,-24,0,-48,paper,5);
        });
      } else if(i===4) {
        slash(cx,cy,angle+.44,r,c,t);slash(cx,cy,angle+3.7,r*.74,c,t);
      } else {
        at(cx,cy,angle,()=>{
          ctx.scale(r*.012,r*.012);
          d('M-90 4L-24-6L-61-26L-3-15L-17-35L72 0L-34 30L-16 14Z','#ff6427','#8f3623',2.3);
          d('M-63 3L-7-4L-16-14L44 0L-17 14L-5 6Z','#fff694',null);
        });
      }
    }
    function trail(a,b,c,width,bend,t) {
      const ax=x(a),ay=y(a),bx=x(b),by=y(b);
      const weight=Math.max(1.45,width*size/77);
      ctx.beginPath();ctx.moveTo(ax,ay);
      ctx.quadraticCurveTo((ax+bx)/2,(ay+by)*.5+bend,bx,by);
      for(const [n,color] of [[2.2,c+'91'],[1.18,c],[.46,'#fffbe1']]) {
        ctx.lineWidth=n*weight*(1.12-t);ctx.strokeStyle=color;ctx.stroke();
      }
    }
    function debris(kind,j) {
      const steel='#dae6e9', gold='#ffcc4b';
      if(kind===0) {
        if(!j) {
          d('M-18 4Q0 6 23-12Q16 8-16 10Z',steel,brown,3);
          line(-15,-2,-14,13,brown,5);line(-22,7,-15,6,gold,4);
        } else {
          d('M-27-9Q-7 1 0-6T28-5L18 1L24 9Q12 2 1 7T-27-9Z','#ef5434',brown,3);
        }
      } else if((kind===2||kind===7) && j<2) {
        ctx.scale(j?-1:1,1);
        d('M-16-9L0-16L-4-5L2 0L-5 6L0 17L-15 8Z','#7795ac',brown,3);
        d('M-12-6L-7-8M-11 0L-7 4',null,gold,3);
      } else if((kind===3||kind===8) && j<2) {
        if(!j) d('M-7-23Q18-3-6 22L-15 0Z',null,brown,4);
        else { line(-17,0,15,0,brown,4);d('M7-6L22 0L7 6Z',steel,brown,3); }
      } else if(kind===4) {
        line(-15,0,14,0,brown,6);line(-14,-1,11,-1,'#e29348',2);
        o(15,0,7,7,gold,brown,3);
      } else {
        d('M-19 9Q-20-11-3-12L0-21L4-12Q22-8 19 9Z','#667892',brown,3);
        d('M-22 4Q0-3 22 4L19 11H-19Z',gold,brown,3);
        d('M1-13Q-8-32-25-17Q-12-18-6-10Z','#ef5234',brown,2);
      }
    }
    function launch(hit,cx,cy,k,t) {
      const {kind,dir,face,id,boss,light}=hit;
      const horse=kind===1||kind===6;
      const v=Math.min(1,t/(.72+id%4*.045));
      if(v>=1)return;
      const flight=4*v*(1-v);
      const length=(light ? 1.85 : boss ? .69 : kind===2 ? .91 : 1.3)*(1+id%5*.09);
      // 同一排敌人各有落点。坐骑沿地面冲出，骑手和装备走各自的抛物线。
      const lift=(horse ? 1.55 : light ? 1.12 : boss ? .52 : .85)+id%3*.13;
      const px=cx+hit.dx*k*length*v;
      const landing=cy+k*(.29+(hit.dy*length*.74+(id%5-2)*.13)*v);
      const py=landing-k*flight*lift;
      ctx.save();ctx.globalAlpha*=Math.min(1,(1-v)*3);
      if(horse) at(cx+face*k*1.46*v,cy+k*(.3-flight*.2),face*v*.28,()=>{
        const r=k*.009*(1-v*.66);
        ctx.scale(face*r,r); actors.soldier(kind,0,0,0,'mount');
      });
      const spin=dir*v*(boss?1.35:1.96+(id%4)*.81);
      at(px,py-k*.34,spin,()=>{
        const r=k*(.008-.0054*v*v);
        ctx.scale(face*r,r); ctx.translate(0,40);
        actors.soldier(kind,0,0,0,'fallen');
      });
      const pieces=kind===2||kind===7||kind===8 ? 3 : kind===0||kind===3||kind===4 ? 2 : 1;
      for(let j=0;j<pieces;j++) {
        const side=j===1?-dir:dir, reach=j===2 ? .31 : 1.1+.32*j+id%4*.11;
        const height=1.24+.36*j+(id%3)*.16;
        at(cx+side*v*reach*k,cy-k*(.12+flight*height-.4*v),side*(v*8+j*2),()=>{
          const r=k*(.009-.004*v);ctx.scale(r,r);debris(kind,j);
        });
      }
      if(v>.61) {
        const smoke=(v-.61)*2.5;
        for(let j=-1;j<=1;j++) o(px+j*k*.38*smoke,landing-k*smoke*.16,k*smoke*.26,k*smoke*.18,'#ffe2aece');
      }
      ctx.restore();
    }
    function impact(a,hit,t,id,groups) {
      const {down,crit,boss,light,color}=hit;
      const cx=x(a),cy=y(a),k=size*(boss ? 1.24 : light ? .76 : 1);
      const compact=groups && !boss;
      if (!still.matches) {
        if(down)launch(hit,cx,cy,k,t);
        const q=Math.min(1,t*2.2);
        if(q<1 && (!compact || down || crit)) {
          const r=k*(compact ? .0042 : crit ? .009 : down ? .0068 : .0046)*(1-q*q);
          at(cx,cy,id*.84,()=>{
            ctx.scale(r,r);
            d('M-64-55L-18-34L0-82L16-34L79-49L31-7L96 25L27 25L41 72L1 39L-44 77L-32 21L-94 8L-34-14Z',crit?'#ff7737':color,brown,3.8);
            d('M-45-30L-9-17L5-55L12-15L50-30L19 1L59 14L12 13L23 49L0 21L-29 48L-16 8L-53 2L-16-6Z','#fff9c1',null);
          });
        }
        if(t<.8) {
          const count=compact ? (down?2:0) : down?(light?4:7):crit?5:2;
          for(let j=0;j<count;j++) {
            const angle=j*tau/count+id*1.41;
            const dist=k*(.32+(j%3*.33+.72)*Math.sqrt(t));
            const px=cx+Math.cos(angle)*dist,py=cy+Math.sin(angle)*dist*.75+t*t*k*.45;
            if (down && j===0) {
              o(px,py-k*t,k*.088,k*.115,'#ffc32b',brown,1.5);
              line(px,py-k*t-k*.04,px,py-k*t+k*.04,'#fff0a2',2);
            } else star(px,py,k*(.13-t*.14),j%2?'#ffdf43':'#fffbe9',t*4+j);
          }
        }
      }
      if(compact) {
        const col=Math.floor(cx/Math.max(126,size*3.8)), row=Math.floor(cy/Math.max(78,size*2.3));
        const key=col+':'+row;
        let g=groups.get(key);
        if(!g) {
          g={x:0,y:0,count:0,crit:0,normal:0,age:t};
          groups.set(key,g);
        }
        g.x+=cx;g.y+=cy;g.count++;g.age=Math.min(g.age,t);
        if(crit)g.crit+=hit.value;else g.normal+=hit.value;
        return;
      }
      const pop=still.matches?1:1+.35*Math.max(0,1-t*5);
      const lift=still.matches ? .68 : .33+Math.sqrt(t)*.98;
      const px=cx+(id%3-1)*k*.33,py=cy-k*(lift+(crit ? .38 : 0));
      text(hit.value+(crit?'!':''),px,py,crit?'#ffe44c':down?'#fff5b4':'#fffdf3',size*(crit ? .39 : .268)*pop,crit?'#98311d':brown);
    }
    function wave(p,radius,t,color) {
      const spread=1-(1-t)**3;
      const rx=w*radius*1322/field.right/1600*spread,ry=h*radius*6.15/900*spread;
      o(x(p),y(p),rx,ry,color+'22',color,3.6);
      o(x(p),y(p),rx*.92,ry*.92,null,'#fff6cc',1.6);
    }
    function flare(from,to,radius,final,t) {
      const cx=x(to),cy=y(to),v=Math.min(1,t*4.5),bend=-size*.58;
      trail(from,to,'#ff9b2a',final?12:8,bend,t);
      const px=x(from)*(1-v)+cx*v,py=y(from)*(1-v)+cy*v+2*v*(1-v)*bend;
      o(px,py,size*.15,size*.15,'#ffd351','#a84717',2);
      star(px,py,size*.13,'#fff8dc');
      if(t<.11)return;
      const q=(t-.11)/.89,heat=Math.sin(Math.PI*Math.sqrt(q)),n=final?7:4;
      wave(to,radius,q,'#ffaf36');
      for(let j=0;j<n;j++) {
        const angle=j*tau/n+t*.7;
        const range=size*(final ? .92 : .48)*Math.sqrt(q);
        at(cx+Math.cos(angle)*range,cy+Math.sin(angle)*range*.78-size*q*.65,.36*Math.cos(angle),()=>{
          const k=size*heat*(final ? .01 : .0067);
          ctx.scale(k,k);
          d('M0 21Q-33 18-18-16L-11-5Q-8-13-8-34L4-61Q3-39 19-16Q31 15 0 21Z','#ff8623','#a5431b',3.4);
          d('M-3 17Q-15 16-9-8L-1 0L4-26Q24 7-3 17Z','#fff181',null);
        });
      }
    }
    function toll(p,radius,t) {
      wave(p,radius,t,'#ffd74d');
      if(t>.18) wave(p,radius*.88,(t-.18)/.82,'#fff2a2');
      const cx=x(p),cy=y(p);
      ctx.save();ctx.globalAlpha*=1-t;
      bell(cx,cy+size*.4,size*(1.03+.72*t),true);
      ctx.restore();
      for(let j=0;j<10;j++){
        const ang=j*tau/10, r=(.53+1.57*Math.sqrt(t))*size;
        star(cx+Math.cos(ang)*r,cy+Math.sin(ang)*r*.84,size*.15*(1-t),'#ffd631',ang+t*4);
      }
    }
    function frost(from,point,end,radius,t) {
      const ax=x(from),ay=y(from),dx=x(end)-ax,dy=y(end)-ay;
      const angle=Math.atan2(dy,dx),dist=Math.hypot(dx,dy);
      wave(point,radius,t,'#67eafd');
      at(ax,ay,angle,()=>{
        const head=dist*(1-(1-t)**3);
        // 一笔连续的龙身，龙头沿真实贯穿方向前进，尾部逐渐收细。
        const curve=s=>Math.sin(s/size*2.4-t*9)*size*.27;
        ctx.beginPath();
        for(let j=0;j<=30;j++) {
          const s=head*j/30;
          if(!j)ctx.moveTo(0,curve(0));else ctx.lineTo(s,curve(s));
        }
        for(const [width,color] of [[.49,'#1f8066'],[.39,'#80e7a1'],[.16,'#eaffd1']]) {
          ctx.lineWidth=size*width*(1-t*.72);ctx.strokeStyle=color;ctx.stroke();
        }
        at(head,curve(head),Math.cos(head/size*2.4-t*9)*.33,()=>{
          const k=size*(.012-.005*t);ctx.scale(k,k);
          d('M-16-18L-50-43L-31-17L-53-19L-19 0L-36 14L-8 11L7 25L46 17L21 12L51 6L55-11L23-14L12-29Z','#75dfad','#215f55',4);
          d('M-9-20L-26-53L-13-44L-11-60L4-25M2 17L19 24L-6 35Z','#deffff','#286b6b',3);
          d('M-3-16L24-11L14-2L3-5Z','#fff8bf',brown,3);
          o(40,-6,3,3,brown);
          d('M30 5Q7 3-8 27Q-26 47-50 27',null,'#f1fff0',3.5);
        });
      });
      for(let j=0;j<12;j++) {
        const side=j%2 ? 1 : -1, a=angle+side*(.82+Math.floor(j/2)*.3);
        const r=radius*Math.sqrt(t)*(.7+(j%3)*.13);
        at(x({x:point.x+Math.cos(a)*r}),y({y:point.y+Math.sin(a)*r}),a,()=>{
          const k=size*.01*(1-.55*t);ctx.scale(k,k);
          d('M-23 0L-6-10L26 0L-6 10Z','#7deaff','#287c94',3);
          d('M-18 0L-5-7L20 0Z','#edffff',null);
        });
      }
    }
    function totals(groups) {
      ctx.save();
      for(const g of groups.values()) {
        const cx=g.x/g.count,cy=g.y/g.count-size*(still.matches ? .55 : .42+Math.sqrt(g.age)*.73);
        const prefix=g.count>1?'合 ':'';
        ctx.globalAlpha=Math.min(1,(1-g.age)*2.9);
        if(g.crit)text(prefix+g.crit+'!',cx,cy-Math.max(15,size*.36),'#ffe44c',size*.33,'#98311d');
        if(g.normal)text(prefix+g.normal,cx,cy,'#fff6ca',size*.265);
      }
      ctx.restore();
    }
    function effect(f,now,groups) {
      const [a,b,c,n]=f.args,t=Math.min(1,Math.max(0,(now-f.at)/f.life));
      ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2.9);
      switch(f.type) {
        case 'duo':
          n.forEach((origin,j)=>{
            const color=CM.duos[a].color;
            trail(origin,b,color,6,(j?-.77:.44)*size,t);
            star(x(origin),y(origin)-size*.65,size*.26*(1-t),color,j+t*3);
          });
          break;
        case 'flare': flare(a,b,c,f.args[4],t);break;
        case 'toll': toll(a,b,t);break;
        case 'frost': frost(a,b,c,n,t);break;
        case 'venom':
          wave(a,b,t,'#b96ae0');
          for(let i=0;i<6;i++) {
            const angle=i*tau/6+f.id,dist=size*(.32+t);
            const r=size*(1-t)*.135;
            o(x(a)+Math.cos(angle)*dist,y(a)+Math.sin(angle)*dist*.82-size*t*.62,r,r,'#e798ff','#733f99',1.6);
          }
          break;
        case 'thunder':
          at(x(a),y(a),0,()=>{
            const k=size*.013*(1-t*.45);
            ctx.scale(k,k);
            d('M13-192L-35-71L-9-76L-22-29L-3-37L0 0L28-67L7-59L41-108L11-101Z','#fffbba','#6050ae',5);
            d('M5-128L-18-84L6-91L-5-51L14-95L-8-88Z','#fff',null);
          });
          break;
        case 'impact': impact(a,b,t,f.id,groups);break;
        case 'reward':
          text(b+' 连斩 · +'+c+' 两',x(a),y(a)-size*(still.matches?1:1.35+t*.55),'#ffe08a',size*.27);
          break;
        case 'text':
          text(b,x(a)+(f.id%3-1)*size*.24,y(a)-size*(.78+(still.matches?0:t*.89)),c,size*.26);
          break;
        case 'strike': strike(a,b,c,t);break;
        case 'line': trail(a,b,c,n,0,t);break;
        case 'swords':
          for(let i=0;i<n;i++)trail(a,b,c,n===1?9:4,(i-(n-1)*.5)*size*.7,t);
          break;
        case 'dash':
          for(let j=0;j<4;j++) {
            const p=.17+j*.19;
            ctx.globalAlpha=(1-t)*(.12+.09*j);
            at(x(a)+(x(b)-x(a))*p,y(a)+(y(b)-y(a))*p+size*.27,0,()=>{
              ctx.scale((b.x<a.x?-1:1)*size*.01,size*.01);
              actors.hero(c,CM.CONTACT,0,false,0,'dash');
            });
          }
          break;
        case 'ultimate':
          for(let j=0;j<5;j++) {
            const alpha=j*tau/5+t*1.4;
            const to={x:a.x+Math.cos(alpha)*(12+t*48),y:a.y+Math.sin(alpha)*(12+t*48)};
            strike(a,to,b,t);
          }
          break;
        case 'ring': wave(a,c,t,b);break;
        case 'cleave':
          slash(x(a),y(a),.44,size*(1.18+t),b,t);
          if(c>=3 || n)text(n?n+' ×'+c:c+' 连破',x(a),y(a)-size*(1.46+t*.48),n?b:'#ffde51',size*.32);
          break;
        case 'burst':
          for(let i=0;i<9;i++) {
            const ang=i*tau/9,r=size*(.25+t*.96);
            star(x(a)+Math.cos(ang)*r,y(a)+Math.sin(ang)*r*.74,size*.16*(1-t),i%2?b:'#ffef97',ang+t);
          }
          break;
      }
      ctx.restore();
    }
    function draw(run,clock,fraction) {
      if (!size) return;
      const s=run.s, now=run.time+fraction, motion=still.matches?0:now;
      ctx.clearRect(0,0,w,h);
      const dt=Math.min(.1,Math.max(0,clock-last));
      last=clock;shake=Math.max(0,shake-dt*50);
      ctx.save();
      if (shake && !still.matches)ctx.translate(Math.cos(clock*168)*shake,Math.sin(clock*139)*shake*.52);
      breeze(motion);
      for(const lamp of s.lamps) {
        const lx=x(lamp),ly=y(lamp)+Math.sin(motion*3)*3,r=size*.17;
        o(lx,ly+r*1.4,r*1.55,r*.44,'#c9851f80','#ffe69e');
        o(lx,ly,r,r*1.18,'#f05a33',brown,2);o(lx,ly,r*.56,r,'#ffbb1e');
        star(lx,ly,r*.7,paper);
        text('河灯',lx,ly-r*1.58,'#fff3ab',size*.2);
      }
      if (s.bossAt-now<=8) {
        const yy=Y(s.bossY)*h/900;
        const g=ctx.createLinearGradient(w*.76,0,w,0);
        g.addColorStop(0,'#e04a1800');g.addColorStop(1,'#db4023a6');
        ctx.fillStyle=g;ctx.fillRect(.76*w,yy-size*.54,.24*w,size*1.08);
        for(let i=0;i<3;i++)text('❮',w*(.975-i*.027)-Math.sin(motion*6)*4,yy+size*.14,'#ffd38f',size*.45);
      }
      const units=[],tags=[];
      for(const e of s.enemies) if(e.hp>0) units.push([e,false]);
      for(const a of s.team) if(a.hp>0) units.push([a,true]);
      units.sort(([a],[b])=>a.y-b.y);
      for(const [u,ally] of units)unit(run,u,ally,now,motion,tags);
      effects=effects.filter(f=>now<f.at+f.life);
      let impacts=0;
      for (const f of effects) {
        if(now<f.at)continue;
        if(f.type==='impact')impacts++;
        else if(f.type!=='text' && f.type!=='reward')effect(f,now);
      }
      // 密集战斗按落点合计飘字，保留逐人的击飞、首领伤害和最后绘制的危险提示。
      const groups=impacts>16 ? new Map() : null;
      for (const f of effects)if(f.type==='impact')effect(f,now,groups);
      if(groups)totals(groups);
      for (const f of effects)if(f.type==='text'||f.type==='reward')effect(f,now);
      nameplates(tags);
      for (const e of s.enemies)if(e.hp>0 && e.cast && e.aim)warning(e,now,motion);
      ctx.restore();
      if(s.oil>0 && s.oil<MAX_OIL*.22) {
        const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.32,w/2,h/2,Math.max(w,h)*.66);
        g.addColorStop(0,'#ff3a1a00');g.addColorStop(1,'#ff3a1a');
        ctx.globalAlpha=.2+.07*Math.sin(motion*4);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
      }
    }
    const life={ impact:.56, text:.72, reward:.88, burst:.46, strike:.21, ring:.4, cleave:.42, dash:.26, ultimate:.52,
      line:.17, swords:.23, duo:.35, flare:.4, venom:.34, frost:.58, toll:.6, thunder:.32 };
    const priority={ line:0, ring:0, swords:0, strike:1, venom:1, burst:1, text:2, impact:2 };
    function add(at,type,...args) {
      if (!life[type] || (still.matches && type!=='text' && type!=='impact' && type!=='reward')) return;
      if(type==='reward') {
        const prev=effects.find(f=>f.type==='reward' && at-f.at<.24);
        if(prev) { prev.args[1]=args[1]; prev.args[2]+=args[2]; prev.at=at; return; }
      }
      // 同一目标短时连击共享数字，暴击单列。补刀只启动一次抛飞和掉落。
      if(type==='impact') {
        const hit=args[1];
        const previous=effects.find(f=>f.type==='impact' && at-f.at<=.095 && f.args[1].id===hit.id && f.args[1].crit===hit.crit);
        if(previous) {
          hit.value+=previous.args[1].value;
          previous.args=args;
          if(hit.down) previous.at=at;
          return;
        }
      }
      if(type==='cleave') {
        const sweep=effects.find(f=>f.type==='cleave' && f.at===at);
        if(sweep) { if(args[2]>sweep.args[2])sweep.args=args; return; }
      }
      if(type==='venom') {
        const chain=effects.filter(f=>f.type==='venom' && f.at>=at).length;
        if(chain>=8)return;
        at+=chain*.026;
      }
      // 先让普通弹道退出，留住合招和击杀反馈。大批杂兵同帧倒地也不会无限添加绘制任务。
      const rank=priority[type]??3;
      if(effects.length>=148) {
        let remove=-1,lowest=rank+1;
        for(let i=0;i<effects.length;i++) if(effects[i].rank<lowest) {
          remove=i; lowest=effects[i].rank;
          if(!lowest)break;
        }
        if(remove===-1)return;
        effects.splice(remove,1);
      }
      effects.push({at,type,args,life:life[type],id:serial++,rank});
    }
    function point(evt) {
      const rect=canvas.getBoundingClientRect();
      const px=rotated?(evt.clientY-rect.top)/rect.height:(evt.clientX-rect.left)/rect.width;
      const py=rotated?(rect.right-evt.clientX)/rect.width:(evt.clientY-rect.top)/rect.height;
      return { x:(px*1600-278)*field.right/1322, y:(py*900-474)/6.15 };
    }
    return { draw,lobby,add,point,resize,
      shake(v){ if(!still.matches)shake=Math.max(shake,v); },
      clear(){ effects=[];shake=0; }
    };
  }
  CM.createScene=createScene;
})();
