// 栖迟的几套衣服。头、脸、头发、手、腿、怎么走，全是样板那一个，一格不动；这里只换身上穿的。
//   每一套是一个函数 (B, R, o)：把布捏到身子上。捏的时候都当外套那种布，收拾好面以后再照 dye 染成自己的料子。
//   骨头的坐标：[往前, 往上, 往他的左手边]。id 三十几是上衣（+3 是下摆那道边），五十几、六十几是左右袖子，一百三十往上是围巾。
import { M as S } from './light.js';
import { mix, clamp, add, sub, step, seg, SEG } from '../cast/mold.js';
import { tube } from '../moves/limbs.js';
const { sin, cos, hypot, sqrt, max, min, abs, PI, atan2, floor } = Math;
export const rod = (B, id, a, b, ra, rb, look) => B.parts.push({ id, box: [mix(a, b, 0.5), hypot(...sub(a, b)) / 2 + max(ra, rb) + 0.4], d: (p) => seg(p, a, b, ra, rb), look });
export const gale = ({ bf = 0, bs = 0 }) => { const blow = hypot(bf, bs), wind = atan2(bs, bf); return { bf, bs, blow, wind, lee: (a) => (blow ? max(0, cos(a - wind)) ** 4 * blow : 0) }; };

/** 上衣：一口钟。top 领口、hem 下摆、shape 从领口到下摆每一段多宽 [侧面, 前后]、folds 几道褶、puff 横着鼓几圈（羽绒服）；paint(q, o) 按位置换片 */
export function bell(B, R, o, { hem, shape, folds = 5, deep = 0.05, puff = 0, flare = 0.95, lift = 4.4, paint = null, sway = 1 }) {
  const w = gale(o), top = R.chest + 2.4, H = top - hem, drift = [(w.bf * 1.4 - R.go * 0.9) * sway, w.bs * 1.4 * sway];
  const prof = (u) => { const k = clamp(u, 0, 1) * (shape.length - 1), i = min(shape.length - 2, floor(k)), t = k - i, e = t * t * (3 - 2 * t); return [mix(shape[i][0], shape[i + 1][0], e), mix(shape[i][1], shape[i + 1][1], e)]; };
  const at = (p) => { const u = clamp((top - p[1]) / H, 0, 1), [wl, wf] = prof(u), f = p[0] - R.lean * 0.75 * (1 - u) - drift[0] * u * u, l = p[2] - drift[1] * u * u, an = atan2(l, f), fold = cos(an * folds + 0.7) * deep * step(0.4, 1, u) + cos(an * 3 - 1.1 + R.a) * 0.03 * R.go * u + w.lee(an) * flare * step(0.45, 1.05, u) + (puff ? 0.07 * abs(sin(u * PI * puff)) - 0.03 : 0); return { u, f, l, an, wl, wf, k: hypot(f / wf, l / wl) / (1 + fold) }; };
  const edge = (an) => hem + 0.4 * cos(an * 2 + 0.4) + w.lee(an) * lift;
  B.parts.push({ id: 30, box: [[0, (top + hem) / 2, 0], H / 2 + 6.5], d: (p) => { const q = at(p); return max((q.k - 1) * min(q.wl, q.wf), edge(q.an) - p[1], p[1] - top) * 0.72; },
    look: (p, v) => { const q = at(p), low = p[1] - edge(q.an); v.mat = S.COAT; v.tone = q.u < 0.13 ? -0.35 : 0.1 + step(0.55, 1, q.u) * 0.25; v.id = q.f > 0 ? (q.l > 0.4 ? 31 : 32) : 33; if (low < 1.1) { v.id += 3; v.tone = -0.45; } if (paint) paint({ ...q, low, y: p[1] }, v); } });
  return { at: (u, an) => { const [wl, wf] = prof(u); return [R.lean * 0.75 * (1 - u) + drift[0] * u * u + wf * cos(an), top - u * H, drift[1] * u * u + wl * sin(an), cos(an), sin(an)]; }, w, top, H, drift };
}
/** 长衣服的膝盖：腿抬起来，前面那片布就搭在大腿上（不然膝盖从布里顶出来，露一块裤子，像破了个洞） */
export function lap(B, R, r = 2.5) { for (const g of R.legs) if (g.knee[0] > 2.6 && g.knee[1] > R.hip - 5.4) { const k = g.s > 0 ? 31 : 32, a = add(g.top, [0.6, 0.4, 0]), b = add(g.knee, [0.5, 0.1, 0]); rod(B, k, a, b, r + 0.3, r, (p, v) => { v.mat = S.COAT; v.tone = p[1] < mix(a, b, SEG.t)[1] - 0.8 ? 0.8 : -0.15; }); rod(B, k + 3, b, add(b, [-0.3, -2.4, 0]), r, r - 0.3, (p, v) => { v.mat = S.COAT; v.tone = 0.5; }); } }
/** 背风那边拖出来的一角衣摆 */
export function tail(B, R, o, { hem, r = 2.6, long = 1, id = 41, from = 4.4 }) {
  const { blow, wind, bf, bs } = gale(o), b0 = blow ? wind : PI, al = abs(b0) < 1.9 ? (b0 < 0 ? -1.9 : 1.9) : b0, gone = min(1, blow * 1.5 + R.go * 0.5), dF = mix(-1, blow ? bf / blow : -1, min(1, blow * 2)), dL = blow ? bs / blow : 0;
  const A = [3 * cos(al), hem + from, 3.4 * sin(al)], len = (2.6 + 3.3 * gone) * long, T = [A[0] + dF * len, hem + 0.6 - 3.2 * gone + blow * 2.4 + R.go * 0.8 + sin(R.a * 2 + 0.6) * (0.4 + R.go * 0.7), A[2] + dL * len + sin(R.a + 1) * 0.5], N = add(mix(A, T, 0.55), [0, 0.3, 0]);
  B.parts.push({ id, box: [mix(A, T, 0.5), len / 2 + 3], d: (p) => min(seg(p, A, N, r, r * 0.72), seg(p, N, T, r * 0.72, 1.05)), look: (p, v) => { v.mat = S.COAT; v.tone = p[1] < mix(A, T, SEG.t)[1] - 0.7 ? 0.9 : -0.1; } });
}
/** 一片布从背后扬起来：站着垂下去，跑起来往后平。at 从哪挂着，len 多长，w0、w1 上边和下边半宽，slope 垂着、扬着各多陡；翻过来是里子（id 47）。paint(c, v) 自己上色 */
export function sheet(B, R, o, { at: A, len, w0, w1, gone, slope = [-2.6, -0.95], thick = 0.6, id = 33, hem = 36, wave = 1, paint = null }) {
  const { blow, bf, bs } = gale(o), h = blow > 0.05 ? [bf / blow, bs / blow] : [-1, 0], s = mix(slope[0], slope[1], gone), q = hypot(1, s), d = [h[0] / q, s / q, h[1] / q], e = [-h[1], 0, h[0]], n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], up = n[1] < 0 ? -1 : 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const at = (p) => { const v = sub(p, A), t = dot(v, d) / len, a = dot(v, e), k = clamp(t, 0, 1), sway = sin(R.a * 2 - k * 3) * 1.6 * k * k * wave; return { t, a: a - sway, k, w: mix(w0, w1, k * k), b: dot(v, n) * up - (sin(R.a * 2 - k * 4.2 + a * 0.2) * 1.5 * k * wave + cos(a * 1.15 + 0.5) * 0.7 * k), end: len * (1 - t) - 0.32 * abs(a - sway) + 0.6 * cos(a * 1.6 + 0.4) }; };
  B.parts.push({ id, box: [add(A, d.map((v) => (v * len) / 2)), hypot(len / 2, max(w0, w1)) + 2.6], d: (p) => { const c = at(p); return max(abs(c.b) - thick, abs(c.a) - c.w, -c.t * len - 0.6, -c.end) * 0.66; },
    look: (p, v) => { const c = at(p), dip = cos(c.a * 1.15 + 0.5); v.mat = S.COAT; if (paint) return paint(c, v); v.id = dip < -0.35 && c.k > 0.12 ? id + 10 : id; v.tone = dip < -0.35 ? 0.9 : 0; if (c.b < -0.3) { v.id = 47; v.tone = 0.9; } else if (c.end < 1.1 || abs(c.a) > c.w - 0.7) { v.id = hem; v.tone = -0.1; } } });
}
/** 袖子。to 到胳膊的几成（短袖 0.45），露出来的是皮肤；r 多粗，end 口子多宽；cuff 袖口另一片；long 盖到小臂几成，slide 手举起来袖子往下掉多少（见 ../moves/limbs.js） */
export function sleeves(B, R, { r = 1.85, end = 1.8, to = 1, cuff = 0.74, long = 0.86, slide = 0.3 } = {}) {
  for (const A of R.arms) {
    const k = A.s > 0 ? 50 : 60, cloth = (tone) => (p, v) => { v.mat = S.COAT; v.tone = tone; };
    if (to < 1) { const m = mix(A.sh, A.el, to * 1.9); rod(B, k + 1, A.sh, m, r, end, (p, v) => { cloth(SEG.t < 0.2 ? -0.25 : 0.05)(p, v); if (SEG.t > 0.72) { v.tone = -0.5; v.id = k + 2; } }); const skin = (p, v) => { v.mat = S.SKIN; v.tone = 0.3; v.id = k + 3; }; rod(B, k + 3, m, A.el, 1.25, 1.2, skin); rod(B, k + 3, A.el, add(A.el, sub(A.hand, A.el).map((v) => v * 0.7)), 1.2, 1.05, skin); A.bare = 0.6; continue; }
    const T = tube(A, { r: r - 0.1, end, long, slide, cuff }); A.bare = T.at; rod(B, k + 1, A.sh, A.el, r + 0.05, r - 0.1, (p, v) => cloth(SEG.t < 0.2 ? -0.25 : 0.05)(p, v));
    B.parts.push({ id: k + 1, box: T.box, d: T.d, look: (p, v) => { cloth(0.05)(p, v); if (T.edge(p)) { v.tone = -0.6; v.id = k + 2; } if (T.hole(p)) v.tone = 2; } });
  }
}
/** 领子一圈：高、多厚 */
export function collar(B, R, { high = 1.9, r = 3.8, id = 37, slope = 0.18, tone = 0 } = {}) {
  const n = [R.lean * 0.95 + 0.4, R.chest + 3, 0]; B.parts.push({ id, box: [n, 7.5], d: (p) => { const f = p[0] - n[0], u = p[1] - n[1], q = hypot(f / r, p[2] / (r * 1.1)); return max((q - 1 - u * 0.03) * r, (0.72 - q) * r, u - high + f * slope, -2.6 - u) * 0.9; }, look: (p, v) => { const f = p[0] - n[0], q = hypot(f / r, p[2] / (r * 1.1)), u = p[1] - n[1]; v.mat = S.COAT; v.tone = tone + (q < 0.86 ? 2.2 : u > high - 0.7 - f * slope ? -0.7 : -0.1); v.id = id; } });
}
/** 腿和鞋换颜色：裤子 [料子, 深几档]，鞋，鞋底 */
const legs = (pants, shoe, sole = shoe) => ({ 11: pants, 21: pants, 12: pants, 22: pants, 13: shoe, 23: shoe, 14: sole, 24: sole });
const cloth = (m, trim = m, sleeve = m, cuff = trim) => ({ 31: [m], 32: [m], 33: [m], 34: trim === m ? [m] : [trim, 0.4], 35: trim === m ? [m] : [trim, 0.4], 36: trim === m ? [m] : [trim, 0.4], 41: [m], 51: [sleeve], 61: [sleeve], 52: [cuff], 62: [cuff], 37: [m], 38: [m] });

