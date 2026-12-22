// Bütün sesler burada üretilir; hiç kayıt yok. Eski hâllerin her hareketi, o koşunun çalgısıyla bir nota olur.
const BPM = 172, S16 = 60 / BPM / 4;
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MIN = [{ r: 38, n: [50, 57, 60, 64, 65, 69, 72, 76] }, { r: 34, n: [50, 53, 57, 60, 65, 69, 72, 74] }, { r: 41, n: [48, 53, 57, 60, 64, 67, 69, 72] }, { r: 36, n: [48, 52, 55, 62, 64, 67, 72, 74] }];
const MAJ = [{ r: 38, n: [50, 57, 62, 64, 66, 69, 74, 78] }, { r: 35, n: [50, 54, 59, 62, 66, 69, 74, 78] }, { r: 43, n: [50, 55, 59, 62, 66, 71, 74, 79] }, { r: 33, n: [49, 52, 57, 61, 64, 69, 73, 76] }];
// FM çalgıları: [oran, indis, sönüm, taşıyıcı, kazanç, oktav]
const INS = [null, [3, 1.2, 0.35, 'sine', 0.3, 12], [3.51, 3.2, 1.3, 'sine', 0.2, 12], [1, 1.5, 0.28, 'triangle', 0.34, 0], [2, 4, 0.22, 'square', 0.085, 12], [7, 1.1, 0.9, 'sine', 0.22, 12], [1.005, 2.4, 0.5, 'sawtooth', 0.09, 0], [4, 2.2, 0.7, 'sine', 0.22, 0], [2.01, 1.2, 1.1, 'triangle', 0.24, 12], [2, 2, 0.6, 'triangle', 0.36, 12]];

