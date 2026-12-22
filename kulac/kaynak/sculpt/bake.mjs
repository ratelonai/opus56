import { bake, sqrt, abs, min, max, exp, sin, cos, PI, hypot, clamp, mix, sstep, smin, smax, sph, ell, cone, fbm, noise } from './lib.mjs';
const gs = u => exp(-u * u);
const R = PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = hypot(...a); return a.map(v => v / l); };

/* ---------------- EL ---------------- y: avuç normali, +z: parmaklar, +x: başparmak */
function finger(base, yaw, curls, lens, rad) {
  const J = [base]; let a = 0; const dirs = [], palm = [];
  for (let i = 0; i < 3; i++) {
    a += curls[i] * R; const d = [sin(yaw * R) * cos(a), sin(a), cos(yaw * R) * cos(a)]; dirs.push(d);
    palm.push([-sin(yaw * R) * sin(a), cos(a), -cos(yaw * R) * sin(a)]);
    const p = J[i]; J.push([p[0] + d[0] * lens[i], p[1] + d[1] * lens[i], p[2] + d[2] * lens[i]]);
  }
  let c = [0, 0, 0]; J.forEach(p => { c[0] += p[0] / 4; c[1] += p[1] / 4; c[2] += p[2] / 4; });
  const br = Math.max(...J.map(p => hypot(...sub(p, c)))) + 1.6;
  const pads = [0, 1, 2].map(i => { const t = i == 2 ? .62 : .5, o = rad[i] * .34; return [0, 1, 2].map(k => mix(J[i][k], J[i + 1][k], t) + palm[i][k] * o); });
  const tip = J[3], td = dirs[2], tp = palm[2];
  const side = [td[1] * tp[2] - td[2] * tp[1], td[2] * tp[0] - td[0] * tp[2], td[0] * tp[1] - td[1] * tp[0]];
  const nc = [0, 1, 2].map(k => tip[k] - td[k] * .55 - tp[k] * rad[3] * .82);
  return (x, y, z) => {
    const b = sph(x, y, z, c[0], c[1], c[2], br); if (b > 2.5) return b;
    let d = 1e3;
    for (let i = 0; i < 3; i++) {
      const s = cone(x, y, z, J[i], J[i + 1], rad[i] * (i ? 1.02 : 1.0), rad[i + 1]);
      d = i ? smin(d, s, .22) : s;
      const pr = rad[i] * (i == 2 ? .8 : .74), p = pads[i];
      d = smin(d, sph(x, y, z, p[0], p[1], p[2], pr), .5);
    }
    // eklem kıvrımları
    for (let i = 1; i < 3; i++) {
      const q = [x - J[i][0], y - J[i][1], z - J[i][2]], n = nrm([dirs[i][0] + dirs[i - 1][0], dirs[i][1] + dirs[i - 1][1], dirs[i][2] + dirs[i - 1][2]]), m = nrm([palm[i][0] + palm[i - 1][0], palm[i][1] + palm[i - 1][1], palm[i][2] + palm[i - 1][2]]);
      const s = dot(q, n), h = dot(q, m), l = hypot(...q);
      if (l < rad[i] * 2.2) {
        const pal = sstep(.12, .6, h / rad[i]), dor = sstep(-.1, -.5, h);
        d += pal * (.13 * gs((s - .08 + h * .04) / .085) + .06 * gs((s + .2) / .08));
        d += dor * .022 * (cos(s * 17 + h) * gs(s / .4)) - dor * .05 * gs(s / .5);
      }
    }
    // tırnak
    const q = [x - nc[0], y - nc[1], z - nc[2]], u = dot(q, td), v = dot(q, side), w = dot(q, tp);
    const nail = sqrt((u / .82) ** 2 + (v / (rad[3] * .82)) ** 2 + ((w + v * v * -.35) / .16) ** 2) - 1;
    d = min(d + .05 * gs(nail * 2.4), nail * .15);
    return d;
  };
}
const crease = pts => { // yumuşak eğri: catmull -> parçalar
  const o = [], n = 7, g = i => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  o.push(pts.at(-1)); return o;
};
export const LINES = [ // hayat, akıl, kalp (x,z)
  crease([[3.5, 2.0], [2.2, 1.35], [1.05, .1], [.55, -1.6], [.9, -3.4], [1.5, -4.7]]),
  crease([[3.5, 1.75], [2.0, 1.1], [.2, .5], [-1.6, -.5], [-3.1, -1.9]]),
  crease([[1.7, 3.5], [1.2, 2.6], [-.2, 2.05], [-1.9, 1.75], [-3.6, 1.6]])];
