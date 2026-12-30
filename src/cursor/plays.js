// 第二批小段子：上床睡觉、爬上窗口、坐在窗口上钓鱼、晚上拿灯比手影、跨年倒数。规矩和 skits.js 开头写的一样，一段戏一个 function*；道具在 toys.js，动作在 ../moves/antics.js。
import { BED, QUILT, RODS, REEL, FLIPS } from './toys.js'; import { FIRE, fete } from './fest.js';

export function plays({ s, q, L, stage, bit, dust, sparks, rnd, grip, pics, put, fade, pack, during, stand, show, play, loop, look, go, turn, nail, note, when, breath, raised, soft, clamp, X, Y, hang, hush, plug, bounce }) {
  const { min, max, abs, sin, floor, ceil, round, hypot, PI } = Math, mid = (a, b, u) => a + (b - a) * u, at = (p, x, y) => { const g = pics[typeof p.art === 'string' ? p.art : p.art()]; p.l = round(x) - (g[0].length >> 1); p.t = round(y) - (g.length >> 1); };
  /** 往上抛一样东西：从 a 到 b，中间拱起 high 格 */
  const arch = (a, b, high, u) => [mid(a[0], b[0], u), mid(a[1], b[1], u) - 4 * high * u * (1 - u)];
  const once = (a, t) => a >= t && a - s.dt < t;

  // ---------- 上床睡觉 ----------
  /** 举灯在脚底下画一个框，铺盖冒出来，把他顶得跳一下；灯搁在枕头边，往后一倒，把被子拽到下巴底下。睡熟了翻身、做梦。
   *  你轻轻挪一下鼠标，他把被子往头上一蒙，再赖五分钟；你一把拽走，被子掀飞，人弹起来就追 */
  function* bed() {
    const S = s.scale, k = s.skit, ax = X(), ay = Y(); let top = 'quilt_0', there = true, how = 0, t0 = 0, dream = [];
    const mat = put('_bed', ax - BED.x, ay - BED.y, { a: 0 }), line = put((a) => '_drawb' + clamp(1 + floor((a - 2) / 0.09), 1, 8), ax - BED.x, ay - BED.y, { a: 0 }), quilt = put(() => top, ax - (QUILT.w >> 1), 0, { b: ay + QUILT.foot + 1, a: 0 }), [NX, NY] = [ax + 15, ay - 14], [hx, hy] = hang('setdown', 0, 7), stool = put('stool', round(NX + hx) - 6, round(NY + hy) + 8, { a: 0 });
    const clear = () => { if (there) pack([mat, quilt, line, stool, ...dream].filter((p) => p.a > 0.02 || p.fl), 0.3); for (const p of [mat, quilt, line, stool]) if (stage.includes(p) && !p.fl) fade(p, 0, 0.01); there = false; };
    /** 睡着的样子：吸气、呼气。返回这一口气吸到几成，被子跟着鼓 */
    const lie = (open = false) => { const i = floor(((s.t - t0) / 3.4) * 8) % 8; show('lie', (how ? (how > 0 ? 8 : 16) : 0) + i, 0); s.closed = !open; return [0, 0, 1, 2, 2, 2, 1, 0][i]; }, cover = () => { top = 'quilt' + (how ? (how > 0 ? 'r' : 'l') : '') + lie(); };
    function* till(sec, each) { const a0 = s.t; while (s.t - a0 < sec && !k.alarm) { each(s.t - a0); yield; } }
    try {
      if (s.lying) { const d = s.sitK ?? 2; yield* play('down', 0.5, { k: d, back: true }); L.point(d); s.lying = false; } yield* turn(0); yield* play('yawn', 1.7, { k: 0 });
      line.t0 = s.t - 2; line.a = 1; yield* during(0.86, (a) => { show('lampup', raised(a), 0); if (a > 0.1 && rnd() < s.dt * 18) bit('spark1', ax + (rnd() - 0.5) * 38, ay - BED.y + rnd() * BED.h, { vy: -8 - rnd() * 8, life: 0.5 }); });
      for (const p of [mat, quilt]) { p.a = 1; p.t0 = s.t; p.dy = (a) => (a < 0.05 ? 2 : a < 0.11 ? -1 : 0); } fade(line, 0, 0.4); sparks(ax, ay - 4, 10, 80); stool.a = 1; stool.t0 = s.t; stool.dy = (a) => (a < 0.08 ? 6 : a < 0.16 ? -3 : a < 0.24 ? -1 : 0); sparks(NX + hx, NY + hy + 10, 5, 40);
      yield* during(0.3, (a) => { show('startle', (a / 0.3) * 4, 0); s.up = 9 * sin(PI * min(1, a / 0.29)); s.by = round((ay - s.up) * S); }); s.up = 0; s.by = round(ay * S); mat.t0 = s.t; mat.dy = (a) => (a < 0.07 ? 1 : 0); yield* play('land', 0.28, { k: 0, from: 0.2 });
      // 灯搁在床头的凳子上
      yield* go(NX * S, NY * S, 46); yield* turn(0); yield* play('setdown', 0.5, { k: 0 }); nail(); yield* go(ax * S, ay * S, 46); yield* turn(0); yield* stand(0.16, 0);
      // 往后一倒，枕头里蹦出几根毛
      s.perched = true; yield* play('flop', 0.68, { k: 0, each: (a) => { if (once(a, 0.33)) { mat.t0 = s.t; mat.dy = (e) => (e < 0.08 ? 1 : 0); dust(ax, ay + 1, 0, 0, 4, true); for (let i = 0; i < 3; i++) bit(i % 2 ? 'snow1' : 'snow2', ax + (i - 1) * 9 + rnd() * 4, ay - 19 - rnd() * 4, { vx: (i - 1) * 5, vy: -9 - rnd() * 5, g: 8, life: 1.7 + rnd() * 0.6, float: true }); } } });
      yield* play('tuck', 1.1, { k: 0, each: (a) => { const u = a / 1.1; top = 'quilt_' + clamp(floor((u - 0.3) / 0.16), 0, 3); } });
      t0 = s.t; yield* during(0.7, (a) => { top = 'quilt' + lie(a < 0.24 || (a > 0.32 && a < 0.6)); }); s.dark = true; k.deep = true;
      let kickAt = s.t + 3.4 + rnd() * 1.6, turnAt = s.t + 7 + rnd() * 2, zAt = s.t + 1.4, dreamAt = s.t + 11, gone = 0;
      const wisp = () => { if (s.t > zAt && !dream.length) { zAt = s.t + 1.7; bit(rnd() < 0.5 ? 'z' : 'zz', ax + (how < 0 ? -9 : 9), ay - 27, { vx: how < 0 ? -5 : 5, vy: -9, life: 2.2, float: true }); } };
      const forget = () => { dream.forEach((p) => fade(p, 0, 0.25)); dream = []; dreamAt = s.t + 14 + rnd() * 8; };
      while (!k.alarm && !k.leave) {
        if (k.nudge) {      // 再睡五分钟
          hush(); if (dream.length) forget(); const x0 = ax - (QUILT.w >> 1); for (const n of ['quilt_4', 'quilt_5']) yield* till(0.07, () => { lie(); top = n; });
          while (!k.alarm && !k.leave && s.t - k.nudge < 3.4) { const b = lie(); top = 'hood' + b; quilt.l = x0 + (s.t - k.nudge < 0.4 && floor(s.t * 14) % 2 ? 1 : 0); wisp(); yield; } quilt.l = x0; if (k.alarm || k.leave) break;
          // 等了一会儿没动静，被子拉下来一点，睁开眼瞄一眼，接着睡
          k.nudge = 0; for (const n of ['quilt_5', 'quilt_4']) yield* till(0.18, () => { lie(true); top = n; }); how = 0; yield* till(1.3, (a) => { top = 'quilt' + lie(a < 1 && !(a > 0.5 && a < 0.6)); }); turnAt = max(turnAt, s.t + 5); continue;
        }
        if (s.t > turnAt) { const to = how ? 0 : rnd() < 0.5 ? 1 : -1, w = to || how; if (dream.length) forget(); const lump = 'quilt' + (w > 0 ? 'r' : 'l'), at0 = s.t; quilt.t0 = at0; quilt.dy = (a) => -[0, 1, 2, 2, 2, 1, 1, 0][min(7, floor(a / 0.085))]; yield* till(0.1, () => { lie(); top = 'quilt2'; }); for (const j of how ? [2, 1, 0] : [0, 1, 2]) yield* till(0.125, () => { show('roll', (w > 0 ? 0 : 3) + j, 0); s.closed = true; top = j > 1 ? lump + '2' : j ? 'quiltk' + (w > 0 ? 1 : 0) : 'quilt2'; }); how = to; t0 = s.t; turnAt = s.t + 11 + rnd() * 8; continue; }
        // 睡着了还在跑：被窝里蹬两脚
        if (!how && s.t > kickAt) { for (const [n, sec] of [['quiltk0', 0.11], ['quilt1', 0.08], ['quiltk1', 0.11], ['quilt1', 0.1], ['quiltk0', 0.13]]) yield* till(sec, () => { lie(); top = n; wisp(); }); kickAt = s.t + 6 + rnd() * 3; turnAt = max(turnAt, s.t + 1.5); continue; }
        // 做梦：梦见捡回来的东西。没捡过，就梦见一颗星
        if (!dream.length && s.t > dreamAt && how >= 0) { const what = s.found.length ? s.found[floor(rnd() * s.found.length)] : 'wish', cloud = put('dream', ax + 11, ay - 57, { a: 0 }), g = pics['_' + what], it = put(what, ax + 22 - (g[0].length >> 1), ay - 49 - (g.length >> 1), { a: 0, dy: (a) => (a % 1.8 < 0.9 ? 0 : -1) }); hush(); dream = [put('dream1', ax + 7, ay - 36, { a: 0 }), put('dream2', ax + 9, ay - 42, { a: 0 }), cloud, it]; dream.forEach((p, i) => { p.a = 0; fade(p, 1, 0.2 + i * 0.22); }); gone = s.t + 6; }
        if (dream.length && s.t > gone) forget(); cover(); wisp(); yield;
      }
      s.closed = false; hush(); if (dream.length) forget();
      if (k.alarm) {      // 一把拽走：被子掀飞，人弹起来
        s.dark = false; how = 0; const w = s.px > s.bx ? -1 : 1; bit('bang', ax + 9, ay - 38, { vy: -16, life: 0.6 }); top = 'quilt0'; quilt.t0 = s.t; quilt.dx = (a) => w * 90 * a; quilt.dy = (a) => -120 * a + 300 * a * a; fade(quilt, 0, 0.45); sparks(ax, ay - 12, 6, 70); yield* play('flop', 0.16, { k: 0, back: true, from: 0.45 }); return;
      }
      // 该起来动一动了：自己醒，坐起来，把被子推到脚底下
      s.dark = false; yield* play('tuck', 0.8, { k: 0, back: true, to: 0.7, each: (a) => { top = 'quilt_' + clamp(3 - floor(a / 0.2), 0, 3); } }); yield* play('squat', 0.55, { k: 0, back: true });
    } finally { s.up = 0; s.perched = false; s.closed = false; s.dark = false; clear(); }
  }
  /** 地方够不够铺床：左右、脚底下都要留着 */
  const room = () => { const b = q.box, S = s.scale; return !b || (s.bx - 24 * S > b[0] && s.bx + 34 * S < b[2] && s.by - 60 * S > b[1] && s.by + 13 * S < b[3]); };

  // ---------- 窗口顶上 ----------
  /** 旁边有窗口的上沿：跑过去坐在边上晃腿（窗口顶上当屋檐坐，是 Shimeji 那一路桌宠的老本行） */
  const ledge = () => { const S = s.scale, b = q.box; if (!q.at || !b) return null; const w = q.at(s.px, s.py); if (!w || w.menu) return null; const [l, t, r, d] = w.r; if (t - 52 * S < b[1] || r - l < 90 * S) return null; const x = clamp(s.px + (s.px - l > r - s.px ? -40 : 40) * S, l + 24 * S, r - 24 * S), on = q.at(x, t + 3 * S), above = q.at(x, t - 14 * S); return on && on.id === w.id && !(above && above.id === w.id) && hypot(x - s.bx, t - s.by) < 420 * S ? { x, y: t, l, r, d, id: w.id } : null; };
  /** 手扒着窗沿的时候，脚底在沿底下几格 */
  const REACH = 40;
  /** 从底下爬上去：头一下站远了，够不着，掉下来；往前挪两步，再蹿，扒住，蹬两下，翻上去 */
  function* climb(e) {
    const S = s.scale, y0 = round(e.y + REACH * S), y1 = y0 + 8 * S; yield* go(e.x, y1, 150); yield* turn(8); yield* stand(0.25, 8);
    yield* during(0.24, () => show('climb', 0, 8)); s.floor = y1; yield* during(0.2, (a) => { show('climb', 1, 8); s.up = 3; s.by = round(y1 - 3 * S * sin((a / 0.2) * PI)); }); for (const w of [-8, 8]) bit('spark1', X() + w, y1 / S - 40, { vy: 14, life: 0.3 }); yield* during(0.08, () => show('fall', 1, 8)); s.up = 0; s.by = y1; s.floor = null; dust(X(), y1 / S, 0, 0, 4, true); yield* play('land', 0.36, { k: 8 }); yield* stand(0.4, 8);
    yield* go(e.x, y0, 30); yield* turn(8); yield* during(0.3, () => show('climb', 0, 8)); s.up = 3; s.floor = y0; yield* during(0.1, () => show('climb', 1, 8)); bit('sillH', X(), e.y / S, { life: 0.42, glow: true }); sparks(X() - 8, e.y / S, 3, 30); sparks(X() + 8, e.y / S, 3, 30); yield* during(0.2, (a) => show('climb', a < 0.09 ? 2 : 3, 8));
    yield* loop('scrabble', 1.55, 0.62, { k: 8, each: () => { if (rnd() < s.dt * 9) bit('puff1', X() + (rnd() - 0.5) * 8, Y() - 9 - rnd() * 6, { vy: 26, life: 0.35 }); } }); s.floor = null; yield* play('mount', 1.1, { k: 8 });
    const was = s.by; s.up = 0; s.by = round(e.y - S); if (s.hook) for (const c of ['y', 'sy']) s.hook[c] += (was - s.by) / S; /* 脚换了个地方算，灯还在原处，别让它甩上天 */ L.point(8); yield* turn(0); yield* play('pat', 0.7, { k: 0 });
  }
  function* roof(rod = s.outings++ % 2 === 1) {
    const e = ledge(); if (!e) return; const S = s.scale, y1 = e.y + 6 * S; if (s.by > e.y + 24 * S && e.d - e.y > 60 * S) yield* climb(e); else yield* go(e.x, e.y - 2 * S, 150);
    yield* turn(0); yield* play('setdown', 0.5, { k: 0 }); nail(); const y0 = s.by; s.perched = true; yield* play('hopup', 0.46, { k: 0, each: (a) => { s.by = round(y0 + (y1 - y0) * soft((a - 0.1) / 0.26)); } }); s.by = y1;
    try { if (rod) { yield* loop('perch', 1.9, 1.9, { k: 0 }); yield* fishing(e); } yield* loop('perch', rod ? 9.5 : 26, 1.9, { k: 0, each: (a) => { s.closed = a % 11 > 7 && a % 11 < 9.6; if (a > 3 && rnd() < s.dt * 0.35) note(X() + (rnd() < 0.5 ? -12 : 13), Y() - 38); } }); } finally { s.perched = false; }
  }
  /** 钓鱼：窗口就是池塘。先钓上来一支旧箭头，扑腾几下自己蹦回去了；再钓，是一只靴子，靴子里头掉出一条光做的小鱼，钻进他的灯里。
   *  甩竿、浮漂先点两下再沉、较劲、一把拽起来，这个顺序学自《星露谷》和 itch 上那几套钓鱼小人；白忙一场再给个意外，是喜剧的老办法 */
  function* fishing(e) {
    const S = s.scale, side = e.x - e.l < e.r - e.x ? 1 : -1, k = side > 0 ? 2 : 14, l = side > 0 ? '' : 'l', sx = X(), sy = Y(), lake = e.y / S, N = 14, ROD = [0, 0, 0, 0, 1, 5, 2, 3, 4, 3, 4, 5, 5, 0, 0, 0, 0, 0];
    let i = 0, tip = [0, 0], end = [0, 0], slack = 0, name = 'floatr', out = false; const rod = put(() => (i === 4 || i === 5 ? '_rod' : 'rod') + ROD[i] + l, 0, 0, { a: 0 }), dots = Array.from({ length: N }, () => put('_thr', 0, 0, { a: 0 })), hook = put(() => name, 0, 0, { a: 0 }), W = [sx + side * 32, lake + 27], all = [rod, hook, ...dots];
    /** 每一刻：第几张、线的那一头在哪、松几格 */
    const draw = (n, to, sag = 0) => { i = n; show('fish', n, k); const [hx, hy] = grip('fish', k, n), r = RODS['rod' + ROD[n] + l]; rod.l = round(sx + hx) - r.h[0]; rod.t = round(sy + hy) - r.h[1]; tip = [rod.l + r.t[0], rod.t + r.t[1]]; end = to ?? [tip[0], tip[1] + 5]; slack = sag; dots.forEach((d, j) => { const u = (j + 0.5) / N; d.l = round(mid(tip[0], end[0], u)); d.t = round(mid(tip[1], end[1], u) + sag * 4 * u * (1 - u)); d.a = out ? 0.8 : 0; }); const g = pics[name]; if (name[0] === 'a') at(hook, end[0] + (g[0].length >> 1), end[1] + (g.length >> 1)); else at(hook, end[0], end[1] + (g.length >> 1) - 1); };      // 箭头是尖儿上挂着线
    const ring = (n = 1, x = W[0], y = W[1]) => { for (let j = 1; j <= 3; j++) { const p = put('_rip' + j, 0, 0, { a: 0 }); at(p, x, y + 1); all.push(p); p.on = s.t + j * 0.12 * n; p.a = 0; rings.push(p); } }, rings = [], splash = (x, y, n = 5) => { for (let j = 0; j < n; j++) bit('drop', x + (rnd() - 0.5) * 8, y, { vx: (rnd() - 0.5) * 50, vy: -34 - rnd() * 26, g: 190, life: 0.42 }); };
    const water = () => { for (const p of rings) if (p.on && s.t >= p.on) { p.on = 0; p.a = 0.75; fade(p, 0, 0.4); } }, act = (sec, each) => during(sec, (a) => { water(); each(a); }), bob = (a) => [W[0], W[1] + (floor(a / 0.9) % 2)];
    function* cast() { name = 'floatr'; yield* act(0.24, () => draw(4)); yield* act(0.09, () => draw(5)); const from = [...end]; yield* act(0.36, (a) => { const u = min(1, a / 0.34); draw(6, arch(from, W, 9, u), 2 * (1 - u)); }); ring(); splash(W[0], W[1], 3); yield* act(0.25, () => draw(6, W, 3)); }
    function* wait(sec) { yield* act(sec, (a) => { draw(floor(a / 0.3) % 4, bob(a), 4); if (once(a % 2.7, 1.2)) ring(1.4); }); }
    function* bite() { for (const d of [2, 0, 2, 0]) { if (d) ring(); yield* act(d ? 0.12 : 0.3, () => draw(0, [W[0], W[1] + d], 3)); } bit('bang', sx + side * 3, sy - 42, { vy: -16, life: 0.6 }); hook.a = 0; yield* act(1.5, (a) => { const j = floor(a / 0.11) % 3; draw(7 + j, [W[0] + 2.6 * sin(a * 17), W[1] + 2]); if (rnd() < s.dt * 16) splash(end[0], W[1], 1); if (once(a % 0.4, 0.1)) ring(0.6, end[0]); }); yield* act(0.2, () => draw(10, [W[0], W[1] + 3])); }
    try {
      yield* act(0.22, () => { show('perch', 0, k); }); draw(0); sparks(tip[0], tip[1], 6, 40); out = true; for (const p of [rod, hook]) fade(p, 1, 0.12); yield* act(0.35, () => draw(0));
      yield* cast(); yield* wait(3.4); yield* bite();
      // 一：旧箭头。落在旁边扑腾，自己蹦回去了
      const tipOf = (n) => { const [hx, hy] = grip('fish', k, n), r = RODS['rod' + ROD[n] + l]; return [round(sx + hx) - r.h[0] + r.t[0], round(sy + hy) - r.h[1] + r.t[1]]; }; const land = [sx + side * 19, lake - 6]; hook.a = 1; splash(W[0], W[1], 7); ring(); const lies = [land[0] - 4, land[1] - 5], loose = (n, x) => { const [tx, ty] = tipOf(n); return [tx + x, ty + 6]; }; yield* act(0.46, (a) => { const u = min(1, a / 0.42); name = 'arrow' + (floor(a / 0.07) % 3); draw(a < 0.12 ? 11 : 12, arch(W, lies, 24, u)); }); dust(land[0], land[1] + 6, 0, 0, 3, false);
      yield* act(1.7, (a) => { name = 'arrow' + (floor(a / 0.09) % 3); const u = (a % 0.42) / 0.42; draw(13, [lies[0], lies[1] - 14 * u * (1 - u)], 3); if (once(a % 0.42, 0.38)) dust(land[0], land[1] + 6, 0, 0, 1, false); });
      // 线绷断了，只剩一小截在竿梢上晃；它自己跳回水里
      const far = [land[0] + side * 9, lake + 26], snap = [(tip[0] + end[0]) / 2, (tip[1] + end[1]) / 2]; bit('spark2', snap[0], snap[1], { life: 0.16 }); for (let j = 0; j < 4; j++) bit('spark1', snap[0], snap[1], { vx: (rnd() - 0.5) * 60, vy: -20 - rnd() * 20, g: 120, life: 0.3 });
      yield* act(0.5, (a) => { name = 'arrow' + (floor(a / 0.06) % 3); draw(a < 0.14 ? 12 : 13, loose(a < 0.14 ? 12 : 13, 2 * sin(a * 16))); const u = min(1, a / 0.46), p = arch(land, far, 20, u); at(hook, p[0], p[1]); }); hook.a = 0; splash(far[0], far[1], 7); ring(1, far[0], far[1]);
      yield* act(1.4, (a) => { draw(floor(a / 0.3) % 4, loose(floor(a / 0.3) % 4, 2 * sin(a * 7) * max(0, 1 - a))); hook.a = 0; s.closed = a > 0.5 && a < 1.2; if (once(a, 0.6)) bit('puff2', sx + side * 5, sy - 20, { vx: side * 8, vy: 2, life: 0.8 }); }); s.closed = false;
      // 二：靴子，里头还有一条
      name = 'floatr'; draw(0); hook.a = 1; sparks(end[0], end[1], 5, 30); yield* act(0.4, () => draw(0)); yield* cast(); yield* wait(2); yield* bite(); hook.a = 1; name = 'boot'; splash(W[0], W[1], 7); ring(); const T = tipOf(13), hang = (a, from = T) => { const r = 12 + 2 * sin(a * 3), w = 0.5 * sin(a * 4.4) * max(0, 1 - a / 2.6); return [from[0] + sin(w) * r * side, from[1] + Math.cos(w) * r]; };
      yield* act(0.4, (a) => { const u = min(1, a / 0.38); draw(a < 0.12 ? 11 : 12, arch(W, hang(0), 20, u)); }); yield* act(1.7, (a) => { draw(13, hang(a)); if (rnd() < s.dt * 5) bit('drop', end[0], end[1] + 8, { vy: 10, g: 150, life: 0.4 }); });
      // 抖一抖
      const lamp = () => [s.hook ? X() + s.hook.sx : sx + side * 8, s.hook ? Y() + s.hook.sy + 5 : sy - 8], shook = (n, a) => { const j = floor(a / 0.07) % 2, h = hang(9, tipOf(n)); draw(n, [h[0] + (j ? 1 : -1), h[1] + j]); }; yield* act(0.45, (a) => shook(13, a)); draw(13, hang(9));
      // 一条小鱼从靴子口里钻出来，他往后一缩；它扭两下，从他头顶上蹿过去，钻进灯里，灯一下子亮了
      let how = 'frye3'; const fry = put(() => how, 0, 0), rows = [3, 6, 9]; all.push(fry); stage.splice(stage.indexOf(fry), 1); stage.splice(stage.indexOf(hook), 0, fry); const peek = (n, a, dx = 0) => { const h = hang(9, tipOf(n)), r = rows[min(2, floor(a / 0.06))]; how = 'frye' + r; fry.l = round(h[0]) - 5 + dx; fry.t = round(h[1]) + 2 - r; };
      yield* act(0.18, (a) => { const n = a < 0.09 ? 13 : 17; draw(n, hang(9, tipOf(n))); peek(n, a); }); bit('bang', sx + side * 3, sy - 44, { vy: -16, life: 0.6 }); for (let j = 0; j < 5; j++) bit('drop', end[0] - 1, end[1], { vx: (j - 2) * 14, vy: -30 - rnd() * 14, g: 170, life: 0.4 });
      yield* act(0.75, (a) => { const j = floor(a / 0.1) % 2; draw(17, hang(9, tipOf(17))); peek(17, 9, j); if (once(a % 0.2, 0.1)) bit('drop', end[0] - 1, end[1] - 6, { vx: j ? 26 : -26, vy: -16, g: 160, life: 0.4 }); });
      const p1 = [end[0] - 1, end[1] - 4], top = sy - 62; stage.splice(stage.indexOf(fry), 1); stage.push(fry); yield* act(0.7, (a) => { const n = a < 0.34 ? 14 : 15, [bx, by] = hang(9, tipOf(n)), q2 = max(0, 1 - a / 0.42); /* 它一蹬，靴子往下一沉，晃几下 */ draw(n, [bx - side * 3 * q2 * sin(a * 17), by + 5 * q2 * Math.cos(a * 15)]); const u = a / 0.7, [lx, ly] = lamp(), x = mid(p1[0], lx, soft(min(1, u / 0.68))), y = u < 0.45 ? mid(p1[1], top, 1 - (1 - u / 0.45) ** 2) : mid(top, ly, ((u - 0.45) / 0.55) ** 2); how = (u < 0.26 ? 'fryu' : u < 0.64 ? 'fry' : 'fryd') + (floor(s.t / 0.08) % 2) + (u >= 0.26 && u < 0.64 && lx > p1[0] ? 'l' : ''); at(fry, x, y); if (rnd() < s.dt * 40) bit('spark1', x, y, { vy: 8, life: 0.4 }); });
      fry.a = 0; fade(fry, 0, 0.01); s.flare = s.t; sparks(lamp()[0], lamp()[1], 14, 90); bit('star', lamp()[0], lamp()[1], { life: 0.5 }); yield* act(1.5, (a) => { draw(16, hang(9, tipOf(16))); s.closed = a > 0.9 && a < 1.05; if (rnd() < s.dt * 7) bit('spark1', lamp()[0] + (rnd() - 0.5) * 6, lamp()[1] - 3, { vy: -14, life: 0.5 }); }); s.closed = false; yield* act(0.9, (a) => { draw(floor(a / 0.3) % 4, hang(9, tipOf(floor(a / 0.3) % 4))); s.closed = a > 0.1; }); s.closed = false;
    } finally { s.closed = false; pack(all.filter((p) => p.a > 0.02 && p !== hook), 0.22); for (const p of all) if (stage.includes(p) && !p.fl) fade(p, 0, 0.01); if (stage.includes(hook)) fade(hook, 0, 0.2); }
  }

  // ---------- 手影 ----------
  /** 天黑了，盘腿坐下，把灯搁在跟前，墙上一团光。比一只兔子、一只狗、一只鸟；鸟自己飞走了，换一只真兔子的影子蹦进来看他 */
  function* shadow() {
    const S = s.scale, b = q.box, side = !b || b[2] - s.bx > s.bx - b[0] ? 1 : -1; yield* go(s.bx + side * 40 * S, s.by, 70); yield* turn(0); const ax = X(), ay = Y(), cx = ax, cy = ay - 57; let i = 0, art = '_rabbit0', big = false;
    const disc = put(() => (big ? '_disc' : '_disc2'), 0, 0, { a: 0 }), fig = put(() => art, 0, 0, { a: 0 }), all = [disc, fig], glow = () => { at(disc, cx, cy); disc.a = lit * (0.2 + 0.02 * sin(s.t * 7) + 0.012 * sin(s.t * 23)); }; let lit = 0, dx = 0, dy = 0;
    const hands = (sec, each) => during(sec, (a) => { glow(); each(a); at(fig, cx + dx, cy + 9 + dy); }), pup = (n) => show('puppet', n, 0);
    /** 坐着转过去、转回来：脚在地上蹬一下，屁股转一点。灯留在原地，在他右手边，所以从左边转，脚不从灯上扫过去 */
    function* spin(from, to, each = glow) { const w = Math.sign(to - from) * 2; for (let k = from; k !== to + w; k += w) yield* during(0.13, (a) => { each(); if (k % 8) show('scoot', a < 0.07 ? 0 : 1, k); else show('marvel', 0, k % 16); }); }
    /** 影子挪动的一段：剪好的一张一张放 */
    const film = (name, each) => { const F = FLIPS[name], n = F.length; return hands(n * REEL, (a) => { const j = min(n - 1, floor(a / REEL)); art = name + j; [dx, dy] = F[j]; each(a); }); };
    const wall = (n) => show('marvel', n, 8), up2 = (a) => 6 + (floor(a / 0.12) % 2), left = (a) => 4 + (floor(a / 0.4) % 2), right = (a) => 2 + (floor(a / 0.4) % 2);
    try {
      yield* play('squat', 0.55, { k: 0 }); nail(); yield* during(0.4, () => show('squat', 6, 0)); sparks(s.put.x, s.put.y + 5, 8, 50); s.bright = true; yield* during(0.12, () => { lit = 0.6; glow(); show('squat', 6, 0); }); big = true; lit = 1;
      // 兔子：耳朵一动一动，蹦两下
      yield* hands(0.5, (a) => { fig.a = min(0.82, a * 3); pup(1); art = '_rabbit0'; }); yield* hands(1.5, (a) => { const j = floor(a / 0.22) % 4; pup(j); art = '_rabbit' + (j === 1 || j === 3 ? 1 : 0); }); for (const n of ['_hopa', '_hopb']) yield* film(n, (a) => pup(a < 0.36 ? 1 : 3)); yield* hands(0.5, () => pup(0));
      yield* hands(0.16, (a) => { fig.a = 0.82 * (1 - a / 0.16); }); dx = -2; dy = 0;
      // 小狗：汪汪两声
      yield* hands(0.5, (a) => { fig.a = min(0.82, a * 4); art = '_dog0'; pup(8); }); for (let n = 0; n < 4; n++) { yield* hands(0.19, () => { art = '_dog1'; pup(9); dy = -1; }); yield* hands(n === 1 ? 0.6 : 0.16, () => { art = '_dog0'; pup(11); dy = 0; }); } yield* hands(0.4, () => pup(8)); yield* hands(0.16, (a) => { fig.a = 0.82 * (1 - a / 0.16); }); dx = 0;
      // 鸟：两只手腕搭着扇。越扇越快，手停了，影子自己飞走了
      const flap = (a, len) => floor(a / len) % 4, WING = [0, 1, 2, 1]; yield* hands(0.3, (a) => { fig.a = min(0.82, a * 4); art = '_palm1'; pup(5); }); yield* hands(2.2, (a) => { const j = flap(a, a < 1.2 ? 0.15 : 0.1); art = '_palm' + WING[j]; pup(4 + j); dy = [-1, 0, 1, 0][j]; });
      // 手停在半空，鸟还在扇：自己飞走了。他扭头去看，跟着转过身，对着空墙愣一会儿
      let gone = 0; const fly = () => { gone += s.dt; const F = FLIPS._away, j = min(F.length - 1, floor(gone / REEL)); art = '_away' + j; [dx, dy] = F[j]; fig.a = gone < F.length * REEL ? 0.82 : 0; at(fig, cx + dx, cy + 9 + dy); }; const out = () => { glow(); fly(); };
      yield* during(0.45, () => { out(); pup(4); }); bit('bang', ax + 1, ay - 42, { vy: -14, life: 0.6 }); yield* during(0.3, (a) => { out(); show('marvel', up2(a), 0); }); yield* spin(14, 8, out); yield* during(0.9, (a) => { out(); wall(right(a)); }); yield* during(0.6, (a) => { glow(); wall(left(a)); });
      // 没有手，影子自己进来了：一只真兔子，竖起来看他。他两只手一扬，朝它挥挥手
      fig.a = 0.82; yield* film('_come', (a) => wall(a < 0.3 ? 0 : left(a))); const peer = (up) => { art = up ? '_hare1r' : '_hare0r'; dx = -1; dy = up ? -4 : 0; };
      yield* hands(1.1, (a) => { peer(a >= 0.5); wall(a >= 0.5 && a < 0.95 ? up2(a) : 0); if (once(a, 0.5)) bit('bang', ax + 14, ay - 36, { vy: -14, life: 0.6 }); });
      yield* hands(1.9, (a) => { peer(a % 0.8 < 0.2); wall(8 + (floor(a / 0.13) % 4)); });
      yield* film('_gone', (a) => wall(right(a))); fig.a = 0; yield* during(0.4, () => { glow(); wall(0); }); yield* spin(10, 16);
      yield* during(0.6, () => { glow(); show('squat', 6, 0); }); fade(disc, 0, 0.4); fade(fig, 0, 0.01); lit = 0; s.bright = false; yield* play('squat', 0.55, { k: 0, back: true }); s.put = null; yield* stand(0.3, 0);
    } finally { s.put = null; s.bright = false; for (const p of all) if (stage.includes(p) && p.to !== 0) fade(p, 0, 0.25); }
  }
  // ---------- 灯快没油了 ----------
  /** 笔记本没插电、快用完了，他的灯跟着一闪一闪。举起来看看；贴着耳朵摇两下，亮了一下，又暗了；再使劲摇，掉出来一粒火星。他看看那粒火星，看看你，脑袋旁边冒出一节见底的电池。
   *  演到一半你把电插上了：灯一下子大亮，晃得他往后一缩、拿手挡着眼，从指头缝里瞄一眼；看清楚了，抱着灯一蹲，举着蹿起来。
   *  光闪灯不容易看出是怎么回事（itch 上几个提灯游戏的作者都这么说过），所以多给一个看得懂的动作和一节电池；人就代表电量，学的是 RunCat Pocket 那只越没电跑得越慢的猫 */
  function* dim() {
    const k = s.skit, b = q.box, side = !b || b[2] - s.bx > 60 * s.scale ? 1 : -1; let ax = X(), ay = Y(), cell = 'battery1'; const cloud = [], wick = () => (s.hook ? [ax + s.hook.sx, ay + s.hook.sy + 6] : [ax + 9, ay - 6]);
    const pop = () => { for (const p of cloud) if (stage.includes(p) && p.to !== 0) fade(p, 0, 0.2); }, on = () => s.flare > k.t0 && s.t >= s.flare;
    /** 演着的时候一直看着：电插上了没有 */
    function* till(gen) { while (!on() && !gen.next().done) yield; }
    const shake = function* (n) { for (let j = 0; j < n; j++) for (let i = 1; i < 5; i++) yield* during(0.08, () => show('rattle', i, 0)); };
    try {
      /* 先往旁边挪两步，别让鼠标挡着脸 */ yield* till(go(s.bx + side * 16 * s.scale, s.by, 46)); yield* till(turn(0)); ax = X(); ay = Y(); yield* till(look([[1, 0, 0.12], [2, 0, 0.8]])); /* 先抱着擦一擦：灯是灭的，不能用 lampup，那几张脸上有灯光 */ yield* till(loop('polish', 1.3, 0.5, { k: 0 }));
      // 摇两下，凑到耳朵边听听，再摇两下
      yield* till(during(0.2, () => show('rattle', 0, 0))); yield* till(shake(2)); s.glim = s.t + 0.3; yield* till(during(0.5, (a) => { show('rattle', 5 + (floor(a / 0.2) % 3), 0); s.closed = a > 0.08 && a < 0.42; })); s.closed = false; yield* till(shake(2)); s.glim = s.t + 0.2;
      // 掉出来一粒火炭，在地上弹了两下。他扭头看着它一点一点灭掉，冒一缕烟
      if (!on()) { const [x0, y0] = wick(), it = put('cinder', x0 - 2, y0, {}), t0 = s.t, g = 170, h = ay + 1 - y0 - 3, T = Math.sqrt((2 * h) / g), hop = [0.3, 0.18], X0 = x0 - 2, roll = T + hop[0] + hop[1]; cloud.push(it); const fall = (a) => { const u = a - T, w = u - hop[0]; it.t = round(y0 + (a < T ? (g * a * a) / 2 : u < hop[0] ? h - 7 * 4 * (u / hop[0]) * (1 - u / hop[0]) : w < hop[1] ? h - 2 * 4 * (w / hop[1]) * (1 - w / hop[1]) : h)); it.l = round(X0 + min(a, roll) * 9); if (rnd() < s.dt * (a < roll ? 16 : 5)) bit('spark1', it.l + 1, it.t, { vx: (rnd() - 0.5) * 12, vy: -12, life: 0.35 }); };
        yield* till(during(T, () => { show('rattle', 5, 0); fall(s.t - t0); })); if (!on()) yield* till((function* () { const gen = look([[1, 0, 0.08], [2, 0, 1.5]]); while (!gen.next().done) { const a = s.t - t0; fall(a); if (a > roll + 0.5 && it.art === 'cinder') { it.art = 'spark2'; it.dx = () => 1; } if (a > roll + 0.85 && it.art === 'spark2') { it.art = 'spark1'; it.dx = () => 2; } if (once(a, roll + 1.05)) { fade(it, 0, 0.12); for (let j = 0; j < 3; j++) bit(j ? 'puff1' : 'puff2', it.l + 1, it.t - 1 - j * 2, { vx: 2 - j, vy: -7 - j * 2, life: 0.7 + j * 0.15 }); } yield; } })()); if (stage.includes(it) && !it.fl && it.a) fade(it, 0, 0.1); }
      yield* till(look([[1, 0, 0.1], [0, 0, 0.5]]));
      if (!on()) { s.told = max(s.told, s.weak); for (const [art, x, y] of [['dream1', 8, -47], ['dream2', 12, -53], ['dream', 13, -70], [() => (cell === 'battery1' && (s.t - k.t0) % 0.8 < 0.36 ? 'battery0' : cell), 18, -66]]) { const p = put(art, ax + x, ay + y, { a: 0 }); fade(p, 1, 0.12 + cloud.length * 0.08); cloud.push(p); } }
      yield* till(loop('rubhead', 1.5, 0.5, { k: 0 })); yield* till(look([[0, 0, k.named ? 0.8 : 2.4]]));
      if (k.named && !on()) { plug(); yield* till(during(0.4, () => show('look', 24 + breath(), 0))); }      // 点名看的，替你把电插上
      if (on()) {
        s.bright = true; bit('bang', ax - side * 2, ay - 51, { vy: -14, life: 0.5 });
        yield* play('dazzle', 1.05, { k: 0, each: (a) => { s.closed = a > 0.08 && a < 0.6; if (once(a, 0.62)) cell = 'battery2'; if (once(a, 0.86)) cell = 'battery3'; } }); s.closed = false; yield* play('coil', 0.3, { k: 0, from: 0.34 }); yield* play('blast', 0.85, { k: 0, each: (a) => { if (once(a, 0.12)) { const [x, y] = wick(); sparks(x, y, 10, 90); } } }); pop(); yield* during(0.9, (a) => show('lampup', raised(0.24 + a), 0)); yield* play('lampup', 0.14, { k: 0, back: true, to: 0.33 }); yield* stand(0.4, 0);
      }
    } finally { s.closed = false; s.bright = false; pop(); }
  }

  // ---------- 跨年 ----------
  /** 除夕最后十秒：灯举起来，他周围一小块先暗下来；一秒从灯里蹦出一个数字，他跟着沉一下、捅一下；三、二、一，抱着灯越蹲越低；零点一到蹿起来，烟花从灯里飞上去。
   *  零点已经过了、今天头一回见你，就只放一朵，写上年份，拜个年。鼠标随便动，他不跟；点到他身上才停 */
  function* newyear() {
    const S = s.scale, ax = X(), ay = Y(), F = fete(q.date), wait = F?.eve && 86400 - q.secs < 20 ? 86400 - q.secs : s.skit.named || !F || F.eve ? 10.9 : 0, zero = s.t + wait, spring = F?.kind === 'spring', year = F?.year ?? (q.date ? floor(q.date / 1e4) + 1 : 2027);
    // 头顶上放得下就在头顶上放；鼠标太靠上，就放到旁边空的那一头
    const b = q.box, [L0, T0, R0] = b ? [b[0] / S, b[1] / S, b[2] / S] : [-1e9, -1e9, 1e9], over = ay - 118 > T0, cx = over ? clamp(ax, min(L0 + 59, ax + 40), max(R0 - 59, ax - 40)) : ax + (R0 - ax > ax - L0 ? 76 : -76), cy = over ? ay - 72 : max(ay - 34, T0 + 47);
    const all = [], shells = [], mine = (p) => { all.push(p); return p; }, from = () => { const [x, y] = hang(s.name, s.k, s.i); return [ax + x, ay + y + 5]; }, mid2 = (p, x, y) => { const g = pics[p.art()]; p.l = round(x) - (g[0].length >> 1); p.t = round(y) - (g.length >> 1); };
    const dark = mine(put('_night', round(cx) - 58, round(cy) - 46, { a: 0 })), stars = [[-38, -26, 0], [-20, -36, 0.9], [27, -33, 1.7], [44, -14, 0.4], [-46, 2, 1.2], [36, 16, 2.1]].map(([x, y, late]) => mine(put(() => ((s.t + late) % 2.4 < 0.3 ? '_star2' : '_star'), round(cx) + x, round(cy) + y, { a: 0 })));
    if (s.lying) { const k = s.sitK ?? 2; yield* play('down', 0.4, { k, back: true }); L.point(k); s.lying = false; }
    /** 一个字：从灯里蹦出来，飞到 (x, y)，冲过头一点再站稳。gone 是哪一刻开始散 */
    const sign = (name, x, y) => { const [fx, fy] = from(), t0 = s.t, p = mine(put(() => { const a = s.t - t0; return name + (p.gone ? (s.t - p.gone < 0.07 ? 'c' : 'd') : a < 0.08 ? 'a' : a < 0.24 ? 'b' : ''); }, 0, 0)); p.move = () => { if (p.gone && s.t - p.gone > 0.14) { p.a = 0; if (stage.includes(p)) fade(p, 0, 0.01); p.move = null; return; } const u = clamp((s.t - t0) / 0.24, 0, 1), sh = p.shake && !p.gone && s.t - t0 > 0.4 ? floor(s.t * 15) % 2 : 0; mid2(p, mid(fx, x, u ** 2.2) + sh, mid(fy, y, 1 - (1 - u) ** 2)); }; /* 先往上蹿、再往当中拐，不从他脸前头过 */ p.move(); return p; };
    const scatter = (p) => { if (!p || p.gone) return; p.gone = s.t; const g = pics[p.art()], w = g[0].length, h = g.length; for (let i = 0; i < 7; i++) bit(i % 3 ? 'spark1' : 'spark2', p.l + rnd() * w, p.t + rnd() * h, { vx: (rnd() - 0.5) * 40, vy: -10 - rnd() * 14, g: 60, life: 0.35 + rnd() * 0.25 }); };
    /** 一发：从灯里蹿上去，拖着火星，到了就开 */
    const shoot = (kind, x, y, fly = 0.42) => { const [fx, fy] = from(), t0 = s.t, ray = mine(put('_ray', fx - 1, fy)), o = { step() { const u = (s.t - t0) / fly; if (u < 1) { const e = 1 - (1 - u) ** 1.8; ray.l = round(mid(fx, x, e)) - 1; ray.t = round(mid(fy, y, e)); if (rnd() < s.dt * 60) bit('spark1', ray.l + 1, ray.t + 6, { vx: (rnd() - 0.5) * 8, vy: 14, life: 0.3 }); return; } if (!o.lit) { o.lit = s.t; ray.a = 0; fade(ray, 0, 0.01); const { r, n, len } = FIRE[kind]; o.p = mine(put(() => '_f' + kind + clamp(floor(((s.t - o.lit) / len) * n), 0, n - 1), round(x) - r - 2, round(y) - r - 2)); o.end = len; stage.splice(stage.indexOf(o.p), 1); stage.splice(stage.indexOf(stars[0]), 0, o.p); } if (!o.done && s.t - o.lit >= o.end) { o.done = true; o.p.a = 0; fade(o.p, 0, 0.01); } } }; sparks(fx, fy, 6, 50); shells.push(o); };
    let plan = [], born = 0; const sky = () => { while (plan.length && s.t - born >= plan[0][0]) { const [, kind, x, y] = plan.shift(); shoot(kind, cx + x, cy + y); } for (const o of shells) o.step(); for (const p of all) p.move?.(); }, live = function* (gen) { while (!gen.next().done) { sky(); yield; } }, night = (a, sec) => { fade(dark, a, sec); };
    const signs = (text, x, y, gap) => { const list = [], n = text.length; return (i) => { if (list[i] || i >= n) return list; list[i] = sign('_g' + text[i], x + (i - (n - 1) / 2) * gap, y); return list; }; };
    /** 新的一年写在天上：平常是年份，春节是一张「福」，过一会儿自己倒过来 */
    const fu = () => { const t0 = s.t, p = mine(put(() => { const a = s.t - t0; return a < 0.06 ? '_fum' : a < 2.3 ? '_fu' : a < 2.38 ? '_fum' : '_fud'; }, 0, 0)); p.move = () => mid2(p, cx, cy + 6 + (s.t - t0 < 0.3 ? bounce(s.t - t0) : 0)); p.move(); return p; };
    let clear = () => { pack(all.filter((p) => stage.includes(p) && p.a > 0.02 && p.art !== '_night' && !stars.includes(p)), 0.3); for (const p of [dark, ...stars]) if (stage.includes(p)) fade(p, 0, 0.45); clear = () => {}; };
    try {
      yield* turn(0);
      if (wait) {
        let last = 11, old = [], jump = 0; night(0.42, 1.2);
        // 十到四：举灯报数。三、二、一：抱着灯往下蹲，字又大又烫，天更暗
        while (s.t < zero) {
          const T = zero - s.t, n = ceil(T); if (T > 3) show('count', ((((20 - T) % 2) + 2) % 2) * 10, 0); else show('coil', (3 - T) * 4, 0);
          // 每一拍蹦一下，灯跟着亮一下；一下比一下高
          const beat = ((n - T + 0.5) % 1) - 0.5, m = beat < 0 ? n - 1 : n, up = T > 3 && m <= 10 && m > 3 ? (0.6 + (10 - m) * 0.75) * max(0, 1 - ((beat - 0.07) / 0.2) ** 2) : 0; if (jump > 0.3 && up <= 0.3 && m < 9) dust(ax, ay, 0, 0, 2 + (m < 7 ? 1 : 0), false); jump = up; s.by = round((ay - up) * S); s.floor = up > 0.3 ? round(ay * S) : null; s.bright = m <= 10 && beat > -0.06 && beat < 0.3;
          if (n !== last && n <= 10) { last = n; old.forEach(scatter); const [x, y] = from(); sparks(x, y - up, 6 + (10 - n), 60 + (10 - n) * 6); if (n > 9) { const put2 = signs('10', cx, cy + 4, 13); put2(0); old = put2(1); } else { old = [sign((n < 4 ? '_h' : '_g') + n, cx, cy + 4)]; old[0].shake = n < 4; } if (n === 3) { night(0.88, 2.2); stars.forEach((p) => fade(p, 1, 1.6)); } }
          sky(); yield;
        }
        old.forEach(scatter); s.floor = null; s.by = round(ay * S); s.bright = true; if (dark.a < 0.8 && !dark.fl) night(0.88, 0.3);
      } else { night(0.86, 0.7); stars.forEach((p) => fade(p, 1, 0.8)); yield* live(during(0.7, (a) => show('lampup', raised(a), 0))); }
      // 零点：蹿起来，第一朵最大，左右两朵跟着开；年份一个数字一个数字亮起来。他抬头看看左边、看看右边，举着灯跟着晃
      const big = !!wait; let text = null, no = 0; born = s.t; plan = big ? [[0, 'gold', 0, -14], [0.5, 'blue', -37, 2], [0.85, 'rose', 37, -4], [2.1, 'rain', 0, -20], [3.4, 'rose', -34, -12], [3.8, 'blue', 35, -9], [5.6, 'gold', 0, -14], [6.1, 'rose', -36, -4], [6.4, 'blue', 36, -8]] : [[0, 'gold', 0, -14], [0.6, 'rose', -35, -2], [1, 'blue', 35, -6]];
      const writes = function* (gen, at) { while (!gen.next().done) { if (s.t - born > at + no * 0.09) { if (spring) { if (!text) { text = [fu()]; no = 99; } } else if (no < 4) { text ??= signs(String(year), cx, cy + 8, 14); text(no++); } } sky(); yield; } };
      /** 举着灯转过去、转回来，灯一直亮着 */
      const wheel = function* (a, b) { const w = b > a ? 2 : -2; for (let k = a; k !== b + w; k += w) yield* during(0.09, () => show('lampup', 4 + floor(s.t / 0.3) % 8, k)); }, high = (sec) => during(sec, (a) => show('lampup', raised(0.24 + a), 0));
      if (big) { yield* writes(play('blast', 1, { k: 0 }), 0.72); yield* writes(high(1.2), 0.72); yield* live(wheel(0, 8)); yield* live(loop('admire', 3.2, 3.2, { k: 8 })); yield* live(wheel(8, 0)); yield* live(loop('count', 1.5, 1.5, { k: 0 })); }
      else { yield* writes(high(0.9), 0.5); yield* writes(wheel(0, 8), 0.5); yield* live(loop('admire', 2.6, 3.2, { k: 8 })); yield* live(wheel(8, 0)); }
      s.bright = false; yield* live(play('lampup', 0.14, { k: 0, back: true, to: 0.33 }));
      // 拜年
      if (spring) { yield* live(play('setdown', 0.55, { k: 0 })); nail(); yield* live(loop('greet', 0.56 * 4, 0.56, { k: 0 })); s.put = null; yield* live(play('setdown', 0.45, { k: 0, back: true })); } else { yield* live(stand(0.2, 0)); yield* live(loop('wave', 1.7, 0.56, { k: 0 })); if (big) yield* live(play('cheer', 0.9, { k: 0 })); }
      clear(); yield* live(stand(0.5, 0));
    } finally { if (s.floor != null) { s.floor = null; s.by = round(ay * S); } s.bright = false; s.put = null; clear(); }
  }

  return { newyear, dim, bed, roof: () => roof(), climb: () => roof(false), fish: () => roof(true), shadow, can: { bed: room, roof: () => !!ledge(), climb: () => !!ledge(), fish: () => !!ledge() } };      // can 是地方够不够，季节和时候在 skits.js 里
}
