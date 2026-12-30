// 第二批道具：铺盖和被子、墙上的手影、鱼竿和钓上来的东西、从光里垂下来的绳。写法和 props.js 一样，一个字一格，颜色在 INK2 里；名字用下划线开头的画在他身后。
//   被子是算出来的：底下鼓着一个人，照着高低打明暗，星星跟着布一起鼓；吸一口气，胸口那一块就高一点（学自 saint11《Fabric》：布的形状是底下那样东西给的）。
//   手影的样子照 1859 年那本《墙上的手影》（Henry Bursill，早就是公版）：兔子、狗、鸟，画的是手能比出来的样子，连着手腕，不是真的兔子。
const { min, max, abs, sin, cos, exp, round, floor, hypot, PI, sqrt } = Math, mid = (a, b, t) => a + (b - a) * t;
const flip = (rows) => rows.map((r) => [...r].reverse().join(''));
const grid = (w, h, fn) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || '.').join(''));
/** 外面描一圈边 */
const edged = (rows, ink = 'k') => { const h = rows.length, w = rows[0].length, on = (x, y) => (rows[y]?.[x] ?? '.') !== '.'; return grid(w + 2, h + 2, (x, y) => { const c = rows[y - 1]?.[x - 1] ?? '.'; return c !== '.' ? c : on(x - 2, y - 1) || on(x, y - 1) || on(x - 1, y - 2) || on(x - 1, y) ? ink : '.'; }); };

