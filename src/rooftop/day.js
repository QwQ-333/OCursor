// 一天里的颜色。料子只有一套正午的颜色，别的钟点 = 它 × 现在的底色 ÷ 正午的底色。
// 最后做成一张小色表：横着是料子（32 以后是远处的一层层），竖着是「晒到 / 没晒到 / 灯照到 / 光从布后面透过来」各五档。
import { MATS, M } from './stuff.js';
import { clamp } from './form.js';

const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
export const ramp = (h, a, b) => clamp((h - a) / (b - a), 0, 1);
const lerp = (a, b, t) => a.map((v, i) => (Array.isArray(v) ? lerp(v, b[i], t) : v + (b[i] - v) * t));
/** near：近处晒到的亮中暗、没晒到的亮中暗；far：最远处晒到和没晒到的；sky：从头顶到天边 */
const look = (near, far, sky) => ({ near: near.split(' ').map(hex), far: far.split(' ').map(hex), sky: sky.split(' ').map(hex) });
const NIGHT = look('61819a 34506a 192840 294158 172539 080d19', '2f4d67 223d57', '060a16 0b1528 142841 1f3a55 2f5069');
const MIST = look('fbead0 bda58f 5e5d62 84949a 4a5f6b 1f2e3b', 'e4ddd3 bccaca', '7f9db3 9fb9c4 c3d0cd e8dcc4 ffe6ba');
const NOON = look('faf0cb a89a70 44525a 6b8798 35506a 152637', 'd3dfd6 9fbcc0', '5e93a6 86b0b4 aeccc4 d0ddcb efeed3');
const GOLD = look('fddfa6 c99767 6b4d4d 7d7180 47465c 1f1f33', 'f4c793 b68f93', '5a7396 8f8ea0 cf9f8f f3bd84 ffe2a2');
/** 太阳硬一点：晒到的更亮，影子一整块偏蓝绿，头顶也没有云影。默认不用 */
export const HARD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('sun') === 'hard';
const FIERCE = look('fff0c2 f7c587 8d6450 48687a 1f3a4c 0a1822', 'f6cf98 9a8a96', '5a7f9c 8fa0a6 cdb39a f3cd92 ffe9b0');
const DUSK = look('f9c08a b5705a 583850 6f5068 3f304e 1c1731', 'e08f7e 8f6186', '2a2752 553c72 9a5779 e08074 ffc48c');
const BLUE = look('9484a3 584c70 282846 47476c 28294a 0f1124', '7a6891 575a86', '0d1129 1f204d 3f3f70 775284 cb7d7a');
const DAY = [[0, NIGHT], [4.4, NIGHT], [5.6, BLUE], [7, MIST], [10, NOON], [14.8, NOON], [17.2, HARD ? FIERCE : GOLD], [18.5, DUSK], [19.7, BLUE], [21.2, NIGHT], [24, NIGHT]];
const WET = look('a9b8b8 76898f 3f4f5b 7d9098 4a5d6c 212d3a', '97aaad 8297a0', '465763 5b6f7a 75898f 90a3a5 abb8b4');
const LAMP = 'ffe3a3 e29a4e 7a4136 b46d40 5f3939 2a1e2e'.split(' ').map(hex);
export const COLS = 64, ROWS = 32, FAR0 = 32;

export function moment(h, wet) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1][0]) i++;
  const [h0, A] = DAY[i], [h1, B] = DAY[i + 1], t = ramp(h, h0, h1), dark = Math.max(ramp(h, 19, 21), 1 - ramp(h, 4.4, 6.5));
  const now = {}; for (const k of ['near', 'far', 'sky']) now[k] = lerp(lerp(A[k], B[k], t), WET[k], wet * (0.74 - 0.5 * dark));
  now.dark = dark; now.mist = wet * 0.3;
  // 直射的光有多强：清早和天刚黑时没有，夜里是月亮
  now.sun = Math.max(ramp(h, 5.8, 7) * (1 - ramp(h, 18.9, 19.6)), 0.5 * Math.max(ramp(h, 20.4, 21.4), 1 - ramp(h, 3.8, 5))) * (1 - 0.92 * wet);
  now.lamp = Math.max(ramp(h, 18.4, 19.3), 1 - ramp(h, 5.6, 6.6), wet * 0.85);
  return now;
}
// 钟点、太阳在哪个方向（0 正对镜头，负的往左，-180 正后方）、多高
const PATH = [[5.6, 74, 5], [7, 62, 15], [9, 38, 38], [12, -22, 60], [14.5, -64, 47], [16, -100, 30], [17.3, -124, 18], [18.7, -140, 8], [19.6, -146, 4]];
/** 光从哪边来（x 右，y 朝镜头，z 上）。早上从右前方，中午在前面高处，傍晚落到左后方，所以影子朝镜头拉过来；夜里月亮在右后 */
export function aim(h) {
  if (h > 20 || h < 5) { const u = h > 20 ? h - 20 : h + 4; return [0.6 - u * 0.05, -0.46, 0.7]; }
  let i = 0; while (i < PATH.length - 2 && h > PATH[i + 1][0]) i++;
  const [az, el] = lerp(PATH[i].slice(1), PATH[i + 1].slice(1), ramp(h, PATH[i][0], PATH[i + 1][0])).map((v) => v * Math.PI / 180);
  return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
}

