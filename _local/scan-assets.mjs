import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'D:/web/yardcat.github.io';
const SITES = ['tree', 'feed', 'fireworks', 'design'];
const EXTS = new Set(['.webp', '.png', '.jpg', '.jpeg', '.svg', '.gif']);
const TEXT = new Set(['.js', '.mjs', '.css', '.html', '.json', '.md', '.yml', '.ts']);

// 收集所有文本内容
function walk(dir, out = [], skip = new Set(['.git', 'node_modules', '_local', '.playwright-mcp', '.workbuddy'])) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out, skip);
    else if (TEXT.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

const texts = walk(ROOT).map(p => ({ p, s: fs.readFileSync(p, 'utf8') }));

// 收集图片
const images = [];
function collect(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p);
    else if (EXTS.has(path.extname(e.name).toLowerCase())) {
      images.push({ p, size: fs.statSync(p).size, name: e.name });
    }
  }
}
for (const s of SITES) {
  const d = path.join(ROOT, s);
  if (fs.existsSync(d)) collect(d);
}

const unused = [];
for (const img of images) {
  // 只认「同目录内的相对引用」：文件名出现在任一文本里即算被引用
  const base = img.name;
  const own = img.p.replace(/\\/g, '/') === '';
  const found = texts.some(t => t.s.includes(base));
  // 动态拼接的情况（模板字符串）单独扫描
  const dynamicDir = path.basename(path.dirname(img.p));
  const dyn = texts.some(t => t.s.includes(`\${`) && t.s.includes(dynamicDir));
  if (!found) unused.push({ ...img, dynamicDir, dyn });
}

unused.sort((a, b) => b.size - a.size);
let total = 0;
console.log('未被任何代码/CSS/HTML 直接引用的图片：');
for (const u of unused) {
  total += u.size;
  console.log(`  ${(u.size / 1024).toFixed(1).padStart(7)} KB  ${path.relative(ROOT, u.p).replace(/\\/g, '/')}  ${u.dyn ? '[目录有动态拼接，需人工确认]' : ''}`);
}
console.log(`\n合计 ${unused.length} 个，${(total / 1024).toFixed(0)} KB`);