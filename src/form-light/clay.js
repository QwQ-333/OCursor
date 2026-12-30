// 糙 3D 变像素。
// 先用圆头柱、扁板、圆锥搭一个很糙的 3D 东西，再不抗锯齿地拍成几十格大的小图。
// 每一格只存「朝哪边、什么料子、离镜头多近」，颜色和光等放进画里时才算：转身、走路、换光都不用一张张画。
// 思路来自《死亡细胞》美术公开讲过的流程（糙 3D 缩成小图，另存一张朝向图）；代码是自己写的。
import { LAYERS } from './formlight.js';

const THICK = 7;      // 一层有几格厚：小图里的前后换算成第几层时用
const TINT = 0.5;      // 光的偏色染上去几成
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** 圆头柱，两头粗细可以不一样。点都是 [前, 上, 左] */
export function rod(p, a, b, ra, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h;
  const x = px - bx * h, y = py - by * h, z = pz - bz * h;
  return Math.sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * h);
}
/** 两节腿：知道上下两头，算中间弯在哪。bend 1 往前弯，-1 往后弯 */
export function joint(top, end, l, bend = 1) {
  const d = [end[0] - top[0], end[1] - top[1], end[2] - top[2]], n = Math.min(2 * l - 0.01, Math.hypot(...d)), m = lerp(top, end, 0.5), out = Math.sqrt(Math.max(0, l * l - (n * n) / 4)) * bend;
  return [m[0] - (d[1] / n) * out, m[1] + (d[0] / n) * out, m[2]];
}

/**
 * 拍一张。field(p, hit)：离表面多远，顺手把料子的编号写进 hit.m。
 * yaw：1.57 朝右，-1.57 朝左，0 脸对着镜头。points：想知道落在哪一格的点，例如灯芯。
 */
export function shoot(field, { w, h, x: cx, y: cy, reach = 18 }, yaw, points = {}) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), n = w * h, hit = { m: 0 }, tmp = { m: 0 }, P = [0, 0, 0];
  const s = { w, h, cx, cy, mat: new Uint8Array(n), nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n), z: new Float32Array(n).fill(-99), crease: new Uint8Array(n), at: {} };
  const at = (x, y, z, o) => { P[0] = x * sn + z * cs; P[1] = y; P[2] = x * cs - z * sn; return field(P, o); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i - cx + 0.5, y = cy - j - 0.5; let z = reach;
    for (let k = 0; k < 44 && z > -reach; k++) {
      const d = at(x, y, z, hit);
      if (d < 0.12) {
        const p = j * w + i, e = 0.25, gx = at(x + e, y, z, tmp) - at(x - e, y, z, tmp), gy = at(x, y + e, z, tmp) - at(x, y - e, z, tmp), gz = at(x, y, z + e, tmp) - at(x, y, z - e, tmp), l = Math.hypot(gx, gy, gz) || 1;
        s.mat[p] = hit.m; s.nx[p] = gx / l; s.ny[p] = -gy / l; s.nz[p] = gz / l; s.z[p] = z; break;
      }
      z -= Math.max(0.2, d * 0.85);
    }
  }
  // 收拾像素：孤零零的一格去掉；前面的东西压着后面的东西时，后面挨着的那一格压暗
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const p = j * w + i; if (!s.mat[p]) continue;
    const near = [p - 1, p + 1, p - w, p + w];
    if (near.every((q) => !s.mat[q])) s.mat[p] = 0;
    else if (near.some((q) => s.mat[q] && s.z[q] - s.z[p] > 1.6)) s.crease[p] = 1;
  }
  for (const [k, [f, u, l]] of Object.entries(points)) s.at[k] = [f * sn + l * cs, -u, f * cs - l * sn];
  return s;
}

