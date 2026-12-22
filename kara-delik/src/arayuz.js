// Arayüz de dünyanın parçası: düğmeler gerçek, kalın, sökülebilir nesneler. Yazılar harf harf.
import { THREE, clamp, lerp, sstep, damp } from './cekirdek.js';
import { FONT, ELYAZI, rr } from './doku.js';

const UU = { uH: { value: new THREE.Vector3() }, uHK: { value: 0 }, uHS: { value: 1.4 }, uHC: { value: new THREE.Color(0, 0, 0) }, uHR: { value: 100 } };
const UWARP = `uniform vec3 uH; uniform float uHK, uHS;
vec3 uw(vec3 p){ if(uHK<.5) return p; vec3 d=p-uH; float l=length(d.xy); float q=uHK/max(l,.01); float f=sqrt(max(1.-q*q,0.)); float a=uHS*min(q*q,4.)*smoothstep(.15,.7,q); float c=cos(a),s=sin(a); d.xy=mat2(c,s,-s,c)*d.xy; return vec3(uH.xy+d.xy*f, p.z*mix(f,1.,.3)); }`;
const VS = UWARP + `attribute vec3 color; varying vec2 vU; varying vec3 vN, vC, vP; varying float vF; varying float vX; uniform float uGrow;
void main(){ vU=uv; vC=color; vec3 p=position; if(abs(p.x)>1.) p.x+=sign(p.x)*uGrow*.5; vX=p.x; vN=normalize(mat3(modelMatrix)*normal); vF=step(.9,normal.z); vec4 w=modelMatrix*vec4(p,1.); w.xyz=uw(w.xyz); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `varying vec2 vU; varying vec3 vN, vC, vP; varying float vF; varying float vX; uniform sampler2D map; uniform float uTex, uA, uLit, uFill, uFW; uniform vec3 uH, uHC; uniform float uHR; uniform vec3 uFC;
void main(){ vec3 n=normalize(vN); vec3 c=vC; float a=uA; if(uTex>1.5){ c=pow(vC*texture2D(map,vU).rgb,vec3(1./2.2)); } else if(uTex>.5&&vF>.5){ vec4 t=texture2D(map,vU); c=mix(vC,t.rgb/max(t.a,.001),t.a); }
 if(uFW>0.&&vF>.5){ float f=(vX+uFW*.5)/uFW; c=mix(vec3(.20,.13,.12),uFC*(1.+.12*sin(vX*.35)),step(f,uFill)); }
 float l=dot(n,normalize(vec3(-.3,.75,.62))); float sh=mix(.42,1.,smoothstep(-.5,.62,l)); float sp=pow(max(dot(n,normalize(vec3(-.25,.7,.9))),0.),28.)*.28*(1.-vF);
 vec3 hd=uH-vP; float hl=length(hd); c*=mix(1.,.42,uLit); c*=sh; c+=sp; c+=vC*uHC*uLit*(.25+max(dot(n,normalize(hd+vec3(0,0,uHR))),0.))*1.2/(1.+hl*hl/(uHR*uHR*9.));
 gl_FragColor=vec4(c*a,a); }`;
export function uiMat({ map = null } = {}) { return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...UU, map: { value: map }, uTex: { value: map ? 1 : 0 }, uA: { value: 1 }, uLit: { value: 0 }, uGrow: { value: 0 }, uFill: { value: 0 }, uFW: { value: 0 }, uFC: { value: new THREE.Color('#e2852c') } }, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }); }

const srgb = c => { const k = new THREE.Color(c); k.convertLinearToSRGB(); return k; };
// Yuvarlak köşeli, kalın gövde
export function govde(w, h, d, r, yan, on = yan) {
  const N = 72, rings = [0, .3, .6, .85, 1], pos = [], nor = [], uv = [], col = [], idx = []; const cy = srgb(yan), co = srgb(on); r = Math.min(r, w / 2, h / 2);
  const per = []; const L1 = w - 2 * r, L2 = h - 2 * r, q = Math.PI * r / 2, tot = 2 * L1 + 2 * L2 + 4 * q; const segs = [[L1, s => [-w / 2 + r + s, h / 2, 0, 1]], [q, s => { const a = Math.PI / 2 - s / Math.max(r, .001); return [w / 2 - r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }], [L2, s => [w / 2, h / 2 - r - s, 1, 0]], [q, s => { const a = -s / Math.max(r, .001); return [w / 2 - r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }], [L1, s => [w / 2 - r - s, -h / 2, 0, -1]], [q, s => { const a = -Math.PI / 2 - s / Math.max(r, .001); return [-w / 2 + r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }], [L2, s => [-w / 2, -h / 2 + r + s, -1, 0]], [q, s => { const a = Math.PI - s / Math.max(r, .001); return [-w / 2 + r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }]];
  segs.forEach(([L, f], j) => { const m = j % 2 ? 10 : 8; for (let i = 0; i < m; i++) per.push(f(L * i / m)); });
  const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(x / w + .5, y / h + .5); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const kap = (z, nz, c) => { const base = pos.length / 3; for (const k of rings) for (let i = 0; i < N; i++) v(per[i][0] * k, per[i][1] * k, z, 0, 0, nz, c); for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = base + j * N + i, b = base + j * N + (i + 1) % N, e = a + N, f = b + N; nz > 0 ? idx.push(a, b, e, b, f, e) : idx.push(a, e, b, b, e, f); } };
  kap(0, 1, co); kap(-d, -1, cy);
  const yr = [[1, 0, .7], [1.0, -d * .12, 0], [1, -d, 0]]; const base = pos.length / 3; for (const [k, z, nz] of yr) for (let i = 0; i < N; i++) { const p = per[i], m = Math.hypot(1, nz); v(p[0], p[1], z, p[2] / m, p[3] / m, nz / m, cy); } for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = base + j * N + i, b = base + j * N + (i + 1) % N, e = a + N, f = b + N; idx.push(a, b, e, b, f, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

export class Oge {
  constructor(ui, o) {
    Object.assign(this, { r: 14, d: 10, st: 'dur', rot: new THREE.Euler(), vr: new THREE.Vector3(), v: new THREE.Vector3(), hov: 0, bas: 0, gor: 1, hedefGor: 1, alfa: 1, s: 1, yer: o.yer, kay: new THREE.Vector2() }, o); this.ui = ui;
    const k = this.kk = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); this.cv = document.createElement('canvas'); this.cv.width = Math.ceil(this.w * k); this.cv.height = Math.ceil(this.h * k); this.tex = new THREE.CanvasTexture(this.cv); this.tex.premultiplyAlpha = true; this.tex.anisotropy = 8; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.mat = uiMat({ map: this.tex }); this.mesh = new THREE.Mesh(govde(this.w, this.h, this.d, this.r, this.yan || '#7a3a22', this.on || '#fff'), this.mat); this.mesh.frustumCulled = false; ui.scene.add(this.mesh); this.pos = new THREE.Vector3(); this.ciz(); this.yerles();
  }
  ciz() { const g = this.cv.getContext('2d'); g.setTransform(this.kk, 0, 0, this.kk, 0, 0); g.clearRect(0, 0, this.w, this.h); this.draw && this.draw(g, this.w, this.h, this); this.tex.needsUpdate = true; }
  yerles() { const [x, y] = this.yer(this.ui.w, this.ui.h); this.ev = new THREE.Vector3(x, y, 0); if (this.st === 'dur') this.pos.copy(this.ev); }
  icinde(x, y) { return Math.abs(x - this.pos.x) < (this.w * this.s) / 2 + 4 && Math.abs(y - this.pos.y) < (this.h * this.s) / 2 + 4; }
  kopar(v) { this.st = 'serbest'; this.v.copy(v || new THREE.Vector3()); this.vr.set((Math.random() - .5) * 3, (Math.random() - .5) * 4, (Math.random() - .5) * 2.5); }
  guncelle(dt) {
    this.gor = damp(this.gor, this.hedefGor, 9, dt); this.hov = damp(this.hov, this.uz ? 1 : 0, 16, dt); this.bas = damp(this.bas, this.basili ? 1 : 0, 26, dt);
    const m = this.mesh; m.visible = this.gor > .01 && this.st !== 'yendi';
    if (this.st === 'dur') { this.pos.lerp(this.ev, 1 - Math.exp(-12 * dt)); this.rot.set(damp(this.rot.x, 0, 10, dt), damp(this.rot.y, 0, 10, dt), damp(this.rot.z, 0, 10, dt)); }
    else if (this.st === 'serbest') { this.pos.addScaledVector(this.v, dt); this.rot.x += this.vr.x * dt; this.rot.y += this.vr.y * dt; this.rot.z += this.vr.z * dt; }
    m.position.set(this.pos.x + this.kay.x, this.pos.y + this.kay.y, this.pos.z - this.bas * 6 + this.hov * 5); m.rotation.copy(this.rot); const s = this.s * (.6 + .4 * this.gor); m.scale.setScalar(s); this.mat.uniforms.uA.value = this.gor * this.alfa;
  }
}

const KAR = ' ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZabcçdefgğhıijklmnoöpqrsştuüvwxyzâîû0123456789.,:;!?\'"“”‘’-–—…()/%+*&→↑°₂₃×';
class Yazi { // harf harf yazı
  constructor(ui, n = 420) {
    this.ui = ui; const C = this.C = 128, K = 16, cv = document.createElement('canvas'); cv.width = 2048; cv.height = C * Math.ceil(KAR.length * 2 / K); const g = cv.getContext('2d'); this.g = g; this.H = cv.height; this.map = {};
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; this.f = ['600 78px ' + FONT, '400 88px ' + ELYAZI]; let i = 0;
    for (let s = 0; s < 2; s++) for (const ch of KAR) { const x = (i % K) * C, y = Math.floor(i / K) * C; g.font = this.f[s]; g.save(); g.beginPath(); g.rect(x, y, C, C); g.clip(); g.shadowColor = 'rgba(12,6,8,.9)'; g.shadowBlur = 16; g.shadowOffsetY = 2; g.fillStyle = '#fff'; for (let q = 0; q < 2; q++) g.fillText(ch, x + C / 2, y + 86); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillText(ch, x + C / 2, y + 86); g.restore(); this.map[s + ch] = [x / 2048, y / this.H]; i++; }
    const t = new THREE.CanvasTexture(cv); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; this.tex = t;
    const pg = new THREE.PlaneGeometry(1, 1, 4, 4), G = this.geo = new THREE.InstancedBufferGeometry(); G.index = pg.index; G.setAttribute('position', pg.attributes.position); G.setAttribute('uv', pg.attributes.uv); this.n = n; const a = (k, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, b); return b; }; this.aP = a('aP', 4); this.aU = a('aU', 2); this.aC = a('aC', 4);
    this.mesh = new THREE.Mesh(G, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...UU, map: { value: t }, uV: { value: C / this.H } }, vertexShader: UWARP + `attribute vec4 aP, aC; attribute vec2 aU; uniform float uV; varying vec2 vU; varying vec4 vC; void main(){ vU=vec2(aU.x+uv.x/16., 1.-aU.y-(1.-uv.y)*uV); vC=aC; float c=cos(aP.z),s=sin(aP.z); vec2 p=mat2(c,s,-s,c)*(position.xy*aP.w)+aP.xy; vec3 w=uw(vec3(p,1.)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec4 vC; void main(){ vec4 t=texture2D(map,vU); gl_FragColor=vec4(t.rgb*vC.rgb,t.a)*vC.a; }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; ui.scene.add(this.mesh); this.h = []; 
  }
  olc(s, str, px) { this.g.font = this.f[s]; return this.g.measureText(str).width * px / (s ? 88 : 78); }
  yaz(str, o = {}) { // satırlara böl, harfleri üret
    const { s = 0, px = 26, x = 0, y = 0, en = 760, c = '#fff3da', hiz = 38, grup = 'alt', bas = 0 } = o; const lines = []; for (const par of str.split('\n')) { let l = ''; for (const w of par.split(' ')) { const t = l ? l + ' ' + w : w; if (this.olc(s, t, px) > en && l) { lines.push(l); l = w; } else l = t; } lines.push(l); }
    const col = srgb(c); const out = []; let k = 0; const lh = px * 1.32; lines.forEach((l, li) => { const W = this.olc(s, l, px); for (let i = 0; i < l.length; i++) { if (l[i] === ' ' || l[i] === '\u00a0') { k++; continue; } const a = this.olc(s, l.slice(0, i), px), b = this.olc(s, l.slice(0, i + 1), px); const H = { ch: this.map[s + l[i]] ? l[i] : '?', s, hx: x - W / 2 + (a + b) / 2, hy: y - (li - (lines.length - 1) / 2) * lh, x: 0, y: 0, r: 0, px: px * C78(s), a: 0, g: bas + k / hiz, t: 0, grup, col, st: 'dur', vx: 0, vy: 0, vr: 0, sal: o.sal || 0, i: k }; H.x = H.hx; H.y = H.hy; out.push(H); k++; } }); this.h.push(...out); return { harf: out, sure: bas + k / hiz, satir: lines.length };
  }
  sil(grup, hizli) { for (const h of this.h) if (h.grup === grup && h.st === 'dur') h.st = hizli ? 'bitti' : 'sol'; }
  guncelle(dt, uh) {
    const P = this.aP.array, U = this.aU.array, Q = this.aC.array; let n = 0; const H = this.h; for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; h.t += dt; if (h.t < h.g) continue; const e = h.t - h.g;
      if (h.st === 'dur') { h.a = Math.min(1, e * 7); const k = 1 - Math.pow(1 - Math.min(1, e * 4), 3); h.x = h.hx + (h.sal ? Math.sin(h.t * 2.1 + h.i * .7) * h.sal : 0); h.y = h.hy - (1 - k) * 9 + (h.sal ? Math.cos(h.t * 1.7 + h.i) * h.sal : 0); }
      else if (h.st === 'sol') { h.a -= dt * 3.2; if (h.a <= 0) h.st = 'bitti'; }
      else if (h.st === 'uc') { h.bek -= dt; if (h.bek <= 0) { const dx = uh.x - h.x, dy = uh.y - h.y, d = Math.hypot(dx, dy) + 1; const f = 900 + 2600 * uh.r / (d + 40); h.vx += (dx / d * f - dy / d * f * .5) * dt; h.vy += (dy / d * f + dx / d * f * .5) * dt; const dr = Math.exp(-dt * 1.4); h.vx *= dr; h.vy *= dr; h.x += h.vx * dt; h.y += h.vy * dt; h.r += h.vr * dt; h.yas = (h.yas || 0) + dt; if (d < uh.r * .9 || h.yas > 5) { h.st = 'bitti'; h.onYe && h.onYe(h); } } }
      if (h.st === 'bitti') { H.splice(i, 1); continue; } if (n >= this.n) continue; const m = this.map[h.s + h.ch]; P.set([h.x, h.y, h.r, h.px], n * 4); U.set(m, n * 2); Q.set([h.col.r, h.col.g, h.col.b, h.a], n * 4); n++; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; this.aP.needsUpdate = this.aU.needsUpdate = this.aC.needsUpdate = true;
  }
  yut(grup, o = {}) { let i = 0; const L = this.h.filter(h => h.grup === grup && h.st === 'dur'); const n = L.length; for (const h of L) { h.st = 'uc'; h.a = 1; h.bek = (o.sondan ? (n - 1 - i) : i) * (o.ara ?? .05); h.vr = (Math.random() - .5) * 9; h.onYe = o.onYe; i++; } return n * (o.ara ?? .05); }
}
const C78 = s => 128 / (s ? 88 : 78);

