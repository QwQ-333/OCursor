// 会动的：孩子、鸟、纸折的鸟。圆头柱搭的糙 3D，从斜上方拍成小图；用到哪个姿势才拍哪一张，拍过就存着。
import { rod, joint, lerp } from '../form-light/clay.js';
import { hash } from './form.js';
import { M as S } from './stuff.js';

const kept = new Map();
/** 拍一张。field([前, 上, 左], hit)；yaw：0 脸对镜头，1.57 朝右；tilt：镜头往下看多少；ball：这种料子的明暗照一个圆来 */
function shoot(field, { w, h, x: cx, y: cy, reach = 20, ball = null }, yaw, tilt, ink = true) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), st = Math.sin(tilt), ct = Math.cos(tilt), n = w * h, hit = { m: 0, t: 0 }, tmp = { m: 0, t: 0 }, P = [0, 0, 0];
  const s = { w, h, cx, cy, mat: new Uint8Array(n), tone: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), z: new Float32Array(n).fill(-99), key: 0 };
  const at = (x, y, z, o) => { const f = z * ct - y * st; P[0] = x * sn + f * cs; P[1] = y * ct + z * st; P[2] = x * cs - f * sn; return field(P, o); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i - cx + 0.5, y = cy - j - 0.5; let z = reach;
    for (let k = 0; k < 40 && z > -reach; k++) {
      const d = at(x, y, z, hit);
      if (d < 0.14) {
        const p = j * w + i, e = 0.3, gx = at(x + e, y, z, tmp) - at(x - e, y, z, tmp), gu = at(x, y + e, z, tmp) - at(x, y - e, z, tmp), gc = at(x, y, z + e, tmp) - at(x, y, z - e, tmp), l = Math.hypot(gx, gu, gc) || 1;
        let a = gx / l, b = (gc * ct - gu * st) / l; if (ball && hit.m === ball.m) { at(x, y, z, tmp); const f = P[0] - ball.at[0], u = P[1] - ball.at[1], v = P[2] - ball.at[2], r = Math.hypot(f, u, v) || 1; a = a * 0.25 + ((f * sn + v * cs) / r) * 0.75; b = b * 0.25 + ((f * cs - v * sn) / r) * 0.75; }
        s.mat[p] = hit.m; s.tone[p] = hit.t; s.nx[p] = a; s.ny[p] = b; s.z[p] = z; break;
      }
      z -= Math.max(0.25, d * 0.88);
    }
  }
  return finish(s, ink);
}
/** 收拾一下：孤零零的一格去掉，前面压着后面的地方压暗，外面描一圈 */
function finish(s, ink) {
  const { w, h } = s;
  const m0 = s.mat.slice(), at4 = (p) => [p - 1, p + 1, p - w, p + w];
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const p = j * w + i; if (!m0[p]) continue; const near = at4(p);
    if (near.every((q) => !m0[q])) { s.mat[p] = 0; continue; }
    if (near.some((q) => m0[q] && s.z[q] - s.z[p] > 1.7)) s.tone[p] += 1.3;      // 前面的压着后面的，后面挨着的那格压暗
  }
  if (ink) { const m1 = s.mat.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; if (m1[p]) continue; const q = at4(p).find((k) => m1[k]); if (q !== undefined) { s.mat[p] = S.INK; s.tone[p] = 1.2; s.nx[p] = s.nx[q]; s.ny[p] = s.ny[q]; s.z[p] = s.z[q] - 1; } } }
  return s;
}

/**
 * 一堆两头圆的棍子拍一张。先看每根在画面上盖得到哪，一格只算盖得到它的那几根，比一根根全算快好几倍。
 * 一根：{ a, b, ra, rb, mat, tone }；cut(p) 削掉一块，paint(p)、tone(p) 按位置换料子和明暗，sdf(p) 不是棍子的形状自己算
 */
