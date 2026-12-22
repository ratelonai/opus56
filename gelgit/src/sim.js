// Deterministik çekirdek. Three.js'ten habersiz; hem tarayıcıda hem sınama botunda aynen çalışır.
export const DT = 1 / 120;

// Durum vektörü alanları. Her tik bütünüyle saklanır: eski hâller böylece birebir aynıdır.
export const X = 0, Y = 1, VX = 2, VY = 3, SURF = 4, COY = 5, JBUF = 6, JUMPS = 7,
  DASH = 8, DREADY = 9, SLIDE = 10, FACE = 11, PH = 12, SPIN = 13, DIVE = 14, HOLD = 15, SLOPE = 16, DCD = 17;
export const NF = 18;

export const P = {
  run: 40, acc: 95, turn: 190, brake: 60, over: 9,
  G: 105, Ghold: 80, Gcut: 170,
  J: 31, J2: 28, dive: 64,
  dash: 62, dashT: 0.15, dashOut: 47, max: 72,
  bounce: 41, skipMin: 33,
};

export function newState(x, y, face) {
  const s = new Float64Array(NF);
  s[X] = x; s[Y] = y; s[FACE] = face; s[SURF] = -1; s[DREADY] = 1;
  return s;
}

// Yüzey: x0..x1 arasında örneklenmiş yükseklik eğrisi (ince, alttan geçilebilir).
export function makeSurf(x0, x1, fn, kind, extra) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.5) + 1);
  const h = new Float32Array(n), st = (x1 - x0) / (n - 1);
  for (let i = 0; i < n; i++) h[i] = fn(x0 + i * st);
  return Object.assign({ x0, x1, n, st, h, kind }, extra);
}
export function surfY(f, x) {
  const u = (x - f.x0) / f.st;
  if (u <= 0) return f.h[0];
  if (u >= f.n - 1) return f.h[f.n - 1];
  const i = u | 0, k = u - i;
  return f.h[i] * (1 - k) + f.h[i + 1] * k;
}
export function surfSlope(f, x) {
  const a = Math.max(f.x0, x - 0.4), b = Math.min(f.x1, x + 0.4);
  return b - a < 0.05 ? 0 : (surfY(f, b) - surfY(f, a)) / (b - a);
}

const CELL = 10;
export function makeWorld(surfs, buoys, L, water) {
  const cells = [];
  surfs.forEach((f, i) => {
    f.id = i;
    for (let c = Math.floor((f.x0 - 1) / CELL); c <= Math.floor((f.x1 + 1) / CELL); c++) (cells[c + 10] ||= []).push(f);
  });
  return { surfs, buoys, L, water, cells, boost: 1 };
}
const NONE = [];
export const near = (w, x) => w.cells[Math.floor(x / CELL) + 10] || NONE;

export const bodyH = (s) => (s[SLIDE] ? 0.85 : 1.7);

