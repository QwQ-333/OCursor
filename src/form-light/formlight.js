// 形和颜色分开存。
// 画面只存三样「形」：这个像素是亮、中、暗哪一档（tone），离镜头第几层（depth），是不是自己会发光（mark）。
// 颜色另放在一张 30×6 的小色表里，光从哪边来单独算。换色表就换时间和天气，转光的方向影子自己跟着走，不用重画。
// 思路来自《雨世界》作者公开讲过的做法（30 层、每层 6 个颜色）；代码是自己写的，没有用它的素材和代码。

export const LAYERS = 30;
export const SKY = 30;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);      // 网点的顺序

/** 可复现的随机数，同一个种子永远一样 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** h 从 a 到 b，走了几成，0 到 1 */
export const ramp = (h, a, b) => Math.max(0, Math.min(1, (h - a) / (b - a)));

/** 一张小图：0 空，1 暗，2 中，3 亮 */
export function sprite(w, h, fill = 0) {
  const px = new Uint8Array(w * h).fill(fill);
  return {
    w, h, px,
    get: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[y * w + x]),
    set(x, y, v) { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = v; return this; },
    rect(x, y, rw, rh, v) { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) this.set(i, j, v); return this; },
  };
}

/** 东西的侧面：上沿亮、左沿中、里面暗。有厚度的东西一层层叠出来时，后面几层用它 */
function sideOf(s) {
  const o = sprite(s.w, s.h);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!s.get(x, y)) continue;
    o.set(x, y, !s.get(x, y - 1) ? 3 : !s.get(x - 1, y) ? 2 : 1);
  }
  return o;
}

/**
 * 把一堆东西从远到近叠成一张「形」。
 * items: [{ s: 小图, x, y, near: 最近那一面在第几层, thick: 厚几层, mark: 和小图一样大，1 自己发光 }]
 * 越远的层朝消失点缩一点，所以厚的东西看得见侧面。
 */
export function bake(items, { w, h, vx, vy, k = 0.0085 }) {
  const n = w * h;
  const F = { w, h, tone: new Uint8Array(n).fill(1), depth: new Uint8Array(n).fill(SKY), mark: new Uint8Array(n) };
  const side = items.map((it) => (it.thick > 1 ? sideOf(it.s) : null));
  const stamp = (s, it, layer, front) => {
    const z = 1 / (1 + k * layer);
    const x0 = Math.round(vx + (it.x - vx) * z), y0 = Math.round(vy + (it.y - vy) * z);
    const sw = Math.max(1, Math.round(s.w * z)), sh = Math.max(1, Math.round(s.h * z));
    for (let j = Math.max(0, -y0); j < sh && y0 + j < h; j++) {
      const sy = Math.floor((j * s.h) / sh) * s.w;
      for (let i = Math.max(0, -x0); i < sw && x0 + i < w; i++) {
        const si = sy + Math.floor((i * s.w) / sw), v = s.px[si];
        if (!v) continue;
        const p = (y0 + j) * w + x0 + i;
        F.tone[p] = v - 1; F.depth[p] = layer; F.mark[p] = front && it.mark ? it.mark.px[si] : 0;
      }
    }
  };
  for (let layer = LAYERS - 1; layer >= 0; layer--) {
    items.forEach((it, i) => { if (it.near < layer && layer < it.near + it.thick) stamp(side[i], it, layer, false); });
    items.forEach((it) => { if (it.near === layer) stamp(it.s, it, layer, true); });
  }
  return F;
}

/**
 * 缝里、檐下、贴着东西的地方压暗一档。只和形有关，和光从哪边来无关，所以算一次存起来。
 * 往上和左右看几格：周围有多少格比自己近，越多越暗，中间用网点过渡。
 */
export function occlude(F, reach = 9, strength = 1) {
  const { w, h, depth, tone } = F, src = tone.slice(), look = [];
  for (let r = 2; r <= reach; r += 1.75) for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;      // 只看上半圈：光总是从上面来的多
    look.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 1.3 - r / reach * 0.7]);
  }
  const sum = look.reduce((n, l) => n + l[2], 0);
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
    const d = depth[p];
    if (d >= SKY || !src[p]) continue;
    let v = 0;
    for (const [ox, oy, k] of look) {
      const X = x + ox, Y = y + oy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const gap = d - depth[Y * w + X];
      if (gap >= 1 && gap < 12) v += k;
    }
    v = (v / sum) * strength;
    const b = BAYER[(y & 3) * 4 + (x & 3)];
    if (v > 0.2 + b * 0.35) tone[p] = Math.max(0, src[p] - (v > 0.62 + b * 0.25 ? 2 : 1));
  }
  return F;
}

/** 一个点画在第几层时，落在画面上的哪里 */
export function project(x, y, layer, { vx, vy, k = 0.0085 }) {
  const z = 1 / (1 + k * layer);
  return [vx + (x - vx) * z, vy + (y - vy) * z];
}

/**
 * 影子：站在一个像素上朝光的方向看，深度差几层就往那边挪几步，那里正好有东西挡着就是影子。
 * (dx, dy)：每差一层朝光挪几格。thick：挡光的东西算几层厚。
 */
