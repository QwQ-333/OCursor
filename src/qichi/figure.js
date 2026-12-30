// 栖迟：一个立体的小人，从斜上方拍成像素。底子是 ../rooftop/figure.js 那个小人的做法，捏得更细、每格看 16 个点再定。
import { M as S } from '../rooftop/stuff.js';
import { overlay, outline, facingOf } from './front.js';
export const TILT = 0.54, SS = 4;
const D = Math.PI / 180, { sin, cos, hypot, sqrt, max, min, abs, PI, exp, atan2, floor, round } = Math;
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]);
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 圆头柱，回来的是 [离表面多远, 走到几成] */
const seg = (p, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h; const x = px - bx * h, y = py - by * h, z = pz - bz * h; SEG.t = h; return sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * h); }, SEG = { t: 0 };
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = sqrt(x * x + y * y + z * z), g = sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2) || 1e-6; return (k * (k - 1)) / g; };
const joint = (top, end, l, bend = 1) => { const d = sub(end, top), n = min(2 * l - 0.01, hypot(...d)), m = mix(top, end, 0.5), out = sqrt(max(0, l * l - (n * n) / 4)) * bend; return [m[0] - (d[1] / n) * out, m[1] + (d[0] / n) * out, m[2]]; };

// ---------- 骨头。一根轴一根轴写：[往前, 往上, 往他的左手边] ----------
export const STRIDE = 30;
export function rig({ phase = 0, go = 0, act = 'walk', lamp = true, yaw = 0, fix = {} }) {
  const lead = sin(yaw) < -0.3 ? -1 : 1, wide = abs(sin(yaw)) > 0.9 ? 1.5 : 1;      // 站着时哪只脚在前：斜着看，前面那只要落在画面外侧，两只脚才分得开
  const a = phase * 2 * PI, L = STRIDE / 4, m = (x, y) => x + (y - x) * go, breath = (1 - go) * sin(a) * 0.32, bob = go * 0.9 * cos(a * 2 + 0.6), hip = 13.2 + bob * 0.7, chest = 25.6 + bob + breath, lean = go * 1.5;
  const legs = [1, -1].map((s, i) => { const u = (phase + i * 0.5) % 1, f = m((s === lead ? 1.2 : -1) * wide, u < 0.5 ? L - u * 4 * L : -L + (1 - cos((u - 0.5) * 2 * PI)) * L), up = u >= 0.5 ? go * sin((u - 0.5) * 2 * PI) * 3.4 : 0, side = s * m(2.15, 1.75), top = [-0.2, hip, s * 1.9], heel = [f - 0.6, 2.7 + up, side]; return { s, top, heel, knee: joint(top, heel, fix.legs ? mix(hypot(...sub(heel, top)) / 2 + 0.15, 5.95, go) : 5.95), toe: [heel[0] + 3.5, 1.7 + up * 0.72, side - s * 0.3], up }; });
  const arms = [1, -1].map((s) => { const sw = -sin(a + (s > 0 ? PI : 0)) * 5 * go, sh = [lean * 0.7 - 0.2, chest + 0.3, s * 3.5]; const hand = [lean * 0.4 + sw + 1, hip + 0.2 + bob * 0.3 + abs(sw) * 0.25, s * 5.9], el = add(mix(sh, hand, 0.5), [-1.5, 0.2, s * 0.6]); return { s, sh, el, hand }; });
  if (lamp) { const A = arms[0]; A.hand = [3.6 + (A.hand[0] - 1) * 0.45, hip + 2.4 + bob * 0.4, 6]; A.el = [-0.9, chest - 6.2, 5.3]; }
  if (act === 'reach') { const A = arms[1]; A.hand = [6.2, 34.6 + bob, -9.2]; A.el = [2.2, 27.8 + bob, -8.4]; A.sh[2] = -4.2; }
  return { a, go, act, lamp, back: cos(yaw) < -0.3, bob, breath, hip, chest, lean, legs, arms, head: [lean * 1.1 + 0.7, 34.6 + bob * 1.1 + breath, 0] };
}

