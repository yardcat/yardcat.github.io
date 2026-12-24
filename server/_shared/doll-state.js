import { CLAW_RANGE, GRIP_RULES_VERSION, createRound, fillPile, planGripSlip } from '../../doll/physics.mjs';
import { PLAY_COST, dollId } from '../../tree/doll-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

export function stockMachine() {
  return { turn: 0, pile: fillPile() };
}

export function validGrab(item) {
  return typeof item?.requestId === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(item.requestId)
    && Number.isSafeInteger(item.turn) && item.turn >= 0
    && Number.isFinite(item.x) && Math.abs(item.x) <= CLAW_RANGE.x
    && Number.isFinite(item.z) && Math.abs(item.z) <= CLAW_RANGE.z;
}

// 只接受落点。库存、级别、滑落和补货均从本次版本的机柜推演，不能由浏览器指定奖品。
export function playDoll(state, item) {
  if (item.rulesVersion !== GRIP_RULES_VERSION) {
    return { code: 'doll_version', error: '机柜规则已更新，请重新打开娃娃机。' };
  }
  const machine = state.dollMachine;
  if (!machine || item.turn !== machine.turn) {
    return { code: 'stock_changed', error: '机柜已更新，请重新瞄准。' };
  }
  if (state.coins < PLAY_COST) return { code: 'insufficient', error: '沙币不足，先回小院赚些沙币吧。' };
  const game = createRound(() => {}, { pile: machine.pile });
  game.claw.x = item.x;
  game.claw.z = item.z;
  const slip = planGripSlip(game.target(), game.claw);
  game.grab(slip);
  // 一次推进到归位，给最远行程留余量。动作尚未结束时不能提交半局库存。
  game.step(8);
  if (game.phase !== 'aim') return { error: '抓爪还没有归位，请稍后再试。' };
  const won = game.prize ? dollId(game.prize) : null;
  if (won) {
    const count = state.items[won] ?? 0;
    if (count >= TREASURE_COIN_LIMIT) return { error: '宝箱里已经放不下这款玩偶了。' };
    state.items[won] = count + 1;
  }
  const result = { won, refilled: Boolean(won && machine.pile.length === 1), slip };
  state.coins -= PLAY_COST;
  const last = { requestId: item.requestId, x: item.x, z: item.z };
  state.dollMachine = { turn: machine.turn + 1, pile: game.pile, last, result };
  return result;
}
