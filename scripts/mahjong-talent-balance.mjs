import assert from 'node:assert/strict';
import { MIN_EDITED_WALL, createRun, moveRun, publicRun, scoringContext } from '../tree/mahjong-engine.mjs';
import {
  CURRENT_RULES, ECONOMY_RULES, HAND_LIMIT, JOKERS, MAX_JOKERS, PLANET_COST, PLAYS_PER_ROUND,
  RANDOM_ENHANCEMENT_RULES, TALENTS, TAROTS,
  bestMeldInHand, blindsFor, hasDeckRules, hasDrawChoice, hasRandomEnhancement, isSingleSuit, iterateListeningOptions,
  planetIdFor, rewardFor, tileRank, tileSuit, waitingTiles,
} from '../tree/mahjong-rules.mjs';

const SEED_COUNT = 500;
const ROUND_COUNT = blindsFor(CURRENT_RULES).length;
const JOKER_PRIORITY = ['grandmaster', 'silk', 'ginkgo', 'double', 'terminal', 'chainMaster', 'clay', 'lamp'];
const ROUTES = [
  { name: '对子留牌', direction: 'pairs', jokers: ['holdTerminal', 'double', 'hoarder'], tarot: 'bamboo', accepts: meld => meld.family === '对子' },
  { name: '连势成长', direction: 'runs', jokers: ['tea', 'chainMaster', 'bloom', 'scrap'], accepts: meld => meld.chain || ['triple', 'quad'].includes(meld.id) },
  { name: '绝门清一色', direction: 'runs', jokers: ['cutSuit', 'silk', 'ginkgo'], tarot: 'banish', accepts: (_, tiles) => isSingleSuit(tiles) },
  { name: '将牌重触发', direction: 'pairs', jokers: ['replay258', 'treasure258', 'shiny'], tarot: 'crimson',
    accepts: (_, tiles) => tiles.every(tile => [2, 5, 8].includes(tileRank(tile.kind))) },
  { name: '简式胡留听', direction: 'hu', jokers: ['wildcard', 'smallHu', 'lamp'], drawsForHu: true, accepts: meld => meld.family === '川麻胡牌' },
];

function drawForHu(run, act, gap) {
  const game = publicRun(run);
  if (run.hand.length < 7 || !run.deck.length) return false;
  const context = scoringContext(run);
  if (context.huBlocked) return false;
  if (hasDrawChoice(run.rulesVersion) && run.discards) {
    let option;
    for (const entry of iterateListeningOptions(run.hand, game.remaining, context, game.remainingEnhanced, { lengths: [7] })) {
      if (entry && entry.hits >= 3 && entry.matches.some(match => match.meld.score >= gap * 0.6)) {
        option = entry;
        break;
      }
    }
    if (!option) return false;
    act('peek-draw');
    const drawn = run.pendingDraw;
    const hand = [...run.hand, drawn];
    const hu = bestMeldInHand(hand, scoringContext(run), {
      huOnly: true, accepts: (_, tiles) => tiles.some(tile => tile.id === drawn.id),
    });
    if (hu) act('play', { ids: hu.tiles.map(tile => tile.id) });
    else {
      const kept = new Set(option.tiles.map(tile => tile.id));
      const discard = run.hand.find(tile => !kept.has(tile.id)) ?? drawn;
      act('finish-draw', { ids: [discard.id] });
    }
    return true;
  }
  if (run.hand.length >= HAND_LIMIT || run.gold < game.nextDrawCost) return false;
  const selected = [];
  function findWait(start) {
    if (selected.length === 7) {
      const waiting = waitingTiles(selected, game.remaining, { ...context, gold: run.gold - game.nextDrawCost },
        game.remainingEnhanced, { paid: game.nextDrawCost > 0 });
      return waiting.hits >= 3 && waiting.matches.some(match => match.meld.score >= gap);
    }
    for (let index = start; index <= run.hand.length - (7 - selected.length); index += 1) {
      selected.push(run.hand[index]);
      const found = findWait(index + 1);
      selected.pop();
      if (found) return found;
    }
    return false;
  }
  if (!findWait(0)) return false;
  act('draw');
  return true;
}

