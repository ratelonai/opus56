import * as THREE from 'three';
import { U, C, SKY, stoneMat, rigMat, domeMat, seaMat } from './gl.js';
import { surfY } from './sim.js';
import { L, BUOYS } from './level.js';
import { pose, seg, headP, limbGeo, lanternParts } from './rig.js';
import GLYPHS from './baslik.json';

let _s = 11; const rand = (a = 0, b = 1) => { _s = (_s * 16807) % 2147483647; return a + (b - a) * (_s / 2147483647); };
const CH = 125;
class Geo { // yamalar hâlinde, düz yüzeyli geometri
  constructor() { this.ch = new Map(); }
  _c(x) { const k = Math.floor(x / CH); let c = this.ch.get(k); if (!c) this.ch.set(k, (c = { p: [], n: [], c: [], a: [] })); return c; }
  tri(a, b, d, col, em = 0, top = 0, hint) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l;
    if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { nx = -nx; ny = -ny; nz = -nz; const t = b; b = d; d = t; }
    const c = this.cur || this._c(a[0]); c.p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { c.n.push(nx, ny, nz); c.c.push(col.r, col.g, col.b); c.a.push(em, top); }
  }
  quad(a, b, c, d, col, em, top, hint) { this.tri(a, b, c, col, em, top, hint); this.tri(a, c, d, col, em, top, hint); }
  // 8 köşe: alt 0-3, üst 4-7
  hex(v, col, em = 0, topCol) {
    const m = [0, 0, 0]; for (const p of v) for (let i = 0; i < 3; i++) m[i] += p[i] / 8;
    for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
      const h = [0, 1, 2].map((i) => (v[a][i] + v[b][i] + v[c][i] + v[d][i]) / 4 - m[i]); this.quad(v[a], v[b], v[c], v[d], a === 4 && topCol ? topCol : col, em, 0, h);
    }
  }
  box(x, y, z, sx, sy, sz, col, o = {}) { // y: taban
    const t = o.taper ?? 1, r = o.rot || 0, ry = o.ry || 0, v = [], c = Math.cos(r), s = Math.sin(r), cy = Math.cos(ry), syy = Math.sin(ry);
    for (const [u, k] of [[0, 1], [1, t]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      let px = (a * sx * k) / 2, py = u * sy, pz = (b * sz * k) / 2; const qx = px * cy + pz * syy; pz = -px * syy + pz * cy; px = qx;
      v.push([x + px * c - py * s, y + px * s + py * c, z + pz]);
    }
    this.hex(v, col, o.em || 0, o.top);
  }
  geo(g, m, col, em = 0) { // THREE geometrisi göm
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, a = new THREE.Vector3(), t = [];
    for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); if (m) a.applyMatrix4(m); t.push([a.x, a.y, a.z]); }
    for (let i = 0; i < t.length; i += 3) this.tri(t[i], t[i + 1], t[i + 2], col, em, 0);
  }
  build(scene, mat) {
    for (const c of this.ch.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(c.a, 2)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; scene.add(m);
    }
  }
}
const COL = { stone: C('#b9ad98'), stone2: C('#9d9384'), dark: C('#5d6462'), conc: C('#a3a49b'), low: C('#6e7a72'), iron: C('#5a4a42'), rust: C('#8a5a3c'), hull: C('#4d5a5c'), lip: C('#ffe9c2'), lipLow: C('#bfe6da'), wood: C('#8b7355'), ivory: C('#d9d0bd'), teal: C('#2f5f62'), ochre: C('#b8863c'), warm: C('#ffc774'), rock: C('#5a625f') };

