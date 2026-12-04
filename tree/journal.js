const STORAGE_KEY = 'garden-journal:v1';
const PERIODS = { morning: '早晨', noon: '白天', dusk: '黄昏', night: '夜晚' };
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' });

function readEncounters() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(value) ? value.filter(entry => entry?.kind && Number.isFinite(entry.firstAt)) : [];
  } catch {
    return [];
  }
}

export function createJournal() {
  const dialog = document.querySelector('#journal');
  const list = document.querySelector('#encounters');
  const empty = document.querySelector('#encounters-empty');
  const archiveSection = document.querySelector('#archive-section');
  const archiveList = document.querySelector('#chime-archive');
  let encounters = readEncounters();
  let archive = [];

  function item(title, note, at) {
    const row = document.createElement('li');
    const heading = document.createElement('strong');
    heading.textContent = title;
    row.append(heading);
    if (Number.isFinite(at) && at > 0) {
      const time = document.createElement('time');
      time.dateTime = new Date(at).toISOString();
      time.textContent = dateFormat.format(at);
      row.append(time);
    }
    if (note) {
      const detail = document.createElement('small');
      detail.textContent = note;
      row.append(detail);
    }
    return row;
  }

  function render() {
    list.replaceChildren(...encounters.map(entry => item(entry.label, entry.note, entry.firstAt)));
    empty.hidden = encounters.length > 0;
    archiveSection.hidden = archive.length === 0;
    archiveList.replaceChildren(...archive.map(entry => item(entry.text, '', entry.archivedAt)));
  }

  document.querySelector('#open-journal').addEventListener('click', () => {
    const saved = readEncounters();
    encounters = [...encounters.filter(entry => !saved.some(other => other.kind === entry.kind)), ...saved];
    render();
    dialog.showModal();
  });
  document.querySelector('#close-journal').addEventListener('click', () => dialog.close());

  return {
    encounter({ kind, label, moment }, period) {
      if (encounters.some(entry => entry.kind === kind)) return;
      for (const entry of readEncounters()) {
        if (!encounters.some(other => other.kind === entry.kind)) encounters.push(entry);
      }
      if (encounters.some(entry => entry.kind === kind)) return;
      const note = PERIODS[period] ? `${PERIODS[period]}，${moment}` : moment;
      encounters.unshift({ kind, label, firstAt: Date.now(), note });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(encounters));
      } catch { /* 保留此页里的相遇。 */ }
      render();
    },
    setArchive(chimes) {
      archive = chimes;
      if (dialog.open) render();
    },
  };
}
