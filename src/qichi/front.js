// 正面的头发，一格一格手画的（原来那张从正面看扁扁的，像西瓜头）。脸、眼睛、身子、别的七个方向的头发都还是样板那一个。
//   一个字一格：W 最亮、w、l、m、d 最深；S 脸、s 刘海影子里的脸、E 眼睛；. 空着，露出后面的领子和天。
//   认一个点：眼睛那一行。头走到哪，头发跟到哪。
//   光照：每一格除了画好的深浅，还带一个朝向，跟样板那个头上离它最近的那撮头发借，所以换一盏灯，亮面碎开的样子和别的角度一样。
import { M as S } from '../rooftop/stuff.js';
const { sin, cos, hypot, sqrt, max, min, abs, PI, floor, round, sign } = Math;
export const cut = (t) => t.trim().split('\n').map((l) => [+l.slice(1, 3), l.slice(4)]);
/** 只有正面这一张。别的七个方向就是样板原来那个头，一格不动。
 *  规矩：短发，正面不过下巴；最宽二十格（原来十八格，两边各让一格给往外翘的梢）；头顶那一行和原来一样高。我们是从斜上方看他，所以梢往外翘的同时要往下垂，每一撮最外面那格就是它最低的那格，不能平着伸出去。刘海是干净的两大撮，从右上往左扫，不能碎：参差过一次，不好看。脸上要有影子（s）：刘海底下露出来的额头、两眼中间、右脸边上，不能是一整块平的。r 后面是第几行（脚底是第 54 行），一行 32 格，正中那条线在第 16 格左边 */
export const HEADS = {
  0: cut(`
r16 ..............WWWw..............
r17 ............WWWWWWWw............
r18 ..........wWWWWWwwWWWw..........
r19 .........wWWWWWwWWWWWwW.........
r20 .........WWWWWlWWWWWwlWw........
r21 ........wWWWWlwWWWWWwWlw........
r22 ........wWWWlwWWWWWlWWww........
r23 .......wwWWwlWWWWWlwWWwww.......
r24 .......lwwwlwWWWWwlWWWwlw.......
r25 ........wWwlwWWWwlswWWwlww......
r26 ........wwlwWWWwlsswWWwllw......
r27 .......wwwlwSEEwsEEswlww........
r28 ......wwwlmlSSSSSSSsmlww........
r29 ......lw..llSSSSSSSsll.wl.......
r30 .............SSSSSS.............
r31 ...............SS...............`),
};
const LEVEL = { W: -0.25, w: 0.85, l: 2.05, m: 3, d: 3.9 };
/** 头是一个球：这一格朝哪边。[往右, 往镜头, 往上]。bx、by 是一簇一簇的起伏：缝左边那格朝右，缝右边那格朝左，斜着来的光就顺着簇断开，不是直直一刀 */
const facing = (dx, dy, r, tilt, bx = 0, by = 0) => { let x = dx / r + bx, y = -dy / r + by; const l = hypot(x, y); if (l > 0.94) { x *= 0.94 / l; y *= 0.94 / l; } const z = sqrt(1 - x * x - y * y); return [x, -y * sin(tilt) + z * cos(tilt), y * cos(tilt) + z * sin(tilt)]; };
/** 样板那个头上离这一格最近的那撮头发朝哪边：照它来，光打上去的碎法就和别的角度一样 */
function nearest(ref, x, y) { let b = 99, k = -1; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const X = x + i, Y = y + j, p = Y * ref.w + X; if (X < 0 || Y < 0 || X >= ref.w || Y >= ref.h || ref.mat[p] !== S.HAIR || ref.id[p] < 79 || ref.id[p] > 109) continue; const d = i * i + j * j; if (d < b) { b = d; k = p; } } return k < 0 ? null : [ref.nx[k], ref.ny[k], ref.z[k]]; }
/** 头朝哪边：一圈分 16 档，八个正方向是双数。正面和它左右各偏半步的那两张（15、0、1）用手画的这张变出来，别的是样板原来的 */
export const facingOf = (face) => (face === 15 || face < 2 ? 0 : floor(face / 2));
/** 一张正面变出偏头、抬头、被风吹的样子，不用每张另画：第 11 到 20 列是脸和刘海，左边、右边各是一片鬓发。
 *  half 头偏半步（-1 往画面左、1 往右），脸和刘海挪一格，一边的鬓发窄一格，另一边宽一格；
 *  lift 抬头几档，脸和刘海往上提几行，下巴不动，所以脸露得多一点，最底下那一行收窄，免得像一张大饼；
 *  wind 风往画面哪边吹、几级。平时那点风（1 级）只动呆毛，头发就是上面画的样子；风大（2 级）下半截的头发顺着风挪一格，脸不动 */
