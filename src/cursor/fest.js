// 过年用的：是不是除夕、离零点还有几秒，倒数的数字、烟花、「福」字。画法和 toys.js 一样，一个字一格，颜色在 INK2 里；名字用下划线开头的画在他身后。
//   数字是一根弯出来的光（霓虹灯管那样：芯子最亮，往外一圈黄、一圈橙，外头包一道深蓝边，白底黑底上都看得清）。
//   烟花不是一粒一粒现算的，是先算好一张一张的：炸开那一下最快，越飞越慢，最后被重力拽弯；从白热到黄、到橙、到红，快灭的时候一粒一粒地眨没（真烟花就是这样冷下来的）。
//   倒数的编排学自《动物森友会》的跨年：最后一分钟大家聚过来，最后十秒跟着数字挥灯，零点一到放烟花。
const { min, max, abs, sin, cos, round, floor, ceil, hypot, PI } = Math, TAU = 2 * PI, mid = (a, b, t) => a + (b - a) * t;
const grid = (w, h, fn) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || '.').join(''));
const hash = (a, b = 0) => { let t = (a * 374761393 + b * 668265263 + 974711) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

// ---------- 日子 ----------
/** 正月初一是哪天（2027 到 2036，照公布的日历抄的）。都不在一号，所以减一就是除夕 */
export const SPRING = [20270206, 20280126, 20290213, 20300203, 20310123, 20320211, 20330131, 20340219, 20350208, 20360128];
/** date 写成 20261231 这样。是过年就告诉你：哪一个年（new 元旦、spring 春节）、新的一年是几几年、是不是前一天晚上 */
export function fete(date) {
  if (!date) return null; const y = floor(date / 10000), md = date % 10000; if (md === 1231) return { kind: 'new', year: y + 1, eve: true }; if (md === 101) return { kind: 'new', year: y, eve: false };
  if (SPRING.includes(date)) return { kind: 'spring', year: y, eve: false }; if (SPRING.includes(date + 1)) return { kind: 'spring', year: y, eve: true }; return null;
}

// ---------- 数字 ----------
const LINES = {
  0: [[[5, 1], [7.7, 2.2], [9, 5.2], [9, 10.8], [7.7, 13.8], [5, 15], [2.3, 13.8], [1, 10.8], [1, 5.2], [2.3, 2.2], [5, 1]]], 1: [[[2.2, 4], [5.4, 1], [5.4, 15]], [[2.2, 15], [8.6, 15]]],
  2: [[[1.2, 4.4], [2.4, 1.9], [5, 1], [7.7, 1.9], [8.8, 4.5], [7.8, 7.4], [1.2, 15], [9, 15]]], 3: [[[1.4, 2.6], [4, 1], [7, 1.6], [8.5, 4.2], [7.2, 6.8], [4.4, 7.7], [7.7, 8.7], [9, 11.3], [7.6, 14], [4.4, 15], [1.2, 13.4]]],
  4: [[[7, 15], [7, 1], [1, 10.8], [9.6, 10.8]]], 5: [[[8.4, 1], [2.2, 1], [1.7, 7.2], [4.8, 6], [7.9, 7.3], [9, 10.5], [7.6, 13.8], [4.6, 15], [1.2, 13.6]]],
  6: [[[7.9, 1.7], [5, 2.2], [2.2, 5.8], [1, 10.2], [2.3, 13.7], [5, 15], [7.8, 13.8], [9, 11], [7.8, 8.2], [5, 7.2], [2, 8.8]]], 7: [[[1, 1], [9, 1], [4, 15]]],
  8: [[[5, 7.5], [2.5, 6.3], [1.7, 3.9], [2.9, 1.7], [5, 1], [7.1, 1.7], [8.3, 3.9], [7.5, 6.3], [5, 7.5], [2, 9], [1, 11.6], [2.3, 14.1], [5, 15], [7.7, 14.1], [9, 11.6], [8, 9], [5, 7.5]]],
}; LINES[9] = LINES[6].map((l) => l.map(([x, y]) => [10 - x, 16 - y]));
/** 从里到外：芯子、灯管、灯管背光那一圈、外头的边 */
const TUBES = { gold: ['W', 'y', 'o'], hot: ['W', 'y', 'r'], red: ['C', '9', 'R'] };
/** 一个数字。z 放大多少（不是把图放大，是重新画一遍，格子还是一样大），thin 细一点，left 还剩几成（往下散的时候用） */
function digit(n, z = 1, tube = 'gold', left = 1, seed = 1) {
  const r = 1.15 + 0.5 * z, pad = 3, W = round(10 * z) + pad * 2 + 1, H = round(16 * z) + pad * 2 + 1, [hot, mid1, low] = TUBES[tube];
  const far = (x, y) => { let d = 99, side = 0; for (const l of LINES[n]) for (let i = 1; i < l.length; i++) { const [ax, ay, bx, by] = [l[i - 1][0] * z + pad, l[i - 1][1] * z + pad, l[i][0] * z + pad, l[i][1] * z + pad], dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), e = hypot(x - ax - dx * t, y - ay - dy * t); if (e < d) { d = e; side = (y - ay - dy * t) + (x - ax - dx * t) * 0.6; } } return [d, side]; };
  return grid(W, H, (x, y) => { const [d, side] = far(x, y); if (left < 1 && hash(x * 3 + seed, y * 7) > left) return null; if (d <= r) return d < r * 0.42 ? hot : side > 0.5 && d > r * 0.55 ? low : mid1; return left === 1 && d <= r + 1.05 ? 'k' : null; });
}