/** 小图里每一格落在画上的哪里、第几层。站在它前面的东西挡住的不算 */
export function each(F, s, X, Y, layer, use) {
  for (let j = 0, i = 0; j < s.h; j++) for (let k = 0; k < s.w; k++, i++) {
    if (!s.mat[i]) continue;
    const x = X - s.cx + k, y = Y - s.cy + j; if (x < 0 || y < 0 || x >= F.w || y >= F.h) continue;
    const p = y * F.w + x, d = Math.max(0, layer - Math.round(s.z[i] / THICK));
    if (F.depth[p] >= d) use(p, i, d, x, y);
  }
}
/** 它的影子落在后面的墙和地上。(dx, dy) 和 formlight 的 shadow 一样 */
export function castShadow(F, s, X, Y, layer, dx, dy, shade) {
  each(F, s, X, Y, layer, (p, i, d, x, y) => {
    for (let j = 1; j < 22; j++) {
      const u = x - Math.round(dx * j), v = y - Math.round(dy * j); if (u < 0 || v < 0 || u >= F.w || v >= F.h) break;
      const q = v * F.w + u, o = F.depth[q] - j; if (o >= d && o < d + 2 && F.depth[q] < LAYERS) shade[q] = 1;
    }
  });
}

/**
 * 上色。mats：每种料子在正午太阳底下的亮、中、暗。别的时候的颜色 = 它 × 现在的色表 ÷ 正午的色表，所以不用给每个钟点配一套。
 * light：{ now, noon, lamp 三张色表, dir 光从哪边来, dx, dy, lamps, lampOn, glow }
 */
export function place(F, s, X, Y, layer, rgba, mats, { now, noon, lamp, dir, dx, dy, lamps, lampOn, glow }) {
  each(F, s, X, Y, layer, (p, i, d, x, y) => {
    const m = mats[s.mat[i]], nx = s.nx[i], ny = s.ny[i], nz = s.nz[i], o = p * 4;
    if (m.glow && lampOn > 0.1) { rgba[o] = glow[0]; rgba[o + 1] = glow[1]; rgba[o + 2] = glow[2]; return; }
    let hid = false;
    for (let j = 1; j <= d && !hid; j++) { const u = x + Math.round(dx * j), v = y + Math.round(dy * j); if (u < 0 || v < 0 || u >= F.w || v >= F.h) break; const q = F.depth[v * F.w + u]; hid = q <= d - j && q > d - j - 4; }
    const sun = hid ? 0 : nx * dir[0] + ny * dir[1] + nz * dir[2];
    let table = now, row = sun > 0.62 ? 0 : sun > 0.16 ? 1 : ny < -0.45 ? 3 : ny < 0.3 ? 4 : 5, best = 0;
    for (const L of lamps) {
      const ax = L.x - x, ay = L.y - y, az = (d - L.layer) * THICK + (L.z || 0), r = Math.hypot(ax, ay, az) || 1, q = (1 - r / (L.r * lampOn)) * (0.3 + 0.7 * ((nx * ax + ny * ay + nz * az) / r));
      if (q > best) best = q;
    }
    if (lampOn > 0.1 && best > 0.16) { table = lamp; row = best > 0.6 ? 0 : best > 0.36 ? 1 : 2; }
    if (s.crease[i] && row !== 2 && row !== 5) row++;
    // 光变了多少：明暗照原样，偏色只留一半，不然夜里白鹭会变成蓝鸟、红蓑衣会红得刺眼
    const tone = row % 3, a = (row * LAYERS + d) * 3, b = (tone * LAYERS + d) * 3, r = table[a] / noon[b], g = table[a + 1] / noon[b + 1], l = table[a + 2] / noon[b + 2], mean = r * 0.3 + g * 0.55 + l * 0.15;
    rgba[o] = Math.min(255, m[tone][0] * (mean + (r - mean) * TINT)); rgba[o + 1] = Math.min(255, m[tone][1] * (mean + (g - mean) * TINT)); rgba[o + 2] = Math.min(255, m[tone][2] * (mean + (l - mean) * TINT));
  });
}
