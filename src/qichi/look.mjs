// 快速看栖迟一眼，不开浏览器，几秒出图：node src/qichi/look.mjs 输出.png [放大=8] [光=day,shade] ['[{"dir":"01234567","wind":-1}]']
//   光：day 傍晚晒着，shade 傍晚没晒到，night 夜里提着灯；写几个就排几行。最后一项一格一个：{"act":"stand|walk|reach|pull","dir":0,"turn":0,"lift":0,"wind":-1,"i":0}
//   dir 写成 "0123" 就一次排开几个朝向；走路不写 i 就排开十二格；加 "three":1 就在旁边放上 ../rooftop/figure.js 那个人
// 打光照 rooftop/gl.js 里「会动的东西」那一支抄成 JS；网页里多出来的几处（见 curtain/index.html 改着色器那一段）这里也一样。改了那边，这边跟着改
import { deflateSync } from 'node:zlib'; import { mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path';
import { moment, aim, table, COLS, ROWS } from '../rooftop/day.js'; import { M as S } from '../rooftop/stuff.js'; import { kid } from '../rooftop/figure.js'; import { shot as raw } from './figure.js'; import { rim, RIM } from './shots.js';
const shot = (o) => rim(raw(o), process.env.EDGE || 'none');

// ---------- 灯箱 ----------
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bayer = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16, norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function light(hour) { const now = moment(hour, 0), lut = table(now, new Uint8Array(COLS * ROWS * 4)); return { now, dir: aim(hour), pick: (c, r) => { const o = (r * COLS + c) * 4; return [lut[o], lut[o + 1], lut[o + 2]]; } }; }
/** 一张小图 → 每格颜色（没东西的是 null）。sun：晒没晒到；lamp：手里的灯，[往右, 往前, 往上] 相对脚下；own：照新的他那一套（不打网点，头发暗处不封顶）；dim：手里的灯开到几成；ext：旁边另一盏灯 [往右, 往前, 多高, 照多远] */
export function paint(s, L, { sun = 1, lamp = null, own = true, dim = 1, ext = null } = {}) {
  const out = Array(s.w * s.h).fill(null), S1 = norm([L.dir[0], L.dir[1], Math.max(L.dir[2], 0.72)]), on = L.now.sun > 0.03 ? sun : 0, soft = own ? 0 : 0.3, q = (v) => { const r = Math.round(127 + v * 127) / 127 - 1; return Math.abs(r) < 0.02 ? 0 : r; };
  for (let j = 0, p = 0; j < s.h; j++) for (let i = 0; i < s.w; i++, p++) {
    let k = s.mat[p]; if (!k) continue; const mine = k, rimmed = s.tone[p] >= RIM; if (rimmed) k = S.INK; const bulb = s.tone[p] < -5; if (bulb && lamp) { out[p] = L.pick(4, 30); continue; }
    const nx = q(s.nx[p]), ny = q(s.ny[p]), N = [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))], t = Math.round(cl(128 + (bulb ? 0.6 : rimmed ? 1.2 : s.tone[p]) * 16, 0, 255) - 128) / 16, by = bayer(i, j), lit = on && dot(N, L.dir) > 0.02;
    let row = lit ? 0 : 5, T = lit ? t + cl(1.05 - dot(N, S1) * 1.35, -0.4, 1.7) : t + (1 - (0.6 * N[2] + 0.32 * N[1] + 0.12 * N[0])) * 1.25 - 0.15; const row0 = row, T0 = T;
    if (lamp || ext) { let best = 0; if (lamp) { const reach = 104 * dim, far = own ? 2.4 : 1, ly = lamp[1] + (own ? 0.45 * Math.abs(lamp[0]) : 0), lk = (Math.hypot(lamp[0], lamp[1]) * far) / (Math.hypot(lamp[0], ly) || 1), d = [lamp[0] * lk - (i - s.cx + 0.5), ly * lk, lamp[2] + (own ? 5 : 0) - Math.max(0, s.cy - j)], r = Math.hypot(...d), nl = dot(N, d) / Math.max(r, 0.01); best = r < reach && nl > -0.05 ? (1 - r / reach) * (0.38 + 0.62 * Math.max(nl, 0)) * (own ? cl(1.22 - r / 24, 0.4, 1) : 1) : 0; }
      if (ext) { const d = [ext[0] - (i - s.cx + 0.5), ext[1], ext[2] - Math.max(0, s.cy - j)], r = Math.hypot(...d), nl = dot(N, d) / Math.max(r, 0.01); if (r < ext[3] && nl > -0.05) best = Math.max(best, (1 - r / ext[3]) * (0.38 + 0.62 * Math.max(nl, 0))); }
      if (best > 0.05 + (by * 7) / 104) { const strong = best > 0.33 + ((by - 0.5) * 5) / 104; row = strong ? 10 : 15; T = t + (strong ? (1 - Math.min(1, best * 1.35)) * 1.5 - 0.25 : (0.36 - best) * 4.2 + 0.1); } }
    if (rimmed && (row === 10 || (row === 0 && L.now.sun > 0.7))) { k = mine; T += k === S.HAIR ? 0.5 : 1.3; }
    const lim = (T, row) => (k !== S.HAIR ? T : own ? Math.min(T, row === 5 ? (t > 1.95 ? 2.4 : 1.4) : row === 15 ? 2.4 : T) : Math.min(T, row === 5 ? 1.5 : row === 15 ? 2.4 : T)), step = (T) => cl(Math.floor(T + 0.5 + (by - 0.5) * soft), 0, 4); let c = L.pick(k, row + step(lim(T, row)));
    if (row !== row0) { const d = L.pick(k, row0 + step(T0)), w = [0.3, 0.59, 0.11], m = cl((dot(d, w) / Math.max(2, dot(c, w)) - 0.7) / 0.35, 0, 1), sm = m * m * (3 - 2 * m); c = c.map((v, e) => v + (Math.min(255, d[e] + v * 0.4) - v) * sm); } out[p] = c;
  }
  return out;
}
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
/** 一长串红绿蓝存成 PNG */
export function png(file, rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h), head = Buffer.alloc(13); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); console.log(file, `${w}×${h}`);
}
/** 一行行排开存成 PNG。rows：[{ bg, cells: [{ s, px }] }] */
export function sheet(file, rows, { cw = 34, ch = 53, zoom = 8 } = {}) {
  const W = Math.max(...rows.map((r) => r.cells.length)) * cw, H = rows.length * ch, flat = new Uint8Array(W * H * 3); for (let p = 0; p < W * H; p++) flat.set(rows[Math.floor(Math.floor(p / W) / ch)].bg, p * 3);
  rows.forEach((r, j) => r.cells.forEach(({ s, px }, i) => { const ox = i * cw + (cw >> 1) - s.cx, oy = j * ch + ch - 8 - s.cy; for (let y = 0, p = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, p++) if (px[p] && ox + x >= 0 && oy + y >= 0 && ox + x < W && oy + y < H) flat.set(px[p].map((v) => cl(Math.round(v), 0, 255)), ((oy + y) * W + ox + x) * 3); }));
  const big = new Uint8Array(W * zoom * H * zoom * 3); for (let y = 0; y < H * zoom; y++) for (let x = 0; x < W * zoom; x++) { const a = (Math.floor(y / zoom) * W + Math.floor(x / zoom)) * 3, b = (y * W * zoom + x) * 3; big[b] = flat[a]; big[b + 1] = flat[a + 1]; big[b + 2] = flat[a + 2]; }
  png(file, big, W * zoom, H * zoom);
}

