// 小人站在电脑屏幕上时的颜色：和 ../rooftop/day.js 同一张色表的算法，衣服的料子另开一份，不动原来那张。
import { moment, aim, table, ROWS } from '../rooftop/day.js'; import { MATS, M as S } from '../rooftop/stuff.js'; 
const ramp = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
/** 傍晚背光的头发和脸，和 ../curtain/moon.js 的 sunset 是同一排颜色 */
const DUSK = [[S.HAIR, ramp('bcaec4 a698b6 857ba4 676190 4c4a78')], [S.SKIN, ramp('b08478 95675f 7a5152 5e3f48 463040')]];
/** 每种五档，从亮到暗，正午的颜色；暗的往蓝紫里走，和蓝外套一个脾气 */
const CLOTHES = {
  RAIN: 'fce49a f3c25a dd9a40 b4703a 70483e', RUBBER: '7fa3a0 527d80 375c66 26424f 192c3c',
  WINE: 'd8705c bc4c4a 963a46 6a2c40 442038', LINING: 'ffc98a f5a052 d5763c a0523c 623a3c',
  PINE: '8fb29a 62907c 446e66 30504f 213639', WOOL: 'ffd48e ffa954 ec813f c45c3a 7e3c3c',
  NAP: 'e3ecfa bccdea 93a8d3 6a7fb0 495a8a', NAP2: 'fbfaf6 dfe3ee b6c0d8 8590b5 5c678f',
  SHIRT: 'fffdf6 eeeef0 cdd3e0 9aa5c2 6c7799', NAVY: '5f7cab 3f5a8c 2b406c 1e2d50 141e3a', KHAKI: 'dcc49a b89a73 8d7359 655147 443a40',
  PEARL: 'fffefb f1f0f6 d8daec b4bddc 8792c0', GILT: 'fff0b8 f2cd74 cf9b45 966a36 5e4434', STEEL: '7f96c2 5f76a8 465b8c 334370 243058',
  RED: 'f0705a d84838 aa3034 74242e 481c2c', DOWN: 'fffaf0 f2e6da d8c4bc ad99a0 7c6f86', MOSS: 'c9dc8e 98b968 688f55 456a4d 2f4a44', MILK: 'fff7de f6e7bb dec793 b39b78 7d6f66',
};
/** 傍晚背光的衣服也一样另挑颜色：照算出来的会发绿发灰，黄雨衣像咖啡色的 */
const DIM = { RAIN: 'cf9a54 b47c42 925e3c 70483c 503640', WINE: '9c4c4c 843c46 6a2e40 502438 381c30', WOOL: 'e29058 c86e40 a65438 7e3e3a 583038', LINING: 'd08850 b26c3e 905238 6c3e38 4c2e36', NAP: '9ca6cc 7e88b6 646c9c 505684 3c4068', NAP2: 'c6c6de aaaccc 8a8cb4 6a6c98 50527c', NAVY: '46568a 34426e 262f52 1b2240 131830', KHAKI: 'a08474 866c60 6a544e 504042 3a3036', SHIRT: 'd0d8e8 b2bed6 909fbe 6b7a9e 505c82', PEARL: 'dcd9ee c0bfe0 a0a3cf 8086b8 5f669c', GILT: 'eebc72 d2934e a26a40 704a3a 4e3636', STEEL: '64729f 4c5a8a 3a4674 2b355e 1f2747', RED: 'c4504a a63840 7e2a3c 581f34 3c1a2e', DOWN: 'd2c4d0 b4a6bc 9187a6 6c668e 504e76', MOSS: 'aab274 80925c 5b724e 3f5547 2d3e40', MILK: 'e8d8b2 c9b694 a18e78 74676a 4f4b5d' };
/** 自己捏的角色带来的颜色：写成什么样，傍晚背光的那一面就是什么样；朝着光的那一面再暖一点、亮一点 */
const sunny = (c, t) => { const dark = 1 - Math.max(...c) / 255; return c.map((v, i) => Math.min(255, Math.round(v * [1.26, 1.12, 0.94][i] + [30, 19, 8][i] * (1 - dark * 0.55)))); };
export const M = { ...S, ...Object.fromEntries(Object.keys(CLOTHES).map((n, i) => [n, MATS.length + i])) };
for (const [n, c] of Object.entries(DIM)) DUSK.push([M[n], ramp(c)]);
const ALL = [...MATS, ...Object.values(CLOTHES).map((c) => ({ ramp: ramp(c), accent: true }))], FAR = 80, COLS = 128;
/** 自己捏的角色的料子从这一格往后放 */
export const OWN = ALL.length;      // 表放宽一点，远处那几十层挪到右边，不会盖住衣服
export function light(hour, own = []) { const now = moment(hour, 0), lut = table(now, new Uint8Array(COLS * ROWS * 4), { mats: [...ALL, ...own.map((c) => ({ ramp: c, accent: true }))], far0: FAR, cols: COLS }); if (hour > 16) for (const [m, list] of [...DUSK, ...own.map((c, i) => [OWN + i, c])]) list.forEach((c, t) => c.forEach((v, k) => { lut[((5 + t) * COLS + m) * 4 + k] = v; }));
  own.forEach((c, i) => c.forEach((v, t) => sunny(v, t).forEach((x, k) => { lut[(t * COLS + OWN + i) * 4 + k] = x; }))); return { now, dir: aim(hour), pick: (c, r) => { const o = (r * COLS + c) * 4; return [lut[o], lut[o + 1], lut[o + 2]]; } }; }
