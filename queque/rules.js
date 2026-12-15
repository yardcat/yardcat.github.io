// 牌列从下往上存。一次出牌先算完所有连锁，再把每一拍交给画面播放。
const QuequeRules = (() => {
  'use strict';

  const columns = 7;
  const rows = 6;
  const names = ['', '一筒', '二条', '三万', '四筒', '五条', '六万', '七筒', '八条', '九万', '红中', '发财', '金雀'];
  const top = names.length - 1;
  const feathers = 6;
  const floor = peak => Math.max(1, peak - 4);
  const key = ({ x, y }) => x * rows + y;
  const copyBoard = board => board.map(column => column.slice());
  const copy = state => ({ ...state, board: copyBoard(state.board), hand: state.hand.slice() });

  function deal() {
    return {
      // 中间两列的三对牌共用一个落点，第一手就可以学会接力。
      board: [[3, 1, 4], [1, 3], [4, 2, 1], [3, 2, 1], [3, 5], [2, 1, 3, 4], [2, 1]],
      hand: [1, 4, 3],
      peak: 5,
      score: 0,
      energy: 0,
      moves: 0,
      longest: 0,
      seed: Math.floor(Math.random() * 4294967296),
    };
  }

  function valid(state) {
    const rank = n => Number.isInteger(n) && n >= floor(state.peak) && n <= state.peak;
    return state && Number.isInteger(state.peak) && state.peak >= 5 && state.peak <= top &&
      ['score', 'energy', 'moves', 'longest', 'seed'].every(k => Number.isSafeInteger(state[k]) && state[k] >= 0) &&
      state.energy <= feathers && Array.isArray(state.hand) && state.hand.length === 3 && state.hand.every(rank) &&
      Array.isArray(state.board) && state.board.length === columns &&
      state.board.every(column => Array.isArray(column) && column.length <= rows && column.every(rank));
  }

  function cells(board) {
    return board.flatMap((col, x) => col.map((rank, y) => ({ x, y, rank })));
  }

  function cluster(board, origin, visited = new Set()) {
    const found = [origin];
    visited.add(key(origin));
    for (const { x, y } of found) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { x: x + dx, y: y + dy, rank: origin.rank };
        if (board[next.x]?.[next.y] !== origin.rank || visited.has(key(next))) continue;
        found.push(next);
        visited.add(key(next));
      }
    }
    return found;
  }

  function preview(board, x, rank) {
    const y = board[x].length;
    if (y === rows) return [];
    // 起点是还没放下的手牌，无需真的写入牌桌。
    return cluster(board, { x, y, rank });
  }

  function fly(board, x, y) {
    const rank = board[x]?.[y];
    if (!rank) return [];
    const distance = tile => Math.abs(tile.x - x) + Math.abs(tile.y - y);
    return cells(board).filter(tile => tile.rank === rank)
      .sort((a, b) => distance(a) - distance(b)).slice(0, 3);
  }

  function flyable(board) {
    const counts = Array(top + 1).fill(0);
    for (const tile of cells(board)) counts[tile.rank]++;
    return new Set(names.map((_, rank) => rank).filter(rank => counts[rank] >= 3));
  }

  const full = state => state.board.every(col => col.length === rows);
  const over = state => full(state) && (state.energy < feathers || !flyable(state.board).size);

  // 把随机数也存入牌局，撤回后重走同一步会摸到同一张牌。
  function random(state) {
    state.seed = (Math.imul(1664525, state.seed) + 1013904223) >>> 0;
    return state.seed / 4294967296;
  }

  function draw(state) {
    const low = floor(state.peak);
    const pool = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3].map(i => i + low);
    // 定期给一张能帮上忙的牌，保留两张预告让玩家安排落点。
    if (state.moves % 4 === 0) {
      const ready = pool.filter(rank => state.board.some((col, x) =>
        col.length < rows && preview(state.board, x, rank).length >= 3));
      if (ready.length) return ready[Math.floor(random(state) * ready.length)];
    }
    return pool[Math.floor(random(state) * pool.length)];
  }

  function matches(board, priority) {
    const groups = [];
    const seen = new Set();
    // 优先留下刚合出的牌，其次是刚落下的牌。同步结算，避免一处坠落拆散另一处三连。
    for (const tile of [...priority, ...cells(board)]) {
      if (seen.has(key(tile))) continue;
      const group = cluster(board, tile, seen);
      if (group.length >= 3) groups.push(group);
    }
    return groups;
  }

  function merge(state, groups, chain, flying) {
    const removed = new Set();
    const born = new Map();
    const sets = groups.map(group => {
      const anchor = group[0];
      const rank = anchor.rank;
      const result = rank === top ? 0 : rank + 1;
      const gain = 10 * rank * rank * chain * (group.length - 2);
      state.score += gain;
      state.peak = Math.max(state.peak, result);
      if (!flying) state.energy = Math.min(feathers, state.energy + chain + group.length - 3);
      if (!result) state.energy = feathers;
      const set = { group, anchor, result, gain };
      for (const tile of group) removed.add(key(tile));
      if (result) born.set(key(anchor), set);
      return set;
    });
    state.longest = Math.max(state.longest, chain);
    const falls = [];
    const promoted = [];
    const board = state.board.map((column, x) => {
      const stack = [];
      column.forEach((rank, from) => {
        const id = key({ x, y: from });
        const set = born.get(id);
        if (removed.has(id) && !set) return;
        const tile = { x, y: stack.length, rank: set ? set.result : rank };
        stack.push(tile.rank);
        if (set) promoted.push(tile);
        if (from !== tile.y) falls.push({ ...tile, from });
      });
      return stack;
    });
    state.board = board;
    return {
      kind: 'merge', sets, chain, flying, board, falls, promoted,
      energy: state.energy, score: state.score,
    };
  }

  function play(current, action) {
    const state = copy(current);
    const { x, y } = action;
    const events = [];
    let groups;
    const flying = action.kind === 'fly';
    if (flying) {
      const trio = fly(state.board, x, y);
      if (state.energy < feathers || trio.length < 3) return null;
      groups = [trio];
      state.energy = 0;
    } else {
      const column = state.board[x];
      if (!column || column.length >= rows) return null;
      const rank = state.hand.shift();
      const landed = { x, y: column.length, rank };
      column.push(rank);
      events.push({ kind: 'drop', ...landed, board: state.board });
      groups = matches(state.board, [landed]);
    }
    state.moves++;
    let chain = 0;
    while (groups.length) {
      const low = floor(state.peak);
      chain++;
      const wave = merge(state, groups, chain, flying && chain === 1);
      events.push(wave);
      const next = floor(state.peak);
      if (next > low) {
        // 每破一阶，桌面和手牌一起抬高下限，旧牌不会变成再也摸不到的孤张。
        const raised = cells(state.board).filter(tile => tile.rank < next);
        state.board = state.board.map(col => col.map(rank => Math.max(next, rank)));
        state.hand = state.hand.map(rank => Math.max(next, rank));
        events.push({ kind: 'rise', raised, board: state.board, peak: state.peak });
      }
      const priority = [...wave.promoted, ...wave.falls].map(({ x, y }) => ({ x, y, rank: state.board[x][y] }));
      groups = matches(state.board, priority);
    }
    if (!flying) state.hand.push(draw(state));
    return { state, events, chain };
  }

  return {
    columns, rows, names, top, feathers, floor, key, deal, valid, cells, preview,
    fly, flyable, full, over, play,
  };
})();