function strip(G, f, o) {
  const { z0, z1, th, col, lip, em, step = 2, jag = 0 } = o, n = Math.max(1, Math.round((f.x1 - f.x0) / step)); let px, pt, pb;
  for (let i = 0; i <= n; i++) {
    const x = f.x0 + ((f.x1 - f.x0) * i) / n, t = surfY(f, x), b = t - th - rand(0, jag);
    if (i) {
      G.quad([px, pt, z0], [x, t, z0], [x, t, z1], [px, pt, z1], col, 0, 1, [0, 1, 0]);
      G.quad([px, pt, z1], [x, t, z1], [x, b, z1], [px, pb, z1], col, 0, 0, [0, 0, 1]);
      G.quad([px, pt, z0], [x, t, z0], [x, b, z0], [px, pb, z0], col, 0, 0, [0, 0, -1]);
      G.quad([px, pb, z0], [x, b, z0], [x, b, z1], [px, pb, z1], col, 0, 0, [0, -1, 0]);
      if (lip) { const e = z1 + 0.04; G.quad([px, pt + 0.03, e], [x, t + 0.03, e], [x, t - 0.17, e], [px, pt - 0.17, e], lip, em, 0, [0, 0, 1]); G.quad([px, pt + 0.03, e], [x, t + 0.03, e], [x, t + 0.03, e - 0.28], [px, pt + 0.03, e - 0.28], lip, em, 0, [0, 1, 0]); }
    }
    if (i === 0 || i === n) { G.quad([x, t, z0], [x, t, z1], [x, b, z1], [x, b, z0], col, 0, 0, [i ? 1 : -1, 0, 0]); if (lip) G.box(x + (i ? -0.12 : 0.12), t - 0.17, (z0 + z1) / 2, 0.24, 0.21, z1 - z0, lip, { em }); }
    px = x; pt = t; pb = b;
  }
}
function arches(G, x0, x1, fy, bay, z0, z1, yb, col, rise) {
  const n = Math.max(1, Math.round((x1 - x0) / bay)), w = (x1 - x0) / n, pw = 2.4;
  for (let i = 0; i <= n; i++) { const x = x0 + i * w; G.box(Math.max(x0 + pw / 2, Math.min(x1 - pw / 2, x)), yb, (z0 + z1) / 2, pw, fy(x) - yb, z1 - z0, col, { taper: 0.92 }); }
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + pw / 2, b = x0 + (i + 1) * w - pw / 2, m = (a + b) / 2, r = (b - a) / 2, N = 10; let q;
    for (let j = 0; j <= N; j++) {
      const an = Math.PI * (1 - j / N), x = m + Math.cos(an) * r, top = fy(x), y = top - rise + Math.sin(an) * (rise - 0.7);
      if (q) { G.quad([q[0], q[1], z1], [x, y, z1], [x, top, z1], [q[0], q[2], z1], col, 0, 0, [0, 0, 1]); G.quad([q[0], q[1], z0], [x, y, z0], [x, y, z1], [q[0], q[1], z1], col, 0, 0, [m - x, -1, 0]); G.quad([q[0], q[1], z0], [x, y, z0], [x, top, z0], [q[0], q[2], z0], col, 0, 0, [0, 0, -1]); }
      q = [x, y, top];
    }
  }
}
function tube(G, pts, r, col, em) {
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], v = []; for (const p of [a, b]) for (let k = 0; k < 4; k++) { const t = (k / 4) * 6.283 + 0.78; v.push([p[0], p[1] + Math.sin(t) * r, p[2] + Math.cos(t) * r]); }
    for (let k = 0; k < 4; k++) { const l = (k + 1) % 4, t = ((k + 0.5) / 4) * 6.283 + 0.78; G.quad(v[k], v[l], v[4 + l], v[4 + k], col, em, 0, [0, Math.sin(t), Math.cos(t)]); } }
}
export const STATUES = [
  { x: 176, z: -34, k: 24, y: -9, dir: 1, ph: 0.9 }, { x: 345, z: -46, k: 29, y: -10, dir: -1, ph: 2.6 }, { x: 512, z: -58, k: 35, y: -12, dir: 1, ph: 4.1 },
  { x: 705, z: -44, k: 28, y: -10, dir: -1, ph: 1.2 }, { x: 850, z: -34, k: 25, y: -9, dir: 1, ph: 5.4 },
];

