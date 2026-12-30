// 灯箱：和 ../qichi/look.mjs 同一套打光，多几样衣服料子（白袍、镜子、金）。料子表另开一份，不动原来那张。
import { moment, aim, table, COLS, ROWS } from '../rooftop/day.js'; import { MATS, M as S } from '../rooftop/stuff.js'; import { moonlit } from '../curtain/moon.js';
const ramp = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
const more = [['HOLY', 'fffefb f1f1f3 d5dae6 a6b2ca 74839f'], ['HEM', 'dbe6f4 b4c6e0 859cc2 5c74a0 3d5078'], ['GILT', 'fff0b8 f2cd74 cf9b45 966a36 5e4434'], ['ROSE', 'fdeef0 f3cfda dba3b8 b0748f 74486a']];
// 斗篷里面那片傍晚：蓝紫、紫、玫瑰、珊瑚。料子表只有 31 格，借屋里那两种（木地板、墙漆）、羽毛和 ROSE 的位子，户外和大厅都用不到它们
const EVE = { EVE1: [S.PLANK, '5a6596 464f80 33386a 25264e 1a1a3a'], EVE2: [S.PAINT, '8a78a6 6f5f92 54487a 3e3562 2a2448'], EVE3: [S.FEATHER, 'c08bb0 a5709c 845a86 634570 453252'], EVE4: [MATS.length + 3, 'e795a2 cf7a90 a9637f 7f4f70 55385a'] };
export const M = { ...S, ...Object.fromEntries(more.map(([n], i) => [n, MATS.length + i])), ...Object.fromEntries(Object.entries(EVE).map(([n, [i]]) => [n, i])) };
export const ALL = [...MATS, ...more.map(([, c]) => ({ ramp: ramp(c), accent: true }))]; for (const [i, c] of Object.values(EVE)) ALL[i] = { ramp: ramp(c), accent: true };
/** 夜里白袍子照白头发那一列来，不然比头发还亮 */
export const like = (lut, a, b, k) => { for (let r = 0; r < 20; r++) for (let c = 0; c < 3; c++) lut[(r * COLS + b) * 4 + c] = Math.min(255, Math.round(lut[(r * COLS + a) * 4 + c] * k)); };
/** 傍晚和夜里，背光那一面也要认得出是白头发、是一张脸：白的泡进淡紫里，脸留住一点血色。斗篷里面那片傍晚自己带一点亮，不跟着黑下去；金边背光是古铜，不是橄榄绿。[料子, 从第几行, 五档] */
const dim = (n, k) => ALL[M[n]].ramp.map((c) => c.map((v, i) => v * k[i])), eve = (row, k) => ['EVE1', 'EVE2', 'EVE3', 'EVE4'].map((n) => [n, row, dim(n, k)]);
const SOFT = {
  dusk: [['HAIR', 5, ramp('bcaec4 a698b6 857ba4 676190 4c4a78')], ['HOLY', 5, ramp('c2b4c8 ab9dba 8a80a8 6b6594 4e4c7a')], ['HEM', 5, ramp('8f93b8 777ba6 5e6390 474c7a 33385f')], ['SKIN', 5, ramp('b08478 95675f 7a5152 5e3f48 463040')], ['GILT', 5, dim('GILT', [0.76, 0.66, 0.62])], ...eve(5, [0.9, 0.82, 0.86])],
  night: [['GILT', 0, dim('GILT', [0.66, 0.64, 0.7])], ['GILT', 5, dim('GILT', [0.5, 0.46, 0.54])], ...eve(0, [0.84, 0.82, 0.9]), ...eve(5, [0.72, 0.68, 0.78])],
};
export const soften = (lut, moon = false) => { for (const [n, row, c] of moon ? SOFT.night : SOFT.dusk) c.forEach((v, i) => v.forEach((x, e) => { lut[((row + i) * COLS + M[n]) * 4 + e] = Math.round(x); })); return lut; };
export function light(hour, moon = false) { const now = moment(hour, 0), lut = table(now, new Uint8Array(COLS * ROWS * 4), { mats: ALL }); if (moon || hour > 16) soften(lut, false); if (moon) { moonlit(lut); soften(lut, true); like(lut, M.HAIR, M.HOLY, 1.06); like(lut, M.HAIR, M.HEM, 0.82); } return { now, dir: aim(hour), pick: (c, r) => { const o = (r * COLS + c) * 4; return [lut[o], lut[o + 1], lut[o + 2]]; } }; }
/** 白的东西在暗面里还是白的，只是泡进淡淡的蓝紫里，不许变成一块蓝布 */
const SHADE = { [M.HOLY]: ramp('d6dcee bcc6e2 98a6cf 7484b6 566699'), [M.HAIR]: ramp('dde2f0 c6cfe6 a4b1d6 8292c0 6373a5'), [M.HEM]: ramp('a9bce2 8aa1d0 6a83b8 5069a0 3c5385'), [M.TAG]: ramp('f59a4c dc7434 b85a30 8c4630 643a34'), [M.SKIN]: ramp('f6d3bc e6b8a2 c48f88 95697a 6c5470') };
/** 大厅里那束光：照着正午那张表来，亮的一面干净，背光的一面泡在蓝里 */
const hall = () => { const n = light(12), l = Math.hypot(-0.62, 0.2, 0.76), k = [[1, 0.985, 0.985], [0.83, 0.86, 0.99]]; return { ...n, dir: [-0.62 / l, 0.2 / l, 0.76 / l], pick: (a, r) => { const d = SHADE[a]; return d && r >= 5 && r < 10 ? d[r - 5] : n.pick(a, r).map((v, c) => Math.min(255, v * k[r >= 5 ? 1 : 0][c])); } }; };
/** 三盏标准灯：正午、傍晚、夜里 */
export const LIGHTS = { noon: light(12), dusk: light(17.4), night: light(22.4, true), hall: hall() }, FLOOR = { noon: [186, 184, 176], dusk: [200, 160, 116], night: [40, 48, 66], hall: [58, 68, 108] };
