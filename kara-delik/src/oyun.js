// Oyunun durumu ve fiziği: kara delik, eşyalar, girdi, kamera.
import { THREE, W, B, WARP, clamp, lerp, sstep, damp, rng, distMat, ODA } from './cekirdek.js';
import { Cizim } from './cizim.js';
import { evKur, MASA_Y } from './ev.js';
import { Kedi } from './kedi.js';
import { Arayuz, uiMat, rr } from './arayuz.js';
import { Ses } from './ses.js';
import { FONT, ELYAZI } from './doku.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
export const BAS = V(0, 1.12, .7), KUTUDA = V(0, .87, .7);

export class Oyun {
  constructor(canvas) {
    this.canvas = canvas; this.cz = new Cizim(canvas); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .05, 160);
    this.D = evKur(this.scene); this.ui = new Arayuz(); this.ui.kur(); this.ses = new Ses(); this.t = 0; this.gt = 0; this.r = rng(1234);
    this.h = { pos: KUTUDA.clone(), v: V(), hedef: KUTUDA.clone(), R: .0, Rt: .0, Rv: 0, K: 0, gulp: 0, cok: 0, axis: V(0, 1, 0), disk: 0, diskT: 0, heat: .18, heatT: .18, em: 0, emT: 0, mir: 0, mirT: 0, ug: 1, spin: 2.4, merak: V(), yay: 7, sal: 1, tilt: 0, rim: .55, px: V(), inner: 0, sok: 0 };
    this.kam = { p: V(0, 1.75, 4.4), l: V(0, .95, .7), f: 32, tp: V(0, 1.75, 4.4), tl: V(0, .95, .7), tf: 32, k: 1.8, sars: 0, par: 1, on: true };
    this.inp = { x: 0, y: 0, nx: 0, ny: 0, bas: false, var: false, tus: [], hiz: 0 };
    this.dur = false; this.durT = 0; this.oto = false; this.reachK = 4.4; this.sevT = 0; this.kontrol = 'yok'; this.kopma = 0; this.sonYeme = 0; this.kg = .003;
    this.log = { basla: performance.now(), yenen: [], sevme: 0, kurtarma: 0, terk: 0, duraklat: 0, harf: [], kayit: [], tuslar: 0, ad: '', ilk: null }; this.kayitta = false;
    this.co = []; this.og = {}; this.alt = { t: 0, bitis: 0 }; this.isikT = { hedef: null };
    this.kedi = new Kedi(this.D.mat, distMat); this.scene.add(this.kedi.g); this.kedi.g.position.set(-1.72, .505, -1.62); this.kedi.g.rotation.y = .45;
    const km = uiMat({ map: this.D.atlas.tex }); km.uniforms.uTex.value = 2; this.kediU = new Kedi(km, null); this.kediU.g.visible = false; this.kediU.disOlcek = true; this.ui.scene.add(this.kediU.g); this.kediU.g.traverse(m => m.renderOrder = 5);
    this.parcaKur(); this.tasmaKur(); this.arayuzKur(); this.isikSifir();
    // ikram kurabiyeleri
    this.ek = []; const k0 = this.D.by.kurabiye1; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(k0.mesh.geometry, this.D.mat); m.castShadow = true; m.frustumCulled = false; m.visible = false; m.customDistanceMaterial = distMat; this.scene.add(m); this.ek.push({ id: 'ek' + i, ek: true, ad: 'kurabiye', kg: .018, gain: .0015, c: '#d99a4e', ses: 'citir', mesh: m, home: V(0, 2.5, .7), hq: new THREE.Quaternion(), s: 1, r: .055, hy: .01, need: 0, st: 'yendi', v: V(), w: V(), t: 0 }); }
    this.golge = 0; this.yerles();
  }
  isikSifir() { const D = this.D; const l = D.by.lamba; this.lambaP = l.home.clone().add(V(0, .1, 0)); D.isik.position.copy(this.lambaP); this.ay = { yari: .55, isik: 5.5, soba: 2.2, direk: 14, ic: 3.4, ay: .5, renk: new THREE.Color('#ffb566') }; }
  yerles() { const w = innerWidth, h = innerHeight; let d = Math.min(devicePixelRatio || 1, 1.75); if (w * h * d * d > 5.2e6) d = Math.sqrt(5.2e6 / (w * h)); const mp = w * h * d * d; if (!this.olcekUst) { this.olcekUst = 1; this.cz.scale = Math.min(1, Math.sqrt(2.1e6 / mp)); this.olcekUst = this.cz.scale; } this.cz.resize(w, h, d); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.ui.boyut(w, h); this.D.yildizU.uPx.value = this.D.karU.uPx.value = h * d * this.cz.scale / 900; }

  // ---------- parçacık: yutulan şeyin tozu diske sarılır (tamamı GPU'da)
  parcaKur() {
    const n = this.pn = 2400, g = new THREE.BufferGeometry(); const a = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); g.setAttribute(k, b); return b; }; a('position', 3); a('aC', 3); a('aT', 3).array.fill(-99); this.pg = g; this.pi = 0;
    this.pu = { uTime: W.uTime, uHole: W.uHole, uAxis: W.uAxis, uR: { value: .1 }, uPx: { value: 600 } };
    this.pm = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.pu, vertexShader: `attribute vec3 aC, aT; uniform float uTime, uR, uPx; uniform vec3 uHole, uAxis; varying vec3 vC; void main(){ float t=(uTime-aT.x)/aT.y; if(t<0.||t>1.){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; return; } vec3 d=position-uHole; float hh=dot(d,uAxis); vec3 f=d-uAxis*hh; float l=length(f); vec3 e=f/max(l,1e-4); vec3 e2=cross(uAxis,e); float k=1.-pow(t,1.6); float rr=mix(uR*.9,l,k*k); float an=t*t*(5.+aT.z*6.); vec3 p=uHole+(e*cos(an)+e2*sin(an))*rr+uAxis*hh*k*k*k; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(uPx*uR*(.05+.07*aT.z)/-mv.z,1.2,16.); vC=aC*smoothstep(0.,.1,t)*smoothstep(1.,.75,t); }`, fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.0,d)*1.6,1.); }` })); this.pm.frustumCulled = false; this.scene.add(this.pm);
  }
  toz(p, renk, n, yay, sure = 1.3) { const g = this.pg, P = g.attributes.position, Q = g.attributes.aC, T = g.attributes.aT, r = Math.random; const c = new THREE.Color(renk); for (let i = 0; i < n; i++) { const k = this.pi++ % this.pn; P.setXYZ(k, p.x + (r() - .5) * yay, p.y + (r() - .5) * yay, p.z + (r() - .5) * yay); const b = .5 + r(); Q.setXYZ(k, c.r * b, c.g * b, c.b * b); T.setXYZ(k, W.uTime.value + r() * .25, sure * (.6 + r() * .7), r()); } P.needsUpdate = Q.needsUpdate = T.needsUpdate = true; }

  // ---------- tasma
  tasmaKur() { const b = new B(); b.tor(1, .1, { e: [Math.PI / 2, 0, 0], c: '#c22f28', m: [.55, 0, 0], n: 56, nr: 10, s: [1, 1, 1.5] }).tor(.16, .035, { p: [0, -.22, 1.05], c: '#e4c263', m: [.3, .8, 0], n: 18 }).box(1.5, .84, .08, { p: [0, -.76, 1.1], r: .035, tf: { pz: 'isim', nz: 'isim' }, c: '#e4c263', m: [.35, .5, .04], seg: [6, 4, 1] }); this.tasma = new THREE.Mesh(b.build(), this.D.mat); this.tasma.frustumCulled = false; this.tasma.visible = false; this.tasma.castShadow = true; this.tasma.customDistanceMaterial = distMat; this.scene.add(this.tasma); this.tasmaR = .098; this.isimYaz(''); }
  isimYaz(ad) { const { canvas, R, tex } = this.D.atlas; const [x, y, w, h] = R.isim, g = canvas.getContext('2d'); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#ecc968'; g.fillRect(x, y, w, h); g.strokeStyle = '#8a6420'; g.lineWidth = 5; rr(g, x + 9, y + 9, w - 18, h - 18, 16); g.stroke(); g.fillStyle = '#4a2f10'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 74; do { g.font = `800 ${px}px ` + FONT; px -= 4; } while (g.measureText(ad).width > w - 44 && px > 16); g.fillText(ad, x + w / 2, y + h / 2 + 5); g.restore(); tex.needsUpdate = true; }

  // ---------- arayüz
  arayuzKur() {
    const u = this.ui, K = () => u.k; const yazi = (g, s, x, y, px, c, al = 'center', w = 700) => { g.font = `${w} ${px}px ` + FONT; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
    const zem = (g, w, h, r, a, b) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; rr(g, 3.5, 3.5, w - 7, h - 7, r - 3); g.stroke(); };
    const O = this.og; const ek = (id, o) => O[id] = Object.assign(u.ekle({ hedefGor: 0, gor: 0, ...o }), { id });
    ek('kilo', { w: 236, h: 66, r: 20, d: 12, yan: '#a8895a', on: '#fbeecb', yer: (w, h) => [-w / 2 + 24 + 118 * K(), h / 2 - 22 - 33 * K()], draw: (g, w, h) => { zem(g, w, h, 20, '#fff6e0', '#f3e0b8'); yazi(g, this.log.ad || 'Adsız', 20, 24, 21, '#7a3a22', 'left', 800); yazi(g, this.kiloYaz(), 20, 47, 18, '#a0562c', 'left', 600); g.fillStyle = '#1a1218'; g.beginPath(); g.arc(w - 36, h / 2, 13, 0, 7); g.fill(); g.strokeStyle = '#e8862c'; g.lineWidth = 4; g.beginPath(); g.ellipse(w - 36, h / 2, 24, 6, -.2, 0, 7); g.stroke(); g.fillStyle = '#1a1218'; g.beginPath(); g.arc(w - 36, h / 2, 13, Math.PI * .97, Math.PI * 1.93); g.fill(); } });
    ek('aclik', { w: 220, h: 20, r: 10, d: 9, yan: '#4a2a22', on: '#4a2a22', yer: (w, h) => [0, h / 2 - 34 * K()] }); O.aclik.mat.uniforms.uFW.value = 208; O.aclik.mat.uniforms.uTex.value = 0; O.aclik.dolu = 0;
    ek('ses', { w: 58, h: 58, r: 29, d: 14, yan: '#1f5a56', on: '#2f8a82', yer: (w, h) => [w / 2 - 24 - 29 * K() - 70 * K(), h / 2 - 22 - 29 * K()], click: () => { this.ses.ac_(); this.ses.kapali = !this.ses.kapali; O.ses.ciz(); }, draw: (g, w, h) => { zem(g, w, h, 29, '#4fb0a5', '#2f8a82'); g.fillStyle = '#fff6e0'; g.beginPath(); g.moveTo(16, 24); g.lineTo(23, 24); g.lineTo(32, 16); g.lineTo(32, 42); g.lineTo(23, 34); g.lineTo(16, 34); g.fill(); g.strokeStyle = '#fff6e0'; g.lineWidth = 3.4; g.lineCap = 'round'; if (this.ses.kapali) { g.beginPath(); g.moveTo(38, 24); g.lineTo(46, 34); g.moveTo(46, 24); g.lineTo(38, 34); g.stroke(); } else { g.beginPath(); g.arc(33, 29, 7, -.8, .8); g.stroke(); g.beginPath(); g.arc(33, 29, 13, -.8, .8); g.stroke(); } } });
    ek('durak', { w: 58, h: 58, r: 29, d: 14, yan: '#1f4260', on: '#3a6e96', yer: (w, h) => [w / 2 - 24 - 29 * K(), h / 2 - 22 - 29 * K()], click: () => this.duraklat(), draw: (g, w, h) => { zem(g, w, h, 29, '#5e98c2', '#3a6e96'); g.fillStyle = '#fff6e0'; if (this.dur) { g.beginPath(); g.moveTo(23, 17); g.lineTo(42, 29); g.lineTo(23, 41); g.fill(); } else { rr(g, 19, 17, 7, 24, 2.5); g.fill(); rr(g, 32, 17, 7, 24, 2.5); g.fill(); } } });
    ek('besle', { w: 148, h: 60, r: 22, d: 18, yan: '#a35e10', on: '#eda432', yer: (w, h) => [-80 * K(), -h / 2 + 26 + 30 * K()], click: () => this.besle(), draw: (g, w, h) => { zem(g, w, h, 22, '#ffc65a', '#ea9d2a'); g.fillStyle = '#b8702a'; g.beginPath(); g.arc(34, 30, 14, 0, 7); g.fill(); g.fillStyle = '#5a2c12'; for (const [x, y] of [[29, 25], [39, 27], [33, 36], [41, 36]]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } yazi(g, 'Besle', 94, 33, 25, '#5a2c12', 'center', 800); } });
    ek('sev', { w: 148, h: 60, r: 22, d: 18, yan: '#8a2436', on: '#d9566a', yer: (w, h) => [80 * K(), -h / 2 + 26 + 30 * K()], click: () => this.sev(true), draw: (g, w, h) => { zem(g, w, h, 22, '#f08090', '#d24a60'); g.fillStyle = '#fff1ea'; g.beginPath(); g.moveTo(34, 42); g.bezierCurveTo(12, 28, 20, 14, 34, 23); g.bezierCurveTo(48, 14, 56, 28, 34, 42); g.fill(); yazi(g, 'Sev', 92, 33, 25, '#fff1ea', 'center', 800); } });
    for (const k in O) O[k].s = 1;
  }
  kiloYaz() { const k = this.kg; const f = (x, n = 0) => x.toLocaleString('tr-TR', { maximumFractionDigits: n }); if (k < 1) return f(k * 1000) + ' gram'; if (k < 1000) return f(k, 1) + ' kilo'; if (k < 1e7) return f(k / 1000, 1) + ' ton'; return 'tartı kırıldı'; }
  kiloCiz() { const o = this.og.kilo, s = this.kiloYaz() + this.log.ad; if (o.son !== s && this.t - (o.sonT || -9) > .12 && o.st !== 'yendi') { o.son = s; o.sonT = this.t; o.ciz(); } }
  goster(...ids) { for (const i of ids) this.og[i].hedefGor = 1; }
  duraklat() { if (this.kontrol === 'yok') return; this.dur = !this.dur; this.durT = 0; this.og.durak.ciz(); if (this.dur) { this.log.duraklat++; this.ui.yazi.yaz('Duraklatıldı', { px: 46 * this.ui.k, grup: 'dur', hiz: 60, y: this.ui.h * .16 }); } else this.ui.yazi.sil('dur'); }
  besle() { if (!['el', 'gez'].includes(this.kontrol)) return; const P = this.ek.find(p => p.st === 'yendi'); if (!P) return; P.st = 'ucus'; P.t = 0; P.ikram = true; P.mesh.visible = true; P.mesh.scale.setScalar(1); const h = this.h; P.mesh.position.set(h.pos.x + (this.r() - .5) * .5, h.pos.y + .75 + h.R * 3, h.pos.z + .1); P.v.set(0, -.2, 0); P.w.set(2, 3, 1); }
  sev(dugme) { if (!['el', 'gez'].includes(this.kontrol)) return; this.log.sevme++; this.sevT = 1.6; this.h.sok += .25; if (!this.sevdi) { this.sevdi = 1; this.soyle('Mırıldanıyor. Kılavuzda bundan söz edilmiyor.', 3); } else if (this.sevdi == 1 && this.log.sevme > 8) { this.sevdi = 2; this.soyle('Bağlanıyorsun. Üçüncü madde buydu.', 3); } }

  // ---------- altyazı
  soyle(s, sure, o = {}) { const y = this.ui.yazi; y.sil('alt'); const k = this.ui.k; const r = y.yaz(s, { px: (o.delik ? 38 : 25) * k, y: o.y ?? (-this.ui.h / 2 + (this.og.sev.st === 'yendi' ? 96 : this.kediU.g.visible ? 240 : 146) * k), en: Math.min(this.ui.w * .86, 760 * k), s: o.delik ? 1 : 0, c: o.c || (o.delik ? '#ffd9a0' : '#fff3da'), hiz: o.hiz || (o.delik ? 17 : 42), sal: o.delik ? 1.3 * k : 0, grup: 'alt', bas: .05 }); this.alt.t = this.t; this.alt.bitis = this.t + r.sure + (sure ?? Math.max(2, s.length * .055)); this.alt.harf = r.harf; if (o.delik) for (const h of r.harf) if (h.i % 3 === 0) this.sirala(h.g, () => this.ses.olay('harf')); return r.sure + (sure ?? Math.max(1.6, s.length * .05)); }
  sirala(t, f) { (this.is = this.is || []).push({ t: this.t + t, f }); }
  espri(P) { if (P.de && this.t > this.espriT || !this.espriT && P.de) { let s = P.de; if (P.id === 'saat') { const d = new Date(); s = `Duvar saatini yedi. Saat hâlâ ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}. İçeride.`; } this.soyle(s, 2.6); this.espriT = this.t + 2.5; } }

  // ---------- yeme
  yendi(P) {
    P.st = 'yendi'; P.mesh.visible = false; const h = this.h; this.log.yenen.push({ id: P.id, ad: P.ad, t: this.gt, ek: !!P.ek }); if (!this.log.ilk && !P.ek) this.log.ilk = { id: P.id, ad: P.ad, t: this.gt };
    h.Rt += P.gain; h.sok += .5; this.kg += P.kg; this.sonYeme = this.gt; this.cz.addDiet(P.c); this.ses.sonraki(); this.ses.olay('yut', { r: h.R }); if (P.isi) h.heatT += P.isi; h.heatT = Math.min(.92, h.heatT + .006); if (h.diskT > .001) h.diskT = Math.min(1.25, h.diskT + .012); h.spinT = 1; if (this.r() < .16) this.sirala(.6, () => this.ses.olay('gegir', { r: h.R })); this.espri(P); this.onYedi && this.onYedi(P);
  }
  propAdim(P, dt) {
    const h = this.h, m = P.mesh, D = this.D; P.t += dt;
    switch (P.st) {
      case 'dur': if (P.on) { const s = D.by[P.on]; if (s && (s.st === 'yendi' || s.st === 'ye' || s.st === 'ucus')) { P.st = 'dus'; P.t = 0; P.v.set((this.r() - .5) * .5, .2, (this.r() - .5) * .5); P.w.set(this.r() * 3, this.r() * 3, this.r() * 3); break; } }
        if (this.oto && !P.kilit && this.uygun(P) && this.gt > (this.siraT || 0) && m.position.distanceTo(h.pos) < this.reach() + P.r * .55) { P.st = 'sars'; P.t = 0; this.siraT = this.gt + (this.siraAra ?? .3); this.ses.olay(P.ses); this.onSars && this.onSars(P); } break;
      case 'sars': { const d = P.diren || .32, k = Math.min(1, P.t / d); const g = .012 * (1 + P.r) * (P.diren ? k * 2 : 1); m.position.set(P.home.x + (this.r() - .5) * g, P.home.y + (this.r() - .5) * g, P.home.z + (this.r() - .5) * g); if (P.t > d) { P.st = 'ucus'; P.t = 0; P.v.set(0, 0, 0); P.w.set((this.r() - .5) * 4, (this.r() - .5) * 4, (this.r() - .5) * 4).multiplyScalar(1 / (1 + P.r * 2)); if (P.diren) this.ses.olay('cam'); } break; }
      case 'dus': { P.v.y -= 9 * dt; m.position.addScaledVector(P.v, dt); this.don(m, P.w, dt); const fl = Math.max(.012, P.hy); if (m.position.y < fl && this.D.zemin.gone < 40) { m.position.y = fl; if (P.v.y < -.6) { P.v.y *= -.28; P.w.multiplyScalar(.5); if (!P.sesli) { P.sesli = 1; this.ses.olay(P.ses === 'cam' ? 'cam' : 'tahta'); } } else P.v.y = 0; P.v.x *= Math.exp(-3 * dt); P.v.z *= Math.exp(-3 * dt); P.w.multiplyScalar(Math.exp(-5 * dt)); } if (P.t > .7 && this.oto && this.uygun(P) && this.gt > (this.siraT || 0) && m.position.distanceTo(h.pos) < this.reach() + P.r) { P.st = 'ucus'; P.t = 0; this.siraT = this.gt + (this.siraAra ?? .3) * .5; } break; }
      case 'geri': m.position.lerp(P.home, 1 - Math.exp(-9 * dt)); m.quaternion.slerp(P.hq, 1 - Math.exp(-9 * dt)); if (m.position.distanceTo(P.home) < .004) { m.position.copy(P.home); m.quaternion.copy(P.hq); P.st = 'dur'; } break;
      case 'tut': { _a.copy(this.elP); const d = _a.distanceTo(h.pos); const yk = .13 + h.R * 1.9; const c = sstep(yk * 2.4, yk, d); _a.lerp(h.pos, c * .25); _b.copy(m.position); m.position.lerp(_a, 1 - Math.exp(-16 * dt)); P.v.copy(m.position).sub(_b).divideScalar(Math.max(dt, .001)); _q.setFromEuler(new THREE.Euler(clamp(-P.v.y * .3 + .35, -.6, .8), P.t * .6, clamp(-P.v.x * .4, -.7, .7))); m.quaternion.slerp(_q, 1 - Math.exp(-8 * dt)); h.emT = Math.max(h.emT, c * .8); if (m.position.distanceTo(h.pos) < yk + P.r * .5) { this.tutulan = null; this.yeBasla(P); this.ses.olay(P.ses); } break; }
      case 'ucus': { _a.copy(h.pos).sub(m.position); const d = _a.length(); _a.divideScalar(d); const f = (3 + 20 * h.R / (d + .2)) * Math.min(1.6, .3 + P.t * 1.6); _b.crossVectors(h.axis, _a); P.v.addScaledVector(_a, f * dt).addScaledVector(_b, f * .3 * dt); P.v.multiplyScalar(Math.exp(-1.3 * dt)); m.position.addScaledVector(P.v, dt); this.don(m, P.w, dt); if (d < h.K * 1.3 + P.r * .85 + .03 || P.t > 5) this.yeBasla(P); break; }
      case 'ye': { const T = P.T, u = clamp(P.t / T); const k = u * u; _a.copy(P.of).multiplyScalar(1 - k); _a.applyAxisAngle(h.axis, u * u * 3.4); m.position.copy(h.pos).add(_a); const son = Math.min(1, h.R * .7 / P.r); m.scale.setScalar(P.s * lerp(1, son, sstep(.15, .95, u))); this.don(m, P.w, dt); h.gulp = Math.max(h.gulp, Math.sin(u * Math.PI) * Math.min(P.r * .42, h.R * 1.6)); h.emT = Math.max(h.emT, 1 - u * .5); if (P.t - dt < T * .3 && P.t >= T * .3) this.toz(m.position, P.c, 26 + Math.min(60, P.r * 60) | 0, P.r * 1.3); if (u >= 1) this.yendi(P); break; }
    }
  }
  yeBasla(P) { P.mesh.frustumCulled = false; P.st = 'ye'; P.t = 0; P.T = .42 + Math.min(.8, P.r * .5); P.of = P.mesh.position.clone().sub(this.h.pos); if (P.w.lengthSq() < .1) P.w.set((this.r() - .5) * 6, (this.r() - .5) * 6, 2); }
  don(m, w, dt) { const l = w.length(); if (l > .001) { _q.setFromAxisAngle(_d.copy(w).divideScalar(l), l * dt); m.quaternion.premultiply(_q); } }
  uygun(P) { return P.need <= this.h.Rt + .002; }
  reach() { return this.h.R * this.reachK + .12; }

  // ---------- kara delik
  delikAdim(dt, rdt) {
    const h = this.h, W_ = W; h.Rv += (h.Rt - h.R) * 60 * dt + h.sok * h.Rt * 5 * dt * 10; h.sok = 0; h.Rv *= Math.exp(-7.5 * dt); h.R = Math.max(0, h.R + h.Rv * dt);
    h.em = damp(h.em, h.emT, 7, dt); h.emT = 0; h.gulp *= Math.exp(-6 * dt); h.disk = damp(h.disk, h.diskT, 1.6, dt); h.heat = damp(h.heat, h.heatT, 1.2, dt); this.sevT = Math.max(0, this.sevT - dt); h.mir = damp(h.mir, this.sevT > 0 ? 1 : h.mirT, 4, dt);
    // yaylı takip
    const t = this.t; _a.copy(h.hedef); _a.y += Math.sin(t * 1.35) * .018 * h.sal; _a.x += Math.sin(t * .83) * .012 * h.sal; _a.sub(h.pos); h.v.addScaledVector(_a, h.yay * dt * 2.2); h.v.multiplyScalar(Math.exp(-h.yay * .55 * dt)); h.pos.addScaledVector(h.v, dt);
    if (h.mir > .01) { h.pos.x += Math.sin(t * 150) * .0011 * h.mir * Math.min(1, h.R * 8); }
    // eksen: başını eğer gibi
    _b.copy(this.cam.position).sub(h.pos).setY(0).normalize(); _c.set(_b.z, 0, -_b.x); const tl = h.tilt = damp(h.tilt, clamp(h.merakX || 0, -1, 1) * .42 + Math.sin(t * .6) * .1, 3, dt); const f = h.egim ?? .24; _d.set(0, 1, 0).addScaledVector(_b, f + Math.sin(t * .47) * .035 + h.mir * .1).addScaledVector(_c, tl).normalize(); h.axis.lerp(_d, 1 - Math.exp(-5 * dt)).normalize();
    h.K = h.R * (1.1 + h.em * .25) + h.gulp; const K = Math.max(h.K, h.cok);
    W_.uHole.value.copy(h.pos); W_.uK.value = h.R > .002 ? K : h.cok; W_.uAxis.value.copy(h.axis); this.pu.uR.value = Math.max(.02, h.R); this.pu.uPx.value = this.cz.rs.height / (2 * Math.tan(this.cam.fov * Math.PI / 360));
    const H = this.cz.h; H.uR.value = h.gizli ? 0 : h.R * (1 + h.em * .06); H.uDisk.value = h.disk; H.uHeat.value = h.heat; H.uSpin.value = h.spin * (1 + h.em * .5); H.uT.value = W.uTime.value * 1.0; H.uRim.value = h.rim * (1 - Math.min(.8, h.disk * .8)) + h.mir * .35; H.uInner.value = h.inner; H.uOut.value = Math.min(h.ri * .78, lerp(3.6, 7.2, Math.min(1, h.disk)) + h.em * .6); H.uDietMix.value = h.diyet ?? .5; h.ri = damp(h.ri || 6.4, lerp(6.4, 11, sstep(.09, .3, h.Rt)), 1.5, dt); H.uRI.value = h.ri;
    // ekrandaki yeri
    h.px.copy(h.pos).project(this.cam); const d = this.cam.position.distanceTo(h.pos); h.prx = h.R / d / Math.tan(this.cam.fov * Math.PI / 360) * this.ui.h / 2; h.px.set(h.px.x * this.ui.w / 2, h.px.y * this.ui.h / 2, 0); const U = this.ui.U; U.uH.value.copy(h.px); U.uHR.value = Math.max(40, h.prx * 2); U.uHC.value.setRGB(1, .66, .36).multiplyScalar(h.disk * 1.1);
  }
  isikAdim(dt) {
    const D = this.D, a = this.ay, L = D.by.lamba, k = (o, v, s = 3) => damp(o, v, s, dt); const h = this.h; const t = this.t;
    if (this.isikMod === 'delik') { D.isik.position.lerp(_a.copy(h.pos).addScaledVector(h.axis, h.R * .25), 1 - Math.exp(-14 * dt)); D.isik.intensity = k(D.isik.intensity, a.isik * h.disk * (1 + Math.sin(t * 9) * .03 + h.em * .25)); }
    else { if (L.st === 'yendi' || L.st === 'ye' || L.st === 'ucus') D.isik.position.copy(L.mesh.position); else D.isik.position.copy(this.isikP || _a.copy(L.mesh.position).add(V(0, .1, 0))); D.isik.intensity = k(D.isik.intensity, a.isik, 8); }
    D.isik.color.lerp(a.renk, 1 - Math.exp(-2 * dt)); D.isik.shadow.camera.near = Math.max(.03, this.isikMod === 'delik' ? h.K * 1.05 : .05); D.isik.shadow.camera.updateProjectionMatrix();
    D.yari.intensity = k(D.yari.intensity, a.yari); D.sobaI.intensity = k(D.sobaI.intensity, a.soba * (.85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3))); D.direkI.intensity = k(D.direkI.intensity, a.direk); D.icI.intensity = k(D.icI.intensity, a.ic); D.ayI.intensity = k(D.ayI.intensity, a.ay);
  }

  // ---------- girdi
  isin(nx, ny, o = _c) { o.set(nx, ny, .5).unproject(this.cam).sub(this.cam.position).normalize(); return o; }
  nokta(z, o) { this.isin(this.inp.nx, this.inp.ny); const k = (z - this.cam.position.z) / _c.z; return o.copy(this.cam.position).addScaledVector(_c, k); }
  pxOf(p, o = _b) { o.copy(p).project(this.cam); return o.set(o.x * this.ui.w / 2, o.y * this.ui.h / 2, 0); }
  girdiAdim(dt) {
    const I = this.inp, u = this.ui, im = u.imlec; let uz = null; const ku = this.uiKontrol !== false && im.st === 'el'; for (const o of u.og) { o.uz = false; if (ku && o.click && o.st === 'dur' && o.hedefGor > .5 && I.var && o.icinde(I.x, I.y)) uz = o; } if (uz) uz.uz = true; this.uzUI = uz;
    // el modu
    if (this.kontrol === "el" && !this.dur) {
      if (this.tutulan) { const P = this.tutulan; const hz = this.h.pos.z; this.nokta(lerp(P.home.z, hz, clamp(P.t * 1.6)), this.elP = this.elP || V()); this.elP.y = Math.max(this.elP.y, MASA_Y + P.hy + .01); this.h.merakX = clamp((this.elP.x - this.h.pos.x) * 3, -1, 1); }
      else { let en = null, ed = 1e9; const delikte = Math.hypot(I.x - this.h.px.x, I.y - this.h.px.y) < Math.max(34, this.h.prx * 2.2); if (!uz && I.var && !delikte) for (const P of this.D.props) if (P.hand && (P.st === 'dur' || P.st === 'geri') && !P.kilit) { const p = this.pxOf(P.mesh.position); const rr = Math.max(20, P.r * this.pxK(P.mesh.position) * .8); const d = Math.hypot(p.x - I.x, p.y - I.y); if (d < rr + 10 && d / rr < ed) { ed = d / rr; en = P; } }
        if (en !== this.uzP) { if (this.uzP && this.uzP.st === 'dur') { this.uzP.st = 'geri'; } this.uzP = en; u.yazi.sil('ad'); if (en) { this.ses.olay('zip'); const p = this.pxOf(en.mesh.position); u.yazi.yaz(en.ad, { px: 19 * u.k, x: p.x, y: p.y + Math.max(26, en.r * this.pxK(en.mesh.position) + 14), grup: 'ad', hiz: 200, c: '#ffe2a8' }); } }
        if (en && en.st === 'dur') en.mesh.position.y = damp(en.mesh.position.y, en.home.y + .014, 14, dt); this.h.merakX = clamp(I.nx * 1.2, -1, 1) * .7; }
      this.sevYok(dt);
    }
    if (this.kontrol === 'gez' && !this.dur) this.gezAdim(dt);
    // imleç
    if (im.st === 'el') { im.x = damp(im.x, I.x, 60, dt || .016); im.y = damp(im.y, I.y, 60, dt || .016); }
    if (im.st !== 'yok') { im.g.visible = I.var; im.g.position.set(im.x, im.y, 60); const vx = I.x - (this.ox ?? I.x); this.ox = I.x; im.tilt = damp(im.tilt, clamp(vx * .02, -.4, .4), 10, dt || .016); im.g.rotation.set(I.bas ? .25 : 0, im.ry || 0, im.rot - im.tilt * .5); im.g.scale.setScalar(im.s * (I.bas ? .92 : 1)); } else im.g.visible = false;
    I.hiz = damp(I.hiz, 0, 5, dt);
  }
  pxK(p) { return this.ui.h / 2 / Math.tan(this.cam.fov * Math.PI / 360) / this.cam.position.distanceTo(p); }
  sevYok(dt) { const I = this.inp, h = this.h; const d = Math.hypot(I.x - h.px.x, I.y - h.px.y); if (!this.tutulan && d < Math.max(70, h.prx * 2.4) && I.hiz > 90) { this.oks = (this.oks || 0) + dt; if (this.oks > .5) { this.oks = -1.2; this.sev(); } } else this.oks = Math.max(-1.2, (this.oks || 0) - dt * .5); }
  gezAdim(dt) {
    const h = this.h, I = this.inp; let en = null, ed = 1e9; const bos = this.gt - this.sonYeme > 5.5; if (this.genis) { this.nokta(this.genisZ ?? 0, _a); h.hedef.set(clamp(_a.x, -this.genis, this.genis), clamp(_a.y, .5 + h.R * .4, 6), this.genisZ ?? 0); h.merakX = I.nx; return; }
    for (const P of this.D.props) if (!P.dis && (P.st === 'dur' || P.st === 'dus') && !P.kilit && this.uygun(P)) { let d; if (bos) d = P.mesh.position.distanceTo(h.pos); else { const p = this.pxOf(P.mesh.position); d = Math.hypot(p.x - I.x, p.y - I.y) / (1 + P.r * .5); } if (d < ed) { ed = d; en = P; } }
    if (bos && en) { h.hedef.copy(en.mesh.position); h.hedef.y = Math.max(.25 + h.R, h.hedef.y + en.hy * .3); h.hedef.z += .15; this.kendi = true; }
    else { this.kendi = false; const z = en && ed < 260 * this.ui.k ? en.mesh.position.z + .2 + h.R * .6 : lerp(.6, -1.2, clamp(I.ny * .8 + .4)); this.gz = damp(this.gz ?? .7, z, 3.5, dt); this.nokta(this.gz, _a); h.hedef.set(clamp(_a.x, -3.1, 3.1), clamp(_a.y, .16 + h.R * .8, 2.7), clamp(this.gz, -2.1, 1.7)); }
    h.merakX = clamp((h.hedef.x - h.pos.x) * 1.4, -1, 1);
  }
  indi() {
    const I = this.inp; I.bas = true; this.ses.ac_(); if (this.dur && !(this.uzUI && this.uzUI.id === 'durak')) { this.duraklat(); return; }
    if (this.uiTut) { const o = this.uiTut(I.x, I.y); if (o) { this.tutUI = o; o.basili = true; return; } }
    if (this.uzUI) { this.uzUI.basili = true; this.ses.olay('tik'); return; } if (this.kontrol === 'el' && this.uzP) { const P = this.uzP; this.tutulan = P; P.st = 'tut'; P.t = 0; this.elP = P.mesh.position.clone(); this.uzP = null; this.ui.yazi.sil('ad'); this.ses.olay('tut'); return; } this.tiklama && this.tiklama();
  }
  kalkti() { const I = this.inp; I.bas = false; for (const o of this.ui.og) if (o.basili) { o.basili = false; if (o.uz && o.click && o.st === 'dur') o.click(); } this.tutUI = null; if (this.tutulan) { this.tutulan.st = 'geri'; this.tutulan = null; this.ses.olay('birak'); } }

  // ---------- kamera
  kamAdim(dt) { const k = this.kam, c = this.cam, e = 1 - Math.exp(-k.k * dt); if (!k.on) return; k.p.lerp(k.tp, e); k.l.lerp(k.tl, e); k.f = lerp(k.f, k.tf, e); const dar = Math.max(1, 1.45 / this.cam.aspect); const s = k.sars; k.sars *= Math.exp(-3.5 * dt); const t = this.t; k.mx = damp(k.mx || 0, this.inp.nx, 2, dt); k.my = damp(k.my || 0, this.inp.ny, 2, dt); _a.copy(k.p).sub(k.l); const L = _a.length(); _a.multiplyScalar(dar); c.position.copy(k.l).add(_a); c.position.x += k.mx * k.par * L * .035 + Math.sin(t * 41) * s; c.position.y += k.my * k.par * L * .018 + Math.sin(t * 37 + 1) * s; c.fov = k.f; c.updateProjectionMatrix(); c.lookAt(k.l.x + Math.sin(t * 33) * s * .6, k.l.y + Math.cos(t * 29) * s * .6, k.l.z); if (k.roll) c.rotateZ(k.roll); c.updateMatrixWorld(); this.cz.h.uBg.value = this.arkaUzak ?? 3; }
  bak(p, l, f = 32, k) { this.kam.tp.set(...p); this.kam.tl.set(...l); this.kam.tf = f; if (k) this.kam.k = k; }
  kes(p, l, f = 32) { this.bak(p, l, f); this.kam.p.set(...p); this.kam.l.set(...l); this.kam.f = f; }

  // ---------- hikâye motoru (üreteçler)
  baslat(g) { this.co.push({ g, w: 0 }); }
  coAdim(dt) { for (let i = 0; i < this.co.length; i++) { const c = this.co[i]; if (typeof c.w === 'function') { if (!c.w(dt)) continue; c.w = 0; } else if ((c.w -= dt) > 0) continue; const r = c.g.next(); if (r.done) { this.co.splice(i--, 1); continue; } c.w = r.value ?? 0; } }

  adim(rdt) {
    const dt = this.dur ? 0 : rdt; this.t += rdt; this.gt += dt; W.uTime.value = this.t; if (this.is) { for (let i = this.is.length - 1; i >= 0; i--) if (this.is[i].t <= this.t) { const f = this.is.splice(i, 1)[0].f; f(); } }
    if (this.dur) { this.durT += rdt; if (this.durT > 2.6 && this.durT - rdt <= 2.6) { this.ui.yazi.yaz('…o durmadı.', { px: 24 * this.ui.k, grup: 'dur', y: this.ui.h * .16 - 52 * this.ui.k, c: '#ffd9a0' }); this.h.sok += .4; } }
    this.girdiAdim(dt); this.coAdim(dt);
    if (this.D.props[0]) for (const P of this.D.props) if (P.st !== 'yendi' && P.st !== 'sabit') this.propAdim(P, dt); for (const P of this.ek) if (P.st !== 'yendi') this.propAdim(P, dt);
    if (this.kopma > 0) this.suruAdim(dt);
    this.delikAdim(rdt, rdt); this.isikAdim(rdt); this.kamAdim(rdt); this.kareAdim && this.kareAdim(rdt);
    if (this.tasma.visible && !this.tasmaSerbest) { const h = this.h, T = this.tasma; T.position.copy(h.pos); T.scale.setScalar(this.tasmaR); T.rotation.set(.12 + Math.sin(this.t * 1.1) * .05, Math.sin(this.t * .7) * .12 + (h.merakX || 0) * .3, Math.sin(this.t * .9) * .05 - h.v.x * .3); }
    // duvar saati gerçek saati gösterir; delik yaklaştıkça yavaşlar
    { const s = this.D.by.saat; if (s.st !== 'yendi') { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, hh = d.getHours() % 12 + m / 60; this.D.yelkovan.rotation.z = -m / 60 * 6.2832; this.D.akrep.rotation.z = -hh / 12 * 6.2832; } }
    this.kedi.guncelle(rdt); if (this.kediU.g.visible) this.kediU.guncelle(rdt);
    // arayüz
    const O = this.og, a = O.aclik; a.dolu = damp(a.dolu, a.st === 'dur' ? this.doy ?? .12 : a.dolu, 3, rdt); a.uzun = damp(a.uzun || 0, (this.aclikUz || 0) * (this.ui.w - 60 - 220 * this.ui.k) / this.ui.k, 2, rdt); a.mat.uniforms.uGrow.value = a.uzun; a.mat.uniforms.uFW.value = 208 + a.uzun; a.mat.uniforms.uFill.value = a.dolu; this.kiloCiz(); { const y = -sstep(150, 420, a.uzun) * 26 * this.ui.k; for (const i of ['kilo', 'ses', 'durak']) if (O[i].st === 'dur' && Math.abs(O[i].kay.x) < .01) O[i].kay.y = y; }
    for (const o of this.ui.og) { if (!o.olcekli) { o.olcekli = 1; } o.s = this.ui.k * (o.ks ?? 1); o.guncelle(rdt); } this.ui.yazi.guncelle(rdt, { x: this.h.px.x, y: this.h.px.y, r: this.h.prx || 1 }); if (this.t > this.alt.bitis && this.alt.harf) { this.ui.yazi.sil('alt'); this.alt.harf = null; }
    if (this.kayitta) { this.kt = (this.kt || 0) + rdt; if (this.kt > 1 / 40 && this.log.kayit.length < 14000) { this.kt = 0; const P = this.tutulan; this.log.kayit.push([this.gt, this.inp.nx, this.inp.ny, P ? P.id : null, P ? P.mesh.position.toArray() : null, P ? P.mesh.quaternion.toArray() : null]); } }
    this.ses.adim(rdt, this.h);
  }
  suruAdim(dt) { const h = this.h; let top = 0; const say = (S, x, y, z) => { this.tugT = (this.tugT || 0) + 1; if (this.tugT % 9 === 0) this.toz(_a.set(x, y, z), S.c, 5, .3 + h.R * .2, 1.0); if (this.tugT % 7 === 0) this.ses.olay('tugla', { v: .5 + this.r() * .6 }); }; for (const S of this.D.suru) { const n = S.guncelle(dt, h, S.kopma ?? this.kopma, say, this.kota || 24); if (n) { top += n; h.Rt += n * (this.tuglaKaz ?? .00035); this.kg += n * S.kg; h.gulp = Math.max(h.gulp, h.R * .12); } } if (top) { this.kam.sars = Math.max(this.kam.sars, .004 * Math.min(6, top)); this.sonYeme = this.gt; if (this.t > (this.dietT || 0)) { this.dietT = this.t + .5; this.cz.addDiet(['#c4583a', '#2f8a7a', '#e9dcc0', '#c07a3c', '#dfeaff'][(this.r() * 5) | 0]); this.ses.sonraki(.16); } } }
  ciz() { const f = this.cz.f; f.uT.value = this.t; this.cz.r.shadowMap.needsUpdate = this.golgeli !== false && (this.D.isik.intensity > .02) && ((this.golge++ % (this.golgeAra || 2)) === 0); f.uFocus.value = this.cam.position.distanceTo(this.h.pos); this.cz.render(this.scene, this.cam, this.ui.scene, this.ui.cam, this.h); }
}
