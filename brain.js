const { legs, arc, way, FLAT, GAITS, PULL } = (() => {
// 两条腿：起步、走、跑、急刹、掉头、收住，全在这里。光标和游戏共用这一份，不用各写一遍。
//   每一小步告诉它「想往哪走、多快」（画面上往右 wx、往下 wy，一秒几格），它回答「这一刻实际多快」和「该放哪张图」。
//     const L = legs();  每一帧：L.step(dt, wx, wy);  x += L.vx * dt;  y += L.vy * dt;  画 L.name 这个动作、朝 L.k（一圈 16 份）、第 L.i 张
//   L.name 是 ./list.js 里的动作名；游戏里用 album.js 的 see({ move: L.name, k: L.k, i: L.i }) 取图。撞了墙，就把 L.vx、L.vy 改成真的走了多少，脚就不会空跑。
//   L.events 是这一步脚下出了什么事：['step' 脚落地 | 'scrape' 打滑 | 'push' 蹬地, 离脚底多远, 朝哪边]，扬灰、放脚步声用。
//   只由输入和时间决定，没有随机：同样的操作永远走出同样的步子。
const { min, max, abs, exp, hypot, atan2, floor, round, PI, sign, cos } = Math;
/** 我们从斜上方看，地面上下方向是压扁的：往上走一格，其实在地上走了一格半 */
const FLAT = 0.62;
/** 每一档：[动作名, 一整步多长, 地上一秒走到多少格就该换下一档] */
const GAITS = [['walk', 30, 72], ['jog', 46, 135], ['run', 62, 240], ['fast', 81, 370], ['dash', 100, 1e9]];
/** 爬绳爬一圈，绳子从他手里过去几格（antics.js 的 shin 照它摆手，光标照它放绳） */
const PULL = 11;
const RATE = 4.4, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), near = (dt, t) => 1 - exp(-dt / t);
/** 一圈 16 份，从 a 到 b 走近的那边差几份；正好掉头就从正面转，看得见脸 */
const arc = (a, b) => { const d = (((b - a) % 16) + 16) % 16; return d < 8 - 1e-6 ? d : d > 8 + 1e-6 ? d - 16 : ((a % 16) + 16) % 16 >= 8 ? 8 : -8; };
const way = (x, y) => (((atan2(x, y / FLAT) / (PI / 8)) % 16) + 16) % 16;
const wrap = (k) => ((k % 16) + 16) % 16;

/** up：地上一秒走到多少格就换下一档（走、小跑、跑、快跑）；skid：跑到多快急停才打滑；push：要跑到多快才先蹬一下地。不写就是光标用的那几个数。
 *  flat：上下方向压扁多少，画面上斜着 45 度走就想让他朝斜的那个方向，写 1。
 *  比如游戏里走 62、跑 118，就写 { up: [88, 100, 200, 1e9], skid: 95, push: 95, flat: 1 } */
function legs(k0 = 0, { up = GAITS.map((g) => g[2]), skid = 165, push = 120, flat = FLAT } = {}) {
  const way = (x, y) => wrap(atan2(x, y / flat) / (PI / 8));
  const L = { mode: 'stand', vx: 0, vy: 0, k: k0, name: 'stand', i: 0, level: 0, phase: 0.25, other: false, speed: 0, events: [], ran: 0, still: 0 };
  let at = 0, clock = 0, turn = k0, from = 0, to = 0, len = 0, u0 = 0, dust = 0, aim = null, steps = 0;
  const go = (mode, more = {}) => { L.mode = mode; at = 0; dust = 0; Object.assign(L, more); };
  const show = (name, i) => { L.name = name; L.i = i; }, side = (n) => (L.other ? n + '2' : n), tell = (what, f) => L.events.push([what, f, L.k]);
  const face = (t) => { turn = wrap(t); if (abs(arc(L.k, turn)) > 0.62) L.k = round(turn) % 16; };
  /** 开跑：差得远就先蹲着转过去，再蹬地 */
  const start = (w, wx, wy) => { const t = way(wx, wy), d = arc(turn, t); if (w < push) { go('walk'); if (L.phase % 0.5 !== 0.25) L.phase = 0.25; return; } from = turn; to = from + d; len = 0.03 + 0.012 * abs(d); if (abs(d) > 2.5) go('pivot'); else { face(t); go('launch'); tell('push', -8); } };
  L.look = (k) => { aim = k; };      // 站着的时候转过去看哪边
  L.set = (mode, more) => go(mode, more); L.point = (k) => { turn = k; L.k = round(k) % 16; };
  /** room：离要停的地方还剩几格（0 是还早）；soft：就在跟前，脚下转个弯就到，不用刹车掉头那一整套 */
  L.step = (dt, wx, wy, room = 0, soft = false) => {
    L.events.length = 0; clock += dt; at += dt; const w = hypot(wx, wy / flat), ws = hypot(wx, wy); let u = hypot(L.vx, L.vy), g = hypot(L.vx, L.vy / flat); L.still = L.mode === 'stand' ? L.still + dt : 0;
    const bend = w > 1 && g > 1 ? abs(arc(way(L.vx, L.vy), way(wx, wy))) : 0;
    if (L.mode === 'stand') {
      if (w > 6) start(w, wx, wy);
      else { L.vx = L.vy = 0; const d = aim === null ? 0 : arc(turn, aim); if (abs(d) > 0.05) { const s = clamp(d, -dt * 30, dt * 30); face(turn + s); steps += abs(s); show('shuffle', floor(steps * 1.3) % 4); if (abs(d - s) < 0.05) steps = 0; } else show('stand', floor(clock / 0.42) % 4); }
    }
    if (L.mode === 'walk') {
      // 跑着突然没了方向，或者要往回跑：先刹车
      if (g > skid && at > 0.1 && !soft && (room || w < 0.3 * g || bend > 4.7)) { len = room ? clamp((2 * room) / u, 0.12, 0.28) : clamp(u / 1700, 0.13, 0.22); u0 = room ? min(u, (2 * (room + min(3, u * 0.006))) / len) : u; from = L.phase; go('skid', { other: L.phase > 0.1 && L.phase < 0.6 }); aim = null; }
      else {
        // 加那一点点零头：要的速度和现在一样快的时候，网页和小程序算出来只差最后一位小数，不加就会各选一边，走出两条路
        const s = near(dt, ws > u + 1e-6 ? 0.055 : 0.045); L.vx += (wx - L.vx) * s; L.vy += (wy - L.vy) * s; u = hypot(L.vx, L.vy); g = hypot(L.vx, L.vy / flat);
        if (w > 4 && g > 3) { const d = arc(turn, way(L.vx, L.vy)), r = dt * (g > 140 ? 70 : 45); face(turn + clamp(d, -r, r)); }
        while (L.level < 4 && g > up[L.level] * 1.06) L.level++; while (L.level > 0 && g < up[L.level - 1] * 0.86) L.level--;
        const [name, stride] = GAITS[L.level], was = L.phase;
        if (w <= 4 && g < 40) { const next = floor((L.phase + 0.25) * 2 - 1e-6) / 2 + 0.25, end = next <= L.phase ? next + 0.5 : next; L.phase = min(end, L.phase + dt * 2.2); if (L.phase >= end) { L.phase %= 1; L.level = 0; go('stand'); L.vx = L.vy = 0; } }      // 停下来：把这一步走完，两只脚并拢了再站住
        else L.phase += dt * min(RATE, max(g / stride, w > 4 ? 0.7 : 0));
        if (floor(was * 2) !== floor(L.phase * 2)) { L.events.push(['step', 6, L.k, L.level]); } L.phase %= 1; L.ran = L.level > 1 ? L.ran + dt : max(0, L.ran - dt * 0.5);
        if (L.mode === 'walk') show(name, floor(L.phase * 12) % 12); else show('stand', floor(clock / 0.42) % 4);
      }
    }
    if (L.mode === 'skid') {
      const q = at / len; if (q >= 1) { L.vx = L.vy = 0; L.level = 0; if (w > 60 && !soft) { const t = way(wx, wy), d = arc(turn, t); from = turn; to = from + d; len = 0.03 + 0.012 * abs(d); go('pivot'); } else go('settle'); }
      else { if (u > 0.01) { const v = (u0 * (1 - q)) / u; L.vx *= v; L.vy *= v; } dust -= dt; if (dust <= 0 && q < 0.8) { dust = 0.028; tell('scrape', 9); } show(side('skid'), min(5, floor(q * 6))); if (w > 0.6 * u0 && bend < 2 && !room && at > 0.05) go('walk'); }
    }
    if (L.mode === 'pivot') {
      if (w > 60) { const d = arc(wrap(to), way(wx, wy)); to += clamp(d, -dt * 60, dt * 60); } const q = min(1, at / len); L.vx *= 1 - near(dt, 0.02); L.vy *= 1 - near(dt, 0.02); face(from + (to - from) * q); show('pivot', q < 0.5 ? 0 : 1);
      if (q >= 1) { if (w > 60) { go('launch'); tell('push', -8); } else go('settle'); }
    }
    if (L.mode === 'launch') {
      if (w < 20) go('settle'); else { const q = min(1, at / 0.11), v = q * q * (3 - 2 * q), s = near(dt, 0.04); face(turn + clamp(arc(turn, way(wx, wy)), -dt * 30, dt * 30)); L.vx += (wx * v - L.vx) * s; L.vy += (wy * v - L.vy) * s; show(side('launch'), min(2, floor(q * 3))); if (q >= 1) { L.phase = L.other ? 0.36 : 0.86; L.level = 1; go('walk', { other: false }); } }
    }
    if (L.mode === 'settle') { L.vx = L.vy = 0; const q = at / 0.36; if (w > 8 && at > 0.04) start(w, wx, wy); else if (q >= 1) go('stand'); else show(side('settle'), min(5, floor(q * 6))); }
    L.speed = hypot(L.vx, L.vy / flat); return L;
  };
  return L;
}

return { legs, arc, way, FLAT, GAITS, PULL }; })();
const { lantern } = (() => {
// 手里那盏灯自己会晃：灯不画死在手上，挂在手底下当个小摆锤，手一动它就落在后面、荡过去、慢慢停。
//   0 度那张就是样板的灯（../qichi/figure.js 的 LAMP），一格不差；别的角度照它一格一格画的。
//   const l = lantern();   每一小步：l.step(dt, 手在哪 x, 手在哪 y)（单位是格，画面坐标，往下为正）→ l.a 是第几档（0 正好垂着，正的往右荡，一档 15 度，最多 5 档）
const D = 180 / Math.PI, { atan2, hypot, round, max, min, exp } = Math;
/** i 深蓝边、d 铁边、t 铁、y 玻璃、Y 最亮的芯。后面两个数是手捏着的那一格在第几列第几行 */
const HANG = [
  [['..i..', '.i.i.', 'iiiii', 'dtttd', 'iyYyi', 'iyYyi', 'iyyyi', 'dtttd', '.iii.'], 2, 0],
  [['..i....', '.i.i...', 'iiiii..', '.dtttd.', '.iyYyi.', '.iyYyi.', '.iyyyi.', '..dtttd', '...iii.'], 2, 0],
  [['.i......', 'i.iii...', '.iiitd..', '.iityyi.', '..iyYyi.', '..iyYyyi', '...iyytd', '...dttii', '....ii..'], 1, 0],
  [['iiii...', 'i.iti..', 'iityyi.', 'ityYyyi', '.iyYyyt', '..iyyti', '...itii', '....i..'], 0, 0],
  [['...ii...', 'iiiitdi.', 'i.ityyyi', '.iityYyt', '.idyyyti', '..iiytii', '....ii..'], 0, 1],
  [['..iiiii..', 'iidyyydi.', 'i.ityYyti', '.iityYyti', '..dyyydi.', '..iiiii..'], 0, 1],
];
const LAST = HANG.length - 1;
/** 第 a 档的样子：{ rows, x, y }，往左荡就是照镜子。part 'grip' 只要上面那个提手（画在手后面），'body' 只要灯 */
function lamp(a) { const [rows, x, y] = HANG[Math.abs(a)]; return a >= 0 ? { rows, x, y } : { rows: rows.map((r) => [...r].reverse().join('')), x: rows[0].length - 1 - x, y }; }
/** 摆锤：绳长 7 格，自己晃一个来回大约 0.6 秒；手突然挪了，锤还在原地，所以会落在后面 */
function lantern({ long = 7, beat = 0.62, calm = 2.6, most = 78 } = {}) {
  const g = long * (2 * Math.PI / beat) ** 2, l = { a: 0, angle: 0, x: 0, y: 0, on: false }; let bx = 0, by = 0, vx = 0, vy = 0;
  l.set = (x, y) => { l.on = true; l.x = x; l.y = y; bx = x; by = y + long; vx = vy = 0; l.a = 0; l.angle = 0; };
  l.step = (dt, x, y) => {
    if (!l.on || hypot(x - l.x, y - l.y) > 60) l.set(x, y); if (dt <= 0) return l; const px = (x - l.x) / dt, py = (y - l.y) / dt; l.x = x; l.y = y;
    const k = exp(-calm * dt); vx = px + (vx - px) * k; vy = py + (vy - py) * k + g * dt;      // 空气拦着它，越晃越小
    const x0 = bx, y0 = by; bx += vx * dt; by += vy * dt; let dx = bx - x, dy = by - y; const n = hypot(dx, dy) || 1; dx *= long / n; dy *= long / n; let t = atan2(dx, dy); const top = most / D; if (t > top || t < -top) { t = max(-top, min(top, t)); dx = long * Math.sin(t); dy = long * Math.cos(t); }
    bx = x + dx; by = y + dy; vx = (bx - x0) / dt; vy = (by - y0) / dt; l.angle = t * D; const q = l.angle / 15; if (Math.abs(q - l.a) > 0.62) l.a = max(-LAST, min(LAST, round(q))); return l;
  };
  return l;
}

return { lantern }; })();
const { TOYS, BED, QUILT, RODS, CHUTE, REEL, FLIPS } = (() => {
// 第二批道具：铺盖和被子、墙上的手影、鱼竿和钓上来的东西、从光里垂下来的绳。写法和 props.js 一样，一个字一格，颜色在 INK2 里；名字用下划线开头的画在他身后。
//   被子是算出来的：底下鼓着一个人，照着高低打明暗，星星跟着布一起鼓；吸一口气，胸口那一块就高一点（学自 saint11《Fabric》：布的形状是底下那样东西给的）。
//   手影的样子照 1859 年那本《墙上的手影》（Henry Bursill，早就是公版）：兔子、狗、鸟，画的是手能比出来的样子，连着手腕，不是真的兔子。
const { min, max, abs, sin, cos, exp, round, floor, hypot, PI, sqrt } = Math, mid = (a, b, t) => a + (b - a) * t;
const flip = (rows) => rows.map((r) => [...r].reverse().join(''));
const grid = (w, h, fn) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || '.').join(''));
/** 外面描一圈边 */
const edged = (rows, ink = 'k') => { const h = rows.length, w = rows[0].length, on = (x, y) => (rows[y]?.[x] ?? '.') !== '.'; return grid(w + 2, h + 2, (x, y) => { const c = rows[y - 1]?.[x - 1] ?? '.'; return c !== '.' ? c : on(x - 2, y - 1) || on(x, y - 1) || on(x - 1, y - 2) || on(x - 1, y) ? ink : '.'; }); };

// ---------- 铺盖 ----------
/** 褥子和枕头。他躺下去头正好枕在枕头当中 */
const BED = { w: 36, h: 41, x: 18, y: 30 };      // x y 是他脚底那个点在图上哪一格
/** 被子是夜里的天，枕头就是月亮。白头发枕在上头也看得清 */
const PILLOW = ['y', '9', 'n'];
function bed() {
  const { w: W, h: H } = BED, corner = (x, y, x0, y0, x1, y1, r) => { const dx = max(x0 + r - x, 0, x - (x1 - r)), dy = max(y0 + r - y, 0, y - (y1 - r)); return x >= x0 && x <= x1 && y >= y0 && y <= y1 && dx * dx + dy * dy <= r * r + 1; };
  return edged(grid(W - 2, H - 2, (x, y) => {
    if (corner(x, y, 4, 0, W - 7, 12, 4)) { const [hi, mid, lo] = PILLOW, u = (x - (W - 3) / 2) / 13, v = (y - 6) / 7, dent = exp(-((u / 0.5) ** 2 + ((v - 0.1) / 0.8) ** 2)); const d = corner(x, y, 5, 1, W - 8, 11, 3) ? 0 : 1; return d && (y > 6 || x > W - 9) ? lo : u + v * 0.6 > 0.95 ? lo : u - v * 0.5 > 0.5 || dent > 0.66 ? mid : hi; }
    if (!corner(x, y, 1, 5, W - 4, H - 3, 3)) return null; if (y > H - 6) return y > H - 5 ? 'H' : 'a'; if (y < 14 && x > 4 && x < W - 6) return 'a'; return x < 3 ? 'x' : x > W - 6 ? 'a' : (x + y) % 9 === 0 && x % 3 === 0 ? 'a' : 'h';
  }));
}
/** 被子。top 是上沿离他脚底多高，how 往哪边卷着（0 仰着、1 右、-1 左），k 吸了几成气，bare 脚露在外面几格 */
const QUILT = { w: 34, foot: 9 };
function quilt(top, { how = 0, k = 0, hood = false, kick = 0 } = {}) {
  const W = QUILT.w - 2, H = top + QUILT.foot - 1, cx = W / 2 - 0.5, curl = how * 3.4;
  const lump = (x, y) => { const Y = y - top + 1, line = (px, py, r, h) => h * exp(-(((x - px) / r) ** 2 + ((Y - py) / r) ** 2) * 1.1); let z = 0;      // Y 是离他脚底多高（负的在上面）
    if (hood) { const d = hypot((x - cx - how * 1.4) / 9.6, (Y + 18.6) / 8.2); if (d < 1) z = max(z, 7.4 * sqrt(1 - d * d)); } z = max(z, line(cx + curl * 0.3, -8.4, 8.4 + k * 0.7, 3.8 + k * 2.3), line(cx - curl * 0.5, -3, 7.2 + k * 0.4, 3.6 + k * 1.2)); if (kick) z = max(z, line(cx + kick * 5.4, 5.6, 4.4, 8)); if (how) z = max(z, line(cx + curl * 1.7, 1.4, 5.4, 3.8), line(cx - curl * 0.4, 5, 4.6, 3)); else z = max(z, line(cx - 3.4, 4.8, 3.3, 3.8), line(cx + 3.6, 5.2, 3.3, 3.4), line(cx, 0.6, 5.6, 3)); return z; };
  /** 蒙着头的时候，上沿让脑袋顶起来一块 */
  const HX = cx + how * 1.4, brow = (x) => (hood ? round(5 * (1 - sqrt(max(0, 1 - ((x - HX) / 12) ** 2)))) : 0), neck = (x, y) => { if (!hood) return false; const d = hypot((x - HX) / 9.6, (y - top + 1 + 18.6) / 8.2); return y > 9 && d >= 1 && d < 1.24; };
  const inside = (x, y0) => { const y = y0 - brow(x); if (y < 0) return false; const e = y < 1 ? 1.5 : y > H - 3 ? 1.2 + (y - H + 3) * 1.1 : 0.4 + 0.5 * sin(y * 0.55 + 1); return x >= e && x <= W - 1 - e && y < H - 1.1 + 0.6 * sin(x * 0.42 + how); };
  // 星星跟着布走：先算每一颗挪到了哪一格，再画一个完整的小十字，不会画出半颗
  const sky = new Map(); for (const [a, b] of [[5, 6], [13, 9], [22, 5], [27, 12], [8, 15], [19, 16], [3, 22], [26, 20], [13, 23], [29, 27], [20, 27], [6, 30], [14, 33], [26, 34]]) { const q = b - (H < 24 ? 24 - H : 0), X = round(a + (lump(a + 1, q) - lump(a - 1, q)) * 0.8), Y = round(q - lump(a, q) * 0.35); if (Y < 5 + brow(X) || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => neck(X + i, Y + j)) || !inside(X, Y + 2) || !inside(X - 2, Y) || !inside(X + 2, Y)) continue; sky.set(X + ',' + Y, 'W'); if ((a * 7 + b) % 3) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sky.set((X + i) + ',' + (Y + j), 'y'); }
  return edged(grid(W, H, (x, y) => {
    if (!inside(x, y)) return null; const z = lump(x, y), dx = lump(x + 1, y) - lump(x - 1, y), dy = lump(x, y + 1) - lump(x, y - 1), lit = dx * 0.62 + dy * 0.42;
    const e = y - brow(x); if (e < 3) return e === 2 ? 'x' : lit < -0.55 ? 'x' : lit > 0.5 ? 'W' : 'w'; if (e === 3 || neck(x, y)) return '1';
    const star = sky.get(x + ',' + y); if (star) return star; if (y > H - 4 && inside(x, y + 1) && !inside(x, y + 2)) return '1';
    return lit > 1.05 ? 'A' : lit > 0.42 ? '3' : lit > -0.62 ? '2' : '1';
  }));
}
// ---------- 手影 ----------
const near = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - ax - dx * t, y - ay - dy * t); };
/** 一团影子：rods 是 [x0, y0, x1, y1, 粗]，holes 是漏光的地方，cuffs 是睡衣的袖口：[上沿中间 x, y, 底下中间 x, 半宽] */
const shade = (w, h, rods, holes = [], cuffs = []) => grid(w, h, (x, y) => ((rods.some(([a, b, c, d, r]) => near(x, y, a, b, c, d) <= r) || cuffs.some(([a, b, c, r]) => { const u = (y - b) / (h - b), m = a + (c - a) * u; return u >= 0 && abs(x - m) <= r * (1 + 0.16 * u) - (u < 0.05 ? 1 : 0); })) && !holes.some(([a, b, r]) => hypot(x - a, y - b) <= r) ? 'E' : null));
/** 露在光外头的影子剪掉：光是圆的，胳膊伸到圆边上就没了。dx dy 是这一张从正当中挪开了几格 */
const RAY = 28.4, inlight = (rows, dx = 0, dy = 0) => { const w = rows[0].length, h = rows.length; return rows.map((r, y) => [...r].map((c, x) => (hypot(x + 0.5 - w / 2 + dx, y + 9.5 - h / 2 + dy) < RAY ? c : '.')).join('')); };
const rabbit = (e) => shade(34, 58, [[14, 26, 19, 24, 8.4], [8, 28.5, 11, 27.5, 5], [17, 18, 14 - e, 3.4, 2.7], [23, 18, 27 + e, 4.4, 2.7], [22, 30, 21, 40, 4.6]], [[12, 24, 1.5]], [[21, 38, 17, 7.4]]);
const dog = (o) => inlight(shade(40, 58, [[21, 20, 26, 22, 8.4], [18, 19, 5, 19.4 - o * 0.4, 3.8], [20, 26, 8, 26.4 + o * 2.8, 2.6], [25, 13, 29, 4.6, 3.1], [26, 28, 25, 40, 6]], [[18.6, 16.6, 1.5]], [[24, 38, 19, 8]]), -2);
/** 鸟：两只手掌交叠是身子，两根大拇指是头，张开的手指是翅膀。u 是翅膀抬到几成（1 抬满，-1 压到底）；arms 是还在他手上（两条胳膊从左右底下叉上来），没有就是自己飞走的那只，拖着尾巴 */
const bird = (u, arms) => grid(54, 58, (x, y) => {
  const d = abs(x - 26.5), side = x < 26.5 ? -1 : 1, v = d / 25; let on = hypot((x - 26.5) / 3.6, (y - 21) / 6.4) < 1 || hypot(x - 27.4, y - 12) < 2.9 || (y > 10 && y < 14 && x > 29 && x < 33 - abs(y - 12) * 1.6);
  if (v < 1) { const lead = 18 - u * 13 * v ** 1.25 - 3.4 * sin(v * PI) * (u > 0 ? 1 : 0.6), chord = 10.4 * (1 - v ** 2.2) + 1.6 - (v > 0.34 && (d - 8) % 4.4 < 1.1 ? 3 : 0); on ||= y >= lead && y <= lead + chord; }
  if (arms) { const arm = near(x, y, 27 + side * 2, 24, 27 + side * 15, 42) <= 3; on ||= y > 22 && arm; const cuff = near(x, y, 27 + side * 11.4, 37, 27 + side * 17, 45) <= 5.2; on ||= y > 33 && cuff; } else on ||= y > 24 && y < 33 && abs(x - 26.5) < 1.4 + (y - 24) * 0.42 && !(y > 29 && floor(x) % 3 === 0);
  return on ? 'E' : null;
});
/** 自己活过来的那只兔子：蹲着、竖起来看、蹦 */
const hare = (n) => (n === 2 ? shade(34, 26, [[14, 15, 24, 14, 5.4], [7, 11, 9, 11, 4], [10, 7, 16, 1, 1.8], [12, 8, 19, 4, 1.8], [27, 17, 32, 22, 2.2], [12, 19, 5, 23, 1.8], [31, 11, 31, 11, 2.2]], [[6.4, 10.2, 1]]) : n === 1 ? shade(24, 34, [[13, 24, 14, 26, 7], [9, 15, 10, 15, 4.4], [9, 11, 7, 2, 1.9], [12, 11, 14, 2, 1.9], [7, 31, 14, 32, 1.8], [21, 28, 21, 28, 2.2], [9, 20, 7, 22, 1.8]], [[7.4, 14.2, 1]]) : shade(28, 26, [[15, 17, 18, 18, 7], [8, 13, 9, 13, 4.4], [10, 9, 13, 1, 1.9], [12, 10, 18, 4, 1.9], [7, 23, 17, 24, 1.8], [26, 19, 26, 19, 2.2]], [[6.6, 12.2, 1]]));
const disc = (r) => grid(r * 2, r * 2, (x, y) => (hypot(x + 0.5 - r, y + 0.5 - r) < r ? 'y' : null));

