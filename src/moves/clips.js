// 一次性的动作：每一段是几个关键姿势，中间自己补。时间按秒写，姿势怎么写看 take.js。
import { gait } from './gait.js'; import { turner } from './take.js';
const { sin, cos, PI, max, min, abs, floor, atan2 } = Math, TAU = 2 * PI, RAD = PI / 180;
const num = (v) => typeof v === 'number', clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
/** 两个姿势中间：数一个一个补，别的（true、null）跟着近的那个 */
export const blend = (a, b, t) => { if (num(a) && num(b)) return a + (b - a) * t; if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => blend(v, b[i], t)); if (a && b && typeof a === 'object' && typeof b === 'object') return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, k in a && k in b ? blend(a[k], b[k], t) : t < 0.5 ? a[k] ?? b[k] : b[k] ?? a[k]])); return t < 0.5 ? a : b; };
/** 站着的样子，别的姿势都从它改起 */
export const STAND = { hip: [0, 13.2], lean: 0, bank: 0, twist: 0, L: { at: [1.8, 2.7, 0.4], pitch: 0 }, R: { at: [-0.4, 2.7, -0.4], pitch: 0 }, lamp: { at: [3.6, 15.6, 6] }, free: { at: [1, 13.4, -5.9] }, head: [0, 0, 0], air: [0.35, 0], hem: [0, 0, 0, 0], phase: 0, go: 0, rise: 0 };
/** 坐在地上，衣摆铺开一圈 */
export const POOL = [0, 0, 0, 0.26];
/** 盘着腿：膝盖往两边撇开，脚收在当中 */
export const LOTUS = { L: { at: [3.4, 2.7, 0.2], pitch: 0, out: -2.6, knee: 6.4 }, R: { at: [3.4, 2.7, -0.2], pitch: 0, out: 2.6, knee: -6.4 } };
export const pose = (o) => ({ ...STAND, ...o });
/** 左右脚对调：同一段动作，另一只脚在前 */
export const swap = (p) => ({ ...p, L: p.R, R: p.L });
/** 照镜子：左右全对调。拿左手撑着翻窗用的 */
export const mirror = (p) => { const f = (h) => h && { ...h, at: [h.at[0], h.at[1], -h.at[2]], ...(h.bend ? { bend: [h.bend[0], h.bend[1], -h.bend[2]] } : {}) }, g = (q) => q && { ...q, at: [q.at[0], q.at[1], -(q.at[2] ?? 0)], out: -(q.out ?? 0) }; return { ...p, left: true, hip: [p.hip[0], p.hip[1], -(p.hip[2] ?? 0)], bank: -p.bank, twist: -p.twist, L: g(p.R), R: g(p.L), lamp: f(p.free), free: f(p.lamp), head: [p.head[0], p.head[1], -p.head[2]], air: [p.air[0], -p.air[1]], ...(p.hem ? { hem: [p.hem[0], p.hem[1], -p.hem[2], p.hem[3]] } : {}), ...(p.tip ? { tip: -p.tip } : {}) }; };
const cyc = (len, n, fn) => ({ len, loop: true, keys: Array.from({ length: n + 1 }, (_, i) => [(len * i) / n, fn(i / n, i % n)]) });
export const CLIPS = {
  /** 急刹：前脚跟蹬出去顶住，人往后坐，空着的手甩到旁边找平衡，衣服头发还在往前冲 */
  skid: { len: 0.2, keys: [
    [0, pose({ hip: [-0.6, 12.2], lean: 2, L: { at: [6.6, 3.6], pitch: -14 }, R: { at: [-5.2, 3.4], pitch: 34 }, lamp: { at: [6.2, 17.2, 6.6] }, free: { at: [2.4, 16.6, -8.4] }, air: [0.5, 0], go: 0.8 })],
    [0.05, pose({ hip: [-2.4, 10.8], lean: -14, bank: -3, L: { at: [6.8, 2.9], pitch: -22 }, R: { at: [-4.4, 2.7], pitch: 18 }, lamp: { at: [8.2, 19.6, 7] }, free: { at: [3.4, 21.6, -12.4] }, head: [1.8, 0.4, 0], air: [-0.7, 0.1], go: 0.6 })],
    [0.12, pose({ hip: [-3.2, 9.8], lean: -19, bank: -4, L: { at: [6.4, 2.9], pitch: -24 }, R: { at: [-4.2, 2.7], pitch: 10 }, lamp: { at: [8.8, 21, 7.2] }, free: { at: [2.4, 24, -13] }, head: [2.6, 0.5, 0], air: [-1.1, 0.14], go: 0.5 })],
    [0.2, pose({ hip: [-2.4, 10.2], lean: -12, bank: -2, L: { at: [5.8, 2.8], pitch: -12 }, R: { at: [-3.6, 2.7], pitch: 6 }, lamp: { at: [7.6, 19, 6.9] }, free: { at: [3.2, 20.4, -11.4] }, head: [1.9, 0.3, 0], air: [-0.8, 0], go: 0.4 })]] },
  /** 刹住以后收回来：身子往前晃一下，再往回找一点，脚收拢，站直 */
  settle: { len: 0.36, keys: [
    [0, pose({ hip: [-1.2, 11], lean: -6, L: { at: [4.6, 2.8], pitch: -4 }, R: { at: [-2.8, 2.7], pitch: 8 }, lamp: { at: [6.4, 16.8, 6.4] }, free: { at: [3.4, 17.4, -9.4] }, head: [0.6, 0, 0], air: [-0.5, 0], go: 0.3 })],
    [0.1, pose({ hip: [1, 12.2], lean: 10, L: { at: [3, 2.7], pitch: 0 }, R: { at: [-2.2, 3.2], pitch: 28 }, lamp: { at: [2.4, 14.6, 6.3] }, free: { at: [-1.6, 14.8, -7.2] }, head: [0.4, -0.3, 0], air: [-0.3, 0], go: 0.2 })],
    [0.21, pose({ hip: [-0.2, 13.1], lean: -2, L: { at: [1.8, 2.7], pitch: 0 }, R: { at: [-0.2, 3.2], pitch: 12 }, lamp: { at: [4.6, 16, 6] }, free: { at: [2, 13.8, -6.3] }, air: [0.6, 0], go: 0.1 })],
    [0.36, STAND]] },
  /** 掉头：蹲低，两脚撑开，空着的手甩在外面 */
  pivot: { len: 0.08, keys: [
    [0, pose({ hip: [-0.6, 9.8], lean: 8, bank: -6, twist: 18, L: { at: [4.2, 2.7], pitch: 0 }, R: { at: [-4.6, 3.3], pitch: 26 }, lamp: { at: [4.8, 18, 8] }, free: { at: [0.4, 21, -11.6] }, head: [0.6, -0.3, 0], air: [0.2, 0.7], go: 0.4 })],
    [0.08, pose({ hip: [0.2, 9.6], lean: 19, twist: 6, L: { at: [4.4, 2.7], pitch: 0 }, R: { at: [-5.6, 3.6], pitch: 36 }, lamp: { at: [3.6, 16.4, 7.2] }, free: { at: [4.6, 18, -8.4] }, head: [0.2, -0.3, 0], air: [0.5, 0.3], go: 0.5 })]] },
  /** 蹬地起步：压低，后腿蹬直，膝盖提起来，人往前扑 */
  launch: { len: 0.13, keys: [
    [0, pose({ hip: [0.4, 9.8], lean: 26, L: { at: [3.6, 2.7], pitch: 0 }, R: { at: [-5.6, 3.6], pitch: 38 }, lamp: { at: [2.4, 15.2, 6.8] }, free: { at: [5.2, 18.4, -6.8] }, head: [-0.4, 0, 0], air: [0.5, 0], go: 0.6 })],
    [0.065, pose({ hip: [2.4, 12], lean: 34, L: { at: [6.6, 6.8], pitch: 8 }, R: { at: [-7.4, 4.4], pitch: 58 }, lamp: { at: [1.6, 15.4, 7] }, free: { at: [6.2, 20.6, -6] }, head: [-1.4, 0.8, 0], air: [1.1, 0], go: 0.9 })],
    [0.13, pose({ hip: [2, 13.6], lean: 27, L: { at: [8.8, 7], pitch: 0 }, R: { at: [-7.8, 8.4], pitch: 74 }, lamp: { at: [4, 17.6, 6.8] }, free: { at: [2.6, 17.4, -7] }, head: [-1.2, 0.8, 0], air: [1.4, 0], go: 1 })]] },
  /** 踮脚够那点光：踮高，一只脚离了地，指尖再往上送一点，晃一下，踩回来 */
  tiptoe: { len: 1.5, loop: true, keys: [[0, 0, 0], [0.3, 0.6, 0], [0.55, 1, 1], [0.8, 0.9, 1], [1, 1.1, 0.9], [1.25, 0.2, 0], [1.5, 0, 0]].map(([t, k, up]) => [t, pose({ hip: [0.5, 14.6 + k * 1.2, 0.3 + up * 0.5], lean: -1 - k * 2, bank: 4 + k * 5, L: { at: [1.2, 3, 0.2], pitch: 28 + k * 16 }, R: { at: [-0.6 - up * 3.4, 3 + up * 3.2, -0.2], pitch: 28 + k * 16 + up * 12 }, lamp: { at: [1.4, 15 + k * 1.2, 7.8 + k * 1.2] }, free: { at: [4.6 - k * 0.6, 36 + k * 3, -9.6 + k * 0.6] }, head: [-0.2, 0.2 * k, 0.5 + k * 0.5], air: [0.35, 0] })]) },
  /** 点一下：蹲一下就蹬起来，手拍到那点光，落下来腿一弯 */
  tap: { len: 0.4, keys: [
    [0, pose({ hip: [-0.4, 10.8], lean: 12, L: { at: [1.8, 2.7, 0.4], pitch: 4 }, R: { at: [-0.8, 3, -0.4], pitch: 14 }, lamp: { at: [1.2, 15, 7.4] }, free: { at: [-2, 14.8, -7.4] }, air: [0.3, 0], rise: -0.3 })],
    [0.05, pose({ hip: [0.6, 16.6], lean: -3, bank: 5, L: { at: [0.8, 5.6, 0.3], pitch: 58 }, R: { at: [-1.4, 6.4, -0.3], pitch: 62 }, lamp: { at: [0.8, 14.6, 8] }, free: { at: [5, 34, -8.6] }, air: [0.2, 0], rise: -0.8 })],
    [0.1, pose({ hip: [0.8, 24], lean: -6, bank: 11, L: { at: [0.4, 12.6, 0.4], pitch: 62 }, R: { at: [-3.4, 15.4, -0.4], pitch: 70 }, lamp: { at: [0.4, 15.6, 9] }, free: { at: [4, 39.6, -8.2] }, head: [-0.2, 0.2, 0.8], air: [0.2, 0], rise: -0.6 })],
    [0.17, pose({ hip: [0.6, 25.4], lean: 4, bank: 6, L: { at: [2.4, 16.2, 0.4], pitch: 34 }, R: { at: [-3, 17.4, -0.4], pitch: 56 }, lamp: { at: [1, 18.6, 9.8] }, free: { at: [7.6, 35, -7.4] }, air: [0.3, 0], rise: 0.6 })],
    [0.24, pose({ hip: [0.2, 19], lean: 7, L: { at: [2.4, 9, 0.5], pitch: 12 }, R: { at: [-1.4, 9.8, -0.5], pitch: 26 }, lamp: { at: [2.6, 23, 9.6] }, free: { at: [5.4, 26, -9.8] }, air: [0.3, 0], rise: 2 })],
    [0.3, pose({ hip: [-0.8, 9.6], lean: 15, L: { at: [2.2, 2.7, 0.6], pitch: 0 }, R: { at: [-1.4, 3, -0.6], pitch: 16 }, lamp: { at: [4.6, 16.4, 8.4] }, free: { at: [3, 14, -8.6] }, head: [0.3, -0.4, 0], air: [0.35, 0], rise: 0.9 })],
    [0.4, pose({ hip: [0, 13.4], lean: 1 })]] },
  /** 要被拎起来了：手已经抓住光，身子还没跟上，整个人拉长 */
  yank: { len: 0.12, keys: [
    [0, () => dangle(0, 0, 0, { long: 1 })], [0.12, () => dangle(0, 0, 0, { long: 0.35 })]] },
  /** 松手往下掉：胳膊还举着，衣服头发全往上飘，腿在找地 */
  fall: { len: 0.1, keys: [
    [0, pose({ hip: [-0.4, 17], lean: 2, bank: 6, L: { at: [1.6, 6, 0.5], pitch: 34 }, R: { at: [-2, 7.4, -0.6], pitch: 44 }, lamp: { at: [2, 22, 10] }, free: { at: [3, 38, -9.4] }, air: [0.2, 0], rise: 1.6 })],
    [0.1, pose({ hip: [-0.8, 16], lean: 4, L: { at: [3.2, 5.6, 0.6], pitch: 6 }, R: { at: [-1.6, 6.4, -0.8], pitch: 18 }, lamp: { at: [2, 26, 11] }, free: { at: [2.4, 30, -11.6] }, air: [0.2, 0], rise: 2.6 })]] },
  /** 甩得太快，跑不过来：一把抓住光，整个人被拽得飞起来。side 是从侧面看几成，front 是正面几成：侧面横着飘；正面斜挂着；背对着的时候手要举到头旁边，不然看不见 */
  fly: { len: 0.4, loop: true, keys: [0, 1, 2, 3, 4].map((i) => { const k = [1, 0, -1, 0, 1][i], f = [0, 1, 0, -1, 0][i]; return [i * 0.1, (side, front = 0) => { const m = (a, b) => a + (b - a) * side, up = max(0, -front); return pose({ hip: [-4, 22 + f * 0.7], lean: m(34, 60), bank: f * 4 + up * 6, L: { at: [m(-12.4, -15.4), m(24.4, 20.6) + k * 2.4, 0.9 + (1 - side) * 1.4], pitch: 84 + k * 10 }, R: { at: [m(-11.6, -14.6), m(23.4, 19.4) - k * 2.4, -0.9 - (1 - side) * 1.4], pitch: 84 - k * 10 }, lamp: { at: [m(-1.4, -3.4), m(15.4, 15) + f, 8.6] }, free: up > 0.3 ? { at: [9, 40, -11], world: true } : { at: [m(13, 19.4), m(25, 28.4), m(-3.4, -4.6)], world: true, bend: [-0.2, -1, -0.4] }, head: [m(-1, -4.6), m(0.6, 3.2), 0], air: [1.5, f * 0.35], go: 1, phase: i / 4, rise: 0.4 + 0.5 * f }); }]; }) },
  /** 从半空落地：脚先探下去，着地一蹲到底，一只手往下按一下，再起来 */
  land: { len: 0.34, keys: [
    [0, pose({ hip: [-1.4, 15.4], lean: 8, L: { at: [3.8, 5.4, 0.6], pitch: -6 }, R: { at: [-1.6, 6.4, -0.6], pitch: 18 }, lamp: { at: [2, 25, 11] }, free: { at: [2.4, 28, -11.4] }, air: [0.3, 0], rise: 2.2, go: 0.6 })],
    [0.06, pose({ hip: [-2, 8.6], lean: 24, L: { at: [3.2, 2.7, 1], pitch: 0 }, R: { at: [-2.4, 3.2, -1], pitch: 24 }, lamp: { at: [4.4, 18.4, 9.6] }, free: { at: [6, 15.4, -8.6] }, head: [0.2, -0.2, 0], air: [-0.3, 0], rise: 1.7, go: 0.4 })],
    [0.14, pose({ hip: [-2.4, 6.8], lean: 32, L: { at: [3, 2.7, 1.1], pitch: 0 }, R: { at: [-2.6, 3.2, -1.1], pitch: 28 }, lamp: { at: [4.6, 19, 9.6] }, free: { at: [6.4, 14, -5.6] }, head: [-0.6, 0.2, 0], air: [-0.3, 0], rise: 0.5, go: 0.2 })],
    [0.24, pose({ hip: [-1.4, 10.8], lean: 16, L: { at: [2.4, 2.7, 0.7], pitch: 0 }, R: { at: [-1.4, 3, -0.7], pitch: 14 }, lamp: { at: [4.4, 15, 7] }, free: { at: [2.8, 13.8, -7.4] }, air: [0.3, 0], go: 0.1 })],
    [0.34, pose({ hip: [0, 13.3], lean: 0 })]] },
  /** 蹲下来，拿手指头在地上画圈。灯搁在旁边 */
  crouch: cyc(1.2, 8, (q) => { const a = q * TAU; return pose({ hip: [-2.6, 6.6], lean: 44, L: { at: [2.6, 2.7, 1.2], pitch: 0 }, R: { at: [-1.6, 3.4, -1.2], pitch: 30 }, rest: [2, 9.7, 9.4], lamp: { at: [2.8, 10.4, 4.2], world: true }, free: { at: [8.6 + cos(a) * 1.3, 4.2, -3.6 + sin(a) * 1.5], world: true, bend: [-0.6, 0.2, -1] }, head: [-2.6, 1.4 + 0.3 * sin(a), 0], air: [0.2, 0] }); }),
  /** 坐下来，两条腿伸着，手搭在腿上，脚尖左一下右一下，身子跟着晃 */
  /** 坐着听歌：人往后靠一点，一只脚尖跟着拍子一下一下地点，头跟着轻轻晃 */
  tune: cyc(1.2, 12, (q) => { const p = (q * 2) % 1, up = p < 0.2 ? 1 - p / 0.2 : p > 0.55 ? ease((p - 0.55) / 0.45) : 0, k = sin(q * TAU); return pose({ hem: POOL, hip: [-3, 3.4], lean: -5 + (1 - up) * 1.4, bank: k * 2.8, L: { at: [8.4, 3, 1.9], pitch: -36, out: 0.8 + k * 0.5 }, R: { at: [3, 2.7 + up * 0.3, -1.5], pitch: 0 - up * 26 }, lamp: { at: [-3.2, 13.6, 7.6], bend: [-1, 0.2, 1] }, rest: [2.4, 9.7, 9.4], free: { at: [7, 19.2 - (1 - up) * 0.4, -3.6], bend: [0, -0.4, -1] }, head: [0.5, -0.3 - (1 - up) * 0.6, sin((q - 0.06) * TAU) * 1.2], air: [0.2, -sin((q - 0.14) * TAU) * 0.3] }); }),
  sit: cyc(1.8, 8, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return pose({ hem: POOL, hip: [-3, 3.2], lean: -12 + c * 0.8, bank: k * 1.6, L: { at: [8.4, 3, 2.4], pitch: -36 + k * 20, out: 0.9 + k * 0.9 }, R: { at: [7.8, 3, -2.4], pitch: -36 - k * 20, out: -0.9 + k * 0.9 }, lamp: { at: [-3.4, 13, 7.6], bend: [-1, 0.2, 1] }, rest: [2.4, 9.7, 9.4], free: { at: [-3.4, 13, -7.6], bend: [-1, 0.2, -1] }, head: [0.6, -0.2, k * 0.7], air: [0.2, 0] }); }),
  /** 抱着膝盖睡着了，头靠在膝盖上，一起一伏 */
  sleep: cyc(3, 6, (q) => { const k = 0.5 - 0.5 * cos(q * TAU); return pose({ hem: POOL, hip: [-3, 3.2], lean: 14 - k * 3, chest: k * 0.4, L: { at: [2.6, 2.7, 1.6], pitch: 0 }, R: { at: [2.2, 2.7, -1.6], pitch: 0 }, lamp: { at: [6.8, 17.2, -2.6], bend: [0.2, -0.6, 1] }, rest: [2, 9.7, 9.8], free: { at: [7.6, 18.2, 2.8], bend: [0.2, -0.6, -1] }, head: [1.2, -2.2 + k * 0.9, -1], air: [0.15, 0] }); }),
  /** 困了，头一点一点，点猛了自己惊一下 */
  nod: { len: 2.2, loop: true, keys: [[0, 0], [0.7, 0.45], [0.85, 0.3], [1.5, 1.05], [1.6, 1.2], [1.72, -0.35], [2, -0.1], [2.2, 0]].map(([t, k]) => [t, pose({ hem: POOL, hip: [-3, 3.2], lean: 1 + k * 10, ...LOTUS, lamp: { at: [4.6, 14.2, 7] }, rest: [2.4, 9.7, 9.8], free: { at: [4.6, 14.2, -7] }, head: [0.5 + k * 1.2, -0.4 - k * 1.9, k * 0.5], air: [0.15, 0], shrug: k < -0.2 ? 0.8 : 0 })]) },
  /** 吓一跳：先一缩，两脚离地，头发炸起来，灯差点甩出去 */
  startle: { len: 0.36, keys: [
    [0, pose({ hip: [-0.6, 10.8], lean: 6, shrug: 1.2, lamp: { at: [4.4, 17, 6] }, free: { at: [3.4, 17, -5.6] }, rise: 0.4 })],
    [0.06, pose({ hip: [-0.8, 17.6], lean: -9, L: { at: [2.8, 8, 1.4], pitch: 16 }, R: { at: [-2.4, 9, -1.4], pitch: 34 }, lamp: { at: [4, 27, 11.4] }, free: { at: [3.4, 30, -11.8] }, head: [-0.4, 0.6, 0], rise: 2.6, air: [0, 0] })],
    [0.16, pose({ hip: [-0.8, 18.4], lean: -6, L: { at: [3.4, 8.6, 1.8], pitch: 6 }, R: { at: [-2.4, 9.4, -1.8], pitch: 24 }, lamp: { at: [4, 26, 12] }, free: { at: [3.6, 29, -12.4] }, rise: 2.8, air: [0, 0] })],
    [0.24, pose({ hip: [-1, 9.8], lean: 14, L: { at: [2.6, 2.7, 1], pitch: 0 }, R: { at: [-1.6, 3, -1], pitch: 16 }, lamp: { at: [4.4, 18, 8.4] }, free: { at: [3.4, 18.6, -9] }, shrug: 0.6, rise: 1.6 })],
    [0.36, pose({ hip: [0, 13], lean: 1, rise: 0.3 })]] },
  /** 跑久了：弯腰，两只手撑着膝盖喘，背一起一伏 */
  pant: cyc(0.76, 4, (q) => { const k = 0.5 - 0.5 * cos(q * TAU); return pose({ hip: [-2.8, 10.8 + k * 0.4], lean: 44 - k * 7, chest: k * 0.5, shrug: k * 0.6, L: { at: [2.2, 2.7, 1], pitch: 0 }, R: { at: [0.4, 2.7, -1], pitch: 0 }, lamp: { at: [3.8, 10.2, 4.4], world: true, bend: [-0.4, 0, 1] }, free: { at: [3.4, 10.2, -4.2], world: true, bend: [-0.4, 0, -1] }, head: [-1.6, 1.4 + k * 0.6, 0], air: [0.1, 0], rise: k * 0.5 }); }),
  /** 转晕了：脚下打晃，一步没踩稳再补一步 */
  dizzy: cyc(1.3, 10, (q) => { const a = q * TAU, c = cos(a), n = sin(a); return pose({ hip: [c * 0.8, 12.3, n * 1.6], lean: c * 9 + 3, bank: n * 11, L: { at: [2 + c * 0.8, 2.7 + max(0, -n) * 2, 1.4], pitch: max(0, -n) * 18 }, R: { at: [-1 - c * 0.8, 2.7 + max(0, n) * 2, -1.4], pitch: max(0, n) * 18 }, lamp: { at: [4 + c * 2, 20 + n * 2, 10.4] }, free: { at: [2.4 - c * 2, 21 - n * 2, -11] }, head: [c * 0.6, 0, n * 1.4], air: [-c * 0.5, -n * 0.4] }); }),
  /** 伸个懒腰：两只手举过头顶，踮起来，绷到头抖一下，一下子松掉 */
  stretch: { len: 1.9, keys: [
    [0, pose({ hip: [0, 12.8], lean: 6, lamp: { at: [4, 17, 6.4] }, free: { at: [3.6, 17, -6.4] } })],
    [0.5, pose({ hip: [0.4, 15], lean: -6, L: { at: [1.8, 5, 0.5], pitch: 34 }, R: { at: [-0.4, 5, -0.5], pitch: 34 }, lamp: { at: [3, 38, 9.6] }, free: { at: [3, 38.6, -9.4] }, head: [-0.4, 0, 0] })],
    [0.9, pose({ hip: [0.6, 16], lean: -11, bank: 4, L: { at: [1.8, 5.3, 0.5], pitch: 44 }, R: { at: [-0.4, 5.3, -0.5], pitch: 44 }, lamp: { at: [1.6, 38.8, 10.4] }, free: { at: [1.6, 39.4, -10] }, head: [-0.6, 0, 1] })],
    [1.2, pose({ hip: [0.5, 16.2], lean: -10, bank: -5, L: { at: [1.8, 5.3, 0.5], pitch: 46 }, R: { at: [-0.4, 5.3, -0.5], pitch: 46 }, lamp: { at: [1.6, 39.4, 10] }, free: { at: [1.6, 38.8, -10.6] }, head: [-0.6, 0, -1] })],
    [1.45, pose({ hip: [-0.6, 11.6], lean: 12, lamp: { at: [4, 18, 8.4] }, free: { at: [3.4, 17, -8.4] }, shrug: -0.6, rise: 1.1 })],
    [1.65, pose({ hip: [0, 13.6], lean: -1, lamp: { at: [3.8, 15.2, 6.2] }, free: { at: [1.2, 13.2, -6.2] } })],
    [1.9, STAND]] },
  /** 打喷嚏：鼻子痒，憋着，往后仰，一下打出来，揉揉鼻子 */
  sneeze: { len: 1.4, keys: [
    [0, pose({ hip: [0, 13], lean: 1, free: { at: [4, 22, -5] } })],
    [0.25, pose({ hip: [-0.3, 13.3], lean: -5, free: { at: [5.6, 29, -3] }, head: [-0.4, 0.3, 0], shrug: 0.6 })],
    [0.42, pose({ hip: [-0.3, 13.2], lean: -3, free: { at: [5.8, 28.6, -3] }, head: [-0.2, 0.1, 0], shrug: 0.4 })],
    [0.62, pose({ hip: [-0.8, 13.8], lean: -13, L: { at: [2, 2.7, 0.4], pitch: 6 }, R: { at: [-0.6, 2.7, -0.4], pitch: 6 }, free: { at: [5.8, 29.6, -3] }, head: [-1, 0.6, 0], shrug: 1.4 })],
    [0.7, pose({ hip: [-1.8, 11.8], lean: 32, L: { at: [2.2, 2.7, 0.5], pitch: 0 }, R: { at: [-2.6, 4.4, -0.5], pitch: 34 }, lamp: { at: [-1.4, 17, 9] }, free: { at: [6.2, 26.6, -2] }, head: [0.6, -0.6, 0], air: [-1.2, 0], rise: 1.8, go: 0.4 })],
    [0.86, pose({ hip: [-1.2, 12], lean: 24, L: { at: [2.2, 2.7, 0.5], pitch: 0 }, R: { at: [-1.6, 3.2, -0.5], pitch: 16 }, lamp: { at: [2, 15.6, 7.4] }, free: { at: [5.6, 25.4, -3] }, head: [0.4, -0.4, 0], air: [-0.2, 0], rise: 0.6 })],
    [1.05, pose({ hip: [0, 13], lean: 3, free: { at: [5.8, 27.6, -1.6] }, head: [0.2, 0, -0.4] })],
    [1.2, pose({ hip: [0, 13], lean: 3, free: { at: [5.8, 27.4, -3.4] }, head: [0.2, 0, 0.4] })],
    [1.4, STAND]] },
  /** 晃着灯玩：重心左一下右一下，灯荡过来荡过去 */
  swing: cyc(1.4, 10, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return pose({ hip: [0, 13.2 - abs(c) * 0.4, k * 1], bank: -k * 5, lean: 1, L: { at: [1.8, 2.7 + max(0, -k) * 0.9, 0.7], pitch: max(0, -k) * 14 }, R: { at: [-0.4, 2.7 + max(0, k) * 0.9, -0.7], pitch: max(0, k) * 14 }, lamp: { at: [5.6 - abs(k), 16 + abs(k) * 2.6, 6.8 + k * 3.8] }, free: { at: [0.4, 14 + abs(k) * 0.6, -7 + k * 1.4] }, head: [0, 0, k * 1.1], air: [0.35, -k * 0.35] }); }),
  /** 想一想：手托着下巴，重心压在一条腿上，头歪过去 */
  think: cyc(1.6, 6, (q) => { const k = 0.5 - 0.5 * cos(q * TAU); return pose({ hip: [0, 13, 0.9], bank: -4 - k, lean: 2, L: { at: [1.2, 2.7, 0.9], pitch: 0 }, R: { at: [1.6, 3, -1.2], pitch: 10 + (q > 0.4 && q < 0.6 ? 12 : 0) }, lamp: { at: [3.6, 16, 5.6] }, free: { at: [6, 28 + k * 0.4, -1.4], bend: [0.3, -1, -0.4] }, head: [0.3, -0.2, -0.9 - k * 0.3] }); }),
  /** 不行：灯放在脚边，两条胳膊在胸前打个叉 */
  nope: cyc(0.62, 8, (q) => { const w = cos(q * TAU), k = Math.sign(w) * ease(min(1, abs(w) * 1.25)), z = 3.3 + k * 6.4, h = 27.6 - k * 1.1; return pose({ hip: [0, 13 - 0.35 * (1 - abs(k))], lean: -3, L: { at: [1.6, 2.7, 1.6], pitch: 0 }, R: { at: [0, 2.7, -1.6], pitch: 0 }, rest: [2.4, 9.7, 10], lamp: { at: [8.2, h + 0.9, z], bend: [0.1, -1, 0.9] }, free: { at: [9.4, h, -z], bend: [0.1, -1, -0.9] }, head: [-0.3, 0, 0], shrug: 0.3, air: [0.35, 0] }); }),
  /** 摇完了抱着手，就是不让 */
  folded: cyc(0.5, 4, (q) => { const k = 0.5 - 0.5 * cos(q * TAU); return pose({ hip: [0, 13], lean: -2, L: { at: [1.6, 2.7, 1.2], pitch: 0 }, R: { at: [0, 2.7, -1.2], pitch: 0 }, rest: [2.4, 9.7, 10], lamp: { at: [7.2, 28.6 + k * 0.5, -3.4], bend: [0.3, -1, 0.7] }, free: { at: [8.6, 28.6 + k * 0.5, 3.4], bend: [0.3, -1, -0.7] }, shrug: 0.4 }); }),
  /** 灯灭了，举起来晃一晃，凑近了看 */
  shake: cyc(0.44, 4, (q) => { const k = sin(q * TAU); return pose({ lean: 5, bank: -2 + k * 1.4, lamp: { at: [8, 34 + abs(k), 3.6 + k * 2.6] }, free: { at: [7, 24, -2.4] }, head: [0.4, -0.2, 0.5 - k * 0.3] }); }),
  /** 对着灯吹一口气 */
  blow: { len: 0.9, keys: [
    [0, pose({ lean: 2, lamp: { at: [9, 35, 2.4] }, free: { at: [8.6, 25, -1.4] }, head: [-0.2, 0, 0.3], shrug: 0.2 })],
    [0.35, pose({ hip: [-0.6, 13.6], lean: -8, L: { at: [1.8, 2.7, 0.4], pitch: 6 }, R: { at: [-0.4, 2.7, -0.4], pitch: 6 }, lamp: { at: [9, 35.4, 2.4] }, free: { at: [8.4, 25.4, -1.4] }, head: [-0.8, 0.5, 0.2], shrug: 1.2 })],
    [0.5, pose({ hip: [0.2, 12.6], lean: 12, lamp: { at: [9, 33.6, 2.4] }, free: { at: [8.4, 24, -1.4] }, head: [1, -0.5, 0.3], shrug: 0 })],
    [0.9, pose({ hip: [0.2, 13], lean: 7, lamp: { at: [9, 34.2, 2.4] }, free: { at: [8.4, 24.4, -1.4] }, head: [0.6, -0.2, 0.3] })]] },
  /** 右键：沉一下，把灯举到旁边照一照，身子往那边送 */
  lampup: { len: 0.24, keys: [
    [0, pose({ hip: [0, 12.4], lean: 5, lamp: { at: [6, 20, 8] }, free: { at: [0.6, 14, -6.6] } })],
    [0.08, pose({ hip: [0.2, 14.4, 0.4], bank: -8, L: { at: [1.6, 3.4, 0.6], pitch: 22 }, R: { at: [-0.6, 3.2, -0.6], pitch: 26 }, lamp: { at: [5.4, 38.4, 8.8] }, free: { at: [-0.6, 15.4, -8.6] }, head: [0, 0.2, -0.8] })],
    [0.24, pose({ hip: [0.2, 13.4, 0.4], bank: -5, L: { at: [1.6, 2.7, 0.6], pitch: 2 }, R: { at: [-0.6, 2.8, -0.6], pitch: 8 }, lamp: { at: [5.4, 37.4, 9.2] }, free: { at: [0, 14.4, -7.4] }, head: [0, 0, -0.5] })]] },
  /** 原地转身：小碎步，头先转过去 */
  shuffle: cyc(0.2, 4, (q, i) => { const k = [1, 0, -1, 0][i]; return pose({ hip: [0, 13.1 + abs(k) * 0.6], bank: -k * 1.5, L: { at: [1.4, 2.7 + max(0, k) * 2.6, 0.5], pitch: max(0, k) * 24 }, R: { at: [-0.4, 2.7 + max(0, -k) * 2.6, -0.5], pitch: max(0, -k) * 24 }, free: { at: [1.4, 14, -7] }, lamp: { at: [3.8, 16, 6.6] } }); }),
  /** 从站着坐下去：往后探，手先找地，屁股一落，腿再伸出去。倒着放就是爬起来 */
  down: { len: 0.55, keys: [
    [0, STAND],
    [0.2, pose({ hip: [-2.2, 9.2], lean: 26, L: { at: [2.8, 2.7, 0.8], pitch: 0 }, R: { at: [0.4, 2.7, -0.8], pitch: 8 }, lamp: { at: [4.6, 16.4, 7.6] }, free: { at: [-3, 15, -8] }, head: [-0.8, 0.4, 0] })],
    [0.36, pose({ hem: [0, 0.8, 0, 0.36], hip: [-3.4, 3], lean: -16, L: { at: [6.4, 7.4, 2], pitch: -8 }, R: { at: [5.6, 6.6, -2], pitch: -4 }, lamp: { at: [-3, 14, 8], bend: [-1, 0.2, 1] }, rest: [2.4, 9.9, 9.4], free: { at: [-3, 14, -8], bend: [-1, 0.2, -1] }, head: [0.8, -0.6, 0], rise: 1.6 })],
    [0.55, pose({ hem: POOL, hip: [-3, 3.2], lean: -11.2, L: { at: [8.4, 3, 2.4], pitch: -36, out: 0.9 }, R: { at: [7.8, 3, -2.4], pitch: -36, out: -0.9 }, lamp: { at: [-3.4, 13, 7.6], bend: [-1, 0.2, 1] }, rest: [2.4, 9.7, 9.4], free: { at: [-3.4, 13, -7.6], bend: [-1, 0.2, -1] }, head: [0.6, -0.2, 0], air: [0.2, 0] })]] },
  /** 招招手：胳膊从肘那里摆 */
  /** 举着灯不放：胳膊慢慢往下沉一点，再往上托一把，重心在两只脚上换；停在托高的那一下久一点 */
  held: cyc(2.4, 8, (q) => { const w = sin(q * TAU), k = Math.sign(w) * ease(min(1, abs(w) * 1.3)), c = 0.5 - 0.5 * cos((q - 0.1) * TAU); return pose({ hip: [0.2, 13.4 - c * 0.4, 0.4 - k * 0.5], bank: -5 + k * 1.6, lean: c * 0.8, L: { at: [1.6, 2.7, 0.6], pitch: 2 }, R: { at: [-0.6, 2.8 + max(0, -k) * 0.6, -0.6], pitch: 8 + max(0, -k) * 10 }, lamp: { at: [5.4, 37.4 - c * 1.1, 9.2 - k * 0.6] }, free: { at: [0.2 * k, 14.4 - c * 0.3, -7.4 - k * 0.3] }, head: [0, 0, -0.5 + k * 0.3], air: [0.35, -k * 0.2] }); }),
  wave: cyc(0.56, 8, (q) => { const w = sin(q * TAU), k = Math.sign(w) * ease(min(1, abs(w) * 1.35)), h = sin((q - 0.09) * TAU); return pose({ bank: 4 + h * 1.6, lean: 0, hip: [0, 13.4 - abs(w) * 0.3, 0.4 + h * 0.3], R: { at: [-0.4, 3 + max(0, h) * 0.7, -0.4], pitch: 10 + max(0, h) * 12 }, lamp: { at: [3.4, 15.8 + abs(h) * 0.3, 6.4 - h * 0.7] }, free: { at: [4.6, 36.2 - abs(k) * 0.8, -12.4 + k * 2.9], bend: [0, -1, -0.8] }, head: [0, 0, 0.7 + h * 0.4], air: [0.35, h * 0.3] }); }),
  /** 拍拍身上的灰：低头，手在衣服上拍两下 */
  pat: { len: 0.86, keys: [[0, 0.2, 0, 0], [0.09, 1, 0, 0], [0.17, 0, 0, 1], [0.27, 1, 0.5, 0], [0.35, 0, 0.5, 1], [0.47, 1, 1, 0], [0.55, 0, 1, 1], [0.68, 0.7, 0.6, 0.3], [0.86, 0.2, 0, 0]].map(([t, k, low, hit]) => [t, pose({ hip: [-0.6 - low * 0.8, 12.7 - low * 1.5, 0.8], lean: 10 + low * 9, bank: -7 - low * 4, twist: -6, R: { at: [-0.4, 2.7, -1], pitch: 0 }, lamp: { at: [2.4, 17 + low, 10] }, free: { at: [5 - low, 19 - low * 6.4 + k * 1.6, -5.8 - k * 6.6], bend: [-0.5, 0.2, -1] }, head: [0.9, -1.2, -1.1], air: [0.3 + hit * 0.3, hit * 0.4], hem: [hit * 0.05, 0, hit * 0.09, hit * 0.05], phase: hit * 2 })]) },
  /** 冷了：两只手把灯捧到胸口，缩着脖子，左右轻轻摇 */
  warm: cyc(2.2, 6, (q) => { const k = sin(q * TAU); return pose({ hip: [0, 12.9, k * 0.5], bank: -k * 2.6, lean: 4, L: { at: [1.4, 2.7, 0.2], pitch: max(0, -k) * 10 }, R: { at: [0.2, 2.7, -0.2], pitch: max(0, k) * 10 }, lamp: { at: [8, 28.4, 1.6], bend: [0.1, -1, 0.7] }, free: { at: [9, 19.4, -1], bend: [0.1, -1, -0.7] }, shrug: 1, head: [0.8, -0.7, k * 0.6], air: [0.2, 0] }); }),
  /** 打哈欠：手捂着嘴，身子越仰越长，最后甩甩头 */
  yawn: { len: 2, keys: [
    [0, pose({ hip: [0, 13], lean: 2, free: { at: [5, 24, -4] } })],
    [0.35, pose({ hip: [-0.2, 13.4], lean: -4, free: { at: [6.4, 28.6, -1] }, head: [-0.4, 0.4, 0], shrug: 0.8 })],
    [1.05, pose({ hip: [-0.2, 14], lean: -9, L: { at: [1.8, 2.7, 0.4], pitch: 12 }, R: { at: [-0.4, 2.7, -0.4], pitch: 12 }, lamp: { at: [2, 16, 7.6] }, free: { at: [6.4, 29, -1] }, head: [-0.8, 0.6, 0], shrug: 1.3 })],
    [1.35, pose({ hip: [-0.2, 12.6], lean: 7, free: { at: [5.6, 24, -3] }, head: [0.6, -1, 0], shrug: -0.4 })],
    [1.5, pose({ hip: [0, 12.8], lean: 5, head: [0.5, -0.8, 1.2] })], [1.62, pose({ hip: [0, 12.8], lean: 4, head: [0.5, -0.7, -1.2] })], [1.74, pose({ hip: [0, 13], lean: 3, head: [0.3, -0.4, 0.8] })], [2, STAND]] },
  /** 等得无聊：脚跟脚尖来回翘，手背在后面 */
  rock: cyc(1.7, 12, (q) => { const k = sin(q * TAU), u = max(0, k) ** 0.8, v = max(0, -k) ** 0.8, c = cos(q * TAU); return pose({ hip: [u * 1.7 - v * 2, 13.2 + u * 2.1 - v * 0.9, c * 0.8], lean: u * 9 - v * 7, bank: c * 3.2, L: { at: [1.4, 2.7 + u * 0.5, 1.1], pitch: u * 40 - v * 30, out: 0.8 }, R: { at: [0.6, 2.7 + u * 0.5, -1.1], pitch: u * 40 - v * 30, out: 0.8 }, lamp: { at: [-1.4 * u + 6.4 * v + 2, 16 + v * 2, 7.6 + u * 2 + v] }, free: { at: [-3.4 * u + 6.8 * v + 0.4, 15.4 + v * 3 + u, -7.4 - u * 3.2 - v * 1.6] }, head: [v * 1.2 - u * 0.4, u * 0.3 - v * 0.6, c * 0.6], air: [0.3 - k * 0.5, c * 0.2], hem: [-k * 0.09, 0, 0, 0] }); }),
  /** 踢小石子：腿往后一撩，踢出去，单脚蹦一下站稳 */
  kick: { len: 0.7, keys: [
    [0, pose({ hip: [0, 13] })],
    [0.16, pose({ hip: [0.2, 12.8, 0.9], lean: 8, bank: -3, L: { at: [0.8, 2.7, 0.2], pitch: 0 }, R: { at: [-5.6, 6.4, -0.2], pitch: 58 }, lamp: { at: [5.4, 17, 7.6] }, free: { at: [3.6, 17, -7.6] }, head: [0.6, -0.6, 0], air: [0.2, 0] })],
    [0.25, pose({ hip: [-0.4, 12.8, 0.9], lean: -8, L: { at: [0.8, 2.7, 0.2], pitch: 0 }, R: { at: [8, 5.8, -0.2], pitch: -12 }, lamp: { at: [1, 16.6, 8.6] }, free: { at: [-3.6, 17, -8.6] }, head: [0.4, -0.3, 0], air: [0.6, 0] })],
    [0.42, pose({ hip: [-0.4, 13.6, 0.7], lean: -5, L: { at: [0.8, 3, 0.2], pitch: 14 }, R: { at: [6.4, 5, -0.2], pitch: -6 }, lamp: { at: [2, 17, 8.4] }, free: { at: [-2, 17, -9] }, air: [0.4, 0] })],
    [0.7, STAND]] },
};
/** 画面上往右 x、往上 y、往镜头 z 的一段路，写成身子的 [前, 高, 左]。胳膊要在画面上伸得直，就照画面来摆 */
export const onto = (yaw, x, y, z = 0) => { const s = sin(yaw), c = cos(yaw), up = sin(0.54), flat = cos(0.54); return [x * s - y * up * c + z * flat * c, y * flat + z * up, x * c + y * up * s - z * flat * s]; };
const plus = (p, q) => p.map((v, i) => v + q[i]);
/** 一只手吊在光底下。th 是整个人被甩到画面右边几度（负的往左），lag 是腿和灯还落在后面几成，yaw 朝哪边；o.long 拉长几成，o.kick 蹬腿蹬到一圈的几成，o.limp 吊累了
 *  人的样子：头一直坐在两个肩膀中间，跟着身子一起歪（tip）；吊着的那边肩膀顶上来，胳膊在画面上伸直，露在头发外面；荡开的时候胸口只斜一半，从腰往下才甩出去，所以脖子不会折；两条腿松着，脚尖朝下 */
