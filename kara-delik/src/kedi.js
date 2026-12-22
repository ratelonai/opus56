// Sarman. Hiçbir şeyi umursamaz.
import { THREE, B, lerp, sstep } from './cekirdek.js';
export class Kedi {
  constructor(mat, distMat) {
    const g = this.g = new THREE.Group(); const mk = (f) => { const b = new B(); f(b); const m = new THREE.Mesh(b.build(), mat); m.frustumCulled = false; if (distMat) { m.castShadow = true; m.receiveShadow = true; m.customDistanceMaterial = distMat; } g.add(m); return m; };
    const fur = { t: 'sarman', m: [.95, 0, 0] }, ak = { c: '#fff3e2', m: [.95, 0, 0] };
    this.govde = mk(b => b.sph(1, { ...fur, n: 28, nh: 20 }));
    this.gogus = mk(b => b.sph(1, { ...ak, n: 20 }));
    this.kafa = mk(b => { b.sph(.096, { ...fur, s: [1.12, .92, .94], n: 28 }); for (const s of [-1, 1]) b.cone(.04, .075, { ...fur, p: [s * .062, .087, 0], e: [0, 0, -s * .32], n: 14 }).cone(.026, .05, { c: '#f0a090', p: [s * .061, .084, .014], e: [.12, 0, -s * .32], n: 12 }).sph(.031, { ...ak, p: [s * .022, -.03, .078], s: [1, .82, .8], n: 14 }).box(.075, .0016, .0016, { c: '#fff', p: [s * .085, -.024, .085], e: [0, s * .35, s * .1], r: .0005 }).box(.075, .0016, .0016, { c: '#fff', p: [s * .085, -.034, .085], e: [0, s * .35, -s * .06], r: .0005 }); b.sph(.011, { c: '#e0776a', p: [0, -.012, .102], s: [1.2, .8, .8], n: 10 }).sph(.02, { ...ak, p: [0, -.052, .062], s: [1, .7, .8], n: 10 }); });
    const goz = s => { const b = new B(); b.sph(.021, { c: '#b8d64a', m: [.1, 0, .35], s: [1, 1, .5], n: 16 }).sph(.0205, { c: '#0c0d10', m: [.1, 0, 0], s: [.32, .92, .52], p: [0, 0, .0015], n: 14 }).sph(.004, { c: '#fff', m: [.2, 0, 1.5], p: [.006, .008, .011], n: 8 }); const m = new THREE.Mesh(b.build(), mat); m.frustumCulled = false; m.position.set(s * .042, .012, .08); m.rotation.y = s * .28; this.kafa.add(m); return m; };
    this.gz = [goz(-1), goz(1)];
    const kap = s => { const b = new B(); b.tube([[-.018, 0, 0], [0, -.007, .004], [.018, 0, 0]], .0028, { c: '#7a3a14', n: 8, nr: 5 }); const m = new THREE.Mesh(b.build(), mat); m.frustumCulled = false; m.position.set(s * .042, .008, .09); m.rotation.y = s * .28; this.kafa.add(m); return m; };
    this.kp = [kap(-1), kap(1)];
    this.on = [-1, 1].map(() => mk(b => b.cyl(.026, .024, .17, { ...fur, p: [0, .085, 0], n: 14 }).sph(.03, { ...ak, p: [0, .016, .012], s: [1, .62, 1.3], n: 14 })));
    this.ar = [-1, 1].map(() => mk(b => b.sph(.07, { ...fur, s: [.72, 1, 1.15], n: 16 }).sph(.03, { ...ak, p: [0, -.06, .06], s: [1, .55, 1.6], n: 12 })));
    this.ku = []; for (let i = 0; i < 12; i++) this.ku.push(mk(b => b.sph(.026 - i * .0009, i > 9 ? { ...ak, n: 12, nh: 8 } : { ...fur, n: 12, nh: 8 })));
    this.otur = 0; this.uyku = 1; this.t = 0; this.kirp = 0; this.bak = new THREE.Vector2(); this.gerin = 0; this.sallan = 1;
  }
  guncelle(dt) {
    this.t += dt; const t = this.t, o = this.otur, L = lerp, br = Math.sin(t * 1.7) * .012 * (1 + this.uyku);
    this.govde.position.set(0, L(.1, .16, o), L(-.05, -.035, o)); this.govde.scale.set(L(.135, .118, o) + br * .5, L(.1, .17, o) + br, L(.19, .125, o)); this.govde.rotation.x = L(0, -.18, o);
    this.gogus.position.set(0, L(.1, .19, o), L(.1, .055, o)); this.gogus.scale.set(L(.075, .075, o), L(.07, .11, o) + br * .5, .062);
    this.kafa.position.set(this.bak.x * .012, L(.175, .372, o) + br * .6, L(.15, .055, o)); this.kafa.rotation.set(L(.12, 0, o) - this.bak.y * .35 + this.uyku * .22, this.bak.x * .7, Math.sin(t * .4) * .04 * (1 - this.uyku));
    this.kirp -= dt; if (this.kirp < -3.4) this.kirp = .16; const kapali = Math.max(this.uyku, this.kirp > 0 ? 1 : 0);
    this.gz.forEach(g => { g.scale.y = Math.max(.02, 1 - kapali); g.visible = kapali < .9; }); this.kp.forEach(k => k.visible = kapali >= .9);
    this.on.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * .046, 0, L(.12, .095, o)); m.scale.y = L(.3, 1.1, o); });
    this.ar.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * L(.105, .088, o), .07, L(-.12, -.01, o)); });
    let x = .06, y = .035, z = -.16, a = L(1.2, 1.9, o), up = 0; const sw = Math.sin(t * 1.3) * .5 * this.sallan;
    this.ku.forEach((m, i) => { const u = i / 11; m.position.set(x, y, z); const st = .031; a -= L(.27, .13, o) + sw * .03 * u; x += Math.sin(a) * st * L(1, .9, o); z += -Math.cos(a) * st * L(1, .4, o); y = L(.03, .035 + u * u * .16 * (1 + sw * .4), o); });
    if (!this.disOlcek) this.g.scale.y = 1 + this.gerin * .25;
  }
}
