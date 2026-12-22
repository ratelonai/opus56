// Küçük bir SDF yontma kütüphanesi: ilkeller, yüzey ağları (surface nets), AO, sıkıştırma
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
export const { sqrt, abs, min, max, exp, sin, cos, PI, hypot, floor, atan2 } = Math;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, cx, cy, cz, r) => sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz;
  const k0 = sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
// yuvarlak koni a->b
export function cone(x, y, z, a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  const h = clamp((px * bx + py * by + pz * bz) / l2, 0, 1);
  const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
  return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h);
}
// noise
const P = new Uint8Array(512); { let s = 1234567; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const gr = (i, j, k, x, y, z) => { const h = P[P[P[i & 255] + (j & 255)] + (k & 255)] & 15, u = h < 8 ? x : y, v = h < 4 ? y : h == 12 || h == 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, q = t => t * t * t * (t * (t * 6 - 15) + 10), u = q(a), v = q(b), w = q(c), L = mix;
  return 1.1 * L(L(L(gr(i, j, k, a, b, c), gr(i + 1, j, k, a - 1, b, c), u), L(gr(i, j + 1, k, a, b - 1, c), gr(i + 1, j + 1, k, a - 1, b - 1, c), u), v), L(L(gr(i, j, k + 1, a, b, c - 1), gr(i + 1, j, k + 1, a - 1, b, c - 1), u), L(gr(i, j + 1, k + 1, a, b - 1, c - 1), gr(i + 1, j + 1, k + 1, a - 1, b - 1, c - 1), u), v), w);
}
export const fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.01 + 7.1; z = z * 2.02 + 3.7; a *= .5; } return s; };

export async function bake(name, f, lo, hi, step, { target = 40000, err = .02, aoScale = 1, extra = null } = {}) {
  await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
  const t0 = Date.now();
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), [nx, ny, nz] = n;
  const g = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => i + nx * (j + ny * k), B = 8;
  let ev = 0;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2) * step, lo[1] + (j + B / 2) * step, lo[2] + (k + B / 2) * step);
    const skip = abs(c) > step * B * 1.5; ev++;
    for (let c2 = k; c2 < min(k + B, nz); c2++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++)
      g[id(a, b, c2)] = skip ? c : (ev++, f(lo[0] + a * step, lo[1] + b * step, lo[2] + c2 * step));
  }
  // surface nets
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [];
  const C = []; for (let c = 0; c < 8; c++) C.push([c & 1, c >> 1 & 1, c >> 2 & 1]);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  const v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = g[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t); q++; }
    vid[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / q) * step, lo[1] + (j + y / q) * step, lo[2] + (k + z / q) * step);
  }
  const idx = [], quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], s);
  }
  let I = new Uint32Array(idx), V = new Float32Array(pos); const raw = I.length / 3;
  if (raw > target) { const [r] = MeshoptSimplifier.simplify(I, V, 3, target * 3, err, []); I = r; }
  const [remap, nv] = MeshoptEncoder.reorderMesh(I, true, true); // I yerinde yenilenir
  const out = new Float32Array(nv * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) out.set(V.subarray(i * 3, i * 3 + 3), remap[i] * 3);
  // öznitelikler: konum u16x3+u16(ek), normal s8x3 + ao u8
  const S = [0, 1, 2].map(i => hi[i] - lo[i]);
  const A = new Uint16Array(nv * 4), N = new Uint8Array(nv * 4), e = step * .6;
  for (let i = 0; i < nv; i++) {
    const x = out[i * 3], y = out[i * 3 + 1], z = out[i * 3 + 2];
    let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    let o = 0, w = 1; for (const h of [.25, .6, 1.3, 2.6, 5]) { const H = h * aoScale; o += w * clamp((H - f(x + a * H, y + b * H, z + c * H)) / H, 0, 1); w *= .8; }
    const ao = clamp(1 - o / 2.6, 0, 1);
    A[i * 4] = clamp((x - lo[0]) / S[0], 0, 1) * 65535; A[i * 4 + 1] = clamp((y - lo[1]) / S[1], 0, 1) * 65535; A[i * 4 + 2] = clamp((z - lo[2]) / S[2], 0, 1) * 65535; A[i * 4 + 3] = extra ? clamp(extra(x, y, z), 0, 1) * 65535 : 0;
    N[i * 4] = Math.round(a * 127 + 128); N[i * 4 + 1] = Math.round(b * 127 + 128); N[i * 4 + 2] = Math.round(c * 127 + 128); N[i * 4 + 3] = ao * 255;
  }
  const ea = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(A.buffer), nv, 8, 'ATTRIBUTES'), en = MeshoptEncoder.encodeGltfBuffer(N, nv, 4, 'ATTRIBUTES'), ei = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(I.buffer, I.byteOffset, I.byteLength), I.length, 4, 'TRIANGLES');
  const b64 = u => Buffer.from(u).toString('base64');
  const fs = await import('fs');
  fs.writeFileSync(new URL('../gen/' + name + '.json', import.meta.url), JSON.stringify({ nv, ni: I.length, lo, s: S, a: b64(ea), n: b64(en), i: b64(ei) }));
  console.log(name, 'grid', n.join('x'), 'evals', (ev / 1e6).toFixed(1) + 'M', 'tri', raw, '->', I.length / 3, 'v', nv, 'KB', ((ea.length + en.length + ei.length) / 1024 | 0), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