/** side：从正侧面看的画（剖开的楼），ny 记的是朝上还是朝下，上是负的；不写就是朝前还是朝后 */
export function snap(parts, { w, h, x: cx, y: cy, ball = null }, yaw, tilt, ink = true, side = false) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), st = Math.sin(tilt), ct = Math.cos(tilt), n = w * h, P = [0, 0, 0], see = ([F, U, L]) => { const f = F * cs - L * sn; return [F * sn + L * cs, U * ct - f * st, U * st + f * ct]; };
  const s = { w, h, cx, cy, mat: new Uint8Array(n), tone: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), z: new Float32Array(n).fill(-99), key: 0 };
  const flat = parts.map((q) => { const a = see(q.a), b = see(q.b), m = Math.max(q.ra, q.rb) + 0.6, dx = b[0] - a[0], dy = b[1] - a[1]; return { q, x: a[0], y: a[1], dx, dy, l: dx * dx + dy * dy || 1, m2: m * m, x0: Math.min(a[0], b[0]) - m, x1: Math.max(a[0], b[0]) + m, y0: Math.min(a[1], b[1]) - m, y1: Math.max(a[1], b[1]) + m, z0: Math.min(a[2], b[2]) - m, z1: Math.max(a[2], b[2]) + m }; });
  const put = (x, y, z) => { const f = z * ct - y * st; P[0] = x * sn + f * cs; P[1] = y * ct + z * st; P[2] = x * cs - f * sn; }, one = (q) => { let d = q.sdf ? q.sdf(P) : rod(P, q.a, q.b, q.ra, q.rb); if (q.cut) d = Math.max(d, q.cut(P)); return d; };
  const list = []; let who = null; const far = (x, y, z) => { put(x, y, z); let best = 99; for (const q of list) { const d = one(q); if (d < best) { best = d; who = q; } } return best; };
  for (let j = 0; j < h; j++) {
    const y = cy - j - 0.5, row = flat.filter((f) => y > f.y0 && y < f.y1); if (!row.length) continue;
    for (let i = 0; i < w; i++) {
      const x = i - cx + 0.5; list.length = 0; let z = -99, end = 99; for (const f of row) { if (x < f.x0 || x > f.x1) continue; let t = ((x - f.x) * f.dx + (y - f.y) * f.dy) / f.l; t = t < 0 ? 0 : t > 1 ? 1 : t; if ((x - f.x - f.dx * t) ** 2 + (y - f.y - f.dy * t) ** 2 > f.m2) continue; list.push(f.q); if (f.z1 > z) z = f.z1; if (f.z0 < end) end = f.z0; }
      if (!list.length) continue;
      for (let k = 0; k < 48 && z > end; k++) {
        const d = far(x, y, z);
        if (d < 0.14) {
          const p = j * w + i, q = who, e = 0.3; s.mat[p] = q.paint ? q.paint(P) : q.mat; s.tone[p] = typeof q.tone === 'function' ? q.tone(P) : q.tone || 0; s.z[p] = z;
          const gx = far(x + e, y, z) - far(x - e, y, z), gu = far(x, y + e, z) - far(x, y - e, z), gc = far(x, y, z + e) - far(x, y, z - e), l = Math.hypot(gx, gu, gc) || 1;
          let a = gx / l, b = (gc * ct - gu * st) / l; if (ball && s.mat[p] === ball.m) { put(x, y, z); const f = P[0] - ball.at[0], u = P[1] - ball.at[1], v = P[2] - ball.at[2], m = Math.hypot(f, u, v) || 1; a = a * 0.25 + ((f * sn + v * cs) / m) * 0.75; b = b * 0.25 + ((f * cs - v * sn) / m) * 0.75; }
          if (side) { const m = ball && s.mat[p] === ball.m ? Math.hypot(P[0] - ball.at[0], P[1] - ball.at[1], P[2] - ball.at[2]) || 1 : 0; b = m ? -0.25 * gu / l - 0.75 * (P[1] - ball.at[1]) / m : -gu / l; } s.nx[p] = a; s.ny[p] = b; break;
        }
        z -= Math.max(0.25, d * 0.88);
      }
    }
  }
  return finish(s, ink);
}

