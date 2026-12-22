const { floor } = Math, mix = (a, b, t) => a + (b - a) * t;
const P = new Uint8Array(512); { let s = 1234567; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const gr = (i, j, k, x, y, z) => { const h = P[P[P[i & 255] + (j & 255)] + (k & 255)] & 15, u = h < 8 ? x : y, v = h < 4 ? y : h == 12 || h == 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, q = t => t * t * t * (t * (t * 6 - 15) + 10), u = q(a), v = q(b), w = q(c), L = mix;
  return 1.1 * L(L(L(gr(i, j, k, a, b, c), gr(i + 1, j, k, a - 1, b, c), u), L(gr(i, j + 1, k, a, b - 1, c), gr(i + 1, j + 1, k, a - 1, b - 1, c), u), v), L(L(gr(i, j, k + 1, a, b, c - 1), gr(i + 1, j, k + 1, a - 1, b, c - 1), u), L(gr(i, j + 1, k + 1, a, b - 1, c - 1), gr(i + 1, j + 1, k + 1, a - 1, b - 1, c - 1), u), v), w);
}
export const fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.01 + 7.1; z = z * 2.02 + 3.7; a *= .5; } return s; };