// Bir tik. ev(ad, güç) ses ve efekt için olay bildirir. Dönüş: true ise suya battı.
export function step(s, inp, w, ev) {
  const dt = DT;
  const move = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  if (move) s[FACE] = move;
  const runMax = P.run * w.boost, vMax = P.max * w.boost;
  if (inp.jp) s[JBUF] = 0.12; else if (s[JBUF] > 0) s[JBUF] -= dt;
  if (s[DCD] > 0) s[DCD] -= dt;
  if (s[SPIN] > 0) s[SPIN] = Math.max(0, s[SPIN] - dt * 2.6);
  s[HOLD] = inp.j ? 1 : 0;

  if (inp.dp && s[DREADY] > 0 && s[DASH] <= 0 && s[DCD] <= 0) {
    const d = move || s[FACE];
    s[DASH] = P.dashT; s[DREADY] = 0; s[DCD] = 0.45; s[DIVE] = 0;
    s[VX] = d * Math.min(vMax, Math.max(P.dash * w.boost, Math.abs(s[VX]) + 12)); s[VY] = 0;
    ev('dash', 1);
  }
  const dashing = s[DASH] > 0;
  if (dashing) {
    s[DASH] -= dt;
    if (s[DASH] <= 0) { s[DASH] = 0; const m = Math.max(P.dashOut * w.boost, Math.abs(s[VX]) - 14); s[VX] = Math.sign(s[VX]) * m; }
  }

  let on = s[SURF] >= 0;
  if (on) {
    const f = w.surfs[s[SURF]], sl = surfSlope(f, s[X]);
    let v = s[VX];
    s[SLIDE] = inp.d ? 1 : 0;
    s[DIVE] = 0;
    if (!dashing) {
      const sp = v * move;
      if (s[SLIDE]) v -= Math.sign(v) * Math.min(Math.abs(v), (Math.abs(v) > 26 ? 5 : 26) * dt);
      else if (move) {
        if (sp < 0) v += move * P.turn * dt;
        else if (sp < runMax) v = move * Math.min(runMax, sp + P.acc * dt);
        else v -= Math.sign(v) * P.over * dt;
      } else v -= Math.sign(v) * Math.min(Math.abs(v), P.brake * dt);
      v += (-sl * (s[SLIDE] ? 92 : 62) / (1 + sl * sl)) * dt;
      if (Math.abs(v) > vMax) v = Math.sign(v) * vMax;
      if (s[DREADY] < 1 && s[DCD] <= 0) s[DREADY] = 1;
    }
    let nx = s[X] + v * dt, g = f, gone = false;
    if (nx < f.x0 || nx > f.x1) {
      g = null;
      for (const q of near(w, nx)) if (q !== f && nx >= q.x0 && nx <= q.x1 && Math.abs(surfY(q, nx) - s[Y]) < 0.8) { g = q; break; }
      if (!g) gone = true;
    }
    if (gone) {
      s[SURF] = -1; s[COY] = 0.1; s[VY] = Math.max(-20, Math.min(34, sl * v)); s[JUMPS] = 0; on = false;
      s[X] = nx; s[VX] = v; s[Y] += s[VY] * dt; s[SLIDE] = 0;
    } else {
      const ns = surfSlope(g, nx), stick = s[SLIDE] ? 620 : 230;
      s[X] = nx; s[VX] = v; s[SURF] = g.id; s[SLOPE] = ns;
      if (ns * v < sl * v - stick * dt * 1.0 - 0.02 && !dashing && sl * v > 6) {
        s[SURF] = -1; s[COY] = 0.1; s[VY] = sl * v; s[JUMPS] = 0; s[Y] += s[VY] * dt; on = false; s[SLIDE] = 0;
      } else { s[Y] = surfY(g, nx); s[VY] = 0; }
    }
    s[PH] += Math.abs(v) * dt * 0.34;
    if (on && s[JBUF] > 0) {
      s[JBUF] = 0; s[SURF] = -1; s[JUMPS] = 1; s[COY] = 0; s[SLIDE] = 0;
      s[VY] = P.J + Math.max(-4, Math.min(12, s[SLOPE] * v * 0.45));
      if (dashing) s[DASH] = 0.0001;
      ev('jump', 1); on = false;
      return water(s, w, ev);
    }
    return on ? water(s, w, ev) : false;
  }

  // --- havada
  if (s[COY] > 0) s[COY] -= dt;
  if (s[JBUF] > 0) {
    if (s[COY] > 0 && s[JUMPS] === 0) { s[JBUF] = 0; s[COY] = 0; s[JUMPS] = 1; s[VY] = Math.max(P.J, s[VY] * 0.5 + P.J * 0.9); s[DIVE] = 0; ev('jump', 1); }
    else if (s[JUMPS] < 2) { s[JBUF] = 0; s[JUMPS] = 2; s[VY] = Math.max(P.J2, Math.min(s[VY] + 12, 36)); s[SPIN] = 1; s[DIVE] = 0; ev('djump', 1); }
  }
  if (!dashing) {
    if (inp.d) { if (!s[DIVE]) { s[DIVE] = 1; ev('dive', 1); } s[VY] = Math.min(s[VY], -P.dive); }
    else s[DIVE] = 0;
    s[VY] -= (s[VY] > 0 ? (s[HOLD] ? P.Ghold : P.Gcut) : P.G) * dt;
    if (s[VY] < -P.dive) s[VY] = -P.dive;
    const sp = s[VX] * move;
    if (move) { if (sp < 0) s[VX] += move * 110 * dt; else if (sp < runMax) s[VX] = move * Math.min(runMax, sp + 80 * dt); else s[VX] -= Math.sign(s[VX]) * 2 * dt; }
    else s[VX] -= Math.sign(s[VX]) * Math.min(Math.abs(s[VX]), 22 * dt);
  }
  s[SLIDE] = 0;
  const ox = s[X], oy = s[Y];
  let nx = ox + s[VX] * dt, ny = oy + s[VY] * dt;
  const mn = w.min ?? 1, mxx = w.max ?? w.L - 1; if (nx < mn) { nx = mn; s[VX] = 0; } else if (nx > mxx) { nx = mxx; s[VX] = 0; }

  if (s[VY] <= 14) {
    let best = null, by = -1e9;
    for (const f of near(w, nx)) {
      if (nx < f.x0 || nx > f.x1) continue;
      const yn = surfY(f, nx);
      if (yn < w.water) continue;
      let hit = false;
      if (ox < f.x0 || ox > f.x1) hit = ny <= yn && ny > yn - 1.7;            // kenara takılma: affedici tırmanış
      else { const yo = surfY(f, ox); hit = oy >= yo - 0.3 && ny <= yn; }
      if (hit && yn > by) { best = f; by = yn; }
    }
    if (best) {
      const sl = surfSlope(best, nx), imp = -s[VY];
      const vt = (s[VX] + sl * s[VY]) / (1 + sl * sl);
      if (Math.abs(vt) > Math.abs(s[VX]) && vt * s[VX] >= 0) s[VX] = Math.sign(vt) * Math.min(vMax, Math.abs(s[VX]) + (Math.abs(vt) - Math.abs(s[VX])) * 0.75);
      s[X] = nx; s[Y] = by; s[SURF] = best.id; s[SLOPE] = sl; s[VY] = 0; s[JUMPS] = 0; s[COY] = 0; s[SPIN] = 0;
      if (s[DCD] < 0.3) { s[DREADY] = 1; s[DCD] = 0; }
      ev('land', Math.min(1, imp / 60));
      return false;
    }
  }
  s[X] = nx; s[Y] = ny;
  if (s[VY] <= 6) for (const bx of w.buoys) {
    const byy = w.water + 1.3;
    if (Math.abs(nx - bx) < 3 && ny < byy + 0.6 && ny > byy - 2.4) {
      if (buoyBlocked(w, bx)) continue;
      s[Y] = byy; s[VY] = Math.min(46, Math.max(24, Math.sqrt(2 * P.Ghold * Math.max(5, 15.5 - byy)))); s[JUMPS] = 1; s[DREADY] = 1; s[DCD] = 0; s[SPIN] = 1; s[DIVE] = 0;
      ev('bounce', 1); return false;
    }
  }
  return water(s, w, ev);
}
export function buoyBlocked(w, bx) {
  for (const f of near(w, bx)) if (bx > f.x0 - 3 && bx < f.x1 + 3) { const y = surfY(f, bx); if (y > w.water - 0.5 && y < w.water + 6.5) return true; }
  return false;
}
function water(s, w, ev) {
  if (s[Y] > w.water) return false;
  // Yeterince hızlıysan deniz de zemindir: taş gibi sekersin.
  if (Math.abs(s[VX]) > P.skipMin * w.boost) {
    s[Y] = w.water; s[SURF] = -1; s[VX] *= 0.84; s[VY] = 21; s[JUMPS] = 1; s[DIVE] = 0; s[COY] = 0; s[SLIDE] = 0;
    ev('skip', 1); return false;
  }
  ev('drown', 1); return true;
}