// ---------- 铺盖 ----------
/** 褥子和枕头。他躺下去头正好枕在枕头当中 */
export const BED = { w: 36, h: 41, x: 18, y: 30 };      // x y 是他脚底那个点在图上哪一格
/** 被子是夜里的天，枕头就是月亮。白头发枕在上头也看得清 */
const PILLOW = ['y', '9', 'n'];
function bed() {
  const { w: W, h: H } = BED, corner = (x, y, x0, y0, x1, y1, r) => { const dx = max(x0 + r - x, 0, x - (x1 - r)), dy = max(y0 + r - y, 0, y - (y1 - r)); return x >= x0 && x <= x1 && y >= y0 && y <= y1 && dx * dx + dy * dy <= r * r + 1; };
  return edged(grid(W - 2, H - 2, (x, y) => {
    if (corner(x, y, 4, 0, W - 7, 12, 4)) { const [hi, mid, lo] = PILLOW, u = (x - (W - 3) / 2) / 13, v = (y - 6) / 7, dent = exp(-((u / 0.5) ** 2 + ((v - 0.1) / 0.8) ** 2)); const d = corner(x, y, 5, 1, W - 8, 11, 3) ? 0 : 1; return d && (y > 6 || x > W - 9) ? lo : u + v * 0.6 > 0.95 ? lo : u - v * 0.5 > 0.5 || dent > 0.66 ? mid : hi; }
    if (!corner(x, y, 1, 5, W - 4, H - 3, 3)) return null; if (y > H - 6) return y > H - 5 ? 'H' : 'a'; if (y < 14 && x > 4 && x < W - 6) return 'a'; return x < 3 ? 'x' : x > W - 6 ? 'a' : (x + y) % 9 === 0 && x % 3 === 0 ? 'a' : 'h';
  }));
}
/** 被子。top 是上沿离他脚底多高，how 往哪边卷着（0 仰着、1 右、-1 左），k 吸了几成气，bare 脚露在外面几格 */
export const QUILT = { w: 34, foot: 9 };
function quilt(top, { how = 0, k = 0, hood = false, kick = 0 } = {}) {
  const W = QUILT.w - 2, H = top + QUILT.foot - 1, cx = W / 2 - 0.5, curl = how * 3.4;
  const lump = (x, y) => { const Y = y - top + 1, line = (px, py, r, h) => h * exp(-(((x - px) / r) ** 2 + ((Y - py) / r) ** 2) * 1.1); let z = 0;      // Y 是离他脚底多高（负的在上面）
    if (hood) { const d = hypot((x - cx - how * 1.4) / 9.6, (Y + 18.6) / 8.2); if (d < 1) z = max(z, 7.4 * sqrt(1 - d * d)); } z = max(z, line(cx + curl * 0.3, -8.4, 8.4 + k * 0.7, 3.8 + k * 2.3), line(cx - curl * 0.5, -3, 7.2 + k * 0.4, 3.6 + k * 1.2)); if (kick) z = max(z, line(cx + kick * 5.4, 5.6, 4.4, 8)); if (how) z = max(z, line(cx + curl * 1.7, 1.4, 5.4, 3.8), line(cx - curl * 0.4, 5, 4.6, 3)); else z = max(z, line(cx - 3.4, 4.8, 3.3, 3.8), line(cx + 3.6, 5.2, 3.3, 3.4), line(cx, 0.6, 5.6, 3)); return z; };
  /** 蒙着头的时候，上沿让脑袋顶起来一块 */
  const HX = cx + how * 1.4, brow = (x) => (hood ? round(5 * (1 - sqrt(max(0, 1 - ((x - HX) / 12) ** 2)))) : 0), neck = (x, y) => { if (!hood) return false; const d = hypot((x - HX) / 9.6, (y - top + 1 + 18.6) / 8.2); return y > 9 && d >= 1 && d < 1.24; };
  const inside = (x, y0) => { const y = y0 - brow(x); if (y < 0) return false; const e = y < 1 ? 1.5 : y > H - 3 ? 1.2 + (y - H + 3) * 1.1 : 0.4 + 0.5 * sin(y * 0.55 + 1); return x >= e && x <= W - 1 - e && y < H - 1.1 + 0.6 * sin(x * 0.42 + how); };
  // 星星跟着布走：先算每一颗挪到了哪一格，再画一个完整的小十字，不会画出半颗
  const sky = new Map(); for (const [a, b] of [[5, 6], [13, 9], [22, 5], [27, 12], [8, 15], [19, 16], [3, 22], [26, 20], [13, 23], [29, 27], [20, 27], [6, 30], [14, 33], [26, 34]]) { const q = b - (H < 24 ? 24 - H : 0), X = round(a + (lump(a + 1, q) - lump(a - 1, q)) * 0.8), Y = round(q - lump(a, q) * 0.35); if (Y < 5 + brow(X) || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => neck(X + i, Y + j)) || !inside(X, Y + 2) || !inside(X - 2, Y) || !inside(X + 2, Y)) continue; sky.set(X + ',' + Y, 'W'); if ((a * 7 + b) % 3) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sky.set((X + i) + ',' + (Y + j), 'y'); }
  return edged(grid(W, H, (x, y) => {
    if (!inside(x, y)) return null; const z = lump(x, y), dx = lump(x + 1, y) - lump(x - 1, y), dy = lump(x, y + 1) - lump(x, y - 1), lit = dx * 0.62 + dy * 0.42;
    const e = y - brow(x); if (e < 3) return e === 2 ? 'x' : lit < -0.55 ? 'x' : lit > 0.5 ? 'W' : 'w'; if (e === 3 || neck(x, y)) return '1';
    const star = sky.get(x + ',' + y); if (star) return star; if (y > H - 4 && inside(x, y + 1) && !inside(x, y + 2)) return '1';
    return lit > 1.05 ? 'A' : lit > 0.42 ? '3' : lit > -0.62 ? '2' : '1';
  }));
}
// ---------- 手影 ----------
const near = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - ax - dx * t, y - ay - dy * t); };
/** 一团影子：rods 是 [x0, y0, x1, y1, 粗]，holes 是漏光的地方，cuffs 是睡衣的袖口：[上沿中间 x, y, 底下中间 x, 半宽] */
const shade = (w, h, rods, holes = [], cuffs = []) => grid(w, h, (x, y) => ((rods.some(([a, b, c, d, r]) => near(x, y, a, b, c, d) <= r) || cuffs.some(([a, b, c, r]) => { const u = (y - b) / (h - b), m = a + (c - a) * u; return u >= 0 && abs(x - m) <= r * (1 + 0.16 * u) - (u < 0.05 ? 1 : 0); })) && !holes.some(([a, b, r]) => hypot(x - a, y - b) <= r) ? 'E' : null));
/** 露在光外头的影子剪掉：光是圆的，胳膊伸到圆边上就没了。dx dy 是这一张从正当中挪开了几格 */
const RAY = 28.4, inlight = (rows, dx = 0, dy = 0) => { const w = rows[0].length, h = rows.length; return rows.map((r, y) => [...r].map((c, x) => (hypot(x + 0.5 - w / 2 + dx, y + 9.5 - h / 2 + dy) < RAY ? c : '.')).join('')); };
const rabbit = (e) => shade(34, 58, [[14, 26, 19, 24, 8.4], [8, 28.5, 11, 27.5, 5], [17, 18, 14 - e, 3.4, 2.7], [23, 18, 27 + e, 4.4, 2.7], [22, 30, 21, 40, 4.6]], [[12, 24, 1.5]], [[21, 38, 17, 7.4]]);
const dog = (o) => inlight(shade(40, 58, [[21, 20, 26, 22, 8.4], [18, 19, 5, 19.4 - o * 0.4, 3.8], [20, 26, 8, 26.4 + o * 2.8, 2.6], [25, 13, 29, 4.6, 3.1], [26, 28, 25, 40, 6]], [[18.6, 16.6, 1.5]], [[24, 38, 19, 8]]), -2);
/** 鸟：两只手掌交叠是身子，两根大拇指是头，张开的手指是翅膀。u 是翅膀抬到几成（1 抬满，-1 压到底）；arms 是还在他手上（两条胳膊从左右底下叉上来），没有就是自己飞走的那只，拖着尾巴 */
const bird = (u, arms) => grid(54, 58, (x, y) => {
  const d = abs(x - 26.5), side = x < 26.5 ? -1 : 1, v = d / 25; let on = hypot((x - 26.5) / 3.6, (y - 21) / 6.4) < 1 || hypot(x - 27.4, y - 12) < 2.9 || (y > 10 && y < 14 && x > 29 && x < 33 - abs(y - 12) * 1.6);
  if (v < 1) { const lead = 18 - u * 13 * v ** 1.25 - 3.4 * sin(v * PI) * (u > 0 ? 1 : 0.6), chord = 10.4 * (1 - v ** 2.2) + 1.6 - (v > 0.34 && (d - 8) % 4.4 < 1.1 ? 3 : 0); on ||= y >= lead && y <= lead + chord; }
  if (arms) { const arm = near(x, y, 27 + side * 2, 24, 27 + side * 15, 42) <= 3; on ||= y > 22 && arm; const cuff = near(x, y, 27 + side * 11.4, 37, 27 + side * 17, 45) <= 5.2; on ||= y > 33 && cuff; } else on ||= y > 24 && y < 33 && abs(x - 26.5) < 1.4 + (y - 24) * 0.42 && !(y > 29 && floor(x) % 3 === 0);
  return on ? 'E' : null;
});
/** 自己活过来的那只兔子：蹲着、竖起来看、蹦 */
const hare = (n) => (n === 2 ? shade(34, 26, [[14, 15, 24, 14, 5.4], [7, 11, 9, 11, 4], [10, 7, 16, 1, 1.8], [12, 8, 19, 4, 1.8], [27, 17, 32, 22, 2.2], [12, 19, 5, 23, 1.8], [31, 11, 31, 11, 2.2]], [[6.4, 10.2, 1]]) : n === 1 ? shade(24, 34, [[13, 24, 14, 26, 7], [9, 15, 10, 15, 4.4], [9, 11, 7, 2, 1.9], [12, 11, 14, 2, 1.9], [7, 31, 14, 32, 1.8], [21, 28, 21, 28, 2.2], [9, 20, 7, 22, 1.8]], [[7.4, 14.2, 1]]) : shade(28, 26, [[15, 17, 18, 18, 7], [8, 13, 9, 13, 4.4], [10, 9, 13, 1, 1.9], [12, 10, 18, 4, 1.9], [7, 23, 17, 24, 1.8], [26, 19, 26, 19, 2.2]], [[6.6, 12.2, 1]]));
const disc = (r) => grid(r * 2, r * 2, (x, y) => (hypot(x + 0.5 - r, y + 0.5 - r) < r ? 'y' : null));

