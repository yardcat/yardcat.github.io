// 管理页、本机服务和试玩页共用同一份字段定义。默认值直接取自当前战斗引擎。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { heroes, balance, foes, PARRY } = CM;
  const defaults = { version: 6 };
  const groups = [];
  const entries = [];
  const num = (label,min,max,step=1) => ({label,min,max,step});
  const text = (label,max=10) => ({label,max,type:'text'});
  const seconds = (label,min=.1,max=60,step=.05) => num(label+' · 秒',min,max,step);
  const factor = label => num(label+' · 倍',.05,10,.01);
  const name = text('名称',8);
  function group(id,title,icon) {
    const section={id,title,icon,items:[]};
    groups.push(section);
    defaults[id]={};
    return (key,title,hint,source,schema,options={})=>{
      const values={};
      const fields=Object.entries(schema).map(([field,descriptor])=>{
        values[field]=source[field];
        return {key:field,...descriptor};
      });
      defaults[id][key]=values;
      const item={group:id,key,title,hint,fields,source,...options};
      entries.push(item);
      section.items.push(item);
    };
  }

  const rules=group('rules','数值与节奏','sliders');
  rules('start','开局与招募','各难度共用开局资源。招募价格按入队后总人数计算，新侠客从 1 级、零经验开始。',balance,{
    oil:num('关灯油量上限',1,99999), gold:num('起始银两',0,99999), initialQi:num('起始真气',0,100),
    hire2:num('第二人 · 两',1,99999), hire3:num('第三人 · 两',1,99999), hire4:num('第四人 · 两',1,99999),
  });
  rules('drops','击败奖励','击败轻兵也计入连斩。军旗和幻影不发奖励。',balance,{
    lightGold:num('轻兵 · 两',0,999), troopGold:num('普通兵 · 两',0,999), eliteGold:num('精英 · 两',0,999),
    chiefGold:num('首领 · 两',0,9999), chainGold:num('每十连斩 · 两',0,999), chainOil:num('每十连斩添油',0,9999),
    chiefOil:num('击退首领添油',0,9999),
  });
  rules('combat','伤害与成长','武学须手动研习，第 2 至 5 阶分别需要侠客达到 '+CM.skillLevels.slice(1).join('、')+' 级。防御最多抵消普通攻击威力的 65%、首领威力的 35%，再计算承伤倍率。',balance,{
    xpBase:num('1 级升级基础经验',1,500), xpStep:num('每级经验线性增量',0,200), xpCurve:num('升级经验曲率',0,20,.05),
    levelHp:num('每级增加气血',0,999), levelPower:num('每级威力增幅 · 0.1 为 10%',0,1,.001),
    levelReach:num('每级射程基础成长',0,10,.05), levelArea:num('每级招式范围成长 · %',0,20,.1),
    weaponCostBase:num('兵器首级锻造银两',1,999), weaponCostStep:num('兵器每级锻造递增',0,999),
    skillCostBase:num('武学首级研习银两',1,999), skillCostStep:num('武学每级研习递增',0,999),
    critPower:num('会心伤害 · 倍',1,10,.01), outgoing:factor('侠客总伤害'), incoming:factor('敌军基础伤害'),
    dashTime:seconds('踏风调息',.5), dashRange:num('踏风最大距离',10,150), revive:seconds('负伤归阵',1,30,1),
  });
  rules('waves','首领与补给','阶段阈值按剩余气血计算。进入第三阶段时，调息累计缩短两次。',balance,{
    bossPeriod:seconds('首领间隔',10,600,1), troopPause:seconds('首领登场后增援暂停',0,60,1), phase2:num('第二阶段 · %',2,99), phase3:num('第三阶段 · %',1,98),
    phaseHaste:num('每阶段调息缩短 · %',0,40), breakTime:seconds('打断僵直'), flagRadius:num('军旗鼓舞半径',1,150),
    dockTime:seconds('渡船靠岸',.5),
  });
  rules('qi','真气与绝技','实际收益受到星图加成和 100 点上限约束。',balance,{
    passiveQi:num('每秒回气',0,100,.1), attackQi:num('普攻回气',0,100,.1), breakQi:num('破招回气',0,100),
    lightQi:num('击败轻兵回气',0,100), troopQi:num('击败普通兵或精英回气',0,100), chiefQi:num('击退首领回气',0,100),
  });
  const parry={...PARRY};
  const timed=['window','cooldown','duration'];
  for (const key of timed) parry[key]=Number((PARRY[key]*CM.STEP).toFixed(1));
  rules('parry','招架与聚气','守势只挡首领直击，首次挡住时回气。小兵、幻影和余火仍会造成伤害。',parry,{
    window:seconds('招架窗口',.1,2,.1), cooldown:seconds('招架调息',.2,30,.1), gain:num('成功即时回气',0,100),
    duration:seconds('聚气持续',1,30,1), recovery:num('聚气每秒额外回气',0,100),
  });

  const level=group('difficulties','难度档位','mountain');
  for (const d of CM.difficulties) level(d.id,d.name,'首领打法为「'+CM.chiefTactics(d.level).label+
    '」。气血倍率作用于全部敌人，首领再乘额外倍率。',d,{
    health:factor('敌军气血'), damage:factor('敌军伤害'),
    pace:factor('出兵频率'), speed:factor('敌军移速'), bossHealth:factor('首领额外气血'), rest:seconds('首领基础调息',.5,60,.01),
  });
  const member=group('heroes','门派侠客','person');
  const baseKeys=['hp','guard','attack','period','reach','speed'];
  for (const hero of heroes) {
    const base=Object.fromEntries(baseKeys.map((k,i)=>[k,hero.base[i]]));
    member(hero.id,hero.school+' · '+hero.name,'一级基础属性，不含星图与秘籍加成。',Object.assign(base,{name:hero.name,move:hero.move,art:hero.art}),{
      name:text('侠客姓名',5), move:text('起手武学',8), art:text('选人介绍',120),
      hp:num('初始气血',1,99999),guard:num('防御',0,999),attack:num('普攻威力',1,9999),
      period:seconds('普攻间隔',.15,10,.01),reach:num('普攻射程',5,180),speed:num('移动速度',1,200),
    },{hero});
  }
  const skills=group('skills','门派武学','sword');
  const shapes={line:'直线',fan:'扇形',spot:'落点',rays:'三路',self:'自身',ally:'援护',team:'全队'};
  for (const hero of heroes) hero.skills.forEach((s,i)=>{
    // 小技能在手机上使用较小的圆形按钮，绝技有独立的宽按钮。
    const fields={name:text('招式名',i<3?3:5)};
    if (i<3) fields.cooldown=seconds('技能调息',.2,120);
    if (s.power) fields.power=num('单次伤害 · 威力倍数',.01,30,.01);
    if (s.heal) fields.heal=num(s.id==='spring'?'每秒恢复气血 · %':'恢复气血 · %',.5,100,.5);
    if (s.oil!==undefined) fields.oil=num('关灯添油',0,9999);
    if (s.shield) fields.shield=num('护盾 · %',1,35);
    if (s.reach) fields.reach=num(s.shape==='self'||s.shape==='team'?'生效半径':'施放距离',1,210,.5);
    if (s.radius) fields.radius=num(s.shape==='spot'?'落点半径':'路径半宽',1,90,.5);
    if (s.arc) fields.arc=num(s.shape==='rays'?'分路夹角 · 弧度':'扇面半角 · 弧度',.05,3.14,.01);
    if (!s.shield && !s.heal) fields.tip=text('武学说明',140);
    const rangeHint=i<3?'一、二阶射程和范围另乘 84%、92%。':'';
    const artHint=hero.breakthrough.slot===i?'练到三阶可发动「'+hero.breakthrough.name+'」。':'';
    skills(s.id,hero.school+' · '+s.name,['A · 一技能','S · 二技能','D · 三技能','E · 满真气绝技'][i]+'　'+shapes[s.shape]+
      (s.aimable?' · 可拖动':'')+'。'+rangeHint+artHint+(s.shield || s.heal?'技能说明随数值更新。':'持续招式按每段计算，额外灼烧、毒伤单独结算。'),s,fields,{hero});
  });

  const stars=group('stars','星图加成','star');
  for (const [sign,bonus] of Object.entries(CM.bonuses)) {
    const keys=Object.keys(bonus), firstKey=keys[0], [label]=CM.stats[firstKey];
    const count=heroes.flatMap(h=>h.nodes).filter(n=>n.mods===bonus).length;
    const schema=Object.fromEntries(keys.map(k=>{
      const [kLabel,kUnit]=CM.stats[k];
      return [k,num('每个星位增加'+kLabel+kUnit,0,k==='haste'||k==='cdr'?20:k==='crit'?25:100)];
    }));
    stars(firstKey,sign+' · '+label,'六派共有 '+count+' 个普通星位使用这项加成。改动后会重新计算自动修行路线。',bonus,schema);
  }
  const enemyFields={
    name,hp:num('基础气血',1,100000),attack:num('攻击',1,9999),armor:num('护甲减伤 · %',0,95),
    speed:num('移动速度',1,100),reach:num('攻击距离',1,84),period:seconds('普攻间隔',.5,15,.01),
  };
  const troops=group('troops','普通与精英','shield');
  foes.slice(0,5).forEach((e,i)=>troops('unit'+i,e.name,'范围内无人时向主城推进。每多一位侠客，新入场的小兵与精英气血增加 15%。',e,{
    ...enemyFields, aggro:num('警戒范围',5,120),
  }));
  const bosses=group('bosses','首领属性','crown');
  foes.slice(5).forEach((e,i)=>bosses('chief'+i,e.name,'第 '+(i+1)+' 位首领。'+(i===2?'护甲另加正面重甲 38%，被背袭时破甲。':'入场气血额外受难度和人数影响。'),e,enemyFields));
  const moves=group('moves','首领招式','burst');
  CM.chiefMoves.forEach((set,i)=>set.forEach((move,j)=>{
    moves(move.id,foes[i+5].name+' · '+move.name,'第 '+(j+1)+' 招。蓄力随阶段加快，最短 0.8 秒。高难度连招的后续段独立瞄准，预警至少 1.1 秒。',move,{
      name:text('招式名',12), windup:seconds('起手蓄力',.8,15), power:num('攻击倍数',.01,20,.01), hint:text('手册提示',100),
    },{boss:'chief'+i});
  }));
  const links=group('duos','双人合招','link');
  for (const duo of CM.duos) links(duo.id,duo.name,duo.pair.map(id=>heroes.find(h=>h.id===id).school).join(' × '),duo,{
    name, cooldown:seconds('合招调息'),power:factor('合招伤害'),tip:text('搭档说明',140),
  });
  const books=group('books','渡船秘籍','book');
  const effects=[
    ['范围增幅上限',150,'重数越高，范围增幅越接近上限。'],
    ['追剑伤害系数',10,'每第三次出招追加追剑，伤害系数乘以重数的平方根。'],
    ['对精英和首领增伤 · %',100,'基础增伤乘以重数的平方根，合招特效保留。'],
    ['落雷伤害系数',10,'踏风落地引雷，伤害系数乘以重数的平方根。'],
    ['护盾系数 · 0.1 为 10%',1,'护盾按气血上限计算，最多积存 35%。'],
    ['十连斩添油系数',999,'添油系数乘以重数的平方根，向上取整。'],
    ['奇门火雷伤害系数',10,'每 4 次技能掷出奇门火雷，伤害系数乘以重数的平方根。'],
    ['异常与暴击增伤 · %',100,'对异常状态与暴击伤害生效，增幅乘以重数的平方根。'],
  ];
  CM.books.forEach((book,i)=>{
    const [label,max,hint]=effects[i];
    books('book'+i,book.name,hint,book,{name,value:num(label,.01,max,.01)});
  });

  const object=value=>value && typeof value==='object' && !Array.isArray(value);
  function validate(data) {
    const issues=[];
    const warn=(path,message)=>issues.push({path,message});
    const exact=(data,model,path)=>{
      if (!object(data)) { warn(path,'缺少配置对象'); return false; }
      if (Object.keys(data).some(key=>!Object.hasOwn(model,key))) warn(path,'含有无法识别的字段');
      return true;
    };
    if (!exact(data,defaults,'')) return issues;
    if (data.version!==defaults.version) warn('version','请使用当前版本的长明配置');
    for (const group of groups) {
      const id=group.id;
      if (!exact(data[id],defaults[id],id)) continue;
      for (const item of group.items) {
        const values=data[id][item.key], path=id+'.'+item.key;
        if (!exact(values,defaults[id][item.key],path)) continue;
        for (const f of item.fields) {
          const n=values[f.key], key=path+'.'+f.key;
          if (f.type==='text') {
            // 游戏中名称会出现在按钮和标题属性中，只接收单行纯文本。
            if (typeof n!=='string' || !n.trim() || n.length>f.max || /[<>&"'`\u0000-\u001f]/.test(n)) {
              warn(key,'请填 1–'+f.max+' 字纯文本，不能包含引号、尖括号、& 或换行');
            }
          } else if (!Number.isFinite(n) || n<f.min || n>f.max ||
              (f.step===1 ? !Number.isInteger(n) : Math.abs(n/f.step-Math.round(n/f.step))>1e-6)) {
            warn(key,'范围 '+f.min+'–'+f.max+'，步长 '+f.step);
          }
        }
      }
    }
    if (issues.length) return issues;
    const {waves,parry}=data.rules;
    if (waves.phase3>=waves.phase2) warn('rules.waves.phase3','第三阶段气血必须低于第二阶段');
    if (parry.cooldown<=parry.window) warn('rules.parry.cooldown','调息时间必须长于招架窗口');
    const names=new Set();
    for (const [key,hero] of Object.entries(data.heroes)) {
      const value=hero.name.trim();
      if (names.has(value)) warn('heroes.'+key+'.name','侠客名称不能重复');
      names.add(value);
    }
    return issues;
  }
  function upgradeSupply(data) {
    if (!object(data.rules?.waves) || !object(data.rules?.drops)) return data;
    const waves={...data.rules.waves};
    delete waves.lampPeriod;
    delete waves.lampOil;
    const drops={chainOil:defaults.rules.drops.chainOil,...data.rules.drops};
    return {...data,version:defaults.version,rules:{...data.rules,waves,drops}};
  }
  function upgrade(data) {
    if (data?.version===3) return upgradeSupply(data);
    if (data?.version!==1 || !object(data.difficulties)) return data;
    const old=data.difficulties;
    const anchors=['easy','normal','hard','extreme'].map(id=>old[id]);
    const fields=Object.keys(defaults.difficulties.level1);
    if (Object.keys(old).length!==anchors.length || !anchors.every(entry=>object(entry) &&
        fields.every(key=>Number.isFinite(entry[key])))) return data;
    // 旧四档的自定义数值沿用到四个对应关卡。新增字段补内置值，其余参数照旧。
    const levels=Object.fromEntries(CM.difficultyCurve(anchors).map(d=>[
      d.id,Object.fromEntries(fields.map(key=>[key,d[key]])),
    ]));
    const addDefaults=(group,key,...keys)=>{
      const row=data[group]?.[key];
      if (!object(row)) return;
      for (const field of keys) if (!Object.hasOwn(row,field)) row[field]=defaults[group][key][field];
    };
    addDefaults('rules','combat','dashRange');
    addDefaults('rules','waves','troopPause');
    for (const key of Object.keys(defaults.troops)) addDefaults('troops',key,'aggro');
    return upgradeSupply({...data,difficulties:levels});
  }
  function apply(data,slot) {
    const issues=validate(data);
    if (issues.length) throw Error(issues[0].path+' '+issues[0].message);
    for (const item of entries) {
      const values=data[item.group][item.key];
      for (const f of item.fields) item.source[f.key]=values[f.key];
    }
    for (const hero of heroes) {
      for (const s of hero.skills) {
        if (s.id==='yin') s.tip='震开身旁小兵，获得 '+s.shield+'% 气血护盾，踏风立即就绪。';
        if (s.id==='taunt') s.tip='获得 '+s.shield+'% 气血护盾，吸引附近小兵攻击自己 4 秒。';
        if (s.id==='heal') s.tip='为气血比例最低的队友恢复 '+s.heal+'% 气血，并加 '+s.shield+'% 护盾。可对自己施放。';
        if (s.id==='spring') s.tip='莲池持续 3 秒，每秒伤敌并为池中侠客恢复 '+s.heal+'% 气血。';
        if (s.id==='lotus') s.tip='每位存活侠客脚下开莲，恢复 '+s.heal+'% 气血，伤害附近敌人一次，添油 '+s.oil+' 点。';
      }
      const row=data.heroes[hero.id];
      hero.base=baseKeys.map(key=>row[key]);
      Object.assign(hero,{name:row.name,move:row.move,art:row.art});
      hero.secret=[hero.skills[3].name,hero.skills[3].tip];
    }
    Object.assign(PARRY,parry);
    for (const key of timed) PARRY[key]=Math.round(parry[key]/CM.STEP);
    CM.refreshChart();
    Object.assign(CM,{MAX_OIL:balance.oil,DOCK_TIME:balance.dockTime,FLAG_RADIUS:balance.flagRadius,configSlot:slot});
  }
  CM.tuning={defaults,groups,entries,validate,upgrade,apply};
  // 只有本地启动器生成的游戏页面才携带配置。普通静态页面、工坊和服务端都保留默认值。
  const embedded=globalThis.document?.getElementById('legend-config');
  if (embedded) apply(JSON.parse(embedded.textContent),embedded.dataset.slot);
})();
