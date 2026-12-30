// 睡觉和玩的动作：钻被窝、爬上窗口、滚轮滑下去、顺着光往上爬、拿灯比手影、坐在窗口上钓鱼。写法和 clips.js 一样，合进同一张清单（list.js）。
//   被子、枕头、鱼竿、墙上的影子都不画在这里，是 ../cursor/props.js 里的小图，换一身衣服、换一个人都还能用。
import { pose, STAND, POOL, LOTUS } from './clips.js'; import { PULL } from './legs.js';
const { sin, cos, PI, max, min, abs } = Math, TAU = 2 * PI, soft = (v) => { const t = max(0, min(1, v)); return t * t * (3 - 2 * t); }, mid = (a, b, t) => a + (b - a) * t;
const cyc = (len, n, fn) => ({ len, loop: true, keys: Array.from({ length: n + 1 }, (_, i) => [(len * i) / n, fn(i / n, i % n)]) }), seq = (...keys) => ({ len: keys[keys.length - 1][0], keys });
const DOWN = [2.4, 9.7, 13];      // 灯立在旁边
/** 坐在地上的时候，灯放在斜前方 */
const BESIDE = [11.4, 9.7, 9.4];
/** 平躺着，头朝画面上边，脚朝你。头还是定好的那几张正脸，只是枕在枕头上：小人躺床上都这么画（星露谷、OMORI），不用把脸横过来 */
const flat = (o = {}) => pose({ rest: DOWN, hip: [-1, 3.2], lean: -80, L: { at: [10, 4, 1.4], pitch: -70 }, R: { at: [9.6, 4, -1.4], pitch: -70 }, lamp: { at: [0.6, 13.6, 7] }, free: { at: [0.6, 13.6, -7] }, air: [0, 0], ...o });
/** 摔在床上那一下：一只手甩在枕头边，一只手摊在旁边，一条腿伸着、一条腿蜷着 */
const SPRAWL = flat({ bank: 5, L: { at: [10, 4, 5.2], pitch: -70 }, R: { at: [6.8, 4, -2.8], pitch: -44 }, lamp: { at: [2.4, 30.8, 9.4] }, free: { at: [3, 19, -11.8] } });
/** 睡着的三个样子：仰着、往左卷、往右卷。k 是这一口气吸了几成 */
export function dozing(how, k) {
  if (!how) return flat({ lean: -80 + k * 1.6, chest: k * 0.5 }); const s = how;      // 1 往他左手边（画面右边）卷，-1 往另一边
  return flat({ hip: [-1, 3.4 + k * 0.3], lean: -78 + k * 1.4, bank: s * 12, L: { at: [s > 0 ? 8 : 6, 3.4, s > 0 ? 4 : -1], pitch: -40 }, R: { at: [s > 0 ? 6 : 8, 3.4, s > 0 ? 1 : -4], pitch: -40 }, lamp: { at: [4, 19, s > 0 ? 7 : 1.4] }, free: { at: [4, 19, s > 0 ? -1.4 : -7] }, head: [0, 0, s * 2] });
}
/** 吊在窗沿上：手钉在沿上（离地 LEDGE 格），整个人在底下 */
/** 瘫坐在地上。bank lean 是身子往旁边、往后歪多少 */
const DAZED = (bank, lean) => pose({ hem: [0.3, 0.5, 0, 0.2], hip: [-2.6, 3.8], bank, lean, L: { at: [7.6, 3.6, 5.6], pitch: -44, out: 1.6 }, R: { at: [7, 3.6, -5.6], pitch: -42, out: -1.6 }, lamp: { at: [3.2, 12.4, 11.2], world: true, grip: 'fist' }, free: { at: [-1.4, 3.4, -11], world: true, grip: 'flat' }, rest: [3.4, 9.7, 11.4], head: [0.3 + lean * 0.02, -0.4, -bank * 0.14], shrug: 0.4 });
export const LEDGE = 44;
/** 光垂下来的那根绳在他前面几格 */
export const ROPE = 9;
/** 两只手往绳上去：一只在 y，一只在 z 那么高；o 是还差几格够着，够着了才攥紧 */
const ROPED = (y, z, o = 0) => Object.fromEntries([['lamp', 1, y], ['free', -1, z]].map(([k, d, h]) => [k, { at: [ROPE - o, h, d * (0.4 + o * 0.7)], world: true, bend: [-0.3, -1, d * 0.8], grip: o ? 'open' : 'fist' }]));
/** 一条伸直的胳膊，从垂着往旁边抬起几度（180 朝天）。s 是哪一边，f 往前送几格 */
const arm = (deg, s, f = 1, l = 12.4) => { const a = (deg * PI) / 180; return { at: [f, 26 - cos(a) * l, s * (3.5 + sin(a) * l)], bend: [-0.6, -0.4, s] }; };
const grip = (s, y = LEDGE, f = 5, z = 8.4) => ({ at: [f, y, s * z], world: true, bend: [-0.4, -0.4, s], grip: 'fist' }), hung = (o) => pose({ rest: 'arm', lamp: grip(1), free: grip(-1), air: [0.1, 0], ...o });
/** 两只手摊平了撑在沿上：往里 f 格，左右各 z 格 */
const PALMS = (f, z) => Object.fromEntries([['lamp', 1], ['free', -1]].map(([k, d]) => [k, { at: [f, LEDGE + 2.4, d * z], world: true, bend: [-0.6, 0.5, d], grip: 'flat' }]));
/** 把灯抱在胸口：左手攥着提环，右手从底下托着。d 是勒得多紧 */
const HUG = (d, z) => ({ lamp: { at: [7.8, 22.2 - d * 0.4, 1.8 + z], bend: [-0.3, -0.3, 1], grip: 'fist' }, free: { at: [8.6, 11.8 - d * 0.2, 0.2 + z], bend: [-0.2, -0.2, -1], grip: 'flat' } });
export const ANTICS = {
  /** 倒数：每过一秒，沉一下，把灯往天上一捅，数字就从灯里蹦出来。一圈两拍，左右换着歪一点，不像节拍器 */
  count: cyc(2, 20, (q) => { const p = (q * 2) % 1, s = q < 0.5 ? 1 : -1, u = p < 0.14 ? 1 : p < 0.44 ? mid(1, 0.72, soft((p - 0.14) / 0.3)) : p < 0.78 ? mid(0.72, 0, soft((p - 0.44) / 0.34)) : p < 0.86 ? -0.12 : 0.42, top = max(0, u - 0.72) / 0.28; return pose({ hip: [0.2, mid(10.4, 13.6, u) + top * 0.6, s * mid(0.9, 0.3, u)], lean: mid(10, -1.6, u), bank: -4 * u + s * 3, twist: s * 3, L: { at: [1.6, 2.7 + top * 0.8, 1], pitch: top * 22 }, R: { at: [-0.6, 2.7 + top * 0.8, -1], pitch: 4 + top * 24 }, lamp: { at: [mid(8, 2.6, u), mid(22.4, 37.4, u), mid(6.4, 12.8, u)], bend: [-0.6, -0.8, 0.9], grip: 'fist' }, free: { at: [mid(6.4, 0.6, u), mid(21.6, 15, u), mid(-6.6, -8.6, u)], bend: [-0.8, -0.5, -0.9], grip: 'fist' }, head: [0.2 - u * 0.3, u * 0.5 - 0.3, -0.4 * u + s * 0.3], air: [0.2, 0], rise: p < 0.14 ? 0.8 : p > 0.9 ? -0.8 : 0, shrug: 0.6 * (1 - u) }); }),
  /** 三、二、一：一只手攥着提环，一只手托着灯底，把灯抱在胸口；一秒蹲低一截，膝盖往两边撇开，越来越憋不住 */
  coil: { len: 3, keys: Array.from({ length: 13 }, (_, n) => { const i = min(n, 11), j = Math.floor(i / 4), r = i % 4, d = j + [0.35, 0, 0.1, 0.1][r], z = (r % 2 ? 1 : -1) * 0.26 * j; return [n / 4, pose({ hip: [-0.9 - d * 0.5, 11.8 - d * 2, z], lean: 5 + d * 4, L: { at: [2 + d * 0.3, 2.7, 0.8 + d * 1.1], pitch: 0, out: 0.4 + d * 0.5, knee: 0.8 + d * 1.7 }, R: { at: [1.4 + d * 0.3, 2.7, -0.8 - d * 1.1], pitch: 0, out: -0.4 - d * 0.5, knee: -0.8 - d * 1.7 }, ...HUG(d * 0.5, z), head: [0.4, -0.2 - d * 0.2, z * 0.8], shrug: 0.5 + d * 0.5, air: [0.1, z] })]; }) },
  /** 到点了：一蹬，整个人蹿起来，灯捅上天，在半空里张成一个大字，落下来颠一下，灯还举着 */
  blast: seq(
    [0, pose({ hip: [-2.1, 7.2], lean: 15, L: { at: [2.6, 2.7, 3.2], pitch: 0, out: 1.4, knee: 4.4 }, R: { at: [2, 2.7, -3.2], pitch: 0, out: -1.4, knee: -4.4 }, ...HUG(1.2, 0), head: [0.5, -0.8, 0], shrug: 1.6, rise: 0.8 })],
    [0.07, pose({ hip: [0, 14.4], lean: 2, L: { at: [0.8, 4.4, 2], pitch: 52 }, R: { at: [-0.8, 4.6, -2], pitch: 56 }, lamp: { at: [8, 31, 6] }, free: { at: [7.4, 23, -5.4] }, head: [0.2, -0.2, 0], rise: -1.4 })],
    [0.16, pose({ hip: [0.2, 19.6], lean: -3, L: { at: [-0.4, 9.4, 1.6], pitch: 62 }, R: { at: [-1.4, 9, -1.6], pitch: 66 }, lamp: arm(150, 1, 3), free: arm(138, -1, 2), head: [-0.1, 0.3, 0], rise: -1 })],
    [0.3, pose({ hip: [0, 25.4], lean: -5, L: { at: [0.6, 15.4, 5], pitch: 34 }, R: { at: [0.4, 14.8, -5.4], pitch: 38 }, lamp: arm(158, 1, 3), free: arm(128, -1, 1.4), head: [-0.2, 0.4, -0.3], rise: 0.2 })],
    [0.42, pose({ hip: [0, 24.4], lean: -4, L: { at: [0.8, 13.8, 5.4], pitch: 24 }, R: { at: [0.6, 13.4, -5.6], pitch: 28 }, lamp: arm(154, 1, 3), free: arm(120, -1, 1.4), head: [-0.2, 0.4, -0.3], rise: 1.2 })],
    [0.54, pose({ hip: [0, 17], lean: 2, L: { at: [1.4, 5.8, 1.8], pitch: 14 }, R: { at: [0, 5.4, -1.8], pitch: 18 }, lamp: arm(148, 1, 3), free: arm(112, -1, 1.4), rise: 2 })],
    [0.62, pose({ hip: [-0.8, 9.4], lean: 13, L: { at: [1.8, 2.7, 1.6], pitch: 0 }, R: { at: [-0.8, 2.7, -1.6], pitch: 5 }, lamp: { at: [6.4, 31.6, 10.6] }, free: arm(84, -1, 2.4), head: [0.3, -0.4, 0], rise: 1 })],
    [0.76, pose({ hip: [0.2, 14.2], lean: -2, bank: -5, L: { at: [1.6, 3.2, 1], pitch: 18 }, R: { at: [-0.6, 3.2, -1], pitch: 22 }, lamp: { at: [5, 38, 9.2] }, free: arm(52, -1, 1.4), head: [0, 0.3, -0.4], rise: -0.4 })],
    [1, pose({ hip: [0.2, 13.2], bank: -5, L: { at: [1.6, 2.7, 0.8], pitch: 2 }, R: { at: [-0.6, 2.8, -0.8], pitch: 8 }, lamp: { at: [5.4, 37.4, 9.2] }, free: { at: [0.4, 14.6, -7.6] }, head: [0, 0, -0.5] })]),
  /** 拱手拜年：一只手包着另一只手，在胸前晃三下，身子跟着往前送 */
  greet: cyc(0.56, 8, (q) => { const k = 0.5 - 0.5 * cos(q * TAU), h = 0.5 - 0.5 * cos((q - 0.1) * TAU); return pose({ rest: [2.2, 9.7, 10.4], hip: [-0.4 - k * 0.6, 12.9 - k * 0.5], lean: 4 + k * 9, L: { at: [1, 2.7, 1], pitch: 0 }, R: { at: [0.4, 2.7, -1], pitch: 0 }, lamp: { at: [9.4, 25.6 - k * 2.8, 0.9], bend: [-0.3, -0.7, 1], grip: 'fist' }, free: { at: [10, 25.2 - k * 2.8, -0.7], bend: [-0.3, -0.7, -1], grip: 'fist' }, head: [0.4 + h * 0.5, -h * 0.9, 0], air: [0.2 + k * 0.2, 0] }); }),
  /** 往床上一倒：先一蹲，跳起来，手脚摊开摔下去，弹一下 */
  flop: seq(
    [0, STAND],
    [0.12, pose({ rest: DOWN, hip: [-0.6, 10.6], lean: 12, lamp: { at: [-3, 16, 8] }, free: { at: [-3, 16, -8] }, head: [0.2, 0.2, 0] })],
    [0.24, pose({ rest: DOWN, hip: [-1, 18.6], lean: -14, L: { at: [5.4, 10.6, 1.6], pitch: 6 }, R: { at: [4.6, 9, -1.6], pitch: 10 }, lamp: { at: [2, 34, 12] }, free: { at: [2, 34, -12] }, head: [-0.2, 0.3, 0], rise: -0.6 })],
    [0.36, pose({ rest: DOWN, hip: [-3, 9], lean: -48, L: { at: [8, 9, 1.8], pitch: -40 }, R: { at: [7, 10.6, -1.8], pitch: -44 }, lamp: { at: [3, 27, 13] }, free: { at: [3, 27, -13] }, rise: 1.2 })],
    [0.44, flat({ hip: [-1, 2.8], lean: -84, L: { at: [8.6, 8.4, 2.2], pitch: -60 }, R: { at: [8, 7, -2.2], pitch: -60 }, lamp: { at: [2, 30.6, 11] }, free: { at: [2, 22.4, -13] }, rise: 2.4 })],
    [0.54, flat({ hip: [-1, 4.8], lean: -76, bank: 4, L: { at: [10, 4.6, 4.4], pitch: -66 }, R: { at: [7.4, 4.6, -2.6], pitch: -50 }, lamp: { at: [2.4, 31, 10.4] }, free: { at: [3, 20.4, -12.6] }, rise: -0.8 })],
    [0.66, flat({ hip: [-1, 3], bank: 5, L: { at: [10, 4, 5], pitch: -70 }, R: { at: [7, 4, -2.8], pitch: -46 }, lamp: { at: [2.4, 31, 9.6] }, free: { at: [3, 19.4, -12] }, rise: 0.6 })],
    [0.9, SPRAWL]),
  /** 拉被子：两只手伸下去，揪住，一点一点拽到下巴底下 */
  tuck: seq(
    [0, SPRAWL],
    [0.3, flat({ lean: -58, lamp: { at: [7, 13, 4.4] }, free: { at: [7, 13, -4.4] }, head: [0.4, 0, 0] })],
    [0.55, flat({ lean: -66, lamp: { at: [6.6, 17, 4.4] }, free: { at: [6.6, 17, -4.4] } })],
    [0.75, flat({ lean: -76, lamp: { at: [6, 21, 4] }, free: { at: [6, 21, -4] } })],
    [1, flat({ lamp: { at: [5.4, 23, 3.8] }, free: { at: [5.4, 23, -3.8] } })]),
  /** 爬上去：蹲、蹿、两只手扒住；蹬两下腿；一使劲，胸口过了沿，一条腿先上去，站起来。手一直钉在沿上，是人绕着手上去 */
  climb: seq(
    [0, pose({ rest: 'arm', hip: [-0.8, 9.8], lean: 18, L: { at: [1.6, 2.7, 0.6], pitch: 6 }, R: { at: [-1.4, 3, -0.6], pitch: 18 }, lamp: { at: [-4, 15, 7.6] }, free: { at: [-5, 15, -7.6] }, head: [0.2, 0.6, 0] })],
    [0.1, hung({ hip: [0.6, 17.4], lean: -2, L: { at: [-1.4, 6.2, 0.4], pitch: 58 }, R: { at: [-3.4, 7.4, -0.4], pitch: 66 }, lamp: { at: [4, 40, 9], world: true, grip: 'open' }, free: { at: [4, 41, -9], world: true, grip: 'open' }, head: [0, 0.4, 0], rise: -1 })],
    [0.18, hung({ hip: [0.4, 19.8], lean: 2, L: { at: [-1.6, 8.6, 0.4], pitch: 70 }, R: { at: [-2.6, 9, -0.4], pitch: 74 }, head: [0.2, -0.6, 0], rise: 0.8 })],
    [0.3, hung({ hip: [-0.6, 18.8], lean: 5, L: { at: [2, 8, 0.4], pitch: 60 }, R: { at: [1.2, 7.6, -0.4], pitch: 66 }, head: [0.2, -1.4, 0], shrug: 0.6 })]),
  /** 吊着蹬腿找落脚的地方：脚往墙上一下一下蹬，身子跟着扭 */
  scrabble: cyc(0.62, 8, (q) => { const k = sin(q * TAU), c = cos(q * TAU); return hung({ hip: [-0.2, 19 + abs(k) * 0.5, k * 0.5], lean: 4, bank: k * 5, L: { at: [2.4 + c * 2.6, 9.4 + k * 3.4, 0.6], pitch: 44 - c * 22 }, R: { at: [2.4 - c * 2.6, 9.4 - k * 3.4, -0.6], pitch: 44 + c * 22 }, head: [0.3, -1.3, -k * 0.6], air: [0.1, -k * 0.3] }); }),
  /** 翻上沿去 */
  mount: seq(
    [0, hung({ hip: [-0.4, 18.6], lean: 6, L: { at: [3.6, 9.4, 0.6], pitch: 40 }, R: { at: [1, 7.8, -0.6], pitch: 60 }, head: [0.2, -1.6, 0] })],
    [0.14, hung({ hip: [0.2, 24.6], lean: 10, L: { at: [4, 15, 0.8], pitch: 34 }, R: { at: [0, 13.4, -0.6], pitch: 66 }, head: [0.4, -0.4, 0], rise: -1 })],
    [0.28, hung({ hip: [0.6, 31.4], lean: 22, L: { at: [4.4, 21.6, 1], pitch: 30 }, R: { at: [-1.4, 20, -0.6], pitch: 72 }, head: [0.6, 0, 0], rise: -1.2 })],
    [0.42, hung({ hip: [1.6, 37], lean: 38, L: { at: [1.4, 29.4, 2.6], pitch: 56, knee: 3.4 }, R: { at: [-1.6, 26, -0.6], pitch: 72 }, ...PALMS(9.6, 9.4), head: [0.2, -0.2, 0.4] })],
    // 一条腿往旁边一甩，膝盖先跪上沿，喘半口气，另一条腿再蜷上来。两只手一直撑着沿，脚踩实了才松
    [0.52, hung({ hip: [2.2, 40.6], lean: 42, bank: -9, L: { at: [2.2, 44.4, 6.6], pitch: 44, knee: 5.2 }, R: { at: [-1.4, 30, -0.8], pitch: 66, knee: -0.8 }, ...PALMS(10, 9), head: [-0.2, -0.3, 0.6], shrug: 0.8 })],
    [0.64, hung({ hip: [3, 44.6], lean: 42, bank: -7, L: { at: [3.2, 46.2, 5.4], pitch: 24, knee: 5 }, R: { at: [0.2, 36, -1.6], pitch: 58, knee: -2.6 }, ...PALMS(10.8, 8.4), head: [-0.4, 0, 0.4], shrug: 0.6 })],
    [0.76, hung({ hip: [3.8, 48.6], lean: 40, L: { at: [6, 46.7, 2.6], pitch: 0, knee: 3.6 }, R: { at: [4.6, 46.7, -2.6], pitch: 14, knee: -3.6 }, ...PALMS(12, 7), head: [-0.4, -0.2, 0.2] })],
    [0.88, pose({ rest: 'arm', hip: [4.6, 50.4], lean: 27, L: { at: [6.6, 45.2, 1], pitch: 0, knee: 1.8 }, R: { at: [4.4, 45.2, -1], pitch: 10, knee: -1.8 }, lamp: { at: [4, 17.4, 8] }, free: { at: [4.6, 17.4, -8] }, head: [0, -0.2, 0], hem: [0.4, 0.6, 0, 0.1] })],
    [1.04, pose({ hip: [5.4, 54.7], lean: 3, L: { at: [7.2, 44.4, 0.4], pitch: 0 }, R: { at: [5, 44.4, -0.4], pitch: 0 } })]),
  /** 坐滑梯，斜着朝你滑过来：滑道往前十格低四格，屁股坐在道上，两条腿顺着道伸出去，人往后仰，一只手把灯甩得老高，一只手撑着道，衣摆让风往后兜。底下时不时颠一下 */
  slide: cyc(0.44, 6, (q) => { const k = sin(q * TAU), j = max(0, sin(q * TAU + 0.5)) ** 2; return pose({ hip: [-2.4, 9 + j * 1.3], lean: -29 + j * 7, bank: k * 2.6, L: { at: [8.7, 3.9 + j * 1.2, 1.9], pitch: -34 - k * 9, out: 0.8 }, R: { at: [7.2, 4.6 + j * 2.6, -1.9], pitch: -26 + k * 12, out: -0.8 }, lamp: { at: [-1.6, 30.4 + j, 12.2 + k * 0.5], grip: 'fist' }, free: { at: [-4, 13.7 + j * 0.6, -9], grip: 'flat' }, head: [0.4 + j * 0.4, 0.2 + j * 0.5, -k * 0.5], air: [1.6, k * 0.45], hem: [-1.5 - k * 0.5, 0.9 + k * 0.5, 0, 0.1], rise: 1 + k * 0.6 }); }),
  /** 晕得站不住：膝盖一软，一屁股坐到地上，两条腿往前一撇，鞋底冲着你。灯往地上一顿，另一只手在旁边撑着。倒着放就是爬起来 */
  plop: seq(
    [0, STAND],
    [0.3, pose({ hip: [-1.8, 8.6], lean: 17, bank: -3, L: { at: [2.8, 2.7, 1.6], pitch: 0 }, R: { at: [1.8, 2.7, -1.6], pitch: 0 }, lamp: { at: [4.6, 17, 10], grip: 'fist' }, free: { at: [4, 17, -10], grip: 'open' }, head: [0.3, -0.4, -0.4] })],
    [0.62, pose({ hem: [0, 0.6, 0, 0.2], hip: [-2.8, 3.8], lean: -12, bank: 2, L: { at: [6.6, 8, 4.2], pitch: -52, out: 1.4 }, R: { at: [6, 7.4, -4.2], pitch: -50, out: -1.4 }, lamp: { at: [2.6, 21, 11.6], grip: 'fist' }, free: { at: [0.4, 18, -11.6], grip: 'open' }, head: [-0.3, 0.3, 0.4], rise: 1.6 })],
    [1, DAZED(0, -4)]),
  /** 坐在地上还在晕：身子慢慢打着圈 */
  woozy: cyc(0.8, 4, (q) => DAZED(sin(q * TAU) * 10, -4 - cos(q * TAU) * 6)),
  /** 背对着你看烟花：灯举着，重心从这只脚换到那只脚，看到高兴的时候踮一下。头发往后仰着，脸冲着天 */
  admire: cyc(3.2, 16, (q) => { const k = sin(q * TAU), h = sin((q - 0.08) * TAU), hop = max(0, sin(q * TAU * 2 - 0.9)) ** 3; return pose({ hip: [-0.4, 13 + hop * 0.9, k * 1.3], lean: -5 - hop, bank: k * 4, L: { at: [0.9, 2.7 + hop * 0.7, 1.4], pitch: hop * 26 + max(0, -k) * 14 }, R: { at: [0.3, 2.7 + hop * 0.7, -1.4], pitch: hop * 26 + max(0, k) * 14 }, lamp: { at: [2.4, 36.6 + h * 0.8 + hop, 11.8 + k * 0.8], bend: [-0.4, -0.6, 1], grip: 'fist' }, free: { at: [1.4, 15.4 + hop * 5, -8.4 - hop * 3 + k * 0.4] }, head: [-0.9, 0.2, h * 1.1], air: [0.15, -k * 0.35] }); }),
  /** 灯越来越暗，举到耳朵边上摇一摇，听听里头还剩多少。前五张在摇，后三张停下来歪着头听 */
  rattle: { len: 8, loop: true, keys: Array.from({ length: 9 }, (_, n) => { const i = n % 8, k = [0, 1, -1, 1, -1, 0, 0, 0][i], ear = i > 4 ? 1 : 0; return [n, pose({ hip: [0, 13.2 - abs(k) * 0.5 - (k < 0 ? 0.6 : 0), 0.5], bank: 2 - k * 1.6 + ear * 2.4, lean: -1, R: { at: [-0.8, 2.7, -1.2], pitch: 5 }, lamp: { at: [2.8, ear ? 38.4 : 36.8 + k * 2.4, 11.6 + k * 1.2], bend: [-0.4, -0.6, 1], grip: 'fist' }, free: { at: [2.4 + k * 0.8, 15.8 + abs(k) * 1.2, -8.2] }, head: [0.2, -0.2, 0.7 + ear * 0.8], shrug: 0.5 - ear * 0.3 })]; }) },
  /** 手里的灯忽然大亮：人往后一缩，灯推得老远，另一只手挡在眼前；从指头缝里瞄一眼，手才放下来 */
  dazzle: seq(
    [0, pose({ hip: [0, 13.1], lean: -1, lamp: { at: [4.4, 35.4, 11.4], bend: [-0.4, -0.6, 1], grip: 'fist' }, free: { at: [4, 17, -8] }, head: [0.1, 0, 0.6] })],
    [0.08, pose({ hip: [-1.8, 11.2], lean: -9, bank: -5, L: { at: [2.6, 3, 1.2], pitch: -8 }, R: { at: [-2.6, 2.7, -1.2], pitch: 6 }, lamp: { at: [8, 33, 13], bend: [-0.4, -0.8, 1], grip: 'fist' }, free: { at: [9.4, 29.4, -5], bend: [-0.3, -0.5, -1], grip: 'open' }, head: [-0.6, -0.4, -0.8], shrug: 1.6, rise: -1, air: [-0.6, 0] })],
    [0.18, pose({ hip: [-2.6, 10.8], lean: -14, bank: -7, L: { at: [2.8, 3.2, 1.2], pitch: -14 }, R: { at: [-3.4, 2.7, -1.4], pitch: 8 }, lamp: { at: [8.6, 32, 13.4], bend: [-0.4, -0.8, 1], grip: 'fist' }, free: { at: [10.2, 34.4, -1.2], bend: [-0.3, -0.5, -1], grip: 'open' }, head: [-0.8, -0.6, -1.2], shrug: 1.8, rise: 0.6, air: [-0.3, 0] })],
    [0.5, pose({ hip: [-2.2, 11.4], lean: -11, bank: -6, L: { at: [2.8, 2.8, 1.2], pitch: -4 }, R: { at: [-3, 2.7, -1.4], pitch: 6 }, lamp: { at: [8.6, 32.4, 13], bend: [-0.4, -0.8, 1], grip: 'fist' }, free: { at: [10.4, 34, -1], bend: [-0.3, -0.5, -1], grip: 'open' }, head: [-0.7, -0.4, -1], shrug: 1.4 })],
    [0.66, pose({ hip: [-1.2, 12.2], lean: -5, bank: -3, L: { at: [2.4, 2.7, 1], pitch: 0 }, R: { at: [-2, 2.7, -1], pitch: 4 }, lamp: { at: [8, 32.6, 12], bend: [-0.4, -0.8, 1], grip: 'fist' }, free: { at: [10.4, 30, -3.4], bend: [-0.3, -0.5, -1], grip: 'open' }, head: [0, 0, 0.4], shrug: 0.8 })],
    [0.86, pose({ hip: [0.2, 13.2], lean: 2, L: { at: [2, 2.7, 0.8], pitch: 0 }, R: { at: [-1, 2.7, -0.8], pitch: 2 }, lamp: { at: [8, 31.6, 9.6], bend: [-0.4, -0.8, 1], grip: 'fist' }, free: { at: [5, 18, -7.6] }, head: [0.5, 0, 0.8], rise: -0.4 })]),
  /** 蹿上去抓住绳：蹲下，灯往后腰一挂；踮脚一蹬，人在半空，手往上够；抓住了，人往下一坠，拉得长长的；蜷起腿夹住绳 */
  latch: seq(
    [0, pose({ rest: [-5.8, 14.8, 1.6], hip: [-1.2, 9.8], lean: 13, L: { at: [1.8, 2.7, 0.6], pitch: 2 }, R: { at: [-1.6, 3.2, -0.6], pitch: 18 }, ...ROPED(20, 18.4, 7), head: [-0.4, 0, 0], lift: 1, rise: 0.8, hem: [0, 0.3, 0, 0.12] })],
    [1, pose({ rest: [-5, 17, 1.6], hip: [-0.2, 14.6], lean: 1, L: { at: [0.2, 4.6, 0.6], pitch: 44 }, R: { at: [-1.6, 5, -0.6], pitch: 50 }, ...ROPED(24.8, 23.2, 1.6), head: [-0.6, 0.2, 0], lift: 1, rise: -0.8, hem: [-0.4, -0.4, 0, 0] })],
    [2, pose({ rest: [-4.6, 21, 1.6], hip: [0.4, 19.4], lean: -6, L: { at: [-0.4, 8.4, 0.6], pitch: 60 }, R: { at: [-2.2, 9.4, -0.6], pitch: 68 }, ...ROPED(34.2, 32.6, 0.6), head: [-0.6, 0.4, 0], lift: 1, rise: -1.2, hem: [-0.6, -0.7, 0, 0] })],
    [3, pose({ rest: [-4.4, 21.6, 1.6], hip: [1.4, 18.4], lean: -10, L: { at: [3, 7.4, 0.6], pitch: 40 }, R: { at: [-0.4, 7.6, -0.6], pitch: 54 }, ...ROPED(43.4, 40.6), head: [-0.4, 0.2, 0], lift: 1, shrug: 1, rise: 2, hem: [0.3, 1, 0, 0.3] })],
    [4, pose({ rest: [-5, 19.4, 1.6], hip: [0.2, 16.8], lean: -5, L: { at: [ROPE - 1.8, 14.2, -0.9], pitch: 26, out: -1, knee: 2.4 }, R: { at: [ROPE - 3.2, 12.4, 0.9], pitch: 34, out: 1, knee: -2.4 }, ...ROPED(40, 37), head: [-0.6, 0.3, 0], lift: 1, rise: 0.6, hem: [0.2, 0.5, 0, 0.2] })]),
  /** 顺着光往上爬，灯别在后腰上。脚夹住一蹬，人往上一蹿；两只手一前一后往上够；吊着，把膝盖收上来，再蹬。人比绳子快的时候往上走，够手的时候跟着绳子往下坠一点。身子往后坐、仰着头看上头，手才不挡脸 */
  shin: cyc(0.8, 8, (q) => {
    const span = (x, y) => soft((q - x) / (y - x)), up = q < 0.42 ? mid(14.8, 20.6, span(0, 0.42)) : mid(20.6, 14.8, span(0.44, 1)), k = (up - 14.8) / 5.8;
    /** 手（脚）从 from 抓住，到 to 松开，抓着的时候跟着绳子往下走，松开了再往上够到 top */
    const hold = (from, to, top) => { const v = ((q - from) % 1 + 1) % 1, g = to - from + 1, t = (v - g) / (1 - g); return v < g ? { y: top - PULL * v, off: 0 } : { y: mid(top - PULL * g, top, soft(t)), off: sin(PI * t) }; }, l = hold(0.58, 0.4, 41.8), r = hold(0.73, 0.55, 38.6), f = hold(0.96, 0.5, 15), rise = q < 0.42 ? 1 : -1;
    return pose({ rest: [mid(-5.6, -4.6, k), up + 2.4, 1.6], hip: [mid(-0.6, 1.9, k), up], lean: mid(-3, -13, k), twist: (l.off - r.off) * 9, bank: (r.off - l.off) * 3, L: { at: [ROPE - 1.6 - f.off, f.y + 0.7, -0.9], pitch: 28, out: -1, knee: 2.6 * (1 - k) }, R: { at: [ROPE - 2.2 - f.off, f.y - 0.5, 0.9], pitch: 34, out: 1, knee: -2.6 * (1 - k) }, lamp: { at: [ROPE - 1.4 * l.off, l.y, 0.4 + 2.2 * l.off], world: true, bend: [-0.3, -1, 0.8], grip: l.off > 0.3 ? 'open' : 'fist' }, free: { at: [ROPE - 1.4 * r.off, r.y, -0.4 - 2.2 * r.off], world: true, bend: [-0.3, -1, -0.8], grip: r.off > 0.3 ? 'open' : 'fist' }, head: [-0.6, 0.3 + k * 0.3, 0], lift: 1, air: [0.2, 0], hem: [-0.3, -0.5 * rise, 0, 0.1], rise: -rise * 0.5 });
  }),
  /** 正对着你盘腿坐下 */
  squat: seq(
    [0, STAND],
    [0.12, pose({ rest: BESIDE, hip: [-1.4, 9.4], lean: 20, L: { at: [2, 2.7, 2], pitch: 0, out: 0, knee: 1.6 }, R: { at: [2, 2.7, -2], pitch: 0, out: 0, knee: -1.6 }, lamp: { at: [6, 15, 5] }, free: { at: [6, 15, -5] }, head: [0.6, -0.6, 0] })],
    [0.26, pose({ rest: BESIDE, hem: [0, 0.6, 0, 0.2], hip: [-3, 4.6], lean: 10, L: { at: [3, 3, 1.2], pitch: 0, out: -1.4, knee: 4.4 }, R: { at: [3, 3, -1.2], pitch: 0, out: 1.4, knee: -4.4 }, lamp: { at: [6, 16, 6] }, free: { at: [6, 16, -6] }, head: [0.6, -0.4, 0], rise: 0.8 })],
    [0.34, pose({ rest: BESIDE, hem: POOL, hip: [-3, 3.1], lean: 7, ...LOTUS, lamp: { at: [4.6, 14.2, 7.2] }, free: { at: [4.6, 14.2, -7.2] }, head: [0.6, -0.6, 0] })],
    [0.5, pose({ rest: BESIDE, hem: POOL, hip: [-3, 3.2], lean: 4, ...LOTUS, lamp: { at: [4.6, 14.8, 7.2] }, free: { at: [4.6, 14.8, -7.2] }, head: [0.6, -0.2, 0] })]),
  /** 盘腿坐着抬头看墙上：0 1 正前面，2 3 往画面左边，4 5 往右边，6 7 两只手一扬（咦？），8 到 11 朝它挥手 */
  marvel: { len: 12, loop: true, keys: Array.from({ length: 13 }, (_, n) => { const i = n % 12, side = i < 2 || i > 5 ? 0 : i < 4 ? -1 : 1, b = (i % 2) * 0.5, sit = (o) => pose({ rest: BESIDE, hem: POOL, hip: [-3, 3.2], lean: -4 - b, ...LOTUS, lamp: { at: [4.4, 14.6, 7.4] }, free: { at: [4.4, 14.6, -7.4] }, head: [-0.2, 0.4 + b * 0.4, side * 0.7], turn: side, lift: 1, ...o });
    if (i < 6) return [n, sit()]; if (i < 8) return [n, sit({ lean: -11, lamp: { at: [3, 27 + b * 2, 11.6], grip: 'open' }, free: { at: [3, 27 + b * 2, -11.6], grip: 'open' }, rise: 1, shrug: 0.8 })]; const k = [0, 1, 0, -1][i - 8]; return [n, sit({ lean: -5, bank: -2 - k, free: { at: [3.4, 31.4 - abs(k) * 0.8, -10.4 - k * 3.4], bend: [-0.4, -1, -0.5], grip: 'open' } })]; }) },
  /** 坐着转身：手在背后撑着，两只脚一前一后蹬地，屁股一点一点挪过去 */
  scoot: { len: 2, loop: true, keys: [0, 1, 0].map((j, n) => [n, pose({ rest: BESIDE, hem: [-0.2, 0, 0, 0.12], hip: [-3, 3.6 + j * 0.3], lean: -13, L: { at: [j ? 5 : 7.8, 2.7, 1.5], pitch: j ? 0 : -8, knee: 1.6 }, R: { at: [j ? 7.8 : 5, 2.7, -1.5], pitch: j ? -8 : 0, knee: -1.6 }, lamp: { at: [-5.6, 15.4, 6.4], bend: [-1, 0.2, 0.8], grip: 'flat' }, free: { at: [-5.6, 15.4, -6.4], bend: [-1, 0.2, -0.8], grip: 'flat' }, head: [0.5, 0, 0], lift: 1 })]) },
  /** 比手影：盘腿坐在灯后头，两只手举在灯前面。前四张一只手竖着、一只手托着（兔子）；中间四张手腕搭着手腕扇（鸟）；后四张两只手平着往旁边伸，底下那只一张一合（小狗） */
  puppet: { len: 12, loop: true, keys: Array.from({ length: 13 }, (_, i) => { const j = i % 12, bird = j >= 4 && j < 8, dog = j >= 8, k = [0, 1, 0, -1, 1, 0.2, -1, 0.2, 0, 1, 0, 0.4][j]; return [i, pose({ rest: BESIDE, hem: POOL, hip: [-3, 3.2], lean: 4 + (bird ? -k * 2.4 : dog ? k * 3.4 : k * 1.8), bank: bird || dog ? 0 : -k * 2, ...LOTUS, lamp: { at: bird ? [9.4, 24 + k * 1.4, 4.4 + k * 1.6] : dog ? [9.8, 25.4, -3.4] : [9, 22, 1.8], bend: [-0.4, -0.8, 1], grip: 'open' }, free: { at: bird ? [9.4, 24 + k * 1.4, -4.4 - k * 1.6] : dog ? [9.4, 21.6 - k * 1.8, -5.4] : [9.8, 25 + k * 0.6, -1.4], bend: [-0.4, -0.8, -1], grip: 'open' }, head: [0.6, -0.4, -1 + (bird ? 0 : k * 0.4)], air: [0.15, 0] })]; }) },
  /** 坐在窗口上钓鱼。0 到 3 等着，4 到 6 往后一扬、甩出去，7 到 9 有东西咬钩、跟它较劲，10 到 13 一把拽上来；17 缩一小下，14 整个人往后一仰，15 看着它从头顶上过去，16 看灯 */
  fish: { len: 18, loop: true, keys: Array.from({ length: 19 }, (_, n) => { const i = n % 18, sit = (o) => pose({ hem: [0, 0, 0, 0.14], hip: [-2, 7.4], L: { at: [2.6, -1.4, 0.7], pitch: 40 }, R: { at: [2.4, -1.4, -0.7], pitch: 40 }, lamp: { at: [4.6, 17, 6] }, rest: [-1, 14.4, 9.4], air: [0.25, 0], ...o }), hands = (f, u, z = 0) => ({ free: { at: [f, u, -2.6 + z], bend: [-0.6, -0.8, -0.8], grip: 'fist' }, lamp: { at: [f - 2.4, u - 2.6, 1.2 + z], bend: [-0.6, -0.8, 0.8], grip: 'fist' } });
    /* 往后一扬：一只手抡，另一只撑着窗沿 */ const cast = (f, u, z) => ({ free: { at: [f, u, z], bend: [-0.6, -0.4, -1], grip: 'fist' }, lamp: { at: [3.4, 14.6, 6.4] } });
    if (i < 4) { const k = sin((i / 4) * TAU); return [n, sit({ ...hands(8.4, 19.6 + k * 0.3), lean: 3 + k * 0.6, L: { at: [3.2 + k * 3.6, -1 + max(0, k) * 2, 0.9], pitch: 30 - k * 34 }, R: { at: [3.2 - k * 3.6, -1 + max(0, -k) * 2, -0.9], pitch: 30 + k * 34 }, head: [0.6, -0.5, k * 0.3] })]; }
    if (i < 7) return [n, [sit({ ...cast(-3, 29.6, -13.4), lean: -13, twist: -14, bank: 5, L: { at: [5.4, 1.2, 1.1], pitch: 4 }, R: { at: [1, -1.2, -0.9], pitch: 46 }, head: [0.2, 0.2, 0.6], air: [-0.2, 0] }), sit({ ...cast(1.6, 36, -11.6), lean: 2, twist: -4, bank: 3, L: { at: [1.4, -1.2, 0.9], pitch: 44 }, R: { at: [4.6, 0.6, -1.1], pitch: 12 }, head: [0.2, 0, 0.6], air: [0.4, 0] }), sit({ ...hands(10.4, 22), lean: 13, head: [0.4, -0.3, 0], air: [0.8, 0] })][i - 4]];
    if (i < 10) { const k = [0, 1, -1][i - 7]; return [n, sit({ ...hands(7.4 - k * 0.4, 21.4 + k), lean: -10 - k * 3, bank: k * 4, L: { at: [4.6, 1.2, 1.4], pitch: 10 }, R: { at: [4.4, 1, -1.4], pitch: 14 }, head: [0.9, -0.4, k * 0.5], air: [0.3, k * 0.3], shrug: 0.8 })]; }
    return [n, [sit({ ...hands(8, 20), lean: 2, head: [0.8, -0.9, 0], shrug: 0.6 }), sit({ ...hands(3, 31, -1), lean: -20, L: { at: [6.4, 3.4, 1.8], pitch: -10 }, R: { at: [6, 3, -1.8], pitch: -6 }, rise: 1, air: [-0.3, 0] }), sit({ ...hands(3.4, 30, -1), lean: -14, L: { at: [5.6, 2, 1.6], pitch: 0 }, R: { at: [5.2, 1.8, -1.6], pitch: 4 }, head: [-0.2, 0.4, 0] }), sit({ ...hands(5, 26, -1), lean: -5, head: [0, 0.3, 0] }),
      /* 靴子里蹦出一条鱼：往后一缩 */ sit({ ...hands(3.6, 25, -1), hip: [-3, 7.8], lean: -21, bank: -3, L: { at: [6.8, 4, 2.4], pitch: -16 }, R: { at: [6, 3.2, -2.4], pitch: -10 }, head: [-0.8, 0.4, 0], shrug: 1.6, rise: 1.2, air: [-0.5, 0] }), /* 它从头顶上过去 */ sit({ ...hands(5, 24.6, -1), lean: -14, L: { at: [5, 1.4, 1.6], pitch: 6 }, R: { at: [4.6, 1, -1.6], pitch: 10 }, head: [-1.1, 0.9, 0], shrug: 0.6, rise: 0.5 }), /* 钻进灯里去了：扭过去看灯 */ sit({ ...hands(6, 22.4, -1), lean: 0, bank: 4, twist: 6, L: { at: [3.4, -0.8, 1.2], pitch: 26 }, R: { at: [3, -1.2, -1], pitch: 34 }, head: [0.3, 0, 1] }), /* 靴子里有东西：先只缩一小下 */ sit({ ...hands(4.4, 25.6, -1), lean: -10, bank: -1.5, L: { at: [4.6, 0.6, 1.4], pitch: 14 }, R: { at: [4.2, 0, -1.4], pitch: 20 }, head: [-0.4, 0.2, 0], shrug: 1, rise: 0.6 })][i - 10]]; }) },
};