/** 料子的第几档，可以是两档之间 */
const shadeOf = ({ ramp: r }, t) => { const i = Math.min(3, t | 0); return lerp(r[i], r[i + 1], t - i); };
const tone3 = (list, base, t) => { const u = t / 2, i = Math.min(1, u | 0), f = u - i; return list[base + i].map((v, c) => v + (list[base + i + 1][c] - v) * f); };
/** 把这一刻的颜色写进小色表。别的场景可以换一套料子（mats）；far0：远处从第几列开始 */
export function table(now, out, { mats = MATS, hair = M.HAIR, cols = COLS, far0 = FAR0 } = {}) {
  const put = (x, y, c) => { const o = (y * cols + x) * 4; for (let k = 0; k < 3; k++) out[o + k] = clamp(Math.round(c[k]), 0, 255); out[o + 3] = 255; };
  const lit = [0, 1, 2].map((r) => now.near[r + 3].map((v, c) => v + (now.near[r][c] - v) * Math.min(1, now.sun * 1.25)));      // 没有直射光时，晒到和没晒到一样
  const base = [...lit, ...now.near.slice(3)], sun = now.sun, noon = (t) => tone3(NOON.near, 0, t);
  const cast = (from, base0, t, m) => { const a = tone3(from, base0, t), b = noon(t), a1 = tone3(from, base0, Math.min(1, t)), b1 = noon(Math.min(1, t)), r = a.map((v, c) => (v / b[c]) * 0.55 + (a1[c] / b1[c]) * 0.45), mean = r[0] * 0.3 + r[1] * 0.55 + r[2] * 0.15, k = mats[m].accent ? 0.52 : base0 ? (mats[m].cloth ? 0.32 : 0.62) : 0.82; return shadeOf(mats[m], t).map((v, c) => v * (mean + (r[c] - mean) * k)); };
  for (let m = 1; m < mats.length; m++) for (let t = 0; t < 5; t++) {
    const s = cast(base, 0, t, m), l = cast(LAMP, 0, t, m), d = cast(LAMP, 3, t, m);
    put(m, t, s); put(m, 5 + t, m === hair ? cast(base, 3, t, m).map((v, c) => v + ([152, 164, 194][c] - v) * 0.44 * now.dark) : cast(base, 3, t, m));      // 白头发在黑处也要看得出是白的
    put(m, 10 + t, l); put(m, 15 + t, d);
    const thru = cast(base, 0, Math.max(0, t - 0.5), m), warm = [1.04, 0.95, 0.8]; put(m, 20 + t, thru.map((v, c) => v * (1 + (warm[c] - 1) * (0.4 + 0.6 * sun))));
    put(m, 25 + t, cast(LAMP, 0, Math.min(4, t * 0.7 + 0.9), m).map((v, c) => v * [1.02, 0.94, 0.84][c]));
  }
  // 远处：由近到远 30 层，往天边的颜色里化开
  for (let d = 0; d < 30; d++) { const k = Math.pow(d / 29, 1.25) * (1 - now.mist) + now.mist * Math.min(1, d / 14); for (let t = 0; t < 5; t++) { const a = tone3(base, 0, t), b = tone3(base, 3, t); put(far0 + d, t, a.map((v, c) => v + (now.far[0][c] - v) * k)); put(far0 + d, 5 + t, b.map((v, c) => v + (now.far[1][c] - v) * k)); } }
  // 云：晒到的白、没晒到的，越靠天边越像天
  for (let d = 0; d < 30; d++) { const k = d / 29 * 0.75 * (1 - now.mist) + now.mist * 1.6 * Math.min(1, d / 24); for (let t = 0; t < 5; t++) { const hi = now.far[0].map((v, c) => v + ([255, 252, 244][c] * Math.max(0.35, 1 - now.dark * 1.2) - v) * 0.55 * (0.35 + 0.65 * sun)), lo = now.far[1], c0 = hi.map((v, c) => v + (lo[c] - v) * (t / 4)); put(far0 + d, 10 + t, c0.map((v, c) => v + (now.sky[3][c] - v) * k)); } }
  // 自己发光的：门灯、窗、天窗、远处的窗；再放五个天色
  [[255, 243, 205], [255, 214, 138], [255, 196, 112], [255, 190, 110], [255, 236, 190]].forEach((c, i) => put(i, 30, c));
  now.sky.forEach((c, i) => put(i, 31, c));
  return out;
}
