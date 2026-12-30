// 捏人：把一张角色单子（颜色、头发、耳朵、衣服、零碎）变成一身能穿到骨头上的东西。单子怎么写看 kit/说明-给AI看.md；这里是照着单子干活的那一半。
//   骨头、动作、镜头、打光都和栖迟是同一份，所以单子一换，一百多套动作全跟着换人，不用重做。
//   长度的单位是「格」。位置写成 [往前, 往上, 往他的左手边]。头上的东西从头的正中心算，身上的从胸口或者胯算。
import { M as S, OWN } from './light.js';
import { mix, clamp, add, sub, step, seg, SEG } from '../cast/mold.js'; import { TILT } from '../qichi/figure.js';
import { bell, lap, tail, sheet, sleeves, collar, rod, gale } from './wear.js';
const { sin, cos, hypot, sqrt, max, min, abs, PI, atan2, floor, round } = Math, D = PI / 180, unit = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); };

// ---------- 颜色 ----------
const hex = (h) => { const s = h.replace('#', ''), f = s.length === 3 ? [...s].map((c) => c + c).join('') : s; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
/** 一个颜色配成五档明暗：亮的往暖里走，暗的往蓝紫里走。想自己定，就写五个，从亮到暗，用空格隔开 */
export function shades(v) { const all = v.trim().split(/\s+/).map(hex); if (all.length >= 5) return all.slice(0, 5); const c = all[0], ink = [52, 44, 98]; return [mix(c, [255, 244, 226], 0.1 + 0.26 * (Math.max(...c) / 255) ** 1.5), c, mix(c.map((x) => x * 0.8), ink, 0.12), mix(c.map((x) => x * 0.6), ink, 0.24), mix(c.map((x) => x * 0.42), ink, 0.34)].map((q) => q.map((x) => clamp(round(x), 0, 255))); }

// ---------- 头发 ----------
// 一绺：[朝哪边（度，0 是脸，正的是他的左手边）, 收口多高, 收口离头中心多远, 多宽, 梢朝哪边, 梢多高, 梢多远]
const ring = (list, u, h, w, v, g, turn = 1) => list.map((a, i) => [a, u, h, w, a * turn, v + (i % 2 ? 0.25 : -0.15), g]);
const FRINGE = {
  parted: [[1, 1.2, 6.8, 0.85, 4, -1.0, 7.2], [-25, 2.4, 6.5, 1.3, -37, 1.4, 7.9], [27, 2.6, 6.5, 1.3, 41, 1.5, 7.9], [-54, 0.8, 6.1, 1.2, -63, -0.3, 7.9], [56, 1.0, 6.1, 1.2, 66, -0.1, 7.9]],
  straight: [[0, 1.9, 6.7, 1.3, 0, 0.7, 7.3], [-23, 1.9, 6.6, 1.3, -23, 0.7, 7.3], [23, 1.9, 6.6, 1.3, 23, 0.7, 7.3], [-47, 1.2, 6.3, 1.3, -48, -0.4, 7.3], [47, 1.2, 6.3, 1.3, 48, -0.4, 7.3]],
  blunt: [[0, 3.1, 6.5, 1.35, 0, 2.3, 7.1], [-22, 3.1, 6.4, 1.35, -22, 2.3, 7.1], [22, 3.1, 6.4, 1.35, 22, 2.3, 7.1], [-46, 2, 6.2, 1.3, -48, 0.7, 7.2], [46, 2, 6.2, 1.3, 48, 0.7, 7.2], [-64, 0.6, 6.1, 1.2, -66, -1, 7.3], [64, 0.6, 6.1, 1.2, 66, -1, 7.3]],
  side: [[-36, 2.9, 6.6, 1.2, -44, 1.6, 7.8], [-12, 2.4, 6.7, 1.3, 6, 0.8, 7.6], [14, 2, 6.7, 1.35, 34, 0.1, 7.7], [40, 1.2, 6.3, 1.3, 58, -0.6, 7.8], [-60, 0.8, 6.1, 1.2, -66, -0.4, 7.8]],
  swept: [[-10, 4.4, 5.6, 1.2, -30, 5.2, 7.2], [14, 4.6, 5.6, 1.2, 34, 5.4, 7.2], [-52, 3, 6, 1.2, -66, 2.4, 7.8], [54, 3, 6, 1.2, 68, 2.5, 7.8], [2, 4.8, 5.2, 1, 6, 6.2, 6.6]],
};
const CUT = {
  fluffy: { outer: [[-84, 0.9, 6.5, 1.4, -91, -1.1, 9], [85, 1.3, 6.5, 1.4, 92, -0.6, 9], [-124, 0.9, 6.5, 1.5, -132, -1, 8.9], [123, 0.6, 6.5, 1.5, 131, -1.3, 8.9], [-164, 0.6, 6.5, 1.5, -171, -1.3, 8.8], [161, 0.9, 6.5, 1.5, 168, -0.9, 8.8]], inner: [[-74, -4.2, 5.5, 1, -82, -4.9, 7.7], [75, -4, 5.5, 1, 84, -4.6, 7.7], [-100, -4.7, 6, 1.3, -106, -5, 9.3], [101, -4.8, 6, 1.3, 107, -5.1, 9.3], [-141, -4.8, 5.9, 1.4, -148, -5.1, 9.2], [141, -4.6, 5.9, 1.4, 149, -4.9, 9.3], [180, -4.5, 5.8, 1.4, 183, -4.9, 8.4]], tufts: [[118, 7.9, 3.8], [-70, 7.4, 4.8], [174, 7, 6]] },
  short: { outer: ring([-82, 82, -118, 118, -152, 152, 180], 0.8, 6.4, 1.4, -1.6, 7.3), inner: ring([-98, 98, -136, 136, 176], -3, 5.6, 1.2, -3.9, 6.3), tufts: [[110, 7.4, 3.4], [-80, 7.1, 4]] },
  bob: { outer: ring([-78, 78, -108, 108, -138, 138, -168, 168], 0.2, 6.7, 1.55, -4.2, 7.4), inner: ring([-86, 86, -120, 120, -154, 154, 180], -3.6, 6.2, 1.4, -5.4, 6.4), tufts: [] },
  spiky: { outer: [[-84, 1.6, 6.4, 1.3, -92, 1.4, 10.2], [85, 2, 6.4, 1.3, 94, 2, 10.2], [-122, 1.8, 6.4, 1.4, -128, 1.6, 10.4], [124, 1.4, 6.4, 1.4, 130, 1, 10.4], [-162, 1.6, 6.4, 1.4, -166, 1.2, 10.4], [164, 2, 6.4, 1.4, 170, 1.8, 10.4]], inner: ring([-98, 98, -140, 140, 180], -3.4, 5.6, 1.2, -4.2, 8.4), tufts: [[100, 9.4, 4.6], [-60, 9.2, 5.2], [176, 9, 6.4], [10, 8.8, 2.6]] },
};
CUT.long = { ...CUT.bob, falls: [[-92, -2.4, 6.7, 1.5], [92, -2.4, 6.7, 1.5], [-122, -2.4, 6.8, 1.7], [122, -2.4, 6.8, 1.7], [-154, -2.4, 6.8, 1.7], [154, -2.4, 6.8, 1.7], [180, -2.4, 6.8, 1.7]] };
CUT.curly = { outer: [], inner: [], tufts: [], puffs: [...[-70, 70, -104, 104, -138, 138, 176].map((a) => [a, -1.6, 6.6, 2.4]), ...[-52, 52, -88, 88, -126, 126, -164, 164].map((a) => [a, 1.8, 6.6, 2.4]), ...[-40, 40, -100, 100, 180].map((a) => [a, 5, 4.8, 2.5]), [0, 6.8, 1.4, 2.5]] };
/** 扎起来的头发从哪儿出来：[朝哪边, 多高, 多远] */
const TIED = { pony: [[180, 4.6, 6.6]], twin: [[-104, 3.6, 7], [104, 3.6, 7]], low: [[-128, -3.4, 6.6], [128, -3.4, 6.6]], bun: [[180, 6.4, 5]], buns: [[-112, 6.6, 5.6], [112, 6.6, 5.6]] };
/** 软的一条：从 P 垂下去，风和步子把它往后带。返回一串点 */
function droop(P, out, len, R, { bf, bs }, { stiff = 0.4, lift = 0, n = 5, lag = 0 } = {}) { const pts = [P]; let a = P; for (let i = 1; i < n; i++) { const t = i / (n - 1), s = 1 - stiff * (1 - t), wag = sin(R.a * 2 - 1.2 - t * 2.4 - lag) * (0.35 + R.go * 1.1) * t, d = unit([out[0] * (1 - t) * 0.9 + (bf * 1.1 - R.go * 0.35) * s - out[2] * wag * 0.4, -1 + lift + hypot(bf, bs) * 0.25 * t, out[2] * (1 - t) * 0.9 + bs * 1.1 * s + out[0] * wag * 0.4]); a = add(a, d.map((v) => (v * len) / (n - 1))); a = [a[0], max(1.4, a[1]), a[2]]; pts.push(a); } return pts; }
const chain = (parts, id, pts, r, more, look) => { const c = mix(pts[0], pts[pts.length - 1], 0.5), half = max(...pts.map((q) => hypot(...sub(q, c)))) + max(...r) + 0.4, w = { t: 0 }; parts.push({ id, box: [c, half], ...more, d: (p) => { let b = 99; for (let k = 0; k < pts.length - 1; k++) { const u = r.length > 2 ? r[k] : mix(r[0], r[1], k / (pts.length - 1)), v = r.length > 2 ? r[k + 1] : mix(r[0], r[1], (k + 1) / (pts.length - 1)), d = seg(p, pts[k], pts[k + 1], u, v); if (d < b) { b = d; w.t = (k + SEG.t) / (pts.length - 1); } } return b; }, look: (p, o) => look(p, o, w.t) }); };
function coif(spec, dye, paint) {
  const H = spec.hair, cut = H && H.style !== 'none' ? CUT[H.style ?? 'fluffy'] ?? CUT.fluffy : null, vol = (H?.volume ?? 1) * (/witch|straw|beanie|cap|helmet/.test(spec.hat?.kind) ? 0.93 : 1), long = H?.length ?? 1;
  return (B, R, o) => {
    const { bf = 0, bs = 0 } = o, { parts, C, back, at, dir } = B, on = (al, u, h) => at(h * cos(al * D), u, h * sin(al * D)), wind = { bf, bs }; B.gaps = []; B.tips = []; B.wisp = null; const G0 = [[1, 0.2, 0]];
    if (cut) {
      const W = unit([-0.25, 0.96, 0.05]), over = (al, u, h, t, r) => { const e = unit([h * cos(al * D), u, h * sin(al * D)]), c = clamp(W[0] * e[0] + W[1] * e[1] + W[2] * e[2], -1, 1), th = Math.acos(c), k0 = sin((1 - t) * th) / sin(th), k1 = sin(t * th) / sin(th), q = W.map((v, i) => v * k0 + e[i] * k1), x = [W[1] * e[2] - W[2] * e[1], W[2] * e[0] - W[0] * e[2], W[0] * e[1] - W[1] * e[0]], sw = sin(t * PI) * 0.2; return unit(q.map((v, i) => v + x[i] * sw)).map((v) => v * r); };
      parts.push({ id: 79, hair: 1, box: [C, 8.4], ball: C, d: (p) => { const q = back(p), face = q[0] > 1.6 + abs(q[2]) * 0.1; return max(hypot(q[0] + 0.4, (q[1] - 0.6) * 0.96, q[2]) - 6.1 * (0.5 + vol * 0.5), (face ? 2.8 : q[0] > -1 ? -0.4 : -4.4) - q[1]); }, look: (p, v) => { v.mat = S.HAIR; v.tone = back(p)[1] < -1 ? 1.1 : 0.2; } });
      let id = 80; const wag = sin(R.a * 2 - 1) * 0.4 * R.go, lock = ([al, u, h, w, bl, v, g], { rs, rad, blown, tone }) => { const P = [0.12, 0.42, 0.74].map((t, k) => { const q = over(al, u, h, t, rs[k] * vol); return at(q[0] - 0.25, q[1] + 0.5, q[2]); }), K = on(al, u, h * vol), T = on(bl, v, g * vol); K[0] += bf * blown * 0.35; K[2] += bs * blown * 0.35; T[0] += bf * blown; T[2] += bs * blown; T[1] += wag * blown * 0.6; P.push(K, T);
        chain(parts, id++, P, rad.map((q) => q * w), { hair: 1, ball: C }, (p, q, t) => { q.mat = S.HAIR; q.way = t; q.tone = tone + 1.1 * step(0.5, 0.74, t) * (1 - step(0.8, 0.95, t)); }); return T; };
      const less = (g) => (H.bangsOnly ? [] : g); for (const g of less(cut.inner)) lock(g, { rs: [4.6, 4.9, 5], rad: [0.8, 1, 1, 0.95, 0.45], blown: 0.8, tone: 0.35 }); for (const g of less(cut.outer)) lock(g, { rs: [5.2, 5.6, 5.9], rad: [0.8, 1, 1, 0.85, 0.4], blown: 1, tone: -0.1 });
      const bangs = H.bangs === 'none' ? [] : FRINGE[H.bangs ?? 'parted'] ?? FRINGE.parted; B.tips = bangs.map((g) => lock(g, { rs: [5.2, 5.7, 6], rad: [0.9, 1.05, 1.05, 0.8, 0.35], blown: 0.4, tone: -0.1 })); for (const g of H.locks ?? []) lock(g, { rs: [5.2, 5.6, 5.9], rad: [0.8, 1, 1, 0.85, 0.4], blown: 1, tone: -0.1 });
      for (const [al, u, h] of cut.tufts) { const A = on(al, 5.6, h * 0.45), M = on(al, u - 0.5, h * 0.7), T = add(on(al, u - 0.5, h + 0.6), [bf * 0.8, 0, bs * 0.8]); parts.push({ id: id++, hair: 1, box: [mix(A, T, 0.5), 4.8], ball: C, d: (p) => min(seg(p, A, M, 1.7, 1.3), seg(p, M, T, 1.3, 0.35)), look: (p, v) => { v.mat = S.HAIR; v.tone = -0.1; v.way = 0; } }); }
      for (const [al, u, h, r] of cut.puffs ?? []) { const c = add(on(al, u, h * vol), [bf * 0.4, wag * 0.3, bs * 0.4]); parts.push({ id: id++, hair: 1, box: [c, r + 0.3], ball: C, d: (p) => hypot(...sub(p, c)) - r, look: (p, v) => { v.mat = S.HAIR; v.way = 0; v.tone = p[1] < c[1] - r * 0.35 ? 1.3 : -0.1; } }); }
      for (const [al, u, h, r] of cut.falls ?? []) { const P = on(al, u, h * vol), out = unit([P[0] - C[0], 0, P[2] - C[2]]); chain(parts, id++, droop(P, out.map((v) => v * 0.12), 11 * long, R, wind, { stiff: 0.8, lag: al * 0.01 }), [r, r * 0.95, r * 0.85, r * 0.7, 0.5], { hair: 1 }, (p, v, t) => { v.mat = S.HAIR; v.way = t; v.tone = 0.15 + t * 0.5; }); }
      B.gaps = [[15, 1.4, 7.4, 0.6, 1], ...(H.style === 'curly' ? [] : [[-40, 0.8, 7.4, 0.4], [44, 0.8, 7.4, 0.3], [-106, -0.6, 7.8, 0.4], [106, -0.6, 7.8, 0.34], [-146, -1.2, 7.8, 0.34], [144, -1, 7.8, 0.44], [184, -1.6, 7.8, 0.36]])].map(([al, u, h, len, part]) => ({ part: !!part, pts: Array.from({ length: 16 }, (_, k) => over(al, u, h, 1 - (k / 15) * len, 1)) }));
      for (const [i, [al, u, h]] of (TIED[H.tied] ?? []).entries()) { const P = on(al, u, h), out = unit([P[0] - C[0], 0, P[2] - C[2]]); if (/bun/.test(H.tied)) { const c = on(al, u + 1.4, h + 0.6); parts.push({ id: 100 + i, hair: 1, box: [c, 3.4], ball: c, d: (p) => hypot(...sub(p, c)) - 2.9 * vol, look: (p, v) => { v.mat = S.HAIR; v.way = 0; v.tone = p[1] < c[1] - 1 ? 1.2 : -0.1; } }); } else chain(parts, 100 + i, droop(add(P, out.map((v) => v * 0.8)), out, (H.tied === 'low' ? 9 : 12.5) * long, R, wind, { stiff: 0.45, lift: H.tied === 'low' ? 0 : 0.1, lag: i }), [1.5, 2.1, 2, 1.5, 0.5], { hair: 1 }, (p, v, t) => { v.mat = S.HAIR; v.way = t; v.tone = t > 0.75 ? 0.7 : 0; });
        if (/bun/.test(H.tied) && H.tie) bunTie(parts, 200 + i, C, on(al, u + 1.4, h + 0.6)); else chainTie(parts, 200 + i, P, out); }
      if (H.ahoge) B.wisp = { root: dir(165 * D, 74 * D, 7), wind: [bf, bs], beat: floor((R.a / (2 * PI)) * 4 + 0.01) % 4 };
    } else B.gaps = [{ part: true, pts: Array.from({ length: 16 }, () => [0, 1, 0]) }];
    ears(spec, B, R, o); hat(spec, B, R, o); for (const [i, q] of (spec.parts ?? []).entries()) if ((q.on ?? 'head') === 'head') lump(parts, 210 + (i % 20), q, (p) => at(...p), wind, back);
    // 躺着、往后仰的时候头退到了身子后面，眼睛会被当成「在背面」不画。顺着镜头往前挪回来：画面上的位置一格不变
    const { eye } = B, sn = sin(o.yaw), cs = cos(o.yaw), away = max(0, 0.7 * cs - (B.C[0] * cs - B.C[2] * sn)); if (away) B.eye = (k, t) => { const [f, u, l] = eye(k, t); return [f + cs * away, u + (away * sin(TILT)) / cos(TILT), l - sn * away]; };
  };
}
const chainTie = (parts, id, P, out) => parts.push({ id, box: [add(P, out.map((v) => v * 0.5)), 2.6], d: (p) => hypot(...sub(p, add(P, out.map((v) => v * 0.5)))) - 1.75, look: (p, v) => { v.mat = S.COAT; v.tone = 0; } });

/** 丸子根上那一圈：扁扁的一片，夹在头和丸子中间 */
const bunTie = (parts, id, C, c) => { const x = unit(sub(c, C)), m = add(c, x.map((v) => v * -2.3)); parts.push({ id, box: [m, 3.4], d: (p) => { const q = sub(p, m), a = q[0] * x[0] + q[1] * x[1] + q[2] * x[2], r = sqrt(max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - a * a)); return (hypot(a / 0.85, r / 2.75) - 1) * 0.85; }, look: (p, v) => { v.mat = S.COAT; v.tone = -0.2; } }); };

