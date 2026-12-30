// 胳膊的末梢：袖口和手。所有衣服、白模、每一个动作都用这一份。
//   以前袖子是一根两头圆的柱子，手缩在圆头里，只露出两三格，举起手来就像袖口上长了只眼睛，挨着白头发更是分不出来。
//   现在袖口是平着剪开的一圈，手从里面伸出来；手举高了，袖子顺着胳膊往下掉，露出一截小臂。
import { M as S } from '../rooftop/stuff.js'; import { add, sub, mix, step, seg, SEG } from '../cast/mold.js';
const { hypot, max, min, abs, sqrt } = Math, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); }, out = (p, u, k) => add(p, u.map((v) => v * k));
/** 小臂朝哪边；竖起来几成（平着、垂着是 0，朝天是 1） */
export const fore = (A) => { const u = unit(sub(A.hand, A.el)); return { u, up: step(0.2, 0.9, u[1]) }; };
/** 袖口在小臂的几成。long 垂着的时候盖到哪，slide 举起来往下掉多少 */
export const cuffAt = (A, long = 0.86, slide = 0.3) => long - slide * fore(A).up;
/** 小臂那一截袖子：口子是平的，口子里面暗。loose 宽松的袖口平举着会往下坠一点 */
export function tube(A, { r = 1.75, end = 1.8, long = 0.86, slide = 0.3, cuff = 0.74, loose = max(0, end - 1.75) } = {}) {
  const { u } = fore(A), at = cuffAt(A, long, slide), w0 = out(A.el, u, hypot(...sub(A.hand, A.el)) * at), sag = loose * 1.1 * sqrt(max(0, 1 - u[1] * u[1])), w = add(w0, [0, -sag, 0]), n = unit(sub(w, A.el)), len = hypot(...sub(w, A.el));
  return { w, w0, u, n, at, box: [mix(A.el, w, 0.5), len / 2 + max(r, end) + 0.5], d: (p) => max(seg(p, A.el, w, r, end), dot(sub(p, w), n) - 0.25), edge: (p) => SEG.t > cuff / long * min(1, long / at) || SEG.t * len > len - 1.5, hole: (p) => { const q = sub(p, w), k = dot(q, n); return k > -0.35 && hypot(...sub(q, n.map((v) => v * k))) < end - 0.75; } };
}
/** 一只手。how：rest 松着，fist 攥着（提灯、抓着东西），open 张开，point 伸一根手指头，flat 摊平托着 */
export function hand(A, how = 'rest', { mat = S.SKIN, id = A.s > 0 ? 53 : 63, from = 0.86 } = {}) {
  const { u } = fore(A), H = A.hand, W = out(H, u, -1.9), parts = [], skin = (tone) => (p, o) => { o.mat = mat; o.tone = tone; o.id = id; }, put = (a, b, ra, rb, tone = 0.2) => parts.push({ id, box: [mix(a, b, 0.5), hypot(...sub(a, b)) / 2 + max(ra, rb) + 0.4], d: (p) => seg(p, a, b, ra, rb), look: skin(tone) });
  // 大拇指在哪边：朝前、朝身子里面；和小臂垂直的那一份
  const t0 = [0.85, 0.1, -A.s * 0.55], k = dot(t0, u), T = unit(sub(t0, u.map((v) => v * k))), V = [u[1] * T[2] - u[2] * T[1], u[2] * T[0] - u[0] * T[2], u[0] * T[1] - u[1] * T[0]];
  put(out(A.el, u, hypot(...sub(H, A.el)) * from - 0.6), W, 1.05, 1.05);      // 手腕（袖子掉下去的时候露出来的小臂也是它）
  if (how === 'fist') { put(W, out(H, u, 0.5), 1.1, 1.5); return parts; }
  if (how === 'open') { put(W, out(H, u, 0.1), 1.05, 1.42); for (const s of [1, 0, -1]) put(out(out(H, u, 0.2), T, s * 0.75), out(out(H, u, 2.1 - abs(s) * 0.35), T, s * 1.25), 0.62, 0.56); return parts; }
  if (how === 'point') { put(W, out(H, u, 0.1), 1.05, 1.35); put(H, out(H, u, 2.7), 0.66, 0.6); return parts; }
  if (how === 'flat') { put(W, out(H, u, 1.7), 1.05, 1.15); put(out(H, V, 0.7), out(H, V, -0.7), 1.05, 1.05); return parts; }
  put(W, out(H, u, 0.2), 1.05, 1.32); put(H, out(H, u, 1.35), 1.2, 0.9); put(out(H, T, 0.7), out(out(H, T, 1.35), u, 0.75), 0.6, 0.5); return parts;
}
