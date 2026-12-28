(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, foes, Run, STEP, MAX_OIL } = CM;
  const $=id=>document.getElementById(id);
  const scene=CM.createScene($('terrain'),$('arena'));
  const icon=CM.icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const face=CM.face=hero=>{
    const i=['shaolin','wudang','tang','emei','beggar','spear'].indexOf(hero.id);
    return `<span class="face" style="background-position:${i%3*50}% ${i>=3?100:0}%"></span>`;
  };
  const button=(op,title,cls='',key='')=>`<button data-do="${op}" class="${cls}" data-key="${key}">${title}</button>`;
  const round=(op,symbol,title)=>`<button data-do="${op}" class="round" title="${title}" aria-label="${title}">${icon(symbol)}</button>`;
  const seconds=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
  const label=(id,v)=>{ if($(id).textContent!==String(v)) $(id).textContent=v; };
  const fill=(node,n)=>{node.style.width=Math.max(0,Math.min(100,n*100))+'%';};
  const storage='changming:3:';
  function read(key) {try{return JSON.parse(localStorage.getItem(storage+key));}catch{return null;} }
  function write(key,value) {
    try { if(value===null)localStorage.removeItem(storage+key); else localStorage.setItem(storage+key,JSON.stringify(value)); return true; }
    catch {return false;}
  }
  function restore() {
    try {
      const s=read('run');
      if (!s || !s.oil || !Number.isInteger(s.tick) || !Number.isFinite(s.bossY) || !s.team[s.active] || s.team.length>4) return null;
      if (!Number.isInteger(s.level) || s.level < 1 || new Set(s.team.map(h=>h.index)).size!==s.team.length) return null;
      for(const h of s.team) {
        if(!Number.isInteger(h.index) || !heroes[h.index] || !Array.isArray(h.learned) || h.learned.length>Math.min(CM.limit,s.level+1) || h.learned.some(n=>!Number.isInteger(n)||n<1||n>30) || !CM.connected(heroes[h.index],h.learned)) return null;
      }
      if(!s.enemies.every(e=>Number.isInteger(e.kind)&&foes[e.kind]) || !Array.isArray(s.lamps))return null;
      return s;
    } catch{return null;}
  }
  let saved=restore(), best=Number(read('best'))||0, selected=0;
  let run=null, overlay='', speed=1, frame=0, previous=0, delta=0, sound=read('sound')!==false, freeze=0;
  let noticeId, failed=false, gameFull=false;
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
      case 'kill': if(gate('kill',.03)) {
        noise(.1,{vol:.05,freq:1400,to:500,q:.8}); tone(320,.08,{vol:.03,to:160});
        if(a) { noise(.55,{vol:.11,freq:260,to:60,q:.5}); tone(72,.6,{vol:.1,to:36}); }
      } break;
      case 'hurt': if(gate('hurt',.12)) tone(150,.12,{vol:.05,type:'square',to:70}); break;
      case 'dodge': if(gate('dodge',.15)) tone(880,.1,{vol:.035,type:'sine',to:1320}); break;
      case 'gate': if(gate('gate',.25)) tone(110,.25,{vol:.07,type:'sawtooth',to:55}); break;
      case 'lamp': [660,880,1100].forEach((f,i)=>tone(f,.25,{vol:.05,type:'sine',delay:i*.07})); break;
      case 'combo': [780,990,1320].forEach((f,i)=>tone(f,.12,{vol:.04,type:'triangle',delay:i*.05})); break;
      case 'level': [523,659,784,1047].forEach((f,i)=>tone(f,.24,{vol:.05,type:'triangle',delay:i*.08})); break;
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
  function emit(type,...args) {
    switch(type) {
      case 'message': return notice(args[0]);
      case 'level': play('level'); return notice('修为 '+args[0]+' 级 · '+(args[0]<CM.limit?'每人悟性 +1':'全队气血与威力提升'));
      case 'warning': play('warn'); return;
      case 'special': play('ult'); scene.shake(9); freeze=Math.max(freeze,.16); return notice(run.hero.name+' · '+args[0]);
      case 'light': play('lamp'); return;
      case 'step': return;
      case 'sfx': return play(args[0],args[1]);
      default: scene.add(run.time,type,...args);
    }
  }
  function save() {
    if(!run?.s.oil) return;
    saved=run.s;
    if(!write('run',saved)&&!failed) {failed=true; notice('浏览器未开放存档，本次进度仅在当前页面保留。');}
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
    const h=heroes[selected];
    $('selected').innerHTML=`<em>${h.school}</em> ${h.name} <small>${roles[selected]}</small>`;
    label('description',h.art);
    $('roster').innerHTML=heroes.map((hero,i)=>`<button data-do="pick" data-key="${i}" aria-pressed="${selected===i}" title="${hero.name} · ${roles[i]}">${face(hero)}<span>${hero.school}</span></button>`).join('');
    $('actions').innerHTML=(saved?button('continue','续守 '+seconds(saved.tick*STEP),'primary'):'')+
      button('start',(saved?'另开新局':'点灯守关')+icon('next'),saved?'text-btn':'primary')+button('tree',icon('map')+'查阅星图','text-btn');
    $('best').textContent=best?'最高守关　'+seconds(best):'';
    controls();
  }
  function enter(state=null) {
    cancelAnimationFrame(frame); panel(''); speed=1; freeze=0; scene.clear();
    run=new Run(selected,emit,state); selected=run.h.index;
    $('home').hidden=true; $('stage').className='playing'; $('hud').hidden=false;
    scene.resize(); controls(); party(); meters(); save(); play('open'); ambientStart();
    if(!document.fullscreenElement) fullscreen(true);
    notice(state?'守关已继续':'侠客自动迎敌 · 点地面踏风，点星图修行');
    previous=performance.now(); delta=0; frame=requestAnimationFrame(loop);
  }
  function party() {
    $('party').innerHTML=run.s.team.map((a,i)=>button('focus',`${face(heroes[a.index])}<span class="recover"></span><b>${heroes[a.index].school}</b><span class="bar"><i></i></span><em></em>`,'ally'+(run.s.active===i?' chosen':''),i)).join('')+
      (run.fee?button('hire',icon('plus')+'招募<small>'+run.fee+' 两</small>','hire'):'');
    label('secret',run.hero.secret[0]);
    $('stage').style.setProperty('--hero',run.hero.color);
    $('ult').title=run.hero.secret[1];
  }
  function meters() {
    const s=run.s, h=run.h, t=run.time;
    label('money',s.gold); label('oil',s.oil+' / '+MAX_OIL); fill($('oil-fill'),s.oil/MAX_OIL);
    label('timer',seconds(t)); label('tally','击败 '+s.kills+'　渡船 '+s.bosses+(s.combo>1?'　连斩 '+s.combo:''));
    const spare=run.points-h.learned.length;
    label('points',spare); label('lv',run.hero.name+' · '+s.level+' 级');
    $('build').classList.toggle('spare',spare>0);
    fill($('xp-fill'),s.xp/CM.need(s.level));
    const time=s.bossAt-t;
    $('warning').hidden=time>8;
    if(time<=8)label('warning','首领将至 · '+foes[run.chief].name+'　'+Math.ceil(time)+' 秒');
    const chief=s.enemies.find(e=>e.boss&&e.hp>0);
    $('boss').hidden=!chief;
    if(chief){label('boss-name',foes[chief.kind].name+'　'+chief.hp+' / '+chief.max);fill($('boss-fill'),chief.hp/chief.max);}
    $('party').querySelectorAll('.ally').forEach((el,i)=>{
      const a=s.team[i], p=run.stats[i], spare=run.points-a.learned.length;
      el.classList.toggle('down',!a.hp); el.classList.toggle('charged',a.qi>=100&&a.hp>0);
      fill(el.querySelector('i'),a.hp/p.max);
      el.querySelector('.recover').textContent=a.hp?'':Math.ceil(a.revive-t)+'s';
      el.querySelector('em').textContent=spare?'+'+spare:'';
      el.title=`${heroes[a.index].name}　气血 ${Math.ceil(a.hp)} / ${p.max}　防御 ${p.def}　真气 ${Math.floor(a.qi)}`;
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
      if(freeze>0) freeze-=raw; else delta+=raw*speed;
      while(delta>=STEP&&run.s.oil){run.step();delta-=STEP;}
      if(before!==run.s.tick)meters();
      if(Math.floor(before/90)!==Math.floor(run.s.tick/90))save();
    }
    previous=now;
    if(!overlay||!run.s.oil)scene.draw(run,false,now/1000);
    if(!run.s.oil)return end();
    frame=requestAnimationFrame(loop);
  }
  function end() {
    const s=run.s;
    saved=null;write('run',null);best=Math.max(best,Math.floor(run.time));write('best',best);
    show('end','雁回关 · 守城记',`<div class="finish"><strong>${seconds(run.time)}</strong><p>击败 ${s.kills} 人 · 护送 ${s.bosses} 艘渡船 · 最高连斩 ${s.comboBest||0}</p></div>
      ${s.team.map(h=>`<div class="performance row">${face(heroes[h.index])}${heroes[h.index].name}<span>${Math.round(h.damage).toLocaleString()} 伤害</span></div>`).join('')}
      <div class="row buttons">${button('home','返回关外','outlined')}${button('again','再守一局','primary')}</div>`,false,true);
  }
  function tree() {
    const demo=!run;
    panel('tree');
    CM.starMap($('overlay'),run||new Run(selected,()=>{}),demo,drafts=>{
      if(drafts&&run) {
        drafts.forEach((learned,slot)=>run.update(learned,slot));
        save(); meters(); play('pick');
      }
      panel('');
    });
  }
  function hire() {
    if(!run.fee)return;
    const cards=heroes.map((hero,i)=>run.s.team.some(a=>a.index===i)?'':button('add',`${face(hero)}<span><strong>${hero.school} · ${hero.name}</strong><small>${roles[i]}</small><small>${hero.secret[0]}</small></span>`,'candidate',i)).join('');
    show('hire','招募侠客',`<p>现有 ${run.s.gold} 两 · 本次招募 ${run.fee} 两 · 每人可用 ${run.points} 点悟性</p>
      <div class="candidates">${cards}</div><p>${run.s.gold<run.fee?'还差 '+(run.fee-run.s.gold)+' 两，击败敌人可以获得银两。':'点选一人上阵。队伍最多四人，同一位侠客只能上阵一次。'}</p>`,true);
    if(run.s.gold<run.fee)$('overlay').querySelectorAll('.candidate').forEach(el=>el.disabled=true);
  }
  function pause() {
    if(!run?.s.oil)return;
    save();
    show('pause','烽火暂歇',`<p>守关 ${seconds(run.time)}　·　击败 ${run.s.kills} 人　·　最高连斩 ${run.s.comboBest||0}</p>
      <p>${run.hero.school} · ${run.hero.name}　气血 ${Math.ceil(run.h.hp)} / ${run.p.max}　防御 ${run.p.def}</p>
      <p><strong>${run.hero.secret[0]}</strong>　${run.hero.secret[1]}</p><div class="stack">${button('close','继续守关','primary')}${button('tree','门派星图','outlined')}${button('help','守关手册','outlined')}${button('home','保存并返回','outlined')}</div>`);
  }
  function guide() {
    show('help','守关手册',`<div class="guide"><h3>城在左，敌自右来</h3>
      <p>敌军会从右侧任何位置进入旷野。侠客自动追击离城墙最近的敌人。敌军优先追赶活着的侠客，全队倒下后攻城。负伤六秒归阵。灯油耗尽，守关结束。</p>
      <h3>踏风与绝技</h3><p>点战场任意位置，当前侠客会穿过沿途敌人。踏风接河灯能疗伤、添油。看到首领蓄力时，穿过它可打断重击。右侧红光标出首领即将入场的位置。</p>
      <p>真气满后点右下绝技。点「手动」切换自动施放；其他侠客遇到精英、首领或群敌时会自动出招。右上角按钮可在 1×、2×、3× 速度间切换。</p>
      <h3>连斩与招募</h3><p>二点五秒内连续击败敌人会累积连斩，每十连斩额外奖励银两。点头像切换侠客，再点一次打开星图。每人初始两点悟性，队伍每升一级，每人各得一点，最多十八点。</p>
      <h3>星图</h3><p>沿连线点亮星位，可以免费重排。「推荐配点」会按当前悟性自动点出三脉的心法与绝学。键盘：1–4 切换侠客，Q 踏风，E 绝技，T 星图，R 招募，空格暂停，Esc 返回。</p></div>${button('close','知道了','primary')}`,true);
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
      case 'speed': speed=speed===1?2:speed===2?3:1; play('click'); return controls();
      case 'hire': return hire();
      case 'add':
        if(run.recruit(n)) {panel('');party();meters();save();play('pick');notice(heroes[n].name+'入阵 · 点头像切换侠客');}
        return;
      case 'focus':
        if(!run.s.team[n])return;
        if(run.s.active===n)return tree();
        run.s.active=n; party(); meters(); play('click'); return;
      case 'automatic': run.h.auto=!run.h.auto; notice(run.hero.name+' · '+(run.h.auto?'自动施展绝技':'手动施展绝技'));break;
      case 'dash': run.dash(); break;
      case 'ultimate': run.ultimate();break;
    }
    if(run)meters();
  }
  $('stage').addEventListener('click',e=>{
    if(sound){audioOn();ambientStart();}
    const el=e.target.closest('[data-do]');
    if(el&&!el.disabled)action(el.dataset.do,Number(el.dataset.key));
    else if(e.target===$('arena')&&run&&!overlay){
      if(!run.dash(scene.point(e)))notice(run.h.hp?'踏风还需 '+(run.h.dashAt-run.time).toFixed(1)+' 秒':'侠客正在疗伤');
      meters();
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
    const key={KeyQ:'dash',KeyE:'ultimate',KeyT:'tree',KeyR:'hire',Space:'pause',Escape:'pause'}[e.code];
    if(key){e.preventDefault();action(key);}
    if(/^[1-4]$/.test(e.key))action('focus',+e.key-1);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.s.oil&&!overlay)pause();});
  window.addEventListener('pagehide',save);
  home();
})();
