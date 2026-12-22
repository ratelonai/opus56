/* Ses: her lamba bir nota. Lamba yerinden oynadıkça nota bozulur, yerine gelince akor çözülür. */
function createAudio() {
  let ac, out, noiseBuf, voices = [], rustle, muted = false;
  const FREQ = [146.83, 220.0, 369.99, 659.26];
  const start = () => {
    if (ac) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.9; const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // yankı: üstel sönen gürültü
    const ir = ac.createBuffer(2, ac.sampleRate * 3.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const r = ir.getChannelData(c); let lp = 0; for (let i = 0; i < r.length; i++) { const t = i / r.length; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * t); r[i] = lp * Math.pow(1 - t, 3.2); } }
    const rev = ac.createConvolver(); rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.8; rev.connect(wet).connect(out);
    voices = FREQ.map((f, i) => {
      const g = ac.createGain(), lp = ac.createBiquadFilter(), pan = ac.createStereoPanner(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; pan.pan.value = [-0.35, 0, 0.35, 0.1][i];
      const os = [[1, 'triangle', 0.5, -4], [1, 'sine', 0.7, 4], [2, 'sine', 0.22, 2], [3, 'sine', 0.07, -3], [0.5, 'sine', i === 0 ? 0.6 : 0.12, 0]].map(([m, type, a, dt]) => { const o = ac.createOscillator(), k = ac.createGain(); o.type = type; o.frequency.value = f * m; o.detune.value = dt; k.gain.value = a; o.connect(k).connect(lp); o.start(); return { o, dt }; });
      const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f * 4; bp.Q.value = 5; ng.gain.value = 0; n.connect(bp).connect(ng).connect(lp); n.start(0, i * 0.6);
      lp.connect(g).connect(pan); pan.connect(out); pan.connect(rev); return { g, lp, os, ng };
    });
    const r = ac.createBufferSource(), hp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), rg = ac.createGain(); r.buffer = noiseBuf; r.loop = true; hp.type = 'highpass'; hp.frequency.value = 900; bp.type = 'peaking'; bp.frequency.value = 3200; bp.gain.value = 9; rg.gain.value = 0; r.connect(hp).connect(bp).connect(rg); rg.connect(out); rg.connect(rev); r.start(); rustle = { rg, bp };
  };
  return {
    start,
    lamps(power, off) { if (!ac) return; const t = ac.currentTime; voices.forEach((v, i) => { const e = Math.min(1, off[i] / 0.9), p = power[i]; v.g.gain.setTargetAtTime(p * (i === 3 ? 0.05 : 0.085), t, 0.12); v.lp.frequency.setTargetAtTime(700 + p * 900 - e * 500, t, 0.1); v.ng.gain.setTargetAtTime(e * 0.9, t, 0.08); v.os.forEach((o, k) => o.o.detune.setTargetAtTime(o.dt + e * (k % 2 ? 78 : -64) * (1 + i * 0.13), t, 0.08)); }); },
    rustle(k) { if (!ac) return; const t = ac.currentTime; rustle.rg.gain.setTargetAtTime(k * (0.035 + 0.045 * Math.random()), t, 0.035); rustle.bp.frequency.setTargetAtTime(2200 + 2600 * Math.random(), t, 0.05); },
    click(k = 1) { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1900 * k; f.Q.value = 1.6; g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.05); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 2, 0.08);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(150 * k, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.09); og.gain.setValueAtTime(0.25, t); og.gain.exponentialRampToValueAtTime(0.0005, t + 0.14); o.connect(og).connect(out); o.start(t); o.stop(t + 0.16); },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.05); }, get muted() { return muted; }
  };
}