/** 雨天：长雨衣盖到小腿，帽子放下来堆在背后，一双胶靴 */
export function rain(B, R, o) {
  const hem = max(1.6, R.hip - 6.6) + R.bob * 0.4; bell(B, R, o, { hem, shape: [[2.2, 2.2], [4.1, 3.6], [4.7, 4.1], [5.3, 4.7], [6.1, 5.4]], folds: 5, deep: 0.05, flare: 0.7, lift: 3.4, paint: (q, v) => { if (q.f > 0 && abs(q.l) < 0.55 && q.low > 1.1 && q.u > 0.1) { v.id = 39; v.tone = 1.3; } } });
  lap(B, R); tail(B, R, o, { hem: hem + 0.6, r: 2.7, long: 0.8 }); sleeves(B, R, { r: 2.15, end: 2.1 }); collar(B, R, { high: 1.2 });
  const n = [R.lean - 3.4, R.chest + 2.2, 0]; B.parts.push({ id: 46, box: [n, 5.6], d: (p) => { const x = p[0] - n[0], y = p[1] - n[1], l = hypot(x / 2.1, y / 3.1, p[2] / 4.3); return (l - 1) * 2.1; }, look: (p, v) => { v.mat = S.COAT; v.tone = p[1] > n[1] + 1.6 ? 1.6 : 0.1; } });
}
rain.dye = { ...cloth(S.RAIN), 39: [S.RAIN, 0.3], 46: [S.RAIN], ...legs([S.DARK], [S.RUBBER, 0.3], [S.RUBBER, 0.6]) };

