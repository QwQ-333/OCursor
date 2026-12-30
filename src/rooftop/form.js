// 斜俯视的「形」。每一格只存：什么料子、亮几档、朝哪边、多高。颜色和光以后再算。
// 画面上的位置 = (x, y − z)：x 往右，y 往镜头这边，z 往上。同一格上谁高谁在前面。
// 另外从正上方记一张「哪里有东西、从多高到多高」，算影子的时候朝光走过去，看有没有撞上。

export const ZOFF = 64;      // 存进图里的高度都加上它，屋檐以下的楼面才放得下

/** 可复现的随机数 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** 每个格子一个固定的随机数，0 到 1 */
export function hash(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** 一团一团的随机，0 到 1 */
export function noise(x, y, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
export const cloudy = (x, y, s = 0) => noise(x, y, s) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3, s + 1) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 9, s + 2) * 0.15;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function form(w, h) {
  const n = w * h, i16 = (v) => new Int16Array(n).fill(v);
  return { w, h, mat: new Uint8Array(n), tone: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), z: i16(-999), id: new Uint16Array(n), glow: new Uint8Array(n), wet: new Uint8Array(n), thin: new Uint8Array(n), ao: new Uint8Array(n), lo: i16(999), hi: i16(-999), lo2: i16(999), hi2: i16(-999), soft: new Uint8Array(n), next: 1 };
}

/** 放一格。tone：0 是这种料子的亮，4 是最暗；sway：草木在风里晃多少（地面的这一项存的是积水） */
export function put(M, x, y, z, mat, tone, nx, ny, id, glow = 0, thin = 0, sway = 0) {
  const sy = y - z; if (x < 0 || sy < 0 || x >= M.w || sy >= M.h) return;
  const p = sy * M.w + x; if (z < M.z[p]) return;
  M.z[p] = z; M.mat[p] = mat; M.tone[p] = tone; M.nx[p] = nx; M.ny[p] = ny; M.id[p] = id; M.glow[p] = glow; M.thin[p] = thin; M.wet[p] = sway;
}
/** 这块地上面有东西，从 z0 到 z1，会挡光。soft：草，挡光但人能踩过去 */
export function block(M, x, y, z0, z1, soft = false) {
  if (x < 0 || y < 0 || x >= M.w || y >= M.h) return;
  const p = y * M.w + x; if (soft && M.hi[p] >= M.lo[p] && !M.soft[p]) return; M.soft[p] = soft ? 1 : 0;
  if (M.hi[p] < M.lo[p] || (z0 <= M.hi[p] + 1 && z1 >= M.lo[p] - 1)) { M.lo[p] = Math.min(M.lo[p], z0); M.hi[p] = Math.max(M.hi[p], z1); }
  else { M.lo2[p] = Math.min(M.lo2[p], z0); M.hi2[p] = Math.max(M.hi2[p], z1); }
}
const blockAll = (M, x, y, w, d, z0, z1) => { for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) block(M, x + i, y + j, z0, z1); };

/** 从 (x, y, z) 朝光走 len 步，撞没撞上东西。和 gl.js 里的 blocked 是同一个走法，给不在显卡上的判断用 */
export function shaded(M, x, y, z, [sx, sy, sz], len = 430) {
  const h = Math.hypot(sx, sy) || 0.001, a = sx / h, b = sy / h, c = sz / h;
  for (let t = 2; t < len; t += t < 60 ? 1 : t < 120 ? 1.5 : 2) { const X = Math.floor(x + a * t), Y = Math.floor(y + b * t), Z = z + c * t; if (Z > 150 || X < 0 || Y < 0 || X >= M.w || Y >= M.h) return false; const p = Y * M.w + X; if ((Z > M.lo[p] && Z < M.hi[p]) || (Z > M.lo2[p] && Z < M.hi2[p])) return true; }
  return false;
}

