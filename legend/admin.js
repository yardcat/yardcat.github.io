(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const { defaults, groups, entries, validate, upgrade } = CM.tuning;
  const $ = id => document.getElementById(id);
  const clone = data => JSON.parse(JSON.stringify(data));
  const format = data => JSON.stringify(data,null,2);
  const row = (data,item) => data[item.group][item.key];
  const section = new Map(groups.map(group=>[group.id,group]));
  const pathOf = (item,field) => [item.group,item.key,field.key].join('.');
  const icons = {
    code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    import:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
    export:'M12 15V3m-5 5 5-5 5 5M3 15v5h18v-5',
    save:'M3 3h14l4 4v14H3ZM7 3v6h9V3M7 21v-8h10v8',
    play:'M6 3l15 9-15 9Z', open:'M11 4H4v16h16v-7M14 3h7v7M21 3 10 14',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8', close:'M5 5l14 14M19 5 5 19',
    undo:'M8 4 3 9l5 5M3 9h12a5 5 0 0 1 0 10h-4',
    redo:'M16 4l5 5-5 5m5-5H9a5 5 0 0 0 0 10h4',
    sliders:'M3 6h5m4 0h9M3 12h12m4 0h2M3 18h3m4 0h11M8 4v4h4V4ZM15 10v4h4v-4ZM6 16v4h4v-4Z',
    mountain:'M2 19 10 4l5 9 3-5 5 11ZM7 10l3 2 3-2',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0Z',
    sword:'M7 14 17 3h4v4L10 17m-5-5 7 7m-4-3-5 5',
    star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',
    shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM12 6v12',
    crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5ZM5 21h14',
    burst:'M12 2l2 6 6-4-4 6 6 2-6 2 4 6-6-4-2 6-2-6-6 4 4-6-6-2 6-2-4-6 6 4Z',
    link:'M10 14l4-4m-6 1-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  };
  function node(tag,text,cls) {
    const el=document.createElement(tag);
    if (text!=null) el.textContent=text;
    if (cls) el.className=cls;
    return el;
  }
  function icon(key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[key]);
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','icon');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.append(path);
    return svg;
  }
  function button(text,click) {
    const el=node('button',text);
    el.type='button';
    el.addEventListener('click',click);
    return el;
  }
  for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));
  let draft=clone(defaults), saved=defaults, revision=null, online=false, damaged=false, busy=false;
  let active=groups[0], onlyChanges=false, dirty=0, issues=[], timer;
  const past=[], future=[], tabs=new Map(), cards=new Map();
  const changed = (item,base=saved) => item.fields.some(f=>row(draft,item)[f.key]!==row(base,item)[f.key]);
  function toast(message) {
    clearTimeout(timer);
    $('toast').textContent=message;
    $('toast').hidden=false;
    timer=setTimeout(()=>$('toast').hidden=true,3400);
  }
  function notice(message='') {
    $('notice').textContent=message;
    $('notice').hidden=!message;
    if (message) $('notice').scrollIntoView({block:'start'});
  }
  function checkpoint() {
    past.push(clone(draft));
    if (past.length>60) past.shift();
    future.length=0;
  }
  function travel(from,to) {
    if (!from.length) return;
    to.push(draft);
    draft=from.pop();
    render();
  }
  function select(group) {
    active=group;
    onlyChanges=false;
    $('search').value='';
    render(true);
  }
  for (const group of groups) {
    const tab=button(group.title,()=>select(group));
    tab.prepend(icon(group.icon));
    tab.append(node('small',group.items.length));
    $('groups').append(tab);
    tabs.set(group,tab);
  }
  function title(item) {
    const name=row(draft,item).name;
    if (!name) return item.title;
    if (item.hero) return item.hero.school+' · '+name;
    if (item.group==='moves') return draft.bosses[item.boss].name+' · '+name;
    return name;
  }
  function editor(item,field) {
    const key=field.key, path=pathOf(item,field), isText=field.type==='text', long=isText && field.max>20;
    const box=node('div',null,'field'+(long?' long':''));
    const label=node('label',field.label), note=node('small'), error=node('span','','error');
    const input=node(long?'textarea':'input');
    input.id=label.htmlFor=path;
    error.id=path+'-error';
    input.setAttribute('aria-describedby',error.id);
    if (isText) {
      input.maxLength=field.max;
      if (long) input.rows=2;
      input.title='单行纯文本，最多 '+field.max+' 字';
    } else {
      Object.assign(input,{type:'number',min:field.min,max:field.max,step:field.step,
        inputMode:field.step===1?'numeric':'decimal',title:field.min+'–'+field.max+'，步长 '+field.step});
    }
    input.value=row(draft,item)[key]??'';
    // 连续输入（包括中文组词）按一次操作撤回，校验时保留原输入框和光标。
    let editing=false;
    input.onblur=()=>editing=false;
    input.oninput=()=>{
      const value=isText ? input.value : Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
      if (row(draft,item)[key]===value) return;
      if (!editing) checkpoint();
      editing=true;
      row(draft,item)[key]=value;
      update();
    };
    label.append(note);
    box.append(label,input,error);
    return {box,input,note,error,path,key};
  }
  function card(item) {
    const el=node('article',null,'card'), header=node('header'), info=node('div'), heading=node('h3');
    const fields=node('div',null,'fields'), controls=item.fields.map(f=>editor(item,f));
    if (item.hero) {
      const img=node('img');
      img.src=CM.portrait(item.hero);
      img.alt='';
      header.append(img);
    } else {
      const stamp=node('span',null,'stamp');
      stamp.append(icon(section.get(item.group).icon));
      header.append(stamp);
    }
    const reset=button('还原本项',()=>{
      checkpoint();
      Object.assign(row(draft,item),row(defaults,item));
      render();
    });
    reset.title='将本项的全部参数恢复到游戏默认值';
    info.append(heading,node('p',item.hint));
    header.append(info,reset);
    fields.append(...controls.map(c=>c.box));
    el.append(header,fields);
    cards.set(item,{el,heading,reset,controls});
    return el;
  }

  function update() {
    issues=validate(draft);
    const errors=new Map(issues.map(issue=>[issue.path,issue.message]));
    dirty=0;
    for (const group of groups) {
      const tab=tabs.get(group);
      let count=0;
      for (const item of group.items) {
        for (const field of item.fields) if (row(draft,item)[field.key]!==row(saved,item)[field.key]) count++;
      }
      dirty+=count;
      tab.classList.toggle('changed',count>0);
      tab.lastChild.textContent=(count?'● ':'')+group.items.length;
      tab.title=count ? count+' 个参数未保存' : group.title;
    }
    for (const [item,{heading,reset,controls}] of cards) {
      heading.textContent=title(item);
      reset.disabled=!changed(item,defaults);
      for (const {box,input,note,error,path,key} of controls) {
        const before=row(saved,item)[key], modified=row(draft,item)[key]!==before;
        const original=row(defaults,item)[key];
        const reference=modified ? before : original;
        box.classList.toggle('modified',modified);
        note.textContent=(modified?'原值 ':'默认 ')+String(reference).slice(0,12)+(String(reference).length>12?'…':'');
        note.title=String(reference);
        error.textContent=errors.get(path)||'';
        error.hidden=!errors.has(path);
        input.setAttribute('aria-invalid',String(errors.has(path)));
      }
    }
    $('dirty').textContent=dirty ? dirty+' 个参数未保存' : '无待保存改动';
    $('dirty').classList.toggle('warn',!!dirty);
    $('undo').disabled=!past.length;
    $('redo').disabled=!future.length;
    $('save').disabled=!online || (!dirty && !damaged);
    $('preview').disabled=!online;
    $('reset').disabled=!dirty && revision===null;
    $('validate').classList.toggle('invalid',!!issues.length);
    $('validate').textContent=issues.length ? issues.length+' 处待修正' : '校验通过';
  }
  function render(top=false) {
    const query=$('search').value.trim().toLowerCase();
    const words=query.split(/\s+/);
    const filtered=!!query || onlyChanges;
    const rows=filtered ? entries.filter(item=>{
      if (onlyChanges && !changed(item)) return false;
      const text=[section.get(item.group).title,item.key,item.title,title(item),item.hint,
        item.hero && draft.heroes[item.hero.id].name,...item.fields.flatMap(f=>[f.key,f.label]),...Object.values(row(draft,item))];
      const haystack=text.join(' ').toLowerCase();
      return words.every(word=>haystack.includes(word));
    }) : active.items;
    for (const [group,tab] of tabs) tab.setAttribute('aria-current',!filtered && active===group?'page':'false');
    $('changes').setAttribute('aria-pressed',String(onlyChanges));
    $('heading').textContent=query?'搜索结果':onlyChanges?'待保存改动':active.title;
    $('subtitle').textContent=filtered?'在全部分类中查找，点选分类即可退出筛选。':'浅金色标出未保存的参数。还原本项只会修改草稿。';
    const metric=(label,n)=>{
      const chip=node('span',label);
      chip.append(node('b',n));
      return chip;
    };
    $('summary').replaceChildren(metric('条目',rows.length),metric('参数',rows.reduce((n,item)=>n+item.fields.length,0)));
    cards.clear();
    $('list').replaceChildren(...rows.map(card));
    if (!rows.length) $('list').append(node('p',query?'没有匹配的条目，试试门派名或参数名。':'当前没有未保存的改动。','empty'));
    $('shortcuts').replaceChildren();
    const seen=new Set();
    if (!filtered) for (const item of rows) {
      const label=item.hero?.school || (item.boss && draft.bosses[item.boss].name) || title(item);
      if (seen.has(label)) continue;
      seen.add(label);
      const target=cards.get(item).el;
      $('shortcuts').append(button(label,()=>target.scrollIntoView({block:'start'})));
    }
    update();
    if (top) $('main').scrollTop=0;
  }
  function report() {
    $('issues').replaceChildren();
    if (!issues.length) $('issues').append(node('p','已检查全部 '+groups.length+' 类配置，数值、文本和阶段条件均有效。'));
    for (const {path,message} of issues) {
      const [group,key,field]=path.split('.');
      const item=section.get(group).items.find(item=>item.key===key);
      const label=item.fields.find(f=>f.key===field).label;
      $('issues').append(button(title(item)+' · '+label+'　'+message,()=>{
        $('report').close();
        select(section.get(group));
        $(path).focus({preventScroll:true});
        $(path).scrollIntoView({block:'center'});
      }));
    }
    $('report').showModal();
  }
  $('undo').onclick=()=>travel(past,future);
  $('redo').onclick=()=>travel(future,past);
  $('search').oninput=()=>render(true);
  $('changes').onclick=()=>{
    onlyChanges=!onlyChanges;
    render(true);
  };
  $('validate').onclick=report;

  function parse(text) {
    let config;
    try { config=upgrade(JSON.parse(text.replace(/^\uFEFF/,''))); }
    catch (err) { throw Error('JSON 格式有误。'+err.message); }
    const problems=validate(config);
    if (problems.length) {
      const first=problems[0];
      throw Error('有 '+problems.length+' 处错误。'+first.path+' '+first.message);
    }
    return config;
  }
  function replaceDraft(config) {
    checkpoint();
    draft=config;
    render(true);
    toast('草稿已更新，尚未写入本机。');
  }
  $('json').onclick=()=>{
    $('source').value=format(draft);
    $('raw-error').hidden=true;
    $('raw').showModal();
    $('source').scrollTop=0;
  };
  $('apply').onclick=()=>{
    try {
      const data=parse($('source').value);
      $('raw').close();
      replaceDraft(data);
    } catch (err) {
      $('raw-error').textContent=err.message;
      $('raw-error').hidden=false;
    }
  };
  $('copy').onclick=async ()=>{
    try {
      await navigator.clipboard.writeText($('source').value);
      $('copy').textContent='已复制';
      setTimeout(()=>$('copy').textContent='复制',1400);
    } catch {
      $('source').select();
      $('raw-error').textContent='已选中内容，请手动复制。';
      $('raw-error').hidden=false;
    }
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async ()=>{
    const file=$('file').files[0];
    $('file').value='';
    if (!file) return;
    try {
      if (file.size>256*1024) throw Error('文件超过 256 KB，请选择单份配置。');
      const data=parse(await file.text());
      if (!dirty || confirm('用导入的配置替换未保存的草稿？可用撤回恢复。')) replaceDraft(data);
    } catch (err) { toast('导入失败。'+err.message); }
  };
  $('export').onclick=()=>{
    if (issues.length) return report();
    const link=node('a');
    link.href=URL.createObjectURL(new Blob([format(draft)+'\n'],{type:'application/json'}));
    link.download='config.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };

  function status() {
    $('connection').textContent=!online ? '离线编辑' : damaged ? '文件异常' : revision===null ? '本机 · 默认配置' : '本机 · config.json';
    $('connection').classList.toggle('warn',!online || damaged);
  }
  function lock(value) {
    busy=value;
    document.body.inert=value;
    document.body.setAttribute('aria-busy',String(value));
  }
  async function request(path,method='GET',body) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    try {
      const response=await fetch('/api/'+path,{method,cache:'no-store',signal:controller.signal,
        headers:body?{'Content-Type':'application/json'}:{},body:JSON.stringify(body)});
      const data=await response.json();
      if (!response.ok) throw Error(data.error||'本机服务未能处理请求');
      return data;
    } finally { clearTimeout(timer); }
  }
  async function load() {
    lock(true);
    try {
      if (location.protocol==='http:' && ['localhost','127.0.0.1'].includes(location.hostname) && location.pathname==='/admin.html') {
        const data=await request('config');
        if (data.game==='legend' && (data.revision===null || typeof data.revision==='string')) {
          // 修改字段定义后旧进程可能仍在使用之前的规则，此时不要覆盖磁盘上的配置。
          if (data.config && validate(data.config).length) {
            notice('页面与本机服务的配置版本不同。请重启本机服务并刷新页面，当前仅支持离线编辑。');
            return;
          }
          revision=data.revision;
          online=true;
          damaged=!!data.error;
          if (damaged) {
            const issue=data.issues?.[0];
            notice(data.error+'。'+(issue?issue.path+' '+issue.message+'。':'')+'草稿已使用默认值，保存或恢复默认时会先备份原文件。');
          } else if (data.config) {
            saved=data.config;
            draft=clone(saved);
          }
        }
      }
    } catch (err) {
      console.warn('未能读取本机配置',err);
    } finally {
      if (!online && $('notice').hidden) notice('可离线编辑、导入和导出。要保存或试玩，请在仓库根目录运行 node legend/start.mjs，再打开 http://127.0.0.1:8787/admin.html。');
      status();
      render();
      lock(false);
    }
  }
  async function save(reset=false) {
    if (busy || (reset ? $('reset') : $('save')).disabled) return;
    if (!reset && issues.length) return report();
    if (reset && !confirm(revision===null ? '放弃本次改动并恢复默认草稿？' :
      '恢复游戏默认配置并放弃草稿？将先备份本机 config.json，再移除该文件。')) return;
    if (!reset && damaged && !confirm('原文件无法读取，将备份原文件并用当前草稿替换。继续保存？')) return;
    lock(true);
    try {
      if (!reset || revision!==null) {
        const result=await request('config',reset?'DELETE':'PUT',reset?{revision}:{revision,config:draft});
        if (!result.ok) throw Error('本机服务未确认写入，请刷新后再试。');
        revision=result.revision;
        damaged=false;
        notice();
      }
      if (reset) {
        checkpoint();
        draft=clone(defaults);
      }
      saved=clone(draft);
      status();
      render();
      toast(reset?'已恢复默认配置。':'已保存配置，重新打开本机游戏即可生效。');
    } catch (err) { notice('未能确认保存。'+err.message+'　可通过导出或复制 JSON 保留草稿。'); }
    finally { lock(false); }
  }
  $('save').onclick=()=>save();
  $('reset').onclick=()=>save(true);
  $('preview').onclick=async ()=>{
    if (issues.length) return report();
    // 在用户手势内先打开新窗口，取得临时地址后再跳转，避免被浏览器作为弹窗拦截。
    const win=window.open('about:blank','_blank');
    if (win) win.opener=null;
    lock(true);
    try {
      const result=await request('preview','POST',{config:draft});
      if (!result.ok || !/^index\.html\?preview=[a-f0-9-]+$/.test(result.url)) throw Error('没有获取到试玩地址');
      if (win && !win.closed) win.location.replace(new URL(result.url,location.href).href);
      else {
        const link=node('a','手动打开草稿试玩');
        Object.assign(link,{target:'_blank',rel:'noopener',href:result.url});
        notice('新窗口被拦截。');
        $('notice').append(link);
      }
    } catch (err) {
      win?.close();
      notice('无法打开试玩。'+err.message);
    } finally { lock(false); }
  };
  window.addEventListener('keydown',event=>{
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase()!=='s') return;
    event.preventDefault();
    if ($('raw').open || $('report').open || busy) return;
    if (!online) $('export').click();
    else save();
  });
  window.addEventListener('beforeunload',event=>{
    if (!dirty && !($('raw').open && $('source').value!==format(draft))) return;
    event.preventDefault();
    event.returnValue='';
  });
  load();
})();