/** 出远门：一件短斗篷，前面搭着，里子是橙的，走起来往后掀 */
export function cape(B, R, o) {
  const hem = R.hip - 0.6; sleeves(B, R, { r: 1.6, end: 1.6 });
  bell(B, R, o, { hem: R.hip - 2.4, shape: [[2.2, 2.2], [3.4, 3], [3.7, 3.3], [4, 3.6]], flare: 0.2, lift: 1, paint: (q, v) => { v.id = 42; v.tone = q.low < 1.1 ? 1.2 : 0.3; } });
  const w = gale(o), gone = min(1, w.blow * 0.9 + R.go * 0.4), top = R.chest + 3, H = top - hem, dr = [w.bf * 2.2 - R.go * 1.4, w.bs * 2.2], open = (u) => step(0.12, 1, u) * (0.34 + R.go * 0.16);
  const at = (p) => { const u = clamp((top - p[1]) / H, 0, 1), wl = mix(mix(2.4, 5.6, sqrt(clamp(u / 0.26, 0, 1))), 7.6, step(0.2, 1, u)), wf = mix(mix(2.4, 4.2, sqrt(clamp(u / 0.26, 0, 1))), mix(5.6, 4.1, gone), step(0.2, 1, u)), f = p[0] - R.lean * 0.75 * (1 - u) - dr[0] * u * u, l = p[2] - dr[1] * u * u, an = atan2(l, f), fold = cos(an * 6 + 0.4) * 0.06 * step(0.3, 1, u) + cos(an * 3 + R.a) * 0.03 * R.go * u + w.lee(an) * 0.6 * step(0.4, 1, u); return { u, f, l, an, r: min(wl, wf), k: hypot(f / wf, l / wl) / (1 + fold) }; };
  const edge = (an) => hem - 0.9 * step(0.8, 2.4, abs(an)) * 2 + 0.7 * cos(an * 6 + 0.4) + w.lee(an) * 2.6 + gone * max(0, -cos(an - 0)) * 3.4;
  B.parts.push({ id: 31, box: [[dr[0] * 0.4, (top + hem) / 2, dr[1] * 0.4], 13.5], d: (p) => { const q = at(p), side = (q.k - 1) * q.r, gap = (open(q.u) - abs(q.an + 0.12)) * max(2, hypot(q.f, q.l)); return max(side, q.u > 0.3 ? (1 - 0.9 / q.r - q.k) * q.r : -9, edge(q.an) - p[1], p[1] - top, gap) * 0.68; },
    look: (p, v) => { const q = at(p), low = p[1] - edge(q.an), inside = q.k < 1 - 0.5 / q.r && q.u > 0.3; v.mat = S.COAT; v.id = q.f > 0 ? (q.l > 0 ? 31 : 32) : 33; v.tone = q.u < 0.16 ? -0.3 : 0.1 + 0.2 * step(0.5, 1, q.u); if (inside) { v.id = 47; v.tone = 1.2; } else if (low < 1) { v.id += 3; v.tone = -0.2; } } });
  if (gone > 0.12) sheet(B, R, o, { at: [R.lean * 0.5 - 2.6, top - 3.6, 0], len: mix(9, 15, gone), w0: 4.8, w1: 4.4, gone });
  collar(B, R, { high: 2.3, r: 4 }); B.tags = [{ at: [4.4, top - 3.4, 0.3, 1, 0], back: false }];
}
cape.dye = { ...cloth(S.WINE, S.WINE, S.NAVY), 40: [S.WOOL], 42: [S.NAVY], 43: [S.WINE, 0.7], 47: [S.LINING], 34: [S.LINING, 0.6], 35: [S.LINING, 0.6], 36: [S.LINING, 0.6], ...legs([S.DARK], [S.KHAKI, 1.2], [S.KHAKI, 0.6]) };