export function dangle(th = 0, lag = 0, yaw = 0, { long = 0, kick = null, limp = 0 } = {}) {
  const sn = sin(yaw), cs = cos(yaw), tilt = 9 - th * 0.5, a = tilt * RAD, bank = Math.asin(sin(a) * cs) / RAD, lean = atan2(sin(a) * sn, cos(a)) / RAD + 6, T = turner(lean, bank, 0), hip = [0, 13.6, 0], lift = 2 + long * 1.2, sh = plus(T.go([-0.2, 15 + lift, -4.2]), hip), sl = plus(T.go([-0.2, 12.7, 3.5]), hip);
  const along = (deg, l) => { const r = deg * RAD; return [sin(r) * l * sn, -cos(r) * l, sin(r) * l * cs]; }, out = (th * 0.85 + 16) * RAD, arm = plus(sh, onto(yaw, -sin(out) * 30, cos(out) * 30)), g = th * 0.92 + lag * 16 - tilt * 0.3, w = kick === null ? 0 : kick * TAU, k = kick === null ? 0 : 1;
  const leg = (s, l, f) => { const p = plus([0, hip[1], 0], along(g + (s > 0 ? 4 : -5) * (1 - limp * 0.5), l)), q = s > 0 ? w : w + PI; return { at: [p[0] + 0.6 + f + k * cos(q) * 4.4, p[1] + k * (2.4 + 2.2 * sin(q)), p[2] - s * 0.4], pitch: 80 - k * 48 * (0.5 + 0.5 * sin(q)) }; };
  const hang = plus(sl, along(th * 0.45 + lag * 12 + 3, 12.2)); return pose({ hip: [0, hip[1]], lean, bank, L: leg(1, 11.4 + long * 0.6, 0.8), R: leg(-1, 9.6 + long * 2.2, -1.4), free: { at: arm, world: true, lift, bend: [0, -0.2, -1] }, lamp: { at: [hang[0] + 1.2, hang[1], hang[2]], world: true }, shrug: -0.4 * limp, head: [0.9 + limp * 0.9, -2.3 - long * 0.5 - limp * 0.6, 0.5], air: [-lag * 0.55 * sn + 0.08, lag * 0.55 * cs], rise: long ? -0.8 : 0, go: 0.2, tip: Math.round(tilt * 0.15) });
}
/** 甩得太快，被光拽着飞，第 i 张（一圈四张），朝 dir。腿、身子、头、胳膊、光排成一条线：横着飞的时候身子放平，胳膊往前伸直，低一点，别挡脸；往上飞的时候人是从背后看的，胳膊离头至少三十度，不然全被头发挡住。朝画面左边飞的换左手抓，见 list.js */
export function flung(i, dir) {
  const yaw = (dir * PI) / 4, side = abs(sin(yaw)), up = max(0, -cos(yaw)), f = [0, 1, 0, -1, 0][i], k = [1, 0, -1, 0, 1][i], level = side > 0.99; if (up < 0.05 && !level) return CLIPS.fly.keys[i][1](side, cos(yaw));
  const m = (a, b) => a + (b - a) * side, lean = level ? 68 : m(26, 60) - up * side * 16, bank = f * 3, hip = [-4, 22 + f * 0.7, 0], sh = plus(turner(lean, bank, 0).go([-0.2, 16, -4.2]), hip), away = max(0.56, atan2(side, up)), foot = level ? [-14.6, 17.6] : [m(-9, -13.4), m(16, 15)];
  return pose({ hip, lean, bank, L: { at: [foot[0], foot[1] + k * 2.4, 0.9 + (1 - side) * 1.2], pitch: 80 + k * 10 }, R: { at: [foot[0] + 1, foot[1] - 1 - k * 2.4, -0.9 - (1 - side) * 1.2], pitch: 80 - k * 10 }, lamp: { at: [m(-1.4, -3.4), m(15.4, 15) + f, 8.6] }, free: { at: plus(sh, level ? onto(yaw, 30, -9, -2) : onto(yaw, sin(away) * 30, cos(away) * 30, -2)), world: true, lift: 1, bend: [-0.2, -1, -0.4] }, head: level ? [-3.4, 2.5, 0] : [m(-1, -3), m(-1.4, 1), 0], air: [1.5, f * 0.35], go: 1, phase: i / 4, rise: 0.4 + 0.5 * f, tip: Math.round(6.8 * side * up) });
}
/** 松手的那一下，正面看得见的时候：胳膊还照吊着的样子举着，衣角头发先飘起来，腿往上缩 */
export const letgo = (yaw) => { const P = dangle(0, 0, yaw); return { ...P, L: { at: [2.4, 5.4, 0.8], pitch: 40 }, R: { at: [-1.6, 6.8, -0.8], pitch: 52 }, lamp: { at: [2, 21, 10] }, rise: 1.6 }; };
/** 单手翻窗：跑到跟前，一只手往窗沿上一按，胯提起来，身子横过去，两条腿并着从旁边扫过，推一下，单脚落地接着跑。
 *  手按下去以后就钉在窗沿上，是人绕着手翻，不是手跟着人滑。side 是从侧面看几成：侧面看腿往前伸，正面看腿往旁边扫 */
