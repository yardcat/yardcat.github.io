(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, foes, Run, STEP, MAX_OIL, duos, books, bookSets, bookSetRank, STARTER_KILLS, difficulties, PARRY, PURSUIT } = CM;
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
  const castKeys=['A','S','D','E'];
  const sequence=art=>castKeys[art.first]+' → '+castKeys[art.next];
  const signatureNode=4+CM.CHAIN.style;
  // 四个键的点亮条件和实际消耗分开，遗物看是否拥有，不要求第三招再练到二阶。
  CM.routeKeys=(a,h,owned)=>{
    const key=(slot,ready,label)=>`<span class="${ready?'lit':''}"><kbd>${castKeys[slot]}</kbd>${label}</span>`;
    return `<div class="route-keys">
      ${key(a.first,h && h.skillRanks[a.first]>=CM.CHAIN.rank,'起手')}
      ${key(a.next,h && h.skillRanks[a.next]>=CM.CHAIN.rank,'接招')}
      ${key(a.extra,owned,a.follow)}
      ${key(3,h && h.skillRanks[3]>=CM.CHAIN.ultRank,'觉醒')}
    </div>`;
  };
  CM.chainGuide=(hero,h,style=h && CM.activeStyle(hero,h.learned,h.schoolStyle))=>{
    const current=h && CM.chainAt(hero,CM.activeStyle(hero,h.learned,h.schoolStyle),h.chainIndex);
    return `<details class="attack-lessons"><summary>连招与觉醒 · ${CM.awakeningFor(hero,current).name}</summary>
      ${CM.chainOptions(hero,style).map(a=>`<p><b>${sequence(a)} · ${a.name}${current===a?'　已装配':''}</b>　${a.tip}</p>`).join('')}
      <p><b>本门 E · ${CM.awakenings[hero.id].name}</b>　${CM.awakenings[hero.id].tip}</p>
      ${style?`<p><b>主修 E · ${style.art.wake.name}</b>　${style.art.wake.tip}</p>`:''}
      <p>按 K 研习两招各二阶，绝技三阶可觉醒。主修连招配专属遗物，接招后还可插入剩下的一招，再接 E。主修脉七星时，专属觉醒刷新前两招。</p></details>`;
  };
  // 星图试配、心法节点和行商用相同的按键与成型条件，未主修也能提前看到完整路线。
  CM.styleGuide=(hero,style,h,stars,active,owned,detail=false)=>{
    const a=style.art, ready=h && CM.chainReady(h,a), equipped=active && ready && h.chainIndex===CM.CHAIN.style &&
      CM.activeStyle(hero,h.learned,h.schoolStyle)===style;
    const missing=h?[a.first,a.next].filter(k=>h.skillRanks[k]<CM.CHAIN.rank).map(k=>castKeys[k]).join('/'):'';
    const state=equipped?'已装配':missing?missing+' 需二阶':!h?'两招各二阶':active?'可装配':'主修后可用';
    return `<div class="path-arts">
      <div class="path-line"><b>${sequence(a)}　${a.name}</b><small>${state}</small></div>
      ${detail?`<p>${a.tip}</p>`:''}
      <p class="path-relic${owned?' owned':''}"><b>遗物追式 ${castKeys[a.extra]} · ${a.follow}</b>　${a.echo}</p>
      <p><b>E · ${a.wake.name}</b>　${a.wake.tip}</p>
      <div class="path-line path-stars${stars>=CM.CHAIN.stars?' filled':''}"><span>${Math.min(stars,CM.CHAIN.stars)}/${CM.CHAIN.stars}★　觉醒刷新 ${castKeys[a.first]}、${castKeys[a.next]}</span><small>${h && h.skillRanks[3]>=CM.CHAIN.ultRank?'E 已三阶':'E 需三阶'}</small></div>
      <p><b>七星斩</b>　追式接 E，斩杀已有「${CM.sweepMarks[hero.id].name}」的普通兵。</p>
    </div>`;
  };
  const attackLessons={
    wudang:['单发御剑', ['神门十三剑让普攻轮换直刺、弧斩和拔剑。选万剑归一后，第三式可穿甲。','太极云手每第三剑震开寒劲。天罡剑雨会向不同方向发出追剑。']],
    shaolin:['贴身点棍', ['狮子吼每第三棍震地。梵音震岳可改为每两棍震一次。','易筋经把金钟劲反弹给出手的人。步莲伏虎适合主动冲入敌阵。']],
    tang:['单发毒镖', ['淬毒让第三镖借毒雾折向侧翼。子母镖另向两侧发镖。','孔雀翎让主镖打中已有至少三层毒的敌人时向外溅毒。']],
    emei:['单朵飞花', ['飘雪穿云掌让飞花在不同敌人间接力，并为沿途敌人刻印。','峨眉九阳功或慈航碧玉笛在每第四击的落点唤起莲根，绊住近敌。']],
    beggar:['单点棒击', ['震惊百里让棒风左右交替扫人。龙战于野每第四击撞飞小兵，撞群或撞场边时震开。','醉影折返配醉仙双履可用鬼影闪退回起点，沿途扫出破绽。']],
    spear:['单目标枪挑', ['怒火连斩每第三枪贯穿一线。乾坤大挪移或乾坤赤焰枪能用踏风准备穿刺。','地狱火在战意枪击的落点溅出圣火。横烽守道可再用火墙封住进路。']],
  };
  CM.attackGuide=hero=>{
    const [opening,routes]=attackLessons[hero.id];
    return `<details class="attack-lessons"><summary>普攻演变 · ${opening}</summary>${routes.map(route=>'<p>'+route+'</p>').join('')}</details>`;
  };
  const needsWeapon=h=>h.weaponLevel>=2 && h.weaponPath<0;
  function breakthroughGoal(hero, h=null) {
    const {slot,weapon}=hero.breakthrough;
    const skill=hero.skills[slot].name, choice=hero.weapons.choices.find(c=>c.id===weapon);
    const rank=h ? Math.min(3,h.skillRanks[slot])+'/3' : '3';
    return castKeys[slot]+'·'+skill+' '+rank+' 阶 或 '+(h && h.weaponLevel>=2?'装备':'+2 选')+choice.name;
  }
  const breakthroughCount=left=>left===1?'下一击触发':'再攻 '+left+' 次';
  const fill=(node,n)=>{node.style.width=Math.max(0,Math.min(100,n*100))+'%';};
  // 沿用原存档键，旧局的共享等级由 Run 在续守时转为个人修为。
  const storage=CM.configSlot ? 'changming:workshop:'+CM.configSlot+':' : 'changming:8:';
  const synById=Object.fromEntries(CM.synergyCatalog.map(item=>[item.id,item]));
  const gearFxById=Object.fromEntries(CM.gearEffects.map(item=>[item.id,item]));
  function tagPills(tags, synList, ownedAlready=false) {
    if (!tags?.length) return '';
    return tags.map(tid=>{
      const def=synById[tid];
      if (!def) return '';
      const cur=synList?.find(item=>item.id===tid);
      const n=cur?.count||0;
      const nextStep=!ownedAlready && (n===def.t2-1 || n===def.t4-1);
      return `<span class="syn-mini${nextStep?' forming':''}" style="--sc:${def.color}" title="${def.name}（当前 ${n} 层）· ${def.summary}">${def.short}${cur?` ${n}`:''}${nextStep?'✦':''}</span>`;
    }).join('');
  }
  const previewing=CM.configSlot?.startsWith('preview-');
  const storageTarget=()=>previewing ? sessionStorage : localStorage;
  const shapeName={line:'直线',fan:'扇形',spot:'落点',rays:'三路',self:'自身',ally:'援护',team:'全队',step:'换侧'};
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
    const cd = spec.cooldown ? spec.cooldown + 's 调息' : '满真气';
    const rangeTxt = spec.reach ? ' · 射程 ' + spec.reach : '';
    const powTxt = spec.power ? ' · ' + Math.round(spec.power * 100) + '% 威力' +
      (spec.scaling && spec.scalingBonus > 0 ? '(含' + spec.scaling.text + '+' + Math.round(spec.scalingBonus * 100) + '%)' : '') : '';
    return (spec.focusIntro ? '初式 · 锁一人' : shapeName[spec.shape]) + ' · ' + cd + rangeTxt + powTxt + '　' + spec.tip +
      (spec.tip === skill.tip && skill.synergy ? ' [' + skill.synergy + ']' : '');
  }
  CM.skillList = (hero, p = null, ranks = [1, 1, 1, 1]) => '<div class="skill-list">' + hero.skills.map((skill, i) => {
    const spec = p ? CM.skillSpec(hero, i, p, ranks?.[i] || 1) : skill;
    const rankTag = ranks ? ' Lv.' + (ranks[i] || 1) : '';
    return '<p><b>' + castKeys[i] + '　' + skill.name + rankTag + '</b>　' + skillInfo(skill, spec) + '</p>';
  }).join('') + '</div>';
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  const position=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
  const school=id=>heroes.find(h=>h.id===id);
  const openings=heroes.map(CM.defaultPlan);
  const savedSchoolOpenings=read('school-openings');
  const openingStyles=heroes.map((hero,i)=>hero.schoolStyles.find(style=>style.id===savedSchoolOpenings?.[i])?.id || '');
  const savedKeystoneOpenings=read('keystone-openings');
  const openingKeystones=heroes.map((_,i)=>CM.keystoneCatalog.find(k=>k.id===savedKeystoneOpenings?.[i])?.id || '');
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
      if (!natural(s.active) || new Set(s.team.map(h=>h.index)).size!==s.team.length) return null;
      if (s.goldRemainder!==undefined && (!natural(s.goldRemainder) || s.goldRemainder>=100)) return null;
      if (s.books.length!==books.length || !s.books.every(natural) || s.triggers.length!==duos.length || !s.triggers.every(natural)) return null;
      const validCargo=c=>typeof c.rerolled==='boolean' && c.options.length===3 &&
        c.options.every(id=>natural(id)&&id<books.length) &&
        new Set(c.options.map(id=>Math.floor(id/2))).size===3;
      if (s.openingCache!=null && (!validCargo(s.openingCache) || s.openingCache.no!==0 ||
        s.kills<STARTER_KILLS || s.openingCache.picksLeft!==1)) return null;
      if (s.bookUses!==undefined && (!Array.isArray(s.bookUses) || s.bookUses.length!==bookSets.length ||
        !s.bookUses.every(natural))) return null;
      if (s.fortVolley!==undefined && typeof s.fortVolley!=='boolean') return null;
      if (s.forts?.tower!==undefined && (!natural(s.forts.tower) || s.forts.tower>3)) return null;
      if (s.starGems!==undefined && (!s.starGems || typeof s.starGems!=='object' || Array.isArray(s.starGems))) return null;
      if (!natural(s.bosses) || !natural(s.docked) || s.docked+s.voyages.length!==s.bosses ||
        !s.voyages.every((c,i)=>validCargo(c)&&c.no===s.docked+i+1&&Number.isFinite(c.start)) ||
        !s.cargo.every((c,i)=>validCargo(c)&&c.no===s.docked-s.cargo.length+i+1)) return null;
      if (s.cargo.length>s.docked) return null;
      if (s.extraInsight!==undefined && (!natural(s.extraInsight)||s.extraInsight>CM.MAX_EXTRA_INSIGHT)) return null;
      if (s.links.length!==duos.length || !s.links.every(v=>natural(v.damage)&&natural(v.kills)&&v.absorbed>=0&&Number.isFinite(v.absorbed)))return null;
      const area=a=>position(a.to)&&(!a.from||position(a.from))&&a.radius>0&&Number.isFinite(a.radius)&&
        (a.arc===undefined||(!a.from&&Number.isFinite(a.angle)&&Number.isFinite(a.arc)&&a.arc>0&&a.arc<=Math.PI))&&
        (a.inner===undefined||(!a.from&&!a.arc&&Number.isFinite(a.inner)&&a.inner>=0&&a.inner<a.radius));
      const memberIndex=i=>natural(i)&&s.team.some(h=>h.index===i);
      const owner=item=>memberIndex(item.by);
      const validSweep=z=>!z.sweep || z.awake && heroes[z.by].schoolStyles.some(style=>style.id===z.sweep);
      const validChain=z=>{
        if(!CM.chainMotions.includes(z.motion) || z.foe!==undefined && !natural(z.foe)) return false;
        if(z.born!==undefined && (!natural(z.born) || z.born>z.start)) return false;
        if(z.source!==undefined && !memberIndex(z.source)) return false;
        if(z.side!==undefined && Math.abs(z.side)!==1) return false;
        if(z.awake && z.motion==='volley' && (!z.area.from || !z.side)) return false;
        if(['phantom','staff'].includes(z.motion) && !z.area.from) return false;
        if(!validSweep(z)) return false;
        if(z.motion==='pursue' && (!heroes[z.by].schoolStyles.some(style=>style.id===z.style) ||
          !Array.isArray(z.seen) || !z.seen.every(natural) || z.seen.length>z.step || z.count>6)) return false;
        if(z.trail && !position(z.last) || z.reelFrom && !position(z.reelFrom)) return false;
        if(z.guide && (z.motion!=='pursue' || !natural(z.guide.foe) || !position(z.guide.to))) return false;
        if(z.petals!==undefined && z.petals!==2) return false;
        const whirl=heroes[z.by].id==='beggar' && z.awake;
        if(whirl && z.motion==='rise' && !(z.side && Number.isFinite(z.slamRadius) && z.slamRadius>0)) return false;
        if(z.carry===undefined) return true;
        return whirl && z.motion==='slam' && z.start>z.born && z.side && z.carry &&
          typeof z.carry==='object' && Object.values(z.carry).every(v=>v && Number.isFinite(v.radius) &&
            v.radius>=0 && v.radius<=z.area.radius && Number.isFinite(v.angle));
      };
      if (s.series && (![s.series.hits,s.series.until,s.series.swept ?? 0].every(natural) ||
        s.series.swept>s.series.hits || !Number.isFinite(s.series.damage) || s.series.damage<0)) return null;
      if (s.bestHits!==undefined && !natural(s.bestHits)) return null;
      if (s.shots && !s.shots.every(p=>CM.shotTypes.includes(p.type) && owner(p) && validSweep(p) && natural(p.target) &&
        position(p.from) && position(p.to) && natural(p.start) && natural(p.end) && p.end>p.start && Number.isFinite(p.bend) &&
        Number.isFinite(p.scale) && natural(p.hops) && p.seen.every(natural) && (p.via===undefined || position(p.via)))) return null;
      if (s.zones && !s.zones.every(z=>CM.zoneTypes.includes(z.id) && owner(z) && area(z.area) &&
        natural(z.start) && natural(z.count) && natural(z.step) && z.step<=z.count && natural(z.gap) && z.gap>0 &&
        Number.isFinite(z.scale) && (!['wall','wheel','zenChain','rodWheel'].includes(z.id) || position(z.area.from)) &&
        (z.focusId===undefined || natural(z.focusId)) &&
        (z.follow===undefined || ['spring','chain'].includes(z.id) && memberIndex(z.follow)) &&
        (z.id==='chain' ? validChain(z) : z.carry===undefined) &&
        (z.id!=='wheel' || (z.seen.every(natural) && (!z.returnTo || position(z.returnTo)) &&
          (z.mistStart===undefined || natural(z.mistStart)))) &&
        (z.id!=='needles' || (Number.isFinite(z.area.angle) && Number.isFinite(z.area.arc))))) return null;
      if(!s.fires.every(f=>area(f)&&natural(f.owner)&&Number.isFinite(f.end)&&Number.isFinite(f.next)))return null;
      if (!Number.isFinite(s.linkAt) || (s.link===-1 ? duos.some(d=>CM.hasPair(s.team,d)) :
        !natural(s.link)||!duos[s.link]||!CM.hasPair(s.team,duos[s.link]))) return null;
      const f=s.fire;
      if (f!==null && ((!s.dualLink && duos[s.link]?.id!=='fire')||!position(f.origin)||!natural(f.at)||!natural(f.target)||!natural(f.jumps)||
        !natural(f.kills)||typeof f.focused!=='boolean'||!f.seen.every(natural))) return null;
      for(const h of s.team) {
        const level=h.level ?? s.level, xp=h.xp ?? s.xp;
        if (!natural(level) || !level || !natural(xp) || xp>=CM.need(level)) return null;
        if (h.skillPoints!==undefined && !natural(h.skillPoints)) return null;
        if (h.breakthroughLeft!==undefined && (!natural(h.breakthroughLeft)||!h.breakthroughLeft||h.breakthroughLeft>CM.BREAKTHROUGH_GAP)) return null;
        if (h.venomSplashAt!==undefined && (!Number.isFinite(h.venomSplashAt)||h.venomSplashAt<0)) return null;
        if (h.cooldowns && (h.cooldowns.length!==3 || !h.cooldowns.every(Number.isFinite))) return null;
        if (h.skillRanks && (h.skillRanks.length!==4 || !h.skillRanks.every(r=>natural(r)&&r>=1&&r<=CM.MAX_SKILL_RANK))) return null;
        if (h.weaponLevel!==undefined && (!natural(h.weaponLevel)||h.weaponLevel>CM.MAX_WEAPON_LEVEL)) return null;
        if (h.weaponPath!==undefined && (!Number.isSafeInteger(h.weaponPath)||h.weaponPath<-1||h.weaponPath>2)) return null;
        if (h.weaponSubPath!==undefined && (!Number.isSafeInteger(h.weaponSubPath)||h.weaponSubPath<-1||h.weaponSubPath>2)) return null;
        if (h.parryEnd!==undefined && (!Number.isSafeInteger(h.parryEnd)||h.parryEnd< -1||
          ![h.parryReady,h.parries,h.focusEnd,h.parryBlock].every(natural)||typeof h.parryHit!=='boolean'||
          !Number.isFinite(h.parryQi)||h.parryQi<0)) return null;
        if (h.pursuit!=null && (!natural(h.pursuit.step) || h.pursuit.step<1 || h.pursuit.step>PURSUIT.followups ||
          !Number.isFinite(h.pursuit.until) || h.pursuit.until<0)) return null;
        if (h.riposteUntil!==undefined && (!Number.isFinite(h.riposteUntil) || h.riposteUntil<0)) return null;
        if (h.tideSlots!==undefined && (!natural(h.tideSlots) || h.tideSlots>7)) return null;
        if (!Number.isInteger(h.index) || !heroes[h.index]) return null;
        const hero=heroes[h.index], style=CM.activeStyle(hero,h.learned,h.schoolStyle);
        if (h.routeStats!==undefined) {
          const routes=[...CM.chainArts[hero.id],...hero.schoolStyles.map(item=>item.art)];
          if (!h.routeStats || typeof h.routeStats!=='object' || Array.isArray(h.routeStats) ||
              !Object.entries(h.routeStats).every(([id,r])=>routes.some(a=>a.id===id) && r &&
                [r.links,r.extras,r.wakes,r.swept].every(natural))) return null;
        }
        const art=CM.chainAt(hero,style,h.chainIndex);
        if (h.chainIndex!==undefined && h.chainIndex!==-1 && (!natural(h.chainIndex) || !CM.chainReady(h,art))) return null;
        const cue=h.chainCue;
        const anchor=a=>a && position(a.point) && position(a.from) && Number.isFinite(a.angle) &&
          memberIndex(a.ally) && natural(a.foe);
        if (cue) {
          if (!art || !natural(cue.until)) return null;
          if (cue.extra!==undefined || cue.enhanced) {
            if (!art.wake || cue.slot!==3 || !s.relics[style.relic.id] ||
                (cue.extra!==undefined && (cue.extra!==art.extra || cue.enhanced))) return null;
          }
          if (cue.slot===3) {
            if (cue.extra===undefined && h.skillRanks[3]<CM.CHAIN.ultRank) return null;
            if (art.wake && (!anchor(cue) || !anchor(cue.link))) return null;
          } else if (cue.slot!==art.next || !anchor(cue)) return null;
        }
        const styles=heroes[h.index].schoolStyles;
        if (h.schoolStyle!==undefined && h.schoolStyle!=='' && !styles.some(style=>style.id===h.schoolStyle)) return null;
        if (h.keystone!==undefined && h.keystone!=='' && !CM.keystoneCatalog.some(k=>k.id===h.keystone)) return null;
        if (h.gems!==undefined && (!Array.isArray(h.gems) || h.gems.length!==3 || !h.gems.every(gid=>gid===''||CM.starGemCatalog.some(g=>g.id===gid)))) return null;
        if (h.schoolEcho!=null && (!styles.some(style=>style.id===h.schoolEcho.id) || !position(h.schoolEcho.point) ||
          !Number.isFinite(h.schoolEcho.until) || h.schoolEcho.until<0)) return null;
        if (h.schoolWardUntil!==undefined && (!Number.isFinite(h.schoolWardUntil) || h.schoolWardUntil<0)) return null;
        if(![h.damage,h.kills,h.healing,h.taken,h.blocked,h.interrupts].every(v=>Number.isFinite(v)&&v>=0))return null;
        if(!natural(h.plan)||!CM.plans[h.plan]||!Number.isFinite(h.bell)||!Number.isFinite(h.bellUntil)||!Number.isFinite(h.shield)||!position(h)) return null;
        const maxLearn = CM.insightPoints({level}, s.extraInsight);
        if(!Array.isArray(h.learned) || h.learned.length>maxLearn || h.learned.some(n=>!Number.isInteger(n)||n<1||n>30) || !CM.connected(heroes[h.index],h.learned)) return null;
      }
      if(!s.enemies.every(e=>natural(e.kind)&&foes[e.kind]&&natural(e.id)&&position(e)&&(!e.poison||s.team.some(h=>h.index===e.poisonBy))))return null;
      for (const e of s.enemies) {
        if (e.airEnd!==undefined && (!Number.isFinite(e.airEnd)||!Number.isFinite(e.airStart)||e.airEnd<0)) return null;
        if (e.airForce!==undefined && !(Number.isFinite(e.airForce)&&e.airForce>0&&e.airForce<=2)) return null;
        if (e.pursuitLock!==undefined && (!Number.isFinite(e.pursuitLock) || e.pursuitLock<0)) return null;
        if (e.huntSealUntil!==undefined && (!Number.isFinite(e.huntSealUntil) || e.huntSealUntil<0)) return null;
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
  let armorySlot=0, armoryTab='gear', marketTab='adv', marketSlot=0, codexTab='team';
  let skillNode=0;
  let noticeId, flashId, levelId, failed=false, gameFull=false, checkpoint=false, shake=read('shake')!==false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let lastImpact=-1, hitstop=0, lastHitstop=-1;
  const roles=['太极 · 剑阵','伏魔 · 护阵','淬毒 · 暗器','绵掌 · 疗伤','降龙 · 棒法','圣火 · 连斩'];
  const manualTips={wudang:'踏风穿剑印可追锋',shaolin:'挡住首领后，伏虎可立即反击',tang:'折返前走位，接回飞轮可急攻',
    emei:'拖动莲心，可指定援护对象',beggar:'拖动醉步，可换侧横扫',spear:'引爆可把近处火墙化为回火'};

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
  function showLevelGains(gains) {
    checkpoint=true;
    play('level');
    // 独立于渡船、绝技等战斗提示，击倒首领的同一帧也能看清成长。
    const box=$('level-up');
    const lines=gains.map(({slot,before,points})=>{
      const h=run.s.team[slot], hero=heroes[h.index], p=run.stats[slot];
      const at={x:h.x,y:h.y};
      scene.add(run.time,'relight',at,'#ffe27d');
      scene.add(run.time,'text',at,'升至 '+h.level+' 级','#ffed9e');
      const unlock=CM.skillLevels.indexOf(h.level);
      const bonus=points ? '武学点 +'+points+' · 技能树 K' : h.level<=CM.limit ? '悟性 +1' : '';
      const stats=['气血上限 +'+(p.max-before.max)];
      if (p.atk>before.atk) stats.push('威力 +'+(p.atk-before.atk));
      if (p.def>before.def) stats.push('防御 +'+(p.def-before.def));
      if (h.level===CM.FAN_OUT_LEVEL && h.weaponPath<0) stats.push('初式展开范围');
      if (unlock===2 && !run.breakthroughIn(h) && h.skillRanks[hero.breakthrough.slot]===2) {
        stats.push(hero.skills[hero.breakthrough.slot].name+'升三阶可突破');
      } else if (unlock>0) stats.push('可研习 '+(unlock+1)+' 阶');
      return `<div><b>${hero.name} · ${h.level} 级</b> ${bonus}<small>${stats.join('　')}</small></div>`;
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
  function flashArt(faces,name,color,awake=false) {
    const flash=$('duo-flash');
    clearTimeout(flashId);
    flash.innerHTML=faces.map(face).join('')+'<b>'+name+'</b>';
    flash.style.setProperty('--link',color);
    flash.classList.toggle('awakened',awake);
    flash.hidden=false;
    flashId=setTimeout(()=>flash.hidden=true,awake?1120:1800);
  }
  function emit(type,...args) {
    switch(type) {
      case 'message': return notice(args[0]);
      case 'level': return showLevelGains(args[0]);
      case 'boat':
        checkpoint=true;
        play('lamp');
        return notice('渡船靠岸 · 点下方船灯选秘籍，可暂存');
      case 'sail':
        checkpoint=true;
        return notice('第 '+args[0]+' 艘渡船启航 · 获玄铁 +1（可铸神兵）');
      case 'openingCache':
        checkpoint=true;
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
      case 'fusion':
        if (gate('fusion', .14)) {
          tone(540, .16, { vol:.065, type:'triangle', to:1080 });
          noise(.14, { vol:.085, freq:1800, to:420, q:.7 });
        }
        impactShake(3.2);
        return scene.add(run.time, type, ...args);
      case 'gadgetFx':
        impactShake(args[0]==='bomb' ? 6.2 : 4.2);
        return scene.add(run.time, type, ...args);
      case 'charge':
        if(gate('charge',.8))play('warn');
        return;
      case 'breakthrough': {
        const [index,point,first]=args, hero=heroes[index], art=hero.breakthrough;
        if (first) {
          checkpoint=true;
          flashArt([hero],'突破 · '+art.name,hero.color);
          scene.add(run.time,'relight',point,hero.color);
          play('level');
          impactShake(5);
          triggerHitstop(55);
        }
        return scene.add(run.time,'synergy',point,art.name,hero.color);
      }
      case 'duo': {
        const [index,,count]=args, duo=duos[index];
        if(count===1) flashArt(duo.pair.map(id=>school(id)),duo.name,duo.color);
        if(!reduced.matches)$('codex').animate([{filter:'brightness(1.5)',transform:'scale(1.09)'},{filter:'none',transform:'none'}],{duration:310});
        break;
      }
      case 'flare': play(type,args[3]); if(!args[3])impactShake(4); break;
      case 'toll': case 'frost': case 'thunder': play(type);impactShake(5);break;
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
          if(final) flashArt([hero],(args[7]?'七星斩 · ':'觉醒 · ')+title,hero.color,true);
          else scene.add(run.time,'text',point,(quick?'快接 · ':'')+title,quick?'#fff48f':hero.color,'chain');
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
    resetMoveJoy();
    overlay=name; $('overlay').hidden=!name; $('overlay').replaceChildren(); $('notice').hidden=true;
    for(const el of [$('home'),$('controls'),$('hud')]) el.inert=!!name;
    previous=performance.now();
  }
  function show(name,title,html,wide=false,locked=false,fit=false) {
    panel(name);
    $('overlay').innerHTML=`<article class="paper ${wide?'wide':''} ${fit?'fit':''}"><header class="row spread"><h2 id="panel-title">${title}</h2>${locked?'':round('close','close','返回')}</header>${html}</article>`;
    $('overlay').querySelector('button')?.focus({preventScroll:true});
  }
  function syncStanceUi(x=run?run.s.anchorX:anchorX) {
    const cur=Math.round(x);
    const apply=box=>{
      if(!box)return;
      box.querySelectorAll('[data-do="stance"]').forEach(btn=>{
        const v=Number(btn.dataset.key);
        const on=v===24 ? cur<=44 : v===132 ? cur>=112 : cur>44 && cur<112;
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
    if(run) { run.setAnchor(anchorX); save(); }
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
        <button type="button" data-do="stance" data-key="132" aria-pressed="${cur>=112}">靠前</button>
        <input type="range" class="stance-slider" min="${CM.ANCHOR_MIN_X}" max="${CM.ANCHOR_MAX_X}" step="2" value="${cur}" aria-label="微调阵位">
      </div></div>`;
  }
  const percent=n=>Math.round(n*100)+'%';
  const levelTip=d=>CM.chiefTactics(d.level).label+' · 兵血 '+percent(d.health)+' · 伤害 '+percent(d.damage)+' · 出兵 '+percent(d.pace)+' · 移速 '+percent(d.speed);
  function lobbyOptions() {
    const {saved,best}=record();
    const hero=heroes[selected];
    label('levels',difficulty.name+' ▾');
    label('difficulty-tip',cleared===difficulties.length?'20 关已通关':CM.chiefTactics(difficulty.level).label+' · 12 分钟');
    syncStanceUi(anchorX);
    const ksName=CM.keystoneCatalog.find(k=>k.id===openingKeystones[selected])?.name;
    const styleName=hero.schoolStyles.find(style=>style.id===openingStyles[selected])?.name || directions[openings[selected]];
    $('actions').innerHTML=(saved?button('continue','续守 '+seconds(saved.tick*STEP),'primary'):'')+
      button('start',(saved?'另开新局':'点灯守关')+icon('next'),saved?'text-btn':'primary')+button('tree',icon('map')+'星座 · '+styleName+(ksName?' / '+ksName:''),'text-btn');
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
    $('selected').innerHTML=`<em>${h.school}</em> ${h.name} <small>${h.constellation.title} · ${h.weapons.starter}</small>`;
    label('description',`【${h.passive.name}】${h.art}`);
    label('opening-goal',attackLessons[h.id][0]+' · 突破练成'+h.breakthrough.name);
    $('opening-goal').title=breakthroughGoal(h);
    $('roster').innerHTML=heroes.map((hero,i)=>`<button data-do="pick" data-key="${i}" aria-pressed="${selected===i}" title="${hero.name} · ${roles[i]}">${face(hero)}<span>${hero.school}</span></button>`).join('');
    lobbyOptions();
    controls();
  }
  function enter(state=null) {
    if (difficulty.level>cleared+1) return;
    cancelAnimationFrame(frame); panel(''); speed=1; lastImpact=-1; hitstop=0; lastHitstop=-1; cursor=null; scene.clear();
    clearTimeout(flashId); $('duo-flash').hidden=true;
    clearTimeout(levelId); $('level-up').hidden=true;
    run=new Run(selected,emit,state,openings[selected],difficulty.id,anchorX,openingStyles[selected],openingKeystones[selected]); selected=run.h.index;
    anchorX=run.s.anchorX;
    label('rank',run.difficulty.name);
    $('home').hidden=true; $('stage').className='playing'; $('hud').hidden=false;
    scene.resize(); controls(); party(); meters(); save(); play('open'); ambientStart();
    if(!document.fullscreenElement) fullscreen(true);
    notice(state?'继续守关 · '+run.difficulty.name:'左手摇杆走位 · 右手扇形轮盘施招');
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
    $('party').innerHTML=run.s.team.map((a,i)=>button('focus',`${face(heroes[a.index])}<small class="ally-level"></small><span class="recover"></span><b>${heroes[a.index].school}</b><span class="bar"><i></i></span><em></em>`,'ally'+(run.s.active===i?' chosen':''),i)).join('')+
      (run.fee?button('hire',icon('plus')+'招募<small>'+run.fee+' 两</small>','hire'):'');
    const castsEl=$('casts');
    if (castsEl.dataset.hero!==run.hero.id || castsEl.children.length!==run.hero.skills.length) {
      castsEl.dataset.hero=run.hero.id;
      castsEl.innerHTML=run.hero.skills.map((skill,i)=>{
        const spec=run.skillInfo(i);
        const help=castKeys[i]+' · '+spec.name+' Lv.'+spec.rank+'　'+skillInfo(skill,spec);
        return '<button class="cast" data-cast="'+i+'" data-aim="'+spec.aimable+'" title="'+help+'" aria-label="'+help+'">'+
          '<svg class="cd-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="cd-track" cx="20" cy="20" r="18.5"/><circle class="cd-fill" cx="20" cy="20" r="18.5"/></svg>'+
          skillIcon(skill.id)+'<span></span><em class="rank">Lv.'+spec.rank+'</em><small>'+spec.name+'</small><kbd>'+castKeys[i]+'</kbd><i aria-hidden="true"></i></button>';
      }).join('');
    }
    $('stage').style.setProperty('--hero',run.hero.color);
  }
  function linkState() {
    const s=run.s, duo=run.duo;
    if (s.dualLink) return '万阵齐鸣 ×'+s.triggers.reduce((a,b)=>a+b,0);
    if (!duo) return '查看搭配';
    if (!run.together) return '等候归阵';
    if (s.fire) return '传火中';
    if (s.linkAt>run.time) return '调息 '+(s.linkAt-run.time).toFixed(1)+'s';
    if (duo.id==='frost') return '剑势 '+(run.bySchool('wudang').swings%3)+' / 3';
    if (duo.id==='bell') {
      const monk=run.bySchool('shaolin'), max=run.stats[s.team.indexOf(monk)].max;
      return monk.bell ? '金钟 '+Math.ceil(monk.bell/(max*.32)*100)+'%' : '等待花息';
    }
    if (duo.id==='fire') {
      let toxic=0;
      for (const e of s.enemies) if (e.hp>0 && e.poison>0 && e.poisonEnd>run.time) toxic++;
      return toxic ? '中毒 '+toxic+' 人' : '等待铺毒';
    }
    return '就绪 · ×'+(s.triggers[s.link]||0);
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
    const spare=run.pointsFor(h)-h.learned.length;
    label('points',spare?'+'+spare:directions[h.plan]); label('lv',run.hero.name+' · '+h.level+' 级');
    // 兵甲按钮状态（含装备、武功、神兵与武学点提示）
    const wTier=CM.weaponTiers[CM.weaponTierOf(h.weaponLevel||0)];
    const wCost=CM.weaponCost(h.weaponLevel||0, run.forgeDiscount);
    const canForge=h.weaponLevel<CM.MAX_WEAPON_LEVEL && ((s.forgeStones||0)>0 || s.gold>=wCost);
    const skillPts=s.team.reduce((sum,m)=>sum+(m.skillPoints||0),0);
    const martialTotal=Object.values(s.martials||{}).reduce((a,b)=>a+b,0);
    const canRollGear=s.gold>=CM.gearRollCost(s.gearRolls||0);
    const armoryBtn=$('armory');
    const choose=s.team.some(needsWeapon);
    armoryBtn.classList.toggle('spare',choose || canForge || skillPts>0 || (!h.gear && canRollGear));
    armoryBtn.style.setProperty('--tier',h.gear?h.gear.color:wTier.color);
    label('weapon-title',choose?'择兵 · W':skillPts?'研习 · W':h.gear?h.gear.label+'装':wTier.name+' +'+(h.weaponLevel||0));
    label('weapon-state',choose?'免费三选一':skillPts?'武学点 +'+skillPts:(s.forgeStones||0)?'玄铁 ×'+s.forgeStones:martialTotal?'武功 '+martialTotal+'重':'刷装备 · 武功');
    const left=run.breakthroughIn(), art=run.hero.breakthrough;
    $('breakthrough').classList.toggle('active',left>0);
    $('breakthrough').classList.toggle('ready',left===1);
    label('breakthrough',art.name+' · '+(left?breakthroughCount(left):breakthroughGoal(run.hero,h)));
    // 奇遇与关防行商按钮状态
    const fortTotal=(s.forts?.barricade||0)+(s.forts?.ballista||0)+(s.forts?.censer||0)+(s.forts?.tower||0);
    const advCost=Math.round(CM.adventureCost(s.adventuresDone||0)*run.shopDiscount);
    const canAdv=!s.adventure && s.gold>=advCost;
    const canBuildFort=CM.fortDefs.some(f=>(s.forts?.[f.id]||0)<3 && s.gold>=run.fortCost(f.id));
    const schoolRelic=run.p.schoolStyle?.relic;
    const canBuySchool=schoolRelic && !run.relicCount(schoolRelic.id) && s.gold>=Math.round(schoolRelic.cost*run.shopDiscount);
    const canBuyBuild=CM.relicCatalog.some(r=>r.unique && s.shop.includes(r.id) && !run.relicCount(r.id) && s.gold>=Math.round(r.cost*run.shopDiscount));
    const marketBtn=$('market');
    marketBtn.classList.toggle('spare',!!s.adventure || canAdv || canBuildFort || canBuySchool || canBuyBuild || run.canPlaceBounty());
    label('market-title',s.adventure?'奇遇待选!':fortTotal?'江湖 · 关防'+fortTotal:'江湖');
    label('market-state',s.bounty?'悬赏 '+Math.max(0,s.bounty.deadline-t).toFixed(0)+'s':s.adventure?'点击抉择':canBuySchool?'门派遗物在售':canBuyBuild?'构筑遗物在售':canAdv?'寻奇遇 '+advCost+'两':'奇遇 '+(s.adventuresDone||0)+' 次');
    // 顶部万象流派羁绊与万象合流实时徽章条（点击可打开万象流派总览 Y）
    const synList=run.synergySummary();
    const activeFusions=run.fusionSummary().filter(f=>f.active);
    const activeSyns=synList.filter(item=>item.count>0).sort((a,b)=>b.tier-a.tier||b.count-a.count).slice(0,activeFusions.length?4:5);
    const synSig=activeFusions.map(f=>f.id).join('+')+'|'+activeSyns.map(a=>a.id+':'+a.count+':'+a.tier).join(',');
    const synBar=$('synergy-bar');
    if (synBar && synBar.dataset.sig!==synSig) {
      synBar.dataset.sig=synSig;
      const fusionPills=activeFusions.slice(0,2).map(f=>`<button class="syn-pill fusion" data-do="builds" style="--sc:${f.color}" title="万象合流【${f.name}】· ${f.tip}"><b>✦${f.name}</b></button>`).join('');
      const synPills=activeSyns.map(item=>`<button class="syn-pill${item.tier>=2?' max':item.tier===1?' on':''}" data-do="builds" style="--sc:${item.color}" title="${item.name}（${item.count} 层）· 点击查看万象流派 (Y)"><b>${item.short}</b><span>${item.count}${item.tier>=2?'✦':''}</span></button>`).join('');
      synBar.innerHTML=(fusionPills+synPills) || `<button class="syn-pill idle" data-do="builds" title="查看八大万象流派羁绊与万象合流指南 (Y)">✦ 万象流派</button>`;
    }
    // 奇门锦囊快捷按钮栏（Z/X/C/V），只显示有存货的锦囊
    const gBar=$('gadgets');
    if (gBar) {
      const ownedG=CM.gadgetCatalog.filter(g=>(s.gadgets?.[g.id]||0)>0);
      gBar.hidden=!ownedG.length;
      if (ownedG.length) {
        const gSig=ownedG.map(g=>g.id+':'+(s.gadgets[g.id]||0)+':'+(run.canUseGadget(g.id)?1:0)+':'+Math.ceil(Math.max(0,(s.gadgetReady?.[g.id]||0)-t))).join('|');
        if (gBar.dataset.sig!==gSig) {
          gBar.dataset.sig=gSig;
          gBar.innerHTML=ownedG.map(g=>{
            const cnt=s.gadgets[g.id]||0, cd=Math.max(0,(s.gadgetReady?.[g.id]||0)-t);
            return `<button class="gadget-btn" data-do="use-gadget" data-key="${g.id}" style="--gc:${g.color}" ${run.canUseGadget(g.id)?'':'disabled'} title="${g.key} · ${g.name}　${g.tip}">
              <kbd>${g.key}</kbd><b>${g.name.slice(0,2)}</b><em>${cd>0?cd.toFixed(0)+'s':'×'+cnt}</em></button>`;
          }).join('');
        }
      }
    }
    // 门派专属被动状态胶囊
    const chip=$('passive-chip'), sid=run.hero.id;
    let chipText='', chipHot=false;
    if (sid==='wudang') {
      const marks=s.enemies.reduce((n,e)=>n+(e.hp>0&&(e.swordMarkEnd||0)>t?(e.swordMark||0):0),0);
      chipText=h.empowered?'强化御剑就绪':marks?'场上剑印 ×'+marks:'被动 · 太极剑印';
      chipHot=h.empowered || marks>=3;
      if (run.p.swordMark || run.p.united) {
        chipText='下一击 · '+['直刺','弧斩','拔剑'][h.swings%3]+(marks?' · 剑印 ×'+marks:'');
        chipHot=h.swings%3===2 || h.empowered;
      }
    } else if (sid==='shaolin') {
      const zen=Math.floor(h.passive||0);
      const riposte=run.isManual(h) && h.riposteUntil>t;
      const nextQuake=(run.p.quake || run.p.roar) && (h.swings+1)%(run.p.roar?2:3)===0;
      chipText=riposte?'伏虎反击 '+(h.riposteUntil-t).toFixed(1)+'s':zen>=100?'金刚怒目 · 下招强化!':nextQuake?'下棍震地 · 禅意 '+zen:'金刚禅意 '+zen+' / 100';
      chipHot=riposte || zen>=100 || nextQuake;
    } else if (sid==='tang') {
      const rapid=Math.max(0,(h.rapidUntil||0)-t);
      chipText=rapid>0?'连珠疾攻 '+rapid.toFixed(1)+'s':'被动 · 千机剧毒';
      chipHot=rapid>0;
    } else if (sid==='emei') {
      const marks=s.enemies.reduce((n,e)=>n+(e.hp>0&&(e.lotusMarkEnd||0)>t?(e.lotusMark||0):0),0);
      const nextRoots=(run.p.bloom || CM.hasWeapon(run.p,'jadeflute')) && (h.swings+1)%4===0;
      chipText=nextRoots?'下击生莲根':marks?'场上落花印 ×'+marks:'被动 · 青莲花绽';
      chipHot=marks>=2 || nextRoots;
    } else if (sid==='beggar') {
      const dr=h.passive||0;
      const nextRam=run.p.dragon && (h.swings+1)%4===0;
      chipText=(h.dragonReady?'亢龙就绪 · ':nextRam?'下棒撞击 · ':'')+'醉意 ×'+dr+(t<=(h.comboUntil||0)&&h.comboChain>0?' · 连招'+(h.comboChain+1)+'段':'');
      chipHot=h.dragonReady || dr>=3 || nextRam;
    } else if (sid==='spear') {
      const av=Math.max(0,(h.fireAvatar||0)-t);
      const nextPierce=run.p.fury && (h.swings+1)%3===0;
      chipText=av>0?'圣火化身 '+av.toFixed(1)+'s':h.charged?'战意就绪':nextPierce?'下枪贯阵':'被动 · 圣火焚天';
      chipHot=av>0 || h.charged || nextPierce;
    }
    chip.hidden=!chipText;
    chip.classList.toggle('hot',chipHot);
    label('passive-chip',chipText);
    const duo=run.duo, pending=run.bookOfferCount, book=$('codex');
    const opening=!!s.openingCache, offerState=s.link+'/'+pending+'/'+opening;
    if(book.dataset.state!==offerState) {
      book.dataset.state=offerState;
      book.title=opening?'开卷奖励 · B':pending?'渡船秘籍 · B':'合招册 · B';
      book.classList.toggle('arrived',!!pending);
      book.style.setProperty('--link',duo?.color||'#f1d7a1');
      $('codex-icon').setAttribute('href',pending&&!opening?'#i-boat':'#i-book');
      label('duo-title',pending?'秘籍 ×'+pending:duo?.name||'合招');
    }
    const incoming=s.voyages[0];
    label('duo-state',opening?'开卷三选一':pending?(duo?duo.name+' ×'+s.triggers[s.link]:'渡船靠岸'):
      incoming?'靠岸 '+Math.max(1,Math.ceil(incoming.start+CM.DOCK_TIME-t))+' 秒':linkState());
    $('build').classList.toggle('spare',spare>0);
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
    const chief=threat || s.enemies.find(e=>e.cast&&e.hp>0) || s.enemies.find(e=>e.boss&&e.hp>0);
    $('boss').hidden=!chief;
    if(chief) {
      const phase=' · '+['一','二','三'][CM.phaseOf(chief)-1]+'阶段';
      label('boss-name',foes[chief.kind].name+phase+'　'+chief.hp+' / '+chief.max);
      const bBtn=$('bounty-btn');
      if (s.bounty) {
        bBtn.hidden=false; bBtn.disabled=true; bBtn.className='active';
        label('bounty-btn','军令 '+Math.max(0,s.bounty.deadline-t).toFixed(1)+'s · 赏'+Math.round(s.bounty.stake*(s.bounty.mult||run.bountyMultiplier)));
      } else {
        const stake=CM.bountyStake(s.bountiesWon||0);
        bBtn.hidden=run.activeBossForBounty()!==chief; bBtn.disabled=s.gold<stake; bBtn.className='';
        label('bounty-btn','立军令状 '+stake+'两');
      }
      const casting=chief.intent, timely=threat===chief;
      const chain=casting?.chain;
      $('boss').classList.toggle('casting',!!casting);
      $('boss').classList.toggle('chaining',!!chain);
      $('boss').classList.toggle('switched',!!chain?.switched);
      $('boss').classList.toggle('timely',timely);
      const tech=casting ? (CM.chiefChainLabel(chain)||'蓄力')+' · '+casting.name+'　'+Math.max(.1,chief.cast-t).toFixed(1)+' 秒'+(timely?' · 可招架':'')
        : timely ? '普攻将至 · 可招架' : '下一招 · '+run.nextChiefMove(chief).name;
      label('boss-tech',tech+(chief.huntSealUntil>t?' · 军符 '+(chief.huntSealUntil-t).toFixed(1)+'s':''));
      $('boss-wind').hidden=!casting;
      if (casting) fill($('boss-wind-fill'),(chief.cast-t)/(chief.cast-casting.start));
      fill($('boss-fill'),chief.hp/chief.max);
    }
    $('party').querySelectorAll('.ally').forEach((el,i)=>{
      const a=s.team[i], p=run.stats[i], spare=run.pointsFor(a)-a.learned.length;
      const inPair=s.dualLink ? duos.some(d=>CM.hasPair(s.team,d)&&d.pair.includes(heroes[a.index].id)) : !!duo?.pair.includes(heroes[a.index].id);
      el.classList.toggle('partner',inPair);
      const ultReq=p.keystone==='endless_qi'?75:100;
      el.classList.toggle('down',!a.hp); el.classList.toggle('charged',a.qi>=ultReq&&a.hp>0);
      fill(el.querySelector('i'),a.hp/p.max);
      const level=el.querySelector('.ally-level');
      if (level.textContent!==a.level+'级') level.textContent=a.level+'级';
      el.querySelector('.recover').textContent=a.hp?'':Math.ceil(Math.round((a.revive-t)/STEP)*STEP)+'s';
      el.querySelector('em').textContent=spare?'+'+spare:'';
      const downTip=!a.hp ? ` · 关防面板可花 ${CM.reviveBuyCost(s.reviveBuys||0)} 两紧急买活` : '';
      const ksObj=p.keystone ? CM.keystoneCatalog.find(k=>k.id===p.keystone) : null;
      el.title=`${heroes[a.index].name} · ${a.level} 级 · 经验 ${a.xp}/${CM.need(a.level)} · ${CM.plans[a.plan]}${ksObj?' · ✦'+ksObj.name:''}　气血 ${Math.ceil(a.hp)} / ${p.max}　防御 ${p.def}　护盾 ${Math.ceil(a.bell+a.shield)}　真气 ${Math.floor(a.qi)}${downTip}`;
    });
    $('party').querySelector('.hire')?.classList.toggle('poor',s.gold<run.fee);
    label('automatic',h.auto?'自动施招':'手动施招'); $('automatic').setAttribute('aria-pressed',String(h.auto));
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
    setRing(parry,guarding || available ? 1 : remaining>0 ? 1-remaining/parryCool : 0);
    label('parry-label',guarding ? (h.parryHit?'已挡':'架势') : threat?'招架!':'招架');
    label('parry-cd',guarding||!h.hp?'':remaining>0?(Math.ceil(remaining*10)/10).toFixed(1):h.invuln>t?'护体':'');
    const focus=$('focus-qi');
    focus.hidden=h.focusEnd<=s.tick;
    const tide=$('tide-state'), flow=h.tideSlots||0;
    tide.hidden=!h.hp || !run.relicCount('tide_slip');
    if (!tide.hidden) {
      tide.classList.toggle('ready',flow===7);
      label('tide-state',flow===7?'潮汐 · 绝技已强化':'潮汐 · 待施 '+castKeys.slice(0,3).filter((_,i)=>!(flow&(1<<i))).join('/'));
    }
    const specs=run.hero.skills.map((_,i)=>run.skillInfo(i));
    const mastery=$('school-state'), style=run.p.schoolStyle;
    const echo=h.schoolEcho?.id===style?.id && h.schoolEcho?.until>t ? h.schoolEcho : null;
    mastery.hidden=!h.hp || !style;
    if (!mastery.hidden) {
      const spec=specs[style.slot];
      const ready=style.id==='array_yin' && spec.anchor ? 'D · 阵心锁定' : style.id==='wheel_lance' && spec.source ? 'A · 借轮起针' : '';
      mastery.classList.toggle('ready',!!echo || !!ready);
      const cue={'sword_return':'D 回剑','drunk_return':'D 折返','wheel_lance':'A 借轮','dragon_spot':'A 借势'};
      label('school-state',echo?cue[style.id]+' · '+(echo.until-t).toFixed(1)+'s':ready || style.name+(run.p.schoolRelic?' · 遗物已启':''));
    }
    const chain=run.chainArt(), cue=run.chainCue(), combo=$('chain-state');
    const next=cue?.slot, final=next===3, ticksLeft=cue ? cue.until-s.tick : 0;
    const availableNext=cue && run.canCast(next) && !specs[next].backStep;
    const wake=final && h.skillRanks[3]>=CM.CHAIN.ultRank ? CM.awakeningFor(run.hero,chain) : null;
    const bonus=cue?.extra;
    const sweep=cue?.enhanced && run.sevenStars();
    const quick=availableNext && !final && run.isManual() && ticksLeft>=CM.CHAIN.window-CM.CHAIN.quick;
    combo.hidden=!h.hp;
    combo.classList.toggle('live',!!cue);
    combo.classList.toggle('quick',!!quick);
    combo.classList.toggle('awake',!!(wake && availableNext));
    const route=chain ? chain.name+' · '+sequence(chain) : '技能树 · K';
    const nextHint=!availableNext ? final?'待蓄气':'待调息' : sweep ? '七星斩' : final ? '觉醒' : quick ? '快接' : '接招';
    const hint=bonus!==undefined ? castKeys[bonus]+' '+chain.follow+(wake && availableNext?' / E 觉醒':'') :
      nextHint+' '+castKeys[next]+' · '+(wake?.name || specs[next]?.name || '')+(cue?.enhanced?'·极':'');
    label('chain-state',cue ? hint+' '+(Math.ceil(ticksLeft*STEP*10)/10).toFixed(1)+'s' : route);
    if (cue) combo.style.setProperty('--left-time',percent(ticksLeft/(final?CM.CHAIN.awaken:CM.CHAIN.window)));
    $('skill-status').hidden=chip.hidden && focus.hidden && tide.hidden && mastery.hidden && combo.hidden;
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
      const rkText=follow?'追式':i===3 && cue?.enhanced?sweep?'七星斩':'极意':'Lv.'+spec.rank;
      if (rk.textContent!==rkText) rk.textContent=rkText;
      const title=el.querySelector('small'), awakened=i===3 && wake && availableNext;
      const skillName=follow ? chain.follow : awakened ? wake.name : spec.name;
      el.classList.toggle('awake',!!awakened);
      el.classList.toggle('relic-follow',follow);
      if (title.textContent!==skillName) title.textContent=skillName;
      const help=castKeys[i]+' · '+(follow ? chain.follow+' · '+chain.echo+' ' : awakened ? wake.name+' · '+wake.tip+' ' : '')+spec.name+' '+rkText+'　'+skillInfo(run.hero.skills[i],spec);
      if (el.title!==help) {
        el.title=help;
        el.setAttribute('aria-label',help);
      }
      if (el.dataset.aim!==String(spec.aimable)) el.dataset.aim=String(spec.aimable);
      el.classList.toggle('school-cast',!!(spec.school || spec.spentEcho));
      const castDisabled=!run.canCast(i);
      if (el.disabled!==castDisabled) el.disabled=castDisabled;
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
      while (!hitstop && delta>=STEP && !run.ended) { run.step(); delta-=STEP; }
      if(before!==run.s.tick)meters();
      if(checkpoint||Math.floor(before/90)!==Math.floor(run.s.tick/90))save();
    }
    previous=now;
    // 拖动追式或觉醒时若错过窗口，取消这次出手，避免退化成普通招式消耗真气或调息。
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
    const s=run.s, total=s.team.reduce((sum,h)=>sum+h.damage,0);
    const routes=s.team.flatMap(h=>{
      const hero=heroes[h.index];
      return [...CM.chainArts[hero.id],...hero.schoolStyles.map(style=>style.art)]
        .filter(a=>h.routeStats?.[a.id]).map(a=>({hero,a,...h.routeStats[a.id]}));
    });
    const record=routes.length ? `<details class="route-report">
      <summary>连招战报　觉醒 ${routes.reduce((sum,r)=>sum+r.wakes,0)} 次　七星斩 ${routes.reduce((sum,r)=>sum+r.swept,0)} 人</summary>
      <table><thead><tr><th>门派 · 连招</th><th>接招</th><th>追式</th><th>觉醒</th><th>七星斩</th></tr></thead>
      <tbody>${routes.map(r=>`<tr><th>${r.hero.school} · ${r.a.name}</th><td>${r.links}</td><td>${r.a.wake?r.extras:'—'}</td><td>${r.wakes}</td><td>${r.a.wake?r.swept:'—'}</td></tr>`).join('')}</tbody></table>
      </details>`:'';
    const members=s.team.map(h=>{
      const hero=heroes[h.index], share=total?h.damage/total*100:0;
      return `<article class="mini-contrib">
        <div class="row spread mc-head"><div class="row">${face(hero)}<b>${hero.name}</b><small>${h.level} 级 · ${CM.plans[h.plan]}</small></div><small class="mc-pct">${Math.round(share)}%</small></div>
        <div class="bar"><i style="width:${share}%;background:${hero.color}"></i></div>
        <div class="mc-nums"><span>出 <b>${count(h.damage)}</b></span><span>斩 <b>${h.kills}</b></span><span>疗 <b>${count(h.healing)}</b></span><span>承伤 <b>${count(h.taken)}</b></span><span>挡 <b>${count(h.blocked+h.parryBlock)}</b></span></div>
      </article>`;
    }).join('');
    // 15 组合招下仅展示本局已触发或队内已凑齐的前 6 组，保持结算页单屏紧凑
    const activeLinks=duos.map((d,i)=>({d,i,trig:s.triggers[i]||0,dmg:s.links[i]?.damage||0,ready:CM.hasPair(s.team,d)}))
      .filter(x=>x.trig>0||x.ready).sort((a,b)=>b.trig-a.trig||b.dmg-a.dmg).slice(0,6);
    const links=activeLinks.length
      ? activeLinks.map(({d,trig,dmg})=>`<span class="duo-chip" style="--dc:${d.color}">${d.name} <b>×${trig}</b> · ${count(dmg)}</span>`).join('')
      : '<span class="duo-chip" style="--dc:#d9c293">单侠守关 · 未启合招</span>';
    const fusions=run.fusionSummary().filter(f=>f.active).map(f=>`<span class="duo-chip fusion-chip" style="--dc:${f.color}">✦${f.name}${f.procs?' ×'+f.procs:''}</span>`).join('');
    const volumes=s.books.reduce((sum,rank)=>sum+rank,0), sets=s.bookUses.reduce((sum,n)=>sum+n,0);
    return `<div class="end-kpi"><span>击败 <b>${s.kills}</b></span><span>首领 <b>${s.bosses}</b></span><span>渡船 <b>${s.docked}</b></span><span>秘籍 <b>${volumes}</b></span><span>最高连击 <b>${s.bestHits||0}</b></span><span>最高连斩 <b>${s.comboBest}</b></span>${sets?`<span>合卷触发 <b>${sets}</b></span>`:''}</div>
      <div class="mini-contribs">${members}</div>
      ${record}
      <div class="duo-strip">${links}${fusions}</div>`;
  }
  function tree(member=run?.s.active, focusStyle=null) {
    const demo=!run;
    panel('tree');
    CM.starMap($('overlay'),run||new Run(selected,()=>{},null,openings[selected],difficulty.id,anchorX,openingStyles[selected],openingKeystones[selected]),demo,(drafts,modes,styles,keystones,gems,jump)=>{
      if(demo && modes) {
        if (modes[0]!==CM.manual) openings[selected]=modes[0];
        openingStyles[selected]=styles[0];
        openingKeystones[selected]=keystones?.[0] || '';
        write('school-openings',openingStyles);
        write('keystone-openings',openingKeystones);
        const style=heroes[selected].schoolStyles.find(item=>item.id===styles[0]);
        const ks=CM.keystoneCatalog.find(k=>k.id===openingKeystones[selected]);
        home(); play('pick'); notice(heroes[selected].name+' · 开局采用'+(style?.name || CM.plans[modes[0]])+(ks?' · ✦'+ks.name:''));
        return;
      }
      if(drafts&&run) {
        if (gems) {
          const used = new Set();
          run.s.team.forEach((m, slot) => {
            const row = Array.isArray(gems[slot]) && gems[slot].length === 3 ? gems[slot] : ['', '', ''];
            m.gems = row.map(gid => {
              if (!gid || used.has(gid) || !run.s.starGems?.[gid] || !CM.starGemCatalog.some(g => g.id === gid)) return '';
              used.add(gid);
              return gid;
            });
          });
        }
        drafts.forEach((learned,slot)=>run.update(learned,slot,false,modes[slot],styles[slot],keystones?.[slot]));
        run.recalcTeam(true,true);
        save(); party(); meters(); play('pick');
        if(jump) return showRoute(jump.slot,jump.next);
      }
      panel('');
    },member,focusStyle);
  }
  function showRoute(slot,next) {
    const style=run.stats[slot].schoolStyle;
    if(next==='shop') {
      marketSlot=slot;
      market('school');
      $('overlay').querySelector('.relic-card.current-path')?.scrollIntoView({block:'nearest'});
    } else {
      armory(slot,'skills',style?signatureNode:0);
    }
  }
  // 万象流派图鉴（Y）：一屏纵览 8 大流派进度 + 6 组双流派【万象合流】终极融合！
  function builds() {
    if (!run) return;
    const list=run.synergySummary().sort((a,b)=>b.tier-a.tier||b.count-a.count);
    const fusions=run.fusionSummary();
    const cards=list.map(item=>`<article class="build-card${item.tier>=2?' max':item.tier===1?' on':''}" style="--sc:${item.color}">
      <div class="row spread"><strong>${item.name}</strong><span class="lv-pill">${item.count} / ${item.t4}${item.tier>=2?' ✦圆满':item.tier===1?' ✦共鸣':''}</span></div>
      <p class="${item.tier>=1?'lit':''}"><b>(2)</b> ${item.desc2}</p>
      <p class="${item.tier>=2?'lit':''}"><b>(4)</b> ${item.desc4}</p>
      <small class="build-src">${item.sources.length ? '已集：'+item.sources.slice(0,4).join(' · ')+(item.sources.length>4?'…':'') : item.summary}${item.procs?` · 触发 ${item.procs} 次`:''}</small>
    </article>`).join('');
    const fusionCards=fusions.map(f=>{
      const pairNames=f.pair.map(pid=>synById[pid]?.short||pid).join('2 + ')+'2';
      return `<article class="fusion-card${f.active?' on':''}" style="--fc:${f.color}">
        <div class="row spread"><strong>${f.active?'✦ ':''}${f.name}</strong><small>${f.active?(f.procs?'触发 '+f.procs+'次':'已觉醒'):pairNames}</small></div>
        <p>${f.tip}</p>
      </article>`;
    }).join('');
    show('builds','万象流派与双派合流',`<div class="fit-note row spread">
      <span>遗物、武功、奇门装备、星图单脉(≥5星)、天星灵珠、命格、跨派合招、秘籍与工事均可叠流派！</span>
      <small>两派各达 2 层即觉醒【万象合流】</small></div>
      <div class="build-grid">${cards}</div>
      <div class="fusion-head row spread"><b>✦ 万象合流 · 双流派终极融合 (${fusions.filter(f=>f.active).length}/6)</b><small>任意两派各凑齐 2 件自动觉醒叠加</small></div>
      <div class="fusion-grid">${fusionCards}</div>
      <div class="buttons row compact-btns">${button('tree','星图与灵珠 (T)','outlined')}${button('armory','兵甲与武功 (W)','outlined')}${button('market','江湖 (G)','outlined')}${button('close','继续守关','primary')}</div>`,true,false,true);
  }
  function hire() {
    if(!run.fee)return;
    const currentSchools=run.s.team.map(m=>heroes[m.index].id);
    const cards=heroes.filter(h=>!run.bySchool(h.id)).map(hero=>{
      // 全 15 组跨派合招：招募任何侠客都会与队内所有现役队友解锁对应专属合招！
      const unlocked=duos.filter(d=>d.pair.includes(hero.id) && d.pair.some(id=>currentSchools.includes(id)));
      const pair=unlocked.length ? `✦ 解锁 ${unlocked.length} 组合招：${unlocked.map(d=>d.name).join(' · ')}` : '可与所有五派自由搭配合招';
      const art=`<strong>${hero.school} · ${hero.name}</strong><small>${roles[hero.index]}</small><small class="hire-pair">${pair}</small>`;
      return {count:unlocked.length,card:button('add',`${face(hero)}<span>${art}</span>`,'candidate'+(unlocked.length?' match':''),hero.index)};
    }).sort((a,b)=>b.count-a.count).map(c=>c.card).join('');
    show('hire','招募侠客 · 第 '+(run.s.team.length+1)+' 人',`<div class="fit-note row spread"><span>存银 <b>${run.s.gold}</b> 两 · 招募需 <b>${run.fee}</b> 两 · ${run.s.gold<run.fee?'还差 '+(run.fee-run.s.gold)+' 两':'可招募'}</span><small>1 级入队，经验和武学点从零开始，入队后共享击败经验。</small></div>
      <div class="candidates">${cards}</div>`,true,false,true);
    if(run.s.gold<run.fee)$('overlay').querySelectorAll('.candidate').forEach(el=>el.disabled=true);
  }
  // 合招册和渡船共用入口：支持全 15 组跨派自由合招、万阵齐鸣与「队内合招 / 全15组图鉴」双视图切换。
  function codex(ledger=false) {
    const s=run.s, cargo=run.bookOffer, synList=run.synergySummary();
    const learnedChips=books.map((book,i)=>s.books[i]?`<span class="relic-chip" style="--rc:#ffcf59" title="${book.tip(s.books[i],run.duo)}">${book.name} ${s.books[i]}重</span>`:'').join('');
    if(cargo&&!ledger) {
      const picksLeft=cargo.picksLeft ?? 1, picked=cargo.picked || [];
      const options=cargo.options.map(id=>{
        const book=books[id], rank=s.books[id]+1, taken=picked.includes(id);
        const badge=run.duo&&id%2===0 ? '合招 · '+book.kind : book.kind;
        const group=Math.floor(id/2), set=bookSets[group];
        const current=bookSetRank(s.books,group), next=Math.min(2,rank,s.books[id^1]), unlock=!taken && next>current;
        const pairing=unlock?`${next===2?'升为二阶':'即刻成套'} · ${set.name}`:
          current?`${set.name} · ${current===2?'二阶':'已成套'}`:`${set.name} · 搭${books[id^1].name}`;
        const tag=taken?'已收入':rank>1?'升至 '+rank+' 重':'习得';
        const pills=tagPills(book.tags,synList,s.books[id]>0);
        return `<button data-do="study" data-key="${id}" class="scroll book-${id}${taken?' taken':''}${unlock?' forming':''}" ${taken?'disabled':''}>
          <small>${badge} ${pills}</small><strong>${book.name}</strong><span>${book.tip(rank,run.duo)}</span>
          <small class="scroll-set" title="${set.stages[Math.max(0,next-1)]}">${pairing}${unlock?`<em>${set.stages[next-1]}</em>`:''}</small><b>${tag}</b></button>`;
      }).join('');
      const rerollCost=CM.cargoRerollCost(cargo.paidRerolls||0);
      const change=!cargo.rerolled ? button('reroll','免费换选 1 次','outlined') : !cargo.no ? ''
        : `<button data-do="reroll" class="outlined" ${s.gold>=rerollCost?'':'disabled'}>银两重摇 (${rerollCost} 两)</button>`;
      const extraBtn=!cargo.no ? '' : cargo.boughtExtra ? '<span class="used">已启双卷齐收</span>'
        : `<button data-do="extra-book" class="primary" ${s.gold>=CM.CARGO_EXTRA_COST?'':'disabled'}>双卷齐收 +1 卷 (${CM.CARGO_EXTRA_COST} 两)</button>`;
      show('cargo',`${cargo.no?'第 '+cargo.no+' 艘渡船':'开卷奖励'} · 可选 ${picksLeft} 卷`,`
        <div class="reading row spread"><span>存银 <b>${s.gold}</b> 两 · ${s.dualLink?'万阵齐鸣':run.duo?.name||'全队通用'}</span>${button('ledger','合招册 '+icon('next'),'text-btn')}</div>
        <div class="volumes">${options}</div>
        <div class="buttons row spread">${change}${extraBtn}${button('close','暂存 ('+run.bookOfferCount+')','outlined')}</div>`,true,false,true);
      return;
    }
    const teamDuos=duos.map((d,i)=>({d,i})).filter(({d})=>CM.hasPair(s.team,d));
    const readyPairs=teamDuos.length;
    const dualBanner=s.dualLink
      ? `<div class="dual-banner active"><b>✦ 万阵齐鸣已启 (${readyPairs} 组合招同响)</b><span>队内所有已凑齐合招全部生效、各自独立调息并计入流派羁绊</span></div>`
      : readyPairs>=2
      ? `<div class="dual-banner"><div><b>解锁【万阵齐鸣】</b><span>已凑齐 ${readyPairs} 组合招，解锁后队内全部合招同时触发（4人队可 6 阵同响）！</span></div><button data-do="unlock-dual" class="primary" ${s.gold>=CM.DUAL_LINK_COST?'':'disabled'}>解锁 (${CM.DUAL_LINK_COST} 两)</button></div>`
      : '';
    const tabBar=`<div class="pane-tabs" role="tablist">
      <button data-do="codex-tab" data-key="team" aria-selected="${codexTab==='team'}">当前队内合招 (${readyPairs})</button>
      <button data-do="codex-tab" data-key="all" aria-selected="${codexTab==='all'}">全 15 组跨派合招图鉴</button>
    </div>`;
    let mainArea='';
    if (codexTab==='all') {
      const allCards=duos.map((d,i)=>{
        const pair=d.pair.map(school), ready=CM.hasPair(s.team,d);
        const active=s.dualLink ? ready : i===s.link;
        return `<div class="duo-atlas-card${active?' active':ready?' ready':''}" style="--link:${d.color}" title="${d.tip}">
          <div class="row spread"><strong>${d.name}</strong><small>${pair[0].school}×${pair[1].school}</small></div>
          <div class="row" style="gap:.2em;flex-wrap:wrap">${tagPills(d.tags,synList,active)}</div>
          <p>${d.tip}</p>
        </div>`;
      }).join('');
      mainArea=`<div class="duo-atlas-grid">${allCards}</div>`;
    } else {
      const displayList=readyPairs
        ? teamDuos
        : duos.map((d,i)=>({d,i})).filter(({d})=>d.pair.includes(run.hero.id));
      const rows=displayList.map(({d,i})=>{
        const pair=d.pair.map(school), ready=CM.hasPair(s.team,d);
        const active=s.dualLink ? ready : i===s.link;
        const missing=pair.filter(h=>!run.bySchool(h.id));
        const rank=s.linkRanks?.[i]||1, upCost=CM.linkUpgradeCost(rank);
        const upBtn=ready ? (upCost ? `<button data-do="up-link" data-key="${i}" class="outlined link-up" ${s.gold>=upCost?'':'disabled'}>升${rank+1}重(${upCost}两)</button>` : '<small class="picked-tag">满5重</small>') : '';
        const actBtn=active ? `<b class="picked-tag">${s.dualLink?'齐鸣':'主合招'} ×${s.triggers[i]}</b>` : missing.length ? `<small>招${missing.map(h=>h.school).join('、')}解锁</small>` : button('link','设为主招','outlined',i);
        return `<div class="pair-card compact-pair ${active?'active':''}" style="--link:${d.color}">
          <div class="row spread"><div class="row">${pair.map(face).join('')}<strong>${d.name}</strong></div><span class="lv-pill">${rank}重</span></div>
          <div class="row" style="gap:.22em;margin:.12em 0">${tagPills(d.tags,synList,active)}</div>
          <small>${d.tip}</small>
          <div class="row spread pair-foot">${actBtn}${upBtn}</div>
        </div>`;
      }).join('');
      const sets=bookSets.map((set,i)=>{
        const level=bookSetRank(s.books,i), a=i*2, b=a+1;
        const detail=level ? `第 ${level} 阶 · 触发 ${s.bookUses[i]} 次` : '凑齐两卷成套';
        return `<article class="book-set${level?' active':''}" style="--set:${set.color}">
          <strong>${set.name}</strong><small>${books[a].name}${s.books[a]} · ${books[b].name}${s.books[b]}</small>
          <small>${detail}</small><p>${set.stages[level===2?1:0]}</p></article>`;
      }).join('');
      mainArea=`<div class="triple-grid">${rows}</div>
        <div class="book-sets" aria-label="秘籍合卷">${sets}</div>
        <div class="relic-bag compact-bag"><small class="bag-lbl">秘籍 (${s.books.reduce((sum,rank)=>sum+rank,0)} 卷)</small>${learnedChips||'<small>累计击败 '+STARTER_KILLS+' 人即可开卷</small>'}</div>`;
    }
    show('ledger','合招册 · 存银 '+s.gold+' 两',`${tabBar}${dualBanner}${mainArea}
      <div class="buttons row compact-btns">${cargo?button('codex','返回选卷 ('+run.bookOfferCount+')','primary'):run.fee?button('hire','招募同伴','primary'):''}${button('close','继续守关','outlined')}</div>`,true,false,true);
  }
  // 奇遇、奇门锦囊、关防与遗物共用同一份银两，所有商品附带流派印记与凑羁绊提示。
  function market(tab = null) {
    if (!run) return;
    const s=run.s, t=run.time, synList=run.synergySummary();
    if (tab) marketTab=tab;
    else if (s.adventure) marketTab='adv';
    const oilCost=CM.oilBuyCost(s.oilBuys||0), canOil=s.oil<run.maxOil && s.gold>=oilCost;
    const lampLv=s.lampLevel||0, lampCost=CM.lampUpgradeCost(lampLv);
    const qiCost=CM.qiBuyCost(s.qiBuys||0), qiCd=Math.max(0,(s.qiBuyAt||0)-t), canQi=run.h.hp>0 && run.h.qi<100 && qiCd<=0 && s.gold>=qiCost;
    const boss=run.activeBossForBounty(), stake=CM.bountyStake(s.bountiesWon||0);
    const bountyCard=s.bounty
      ? `<div class="tac-card hot"><b>军令状进行中</b><small>限 ${Math.max(0,s.bounty.deadline-t).toFixed(0)}s 斩${s.bounty.bossName}</small><span>赏 ${Math.round(s.bounty.stake*(s.bounty.mult||run.bountyMultiplier))}两</span></div>`
      : `<button data-do="bounty" class="tac-card ${run.canPlaceBounty()?'gold-ready':''}" ${run.canPlaceBounty()?'':'disabled'}><b>首领军令状</b><small>${boss?'26s 斩'+foes[boss.kind].name:'首领气血须 ≥80%'}</small><span>押 ${stake} 两 · 返 ${Math.round(stake*run.bountyMultiplier)} 两</span></button>`;
    const fallenHtml=s.team.map((m,i)=>m.hp<=0?`<button data-do="buy-revive" data-key="${i}" class="tac-card gold-ready" ${s.gold>=CM.reviveBuyCost(s.reviveBuys||0)?'':'disabled'}><b>买活 ${heroes[m.index].name}</b><small>满血无敌归阵</small><span>${CM.reviveBuyCost(s.reviveBuys||0)} 两</span></button>`:'').join('');
    const tacStrip=`<div class="tac-strip">
      <button data-do="buy-oil" class="tac-card" ${canOil?'':'disabled'}><b>添油 +120</b><small>${s.oil}/${run.maxOil}</small><span>${oilCost} 两</span></button>
      <button data-do="up-lamp" class="tac-card" ${lampCost&&s.gold>=lampCost?'':'disabled'}><b>扩灯 Lv.${lampLv}/3</b><small>上限+120·自回油</small><span>${lampCost?lampCost+' 两':'已满'}</span></button>
      <button data-do="buy-qi" class="tac-card" ${canQi?'':'disabled'}><b>聚气 · ${run.hero.name}</b><small>${qiCd>0?'冷 '+qiCd.toFixed(0)+'s':'立即满真气'}</small><span>${qiCost} 两</span></button>
      ${bountyCard}${fallenHtml}</div>`;
    let body='';
    if (marketTab==='adv') {
      const advCost=Math.round(CM.adventureCost(s.adventuresDone||0)*run.shopDiscount);
      const curAdv=s.adventure ? CM.adventureCatalog.find(e=>e.id===s.adventure) : null;
      const advModsText=CM.describe(s.adventureMods||{});
      const advLogHtml=(s.adventureLog||[]).slice(0,4).map(l=>`<span class="adv-log-chip" style="--ac:${l.color}" title="${l.summary}">✦ ${l.title}</span>`).join('');
      body=(curAdv ? `<section class="adv-box active" style="--ac:${curAdv.color}">
          <div class="row spread"><div><span class="adv-tag">${curAdv.tag}</span><strong>${curAdv.title}</strong></div><small>择一即刻生效</small></div>
          <p class="adv-desc">${curAdv.desc}</p>
          <div class="adv-choices">${curAdv.choices.map((c,i)=>`<button data-do="pick-adventure" data-key="${i}" class="adv-choice">
            <div class="row spread"><b>${c.label}</b><span>${c.risk}</span></div>
            <small>${c.desc}</small>
          </button>`).join('')}</div>
        </section>` : `<section class="adv-box">
          <div class="row spread adv-head">
            <div><h4>江湖奇遇 · 14 种随机机缘</h4><p>寻访高人、天星灵珠阁、幽冥鬼市、天星陨铁炉、墨家秘窟与百晓生，定向补齐流派拼图！</p></div>
            <button data-do="roll-adventure" class="primary adv-roll-btn" ${s.gold>=advCost?'':'disabled'}>寻访奇遇 (${advCost} 两)</button>
          </div>
          ${advModsText?`<div class="adv-summary"><b>累计全队加成：</b>${advModsText}</div>`:''}
          ${advLogHtml?`<div class="adv-logs">${advLogHtml}</div>`:''}
        </section>`)+tacStrip;
    } else if (marketTab==='gems') {
      const ownedCnt=Object.keys(s.starGems||{}).filter(k=>s.starGems[k]).length;
      const cards=CM.starGemCatalog.map(g=>{
        const owned=!!s.starGems?.[g.id], cost=run.starGemCost(g.id), canBuy=!owned && s.gold>=cost;
        const owner=run.gemOwner(g.id);
        const loc=owner ? `${heroes[s.team[owner.slot].index].school}·${heroes[s.team[owner.slot].index].branches[owner.branch].name}脉` : '珠囊闲置';
        return `<div class="gem-shop-card${owned?' owned':''}" style="--gem:${g.color}">
          <div class="row spread"><div><strong>${g.name}</strong> ${tagPills([g.tag],synList,owned)}</div><small>${owned?loc:cost+'两'}</small></div>
          <p class="gem-per">${g.perText}</p>
          <p class="gem-s5">5★：${g.star5Tip}</p>
          ${owned ? `<button data-do="tree" class="outlined">星图换脉 (T)</button>`
            : `<button data-do="buy-gem" data-key="${g.id}" class="${canBuy?'primary':'outlined'}" ${canBuy?'':'disabled'}>购入并镶嵌 (${cost}两)</button>`}
        </div>`;
      }).join('');
      body=`<div class="fit-note row spread"><span>星盘灵珠 (${ownedCnt}/8)：嵌于星图任意支脉，属性随该脉星数成倍成长，5★觉醒质变并计入流派！</span><small>斩第 2/4/6 首领免费赠珠</small></div>
        <div class="gem-shop-grid">${cards}</div>`;
    } else if (marketTab==='gadget') {
      const cards=CM.gadgetCatalog.map(g=>{
        const owned=s.gadgets?.[g.id]||0, cost=run.gadgetCost(g.id), canBuy=owned<5 && s.gold>=cost;
        return `<div class="relic-card build-relic" style="--rc:${g.color}">
          <div class="row spread"><div><strong>${g.name}</strong> <span class="lv-pill">${g.key} 键</span></div><span class="lv-pill">持 ${owned}/5</span></div>
          <p>${g.tip}</p>
          <div class="row spread" style="gap:.4em;margin-top:auto">
            <button data-do="buy-gadget" data-key="${g.id}" class="${canBuy?'primary':'outlined'}" ${canBuy?'':'disabled'}>${owned>=5?'已满 5 枚':'购入 ('+cost+'两)'}</button>
          </div>
        </div>`;
      }).join('');
      body=`<div class="fit-note row spread"><span>战场上按 <b>Z / X / C / V</b> 或点右下锦囊图标随时触发奇门秘宝，临场扭转战局！</span><small>每类最多携带 5 枚</small></div>
        <div class="gadget-grid">${cards}</div>`+tacStrip;
    } else if (marketTab==='fort') {
      const fortsHtml=CM.fortDefs.map(def=>{
        const lv=s.forts?.[def.id]||0, maxed=lv>=3, cost=run.fortCost(def.id);
        const btnText=maxed?'已臻三阶':lv?`升至 ${lv+1} 阶 (${cost}两)`:`建造 (${cost}两)`;
        return `<div class="fort-card ${lv?'built':''}">
          <div class="row spread"><div><strong>${def.name}</strong> ${tagPills(def.tags,synList,lv>0)}</div><span class="lv-pill">${lv?'Lv.'+lv+'/3':'未建'}</span></div>
          <p>${def.tip}</p>
          <button data-do="up-fort" data-key="${def.id}" class="${!maxed&&s.gold>=cost?'primary':'outlined'}" ${!maxed&&s.gold>=cost?'':'disabled'}>${btnText}</button>
        </div>`;
      }).join('');
      body=`<div class="fort-quad">${fortsHtml}</div>`+tacStrip;
    } else if (marketTab==='school') {
      const member=s.team[marketSlot], hero=heroes[member.index];
      const active=run.stats[marketSlot].schoolStyle;
      const members=s.team.map((h,i)=>button('market-member',face(heroes[h.index])+heroes[h.index].school,'',i)).join('');
      const wares=hero.schoolStyles.map(style=>{
        const r=style.relic, owned=run.relicCount(r.id), enabled=active?.id===style.id;
        const cost=Math.round(r.cost*run.shopDiscount);
        const learned=member.learned.includes(style.node), ready=!owned && s.gold>=cost;
        const state=owned ? enabled ? '已生效' : '已收纳' : learned ? '心法已点亮' : `心法 · ${hero.nodes[style.node].name}`;
        return `<div class="relic-card build-relic${enabled?' current-path':''}" style="--rc:${hero.color}">
          <div class="row spread"><div><strong>${r.name}</strong> ${tagPills(r.tags,synList,!!owned)}</div><small>${state}</small></div>
          <p><b>${style.name}</b> · ${r.tip}</p>
          ${CM.routeKeys(style.art,member,owned)}
          ${CM.styleGuide(hero,style,member,run.stats[marketSlot].branchCounts[hero.nodes[style.node].branch],enabled,owned)}
          ${enabled?button('path-skills','查看主修连招','study-link',marketSlot):button('path-map','在星图中查看','study-link',hero.schoolStyles.indexOf(style))}
          ${owned?'':`<button data-do="buy-school" data-key="${r.id}" class="${ready?'primary':'outlined'}" ${ready?'':'disabled'}>${ready?'购入 ('+cost+' 两)':'还差 '+(cost-s.gold)+' 两'}</button>`}
        </div>`;
      }).join('');
      body=`<div class="row school-shop-members" aria-label="选择门派遗物">${members}</div>
        <p class="school-shop-note">按 T 主修心法，按 K 装配对应连招。遗物允许在接招后 3 秒内追式一次，无视该招剩余调息。追式后再接 E，觉醒追加收尾。</p>
        <div class="triple-grid">${wares}</div>`;
    } else {
      const refreshFee=Math.round(CM.shopRefreshCost(s.shopRefreshes||0)*run.shopDiscount);
      const shopHtml=(s.shop||[]).map((id,idx)=>{
        const r=CM.relicCatalog.find(item=>item.id===id);
        if (!r) return '';
        const owned=s.relics?.[id]||0, bought=r.unique && owned, cost=Math.round(r.cost*run.shopDiscount), canBuy=!bought && s.gold>=cost;
        return `<div class="relic-card${r.cursed?' cursed-relic':r.unique?' build-relic':''}" style="--rc:${r.color}">
          <div class="row spread"><div><strong>${r.name}</strong> ${tagPills(r.tags,synList,owned>0)}</div>${r.cursed?`<span class="cursed-pill">禁宝</span>`:owned&&!r.unique?`<span class="lv-pill">×${owned}</span>`:`<small>${r.tag}</small>`}</div>
          <p>${r.tip}</p>
          <button data-do="buy-relic" data-key="${idx}" class="${canBuy?'primary':'outlined'}" ${canBuy?'':'disabled'}>${bought?'已购入':'购入 ('+cost+' 两)'}</button>
        </div>`;
      }).join('');
      const bagHtml=Object.entries(s.relics||{}).filter(([,n])=>n>0).map(([id,n])=>{
        const r=CM.relicCatalog.find(item=>item.id===id);
        return r?`<span class="relic-chip${r.cursed?' cursed':''}" style="--rc:${r.color}" title="${r.tip}">${r.cursed?'☠':''}${r.name}${r.unique?'':' ×'+n}</span>`:'';
      }).join('');
      body=`<div class="row spread pane-subbar"><div class="relic-bag compact-bag">${bagHtml||'<small>尚未购入遗物（含 6 件高险高报【黑市禁宝】）</small>'}</div>
        <button data-do="refresh-shop" class="primary mini-roll" ${s.gold>=refreshFee?'':'disabled'}>刷新货架 (${refreshFee}两)</button></div>
        <div class="triple-grid">${shopHtml}</div>`;
    }
    const nav=`<div class="pane-tabs" role="tablist">
      <button data-do="market-pane" data-key="adv" aria-selected="${marketTab==='adv'}">江湖奇遇${s.adventure?' ✦':''}</button>
      <button data-do="market-pane" data-key="gems" aria-selected="${marketTab==='gems'}">星盘灵珠</button>
      <button data-do="market-pane" data-key="gadget" aria-selected="${marketTab==='gadget'}">奇门锦囊</button>
      <button data-do="market-pane" data-key="fort" aria-selected="${marketTab==='fort'}">关防工事</button>
      <button data-do="market-pane" data-key="relic" aria-selected="${marketTab==='relic'}">江湖行商</button>
      <button data-do="market-pane" data-key="school" aria-selected="${marketTab==='school'}">门派遗物</button>
    </div>`;
    show('market','江湖 · 奇遇与行商',`<div class="armory-bar row spread">
        ${nav}
        <div class="row resources"><span>银 <b>${s.gold}</b></span><span>灯 <b>${s.oil}/${run.maxOil}</b></span><button class="text-btn mini-syn-btn" data-do="builds">万象流派</button></div>
      </div>${body}`,true,false,true);
    if (marketTab==='school') $('overlay').querySelectorAll('[data-do="market-member"]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===marketSlot)));
  }
  // 从战场打开时先处理尚未择定的兵器，再引导到可用的武学点。
  function openArmory() {
    const {team,active}=run.s;
    const choose=needsWeapon(team[active]) ? active : team.findIndex(needsWeapon);
    if (choose>=0) return armory(choose,'weapon');
    const canSpend=(h,i)=>h.skillPoints>0 && h.skillRanks.some((_,k)=>run.skillUpgrade(i,k)?.ready);
    let slot=canSpend(team[active],active) ? active : team.findIndex(canSpend);
    if (slot<0) slot=team.findIndex(h=>h.skillPoints>0);
    if (slot>=0) return armory(slot,'skills');
    return armory(active,run.breakthroughIn() ? null : 'weapon');
  }
  function skillTree(h, hero) {
    const stats=run.stats[armorySlot], style=stats.schoolStyle;
    const arts=CM.chainOptions(hero,style), equipped=run.chainArt(h);
    const branch=arts[skillNode-4], ultimate=h.skillRanks[3]>=CM.CHAIN.ultRank;
    const viewed=branch || equipped, wake=CM.awakeningFor(hero,viewed);
    const stars=style ? stats.branchCounts[hero.nodes[style.node].branch] : 0;
    const follow=viewed?.wake ? `<div class="tree-follow${stats.schoolRelic?' owned':''}">
      <div class="row spread"><b>${style.relic.name}</b>
        ${stats.schoolRelic?'已获得':button('path-shop','行商 · '+Math.round(style.relic.cost*run.shopDiscount)+' 两','study-link',armorySlot)}</div>
      ${CM.routeKeys(viewed,h,stats.schoolRelic)}
      <p>${viewed.echo}</p>
      <small>${hero.branches[hero.nodes[style.node].branch].name} ${stars}★ · 七星觉醒刷新前两招。追式接 E 可斩杀已有「${CM.sweepMarks[hero.id].name}」的普通兵。</small></div>`:'';
    const specs=hero.skills.map((_,i)=>run.skillInfo(i,h));
    const node=(i,content,cls,title)=>`<button class="tree-node ${cls}" data-do="skill-node" data-key="${i}" aria-pressed="${i===skillNode}" aria-label="${title}">${content}</button>`;
    const base=i=>{
      const spec=specs[i], key=castKeys[i], ready=run.skillUpgrade(armorySlot,i)?.ready;
      const lit=i===3?CM.chainReady(h,viewed) && ultimate:spec.rank>=CM.CHAIN.rank;
      const label=i===3?wake.name:spec.name;
      const html=`<span class="tree-icon">${skillIcon(spec.id)}<kbd>${key}</kbd></span>
        <span><b>${label}</b><small>${i===3?(lit?'觉醒':'绝技')+' · ':''}${spec.rank} 阶${ready?' ＋':''}</small></span>`;
      return node(i,html,`base ${i===3?'ultimate':''} ${lit?'lit':''} ${ready?'can-train':''}`,key+' '+spec.name+' '+spec.rank+' 阶，查看研习');
    };
    const routes=arts.map((a,i)=>{
      const on=equipped===a, unlocked=CM.chainReady(h,a);
      const state=on?'已装配':unlocked?'可切换':[a.first,a.next].filter(k=>h.skillRanks[k]<CM.CHAIN.rank).map(k=>castKeys[k]).join('/')+' 需二阶';
      return node(i+4,`<kbd>${a.wake?'★ ':''}${sequence(a)}</kbd><b>${a.name}</b><small>${state}</small>`,
        'branch '+(a.wake?'signature ':'')+(on?'lit equipped':unlocked?'lit':'sealed'),(a.wake?'主修 ':'')+a.name+' '+sequence(a)+' '+state);
    }).join('');
    // 三行中心与 SVG 的 50、150、250 对齐，线路由各派实际前置技生成。
    const wires=arts.map((a,i)=>{
      const x=(i+.5)*300/arts.length;
      const wire=(d,lit,selected)=>`<path d="${d}" class="${lit?'lit':''} ${selected?'selected':''}"/>`;
      return [a.first,a.next].map(k=>{
        const u=50+k*100;
        return wire(`M${u} 50 C${u} 112 ${x} 88 ${x} 150`,h.skillRanks[k]>=CM.CHAIN.rank,
          branch?branch===a:skillNode===k || equipped===a);
      }).join('')+wire(`M${x} 150 C${x} 218 150 182 150 250`,equipped===a && ultimate,viewed===a);
    }).join('');
    const jump=i=>button('skill-node',`${castKeys[i]} · ${specs[i].name} <b>${h.skillRanks[i]} 阶</b>`,'study-link',i);
    let detail;
    if (branch) {
      const ready=CM.chainReady(h,branch), on=equipped===branch;
      const missing=[branch.first,branch.next].find(i=>h.skillRanks[i]<CM.CHAIN.rank);
      detail=`<div class="tree-title"><b>${branch.name}</b><small>${on?'已装配':ready?'已习得':'需两招各二阶'}</small></div>
        <div class="tree-pair">${jump(branch.first)}<span>→</span>${jump(branch.next)}</div>
        <p>${branch.tip}</p>
        <p class="tree-rule">2.4 秒内接招，手动 1 秒内快接回 10 气。${branch.wake?'可在 3 秒内插入遗物追式，无视剩余调息，再留 3 秒接 E。':''}</p>
        ${follow}
        <div class="tree-wake">${jump(3)}<p>${ultimate?'接招后 3 秒内可用':'绝技三阶后可接'} <b>${wake.name}</b>　${wake.tip}</p></div>
        ${ready ? `<button data-do="choose-chain" data-key="${skillNode-4}" class="primary" ${on?'disabled':''}>${on?'已装配 · '+sequence(branch):'免费切换至 '+branch.name}</button>` :
          button('skill-node','去研习 '+specs[missing].name,'primary',missing)}`;
    } else {
      const i=skillNode, raw=hero.skills[i], spec=specs[i], rank=spec.rank;
      const offer=run.skillUpgrade(armorySlot,i), next=offer && run.skillInfo(i,h,rank+1);
      const stat=(key,unit)=>{
        const fmt=n=>key==='power'?Math.round(n*100):key==='reach'?Math.round(n*10)/10:n;
        const now=fmt(spec[key]), after=next && fmt(next[key]);
        return now+(next && now!==after?'<b> → '+after+'</b>':'')+unit;
      };
      const stats=[spec.power?'威力 '+stat('power','%'):'', spec.heal?'疗伤 '+stat('heal','%'):'',
        spec.shield?'护盾 '+stat('shield','%'):'',spec.cooldown?'调息 '+stat('cooldown','s'):'消耗 '+(run.stats[armorySlot].keystone==='endless_qi'?75:100)+' 真气',
        spec.reach?'射程 '+stat('reach',''):''].filter(Boolean);
      const cost=!offer?'':offer.free?'1 武学点':offer.cost+' 两';
      const train=!offer?'已满阶':h.level<offer.required?`需 ${offer.required} 级 · ${cost}`:
        !offer.ready?`还差 ${offer.cost-run.s.gold} 两`:`升至 ${rank+1} 阶 · ${cost}`;
      const links=arts.map((a,k)=>i===a.first || i===a.next ? button('skill-node',sequence(a)+' '+a.name,'study-link',4+k):'').join('');
      detail=`<div class="tree-title"><b>${castKeys[i]} · ${spec.name}</b><small>${rank} / ${CM.MAX_SKILL_RANK} 阶</small></div>
        <div class="tree-stats">${stats.map(line=>'<span>'+line+'</span>').join('')}</div>
        <p>${spec.focusIntro?'初式锁一人，二阶展开范围。':''}${spec.tip}</p>
        <div class="sc-milestones">${[3,5].map(k=>`<span class="${rank>=k?'done':''}">${rank>=k?'✓':'○'} ${k} 阶 · ${raw['r'+k]}${k===3 && i===hero.breakthrough.slot?' · 突破 '+hero.breakthrough.name:''}</span>`).join('')}</div>
        ${i===3?`<div class="tree-wake"><b>${wake.name}</b> · 装配连招，绝技三阶。接招后 3 秒内施放。<p>${wake.tip}</p></div>${follow}`:`<div class="tree-pair">${links}</div>`}
        <button data-do="up-skill" data-key="${i}" class="primary" ${offer?.ready?'':'disabled'}>${train}</button>`;
    }
    return `<div class="skill-tree" style="--school:${hero.color}">
      <div class="tree-board">
        <div class="tree-caption"><b>${hero.school} · ${h.level} 级</b><span>${style?'★ '+style.name+' · 主修连招':'T 点亮心法，解锁第四条连招'}</span></div>
        <div class="tree-nodes${style?' has-style':''}" role="group" aria-label="技能、连招与觉醒">
          <svg aria-hidden="true" viewBox="0 0 300 300" preserveAspectRatio="none">${wires}</svg>
          ${base(0)}${base(1)}${base(2)}${routes}${base(3)}
        </div>
        <div class="tree-foot">${equipped ? '已装配　'+sequence(equipped)+(equipped.wake && stats.schoolRelic?' → ['+castKeys[equipped.extra]+']':'')+(ultimate?' → E '+CM.awakeningFor(hero,equipped).name:' · 绝技三阶可觉醒'):'首条练成的连招自动装配，之后可免费换招'}</div>
      </div>
      <div class="tree-detail" aria-live="polite">${detail}</div>
    </div>
    <details class="attack-lessons"><summary>被动 · ${hero.passive.name}　经验 ${h.xp}/${CM.need(h.level)}</summary><p>${hero.passive.tip}</p>
      <p>每逢偶数级获得 1 武学点，优先用点，点数用完后可花银两研习。每名侠客单独加点。</p></details>`;
  }
  function armory(slot = run.s.active, tab = null, focusNode = null) {
    if (!run) return;
    armorySlot = Math.min(slot, run.s.team.length - 1);
    if (tab) armoryTab = tab;
    const s = run.s, h = s.team[armorySlot], hero = heroes[h.index], p = run.stats[armorySlot], synList = run.synergySummary();
    const art = hero.breakthrough, left = run.breakthroughIn(h);
    if (focusNode!==null) skillNode=focusNode;
    else if (armoryTab==='skills' && (tab || overlay!=='armory' || skillNode===signatureNode && !p.schoolStyle))
      skillNode=h.chainIndex>=0 ? h.chainIndex+4 : p.schoolStyle ? signatureNode : art.slot;
    const tabs = s.team.map((m, i) => `<button data-do="armory-tab" data-key="${i}" class="${i === armorySlot ? 'selected' : ''}">${face(heroes[m.index])}${heroes[m.index].school}<small>${m.level}级</small>${m.skillPoints ? '<em>+' + m.skillPoints + '</em>' : ''}</button>`).join('');
    let body = '';
    if (armoryTab === 'gear') {
      const gearRollFee = Math.round(CM.gearRollCost(s.gearRolls || 0) * run.shopDiscount);
      const curFx = h.gear?.effect ? gearFxById[h.gear.effect] : null;
      const curGear = h.gear
        ? `<div class="gear-equipped row spread" style="--gc:${h.gear.color}"><div><span class="rarity-pill">${h.gear.label}</span> <strong>${h.gear.name}</strong> ${tagPills(h.gear.tags, synList, true)} <span class="gear-mods-inline">${CM.describe(h.gear.mods)}</span>${curFx ? `<div class="gear-fx">✦ 奇门【${curFx.name}】${curFx.tip}</div>` : ''}</div><small>换新折返 ${Math.round(h.gear.price * .5)} 两</small></div>`
        : `<div class="gear-equipped empty"><small>${hero.name}尚未穿戴装备，珍品及以上必带【奇门特效】并计入流派羁绊！</small></div>`;
      const gearOffers = (s.gearShop || []).map((g, idx) => {
        const price = Math.round(g.price * run.forgeDiscount);
        const canBuy = s.gold >= price;
        const fx = g.effect ? gearFxById[g.effect] : null;
        return `<div class="gear-card" style="--gc:${g.color}">
          <div class="row spread"><div><span class="rarity-pill">${g.label}</span> <strong>${g.name}</strong></div><b class="gear-price">${price}两</b></div>
          <div class="gear-mods">${CM.describe(g.mods)}</div>
          ${fx ? `<div class="gear-fx">✦ 【${fx.name}】${tagPills(g.tags, synList)} ${fx.tip}</div>` : '<small class="gear-plain">基础词条装</small>'}
          <button data-do="buy-gear" data-key="${idx}" class="${canBuy ? 'primary' : 'outlined'}" ${canBuy ? '' : 'disabled'}>为${hero.school}换装 (${price}两)</button>
        </div>`;
      }).join('');
      body = `<div class="row spread pane-subbar">${curGear}<button data-do="roll-gear" class="primary mini-roll" ${s.gold >= gearRollFee ? '' : 'disabled'}>刷装备 (${gearRollFee}两)</button></div>
        <div class="triple-grid">${gearOffers}</div>`;
    } else if (armoryTab === 'martial') {
      const martialRollFee = Math.round(CM.martialRollCost(s.martialRolls || 0) * run.shopDiscount);
      const learnedHtml = Object.entries(s.martials || {}).filter(([, r]) => r > 0).map(([id, r]) => {
        const m = CM.martialCatalog.find(item => item.id === id);
        return m ? `<span class="relic-chip" style="--rc:${m.color}" title="${m.tip}">《${m.name}》${r}重</span>` : '';
      }).join('');
      const offers = (s.martialShop || []).map((id, idx) => {
        const m = CM.martialCatalog.find(item => item.id === id);
        if (!m) return '';
        const rank = s.martials?.[id] || 0;
        const cost = CM.martialBuyCost(m, rank, run.forgeDiscount);
        const canBuy = rank < CM.MAX_MARTIAL_RANK && s.gold >= cost;
        return `<div class="martial-card" style="--mc:${m.color}">
          <div class="row spread"><div><span class="rarity-pill">${m.tier}</span> <strong>《${m.name}》</strong>${rank ? ` <span class="lv-pill">${rank}重</span>` : ''}</div><b class="gear-price">${cost}两</b></div>
          <div class="row" style="gap:.25em;margin-top:.22em">${tagPills(m.tags, synList, rank > 0)}</div>
          <p>${m.tip}</p>
          <button data-do="buy-martial" data-key="${idx}" class="${canBuy ? 'primary' : 'outlined'}" ${canBuy ? '' : 'disabled'}>${rank ? `升至 ${rank + 1}重 (${cost}两)` : `习得 (${cost}两)`}</button>
        </div>`;
      }).join('');
      body = `<div class="row spread pane-subbar"><div class="relic-bag compact-bag">${learnedHtml || '<small>14 门全队共享江湖绝学，全部计入万象流派羁绊</small>'}</div>
        <button data-do="roll-martial" class="primary mini-roll" ${s.gold >= martialRollFee ? '' : 'disabled'}>刷武功 (${martialRollFee}两)</button></div>
        <div class="triple-grid">${offers || '<small>十四门江湖绝学已全部臻至五重圆满！</small>'}</div>`;
    } else if (armoryTab === 'weapon') {
      const tierIdx = CM.weaponTierOf(h.weaponLevel || 0), tier = CM.weaponTiers[tierIdx];
      const chosen = h.weaponLevel >= 2 && h.weaponPath >= 0 ? hero.weapons.choices[h.weaponPath] : null;
      const subChosen = h.weaponLevel >= 6 && h.weaponSubPath >= 0 ? hero.weapons.choices[h.weaponSubPath] : null;
      const weaponName = chosen ? (subChosen ? chosen.name.slice(0, 4) + ' · ' + subChosen.name : chosen.name) : hero.weapons.starter;
      const nextCost = CM.weaponCost(h.weaponLevel || 0, run.forgeDiscount);
      const fuseCost = Math.round(CM.FUSE_WEAPON_COST * run.forgeDiscount);
      const hasStone = (s.forgeStones || 0) > 0, maxed = h.weaponLevel >= CM.MAX_WEAPON_LEVEL;
      const canForge = !maxed && (hasStone || s.gold >= nextCost);
      const forgeBtnText = maxed ? (!chosen ? '已满 +6 · 请择兵' : subChosen ? '双魂神兵 (+6)' : '已满 +6 · 可双魂融合') : hasStone ? `玄铁免费锻 → +${h.weaponLevel + 1}` : `锻造 → +${h.weaponLevel + 1} (${nextCost}两)`;
      const choicesHtml = hero.weapons.choices.map((c, idx) => {
        const picked = h.weaponPath === idx && h.weaponLevel >= 2;
        const fused = h.weaponLevel >= 6 && h.weaponSubPath === idx;
        const locked = h.weaponLevel < 2;
        const modsTxt = Object.entries(c.mods).map(([k, v]) => CM.stats[k][0] + '+' + (h.weaponLevel >= 6 ? Math.round(v * (fused ? .75 : 1.25)) : v) + CM.stats[k][1]).join(' · ');
        let btn;
        if (locked) btn = '<small>强化至 +2 解锁</small>';
        else if (picked) btn = '<b class="picked-tag">主神兵 · 生效中</b>';
        else if (fused) btn = '<b class="fused-tag">✦ 双魂副兵</b>';
        else if (!chosen) btn = button('choose-weapon', '免费择定', 'outlined', idx);
        else {
          btn = `<button data-do="choose-weapon" data-key="${idx}" class="outlined" ${s.gold>=CM.SWITCH_WEAPON_COST?'':'disabled'}>切换 (${CM.SWITCH_WEAPON_COST}两)</button>`;
          if (maxed) btn = `<div class="row w-btns">${btn}<button data-do="fuse-weapon" data-key="${idx}" class="primary" ${s.gold>=fuseCost?'':'disabled'}>双魂(${fuseCost}两)</button></div>`;
        }
        return `<div class="weapon-choice ${picked ? 'picked' : fused ? 'fused' : ''}" style="--wtint:${c.tint}">
          <div class="row spread"><strong>${c.name}</strong><small>${c.tag}</small></div>
          <div class="w-mods">${modsTxt}</div>
          <p>${c.tip}</p>${c.id===art.weapon?'<strong class="art-tag">装备即突破 · '+art.name+'</strong>':''}${btn}</div>`;
      }).join('');
      body = `<div class="weapon-hero compact-hero row spread" style="--tier:${tier.color}">
        <div><div class="wh-title row"><span class="tier-badge">${tier.name}</span><h3>${weaponName} +${h.weaponLevel || 0}</h3></div>
        <div class="stat-chips"><span>威力 ${p.atk}</span><span>射程 ${p.range}格</span><span>范围 ${Math.round(p.areaScale * 100)}%</span><span>攻速 ${p.period.toFixed(2)}s</span></div></div>
        <button data-do="forge-weapon" class="primary mini-roll" ${canForge ? '' : 'disabled'}>${forgeBtnText}</button></div>
        <div class="triple-grid">${choicesHtml}</div>`;
    } else {
      body=skillTree(h,hero);
    }
    const nav = `<div class="pane-tabs" role="tablist">
      <button data-do="armory-pane" data-key="gear" aria-selected="${armoryTab==='gear'}">刷装备</button>
      <button data-do="armory-pane" data-key="martial" aria-selected="${armoryTab==='martial'}">刷武功</button>
      <button data-do="armory-pane" data-key="weapon" aria-selected="${armoryTab==='weapon'}">门派神兵${(s.forgeStones||0)?' +'+s.forgeStones:''}</button>
      <button data-do="armory-pane" data-key="skills" aria-selected="${armoryTab==='skills'}">技能树 · K${h.skillPoints?' +'+h.skillPoints:''}</button>
    </div>`;
    const path = h.skillRanks[art.slot]>=3 ? '武学已成 · 换兵仍生效' : left ?
      '靠神兵发动 · '+hero.skills[art.slot].name+'练至 3 阶后可自由换兵' : breakthroughGoal(hero,h)+'，任选其一';
    const banner = armoryTab==='weapon' || armoryTab==='skills' ? `
      <div class="art-banner ${left?'active':''}" role="status">
        <b>${art.name} · ${left?breakthroughCount(left):'待突破'}</b>　${path}
        <div>首次突破后下一击发动，之后每 ${CM.BREAKTHROUGH_GAP} 次普攻发动一次。${art.tip}</div>
      </div>` : '';
    show('armory', '兵甲与武功', `<div class="armory-bar row spread"><div class="row members">${tabs}</div>
      <div class="row resources"><span>银 <b>${s.gold}</b></span><span>玄铁 <b>${s.forgeStones || 0}</b></span><span>武学点 <b>${h.skillPoints || 0}</b></span></div></div>
      ${nav}${armoryTab==='skills' ? body+banner : banner+body}`, true, false, true);
    if (armoryTab==='skills') {
      const current=$('overlay').querySelector('.tree-node[aria-pressed="true"]');
      current?.focus({preventScroll:true});
    }
  }
  function pause() {
    if(!run || run.ended)return;
    save();
    show('pause','烽火暂歇 · '+run.difficulty.name,`<div class="pause-meta row spread">
        <span>守关 <b>${seconds(run.time)}</b> · 击败 <b>${run.s.kills}</b> · 连斩 <b>${run.s.comboBest||0}</b></span>
        <span>${run.hero.school} 气血 ${Math.ceil(run.h.hp)}/${run.p.max} · 威力 ${run.p.atk} · 射程 ${run.p.range}</span>
      </div>
      ${stanceControlHtml(run.s.anchorX)}
      <div class="pause-grid">
        ${button('close','继续守关','primary')}
        ${button('tree','门派星座 (T)','outlined')}
        ${button('builds','万象流派 (Y)','outlined')}
        ${button('armory','兵甲与武功 (W)','outlined')}
        ${button('market','江湖 (G)','outlined')}
        ${button('codex',run.bookOfferCount?'领取秘籍 (B)':'合招册 (B)','outlined')}
        ${button('report','战斗统计','outlined')}
        ${reduced.matches?'<button class="outlined" disabled>已减弱动态</button>':button('shake','震屏 · '+(shake?'开':'关'),'outlined')}
        ${button('home','保存并返回','outlined')}
      </div>`,true,false,true);
  }
  function guide() {
    const duration=ticks=>Number((ticks*STEP).toFixed(1));
    const hero=run?.hero || heroes[selected];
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
      <h3>难度与续守</h3><p>共有 20 个难度，守满 12 分钟且城灯未灭即通关，首次通关解锁下一级。各关独立保存对局和纪录。当前难度的首领打法为「${CM.chiefTactics(difficulty.level).label}」。首领每 ${CM.balance.bossPeriod} 秒来袭，登场后小兵停止增援 ${CM.balance.troopPause} 秒。「${difficulty.name}」档第一阶段每次大招后调息 ${difficulty.rest} 秒。每多一名队友，新入场的小兵与精英气血增加 15%，首领增加 60%，均以单人气血为基准。</p>
      <h3>开局与普攻演变</h3><p>六派普通攻击均以单体起手。伤害小招的初式只锁一人。将该招练到二阶、侠客升到 ${CM.FAN_OUT_LEVEL} 级或选定神兵，即可打出完整范围。主修改招可提前改变对应招式。</p>
      ${CM.attackGuide(hero)}
      <h3>技能树与手动快接 · K</h3><p>点击技能旁的连招名或按 K。按亮起的下一招，在 2.4 秒内接招。手动模式前 1 秒快接能提前收招，额外回复 10 点基础真气。绝技三阶后，衔接成功再于 3 秒内用 E 觉醒，消耗与平时相同。</p>
      <p>星图主修心法会在技能树增加一条 ★ 连招。配上本脉专属遗物，接招后可在 3 秒内无视调息追一招，随后还有 3 秒接 E。主修脉满七星，专属觉醒刷新前两招。若先用了追式，这次觉醒还会斩杀已有「${CM.sweepMarks[hero.id].name}」的普通兵，精英和首领免疫七星斩。</p>
      <p>手动直击招式打中正在起手的小兵可截击。浮空时敌人不能行动，仍能追击。精英与首领免疫挑空与截击。右上角的连击累计 1.4 秒内相连的命中，连斩按击败人数单独计算。</p>
      ${CM.chainGuide(hero,run?.h)}
      <h3>门派突破 · ${hero.breakthrough.name}</h3><p>开局有 ${CM.balance.initialQi} 点真气。按 W 选择一条路线突破，${breakthroughGoal(hero)}。只靠神兵突破时，换下该兵器会暂停效果。</p>
      <p>首次突破后下一击发动，之后每 ${CM.BREAKTHROUGH_GAP} 次普攻发动一次。${hero.breakthrough.tip}</p>
      <h3>招募与修为</h3><p>开局 ${CM.balance.gold} 两。按 R 招募第 2、3、4 名侠客，依次花费 ${CM.balance.hire2}、${CM.balance.hire3}、${CM.balance.hire4} 两。新侠客从 1 级、零经验开始。入队后每人都获得完整的击败经验，轻兵只计连斩和回气。切换头像查看个人进度。</p>
      <p>侠客每升一级增加 ${CM.balance.levelHp} 点基础气血和 ${percent(CM.balance.levelPower)} 基础威力。每级 1 点悟性，基础上限 ${CM.limit} 点，全队顿悟另计。星图可以自动配点。每到偶数级获得 1 点个人武学点，按 K 在技能树中自己选招研习。</p>
      <h3>门派连招与武学成长</h3><p>侠客达到 ${CM.skillLevels.slice(1).join('、')} 级后，分别开放技能第 2、3、4、5 阶。研习优先消耗 1 点武学点，没有点数时可用银两。第 3、5 阶会解锁新效果。自动施招和星图流派都不会替你升级技能。</p>
      ${CM.skillList(run?.hero || heroes[selected], run?.p || CM.attributes(heroes[selected], [], 1), run?.h.skillRanks || [1, 1, 1, 1])}
      <h3>神兵铸造与射程成长</h3><p>初始侠客射程较短，需靠升级、点亮星座星位、锻造神兵与研习武学逐步扩大攻击距离与技能范围。击败首领必得【玄铁】，在「兵甲（W）」中可免费锻造兵器；强化至 +2 阶（精钢）可三选一门派神兵流派，+6 阶触发神兵觉醒！</p>
      <h3>横屏双指操控（手游键位）</h3><p><b>左手摇杆</b>：在左下角任意位置按下并拖动，360° 自由控制当前主控侠客走位、绕背玄甲将、拉扯躲首领红圈或走位接唐门飞轮；松手后稳住片刻再自动迎敌，可与右手技能双指同时操作。键鼠端也可用方向键 ↑↓←→ 走位。</p>
      <p><b>右手扇形技能轮盘</b>：右下核心大圆为绝技（E），内环三弧依次为 1/2/3 技能（A / S / D），外弧双圆为召唤师技能位「踏风（Q）」与「招架（F）」，左上方圆形徽章为「奇门锦囊（Z/X/C/V）」。轻点方向技自动索敌，按住拖动可精准瞄准，拖入右上红圈松手取消施放。</p>
      <h3>踏风与手动瞄准</h3><p>按住踏风拖动，松手沿预览路径移动，最远 ${CM.balance.dashRange} 格。也可点击战场空白处，或轻点踏风自动选择方向。穿过蓄力中的首领能打断重击。</p>
      <p>门派技能默认自动施放，点技能盘上方胶囊切换。手动时，鼠标移到战场内，按 Q 或方向技能快捷键可朝光标施放。两种模式都能拖动方向技能瞄准，右上可在 1×、2×、3× 速度间切换。</p>
      <h3>武当 · 踏风追锋</h3><p>用剑气、剑牢、御剑普攻或成功招架刻下剑印。手动踏风耗掉沿途首个目标的剑印，${PURSUIT.window} 秒内可再踏一次，一轮最多追加 ${PURSUIT.followups} 次。踏空会断开追锋，同一目标隔 ${PURSUIT.lock} 秒才能再借势。也可留剑印给两仪或七截阵引爆。</p>
      <p>脚下剑印变金时可斩杀。普通兵气血至 ${percent(PURSUIT.troop)}、精英至 ${percent(PURSUIT.elite)} 即可收割。首领气血至 ${percent(PURSUIT.chief)} 时须用追加踏风。追加踏风可以破招，护体由普通踏风提供。</p>
      <h3>各派手动招式</h3><p>少林成功招架后，可立即用伏虎反击并震地回血。唐门在飞轮折返前移动可改变返程刃路，接住可疾攻并缩短透骨调息。峨眉可拖动莲心，指定先援护的队友。丐帮可拖动醉步换侧，在落点一扫，再接擒龙或龙掌。明教在火墙旁施放引爆，可消耗一道火墙，让回火沿原路灼伤圈外敌人。</p>
      <h3>招架与聚气</h3>
      <p>当前侠客即将受击时，脚下与招架键会亮金光。按 F 或点「招架」原地防守 ${duration(PARRY.window)} 秒，能挡首领的普攻和招式直击。小兵攻击、幻影和地面余火需要躲避。招架时暂停出招和踏风，按下后调息 ${duration(PARRY.cooldown)} 秒。自动战斗也要手动招架。</p>
      <p>挡住第一击立即回 ${PARRY.gain} 点基础真气，随后聚气 ${duration(PARRY.duration)} 秒，每秒额外回 ${PARRY.recovery} 点。星图的真气获取加成生效。一次招架可挡多击，回气只触发一次。再次成功会刷新聚气时间。</p>
      <h3>首领招式</h3><p>左上角显示下一招。红色预警标出危险区，外圈收缩条和首领栏提示出招时机，环形招式中央可躲避。气血降至 ${CM.balance.phase2}% 和 ${CM.balance.phase3}% 时首领会加快出招，${foes[10].name}还会追加火区和幻影。难度 6 起会连续出招，每段重新锁定并独立预警。招架可挡住当前一击，踏风穿过蓄力中的首领可以中止整套连招。点下方首领名字查看变招条件。</p>
      ${chiefs}
      <h3>万象流派、双派合流与群侠合壁</h3><p>遗物（34 件含 6 件高险高报【黑市禁宝】）、14 门江湖武功、12 种装备奇门特效、星图单脉（≥5星）、8 颗【天星灵珠】、8 枚【天星命格】、15 组全跨派合招、渡船秘籍与 4 座工事（含【天雷八卦塔】）均带有流派印记。凑齐 2 件或 4 件激活八大流派质变；任意配对的两大流派各达 2 层即自动觉醒<b>6 组【万象合流】双流派终极融合</b>（剑雷风暴、焚城毒焰、暗金刺客、圣盾天罡、冰火剑莲、神机轰雷）！按 <b>Y</b> 随时查看。</p>
      <p>六大门派两两组合皆有专属跨派合招（全 <b>15 组</b>）。凑齐至少 2 组可花费 ${CM.DUAL_LINK_COST} 两解锁<b>【万阵齐鸣】</b>，让四人队最多 6 组合招全部同时生效！</p>
      <p>在星图（T）中，点亮 4 颗星位可免费激活并切换八大规则改写型<b>【天星命格】</b>（含金镖散财、合招宗师），并可将购得或击败第 2/4/6 首领免费获赠的 <b>8 颗天星灵珠</b> 自由镶嵌到任意支脉中，星数越深珠威越盛，5 星觉醒质变！</p>
      <h3>奇门锦囊与主动道具</h3><p>在「江湖（G）」→「奇门锦囊」可储备<b>霹雳火雷（Z）、冰魄寒玉（X）、狂战烈酒（C）、墨家奇门阵（V）</b>，战中一键施放瞬间破局！</p>
      <h3>银两成长：刷装备、刷武功与 14 种江湖奇遇</h3><p>在「兵甲（W）」中可刷带<b>奇门特效</b>的五档装备与 14 门全队共享江湖武功，在「江湖（G）」中可寻访 14 种江湖奇遇（含天星灵珠阁、幽冥鬼市）、选购 8 颗星盘灵珠、建造四大工事与 34 件行商/黑市遗物。</p>
      <p>击败普通兵、精英、首领分别获得 ${CM.balance.troopGold}、${CM.balance.eliteGold}、${CM.balance.chiefGold} 两，每十连斩另得 ${CM.balance.chainGold} 两。首领气血尚有 80% 或更多时可立军令状，26 秒内击败可连本带利收回 1.5 倍押银，持有破釜战鼓时为 2 倍。</p>
      <h3>快捷键</h3><p>1–4 切人，↑↓←→ 走位，A/S/D/E 技能，Q 踏风，F 招架，Z/X/C/V 奇门锦囊，T 星座，Y 万象流派，W 兵甲，G 江湖，R 招募，B 合招与秘籍，空格暂停，Esc 返回。</p></div>${button('close','知道了','primary')}`,true);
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
        return enter(record().saved);
      case 'start': {
        const {saved}=record();
        play('click');
        if (saved) return show('new','重新点灯',`<p>新局将覆盖「${difficulty.name}」守关 ${seconds(saved.tick*STEP)} 进度，其他难度不受影响。</p><div class="row buttons compact-btns">${button('close','保留进度','outlined')}${button('again','开始新局','primary')}</div>`,false,false,true);
        return enter();
      }
      case 'stance': setStance(n); return;
      case 'again': return enter();
      case 'continue': return enter(record().saved);
      case 'home': save(); return home();
      case 'help': play('open'); return guide();
      case 'sound': sound=!sound;write('sound',sound); if(sound){audioOn();ambientStart();play('click');} else ambientStop(); return controls();
      case 'full': return fullscreen();
      case 'close': play('click'); return panel('');
      case 'tree': play('open'); return tree();
      case 'path-map': play('open'); return tree(marketSlot,heroes[run.s.team[marketSlot].index].schoolStyles[n]);
      case 'path-skills': play('open'); return showRoute(n,'skills');
      case 'path-shop': play('open'); return showRoute(n,'shop');
      case 'builds': play('open'); return builds();
      case 'buy-gadget':
        if (run.buyGadget(String(n))) { save(); meters(); play('pick'); market('gadget'); }
        return;
      case 'buy-gem':
        if (run.buyStarGem(String(n))) { save(); party(); meters(); play('level'); market('gems'); }
        return;
      case 'codex-tab':
        codexTab=String(n)==='all'?'all':'team';
        play('click');
        return codex(true);
      case 'use-gadget':
        if (run.useGadget(String(n))) { save(); meters(); }
        return;
      case 'breakthrough': {
        play('open');
        const h=run.h, slot=run.hero.breakthrough.slot;
        const train=run.skillUpgrade(run.s.active,slot)?.ready;
        return armory(run.s.active,needsWeapon(h) || (!train && !run.breakthroughIn()) ? 'weapon' : 'skills');
      }
      case 'armory': play('open'); return openArmory();
      case 'skills': play('open'); return armory(run.s.active,'skills');
      case 'skill-node':
        skillNode=n;
        play('click');
        return armory(armorySlot);
      case 'choose-chain':
        if (run.chooseChain(armorySlot,n)) {
          save(); meters(); play('pick'); armory(armorySlot);
        }
        return;
      case 'armory-tab': play('click'); return armory(n,armoryTab);
      case 'armory-pane': play('click'); return armory(armorySlot, String(n));
      case 'roll-gear':
        if (run.refreshGearShop()) { save(); meters(); play('click'); armory(armorySlot); }
        return;
      case 'buy-gear': {
        const res = run.buyGear(armorySlot, n);
        if (res) { save(); party(); meters(); play('level'); armory(armorySlot); }
        return;
      }
      case 'roll-martial':
        if (run.refreshMartialShop()) { save(); meters(); play('click'); armory(armorySlot); }
        return;
      case 'buy-martial': {
        const res = run.buyMartial(n);
        if (res) { save(); party(); meters(); play('level'); armory(armorySlot); }
        return;
      }
      case 'forge-weapon':
        if (run.upgradeWeapon(armorySlot)) {
          save(); party(); meters(); play('level'); armory(armorySlot);
        }
        return;
      case 'choose-weapon':
        if (run.chooseWeapon(armorySlot, n)) {
          save(); party(); meters(); play('pick'); armory(armorySlot);
        }
        return;
      case 'fuse-weapon':
        if (run.fuseWeapon(armorySlot, n)) {
          save(); party(); meters(); play('level'); armory(armorySlot);
        }
        return;
      case 'up-skill':
        if (run.upgradeSkill(armorySlot, n)) {
          save(); party(); meters(); play('level'); armory(armorySlot);
          const node=$('overlay').querySelector('.tree-node[aria-pressed="true"]');
          if (!reduced.matches) node.animate([{filter:'brightness(1.8)'},{filter:'none'}],{duration:330});
          $('overlay').querySelector('[data-do="up-skill"]').scrollIntoView({block:'nearest'});
        }
        return;
      case 'market': {
        marketSlot=run.s.active;
        const relic=run.p.schoolStyle?.relic;
        play('open');
        return market(!run.s.adventure && relic && !run.relicCount(relic.id) && run.s.gold>=Math.round(relic.cost*run.shopDiscount) ? 'school' : null);
      }
      case 'market-pane': play('click'); return market(String(n));
      case 'market-member':
        if (run.s.team[n]) { marketSlot=n; play('click'); market('school'); }
        return;
      case 'buy-school':
        if (run.buySchoolRelic(marketSlot,n)) { save(); party(); meters(); play('level'); market('school'); }
        return;
      case 'roll-adventure':
        if (run.rollAdventure()) { save(); meters(); play('open'); market(); }
        return;
      case 'pick-adventure': {
        const res = run.resolveAdventure(n);
        if (res) {
          save(); party(); meters(); play('level'); market();
          notice(res.summary);
        }
        return;
      }
      case 'up-fort':
        if (run.upgradeFort(String(n))) { save(); meters(); play('level'); market(); }
        return;
      case 'buy-relic':
        if (run.buyRelic(n)) { save(); party(); meters(); play('level'); market(); }
        return;
      case 'refresh-shop':
        if (run.refreshShop()) { save(); meters(); play('click'); market(); }
        return;
      case 'buy-oil':
        if (run.buyOil()) { save(); meters(); play('lamp'); market(); }
        return;
      case 'up-lamp':
        if (run.upgradeLamp()) { save(); meters(); play('level'); market(); }
        return;
      case 'buy-revive':
        if (run.buyRevive(n)) { save(); meters(); play('lamp'); market(); }
        return;
      case 'buy-qi':
        if (run.buyQi()) { save(); meters(); play('pick'); market(); }
        return;
      case 'bounty':
        if (run.placeBounty()) {
          save(); meters(); play('level');
          if (overlay === 'market') market();
        }
        return;
      case 'extra-book':
        if (run.buyExtraBook()) { save(); meters(); play('level'); codex(); }
        return;
      case 'up-link':
        if (run.upgradeLink(n)) { save(); meters(); play('level'); codex(true); }
        return;
      case 'unlock-dual':
        if (run.unlockDualLink()) { save(); meters(); play('level'); codex(true); }
        return;
      case 'pause': return pause();
      case 'report': return show('report','战斗统计',`<div class="end-fit">${battleReport()}<div class="buttons compact-btns">${button('pause','返回暂停','outlined')}${button('close','继续守关','primary')}</div></div>`,true,false,true);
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
      case 'study': {
        const group=Math.floor(n/2), beforeSet=bookSetRank(run.s.books,group);
        if(run.study(n)) {
          save(); meters(); play('level');
          const setRank=bookSetRank(run.s.books,group), stillPicking=run.bookOffer?.picked?.length;
          if (stillPicking) codex();
          else panel('');
          if (setRank>beforeSet) {
            scene.add(run.time,'relight',{x:run.h.x,y:run.h.y},bookSets[group].color);
            notice(bookSets[group].name+' · '+(setRank===2?'升至二阶':'合卷已成'));
          } else notice('习得「'+books[n].name+'」 · '+run.s.books[n]+' 重'+(run.bookOfferCount?' · 尚有 '+run.bookOfferCount+' 份':''));
        }
        return;
      }
      case 'speed': speed=speed===1?2:speed===2?3:1; play('click'); return controls();
      case 'hire': return hire();
      case 'add':
        if(run.recruit(n)) {
          panel('');party();meters();save();play('pick');
          const unlocked=duos.filter(d=>d.pair.includes(heroes[n].id)&&CM.hasPair(run.s.team,d));
          notice(heroes[n].name+' · 1 级入阵 · 解锁 '+unlocked.map(d=>d.name).join(' · '));
        }
        return;
      case 'focus':
        if(!run.s.team[n])return;
        if(run.s.active===n)return tree();
        run.s.active=n; party(); meters(); play('click'); return;
      case 'automatic':
        run.h.auto=!run.h.auto;
        run.h.pursuit=null;
        run.h.riposteUntil=0;
        notice(run.hero.name+' · '+(run.h.auto ? '自动施招' : manualTips[run.hero.id]));
        party(); break;
      case 'dash': run.dash(n || null); break;
      case 'parry':
        if (run.parry()) cancelAim();
        break;
      case 'cast': run.cast(n,stick); break;
    }
    if(run) { meters(); if(checkpoint)save(); }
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
  moveZone.addEventListener('pointermove',updateMoveJoy);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    moveZone.addEventListener(type,e=>{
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
    const {origin,start,button}=aiming;
    const end=scene.point(e), dx=e.clientX-start.x, dy=e.clientY-start.y, pixels=Math.hypot(dx,dy);
    // 贴屏边拖动时缩短摇杆行程，右下角的落点技向右、向下也能打满射程。
    const roomX=dx ? (dx>0 ? innerWidth-start.x : start.x)*pixels/Math.abs(dx) : Infinity;
    const roomY=dy ? (dy>0 ? innerHeight-start.y : start.y)*pixels/Math.abs(dy) : Infinity;
    const travel=Math.max(15,Math.min(button.clientWidth*.84,roomX-10,roomY-10));
    aiming.stick=pixels<7 ? null : {
      angle:Math.atan2(end.y-origin.y,end.x-origin.x),
      power:Math.min(1,(pixels-6)/travel),
    };
    // 使用战场角度绘制摇杆，竖屏旋转后的舞台也能对齐瞄准方向。
    const offset=(aiming.stick?.power || 0)*Math.min(button.clientWidth*.68,48);
    const angle=aiming.stick?.angle || 0;
    button.style.setProperty('--dx',Math.cos(angle)*offset+'px');
    button.style.setProperty('--dy',Math.sin(angle)*offset+'px');
    const box=$('cancel-cast').getBoundingClientRect();
    aiming.cancel=e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom;
    $('cancel-cast').classList.toggle('over',aiming.cancel);
    const skill=aiming.dash?null:run.skillInfo(aiming.slot);
    const name=aiming.dash?'踏风':skill.name;
    const prompt=skill?.guide ? '拖向敌人选首击' : skill?.backStep ? '松手折返' : aiming.stick ? (aiming.dash?'松手踏风':'松手施放') :
      skill?.shape==='ally' ? '拖动选择队友' : skill?.school==='carry_mist' ? '拖动选择折返点' :
        skill?.shape==='step' || skill?.shape==='spot' || skill?.school==='cross_wall' ? '拖动选择落点' : '拖动选择方向';
    label('cast-hint',aiming.cancel?'松手取消':name+' · '+prompt);
  }
  let dragButton=null;
  $('skills').addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-cast],#dash');
    if (!aiming) dragButton=null;
    if (aiming || overlay || !run || !button || button.disabled || button.dataset.aim!=='true' || e.button!==0) return;
    e.preventDefault();
    if (sound) { audioOn(); ambientStart(); }
    button.setPointerCapture(e.pointerId);
    const slot=+button.dataset.cast, cue=run.chainCue();
    const linked=cue && (cue.extra===slot || slot===3 && cue.slot===3 && run.h.skillRanks[3]>=CM.CHAIN.ultRank);
    dragButton=button;
    aiming={dash:button.id==='dash',slot,cue:linked?cue:null,button,pointer:e.pointerId,origin:scene.point(e),start:{x:e.clientX,y:e.clientY}};
    run.aiming=true;
    button.classList.add('aiming');
    $('stage').classList.add('aim-active');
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
    const cast=e.target.closest('[data-cast]');
    if (cast) {
      // 追击结束后 E 可能已变回点按，仍要吞掉这次拖动派生的 click。键盘激活不受影响。
      if (!cast.disabled && (!e.detail || cast!==dragButton && cast.dataset.aim!=='true')) action('cast',+cast.dataset.cast);
      return;
    }
    const el=e.target.closest('[data-do]');
    if (e.detail && (el===$('parry') || el===$('dash'))) return;
    const strOps = new Set(['up-fort','armory-pane','market-pane','buy-school','buy-gadget','use-gadget','buy-gem','codex-tab']);
    if(el&&!el.disabled)action(el.dataset.do, strOps.has(el.dataset.do) ? el.dataset.key : Number(el.dataset.key));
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
    if (aiming && e.code!=='KeyF') { if (e.key==='Escape') cancelAim(); return; }
    if(sound){audioOn();ambientStart();}
    if(overlay) {
      if(overlay==='armory' && e.code==='KeyK') {
        e.preventDefault();
        if(armoryTab==='skills') panel('');
        else armory(armorySlot,'skills');
        return;
      }
      if(overlay!=='end'&&(e.key==='Escape'||e.code==='Space'&&overlay==='pause')) {e.preventDefault();panel('');}
      return;
    }
    if(!run)return;
    const slot=castKeys.findIndex(key=>e.code==='Key'+key);
    const point=run.isManual() ? cursor : null;
    if(slot>=0) {
      e.preventDefault();
      const spec=run.skillInfo(slot);
      const destination=point || ((spec.school || spec.source) ? cursor : null);
      if (!destination || !spec.aimable) return action('cast',slot);
      return action('cast',slot,cursorAim(spec,destination));
    }
    const gadgetKeys = { KeyZ:'bomb', KeyX:'frost', KeyC:'wine', KeyV:'array' };
    if (gadgetKeys[e.code]) { e.preventDefault(); return action('use-gadget', gadgetKeys[e.code]); }
    const key={KeyQ:'dash',KeyF:'parry',KeyT:'tree',KeyY:'builds',KeyW:'armory',KeyK:'skills',KeyG:'market',KeyR:'hire',KeyB:'codex',Space:'pause',Escape:'pause'}[e.code];
    if(key){e.preventDefault();action(key,key==='dash' ? point : undefined);}
    if(/^[1-4]$/.test(e.key))action('focus',+e.key-1);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&run?.s.oil&&!overlay)pause();});
  window.addEventListener('pagehide',save);
  home();
})();
