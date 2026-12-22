import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V2 = (x, y) => new THREE.Vector2(x, y);
export const tag = (g, v) => { g = g.index ? g : g; const n = g.attributes.position.count, a = new Float32Array(n).fill(v), o = new Float32Array(n).fill(1); g.setAttribute('glow', new THREE.BufferAttribute(a, 1)); g.setAttribute('ao', new THREE.BufferAttribute(o, 1)); g.deleteAttribute('uv'); return g; };
export const merge = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
// Gemici feneri; glow: 0 metal, 1 cam. Asılma noktası y=0, gövde aşağı doğru
export function lanternGeo() {
  const L = [];
  const lathe = (p, v, s = 16) => L.push(tag(new THREE.LatheGeometry(p.map(q => V2(...q)), s), v));
  lathe([[0, -.42], [.085, -.42], [.095, -.40], [.09, -.36], [.062, -.335], [.055, -.32]], 0);
  lathe([[.05, -.32], [.066, -.28], [.07, -.24], [.058, -.18], [.046, -.155]], 1);
  lathe([[.052, -.155], [.06, -.145], [.05, -.12], [.03, -.105], [.034, -.09], [.02, -.075], [0, -.075]], 0);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, c = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.085, -.37], [.1, -.27], [.085, -.17], [.05, -.13]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))), 8, .006, 5); L.push(tag(c, 0)); }
  const t = new THREE.TorusGeometry(.06, .007, 5, 18); t.scale(1, 1.25, 1); t.translate(0, -.05, 0); L.push(tag(t, 0));
  return merge(L);
}
export function boatGeo() { // boy ~1, su çizgisi y=0
  const n = 26, m = 12, P = [], I = [], prof = z => { const t = z * 2 - 1; return { w: .17 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.6), .7) + .004, top: .075 + .075 * t * t * (t > 0 ? 1.35 : 1), bot: -.05 + .07 * t ** 6 }; };
  for (const inn of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const z = i / n, p = prof(z), a = (j / m - .5) * Math.PI, s = inn ? .9 : 1; P.push(Math.sin(a) * p.w * s, p.top + (p.bot - p.top) * Math.cos(a) ** .8 * (inn ? .8 : 1), (z - .5) * (inn ? .97 : 1)); }
  const S = m + 1, o = (n + 1) * S; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * S + j; I.push(a, a + 1, a + S, a + 1, a + S + 1, a + S); I.push(o + a, o + a + S, o + a + 1, o + a + 1, o + a + S, o + a + S + 1); }
  for (let i = 0; i < n; i++) for (const j of [0, m]) { const a = i * S + j; I.push(a, a + S, o + a, o + a, a + S, o + a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const h = g.toNonIndexed(); h.computeVertexNormals(); const L = [tag(h, 0)];
  const box = (w, a, b, x, y, z, rx = 0, rz = 0) => { const q = new THREE.BoxGeometry(w, a, b); q.rotateX(rx); q.rotateZ(rz); q.translate(x, y, z); L.push(tag(q, 0)); };
  for (const z of [-.2, .08]) box(.3, .012, .06, 0, .055, z);
  box(.012, .3, .012, 0, .24, .36, .12); box(.008, .008, .1, 0, .385, .33); // fener direği
  for (const s of [-1, 1]) box(.42, .009, .012, s * .24, .09, -.03 * s, 0, s * -.28);
  return merge(L);
}
export function fishGeo() {
  const P = [], q = (...v) => P.push(...v.flat()), n = 6, r = [[.5, .0, .0], [.3, .07, .11], [.05, .085, .15], [-.22, .04, .08], [-.38, .012, .03]];
  for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) { const f = (R, k) => { const a = k / n * 6.2832; return [Math.sin(a) * R[1], Math.cos(a) * R[2], R[0]]; }, a = f(r[i], j), b = f(r[i], j + 1), c = f(r[i + 1], j), d = f(r[i + 1], j + 1); q(a, c, b, b, c, d); }
  q([0, 0, -.36], [0, .15, -.6], [0, .0, -.5]); q([0, 0, -.36], [0, 0, -.5], [0, -.15, -.6]); q([0, .13, .1], [0, .19, -.08], [0, .1, -.12]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return tag(g, 0);
}
export function jellyGeo(a = 44, b = 13, cs = 14) { // aBell: 1 çan, 0 kol; aT: kol boyunca
  const P = [], N = [], B = [], T = [], I = [];
  for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { const u = i / b * 1.75, v = j / a * 6.2832, fr = i == b ? .04 * Math.cos(v * 11) : 0; P.push(Math.sin(u) * Math.cos(v), Math.cos(u) * .82 + fr, Math.sin(u) * Math.sin(v)); N.push(Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)); B.push(1); T.push(i / b); }
  for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const k = i * (a + 1) + j; I.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); }
  const strip = (r, ang, len, w, seg) => { for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) { const t = i / seg; P.push(Math.cos(ang) * r - Math.sin(ang) * s * w * (1 - t * .8), .06 - t * len, Math.sin(ang) * r + Math.cos(ang) * s * w * (1 - t * .8)); N.push(Math.cos(ang), 0, Math.sin(ang)); B.push(s * .4); T.push(t); if (i < seg) { const k = P.length / 3 - 1; if (s > 0) I.push(k - 1, k, k + 1, k, k + 2, k + 1); } } };
  for (let i = 0; i < 14; i++) strip(.9, i / 14 * 6.283, 3 + (i % 3) * 1.1, .018, cs);
  for (let i = 0; i < 4; i++) strip(.16, i / 4 * 6.283 + .3, 2.2, .13, cs);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aBell', new THREE.Float32BufferAttribute(B, 1)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); return g;
}
export function spongeGeo() {
  const L = [], R = [[0, 0, 1.5, .26], [.42, .16, 1.0, .2], [-.36, .26, 1.2, .22], [.1, -.42, .8, .19], [-.3, -.34, .55, .16]];
  for (const [x, z, h, r] of R) { const p = [[r * .55, 0], [r * .8, h * .3], [r * 1.02, h * .7], [r * 1.08, h], [r * .86, h * 1.02], [r * .7, h * .85], [r * .5, h * .5]]; const g = new THREE.LatheGeometry(p.map(q => V2(...q)), 10); const n = g.attributes.position; for (let i = 0; i < n.count; i++) { const y = n.getY(i); n.setX(i, n.getX(i) + x * (1 + y * .5)); n.setZ(i, n.getZ(i) + z * (1 + y * .5)); } g.computeVertexNormals(); const w = g.attributes.uv; const a = new Float32Array(n.count); for (let i = 0; i < n.count; i++) a[i] = w.getY(i); tag(g, 0); g.setAttribute('glow', new THREE.BufferAttribute(a, 1)); L.push(g); }
  return merge(L);
}
