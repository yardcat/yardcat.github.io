// 六大门派专属星座树、修行预览与各队员独立配点草稿。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const palettes = {
    wudang: ['#7ce3e4', '#a7d8ff', '#8ef2c6'],
    shaolin: ['#ffcb75', '#ff9b52', '#ffe88f'],
    tang: ['#d8a0ff', '#78f5d6', '#ff98c8'],
    emei: ['#ffadcc', '#ffd98a', '#98f0df'],
    beggar: ['#b9e98d', '#ffd46b', '#7be3b4'],
    spear: ['#ff9165', '#ffd254', '#ff6464'],
  };
  const symbols = { minor: '星位', bridge: '渡脉', major: '心法', key: '绝学', root: '本命主星' };

  // 每派专属星盘底纹，强化六大星座树的视觉识别度。
  function constellationBackdrop(h) {
    const c = h.constellation;
    const accent = c.accent || '#f5d59e';
    let ornament = '';
    switch (h.id) {
      case 'wudang': // 八卦星盘与北斗连星
        ornament = `<polygon points="0,-445 315,-315 445,0 315,315 0,445 -315,315 -445,0 -315,-315" class="orbit"/>
          <circle r="275" class="orbit" stroke-dasharray="4 10"/>`;
        break;
      case 'shaolin': // 须弥八瓣金刚坛城
        ornament = `<circle r="438" class="orbit"/><circle r="290" class="orbit" stroke-dasharray="8 8"/>
          <rect x="-310" y="-310" width="620" height="620" class="orbit" transform="rotate(45)"/>
          <rect x="-220" y="-220" width="440" height="440" class="orbit"/>`;
        break;
      case 'tang': // 天罗蛛网暗星纬线
        ornament = Array.from({ length: 12 }, (_, i) => {
          const a = i * Math.PI / 6;
          return `<line x1="0" y1="0" x2="${Math.round(Math.cos(a) * 448)}" y2="${Math.round(Math.sin(a) * 448)}" class="orbit" stroke-dasharray="3 9"/>`;
        }).join('') + `<circle r="190" class="orbit"/><circle r="350" class="orbit" stroke-dasharray="5 9"/>`;
        break;
      case 'emei': // 青莲三重花晕星河
        ornament = `<circle r="150" class="orbit"/><circle r="280" class="orbit" stroke-dasharray="3 7"/>
          <circle r="425" class="orbit"/><ellipse rx="430" ry="180" class="orbit" transform="rotate(-24)"/>
          <ellipse rx="430" ry="180" class="orbit" transform="rotate(36)"/>`;
        break;
      case 'beggar': // 东方苍龙奔腾星轨
        ornament = `<ellipse rx="442" ry="340" class="orbit" transform="rotate(-14)"/>
          <ellipse rx="310" ry="215" class="orbit" stroke-dasharray="6 8" transform="rotate(-14)"/>`;
        break;
      case 'spear': // 烈日圣火日轮射线
        ornament = `<circle r="115" class="orbit"/><circle r="435" class="orbit" stroke-dasharray="10 6"/>` +
          Array.from({ length: 16 }, (_, i) => {
            const a = i * Math.PI / 8;
            return `<line x1="${Math.round(Math.cos(a) * 115)}" y1="${Math.round(Math.sin(a) * 115)}" x2="${Math.round(Math.cos(a) * 442)}" y2="${Math.round(Math.sin(a) * 442)}" class="orbit" stroke-dasharray="2 10"/>`;
          }).join('');
        break;
    }
    const ticks = Array.from({ length: 72 }, (_, i) =>
      `<path transform="rotate(${i * 5})" d="M0 -450v${i % 3 ? 6 : 15}" stroke="${accent}66" stroke-width="${i % 3 ? 1 : 2}"/>`).join('');
    const glyph = `<path class="constellation-art" d="${c.art}" stroke="${accent}"/>`;
    const watermark = `<text class="constellation-label" x="0" y="468" fill="${accent}">${c.title}</text>`;
    return ornament + ticks + glyph + watermark;
  }

  function starMap(host, run, preview, finish, initialSlot = run.s.active, focusStyle = null) {
    const team = run.s.team;
    let slot = initialSlot, selected = 0, gemBranch = 0, inspect = focusStyle?.id;
    const totalPoints = (i = slot) => preview ? CM.limit : run.pointsFor(team[i]);
    const modes = team.map(h => h.plan);
    const preferred = team.map(h => h.schoolStyle || '');
    const keystones = team.map(h => h.keystone || '');
    const gemDrafts = team.map(h => Array.isArray(h.gems) && h.gems.length === 3 ? h.gems.slice() : ['', '', '']);
    const drafts = team.map((h, i) => preview ? CM.recommend(CM.heroes[h.index], totalPoints(i), h.plan, [], preferred[i]) : h.learned.slice());
    const history = team.map(() => []);
    const goals = ['清群与连锁', '会心与破甲', '护身与控场', '逐点修行'];
    const synById = Object.fromEntries(CM.synergyCatalog.map(item => [item.id, item]));
    const gemById = Object.fromEntries(CM.starGemCatalog.map(item => [item.id, item]));
    let zoom = 1, cx = 0, cy = 0;
    const hero = () => CM.heroes[team[slot].index];
    host.innerHTML = `<article class="atlas">
      <div class="chart">
        <svg id="stars" viewBox="-495 -495 990 990" aria-label="门派星座星图，选择星位查看修行路线"></svg>
        <div class="constellation-badge" id="constellation-badge"></div>
        <div class="map-tools row"><button data-map="out" aria-label="缩小">−</button><button data-map="center">归中</button><button data-map="in" aria-label="放大">＋</button></div>
        <div class="map-hint">拖动星图 · 滚轮或双指缩放</div>
      </div>
      <aside class="legend"><div class="row spread"><h2 id="panel-title">${preview ? '星图试配' : '门派星座'}</h2><button data-map="close" class="round" aria-label="返回">${CM.icon('close')}</button></div>
        <div class="map-scroll">
          <div class="row members">${team.map((h, i) => `<button data-member="${i}">${CM.face(CM.heroes[h.index])}${CM.heroes[h.index].school}</button>`).join('')}</div>
          <div id="readout"></div>
        </div>
        <div class="map-actions">
          <div class="row"><button data-map="undo">撤回</button><button data-map="reset">清空本门</button></div>
          <button class="primary" data-map="save">${preview ? '结束试配' : '保存并归阵'}</button>
        </div>
      </aside></article>`;
    const root = host.firstElementChild, svg = root.querySelector('#stars'), info = root.querySelector('#readout');
    const scroller = root.querySelector('.map-scroll'), badge = root.querySelector('#constellation-badge');
    function view() {
      const span = 990 / zoom;
      const bound = Math.max(0, 520 - span * .38);
      cx = Math.max(-bound, Math.min(bound, cx)); cy = Math.max(-bound, Math.min(bound, cy));
      svg.setAttribute('viewBox', `${cx - span / 2} ${cy - span / 2} ${span} ${span}`);
    }
    function scale(to, point) {
      const next = Math.max(.84, Math.min(3.6, to));
      if (point) {
        cx += (point.x - cx) * (1 - zoom / next);
        cy += (point.y - cy) * (1 - zoom / next);
      }
      zoom = next; view();
    }
    function plan() {
      const seen = drafts[slot], total = totalPoints();
      const bought = seen.includes(selected);
      const steps = CM.route(hero(), seen, selected);
      const next = bought ? seen.filter(n => n !== selected) : [...seen, ...steps];
      return { seen, bought, steps, next, valid: !!selected && next.length <= total && CM.connected(hero(), next) };
    }
    function draw() {
      const h = hero(), node = h.nodes[selected], member = team[slot], total = totalPoints();
      const maxCap = CM.limit + (run.s.extraInsight || 0);
      const colors = palettes[h.id] || ['#82dcce', '#ffbc77', '#b7b6ff'];
      const { seen, bought, steps, next, valid } = plan();
      const mode = modes[slot], core = CM.priorities(h, mode);
      const choice = h.schoolStyles.find(style => style.id === preferred[slot]);
      const used = CM.activeStyle(h, seen, preferred[slot]);
      const viewed = h.schoolStyles.find(style => style.id === inspect) || choice || used || h.schoolStyles[0];
      const ksObj = CM.keystoneCatalog.find(k => k.id === keystones[slot]) || null;
      const ksActive = ksObj && seen.length >= CM.KEYSTONE_MIN_POINTS;
      // 以实际修行顺序预告下一节点，避免补主修七星时仍显示另一脉的预计等级。
      const future = CM.recommend(h, maxCap, mode, seen, preferred[slot]).slice(seen.length);
      const branch = choice && h.nodes[choice.node].branch;
      const lack = choice ? CM.CHAIN.stars - seen.filter(id => h.nodes[id].branch === branch).length : 0;
      const toSeven = choice && seen.includes(choice.node) && lack > 0;
      const milestone = choice && !seen.includes(choice.node) ? h.nodes[choice.node] :
        toSeven ? h.nodes[future.filter(id => h.nodes[id].branch === branch)[lack - 1]] : core.find(n => !seen.includes(n.id));
      const cost = milestone ? future.indexOf(milestone.id) + 1 : 0;
      const projected = future.slice(0, cost);
      const previewSteps = selected ? steps : projected;
      const affected = bought ? [selected] : steps;
      const relicLinks = CM.relicCatalog.filter(r => r.star && run.relicCount(r.id)).flatMap(r => {
        const amount = affected.reduce((sum, id) => sum + (h.nodes[id].mods?.[r.star] || 0), 0);
        return amount ? [`<small class="star-relic" style="--relic:${r.color}">${r.name} · ${CM.describe({[r.star]:bought?-amount:amount})}</small>`] : [];
      }).join('');
      const active = [0, ...seen];
      const lit = selected ? [0, ...next] : [...active, ...previewSteps];
      badge.textContent = h.school + ' · ' + h.constellation.title + (ksObj ? ' · ✦' + ksObj.name : '');
      badge.style.setProperty('--accent', ksActive ? ksObj.color : h.constellation.accent);
      root.querySelector('.chart').style.setProperty('--constellation', ksActive ? ksObj.color : h.constellation.accent);

      const ksHalo = ksObj ? `<g class="keystone-halo${ksActive ? ' on' : ''}" style="--ks:${ksObj.color}">
        <circle r="62" class="ks-ring"/><polygon points="0,-72 72,0 0,72 -72,0" class="ks-diamond"/>
      </g>` : '';
      const lines = h.edges.map(([a, b]) => {
        const start = h.nodes[a], end = h.nodes[b];
        const on = active.includes(a) && active.includes(b);
        const route = !on && lit.includes(a) && lit.includes(b);
        return `<path class="strand ${on ? 'on' : route ? 'path' : ''}" d="M${start.x} ${start.y}L${end.x} ${end.y}"/>`;
      }).join('');
      const stars = h.nodes.map(n => {
        const key = n.type === 'key', minor = n.type === 'minor', major = n.type === 'major';
        const radius = !n.id ? 46 : key ? 35 : major ? 29 : minor ? 19 : 24;
        const on = active.includes(n.id), available = n.links.some(id => active.includes(id));
        const path = n.schoolStyle && h.schoolStyles.find(style => style.node === n.id);
        const title = !n.id ? h.school : key ? h.branches[n.branch].name : path ? '式' : major ? '心' : n.name[0];
        const desc = path ? n.desc+' · '+path.art.name+' → '+path.art.wake.name : n.desc;
        // 智能外摆标签：上方星点名称放节点上方，下方星点放下方，彻底避免压住相邻星点。
        const labelAbove = n.y < -80;
        const labelY = labelAbove ? -(radius + 17) : (radius + 21);
        const branchGem = key && n.branch >= 0 && gemDrafts[slot]?.[n.branch] ? gemById[gemDrafts[slot][n.branch]] : null;
        const branchStarCnt = key && n.branch >= 0 ? seen.filter(id => h.nodes[id].branch === n.branch).length : 0;
        const gemHalo = branchGem ? `<circle r="${radius + 13}" class="gem-orbit${branchStarCnt >= 5 ? ' on' : ''}" style="--gem:${branchGem.color}"/>
          <circle cx="${radius - 4}" cy="${-(radius - 4)}" r="10" class="gem-dot" style="--gem:${branchGem.color}"/>` : '';
        return `<g role="button" tabindex="0" aria-label="${n.name}，${desc}" data-node="${n.id}" transform="translate(${n.x},${n.y})" style="--branch:${colors[n.branch] || h.constellation.accent}" class="star ${n.type} ${on ? 'on' : available ? 'ready' : ''} ${previewSteps.includes(n.id) ? 'path' : ''}">
          <title>${n.name} · ${desc}</title><circle r="${radius + 10}" fill="transparent"/>
          ${path===viewed ? '<path class="path-focus" d="M-47-10L-39 0-47 10M47-10L39 0 47 10"/>' : ''}
          ${gemHalo}
          ${key || major || !n.id ? `<rect class="halo" x="${-.8 * radius}" y="${-.8 * radius}" width="${1.6 * radius}" height="${1.6 * radius}" transform="rotate(45)"/>` : ''}
          <circle r="${radius}" class="gem"/><circle r="${radius - 5}" class="halo"/>
          <text y="1" font-size="${!n.id ? 28 : key ? 19 : major ? 22 : 19}">${title}</text>
          ${n.id === selected ? `<circle class="focus" r="${radius + 9}"/>` : ''}
          ${key || major || (zoom > 1.6 && n.id) ? `<text class="node-name" y="${labelY}" font-size="${minor ? 16 : 19}">${n.name}</text>` : ''}</g>`;
      }).join('');
      svg.innerHTML = constellationBackdrop(h) + ksHalo + lines + stars;

      const p = CM.attributes(h, seen, member.level, member.weaponLevel || 0, member.weaponPath ?? -1, member.weaponSubPath ?? -1, member.gear || null, run.s.martials || null, run.s.adventureMods || null, keystones[slot], team.length, run.synergies, gemDrafts[slot], run.s.relics);
      const pathsHtml = core.map(n => `<button data-focus="${n.id}" class="${seen.includes(n.id) ? 'lit' : ''}">${seen.includes(n.id) ? '✓' : ''}${n.name}</button>`).join(' → ');
      const targetHtml = projected.length ? `<button class="next-node" data-focus="${milestone.id}">再升 ${cost} 级 · ${toSeven ? h.branches[branch].name+'七星' : milestone.name}</button>` : '';
      const keystoneBtns = CM.keystoneCatalog.map(k => {
        const picked = keystones[slot] === k.id;
        const tagsTxt = k.tags.map(tid => synById[tid]?.short || '').join('/');
        return `<button class="ks-btn${picked ? ' active' : ''}" data-keystone="${k.id}" style="--ks:${k.color}" title="${k.tip}">
          <b>${k.name}</b><small>${tagsTxt}</small></button>`;
      }).join('');
      const keystoneBox = `<section class="keystone-box" aria-label="天星命格">
        <div class="row spread"><strong class="ks-head">天星命格 (8选1 · 改写规则)</strong><small>${seen.length >= CM.KEYSTONE_MIN_POINTS ? (ksObj ? '✦ ' + ksObj.name + '已生效' : '可免费择一激活') : `点亮 ${CM.KEYSTONE_MIN_POINTS} 星生效 (${seen.length}/${CM.KEYSTONE_MIN_POINTS})`}</small></div>
        <div class="ks-grid">${keystoneBtns}</div>
        ${ksObj ? `<p class="ks-desc" style="--ks:${ksObj.color}"><b>${ksObj.name} · ${ksObj.tradeoff}</b>　${ksObj.tip}</p>` : '<small class="ks-empty">点击上方任一命格可免费激活或切换，彻底改变输出与生存机制。</small>'}
      </section>`;
      // 天星灵珠镶嵌面板（每条支脉 1 槽，随支脉已点亮星数成长，5 星激活专属质变并计入流派羁绊）
      const ownedGems = CM.starGemCatalog.filter(g => run.s.starGems?.[g.id]);
      const findDraftOwner = gid => {
        for (let ti = 0; ti < gemDrafts.length; ti++) {
          const bi = gemDrafts[ti].indexOf(gid);
          if (bi >= 0) return { slot: ti, branch: bi };
        }
        return null;
      };
      const curSlotGemId = gemDrafts[slot][gemBranch] || '';
      const curSlotGem = curSlotGemId ? gemById[curSlotGemId] : null;
      const curBranchStars = seen.filter(n => h.nodes[n].branch === gemBranch).length;
      const gemBox = !preview ? `<section class="gem-box" aria-label="天星灵珠镶嵌">
        <div class="row spread"><strong class="ks-head">天星灵珠 · 支脉镶嵌 (${ownedGems.length}/8)</strong><small>星越深越强 · 5★质变</small></div>
        <div class="gem-slots">${h.branches.map((b, bi) => {
          const gid = gemDrafts[slot][bi] || '', gd = gid ? gemById[gid] : null;
          const cnt = seen.filter(n => h.nodes[n].branch === bi).length;
          return `<button class="gem-slot${gemBranch === bi ? ' active' : ''}${gd ? ' filled' : ''}" data-gem-branch="${bi}" style="--gem:${gd ? gd.color : colors[bi]}" title="${gd ? gd.name + ' · ' + gd.perText + '\n' + gd.star5Tip : '点击选中此支脉槽位进行镶嵌'}">
            <b>${b.name}脉 ${cnt}★</b><small>${gd ? '✦' + gd.name.slice(0, 2) + (cnt >= 5 ? '★' : '') : '空槽'}</small></button>`;
        }).join('')}</div>
        ${ownedGems.length ? `<div class="gem-bag">${ownedGems.map(g => {
          const owner = findDraftOwner(g.id);
          const here = owner && owner.slot === slot && owner.branch === gemBranch;
          const ownerTxt = owner ? (here ? '已嵌此脉' : CM.heroes[team[owner.slot].index].school + '·' + CM.heroes[team[owner.slot].index].branches[owner.branch].name) : '闲置';
          return `<button class="gem-chip${here ? ' here' : owner ? ' used' : ''}" data-socket-gem="${g.id}" style="--gem:${g.color}" title="${g.name}（${synById[g.tag]?.name}）\n${g.perText}\n${g.star5Tip}">
            <b>${g.name}</b><small>${ownerTxt}</small></button>`;
        }).join('')}${curSlotGem ? `<button class="gem-chip unequip" data-socket-gem="" title="从${h.branches[gemBranch].name}脉卸下灵珠">卸下</button>` : ''}</div>
        ${curSlotGem ? `<p class="ks-desc" style="--ks:${curSlotGem.color}"><b>${curSlotGem.name}（${h.branches[gemBranch].name}脉 ${curBranchStars}★）</b> ${curSlotGem.perText} · <span class="${curBranchStars >= 5 ? 'gem5-on' : ''}">${curBranchStars >= 5 ? '✓已觉醒：' : '5星解锁：'}${curSlotGem.star5Tip}</span></p>` : '<small class="ks-empty">选择上方支脉槽位，再点灵珠即可免费一键镶嵌或跨脉调换。</small>'}`
        : '<small class="ks-empty">击败第 2/4/6 位首领免费赠珠，或在【奇遇 · 行商(G) → 星盘灵珠】购买！</small>'}
      </section>` : '';
      // 点页签只比较手法，点主修按钮才写入草稿，点保存才更改本局。
      const pathTabs = h.schoolStyles.map(style => {
        const n = h.nodes[style.node], count = p.branchCounts[n.branch];
        return `<button data-inspect="${style.id}" aria-pressed="${viewed === style}" style="--route:${colors[n.branch]}">
          <b>${style.name}</b><small>${style===used?'主修':style===choice?'目标':h.branches[n.branch].name} · ${count}★</small>
        </button>`;
      }).join('');
      const pathDetail = style => {
        const lit = seen.includes(style.node), active = used?.id === style.id;
        const picked = choice?.id === style.id;
        const left = CM.route(h, seen, style.node).length;
        const label = picked ? (lit ? '已主修' : '主修目标') : lit ? '主修此路' : mode === CM.manual ? '选为目标' : '按此修行';
        const relic = style.relic, owned = run.relicCount(relic.id);
        const stars = p.branchCounts[h.nodes[style.node].branch];
        const art = style.art, parts = [];
        if (!active) parts.push(lit ? '切换主修' : '点亮'+h.nodes[style.node].name);
        if (!preview) {
          for (const key of [art.first, art.next]) if (member.skillRanks[key] < CM.CHAIN.rank) parts.push('ASD'[key]+' 二阶');
          if (member.skillRanks[3] < CM.CHAIN.ultRank) parts.push('E 三阶');
          if (used === run.stats[slot].schoolStyle && active && CM.chainReady(member,art) && member.chainIndex !== CM.CHAIN.style) parts.push('装配连招');
          if (!owned) parts.push(relic.name);
        }
        if (stars < CM.CHAIN.stars) parts.push('补 '+(CM.CHAIN.stars-stars)+' 星');
        const ready = !parts.length;
        const tagPills = (style.tags || []).map(tid => synById[tid] ? `<span class="syn-mini" style="--sc:${synById[tid].color}">${synById[tid].short}</span>` : '').join('');
        return `<article class="school-path${active ? ' active' : ''}" style="--route:${colors[h.nodes[style.node].branch]}">
          <div class="row spread"><div><strong>${art.wake.name}</strong> ${tagPills}</div><small>${active ? '当前招式' : lit ? '已习得' : `需 ${left} 点`}</small></div>
          ${CM.routeKeys(art,preview ? null : member,owned)}
          <div class="route-track${ready?' full':''}"><div aria-hidden="true">${Array.from({length:CM.CHAIN.stars},(_,i)=>`<i class="${i<stars?'on':''}"></i>`).join('')}</div>
            <small>${preview ? '试配 · ' : ''}${ready ? (preview ? '本脉已有七星' : '七星斩已成型') : '还需 '+parts.join('、')}</small></div>
          ${active && !preview ? `<div class="path-links"><button data-route-jump="skills">保存并看连招</button>
            ${!owned?`<button data-route-jump="shop">保存并去行商 · ${Math.round(relic.cost*run.shopDiscount)} 两</button>`:''}</div>` : ''}
          <p><b>${'ASDE'[style.slot]} · ${style.skillName}</b> ${style.tip}</p>
          ${CM.styleGuide(h,style,preview ? null : member,p.branchCounts[h.nodes[style.node].branch],active,owned,true)}
          <small class="school-path-relic"><b>${relic.name} ${owned ? '· 已获得' : '· 行商可购'}</b> · ${relic.tip}</small>
          <div class="row spread"><button class="text-btn" data-focus="${style.node}">${h.nodes[style.node].name} ${CM.icon('next')}</button>
            <button class="${picked ? 'outlined' : 'primary'}" data-school-style="${style.id}" ${picked ? 'disabled' : ''}>${label}</button></div>
        </article>`;
      };
      const branchBar = h.branches.map((b, i) => {
        const cnt = seen.filter(n => h.nodes[n].branch === i).length;
        const meta = h.branchMeta?.[i];
        const syn = meta ? synById[meta.tag] : null;
        const tip = meta ? `${b.name}脉 (${cnt}星)\n4星共鸣：${meta.t4}\n5星流派：计入【${syn?.name}】羁绊 +1\n7星共鸣：${meta.t7}` : '';
        return `<button data-focus="${i * 10 + 9}" style="--branch:${colors[i]}" title="${tip}">${b.name} ${cnt}${cnt >= 7 ? '★★' : cnt >= 4 ? '★' : ''}<small>${syn ? syn.short : ''}</small></button>`;
      }).join('');
      const inNode = h.schoolStyles.find(style => style.node === selected);
      const actionText = valid ? bought ? '退回 1 点' : `投入 ${steps.length} 点` : bought ? '请先退回相连支路' : `还差 ${next.length - total} 点`;
      const extraBought = run.s.extraInsight || 0;
      const insightFee = CM.insightCost(extraBought);
      const insightBtn = !preview ? (insightFee
        ? `<button class="insight-buy" data-map="insight" ${run.s.gold >= insightFee ? '' : 'disabled'} title="全队永久突破悟性上限，最多额外顿悟 ${CM.MAX_EXTRA_INSIGHT} 点">顿悟 +1 (${insightFee} 两)</button>`
        : `<span class="insight-max">已达顿悟上限 (+${CM.MAX_EXTRA_INSIGHT})</span>`) : '';
      const selBranchMeta = node.id && node.branch >= 0 ? h.branchMeta?.[node.branch] : null;
      const selBranchCnt = selBranchMeta ? seen.filter(n => h.nodes[n].branch === node.branch).length : 0;
      const selBranchSyn = selBranchMeta ? synById[selBranchMeta.tag] : null;
      const branchBonusBox = selBranchMeta ? `<div class="branch-mile">
        <span class="${selBranchCnt >= 4 ? 'on' : ''}">${selBranchCnt >= 4 ? '✓' : '○'} 4星 · ${selBranchMeta.t4}</span>
        <span class="${selBranchCnt >= 5 ? 'on' : ''}">${selBranchCnt >= 5 ? '✓' : '○'} 5星 · 计入【${selBranchSyn?.name}】羁绊</span>
        <span class="${selBranchCnt >= 7 ? 'on' : ''}">${selBranchCnt >= 7 ? '✓' : '○'} 7星 · ${selBranchMeta.t7}</span>
        <span class="${selBranchCnt >= CM.CHAIN.stars && used && h.nodes[used.node].branch===node.branch ? 'on' : ''}">主修七星 · 觉醒刷新连招，遗物追式可接七星斩</span>
      </div>` : '';
      info.innerHTML = `<div class="row spread"><h3>${h.name} <small class="star-tag">${h.constellation.title}</small></h3><span class="insight">悟性 ${total - seen.length} / ${total}</span></div>
        ${!preview ? `<div class="row spread insight-row"><small>${member.level} 级 · 经验 ${member.xp}/${CM.need(member.level)}<br>存银 ${run.s.gold} 两 · 顿悟 ${extraBought}/${CM.MAX_EXTRA_INSIGHT}</small>${insightBtn}</div>` : ''}
        <div class="statline">气血 ${p.max} · 防御 ${p.def} · 威力 ${p.atk} · ${p.period.toFixed(2)}s<br>射程 ${p.range} 格 · 范围 ${Math.round(p.areaScale * 100)}% · 调息 ${Math.round(p.cdrFactor * 100)}%</div>
        <div class="school-paths" aria-label="门派三脉改招流派">
          <div class="path-tabs" role="group" aria-label="比较三脉连招">${pathTabs}</div>
          ${pathDetail(viewed)}
          <small>主修点亮后，两招各二阶自动装配。遗物可追加一式，接 E 强化觉醒。自动修行优先补足指定主修七星。</small>
        </div>
        ${CM.attackGuide(h)}
        ${CM.chainGuide(h, preview ? null : member, used)}
        ${keystoneBox}
        ${gemBox}
        <div class="plans">${CM.plans.map((name, i) => `<button data-plan="${i}" aria-pressed="${mode === i}">${name}<small>${goals[i]}</small></button>`).join('')}</div>
        <div class="road">${pathsHtml || '手动保留当前星位，升级后自行分配。'}</div>
        ${targetHtml}
        <small class="plan-note">${preview ? '开局从 1 点起步，点亮 4 星后自动唤醒已选天星命格。' : '三脉均含主修改招，并可搭配天星命格与 4/7 星支脉共鸣构筑流派。'}</small>
        <div class="branches">${branchBar}</div>
        <div class="node-info"><small>${symbols[node.type]}${node.id ? ' · ' + h.branches[node.branch].name : ''}${bought ? ' · 已习得' : ''}</small>
        <h3>${node.name}</h3><p>${node.desc}</p>
        ${inNode ? `<p><b>${inNode.name} · ${inNode.skillName}</b> ${inNode.tip}</p>
        ${CM.styleGuide(h,inNode,preview ? null : member,selBranchCnt,used===inNode,run.relicCount(inNode.relic.id),true)}
        <p>${inNode.relic.name} · ${inNode.relic.tip}</p>
        ${bought && choice!==inNode ? `<button class="outlined" data-school-style="${inNode.id}">主修${inNode.name}</button>` : ''}` : ''}
        ${branchBonusBox}
        ${relicLinks}
        ${!node.id ? `<div class="passive-box"><b>被动 · ${h.passive.name}</b>　${h.passive.tip}</div>${CM.skillList(h, p, member.skillRanks)}<p>从中央沿星座脉络点亮星位。单脉 4/7 星触发支脉共鸣，5 星计入全队流派羁绊。</p>` :
          `<p class="route">${steps.length ? steps.map(id => h.nodes[id].name).join(' → ') : '退点后，其余星位仍需连通中心。'}</p>
          <button class="outlined" data-map="learn" ${valid ? '' : 'disabled'}>${actionText}</button>`}</div>`;
      root.querySelector('[data-map="undo"]').disabled = !history[slot].length;
      if (preview) root.querySelector('[data-map="save"]').textContent = (mode === CM.manual && !keystones[slot] && !preferred[slot]) ? '结束试配' : '设为开局流派';
      root.querySelector('[data-map="reset"]').disabled = !seen.length;
      root.querySelectorAll('[data-member]').forEach((el, i) => el.classList.toggle('selected', slot === i));
    }
    function choose(id) {
      if (hero().nodes[id]?.schoolStyle) inspect = hero().nodes[id].schoolStyle;
      selected = id; draw();
      if (zoom > 1.6) { cx = hero().nodes[id].x; cy = hero().nodes[id].y; view(); }
      scroller.scrollTop = selected ? scroller.scrollHeight : 0;
    }
    function revise(learned, mode = CM.manual, style = preferred[slot], ks = keystones[slot], nextGems = null) {
      history[slot].push({ learned: drafts[slot], mode: modes[slot], style: preferred[slot], ks: keystones[slot], allGems: gemDrafts.map(g => g.slice()) });
      modes[slot] = mode;
      drafts[slot] = learned;
      preferred[slot] = style;
      keystones[slot] = ks;
      if (nextGems) {
        for (let i = 0; i < gemDrafts.length; i++) gemDrafts[i] = nextGems[i].slice();
      }
    }
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      CM.play?.('click');
      if (b.hasAttribute('data-member')) { slot = +b.dataset.member; inspect = ''; gemBranch = 0; cx = cy = 0; zoom = 1; view(); choose(0); return; }
      if (b.hasAttribute('data-inspect')) {
        inspect = b.dataset.inspect;
        selected = 0;
        draw();
        info.querySelector('[data-inspect][aria-pressed="true"]').focus({preventScroll:true});
        return;
      }
      if (b.hasAttribute('data-route-jump') && !preview) {
        return finish(drafts, modes, preferred, keystones, gemDrafts, { slot, next: b.dataset.routeJump });
      }
      if (b.hasAttribute('data-focus')) { zoom = 1; cx = cy = 0; view(); choose(+b.dataset.focus); return; }
      if (b.hasAttribute('data-gem-branch')) { gemBranch = +b.dataset.gemBranch; draw(); return; }
      if (b.hasAttribute('data-socket-gem')) {
        const gid = b.dataset.socketGem;
        const copy = gemDrafts.map(g => g.slice());
        if (gid) {
          for (const row of copy) for (let i = 0; i < 3; i++) if (row[i] === gid) row[i] = '';
        }
        copy[slot][gemBranch] = gid;
        revise(drafts[slot], modes[slot], preferred[slot], keystones[slot], copy);
        CM.play?.('pick');
        draw();
        return;
      }
      if (b.hasAttribute('data-keystone')) {
        const nextKs = keystones[slot] === b.dataset.keystone ? '' : b.dataset.keystone;
        revise(drafts[slot], modes[slot], preferred[slot], nextKs);
        CM.play?.('pick');
        draw();
        return;
      }
      if (b.hasAttribute('data-school-style')) {
        const style = hero().schoolStyles.find(item => item.id === b.dataset.schoolStyle);
        const mode = modes[slot], seen = drafts[slot];
        const keep = mode === CM.manual || (!preview && seen.includes(style.node));
        const next = keep ? seen : CM.recommend(hero(), totalPoints(), mode, [], style.id);
        revise(next, mode, style.id);
        inspect = style.id;
        CM.play?.('pick');
        if (next.includes(style.node)) return choose(0);
        return choose(style.node);
      }
      if (b.hasAttribute('data-plan')) {
        const mode = +b.dataset.plan;
        if (mode === modes[slot]) return;
        revise(mode === CM.manual ? drafts[slot] : CM.recommend(hero(), totalPoints(), mode, [], preferred[slot]), mode);
        CM.play?.('pick');
        return choose(0);
      }
      switch (b.dataset.map) {
        case 'close': return finish();
        case 'save': return finish(preview ? null : drafts, modes, preferred, keystones, preview ? null : gemDrafts);
        case 'insight':
          if (!preview && run.buyInsight()) {
            // 自动流派队员的草稿同步延伸新悟性点
            team.forEach((m, i) => {
              if (modes[i] !== CM.manual) drafts[i] = CM.recommend(CM.heroes[m.index], totalPoints(i), modes[i], drafts[i], preferred[i]);
            });
            CM.play?.('level');
          }
          break;
        case 'out': scale(zoom / 1.35); break;
        case 'in': scale(zoom * 1.35); break;
        case 'center': cx = cy = 0; scale(1); break;
        case 'undo': {
          const last = history[slot].pop();
          if (last) {
            drafts[slot] = last.learned; modes[slot] = last.mode; preferred[slot] = last.style; keystones[slot] = last.ks ?? '';
            inspect = '';
            if (last.allGems) for (let i = 0; i < gemDrafts.length; i++) gemDrafts[i] = last.allGems[i].slice();
          }
          return choose(0);
        }
        case 'reset': revise([]); return choose(0);
        case 'learn': {
          const { valid, next } = plan();
          if (valid) { revise(next); CM.play?.('pick'); }
          break;
        }
      }
      draw();
    });
    const local = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const pointers = new Map();
    let picked, dragged, separation;
    const gap = () => {
      const [a, b] = pointers.values(); return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    svg.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      svg.setPointerCapture(e.pointerId); pointers.set(e.pointerId, e);
      if (pointers.size === 1) { picked = e.target.closest('[data-node]')?.dataset.node; dragged = 0; }
      else { separation = gap(); dragged = 100; }
    });
    svg.addEventListener('pointermove', e => {
      const old = pointers.get(e.pointerId); if (!old) return;
      pointers.set(e.pointerId, e);
      if (pointers.size > 1) {
        const d = gap(); scale(zoom * d / (separation || 1)); separation = d;
      } else {
        dragged += Math.hypot(e.clientX - old.clientX, e.clientY - old.clientY);
        if (dragged > 6) { const a = local(old), b = local(e); cx += a.x - b.x; cy += a.y - b.y; view(); }
      }
    });
    svg.addEventListener('pointerup', e => {
      if (pointers.delete(e.pointerId) && dragged <= 6 && picked != null) choose(+picked);
    });
    svg.addEventListener('pointercancel', e => pointers.delete(e.pointerId));
    svg.addEventListener('wheel', e => { e.preventDefault(); scale(zoom * Math.exp(-e.deltaY * .0014), local(e)); draw(); }, { passive: false });
    svg.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); e.stopPropagation(); const id = e.target.dataset.node; if (id != null) choose(+id);
      }
    });
    draw();
  }
  CM.starMap = starMap;
})();
