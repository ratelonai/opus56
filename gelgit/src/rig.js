import * as THREE from 'three';
import { rigMat, U, C } from './gl.js';
const MAXSEG = 18;
export const seg = new Float32Array(MAXSEG * 7); // f0,u0,s0,f1,u1,s1,r
export const headP = { f: 0, u: 0, a: 0 };
let ns = 0;
const mix = (a, b, k) => a + (b - a) * k, cl = (x) => Math.max(0, Math.min(1, x));
function S(f0, u0, s0, f1, u1, s1, r) { seg.set([f0, u0, s0, f1, u1, s1, r], ns * 7); ns++; }

// Yan düzlemde poz. Boy ~1.95, kalça merkez. Dönüş: parça sayısı.
export function pose(st) {
  ns = 0;
  const { v, vy, air, slide, dash, spin, ph, dive } = st, r = cl(v / 18);
  const sn = Math.sin(ph), cs = Math.cos(ph), fast = cl((v - 44) / 16);
  let hip = 0.99 - r * 0.1 + Math.abs(cs) * 0.07 * r, lean = 0.05 + r * 0.32 + fast * 0.22;
  let tL = r * (1.0 * sn + 0.2), tR = r * (-1.0 * sn + 0.2);
  let kL = 0.06 + r * (0.2 + 1.45 * Math.max(0, Math.cos(ph + 0.35))), kR = 0.06 + r * (0.2 + 1.45 * Math.max(0, -Math.cos(ph + 0.35)));
  let aL = mix(-sn * 1.05 * r, -1.45 + sn * 0.12, fast), aR = mix(sn * 1.05 * r, -1.45 - sn * 0.12, fast);
  let eL = mix(0.15 + r * 1.35, 0.15, fast), eR = eL, wide = 0.2, tk = 0;
  if (air) {
    const up = cl(vy / 30), dn = cl(-vy / 40);
    lean = 0.28 + dn * 0.12;
    tL = mix(0.75, 1.35, up); kL = mix(0.9, 1.7, up); tR = mix(0.05, -0.55, up); kR = mix(0.5, 0.75, up);
    aL = mix(1.5, -1.2, up) + dn * 0.8; aR = mix(-1.3, 1.6, up) - dn * 0.7; eL = eR = 0.5; wide = 0.34;
    if (dive) { lean = -0.05; tL = 0.12; tR = -0.05; kL = 0.1; kR = 0.12; aL = 2.7; aR = 2.9; eL = eR = 0.1; }
  }
  if (slide) { hip = 0.36; lean = -0.95; tL = 1.5; kL = 0.12; tR = 1.15; kR = 1.25; aL = -0.7; aR = 0.9; eL = 0.1; eR = 0.6; }
  if (dash) { lean = 1.25; tL = -1.15; tR = -0.75; kL = 0.15; kR = 0.55; aL = -1.7; aR = -1.5; eL = eR = 0.05; }
  let rot = 0;
  if (spin > 0) { const k = 1 - spin; rot = -Math.PI * 2 * (1 - (1 - k) * (1 - k)); tk = Math.sin(k * Math.PI); tL = mix(tL, 2.0, tk); tR = mix(tR, 1.9, tk); kL = mix(kL, 2.2, tk); kR = mix(kR, 2.2, tk); lean = mix(lean, 0.8, tk); }
  const c = Math.cos(rot), s = Math.sin(rot), q = (f, u) => [f * c - (u - hip) * s, hip + (f * s + (u - hip) * c)];
  const hd = (a, len) => [Math.sin(a) * len, -Math.cos(a) * len];
  // gövde
  const nf = Math.sin(lean) * 0.62, nu = hip + Math.cos(lean) * 0.62;
  let p = q(0, hip), n = q(nf, nu), m = q(nf * 0.5, hip + Math.cos(lean) * 0.31);
  S(p[0], p[1] - 0.02, 0, n[0], n[1], 0, 0.19); S(q(0, hip)[0], q(0, hip)[1] + 0.02, -0.1, q(0, hip)[0], q(0, hip)[1] + 0.03, 0.1, 0.13);
  const leg = (t, k, z) => {
    const a = hd(t, 0.5), kx = a[0], ky = hip + a[1], b = hd(t - k, 0.5), fx = kx + b[0], fy = ky + b[1];
    const K = q(kx, ky), F = q(fx, fy), an = t - k + 1.45, T = q(fx + Math.sin(an) * 0.2, fy - Math.cos(an) * 0.2);
    S(p[0], p[1], z * 0.6, K[0], K[1], z, 0.12); S(K[0], K[1], z, F[0], F[1], z, 0.085); S(F[0], F[1], z, T[0], T[1], z, 0.075);
  };
  leg(tL, kL, 0.13); leg(tR, kR, -0.13);
  const sf = nf * 0.9, su = hip + (nu - hip) * 0.9, sh = q(sf, su);
  const arm = (a, e, z) => {
    const g = hd(a, 0.33), ex = sf + g[0], ey = su + g[1], h = hd(a + e, 0.33), E = q(ex, ey), W = q(ex + h[0], ey + h[1]);
    S(sh[0], sh[1], z, E[0], E[1], z * 1.35, 0.075); S(E[0], E[1], z * 1.35, W[0], W[1], z * 1.2, 0.062);
  };
  arm(aL, eL, wide); arm(aR, eR, -wide);
  // palto kuyruğu: hızın tersine savrulur
  const sp = Math.hypot(v, vy) + 0.01, l = cl(sp / 30);
  let ta = Math.atan2(-vy, -v * 1) ; let bf = -Math.cos(0) * l, bu = -(1 - l) - (vy / sp) * l * 0.8; const nn = Math.hypot(bf, bu) || 1; bf /= nn; bu /= nn;
  let cf = p[0] - 0.05, cu = p[1] + 0.12;
  for (let i = 0; i < 3; i++) {
    const w = Math.sin(ph * 2.1 - i * 1.1) * 0.22 * l * (i + 1) * 0.6, L = 0.3 + l * 0.12, x = bf * Math.cos(w) - bu * Math.sin(w), y = bf * Math.sin(w) + bu * Math.cos(w);
    S(cf, cu, 0, cf + x * L, cu + y * L, 0, 0.17 - i * 0.045); cf += x * L * 0.92; cu += y * L * 0.92;
  }
  const hl = lean * 0.55 + (slide ? 0.5 : 0) - (dash ? 0.1 : 0), H = q(nf + Math.sin(hl) * 0.12, nu + Math.cos(hl) * 0.12);
  S(n[0], n[1], 0, H[0], H[1] + 0.03, 0, 0.075);
  headP.f = H[0]; headP.u = H[1]; headP.a = hl - rot;
  return ns;
}

