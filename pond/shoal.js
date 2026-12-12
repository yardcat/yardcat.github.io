import { KOI } from './rules.mjs?v=2.0.0';

// 以画稿的 1254 像素为单位。x 向右，y 为水深，z 朝向近角。
// 斜投影后，水面的近角为 (627, 811)，透明侧壁从这里向两边展开。
export const SIDE = 1254;
export const tilt = .332;
export const rise = Math.sqrt(1 - tilt * tilt);
export const projectY = (y, z) => 610 + rise * y + tilt * z;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function feedingPoint(sx, sy) {
  // 两个斜边的点击也可以投喂，鱼食落在相应一侧的水面上。
  const x = clamp(sx - 627, -218, 328);
  const z = clamp((sy - 610) / tilt, -40, Math.min(330, 502 - Math.abs(x)));
  return { x, z, sx: 627 + x, sy: projectY(0, z) };
}

export function createShoal() {
  const fish = [];
  let meal;

  function grow(points, feeds) {
    while (fish.length && fish[fish.length - 1].type.unlock > points) fish.pop();
    KOI.forEach((type, id) => {
      if (type.unlock > points) return;
      if (!fish[id]) fish.push({ id, type, beat: 3.4 * id });
      fish[id].length = type.length * (1 + .008 * Math.min(feeds, 18));
    });
  }

  function swim(time, dt) {
    for (const f of fish) {
      const { id, type, length } = f;
      const [cx, cy, cz, rx, rz, initial, dir] = type.path;
      const speed = dir * (35 + id * 1.3) / rx;
      const a = initial + speed * time + .09 * Math.sin(.6 * time + id);
      let x = cx + rx * Math.cos(a);
      let y = cy + 17 * Math.sin(2 * a + id);
      let z = cz + rz * Math.sin(a);
      let heading = Math.atan2(dir * rz * Math.cos(a), -dir * rx * Math.sin(a));
      let pitch = .08 * Math.cos(2 * a + id) * dir;
      let rush = 0;
      if (meal) {
        // 鱼头围住食物，鱼尾朝外。不同到达时间和水深让它们不挤在一个点上。
        const elapsed = time - meal.start;
        const angle = [3.55, -.25, .85, 2, 2.75, -1.22, 1.47, 4.8][id] + .1 * Math.sin(elapsed * 2 + id);
        const radius = length * .42 + 28 + 12 * Math.sin(elapsed * 3 + id);
        const arrive = clamp(elapsed / (2.4 + id * .22), 0, 1);
        const leave = clamp((elapsed - 5.4) / 3.6, 0, 1);
        const depart = leave * leave * (3 - 2 * leave);
        rush = arrive * arrive * (3 - 2 * arrive) * (1 - depart);
        // 接连点两次水面时，第二段路线从鱼当前的位置起步。
        const start = meal.from[id] || { x, y, z };
        const stay = 1 - depart - rush;
        x = start.x * stay + (meal.x + Math.cos(angle) * radius) * rush + x * depart;
        y = start.y * stay + (55 + (id % 3) * 21 + 10 * Math.sin(3 * elapsed + id)) * rush + y * depart;
        z = start.z * stay + (meal.z + Math.sin(angle) * radius) * rush + z * depart;
        pitch -= (.18 + .04 * Math.cos(elapsed * 4)) * rush;
        if (rush > 0) heading = angle + Math.PI;
      }
      const bound = 555 - length * .38;
      const limit = Math.max(1, (Math.abs(x) + Math.abs(z)) / bound);
      if (rush > 0 && dt > 0 && f.x !== undefined) {
        const dx = x / limit - f.x;
        const dz = z / limit - f.z;
        if (Math.hypot(dx, dz) > dt * 45) heading = Math.atan2(dz, dx);
      }
      f.x = x / limit;
      f.y = y;
      f.z = z / limit;
      f.sx = 627 + f.x;
      f.sy = projectY(y, f.z);
      f.pitch = pitch;
      // 按最短弧转向，经过 ±π 时尾巴不会突然反折。
      const delta = heading - (f.heading ?? heading);
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      f.heading = (f.heading ?? heading) + clamp(turn, -dt * 3.6, dt * 3.6);
      f.bend = clamp(turn, -.75, .75);
      f.beat += dt * (3.2 + id * .15 + rush * 3);
    }
    if (meal && time - meal.start > 9) meal = null;
  }

  return {
    fish, grow, swim,
    gather(point, time) {
      const from = fish.map(({ x, y, z }) => ({ x, y, z }));
      meal = { ...point, start: time, from };
    },
  };
}
