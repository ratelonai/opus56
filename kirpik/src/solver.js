/* ------------------------------------------------------------------
   Sahne geometrisi ve çözücü.

   Kural: bir kâğıdın düzlemi hem kendi noktasından hem de öteki iki lambadan
   geçerse, o iki lamba kâğıdı tam kenarından görür ve gölgesi kaybolur.
   Kâğıt yalnızca kendi lambası için gölge düşürür. Işın boyunca derinliği
   serbest kalır; dördüncü lambanın sözü bu serbestlikten çıkar.
   ------------------------------------------------------------------ */
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};

const PIC = { w: 4.8, h: 3.0, c: [1.0, 1.98, 0] };       // duvardaki resim (metre)
const GRID = { w: 320, h: 200 };
const CELL = PIC.w / GRID.w;
const F0 = 0.42, F1 = 0.62;                             // kâğıtların lamba-duvar arasındaki yeri

const HOME = (() => {
  const az = 55 * Math.PI / 180, el = 4 * Math.PI / 180, dist = 7, s = 1.05;
  const d = [-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], c = V.add(PIC.c, V.mul(d, dist));
  const u = V.norm(V.cross([0, 1, 0], d)), v = V.cross(d, u);
  return [V.add(c, V.mul(u, -s)), V.add(c, V.mul(v, s)), V.add(c, V.mul(u, s)), V.add(c, V.mul(v, -s * 0.86))];  // kırmızı, yeşil, mavi, beyaz
})();
const LAMP_RGB = [[0.94, 0.055, 0.045], [0.035, 0.855, 0.115], [0.025, 0.09, 0.84], [1.0, 0.86, 0.66]];

/* u,v (hücre) -> duvar noktası */
const wallX = gx => PIC.c[0] - PIC.w / 2 + gx * CELL, wallY = gy => PIC.c[1] + PIC.h / 2 - gy * CELL;

/* Kâğıdın dördüncü lamba altındaki gölgesi. c: 8 sayı, duvardaki dört köşe. */
function projectD(ch, c, f, out) {
  const L = HOME[ch], P = HOME[(ch + 1) % 3], Q = HOME[(ch + 2) % 3], D = HOME[3];
  const wx = (c[0] + c[2] + c[4] + c[6]) / 4, wy = (c[1] + c[3] + c[5] + c[7]) / 4;
  const rx = (wx - L[0]) * f, ry = (wy - L[1]) * f, rz = -L[2] * f, px = L[0] + rx, py = L[1] + ry, pz = L[2] + rz;
  const ax = P[0] - px, ay = P[1] - py, az = P[2] - pz, bx = Q[0] - px, by = Q[1] - py, bz = Q[2] - pz;
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, k = rx * nx + ry * ny + rz * nz;
  for (let i = 0; i < 4; i++) {
    const dx = c[i * 2] - L[0], dy = c[i * 2 + 1] - L[1], dz = -L[2], t = k / (dx * nx + dy * ny + dz * nz);
    const qx = L[0] + dx * t, qy = L[1] + dy * t, qz = L[2] + dz * t, s = D[2] / (D[2] - qz);
    out[i * 2] = D[0] + (qx - D[0]) * s; out[i * 2 + 1] = D[1] + (qy - D[1]) * s;
  }
}