// ---------- 烟花 ----------
/** 一朵：r 炸多大；rings 是 [[几粒, 飞多远], …]；cool 从热到冷的颜色；drop 最后往下坠几格；tail 拖多长的尾巴 */
function burst({ r, rings, cool, drop = 5, tail = 0.12, n = 11, seed = 1, spin = 0.2 }) {
  const W = r * 2 + 5, H = r * 2 + 5 + drop, c = r + 2, all = rings.flatMap(([m, v], q) => Array.from({ length: m }, (_, j) => ({ a: ((j + (q % 2) * 0.5) / m) * TAU + spin * q + (hash(seed + q, j) - 0.5) * 0.16, v: v * (0.93 + hash(seed * 3 + q, j) * 0.14), j: j + q * 40 })));
  const at = (p, t) => { const e = 1 - (1 - max(0, t)) ** 2.6; return [c + cos(p.a) * r * p.v * e, c + sin(p.a) * r * p.v * e + drop * max(0, t) ** 2.2]; };
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.55) / n, a = Array.from({ length: H }, () => Array(W).fill(null)), dot = (x, y, k) => { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < W && y < H) a[y][x] = k; }, heat = (u) => cool[max(0, min(cool.length - 1, floor(u * cool.length)))];
    for (const p of all) { if (t > 0.62 && hash(p.j * 7 + seed, i) < (t - 0.62) / 0.42) continue; const len = tail * (1 - t * 0.5), steps = max(5, ceil(len * r * 2.4)); for (let q = steps; q >= 0; q--) { const u = t - (len * q) / steps; if (u < 0) continue; const [x, y] = at(p, u); dot(x, y, heat(t + (q / steps) * 0.34)); } if (t < 0.7 && p.v > 0.8) { const [x, y] = at(p, t); dot(x + 1, y, heat(t + 0.1)); dot(x, y + 1, heat(t + 0.1)); if (t < 0.36) dot(x + 1, y + 1, heat(t + 0.2)); } }
    if (i === 0) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (abs(x) + abs(y) <= 4 || !x || !y) dot(c + x, c + y, abs(x) + abs(y) < 3 ? 'W' : 'y'); return a.map((row) => row.map((k) => k || '.').join(''));
  });
}
/** 每一种：r 半径，n 几张，len 从炸开到灭几秒 */
export const FIRE = { gold: { r: 25, n: 11, len: 1.2 }, blue: { r: 18, n: 11, len: 1.05 }, rose: { r: 20, n: 11, len: 1.1 }, rain: { r: 27, n: 15, len: 2.1 } };
const SHELLS = {
  gold: burst({ r: 25, rings: [[18, 1], [12, 0.66], [7, 0.34]], cool: ['W', 'W', 'y', 'y', 'o', 'o', 'r'], seed: 3 }),
  blue: burst({ r: 18, rings: [[14, 1], [6, 0.42]], cool: ['W', '6', '5', '4', '4', '3'], seed: 9, drop: 4 }),
  rose: burst({ r: 20, rings: [[20, 1], [10, 0.58]], cool: ['W', 'P', 'p', 'p', '8', 'R'], seed: 14, tail: 0.2 }),
  rain: burst({ r: 27, rings: [[16, 1], [11, 0.7], [6, 0.4]], cool: ['W', 'y', 'y', 'y', 'o', 'o', 'm'], seed: 21, tail: 0.34, drop: 20, n: 15 }),
};
/** 放烟花的那一小块夜：中间是实的，边上错着点稀下去 */
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], NIGHT = { w: 116, h: 92 };
const night = grid(NIGHT.w, NIGHT.h, (x, y) => { const d = hypot((x + 0.5) / (NIGHT.w / 2) - 1, (y + 0.5) / (NIGHT.h / 2) - 1); return d < 0.74 ? 'k' : d < 1 && (1 - d) / 0.26 > (BAYER[y % 4][x % 4] + 0.5) / 16 ? 'k' : null; });
/** 斗方上的「福」：红纸斜着贴，金字。字照着像素字体的样子自己点的 */
export const FU = ['..#......########', '...#.............', '#####....#####...', '....#....#...#...', '...#.....#####...', '..###............', '.#.#.#..########.', '#..#....#..#...#.', '...#....########.', '...#....#..#...#.', '...#....########.'];
function lucky(squash = 1) { const R = 17, W = R * 2 + 1, H = round(W * squash); return grid(W, H, (x, y0) => { const y = floor((y0 + 0.5) / squash), d = abs(x - R) + abs(y - R); if (d > R) return null; if (d > R - 1) return 'k'; if (d === R - 1 || d === R - 2) return 'R'; if (d === R - 3) return 'y'; const c = FU[y - R + 5]?.[x - R + 8]; return c === '#' ? 'y' : 'r'; }); }
const upside = (rows) => rows.map((r) => [...r].reverse().join('')).reverse();
/** 数字：_g 是金的，_h 是最后三秒那种又大又烫的。a 刚蹦出来，b 冲过头，不带字母的是站稳了，c d 是散掉。_fu 正着，_fum 翻到一半，_fud 倒过来（福倒了，就是福到了） */
export const FEST = { _night: night, _fu: lucky(), _fum: lucky(0.4), _fud: upside(lucky()), _ray: ['.W.', 'WWW', '.W.', '.y.', '.y.', '.o.'] };
const five = (name, n, z, tube) => { FEST[name + n + 'a'] = digit(n, z * 0.62, tube); FEST[name + n + 'b'] = digit(n, z * 1.14, tube); FEST[name + n] = digit(n, z, tube); FEST[name + n + 'c'] = digit(n, z, tube, 0.5, 5); FEST[name + n + 'd'] = digit(n, z, tube, 0.2, 5); };
for (let n = 0; n < 10; n++) five('_g', n, 1.1, 'gold'); for (let n = 1; n < 4; n++) five('_h', n, 1.5, 'hot');
for (const [k, all] of Object.entries(SHELLS)) all.forEach((g, i) => (FEST[`_f${k}${i}`] = g));