// ---------- 捏 ----------
/** 一块：{ id, box:[中心, 半径], d(p) 离表面多远, look(p, o) 往 o 里写 mat、tone、id（可以按位置分成几片）, ball 明暗照一个大圆来 } */
export function body(R, { hy = 0, hp = 0, bf = 0, bs = 0, fix = {} } = {}) {
  const out = [], put = (q) => { out.push(q); return q; }, blow = hypot(bf, bs);
  const rodd = (id, a, b, ra, rb, look, more) => { const c = mix(a, b, 0.5); return put({ id, box: [c, hypot(...sub(a, b)) / 2 + max(ra, rb) + 0.4], d: (p) => seg(p, a, b, ra, rb), look, ...more }); };
  // 腿和鞋。两只鞋都朝他走的方向，脚尖往里收一点点（往外一点就是外八）；从前面、侧面看，裤脚盖住鞋跟，亮的只剩鞋头，朝哪边一眼就看得出
  for (const g of R.legs) { const k = g.s > 0 ? 10 : 20; rodd(k + 1, g.top, g.knee, 1.95, 1.75, (p, o) => { o.mat = S.DARK; o.tone = -0.3; }); rodd(k + 1, g.knee, add(g.heel, R.back ? [0, 0.7, 0] : [-0.2, 0.1, 0]), 1.75, R.back ? 1.7 : 1.95, (p, o) => { o.mat = S.DARK; o.tone = -0.3; if (p[1] < g.heel[1] + 0.9) { o.tone = -1.1; o.id = k + 2; } });
    put({ id: k + 3, box: [mix(g.heel, g.toe, 0.5), 5], d: (p) => max(seg(p, [g.heel[0] - 0.3, g.heel[1] - 0.6, g.heel[2]], g.toe, 1.75, 1.95), 0.1 + g.up * 0.3 - p[1]), look: (p, o) => { const low = p[1] < 1.15 + g.up * 0.8 - (p[0] - g.toe[0]) * g.up * 0.09; o.mat = S.HAIR; o.tone = low ? 2.5 : 0.75; if (low) o.id = k + 4; } }); }
  // 外套：一口钟，肩窄，下摆散开；风从哪边来，背风的那一角就掀起来往外飘
  const hem = R.hip - 1.9, top = R.chest + 2.4, H = top - hem, drift = [bf * 1.4 - R.go * 0.9, bs * 1.4], wind = atan2(bs, bf), lee = (a) => (blow ? max(0, cos(a - wind)) ** 4 * blow : 0), fold = (a, u) => cos(a * 5 + 0.7) * 0.05 * step(0.45, 1, u) + cos(a * 3 - 1.1 + R.a) * 0.03 * R.go * u + lee(a) * 0.95 * step(0.45, 1.05, u);
  const prof = (u) => [mix(mix(2.2, 4, sqrt(clamp(u / 0.16, 0, 1))), 5.2, step(0.25, 1, u)), mix(mix(2.2, 3.4, sqrt(clamp(u / 0.18, 0, 1))), 4.5, step(0.3, 1, u))];
  const coat = put({ id: 30, box: [[0, (top + hem) / 2, 0], 13], d: (p) => { const u = clamp((top - p[1]) / H, 0, 1), [wl, wf] = prof(u), cx = R.lean * 0.75 * (1 - u) + drift[0] * u * u, cz = drift[1] * u * u, f = p[0] - cx, l = p[2] - cz, an = atan2(l, f), k = hypot(f / wf, l / wl) / (1 + fold(an, u)), side = (k - 1) * min(wl, wf), lift = hem + 0.4 * cos(an * 2 + 0.4) + lee(an) * 4.4; return max(side, lift - p[1], p[1] - top) * 0.74; },
    look: (p, o) => { const u = (top - p[1]) / H, f = p[0] - R.lean * 0.75 * (1 - u) - drift[0] * u * u, l = p[2] - drift[1] * u * u, an = atan2(l, f), low = p[1] - hem - 0.4 * cos(an * 2 + 0.4) - lee(an) * 4.4; o.mat = S.COAT; o.tone = u < 0.13 ? -0.35 : 0.1 + step(0.55, 1, u) * 0.25; o.id = f > 0 ? (l > 0.4 ? 31 : 32) : 33; if (low < 1.1) { o.id += 3; o.tone = -0.45; } } });
  const tagAt = (u, an) => { const [wl, wf] = prof(u); return [R.lean * 0.75 * (1 - u) + drift[0] * u * u + wf * cos(an), top - u * H, drift[1] * u * u + wl * sin(an), cos(an), sin(an)]; }, tags = [{ at: tagAt(0.31, 0.55), back: false }, { at: tagAt(0.32, PI), back: true }];
  { const back0 = blow ? wind : PI, al = abs(back0) < 1.9 ? (back0 < 0 ? -1.9 : 1.9) : back0, gone = min(1, blow * 1.5 + R.go * 0.5), dirF = mix(-1, blow ? bf / blow : -1, min(1, blow * 2)), dirL = blow ? bs / blow : 0, A = [3 * cos(al), hem + 4.4, 3.4 * sin(al)], len = fix.hem ? 2.6 + 3.3 * gone : 3 + 4.6 * gone, T = [A[0] + dirF * len, hem + 0.6 - 3.2 * gone + blow * 2.4 + R.go * 0.8 + sin(R.a * 2 + 0.6) * (0.4 + R.go * 0.7), A[2] + dirL * len + sin(R.a + 1) * 0.5], M = add(mix(A, T, 0.55), [0, 0.3, 0]);
    put({ id: 41, box: [mix(A, T, 0.5), len / 2 + 3], d: (p) => min(seg(p, A, M, 2.7, 1.9), seg(p, M, T, fix.hem ? 1.95 : 1.9, fix.hem ? 1.05 : 0.6)), look: (p, o) => { o.mat = S.COAT; o.tone = p[1] < mix(A, T, SEG.t)[1] - 0.7 ? 0.9 : -0.1; } }); }
  // 立领
  const neck = [R.lean * 0.95 + 0.4, R.chest + 3, 0]; put({ id: 37, box: [neck, 7], d: (p) => { const f = p[0] - neck[0], l = p[2], u = p[1] - neck[1], r = hypot(f / 3.8, l / 4.2), rim = 1.9 - f * 0.18; return max((r - 1 - u * 0.03) * 3.8, (0.74 - r) * 3.8, u - rim, -2.6 - u) * 0.9; }, look: (p, o) => { const f = p[0] - neck[0], r = hypot(f / 3.8, p[2] / 4.2), u = p[1] - neck[1]; o.mat = S.COAT; o.tone = r < 0.88 ? 2.2 : u > 1.2 - f * 0.16 ? -0.9 : -0.2; o.id = f > 0 && abs(p[2]) < 0.5 ? 38 : 37; if (o.id === 38) o.tone = 1.4; } });
  // 袖子、袖口、手
  for (const A of R.arms) { const k = A.s > 0 ? 50 : 60, d = sub(A.hand, A.el), n = hypot(...d) || 1, w = add(A.el, d.map((v) => v * 0.86)); rodd(k + 1, A.sh, A.el, 1.9, 1.75, (p, o) => { o.mat = S.COAT; o.tone = SEG.t < 0.2 ? -0.25 : 0.05; }); rodd(k + 1, A.el, w, 1.75, 1.8, (p, o) => { o.mat = S.COAT; o.tone = 0.05; if (SEG.t > 0.74) { o.tone = -0.6; o.id = k + 2; } }); rodd(k + 3, add(w, d.map((v) => (v / n) * 0.6)), add(A.hand, d.map((v) => (v / n) * 0.6)), 1.25, 1.15, (p, o) => { o.mat = S.SKIN; o.tone = 0.2; }); }
  // 头。先抬，再转
  const C = R.head, cu = cos(hp), su = sin(hp), cy = cos(hy), sy = sin(hy), at = (f, u, l) => { const F = f * cu - u * su, U = u * cu + f * su; return [C[0] + F * cy - l * sy, C[1] + U, F * sy + l * cy]; }, back = (p) => { const f = p[0] - C[0], F = f * cy + p[2] * sy, u = p[1] - C[1]; return [F * cu + u * su, u * cu - F * su, p[2] * cy - f * sy]; }, dir = (al, e, r) => at(r * cos(e) * cos(al), r * sin(e), r * cos(e) * sin(al));
  put({ id: 70, box: [C, 8], ball: C, d: (p) => { const q = back(p); return ell(q, [0.3, -0.5, 0], [6, 6.2, 5.9 - max(0, -q[1] - 2) * 0.35]); }, look: (p, o) => { const q = back(p), al = atan2(q[2], q[0]), e = Math.asin(clamp(q[1] / hypot(...q), -1, 1)); o.mat = S.SKIN; o.tone = -0.85; } });
  return { tags, turn: hy, lamp: R.lamp && R.arms[0].hand, parts: out, C, at, back, dir, neck, eye: (k, turn) => dir(k * 17 * D + turn, -11 * D, 6.3), look: dir(0, -13 * D, 1).map((v, i) => v - C[i]) };
}