/** 冬天：鼓鼓的短羽绒服，一条酒红围巾，尾巴搭在背后，跑起来飘在身后 */
export function winter(B, R, o) {
  const hem = R.hip - 0.4; bell(B, R, o, { hem, shape: [[2.6, 2.6], [4.7, 4.3], [5.2, 4.8], [5.3, 4.9], [4.9, 4.5]], folds: 2, deep: 0.02, puff: 4, flare: 0.15, lift: 0.8, sway: 0.4, paint: (q, v) => { const r = floor((q.y - hem) / 3.4); if (((q.y - hem) / 3.4 - r) < 0.27 && q.low > 1.1) v.tone += 1.25; if (q.f > 0 && abs(q.l) < 0.5) { v.id = 39; v.tone = 1.2; } } });
  sleeves(B, R, { r: 2.35, end: 2.2, cuff: 0.8 }); const n = [R.lean * 0.95 + 0.3, R.chest + 3.2, 0], { blow } = gale(o);
  // 围巾：脖子上绕一圈，一头搭在背后，跑起来在身后打着波浪。用酒红：橙色拖在后面，傍晚看着像一条伸出去的胳膊；米白绕在下巴底下，又像一把胡子
  B.parts.push({ id: 130, box: [n, 8], d: (p) => { const f = p[0] - n[0], u = p[1] - n[1] + f * 0.16, q = hypot(f / 3.9, p[2] / 4.3) * 4 - 3.7; return hypot(q, u * 0.72) - 1.65; }, look: (p, v) => { v.mat = S.COAT; v.tone = p[1] - n[1] + (p[0] - n[0]) * 0.16 < -0.5 ? 0.9 : -0.2; } });
  sheet(B, R, o, { at: [n[0] - 3.8, n[1] + 0.4, 1.5], len: 10.5, w0: 1.6, w1: 2.1, gone: max(R.go, blow * 0.45), slope: [-2.3, -0.35], thick: 0.85, id: 140, wave: 1.5, paint: (c, v) => { v.id = c.end > 1.7 && c.end < 3.5 ? 141 : 140; v.tone = c.b < -0.35 ? 1 : c.end <= 1.7 ? 0.5 : -0.2; } });
}
winter.dye = { ...cloth(S.PINE), 39: [S.PINE, 0.4], 130: [S.WINE], 140: [S.WINE], 141: [S.SHIRT, 0.5], ...legs([S.DARK], [S.KHAKI, 1.4], [S.KHAKI, 0.4]) };

