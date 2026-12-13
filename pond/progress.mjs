import { applyCare as care, pondState as garden } from './rules.mjs?v=2.0.0';
import { applyFishery, fisheryState } from './fishery.mjs?v=1.0.0';

// 共用一份版本号，使照料和鱼市交易都能保留另一边的进度。
export function pondState(raw) {
  return { ...garden(raw), fishery: fisheryState(raw?.fishery) };
}

export function applyCare(state, command) {
  return command.action === 'fishery' ? applyFishery(state.fishery, command) : care(state, command);
}