// ---------- 头发：蓬蓬的碎发，刘海微微分开，发尾一簇簇卷着往外翘一点。每一簇都从头顶那个旋出来，贴着头拱起来、往里收、梢再翘出去 ----------
/** 一簇：[朝哪边, 收口比头的正中高多少, 收口离脖子那根轴多远, 多宽, 梢朝哪边, 梢多高, 梢多远]。0 是脸朝的方向，正的是他的左手边 */
const BANGS = [[1, 1.2, 6.8, 0.85, 4, -1.0, 7.2], [-25, 2.4, 6.5, 1.3, -37, 1.4, 7.9], [27, 2.6, 6.5, 1.3, 41, 1.5, 7.9], [-54, 0.8, 6.1, 1.2, -63, -0.3, 7.9], [56, 1.0, 6.1, 1.2, 66, -0.1, 7.9]];
/** 外面一层，梢在耳朵上下，往外往下撇 */
const OUTER = [[-84, 0.9, 6.5, 1.4, -91, -1.1, 9.0], [85, 1.3, 6.5, 1.4, 92, -0.6, 9.0], [-124, 0.9, 6.5, 1.5, -132, -1.0, 8.9], [123, 0.6, 6.5, 1.5, 131, -1.3, 8.9], [-164, 0.6, 6.5, 1.5, -171, -1.3, 8.8], [161, 0.9, 6.5, 1.5, 168, -0.9, 8.8]];
/** 里面一层，长一点，到领口，梢往外翘 */
const INNER = [[-74, -4.2, 5.5, 1.0, -82, -4.9, 7.7], [75, -4.0, 5.5, 1.0, 84, -4.6, 7.7], [-100, -4.7, 6.0, 1.3, -106, -5.0, 9.3], [101, -4.8, 6.0, 1.3, 107, -5.1, 9.3], [-141, -4.8, 5.9, 1.4, -148, -5.1, 9.2], [141, -4.6, 5.9, 1.4, 149, -4.9, 9.3], [180, -4.5, 5.8, 1.4, 183, -4.9, 8.4]];
/** 头顶三撮短的，让顶上蓬起来 */
const TUFTS = [[118, 7.9, 3.8], [-70, 7.4, 4.8], [174, 7.0, 6.0]];
/** 簇和簇之间的缝：[朝哪边, 从多高起, 多远, 往上走多长]，p 是刘海分开的那条 */
const LINES = [[15, 1.4, 7.4, 0.6, 1], [-10, 1, 7.4, 0.3], [-40, 0.8, 7.4, 0.44], [44, 0.8, 7.4, 0.3], [-106, -0.6, 7.8, 0.44], [106, -0.6, 7.8, 0.34], [-146, -1.2, 7.8, 0.34], [144, -1, 7.8, 0.48], [184, -1.6, 7.8, 0.36]];
export function hair(B, R, { bf = 0, bs = 0 } = {}) {
  const { parts, C, back, at, dir } = B, wag = sin(R.a * 2 - 1) * 0.4 * R.go, on = (al, u, h) => at(h * cos(al * D), u, h * sin(al * D)), unit = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); };
  const W = unit([-0.25, 0.96, 0.05]), over = (al, u, h, t, r) => {      // 从旋到梢，贴着头走到几成：先往外拱，再垂下来，带一点打旋
    const e = unit([h * cos(al * D), u, h * sin(al * D)]), c = clamp(W[0] * e[0] + W[1] * e[1] + W[2] * e[2], -1, 1), th = Math.acos(c), k0 = sin((1 - t) * th) / sin(th), k1 = sin(t * th) / sin(th), q = W.map((v, i) => v * k0 + e[i] * k1), x = [W[1] * e[2] - W[2] * e[1], W[2] * e[0] - W[0] * e[2], W[0] * e[1] - W[1] * e[0]], sw = sin(t * PI) * 0.2; return unit(q.map((v, i) => v + x[i] * sw)).map((v) => v * r); };
  parts.push({ id: 79, hair: 1, box: [C, 8], ball: C, d: (p) => { const q = back(p), face = q[0] > 1.6 + abs(q[2]) * 0.1; return max(ell(q, [-0.4, 0.6, 0], [6.1, 6.4, 6.1]), (face ? 2.8 : q[0] > -1 ? -0.4 : -4.4) - q[1]); }, look: (p, o) => { o.mat = S.HAIR; o.tone = back(p)[1] < -1 ? 1.1 : 0.2; } });
  let id = 80; const clump = ([al, u, h, w, bl, v, g], { rs, rad, blown, tone }) => {      // 风只带梢，收口跟一点点：簇还是那几簇，不会散开
    const P = [0.12, 0.42, 0.74].map((t, k) => { const q = over(al, u, h, t, rs[k]); return at(q[0] - 0.25, q[1] + 0.5, q[2]); }), K = on(al, u, h), T = on(bl, v, g); K[0] += bf * blown * 0.35; K[2] += bs * blown * 0.35; T[0] += bf * blown; T[2] += bs * blown; T[1] += wag * blown * 0.6; P.push(K, T);
    const r = rad.map((q) => q * w), c = mix(P[0], T, 0.5), half = max(...P.map((q) => hypot(...sub(q, c)))), me = id++;
    parts.push({ id: me, hair: 1, box: [c, half + w + 0.6], ball: C, d: (p) => { let b = 99; for (let k = 0; k < 4; k++) { const d = seg(p, P[k], P[k + 1], r[k], r[k + 1]); if (d < b) { b = d; WAY.t = (k + SEG.t) / 4; } } return b; }, look: (p, o) => { o.mat = S.HAIR; o.way = WAY.t; o.tone = tone + 1.1 * step(0.5, 0.74, o.way) * (1 - step(0.8, 0.95, o.way)); } }); return T; };
  for (const g of INNER) clump(g, { rs: [4.6, 4.9, 5], rad: [0.8, 1, 1, 0.95, 0.45], blown: 0.8, tone: 0.35 });
  for (const g of OUTER) clump(g, { rs: [5.2, 5.6, 5.9], rad: [0.8, 1, 1, 0.85, 0.4], blown: 1, tone: -0.1 });
  B.tips = BANGS.map((g) => clump(g, { rs: [5.2, 5.7, 6], rad: [0.9, 1.05, 1.05, 0.8, 0.35], blown: 0.4, tone: -0.1 }));
  for (const [al, u, h] of TUFTS) { const A = on(al, 5.6, h * 0.45), M = on(al, u - 0.5, h * 0.7), T = add(on(al, u - 0.5, h + 0.6), [bf * 0.8, 0, bs * 0.8]); parts.push({ id: id++, hair: 1, box: [mix(A, T, 0.5), 4.4], ball: C, d: (p) => min(seg(p, A, M, 1.7, 1.3), seg(p, M, T, 1.3, 0.35)), look: (p, o) => { o.mat = S.HAIR; o.tone = -0.1; o.way = 0; } }); }
  B.gaps = LINES.map(([al, u, h, len, part]) => ({ part: !!part, pts: Array.from({ length: 16 }, (_, k) => over(al, u, h, 1 - (k / 15) * len, 1)) }));
  // 呆毛：一根细细的线，没有体积。只记根在哪、风往哪吹，拍完再画上去
  B.wisp = { root: dir(165 * D, 74 * D, 7), wind: [bf, bs], beat: floor(R.a / (2 * PI) * 4 + 0.01) % 4 };
  return B;
}
const WAY = { t: 0 };