function buyRouteTarot(run, act, id) {
  if (!id || !run.shop.tarots.includes(id) || run.gold < TAROTS[id].cost - (run.talentTarotsLeft > 0 ? 2 : 0)) return;
  if (id === 'fortune' || !hasDeckRules(run.rulesVersion)) {
    act('buy-tarot', { item: id });
    return;
  }
  const { deckTiles } = publicRun(run);
  if (hasRandomEnhancement(run.rulesVersion) && !hasDrawChoice(run.rulesVersion) && TAROTS[id].enhance) {
    if (deckTiles.some(tile => tile.enhance !== TAROTS[id].enhance)) act('buy-tarot', { item: id });
    return;
  }
  if (id === 'banish') {
    if (deckTiles.length - 6 < MIN_EDITED_WALL) return;
    const counts = [0, 0, 0];
    for (const tile of deckTiles) counts[tileSuit(tile.kind)] += 1;
    const keep = counts.indexOf(Math.max(...counts));
    const suit = counts.findIndex((count, index) => index !== keep && count >= 6);
    if (suit >= 0) act('edit-tarot', { ids: [id, suit] });
    return;
  }
  const candidates = hasDrawChoice(run.rulesVersion) ? run.shop.enhanceKinds[TAROTS[id].enhance] : run.shop.editKinds;
  const kinds = candidates.filter(kind => deckTiles.some(tile => tile.kind === kind && tile.enhance !== TAROTS[id].enhance));
  const target = kinds.find(kind => id === 'bamboo' ? [1, 9].includes(tileRank(kind)) : [2, 5, 8].includes(tileRank(kind)))
    ?? kinds[0];
  if (target != null) act('edit-tarot', { ids: [id, target] });
}

function playSeed(seed, rulesVersion, talentLevels, samples, route, experimentalOpeningSize) {
  const run = createRun(String(seed), { seed, rulesVersion, talentLevels, experimentalOpeningSize });
  const act = (action, details) => {
    const result = moveRun(run, { action, ...details });
    assert.equal(result.error, undefined, `种子 ${seed} 第 ${run.round + 1} 关 ${action}`);
    const round = samples[run.round];
    if (action === 'edit-tarot' || (action === 'buy-tarot' && hasRandomEnhancement(rulesVersion)
      && TAROTS[details.item].enhance)) round.edits += 1;
    if (action === 'discard' || action === 'peek-draw') round.discards += 1;
    if (action === 'draw' || action === 'peek-draw') round.draws += 1;
    if (action === 'play') {
      const family = run.lastPlay.family;
      round.families[family] = (round.families[family] ?? 0) + 1;
      if (family === '川麻胡牌') {
        round.huSizes[details.ids.length] = (round.huSizes[details.ids.length] ?? 0) + 1;
        if (run.lastPlay.selfDrawBonus !== undefined) round.selfDraws += 1;
      }
    }
    return result;
  };
  const blinds = blindsFor(rulesVersion);
  for (const [index, round] of samples.entries()) {
    round.reached += 1;
    if (run.openingStep === 'exchange') {
      act('skip-exchange');
      const counts = [0, 0, 0];
      for (const tile of run.hand) counts[tileSuit(tile.kind)] += 1;
      act('choose-suit', { item: counts.indexOf(Math.min(...counts)) });
    }

    while (run.roundPoints < blinds[index].target && run.plays) {
      if (run.hand.length < HAND_LIMIT && run.deck.length && publicRun(run).nextDrawCost === 0) act('draw');
      const context = scoringContext(run);
      const gap = blinds[index].target - run.roundPoints;
      let suggestion = bestMeldInHand(run.hand, context);
      if (route && (suggestion?.meld.score ?? 0) < gap) {
        if (route.drawsForHu && drawForHu(run, act, gap)) continue;
        const preferred = bestMeldInHand(run.hand, context, { accepts: route.accepts });
        if (preferred && preferred.meld.score >= (suggestion?.meld.score ?? 0) * 0.55) suggestion = preferred;
      }
      if (suggestion) {
        act('play', { ids: suggestion.tiles.map(tile => tile.id) });
      } else if (run.discards && run.deck.length) {
        const counts = new Map();
        for (const tile of run.hand) counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
        const ids = run.hand.filter(tile => counts.get(tile.kind) === 1).slice(0, 3).map(tile => tile.id);
        if (!ids.length) return;
        act('discard', { ids });
      } else if (run.hand.length < HAND_LIMIT && run.deck.length && run.gold >= publicRun(run).nextDrawCost) {
        act('draw');
      } else {
        return;
      }
    }

    if (run.cleared <= run.round) return;
    round.hands.push(PLAYS_PER_ROUND - run.plays);
    if (run.cleared === ROUND_COUNT) {
      round.payouts.push(rewardFor(run));
      return;
    }
    if (route?.direction && hasDrawChoice(rulesVersion) && run.cleared === 1) {
      act('choose-route', { item: route.direction });
    }
    const priorities = route ? [...route.jokers, ...JOKER_PRIORITY] : JOKER_PRIORITY;
    const pickJoker = () => priorities.find(id => run.shop.jokers.includes(id) && run.gold >= JOKERS[id].cost);
    if (run.jokers.length < MAX_JOKERS && run.talentRerollsLeft > 0 && !pickJoker()) act('reroll');
    const joker = pickJoker();
    if (joker && run.jokers.length < MAX_JOKERS) act('buy-joker', { item: joker });
    const played = run.roundMelds.map(id => planetIdFor(id, rulesVersion));
    const planet = run.shop.planets.find(id => played.includes(id));
    if (planet && run.gold >= PLANET_COST) act('buy-planet', { item: planet });
    if (route) buyRouteTarot(run, act, route.tarot);
    if (run.talentTarotsLeft > 0) buyRouteTarot(run, act,
      ['fortune', 'emerald', 'crimson', 'gild'].find(id => run.shop.tarots.includes(id)));
    act('next-round');
  }
}

