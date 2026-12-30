// 动作清单：栖迟会做的每一个动作，拍几张、朝几个方向。排开看（sheet.mjs）、拍成小图（bake.mjs）、动起来（legs.js、光标的 brain.js）都认这一份的名字。
import { take, blind, flat } from './take.js'; import { tipped } from './tip.js'; import { gait } from './gait.js'; import { at, CLIPS, STAND, blend, swap, haul, strain, dangle, flung, letgo, vault, mirror, VAULT } from './clips.js';
import { DAILY } from './daily.js'; import { ANTICS, dozing } from './antics.js'; import { trail, follow } from './trail.js';
import { shot, rig, body, hair, shoot as photo, finish, PHASES, BLOW } from '../qichi/figure.js'; import { overlay, outline, facingOf } from '../qichi/front.js'; import { rim } from '../qichi/shots.js'; import { cast } from '../cast/mold.js';
Object.assign(CLIPS, DAILY, ANTICS);
const N = (n) => Array.from({ length: n }, (_, i) => i), PI = Math.PI;
/** 身子朝着两个方向中间的时候，头还是认八个方向里的一个：脸和头发就永远是定好的那几张。正面左右各半步本来就有画好的 */
export const HEAD = (dir) => { const f = (dir * 2 + 16) % 16; return f % 2 === 0 || f === 1 || f === 15 ? 0 : f < 8 ? -1 : 1; };
const TRAIL = [[-1, -1], [-1, -2], [-1, -2], [-1, -2], [-1, -1], [1, 2], [1, 2], [1, 2]], REST = [-1, -1, -1, -1, -1, 1, 1, 1];      // 样板那几张：衣角和发梢拖在身后，往右走往左飘
const side = (dir) => Math.abs(Math.sin((dir * PI) / 4)), front = (dir) => Math.cos((dir * PI) / 4), over = (dir) => (dir === 1 ? -2 : dir === 7 ? 2 : 0);
/** 一段动作的第 i 张，衣摆晚半拍（trail.js） */
const posed = (name, n, dir, i) => follow(at(name, (CLIPS[name].len * i) / (CLIPS[name].loop ? n : n - 1), side(dir), front(dir)), trail(name, n, side(dir), front(dir))[i]);
const clip = (name, n, o = {}) => (dir, i) => ({ P: (o.other ? swap : (p) => p)(posed(name, n, dir, i)), dir, turn: o.face ? over(dir) : HEAD(dir), ...o.more });
const pace = (v, more) => (dir, i) => ({ P: gait(i / 12, v, more), dir, turn: HEAD(dir) }), pull = (how, n = 12, k = 1) => (dir, i) => ({ P: haul(how, i / n, k), dir, turn: HEAD(dir) });
const tense = (how) => (dir, i) => ({ P: strain(how, i / 6), dir, turn: HEAD(dir) });
/** 定好的那几张，直接拿来用；朝着两个方向中间的时候用同一副骨头拍 */
const old = (act, wind, more) => (dir, i) => { const d = Math.floor(dir), o = { act, i, wind: wind(d) }; return Number.isInteger(dir) ? { old: { ...o, dir, turn: 0, lift: 0, ...more } } : { cast: { ...o, dir, turn: HEAD(dir), mane: 'own' } }; };
/** 名字: [朝几个方向（16 或 8，或者写明哪几个）, 几张, 第 i 张是什么] */
export const MOVES = {
  stand: [16, 4, old('stand', (d) => REST[d])], shuffle: [16, 4, clip('shuffle', 4)],
  walk: [16, 12, old('walk', (d) => TRAIL[d][0])], jog: [16, 12, pace(0.5)], run: [16, 12, pace(1)], fast: [16, 12, pace(1.5)], dash: [16, 12, pace(2)],
  skid: [16, 6, clip('skid', 6)], skid2: [16, 6, clip('skid', 6, { other: true })], settle: [16, 6, clip('settle', 6)], settle2: [16, 6, clip('settle', 6, { other: true })],
  pivot: [16, 2, clip('pivot', 2)], launch: [16, 3, clip('launch', 3)], launch2: [16, 3, clip('launch', 3, { other: true })], fly: [16, 4, (dir, i) => { const left = dir > 4; return { P: left ? { ...mirror(flung(i, 8 - dir)), rest: 'swap' } : flung(i, dir), dir, turn: HEAD(dir) }; }], land: [16, 6, clip('land', 6)],
  tiptoe: [8, 10, clip('tiptoe', 10)], tap: [8, 9, clip('tap', 9)], lampup: [8, 12, (dir, i) => (i < 4 ? clip('lampup', 4, { more: { lit: true } })(dir, i) : clip('held', 8, { more: { lit: true } })(dir, i - 4))], startle: [8, 7, clip('startle', 7)],
  // 拎着：左右四十度，五度一档（再粗脚就一跳一跳的），每档腿落在后面、正好、荡到前面三张。朝向只有正面和左右各偏一点，吊着的人自己会慢慢打转。荡得远了，脸朝着手里的光转半步
  hang: [[7.5, 0, 0.5], 51, (dir, i) => { const th = (Math.floor(i / 3) - 8) * 5; return { P: dangle(th, (i % 3) - 1, (dir * PI) / 4), dir, turn: HEAD(dir) + (th <= -20 ? 1 : th >= 30 ? -1 : 0) }; }], limp: [[7.5, 0, 0.5], 51, (dir, i) => ({ P: dangle((Math.floor(i / 3) - 8) * 5, (i % 3) - 1, (dir * PI) / 4, { limp: 1 }), dir, turn: HEAD(dir) })],
  kickair: [[0], 8, (dir, i) => ({ P: dangle(((i % 4) - 1.5) * 3, 0, 0, { kick: i / 8 }), dir, turn: 0 })], yank: [[0], 3, clip('yank', 3)], fall: [8, 2, (dir, i) => (i || (dir > 1 && dir < 7) ? clip('fall', 2)(dir, i) : { P: letgo((dir * PI) / 4), dir, turn: HEAD(dir) })],
  // 单手翻窗：右手撑。朝画面左边翻的时候右手被身子挡住，就换左手撑，灯先倒到右手
  vault: [16, VAULT.n, (dir, i) => { const P = vault(i / (VAULT.n - 1), side(dir)), d = (dir * 2 + 16) % 16; return { P: d > 8.5 && d < 15.5 ? { ...mirror(P), rest: 'swap' } : P, dir, turn: HEAD(dir) }; }],
  push: [8, 12, pull('push')], brace: [8, 6, tense('push')], tug: [8, 12, pull('tug')], lean: [8, 6, tense('tug')], carry: [8, 12, pull('carry')], hold: [8, 6, tense('carry')], balance: [8, 12, pull('balance')],
  grab: [8, 12, old('pull', (d) => REST[d])], grabrun: [8, 12, pace(1, { grab: 1 })], reach: [8, 2, old('reach', (d) => REST[d])],
  look: [[0], 56, (dir, i) => ({ old: { act: 'stand', dir: 0, turn: Math.floor(i / 8) - 3, lift: Math.floor(i / 4) % 2, i: i % 4, wind: -1 } })],
  read: [[0], 10, (dir, i) => ({ old: { act: 'reach', dir: 0, turn: Math.floor(i / 2) - 2, lift: 0, i: i % 2, wind: -1 } })],
  stretch: [[0], 20, clip('stretch', 20, { more: { lids: 1 } })], sneeze: [[0], 22, clip('sneeze', 22)], swing: [[0], 14, clip('swing', 14)], think: [[0], 6, clip('think', 6)], wave: [[0], 8, clip('wave', 8)], dizzy: [[0], 14, clip('dizzy', 14)],
  pat: [[0, 1, 7], 9, clip('pat', 9)], warm: [[0], 8, clip('warm', 8, { more: { lit: true } })], yawn: [[0], 18, clip('yawn', 18)], rock: [[0], 12, clip('rock', 12)], kick: [[1, 7], 10, clip('kick', 10)],
  nope: [[0], 10, (dir, i) => (i < 8 ? { P: posed('nope', 8, 0, (i + 4) % 8), dir: 0, turn: [0, 1, 2, 1, 0, -1, -2, -1][i] } : { P: at('folded', (i % 2) * 0.25), dir: 0, turn: 0 })], shake: [[0], 4, clip('shake', 4, { more: { dark: true } })], blow: [[0], 7, clip('blow', 7, { more: { dark: true } })],
  down: [[1, 7], 9, clip('down', 9, { face: true })], sit: [[1, 7], 14, clip('sit', 14, { face: true })], tune: [[1, 7], 12, clip('tune', 12, { face: true })], nod: [[1, 7], 18, clip('nod', 18, { face: true })], sleep: [[1, 7], 8, clip('sleep', 8, { face: true })],
  crouch: [[1, 7], 8, clip('crouch', 8)], pant: [[0, 1, 2, 6, 7], 6, clip('pant', 6)],
  // 过日子的（daily.js）。看窗外：八拍晃一个来回，头朝正前、偏右、偏左各拍一遍
  open: [[4], 8, clip('open', 8)], knob: [[4], 8, clip('knob', 8)], gaze: [[4], 24, (dir, i) => { const P = at('gaze', (i % 8) * 0.4), t = [0, 1, -1][Math.floor(i / 8)]; return { P: t ? { ...P, hip: [P.hip[0], P.hip[1], P.hip[2] - t * 1.4], bank: P.bank + t * 5, head: [P.head[0], P.head[1], P.head[2] - t * 1.1] } : P, dir, turn: t * 3 }; }], perch: [[0, 1, 7], 12, clip('perch', 12)], hopup: [[0, 1, 7], 8, clip('hopup', 8)],
  setdown: [[0], 8, clip('setdown', 8)], groove: [[0], 16, clip('groove', 16)], clap: [[0], 8, clip('clap', 8)], sway: [[0], 16, clip('sway', 16, { more: { lit: true } })],
  march: [[0], 12, clip('march', 12)], raise: [[0], 20, clip('raise', 20)], sidebend: [[0], 20, clip('sidebend', 20)], twist: [[0], 14, (dir, i) => { const P = posed('twist', 14, dir, i); return { P, dir, turn: Math.round(P.turn) }; }], jack: [[0], 12, clip('jack', 12)],
  offer: [[0], 12, clip('offer', 12)], show: [[0], 6, clip('show', 6)], cheer: [[0], 12, clip('cheer', 12)], book: [[1, 7], 16, clip('book', 16, { face: true })], sip: [[0], 18, clip('sip', 18)], polish: [[0], 6, clip('polish', 6)], toss: [[0], 12, clip('toss', 12)], rubhead: [[0], 6, clip('rubhead', 6)], snatch: [[0], 9, clip('snatch', 9)], peep: [[0], 14, clip('peep', 14)],
  palm: [[0], 6, clip('palm', 6)], fan: [[0], 4, clip('fan', 4)], rubeye: [[0], 6, clip('rubeye', 6)], scan: [[0], 10, (dir, i) => { const P = at('scan', (i % 2) * 1), turn = [0, -1, -2, 1, 2][i >> 1]; return { P: { ...P, free: { ...P.free, at: [9.4, 31, -0.6 + turn * 1.7] } }, dir, turn }; }],
  place: [8, 7, clip('place', 7)], teeter: [8, 8, clip('teeter', 8)],
  // 跨年倒数
  count: [[0], 20, (dir, i) => ({ ...clip('count', 20)(dir, i), lit: true, glow: 0.7, dial: [1, 1, 0.92, 0.8, 0.68, 0.56, 0.45, 0.34, 0.24, 0.6][i % 10] })], coil: [[0], 12, (dir, i) => ({ P: at('coil', i / 4), dir, turn: 0, lit: true })], blast: [[0], 14, clip('blast', 14, { more: { lit: true } })], greet: [[0], 8, clip('greet', 8)],
  // 睡觉和玩的（antics.js）。睡着：仰着八张，往画面右边卷着八张，往左边卷着八张
  flop: [[0], 10, clip('flop', 10)], tuck: [[0], 8, clip('tuck', 8)], lie: [[0], 24, (dir, i) => { const how = [0, 1, -1][i >> 3], k = 0.5 - 0.5 * Math.cos(((i % 8) / 8) * 2 * PI); return { P: dozing(how, k), dir, turn: how * 2 }; }],
  climb: [[4], 4, clip('climb', 4)], scrabble: [[4], 8, clip('scrabble', 8)], mount: [[4], 12, clip('mount', 12)], slide: [[1, 7], 6, (dir, i) => { const j = clip('slide', 6)(dir, i), [f, u, w] = j.P.lamp.at; return dir === 1 ? { ...j, P: { ...j.P, lamp: { ...j.P.lamp, at: [f + 6, u - 1.2, w - 0.4] } } } : j; }], plop: [[0], 10, (dir, i) => (i < 6 ? clip('plop', 6)(dir, i) : clip('woozy', 4)(dir, i - 6))], admire: [[4], 16, clip('admire', 16, { more: { lit: true } })], rattle: [[0], 8, (dir, i) => ({ P: at('rattle', i), dir, turn: 1 })], latch: [[2, 6], 5, clip('latch', 5)], shin: [[2, 6], 8, clip('shin', 8)], dazzle: [[0], 10, (dir, i) => ({ ...clip('dazzle', 10)(dir, i), turn: [0, -1, -2, -2, -2, -2, -1, 0, 0, 0][i], lit: true })],
  squat: [[0], 7, clip('squat', 7, { more: { lit: true } })], marvel: [[0, 4], 12, (dir, i) => ({ P: at('marvel', i), dir, turn: at('marvel', i).turn, lit: true })], scoot: [8, 2, (dir, i) => ({ P: at('scoot', i), dir, turn: 0, lit: true })], roll: [[0], 6, (dir, i) => { const how = i < 3 ? 1 : -1, j = i % 3, P = blend(dozing(0, 0.5), dozing(how, 0.5), [0.18, 0.5, 0.8][j]); return { P: { ...P, head: [(P.head?.[0] ?? 0) + [0.8, 2, 0.8][j], ...(P.head ?? [0, 0, 0]).slice(1)] }, dir, turn: j ? how : 0 }; }], puppet: [[0], 12, (dir, i) => ({ P: at('puppet', i), dir, turn: 0, lit: true })], fish: [[1, 7], 18, (dir, i) => ({ P: at('fish', i), dir, turn: i === 14 || (i === 16 && dir === 1) ? 0 : over(dir) })],
};
/** 从站着到这些姿势，中间补两张，进去出来都用它，不会一下子换过去 */
const TO = { tiptoe: 8, lampup: 8, brace: 8, lean: 8, hold: 8, balance: 8, think: [0], nope: [0], shake: [0], warm: [0], dizzy: [0], crouch: [1, 7], pant: [0, 1, 2, 6, 7], groove: [0], book: [1, 7], polish: [0], toss: [0], rubhead: [0], palm: [0], fan: [0], rubeye: [0], scan: [0], sip: [0], march: [0], raise: [0], clap: [0], sway: [0], show: [0], sidebend: [0], twist: [0], jack: [0], teeter: 8, count: [0], coil: [0], greet: [0], admire: [4], rattle: [0] };
for (const [name, dirs] of Object.entries(TO)) MOVES['to_' + name] = [dirs, 2, (dir, i) => { const j = MOVES[name][2](dir, 0); return { ...j, P: blend(STAND, j.P, i ? 0.72 : 0.36) }; }];
/** 坐着换一种坐法，中间也补两张：sit_nod 是从坐着到打瞌睡，倒着放就是从打瞌睡回来 */
const LINK = { sit: ['nod', 'tune', 'book', 'sleep'], nod: ['sleep'] };
for (const [a, all] of Object.entries(LINK)) for (const b of all) MOVES[a + '_' + b] = [MOVES[b][0], 2, (dir, i) => { const j = MOVES[b][2](dir, 0), P = blend(MOVES[a][2](dir, 0).P, j.P, i ? 0.7 : 0.35); if (j.P.L.knee) for (const [g, v] of [['L', 1], ['R', -1]]) P[g] = { ...P[g], knee: v * 6.4 }; return { ...j, P }; }];      // 盘腿：膝盖先倒下去，再收脚
/** 手里要拿东西、要按着东西的动作：每一张都记下右手在哪，贴杯子、书、石子用 */
export const GRIPS = /^(hang|limp|kickair|yank|vault|fly|tap|wave|offer|show|book|sip|polish|toss|snatch|peep|palm|fan|knob|cheer|place|scan|fish|puppet|marvel|climb|scrabble|mount|latch|shin|count|coil|blast)$/;
export const DIRS = (n) => (Array.isArray(n) ? n : N(n).map((k) => (k * 8) / n));
/** 手怎么放：open 张开，fist 攥着，point 伸一根手指，flat 摊平。没写的，提灯的攥着、空着的松着。写成 [空着的右手, 提灯的左手] */
const HANDS = { wave: ['open'], stretch: ['open', 'open'], cheer: ['open', 'fist'], startle: ['open'], nope: ['open', 'open'], balance: ['open'], teeter: ['open'], jack: ['open', 'open'], raise: ['open', 'open'], sidebend: ['open', 'open'], skid: ['open'], skid2: ['open'], land: ['open'], fall: ['open'], dizzy: ['open'], sneeze: ['fist'], tap: ['point'], knob: ['fist'], hang: ['fist'], limp: ['fist'], kickair: ['fist'], yank: ['fist'], fly: ['fist'], vault: ['flat'], push: ['flat', 'flat'], brace: ['flat', 'flat'], tug: ['fist', 'fist'], lean: ['fist', 'fist'], carry: ['flat', 'flat'], hold: ['flat', 'flat'], grab: ['fist'], grabrun: ['fist'], run: ['fist'], fast: ['fist'], dash: ['fist'], jog: ['fist'], clap: ['flat', 'flat'], palm: ['flat'], offer: ['flat'], show: ['flat'], snatch: ['open'], fan: ['flat'], twist: ['fist', 'fist'], place: ['open'], flop: ['open', 'open'], tuck: ['fist', 'fist'], slide: ['open', 'open'] };
/** 一件活：{ P 姿势 } 或者 { old } 样板那张 或者 { cast } */
export const job = (name, dir, i) => { const j = MOVES[name][2](dir, i), h = HANDS[name.replace(/^to_/, '')]; if (!j.P || !h) return j; const give = (a, g) => (a && g && !a.grip ? { ...a, grip: g } : a); return { ...j, P: { ...j.P, free: give(j.P.free, h[0]), lamp: give(j.P.lamp, h[1]) } }; };
const FIX = { legs: true, hem: true, frame: true };
/** 样板那几张，手里先不画灯：和 figure.js 的 shot 一步一步一样，只是拍之前把灯拿开。灯在哪另外记着 */
function plain({ act = 'stand', i = 0, dir = 0, turn = 0, lift = 0, wind = 0 }) {
  const a = (dir * PI) / 4, k = Math.sign(wind) * BLOW[Math.abs(wind)], R = rig({ phase: i / PHASES[act], go: act === 'walk' || act === 'pull' ? 1 : 0, act: act === 'pull' ? 'reach' : act, lamp: true, yaw: a, fix: FIX }), o = { hy: (turn * PI) / 8, hp: lift / 4, bf: k * Math.sin(a), bs: k * Math.cos(a), fix: FIX }, B = hair(body(R, o), R, o), face = (dir * 2 + turn + 32) % 16, at = B.lamp; B.lamp = null;
  let s = finish(photo(B, a), B, a, { fix: FIX }); if (facingOf(face) === 0) { const own = s; B.parts = B.parts.filter((q) => !q.hair); s = outline(overlay(finish(photo(B, a), B, a, { fix: FIX, ink: false }), B, a, face, { ref: own, lift })); }
  s.glow = flat(at, a); s.lampZ = at[1] * Math.sin(0.54) + (at[0] * Math.cos(a) - at[2] * Math.sin(a)) * Math.cos(0.54); return s;
}
/** eyes: false 就是没有眼睛的那一套；bare: true 是手里不画灯、另外告诉你灯该挂在哪（灯自己会晃，见 lantern.js） */
export function shoot(j, eyes = true, bare = false, wear = null) {
  if (j.P?.tip && !j.bald) return tipped(shoot({ ...j, P: { ...j.P, tip: 0 } }, eyes, bare, wear), shoot({ ...j, P: { ...j.P, tip: 0 }, bald: true }, eyes, bare, wear), j.P.tip);
  if (wear) { const q = j.old || j.cast, reach = q && /^(pull|reach)$/.test(q.act), yaw = (j.dir ?? q?.dir ?? 0) * PI / 4; return take(q ? null : j.P, { ...(q ? { ...q, act: reach ? 'stand' : q.act } : { dir: j.dir, turn: j.turn, dark: j.dark, ...(j.bald && { mane: 'none' }) }), bones: reach ? rig({ phase: q.i / PHASES[q.act], go: q.act === 'pull' ? 1 : 0, act: 'reach', lamp: true, yaw, fix: FIX }) : null, eyes, bare, wear }); }      // 穿别的衣服：样板那几张也照同一副骨头重拍
  const s = j.old ? rim(bare ? plain(j.old) : shot(j.old), 'none') : j.cast ? (bare ? take(null, { ...j.cast, bare }) : cast(j.cast)) : take(j.P, { dir: j.dir, turn: j.turn, dark: j.dark, bare, ...(j.bald && { mane: 'none' }) }); return eyes ? s : blind(s);
}
/** 样板那几张里抬着的手在画面上离脚底多远（自己摆的姿势 take 会直接给） */
export function handsOf(j) {
  if (!j.old || !/^(pull|reach)$/.test(j.old.act)) return null; const { act, i, dir } = j.old, yaw = (dir * PI) / 4; return rig({ phase: i / PHASES[act], go: act === 'pull' ? 1 : 0, act: 'reach', yaw, fix: { legs: true } }).arms.map((A) => flat(A.hand, yaw)).map((q) => [q.x, q.y]);
}