/** 睡觉的时候：大一号的条纹睡衣，三颗红扣子，毛拖鞋 */
export function nap(B, R, o) {
  const hem = R.hip - 3.2, H = R.chest + 2.4 - hem, shirt = bell(B, R, o, { hem, shape: [[2.2, 2.2], [4.1, 3.5], [4.6, 3.9], [5.1, 4.4], [5.3, 4.6]], folds: 4, deep: 0.05, flare: 0.6, lift: 2.4, paint: (q, v) => { const n = floor((q.an + PI) / (PI / 7.5)); if (q.low > 1.1 && q.u > 0.12 && n % 2) v.id += 12; if (q.f > 0 && q.low > 1.1 && q.u > 0.1 && abs(q.l) < 0.75) { v.id = 48; v.tone = 0.1; if (abs(q.l) < 0.55 && [0.2, 0.48, 0.76].some((u) => abs(q.u - u) * H < 0.62)) { v.id = 46; v.tone = 0; } } } });
  tail(B, R, o, { hem, r: 2.4, long: 0.7 }); sleeves(B, R, { r: 2.1, end: 2.3, cuff: 0.8 }); collar(B, R, { high: 0.7, id: 48, slope: 0.3, tone: -0.2 }); B.tags = [{ at: shirt.at(0.34, 0.55), back: false }];      // 胸口那一小块橙，原来那身就有
}
nap.dye = { ...cloth(S.NAP, S.NAP2, S.NAP, S.NAP2), 40: [S.WOOL], 43: [S.NAP2], 44: [S.NAP2], 45: [S.NAP2], 46: [S.WINE], 48: [S.NAP2], ...legs([S.NAP, 0.6], [S.WINE, 0.2], [S.WINE, 0.9]) };

/** 夏天：海魂衫、短裤，胳膊和小腿露着 */
export function summer(B, R, o) {
  const hem = R.hip - 0.6; bell(B, R, o, { hem, shape: [[2.2, 2.2], [3.9, 3.3], [4.2, 3.6], [4.5, 3.9], [4.6, 4]], folds: 3, deep: 0.04, flare: 0.5, lift: 1.6, paint: (q, v) => { const r = (q.y - hem + 40.4) / 3.5; if (q.u > 0.14 && r - floor(r) > 0.66 && q.low > 0.5) v.id += 12; } });
  sleeves(B, R, { r: 1.95, end: 2.1, to: 0.42 }); collar(B, R, { high: 0.4, id: 48, slope: 0.35 }); { const c = B.parts.at(-1), look = c.look; c.look = (p, v) => { look(p, v); if (p[0] < R.lean * 0.95 + 0.4) v.id = 33; }; }      // 领子只有前半圈是蓝的，后颈从头发缝里露出两点深蓝，像一双眼睛
  const n = [R.lean * 0.95 + 3.9, R.chest + 1.7, 0]; for (const k of [-1, 1]) rod(B, 130, n, add(n, [0.5 - R.go * 0.5, -2.9, k * 1.5]), 1.15, 0.75, (p, v) => { v.mat = S.COAT; v.tone = SEG.t < 0.25 ? 0.9 : 0; });
  for (const g of R.legs) { const k = g.s > 0 ? 10 : 20, m = mix(g.top, g.knee, 1.0); rod(B, k + 5, g.top, m, 2.15, 2.2, (p, v) => { v.mat = S.DARK; v.tone = SEG.t > 0.86 ? 0.8 : -0.1; }); }
}
summer.dye = { ...cloth(S.SHIRT), 130: [S.WOOL], 43: [S.NAVY, 0.4], 44: [S.NAVY, 0.4], 45: [S.NAVY, 0.4], 48: [S.NAVY], 15: [S.NAVY], 25: [S.NAVY], ...legs([S.SKIN, 1], [S.SHIRT, 0.4], [S.WOOL, 0.6]), 51: [S.SHIRT], 61: [S.SHIRT], 52: [S.NAVY, 0.4], 62: [S.NAVY, 0.4] };

