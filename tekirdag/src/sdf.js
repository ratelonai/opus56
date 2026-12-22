const h3=(a,b,c)=>Math.sqrt(a*a+b*b+c*c);
// İşaretli uzaklık alanı parçaları ve "surface nets" örgüleyici.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz; const a = x / rx, b = y / ry, c = z / rz, k0 = Math.sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz, k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
export const sph = (x, y, z, cx, cy, cz, r) => h3(x - cx, y - cy, z - cz) - r;
export function cap(x, y, z, a, b, r0, r1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; x -= a[0]; y -= a[1]; z -= a[2];
  let t = (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t;
  return h3(x - bx * t, y - by * t, z - bz * t) - (r0 + (r1 - r0) * t);
}
export function grad(f, x, y, z, e = .02) {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = h3(a, b, c) || 1;
  return [a / l, b / l, c / l];
}
export function project(f, p, n = 4) { for (let i = 0; i < n; i++) { const d = f(p[0], p[1], p[2]), g = grad(f, p[0], p[1], p[2]); p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d]; } return p; }
export function polygonize(f, mn, mx, c) {
  const B = 4, N = [0, 1, 2].map(i => Math.ceil((mx[i] - mn[i]) / c / B) * B + 1), [nx, ny, nz] = N, sy = nx, sz = nx * ny;
  const V = new Float32Array(nx * ny * nz), done = new Uint8Array(V.length), near = [], thr = B * c * .866 * 1.7;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = f(mn[0] + (i + B / 2) * c, mn[1] + (j + B / 2) * c, mn[2] + (k + B / 2) * c);
    if (Math.abs(d) < thr) near.push(i, j, k);
    else for (let w = k; w <= k + B; w++) for (let v = j; v <= j + B; v++) for (let u = i; u <= i + B; u++) V[u + v * sy + w * sz] = d;
  }
  for (let q = 0; q < near.length; q += 3) for (let w = near[q + 2]; w <= near[q + 2] + B; w++) for (let v = near[q + 1]; v <= near[q + 1] + B; v++) for (let u = near[q]; u <= near[q] + B; u++) {
    const o = u + v * sy + w * sz; if (!done[o]) { done[o] = 1; V[o] = f(mn[0] + u * c, mn[1] + v * c, mn[2] + w * c); }
  }
  const pos = [], nor = [], idx = [], map = new Int32Array(V.length).fill(-1);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  for (let q = 0; q < near.length; q += 3) for (let w = near[q + 2]; w < near[q + 2] + B; w++) for (let v = near[q + 1]; v < near[q + 1] + B; v++) for (let u = near[q]; u < near[q] + B; u++) {
    const o = u + v * sy + w * sz; let m = 0;
    for (let i = 0; i < 8; i++) { g[i] = V[o + (i & 1) + (i >> 1 & 1) * sy + (i >> 2) * sz]; if (g[i] < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    let px = mn[0] + (u + x / n) * c, py = mn[1] + (v + y / n) * c, pz = mn[2] + (w + z / n) * c;
    const G = grad(f, px, py, pz, c * .4), d = Math.max(-c, Math.min(c, f(px, py, pz)));
    px -= G[0] * d * .8; py -= G[1] * d * .8; pz -= G[2] * d * .8;
    map[o] = pos.length / 3; pos.push(px, py, pz); nor.push(...G);
  }
  for (let q = 0; q < near.length; q += 3) for (let w = near[q + 2]; w < near[q + 2] + B; w++) for (let v = near[q + 1]; v < near[q + 1] + B; v++) for (let u = near[q]; u < near[q] + B; u++) {
    const o = u + v * sy + w * sz; if (map[o] < 0) continue; const s = V[o] < 0;
    const ed = (n, p, r) => { if (s === V[o + n] < 0) return; const a = map[o], b = map[o - p], c2 = map[o - p - r], d = map[o - r]; if (b < 0 || c2 < 0 || d < 0 || b === undefined || c2 === undefined || d === undefined) return; s ? idx.push(a, b, c2, a, c2, d) : idx.push(a, c2, b, a, d, c2); };
    if (v && w) ed(1, sy, sz); if (u && w) ed(sy, sz, 1); if (u && v) ed(sz, 1, sy);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}