export class World {
  constructor(scene, surfs, refl, nrm) {
    this.scene = scene; const G = new Geo(); this.stone = stoneMat();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), domeMat()); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    for (const f of surfs) this['k_' + f.kind](G, f);
    this.towers(G); this.statues(G, scene); this.rocks(G); this.title(G);
    G.build(scene, this.stone);
    this.sea(scene, refl, nrm); this.buoys(scene); this.beams(scene);
  }
  k_pier(G, f) {
    strip(G, f, { z0: -4.2, z1: 3.2, th: 1.3, col: COL.stone, lip: COL.lip, em: 0.3 });
    for (let x = Math.max(f.x0 + 4, -6); x < Math.min(f.x1, L + 8); x += 11) { const y = surfY(f, x); G.box(x, -20, -1.6, 2.6, y + 19.2, 4.2, COL.stone2, { taper: 0.86 }); }
    for (let x = f.x0 + 8; x < f.x1 - 3; x += 9) { const y = surfY(f, x); if (x < 4 || x > L - 4) continue; G.box(x, y, -3.7, 0.28, 3.4, 0.28, COL.iron); G.box(x, y + 3.4, -3.7, 0.62, 0.7, 0.62, COL.warm, { em: 1.5, taper: 0.8 }); G.box(x, y + 4.1, -3.7, 0.9, 0.22, 0.9, COL.iron, { taper: 0.3 }); }
    for (let x = f.x0 + 12; x < f.x1 - 3; x += 9) { const y = surfY(f, x); G.box(x, y, 2.6, 0.55, 0.6, 0.55, COL.iron, { taper: 1.25 }); }
  }
  k_slab(G, f) {
    strip(G, f, { z0: -4, z1: 3.1, th: 1.7, jag: 0.9, col: COL.conc, lip: COL.lip, em: 0.3, step: 3 });
    const m = (f.x0 + f.x1) / 2, y = surfY(f, m), r = rand(-0.05, 0.05); G.box(m + r * 30, -20, -2.4, 6.5, y + 18.6, 2.8, COL.stone2, { taper: 0.75, rot: r });
    for (let i = 0; i < 9; i++) { const e = i % 2, x = e ? f.x1 : f.x0; G.box(x - (e ? 0.4 : -0.4), surfY(f, x) - rand(0.7, 1.5), rand(-3.6, 2.6), 0.09, rand(1, 2.4), 0.09, COL.rust, { rot: (e ? -1 : 1) * rand(1.1, 1.9) }); }
  }
  k_aq(G, f) { strip(G, f, { z0: -4.4, z1: 3, th: 0.9, col: COL.stone, lip: COL.lip, em: 0.3 }); arches(G, f.x0, f.x1, (x) => surfY(f, x) - 0.9, 15, -4.2, -1.6, -20, COL.stone2, 5.4);
    for (let x = f.x0; x < f.x1 - 1; x += 7.5) G.box(x + 1, surfY(f, x + 1), -4.0, 1.5, 0.9, 0.7, COL.stone2); }
  k_aq2(G, f) { strip(G, f, { z0: -4.2, z1: 1.9, th: 0.8, col: COL.stone, lip: COL.lip, em: 0.3 }); arches(G, f.x0, f.x1, (x) => surfY(f, x) - 0.8, 8.8, -4.2, -3.0, 13, COL.stone2, 3.2); }
  k_wave(G, f) {
    strip(G, f, { z0: -4.6, z1: 3.1, th: 2.2, col: COL.conc, lip: COL.lip, em: 0.3, step: 1.6 });
    for (let x = f.x0 + 6; x < f.x1; x += 18) G.box(x, -20, -2.6, 4.2, surfY(f, x) + 18.4, 3, COL.stone2, { taper: 0.8 });
    const T = []; for (const d of [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]]) { const g = new THREE.CylinderGeometry(0.34, 0.62, 2.1, 6); g.translate(0, 0.95, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d))); T.push(g); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 90; i++) { const x = rand(f.x0 - 4, f.x1 + 4), z = rand(-17, -7), k = rand(1, 1.8); e.set(rand(0, 6), rand(0, 6), rand(0, 6)); m.compose(new THREE.Vector3(x, 1 - (z + 7) * 0.05 + rand(-4, 3.4) - Math.abs(z + 12) * 0.5, z), q.setFromEuler(e), new THREE.Vector3(k, k, k)); for (const g of T) G.geo(g, m, COL.conc); }
  }
  k_low(G, f) {
    strip(G, f, { z0: -3.6, z1: 2.6, th: 2.4, jag: 1.6, col: COL.low, lip: COL.lipLow, em: 0.16, step: 2.4 });
    for (let x = f.x0 + 4; x < f.x1; x += 13) G.box(x, -20, -1.4, 5.5, surfY(f, x) + 18, 4, COL.rock, { taper: 0.7 });
  }
  k_beam(G, f) {
    const y = surfY(f, f.x0); strip(G, f, { z0: -2.2, z1: 1.5, th: 0.3, col: COL.iron, lip: COL.lip, em: 0.32 }); G.box((f.x0 + f.x1) / 2, y - 1.3, -0.4, f.x1 - f.x0, 1, 0.3, COL.rust);
    for (const x of [f.x0 + 3, f.x1 - 3]) { G.box(x, -20, -3.2, 0.8, y + 21.5, 0.8, COL.iron); G.box(x, y - 0.9, -2.2, 0.5, 0.5, 2.6, COL.iron); }
    for (let i = 0; i < 3; i++) G.box(f.x0 + 3, y - 14 + i * 4.4, -3.2, 0.24, Math.hypot(f.x1 - f.x0 - 6, 4), 0.24, COL.iron, { rot: -Math.atan2(f.x1 - f.x0 - 6, 4) });
  }
  k_cable(G, f) {
    const P = (z, o) => { const a = []; for (let i = 0; i <= 18; i++) { const x = f.x0 + ((f.x1 - f.x0) * i) / 18; a.push([x, surfY(f, x) - 0.12 + o, z]); } return a; };
    tube(G, P(0.55, 0), 0.12, COL.lip, 0.42); tube(G, P(-0.55, 0), 0.12, COL.lip, 0.42);
    for (let i = 1; i < 18; i++) { const x = f.x0 + ((f.x1 - f.x0) * i) / 18; G.box(x, surfY(f, x) - 0.2, 0, 0.22, 0.12, 1.3, COL.iron); }
    if (f.main) this.pylon(G, f.x0); if (f.main && f.x1 > 795) this.pylon(G, f.x1);
  }
  pylon(G, x) {
    const h = 27; for (const s of [-1, 1]) for (const z of [-5, -2.6]) G.box(x + s * 2.2, -20, z, 0.6, h + 20.3, 0.6, COL.iron, { rot: s * 0.034 });
    for (let y = 0; y < h - 3; y += 5) for (const z of [-5, -2.6]) { const w = 3.7 - y * 0.07; G.box(x - w / 2, y, z, 0.26, Math.hypot(w, 5), 0.26, COL.iron, { rot: -Math.atan2(w, 5) }); G.box(x + w / 2, y, z, 0.26, Math.hypot(w, 5), 0.26, COL.iron, { rot: Math.atan2(w, 5) }); }
    for (const y of [15.6, 23.6]) G.box(x, y, -2.2, 1.1, 0.4, 6, COL.rust); G.box(x, h, -3.8, 5, 0.5, 3, COL.rust); G.box(x, h + 0.5, -3.8, 0.7, 0.9, 0.7, COL.warm, { em: 1.6 });
  }
  k_hull(G, f) {
    strip(G, f, { z0: -5, z1: 3.2, th: 0.6, col: COL.wood, lip: COL.lip, em: 0.3, step: 2 });
    const N = 30, W = (k) => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, k))), 0.55), sec = [];
    for (let i = 0; i <= N; i++) { const k = i / N, x = f.x0 - 3 + (f.x1 - f.x0 + 6) * k, w = W(k), d = surfY(f, x) - 0.5; sec.push([[x, d + 0.2, 3.0 + 0.02], [x + (0.5 - k) * 3, d - 5, 0.4 + 2.9 * w], [x + (0.5 - k) * 9, d - 11 - 4 * w, -1 + 2.6 * w], [x + (0.5 - k) * 14, -20, -1.4]]); }
    for (let i = 1; i <= N; i++) { const a = sec[i - 1], b = sec[i], hole = i > 17 && i < 21; for (let j = 0; j < 3; j++) { if (hole && j < 2) continue; G.quad(a[j], b[j], b[j + 1], a[j + 1], j === 0 ? COL.hull : COL.rust, 0, 0, [0, -0.2, 1]); } if (i % 2) G.box(a[0][0], a[1][1], 1.6, 0.4, a[0][1] - a[1][1], 1.2, COL.iron); }
    for (let i = 3; i < N - 2; i += 3) { if (i > 16 && i < 21) continue; const a = sec[i]; G.box(a[0][0], a[0][1] - 3.2, 3.05, 0.9, 0.9, 0.35, COL.warm, { em: i % 2 ? 1.1 : 0.05 }); }
    for (const [x, h] of [[562, 31], [614, 29]]) { G.box(x, 8, -3.4, 0.95, h - 8, 0.95, COL.wood, { taper: 0.5 }); G.box(x, 23.1, -1.8, 0.5, 0.4, 4.4, COL.wood); G.box(x, h - 5, -3.4, 0.35, 0.35, 15, COL.wood); }
    for (let i = 0; i < 6; i++) tube(G, [[562 + i * 0.2, 30.5, -3.4], [546 + i * 2.5, surfY(f, 546 + i * 2.5), -4.8]], 0.05, COL.iron, 0);
  }
  towers(G) {
    this.lampPos = [new THREE.Vector3(-18, 40.6, 0), new THREE.Vector3(L + 18, 40.6, 0)];
    for (const [i, x] of [[0, -18], [1, L + 18]]) {
      const m = new THREE.Matrix4().makeTranslation(x, 0, 0), N = 14, seg = 7, c2 = i ? COL.ochre : COL.teal;
      for (let j = 0; j < seg; j++) { const y0 = 5 + j * 4.3, y1 = y0 + 4.3, r = (y) => 7.2 - (y / 36) * 2.6; const g = new THREE.CylinderGeometry(r(y1), r(y0), 4.3, N, 1, true); g.translate(0, (y0 + y1) / 2, 0); G.geo(g, m, j % 2 ? c2 : COL.ivory); }
      const cyl = (a, b, h, y, col, em) => { const g = new THREE.CylinderGeometry(a, b, h, N); g.translate(0, y + h / 2, 0); G.geo(g, m, col, em); };
      cyl(7.4, 11, 30, -25, COL.rock); cyl(8.6, 6.2, 1.2, 34.8, COL.ivory); cyl(3.6, 3.8, 1.6, 36, COL.ivory); cyl(0.6, 4.6, 3.6, 43.4, c2); cyl(0.18, 0.18, 3, 47, COL.iron);
      for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.283; G.box(x + Math.cos(a) * 8.3, 36, Math.sin(a) * 8.3, 0.12, 1.3, 0.12, COL.iron); if (k % 4 === 0) G.box(x + Math.cos(a) * 3.4, 37.6, Math.sin(a) * 3.4, 0.22, 5.9, 0.22, COL.iron); }
      for (let k = 0; k < 7; k++) { const a = (i ? Math.PI : 0) + k * 0.9 - 2.7, y = 9 + k * 3.6, r = 7.25 - (y / 36) * 2.6; G.box(x + Math.cos(a) * r, y, Math.sin(a) * r, 0.5, 1.7, 1, COL.warm, { em: 0.7, ry: -a }); }
      G.box(x + (i ? -7 : 7), 12, 0, 1.2, 4, 2.6, COL.warm, { em: 0.9 });
      for (let k = 0; k < 16; k++) { const a = rand(0, 6.28), r = rand(9, 17); G.box(x + Math.cos(a) * r * (i ? 1 : 1), -20, Math.sin(a) * r - 5, rand(3, 7), rand(18, 25), rand(3, 7), COL.rock, { taper: rand(0.3, 0.7), rot: rand(-0.12, 0.12), ry: rand(0, 3) }); }
    }
    // camlar: ayrı, parlaklığı oynanan
    this.lamps = this.lampPos.map((p) => { const g = new THREE.CylinderGeometry(2.7, 2.7, 5.2, 12, 1); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uV: { value: 0 }, uWater: U.uWater }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }', fragmentShader: 'uniform float uV; varying vec3 vN,vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(mix(vec3(.02,.03,.035),vec3(1.,.72,.36)*(1.5+f*f*9.),uV),1.); }' })); m.position.copy(p); this.scene.add(m); return m; });
  }
  statues(G, scene) {
    const cap = limbGeo(6, 2), heads = []; lanternParts((g, c) => heads.push(g)); this.stLamp = [];
    const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), S0 = new THREE.Vector3(0, 0, 1);
    STATUES.forEach((s, si) => {
      const n = pose({ v: 40, vy: 0, air: false, slide: 0, dash: 0, spin: 0, ph: s.ph, dive: 0 }), k = s.k, col = si % 2 ? COL.stone2 : COL.stone;
      for (let i = 0; i < n; i++) {
        const j = i * 7, a = [s.x + seg[j] * k * s.dir, s.y + seg[j + 1] * k, s.z + seg[j + 2] * k], b = [s.x + seg[j + 3] * k * s.dir, s.y + seg[j + 4] * k, s.z + seg[j + 5] * k], r = seg[j + 6] * k * 1.12;
        Y.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); X.copy(Y).normalize().cross(S0).normalize(); Z.copy(X).cross(Y).normalize(); X.multiplyScalar(r * (i >= n - 4 && i < n - 1 ? 0.4 : 1)); Z.multiplyScalar(r * (i >= n - 4 && i < n - 1 ? 1.5 : 1));
        m.makeBasis(X, Y, Z); m.setPosition(a[0], a[1], a[2]); G.cur = G._c(s.x); G.geo(cap, m, col); 
      }
      const hx = s.x + headP.f * k * s.dir, hy = s.y + headP.u * k; m.compose(new THREE.Vector3(hx, hy, s.z), new THREE.Quaternion().setFromAxisAngle(S0, -headP.a * s.dir), new THREE.Vector3(k, k, k).multiplyScalar(1.15));
      for (const g of heads) G.geo(g, m, col); G.cur = null;
      const q = new THREE.CylinderGeometry(0.13, 0.13, 0.36, 8); q.translate(0, 0.27, 0); q.applyMatrix4(m);
      const u = { value: 0 }, me = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { uV: u, uWater: U.uWater, uClip: U.uClip }, vertexShader: 'varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform float uV,uWater,uClip; varying float vY; void main(){ if(uClip>.5&&vY<uWater) discard; gl_FragColor=vec4(mix(vec3(.015,.02,.024),vec3(1.,.74,.4)*5.,uV),1.); }' })); scene.add(me);
      const c = new THREE.Vector3(0, 0.27, 0).applyMatrix4(m); this.stLamp.push({ u, p: c, k });
    });
  }
  rocks(G) {
    for (let i = 0; i < 46; i++) {
      const x = rand(-300, L + 300), z = -rand(90, 330), w = rand(8, 26), h = rand(14, 46) * (rand() < 0.25 ? 1.7 : 1); G.cur = G._c(Math.floor(x / 250) * 250);
      G.box(x, -14, z, w, h, w * rand(0.6, 1), COL.rock, { taper: rand(0.35, 0.8), rot: rand(-0.07, 0.07), ry: rand(0, 3) }); G.box(x + w * 0.5, -14, z + 3, w * 0.7, h * rand(0.3, 0.7), w * 0.7, COL.dark, { taper: 0.6, ry: rand(0, 3) }); G.cur = null;
    }
  }
  title(G) {
    const sh = new THREE.ShapePath(); for (const c of GLYPHS.cmds) { if (c[0] === 'M') sh.moveTo(c[1], -c[2]); else if (c[0] === 'L') sh.lineTo(c[1], -c[2]); else if (c[0] === 'Q') sh.quadraticCurveTo(c[1], -c[2], c[3], -c[4]); else if (c[0] === 'C') sh.bezierCurveTo(c[1], -c[2], c[3], -c[4], c[5], -c[6]); }
    const g = new THREE.ExtrudeGeometry(sh.toShapes(true), { depth: 5, bevelEnabled: false, curveSegments: 5 }), k = 25 / GLYPHS.h; g.scale(k, k, 1);
    G.cur = G._c(60); G.geo(g, new THREE.Matrix4().makeTranslation(16, -2.6, -40), COL.ivory, 0.04); G.cur = null; this.titleW = GLYPHS.w * k;
  }
  sea(scene, refl, nrm) {
    this.reflM = new THREE.Matrix4(); const R = 66, A = 72, p = [], ix = [];
    for (let i = 0; i <= R; i++) { const r = 1.5 * (Math.pow(1.105, i) - 1) * 1.9 + i * 0.9; for (let j = 0; j < A; j++) { const a = (j / A) * 6.28318; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i < R) { const q = i * A + j, n = i * A + ((j + 1) % A); ix.push(q, n, q + A, n, n + A, q + A); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.seaM = new THREE.Mesh(g, seaMat(refl, this.reflM, nrm)); this.seaM.frustumCulled = false; this.seaM.renderOrder = 2; scene.add(this.seaM);
  }
  buoys(scene) {
    const G = new Geo(), z = 0, B = (r0, r1, h, y, c, em) => { const g = new THREE.CylinderGeometry(r0, r1, h, 10); g.translate(0, y + h / 2, 0); G.geo(g, null, C(c), em); };
    B(2.1, 1.7, 0.75, -0.15, '#e9dcc0'); B(1.5, 2.1, 0.35, 0.6, '#2f8f86'); B(0.75, 1.5, 0.22, 0.95, '#e9dcc0'); B(1.7, 1.0, 1.5, -1.6, '#24403f');
    const c = [...G.ch.values()], P = [], N = [], K = []; for (const q of c) { P.push(...q.p); N.push(...q.n); K.push(...q.c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(BUOYS.length * 4).map((_, i) => (i % 4 === 3 ? 0 : 1)), 4));
    this.buoyM = new THREE.InstancedMesh(g, rigMat(), BUOYS.length); this.buoyM.frustumCulled = false; scene.add(this.buoyM); this.buoyHit = BUOYS.map(() => 9); this.buoyOn = BUOYS.map(() => 1);
  }
  beams(scene) {
    const g = new THREE.CylinderGeometry(26, 1.6, 520, 20, 1, true); g.translate(0, 260, 0); g.rotateZ(-Math.PI / 2);
    this.beam = this.lampPos.map((p) => {
      const grp = new THREE.Group(); grp.position.copy(p); const u = { uV: { value: 0 }, uC: { value: C('#ffc98a') } };
      for (const r of [0, Math.PI]) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vK; varying vec3 vN,vV; void main(){ vK=position.x/520.; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }', fragmentShader: 'uniform float uV; uniform vec3 uC; varying float vK; varying vec3 vN,vV; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float a=f*pow(max(0.,1.-vK),1.7)*(.10+.5*exp(-vK*16.)); gl_FragColor=vec4(uC*a*uV,1.); }' })); m.rotation.y = r; m.frustumCulled = false; m.renderOrder = 5; grp.add(m); }
      scene.add(grp); return { grp, u };
    });
  }
  update(dt, t, cam) {
    this.seaM.position.set(cam.position.x, 0, cam.position.z);
    this.beam.forEach((b, i) => { b.grp.rotation.y = t * 0.55 * (i ? -1 : 1) + i; b.grp.visible = b.u.uV.value > 0.01; this.lamps[i].material.uniforms.uV.value = Math.min(1, b.u.uV.value); });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    BUOYS.forEach((x, i) => { this.buoyHit[i] += dt; const h = this.buoyHit[i], b = Math.sin(t * 1.4 + i * 1.7) * 0.18 - (h < 1.4 ? Math.sin(h * 14) * Math.exp(-h * 3.2) * 1.3 : 0); e.set(Math.sin(t * 1.1 + i) * 0.06, i, Math.cos(t * 0.9 + i * 2) * 0.06); m.compose(new THREE.Vector3(x, U.uWater.value + 0.1 + b, 0), q.setFromEuler(e), new THREE.Vector3(1, 1, 1).multiplyScalar(this.buoyOn[i] ? 1 : 0.0001)); this.buoyM.setMatrixAt(i, m); }); this.buoyM.instanceMatrix.needsUpdate = true;
  }
}
