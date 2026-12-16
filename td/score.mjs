// 分数随本地结算一并保存，断网补交时仍沿用对局结束时的结果。
export function points({ cleared, minutes, stopped, heroes }) {
  return cleared * 10000 + minutes * 300 + stopped * 12 + heroes * 100;
}
