// 栖迟的每个姿势都先拍好存成一份（bake.mjs 拍，要两分钟），网页里只管取。现捏现拍一张要 0.2 秒，边走边拍会卡。
import { PHASES, shot, lampAt } from './figure.js';
import { M as S } from '../rooftop/stuff.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), name = (o) => `${o.act} ${o.i} ${o.dir} ${o.turn} ${o.lift} ${o.wind}`;
/** 走路时，每个朝向用得到的风：发梢和衣角总拖在身后，往右走往左飘，往左走往右飘，两边一个样 */
const WALK = [[0, -1], [-1, -2], [-1, -2], [-1, -2], [0, -1], [1, 2], [1, 2], [1, 2]];
/** 一共拍哪些，按什么顺序 */
export const ORDER = [
  ...range(0, 7).flatMap((dir) => WALK[dir].flatMap((wind) => range(0, 11).flatMap((i) => [0, -2, 2].map((turn) => ({ act: 'walk', i, dir, turn, lift: 0, wind }))))),
  ...range(0, 7).flatMap((dir) => [0, -1, -2].flatMap((wind) => range(0, 3).flatMap((i) => range(0, 2).flatMap((lift) => range(-3, 3).map((turn) => ({ act: 'stand', i, dir, turn, lift, wind })))))),
  ...range(0, 7).flatMap((dir) => range(0, 3).flatMap((i) => [-2, 0, 2].map((turn) => ({ act: 'stand', i, dir, turn, lift: 0, wind: 1 })))),      // 往左走着停下来，那一下还往右飘
  ...range(0, 7).flatMap((dir) => [-1, 1].flatMap((wind) => [...range(0, 1).map((i) => ({ act: 'reach', i, dir, turn: 0, lift: 0, wind })), ...range(0, 11).map((i) => ({ act: 'pull', i, dir, turn: 0, lift: 0, wind }))])),
];
/** 归到拍过的最近一张 */
export function nearest({ act, i, dir, turn = 0, lift = 0, wind = 0 }) {
  if (act === 'walk') return { act, i, dir, turn: Math.abs(turn) > 1 ? 2 * Math.sign(turn) : 0, lift: 0, wind: WALK[dir].reduce((a, b) => (Math.abs(b - wind) < Math.abs(a - wind) ? b : a)) };
  if (act === 'stand' && wind > 0) return { act, i, dir, turn: Math.abs(turn) > 1 ? 2 * Math.sign(turn) : 0, lift: 0, wind: 1 };
  if (act === 'stand') return { act, i, dir, turn: clamp(turn, -3, 3), lift: clamp(lift, 0, 2), wind: clamp(wind, -2, 0) };
  return { act, i, dir, turn: 0, lift: 0, wind: wind > 0 ? 1 : -1 };
}

// ---------- 存：所有小图拆成一行一行，一样的行只存一份，再压 ----------
const W = 60, H = 64, X0 = 13, X1 = 47, Y0 = 8, Y1 = 62, w = X1 - X0, h = Y1 - Y0, MARK = 'qichi1:';
/** 四样：料子（最高一位记着「不算灯，这一格是不是他身子」）、明暗、朝向左右、朝向前后。明暗和朝向收成粗一点的档，看不出差别，小一大半 */
export function squeeze(s) {
  const out = new Uint8Array(w * h * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (!s.mat[p]) continue; if (x < X0 || x >= X1 || y < Y0 || y >= Y1) throw new Error(`这张小图出框了：${x},${y}`);
    const q = ((y - Y0) * 4) * w + x - X0; out[q] = s.mat[p] | (s.body[p] ? 128 : 0); out[q + w] = clamp(Math.round(s.tone[p] * 4) * 4 + 128, 0, 255); out[q + 2 * w] = 127 + Math.round(s.nx[p] * 12.7) * 10; out[q + 3 * w] = 127 + Math.round(s.ny[p] * 12.7) * 10; }
  return out;
}
/** 一行 = 四样各 w 格。回来的是还没压的一长串：[几行, 每一行的四样, 每张小图的每一行是第几行（和上一张同一行差多少，分三个字节）] */
export function fold(all) {
  const L = w * 4, seen = new Map(), rows = [], id = new Int32Array(all.length * h); all.forEach((a, k) => { for (let y = 0; y < h; y++) { const r = a.subarray(y * L, y * L + L), t = String.fromCharCode(...r); let j = seen.get(t); if (j === undefined) { j = rows.length; seen.set(t, j); rows.push(r); } id[k * h + y] = j; } });
  const n = rows.length, out = new Uint8Array(4 + n * L + id.length * 3); new DataView(out.buffer).setUint32(0, n); rows.forEach((r, j) => { for (let c = 0; c < 4; c++) out.set(r.subarray(c * w, c * w + w), 4 + (c * n + j) * w); });
  for (let q = 0, o = 4 + n * L, m = id.length; q < m; q++) { const d = (id[q] - (q >= h ? id[q - h] : 0)) & 0xffffff; out[o + q] = d & 255; out[o + m + q] = (d >> 8) & 255; out[o + 2 * m + q] = d >> 16; } return out;
}
function unfold(raw) {
  const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0), m = ORDER.length * h, o = 4 + n * w * 4, id = new Int32Array(m); if (raw.length !== o + m * 3) throw new Error('shots.txt 和 shots.js 对不上，重拍一遍：node src/qichi/bake.mjs');
  for (let q = 0; q < m; q++) { const d = raw[o + q] | (raw[o + m + q] << 8) | (raw[o + 2 * m + q] << 16); id[q] = ((q >= h ? id[q - h] : 0) + d) & 0xffffff; }
  return (k) => { const s = { w: W, h: H, cx: 30, cy: 54, mat: new Uint8Array(W * H), body: new Uint8Array(W * H), tone: new Float32Array(W * H), nx: new Float32Array(W * H), ny: new Float32Array(W * H) }; for (let y = 0; y < h; y++) { const j = id[k * h + y], at = (c) => 4 + (c * n + j) * w, a = at(0), b = at(1), c = at(2), e = at(3), p0 = (y + Y0) * W + X0; for (let x = 0; x < w; x++) { const v = raw[a + x]; if (!v) continue; const p = p0 + x; s.mat[p] = v & 127; s.body[p] = v >> 7; s.tone[p] = (raw[b + x] - 128) / 16; s.nx[p] = (raw[c + x] - 127) / 127; s.ny[p] = (raw[e + x] - 127) / 127; } } return s; };
}
export const wrap = (packed) => MARK + packed;

