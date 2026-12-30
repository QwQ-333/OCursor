// 过日子的动作：闲下来做的小事，和「定时提醒」那几段里用的。写法和 clips.js 一样，合进同一张清单（list.js）。
// 手里拿的东西（杯子、书、石子、捡回来的叶子）不画在这里，是 ../cursor/brain.js 贴在手上的小图，所以换一身衣服、换一个人都还能用。
import { pose, STAND, POOL, LOTUS } from './clips.js';
const { sin, cos, PI, max, min, abs } = Math, TAU = 2 * PI, RAD = PI / 180;
const cyc = (len, n, fn) => ({ len, loop: true, keys: Array.from({ length: n + 1 }, (_, i) => [(len * i) / n, fn(i / n, i % n)]) }), seq = (...keys) => ({ len: keys[keys.length - 1][0], keys }), mid = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t), unit = (v) => max(0, min(1, v));
/** 来回晃的：到了两头多停一会儿，中间快点过去。匀着晃像钟摆，不像人（学自 Slynyrd《Pixelblog》55：两头的姿势停得比中间久） */
const hold = (v, g = 1.3) => Math.sign(v) * soft(min(1, abs(v) * g));
/** 跟着拍子换边：一拍里前一大半停住，最后一小截才换过去，正好踩在下一拍上。q 走一圈是两拍；返回现在在哪边（1 到 -1） */
const onbeat = (q, late = 0) => { const v = (((q - late) % 1) + 1) % 1, side = v < 0.5 ? 1 : -1, p = (v * 2) % 1; return side * (1 - 2 * soft(unit((p - 0.6) / 0.4))); };
/** 踩下去的那一下：拍子一到最重，很快松开 */
const hit = (q, late = 0) => Math.exp(-((((q - late) * 2) % 1) + 1) % 1 * 5.5);
/** 灯立在脚边、立在窗台上。写的是提手那一点有多高，灯身自己有九格多 */
const BY = [2.2, 9.7, 10.4], SILL = 21, ONSILL = [10.6, SILL + 9.4, 11.4];
/** 一条伸直的胳膊，从垂着往旁边抬起来几度（0 垂着，90 平举，180 朝天）；out 往前送几格。s 是哪一边 */
const swing = (deg, s, fwd = 0.8, l = 12.6) => { const a = deg * RAD; return { at: [fwd, 26 - cos(a) * l, s * (3.5 + sin(a) * l)], bend: [-0.6, -0.4, s] }; };
/** 两只手朝天上够 */
const REACH = (s, more = 0) => ({ at: [1.4, 38.6 + more, s * 10.5], bend: [-0.1, 0.1, s] });
export const DAILY = {
  // ---------- 看看外面 ----------
  /** 两手一推，把窗推开。背对着我们 */
  open: seq(
    [0, pose({ hip: [-0.4, 12.9], lean: 5, lamp: { at: [8, 23.4, 1.6] }, free: { at: [8, 23.4, -1.6] }, rest: ONSILL, head: [0.4, -0.2, 0] })],
    [0.22, pose({ hip: [-1.6, 12.4], lean: 2, R: { at: [-2.6, 3, -0.6], pitch: 14 }, lamp: { at: [5.4, 23, 2.2] }, free: { at: [5.4, 23, -2.2] }, rest: ONSILL, shrug: 0.6 })],
    [0.42, pose({ hip: [0.6, 12.4], lean: 19, R: { at: [-3.6, 3.6, -0.6], pitch: 36 }, lamp: { at: [11.4, 26, 7] }, free: { at: [11.4, 26, -7] }, rest: ONSILL, head: [0.6, 0.2, 0], air: [0.2, 0] })],
    [0.6, pose({ hip: [0.2, 12.5], lean: 15, R: { at: [-3, 3.4, -0.6], pitch: 30 }, lamp: { at: [8.4, 27, 11.6] }, free: { at: [8.4, 27, -11.6] }, rest: ONSILL, head: [0.6, 0.4, 0], air: [1.1, 0] })],
    [0.9, pose({ hip: [-2, 12.6], lean: 16, L: { at: [1.4, 2.7, 0.6], pitch: 0 }, R: { at: [-2.4, 3.4, -0.8], pitch: 30 }, lamp: { at: [9.4, SILL + 1.4, 5], world: true }, free: { at: [9.4, SILL + 1.4, -5], world: true }, rest: ONSILL, head: [1, 0.6, 0], air: [1.2, 0] })]),
  /** 开门：伸手够到把手，手腕一拧，肩膀跟着往里一送 */
  knob: seq(
    [0, STAND],
    [0.16, pose({ hip: [0.2, 13], lean: 3, bank: -2, free: { at: [7, 21, -9.5], bend: [-0.5, -0.6, -1] }, head: [0.2, -0.2, -0.8] })],
    [0.3, pose({ hip: [0.2, 12.8], lean: 5, bank: -3, free: { at: [7.4, 22, -9.2], bend: [-0.2, -0.5, -1] }, head: [0.3, -0.4, -1] })],
    [0.4, pose({ hip: [-0.4, 12.4], lean: 4, bank: -1, free: { at: [7.2, 20.6, -9.6], bend: [-0.2, -0.3, -1] }, head: [0.2, -0.4, -1], shrug: 0.4 })],
    [0.5, pose({ hip: [-0.4, 12.4], lean: 4, bank: -1, free: { at: [7.2, 20.6, -9.6], bend: [-0.2, -0.3, -1] }, head: [0.2, -0.4, -1], shrug: 0.4 })],
    [0.66, pose({ hip: [2, 12.2], lean: 14, bank: -2, L: { at: [4, 2.7, 0.4], pitch: 0 }, R: { at: [-2.4, 3.3, -0.4], pitch: 28 }, free: { at: [10.6, 22, -8.6], bend: [-0.4, -0.6, -1] }, head: [0.4, -0.2, -0.4], air: [0.6, 0] })],
    [0.84, pose({ hip: [1.4, 13], lean: 6, L: { at: [3.4, 2.7, 0.4], pitch: 0 }, R: { at: [-1, 2.9, -0.4], pitch: 12 }, free: { at: [7, 19, -7.6], bend: [-0.6, -0.6, -0.8] }, air: [0.9, 0] })]),
  /** 趴在窗台上往外看：重心左一下右一下，后面那只脚尖一点一点，风从外面吹进来。头比身子慢半拍，头发再慢半拍（学自 saint11：里头的东西比外形晚一步动） */
  gaze: cyc(3.2, 16, (q) => { const k = hold(sin(q * TAU)), h = hold(sin((q - 0.07) * TAU)), c = cos(q * TAU), tap = max(0, sin(q * TAU * 2 - 0.6)) ** 2; return pose({ hip: [-2.2, 12.4 + abs(k) * 0.3, k * 1.1], lean: 17 + c, bank: -k * 3.4, L: { at: [1.4, 2.7, 0.6], pitch: 0 }, R: { at: [-2.6, 3.4 + tap * 1.1, -0.8], pitch: 32 + tap * 18 }, lamp: { at: [9.4, SILL + 1.4, 5], world: true }, free: { at: [9.4, SILL + 1.4, -5], world: true }, rest: ONSILL, head: [1.1, 0.7, h * 0.5], air: [1.05 + sin((q - 0.15) * TAU) * 0.4, sin((q - 0.2) * TAU) * 0.35] }); }),
  /** 坐在一条边上，两条小腿垂着，一前一后地晃。膝盖分开一点，正面看得出是坐着的。脚底那个点往上六格半是坐着的那条边 */
  perch: cyc(1.9, 12, (q) => { const k = hold(sin(q * TAU), 1.1), j = hold(sin((q + 0.44) * TAU), 1.1), c = cos(q * TAU), h = sin((q - 0.1) * TAU); return pose({ hip: [-3.6, 9.6], lean: 4 + c * 1.4, bank: k * 2.4, L: { at: [7.4 + k * 3.6, 3.4 + max(0, k) * 3.6, 2.5], pitch: 6 - k * 36, knee: 0.35 }, R: { at: [7.4 + j * 3.6, 3.4 + max(0, j) * 3.6, -2.5], pitch: 6 - j * 36, knee: 0.35 }, hem: [0.9, 0.4, 0, 0.16], lamp: { at: [-1.4, 13.6, 7], bend: [-1, 0, 0.8] }, free: { at: [-1.4, 13.6, -7], bend: [-1, 0, -0.8] }, rest: [-0.6, 17.4, 11.6], shrug: 0.5, head: [0.3, -0.2, h * 0.9], air: [0.45, -h * 0.3] }); }),
  /** 背对着那条边，往下一蹲，手往后一撑，屁股一抬坐上去 */
  hopup: seq(
    [0, pose({ hip: [0, 12.6], lean: 6, lamp: { at: [2, 15, 7] }, free: { at: [0, 14, -7] } })],
    [0.1, pose({ hip: [-0.8, 10], lean: 16, L: { at: [2, 2.7, 0.6], pitch: 0 }, R: { at: [0.6, 2.7, -0.6], pitch: 4 }, lamp: { at: [-3, 15.6, 7.4] }, free: { at: [-3, 15.6, -7.4] }, rest: [-0.6, 17.4, 11.6], head: [0.2, -0.4, 0] })],
    [0.2, pose({ hip: [-0.6, 16.4], lean: 12, L: { at: [2.8, 8, 0.7], pitch: 44 }, R: { at: [1.6, 7, -0.7], pitch: 52 }, lamp: { at: [-3.4, 13.4, 7] }, free: { at: [-3.4, 13.4, -7] }, rest: [-0.6, 17.4, 11.6], shrug: 1.4, rise: -0.4 })],
    [0.3, pose({ hip: [-1.2, 14.6], lean: 7, L: { at: [5.4, 9.4, 0.7], pitch: 12 }, R: { at: [4.8, 8.6, -0.7], pitch: 18 }, lamp: { at: [-1, 13.4, 7] }, free: { at: [-1, 13.4, -7] }, rest: [-0.6, 17.4, 11.6], shrug: 1, rise: 1 })],
    [0.38, pose({ hip: [-2.8, 8.8], lean: 9, L: { at: [8.2, 6, 2.4], pitch: -18, knee: 0.35 }, R: { at: [7.8, 5.6, -2.4], pitch: -14, knee: 0.35 }, hem: [0.9, 0.9, 0, 0.16], lamp: { at: [-0.8, 13.8, 7] }, free: { at: [-0.8, 13.8, -7] }, rest: [-0.6, 17.4, 11.6], head: [0.4, -0.6, 0], rise: 1.4 })],
    [0.5, pose({ hip: [-3.6, 9.6], lean: 5, L: { at: [7.4, 3.4, 2.5], pitch: 6, knee: 0.35 }, R: { at: [7.8, 3.8, -2.5], pitch: 4, knee: 0.35 }, hem: [0.9, 0.4, 0, 0.16], lamp: { at: [-1.4, 13.6, 7] }, free: { at: [-1.4, 13.6, -7] }, rest: [-0.6, 17.4, 11.6], shrug: 0.5, air: [0.45, 0] })]),
  // ---------- 听听音乐 ----------
  /** 跟着拍子晃：一拍一边，踩在点上停住；两只拳头一上一下地换，空着的那只脚尖跟着点；头慢一点点，头发再慢一点点。灯立在脚边 */
  groove: cyc(1.2, 16, (q) => { const s = onbeat(q), h = onbeat(q, 0.05), b = hit(q), p = (q * 2) % 1, up = sin(PI * unit((p - 0.3) / 0.7)); return pose({ hip: [0, 12.9 - b * 2 + up * 0.8, s * 2.2], lean: 4 + b * 3, bank: -s * 7, twist: s * 14, L: { at: [1.2, 2.7 + (s < 0 ? (1 - b) * 0.7 : 0), 1.6], pitch: s < 0 ? (1 - b) * 34 : 0 }, R: { at: [0.8, 2.7 + (s > 0 ? (1 - b) * 0.7 : 0), -1.6], pitch: s > 0 ? (1 - b) * 34 : 0 }, lamp: { at: [7.4, 21.8 - s * 2.4 - b * 1.2, 6.2 - s * 1.4], bend: [-0.8, -0.5, 0.9] }, free: { at: [7.4, 21.8 + s * 2.4 - b * 1.2, -6.2 - s * 1.4], bend: [-0.8, -0.5, -0.9] }, rest: BY, head: [0.3 + b * 0.4, 0.2 - hit(q, 0.05) * 1.6, h * 1.6], air: [0.3 + b * 0.2, -onbeat(q, 0.1) * 0.7], rise: b > 0.4 ? 0.7 : 0 }); }),
  /** 跟着拍子拍手：拍到一起停一下，再弹开；膝盖跟着一弹一弹 */
  clap: cyc(0.6, 8, (q) => { const b = Math.exp(-q * 6), o = soft(unit((q - 0.22) / 0.4)) * (1 - soft(unit((q - 0.72) / 0.28))), up = sin(PI * unit((q - 0.25) / 0.75)); return pose({ hip: [0, 12.9 - b * 1.5 + up * 0.9, 0], lean: 3 + b * 3, L: { at: [1.2, 2.7, 1.2], pitch: up * 10 }, R: { at: [0.6, 2.7, -1.2], pitch: up * 10 }, lamp: { at: [10 - o * 2.4, 25.6 - o * 0.6, 0.7 + o * 8], bend: [-0.4, -0.8, 0.9] }, free: { at: [10 - o * 2.4, 25.6 - o * 0.6, -0.7 - o * 8], bend: [-0.4, -0.8, -0.9] }, rest: BY, head: [0.3, 0.3 - b * 1.4, 0], air: [0.3, 0], rise: b > 0.4 ? 0.7 : 0 }); }),
  /** 把灯举过头顶，慢慢地左右摇，像台下的人。手先过去，身子跟着，头最后 */
  sway: cyc(2.4, 16, (q) => { const k = hold(sin(q * TAU), 1.2), b = hold(sin((q - 0.06) * TAU), 1.2), h = hold(sin((q - 0.12) * TAU), 1.2), c = abs(cos(q * TAU)); return pose({ hip: [0, 13 + c * 0.7, -b * 1.8], bank: b * 10, twist: b * 6, L: { at: [1.2, 2.7 + max(0, -b) * 0.6, 1.2], pitch: max(0, -b) * 30 }, R: { at: [0.6, 2.7 + max(0, b) * 0.6, -1.2], pitch: max(0, b) * 30 }, lamp: { at: [2.4, 34.6 - abs(k) * 0.6, 12.2 + k * 1.6], bend: [-0.2, 0.1, 1] }, free: { at: [2.4, 35.4 - abs(k) * 0.8, -9.4 + k * 2.6], bend: [-0.2, 0.1, -1] }, head: [-0.2, 0.3, h * 1.5], air: [0.3, -sin((q - 0.2) * TAU) * 0.6] }); }),
  /** 把灯放到脚边：弯腰、放稳、手松开、直起来。倒着放就是把灯拎起来 */
  setdown: seq(
    [0, STAND],
    [0.12, pose({ hip: [-0.8, 11.6], lean: 14, bank: 8, L: { at: [2, 2.7, 0.8], pitch: 0 }, R: { at: [-0.8, 2.9, -0.6], pitch: 8 }, lamp: { at: [3.4, 14, 8.6] }, free: { at: [-1.4, 15.6, -7.4] }, head: [0, -0.2, 0.4] })],
    [0.24, pose({ hip: [-1.8, 8.8], lean: 25, bank: 13, L: { at: [2.2, 2.7, 0.8], pitch: 0 }, R: { at: [-1.6, 3.2, -0.8], pitch: 22 }, lamp: { at: [2.4, 10.6, 10.4], world: true }, free: { at: [-3, 18, -8.4] }, head: [0.2, -0.5, 0.8] })],
    [0.34, pose({ hip: [-1.8, 8.6], lean: 26, bank: 13, L: { at: [2.2, 2.7, 0.8], pitch: 0 }, R: { at: [-1.6, 3.2, -0.8], pitch: 22 }, lamp: { at: [2.2, 9.9, 10.4], world: true }, free: { at: [-3, 18, -8.4] }, rest: BY, head: [0.2, -0.6, 0.8] })],
    [0.46, pose({ hip: [-1, 11.2], lean: 14, bank: 6, L: { at: [2, 2.7, 0.6], pitch: 0 }, R: { at: [-0.8, 2.9, -0.6], pitch: 10 }, lamp: { at: [4.4, 16.4, 8] }, free: { at: [-0.6, 15.4, -7] }, rest: BY, head: [0.1, -0.1, 0.4] })],
    [0.62, pose({ hip: [0, 13.4], lean: -1, lamp: { at: [1, 13.6, 5.9] }, rest: BY })]),
  // ---------- 做一套操 ----------
  /** 原地踏步：膝盖提到胯那么高，小腿垂着；撑着的那只脚跟着踮起来，换脚的时候沉一下；对面那只手摆到胸口 */
  march: cyc(0.92, 12, (q) => { const k = sin(q * TAU), u = soft(max(0, k)), v = soft(max(0, -k)), e = u + v; return pose({ hip: [0, 12.3 + e * 2.7], lean: 2 - e * 4, bank: -k * 2.4, twist: k * 9, L: { at: [0.8 + u * 2.2, 2.7 + u * 9.6 + v * 1.1, 0], pitch: u * 20 + v * 22 }, R: { at: [0.8 + v * 2.2, 2.7 + v * 9.6 + u * 1.1, 0], pitch: v * 20 + u * 22 }, lamp: { at: [1.4 - k * 7.4, 17.4 + v * 8.4 + u * 0.8, 6.2 - v * 1.4], bend: [-1, -0.5, 0.6] }, free: { at: [1.4 + k * 7.4, 17.4 + u * 8.4 + v * 0.8, -6.2 + u * 1.4], bend: [-1, -0.5, -0.6] }, rest: BY, head: [0, e * 0.5, 0], air: [0.1, -k * 0.2], rise: e < 0.2 ? 0.8 : 0 }); }),
  /** 伸展：前平举，往上，踮起来，两边打开，放下 */
  raise: { len: 2.6, loop: true, keys: [
    [0, pose({ hip: [0, 13], lamp: swing(12, 1), free: swing(12, -1), rest: BY })],
    [0.4, pose({ hip: [-0.3, 13], lean: -2, lamp: { at: [12.4, 26.6, 4] }, free: { at: [12.4, 26.6, -4] }, rest: BY })],
    [0.62, pose({ hip: [-0.3, 13], lean: -2, lamp: { at: [12.4, 27, 4] }, free: { at: [12.4, 27, -4] }, rest: BY })],
    [1, pose({ hip: [0.4, 16], lean: -3, L: { at: [1.4, 5.4, 0.3], pitch: 46 }, R: { at: [0.2, 5.4, -0.3], pitch: 46 }, lamp: REACH(1), free: REACH(-1), rest: BY, head: [-0.3, 0.2, 0] })],
    [1.3, pose({ hip: [0.4, 16.8], lean: -4, L: { at: [1.4, 6, 0.3], pitch: 54 }, R: { at: [0.2, 6, -0.3], pitch: 54 }, lamp: REACH(1, 1.2), free: REACH(-1, 1.2), rest: BY, head: [-0.3, 0.4, 0] })],
    [1.42, pose({ hip: [0.4, 16.6], lean: -4, L: { at: [1.4, 5.8, 0.3], pitch: 52 }, R: { at: [0.2, 5.8, -0.3], pitch: 52 }, lamp: REACH(1, 0.8), free: REACH(-1, 0.8), rest: BY, head: [-0.3, 0.4, 0] })],
    [1.7, pose({ hip: [0, 13.2], lamp: swing(92, 1), free: swing(92, -1), rest: BY })],
    [1.95, pose({ hip: [0, 13], lamp: swing(88, 1), free: swing(88, -1), rest: BY })],
    [2.3, pose({ hip: [-0.4, 12], lean: 3, lamp: swing(20, 1), free: swing(20, -1), rest: BY, rise: 0.5 })],
    [2.6, pose({ hip: [0, 13], lamp: swing(12, 1), free: swing(12, -1), rest: BY })]] },
  /** 体侧：脚分开，一只手叉腰，另一只从旁边画个大圈压过去，压到头停住，还往下再压一小下 */
  sidebend: cyc(2.8, 20, (q) => { const w = sin(q * TAU), k = hold(w, 1.5), press = max(0, sin(q * TAU * 4 - PI / 2)) * (abs(w) > 0.8 ? 1 : 0), a = max(0, k), b = max(0, -k), over = (s, u) => { const m = soft(u); return { at: [mid(2.2, 7.2, m), mid(17.4, 34.4, m), s * mid(7, 13.4, m)], bend: m < 0.3 ? [-0.4, 0.2, s * 1.6] : [0, -0.2, s] }; }; return pose({ hip: [0, 12.7, -k * 1.8], bank: k * 21 + Math.sign(k) * press * 4, L: { at: [0.7, 2.7, 2.6], pitch: 0 }, R: { at: [0.7, 2.7, -2.6], pitch: 0 }, lamp: over(1, b), free: over(-1, a), rest: [2.2, 9.7, 13.6], head: [0, -abs(k) * 0.4, k * 0.8], tip: Math.round(k * 3), air: [0.2, -hold(sin((q - 0.08) * TAU)) * 0.4] }); }),
  /** 体转：两条胳膊平着，跟着腰往左、往右拧；头先转过去，到头了再往里压两下；衣摆和头发晚半拍才甩到 */
  twist: cyc(1.7, 14, (q) => { const w = sin(q * TAU), k = hold(w, 1.18), h = hold(sin((q + 0.06) * TAU), 1.3), e = abs(k), press = abs(w) > 0.78 ? (1 + cos(q * TAU * 4 * 1.0 + PI)) * 0.5 : 0; return pose({ hip: [0, 12.5 + (1 - e) * 0.6 - press * 0.5, -k * 0.8], bank: -k * 3, twist: k * 44 + Math.sign(k) * press * 9, L: { at: [0.7, 2.7, 2.4], pitch: max(0, -k) * 22 }, R: { at: [0.7, 2.7, -2.4], pitch: max(0, k) * 22 }, lamp: { at: [mid(3, 4.6, e), 26.2, 14], bend: [-0.5, -0.5, 1] }, free: { at: [mid(3, 4.6, e), 26.2, -14], bend: [-0.5, -0.5, -1] }, rest: [2.2, 9.7, 13.6], head: [0, 0, h * 0.8], turn: Math.round(h * 2.4), air: [0.2, -hold(sin((q - 0.16) * TAU), 1.1) * 1.3] }); }),
  /** 开合跳 */
  jack: cyc(0.84, 12, (q) => { const h = q < 0.5 ? q * 2 : 2 - q * 2, u = soft(h), up = abs(sin(q * TAU)); return pose({ hip: [0, mid(12.4, 11.6, u) + up * 4.2], lean: 1, L: { at: [0.8, 2.7 + up * 3.2, 0.2 + u * 3.6], pitch: up * 34 }, R: { at: [0.8, 2.7 + up * 3.2, -0.2 - u * 3.6], pitch: up * 34 }, lamp: swing(14 + u * 146, 1, 1.2), free: swing(14 + u * 146, -1, 1.2), rest: [2.2, 9.7, 13.6], rise: q % 0.5 < 0.25 ? -0.5 : 1.3, head: [0, 0, 0], air: [0.1, 0] }); }),
  // ---------- 出门回来 ----------
  /** 从背后变出来，一下举得高高的给你看：先往下一沉，窜到踮着脚，再落稳，歪头等你夸（学自动森：捞到东西，转过来正对着你举起来，停住） */
  offer: seq(
    [0, pose({ hip: [0, 13], lean: 2, free: { at: [-4.2, 17.4, -3], bend: [-1, -0.3, -1] }, head: [0, 0, 0.5] })],
    [0.2, pose({ hip: [-0.2, 11.4], lean: 7, bank: 4, free: { at: [-2.6, 16.6, -7.4], bend: [-1, -0.2, -1] }, head: [0.2, -0.5, 0.4] })],
    [0.32, pose({ hip: [0.3, 15.8], lean: -2, bank: 5, L: { at: [1.4, 4.4, 0.4], pitch: 38 }, R: { at: [-0.6, 4.6, -0.4], pitch: 42 }, free: { at: [5, 37.4, -9.4], bend: [-0.2, -0.2, -1] }, head: [-0.2, 0.4, 0.3], rise: -0.4 })],
    [0.44, pose({ hip: [0.3, 14.8], lean: -3, bank: 6, L: { at: [1.4, 3.6, 0.4], pitch: 26 }, R: { at: [-0.6, 3.8, -0.4], pitch: 30 }, free: { at: [5, 36.4, -10], bend: [-0.2, -0.2, -1] }, head: [-0.2, 0.3, 0.4], rise: 0.6 })],
    [0.6, pose({ hip: [0, 12.8], lean: -1, bank: 5, free: { at: [5, 35, -10.2], bend: [-0.2, -0.2, -1] }, head: [0, -0.2, 0.2] })],
    [0.8, pose({ hip: [0, 13.2], lean: -1, bank: 5, free: { at: [5, 35.6, -10.2], bend: [-0.2, -0.2, -1] }, head: [0, 0, -0.5], tip: -1 })]),
  /** 举着，一颠一颠的，等你看清楚 */
  show: cyc(0.7, 6, (q) => { const b = sin(q * TAU); return pose({ hip: [0, 13.2 + max(0, b) * 1.1], lean: -1, bank: 5, L: { at: [1.8, 2.7 + max(0, b) * 0.6, 0.4], pitch: max(0, b) * 16 }, R: { at: [-0.4, 2.7 + max(0, b) * 0.6, -0.4], pitch: max(0, b) * 20 }, free: { at: [5, 35.6 + b * 0.7, -10.2], bend: [-0.2, -0.2, -1] }, head: [0, -max(0, sin((q - 0.12) * TAU)) * 0.3, -0.5], tip: -1, air: [0.3, sin((q - 0.2) * TAU) * 0.3] }); }),
  /** 高兴得跳起来：蹲一下，蹬起来，两只手全举着，落下来颠一颠 */
  cheer: seq(
    [0, pose({ hip: [-0.4, 10.4], lean: 13, lamp: { at: [0, 15.6, 8.4] }, free: { at: [-1.4, 15.4, -8.4] }, head: [0.2, -0.4, 0], rise: 0.6 })],
    [0.08, pose({ hip: [-0.1, 13.2], lean: 4, L: { at: [0.8, 3, 0.4], pitch: 12 }, R: { at: [-0.4, 3, -0.4], pitch: 14 }, lamp: swing(58, 1, 3), free: swing(64, -1, 3), rise: -0.4 })],
    [0.16, pose({ hip: [0.2, 17.6], lean: -2, L: { at: [0.8, 6.2, 0.6], pitch: 54 }, R: { at: [-0.8, 6.8, -0.6], pitch: 58 }, lamp: swing(118, 1, 2), free: swing(126, -1, 2), rise: -0.8 })],
    [0.28, pose({ hip: [0, 23.4], lean: -5, L: { at: [-2.6, 15.8, 1], pitch: 74 }, R: { at: [1.6, 13.4, -1], pitch: 46 }, lamp: swing(152, 1, 2), free: swing(158, -1, 2), head: [-0.2, 0.4, 0], rise: 0.4 })],
    [0.4, pose({ hip: [0, 20.6], lean: 0, L: { at: [0.6, 10.6, 0.8], pitch: 30 }, R: { at: [1.4, 10.4, -0.8], pitch: 26 }, lamp: swing(146, 1, 2), free: swing(152, -1, 2), rise: 1.8 })],
    [0.49, pose({ hip: [-0.8, 10], lean: 14, L: { at: [1.8, 2.7, 0.7], pitch: 0 }, R: { at: [-0.6, 2.7, -0.7], pitch: 6 }, lamp: swing(122, 1, 3), free: swing(130, -1, 3), head: [0.2, -0.4, 0], rise: 1.2 })],
    [0.6, pose({ hip: [-0.3, 12.4], lean: 5, lamp: swing(78, 1, 3), free: swing(86, -1, 3), rise: 0.4 })],
    [0.72, pose({ hip: [0, 13.9], lean: -2, L: { at: [1.8, 2.9, 0.3], pitch: 8 }, R: { at: [-0.4, 2.9, -0.3], pitch: 10 }, lamp: swing(40, 1, 2), free: swing(46, -1, 2) })],
    [0.9, STAND]),
  // ---------- 闲下来做的小事 ----------
  /** 坐着看书：膝盖支起来，书靠在腿上；过一会儿翻一页 */
  book: cyc(4.4, 14, (q) => { const b = sin(q * TAU), p = q > 0.55 && q < 0.8 ? sin(((q - 0.55) / 0.25) * PI) : 0; return pose({ hem: POOL, hip: [-3, 3.2], lean: 5 + b * 0.8, ...LOTUS, lamp: { at: [8.6, 20.6, 2.8], bend: [-0.6, -0.8, 0.8] }, free: { at: [8.6 + p * 0.8, 20.6 + p * 2, -2.8 + p * 4.6], bend: [-0.6, -0.8, -0.8] }, rest: [1.4, 9.7, 9.8], head: [1, -1.6 - p * 0.3, 0], air: [0.15, 0] }); }),
  /** 喝口热水：捧起来，吹一吹，仰头喝一口，舒服地松一口气 */
  sip: seq(
    [0, pose({ hip: [0, 13], free: { at: [6.4, 21.6, -3.4], bend: [-0.4, -1, -0.6] }, head: [0.3, -0.4, 0] })],
    [0.45, pose({ hip: [0, 13], lean: 2, free: { at: [7.6, 26, -1.2], bend: [-0.2, -1, -0.7] }, head: [0.7, -0.6, 0], shrug: 0.4 })],
    [0.85, pose({ hip: [0, 13], lean: 3, free: { at: [7.8, 26.2, -1.2], bend: [-0.2, -1, -0.7] }, head: [0.9, -0.8, 0], shrug: 0.7 })],
    [1.2, pose({ hip: [-0.2, 13.4], lean: -5, free: { at: [7.4, 28.8, -0.8], bend: [-0.2, -1, -0.7] }, head: [-0.3, 0.2, 0], shrug: 0.8 })],
    [1.75, pose({ hip: [-0.3, 13.6], lean: -9, free: { at: [7.2, 30, -0.6], bend: [-0.2, -1, -0.7] }, head: [-0.6, 0.5, 0], shrug: 0.9 })],
    [2.1, pose({ hip: [0, 12.6], lean: 4, free: { at: [7.2, 23, -2.6], bend: [-0.3, -1, -0.7] }, head: [0.4, -0.6, 0], shrug: -0.8 })],
    [2.8, pose({ hip: [0, 13], lean: 1, free: { at: [6.4, 21.6, -3.4], bend: [-0.4, -1, -0.6] }, head: [0.2, -0.3, 0] })]),
  /** 擦灯：把灯提到胸口，袖子在玻璃上来回蹭 */
  polish: cyc(0.62, 6, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return pose({ hip: [0, 12.9], lean: 5, bank: 2, lamp: { at: [8.8, 27.4, 5.2], bend: [0, -0.8, 1], grip: 'fist' }, free: { at: [10.2, 20.6 + k * 2, 2.8 - k * 1.5 + c * 0.6], bend: [-0.2, -0.6, -1] }, head: [0.7, -1, 1.1], shrug: 0.3, air: [0.2, 0] }); }),
  /** 抛石子：手一沉，往上一送，仰头看它，接住，手跟着往下让一让 */
  toss: { len: 1, loop: true, keys: [
    [0, pose({ hip: [0, 12.4], lean: 2, free: { at: [5.2, 19, -9.8], bend: [-0.6, -0.8, -0.6] }, head: [0.2, -0.4, -0.9] })],
    [0.12, pose({ hip: [0.1, 13.9], lean: -2, L: { at: [1.8, 3, 0.4], pitch: 10 }, R: { at: [-0.4, 3, -0.4], pitch: 14 }, free: { at: [5.4, 27.6, -11.2], bend: [-0.4, -1, -0.6] }, head: [-0.2, 0.3, -0.9] })],
    [0.26, pose({ hip: [0, 13.2], lean: -3, free: { at: [5.2, 22.6, -10.4], bend: [-0.5, -0.9, -0.6] }, head: [-0.4, 0.5, -0.9], lift: 1 })],
    [0.6, pose({ hip: [0, 13.2], lean: -3, free: { at: [5.4, 23.6, -10.4], bend: [-0.5, -0.9, -0.6] }, head: [-0.4, 0.5, -0.9], lift: 1 })],
    [0.76, pose({ hip: [0, 13], lean: 0, free: { at: [5.6, 24, -10.2], bend: [-0.5, -0.9, -0.6] }, head: [0, 0, -0.9] })],
    [0.86, pose({ hip: [0, 12], lean: 4, free: { at: [5, 18, -9.6], bend: [-0.6, -0.8, -0.6] }, head: [0.3, -0.7, -0.9] })],
    [1, pose({ hip: [0, 12.4], lean: 2, free: { at: [5.2, 19, -9.8], bend: [-0.6, -0.8, -0.6] }, head: [0.2, -0.4, -0.9] })]] },
  /** 石子砸脑袋上了：缩着脖子揉头 */
  rubhead: cyc(0.5, 6, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return pose({ hip: [0, 12.2], lean: 5, bank: 6, free: { at: [5.4 + c * 0.4, 32.4 + c * 1.2, -8.6 + k * 1.1], bend: [-0.3, -0.7, -1], grip: 'open' }, shrug: 1.4, head: [-1, -2.2, 1.2 - k * 0.3], air: [0.1, k * 0.2] }); }),
  /** 一把抓过去：先蹲一下，蹿起来，手在头顶一合，攥着收到脸跟前 */
  snatch: seq(
    [0, pose({ hip: [-0.4, 11.2], lean: 10, free: { at: [-1, 17.4, -8.4] }, head: [0.2, 0.3, -0.6], lift: 1 })],
    [0.1, pose({ hip: [0.6, 16.2], lean: -3, bank: 5, L: { at: [1.2, 5, 0.4], pitch: 46 }, R: { at: [-1.6, 5.8, -0.4], pitch: 54 }, free: { at: [7, 38, -9.6] }, head: [-0.2, 0.4, 0.4], lift: 1, rise: -0.6 })],
    [0.18, pose({ hip: [0.8, 17.4], lean: -2, bank: 6, L: { at: [1.2, 6, 0.4], pitch: 52 }, R: { at: [-3, 8, -0.4], pitch: 60 }, free: { at: [9, 39, -4.4] }, head: [-0.2, 0.4, 0.4], lift: 1 })],
    [0.3, pose({ hip: [-0.4, 11], lean: 10, L: { at: [2, 2.7, 0.6], pitch: 0 }, R: { at: [-1, 2.8, -0.6], pitch: 10 }, free: { at: [9.4, 28, -2.4] }, head: [0.4, -0.5, 0], rise: 1.3 })],
    [0.46, pose({ hip: [0, 13], lean: 4, free: { at: [8.6, 26, -1.8], bend: [-0.2, -1, -0.6] }, head: [0.8, -0.9, -0.3] })]),
  /** 攥着的手慢慢张开，看它飞走：低头凑近看，手往前送，头跟着抬起来 */
  peep: seq(
    [0, pose({ hip: [0, 13], lean: 4, free: { at: [8.6, 26, -1.8], bend: [-0.2, -1, -0.6] }, head: [0.8, -0.9, -0.3] })],
    [0.4, pose({ hip: [0, 12.7], lean: 7, free: { at: [8.4, 26, -1.8], bend: [-0.2, -1, -0.6] }, head: [1.2, -1.2, -0.6] })],
    [0.75, pose({ hip: [0, 12.7], lean: 7, free: { at: [8.4, 26, -1.8], bend: [-0.2, -1, -0.6] }, head: [1.2, -1.2, 0.3] })],
    [1.05, pose({ hip: [0, 13], lean: 3, free: { at: [10.4, 25.6, -3.4], bend: [-0.3, -1, -0.6] }, head: [0.4, -0.5, -0.4] })],
    [1.4, pose({ hip: [0.1, 13.4], lean: -2, free: { at: [10, 29.6, -5], bend: [-0.3, -1, -0.6] }, head: [-0.3, 0.4, -0.4], lift: 1 })],
    [2, pose({ hip: [0, 13.2], lean: -2, free: { at: [5, 20, -6.4], bend: [-0.4, -1, -0.6] }, head: [-0.3, 0.4, -0.3], lift: 1 })]),
  // ---------- 每身衣服一个 ----------
  /** 雨天：伸出手，看有没有雨点 */
  palm: cyc(1.5, 6, (q) => { const k = q < 0.25 ? sin((q / 0.25) * PI) : 0; return pose({ hip: [0, 13], lean: 1, bank: -5, free: { at: [6.4, 26.4 - k * 1.6, -12.4], bend: [-0.3, -1, -0.5] }, head: [0, 0.3 - k * 0.6, -1.2], tip: -1, lift: 1, air: [0.3, 0] }); }),
  /** 夏天：拿手扇风，衣领拎一拎 */
  fan: cyc(0.3, 4, (q) => { const k = cos(q * TAU); return pose({ hip: [0, 13.1], lean: -4, bank: 2, free: { at: [8.4, 28 + k * 0.6, -5.4 + k * 2.4], bend: [0, -1, -0.5] }, head: [-0.3, 0.2, 0.7], shrug: -0.4, air: [0.35, k * 0.25] }); }),
  /** 睡觉那身：低下头，拿袖子揉一只眼睛。头大胳膊短，够不着，所以是头去就手 */
  rubeye: cyc(0.8, 6, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return pose({ hip: [0, 12.6], bank: -4 + k, free: { at: [10.4, 34 + c * 0.6, -2.1 + k * 0.9], bend: [0.8, -0.8, -1] }, lamp: { at: [2.6, 15.6, 6.8] }, shrug: 2, head: [0.2, -3, -0.8 + k * 0.4], air: [0.1, 0] }); }),
  /** 出远门：踮着脚，举个小望远镜往远处望（手搭在眉毛上会被头发挡住，看不见） */
  scan: cyc(2, 4, (q) => { const k = sin(q * TAU); return pose({ hip: [0.2, 14 + k * 0.3], lean: 2, L: { at: [1.8, 3.4, 0.4], pitch: 20 }, R: { at: [-0.4, 3.4, -0.4], pitch: 22 }, free: { at: [9.4, 31, -0.6], bend: [0.2, -0.8, -1] }, head: [0.3, 0, 0.3], air: [0.8, 0.2] }); }),
  // ---------- 手上的活干完了、停得太靠边 ----------
  /** 把东西放下：弯下腰，往前一送，直起来 */
  place: seq(
    [0, pose({ hip: [0, 13], lean: 6, free: { at: [6, 35, -8.6] }, head: [0, 0, 0] })],
    [0.12, pose({ hip: [-1.4, 11.2], lean: 24, L: { at: [2.4, 2.7, 0.4], pitch: 0 }, R: { at: [-2, 3.2, -0.4], pitch: 22 }, lamp: { at: [-0.6, 16.6, 7.6] }, free: { at: [11, 22, -4.6] }, head: [0, -0.4, 0], air: [-0.1, 0] })],
    [0.22, pose({ hip: [-2.4, 9.6], lean: 36, L: { at: [2.4, 2.7, 0.4], pitch: 0 }, R: { at: [-2, 3.2, -0.4], pitch: 26 }, lamp: { at: [-1.4, 17, 8] }, free: { at: [10.4, 9.4, -4], world: true }, head: [-0.8, -0.2, 0], air: [-0.2, 0] })],
    [0.32, pose({ hip: [-2, 10], lean: 32, L: { at: [2.4, 2.7, 0.4], pitch: 0 }, R: { at: [-1.6, 3.1, -0.4], pitch: 22 }, lamp: { at: [-1, 17, 8] }, free: { at: [8, 16, -6] }, head: [-0.6, -0.1, 0], air: [0.1, 0] })],
    [0.46, pose({ hip: [-0.2, 13.2], lean: 3, lamp: { at: [3.8, 15.8, 6.2] }, free: { at: [4, 17.6, -6.8] }, head: [0, 0.2, 0] })],
    [0.56, STAND]),
  /** 停在边上收不住：踮在边沿，两条胳膊抡圈，身子一会儿出去一会儿回来 */
  teeter: cyc(0.52, 8, (q) => { const a = q * TAU, wheel = (t, s) => ({ at: [1 + sin(t) * 9.6, 26.6 - cos(t) * 11, s * (6.6 + 2.6 * abs(sin(t)))], bend: [-0.3, -0.3, s] }); return pose({ hip: [1.4 - sin(a) * 0.7, 13.8], lean: 11 - sin(a) * 8, bank: cos(a) * 3, L: { at: [0.8, 3.6, 0.2], pitch: 26 }, R: { at: [-3 - sin(a) * 0.8, 5 + sin(a) * 1.3, -0.2], pitch: 46 }, lamp: wheel(a, 1), free: wheel(a + PI, -1), head: [0.2 - sin(a) * 0.3, 0.2, 0], air: [-0.4, cos(a) * 0.4], rise: 0.6 }); }),
};
