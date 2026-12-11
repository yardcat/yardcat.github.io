const find = id => document.getElementById(id);
const nav = find('sections');
const editor = find('editor');
const form = find('edit-form');
const fields = find('fields');
const search = find('search');
const mode = find('mode');
const save = find('save');
const remove = find('remove');
const close = find('close');
const table = find('records');
const number = new Intl.NumberFormat('zh-CN');
const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'medium', hour12: false,
});
const reasons = new Map([
  ['playing', '进行中'], ['cleared', '通关'], ['failed', '未过关'],
  ['left', '放弃结算'], ['expired', '超时结算'], ['abandoned', '已重开'],
]);

function timestamp(value) {
  if (value == null) return '—';
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? date.format(parsed) : '—';
}

const asNumber = value => Number.isFinite(value) ? number.format(value) : '—';
const rounds = row => row.totalRounds ? `${row.cleared ?? 0}/${row.totalRounds}` : '—';
const sections = {
  barrage: {
    title: '弹幕', summary: '查看庭院弹幕，修改文字或删除单条记录。',
    columns: [['弹幕文字', row => row.values.text], ['发送时间', row => timestamp(row.at)]],
  },
  comments: {
    title: '评论留言', summary: '查看评论，修改昵称与留言，或删除单条记录。',
    columns: [['昵称', row => row.values.name], ['留言', row => row.values.content], ['留言时间', row => timestamp(row.at)]],
  },
  games: {
    title: '麻将对局', summary: '查看后院与独立麻将的开局、重开和结算记录。结算得分或留言的修改会同步到对应榜单条目。',
    columns: [['牌桌', row => row.mode], ['状态', row => reasons.get(row.reason) ?? row.reason ?? '已结算'],
      ['得分', row => asNumber(row.values.points)], ['过关', rounds],
      ['开始时间', row => timestamp(row.startedAt)], ['结束时间', row => timestamp(row.at)],
      ['通关留言', row => row.values.message || '—']],
  },
  ranking: {
    title: '麻将排行榜', summary: '查看两张牌桌各自保留的成绩与合并后的前十名，也可编辑得分、留言或撤下单条成绩。',
    columns: [['排名', row => row.rank ?? '未进前十'], ['牌桌', row => row.mode],
      ['得分', row => asNumber(row.values.points)], ['过关', rounds], ['通关留言', row => row.values.message || '—'],
      ['结算时间', row => timestamp(row.at)]],
  },
  chimes: {
    title: '风铃', summary: '查看枝头悬挂的风铃并修改文字。',
    columns: [['风铃文字', row => row.values.text], ['枝位与造型', row => row.note]],
  },
  wallet: {
    title: '宝箱余额', summary: '查看并调整这一份存档里的共享沙币余额。',
    columns: [['项目', () => '沙币'], ['余额', row => asNumber(row.values.coins)]],
  },
};

const fieldLabels = {
  name: '昵称', content: '留言', points: '得分', message: '通关留言', coins: '沙币余额',
};
let current = 'barrage';
let records = [];
let editing;
let pending = false;
let loading = false;
let requestNumber = 0;

function element(tag, content) {
  const node = document.createElement(tag);
  if (content !== undefined && content !== null) node.textContent = content;
  return node;
}

async function request(section, options) {
  const response = await fetch(`/admin/api?section=${encodeURIComponent(section)}`, options);
  if (response.status === 401) location.replace('/admin/login');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? '请求失败。');
  return data;
}

function updateTable() {
  const { columns } = sections[current];
  const keyword = search.value.trim().toLocaleLowerCase();
  const visible = records.map(record => ({
    record, cells: columns.map(([, value]) => String(value(record))),
  })).filter(({ record, cells }) => (!mode.value || record.mode === mode.value)
    && (!keyword || cells.join(' ').toLocaleLowerCase().includes(keyword)));
  table.replaceChildren(...visible.map(({ record, cells }) => {
    const row = element('tr');
    cells.forEach((value, index) => {
      const cell = element('td', value);
      if (columns[index][0].endsWith('时间')) cell.classList.add('is-date');
      row.append(cell);
    });
    const action = element('td');
    if (record.editable) {
      const button = element('button', '编辑');
      button.className = 'edit';
      button.type = 'button';
      button.addEventListener('click', () => openEditor(record));
      action.append(button);
    } else {
      action.textContent = '只读';
    }
    row.append(action);
    return row;
  }));
  find('count').textContent = loading ? '正在读取…' : `显示 ${visible.length} / ${records.length} 条`;
  const empty = find('empty');
  empty.hidden = visible.length > 0;
  empty.textContent = loading ? '正在读取存档…'
    : records.length ? '没有符合筛选条件的记录。' : '这份存档暂无可显示的记录。';
}