const lineD = (x, z, L) => { let d = 1e3, t = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], h = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz), 0, 1), q = hypot(x - a[0] - ux * h, z - a[1] - uz * h); if (q < d) { d = q; t = (i + h) / (L.length - 1); } } return [d, t]; };

function hand({ F, thumb, arm, open }) {
  const [T0, T1, T2, T3] = thumb, tr = [1.5, 1.12, 1.0, .74];
  return (x, y, z) => {
    // avuç gövdesi: yuvarlatılmış kutu, bileğe doğru daralan
    const w = mix(2.7, 3.75, sstep(-5.5, 2.5, z)), qx = abs(x) - w + .95, qy = abs(y + 1.35 - .015 * x * x) - .55, qz = abs(z + .5) - 4.1;
    let d = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - .95;
    if (d > 9) { let m = d; for (const f of F) m = min(m, f(x, y, z)); m = min(m, cone(x, y, z, arm[0], arm[1], 2.4, 4.3)); if (m > 1.5) return m; }
    d = smin(d, ell(x, y, z, 2.7, -.85, -2.0, 1.75, 1.25, 2.9), 1.1);      // tenar
    d = smin(d, ell(x, y, z, -2.6, -1.0, -1.9, 1.35, 1.15, 3.1), 1.0);     // hipotenar
    for (const [a, b, r] of [[2.75, 3.1, .95], [.95, 3.45, 1.0], [-.95, 3.2, .95], [-2.75, 2.5, .88]]) d = smin(d, ell(x, y, z, a, -.95, b, r, r * .8, r * 1.1), .7);
    if (open) d = smax(d, -ell(x, y, z, -.05, 1.2, -.35, 3.9, 2.15, 3.8), 1.1); // damlanın yatağı
    // bilek + kol
    const ax = arm[0], bx = arm[1]; let ay = (y - ax[1]) * 1.22 + ax[1];
    let ar = cone(x, ay, z, ax, bx, 2.45, 4.3) / 1.1;
    d = smin(d, ar, 3.2);
    if (open) { // bilek içi kirişler
      for (const s of [-.45, .45]) d = smin(d, cone(x, y, z, [s, -.75, -4.8], [s * 1.6, -2.6, -11], .28, .35), .8);
      const pw = sstep(-2.2, -.9, y); d += pw * (.06 * gs((z + 5.35 + .05 * x * x) / .1) + .04 * gs((z + 5.95 + .04 * x * x) / .09));
    }
    // parmak dipleri
    let f = 1e3; for (const g of F) f = smin(f, g(x, y, z), .16);
    d = smin(d, f, .75);
    let t = cone(x, y, z, T0, T1, tr[0], tr[1]); t = smin(t, cone(x, y, z, T1, T2, tr[1] * .98, tr[2]), .35); t = smin(t, cone(x, y, z, T2, T3, tr[2], tr[3]), .3);
    d = smin(d, t, 1.0);
    if (open && y > -2.2 && y < 1 && abs(d) < .8) for (let i = 0; i < 3; i++) { const [q, u] = lineD(x, z, LINES[i]); if (q < .7) { const e = sstep(0, .1, u) * sstep(1, .85, u); d += e * (.14 * gs(q / .15) + .07 * gs(q / .34)); } }
    if (abs(d) < .6) d += fbm(x * .8, y * .8, z * .8, 3) * .045 - .02 * max(0, 1 - abs(noise(x * 1.7 + 5, y * 1.7, z * 1.7)) * 9);
    return d;
  };
}
const OPEN = hand({
  open: true, F: [
    finger([2.75, -.95, 3.3], 9, [27, 30, 20], [4.5, 2.9, 2.2], [.98, .87, .78, .6]),
    finger([.95, -1.0, 3.7], 2, [24, 33, 21], [5.0, 3.3, 2.4], [1.0, .9, .8, .62]),
    finger([-.95, -1.0, 3.4], -5, [29, 35, 22], [4.6, 3.1, 2.35], [.95, .86, .77, .6]),
    finger([-2.7, -.95, 2.6], -15, [35, 33, 21], [3.5, 2.2, 2.0], [.84, .74, .66, .52])],
  thumb: [[2.7, -1.25, -3.2], [5.0, -.35, -.5], [6.7, 1.7, 1.5], [7.0, 3.9, 2.7]], arm: [[0, -1.7, -5.2], [.4, -11.5, -27]]
});
const POINT = hand({
  open: false, F: [
    finger([2.75, -.95, 3.3], 2, [7, 11, 7], [4.8, 3.1, 2.3], [.98, .87, .78, .6]),
    finger([.95, -1.0, 3.7], 1, [58, 78, 48], [5.0, 3.3, 2.4], [1.0, .9, .8, .62]),
    finger([-.95, -1.0, 3.4], -2, [70, 82, 50], [4.6, 3.1, 2.35], [.95, .86, .77, .6]),
    finger([-2.7, -.95, 2.6], -6, [78, 80, 48], [3.5, 2.2, 2.0], [.84, .74, .66, .52])],
  thumb: [[2.6, -1.2, -3.2], [4.3, .3, -.6], [3.9, 1.9, 1.9], [2.3, 2.6, 3.9]], arm: [[0, -1.7, -5.2], [.4, -5, -28]]
});

