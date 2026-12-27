import {
  ALBUM_LIMITS, CARE, CHAPTERS, EXPLORATIONS, HELP, RECIPES, SEASONS, SOUVENIRS, TEXT_LIMITS,
  entriesThisMonth, gardenDay, photoScene, validDay,
} from './growth-rules.mjs?v=1.1.0';
import { GROWTH_COPY as copy, SEASON_COPY, STORY_COPY, VISITOR_COPY } from './garden-copy.mjs?v=1.10.0';
import { bindCharacterLimit } from './character-limit.js?v=3.0.3';
import { requestId } from './shared-garden.js?v=3.5.5';
import { shashaImage, visitorImage } from './shasha-art.js?v=1.1.1';
import { drawTree } from './tree-art.js?v=3.4.1';
import { artwork } from './garden-art.js?v=1.1.1';

const pages = [['timeline', '足迹'], ['rings', '年轮'], ['photo', '合影'], ['capsule', '胶囊'], ['anniversary', '纪念日'], ['collection', '收藏柜']];
const labels = { photo: '拍合影', anniversary: '记个日子', capsule: '埋时间胶囊' };
const periods = { morning: '早晨', noon: '午后', dusk: '黄昏', night: '夜晚' };
const explores = Object.assign({}, ...EXPLORATIONS);
const guestName = id => VISITOR_COPY.guests[id].name;
const zone = 8 * 3600000;
const yearOf = time => gardenDay(time).slice(0, 4);

// 以种下那一刻的北京时间为起点。2 月 29 日种的树，在平年取 2 月末。
function birthday(origin, year) {
  const date = new Date(origin + zone);
  const month = date.getUTCMonth();
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return date.setUTCFullYear(year, month, day) - zone;
}