// ---------- 命令行 ----------
if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const [out = 'out/qichi/look.png', zoom = '8', how = 'day,shade', list = '[{"dir":"01234567","wind":-1}]'] = process.argv.slice(2), DUSK = light(17.4), NIGHT = light(22.4), FLOOR = { day: [200, 160, 116], shade: [120, 104, 104], night: [40, 48, 66] };
  /** 3 那个人，同一个姿势 */
  const three = (o) => { const yaw = (o.dir * Math.PI) / 4, w = -(o.wind || 0) * 0.55; return kid({ phase: ((o.i || 0) + 0.5) / 12, go: o.act === 'walk' ? 1 : 0, act: o.act === 'reach' ? 'reach' : 'walk', lamp: true, bf: -Math.sin(yaw) * w, bs: -Math.cos(yaw) * w }, yaw); };
  const poses = JSON.parse(list).map((o) => { const n = (o.act === 'walk' || o.act === 'pull') && o.i === undefined ? 12 : 1, dirs = typeof o.dir === 'string' ? [...o.dir].map(Number) : [o.dir || 0]; return dirs.flatMap((dir) => Array.from({ length: n }, (_, i) => ({ ...o, dir, i: o.i ?? i }))); });
  const cell = (s, how, own) => ({ s, px: paint(s, how === 'night' ? NIGHT : DUSK, { own, sun: how === 'day' ? 1 : 0, lamp: how === 'night' ? [s.hand[0], s.hand[2], s.hand[1]] : null }) });
  sheet(out, poses.flatMap((r) => { const made = r.map((o) => [...(o.three ? [[three(o), false]] : []), [shot(o), true]]).flat(); return how.split(',').map((h) => ({ bg: FLOOR[h], cells: made.map(([s, own]) => cell(s, h, own)) })); }), { zoom: +zoom });
}