// ---------- 耳朵、帽子、尾巴、随便什么零碎 ----------
const EARS = { cat: [[0.4, 5.2, 3.6], [0.9, 10, 5.6], 2.5, 0.35], fox: [[0.2, 5, 3.7], [0.6, 12, 6.4], 2.9, 0.3], bunny: [[-0.4, 6, 2.2], [-2.6, 16.5, 3.6], 1.7, 1.2], bear: [[0, 6.4, 4.6], [0, 7.4, 5.4], 2.2, 2.2], elf: [[-0.6, -0.6, 5.6], [-2.4, 1.2, 11], 1.3, 0.3], dog: [[-0.2, 5, 4.8], [-0.8, -1.4, 8.6], 2, 1.6] };
function ears(spec, B, R, { bf = 0, bs = 0 }) { const e = spec.ears, k = e && EARS[e.kind]; if (!k) return; const [a, b, r0, r1] = k, big = e.size ?? 1; for (const s of [1, -1]) { const A = B.at(a[0], a[1], a[2] * s), T = add(B.at(a[0] + (b[0] - a[0]) * big, a[1] + (b[1] - a[1]) * big, (a[2] + (b[2] - a[2]) * big) * s), [bf * 0.5, sin(R.a * 2 + s) * 0.3 * R.go, bs * 0.5]), id = s > 0 ? 230 : 231; B.parts.push({ id, box: [mix(A, T, 0.5), hypot(...sub(A, T)) / 2 + r0 + 0.4], d: (p) => seg(p, A, T, r0 * big, r1), look: (p, v) => { v.mat = S.COAT; const t = SEG.t, q = B.back(p); v.tone = 0; if (e.inner && e.kind !== 'elf' && q[0] > a[0] + 0.7 && t > 0.12 && t < 0.72 && abs(abs(q[2]) - mix(a[2], b[2], t)) < r0 * (1 - t) * 0.62) { v.id = 232; v.tone = 0.3; } } }); } }
function hat(spec, B, R) {
  const h = spec.hat; if (!h) return; const { parts, back, at } = B, ell = (q, c, r) => { const x = (q[0] - c[0]) / r[0], y = (q[1] - c[1]) / r[1], z = (q[2] - c[2]) / r[2], k = hypot(x, y, z); return (k - 1) * min(...r); }, add1 = (id, c, r, d, look) => parts.push({ id, box: [at(...c), r], d: (p) => d(back(p)), look: (p, v) => { v.mat = S.COAT; v.tone = 0; look?.(back(p), v); } });
  if (h.kind === 'witch' || h.kind === 'straw') { const wide = h.kind === 'witch' ? 10.6 : 10, y = 3.9; add1(233, [-0.4, y, 0], 11.4, (q) => ell([q[0], q[1] + (q[0] + 0.4) * 0.12 + abs(q[2]) * 0.06, q[2]], [-0.4, y, 0], [wide, 0.95, wide]), (q, v) => { if (hypot(q[0] + 0.4, q[2]) > wide - 1.3) v.tone = -0.5; }); if (h.kind === 'witch') { const a = [-0.5, y, 0], m = [-1.2, y + 7.4, 0], t = [-4.4, y + 11, 1.4]; add1(234, [-1.4, y + 5, 0], 9.6, (q) => min(seg(q, a, m, 6.9, 2.4), seg(q, m, t, 2.3, 0.5)), (q, v) => { if (q[1] < y + 2.6) { v.id = 235; } }); } else add1(234, [-0.5, y + 2, 0], 7.6, (q) => max(ell(q, [-0.5, y, 0], [6.7, 5, 6.7]), y - q[1]), (q, v) => { if (q[1] < y + 1.9) v.id = 235; }); }
  if (h.kind === 'beret') add1(234, [-1.4, 6.2, 1], 9, (q) => ell([q[0], q[1] + q[2] * 0.22, q[2]], [-1.2, 6.2, 1], [8.2, 3, 8.2]), (q, v) => { if (q[1] + q[2] * 0.22 < 4.6) v.tone = 0.9; });
  if (h.kind === 'cap') { add1(234, [-0.4, 3.4, 0], 8.6, (q) => max(ell(q, [-0.4, 2.4, 0], [7.4, 6.4, 7.3]), 2.6 - q[1]), (q, v) => { if (abs(q[2]) < 0.45) v.tone = 0.7; }); add1(235, [6.6, 3.2, 0], 5.8, (q) => max(ell(q, [5.6, 3.2 - (q[0] - 5.6) * 0.16, 0], [5.4, 0.9, 5]), 3 - q[0])); }
  if (h.kind === 'beanie') { add1(234, [-0.6, 3.6, 0], 9, (q) => max(ell(q, [-0.6, 2.8, 0], [7.4, 7, 7.4]), 2.4 - q[1]), (q, v) => { if (q[1] < 4.6) { v.id = 235; } else if (floor((atan2(q[2], q[0]) * 9) / PI) % 2) v.tone = 0.5; }); if (h.pompom !== false) add1(236, [-1, 10.4, 0], 2.8, (q) => hypot(q[0] + 1, q[1] - 10.2, q[2]) - 2.2); }
  if (h.kind === 'helmet') add1(234, [0, 1, 0], 11, (q) => { const k = ell(q, [-0.2, 0.8, 0], [8.8, 8.8, 8.8]), hole = ell(q, [7, 0, 0], [7.4, 6, 6.8]); return max(k, -hole, -5.6 - q[1]); }, (q, v) => { if (ell(q, [7, 0, 0], [7.4, 6, 6.8]) < 0.9) v.id = 235; });
}
/** 一块零碎：ball 圆的、rod 一根（两头可以不一样粗）、tube 弯的一根。guide 是素描人偶脸上那两道十字线，头朝哪边一眼就看得出 */
function lump(parts, id, q, to, { bf, bs }, back) {
  const look = (p, v) => { v.mat = S.COAT; v.tone = q.tone ?? 0; }, blow = (p, k) => add(p, [bf * k * (q.sway ?? 0), 0, bs * k * (q.sway ?? 0)]);
  if (q.ball) { const r = Array.isArray(q.size) ? q.size : [q.size ?? 2, q.size ?? 2, q.size ?? 2], c = blow(to(q.ball), 1), m = min(...r); parts.push({ id, box: [c, max(...r) + 0.4], d: (p) => { const x = sub(p, c); return (hypot(x[0] / r[0], x[1] / r[1], x[2] / r[2]) - 1) * m; }, look: q.guide ? (p, v) => { look(p, v); const x = back(p); if (x[0] > 0 && (abs(x[2] - q.ball[2] + 0.15) < 0.66 || abs(x[1] - 0.9) < 0.62)) { v.id = 209; v.tone = 0; } } : look }); return; }
  const pts = (q.tube ?? q.rod).map((p, i, l) => blow(to(p), i / (l.length - 1))), r = Array.isArray(q.r) ? q.r : [q.r ?? 1, q.r ?? 1]; chain(parts, id, pts, r, {}, look);
}

