export const SIZE = 7;
export const CELL_COUNT = SIZE * SIZE;
export const RULES_VERSION = 1;
export const TICKET_ID = 'shasha-match-ticket';
export const ENTRY_FEE = 50;
export const MAX_MOVES = 128;
export const TILE_IDS = ['ginkgo', 'moon', 'star', 'fish', 'lily', 'pinwheel'];

const STAGES = [
  { steps: 12, goals: [['tiles', 30]] },
  { steps: 13, goals: [['collect', 12, 0]] },
  { steps: 13, goals: [['leaves', 6]], challenge: [['leaves', 8]] },
  { steps: 14, goals: [['specials', 1], ['tiles', 30]] },
  { steps: 14, goals: [['collect', 10, 0], ['collect', 10, 1]],
    challenge: [['collect', 12, 0], ['collect', 12, 1]] },
  { steps: 15, goals: [['leaves', 8]] },
  { steps: 15, goals: [['cascades', 4]], challenge: [['cascades', 5], ['specials', 1]] },
  { steps: 17, goals: [['leaves', 8], ['collect', 12, 1]] },
];
export const STAGE_COUNT = STAGES.length;

function nextInt(random, limit) {
  random.seed = (Math.imul(random.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(random.seed / 4294967296 * limit);
}

function shuffled(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = nextInt(random, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const col = index => index % SIZE;
const row = index => Math.floor(index / SIZE);
const indices = Array.from({ length: CELL_COUNT }, (_, index) => index);
const colors = TILE_IDS.map((_, index) => index);
const lines = ['row', 'col'].flatMap(axis => Array.from({ length: SIZE }, (_, i) => ({
  axis, cells: indices.filter(cell => (axis === 'row' ? row(cell) : col(cell)) === i),
})));
const centralCells = indices.filter(cell => row(cell) > 0 && row(cell) < SIZE - 1 && col(cell) > 0 && col(cell) < SIZE - 1);
const newTile = color => ({ color, special: null });

function findRuns(board) {
  const runs = [];
  for (const { axis, cells } of lines) {
    let start = 0;
    while (start < SIZE) {
      let end = start + 1;
      const color = board[cells[start]]?.color;
      while (end < SIZE && color !== undefined && board[cells[end]]?.color === color) end += 1;
      if (end - start >= 3) runs.push({ axis, cells: cells.slice(start, end) });
      start = end;
    }
  }
  return runs;
}

export function adjacent(a, b) {
  return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 && a < CELL_COUNT && b < CELL_COUNT
    && Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b)) === 1;
}

function swap(board, a, b) {
  [board[a], board[b]] = [board[b], board[a]];
}

export function hint(board) {
  const copy = [...board];
  for (const a of indices) {
    for (const b of [a + 1, a + SIZE]) {
      if (!adjacent(a, b)) continue;
      if (copy[a].special && copy[b].special) return [a, b];
      if (copy[a].color === copy[b].color) continue;
      swap(copy, a, b);
      const found = findRuns(copy).length > 0;
      swap(copy, a, b);
      if (found) return [a, b];
    }
  }
  return null;
}

function opening(random, guaranteeFour = false) {
  const board = Array(CELL_COUNT).fill(null);
  if (guaranteeFour) {
    // A A B A，下面的 A 换上来即成四连。填其余格时也检查预置格。
    const a = nextInt(random, colors.length);
    const b = (a + 1) % colors.length;
    for (const index of [0, 1, 3, 9]) board[index] = newTile(a);
    board[2] = newTile(b);
  }
  for (const index of indices) {
    if (board[index]) continue;
    const candidates = shuffled(colors, random);
    for (const color of candidates) {
      board[index] = newTile(color);
      if (!findRuns(board).length) break;
    }
  }
  return board;
}

function ensurePlayable(board, random) {
  if (!findRuns(board).length && hint(board)) return board;
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const next = shuffled(board, random);
    if (!findRuns(next).length && hint(next)) return next;
  }
  const next = opening(random, true);
  const specials = board.filter(tile => tile.special);
  // 极端盘面以可交换的开局兜底，并尽量保留原来的风铃颜色。
  for (const tile of specials) {
    const index = next.findIndex(cell => !cell.special && cell.color === tile.color);
    const target = index < 0 ? next.findIndex(cell => !cell.special) : index;
    next[target] = { ...next[target], special: tile.special };
  }
  return next;
}

export function stageOptions(run) {
  const stage = STAGES[run.stage];
  const pair = run.stage === 4 ? run.pair : null;
  const make = (steps, goals, challenge) => ({
    steps, challenge,
    goals: goals.map(([type, target, color]) => ({ type, target, color: type === 'collect' && pair ? pair[color] : color })),
  });
  const normal = make(stage.steps, stage.goals, false);
  return stage.challenge ? [normal, make(stage.steps - 1, stage.challenge, true)] : [normal];
}

function beginStage(run, choice) {
  const options = stageOptions(run);
  const stage = options[choice];
  run.choice = choice;
  run.steps = stage.steps;
  run.goals = stage.goals;
  run.stats = { tiles: 0, leaves: 0, specials: 0, cascades: 0, collect: colors.map(() => 0) };
  run.raw = 0;
  run.board = ensurePlayable(opening(run.random, run.stage === 3), run.random);
  const leaves = stage.goals.find(goal => goal.type === 'leaves')?.target ?? 0;
  run.leaves = leaves ? shuffled(centralCells, run.random).slice(0, leaves) : [];
  run.phase = 'playing';
}

export function createRun(seed) {
  const random = { seed: seed >>> 0 };
  const run = {
    random, stage: 0, cleared: 0, bank: 0, pair: shuffled(colors, random).slice(0, 2),
  };
  beginStage(run, 0);
  return run;
}

function matchGroups(runs) {
  const groups = [];
  for (const run of runs) {
    const joined = groups.filter(group => run.cells.some(cell => group.cells.has(cell)));
    const group = { cells: new Set(run.cells), runs: [run] };
    for (const other of joined) {
      for (const cell of other.cells) group.cells.add(cell);
      group.runs.push(...other.runs);
      groups.splice(groups.indexOf(other), 1);
    }
    groups.push(group);
  }
  return groups;
}

function specialTargets(board, index, color) {
  const tile = board[index];
  if (tile.special === 'row') return indices.filter(cell => row(cell) === row(index));
  if (tile.special === 'col') return indices.filter(cell => col(cell) === col(index));
  if (tile.special === 'area') {
    return indices.filter(cell => Math.abs(row(cell) - row(index)) <= 1 && Math.abs(col(cell) - col(index)) <= 1);
  }
  return indices.filter(cell => board[cell].color === (color ?? tile.color));
}

function clearWave(board, runs, moved, pair) {
  const cleared = new Set(pair ?? []);
  const created = new Map();
  for (const group of matchGroups(runs)) {
    for (const index of group.cells) cleared.add(index);
    const long = group.runs.find(run => run.cells.length >= 5);
    const four = group.runs.find(run => run.cells.length === 4);
    const cross = group.runs.some(run => run.axis === 'row') && group.runs.some(run => run.axis === 'col');
    const special = long ? 'color' : cross ? 'area' : four?.axis;
    if (!special || pair) continue;
    const eligible = [...(long?.cells ?? (cross ? group.cells : four.cells))].filter(index => !board[index].special);
    const position = moved.find(index => eligible.includes(index)) ?? eligible.sort((a, b) => a - b)[0];
    if (position !== undefined) created.set(position, { color: board[position].color, special });
  }
  const triggered = new Set();
  // Set 保持添加顺序，特效扫到的其他风铃也会在本波继续触发。
  for (const index of cleared) {
    if (!board[index].special) continue;
    triggered.add(index);
    const other = pair?.find(cell => cell !== index);
    for (const target of specialTargets(board, index, board[other]?.color)) cleared.add(target);
  }
  for (const index of created.keys()) cleared.delete(index);
  return { cleared, created, triggered };
}

function drop(board, random) {
  const offsets = {};
  for (let x = 0; x < SIZE; x += 1) {
    let write = SIZE - 1;
    for (let y = SIZE - 1; y >= 0; y -= 1) {
      const tile = board[y * SIZE + x];
      if (!tile) continue;
      const index = write * SIZE + x;
      board[index] = tile;
      if (write !== y) offsets[index] = write - y;
      write -= 1;
    }
    const holes = write + 1;
    for (; write >= 0; write -= 1) {
      const index = write * SIZE + x;
      board[index] = newTile(nextInt(random, colors.length));
      offsets[index] = holes;
    }
  }
  return offsets;
}

export function goalProgress(run, goal) {
  return goal.type === 'collect' ? run.stats.collect[goal.color] : run.stats[goal.type];
}

export function totalScore(run) {
  return run.bank + (run.phase === 'playing' ? Math.min(700, run.raw) : 0);
}

export function payoutFor(score) {
  if (score <= 1000) return 0;
  if (score < 4800) return Math.floor((score - 1000) * 50 / 3800);
  if (score < 6500) return 50 + Math.floor((score - 4800) * 50 / 1700);
  return Math.min(200, 100 + Math.floor((score - 6500) * 100 / 2000));
}

export function applyMove(run, move, onFrame = () => {}) {
  if (!Array.isArray(move)) return false;
  if (run.phase === 'between' && move.length === 1) {
    const [choice] = move;
    if (!Number.isInteger(choice) || !stageOptions(run)[choice]) return false;
    beginStage(run, choice);
    return true;
  }
  if (run.phase !== 'playing' || move.length !== 2) return false;
  const [a, b] = move;
  if (!adjacent(a, b)) return false;
  const board = run.board;
  const pair = board[a].special && board[b].special ? [b, a] : null;
  if (!pair && board[a].color === board[b].color) return false;
  swap(board, a, b);
  let runs = findRuns(board);
  if (!runs.length && !pair) {
    swap(board, a, b);
    return false;
  }
  run.steps -= 1;
  for (let wave = 1; wave <= 20 && (runs.length || (wave === 1 && pair)); wave += 1) {
    const { cleared, created, triggered } = clearWave(board, runs, wave === 1 ? [b, a] : [], wave === 1 ? pair : null);
    run.stats.tiles += cleared.size;
    run.stats.specials += triggered.size;
    run.stats.cascades += Number(wave > 1);
    run.stats.leaves += run.leaves.filter(index => cleared.has(index)).length;
    run.raw += cleared.size * 10 * Math.min(3, wave);
    onFrame({ board, leaves: run.leaves, cleared, wave });
    run.leaves = run.leaves.filter(index => !cleared.has(index));
    for (const index of cleared) {
      run.stats.collect[board[index].color] += 1;
      board[index] = null;
    }
    for (const [index, tile] of created) board[index] = tile;
    const offsets = drop(board, run.random);
    onFrame({ board, leaves: run.leaves, offsets, wave });
    runs = findRuns(board);
  }
  const clear = run.goals.every(goal => goalProgress(run, goal) >= goal.target);
  if (clear) {
    run.bank += Math.min(700, run.raw + run.steps * 20) + 300 + run.choice * 250;
    run.cleared += 1;
    run.phase = run.cleared === STAGE_COUNT ? 'won' : 'between';
    if (run.phase === 'between') run.stage += 1;
  } else if (run.steps === 0) {
    run.bank += Math.min(700, run.raw);
    run.phase = 'lost';
  } else {
    // 连锁达到上限时重新整理棋盘，复盘耗时保持有界。
    const next = ensurePlayable(board, run.random);
    if (next !== board) {
      run.board = next;
      onFrame({ board: next, leaves: run.leaves, shuffled: true });
    }
  }
  return true;
}

export function replayRun(seed, moves) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Array.isArray(moves) || moves.length > MAX_MOVES) return null;
  const run = createRun(seed);
  for (const move of moves) {
    if (!applyMove(run, move)) return null;
  }
  return run;
}