/** 终章那身：窄窄一件白上衣，一道金色的裂纹，金腰带；前面短，后面一条长长的后摆，两条腿走在它前面；深蓝长裤、短靴，脚踝一道金边。头发被风托起来一点 */
export function gown(B, R, o) {
  const hem = R.hip - 0.4, n = [R.lean * 0.95 + 0.4, R.chest + 3, 0], w = gale(o); R.rise = (R.rise ?? 0) + 1.5;
  bell(B, R, o, { hem, shape: [[2.2, 2.2], [3.8, 3.3], [3.7, 3.2], [3.3, 2.9], [3.5, 3.1]], folds: 3, deep: 0.03, flare: 0.1, lift: 0.4, sway: 0.25, paint: (q, v) => {
    const z = 0.2 + (floor((q.y - hem) / 1.7) % 2 ? 0.75 : -0.45); if (q.low < 1.5) { v.id = 42; v.tone = q.l > 1 ? 0.7 : 0; } else if (q.f > 0 && abs(q.l - z) < 0.62 && q.u > 0.16) { v.id = 39; v.tone = 0.2; } } });
  sleeves(B, R, { r: 1.75, end: 1.85, cuff: 0.87 }); collar(B, R, { high: 1.1, id: 48, slope: 0.26 });
  // 后摆：三片，中间最长，最下面一道金边。站着垂到脚跟后面，跑起来平着飘出去。弯下腰、蹲下、坐下，它不跟着背翘起来：从后腰垂下去盖住身后，剩下的在地上铺开一小圈；人在半空里（拎着、跳起来）就整条垂直下去
  const up = min(...R.legs.map((g) => min(g.heel[1] - 1, g.toe[1]))) > 2.2, tilt = R.T ? R.T.go([0, 1, 0])[1] : 1, low = up ? 0 : max(step(11, 7, R.hip), R.go < 0.7 ? step(0.95, 0.86, tilt) : 0), free = up || low > 0, to = (p) => (free && R.T ? add(R.T.go(sub(p, R.pivot)), R.pivot) : p), gone = min(1, w.blow * 0.75 + R.go * 0.45) * (1 - low);
  const seat = to([-2.8, R.hip + 0.9, 0]), rest = max(0, 13.4 - (seat[1] - 1.3) * 1.17), heap = low > 0.5 && rest > 3;
  for (const [l, long, a, b, wave] of [[-2.5, 10.6, 1.8, 3.1, 0.7], [2.5, 9.8, 1.8, 3.1, 0.8], [0, 13.4, 2.2, 3.3, 1]]) {
    const A = to([R.lean * 0.1 - 2.3 - (l ? 0 : 0.5), R.hip + 0.9, l]), y = A[1], len = up ? long + 3.8 : min(long, (y - 1.3) * mix(1.15, 1.17, low) + 1.6 * (1 - low)), r = (y - 1.3) / len, fall = up || r >= 0.98 ? -4.6 : -min(4.6, max(0.05, r) / sqrt(1 - min(0.96, r) ** 2));
    sheet(B, R, o, { at: A, len, w0: a + low * 0.9, w1: b + low * 1.7, gone, slope: [fall, max(fall, -0.62)], thick: 0.55, id: free ? 95 : l ? 33 : 41, hem: 36, wave: wave * (0.5 + gone * 0.5) * (1 - low * 0.6), paint: (c, v) => { const dip = cos(c.a * 1.5 + (l || 1.4)), edge = c.end < 1.1 && !heap; v.id = edge ? 42 : 41; v.tone = edge ? 0.1 : (dip < -0.3 ? 0.9 + low * 0.5 : -0.1) + (c.b < -0.2 ? 0.7 : 0); } });
  }
  if (heap) { const x = seat[0] - (seat[1] - 1.3) * 0.56, rf = 1.4 + min(2.2, rest * 0.4), rl = 3.6 + min(2.6, rest * 0.5); B.parts.push({ id: 95, box: [[x, 1.2, 0], 7.6], d: (p) => { const f = p[0] - x, l = p[2], an = atan2(l, f), k = hypot(f / rf, l / rl) / (1 + 0.09 * cos(an * 7 + 0.6)); return max((k - 1) * rf, abs(p[1] - 1) - 0.7) * 0.7; }, look: (p, v) => { const f = p[0] - x, l = p[2], an = atan2(l, f), k = hypot(f / rf, l / rl) / (1 + 0.09 * cos(an * 7 + 0.6)); v.mat = S.COAT; v.id = k > 0.8 ? 42 : 41; v.tone = k > 0.8 ? 0.1 : cos(an * 7 + 0.6) < -0.2 ? 1.5 : 0.3; } }); }
  for (const g of R.legs) { const a = mix(g.knee, g.heel, 0.7), b = mix(g.knee, g.heel, 0.78); rod(B, 135, a, b, 1.5, 1.5, (p, v) => { v.mat = S.COAT; v.tone = 0; }); }
  B.tags = [{ at: [n[0] + 3.2, n[1] - 1, 0.2, 1, 0], back: false }];
}
gown.dye = { ...cloth(S.PEARL), 34: [S.PEARL, 0.4], 35: [S.PEARL, 0.4], 36: [S.PEARL, 0.4], 39: [S.GILT], 42: [S.GILT], 43: [S.PEARL, -0.6], 48: [S.NAVY], 52: [S.GILT], 62: [S.GILT], 135: [S.GILT], ...legs([S.STEEL], [S.NAVY, 0.5], [S.NAVY, 1.1]) };