// ---------- 衣服 ----------
/** 宽横条：从肩膀往下量，隔一道画一道。band 是一道多宽，不写就是两格一道 */
const band = (q, down) => { const w = q.band ?? 2.3; return down > 0 && floor(down / w) % 2 === 1; };
/** 背带裤：画在上衣外面。腰、胸兜、两条带子；背后的带子交叉，写 strap: 'straight' 就是直的 */
function dungarees(q, R, c, v) {
  const h = c.y - R.hip, l = abs(c.l), top = q.bibTop ?? 8.2, on = (id, t = 0) => { v.id = id; v.tone = t; return true; };
  if (h < 2.2) return on(44, v.tone * 0.5); if (c.f > 0) { if (l < 3 && h < top) return on(44, h > top - 0.9 ? -0.4 : l < 1.5 && h > top - 5 && h < top - 2.2 ? 0.8 : 0); if (abs(l - 2.5) < 0.85) return h < top + 1.2 ? on(45, -0.4) : on(44, -0.1); return false; }
  const x = q.strap === 'straight' ? abs(l - 2.5) : min(abs(c.l - (h - 7.8) * 0.6), abs(c.l + (h - 7.8) * 0.6)); return x < 0.85 ? on(44, 0) : false;
}
/** 围巾搭在胸前的一头：贴着衣服垂下来，跑起来往后掀 */
function hang(B, R, o, q) {
  const { bf = 0, bs = 0 } = o, len = abs(q.hang), s = q.hang < 0 ? -1 : 1, skin = (y) => R.lean * 0.75 * clamp((y - R.hip) / (R.chest + 2.4 - R.hip), 0, 1) + 4.1, P = [R.lean * 0.95 + 3.7, R.chest + 1.8 + (q.high ?? 0), 2.6 * s], pts = droop(P, [0.2, 0, 0.12 * s], len, R, { bf: bf * 0.6, bs: bs * 0.2 }, { stiff: 0.75, n: 4 }).map((a, i) => (i ? [max(a[0], skin(a[1])), a[1], a[2]] : a));
  chain(B.parts, 142, pts, [1.5, 1.45, 1.4, 1.35], {}, (p, v, t) => { v.mat = S.COAT; v.tone = t > 0.94 ? 0.5 : -0.1; if (q.stripe && t > 0.68 && t < 0.86) v.id = 146; });
}
/** 单子上的一件 → 往身上捏的一段话。颜色都写名字，最后一起换 */
const PIECES = {
  coat(q, use) { const wide = q.wide ?? 1, len = q.length ?? 2, shape = q.shape ?? [[2.2, 2.2], [4 * (1 + (wide - 1) * 0.4), 3.5 * (1 + (wide - 1) * 0.4)], [4.5 * wide, 3.9 * wide], [5.2 * wide, 4.6 * wide]];
    use({ 31: q.color, 32: q.color, 33: q.color, 34: q.trim ?? q.color, 35: q.trim ?? q.color, 36: q.trim ?? q.color, 41: q.color, 39: q.button ?? q.trim ?? q.color, 42: q.second ?? q.trim ?? q.color, 38: q.inner ?? q.second ?? q.color, 43: typeof q.skirt === 'string' ? q.skirt : null, 44: q.bib, 45: q.bib && (q.buckle ?? q.bib) });
    return (B, R, o) => { const hem = max(1.6, R.hip - len); bell(B, R, o, { hem, shape, folds: q.folds ?? 4, deep: q.deep ?? 0.05, puff: q.puff ?? 0, flare: q.flare ?? 0.6, lift: q.lift ?? min(4, 1 + len * 0.4), sway: q.sway ?? 1, paint: (c, v) => {
      if (q.belt && abs(c.y - R.hip - 1) < 0.8) { v.id = 42; v.tone = 0; return; } if (q.skirt && c.y < R.hip + 0.6 && c.low > 1.1) { v.id = typeof q.skirt === 'string' ? 43 : 42; v.tone = v.tone * 0.6 + (floor((c.an + PI) / (PI / 6)) % 2 ? 0.5 : -0.1); return; }
      if (q.bib && dungarees(q, R, c, v)) return;
      if (c.u < 0.12) return; if (q.open && c.f > 0 && abs(c.l) < q.open * (0.6 + c.u * 0.5)) { v.id = 38; v.tone = abs(c.l) > q.open * (0.6 + c.u * 0.5) - 0.7 ? 1.2 : 0.2; return; }
      if (q.pattern === 'stripes' && c.low > 1.1 && floor((c.an + PI) / (PI / 7.5)) % 2) { v.id = 42; } if (q.pattern === 'rings' && c.low > 0.6 && (c.y - hem) % 3.5 > 2.3) v.id = 42; if (q.pattern === 'bands' && band(q, R.chest + 2.4 - c.y)) v.id = 42; if (q.pattern === 'checks' && c.low > 1.1 && (floor((c.an + PI) / (PI / 6)) + floor((c.y - hem) / 2.4)) % 2) v.id = 42;
      if (q.button && c.f > 0 && abs(c.l) < 0.62) { const k = (c.y - hem - 2) / 3.2; if (k > 0 && k - floor(k) < 0.4) { v.id = 39; v.tone = -0.2; } else v.tone += 0.8; } } });
      if (len > 5) lap(B, R); if (len > 1 && q.corner !== false) tail(B, R, o, { hem, r: 2.4 * min(1.2, wide), long: 0.75 }); }; },
  sleeves(q, use) { use({ 51: q.color, 61: q.color, 52: q.cuff ?? q.color, 62: q.cuff ?? q.color }); const w = q.wide ?? 1; if (q.pattern) use({ 57: q.second ?? q.cuff, 67: q.second ?? q.cuff });
    return (B, R) => { const n = B.parts.length; sleeves(B, R, { r: 1.85 * w, end: 1.85 * (q.flare ?? w), cuff: q.cuffAt ?? 0.8, ...(q.long !== undefined && q.long < 1 ? { to: q.long } : {}) }); if (!q.pattern) return;
      for (const p of B.parts.slice(n)) { const A = R.arms.find((a) => (a.s > 0 ? 51 : 61) === p.id); if (!A) continue; const { look } = p, up = hypot(...sub(A.el, A.sh)), far = (x, a, b) => { const d = sub(b, a), k = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = clamp((d[0] * (x[0] - a[0]) + d[1] * (x[1] - a[1]) + d[2] * (x[2] - a[2])) / k, 0, 1), y = add(a, d.map((v) => v * t)); return [hypot(...sub(x, y)), t * sqrt(k)]; };
        p.look = (x, v) => { look(x, v); if (v.id !== 51 && v.id !== 61) return; const a = far(x, A.sh, A.el), b = far(x, A.el, A.hand); if (band(q, a[0] < b[0] ? a[1] : up + b[1])) v.id += 6; }; } }; },
  collar(q, use) { use({ 37: q.color, 48: q.color }); return (B, R) => collar(B, R, { high: q.high ?? 1.2, r: q.r ?? 3.8, id: 48, slope: q.slope ?? 0.24 }); },
  hood(q, use) { use({ 46: q.color }); return (B, R) => { const n = [R.lean - 3.4, R.chest + 2.2, 0]; B.parts.push({ id: 46, box: [n, 5.6], d: (p) => { const x = p[0] - n[0], y = p[1] - n[1], l = hypot(x / 2.1, y / 3.1, p[2] / 4.3); return (l - 1) * 2.1; }, look: (p, v) => { v.mat = S.COAT; v.tone = p[1] > n[1] + 1.6 ? 1.6 : 0.1; } }); }; },
  scarf(q, use) { use({ 130: q.color, 140: q.color, 141: q.stripe ?? q.color, 142: q.hang && q.color, 146: q.hang && (q.stripe ?? q.color) }); return (B, R, o) => { if (q.hang) hang(B, R, o, q); const flat = clamp((-(R.T?.go([0, 1, 0])[0] ?? 0) - 0.75) / 0.2, 0, 1), n = [R.lean * 0.95 + 0.3 - flat * 0.6, R.chest + 3.2 + (q.high ?? 0) - flat * 2.6, 0], { blow } = gale(o); /* 躺平的时候围巾往胸口滑一点、压扁一点，不然会立起来挡住脸 */ B.parts.push({ id: 130, box: [n, 8], d: (p) => { const f = p[0] - n[0], u = p[1] - n[1] + f * 0.16, r = hypot(f / (f > 0 ? 3.9 - flat * 1.5 : 3.9), p[2] / 4.3) * 4 - 3.7; return hypot(r, u * 0.72) - 1.6; }, look: (p, v) => { v.mat = S.COAT; v.tone = p[1] - n[1] + (p[0] - n[0]) * 0.16 < -0.5 ? 0.9 : -0.2; } }); if (q.tail !== 0) sheet(B, R, o, { at: [n[0] - 3.8, n[1] + 0.4, 1.5], len: q.tail ?? 10, w0: 1.6, w1: 2.1, gone: max(R.go, blow * 0.45), slope: [-2.3, -0.35], thick: 0.85, id: 140, wave: 1.5, paint: (c, v) => { v.id = c.end > 1.7 && c.end < 3.5 ? 141 : 140; v.tone = c.b < -0.35 ? 1 : c.end <= 1.7 ? 0.5 : -0.2; } }); }; },
  cape(q, use) { use({ 143: q.color, 144: q.lining ?? q.color, 145: q.trim ?? q.color }); return (B, R, o) => { const w = gale(o), len = min(q.length ?? 13, R.chest + 0.4), gone = min(1, w.blow * 0.75 + R.go * 0.45); sheet(B, R, o, { at: [R.lean * 0.6 - 3.2, R.chest + 1.6, 0], len, w0: 3.8, w1: (q.wide ?? 1) * 6.4, gone, slope: [-5, -0.8], thick: 0.7, id: 143, wave: 0.8, paint: (c, v) => { v.id = c.b < -0.3 ? 144 : c.end < 1.2 ? 145 : 143; v.tone = cos(c.a * 1.15 + 0.5) < -0.35 ? 0.9 : 0; } }); }; },
  bag(q, use) { use({ 147: q.color, 148: q.flap ?? q.color }); return (B, R) => { const z = q.size ?? 1, c = [R.lean * 0.7 - 4.6 - z * 1.4, R.chest - 2.6, 0], r = [2.5 * z, 4 * z, 3.7 * z]; B.parts.push({ id: 147, box: [c, 6.6 * z], d: (p) => { const x = sub(p, c); return ((abs(x[0] / r[0]) ** 4 + abs(x[1] / r[1]) ** 4 + abs(x[2] / r[2]) ** 4) ** 0.25 - 1) * min(...r); }, look: (p, v) => { v.mat = S.COAT; v.tone = 0; if (p[1] > c[1] + 0.8 * z) { v.id = 148; v.tone = p[1] < c[1] + 1.8 * z ? 0.8 : -0.2; } } }); }; },
};
/** 一条尾巴，挂在腰后面 */
const TAILS = { cat: [13, [1, 1, 1, 0.9, 0.8]], fox: [12, [1.2, 2.4, 3, 2.6, 0.7]], dog: [8, [1.4, 1.6, 1.5, 1.2, 0.6]], bunny: [1.6, [2.4, 2.4, 2.4, 2.4, 2.4]], devil: [13, [0.8, 0.7, 0.6, 1.5, 0.2]] };

