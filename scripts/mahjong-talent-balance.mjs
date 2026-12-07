import assert from 'node:assert/strict';
import { createRun, moveRun, publicRun, scoringContext } from '../tree/mahjong-engine.mjs';
import {
  CURRENT_RULES, HAND_LIMIT, JOKERS, MAX_JOKERS, PLANET_COST, PLAYS_PER_ROUND, TALENT_RULES,
  bestMeldInHand, blindsFor, tileSuit,
} from '../tree/mahjong-rules.mjs';

const SEED_COUNT = 500;
const ROUND_COUNT = blindsFor(CURRENT_RULES).length;
const JOKER_PRIORITY = ['grandmaster', 'silk', 'ginkgo', 'double', 'terminal', 'chainMaster', 'clay', 'lamp'];

function playSeed(seed, rulesVersion, talentLevels, samples) {
  const run = createRun(String(seed), { seed, rulesVersion, talentLevels });
  const act = (action, details) => {
    const result = moveRun(run, { action, ...details });
    assert.equal(result.error, undefined, `种子 ${seed} 第 ${run.round + 1} 关 ${action}`);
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
      const suggestion = bestMeldInHand(run.hand, scoringContext(run));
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
    if (run.cleared === ROUND_COUNT) return;
    const joker = JOKER_PRIORITY.find(id => run.shop.jokers.includes(id) && run.gold >= JOKERS[id].cost);
    if (joker && run.jokers.length < MAX_JOKERS) act('buy-joker', { item: joker });
    const planet = run.shop.planets.find(id => run.roundMelds.includes(id));
    if (planet && run.gold >= PLANET_COST) act('buy-planet', { item: planet });
    act('next-round');
  }
}

function compare(rulesVersion, talentLevels) {
  const samples = Array.from({ length: ROUND_COUNT }, () => ({ reached: 0, hands: [] }));
  for (let seed = 1; seed <= SEED_COUNT; seed += 1) playSeed(seed, rulesVersion, talentLevels, samples);
  return samples.map(({ reached, hands }) => {
    hands.sort((a, b) => a - b);
    const middle = Math.floor(hands.length / 2);
    const median = hands.length ? (hands[middle] + hands[Math.floor((hands.length - 1) / 2)]) / 2 : null;
    return {
      reached, cleared: hands.length, median,
      oneHandPercent: reached ? Number((hands.filter(value => value === 1).length * 100 / reached).toFixed(1)) : null,
    };
  });
}

const noTalents = { draw: 0, discard: 0, hu: 0 };
const maxTalents = { draw: 3, discard: 3, hu: 3 };
const baseline = compare(CURRENT_RULES, noTalents);
const upgraded = compare(CURRENT_RULES, maxTalents);
const previousBaseline = compare(TALENT_RULES, noTalents);
const previousUpgraded = compare(TALENT_RULES, maxTalents);
for (const samples of [upgraded, previousBaseline, previousUpgraded]) {
  assert.deepEqual(baseline.slice(0, 2), samples.slice(0, 2), '前两关应完全一致');
}
console.log(`${SEED_COUNT} 个相同种子，普通路线，先用免费加摸，再打当前最高分的牌。`);
for (const [name, previous, current] of [['零阶', previousBaseline, baseline], ['满阶', previousUpgraded, upgraded]]) {
  console.log(`${name}天赋`);
  console.table(current.map((round, index) => ({
    关: index + 1,
    旧规到达: previous[index].reached, 旧规过关: previous[index].cleared,
    旧规过关中位手数: previous[index].median, 旧规一手过关百分比: previous[index].oneHandPercent,
    新规到达: round.reached, 新规过关: round.cleared,
    新规过关中位手数: round.median, 新规一手过关百分比: round.oneHandPercent,
  })));
}