/* ---------------- BAŞ ---------------- (Urfa Adamı'nın akrabası: ağzı yok) */
export const crackH = (x, y, z) => { // tek büyük kırık: alından sol göze ve yanağa, birkaç ince kol
  const m = sstep(.0, .35, noise(x * .1 + 2.2, y * .09 + 1.1, z * .1 + 5) + .12), c = abs(noise(x * .13 + 1.7, y * .09 + 4.2, z * .13) + .22 * noise(x * .5, y * .5, z * .5) + .09 * noise(x * 1.5, y * 1.5, z * 1.5)); return m * gs(c / .02); };
const crackT = (x, y, z) => gs((abs(noise(x * .09 + 8, y * .07, z * .09) + .2 * noise(x * .33, y * .33, z * .33) + .07 * noise(x, y, z))) / .018);
function head(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, 0, 3.2, -1.2, 7.3, 9.3, 9.2);
  d = smin(d, ell(x, y, z, 0, -4.4, 1.0, 5.7, 8.2, 7.2), 3);
  d = smax(d, z - 7.7 + .045 * x * x + .006 * (y + 2) ** 2, 2.2);                 // düz yüz
  d = smin(d, cone(x, y, z, [0.6, 2.7, 7.3], [5.3, 2.35, 5.0], 1.15, .95), 1.3);   // kaş
  d = smax(d, -ell(x, y, z, 2.95, -.1, 8.0, 2.25, 1.55, 2.5), .7);                 // göz çukuru
  d = smin(d, ell(x, y, z, 4.3, -3.1, 4.9, 1.9, 1.5, 1.9), 1.8);                   // elmacık
  d = smin(d, cone(x, y, z, [0, 2.4, 7.2], [0, -3.4, 9.6], .75, 1.25), .9);        // burun
  d = smin(d, ell(x, y, z, .95, -3.6, 8.6, .85, .7, 1.1), .5);
  d = smax(d, -ell(x, y, z, .62, -4.75, 9.2, .38, .45, .6), .25);
  d = smin(d, ell(x, y, z, 0, -10.6, 5.2, 2.7, 1.7, 2.0), 2.2);                    // çene
  d = smin(d, ell(x, y, z, 0, -7.2, 6.4, 2.6, 1.8, 1.0), 1.8);                     // ağzın olması gereken pürüzsüz yer
  // kulak
  const ex = x - 7.0, ey = y + .6, ez = z + 1.6, er = hypot(ey * .72, ez * 1.05 + ey * .12);
  d = smin(d, hypot(er - 1.75, ex - .25 + ez * .3) - .52, .5); d = smin(d, ell(x, y, z, 6.8, -1.0, -.9, .6, 1.0, .8), .5);
  // göz kapağı kenarı
  const lid = hypot(hypot((x - 2.95) / 2.0, (y + .1) / 1.2) - 1, 0) * 1.4; d -= .22 * gs((lid) / .28) * sstep(3.5, 5.5, z);
  d = smin(d, cone(x, y, z, [0, -8, -2.4], [0, -21, -4], 5.0, 6.4), 2.0);          // boyun
  if (abs(d) < 1) {
    d += fbm(X * .5, y * .5, z * .5, 4) * .22;
    d += .3 * sstep(.5, .8, noise(X * .5 + 3, y * .5, z * .5 + 9)) ;            // kopmuş yongalar
    d += .24 * crackH(X, y, z);
  }
  return d;
}
function torso(X, y, z) {
  const x = abs(X);
  let d = cone(x, y, z, [0, -14, -3.2], [0, -22, -4], 5.6, 7);
  d = smin(d, cone(x, y, z, [5, -24, -4.5], [18.5, -27.5, -5], 5.2, 5.6), 4);
  d = smin(d, ell(x, y, z, 0, -40, -4.5, 17.5, 21, 9.5), 5);
  d = smin(d, cone(x, y, z, [19, -28, -5], [22.5, -51, 3], 5.0, 4.0), 2.5);
  if (abs(d) < 2.5) {
    for (const o of [0, 2.1]) { const v = cone(x, y, 0, [9.5, -18.6 - o, 0], [0, -28.5 - o, 0], 0, 0); d -= .75 * gs(v / .55) * sstep(-3, 1, z); } // V yaka
    d += fbm(X * .3, y * .3, z * .3, 4) * .45 + .4 * crackT(X, y, z);
  }
  return d;
}