function compare(rulesVersion, talentLevels, route, experimentalOpeningSize = 11) {
  const samples = Array.from({ length: ROUND_COUNT }, () => ({
    reached: 0, hands: [], payouts: [], edits: 0, discards: 0, draws: 0, families: {}, huSizes: {}, selfDraws: 0,
  }));
  for (let seed = 1; seed <= SEED_COUNT; seed += 1) playSeed(seed, rulesVersion, talentLevels, samples, route, experimentalOpeningSize);
  return samples.map(({ reached, hands, payouts, edits, discards, draws, families, huSizes, selfDraws }) => {
    hands.sort((a, b) => a - b);
    const middle = Math.floor(hands.length / 2);
    const median = hands.length ? (hands[middle] + hands[Math.floor((hands.length - 1) / 2)]) / 2 : null;
    return {
      reached, cleared: hands.length, median,
      oneHandPercent: reached ? Number((hands.filter(value => value === 1).length * 100 / reached).toFixed(1)) : null,
      payouts, edits, discards, draws, families, huSizes, selfDraws,
    };
  });
}

const noTalents = { draw: 0, discard: 0, hu: 0 };
const maxTalents = { draw: 3, discard: 3, hu: 3 };
const baseline = compare(CURRENT_RULES, noTalents);
const upgraded = compare(CURRENT_RULES, maxTalents);
const previousBaseline = compare(ECONOMY_RULES, noTalents);
const previousUpgraded = compare(ECONOMY_RULES, maxTalents);
assert.deepEqual(baseline.slice(0, 2), upgraded.slice(0, 2), '原三项天赋从第三关起生效');
console.log(`${SEED_COUNT} 个相同种子，普通路线，先用免费加摸，再打当前最高分的牌。`);
const allUpgraded = compare(CURRENT_RULES, Object.fromEntries(Object.keys(TALENTS).map(id => [id, 3])));
for (const [name, previous, current] of [
  ['零阶', previousBaseline, baseline], ['原三项满阶', previousUpgraded, upgraded], ['新版全部满阶', null, allUpgraded],
]) {
  console.log(`${name}天赋`);
  console.table(current.map((round, index) => ({
    关: index + 1,
    ...(previous && { 旧规到达: previous[index].reached, 旧规过关: previous[index].cleared,
      旧规过关中位手数: previous[index].median, 旧规一手过关百分比: previous[index].oneHandPercent }),
    新规到达: round.reached, 新规过关: round.cleared,
    新规过关中位手数: round.median, 新规一手过关百分比: round.oneHandPercent,
  })));
  const payouts = current.at(-1).payouts.sort((a, b) => a - b);
  if (payouts.length) {
    const percentile = fraction => payouts[Math.floor((payouts.length - 1) * fraction)];
    console.log('通关沙币返还', { 样本: payouts.length, 中位数: percentile(0.5), 九十分位: percentile(0.9), 最高: payouts.at(-1) });
  }
}
const routeResults = [{ name: '即时最高分', rounds: baseline }, ...ROUTES.map(route =>
  ({ name: route.name, rounds: compare(CURRENT_RULES, noTalents, route) }))];