/* Üç kalıptan kâğıt listesi. Her kâğıt: 8 köşe sayısı + kanal + boy */
function cutPapers(plates, solids, seed = 1) {
  const R = rng(seed), { w: gw, h: gh } = GRID, tiles = [];
  const jx = new Float32Array((gw + 1) * (gh + 1)), jy = new Float32Array((gw + 1) * (gh + 1));
  for (let i = 0; i < jx.length; i++) { jx[i] = (R() - 0.5) * 0.5; jy[i] = (R() - 0.5) * 0.5; }
  const corner = (x, y) => { const e = x <= 0 || y <= 0 || x >= gw || y >= gh, i = Math.min(gh, Math.max(0, y)) * (gw + 1) + Math.min(gw, Math.max(0, x)); return e ? [x, y] : [x + jx[i], y + jy[i]]; };
  const place = (ch, pts, size) => { const c = new Float64Array(8); pts.forEach(([x, y], i) => { c[i * 2] = wallX(x); c[i * 2 + 1] = wallY(y); }); return { ch, c, size, extra: false }; };
  plates.forEach((cov, ch) => {
    const at = (x, y) => cov[y * gw + x];
    const tile = (x, y, s, cv) => {
      let x0 = x, y0 = y, x1 = x + s, y1 = y + s;
      if (cv > 0.93) { const e = 0.08; x0 -= e; y0 -= e; x1 += e; y1 += e; }
      else {
        // Ton, kâğıdın boyundan gelir. Kenarda koyu tarafa yaslanır (keskin çizgi), düz tonda rastgele bir köşeye (ağ deseni oluşmaz).
        const X = v => Math.min(gw - 1, Math.max(0, v)), Y = v => Math.min(gh - 1, Math.max(0, v)), gx = at(X(x + s), y) - at(X(x - 1), y), gy = at(x, Y(y + s)) - at(x, Y(y - 1)), edge = Math.hypot(gx, gy) > 0.3;
        const alongX = edge ? Math.abs(gx) > Math.abs(gy) : R() < 0.5, end = edge ? (alongX ? gx : gy) > 0 : R() < 0.5, thin = edge || cv > 0.45 ? 1 : Math.min(1, Math.sqrt(cv) * 1.45), len = cv / thin, off = R() * (1 - thin);
        if (alongX) { if (end) x0 = x1 - s * len; else x1 = x0 + s * len; y0 += off * s; y1 = y0 + thin * s; } else { if (end) y0 = y1 - s * len; else y1 = y0 + s * len; x0 += off * s; x1 = x0 + thin * s; }
      }
      // köşeleri komşularla ortak kaydırma alanından geçir: kâğıtlar yamuk ama aralıksız
      const J = (a, b) => { const u = Math.min(s, Math.max(0, a - x)) / s, v = Math.min(s, Math.max(0, b - y)) / s, c = [corner(x, y), corner(x + s, y), corner(x, y + s), corner(x + s, y + s)], o = [[x, y], [x + s, y], [x, y + s], [x + s, y + s]], w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; let dx = 0, dy = 0; for (let i = 0; i < 4; i++) { dx += w[i] * (c[i][0] - o[i][0]); dy += w[i] * (c[i][1] - o[i][1]); } return [a + dx, b + dy]; };
      const pts = [J(x0, y0), J(x1, y0), J(x1, y1), J(x0, y1)];
      tiles.push(place(ch, pts, s));
    };
    const visit = (x, y, s) => {
      if (x >= gw || y >= gh) return;
      let lo = 1, hi = 0, sum = 0, n = 0; const x1 = Math.min(gw, x + s), y1 = Math.min(gh, y + s);
      for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) { const v = at(i, j); if (v < lo) lo = v; if (v > hi) hi = v; sum += v; n++; }
      if (hi < 0.03) return;
      const whole = x + s <= gw && y + s <= gh;
      if (s === 1 || (whole && lo > 0.93)) { tile(x, y, s, sum / n); return; }
      const h = s / 2; visit(x, y, h); visit(x + h, y, h); visit(x, y + h, h); visit(x + h, y + h, h);
    };
    for (let y = 0; y < gh; y += 8) for (let x = 0; x < gw; x += 8) visit(x, y, 8);

    // Dolu bölgelerde düzensiz, iri kırpıklar: resmi değiştirmez, yığını kâğıda benzetir
    let area = 0; const want = solids[ch].reduce((a, d) => a + (d > 0 ? 1 : 0), 0) * 0.55;
    for (let t = 0; t < 20000 && area < want; t++) { const p = randomScrap(ch, solids[ch], R, 2.2, 10.5); if (p) { tiles.push(p); area += p.area; } }
  });
  tiles.forEach((t, i) => { t.key = 't' + i; });
  return tiles;
}

