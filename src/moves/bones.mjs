// 照着人的骨头量一遍：node src/moves/bones.mjs [动作,动作]    只看哪里不对劲，一行一个；没有就说都对
//   胳膊：上下两截各 6.35，伸直了最多 12.7（站着那张量出来的）；再长就是脱臼。腿：两截各 6.05，脚离胯超过 12.1 就是拉长了。
//   脚：不能踩进地里。站着不动的姿势：整个人的重心要落在两只脚底下。一张接一张：任何一个关节一下子不能跳太远。
import { rig } from '../qichi/figure.js'; import { set } from './take.js'; import { MOVES, DIRS, job } from './list.js';
const { hypot, max, min, abs, PI } = Math, dist = (a, b) => hypot(...a.map((v, i) => v - b[i])), r1 = (v) => Math.round(v * 10) / 10;
/** 站得住站不住要看的那些：两只脚都在地上、停着的姿势 */
const STILL = new Set(['tiptoe', 'lampup', 'brace', 'lean', 'hold', 'think', 'nope', 'shake', 'blow', 'swing', 'wave', 'crouch', 'pant', 'warm', 'yawn', 'rock', 'pat']);
export function bones(P, dir) { const yaw = (dir * PI) / 4, R = rig({ phase: 0, go: 0, act: 'stand', lamp: true, yaw, fix: { legs: true, hem: true, frame: true } }), o = { yaw }; set(P, null)(R, o); return R; }
/** 重心：头大，占三成；身子四成半，腿和胳膊分剩下的 */
export const mass = (R) => { const T = R.T, at = (p) => T.go(p).map((v, i) => v + R.pivot[i]), chest = at([0, 7.5, 0]), head = [R.head[0], R.head[1], R.side ?? 0], m = [[chest, 0.45], [head, 0.27], ...R.legs.flatMap((g) => [[g.knee, 0.08], [g.heel, 0.02]]), ...R.arms.map((a) => [a.el, 0.04])]; return [0, 1, 2].map((i) => m.reduce((a, [p, w]) => a + p[i] * w, 0)); };
if (process.argv[1] === import.meta.filename) {
  const only = process.argv[2]?.split(','), worst = new Map(), note = (name, what, v, where) => { const k = `${name} ${what}`, w = worst.get(k); if (!w || abs(v) > abs(w[0])) worst.set(k, [v, where, (w?.[2] ?? 0) + 1]); else w[2]++; }; let n = 0;
  for (const [name, [dirs, c]] of Object.entries(MOVES)) { if (only && !only.includes(name)) continue; for (const dir of DIRS(dirs)) { let was = null, first = null; for (let i = 0; i < c; i++) {
    const j = job(name, dir, i); if (!j.P) continue; n++; const R = bones(j.P, dir), where = `朝${dir} 第${i}张`, P = j.P;
    for (const A of R.arms) { const who = A.s > 0 ? '左' : '右', up = dist(A.sh, A.el), low = dist(A.el, A.hand), all = dist(A.sh, A.hand); if (up > 6.9) note(name, who + '上臂拉长到', r1(up), where); if (low > 6.9) note(name, who + '小臂拉长到', r1(low), where); if (all > 13) note(name, who + '整条胳膊拉长到', r1(all), where); if (up < 4.6) note(name, who + '上臂缩短到', r1(up), where); if (low < 4.2) note(name, who + '小臂缩短到', r1(low), where); }
    for (const g of R.legs) { const who = g.s > 0 ? '左' : '右', len = dist(g.top, g.heel); if (len > 12.4) note(name, who + '腿拉长到', r1(len), where); if (g.heel[1] < 2.3 || g.toe[1] < 0.8) note(name, who + '脚踩进地里', r1(min(g.heel[1] - 2.7, g.toe[1] - 1.7)), where); }
    if (STILL.has(name)) { const m = mass(R), xs = R.legs.flatMap((g) => [g.heel[0] - 1.2, g.toe[0] + 1.2]), zs = R.legs.map((g) => g.heel[2]), f = m[0] < min(...xs) ? m[0] - min(...xs) : m[0] > max(...xs) ? m[0] - max(...xs) : 0, l = m[2] < min(...zs) - 1.5 ? m[2] - min(...zs) + 1.5 : m[2] > max(...zs) + 1.5 ? m[2] - max(...zs) - 1.5 : 0; if (abs(f) > 0.4) note(name, f > 0 ? '要往前栽，重心出去' : '要往后倒，重心出去', r1(f), where); if (abs(l) > 0.4) note(name, '要往旁边倒，重心出去', r1(l), where); }
    const now = [...R.arms.flatMap((a) => [a.el, a.hand]), ...R.legs.flatMap((g) => [g.knee, g.heel]), [R.head[0], R.head[1], R.side ?? 0]].map((p) => [p[0], p[1], p[2]]), tag = ['左肘', '左手', '右肘', '右手', '左膝', '左脚', '右膝', '右脚', '头'];
    const jump = (a, b, w) => a.forEach((p, q) => { const d = dist(p, b[q]); if (d > 9.5) note(name, tag[q] + '一下跳', r1(d), w); }); if (was) jump(was, now, where); else first = now; was = now; if (i === c - 1 && /^(jog|run|fast|dash|push|tug|carry|balance|hang|tiptoe|fly|sit|sleep|nod|crouch|pant|dizzy|swing|think|wave|shake|warm|rock)$/.test(name)) jump(now, first, `朝${dir} 接回第0张`);
  } } }
  for (const [k, [v, where, c]] of [...worst].sort()) console.log(k, v, `（最厉害的是${where}，一共 ${c} 处）`); console.log(`量了 ${n} 张，${worst.size ? worst.size + ' 种不对劲' : '都对'}`);
}
