// 夜里的颜色。小色表先照 ../rooftop/day.js 那一套算，再收拾三处：灯照到的地方不管什么料子都往同一条暖色上靠；灯照得弱的那一圈还是夜的蓝，只暖一点；云有月亮照着的一面，底下化进天里。
import { COLS, FAR0 } from '../rooftop/day.js';
import { MATS, M } from '../rooftop/stuff.js';

const rgb = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))), lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** 灯光从暗到亮 */
const WARM = rgb('1c1726 3a2832 603e3c 8f5f45 c08a55 e3b672 f7dc9f fff2cf');
/** 月亮照着的云，从晒到的顶到背光的底：近处的一排，和天边的一排 */
const NEAR = rgb('5f7e99 466585 334d6e 243a59 1a2d4a'), HIGH = rgb('456482 304b6c 1f3654 142843 0d1b31');
const along = (list, u) => { const p = Math.min(0.9999, Math.max(0, u)) * (list.length - 1), i = p | 0; return mix(list[i], list[i + 1], p - i); };
/** 他身上的料子不动，白头发、蓝外套、皮肤在灯底下的颜色是一格格看过的 */
const HIS = new Set([M.HAIR, M.COAT, M.SKIN, M.DARK, M.TAG, M.INK]);

/** 月光下的白头发，从最亮到缝里：晒着月亮的、背着月亮的、灯照得弱的，各五档。原来那几排挤在一起，夜里整个头糊成一块（{ hair: false } 能看回去） */
const MOONHAIR = rgb('93a5bd 7a8fae 5f769b 465a80 303e60 65738f 556386 46547b 38446c 2b3558 d2b8a8 bb9f98 9b8588 756a7a 504c64');
export function moonlit(lut, { hair = true } = {}) {
  const at = (x, y) => { const o = (y * COLS + x) * 4; return [lut[o], lut[o + 1], lut[o + 2]]; }, put = (x, y, c) => { const o = (y * COLS + x) * 4; for (let k = 0; k < 3; k++) lut[o + k] = Math.round(Math.min(255, Math.max(0, c[k]))); };
  for (let m = 1; m < MATS.length; m++) if (!HIS.has(m)) for (let t = 0; t < 5; t++) {
    const s = at(m, 10 + t), lit = mix(s, along(WARM, lum(s) ** 0.9), MATS[m].accent ? 0.25 : 0.5); put(m, 10 + t, lit);
    put(m, 15 + t, mix(mix(at(m, 5 + t), at(m, t), 0.45), lit, 0.2));
  }
  put(2, 30, [184, 126, 66]);      // 天窗里的灯：玻璃是蓝的，灯偏橙一点，混出来才是琥珀色，不发绿
  for (let d = 0; d < 30; d++) for (let t = 0; t < 5; t++) put(FAR0 + d, 10 + t, mix(NEAR[t], HIGH[t], Math.min(1, Math.max(0, (d - 9) / 18))));
  if (hair) MOONHAIR.forEach((c, t) => put(M.HAIR, t < 10 ? t : t + 5, c));
  return lut;
}

/** 傍晚背光那一面，从最亮到缝里：白头发泡进淡紫里，一绺一绺还看得见；脸暗下来，但留住一点血色，额头和右脸边上再深一档。原来那几档灰得认不出是白头发 */
const DUSKHAIR = rgb('bcaec4 a698b6 857ba4 676190 4c4a78'), DUSKSKIN = rgb('b08478 95675f 7a5152 5e3f48 463040');
export function sunset(lut) { for (const [m, list] of [[M.HAIR, DUSKHAIR], [M.SKIN, DUSKSKIN]]) list.forEach((c, t) => c.forEach((v, k) => { lut[((5 + t) * COLS + m) * 4 + k] = v; })); return lut; }
