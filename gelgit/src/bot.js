// Sınama botu: kısa ufuklu arama. Parkurun her saatte iki yönde de geçilebilir olduğunu kanıtlar.
import { step, newState, NF, X, Y, VX, VY, SURF, SLIDE, bodyH, DT, JUMPS } from './sim.js';
import { schedule, touches, doneAt, L } from './level.js';
const noop = () => {};
// eylem: tik -> girdi
const A = [
  () => 0,
  (t) => (t === 0 ? 5 : t < 34 ? 1 : 0), (t) => (t === 0 ? 5 : t < 8 ? 1 : 0),
  (t) => (t === 0 ? 5 : t < 34 ? 1 : t === 40 ? 5 : t < 75 && t > 40 ? 1 : 0),
  (t) => (t === 12 ? 5 : t > 12 && t < 46 ? 1 : 0), (t) => (t === 24 ? 5 : t > 24 && t < 58 ? 1 : 0),
  (t) => (t < 40 ? 2 : 0), (t) => (t < 16 ? 2 : 0), (t) => (t === 0 ? 8 : 0),
  (t) => (t === 0 ? 5 : t < 30 ? 1 : t === 30 ? 8 : 0), (t) => (t < 45 ? 16 : 0),
  (t) => (t === 0 ? 5 : t < 20 ? 1 : t < 40 ? 2 : 0),
];
const ghostAt = (g, runs, t) => { const r = runs[g.k], i = t + g.off; return i < 0 || i >= r.n ? -1 : i * NF; };

export function decide(s, t, dir, w, runs, sched, cur, rnd = 0) {
  let best = -1e9, bi = 0; const H = 130, tmp = new Float64Array(NF), inp = {};
  for (let a = 0; a < A.length; a++) {
    tmp.set(s); let sc = 0, dead = 0;
    for (let i = 0; i < H; i++) {
      const c = A[a](i);
      setInp(inp, c, dir);
      if (step(tmp, inp, w, noop)) { dead = i + 1; break; }
      if (doneAt(dir, tmp[X])) { sc += 400; break; }
      for (const g of sched) if (g.opp) {
        const o = ghostAt(g, runs, t + i + 1); if (o < 0) continue;
        const d = runs[g.k].data;
        if (Math.abs(d[o] - tmp[X]) < 1.4 && touches(tmp[X], tmp[Y], bodyH(tmp) + 0.25, d[o], d[o + 1] - 0.1, (d[o + SLIDE] ? .85 : 1.7) + 0.2)) { dead = i + 1; break; }
      }
      if (dead) break;
    }
    sc += dead ? -600 + dead : (tmp[X] - s[X]) * dir + Math.abs(tmp[VX]) * 0.3 + (tmp[Y] - w.water) * 0.6;
    if (a) sc -= 2.5; sc += Math.random() * rnd;
    if (sc > best) { best = sc; bi = a; }
  }
  return bi;
}
export function setInp(inp, c, dir) {
  inp.j = !!(c & 1); inp.d = !!(c & 2); inp.jp = !!(c & 4); inp.dp = !!(c & 8);
  const back = !!(c & 16); inp.r = (dir > 0) !== back; inp.l = !inp.r; if (back) inp.r = inp.l = false;
  return inp;
}
export class Bot {
  constructor(rnd = 6) { this.a = 0; this.i = 0; this.rnd = rnd; this.inp = {}; }
  next(s, t, dir, w, runs, sched) {
    if (this.i % 10 === 0) {
      const n = decide(s, t, dir, w, runs, sched, 0, this.rnd);
      if (n !== this.a || this.i > 80) { this.a = n; this.i = 0; }
    }
    return setInp(this.inp, A[this.a](this.i++), dir);
  }
}
// Bir koşuyu baştan sona oynar (geri sarma yok).
export function playRun(run, w, runs, rnd, seed) {
  const dir = run % 2 ? 1 : -1, s = newState(dir > 0 ? 6 : L - 6, 12, dir);
  const sched = schedule(run, runs), bot = new Bot(rnd), data = [], ev = []; let hits = 0, minGap = 9;
  for (let t = 0; t < 120 * 60; t++) {
    data.push(...s);
    const inp = bot.next(s, t, dir, w, runs, sched);
    const dead = step(s, inp, w, (n, p) => ev.push([t, n, p]));
    if (dead) return { ok: false, why: 'su', x: s[X], t };
    for (const g of sched) if (g.opp) { const o = ghostAt(g, runs, t + 1); if (o >= 0) { const d = runs[g.k].data; if (touches(s[X], s[Y], bodyH(s), d[o], d[o + 1], d[o + SLIDE] ? .85 : 1.7)) return { ok: false, why: 'ben', x: s[X], t }; } }
    if (doneAt(dir, s[X])) return { ok: true, n: t + 1, time: (t + 1) * DT, data: Float64Array.from(data), ev, dir };
  }
  return { ok: false, why: 'süre', x: s[X], t: 7200 };
}