// ---------- 孩子 ----------
export const STRIDE = 26;      // 走完两步前进几格
const TILT = 0.42;
/** 举着一小块玻璃的那只手在哪：[左右, 多高, 前后]，跟着朝向转 */
const PALM = [1.6, 31.2, 10.4];
export const palm = (yaw, side = 1) => { const a = dir8(yaw) * Math.PI / 4, l = PALM[2] * side; return [PALM[0] * Math.sin(a) + l * Math.cos(a), PALM[1], PALM[0] * Math.cos(a) - l * Math.sin(a)]; };      // side：1 左手，-1 右手
/** act：walk 走或站，hold 左手举着一小样东西，reach 换右手举，wave 右手举过头顶招手，push 两手往前推，sit 坐在地上仰着头，bird 背着手学鸟走路，fold 低着头两只手在身前折纸，shade 两只手伸在身前比一只鸟；shadow 是只用来投影子的那一份，手上换成画好的四张鸟，布上才认得出 */
function kidRig(phase, go, act, low = 0, lamp = false) {
  const a = phase * 2 * Math.PI, ape = act === 'bird', shade = act === 'shade', cast = act === 'shadow', fold = act === 'fold', push = act === 'push', L = ape ? 2.6 : STRIDE / 4, mix = (x, y) => x + (y - x) * go;
  const breath = (1 - go) * Math.sin(a) * 0.3, bob = go * (ape ? 0.5 : 0.75) * Math.cos(a * 2 + 0.6), hip = 10.4 + bob * 0.7, lean = ape ? 2.6 : push ? 3.2 : go * 1.5, peck = ape ? Math.max(0, Math.sin(a * 2)) * 1.8 * go : 0;
  const legs = [0, 0.5].map((o, i) => { const u = (phase + o) % 1, s = i ? -1.9 : 1.9, f = mix(i ? -0.5 : 0.6, u < 0.5 ? L - u * 4 * L : -L + (1 - Math.cos((u - 0.5) * 2 * Math.PI)) * L), up = u >= 0.5 ? go * Math.sin((u - 0.5) * 2 * Math.PI) * (ape ? 3.4 : 3) : 0, top = [0, hip, s], ankle = [f, 1.6 + up, s]; return { top, ankle, toe: [f + 2.2, 1.1 + up * 0.75, s * 1.1], knee: joint(top, ankle, 4.8) }; });
  const arms = [1, -1].map((s) => { const sw = Math.sin(a + (s > 0 ? Math.PI : 0)) * 4.4 * go * -1; const sh = [lean * 0.8, 18.2 + bob + breath, s * 3.6]; const hand = push ? [9.4 + Math.sin(a * 2) * 0.4, 17.4 + bob, s * 3.2] : fold ? [8.4 + Math.sin(a + s) * 1.3, 18.6 + Math.max(0, Math.sin(a * 2 + s)) * 1.7, s * (2.7 + Math.sin(a) * 0.9)] : shade || cast ? [cast ? 22 : 9.6, (cast ? 21 : 17.6) + bob, s * 0.9] : ape ? [-4.2, 12.6 + bob, s * 0.9] : [lean * 0.4 + sw, 10.8 + bob + Math.abs(sw) * 0.22, s * 4.9]; return { sh, hand, el: push ? [5, 14.6 + bob, s * 4.6] : fold ? [4.2, 15, s * 5] : shade || cast ? [cast ? 11 : 5.2, 13.6 + bob, s * 2.8] : ape ? [-2.4, 15.4, s * 5] : lerp(sh, hand, 0.5).map((v, i) => v + (i === 0 ? -0.9 : i === 2 ? s * 0.5 : 0)) }; });
  if (act === 'hold') { arms.reverse(); arms[1].hand = [1.4, 28.2 + bob, 9.4]; arms[1].el = [0.6, 22.8 + bob, 8]; arms[1].sh[2] = 3.9; }      // 举东西的是左手，灯换到右手
  if (act === 'reach') { arms[1].hand = [1.4, 28.2 + bob, -9.4]; arms[1].el = [0.6, 22.8 + bob, -8]; arms[1].sh[2] = -3.9; }
  if (act === 'wave') { const w = Math.sin(a * 2); arms[1].hand = [1.2, 34 + breath - Math.abs(w) * 1.2, -9.6 - w * 3.6]; arms[1].el = [0.6, 25 + breath, -8.8 - w * 0.8]; arms[1].sh[2] = -3.9; }      // 招手：右手举过头顶
  if (low) {      // 坐下来：一条腿伸着一条腿支着，手撑在身后，仰头看上面。low 是坐下去几成
    const sit = (a, b) => lerp(a, b, low), h = 10.4 - 7 * low;
    legs.forEach((g, i) => { const s = i ? -1.9 : 1.9; g.top = [0, h, s]; g.ankle = sit([i ? -0.5 : 0.6, 1.6, s], [i ? 9.1 : 6.3, 1.7, s * (i ? 1.5 : 1.25)]); g.toe = [g.ankle[0] + 1.2, g.ankle[1] + 0.4 + low * 1.3, g.ankle[2] * 1.1]; g.knee = joint(g.top, g.ankle, 4.8); });
    arms.forEach((g, i) => { const s = i ? -1 : 1; g.sh = [-1.6 * low, 18.2 - 7.2 * low + breath, s * 3.6]; g.hand = sit([0, 10.8, s * 4.9], [-6.2, 1.9, s * 5]); g.el = sit(lerp(g.sh, g.hand, 0.5), [-4.6, 6.4 + breath * 0.6, s * 5.3]); if (lamp && !i) { g.hand = sit([0, 10.8, s * 4.9], [-0.6, 7.2, s * 6.2]); g.el = sit(lerp(g.sh, g.hand, 0.5), [-2.6, 8.2, s * 6]); } });      // 提着灯坐下：灯搁在身边，手还扶着
    return { legs, arms, hip: h, lean: -1.4 * low, bob: -7.2 * low, chest: 18 - 7.2 * low + breath, head: [0.4 - 1.9 * low, 25.4 - 7.3 * low + breath, 0], a, go, up: 0.55 * low };
  }
  return { legs, arms, hip, lean, bob, chest: 18 + bob + breath, head: [lean * 1.15 + 0.4 + peck + (fold ? 1.8 : 0), 25.4 + bob * 1.1 + breath - (ape || fold ? 0.8 : 0), 0], a, go, wings: shade && [1, -1].map((s) => { const u = Math.sin(a); return [[10.4, 18.6 + bob, 0], [10.6 + s * 2.6, 20 + bob + u * 0.8, 0], [10.6 + s * 4.6, 20 + bob + u * 2.6, 0]]; }), cast };
}
const SPIKES = Array.from({ length: 17 }, (_, i) => { const a = i * 2.399, u = 0.16 + (i / 17) * 0.98, r = Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)); return [Math.cos(a) * r, 1 - u * 1.05, Math.sin(a) * r, 0.75 + hash(i, 3, 4) * 0.5]; });
/** 这一刻身上的每一根。hy、hp：头往左转、往上抬多少；bf、bs：头发和衣角被吹（甩）向前、向左多少，-1 到 1 */
function kidParts(R, lamp, { hy = 0, hp = 0, bf = 0, bs = 0 } = {}) {
  const out = [], add = (a, b, ra, rb, mat, tone = 0, more) => out.push({ a, b, ra, rb, mat, tone, ...more }), blown = Math.hypot(bf, bs);
  for (const L of R.legs) { add(L.top, L.knee, 1.75, 1.45, S.DARK); add(L.knee, L.ankle, 1.45, 1.2, S.DARK); add(L.ankle, L.toe, 1.5, 1.15, S.DARK, 0.8); }
  // 外套：肩窄下摆稍宽，下摆切平；拉链那条深一点；胸前背后一块橙色
  const hem = R.hip - 1.4, tag = (p) => (Math.abs(p[2] - 1.5) < 1.1 && p[0] > 1.4 && Math.abs(p[1] - 16.6 - R.bob) < 1) || (Math.abs(p[2]) < 1.3 && p[0] < -1.4 && Math.abs(p[1] - 15.4 - R.bob) < 1.4);
  add([R.lean * 0.8, R.chest - 0.4, 0], [0, hem + 2.6, 0], 3.5, 4.3, S.COAT, (p) => (p[0] > 2 && Math.abs(p[2]) < 0.6 ? 1.1 : 0), { cut: (p) => hem - p[1], paint: (p) => (tag(p) ? S.TAG : S.COAT) });
  add([R.lean + 0.3, R.chest + 1.9, 0], [R.lean + 0.7, R.chest + 3, 0], 3.7, 3.6, S.COAT, -0.6);      // 立着的领子，遮住下半张脸
  const mid = -2.4 + bs * 1.2; add([-3.4 + R.lean * 0.2, hem + 2.5, -1.6], [-7.6 - R.go * 1.8 + bf * 2.4, Math.max(1.4, hem - 2.6 + R.go * 1.6 + Math.sin(R.a * 2) * 0.8 + blown * 1.7), -3.2 + Math.sin(R.a + 1) * 0.8 + bs * 3], 1.7, 1, S.COAT, 0.4, { cut: (p) => Math.abs(p[2] - mid - (p[0] + 3.4) * -0.18 * bs) - 1.7 });
  for (const A of R.arms) { const k = R.cast ? 0.62 : 1; add(A.sh, A.el, 1.75, 1.5 * k, S.COAT, 0.1); add(A.el, A.hand, 1.5 * k, 1.3 * k, S.COAT, 0.1); add(A.hand, [A.hand[0] + 0.3, A.hand[1] - 0.9, A.hand[2]], 1.15, 1.15, S.SKIN); }
  if (R.wings) for (const [a, b, c] of R.wings) { add(a, b, 1.3, 1.1, S.SKIN); add(b, c, 1.1, 0.5, S.SKIN, 0.5); }
  // 头以上绕着脖子转：先抬，再往左右转
  const [hx, hy0] = R.head, up = (R.up || 0) + hp, cu = Math.cos(up), su = Math.sin(up), cy = Math.cos(hy), sy = Math.sin(hy), H = (f, u, l) => { const F = f * cu - u * su, U = u * cu + f * su; return [hx + F * cy - l * sy, hy0 + U, F * sy + l * cy]; };
  const back = (p) => { const f = p[0] - hx, F = f * cy + p[2] * sy, u = p[1] - hy0; return [F * cu + u * su, u * cu - F * su, p[2] * cy - f * sy]; };
  add(H(0.5, -0.6, 0), H(0.9, 0.4, 0), 4.9, 4.9, S.SKIN, (p) => (back(p)[1] < -1.6 ? 0.8 : 0));
  // 头发：一个圆，再往外翘出十来撮；前面留出脸
  const face = (q) => q[0] > 1.1 + Math.abs(q[2]) * 0.12 && q[1] < 1.8 + (Math.abs((q[2] + 20.6) % 3 - 1.5) < 0.75 ? -1.4 : 0); add(H(-0.7, 1.1, 0), H(-0.1, 1.7, 0), 6.1, 6.1, S.HAIR, 0, { cut: (p) => (face(back(p)) ? 99 : -99) });
  const sway = Math.sin(R.a * 2 - 1) * 0.5 * R.go; SPIKES.filter((q) => !(q[0] > 0.25 && q[1] < 0.42)).forEach(([f, u, l, k], i) => { const d = 6.1 + k * 1.5, a = H(f * 3.4 - 0.6, 1.3 + u * 3.4, l * 3.6), b = H(f * d - 0.9 - R.go * 0.7, 0.5 + u * (d - 0.9) - (1 - Math.max(0, u)) * 2.5 + sway, l * d); b[0] += bf * 1.7; b[2] += bs * 1.7; b[1] += blown * (0.5 - u) * 0.9; add(a, b, 2.6, 0.8, S.HAIR, (i % 3) * 0.3 - 0.2); });
  if (lamp) {
    const g = R.arms[0].hand, [x, y, z] = [g[0] + 0.6, g[1] - 4.4, g[2] + 0.4], round = (p) => Math.hypot(p[0] - x, p[2] - z); add(g, [x, y + 2.6, z], 0.45, 0.45, S.DARK);
    add([x, y - 1.2, z], [x, y + 1.2, z], 2.6, 2.6, S.YELLOW, -9, { sdf: (p) => Math.max(round(p) - 1.7, Math.abs(p[1] - y) - 1.7) }); add([x, y - 2, z], [x, y + 2, z], 3, 3, S.DARK, 0, { sdf: (p) => Math.max(round(p) - 2.1, Math.abs(Math.abs(p[1] - y) - 2.2) - 0.55) });
  }
  return out;
}
const dir8 = (yaw) => ((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8;
/** 两只手比的鸟，翅膀从上到下四张。大拇指是头，张开的手指是羽毛 */
const HANDS = [`
##......................##
###....................###
####..................####
.####................####.
.######.....##......#####.
..######...####....#####..
...######..######.######..
....######.####..######...
.....#################....
.......#############......
.........########.........
..........#####...........
...........###............`, `
..........................
..........................
###....................###
#####................#####
.######.....##......#####.
..#######..####...######..
...########.###########...
.....#################....
.......##############.....
.........#########........
...........#####..........
............###...........
..........................`, `
..........................
..........................
............##............
...........####...........
....####...######.####....
..######################..
##########.####.##########
#####..############..#####
###......#########.....###
...........#####..........
............###...........
..........................
..........................`, `
............##............
...........####...........
...........######.........
.....####...###..####.....
...####################...
..######################..
.########.######.#########
.#####.....####.....######
.####......###.......#####
.##.##...............##.##
.##..#...............#..##
..#.....................#.
..........................`].map((s) => s.trim().split('\n'));
function puppet(s, i, yaw) {
  const k = Math.sin(yaw); if (Math.abs(k) < 0.6) return; const art = HANDS[[0, 0, 1, 2, 3, 3, 2, 1][i]];
  art.forEach((row, j) => [...row].forEach((c, u) => { const x = s.cx + Math.round(k * 24.5) + (k > 0 ? u - 13 : 12 - u), y = s.cy - 32 + j; if (c === '#' && x >= 0 && x < s.w) s.mat[y * s.w + x] = S.SKIN; }));
}
const notch = (v, n, top) => Math.max(-top, Math.min(top, Math.round(v * n)));
/** yaw：朝哪边，0 朝镜头，1.57 朝右。hy、hp：头比身子多转多少、抬多少；bf、bs：头发和衣角往前、往左甩多少 */
export function kid({ phase = 0, go = 0, act = 'walk', lamp = false, low = 0, hy = 0, hp = 0, bf = 0, bs = 0 }, yaw) {
  const n = go > 0 ? 12 : 8, i = Math.floor(phase * n) % n, d = dir8(yaw), a = d * Math.PI / 4, g = go > 0.5 ? 1 : go > 0 ? 0.5 : 0, l = Math.round(low * 3), cast = act === 'shadow', side = notch(hy, 8 / Math.PI, 3), lift = notch(hp, 4, 2), f2 = notch(bf, 2, 2), s2 = notch(bs, 2, 2), key = `kid ${act} ${i} ${g} ${lamp ? 1 : 0} ${d} ${l} ${side} ${lift} ${f2} ${s2}`;
  if (!kept.has(key)) {
    const R = kidRig(i / n, g, act, l / 3, lamp), s = snap(kidParts(R, lamp, { hy: side * Math.PI / 8, hp: lift / 4, bf: f2 / 2, bs: s2 / 2 }), { w: cast ? 80 : 52, h: 50, x: cast ? 40 : 26, y: 42, ball: { m: S.HAIR, at: [R.head[0], R.head[1] + 0.6, 0] } }, a, cast ? 0 : TILT), h = R.arms[0].hand;
    if (cast) puppet(s, i, a); s.key = key; s.hand = [h[0] * Math.sin(a) + h[2] * Math.cos(a), h[1] - 4.4, h[0] * Math.cos(a) - h[2] * Math.sin(a)]; kept.set(key, s); if (kept.size > 1500) kept.delete(kept.keys().next().value);
  }
  return kept.get(key);
}

// ---------- 走得很急的鸟：后脑勺有一小撮白 ----------
function birdField(ph, go, fly, look) {
  const a = ph * 2 * Math.PI, bob = go * Math.sin(a * 2) * 0.7, nod = go * Math.sin(a * 2 + 1) * 1.4, up = fly * 0, head = [4 + nod, 9.4 + bob + up, 0], flap = Math.sin(a) * 1;
  const legs = [0, 0.5].map((o, i) => { const u = (ph + o) % 1, s = i ? -0.9 : 0.9, f = go * (u < 0.5 ? 2.4 - u * 9.6 : -2.4 + (u - 0.5) * 9.6), l = u >= 0.5 ? go * Math.sin((u - 0.5) * 6.283) * 1.6 : 0; return fly ? [[-1, 5, s], [-4, 4.2, s]] : [[0, 5 + bob, s], [f, 0.4 + l, s]]; });
  return (p, hit) => {
    let best = 99; const take = (d, m, t = 0) => { if (d < best) { best = d; hit.m = m; hit.t = t; } };
    take(rod(p, [-2.6, 6 + bob, 0], [1.4, 6.6 + bob, 0], 1.9, 2.4), S.FEATHER, p[1] > 7 + bob ? 1.6 : -0.6); take(rod(p, [-3, 6.2 + bob, 0], [-7.4, 6.8 + bob - go * 0.4, 0], 0.9, 0.5), S.DARK);
    take(rod(p, [1.6, 7.2 + bob, 0], head, 1.5, 1.7), S.DARK); take(rod(p, [head[0] - 1.6, head[1] + 0.4, 0], [head[0] - 2.4, head[1] + 0.2, 0], 0.9, 0.5), S.HAIR); take(rod(p, [head[0] + 1.4, head[1] - 0.2, look], [head[0] + 3.6, head[1] - 0.5, look * 2], 0.55, 0.3), S.TAG);
    if (fly) for (const s of [1, -1]) take(Math.max(rod(p, [0, 7, s * 1.5], [-1.4, 7 + flap * 5, s * 8.6], 1.5, 0.8), Math.abs(p[1] - 7 - flap * 5 * Math.min(1, (Math.abs(p[2]) - 1.5) / 7)) - 0.7), S.FEATHER, 1);
    for (const [t, f] of legs) { take(rod(p, t, f, 0.5), S.TAG, 1); take(rod(p, f, [f[0] + 1.4, f[1], f[2]], 0.45), S.TAG, 1); }
    return best;
  };
}
export function bird({ phase = 0, go = 0, fly = 0, look = 0 }, yaw, tilt = TILT) {
  const n = go || fly ? 6 : 1, i = Math.floor(phase * n) % n, d = dir8(yaw), e = Math.round(tilt / 0.12), key = `bird ${i} ${go ? 1 : 0} ${fly} ${look} ${d} ${e}`;
  if (!kept.has(key)) { const s = shoot(birdField(i / n, go ? 1 : 0, fly, look), { w: 30, h: 28, x: 15, y: 20, reach: 12 }, d * Math.PI / 4, e * 0.12, false); s.key = key; kept.set(key, s); }
  return kept.get(key);
}

// ---------- 纸折的鸟，挂着，慢慢转 ----------
function paperField(p, hit) {
  let best = 99; const take = (d, t = 0) => { if (d < best) { best = d; hit.m = S.CLOTH; hit.t = t; } };
  take(rod(p, [2.6, -0.4, 0], [-2.6, -0.4, 0], 1.25), 1); take(rod(p, [0, -0.6, 0], [0, -2.8, 0], 1.3, 0.4), 1.6);
  take(rod(p, [2.4, 0, 0], [6.4, 4.4, 0], 1, 0.55), 0.4); take(rod(p, [6.4, 4.4, 0], [8.4, 3, 0], 0.55, 0.35), 0.9); take(rod(p, [-2.4, 0, 0], [-7.2, 4.8, 0], 1, 0.4), 0.7);
  for (const s of [1, -1]) for (const f of [2.7, 0.9, -0.9, -2.7]) take(rod(p, [f, 0.4, s * 0.7], [-0.6 + f * 0.12, 3.6, s * 8.4], 0.85, 0.45), s > 0 ? -0.2 : 0.7);
  return best;
}
/** tilt：从多高往下看。看得见的那一只用默认的；算影子时用光的角度 */
export function crane(yaw, tilt = TILT) {
  const d = ((Math.round(yaw / (Math.PI / 8)) % 16) + 16) % 16, e = Math.round(tilt / 0.12), key = `crane ${d} ${e}`;
  if (!kept.has(key)) { const s = shoot(paperField, { w: 26, h: 24, x: 13, y: 13, reach: 11 }, d * Math.PI / 8, e * 0.12, false); s.key = key; kept.set(key, s); }
  return kept.get(key);
}