/* Kalıbın dolu bölgeleri: buraya eklenen fazladan kâğıt resmi değiştirmez. */
function solidDistance(cov) {
  const bin = new Uint8Array(cov.length); for (let i = 0; i < bin.length; i++) bin[i] = cov[i] > 0.93 ? 1 : 0;
  const d = edt(bin, GRID.w, GRID.h, 0); for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]); return d;
}
function randomScrap(ch, dt, R, rMin, rMax) {
  const { w: gw, h: gh } = GRID, x = R() * gw, y = R() * gh, r0 = Math.min(dt[(y | 0) * gw + (x | 0)] - 0.8, x, y, gw - x, gh - y);
  if (r0 < rMin) return null;
  const r = Math.min(r0, rMin + (rMax - rMin) * R() * R()), a0 = R() * 6.283, el = 0.45 + R() * 0.5, c = new Float64Array(8);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + (R() - 0.5) * 0.75, q = r * (0.72 + R() * 0.28), X = Math.cos(a) * q, Y = Math.sin(a) * q * el; c[k * 2] = wallX(x + X * Math.cos(a0) - Y * Math.sin(a0)); c[k * 2 + 1] = wallY(y + X * Math.sin(a0) + Y * Math.cos(a0)); }
  return { ch, c, size: r * 1.4, extra: true, area: r * r * el * 1.5 };
}

/* Söz duvarın neresine, hangi boyda sığar? Kâğıtların dördüncü lamba altında
   ulaşabildiği yerlerin yoğunluk haritasını çıkar, en iri okunur yerleşimi seç. */
function planMessage(tiles, solids, text) {
  const R = rng(21), cs = 0.1, x0 = -2.6, y0 = 1.2, w = 78, h = 42, map = new Float32Array(w * h), q = new Float64Array(8), K = 8;
  const drop = (t, k) => { for (let i = 0; i < K; i++) { projectD(t.ch, t.c, F0 + (F1 - F0) * (i + R()) / K, q); const X = Math.floor(((q[0] + q[4]) / 2 - x0) / cs), Y = Math.floor(((q[1] + q[5]) / 2 - y0) / cs); if (X >= 0 && Y >= 0 && X < w && Y < h) { let A = 0; for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; A += q[a * 2] * q[b * 2 + 1] - q[b * 2] * q[a * 2 + 1]; } map[Y * w + X] += Math.abs(A) / 2 / (cs * cs) / K * k; } } };
  for (const t of tiles) drop(t, 1);
  for (let i = 0; i < 9000; i++) { const t = randomScrap(i % 3, solids[i % 3], R, 1.7, 7.5); if (t) drop(t, 2.4); }
  // integral görüntü: "yeterince örtülebilir" hücre oranı
  const I = new Float32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) I[(y + 1) * (w + 1) + x + 1] = Math.min(1, map[y * w + x] / 1.6) + I[y * (w + 1) + x + 1] + I[(y + 1) * (w + 1) + x] - I[y * (w + 1) + x];
  let best = null;
  for (const l of textLayouts(text)) for (let cap = 0.92; cap >= 0.16; cap *= 0.94) {
    const W = l.w * cap + 0.42, H = l.h * cap + 0.42; if (W > MSG.w - 0.2 || H > MSG.h - 0.2) continue;
    const cw = Math.ceil(W / cs), ch = Math.ceil(H / cs);
    for (let y = 0; y + ch <= 34; y++) for (let x = 12; x + cw <= 57; x++) {
      const m = (I[(y + ch) * (w + 1) + x + cw] - I[y * (w + 1) + x + cw] - I[(y + ch) * (w + 1) + x] + I[y * (w + 1) + x]) / (cw * ch);
      const s = Math.pow(m, 3) * Math.pow(cap, 1.4) * Math.exp(-0.5 * Math.max(0, y0 + (y + ch / 2) * cs - 2.5) - 0.12 * Math.abs(x0 + (x + cw / 2) * cs - 1.0));
      if (!best || s > best.s) best = { s, m, layout: l, cap, c: [x0 + (x + cw / 2) * cs, y0 + (y + ch / 2) * cs], w: W, h: H };
    }
  }
  best.field = messageField(best.layout, best.cap); return best;
}

