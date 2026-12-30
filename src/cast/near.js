// 近景拍完再收拾一遍。底模的收拾是照 40 格写的，眼睛、呆毛、标签都是一格两格画死的；推近以后照同一个位置、同一个比例放大重画，别的不动。
import { M as S } from './light.js';
const { round, floor, max, min, abs, PI, sin, cos, sign } = Math;
const hairy = (s, p) => s.id[p] >= 79 && s.id[p] < 120 && s.mat[p] === S.HAIR;
/** s 近景，ref 同一个姿势的远景，k 几倍，look 眼睛：open 睁着、half 半睁、shut 闭着、sad 看着难过（眼角往下） */
export function closeUp(s, ref, k, { eyes = 'open' } = {}) {
  const { w, h } = s, n = w * h, face = (p) => s.id[p] === 70 || s.id[p] === 71;
  // 脸：先把画死的那两只小眼睛和一长条影子抹掉
  for (let p = 0; p < n; p++) if (s.id[p] === 71) { s.id[p] = 70; s.mat[p] = S.SKIN; s.tone[p] = -0.6; s.nx[p] = 0; s.ny[p] = 0.6; }
  for (let p = n - w - 1; p >= w; p--) if (s.id[p] === 70) { if (s.nx[p] === 0 && s.ny[p] > 0.94) { const q = s.id[p + w] === 70 ? p + w : p; s.nx[p] = s.nx[q]; s.ny[p] = min(0.6, s.ny[q]); } s.tone[p] = -0.6; }
  // 刘海底下压一条影子，跟着刘海的边走
  const deep = max(1, round(k * 0.6)); for (let x = 1; x < w - 1; x++) for (let y = 1; y < h - 1; y++) { const p = y * w + x; if (s.id[p] !== 70 || !hairy(s, p - w)) continue; for (let d = 0; d < deep && s.id[p + d * w] === 70; d++) s.tone[p + d * w] = 0.8; }
  // 脸边上挨着头发的那一格也暗一点，脸就不是一块平的饼
  for (let p = w; p < n - w; p++) if (s.id[p] === 70 && s.tone[p] < 0 && (hairy(s, p - 1) || hairy(s, p + 1))) s.tone[p] = 0.45;
  // 眼睛：位置照远景那两道横杠
  const cells = []; for (let y = 0; y < ref.h; y++) for (let x = 0; x < ref.w; x++) if (ref.id[y * ref.w + x] === 71) cells.push([x, y]); const runs = []; for (const c of cells.sort((a, b) => a[0] - b[0])) { const l = runs[runs.length - 1]; if (l && c[0] === l[1] + 1) l[1] = c[0]; else runs.push([c[0], c[0], c[1]]); }
  const dot = (x, y, m, t) => { const p = y * w + x; if (!s.body[p] && !face(p)) return; s.mat[p] = m; s.tone[p] = t; s.id[p] = 71; s.nx[p] = 0; s.ny[p] = 0.6; s.body[p] = m; };
  runs.forEach(([a, b, y], e) => { const x0 = a * k, x1 = (b + 1) * k - 1, y0 = y * k, wide = x1 - x0 + 1, mid = runs.length > 1 ? sign((runs[0][0] + runs[runs.length - 1][1]) / 2 - (a + b) / 2) : 0;
    if (eyes === 'shut') { for (let x = x0; x <= x1; x++) dot(x, y0 + k - 1 - ((x === x0 || x === x1) ? 1 : 0), S.INK, 1); return; }
    for (let x = x0; x <= x1; x++) { const out = mid > 0 ? x === x0 : mid < 0 ? x === x1 : false; dot(x, y0 + (eyes === 'sad' && out ? 1 : 0), S.INK, 1); if (eyes === 'half') { dot(x, y0 + 1, S.INK, 1.6); continue; }
      if (eyes === 'sad') { for (let d = 1; d < k; d++) dot(x, y0 + d + (out ? 1 : 0), out || (mid === 0 && (x === x0 || x === x1)) ? S.INK : S.COAT, out ? 0.6 : 1.9); continue; }
      const rim = x === x0 || x === x1; for (let d = 1; d < k + 1; d++) if (!(rim && d === k)) dot(x, y0 + d, rim && wide > 3 ? S.INK : S.COAT, rim && wide > 3 ? 0.4 : d === k ? -0.6 : 0.9); } });
  // 呆毛：同一条弯线，长一倍，根粗梢细
  const old = []; for (let p = 0; p < n; p++) if (s.id[p] === 120) old.push(p); if (old.length) { const root = old.reduce((a, b) => (b > a ? b : a)), tip = old.reduce((a, b) => (b < a ? b : a)), way = sign((tip % w) - (root % w)) || -1, rx = root % w, ry = floor(root / w); for (const p of old) { s.mat[p] = 0; s.body[p] = 0; s.id[p] = 0; }
    const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * PI * 0.95; pts.push([rx + way * (1 - cos(a)) * 2.7 * k * 0.95, ry + 1 - sin(a * 0.72) * 4.2 * k * 0.92 + max(0, t - 0.72) * 5 * k * 0.6]); }
    pts.forEach(([x, y], i) => { for (let d = 0; d < (i < 26 ? 2 : 1); d++) { const p = round(y) * w + round(x) + d * -way; if (s.mat[p]) continue; s.mat[p] = S.HAIR; s.body[p] = S.HAIR; s.id[p] = 120; s.tone[p] = i > 44 ? 0.9 : 0.1; s.nx[p] = 0; s.ny[p] = 0; s.z[p] = 80; } }); }
  // 标签：两格乘一格，变成四格乘两格
  const tag = []; for (let p = 0; p < n; p++) if (s.mat[p] === S.TAG) tag.push(p); if (tag.length) { const xs = tag.map((p) => p % w), ys = tag.map((p) => floor(p / w)), x0 = min(...xs), y0 = min(...ys), W = (max(...xs) - x0 + 1) * k, H = (max(...ys) - y0 + 1) * k; for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) { const p = y * w + x; if (s.body[p] && s.id[p] < 70) { s.mat[p] = S.TAG; s.tone[p] = y === y0 + H - 1 ? 0.9 : 0.1; } } }
  return s;
}