/** 过年：一件红棉袄，立领，袖口一圈白绒毛，胸前一排金盘扣，背上一团金花，下摆一道金边，黑布鞋 */
export function festive(B, R, o) {
  const hem = R.hip - 1.4; bell(B, R, o, { hem, shape: [[2.6, 2.6], [4.5, 4], [4.9, 4.4], [5.2, 4.7], [5.4, 4.9]], folds: 3, deep: 0.03, puff: 3, flare: 0.2, lift: 1, sway: 0.4, paint: (q, v) => {
    const k = (q.y - hem - 3.2) / 3; if (q.low < 1.2) { v.id = 42; v.tone = 0; } else if (q.f > 0 && q.u > 0.16 && abs(q.l) < 1.5 && k > -0.1 && k - floor(k) < 0.34) { v.id = 39; v.tone = abs(q.l) < 0.5 ? -0.6 : 0.4; } else if (q.f > 0 && abs(q.l) < 0.4) v.tone += 1.1; else if (q.f < 0) { const e = hypot(q.l, q.y - hem - 7.4); if (e < 2.7 && (e > 1.5 || e < 0.7)) { v.id = 39; v.tone = e < 0.7 ? -0.5 : 0.1; } } } });
  // 袖子短一截，手露在外面；最边上一圈白绒，一两格宽（绒毛宽了，两只手就像套着白手套）
  for (const A of R.arms) { const k = A.s > 0 ? 50 : 60, e = mix(A.el, A.hand, 0.6), red = (tone) => (p, v) => { v.mat = S.COAT; v.tone = tone; }; rod(B, k + 1, A.sh, A.el, 2.3, 2.15, (p, v) => red(SEG.t < 0.2 ? -0.25 : 0.05)(p, v)); rod(B, k + 1, A.el, e, 2.15, 2, (p, v) => { red(0.05)(p, v); if (SEG.t > 0.93) { v.tone = -0.6; v.id = k + 2; } }); }
  const n = [R.lean * 0.95 + 0.4, R.chest + 3, 0];
  collar(B, R, { high: 1.7, r: 3.9, id: 48, slope: 0.3 }); { const c = B.parts.at(-1), look = c.look; c.look = (p, v) => { look(p, v); if (p[1] - n[1] > 1.1 - (p[0] - n[0]) * 0.3) { v.id = 39; v.tone = -0.2; } }; }      // 立领，上沿一道金边（白绒领子围在下巴底下像一把胡子）
}
festive.dye = { ...cloth(S.RED), 39: [S.GILT], 42: [S.GILT, 0.3], 48: [S.RED, 0.3], 52: [S.DOWN], 62: [S.DOWN], ...legs([S.DARK], [S.DARK, 0.8], [S.DOWN, 0.6]) };

