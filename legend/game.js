(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, foes, Run, STEP, MAX_OIL, duos, books, difficulties, PARRY } = CM;
  const $=id=>document.getElementById(id);
  // 配置脚本加载失败时停在提示页，避免把试玩记入普通存档。
  const config=$('legend-config');
  if (config && CM.configSlot!==config.dataset.slot) {
    document.body.style.cssText='display:grid;place-items:center;color:var(--paper);padding:1.5rem';
    document.body.textContent='配置加载失败，请刷新页面或回到配置工坊重新打开。';
    return;
  }
  const scene=CM.createScene($('terrain'),$('arena'));
  const icon=CM.icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const face=CM.face=hero=>`<span class="face" aria-hidden="true" style="background-image:url(${CM.portrait(hero)})"></span>`;
  const button=(op,title,cls='',key='')=>`<button data-do="${op}" class="${cls}" data-key="${key}">${title}</button>`;
  const round=(op,symbol,title)=>`<button data-do="${op}" class="round" title="${title}" aria-label="${title}">${icon(symbol)}</button>`;
  const seconds=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
  const label=(id,v)=>{ if($(id).textContent!==String(v)) $(id).textContent=v; };
  const fill=(node,n)=>{node.style.width=Math.max(0,Math.min(100,n*100))+'%';};
  // 工坊预览和各版落盘配置分别记档，正式游戏仍沿用原键名。
  const storage=CM.configSlot ? 'changming:workshop:'+CM.configSlot+':' : 'changming:3:';
  const previewing=CM.configSlot?.startsWith('preview-');
  const storageTarget=()=>previewing ? sessionStorage : localStorage;
  const castKeys=['A','S','D','E'];
  const shapeName={line:'直线',fan:'扇形',spot:'落点',rays:'三路',self:'自身',ally:'援护',team:'全队'};
  // 轮廓与场上的招式一致。小圆键里不依赖文字或颜色辨别方向技。
  const glyphs={
    blade:'M4 28 23 9m-15 9 6 6M12 19 24 4l5-1-1 5-14 13M3 12l7-7m9 24 9-9',
    prison:'M16 29V3m-4 4 4-4 4 4M5 22l-2-13 9 9m8 0 9-9-2 13M6 26l10 3 10-3',
    yin:'M16 3a13 13 0 1 0 .1 0M16 3a6.5 6.5 0 0 0 0 13 6.5 6.5 0 0 1 0 13m0-20v1m0 12v1',
    array:'M16 29V3m-5 9 5-9 5 9M9 24 4 8l5 4m14 12 5-16-5 4M3 22q13 13 26 0',
    staff:'M5 28 22 11m-7 1 5 5m-2-9a6 6 0 1 0 12 0 6 6 0 1 0-12 0M3 19 14 8',
    taunt:'M4 7 16 3l12 4v9q-1 8-12 14Q5 24 4 16ZM11 16l4 4 7-9',
    roar:'M3 12h5l8-7v22l-8-7H3Zm18-2q5 6 0 12m4-17q9 11 0 22',
    palm:'M10 15V6q2-4 4 0v8-10q2-4 4 0v10-8q2-4 4 0v9-6q2-3 4 0v10q0 11-9 11-6 0-9-6l-5-9q0-5 4-2l5 6 6-1',
    pierce:'M4 28 27 5 19 8m8-3-3 9M4 19 15 8M13 28l10-10',
    mist:'M4 20q-5-10 5-10 6-14 14-1 10 1 6 10M5 25h8m5 0h8M9 18h13m-9 12h5',
    wheel:'M16 3a13 13 0 1 0 .1 0M16 3l4 9 9 4-9 4-4 9-4-9-9-4 9-4ZM16 15v2',
    needles:'M3 6l9 17-6-5m-3-12 6 4M16 2v25l-4-7m4 7 4-7M29 6l-9 17 6-5m3-12-6 4',
    flurry:'M5 26Q1 4 28 4 27 27 5 26Zm0 0L22 10M3 13l5-7m8 24 10-6',
    heal:'M16 4v24M4 16h24M7 11V7h4m10 0h4v4m0 10v4h-4m-10 0H7v-4',
    spring:'M16 3Q3 20 16 21 29 20 16 3Zm-7 16q-15 5 7 10 22-5 7-10',
    lotus:'M16 26Q4 16 16 3q12 13 0 23ZM10 14l-7-4q-1 16 13 16 14 0 13-16l-7 4M7 29h18',
    dragon:'M2 25Q20 30 14 16L6 6l12 5 6-8-1 10 6 4-2 5-7-1-4 6M19 15l2 1',
    hook:'M26 4 13 17m4 4-8-8m5-3Q-1 6 4 22q7 12 19 3l4-8-7 3',
    drunk:'M9 4h14m-12 1 2 5-6 7q-5 13 9 13t9-13l-6-7 2-5M10 13l12-3m-9 11 3 3 4-6',
    whirl:'M5 14C9-2 31 0 30 17M27 18C25 32 3 34 2 17M24 16a8 8 0 1 0-8 8q6 0 5-6t-7-1',
    flame:'M15 3Q27 14 22 16l6-4q5 15-12 17Q0 27 5 11l5 6Q16 12 15 3ZM16 29q-8-5 0-11 8 6 0 11',
    wall:'M2 27h28M7 22Q1 19 6 8l5 7L16 2l4 13 7-9q3 13-3 16M14 22l2-5 3 5',
    fuse:'M16 2l4 10 10-3-7 9 6 9-11-4-6 7-1-9-9-4 9-4ZM16 15l2 3',
    inferno:'M16 29 3 9l9 6 4-13 4 13 9-6ZM3 18l4 7m22-7-4 7M16 25v-7',
  };
  const skillIcon=id=>'<svg class="icon" aria-hidden="true" viewBox="0 0 32 32"><path d="'+glyphs[id]+'"/></svg>';
  const skillInfo=skill=>shapeName[skill.shape]+' · '+(skill.cooldown?skill.cooldown+' 秒调息':'满真气')+'　'+skill.tip;
  CM.skillList=hero=>'<div class="skill-list">'+hero.skills.map((skill,i)=>
    '<p><b>'+castKeys[i]+'　'+skill.name+'</b>　'+skillInfo(skill)+'</p>').join('')+'</div>';
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  const position=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
  const school=id=>heroes.find(h=>h.id===id);
  const openings=heroes.map(CM.defaultPlan);
  const directions=['清群','斩将','守关','手动'];
  function read(key) {try{return JSON.parse(storageTarget().getItem(storage+key));}catch{return null;} }
  function write(key,value) {
    try {
      const store=storageTarget();
      if (value===null) store.removeItem(storage+key);
      else store.setItem(storage+key,JSON.stringify(value));
      return true;
    } catch {return false;}
  }
  // 20 关的挑战进度独立保存，旧四档的无尽对局没有通关状态。
  const slotKey=(key,id)=>'campaign:'+key+':'+id;
  function restore(id) {
    try {
      const s=read(slotKey('run',id));
      if (!s || !s.oil || !natural(s.tick) || s.tick>=CM.ROUND_TICKS || !Number.isFinite(s.bossY) || !s.team[s.active] || s.team.length>4) return null;
      if (s.difficulty!==id || !Number.isFinite(s.troopsResumeAt) || s.troopsResumeAt<0) return null;
      if (!natural(s.level) || !s.level || !natural(s.active) || new Set(s.team.map(h=>h.index)).size!==s.team.length) return null;
      if (s.books.length!==books.length || !s.books.every(natural) || s.triggers.length!==duos.length || !s.triggers.every(natural)) return null;
      const validCargo=c=>typeof c.rerolled==='boolean' && c.options.length===3 &&
        c.options.every((id,j)=>natural(id)&&Math.floor(id/2)===j);
      if (!natural(s.bosses) || !natural(s.docked) || s.docked+s.voyages.length!==s.bosses ||
        !s.voyages.every((c,i)=>validCargo(c)&&c.no===s.docked+i+1&&Number.isFinite(c.start)) ||
        !s.cargo.every((c,i)=>validCargo(c)&&c.no===s.docked-s.cargo.length+i+1)) return null;
      if (s.cargo.length+s.books.reduce((sum,n)=>sum+n,0)!==s.docked) return null;
      if (s.links.length!==duos.length || !s.links.every(v=>natural(v.damage)&&natural(v.kills)&&v.absorbed>=0&&Number.isFinite(v.absorbed)))return null;
      const area=a=>position(a.to)&&(!a.from||position(a.from))&&a.radius>0&&Number.isFinite(a.radius)&&
        (a.arc===undefined||(!a.from&&Number.isFinite(a.angle)&&Number.isFinite(a.arc)&&a.arc>0&&a.arc<=Math.PI))&&
        (a.inner===undefined||(!a.from&&!a.arc&&Number.isFinite(a.inner)&&a.inner>=0&&a.inner<a.radius));
      const owner=item=>s.team.some(h=>h.index===item.by);
      if (s.shots && !s.shots.every(p=>CM.shotTypes.includes(p.type) && owner(p) && natural(p.target) &&
        position(p.from) && position(p.to) && natural(p.start) && natural(p.end) && p.end>p.start && Number.isFinite(p.bend) &&
        Number.isFinite(p.scale) && natural(p.hops) && p.seen.every(natural))) return null;
      if (s.zones && !s.zones.every(z=>CM.zoneTypes.includes(z.id) && owner(z) && area(z.area) &&
        natural(z.start) && natural(z.count) && natural(z.step) && z.step<=z.count && natural(z.gap) && z.gap>0 &&
        Number.isFinite(z.scale) && (!['wall','wheel'].includes(z.id) || position(z.area.from)) &&
        (z.id!=='wheel' || z.seen.every(natural)) &&
        (z.id!=='needles' || (Number.isFinite(z.area.angle) && Number.isFinite(z.area.arc))))) return null;
      if(!s.fires.every(f=>area(f)&&natural(f.owner)&&Number.isFinite(f.end)&&Number.isFinite(f.next)))return null;
      if (!Number.isFinite(s.linkAt) || (s.link===-1 ? duos.some(d=>CM.hasPair(s.team,d)) :
        !natural(s.link)||!duos[s.link]||!CM.hasPair(s.team,duos[s.link]))) return null;
      const f=s.fire;
      if (f!==null && (duos[s.link]?.id!=='fire'||!position(f.origin)||!natural(f.at)||!natural(f.target)||!natural(f.jumps)||
        !natural(f.kills)||typeof f.focused!=='boolean'||!f.seen.every(natural))) return null;
      for(const h of s.team) {
        if (h.cooldowns && (h.cooldowns.length!==3 || !h.cooldowns.every(Number.isFinite))) return null;
        if (h.parryEnd!==undefined && (!Number.isSafeInteger(h.parryEnd)||h.parryEnd< -1||
          ![h.parryReady,h.parries,h.focusEnd,h.parryBlock].every(natural)||typeof h.parryHit!=='boolean'||
          !Number.isFinite(h.parryQi)||h.parryQi<0)) return null;
        if(![h.damage,h.kills,h.healing,h.taken,h.blocked,h.interrupts].every(v=>Number.isFinite(v)&&v>=0))return null;
        if(!natural(h.plan)||!CM.plans[h.plan]||!Number.isFinite(h.bell)||!Number.isFinite(h.bellUntil)||!Number.isFinite(h.shield)||!position(h)) return null;
        if(!Number.isInteger(h.index) || !heroes[h.index] || !Array.isArray(h.learned) || h.learned.length>Math.min(CM.limit,s.level+1) || h.learned.some(n=>!Number.isInteger(n)||n<1||n>30) || !CM.connected(heroes[h.index],h.learned)) return null;
      }
      if(!s.enemies.every(e=>natural(e.kind)&&foes[e.kind]&&natural(e.id)&&position(e)&&(!e.poison||s.team.some(h=>h.index===e.poisonBy))) || !Array.isArray(s.lamps))return null;
      for (const e of s.enemies) {
        const moves=CM.chiefMoves[e.kind-5], m=e.intent;
        if (e.boss && (!moves || (e.turn!==undefined && (!natural(e.turn)||!moves[e.turn])))) return null;
        if (!e.cast) continue;
        if (!e.boss || !Number.isFinite(e.cast) || !Number.isFinite(m.start) || e.cast<=m.start ||
          !m.areas.length || !m.areas.every(area) || !Number.isFinite(m.power) || (m.land&&!position(m.land)) ||
          (m.aim&&!position(m.aim)) || (m.id!==undefined&&!moves.some(move=>move.id===m.id))) return null;
        if (m.chain) {
          const {step,total,switched}=m.chain, pattern=CM.chiefChains[e.kind-5];
          const allowed=step===1 ? m.id===pattern.opener : m.id===pattern.follow || m.id===pattern.counter;
          if (!natural(step) || step<1 || step>total || ![2,3].includes(total) || !allowed ||
              typeof switched!=='boolean' || (switched && step!==2)) return null;
        }
      }
      return s;
    } catch{return null;}
  }
  const records=difficulties.map(d=>({ saved:restore(d.id), best:Number(read(slotKey('best',d.id)))||0 }));
  function savedClears() {
    const n=read('campaign:cleared');
    return natural(n) ? Math.min(n,difficulties.length) : 0;
  }
  let cleared=savedClears();
  let difficulty=CM.difficultyOf(read('campaign:difficulty')), selected=0, aiming=null;
  if (difficulty.level>cleared+1) difficulty=difficulties[0];
  const record=()=>records[difficulty.level-1];
  let run=null, overlay='', speed=1, frame=0, previous=0, delta=0, sound=read('sound')!==false;
  let noticeId, flashId, failed=false, gameFull=false, checkpoint=false, shake=read('shake')!==false;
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
        const root=[587,147,740,440,220,165][a];
        play('attack',heroes[a].id);
        for(let i=0;i<3;i++) tone(root*([1,1.5,2][i]),.48,{vol:.067,type:a===5?'sawtooth':'triangle',delay:i*.072});
        noise(.44,{vol:.07,freq:a%2?1800:460,to:a%2?190:3400,q:.6});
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
      case 'parry':
        noise(.075,{vol:.11,freq:4800,to:1350,q:1.2});
        tone(930,.23,{vol:.09,type:'triangle',to:880});
        tone(1760,.44,{vol:.063,delay:.045,type:'sine'});break;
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
  function impactShake(power) {
    if (!shake || reduced.matches) return;
    const now=performance.now()/1000;
    if(now-lastImpact<.14 && power<6) return;
    lastImpact=now;
    scene.shake(power);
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
      case 'flare': play(type,args[3]); if(!args[3])impactShake(4); break;
      case 'toll': case 'frost': case 'thunder': play(type);impactShake(5);break;
      case 'venom': play(type);break;
      case 'interrupt':
        play(type); impactShake(6);
        scene.add(run.time,'burst',args[0],'#ffe875');
        return scene.add(run.time,'text',args[0],args[1]?'破招 · 真气 +'+args[1]:'破招','#ffe875');
      case 'parry':
        play(type); impactShake(4);
        scene.add(run.time,'defense',args[0],args[1],args[2],'parry');
        return scene.add(run.time,'text',args[0],args[3]?'招架 · 真气 +'+args[3]:'招架 · 聚气','#9bffed','parry');
      case 'warning': play('warn'); return;
      case 'technique':
        play('attack',heroes[args[2]].id);
        if (args[2]===run.s.team[run.s.active].index) scene.add(run.time,'text',args[1],args[0],heroes[args[2]].color);
        return;
      case 'special':
        play('ult',args[2]); impactShake(6);
        return notice(run.hero.name+' · '+args[0]);
      case 'impact': {
        const hit=args[1];
        play('impact',hit);
        if(hit.down && hit.boss)impactShake(7);
        else if(hit.down && hit.elite)impactShake(4);
        else if(hit.crit)impactShake(3);
        return scene.add(run.time,type,...args);
      }
      case 'cleave':
        impactShake(args[2]>=5?5:3); play('cleave',args[2]);
        return scene.add(run.time,type,...args);
      case 'light': play('lamp'); return;
      case 'step': return;
      case 'sfx': return play(args[0],args[1]);
    }
    scene.add(run.time,type,...args);
  }
  function save() {
    if(!run || run.ended) return;
    checkpoint=false;
    record().saved=run.s;
    if(!write(slotKey('run',run.s.difficulty),run.s)&&!failed) {failed=true; notice('浏览器未开放存档，本次进度仅在当前页面保留。');}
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
    cancelAim();
    overlay=name; $('overlay').hidden=!name; $('overlay').replaceChildren(); $('notice').hidden=true;
    for(const el of [$('home'),$('controls'),$('hud')]) el.inert=!!name;
    previous=performance.now();
  }
  function show(name,title,html,wide=false,locked=false) {
    panel(name);
    $('overlay').innerHTML=`<article class="paper ${wide?'wide':''}"><header class="row spread"><h2 id="panel-title">${title}</h2>${locked?'':round('close','close','返回')}</header>${html}</article>`;
    $('overlay').querySelector('button')?.focus({preventScroll:true});
  }
  const percent=n=>Math.round(n*100)+'%';
  const levelTip=d=>CM.chiefTactics(d.level).label+' · 兵血 '+percent(d.health)+' · 伤害 '+percent(d.damage)+' · 出兵 '+percent(d.pace)+' · 移速 '+percent(d.speed);
  function lobbyOptions() {
    const {saved,best}=record();
    label('levels',difficulty.name+' ▾');
    label('difficulty-tip',cleared===difficulties.length?'20 关已通关':CM.chiefTactics(difficulty.level).label+' · 12 分钟');
    $('actions').innerHTML=(saved?button('continue','续守 '+seconds(saved.tick*STEP),'primary'):'')+
      button('start',(saved?'另开新局':'点灯守关')+icon('next'),saved?'text-btn':'primary')+button('tree',icon('map')+'星图 · '+directions[openings[selected]],'text-btn');
    const mode=config?.dataset.label || '';
    label('best',[mode,best?difficulty.name+' · 最长守关 '+seconds(best):''].filter(Boolean).join(' · '));
  }
  function difficultyMenu() {
    cleared=Math.max(cleared,savedClears());
    const grid=difficulties.map((d,i)=>{
      const locked=d.level>cleared+1;
      const state=locked?'未解锁':d.level<=cleared?'已通关':records[i].saved?'可续守':'可挑战';
      return '<button type="button" data-do="difficulty" data-key="'+i+'" aria-pressed="'+(d===difficulty)+'"'+
        (locked?' disabled':' title="'+levelTip(d)+'"')+'><b>'+d.name+'</b><small>'+state+'</small></button>';
    }).join('');
    show('difficulty','选择守关难度', '<p>守满 12 分钟且城灯未灭即可通关。首次通关后解锁下一关。</p>'+
      '<div class="level-grid">'+grid+'</div><p class="level-tactics">难度 6 起会打两连，11 起根据站位变招。难度 16 起进入二阶段可打三连，20 从开场即可三连。</p>');
  }
  function selectDifficulty(level) {
    difficulty=difficulties[level-1];
    write('campaign:difficulty',difficulty.id);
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
    lobbyOptions();
    controls();
  }
  function enter(state=null) {
    if (difficulty.level>cleared+1) return;
    cancelAnimationFrame(frame); panel(''); speed=1; lastImpact=-1; scene.clear();
    clearTimeout(flashId); $('duo-flash').hidden=true;
    run=new Run(selected,emit,state,openings[selected],difficulty.id); selected=run.h.index;
    label('rank',run.difficulty.name);
    $('home').hidden=true; $('stage').className='playing'; $('hud').hidden=false;
    scene.resize(); controls(); party(); meters(); save(); play('open'); ambientStart();
    if(!document.fullscreenElement) fullscreen(true);
    const pair=duos.find(d=>d.pair.includes(run.hero.id));
    const partner=school(pair.pair.find(id=>id!==run.hero.id));
    notice(state?'继续守关 · '+run.difficulty.name:'拖动技能瞄准，轻点自动选敌 · 招募'+partner.school+'可合招');
    previous=performance.now(); delta=0; frame=requestAnimationFrame(loop);
  }
  function party() {
    $('party').innerHTML=run.s.team.map((a,i)=>button('focus',`${face(heroes[a.index])}<span class="recover"></span><b>${heroes[a.index].school}</b><span class="bar"><i></i></span><em></em>`,'ally'+(run.s.active===i?' chosen':''),i)).join('')+
      (run.fee?button('hire',icon('plus')+'招募<small>'+run.fee+' 两</small>','hire'):'');
    $('casts').innerHTML=run.hero.skills.map((skill,i)=>{
      const help=castKeys[i]+' · '+skill.name+'　'+skillInfo(skill);
      return '<button class="cast" data-cast="'+i+'" data-aim="'+skill.aimable+'" title="'+help+'" aria-label="'+help+'">'+
        skillIcon(skill.id)+'<span></span><small>'+skill.name+'</small><kbd>'+castKeys[i]+'</kbd><i aria-hidden="true"></i></button>';
    }).join('');
    $('stage').style.setProperty('--hero',run.hero.color);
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
    label('timer',seconds(Math.ceil(run.remaining))); label('tally','击败 '+s.kills+'　渡船 '+s.docked);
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
    const bossDue=time<=8 && s.bossAt<CM.ROUND_TICKS*STEP;
    const troopPause=Math.ceil(s.troopsResumeAt-t);
    $('warning').hidden=!bossDue && troopPause<=0;
    if (bossDue) label('warning','首领将至 · '+foes[run.chief].name+'　'+Math.ceil(time)+' 秒');
    else if (troopPause>0) label('warning','敌军增援暂停 · '+troopPause+' 秒');
    const guarding=run.parrying(), available=run.canParry();
    const threat=available && run.incomingStrike();
    const chief=threat || s.enemies.find(e=>e.cast&&e.hp>0) || s.enemies.find(e=>e.boss&&e.hp>0);
    $('boss').hidden=!chief;
    if(chief) {
      const phase=' · '+['一','二','三'][CM.phaseOf(chief)-1]+'阶段';
      label('boss-name',foes[chief.kind].name+phase+'　'+chief.hp+' / '+chief.max);
      const casting=chief.intent, timely=threat===chief;
      const chain=casting?.chain;
      $('boss').classList.toggle('casting',!!casting);
      $('boss').classList.toggle('chaining',!!chain);
      $('boss').classList.toggle('switched',!!chain?.switched);
      $('boss').classList.toggle('timely',timely);
      label('boss-tech',casting ? (CM.chiefChainLabel(chain)||'蓄力')+' · '+casting.name+'　'+Math.max(.1,chief.cast-t).toFixed(1)+' 秒'+(timely?' · 可招架':'')
        : timely ? '普攻将至 · 可招架' : '下一招 · '+run.nextChiefMove(chief).name);
      $('boss-wind').hidden=!casting;
      if (casting) fill($('boss-wind-fill'),(chief.cast-t)/(chief.cast-casting.start));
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
    $('dash').disabled=!run.canDash();
    const parry=$('parry'), remaining=(h.parryReady-s.tick)*STEP;
    parry.disabled=!available;
    parry.classList.toggle('timely',!!threat);
    parry.classList.toggle('guarding',guarding);
    label('parry-label',guarding ? (h.parryHit?'已挡':'架势') : threat?'招架!':'招架');
    label('parry-cd',guarding||!h.hp?'':remaining>0?(Math.ceil(remaining*10)/10).toFixed(1):h.invuln>t?'护体':'');
    $('focus-qi').hidden=h.focusEnd<=s.tick;
    if (h.focusEnd>s.tick) label('focus-qi','聚气 '+Math.ceil((h.focusEnd-s.tick)*STEP)+' 秒');
    const casts=$('casts').children;
    for (let i=0;i<casts.length;i++) {
      const el=casts[i], remaining=i===3 ? 0 : Math.max(0,h.cooldowns[i]-t), skill=run.hero.skills[i];
      const text=i===3 ? (h.qi>=100?'':Math.floor(h.qi)+'%') : remaining>0 ? remaining.toFixed(1) : '';
      const meter=el.querySelector('span');
      if (meter.textContent!==text) meter.textContent=text;
      el.disabled=!run.canCast(i);
      el.style.setProperty('--ready',percent(i===3 ? h.qi/100 : 1-remaining/skill.cooldown));
    }
  }
  function loop(now) {
    if(!run)return;
    const before=run.s.tick;
    if(!overlay) {
      const raw=Math.min(.2,Math.max(0,(now-previous)/1000));
      delta+=raw*speed;
      while (delta>=STEP && !run.ended) { run.step(); delta-=STEP; }
      if(before!==run.s.tick)meters();
      if(checkpoint||Math.floor(before/90)!==Math.floor(run.s.tick/90))save();
    }
    previous=now;
    if (aiming && !(aiming.dash ? run.canDash() : run.canCast(aiming.slot))) cancelAim();
    const preview=aiming && !aiming.cancel && (aiming.dash
      ? {destination:run.dashTarget(null,aiming.stick)}
      : {skill:run.hero.skills[aiming.slot],areas:run.aimSkill(aiming.slot,aiming.stick)});
    if (!overlay) scene.draw(run,now/1000,run.ended?0:Math.min(STEP,delta),preview);
    if (run.ended) return end();
    frame=requestAnimationFrame(loop);
  }
  function end() {
    const result=record();
    result.saved=null;
    result.best=Math.max(result.best,Number(read(slotKey('best',difficulty.id)))||0,Math.floor(run.time));
    write(slotKey('run',difficulty.id),null);
    write(slotKey('best',difficulty.id),result.best);
    cleared=Math.max(cleared,savedClears());
    const won=run.cleared, next=difficulties[difficulty.level];
    const unlocked=won && difficulty.level===cleared+1;
    if (unlocked) cleared=difficulty.level;
    const savedClear=!won || savedClears()>=cleared || write('campaign:cleared',cleared);
    const detail=unlocked ? (next?'已解锁 '+next.name+'。':'20 关全部通关。') : won?'守城成功。':'城灯熄灭，可重新挑战本关。';
    const advance=won && next && next.level<=cleared+1;
    show('end',won?'守关成功 · '+difficulty.name:'守关失败 · '+difficulty.name,`<p>${detail}
      ${savedClear?'':'浏览器未开放存档，解锁仅在当前页面有效。'}</p>${battleReport()}
      <div class="row buttons">${button('home','返回关外','outlined')}${button('again','再守一局',advance?'outlined':'primary')}
      ${advance?button('next','挑战 '+next.name,'primary'):''}</div>`,true,true);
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
          ${metrics('承伤',h.taken)}${metrics('护盾吸收',h.blocked)}${metrics('打断',h.interrupts)}
          ${metrics('招架成功',h.parries)}${metrics('招架免伤',h.parryBlock)}${metrics('招架回气',h.parryQi)}</dl></article>`;
    }).join('');
    const links=duos.map((d,i)=>{
      const link=s.links[i];
      return `<li><strong>${d.name}</strong><span>${s.triggers[i]} 次 · ${count(link.damage)} 伤害 · ${link.kills} 击败
        ${i===1?' · 金钟吸收 '+count(link.absorbed):''}</span></li>`;
    }).join('');
    return `<div class="finish">${run.difficulty.name}　<strong>${seconds(run.time)}</strong>
      <p>击败 ${s.kills} 人 · 击退首领 ${s.bosses} 位 · 渡船靠岸 ${s.docked} 艘 · 秘籍 ${s.docked-s.cargo.length} 卷 · 最高 ${s.comboBest} 连斩</p></div>
      <h3>侠客贡献</h3><div class="contributions">${members}</div>
      <h3>合招贡献</h3><ul class="link-report">${links}</ul>
      <p>合招的实际伤害和击败已计入对应侠客，治疗只统计实际恢复的气血。</p>`;
  }
  function tree() {
    const demo=!run;
    panel('tree');
    CM.starMap($('overlay'),run||new Run(selected,()=>{},null,openings[selected],difficulty.id),demo,(drafts,modes)=>{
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
        ${s.books[2]&&!missing.length?'<small class="bonus">'+books[2].name+' · '+d.focus+'</small>':''}</div>
        ${control}</div>`;
    }).join('');
    show('ledger','合招册',`<div class="stack">${rows}</div>
      <p>两人都在场时自动施展。切换会清空金钟及传跳中的毒火，保留调息时间和全队秘籍。</p>
      <h3>本局秘籍 · ${s.docked-s.cargo.length} 卷</h3>
      <div class="learned">${learned||'击败首领后渡船靠岸，点船灯选秘籍。'}</div>
      <div class="buttons row">${cargo?button('codex','返回渡船 · '+s.cargo.length+' 份','primary'):run.fee?button('hire','招募同伴','primary'):''}${button('close','继续守关','outlined')}</div>`,true);
  }
  function pause() {
    if(!run || run.ended)return;
    save();
    show('pause','烽火暂歇 · '+run.difficulty.name,`<p>守关 ${seconds(run.time)}　·　击败 ${run.s.kills} 人　·　最高连斩 ${run.s.comboBest||0}</p>
      <p>${run.hero.school} · ${run.hero.name}　气血 ${Math.ceil(run.h.hp)} / ${run.p.max}　防御 ${run.p.def}</p>
      ${CM.skillList(run.hero)}<div class="stack">${button('close','继续守关','primary')}
      <div class="row spread">${button('tree','门派星图','outlined')}${button('codex',run.s.cargo.length?'渡船秘籍':'合招册','outlined')}</div>
      <div class="row spread">${button('help','守关手册','outlined')}${reduced.matches?'<button class="outlined" disabled>系统已减弱动态</button>':button('shake','震屏 · '+(shake?'开':'关'),'outlined')}</div>
      <div class="row spread">${button('report','战斗统计','outlined')}</div>
      ${button('home','保存并返回','outlined')}</div>`);
  }
  function guide() {
    const duration=ticks=>Number((ticks*STEP).toFixed(1));
    const chiefs=CM.chiefMoves.map((moves,i)=>{
      const {opener,follow,counter,near,far}=CM.chiefChains[i];
      const moveName=id=>CM.chainMoveName(moves.find(move=>move.id===id));
      const condition=near?'有人贴近':far?'全队拉远':'队伍分散或拉远';
      return '<details><summary>'+foes[i+5].name+'　'+moves.map(move=>move.name.replace('朔夜 · ','')).join(' / ')+
        '</summary><div class="skill-list">'+moves.map(move=>'<p><b>'+move.name+'</b>　'+move.hint+'。</p>').join('')+
        '<p>难度 6 起，'+moveName(opener)+'接'+moveName(follow)+'。难度 11 起，若'+condition+'，第二招会改为'+
        moveName(counter)+'。三连的末段会补上本轮尚未使用的招式。</p></div></details>';
    }).join('');
    show('help','守关手册',`<div class="guide"><h3>城在左，敌自右来</h3>
      <p>侠客分前后排迎敌，城下告急时优先拦截。小兵只追击警戒范围内的侠客，范围内无人时直奔主城。负伤 ${CM.balance.revive} 秒后归阵。灯油耗尽，守关结束。</p>
      <h3>难度与续守</h3><p>共有 20 个难度，守满 12 分钟且城灯未灭即通关，首次通关解锁下一级。各关独立保存对局和纪录。当前难度的首领打法为「${CM.chiefTactics(difficulty.level).label}」。首领每 ${CM.balance.bossPeriod} 秒来袭，登场后小兵停止增援 ${CM.balance.troopPause} 秒。「${difficulty.name}」档第一阶段每次大招后调息 ${difficulty.rest} 秒。首领入场时按队伍人数确定气血，三人队为双人队的 1.5 倍，四人队为 2 倍。</p>
      <h3>门派技能</h3><p>每人有三招独立调息的小技能和一招绝技。轻点自动瞄准。带箭头的技能可以按住拖动，松手出招。扇面和直线随方向转动，落点技拖得越远就打得越远。拖到取消区松手或按 Esc 收招。瞄准、施放和首领蓄力期间均保持选定的战斗倍速。</p>
      ${CM.skillList(run?.hero || heroes[selected])}
      <h3>踏风与绝技</h3><p>按住踏风拖动，松手沿预览路径移动，最远 ${CM.balance.dashRange} 格。也可点战场，或轻点踏风让侠客自动选择方向。踏风接河灯能疗伤、添油。看到首领蓄力时，穿过它可打断重击。右侧红光标出首领即将入场的位置。</p>
      <p>真气满后点最右侧绝技。点「手动」切换小技能与绝技的自动施放。其他侠客自动出招。右上角按钮可在 1×、2×、3× 速度间切换。</p>
      <h3>招架与聚气</h3>
      <p>当前侠客即将受击时，脚下与招架键会亮金光。按 F 或点「招架」原地防守 ${duration(PARRY.window)} 秒，能挡首领的普攻和招式直击。小兵攻击、幻影和地面余火需要躲避。招架时暂停出招和踏风，按下后调息 ${duration(PARRY.cooldown)} 秒。自动战斗也要手动招架。</p>
      <p>挡住第一击立即回 ${PARRY.gain} 点基础真气，随后聚气 ${duration(PARRY.duration)} 秒，每秒额外回 ${PARRY.recovery} 点。星图的真气获取加成生效。一次招架可挡多击，回气只触发一次。再次成功会刷新聚气时间。</p>
      <h3>首领招式</h3><p>左上角显示下一招。红色预警标出危险区，外圈收缩条和首领栏提示出招时机，环形招式中央可躲避。气血降至 ${CM.balance.phase2}% 和 ${CM.balance.phase3}% 时首领会加快出招，${foes[10].name}还会追加火区和幻影。难度 6 起会连续出招，每段重新锁定并独立预警。招架可挡住当前一击，踏风穿过蓄力中的首领可以中止整套连招。点下方首领名字查看变招条件。</p>
      ${chiefs}
      <h3>连斩与招募</h3><p>出招的余劲能扫中落点附近的轻兵。两次击败相隔不到 2.5 秒就能续上连斩，每十连斩额外奖励 ${CM.balance.chainGold} 两。点头像切换侠客，再点一次打开星图。每人初始两点悟性，队伍每升一级，每人各得一点，最多十八点。</p>
      <h3>星图与流派</h3><p>大厅可试配并设定首发流派。战斗中为每位侠客选横扫千军、斩将夺旗或固若金汤，升级自动投入悟性。换流派可免费重排。手动加退点会保留其他星位，暂停自动投入。</p>
      <h3>合招与渡船</h3><p>招募卡会标出能合招的搭档。凑齐首对就自动启用，四人可在合招册切换。每击败一名首领，渡船送来三卷秘籍，任选其一，整队共享。每船可免费换选一次。战斗中不弹窗，待选秘籍可累积，点船灯才暂停。</p>
      <h3>快捷键</h3><p>1–4 切换侠客，A、S、D 小技能，E 绝技，Q 踏风，F 招架，T 星图，R 招募，B 合招册或渡船，空格暂停，Esc 返回。暂停时可关闭震屏。</p></div>${button('close','知道了','primary')}`,true);
  }
  function action(op,n) {
    if(sound) { audioOn(); ambientStart(); }
    switch(op) {
      case 'pick': selected=n; play('click'); return home();
      case 'levels': return difficultyMenu();
      case 'difficulty':
        if (run || !difficulties[n] || difficulties[n].level>cleared+1) return;
        selectDifficulty(difficulties[n].level);
        play('pick'); panel(''); lobbyOptions(); $('levels').focus({preventScroll:true}); return;
      case 'next':
        if (!run?.cleared || !difficulties[difficulty.level] || difficulty.level+1>cleared+1) return;
        selectDifficulty(difficulty.level+1);
        return enter(record().saved);
      case 'start': {
        const {saved}=record();
        play('click');
        if (saved) return show('new','重新点灯',`<p>新局会覆盖「${difficulty.name}」守关 ${seconds(saved.tick*STEP)} 的进度。其他难度不受影响。</p>${button('again','开始新局','primary')}`);
        return enter();
      }
      case 'again': return enter();
      case 'continue': return enter(record().saved);
      case 'home': save(); return home();
      case 'help': play('open'); return guide();
      case 'sound': sound=!sound;write('sound',sound); if(sound){audioOn();ambientStart();play('click');} else ambientStop(); return controls();
      case 'full': return fullscreen();
      case 'close': play('click'); return panel('');
      case 'tree': play('open'); return tree();
      case 'pause': return pause();
      case 'report': return show('report','战斗统计',`${battleReport()}<div class="buttons">${button('pause','返回暂停','outlined')}</div>`,true);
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
      case 'automatic': run.h.auto=!run.h.auto; notice(run.hero.name+' · '+(run.h.auto?'自动':'手动')+'施展小技能和绝技');break;
      case 'dash': run.dash(); break;
      case 'parry':
        if (run.parry()) cancelAim();
        break;
      case 'cast': run.cast(n);break;
    }
    if(run) { meters(); if(checkpoint)save(); }
  }
  function cancelAim() {
    if (!aiming) return;
    const {button,pointer}=aiming;
    aiming=null;
    run.aiming=false;
    button.classList.remove('aiming');
    $('cancel-cast').hidden=$('cast-hint').hidden=true;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }
  function updateAim(e) {
    if (aiming?.pointer!==e.pointerId) return;
    const {origin,start,button}=aiming;
    const end=scene.point(e), dx=e.clientX-start.x, dy=e.clientY-start.y, pixels=Math.hypot(dx,dy);
    // 贴屏边拖动时缩短摇杆行程，右下角的落点技向右、向下也能打满射程。
    const roomX=dx ? (dx>0 ? innerWidth-start.x : start.x)*pixels/Math.abs(dx) : Infinity;
    const roomY=dy ? (dy>0 ? innerHeight-start.y : start.y)*pixels/Math.abs(dy) : Infinity;
    const travel=Math.max(15,Math.min(button.clientWidth*.86,roomX-10,roomY-10));
    aiming.stick=pixels<7 ? null : {
      angle:Math.atan2(end.y-origin.y,end.x-origin.x),
      power:Math.min(1,(pixels-6)/travel),
    };
    // 使用战场角度绘制摇杆，竖屏旋转后的舞台也能对齐瞄准方向。
    const offset=(aiming.stick?.power || 0)*button.clientWidth*.69;
    const angle=aiming.stick?.angle || 0;
    button.style.setProperty('--dx',Math.cos(angle)*offset+'px');
    button.style.setProperty('--dy',Math.sin(angle)*offset+'px');
    const box=$('cancel-cast').getBoundingClientRect();
    aiming.cancel=e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom;
    $('cancel-cast').classList.toggle('over',aiming.cancel);
    const skill=run.hero.skills[aiming.slot];
    const name=aiming.dash?'踏风':skill.name;
    const prompt=aiming.stick ? (aiming.dash?'松手踏风':'松手施放') :
      skill?.shape==='spot'?'拖动选择落点':'拖动选择方向';
    label('cast-hint',aiming.cancel?'松手取消':name+' · '+prompt);
  }
  $('skills').addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-cast],#dash');
    if (aiming || overlay || !run || !button || button.disabled || button.dataset.aim!=='true' || e.button!==0) return;
    e.preventDefault();
    if (sound) { audioOn(); ambientStart(); }
    button.setPointerCapture(e.pointerId);
    aiming={dash:button.id==='dash',slot:+button.dataset.cast,button,pointer:e.pointerId,origin:scene.point(e),start:{x:e.clientX,y:e.clientY}};
    run.aiming=true;
    button.classList.add('aiming');
    $('cancel-cast').hidden=$('cast-hint').hidden=false;
    updateAim(e);
    meters();
  });
  $('skills').addEventListener('pointermove',updateAim);
  $('skills').addEventListener('pointerup',e=>{
    if (aiming?.pointer!==e.pointerId) return;
    updateAim(e);
    const {slot,dash,cancel,stick}=aiming;
    cancelAim();
    if (!cancel && !overlay) {
      if (dash) run.dash(null,stick);
      else run.cast(slot,stick);
      meters(); if (checkpoint) save();
    }
  });
  for (const type of ['pointercancel','lostpointercapture']) $('skills').addEventListener(type,e=>{
    if (aiming?.pointer===e.pointerId) cancelAim();
  });
  window.addEventListener('blur',cancelAim);
  window.addEventListener('resize',cancelAim);
  // 按下就判定，等手指抬起会丢掉最后几帧的招架机会。
  $('parry').addEventListener('pointerdown',e=>{
    if (!run || overlay || e.button!==0 || !run.canParry()) return;
    e.preventDefault();
    action('parry');
  });
  $('stage').addEventListener('click',e=>{
    if (aiming) return;
    if(sound){audioOn();ambientStart();}
    const cast=e.target.closest('[data-cast]');
    if (cast) {
      // 指针瞄准已在抬手时结算，键盘激活和无需瞄准的技能仍走原生按钮。
      if (!cast.disabled && (cast.dataset.aim!=='true' || !e.detail)) action('cast',+cast.dataset.cast);
      return;
    }
    const el=e.target.closest('[data-do]');
    if (e.detail && (el===$('parry') || el===$('dash'))) return;
    if(el&&!el.disabled)action(el.dataset.do,Number(el.dataset.key));
    else if(e.target===$('arena')&&run&&!overlay){
      if (run.parrying()) return;
      if (!run.canDash()) {
        const remaining=Math.max(0,run.h.dashAt-run.time).toFixed(1);
        return notice(run.h.hp?'踏风还需 '+remaining+' 秒':'侠客正在疗伤');
      }
      run.dash(scene.point(e));
      meters();
      if(checkpoint)save();
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if (aiming && e.code!=='KeyF') { if (e.key==='Escape') cancelAim(); return; }
    if(sound){audioOn();ambientStart();}
    if(overlay) {
      if(overlay!=='end'&&(e.key==='Escape'||e.code==='Space'&&overlay==='pause')) {e.preventDefault();panel('');}
      return;
    }
    if(!run)return;
    const slot=castKeys.findIndex(key=>e.code==='Key'+key);
    if(slot>=0) { e.preventDefault(); return action('cast',slot); }
    const key={KeyQ:'dash',KeyF:'parry',KeyT:'tree',KeyR:'hire',KeyB:'codex',Space:'pause',Escape:'pause'}[e.code];
    if(key){e.preventDefault();action(key);}
    if(/^[1-4]$/.test(e.key))action('focus',+e.key-1);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.s.oil&&!overlay)pause();});
  window.addEventListener('pagehide',save);
  home();
})();