/** 把单子变成一身：返回的东西和 wear.js 里的一套同样用法，另外带着头发（coif）、眼睛（face）和自己的颜色（own） */
export function mold(spec) {
  const names = Object.keys(spec.colors), mat = (n) => { const i = names.indexOf(n); if (i < 0) throw new Error(`颜色「${n}」未在 colors 中定义。已定义的颜色：${names.join('、')}`); return OWN + i; }, own = names.map((n) => shades(spec.colors[n])), dye = {}, use = (m) => { for (const [id, n] of Object.entries(m)) if (n) dye[id] = [mat(n)]; };
  const b = spec.body ?? {}; use({ 70: b.skin ?? 'skin', 53: b.hands ?? b.skin ?? 'skin', 63: b.hands ?? b.skin ?? 'skin', 11: b.pants, 21: b.pants, 12: b.pants, 22: b.pants, 13: b.shoes, 23: b.shoes, 14: b.soles ?? b.shoes, 24: b.soles ?? b.shoes, 15: b.shorts, 25: b.shorts, 16: b.socks, 26: b.socks }); if (b.shorts) use({ 11: b.legs ?? b.skin ?? 'skin', 21: b.legs ?? b.skin ?? 'skin', 12: b.legs ?? b.skin ?? 'skin', 22: b.legs ?? b.skin ?? 'skin' }); dye[70][1] = -0.35;
  if (spec.hair && spec.hair.style !== 'none') { for (let i = 79; i < 110; i++) dye[i] = [mat(spec.hair.color ?? 'hair')]; dye[120] = dye[79]; use({ 200: spec.hair.tie ?? spec.hair.color ?? 'hair', 201: spec.hair.tie ?? spec.hair.color ?? 'hair' }); if (spec.hair.tips) for (const i of [100, 101]) dye[i] = [mat(spec.hair.color ?? 'hair')]; }
  if (spec.ears) use({ 230: spec.ears.color ?? 'hair', 231: spec.ears.color ?? 'hair', 232: spec.ears.inner }); if (spec.hat) use({ 233: spec.hat.color, 234: spec.hat.color, 235: spec.hat.band ?? spec.hat.color, 236: spec.hat.pompom || spec.hat.color });
  const cloth = (spec.clothes ?? []).map((q) => { const f = PIECES[q.wear]; if (!f) throw new Error(`clothes 中的类型「${q.wear}」不存在。可用的类型：${Object.keys(PIECES).join('、')}`); return f(q, use); }), bits = (spec.parts ?? []).filter((q) => (q.on ?? 'head') !== 'head'); (spec.parts ?? []).forEach((q, i) => { if ((q.on ?? 'head') === 'head') use({ [210 + (i % 20)]: q.color, ...(q.guide && { 209: q.guide }) }); });
  const limb = { armL: [0, 'sh', 'el', 54], armR: [1, 'sh', 'el', 64], foreL: [0, 'el', 'hand', 55], foreR: [1, 'el', 'hand', 65], handL: [0, 'hand', 'hand', 56], handR: [1, 'hand', 'hand', 66], thighL: [0, 'top', 'knee', 17], thighR: [1, 'top', 'knee', 27], shinL: [0, 'knee', 'heel', 18], shinR: [1, 'knee', 'heel', 28], footL: [0, 'heel', 'toe', 19], footR: [1, 'heel', 'toe', 29] }; bits.forEach((q, i) => use({ [limb[q.on] ? limb[q.on][3] : 150 + i]: q.color }));
  if (spec.tail) { use({ 126: spec.tail.color ?? 'hair', 127: spec.tail.tip ?? spec.tail.color ?? 'hair' }); }
  const suit = (B, R, o) => {
    for (const f of cloth) f(B, R, o); const { bf = 0, bs = 0 } = o, wind = { bf, bs };
    if (b.shorts) for (const g of R.legs) { const k = g.s > 0 ? 15 : 25; rod(B, k, g.top, mix(g.top, g.knee, 1), 2.15, 2.2, (p, v) => { v.mat = S.DARK; v.tone = SEG.t > 0.86 ? 0.8 : -0.1; }); } if (b.socks) for (const g of R.legs) { const k = g.s > 0 ? 16 : 26; rod(B, k, mix(g.knee, g.heel, 0.4), g.heel, 1.8, 1.95, (p, v) => { v.mat = S.DARK; v.tone = 0; }); }
    bits.forEach((q, i) => { const l = limb[q.on]; if (l) { const [n, a, z, id] = l, list = n < 0 ? [] : q.on.startsWith('arm') || q.on.startsWith('fore') || q.on.startsWith('hand') ? R.arms : R.legs, L = list[n], A = L[a], Z = L[z], ax = a === z ? [0, 0, 0] : sub(Z, A); lump(B.parts, id, q, (p) => add(add(A, ax.map((v) => v * (q.along ?? 0.5))), p), wind); } else { const base = q.on === 'hips' ? [0, R.hip, 0] : [R.lean * 0.7, R.chest, 0]; lump(B.parts, 150 + i, q, (p) => add(base, p), wind); } });
    if (spec.tail && TAILS[spec.tail.kind]) { const [len, r] = TAILS[spec.tail.kind], z = spec.tail.size ?? 1, P = [R.lean * 0.1 - 2.6, R.hip + 0.6, 0], up = spec.tail.kind === 'fox' ? 0.62 : 0.5; chain(B.parts, 126, tailway(P, len * z, R, wind, up), r.map((v) => v * z), {}, (p, v, t) => { v.mat = S.COAT; v.tone = 0; if (t > 0.68) v.id = 127; }); }
  };
  const l = spec.lamp; return Object.assign(suit, { dye, own, spec, skin: mat(b.skin ?? 'skin'), coif: coif(spec), face: face(spec, mat), lamp: l === 'none' ? 'none' : l ? { frame: l.frame && mat(l.frame), glass: l.glass && mat(l.glass) } : null });
}
/** 尾巴翘着的那条弯：往后、往上，梢左右摆 */
const tailway = (P, len, R, { bf, bs }, up) => { const pts = [P]; let a = P; for (let i = 1; i < 5; i++) { const t = i / 4, w = sin(R.a - t * 2) * (0.5 + 0.4 * R.go) * t, d = unit([-1 + t * 0.5 + bf * 0.4, -0.5 + t * (1.5 + up), w + bs * 0.5]); a = add(a, d.map((v) => (v * len) / 4)); a = [a[0], max(1.6, a[1]), a[2]]; pts.push(a); } return pts; };
/** 脸：拍完以后，把两道眼睛换成单子上写的样子。line 两格宽一道，dot 一点，tall 竖着两格，big 两格见方带一点亮，none 没有；blush 是眼睛底下那一点红 */
function face(spec, mat) {
  const e = spec.eyes ?? { style: 'line' }, wears = spec.glasses; return (s) => {
    const cells = []; for (let p = 0; p < s.id.length; p++) if (s.id[p] === 71) cells.push(p); if (!cells.length) return s; const w = s.w, m = e.color ? mat(e.color) : S.INK, skin = (p) => s.id[p] === 70 || s.id[p] === 71, clear = (p) => { s.id[p] = 70; s.mat[p] = s.body[p] = mat((spec.body ?? {}).skin ?? 'skin'); s.tone[p] = 0.4; }, set = (p, c = m, t = 0) => { if (!skin(p) && !(s.id[p] >= 79 && s.id[p] < 110)) return; s.id[p] = 71; s.mat[p] = s.body[p] = c; s.tone[p] = t; s.nx[p] = 0; s.ny[p] = 0.3; };
    const eyes = [], seen = []; if (e.style === 'none' && !wears) { cells.forEach(clear); return s; } for (const p of cells) { const q = eyes.find((l) => l[l.length - 1] === p - 1); if (q) q.push(p); else eyes.push([p]); }
    for (const l of eyes) { const mid = ((l[0] + l[l.length - 1]) / 2) % w, inn = mid < s.cx ? l[l.length - 1] : l[0], outw = mid < s.cx ? l[0] : l[l.length - 1]; if (e.style === 'line' || !e.style) { l.forEach((p) => set(p)); seen.push([l[0] % w, l[l.length - 1] % w, (l[0] / w) | 0, 1]); } else { l.forEach(clear); const p = l.length > 1 ? outw : inn; seen.push(e.style === 'big' ? [l[0] % w, l[l.length - 1] % w, (l[0] / w) | 0, 2] : [p % w, p % w, (p / w) | 0, e.style === 'tall' ? 2 : 1]); if (e.style === 'dot') set(p); if (e.style === 'tall') { set(p); set(p + w); } if (e.style === 'big') { for (const q of l) { set(q); set(q + w); } if (l.length > 1) { const k = l[0]; if (s.id[k] === 71 && e.shine) set(k, mat(e.shine), -0.6); } } }
      if (spec.blush) { const step = mid < s.cx ? -1 : 1, q = outw + w * (e.style === 'line' || e.style === 'dot' || !e.style ? 1 : 2) + (s.id[outw + step + w * 2] === 70 ? step : 0); if (s.id[q] === 70) { s.mat[q] = s.body[q] = mat(spec.blush); s.tone[q] = 0; } } }
    if (wears) rims(s, seen, wears, mat); return s; };
}
/** 眼镜：按格画在脸上（记成 72，不记成眼睛的 71，不然眨眼的时候镜框会跟着闪）。两只眼睛各套一圈，中间一道鼻梁；转过去就合用一道边；侧面只剩前面一道和往耳朵去的一条腿 */
function rims(s, seen, g, mat) {
  if (!seen.length) return; const w = s.w, m = mat(g.color), lens = g.lens && mat(g.lens), square = g.kind === 'square', arm = (id) => (id >= 50 && id < 70) || (id >= 150 && id < 200), eye = new Set(seen.flatMap(([a, b, y, h]) => { const c = []; for (let x = a; x <= b; x++) for (let i = 0; i < h; i++) c.push((y + i) * w + x); return c; }));
  const put = (x, y, c, t) => { const p = y * w + x; if (x < 0 || x >= w || !s.mat[p] || arm(s.id[p]) || eye.has(p)) return; s.id[p] = 72; s.mat[p] = s.body[p] = c; s.tone[p] = t; s.nx[p] = 0; s.ny[p] = 0.3; }, F = (x, y) => put(x, y, m, 1.4), G = (x, y) => lens && put(x, y, lens, -0.4);
  const head = []; for (let p = 0; p < s.id.length; p++) if (s.mat[p] && s.id[p] >= 70 && s.id[p] < 110) head.push(p % w); const mid = head.reduce((a, b) => a + b, 0) / head.length, [L, R] = seen.length > 1 ? [...seen].sort((a, b) => a[0] - b[0]) : [seen[0]];
  /** 一圈：x0 到 x1 是边，中间是镜片 */
  const ring = (x0, x1, y, h) => { for (let x = x0 + 1; x < x1; x++) { F(x, y - 1); F(x, y + h); for (let i = 0; i < h; i++) G(x, y + i); } for (let i = 0; i < h; i++) { F(x0, y + i); F(x1, y + i); } if (square) for (const x of [x0, x1]) { F(x, y - 1); F(x, y + h); } };
  if (!R) { const d = L[0] + 0.5 > mid ? 1 : -1, f = d > 0 ? L[1] : L[0]; for (let i = 0; i < L[3]; i++) F(f + d, L[2] + i); for (let k = 1; k <= 3; k++) F((d > 0 ? L[0] : L[1]) - d * k, L[2]); return; }
  const y = min(L[2], R[2]), h = max(L[3], R[3]), gap = R[0] - L[1], turn = (L[0] + R[1]) / 2 - mid, wide = L[1] > L[0] ? 0 : 1;
  if (gap > 3) { ring(L[0] - 1 - wide, L[1] + 1, y, h); ring(R[0] - 1, R[1] + 1 + wide, y, h); for (let x = L[1] + 2; x < R[0] - 1; x++) F(x, y); }
  else if (turn > 0) { ring(L[0] - 1 - wide, L[1] + 1, y, h); ring(L[1] + 1, R[1] + 1, y, h); } else { ring(R[0] - 1, R[1] + 1 + wide, y, h); ring(L[0] - 1, R[0] - 1, y, h); }
}