export class Arayuz {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, 10, 9000); this.og = []; this.w = 100; this.h = 100; this.U = UU; }
  kur() { this.yazi = new Yazi(this); this.imlec = this.imlecYap(); }
  boyut(w, h) { this.w = w; this.h = h; const c = this.cam; c.aspect = w / h; c.position.z = (h / 2) / Math.tan(c.fov * Math.PI / 360); c.near = 20; c.far = c.position.z + 4000; c.updateProjectionMatrix(); this.k = clamp(Math.min(w / 1100, h / 640), .62, 1.25); for (const o of this.og) o.yerles(); }
  ekle(o) { const e = new Oge(this, o); this.og.push(e); return e; }
  at(e) { this.scene.remove(e.mesh); e.mesh.geometry.dispose(); e.tex.dispose(); this.og = this.og.filter(q => q !== e); }
  imlecYap() {
    const P = [[0, 0], [0, -19], [4.4, -15.2], [7.6, -22.4], [10.8, -21], [7.7, -14], [13.4, -13.6]]; const sh = off => { const s = new THREE.Shape(); const cx = 5, cy = -12; P.forEach(([x, y], i) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy); const a = x + dx / l * off, b = y + dy / l * off; i ? s.lineTo(a, b) : s.moveTo(a, b); }); return s; };
    const gr = new THREE.Group(); const ek = (off, d, z, c) => { const g = new THREE.ExtrudeGeometry(sh(off), { depth: d, bevelEnabled: true, bevelSize: .5, bevelThickness: .6, bevelSegments: 2 }); const n = g.attributes.position.count, col = new Float32Array(n * 3), k = srgb(c); for (let i = 0; i < n; i++) col.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, this.im = this.im || uiMat()); m.position.z = z; m.frustumCulled = false; m.renderOrder = 90; gr.add(m); }; ek(1.5, 3, -3, '#1c1418'); ek(-.2, 1.2, 1.2, '#fffaf0'); gr.scale.setScalar(1.25); gr.position.z = 40; this.scene.add(gr);
    return { g: gr, x: 0, y: 0, vx: 0, vy: 0, st: 'el', rot: 0, tilt: 0, s: 1.25 };
  }
}
export { rr };
