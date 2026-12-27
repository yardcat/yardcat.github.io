import { MATERIALS, stock } from './growth-rules.mjs?v=1.1.0';
import { TREASURE_COPY } from './garden-copy.mjs?v=1.10.0';

export const nameOf = id => MATERIALS[id] ?? TREASURE_COPY[id]?.name ?? id;
export const describe = cost => Object.entries(cost).map(([id, n]) => nameOf(id) + ' × ' + n).join('、');

export function addControls(ui) {
  const { el, button, submit } = ui;
  function row(label, detail, ...actions) {
    const node = el('div', 'growth-row');
    const left = el('div');
    left.append(el('p', '', label));
    if (detail) left.append(el('small', '', detail));
    node.append(left, ...actions);
    return node;
  }
  function sheet(title) {
    const dialog = el('dialog', 'yard-sheet');
    dialog.setAttribute('aria-label', title);
    const head = el('header', 'yard-sheet-head');
    const close = button('×', () => dialog.close(), 'growth-pick');
    close.setAttribute('aria-label', '关闭' + title);
    head.append(el('h3', '', title), close);
    dialog.append(head);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  // 快照更新后不改变已经展示给玩家的账单，交给提交时的版本检查处理。
  function pay(title, item, cost) {
    if (!Object.keys(cost).length) return submit(item);
    const { growth, wallet } = ui;
    const dialog = sheet(title);
    dialog.append(el('p', 'growth-hint', '材料从全院共用的库存扣除，其他人也会看到变化。'));
    let enough = true;
    for (const [id, need] of Object.entries(cost)) {
      const have = stock(growth, wallet, id);
      enough &&= have >= need;
      dialog.append(row(nameOf(id), `现有 ${have} · 需要 ${need}`,
        el('strong', have < need ? 'yard-short' : 'growth-done', have < need ? '缺 ' + (need - have) : '剩 ' + (have - need))));
    }
    const affected = [];
    for (const set of wallet.treasureSets) {
      if (!set.items.some(id => cost[id])) continue;
      const count = after => Math.max(0, Math.min(...set.items.map(id => (wallet.items[id] ?? 0) - (after ? cost[id] ?? 0 : 0))));
      affected.push(`${set.name}可售 ${count(false)} → ${count(true)} 套，每套 ${set.price} 沙币`);
    }
    dialog.append(el('p', 'growth-hint', affected.join('。') || '不会影响成套出售。'));
    if (!enough) dialog.append(el('p', 'growth-hint', '在银杏下拾枝、摇树，去四季探索，也可以在院里挖宝。'));
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'
        ? submit({ ...item, day: growth.daily.day, confirm: wallet.revision }) : undefined), { once: true });
      const confirm = button(enough ? '确认扣料 · ' + title : '材料不足', () => dialog.close('confirm'), 'growth-action growth-wide');
      confirm.disabled = !enough;
      dialog.append(confirm);
    });
  }

  function chips(entries, current, choose) {
    const group = el('div', 'yard-chips');
    for (const [id, name] of entries) {
      const node = button(name, () => choose(id), 'growth-pick');
      node.setAttribute('aria-pressed', String(id === current));
      group.append(node);
    }
    return group;
  }
  Object.assign(ui, { row, pay, sheet, chips, done: key => ui.growth.daily.activities.includes(key) });
}
