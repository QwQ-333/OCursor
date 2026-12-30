// 从走到跑到冲刺，一条线上的。phase 是走到一整步的几成（左脚落地是 0），pace 是多快：0 走、1 跑、2 冲刺，中间随便取。
// 同一个 phase 在哪一档都是同一只脚着地，所以走着走着变成跑，腿不会跳一下。
const { sin, cos, PI, floor, max, min, abs } = Math, TAU = 2 * PI;
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t), wrap = (v) => v - floor(v);
/** 一圈一圈的曲线：keys 是 [几成, ...数]，中间平滑过去 */
export function loop(keys, t) {
  t = wrap(t); const n = keys.length; let k = n - 1; for (let i = 0; i < n; i++) if (keys[i][0] <= t) k = i; if (t < keys[0][0]) k = n - 1;
  const at = (i) => { const q = keys[((i % n) + n) % n], c = floor(i / n); return [q[0] + c, q.slice(1)]; }, base = t < keys[0][0] ? -n : 0, i1 = k + base, [t0, a] = at(i1 - 1), [t1, b] = at(i1), [t2, c] = at(i1 + 1), [t3, d] = at(i1 + 2), h = t2 - t1, u = (t - t1) / h, u2 = u * u, u3 = u2 * u;
  return b.map((_, j) => { const m1 = ((c[j] - a[j]) / (t2 - t0)) * h, m2 = ((d[j] - b[j]) / (t3 - t1)) * h; return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m2; });
}
/** 一整步走多远（格）。走 30 是样板定的 */
export const STRIDE = [30, 62, 100];
export const stride = (pace) => (pace < 1 ? mix(STRIDE[0], STRIDE[1], pace) : mix(STRIDE[1], STRIDE[2], pace - 1));
// 脚踝在哪：[几成, 往前, 离地, 脚跟抬几度]。踩着地的那几成，脚往后退得一样快
const WALK = [[0, 7.5, 0, -8], [0.12, 3.9, 0, 0], [0.25, 0, 0, 0], [0.38, -3.9, 0, 4], [0.5, -7.5, 0.3, 22], [0.62, -5.4, 2.6, 30], [0.75, 0, 3.4, 12], [0.88, 5.6, 2.4, -4]];
const RUN = [[0, 6.6, 0, -6], [0.1, 1.6, 0, 0], [0.2, -4.2, 0.4, 12], [0.3, -9.4, 3.2, 52], [0.42, -9.8, 7.2, 82], [0.56, -4.6, 7.6, 62], [0.7, 3.4, 6.2, 22], [0.84, 8.6, 4.2, -6], [0.94, 8.2, 1.4, -12]];
const DASH = [[0, 7.4, 0.4, 4], [0.08, 2.2, 0, 8], [0.16, -4.6, 0.8, 24], [0.25, -11, 4.6, 66], [0.38, -11.6, 9.6, 96], [0.52, -5.2, 10, 78], [0.66, 4.6, 8.6, 34], [0.8, 10.4, 6, 4], [0.92, 9.6, 2.4, -6]];
const foot = (pace, u) => (pace < 1 ? mix(loop(WALK, u), loop(RUN, u), pace) : mix(loop(RUN, u), loop(DASH, u), pace - 1));
const pick = (a, b, c, p) => (p < 1 ? mix(a, b, p) : mix(b, c, p - 1));
/** 这一刻的姿势。o 里能盖掉任何一项；grab 是右手举着光跑 */
export function gait(phase, pace, o = {}) {
  const a = phase * TAU, [lf, lu, lp] = foot(pace, phase), [rf, ru, rp] = foot(pace, phase + 0.5);
  // 胯：两脚都离地的时候最高，踩实了最低
  const bob = pick(0.7, 1.5, 1.9, pace) * cos(2 * a - pick(0.1, 4.9, 4.7, pace)), hip = 13.2 + pick(0, -0.5, -0.7, pace) + bob;
  const lean = pick(5, 15, 25, pace), swing = cos(a - 0.35), arm = pick(14, 40, 56, pace), bend = pick(28, 88, 104, pace), al = (pick(4, 8, 6, pace) + arm * swing) * PI / 180, be = al + (bend + 14 * swing) * PI / 180, out = pick(1.6, 2, 2.3, pace);
  const SH = [-0.2, 25.9, -3.5], el = [SH[0] + 5.8 * sin(al), SH[1] - 5.8 * cos(al), SH[2] - out], free = { el, at: [el[0] + 5.6 * sin(be), el[1] - 5.6 * cos(be), el[2] + pick(0.2, 0.9, 1.4, pace) * (0.5 + 0.5 * swing)] };
  const sw = -swing, lamp = { at: [pick(3.6, 5, 5.6, pace) + pick(1, 1.7, 2, pace) * sw, 15.6 + pick(0, 2.6, 3.6, pace) + pick(0.3, 0.7, 0.9, pace) * abs(sw), 6 + pick(0, 0.3, 0.6, pace)] };
  if (o.grab) { free.at = [5, 37.6 + 0.6 * swing, -9.4]; delete free.el; }      // 举着光跑：右手一直举着，不摆
  const back = pick(0.55, 1.05, 1.45, pace);
  return { hip: [0, hip], lean, twist: pick(3, 8, 10, pace) * -swing, bank: pick(0.8, 1.2, 1, pace) * sin(a), L: { at: [lf, 2.7 + lu], pitch: lp }, R: { at: [rf, 2.7 + ru], pitch: rp }, lamp, free, head: [pick(0, -0.5, -1.2, pace), pick(0, 0.2, 0.7, pace) - 0.25 * bob, 0], air: [back, 0.1 * sin(a) * min(1, pace)], phase, go: 1, rise: pace > 0.4 ? 0.5 + 0.6 * sin(2 * a - 4.2) : 0, ...o };
}
