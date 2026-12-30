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
export const LAST = HANG.length - 1;
/** 第 a 档的样子：{ rows, x, y }，往左荡就是照镜子。part 'grip' 只要上面那个提手（画在手后面），'body' 只要灯 */
export function lamp(a) { const [rows, x, y] = HANG[Math.abs(a)]; return a >= 0 ? { rows, x, y } : { rows: rows.map((r) => [...r].reverse().join('')), x: rows[0].length - 1 - x, y }; }
/** 摆锤：绳长 7 格，自己晃一个来回大约 0.6 秒；手突然挪了，锤还在原地，所以会落在后面 */
export function lantern({ long = 7, beat = 0.62, calm = 2.6, most = 78 } = {}) {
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