export const VAULT = { n: 12, high: 19, at: [-9, -5, -1, 3, 7, 12.5, 18, 24], key: [0, 0.115, 0.235, 0.365, 0.51, 0.64, 0.8, 1], len: 0.36, held: 0.53 };
/** 翻到第 u 成的姿势；at 是胯离窗沿多远，手在窗沿上的那一段 u 不超过 held */
export function vault(u, side = 1) { let k = 0; while (k < 6 && u >= VAULT.key[k + 1]) k++; const q = clamp((u - VAULT.key[k]) / (VAULT.key[k + 1] - VAULT.key[k]), 0, 1), s = VAULT.at[k] + (VAULT.at[k + 1] - VAULT.at[k]) * q; return { ...blend(vaultKey(k, side, s), vaultKey(k + 1, side, s), q), past: s }; }
function vaultKey(i, side, s) {
  const m = (a, b) => a + (b - a) * side, hand = { at: [-s, VAULT.high, -9.4], world: true, bend: [-0.6, -0.2, -1] };
  return [
    () => pose({ hip: [0, 13.4], lean: 20, bank: -5, L: { at: [-6, 4], pitch: 52 }, R: { at: [5.6, 10.4, 0.4], pitch: 14 }, free: hand, lamp: { at: [-0.6, 18, 9.4] }, head: [-0.6, 0.2, 0.6], air: [0.8, 0], go: 0.9 }),
    () => pose({ hip: [0, 18], lean: 8, bank: -12, L: { at: [-6.6, 11.6, 1], pitch: 66 }, R: { at: [7.4, 16.4, m(3.4, 1)], pitch: 18 }, free: hand, lamp: { at: [0.4, 23, 11.4] }, head: [-0.4, 0.4, 1], air: [0.6, 0.1], go: 0.9, rise: -0.6 }),
    () => pose({ hip: [0, 21.6], lean: m(-2, -8), bank: -21, L: { at: [m(1.6, 3.6), 19.4, m(6.4, 3)], pitch: 34 }, R: { at: [m(4.4, 9.8), 21.6, m(6, 2.4)], pitch: 10 }, free: hand, lamp: { at: [1.6, 28, 12.2] }, head: [0.2, 0.5, 1.8], air: [0.5, 0.2], go: 0.9 }),
    () => pose({ hip: [0, 22.4], lean: m(-4, -15), bank: -25, L: { at: [m(3.4, 9.2), 22, m(8.2, 3.4)], pitch: 6 }, R: { at: [m(4.6, 10.4), 20.4, m(6.6, 1.8)], pitch: 0 }, free: hand, lamp: { at: [2, 30, 12.4] }, head: [0.8, 0.4, 2.2], air: [0.3, 0.3], go: 0.9, rise: 0.8 }),
    () => pose({ hip: [0, 21.6], lean: -7, bank: -17, L: { at: [m(4, 8.4), 17.6, m(5.6, 2.6)], pitch: -2 }, R: { at: [m(5.6, 9.6), 14.4, m(3.4, 1)], pitch: -8 }, free: hand, lamp: { at: [2, 29, 12] }, head: [0.6, 0.2, 1.4], air: [0.4, 0.2], go: 0.9, rise: 2 }),
    () => pose({ hip: [0, 17.6], lean: 7, bank: -7, L: { at: [0.6, 10.8, 1], pitch: 26 }, R: { at: [6.4, 6.6, 0.2], pitch: -10 }, free: { at: [-9, 18, -9.4], world: true }, lamp: { at: [5, 24, 9.6] }, head: [0, 0, 0.6], air: [0.6, 0], go: 0.9, rise: 2.4 }),
    () => pose({ hip: [0, 10.6], lean: 23, bank: -2, L: { at: [-4.6, 8.4], pitch: 54 }, R: { at: [3.4, 2.7], pitch: 0 }, free: { at: [-9.4, 14, -8.6], world: true }, lamp: { at: [6.4, 17.4, 7.6] }, head: [-0.6, 0, 0], air: [0.4, 0], go: 0.9, rise: 0.8 }),
    () => pose({ hip: [0, 12.4], lean: 23, L: { at: [6.2, 8.4], pitch: 14 }, R: { at: [-4, 3.4], pitch: 30 }, free: { at: [8, 19.4, -7], world: true }, lamp: { at: [2.6, 16.6, 7.2] }, head: [-0.9, 0.4, 0], air: [0.9, 0], go: 1 }),
  ][i]();
}
/** 这一段放到第几秒的姿势 */
export function at(name, t, side = 1, front = 0) { const keys = CLIPS[name].keys.map(([q, p]) => [q, typeof p === 'function' ? p(side, front) : p]); let k = 0; while (k < keys.length - 2 && t >= keys[k + 1][0]) k++; const [t0, a] = keys[k], [t1, b] = keys[k + 1]; return blend(a, b, ease(clamp((t - t0) / (t1 - t0), 0, 1))); }
/** 一段拍成 n 张：头尾都算 */
export const frames = (name, n) => Array.from({ length: n }, (_, i) => at(name, (CLIPS[name].len * i) / (n - 1)));