/* ---------------- BALİNA ---------------- +z baş, uzunluk ~30 */
function whale(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, 0, 0, 3, 3.1, 3.0, 9.5);
  d = smin(d, ell(x, y, z, 0, .15, 9.5, 2.2, 1.75, 5.2), 2.5);
  d = smin(d, ell(x, y, z, 0, -1.5, 8.2, 2.35, 1.6, 5.6), 1.4);                  // alt çene
  d = smin(d, cone(x, y, z, [0, .1, -3], [0, .5, -14.5], 2.3, .55), 2.5);
  d = smin(d, ell(x, y, z, 0, 2.6, -4.4, .32, 1.0, 1.7), .9);                      // sırt yüzgeci
  { const u = clamp(x / 6, 0, 1), cz = -15.2 - 2.1 * u * u - .4 * u, hw = mix(1.5, .35, u ** 1.2); d = smin(d, max(ell(x, y, z, 0, .55 + .5 * u * u, cz, 6.1, .34, 9) , abs(z - cz) - hw + .2) , .7); } // kuyruk
  { const a = [2.4, -1.3, 4.2], px = x - a[0], py = y - a[1], pz = z - a[2], pj = px * .72 - py * .42 - pz * .55, t0 = clamp(pj / 9, 0, 1), t = clamp((pj - .61 * t0 * t0) / 9, 0, 1); const cx = .72 * 9 * t, cy = -.42 * 9 * t - .4 * t * t, c2 = -.55 * 9 * t - .8 * t * t; const w = mix(1.15, .5, t ** 1.4); d = smin(d, (hypot((px - cx) * .8, (py - cy) * 2.1, (pz - c2) * .9) - w) * .42, .7); }
  d = smin(d, sph(x, y, z, 2.15, -.35, 8.0, .42), .35);                             // göz tümseği
  const g = sstep(-.5, -1.6, y) * sstep(-2, 2, z) * sstep(14.5, 12, z); d += g * .09 * (cos(Math.atan2(x, -y) * 26) * .5 + .5) * 1.6;
  d += .12 * gs((y + .55 - .02 * (z - 8) ** 2 * .3) / .1) * sstep(7.5, 9, z);  // ağız çizgisi
  if (abs(d) < .5) { d += fbm(X * 1.1, y * 1.1, z * .8, 3) * .07; d -= .16 * sstep(.55, .9, noise(X * 1.6, y * 1.6, z * 1.6)) * sstep(8, 12, z); }
  return d;
}