// ---------- 鱼竿、线、浮漂 ----------
/** 每一根：手柄在图上哪一格、竿梢在哪一格。梢往前伸多远、多高，中间弯不弯 */
const RODS = {};
function rod(name, [tx, ty], [mx, my]) {
  const n = 40, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = 1 - t; return [2 * a * t * mx + t * t * tx, 2 * a * t * my + t * t * ty, t]; }), x0 = floor(min(...pts.map((p) => p[0]))) - 3, y0 = floor(min(...pts.map((p) => p[1]))) - 1, w = round(max(...pts.map((p) => p[0]))) - x0 + 2, h = round(max(...pts.map((p) => p[1]))) - y0 + 4, a = Array.from({ length: h }, () => Array(w).fill('.'));
  const l = hypot(mx, my), bx = -mx / l, by = -my / l; for (let i = 0; i < 4; i++) a[round(by * i - y0)][round(bx * i - x0)] = 'd'; for (const [x, y, t] of pts) { const X = round(x) - x0, Y = round(y) - y0; a[Y][X] = t > 0.9 ? 'r' : t < 0.22 ? 'm' : 'n'; if (t < 0.34 && a[Y + 1]) a[Y + 1][X] = 'd'; }
  RODS[name] = { h: [-x0, -y0], t: [round(tx) - x0, round(ty) - y0] }; return a.map((r) => r.join(''));
}
const RODART = { rod0: rod('rod0', [19, -13], [9, -8]), rod1: rod('rod1', [-13, -15], [-3, -11]), rod2: rod('rod2', [21, -3], [11, -5]), rod3: rod('rod3', [16, -3], [13, -14]), rod4: rod('rod4', [14, 0], [14, -14]), rod5: rod('rod5', [3, -21], [4, -10]) };
for (const n of Object.keys(RODART)) { const g = RODART[n], w = g[0].length, q = RODS[n]; RODART[n + 'l'] = flip(g); RODS[n + 'l'] = { h: [w - 1 - q.h[0], q.h[1]], t: [w - 1 - q.t[0], q.t[1]] }; }
for (const n of ['rod1', 'rod5', 'rod1l', 'rod5l']) RODART['_' + n] = RODART[n];      // 往后扬的那两张，竿子从他脑袋后头过
/** 钓上来的：一支旧箭头（像鱼一样甩尾巴）、一只靴子、一条光做的小鱼 */
const ARROW = ['k.......', 'kk......', 'kWk.....', 'kWWk....', 'kWWWk...', 'kWWWWk..', 'kWWWWWk.', 'kWWWWWWk', 'kWWWkkkk'], CATCH = {
  arrow0: [...ARROW, 'kWkWWk..', 'kk.kWWk.', '...kWWk.', '....kk..'], arrow1: [...ARROW, 'kWkWWk..', 'kk.kWk..', '..kWWk..', '..kkk...'], arrow2: [...ARROW, 'kWkWWkk.', 'kk..kWWk', '.....kWk', '......k.'],
  boot: ['.kkkkk...', 'kxssnk...', '.kmmnk...', '.kmmnk...', '.kmmnkkk.', '.kmmnnnnk', 'kkmmmmmmk', 'kdddddddk', '.kkkkkkk.'], fry0: ['......kk.......', '....kkyyk...kkk', '..kkWWyykk.kyyk', '.kyyWyyyyykyyok', 'kyykyyyyyyyyok.', '.kyyyyyooyyook.', '..kkyyoookkoook', '....kkkkk..kook', '............kkk'], fry1: ['......kk.......', '....kkyyk....kk', '..kkWWyykk..kyk', '.kyyWyyyyykkyok', 'kyykyyyyyyyyyok', '.kyyyyyooyyoook', '..kkyyoookkkook', '....kkkkk...kok', '.............kk'],
  // 梦：一朵云，里头装着梦见的东西
  dream: ['.....kkkkk...kkkk.....', '...kkWWWWWkkkWWWWkk...', '..kWWWWWWWWWWWWWWWWk..', '.kWWWWWWWWWWWWWWWWWWk.', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', '.kWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kWWWWWWWWWWWWWWWWWWWWk', 'kwWWWWWWWWWWWWWWWWWWk.', '.kwwWWWWWWWWWWWWWWwwk.', '..kkwwwWWWkkWWWWwwkk..', '....kkkkkk..kkkkkk....'], dream1: ['.kk.', 'kWWk', 'kwWk', '.kk.'], dream2: ['.kkkk.', 'kWWWWk', 'kWWWWk', 'kwWWWk', '.kkkk.'], _thr: ['s'], streak: ['g', 'g', 'g', 'g', 'g'], streak2: ['h', 'h', 'h'],
  // 脑袋旁边冒出来的那节电池：见底的（红的一格一闪一闪），和一格一格充上去的
  battery0: ['.kkkkkkkkkk..', 'k..........k.', 'k..........kk', 'k..........kk', 'k..........kk', 'k..........k.', '.kkkkkkkkkk..'], battery1: ['.kkkkkkkkkk..', 'k..........k.', 'k.rr.......kk', 'k.rr.......kk', 'k.rr.......kk', 'k..........k.', '.kkkkkkkkkk..'], battery2: ['.kkkkkkkkkk..', 'k..........k.', 'k.oo.oo....kk', 'k.oo.oo....kk', 'k.oo.oo....kk', 'k..........k.', '.kkkkkkkkkk..'], battery3: ['.kkkkkkkkkk..', 'k..........k.', 'k.oo.oo.oo.kk', 'k.oo.oo.oo.kk', 'k.oo.oo.oo.kk', 'k..........k.', '.kkkkkkkkkk..'],
  floatr: ['.k.', 'krk', 'kWk', '.k.'], _rip1: ['.WW.', 'W..W', '.WW.'], _rip2: ['..WWWW..', 'WW....WW', '..WWWW..'], _rip3: ['...WWWWWW...', '.WW......WW.', 'W..........W', '.WW......WW.', '...WWWWWW...'],
};
/** 床头的小木凳，灯搁在上头。上沿那一行是凳面靠里的边 */
const STOOL = ['.kkkkkkkkkk.', 'knnnnnnnnnnk', 'knmmmmmmmmnk', 'kddddddddddk', '.kmkkkkkkmk.', '.kmk....kmk.', '.kmk....kmk.', '.kdk....kdk.', '.kk......kk.'];
/** 竖过来，头朝上：小鱼从靴子口里钻出来 */
const upright = (rows) => { const w = rows[0].length, h = rows.length; return Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => rows[h - 1 - x][y] ?? '.').join('')); };
/** 插上电的那一下 */
const BOLT = ['...kkkk', '..kyyk.', '..kyyk.', '.kyyk..', '.kyyykk', 'kyyyyyk', 'kkkyyk.', '..kyyk.', '..kyk..', '.kyk...', '.kk....'];
const TOYS = { _bed: bed(), stool: STOOL, ...RODART, ...CATCH, fry0l: flip(CATCH.fry0), fry1l: flip(CATCH.fry1), fryu0: upright(CATCH.fry0), fryu1: upright(CATCH.fry1), fryd0: upright(CATCH.fry0).reverse(), fryd1: upright(CATCH.fry1).reverse(), frye3: upright(CATCH.fry0).slice(0, 3), frye6: upright(CATCH.fry0).slice(0, 6), frye9: upright(CATCH.fry0).slice(0, 9), bolt: BOLT, cinder: ['.oo.', 'oyyo', 'oyyo', '.oo.'], _disc: disc(29), _disc2: disc(23),
  _rabbit0: inlight(rabbit(0)), _rabbit1: inlight(rabbit(1.6)), _dog0: dog(0), _dog1: dog(1), _palm0: inlight(bird(1, true)), _palm1: inlight(bird(0.35, true)), _palm2: inlight(bird(-0.35, true)), _hare0r: flip(hare(0)), _hare1r: flip(hare(1)) };
/** 影子挪动的时候也不能伸到光外头：每一步先挪好，再照着圆边剪一遍，存成一张一张的（一张 REEL 秒）。FLIPS[名字] 是每一张挪开了几格 */
const REEL = 0.06, FLIPS = {};
const reel = (name, len, step) => { FLIPS[name] = []; for (let j = 0, n = round(len / REEL); j < n; j++) { const [rows, x, y] = step(j * REEL), dx = round(x), dy = round(y); TOYS[name + j] = inlight(rows, dx, dy); FLIPS[name].push([dx, dy]); } };
{
  const R = [rabbit(0), rabbit(1.6)], B = [bird(1), bird(0.35), bird(-0.35), bird(0.35)], H = flip(hare(2)), S = flip(hare(0)), leap = (x0, x1) => (a) => { const u = min(1, a / 0.36); return [R[u < 1 ? 1 : 0], mid(x0, x1, u), -26 * u * (1 - u)]; }, ease = (v) => { const t = min(1, v); return t * t * (3 - 2 * t); }, hops = (len, rest, x) => (a) => { const n = floor(a / len + 1e-6), u = min(1, (a - n * len) / rest); return [u < 1 ? H : S, x(n + u), -22 * u * (1 - u)]; };
  reel('_hopa', 0.42, leap(0, -7)); reel('_hopb', 0.42, leap(-7, 5)); reel('_away', 1.38, (a) => [B[floor(a / 0.09 + 1e-6) % 4], 15 * ease(a / 1.4), -34 * ease(a / 1.4) ** 1.4]); reel('_come', 1.02, hops(0.5, 0.4, (n) => mid(-19, -1, min(1, n / 2)))); reel('_gone', 0.9, hops(0.45, 0.36, (n) => -1 + 10 * n));
}
/** 被子拉到哪了：quilt_0 到 quilt_3 是一点一点往上拽，quilt_4 5 是往头上蒙到一半；0 1 2 是三口气；r l 是往两边卷着；hood 是连头一起蒙上 */
for (const [i, n] of [3, 6, 9, 11, 18, 23].entries()) TOYS['quilt_' + i] = quilt(n); for (let k = 0; k < 3; k++) { const up = k > 1 ? 1 : 0; TOYS['quilt' + k] = quilt(13 + up, { k: k / 2 }); TOYS['quiltr' + k] = quilt(13 + up, { how: 1, k: k / 2 }); TOYS['quiltl' + k] = quilt(13 + up, { how: -1, k: k / 2 }); TOYS['hood' + k] = quilt(27 + up, { hood: true, how: 1, k: k / 2 }); }
TOYS.quiltk0 = quilt(13, { kick: -1 }); TOYS.quiltk1 = quilt(13, { kick: 1 });
/** 钓线，一截一截的长短 */
for (let n = 4; n <= 56; n += 4) TOYS['_ln' + n] = Array(n).fill('s');
/** 滑梯，斜着朝你下来，画面上正好四十五度。靠里的挡板和滑道画在他身后，靠外的挡板和柱子画在他身前，他就坐在槽里头。
 *  道上的接缝和柱子一张一张往后退（一张退三格），人就往前滑；两头散成光点，没头没尾。x y 是他脚底那个点在图上哪一格。
 *  每一格先算它落在滑道的哪儿：l 是左右（正的靠里），f 是前后，都按身上的格子算；挡板高三格半，斜着看就往上错开一条 */
const CHUTE = { w: 74, h: 88, x: 36, y: 46, n: 6 };
const chute = (n, front) => grid(CHUTE.w, CHUTE.h, (x, y) => {
  const dx = x - CHUTE.x, dy = y - CHUTE.y, l = (dx - dy - 4.7) / 1.07, f = (dx + n * 3) / 0.7071 - l, along = (dx + dy) / 2, end = min(along + 33, 31 - along), run = (v, p) => ((v % p) + p) % p; if (end < 0 || (end < 9 && (x * 5 + y * 3 + ((x * y) % 7)) % 9 >= end + 0.5)) return null;
  if (!front) { if (l > 11.2 || l < -5.2) return null; if (l > 10.3) return 'k'; if (l > 9) return '9'; if (l > 6.6) return l > 8 ? 'r' : 'R'; const u = run(f, 12.728); return l > 5.4 ? 's' : u < 1.5 ? 's' : u < 3 ? 'W' : l > 4 ? 'x' : 'w'; }
  if (l <= -2.9 && l > -9.6) return l > -3.8 || l < -8.7 ? 'k' : l > -5.2 ? '9' : l > -7.4 ? 'r' : 'R';
  const post = run(dx + n * 3, 18), top = dx - 4.7 + 9.6 * 1.07, down = dy - top; if (post >= 4 || down < 0 || down > 15) return null; if (down > 10 && (x + y * 2) % 5 < down - 10) return null; return post === 0 || post === 3 ? 'k' : post === 1 ? 'x' : 's';
});
for (let i = 0; i < CHUTE.n; i++) { const b = chute(i, false), f = chute(i, true); Object.assign(TOYS, { ['_chute' + i]: b, ['chute' + i]: f, ['_chute' + i + 'l']: flip(b), ['chute' + i + 'l']: flip(f) }); }
/** 滑起来身边往后退的风：顺着滑道斜着的一小道 */
TOYS.gust = ['g.....', '.g....', '..h...', '...h..', '....h.', '.....h']; TOYS.gustl = flip(TOYS.gust); TOYS.gust2 = ['g...', '.h..', '..h.', '...h']; TOYS.gust2l = flip(TOYS.gust2);
/** 从光里垂下来的绳：一节亮一节暗，往下走 */
TOYS._seat = ['.EEEEEEEE.', '..EEEEEE..'];      // 滑梯上颠起来的时候，屁股底下的影子
for (let i = 0; i < 4; i++) TOYS['_cord' + i] = Array.from({ length: 20 }, (_, y) => ['oy', 'yW', 'yo', 'o.'][((y - i) % 4 + 4) % 4]);

return { TOYS, BED, QUILT, RODS, CHUTE, REEL, FLIPS }; })();
const { FEST, FIRE, fete } = (() => {
// 过年用的：是不是除夕、离零点还有几秒，倒数的数字、烟花、「福」字。画法和 toys.js 一样，一个字一格，颜色在 INK2 里；名字用下划线开头的画在他身后。
//   数字是一根弯出来的光（霓虹灯管那样：芯子最亮，往外一圈黄、一圈橙，外头包一道深蓝边，白底黑底上都看得清）。
//   烟花不是一粒一粒现算的，是先算好一张一张的：炸开那一下最快，越飞越慢，最后被重力拽弯；从白热到黄、到橙、到红，快灭的时候一粒一粒地眨没（真烟花就是这样冷下来的）。
//   倒数的编排学自《动物森友会》的跨年：最后一分钟大家聚过来，最后十秒跟着数字挥灯，零点一到放烟花。
const { min, max, abs, sin, cos, round, floor, ceil, hypot, PI } = Math, TAU = 2 * PI, mid = (a, b, t) => a + (b - a) * t;
const grid = (w, h, fn) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || '.').join(''));
const hash = (a, b = 0) => { let t = (a * 374761393 + b * 668265263 + 974711) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

// ---------- 日子 ----------
/** 正月初一是哪天（2027 到 2036，照公布的日历抄的）。都不在一号，所以减一就是除夕 */
const SPRING = [20270206, 20280126, 20290213, 20300203, 20310123, 20320211, 20330131, 20340219, 20350208, 20360128];
/** date 写成 20261231 这样。是过年就告诉你：哪一个年（new 元旦、spring 春节）、新的一年是几几年、是不是前一天晚上 */
function fete(date) {
  if (!date) return null; const y = floor(date / 10000), md = date % 10000; if (md === 1231) return { kind: 'new', year: y + 1, eve: true }; if (md === 101) return { kind: 'new', year: y, eve: false };
  if (SPRING.includes(date)) return { kind: 'spring', year: y, eve: false }; if (SPRING.includes(date + 1)) return { kind: 'spring', year: y, eve: true }; return null;
}

// ---------- 数字 ----------
const LINES = {
  0: [[[5, 1], [7.7, 2.2], [9, 5.2], [9, 10.8], [7.7, 13.8], [5, 15], [2.3, 13.8], [1, 10.8], [1, 5.2], [2.3, 2.2], [5, 1]]], 1: [[[2.2, 4], [5.4, 1], [5.4, 15]], [[2.2, 15], [8.6, 15]]],
  2: [[[1.2, 4.4], [2.4, 1.9], [5, 1], [7.7, 1.9], [8.8, 4.5], [7.8, 7.4], [1.2, 15], [9, 15]]], 3: [[[1.4, 2.6], [4, 1], [7, 1.6], [8.5, 4.2], [7.2, 6.8], [4.4, 7.7], [7.7, 8.7], [9, 11.3], [7.6, 14], [4.4, 15], [1.2, 13.4]]],
  4: [[[7, 15], [7, 1], [1, 10.8], [9.6, 10.8]]], 5: [[[8.4, 1], [2.2, 1], [1.7, 7.2], [4.8, 6], [7.9, 7.3], [9, 10.5], [7.6, 13.8], [4.6, 15], [1.2, 13.6]]],
  6: [[[7.9, 1.7], [5, 2.2], [2.2, 5.8], [1, 10.2], [2.3, 13.7], [5, 15], [7.8, 13.8], [9, 11], [7.8, 8.2], [5, 7.2], [2, 8.8]]], 7: [[[1, 1], [9, 1], [4, 15]]],
  8: [[[5, 7.5], [2.5, 6.3], [1.7, 3.9], [2.9, 1.7], [5, 1], [7.1, 1.7], [8.3, 3.9], [7.5, 6.3], [5, 7.5], [2, 9], [1, 11.6], [2.3, 14.1], [5, 15], [7.7, 14.1], [9, 11.6], [8, 9], [5, 7.5]]],
}; LINES[9] = LINES[6].map((l) => l.map(([x, y]) => [10 - x, 16 - y]));
/** 从里到外：芯子、灯管、灯管背光那一圈、外头的边 */
const TUBES = { gold: ['W', 'y', 'o'], hot: ['W', 'y', 'r'], red: ['C', '9', 'R'] };
/** 一个数字。z 放大多少（不是把图放大，是重新画一遍，格子还是一样大），thin 细一点，left 还剩几成（往下散的时候用） */
function digit(n, z = 1, tube = 'gold', left = 1, seed = 1) {
  const r = 1.15 + 0.5 * z, pad = 3, W = round(10 * z) + pad * 2 + 1, H = round(16 * z) + pad * 2 + 1, [hot, mid1, low] = TUBES[tube];
  const far = (x, y) => { let d = 99, side = 0; for (const l of LINES[n]) for (let i = 1; i < l.length; i++) { const [ax, ay, bx, by] = [l[i - 1][0] * z + pad, l[i - 1][1] * z + pad, l[i][0] * z + pad, l[i][1] * z + pad], dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), e = hypot(x - ax - dx * t, y - ay - dy * t); if (e < d) { d = e; side = (y - ay - dy * t) + (x - ax - dx * t) * 0.6; } } return [d, side]; };
  return grid(W, H, (x, y) => { const [d, side] = far(x, y); if (left < 1 && hash(x * 3 + seed, y * 7) > left) return null; if (d <= r) return d < r * 0.42 ? hot : side > 0.5 && d > r * 0.55 ? low : mid1; return left === 1 && d <= r + 1.05 ? 'k' : null; });
}