/** 弯腰推着走、往后仰着拽、两手举过头顶搬着走、一只手举着光走：腿照旧一步一步，身子换个架势 */
export const HAUL = {
  push: { lean: 30, hip: [-1, 11.4], back: -3.4, step: 0.9, hands: { lamp: { at: [11, 27, 3.6] }, free: { at: [10.8, 22.6, -3.4] } }, head: [-1.2, 0.9, 0], air: [0.5, 0], heave: 4 },
  tug: { lean: -24, hip: [-1.4, 10.4], back: 2.6, step: 0.74, hands: { lamp: { at: [11.6, 21.4, 2.4] }, free: { at: [11.6, 21.4, -2.4] } }, head: [2, 0.5, 0], air: [-0.3, 0], heave: -5 },
  /** 顶在头上搬：两只手在两边扶着，腿被压得弯一点 */
  carry: { lean: -1, hip: [0, 12], back: 0, step: 0.6, hands: { lamp: { at: [1.6, 37.8, 12.6] }, free: { at: [1.6, 37.8, -12.6] } }, head: [0, -0.4, 0], air: [0.4, 0], roll: 4, heave: 0 },
  /** 十字准星：两条胳膊张开，两只脚踩在一条线上，像走平衡木 */
  balance: { lean: 0, hip: [0, 13], back: 0, step: 0.66, hands: { lamp: { at: [0.8, 26, 15.4] }, free: { at: [0.8, 26, -15.4] } }, head: [0, 0, 0], air: [0.35, 0], roll: 6, line: 1.7, hold: true, tilt: 1 },
  grab: { lean: 6, hip: [0, 13], back: 0, step: 1, hands: { free: { at: [5.6, 37, -9.4] } }, head: [0, 0, 0], air: [0.6, 0] },
};
/** 拖着东西走到一步的几成；k 是走得多用力，0 就是站着使劲 */
export function haul(how, phase, k = 1) {
  const H = HAUL[how], g = gait(phase, 0), a = phase * TAU, w = cos(2 * a) * k, r = sin(a) * k, leg = (f, s) => ({ at: [f.at[0] * H.step * k + H.back, 2.7 + (f.at[1] - 2.7) * k, s * -(H.line ?? 0)], pitch: f.pitch * k }), st = { L: { at: [H.back + 3.4, 2.7, 0.5], pitch: 0 }, R: { at: [H.back - 3.2, 3.1, -0.5], pitch: how === 'push' ? 26 : 0 } };
  const hand = (h, s) => h && (H.tilt ? { ...h, at: [h.at[0], h.at[1] + s * r * 2.6, h.at[2]] } : h);
  return pose({ hip: [H.hip[0], H.hip[1] + 0.8 * w, r * 0.5], lean: H.lean + (H.heave ?? 2) * 0.5 * w, bank: (H.roll ?? 2) * r, L: k ? leg(g.L, 1) : st.L, R: k ? leg(g.R, -1) : st.R, lamp: hand(H.hands.lamp, -1) ?? g.lamp, free: hand(H.hands.free, 1), rest: H.hands.lamp && !H.hold ? 'arm' : null, head: [H.head[0], H.head[1], H.head[2] - r * 0.5], air: [H.air[0], 0.1 * sin(a)], phase, go: 0.6 * k, turn: 0 });
}
/** 站着使劲：手钉在东西上不动，身子一口气一口气地往前拱、往后坠、往上顶 */
export function strain(how, q) {
  const P = haul(how, 0, 0), T = turner(P.lean, P.bank, P.twist), pin = (h) => { const p = T.go([h.at[0], h.at[1] - 13.2, h.at[2]]); return { ...h, at: [p[0] + P.hip[0], p[1] + P.hip[1], p[2] + (P.hip[2] ?? 0)], world: true }; }, w = sin(q * TAU), k = 0.5 - 0.5 * cos(q * TAU), u = k * k * (3 - 2 * k);
  const o = { ...P, lamp: pin(P.lamp), free: pin(P.free) };
  if (how === 'push') return { ...o, hip: [P.hip[0] + 1.2 * u, P.hip[1] - 0.9 * u, 0], lean: P.lean + 3 * u, L: { ...P.L, pitch: 0 }, R: { ...P.R, at: [P.R.at[0], P.R.at[1] + 0.5 * u, P.R.at[2]], pitch: 26 + 12 * u }, head: [P.head[0] - 0.6 * u, P.head[1] - 0.5 * u, w * 0.3], air: [0.5 - 0.3 * u, w * 0.1] };
  if (how === 'tug') return { ...o, hip: [P.hip[0] - 2.3 * u, P.hip[1] - 1 * u, 0], lean: P.lean - 4.6 * u, L: { ...P.L, pitch: -8 * u }, head: [P.head[0] + 0.8 * u, P.head[1] - 0.3 * u, w * 0.3], air: [-0.3 - 0.3 * u, w * 0.1] };
  return { ...o, hip: [0, P.hip[1] - 0.9 * u, w * 0.5], bank: w * 1.6, L: { ...P.L, at: [P.L.at[0], P.L.at[1], 0.9] }, R: { ...P.R, at: [P.R.at[0], P.R.at[1], -0.9] }, head: [0, -0.4 - 0.3 * u, -w * 0.4], air: [0.4, w * 0.12] };
}
