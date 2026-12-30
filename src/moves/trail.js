// 衣摆晚半拍。人先动，布后到；人停了，布还要再荡两下才停（动画里叫「跟随」）。这几格不是一张一张手写的：
//   把一段动作从头放一遍，衣摆当成一块拴在腰上的布，一根软弹簧拉着它，拍到哪张就记下那一刻它落后腰多少。换谁来穿、换哪身衣服都一样算。
import { at, CLIPS, swap } from './clips.js'; import { turner } from './take.js';
const { PI, tanh, max, min, hypot, round, abs } = Math, TICK = 1 / 240;
/** 布多软：一秒自己荡几下，荡几下就停；最多落后几格 */
const SWING = 2.1, CALM = 0.34, FAR = 2.3, K = (2 * PI * SWING) ** 2, C = 2 * CALM * 2 * PI * SWING;
/** 有几段是接着上一段演的，开头那一刻布还没落定：刚落地，衣摆还兜着风 */
const FROM = { land: [0, 2.4, 0] };
const seen = new Map();
/** 一段动作拍 n 张，每一张衣摆的 [往前, 往上, 往左, 撑开几成] */
export function trail(name, n, side, front) {
  const key = `${name} ${n} ${side.toFixed(3)} ${front.toFixed(3)}`; if (seen.has(key)) return seen.get(key);
  const { len, loop } = CLIPS[name], pose = (t) => at(name, loop ? ((t % len) + len) % len : min(t, len), side, front), spot = (P) => { const [f = 0, u = 13.2, l = 0] = P.hip ?? [], T = turner(P.lean, P.bank, P.twist), q = T.go([0, -5, 0]); return { T, twist: P.twist ?? 0, w: [f + q[0], u + q[1], l + q[2]] }; };
  const from = loop ? -Math.ceil(1.6 / len) * len : 0, out = [], when = Array.from({ length: n }, (_, i) => (len * i) / (loop ? n : n - 1)); let now = spot(pose(from)), s = now.w.map((q, k) => q + (FROM[name]?.[k] ?? 0)), v = [0, 0, 0], was = now, spin = 0, i = 0;
  for (let t = from; i < n; t += TICK) {
    now = spot(pose(t)); for (let k = 0; k < 3; k++) { v[k] += (K * (now.w[k] - s[k]) - C * v[k]) * TICK; s[k] += v[k] * TICK; } spin += (min(400, abs(now.twist - was.twist) / TICK) - spin) * min(1, TICK * 14); was = now;
    while (i < n && t >= when[i] - TICK / 2) { const d = now.T.back(s.map((q, k) => q - now.w[k])).map((q) => FAR * tanh(q / FAR)); out.push([d[0], d[1] * 0.8, d[2], max(0, d[1]) * 0.05 + spin * 0.0006].map((q, k) => round(q * (k === 3 ? 50 : 5)) / (k === 3 ? 50 : 5) || 0)); i++; }
  }
  seen.set(key, out); return out;
}
/** 给一张姿势配上那一刻的衣摆；姿势里自己写了 hem（坐着铺开）就加在一起 */
export const follow = (P, h) => ({ ...P, hem: h.map((v, k) => round((v + (P.hem?.[k] ?? 0)) * 50) / 50) });