// ---------- 烟花 ----------
/** 一朵：r 炸多大；rings 是 [[几粒, 飞多远], …]；cool 从热到冷的颜色；drop 最后往下坠几格；tail 拖多长的尾巴 */
function burst({ r, rings, cool, drop = 5, tail = 0.12, n = 11, seed = 1, spin = 0.2 }) {
  const W = r * 2 + 5, H = r * 2 + 5 + drop, c = r + 2, all = rings.flatMap(([m, v], q) => Array.from({ length: m }, (_, j) => ({ a: ((j + (q % 2) * 0.5) / m) * TAU + spin * q + (hash(seed + q, j) - 0.5) * 0.16, v: v * (0.93 + hash(seed * 3 + q, j) * 0.14), j: j + q * 40 })));
  const at = (p, t) => { const e = 1 - (1 - max(0, t)) ** 2.6; return [c + cos(p.a) * r * p.v * e, c + sin(p.a) * r * p.v * e + drop * max(0, t) ** 2.2]; };
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.55) / n, a = Array.from({ length: H }, () => Array(W).fill(null)), dot = (x, y, k) => { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < W && y < H) a[y][x] = k; }, heat = (u) => cool[max(0, min(cool.length - 1, floor(u * cool.length)))];
    for (const p of all) { if (t > 0.62 && hash(p.j * 7 + seed, i) < (t - 0.62) / 0.42) continue; const len = tail * (1 - t * 0.5), steps = max(5, ceil(len * r * 2.4)); for (let q = steps; q >= 0; q--) { const u = t - (len * q) / steps; if (u < 0) continue; const [x, y] = at(p, u); dot(x, y, heat(t + (q / steps) * 0.34)); } if (t < 0.7 && p.v > 0.8) { const [x, y] = at(p, t); dot(x + 1, y, heat(t + 0.1)); dot(x, y + 1, heat(t + 0.1)); if (t < 0.36) dot(x + 1, y + 1, heat(t + 0.2)); } }
    if (i === 0) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (abs(x) + abs(y) <= 4 || !x || !y) dot(c + x, c + y, abs(x) + abs(y) < 3 ? 'W' : 'y'); return a.map((row) => row.map((k) => k || '.').join(''));
  });
}
/** 每一种：r 半径，n 几张，len 从炸开到灭几秒 */
const FIRE = { gold: { r: 25, n: 11, len: 1.2 }, blue: { r: 18, n: 11, len: 1.05 }, rose: { r: 20, n: 11, len: 1.1 }, rain: { r: 27, n: 15, len: 2.1 } };
const SHELLS = {
  gold: burst({ r: 25, rings: [[18, 1], [12, 0.66], [7, 0.34]], cool: ['W', 'W', 'y', 'y', 'o', 'o', 'r'], seed: 3 }),
  blue: burst({ r: 18, rings: [[14, 1], [6, 0.42]], cool: ['W', '6', '5', '4', '4', '3'], seed: 9, drop: 4 }),
  rose: burst({ r: 20, rings: [[20, 1], [10, 0.58]], cool: ['W', 'P', 'p', 'p', '8', 'R'], seed: 14, tail: 0.2 }),
  rain: burst({ r: 27, rings: [[16, 1], [11, 0.7], [6, 0.4]], cool: ['W', 'y', 'y', 'y', 'o', 'o', 'm'], seed: 21, tail: 0.34, drop: 20, n: 15 }),
};
/** 放烟花的那一小块夜：中间是实的，边上错着点稀下去 */
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], NIGHT = { w: 116, h: 92 };
const night = grid(NIGHT.w, NIGHT.h, (x, y) => { const d = hypot((x + 0.5) / (NIGHT.w / 2) - 1, (y + 0.5) / (NIGHT.h / 2) - 1); return d < 0.74 ? 'k' : d < 1 && (1 - d) / 0.26 > (BAYER[y % 4][x % 4] + 0.5) / 16 ? 'k' : null; });
/** 斗方上的「福」：红纸斜着贴，金字。字照着像素字体的样子自己点的 */
const FU = ['..#......########', '...#.............', '#####....#####...', '....#....#...#...', '...#.....#####...', '..###............', '.#.#.#..########.', '#..#....#..#...#.', '...#....########.', '...#....#..#...#.', '...#....########.'];
function lucky(squash = 1) { const R = 17, W = R * 2 + 1, H = round(W * squash); return grid(W, H, (x, y0) => { const y = floor((y0 + 0.5) / squash), d = abs(x - R) + abs(y - R); if (d > R) return null; if (d > R - 1) return 'k'; if (d === R - 1 || d === R - 2) return 'R'; if (d === R - 3) return 'y'; const c = FU[y - R + 5]?.[x - R + 8]; return c === '#' ? 'y' : 'r'; }); }
const upside = (rows) => rows.map((r) => [...r].reverse().join('')).reverse();
/** 数字：_g 是金的，_h 是最后三秒那种又大又烫的。a 刚蹦出来，b 冲过头，不带字母的是站稳了，c d 是散掉。_fu 正着，_fum 翻到一半，_fud 倒过来（福倒了，就是福到了） */
const FEST = { _night: night, _fu: lucky(), _fum: lucky(0.4), _fud: upside(lucky()), _ray: ['.W.', 'WWW', '.W.', '.y.', '.y.', '.o.'] };
const five = (name, n, z, tube) => { FEST[name + n + 'a'] = digit(n, z * 0.62, tube); FEST[name + n + 'b'] = digit(n, z * 1.14, tube); FEST[name + n] = digit(n, z, tube); FEST[name + n + 'c'] = digit(n, z, tube, 0.5, 5); FEST[name + n + 'd'] = digit(n, z, tube, 0.2, 5); };
for (let n = 0; n < 10; n++) five('_g', n, 1.1, 'gold'); for (let n = 1; n < 4; n++) five('_h', n, 1.5, 'hot');
for (const [k, all] of Object.entries(SHELLS)) all.forEach((g, i) => (FEST[`_f${k}${i}`] = g));

return { FEST, FIRE, fete }; })();
const { PROPS, INK2, WIN, DOOR, FINDS, DRIFT, skyAt, seasonOf } = (() => {
// 他用的小道具：窗、门、收音机、杯子、书、捡回来的东西、萤火虫、蝴蝶。全是拼出来的小图，一个字一格，颜色在 INK2 里。
//   名字用下划线开头的画在他身后，别的画在他身前；同一样东西要是一会儿在后一会儿在前（门板），就两边各存一份。
//   画法是跟别人学的：先铺大块、压斜边，两块木头交接的地方对比再加重，纹理最后上（saint11《Wood》）；墙低饱和，摆在前头的小东西高饱和（saint11《Modern / Indoors》）；
//   翅膀往下扇快、往上收慢，身子和翅膀反着动，快的翅膀只要两三张（saint11《Wings》）；布跟着风一节一节地晚一步（saint11《Fabric》）。
const { min, max, abs, sin, round, floor, PI } = Math;
const INK2 = {
  d: '#46303a', m: '#7a4d45', n: '#a9714f', l: '#d9a873', w: '#f1e4d3', x: '#c9b3c4', s: '#8d93b8', t: '#2f6470', T: '#58a09c', v: '#3f6b57', V: '#74a263', u: '#b3cc7c', p: '#f0a7b5', P: '#fbd3d6', R: '#9c3b4c',
  1: '#1c2350', 2: '#2b3672', 3: '#4b4f94', 4: '#6ba4da', 5: '#93c5ea', 6: '#cbe6f2', 7: '#5a4a86', 8: '#c4718a', 9: '#f2a56f', A: '#8f86c4', B: '#eab0b4', C: '#fbdcae', E: '#0f1433', F: '#354a7a', G: '#7fa7a0', H: '#6d4a72',
};
/** 一块拼图的板子 */
const board = (w, h, fill = '.') => {
  const a = Array.from({ length: h }, () => Array(w).fill(fill));
  const o = { w, h, px(x, y, c) { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; return o; }, box(x, y, n, m, c) { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) o.px(x + i, y + j, c); return o; },
    ring(x, y, n, m, c) { return o.box(x, y, n, 1, c).box(x, y + m - 1, n, 1, c).box(x, y, 1, m, c).box(x + n - 1, y, 1, m, c); }, put(rows, x, y) { rows.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && o.px(x + i, y + j, c))); return o; }, rows: () => a.map((r) => r.join('')) };
  return o;
};
const flip = (rows) => rows.map((r) => [...r].reverse().join(''));

// ---------- 窗。里头三十格宽、三十四格高，下面一截矮墙，正好站在地上 ----------
const WIN = { w: 40, h: 58, x: 5, y: 5, iw: 30, ih: 33, sill: 38 };
/** 外头的天：从上到下三层颜色，交界的地方错着点几格；底下一排屋顶，夜里亮几盏窗 */
function sky([a, b, c], roof, lit, lamp) {
  const { iw: W, ih: H } = WIN, o = board(W, H), e = [10, 20]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (x + y) % 2; o.px(x, y, y < e[0] - 1 + j ? a : y < e[1] - 1 + j ? b : c); }
  const tall = [5, 5, 5, 7, 8, 9, 8, 7, 4, 4, 4, 4, 6, 6, 6, 6, 6, 3, 3, 3, 5, 6, 7, 6, 5, 8, 8, 8, 8, 4]; tall.forEach((n, x) => o.box(x, H - n, 1, n, roof)); for (const [x, y] of lit) o.px(x, H - y, lamp).px(x, H - y - 1, lamp); return o.rows();
}
const SKY = { night: [['1', '2', '3'], 'E', [[5, 3], [9, 2], [14, 3], [22, 3], [26, 5]], 'y'], day: [['4', '5', '6'], 'G', [], 'W'], dusk: [['7', '8', '9'], 'H', [[5, 3], [14, 3], [26, 5]], 'y'], dawn: [['A', 'B', 'C'], 'H', [[22, 3]], 'y'] };
/** 窗框、窗台、窗台下面那截墙。窗洞是空的，天从后面露出来 */
function frame() {
  const { w: W, h: H, x: X, y: Y, iw, ih, sill: S } = WIN, o = board(W, H);
  o.box(X - 3, Y - 3, iw + 6, ih + 3, 'm').ring(X - 4, Y - 4, iw + 8, ih + 5, 'k').box(X - 3, Y - 3, iw + 6, 1, 'l').box(X - 3, Y - 3, 1, ih + 3, 'n').box(X + iw + 2, Y - 2, 1, ih + 2, 'd').box(X - 1, Y - 1, iw + 2, 1, 'd').box(X - 1, Y - 1, 1, ih + 1, 'd');
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) o.px(X + i, Y + j, '.');
  // 窗台：上面那一面亮，前面那一条暗，两头各伸出来一点
  o.box(0, S, W, 6, 'k').box(1, S, W - 2, 3, 'n').box(1, S, W - 2, 1, 'l').box(1, S + 3, W - 2, 2, 'm').box(W - 7, S + 1, 5, 1, 'm').box(4, S + 2, 8, 1, 'm');
  // 矮墙：两块护墙板，最下面一条踢脚线
  const w0 = 3, w1 = W - 3; o.box(w0, S + 6, w1 - w0, H - S - 6, 'k').box(w0 + 1, S + 6, w1 - w0 - 2, H - S - 7, 'F').box(w0 + 1, S + 6, w1 - w0 - 2, 1, '1'); for (const x of [w0 + 3, w0 + 19]) o.box(x, S + 8, 13, 7, '2').box(x, S + 8, 13, 1, '1').box(x, S + 14, 13, 1, 's'); o.box(w0 + 1, H - 4, w1 - w0 - 2, 3, 'm').box(w0 + 1, H - 4, w1 - w0 - 2, 1, 'n');
  return o.rows();
}
/** 一扇窗扇，w 格宽（开到一半、全开的时候斜着看，就窄了）。玻璃上一道斜着的反光 */
function leaf(w, far = 0) {
  const { ih: H } = WIN, o = board(w, H), glass = w > 8; for (let x = 0; x < w; x++) { const cut = round((far * x) / w); o.box(x, cut, 1, H - 2 * cut, x === 0 || x === w - 1 ? 'k' : 'n').px(x, cut, 'k').px(x, H - 1 - cut, 'k'); if (x > 0 && x < w - 1) o.px(x, cut + 1, 'l'); }
  if (w > 5) for (const [a, b] of [[4, 14], [18, 28]]) for (let y = a; y <= b; y++) for (let x = 2; x < w - 2; x++) { const c = (x + y) % 11; o.px(x, y, glass && (c === 3 || c === 4) ? '6' : 'F'); } else o.box(1, 3, max(1, w - 2), H - 6, 'm');
  return o.rows();
}
/** 窗帘：挂在杆子上，风一来下面先鼓起来，一节一节往下传。q 是这一阵风吹到哪，w 有多大 */
function curtain(q, w) {
  const H = 30, o = board(13, H); for (let y = 0; y < H; y++) { const d = y / H, off = w * d * d * 5 * (0.62 + 0.38 * sin(q * 2 * PI - d * 4.2)), wide = 5 + d * 1.6 + w * d; for (let i = 0; i < wide; i++) { const f = (i + (d > 0.5 ? 0.6 : 0)) % 3; o.px(off + i, y, i === 0 || i >= wide - 1 ? 'x' : f < 1 ? 'x' : 'w'); } if (y === H - 1) for (let i = 0; i < wide; i++) o.px(off + i, y, 'x'); }
  return o.rows();
}
/** 拿灯画出来的边：从左下角起笔，往上，过顶，往下，最后封口。k 是画到几成 */
function trace(W, H, k) {
  const o = board(W, H), path = []; for (let y = H - 1; y > 0; y--) path.push([0, y]); for (let x = 0; x < W - 1; x++) path.push([x, 0]); for (let y = 0; y < H - 1; y++) path.push([W - 1, y]); for (let x = W - 1; x > 0; x--) path.push([x, H - 1]);
  const n = round(path.length * k); path.slice(0, n).forEach(([x, y], i) => { const old = n - i; o.px(x, y, old < 6 ? 'W' : old < 40 ? 'y' : 'o'); if (old < 4) o.px(x + 1, y, 'y').px(x - 1, y, 'y').px(x, y - 1, 'y').px(x, y + 1, 'y'); }); return o.rows();
}

// ---------- 门 ----------
const DOOR = { w: 34, h: 60, x: 4, y: 4, iw: 26, ih: 54 };
function doorway() {
  const { w: W, h: H, x: X, y: Y, iw, ih } = DOOR, o = board(W, H); o.box(0, 0, W, H, 'k').box(1, 1, W - 2, H - 2, 'm').box(1, 1, W - 2, 1, 'l').box(1, 1, 1, H - 2, 'n').box(W - 2, 2, 1, H - 3, 'd').box(X - 1, Y - 1, iw + 2, ih + 1, 'd');
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) o.px(X + i, Y + j, '.'); o.box(1, H - 3, W - 2, 2, 'n').box(1, H - 3, W - 2, 1, 'l').box(0, H - 1, W, 1, 'k'); return o.rows();
}
/** 门外：天，远处一排屋顶，脚下一条小路 */
function outside([a, b, c], roof, path, edge) {
  const { iw: W, ih: H } = DOOR, o = board(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (x + y) % 2; o.px(x, y, y < 11 + j ? a : y < 24 + j ? b : c); }
  [4, 4, 6, 7, 8, 7, 6, 3, 3, 5, 5, 5, 5, 2, 2, 2, 4, 5, 6, 5, 4, 7, 7, 7, 3, 3].forEach((n, x) => o.box(x, 37 - n, 1, n, roof)); o.box(0, 37, W, H - 37, edge); for (let y = 37; y < H; y++) { const s = 2 + (y - 37) * 0.62; o.box(13 - s, y, round(s * 2), 1, path); } return o.rows();
}
function door(w, far = 0) {
  const { ih: H } = DOOR, o = board(w, H); for (let x = 0; x < w; x++) { const cut = round((far * x) / w); o.box(x, cut, 1, H - cut * 2, x === 0 || x === w - 1 ? 'k' : 'n').px(x, cut, 'k').px(x, H - 1 - cut, 'k'); if (x > 0 && x < w - 1) o.px(x, cut + 1, 'l'); }
  if (w > 20) { for (const x of [7, 13, 19]) o.box(x, 2, 1, H - 4, 'm'); o.box(1, 34, w - 2, 1, 'd').box(1, 35, w - 2, 1, 'l').box(1, H - 7, w - 2, 1, 'd').box(1, H - 6, w - 2, 1, 'l'); const R = ['..kkkkk..', '.kFFF6Fk.', 'kFFF6FFFk', 'kFF6FFFFk', 'kkkkkkkkk', 'kFFFFF6Fk', 'kFFFF6FFk', '.kFF6FFk.', '..kkkkk..']; o.put(R, 9, 11).put(['.kk.', 'kyok', 'kook', '.kk.'], 18, 36); }
  else if (w > 8) { o.box(floor(w / 2), 3, 1, H - 6, 'm').put(['kkkk', 'kF6k', 'k6Fk', 'kkkk', 'kFFk', 'kkkk'], floor(w / 2) - 2, 12).put(['kk', 'yk', 'kk'], w - 4, 36); }
  return o.rows();
}
const PAST = { night: ['3', 'E'], day: ['C', 'V'], dusk: ['B', 'H'], dawn: ['C', 'H'] };

// ---------- 收音机 ----------
function radio(beat) {
  const o = board(19, 17), y = beat ? 5 : 6; o.box(1, y, 17, 17 - y - 1, 'k').box(2, y + 1, 15, 17 - y - 4, 't').box(2, y + 1, 15, 1, 'T').box(2, 13, 15, 1, 'k').box(2, 14, 15, 1, 'd').box(3, 15, 2, 1, 'k').box(14, 15, 2, 1, 'k'); o.box(3, y - 2, 13, 1, 'k').box(3, y - 1, 1, 1, 'k').box(15, y - 1, 1, 1, 'k'); o.box(16, 0, 1, y, 's').px(17, 0, 'W').px(15, y - 1, 's');
  const r = beat ? ['.kkkkk.', 'kxhxhxk', 'khxhxhk', 'kxhWhxk', 'khxhxhk', '.kkkkk.'] : ['.kkkkk.', 'kxhxhxk', 'khxhxhk', 'kxhxhxk', '.kkkkk.']; o.put(r, 3, y + 1); o.box(11, y + 2, 5, 2, 'y').box(beat ? 14 : 13, y + 2, 1, 2, 'r').put(['oko', 'kkk'], 12, y + 5).px(12, y + 5, 'l').px(14, y + 5, 'l'); return o.rows();
}

