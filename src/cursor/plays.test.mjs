// 小段子演到一半被打断，会不会出错、会不会留下东西没收：node --test src/cursor/plays.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { qichi } from './brain.js';
const book = JSON.parse(readFileSync(new URL('suits/nap.json', import.meta.url))), FRAMES = book.rects.length / 6, S = 2;
/** 一个有种子的随机数 */
const dice = (n) => () => { n = (n + 0x6d2b79f5) >>> 0; let t = n; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DUST = /^(puff|spark|z|zz|snow|note|star|bang|drop|streak|leaf|petal|heart|mote|q$|_star)/, STANDS = /^(stand|look|settle|crouch|brace|peep)$/;
/** 一扇窗口开在鼠标底下，上头够他坐 */
const WIN = { id: 1, menu: false, r: [500, 330, 1140, 860] }, at = (x, y) => (x >= WIN.r[0] && x < WIN.r[2] && y >= WIN.r[1] && y < WIN.r[3] ? WIN : null);
/** 叫他演 name，hand(t) 说这一刻鼠标怎么动。每一刻都查：图号在不在、位置是不是数、道具画不画得出来 */
function watch(name, len, hand, { seed = 7, hour = 21, month = 12, wear = 'nap', dt = 1 / 50 } = {}) {
  let clean = 0; const go = qichi(book, { seed }), seen = {}, log = []; go.wear?.(book, wear); let d = null;
  for (let t = dt; t < len; t += dt) {
    const h = hand(t, d); d = go({ now: t, x: 800, y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: 0, box: [0, 0, 1920, 1080], work: [0, 0, 1920, 1032], hour, month, at, want: Math.abs(t - 0.5) < dt / 2 ? name : null, ...h });
    const say = `${name} ${t.toFixed(2)} 秒 ${d.doing}`; assert.ok(Number.isInteger(d.f) && d.f >= (d.doing === 'out' ? -1 : 0) && d.f < FRAMES, `${say}：没有第 ${d.f} 张`); assert.ok(Number.isFinite(d.x + d.y), `${say}：位置不是数`); for (const b of d.bits) assert.ok(Array.isArray(b[0]) || typeof b[0] === 'string', `${say}：道具画不出来`), assert.ok(Number.isFinite(b[1] + b[2]) && b[3] >= 0 && b[3] < 1.001, `${say}：道具 ${b}`);
    seen[d.doing] ??= t; if (STANDS.test(d.doing) && d.bits.every((b) => DUST.test(b[0]))) clean = t; if (log[log.length - 1]?.[1] !== d.doing) log.push([t, d.doing]);
  }
  return { seen, log, d, clean };
}
/** 停手以后，有没有哪一刻是好好站着、东西全收了的（飘着的灰和火星不算） */
const still = ({ clean, d }, from, what) => assert.ok(clean > from, `${what}：停手以后一直没收拾干净，还剩 ${d.bits.map((b) => b[0]).join(' ')}，在 ${d.doing}`);
const HOME = 'yawn stretch gaze listen drink sing offer juggle firefly butterfly fallen shine dance snowman'.split(' ');
test('上床：躺下、拉被子、睡着；轻轻挪，他蒙头赖床，不起来', () => {
  const { seen, d } = watch('bed', 30, (t) => (t > 16 && t < 16.4 ? { x: 800 + Math.round((t - 16) * 30) } : { x: t >= 16.4 ? 812 : 800 })); for (const n of ['lampup', 'flop', 'tuck', 'lie']) assert.ok(seen[n], n); assert.match(d.doing, /^(lie|roll)$/);
});
test('上床：一把拽走，他马上跟上来，被子收得干干净净', () => {
  for (const from of [3, 6, 8, 9.2, 12, 20]) { const w = watch('bed', from + 7, (t) => ({ x: t < from ? 800 : Math.min(1400, 800 + Math.round((t - from) * 3200)) })); assert.ok(Math.abs(w.d.x - 1400) < 260, `${from} 秒拽走，他停在 ${w.d.x}`); still(w, from + 0.5, `${from} 秒拽走`); }
});
test('上床：点一下、滚个不停，都会醒', () => {
  for (const w of [(t) => ({ buttons: t > 14 && t < 14.1 ? 1 : 0 }), (t) => ({ wheel: t > 14 && t < 16 && Math.round(t * 50) % 5 === 0 ? 120 : 0 })]) { const { log } = watch('bed', 20, w); assert.ok(log.some(([t, n]) => t > 14 && t < 16.4 && !/^(lie|roll|tuck)$/.test(n)), '没醒'); }
});
test('睡到该起来动一动了，自己醒，把被子推开', () => {
  const go = qichi(book), did = []; go.wear(book, 'nap'); let d; for (let t = 0.05; t < 80; t += 0.05) { d = go({ now: t, x: 800, y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: 0, box: [0, 0, 1920, 1080], hour: 14, month: 5, rest: 40, quiet: 1, brisk: true, want: Math.abs(t - 1) < 0.02 ? 'bed' : null }); if (did[did.length - 1] !== d.doing) did.push(d.doing); }
  const i = did.indexOf('lie'), j = did.findIndex((n, q) => q > i && n === 'squat'); assert.ok(i > 0 && j > i, did.join(' ')); assert.ok(did.slice(j).some((n) => /stretch|yawn|gaze|groove|perch/.test(n)), did.slice(j).join(' '));
});
test('滚轮滚得又快又久：往下坐滑梯，往上爬绳；停了就下来，东西收干净', () => {
  for (const [w, n] of [[120, 'slide'], [-120, 'shin']]) { const o = watch(null, 10, (t) => ({ wheel: t > 1 && t < 4 && Math.round(t * 50) % 6 === 0 ? w : 0 })); assert.ok(o.seen[n] > 1.4 && o.seen[n] < 3, `${n} ${o.seen[n]}`); still(o, 4.6, n); }
  const { seen } = watch(null, 8, (t) => ({ wheel: t > 1 && t < 5 && Math.round(t * 50) % 40 === 0 ? 120 : 0 })); assert.ok(!seen.slide, '慢慢滚不该坐滑梯');
});
test('坐在滑梯上、挂在绳上的时候把光拖走，他松手就追', () => { for (const w of [120, -120]) for (const from of [2.2, 2.6, 3]) { const o = watch(null, from + 3.4 /* 再久他就闲下来，自己走开去玩了 */, (t) => ({ wheel: t > 1 && t < from && Math.round(t * 50) % 6 === 0 ? w : 0, x: t < from ? 800 : Math.min(1300, 800 + Math.round((t - from) * 2600)) })); assert.ok(Math.abs(o.d.x - 1300) < 40); still(o, from + 0.6, '拖走'); } });
test('每一段都随手打断二十回：不出错，也不留东西', () => {
  const AWAY = ['newyear', 'climb', 'roof', 'fish', 'shadow', 'chase', 'far', 'view', 'music', 'outing', 'gym'], all = [...HOME, 'bed', 'eyes', 'give', 'hello', 'dim', ...AWAY]; let n = 0;      // 走开去演的那几段，鼠标在别处动不算打断，要凑到他身上；倒数要点到他身上；他出了门就碰不着了，等他自己回来
  for (const name of all) for (let seed = 1; seed <= 20; seed++) {
    const rnd = dice(seed * 97 + name.length), cut = 1 + rnd() * 26, how = Math.floor(rnd() * 5), away = AWAY.includes(name), back = cut + (away ? 4 : 1.2); let tx = 300 + rnd() * 1300, ty = 200 + rnd() * 700;
    const o = watch(name, back + 8, (t, was) => { if (t < cut) return {}; if (away && t < back) { tx = was.x + 8 * Math.sin(t * 20); ty = was.y - 50; return { x: Math.round(tx), y: Math.round(ty), buttons: (how === 2 || name === 'newyear') && Math.round(t * 30) % 8 === 0 ? 1 : 0 }; } const u = Math.min(1, (t - cut) / 0.5), x = Math.round(800 + (tx - 800) * u), y = Math.round(420 + (ty - 420) * u); if (t < back) return how === 0 ? { x, y } : how === 1 ? { x, y, buttons: 1 } : how === 2 ? { x, y, buttons: t < cut + 0.1 ? 1 : 0 } : how === 3 ? { x, y, wheel: Math.round(t * 50) % 5 ? 0 : 120 } : { x, y, kind: 'text' }; return { x: Math.round(tx), y: Math.round(ty) }; }, { seed, dt: 1 / 30 });
    if (o.d.doing !== 'out') still(o, back, `${name} 第 ${seed} 回，${cut.toFixed(1)} 秒用第 ${how} 种办法打断`); n++; }
  assert.equal(n, all.length * 20);
});
/** 从除夕还剩 left 秒开始走表。hand(剩几秒, 上一张) 说这一刻鼠标怎么动 */
function eve(left, len, hand = () => ({}), { date = 20261231, seed = 7, first = null } = {}) {
  const go = qichi(book, { seed }), log = [], says = [], lift = []; go.wear(book, 'nap'); let d = null, most = 0; const next = date === 20261231 ? 20270101 : date + 1;
  for (let t = 0.02; t < len; t += 0.02) { const T = left - t; d = go({ now: t, x: 800, y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: 0, box: [0, 0, 1920, 1080], work: [0, 0, 1920, 1032], hour: T > 0 ? 23 : 0, month: 12, date: T > 0 ? date : next, secs: T > 0 ? 86400 - T : -T, quiet: t < 5 ? 0 : 1, want: first && Math.abs(t - 0.4) < 0.01 ? first : null, ...hand(T, d) }); most = Math.max(most, d.bits.length); if (d.doing === 'count' && T > 3.4) lift[Math.round(T)] = Math.max(lift[Math.round(T)] ?? 0, d.shadow[1] - d.y); if (log[log.length - 1]?.[1] !== d.doing) log.push([T, d.doing]); for (const b of d.bits) { const m = /^_[gh](\d)$/.exec(b[0]); if (m && T > 0) says.push([T, +m[1]]); } }
  return { log, says, d, most, lift, at: (n) => log.find((l) => l[1] === n)?.[0], times: (n) => log.filter((l) => l[1] === n).length };
}
test('除夕：数字跟着真的钟走，零点整跳起来，过了零点不再拜一回年', () => {
  for (const [date, seed] of [[20261231, 7], [20270205, 3], [20280125, 5]]) {
    const o = eve(40, 75, undefined, { date, seed }); for (const [T, n] of o.says) if (T < 9 && T > 0.05) assert.ok(n === Math.ceil(T) || n === Math.ceil(T) + 1, `还剩 ${T.toFixed(2)} 秒，天上写着 ${n}`); for (let n = 1; n <= 9; n++) assert.ok(o.says.some((q) => q[1] === n), `没数 ${n}`);
    assert.ok(o.at('blast') <= 0.001 && o.at('blast') > -0.06, `跳起来的时候是零点后 ${-o.at('blast')} 秒`); assert.equal(o.times('blast'), 1); assert.equal(o.times('greet') + o.times('wave') > 0, true); assert.ok(o.most <= 80, `一刻画了 ${o.most} 样东西`);
  }
});
test('除夕：一下比一下跳得高，影子一直在地上', () => { const { lift } = eve(30, 28); for (let n = 10; n > 4; n--) assert.ok(lift[n - 1] > lift[n], `${n} 跳了 ${lift[n]}，${n - 1} 跳了 ${lift[n - 1]}`); assert.ok(lift[4] >= 8, `${lift[4]}`); });
test('除夕：手上正做着什么、睡着了，到点都会自己放下来数', () => { for (const first of ['bed', 'drink', 'shadow', 'sleep', 'nod', 'sit', 'read']) for (const left of [16, 34]) { const o = eve(left, left + 3, undefined, { first }); assert.ok(o.at('blast') <= 0.001 && o.at('blast') > -0.06, `${first} ${left}：${o.log.map((l) => l[1]).join(' ')}`); } });
test('除夕：鼠标随便动，他接着数；数完追上去。点到他身上就停', () => {
  const o = eve(16, 45, (T) => ({ x: T > 8 ? 800 : Math.min(1500, 800 + Math.round((8 - T) * 600)), y: 420 })); assert.ok(o.at('blast') <= 0.001); assert.ok(Math.abs(o.d.x - 1500) < 40, `停在 ${o.d.x}`);
  const c = eve(16, 22, (T) => ({ buttons: T < 5 && T > 4.9 ? 1 : 0 })); assert.equal(c.at('blast'), undefined); assert.ok(!c.d.bits.some((b) => /^_(night|g|h|f)/.test(b[0])), c.d.bits.map((b) => b[0]).join(' '));
});
test('正忙着动鼠标就不打扰；元旦头一回歇下来，拜一回年，只拜一回', () => {
  const o = eve(14, 18, (T, d) => ({ x: 800 + Math.round(200 * Math.sin(T * 3)) })); assert.equal(o.at('blast'), undefined);
  const go = qichi(book); go.wear(book, 'nap'); let n = 0, was = ''; for (let t = 0.02; t < 90; t += 0.02) { const d = go({ now: t, x: 800 + (t > 40 && t < 41 ? Math.round((t - 40) * 300) : t >= 41 ? 300 : 0), y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: 0, box: [0, 0, 1920, 1080], hour: 10, month: 1, date: 20270101, secs: 36000 + t }); if (d.scene === 'newyear' && was !== 'newyear') n++; was = d.scene; } assert.equal(n, 1);
});
/** 在笔记本上：power(t) 是没插电还剩百分之几，插着电是 -1。鼠标每十五秒挪一下，免得他睡着。lamp 记的是每一刻灯是平常（0）、大亮（1）还是灭着（2） */
function laptop(len, power, hand = (t) => ({ x: 800 + 40 * (Math.floor(t / 15) % 2) })) {
  const go = qichi(book), starts = [], lamp = []; go.wear(book, 'nap'); let was = ''; for (let t = 0.02; t < len; t += 0.02) { const d = go({ now: t, x: 800, y: 420, scale: S, buttons: 0, kind: 'arrow', wheel: 0, box: [0, 0, 1920, 1080], hour: 10, month: 5, quiet: 1, power: power(t), ...hand(t) }); if (d.scene === 'dim' && was !== 'dim') starts.push(t); was = d.scene; if (d.lamp) lamp.push([t, Math.floor((d.lamp.f - book.lamps.at) / (2 * book.lamps.n))]); }
  return { starts, share: (a, b, n) => { const l = lamp.filter(([t]) => t >= a && t < b); return l.filter((x) => x[1] === n).length / l.length; } };
}
test('笔记本快没电了：灯跟着暗；等你停下来才摇给你看，剩两成一回、剩一成一回；插上电黑一下就大亮，然后照旧', () => {
  const o = laptop(150, (t) => (t < 10 ? 60 : t < 76 ? 18 : t < 130 ? 9 : -1), (t) => (t < 20 ? { x: 800 + Math.round(200 * Math.sin(t * 3)) } : { x: 800 + 40 * (Math.floor(t / 15) % 2) }));
  assert.equal(o.starts.length, 2, `演了 ${o.starts}`); assert.ok(o.starts[0] > 21 && o.starts[0] < 40 && o.starts[1] > 76, `演了 ${o.starts}`); assert.equal(o.share(0, 10, 2), 0); const a = o.share(40, 70, 2), b = o.share(100, 130, 2); assert.ok(a > 0.04 && a < 0.35 && b > 0.5 && b < 0.95, `两成的时候暗着 ${a.toFixed(2)}，一成的时候 ${b.toFixed(2)}`); /* 小闪电落进灯里的那一下是黑的，接着大亮 */ assert.ok(o.share(130.03, 130.22, 2) > 0.9); assert.ok(o.share(130.3, 131.4, 1) > 0.95); assert.equal(o.share(134, 150, 2), 0);
});
test('台式机、插着电的时候，灯从来不暗；刚开头就被打断的，过一会儿再摇一回', () => {
  for (const p of [-1, 21, 100]) { const o = laptop(60, () => p); assert.equal(o.starts.length, 0); assert.equal(o.share(0, 60, 2), 0); }
  let first = 0; const o = laptop(120, () => 15, (t) => ({ x: 800 + (t > 3 && t < 4 ? Math.round((t - 3) * 300) : t >= 4 ? 300 : 0) + (t > 60 && Math.floor(t / 15) % 2 ? 40 : 0) })); assert.equal(o.starts.length, 2, `演了 ${o.starts}`); first = o.starts[0]; assert.ok(first < 3 && o.starts[1] - first > 44);
});
