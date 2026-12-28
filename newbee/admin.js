import { defaultConfig, fieldError, fields, getGroup, sections, validateConfig } from './config.mjs?v=3.3.0';

const $ = id => document.getElementById(id);
const source = '/api/config';
const draftKey = 'newbee:preview';
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && ['/admin.html', '/admin'].includes(location.pathname);
const value = (config, field) => getGroup(config, field.path)[field.key];
const stringify = data => JSON.stringify(data, null, 2) + '\n';
const sprites = ['seal', 'boot', 'bag', 'sword', 'friends', 'compass', 'stones', 'scroll'];
let draft = defaultConfig();
let saved = defaultConfig();
let active = sections[0];
let revision = null;
let fileError = false;
let dirty = false;
let busy = false;
let timer;

function el(tag, className = '', content = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function toast(message) {
  clearTimeout(timer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  timer = setTimeout(() => { $('toast').hidden = true; }, 3400);
}

function warn(message = '') {
  $('warning').textContent = message;
  $('warning').hidden = !message;
}

function updateStatus() {
  const changes = fields.filter(field => value(draft, field) !== value(saved, field)).length;
  const errors = fields.filter(field => fieldError(field, value(draft, field))).length;
  dirty = changes > 0;
  $('dirty').textContent = dirty ? `${changes} 处未保存` : '无改动';
  $('dirty').classList.toggle('changed', dirty);
  $('check').classList.toggle('danger', errors > 0);
  $('check').textContent = errors ? `${errors} 处待修正` : '校验';
  $('save').disabled = busy || !revision;
  $('reset').disabled = busy || !revision;
  $('preview').disabled = !local || busy;
  for (const section of sections) {
    const tab = $('tab-' + section.id);
    tab.setAttribute('aria-current', section === active && !$('search').value.trim() ? 'page' : 'false');
    const edited = section.cards.some(card => card.entries.some(field => value(draft, field) !== value(saved, field)));
    tab.classList.toggle('edited', edited);
  }
}

function setBusy(flag) {
  busy = flag;
  for (const item of document.querySelectorAll('.toolbar, .layout')) item.inert = flag;
  $('save').textContent = flag ? '处理中…' : '保存配置';
  updateStatus();
}

sections.forEach((section, index) => {
  const tab = el('button');
  tab.id = 'tab-' + section.id;
  const icon = el('i', 'icon ' + sprites[index]);
  icon.setAttribute('aria-hidden', 'true');
  tab.append(icon, el('span', '', section.title), el('small', '', section.cards.length));
  tab.addEventListener('click', () => {
    active = section;
    $('search').value = '';
    render();
    window.scrollTo(0, 0);
  });
  $('tabs').append(tab);
});

function control(field) {
  const group = getGroup(draft, field.path);
  const label = el('label', field.type === 'text' && field.max > 30 ? 'field wide' : 'field');
  const input = el(field.type === 'select' ? 'select' : 'input');
  input.name = field.path + '.' + field.key;
  input.title = input.name;
  if (field.type === 'select') {
    for (const [key, name] of Object.entries(field.options)) input.add(new Option(name, key));
  } else {
    input.type = field.type;
    if (field.type === 'number') {
      input.min = field.min;
      input.max = field.max;
      input.step = field.step;
    } else input.maxLength = field.max;
  }
  input.value = group[field.key] ?? '';
  const hint = el('small');
  const original = field.options?.[field.original] ?? field.original;
  function reflect() {
    const current = group[field.key];
    const error = fieldError(field, current);
    const different = current !== field.original;
    input.setAttribute('aria-invalid', String(!!error));
    label.classList.toggle('invalid', !!error);
    label.classList.toggle('changed', current !== value(saved, field));
    hint.textContent = error || (different ? '默认 ' + original : '');
    hint.hidden = !hint.textContent;
  }
  input.addEventListener('input', () => {
    group[field.key] = field.type === 'number' ? (Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null) : input.value;
    reflect();
    updateStatus();
  });
  reflect();
  label.append(el('span', '', field.label), input, hint);
  return label;
}

function cardView(card, section) {
  const box = el('section', 'card' + (card.entries.length > 3 ? ' wide' : ''));
  const head = el('header');
  if (card.art) {
    const picture = el('i', 'cast ' + card.art);
    picture.setAttribute('aria-hidden', 'true');
    head.append(picture);
  }
  const copy = el('div');
  copy.append(el('h2', '', card.title), el('p', '', (section ? section.title + ' · ' : '') + card.note));
  const reset = el('button', 'reset-card', '还原');
  reset.title = '将此组恢复为内置默认值';
  reset.setAttribute('aria-label', '还原' + card.title + '默认值');
  reset.addEventListener('click', () => {
    for (const f of card.entries) getGroup(draft, f.path)[f.key] = f.original;
    box.replaceWith(cardView(card, section));
    updateStatus();
    toast('此组已还原为默认值，保存后生效');
  });
  head.append(copy, reset);
  const inputs = el('div', 'inputs');
  inputs.append(...card.entries.map(control));
  box.append(head, inputs);
  return box;
}

function render() {
  const query = $('search').value.trim().toLowerCase();
  const results = [];
  for (const category of query ? sections : [active]) {
    for (const card of category.cards) {
      const keywords = [category.title, card.title, card.path, card.note];
      for (const f of card.entries) keywords.push(f.key, f.label, value(draft, f));
      if (!query || keywords.join(' ').toLowerCase().includes(query)) results.push(cardView(card, query && category));
    }
  }
  $('title').textContent = query ? `搜索结果 · ${results.length} 组` : active.title;
  $('note').textContent = query ? '按名称、字段、内容或数值匹配全部分类。' : active.note;
  if (!results.length) results.push(el('p', 'empty wide', '没有找到相关配置，试试「灵石」「夺矿」或「剑攻」。'));
  $('cards').replaceChildren(...results);
  updateStatus();
}

function showIssues(issues) {
  const lines = issues.length ? issues : [`${fields.length} 项配置均通过校验。`];
  $('issue-list').replaceChildren(...lines.map(line => el('p', '', line)));
  $('issues').showModal();
}

function validDraft() {
  const issues = validateConfig(draft);
  if (issues.length) showIssues(issues);
  return !issues.length;
}

function replaceDraft(config) {
  const [error] = validateConfig(config);
  if (error) throw new Error(error);
  draft = config;
  $('search').value = '';
  render();
  toast('已应用到草稿，保存后写入配置文件');
}

function synced(data, config) {
  revision = data.revision;
  fileError = false;
  draft = config;
  saved = structuredClone(config);
  $('connection').textContent = data.exists ? '已连接 · 自定义配置' : '已连接 · 内置默认';
  $('connection').className = 'online';
  $('file-info').textContent = data.exists ? '更新于 ' + new Date(data.updatedAt).toLocaleString('zh-CN', { hour12: false }) : '保存后生成 config.json';
  warn();
  render();
}

async function load() {
  if (busy || (dirty && !confirm('重新载入会放弃未保存的草稿，继续吗？'))) return;
  setBusy(true);
  try {
    if (!local) throw new Error('请用 node newbee/start.mjs --admin 打开本机管理页');
    const response = await fetch(source, { cache: 'no-store' });
    if (response.headers.get('x-newbee-local') !== '1') throw new Error('未连接 Newbee 本地服务');
    const data = await response.json();
    const config = data.exists ? data.config : defaultConfig();
    const error = data.error || validateConfig(config)[0];
    if (!response.ok || error) {
      if (response.status !== 422 && !response.ok) throw new Error(error || '配置读取失败');
      revision = data.revision;
      fileError = true;
      $('connection').textContent = '本地配置异常';
      $('connection').className = 'fault';
      $('file-info').textContent = '原文件已保留';
      warn((error || '配置不可用') + '。已保留当前草稿，可导入正确的配置或恢复默认。');
      render();
    } else synced(data, config);
  } catch (error) {
    revision = null;
    $('connection').textContent = '离线编辑';
    $('connection').className = 'fault';
    $('file-info').textContent = '可导入或导出 JSON';
    warn(error.message + '。请确认本地服务已启动，然后重新载入。');
    render();
  } finally {
    setBusy(false);
  }
}

async function write(reset = false) {
  if (busy || !revision) return;
  if (reset) {
    if (!confirm('将删除本机 config.json 并放弃当前草稿，恢复内置值。不会删除游戏存档。继续吗？')) return;
  } else {
    if (!validDraft()) return;
    if (fileError && !confirm('本地配置原文件异常，确认用当前草稿覆盖它吗？')) return;
  }
  setBusy(true);
  try {
    const response = await fetch(source, {
      method: reset ? 'DELETE' : 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' },
      body: reset ? undefined : JSON.stringify(draft),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || '无法写入文件');
    synced(data, reset ? defaultConfig() : draft);
    toast(reset ? '已恢复内置配置，刷新游戏生效' : '已保存到 config.json，刷新游戏生效');
  } catch (error) {
    warn(error.message + ' 当前草稿已保留。');
  } finally {
    setBusy(false);
  }
}

$('search').addEventListener('input', render);
$('save').addEventListener('click', () => write());
$('reset').addEventListener('click', () => write(true));
$('reload').addEventListener('click', load);
$('check').addEventListener('click', () => showIssues(validateConfig(draft)));
$('export').addEventListener('click', () => {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([stringify(draft)], { type: 'application/json' }));
  link.download = 'config.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || (dirty && !confirm('将用导入内容替换当前未保存的草稿，继续吗？'))) return;
  try {
    if (file.size > 512 * 1024) throw new Error('文件不能超过 512 KB');
    replaceDraft(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
  } catch (error) {
    showIssues(['导入失败，草稿未改动。' + error.message]);
  }
});
$('raw').addEventListener('click', () => {
  $('json').value = stringify(draft);
  $('json-error').textContent = '';
  $('editor').showModal();
});
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('json').value);
    $('json-error').textContent = '已复制';
  } catch {
    $('json').select();
    $('json-error').textContent = '已选中内容，请手动复制';
  }
});
$('apply').addEventListener('click', () => {
  try {
    replaceDraft(JSON.parse($('json').value));
    $('editor').close();
  } catch (error) {
    $('json-error').textContent = error.message;
  }
});
$('preview').addEventListener('click', () => {
  if (!validDraft()) return;
  try {
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
    $('game-frame').src = './?preview=1';
    $('play').showModal();
  } catch {
    toast('无法暂存预览，请允许本地会话存储');
  }
});
$('play').addEventListener('close', () => {
  $('game-frame').src = 'about:blank';
  sessionStorage.removeItem(draftKey);
});
for (const item of document.querySelectorAll('[data-close]')) {
  item.addEventListener('click', () => item.closest('dialog').close());
}
window.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (!document.querySelector('dialog[open]')) write();
  }
});
window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

load();
