(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, foes, Run, STEP, books, bookSets, bookSetRank, STARTER_KILLS, difficulties, PARRY, PURSUIT } = CM;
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
  const skillSlots=['一技能','二技能','三技能','绝技'];
  const openingAttacks={
    wudang:'单发御剑', shaolin:'木棍横扫', tang:'单发毒镖',
    emei:'单朵飞花', beggar:'单点棒击', spear:'单目标枪挑',
  };
  const fill=(node,n)=>{node.style.width=Math.max(0,Math.min(100,n*100))+'%';};
  const storage='changming:solo:'+(CM.configSlot ? 'workshop:'+CM.configSlot+':' : '');
  const previewing=CM.configSlot?.startsWith('preview-');
  const storageTarget=()=>previewing ? sessionStorage : localStorage;
  const shapeName={line:'直线',fan:'扇形',spot:'落点',rays:'三路',self:'自身',ally:'自身',team:'自身',step:'换侧'};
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
    flame:'M4 28L20 12M15 9L28 4L23 17L19 13Z M12 15Q9 19 13 21M17 20Q20 17 18 14M6 16Q12 6 24 8',
    wall:'M2 27h28M7 22Q1 19 6 8l5 7L16 2l4 13 7-9q3 13-3 16M14 22l2-5 3 5',
    fuse:'M16 2l4 10 10-3-7 9 6 9-11-4-6 7-1-9-9-4 9-4ZM16 15l2 3',
    inferno:'M16 29 3 9l9 6 4-13 4 13 9-6ZM3 18l4 7m22-7-4 7M16 25v-7',
  };
  const skillIcon=id=>'<svg class="icon" aria-hidden="true" viewBox="0 0 32 32"><path d="'+glyphs[id]+'"/></svg>';
  function skillInfo(skill, spec = skill) {
    const cd = spec.cooldown ? spec.cooldown + ' 秒冷却' : '满真气';
    const rangeTxt = spec.id==='blade' && spec.rank>=3 ? ' · 贯穿战场' : spec.reach ? ' · 射程 ' + spec.reach : '';
    const powTxt = spec.power ? ' · ' + Math.round(spec.power * 100) + '% 威力' +
      (spec.scaling && spec.scalingBonus > 0 ? '(含' + spec.scaling.text + '+' + Math.round(spec.scalingBonus * 100) + '%)' : '') : '';
    return (spec.focusIntro ? '初式 · 锁一人' : shapeName[spec.shape]) + ' · ' + cd + rangeTxt + powTxt + '　' + spec.tip +
      (spec.tip === skill.tip && skill.synergy ? ' [' + skill.synergy + ']' : '');
  }
  CM.skillList = (hero, p = null, ranks = [1, 1, 1, 1]) => '<div class="skill-list">' + hero.skills.map((skill, i) => {
    const spec = p ? CM.skillSpec(hero, i, p, ranks?.[i] || 1) : skill;
    return '<p><b>' + skillSlots[i] + ' · ' + skill.name + ' ' + (spec.rank || ranks[i] || 1) + ' 级</b>　' + skillInfo(skill, spec) +
      '<small class="guide-milestones">3 级 · ' + skill.r3 + '<br>6 级 · ' + skill.r6 + '</small></p>';
  }).join('') + '</div>';
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  function read(key) {try{return JSON.parse(storageTarget().getItem(storage+key));}catch{return null;} }
  function write(key,value) {
    try {
      const store=storageTarget();
      store.setItem(storage+key,JSON.stringify(value));
      return true;
    } catch {return false;}
  }
  const bestKey=id=>'campaign:best:'+id;
  const records=difficulties.map(d=>({ best:Number(read(bestKey(d.id)))||0 }));
  function savedClears() {
    const n=read('campaign:cleared');
    return natural(n) ? Math.min(n,difficulties.length) : 0;
  }
  let cleared=savedClears();
  let difficulty=CM.difficultyOf(read('campaign:difficulty')), selected=0, aiming=null, moveJoy=null, cursor=null;
  const moveKeys=new Set();
  const savedAnchor=read('anchorX');
  let anchorX=typeof savedAnchor==='number' && Number.isFinite(savedAnchor)
    ? Math.max(CM.ANCHOR_MIN_X,Math.min(CM.ANCHOR_MAX_X,savedAnchor))
    : CM.DEFAULT_ANCHOR_X;
  if (difficulty.level>cleared+1) difficulty=difficulties[0];
  const record=()=>records[difficulty.level-1];
  const stanceName=x=>x<=44?'靠左':x>=112?'靠前':'中间';
  let run=null, overlay='', speed=1, frame=0, previous=0, delta=0, sound=read('sound')!==false;
  let noticeId, levelId, gameFull=false, shake=read('shake')!==false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let lastImpact=-1, hitstop=0, lastHitstop=-1;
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
  // 连招分开处理起势与着力。起手可以落空，钟声、碎甲和震地的重音只在真正打中时触发。
  function drawWeapon(id,final,quick) {
    if(!sound)return;
    const amp=final?1:quick?.79:.61;
    if(quick) tone(1960,.088,{type:'sine',vol:.044,to:2840});
    switch(id) {
      case 'wudang':
        noise(.19,{freq:1500,to:6200,q:1.8,vol:.11*amp});
        tone(2150,.29,{type:'sine',to:1510,vol:.06*amp});
        break;
      case 'shaolin':
        noise(.24,{freq:430,to:140,q:.6,vol:.17*amp});
        tone(148,.26,{to:80,vol:.105*amp});
        break;
      case 'tang':
        for(let j=0;j<3;j++)noise(.05,{freq:6600,to:2700,q:2.8,vol:.16*amp,delay:j*.031});
        break;
      case 'emei':
        noise(.32,{freq:3500,to:850,q:2.1,vol:.084*amp});
        tone(690,.31,{type:'sine',to:1020,vol:.06*amp});
        break;
      case 'beggar':
        noise(.24,{freq:260,to:1250,q:1.14,vol:.15*amp});
        tone(177,.116,{to:53,vol:.11*amp,delay:.044});
        break;
      case 'spear':
        noise(.34,{freq:240,to:2700,q:.52,vol:.15*amp});
        tone(95,.2,{to:230,type:'sawtooth',vol:.067*amp});
        break;
    }
  }
  function chainContact(hit) {
    const {weapon,chain,awake,active}=hit;
    const slam=chain==='slam', rise=chain==='rise';
    // 同一片剑光扫过十个人只打一遍重拍；多段招式之间留得下更轻的下一拍。
    if(!gate('contact-'+weapon+'-'+chain,weapon==='tang'?.054:.083))return;
    const amp=active?1:.45;
    let stop=0, shakePower=0, dx=hit.dx, dy=hit.dy;
    switch(weapon) {
      case 'wudang':
        noise(slam?.23:.11,{freq:slam?5600:3600,to:650,q:1.36,vol:.14*amp});
        tone(slam?125:1760,slam?.29:.14,{to:slam?47:960,vol:(slam?.16:.067)*amp});
        if(slam) tone(2540,.35,{type:'sine',vol:.038*amp,to:1980,delay:.025});
        if(chain==='shard') noise(.16,{freq:7200,to:1620,vol:.095*amp,q:2.1});
        stop=slam?43:chain==='cut'?17:10;
        shakePower=slam?5.1:2.2;
        break;
      case 'shaolin':
        tone(slam?98:140,slam?.31:.16,{to:37,vol:.2*amp});
        noise(.17,{freq:810,to:96,q:.58,vol:.19*amp});
        if(slam || chain==='ward') {
          const ring=awake?.76:.38;
          tone(314,ring,{type:'sine',to:296,vol:.091*amp});
          tone(847,ring*.66,{type:'sine',to:814,vol:.04*amp,delay:.014});
        }
        stop=slam?(awake?56:42):rise?27:chain==='quake'?19:0;
        shakePower=slam?6.4:rise?3.9:2.4;
        break;
      case 'tang':
        noise(.065,{freq:5200,to:1160,q:1.7,vol:.127*amp});
        tone(awake?2590:1840,.08,{to:830,type:'sine',vol:.053*amp});
        if(chain==='mine') tone(142,.2,{to:48,vol:.17*amp,delay:.012});
        stop=chain==='mine'?20:chain==='toxin'?14:0;
        shakePower=chain==='mine'?3.3:chain==='bolt'?.86:1.65;
        break;
      case 'emei':
        noise(.13,{freq:1950,to:640,q:1.32,vol:.073*amp});
        tone(chain==='root'?480:930,.16,{type:'sine',to:chain==='root'?216:1250,vol:.047*amp});
        if(chain==='karma') noise(.19,{freq:720,to:135,vol:.12*amp,q:.7});
        shakePower=chain==='karma'?2.2:chain==='root'?1.18:0;
        break;
      case 'beggar':
        tone(slam?121:173,.18,{vol:.19*amp,to:42});
        noise(.11,{vol:.185*amp,freq:900,to:168,q:.68});
        if(slam)noise(.16,{freq:480,to:84,delay:.052,vol:.17*amp});
        if(chain==='phantom' || chain==='staff') noise(.1,{freq:1950,to:360,vol:.13*amp,q:1.4});
        stop=slam?46:chain==='push'?28:rise?19:chain==='phantom'?14:0;
        shakePower=slam?5.8:3.2;
        break;
      case 'spear':
        noise(rise?.32:.18,{vol:.176*amp,freq:1270,to:103,q:.48});
        tone(rise?228:137,.18,{type:'triangle',vol:.154*amp,to:47});
        if(rise)noise(.21,{freq:2600,to:630,delay:.034,vol:.1*amp});
        stop=rise?(awake?44:17):chain==='inferno'?28:0;
        shakePower=rise&&awake?5.6:2.6;
        break;
    }
    if (slam || rise) { dx=0; dy=slam?1:-1; }
    if(active && shakePower)impactShake(shakePower,dx,dy);
    if(active && stop)triggerHitstop(stop);
  }
  function play(tag,a) {
    switch(tag) {
      case 'click': tone(600,.06,{vol:.04,to:420}); break;
      case 'pick': tone(540,.08,{vol:.05,to:760}); break;
      case 'open': tone(420,.1,{vol:.04,to:640}); break;
      case 'attack': {
        if(!gate('atk',.04)) break;
        if(a==='shaolin') { noise(.2,{vol:.115,freq:360,q:.48,to:110}); tone(118,.18,{vol:.11,to:46}); }
        else if(a==='wudang') { noise(.17,{vol:.085,freq:3100,q:1.3,to:1100}); tone(1180,.13,{vol:.05,type:'triangle',to:1780}); }
        else if(a==='tang') { noise(.09,{vol:.075,freq:4200,q:1.6,to:1800}); tone(1680,.08,{vol:.042,type:'sine',to:980}); }
        else if(a==='emei') { tone(640,.16,{vol:.06,type:'sine',to:920}); noise(.14,{vol:.05,freq:2600,q:1.4,to:950}); }
        else if(a==='beggar') { noise(.16,{vol:.105,freq:620,q:.65,to:180}); tone(185,.14,{vol:.09,to:78}); }
        else { noise(.2,{vol:.115,freq:1250,q:.55,to:260}); tone(280,.16,{vol:.085,type:'sawtooth',to:95}); }
        break;
      }
      case 'ult': {
        const root=[587,147,740,440,220,165][a];
        play('attack',heroes[a].id);
        for(let i=0;i<3;i++) tone(root*([1,1.5,2][i]),.48,{vol:.067,type:a===5?'sawtooth':'triangle',delay:i*.072});
        noise(.44,{vol:.07,freq:a%2?1800:460,to:a%2?190:3400,q:.6});
        break;
      }
      case 'dash':
        noise(.18,{vol:.06,freq:900+(a||0)*340,to:2700,q:1.1});
        if(a) tone(690+a*205,.14,{vol:.052,to:830+a*205});
        break;
      case 'execution':
        noise(.14,{vol:.14,freq:3950,to:460,q:.8});
        tone(140,.19,{vol:.13,to:56});
        tone(1670,.24,{vol:.065,to:1130,delay:.032});
        break;
      case 'impact': if(gate(a.counter?'accent':a.heavy?'heavy':'impact',a.heavy ? .075 : .056)) {
        const heavy=a.heavy, w=a.weapon;
        const blunt=w==='shaolin' || w==='beggar';
        const bladeW=w==='wudang' || w==='spear';
        // 底层拳肉闷击：低频重拳鼓点，听出实打实击中躯干的重量！
        tone(blunt ? (heavy?105:125) : (heavy?132:168), heavy ? .15 : .095, {
          vol: heavy ? .185 : .095, type: blunt ? 'triangle' : 'sine', to: blunt ? 36 : 48,
        });
        // 表层兵器材质音：棍棒砸甲闷裂 / 刀剑破风金铁 / 暗器穿刺脆叮
        if (bladeW) {
          noise(.085,{vol:heavy ? .145 : .08,freq:2900,to:480,q:.8});
          tone(heavy?1420:1080,.07,{vol:heavy ? .06 : .032,type:'triangle',to:620});
        } else if (blunt) {
          noise(.09,{vol:heavy ? .16 : .09,freq:920,to:160,q:.55});
        } else if (w==='tang') {
          noise(.06,{vol:heavy ? .12 : .065,freq:4100,to:900,q:1.1});
          tone(heavy?2100:1620,.055,{vol:.042,type:'sine',to:1120});
        } else {
          noise(.075,{vol:heavy ? .13 : .07,freq:2100,to:320,q:.75});
          tone(540,.08,{vol:.045,type:'triangle',to:240});
        }
        if(a.counter) {
          tone(2100,.11,{vol:.067,to:880,delay:.012});
          noise(.08,{vol:.068,freq:1500,to:3400});
        }
      } break;
      case 'slashMulti': if(gate('slashMulti',.09)) {
        // 刀砍一片群斩音效：阔刃破风 + 连续多段切肉/重击声！
        const n=Math.min(5, a || 2);
        noise(.14,{vol:.13,freq:1400,to:280,q:.6});
        tone(115,.16,{vol:.14,to:44});
        for(let i=0;i<Math.min(3,n);i++) {
          noise(.055,{vol:.075,freq:2600+i*420,to:620,q:.9,delay:i*.028});
          tone(210+i*65,.075,{vol:.065,to:72,delay:i*.028});
        }
      } break;
      case 'venom': if(gate('venom',.085)) {
        tone(315,.12,{vol:.07,to:85,type:'sine'}); noise(.11,{vol:.06,freq:1700,to:420});
      } break;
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
  function showLevelGains(gains) {
    play('level');
    // 独立于渡船、绝技等战斗提示，击倒首领的同一帧也能看清成长。
    const box=$('level-up');
    const lines=gains.map(({slot,before})=>{
      const h=run.s.team[slot], hero=heroes[h.index], p=run.stats[slot];
      const at={x:h.x,y:h.y};
      scene.add(run.time,'relight',at,'#ffe27d');
      scene.add(run.time,'text',at,'升至 '+h.level+' 级','#ffed9e');
      const stats=['气血上限 +'+(p.max-before.max)];
      if (p.atk>before.atk) stats.push('威力 +'+(p.atk-before.atk));
      if (p.def>before.def) stats.push('防御 +'+(p.def-before.def));
      return `<div><b>${hero.name} · ${h.level} 级</b><small>${stats.join('　')}</small></div>`;
    });
    clearTimeout(levelId);
    box.innerHTML=lines.join('');
    box.hidden=false;
    levelId=setTimeout(()=>box.hidden=true,3000);
  }
  function impactShake(power,dx=0,dy=0) {
    if (!shake || reduced.matches) return;
    const now=performance.now()/1000;
    if(now-lastImpact<.085 && power<5) return;
    lastImpact=now;
    scene.shake(power,dx,dy);
  }
  function triggerHitstop(ms) {
    if (!shake || reduced.matches) return;
    const now=performance.now()/1000;
    if (now-lastHitstop<.15 && !hitstop && ms<38) return;
    lastHitstop=now;
    hitstop=Math.max(hitstop,ms/1000/Math.sqrt(speed));
  }
  function emit(type,...args) {
    switch(type) {
      case 'message': return notice(args[0]);
      case 'level': return showLevelGains(args[0]);
      case 'bossBook':
        play('pick');
        return notice('击败首领 · 习得「'+books[args[0]].name+'」 · '+args[1]+' 重');
      case 'openingCache':
        play('pick');
        return notice('开卷奖励已到 · 点下方秘籍或按 B 三选一');
      case 'bookProc': {
        const [index,point]=args, set=bookSets[index];
        if (!gate('book-proc-'+index,.55)) return;
        if (index===1) tone(191,.16,{vol:.081,to:64});
        else tone(index===0?914:660,.19,{vol:.052,to:index===0?1310:880});
        return scene.add(run.time,'synergy',point,set.name,set.color);
      }
      case 'synergy':
        if (gate('synergy', .18)) tone(760, .14, { vol:.045, type:'triangle', to:1140 });
        return scene.add(run.time, type, ...args);
      case 'charge':
        if(gate('charge',.8))play('warn');
        return;
      case 'thunder': play(type);impactShake(5);break;
      case 'venom': play(type);break;
      case 'interrupt':
        play(type); impactShake(6);
        triggerHitstop(42);
        scene.add(run.time,'burst',args[0],'#ffe875');
        return scene.add(run.time,'text',args[0],args[1]?'破招 · 真气 +'+args[1]:'破招','#ffe875');
      case 'parry':
        play(type); impactShake(4);
        triggerHitstop(30);
        scene.add(run.time,'defense',args[0],args[1],args[2],'parry');
        return scene.add(run.time,'text',args[0],args[3]?'招架 · 真气 +'+args[3]:'招架 · 聚气','#9bffed','parry');
      case 'dash': case 'ghost':
        play('dash',args[3]);
        return scene.add(run.time,type,...args);
      case 'form':
        if (args[0]==='rodCrash') { impactShake(3.2); triggerHitstop(22); }
        break;
      case 'execution': {
        const [point, source]=args, angle=Math.atan2(point.y-source.y,point.x-source.x);
        play(type);
        impactShake(4.5,Math.cos(angle),Math.sin(angle));
        triggerHitstop(38);
        scene.add(run.time,type,...args);
        return scene.add(run.time,'text',point,'斩杀','#ffe29a','execution');
      }
      case 'warning': play('warn'); return;
      case 'technique':
        play('attack',heroes[args[2]].id);
        if (args[2]===run.s.team[run.s.active].index) scene.add(run.time,'text',args[1],args[0],heroes[args[2]].color);
        return;
      case 'special':
        play('ult',args[2]); impactShake(6);
        return notice(run.hero.name+' · '+args[0]);
      case 'chainCast': {
        const [point,index,title,final,quick]=args;
        const hero=heroes[index];
        if(index===run.s.team[run.s.active].index) {
          drawWeapon(hero.id,final,quick);
          scene.add(run.time,'text',point,(final?'觉醒 · ':quick?'快接 · ':'')+title,quick?'#fff48f':hero.color,'chain');
        }
        return scene.add(run.time,type,...args);
      }
      case 'chainHit': {
        const [motion,,,,beat]=args;
        if(beat.active && sound) {
          if(motion==='lotus' || motion==='spring') {
            tone(1270,.31,{type:'sine',vol:.052,to:1190});
            noise(.19,{freq:2150,to:4500,vol:.052,q:1.8});
          } else if(motion==='volley') {
            noise(.15,{freq:1350,to:5200,vol:.09,q:1.43});
          }
        }
        return scene.add(run.time,type,...args);
      }
      case 'impact': {
        const hit=args[1];
        if(hit.tickDamage && !hit.down) return scene.add(run.time,type,...args);
        if(hit.chain) chainContact(hit);
        else play('impact',hit);
        if(hit.down && hit.boss) { impactShake(7.5,hit.dx,hit.dy); triggerHitstop(46); }
        else if(hit.down && hit.elite) { impactShake(4.8,hit.dx,hit.dy); triggerHitstop(34); }
        else if(hit.chain) return scene.add(run.time,type,...args);
        else if(hit.counter) { impactShake(4.5,hit.dx,hit.dy); triggerHitstop(36); }
        else if(hit.active && hit.crit) { impactShake(3.1,hit.dx,hit.dy); triggerHitstop(24); }
        else if(hit.active && (hit.heavy || hit.down)) {
          impactShake(1.85,hit.dx,hit.dy);
          if (hit.heavy) triggerHitstop(14);
        }
        return scene.add(run.time,type,...args);
      }
      case 'slashMulti': {
        const hits=args[2]||2, ang=args[4]||0;
        play('slashMulti',hits);
        impactShake(hits>=4 ? 4.4 : 2.8, Math.cos(ang), Math.sin(ang));
        triggerHitstop(hits>=4 ? 30 : 20);
        return scene.add(run.time,type,...args);
      }
      case 'cleave':
        impactShake(args[2]>=5?5.5:3.4); play('cleave',args[2]);
        triggerHitstop(args[2]>=4?32:22);
        return scene.add(run.time,type,...args);
      case 'sfx': return play(args[0],args[1]);
    }
    scene.add(run.time,type,...args);
  }
  function controls() {
    const full=!!document.fullscreenElement;
    $('controls').innerHTML=(run?button('speed',speed+'×','round'):'')+
      round('help','book','守关手册')+round('sound',sound?'sound':'mute',sound?'关闭音效':'打开音效')+
      (document.fullscreenEnabled?round('full',full?'back':'full',full?'退出全屏':'全屏'):'')+
      (run?round('pause','stop','暂停'):'');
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
    resetMoveJoy();
    overlay=name; $('overlay').hidden=!name; $('overlay').replaceChildren(); $('notice').hidden=true;
    for(const el of [$('home'),$('controls'),$('hud')]) el.inert=!!name;
    previous=performance.now();
  }
  function show(name,title,html,wide=false,locked=false,fit=false) {
    panel(name);
    $('overlay').innerHTML=`<article class="paper ${wide?'wide':''} ${fit?'fit':''}"><header class="row spread"><h2 id="panel-title">${title}</h2>${locked?'':round('close','close','返回')}</header>${html}</article>`;
    $('overlay').querySelector('button:enabled')?.focus({preventScroll:true});
  }
  function syncStanceUi(x=run?run.s.anchorX:anchorX) {
    const cur=Math.round(x);
    const apply=box=>{
      if(!box)return;
      box.querySelectorAll('[data-do="stance"]').forEach(btn=>{
        const v=Number(btn.dataset.key);
        const on=v===24 ? cur<=44 : v>=112 ? cur>=112 : cur>44 && cur<112;
        btn.setAttribute('aria-pressed',String(on));
      });
      const r=box.querySelector('input[type="range"]');
      if(r && Number(r.value)!==cur) r.value=String(cur);
      const val=box.querySelector('.stance-val');
      if(val) val.textContent=stanceName(cur);
    };
    apply($('lobby-stance'));
    apply($('overlay')?.querySelector('.stance-inline'));
  }
  function setStance(x,silent=false) {
    anchorX=Math.max(CM.ANCHOR_MIN_X,Math.min(CM.ANCHOR_MAX_X,Math.round(Number(x)||CM.DEFAULT_ANCHOR_X)));
    write('anchorX',anchorX);
    if(run) run.setAnchor(anchorX);
    syncStanceUi(anchorX);
    if(!silent) play('click');
  }
  function stanceControlHtml(x) {
    const cur=Math.round(x);
    return `<div class="stance-inline row spread" role="group" aria-label="调整阵位">
      <span>阵位 · <b class="stance-val">${stanceName(cur)}</b></span>
      <div class="row stance-btns">
        <button type="button" data-do="stance" data-key="24" aria-pressed="${cur<=44}">靠左</button>
        <button type="button" data-do="stance" data-key="86" aria-pressed="${cur>44&&cur<112}">中间</button>
        <button type="button" data-do="stance" data-key="122" aria-pressed="${cur>=112}">靠前</button>
        <input type="range" class="stance-slider" min="${CM.ANCHOR_MIN_X}" max="${CM.ANCHOR_MAX_X}" step="2" value="${cur}" aria-label="微调阵位">
      </div></div>`;
  }
  const percent=n=>Math.round(n*100)+'%';
  const levelTip=d=>CM.chiefTactics(d.level).label+' · 兵血 '+percent(d.health)+' · 伤害 '+percent(d.damage)+' · 出兵 '+percent(d.pace)+' · 移速 '+percent(d.speed);
  function lobbyOptions() {
    const {best}=record();
    label('levels',difficulty.name+' ▾');
    label('difficulty-tip',cleared===difficulties.length?'20 关已通关':CM.chiefTactics(difficulty.level).label+' · 12 分钟');
    syncStanceUi(anchorX);
    $('actions').innerHTML=button('start','点灯守关'+icon('next'),'primary');
    const mode=config?.dataset.label || '';
    label('best',[mode,best?difficulty.name+' · 最长守关 '+seconds(best):''].filter(Boolean).join(' · '));
  }
  function difficultyMenu() {
    cleared=Math.max(cleared,savedClears());
    const grid=difficulties.map((d,i)=>{
      const locked=d.level>cleared+1;
      const state=locked?'未解锁':d.level<=cleared?'已通关':'可挑战';
      return '<button type="button" data-do="difficulty" data-key="'+i+'" aria-pressed="'+(d===difficulty)+'"'+
        (locked?' disabled':' title="'+levelTip(d)+'"')+'><b>'+d.name+'</b><small>'+state+'</small></button>';
    }).join('');
    show('difficulty','选择守关难度', '<div class="level-grid">'+grid+'</div><p class="level-tactics">守满 12 分钟通关并解锁下一级 · 难度 6 起二连，11 起变招，16 起二阶段三连，20 开场三连。</p>',true,false,true);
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
    $('selected').innerHTML=`<em>${h.school}</em> ${h.name}`;
    label('description',`【${h.passive.name}】${h.art}`);
    label('opening-goal',openingAttacks[h.id]);
    $('opening-goal').title='';
    $('roster').innerHTML=heroes.map((hero,i)=>`<button data-do="pick" data-key="${i}" aria-pressed="${selected===i}" title="${hero.name} · ${roles[i]}">${face(hero)}<span>${hero.school}</span></button>`).join('');
    lobbyOptions();
    controls();
  }
  function enter() {
    if (difficulty.level>cleared+1) return;
    cancelAnimationFrame(frame); panel(''); speed=1; lastImpact=-1; hitstop=0; lastHitstop=-1; cursor=null; scene.clear();
    clearTimeout(levelId); $('level-up').hidden=true;
    run=new Run(selected,emit,difficulty.id,anchorX);
    anchorX=run.s.anchorX;
    label('rank',run.difficulty.name);
    $('home').hidden=true; $('stage').className='playing'; $('hud').hidden=false;
    scene.resize(); controls(); party(); meters(); play('open'); ambientStart();
    if(!document.fullscreenElement) fullscreen(true);
    notice('方向键或摇杆走位 · 技能自动施放');
    previous=performance.now(); delta=0; frame=requestAnimationFrame(loop);
  }
  const RING_CIRC=116.24;
  function setRing(el,ratio) {
    const pct=Math.max(0,Math.min(100,Math.round(ratio*100)));
    if (el.dataset.ring===String(pct)) return;
    el.dataset.ring=String(pct);
    const fill=el.querySelector('.cd-fill');
    if (fill) fill.style.strokeDashoffset=(RING_CIRC*(1-pct/100)).toFixed(2);
  }
  function party() {
    const castsEl=$('casts');
    if (castsEl.dataset.hero!==run.hero.id || castsEl.children.length!==run.hero.skills.length) {
      castsEl.dataset.hero=run.hero.id;
      castsEl.innerHTML=run.hero.skills.map((skill,i)=>{
        const spec=run.skillInfo(i);
        const help=spec.name+' '+spec.rank+' 级　'+skillInfo(skill,spec);
        return '<div class="cast" data-cast="'+i+'" title="'+help+'" aria-label="'+help+'">'+
          '<svg class="cd-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="cd-track" cx="20" cy="20" r="18.5"/><circle class="cd-fill" cx="20" cy="20" r="18.5"/></svg>'+
          skillIcon(skill.id)+'<span></span><em class="rank">'+spec.rank+' 级</em><small>'+spec.name+'</small></div>';
      }).join('');
    }
    $('stage').style.setProperty('--hero',run.hero.color);
  }
  function meters() {
    const s=run.s, h=run.h, t=run.time, maxOil=run.maxOil;
    label('money',s.gold); label('oil',s.oil+' / '+maxOil); fill($('oil-fill'),s.oil/maxOil);
    label('timer',seconds(Math.ceil(run.remaining))); label('tally','击败 '+s.kills+'　渡船 '+s.docked);
    const meter=$('hit-series'), series=s.series;
    meter.hidden=!(series && series.hits>=3 && series.until>s.tick);
    if (!meter.hidden) {
      const hits=series.hits, rank=hits>=40?'S':hits>=20?'A':hits>=10?'B':'C';
      const number=meter.querySelector('b');
      label('sweep-count',series.swept?'七星斩 ×'+series.swept:'');
      const summary=rank+' · '+Math.round(series.damage)+' 伤害';
      if (number.textContent!==String(hits) || meter.querySelector('small').textContent!==summary) {
        number.textContent=hits;
        meter.dataset.rank=rank;
        meter.querySelector('small').textContent=summary;
        if (!reduced.matches && gate('count-pop',.09)) {
          number.animate([{transform:'scale(1.26) rotate(-5deg)'},{transform:'scale(1)'}],{duration:130});
        }
      }
      meter.lastElementChild.style.transform='scaleX('+((series.until-s.tick)/CM.CHAIN.hits)+')';
    }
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
    label('lv',run.hero.name+' · '+h.level+' 级');
    // 武功按钮状态
    const martialTotal=Object.values(s.martials||{}).reduce((a,b)=>a+b,0);
    const armoryBtn=$('armory');
    armoryBtn.classList.toggle('spare',false);
    armoryBtn.style.setProperty('--tier','#cfd8dc');
    label('weapon-title','武功');
    label('weapon-state',martialTotal?'武功 '+martialTotal+'重':'武功');
    // 门派专属被动状态胶囊（精简文案，减少右侧画面遮挡）
    const chip=$('passive-chip'), sid=run.hero.id;
    let chipText='', chipHot=false;
    if (sid==='wudang') {
      const marks=s.enemies.reduce((n,e)=>n+(e.hp>0&&(e.swordMarkEnd||0)>t?(e.swordMark||0):0),0);
      chipText=h.empowered?'强化御剑':marks?'剑印 ×'+marks:'太极剑印';
      chipHot=h.empowered || marks>=3;
      if (run.p.swordMark || run.p.united) {
        chipText=['直刺','弧斩','拔剑'][h.swings%3]+(marks?' · 印×'+marks:'');
        chipHot=h.swings%3===2 || h.empowered;
      }
    } else if (sid==='shaolin') {
      const zen=Math.floor(h.passive||0);
      const riposte=h.riposteUntil>t;
      const nextQuake=(run.p.quake || run.p.roar) && (h.swings+1)%(run.p.roar?2:3)===0;
      chipText=riposte?'伏虎反击 '+(h.riposteUntil-t).toFixed(1)+'s':zen>=100?'金刚怒目!':nextQuake?'下棍震地 · 禅'+zen:'禅意 '+zen;
      chipHot=riposte || zen>=100 || nextQuake;
    } else if (sid==='tang') {
      const rapid=Math.max(0,(h.rapidUntil||0)-t);
      chipText=rapid>0?'疾攻 '+rapid.toFixed(1)+'s':'千机剧毒';
      chipHot=rapid>0;
    } else if (sid==='emei') {
      const marks=s.enemies.reduce((n,e)=>n+(e.hp>0&&(e.lotusMarkEnd||0)>t?(e.lotusMark||0):0),0);
      const nextRoots=(run.p.bloom || CM.hasWeapon(run.p,'jadeflute')) && (h.swings+1)%4===0;
      chipText=nextRoots?'下击莲根':marks?'花印 ×'+marks:'青莲花绽';
      chipHot=marks>=2 || nextRoots;
    } else if (sid==='beggar') {
      const dr=h.passive||0;
      const nextRam=run.p.dragon && (h.swings+1)%4===0;
      chipText=(h.dragonReady?'亢龙 · ':nextRam?'下棒撞 · ':'')+'醉意 ×'+dr+(t<=(h.comboUntil||0)&&h.comboChain>0?' · '+(h.comboChain+1)+'段':'');
      chipHot=h.dragonReady || dr>=3 || nextRam;
    } else if (sid==='spear') {
      const av=Math.max(0,(h.fireAvatar||0)-t);
      const nextPierce=run.p.fury && (h.swings+1)%3===0;
      chipText=av>0?'圣火 '+av.toFixed(1)+'s':h.charged?'战意就绪':nextPierce?'下枪贯阵':'圣火焚天';
      chipHot=av>0 || h.charged || nextPierce;
    }
    chip.hidden=!chipText;
    chip.classList.toggle('hot',chipHot);
    label('passive-chip',chipText);
    const opening=!!s.openingCache;
    const book=$('codex');
    book.classList.toggle('arrived',opening);
    book.title=opening?'开卷三选一 · B':'秘籍 · B';
    fill($('xp-fill'),h.xp/CM.need(h.level));
    $('build').title=run.hero.name+' · 经验 '+h.xp+' / '+CM.need(h.level);
    const time=s.bossAt-t;
    const bossDue=time<=8 && s.bossAt<CM.ROUND_TICKS*STEP;
    const troopPause=Math.ceil(s.troopsResumeAt-t);
    $('warning').hidden=!bossDue && troopPause<=0;
    if (bossDue) label('warning','首领将至 · '+foes[run.chief].name+'　'+Math.ceil(time)+' 秒');
    else if (troopPause>0) label('warning','敌军增援暂停 · '+troopPause+' 秒');
    const guarding=run.parrying(), available=run.canParry();
    const threat=available && run.incomingStrike();
    const chief=(threat?.boss ? threat : null) || s.enemies.find(e=>e.boss&&e.cast&&e.hp>0) || s.enemies.find(e=>e.boss&&e.hp>0);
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
      const tech=casting ? (CM.chiefChainLabel(chain)||'蓄力')+' · '+casting.name+'　'+Math.max(.1,chief.cast-t).toFixed(1)+' 秒'+(timely?' · 可招架':'')
        : timely ? '普攻将至 · 可招架' : '下一招 · '+run.nextChiefMove(chief).name;
      label('boss-tech',tech);
      $('boss-wind').hidden=!casting;
      if (casting) fill($('boss-wind-fill'),(chief.cast-t)/(chief.cast-casting.start));
      fill($('boss-fill'),chief.hp/chief.max);
    }
    const follow=run.pursuitStep(), dash=$('dash'), pursuit=$('pursuit');
    const carrying=run.carriedWhirl();
    const dashRemain=Math.max(0,h.dashAt-t);
    label('dash-label',carrying?'带摔':follow?'追锋':'踏风');
    label('cd',follow ? follow+'/'+PURSUIT.followups : dashRemain>0 ? dashRemain.toFixed(1) : '');
    dash.classList.toggle('pursuing',!!(follow || carrying));
    const dashDisabled=!run.canDash();
    if (dash.disabled!==dashDisabled) dash.disabled=dashDisabled;
    setRing(dash,follow || carrying || dashRemain<=0 ? 1 : 1-dashRemain/Math.max(.1,run.p.cool));
    const pursuitLeft=carrying ? (carrying.start-s.tick)/(carrying.start-carrying.born) :
      follow ? (h.pursuit.until-t)/PURSUIT.window : 0;
    pursuit.hidden=!carrying && (!run.canPursue(h) || (!follow && !s.enemies.some(e=>run.pursuitMark(e))));
    pursuit.classList.toggle('charged',!!(follow || carrying));
    label('pursuit-label',carrying ? '踏风带摔 · 选落点' : follow ? '再踏风 · 穿过下一道剑印' : '踏风穿过剑印可追锋');
    pursuit.style.setProperty('--pursuit-left',percent(pursuitLeft));
    const parry=$('parry'), remaining=(h.parryReady-s.tick)*STEP, parryCool=Math.max(.1,PARRY.cooldown*STEP);
    const parryDisabled=!available;
    if (parry.disabled!==parryDisabled) parry.disabled=parryDisabled;
    parry.classList.toggle('timely',!!threat);
    parry.classList.toggle('guarding',guarding);
    const parryHint=threat ? '招架 · '+foes[threat.kind].name+'即将出招' : '招架 · 抵挡精英与首领直击';
    if (parry.title!==parryHint) parry.title=parryHint;
    setRing(parry,guarding || available ? 1 : remaining>0 ? 1-remaining/parryCool : 0);
    label('parry-label',guarding ? (h.parryHit?'已挡':'架势') : threat?'招架!':'招架');
    label('parry-cd',guarding||!h.hp?'':remaining>0?(Math.ceil(remaining*10)/10).toFixed(1):h.invuln>t?'护体':'');
    const focus=$('focus-qi');
    focus.hidden=h.focusEnd<=s.tick;
    const specs=run.hero.skills.map((_,i)=>run.skillInfo(i));
    const mastery=$('school-state'), style=run.p.schoolStyle;
    const echo=h.schoolEcho?.id===style?.id && h.schoolEcho?.until>t ? h.schoolEcho : null;
    mastery.hidden=!h.hp || !style;
    if (!mastery.hidden) {
      const spec=specs[style.slot];
      const ready=style.id==='array_yin' && spec.anchor ? '阵心锁定' : style.id==='wheel_lance' && spec.source ? '借轮起针' : '';
      mastery.classList.toggle('ready',!!echo || !!ready);
      const cue={'sword_return':'回剑','drunk_return':'折返','wheel_lance':'借轮','dragon_spot':'借势'};
      label('school-state',echo?cue[style.id]+' · '+(echo.until-t).toFixed(1)+'s':ready || style.name);
    }
    const chain=run.chainArt(), cue=run.chainCue(), combo=$('chain-state');
    const next=cue?.slot, final=next===3, ticksLeft=cue ? cue.until-s.tick : 0;
    const availableNext=cue && run.canCast(next) && !specs[next].backStep;
    const wake=final && h.skillRanks[3]>=CM.CHAIN.ultRank ? CM.awakeningFor(run.hero,chain) : null;
    const bonus=cue?.extra;
    const sweep=cue?.enhanced && run.sevenStars();
    const quick=availableNext && !final && run.isManual() && ticksLeft>=CM.CHAIN.window-CM.CHAIN.quick;
    combo.hidden=!h.hp || !cue;
    combo.classList.toggle('live',!!cue);
    combo.classList.toggle('quick',!!quick);
    combo.classList.toggle('awake',!!(wake && availableNext));
    const nextHint=!availableNext ? final?'待蓄气':'待冷却' : sweep ? '七星斩' : final ? '觉醒' : quick ? '快接' : '接招';
    const hint=bonus!==undefined ? chain.follow+(wake && availableNext?' / 绝技觉醒':'') :
      nextHint+' · '+(wake?.name || specs[next]?.name || '')+(cue?.enhanced?'·极':'');
    label('chain-state',cue ? hint+' '+(Math.ceil(ticksLeft*STEP*10)/10).toFixed(1)+'s' : '');
    if (cue) combo.style.setProperty('--left-time',percent(ticksLeft/(final?CM.CHAIN.awaken:CM.CHAIN.window)));
    $('skill-status').hidden=chip.hidden && focus.hidden && mastery.hidden && combo.hidden;
    if (!focus.hidden) label('focus-qi','聚气 '+Math.ceil((h.focusEnd-s.tick)*STEP)+' 秒');
    const casts=$('casts').children;
    const ultReq=run.p.keystone==='endless_qi'?75:100;
    for (let i=0;i<casts.length;i++) {
      const el=casts[i], spec=specs[i];
      const follow=i===bonus, remaining=i===3 || follow ? 0 : Math.max(0,h.cooldowns[i]-t);
      const text=spec.backStep?'折返':i===3 ? (h.qi>=ultReq?'':Math.floor(h.qi)+'%') : remaining>0 ? remaining.toFixed(1) : '';
      const meter=el.querySelector('span');
      if (meter.textContent!==text) meter.textContent=text;
      const rk=el.querySelector('.rank');
      const rkText=follow?'追式':i===3 && cue?.enhanced?sweep?'七星斩':'极意':spec.rank+' 级';
      if (rk.textContent!==rkText) rk.textContent=rkText;
      const title=el.querySelector('small'), awakened=i===3 && wake && availableNext;
      const skillName=follow ? chain.follow : awakened ? wake.name : spec.name;
      el.classList.toggle('awake',!!awakened);
      el.classList.toggle('relic-follow',follow);
      if (title.textContent!==skillName) title.textContent=skillName;
      const help=(follow ? chain.follow+' · '+chain.echo+' ' : awakened ? wake.name+' · '+wake.tip+' ' : '')+spec.name+' '+rkText+'　'+skillInfo(run.hero.skills[i],spec);
      if (el.title!==help) {
        el.title=help;
        el.setAttribute('aria-label',help);
      }
      el.classList.toggle('school-cast',!!(spec.school || spec.spentEcho));
      el.classList.toggle('cooling',!run.canCast(i));
      el.classList.toggle('next-cast',follow || i===next && availableNext && (!final || !!wake));
      setRing(el,spec.backStep ? 1 : i===3 ? Math.min(1,h.qi/ultReq) : 1-remaining/Math.max(.1,spec.cooldown));
    }
  }
  function cursorAim(spec,point) {
    const source=spec.source || run.h;
    const dx=point.x-source.x, dy=point.y-source.y;
    return {angle:Math.atan2(dy,dx),power:Math.min(1,Math.hypot(dx,dy)/(spec.aimRange || spec.reach))};
  }
  function loop(now) {
    if(!run)return;
    const before=run.s.tick;
    if(!overlay) {
      const raw=Math.min(.2,Math.max(0,(now-previous)/1000));
      // 只扣掉实际停顿的毫秒数，低帧率下也保留本帧剩余时间。倍速下一旦击中先呈现接触帧。
      const held=Math.min(hitstop,raw);
      hitstop-=held;
      delta+=(raw-held)*speed;
      while (!hitstop && delta>=STEP && !run.ended && !run.h.skillPoints) {
        run.step();
        delta-=STEP;
      }
      if(before!==run.s.tick)meters();
    }
    previous=now;
    // 拖动追式或觉醒时若错过窗口，取消这次出手，避免退化成普通招式消耗真气或冷却。
    if (aiming && (aiming.cue && aiming.cue!==run.chainCue() || !(aiming.dash ? run.canDash() : run.canCast(aiming.slot)))) cancelAim();
    let preview=null;
    if (aiming && !aiming.cancel) {
      if (aiming.dash) {
        const destination=run.dashTarget(null,aiming.stick);
        const mark=run.dashMark(run.h,destination);
        preview={destination,mark};
        label('cast-hint',run.carriedWhirl() ? '松手带摔' : mark && run.canExecute(mark) ? '松手斩杀' : mark ? '松手追锋' : aiming.stick ? '松手踏风' : '踏风 · 拖动选择方向');
      } else {
        const skill=run.skillInfo(aiming.slot), areas=run.aimSkill(aiming.slot,aiming.stick,skill);
        const target=skill.focusIntro && skill.id!=='heal' ? run.focusEnemy(areas) : null;
        const guide=run.chaseAim(skill,aiming.stick);
        preview={skill,areas,target,guide};
        if (skill.guide) label('cast-hint',guide?.foe ? '首击锁定 · 松手追击' : '拖向敌人选首击 · 松手自动索敌');
        else if (skill.shape==='ally') label('cast-hint',skill.name+' · 松手选定 '+heroes[areas[0].target].name);
        else if (skill.focusIntro) label('cast-hint',skill.name+' · '+(target?'已锁定 '+foes[target.kind].name:'落点内锁定一人'));
      }
    }
    if (!overlay && !aiming && cursor && run.isManual() && run.chainCue()?.link && run.canCast(3)) {
      const skill=run.skillInfo(3);
      if (skill.aimable) {
        const stick=cursorAim(skill,cursor);
        preview={skill,areas:run.aimSkill(3,stick,skill),guide:run.chaseAim(skill,stick),highlightOnly:true};
      }
    }
    if (!overlay) scene.draw(run,now/1000,run.ended?0:Math.min(STEP,delta),preview);
    if (run.ended) return end();
    if (!overlay && run.h.skillPoints) {
      delta=0;
      skillUpgradeMenu();
    }
    frame=requestAnimationFrame(loop);
  }
  function end() {
    const result=record();
    result.best=Math.max(result.best,Number(read(bestKey(difficulty.id)))||0,Math.floor(run.time));
    write(bestKey(difficulty.id),result.best);
    cleared=Math.max(cleared,savedClears());
    const won=run.cleared, next=difficulties[difficulty.level];
    const unlocked=won && difficulty.level===cleared+1;
    if (unlocked) cleared=difficulty.level;
    const savedClear=!won || savedClears()>=cleared || write('campaign:cleared',cleared);
    const detail=unlocked ? (next?'已解锁 '+next.name:'20 关全部通关') : won?'守城成功':'城灯熄灭，整军再战';
    const advance=won && next && next.level<=cleared+1;
    // 结算重开页强制紧凑一屏，手机横屏/竖屏无需任何滚动即可浏览战报并一键重开！
    show('end',(won?'守关成功 · ':'守关失败 · ')+difficulty.name,`<div class="end-fit">
      <div class="end-top row spread"><span class="end-note">${detail}${savedClear?'':'（存档受限）'}</span><strong class="end-time">${seconds(run.time)}</strong></div>
      ${battleReport()}
      <div class="row buttons end-actions">${button('home','返回关外','outlined')}${button('again','再守一局',advance?'outlined':'primary')}
      ${advance?button('next','挑战 '+next.name,'primary'):''}</div></div>`,true,true,true);
  }
  const count=n=>Math.round(n).toLocaleString('zh-CN');
  function battleReport() {
    const {s,h,hero}=run;
    const routes=[...CM.chainArts[hero.id],...hero.schoolStyles.map(style=>style.art)]
      .filter(a=>h.routeStats?.[a.id]).map(a=>({a,...h.routeStats[a.id]}));
    const record=routes.length ? `<details class="route-report">
      <summary>连招战报　觉醒 ${routes.reduce((sum,r)=>sum+r.wakes,0)} 次　七星斩 ${routes.reduce((sum,r)=>sum+r.swept,0)} 人</summary>
      <table><thead><tr><th>门派 · 连招</th><th>接招</th><th>追式</th><th>觉醒</th><th>七星斩</th></tr></thead>
      <tbody>${routes.map(r=>`<tr><th>${hero.school} · ${r.a.name}</th><td>${r.links}</td><td>${r.a.wake?r.extras:'—'}</td><td>${r.wakes}</td><td>${r.a.wake?r.swept:'—'}</td></tr>`).join('')}</tbody></table>
      </details>`:'';
    const contribution=`<article class="mini-contrib">
      <div class="row mc-head">${face(hero)}<b>${hero.name}</b><small>${h.level} 级</small></div>
      <div class="mc-nums"><span>输出 <b>${count(h.damage)}</b></span><span>击败 <b>${h.kills}</b></span><span>治疗 <b>${count(h.healing)}</b></span><span>承伤 <b>${count(h.taken)}</b></span><span>抵挡 <b>${count(h.blocked+h.parryBlock)}</b></span></div>
    </article>`;
    const volumes=s.books.reduce((sum,rank)=>sum+rank,0), sets=s.bookUses.reduce((sum,n)=>sum+n,0);
    return `<div class="end-kpi"><span>击败 <b>${s.kills}</b></span><span>首领 <b>${s.bosses}</b></span><span>渡船 <b>${s.docked}</b></span><span>秘籍 <b>${volumes}</b></span><span>最高连击 <b>${s.bestHits||0}</b></span><span>最高连斩 <b>${s.comboBest}</b></span>${sets?`<span>合卷触发 <b>${sets}</b></span>`:''}</div>
      <div class="mini-contribs">${contribution}</div>
      ${record}`;
  }
  function codex(ledger=false) {
    const s=run.s, offer=s.openingCache;
    const learnedChips=books.map((book,i)=>s.books[i]?`<span class="relic-chip" style="--rc:#ffcf59" title="${book.tip(s.books[i])}">${book.name} ${s.books[i]}重</span>`:'').join('');
    if(offer&&!ledger) {
      const options=offer.options.map(id=>{
        const book=books[id], rank=s.books[id]+1, group=Math.floor(id/2), set=bookSets[group];
        const current=bookSetRank(s.books,group), next=set?Math.min(2,rank,s.books[id^1]):0;
        const unlock=next>current;
        const pairing=!set?'':unlock?`${next===2?'升为二阶':'即刻成套'} · ${set.name}`:
          current?`${set.name} · ${current===2?'二阶':'已成套'}`:`${set.name} · 搭${books[id^1].name}`;
        const detail=set?`<small class="scroll-set" title="${set.stages[Math.max(0,next-1)]}">${pairing}${unlock?`<em>${set.stages[next-1]}</em>`:''}</small>`:'';
        return `<button data-do="study" data-key="${id}" class="scroll book-${id}${unlock?' forming':''}">
          <small>${book.kind}</small><strong>${book.name}</strong><span>${book.tip(rank)}</span>
          ${detail}<b>${rank>1?'升至 '+rank+' 重':'习得'}</b></button>`;
      }).join('');
      show('cargo','开卷奖励 · 三选一',`
        <div class="reading row spread"><span>存银 <b>${s.gold}</b> 两</span>${button('ledger','秘籍册 '+icon('next'),'text-btn')}</div>
        <div class="volumes">${options}</div>
        <div class="buttons row spread">${offer.rerolled?'':button('reroll','免费换选 1 次','outlined')}${button('close','暂存','outlined')}</div>`,true,false,true);
      return;
    }
    const sets=bookSets.map((set,i)=>{
      const level=bookSetRank(s.books,i), a=i*2, b=a+1;
      const detail=level ? `第 ${level} 阶 · 触发 ${s.bookUses[i]} 次` : '凑齐两卷成套';
      return `<article class="book-set${level?' active':''}" style="--set:${set.color}">
        <strong>${set.name}</strong><small>${books[a].name}${s.books[a]} · ${books[b].name}${s.books[b]}</small>
        <small>${detail}</small><p>${set.stages[level===2?1:0]}</p></article>`;
    }).join('');
    show('ledger','秘籍册 · 存银 '+s.gold+' 两',`
      <div class="book-sets" aria-label="秘籍合卷">${sets}</div>
      <div class="relic-bag compact-bag"><small class="bag-lbl">秘籍 (${s.books.reduce((sum,rank)=>sum+rank,0)} 卷)</small>${learnedChips||'<small>累计击败 '+STARTER_KILLS+' 人即可开卷</small>'}</div>
      <div class="buttons row compact-btns">${offer?button('codex','返回选卷','primary'):''}${button('close','继续守关','outlined')}</div>`,true,false,true);
  }
  function openArmory() {
    return armory(0);
  }
  function armory() {
    if (!run) return;
    const s = run.s, h = s.team[0], hero = heroes[h.index];
    const tabs = `<span class="row"><b>${hero.school} · ${hero.name}</b> <small>${h.level} 级</small></span>`;
    const martialRollFee = CM.martialRollCost(s.martialRolls);
    const learnedHtml = Object.entries(s.martials || {}).filter(([, r]) => r > 0).map(([id, r]) => {
      const m = CM.martialCatalog.find(item => item.id === id);
      return m ? `<span class="relic-chip" style="--rc:${m.color}" title="${m.tip}">《${m.name}》${r}重</span>` : '';
    }).join('');
    const offers = (s.martialShop || []).map((id, idx) => {
      const m = CM.martialCatalog.find(item => item.id === id);
      if (!m) return '';
      const rank = s.martials?.[id] || 0;
      const cost = CM.martialBuyCost(m, rank);
      const canBuy = rank < CM.MAX_MARTIAL_RANK && s.gold >= cost;
      return `<div class="martial-card" style="--mc:${m.color}">
        <div class="row spread"><div><span class="rarity-pill">${m.tier}</span> <strong>《${m.name}》</strong>${rank ? ` <span class="lv-pill">${rank}重</span>` : ''}</div><b class="gear-price">${cost}两</b></div>
        <p>${m.tip}</p>
        <button data-do="buy-martial" data-key="${idx}" class="${canBuy ? 'primary' : 'outlined'}" ${canBuy ? '' : 'disabled'}>${rank ? `升至 ${rank + 1}重 (${cost}两)` : `习得 (${cost}两)`}</button>
      </div>`;
    }).join('');
    const body = `<div class="row spread pane-subbar"><div class="relic-bag compact-bag">${learnedHtml || `<small>${CM.martialCatalog.length} 门江湖武功</small>`}</div>
      <button data-do="roll-martial" class="primary mini-roll" ${offers && s.gold >= martialRollFee ? '' : 'disabled'}>刷新武功 (${martialRollFee}两)</button></div>
      <div class="triple-grid">${offers || `<small>${CM.martialCatalog.length} 门江湖武功已全部升至五重。</small>`}</div>`;
    show('armory', '武功', `<div class="armory-bar row spread"><div class="row members">${tabs}</div>
      <div class="row resources"><span>银 <b>${s.gold}</b></span></div></div>
      ${body}`, true, false, true);
  }
  function skillUpgradeMenu() {
    const { h, hero }=run;
    const cards=hero.skills.map((skill,slot)=>{
      const current=run.skillInfo(slot), upgrade=run.skillUpgrade(slot);
      let rank=current.rank+' 级', detail='已满级', stats='';
      if (upgrade) {
        const next=run.skillInfo(slot,h,upgrade.rank);
        rank+=' → '+next.rank+' 级';
        if (upgrade.locked) {
          detail='三个小技能都达到 '+next.rank+' 级后解锁';
        } else {
          const changes=[];
          if (current.power) changes.push('威力 '+percent(current.power)+' → '+percent(next.power));
          if (current.cooldown) changes.push('冷却 '+current.cooldown+' → '+next.cooldown+' 秒');
          if (current.heal) changes.push('疗伤 '+current.heal+'% → '+next.heal+'%');
          if (current.shield) changes.push('护盾 '+current.shield+'% → '+next.shield+'%');
          stats=changes.join(' · ');
          const milestone=next.rank<=3 ? 3 : CM.MAX_SKILL_RANK;
          detail=milestone+' 级 · '+skill['r'+milestone];
        }
      }
      const breakthrough=upgrade && !upgrade.locked && !!skill['r'+upgrade.rank];
      return `<button type="button" class="upgrade-choice${breakthrough?' milestone':''}" data-do="upgrade-skill"
        data-key="${slot}" ${!upgrade || upgrade.locked?'disabled':''}>
        ${skillIcon(skill.id)}<strong>${current.name}</strong><b>${rank}</b>
        ${stats?`<small class="upgrade-stats">${stats}</small>`:''}<small class="upgrade-effect">${detail}</small>
      </button>`;
    }).join('');
    const points=h.skillPoints>1 ? ' · 还可升级 '+h.skillPoints+' 次' : '';
    show('skill-upgrade','升至 '+h.level+' 级',`<p class="upgrade-intro">选择一项技能升级${points}</p><div class="upgrade-grid">${cards}</div>`,false,true,true);
  }
  function pause() {
    if(!run || run.ended)return;
    show('pause','烽火暂歇 · '+run.difficulty.name,`<div class="pause-meta row spread">
        <span>守关 <b>${seconds(run.time)}</b> · 击败 <b>${run.s.kills}</b> · 连斩 <b>${run.s.comboBest||0}</b></span>
        <span>${run.hero.school} 气血 ${Math.ceil(run.h.hp)}/${run.p.max} · 威力 ${run.p.atk} · 射程 ${run.p.range}</span>
      </div>
      ${stanceControlHtml(run.s.anchorX)}
      <div class="pause-grid">
        ${button('close','继续守关','primary')}
        ${button('report','战斗统计','outlined')}
        ${reduced.matches?'<button class="outlined" disabled>已减弱动态</button>':button('shake','震屏 · '+(shake?'开':'关'),'outlined')}
        ${button('give-up','重开或返回','outlined')}
      </div>`,true,false,true);
  }
  function guide() {
    const duration=ticks=>Number((ticks*STEP).toFixed(1));
    const chiefs=CM.chiefMoves.map((moves,i)=>{
      const {opener,follow,counter,near}=CM.chiefChains[i];
      const moveName=id=>CM.chainMoveName(moves.find(move=>move.id===id));
      const condition=near?'侠客靠近':'侠客拉远';
      return '<details><summary>'+foes[i+5].name+'　'+moves.map(move=>move.name.replace('朔夜 · ','')).join(' / ')+
        '</summary><div class="skill-list">'+moves.map(move=>'<p><b>'+move.name+'</b>　'+move.hint+'。</p>').join('')+
        '<p>难度 6 起，'+moveName(opener)+'接'+moveName(follow)+'。难度 11 起，若'+condition+'，第二招会改为'+
        moveName(counter)+'。三连的末段会补上本轮尚未使用的招式。</p></div></details>';
    }).join('');
    show('help','守关手册',`<div class="guide"><h3>城在左，敌自右来</h3>
      <p>侠客独守雁回关。小兵在警戒范围内会追击侠客，否则直奔主城。负伤 ${CM.balance.revive} 秒后归阵。灯油耗尽，守关结束。</p>
      <h3>难度与战绩</h3><p>共有 20 个难度，守满 12 分钟且城灯未灭即通关，首次通关解锁下一级。各关保存通关进度和最佳战绩。离开对局后，再次挑战从新局开始。当前难度的首领打法为「${CM.chiefTactics(difficulty.level).label}」。首领每 ${CM.balance.bossPeriod} 秒来袭，登场后小兵停止增援 ${CM.balance.troopPause} 秒。「${difficulty.name}」档第一阶段每次大招后冷却 ${difficulty.rest} 秒。</p>
      <h3>技能升级</h3><p>侠客每升一级可选一个技能升一级。技能最高 6 级，3 级和 6 级解锁新效果。三个小技能都达到目标等级后，绝技才能升到该等级。</p>
      <h3>单侠守关</h3><p>选定一名侠客独守雁回关。每升一级增加 ${CM.balance.levelHp} 点基础气血和 ${percent(CM.balance.levelPower)} 基础威力。</p>
      ${CM.skillList(run?.hero || heroes[selected], run?.p || CM.attributes(heroes[selected], [], 1), run?.h.skillRanks || [1, 1, 1, 1])}
      <h3>走位与出招</h3><p>拖动左下角摇杆或按方向键走位。门派技能自动施放，底栏显示各招等级和冷却。点击摇杆上方的招架或右下角的踏风可手动应敌。</p>
      <h3>踏风与手动瞄准</h3><p>按住踏风拖动，松手沿预览路径移动，最远 ${CM.balance.dashRange} 格；轻点踏风自动选择方向。穿过蓄力中的首领能打断重击。</p>
      <p>右上可在 1×、2×、3× 速度间切换。</p>
      <h3>门派招式</h3><p>门派武学自动施放。唐门可通过走位接住飞轮，峨眉的莲心为自己疗伤并加护盾，明教的火墙可配合炎枪与引爆。</p>
      <h3>招架与聚气</h3>
      <p>精英和首领即将打中你时，脚下和招架键会亮金光。点「招架」原地防守 ${duration(PARRY.window)} 秒，可挡下他们的直击。普通小兵、幻影和地面余火需要走位躲开。招架期间暂停出招和踏风，冷却 ${duration(PARRY.cooldown)} 秒。</p>
      <p>挡住第一击立即回 ${PARRY.gain} 点基础真气，随后聚气 ${duration(PARRY.duration)} 秒，每秒额外回 ${PARRY.recovery} 点。一次招架可挡多击，回气只触发一次。再次成功会刷新聚气时间。</p>
      <h3>首领招式</h3><p>左上角显示下一招。红色预警标出危险区，外圈收缩条和首领栏提示出招时机，环形招式中央可躲避。气血降至 ${CM.balance.phase2}% 和 ${CM.balance.phase3}% 时首领会加快出招，${foes[10].name}还会追加火区和幻影。难度 6 起会连续出招，每段重新锁定并独立预警。招架可挡住当前一击，踏风穿过蓄力中的首领可以中止整套连招。展开下方首领招式可查看变招条件。</p>
      ${chiefs}
      <h3>银两成长：武功</h3><p>在「武功（W）」中可习得 ${CM.martialCatalog.length} 门江湖武功，每门最高五重。</p>
      <p>击败普通兵、精英、首领分别获得 ${CM.balance.troopGold}、${CM.balance.eliteGold}、${CM.balance.chiefGold} 两，每十连斩另得 ${CM.balance.chainGold} 两。</p>
      <h3>快捷键</h3><p>↑↓←→ 走位，W 武功，B 秘籍，空格暂停，Esc 返回。</p></div>${button('close','知道了','primary')}`,true);
  }
  function action(op,n,stick) {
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
        return enter();
      case 'start': play('click'); return enter();
      case 'stance': setStance(n); return;
      case 'again': return enter();
      case 'give-up':
        return show('leave','结束本局',`<p>当前对局进度将清空。</p><div class="row buttons compact-btns">${button('pause','返回暂停','outlined')}${button('home','返回关外','outlined')}${button('again','重新开局','primary')}</div>`,true,false,true);
      case 'home': return home();
      case 'help': play('open'); return guide();
      case 'sound': sound=!sound;write('sound',sound); if(sound){audioOn();ambientStart();play('click');} else ambientStop(); return controls();
      case 'full': return fullscreen();
      case 'close': play('click'); return panel('');
      case 'armory': play('open'); return openArmory();
      case 'roll-martial':
        if (run.refreshMartialShop()) { meters(); play('click'); armory(); }
        return;
      case 'buy-martial': {
        const res = run.buyMartial(n);
        if (res) { party(); meters(); play('level'); armory(); }
        return;
      }
      case 'upgrade-skill':
        if (overlay!=='skill-upgrade' || !run.upgradeSkill(n)) return;
        meters();
        play('pick');
        if (run.h.skillPoints) return skillUpgradeMenu();
        panel('');
        return notice(run.skillInfo(n).name+'升至 '+run.h.skillRanks[n]+' 级');
      case 'pause': return pause();
      case 'report': return show('report','战斗统计',`<div class="end-fit">${battleReport()}<div class="buttons compact-btns">${button('pause','返回暂停','outlined')}${button('close','继续守关','primary')}</div></div>`,true,false,true);
      case 'shake':
        shake=!shake; write('shake',shake); return pause();
      case 'codex': play('open'); return codex();
      case 'ledger': play('open'); return codex(true);
      case 'reroll':
        if(run.reroll()) { play('pick'); codex(); }
        return;
      case 'study': {
        const group=Math.floor(n/2), beforeSet=bookSetRank(run.s.books,group);
        if(run.study(n)) {
          meters(); play('level');
          const setRank=bookSetRank(run.s.books,group);
          panel('');
          if (setRank>beforeSet) {
            scene.add(run.time,'relight',{x:run.h.x,y:run.h.y},bookSets[group].color);
            notice(bookSets[group].name+' · '+(setRank===2?'升至二阶':'合卷已成'));
          } else notice('习得「'+books[n].name+'」 · '+run.s.books[n]+' 重');
        }
        return;
      }
      case 'speed': speed=speed===1?2:speed===2?3:1; play('click'); return controls();
      case 'automatic': break;
      case 'dash': run.dash(n || null); break;
      case 'parry':
        if (run.parry()) cancelAim();
        break;
      case 'cast': break;
    }
    if(run) meters();
  }
  function isTurned() {
    return getComputedStyle($('stage')).getPropertyValue('--turned').trim()==='1';
  }
  function setJoyVisual(nx,ny,active) {
    const pad=$('move-pad');
    if (!pad) return;
    const len=Math.hypot(nx,ny), radius=Math.max(24,pad.clientWidth*.34);
    pad.classList.toggle('active',active);
    pad.classList.toggle('moving',active && len>=.08);
    pad.style.setProperty('--kx',(nx*radius).toFixed(1)+'px');
    pad.style.setProperty('--ky',(ny*radius).toFixed(1)+'px');
    if (len>=.08) pad.style.setProperty('--joy-deg',(Math.atan2(ny,nx)*180/Math.PI).toFixed(1)+'deg');
  }
  function syncKeyMove() {
    if (moveJoy) return;
    const kx=(moveKeys.has('ArrowRight')?1:0)-(moveKeys.has('ArrowLeft')?1:0);
    const ky=(moveKeys.has('ArrowDown')?1:0)-(moveKeys.has('ArrowUp')?1:0);
    const len=Math.hypot(kx,ky);
    const nx=len?kx/len:0, ny=len?ky/len:0;
    if (run && !overlay) run.setMoveStick(nx,ny);
    setJoyVisual(nx,ny,!!len && !!run && !overlay);
  }
  function resetMoveJoy() {
    const zone=$('move-zone'), pad=$('move-pad');
    if (moveJoy) {
      const {pointer}=moveJoy;
      moveJoy=null;
      if (zone?.hasPointerCapture(pointer)) zone.releasePointerCapture(pointer);
    }
    moveKeys.clear();
    if (run) run.setMoveStick(0,0);
    if (pad) {
      pad.style.left='';
      pad.style.bottom='';
      setJoyVisual(0,0,false);
    }
  }
  function updateMoveJoy(e) {
    if (moveJoy?.pointer!==e.pointerId) return;
    const turned=isTurned();
    const dx=e.clientX-moveJoy.start.x, dy=e.clientY-moveJoy.start.y;
    // 竖握强制横屏时舞台顺时针旋转 90°，将物理屏幕位移换算到舞台视觉方向。
    const sx=turned ? dy : dx, sy=turned ? -dx : dy;
    const distPx=Math.hypot(sx,sy);
    const maxTravel=Math.max(26,moveJoy.radius*.78);
    if (distPx<5) {
      if (run) run.setMoveStick(0,0);
      setJoyVisual(0,0,true);
      return;
    }
    const power=Math.min(1,(distPx-4)/maxTravel);
    const nx=(sx/distPx)*power, ny=(sy/distPx)*power;
    if (run) run.setMoveStick(nx,ny);
    setJoyVisual(nx,ny,true);
  }
  const moveZone=$('move-zone');
  moveZone.addEventListener('pointerdown',e=>{
    if (moveJoy || overlay || !run || e.button!==0) return;
    e.preventDefault();
    e.stopPropagation();
    if (sound) { audioOn(); ambientStart(); }
    moveZone.setPointerCapture(e.pointerId);
    const pad=$('move-pad'), rect=moveZone.getBoundingClientRect(), turned=isTurned();
    const zw=moveZone.clientWidth, zh=moveZone.clientHeight, r=Math.max(32,pad.clientWidth/2);
    const lx=turned ? e.clientY-rect.top : e.clientX-rect.left;
    const ly=turned ? rect.right-e.clientX : e.clientY-rect.top;
    // 动态落点跟随拇指初触位置，边界内钳位防裁切。
    const cx=Math.max(r,Math.min(zw-r,lx));
    const cy=Math.max(r,Math.min(zh-r,ly));
    pad.style.left=cx+'px';
    pad.style.bottom=(zh-cy)+'px';
    moveJoy={pointer:e.pointerId,start:{x:e.clientX,y:e.clientY},radius:r};
    setJoyVisual(0,0,true);
  });
  window.addEventListener('pointermove',updateMoveJoy);
  for (const type of ['pointerup','pointercancel']) {
    window.addEventListener(type,e=>{
      if (moveJoy?.pointer!==e.pointerId) return;
      const pad=$('move-pad');
      moveJoy=null;
      if (moveZone.hasPointerCapture(e.pointerId)) moveZone.releasePointerCapture(e.pointerId);
      if (pad) { pad.style.left=''; pad.style.bottom=''; }
      if (run) run.setMoveStick(0,0);
      setJoyVisual(0,0,false);
      syncKeyMove();
    });
  }
  function cancelAim() {
    if (!aiming) return;
    const {button,pointer}=aiming;
    aiming=null;
    run.aiming=false;
    button.classList.remove('aiming');
    $('stage').classList.remove('aim-active');
    $('cancel-cast').hidden=$('cast-hint').hidden=true;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }
  function updateAim(e) {
    if (aiming?.pointer!==e.pointerId) return;
    const {origin,start,button,aimable}=aiming;
    const end=scene.point(e), dx=e.clientX-start.x, dy=e.clientY-start.y, pixels=Math.hypot(dx,dy);
    if (aimable) {
      // 贴屏边拖动时缩短摇杆行程，右下角的落点技向右、向下也能打满射程；微划 (<12px) 视为轻点自动索敌，避免落点砸脚下打空。
      const roomX=dx ? (dx>0 ? innerWidth-start.x : start.x)*pixels/Math.abs(dx) : Infinity;
      const roomY=dy ? (dy>0 ? innerHeight-start.y : start.y)*pixels/Math.abs(dy) : Infinity;
      const travel=Math.max(18,Math.min(button.clientWidth*.86,roomX-10,roomY-10));
      aiming.stick=pixels<12 ? null : {
        angle:Math.atan2(end.y-origin.y,end.x-origin.x),
        power:Math.min(1,(pixels-8)/travel),
      };
      // 使用战场角度绘制摇杆，竖屏旋转后的舞台也能对齐瞄准方向。
      const offset=(aiming.stick?.power || 0)*Math.min(button.clientWidth*.68,48);
      const angle=aiming.stick?.angle || 0;
      button.style.setProperty('--dx',Math.cos(angle)*offset+'px');
      button.style.setProperty('--dy',Math.sin(angle)*offset+'px');
    } else {
      aiming.stick=null;
    }
    const box=$('cancel-cast').getBoundingClientRect();
    aiming.cancel=e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom;
    $('cancel-cast').classList.toggle('over',aiming.cancel);
    const skill=aiming.dash?null:run.skillInfo(aiming.slot);
    const name=aiming.dash?'踏风':skill.name;
    const prompt=!aimable ? '松手施放 · 滑向右上取消' :
      skill?.guide ? '拖向敌人选首击' : skill?.backStep ? '松手折返' : aiming.stick ? (aiming.dash?'松手踏风':'松手施放') :
        skill?.shape==='ally' ? '以自身为目标' : skill?.school==='carry_mist' ? '拖动选择折返点' :
          skill?.shape==='step' || skill?.shape==='spot' || skill?.school==='cross_wall' ? '松手自动索敌 · 拖动选落点' : '松手自动索敌 · 拖动选方向';
    label('cast-hint',aiming.cancel?'松手取消':name+' · '+prompt);
  }
  let dragButton=null;
  $('skills').addEventListener('pointerdown',e=>{
    const button=e.target.closest('#dash');
    if (!aiming) dragButton=null;
    if (aiming || overlay || !run || !button || button.disabled || e.button!==0) return;
    e.preventDefault();
    if (sound) { audioOn(); ambientStart(); }
    button.setPointerCapture(e.pointerId);
    dragButton=button;
    aiming={dash:true,aimable:button.dataset.aim==='true',slot:-1,cue:null,button,pointer:e.pointerId,origin:scene.point(e),start:{x:e.clientX,y:e.clientY}};
    run.aiming=true;
    button.classList.add('aiming');
    $('stage').classList.add('aim-active');
    $('cancel-cast').hidden=$('cast-hint').hidden=false;
    updateAim(e);
    meters();
  });
  window.addEventListener('pointermove',updateAim);
  window.addEventListener('pointerup',e=>{
    if (aiming?.pointer!==e.pointerId) return;
    updateAim(e);
    const {dash,cancel,stick}=aiming;
    cancelAim();
    if (!cancel && !overlay && dash) {
      run.dash(null,stick);
      meters();
    }
  });
  window.addEventListener('pointercancel',e=>{
    if (aiming?.pointer===e.pointerId) cancelAim();
  });
  const arena=$('arena');
  arena.addEventListener('pointermove',e=>{ if(e.pointerType==='mouse') cursor=scene.point(e); });
  arena.addEventListener('pointerleave',()=>{ cursor=null; });
  for(const event of ['blur','resize']) window.addEventListener(event,()=>{ cursor=null; cancelAim(); resetMoveJoy(); });
  // 按下就判定，等手指抬起会丢掉最后几帧的招架机会。
  $('parry').addEventListener('pointerdown',e=>{
    if (!run || overlay || e.button!==0 || !run.canParry()) return;
    e.preventDefault();
    action('parry');
  });
  $('stage').addEventListener('click',e=>{
    if (aiming || e.target.closest('#move-zone')) return;
    if(sound){audioOn();ambientStart();}
    const el=e.target.closest('[data-do]');
    if (e.detail && (el===$('parry') || el===$('dash'))) return;
    if(el&&!el.disabled)action(el.dataset.do, Number(el.dataset.key));
  });
  $('stage').addEventListener('input',e=>{
    if(e.target.matches('#stance-range,.stance-slider')) setStance(e.target.value,true);
  });
  document.addEventListener('keyup',e=>{
    if (moveKeys.delete(e.code)) syncKeyMove();
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if (run && !overlay && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault();
      moveKeys.add(e.code);
      syncKeyMove();
      return;
    }
    if (aiming) { if (e.key==='Escape') cancelAim(); return; }
    if(sound){audioOn();ambientStart();}
    if(overlay) {
      if (overlay!=='end' && overlay!=='skill-upgrade' && (e.key==='Escape'||e.code==='Space'&&overlay==='pause')) {
        e.preventDefault();
        panel('');
      }
      return;
    }
    if(!run)return;
    if (e.code==='Space' && e.target.closest?.('button')) return;
    const key={KeyW:'armory',KeyB:'codex',Space:'pause',Escape:'pause'}[e.code];
    if(key){e.preventDefault();action(key);}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.s.oil&&!overlay)pause();});
  home();
})();