// ---------- 外面那一圈 ----------
/** 拍的时候都是整圈深蓝（full），取的时候可以换，不用重拍。none 不描，人小一圈，栖迟用的就是这种；back 只描背光那边：这一圈记着挨着哪块（明暗写成 RIM），打光的时候晒着的那几格用那块自己的颜色，背光的才是深蓝 */
export const RIM = 7.5;
export function rim(s, how, clean = true) {
  if (how !== 'none' && how !== 'back') return s; const { w, h } = s, out = { ...s, mat: s.mat.slice(), body: s.body.slice(), tone: s.tone.slice(), nx: s.nx.slice(), ny: s.ny.slice() };
  const air = (p) => !s.body[p], ring = (p) => s.mat[p] === S.INK && s.body[p] && (air(p - 1) || air(p + 1) || air(p - w) || air(p + w));
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (!ring(p)) continue; if (how === 'none') { out.mat[p] = 0; out.body[p] = 0; continue; }
    const q = [p + w, p - w, p - 1, p + 1].find((k) => s.body[k] && s.mat[k] && !ring(k)); if (q === undefined) continue; const m = s.mat[q]; out.mat[p] = m === S.INK || m === S.TAG ? S.COAT : m; out.tone[p] = RIM; }
  if (how === 'none' && clean) for (let p = w; p < w * h - w; p++) if (out.mat[p] === S.INK && out.body[p] && s.tone[p] > 1.1 && [p - 1, p + 1, p - w, p + w].filter((k) => s.body[k] && !out.body[k]).length > 1) { out.mat[p] = 0; out.body[p] = 0; }      // 拐角里漏下来的那几格描边，也拿掉
  // 头发缝里、头发边上还剩的：四邻只有头发、描边和空气的，空着就拿掉，三面以上都是头发就补成头发。挨着衣服和脸的留着，那是脖子边上的影子。鞋和头发是同一种料子，所以只管肩膀以上
  const left = (p) => out.mat[p] === S.INK && out.body[p] && s.tone[p] > 1.1;
  for (let more = how === 'none' && clean; more;) { more = false; for (let p = w; p < w * (s.cy - 18); p++) { if (!left(p)) continue;
    const near = [p - 1, p + 1, p - w, p + w].filter((k) => out.body[k]), hair = near.filter((k) => out.mat[k] === S.HAIR); if (!hair.length || near.some((k) => out.mat[k] !== S.HAIR && !left(k)) || (near.length === 4 && hair.length < 4)) continue;
    if (hair.length > 2) { const k = hair.reduce((m, q) => (out.tone[q] > out.tone[m] ? q : m)); out.mat[p] = S.HAIR; for (const c of ['tone', 'nx', 'ny']) out[c][p] = out[c][k]; } else { out.mat[p] = 0; out.body[p] = 0; } more = true; } }
  return out;
}

// ---------- 取 ----------
/** txt：shots.txt 里的字；没拍过（或者浏览器太旧解不开）就现捏现拍，慢，但看得见 */
export async function album(txt) {
  let how = 'none';
  let get = shot; if (txt?.startsWith(MARK) && typeof DecompressionStream === 'function') { const bin = Uint8Array.from(atob(txt.slice(MARK.length).trim()), (c) => c.charCodeAt(0)), at = new Map(ORDER.map((o, k) => [name(o), k])), one = unfold(new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())); get = (o) => one(at.get(name(o))); }
  const kept = new Map(), see = (o) => { const q = nearest(o), k = name(q); let s = kept.get(k); if (!s) { s = rim(get(q), how); s.key = `${k} ${how}`; s.hand = lampAt(q); kept.set(k, s); } return s; };
  /** 从光那边看过去的样子，给影子用。a：光在哪边（和朝向同一种角度）。风从那边看是反的，就拿左右反过来的那张翻个面 */
  const shade = (o, a) => { const d = ((Math.round(o.dir - a / (Math.PI / 4)) % 8) + 8) % 8, wind = Math.round((o.wind || 0) * Math.cos(a)); if (o.act === 'reach' || o.act === 'pull' || wind <= 0) return { s: see({ ...o, dir: d, wind }), flip: false }; return { s: see({ ...o, dir: (8 - d) % 8, turn: -(o.turn || 0), wind: -wind, i: o.act === 'walk' ? (o.i + 6) % 12 : o.i }), flip: true }; };
  return { see, shade, slow: get === shot, edge: (v) => { if (v !== how) { how = v; kept.clear(); } } };
}
