// 底模：每个人都从样板那个身子上长出来。骨头、头、脸、头发、手、腿、镜头、收拾，全用 ../qichi/figure.js 的，一行不改；这里只管换衣服和摆手。
import { rig, body, hair, shoot, finish, lampAt } from '../qichi/figure.js';
import { rim } from '../qichi/shots.js';
import { M as S } from './light.js'; import { closeUp } from './near.js'; import { overlay, facingOf, HEADS } from './mane.js';
const { sin, cos, hypot, sqrt, max, min, abs, PI, floor, round, sign } = Math;
export const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]);
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 圆头柱：离表面多远；SEG.t 是走到几成 */
export const SEG = { t: 0 };
export const seg = (p, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h; const x = px - bx * h, y = py - by * h, z = pz - bz * h; SEG.t = h; return sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * h); };
/** 胳膊肘在哪：上下两截一样长，往后弯 */
export const elbow = (sh, hand, l = 5.9, out = [-1, -0.3, 0]) => { const d = sub(hand, sh), n = min(2 * l - 0.05, hypot(...d)), m = mix(sh, hand, 0.5), k = sqrt(max(0, l * l - n * n / 4)), u = d.map((v) => v / (hypot(...d) || 1)), q = out.map((v, i) => v - u[i] * (out[0] * u[0] + out[1] * u[1] + out[2] * u[2])), r = hypot(...q) || 1; return m.map((v, i) => v + (q[i] / r) * k); };

const PHASE = { walk: 12, stand: 4 }, BLOW = [0, 0.6, 0.95, 1.3];
const CLOTHES = (id) => (id >= 30 && id <= 52) || (id >= 61 && id <= 62);
/** 近景：还是同一个身子，镜头推近。把捏好的整个人放大 k 倍再拍，一格还是一格 */
function blowUp(B, k) {
  const up = (p) => p.map((v) => v / k), big = (p) => p.map((v) => v * k), { at, back, dir, eye } = B;
  B.parts = B.parts.map((q) => ({ ...q, box: [big(q.box[0]), q.box[1] * k], ball: q.ball && big(q.ball), d: (p) => q.d(up(p)) * k, look: (p, o) => q.look(up(p), o) }));
  B.C = big(B.C); B.at = (f, u, l) => big(at(f / k, u / k, l / k)); B.back = (p) => big(back(up(p))); B.dir = (al, e, r) => big(dir(al, e, r / k)); B.eye = (s, t) => big(eye(s, t)); B.tips = B.tips?.map(big);
  B.tags = B.tags.map((g) => ({ ...g, at: [...big(g.at.slice(0, 3)), ...g.at.slice(3)] })); if (B.wisp) B.wisp.root = big(B.wisp.root); if (B.lamp) B.lamp = big(B.lamp);
}
/** 头发往上飘：离头越远的那截抬得越多，根一格不动，所以还是那几簇 */
function lifted(B, k) {
  const w = (p) => { const q = B.back(p), h = hypot(q[0] < 0 ? q[0] : q[0] * 0.55, q[2]); return k * step(5.6, 9.4, h) * (0.75 + 0.25 * sin(q[2] * 1.3 + q[0])); };
  B.parts = B.parts.map((q) => (q.hair && q.id > 79 ? { ...q, box: [add(q.box[0], [0, k * 0.4, 0]), q.box[1] + k * 0.6], d: (p) => q.d([p[0], p[1] - w(p), p[2]]) * 0.82, look: (p, o) => q.look([p[0], p[1] - w(p), p[2]], o) } : q));
}
/** 拍一张。wear(B, R, o) 往身上穿衣服（不写就是样板那身）；pose(R, o) 摆手摆脚；after(s, B, yaw) 拍完再画的小东西 */
export function cast({ act = 'stand', i = 0, dir = 0, turn = 0, lift = 0, wind = 0, lamp = true, wear = null, pose = null, after = null, size = {}, edge = 'none', near = 1, eyes = 'open', cloth, mane: head = null, coif = hair }) {
  const a = dir * PI / 4, k = sign(wind) * BLOW[abs(wind)], fix = { legs: true, hem: true, frame: true }, R = rig({ phase: i / PHASE[act], go: act === 'walk' ? 1 : 0, act, lamp, yaw: a, fix }), o = { hy: turn * PI / 8, hp: lift / 4, bf: k * sin(a), bs: k * cos(a), fix, yaw: a, dir, i, wind, near, cloth, mane: head };
  if (pose) pose(R, o); const B = body(R, o);
  if (wear) { B.parts = B.parts.filter((q) => !CLOTHES(q.id)); B.tags = []; wear(B, R, o); }
  coif(B, R, o); const face = (dir * 2 + turn + 32) % 16, drawn = head && (head === 'none' || HEADS[facingOf(face)]), own = drawn && head !== 'none' && near === 1 ? finish(shoot(B, a, size), B, a, { fix }) : null; if (drawn) B.parts = B.parts.filter((q) => !q.hair); if (R.rise) lifted(B, R.rise); if (near > 1) blowUp(B, near); const s = finish(shoot(B, a, near > 1 ? { w: 60 * near, h: 64 * near, x: 30 * near, y: 54 * near, ...size } : size), B, a, { fix });
  if (wear?.dye) for (let p = 0; p < s.mat.length; p++) if (s.body[p] && s.mat[p] !== S.INK) { const m = wear.dye[s.id[p]]; if (m) { s.mat[p] = m[0]; s.tone[p] += m[1] || 0; } }
  const out = rim(s, edge); if (wear?.draw) wear.draw(out, B, R, o); if (drawn && head !== 'none') overlay(out, B, a, face, { ref: own, lift });
  out.hand = lampAt({ act, i, dir, lamp }); out.id = s.id; out.z = s.z; if (near > 1) closeUp(out, cast({ act, i, dir, turn, lift, wind, lamp, wear, pose, size: Object.fromEntries(Object.entries(size).map(([q, v]) => [q, v / near])), edge }), near, { eyes }); if (after) after(out, B, R, a); return out;
}
