// 两条腿：起步、走、跑、急刹、掉头、收住，全在这里。光标和游戏共用这一份，不用各写一遍。
//   每一小步告诉它「想往哪走、多快」（画面上往右 wx、往下 wy，一秒几格），它回答「这一刻实际多快」和「该放哪张图」。
//     const L = legs();  每一帧：L.step(dt, wx, wy);  x += L.vx * dt;  y += L.vy * dt;  画 L.name 这个动作、朝 L.k（一圈 16 份）、第 L.i 张
//   L.name 是 ./list.js 里的动作名；游戏里用 album.js 的 see({ move: L.name, k: L.k, i: L.i }) 取图。撞了墙，就把 L.vx、L.vy 改成真的走了多少，脚就不会空跑。
//   L.events 是这一步脚下出了什么事：['step' 脚落地 | 'scrape' 打滑 | 'push' 蹬地, 离脚底多远, 朝哪边]，扬灰、放脚步声用。
//   只由输入和时间决定，没有随机：同样的操作永远走出同样的步子。
const { min, max, abs, exp, hypot, atan2, floor, round, PI, sign, cos } = Math;
/** 我们从斜上方看，地面上下方向是压扁的：往上走一格，其实在地上走了一格半 */
export const FLAT = 0.62;
/** 每一档：[动作名, 一整步多长, 地上一秒走到多少格就该换下一档] */
export const GAITS = [['walk', 30, 72], ['jog', 46, 135], ['run', 62, 240], ['fast', 81, 370], ['dash', 100, 1e9]];
/** 爬绳爬一圈，绳子从他手里过去几格（antics.js 的 shin 照它摆手，光标照它放绳） */
export const PULL = 11;
const RATE = 4.4, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), near = (dt, t) => 1 - exp(-dt / t);
/** 一圈 16 份，从 a 到 b 走近的那边差几份；正好掉头就从正面转，看得见脸 */
export const arc = (a, b) => { const d = (((b - a) % 16) + 16) % 16; return d < 8 - 1e-6 ? d : d > 8 + 1e-6 ? d - 16 : ((a % 16) + 16) % 16 >= 8 ? 8 : -8; };
export const way = (x, y) => (((atan2(x, y / FLAT) / (PI / 8)) % 16) + 16) % 16;
const wrap = (k) => ((k % 16) + 16) % 16;

/** up：地上一秒走到多少格就换下一档（走、小跑、跑、快跑）；skid：跑到多快急停才打滑；push：要跑到多快才先蹬一下地。不写就是光标用的那几个数。
 *  flat：上下方向压扁多少，画面上斜着 45 度走就想让他朝斜的那个方向，写 1。
 *  比如游戏里走 62、跑 118，就写 { up: [88, 100, 200, 1e9], skid: 95, push: 95, flat: 1 } */
export function legs(k0 = 0, { up = GAITS.map((g) => g[2]), skid = 165, push = 120, flat = FLAT } = {}) {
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
