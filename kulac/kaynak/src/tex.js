import * as THREE from 'three';
// Döşenebilir dokular: R sırtlı kaya, G yumuşak fbm, B seyrek ışık noktaları, A hücre çizgileri
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export function rockTex(S = 512) {
  const r = rng(7), G = []; for (let i = 0; i < 4096; i++) { const a = r() * 6.2832; G.push([Math.cos(a), Math.sin(a)]); }
  const pn = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, h = (a, b) => G[(((a % p) + p) % p * 73 + ((b % p) + p) % p * 157 + o * 911) & 4095], q = t => t * t * t * (t * (t * 6 - 15) + 10), d = (a, b) => { const g = h(i + a, j + b); return g[0] * (u - a) + g[1] * (v - b); }, U = q(u), V = q(v), A = d(0, 0) + (d(1, 0) - d(0, 0)) * U, B = d(0, 1) + (d(1, 1) - d(0, 1)) * U; return (A + (B - A) * V) * 1.5; };
  const D = new Uint8Array(S * S * 4), C = 14, pts = []; for (let i = 0; i < C * C; i++) pts.push([r(), r()]);
  const B = new Float32Array(S * S); for (let i = 0; i < 420; i++) { const x = r() * S, y = r() * S, R = .7 + r() ** 4 * 2.6, b = .35 + r() * .65; for (let a = -8; a <= 8; a++) for (let c = -8; c <= 8; c++) { const X = Math.floor(x) + a, Y = Math.floor(y) + c, d = Math.hypot(X - x, Y - y) / R, k = ((Y + S) % S) * S + (X + S) % S; B[k] = Math.max(B[k], b * Math.exp(-d * d)); } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S; let rd = 0, fb = 0, a = .5;
    for (let o = 0, f = 4; o < 6; o++, f *= 2, a *= .52) { const n = pn(u * f, v * f, f, o); fb += a * n; rd += a * (1 - Math.abs(pn(u * f, v * f, f, o + 9)) * 2); }
    const cx = u * C, cy = v * C, ix = Math.floor(cx), iy = Math.floor(cy); let f1 = 9, f2 = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pts[((iy + j + C) % C) * C + (ix + i + C) % C], d = Math.hypot(ix + i + p[0] - cx, iy + j + p[1] - cy); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
    const k = (y * S + x) * 4; D[k] = Math.max(0, Math.min(255, rd * 260)); D[k + 1] = Math.max(0, Math.min(255, 128 + fb * 170)); D[k + 2] = B[y * S + x] * 255; D[k + 3] = Math.min(255, (f2 - f1) * 300);
  }
  return fin(D, S);
}
export function waveTex(S = 256) { // RG eğim, B yükseklik
  const r = rng(3), W = []; for (let i = 0; i < 46; i++) { const k = 1.5 + r() ** 1.6 * 24, a = r() * 6.28 * .55 - .9, kx = Math.round(k * Math.cos(a)), ky = Math.round(k * Math.sin(a)); W.push([kx, ky, r() * 6.28, 1 / (1 + (kx * kx + ky * ky) ** .62)]); }
  const D = new Uint8Array(S * S * 4), T = Math.PI * 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let sx = 0, sy = 0, h = 0; for (const [kx, ky, p, A] of W) { const f = T * (kx * x + ky * y) / S + p, c = Math.cos(f); h += A * Math.sin(f); sx += A * kx * c; sy += A * ky * c; } const k = (y * S + x) * 4; D[k] = 128 + sx * 17; D[k + 1] = 128 + sy * 17; D[k + 2] = 128 + h * 36; D[k + 3] = 255; }
  return fin(D, S);
}
function fin(D, S) { const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
