// 歪一下头。脸和头发是定好的那些格子，一格不改，只是一行一行往旁边错开：下巴不动，越往上错得越多，看上去就是整个头歪过去。
// 吊着、被拽着飞的时候身子是斜的，头要是还端得笔直，脖子就像断了。姿势里写 tip: 几格（头顶往画面右边错几格，负的往左）。
const HEADS = (s, p) => s.mat[p] && ((s.id[p] >= 70 && s.id[p] < 110) || s.id[p] === 120 || (s.id[p] >= 200 && s.id[p] < 240)), KEYS = ['mat', 'tone', 'nx', 'ny', 'z', 'id', 'way', 'body'];
/** full 是拍好的整个人；bald 是同一张、没有头发的，用来知道头挪开以后后面露出来的是什么 */
export function tipped(full, bald, k) {
  const { w, h } = full, out = { ...full }; let chin = 0; for (let p = 0; p < w * h; p++) if (full.mat[p] && full.id[p] === 70) chin = Math.max(chin, Math.floor(p / w)); if (!chin) return full;
  for (const key of KEYS) if (full[key]) { out[key] = bald[key].slice(); for (let p = 0; p < w * h; p++) if (HEADS(bald, p)) out[key][p] = key === 'z' ? -99 : 0; }
  for (let p = 0; p < w * h; p++) { if (!HEADS(full, p)) continue; const y = Math.floor(p / w), dx = Math.round(k * Math.max(0, Math.min(1.25, (chin - 1 - y) / 17))), x = (p % w) + dx, q = y * w + x; if (x < 0 || x >= w || (out.mat[q] && out.z[q] > full.z[p] + 0.01)) continue; for (const key of KEYS) if (full[key]) out[key][q] = full[key][p]; }
  return out;
}