/* ---------------- DALGIÇ ---------------- -y yönüne değil, +z başa doğru uzanır; sağ kol (−x) önde fener tutar */
function diver(x, y, z) {
  let d = ell(x, y, z, 0, 0, .62, .145, .10, .20);                                   // göğüs
  d = smin(d, ell(x, y, z, 0, .0, .36, .115, .085, .17), .1);
  d = smin(d, ell(x, y, z, 0, .015, .17, .118, .088, .13), .1);                       // kalça
  d = smin(d, cone(x, y, z, [0, .01, .78], [0, .035, .9], .05, .048), .06);
  d = smin(d, ell(x, y, z, 0, .05, 1.01, .075, .095, .1), .03);                     // baş (hafif yukarı bakar)
  d = smin(d, sph(x, y, z, 0, .085, .97, .085), .03);
  d = smin(d, cone(x, y, z, [-.14, .0, .74], [-.2, -.05, .99], .048, .038), .05);   // ön kol
  d = smin(d, cone(x, y, z, [-.2, -.05, .99], [-.14, -.09, 1.25], .038, .026), .02);
  d = smin(d, ell(x, y, z, -.135, -.095, 1.3, .03, .035, .05), .02);
  d = smin(d, cone(x, y, z, [.14, .0, .73], [.215, .03, .48], .048, .037), .05);    // arka kol
  d = smin(d, cone(x, y, z, [.215, .03, .48], [.2, .0, .24], .037, .026), .02);
  d = smin(d, ell(x, y, z, .195, -.01, .18, .02, .035, .055), .02);
  for (const s of [-1, 1]) {
    d = smin(d, cone(x, y, z, [s * .07, .01, .12], [s * .075, .0, -.33], .078, .052), .05);
    d = smin(d, cone(x, y, z, [s * .075, .0, -.33], [s * .065, .015, -.74], .052, .03), .02);
    d = smin(d, ell(x, y, z, s * .068, -.012, -.86, .036, .02, .12), .03);
  }
  const cl = sstep(-.12, -.02, z) * sstep(.36, .3, z); d -= .012 * cl;             // kısa pantolon
  return d;
}

/* ---------------- KIRIK HEYKEL ELİ/SÜTUN ---------------- */
const TPILLAR = (x, y, z) => { // T biçimli dikilitaş, yanında kabartma kollar
  const q = abs(x), bx = (cx, cy, a, b, c, r) => { const u = q - a + r, v = abs(y - cy) - b + r, w = abs(z - cx) - c + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; };
  let d = bx(0, 0, .42, 4.0, 1.25, .16); d = smin(d, bx(.0, 4.5, .55, .95, 2.3, .2), .2);
  // kollar: yan yüzde dirsek, önde eller
  const s = q - .42; const A = min(hypot(...sub2(z, y, -.3, 2.6, .35, -.2)), hypot(...sub2(z, y, .35, -.2, 1.2, -1.0))); if (abs(s) < .6) d -= .11 * sstep(.3, .16, A);
  const fz = z - 1.25; if (abs(fz) < .5) for (let i = 0; i < 5; i++) { const e = hypot(...sub2(q, y, .34, -1.0 - i * .13, .08, -1.12 - i * .13)); d -= .08 * sstep(.09, .03, e); }
  if (abs(d) < .5) d += fbm(x * 1.1, y * 1.1, z * 1.1, 4) * .13 + .1 * sstep(.45, .8, noise(x * 1.9, y * 1.9 + 3, z * 1.9));
  return d;
};
function sub2(px, py, ax, ay, bx, by) { const ux = bx - ax, uy = by - ay, h = clamp(((px - ax) * ux + (py - ay) * uy) / (ux * ux + uy * uy), 0, 1); return [px - ax - ux * h, py - ay - uy * h]; }

const creaseAttr = (x, y, z) => 0;
const jobs = {
  el: () => bake('el', OPEN, [-6, -14, -28], [9.2, 9.5, 14], .115, { target: 70000, err: .001, aoScale: 1, extra: (x, y, z) => { if (y > .8 || y < -2.4) return 0; let m = 0; for (const L of LINES) m = max(m, gs(lineD(x, z, L)[0] / .1)); return m; } }),
  parmak: () => bake('parmak', POINT, [-6, -10, -28], [8, 8.5, 16.5], .125, { target: 34000, err: .0015 }),
  bas: () => bake('bas', head, [-9, -20, -12], [9, 14, 12], .135, { target: 60000, err: .0012, aoScale: 1.2, extra: crackH }),
  govde: () => bake('govde', torso, [-29, -60, -17], [29, -12, 10], .4, { target: 26000, err: .003, aoScale: 2.5, extra: crackT }),
  balina: () => bake('balina', whale, [-11, -8, -20], [11, 5, 16], .13, { target: 26000, err: .002, aoScale: .5 }),
  dalgic: () => bake('dalgic', diver, [-.32, -.22, -1.05], [.32, .24, 1.42], .0125, { target: 9000, err: .002, aoScale: .05 }),
  tas: () => bake('tas', TPILLAR, [-1, -4.4, -2.7], [1, 5.8, 2.7], .06, { target: 14000, err: .003, aoScale: .25 })
};
const w = process.argv.slice(2); for (const k of w.length ? w : Object.keys(jobs)) await jobs[k]();
