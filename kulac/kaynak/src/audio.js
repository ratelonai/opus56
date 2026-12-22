// Bütün sesler burada, anında sentezlenir. Hiç kayıt yok.
export function makeAudio() {
  let c, master, rev, dry, lp, bed = {}, muted = false, ready = false;
  const D = 146.83, cents = k => D * Math.pow(2, k / 1200);
  // Saba: Dügâh, Segâh(-), Çargâh, Hicaz, Hüseynî, Acem — yedi fener, yedi ses, dibe inen bir cümle
  const TUNE = [900, 700, 400, 290, 400, 150, 0];
  const now = () => c.currentTime;
  const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const nb = (sec, br) => { const b = c.createBuffer(1, sec * c.sampleRate, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (br) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } const f = Math.min(4000, d.length >> 2); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[d.length - f + i] * Math.sqrt(1 - k); } return b; };
  let white, brown;
  const noise = (b, type, f, q, g, to) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = b.duration - 4000 / c.sampleRate; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const A = G(g, to); s.connect(F); F.connect(A); s.start(); return { s, F, A }; };
  const osc = (type, f, to, t0, t1) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); if (t0 !== undefined) { o.start(t0); o.stop(t1); } else o.start(); return o; };
  const env = (g, t, pts) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1e-4, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(Math.max(v, 1e-4), t + dt); };
  const to = (p, v, T) => { if (!ready) return; const t = now(); p.cancelScheduledValues(t); p.setTargetAtTime(v, t, T / 3); };
  async function start() {
    if (c) { c.resume(); return; }
    c = new (window.AudioContext || window.webkitAudioContext)(); master = G(muted ? 0 : .7); const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 4; cp.attack.value = .01; cp.release.value = .4; master.connect(cp); const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; const og = G(.86, lim); cp.connect(og); lim.connect(c.destination);
    white = nb(5, 0); brown = nb(7, 1);
    lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.connect(master); dry = G(1, lp);
    const len = 6.5 * c.sampleRate, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < len; i++) { const t = i / c.sampleRate, a = Math.exp(-t * 1.05) * Math.min(1, t * 24), co = .55 * Math.exp(-t * .8) + .03; y += co * ((Math.random() * 2 - 1) - y); d[i] = y * a; } }
    const cv = c.createConvolver(); cv.buffer = ir; rev = G(1.5); rev.connect(cv); cv.connect(lp);
    // yataklar
    bed.wind = noise(white, 'bandpass', 420, .6, 0, dry); bed.sea = noise(brown, 'bandpass', 520, .5, 0, dry); bed.deep = noise(brown, 'lowpass', 170, .4, 0, dry); bed.rush = noise(white, 'bandpass', 700, .7, 0, dry);
    const lfo = c.createOscillator(), lg = G(120); lfo.frequency.value = .11; lfo.connect(lg); lg.connect(bed.sea.F.frequency); lfo.start();
    // dem (drone)
    bed.dr = G(0, dry); bed.drF = c.createBiquadFilter(); bed.drF.type = 'lowpass'; bed.drF.frequency.value = 260; bed.drF.Q.value = 1.5; bed.drF.connect(bed.dr); bed.drF.connect(G(.5, rev)); for (const [f, g] of [[D / 4, .5], [D / 4 * 1.004, .4], [D / 2, .22], [D / 2 * 1.498, .10], [D / 2 * .997, .2]]) osc('sawtooth', f, G(g * .5, bed.drF));
    bed.cold = G(0, rev); osc('sine', cents(1200) * 1.002, G(.02, bed.cold)); osc('sine', cents(1200 + 150), G(.014, bed.cold)); osc('sine', cents(1900), G(.01, bed.cold));
    bed.gold = G(0, rev); bed.goldD = G(0, dry); { const mk = (f, v) => { for (const d of [-7, 0, 8]) { const F1 = c.createBiquadFilter(), F2 = c.createBiquadFilter(), o = osc('sawtooth', f, G(1)); o.detune.value = d; const src = G(.5); o.disconnect(); o.connect(src); F1.type = F2.type = 'bandpass'; F1.frequency.value = 520; F1.Q.value = 4; F2.frequency.value = 980; F2.Q.value = 6; src.connect(F1); src.connect(F2); const m = G(v); F1.connect(m); F2.connect(m); m.connect(bed.gold); m.connect(bed.goldD); const vb = c.createOscillator(), vg = G(4 + Math.random() * 3); vb.frequency.value = 4.6 + Math.random(); vb.connect(vg); vg.connect(o.detune); vb.start(); } }; mk(D / 2, .16); mk(D, .13); mk(cents(700), .10); mk(cents(1200 + 386), .07); mk(cents(1200 + 700), .05); mk(D / 4, .16); }
    ready = true;
  }
  function ney(f, dur, v = .2, when = 0, dly = .8) {
    if (!ready) return; const t = now() + when, out = G(0); const w = G(dly, rev); out.connect(w); out.connect(G(.55, dry));
    env(out, t, [[.16, v * .7], [.45, v], [dur * .7, v * .85], [dur, 0]]);
    const vb = c.createOscillator(), vg = G(0); vb.frequency.value = 5.1; vb.connect(vg); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(0, t + .5); vg.gain.linearRampToValueAtTime(14, t + Math.min(1.6, dur * .7)); vb.start(t); vb.stop(t + dur + .1);
    for (const [m, a, ty] of [[1, .62, 'sine'], [2, .30, 'sine'], [3, .20, 'sine'], [4, .05, 'sine'], [1, .10, 'triangle']]) { const g = G(a, out), o = osc(ty, f * m, g, t, t + dur + .1); vg.connect(o.detune); o.detune.setValueAtTime(-85, t); o.detune.linearRampToValueAtTime(6, t + .20); o.detune.linearRampToValueAtTime(0, t + .4); o.detune.setValueAtTime(0, t + dur * .82); o.detune.linearRampToValueAtTime(-45, t + dur); }
    for (const [m, q, a] of [[2, 9, .9], [5, 3, .16]]) { const s = c.createBufferSource(); s.buffer = white; s.loop = true; const F = c.createBiquadFilter(); F.type = 'bandpass'; F.frequency.value = f * m; F.Q.value = q; const g = G(a * .5, out); s.connect(F); F.connect(g); s.start(t); s.stop(t + dur + .1); }
  }
  function bell(f, v = .12, when = 0) { if (!ready) return; const t = now() + when; for (const [m, a, d] of [[1, 1, 4.5], [2.76, .45, 2.4], [5.4, .22, 1.2], [8.9, .1, .6]]) { const g = G(0, rev); g.connect(G(.4, dry)); env(g, t, [[.004, v * a], [d * .3, v * a * .28], [d, 0]]); osc('sine', f * m, g, t, t + d + .1); } }
  return {
    start, get on() { return ready; }, get node() { return { c, master }; }, TUNE,
    toggle() { muted = !muted; if (ready) to(master.gain, muted ? 0 : .7, .3); return muted; },
    suspend(b) { if (c) b ? c.suspend() : c.resume(); },
    // yatak düzeyleri
    mix(o, T = 2) { if (!ready) return; const g = { wind: bed.wind.A.gain, sea: bed.sea.A.gain, deep: bed.deep.A.gain, rush: bed.rush.A.gain, drone: bed.dr.gain, cold: bed.cold.gain, gold: bed.gold.gain, goldD: bed.goldD.gain, droneF: bed.drF.frequency, lp: lp.frequency, rushF: bed.rush.F.frequency }; for (const k in o) to(g[k], o[k], T); },
    heart(v = .5, dry2 = .5) { if (!ready) return; const t = now(); for (const [d, a, f0] of [[0, 1, 62], [.62, .68, 54]]) { const g = G(0, dry), r = G(dry2, rev); g.connect(r); env(g, t + d, [[.018, v * a], [.16, v * a * .5], [.75, 0]]); const o = osc('sine', f0, g, t + d, t + d + .9); o.frequency.setValueAtTime(f0 * 1.5, t + d); o.frequency.exponentialRampToValueAtTime(f0 * .52, t + d + .5); const g2 = G(0, dry); env(g2, t + d, [[.01, v * a * .16], [.12, 0]]); osc('triangle', f0 * 2.4, g2, t + d, t + d + .2); } },
    lamp(i) { const f = cents(TUNE[i]); bell(f * 2, .10); ney(f, 5.2, .20, .25); },
    phrase(sp = 1.25, v = .2, oct = 1) { TUNE.forEach((k, i) => { ney(cents(k) * oct, i == 6 ? 8 : sp * 1.5, v, i * sp); bell(cents(k) * 2 * oct, .05, i * sp); }); },
    bell: (k, v, w) => bell(cents(k), v, w), ney: (k, d, v, w) => ney(cents(k), d, v, w),
    pulse() { if (!ready) return; const t = now(), g = G(0, rev); g.connect(G(.35, dry)); env(g, t, [[.01, .22], [.4, .09], [1.8, 0]]); const o = osc('sine', cents(1900), g, t, t + 2); o.frequency.exponentialRampToValueAtTime(cents(1200), t + 1.6); const g2 = G(0, rev); env(g2, t, [[.05, .10], [1.1, 0]]); const s = c.createBufferSource(); s.buffer = white; const F = c.createBiquadFilter(); F.type = 'bandpass'; F.Q.value = 2; F.frequency.setValueAtTime(3200, t); F.frequency.exponentialRampToValueAtTime(300, t + 1.2); s.connect(F); F.connect(g2); s.start(t); s.stop(t + 1.3); },
    bubbles(n = 9, v = .05) { if (!ready) return; const t = now(); for (let i = 0; i < n; i++) { const d = i * .055 + Math.random() * .12, f = 260 + Math.random() * 620, g = G(0, dry); g.connect(G(.25, rev)); env(g, t + d, [[.008, v * (.4 + Math.random() * .6)], [.09, 0]]); const o = osc('sine', f, g, t + d, t + d + .12); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + d + .09); } },
    splash(v = .5) { if (!ready) return; const t = now(); for (const [f, q, a, d] of [[900, .5, v, 1.3], [2600, .4, v * .5, .6], [160, .7, v * 1.2, 1.8]]) { const s = c.createBufferSource(); s.buffer = white; const F = c.createBiquadFilter(); F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f * 1.6, t); F.frequency.exponentialRampToValueAtTime(f * .3, t + d); const g = G(0, dry); g.connect(G(.4, rev)); env(g, t, [[.02, a], [d * .3, a * .35], [d, 0]]); s.connect(F); F.connect(g); s.start(t); s.stop(t + d + .1); } this.bubbles(16, .05); },
    whale() { if (!ready) return; const call = (t0, a, b, d, dur, v) => { const t = now() + t0, g = G(0, rev); g.connect(G(.22, dry)); env(g, t, [[dur * .22, v], [dur * .7, v * .8], [dur, 0]]); for (const [m, k] of [[1, .7], [2, .32], [3, .16], [4.02, .07]]) { const o = osc('sine', a * m, G(k, g), t, t + dur + .1); o.frequency.setValueAtTime(a * m, t); o.frequency.linearRampToValueAtTime(b * m, t + dur * .35); o.frequency.linearRampToValueAtTime(d * m, t + dur); const l = c.createOscillator(), lg = G(7); l.frequency.value = 6.2; l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur); } }; call(0, 95, 170, 70, 5, .34); call(6.5, 210, 330, 180, 3.2, .18); call(10.5, 160, 88, 60, 6, .32); call(18, 240, 410, 300, 2.6, .13); call(21.5, 120, 200, 64, 7, .30); call(31, 90, 130, 48, 7, .26); },
    gutter() { if (!ready) return; const t = now(); for (let i = 0; i < 14; i++) { const d = i * .09 + Math.random() * .06, g = G(0, dry), s = c.createBufferSource(); s.buffer = white; const F = c.createBiquadFilter(); F.type = 'highpass'; F.frequency.value = 1800; env(g, t + d, [[.004, .05 * (1 - i / 16)], [.05, 0]]); s.connect(F); F.connect(g); s.start(t + d); s.stop(t + d + .08); } },
    rise(T) { if (!ready) return; const t = now(), g = G(0, dry); g.connect(G(.4, rev)); env(g, t, [[T * .6, .12], [T, .36], [T + .25, 0]]); const s = c.createBufferSource(); s.buffer = white; s.loop = true; const F = c.createBiquadFilter(); F.type = 'bandpass'; F.Q.value = 1.1; F.frequency.setValueAtTime(90, t); F.frequency.exponentialRampToValueAtTime(3600, t + T); s.connect(F); F.connect(g); s.start(t); s.stop(t + T + .4); for (let i = 0; i < 4; i++) { const g2 = G(0, rev); env(g2, t, [[T * .8, .05], [T, .09], [T + .4, 0]]); const o = osc('sawtooth', 36 * (i + 1), g2, t, t + T + .5); o.frequency.exponentialRampToValueAtTime(36 * (i + 1) * 4, t + T); } },
    boom(v = .8) { if (!ready) return; const t = now(), g = G(0, dry); g.connect(G(.9, rev)); env(g, t, [[.02, v], [1.2, v * .35], [4.5, 0]]); const o = osc('sine', 70, g, t, t + 4.6); o.frequency.exponentialRampToValueAtTime(24, t + 2.5); },
    tick(v = .03) { bell(cents(2400), v); }
  };
}
