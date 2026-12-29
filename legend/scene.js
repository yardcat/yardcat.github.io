// 关城和大厅画在独立的底层，尺寸或场景改变时才重绘远景。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { field, heroes, foes, MAX_OIL } = CM;
  const tau = Math.PI*2, brown = '#3b2b23', paper = '#fff1cf';
  const X = x => 278 + 1322*x/field.right;
  // 地面基准对齐人物脚底，使瞄准区、预警区、地面技能特效与角色站位 100% 重合。
  const Y = y => 492 + 6.15*y;
  // 两种构图共用景物锚点，光斑和倒影随画幅走。
  const pass={horizon:182,base:573,tower:.92};
  const courtyard={horizon:416,base:651,tower:1.05};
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
    const {horizon,base,tower}=lobby?courtyard:pass;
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
      for(let j=0;j<16;j++)line((j*103)%1600,j*13%42,(j*103)%1600+26,j*13%42,'#d7eee0',3);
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
    for(let i=0;i<5;i++)tree(i*73-36,base-49,.78+.34*(i%3),i%2===0);
    box(0,base-151,209,172,'#965136');
    o(113,base+19,186,34,'#85502c65');
    place(124,base,tower,gate);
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

  // 招式按战场坐标绘制。方向、长度、落点均来自引擎，在宽屏和竖握旋转后也对得上判定。
  function createSkillArt(ctx,glow) {
    const {shape:d,oval:o,line,at}=CM.pens(ctx);
    const ice=['#215889','#55dcf3','#eaffff'], gold=['#934922','#ffbb27','#fff9b3'];
    const venom=['#542076','#c480fc','#baffef'], pink=['#993864','#ff88b6','#fff5d1'];
    const jade=['#185739','#89dc6d','#eeffab'], fire=['#9f271a','#ff6123','#fff383'];
    const palettes=[ice,gold,venom,pink,jade,fire];
    const school={quake:1,swing:1,tether:4,sweep:4,ignite:5,thrust:5,blaze:5,prisonField:0,flameSea:5};
    for (const hero of heroes) for (const skill of hero.skills) school[skill.id]=hero.index;
    const duration={
      blade:.38,prison:.72,yin:.64,array:.4,staff:.4,taunt:.66,roar:.6,palm:.78,
      pierce:.34,mist:.75,needles:.32,flurry:.48,heal:.69,spring:.86,lotus:.92,
      dragon:.52,hook:.46,tether:.32,drunk:.54,whirl:.4,flame:.5,wall:.66,fuse:.56,
      ignite:.44,inferno:.74,thrust:.3,blaze:.42,quake:.48,swing:.31,sweep:.32,
      prisonField:.6,flameSea:.6,
    };
    const unit=t=>Math.max(0,Math.min(1,t));
    const ease=t=>1-(1-unit(t))**3;
    const pulse=t=>Math.sin(Math.PI*unit(t));
    function geometry(a) {
      const p=a.to;
      ctx.beginPath();
      if (a.arc) {
        ctx.moveTo(p.x,p.y);
        ctx.arc(p.x,p.y,a.radius,a.angle-a.arc,a.angle+a.arc);
        ctx.closePath();
      } else if (a.from) {
        const angle=Math.atan2(p.y-a.from.y,p.x-a.from.x);
        ctx.arc(a.from.x,a.from.y,a.radius,angle+Math.PI/2,angle+1.5*Math.PI);
        ctx.arc(p.x,p.y,a.radius,angle-Math.PI/2,angle+Math.PI/2);
        ctx.closePath();
      } else {
        ctx.arc(p.x,p.y,a.radius,0,tau);
        if (a.inner) {
          ctx.moveTo(p.x+a.inner,p.y);
          ctx.arc(p.x,p.y,a.inner,0,-tau,true);
        }
      }
    }
    function footprint(a,fill,edge,width) {
      geometry(a);
      ctx.fillStyle=fill; ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=width; ctx.stroke();
    }
    // PixelFX 精确范围地印：与引擎判定几何 100% 严格重合，外深内亮高对比双描边。
    function scopeField(a,c,t,fillAlpha=.22) {
      const fade=Math.max(0,1-t);
      const impactFlash=t<.14 ? (1-t/.14) : 0;
      ctx.save();
      geometry(a);
      ctx.fillStyle=c[1];
      ctx.globalAlpha*=fillAlpha*fade + impactFlash*.16;
      ctx.fill('evenodd');
      ctx.globalAlpha=Math.min(1,fade*1.35);
      ctx.strokeStyle=c[0];
      ctx.lineWidth=1.15*(.45+.55*fade);
      ctx.stroke();
      ctx.strokeStyle=impactFlash>.2 ? '#ffffff' : c[2];
      ctx.lineWidth=.55*(.4+.6*fade);
      ctx.stroke();
      ctx.restore();
    }
    function aim(h,skill,areas) {
      const spot=skill.shape==='spot';
      ctx.save();
      if (spot) {
        ctx.setLineDash([2,1.6]);
        o(h.x,h.y,skill.reach,skill.reach,'#16777d0c','#186270b8',.7);
        ctx.setLineDash([]);
        line(h.x,h.y,areas[0].to.x,areas[0].to.y,'#f5ffea',.68);
      }
      for (const a of areas) {
        footprint(a,'#15e3df40','#064254',1.12);
        ctx.strokeStyle='#99fff2';ctx.lineWidth=.55;ctx.stroke();
        if (spot) {
          at(a.to.x,a.to.y,0,()=>{
            for(let j=0;j<4;j++) {
              ctx.rotate(Math.PI/2);
              line(2,0,6,0,'#085f70',1.7);line(2,0,6,0,'#fffcd8',.91);
              line(a.radius-4,0,a.radius+1,0,'#fffcd8',1);
            }
            o(0,0,1.2,1.2,'#fff');
          });
        } else {
          const angle=a.arc?a.angle:Math.atan2(a.to.y-h.y,a.to.x-h.x);
          const r=a.arc?a.radius:CM.dist(a.to,h);
          at(h.x,h.y,angle,()=>{
            line(6,0,r-5,0,'#f3ffffbb',.5);
            at(r-2,0,0,()=>d('M0 0L-6-3.5L-4 0L-6 3.5Z','#fffce6','#136270',.53));
          });
        }
      }
      ctx.restore();
    }
    function sword(n=1) {
      ctx.scale(n,n);
      d('M-5-1L3-1.48L7 0L3 1.48L-5 1Z','#76eaff',ice[0],.46);
      d('M-4-.75L3-1L6 0H-4Z','#fff',null);
      d('M-4-2.6V2.6M-4 0H-7',null,ice[0],1.3);
      d('M-4-2.6V2.6M-4 0H-7',null,'#ffe09a',.63);
    }
    function dart(n=1) {
      ctx.scale(n,n);
      for(let i=0;i<4;i++) {
        ctx.rotate(Math.PI/2);
        d('M-1.6-1L1-1.3L4.7-1L2.3 1.1L-.5 1.6Z','#74f4d4',venom[0],.42);
        d('M1-1L4.4-1 1 .1Z','#fff',null);
      }
      o(0,0,1,1,'#ffb6ff',venom[0],.48);
    }
    function petal(n) {
      ctx.scale(n,n);
      d('M0 0Q-4-2-1-6L.2-5.1L1-6Q4-2 0 0Z','#ff8bb6','#b54c69',.33);
      d('M0 0Q-1-2-1-4Q.7-2 0 0Z','#fff0ca',null);
    }
    function flower(x,y,n,turn) {
      at(x,y,turn,()=>{
        for(let j=0;j<5;j++) {
          ctx.rotate(tau/5);
          at(0,0,0,()=>petal(n));
        }
        o(0,0,1.08*n,1.08*n,'#ffea83','#a94453',.25);
      });
    }
    function shot(p,t) {
      const {from,to,type,bend}=p;
      const colors=type==='sword'?ice:type==='dart'?venom:pink;
      const angle=Math.atan2(to.y-from.y,to.x-from.x), dist=CM.dist(from,to);
      // 强化远程弹道体量与破空拖尾：剑虹、毒镖、飞花在高速飞行中清晰醒目！
      at(from.x,from.y-2.2,angle,()=>{
        const height=q=>4*bend*q*(1-q);
        const u=unit(t), px=dist*u, py=height(u);
        // 破空外廓残影 + 10 段高亮长尾
        for(let j=1;j<=10;j++) {
          const a=Math.max(0,u-(11-j)*.058),b=Math.max(0,u-(10-j)*.058);
          line(dist*a,height(a),dist*b,height(b),colors[0]+'aa',.62*j);
          line(dist*a,height(a),dist*b,height(b),colors[1]+'ee',.46*j);
          line(dist*a,height(a),dist*b,height(b),'#ffffff',.2*j);
        }
        // 远程弹头破空气环
        const headAng=Math.atan2(4*bend*(1-2*u),dist);
        glow(px,py,11,8.5,colors[1],.88);
        at(px,py,headAng,()=>{
          o(-1.5,0,2.2,4.8,null,'#ffffffcc',.65);
          if (type==='sword') sword(p.pure ? 2.15 : 1.48);
          else if (type==='dart') { ctx.rotate(t*14); dart(1.42); }
          else flower(0,0,1.34,t*7);
        });
      });
    }
    function flame(x,y,n,lean) {
      at(x,y,lean,()=>{
        ctx.scale(n,n);
        d('M0 0Q-6-1-3-8L-1-5Q1-8 0-13Q6-6 4-3Q3 0 0 0Z','#ff591a','#a7301d',.39);
        d('M0 0Q-3-1-1-5L0-4L1-7Q5 0 0 0Z','#ffdc39',null);
        d('M0 0Q-1-2 1-3Q3-1 0 0Z','#fffdd5',null);
      });
    }
    function crystal(n) {
      ctx.scale(n,n);
      d('M-2 0L-2.9-6L.3-13L2.5-6L1.6 0Z',ice[1],ice[0],.4);
      d('M-2.5-6L.3-12.6L-.6-5L-1 0Z','#fff',null);
      d('M-.6-5L2.2-6L1.3-.3Z','#3c9dd3',null);
    }
    function eruption(x,y,r,t,frozen) {
      const c=frozen?ice:gold;
      const radius=r*(.3+.7*ease(t*1.9));
      o(x,y,radius,radius,c[1]+'28',c[2],1.25*(1-t)+.28);
      for(let j=0;j<14;j++) {
        const angle=j*tau/14;
        const q=unit(t*1.45-j%3*.09), k=pulse(Math.sqrt(q));
        // 内外两圈冰晶/裂石铺满至 0.98 * r 边界
        const range=r*(j%2 ? .95 : .58)*(.35+.65*ease(t*1.8));
        at(x+Math.cos(angle)*range,y+Math.sin(angle)*range,frozen?Math.cos(angle)*.35:angle,()=>{
          if (frozen) crystal((.65+.038*r)*k);
          else {
            ctx.scale(r*.052*k,r*.052*k);
            d('M-11 0L-5-1.2L-4 .2L4-1.2L-4 1.5L-6 .3Z','#ffdb75','#ad5425',.42);
          }
        });
      }
    }
    function lotus(p,r,t,big) {
      const k=ease(t*2.1), n=big?12:8;
      glow(p.x,p.y,r*k,r*k,'#ff87ae',.66);
      o(p.x,p.y,r*k,r*k,'#ff88b622','#fff3c8',.75*(1-t)+.25);
      at(p.x,p.y,t*.48,()=>{
        for(let j=0;j<n;j++) {
          ctx.rotate(tau/n);
          // 花瓣精确伸展至 0.96 * r 作用边缘
          at(0,-r*k*.18,.18*(1-k),()=>{
            ctx.globalAlpha*=.82;
            petal(r*k*(big ? .155 : .145));
          });
        }
      });
      for (let j=0;j<6;j++) {
        const f=(t+j*.17)%1, px=p.x+Math.sin(j*17)*r*.75, py=p.y-r*f*.75;
        const length=pulse(f)*2.1;
        line(px-length,py,px+length,py,'#fff8b3',.92);
        line(px,py-length,px,py+length,'#fff8b3',.92);
      }
    }
    function wheel(z,tick) {
      const head=CM.wheelPoint(z,tick), r=z.area.radius;
      const enhanced=!!z.enhanced;
      for(let j=1;j<=6;j++) {
        const tail=CM.wheelPoint(z,tick-j);
        o(tail.x,tail.y,r*(1-.11*j),r*(1-.11*j),enhanced?'#65f7d434':'#a059db2c');
      }
      at(head.x,head.y,(tick-z.start)*.78,()=>{
        glow(0,0,r*1.6,r*1.6,enhanced?'#70ffe2':venom[1],.92);
        o(0,0,r,r,enhanced?'#45e8c866':'#a059db6e',enhanced?'#eafffa':venom[2],.78);
        dart(r*.24);
      });
    }
    function zone(z,tick) {
      if (!['mist','wall','spring','array','prisonField','flameSea'].includes(z.id)) return;
      const a=z.area, p=a.to, r=a.radius, age=(tick-z.start)/z.gap;
      const c=palettes[school[z.id]];
      ctx.save();
      ctx.globalAlpha*=Math.min(1,(z.count-age)*2,.55+age*4);
      footprint(a,c[0]+'38',c[2],.72);
      ctx.strokeStyle=c[0]; ctx.lineWidth=1.15; ctx.stroke();
      ctx.strokeStyle=c[2]; ctx.lineWidth=.48; ctx.stroke();
      if (z.id==='wall') {
        const distance=CM.dist(a.from,p);
        at(a.from.x,a.from.y,Math.atan2(p.y-a.from.y,p.x-a.from.x),()=>{
          line(0,0,distance,0,fire[0]+'8a',r*1.85);
          line(0,0,distance,0,fire[1]+'66',r*1.25);
          const count=Math.max(8,Math.round(distance/4.5));
          for(let j=0;j<count;j++) {
            const k=pulse((age*1.3+j*.31)%1);
            const px=distance*(j+.5)/count, py=Math.sin(j*7.5)*r*.68;
            glow(px,py,r*1.15,r*1.05,'#ff6a15',.7);
            flame(px,py+r*.2,.38+.58*k,.4);
          }
        });
      } else if (z.id==='flameSea') {
        o(p.x,p.y,r*.92,r*.92,'#ff4a1c36','#ffdb70',.7);
        for(let j=0;j<14;j++) {
          const ang=j*tau/14+age*.45, rad=r*(j%3===0 ? .28 : j%2 ? .86 : .58);
          const k=pulse((age*1.4+j*.23)%1);
          flame(p.x+Math.cos(ang)*rad,p.y+Math.sin(ang)*rad,.42+.62*k,Math.sin(ang)*.3);
        }
      } else if (z.id==='prisonField') {
        // 武当剑牢地脉：冰青太极八卦纹与边缘冰剑，清晰提示共鸣区
        at(p.x,p.y,age*.22,()=>{
          o(0,0,r*.92,r*.92,'#55dcf322',ice[2],.58);
          ctx.beginPath();
          for(let j=0;j<=8;j++) {
            const ang=j*tau/8;
            if(!j) ctx.moveTo(Math.cos(ang)*r*.95,Math.sin(ang)*r*.95);
            else ctx.lineTo(Math.cos(ang)*r*.95,Math.sin(ang)*r*.95);
          }
          ctx.strokeStyle=ice[1]+'aa'; ctx.lineWidth=.55; ctx.stroke();
          for(let j=0;j<4;j++) at(Math.cos(j*tau/4)*r*.84,Math.sin(j*tau/4)*r*.84,Math.PI/2,()=>sword(.72));
        });
      } else if (z.id==='mist') {
        for(let j=0;j<16;j++) {
          const q=(age*.61+j*.33)%1, angle=j*2.4+q*.5;
          const rad=r*(j%3===0 ? .32 : j%2 ? .88 : .64);
          const px=p.x+Math.cos(angle)*rad, py=p.y+Math.sin(angle)*rad-q*5;
          const n=(.14+.22*pulse(q))*r;
          o(px,py,n,n*.84,'#8e3cb94a','#e29aff77',.48);
          o(px+1,py-n*.6,n*.26,n*.26,'#c595ff','#694085',.38);
        }
      } else if (z.id==='array') {
        at(p.x,p.y,-.3+age*.15,()=>{
          ctx.beginPath();
          for(let j=0;j<=7;j++) {
            const ang=j*tau*3/7;
            ctx.lineTo(Math.cos(ang)*r*.96,Math.sin(ang)*r*.96);
          }
          ctx.strokeStyle=ice[2]; ctx.lineWidth=.65; ctx.stroke();
          const remain=Math.min(7,Math.max(0,z.count-z.step));
          for(let j=0;j<remain;j++) at(Math.cos(j*tau/7)*r*.92,Math.sin(j*tau/7)*r*.92,Math.PI/2,()=>sword(1.05));
        });
      } else {
        const radius=r*(.45+.54*(age%1));
        o(p.x,p.y,radius,radius,null,'#ffefc9',.7);
        for(let i=0;i<8;i++) flower(p.x+Math.cos(i*tau/8+age*.25)*r*.88,p.y+Math.sin(i*tau/8+age*.25)*r*.88,.55,age+i);
      }
      ctx.restore();
    }
    // 刀弧与棍影饱满厚重：三层高对比弯月刃锋 + 弧面高速风纹 + 前沿爆发光晕，呈现「刀砍一片」的视觉冲击。
    function arc(a,t,colors,side) {
      at(a.to.x,a.to.y,a.angle,()=>{
        ctx.scale(1,side);
        const end=(ease(t*1.9)*2-1)*a.arc, start=Math.max(-a.arc,end-2.15*a.arc*(1-t*t*.82));
        const r=a.radius;
        if (end<=start) return;
        const fade=Math.max(0,1-t*.85);
        // 1. 扇面气浪底色（挥出初瞬高闪，随后渐散）
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.arc(0,0,r,start,end);
        ctx.closePath();
        ctx.fillStyle=colors[1]+(t<.28?'78':'48'); ctx.fill();
        // 2. 宽厚三层弯月刃体（外深描边 + 饱和色宽弧 + 纯白刺眼刃锋）
        ctx.beginPath();
        ctx.arc(0,0,r*1.03,start,end);
        for (let j=14;j>=0;j--) {
          const angle=start+(end-start)*j/14, n=r*(1-.56*pulse(j/14));
          ctx.lineTo(Math.cos(angle)*n,Math.sin(angle)*n);
        }
        ctx.closePath();
        ctx.fillStyle=colors[1]; ctx.fill();
        ctx.lineWidth=1.15; ctx.strokeStyle=colors[0]; ctx.stroke();
        // 纯白内核刃月
        ctx.beginPath();
        ctx.arc(0,0,r*.99,start+(end-start)*.12,end);
        for (let j=10;j>=0;j--) {
          const angle=start+(end-start)*(.12+.88*j/10), n=r*(1-.26*pulse(j/10));
          ctx.lineTo(Math.cos(angle)*n,Math.sin(angle)*n);
        }
        ctx.closePath();
        ctx.fillStyle='#ffffff'; ctx.fill();
        // 3. 弧面三道高速切风速度线
        for (const frac of [.58,.76,.91]) {
          ctx.beginPath();
          ctx.arc(0,0,r*frac,start+(end-start)*.18,end);
          ctx.strokeStyle=frac>.85 ? '#ffffff' : colors[2];
          ctx.lineWidth=(frac>.85 ? 1.45 : .75)*fade;
          ctx.stroke();
        }
        glow(Math.cos(end)*r*.92,Math.sin(end)*r*.92,Math.max(12,r*.34),Math.max(12,r*.34),colors[1],.95*fade);
      });
    }
    function fan(id,a,t,step,c) {
      scopeField(a,c,t,id==='hook' ? .24 : ['swing','sweep','staff','flame'].includes(id) ? .26 : .18);
      if (['staff','swing','sweep','flame'].includes(id)) arc(a,t,c,step || 1);
      if (id==='staff' || id==='swing') {
        // 少林棍棒重砸：沿弧锋砸起金色钝击裂纹与震荡气环
        for(let j=-1;j<=1;j++) {
          const angle=a.angle+j*(a.arc*.62), dist=a.radius*(.4+.6*ease(t*1.8));
          const px=a.to.x+Math.cos(angle)*dist, py=a.to.y+Math.sin(angle)*dist;
          if (id==='swing' && j===0) o(px,py,a.radius*.28*ease(t*2),a.radius*.28*ease(t*2),gold[2]+'44',gold[2],1.2*(1-t));
          at(px,py,angle,()=>{
            const s=(id==='staff'?1.2:.95)*(1-t*.75);
            ctx.scale(s,s);
            d('M-11 0L-3-2.5L-8-7L0-3.5L5-10L3.5-1.5L11 1L0 3.5L2.5 8L-3.5 4.5Z',gold[2],gold[0],.58);
          });
        }
      }
      if (id==='sweep') {
        const sgn=step || 1;
        const end=a.angle+sgn*(ease(t*1.75)*2-1)*a.arc;
        // 丐帮打狗棒横扫：双道翠金扫风副弧 + 飞卷竹叶疾风
        ctx.save();
        ctx.globalAlpha*=(1-t)*.85;
        at(a.to.x,a.to.y,a.angle,()=>{
          ctx.scale(1,sgn);
          ctx.beginPath(); ctx.arc(0,0,a.radius*.78,-a.arc*.85,a.arc*.95);
          ctx.strokeStyle='#ffffff'; ctx.lineWidth=1.15; ctx.stroke();
        });
        ctx.restore();
        for(let j=0;j<8;j++) {
          const angle=end-sgn*j*.22, dist=a.radius*(.42+.58*t);
          at(a.to.x+Math.cos(angle)*dist,a.to.y+Math.sin(angle)*dist,angle+t*8,()=>{
            d('M-4.5 0Q0-5.5 5.5 0Q0 4.5-4.5 0Z',j%2?jade[1]:jade[2],jade[0],.42);
          });
        }
      }
      const count=id==='needles'?19:id==='hook'?5:11;
      if (['staff','swing','sweep'].includes(id)) return;
      for (let j=0;j<count;j++) {
        const q=j/(count-1), angle=a.angle+(q*2-1)*a.arc;
        const u=unit(t*1.32-j%3*.09), r=a.radius*ease(u);
        at(a.to.x,a.to.y,angle,()=>{
          if(id==='needles') {
            const px=r*(j%2 ? .95 : 1);
            line(px*.48,0,px,0,venom[0]+'bb',1.35);
            line(px*.58,0,px,0,venom[2],.62);
            needle(px,step);
          } else if(id==='flurry') {
            const py=Math.sin(t*6+j)*2.2;
            line(.45*r,0,r,py,'#fff2c69a',1.05);
            flower(r,py,.55+pulse(u)*.32,u*4+j);
          } else if(id==='flame') {
            flame(r,0,pulse(u)*1.25,Math.PI*.56);
          } else if(id==='hook') {
            const px=a.radius*(1-u*.85);
            ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(px*.52,(j%2?1:-1)*5,px,0);
            ctx.lineWidth=2.3;ctx.strokeStyle=jade[0];ctx.stroke();
            ctx.lineWidth=1.15;ctx.strokeStyle=jade[1];ctx.stroke();
            at(px,0,0,()=>d('M-4-2L3-4L6 0L2 4L-2 3L2 1Z',jade[2],jade[0],.56));
          }
        });
      }
    }
    function needle(x,step) {
      at(x,0,0,()=>d('M-8 0L-2-1L3 0L-2 1Z',step%2?venom[1]:venom[2],venom[0],.35));
    }
    // 所有直线胶囊技按 2*a.radius 满宽渲染，视觉与 lineDist<=radius 100% 匹配。
    function beam(id,a,t,c) {
      if (id!=='tether') scopeField(a,c,t,.24);
      const angle=Math.atan2(a.to.y-a.from.y,a.to.x-a.from.x);
      const length=CM.dist(a.from,a.to), r=a.radius;
      at(a.from.x,a.from.y,angle,()=>{
        const px=length*ease(t*1.75);
        if(id==='tether') {
          const q=length*t;
          line(q,0,length,0,jade[0],1.7);line(q,0,length,0,jade[2],.84);
          o(q,0,5,3.5,null,jade[1],1.1);
        } else if(id==='dragon') {
          const amp=r*.42;
          const v=x=>Math.sin(x*.24-t*11)*amp;
          // 龙道气浪满宽铺底
          line(0,0,px,0,jade[1]+'55',r*1.88*(1-t*.45));
          line(0,0,px,0,jade[2]+'99',r*.62*(1-t*.55));
          for(let j=0;j<=20;j++) {
            const x=px*j/20, k=r*(.38+j*.03)*(1-t*.42);
            o(x,v(x),k*1.15,k*.82,j%2?jade[1]:'#5dc697',jade[0],.42);
            line(x,v(x)-k*.8,x-2,v(x)-k*.8-1.6,jade[2],.95);
          }
          at(px,v(px),0,()=>{
            const s=Math.max(.8,r/8.5);
            ctx.scale(s,s);
            d('M-4-2L-10-9L1-5L9-3L11 1L3 2L9 5L0 5L-5 3L-10 2Z',jade[1],jade[0],.7);
            d('M-2-4L-4-10L2-5M1-1L6-2L3 0Z',jade[2],jade[0],.57);
            d('M7 0Q4 8-8 5',null,'#ffeb89',.77);
          });
        } else if(id==='blade' || id==='pierce') {
          // 剑气/透骨全宽光带 + 边缘剑丝，满铺 ±r 判定宽度
          const half=r*.86;
          ctx.fillStyle=c[1]+'66';
          ctx.fillRect(px*.06,-half*(1-t*.4),px*.94,half*2*(1-t*.4));
          for(const sgn of [-1,0,1]) {
            line(px*.08,sgn*half*.92,px,sgn*half*.92,c[0]+'aa',sgn?1.35:2.2);
            line(px*.14,sgn*half*.92,px,sgn*half*.92,c[2],sgn?.62:1.15);
          }
          if(id==='blade') at(px,0,0,()=>sword(Math.max(1.5,r*.28)));
          else { needle(px,0); at(px*.67,0,t*7,()=>dart(Math.max(1,r*.22))); }
        } else {
          const major=id==='inferno' || id==='blaze';
          const b=r*1.02*(1-.38*t);
          // 明教红缨长枪贯刺：锋锐巨型枪锋突进 + 螺旋烈焰气旋 + 红缨火星 + 破空气环！
          ctx.beginPath();
          ctx.moveTo(0,-b*.42); ctx.lineTo(px*.78,-b*.92); ctx.lineTo(px+r*1.15,0); ctx.lineTo(px*.78,b*.92); ctx.lineTo(0,b*.42);
          ctx.closePath();
          ctx.fillStyle=major?'#ff4e1ce8':'#ff7324dc';ctx.fill();ctx.strokeStyle=fire[0];ctx.lineWidth=.95;ctx.stroke();
          // 亮银炽金长枪尖端
          ctx.beginPath();
          ctx.moveTo(px*.68,-b*.68); ctx.lineTo(px+r*1.2,0); ctx.lineTo(px*.68,b*.68); ctx.lineTo(px*.78,0); ctx.closePath();
          ctx.fillStyle='#ffffff'; ctx.fill(); ctx.strokeStyle='#ffba3a'; ctx.lineWidth=.75; ctx.stroke();
          // 穿透枪道螺旋气环与纯白中脊
          line(0,0,px+r*.85,0,'#ffffff',Math.max(2.2,r*(major ? .38 : .26)));
          for (const frac of [.28,.55,.8]) {
            o(px*frac,0,b*.22,b*(major?1.15:.92),null,frac>.6?'#ffffff':'#ffdc7a',1.05*(1-t*.6));
          }
          const fCount=Math.max(7,Math.round(length/6));
          for(let j=1;j<=fCount;j++) {
            const f=unit(t*1.5-.03*j);
            flame(px*j/fCount,(j%2?1:-1)*b*.76,pulse(f)*(major?1.45:1.02),Math.PI*.5+Math.sin(j*7)*.55);
          }
          glow(px+r*.3,0,r*1.9,r*1.35,'#ff6a18',.92);
        }
      });
    }
    function form(id,a,step=0,t) {
      const c=palettes[school[id]], p=a.to, r=a.radius;
      if (a.arc) return fan(id,a,t,step,c);
      if (a.from) return beam(id,a,t,c);
      scopeField(a,c,t,id==='array' ? .14 : .22);
      const k=ease(t*1.86), fade=1-t;
      switch(id) {
        case 'prison': case 'quake':
          eruption(p.x,p.y,r,t,id==='prison');
          break;
        case 'array': {
          const angle=step*tau/7-.3;
          // 落剑均匀覆盖至 0.90 * r 作用范围边缘
          const rad=r*(step%2 ? .88 : .52);
          const x=p.x+Math.cos(angle)*rad, y=p.y+Math.sin(angle)*rad;
          const px=x+(p.x-x)*(1-k)*.35, py=y-24*(1-k);
          line(px,py-18,px,y,'#5edaf688',3.4);
          line(px,py-18,px,y,'#f0feff',1.25);
          at(px,py,Math.PI/2,()=>sword(1.8));
          if(t>.24) {
            const s=(t-.24)/.76;
            glow(p.x,p.y,r*.85,r*.85,ice[1],.62*(1-s));
            o(p.x,p.y,r*ease(s),r*ease(s),null,ice[2],.72);
          }
          break;
        }
        case 'yin':
          at(p.x,p.y,t*3.4,()=>{
            ctx.globalAlpha*=.78;
            const q=r*k;
            ctx.scale(q/20,q/20);
            o(0,0,20,20,'#bfffff88',ice[0],.95);
            d('M0-20A20 20 0 0 1 0 20A10 10 0 0 1 0 0A10 10 0 0 0 0-20Z',ice[0]+'cc',null);
            o(0,-10,2.9,2.9,ice[0]);o(0,10,2.9,2.9,'#fff');
          });
          break;
        case 'taunt': case 'roar':
          for(let j=0;j<3;j++) {
            const u=unit(t*1.65-.24*j), q=id==='taunt' ? r*(1-u*.78) : r*ease(u);
            if (!q || u>=1) continue;
            o(p.x,p.y,q,q,null,gold[0],1.9*(1-u));
            o(p.x,p.y,q,q,null,gold[2],1.22*(1-u));
          }
          if(id==='roar') for(let j=0;j<16;j++) {
            at(p.x,p.y,j*tau/16,()=>{
              const end=r*k;
              line(end*.38,0,end,0,gold[0],1.35*fade);
              line(end*.45,0,end,0,gold[2],.85*fade);
            });
          }
          if(id==='taunt') for(let j=0;j<8;j++) {
            // 盾牌环严格分布在真实嘲讽半径 0.92 * r 外沿
            const angle=j*tau/8+t*1.2, rad=r*.92;
            at(p.x+Math.cos(angle)*rad,p.y+Math.sin(angle)*rad,angle+Math.PI*.5,()=>{
              d('M-4-5L0-7L4-5V1L0 5L-4 1Z',gold[1],gold[0],.65);
              d('M0-5V2',null,gold[2],.8);
            });
          }
          break;
        case 'palm':
          eruption(p.x,p.y,r,t,false);
          glow(p.x,p.y,r,r,gold[1],fade*.88);
          o(p.x,p.y,r*k,r*k,null,'#fff7a8',1.6*fade);
          at(p.x,p.y-22*(1-ease(t*5)),-.12,()=>{
            // 巨掌严格放大至铺满真实命中圈
            const scale=r/21*(1.08-.18*k);
            ctx.scale(scale,scale);
            ctx.globalAlpha*=.9;
            d('M-12-2V-16Q-10-22-6-17V-7V-22Q-3-28 0-22V-8V-25Q3-30 6-25V-8V-20Q10-25 13-20V4Q11 18 1 20Q-11 21-16 10L-23-2Q-22-8-17-6L-10 2Z','#ffc239',gold[0],.95);
            d('M-10 6Q-4 0 7 0M-6 9Q-1 6 4 7M-6-15V-6M0-19V-7M6-17V-7',null,'#fff8b4',1.46);
          });
          break;
        case 'mist':
          for(let j=0;j<12;j++) {
            const a=j*tau/12+t*.56, q=(j%3+1)*1.45*fade;
            o(p.x+Math.cos(a)*r*(.3+.7*k),p.y+Math.sin(a)*r*(.3+.7*k)-t*10,q,q,'#b679f4aa',venom[0],.36);
          }
          break;
        case 'heal': case 'spring': case 'lotus':
          lotus(p,r,t,id==='lotus');
          break;
        case 'whirl': case 'drunk':
          for(let j=0;j<3;j++) {
            const angle=t*5.4+j*tau/3+step*.61;
            arc({to:p,angle,radius:r*(1-.16*j),arc:1.15},.22+.54*t,jade,1);
          }
          if (id==='drunk') for(let j=0;j<6;j++) {
            const a=j*tau/6;
            at(p.x+r*k*Math.cos(a),p.y+r*k*Math.sin(a),a+t*5,()=>{
              d('M-6 0Q0-6 6 0Q1 4-6 0Z',jade[1],jade[0],.42);
              line(-6,0,2,-.5,jade[2],.43);
            });
          }
          break;
        case 'fuse': case 'ignite':
          o(p.x,p.y,r,r,null,fire[2],1.2*fade);
          for(let j=0;j<12;j++) {
            const a=j*tau/12, v=id==='fuse'?r*(1-k*.88):r*(.15+.85*k);
            flame(p.x+Math.cos(a)*v,p.y+Math.sin(a)*v,pulse(Math.sqrt(t))*1.15,a+(id==='fuse'?-.5:.5)*Math.PI);
          }
          glow(p.x,p.y,r*.88,r*.88,fire[1],pulse(t)*.82);
          break;
      }
    }
    // 刀锋和震波都沿预警边缘展开，环形震荡中间留出可站立的位置。
    function chief(area,id,t) {
      const {to,from,radius,inner}=area, u=ease(t);
      if (area.arc) {
        arc(area,t,fire,id==='backhand'?-1:1);
      } else if (inner) {
        const r=inner+(radius-inner)*u;
        o(to.x,to.y,r,r,null,'#425988',2.7);
        o(to.x,to.y,r,r,null,'#dbffff',1.4);
        for (let j=0;j<16;j++) at(to.x,to.y,j*tau/16,()=>{
          line(r,0,Math.max(inner,r-12),0,'#95cfff',1.6);
        });
      } else if (from && (id==='arrows' || id==='formation' || id==='hunt')) {
        const angle=Math.atan2(to.y-from.y,to.x-from.x);
        at(from.x,from.y,angle,()=>{
          const dx=CM.dist(from,to)*u;
          line(0,0,dx,0,'#c33a22',3.4);
          line(0,0,dx,0,'#fff8ad',1.4);
          at(dx,0,0,()=>d('M-10-4L1 0-10 4-7 0Z',id==='formation'?'#fdf7da':'#ffdb5a','#80261f',.7));
        });
      } else if (area.burn || id==='hunt') {
        const count=id==='hunt'?1:7;
        for (let j=0;j<count;j++) {
          const r=j ? radius*.65 : 0, px=to.x+Math.cos(j*tau/6)*r, py=to.y+Math.sin(j*tau/6)*r;
          if (id==='hunt' || id==='rain') {
            line(px,py,px+7*(1-t),py-25*(1-t),'#862628',2);
            line(px,py,px+7*(1-t),py-25*(1-t),'#ffeb83',.82);
          }
          if (area.burn) flame(px,py,pulse(t)*1.24,.13*Math.cos(j));
          else o(px,py,radius*u,radius*u,null,'#ffed99',1.1);
        }
      } else if (id==='fissure' && from) {
        at(from.x,from.y,Math.atan2(to.y-from.y,to.x-from.x),()=>{
          const step=CM.dist(from,to)/10;
          ctx.beginPath();ctx.moveTo(0,0);
          for(let j=1;j<=10*u;j++)ctx.lineTo(j*step,j===10?0:j%2?3:-3);
          ctx.strokeStyle='#384164';ctx.lineWidth=3.2;ctx.stroke();
          ctx.strokeStyle='#d9faff';ctx.lineWidth=1.1;ctx.stroke();
        });
      } else return false;
      return true;
    }
    return {form,zone,wheel,shot,aim,school,duration,flame,geometry,chief};
  }

  function createScene(ground,canvas) {
    const ctx = canvas.getContext('2d');
    const { shape:d, oval:o, line, at } = CM.pens(ctx);
    const actors = CM.createActors(ctx);
    const arts = createSkillArt(ctx,glow);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const stride = new WeakMap();
    const glows = new Map();
    const particles=[],spares=[];
    const elements=['ice','stone','poison','petal','leaf','ember'];
    let seed=7127,particleLimit=140;
    let w,h,size,rotated,shake=0,shakeX=0,shakeY=0,last=0,effects=[],serial=0;
    const x = p => X(p.x)*w/1600, y = p => Y(p.y)*h/900;
    function world(draw) {
      ctx.save();
      ctx.translate(X(0)*w/1600,Y(0)*h/900);
      ctx.scale(w*1322/field.right/1600,h*6.15/900);
      const result=draw();
      ctx.restore();
      return result;
    }
    function resize() {
      w=canvas.clientWidth; h=canvas.clientHeight;
      if (!w || !h) { size=0;return; }
      rotated = getComputedStyle(canvas).getPropertyValue('--turned').trim()==='1';
      const dpr=Math.min(devicePixelRatio||1,2,3000/w);
      ground.width=canvas.width=Math.round(w*dpr);
      ground.height=canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.lineJoin=ctx.lineCap='round';
      size=Math.min(h*.09,w*.062);
      particleLimit=(size<44 || w<900)?130:220;
      while(particles.length>particleLimit)spares.push(particles.pop());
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
    // 径向光按颜色只生成一次。明亮的沙地保留光源色，避免整屏叠白。
    function glow(cx,cy,rx,ry,color,alpha) {
      if(alpha<=0 || rx<=0 || ry<=0)return;
      let stamp=glows.get(color);
      if(!stamp) {
        stamp=document.createElement('canvas');
        stamp.width=stamp.height=128;
        const brush=stamp.getContext('2d'),g=brush.createRadialGradient(64,64,0,64,64,64);
        g.addColorStop(0,'#fffbdc');
        g.addColorStop(.26,color);
        g.addColorStop(.61,color+'66');
        g.addColorStop(1,color+'00');
        brush.fillStyle=g;brush.fillRect(0,0,128,128);
        glows.set(color,stamp);
      }
      const alpha0=ctx.globalAlpha;
      ctx.globalAlpha=alpha0*alpha;
      ctx.drawImage(stamp,cx-rx,cy-ry,rx*2,ry*2);
      ctx.globalAlpha=alpha0;
    }
    // 只在出招、命中和落脚时发射。独立的随机序列不会改变暴击与刷怪。
    function random() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    function spray(when,p,kind,color,count,angle=null,power=1,major=false,base=0) {
      if(still.matches)return;
      const limit=major?particleLimit:particleLimit*(kind==='dust' ? .27 : .68);
      const drifting=kind==='petal' || kind==='leaf' || kind==='ember' || kind==='poison';
      const turn=random()*tau;
      for(let j=0;j<count && particles.length<limit;j++) {
        const q=spares.pop() || {};
        const a=angle===null ? turn+tau*(j+random()*.46)/count : angle+(random()-.5)*1.86;
        const speed=(.58+random()*.71)*power;
        q.x=p.x;q.y=p.y;q.kind=kind;q.color=color;q.base=base;
        q.at=when;q.spin=random()*tau;q.r=(.058+random()*.056)*Math.sqrt(power);
        q.dx=Math.cos(a)*speed;
        q.dy=Math.sin(a)*speed*.68;
        q.up=(.35+random()*.57)*power;
        q.life=(.76+random()*.47)*(drifting ? .68 : kind==='stone' ? .49 : kind==='dust' ? .32 : .27);
        particles.push(q);
      }
    }
    function paintParticles(now,behind) {
      if(!particles.length)return;
      ctx.save();
      for(let j=particles.length-1;j>=0;j--) {
        const p=particles[j],kind=p.kind,t=(now-p.at)/p.life;
        if(still.matches || t>=1) {
          const last=particles.pop();
          if(j<particles.length)particles[j]=last;
          spares.push(p);
          continue;
        }
        if(t<0 || behind!==(kind==='dust'))continue;
        const v=t*(2-t),r=p.r*size;
        const cx=x(p)+p.dx*v*size,cy=y(p)+(p.base+p.dy*v)*size;
        ctx.globalAlpha=Math.min(1,(1-t)*2.8);
        if(kind==='spark') {
          const k=size*(.26-.19*t);
          const py=cy+size*.39*t*t;
          const ax=cx-p.dx*k,ay=py-(p.dy-.46*t)*k;
          line(ax,ay,cx,py,p.color,r*.84);
          line((ax+cx)*.5,(ay+py)*.5,cx,py,'#fffde4',r*.44);
        } else if(kind==='dust') {
          const b=r*(.54+1.72*v);
          o(cx,cy-t*r*1.6,b,b*.72,'#ffebbf9c');
          o(cx+b*.45,cy-t*r*2,b*.62,b*.46,'#fff3d680');
        } else if(kind==='pixel') {
          // PixelFX / pixel-vfx-codex 风格脆爽高对比像素火星方块
          const py=cy-p.up*size*t*(1-t*.7), s=Math.max(2,r*(1.2-.8*t));
          ctx.fillStyle='#35271f';
          ctx.fillRect(cx-s*.65,py-s*.65,s*1.3,s*1.3);
          ctx.fillStyle=t<.28?'#ffffff':p.color;
          ctx.fillRect(cx-s*.45,py-s*.45,s*.9,s*.9);
        } else if(kind==='stone') {
          // 碎石先抛起再小跳一次，阴影留在真实落点。
          const u=t<.72?t/.72:(t-.72)/.28;
          const z=p.up*4*u*(1-u)*(t<.72?1:.14);
          o(cx,cy,r*(1-z*.4),r*.31,'#80432655');
          at(cx,cy-z*size,p.spin+t*8,()=>{
            ctx.scale(r/10,r/10);
            d('M-10 0L-6-7L5-9L10 2L0 8Z','#b97547','#6c402b',2.4);
            d('M-9-1L-5-6L4-8L-1-2Z','#ffcf81',null);
          });
        } else {
          const flutter=Math.sin(t*7+p.spin);
          const rise=kind==='ice'?4*t*(1-t)*.47:kind==='ember'||kind==='poison'?t*1.5:Math.sin(t*3.4);
          const px=cx+flutter*t*r*1.6,py=cy-rise*p.up*size;
          at(px,py,p.spin+t*(kind==='ice'?7:3.5),()=>{
            const k=r*(1-.4*t)/10;
            ctx.scale(k,k);
            if(kind==='ice') {
              d('M-14 0L-3-6L14 0L0 6Z',p.color,'#297e8a',2);
              d('M-11 0L-3-5L11 0Z','#f3ffff',null);
            } else if(kind==='ember') {
              d('M-10 0L0-7L13 0L1 8Z','#ff6a1b','#c54b20',1.6);
              d('M-5 0L0-4L7 0L1 4Z','#ffef7b',null);
            } else if(kind==='poison') {
              o(0,0,7,7,p.color,'#793a98',2);
              o(-2,-2,2.5,2.5,'#fff2fc');
            } else {
              ctx.scale(1,.35+.65*Math.abs(flutter));
              if(kind==='petal')d('M-12 0Q-3-12 11-7L8-1L13 2Q1 12-12 0Z',p.color,'#c44d67',2);
              else d('M-14 1Q0-14 14-3Q4 10-14 1Z',p.color,'#548043',2);
              line(-9,0,3,-2,'#fffcce',2);
            }
          });
        }
      }
      ctx.restore();
    }
    function scatter(f) {
      const [a,b,c,n]=f.args, when=f.at;
      if(still.matches)return;
      const angle=(from,to)=>Math.atan2(to.y-from.y,to.x-from.x);
      const light=(p,color,r,crack=false,delay=0)=>{
        f.light={p,color,r,crack,start:when+delay};
      };
      switch(f.type) {
        case 'impact': {
          const heavy=b.crit || b.down || b.boss || b.heavy;
          const dir=Math.atan2(b.dy,b.dx);
          spray(when,a,'spark',b.crit?'#ff9934':b.color,heavy?9:5,dir,heavy?1.52:1.05,heavy);
          spray(when,a,'pixel',b.crit?'#fff270':b.color,heavy?6:3,dir,heavy?1.4:.92,b.crit||b.down);
          if(b.weapon==='shaolin' || b.weapon==='beggar') {
            spray(when,a,'dust',null,heavy?4:2,dir,heavy?1.05:.68,false,.22);
          }
          if(b.down && (b.boss || b.elite)) {
            spray(when,a,'stone',null,b.boss?12:5,null,1.4,true,.27);
            light(a,'#ffb234',b.boss?2.9:1.55,true);
          } else if(heavy) light(a,b.crit?'#ffba44':b.color,1.28);
          break;
        }
        case 'launch':
          spray(when,a,'spark',heroes[c].color,5,angle(a,b),1.15);
          light(a,heroes[c].color,1.05);
          break;
        case 'slashMulti':
          spray(when,a,'spark',b,10,f.args[4],1.65,true);
          spray(when,a,'pixel',b,8,f.args[4],1.5,true);
          light(a,b,2.1,n==='shaolin');
          break;
        case 'strike':
          spray(when,b,elements[c],heroes[c].color,7,c===1?null:angle(a,b),1.28,false,c===1 ? .24 : 0);
          spray(when,b,'spark',heroes[c].color,5,angle(a,b),1.18);
          light(b,heroes[c].color,1.35,c===1);
          break;
        case 'form': {
          const school=arts.school[a], color=heroes[school].color;
          const major=['palm','lotus','inferno','array','whirl','needles'].includes(a);
          const point=b.arc ? CM.along(b.to,b.angle,b.radius*.72) :
            b.from ? {x:b.from.x*.35+b.to.x*.65,y:b.from.y*.35+b.to.y*.65} : b.to;
          spray(when,point,elements[school],color,major?9:4,b.arc?b.angle:b.from?angle(b.from,b.to):null,major?1.7:1,major);
          light(point,color,major?2.15:1.23,a==='quake'||a==='palm');
          break;
        }
        case 'dash':
          spray(when,a,'dust',null,4,angle(b,a),.82,true,.27);
          spray(when,b,'spark',heroes[c].color,6,angle(a,b),1.3,true,.16);
          spray(when+.08,b,'dust',null,5,null,.81,true,.27);
          light(b,heroes[c].color,1.48);
          break;
        case 'duo':
          light(b,CM.duos[a].color,2.1);
          spray(when+.13,b,'spark',CM.duos[a].color,7,null,1.5,true);
          break;
        case 'flare':
          spray(when+.045,b,'ember','#ff8422',f.args[4]?13:6,null,1.24,true);
          light(b,'#ff7a25',f.args[4]?2.45:1.55,false,.045);
          break;
        case 'frost':
          spray(when,b,'ice','#81f9ff',10,null,1.79,true);
          light(b,'#6ceaff',2.6);
          break;
        case 'venom':
          spray(when,a,'poison','#e999ff',4,null,1.42);
          light(a,'#bb72ee',1.42);
          break;
        case 'toll': case 'thunder':
          spray(when,a,'stone',null,7,null,1.27,true,.26);
          spray(when,a,'spark','#ffcc44',9,null,1.88,true);
          light(a,f.type==='toll'?'#ffd145':'#af9bff',2.4,true);
          break;
        case 'cleave': case 'burst':
          spray(when,a,'spark',b,8,null,1.6,true);
          light(a,b,1.89);
          break;
        case 'siege':
          spray(when,b,'stone',null,7,null,1.36,true,.28);
          light(b,'#ff6730',2.45,true);
          break;
        case 'defense': {
          if (n==='parry') {
            spray(when,a,'spark','#ffec76',8,angle(a,b),1.8);
            spray(when,a,'spark','#80ffe7',6,null,1.22,true);
            light(a,'#6fffea',1.85);
            break;
          }
          const color=n==='guard'?'#ffdd67':n==='dodge'?'#b9e98d':'#ff8155';
          spray(when,a,n==='dodge'?'leaf':'spark',color,n==='guard'?6:3,angle(b,a),.8);
          if(n!=='hurt')light(a,color,1.26);
          break;
        }
        case 'fortShot':
          spray(when,b,'spark',c>=3?'#ff8636':'#ffe477',c>=3?8:4,angle(a,b),1.15);
          if(c>=3)light(b,'#ff7828',1.6);
          break;
        case 'synergy':
          spray(when,a,'pixel',c,10,null,1.55,true);
          spray(when,a,'spark',c,6,null,1.35,true);
          light(a,c,1.95);
          break;
        case 'relight':
          spray(when,a,'spark',b,10,-Math.PI*.5,1.6,true);
          light(a,b,1.85);
          break;
      }
    }
    const lights=[];
    function gatherLights(now) {
      lights.length=0;
      if(still.matches)return;
      // 同一片地面只取一次反光，先画绝技与合招，再用剩余名额表现普攻。
      for(const major of [true,false])for(let i=effects.length-1;i>=0 && lights.length<7;i--) {
        const f=effects[i],l=f.light;
        if(!l || now<l.start || major!==(l.r>=1.8))continue;
        const t=(now-l.start)/f.life,cx=x(l.p),cy=y(l.p);
        if(lights.some(v=>Math.abs(v.x-cx)<size*.64 && Math.abs(v.y-cy)<size*.43))continue;
        const r=size*l.r*(.7+.3*Math.sin(Math.sqrt(t)*Math.PI)),strength=(1-t)**1.45;
        const gust=major || l.crack?Math.sin(t*Math.PI):0;
        lights.push({x:cx,y:cy,r,strength,gust,color:l.color,crack:l.crack,t});
      }
    }
    function floorLight() {
      for(const {x:cx,y:cy,r,strength,color,crack,t} of lights) {
        glow(cx,cy,r,r*.57,color,strength*.84);
        if(crack) {
          ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2);
          at(cx,cy,0,()=>{
            const v=r*(.37+.58*Math.sqrt(t));
            ctx.scale(v/100,v/205);
            for(let j=0;j<5;j++) {
              ctx.rotate(tau/5);
              d('M10 0L43-8L58 1L89-4L55 8L42-1Z','#9f4c29',null);
              d('M14 0L43-5L57 4L81-1L55 10L42 3Z','#ffe98c',null);
            }
          });
          ctx.restore();
        }
      }
    }
    function shadow(cx,cy,n) {
      let sx=(cx/w-.77)*.34,sy=.084,strongest=0;
      for(const lamp of lights) {
        const dx=cx-lamp.x,dy=cy-lamp.y,range=lamp.r*1.35;
        const power=lamp.strength*(1-(dx*dx+dy*dy)/(range*range));
        if(power<=strongest)continue;
        strongest=power;
        sx=(cx/w-.77)*.34+dx/range*power*.81;
        sy=.084+dy/range*power*.44;
      }
      ctx.beginPath();
      ctx.ellipse(cx+n*sx,cy+n*sy,n*(.27+Math.abs(sx)*.55),n*(.09+Math.abs(sy)*.37),-sx*sy*6,0,tau);
      ctx.fillStyle='#673d2c2e';ctx.fill();
      o(cx,cy,n*.32,n*.079,'#603b2b5c');
    }
    // 从落点向外压草、卷叶。位移只依赖本帧的技能进度，结束时自然归位。
    function gustAt(px,py) {
      let bend=0;
      for(const l of lights) {
        if(!l.gust)continue;
        const span=l.r+size*1.65;
        const dx=(px-l.x)/span,dy=(py-l.y)/span;
        const falloff=1-dx*dx-dy*dy;
        if(falloff>0)bend+=dx*falloff*l.gust*2.4;
      }
      return Math.min(1,Math.max(-1,bend));
    }
    function scenery(time,view,oil=MAX_OIL) {
      const {horizon,base,tower}=view;
      const sunY=horizon*.46,wind=Math.sin(time*.83);
      ctx.save();
      ctx.scale(w/1600,h/900);
      glow(1235,sunY,308,260,'#ffe398',.32);
      // 云隙光在远山与道路之间消散，避开战场中线。
      const light=ctx.createLinearGradient(0,sunY,0,horizon+306);
      light.addColorStop(0,'#fff8ca40');light.addColorStop(1,'#fff7cc00');
      ctx.fillStyle=light;
      for(let j=0;j<3;j++) {
        const source=1178+j*54+wind*11,dx=235-j*62+Math.sin(time*.45+j)*45;
        const spread=j===1?45:132;
        ctx.beginPath();ctx.moveTo(source,sunY-35);ctx.lineTo(source+22,sunY-35);
        ctx.lineTo(source-dx+spread,horizon+306);ctx.lineTo(source-dx-spread,horizon+306);
        ctx.closePath();ctx.fill();
      }
      // 树干间与桥洞内的水流，两条不同速度的高光交替亮起。
      for(let j=4;j<19;j++) {
        if(j===10 || j===11 || j===14 || j===15)continue;
        const p=time*(1.45+j%3*.33)+j*4.38;
        const cx=(j+.5)*79+Math.sin(p*.73)*10,cy=horizon+23+Math.sin(p)*5;
        const shine=.5+.5*Math.cos(p),r=5+shine*13;
        line(cx-r,cy,cx+r,cy,'#d8ffefb8',3);
        line(cx-6,cy+6,cx+5,cy+6,'#ffebaf99',2);
        if(shine>.78) {
          const k=(shine-.78)*34;
          line(cx,cy-k,cx,cy+k,'#fffce1',2.6);
        }
      }
      for(let j=4;j<23;j++) {
        const cx=j*69,cy=(j%2===0?horizon+54:744)+17*Math.sin(j*3.36);
        const bend=Math.sin(cx*.013-time*2.3)*.21+wind*.13+gustAt(cx*w/1600,cy*h/900)*.85;
        at(cx,cy,bend,()=>{
          const k=.65+j%3*.2;
          ctx.scale(k,k);
          d('M-6 0Q-4-12-11-21Q1-17 1-9Q2-21 14-28Q7-11 7 0Z','#a4c94f','#5a803f',2.2);
          line(3,-5,8,-16,'#dbe66a',2.6);
        });
      }
      // 灯芯随风明灭，缺油时火星渐稀。
      const fuel=Math.min(1,oil/(MAX_OIL*.35));
      for(const side of [-1,1])for(let j=0;j<2;j++) {
        const cx=124+side*(j?79:112)*tower,cy=base-(j?291:206)*tower;
        const r=(j?46:62)*tower*(.91+.09*Math.sin(time*5+side+j*4));
        glow(cx,cy,r,r*1.2,'#ffad32',.26+.41*fuel);
        for(let q=0;q<4*fuel;q++) {
          const v=(time*.52+q*.27+j*.43+side*.1+1)%1;
          const px=cx+Math.sin(v*5+q)*10+v*16,py=cy-9-v*52;
          line(px,py,px+1,py-4*(1-v),'#fff2a3',3*(1-v));
        }
      }
      ctx.restore();
    }
    function breeze(time) {
      for(let j=0;j<13;j++) {
        const px=(j*371+time*(23+3*(j%5)))%(w+65)-34;
        const py=h*((.219*j+.041*time)%.85)+Math.sin(time*1.6+j)*9;
        const wind=gustAt(px,py);
        at(px+wind*size*.84,py-Math.abs(wind)*size*.6,time*1.7+j+wind*2,()=>{
          ctx.scale(size*.007,size*.007*(.28+.72*Math.abs(Math.cos(time*2+j))));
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
      lights.length=0;
      const time=still.matches?0:clock;
      ctx.clearRect(0,0,w,h);
      scenery(time,courtyard);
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
        actors.hero(index,still.matches?-1:since/.72,0,false,time,'ult',!still.matches);
      });
      const age=since-.72*CM.CONTACT;
      if (!still.matches && age>=0 && age<1.3) {
        // 试招沿用实战画法，不创建对局，也不改变技能的冷却和真气。
        const origin={x:0,y:0}, target={x:58,y:0};
        const show=(id,a,step=0,delay=0)=>{
          const t=(age-delay)/arts.duration[id];
          if(t<0 || t>=1) return;
          ctx.save();ctx.globalAlpha=Math.min(1,3*(1-t));
          arts.form(id,a,step,t);
          ctx.restore();
        };
        at(cx+n*.32,cy-n*.36,0,()=>{
          ctx.scale(n*.011,n*.011);
          switch(heroes[index].id) {
            case 'wudang':
              for(let j=0;j<7;j++) show('array',{to:target,radius:35},j,j*.126);
              break;
            case 'shaolin': show('palm',{to:target,radius:36}); break;
            case 'tang':
              for(let j=0;j<3;j++) show('needles',{to:origin,radius:87,angle:-.09,arc:.52},j,j*.22);
              break;
            case 'emei': show('lotus',{to:{x:20,y:4},radius:42}); break;
            case 'beggar': show('dragon',{from:origin,to:{x:84,y:-6},radius:10}); break;
            case 'spear':
              for(let j=-1;j<=1;j++) show('inferno',{from:origin,to:CM.along(origin,j*.33,78),radius:10});
              break;
          }
        });
      }
    }
    function harbor(s,now,motion) {
      ctx.save();
      ctx.scale(w/1600,h/900);
      const dark=Math.min(.76,Math.max(0,now-50)/460);
      if(dark) {
        const dusk=ctx.createLinearGradient(0,0,0,900);
        dusk.addColorStop(0,'#142b61');
        dusk.addColorStop(.6,'#49366f');
        dusk.addColorStop(1,'#352940');
        ctx.globalAlpha=dark;ctx.fillStyle=dusk;ctx.fillRect(0,0,1600,900);ctx.globalAlpha=1;
        for(let j=0;j<24;j++) {
          const px=325+j*389%1190,py=5+j*47%102;
          if(Math.hypot(px-1235,py-84)>84) {
            o(px,py,1.4+j%3*.45,1.4+j%3*.45,'#fff6cd'+Math.round(dark*255).toString(16).padStart(2,'0'));
          }
        }
      }
      if(s.docked || s.voyages.length) {
        d('M229 221L261 194H337L301 221Z','#9d6640',brown,3);
        line(248,209,316,209,'#f4c689',3);
        for(const x of [238,299,325])line(x,208,x,229,'#673d31',5);
      }
      function lantern(px,py,r) {
        glow(px,py,r*3.7,r*4.3,'#ffc257',.52+dark*.36);
        o(px,py,r,r*1.14,'#f68f33',brown,2);
        o(px,py,r*.48,r*.83,'#ffe698');
      }
      function boat(cx,cy,travel) {
        at(cx,cy,Math.sin(motion*3.8+cx*.023)*.044,()=>{
          if(travel) {
            for(let i=0;i<3;i++)line(35+i*15,5+i*2,64+i*17,5+i*2,'#fff8c7ad',2.8);
          }
          o(0,6,36,5,'#2f716d64');
          d('M-39-8Q-1 1 40-10L28 7H-27Z','#b6703e',brown,3);
          d('M-21-5Q-24-23-10-29H12Q27-21 21-6Z','#dd9148',brown,3);
          d('M-31-16Q0-40 31-18L24-14Q0-22-26-12Z','#478778',brown,3);
          line(-18,1,26,-1,'#ffcd79',2.5);
          lantern(-29,-7,5);
        });
      }
      if(s.docked) {
        boat(264,206,false);
        lantern(319,191,8);
      }
      for(const trip of s.voyages) {
        if(now<trip.start)continue;
        const v=Math.min(1,(now-trip.start)/CM.DOCK_TIME);
        const lane=trip.no%3-1;
        const px=264+548*(1-v*v*(3-2*v));
        boat(px,203+(1-v)*(5+lane*8),true);
      }
      if(s.docked>=3)for(let j=0;j<Math.min(s.docked,7);j++) {
        const px=45+j*24,py=603+(j%2)*17;
        at(px,py,Math.sin(motion*1.9+j)*.1,()=>{
          o(0,2,10,3,'#51322d52');
          d('M-6-11H5L9 2Q0 7-8 2Z',j%2?'#84a866':'#cf9263',brown,2);
          o(0,-17,8,8,'#ffc790',brown,2);
          d('M-9-19Q0-34 10-20Q1-15-9-19Z','#884f38',brown,2);
        });
      }
      if(s.docked>=5)for(const px of [382,410,452,477,721,748,1380,1410]) {
        lantern(px,pass.horizon-12,6);
      }
      if(s.docked>=10)for(let j=0;j<12;j++) {
        const px=342+(j*137+motion*7)%450,py=193+j*17%24+Math.sin(motion*2+j)*2;
        o(px+6,py+5,13,2.3,'#ffdf8ca6');
        lantern(px,py,3.8);
      }
      ctx.restore();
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
    function danger(area,color,alpha,outline=false,timely=false) {
      world(()=>{
        arts.geometry(area);
        ctx.fillStyle=color;
        const opacity=ctx.globalAlpha;
        ctx.globalAlpha*=alpha;
        ctx.fill('evenodd');
        if (!outline) return;
        ctx.globalAlpha=opacity*(timely ? .98 : Math.min(1,alpha*1.9));
        ctx.lineWidth=timely ? 1.05 : .62;
        ctx.strokeStyle=timely ? '#ffeb77' : '#fff7df';
        ctx.stroke();
      });
    }
    function chiefDanger(area,timely,alpha,switched) {
      world(()=>{
        arts.geometry(area);
        ctx.fillStyle=timely?'#bf591b':switched?'#96268f':'#d71f31';
        ctx.globalAlpha=alpha;
        ctx.fill('evenodd');
        ctx.globalAlpha=1;
        ctx.strokeStyle='#501620';
        ctx.lineWidth=1.7;
        ctx.stroke();
        ctx.strokeStyle=timely?'#fff178':switched?'#ffd6ff':'#ffac84';
        ctx.lineWidth=.85;
        ctx.stroke();
        // 用斜纹区分首领蓄力和地面余火，环形招式保留中央安全区。
        const box=area.from || area.to, r=area.radius;
        const left=Math.min(box.x,area.to.x)-r, right=Math.max(box.x,area.to.x)+r;
        const top=Math.min(box.y,area.to.y)-r, bottom=Math.max(box.y,area.to.y)+r;
        ctx.clip('evenodd');
        ctx.globalAlpha=timely?.44:.27;
        ctx.beginPath();
        for (let px=left-(bottom-top);px<right;px+=6) {
          ctx.moveTo(px,top);
          ctx.lineTo(px+bottom-top,bottom);
        }
        ctx.lineWidth=.4;
        ctx.stroke();
      });
    }
    function dashPreview(h,end) {
      world(()=>{
        const range=CM.balance.dashRange;
        ctx.setLineDash([2,1.7]);
        o(h.x,h.y,range,range,'#1fc6c617','#b9ffea',.56);
        ctx.setLineDash([]);
        if (CM.dist(h,end)>.15) {
          line(h.x,h.y,end.x,end.y,'#154a55',1.8);
          line(h.x,h.y,end.x,end.y,'#96fff0',.8);
          const angle=Math.atan2(end.y-h.y,end.x-h.x);
          at(end.x,end.y,angle,()=>d('M-5 -3L0 0-5 3',null,'#ecfff2',1));
        }
        o(end.x,end.y,2.1,2.1,null,'#ecfff2',.58);
      });
    }
    // 危险范围在脚下，名称和进度放在高于侠客的图层。
    function warning(u,now,timely) {
      const n=size*1.36, cx=x(u), cy=y(u)-n*.2;
      const part=Math.min(1,Math.max(0,(u.cast-now)/(u.cast-u.intent.start)));
      ctx.beginPath();ctx.arc(cx,cy,n*.65,0,tau);
      ctx.lineWidth=6;ctx.strokeStyle='#621a23';ctx.stroke();
      ctx.beginPath();ctx.arc(cx,cy,n*.65,-Math.PI/2,tau*part-Math.PI/2);
      ctx.lineWidth=3.5;ctx.strokeStyle=timely?'#fff06c':'#ff8855';ctx.stroke();
      const label=u.intent.name+'  '+Math.max(0,u.cast-now).toFixed(1)+'s';
      const labelX=Math.max(size*1.48,Math.min(w-size*1.48,cx));
      const chain=u.intent.chain;
      if (chain) text(CM.chiefChainLabel(chain),labelX,cy-n*1.31,chain.switched?'#ffcdff':'#ffc68d',size*.24,'#60191e');
      text(label,labelX,cy-n*1.02,timely?'#fff768':'#fff4db',size*.29,'#60191e');
    }
    function unit(run,{u,ally,walk,n},now,time,tags,threat) {
      const s=run.s,active=ally && s.team[s.active]===u;
      const guarding=ally && run.parrying(u);
      // 人物双脚严格落于 (walk.px, walk.py)，与地面技能判定几何完全同一平面。
      const cx=walk.px,cy=walk.py;
      const color=ally?heroes[u.index].color:u.boss?'#ffac39':'#ed5330';
      const facing=u.left?-1:1;
      const age=now-(ally?u.pose:u.swing);
      const pair=ally && !still.matches && effects.find(f=>f.type==='duo' && now>=f.at && now-f.at<.3 &&
        u.pose+u.span<=f.at && CM.duos[f.args[0]].pair.includes(heroes[u.index].id));
      const phase=pair ? CM.CONTACT+(now-pair.at)*2.2 : ally && u.span && age>=0 && age<u.span?age/u.span:-1;
      const shock=ally?(now-u.hit)/.16:Math.max(0,1-(u.hurt-now)/.13);
      const recoil=shock>=0 && shock<1 && !still.matches?Math.sin(Math.sqrt(shock)*Math.PI):0;
      const dodge=ally && !still.matches && effects.find(f=>f.type==='defense' && f.args[2]===u.index && f.args[3]==='dodge');
      const evade=dodge?Math.sin(Math.PI*(now-dodge.at)/dodge.life):0;
      const moving=!guarding && walk.until>now && !still.matches;
      const gait=moving ? walk.travel*(ally ? .29 : .41) : 0;
      if(u.prop==='flag') {
        at(cx,cy,Math.sin(time*4.5)*.09,()=>{
          ctx.scale(n*.008,n*.008);
          line(-8,0,0,-83,brown,6);
          d('M0-79Q20-83 46-72L30-63L46-48Q19-55-2-46Z','#e34f37',brown,3);
          d('M5-72Q22-75 37-69M6-54L22-58L31-55',null,'#ffd36d',3);
        });
        o(cx,cy,n*.42,n*.17,null,'#ff8354',1.8);
        meter(cx,cy-n*.82,Math.max(20,n*.58),u.hp/u.max,'#ffba54','军旗','#ffeb93');
        return;
      }
      if (active || u.boss || u===s.enemies[0]) {
        const pulse=1+Math.sin(time*5)*.048;
        o(cx,cy,n*.39,n*.127,color+'49',brown,3);
        o(cx,cy,n*.39,n*.127,null,'#fff2b4',1.6);
        o(cx,cy,n*.46*pulse,n*.162*pulse,null,color,1.8);
      }
      if (u.cast) {
        const heat=1-Math.max(0,(u.cast-now)/2.5);
        if(!still.matches)glow(cx,cy-n*.38,n*.91,n,'#f84c25',.31+heat*.5);
        o(cx,cy,n*.73,n*.21,'#f33b2339','#d54628',3);
      }
      if (active && threat) {
        o(cx,cy,n*.53,n*.19,'#ffbd2636','#6c371b',4);
        o(cx,cy,n*.53,n*.19,null,'#fff278',2.3);
      }
      if (u===threat && !u.cast) text('!',cx,cy-n*1.28,'#fff179',n*.46,'#9d341d');
      // 门派专属被动状态光环
      if (ally) {
        const sid=heroes[u.index].id;
        if (sid==='wudang' && u.empowered) o(cx,cy-n*.45,n*.5,n*.56,'#7ce3e422','#aaffff',2);
        if (sid==='shaolin' && (u.passive||0)>=100) {
          glow(cx,cy-n*.46,n*.78,n*.78,'#ffd447',.55);
          o(cx,cy,n*.55,n*.2,'#ffcb4730','#fff39c',2.4);
        }
        if (sid==='tang' && (u.rapidUntil||0)>now) o(cx,cy,n*.52,n*.18,'#78f7dc28','#a8ffe8',2);
        if (sid==='spear' && (u.fireAvatar||0)>now) {
          glow(cx,cy-n*.46,n*.8,n*.8,'#ff6624',.58);
          o(cx,cy,n*.56,n*.21,'#ff6a2233','#ffeb7f',2.3);
        }
        if ((u.lotusRingUntil||0)>now) {
          o(cx,cy,n*.58,n*.22,'#ff9ac822','#ffd8ec',2);
          for(let j=0;j<4;j++) {
            const ang=time*3.2+j*tau/4;
            o(cx+Math.cos(ang)*n*.52,cy-n*.32+Math.sin(ang)*n*.16,n*.07,n*.07,'#ff9ac8','#9e395f',1.3);
          }
        }
      }
      if(u.kind===7 && u.boss && u.broken<=now) {
        at(cx+facing*n*.24,cy-n*.46,0,()=>{
          ctx.scale(facing*n*.007,n*.007);
          d('M-6-24L17-18L21 8L5 28L-10 13Z','#809eae','#404e6b',4);
          d('M0-16L13-12L12 7L4 15',null,'#dffff8',4);
        });
      }
      if (u.shield>0) o(cx,cy-n*.45,n*.47,n*.55,'#9de9ff31','#93efff',2.5);
      if (u.taunt>now) bell(cx,cy,n*1.06,false);
      if (u.burn>0) {
        at(cx+n*.29,cy-n*.46,0,()=>{
          ctx.scale(n/24,n/24);
          arts.flame(0,0,.87+Math.sin(time*17)*.12,.2);
        });
        if ((u.burnStacks||0)>=2) text('×'+u.burnStacks,cx+n*.44,cy-n*.56,'#ffdf6e',size*.19,'#8e2812');
      }
      if (u.invuln>now || u.root>now || u.stun>now) {
        o(cx,cy-n*.48,n*.45,n*.54,'#ffffdb55',u.root>now?'#40cfe4':'#fff789',2.2);
      }
      const shift=ally ? .12 : u.boss ? .06 : u.kind===2 ? .12 : u.light ? .42 : .28;
      const tx=cx+(ally?-facing:u.recoil||0)*n*shift*recoil-facing*n*.27*evade;
      at(tx,cy-n*(.08*recoil+.14*evade),-facing*(recoil*.24+evade*.28),()=>{
        // 敌兵受击瞬间横向挤压回弹（Squash & Stretch），强化拳拳到肉的弹性触感！
        const sx=!ally && recoil>0 ? 1+recoil*.2 : 1;
        const sy=!ally && recoil>0 ? 1-recoil*.16 : 1;
        ctx.scale(facing*n/100*sx,n/100*sy);
        if (ally) {
          const mode=guarding?'guard':still.matches?'swing':pair?'ult':u.action;
          const wTier=CM.weaponTierOf(u.weaponLevel||0);
          const wChoice=u.weaponLevel>=2 && u.weaponPath>=0 ? heroes[u.index].weapons.choices[u.weaponPath] : null;
          const wSub=u.weaponLevel>=6 && u.weaponSubPath>=0 ? heroes[u.index].weapons.choices[u.weaponSubPath] : null;
          actors.hero(u.index,guarding ? .38 : phase,gait,moving,time,mode,!still.matches,recoil+evade*.53,wTier,wChoice?.tint||null,wSub?.tint||null);
        } else {
          const hit=age>=0 && age<.22?(1-age/.22)**2:0;
          const charge=u.cast?1:u.wind?Math.max(0,1-(u.wind-s.tick)/(u.boss?12:8)):0;
          const flinch=!still.matches && shock>=0 && shock<1 && !u.cast?1-shock:0;
          if(u.prop==='shade')ctx.globalAlpha*=.48;
          actors.soldier(u.kind,gait,hit,charge,null,flinch);
        }
      });
      if (u.bell>0) bell(cx,cy,n*(1+.04*Math.sin(time*6)),now-u.hit<.56 || u.bellUntil-now<1);
      if (guarding) at(cx,cy-n*.47,0,()=>{
        ctx.scale(facing*n*.01,n*.01);
        d('M15-44Q42-34 55-35Q59 18 15 41Q-4 29-9 13Q8 18 15-44Z','#55ffe74d','#17494d',4);
        d('M15-44Q42-34 55-35Q59 18 15 41Q-4 29-9 13',null,u.parryHit?'#fff48b':'#b2fff7',2.6);
        d('M28-26L25-10 14-5 25 0 28 17 32 0 43-5 32-10Z','#fffca1','#765437',1.4);
      });
      if (ally && u.focusEnd>s.tick) {
        for(let j=0;j<4;j++) {
          const lift=(time*1.15+j*.25)%1;
          const px=cx+(j%2?1:-1)*n*(.34+.14*Math.sin(Math.PI*lift));
          star(px,cy-n*lift,n*(.025+.04*Math.sin(lift*Math.PI)),'#85ffeb');
        }
      }
      if (u.boss && (u.broken>now || u.fracture>now)) at(cx,cy-n*.48,0,()=>{
        ctx.scale(n/100,n/100);
        d('M-19-16L-5-6L-12 2L10 16L4 3L19 2',null,'#662b23',7);
        d('M-19-16L-5-6L-12 2L10 16L4 3L19 2',null,'#fff38b',3);
      });
      if (ally && heroes[u.index].id==='beggar' && (u.passive||0)>0) {
        text('醉×'+u.passive,cx-n*.42,cy-n*.84,'#d2ff8e',size*.19,'#264d1f');
      }
      if (ally && heroes[u.index].id==='shaolin' && (u.passive||0)>0) {
        const zen=Math.floor(u.passive);
        text(zen>=100?'怒目':'禅'+zen,cx-n*.42,cy-n*.84,zen>=100?'#fff176':'#ffcf77',size*.18,'#5a2d15');
      }
      if (ally && u.qi>=100) {
        for(let j=0;j<3;j++) {
          const a=time*2.4+j*tau/3;
          star(cx+Math.cos(a)*n*.44,cy-n*.46+Math.sin(a)*n*.17,n*.061,'#fff078');
        }
      } else if (!ally) {
        // 敌人身上的多门派专属印记（剑印、落花印、破绽、毒层、晕眩）
        if (u.stun>now) {
          for(let j=0;j<3;j++) star(cx+Math.sin(time*5+j*2)*n*.3,cy-n*.92,n*.08,'#ffd442');
        }
        if (u.poison>0) {
          for(let j=0;j<Math.min(5,u.poison);j++) {
            const px=cx+(j-(Math.min(5,u.poison)-1)/2)*n*.13;
            o(px,cy-n*.9,n*.056,n*.056,'#d18aff','#5a2477',1.1);
          }
          if (u.poison>5) text('×'+u.poison,cx+n*.36,cy-n*.88,'#e7aaff',size*.18,'#4f1f6e');
        }
        if ((u.swordMark||0)>0 && (u.swordMarkEnd||0)>now) {
          for(let j=0;j<u.swordMark;j++) {
            const px=cx+(j-(u.swordMark-1)/2)*n*.15, py=cy-n*.76;
            at(px,py,0,()=>{ ctx.scale(n*.0055,n*.0055); d('M0-14L8 0L0 14L-8 0Z','#7ce3e4','#175266',3); });
          }
        }
        if ((u.lotusMark||0)>0 && (u.lotusMarkEnd||0)>now) {
          for(let j=0;j<u.lotusMark;j++) {
            const px=cx+(j-(u.lotusMark-1)/2)*n*.16, py=cy-n*.64;
            o(px,py,n*.06,n*.075,'#ff8db9','#8e2b54',1.2);
          }
        }
        if ((u.expose||0)>now) {
          at(cx,cy-n*.48,time*2,()=>{
            o(0,0,n*.26,n*.26,null,'#c6ff7e',2);
            line(-n*.34,0,n*.34,0,'#e9ffaa',1.6); line(0,-n*.34,0,n*.34,'#e9ffaa',1.6);
          });
        }
      }
      const name=ally?heroes[u.index].name:u.prop==='shade'?'幻影':u.cast?'':u.stun>now?'破招':u.root>now?'定身':u.boss||u.elite?foes[u.kind].name:'';
      const ratio=Math.min(1,u.hp/(ally?run.stats[s.team.indexOf(u)].max:u.max));
      const colorBar=ally?'#69e78a':u.poison?'#dc84ff':u.boss?'#ffbc38':'#ff7150';
      const width=Math.max(14,n*(ally ? .69 : u.boss ? .84 : .61));
      const top=cy-n*(ally?1.12:1.08);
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
      at(cx,cy,angle+(t-.38)*.95,()=>{
        ctx.scale(r*.012,r*.012);
        d('M-50-94Q122-32 62 98Q86-38-50-94Z',c,'#35261f',3);
        d('M-30-84Q104-26 63 85Q90-22-30-84Z','#fffff0',null);
        d('M48-48Q98-6 78 46Q88 2 48-48Z','#ffffff',null);
      });
    }
    // 远程出手爆发环：武当剑环、唐门机簧星、峨眉袖风花圈，远程攻击瞬间清晰可见！
    function launchFx(a,b,i,type,t) {
      const cx=x(a), cy=y(a)-size*.36, ang=Math.atan2(y(b)-y(a),x(b)-x(a));
      const c=heroes[i].color, u=1-(1-t)**3;
      at(cx+Math.cos(ang)*size*.28,cy+Math.sin(ang)*size*.2,ang,()=>{
        const k=size*(.38+.58*u);
        o(0,0,k*.26,k*.72,c+'38','#ffffff',2.4*(1-t)+.6);
        o(k*.16,0,k*.15,k*.48,null,c,2*(1-t)+.5);
        for(const sgn of [-1,0,1]) {
          line(-k*.1,sgn*k*.22,k*(.95+u*.45),sgn*k*.08,sgn?c:'#ffffff',(sgn?2:3.2)*(1-t)+.5);
        }
        if(type==='dart') star(k*.3,0,size*.18*(1-t),'#a8fff0',t*8);
        else if(type==='petal') o(k*.24,0,k*.32,k*.32,'#ff9ac844','#fff3c8',1.8*(1-t));
      });
    }
    // 刀砍一片群斩大弧光：单次挥砍/横扫命中 >=2 名敌人时覆盖敌群的宽幅残影！
    function slashMultiFx(a,c,hits,weapon,ang,radius,t) {
      const cx=x(a), cy=y(a)-size*.22;
      const spread=1-(1-t)**3;
      const r=Math.max(size*1.15, Math.min(size*2.8, w*radius*1322/field.right/1600*.92));
      const heavy=hits>=4;
      at(cx,cy,ang,()=>{
        // 横贯敌群的双层大弯月刀气
        slash(r*.35,0,-.35,r*(heavy?1.15:.95),c,t);
        if(weapon==='shaolin' || weapon==='beggar') {
          o(r*.45,0,r*.52*spread,r*.28*spread,c+'26','#ffffff',3.2*(1-t)+.8);
        } else {
          // 刀剑斩出穿透斜裂长白芒
          const len=r*(1.05+.35*spread);
          line(-r*.1,0,len,0,c,size*(heavy?.16:.11)*(1-t*.75));
          line(0,0,len,0,'#ffffff',size*(heavy?.07:.045)*(1-t*.75));
        }
      });
    }
    // 远程命中专属爆裂：武当双十字剑斩、唐门穿刺星爆、峨眉粉金掌印波！
    function strike(a,b,i,t) {
      const cx=x(b),cy=y(b)-size*.28,angle=Math.atan2(cy-(y(a)-size*.28),cx-x(a));
      const c=heroes[i].color,r=size*(.88+.58*Math.sin(t*Math.PI));
      const u=1-(1-t)**3;
      if(i===0) {
        // 武当剑击：交叉双剑斩痕 + 高速穿刺剑芒
        slash(cx,cy,angle-.55,r*1.08,c,t);
        slash(cx,cy,angle+.62,r*.78,'#ffffff',t);
        at(cx,cy,angle,()=>{
          line(-r*.65,0,r*.92*u,0,c,4.2*(1-t)+.8);
          line(-r*.45,0,r*.88*u,0,'#ffffff',2*(1-t)+.4);
        });
      } else if(i===2) {
        // 唐门飞镖：穿透裂星 + 爆散毒刃星芒
        o(cx,cy,r*.55*u,r*.55*u,'#c77dff30','#a9fff0',2.8*(1-t)+.6);
        at(cx,cy,angle,()=>{
          line(-r*.5,0,r*.85*u,0,'#c480fc',3.8*(1-t)+.6);
          line(-r*.3,0,r*.8*u,0,'#ffffff',1.8*(1-t)+.4);
        });
        for(let j=-1;j<=1;j++)at(cx+Math.cos(angle+j*.65)*r*t,cy+Math.sin(angle+j*.65)*r*t,t*11+j,()=>{
          ctx.scale(r*.0044,r*.0044);
          d('M0-54L14-13L54 0L13 15L0 54L-14 14L-54 0L-14-14Z','#a9fff0',brown,5);
          o(0,0,10,10,'#ad5cc9',brown);
        });
      } else if(i===3) {
        // 峨眉掌花：掌劲冲击气环 + 六瓣爆散金花
        o(cx,cy,r*.68*u,r*.48*u,'#ff8bb634','#fff6cc',3*(1-t)+.7);
        for(let j=0;j<6;j++)at(cx,cy,j*tau/6+t*1.6,()=>{
          ctx.scale(r*.0125,r*.0125);
          d('M0-19Q-32-50-4-74L0-67L8-75Q28-42 0-19Z','#ff9bb5','#b64754',2.4);
          line(0,-24,0,-48,paper,5);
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
      o(px,landing,k*(.28-.15*flight),k*(.08-.05*flight),'#67382155');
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
    function impact(a,hit,t,id,compact) {
      const {down,crit,boss,light,color,weapon,heavy}=hit;
      const cx=x(a),cy=y(a)-size*.28,k=size*(boss ? 1.32 : light ? .82 : 1.08);
      if(down)launch(hit,x(a),y(a),k,t);
      const q=Math.min(1,t*(crit?2.3:3.0));
      if(q<1) {
        const ang=Math.atan2(hit.dy,hit.dx);
        const r=k*(compact ? .0054 : crit ? .0096 : heavy||down ? .0076 : .0062)*(1-q*q);
        // 1. 接触初瞬的纯白冲击高光与环形波纹（无论是否 compact 均保留，拳拳到肉！）
        if(q<.68) {
          const ringR=k*(crit?.68:heavy||down?.54:.4)*(1-(1-q/.68)**2);
          o(cx,cy,ringR,ringR*.72,null,crit?'#fff275':color,(crit?3.6:2.4)*(1-q/.68)+.5);
          if(q<.35) o(cx,cy,k*(crit?.28:.18)*(1-q/.35),k*(crit?.28:.18)*(1-q/.35),'#ffffffcc');
        }
        // 2. 兵器专属创痕：刀剑斜裂斩痕 / 棍棒钝击震环 / 暗器穿刺十字
        at(cx,cy,ang,()=>{
          const cutLen=k*(crit?1.18:heavy||down?.92:.72)*Math.sin(Math.min(1,q*1.6)*Math.PI*.5);
          if(weapon==='spear') {
            // 明教红缨长枪：直线穿刺枪芒 + 爆裂枪环！
            d(`M${-cutLen*.8} 0L${cutLen*.2} ${-cutLen*.2}L${cutLen*1.25} 0L${cutLen*.2} ${cutLen*.2}Z`,'#ffffff','#ff5924',2.4);
            o(0,0,cutLen*.22,cutLen*.56,null,'#ffd866',2.2*(1-q)+.4);
          } else if(weapon==='wudang' || crit) {
            // 锐利斜斩剑气裂口
            const tilt=(id%2?1:-1)*.52;
            at(0,0,tilt,()=>{
              d(`M${-cutLen} 0L0 ${-cutLen*.16}L${cutLen} 0L0 ${cutLen*.16}Z`,crit?'#fff59c':'#ffffff',crit?'#d9381e':color,2.2);
            });
          } else if(weapon==='shaolin' || weapon==='beggar') {
            // 棍棒重击冲击波纹 + 四向震刺
            const wR=cutLen*.62;
            o(0,0,wR,wR*.76,color+'30','#ffffff',2.6*(1-q));
            for(let j=0;j<4;j++) {
              const a4=j*Math.PI/2+.4;
              line(Math.cos(a4)*wR*.3,Math.sin(a4)*wR*.3,Math.cos(a4)*wR*1.25,Math.sin(a4)*wR*1.25,'#fff5c0',2.2*(1-q));
            }
          } else if(weapon==='tang') {
            // 飞镖穿刺十字针光
            line(-cutLen*.85,0,cutLen*.95,0,'#a9fff0',3*(1-q)+.6);
            line(-cutLen*.5,0,cutLen*.75,0,'#ffffff',1.4*(1-q)+.4);
          }
          ctx.scale(r,r);
          if(crit) {
            d('M-118 0L7-10L170 0L0 11Z','#fff4af','#ed572a',3.4);
            d('M-46-68L15-33L66-70L30-21L118-35L59-4L81 32L42 23L21 64L4 36L-68 81L-32 16L-82 3L-26-13Z','#ff7737',brown,3);
          } else if(!compact || down || heavy) {
            d('M-64-55L-18-34L0-82L16-34L79-49L31-7L96 25L27 25L41 72L1 39L-44 77L-32 21L-94 8L-34-14Z',color,brown,3.8);
          }
          d('M-45-30L-9-17L5-55L12-15L50-30L19 1L59 14L12 13L23 49L0 21L-29 48L-16 8L-53 2L-16-6Z','#ffffff',null);
        });
      }
      if(down && t<.8) {
        const px=x(a)+Math.cos(id*1.41)*k*(.32+.72*Math.sqrt(t));
        const py=y(a)-k*(.17+3*t*(.87-t)),rx=k*(.031+.06*Math.abs(Math.cos(t*13)));
        o(px,py,rx,k*.115,'#ffc32b',brown,1.5);
        line(px,py-k*.04,px,py+k*.04,'#fff0a2',2);
      }
    }
    function damageNumber(a,hit,t,id,groups) {
      const {down,crit,boss,light}=hit;
      const cx=x(a),cy=y(a),k=size*(boss ? 1.24 : light ? .76 : 1);
      if(groups && !boss) {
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
      bell(cx,cy+size*.12,size*(1.03+.72*t),true);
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
    function defense(target,source,result,t) {
      const cx=x(target),cy=y(target);
      at(cx,cy,Math.atan2(y(source)-cy,x(source)-cx),()=>{
        const r=size*.01*(.81+.39*Math.sqrt(t));
        ctx.scale(r,r);
        if(result==='parry') {
          d('M8-65Q97 0 8 65Q63 0 8-65Z','#8ffff1','#15494a',3);
          d('M25-54Q90-1 25 54Q76 0 25-54Z','#ffffef',null);
          for (const angle of [-.74,.74]) at(48,0,angle,()=>{
            d('M-51 0L0-5 68 0 0 5Z','#fffab4','#ae6a21',1.7);
          });
          star(48,0,23*(1-t),'#fff77e',t);
        } else if(result==='guard') {
          d('M15-52Q82-4 14 52Q61 1 15-52Z','#ffda4c','#99521a',2.8);
          d('M26-38Q64-2 25 37Q54-3 26-38Z','#fffde3',null);
          star(42,0,13*(1-t),'#ffffcb',t);
        } else if(result==='dodge') {
          ctx.translate(-38*t,0);
          d('M-42-17Q0-42 51-30Q0-34-42-17ZM-58-5Q-27-24 23-18Q-27-16-58-5ZM-18 15Q22-3 60 2Q25 3-18 15Z','#fcffdc','#599164',1.6);
        } else {
          if(result==='gate')ctx.scale(1.45,1.45);
          ctx.scale(1-t,1-t);
          d('M-30 0L0-8L6-31L14-8L34-1L14 6L0 24L-2 7Z','#ffe5a0','#ca3c1b',3.1);
        }
      });
    }
    // 六位首领共用蓄力准星，落招方向始终沿最后一次瞄准线。
    function siege(from,to,kind,t) {
      const cx=x(to),cy=y(to),dir=Math.atan2(cy-y(from),cx-x(from));
      const color=['#ff8234','#f5b948','#a9c8ff','#ff703e','#d49aff','#f13e32'][kind-5];
      const r=size*(.74+Math.sqrt(t)*.72);
      if(kind===6 || kind===8) {
        for(let j=-1;j<=1;j++)trail(from,to,color,j?3.6:8,j*size*(kind===8?1.27:.48),t);
      } else {
        trail(from,to,color,4,0,t);
      }
      if(kind===7) {
        o(cx,cy,r,r*.54,'#8ea6ec45','#53648e',4);
        o(cx,cy,r*.96,r*.51,null,'#f4ffff',2.5);
      } else if(kind===9) {
        slash(cx,cy,dir-.9,r,color,t);
        slash(cx,cy,dir+2.3,r,color,t);
      } else if(kind===10) {
        for(let j=0;j<3;j++)slash(cx,cy,dir+j*tau/3+t,r,color,t);
      } else {
        slash(cx,cy,dir-.52,r,color,t);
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
    function annotation(f,now,groups) {
      const [a,b,c,n]=f.args,t=(now-f.at)/f.life;
      ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2.9);
      switch(f.type) {
        case 'impact': damageNumber(a,b,t,f.id,groups);break;
        case 'reward':
          text(b+' 连斩 · +'+c+' 两',x(a),y(a)-size*(still.matches?1:1.35+t*.55),'#ffe08a',size*.27);
          break;
        case 'text': {
          const rise=n==='parry' ? Math.max(19,size*.54) : 0;
          text(b,x(a)+(f.id%3-1)*size*.24,y(a)-rise-size*(.78+(still.matches?0:t*.89)),c,size*.26);
          break;
        }
        case 'synergy':
          text('✦ '+b,x(a),y(a)-size*(1.15+(still.matches?0:t*.78)),c,size*.31,'#3a1d14');
          break;
        case 'cleave':
          if(c>=3 || n)text(n?n+' ×'+c:c+' 连破',x(a),y(a)-size*(1.46+t*.48),n?b:'#ffde51',size*.32);
          break;
      }
      ctx.restore();
    }
    function effect(f,now,groups) {
      const [a,b,c,n]=f.args,t=Math.min(1,Math.max(0,(now-f.at)/f.life));
      ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2.9);
      switch(f.type) {
        case 'defense': defense(a,b,n,t);break;
        case 'siege': siege(a,b,c,t);break;
        case 'chiefStrike':
          for(const area of a) {
            danger(area,'#ff7843',(1-t)*.62,true);
            const drawn=world(()=>arts.chief(area,c,t));
            if (!drawn) siege(area.from||area.to,area.to,b,t);
          }
          break;
        case 'relight':
          for(let j=-1;j<=1;j++) {
            const px=x(a)+size*j*.33,py=y(a)-size*(.25+t*.87-j*j*.24);
            glow(px,py,size*.28,size*.61,b,.53);
            star(px,py,size*.136,b,t);
          }
          break;
        case 'duo':
          n.forEach((origin,j)=>{
            const color=CM.duos[a].color,bend=(j?-.77:.44)*size;
            trail(origin,b,color,6,bend,t);
            const v=Math.min(1,t*2.7),px=x(origin)*(1-v)+x(b)*v;
            const py=y(origin)*(1-v)+y(b)*v+2*v*(1-v)*bend;
            glow(px,py,size*.45,size*.45,color,.93);
            if(v<1)star(px,py,size*.12,'#fffde0',t*4);
            star(x(origin),y(origin)-size*.65,size*.26*(1-t),color,j+t*3);
          });
          break;
        case 'flare': flare(a,b,c,f.args[4],t);break;
        case 'toll': toll(a,b,t);break;
        case 'frost': frost(a,b,c,n,t);break;
        case 'fortShot': {
          // 城头床弩穿甲重矢 / 霹雳火箭
          const ax=x(a), ay=y(a)-size*.35, bx=x(b), by=y(b)-size*.25;
          const ang=Math.atan2(by-ay,bx-ax), v=Math.min(1,t*2.4);
          const px=ax+(bx-ax)*v, py=ay+(by-ay)*v;
          const col=c>=3?'#ff7b2a':c===2?'#ffe066':'#9cf5ff';
          line(ax+(bx-ax)*Math.max(0,v-.35),ay+(by-ay)*Math.max(0,v-.35),px,py,col,size*(c>=3?.09:.065));
          line(ax+(bx-ax)*Math.max(0,v-.22),ay+(by-ay)*Math.max(0,v-.22),px,py,'#fffef0',size*.026);
          at(px,py,ang,()=>{
            const k=size*.0085; ctx.scale(k,k);
            d('M-18-4L8-3L22 0L8 3L-18 4Z',col,brown,3);
          });
          break;
        }
        case 'synergy':
          world(()=>{
            const r=(6+16*(1-(1-t)**3));
            o(a.x,a.y,r,r,c+'28',c,1.1*(1-t));
            o(a.x,a.y,r*.65,r*.65,null,'#ffffff',.7*(1-t));
          });
          break;
        case 'venom':
          wave(a,b,t,'#b96ae0');
          world(()=>{
            const rad=b*(.25+.75*Math.sqrt(t));
            for(let i=0;i<8;i++) {
              const angle=i*tau/8+f.id, r=Math.max(1.2,b*.12*(1-t));
              o(a.x+Math.cos(angle)*rad,a.y+Math.sin(angle)*rad-t*5,r,r,'#e798ff','#733f99',.45);
            }
          });
          break;
        case 'thunder':
          at(x(a),y(a),0,()=>{
            const k=size*.013*(1-t*.45);
            ctx.scale(k,k);
            d('M13-192L-35-71L-9-76L-22-29L-3-37L0 0L28-67L7-59L41-108L11-101Z','#fffbba','#6050ae',5);
            d('M5-128L-18-84L6-91L-5-51L14-95L-8-88Z','#fff',null);
          });
          break;
        case 'impact': impact(a,b,t,f.id,groups && !b.boss);break;
        case 'launch': launchFx(a,b,c,n,t);break;
        case 'slashMulti': slashMultiFx(a,b,c,n,f.args[4]||0,f.args[5]||22,t);break;
        case 'strike': strike(a,b,c,t);break;
        case 'form': world(()=>arts.form(a,b,c,t));break;
        case 'line': trail(a,b,c,n,0,t);break;
        case 'swords':
          for(let i=0;i<n;i++)trail(a,b,c,n===1?9:4,(i-(n-1)*.5)*size*.7,t);
          break;
        case 'dash':
          for(let j=0;j<4;j++) {
            const p=.17+j*.19;
            ctx.globalAlpha=(1-t)*(.12+.09*j);
            at(x(a)+(x(b)-x(a))*p,y(a)+(y(b)-y(a))*p,0,()=>{
              ctx.scale((b.x<a.x?-1:1)*size*.01,size*.01);
              actors.hero(c,.22+j*.056+t*.13,0,false,0,'dash');
            });
          }
          break;
        case 'ring': wave(a,c,t,b);break;
        case 'cleave':
          slash(x(a),y(a),.44,size*(1.18+t),b,t);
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
    function draw(run,clock,fraction,preview) {
      if (!size) return;
      const s=run.s, now=run.time+fraction, motion=still.matches?0:now;
      const threat=run.canParry() && run.incomingStrike();
      ctx.clearRect(0,0,w,h);
      const dt=Math.min(.1,Math.max(0,clock-last));
      last=clock;
      shake=Math.max(0,shake-dt*48);
      shakeX*=Math.max(0,1-dt*26);
      shakeY*=Math.max(0,1-dt*26);
      ctx.save();
      if ((shake || Math.abs(shakeX)>.1 || Math.abs(shakeY)>.1) && !still.matches) {
        ctx.translate(shakeX+Math.cos(clock*178)*shake,shakeY+Math.sin(clock*149)*shake*.55);
      }
      effects=effects.filter(f=>now<f.at+f.life &&
        (!still.matches || f.type==='impact' || f.type==='text' || f.type==='reward'));
      gatherLights(now);
      scenery(motion,pass,s.oil);
      breeze(motion);
      harbor(s,now,motion);
      floorLight();
      // 绘制已建造的三大城关工事及其范围光环（未建时不干扰画面）
      if (s.forts) {
        const bLv=s.forts.barricade||0, aLv=s.forts.ballista||0, cLv=s.forts.censer||0;
        if (bLv>0) {
          const def=CM.fortDefs[0], r=def.radius[bLv-1], fx=x(def), fy=y(def);
          world(()=>{
            o(def.x,def.y,r,r,bLv>=2?'#ff6d291a':'#b5824b18',bLv>=2?'#ff9c47aa':'#d9aa6f99',.75);
          });
          at(fx,fy,0,()=>{
            const k=size*.011; ctx.scale(k,k);
            o(0,4,44,12,'#5d352255');
            // 交叉拒马原木与铁刺/火盆
            for (const dx of [-24,0,24]) {
              line(dx-10,6,dx+10,-28,brown,9); line(dx-10,6,dx+10,-28,'#a3683f',4.5);
              line(dx+10,6,dx-10,-28,brown,9); line(dx+10,6,dx-10,-28,'#c68550',4.5);
              if (bLv>=2) d(`M${dx-3}-30L${dx}-42L${dx+3}-30Z`,bLv>=3?'#ffcb47':'#dce7ed',brown,2.4);
            }
            line(-34,-12,34,-12,brown,8); line(-34,-12,34,-12,'#8b5634',4);
            if (bLv>=2) {
              for (const dx of [-14,14]) {
                const fl=.7+.18*Math.sin(motion*12+dx);
                at(dx,-26,0,()=>{ ctx.scale(fl*2.4,fl*2.4); arts.flame(0,0,1,0); });
              }
            }
          });
          text('拒马 '+bLv+'阶',fx,fy+size*.28,'#ffdf9b',size*.17);
        }
        if (aLv>0) {
          const def=CM.fortDefs[1], fx=x(def), fy=y(def);
          at(fx,fy,0,()=>{
            const k=size*.011; ctx.scale(k,k);
            o(0,4,34,10,'#5d352255');
            // 高台木架 + 重型床弩弓臂
            d('M-26 6L-20-20H20L26 6Z','#9c6642',brown,4);
            d('M-16-20V-32H16V-20Z','#6f4733',brown,3.5);
            d('M-8-38Q24-44 26-28Q24-12-8-18',null,aLv>=3?'#ffaa38':aLv===2?'#ffe07a':'#d99d59',6);
            line(-18,-28,36,-28,brown,6);
            line(-12,-28,32,-28,aLv>=3?'#ff6e2b':'#eef6f8',3);
            d('M26-34L42-28L26-22Z',aLv>=3?'#ffcb47':'#d9f0f4',brown,2.6);
          });
          text('床弩 '+aLv+'阶',fx,fy+size*.28,'#c8f7ff',size*.17);
        }
        if (cLv>0) {
          const def=CM.fortDefs[2], r=def.radius[cLv-1], fx=x(def), fy=y(def);
          world(()=>{
            o(def.x,def.y,r,r,'#ffce5216','#ffe27caa',.7);
            const pulseR=r*((motion*.45)%1);
            o(def.x,def.y,pulseR,pulseR,null,'#fff2a655',.55);
          });
          at(fx,fy,0,()=>{
            const k=size*.011; ctx.scale(k,k);
            o(0,4,34,10,'#5d352255');
            d('M-24 6L-18-12H18L24 6Z','#8c5236',brown,4);
            // 香炉/战鼓台本体
            o(0,-24,20,17,cLv>=2?'#e05533':'#55948c',brown,4);
            o(0,-24,13,11,cLv>=2?'#ffdb73':'#8cd6c7',brown,2.6);
            if (cLv>=3) star(0,-24,9,'#fff9c2',motion*2);
            glow(0,-34,26,20,'#ffcf48',.42+.15*Math.sin(motion*6));
          });
          text('鼓台 '+cLv+'阶',fx,fy+size*.28,'#ffe990',size*.17);
        }
      }
      if ((s.lampLevel||0)>0) {
        world(()=>o(0,0,24,24,'#ffaa3016','#ffcf5977',.65));
      }
      if(s.zones.length)world(()=>{
        for(const z of s.zones) arts.zone(z,still.matches ? z.start+(z.step-.5)*z.gap : now/CM.STEP);
      });
      for(const e of s.enemies)if(e.hp>0 && e.prop==='flag') {
        danger({to:e,radius:CM.FLAG_RADIUS},'#ffb638',.19,true);
      }
      for(const fire of s.fires) {
        danger(fire,'#e95a2d',.42,true);
        for(let j=0;j<4;j++) {
          const a=j*tau/4+fire.end, px=fire.to.x+Math.cos(a)*fire.radius*.67,py=fire.to.y+Math.sin(a)*fire.radius*.67;
          glow(x({x:px}),y({y:py}),size*.29,size*.38,'#ff9635',.75+.17*Math.sin(motion*8+j));
        }
      }
      for(const e of s.enemies)if(e.hp>0 && e.intent) {
        for (const area of e.intent.areas) chiefDanger(area,e===threat,.4+.075*Math.sin(motion*6),e.intent.chain?.switched);
      }
      for(const lamp of s.lamps) {
        const lx=x(lamp),ly=y(lamp)+Math.sin(motion*3)*3,r=size*.17;
        glow(lx,ly,r*4,r*4,'#ffc22f',.72);
        glow(lx,ly+r*1.4,r*3,r*.91,'#ffdb70',.63);
        o(lx,ly+r*1.4,r*1.55,r*.44,'#c9851f80','#ffe69e');
        o(lx,ly,r,r*1.18,'#f05a33',brown,2);o(lx,ly,r*.56,r,'#ffbb1e');
        star(lx,ly,r*.7,paper);
        text('河灯',lx,ly-r*1.58,'#fff3ab',size*.2);
      }
      if (s.bossAt-now<=8 && s.bossAt<CM.ROUND_TICKS*CM.STEP) {
        const yy=Y(s.bossY)*h/900;
        const g=ctx.createLinearGradient(w*.76,0,w,0);
        g.addColorStop(0,'#e04a1800');g.addColorStop(1,'#db4023a6');
        ctx.fillStyle=g;ctx.fillRect(.76*w,yy-size*.54,.24*w,size*1.08);
        for(let i=0;i<3;i++)text('❮',w*(.975-i*.027)-Math.sin(motion*6)*4,yy+size*.14,'#ffd38f',size*.45);
      }
      const units=[],tags=[];
      function place(u,ally) {
        if(u.hp<=0)return;
        const walk=stepPosition(u,s.tick,now,now-run.time);
        const n=size*(ally ? 1 : u.boss ? 1.36 : u.elite ? .87 : u.light ? .61 : .74);
        shadow(walk.px,walk.py,n);
        const foot=Math.floor(walk.travel*(ally ? .29 : .41)/Math.PI);
        if(walk.step && foot!==walk.foot && walk.foot!==undefined) {
          const heavy=ally || u.boss || u.kind===1;
          if(heavy || (foot+u.id)%4===0) {
            spray(now,u,'dust',null,heavy?2:1,Math.atan2(-walk.dy,-walk.dx),heavy ? .47 : .31,false,0);
          }
        }
        walk.foot=foot;
        units.push({u,ally,walk,n});
      }
      for(const e of s.enemies)place(e,false);
      for(const a of s.team)place(a,true);
      units.sort((a,b)=>a.u.y-b.u.y);
      paintParticles(now,true);
      for(const item of units)unit(run,item,now,motion,tags,threat);
      if(!still.matches && (s.shots.length || s.zones.length))world(()=>{
        for(const p of s.shots) arts.shot(p,(now/CM.STEP-p.start)/(p.end-p.start));
        for(const z of s.zones) if(z.id==='wheel') arts.wheel(z,now/CM.STEP);
      });
      let impacts=0;
      for (const f of effects) {
        if(now<f.at)continue;
        if(f.type==='impact')impacts++;
        else if(f.type!=='text' && f.type!=='reward')effect(f,now);
      }
      // 密集战斗按落点合计飘字，保留逐人的击飞、首领伤害和最后绘制的危险提示。
      const groups=impacts>16 ? new Map() : null;
      if(!still.matches)for(const f of effects)if(f.type==='impact')effect(f,now,groups);
      paintParticles(now,false);
      if (preview?.destination) dashPreview(run.h,preview.destination);
      else if (preview) world(()=>arts.aim(run.h,preview.skill,preview.areas));
      for (const f of effects)if(f.type==='impact')annotation(f,now,groups);
      if(groups)totals(groups);
      for (const f of effects)if(f.type==='text'||f.type==='reward'||f.type==='cleave'||f.type==='synergy')annotation(f,now);
      nameplates(tags);
      for (const e of s.enemies)if(e.hp>0 && e.cast && e.intent)warning(e,now,e===threat);
      ctx.restore();
      if(s.oil>0 && s.oil<MAX_OIL*.22) {
        const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.32,w/2,h/2,Math.max(w,h)*.66);
        g.addColorStop(0,'#ff3a1a00');g.addColorStop(1,'#ff3a1a');
        ctx.globalAlpha=.2+.07*Math.sin(motion*4);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
      }
    }
    const life={ impact:.58, text:.72, reward:.88, burst:.46, strike:.27, launch:.2, slashMulti:.34, ring:.4, cleave:.44, dash:.26, form:.42,
      line:.17, swords:.23, duo:.35, flare:.4, venom:.34, frost:.58, toll:.6, thunder:.32,
      defense:.24, siege:.39, chiefStrike:.42, relight:.52, synergy:.78, fortShot:.26 };
    const priority={ line:0, ring:0, swords:0, launch:1, strike:1, venom:1, burst:1, defense:1, slashMulti:2, text:2, impact:2 };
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
          if(hit.down) { previous.at=at; scatter(previous); }
          return;
        }
      }
      if(type==='cleave') {
        const sweep=effects.find(f=>f.type==='cleave' && f.at===at);
        if(sweep) {
          if(args[2]>sweep.args[2]) {
            sweep.args=args;
            sweep.light.p=args[0];sweep.light.color=args[1];
          }
          return;
        }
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
      const f={at,type,args,life:type==='form' ? arts.duration[args[0]] : life[type],id:serial++,rank};
      effects.push(f);
      scatter(f);
    }
    function point(evt) {
      const rect=canvas.getBoundingClientRect();
      const px=rotated?(evt.clientY-rect.top)/rect.height:(evt.clientX-rect.left)/rect.width;
      const py=rotated?(rect.right-evt.clientX)/rect.width:(evt.clientY-rect.top)/rect.height;
      return { x:(px*1600-278)*field.right/1322, y:(py*900-492)/6.15 };
    }
    return { draw,lobby,add,point,resize,
      shake(v,dx=0,dy=0){
        if(still.matches) return;
        shake=Math.max(shake,v);
        if(dx||dy) { shakeX=dx*v*1.15; shakeY=dy*v*.7; }
      },
      clear(){ effects=[];particles.length=spares.length=lights.length=0;shake=shakeX=shakeY=0; }
    };
  }
  CM.createScene=createScene;
})();
