import { GROWTH_COPY as copy, VISITOR_COPY, STORY_COPY, SEASON_COPY } from './garden-copy.mjs?v=1.10.0';
import { CARE, CHAPTERS, EXPLORATIONS, GUESTS, HELP, PET_GIFTS, SEASONS, SOCIAL, SOUVENIRS, visible } from './growth-rules.mjs?v=1.1.0';
import { artwork } from './garden-art.js?v=1.1.1';
import { describe, nameOf } from './growth-ui.js?v=1.0.6';
import { shashaImage, visitorImage } from './shasha-art.js?v=1.1.1';

export function createJourney(ui, album) {
  const { body, el, button, row, submit, done, pay, critters, get, showScene, burst, announce } = ui;
  let guest;
  function drawTree() {
    const g = ui.growth;
    const hero = el('section', 'growth-project');
    const text = el('div');
    const planted = ui.plantedAt();
    const days = Math.max(0, Math.floor((ui.now() - planted) / 86400000));
    text.append(el('strong', '', '养护 ' + g.treeCare + ' 次'),
      el('p', '', g.treeCare < 5 ? '养护 5 次，枝头会抽新芽。' : g.treeCare < 15 ? '已长出新枝。养护 15 次，夜里会亮起萤光。' : '入夜，叶子也会发光。'),
      button('看年轮', () => album.open('rings')));
    hero.append(artwork('twig'), text);
    body.append(hero);
    if (planted) body.append(el('p', 'growth-hint', '种于' + ui.date.format(planted) + ' · 相伴 ' + days + ' 天'));
    body.append(row('树下的时间胶囊', '约个日子，给未来留一封信。', button('埋一封', () => album.write('capsule'))));
    for (const [id, [name, gain]] of Object.entries(CARE)) {
      if (id === 'wrap' && g.daily.season !== 0) continue;
      const finished = done('tree:' + id);
      const action = button(finished ? '已完成' : name, async () => {
        const result = await submit({ kind: 'tree', id });
        if (!result?.growthEvent || !ui.book.open || ui.page !== 'tree') return;
        if (id === 'shake') {
          get('scene-depth').classList.add('is-shaking');
          ui.playRustle();
          showScene(get('ginkgo-tree'));
          burst(get('ginkgo-tree'));
          announce('拾到' + describe(gain) + ' · 后院经验 +' + result.growthEvent.xp);
        }
      });
      action.disabled = finished;
      body.append(row(name, describe(gain), action));
    }
    body.append(el('p', 'growth-hint', '每项每天可完成一次，获得 3 点经验。离开几天，新枝和养护记录依然保留。'));
  }

  async function play(id) {
    try {
      const { playRiver } = await import('./river-play.js?v=1.0.6');
      playRiver(ui, id);
    } catch {
      announce('河岸暂时打不开，请稍后再试。');
    }
  }
  function drawRiver() {
    const season = ui.growth.daily.season;
    const entries = Object.entries(EXPLORATIONS[season]);
    const count = entries.filter(([id]) => ui.growth.collection[id]).length;
    const banner = el('div', 'river-banner');
    banner.dataset.season = SEASONS[season];
    banner.append(el('strong', '', copy.seasons[season] + '河岸 · ' + count + ' / ' + entries.length),
      el('small', '', SEASON_COPY[SEASONS[season]].weather));
    body.append(banner);
    for (const [id, [name, gain]] of entries) {
      const finished = done('explore:' + id);
      body.append(row(name, finished ? '已收藏 · 今天已领过奖励' : describe(gain),
        button(finished ? '再玩一次' : '去玩', () => play(id))));
    }
    if (season === 3) body.append(row('压一枚银杏书签', '金叶子 × 10，可收藏或赠送。', button('去工坊', () => ui.switchPage('craft'))));
    body.append(el('p', 'growth-hint', '每项每天首次完成获得 4 点经验和材料。每周一换季，四周一轮，收集进度一直保留。'),
      button('翻看四季收藏', () => album.open('collection'), 'growth-action growth-wide'));
  }

  function drawPet(id) {
    const gift = PET_GIFTS[id];
    const given = done('pet-gift:' + id);
    const send = button(given ? '已送过' : '送一份', () => pay('送给' + copy.pets[id].name, { kind: 'pet-gift', id }, { [gift]: 1 }));
    send.disabled = given;
    body.append(row(nameOf(gift) + ' × 1', '今天第一次送礼，亲密度 +5', send));
    if (id === 'capybara' && !ui.showLiu) return;
    const [name, gain] = HELP[id];
    const locked = ui.growth.bonds[id] < 200;
    const helped = done('help:' + id);
    const help = button(helped ? '已帮忙' : '请它帮忙', async () => {
      const result = await submit({ kind: 'help', id });
      if (!result?.growthEvent || !ui.book.open || ui.page !== 'pets') return;
      if (id === 'capybara') {
        guest = 'liu-suifeng';
        ui.switchPage('guests', true);
        announce(result.growthEvent.message);
      } else if (id === 'panda') {
        ui.switchPage('build', true);
        announce('熊猫把花圃浇好啦，收到了鲜花 × 1。');
      } else {
        showScene(id === 'dog' ? critters.leadToTreasure() : critters.companion(id, 'play'));
        if (id === 'otter' && visible(ui.growth, 'den')) critters.visitDen();
        announce(copy.pets[id].name + '找到了' + describe(result.growthEvent.gain) + '！');
      }
    });
    help.disabled = locked || helped;
    const details = { panda: '让刚种下的花立刻绽放', otter: visible(ui.growth, 'den') ? '紫水晶 × 1' : '海玻璃 × 1，安家后带回紫水晶',
      capybara: '今天可以和柳随风叙旧' };
    body.append(row(name, locked ? '亲密度 200 解锁' : details[id] ?? describe(gain), help));
  }

  function reenact(id, index) {
    const dialog = ui.sheet(VISITOR_COPY.guests[id].name + ' · ' + CHAPTERS[id][index][0]);
    const card = el('div', 'visit-scene');
    const guest = el('img');
    guest.alt = VISITOR_COPY.guests[id].name;
    guest.src = visitorImage(id);
    const portrait = el('img');
    portrait.alt = '沙沙';
    portrait.src = shashaImage(id === 'liu-suifeng' && index === 4 ? 'eating' : 'happy', ui.shasha.outfit());
    card.append(guest, portrait);
    if (id === 'liu-suifeng') {
      card.dataset.chapter = index;
      if (index === 4) card.append(el('span', '', '🍲'));
      if (index === 5) card.append(artwork('swing'));
    }
    if (index === CHAPTERS[id].length - 1) card.append(artwork(id));
    dialog.append(card, el('p', '', STORY_COPY[id][index]));
    if (id === 'liu-suifeng' && index === 3) dialog.append(button('和沙沙看烟花', () => {
      dialog.close();
      ui.book.close();
      ui.fireworks.launch(5);
    }));
    if (id === 'liu-suifeng' && index === 5 && visible(ui.growth, 'swing')) dialog.append(button('去荡秋千', () => {
      dialog.close();
      ui.ride();
    }));
  }

  function drawGuests() {
    const { friends } = ui.growth;
    guest ??= [...GUESTS].sort((a, b) => friends[b].slot - friends[a].slot)[0];
    const id = guest;
    const f = friends[id];
    const info = VISITOR_COPY.guests[id];
    const invited = ui.showLiu && id === 'liu-suifeng' && done('help:capybara');
    const steps = CHAPTERS[id] ?? [];
    body.append(ui.chips(GUESTS.map(key => [key, VISITOR_COPY.guests[key].name]), id, key => {
      guest = key;
      ui.render();
    }));
    const hero = el('section', 'growth-project');
    if (id === 'liu-suifeng' && !ui.showLiu) {
      hero.append(artwork(id));
    } else {
      const portrait = el('img', 'yard-guest');
      portrait.src = visitorImage(id);
      portrait.alt = '';
      hero.append(portrait);
    }
    const words = el('div');
    const last = f.chapter ? STORY_COPY[id][f.chapter - 1] : info.lines[f.affinity % info.lines.length];
    words.append(el('strong', '', info.name + ' · 好感 ' + f.affinity), el('p', '', f.slot || invited ? last : '还没来过，等风捎来消息吧。'),
      el('small', '', invited ? '卡皮巴拉今天请来的客人' : f.slot ? '最近来过 · ' + ui.date.format(f.slot * 60000) : '每小时有一位客人来访'));
    hero.append(words);
    body.append(hero);
    if (invited) body.append(button('请柳随风到院子里坐坐', () => {
      ui.book.close();
      ui.summon();
    }, 'growth-action growth-wide'));
    if (!f.slot && !invited) return;
    const social = el('div', 'yard-actions');
    for (const [kind, [label, cost]] of Object.entries(SOCIAL)) {
      const finished = done(kind + ':' + id);
      const action = button(label + (finished ? ' ✓' : ''), async () => {
        const result = await pay(label, { kind, id }, cost);
        if (result?.growthEvent) announce(info.name + '说「' + info.lines[(f.affinity + 1) % info.lines.length] + '」 好感 +' + result.growthEvent.affinity
          + ' · 经验 +' + result.growthEvent.xp + (result.growthEvent.wish ? ' · 心愿达成' : ''));
      });
      action.disabled = finished;
      social.append(action);
    }
    body.append(social, el('p', 'growth-hint', '每天各一次。聊天免费，招待和送花会先请你确认用料。'));
    if (!steps.length) return;
    body.append(el('h3', '', `来访故事 · ${f.chapter} / ${steps.length}`));
    if (f.chapter === steps.length) body.append(row('留在院里的纪念', SOUVENIRS[id], artwork(id)));
    else {
      const [title, cost, prop] = steps[f.chapter];
      const wait = f.slot <= f.lastChapterSlot;
      const needs = prop && !visible(ui.growth, prop);
      const action = button(wait ? '等下次' : needs ? '去建设' : '赴约', async () => {
        if (needs) return ui.switchPage('build');
        const result = await pay(title, { kind: 'chapter', id, chapter: f.chapter, slot: f.slot }, cost);
        if (result?.growthEvent && ui.book.open && ui.page === 'guests') reenact(id, f.chapter);
      });
      action.disabled = wait;
      body.append(row('第 ' + (f.chapter + 1) + ' 章 · ' + title, wait ? '下一趟来访后继续，错过整点也能补看。' : describe(cost) || '无需材料', action));
    }
    for (let i = f.chapter - 1; i >= 0; i--) {
      body.append(row('第 ' + (i + 1) + ' 章 · ' + steps[i][0], '', button('重温', () => reenact(id, i), 'growth-pick')));
    }
  }

  return { drawPet, drawRiver, drawTree, drawGuests, play, select: id => { if (GUESTS.includes(id)) guest = id; } };
}