/* Her kâğıt için sözü bozmayan ve karanlığı en çok dolduran derinliği seç; sonra boş
   kalan yerleri, resimde zaten kapalı olan bölgelere saklanan ek kâğıtlarla kapat. */
function solveDepths(tiles, solids, plan, seed = 7, maxFill = 8000) {
  const R = rng(seed), K = tiles.length > 60000 ? 11 : 26, { gw, gh } = MSG, ox = plan.c[0] - MSG.w / 2, oy = plan.c[1] + MSG.h / 2, sc = gw / MSG.w, f = plan.field.f;
  const cs = 0.04, cw = Math.ceil(MSG.w / cs), chh = Math.ceil(MSG.h / cs), cov = new Float32Array(cw * chh), q = new Float64Array(8);
  // sözün çevresi: yırtık kenarlı bir karanlık
  const need = new Float32Array(cw * chh);
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) { const X = Math.abs((x + 0.5) * cs - MSG.w / 2) - plan.w / 2 - 0.1, Y = Math.abs((y + 0.5) * cs - MSG.h / 2) - plan.h / 2 - 0.1, d = Math.hypot(Math.max(X, 0), Math.max(Y, 0)); need[y * cw + x] = Math.max(0, 1 - d / 0.45); }
  const sd = (x, y) => { const X = Math.floor((x - ox) * sc), Y = Math.floor((oy - y) * sc); return X < 0 || Y < 0 || X >= gw || Y >= gh ? 9 : f[Y * gw + X]; };
  const clear = () => { let m = 9; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, ax = q[i * 2], ay = q[i * 2 + 1], bx = q[j * 2], by = q[j * 2 + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.03)); for (let k = 0; k < n; k++) m = Math.min(m, sd(ax + (bx - ax) * k / n, ay + (by - ay) * k / n)); } return Math.min(m, sd((q[0] + q[4]) / 2, (q[1] + q[5]) / 2)); };
  // gölgenin karanlığa katkısı; add=true ise işle
  const stamp = add => {
    let A = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; A += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; x0 = Math.min(x0, q[i * 2]); x1 = Math.max(x1, q[i * 2]); y0 = Math.min(y0, q[i * 2 + 1]); y1 = Math.max(y1, q[i * 2 + 1]); }
    const X0 = Math.floor((x0 - ox) / cs), X1 = Math.floor((x1 - ox) / cs), Y0 = Math.floor((oy - y1) / cs), Y1 = Math.floor((oy - y0) / cs), k = Math.abs(A) / 2 / (cs * cs) / ((X1 - X0 + 1) * (Y1 - Y0 + 1)); let g = 0, n = 0;
    for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) { n++; if (Y < 0 || X < 0 || Y >= chh || X >= cw) continue; const i = Y * cw + X; if (add) cov[i] += k; else g += need[i] * Math.exp(-1.7 * cov[i]); }
    return add ? 0 : g / n;
  };
  const choose = t => { let bs = -1, bf = -1; t.wm = -9; const off = R(); for (let k = 0; k < K; k++) { const fr = F0 + (F1 - F0) * (k + off) / K; projectD(t.ch, t.c, fr, q); const m = clear(); if (m > t.wm) { t.wm = m; t.wf = fr; } if (m < 0.004) continue; const s = stamp(false) + R() * 0.03; if (s > bs) { bs = s; bf = fr; } } t.gain = bs; return bf; };
  const order = tiles.map((t, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  order.sort((a, b) => (tiles[b].size > 3) - (tiles[a].size > 3));
  const out = []; let bad = 0, fill = 0, kid = 0; const queue = order.map(i => tiles[i]);
  for (let qi = 0; qi < queue.length; qi++) {
    const t = queue[qi]; let bf = choose(t);
    if (bf < 0) {
      if (t.extra) continue;
      if (t.size > 1) { // iri kâğıdı dörde böl
        const c = t.c, M = (a, b) => [(c[a * 2] + c[b * 2]) / 2, (c[a * 2 + 1] + c[b * 2 + 1]) / 2], p = i => [c[i * 2], c[i * 2 + 1]], o = [(c[0] + c[2] + c[4] + c[6]) / 4, (c[1] + c[3] + c[5] + c[7]) / 4];
        for (const s of [[p(0), M(0, 1), o, M(3, 0)], [M(0, 1), p(1), M(1, 2), o], [o, M(1, 2), p(2), M(2, 3)], [M(3, 0), o, M(2, 3), p(3)]]) queue.push({ ch: t.ch, c: Float64Array.from(s.flat()), size: t.size / 2, extra: false, key: t.key + '.' + (kid++ % 4) });
        continue;
      }
      bad++; bf = t.wf;
    }
    projectD(t.ch, t.c, bf, q); stamp(true); t.f = bf; out.push(t);
  }
  for (let i = 0; i < 90000 && fill < maxFill; i++) {
    const t = randomScrap(i % 3, solids[i % 3], R, 1.1, i < 20000 ? 8 : 3.6); if (!t) continue;
    t.key = 'e' + i; const bf = choose(t); if (bf < 0 || t.gain < (i < 30000 ? 0.2 : 0.07)) continue;
    projectD(t.ch, t.c, bf, q); stamp(true); t.f = bf; out.push(t); fill++;
  }
  return { papers: out, bad, fill, plan };
}

/* GPU dizisi: 12 sayı / kâğıt */
const STRIDE = 12;
function packPapers(papers, old) {
  const a = new Float32Array(papers.length * STRIDE), last = new Map();
  const before = k => { for (let q = k; ;) { if (old.has(q)) return old.get(q); const i = q.lastIndexOf('.'); if (i < 0) return undefined; q = q.slice(0, i); } };
  const hash = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  papers.forEach((p, k) => { const o = k * STRIDE; for (let i = 0; i < 8; i++) a[o + i] = p.c[i]; a[o + 8] = p.ch; a[o + 9] = p.f; a[o + 10] = (old && before(p.key)) ?? p.f; a[o + 11] = hash(p.key); last.set(p.key, p.f); });
  return { data: a, count: papers.length, last };
}

/* İşçi iş parçacığı: resim ya da söz değişince yeniden çözer. */
function workerMain() {
  let plates, solids, tiles, last;
  self.onmessage = e => {
    try {
      const m = e.data, t0 = performance.now(); let old = last;
      if (m.image !== undefined || !plates) { plates = m.image ? photoPlates(m.image, GRID.w, GRID.h, LAMP_RGB) : builtinPlates(GRID.w, GRID.h); solids = plates.map(solidDistance); tiles = cutPapers(plates, solids); old = null; }
      const plan = planMessage(tiles, solids, m.text), S = solveDepths(tiles.map(t => ({ ...t })), solids, plan), pk = packPapers(S.papers, old); last = pk.last;
      self.postMessage({ id: m.id, data: pk.data, count: pk.count, fresh: !old, plates, msg: { c: plan.c, lit: plan.field.lit, cap: plan.cap, w: plan.w, h: plan.h }, bad: S.bad, ms: performance.now() - t0 }, [pk.data.buffer]);
    } catch (err) { self.postMessage({ id: e.data.id, error: String(err && err.stack || err) }); }
  };
}