console.table(routeResults.map(({ name, rounds }) => ({
  路线: name, 第三关过关: rounds[2].cleared, 第五关过关: rounds[4].cleared,
  八关通关: rounds.at(-1).cleared, 八关通关率: rounds.at(-1).cleared / SEED_COUNT,
  改牌次数: rounds.reduce((sum, round) => sum + round.edits, 0),
  换牌次数: rounds.reduce((sum, round) => sum + round.discards, 0),
  加摸次数: rounds.reduce((sum, round) => sum + round.draws, 0),
  胡牌次数: rounds.reduce((sum, round) => sum + (round.families['川麻胡牌'] ?? 0), 0),
  整胡次数: rounds.reduce((sum, round) => sum + (round.huSizes[14] ?? 0), 0),
  自摸次数: rounds.reduce((sum, round) => sum + round.selfDraws, 0),
})));
const previousRules = compare(RANDOM_ENHANCEMENT_RULES, noTalents);
console.log('相同种子对照规则 11 与当前规则，均采用即时最高分');
console.table(baseline.map((round, index) => ({
  关: index + 1, 旧规到达: previousRules[index].reached, 旧规过关: previousRules[index].cleared,
  旧规一手过关百分比: previousRules[index].oneHandPercent, 新规到达: round.reached,
  新规过关: round.cleared, 新规一手过关百分比: round.oneHandPercent,
})));
const thirteen = compare(CURRENT_RULES, noTalents, null, 13);
const thirteenHu = compare(CURRENT_RULES, noTalents, ROUTES.find(route => route.drawsForHu), 13);
const elevenHu = routeResults.find(result => result.name === '简式胡留听').rounds;
console.log('相同种子对照每关 11 张与 13 张起手，出牌后均补回 11 张；另列即时最高分与留听策略');
for (const [name, eleven, thirteenRounds] of [['即时最高分', baseline, thirteen], ['简式胡留听', elevenHu, thirteenHu]]) {
  console.log(name);
  console.table(eleven.map((round, index) => ({
    关: index + 1, 十一张到达: round.reached, 十一张过关: round.cleared,
    十一张过关中位手数: round.median, 十一张一手过关百分比: round.oneHandPercent,
    十一张胡牌: round.families['川麻胡牌'] ?? 0, 十一张整胡: round.huSizes[14] ?? 0,
    十三张到达: thirteenRounds[index].reached, 十三张过关: thirteenRounds[index].cleared,
    十三张过关中位手数: thirteenRounds[index].median, 十三张一手过关百分比: thirteenRounds[index].oneHandPercent,
    十三张胡牌: thirteenRounds[index].families['川麻胡牌'] ?? 0, 十三张整胡: thirteenRounds[index].huSizes[14] ?? 0,
  })));
}
