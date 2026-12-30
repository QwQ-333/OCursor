// 拍一张会做动作的栖迟。身子、脸、头发、衣服、收拾，全是样板那一个（../qichi/，一行不改）；这里只管骨头怎么摆，和上半身往哪边倒。
// 一个姿势写成一张小表（P），轴一律是 [往前, 往上, 往他的左手边]，一格一格算：
//   hip [前, 高, 左右]   胯在哪；站着是 [0, 13.2]。脚的位置和胯的位置都从脚底那个点算，所以胯挪了脚也不会打滑
//   lean / bank    上半身往前倒、往左手边倒几度（以胯为轴；头跟着走，但脸一直是平的）
//   twist          肩膀比胯多转几度
//   L / R          左脚、右脚：{ at: [前, 高, 左右], pitch: 脚跟抬起来几度 }；平踩在地上时 高 = 2.7
//   lamp / free    提灯的左手、空着的右手：{ at, bend? }，相对没倒的那副肩膀，会跟着上半身一起倒；at 后面写 world: true 就是直接写在世界里（从脚底那个点算）
//                  写得再远，胳膊也只伸到 12.7 格就到头（和站着那张一样长，人的胳膊不会变长）；手抬过肩膀，肩膀自己会跟着提起来。肘往哪边弯写在 bend 里，不写就是往后往外
//   rest           灯不拿在左手里的时候在哪：[前, 高, 左右] 放在地上（高 9.6 正好立着），'arm' 挂在左胳膊弯里，'swap' 换到右手
//   head [前, 高, 左右]  头比肩膀多挪一点；turn、lift 头转几档、抬几档
//   air [往后, 往左, 往上]  头发和衣角被风带着走多少
//   phase、go      衣服上的褶和呆毛走到哪一拍
import { cast, elbow, add, sub, mix } from '../cast/mold.js';
import { body } from '../qichi/figure.js'; import { M as S } from '../rooftop/stuff.js';
import { hand, tube } from './limbs.js'; import { seg, SEG } from '../cast/mold.js';
const { sin, cos, hypot, sqrt, max, min, PI, round, abs } = Math, D = PI / 180;
/** 先往前后倒、再往左右倒、再拧腰。返回一个把 [前, 高, 左右] 转过去的函数和转回来的函数 */
export function turner(lean = 0, bank = 0, twist = 0) {
  const a = lean * D, b = bank * D, c = twist * D, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  const go = ([f, u, l]) => { const f1 = f * cc - l * sc, l1 = f * sc + l * cc, u2 = u * cb - l1 * sb, l2 = u * sb + l1 * cb; return [f1 * ca + u2 * sa, u2 * ca - f1 * sa, l2]; };
  const back = ([f, u, l]) => { const f1 = f * ca - u * sa, u2 = f * sa + u * ca, u1 = u2 * cb + l * sb, l1 = l * cb - u2 * sb; return [f1 * cc + l1 * sc, u1, l1 * cc - f1 * sc]; };
  return { go, back };
}
const CHEST = (id) => id >= 30 && id <= 41, COAT = (id) => (id >= 30 && id <= 52) || (id >= 61 && id <= 62);
/** 样板那身衣服，躯干那几块跟着上半身倒；换别的衣服（../cursor/wear.js 里的一套）也走这里 */
const dressed = (suit = null) => Object.assign((B, R, o) => {
  dress(B, R, o, suit); hands(B, R); if (R.size) fit(B, R, o.yaw); R.lampAt = B.lamp || null; if (R.bare) B.lamp = null;
}, { dye: suit?.dye });
/** 手和原来那身的袖子换成 limbs.js 里捏的那一份。手怎么放写在姿势里：lamp、free 后面的 grip（不写就是：提着灯的攥着，空着的松着） */
function hands(B, R) {
  if (R.plain) return; const coat = (k) => B.parts.filter((q) => q.id === k + 1 || q.id === k + 2); B.parts = B.parts.filter((q) => q.id !== 53 && q.id !== 63);
  for (const A of R.arms) { if (R.own) { const k = A.s > 0 ? 50 : 60, gone = coat(k); B.parts = B.parts.filter((q) => !gone.includes(q)); B.parts.push(gone[0]); const T = tube(A, { r: 1.75, end: 1.8 }); A.bare = T.at; B.parts.push({ id: k + 1, box: T.box, d: T.d, look: (p, v) => { v.mat = S.COAT; v.tone = 0.05; if (T.edge(p)) { v.tone = -0.6; v.id = k + 2; } if (T.hole(p)) v.tone = 2; } }); }
    B.parts.push(...hand(A, A.grip ?? (A.s > 0 && R.lamp && !R.rest ? 'fist' : 'rest'), { from: A.bare ?? 0.86 })); }
}
/** 画布刚好装下他：先量每一块在画面上占到哪，头发、呆毛和灯另外留够 */
function fit(B, R, yaw) {
  const sn = sin(yaw), cs = cos(yaw), box = [99, 99, -99, -99], put = ([F, U, L], r, up = r, down = r) => { const x = F * sn + L * cs, y = (F * cs - L * sn) * ST - U * CT; box[0] = min(box[0], x - r); box[1] = min(box[1], y - up); box[2] = max(box[2], x + r); box[3] = max(box[3], y + down); };
  for (const q of B.parts) put(q.box[0], q.box[1]); put(B.C, 14, 20, 12); if (B.lamp) put(B.lamp, 4, 3, 11);
  const x = Math.ceil(-box[0]) + 3, y = Math.ceil(-box[1]) + 3; Object.assign(R.size, { x, y, w: x + Math.ceil(box[2]) + 3, h: y + Math.ceil(box[3]) + 3 });
}
/** 衣摆自己的动静。hem 是 [往前, 往上, 往左, 撑开几成]：腰以上不动，越往下动得越多。身子停了衣摆还在往前荡，蹦起来衣摆往下坠、落地又鼓起来，坐下来就铺开。头发不管，头发照样板 */
function trailing(R) {
  if (!R.hem?.some((v) => v)) return null; const [f, u, l, open = 0] = R.hem, top = R.hip + 6.5, H = 9.5, k = (y) => { const t = max(0, min(1, (top - y) / H)); return t * t * (1.6 - 0.6 * t); };
  return { more: hypot(f, u, l) + 6 * max(0, open), fine: 0.94 / (1 + max(0, open) * 0.6), back: (p) => { const w = k(p[1] - u * k(p[1])), g = 1 + open * w; return [(p[0] - f * w) / g, p[1] - u * w, (p[2] - l * w) / g]; } };
}
/** 坐着的时候，前面那片布搭在大腿上，不然上半身就是一个方块直直地杵在地上 */
const SHORT = (R) => R.legs.every((g) => g.knee[1] > R.hip - 1);
function skirt(F, R) {
  for (const g of R.legs) { const k = g.s > 0 ? 31 : 32, a = add(g.top, [0.4, 0.5, 0]), b = mix(g.top, g.knee, 0.62), id = (p) => (SEG.t > 0.72 ? k + 3 : k); F.parts.push({ id: 50, box: [mix(a, b, 0.5), hypot(...sub(a, b)) / 2 + 3], d: (p) => seg(p, a, b, 2.5, 2.35), look: (p, v) => { seg(p, a, b, 2.5, 2.35); v.mat = S.COAT; v.id = id(p); v.tone = p[1] < mix(a, b, SEG.t)[1] - 0.8 ? 0.8 : -0.1; } }); }
}
function dress(B, R, o, suit) {
  if (R.side) aside(B, R.side); if (R.lamp && R.rest) B.lamp = R.rest === 'arm' ? add(R.arms[0].el, [0.4, -0.6, 0.8]) : R.rest === 'swap' ? R.arms[1].hand : R.rest; const F = suit ? { parts: [], tags: [] } : body(R, o), { T, pivot } = R; if (suit) suit(F, R, o); R.own = !suit; const CLOTHES = suit ? () => true : COAT, TORSO = suit ? (id) => (id >= 30 && id <= 49) || id >= 130 : CHEST; if (!T) { B.parts.push(...F.parts.filter((q) => CLOTHES(q.id))); B.tags = F.tags; return; }
  const to = (p) => add(T.go(sub(p, pivot)), pivot), from = (p) => add(T.back(sub(p, pivot)), pivot), G = trailing(R);
  if (R.hem?.[3] > 0.2 && SHORT(R)) skirt(F, R);
  B.parts.push(...F.parts.filter((q) => CLOTHES(q.id)).map((q) => (TORSO(q.id) ? (G ? { ...q, box: [to(q.box[0]), q.box[1] + G.more], d: (p) => max(q.d(G.back(from(p))) * G.fine, 0.2 - p[1]), look: (p, c) => q.look(G.back(from(p)), c) } : { ...q, box: [to(q.box[0]), q.box[1]], d: (p) => q.d(from(p)), look: (p, c) => q.look(from(p), c) }) : q)));
  B.tags = F.tags.map((g) => { const n = T.go([g.at[3], 0, g.at[4]]); return { ...g, at: [...to(g.at.slice(0, 3)), n[0], n[2]] }; });
}
/** 头往旁边挪几格。样板的头只认前后和高低，左右得在这里补：连脸带头发一起平移 */
function aside(B, z) {
  const to = (p) => [p[0], p[1], p[2] + z], from = (p) => [p[0], p[1], p[2] - z], { at, back, dir, eye } = B;
  B.parts = B.parts.map((q) => (q.id === 70 || q.id === 71 ? { ...q, box: [to(q.box[0]), q.box[1]], ball: q.ball && to(q.ball), d: (p) => q.d(from(p)), look: (p, c) => q.look(from(p), c) } : q));
  B.C = to(B.C); B.at = (f, u, l) => to(at(f, u, l)); B.back = (p) => back(from(p)); B.dir = (al, e, r) => to(dir(al, e, r)); B.eye = (k, t) => to(eye(k, t));
}
/** 头在画面上只挪整格：和站着时比，往右几格、往上几格都凑成整数。这样跑起来头是完整的一块在动，脸和头发不会一格一格地闪 */
const REST = [0.7, 34.6, 0], ST = sin(0.54), CT = cos(0.54);
function whole(H, yaw) {
  const sn = sin(yaw), cs = cos(yaw), on = ([F, U, L]) => [F * sn + L * cs, U * CT - (F * cs - L * sn) * ST], [x, y] = on(H), [x0, y0] = on(REST), dx = round(x - x0) - (x - x0), dy = round(y - y0) - (y - y0);
  return [H[0] + dx * sn, H[1] + dy / CT, H[2] + dx * cs];
}
/** 身上一个点在画面上离脚底多远：[往右, 往下, 往镜头]，和 paint 要的灯 [往右, 往前, 往上] 一起给 */
export const flat = ([F, U, L], yaw) => { const x = F * sin(yaw) + L * cos(yaw), f = F * cos(yaw) - L * sin(yaw); return { x, y: f * ST - U * CT, lamp: [x, f, U - 5] }; };
/** 膝盖：大腿小腿各 6 格，往前弯；脚离胯太远就伸直。out 往旁边撇开几格：绕着胯和脚跟那条线倒过去，撇得越开膝盖越低，但总留一点高度，不然正面看不出是盘着腿 */
const knee = (top, end, out = 0) => { const l = 6.05, d = sub(end, top), n = min(2 * l - 0.02, hypot(...d)) || 0.01, m = mix(top, end, 0.5), k = sqrt(max(0, l * l - (n * n) / 4)), h = hypot(d[0], d[1]) || 1, w = clamp(out, -1.12 * k, 1.12 * k), u = out ? sqrt(max(0.3 * k * k, k * k - w * w)) : k; return [m[0] - (d[1] / h) * u, m[1] + (d[0] / h) * u, m[2] + w]; };
/** 人的骨头有多长：胳膊伸直 12.7（站着那张量出来的），腿伸直 12.05。量全部动作用 bones.mjs */
export const ARM = 12.7, LEG = 12.05;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 从 a 往 b 伸，最远只到 l */
const within = (a, b, l) => { const d = sub(b, a), n = hypot(...d); return n <= l ? b : add(a, d.map((v) => (v * l) / n)); };
/** 把一张小表摆到骨头上 */
export function set(P, size) {
  return (R, o) => {
    R.size = size;
    const [fwd = 0, want = 13.2, off = 0] = P.hip ?? [], feet = R.legs.map((g) => { const f = g.s > 0 ? P.L : P.R; if (!f) return null; const [x, y0, z = 0] = f.at, t = (f.pitch ?? 0) * D, y = max(y0, 1.7 + cos(t) + 3.5 * max(0, sin(t))), heel = [x - 0.6 - fwd, y, g.s * 1.75 + z - off]; return { f, t, heel, down: y - cos(t) - 3.5 * sin(t) < 2.3 || y < 3.2 }; });      // 脚跟抬起来的时候脚尖正好点着地，不会戳进地里
    // 踩着地的脚要够得着，所以步子迈得大胯就低
    let hip = want; for (const [i, q] of feet.entries()) if (q?.down) hip = min(hip, q.heel[1] + sqrt(max(1, LEG * LEG - (q.heel[0] + 0.2) ** 2 - (q.heel[2] - R.legs[i].s * 1.9) ** 2)));
    const T = turner(P.lean, P.bank, P.twist), pivot = [0, hip, 0], up = R.chest - R.hip;
    R.a = (P.phase ?? 0) * 2 * PI; R.go = P.go ?? 1; R.hip = hip; R.chest = hip + up + (P.chest ?? 0); R.lean = P.shear ?? 0; R.bob = 0; R.T = T; R.pivot = pivot; R.back = cos(o.yaw) < -0.3; R.off = [fwd, off]; if (P.rise) R.rise = P.rise; R.hem = P.hem ?? null;
    const at = (p) => add(T.go(sub(p, pivot)), pivot), from = (p) => add(T.back(sub(p, pivot)), pivot);
    R.legs.forEach((g, i) => {
      const q = feet[i]; if (!q) return; const { f, t } = q; g.top = [-0.2, hip, g.s * 1.9]; g.heel = within(g.top, q.heel, LEG);
      g.toe = [g.heel[0] + 3.5 * cos(t) - sin(t), g.heel[1] - cos(t) - 3.5 * sin(t), g.heel[2] - g.s * 0.3 + (f.out ?? 0)]; g.up = 0; g.knee = knee(g.top, g.heel, f.knee ?? 0);
    });
    for (const A of R.arms) {
      const h = A.s > 0 ? P.lamp : P.free; A.grip = h?.grip; const rest = [R.lean * 0.7 - 0.2, R.chest + 0.3 + (P.shrug ?? 0), A.s * 3.5]; A.sh = at(rest); if (!h) continue;
      const hand = h.world ? [h.at[0] - fwd, h.at[1], h.at[2] - off] : at([h.at[0], h.at[1] - 13.2 + hip, h.at[2]]), high = soft(-1, 9, from(hand)[1] - rest[1]);
      // 手抬过肩，肩膀跟着往上提、往外送一点
      A.sh = at([rest[0] + (h.push ?? 0), rest[1] + 2.3 * high + (h.lift ?? 0), A.s * (3.5 + 0.7 * high)]); A.hand = within(A.sh, hand, ARM); A.el = h.el ? (h.world ? h.el.slice() : at([h.el[0], h.el[1] - 13.2 + hip, h.el[2]])) : elbow(A.sh, A.hand, 6.36, h.bend ?? mix([-1, -0.5, A.s * 0.35], [0.25, -0.35, A.s], high));
    }
    const H = at([R.lean * 1.1 + 0.7, R.chest + 9, 0]); R.head = whole(add(H, P.head ?? [0, 0, 0]), o.yaw); R.side = R.head[2]; R.head[2] = 0;
    R.rest = Array.isArray(P.rest) ? [P.rest[0] - fwd, P.rest[1], P.rest[2] - off] : P.rest ?? null;
    if (P.air) { o.bf = -P.air[0]; o.bs = P.air[1] ?? 0; }
  };
}
/** 不想要眼睛，就全部图过一遍这个：两个点换成刘海影子里的脸 */
export function blind(s, skin = S.SKIN) { for (let p = 0; p < s.id.length; p++) if (s.id[p] === 71) { s.id[p] = 70; s.mat[p] = skin; s.tone[p] = 1; } return s; }
/** 拍一张。P 是姿势（不写就是样板自己的骨头）；o 里还能写 dir（一圈八份，半份也行）、size；bare: true 就不把灯画死在手上（灯自己会晃，见 lantern.js） */
export function take(P, { eyes = true, dark = false, bare = false, wear = null, bones = null, ...o } = {}) {
  const size = {}, pose = P && set(P, size), s = cast({ act: 'stand', i: 0, turn: P?.turn ?? 0, lift: round(P?.lift ?? 0), wind: 0, size, mane: 'own', lamp: P?.lamp !== null, ...o, ...(wear?.coif && { coif: wear.coif, mane: o.mane === 'none' ? 'none' : null }), pose: (R, q) => { if (bones) Object.assign(R, bones); R.bare = bare; R.off = [0, 0]; pose?.(R, q); }, wear: dressed(wear), after: (out, B, R, yaw) => {
    // 图是对着胯拍的，这里把对准的那个点挪回脚底下：胯往后坐，脚还踩在原来的地方
    const [f, l] = R.off, dx = -round(f * sin(yaw) + l * cos(yaw)), dy = -round((f * cos(yaw) - l * sin(yaw)) * ST), to = (q) => ({ x: q.x - dx, y: q.y - dy, lamp: q.lamp }); out.cx += dx; out.cy += dy; out.hands = R.arms.map((A) => to(flat(A.hand, yaw))); out.glow = R.lampAt && to(flat(R.lampAt, yaw)); out.stands = Array.isArray(R.rest); if (R.lampAt) out.lampZ = R.lampAt[1] * ST + (R.lampAt[0] * cos(yaw) - R.lampAt[2] * sin(yaw)) * CT;
  } });
  // 布压着布的那道缝：样板是深色大衣，用黑的正好；浅衣服上就成了一颗一颗的黑点，换成旁边那块布自己最深的颜色
  if (wear) { const w = s.w, at = []; for (let p = w; p < s.mat.length - w; p++) if (s.mat[p] === S.INK && s.body[p] && s.id[p] !== 71 && s.id[p] < 100) { const near = [p - w, p - 1, p + 1, p + w].filter((q) => s.mat[q] && s.mat[q] !== S.INK && s.body[q] && s.mat[q] !== S.SKIN && s.mat[q] !== S.HAIR), q = near.find((q) => s.id[q] === s.id[p]) ?? near[0]; if (q !== undefined) at.push([p, s.mat[q]]); } for (const [p, m] of at) { s.mat[p] = m; s.tone[p] = 3.4; } }
  if (wear?.face) wear.face(s);
  if (dark) for (let p = 0; p < s.id.length; p++) if (s.id[p] === 110 && s.mat[p] === S.YELLOW) { s.mat[p] = S.IRON; s.tone[p] = 0.6; }      // 灯灭着
  return eyes ? s : blind(s);
}
