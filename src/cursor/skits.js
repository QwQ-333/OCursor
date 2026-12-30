// 小段子：他闲下来做的事，和「定时提醒」那四段。一段戏写成一个 function*，从上往下一句一句演，yield 一次就是过了一小步（brain.js 每一小步叫它一下）。
//   在他自己站的地方演的（HOME_），鼠标一动就收，不耽误跟着光跑；要走开去演的（BREAK_），鼠标爱去哪去哪，他演他的，光自己照样能点，只有鼠标凑到他跟前才收摊让开。
//   要什么东西，就用灯照出来：举着灯画一个框，窗就在那儿了（《阿罗有支彩笔》里的小孩就是这样回家的）。收摊的时候东西散成几点光。
//   台上的东西放在 stage 里：{ art 哪张图（或者一个函数，每一刻自己挑）, l t 左上角在第几格（写 r 就是右边对齐）, a 多实 }，先放的在后面。
import { WIN, DOOR, FINDS, DRIFT, skyAt, seasonOf } from './props.js'; import { arc } from '../moves/legs.js'; import { plays } from './plays.js';

export function theatre({ s, L, M, q, stage, bit, dust, sparks, rnd, grip, hand, hang, hush, plug, pics }) {
  const { min, max, abs, sin, cos, floor, round, hypot, PI, sign, exp } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); }, near = (dt, t) => 1 - exp(-dt / t);
  const X = () => s.bx / s.scale, Y = () => s.by / s.scale, breath = () => floor(s.t / 0.42) % 4, pick = (list) => list[floor(rnd() * list.length)];
  const show = (name, i, k = L.k) => { s.name = name; s.i = clamp(floor(i), 0, M[name].n - 1); s.k = k; };
  /** 举灯：头四张举上去，后面八张是举着不放 */
  const raised = (a) => (a < 0.24 ? a / 0.06 : 4 + (((a - 0.24) / 0.3) % 8));
  // ---------- 台上的东西 ----------
  const put = (art, l, t, o = {}) => { const p = { art, l, t, a: 1, t0: s.t, ...o }; stage.push(p); return p; };
  const fade = (p, to, len = 0.3) => { p.from = p.fl ? p.from + (p.to - p.from) * clamp((s.t - p.ft) / p.fl, 0, 1) : p.a; p.to = to; p.ft = s.t; p.fl = len; return p; };
  const enter = (ps, len) => ps.forEach((p) => { p.a = 0; fade(p, 1, len); });
  /** 收摊：东西淡掉，边上散几点光 */
  const pack = (ps, len = 0.3) => { const all = ps.filter((p) => stage.includes(p)); all.forEach((p) => fade(p, 0, len)); const big = all.reduce((a, p) => { const g = pics[typeof p.art === 'string' ? p.art : p.art(max(0, s.t - p.t0))]; return !a || g.length * g[0].length > a.g.length * a.g[0].length ? { p, g } : a; }, null); if (big) { const { p, g } = big, w = g[0].length, h = g.length, l = p.r !== undefined ? p.r - w : p.l, top = p.b !== undefined ? p.b - h : p.t; for (let i = 0; i < 10; i++) bit(i % 3 ? 'spark1' : 'spark2', l + rnd() * w, top + rnd() * h, { vx: (rnd() - 0.5) * 16, vy: -8 - rnd() * 16, life: 0.4 + rnd() * 0.4 }); } };
  /** 从上面掉下来，弹一下才站稳 */
  const bounce = (a) => (a < 0.15 ? -9 * (1 - (a / 0.15) ** 2) : a < 0.3 ? -2.6 * sin(((a - 0.15) / 0.15) * PI) : 0);

  // ---------- 演戏用的几句话 ----------
  function* during(sec, each) { const t0 = s.t; for (let a = 0; a < sec; a = s.t - t0) { each?.(a); yield; } }
  const stand = (sec, k = L.k) => during(sec, () => show('stand', breath(), k));
  /** 演一遍。back 是倒着演 */
  const play = (name, sec, { k = L.k, back = false, from = 0, to = 1, each } = {}) => during(sec, (a) => { const u = from + (to - from) * (a / sec), n = M[name].n; show(name, floor((back ? 1 - u : u) * n * 0.9999), k); each?.(a); });
  /** 一圈一圈地演。since 是从哪一刻算起的，跟着拍子走的动作都从同一刻算 */
  const loop = (name, sec, len, { k = L.k, since = s.t, each } = {}) => during(sec, (a) => { show(name, (((s.t - since) / len) % 1) * M[name].n, k); each?.(a); });
  /** 左右看：[[往哪边, 抬不抬头, 几秒], …]，一档一档转，不会一下子扭过去 */
  function* look(list) { let side = 0, up = 0, last = -9; for (const [a, b, sec] of list) yield* during(sec, () => { if (s.t - last > 0.09) { last = s.t; if (side !== a) side += sign(a - side); else if (up !== b) up += sign(b - up); } show('look', (side + 3) * 8 + up * 4 + breath(), 0); }); }
  const step = (wx, wy, room = 0, close = true) => { const dt = s.dt; L.step(dt, wx, wy, room, close); s.bx += L.vx * dt * s.scale; s.by += L.vy * dt * s.scale; show(L.name, L.i, L.k); for (const [what, f, k] of L.events) if (what !== 'step' || L.level >= 3) dust(X() + sin((k * PI) / 8) * f, Y() + cos((k * PI) / 8) * f * 0.514, 0, 0, what === 'step' ? 1 : 2, what !== 'step'); };
  /** 走到这儿（真像素） */
  function* go(x, y, speed = 96) { L.look(null); const t0 = s.t, far = hypot(x - s.bx, y - s.by) / s.scale, most = far / min(speed, 60) + 3; while (s.t - t0 < most) { const ex = (x - s.bx) / s.scale, ey = (y - s.by) / s.scale, d = hypot(ex, ey); if (d < 1.6 && L.mode === 'stand') break; const w = d < 1.6 ? 0 : clamp(d * 4.4, 26, speed); step(d ? (ex / d) * w : 0, d ? (ey / d) * w : 0, 0, d < 40); yield; } L.vx = L.vy = 0; if (L.mode !== 'stand') L.set('stand'); s.bx = round(x); s.by = round(y); }
  function* turn(k) { L.look(k); const t0 = s.t; do { step(0, 0); yield; } while ((L.mode !== 'stand' || abs(arc(L.k, k)) > 0.3) && s.t - t0 < 1.5); L.point(k); }
  /** 手里拿着：东西贴在右手上（both 是两只手中间）。返回一个每一刻都要叫一下的函数 */
  const hold = (p, dx = 0, dy = 0, both = false) => { const g = pics[typeof p.art === 'string' ? p.art : p.art(max(0, s.t - p.t0))], [hx, hy] = both ? hand(s.name, s.k, false) : grip(s.name, s.k, s.i); p.l = X() + hx + dx - (g[0].length >> 1); p.t = Y() + hy + dy - (g.length >> 1); };
  /** 灯放下了，就钉在那儿：他后面怎么动，灯都不跟着挪。拿起来之前 lift 一下 */
  const nail = () => { const [lx, ly] = hang(s.name, s.k, s.i); s.put = { x: round(s.bx) / s.scale + lx, y: round(s.by) / s.scale + ly }; }, lift = () => { s.put = null; };
  const note = (x, y) => bit('note', x, y, { vx: (rnd() - 0.5) * 9, vy: -11 - rnd() * 3, life: 1.5, float: true });
  const when = () => [skyAt(q.hour ?? 14, q.month ?? 5), seasonOf(q.month ?? 5)];
  /** 演戏的地方：顺着屏幕最下面那条边，离鼠标不太远；鼠标就在底下的话，往空的那边让开 */
  function* wings(half = 26) { const S = s.scale, b = q.box, y = b ? b[3] - 7 * S : s.by; let x = b ? clamp(s.px, b[0] + half * S, b[2] - half * S) : s.bx; if (b && y - s.py < 100 * S) x = clamp(x + (x - b[0] > b[2] - x ? -1 : 1) * (half + 110) * S, b[0] + half * S, b[2] - half * S); const d = hypot(x - s.bx, y - s.by) / S; yield* go(x, y, clamp(d / 2.6, 66, 230)); s.skit.there = true; }
  /** 风：从 (x, y) 那一块吹进来一点花瓣、叶子、雪 */
  const drift = (season, x, y, w, h, vx = 0) => { const [a, b] = DRIFT[season]; bit(rnd() < 0.5 ? a : b, x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * h, { flip: rnd() < 0.5 ? a : b, vx: vx + (rnd() - 0.5) * 26, vy: 9 + rnd() * 9, life: 2 + rnd() * 1.2, float: true }); };

  // ---------- 开场：不出声，他先困了 ----------
  function* wakeup(again = false) {
    if (s.lying) { const k = s.sitK ?? 2; yield* play('down', 0.45, { k, back: true }); L.point(k); s.lying = false; }
    yield* turn(0); if (again) return yield* look([[0, 1, 0.8]]); yield* play('yawn', 2.1, { k: 0 }); yield* stand(0.25, 0); yield* play('stretch', 2, { k: 0 }); yield* look([[0, 1, 0.9], [0, 0, 0.3]]);
  }

  // ---------- 一、看看外面 ----------
  function* view() {
    yield* wings(28); const [sky, season] = when(), ax = X(), ay = Y(), l = ax - 20, t = ay - 64, ix = l + WIN.x, iy = t + WIN.y; let wide = 2, gust = 0; yield* turn(8);
    // 举灯，拿光画一个框
    const line = put((a) => '_draww' + clamp(1 + floor(a / 0.11), 1, 8), l, t); yield* during(1.05, (a) => { show('lampup', raised(a), 8); if (a > 0.1 && rnd() < s.dt * 16) bit('spark1', ax + (rnd() - 0.5) * 40, t + rnd() * 56, { vy: 8 + rnd() * 10, life: 0.5 }); });
    const cur = (side, late) => () => { const w = s.t - gust; return (w < 1.6 ? side : side + 's') + (wide === 2 ? 0 : floor(((s.t + late) / (w < 1.6 ? 1.1 : 2.3)) * 6) % 6); };
    const set = [put('_shade', ax - 19, ay - 9), put('_sky' + sky, ix, iy)]; set[0].a = 0.25;
    if (sky === 'night') { set.push(put('_moon', ix + 20, iy + 3)); [[4, 5, 0], [12, 3, 1.3], [9, 13, 2.1], [25, 14, 0.7]].forEach(([x, y, late]) => set.push(put(() => ((s.t + late) % 2.6 < 0.3 ? '_star2' : '_star'), ix + x, iy + y))); }
    else if (sky !== 'day') set.push(put('_sun', ix + (sky === 'dusk' ? 5 : 19), iy + 18)); else for (const [x, y, v] of [[1, 5, 0.5], [14, 13, 0.32]]) set.push(put('_cloud', ix + x, iy + y, { slide: v }));
    set.push(put(() => '_leaf' + wide, ix, iy), put(() => '_leafb' + wide, 0, iy, { r: ix + WIN.iw }), put('_frame', l, t), put(cur('_cur', 0), l + 1, t + 2), put(cur('_curb', 0.5), l + 26, t + 2), put('_rod', l - 3, t), put(() => ((s.t / 1.7) % 1 < 0.5 || wide === 2 ? '_pot' : '_pot2'), l + 31, t + 33));
    s.found.slice(-1).forEach((f) => set.push(put('_' + f, l + 1, t + 33))); const lit = put(sky === 'day' ? '_poolw' : '_pool', ax - 22, ay - 8, { a: 0 });
    let there = true; const clear = () => { if (there) pack([...set, lit, line], 0.28); there = false; };
    try {
      const dim = set[0]; enter(set.slice(1), 0.35); fade(dim, 0.25, 0.35); fade(line, 0, 0.5); sparks(ax, t + 30, 10, 60); yield* during(0.45, (a) => show('lampup', raised(0.3 + a), 8));
      // 推开，风一下子进来
      yield* play('open', 0.95, { k: 8, each: (a) => { const w = a < 0.34 ? 2 : a < 0.46 ? 1 : 0; if (w < wide) { wide = w; if (w === 1) { gust = s.t; fade(lit, sky === 'night' ? 0.1 : 0.2, 0.5); } } if (a > 0.36 && rnd() < s.dt * 22) drift(season, ax, ay - 42, 24, 16); if (a > 0.36 && rnd() < s.dt * 16) bit(rnd() < 0.5 ? 'gust' : 'gust2', ax + (rnd() - 0.5) * 30, ay - 30 - rnd() * 24, { vx: (rnd() - 0.5) * 30, vy: 22, life: 0.3 }); } });
      // 趴着看。外头从左边过来一样东西，他的头跟着它转；快飞走了，踮起脚伸手去够，没够着，又趴回去
      nail(); const pass = { night: ['_comet', 0.7, 22, 11], day: ['_plane', 3.4, 19, 5], dusk: ['_bird', 4.4, 26, -6], dawn: ['_bird', 4.4, 26, -4] }[sky], IN = 3.4, OUT = IN + max(1, pass[1] * 0.82); let thing = null; const t0 = s.t;
      const world = () => {
        const a = s.t - t0; if (s.t - gust > 5.2) gust = s.t; if (rnd() < s.dt * (s.t - gust < 1.6 ? 5 : 1.2)) drift(season, ax, ay - 42, 24, 16);
        if (!thing && a > IN) { thing = put(pass[0] === '_bird' ? () => (floor(s.t * 5) % 2 ? '_bird1' : '_bird2') : pass[0], ix, iy + 9); stage.splice(stage.indexOf(thing), 1); stage.splice(stage.indexOf(set.find((p) => p.art === '_frame')), 0, thing); set.push(thing); thing.on = s.t; }
        if (thing && thing.on) { const u = (s.t - thing.on) / pass[1]; thing.l = ix + u * pass[2]; thing.t = iy + 8 + u * pass[3] + (pass[0] === '_comet' ? 0 : sin(u * 9) * 0.8); thing.a = clamp(min(u * 6, (1 - u) * 6), 0, 1); if (u >= 1) { thing.a = 0; thing.on = 0; } }
      };
      const lean = (sec, heads) => during(sec, (a) => { let h = 0; for (const [at, w] of heads) if (a >= at) h = w; show('gaze', h * 8 + (floor((s.t - t0) / 0.4) % 8), 8); world(); }), seen = pass[1];
      yield* lean(OUT, [[0, 0], [1, 1], [2.1, 0], [IN - 0.1, 2], [IN + seen * 0.3, 0], [IN + seen * 0.6, 1]]); yield* loop('tiptoe', 0.9, 0.9, { k: 8, each: world }); yield* lean(sky === 'night' ? 3 : 1.7, [[0, 1], [0.7, 0]]); lift();
      // 转过来，坐上窗台，晃着腿歇一会儿
      yield* turn(0); yield* play('hopup', 0.5, { k: 0, each: (a) => { s.up = 16.5 * soft((a - 0.1) / 0.24); s.by = (ay - s.up) * s.scale; } }); s.up = 16.5; s.by = (ay - s.up) * s.scale;
      yield* loop('perch', 7.6, 1.9, { k: 0, each: (a) => { s.closed = a > 3.6 && a < 6.4; if (a > 1 && rnd() < s.dt * 0.7) note(ax + (rnd() < 0.5 ? -13 : 14), ay - 54); if (s.t - gust > 4.4) gust = s.t; if (rnd() < s.dt * 1.4) drift(season, ax, ay - 46, 26, 12); } });
      yield* play('hopup', 0.34, { k: 0, back: true, each: (a) => { s.up = 16.5 * (1 - soft((a - 0.06) / 0.2)); s.by = (ay - s.up) * s.scale; } }); s.up = 0; s.by = ay * s.scale; dust(ax, ay, 0, 0, 3, false); yield* stand(0.25, 0); clear(); yield* stand(0.4, 0);
    } finally { s.up = 0; clear(); }
  }

  // ---------- 二、听听音乐 ----------
  const BEAT = 0.6;
  function* music() {
    yield* wings(32); const ax = X(), ay = Y(); let on = 0; const pulse = () => on && ((s.t - on) / BEAT) % 1 < 0.36; yield* turn(14); yield* during(0.4, (a) => show('lampup', raised(a), 14));
    let there = true; const clear = () => { if (there) pack(set, 0.28); there = false; }, set = [put('_shade2', ax - 25, ay), put(() => (pulse() ? 'radio1' : 'radio0'), ax - 25, ay - 13, { dy: bounce })]; set[0].a = 0.28; sparks(ax - 16, ay - 6, 9, 60);
    const tune = () => bit('note', ax - 25 + rnd() * 6, ay - 18, { vx: -5 - rnd() * 5, vy: -11 - rnd() * 3, life: 1.5, float: true });      // 音符从收音机左半边飘出来，往外走，不钻进他头发里
    try {
      yield* during(0.55, (a) => { show('lampup', raised(0.3 + a), 14); if (a > 0.14 && a - s.dt <= 0.14) dust(ax - 16, ay + 2, 0, 0, 3, false); });
      // 弯腰拧两下，响了
      yield* play('place', 0.3, { k: 14, from: 0, to: 0.42 }); for (let i = 0; i < 3; i++) { yield* during(0.16, () => show('place', 2, 14)); yield* during(0.16, () => { show('place', 3, 14); }); bit('spark1', ax - 11, ay - 6, { vy: -20, vx: -6, life: 0.3 }); } on = s.t; tune(); yield* play('place', 0.3, { k: 14, from: 0.5, to: 1 });
      const sing = () => { const b = (s.t - on) / BEAT; if (floor(b / 2) !== floor((b - s.dt / BEAT) / 2)) tune(); }, inTime = (n) => ((s.t - on) / BEAT) % n;
      yield* turn(0); yield* look([[-2, 0, 0.8], [0, 0, 0.3]]); yield* play('setdown', 0.62, { k: 0, each: sing }); nail(); yield* during(BEAT * 2 - inTime(2) * BEAT, () => { show('to_groove', 1, 0); sing(); });
      yield* loop('groove', BEAT * 8, BEAT * 2, { k: 0, since: on, each: sing }); yield* loop('clap', BEAT * 6, BEAT, { k: 0, since: on, each: (a) => { sing(); if (((s.t - on) / BEAT) % 1 < s.dt / BEAT) bit('clap1', ax + 0.5, ay - 21, { vy: -6, life: 0.18 }); } });
      yield* loop('groove', BEAT * 4, BEAT * 2, { k: 0, since: on, each: (a) => { s.closed = a > 0.3 && a < 2; sing(); } }); lift(); yield* play('setdown', 0.5, { k: 0, back: true, each: sing });
      // 转一圈，把灯举起来摇
      const spin = BEAT * (3 - inTime(1)); yield* during(spin, (a) => { const e = a / spin; show('shuffle', floor(a * 11) % 4, floor(16 * e * e * (3 - 2 * e)) % 16); sing(); }); yield* loop('sway', BEAT * 8, BEAT * 4, { k: 0, each: (a) => { sing(); if (rnd() < s.dt * 6) bit('spark1', ax + 11 + (rnd() - 0.5) * 6, ay - 36, { vy: -10, vx: (rnd() - 0.5) * 10, life: 0.6 }); } });
      yield* go((ax + 7) * s.scale, ay * s.scale, 40); yield* turn(14); yield* play('down', 0.6, { k: 14, each: sing }); yield* loop('tune', BEAT * 10, BEAT * 2, { k: 14, since: on, each: (a) => { s.closed = a > 1.1 && a < 5; sing(); } }); yield* play('down', 0.4, { k: 14, back: true, each: sing }); yield* go(ax * s.scale, ay * s.scale, 40); yield* turn(14); yield* play('place', 0.7, { k: 14 }); on = 0; yield* stand(0.25, 14); clear(); yield* stand(0.35, 14);
    } finally { clear(); }
  }

  // ---------- 三、出门走走 ----------
  /** 门立起来。返回门上的东西，leaf 是门开到哪（3 关着，1 全开） */
  function* gate(ax, ay, D) { const [sky] = when(), l = ax - 17, t = ay - 64; D.line = put((a) => '_drawd' + clamp(1 + floor(a / 0.1), 1, 8), l, t); yield* D.hold(0.95); D.set = [put('_shade', ax - 19, ay - 7), put(() => (D.leaf === 3 ? '_none' : '_out' + sky), l + DOOR.x, t + DOOR.y), put(() => (D.front ? '_door1' : '_door' + D.leaf), l + DOOR.x, t + DOOR.y), put('_doorway', l, t)]; D.lid = put(() => 'door' + D.leaf, l + DOOR.x, t + DOOR.y, { a: 0 }); enter(D.set.slice(1), 0.3); D.set[0].a = 0; fade(D.set[0], 0.25, 0.3); fade(D.line, 0, 0.45); sparks(ax, ay - 30, 10, 60); }
  const close = (D) => pack([...(D.set ?? []), D.lid, D.line].filter(Boolean), 0.28);
  function* outing() {
    yield* wings(26); const [sky, season] = when(), ax = X(), ay = Y(), D = { leaf: 3, front: false, hold: (sec) => during(sec, (a) => show('lampup', raised(a), 8)) };
    try {
      yield* turn(8); yield* gate(ax, ay, D); yield* D.hold(0.35); yield* turn(0); yield* loop('wave', 1.7, 0.56, { k: 0 }); yield* turn(8);
      yield* play('knob', 0.9, { k: 8, each: (a) => { const w = a < 0.56 ? 3 : a < 0.68 ? 2 : 1; if (w !== D.leaf) { D.leaf = w; if (w === 2) for (let i = 0; i < 5; i++) drift(season, ax, ay - 34, 18, 20); } } });
      yield* go(s.bx, (ay - 7) * s.scale, 34); L.point(8); D.front = true; D.lid.a = 1; for (const w of [2, 3]) { D.leaf = w; yield* stand(0.11, 8); } s.hidden = true; D.front = false; D.lid.a = 0; yield* during(0.4); close(D); D.set = D.line = null; const slit = (D.slit = put('_slit', ax - 11, ay - 3, { a: 0 }));
      // 人在外面。你也出去了，他就等你回来再回来
      const out = s.t, long = s.brisk ? 9 : 80; while (s.t - out < long || ((q.quiet ?? 0) > 45 && s.t - out < 5400)) { slit.a = min(1, (s.t - out) / 0.6) * (0.62 + 0.16 * sin((s.t - out) * 1.7) + 0.06 * sin((s.t - out) * 5.3)); if (rnd() < s.dt * 0.16) drift(season, ax, ay - 2, 16, 1); yield; } fade(slit, 0, 0.5);
      const S = s.scale, b = q.box, y = b ? b[3] - 7 * S : ay * S; let x = b ? clamp(s.px, b[0] + 26 * S, b[2] - 26 * S) : ax * S; if (b && y - s.py < 100 * S) x = clamp(x + (x - b[0] > b[2] - x ? -1 : 1) * 136 * S, b[0] + 26 * S, b[2] - 26 * S); s.bx = round(x); s.by = round(y); const bx = X(), by = Y();
      D.leaf = 3; D.hold = (sec) => during(sec); yield* gate(bx, by, D); yield* during(0.4); s.by = (by - 7) * S; s.hidden = false; L.point(0); L.set('stand'); D.front = true; D.lid.a = 1;
      // 先推开一条缝，探头看一眼，再出来
      D.leaf = 2; yield* look([[2, 0, 0.5], [2, 1, 0.5], [0, 0, 0.3]]); D.leaf = 1; for (let i = 0; i < 4; i++) drift(season, bx, by - 34, 18, 20); D.front = false; D.lid.a = 0; yield* go(s.bx, by * S, 40); D.leaf = 2; yield* stand(0.1, 0); D.leaf = 3; yield* stand(0.25, 0); close(D); D.set = D.line = D.lid = null; yield* stand(0.35, 0);
      const kinds = sky === 'night' && rnd() < 0.4 ? ['wish'] : FINDS[season], fresh = kinds.filter((f) => !s.found.includes(f)); s.gift = pick(fresh.length ? fresh : kinds);
    } finally { s.hidden = false; close(D); if (D.slit && stage.includes(D.slit)) fade(D.slit, 0, 0.3); }
  }
  /** 给你看捡回来的东西：跑到跟前，从背后一下举起来 */
  function* give() {
    const what = s.gift ?? pick(FINDS[when()[1]]); s.gift = null; s.found = [...s.found.filter((f) => f !== what), what].slice(-6); yield* turn(0); const it = put('big' + what, 0, 0, { a: 0 }), g = pics['big' + what], on = () => { const [hx, hy] = grip(s.name, s.k, s.i); it.l = X() + hx - (g[0].length >> 1) - 1; it.t = Y() + hy - g.length + 2; };
    // 从背后变出来，举过头顶，东西比平常大一倍，边上闪两下（学自《塞尔达》捧起宝物、《动物森友会》举起刚抓到的虫）
    try { yield* play('offer', 0.8, { k: 0, each: (a) => { on(); if (a > 0.24) it.a = 1; if (a > 0.34 && a - s.dt <= 0.34) sparks(it.l + (g[0].length >> 1), it.t + (g.length >> 1), 12, 70); } }); yield* loop('show', 3.2, 0.7, { k: 0, each: (a) => { on(); for (const [at, x, y] of [[0.3, -1, 3], [1.2, g[0].length, 6], [2.1, 4, -2]]) if (a > at && a - s.dt <= at) bit('star', it.l + x, it.t + y, { life: 0.4 }); } }); 
      // 送给你：东西飞进光里，不见了，他乐得跳起来
      const w = g[0].length, h = g.length, a0 = it.l, b0 = it.t, a1 = s.px / s.scale - w / 2, b1 = s.py / s.scale - h / 2; yield* during(0.4, (a) => { const u = soft(a / 0.4); show('show', (a / 0.7) * 6, 0); it.l = a0 + (a1 - a0) * u; it.t = b0 + (b1 - b0) * u - 26 * u * (1 - u); it.a = u < 0.75 ? 1 : (1 - u) * 4; if (rnd() < s.dt * 40) bit('spark1', it.l + rnd() * w, it.t + rnd() * h, { vy: 12, life: 0.35 }); }); it.a = 0; fade(it, 0, 0.01); sparks(s.px / s.scale, s.py / s.scale, 12, 80); yield* play('cheer', 0.9, { k: 0 }); } finally { pack([it], 0.2); }
  }

  // ---------- 四、做一套操 ----------
  /** 灯里那朵小火苗跳出来带着他做：它先跳到哪，他就跟到哪。开合跳越跳越快，他跟不上了，一屁股坐下；火苗停在他头上，等他喘匀了，再跳回灯里。
   *  带着做、越来越快、最后跟丢了，学自《节奏天国》一叫一应的编法和《动物森友会》里大家一起做的早操；火苗压扁拉长学自 saint11《Squash》 */
  function* gym() {
    yield* wings(34); const ax = X(), ay = Y(), k = 14; yield* turn(0); let shape = 'wick', py = null; const glow = put('_warm', 0, 0, { a: 0 }), back = put(() => '_wick', 0, 0, { a: 0 }), it = put(() => shape, 0, 0, { a: 0 }), LX = ax + 10, LY = ay - 2;
    /** 火苗的脚在 (x, y)；floor 是它脚下的地在哪，behind 是绕到他身后去了 */
    const at = (x, y, floorY = ay + 2, behind = false, sit = false) => { const v = py === null ? 0 : (y - py) / max(s.dt, 1e-3); py = y; shape = sit ? ((s.t * 1.1) % 1 < 0.5 ? 'wicks' : 'wick') : y > floorY - 0.8 && abs(v) > 20 ? 'wicks' : abs(v) > 74 ? 'wickl' : (s.t * 5) % 2 < 1 ? 'wick' : 'wick2'; const g = pics[shape]; it.l = back.l = x - (g[0].length >> 1); it.t = y - g.length + 1; back.t = y - 7; it.a = behind ? 0 : 1; back.a = behind ? 1 : 0; glow.l = x - 8; glow.t = floorY - 2; glow.a = sit ? 0 : max(0.05, 0.24 - (floorY - y) * 0.004); if (rnd() < s.dt * 5) bit('spark1', x + (rnd() - 0.5) * 5, y - 5, { vy: -12, vx: (rnd() - 0.5) * 8, life: 0.4 }); };
    /** 一节做完，站直，火苗蹦到下一节开头的地方，他再跟上。不这么接，姿势会一下子跳过去 */
    const next = (x0, y0, x1, y1, high, sec) => hop(x0, y0, x1, y1, high, sec, () => show('stand', breath(), 0));
    /** 从一个地方蹦到另一个地方 */
    const hop = (x0, y0, x1, y1, high, sec, each) => during(sec, (a) => { const u = min(1, a / sec); at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 4 * high * u * (1 - u), max(y0, y1)); each?.(a); });
    const set = (name, len, times, lead) => loop(name, len * times, len, { k: 0, each: (a) => { const u = a / len; lead(u % 1, u); } });
    try {
      yield* play('setdown', 0.62, { k: 0 }); nail(); yield* during(0.3, () => show('stand', breath(), 0));
      // 火苗从灯里蹦出来，灯暗了。他转头看着它落地
      s.dark = true; sparks(LX, LY, 8, 50); yield* hop(LX, LY, LX + 10, ay + 2, 22, 0.55, (a) => show('look', (a < 0.12 ? 3 : a < 0.24 ? 4 : 5) * 8 + (a > 0.12 && a < 0.4 ? 4 : 0) + breath(), 0)); yield* hop(LX + 10, ay + 2, LX + 10, ay + 2, 5, 0.3, () => show('look', 5 * 8 + breath(), 0)); yield* hop(LX + 10, ay + 2, ax - 26, ay + 3, 30, 0.8, (a) => show('look', clamp(round(5 - a * 6), 1, 5) * 8 + (a > 0.2 && a < 0.6 ? 4 : 0) + breath(), 0)); yield* look([[-1, 0, 0.1], [0, 0, 0.25]]);
      yield* set('march', 0.92, 3, (u) => { const b = (u * 2) % 1, sd = u < 0.5 ? 0 : 1; at(ax - 26 + (sd ? 1 - b : b) * 7, ay + 3 - 44 * b * (1 - b), ay + 3); });
      yield* next(ax - 26, ay + 3, ax - 19, ay + 3, 9, 0.26); yield* set('raise', 2.6, 1, (u) => { const up = u < 0.15 ? 0 : u < 0.4 ? soft((u - 0.15) / 0.25) : u < 0.56 ? 1 : u < 0.86 ? 1 - soft((u - 0.56) / 0.3) : 0; at(ax - 19 - sin(up * PI) * 6 + up * 5, ay + 3 - up * 58, ay + 3); if (up === 1 && rnd() < s.dt * 9) bit('spark2', it.l + 3 + (rnd() - 0.5) * 12, it.t + 4, { vy: 14, life: 0.5 }); });
      yield* next(ax - 19, ay + 3, ax + 2, ay - 48, 5, 0.32); yield* set('sidebend', 2.8, 1, (u) => { const w = sin(u * 2 * PI), e = clamp(w * 1.5, -1, 1), th = e * 1.15; at(ax + 2 + sin(th) * 27, ay - 14 - cos(th) * 34, ay + 3); });
      yield* next(ax + 2, ay - 48, ax, ay - 1, 2, 0.28); yield* set('twist', 1.7, 2, (u) => { const th = u * 2 * PI + PI / 2; at(ax + cos(th) * 25, ay - 10 + sin(th) * 9, ay + 4 + sin(th) * 6, sin(th) < 0); });
      // 越跳越快
      yield* next(ax, ay - 1, ax - 25, ay + 3, 14, 0.32); let ph = 0; yield* during(6, (a) => { ph += s.dt / (0.84 - 0.5 * min(1, a / 5.4)); show('jack', (ph % 1) * M.jack.n, 0); const b = (ph * 2) % 1; at(ax - 25, ay + 3 - (30 + a * 9) * b * (1 - b), ay + 3); if (a > 3.2 && rnd() < s.dt * 7) { const w = rnd() < 0.5 ? -1 : 1; bit('drop', ax + w * 13, ay - 33 + rnd() * 4, { vx: w * (20 + rnd() * 18), vy: -20, g: 170, life: 0.45 }); } });
      // 跟丢了：脚下一绊，坐在地上
      L.point(k); yield* during(0.2, () => { show('teeter', (s.t * 16) % M.teeter.n, k); at(ax - 25, ay + 3, ay + 3); }); yield* play('down', 0.34, { k, each: (a) => { at(ax - 25, ay + 3, ay + 3); if (a > 0.22 && a - s.dt <= 0.22) { dust(ax, ay, 0, 0, 6, true); for (const [x, vx] of [[-7, -24], [6, 22]]) bit('star', ax + x, ay - 34, { vx, vy: -24, g: 90, life: 0.5 }); } } });
      const pant = (a) => { show('sit', ((a / 0.86) % 1) * M.sit.n, k); s.closed = (a / 0.86) % 1 < 0.45; if (rnd() < s.dt * 2.6) bit('drop', ax + 14, ay - 25, { vx: 14, vy: -16, g: 150, life: 0.45 }); if ((a / 0.86) % 1 < s.dt / 0.86) bit('puff2', ax - 6, ay - 17, { vx: -9, vy: -2, life: 0.6 }); }, headTop = ay - 33, headX = ax - 1; let t0 = s.t;
      yield* during(0.9, (a) => { pant(s.t - t0); at(ax - 25, ay + 3, ay + 3); }); yield* hop(ax - 25, ay + 3, ax - 17, ay + 2, 7, 0.32, () => pant(s.t - t0)); yield* during(0.35, () => { pant(s.t - t0); at(ax - 17, ay + 2, ay + 2); }); yield* hop(ax - 17, ay + 2, headX, headTop, 18, 0.5, () => pant(s.t - t0)); yield* during(2.7, () => { pant(s.t - t0); at(headX, headTop + 1, headTop + 1, false, true); });
      // 喘匀了，站起来，火苗顶在头上一起升上去，跳回灯里，灯亮了
      s.closed = false; yield* play('down', 0.42, { k, back: true, each: (a) => at(headX, headTop + 1 - 12 * soft(a / 0.36), headTop, false, true) }); yield* turn(0); yield* hop(ax + 1, ay - 45, LX, LY, 12, 0.6, () => show('look', 4 * 8 + 4 + breath(), 0)); it.a = back.a = glow.a = 0; s.dark = false; sparks(LX, LY, 12, 70); yield* look([[1, 0, 0.35], [0, 0, 0.15]]); lift(); yield* play('setdown', 0.5, { k: 0, back: true }); yield* play('cheer', 0.9, { k: 0 }); yield* stand(0.3, 0);
    } finally { s.dark = false; pack([it, back, glow].filter((p) => p.a > 0.02), 0.2); for (const p of [it, back, glow]) if (stage.includes(p) && p.to !== 0) { p.a = 0; fade(p, 0, 0.01); } }
  }

  // ---------- 平常的小事 ----------
  /** 坐下看书。stay：看完接着坐，过会儿就看困了 */
  function* read(stay = false) {
    const k = s.side < 0 ? 14 : 2; yield* turn(k); yield* play('down', 0.6, { k }); let page = 0; const it = put(() => (page ? 'bookturn' : 'bookup'), 0, 0, { a: 0 }), on = () => hold(it, 0, 0, true);
    try { yield* loop('book', 0.5, 4.4, { k, each: on }); fade(it, 1, 0.15); yield* loop('book', 4.4 * 4, 4.4, { k, each: (a) => { const u = (a / 4.4) % 1; page = u > 0.6 && u < 0.78; on(); } }); fade(it, 0, 0.15); if (stay) { s.sitK = k; s.staySit = true; } else yield* play('down', 0.36, { k, back: true }); } finally { pack([it], 0.15); }
  }
  function* drink() {
    yield* turn(0); const it = put('cup', 0, 0), on = () => hold(it, 0, -2), steam = () => rnd() < s.dt * 2.6 && bit(rnd() < 0.5 ? 'steam1' : 'steam2', it.l - 4, it.t - 1, { vx: -5, vy: -7, life: 0.9, float: true });
    try { sparks(X() - 5, Y() - 20, 5, 30); for (let i = 0; i < 2; i++) { yield* play('sip', 2.8, { k: 0, each: (a) => { on(); steam(); if (a > 2.05 && a - s.dt <= 2.05) bit('puff2', X() + 1, Y() - 25, { vy: 3, vx: 4, life: 0.7 }); } }); yield* during(1.6, () => { show('sip', 0, 0); on(); steam(); }); } } finally { pack([it], 0.2); }
  }
  function* shine() { yield* turn(0); yield* loop('polish', 3.1, 0.62, { k: 0, each: (a) => { if (rnd() < s.dt * 1.4) bit('spark1', X() + 5 + rnd() * 4, Y() - 24 + rnd() * 6, { vy: -9, life: 0.4 }); } }); yield* during(1.5, (a) => { show('lampup', raised(a), 0); if (a > 0.3 && a - s.dt <= 0.3) bit('star', X() + 8, Y() - 36, { life: 0.5 }); }); }
  function* juggle() {
    yield* turn(0); const it = put('orange', 0, 0);
    try {
      for (let n = 0; n < 4; n++) { const last = n === 3, high = last ? 24 : 13 + n * 3, from = [0, 0]; yield* during(last ? 0.62 : 1, (a) => { const u = (a - 0.12) / 0.64; show('toss', min(a, 0.99) * 12, 0); if (u < 0 || u >= 1) { hold(it, -1, -3); if (u < 0) { from[0] = it.l; from[1] = it.t; } } else { it.t = from[1] + 3 * u - high * 4 * u * (1 - u); it.l = from[0] + (last ? u * 9 : 0); } }); }
      // 最后一下抛歪了，砸在自己头上，弹到地上滚走
      const top = it.t, l = it.l; yield* during(0.12, (a) => { show('toss', 6, 0); it.t = top + (Y() - 47 - top) * min(1, (a / 0.12) ** 2); }); for (const [x, vx] of [[-8, -26], [1, 22], [-4, -4]]) bit('star', X() + x, Y() - 47, { vy: -30, g: 100, vx, life: 0.42 }); const t0 = s.t, y0 = it.t; const roll = () => { const a = s.t - t0, y = y0 - 26 * a + 190 * a * a; it.l = l - 12 * a - 12 * min(a, 0.9) ** 2; it.t = min(Y() - 5, y); if (a > 1.1 && it.to !== 0) fade(it, 0, 0.35); };
      s.closed = true; yield* during(0.2, () => { show('land', 1, 0); roll(); }); s.closed = false; yield* during(0.12, () => { show('land', 3, 0); roll(); }); yield* loop('rubhead', 2, 0.5, { k: 0, each: (a) => { s.closed = a < 0.9; roll(); } }); yield* look([[-2, 0, 0.9], [0, 0, 0.6], [0, 1, 0.8]]);
    } finally { pack([it], 0.2); }
  }
  /** 夜里来一只萤火虫：头跟着它转，一把抓住，凑近看，再放走 */
  function* firefly() {
    yield* turn(0); const ax = X(), ay = Y(), fly = put(() => ((s.t * 0.9) % 1 < 0.6 ? 'glow' : 'bug'), 0, 0), at = (a) => { const u = a / 5.2, r = 34 - 20 * u; return [ax - 9 + cos(a * 1.5) * r * (1 - 0.35 * u), ay - 40 - sin(a * 2.3) * 9 + (1 - u) * 6]; }; const spot = ([x, y]) => { const g = pics[fly.art()]; fly.l = x - (g[0].length >> 1); fly.t = y - (g.length >> 1); return x; };
    try {
      let side = 0, last = 0; const watch = (x, up) => { const w = clamp(round((x - ax) / 9), -3, 3); if (s.t - last > 0.09) { last = s.t; side += sign(w - side); } show('look', (side + 3) * 8 + (up ? 4 : 0) + breath(), 0); }; yield* during(5.2, (a) => watch(spot(at(a)), a > 1));
      const end = at(5.2); yield* play('snatch', 0.46, { k: 0, each: (a) => { if (a < 0.11) spot(end); else { const [hx, hy] = grip('snatch', 0, s.i); spot([ax + hx, ay + hy]); if (a - s.dt < 0.11) sparks(ax + hx, ay + hy, 6, 30); } } });
      yield* during(0.9, (a) => { show('peep', (a / 0.9) * 6, 0); const [hx, hy] = grip('peep', 0, s.i); spot([ax + hx, ay + hy - 1]); }); const from = [fly.l + 2, fly.t + 2]; yield* during(1.9, (a) => { show('peep', 6 + (a / 1.9) * 8, 0); spot([from[0] - a * 9 + sin(a * 5) * 3, from[1] - a * a * 11 - a * 5]); }); fade(fly, 0, 0.5); yield* loop('wave', 1.68, 0.56, { k: 0, each: (a) => { spot([from[0] - (1.9 + a) * 9, from[1] - (1.9 + a) ** 2 * 11 - (1.9 + a) * 5]); } });
    } finally { pack([fly], 0.2); }
  }
  /** 白天飞来一只蝴蝶，停在他头上；他一动不敢动 */
  function* butterfly() {
    yield* turn(0); const ax = X(), ay = Y(); let still = false; const fly = put((a) => (still ? ((a * 0.8) % 1 < 0.7 ? 'fly3' : 'fly2') : ['fly1', 'fly2', 'fly3', 'fly2'][floor(a * 12) % 4]), 0, 0), at = (x, y) => { fly.l = x - 3; fly.t = y - 2 + (still ? 0 : [-1, 0, 1, 0][floor((s.t - fly.t0) * 12) % 4]); }; let side = -3, last = 0;
    try {
      const watch = (x, up) => { const w = clamp(round((x - ax) / 9), -3, 3); if (s.t - last > 0.09) { last = s.t; side += sign(w - side); } show('look', (side + 3) * 8 + (up ? 4 : 0) + breath(), 0); };
      yield* during(4, (a) => { const u = soft(a / 4), x = ax - 46 + 51 * u + sin(a * 2.6) * 7 * (1 - u), y = ay - 30 - 8 * u - abs(sin(a * 3.1)) * 11 * (1 - u); at(x, y); watch(x, a > 1.4); }); still = true; at(ax + 5, ay - 38); yield* during(3.4, () => show('look', 3 * 8 + 4, 0)); still = false;
      yield* during(2.6, (a) => { const x = ax + 5 + a * a * 8, y = ay - 38 - a * 9 - abs(sin(a * 3)) * 6; at(x, y); watch(x, true); if (a > 2 && fly.to !== 0) fade(fly, 0, 0.5); });
    } finally { pack([fly], 0.2); }
  }
  /** 秋天落一片叶子在头上，他抖掉 */
  function* fallen() {
    yield* turn(0); const ax = X(), ay = Y(), leaf = put((a) => (floor(a * 4.4) % 2 ? 'maple2' : 'maple'), 0, 0); leaf.a = 0; fade(leaf, 1, 0.3);
    try { yield* during(2.6, (a) => { const u = a / 2.6; leaf.l = ax + 1 + sin(a * 3.2) * 10 * (1 - u * u); leaf.t = ay - 92 + 49 * u; show('look', (3 + clamp(round((leaf.l - ax) / 5), -1, 1)) * 8 + 4 + breath(), 0); }); leaf.art = 'maple'; leaf.l = ax + 1; leaf.t = ay - 43; yield* look([[0, 1, 1.2], [1, 1, 0.5]]); const t0 = s.t, l = leaf.l, t = leaf.t; yield* during(0.9, (a) => { const n = a < 0.62 ? [2, 4, 2, 4, 3, 3][min(5, floor(a / 0.1))] : 3; show('look', n * 8 + breath(), 0); leaf.l = l + a * 17; leaf.t = min(ay - 6, t - 26 * a + 100 * a * a); }); yield* look([[2, 0, 0.8], [0, 0, 0.4]]); } finally { pack([leaf], 0.3); }
  }
  /** 头顶飘来一朵小云：雨天下几滴雨，冬天下一会儿雪。他伸手去接 */
  function* reach(rain) {
    yield* turn(0); const ax = X(), ay = Y(), sky = put('cloud', ax - 40, ay - 68); sky.a = 0; fade(sky, 1, 0.5); let next = s.t + 0.8, mine = 0;
    const pour = () => { sky.l = ax - 18 + 0.6 * sin((s.t - sky.t0) * 1.1); if (s.t > next) { next = s.t + (rain ? 0.09 : 0.24) * (0.6 + rnd()); const x = sky.l + 2 + rnd() * 14, y = sky.t + 8, land = ay + (rnd() - 0.5) * 4; bit(rain ? 'rain1' : rnd() < 0.5 ? 'snow1' : 'snow2', x, y, { vy: rain ? 118 : 17, vx: rain ? 0 : (rnd() - 0.5) * 4, life: rain ? (land - y) / 118 : 3, float: !rain, drop: rain }); } };
    try {
      yield* during(1, (a) => { sky.l = ax - 40 + 22 * soft(a); show('look', (a < 0.5 ? 2 : 3) * 8 + 4 + breath(), 0); }); yield* during(6, (a) => { const q0 = (a / 1.5) % 1; show('palm', q0 * 6, 0); pour(); const [hx, hy] = grip('palm', 0, s.i), e = s.t - mine, x = ax + hx, y = ay + hy; if (q0 < s.dt / 1.5) { mine = s.t; bit(rain ? 'rain1' : 'snow2', x, y - (rain ? 28 : 20), { vy: rain ? 112 : 26, life: rain ? 0.25 : 0.75 }); } if (rain && e > 0.25 && e - s.dt <= 0.25) for (const v of [-24, 24]) bit('spill', x, y - 1, { vx: v, vy: -28, g: 200, life: 0.24 }); });
      fade(sky, 0, 0.9); yield* during(1.1, (a) => { sky.l = ax - 18 + 16 * a * a; show('look', (a < 0.5 ? 3 : 4) * 8 + 4 + breath(), 0); }); yield* look([[0, 0, 0.6]]);
    } finally { pack([sky], 0.3); }
  }
  /** 冬天：团一个雪球，再摞一个，插上树枝。举灯凑近了看，雪人被灯烤化了一截，他赶紧把灯藏到身后 */
  function* snowman() {
    const k = 2; yield* turn(0); const ax = X(), ay = Y(), mx = ax + 25, it = put('snow2', mx, ay, { a: 0 }), shade = put('_shade2', mx - 10, ay - 1, { a: 0 }); let next = s.t, kept = false; const flakes = () => { if (s.t > next) { next = s.t + 0.2 + rnd() * 0.2; bit(rnd() < 0.5 ? 'snow1' : 'snow2', ax - 30 + rnd() * 70, ay - 74, { vy: 21, vx: (rnd() - 0.5) * 5, life: 3.2, float: true }); } }, set = (art) => { it.art = art; const g = pics[art]; it.l = mx - (g[0].length >> 1); it.t = ay + 3 - g.length; };
    const pat = (n, sec, art) => during(sec, (a) => { show('place', (a / 0.17) % 2 < 1 ? 2 : 3, k); flakes(); if (rnd() < s.dt * 16) bit('snow1', mx + (rnd() - 0.5) * 12, ay - 2 - rnd() * 6, { vx: (rnd() - 0.5) * 30, vy: -18, g: 90, life: 0.4 }); if (a > sec * 0.55 && it.art !== art) { set(art); it.a = 1; } });
    try {
      yield* during(1.5, (a) => { show('look', (a < 0.5 ? 2 : a < 1 ? 3 : 4) * 8 + 4 + breath(), 0); flakes(); }); yield* turn(k); fade(shade, 0.22, 0.8); yield* play('place', 0.24, { k, from: 0, to: 0.38, each: flakes }); yield* pat(3, 0.7, 'ball2'); yield* pat(3, 0.8, 'ball'); yield* pat(3, 1, 'man'); sparks(mx, ay - 8, 7, 40); yield* play('place', 0.3, { k, from: 0.5, to: 1, each: flakes });
      yield* during(0.4, () => { show('stand', breath(), k); flakes(); });
      // 怕它冷，把灯搁在它旁边，抬头冲它笑一下。灯是热的
      let wet = 0; const melt = (a) => { if (a > 1.0 && it.art === 'man') set('man1'); if (a > 1.8 && it.art === 'man1') set('man2'); if (a > 0.5 + wet * 0.42) bit('drop', mx + (wet++ % 2 ? 6 : -6), ay - 7, { vy: 4, g: 60, life: 0.4 }); };
      yield* turn(0); yield* play('setdown', 0.62, { k: 0, each: flakes }); nail(); kept = true; yield* turn(k); yield* during(2.2, (a) => { show('stand', breath(), k); s.closed = a > 0.25 && a < 1.3; flakes(); melt(a); }); s.closed = false;
      bit('bang', ax + 9, ay - 46, { vy: -16, life: 0.6 }); yield* play('startle', 0.36, { k, each: flakes }); yield* during(0.3, () => { show('stand', breath(), k); flakes(); }); yield* turn(0); lift(); kept = false; yield* play('setdown', 0.4, { k: 0, back: true, each: flakes }); yield* turn(k); yield* during(1.2, () => { show('stand', breath(), k); flakes(); }); yield* turn(0); yield* look([[0, 0, 0.8]]);
    } finally { s.closed = false; if (kept) lift(); pack([it], 0.4); if (stage.includes(shade)) fade(shade, 0, 0.3); }
  }
  function* fanning() { yield* turn(0); const it = put(() => (s.i % 2 ? 'fan2' : 'fan1'), 0, 0), on = () => { hold(it, -2, -3); }; try { yield* loop('fan', 3.6, 0.42, { k: 0, each: (a) => { on(); if (rnd() < s.dt * 2) bit('gust2', X() + 2, Y() - 30, { vx: 26, vy: -2, life: 0.25 }); } }); } finally { pack([it], 0.15); } }
  /** 终章那身：举起灯，灯里的光排成一串飞出来，绕着他从脚边转到头顶，再一粒一粒钻回灯里 */
  function* orbit() {
    yield* turn(0); const N = 18, ps = [], done = [], wick = () => (s.hook ? [X() + s.hook.sx, Y() + s.hook.sy + 6] : [X() + 9, Y() - 38]); let from = 0;
    try {
      yield* during(6.4, (a) => {
        show('lampup', raised(a), 0); if (a < 0.42) return; const [lx, ly] = wick(); if (!from) from = Math.atan2((ly - Y() + 22) / 0.36, lx - X());
        for (let i = 0; i < N; i++) {
          const u = a - 0.45 - i * 0.05, back = a - 4.3 - i * 0.075; if (u < 0 || done[i]) continue; const p = (ps[i] ??= put('spark2', lx, ly)), big = i < 4 ? 'spark2' : 'spark1';
          const g = soft(u / 0.8) * (1 - soft(back / 0.55)), th = from + u * 3.1, x = X() + cos(th) * 20, y = Y() - 14 - min(u, 4) * 5.4 + sin(th) * 6.5; p.art = (sin(th) < 0 && g > 0.6 ? '_' : '') + big; p.a = i > 12 ? 0.55 : 1; const o = pics[p.art].length >> 1; p.l = lx + (x - lx) * g - o; p.t = ly + (y - ly) * g - o;
          if (i === 0 && rnd() < s.dt * 9) bit('spark1', p.l + 1, p.t + 1, { vy: 6, g: 14, life: 0.5 }); if (back > 0.55) { done[i] = true; fade(p, 0, 0.05); if (i % 3 === 0) sparks(lx, ly, 3, 24); }
        }
      }); bit('star', wick()[0], wick()[1], { life: 0.4 }); yield* look([[0, 0, 0.5]]);
    } finally { pack(ps.filter((p) => p && p.a > 0), 0.2); }
  }
  /** 过年那身：在灯上点着一根仙女棒，举过头顶画圈；烧完了，看看手里那截黑的 */
  function* sparkler() {
    yield* turn(0); const it = put('stick', 0, 0, { a: 0 }); let lit = false, tip = null; const TILT = [0, 0, 1, 2, 3, 3, 2, 1];
    const on = (n) => { const [hx, hy] = grip(s.name, 0, s.i), art = ['stick', 'stickl', 'stick', 'stickr'][n]; it.art = art; const g = pics[art], w = g[0].length; it.l = X() + hx - (n === 1 ? w - 1 : n === 3 ? 0 : w >> 1); it.t = Y() + hy - g.length; tip = [n === 1 ? it.l : n === 3 ? it.l + w - 1 : it.l + (w >> 1), it.t]; };
    const glow = put(() => ['bloom1', 'bloom2', 'bloom3'][floor(s.t * 16) % 3], 0, 0, { a: 0 }), burn = (thick) => { if (!lit) { glow.a = 0; return; } glow.a = 1; const g = pics[glow.art()]; glow.l = tip[0] - (g[0].length >> 1); glow.t = tip[1] - (g.length >> 1); if (rnd() < s.dt * 60) bit('spark1', tip[0], tip[1], { life: 0.55 }); for (let i = 0; i < 2; i++) if (rnd() < s.dt * thick) { const w = rnd() * 2 * PI, v = 26 + rnd() * 34; bit('spark1', tip[0], tip[1], { vx: cos(w) * v, vy: sin(w) * v, g: 60, life: 0.16 + rnd() * 0.3 }); } };
    try {
      yield* during(0.7, () => { show('offer', 2, 0); on(0); if (!it.fl && !it.a) fade(it, 1, 0.15); }); lit = true; bit('star', tip[0], tip[1], { life: 0.3 }); yield* during(0.6, () => { show('offer', 2, 0); on(0); burn(40); });
      yield* loop('wave', 5.2, 1.04, { k: 0, each: () => { on(floor(s.i / 2) === 0 ? 1 : floor(s.i / 2) === 2 ? 3 : 2); burn(52); } }); yield* during(0.9, (a) => { show('wave', 0, 0); on(1); burn(30 * (1 - a / 0.9)); }); lit = false; glow.a = 0; bit('puff2', tip[0], tip[1] - 1, { vy: -9, life: 0.8, float: true });
      yield* during(1.6, (a) => { show('offer', 2 + (a > 0.8 ? 0 : 0), 0); on(0); if (rnd() < s.dt * 2) bit('steam1', tip[0], tip[1] - 1, { vy: -8, life: 0.7, float: true }); }); fade(it, 0, 0.2); yield* look([[0, 1, 0.8], [0, 0, 0.3]]);
    } finally { pack([it, glow].filter((p) => p.a > 0), 0.2); if (stage.includes(glow)) fade(glow, 0, 0.05); }
  }
  /** 恐龙那身：回头看见自己有条尾巴，追着它转圈，越追越快；转晕了，站稳了，再悄悄回头看一眼，它还在 */
  function* chase() {
    yield* turn(0); const S = s.scale, x0 = s.bx, y0 = s.by, R = 5, N = 48; let run = 0; const at = (k) => { const w = (k * PI) / 8; s.bx = round((x0 / S + R * (1 - cos(w))) * S); s.by = round((y0 / S + R * sin(w) * 0.514) * S); };
    try {
      yield* look([[3, 0, 0.9], [0, 0, 0.12], [-3, 0, 0.8]]); yield* play('startle', 0.3, { k: 0 });
      yield* during(3.3, (a) => { const u = a / 3.3, k = N * u ** 1.75; run += s.dt * (9 + 13 * u); at(k); show(u < 0.4 ? 'jog' : u < 0.72 ? 'run' : 'fast', run % 12, round(k) % 16); if (u > 0.4 && rnd() < s.dt * 9) dust(X() - sin((k * PI) / 8) * 4, Y() - cos((k * PI) / 8) * 2, 0, 0, 1); });
      at(0); s.stars = 1; yield* loop('dizzy', 1.9, 1.4, { k: 0 }); s.stars = 0; yield* stand(0.5, 0); yield* look([[-1, 0, 0.3], [-3, 0, 1], [0, 0, 0.3]]); yield* loop('nope', 1.1, 0.95, { k: 0 });
    } finally { s.stars = 0; s.bx = x0; s.by = y0; }
  }
  function* eyes() { yield* turn(0); yield* play('yawn', 1.5, { k: 0, to: 0.72 }); yield* loop('rubeye', 2.4, 0.8, { k: 0 }); yield* look([[0, 0, 0.5], [0, 1, 0.9]]); }
  /** 出远门的时候：掏出小望远镜，左边扫一遍，右边扫一遍，看见什么了，再抽长一截凑近看 */
  function* far() {
    // 头转到哪一档（左二、左一、正、右一、右二），镜筒是哪张、离手多远
    const AT = [['scope2l', -10, -6], ['scope1l', -7, -6], ['scope0', -4, -7], ['scope1', 1, -7], ['scope2', 0, -7]]; yield* turn(0); let n = 2, long = false, last = s.t; const it = put('scope0', 0, 0, { a: 0 }), on = () => { const [art, dx, dy] = AT[n], [hx, hy] = grip('scan', 0, s.i); it.art = long ? 'scope3' : art; it.l = X() + hx + dx; it.t = Y() + hy + dy; };
    const sweep = (to, sec) => during(sec, () => { if (n !== to && s.t - last > 0.17) { last = s.t; n += sign(to - n); } show('scan', [4, 2, 0, 6, 8][n] + (floor(s.t / 0.9) % 2), 0); on(); }), glint = (x) => bit('star', it.l + x, it.t + 1, { life: 0.35 });
    try { yield* sweep(2, 0.25); fade(it, 1, 0.12); yield* sweep(2, 0.4); yield* sweep(0, 1.1); glint(1); yield* sweep(0, 0.5); yield* sweep(4, 1.5); long = true; on(); glint(16); yield* sweep(4, 1.5); long = false; yield* sweep(3, 0.4); fade(it, 0, 0.15); yield* look([[2, 0, 0.7], [3, 1, 0.9], [0, 0, 0.4]]); } finally { pack([it], 0.15); }
  }
  /** 你走开了一会儿又回来：先愣一下，再使劲挥手 */
  function* hello() { yield* turn(0); yield* play('startle', 0.3, { k: 0 }); yield* loop('wave', 1.68, 0.42, { k: 0 }); yield* play('cheer', 0.9, { k: 0 }); }

  /** 上床睡觉、爬窗口、钓鱼、手影，在 plays.js 里 */
  const more = plays({ s, q, L, stage, bit, dust, sparks, rnd, grip, pics, put, fade, pack, during, stand, show, play, loop, look, go, turn, nail, note, when, breath, raised, soft, clamp, X, Y, hang, hush, plug, bounce });
  /** 名字 → [怎么演, 什么时候能演]。away 是要走开去演的 */
  const BREAKS = ['view', 'music', 'outing', 'gym'], away = { view, music, outing, gym }, home = { read, book: () => read(true), drink, shine, juggle, firefly, butterfly, fallen, rain: () => reach(true), snow: () => reach(false), snowman, fanning, orbit, sparkler, chase, eyes, far, bed: more.bed, roof: more.roof, climb: more.climb, fish: more.fish, shadow: more.shadow, newyear: more.newyear, dim: more.dim, give, hello };
  const night = () => /night|dusk/.test(when()[0]), can = { firefly: () => when()[0] === 'night' && when()[1] !== 'winter', butterfly: () => when()[0] === 'day' && /spring|summer/.test(when()[1]), fallen: () => when()[1] === 'autumn', snow: () => when()[1] === 'winter', snowman: () => when()[1] === 'winter', shadow: night };
  /** 每一段要用到的新动作。用老一版白模拍出来的角色没有这些，那几段就不演，别的照旧 */
  const NEED = { bed: 'flop tuck lie roll squat', climb: 'climb scrabble mount', roof: 'climb scrabble mount', fish: 'climb scrabble mount fish', shadow: 'squat marvel puppet scoot', newyear: 'count coil blast greet admire', dim: 'rattle dazzle coil blast' };
  /** 散场：台上还剩什么，一律淡掉。每段戏自己会收，这里兜底：画框画到一半被打断的那种 */
  const strike = () => { for (const p of stage) if (!p.fl || p.to) fade(p, 0, 0.3); };
  return { strike, BREAKS, away, home, can: (n, named = false) => (NEED[n] ?? '').split(' ').every((m) => !m || M[m]) && (s.eve > 26 || n === 'newyear') && (named || !can[n] || can[n]()) && (!more.can[n] || more.can[n]()), wakeup };
}