// ---------- 拍 ----------
/** 每格看 SS×SS 个点，哪一块占得多就算哪一块 */
export function shoot(B, yaw, { w = 60, h = 64, x: cx = 30, y: cy = 54, tilt = TILT, ao = 1 } = {}) {
  const sn = sin(yaw), cs = cos(yaw), st = sin(tilt), ct = cos(tilt), n = w * h, P = [0, 0, 0], O = { mat: 0, tone: 0, id: 0, way: 0 }, NS = SS * SS;
  const see = ([F, U, L]) => { const f = F * cs - L * sn; return [F * sn + L * cs, U * ct - f * st, U * st + f * ct]; }, set = (x, y, z) => { const f = z * ct - y * st; P[0] = x * sn + f * cs; P[1] = y * ct + z * st; P[2] = x * cs - f * sn; };
  const s = { w, h, cx, cy, mat: new Uint8Array(n), tone: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), z: new Float32Array(n).fill(-99), id: new Uint8Array(n), way: new Float32Array(n), key: 0 };
  const flat = B.parts.map((q) => { const c = see(q.box[0]); return { q, x: c[0], y: c[1], z: c[2], r: q.box[1] }; });
  const g = Array.from({ length: NS }, () => ({ id: 0, mat: 0, tone: 0, a: 0, b: 0, z: 0, px: 0, py: 0, pz: 0 }));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = i - cx + 0.5, Y = cy - j - 0.5, near = flat.filter((f) => hypot(f.x - X, f.y - Y) < f.r + 0.9); if (!near.length) continue;
    const z1 = max(...near.map((f) => f.z + f.r)), z0 = min(...near.map((f) => f.z - f.r)); let hits = 0, who = null; const far = () => { let b = 99; for (const f of near) { const v = f.q.d(P); if (v < b) { b = v; who = f.q; } } return b; };
    for (let k = 0; k < NS; k++) {
      const x = X + ((k % SS) + 0.5) / SS - 0.5, y = Y + 0.5 - (floor(k / SS) + 0.5) / SS; let z = z1;
      for (let t = 0; t < 60 && z > z0; t++) { set(x, y, z); const d = far(); if (d < 0.06) { const q = who, v = g[hits++]; O.id = q.id; O.tone = 0; O.mat = 0; O.way = 0; q.d(P); q.look(P, O); v.id = O.id; v.mat = O.mat; v.tone = O.tone; v.way = O.way; v.z = z; v.px = P[0]; v.py = P[1]; v.pz = P[2];
        const e = 0.35; set(x + e, y, z); let gx = far(); set(x - e, y, z); gx -= far(); set(x, y + e, z); let gu = far(); set(x, y - e, z); gu -= far(); set(x, y, z + e); let gc = far(); set(x, y, z - e); gc -= far(); const l = hypot(gx, gu, gc) || 1; let a = gx / l, b = (gc * ct - gu * st) / l;
        if (q.ball) { const F = v.px - q.ball[0], U = v.py - q.ball[1], L = v.pz - q.ball[2], m = hypot(F, U, L) || 1, k2 = q.hair ? 0.5 : 0.8; a = a * (1 - k2) + ((F * sn + L * cs) / m) * k2; b = b * (1 - k2) + ((F * cs - L * sn) / m) * k2; } v.a = a; v.b = b; break; }
      z -= max(0.12, d * 0.9); }
    }
    if (hits < NS * 0.44) continue;
    // 挑一块：占得最多的那块；眼睛、手、橙色标签小，多算一点，不然会丢
    const tally = new Map(); for (let k = 0; k < hits; k++) { const v = g[k], big = v.id === 71 ? 2.2 : v.id === 40 ? 1.3 : v.mat === S.SKIN && v.id !== 70 ? 1.5 : 1; tally.set(v.id, (tally.get(v.id) || 0) + big); }
    let id = 0, most = 0; for (const [k, v] of tally) if (v > most) { most = v; id = k; }
    let c = 0, tone = 0, way = 0, a = 0, b = 0, z = 0, px = 0, py = 0, pz = 0, mat = 0; for (let k = 0; k < hits; k++) { const v = g[k]; if (v.id !== id) continue; c++; tone += v.tone; way += v.way; a += v.a; b += v.b; z += v.z; px += v.px; py += v.py; pz += v.pz; mat = v.mat; }
    const p = j * w + i; s.mat[p] = mat; s.tone[p] = tone / c; s.way[p] = way / c; s.nx[p] = a / c; s.ny[p] = b / c; s.z[p] = z / c; s.id[p] = id;
    if (ao) {      // 头顶上有东西挡着的地方暗：领子下面、胳膊底下、衣摆底下。这个和灯在哪没关系
      const N = [0, 0, 0], na = a / c, nb = b / c, nu = sqrt(max(0, 1 - na * na - nb * nb)); N[0] = na * sn + nb * cs; N[1] = nu; N[2] = na * cs - nb * sn; let shut = 0;
      for (const [r, f, u, k] of [[0, 0, 1, 0.34], [0.62, 0.1, 0.78, 0.165], [-0.62, 0.1, 0.78, 0.165], [0, 0.7, 0.71, 0.2], [0, -0.62, 0.78, 0.13]]) { const dF = r * sn + f * cs, dL = r * cs - f * sn; let t = 0.5; for (let q = 0; q < 14 && t < 15; q++) { P[0] = px / c + N[0] * 0.9 + dF * t; P[1] = py / c + N[1] * 0.9 + u * t; P[2] = pz / c + N[2] * 0.9 + dL * t; let d = 99; for (const f2 of B.parts) { const m = hypot(P[0] - f2.box[0][0], P[1] - f2.box[0][1], P[2] - f2.box[0][2]) - f2.box[1]; if (m > d) continue; const v = m > 1.2 ? m : f2.d(P); if (v < d) d = v; } if (d < 0.12) { shut += k; break; } t += max(0.4, d); } }
      s.tone[p] += shut * (mat === S.HAIR ? 0.7 : mat === S.SKIN ? 0.45 : 1) * ao; }
  }
  return s;
}
const pair = (s, fn) => { const { w, h } = s; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; if (s.mat[p]) fn(p, [p - 1, p + 1, p - w, p + w]); } };
const NEAR = (w) => [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
const pair2 = (s, fn) => { const { w, h } = s; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; if (!s.mat[p]) fn(p, [p - 1, p + 1, p - w, p + w]); } };
/** 衣服的面：每格的朝向归到十七个方向里最近的一个，再把零碎的并掉。同一个面上的格子一起亮一起暗，不管光从哪来都是整块的 */
const PLANES = [[0, 0, 1], ...[0, 38].flatMap((e) => Array.from({ length: 8 }, (_, k) => [sin(k * PI / 4) * cos(e * D), cos(k * PI / 4) * cos(e * D), sin(e * D)]))];
function planes(s, test) {
  const { w, h } = s, n = w * h, c = new Int8Array(n).fill(-1), g = (p) => floor(s.id[p] / 10), N = NEAR(w);
  for (let p = 0; p < n; p++) if (test(p)) { const x = s.nx[p], y = s.ny[p], z = sqrt(max(0, 1 - x * x - y * y)); let best = -9; PLANES.forEach((v, k) => { const d = v[0] * x + v[1] * y + v[2] * z; if (d > best) { best = d; c[p] = k; } }); }
  const most = (p, skip) => { const t = new Map(); for (const d of N) { const q = p + d; if (c[q] >= 0 && g(q) === g(p) && c[q] !== skip) t.set(c[q], (t.get(c[q]) || 0) + (abs(d) === 1 || abs(d) === w ? 1.4 : 1)); } let b = -1, m = 0; for (const [k, v] of t) if (v > m) { m = v; b = k; } return [b, m]; };
  for (let k = 0; k < 3; k++) { const c0 = c.slice(), out = []; for (let p = w; p < n - w; p++) if (c0[p] >= 0) { const [b, m] = most(p, -9); if (b >= 0 && b !== c0[p] && m >= 4.4) out.push([p, b]); } for (const [p, b] of out) c[p] = b; }
  const seen = new Uint8Array(n); for (let p = 0; p < n; p++) { if (seen[p] || c[p] < 0) continue; const run = [p]; seen[p] = 1; for (let k = 0; k < run.length; k++) for (const d of [1, -1, w, -w]) { const q = run[k] + d; if (!seen[q] && c[q] === c[p] && g(q) === g(p)) { seen[q] = 1; run.push(q); } } if (run.length < 5) { const t = new Map(); for (const r of run) { const [b, m] = most(r, c[p]); if (b >= 0) t.set(b, (t.get(b) || 0) + m); } let b = -1, m = 0; for (const [k, v] of t) if (v > m) { m = v; b = k; } if (b >= 0) for (const r of run) c[r] = b; } }
  for (let p = 0; p < n; p++) if (c[p] >= 0) { const v = PLANES[c[p]]; s.nx[p] = v[0]; s.ny[p] = v[1]; s.tone[p] += 0.55 * abs(v[0]) ** 1.5 - 0.4 * v[2] ** 2; }
}
/** 收拾：孤零零的格子去掉；前面的压着后面的，后面挨着的那格暗；头发一绺一绺分面、画缝；外面描一圈 */
export function finish(s, B, yaw, { tilt = TILT, ink = true, fix = {} } = {}) {
  const { w, h } = s, n = w * h, isHair = (p) => s.id[p] >= 79 && s.id[p] < 110;
  for (let k = 0; k < 2; k++) { const m = s.mat.slice(); pair(s, (p, q) => { const near = q.filter((v) => m[v]); if (near.length <= 1 && !(isHair(p) && near[0] === p - w)) s.mat[p] = 0; }); }
  // 鞋底收平：最底下一行只剩一两格的去掉，不然鞋头是尖的
  { const shoe = (p) => s.mat[p] && (s.id[p] === 13 || s.id[p] === 14 || s.id[p] === 23 || s.id[p] === 24), row = (p) => { const g = floor(s.id[p] / 10), mine = (q) => shoe(q) && floor(s.id[q] / 10) === g; let a = p, b = p; while (mine(a - 1)) a--; while (mine(b + 1)) b++; return [a, b]; };
    for (let p = n - w - 1; p > w; p--) { if (!shoe(p) || s.mat[p + w] || !shoe(p - w)) continue; const [a, b] = row(p), [c, d] = row(p - w); if (b - a > 1 || d - c < b - a + 2) continue; let bare = true; for (let q = a; q <= b; q++) if (s.mat[q + w]) bare = false; if (bare) for (let q = a; q <= b; q++) s.mat[q] = 0; } }
  { const out = new Uint8Array(n), run = [0]; out[0] = 1; for (let k = 0; k < run.length; k++) { const p = run[k], x = p % w; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && !out[q] && !s.mat[q]) { out[q] = 1; run.push(q); } }
    for (let k = 0; k < 2; k++) pair2(s, (p, q) => { const v = q.filter((j) => hairy(s, j)); if (!((v.length >= 3 && !v.some((j) => s.id[j] >= 106)) || (!out[p] && v.length))) return; const j = v[0]; s.mat[p] = S.HAIR; s.tone[p] = max(1.4, s.tone[j]); s.nx[p] = s.nx[j]; s.ny[p] = s.ny[j]; s.z[p] = s.z[j] - 0.5; s.way[p] = s.way[j]; s.id[p] = s.id[j]; }); }
  if (B.look[0] * cos(yaw) - B.look[2] * sin(yaw) < -0.3) for (let k = 0; k < 6; k++) for (let p = w; p < n - w; p++) if (s.id[p] === 70) { const q = [p - 1, p + 1, p - w, p + w].find((v) => isHair(v)); if (q === undefined) continue; s.mat[p] = S.HAIR; s.tone[p] = max(1.2, s.tone[q]); s.nx[p] = s.nx[q]; s.ny[p] = s.ny[q]; s.z[p] = s.z[q]; s.way[p] = s.way[q]; s.id[p] = s.id[q]; }
  for (let k = 0; k < 2; k++) { const a = s.nx.slice(), b = s.ny.slice(); pair(s, (p) => { const m = s.mat[p]; if (m !== S.COAT && m !== S.DARK) return; let x = a[p] * 2, y = b[p] * 2, c = 2; for (const d of NEAR(w)) { const q = p + d; if (s.mat[q] !== m || abs(s.z[q] - s.z[p]) > 1.8 || floor(s.id[q] / 10) !== floor(s.id[p] / 10)) continue; x += a[q]; y += b[q]; c++; } s.nx[p] = x / c; s.ny[p] = y / c; }); }
  planes(s, (p) => s.mat[p] === S.COAT || s.mat[p] === S.DARK);
  // 头发：一绺分两三截，一截一个朝向，亮和暗的分界就顺着绺走
  { const sum = new Map(), key = (p) => s.id[p] * 8 + floor(s.way[p] * 2.7 + (s.id[p] & 1) * 0.45); for (let p = 0; p < n; p++) if (isHair(p) && s.mat[p]) { const k = key(p), v = sum.get(k) || [0, 0, 0]; v[0] += s.nx[p]; v[1] += s.ny[p]; v[2]++; sum.set(k, v); } for (let p = 0; p < n; p++) if (isHair(p) && s.mat[p]) { const v = sum.get(key(p)); s.nx[p] = s.nx[p] * 0.25 + (v[0] / v[2]) * 0.75; s.ny[p] = max(-0.3, s.ny[p] * 0.25 + (v[1] / v[2]) * 0.75); } }
  { const seen = new Uint8Array(n), key = (p) => s.id[p] * 8 + floor(s.way[p] * 2.7 + (s.id[p] & 1) * 0.45); for (let p = 0; p < n; p++) { if (seen[p] || !isHair(p) || !s.mat[p]) continue; const run = [p], K = key(p); seen[p] = 1; for (let k = 0; k < run.length; k++) for (const d of [1, -1, w, -w]) { const q = run[k] + d; if (!seen[q] && s.mat[q] && isHair(q) && key(q) === K) { seen[q] = 1; run.push(q); } } if (run.length > 4) continue; let c = 0, x = 0, y = 0; for (const r of run) for (const d of NEAR(w)) { const q = r + d; if (s.mat[q] && isHair(q) && key(q) !== K) { c++; x += s.nx[q]; y += s.ny[q]; } } if (c > 2) for (const r of run) { s.nx[r] = x / c; s.ny[r] = y / c; } } }
  const line = [], add0 = new Float32Array(n), id = s.id.slice(), z = s.z.slice(), m0 = s.mat.slice();
  pair(s, (p, q) => {
    for (const k of q) { if (!m0[k] || id[k] === id[p]) continue; const dz = z[k] - z[p], A = id[p], K = id[k], a = floor(A / 10), b = floor(K / 10);
      if (A >= 79 && K >= 79) { if (dz > 1.1) add0[p] = max(add0[p], 1.2); }
      else if (a <= 2 && b <= 2 && a !== b) { if (dz > 0) { add0[p] = max(add0[p], 3); if (m0[p] === S.HAIR && m0[k] === S.HAIR) line.push(p); } }      // 两条腿中间一道暗的，两只鞋中间一道深蓝的
      else if (dz > 1.5 && A !== 70) add0[p] = max(add0[p], A >= 79 ? 0.5 : 1.2);
      else if (A >= 31 && A <= 36 && K >= 31 && K <= 36) { if ((A + 3 === K || A === K + 3) ? A < K : k === p + 1 && (A === 31 || A === 32)) add0[p] = max(add0[p], 0.8); } }
  });
  for (let p = 0; p < n; p++) s.tone[p] += add0[p]; for (const p of line) { s.mat[p] = S.INK; s.tone[p] = 1.2; }
  strands(s, B, yaw, tilt, isHair); tidy(s, isHair);
  for (const g of B.tags) { const [F, U, L, nf, nl] = g.at, sn = sin(yaw), cs = cos(yaw), f = F * cs - L * sn, face = nf * cs - nl * sn; if (face < 0.2) continue; const [tw, th] = g.back ? (face > 0.9 ? [4, 2] : [3, 2]) : face > 0.5 ? [2, 1] : [1, 2], x0 = round(F * sn + L * cs + s.cx - tw / 2), y0 = round(s.cy - (U * cos(tilt) - f * sin(tilt)) - th / 2); for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const p = (y0 + j) * w + x0 + i; if (s.mat[p] === S.COAT && s.id[p] > 30 && s.id[p] < 37) { s.mat[p] = S.TAG; s.tone[p] = 0.1; s.id[p] = 40; } } }
  if (ink) { const m = s.mat.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; if (m[p]) continue; const q = [p - 1, p + 1, p - w, p + w].find((k) => m[k]); if (q !== undefined) { s.mat[p] = S.INK; s.tone[p] = 1.2; s.nx[p] = s.nx[q]; s.ny[p] = s.ny[q]; s.z[p] = s.z[q] - 1; s.id[p] = 1; } } }
  eyes(s, B, yaw, tilt);
  s.body = s.mat.slice(); if (B.lamp) lantern(s, B.lamp, yaw, tilt, fix.frame);
  if (B.wisp) wisp(s, B.wisp, yaw, tilt);
  return s;
}
/** 一串格子收成一格宽：去掉重复的和拐角上多出来的那格 */
const thin = (path) => { const out = []; for (const c of path) { const l = out[out.length - 1]; if (!l || l[0] !== c[0] || l[1] !== c[1]) out.push(c); } for (let i = 1; i < out.length - 1; i++) { const [a, b, c] = [out[i - 1], out[i], out[i + 1]]; if ((a[0] === b[0] || a[1] === b[1]) && (c[0] === b[0] || c[1] === b[1]) && a[0] !== c[0] && a[1] !== c[1]) { out.splice(i, 1); i--; } } return out; };
/** 绺和绺之间的缝：一格宽，下面深，往旋那头淡掉 */
function strands(s, B, yaw, tilt, isHair) {
  const sn = sin(yaw), cs = cos(yaw), st = sin(tilt), ct = cos(tilt), locks = B.parts.filter((q) => q.hair), O = B.at(0, 0, 0);
  for (const g of B.gaps) {
    const path = []; g.pts.forEach((v, k) => {
      let r = 10.5, P = null; for (; r > 4; r -= 0.25) { P = B.at(v[0] * r, v[1] * r, v[2] * r); let d = 9; for (const q of locks) { const e = q.d(P); if (e < d) d = e; } if (d < 0.1) break; }
      const [F, U, L] = P, f = F * cs - L * sn, x = floor(F * sn + L * cs + s.cx), y = floor(s.cy - (U * ct - f * st)), z = U * st + f * ct, p = y * s.w + x; if (r > 4 && isHair(p) && z > s.z[p] - 1.2) path.push([x, y, k / 15]);
    });
    if (path.length < 4) continue; const line = thin(path); if (line.length < 3) continue;
    for (const [x, y, t] of line) { const p = y * s.w + x; if (isHair(p)) s.tone[p] = max(s.tone[p], (g.part ? 2.7 : 2.45) - t * 0.75); }
  }
}
/** 头发里零碎的暗点和亮点并进旁边：一块暗的不到三格就不要，一块亮的让暗的围住、不到三格也不要。留下的都是看得出走向的缝和影子 */
function tidy(s, isHair) {
  const { w, h } = s, n = w * h, dark = (p) => s.tone[p] > 1.95; for (const kind of [true, false]) { const seen = new Uint8Array(n); for (let p = w; p < n - w; p++) { if (seen[p] || !isHair(p) || !s.mat[p] || dark(p) !== kind) continue;
    const run = [p], rim = []; seen[p] = 1; for (let k = 0; k < run.length; k++) for (const d of NEAR(w)) { const q = run[k] + d; if (!isHair(q) || !s.mat[q]) continue; if (dark(q) !== kind) { if (abs(d) === 1 || abs(d) === w) rim.push(q); continue; } if (!seen[q] && (kind || abs(d) === 1 || abs(d) === w)) { seen[q] = 1; run.push(q); } }
    if (run.length > 2 || rim.length < 2) continue; const t = rim.reduce((v, q) => v + s.tone[q], 0) / rim.length; for (const q of run) s.tone[q] = t; } }
}
const hairy = (s, p) => s.id[p] >= 79 && s.id[p] < 110 && s.mat[p] === S.HAIR;
/** 眼睛：两道两格宽、一格高的深色横线，贴着刘海下面。斜着看时脸少转一点，两只都看得见；远的那只窄一格 */
function eyes(s, B, yaw, tilt) {
  const sn = sin(yaw), cs = cos(yaw), st = sin(tilt), ct = cos(tilt), side = B.look[0] * sn + B.look[2] * cs, front = B.look[0] * cs - B.look[2] * sn; if (front < -0.3) return;
  const ease = front > 0.3 && abs(side) > 0.3 ? 0.2 * Math.sign(side) : 0, spots = [1, -1].map((k) => { const [F, U, L] = B.eye(k, -ease), f = F * cs - L * sn; return { x: F * sn + L * cs, y: U * ct - f * st, z: f }; });
  const under = (Y) => {      // 刘海垂到眼睛上头一格：再往上露出来的额头补成头发，只有分开的那条缝多露一格；露着的都在刘海的影子里
    const v = B.gaps.find((g) => g.part).pts[0], [F, U, L] = B.at(v[0] * 7, v[1] * 7, v[2] * 7), px = F * sn + L * cs + s.cx, split = F * cs - L * sn > 1, tips = B.tips.filter(([a, , b]) => a * cs - b * sn > 0).map(([a, , b]) => floor(a * sn + b * cs + s.cx)); for (let j = Y - 1; j > 0; j--) for (let x = 1; x < s.w - 1; x++) { const p = j * s.w + x; if (s.id[p] !== 70) continue; if ((j === Y - 1 && !tips.includes(x)) || (j === Y - 2 && split && abs(x + 0.5 - px) < 1.1)) { s.tone[p] = 1; s.nx[p] = 0; s.ny[p] = 0.95; continue; }
      let q = p; while (s.id[q] === 70 && q > s.w) q -= s.w; if (!hairy(s, q)) q = [p - 1, p + 1, p - 2, p + 2].find((k) => hairy(s, k)); if (q === undefined) { s.tone[p] = 1; s.nx[p] = 0; s.ny[p] = 0.95; continue; } s.mat[p] = S.HAIR; s.id[p] = s.id[q]; s.way[p] = s.way[q]; s.tone[p] = max(0.7, s.tone[q]); s.nx[p] = s.nx[q]; s.ny[p] = s.ny[q]; }
  };
  const far = abs(side) > 0.3 ? spots.reduce((p, q) => (p.x * side > q.x * side ? p : q)) : null, cells = []; let row = 0, n = 0;
  for (const e of spots) { if (e.z < 0.4) continue; const X = round(e.x + s.cx - 0.5); row += e.y; n++; for (const dx of !far ? (e.x > 0 ? [0, 1] : [-1, 0]) : e === far && front > 0.3 ? [0] : side > 0 ? [-1, 0] : [0, 1]) cells.push(X + dx); }
  if (n && abs(front) <= 0.3) { const Y0 = round(s.cy - row / n - 0.5), way = Math.sign(side); const skinIn = (j) => { const xs = []; for (let x = 1; x < s.w - 1; x++) if (s.id[j * s.w + x] === 70) xs.push(x); return xs; }, js = [Y0 - 1, Y0, Y0 + 1, Y0 + 2], at = js.find((j) => skinIn(j).length >= 3) ?? js.find((j) => skinIn(j).length === 2); for (const j of at === undefined ? [] : [at]) { const xs = skinIn(j); under(j); const f = way > 0 ? max(...xs) : min(...xs); for (const x of xs.length > 2 ? [f - way, f - 2 * way] : [f - way]) { const p = j * s.w + x; s.mat[p] = S.INK; s.tone[p] = 1; s.id[p] = 71; } break; } return; }
  if (!n) return; const Y = round(s.cy - row / n - 0.5); let best = 0, most = 0; for (let d = -1; d < 3; d++) { const k = cells.filter((x) => s.id[(Y + d) * s.w + x] === 70).length; if (k > most) { most = k; best = d; } }
  if (far && front > 0.3) {      // 斜着：远的那只离脸边一格，近的那只再隔两格
    const way = Math.sign(side); let e = round(far.x + s.cx - 0.5); const skin = (x) => s.id[(Y + best) * s.w + x] === 70; while (!skin(e) && abs(e - s.cx) < 12) e -= way; while (skin(e + way)) e += way; if (skin(e) && skin(e - way) && skin(e - 4 * way)) { cells.length = 0; cells.push(e - way, e - 4 * way, e - 5 * way); }
  }
  under(Y + best); for (const x of cells) { const p = (Y + best) * s.w + x; if (s.id[p] === 70) { s.mat[p] = S.INK; s.tone[p] = 1; s.id[p] = 71; } }
}
/** 呆毛：一格宽的一根弯线，自己不描边。三个样子轮着来：弯着、压低一点、被吹平。[往顺风那边几格, 往上几格] */
const WISP = [[[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 4], [5, 3]], [[0, 1], [1, 2], [2, 3], [3, 3], [4, 3], [5, 2]], [[0, 1], [1, 2], [2, 2], [3, 3], [4, 3], [5, 3]]];
function wisp(s, g, yaw, tilt) {
  const sn = sin(yaw), cs = cos(yaw), [F, U, L] = g.root, x0 = round(F * sn + L * cs + s.cx - 0.5), wind = g.wind[0] * sn + g.wind[1] * cs, a = wind > 0.2 ? 1 : -1; let y0 = round(s.cy - (U * cos(tilt) - (F * cs - L * sn) * sin(tilt)) - 0.5); while (y0 > 6 && hairy(s, y0 * s.w + x0)) y0--; y0++;
  const line = WISP[abs(wind) > 0.8 ? 1 + (g.beat & 1) : [0, 1, 2, 1][g.beat]]; line.forEach(([x, y], i) => { const p = (y0 - y) * s.w + x0 + a * x; if (s.mat[p] && s.mat[p] !== S.INK) return; s.mat[p] = S.HAIR; s.tone[p] = i > line.length - 3 ? 0.9 : 0.1; s.nx[p] = 0; s.ny[p] = 0; s.z[p] = 40; s.id[p] = 120; });
}
/** 手里那盏灯。圆的，从哪边看都一样，所以一格一格画死 */
const LAMP = ['..i..', '.i.i.', 'iiiii', 'dtttd', 'iyYyi', 'iyYyi', 'iyyyi', 'dtttd', '.iii.'];
function lantern(s, hand, yaw, tilt, whole) {
  const sn = sin(yaw), cs = cos(yaw), f = hand[0] * cs - hand[2] * sn, X = round(hand[0] * sn + hand[2] * cs + s.cx - 0.5), Y = round(s.cy - (hand[1] * cos(tilt) - f * sin(tilt)) + 0.6), z = hand[1] * sin(tilt) + f * cos(tilt);
  LAMP.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.') return; const p = (Y + j) * s.w + X + i - 2; if (s.mat[p] && s.mat[p] !== S.INK && s.z[p] > z + 1.2) return; if (c === 'i' && s.mat[p] && s.mat[p] !== S.INK && j < 2) return; s.mat[p] = c === 'i' ? S.INK : c === 'y' || c === 'Y' ? S.YELLOW : S.IRON; s.tone[p] = c === 'Y' ? -9 : c === 'y' ? 0.2 : c === 'i' ? 1.2 : c === 't' ? 0 : 1.6; s.nx[p] = (i - 2) * 0.35; s.ny[p] = 0.6; s.z[p] = z + 1; s.id[p] = 110; if (whole) s.body[p] = 0; }));
}