export function shadow(F, dx, dy, thick = 4, out = new Uint8Array(F.w * F.h)) {
  const { w, h, depth } = F;
  out.fill(0);
  for (let j = 1; j < 26; j++) {
    const ox = Math.round(dx * j), oy = Math.round(dy * j);
    for (let y = Math.max(0, -oy); y < Math.min(h, h - oy); y++) {
      let p = y * w + Math.max(0, -ox), q = (y + oy) * w + Math.max(0, -ox) + ox;
      for (const e = y * w + Math.min(w, w - ox); p < e; p++, q++) {
        const d = depth[p] - j, o = depth[q];
        if (o <= d && o > d - thick && depth[p] < SKY) out[p] = 1;
      }
    }
  }
  return out;
}

const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));

/**
 * 一张色表：6 行 × 30 列。上三行是晒到的亮、中、暗，下三行是没晒到的亮、中、暗；从左到右由近到远。
 * near：近处那 6 个颜色；far：最远处晒到和没晒到的两个颜色。
 * 贴着镜头的头三层再压暗，当画框用。
 */
export function palette({ near, far }, { curve = 1.25, frame = [0.5, 0.56, 0.7] } = {}) {
  const P = new Float32Array(6 * LAYERS * 3), a = near.map(hex), b = far.map(hex);
  for (let r = 0; r < 6; r++) for (let d = 0; d < LAYERS; d++) {
    const t = (d / (LAYERS - 1)) ** curve, dim = frame[d] ?? 1;
    for (let c = 0; c < 3; c++) P[(r * LAYERS + d) * 3 + c] = (a[r][c] * (1 - t) + b[r < 3 ? 0 : 1][c] * t) * dim;
  }
  return P;
}
export const colors = (list) => Float32Array.from(list.flatMap(hex));
export const mix = (a, b, t, out = new Float32Array(a.length)) => { for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };

/**
 * 一盏灯照到哪。每一格记「离灯多远 ÷ 灯能照多远」，1 以上照不到。
 * 从这一格往灯那边一层层走，路上有东西挡着就照不到，所以柱子后面自己有影子。站着不动的灯算一次就能存着。
 */
export function lampMap(F, L, out = new Float32Array(F.w * F.h).fill(9)) {
  const { w, h, depth } = F, R = L.r, x1 = Math.min(w, Math.ceil(L.x + R)), y1 = Math.min(h, Math.ceil(L.y + R / 1.15));
  for (let y = Math.max(0, Math.floor(L.y - R / 1.15)); y < y1; y++) for (let x = Math.max(0, Math.floor(L.x - R)); x < x1; x++) {
    const p = y * w + x, d = depth[p]; if (d >= SKY) continue;
    const ax = x - L.x, ay = y - L.y, az = (d - L.layer) * 7, q = Math.sqrt(ax * ax + ay * ay * 1.32 + az * az) / R + (d < L.layer ? 0.12 : 0);
    if (q >= 1 || q >= out[p]) continue;
    let hid = false;
    for (let j = d - 1; j > L.layer && !hid; j--) { const u = (j - L.layer) / (d - L.layer), o = depth[Math.round(L.y + ay * u) * w + Math.round(L.x + ax * u)]; hid = o <= j && o > j - 3 && o > L.layer; }
    if (!hid) out[p] = q;
  }
  return out;
}

/**
 * 上色。rgba：画布的像素。pal：色表。sky：天从上到下几个颜色。
 * lit：lampMap 算出来的，lampPal：灯照到的地方用的色表，lampOn：灯有多亮，0 到 1。glow：自己发光的地方（mark 1）的颜色。
 */
export function paint(F, shade, rgba, { pal, sky, skyH, lit, lampPal, lampOn = 0, glow }) {
  const { w, h, tone, depth, mark } = F, n = sky.length / 3;
  for (let y = 0, p = 0; y < h; y++) {
    const v = Math.min(n - 1.001, (y / skyH) * (n - 1)), s0 = v | 0, sf = (v - s0 - 0.5) * 3 + 0.5;      // 天是一条条平的色带，只在交界那一小段用网点
    for (let x = 0; x < w; x++, p++) {
      const b = BAYER[(y & 3) * 4 + (x & 3)], o = p * 4, d = depth[p];
      let src = pal, i;
      if (d >= SKY) { src = sky; i = (sf > b ? s0 + 1 : s0) * 3; }
      else {
        i = ((2 - tone[p] + (shade[p] ? 3 : 0)) * LAYERS + d) * 3;
        if (lampOn > 0) {
          const best = 1 - lit[p] / lampOn;
          if (best > 0.06 + b * 0.3) { src = lampPal; i = ((2 - tone[p] + (best > 0.42 ? 0 : 3)) * LAYERS + d) * 3; }
          if (mark[p] && lampOn > 0.1) { src = glow; i = 0; }
        }
      }
      rgba[o] = src[i]; rgba[o + 1] = src[i + 1]; rgba[o + 2] = src[i + 2]; rgba[o + 3] = 255;
    }
  }
}
