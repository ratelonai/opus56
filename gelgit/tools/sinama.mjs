import { makeWorld } from '../src/sim.js';
import { buildSurfs, BUOYS, L, TIDE, RUNS, schedule } from '../src/level.js';
import { playRun } from '../src/bot.js';
import fs from 'fs';
const runs = []; const t0 = Date.now();
for (let r = 1; r <= RUNS; r++) {
  const w = makeWorld(buildSurfs(), BUOYS, L, TIDE[r]); const fails = []; let got;
  for (let k = 0; k < 12 && !got; k++) { const q = playRun(r, w, runs, 4 + k); if (q.ok) got = q; else fails.push(q.why + '@' + q.x.toFixed(0)); }
  if (!got) { console.log('koşu', r, 'GEÇİLEMEDİ', fails.join(' ')); break; }
  runs[r] = got; const c = {}; got.ev.forEach((e) => (c[e[1]] = (c[e[1]] || 0) + 1));
  console.log('koşu', r, 'su', TIDE[r], got.time.toFixed(2) + 's', 'karşı', schedule(r, runs).filter((g) => g.opp).length, 'hata', fails.join(' ') || '-', JSON.stringify(c));
}
console.log(Date.now() - t0, 'ms');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(runs.map((r) => r && { n: r.n, time: r.time, dir: r.dir, ev: r.ev, data: Array.from(r.data, (v) => +v.toFixed(3)) })));