/** 恐龙：毛绒绒的连体睡衣，肚子一块浅的，正中一排扣子，袖口裤脚收一圈；帽子没戴，挂在背后。背上一排橙色的刺，一路排到尾巴尖；尾巴跟着步子左右甩，梢上慢半拍 */
export function dino(B, R, o) {
  const hem = R.hip - 3.6, w = gale(o); const coat = bell(B, R, o, { hem, shape: [[2.5, 2.5], [4.4, 4], [4.9, 4.6], [5.1, 4.9], [4.3, 4.2]], folds: 2, deep: 0.02, flare: 0.1, lift: 0.3, sway: 0.25, paint: (q, v) => {
    if (q.low < 1.1) v.id -= 3; const y = q.y - hem, e = hypot(q.l / 3.5, (y - 6.2) / 6.6); if (q.f > 0 && e < 1) { const k = (y + 0.4) / 2.7; v.id = 39; v.tone = k - floor(k) < 0.34 ? 1.1 : -0.2; } } });
  // 两条胖裤腿，脚脖子收一圈
  for (const g of R.legs) { const k = g.s > 0 ? 10 : 20, a = mix(g.knee, g.heel, 0.62); rod(B, k + 5, g.top, g.knee, 2.7, 2.45, (p, v) => { v.mat = S.COAT; v.tone = SEG.t < 0.3 ? 0.5 : 0; }); rod(B, k + 5, g.knee, a, 2.45, 2.2, (p, v) => { v.mat = S.COAT; v.tone = SEG.t > 0.72 ? 1.1 : 0.1; }); for (const l of [-0.8, 0.8]) { const c = add(g.toe, [0.9, 0.5, l]); B.parts.push({ id: k + 9, box: [c, 1.2], ball: c, d: (p) => hypot(...sub(p, c)) - 0.72, look: (p, v) => { v.mat = S.COAT; v.tone = 0; } }); } }
  sleeves(B, R, { r: 2.3, end: 1.8, cuff: 0.84 }); collar(B, R, { high: 0.9, r: 4, id: 48, slope: 0.3, tone: 0.2 });
  // 帽子：一只空口袋挂在背后，两边各一只圆眼睛。人往前倾，它顺着背滑下去一点，不然会从头发里顶出来
  const tip = R.T ? max(0, R.T.go([0, 1, 0])[0]) : 0, n = [R.lean * 0.95 - 3.9 + tip * 1.6, R.chest + 0.4 - tip * 7, 0]; B.parts.push({ id: 46, box: [n, 6.6], d: (p) => max((hypot((p[0] - n[0]) / 2.5, (p[1] - n[1]) / 3.9, p[2] / 4.8) - 1) * 2.4, p[1] - R.chest - 2.6 + tip * 7), look: (p, v) => { v.mat = S.COAT; v.tone = p[1] < n[1] - 2.4 ? 0.9 : -0.25; const e = hypot(p[1] - n[1] + 0.9, abs(p[2]) - 2.7); if (p[0] < n[0] && e < 1.25) { v.id = 49; v.tone = p[1] - n[1] + 0.9 < 0.2 && abs(abs(p[2]) - 2.4) < 0.7 ? 4 : 0; } } });
  // 尾巴：根粗梢细，垂下来再翘起一点；人在半空就整条挂着，往一边弯出来（正后面垂着就让腿挡没了）
  const air = min(...R.legs.map((g) => min(g.heel[1] - 1, g.toe[1]))) > 2.2, P = [[R.lean * 0.1 - 2.2, R.hip - 0.6, 0]], rad = [3.1, 2.7, 2.1, 1.45, 0.6]; for (let i = 1; i < 5; i++) { const t = i / 4, s = air ? 1.5 - t * 1.1 + sin(R.a - t * 2) * 0.4 : sin(R.a - t * 2.2) * (0.35 + 0.5 * R.go) * t, d = [-0.95 + w.bf * 0.25, air ? -1.5 + t * 1.5 : -1.75 + t * 2.45 + R.go * 0.45, s + w.bs * 0.4], q = 3.5 / hypot(...d), a = P[i - 1]; P.push([a[0] + d[0] * q, max(rad[i] + 0.4, a[1] + d[1] * q), a[2] + d[2] * q]); }
  for (let i = 0; i < 4; i++) rod(B, 126, P[i], P[i + 1], rad[i], rad[i + 1], (p, v) => { v.mat = S.COAT; v.tone = p[1] < mix(P[i], P[i + 1], SEG.t)[1] - rad[i] * 0.45 ? 1 : -0.1; });
  // 刺：背上三根，尾巴上四根，越往后越小
  const thorn = (id, a, d, z) => rod(B, id, a, add(a, d.map((v) => v * z)), 1.15 * min(1, z / 2.4), 0.2, (p, v) => { v.mat = S.COAT; v.tone = SEG.t < 0.3 ? 0.8 : -0.2; });
  for (const u of [0.42, 0.64, 0.86]) { const c = coat.at(u, PI); thorn(130, [c[0] + 0.4, c[1], c[2]], [-0.86, 0.5, 0], 2.6); }
  for (const [i, t] of [[0, 0.75], [1, 0.7], [2, 0.7], [3, 0.6]]) { const a = mix(P[i], P[i + 1], t), d = sub(P[i + 1], P[i]), l = hypot(d[0], d[1]) || 1, r = mix([rad[i], 0, 0], [rad[i + 1], 0, 0], t)[0], up = [d[1] / l, -d[0] / l, 0]; thorn(128, add(a, up.map((v) => v * (r - 0.4))), up, 2.5 - i * 0.35); }
}
dino.dye = { ...cloth(S.MOSS), 39: [S.MILK], 46: [S.MOSS], 48: [S.MOSS, 0.5], 49: [S.MILK], 126: [S.MOSS], 128: [S.WOOL], 130: [S.WOOL], 15: [S.MOSS], 25: [S.MOSS], 19: [S.MILK], 29: [S.MILK], 52: [S.MOSS, 1.1], 62: [S.MOSS, 1.1], ...legs([S.MOSS], [S.MOSS, 0.3], [S.MOSS, 1.2]) };

export const WEAR = { 原版: null, 雨天: rain, 出远门: cape, 冬天: winter, 睡觉: nap, 夏天: summer, 终章: gown, 过年: festive, 恐龙: dino };