// ---------- 手里的小东西 ----------
const S = {
  cup: ['kkkkkk.', 'kWwwxkk', 'kwwwxkk', 'kwwxxk.', '.kkkk..'], steam1: ['.W', 'W.', '.W', 'W.'], steam2: ['W.', '.W', 'W.', '.W'],
  bookup: ['..kkkk...kkkk..', '.kWWWWkkkWWWWk.', '.kWssWwkwWssWk.', 'kRWWWWwkwWWWWRk', 'kRWsssWkWsssWRk', 'kRwWWWWkWWWWwRk', '.kRRRwwkwwRRRk.', '..kkkkRRRkkkk..', '......kkk......'],
  bookturn: ['..kkkk.kk.kkk..', '.kWWWWkWWkWWWk.', '.kWssWkWWkkssk.', 'kRWWWWkWsWkWWRk', 'kRWsssWkWWkssRk', 'kRwWWWWkWsWkwRk', '.kRRRwwkWWkRRk.', '..kkkkRRkkkkk..', '......kkk......'],
  fan1: ['..kkkkk..', '.kuVuVuk.', 'kuVuVuVuk', 'kVuVuVuVk', 'kuVuVuVuk', '.kuVuVuk.', '..kknkk..', '....n....', '....k....'], fan2: ['....kkk..', '..kkuVuk.', '.kuVuVuVk', '.kVuVuVuk', 'kuVuVuVk.', 'kVuVuVk..', '.kknkk...', '..nk.....', '.k.......'],
  // 捡回来的：四季各几样，夜里还有一颗星
  petal: ['..kkk..', '.kPpPk.', 'kPpykPk', 'kpyWypk', 'kPkypPk', '.kPpPk.', '..kkk..'], clover: ['.kk.kk.', 'kuVkuVk', 'kVVVVVk', '.kVvVk.', 'kuVkVVk', 'kVk.vkk', '.k..vk.'], shell: ['...k...', '.kkBkk.', 'kPBPBPk', 'kPBPBPk', 'kBPBPBk', '.kPBPk.', '..kkk..'], feather: ['.....kk', '...kkWk', '..kW5Wk', '.kW5W5k', 'kW5W5k.', 'k5W5k..', 'nkkk...'],
  maple: ['...k...', '.k.r.k.', 'krkrkrk', 'krrorrk', '.krork.', '..krk..', '...n...'], acorn: ['...n...', '.kkmkk.', 'kmnmnmk', 'kdmdmdk', 'klnnnmk', '.klnmk.', '..kkk..'], ginkgo: ['.kk.kk.', 'kyykyyk', 'kyoyoyk', 'kyyoyyk', '.kyoyk.', '..kyk..', '...n...'],
  cone: ['...k...', '..kmk..', '.kmnmk.', 'knmdmnk', 'kmnmnmk', '.kdmdk.', '..kkk..'], snowman: ['..kkk..', '.kWWWk.', '.kEWEk.', 'kkWoWkk', 'kWWWWxk', 'kWWWxxk', '.kkkkk.'], berry: ['.n...n.', '.kn.nk.', 'kVkkkVk', '.krkrk.', 'krWrRrk', 'krrkrRk', '.kk.kk.'],
  wish: ['...k...', '..kyk..', 'kkyWykk', 'kyWWWyk', '.kyWyk.', 'kyykyyk', 'kkk.kkk'], pebble: ['.kkkk..', 'khggsk.', 'kggghsk', 'khhsssk', '.kkkkk.'],
  cloud: ['......kkkkk.......', '....kkWWWWkkk.....', '..kkWWWWWWWWWkk...', '.kWWWWWWWWWWWWWkk.', 'kWWWwwWWWWWWwwWWWk', 'kwwwxxwwwwwxxwwwwk', '.kxxxxxxxxxxxxxxk.', '..kkkkkkkkkkkkkk..'], orange: ['..uV..', '.kkVk.', 'koyyok', 'koyook', 'kroook', '.kkkk.'], maple2: ['..k..', '.krk.', '.krk.', 'krork', '.krk.', '..k..', '..n..'],
  // 小望远镜：正对着你、斜着、横着；long 是抽长一截
  scope0: ['..kkk..', '.kyyyk.', 'kylbbok', 'kybWbok', 'kobbbok', '.koook.', '..kkk..'], scope1: ['kk.......', 'kokkk....', '.kyllkk..', '..knnoykk', '...kmobWk', '....kkbbk', '......kk.'],
  scope2: ['........kkkkk.', '.kkkkkkkyllybk', 'koynnlkonnobWk', '.kkkkkkkmddmbk', '........kkkkk.'], scope3: ['...........kkkkk.', '.kkkkkkkkkkyllybk', 'koynnlkynlkonnobWk'.slice(0, 17), '.kkkkkkkkkkmddmbk', '...........kkkkk.'],
  // 飞的
  fly1: ['RR...RR', 'RpPkPpR', '.RpkpR.', '..RkR..'], fly2: ['.RR.RR.', '.RPkPR.', '..pkp..', '..RkR..'], fly3: ['...RR..', '..RpR..', '..pPk..', '..Rpk..'], bug: ['y'], glow: ['..u..', '.uyu.', 'uyWyu', '.uyu.', '..u..'], halo: ['.uuu.', 'uuyuu', 'uyWyu', 'uuyuu', '.uuu.'],
  _bird1: ['k...k', '.k.k.', '..k..'], _bird2: ['.....', 'kk.kk', '..k..'], _plane: ['kkk..........', 'kWWkkk.......', '.kWWWWkkkk...', '.kwWWWWWWWkkk', '..kxxwwwwwWWk', '..kwkxxxwkkk.', '..kkkwxkk....', '....kkk......'], _comet: ['oy......', '..yyy.y.', '....yyWW', '......yW'], _moon: ['..WWW..', '.WWy...', 'WWy....', 'WWy....', 'WWy....', '.WWy...', '..WWW..'], _sun: ['..WWW..', '.WyyyW.', 'WyyyyyW', 'WyyyyyW', 'WyyyyyW', '.WyyyW.', '..WWW..'],
  _spark2: ['.o.', 'oWo', '.o.'], _spark1: ['y'], stick: ['s', 's', 's', 's', 's', 's', 's'], stickl: ['s...', 's...', '.s..', '.s..', '..s.', '..s.', '...s'], stickr: ['...s', '...s', '..s.', '..s.', '.s..', '.s..', 's...'],
  bloom1: ['...y...', '.y...y.', '...o...', 'y.oWo.y', '...o...', '.y...y.', '...y...'], bloom2: ['..y....', '.....y.', 'y..o...', '..oWo..', '...o..y', '.y.....', '....y..'], bloom3: ['.....y.', '.y.o...', '..oWo..', '.oWWWo.', '..oWo..', '...o.y.', '.y.....'],
  _cloud: ['...WWWW.....', '.WWWWWWWW...', 'WWWWWWWWWWWW', '.ww6wwww6ww.'], _star: ['W'], _star2: ['.y.', 'yWy', '.y.'],
  // 风里飘的：花瓣、叶子、雪，和一截一截的风
  blow1: ['pP', '.p'], blow2: ['P.', 'pp'], leaf1: ['oo.', '.or'], leaf2: ['.o', 'or', 'r.'], green1: ['uV.', '.Vv'], green2: ['.u', 'uV', 'V.'], snow1: ['W'], snow2: ['.W.', 'WgW', '.W.'], gust: ['gggggg'], gust2: ['ggg'],
  heart: ['.kk.kk.', 'krrkrrk', 'krWrrrk', '.krrrk.', '..krk..', '...k...'], clap1: ['y...y', '.....', '..y..'], spill: ['b', 'b'], rain1: ['W', '5', 'b', 'b'],
  // 灯里跳出来的那一朵小火苗，带着他做操：平常、压扁、拉长、歪着头
  wick: ['...k...', '..kyk..', '..kyyk.', '.kyWyk.', 'kyWWWyk', 'kyWWWyk', 'koyWyok', '.kkkkk.'], wick2: ['...k...', '..kyk..', '.kyyk..', '.kyWyk.', 'kyWWWyk', 'kyWWWyk', 'koyWyok', '.kkkkk.'], wicks: ['...kkk...', '.kkyyykk.', 'kyyWWWyyk', 'kyWWWWWyk', 'koyyWyyok', '.kkkkkkk.'], wickl: ['...k...', '..kyk..', '..kyk..', '..kyyk.', '.kyWyk.', '.kyWyk.', 'kyWWWyk', 'koyWyok', '.kkkkk.'],
  // 堆的小雪人：先一个球，再摞一个，插两根树枝；化的时候一截一截塌下去
  ball: ['..kkkk..', '.kWWWWk.', 'kWWWWWwk', 'kWWWWwwk', 'kWWwwwxk', '.kwwxxk.', '..kkkk..'], ball2: ['..kkk..', '.kWWWk.', 'kWWWWwk', 'kWWWwxk', '.kwwxk.', '..kkk..'],
  man: ['....kkk....', '...kWWWk...', '..kWWWWwk..', '..kWEWEwk..', 'n.kWWoowk.n', '.n.kwwwk.n.', '..nkrrrkn..', '..kWWrWwk..', '.kWWWrWwwk.', '.kWWEWWwxk.', '.kWWWWwwxk.', '..kwwwxxk..', '...kkkkk...'],
  man1: ['...........', '....kkk....', '...kWWWk...', '..kWEWEwk..', '..kWWoowk..', 'n..kwwwk..n', '.nkkrrrkkn.', '..kWWrWwwk.', '.kWWWrWWwk.', '.kWWEWWwxk.', 'kWWWWWwwxxk', 'kwwwwwxxxbk', '.kkkkkkkkk.'],
  man2: ['...........', '...........', '...........', '...........', '....kkkk...', '..kkWWWwk..', '..kWEWEwk..', '.nkwwoowkn.', 'n.kkrrrkk.n', '.kWWWrWwwk.', 'kWWWEWWwwxk', 'kbwwwwwxxbk', '.kkkkkkkkk.'],
};
/** 捡回来的东西，举起来给你看的那一张：大一倍，看得清是什么（《塞尔达》里捧起宝物、《动物森友会》里举起虫子，都是把东西举过头顶再放大一点）。每格取四个点看落在哪一块上，外面自己描一圈边 */
const blob = (w, h, fn) => { const a = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => { const n = {}; for (const [i, j] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const c = fn(x + i - w / 2, y + j - h / 2); if (c) n[c] = (n[c] ?? 0) + 1; } const best = Object.entries(n).sort((p, q) => q[1] - p[1])[0], sum = Object.values(n).reduce((p, q) => p + q, 0); return sum >= 2 ? best[0] : '.'; })); return a.map((r, y) => r.map((c, x) => (c !== '.' ? c : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (a[y + j]?.[x + i] ?? '.') !== '.') ? 'k' : '.')).join('')); };
const { hypot, atan2, cos } = Math, TAU = 2 * PI, turnTo = (x, y, a) => [x * cos(a) + y * sin(a), y * cos(a) - x * sin(a)], egg = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const BIG = {
  petal: blob(17, 17, (x, y) => { if (hypot(x, y) < 1.5) return 'y'; for (let i = 0; i < 5; i++) { const [u, v] = turnTo(x, y, (i / 5) * TAU - PI / 2); if (egg(u, v, 4, 0, 3.3, 2.7) && !(u > 6.2 && abs(v) < 0.8)) return u < 2.7 ? 'p' : v > 1.1 ? 'p' : 'P'; } }),
  clover: blob(17, 19, (x, y) => { const Y0 = y + 1.6; if (y > 0 && y < 8.4 && abs(x - 1.3 * sin(y * 0.36)) < 0.75) return 'v'; for (let i = 0; i < 4; i++) { const [u, v] = turnTo(x, Y0, (i / 4) * TAU + PI / 4); if (u > 0 && (hypot(u - 4.7, v - 1.75) < 2.35 || hypot(u - 4.7, v + 1.75) < 2.35 || (u < 4.7 && abs(v) < u * 0.72))) return abs(v) < 0.55 && u < 5.6 ? 'v' : u > 5.4 || hypot(u - 4.7, abs(v) - 1.75) < 0.9 ? 'u' : 'V'; } if (hypot(x, Y0) < 1.2) return 'v'; }),
  shell: blob(17, 16, (x, y) => { const Y0 = 5 - y, r = hypot(x, Y0 * 0.72), a = atan2(x, Y0 * 0.72); if (y > 3.8 && y < 7 && abs(x) < 3.2 - max(0, y - 5.4) * 0.4) return y > 5.6 ? 'p' : 'B'; if (y < 5 && abs(a) < 1.3 && r < 8 - 0.7 * abs(cos(a * 6.6))) return abs(((a * 2.1 + 40.5) % 1) - 0.5) < 0.17 && r < 7.2 ? 'p' : r > 6.6 ? 'W' : r > 3.6 && r < 4.8 ? 'B' : 'P'; }),
  feather: blob(17, 17, (x, y) => { const [u, v] = turnTo(x, y, -PI / 4 - 0.06), w = 2.9 * Math.sqrt(max(0, 1 - ((u - 1.6) / 6.9) ** 2)); if (abs(v) < 0.5 && u < 7.6 && u > -9.4) return u < -4.6 ? 'n' : 's'; if (u > -5 && abs(v) < w && !(v > 0.4 && abs(u - 0.6) < 0.55 && v > 1) && !(v < -0.4 && abs(u - 3.6) < 0.5 && v < -1.1)) return v > 0 ? (u + v) % 2.4 > 1.6 ? '6' : 'W' : (u - v + 20) % 2.4 > 1.4 ? '5' : '6'; }),
  maple: blob(17, 17, (x, y) => { if (y > 3 && y < 8.2 && abs(x + 0.35 * (y - 3) * 0.4) < 0.7) return 'n'; const Y0 = y - 1.6, r = hypot(x, Y0); let a = atan2(x, -Y0); const lobe = [[0, 9], [1.02, 8], [-1.02, 8], [2.02, 5.6], [-2.02, 5.6]].reduce((m, [c, l]) => { const d = abs(((a - c + 3 * PI) % TAU) - PI); return max(m, l * max(0, 1 - (d / 0.62) ** 1.25)); }, 2.9); if (r < lobe) return [0, 1.02, -1.02].some((c) => abs(((a - c + 3 * PI) % TAU) - PI) * r < 0.55 && r < 7) ? 'o' : x > 0 ? 'r' : r < 3 ? 'o' : 'r'; }),
  acorn: blob(15, 18, (x, y) => { if (y < -6 && y > -9 && abs(x - 0.4) < 0.8) return 'm'; if (egg(x, y, 0, -2.6, 6.4, 3.9) && y < -0.6) return (floor(x + 20) + floor(y + 20)) % 2 ? 'm' : 'd'; if ((egg(x, y, 0, 0.4, 5.1, 6.8) && y >= -0.6) || (y > 5 && y < 8.2 && abs(x) < 0.7)) return x < -2.1 && y < 3 ? 'w' : x < 1.4 ? 'l' : 'n'; }),
  ginkgo: blob(17, 17, (x, y) => { const Y0 = y - 4.4, r = hypot(x, Y0), a = atan2(x, -Y0); if (y > 3.6 && y < 8.4 && abs(x - 0.25 * (y - 4)) < 0.65) return 'V'; if (abs(a) < 1.24 && r < 11.4 - 0.7 * abs(sin(a * 7)) && !(abs(a) < 0.1 && r > 6.4)) return r > 9.8 ? 'C' : abs(((a * 3.4 + 40) % 1) - 0.5) < 0.17 ? 'o' : 'y'; }),
  cone: blob(15, 18, (x, y) => { if (y < -7 && abs(x) < 0.7) return 'n'; const w = 5.9 * Math.sqrt(max(0, 1 - ((y - 0.8) / 7.8) ** 2)) * (y < -2 ? 0.94 : 1), row = floor((y + 8) / 2.2), f = ((y + 8) / 2.2) % 1, c = abs((((x + (row % 2) * 1.6) / 3.2 + 40) % 1) - 0.5); if (abs(x) < w) return f > 0.62 ? 'd' : c > 0.4 ? 'd' : f < 0.3 ? 'l' : 'n'; }),
  berry: blob(18, 16, (x, y) => { if (egg(x, y, -3.1, 3.4, 3.5, 3.5)) return egg(x, y, -4.2, 2.1, 1.1, 1.1) ? 'W' : x + y > 1.6 ? 'R' : 'r'; if (egg(x, y, 3.5, 3.8, 3.5, 3.5)) return egg(x, y, 2.4, 2.5, 1.1, 1.1) ? 'W' : x + y > 8.6 ? 'R' : 'r'; for (const m of [1, -1]) { const [u, v] = turnTo(x * m - 0.4, y + 1.8, -0.42), w = 2.7 * sin(PI * max(0, min(1, (u - 0.2) / 8))) + 0.5 * abs(sin(u * 1.6)); if (u > 0.2 && u < 8.2 && abs(v) < w) return abs(v) < 0.5 ? 'v' : v < 0 ? 'u' : 'V'; } if (abs(x) < 0.7 && y > -7 && y < 0) return 'n'; }),
  snowman: null,
  wish: blob(19, 18, (x, y) => { const Y0 = y - 0.9, r = hypot(x, Y0), a = atan2(x, -Y0), d = abs((((a + 5 * TAU) / (TAU / 5)) % 1) - 0.5) * 2, edge = 3.9 / (1 - 0.575 * d ** 0.9); if (r < edge) return r < 3 ? 'W' : r > edge - 1.5 && x + Y0 > 1 ? 'o' : 'y'; }),
  pebble: blob(17, 13, (x, y) => { const [u, v] = turnTo(x, y, -0.12); if (((abs(u) / 7.4) ** 2.4 + (abs(v) / 5) ** 2.4) < 1) return abs(u - 1.8 + v * 0.5) < 1 ? 'W' : v < -2 ? 'g' : v > 2 || u > 5.4 ? 's' : 'h'; }),
};
/** 灯光照到的地上：一摊淡淡的亮 */
const pool = (w, h, c) => { const o = board(w, h); for (let y = 0; y < h; y++) { const q = (y + 0.5 - h / 2) / (h / 2), n = round((w / 2) * Math.sqrt(1 - q * q)); o.box(w / 2 - n, y, n * 2, 1, c); } return o.rows(); };
const PROPS = { ...S, ...Object.fromEntries(['scope1', 'scope2', 'scope3'].map((n) => [n + 'l', flip(S[n])])), _frame: frame(), _leaf2: leaf(16), _leaf1: leaf(9, 2), _leaf0: leaf(4, 3), _leafb2: flip(leaf(16)), _leafb1: flip(leaf(9, 2)), _leafb0: flip(leaf(4, 3)), _rod: [`k${'n'.repeat(44)}k`, `k${'m'.repeat(44)}k`], _pot: ['..V.u..', 'u.VuV.V', '.uVvVu.', '..kvk..', '.knlmk.', '.knnmk.', '..kkk..'], _pot2: ['.V..u..', '.uVuVV.', 'u.VvVu.', '..kvk..', '.knlmk.', '.knnmk.', '..kkk..'],
  _doorway: doorway(), _door3: door(26), door3: door(26), _door2: door(14, 2), door2: door(14, 2), _door1: door(5, 3), door1: door(5, 3), radio0: radio(false), radio1: radio(true), _pool: pool(44, 12, 'y'), _poolw: pool(44, 12, 'W'), _shade: pool(38, 6, 'E'), _shade2: pool(20, 4, 'E'), _none: ['.'], _wick: S.wick, _warm: pool(17, 5, 'y'), _slit: ['.oooooooooooooooooooo.', 'oyyyyyyWWWWWWWWyyyyyyo', '.oyyyyyyyyyyyyyyyyyyo.', '...oooyyyyyyyyyyooo...', '.......oooooooo.......'] };
