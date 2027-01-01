// 以画面高度为长度单位，秒为时间单位。正 y 向下，重力不随烟花半径变化。
export const GRAVITY = .145;
const LIFT_DRAG = 1.24;

// 线性空气阻力下的位移系数。初速 v、风速 u 对应的位移是 v R + u (t - R)。
export const travel = (t, k) => -Math.expm1(-k * t) / k;

// 在目标高度竖直速度恰好耗尽。反解到达顶点的时间，音效和升空烟迹共用这个值。
export function flightTime(rise) {
  const a = rise * LIFT_DRAG ** 2 / GRAVITY;
  let u = Math.sqrt(2 * a);
  for (let i = 0; i < 5; i++) {
    const speed = Math.expm1(u);
    u -= (speed - u - a) / speed;
  }
  return u / LIFT_DRAG;
}

export function liftPoint(out, age, flight, from, x, y, shore, wind) {
  const t = flight + age;
  const factor = travel(t, LIFT_DRAG) / travel(flight, LIFT_DRAG);
  const u = -age * LIFT_DRAG;
  const total = flight * LIFT_DRAG;
  out.x = from + (x - from - wind * flight) * factor + wind * t;
  out.y = y + (shore - y) * (Math.expm1(u) - u) / (Math.expm1(total) - total);
}