// ---------- 鱼竿、线、浮漂 ----------
/** 每一根：手柄在图上哪一格、竿梢在哪一格。梢往前伸多远、多高，中间弯不弯 */
export const RODS = {};
function rod(name, [tx, ty], [mx, my]) {
  const n = 40, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = 1 - t; return [2 * a * t * mx + t * t * tx, 2 * a * t * my + t * t * ty, t]; }), x0 = floor(min(...pts.map((p) => p[0]))) - 3, y0 = floor(min(...pts.map((p) => p[1]))) - 1, w = round(max(...pts.map((p) => p[0]))) - x0 + 2, h = round(max(...pts.map((p) => p[1]))) - y0 + 4, a = Array.from({ length: h }, () => Array(w).fill('.'));
  const l = hypot(mx, my), bx = -mx / l, by = -my / l; for (let i = 0; i < 4; i++) a[round(by * i - y0)][round(bx * i - x0)] = 'd'; for (const [x, y, t] of pts) { const X = round(x) - x0, Y = round(y) - y0; a[Y][X] = t > 0.9 ? 'r' : t < 0.22 ? 'm' : 'n'; if (t < 0.34 && a[Y + 1]) a[Y + 1][X] = 'd'; }
  RODS[name] = { h: [-x0, -y0], t: [round(tx) - x0, round(ty) - y0] }; return a.map((r) => r.join(''));
}
const RODART = { rod0: rod('rod0', [19, -13], [9, -8]), rod1: rod('rod1', [-13, -15], [-3, -11]), rod2: rod('rod2', [21, -3], [11, -5]), rod3: rod('rod3', [16, -3], [13, -14]), rod4: rod('rod4', [14, 0], [14, -14]), rod5: rod('rod5', [3, -21], [4, -10]) };
for (const n of Object.keys(RODART)) { const g = RODART[n], w = g[0].length, q = RODS[n]; RODART[n + 'l'] = flip(g); RODS[n + 'l'] = { h: [w - 1 - q.h[0], q.h[1]], t: [w - 1 - q.t[0], q.t[1]] }; }
for (const n of ['rod1', 'rod5', 'rod1l', 'rod5l']) RODART['_' + n] = RODART[n];      // 往后扬的那两张，竿子从他脑袋后头过
/** 钓上来的：一支旧箭头（像鱼一样甩尾巴）、一只靴子、一条光做的小鱼 */
const ARROW = ['k.......', 'kk......', 'kWk.....', 'kWWk....', 'kWWWk...', 'kWWWWk..', 'kWWWWWk.', 'kWWWWWWk', 'kWWWkkkk'], CATCH = {
  arrow0: [...ARROW, 'kWkWWk..', 'kk.kWWk.', '...kWWk.', '....kk..'], arrow1: [...ARROW, 'kWkWWk..', 'kk.kWk..', '..kWWk..', '..kkk...'], arrow2: [...ARROW, 'kWkWWkk.', 'kk..kWWk', '.....kWk', '......k.'],
  boot: ['.kkkkk...', 'kxssnk...', '.kmmnk...', '.kmmnk...', '.kmmnkkk.', '.kmmnnnnk', 'kkmmmmmmk', 'kdddddddk', '.kkkkkkk.'], fry0: ['......kk.......', '....kkyyk...kkk', '..kkWWyykk.kyyk', '.kyyWyyyyykyyok', 'kyykyyyyyyyyok.', '.kyyyyyooyyook.', '..kkyyoookkoook', '....kkkkk..kook', '............kkk'], fry1: ['......kk.......', '....kkyyk....kk', '..kkWWyykk..kyk', '.kyyWyyyyykkyok', 'kyykyyyyyyyyyok', '.kyyyyyooyyoook', '..kkyyoookkkook', '....kkkkk...kok', '.............kk'],
  // 梦：一朵云，里头装着梦见的东西
  dream: ['.....kkkkk...kkkk.....', '...kkWWWWWkkkWWWWkk...', '..kWWWWWWWWWWWWWWWWk..', '.kWWWWWWWWWWWWWWWWWWk.', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', '.kWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kwWWWWWWWWWWWWWWWWWWk.', '.kwwWWWWWWWWWWWWWWwwk.', '..kkwwwWWWkkWWWWwwkk..', '....kkkkkk..kkkkkk....'], dream1: ['.kk.', 'kWWk', 'kwWk', '.kk.'], dream2: ['.kkkk.', 'kWWWWk', 'kWWWWk', 'kwWWWk', '.kkkk.'], _thr: ['s'], streak: ['g', 'g', 'g', 'g', 'g'], streak2: ['h', 'h', 'h'],
  // 脑袋旁边冒出来的那节电池：见底的（红的一格一闪一闪），和一格一格充上去的
  battery0: ['.kkkkkkkkkk..', 'k..........k.', 'k..........kk', 'k..........kk', 'k..........kk', 'k..........k.', '.kkkkkkkkkk..'], battery1: ['.kkkkkkkkkk..', 'k..........k.', 'k.rr.......kk', 'k.rr.......kk', 'k.rr.......kk', 'k..........k.', '.kkkkkkkkkk..'], battery2: ['.kkkkkkkkkk..', 'k..........k.', 'k.oo.oo....kk', 'k.oo.oo....kk', 'k.oo.oo....kk', 'k..........k.', '.kkkkkkkkkk..'], battery3: ['.kkkkkkkkkk..', 'k..........k.', 'k.oo.oo.oo.kk', 'k.oo.oo.oo.kk', 'k.oo.oo.oo.kk', 'k..........k.', '.kkkkkkkkkk..'],
  floatr: ['.k.', 'krk', 'kWk', '.k.'], _rip1: ['.WW.', 'W..W', '.WW.'], _rip2: ['..WWWW..', 'WW....WW', '..WWWW..'], _rip3: ['...WWWWWW...', '.WW......WW.', 'W..........W', '.WW......WW.', '...WWWWWW...'],
};
/** 床头的小木凳，灯搁在上头。上沿那一行是凳面靠里的边 */
const STOOL = ['.kkkkkkkkkk.', 'knnnnnnnnnnk', 'knmmmmmmmmnk', 'kddddddddddk', '.kmkkkkkkmk.', '.kmk....kmk.', '.kmk....kmk.', '.kdk....kdk.', '.kk......kk.'];
/** 竖过来，头朝上：小鱼从靴子口里钻出来 */
const upright = (rows) => { const w = rows[0].length, h = rows.length; return Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => rows[h - 1 - x][y] ?? '.').join('')); };
/** 插上电的那一下 */
const BOLT = ['...kkkk', '..kyyk.', '..kyyk.', '.kyyk..', '.kyyykk', 'kyyyyyk', 'kkkyyk.', '..kyyk.', '..kyk..', '.kyk...', '.kk....'];
export const TOYS = { _bed: bed(), stool: STOOL, ...RODART, ...CATCH, fry0l: flip(CATCH.fry0), fry1l: flip(CATCH.fry1), fryu0: upright(CATCH.fry0), fryu1: upright(CATCH.fry1), fryd0: upright(CATCH.fry0).reverse(), fryd1: upright(CATCH.fry1).reverse(), frye3: upright(CATCH.fry0).slice(0, 3), frye6: upright(CATCH.fry0).slice(0, 6), frye9: upright(CATCH.fry0).slice(0, 9), bolt: BOLT, cinder: ['.oo.', 'oyyo', 'oyyo', '.oo.'], _disc: disc(29), _disc2: disc(23),
  _rabbit0: inlight(rabbit(0)), _rabbit1: inlight(rabbit(1.6)), _dog0: dog(0), _dog1: dog(1), _palm0: inlight(bird(1, true)), _palm1: inlight(bird(0.35, true)), _palm2: inlight(bird(-0.35, true)), _hare0r: flip(hare(0)), _hare1r: flip(hare(1)) };