export function bend(G, { half = 0, lift = 0, wind = 0 } = {}) {
  const A = 11, Z = 20, at = new Map(G), get = (r, c) => at.get(r)?.[c] ?? '.', side = sign(wind), hard = abs(wind);
  return G.map(([r, row]) => { const v = r >= 20 && r < 30 ? lift : 0, k = r > (hard > 1 ? 24 : 99) ? 1 : 0, h = r >= 20 && r < 30 ? half : 0, out = Array(32).fill('.');
    for (let c = 0; c < 32; c++) { if (c >= A + h && c <= Z + h) { const q = get(r + v, c - h); out[c] = v && r + v > 29 ? (r === 29 && (c === A + h || c === Z + h) ? 'l' : 'S') : q; continue; }
      const left = c < A + h, edge = left ? A - 1 : Z + 1, away = left ? c + side * -k : c + side * -k, q = left ? min(edge, away) : max(edge, away); out[c] = get(r, q); }
    return [r, out.join('')]; });
}
/** 把头盖上去。s 是拍好的身子（头是光的）；B 是捏的人，yaw 身子朝哪边；face 是头朝哪边，一圈分 16 档 */
export function overlay(s, B, yaw, face, { tilt = 0.54, soft = 0.62, relief = 0.2, ref = null, lift = 0 } = {}) {
  const H = HEADS[facingOf(face)]; if (!H) return s; const gust = B.wisp ? B.wisp.wind[0] * sin(yaw) + B.wisp.wind[1] * cos(yaw) : 0, G = bend(H, { half: face === 15 ? -1 : face === 1 ? 1 : 0, lift, wind: sign(gust) * (abs(gust) > 0.8 ? 2 : abs(gust) > 0.3 ? 1 : 0) });
  const [F, U, L] = B.C, sn = sin(yaw), cs = cos(yaw), f = F * cs - L * sn, X = round(F * sn + L * cs - 0.7 * sn), Y = round(54 - (U * cos(tilt) - f * sin(tilt)) - 24.323 - 0.36 * cs), z0 = U * sin(tilt) + f * cos(tilt), x0 = s.cx - 16 + X, y0 = s.cy - 54 + Y;
  const set = (p, m, t, nx, ny, z, id) => { s.mat[p] = m; s.body[p] = 1; s.tone[p] = t; s.nx[p] = nx; s.ny[p] = ny; s.z[p] = z; s.id[p] = id; };
  const skin = new Map(); for (let p = 0; p < s.id.length; p++) if (s.mat[p] && (s.id[p] === 70 || s.id[p] === 71 || s.id[p] === 120)) { if (s.id[p] === 71 || (s.id[p] === 70 && s.tone[p] < 0.5)) skin.set(p, [s.tone[p], s.nx[p], s.ny[p], s.id[p]]); s.mat[p] = 0; s.body[p] = 0; s.id[p] = 0; }
  const at = new Map(G), deep = (r, i, own) => { const v = LEVEL[at.get(r)?.[i]]; return v === undefined ? own : v; };
  for (const [r, row] of G) [...row].forEach((c, i) => {
    if (c === '.') return; const px = x0 + i, py = y0 + r, p = py * s.w + px; if (px < 0 || py < 0 || px >= s.w || py >= s.h) return; const id = s.id[p]; if (s.mat[p] && s.z[p] > z0 + 6 && ((id >= 50 && id < 70) || (id >= 110 && id !== 120))) return;
    if (c === 'S') { const [nx, ny] = facing(i - 15.5, r - 23, 7.5, tilt), v = skin.get(p); return v?.[3] === 70 ? set(p, S.SKIN, v[0], v[1], v[2], z0 + 4, 70) : set(p, S.SKIN, -0.85, nx, ny, z0 + 4, 70); } if (c === 's') return set(p, S.SKIN, 1, 0, 0.95, z0 + 4, 70); if (c === 'E') { const v = skin.get(p); return set(p, S.INK, 1, v ? v[1] : 0, v ? v[2] : 0.8, z0 + 4, 71); }
    const o = ref && nearest(ref, px, py); if (o) return set(p, S.HAIR, LEVEL[c], o[0], o[1], o[2], 80);
    const v0 = LEVEL[c], bx = (deep(r, i + 1, v0) - deep(r, i - 1, v0)) / 2, by = (deep(r - 1, i, v0) - deep(r + 1, i, v0)) / 2, N = facing(i - 15.5, r - 22, 10.5, tilt, bx * relief, by * relief), M = [0, 0.5, 0.86].map((v, k) => v + (N[k] - v) * soft), l = hypot(...M); set(p, S.HAIR, LEVEL[c], M[0] / l, M[1] / l, z0 + 5, 80);
  });
  if (B.wisp) wisp(s, B.wisp, sn, cs, set);
  return s;
}
/** 呆毛：形状、怎么被风压低、怎么一起一伏，都和样板那根一样，只是从新的头顶长出来。[往顺风那边几格, 往上几格] */
const WISP = [[[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 4], [5, 3]], [[0, 1], [1, 2], [2, 3], [3, 3], [4, 3], [5, 2]], [[0, 1], [1, 2], [2, 2], [3, 3], [4, 3], [5, 3]]];
function wisp(s, g, sn, cs, set) {
  const wind = g.wind[0] * sn + g.wind[1] * cs, a = wind > 0.2 ? 1 : -1, line = WISP[abs(wind) > 0.8 ? 1 + (g.beat & 1) : [0, 1, 2, 1][g.beat]], [F, , L] = g.root; let col = round(F * sn + L * cs + s.cx - 0.5), top = 0; while (top < s.h && s.id[top * s.w + col] !== 80) top++; if (top >= s.h) return;
  line.forEach(([x, y], i) => { const p = (top - y) * s.w + col + a * x; if (s.mat[p]) return; set(p, S.HAIR, i > line.length - 3 ? 0.9 : 0.1, 0, 0, 40, 120); s.body[p] = 0; });
}

/** 头换完以后再描那一圈深蓝（和 finish 里描的一样），取的时候照旧由 shots.js 的 rim 拿掉。灯和呆毛自己不描；肩膀以上，夹在头发和衣服中间、四面都挨不着空气的那一格空着，不然拿掉一圈以后会剩一个黑点 */
export function outline(s) {
  const { w, h } = s, m = s.mat.slice(), ring = new Map(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; if (m[p]) continue; const q = [p - 1, p + 1, p - w, p + w].find((k) => m[k] && s.id[k] < 110); if (q !== undefined) ring.set(p, q); }
  const shut = (p) => [p - 1, p + 1, p - w, p + w].every((k) => m[k] || ring.has(k)); for (const p of [...ring.keys()].filter((k) => k < w * (s.cy - 20) && shut(k))) ring.delete(p);      // 只管肩膀以上，手和衣摆那边照旧
  for (const [p, q] of ring) { s.mat[p] = S.INK; s.body[p] = 1; s.tone[p] = 1.2; s.nx[p] = s.nx[q]; s.ny[p] = s.ny[q]; s.z[p] = s.z[q] - 1; s.id[p] = 1; } return s;
}
