import { makeSurf } from './sim.js';
export const L = 1000;
// Her saat deniz biraz daha yükselir. (koşu 1..8, son: 9)
export const TIDE = [0, -2, -1, 0.6, 2.2, 3.8, 5.3, 6.6, 7.8, 25];
export const RUNS = 8;

const ease = (k) => k * k * (3 - 2 * k);
export function curve(pts) {
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const a = pts[i - 1], b = pts[i];
      return a[1] + (b[1] - a[1]) * ease((x - a[0]) / (b[0] - a[0]));
    }
    return pts[pts.length - 1][1];
  };
}
const flat = (y) => () => y;
const sag = (x0, x1, y0, y1, d) => (x) => { const k = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * k - d * 4 * k * (1 - k); };

export function buildSurfs() {
  const S = [];
  const add = (x0, x1, fn, kind, extra) => S.push(makeSurf(x0, x1, Array.isArray(fn) ? curve(fn) : fn, kind, extra));
  // --- ana yol
  add(-10, 80, [[-10, 12], [50, 12], [80, 9.8]], 'pier');
  add(91, 119, flat(10.8), 'slab');
  add(130, 152, [[130, 12.6], [152, 13.2]], 'slab');
  add(163, 187, [[163, 11], [187, 10.4]], 'slab');
  add(198, 220, [[198, 12.8], [220, 13.6]], 'slab');
  add(231, 292, [[231, 14], [262, 14.6], [292, 14]], 'aq');
  add(305, 352, flat(14), 'aq');
  add(364, 403, [[364, 14], [380, 13.6], [403, 11.4]], 'aq');
  add(414, 525, [[414, 12.4], [430, 14], [453, 9.6], [475, 15], [498, 9.6], [525, 16.6]], 'wave');
  add(539, 637, [[539, 16.6], [588, 10.4], [637, 16.6]], 'hull');
  for (let i = 0; i < 4; i++) add(652 + i * 36, 688 + i * 36, sag(652 + i * 36, 688 + i * 36, 16, 16, 4.2), 'cable', { main: 1 });
  add(808, 830, flat(13.2), 'slab');
  add(842, 862, [[842, 10.6], [862, 11]], 'slab');
  add(873, 894, flat(13), 'slab');
  add(905, 1010, [[905, 10], [940, 12], [1010, 12]], 'pier');
  // --- üst yol
  add(120, 143, flat(18.8), 'beam');
  add(154, 179, flat(20.4), 'beam');
  add(190, 213, flat(19.4), 'beam');
  add(246, 281, flat(22), 'aq2');
  add(293, 332, flat(22), 'aq2');
  add(562, 614, sag(562, 614, 23.5, 23.5, 2.2), 'cable', { main: 0 });
  add(688, 724, sag(688, 724, 24, 24, 3), 'cable', { main: 0 });
  add(724, 760, sag(724, 760, 24, 24, 3), 'cable', { main: 0 });
  // --- alçak yol: sular önce burayı alır
  add(84, 150, [[84, 3.4], [100, 2.2], [130, 4.6], [150, 3]], 'low');
  add(162, 229, [[162, 2.4], [190, 5], [207, 2.4], [229, 6.4]], 'low');
  add(240, 331, [[240, 3], [262, 5], [285, 2.4], [308, 5.4], [331, 3]], 'low');
  add(343, 405, [[343, 3.2], [368, 1.6], [388, 5.6], [405, 10]], 'low');
  add(418, 520, [[418, 3], [440, 5], [470, 1.8], [500, 5.4], [520, 3]], 'low');
  add(652, 700, [[652, 9.4], [668, 4], [684, 2.4], [700, 4.4]], 'low');
  add(711, 787, [[711, 3], [735, 5.5], [760, 2.2], [787, 4.6]], 'low');
  add(799, 900, [[799, 3], [830, 5.4], [852, 2.2], [880, 4], [900, 8.6]], 'low');
  return S;
}
export const BUOYS = [85.5, 124.5, 157.5, 192.5, 225.5, 298.5, 358, 408.5, 532, 552, 588, 624, 644.5, 670, 706, 742, 778, 802, 836, 867.5, 899.5];

// Eski hâllerin takvimi: karşılaşmalar koşu boyunca düzgün aralıklarla gelsin.
const EVERY = [0, 0, 3.6, 3.0, 2.6, 2.3, 2.05, 1.85, 1.7];
export function schedule(run, runs) {
  const opp = [], same = [], out = [];
  for (let k = run - 1; k >= 1; k--) ((run - k) % 2 ? opp : same).push(k);
  if (opp.length) {
    let n = 0;
    for (let te = run === 2 ? 3.4 : 2.7; ; te += EVERY[run]) {
      const k = opp[n % opp.length], T = runs[k].time;
      if (te > T - 1.2) break;
      out.push({ k, off: Math.round((T - 2 * te) * 120), opp: true }); n++;
    }
  }
  same.slice(0, 3).forEach((k, i) => out.push({ k, off: Math.round((0.75 + i * 0.8) * 120), opp: false }));
  return out;
}
// Çarpışma: kutular bilerek biraz küçük, oyuncudan yana.
export function touches(px, py, ph, gx, gy, gh) {
  return Math.abs(px - gx) < 0.95 && py + ph - 0.18 > gy + 0.1 && gy + gh - 0.18 > py + 0.1;
}
export const doneAt = (dir, x) => (dir > 0 ? x >= L - 12 : x <= 12);
