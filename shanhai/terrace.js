import { COLS, ROWS, DEPLOY, SIZE, stats } from './rules.mjs?v=1.2.0';
import { col, row, distance } from './battle.mjs?v=1.2.0';

// 棋盘四边留出石沿，左下避开碑座最宽处，近边收在前排石柱顶端以上。
// 格线、触摸边界和脚下落点共用这组透视坐标。
export const WIDTH = 1774;
export const HEIGHT = 887;
const far = { left: 278, width: 1204, y: 209 };
const near = { left: 210, width: 1408, y: 637 };
const spread = near.width / far.width;
const mix = (a, b, t) => a + (b - a) * t;

export function project(column, lane) {
  const t = lane / ROWS;
  const depth = t / (spread + (1 - spread) * t);
  const width = mix(far.width, near.width, depth);
  const x = mix(far.left, near.left, depth) + column * width / COLS;
  return { x, y: mix(far.y, near.y, depth), scale: width / ((far.width + near.width) * .5) };
}

export function anchor(p) {
  return project(col(p) + .5, row(p) + .79);
}

function corners(p, pad = 0) {
  const x = col(p);
  const y = row(p);
  return [
    project(x + pad, y + pad), project(x + 1 - pad, y + pad),
    project(x + 1 - pad, y + 1 - pad), project(x + pad, y + 1 - pad),
  ];
}

function polygon(points) {
  const path = new Path2D();
  points.forEach(({ x, y }, i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
  path.closePath();
  return path;
}

export const floorPath = polygon([
  project(0, 0), project(COLS, 0), project(COLS, ROWS), project(0, ROWS),
]);
export const cells = Array.from({ length: SIZE }, (_, p) => polygon(corners(p, .022)));

// 裁剪真实按钮的触摸区域，斜边附近仍只有一个落点，旋转屏幕后也不必重新换算指针。
export function fitTile(tile, p) {
  const points = corners(p);
  const left = Math.min(points[0].x, points[3].x);
  const width = Math.max(points[1].x, points[2].x) - left;
  const top = points[0].y;
  const height = points[3].y - top;
  const percent = n => (n * 100) + '%';
  const boundary = points.map(({ x, y }) =>
    percent((x - left) / width) + ' ' + percent((y - top) / height)).join(',');
  Object.assign(tile.style, {
    left: percent(left / WIDTH), top: percent(top / HEIGHT),
    width: percent(width / WIDTH), height: percent(height / HEIGHT),
    clipPath: 'polygon(' + boundary + ')',
  });
}

function lattice(g) {
  const lines = new Path2D();
  function join(a, b) {
    lines.moveTo(a.x, a.y);
    lines.lineTo(b.x, b.y);
  }
  for (let x = 0; x <= COLS; x++) join(project(x, 0), project(x, ROWS));
  for (let y = 0; y <= ROWS; y++) join(project(0, y), project(COLS, y));
  // 暗槽、铜线和向阳边分开绘制，使镶嵌处与石台上的光向一致。
  g.lineWidth = 4.7;
  g.strokeStyle = '#29354095';
  g.stroke(lines);
  g.lineWidth = 2.3;
  g.strokeStyle = '#bd975d';
  g.stroke(lines);
  g.save();
  g.translate(.7, -.9);
  g.lineWidth = 1.3;
  g.strokeStyle = '#ffecb0da';
  g.stroke(lines);
  g.restore();

  const corner = new Path2D('M 3 19 L 3 3 L 25 3 M 4 15 Q 12 16 11 9 Q 19 10 19 4 M 7 7 L 7 10 L 10 7 Z');
  for (let x = 0; x <= COLS; x++) {
    for (let y = 0; y <= ROWS; y++) {
      const point = project(x, y);
      g.save();
      g.translate(point.x, point.y);
      g.scale(point.scale, point.scale * .78);
      g.transform(1, 0, (x / COLS - .4) * .47, 1, 0, 0);
      g.lineWidth = 1.8;
      g.strokeStyle = '#fbe0a3d6';
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          g.save();
          g.scale(sx, sy);
          g.stroke(corner);
          g.restore();
        }
      }
      g.rotate(Math.PI / 4);
      g.fillStyle = '#f2d29a';
      g.fillRect(-4, -4, 8, 8);
      g.fillStyle = '#916637';
      g.fillRect(-2, -2, 4, 4);
      g.restore();
    }
  }
}

// 静态棋盘独立铺在角色下方，只在调整阵型、切换英雄或改变视口时重绘。
export function createTerrace(canvas) {
  const g = canvas.getContext('2d');
  let stamp;
  function resize(width, height) {
    canvas.width = width;
    canvas.height = height;
    g.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0);
    stamp = null;
  }
  function paint(run) {
    const h = run.crew[run.pick];
    const setup = run.phase === 'setup';
    const reach = setup ? stats(run, h).reach : 0;
    const key = setup ? h.p + '/' + reach : 'battle';
    if (key === stamp) return;
    stamp = key;
    g.clearRect(0, 0, WIDTH, HEIGHT);
    g.save();
    g.clip(floorPath);
    for (let p = 0; p < SIZE; p++) {
      g.fillStyle = (row(p) + col(p)) % 2 ? '#fff3d410' : '#1532380c';
      g.fill(cells[p]);
      if (!setup) continue;
      if (col(p) < DEPLOY) {
        g.fillStyle = '#48dbbd1c';
        g.fill(cells[p]);
        const center = project(col(p) + .5, row(p) + .5);
        g.save();
        g.translate(center.x, center.y);
        g.scale(1, .7);
        g.rotate(Math.PI / 4);
        g.fillStyle = '#c5fff0a3';
        g.fillRect(-5, -5, 10, 10);
        g.restore();
      }
      if (distance(h.p, p) <= reach) {
        g.fillStyle = '#ffe19324';
        g.fill(cells[p]);
      }
    }
    lattice(g);
    if (setup) {
      const a = project(DEPLOY, 0);
      const b = project(DEPLOY, ROWS);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.strokeStyle = '#bbffeacf';
      g.lineWidth = 2.6;
      g.shadowColor = '#217862';
      g.shadowBlur = 6;
      g.stroke();
      g.shadowColor = '#ffaf15';
      g.shadowBlur = 10;
      g.strokeStyle = '#fff3b0';
      g.lineWidth = 3;
      g.stroke(cells[h.p]);
    }
    g.restore();
  }
  return { paint, resize };
}
