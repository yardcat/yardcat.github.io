(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, foes, Run, STEP, MAX_OIL, duos, books } = CM;
  const $=id=>document.getElementById(id);
  const scene=CM.createScene($('terrain'),$('arena'));
  const icon=CM.icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const face=CM.face=hero=>`<span class="face" aria-hidden="true" style="background-image:url(${CM.portrait(hero)})"></span>`;
  const button=(op,title,cls='',key='')=>`<button data-do="${op}" class="${cls}" data-key="${key}">${title}</button>`;
  const round=(op,symbol,title)=>`<button data-do="${op}" class="round" title="${title}" aria-label="${title}">${icon(symbol)}</button>`;
  const seconds=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
  const label=(id,v)=>{ if($(id).textContent!==String(v)) $(id).textContent=v; };
  const fill=(node,n)=>{node.style.width=Math.max(0,Math.min(100,n*100))+'%';};
  const storage='changming:3:', runKey='run:4.3';
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  const position=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
  const school=id=>heroes.find(h=>h.id===id);
  const openings=heroes.map(CM.defaultPlan);
  const directions=['清群','斩将','守关','手动'];
  function read(key) {try{return JSON.parse(localStorage.getItem(storage+key));}catch{return null;} }
  function write(key,value) {
    try { if(value===null)localStorage.removeItem(storage+key); else localStorage.setItem(storage+key,JSON.stringify(value)); return true; }
    catch {return false;}
  }
  function restore() {
    try {
      const s=read(runKey);
      if (!s || !s.oil || !Number.isInteger(s.tick) || !Number.isFinite(s.bossY) || !s.team[s.active] || s.team.length>4) return null;
      if (!natural(s.level) || !s.level || !natural(s.active) || new Set(s.team.map(h=>h.index)).size!==s.team.length) return null;
      if (s.books.length!==books.length || !s.books.every(natural) || s.triggers.length!==duos.length || !s.triggers.every(natural)) return null;
      const validCargo=c=>typeof c.rerolled==='boolean' && c.options.length===3 &&
        c.options.every((id,j)=>natural(id)&&Math.floor(id/2)===j);
      if (!natural(s.bosses) || !natural(s.docked) || s.docked+s.voyages.length!==s.bosses ||
        !s.voyages.every((c,i)=>validCargo(c)&&c.no===s.docked+i+1&&Number.isFinite(c.start)) ||
        !s.cargo.every((c,i)=>validCargo(c)&&c.no===s.docked-s.cargo.length+i+1)) return null;
      if (s.cargo.length+s.books.reduce((sum,n)=>sum+n,0)!==s.docked) return null;
      if (s.links.length!==duos.length || !s.links.every(v=>natural(v.damage)&&natural(v.kills)&&v.absorbed>=0&&Number.isFinite(v.absorbed)))return null;
      const area=a=>position(a.to)&&(!a.from||position(a.from))&&a.radius>0&&Number.isFinite(a.radius);
      if(!s.fires.every(f=>area(f)&&natural(f.owner)&&Number.isFinite(f.end)&&Number.isFinite(f.next)))return null;
      if (!Number.isFinite(s.linkAt) || (s.link===-1 ? duos.some(d=>CM.hasPair(s.team,d)) :
        !natural(s.link)||!duos[s.link]||!CM.hasPair(s.team,duos[s.link]))) return null;
      const f=s.fire;
      if (f!==null && (duos[s.link]?.id!=='fire'||!position(f.origin)||!natural(f.at)||!natural(f.target)||!natural(f.jumps)||
        !natural(f.kills)||typeof f.focused!=='boolean'||!f.seen.every(natural))) return null;
      for(const h of s.team) {
        if(![h.damage,h.kills,h.healing,h.taken,h.blocked,h.interrupts].every(v=>Number.isFinite(v)&&v>=0))return null;
        if(!natural(h.plan)||!CM.plans[h.plan]||!Number.isFinite(h.bell)||!Number.isFinite(h.bellUntil)||!Number.isFinite(h.shield)||!position(h)) return null;
        if(!Number.isInteger(h.index) || !heroes[h.index] || !Array.isArray(h.learned) || h.learned.length>Math.min(CM.limit,s.level+1) || h.learned.some(n=>!Number.isInteger(n)||n<1||n>30) || !CM.connected(heroes[h.index],h.learned)) return null;
      }
      if(!s.enemies.every(e=>natural(e.kind)&&foes[e.kind]&&natural(e.id)&&position(e)&&(!e.poison||s.team.some(h=>h.index===e.poisonBy))) || !Array.isArray(s.lamps))return null;
      if(!s.enemies.every(e=>!e.cast || (e.boss&&Number.isFinite(e.cast)&&Number.isFinite(e.intent.start)&&e.cast>e.intent.start&&
        e.intent.areas.length>0&&e.intent.areas.every(area)&&Number.isFinite(e.intent.power)&&(!e.intent.land||position(e.intent.land)))))return null;
      return s;
    } catch{return null;}
  }
  let saved=restore(), best=Number(read('best'))||0, selected=0;
  let run=null, overlay='', speed=1, frame=0, previous=0, delta=0, sound=read('sound')!==false, freeze=0;
  let noticeId, flashId, failed=false, gameFull=false, checkpoint=false, shake=read('shake')!==false;
  let slowBoss=read('slowBoss')!==false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let lastImpact=-1;
  const roles=['太极 · 剑阵','伏魔 · 护阵','淬毒 · 暗器','绵掌 · 疗伤','降龙 · 棒法','圣火 · 连斩'];

  /* ---------- 声音：内置合成，不依赖音频文件 ---------- */
  let ac=null, master=null, noiseBuffer=null, ambientTimer=0, stopAmbient=()=>{};
  const lastSound={};
  function gate(key,gap=.05) {
    const t=performance.now()/1000;
    if((lastSound[key]||-9)+gap>t) return false;
    lastSound[key]=t; return true;
  }
  function audioOn() {
    if(!sound||!window.AudioContext&&!window.webkitAudioContext) return null;
    try {
      ac ||= new (window.AudioContext||window.webkitAudioContext)();
      if(ac.state==='suspended') ac.resume().catch(()=>{});
      if(!master) { master=ac.createGain(); master.gain.value=.75; master.connect(ac.destination); }
      return ac;
    } catch { return null; }
  }
  function noiseData(c) {
    if(!noiseBuffer||noiseBuffer.sampleRate!==c.sampleRate) {
      noiseBuffer=c.createBuffer(1,Math.floor(c.sampleRate*1.2),c.sampleRate);
      const data=noiseBuffer.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    return noiseBuffer;
  }
  function tone(freq,dur=.12,opt={}) {
    const c=audioOn(); if(!c) return;
    const {type='triangle',vol=.07,to,delay=0,bus=master}=opt;
    const t=c.currentTime+delay, osc=c.createOscillator(), gain=c.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,t);
    if(to) osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    gain.gain.setValueAtTime(vol,t); gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
    osc.connect(gain).connect(bus); osc.start(t); osc.stop(t+dur+.03);
  }
  function noise(dur=.15,opt={}) {
    const c=audioOn(); if(!c) return;
    const {vol=.06,freq=1200,to,q=.8,delay=0}=opt;
    const t=c.currentTime+delay, src=c.createBufferSource(), filt=c.createBiquadFilter(), gain=c.createGain();
    src.buffer=noiseData(c); src.loop=true;
    filt.type='bandpass'; filt.Q.value=q; filt.frequency.setValueAtTime(freq,t);
    if(to) filt.frequency.exponentialRampToValueAtTime(Math.max(40,to),t+dur);
    gain.gain.setValueAtTime(vol,t); gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
    src.connect(filt).connect(gain).connect(master); src.start(t); src.stop(t+dur+.03);
  }
  function play(tag,a) {
    switch(tag) {
      case 'click': tone(600,.06,{vol:.04,to:420}); break;
      case 'pick': tone(540,.08,{vol:.05,to:760}); break;
      case 'open': tone(420,.1,{vol:.04,to:640}); break;
      case 'attack': {
        if(!gate('atk',.045)) break;
        if(a==='shaolin') { noise(.18,{vol:.07,freq:420,q:.5,to:160}); tone(130,.16,{vol:.07,to:55}); }
        else if(a==='wudang') { noise(.16,{vol:.05,freq:2600,q:1.6,to:900}); tone(980,.12,{vol:.03,type:'sine',to:1500}); }
        else if(a==='tang') { noise(.08,{vol:.04,freq:3600,q:2}); tone(1500,.07,{vol:.025,type:'sine',to:900}); }
        else if(a==='emei') { tone(660,.16,{vol:.04,type:'sine',to:880}); noise(.12,{vol:.025,freq:3000,q:2}); }
        else if(a==='beggar') { noise(.14,{vol:.06,freq:700,q:.8,to:250}); tone(220,.12,{vol:.05,to:120}); }
        else { noise(.18,{vol:.06,freq:900,q:.7,to:300}); tone(340,.14,{vol:.05,to:130}); }
        break;
      }
      case 'ult': {
        tone(196,.5,{vol:.09,type:'sawtooth',to:588});
        tone(294,.6,{vol:.06,type:'triangle',to:880,delay:.05});
        noise(.6,{vol:.08,freq:500,to:3200,q:.4});
        break;
      }
      case 'dash': noise(.22,{vol:.06,freq:900,to:2600,q:1.1}); break;
      case 'impact': if(gate(a.crit||a.boss?'heavy':'impact',a.crit||a.boss ? .085 : .07)) {
        const heavy=a.crit || a.boss;
        noise(.065,{vol:heavy ? .135 : .048,freq:1850,to:190,q:.65});
        tone(heavy?152:220,heavy ? .13 : .08,{vol:heavy ? .15 : .045,to:55});
      } break;
      case 'flare': if(gate('flare',.03)) {
        noise(.19,{vol:.115,freq:480,to:2300,q:.5});
        tone(95+a*22,.19,{vol:.12,to:46});
        tone(330*1.26**a,.14,{vol:.07,to:540*1.26**a,delay:.018});
      } break;
      case 'venom': if(gate('venom',.085)) {
        tone(315,.12,{vol:.07,to:85,type:'sine'}); noise(.11,{vol:.06,freq:1700,to:420});
      } break;
      case 'toll':
        [164,329,493,831].forEach((f,i)=>tone(f,.92-i*.12,{vol:.11/(i+1),type:'sine'}));
        noise(.21,{vol:.09,freq:480,to:100}); break;
      case 'frost':
        noise(.32,{vol:.1,freq:530,to:5200,q:1.2});
        [1175,1760,2349].forEach((f,i)=>tone(f,.33,{vol:.042,delay:.04*i,type:'sine'})); break;
      case 'thunder': noise(.3,{vol:.13,freq:4500,to:140}); tone(125,.24,{vol:.1,to:41}); break;
      case 'interrupt':
        noise(.18,{vol:.11,freq:3900,to:620});
        tone(1010,.2,{vol:.095,to:190});tone(150,.21,{vol:.14,to:53});break;
      case 'cleave': if(gate('cleave',.18)) {
        noise(.17,{vol:.11,freq:420,to:3600});
        tone(108,.17,{vol:.115,to:42});
        for(let i=0;i<Math.min(4,a);i++) tone(810+i*185,.1,{vol:.035,delay:.025+i*.032});
      } break;
      case 'kill': if(a || gate('kill',.08)) {
        noise(.1,{vol:.05,freq:1400,to:500,q:.8}); tone(320,.08,{vol:.03,to:160});
        if(a) { noise(.55,{vol:.11,freq:260,to:60,q:.5}); tone(72,.6,{vol:.1,to:36}); }
      } break;
      case 'hurt': if(gate('hurt',.12)) tone(150,.12,{vol:.05,type:'square',to:70}); break;
      case 'dodge': if(gate('dodge',.15)) tone(880,.1,{vol:.035,type:'sine',to:1320}); break;
      case 'gate': if(gate('gate',.25)) tone(110,.25,{vol:.07,type:'sawtooth',to:55}); break;
      case 'lamp': [660,880,1100].forEach((f,i)=>tone(f,.25,{vol:.05,type:'sine',delay:i*.07})); break;
      case 'combo': if(gate('combo',.16)) [780,990,1320].forEach((f,i)=>tone(f,.12,{vol:.04,type:'triangle',delay:i*.05})); break;
      case 'level': if(gate('level',.22)) [523,659,784,1047].forEach((f,i)=>tone(f,.24,{vol:.05,type:'triangle',delay:i*.08})); break;
      case 'warn': tone(110,.9,{vol:.07,type:'sawtooth',to:82}); tone(165,.9,{vol:.04,type:'triangle',to:123,delay:.1}); break;
      case 'boss': tone(82,1.1,{vol:.09,type:'sawtooth',to:55}); noise(.8,{vol:.05,freq:180,q:.5}); break;
      case 'heal': tone(660,.28,{vol:.035,type:'sine',to:990}); break;
      case 'hurtHero': if(gate('hurtHero',.2)) tone(220,.18,{vol:.04,type:'triangle',to:120}); break;
    }
  }
  CM.play=play;
  function ambientStart() {
    if(ambientTimer) return;
    const c=audioOn(); if(!c) return;
    const bus=c.createGain(); bus.gain.value=.6; bus.connect(master);
    const wind=c.createBufferSource(); wind.buffer=noiseData(c); wind.loop=true;
    const wf=c.createBiquadFilter(); wf.type='bandpass'; wf.frequency.value=320; wf.Q.value=.5;
    const wg=c.createGain(); wg.gain.value=.05;
    wind.connect(wf).connect(wg).connect(bus); wind.start();
    const lfo=c.createOscillator(), lg=c.createGain(); lfo.frequency.value=.09; lg.gain.value=110;
    lfo.connect(lg).connect(wf.frequency); lfo.start();
    const drone=c.createOscillator(), dg=c.createGain();
    drone.type='sine'; drone.frequency.value=110; dg.gain.value=.018; drone.connect(dg).connect(bus); drone.start();
    const scale=[293.66,329.63,392,440,523.25,587.33,659.25];
    ambientTimer=setInterval(()=>{
      if(!sound||!c||c.state!=='running') return;
      if(Math.random()<.45) return;
      const f=scale[Math.floor(Math.random()*scale.length)]*(Math.random()<.2?.5:1);
      tone(f,1.6,{vol:.022,type:'triangle',bus});
      if(Math.random()<.35) tone(f*1.5,1.1,{vol:.012,type:'sine',bus,delay:.18});
    },700);
    stopAmbient=()=>{
      clearInterval(ambientTimer); ambientTimer=0;
      [wind,lfo,drone].forEach(n=>{ try{n.stop();}catch{} });
      try{bus.disconnect();}catch{}
    };
  }
  function ambientStop() { stopAmbient(); stopAmbient=()=>{}; }

  function notice(msg) {
    clearTimeout(noticeId); label('notice',msg); $('notice').hidden=false;
    noticeId=setTimeout(()=>$('notice').hidden=true,2400);
  }
  function hitStop(duration,power) {
    if(reduced.matches) return;
    const now=performance.now()/1000;
    if(now-lastImpact<.14 && !freeze && power<6) return;
    lastImpact=now;
    freeze=Math.max(freeze,duration);
    if(shake)scene.shake(power);
  }
  function emit(type,...args) {
    switch(type) {
      case 'message': return notice(args[0]);
      case 'level': {
        play('level');
        const manual=run.s.team.some(h=>h.plan===CM.manual);
        return notice('修为 '+args[0]+' 级 · '+(args[0]>=CM.limit?'气血与威力提升':manual?'悟性 +1 · 星图可分配':'已按流派修行'));
      }
      case 'boat':
        checkpoint=true;
        play('lamp');
        return notice('渡船靠岸 · 点下方船灯选秘籍，可暂存');
      case 'sail':
        checkpoint=true;
        return notice('第 '+args[0]+' 艘渡船驶向雁回关');
      case 'charge':
        if(gate('charge',.8))play('warn');
        return;
      case 'duo': {
        const [index,,count]=args, duo=duos[index];
        const flash=$('duo-flash');
        if(count===1) {
          clearTimeout(flashId);
          flash.innerHTML=duo.pair.map(id=>face(school(id))).join('')+'<b>'+duo.name+'</b>';
          flash.style.setProperty('--link',duo.color);
          flash.hidden=false;
          flashId=setTimeout(()=>flash.hidden=true,1800);
        }
        if(!reduced.matches)$('codex').animate([{filter:'brightness(1.5)',transform:'scale(1.09)'},{filter:'none',transform:'none'}],{duration:310});
        break;
      }
      case 'flare': play(type,args[3]); if(!args[3])hitStop(.048,4); break;
      case 'toll': case 'frost': case 'thunder': play(type);hitStop(.055,5);break;
      case 'venom': play(type);break;
      case 'interrupt':
        play(type); hitStop(.075,6);
        scene.add(run.time,'burst',args[0],'#ffe875');
        return scene.add(run.time,'text',args[0],args[1]?'破招 · 真气 +'+args[1]:'破招','#ffe875');
      case 'warning': play('warn'); return;
      case 'special':
        play('ult'); hitStop(.075,6);
        scene.add(run.time,'ultimate',args[1],args[2]);
        return notice(run.hero.name+' · '+args[0]);
      case 'impact': {
        const hit=args[1];
        play('impact',hit);
        if(hit.down && hit.boss)hitStop(.09,7);
        else if(hit.down && hit.elite)hitStop(.048,4);
        else if(hit.crit)hitStop(.035,3);
        return scene.add(run.time,type,...args);
      }
      case 'cleave':
        hitStop(args[2]>=5 ? .06 : .036,args[2]>=5?5:3); play('cleave',args[2]);
        return scene.add(run.time,type,...args);
      case 'light': play('lamp'); return;
      case 'step': return;
      case 'sfx': return play(args[0],args[1]);
    }
    scene.add(run.time,type,...args);
  }
  function save() {
    if(!run?.s.oil) return;
    checkpoint=false;
    saved=run.s;
    if(!write(runKey,saved)&&!failed) {failed=true; notice('浏览器未开放存档，本次进度仅在当前页面保留。');}
  }
  function controls() {
    const full=!!document.fullscreenElement;
    $('controls').innerHTML=(run?button('speed',speed+'×','round'):'')+
      round('help','book','守关手册')+round('sound',sound?'sound':'mute',sound?'关闭音效':'打开音效')+
      (document.fullscreenEnabled?round('full',full?'back':'full',full?'退出全屏':'全屏'):'')+
      (run?round('pause','stop','暂停与存档'):'');
  }
  async function fullscreen(auto=false) {
    try {
      if(document.fullscreenElement) { if(!auto)await document.exitFullscreen(); return; }
      if(!document.fullscreenEnabled)return;
      await document.documentElement.requestFullscreen({navigationUI:'hide'});
      gameFull=auto;
      if(screen.orientation?.lock) screen.orientation.lock('landscape').catch(()=>{});
    } catch {if(!auto) notice('浏览器未允许系统全屏。');}
  }
  document.addEventListener('fullscreenchange',()=>{ if(!document.fullscreenElement)gameFull=false; controls(); });
  function panel(name) {
    overlay=name; $('overlay').hidden=!name; $('overlay').replaceChildren(); $('notice').hidden=true;
    for(const el of [$('home'),$('controls'),$('hud')]) el.inert=!!name;
    previous=performance.now();
  }
  function show(name,title,html,wide=false,locked=false) {
    panel(name);
    $('overlay').innerHTML=`<article class="paper ${wide?'wide':''}"><header class="row spread"><h2 id="panel-title">${title}</h2>${locked?'':round('close','close','返回')}</header>${html}</article>`;
    $('overlay').querySelector('button')?.focus({preventScroll:true});
  }
  function home() {
    cancelAnimationFrame(frame); panel(''); run=null;
    if(gameFull && document.fullscreenElement) fullscreen();
    $('stage').className='preview'; $('home').hidden=false; $('hud').hidden=true;
    scene.resize();
    const entered=performance.now();
    function preview(now) {
      if(run)return;
      if(!overlay)scene.lobby(selected,now/1000,(now-entered)/1000);
      frame=requestAnimationFrame(preview);
    }
    frame=requestAnimationFrame(preview);
    const h=heroes[selected];
    $('selected').innerHTML=`<em>${h.school}</em> ${h.name} <small>${roles[selected]}</small>`;
    label('description',h.art);
    $('roster').innerHTML=heroes.map((hero,i)=>`<button data-do="pick" data-key="${i}" aria-pressed="${selected===i}" title="${hero.name} · ${roles[i]}">${face(hero)}<span>${hero.school}</span></button>`).join('');
    $('actions').innerHTML=(saved?button('continue','续守 '+seconds(saved.tick*STEP),'primary'):'')+
      button('start',(saved?'另开新局':'点灯守关')+icon('next'),saved?'text-btn':'primary')+button('tree',icon('map')+'星图 · '+directions[openings[selected]],'text-btn');
    $('best').textContent=best?'最高守关　'+seconds(best):'';
    controls();
  }
  function enter(state=null) {
    cancelAnimationFrame(frame); panel(''); speed=1; freeze=0; lastImpact=-1; scene.clear();
    clearTimeout(flashId); $('duo-flash').hidden=true;
    run=new Run(selected,emit,state,openings[selected]); selected=run.h.index;
    $('home').hidden=true; $('stage').className='playing'; $('hud').hidden=false;
    scene.resize(); controls(); party(); meters(); save(); play('open'); ambientStart();
    if(!document.fullscreenElement) fullscreen(true);
    const pair=duos.find(d=>d.pair.includes(run.hero.id));
    const partner=school(pair.pair.find(id=>id!==run.hero.id));
    notice(state?'守关已继续':'招募'+partner.school+' · 可合招「'+pair.name+'」');
    previous=performance.now(); delta=0; frame=requestAnimationFrame(loop);
  }
  function party() {
    $('party').innerHTML=run.s.team.map((a,i)=>button('focus',`${face(heroes[a.index])}<span class="recover"></span><b>${heroes[a.index].school}</b><span class="bar"><i></i></span><em></em>`,'ally'+(run.s.active===i?' chosen':''),i)).join('')+
      (run.fee?button('hire',icon('plus')+'招募<small>'+run.fee+' 两</small>','hire'):'');
    label('secret',run.hero.secret[0]);
    $('stage').style.setProperty('--hero',run.hero.color);
    $('ult').title=run.hero.secret[1];
  }
  function linkState() {
    const s=run.s, duo=run.duo;
    if (!duo) return '查看搭配';
    if (!run.together) return '等候归阵';
    if (s.fire) return '传火中';
    if (s.linkAt>run.time) return '调息 '+(s.linkAt-run.time).toFixed(1)+'s';
    if (duo.id==='frost') return '剑势 '+(run.bySchool('wudang').swings%3)+' / 3';
    if (duo.id==='bell') {
      const monk=run.bySchool('shaolin'), max=run.stats[s.team.indexOf(monk)].max;
      return monk.bell ? '金钟 '+Math.ceil(monk.bell/(max*.32)*100)+'%' : '等待花息';
    }
    let toxic=0;
    for (const e of s.enemies) if (e.hp>0 && e.poison>0 && e.poisonEnd>run.time) toxic++;
    return toxic ? '中毒 '+toxic+' 人' : '等待铺毒';
  }
  function meters() {
    const s=run.s, h=run.h, t=run.time;
    label('money',s.gold); label('oil',s.oil+' / '+MAX_OIL); fill($('oil-fill'),s.oil/MAX_OIL);
    label('timer',seconds(t)); label('tally','击败 '+s.kills+'　渡船 '+s.docked);
    const streak=$('streak'), windowLeft=1-(t-s.comboAt)/2.5;
    streak.hidden=!(s.combo>=3 && windowLeft>0);
    if(!streak.hidden) {
      const counter=streak.firstElementChild;
      if(counter.textContent!==String(s.combo)) {
        counter.textContent=s.combo;
        if(!reduced.matches)counter.animate([{transform:'scale(1.38)'},{transform:'scale(1)'}],{duration:155});
      }
      streak.classList.toggle('hot',s.combo>=10);
      streak.lastElementChild.style.transform='scaleX('+windowLeft+')';
    }
    const spare=run.points-h.learned.length;
    label('points',spare?'+'+spare:directions[h.plan]); label('lv',run.hero.name+' · '+s.level+' 级');
    const duo=run.duo, pending=s.cargo.length, book=$('codex');
    if(book.dataset.state!==s.link+'/'+pending) {
      book.dataset.state=s.link+'/'+pending;
      book.title=pending?'渡船秘籍 · B':'合招册 · B';
      book.classList.toggle('arrived',!!pending);
      book.style.setProperty('--link',duo?.color||'#f1d7a1');
      $('codex-icon').setAttribute('href',pending?'#i-boat':'#i-book');
      label('duo-title',pending?'秘籍 ×'+pending:duo?.name||'合招');
    }
    const incoming=s.voyages[0];
    label('duo-state',pending?(duo?duo.name+' ×'+s.triggers[s.link]:'渡船靠岸'):
      incoming?'靠岸 '+Math.max(1,Math.ceil(incoming.start+CM.DOCK_TIME-t))+' 秒':linkState());
    $('build').classList.toggle('spare',spare>0);
    fill($('xp-fill'),s.xp/CM.need(s.level));
    const time=s.bossAt-t;
    $('warning').hidden=time>8;
    if(time<=8)label('warning','首领将至 · '+foes[run.chief].name+'　'+Math.ceil(time)+' 秒');
    const chief=s.enemies.find(e=>e.cast&&e.hp>0)||s.enemies.find(e=>e.boss&&e.hp>0);
    const speedButton=$('controls').querySelector('[data-do="speed"]');
    if(speedButton) {
      const pace=slowBoss&&chief?.cast?1:speed;
      if(speedButton.textContent!==pace+'×')speedButton.textContent=pace+'×';
      speedButton.title=pace!==speed?'首领蓄力 · 暂降至 1×':'战斗倍速';
    }
    $('boss').hidden=!chief;
    if(chief) {
      const phase=chief.kind===10?' · '+['一','二','三'][CM.phaseOf(chief)-1]+'阶段':'';
      label('boss-name',foes[chief.kind].name+phase+'　'+chief.hp+' / '+chief.max);
      label('boss-tech',chief.intent?.name || CM.chiefMoves[chief.kind-5][1]);
      fill($('boss-fill'),chief.hp/chief.max);
    }
    $('party').querySelectorAll('.ally').forEach((el,i)=>{
      const a=s.team[i], p=run.stats[i], spare=run.points-a.learned.length;
      el.classList.toggle('partner',!!duo?.pair.includes(heroes[a.index].id));
      el.classList.toggle('down',!a.hp); el.classList.toggle('charged',a.qi>=100&&a.hp>0);
      fill(el.querySelector('i'),a.hp/p.max);
      el.querySelector('.recover').textContent=a.hp?'':Math.ceil(Math.round((a.revive-t)/STEP)*STEP)+'s';
      el.querySelector('em').textContent=spare?'+'+spare:'';
      el.title=`${heroes[a.index].name} · ${CM.plans[a.plan]}　气血 ${Math.ceil(a.hp)} / ${p.max}　防御 ${p.def}　护盾 ${Math.ceil(a.bell+a.shield)}　真气 ${Math.floor(a.qi)}`;
    });
    $('party').querySelector('.hire')?.classList.toggle('poor',s.gold<run.fee);
    label('automatic',h.auto?'自动':'手动'); $('automatic').setAttribute('aria-pressed',String(h.auto));
    label('cd',h.dashAt>t?(h.dashAt-t).toFixed(1):'');
    label('qi',h.qi>=100?'':Math.floor(h.qi)+'%');
    $('dash').disabled=!h.hp||h.dashAt>t;
    $('ult').disabled=!h.hp||h.qi<100;
    $('ult').style.setProperty('--qi',h.qi+'%');
  }
  function loop(now) {
    if(!run)return;
    const before=run.s.tick;
    if(!overlay) {
      const raw=Math.min(.2,Math.max(0,(now-previous)/1000));
      const held=Math.min(freeze,raw);
      freeze-=held;
      const pace=slowBoss&&run.s.enemies.some(e=>e.hp>0&&e.cast)?1:speed;
      delta+=(raw-held)*pace;
      while(!freeze&&delta>=STEP&&run.s.oil){run.step();delta-=STEP;}
      if(before!==run.s.tick)meters();
      if(checkpoint||Math.floor(before/90)!==Math.floor(run.s.tick/90))save();
    }
    previous=now;
    if(!overlay||!run.s.oil)scene.draw(run,now/1000,freeze?0:Math.min(STEP,delta));
    if(!run.s.oil)return end();
    frame=requestAnimationFrame(loop);
  }
  function end() {
    saved=null;write(runKey,null);best=Math.max(best,Math.floor(run.time));write('best',best);
    show('end','雁回关 · 守城记',`${battleReport()}
      <div class="row buttons">${button('home','返回关外','outlined')}${button('again','再守一局','primary')}</div>`,true,true);
  }
  const count=n=>Math.round(n).toLocaleString('zh-CN');
  function battleReport() {
    const s=run.s, total=s.team.reduce((sum,h)=>sum+h.damage,0);
    const metrics=(label,value)=>`<div><dt>${label}</dt><dd>${count(value)}</dd></div>`;
    const members=s.team.map(h=>{
      const hero=heroes[h.index], share=total?h.damage/total*100:0;
      return `<article class="contribution">
        <header class="row">${face(hero)}<strong>${hero.name}</strong><small>${CM.plans[h.plan]}</small></header>
        <div class="bar" aria-label="队伍伤害占比 ${share.toFixed(1)}%"><i style="width:${share}%;background:${hero.color}"></i></div>
        <dl>${metrics('输出',h.damage)}${metrics('击败',h.kills)}${metrics('治疗',h.healing)}
          ${metrics('承伤',h.taken)}${metrics('护盾吸收',h.blocked)}${metrics('打断',h.interrupts)}</dl></article>`;
    }).join('');
    const links=duos.map((d,i)=>{
      const link=s.links[i];
      return `<li><strong>${d.name}</strong><span>${s.triggers[i]} 次 · ${count(link.damage)} 伤害 · ${link.kills} 击败
        ${i===1?' · 金钟吸收 '+count(link.absorbed):''}</span></li>`;
    }).join('');
    return `<div class="finish"><strong>${seconds(run.time)}</strong>
      <p>击败 ${s.kills} 人 · 击退首领 ${s.bosses} 位 · 渡船靠岸 ${s.docked} 艘 · 秘籍 ${s.docked-s.cargo.length} 卷 · 最高 ${s.comboBest} 连斩</p></div>
      <h3>侠客贡献</h3><div class="contributions">${members}</div>
      <h3>合招贡献</h3><ul class="link-report">${links}</ul>
      <p>合招的实际伤害和击败已计入对应侠客，治疗只统计实际恢复的气血。</p>`;
  }
  function tree() {
    const demo=!run;
    panel('tree');
    CM.starMap($('overlay'),run||new Run(selected,()=>{},null,openings[selected]),demo,(drafts,modes)=>{
      if(demo && modes && modes[0]!==CM.manual) {
        openings[selected]=modes[0];
        home(); play('pick'); notice(heroes[selected].name+' · 开局采用'+CM.plans[modes[0]]);
        return;
      }
      if(drafts&&run) {
        drafts.forEach((learned,slot)=>run.update(learned,slot,false,modes[slot]));
        save(); meters(); play('pick');
      }
      panel('');
    });
  }
  function hire() {
    if(!run.fee)return;
    const cards=heroes.filter(h=>!run.bySchool(h.id)).map(hero=>{
      const duo=duos.find(d=>d.pair.includes(hero.id));
      const partner=duo.pair.find(id=>id!==hero.id);
      const ready=!!run.bySchool(partner);
      const pair=ready?'合招 · '+duo.name:'与'+school(partner).school+'合招 · '+duo.name;
      const art=`<strong>${hero.school} · ${hero.name}</strong><small>${roles[hero.index]} · ${CM.plans[CM.defaultPlan(hero)]}</small><small>${pair}</small>`;
      return {ready,card:button('add',`${face(hero)}<span>${art}</span>${ready?'<small class="duo-tip">'+duo.tip+'</small>':''}`,'candidate'+(ready?' match':''),hero.index)};
    }).sort((a,b)=>Number(b.ready)-Number(a.ready)).map(c=>c.card).join('');
    show('hire','招募侠客',`<p>现有 ${run.s.gold} 两 · 本次招募 ${run.fee} 两 · 新人自动投入 ${run.points} 点悟性</p>
      <div class="candidates">${cards}</div><p>${run.s.gold<run.fee?'还差 '+(run.fee-run.s.gold)+' 两，击败敌人可以获得银两。':'最多四人。首组合招自动启用，凑齐第二组后可在合招册中切换。'}</p>`,true);
    if(run.s.gold<run.fee)$('overlay').querySelectorAll('.candidate').forEach(el=>el.disabled=true);
  }
  // 合招册和渡船共用入口。奖励在引擎里入队，翻页、关闭都不会重新抽签。
  function codex(ledger=false) {
    const s=run.s, cargo=s.cargo[0];
    const learned=books.map((book,i)=>s.books[i]?`<div><b>${book.name} · ${s.books[i]} 重</b>　${book.tip(s.books[i],run.duo)}</div>`:'').join('');
    if(cargo&&!ledger) {
      const options=cargo.options.map(id=>{
        const book=books[id], rank=s.books[id]+1;
        const badge=run.duo&&id%2===0 ? '合招 · '+book.kind : book.kind;
        const tag=rank>1?'升至 '+rank+' 重':'习得';
        return button('study',`<small>${badge}</small><strong>${book.name}</strong><span>${book.tip(rank,run.duo)}</span><b>${tag}</b>`,'scroll book-'+id,id);
      }).join('');
      const change=cargo.rerolled?'<span class="used">已换选</span>':button('reroll','免费换选 1 次','outlined');
      show('cargo',`第 ${cargo.no} 艘渡船 · 任选一卷`,`
        <div class="reading row spread"><span>${run.duo?.name||'全队通用'} · 本局叠加</span>${button('ledger','查看合招与已学秘籍 '+icon('next'),'text-btn')}</div>
        <div class="volumes">${options}</div>
        <div class="buttons row spread">${change}${button('close','暂存 · 共 '+s.cargo.length+' 份','outlined')}</div>`,true);
      return;
    }
    const rows=duos.map((d,i)=>{
      const pair=d.pair.map(school), active=i===s.link;
      const missing=pair.filter(h=>!run.bySchool(h.id));
      const control=active?`<b>主合招<br>×${s.triggers[i]}</b>`:missing.length?
        `<small>缺${missing.map(h=>h.school).join('、')}</small>`:button('link','启用','outlined',i);
      return `<div class="pair ${active?'active':''}" style="--link:${d.color}">
        <div class="row">${pair.map(face).join('')}</div>
        <div><strong>${d.name}</strong>　${pair.map(h=>h.school).join(' × ')}<small>${d.tip}</small>
        ${s.triggers[i]?'<small>本局 '+s.triggers[i]+' 次 · '+count(s.links[i].damage)+' 伤害 · '+s.links[i].kills+' 击败</small>':''}
        ${s.books[2]&&!missing.length?'<small class="bonus">凝焰诀 · '+d.focus+'</small>':''}</div>
        ${control}</div>`;
    }).join('');
    show('ledger','合招册',`<div class="stack">${rows}</div>
      <p>两人都在场时自动施展。切换会清空金钟及传跳中的毒火，保留调息时间和全队秘籍。</p>
      <h3>本局秘籍 · ${s.docked-s.cargo.length} 卷</h3>
      <div class="learned">${learned||'击败首领后渡船靠岸，点船灯选秘籍。'}</div>
      <div class="buttons row">${cargo?button('codex','返回渡船 · '+s.cargo.length+' 份','primary'):run.fee?button('hire','招募同伴','primary'):''}${button('close','继续守关','outlined')}</div>`,true);
  }
  function pause() {
    if(!run?.s.oil)return;
    save();
    show('pause','烽火暂歇',`<p>守关 ${seconds(run.time)}　·　击败 ${run.s.kills} 人　·　最高连斩 ${run.s.comboBest||0}</p>
      <p>${run.hero.school} · ${run.hero.name}　气血 ${Math.ceil(run.h.hp)} / ${run.p.max}　防御 ${run.p.def}</p>
      <p><strong>${run.hero.secret[0]}</strong>　${run.hero.secret[1]}</p><div class="stack">${button('close','继续守关','primary')}
      <div class="row spread">${button('tree','门派星图','outlined')}${button('codex',run.s.cargo.length?'渡船秘籍':'合招册','outlined')}</div>
      <div class="row spread">${button('help','守关手册','outlined')}${reduced.matches?'<button class="outlined" disabled>系统已减弱动态</button>':button('shake','震屏 · '+(shake?'开':'关'),'outlined')}</div>
      <div class="row spread">${button('report','战斗统计','outlined')}${button('slow','首领蓄力降速 · '+(slowBoss?'开':'关'),'outlined')}</div>
      ${button('home','保存并返回','outlined')}</div>`);
  }
  function guide() {
    show('help','守关手册',`<div class="guide"><h3>城在左，敌自右来</h3>
      <p>敌军会从右侧任何位置进入旷野。侠客自动追击离城墙最近的敌人。敌军优先追赶活着的侠客，全队倒下后攻城。负伤六秒归阵。灯油耗尽，守关结束。</p>
      <h3>踏风与绝技</h3><p>点战场任意位置，当前侠客会穿过沿途敌人。踏风接河灯能疗伤、添油。看到首领蓄力时，穿过它可打断重击。右侧红光标出首领即将入场的位置。</p>
      <p>首领会锁定地面红圈或红线。离开标记可避开重击，也可踏风打断。暂停菜单可设置蓄力时降至 1×。</p>
      <p>真气满后点右下绝技。点「手动」切换自动施放；其他侠客遇到精英、首领或群敌时会自动出招。右上角按钮可在 1×、2×、3× 速度间切换。</p>
      <h3>连斩与招募</h3><p>出招的余劲能扫中落点附近的轻兵。两次击败相隔不到 2.5 秒就能续上连斩，每十连斩额外奖励 8 两。点头像切换侠客，再点一次打开星图。每人初始两点悟性，队伍每升一级，每人各得一点，最多十八点。</p>
      <h3>星图与流派</h3><p>大厅可试配并设定首发流派。战斗中为每位侠客选横扫千军、斩将夺旗或固若金汤，升级自动投入悟性。换流派可免费重排。手动加退点会保留其他星位，暂停自动投入。</p>
      <h3>合招与渡船</h3><p>招募卡会标出能合招的搭档。凑齐首对就自动启用，四人可在合招册切换。每击败一名首领，渡船送来三卷秘籍，任选其一，整队共享。每船可免费换选一次。战斗中不弹窗，待选秘籍可累积，点船灯才暂停。</p>
      <h3>快捷键</h3><p>1–4 切换侠客，Q 踏风，E 绝技，T 星图，R 招募，B 合招册或渡船，空格暂停，Esc 返回。暂停时可关闭震屏。</p></div>${button('close','知道了','primary')}`,true);
  }
  function action(op,n) {
    if(sound) { audioOn(); ambientStart(); }
    switch(op) {
      case 'pick': selected=n; play('click'); return home();
      case 'start': play('click'); if(saved)return show('new','重新点灯',`<p>新局会覆盖守关 ${seconds(saved.tick*STEP)} 的进度。</p>${button('again','开始新局','primary')}`); return enter();
      case 'again': return enter();
      case 'continue': return enter(saved);
      case 'home': save(); return home();
      case 'help': play('open'); return guide();
      case 'sound': sound=!sound;write('sound',sound); if(sound){audioOn();ambientStart();play('click');} else ambientStop(); return controls();
      case 'full': return fullscreen();
      case 'close': play('click'); return panel('');
      case 'tree': play('open'); return tree();
      case 'pause': return pause();
      case 'report': return show('report','战斗统计',`${battleReport()}<div class="buttons">${button('pause','返回暂停','outlined')}</div>`,true);
      case 'slow':
        slowBoss=!slowBoss;write('slowBoss',slowBoss);return pause();
      case 'shake':
        shake=!shake; write('shake',shake); return pause();
      case 'codex': play('open'); return codex();
      case 'ledger': play('open'); return codex(true);
      case 'link':
        if(run.selectLink(n)) {
          save(); meters(); play('pick'); panel(''); notice('主合招 · '+run.duo.name);
        }
        return;
      case 'reroll':
        if(run.reroll()) { save(); play('pick'); codex(); }
        return;
      case 'study':
        if(run.study(n)) {
          save(); meters(); play('level'); panel('');
          notice('习得「'+books[n].name+'」 · '+run.s.books[n]+' 重'+(run.s.cargo.length?' · 尚有 '+run.s.cargo.length+' 份':''));
        }
        return;
      case 'speed': speed=speed===1?2:speed===2?3:1; play('click'); return controls();
      case 'hire': return hire();
      case 'add':
        if(run.recruit(n)) {
          panel('');party();meters();save();play('pick');
          const unlocked=duos.find(d=>d.pair.includes(heroes[n].id)&&CM.hasPair(run.s.team,d));
          notice(unlocked?unlocked.name+(run.duo===unlocked?' · 合招已启用':' · 可在合招册启用'):heroes[n].name+'入阵 · 点头像切换侠客');
        }
        return;
      case 'focus':
        if(!run.s.team[n])return;
        if(run.s.active===n)return tree();
        run.s.active=n; party(); meters(); play('click'); return;
      case 'automatic': run.h.auto=!run.h.auto; notice(run.hero.name+' · '+(run.h.auto?'自动施展绝技':'手动施展绝技'));break;
      case 'dash': run.dash(); break;
      case 'ultimate': run.ultimate();break;
    }
    if(run) { meters(); if(checkpoint)save(); }
  }
  $('stage').addEventListener('click',e=>{
    if(sound){audioOn();ambientStart();}
    const el=e.target.closest('[data-do]');
    if(el&&!el.disabled)action(el.dataset.do,Number(el.dataset.key));
    else if(e.target===$('arena')&&run&&!overlay){
      if(!run.dash(scene.point(e)))notice(run.h.hp?'踏风还需 '+(run.h.dashAt-run.time).toFixed(1)+' 秒':'侠客正在疗伤');
      meters();
      if(checkpoint)save();
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(sound){audioOn();ambientStart();}
    if(overlay) {
      if(overlay!=='end'&&(e.key==='Escape'||e.code==='Space'&&overlay==='pause')) {e.preventDefault();panel('');}
      return;
    }
    if(!run)return;
    const key={KeyQ:'dash',KeyE:'ultimate',KeyT:'tree',KeyR:'hire',KeyB:'codex',Space:'pause',Escape:'pause'}[e.code];
    if(key){e.preventDefault();action(key);}
    if(/^[1-4]$/.test(e.key))action('focus',+e.key-1);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.s.oil&&!overlay)pause();});
  window.addEventListener('pagehide',save);
  home();
})();