/** 影子挪动的时候也不能伸到光外头：每一步先挪好，再照着圆边剪一遍，存成一张一张的（一张 REEL 秒）。FLIPS[名字] 是每一张挪开了几格 */
export const REEL = 0.06, FLIPS = {};
const reel = (name, len, step) => { FLIPS[name] = []; for (let j = 0, n = round(len / REEL); j < n; j++) { const [rows, x, y] = step(j * REEL), dx = round(x), dy = round(y); TOYS[name + j] = inlight(rows, dx, dy); FLIPS[name].push([dx, dy]); } };
{
  const R = [rabbit(0), rabbit(1.6)], B = [bird(1), bird(0.35), bird(-0.35), bird(0.35)], H = flip(hare(2)), S = flip(hare(0)), leap = (x0, x1) => (a) => { const u = min(1, a / 0.36); return [R[u < 1 ? 1 : 0], mid(x0, x1, u), -26 * u * (1 - u)]; }, ease = (v) => { const t = min(1, v); return t * t * (3 - 2 * t); }, hops = (len, rest, x) => (a) => { const n = floor(a / len + 1e-6), u = min(1, (a - n * len) / rest); return [u < 1 ? H : S, x(n + u), -22 * u * (1 - u)]; };
  reel('_hopa', 0.42, leap(0, -7)); reel('_hopb', 0.42, leap(-7, 5)); reel('_away', 1.38, (a) => [B[floor(a / 0.09 + 1e-6) % 4], 15 * ease(a / 1.4), -34 * ease(a / 1.4) ** 1.4]); reel('_come', 1.02, hops(0.5, 0.4, (n) => mid(-19, -1, min(1, n / 2)))); reel('_gone', 0.9, hops(0.45, 0.36, (n) => -1 + 10 * n));
}
/** 被子拉到哪了：quilt_0 到 quilt_3 是一点一点往上拽，quilt_4 5 是往头上蒙到一半；0 1 2 是三口气；r l 是往两边卷着；hood 是连头一起蒙上 */
for (const [i, n] of [3, 6, 9, 11, 18, 23].entries()) TOYS['quilt_' + i] = quilt(n); for (let k = 0; k < 3; k++) { const up = k > 1 ? 1 : 0; TOYS['quilt' + k] = quilt(13 + up, { k: k / 2 }); TOYS['quiltr' + k] = quilt(13 + up, { how: 1, k: k / 2 }); TOYS['quiltl' + k] = quilt(13 + up, { how: -1, k: k / 2 }); TOYS['hood' + k] = quilt(27 + up, { hood: true, how: 1, k: k / 2 }); }
TOYS.quiltk0 = quilt(13, { kick: -1 }); TOYS.quiltk1 = quilt(13, { kick: 1 });
/** 钓线，一截一截的长短 */
for (let n = 4; n <= 56; n += 4) TOYS['_ln' + n] = Array(n).fill('s');
/** 滑梯，斜着朝你下来，画面上正好四十五度。靠里的挡板和滑道画在他身后，靠外的挡板和柱子画在他身前，他就坐在槽里头。
 *  道上的接缝和柱子一张一张往后退（一张退三格），人就往前滑；两头散成光点，没头没尾。x y 是他脚底那个点在图上哪一格。
 *  每一格先算它落在滑道的哪儿：l 是左右（正的靠里），f 是前后，都按身上的格子算；挡板高三格半，斜着看就往上错开一条 */