Object.assign(PROPS, TOYS, FEST);      // 铺盖、手影、鱼竿那一批，在 toys.js；倒数的数字和烟花，在 fest.js
for (const [k, v] of Object.entries(SKY)) { PROPS['_sky' + k] = sky(...v); PROPS['_out' + k] = outside(v[0], v[1], ...PAST[k]); }
for (let i = 0; i < 6; i++) { PROPS['_cur' + i] = curtain(i / 6, 1); PROPS['_curb' + i] = flip(curtain((i + 2.4) / 6, 0.9)); PROPS['_curs' + i] = curtain(i / 6, 0.42); PROPS['_curbs' + i] = flip(curtain((i + 1.6) / 6, 0.36)); } PROPS._cur = curtain(0, 0); PROPS._curb = flip(curtain(0, 0));
for (let i = 1; i <= 8; i++) { PROPS['_draww' + i] = trace(WIN.w, WIN.h, i / 8); PROPS['_drawd' + i] = trace(DOOR.w, DOOR.h, i / 8); PROPS['_drawb' + i] = trace(BED.w, BED.h, i / 8); }
/** 这个月份、这个钟点，外头是什么天。冬天黑得早，夏天黑得晚 */
const skyAt = (hour, month) => { const cold = month >= 11 || month <= 2, hot = month >= 5 && month <= 8, up = cold ? 7 : hot ? 5 : 6, down = cold ? 16 : hot ? 19 : 17; return hour < up || hour >= down + 2 ? 'night' : hour < up + 1 ? 'dawn' : hour < down ? 'day' : 'dusk'; };
const seasonOf = (month) => (month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter');
/** 出门一趟，兜里揣回来什么 */
const FINDS = { spring: ['petal', 'clover', 'feather', 'pebble'], summer: ['shell', 'clover', 'feather', 'pebble'], autumn: ['maple', 'acorn', 'ginkgo', 'feather'], winter: ['snowman', 'cone', 'berry', 'feather'] };
for (const f of new Set([...Object.values(FINDS).flat(), 'wish'])) { PROPS['_' + f] = S[f]; PROPS['big' + f] = BIG[f] ?? S.man; }      // 捡回来的，下回开窗的时候摆在窗台上
/** 风里带着什么 */
const DRIFT = { spring: ['blow1', 'blow2'], summer: ['green1', 'green2'], autumn: ['leaf1', 'leaf2'], winter: ['snow1', 'snow2'] };

return { PROPS, INK2, WIN, DOOR, FINDS, DRIFT, skyAt, seasonOf }; })();
const { plays } = (() => {
// 第二批小段子：上床睡觉、爬上窗口、坐在窗口上钓鱼、晚上拿灯比手影、跨年倒数。规矩和 skits.js 开头写的一样，一段戏一个 function*；道具在 toys.js，动作在 ../moves/antics.js。

function plays({ s, q, L, stage, bit, dust, sparks, rnd, grip, pics, put, fade, pack, during, stand, show, play, loop, look, go, turn, nail, note, when, breath, raised, soft, clamp, X, Y, hang, hush, plug, bounce }) {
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

return { plays }; })();
const { theatre } = (() => {
// 小段子：他闲下来做的事，和「定时提醒」那四段。一段戏写成一个 function*，从上往下一句一句演，yield 一次就是过了一小步（brain.js 每一小步叫它一下）。
//   在他自己站的地方演的（HOME_），鼠标一动就收，不耽误跟着光跑；要走开去演的（BREAK_），鼠标爱去哪去哪，他演他的，光自己照样能点，只有鼠标凑到他跟前才收摊让开。
//   要什么东西，就用灯照出来：举着灯画一个框，窗就在那儿了（《阿罗有支彩笔》里的小孩就是这样回家的）。收摊的时候东西散成几点光。
//   台上的东西放在 stage 里：{ art 哪张图（或者一个函数，每一刻自己挑）, l t 左上角在第几格（写 r 就是右边对齐）, a 多实 }，先放的在后面。

function theatre({ s, L, M, q, stage, bit, dust, sparks, rnd, grip, hand, hang, hush, plug, pics }) {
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

return { theatre }; })();
// 栖迟当鼠标：什么时候做什么。网页预览和 Windows 小程序用的都是这一份，画面只由时间和鼠标决定，同样的鼠标轨迹走出来一格不差。
//   真正点到的地方是那点光（系统鼠标），一点不慢；他是追着光跑的人，自己有重量：起步要蹬地，急停要刹车，掉头要转身，碰到窗口边要翻过去。
//   每一帧给它：now 几秒、x y 光在哪、scale 他身上一格几个真像素、buttons 按着哪几个键（1 左 2 右 4 中）、kind 现在是哪种光标、wheel 滚轮这一帧滚了多少像素、
//               box 他能站的范围 [左, 上, 右, 下]、work 去掉任务栏还剩哪一块（演「定时提醒」的时候站在任务栏上面，不压着它；不写就和 box 一样）、at(x, y) 屏幕上这一点是哪个窗口 { id, r: [左, 上, 右, 下], menu 是不是弹出来的菜单 }（没有就是 null）、hour 现在几点（夜里他困得早）、want 点名要看哪件小事（预览页的按钮、右下角菜单的「现在就动一下」用；'enter' 是从光里跳出来，'break' 是起来动一动，四段轮着来）、away 鼠标这会儿藏起来了（打字、全屏看视频），他也跟着躲进光里、
//               month 现在几月（窗外的天、风里带着什么）、rest 坐多少秒就起来动一动（0 是关着）、quiet 鼠标和键盘多少秒没人碰了（只知道多久，不知道按了什么；不写就只看鼠标）、brisk 出门那一趟走快点（预览页用）
//   它回答：哪一张小图（-1 就是人不在，只画飘着的）、脚底在哪、影子多大、灯荡到哪一档、眼睛是不是闭着、旁边飘着哪些小东西。画的人照着贴就行，先后见 film.mjs 的 paint。
const { min, max, abs, exp, hypot, sin, cos, floor, round, ceil, PI, sign } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), near = (dt, t) => 1 - exp(-dt / t), TAU = 2 * PI, wrap = (k) => ((k % 16) + 16) % 16;

// ---------- 光和小东西长什么样。一个字一格：k 深蓝边、o 橙、y 黄、W 亮、r 红、g h 灰尘、b 汗、a 灭了的灰 ----------
export const INK = { ...INK2, k: '#14192f', o: '#ff9a4a', y: '#ffc670', W: '#fff6dc', r: '#e0604c', g: '#d9d1e2', h: '#9a90b2', b: '#8fc3ea', a: '#6f6a86' };
const flip = (a) => a.map((r) => [...r].reverse().join('')), turn90 = (a) => [...a[0]].map((_, x) => a.map((r) => r[x]).join(''));
const TALL = ['...k...', '..kyk..', '.kyyyk.', 'kkkokkk', '..kok..', '..kWk..', '..kok..', 'kkkokkk', '.kyyyk.', '..kyk..', '...k...'], SLANT = ['kkkkk....', 'kyyyk....', 'kyyok....', 'kyokok...', 'kkkkWkkkk', '...kokoyk', '....koyyk', '....kyyyk', '....kkkkk'];
/** 每种光标，光变成什么形状：[图, 点到的是第几列第几行] */
export const LIGHTS = {
  arrow: [['.kkk.', 'kooyk', 'koWok', 'kyook', '.kkk.'], 2, 2], hand: [['...k...', '..kyk..', '.kkokk.', 'kyoWoyk', '.kkokk.', '..kyk..', '...k...'], 3, 3],
  text: [['kkk.kkk', 'kyykyyk', 'kkkykkk', '..kyk..', '..kyk..', '..kok..', '..kWk..', '..kok..', '..kyk..', '..kyk..', 'kkkykkk', 'kyykyyk', 'kkk.kkk'], 3, 6],
  wait: [['.kkk.', 'kaaak', 'kakak', 'kaaak', '.kkk.'], 2, 2], busy: [['.kkk.', 'kooyk', 'koWok', 'kyook', '.kkk.'], 2, 2],
  no: [['..kkkkk..', '.krrrrrk.', 'krkkkkrrk', 'krk.krkrk', 'krkkrkkrk', 'krkrk.krk', 'krrkkkkrk', '.krrrrrk.', '..kkkkk..'], 4, 4],
  ns: [TALL, 3, 5], we: [turn90(TALL), 5, 3], nwse: [SLANT, 4, 4], nesw: [flip(SLANT), 4, 4],
  move: [['.....k.....', '....kyk....', '...kyyyk...', '..kkkokkk..', '.kykkokkyk.', 'kyyooWooyyk', '.kykkokkyk.', '..kkkokkk..', '...kyyyk...', '....kyk....', '.....k.....'], 5, 5],
  cross: [['...kkk...', '...kyk...', '...kyk...', 'kkkkkkkkk', 'kyykWkyyk', 'kkkkkkkkk', '...kyk...', '...kyk...', '...kkk...'], 4, 4],
  help: [['.........kkkk.', '.kkk....kyyyyk', 'kooyk...kykkyk', 'koWok....kkyyk', 'kyook....kyyk.', '.kkk.....kkk..', '.........kyk..', '.........kkk..'], 2, 3],
  up: [['...k...', '..kyk..', '.kyyyk.', 'kyyoyyk', 'kkkokkk', '..kok..', '..kok..', '..kok..', '..kkk..'], 3, 1], pen: [['.....kk.', '....kyyk', '...kyyk.', '..kyyk..', '.kyyk...', 'kWok....', 'kkk.....'], 1, 5],
};
/** 旁边飘的：灰尘、火星、睡着的 z、吓一跳的感叹号、转晕了的星星、汗、哼的歌、小石子、手按到窗沿时亮起来的那一截（竖的、横的） */
export const BITS = { puff3: ['.gg.', 'gggh', 'gghh', '.hh.'], puff2: ['gg', 'gh'], puff1: ['h'], spark2: ['.o.', 'oWo', '.o.'], spark1: ['y'], ember: ['kkkk', 'koyk', 'kyok', 'kkkk'], z: ['kkkkkk', 'kWWWWk', 'kkkWkk', 'kkWkkk', 'kWWWWk', 'kkkkkk'], zz: ['kkkkkkk', 'kWWWWWk', 'kkkkWkk', 'kkkWkkk', 'kkWkkkk', 'kWWWWWk', 'kkkkkkk'], bang: ['kkkk', 'kyyk', 'kyyk', 'kyyk', 'kkkk', 'kyyk', 'kkkk'], star: ['..k..', '.kyk.', 'kyWyk', '.kyk.', '..k..'], drop: ['.k..', 'kbk.', 'kbbk', '.kk.'],
  note: ['..kkk', '..kyk', '..kkk', 'kkky.', 'kyyk.', '.kk..'].map((r) => r.replace('ky.', 'kyk')), stone: ['.kk.', 'khgk', '.kk.'], sillV: [...'oyyyWWWyyyo'], sillH: ['oyyyWWWyyyo'], ...PROPS };
/** 画在他身后的：灰，和名字用下划线开头的道具。别的画在他身前 */
export const BEHIND = /^(puff|_)/;

const PUSHY = { we: 1, nwse: 1, nesw: 1 }, LIFTY = { ns: 1, move: 1, up: 1 }, READY = { text: 1, pen: 1 }, OVER = { ns: 11, move: 12, up: 7 };
/** 要动手的那几种：推拉、搬、指着字。停住了，或者按下去了，才算数；快速划过去的，当普通箭头 */
const HANDY = { ...PUSHY, ...LIFTY, ...READY };
/** 站着没事的时候做的小事：[做什么, 几秒, 朝哪边]，中间都要东张西望一会儿。波浪号开头的是 skits.js 里的一小段戏，演完才算 */
const PASTIME = [['rock', 4.5], ['swing', 4.2], ['kick', 0.7, 2], ['crouch', 4.2, 2], ['stretch', 1.9], ['warm', 4.4], ['sneeze', 1.4], ['yawn', 2]], LOOKS = [3.4, 2.6, 4.2, 3, 3.6];
/** 穿什么就老惦记着做什么：雨天蹲下画圈、伸手接雨，出远门的站不住、老往远处望，冬天烤手、堆雪人，穿睡衣的揉眼睛打哈欠（坐得早、睡得早），夏天哼歌扇扇子，恐龙那身追自己的尾巴 */
const ANY = ['~drink', '~shine', '~juggle', '~firefly', '~butterfly', '~fallen', '~roof', '~shadow'], HABITS = { plain: ['rock', 'swing', 'kick', 'crouch', 'stretch', 'warm', 'sneeze', '~snow', ...ANY], rain: ['crouch', '~rain', 'rock', '~rain', 'kick', 'sneeze', ...ANY], cape: ['stretch', '~far', 'kick', '~far', 'rock', ...ANY], winter: ['warm', '~snowman', 'sneeze', '~snow', 'rock', ...ANY], nap: ['yawn', '~eyes', 'stretch', '~eyes', 'rock', ...ANY], summer: ['swing', '~fanning', 'kick', '~fanning', 'crouch', ...ANY], gown: ['~orbit', 'stretch', '~far', '~orbit', 'rock', ...ANY], festive: ['~sparkler', 'crouch', 'kick', '~sparkler', 'warm', ...ANY], dino: ['~chase', 'stretch', 'kick', '~chase', 'crouch', ...ANY] };
const GLANCE = [[0, 0, 1.8], [0, 1, 1.6], [2, 0, 1.2], [0, 0, 1.2], [-2, 0, 1.3], [-1, 1, 1.1], [0, 0, 2], [3, 0, 0.9], [1, 0, 0.7], [0, 1, 1.4], [-3, 0, 1], [0, 0, 1.6]];
const SIT = 48, DOZE = 72, SLEEP = 90, HOME = 46, HELD = 0.53, BOLT = 0.24;
/** 这些动作之间本来就连得上，别的换过去要补两张中间的 */
/** 晕多久才坐下去 */
const DIZZY = 1.7;
const EASY = /^(stand|look|walk|shuffle|settle2?|reach|read)$/, BEDTIME = /^(nap|dino)$/, LYING = /^(down|sit|nod|sleep)$/, CUT = /^(sit|down|nod|sleep|look|swing|crouch|stretch|sneeze|pant|pat|kind|dizzy|relit|rock|kick|warm|yawn|place|teeter)$/;

/** 后来才加的动作。用老一版白模拍出来的角色没有这些，照样能用，只是少演几段（skits.js 的 NEED） */
export const LATER = /^(flop|tuck|lie|roll|squat|marvel|puppet|scoot|climb|scrabble|mount|fish|slide|latch|shin|count|coil|blast|greet|plop|admire|rattle|dazzle)$|_/;
/** 这个角色缺不缺最早就有的动作。ours 是栖迟自己那张表 */
export const fits = (his, ours) => his.hang?.length > 0 && his.rects?.length >= his.hang.length * 2 && !!his.lids && Object.entries(ours.moves).every(([k, m]) => { const o = his.moves?.[k]; return o ? o.n > 0 && JSON.stringify(o.dirs) === JSON.stringify(m.dirs) && (o.at + (Array.isArray(o.dirs) ? o.dirs.length : o.dirs) * o.n) * 3 <= his.hang.length : LATER.test(k); });

/** 坐下去、站起来的那一头，和坐着是同一个样子；换坐法的时候中间补的两张按这个找 */
const seat = (n) => (n === 'down' ? 'sit' : n);
/** 做这些的时候眼睛是闭着的：[从第几张, 到第几张]。打哈欠、伸懒腰闭在最使劲的那几张上，喝水闭在仰头那一口 */
const SHUT = { sleep: [0, 99], yawn: [5, 13], stretch: [6, 13], rubeye: [0, 99], sip: [7, 12] };

export function qichi(book, { seed = 7 } = {}) {
  const L = legs(0), M = { ...book.moves }, out = { f: 0, x: 0, y: 0, shadow: [0, 0, 8, 1], bits: [], light: 'arrow', doing: '', lamp: null, shut: false }, bits = [], lamp = lantern({ beat: 0.56, calm: 4.2, most: 62 }), body = lantern({ long: 24, beat: 1.15, calm: 1.3 });
  let r0 = seed >>> 0; const rnd = () => { r0 = (r0 + 0x6d2b79f5) >>> 0; let t = r0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const s = { on: false, t: 0, px: 0, py: 0, vx: 0, vy: 0, bx: 0, by: 0, mode: 'free', at: 0, k: 0, name: 'stand', i: 0, down: 0, downAt: -9, upAt: -9, downX: 0, downY: 0, drag: false, slack: 0, act: null, actAt: 0, idle: 0, glance: 0, look: 0, lift: 0, lookAt: 0, taps: [], fast: 0, slow: 0, phase: 0, shake: [], lastSign: 0, mill: 0, millAt: -9, millDir: 0, side: 1, kind: 'arrow', scale: 1, hop: 0, ran: 0, spin: false, still: 0, calm: 0, kindAt: 0, reach: -9, spun: 0, haulAt: 0, walls: [], handX: 0, handY: 0, handT: -9, handIn: null, leap: null, leapt: -9, high: 0, face: 0, blinkAt: 2.4, blinks: 1, bridge: null, shown: 'stand', shownK: 0, notice: 0, lampT: 0, rawWas: 'arrow', came: -9, away: null, wasGo: 0, menu: null, menuUp: -9, rightAt: -9, first: 0, want: null, peek: 0, sleepy: 1, fresh: -99, task: null, turn: 0, skit: null, call: null, due: 0, next: 0, sat: null, left: false, seen: -99, gift: null, found: [], up: 0, perched: false, hidden: false, lying: false, closed: false, crowd: 0, brisk: false, dark: false, dt: 0, hook: null, slide: null, put: null, read: false, wobbled: -9, yawned: -999, tries: 0, stars: 0, outings: 0, rush: 0, ride: null, eve: Infinity, fete: null, wished: '', weak: 0, told: 0, dimAt: 0, flare: -9, glim: -9, lag: 0 };
  let todo = HABITS.plain, drowsy = 1, cosy = false, bag = [], last = ''; const ask = {}, stage = [];
  const nearestDir = (m, k) => { if (m.dirs === 16) return k; if (m.dirs === 8) return round(k / 2) % 8; let b = 0; m.dirs.forEach((d, i) => { if (abs(arc(k, d * 2)) < abs(arc(k, m.dirs[b] * 2)) - 1e-6) b = i; }); return b; }, dirOf = (name, k) => nearestDir(M[name], wrap(round(k)));
  const frame = (name, k, i) => { const m = M[name]; return m.at + dirOf(name, k) * m.n + min(m.n - 1, max(0, floor(i))); }, loop = (name, t, fps) => floor(t * fps) % M[name].n, once = (name, t, len) => clamp(floor((t / len) * M[name].n), 0, M[name].n - 1);
  /** 手离脚底多远（格）：one 是右手，否则是两只手中间 */
  /** 举灯：头四张是举上去，后面八张是举着，胳膊慢慢沉、再托一把 */
  const raised = (a) => (a < 0.24 ? floor(a / 0.06) : 4 + (floor((a - 0.24) / 0.3) % 8));
  const hand = (name, k, one = true) => { const h = M[name].hand[dirOf(name, k)]; return one ? [h[0], h[1]] : [h[2], h[3]]; };
  /** 就这一张图上，抓着东西的那只手在哪 */
  const grip = (name, k, i) => { const h = M[name].hands[dirOf(name, k)], j = clamp(floor(i), 0, M[name].n - 1) * 2; return [h[j], h[j + 1]]; };
  /** 人一醒，头顶上还飘着的 z 跟着就散 */
  const hush = () => { for (const b of bits) if (b.art === 'z' || b.art === 'zz') b.life = min(b.life, s.t - b.t + 0.12); };
  const bit = (art, x, y, o = {}) => { if (bits.length < 60) bits.push({ art, x, y, vx: 0, vy: 0, g: 0, t: s.t, life: 0.4, ...o }); };
  /** 灰：从脚边扬起来，往后飘，越来越小 */
  const dust = (x, y, dx, dy, n, big) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = 14 + rnd() * 22; bit(big && i < n * 0.6 ? 'puff3' : 'puff2', x + (rnd() - 0.5) * 5, y + (rnd() - 0.5) * 2, { vx: dx + cos(a) * v, vy: dy + sin(a) * v * 0.4 - 8 - rnd() * 10, g: 10, life: 0.26 + rnd() * 0.2, dust: true }); } };
  const sparks = (x, y, n, v = 60) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd() * 0.6, q = v * (0.6 + rnd() * 0.7); bit(i % 3 ? 'spark1' : 'spark2', x, y, { vx: cos(a) * q, vy: sin(a) * q, g: 90, life: 0.22 + rnd() * 0.2 }); } };
  const begin = (act) => { s.act = act; s.actAt = s.t; };
  /** 朝 k 走的时候，前面 f 格的那只脚在画面上离脚底多远 */
  const toe = (k, f) => [sin((k * PI) / 8) * f, cos((k * PI) / 8) * f * 0.514];
  /** 从 (x0,y0) 到 (x1,y1) 这一段，先穿过这个框的哪条边 */
  function crossed([l, t, r, b], x0, y0, x1, y1) {
    let best = null; const see = (axis, at, a0, a1, b0, b1, lo, hi) => { if (a0 === a1) return; const q = (at - a0) / (a1 - a0); if (q < 0 || q > 1 || (best && q >= best.q)) return; const c = b0 + (b1 - b0) * q; if (c < lo - 1 || c > hi + 1) return; best = { q, axis, at, lo, hi, dir: sign(a1 - a0), t: s.t }; };
    see('x', l, x0, x1, y0, y1, t, b); see('x', r, x0, x1, y0, y1, t, b); see('y', t, y0, y1, x0, x1, l, r); see('y', b, y0, y1, x0, x1, l, r); return best;
  }

  /** 插上电的那一下：一道小闪电落进灯里，灯先黑一下，再轰地亮 */
  const plug = () => { const S = s.scale, h = s.hook; s.flare = s.t + BOLT; s.lit = false; if (h) bit('bolt', s.bx / S + h.sx + 3, s.by / S + h.sy - 4 - 150 * BOLT, { vx: -3 / BOLT, vy: 150, life: BOLT }); };
  const skits = theatre({ s, L, M, q: ask, stage, bit, dust, sparks, rnd, grip, hand, hang: (name, k, i) => { const f = frame(name, k, i) * 3; return [book.hang[f], book.hang[f + 1]]; }, hush, plug, pics: BITS });
  /** 下一件小事：像发牌，洗好一副发完了再洗，样样轮得到，也不会连着两回一样（俄罗斯方块发方块就是这个办法） */
  const deal = () => { for (let n = 0; n < 60; n++) { if (!bag.length) { bag = todo.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === last) bag.reverse(); } const name = bag.pop(); if (name === last || (name[0] === '~' && !skits.can(name.slice(1)))) continue; last = name; return PASTIME.find((p) => p[0] === name) ?? [name, 99]; } return PASTIME[0]; };

  const think = (q) => {
    const { x, y, scale, box } = q, raw = LIGHTS[q.kind] ? q.kind : 'arrow', now = q.now; let buttons = q.buttons | 0, want = q.want;
    if (!s.on) Object.assign(s, { on: true, t: now, px: x, py: y, bx: x, by: y + HOME * scale, scale, idle: now, lampT: now, blinkAt: now + 2.4 }); if (scale !== s.scale) { s.bx = x + ((s.bx - x) / s.scale) * scale; s.by = y + ((s.by - y) / s.scale) * scale; s.scale = scale; lamp.on = body.on = false; s.walls.length = 0; }
    // 坐了多久：五分钟没碰鼠标键盘，就算起来过了，从头算。到点只记一笔，等他手头没事、鼠标也停着的时候再演（tick 里）
    Object.assign(ask, { box: q.work ?? box, at: q.at, hour: q.hour, month: q.month, quiet: q.quiet ?? now - s.idle, date: q.date, secs: q.secs }); fuel(q.power ?? -1); s.fete = fete(q.date); s.eve = s.fete?.eve ? 86400 - q.secs : Infinity; s.brisk = !!q.brisk; if (s.sat === null || ask.quiet >= 300) { s.left = s.sat !== null; s.sat = now; s.due = 0; } else if (s.left && ask.quiet < 2) { s.left = false; s.sat = s.seen = now; } if (!(q.rest > 0) || (s.skit && s.skit.rest)) s.due = 0; else if (!s.due && now - s.sat >= q.rest) s.due = now;
    // 鼠标藏起来，他跳回光里；鼠标回来，他再从光里跳出来。只藏了一眨眼的不算
    const k0 = s.skit, busy = q.away && k0 && !k0.home && !q.full; if (q.away && !busy) { if (k0) { if (k0.rest) broke(k0); quit(); } if (s.away === null) { s.away = now; dust(s.bx / scale, s.by / scale - 16, 0, -10, 7, true); sparks(x / scale, y / scale, 6); } s.t = now; s.px = x; s.py = y; return gone(); }
    if (!busy && s.away !== null) { const long = now - s.away > 0.4; s.away = null; s.t = now; s.px = x; s.py = y; s.vx = s.vy = 0; if (long) enter(); } if (want === 'enter') { enter(); want = null; }
    const span = clamp(now - s.t, 0, 0.1), n = max(1, ceil(span * 120)), dt = span / n, x0 = s.px, y0 = s.py, v0 = hypot(s.vx, s.vy), left = (buttons & 1) > 0, right = (buttons & 2) > 0, was = s.down;
    // ---- 哪种光标：光的样子马上变；他要等光停住（或者按下去）才动手，快速划过去的不算
    const kind = HANDY[raw] && !left && !(s.kind === raw ? v0 < 110 : s.calm > 0.1) ? 'arrow' : raw;
    // 停在边上推哪边：他从哪边来，就朝哪边推
    if (PUSHY[raw] && raw !== s.rawWas) { const dx = x - s.bx, dy = y + 23 * scale - s.by; s.face = raw === 'we' ? (dx >= 0 ? 4 : 12) : raw === 'nwse' ? (dx + dy >= 0 ? 2 : 10) : dx - dy >= 0 ? 6 : 14; }
    if (kind !== s.kind) { const old = s.kind; s.kind = kind; s.kindAt = now; if (old === 'wait') { begin('relit'); sparks(x / scale, y / scale, 8); } }
    // 软件里头的分隔条（窗口没换，可光标变成了左右箭头）：快速划过去也算一条边，先记着，等他自己跑到那儿再翻
    if ((PUSHY[raw] || raw === 'ns') && raw !== s.rawWas && !left && v0 > 150) { const ax = raw === 'ns' || (raw !== 'we' && abs(s.vy) > abs(s.vx)) ? 'y' : 'x', at = ax === 'x' ? x : y, o = ax === 'x' ? y : x; if (!s.walls.some((w) => w.axis === ax && abs(w.at - at) < 30 * scale)) s.walls.push({ axis: ax, at, lo: o - 90 * scale, hi: o + 90 * scale, dir: sign(ax === 'x' ? s.vx : s.vy) || 1, t: now }); } s.rawWas = raw;
    if (q.hour !== undefined) s.sleepy = (q.hour >= 23 || q.hour < 6 ? 0.55 : 1) * drowsy; if (want) { const rest = { sit: SIT, nod: DOZE, sleep: SLEEP }[want]; s.act = null; if (want === 'break' || skits.away[want] || skits.home[want]) { if (s.skit) quit(); s.call = want; } else if (rest) { s.read = true; s.idle = now - rest * s.sleepy - 0.1; } else { s.want = { name: want, t: now }; s.idle = now - 1.4; } }
    // ---- 弹出了菜单：字都在光的下面，他站着就挡住了。让到菜单旁边去，举灯照着。菜单里又弹出一层，算一整块
    // 菜单的角是圆的，刚弹出来时光正好在角上，所以旁边也问一问
    const m0 = s.menu; let here = q.at && !left ? q.at(x, y) : null; if (q.at && !left && !(here && here.menu) && (m0 || now - s.rightAt < 3)) for (const [i, j] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) { const h = q.at(x + i * scale, y + j * scale); if (h && h.menu) { here = h; break; } }
    if (here && here.menu) { const r = [...here.r]; if (m0 && m0.id !== here.id && m0.r[0] < r[2] + 9 * scale && r[0] < m0.r[2] + 9 * scale) { r[0] = min(r[0], m0.r[0]); r[2] = max(r[2], m0.r[2]); } const side = m0 ? m0.side : !box || r[0] - 24 * scale > box[0] ? -1 : 1; s.menu = { id: here.id, r, side, t: now, y: m0 && abs(y - m0.y) < 9 * scale ? m0.y : y }; } else if (m0 && (now - m0.t > 0.16 || left)) s.menu = null;
    // ---- 按键
    if (left && !(was & 1)) { s.taps = s.taps.filter((t) => now - t < 1.6); s.spin = s.taps.length > 0 && now - s.taps[s.taps.length - 1] < 0.36; s.taps.push(now); s.downAt = now; s.downX = x; s.downY = y; s.drag = false; wake(); s.walls.length = 0; if (!HANDY[kind]) begin('tap'); sparks(x / scale, y / scale, kind === 'hand' ? 9 : 5, kind === 'hand' ? 75 : 50); }
    if (!left && was & 1) { s.upAt = now; if (s.act === 'hang') { s.held = now - s.actAt; s.fall = 0; s.lx = clamp(s.vx, -520, 520); begin('drop'); } if (s.drag && s.mode === 'haul' && kind === 'arrow' && v0 < 160) begin('place'); s.drag = false; if (s.taps.length >= 7) { s.taps = []; begin('pant'); } }
    if (right && !(was & 2)) { wake(); begin('lamp'); s.rightAt = now; } if (s.menu && s.act === 'lamp' && !right) s.act = null; if (!right && was & 2) s.upAt = now; if (buttons & 4 && !(was & 4)) { wake(); begin('boot'); }
    // 按下去马上拖：他举着光跟着走。先按住、已经被拎起来了再动：就这么拎着走
    if (left && !s.drag && s.act !== 'hang' && hypot(x - s.downX, y - s.downY) > 4 * scale) { s.drag = true; if (s.act === 'tap') s.act = null; }
    s.down = buttons;
    // ---- 滚轮：地在动，他原地走
    if (q.wheel) { s.mill += q.wheel / scale; s.millAt = now; s.millDir = q.wheel > 0 ? 0 : 8; wake(); }
    for (let i = 0; i < n; i++) { s.t += dt; tick(dt, x0 + ((x - x0) * (i + 1)) / n, y0 + ((y - y0) * (i + 1)) / n); }
    s.t = now; return draw(x, y);

    /** 笔记本的电就是他的灯油：没插电、只剩两成，灯开始一闪一闪；只剩一成，多半是暗的。一插上电，灯一下子亮回来。left 是没插电的时候还剩百分之几，插着电、台式机都是 -1 */
    function fuel(left) {
      const was = s.weak; s.weak = left >= 0 && left <= 10 ? 2 : left >= 0 && left <= 20 ? 1 : s.skit?.name === 'dim' && s.skit.named && s.flare < s.skit.t0 ? 2 : 0; if (s.weak || !was) return;
      s.told = 0; s.dimAt = 0; if (s.t >= s.flare) plug(); if (!s.act && s.mode === 'free' && !s.down && !s.skit) begin('relit');
    }
    /** 从光里跳出来：脚从光那么高落到地上 */
    function enter() { quit(); Object.assign(s, { bx: x, by: y + 6 * scale, mode: 'free', act: 'drop', actAt: now, fall: 0, lx: 0, held: 0, down: 0, drag: false, idle: now, still: 0, fast: 0, bridge: null, shown: 'fall', want: null, leap: null, came: now }); L.set('stand'); L.vx = L.vy = 0; L.level = 0; L.point(0); s.walls.length = 0; lamp.on = body.on = false; sparks(x / scale, y / scale, 10, 80); }
    /** 人不在：只剩飘着的灰和火星 */
    function gone() { floating(scale); return Object.assign(out, { f: -1, x: round(s.bx), y: round(s.by), shadow: [round(s.bx), round(s.by), 0, 0], lamp: null, shut: false, light: raw, doing: 'away', mode: 'away', scene: '' }); }

    /** 起来动一动的时候到了，或者点了名：演哪一段。先在原地打哈欠、伸懒腰，再走开去演 */
    function perform(name, pass = false, named = false) {
      const rest = !skits.home[name], turn = name === 'break'; if (turn) { name = skits.BREAKS[s.next % skits.BREAKS.length]; s.next++; } s.lying = LYING.test(s.act ?? '') && s.act !== 'down'; if (s.lying) s.name = 'sit'; s.act = null; s.stars = 0; s.want = null; s.crowd = 0; L.vx = L.vy = 0; if (L.mode !== 'stand') L.set('stand'); s.mode = 'skit'; const k = (s.skit = { name, rest, turn, pass, named, home: name !== 'newyear', there: false, kind, t0: s.t }); if (!k.home) s.wished = s.fete ? s.fete.kind + s.fete.year : '';
      k.gen = rest ? (function* () { yield* skits.wakeup(s.t - s.yawned < 150 || s.tries > 1); s.yawned = s.t; s.tries = 0; k.home = false; yield* skits.away[name](); })() : skits.home[name](); if (rest) s.due = 0;
    }
    /** 起来动一动，动到一半被打断：在跟前刚打哈欠就被叫走的，过两分钟再来，还是这一段；走开去演的，刚开头就被赶走，过五分钟；演得差不多了就算动过了 */
    function broke(k) { const soon = k.home ? 120 : s.t - k.t0 < 14 ? 300 : 0; s.sat = s.t - (soon && q.rest > soon ? q.rest - soon : 0); if (k.home) { s.tries++; if (k.turn) s.next--; } }
    /** 演完了，或者鼠标来了：收摊。东西自己会淡掉 */
    function quit() { const k = s.skit; if (!k) return; s.skit = null; k.gen.return(); skits.strike(); Object.assign(s, { hidden: false, up: 0, perched: false, lying: false, closed: false, dark: false, bright: false, floor: null, put: null, mode: 'free', idle: s.t, still: 0, task: null }); L.set('stand'); L.vx = L.vy = 0; L.point(round(s.k) % 16); }
    function play(dt, X, Y, v, moving) {
      const k = s.skit; s.dt = dt; const dx = abs(X - s.bx) / scale, dy = (s.by - Y) / scale, inside = !s.hidden && !q.away && dx < 34 && dy > -14 && dy < 74; s.crowd = inside && k.there ? s.crowd + dt * (moving ? 1 : 0.4) : max(0, s.crowd - dt * 0.5);      // 停在他身上不走，也算凑过来了；一划而过的不算，他还在走过去的路上也不算
      // 在跟前演的，鼠标一动就收；走开去演的，鼠标真凑过来了才收。刚打哈欠就被打断，等会儿再来；打断过两回，下回不打哈欠了，抬头看你一眼就自己走
      // 在床上睡熟了（deep）：轻轻挪，他赖床；拽走、点一下、滚个不停，才惊醒。到点该起来动一动了，自己醒
      if (k.home && !k.deep && s.eve < 11.4 && s.eve > 4.2) return quit(); if (s.eve < 26) k.leave = true;      // 快到零点了：手上的先收，床上的先起
      if (k.deep) { k.roll = s.t - s.millAt < 0.22 ? (k.roll ?? 0) + dt : max(0, (k.roll ?? 0) - dt * 0.3); if (!k.alarm && (s.down || s.menu || k.roll > 0.9 || hypot(X - s.bx, Y + HOME * scale - s.by) > 150 * scale || (v > 60 && s.stir && s.t - s.stir >= 0.07))) k.alarm = s.t; else if (moving || s.t - s.millAt < 0.05) k.nudge = s.t; if (s.due && s.still > 2.5) k.leave = true; }
      else if (k.home ? moving || s.down || s.menu || (kind !== k.kind && !k.rest) : (inside && s.down) || s.crowd > 0.34) { if (k.rest) broke(k); return quit(); }
      s.closed = false; if (k.gen.next().done) { const stay = s.staySit, idle = s.idle; quit(); if (k.pass) s.idle = idle; if (stay) { s.staySit = false; s.act = 'sit'; s.actAt = s.t; s.idle = s.t - SIT * s.sleepy - 6; } else if (k.rest) s.sat = s.t; }
    }
    /** 该不该开演：手头没事，鼠标也停下来了。等了四分钟还没等到空，就只等他站稳 */
    function cue(t) {
      if (s.skit || s.mode !== 'free' || s.down || s.menu || (s.act && !LYING.test(s.act)) || L.mode !== 'stand' || (s.low && !s.due && !s.call)) return; if (s.call && s.still > 0.3) { const n = s.call; s.call = null; if (skits.can(n, true)) perform(n, false, true); return; }
      // 除夕最后十来秒，数给你听；正月初一、元旦头一回见你歇下来，拜个年
      const f = s.eve < 11.4 ? s.eve > 4.2 && s.still > 0.5 : s.eve === Infinity && s.still > 2.5 && t - s.came > 1; if (f && s.fete && s.wished !== s.fete.kind + s.fete.year && skits.can('newyear')) return perform('newyear');
      if (s.weak > s.told && s.still > 1.4 && t > s.dimAt && kind === 'arrow' && !LYING.test(s.act ?? '') && skits.can('dim')) { s.dimAt = t + 45; return perform('dim'); }      // 灯快灭了，等你停下来，摇给你看看。两成的时候一回，一成的时候再一回
      if (s.gift && s.still > 0.4 && t - s.came > 0.3) return perform('give'); if (t - s.seen < 12 && s.still > 0.4 && t - s.came > 0.3) { s.seen = -99; return perform('hello'); }
      if (s.due && kind !== 'wait' && s.still > (t - s.due > 240 ? 0.7 : 2.5)) perform('break');
    }

    function wake() { if (s.skit && !s.skit.home) return; if (s.act === 'sleep' || s.act === 'nod') { hush(); begin('startle'); bit('bang', s.bx / scale + 9, s.by / scale - 46, { vy: -16, life: 0.6 }); } else if (s.act && s.act !== 'busy') s.act = null; s.idle = now; s.look = s.lift = 0; }

    function tick(dt, X, Y) {
      const t = s.t, k0 = near(dt, 0.03), ivx = dt ? (X - s.px) / scale / dt : 0, ivy = dt ? (Y - s.py) / scale / dt : 0; s.vx += (ivx - s.vx) * k0; s.vy += (ivy - s.vy) * k0; s.px = X; s.py = Y; const v = hypot(s.vx, s.vy), moving = v > 14; if (moving) s.still = 0; else s.still += dt; if (v > 60) s.calm = 0; else s.calm += dt; s.slack = max(0, s.slack - dt * 260); s.high = 0;
      if (s.lit === false && t >= s.flare) { s.lit = true; const h = s.hook; if (h) { const lx = s.bx / scale + h.sx, ly = s.by / scale + h.sy + 5; sparks(lx, ly, 14, 90); bit('star', lx, ly, { life: 0.5 }); } }      // 闪电落进灯里了
      if (!moving) s.stir = 0; else if (s.act === 'sleep' || s.act === 'nod' || s.skit?.deep) s.stir ||= t;      // 鼠标刚动的那一下总是慢的，等一等再看是轻轻挪还是一下子拽走
      if (moving && s.act && CUT.test(s.act) && !(s.stir && v <= 60 && t - s.stir < 0.07)) { if (s.act === 'sleep' || s.act === 'nod') hush(); if ((s.act === 'sleep' || s.act === 'nod') && v > 60) { begin('startle'); bit('bang', s.bx / scale + 9, s.by / scale - 46, { vy: -16, life: 0.6 }); } else if (LYING.test(s.act)) begin('up'); else if (s.act === 'dizzy' && s.name === 'plop') begin('kip'); else s.act = null; }
      if (moving) { if (t - s.idle > 1.6 && v < 220 && L.mode === 'stand') s.notice = t; s.idle = t; s.want = null; s.read = false; }
      // 来回甩：一秒里掉头五次以上就晕
      const sg = abs(s.vx) > 260 ? sign(s.vx) : 0; if (sg && sg !== s.lastSign) { s.lastSign = sg; s.shake.push(t); } while (s.shake.length && t - s.shake[0] > 1.2) s.shake.shift(); if (s.shake.length >= 6) { s.spun = t; s.shake.length = 0; }
      if (box) { const low = Y + HOME * scale > box[3] - 2 * scale; if (low !== !!s.low) { s.low = low; s.side = X + 34 * scale > box[2] ? -1 : 1; } if (low && X + 30 * scale > box[2]) s.side = -1; else if (low && X - 30 * scale < box[0]) s.side = 1; }
      if (s.ride && (s.skit || s.mode !== 'free' || s.down || s.menu || v > 150 || s.low)) off(); const held = s.act === 'hang' || s.act === 'drop', haul = s.mode !== 'fly' && s.mode !== 'leap' && !held && (s.drag || (s.down & 1 && HANDY[kind] && !s.low));
      cue(t); if (s.skit) play(dt, X, Y, v, moving); else if (s.mode === 'fly') fly(dt, X, Y, v); else if (s.mode === 'land') land(dt, X, Y); else if (s.mode === 'leap') leap(dt); else if (haul) pull(dt, X, Y, v); else { if (s.mode === 'haul') { s.mode = 'free'; L.set('stand'); L.vx = L.vy = 0; L.point(wrap(round(s.k))); } free(dt, X, Y, v); }
      if (box) { s.by = min(s.by, box[3] - 3 * scale); s.bx = clamp(s.bx, box[0] + 9 * scale, box[2] - 9 * scale); }
      // 甩得实在太快太久，跑断腿也追不上：抓住光，被拽着飞
      if (s.mode !== 'fly' && s.mode !== 'leap' && s.mode !== 'skit' && !held) { s.fast = v > (s.drag ? 1300 : 2100) ? s.fast + dt : 0; const far = hypot(X - s.bx, Y + HOME * scale - s.by) / scale; if ((s.fast > (s.drag ? 0.05 : 0.13) || far > (t - s.leapt < 1 ? 520 : 400)) && v > 700) { s.mode = 'fly'; s.at = t; s.slow = 0; s.act = null; s.walls.length = 0; s.k = way(s.vx, s.vy); } }
    }

    /** 甩得太快：整个人挂在光上 */
    function fly(dt, X, Y, v) {
      if (v > 120) s.k = wrap(s.k + clamp(arc(s.k, way(s.vx, s.vy)), -dt * 60, dt * 60)); const k = round(s.k) % 16; s.name = 'fly'; s.i = loop('fly', s.t - s.at, 11); const h = grip('fly', k, s.i), e = near(dt, 0.03); s.bx += (X - h[0] * scale - s.bx) * e; s.by += (Y - (h[1] - 2) * scale - s.by) * e;
      s.slow = v < 420 ? s.slow + dt : 0; if (s.slow > 0.03 && s.t - s.at > 0.12) { s.mode = 'land'; s.at = s.t; s.lx = s.vx * 0.7; s.hit = false; s.fast = 0; L.point(k); }
    }
    /** 落地：脚先着地，蹲下去，再站起来。身上还有冲劲就往前溜一截 */
    function land(dt, X, Y) {
      const q = (s.t - s.at) / 0.34, e = near(dt, 0.09); s.bx += s.lx * dt * scale; s.lx *= exp(-dt / 0.1); if (s.ly) { s.by += s.ly * dt * scale; s.ly *= exp(-dt / 0.1); } else s.by += (Y + HOME * scale - s.by) * e; s.name = 'land'; s.i = clamp(floor(q * 6), 0, 5); s.k = L.k; if (!s.hit && q > 0.14) { s.hit = true; dust(s.bx / scale, s.by / scale, s.lx * 0.12, 0, 7, true); }
      if (q >= 1) { s.mode = 'free'; s.ly = 0; L.set('stand'); L.vx = L.vy = 0; if (s.held > 0.5 && s.still > 0.1) begin('pat'); s.held = 0; }
    }
    /** 单手翻窗：手按住窗沿就不动了，人绕着手翻过去；推开以后带着原来的速度落地接着跑 */
    function leap(dt) {
      const V = s.leap; V.t += dt; const u = V.t / V.len, n = M.vault.n, i = min(n - 1, floor(u * n)); s.name = 'vault'; s.i = i; s.k = V.k;
      if (u < HELD) { const h = grip('vault', V.k, i); s.bx = V.x - h[0] * scale; s.by = V.y - h[1] * scale; V.v = V.slow; }
      else { V.v += (V.back - V.v) * near(dt, 0.05); s.bx += V.dx * V.v * dt * scale; s.by += V.dy * V.v * dt * scale; }
      if (!V.hit && u > 0.8) { V.hit = true; const p = toe(V.k, 3); dust(s.bx / scale + p[0], s.by / scale + p[1], -V.dx * 20, -V.dy * 12, 5, true); }
      if (u >= 1) { s.mode = 'free'; s.leapt = s.t; s.leap = null; L.point(V.k); L.set('walk', { phase: V.left ? 0.27 : 0.77, other: false, level: V.v > 370 ? 4 : V.v > 240 ? 3 : 2 }); L.vx = V.dx * V.v; L.vy = V.dy * V.v; }
    }
    /** 跑着跑着，手伸出去正好够到一个窗口的边，而且前面还有一大截路：翻过去。快到了、走得慢，就不翻 */
    function sill(tx, ty) {
      const t = s.t, u = hypot(L.vx, L.vy), k = L.k; if (L.mode !== 'walk' || L.speed < 110) { s.handT = -9; return false; }
      const h = grip('vault', k, 0), hx = s.bx + h[0] * scale, hy = s.by + h[1] * scale, x0 = s.handX, y0 = s.handY, fresh = t - s.handT > 0.05, w0 = s.handIn, w1 = q.at ? q.at(hx, hy) : null; s.handX = hx; s.handY = hy; s.handT = t; s.handIn = w1;
      if (!fresh && (w0 && w0.id) !== (w1 && w1.id)) { const w = (w1 && crossed(w1.r, x0, y0, hx, hy)) || (w0 && crossed(w0.r, x0, y0, hx, hy)); if (w) s.walls.push(w); }
      s.walls = s.walls.filter((w) => t - w.t < 1.1); if (!s.walls.length || t - s.leapt < 0.1 || s.low || s.down & 1) return false;
      const ax = tx - s.bx + s.vx * 0.12 * scale, ay = ty - s.by + s.vy * 0.12 * scale, toward = L.vx * ax + L.vy * ay > 0.4 * u * hypot(ax, ay);      // 光已经往回跑了，就别再往前翻
      for (const w of s.walls) {
        const flat = w.axis === 'x', p = flat ? hx : hy, o = flat ? hy : hx, go = flat ? L.vx : L.vy, past = (p - w.at) * w.dir; if (sign(go) !== w.dir || abs(go) < u * 0.4 || (flat ? sin : cos)((k * PI) / 8) * w.dir < 0.45) continue; if (past > 18 * scale) { w.t = -9; continue; } if ((flat ? (tx - s.bx) / scale + s.vx * 0.12 : ((ty - s.by) / scale + s.vy * 0.12) / FLAT) * w.dir < 30) continue; if (past < 0 || o < w.lo - 6 * scale || o > w.hi + 6 * scale || !toward) continue;
        const x1 = flat ? w.at : hx, y1 = flat ? hy : w.at, len = 0.36 * clamp(1.24 - u / 1500, 0.74, 1.1); s.walls.length = 0; s.mode = 'leap'; s.act = null; s.leap = { t: 0, len, k, x: x1, y: y1, dx: L.vx / u, dy: L.vy / u, slow: 12 / (len * 0.5), back: clamp(u, 170, 640), left: k > 8, hit: false };
        bit(flat ? 'sillV' : 'sillH', x1 / scale, y1 / scale, { life: 0.42, glow: true }); sparks(x1 / scale, y1 / scale, 3, 34); dust(s.bx / scale - (L.vx / u) * 6, s.by / scale, -L.vx * 0.05, -6, 4, true); return true;
      }
      return false;
    }
    /** 脚尖前头是不是窗口的边、屏幕的边 */
    function brink() { const [dx, dy] = toe(L.k, 13), x1 = s.bx + dx * scale, y1 = s.by + dy * scale; if (box && (x1 < box[0] || x1 > box[2] || y1 < box[1] || y1 > box[3])) return true; if (!q.at) return false; const a = q.at(s.bx, s.by), b = q.at(x1, y1); return !!a && !a.menu && (!b || b.id !== a.id); }
    /** 手里有活：举着光走、推、拽、搬 */
    function pull(dt, X, Y, v) {
      if (s.mode !== 'haul') { s.mode = 'haul'; s.haulAt = s.t; s.phase = 0.25; s.gs = 0; s.k = L.k; if (PUSHY[kind]) s.k = s.face; else if (kind === 'ns') s.k = 0; s.hold = 0; s.back = false; s.act = null; }
      const lift = LIFTY[kind] && !(s.drag && kind === 'arrow'), push = PUSHY[kind], go = hypot(s.vx, s.vy / FLAT); if (v > 12) s.hold = 0; else s.hold += dt;
      if (!push && v > 26) { const w = way(s.vx, s.vy), d = arc(s.k, w); if (abs(d) > 0.8) s.k = wrap(s.k + clamp(d, -dt * 44, dt * 44)); }
      if (push && v > 26) s.back = s.vx * sin((s.k * PI) / 8) + s.vy * cos((s.k * PI) / 8) < 0;
      const k = round(s.k) % 16, name = lift ? 'carry' : push ? (s.back ? 'tug' : 'push') : go > 150 ? 'grabrun' : 'grab', rest = lift ? 'hold' : push ? (s.back ? 'lean' : 'brace') : 'reach', still = s.hold > 0.09, h = still && rest === 'reach' ? hand('grab', k) : hand(still ? rest : name, k, !(lift || push)), bx0 = s.bx, by0 = s.by, e = near(dt, push || lift ? 0.03 : 0.018 + 0.05 * max(0, 1 - (s.t - s.haulAt) * 6));
      s.bx += (X - h[0] * scale - s.bx) * e; s.by += (Y - (h[1] - below(kind)) * scale - s.by) * e; const went = hypot(s.bx - bx0, (s.by - by0) / FLAT) / scale; s.gs += (went / max(dt, 1e-4) - s.gs) * near(dt, 0.06);
      if (still) { s.name = rest; s.i = loop(rest, s.t, 4.6); }
      else { const st = name === 'grabrun' ? 62 : lift ? 19 : push ? 27 : 30; s.phase = (s.phase + (s.back && push ? -1 : 1) * min(dt * 4.2, went / st) + 1) % 1; s.name = name; s.i = floor(s.phase * 12) % 12; if (push && s.gs > 60 && rnd() < dt * 5) { const p = toe(k, s.back ? 4 : -8); dust(s.bx / scale + p[0], s.by / scale + p[1], 0, 0, 1, false); } if (push && s.gs > 40 && rnd() < dt * 2.2) bit('drop', s.bx / scale + (k < 8 ? -9 : 7), s.by / scale - 38, { vx: k < 8 ? -22 : 22, vy: -34, g: 160, life: 0.45 }); }
    }
    function below(kind) { return kind === 'text' ? 6 : kind === 'pen' ? 3 : OVER[kind] ?? 0; }
    /** 光停在边上、字上：他该站在哪、朝哪、摆什么姿势，手才正好够得着 */
    function station(X, Y, v) {
      if (s.menu) { const { r, side, y: my } = s.menu, foot = my + 27 * scale; return { name: 'lampup', menu: true, k: side < 0 ? 2 : 14, x: side < 0 ? r[0] - 13 * scale : r[2] + 13 * scale, y: box ? min(foot, box[3] - 3 * scale) : foot }; }
      const w = HANDY[kind] ? kind : HANDY[raw] && v < 240 ? raw : null; if (!w || s.low) return null; const name = PUSHY[w] ? 'brace' : LIFTY[w] ? 'hold' : 'reach', k = PUSHY[w] ? s.face : 0, h = hand(name === 'reach' ? 'read' : name, k, name === 'reach'); return { name, k, x: X - h[0] * scale, y: Y - (h[1] - below(w)) * scale };
    }
    /** 平常：两条腿追着光跑 */
    function free(dt, X, Y, v) {
      if (s.ride) return ride(dt, X, Y); const t = s.t, low = s.low, post = station(X, Y, v); let tx = X, ty = Y + HOME * scale; if (low) { tx = X + s.side * 15 * scale; ty = box[3] - 3 * scale; } if (post) { tx = post.x; ty = post.y; }
      const ex = (tx - s.bx) / scale, ey = (ty - s.by) / scale, d = hypot(ex, ey), sp = hypot(L.vx, L.vy); let wx = 0, wy = 0, room = 0; const dozing = !!s.stir && /^(nod|sleep)$/.test(s.act ?? ''), busy = dozing || /^(hang|startle|tap|drop|place|teeter|up|kip)$/.test(s.act ?? ''), rest = s.still > 0.035, mill = t - s.millAt < 0.22;
      const tip = kind === 'hand' && L.mode === 'stand' && !s.act && t - s.reach < 0.05 && d < 16 && v < 70, notice = !s.act && t - s.notice < 0.075;      // 本来闲着，光刚动：头先看过去，身子慢半拍
      if (!busy && !tip && !notice && d > (L.mode === 'stand' || L.mode === 'settle' ? (post ? 1.6 : rest ? 5 : 3.2) : rest ? 0.9 : 0.2)) {
        const lag = 62 + s.slack, cap = max(760 + max(0, d - 90) * 2.2, v * 1.3 + 160); let w = min(cap, (d * 640) / max(3, lag - d)); if (d > lag * 0.94) w = cap;
        const fast = L.mode === 'walk' && hypot(L.vx, L.vy / FLAT) > 190, ahead = L.vx * ex + L.vy * ey > 0.6 * sp * d;
        if (fast && ahead && d <= sp * 0.135 && (rest || w < sp * 0.4)) room = d + min(10, v * 0.02);      // 光停了或者快停了：照剩下的那几格刹车，刹住正好到
        else if (rest) w = fast ? min(w, max(sp, 3 * d + 40)) : min(w, 3 * d + 34);
        w = max(w, 26); if (!room) { wx = (ex / d) * w; wy = (ey / d) * w; }
      }
      const alone = t - s.idle - 1.4, bored = !s.act && L.mode === 'stand' && (!!s.want || (s.still > 1.4 && (kind === 'arrow' || alone > 7.6))), p = bored ? pastime() : null, came = L.mode === 'stand' && t - s.came < 1.15;
      // 站着的时候朝哪边：null 是不管他
      const aim = () => {
        if (L.mode !== 'stand') return null; if (post) return post.menu && s.act === 'lamp' ? null : post.k; if (low) return s.side > 0 ? 14 : 2; if (mill) return s.millDir; if (s.act === 'boot') return s.side < 0 ? 14 : 2;
        if (s.act === 'tap' || s.act === 'hang' || s.act === 'lamp' || s.act === 'drop' || s.act === 'place' || s.act === 'teeter') return null; if (s.act && (LYING.test(s.act) || s.act === 'up')) return s.sitK ?? 2; if (s.act) return 0;
        if (kind === 'hand' && !s.want && rest && alone < 7.6) return L.k === 0 ? 0 : L.k <= 8 ? 2 : 14; if (came && t - s.came > 0.12) return 0; if (bored) return alone + 1.4 < SIT * s.sleepy ? p[0][2] ?? 0 : 0; return (kind === 'wait' || kind === 'no' || kind === 'help') && s.still > 0.12 ? 0 : null;
      };
      L.look(aim());
      L.step(dt, wx, wy, room, post ? d < 64 : d < 34 && v < 160); s.bx += L.vx * dt * scale; s.by += L.vy * dt * scale; s.name = L.name; s.i = L.i; s.k = L.k; if (L.mode === 'stand' && L.name === 'stand' && s.ran > 0.8 && s.still < 2.5) s.i = floor(t / 0.2) % 4;      // 刚跑完，喘得快一点
      if (L.mode === 'stand') { if (s.wasGo >= 2) s.came = t; s.wasGo = 0; } else s.wasGo = max(s.wasGo, L.level, L.mode === 'skid' ? 2 : 0);
      if (notice && L.mode === 'stand' && L.k === 0) { const w = way(s.vx, s.vy), side = w > 1 && w < 8 ? 2 : w > 8 && w < 15 ? -2 : 0; s.name = 'look'; s.i = (side + 3) * 8 + (w > 5 && w < 11 ? 4 : 0) + (floor(t / 0.42) % 4); return; }
      for (const [what, f, k, lv] of L.events) { const p = toe(k, f), fx = s.bx / scale + p[0], fy = s.by / scale + p[1]; if (what === 'scrape') { dust(fx, fy, sin((k * PI) / 8) * 26, cos((k * PI) / 8) * 12, 2, true); s.slack = 90; } else if (what === 'push') { dust(fx, fy, -sin((k * PI) / 8) * 40, -cos((k * PI) / 8) * 16, 5, true); s.slack = max(s.slack, 60); } else if (what === 'step' && lv >= 3) dust(s.bx / scale - p[0], s.by / scale - p[1], -L.vx * 0.05, -L.vy * 0.05, lv, false); }
      if (sill(tx, ty)) return; if (L.mode === 'settle' && s.skidding > 260 && !s.act && !post && t - s.wobbled > 6 && brink()) { s.wobbled = t; L.set('stand'); L.vx = L.vy = 0; begin('teeter'); } s.skidding = L.mode === 'skid' ? max(s.skidding ?? 0, L.speed) : L.mode === 'settle' ? s.skidding : 0;
      // 原地走：滚轮滚多快，他走多快
      if (mill && L.mode === 'stand' && !busy) { const go = clamp(abs(s.mill) / 0.16, 24, 420), was = s.phase; s.mill -= sign(s.mill) * min(abs(s.mill), go * dt); const lv = go < 60 ? 0 : go < 130 ? 1 : go < 240 ? 2 : go < 340 ? 3 : 4; s.rush = lv > 2 ? s.rush + dt : max(0, s.rush - dt); if (s.rush > 0.5 && !low && !post && M.slide && M.latch && M.shin) { s.rush = 0; s.wasMill = undefined; mount(X, Y); return; } s.phase = (s.phase + min(4.2 * dt, (go / GAITS[lv][1]) * dt)) % 1; if (abs(arc(L.k, s.millDir)) < 1) { s.name = GAITS[lv][0]; s.i = floor(s.phase * 12); s.k = L.k; } s.idle = t; s.wasMill = lv; if (lv > 2 && floor(was * 2) !== floor(s.phase * 2)) dust(s.bx / scale, s.by / scale, 0, s.millDir ? 30 : -14, 2, false); return; }
      if (s.wasMill !== undefined && L.mode === 'stand') { const lv = s.wasMill; s.wasMill = undefined; s.mill = 0; if (lv >= 2) { L.set('settle', { other: s.phase > 0.1 && s.phase < 0.6 }); dust(s.bx / scale, s.by / scale + 3, 0, 0, 4, true); } }
      acts(dt, X, Y, v, post, d);
    }
    /** 滚轮滚得又快又久。往下：跳上一条滑梯，斜着朝你滑过来，停下来就一路滑到头、落地、再跑回来；往上：蹲下把灯挂到后腰，蹿上去抓住从光里垂下来的绳，绳子被他坠下去一截，再一把一把往上爬，每一把都比上一把高，爬到光底下为止。慢下来就停，光一走远就松手去追 */
    function mount(X, Y) {
      const down = s.millDir === 0, t = s.t, room = 58 * scale, left = down && (L.k > 8 ? !box || X - box[0] > room : !!box && box[2] - X < room); s.ride = { down, left, k: left ? 14 : 2, t, last: t, out: 0, phase: 0, roll: 0, off: 0, sunk: 0, from: s.by, track: [] }; L.vx = L.vy = 0; L.point(down ? s.ride.k : 4);
      const R = s.ride, n = () => (floor(R.roll) % CHUTE.n) + (left ? 'l' : ''); R.track = down ? [{ art: () => '_chute' + n(), a: 1 }, { art: '_seat', a: 0 }, { art: () => 'chute' + n(), a: 1 }] : [0, 1, 2, 3].map((j) => ({ art: () => '_cord' + (floor(R.roll) % 4), a: 1, j })); for (const p of R.track) stage.push(Object.assign(p, { l: 0, t: 0, t0: t, from: 0, to: p.a, ft: t + (p.j ?? 0) * 0.03, fl: p.art === '_seat' ? 0 : down ? 0.1 : 0.03, a: 0 }));      // 绳子从光里一节一节放下来 sparks(X / scale, Y / scale + 6, 5, 40);
    }
    /** 下来：绳、滑梯淡掉 */
    function off() { for (const p of s.ride.track) Object.assign(p, { from: p.a, to: 0, ft: s.t, fl: 0.15 }); s.ride = null; s.mill = 0; s.idle = s.t; }
    function ride(dt, X, Y) {
      const R = s.ride, t = s.t, a = t - R.t, go = clamp(abs(s.mill) / 0.16, 0, 420); if (t - s.millAt < 0.26 && (s.millDir === 0) === R.down) R.last = t; s.mill -= sign(s.mill) * min(abs(s.mill), go * dt); s.idle = t; if (!R.out && t - R.last > 0.3 && a > 0.5) R.out = t;
      const show = (name, i, k) => { s.name = name; s.i = i; s.k = k; };
      if (R.down) {
        const sd = R.left ? -1 : 1, u = R.out ? (t - R.out) / 0.3 : 0, hop = a < 0.17 ? 9 * sin((PI * a) / 0.17) : 0, e = near(dt, R.out ? 0.02 : 0.05); R.roll += dt * clamp(go / 12, 11, 27); if (!R.out) R.off = 5 * sin(a * 2.4) * min(1, a / 0.6); const along = R.off + (33 - R.off) * u * u, c = (a + 0.35) % 0.85, air = (c) => (a > 0.3 && !R.out && c > 0 && c < 0.2 ? 4.5 * sin((PI * c) / 0.2) : 0), bump = air(c); if (bump && c - dt < 0) dust(s.bx / scale - sd * 3, s.by / scale - 4, -sd * 30, -30, 3, false);
        for (const p of R.track) { p.l = round(X / scale) - (R.left ? CHUTE.w - 1 - CHUTE.x : CHUTE.x); p.t = round(Y / scale) + HOME - CHUTE.y; } s.bx += (X + sd * along * scale - s.bx) * e; s.by += (Y + (HOME + along - hop) * scale - s.by) * e; R.bump = bump;
        if (u >= 1) { const long = R.out - R.t > 1.3; off(); s.mode = 'land'; s.at = t; s.hit = false; s.lx = sd * 40; s.ly = 24; s.held = long ? 1 : 0; return show('land', 0, R.k); } if (a < 0.13) return show('fall', 0, R.k);
        R.phase += dt * (1.7 + go / 260); show('slide', bump ? 1 : (R.phase % 1) * M.slide.n, R.k); s.high = bump; s.lag = clamp(bump - air(c - 0.07), -2, 2); const x = s.bx / scale, y = s.by / scale, seat = R.track[1]; seat.l = round(x - sd * 2) - 5; seat.t = round(y) - 6; seat.a = bump > 1 ? 0.5 : 0; seat.fl = 0; if (rnd() < dt * 24) { const w = rnd() < 0.5 ? -1 : 1, d = 13 + rnd() * 12, v = 130 + rnd() * 90; bit((rnd() < 0.5 ? 'gust' : 'gust2') + (R.left ? 'l' : ''), x + sd * (w * d + 12 + rnd() * 16), y - 16 - w * d + rnd() * 16, { vx: -sd * v, vy: -v, life: 0.2 }); } if (rnd() < dt * 9) dust(x - sd * 5, y - 9, -sd * 24, -24, 1, false); return;
      }
      // 往上爬：抓住绳那一下人连绳一起往下坠 LOW 格，每爬一把净赚三格半
      const LOW = 14, f = R.out ? t - R.out : 0; if (f >= 0.26) { off(); s.mode = 'land'; s.at = t; s.hit = false; s.lx = 0; s.ly = 0; s.held = 0; return show('land', 0, 4); }
      const u = clamp((a - 0.17) / 0.22, 0, 1) - 1, sunk = LOW * (1 + 2.3 * u * u * u + 1.3 * u * u), w = a > 0.46 && !R.out ? dt * clamp(go / 150, 0.7, 1.9) : 0, was = min(LOW, R.phase * 3.5); R.phase += w; const gain = min(LOW, R.phase * 3.5); R.roll += max(0, sunk - R.sunk) + w * PULL * 0.857 - (gain - was); R.sunk = max(R.sunk, sunk);
      const hop = 7 * sin(clamp((a - 0.07) / 0.1, 0, 1) * PI * 0.5), at = HOME - hop + (sunk / LOW) * (hop + 2 + LOW) - gain, drop = max(0, f - 0.12) / 0.14; s.bx += (X - 9 * scale - s.bx) * near(dt, 0.05); s.by += (Y + (at + max(5, HOME + 12 - at) * drop * drop) * scale - s.by) * near(dt, 0.03);
      for (const p of R.track) { p.l = round(s.bx / scale) + 8; p.t = round(Y / scale) + 3 + p.j * 20; }
      if (a < 0.46) return show('latch', a < 0.07 ? 0 : a < 0.11 ? 1 : a < 0.17 ? 2 : a < 0.38 ? 3 : 4, 4); if (f > 0.12) return show('fall', 1, 4); show('shin', (R.phase % 1) * M.shin.n, 4); if (rnd() < dt * 9) bit('spark1', s.bx / scale + 9 + (rnd() - 0.5) * 4, s.by / scale - 30 + rnd() * 20, { vy: 30, life: 0.35 });
    }
    /** 闲着，轮到做哪一件：[那一件, 做到第几秒, 第几件] */
    function pastime() {
      if (s.want) { const p = PASTIME.find((p) => p[0] === s.want.name), e = s.t - s.want.t; if (p && e < p[1] + 0.3) return [p, max(0, e - 0.3), 0]; s.want = null; }
      let a = s.task; if (!a || a.idle !== s.idle) a = s.task = { p: ['look', LOOKS[s.turn % 5]], t: s.t, j: s.turn++, idle: s.idle }; while (s.t - a.t >= a.p[1]) a = s.task = { p: a.p[0] === 'look' ? deal() : ['look', LOOKS[s.turn % 5]], t: a.t + a.p[1], j: s.turn++, idle: s.idle }; return [a.p, s.t - a.t, a.j];
    }

    /** 踢一脚小石子 */
    function pebble() { const d = s.k > 8 ? -1 : 1; bit('stone', s.bx / scale + d * 8, s.by / scale + 3, { vx: d * 74, vy: -14, g: 60, life: 0.7 }); dust(s.bx / scale + d * 4, s.by / scale + 1, d * 20, 0, 2, false); }
    /** 被拎着：一只手吊在光底下，整个人是个摆锤，光一动他就荡；光不动他也自己轻轻晃，吊着的人停不住 */
    function hang(dt, X, Y, a) {
      const was = body.angle; body.step(dt, X / scale, Y / scale); const th = clamp(body.angle + (a > 0.6 ? sin(a * 2.7) * (a > 4.5 ? 4.4 : 6.6) * min(1, (a - 0.6) * 2) : 0), -44, 44), om = dt ? (body.angle - was) / dt : 0; s.om = (s.om ?? 0) + (om - (s.om ?? 0)) * near(dt, 0.05); if (a < 0.1 || abs(th) > 13) s.rough = a; if (abs(th / 5 - (s.tilt ?? 9)) > 0.65) s.tilt = clamp(round(th / 5), -8, 8); s.trail = s.om > (s.trail > 0 ? 40 : 75) ? 1 : s.om < (s.trail < 0 ? -40 : -75) ? -1 : 0; const tired = a > 4.5, kick = !tired && abs(th) < 13 && (a < 1.3 || (a * 0.31) % 1 < 0.2);
      let name = tired ? 'limp' : 'hang', i = (s.tilt + 8) * 3 + 1 - s.trail, k = 0; if (a < 0.1) { name = 'yank'; i = floor(a / 0.034); } else if (kick) { name = 'kickair'; i = loop('kickair', a, 13); } else if (a - s.rough > 0.7) k = sin(a * 0.9) > 0.45 ? 1 : sin(a * 0.9) < -0.45 ? 15 : 0;
      const h = grip(name, k, i), e = a < 0.14 ? near(dt, 0.022) : 1; s.bx += (X - h[0] * scale - s.bx) * e; s.by += (Y - (h[1] - 2) * scale - s.by) * e; s.name = name; s.i = i; s.k = k; if (tired && a > 8 && a % 1.6 < dt) bit('z', s.bx / scale + 9, s.by / scale - 30, { vx: 5, vy: -9, life: 2, float: true }); if (kick && rnd() < dt * 2) bit('drop', s.bx / scale + (rnd() < 0.5 ? -8 : 10), s.by / scale - 34, { vx: rnd() < 0.5 ? -20 : 20, vy: -26, g: 160, life: 0.42 });
    }

    function acts(dt, X, Y, v, post, d) {
      const t = s.t, a = t - s.actAt, still = L.mode === 'stand', running = !still && L.speed > 60; if (L.mode !== 'stand') s.ran = L.level > 1 ? min(4, s.ran + dt) : s.ran; else if (s.still > 2.5) s.ran = 0;
      const show = (name, i, k = L.k) => { s.name = name; s.i = i; s.k = k; };
      if (s.act === 'tap') {
        if (L.mode !== 'walk' && L.mode !== 'stand') { if (s.down & 1) s.actAt = t; else s.act = null; return; }      // 正刹着车：先站稳，还按着才跳
        if (running && a < 0.18) return show(L.speed > 150 ? 'grabrun' : 'grab', floor(L.phase * 12)); if (running) { s.act = null; return; }
        // 跳起来，手正好够到光；按着不放，手就抓住了
        const i = once('tap', a, 0.4), k = s.spin ? wrap(L.k + i * 2) : L.k, h = grip('tap', k, 2), up = sin(PI * clamp((a - 0.02) / 0.24, 0, 1)), dx = (X - s.bx) / scale - h[0], dy = s.by / scale + h[1] - Y / scale; if (s.down & 1 && a > 0.15) { L.set('stand'); begin('hang'); body.set(X / scale, Y / scale); body.step(1e-3, X / scale, Y / scale); s.om = 0; return hang(dt, X, Y, 0); }
        if (a >= 0.4) { s.act = null; return; } if (abs(dx) < 14 && a < 0.12) s.bx += dx * scale * near(dt, 0.05); s.high = clamp(dy, -3, 9) * up; show('tap', i, k); if (s.hop !== s.downAt && a > 0.27) { s.hop = s.downAt; dust(s.bx / scale, s.by / scale, 0, 0, 3, false); } return;
      }
      if (s.act === 'hang') return hang(dt, X, Y, a);
      if (s.act === 'drop') { s.fall += 1900 * dt; s.by += s.fall * dt * scale; s.bx += s.lx * dt * scale; show('fall', a < 0.05 ? 0 : 1, 0); if (s.by >= Y + HOME * scale) { s.by = Y + HOME * scale; s.act = null; s.mode = 'land'; s.at = t; s.hit = false; L.point(0); } return; }
      if (s.stir && /^(nod|sleep)$/.test(s.act ?? '')) return show(s.act, loop(s.act, a, s.act === 'nod' ? 8.2 : 2.7), s.sitK);
      if (s.act === 'startle') { if (a > 0.36) { s.act = null; s.idle = t; return; } return show('startle', once('startle', a, 0.36)); }
      if (!still) { if (kind === 'cross' && L.mode === 'walk' && L.level < 2) return show('balance', floor(L.phase * 12)); if (s.act === 'lamp' && !(s.down & 2) && a > 0.2) s.act = null; return; }
      if (s.act === 'lamp') { if (!(s.down & 2) && t - s.upAt > 0.7) { s.act = null; return; } show('lampup', raised(a)); if (a > 0.1 && rnd() < dt * 7) bit('spark1', out.lamp ? out.lamp.x / scale + (rnd() - 0.5) * 8 : X / scale, out.lamp ? out.lamp.y / scale + 4 : Y / scale, { vy: -16 - rnd() * 14, vx: (rnd() - 0.5) * 12, life: 0.5 }); return; }
      if (s.act === 'boot') { if (abs(arc(L.k, s.side < 0 ? 14 : 2)) > 0.6 && a < 0.2) { s.actAt = t - 0.01; return; } if (a > 0.7) { s.act = null; s.idle = t; return; } if (a > 0.24 && a - dt <= 0.24) pebble(); return show('kick', once('kick', a, 0.7), s.side < 0 ? 14 : 2); }
      if (s.spun && t - s.spun < 4 && s.still > 0.06 && s.act !== 'dizzy') { s.spun = 0; begin('dizzy'); return; } s.stars = 0; if (s.act === 'kip') { s.idle = t; if (a > 0.18) { s.act = null; return; } return show('plop', max(0, 5 - floor(a / 0.03)), 0); }
      // 晕：东倒西歪，最后一屁股坐到地上，星星还在头上转；缓过来爬起来，拍拍土
      if (s.act === 'dizzy') {
        s.idle = t; const b = a - DIZZY; if (!M.plop) { if (a > 2.6) { s.act = null; return; } s.stars = 1; return show('dizzy', loop('dizzy', a, 10.7), 0); } if (b < 0) { s.stars = 1; return show('dizzy', loop('dizzy', a, 10.7), 0); }
        if (b >= 0.2 && b - dt < 0.2) dust(s.bx / scale, s.by / scale, 0, 0, 6, true); if (b < 1.5) { s.stars = b < 1.2 ? 1 : 0; return show('plop', b < 0.3 ? floor(b / 0.05) : 6 + (floor((b - 0.3) / 0.2) % 4), 0); } if (b < 1.85) return show('plop', max(0, 5 - floor((b - 1.5) / 0.058)), 0); begin('pat'); return;
      }
      // 光停在边上、字上：人走到位了，手才搭上去
      // 刚换了衣服：站稳了，原地转一圈给你看，再抬头看你
      if (still && !s.act && !post && t - s.fresh < 8 && s.still > 0.04 && abs(arc(L.k, 0)) < 0.7) { s.fresh = -99; begin('whirl'); return; }
      if (s.act === 'whirl') { const e = a / 1.1; if (e >= 1) { s.act = null; s.idle = s.came = t; return; } return show('shuffle', floor(a * 11) % 4, floor(16 * e * e * (3 - 2 * e)) % 16); }
      if (!post || !post.menu) s.menuUp = -9;
      if (post) { s.idle = t; if (d > 6 || abs(arc(L.k, post.k)) > 0.7) return; const e = near(dt, 0.05); s.bx += (post.x - s.bx) * e; s.by += (post.y - s.by) * e; if (post.menu) { if (s.menuUp < 0) s.menuUp = t; return show('lampup', raised(t - s.menuUp), post.k); } if (post.name !== 'reach') return show(post.name, loop(post.name, t, 4.6), post.k); const c = floor((t - s.kindAt) / 0.55) % 7; return show('read', [4, 3, 2, 1, 0, 0, 2][c] * 2 + (floor(t / 0.5) % 2), 0); }
      if (s.low) { if (s.still > 0.2 && abs(arc(L.k, s.side > 0 ? 14 : 2)) < 0.7) show('crouch', s.down & 1 ? 3 : (t * 0.5) % 2 < 1.2 ? (t * 6.6) % 8 : 0, s.side > 0 ? 14 : 2); s.idle = t; return; }
      if (kind === 'hand' && !s.want && (s.still > 0.05 || t - s.reach < 0.05) && t - s.idle < 9) { const e = near(dt, 0.07); s.bx += (X - hand('tiptoe', L.k)[0] * scale * 0.85 - s.bx) * e; s.by += (Y + HOME * scale - s.by) * e; if (t - s.reach > 0.2) s.reachAt = t; s.reach = t; return show('tiptoe', loop('tiptoe', t - (s.reachAt ?? 0), 6.7)); }
      if (/^(wait|no|help|cross)$/.test(kind) && s.still < 0.12) return;
      if (kind === 'wait' && L.k === 0) { if (s.act !== 'busy') begin('busy'); const c = a % 3.6; s.idle = t; return c < 1.2 ? show('shake', loop('shake', c, 9), 0) : c < 1.7 ? show('think', loop('think', c, 3.7), 0) : c < 2.6 ? show('blow', once('blow', c - 1.7, 0.9), 0) : show('look', 3 * 8 + (floor(t / 0.42) % 4), 0); }
      if (s.act === 'busy') s.act = null;
      if (kind === 'no' && L.k === 0) { s.idle = t; const c = (t - s.kindAt) % 2.2; return show('nope', c < 1.24 ? floor(c / 0.0775) % 8 : 8 + (floor(t / 0.4) % 2), 0); }
      if (kind === 'help' && L.k === 0) { s.idle = t; return show('think', loop('think', t, 3.7), 0); }
      if (kind === 'cross') { s.idle = t; return show('balance', [3, 3, 4, 4, 3, 3, 2, 2][floor(t * 7) % 8]); }
      if (s.act === 'pant' || (s.ran > 2.6 && s.still > 0.15 && t - s.idle < 0.6)) { if (s.act !== 'pant') begin('pant'); s.ran = 0; if (a > 2.3) { s.act = null; s.idle = t; return; } if (rnd() < dt * 1.6) bit('drop', s.bx / scale + 6, s.by / scale - 30, { vx: 8, vy: -20, g: 150, life: 0.45 }); return show('pant', loop('pant', a, 7.9)); }
      if (s.act === 'relit') { if (a > 0.9) s.act = null; return show('lampup', a < 0.7 ? raised(a) : 0); }
      // 拖完了，弯腰放下；跑得太急、正好停在窗口边上，踮着脚抡两圈胳膊才站稳（只在真的站在边上的时候才晃：索尼克、大乱斗都是这样）
      if (s.act === 'place') { if (a > 0.56) { s.act = null; s.idle = t; return; } return show('place', once('place', a, 0.56)); }
      if (s.act === 'teeter') { if (a > 1.15) { s.act = null; s.idle = t; return; } return show('teeter', loop('teeter', a, 15.4 - a * 3)); }
      if (s.act === 'pat') { if (a > 0.76) { s.act = null; s.idle = t - 1.4; return; } if ((a > 0.09 && a - dt <= 0.09) || (a > 0.33 && a - dt <= 0.33)) dust(s.bx / scale - 5, s.by / scale - 14, -8, 4, 2, false); return show('pat', once('pat', a, 0.76), 0); }
      if (s.act === 'up') { if (a > 0.32) { s.act = null; s.idle = t; return; } return show('down', M.down.n - 1 - once('down', a, 0.32), s.sitK); }
      if (L.name !== 'stand') { if (!s.act || !LYING.test(s.act)) return; }
      const breath = floor(t / (s.ran > 0.8 && s.still < 2.5 ? 0.22 : 0.42)) % 4;
      // ---- 刚跑到：转过来，抬头看一眼光。光只在头顶挪了一点点：脚不动，头跟着看
      if (L.k === 0 && !s.want && (kind === 'arrow' || kind === 'busy')) { const ex = (X - s.bx) / scale, side = abs(ex) < 1.6 ? 0 : clamp(round(ex / 1.8), -3, 3); if (t - s.came < 1.15 && s.still < 2) return show('look', (side + 3) * 8 + (t - s.came > 0.3 && t - s.came < 1 ? 4 : 0) + breath, 0); if (t - s.idle < 1.4 && side) return show('look', (side + 3) * 8 + 4 + breath, 0); }
      // ---- 没人理他：先东张西望，做点小事，再坐下，打瞌睡，睡着
      const w = t - s.idle; if (w < 1.4) return;
      if (w > SIT * s.sleepy) { if (!s.act && !s.read) { s.read = true; if (rnd() < 0.7) return perform('book'); }
        if (!s.act || !LYING.test(s.act)) { s.sitK = s.side < 0 ? 14 : 2; begin('down'); return; } if (s.act === 'down') { if (a > 0.6) begin('sit'); return show('down', once('down', a, 0.6), s.sitK); }
        if (s.act === 'sit') { if (w > DOZE * s.sleepy) begin('nod'); return show('sit', loop('sit', a, 7.8), s.sitK); } if (s.act === 'nod') { if (w > SLEEP * s.sleepy) { if (cosy && skits.can('bed')) return perform('bed'); begin('sleep'); } return show('nod', loop('nod', a, 8.2), s.sitK); }
        if (a % 1.5 < dt) bit(rnd() < 0.5 ? 'z' : 'zz', s.bx / scale + 8, s.by / scale - 30, { vx: 5, vy: -9, life: 2.1, float: true }); return show('sleep', loop('sleep', a, 2.7), s.sitK); }
      const [p, c, j] = pastime(), k = p[2] ?? 0; if (p[0][0] === '~') return perform(p[0].slice(1), true); if (abs(arc(L.k, k)) > 0.6) return;
      if (p[0] === 'look') { let e = c, m = j; for (;;) { const g = GLANCE[m % GLANCE.length]; if (e < g[2]) { if (t - s.lookAt > 0.09) { s.lookAt = t; if (s.look !== g[0]) s.look += sign(g[0] - s.look); else if (s.lift !== g[1]) s.lift += sign(g[1] - s.lift); } break; } e -= g[2]; m++; } return show('look', (s.look + 3) * 8 + s.lift * 4 + (floor(t / 0.42) % 4), 0); }
      s.look = s.lift = 0; if (p[0] === 'sneeze' && c > 0.7 && c - dt <= 0.7) dust(s.bx / scale - 4, s.by / scale - 22, -30, 6, 4, false); if (p[0] === 'swing' && rnd() < dt * 1.1) bit('note', s.bx / scale + (rnd() < 0.5 ? -13 : 12), s.by / scale - 36, { vx: (rnd() - 0.5) * 8, vy: -11, life: 1.3, float: true }); if (p[0] === 'kick' && c > 0.24 && c - dt <= 0.24) pebble();
      return show(p[0], M[p[0]].n > 8 && p[1] < 2.5 ? once(p[0], c, p[1]) : loop(p[0], c, { rock: 8, swing: 10, crouch: 6.6, warm: 3.6 }[p[0]] ?? 8), k);
    }

    /** 飘着的：灰越飘越小，火星往下掉，音符和 z 往上走 */
    function floating(S) {
      const t = s.t; out.bits = [];
      // 台上的道具：先放的在后头；淡完了的撤掉
      for (let i = 0; i < stage.length; i++) { const p = stage[i], q = p.fl ? min(1, (t - p.ft) / p.fl) : 1, al = p.fl ? p.from + (p.to - p.from) * q : p.a; if (p.fl && q >= 1) { p.a = p.to; p.fl = 0; if (!p.to) { stage.splice(i--, 1); continue; } } if (al <= 0.02) continue; const art = typeof p.art === 'string' ? p.art : p.art(max(0, t - p.t0), p), g = BITS[art], w = g[0].length, h = g.length, l = (p.r === undefined ? p.l : p.r - w) + (p.dx ? p.dx(t - p.t0) : 0), top = (p.b === undefined ? p.t : p.b - h) + (p.dy ? p.dy(t - p.t0) : 0); out.bits.push([art, round(l * S) + (w >> 1) * S, round(top * S) + (h >> 1) * S, al]); }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], a = t - b.t; if (a > b.life) { bits.splice(i, 1); continue; } const q = a / b.life, bx = b.x + b.vx * (b.float ? a : a * (1 - q * 0.45)) + (b.float ? sin(a * 3) * 2 : 0), by = b.y + b.vy * a + (b.g * a * a) / 2; let art = b.flip && floor(a * 5) % 2 ? b.flip : b.art; if (b.dust) art = q < 0.35 ? art : art === 'puff3' ? (q < 0.7 ? 'puff2' : 'puff1') : 'puff1'; if (art === 'spark2' && q > 0.5) art = 'spark1'; out.bits.push([art, round(bx * S), round(by * S), b.glow ? 1 - q : b.float ? 1 - max(0, q - 0.7) / 0.3 : b.dust ? 0.85 - q * 0.45 : 1]); }
    }
    /** 快没油的灯，这一刻是不是灭着：剩两成，偶尔暗一下；剩一成，偶尔才亮一下。脸上照着灯光的那几套动作里不灭：他举着灯替你照的时候，灯撑得住 */
    function faint(t) { const f = sin(t * 5.3) + sin(t * 8.9 + 1.7) + 0.8 * sin(t * 2.1 + 4); return s.weak > 1 ? f < 1 : f < -1.1; }
    function draw(X, Y) {
      const t = s.t, S = scale; if (s.hidden) { floating(S); return Object.assign(out, { f: -1, x: round(s.bx), y: round(s.by), shadow: [round(s.bx), round(s.by), 0, 0], lamp: null, shut: false, light: raw, doing: 'out', mode: 'skit', scene: s.skit?.name ?? '' }); } let name = s.name, i = s.i, k = s.k;
      // 换动作的时候补两张中间的：从站着进去、从里头出来都补
      if (name !== s.shown) { const to = M['to_' + name], from = M['to_' + s.shown], slow = s.mode !== 'fly' && s.mode !== 'leap' && L.speed < 130, a = seat(s.shown), b = seat(name); s.bridge = !slow ? null : M[a + '_' + b] ? { name: a + '_' + b, seq: [0, 1], k, t } : M[b + '_' + a] ? { name: b + '_' + a, seq: [1, 0], k: s.shownK, t } : to && EASY.test(s.shown) ? { name: 'to_' + name, seq: [0, 1], k, t } : from && EASY.test(name) ? { name: 'to_' + s.shown, seq: [1, 0], k: s.shownK, t } : null; }
      s.shown = name; s.shownK = k; const B = s.bridge; if (B) { const j = floor((t - B.t) / 0.034); if (j < 2) { name = B.name; i = B.seq[j]; k = B.k; } else s.bridge = null; }
      out.f = frame(name, k, i); out.x = round(s.bx); out.y = round(s.by - s.high * S); out.light = raw; out.doing = s.name; out.k = s.k; out.scene = s.skit?.name ?? ''; out.mode = s.mode === 'free' ? L.mode : s.mode;
      const air = s.name === 'fly' ? 1 : s.name === 'vault' ? (s.i > 0 && s.i < 9 ? 0.6 : 0) : s.act === 'hang' || s.act === 'drop' ? 0.6 : s.name === 'tap' && s.i > 0 && s.i < 6 ? 0.4 : 0, sit = /^(sit|nod|sleep|crouch|book|down|tune|squat|puppet|marvel|scoot|plop)$/.test(s.name), wide = s.name === 'fly' || s.name === 'vault' ? 11 : sit ? 11 : s.name === 'skid' || s.name === 'skid2' || s.name === 'dash' || s.name === 'balance' ? 10.5 : 9;
      const far = s.ride && !s.ride.down ? min(1, (t - s.ride.t) / 0.3) : 0;
      // 离了地，影子留在地上，越远越小：蹿起来够窗沿的时候在原地，往绳上爬就慢慢没了；坐在窗沿上、滑梯上的，没有
      if (s.floor != null) out.shadow = [out.x, round(s.floor), 6, 0.6]; else if (s.perched || s.up > 2 || s.name === 'slide') out.shadow = [out.x, out.y, 0, 1]; else if (far) out.shadow = [out.x, round(s.ride.from), far < 0.6 ? 9 * (1 - far) : 0, far]; else out.shadow = [out.x, s.act === 'hang' || s.act === 'drop' ? round(Y + HOME * S) : round(s.by), wide * (1 - air * 0.35), air];
      // 手里的灯：挂在手底下的小摆锤
      let [lx, ly, how] = book.hang.slice(out.f * 3, out.f * 3 + 3); if (s.put) { lx = s.put.x - out.x / S; ly = s.put.y - out.y / S; how = 2; } if (s.name === 'slide') ly += s.lag; /* 颠一下，灯慢半拍 */ if (how < 3) {
        const hk = s.hook, calm = s.mode === 'skit' || s.mode === 'free', by = how === 2 ? 2 : /^(climb|scrabble|mount)$/.test(s.name) ? 1 : 0; if (hk && calm && by !== hk.by && t - hk.t < 0.1 && t > hk.t && hypot(lx - hk.x, ly - hk.y) > 5) s.slide = { x: hk.sx - lx, y: hk.sy - ly, t }; const tx = lx, ty = ly;
        if (s.slide) { const u = (t - s.slide.t) / 0.09; if (u >= 1 || !calm) s.slide = null; else { const e = (1 - u) * (1 - u) * (1 + 2 * u); lx = round(lx + s.slide.x * e); ly = round(ly + s.slide.y * e - sin(u * PI) * 3); } } s.hook = { x: tx, y: ty, sx: lx, sy: ly, t, by };
        const gx = out.x / S + lx, gy = out.y / S + ly, el = min(0.1, t - s.lampT), m = clamp(ceil(el * 240), 1, 24), ax = lamp.on ? lamp.x : gx, ay = lamp.on ? lamp.y : gy, h = el / m; if (how === 2 || !lamp.on) lamp.set(gx, gy); else for (let j = 1; j <= m; j++) { const e = near(h, 0.035); lamp.step(h, ax + (gx - ax) * (1 - (1 - e) ** j), ay + (gy - ay) * (1 - (1 - e) ** j)); } const off = kind === 'wait' || raw === 'wait' || s.dark || t < s.flare ? 2 : s.bright || t - s.flare < 1.3 ? 1 : s.weak && t > s.glim && !/^(to_)?(lampup|warm|sway|count|coil|blast|admire|dazzle|squat|puppet|marvel|scoot)$/.test(s.name) && faint(t) ? 2 : /^(lampup|warm)$/.test(s.name) && !s.weak ? 1 : 0, sway = s.name === 'slide' ? (s.k > 8 ? 1 : -1) * (2 + round(1.3 * sin(t * 13))) : lamp.a, A = book.lamps.at + off * 2 * book.lamps.n + sway + (book.lamps.n >> 1); out.lamp = { x: round(out.x + lx * S), y: round(out.y + ly * S), f: A, g: how ? A + book.lamps.n : -1 }; } else out.lamp = null; s.lampT = t;
      // 眨眼
      if (t > s.blinkAt + 0.1) { s.blinks = s.blinks > 0 ? 0 : rnd() < 0.22 ? 1 : 0; s.blinkAt = t + (s.blinks ? 0.12 : 1.8 + rnd() * 3.4); } const nap = SHUT[name]; out.shut = (t >= s.blinkAt || s.closed || (!!nap && i >= nap[0] && i <= nap[1])) && !!book.lids[out.f];
      floating(S);
      if (raw === 'wait' || raw === 'busy') for (let i = 0; i < (raw === 'wait' ? 3 : 1); i++) { const a = t * 5.2 + (i / 3) * TAU; out.bits.push(['ember', round(X + cos(a) * 8 * S), round(Y + sin(a) * 6 * S), 1]); }
      if (s.stars && (s.name === 'dizzy' || s.name === 'plop')) { const high = s.name === 'plop' ? [41, 37, 35, 35, 35, 34][min(5, s.i)] : 41; for (let i = 0; i < 3; i++) { const a = t * 5 + (i / 3) * TAU; out.bits.push(['star', out.x + round(cos(a) * 11 * S), out.y - round((high - sin(a) * 3.4) * S), 1]); } }
      return out;
    }
  };
  /** 换一身衣服：动作全一样，换的是那一套小图，和他闲下来爱做什么。趁他在光里（away）的时候换，出来就穿好了 */
  /** 离下一次「定时提醒」还有几秒；关着是 -1 */
  think.left = (rest) => (rest > 0 ? (s.sat === null ? rest : max(0, rest - (s.t - s.sat))) : -1);
  think.wear = (next, name) => { book = next; for (const k of Object.keys(M)) if (!next.moves[k]) delete M[k]; Object.assign(M, next.moves); todo = HABITS[name] ?? HABITS.plain; bag.length = 0; drowsy = name === 'nap' ? 0.55 : 1; cosy = BEDTIME.test(name); if (s.on) s.fresh = s.t; };
  return think;
}
