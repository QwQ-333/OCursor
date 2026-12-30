// 栖迟当鼠标：什么时候做什么。网页预览和 Windows 小程序用的都是这一份，画面只由时间和鼠标决定，同样的鼠标轨迹走出来一格不差。
//   真正点到的地方是那点光（系统鼠标），一点不慢；他是追着光跑的人，自己有重量：起步要蹬地，急停要刹车，掉头要转身，碰到窗口边要翻过去。
//   每一帧给它：now 几秒、x y 光在哪、scale 他身上一格几个真像素、buttons 按着哪几个键（1 左 2 右 4 中）、kind 现在是哪种光标、wheel 滚轮这一帧滚了多少像素、
//               box 他能站的范围 [左, 上, 右, 下]、work 去掉任务栏还剩哪一块（演「定时提醒」的时候站在任务栏上面，不压着它；不写就和 box 一样）、at(x, y) 屏幕上这一点是哪个窗口 { id, r: [左, 上, 右, 下], menu 是不是弹出来的菜单 }（没有就是 null）、hour 现在几点（夜里他困得早）、want 点名要看哪件小事（预览页的按钮、右下角菜单的「现在就动一下」用；'enter' 是从光里跳出来，'break' 是起来动一动，四段轮着来）、away 鼠标这会儿藏起来了（打字、全屏看视频），他也跟着躲进光里、
//               month 现在几月（窗外的天、风里带着什么）、rest 坐多少秒就起来动一动（0 是关着）、quiet 鼠标和键盘多少秒没人碰了（只知道多久，不知道按了什么；不写就只看鼠标）、brisk 出门那一趟走快点（预览页用）
//   它回答：哪一张小图（-1 就是人不在，只画飘着的）、脚底在哪、影子多大、灯荡到哪一档、眼睛是不是闭着、旁边飘着哪些小东西。画的人照着贴就行，先后见 film.mjs 的 paint。
import { legs, arc, way, FLAT, GAITS, PULL } from '../moves/legs.js'; import { lantern } from '../moves/lantern.js'; import { PROPS, INK2 } from './props.js'; import { theatre } from './skits.js'; import { fete } from './fest.js'; import { CHUTE } from './toys.js';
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