// ---------- 一张小图 ----------
export const PHASES = { walk: 12, stand: 4, reach: 2, pull: 12 }, BLOW = [0, 0.6, 0.95];
export const lampAt = (o) => { const a = o.dir * PI / 4, H = mix([3.6, 15.4, 6], bones(o).arms[0].hand, 0.25); return [H[0] * sin(a) + H[2] * cos(a), H[1] - 5, H[0] * cos(a) - H[2] * sin(a)]; };      // 灯在手里晃，照出来的光只跟着晃一点点，身上的亮块才不会一步一跳
const bones = ({ act, i, dir, lamp = true, fix }) => rig({ phase: i / PHASES[act], go: act === 'walk' || act === 'pull' ? 1 : 0, act: act === 'pull' ? 'reach' : act, lamp, yaw: dir * PI / 4, fix });
/** 拍一张。act：stand 站、walk 走、reach 伸手按着布、pull 拽着布往旁边走；i 第几格；dir 朝哪边，0 朝镜头、2 朝右、4 背对、6 朝左；turn 头转几档（一档 22.5 度，正的往他左手边）；lift 抬几档；wind 风往画面哪边吹几档，负的往左。fix：legs 站直的腿、hem 收小的衣角、frame 完整的灯框；传 {} 就是不收拾的样子 */
const FIX = { legs: true, hem: true, frame: true };
export function shot({ act = 'stand', i = 0, dir = 0, turn = 0, lift = 0, wind = 0, lamp = true, fix = FIX, front = true }) {
  const a = dir * PI / 4, k = Math.sign(wind) * BLOW[abs(wind)], R = bones({ act, i, dir, lamp, fix }), o = { hy: turn * PI / 8, hp: lift / 4, bf: k * sin(a), bs: k * cos(a), fix }, B = hair(body(R, o), R, o), face = (dir * 2 + turn + 32) % 16; let s = finish(shoot(B, a), B, a, { fix });
  // 头朝着镜头：头发换成手画的那张（front.js）。先拍一个光头的，再把画好的头盖上去，光怎么碎照着拍出来的头发借
  if (front && facingOf(face) === 0) { const own = s; B.parts = B.parts.filter((q) => !q.hair); s = outline(overlay(finish(shoot(B, a), B, a, { fix, ink: false }), B, a, face, { ref: own, lift })); }
  s.hand = lampAt({ act, i, dir, lamp }); return s;
}
