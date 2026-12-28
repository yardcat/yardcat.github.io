// 门派星图、修行预览与各队员的独立配点草稿。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const colors = ['#82dcce', '#ffbc77', '#b7b6ff'];
  const symbols = { minor: '星位', bridge: '渡脉', major: '心法', key: '绝学', root: '起手式' };

  function starMap(host, run, preview, finish) {
    const team = run.s.team;
    const total = preview ? CM.limit : run.points;
    const modes = team.map(h => h.plan);
    const drafts = team.map(h => preview ? CM.recommend(CM.heroes[h.index],total,h.plan) : h.learned.slice());
    const history = team.map(() => []);
    const goals = ['清群与连锁','会心与破甲','护身与控场','逐点修行'];
    let slot = run.s.active, selected = 0;
    let zoom = 1, cx = 0, cy = 0;
    const hero = () => CM.heroes[team[slot].index];
    host.innerHTML = `<article class="atlas">
      <div class="chart">
        <svg id="stars" viewBox="-490 -490 980 980" aria-label="门派星图，选择星位查看修行路线"></svg>
        <div class="map-tools row"><button data-map="out" aria-label="缩小">−</button><button data-map="center">归中</button><button data-map="in" aria-label="放大">＋</button></div>
        <div class="map-hint">拖动星图 · 滚轮或双指缩放</div>
      </div>
      <aside class="legend"><div class="row spread"><h2 id="panel-title">${preview ? '星图试配' : '门派星图'}</h2><button data-map="close" class="round" aria-label="返回">${CM.icon('close')}</button></div>
        <div class="map-scroll">
          <div class="row members">${team.map((h,i) => `<button data-member="${i}">${CM.face(CM.heroes[h.index])}${CM.heroes[h.index].school}</button>`).join('')}</div>
          <div id="readout"></div>
        </div>
        <div class="map-actions">
          <div class="row"><button data-map="undo">撤回</button><button data-map="reset">清空本门</button></div>
          <button class="primary" data-map="save">${preview ? '结束试配' : '保存并归阵'}</button>
        </div>
      </aside></article>`;
    const root = host.firstElementChild, svg = root.querySelector('#stars'), info = root.querySelector('#readout');
    const scroller=root.querySelector('.map-scroll');
    function view() {
      const span = 980 / zoom;
      const bound = Math.max(0, 515 - span * .38);
      cx = Math.max(-bound, Math.min(bound,cx)); cy = Math.max(-bound,Math.min(bound,cy));
      svg.setAttribute('viewBox', `${cx-span/2} ${cy-span/2} ${span} ${span}`);
    }
    function scale(to, point) {
      const next = Math.max(.84, Math.min(3.6, to));
      if (point) {
        cx += (point.x-cx) * (1-zoom/next);
        cy += (point.y-cy) * (1-zoom/next);
      }
      zoom=next; view();
    }
    function plan() {
      const seen = drafts[slot];
      const bought = seen.includes(selected);
      const steps = CM.route(hero(),seen,selected);
      const next = bought ? seen.filter(n => n !== selected) : [...seen,...steps];
      return { seen, bought, steps, next, valid: !!selected && next.length <= total && CM.connected(hero(), next) };
    }
    function draw() {
      const h=hero(), node=h.nodes[selected];
      const {seen,bought,steps,next,valid}=plan();
      const mode=modes[slot], core=CM.priorities(h,mode);
      const milestone=core.find(n=>!seen.includes(n.id));
      const cost=milestone?CM.route(h,seen,milestone.id).length:0;
      const projected=cost && total+cost<=CM.limit ? CM.recommend(h,total+cost,mode,seen).slice(total) : [];
      // 没在查阅具体星位时，虚线直接预告自动修行的下一段路线。
      const previewSteps=selected?steps:projected;
      const active = [0,...seen];
      const lit = selected?[0,...next]:[...active,...previewSteps];
      const rings = [102,166,218,260,339,408,451].map((r,i) => `<circle r="${r}" class="orbit" stroke-dasharray="${i%2?'3 8':'none'}"/>`).join('');
      const ticks = Array.from({length:96},(_,i) => `<path transform="rotate(${i*3.75})" d="M0 -448v${i%4?7:17}" stroke="#d0b67977" stroke-width="${i%4?1:2}"/>`).join('');
      const lines = h.edges.map(([a,b]) => {
        const start=h.nodes[a], end=h.nodes[b];
        const on = active.includes(a) && active.includes(b);
        const route = !on && lit.includes(a) && lit.includes(b);
        return `<path class="strand ${on?'on':route?'path':''}" d="M${start.x} ${start.y}L${end.x} ${end.y}"/>`;
      }).join('');
      const stars = h.nodes.map(n => {
        const key=n.type==='key', minor=n.type==='minor', major=n.type==='major';
        const radius = !n.id?51:key?38:major?32:minor?21:26;
        const on=active.includes(n.id), available=n.links.some(id=>active.includes(id));
        const title = !n.id ? h.school : key ? h.branches[n.branch].name : major ? '心' : n.name[0];
        return `<g role="button" tabindex="0" aria-label="${n.name}，${n.desc}" data-node="${n.id}" transform="translate(${n.x},${n.y})" style="--branch:${colors[n.branch]||'#f5d59e'}" class="star ${n.type} ${on?'on':available?'ready':''} ${previewSteps.includes(n.id)?'path':''}">
          <title>${n.name} · ${n.desc}</title><circle r="${radius+11}" fill="transparent"/>
          ${key||major||!n.id?`<rect class="halo" x="${-.8*radius}" y="${-.8*radius}" width="${1.6*radius}" height="${1.6*radius}" transform="rotate(45)"/>`:''}
          <circle r="${radius}" class="gem"/><circle r="${radius-5}" class="halo"/>
          <text y="1" font-size="${!n.id?34:key?25:major?27:22}">${title}</text>
          ${n.id===selected?`<circle class="focus" r="${radius+9}"/>`:''}
          ${key||major||zoom>1.7&&n.id?`<text class="node-name" y="${radius+20}" font-size="${minor?17:22}">${n.name}</text>`:''}</g>`;
      }).join('');
      svg.innerHTML = rings+ticks+lines+stars;
      const p = CM.attributes(h,seen,run.s.level);
      const paths=core.map(n=>`<button data-focus="${n.id}" class="${seen.includes(n.id)?'lit':''}">${seen.includes(n.id)?'✓':''}${n.name}</button>`).join(' → ');
      const target=projected.length ? `<button class="next-node" data-focus="${milestone.id}">再升 ${cost} 级 · ${milestone.name}</button>` : '';
      let action=valid ? bought?'退回 1 点':`投入 ${steps.length} 点` : bought?'请先退回相连支路':`还差 ${next.length-total} 点`;
      info.innerHTML = `<div class="row spread"><h3>${h.name}</h3><span class="insight">悟性 ${total-seen.length} / ${total}</span></div>
        <div class="statline">气血 ${p.max}　防御 ${p.def}　威力 ${p.atk}　${p.period.toFixed(2)} 秒</div>
        <div class="plans">${CM.plans.map((name,i)=>`<button data-plan="${i}" aria-pressed="${mode===i}">${name}<small>${goals[i]}</small></button>`).join('')}</div>
        <div class="road">${paths||'手动保留当前星位，升级后自行分配。'}</div>
        ${target}
        <small class="plan-note">${preview?'可为新局首位侠客选流派，开局从 2 点起步。手动试配不保存。':'选流派免费重排，升级自动投入。单独加退点转手动。'}</small>
        <div class="branches">${h.branches.map((b,i)=>`<button data-focus="${i*10+9}" style="--branch:${colors[i]}">${b.name} ${seen.filter(n=>h.nodes[n].branch===i).length}</button>`).join('')}</div>
        <div class="node-info"><small>${symbols[node.type]}${node.id?' · '+h.branches[node.branch].name:''}${bought?' · 已习得':''}</small>
        <h3>${node.name}</h3><p>${node.desc}</p>
        ${!node.id?`${CM.skillList(h)}<p>从中央沿连线点亮星位。选远处招式可一次贯通沿途星位。${preview?'试配不会消耗本局悟性。':''}</p>`:
          `<p class="route">${steps.length?steps.map(id=>h.nodes[id].name).join(' → '):'退点后，其余星位仍需连通中心。'}</p>
          <button class="outlined" data-map="learn" ${valid?'':'disabled'}>${action}</button>`}</div>`;
      root.querySelector('[data-map="undo"]').disabled = !history[slot].length;
      if(preview)root.querySelector('[data-map="save"]').textContent=mode===CM.manual?'结束试配':'设为开局流派';
      root.querySelector('[data-map="reset"]').disabled = !seen.length;
      root.querySelectorAll('[data-member]').forEach((el,i)=>el.classList.toggle('selected',slot===i));
    }
    function choose(id) {
      selected=id; draw();
      if (zoom>1.7) { cx=hero().nodes[id].x; cy=hero().nodes[id].y; view(); }
      scroller.scrollTop=selected ? scroller.scrollHeight : 0;
    }
    function revise(learned,mode=CM.manual) {
      history[slot].push({ learned:drafts[slot], mode:modes[slot] });
      modes[slot]=mode;
      drafts[slot]=learned;
    }
    root.addEventListener('click', e => {
      const b=e.target.closest('button');
      if (!b) return;
      CM.play?.('click');
      if (b.hasAttribute('data-member')) { slot=+b.dataset.member; cx=cy=0; zoom=1; view(); choose(0); return; }
      if (b.hasAttribute('data-focus')) { zoom=1; cx=cy=0; view(); choose(+b.dataset.focus); return; }
      if (b.hasAttribute('data-plan')) {
        const mode=+b.dataset.plan;
        if (mode===modes[slot]) return;
        revise(mode===CM.manual ? drafts[slot] : CM.recommend(hero(),total,mode),mode);
        CM.play?.('pick');
        return choose(0);
      }
      switch(b.dataset.map) {
        case 'close': return finish();
        case 'save': return finish(preview?null:drafts,modes);
        case 'out': scale(zoom/1.35); break;
        case 'in': scale(zoom*1.35); break;
        case 'center': cx=cy=0; scale(1); break;
        case 'undo': {
          const last=history[slot].pop();
          if(last) { drafts[slot]=last.learned; modes[slot]=last.mode; }
          return choose(0);
        }
        case 'reset': revise([]); return choose(0);
        case 'learn': {
          const {valid,next}=plan();
          if (valid) { revise(next); CM.play?.('pick'); }
          break;
        }
      }
      draw();
    });
    const local = e => new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const pointers=new Map();
    let picked, dragged, separation;
    const gap = () => {
      const [a,b]=pointers.values(); return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    };
    svg.addEventListener('pointerdown', e=>{
      if(e.button!==0) return;
      svg.setPointerCapture(e.pointerId); pointers.set(e.pointerId,e);
      if(pointers.size===1) { picked=e.target.closest('[data-node]')?.dataset.node; dragged=0; }
      else { separation=gap(); dragged=100; }
    });
    svg.addEventListener('pointermove',e=>{
      const old=pointers.get(e.pointerId); if(!old)return;
      pointers.set(e.pointerId,e);
      if(pointers.size>1) {
        const d=gap(); scale(zoom*d/(separation||1)); separation=d;
      } else {
        dragged+=Math.hypot(e.clientX-old.clientX,e.clientY-old.clientY);
        if(dragged>6) {const a=local(old), b=local(e); cx+=a.x-b.x; cy+=a.y-b.y; view();}
      }
    });
    svg.addEventListener('pointerup',e=>{
      if(pointers.delete(e.pointerId) && dragged<=6 && picked!=null) choose(+picked);
    });
    svg.addEventListener('pointercancel',e=>pointers.delete(e.pointerId));
    svg.addEventListener('wheel',e=>{e.preventDefault(); scale(zoom*Math.exp(-e.deltaY*.0014),local(e)); draw();},{passive:false});
    svg.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' ') {
        e.preventDefault();e.stopPropagation();const id=e.target.dataset.node; if(id!=null)choose(+id);
      }
    });
    draw();
  }
  CM.starMap=starMap;
})();