function setStatus(text, error = false) {
  const status = find('status');
  status.textContent = text;
  status.classList.toggle('error', error);
}

async function loadRecords(notice = '') {
  const section = current;
  const id = ++requestNumber;
  loading = true;
  setStatus('');
  updateTable();
  try {
    const data = await request(section);
    if (id !== requestNumber) return;
    find('data-dir').textContent = data.dataDir;
    records = data.records;
    setStatus(notice);
  } catch (error) {
    if (id === requestNumber) setStatus(notice ? `${notice} 刷新失败，${error.message}` : error.message, true);
  } finally {
    if (id === requestNumber) {
      loading = false;
      updateTable();
    }
  }
}

function showSection(section) {
  current = section;
  records = [];
  search.value = '';
  mode.value = '';
  find('mode-filter').hidden = !['games', 'ranking'].includes(section);
  const { title, summary, columns } = sections[section];
  find('heading').textContent = title;
  find('summary').textContent = summary;
  find('columns').replaceChildren(...[...columns.map(([label]) => label), '操作'].map(label => {
    const heading = element('th', label);
    heading.scope = 'col';
    return heading;
  }));
  for (const button of nav.querySelectorAll('button')) {
    if (button.dataset.section === section) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  loadRecords();
}

function openEditor(record) {
  editing = record;
  find('editor-title').textContent = `编辑 · ${sections[current].title}`;
  find('editor-error').textContent = '';
  fields.replaceChildren(...Object.entries(record.values).map(([name, value]) => {
    const numeric = name === 'points' || name === 'coins';
    const input = element(name === 'content' ? 'textarea' : 'input');
    input.name = name;
    input.value = value ?? '';
    input.required = name !== 'message' && !(name === 'points' && record.kind === 'abandoned');
    if (numeric) {
      input.type = 'number';
      input.min = current === 'ranking' ? 1 : 0;
      input.max = name === 'coins' ? 2147483647 : Number.MAX_SAFE_INTEGER;
      input.step = 1;
    } else if (['content', 'name'].includes(name)) {
      input.maxLength = name === 'content' ? 1000 : 40;
    }
    const title = fieldLabels[name] ?? (current === 'chimes' ? '风铃文字' : '弹幕文字');
    const label = element('label', title);
    label.append(input);
    return label;
  }));
  remove.hidden = !record.removable;
  remove.textContent = current === 'ranking' ? '撤下榜单' : '删除记录';
  const notes = [record.mode, record.lastPlay && `最后一手 ${record.lastPlay}`].filter(Boolean);
  notes.push('保存后立即更新服务器正式存档。');
  if (current === 'games' && record.kind === 'receipt') notes.push('修改历史记录只调整展示数据，已经发放的沙币按原结算保留。');
  find('editor-note').textContent = notes.join(' · ');
  editor.showModal();
  fields.querySelector('input, textarea')?.focus();
}

async function writeRecord(action) {
  if (pending || !editing) return;
  if (action === 'remove' && !window.confirm(current === 'ranking' ? '确认撤下这条榜单成绩？' : '确认删除这条记录？')) return;
  const { key, version, index, kind } = editing;
  const values = Object.fromEntries(Array.from(form.elements)
    .filter(input => input.name)
    .map(input => [input.name, input.type === 'number' ? (input.value ? input.valueAsNumber : null) : input.value]));
  pending = true;
  save.disabled = remove.disabled = close.disabled = true;
  find('editor-error').textContent = '';
  try {
    const { backup } = await request(current, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, version, index, kind, action, values }),
    });
    editor.close();
    await loadRecords(`修改已保存。修改前的备份为 ${backup}。`);
  } catch (error) {
    find('editor-error').textContent = error.message;
  } finally {
    pending = false;
    save.disabled = remove.disabled = close.disabled = false;
  }
}

nav.addEventListener('click', event => {
  const section = event.target.closest('button')?.dataset.section;
  if (section && section !== current) showSection(section);
});
find('reload').addEventListener('click', () => loadRecords());
find('logout').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch('/admin/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    if (!response.ok && response.status !== 401) throw new Error('退出登录失败。');
    location.replace('/admin/login');
  } catch (error) {
    setStatus(error.message, true);
    button.disabled = false;
  }
});
search.addEventListener('input', updateTable);
mode.addEventListener('change', updateTable);
form.addEventListener('submit', event => {
  event.preventDefault();
  writeRecord('save');
});
remove.addEventListener('click', () => writeRecord('remove'));
close.addEventListener('click', () => editor.close());
editor.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
editor.addEventListener('close', () => { editing = null; });
showSection(current);
