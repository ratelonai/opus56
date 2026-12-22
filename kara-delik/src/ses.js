// Bütün sesler tarayıcıda anlık üretilir. Ninni: her yutulan şey ezginin bir sonraki notasını çalar.
import { clamp } from './cekirdek.js';
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// 3/4 ninni, la minör. [midi, süre(sekizlik)]
export const NINNI = [[69, 2], [72, 1], [76, 2], [74, 1], [72, 2], [71, 1], [69, 3], [65, 2], [69, 1], [72, 2], [69, 1], [71, 3], [68, 3], [69, 2], [72, 1], [76, 2], [79, 1], [77, 2], [76, 1], [74, 3], [74, 2], [71, 1], [74, 2], [77, 1], [76, 3], [72, 3], [77, 2], [76, 1], [74, 2], [72, 1], [71, 2], [72, 1], [74, 3], [76, 2], [72, 1], [69, 2], [71, 1], [68, 3], [69, 6]];
const AK = [[45, 57, 60, 64], [45, 57, 60, 64], [41, 57, 60, 65], [40, 56, 59, 64], [45, 57, 60, 64], [48, 55, 60, 64], [50, 57, 62, 65], [43, 55, 59, 62], [48, 55, 60, 64], [50, 57, 62, 65], [40, 56, 59, 62], [45, 57, 60, 64], [40, 56, 59, 64], [45, 57, 60, 64]];
export class Ses {
  constructor() { this.ac = null; this.nota = 0; this.hizK = 1; this.muzik = 0; this.sustu = false; this.kapali = false; this.R = 0; }
  ac_() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const a = this.ac = new C();
    this.ana = a.createGain(); this.ana.gain.value = .85; this.lp = a.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = .5; const cp = a.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 4; cp.release.value = .25; this.lp.connect(this.ana); this.ana.connect(cp); cp.connect(a.destination);
    const n = a.sampleRate * 3.2, ir = a.createBuffer(2, n, a.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (1 - t * .85); d[i] = l * Math.pow(1 - t, 2.6); } } this.rv = a.createConvolver(); this.rv.buffer = ir; this.rvG = a.createGain(); this.rvG.gain.value = .5; this.rv.connect(this.rvG); this.rvG.connect(this.lp);
    const bus = (g, r) => { const b = a.createGain(); b.gain.value = g; b.connect(this.lp); const s = a.createGain(); s.gain.value = r; b.connect(s); s.connect(this.rv); return b; }; this.bM = bus(.5, .6); this.bF = bus(.8, .28); this.bA = bus(.5, .1);
    const nb = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.nb = nb;
    // ortam: dışarıda kar rüzgârı + soba çıtırtısı
    const w = this.dongu(); const wf = a.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 320; wf.Q.value = .8; this.wg = a.createGain(); this.wg.gain.value = .055; const lf = a.createOscillator(); lf.frequency.value = .09; const lg = a.createGain(); lg.gain.value = 160; lf.connect(lg); lg.connect(wf.frequency); lf.start(); w.connect(wf); wf.connect(this.wg); this.wg.connect(this.bA);
    // mırıltı
    const p = this.dongu(); const pf = a.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 170; const am = a.createGain(); am.gain.value = .5; const po = this.po = a.createOscillator(); po.type = 'sawtooth'; po.frequency.value = 24; const pg = a.createGain(); pg.gain.value = .5; po.connect(pg); pg.connect(am.gain); po.start(); this.pg = a.createGain(); this.pg.gain.value = 0; p.connect(pf); pf.connect(am); am.connect(this.pg); this.pg.connect(this.bF);
    // uğultu
    this.dr = [1, 1.498, 2.006].map((k, i) => { const o = a.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 55 * k; const g = a.createGain(); g.gain.value = [.5, .25, .12][i]; o.connect(g); o.start(); return [o, g, k]; }); this.dg = a.createGain(); this.dg.gain.value = 0; const df = this.df = a.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 260; this.dr.forEach(d => d[1].connect(df)); df.connect(this.dg); this.dg.connect(this.bA);
    // emiş gürültüsü
    const s = this.dongu(); this.sf = a.createBiquadFilter(); this.sf.type = 'bandpass'; this.sf.frequency.value = 500; this.sf.Q.value = 1.2; this.sg = a.createGain(); this.sg.gain.value = 0; s.connect(this.sf); this.sf.connect(this.sg); this.sg.connect(this.bF);
    this.vurus = 0; this.sonra = a.currentTime + .6;
  }
  dongu() { const s = this.ac.createBufferSource(); s.buffer = this.nb; s.loop = true; s.start(0, Math.random()); return s; }
  yum(p, v, k = .1) { if (this.ac) p.setTargetAtTime(v, this.ac.currentTime, k); }
  ses(f, t, d, v, type = 'sine', to = null, bus = this.bF) { const a = this.ac; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(10, to), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + .05); }
  gur(t, d, v, f0, f1, q = 1, type = 'bandpass', bus = this.bF) { const a = this.ac, s = a.createBufferSource(); s.buffer = this.nb; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + d + .05); }
  // müzik kutusu notası
  kutu(m, t, v = .2, d = 1.8, bus = this.bM) { if (!this.ac) return; const f = hz(m); this.ses(f, t, d, v, 'sine', null, bus); this.ses(f * 2.0, t, d * .5, v * .35, 'sine', null, bus); this.ses(f * 5.4, t, .12, v * .16, 'sine', null, bus); this.ses(f * 1.003, t, d * .8, v * .3, 'triangle', null, bus); }
  sonraki(v = .3) { const n = NINNI[this.nota % NINNI.length][0]; this.nota++; if (this.ac && !this.sustu) { const t = this.ac.currentTime + .02; this.kutu(n + 12, t, v, 2.4, this.bF); this.kutu(n, t, v * .5, 2, this.bF); } return n; }
  olay(k, o = {}) {
    if (!this.ac || this.sustu) return; const t = this.ac.currentTime + .005, r = Math.random;
    switch (k) {
      case 'tut': this.ses(520, t, .07, .12, 'sine', 760); break;
      case 'birak': this.ses(420, t, .09, .1, 'sine', 260); break;
      case 'tik': this.ses(900, t, .035, .14, 'square', 500); this.gur(t, .03, .16, 3000, 1500); break;
      case 'yut': { const g = clamp(o.r || .1, .02, 1.6); const f = 330 / (1 + g * 2.6); this.gur(t, .3 + g * .3, .2, 1400, 160, 2); this.ses(f, t + .12, .22 + g * .2, .5, 'sine', f * .32); this.ses(f * .5, t + .16, .3 + g * .4, .34, 'sine', f * .16); break; }
      case 'citir': for (let i = 0; i < 6; i++) this.gur(t + i * .035 + r() * .02, .03, .3, 2500 + r() * 2500, 1500, 2); break;
      case 'cam': for (let i = 0; i < 5; i++) this.ses(2200 + r() * 2600, t + i * .03 + r() * .03, .35, .06); break;
      case 'metal': for (const q of [1, 2.76, 5.4]) this.ses(620 * q, t, .5, .08 / q, 'triangle'); this.gur(t, .05, .2, 3000, 1500); break;
      case 'zil': for (let i = 0; i < 7; i++) this.ses(1900 - i * 90, t + i * .055, .12, .09, 'triangle'); break;
      case 'kagit': this.gur(t, .22, .22, 3800, 1400, .8); this.gur(t + .1, .16, .16, 2600, 900, .8); break;
      case 'tahta': for (let i = 0; i < 4; i++) { this.gur(t + i * .05 + r() * .03, .06, .5, 700 + r() * 500, 220, 3); } this.ses(140, t, .16, .4, 'triangle', 60); break;
      case 'kumas': this.gur(t, .5, .16, 1200, 340, .7); break;
      case 'yumusak': this.gur(t, .16, .2, 800, 260, .8); this.ses(210, t, .12, .22, 'sine', 110); break;
      case 'plastik': this.gur(t, .05, .3, 1800, 900, 4); this.gur(t + .07, .05, .24, 1500, 700, 4); break;
      case 'cizirti': this.gur(t, .7, .2, 5200, 800, .5); this.ses(1400, t, .4, .05, 'sawtooth', 90); break;
      case 'tel': [45, 52, 57, 61].forEach((m, i) => this.ses(hz(m + 12), t + i * .05, 1.3, .16, 'sawtooth', hz(m + 9))); break;
      case 'tas': this.gur(t, .4, .5, 420, 90, 1.2); this.ses(70, t, .4, .5, 'sine', 32); break;
      case 'isik': this.ses(1200, t, 1.6, .12, 'sine', 38); this.gur(t + .2, 1.2, .3, 6000, 90, 1.4); this.ses(58, t + 1.1, 1.8, .6, 'sine', 30); break;
      case 'tugla': this.gur(t, .12, .22 * (o.v || 1), 340 + r() * 400, 120, 2); break;
      case 'gegir': { const g = clamp(o.r || .1, .02, 1.6), f = 110 / (1 + g); for (let i = 0; i < 9; i++) this.ses(f * (1 + r() * .3), t + i * .028, .05, .3, 'sawtooth', f * .8); break; }
      case 'soru': this.ses(300, t, .18, .16, 'sine', 420); this.ses(420, t + .16, .22, .16, 'sine', 640); break;
      case 'miyav': { const a = this.ac, o1 = a.createOscillator(); o1.type = 'sawtooth'; o1.frequency.setValueAtTime(420, t); o1.frequency.linearRampToValueAtTime(640, t + .16); o1.frequency.linearRampToValueAtTime(380, t + .55); const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 5; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + .2); f1.frequency.linearRampToValueAtTime(600, t + .55); const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .07); g.gain.linearRampToValueAtTime(.22, t + .32); g.gain.linearRampToValueAtTime(.0001, t + .6); o1.connect(f1); f1.connect(g); g.connect(this.bF); o1.start(t); o1.stop(t + .7); break; }
      case 'zip': this.gur(t, .22, .1, 900, 2600, 1); break;
      case 'harf': this.kutu([69, 72, 76, 81, 84][(r() * 5) | 0], t, .07, .5, this.bF); break;
      case 'kop': this.gur(t, .05, .6, 2200, 700, 3); this.ses(180, t, .12, .5, 'square', 60); break;
      case 'dalis': this.gur(t, 6, .55, 120, 2600, .7); this.ses(200, t, 6.2, .5, 'sawtooth', 18); this.ses(60, t, 6, .6, 'sine', 24); break;
      case 'ses': this.ses(38, t, 2.8, .9, 'sine', 24); break;
    }
  }
  adim(dt, h) { // her kare
    if (!this.ac) return; const a = this.ac, t = a.currentTime; const son = this.sustu || this.kapali; this.yum(this.ana.gain, son ? 0 : .85, this.sustu ? .02 : .12);
    this.yum(this.pg.gain, h.mir * .85, .15); this.yum(this.po.frequency, 25 / (1 + h.R * .8), .3); this.yum(this.dg.gain, clamp(.02 + h.R * .16, 0, .34) * h.ug, .4); const f = 62 / (1 + h.R * .32); for (const [o, , k] of this.dr) this.yum(o.frequency, f * k, .5);
    this.yum(this.sg.gain, h.em * .4, .06); this.yum(this.sf.frequency, 260 + h.em * 700, .1);
    while (this.muzik > .01 && this.sonra < t + .25) { // genel müzik: yavaşlayan vals eşliği
      const ad = AK[(this.vurus / 3 | 0) % AK.length], b = this.vurus % 3, sp = .52 / this.hizK, dt2 = (1 - this.hizK) * -3; const v = this.muzik; if (b === 0) { this.ses(hz(ad[0] + dt2), this.sonra, 2.2 / this.hizK, .16 * v, 'triangle', null, this.bM); } else { this.kutu(ad[b] + 12 + dt2, this.sonra, .055 * v, 1.4); this.kutu(ad[b + 1] + 12 + dt2, this.sonra + .02, .05 * v, 1.4); } if (b === 0 && Math.random() < .3) this.kutu(ad[1 + (Math.random() * 3 | 0)] + 24 + dt2, this.sonra + sp * .5, .035 * v, 1.8); this.vurus++; this.sonra += sp; }
    if (this.muzik <= .01) this.sonra = Math.max(this.sonra, t + .1);
  }
  ninni(i, v = .3) { if (!this.ac) return; const m = NINNI[i % NINNI.length][0], t = this.ac.currentTime + .01; this.kutu(m, t, v, 2.8); this.kutu(m + 12, t, v * .4, 2); if (i % 3 === 0) { const ad = AK[(i / 3 | 0) % AK.length]; this.ses(hz(ad[0]), t, 2.4, v * .5, 'triangle', null, this.bM); this.ses(hz(ad[1]), t, 2.2, v * .2, 'sine', null, this.bM); this.ses(hz(ad[2]), t, 2.2, v * .2, 'sine', null, this.bM); } }
}
