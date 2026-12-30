// 用老一版白模拍出来的角色（少了后来加的动作、图的次序也不一样），放进新的小程序里还能不能好好用：node --test src/cursor/older.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { qichi, fits, LATER } from './brain.js';
const book = JSON.parse(readFileSync(new URL('atlas.json', import.meta.url))), S = 2;
/** 照老样子排一遍：抽掉后来的动作，剩下的图往前挪 */
const older = (drop = LATER) => { const o = { ...book, moves: {}, rects: [], hang: [], lids: {} }; let at = 0; for (const [k, m] of Object.entries(book.moves)) { if (drop.test(k)) continue; const n = (Array.isArray(m.dirs) ? m.dirs.length : m.dirs) * m.n; o.moves[k] = { ...m, at }; o.rects.push(...book.rects.slice(m.at * 6, (m.at + n) * 6)); o.hang.push(...book.hang.slice(m.at * 3, (m.at + n) * 3)); for (let i = 0; i < n; i++) if (book.lids[m.at + i]) o.lids[at + i] = book.lids[m.at + i]; at += n; } const extra = book.hang.length * 2; o.lamps = JSON.parse(JSON.stringify(book.lamps)); const lift = (v) => (typeof v === 'number' && v >= book.hang.length / 3 ? v - book.hang.length / 3 + at : v && typeof v === 'object' ? (Object.keys(v).forEach((k) => (v[k] = lift(v[k]))), v) : v); lift(o.lamps); o.rects.push(...book.rects.slice(extra)); return o; };
test('认得出哪些能用', () => { assert.ok(fits(book, book)); assert.ok(fits(older(), book)); assert.ok(!fits(older(/^walk$/), book)); assert.ok(!fits({}, book)); assert.ok(!fits({ ...book, rects: book.rects.slice(0, 600) }, book)); });
/** 第一次给别人用的那一版有的动作。以后再加新的，要么在这里，要么写进 LATER，不然照老版做的角色会被挡在门外 */
const FIRST = 'balance blow book brace carry cheer clap crouch dash dizzy down fall fan fast fly gaze grab grabrun groove hang hold hopup jack jog kick kickair knob lampup land launch launch2 lean limp look march nod nope offer open palm pant pat peep perch pivot place polish push raise reach read rock rubeye rubhead run scan setdown settle settle2 shake show shuffle sidebend sip sit skid skid2 sleep snatch sneeze stand startle stretch sway swing tap teeter think tiptoe toss tug tune twist vault walk warm wave yank yawn'.split(' ');
test('后来加的动作都写进了 LATER，小程序那边也一样', () => {
  for (const k of Object.keys(book.moves)) assert.ok(FIRST.includes(k) !== LATER.test(k), `「${k}」要写进 LATER（brain.js 和 win/guest_windows.go）`);
  const go = readFileSync(new URL('win/guest_windows.go', import.meta.url), 'utf8').match(/later = regexp\.MustCompile\(`(.*?)`\)/)[1]; assert.equal(LATER.source, go);
});
test('换上老角色：放着不管、滚轮、点名、除夕，都不出错', () => {
  const o = older(), frames = o.hang.length / 3; for (const [seed, more] of [[1, { hour: 22, month: 6, date: 20260630, secs: 80000 }], [2, { hour: 23, month: 12, date: 20261231, secs: 86400 - 60 }], [3, { hour: 12, month: 1, date: 20270101, secs: 43200 }]]) {
    const go = qichi(book, { seed }); go.wear(o, 'nap'); const names = ['bed', 'climb', 'fish', 'shadow', 'newyear', 'view', 'music', 'drink'], win = { id: 1, menu: false, r: [500, 330, 1140, 860] }, did = new Set(); let d;
    for (let t = 0.03; t < 160; t += 0.03) { const w = t > 100 && t < 104; d = go({ now: t, x: 800, y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: w ? 60 : t > 85 && t < 89 ? -60 : 0, box: [0, 0, 1920, 1080], work: [0, 0, 1920, 1032], at: () => win, brisk: true, ...more, secs: more.secs + t, want: t > 110 && Math.abs((t - 110) % 6) < 0.015 ? names[Math.floor((t - 110) / 6)] : null }); did.add(d.doing); assert.ok(Number.isInteger(d.f) && d.f < frames && d.f >= -1, `${t.toFixed(2)} ${d.doing} 第 ${d.f} 张`); }
    for (const n of did) assert.ok(!LATER.test(n) || n.includes('_'), `演了没有的动作 ${n}`); assert.ok(did.size > 8, [...did].join(' '));
  }
});