// 0..1 arası, yukarı doğru incelen kapsül
export function limbGeo(rad = 7, caps = 3) {
  const pts = []; for (let i = 0; i <= caps; i++) { const a = -Math.PI / 2 + (i / caps) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a), Math.sin(a) * 0.09)); }
  for (let i = 0; i <= caps; i++) { const a = (i / caps) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * 0.74, 1 + Math.sin(a) * 0.07)); }
  return new THREE.LatheGeometry(pts, rad);
}
export function lanternParts(add) { // add(geometry, color)
  const g = (geo, y, col) => { geo.translate(0, y, 0); add(geo, col); };
  g(new THREE.CylinderGeometry(0.2, 0.15, 0.09, 8), 0.04, '#d8cdb8');
  g(new THREE.CylinderGeometry(0.03, 0.27, 0.17, 8), 0.53, '#d8cdb8');
  g(new THREE.TorusGeometry(0.05, 0.016, 4, 8), 0.66, '#d8cdb8');
  for (let i = 0; i < 6; i++) { const b = new THREE.CylinderGeometry(0.016, 0.016, 0.38, 4), a = (i / 6) * 6.283; b.translate(Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18); g(b, 0.26, '#d8cdb8'); }
}
export function mergeColored(list) {
  const pos = [], nor = [], col = [];
  for (const [g0, c] of list) { const g = g0.index ? g0.toNonIndexed() : g0, k = C(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return r;
}

const MAXR = 30;
export class Rigs {
  constructor(scene) {
    const mat = rigMat(); this.mat = mat;
    const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); scene.add(m); return m; };
    this.limb = mk(mergeColored([[limbGeo(8, 3), '#ffffff']]), MAXR * MAXSEG);
    const l = []; lanternParts((g, c) => l.push([g, c])); this.head = mk(mergeColored(l), MAXR);
    // alevler
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.fp = new Float32Array(MAXR * 2 * 4); this.fc = new Float32Array(MAXR * 2 * 4); this.fv = new Float32Array(MAXR * 2 * 3);
    q.setAttribute('iP', new THREE.InstancedBufferAttribute(this.fp, 4).setUsage(THREE.DynamicDrawUsage)); q.setAttribute('iC', new THREE.InstancedBufferAttribute(this.fc, 4).setUsage(THREE.DynamicDrawUsage)); q.setAttribute('iV', new THREE.InstancedBufferAttribute(this.fv, 3).setUsage(THREE.DynamicDrawUsage));
    this.flame = new THREE.Mesh(q, new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uNoise: U.uNoise, uWater: U.uWater, uClip: U.uClip }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 iP,iC; attribute vec3 iV; varying vec2 vU; varying vec4 vC; varying float vS,vY;
      void main(){ vU=position.xy; vC=iC; vS=iV.z; vec4 c=viewMatrix*vec4(iP.xyz,1.); vec2 d=(viewMatrix*vec4(iV.xy,0.,0.)).xy; vec2 p=position.xy*iP.w;
        if(iV.z>=0.){ p.y=position.y*iP.w*1.7+iP.w*.55; p+=d*(position.y*.5+.5)*iP.w; }
        c.xy+=p; vY=iP.y; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform float uTime,uWater,uClip; uniform sampler2D uNoise; varying vec2 vU; varying vec4 vC; varying float vS,vY;
      void main(){ if(uClip>.5&&vY<uWater) discard; float a;
        if(vS<0.){ float r=length(vU); float k=clamp(1.-r,0.,1.); a=k*k*(.25+.75*k)*.55; gl_FragColor=vec4(vC.rgb*a*vC.a,1.); }
        else { vec2 u=vU; float n=texture2D(uNoise,vec2(u.x*.12+vS,u.y*.16-uTime*1.3+vS)).r-.5; u.x+=n*(.55)*(u.y+1.); float w=mix(.62,.02,smoothstep(-1.,1.,u.y)); w*=smoothstep(-1.,-.62,u.y);
          a=smoothstep(w,w*.25,abs(u.x)); vec3 c=mix(vC.rgb,vec3(1.,.96,.86),smoothstep(.2,1.,a)*smoothstep(.7,-.8,u.y)); gl_FragColor=vec4(c*a*2.3*vC.a,1.); } }`,
    }));
    this.flame.frustumCulled = false; this.flame.renderOrder = 6; scene.add(this.flame);
    this.begin();
  }
  begin() { this.n = 0; this.h = 0; this.f = 0; }
  // o: {x,y,z,yaw,sc,col:Color,mode,alev:Color,fl,vx,vy}
  add(o, st) {
    if (this.h >= MAXR) return;
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), k = o.sc, n = pose(st), M = this.limb.instanceMatrix.array, A = this.limb.geometry.attributes.iCol.array;
    const sx = -s, sz = c; // yan eksen
    for (let i = 0; i < n; i++) {
      const j = i * 7, f0 = seg[j] * k, u0 = seg[j + 1] * k, s0 = seg[j + 2] * k, f1 = seg[j + 3] * k, u1 = seg[j + 4] * k, s1 = seg[j + 5] * k, r = seg[j + 6] * k;
      const ax = f0 * c + s0 * sx, az = f0 * s + s0 * sz, bx = f1 * c + s1 * sx, bz = f1 * s + s1 * sz;
      let yx = bx - ax, yy = u1 - u0, yz = bz - az; const L = Math.hypot(yx, yy, yz) || 1e-3; const nx = yx / L, ny = yy / L, nz = yz / L;
      // x = yan × y
      let ex = ny * sz - nz * 0, ey = nz * sx - nx * sz, ez = nx * 0 - ny * sx; const e = Math.hypot(ex, ey, ez) || 1; ex /= e; ey /= e; ez /= e;
      const zx = ey * nz - ez * ny, zy = ez * nx - ex * nz, zz = ex * ny - ey * nx, tail = i >= n - 4 && i < n - 1, rf = tail ? 0.35 : 1, rs = tail ? 1.5 : 1, o16 = (this.n) * 16;
      M[o16] = ex * r * rf; M[o16 + 1] = ey * r * rf; M[o16 + 2] = ez * r * rf; M[o16 + 3] = 0;
      M[o16 + 4] = yx; M[o16 + 5] = yy; M[o16 + 6] = yz; M[o16 + 7] = 0;
      M[o16 + 8] = zx * r * rs; M[o16 + 9] = zy * r * rs; M[o16 + 10] = zz * r * rs; M[o16 + 11] = 0;
      M[o16 + 12] = o.x + ax; M[o16 + 13] = o.y + u0; M[o16 + 14] = o.z + az; M[o16 + 15] = 1;
      const a4 = this.n * 4; const cc = tail || i === 0 ? o.coat || o.col : o.col; A[a4] = cc.r; A[a4 + 1] = cc.g; A[a4 + 2] = cc.b; A[a4 + 3] = o.mode; this.n++;
    }
    const H = this.head.instanceMatrix.array, B = this.head.geometry.attributes.iCol.array, h = this.h * 16, ca = Math.cos(headP.a), sa = Math.sin(headP.a), kk = k * 1.12;
    // y ekseni: (sin a, cos a) yan düzlemde
    const yx = sa * c, yz = sa * s, xx = ca * c, xz = ca * s;
    H[h] = xx * kk; H[h + 1] = -sa * kk; H[h + 2] = xz * kk; H[h + 3] = 0; H[h + 4] = yx * kk; H[h + 5] = ca * kk; H[h + 6] = yz * kk; H[h + 7] = 0; H[h + 8] = sx * kk; H[h + 9] = 0; H[h + 10] = sz * kk; H[h + 11] = 0;
    const hx = o.x + headP.f * k * c, hy = o.y + headP.u * k, hz = o.z + headP.f * k * s;
    H[h + 12] = hx; H[h + 13] = hy; H[h + 14] = hz; H[h + 15] = 1; const b4 = this.h * 4; B[b4] = o.col.r; B[b4 + 1] = o.col.g; B[b4 + 2] = o.col.b; B[b4 + 3] = o.mode; this.h++;
    const gx = hx + yx * kk * 0.22, gy = hy + ca * kk * 0.22, gz = hz + yz * kk * 0.22;
    if (o.fl > 0) { this.glow(gx, gy, gz, 0.24 * k, o.alev, o.fl, -o.vx * 0.055, -o.vy * 0.045, (o.id || 0) * 0.37 + 0.01); this.glow(gx, gy, gz, o.far ? Math.max(1.9 * k, Math.hypot(gx - this.cx, gz - this.cz) * 0.034) : (o.mode < 0.5 ? 1.5 : 1.9) * k, o.alev, o.fl * (o.mode < 0.5 ? 0.42 : 0.7), 0, 0, -1); }
    o.hx = gx; o.hy = gy; o.hz = gz;
  }
  glow(x, y, z, r, c, a, vx, vy, s) {
    if (this.f >= MAXR * 2) return; const i = this.f++; this.fp.set([x, y, z, r], i * 4); this.fc.set([c.r, c.g, c.b, a], i * 4); this.fv.set([vx, vy, s], i * 3);
  }
  end() {
    this.limb.count = this.n; this.head.count = this.h; this.flame.geometry.instanceCount = this.f;
    for (const m of [this.limb, this.head]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iCol.needsUpdate = true; }
    for (const a of ['iP', 'iC', 'iV']) this.flame.geometry.attributes[a].needsUpdate = true;
  }
}