export class Audio {
  constructor() { this.on = false; this.lv = 0; this.mode = 'title'; this.mute = false; }
  start() {
    if (this.on) { this.c.resume(); return; }
    const c = (this.c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })); this.on = true;
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; cmp.attack.value = 0.004; cmp.release.value = 0.16;
    this.master = G(0.8, c.destination); cmp.connect(this.master); this.tape = c.createBiquadFilter(); this.tape.type = 'lowpass'; this.tape.frequency.value = 20000; this.tape.connect(cmp);
    this.mus = G(0.8, this.tape); this.sfx = G(0.9, cmp); this.duck = G(1, this.mus);
    const n = c.sampleRate * 2.6, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * t); d[i] = lp * Math.pow(1 - t, 2.8); } }
    const rv = c.createConvolver(); rv.buffer = ir; this.rev = G(0.55); this.rev.connect(rv); rv.connect(this.tape);
    this.dly = c.createDelay(1); this.dly.delayTime.value = S16 * 3; const fb = G(0.36, this.dly); const df = c.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 1700; df.Q.value = 0.5; this.dly.connect(df); df.connect(fb); df.connect(this.mus); this.dl = G(0.35, this.dly);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.nb = nb;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.3; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = G(0, this.sfx); s.connect(b); b.connect(g); s.start(); return { g: g.gain, f: b.frequency }; };
    this.wind = loop('bandpass', 600, 0.8); this.sea = loop('lowpass', 380, 0.3); this.rainN = loop('highpass', 2600, 0.2); this.roar = loop('lowpass', 90, 0.9);
    this.step = 0; this.next = c.currentTime + 0.08; this.t0 = this.next;
  }
  chord() { return (this.maj ? MAJ : MIN)[(this.step >> 5) & 3]; }
  q16() { const t = this.c.currentTime + 0.012; return this.t0 + Math.ceil((t - this.t0) / S16) * S16; }
  env(g, t, a, v, d) { g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(v, t + a); g.exponentialRampToValueAtTime(0.0001, t + a + d); }
  fm(i, m, t, vel, pan = 0, wet = 0.5) {
    const c = this.c, I = INS[i], f = mf(m + I[5]), o = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createStereoPanner();
    o.type = I[3]; o.frequency.value = f; mo.frequency.value = f * I[0]; mg.gain.setValueAtTime(f * I[1], t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + I[2] * 0.7); mo.connect(mg); mg.connect(o.frequency); this.env(g.gain, t, 0.003, I[4] * vel, I[2]); p.pan.value = Math.max(-1, Math.min(1, pan)); o.connect(g); g.connect(p); p.connect(this.mus);
    const s = c.createGain(); s.gain.value = wet; p.connect(s); s.connect(this.rev); s.connect(this.dl); o.start(t); mo.start(t); const e = t + I[2] + 0.1; o.stop(e); mo.stop(e);
  }
  osc(type, f0, f1, t, d, v, to, a = 0.003) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + d); this.env(g.gain, t, a, v, d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + 0.05 + a); }
  noise(type, f0, f1, q, t, d, v, to, pan = 0, a = 0.002) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d + a); this.env(g.gain, t, a, v, d); p.pan.value = pan; s.connect(b); b.connect(g); g.connect(p); p.connect(to); s.start(t, Math.random()); s.stop(t + d + a + 0.05); }
  pad(ch, t, d, v) { const c = this.c, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(this.maj ? 700 : 340, t); f.frequency.linearRampToValueAtTime(this.maj ? 2600 : 900, t + d * 0.6); f.frequency.linearRampToValueAtTime(400, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d * 1.12); f.connect(g); g.connect(this.duck); g.connect(this.rev); for (const [i, m] of [ch.n[0], ch.n[1], ch.n[3], ch.n[4]].entries()) for (const k of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m); o.detune.value = k + i; o.connect(f); o.start(t); o.stop(t + d * 1.15); } }
  // zamanlayıcı
  tick() {
    if (!this.on || this.c.state !== 'running') return; const c = this.c; if (this.next < c.currentTime - 0.3) { const k = Math.ceil((c.currentTime + 0.05 - this.t0) / S16); this.next = this.t0 + k * S16; this.step = k; }
    while (this.next < c.currentTime + 0.12) { this.seq(this.step, this.next); this.step++; this.next += S16; }
  }
  seq(i, t) {
    const L = this.lv, s = i & 15, ch = this.chord(), b32 = i & 31, m = this.mode;
    if (m === 'mute') return;
    if (m === 'title') { if (b32 === 0) this.pad(ch, t, S16 * 32, 0.05); if (s % 6 === 0 && ((i * 7) % 5) < 3) this.fm(2, ch.n[(i * 5) % 8], t, 0.35, Math.sin(i), 0.9); return; }
    if (m === 'hush') { if (b32 === 0) this.osc('sine', mf(26), mf(26), t, S16 * 30, 0.35, this.mus, 0.6); return; }
    const fin = m === 'final';
    if (b32 === 0) this.pad(ch, t, S16 * 32, fin ? 0.1 : 0.055);
    // bas
    const bp = L >= 6 ? [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1] : L >= 3 ? [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0] : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    if (bp[s]) { const f = mf(ch.r + (L >= 5 && (s === 6 || s === 14) ? 12 : 0)), g = c2(this, 'lowpass', 160 + L * 90 + (fin ? 700 : 0), 6); this.osc('sawtooth', f, f * 0.995, t, 0.14, 0.24, g); this.osc('sine', f, f, t, 0.16, 0.34, this.duck); }
    // vurmalılar
    if ((L >= 2 && s % 4 === 0) || (L === 1 && s === 0) || (L >= 7 && s === 14)) { this.osc('sine', 165, 42, t, 0.2, L >= 2 ? 0.85 : 0.5, this.mus); this.noise('highpass', 3000, 3000, 0.3, t, 0.012, 0.16, this.mus); const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.45, t); g.linearRampToValueAtTime(1, t + 0.17); }
    if (L >= 4 && (s === 4 || s === 12)) { this.noise('bandpass', 1900, 1300, 0.7, t, 0.15, 0.42, this.mus); this.osc('triangle', 230, 150, t, 0.09, 0.22, this.mus); }
    if (s % 4 === 2 || (L >= 5 && s % 2 === 1)) this.noise('highpass', 8200, 9500, 0.8, t, s % 4 === 2 ? 0.05 : 0.022, s % 4 === 2 ? 0.13 : 0.06, this.mus, s % 4 === 2 ? 0.15 : -0.25);
    if (L >= 7 && b32 >= 26) this.osc('sine', 200 - (b32 - 26) * 18, 60, t, 0.18, 0.4, this.mus);
    // arpej
    if (L >= 3) { const k = [0, 2, 4, 6, 3, 5, 7, 4][(i >> 0) & 7]; if (L >= 6 || s % 2 === 0) this.fm(L >= 6 ? 3 : 1, ch.n[k], t, fin ? 0.42 : 0.2 + L * 0.015, Math.sin(i * 0.4) * 0.6, 0.35); }
    if (fin && s % 8 === 0) this.fm(8, ch.n[[7, 6, 4, 5][(i >> 3) & 3]], t, 0.7, 0, 0.9);
  }
  // hareket → nota. Aynı yerde yapılan aynı hareket hep aynı basamağı çalar.
  move(k, type, x, pan, vol) {
    if (!this.on) return; const n = this.chord().n, t = this.q16(), h = Math.floor(x / 37);
    if (type === 'jump') this.fm(k, n[2 + (h % 4)], t, vol, pan);
    else if (type === 'djump') { this.fm(k, n[4 + (h % 4)], t, vol, pan); this.fm(k, n[3 + (h % 4)] + 12, t + S16, vol * 0.7, pan); }
    else if (type === 'dash') for (let i = 0; i < 3; i++) this.fm(k, n[(h + i * 2) % 8], t + i * S16 * 0.5, vol * 0.6, pan);
    else if (type === 'bounce') for (let i = 0; i < 5; i++) this.fm(k, n[i + 2], t + i * S16, vol * 0.7, pan);
    else if (type === 'land') this.fm(k, n[h % 3] - 12, t, vol * 0.45, pan, 0.2);
    else if (type === 'skip') { this.fm(k, n[5], t, vol * 0.6, pan); this.fm(k, n[7], t + S16 * 2, vol * 0.5, pan); }
  }
  // oyuncunun anlık sesleri
  hit(type, p = 1) {
    if (!this.on) return; const t = this.c.currentTime, X = this.sfx, N = (...a) => this.noise(...a);
    if (type === 'jump') N('bandpass', 500, 1500, 1.2, t, 0.1, 0.22, X); else if (type === 'djump') N('bandpass', 800, 2800, 1.6, t, 0.16, 0.25, X);
    else if (type === 'dash') { N('bandpass', 3200, 420, 0.9, t, 0.32, 0.6, X); this.osc('sawtooth', 190, 60, t, 0.2, 0.12, X); }
    else if (type === 'land') { this.osc('sine', 130, 50, t, 0.08, 0.35 * (0.3 + p), X); N('lowpass', 900, 200, 0.5, t, 0.06, 0.28 * (0.3 + p), X); }
    else if (type === 'dive') N('bandpass', 1800, 500, 2, t, 0.2, 0.25, X);
    else if (type === 'bounce') { this.osc('sine', 150, 620, t, 0.2, 0.4, X); N('lowpass', 1400, 500, 0.5, t, 0.2, 0.3, X); }
    else if (type === 'skip' || type === 'drown') { N('lowpass', 3600, 260, 0.4, t, type === 'skip' ? 0.3 : 0.9, 0.7, X); N('highpass', 4000, 1800, 0.4, t + 0.03, 0.3, 0.2, X); }
    else if (type === 'pass') { N('bandpass', 2600, 380, 1.4, t, 0.3, 0.7, X, p * 0.7, 0.03); }
    else if (type === 'graze') { N('bandpass', 5200, 900, 2.4, t, 0.35, 0.7, X, p * 0.5); this.fm(2, this.chord().n[7] + 12, t, 0.8, p * 0.4, 0.9); }
    else if (type === 'over') { this.fm(9, this.chord().n[4], t, 0.7); this.fm(9, this.chord().n[6], t + S16, 0.7); }
    else if (type === 'crash') { N('highpass', 5200, 900, 0.5, t, 0.4, 0.7, X); this.osc('sawtooth', 300, 28, t, 0.5, 0.4, X); }
    else if (type === 'lamp') { const n = (this.maj ? MAJ : MIN)[0].n; for (let i = 0; i < 5; i++) this.fm(2, n[i + 2], t + i * 0.06, 0.8, 0, 1); this.osc('sine', 60, 38, t, 1.4, 0.6, X); N('lowpass', 300, 3200, 0.5, t, 1.1, 0.24, X, 0, 0.12); }
    else if (type === 'thunder') { N('lowpass', 900, 60, 0.3, t, 2.6, 1.1 * p, X, 0, 0.02); this.osc('sine', 62, 24, t, 1.8, 0.5 * p, X); }
    else if (type === 'horn') { for (const m of [38, 45, 50]) this.osc('sawtooth', mf(m), mf(m), t, 2.2, 0.06 * p, c2(this, 'lowpass', 700, 0.8), 0.15); }
  }
  rewind(d) { if (!this.on) return; const t = this.c.currentTime, f = this.tape.frequency; f.cancelScheduledValues(t); f.setValueAtTime(12000, t); f.exponentialRampToValueAtTime(220, t + 0.08); f.setValueAtTime(260, t + d); f.exponentialRampToValueAtTime(20000, t + d + 0.35); this.noise('bandpass', 300, 4200, 3, t + 0.03, 0.05, 0.6, this.sfx, 0, d); this.osc('sawtooth', 70, 760, t + 0.02, d, 0.16, this.sfx, 0.05); }
  ambient(speed, storm, tide, flood) { if (!this.on) return; const t = this.c.currentTime, k = 0.08; const s = Math.max(0, Math.min(1.4, (speed - 14) / 48)); this.wind.g.setTargetAtTime(s * s * 0.3 + storm * 0.05, t, k); this.wind.f.setTargetAtTime(380 + s * 1300, t, k); this.sea.g.setTargetAtTime(0.13 + storm * 0.14, t, 0.4); this.rainN.g.setTargetAtTime(storm * 0.085, t, 0.4); this.roar.g.setTargetAtTime(flood, t, 0.25); }
  setMute(m) { this.mute = m; if (this.on) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.c.currentTime, 0.03); }
}
function c2(A, type, f, q) { const b = A.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(A.duck); return b; }