export function createMemories(ui) {
  const { button, el, row, body, sheet, chips, date, get } = ui;
  let section = 'timeline', ring, filter = 'all';

  function rings() {
    const start = ui.plantedAt();
    if (!start) return [];
    const now = ui.now();
    const years = [];
    for (let year = Number(yearOf(start)); year <= Number(yearOf(now)); year++) {
      const at = birthday(start, year);
      if (at <= now) years.push({ at, end: birthday(start, year + 1) });
    }
    return years;
  }

  function recordText(m) {
    const { type, subject: id } = m;
    if (type === 'chapter') {
      const [guest, index] = id.split('/');
      return [guestName(guest) + ' · ' + CHAPTERS[guest][index][0], STORY_COPY[guest][index]];
    }
    if (type === 'craft') return ['做好了' + RECIPES[id].name, id === 'den' ? '今天，水獭终于有自己的家了。' : RECIPES[id].use];
    if (type === 'facility') return ['第一次使用' + RECIPES[id].name, RECIPES[id].use];
    if (type === 'bloom') return ['第一次采花', id === 'pink' ? '粉色的花瓣上还带着露水。' : '花圃里开出一片金黄。'];
    if (type === 'tree') return ['第一次为银杏' + CARE[id][0], '树下又多了一段共同的时光。'];
    if (type === 'explore') return ['河岸初遇 · ' + explores[id][0], '收进了四季收藏柜。'];
    if (type === 'friend') return ['和' + guestName(id) + '第一次叙旧', '下次再来，还能接着聊。'];
    if (type === 'help') return [copy.pets[id].name + '第一次帮忙', HELP[id][0]];
    return ui.memoryText(m);
  }
  function records() {
    const garden = ui.garden();
    const entries = [];
    const add = (at, title, text, entry) => {
      if (Number.isSafeInteger(at) && at > 0) entries.push({ at, title, text, entry });
    };
    add(garden?.plantedAt, '种下这棵树', '后院的故事从这里开始。');
    for (const m of ui.growth.memories) {
      const words = recordText(m);
      if (words) add(m.at, ...words);
    }
    for (const c of [...(garden?.chimes ?? []), ...(garden?.archive ?? [])]) {
      add(c.hungAt, '枝头挂上风铃', c.text);
      add(c.archivedAt, '风铃收进了匣子', c.text);
    }
    for (const e of ui.growth.album) {
      if (e.type === 'photo') add(e.at, '后院合影', e.text || describePhoto(e), e);
      if (e.type === 'capsule') add(e.at, '埋下一封信', e.date + (e.text ? ' · 已开启' : ' 开启'), e);
      if (e.type === 'anniversary') add(e.at, '记下纪念日', e.date + ' · ' + e.text);
    }
    return entries.sort((a, b) => b.at - a.at);
  }

  function timeline(entries) {
    if (!entries.length) {
      body.append(el('p', 'growth-hint', '这段时光还在等第一条记录。'));
      return;
    }
    const list = el('ol', 'growth-memories');
    for (const { at, title, text, entry } of entries) {
      const line = el('li');
      const time = el('time', '', date.format(at));
      time.dateTime = new Date(at).toISOString();
      line.append(time, el('strong', '', title), el('p', '', text));
      if (entry?.type === 'photo') line.append(button('看合影', () => viewPhoto(entry), 'growth-pick'));
      if (entry?.type === 'capsule' && entry.text) line.append(button('读信', () => readLetter(entry), 'growth-pick'));
      list.append(line);
    }
    body.append(list);
  }

  function showRings() {
    const years = rings();
    if (!years.length) return body.append(el('p', 'growth-hint', '等待庭院同步种植日期。'));
    const index = years[ring] ? ring : years.length - 1;
    const year = years[index];
    const art = el('div', 'tree-rings');
    const disc = el('div', 'ring-disc');
    for (let i = years.length - 1; i >= 0; i--) {
      const choice = button('', () => { ring = i; ui.render(); }, 'ring-band');
      choice.style.width = (i + 1) / years.length * 100 + '%';
      choice.setAttribute('aria-label', '第 ' + (i + 1) + ' 年');
      choice.setAttribute('aria-pressed', String(index === i));
      disc.append(choice);
    }
    const info = el('div');
    info.append(el('strong', '', '种下后的第 ' + (index + 1) + ' 年'),
      el('p', '', gardenDay(year.at) + ' 起'), el('small', '', '已满 ' + (years.length - 1) + ' 周年 · 点年轮回看'));
    art.append(disc, info);
    body.append(art);
    if (years.length > 1) body.append(chips(years.map((y, i) => [i, '第 ' + (i + 1) + ' 年']), index, i => { ring = i; ui.render(); }));
    const list = records().filter(m => m.at >= year.at && m.at < year.end);
    body.append(el('h3', '', '这一年 · ' + list.length + ' 件往事'), el('small', '', '仅收录有时间记录的风铃与纪念。'));
    timeline(list);
  }

  function describePhoto(entry) {
    const season = SEASON_COPY[SEASONS[entry.season]];
    return season.name + ' · ' + periods[entry.period] + ' · ' + season.weather;
  }
  function photo(entry) {
    const frame = el('div', 'album-photo');
    frame.dataset.season = SEASONS[entry.season];
    frame.dataset.period = entry.period;
    const tree = el('canvas');
    tree.setAttribute('aria-hidden', 'true');
    drawTree(tree, entry.phase, entry.outfits.tree ?? '', frame.dataset.season);
    frame.append(tree);
    const positions = {
      house: [50, 42], nest: [38, 45], chime: [62, 40], swing: [18, 31], plot: [14, 8], burrow: [87, 9],
      lamp: [77, 23], dock: [26, 24], den: [8, 21], bench: [84, 20], grill: [93, 7], toy: [32, 3],
      ice: [68, 9], path: [20, 2], sky: [85, 60],
      snowman: [33, 15], wreath: [41, 38], firefly: [65, 30], leaves: [38, 32], wrap: [50, 17],
      wukong: [9, 32], daiyu: [34, 33], guanyu: [76, 14], 'liu-suifeng': [90, 31],
    };
    for (const id of entry.props) {
      if (!positions[id]) continue;
      const node = artwork(id, entry.plot);
      const [x, y] = positions[id];
      node.style.left = x + '%';
      node.style.bottom = y + '%';
      frame.append(node);
    }
    const shasha = el('img', 'album-shasha');
    shasha.alt = '沙沙';
    shasha.src = shashaImage('happy', entry.outfits.shasha);
    frame.append(shasha);
    if (entry.liu) {
      const liu = el('img', 'album-liu');
      liu.src = visitorImage('liu-suifeng');
      liu.alt = '柳随风';
      frame.append(liu);
    }
    for (const [i, id] of ['dog', 'panda', 'otter', 'cat', 'capybara'].entries()) {
      const pet = ui.petIcon(id);
      if (entry.outfits[id]) {
        pet.style.backgroundImage = `url("./pet-skins/${entry.outfits[id]}.webp")`;
        pet.style.backgroundSize = 'contain';
      }
      pet.style.left = (5 + i * 18) + '%';
      frame.append(pet);
    }
    return frame;
  }
  function viewPhoto(entry) {
    const dialog = sheet(entry.text || '我们的合影');
    const names = entry.props.map(id => RECIPES[id]?.name ?? SOUVENIRS[id] ?? explores[id]?.[0]
      ?? (id === 'wrap' ? '围巾' : '秋千'));
    dialog.append(photo(entry), el('p', '', describePhoto(entry)),
      el('p', 'growth-hint', date.format(entry.at) + ' · 后院 ' + entry.level + ' 级'),
      el('small', '', names.join('、')));
  }
  function readLetter(entry) {
    if (!entry.text) return;
    const dialog = sheet('来自 ' + gardenDay(entry.at) + ' 的信');
    dialog.append(el('blockquote', 'album-letter', entry.text), el('small', '', entry.date + ' 开启 · 写给未来的我们'));
  }

  function write(type) {
    const dialog = sheet(labels[type]);
    const today = ui.growth.daily.day;
    const id = requestId();
    const calendar = el('input');
    calendar.type = 'date';
    const text = el(type === 'capsule' ? 'textarea' : 'input');
    text.placeholder = { capsule: '想送给未来的一句话', photo: '给合影起个名字（可选）', anniversary: '这一天叫什么？' }[type];
    text.setAttribute('aria-label', text.placeholder);
    const counter = el('small', 'album-count');
    const liu = el('input');
    liu.type = 'checkbox';
    const scene = { period: ui.sky.state.period, phase: get('tree-stage').dataset.phase };
    if (type === 'photo') {
      const preview = photo({ ...scene, ...photoScene(ui.growth, ui.wallet.outfits) });
      dialog.append(preview);
      if (ui.showLiu && ui.growth.friends['liu-suifeng'].slot) {
        const invite = el('label', 'album-invite');
        invite.append(liu, ' 邀柳随风一起合影');
        liu.addEventListener('change', () => {
          if (!liu.checked) return preview.querySelector('.album-liu')?.remove();
          const guest = el('img', 'album-liu');
          guest.alt = '柳随风';
          guest.src = visitorImage('liu-suifeng');
          preview.append(guest);
        });
        dialog.append(invite);
      }
    } else {
      const label = el('label', '', type === 'capsule' ? '开启日期（北京时间）' : '纪念日（每年提醒）');
      if (type === 'capsule') calendar.min = gardenDay(ui.now() + 86400000);
      calendar.value = calendar.min || today;
      label.append(calendar);
      dialog.append(label);
    }
    const hint = el('p', 'growth-hint', type === 'capsule'
      ? '寄语在约定日零点揭晓，届时全院都能读。现在只公开埋下和开启的日期。'
      : '全院共享，保存后所有访客都能查看。');
    const save = button('确认' + labels[type], async () => {
      if (!limit.canSubmit()) return;
      save.disabled = true;
      const result = await ui.submit({ kind: 'album', id, type, date: calendar.value, text: text.value.trim(), liu: liu.checked, ...scene });
      if (!result) {
        hint.textContent = get('growth-status').textContent || '还没存好，请稍后再试。';
        validate();
        return;
      }
      dialog.close();
      open(type);
      ui.announce(result.growthEvent?.message ?? '已收进共同回忆。');
    }, 'growth-action growth-wide');
    function validate() {
      save.disabled = type !== 'photo' && (!text.value.trim() || !validDay(calendar.value) || !calendar.validity.valid);
    }
    const limit = bindCharacterLimit(text, counter, TEXT_LIMITS[type], validate);
    calendar.addEventListener('input', validate);
    dialog.append(text, counter, hint, save);
    limit.sync();
  }

  function collection() {
    const g = ui.growth;
    const total = Object.keys(explores).length;
    body.append(el('h3', '', '四季印记 · ' + Object.keys(g.collection).length + ' / ' + total));
    for (const [i, season] of EXPLORATIONS.entries()) {
      const shelf = el('div', 'yard-shelf');
      for (const [id, [title]] of Object.entries(season)) {
        const stamp = g.collection[id];
        const node = el('span', stamp ? 'earned' : '', title);
        node.append(el('small', '', stamp ? gardenDay(stamp.first) + ' · ' + stamp.count + ' 次' : '待发现'));
        shelf.append(node);
      }
      body.append(el('h4', '', copy.seasons[i]), shelf);
    }
    body.append(el('h3', '', '手作与赠礼'));
    for (const [id, at] of Object.entries(g.built)) {
      const line = row(RECIPES[id].name, '首次制作 · ' + date.format(at));
      line.prepend(artwork(id, g.plot));
      body.append(line);
    }
    for (const [id, name] of Object.entries(SOUVENIRS)) {
      if (g.friends[id].chapter < CHAPTERS[id].length) continue;
      body.append(row(name, guestName(id) + '留下的纪念', artwork(id)));
    }
  }

  function reminders() {
    const today = ui.growth.daily.day;
    const birthdayToday = rings().slice(1).some(y => gardenDay(y.at) === today);
    if (birthdayToday) body.append(row('银杏今天又长了一岁', '打开年轮，回顾这一年。', button('去看看', () => open('rings'))));
    for (const e of ui.growth.album) {
      if (e.type === 'anniversary' && e.date <= today
          && gardenDay(birthday(Date.parse(e.date), Number(today.slice(0, 4)))) === today) {
        body.append(row('今天 · ' + e.text, '从 ' + e.date + ' 开始', button('纪念日', () => open('anniversary'))));
      }
      if (e.type === 'capsule' && e.date === today && e.text) body.append(row('有一封信今天开启', gardenDay(e.at) + ' 埋下', button('读信', () => readLetter(e))));
    }
  }

  function draw() {
    body.append(chips(pages, section, open));
    if (section === 'rings') return showRings();
    if (section === 'collection') return collection();
    if (section === 'timeline') {
      const all = records();
      const years = [...new Set(all.map(e => yearOf(e.at)))];
      const list = filter === 'all' ? all : all.filter(e => yearOf(e.at) === filter);
      body.append(chips([['all', '全部'], ...years.map(year => [year, year + ' 年'])], filter, year => { filter = year; ui.render(); }),
        el('h3', '', (filter === 'all' ? '一起走过的日子' : filter + ' 年回顾') + ' · ' + list.length + ' 件往事'));
      timeline(list);
      return;
    }
    const type = section;
    const entries = ui.growth.album.filter(e => e.type === type);
    const add = button(labels[type], () => write(type));
    const count = entriesThisMonth(ui.growth, type);
    add.disabled = count >= ALBUM_LIMITS[type];
    body.append(row('共同回忆 · ' + entries.length + ' 份', '全院共享 · 本月新增 ' + count + ' / ' + ALBUM_LIMITS[type], add));
    if (type === 'anniversary') body.append(el('p', 'growth-hint', '每年这天打开手记，沙沙会在心愿页提醒你。'));
    for (const e of entries) {
      if (type === 'photo') body.append(row(e.text || '沙沙和伙伴们', date.format(e.at) + ' · ' + describePhoto(e), button('查看', () => viewPhoto(e))));
      else if (type === 'capsule') body.append(row(e.date + ' 开启', date.format(e.at) + ' 埋下',
        e.text ? button('读信', () => readLetter(e)) : el('strong', 'growth-done', '封存中')));
      else body.append(row(e.text, e.date));
    }
  }

  function open(next) {
    section = next;
    if (ui.book.open) ui.switchPage('memories');
    else ui.open('memories');
  }
  function house() {
    const dialog = sheet('银杏树屋');
    const room = el('div', 'tree-room');
    const view = (title, action) => button(title, () => { dialog.close(); action(); });
    room.append(artwork('house'), el('p', '', '推开窗，星星和树枝一样近。'));
    const actions = el('div', 'yard-actions');
    actions.append(view('窗边摘星', () => ui.play('house')), view('书桌读信', () => open('capsule')),
      view('照片墙', () => open('photo')), view('翻年轮', () => open('rings')));
    dialog.append(room, actions);
  }
  return { open, draw, rings, write, house, reminders };
}
