// 「定时提醒」的钟走得对不对：node --test src/cursor/rest.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { qichi } from './brain.js';
const book = JSON.parse(readFileSync(new URL('atlas.json', import.meta.url))), BREAK = /^(view|music|outing|gym)$/;
/** 一个人坐在电脑前：hand(t, 上一刻的他) 说鼠标这一刻在哪、多久没人碰了。返回演过的每一段：[哪一段, 从几秒, 到几秒, 都做了什么] */
function sit(len, hand, more = {}) {
  const go = qichi(book), log = []; let was = '', d = null;
  for (let i = 1; i <= len * 20; i++) { const t = i / 20; d = { ...go({ now: t, x: 800, y: 400, scale: 2, buttons: 0, kind: 'arrow', box: [0, 0, 1920, 1080], hour: 14, month: 5, rest: 3600, ...more, ...hand(t, d) }) }; if (d.scene !== was) { if (was) log[log.length - 1][2] = t; if (d.scene) log.push([d.scene, t, 1e9, new Set()]); was = d.scene; } if (was) log[log.length - 1][3].add(d.doing); }
  return log;
}
/** 平常用电脑的样子：动两秒，停四秒，手一直没离开 */
const busy = (t) => { const u = t % 6, at = u < 2 ? t : t - u + 2; return { x: 800 + Math.round(300 * Math.sin(at * 3)), y: 400 + Math.round(120 * Math.cos(at * 2)), quiet: Math.max(0, u - 2) }; }, breaks = (log) => log.filter((e) => BREAK.test(e[0]));
test('关着就一直不演', () => assert.equal(breaks(sit(3 * 3600, busy, { rest: 0 })).length, 0));
test('一小时到了，等手停下来，打哈欠、伸懒腰，再走开去演', () => { const [e] = breaks(sit(3700, () => ({ quiet: 1 }))); assert.ok(e[1] >= 3600 && e[1] < 3601); for (const n of ['yawn', 'stretch', 'gaze', 'perch']) assert.ok(e[3].has(n), n); });
test('手一直不停，他就一直等', () => assert.equal(breaks(sit(3900, (t) => ({ x: 800 + Math.round(300 * Math.sin(t * 3)), quiet: 0 }))).length, 0));
test('一直在忙：打了两回哈欠都被打断，隔两分钟再来，第三回自己走开去演，不再等你', () => { const all = breaks(sit(3900, busy)); assert.deepEqual(all.map((e) => e[0]), ['view', 'view', 'view']); assert.ok(all[0][2] - all[0][1] < 2.5 && all[1][1] - all[0][2] > 110 && all[1][1] - all[0][2] < 130); assert.ok(!all[2][3].has('yawn') && all[2][3].has('perch')); assert.ok(all[2][3].has('hopup') && all[2][2] - all[2][1] > 22); });
test('起来过五分钟，从头算；回来他打招呼', () => { const log = sit(7100, (t) => (t < 3000 ? busy(t) : t < 3400 ? { quiet: t - 3000 } : { quiet: 1 })); assert.ok(log.some((e) => e[0] === 'hello' && e[1] >= 3400 && e[1] < 3404)); const b = breaks(log); assert.equal(b.length, 1); assert.ok(b[0][1] >= 7000 && b[0][1] < 7004); });
test('演到一半鼠标凑过去，他收摊，过五分钟再来一回同一段的下一段', () => { let t0 = 0; const all = breaks(sit(4100, (t, d) => { if (d && BREAK.test(d.scene) && !t0) t0 = t; const on = t0 && t > t0 + 11 && t < t0 + 16; return on ? { x: d.x + Math.round(6 * Math.sin(t * 9)), y: d.y - 50, quiet: 0 } : { quiet: 1 }; })); assert.ok(all[0][2] - all[0][1] < 13, '没收'); const gap = all[1][1] - all[0][2]; assert.ok(gap > 295 && gap < 310, `隔了 ${gap} 秒`); });
test('他还没走开、你就动起来了：他照样走开去演', () => { let t0 = 0; const all = breaks(sit(3700, (t, d) => { if (d && BREAK.test(d.scene) && !t0) t0 = t; return t0 && t > t0 + 6.2 && t < t0 + 9 ? { x: 800 + Math.round(200 * Math.sin((t - t0 - 6.2) * 3)), quiet: 0 } : { quiet: 1 }; })); assert.ok(all[0][3].has('perch')); });
test('四段轮着来，演完再过一小时', () => { const b = breaks(sit(4 * 3600 + 700, () => ({ quiet: 1 }), { brisk: true })); assert.deepEqual(b.map((e) => e[0]), ['view', 'music', 'outing', 'gym']); for (let i = 1; i < 4; i++) assert.ok(Math.abs(b[i][1] - b[i - 1][2] - 3600) < 12, `${b[i][1] - b[i - 1][2]}`); });
test('鼠标藏起来（全屏、看视频）的时候不演，回来再补上', () => { const [e] = breaks(sit(3900, (t) => ({ away: t > 3500 && t < 3800, quiet: 1 }))); assert.ok(e[1] > 3800 && e[1] < 3806); });
test('出门的时候你也起来走走，他等你回来才回来', () => { const log = sit(900, (t) => ({ want: Math.abs(t - 2) < 0.01 ? 'outing' : null, quiet: t < 700 ? t : t - 700 }), { rest: 0 }), o = log.find((e) => e[0] === 'outing'), g = log.find((e) => e[0] === 'give'); assert.ok(o[2] > 700 && o[2] < 712, `${o[2]}`); assert.ok(g && g[1] < o[2] + 12 && g[3].has('show'), '没给你看捡了什么'); });
test('没人理他，照旧会坐下、打瞌睡、睡着', () => { const go = qichi(book), did = {}; for (let t = 0; t < 240; t += 0.05) { const d = go({ now: t, x: 800, y: 400, scale: 2, buttons: 0, kind: 'arrow', box: [0, 0, 1920, 1080], hour: 14, month: 5, quiet: t }); did[d.doing] ??= t; } for (const n of ['sit', 'nod', 'sleep']) assert.ok(did[n] < 190, `${n} ${did[n]}`); });