// paint(i, j) 说这一格是什么：返回 [料子, 亮几档, 发光编号]，返回 null 就是空的。
/** 朝上的面 */
export function top(M, x, y, w, d, z, paint, id = M.next++) {
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const c = paint(i, j); if (c) put(M, x + i, y + j, z, c[0], c[1], 0, 0, id, c[2]); }
  return id;
}
/** 朝镜头的面。y 是它站在哪，paint 的 j 从上往下数 */
export function front(M, x, y, w, z0, z1, paint, id = M.next++) {
  for (let k = z0; k < z1; k++) for (let i = 0; i < w; i++) { const c = paint(i, z1 - 1 - k); if (c) put(M, x + i, y, k, c[0], c[1], 0, 1, id, c[2]); }
  return id;
}
/** 箱子：y 是后沿，d 是进深 */
export function box(M, x, y, w, d, z0, z1, { up, face, solid = true }, id = M.next++) {
  if (up) top(M, x, y, w, d, z1, up, id);
  if (face) front(M, x, y + d, w, z0, z1 + 1, face, id);      // 多一行，和顶面接上，不然露出一条缝
  if (solid) blockAll(M, x, y, w, d, z0, z1);
  return id;
}
/** 立着的圆柱。paint(a, j)：a 是绕了多少（-1 左 … 1 右），j 从上往下 */
export function drum(M, cx, cy, r, z0, z1, { up, face, solid = true }, id = M.next++) {
  for (let i = -Math.ceil(r); i <= r; i++) {
    const u = (i + 0.5) / r; if (Math.abs(u) >= 1) continue;
    const v = Math.sqrt(1 - u * u), fy = Math.round(cy + v * r * 0.92), by = Math.round(cy - v * r * 0.92);
    for (let k = z0; k <= z1; k++) { const c = face(u, z1 - k); if (c) put(M, cx + i, fy, k, c[0], c[1], u, v, id, c[2]); }
    for (let y = by; y < fy; y++) { if (up) { const c = up(u, (y - cy) / r); if (c) put(M, cx + i, y, z1, c[0], c[1], c[3] || 0, c[4] || 0, id, c[2]); } if (solid) block(M, cx + i, y, z0, z1); }
  }
  return id;
}
/** 横着的管子，沿 x 走 */
export function pipeX(M, x0, x1, y, z, r, paint, id = M.next++) {
  for (let a = -0.8; a <= 2.36; a += 0.5 / r) {
    const ny = Math.cos(a), nz = Math.sin(a), Y = Math.round(y + ny * r), Z = Math.round(z + nz * r);
    for (let x = x0; x < x1; x++) { const c = paint(x - x0, nz); if (c) put(M, x, Y, Z, c[0], c[1], 0, ny, id, 0); }
  }
  for (let x = x0; x < x1; x++) for (let j = -r; j <= r; j++) block(M, x, Math.round(y + j), Math.round(z - r), Math.round(z + r));
  return id;
}
/** 两点之间一根细的东西，sag 往下坠多少 */
export function line(M, [x0, y0, z0], [x1, y1, z1], sag, mat, tone, { thick = 1, solid = true } = {}, id = M.next++) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0) + Math.abs(z1 - z0), 1));
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u), z = Math.round(z0 + (z1 - z0) * u - sag * 4 * u * (1 - u));
    for (let k = 0; k < thick; k++) put(M, x, y, z - k, mat, tone + k * 0.8, 0, 0.7, id, 0, 1);
    if (solid) block(M, x, y, z - thick, z + 1);
  }
  return id;
}

/**
 * 收拾边：东西和后面的东西交界，后面那一格压成深线；东西自己的上沿提亮一格。
 * 手画的像素画就是靠这两条边把形分开的。
 */
export function edges(M, { ink = 2.1, rim = 0.9 } = {}) {
  const { w, h, z, id, tone, thin, mat } = M, add = new Float32Array(w * h);
  const near = (p) => z[p] * 2;      // 同一列里 y = sy + z，越高越靠前
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x; if (!mat[p] || thin[p]) continue;
    let dark = 0;
    for (const q of [p - 1, p + 1, p - w, p + w]) {
      if (!mat[q] || thin[q] || id[q] === id[p]) continue;
      const gap = near(q) - near(p); if (gap > 3) dark = Math.max(dark, gap > 10 ? 1 : 0.6);
    }
    if (dark) add[p] = dark * ink;
    else { const u = p - w; if (!thin[u] && (!mat[u] || (id[u] !== id[p] && near(p) - near(u) > 3))) add[p] = -rim; }
  }
  for (let p = 0; p < w * h; p++) tone[p] += add[p];
}

/** 缝里、墙根、东西贴着东西的地方暗一点。只和形有关，算一次存着 */
export function occlude(M, reach = 15) {
  const { w, h, z, mat, ao, lo, hi } = M, dirs = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * 6.283), Math.sin(i / 12 * 6.283)]);
  for (let sy = 0, p = 0; sy < h; sy++) for (let x = 0; x < w; x++, p++) {
    if (!mat[p]) continue;
    const Z = z[p], Y = sy + Z, nx = M.nx[p], ny = M.ny[p]; let s = 0, n = 0;
    for (const [dx, dy] of dirs) {
      const face = nx * dx + ny * dy, up = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); if (up < 0.5 && face < 0.1) continue;      // 墙背后的不算
      n++; let best = 0;
      for (let r = 1.5; r <= reach; r *= 1.55) {
        const X = Math.round(x + nx + dx * r), Q = Math.round(Y + ny + dy * r); if (X < 0 || Q < 0 || X >= w || Q >= h) continue;
        const q = Q * w + X; if (hi[q] < lo[q] || lo[q] > Z + r * 1.6) continue;
        const rise = (hi[q] - Z) / r; if (rise > 0.15) best = Math.max(best, Math.min(1, rise) * (1 - r / (reach * 1.35)));
      }
      s += best;
    }
    ao[p] = n ? clamp(Math.round((s / n) * 255), 0, 255) : 0;
  }
}
