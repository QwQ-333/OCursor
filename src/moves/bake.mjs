// 把整套动作拍成一张大图和一张表：node src/moves/bake.mjs 出到哪个文件夹 [--no-eyes] [--only run,skid]
//   给游戏里打光用的那一份：node src/moves/bake.mjs - --game --only run,skid,…  → src/moves/moves.txt（不进 git）；网页里怎么取看 album.js
//   换一套衣服拍：node src/moves/bake.mjs 出到哪个文件夹 --wear rain（雨天 rain、出远门 cape、冬天 winter、睡觉 nap、夏天 summer，在 ../cursor/wear.js）
//   换一个人拍：node src/moves/bake.mjs 出到哪个文件夹 --oc 角色单子.js（单子怎么写看 ../cursor/kit/）
//   拍过的存在 out/moves/kept/ 里，姿势没改就不重拍；一次没拍完（要好几分钟）再跑一遍会接着拍。--for 50 最多拍五十秒就停
import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { serialize, deserialize } from 'node:v8'; import { deflateSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { availableParallelism } from 'node:os';
import { MOVES, DIRS, GRIPS, job, shoot, handsOf } from './list.js'; import { blind } from './take.js'; import { lamp, LAST } from './lantern.js'; import { M as S } from '../rooftop/stuff.js'; import { light } from '../cursor/light.js'; import * as CLOSET from '../cursor/wear.js'; import { paint } from '../qichi/look.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import { mold } from '../cursor/oc.js';
const KEPT = fileURLToPath(new URL('../../out/moves/kept/', import.meta.url)), V = 'v6', OC = isMainThread ? (process.argv.includes('--oc') ? resolve(process.argv[process.argv.indexOf('--oc') + 1]) : null) : workerData.oc, HIM = OC ? mold((await import(pathToFileURL(OC).href)).default) : null, L = light(17.4, HIM?.own);
const jobs = Object.keys(MOVES).flatMap((name) => DIRS(MOVES[name][0]).flatMap((dir) => Array.from({ length: MOVES[name][1] }, (_, i) => [name, dir, i])));
const src = ['../cast/mold.js', '../qichi/figure.js', '../qichi/front.js', './take.js', './limbs.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('');
/** 鼠标用的那份：灯不画在手上（灯自己会晃），另外记下灯挂在哪、在身子前面还是后面；眼睛那几格闭上是什么颜色也记着，眨眼用 */
const CALM = /^(stand|look|walk|read|reach|think|sit|tune|nod|hang|limp|kickair|swing|rock|warm|crouch|shake|nope|lampup|balance|hold|brace|lean|tiptoe|pat|kick|yawn|perch|groove|clap|sway|march|raise|twist|offer|show|book|sip|polish|toss|rubhead|palm|rub|fan|scan|peep|rubeye|stretch|sleep|lie|tuck|flop|slide|scrabble|puppet|marvel|roll|squat|fish)$/;
const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
/** 灯照着的那几张：亮多少照原来那套算（dial 是灯还剩几成亮，一档一档往下收），颜色往烛光那边偏。直接用原来的，傍晚的淡紫头发会被照成粉的 */
function warm(base, lit, w, dial = 1) {
  const up = base.map((c, p) => (c ? dial * Math.max(0, lum(lit[p]) - lum(c)) : 0));
  return base.map((c, p) => { if (!c) return c; let n = 0, all = 0; for (const q of [p, p - 1, p + 1, p - w, p + w]) if (base[q]) { all += up[q]; n++; } const u = Math.round((all / n) * 0.05) * 16, k = Math.min(1, u / 48); return c.map((v, e) => v * (1 + ([1.02, 0.98, 0.84][e] - 1) * k) + u * [1.12, 0.96, 0.62][e]); });      // 四格一匀，再归成几档，衣服上不会出麻点
}
/** 拍一张，裁掉四周空的，记下手在哪 */
function one(j, eyes, bare, name, wear) {
  const s = shoot(j, eyes, bare, wear), px = j.lit && s.glow ? warm(paint(s, L, {}), paint(s, L, { lamp: s.glow.lamp, dim: j.glow ?? 0.5 }), s.w, j.dial) : paint(s, L, {}); let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1; for (let p = 0; p < px.length; p++) if (px[p]) { const x = p % s.w, y = (p / s.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = { w, h, ox: x0 - s.cx, oy: y0 - s.cy, lamp: s.glow ? s.glow.lamp : s.hand ?? null, hands: s.hands?.map((q) => [q.x, q.y]) ?? null };
  if (bare) {
    const rgb = (out.rgb = new Uint8Array(w * h * 4)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px[(y0 + y) * s.w + x0 + x]; if (c) rgb.set([...c.map((v) => Math.max(0, Math.min(255, Math.round(v)))), 255], (y * w + x) * 4); }
    if (s.glow) { const X = Math.round(s.glow.x + s.cx - 0.5), Y = Math.round(s.cy + s.glow.y + 0.6); let over = 0, all = 0; lamp(0).rows.forEach((r, v) => [...r].forEach((c, u) => { const p = (Y + v) * s.w + X + u - 2; if (v < 2 || c === '.' || !s.mat[p]) return; all++; if (s.z[p] > s.lampZ + 1.2) over++; })); out.hang = [X - s.cx, Y - s.cy, s.stands ? 2 : over > all / 2 ? 0 : 1]; }
    const seen = [...s.id].flatMap((v, p) => (v === 71 ? [p] : [])); if (seen.length && CALM.test(name)) { const shut = paint(blind({ ...s, id: s.id.slice(), mat: s.mat.slice(), tone: s.tone.slice() }, wear?.skin), L, {}); out.lids = seen.filter((p) => s.id[p - s.w] !== 71).map((p) => [(p % s.w) - s.cx, ((p / s.w) | 0) - s.cy, ...shut[p].map((v) => Math.max(0, Math.min(255, Math.round(v))))]); }
    return out;
  }
  // 游戏里要自己打光，所以料子、明暗、朝向也一起存着：四样各一片，粗一点的档，和 ../qichi/shots.js 的 squeeze 同一种写法
  const raw = (out.raw = new Uint8Array(w * h * 4)), n = w * h, c8 = (v) => Math.max(0, Math.min(255, v)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y0 + y) * s.w + x0 + x, q = y * w + x; if (!s.mat[p]) continue; raw[q] = s.mat[p] | (s.body[p] ? 128 : 0); raw[n + q] = c8(Math.round(s.tone[p] * 4) * 4 + 128); raw[2 * n + q] = 127 + Math.round(s.nx[p] * 12.7) * 10; raw[3 * n + q] = 127 + Math.round(s.ny[p] * 12.7) * 10; }
  return out;
}
const clampTo = (v, n) => Math.max(-n, Math.min(n, v));
/** 灯的小图：十一档斜度，点着、照亮、灭着三种，整盏和不带提手的各一份 */
function lamps() {
  const out = []; for (const how of ['on', 'lit', 'off']) for (const part of ['whole', 'body']) for (let a = -LAST; a <= LAST; a++) { const { rows, x, y } = lamp(a), turn = (a * Math.PI) / 12, w = rows[0].length, h = rows.length, n = w * h, s = { w, h, cx: x, cy: h, mat: new Uint8Array(n), tone: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n).fill(0.6), body: new Uint8Array(n) };
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.') return; const p = j * w + i, far = Math.hypot(i - x, j - y); if (part === 'body' && c === 'i' && far < 1.6) return; const glass = c === 'y' || c === 'Y'; s.mat[p] = c === 'i' ? S.INK : glass && how !== 'off' ? HIM?.lamp?.glass || S.YELLOW : HIM?.lamp?.frame || S.IRON; if (HIM?.lamp === 'none') s.mat[p] = 0; s.tone[p] = c === 'i' ? 1.2 : glass ? (how === 'off' ? 0.6 : c === 'Y' ? -9 : 0.2) : c === 't' ? 0 : 1.6; s.nx[p] = clampTo(Math.round((i - x) * Math.cos(turn) - (j - y) * Math.sin(turn)), 2) * 0.35; }));      // 亮的那一边跟着灯一起斜

    const px = paint(s, L, { lamp: how === 'lit' ? [0, 6, 4] : null }), rgb = new Uint8Array(n * 4); px.forEach((c, p) => { if (c) rgb.set([...c.map((v) => Math.max(0, Math.min(255, Math.round(v)))), 255], p * 4); }); out.push({ w, h, ox: -x, oy: -y, rgb }); }
  return out;
}
/** 这一套衣服自己的写法和颜色；改了哪一套，只重拍哪一套 */
const closet = readFileSync(new URL('../cursor/wear.js', import.meta.url), 'utf8').split('/** 雨天')[0] + readFileSync(new URL('../cursor/light.js', import.meta.url), 'utf8'), FOLK = HIM ? readFileSync(OC, 'utf8') + readFileSync(new URL('../cursor/oc.js', import.meta.url), 'utf8') + readFileSync(new URL('../cursor/light.js', import.meta.url), 'utf8') + readFileSync(new URL('../cursor/wear.js', import.meta.url), 'utf8').split('/** 雨天')[0] : '', suitOf = (n) => (HIM ? FOLK : n ? closet + CLOSET[n] + JSON.stringify(CLOSET[n].dye) : '');
const TIP = readFileSync(new URL('./tip.js', import.meta.url), 'utf8'), keyOf = (j, eyes, bare, suit = '') => createHash('sha1').update(V + eyes + bare + (j.lit ? 'warm2' : '') + (j.P?.tip ? TIP : '') + src + JSON.stringify(j) + suit).digest('hex').slice(0, 20);
if (!isMainThread) { const { list, eyes, bare, wear } = workerData, suit = suitOf(wear); for (const k of list) { const [name, dir, i] = jobs[k], j = job(name, dir, i), f = KEPT + keyOf(j, eyes, bare, suit); if (!existsSync(f)) writeFileSync(f, serialize(one(j, eyes, bare, name, HIM ?? CLOSET[wear]))); parentPort.postMessage(k); } }
else {
  const arg = (n) => { const k = process.argv.indexOf(n); return k < 0 ? null : process.argv[k + 1]; }, out = process.argv[2], eyes = !process.argv.includes('--no-eyes'), bare = !process.argv.includes('--game'), only = arg('--only')?.split(','), limit = +(arg('--for') ?? 0), wear = arg('--wear'), suit = suitOf(wear), t0 = Date.now(); mkdirSync(KEPT, { recursive: true });
  const want = jobs.map((_, k) => k).filter((k) => !only || only.includes(jobs[k][0])), todo = want.filter((k) => !existsSync(KEPT + keyOf(job(...jobs[k]), eyes, bare, suit))), n = Math.min(availableParallelism(), todo.length); let done = 0;
  // 交错着分，免得一个线程全是慢的；到了时间就先停下，下次接着拍
  await Promise.all(Array.from({ length: n }, (_, f) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { list: todo.filter((_, q) => q % n === f), eyes, bare, wear, oc: OC } }); w.on('message', () => { done++; if (done % 400 === 0) console.log(`${done}/${todo.length} ${Math.round((Date.now() - t0) / 1000)} 秒`); if (limit && Date.now() - t0 > limit * 1000) w.terminate(); }); w.on('error', no); w.on('exit', ok); })));
  if (!done) console.log('都拍过了'); console.log(`要 ${want.length} 张，这次拍了 ${done}，还差 ${todo.length - done}，${Math.round((Date.now() - t0) / 1000)} 秒`);
  if (process.argv.includes('--game') && todo.length === done) { const names = Object.keys(MOVES).filter((n) => !only || only.includes(n)), txt = bind(names, want.map((k) => deserialize(readFileSync(KEPT + keyOf(job(...jobs[k]), eyes, bare, suit))))); writeFileSync(new URL('moves.txt', import.meta.url), txt); console.log(`给游戏的一份：${want.length} 张，${(txt.length / 1048576).toFixed(2)} MB → src/moves/moves.txt`); }
  else if (out && todo.length === done && !only) pack(out, jobs.map((j) => { const q = job(...j), f = deserialize(readFileSync(KEPT + keyOf(q, eyes, bare, suit))); f.hands ??= handsOf(q); f.left = !!q.P?.left; return f; }));
}
/** 给游戏的一份：一模一样的行只存一份。名字和张数写在最前面，后面是压过的 */
function bind(names, all) {
  const x0 = Math.min(...all.map((f) => f.ox)), y0 = Math.min(...all.map((f) => f.oy)), w = Math.max(...all.map((f) => f.ox + f.w)) - x0, h = Math.max(...all.map((f) => f.oy + f.h)) - y0, seen = new Map(), rows = [], id = new Int32Array(all.length * h);
  all.forEach((f, k) => { const n = f.w * f.h; for (let y = 0; y < h; y++) { const r = new Uint8Array(w * 4), v = y - (f.oy - y0); if (v >= 0 && v < f.h) for (let c = 0; c < 4; c++) r.set(f.raw.subarray(c * n + v * f.w, c * n + v * f.w + f.w), c * w + f.ox - x0); const t = String.fromCharCode(...r); let j = seen.get(t); if (j === undefined) { seen.set(t, (j = rows.length)); rows.push(r); } id[k * h + y] = j; } });
  const n = rows.length, body = new Uint8Array(n * w * 4 + id.length * 3); rows.forEach((r, j) => { for (let c = 0; c < 4; c++) body.set(r.subarray(c * w, c * w + w), (c * n + j) * w); });
  for (let q = 0, o = n * w * 4, m = id.length; q < m; q++) { const d = (id[q] - (q >= h ? id[q - h] : 0)) & 0xffffff; body[o + q] = d & 255; body[o + m + q] = (d >> 8) & 255; body[o + 2 * m + q] = d >> 16; }
  const head = JSON.stringify({ moves: Object.fromEntries(names.map((name) => [name, [DIRS(MOVES[name][0]), MOVES[name][1]]])), w, h, cx: -x0, cy: -y0, rows: n, lamps: all.flatMap((f) => (f.lamp ?? [0, 0, 0]).map((v) => Math.round(v * 10) / 10)) }); return `moves1:${head}\n${deflateSync(body, { level: 9 }).toString('base64')}`;
}
/** 颜色超过 256 种（带调色板的 PNG 只装得下这么多）：用得最少的几种并进最像的那种 */
function fewer(pal, idx) {
  const keys = [...pal.keys()].map((c) => c.split(',').map(Number)), count = new Float64Array(keys.length), to = keys.map((_, i) => i); for (const v of idx) count[v]++; const live = keys.map((_, i) => i).slice(1);
  while (live.length > 255) { let a = 0; for (let i = 1; i < live.length; i++) if (count[live[i]] < count[live[a]]) a = i; const k = live.splice(a, 1)[0]; let b = live[0], best = 1e9; for (const j of live) { const d = keys[k].reduce((s, v, c) => s + (v - keys[j][c]) ** 2, 0); if (d < best) { best = d; b = j; } } count[b] += count[k]; to[k] = b; }
  const root = (i) => (to[i] === i ? i : root(to[i])), fresh = new Map([[0, 0]]); live.forEach((k, i) => fresh.set(k, i + 1)); for (let p = 0; p < idx.length; p++) idx[p] = fresh.get(root(idx[p])); const kept = [keys[0], ...live.map((k) => keys[k])]; pal.clear(); kept.forEach((c, i) => pal.set(c.join(), i));
}
/** 一张张塞进一张大图：高的先放，一层一层排；颜色不到 256 种，存成带调色板的 PNG，小很多 */
function pack(out, him) {
  const all = [...him, ...lamps()], skin = [], tint = (c) => { const k = c.join(); let n = skin.findIndex((v) => v.join() === k); if (n < 0) { n = skin.length; skin.push(c); } return n; };
  const W = 2048, order = all.map((_, k) => k).sort((a, b) => all[b].h - all[a].h || all[b].w - all[a].w), at = [], seen = new Map(); let x = 0, y = 0, row = 0;
  for (const k of order) { const f = all[k], id = `${f.w},${f.h},` + Buffer.from(f.rgb).toString('latin1'); if (seen.has(id)) { at[k] = at[seen.get(id)]; continue; } if (x + f.w > W) { x = 0; y += row + 1; row = 0; } at[k] = [x, y]; seen.set(id, k); x += f.w + 1; row = Math.max(row, f.h); }
  const H = y + row, idx = new Uint16Array(W * H), pal = new Map([['0,0,0,0', 0]]), done = new Set(); all.forEach((f, k) => { const key = at[k].join(); if (done.has(key)) return; done.add(key); for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { const q = (j * f.w + i) * 4; if (!f.rgb[q + 3]) continue; const c = f.rgb.subarray(q, q + 4).join(); let n = pal.get(c); if (n === undefined) { n = pal.size; pal.set(c, n); } idx[(at[k][1] + j) * W + at[k][0] + i] = n; } }); if (pal.size > 256) fewer(pal, idx);
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }, chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 3; const raw = Buffer.alloc((W + 1) * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) raw[j * (W + 1) + 1 + i] = idx[j * W + i]; const cs = [...pal.keys()].map((c) => c.split(',').map(Number));
  mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${HIM ? 'character' : 'atlas'}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(cs.flatMap((c) => c.slice(0, 3)))), chunk('tRNS', Buffer.from(cs.map((c) => c[3]))), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  // 表：每个动作从第几张起、几个方向、一个方向几张；每张在大图哪里、离脚底多远；手举着光的那几个动作，手在哪（右手，和两只手中间）
  const moves = {}; let n = 0; for (const [name, [d, c]] of Object.entries(MOVES)) { const D = DIRS(d); moves[name] = { at: n, n: c, dirs: Array.isArray(d) ? d : D.length }; const hold = D.map((_, k) => { const g = all.slice(n + k * c, n + (k + 1) * c).map((f) => f.hands).filter(Boolean); if (!g.length) return null; const m = (fn) => Math.round((g.reduce((a, h) => a + fn(h), 0) / g.length) * 10) / 10; return [m((h) => h[1][0]), m((h) => h[1][1]), m((h) => (h[0][0] + h[1][0]) / 2), m((h) => (h[0][1] + h[1][1]) / 2)]; }); if (hold.some(Boolean)) moves[name].hand = hold; if (GRIPS.test(name)) moves[name].hands = D.map((_, k) => all.slice(n + k * c, n + (k + 1) * c).flatMap((f) => f.hands[f.left ? 0 : 1].map((v) => Math.round(v)))); n += D.length * c; }
  const lids = {}; him.forEach((f, k) => { if (f.lids) lids[k] = f.lids.flatMap(([x, y, ...c]) => [x, y, tint(c)]); });
  writeFileSync(`${out}/${HIM ? 'character' : 'atlas'}.json`, JSON.stringify({ ...(HIM ? { name: HIM.spec.name } : {}), moves, lamps: { at: him.length, n: 2 * LAST + 1 }, hang: him.flatMap((f) => f.hang ?? [0, 0, 3]), lids, skin, rects: all.flatMap((f, k) => [at[k][0], at[k][1], f.w, f.h, f.ox, f.oy]) })); console.log(`${all.length} 张，${W}×${H}，${pal.size} 种颜色 →`, out);
}
