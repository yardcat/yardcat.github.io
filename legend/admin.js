import { DEFAULTS, LANES, DIRECTIONS, budget, points, textOf, countEnemies, schedule, chapter, enemyHint, enemyHealth } from './rules.mjs?v=1.4.0';
import { params, validate, checkParty } from './config.mjs?v=1.4.0';
import { esc, face, foe } from './ui.js?v=1.5.0';
import { savePreview } from './records.js?v=1.5.0';

const $ = id => document.getElementById(id);
const categories = {
  economy: '数值与节奏', heroes: '门派与侠客', books: '秘籍池', enemies: '敌军与首领',
  waves: '波次编排', difficulties: '难度与计分',
};
const selected = { heroes: 'wudang', enemies: 'iron', books: 'link', difficulties: 'normal' };
const preview = {
  wave: 12, seed: 1206, diff: 'normal',
  squad: {
    shaolin: { lane: 7, level: 2 }, wudang: { lane: 1, level: 2 },
    tang: { lane: 5, level: 1 }, emei: { lane: 3, level: 1 },
    beggar: { lane: 0, level: 0 }, spear: { lane: 2, level: 0 },
  },
};
let tab = 'waves';
let data = structuredClone(DEFAULTS);
let saved = structuredClone(DEFAULTS);
let revision;
let dirty = false;
let saving = false;
let issues = [];
let timer;
function toast(text) {
  $('toast').hidden = false;
  $('toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 3300);
}
function options(items, value) {
  return items.map(([id, name]) => `<option value="${esc(id)}" ${String(id) === String(value) ? 'selected' : ''}>${esc(name)}</option>`).join('');
}
const pairs = group => Object.entries(data[group]).map(([id, row]) => [id, row.name]);
const waves = () => data.waves.map(w => [w.wave, '第 ' + w.wave + ' 波 · ' + chapter(w.wave)]);
function input(path, value, spec, choices, attr = 'field') {
  const [label, min, max, step = 1] = spec;
  const id = `data-${attr}="${path}" aria-label="${esc(label)}"`;
  if (choices) return `<select ${id}>${options(choices, value)}</select>`;
  if (typeof value === 'boolean') return `<input type="checkbox" ${id} ${value ? 'checked' : ''}>`;
  if (min != null) return `<input type="number" ${id} min="${min}" max="${max}" step="${step}" value="${value ?? ''}">`;
  return `<input type="text" ${id} value="${esc(value)}">`;
}
function get(obj, path) {
  return path.split('.').reduce((a, key) => a[key], obj);
}
function set(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const parent = keys.reduce((a, key) => a[key], obj);
  parent[last] = value;
}
function field(path, choices) {
  const key = path.split('.').at(-1);
  const value = get(data, path);
  const [label] = params[key];
  const long = ['desc', 'hint'].includes(key);
  const control = long ? `<textarea rows="2" data-field="${path}">${esc(value)}</textarea>` : input(path, value, params[key], choices);
  return `<label class="${long ? 'full' : ''}">${esc(label)}${control}</label>`;
}
const fields = (group, names) => names.split(' ').map(name => field(group + '.' + name)).join('');
const box = (title, contents) => `<section><h3>${title}</h3><div class="fields">${contents}</div></section>`;
function renderTabs() {
  $('tabs').innerHTML = Object.entries(categories).map(([key, name]) =>
    `<button data-tab="${key}" aria-pressed="${tab === key}">${name}
    <span>${key === 'economy' ? '全局' : Object.keys(data[key]).length}</span></button>`).join('') +
    '<p>所有变动先存为草稿。预览使用当前草稿，保存后仅影响本机新局。</p>';
}

function waveEditor() {
  const index = preview.wave - 1;
  const wave = data.waves[index];
  return `<section>
    <div class="row"><button data-op="prev" ${index === 0 ? 'disabled' : ''}>上一波</button>
      <select aria-label="当前波" data-config="wave">${options(waves(), wave.wave)}</select>
      <button data-op="next" ${index === 29 ? 'disabled' : ''}>下一波</button></div>
    <p class="caption">每组可同时勾选多路。「每路人数」独立应用到每个方向。</p>
    <div class="spawns">${wave.spawns.map((g, n) => {
      const base = 'waves.' + index + '.spawns.' + n;
      return `<div class="spawn">
        <span>${String(n + 1).padStart(2, '0')}</span>
        ${field(base + '.at')}${field(base + '.enemy', pairs('enemies'))}${field(base + '.each')}
        <div class="lanes" data-lanes="${base}.lanes">${LANES.map((name, i) =>
          `<label><input type="checkbox" data-lane="${name}" ${g.lanes.includes(name) ? 'checked' : ''}><span>${DIRECTIONS[i]}</span></label>`).join('')}</div>
        <button data-op="remove" data-index="${n}" class="remove" aria-label="删除第 ${n + 1} 组">删除</button>
      </div>`;
    }).join('')}</div>
    <div class="actions"><button data-op="order">按时间排序</button><button data-op="add" class="primary">＋ 添加一批</button></div>
  </section>`;
}
function editor() {
  const key = selected[tab];
  const base = tab + '.' + key;
  const current = data[tab][key];
  const choose = key ? `<select class="choose" aria-label="编辑对象" id="entry">${options(pairs(tab), key)}</select>` : '';
  let form = '';
  if (tab === 'waves') form = waveEditor();
  else if (tab === 'economy') {
    form = box('银两与队伍', fields('economy', 'slots start hire second third reward bounty')) +
      box('战斗节奏', fields('combat', 'wing boost combo window cooldown growth heal'));
  } else if (tab === 'heroes') {
    form = box('侠客与起手武学', fields(base, 'school name move power interval') +
      field(base + '.art', Object.values(DEFAULTS.heroes).map(h => [h.art, h.school + ' · ' + h.name])) +
      (['shaolin', 'wudang', 'spear'].includes(key) ? field(base + '.hits') : '') + field(base + '.desc')) +
      current.paths.map((p, i) => box('绝学 ' + (i + 1), fields(base + '.paths.' + i, 'name tag value desc'))).join('') +
      '<p>说明里的 {v} 表示该绝学的效果数值，{hits} 表示起手武学的目标或剑数。</p>';
  } else if (tab === 'books') {
    form = box('秘籍与抽取', fields(base, 'name value weight limit') +
      field(base + '.needs', [['', '通用'], ...pairs('heroes')]) + field(base + '.desc'));
  } else if (tab === 'enemies') {
    form = box(current.boss ? '首领属性' : '兵种属性', fields(base, 'name hp seconds damage armor') +
      field(base + '.art', [...Object.values(DEFAULTS.enemies).map(e => [e.art, e.name]), [11, '影分身']]) +
      field(base + '.hint'));
    if (current.skill) form += box('阶段技能', fields(base + '.skill', Object.keys(current.skill).join(' ')));
  } else {
    form = box('难度系数', fields(base, 'name life health speed swaps extra lock hint')) +
      box('计分与规则版本', field('version') + fields('score', 'wave bonus')) +
      '<p>更改积分规则时须一并修改版本号。自定义规则只写本机榜。</p>' +
      '<button data-op="official">导出正式规则快照</button><p>导出前请填写独立的新版本号。只下载 official.json，不改动当前游戏。</p>';
  }
  $('main').innerHTML = `<div class="row heading"><h2>${categories[tab]}</h2>${choose}</div>${form}`;
}
function team() {
  return Object.entries(preview.squad).filter(([, a]) => a.level > 0).map(([id, a]) => ({
    id, lane: a.lane, up: a.level > 1, path: a.level > 2 ? a.level - 3 : null,
  }));
}
function inspector() {
  const id = selected[tab];
  const item = data[tab][id];
  let html;
  const { wave, diff } = preview;
  if (tab === 'waves') {
    const groups = schedule(data, diff, wave);
    const count = name => groups.reduce((sum, g) => sum + (g.lanes.includes(name) ? g.each : 0), 0);
    const heading = `<h3>整波分布　·　${esc(data.difficulties[diff].name)}</h3>`;
    html = heading + `<div class="map"><div><b>${countEnemies(groups)}</b>人</div>
      ${LANES.map((name, i) => {
        const a = i * Math.PI / 4;
        return `<button class="${count(name) ? 'filled' : ''}" data-op="seek" data-index="${i}" style="left:${50 + 39 * Math.sin(a)}%;top:${50 - 39 * Math.cos(a)}%">${DIRECTIONS[i]}<br><b>${count(name)}</b></button>`;
      }).join('')}</div>
      <p>开场 ${countEnemies(groups.filter(g => g.at === 0))} 人　·　整波 ${countEnemies(groups)} 人</p>`;
  } else if (tab === 'heroes') {
    const base = item.power * (1 + data.combat.boost / 100);
    html = `<h3>${esc(item.name)}　·　${esc(item.school)}</h3>${face(item)}<p>${esc(textOf(item))}</p>
      <p>一星威力 ${item.power}　→　二星 ${+base.toFixed(2)}</p>` +
      item.paths.map(p => `<h4>${esc(p.name)}　·　${esc(p.tag)}</h4><p>${esc(textOf(p))}</p>`).join('');
    if (id === 'wudang') html += `<p>满剑单体 ${Math.round(base * item.hits * (1 + item.paths[1].value / 100))} 点，群攻击中上限 ${Math.round(base * item.paths[0].value)} 点。</p>`;
  } else if (tab === 'enemies') {
    const d = data.difficulties[diff];
    const hp = enemyHealth(data, diff, wave, item);
    const skill = item.skill;
    const cycle = skill?.period ? [1, 2, 3].map(n => +(skill.period * n).toFixed(2) + ' 秒').join('、') : '';
    html = `<h3>第 ${wave} 波　·　${esc(item.name)}</h3>${foe(item)}
      <p>气血 ${hp}　·　全程 ${(item.seconds / d.speed).toFixed(1)} 秒</p><p>${esc(enemyHint(item))}</p>
      ${cycle ? '<p>前三次触发　' + cycle + '</p>' : ''}`;
  } else if (tab === 'books') {
    const pool = Object.values(data.books).filter(b => !b.needs || team().some(h => h.id === b.needs));
    const sum = pool.filter(b => !b.needs).reduce((n, b) => n + b.weight, 0);
    html = '<h3>首抽概率</h3><p>首张从通用秘籍抽取，余下两张按剩余权重抽取，已满层的秘籍不再出现。</p>' +
      pool.map(b => `<div class="row"><span>${esc(b.name)}</span><b>${b.needs ? '专属备选' : sum ? (b.weight / sum * 100).toFixed(1) + '%' : '—'}</b></div>`).join('');
  } else if (tab === 'economy') {
    const e = data.economy;
    html = `<h3>银两预算</h3><p>第 ${wave} 波预计共 ${budget(data, wave)} 两</p>
      <p>全员三星共需 ${(e.slots - 1) * e.hire + e.slots * (e.second + e.third)} 两</p>`;
  } else {
    html = `<h3>成绩示例</h3><p>守过 30 波，余火八成</p><strong>${points(data, 30, .8).toLocaleString()} 分</strong>
      <p>第 12 波失守，击败半数来敌</p><strong>${points(data, 11, .5).toLocaleString()} 分</strong>`;
  }
  $('inspector').innerHTML = html;
}

function previewForm() {
  $('practice').innerHTML = `<h3>演练设置</h3><div class="fields">
    <label>波次${input('wave', preview.wave, ['演练波次'], waves(), 'config')}</label>
    <label>难度${input('diff', preview.diff, ['演练难度'], pairs('difficulties'), 'config')}</label>
    <label class="full">随机种子${input('seed', preview.seed, ['演练种子', 0, 4294967295], null, 'config')}</label></div>
    <p>选择上阵侠客、位置和星级</p>
    ${Object.entries(data.heroes).map(([id, h]) => {
      const unit = preview.squad[id];
      const stages = ['不上阵', '一星', '二星', ...h.paths.map(p => p.name)];
      return `<div class="team"><span>${esc(h.school)}</span>
        ${input('squad.' + id + '.lane', unit.lane, [h.name + '位'], DIRECTIONS.map((n, i) => [i, n]), 'config')}
        ${input('squad.' + id + '.level', unit.level, [h.name + '星级'], stages.map((n, i) => [i, n]), 'config')}</div>`;
    }).join('')}<p id="budget"></p><button class="primary" data-op="play">预览本波</button>`;
}

function update() {
  issues = validate(data, saved);
  $('issues').textContent = issues.length ? issues.length + ' 个问题' : '校验通过';
  $('issues').classList.toggle('warn', !!issues.length);
  $('dirty').hidden = !dirty;
  $('save').disabled = revision == null || saving || issues.length > 0 || !dirty;
  $('reset').disabled = saving;
  $('main').querySelectorAll('[data-field]').forEach(el => {
    const issue = issues.find(e => e.path === el.dataset.field);
    el.setAttribute('aria-invalid', String(!!issue));
    el.title = issue?.message || '';
  });
  $('budget').textContent = checkParty(data, preview.wave, team()) || '可用预算 ' + budget(data, preview.wave) + ' 两';
  inspector();
}
function render() {
  renderTabs();
  editor();
  previewForm();
  update();
}

function jump(path) {
  const [group, key] = path.split('.');
  tab = group === 'combat' ? 'economy' : ['version', 'score'].includes(group) ? 'difficulties' : group || 'waves';
  if (group === 'waves' && key != null) preview.wave = Number(key) + 1;
  if (selected[group] && key) selected[group] = key;
  render();
  const node = [...$('main').querySelectorAll('[data-field], [data-lanes]')].find(el =>
    (el.dataset.field || el.dataset.lanes).startsWith(path));
  if (node) {
    node.scrollIntoView({ block: 'center' });
    (node.querySelector('input') || node).focus();
  }
}
function showIssues() {
  $('list').innerHTML = issues.length ? issues.map(e =>
    `<button data-op="jump" data-path="${esc(e.path)}">${esc(e.message)}　›</button>`).join('') : '<p>配置引用和数值范围校验通过。</p>';
  $('problems').showModal();
}
function play() {
  if (issues.length) return showIssues();
  const party = team();
  const message = checkParty(data, preview.wave, party);
  if (message) return toast(message);
  if (!Number.isInteger(preview.seed) || preview.seed < 0 || preview.seed > 4294967295) return toast('请填写有效的随机种子');
  const id = Date.now().toString(36);
  if (!savePreview(id, { config: data, wave: preview.wave, diff: preview.diff, seed: preview.seed, party })) {
    return toast('浏览器无法保存演练草稿，请释放存储空间。');
  }
  window.open('index.html?preview=' + id, '_blank', 'noopener');
}
async function sync(method = 'GET') {
  if (saving) return;
  saving = true;
  const before = JSON.stringify(data);
  $('save').disabled = true;
  $('reset').disabled = true;
  try {
    const res = await fetch('/api/config', {
      method, cache: 'no-store', ...(method === 'GET' ? {} : {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, config: method === 'PUT' ? data : undefined }),
      }),
    });
    const body = await res.json();
    if (method === 'GET' && res.status === 422 && body.game === 'legend') {
      revision = body.revision;
      $('status').classList.add('warn');
      $('status').textContent = 'config.json 无效，可恢复默认。' + body.error;
      return;
    }
    if (!res.ok || body.game !== 'legend') throw new Error(body.error || '本地服务不可用');
    revision = body.revision;
    saved = structuredClone(body.config || DEFAULTS);
    if (before === JSON.stringify(data)) {
      data = structuredClone(saved);
      dirty = false;
    }
    $('status').classList.remove('warn');
    $('status').textContent = body.config ? '已连接 · config.json' : '已连接 · 默认规则';
    if (method !== 'GET') toast(method === 'PUT' ? '配置已保存，重新打开游戏后新局生效。' : '已恢复默认规则。');
  } catch (error) {
    if (method === 'GET') $('status').textContent = '离线 · 可导出';
    toast(method === 'GET' ? '本地服务未连接或配置不可用，可先编辑并导出。' : error.message);
  } finally {
    saving = false;
    render();
  }
}
function asDraft(raw) {
  const obj = JSON.parse(raw);
  const problems = validate(obj);
  if (problems.length) throw new Error(problems[0].message);
  data = obj;
  dirty = true;
  render();
  toast('已载入草稿，保存后才会写入本机。');
}
function saveConfig() {
  if (issues.length) return showIssues();
  if (revision == null) return toast('请启动本地服务，或用「导出」保存草稿。');
  if (dirty) sync('PUT');
}
$('save').onclick = saveConfig;
$('issues').onclick = showIssues;
$('preview').onclick = play;
function download(filename) {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
$('export').onclick = () => download('config.json');
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  if (file.size > 512 * 1024) return toast('配置超过 512 KB');
  try { asDraft(await file.text()); }
  catch (err) { toast('导入失败，' + err.message); }
};
$('reset').onclick = () => {
  if (!confirm(revision != null ? '备份并移除本机覆盖配置，丢弃未保存的草稿？' : '放弃当前草稿并恢复默认规则？')) return;
  if (revision != null) sync('DELETE');
  else { data = structuredClone(DEFAULTS); dirty = false; render(); }
};
$('json').onclick = () => {
  $('error').textContent = '';
  $('editor').value = JSON.stringify(data, null, 2);
  $('raw').showModal();
};
$('apply').onclick = () => {
  try { asDraft($('editor').value); $('raw').close(); }
  catch (err) { $('error').textContent = err.message; }
};
document.addEventListener('input', event => {
  const el = event.target;
  if (el.dataset.field) {
    const value = el.type === 'checkbox' ? el.checked :
      el.type === 'number' || el.dataset.field.endsWith('.art') ? el.value === '' ? null : Number(el.value) : el.value;
    set(data, el.dataset.field, value);
    dirty = true;
    update();
  } else if (el.dataset.lane) {
    const group = el.closest('[data-lanes]');
    set(data, group.dataset.lanes, [...group.querySelectorAll('input:checked')].map(x => x.dataset.lane));
    dirty = true;
    update();
  }
});
document.addEventListener('change', event => {
  const el = event.target;
  if (el.id === 'entry') {
    selected[tab] = el.value;
    if (tab === 'difficulties') preview.diff = el.value;
    render();
  } else if (el.dataset.config) {
    const path = el.dataset.config;
    set(preview, path, path === 'diff' ? el.value : el.value === '' ? null : Number(el.value));
    if (path === 'diff') selected.difficulties = preview.diff;
    if (path === 'wave' || path === 'diff') render();
    else update();
  } else if (el.dataset.field?.endsWith('.name') || el.dataset.field?.endsWith('.school')) {
    previewForm();
    update();
  }
});
document.addEventListener('click', event => {
  const b = event.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-dismiss')) return b.closest('dialog').close();
  if (b.dataset.tab) {
    tab = b.dataset.tab;
    render();
    return;
  }
  const rows = data.waves[preview.wave - 1].spawns;
  const index = Number(b.dataset.index);
  switch (b.dataset.op) {
    case 'official':
      if (issues.length) return showIssues();
      if (data.version === DEFAULTS.version) return toast('正式规则需要与内置规则使用不同的版本号。');
      return download('official.json');
    case 'jump': $('problems').close(); return jump(b.dataset.path);
    case 'prev': preview.wave--; return render();
    case 'next': preview.wave++; return render();
    case 'play': return play();
    case 'seek': {
      const i = rows.findIndex(g => g.lanes.includes(LANES[index]));
      if (i < 0) return toast('这一方向没有常规出兵组。');
      const group = $('main').querySelectorAll('.spawn')[i];
      group.scrollIntoView({ block: 'center' });
      group.querySelector('input').focus();
      return;
    }
    case 'add':
      if (rows.length === 48) return toast('每波最多 48 组');
      rows.push({ at: 0, lanes: ['N'], enemy: 'raider', each: 1 });
      break;
    case 'order': rows.sort((a, b) => a.at - b.at); break;
    case 'remove':
      if (rows.length <= 1) return toast('每波至少需要一组敌人。');
      rows.splice(index, 1);
      break;
    default: return;
  }
  dirty = true;
  render();
});
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = ''; }
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if ($('raw').open) $('apply').click();
    else saveConfig();
  }
});
render();
sync();