export const CHUTE = { w: 74, h: 88, x: 36, y: 46, n: 6 };
const chute = (n, front) => grid(CHUTE.w, CHUTE.h, (x, y) => {
  const dx = x - CHUTE.x, dy = y - CHUTE.y, l = (dx - dy - 4.7) / 1.07, f = (dx + n * 3) / 0.7071 - l, along = (dx + dy) / 2, end = min(along + 33, 31 - along), run = (v, p) => ((v % p) + p) % p; if (end < 0 || (end < 9 && (x * 5 + y * 3 + ((x * y) % 7)) % 9 >= end + 0.5)) return null;
  if (!front) { if (l > 11.2 || l < -5.2) return null; if (l > 10.3) return 'k'; if (l > 9) return '9'; if (l > 6.6) return l > 8 ? 'r' : 'R'; const u = run(f, 12.728); return l > 5.4 ? 's' : u < 1.5 ? 's' : u < 3 ? 'W' : l > 4 ? 'x' : 'w'; }
  if (l <= -2.9 && l > -9.6) return l > -3.8 || l < -8.7 ? 'k' : l > -5.2 ? '9' : l > -7.4 ? 'r' : 'R';
  const post = run(dx + n * 3, 18), top = dx - 4.7 + 9.6 * 1.07, down = dy - top; if (post >= 4 || down < 0 || down > 15) return null; if (down > 10 && (x + y * 2) % 5 < down - 10) return null; return post === 0 || post === 3 ? 'k' : post === 1 ? 'x' : 's';
});
for (let i = 0; i < CHUTE.n; i++) { const b = chute(i, false), f = chute(i, true); Object.assign(TOYS, { ['_chute' + i]: b, ['chute' + i]: f, ['_chute' + i + 'l']: flip(b), ['chute' + i + 'l']: flip(f) }); }
/** 滑起来身边往后退的风：顺着滑道斜着的一小道 */
TOYS.gust = ['g.....', '.g....', '..h...', '...h..', '....h.', '.....h']; TOYS.gustl = flip(TOYS.gust); TOYS.gust2 = ['g...', '.h..', '..h.', '...h']; TOYS.gust2l = flip(TOYS.gust2);
/** 从光里垂下来的绳：一节亮一节暗，往下走 */
TOYS._seat = ['.EEEEEEEE.', '..EEEEEE..'];      // 滑梯上颠起来的时候，屁股底下的影子
for (let i = 0; i < 4; i++) TOYS['_cord' + i] = Array.from({ length: 20 }, (_, y) => ['oy', 'yW', 'yo', 'o.'][((y - i) % 4 + 4) % 4]);
