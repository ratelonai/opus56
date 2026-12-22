import * as THREE from 'three';
import { smin, smax, ell, sph, cap, grad, project, polygonize } from './sdf.js';
import { rng, noise, clamp, lerp, ss } from './util.js';
import { U, C, mat } from './shade.js';

const R = rng(7), h3 = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
const lin = h => { const c = C(h); return [c.r, c.g, c.b]; };
const OR = lin('#ee7a20'), LT = lin('#f7a04c'), DK = lin('#96380f'), CR = lin('#ffe3c2'), PK = lin('#f3a394');
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- gövde ---------- */
export function bodySDF(x, y, z) {
  let d = ell(x, y, z, .6, 3.8, -1.6, 8.8, 5.1, 6.1);
  d = smin(d, ell(x, y, z, -4.4, 3.5, .4, 4.6, 4.3, 4.5), 2);
  d = smin(d, ell(x, y, z, 6.4, 3.1, 2, 4.7, 4.3, 4.2), 1.5);
  d = smin(d, ell(x, y, z, 8.6, 2.6, -1.6, 3.6, 3.5, 4.2), 2);
  d = smin(d, ell(x, y, z, -5.4, 2.7, 3.2, 3.5, 2.9, 3), 1.4);
  d = smin(d, cap(x, y, z, [6.6, .9, 6], [2.4, .75, 7.2], 1.15, .95), .55);
  return d;
}
function stripe(x, y, z) {
  const w = noise(x * .3 + 9, y * .3, z * .3) * 3.4, s = Math.sin(x * 1.5 + w + (y - 5) * .28);
  return ss(.3, .78, s) * (.55 + .45 * noise(x * .8, y * .8, z * .8 + 4));
}
function bodyCol(x, y, z, n) {
  let c = mix3(OR, LT, noise(x * .5, y * .5, z * .5) * .5);
  c = mix3(c, DK, stripe(x, y, z) * .82);
  c = mix3(c, CR, ss(2.9, .9, y) * ss(2.6, 5.4, z) * .95);
  c = mix3(c, CR, ss(-4.2, -7, x) * ss(4.4, 2.4, y) * .8);
  return c;
}
const bodyDir = (x, y, z, n) => [1, -.55 * (1 - n[1]) - .1, n[2] * .35];

/* ---------- baş ---------- */
export const EYE = [[-1.52, .32, 1.98], [1.52, .32, 1.98]], ER = 1;
export function headSDF(x, y, z, full) {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, .2, -.1, 3.55, 3, 3.05);
  d = smin(d, ell(ax, y, z, 1.85, -.75, .9, 1.85, 1.55, 1.8), .9);
  d = smin(d, cap(x, y, z, [0, .8, 2.3], [0, -.3, 3.05], .72, .5), .7);
  d = smin(d, ell(ax, y, z, .62, -.98, 2.78, .92, .7, .82), .3);
  d = smin(d, ell(x, y, z, 0, -1.72, 2.35, .72, .5, .62), .3);
  d = smin(d, ell(ax, y, z, 1.45, 1.35, 1.75, 1.1, .5, .8), .5);
  if (full === 1) return smin(d, sph(ax, y, z, EYE[1][0], EYE[1][1], EYE[1][2], ER), .12);
  return smax(d, -(sph(ax, y, z, EYE[1][0], EYE[1][1], EYE[1][2], ER + .03)), .16);
}
function headCol(x, y, z) {
  const ax = Math.abs(x); let c = mix3(OR, LT, noise(x, y, z) * .5);
  const top = ss(1.1, 1.8, y) * ss(-2.6, -.5, z);
  let s = ss(.2, .7, Math.cos(x * 4.1 + noise(x, y, z) * .7)) * top * ss(2.1, 1.7, ax);
  const ch = Math.sin((y + .15 - (ax - 2.4) * .35) * 5.2); s = Math.max(s, ss(.35, .8, ch) * ss(2.35, 2.9, ax) * ss(-1.7, -1, y) * ss(1.3, .7, y));
  c = mix3(c, DK, s * .85);
  const mz = h3(x / 1.75, (y + 1.15) / .98, (z - 2.8) / 1.5); c = mix3(c, CR, ss(1.12, .8, mz));
  c = mix3(c, CR, ss(-1.3, -2, y) * .9);
  const e = h3(ax - EYE[1][0], (y - EYE[1][1]) * 1.05, z - EYE[1][2]); c = mix3(c, CR, ss(1.36, 1.12, e) * .5);
  return c;
}
const headDir = (x, y, z) => { const l = h3(x, y + .3); return [x / (l + .3) * 1, (y + .3) / (l + .3), -.9]; };

/* ---------- kulak ---------- */
export function earSDF(x, y, z) {
  let d = Infinity; const h = 2.75;
  // yassı koni
  const t = clamp(y / h, 0, 1), r = lerp(1.42, .16, Math.pow(t, .92));
  d = (h3(x, z * 1.75, y < 0 ? y : y > h ? y - h : 0) - r) * .55;
  d = smax(d, -ell(x, y, z, 0, .75, .95, .98, 1.75, .92), .18);
  return d;
}
function earCol(x, y, z, n) { const inn = ss(.0, .35, z + .12) * ss(1.12, .8, h3(x / 1.0, (y - .75) / 1.7)); return mix3(mix3(OR, DK, .1 + .6 * ss(1.6, 2.7, y)), mix3(PK, CR, ss(.9, 0, y) * .8), inn); }

/* ---------- pati ---------- */
export function pawSDF(x, y, z) {
  let d = cap(x, y, z, [0, .1, -3.4], [0, 0, 1.5], 1.12, 1.18);
  for (const [tx, ty, tz, r] of [[-.78, -.12, 2.15, .5], [-.28, 0, 2.5, .53], [.28, 0, 2.5, .53], [.78, -.12, 2.15, .5]]) d = smin(d, sph(x, y, z, tx, ty, tz, r), .16);
  return d;
}
const pawCol = (x, y, z) => { let c = mix3(OR, DK, ss(.35, .8, Math.sin(z * 2.6 + noise(x, y, z) * 2)) * .7 * ss(.8, -.4, z)); c = mix3(c, CR, ss(-.3, 1.1, z + noise(x * 2, y * 2, z * 2) * .7)); const g = Math.min(Math.abs(Math.abs(x) - .54), Math.abs(x)); return mix3(c, [.2, .07, .04], ss(.075, .01, g) * ss(2.15, 2.55, z) * .5); };

/* ---------- kuyruk ---------- */
const tailCurve = new THREE.CatmullRomCurve3([[9.6, 2.2, -3.5], [12, 1.5, .6], [11.7, 1.25, 5], [8.6, 1.1, 8.3], [4.6, 1.05, 9.7], [1.2, 1.1, 10.1], [-.9, 1.25, 9.7]].map(p => new THREE.Vector3(...p)));
const TN = 34, tp = tailCurve.getSpacedPoints(TN).map(p => p.toArray()), tr = i => lerp(1.3, .98, i / TN) * (i > TN - 3 ? .96 : 1);
function tailT(x, y, z) { let b = 1e9, bt = 0; for (let i = 0; i < TN; i++) { const a = tp[i], c = tp[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); const d = h3(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); if (d < b) { b = d; bt = (i + t) / TN; } } return [bt, b]; }
export function tailSDF(x, y, z) { const [t, d] = tailT(x, y, z); return d - tr(t * TN); }
const tailCol = (x, y, z) => { const [t] = tailT(x, y, z); return mix3(mix3(OR, DK, ss(.1, .6, Math.sin(t * 44)) * .85), DK, ss(.9, .97, t) * .7); };
const tailDir = (x, y, z) => { const [t] = tailT(x, y, z), i = Math.min(TN - 1, t * TN | 0), a = tp[i], b = tp[i + 1]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };

/* ---------- tüy ---------- */
const TAILFN = `uniform vec4 uTail; vec3 tailOff(float t){float k=smoothstep(.45,1.,t);float tip=smoothstep(.72,1.,t);return vec3(sin(uTime*.7+t*3.)*.18*k+uTail.y*k,uTail.x*tip*tip*2.6+.1*k*sin(uTime*.9+t*4.),uTail.z*k);}`;
const blade = (() => { const L = 3, p = [], ix = []; for (let i = 0; i < L; i++) { const t = i / L; p.push(-1, t, 0, 1, t, 0); } p.push(0, 1, 0); for (let i = 0; i < L - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ix.push(L * 2 - 2, L * 2 - 1, L * 2); return { p: new Float32Array(p), ix }; })();
const FURVS = kind => `
uniform sampler2D uComb; uniform vec4 uRip[6]; uniform float uRipA[6]; uniform vec3 uRipC[6]; uniform float uWind,uWide;
attribute vec3 iP,iN,iD; attribute vec4 iC,iM; varying vec3 vC;
${kind === 'TAIL' ? TAILFN : ''}
${kind === 'LID' ? 'uniform vec2 uOpen;' : ''}
void main(){
  vec3 P=iP,N=iN,D=iD; float t=position.y;
  ${kind === 'TAIL' ? 'P+=tailOff(iM.w);' : ''}
  ${kind === 'LID' ? `float a=iM.w>0.?mix(uOpen.x,1.5,iP.y):mix(uOpen.y,-1.5,iP.y); float rr=sqrt(1.-iP.x*iP.x); N=vec3(iP.x,rr*sin(a),rr*cos(a)); P=N*1.06; D=vec3(iP.x*.7,sign(iM.w)*cos(a),-sign(iM.w)*sin(a));` : ''}
  vec3 W=(modelMatrix*vec4(P,1.)).xyz; mat3 M=mat3(modelMatrix); N=normalize(M*N); D=normalize(M*D);
  vec3 V=cameraPosition-W; float dist=length(V); V/=dist;
  if(dot(N,V)<-.42){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);return;}
  vec4 cb=texture2D(uComb,W.xz/40.+.5); vec2 cd=(cb.rg-.502)*2.; float len=iM.x;
  vec3 lay=D*.95; 
  float w1=sin(W.x*.55+W.z*.35-uTime*1.1)+sin(W.x*.21-W.z*.6-uTime*.7+1.7);
  lay+=(vec3(.8,.1,.25)*w1+vec3(sin(uTime*2.3+iM.z*40.),0.,cos(uTime*1.9+iM.z*31.))*.35)*uWind;
  vec3 push=vec3(cd.x,0.,cd.y); push-=N*dot(push,N); lay+=push*2.1;
  vec3 rg=vec3(0.); 
  for(int i=0;i<6;i++){ if(uRip[i].w<0.)continue; vec3 q=W-uRip[i].xyz; float d=length(q); float f=d-uRip[i].w*8.5; float w=exp(-f*f*1.1)*uRipA[i]*exp(-uRip[i].w*.75); lay+=q/(d+.2)*w*1.7; rg+=uRipC[i]*w*1.1; }
  float press=length(cd); float up=1.-min(press*.5,.45);
  vec3 off=len*(N*up*(t*.66-.28*t*t)+lay*(.3*t+.42*t*t)*.9);
  vec3 T=normalize(N*up*(.66-.56*t)+lay*(.3+.84*t)*.9);
  vec3 S=normalize(cross(T,V)); W+=off; 
  float px=dist*.00062; W+=S*position.x*max(iM.y*uWide,px)*(1.-t*t*.82);
  vec3 n=normalize(N+T*.22+S*position.x*.4);
  float sh=shadowAt(${kind === 'LID' ? '.5' : 'iM.x*.45'}*N+W-off,.002);
  float rt=mix(.85,.2,smoothstep(.12,.5,iM.x));float ao=mix(rt,1.,t); 
  vec3 al=iC.rgb*(.82+.36*iM.z)*mix(mix(.75,1.,rt),1.18,t);
  vec3 c=al*lightAt(W,n,sh,ao,.4)*mix(max(.45,rt),1.,t);
  float tl=dot(T,uSunDir); c+=uSunCol*al*pow(max(1.-tl*tl,0.),10.)*.35*sh*t*max(dot(n,uSunDir)+.35,0.);
  float rim=pow(1.-max(dot(n,V),0.),3.); c+=(uSunCol*.5*sh*max(dot(V,-uSunDir)*.6+.55,0.)+uAmbT*.5)*al*rim*t;
  vec3 lv=uLamp-W; c+=al*uLampC.rgb*uLampC.w*.16*t/(1.+dot(lv,lv)*.7);
  c+=al*uCityC*iC.a*uLit*mix(.5,1.2,t);
  c+=al*vec3(1.,.55,.2)*cb.b*.9*t + rg*al*t;
  vC=fogIt(c,W); gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`;
const FURFS = `varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}`;
export const furMats = [];
function furGeo(n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(blade.p, 3)); g.setIndex(blade.ix);
  const a = { iP: 3, iN: 3, iD: 3, iC: 4, iM: 4 }, o = {}; for (const k in a) { o[k] = new Float32Array(n * a[k]); g.setAttribute(k, new THREE.InstancedBufferAttribute(o[k], a[k])); }
  g.instanceCount = n; g.userData.full = n; return [g, o];
}
function furMesh(g, kind, uniforms = {}) {
  const m = mat({ vs: FURVS(kind), fs: FURFS, side: THREE.DoubleSide, uniforms: { uWide: { value: 1 }, ...uniforms } });
  furMats.push({ g, m }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
// Örgü yüzeyine alan ağırlıklı tüy ekimi
function plant(M, sdf, n, o) {
  const { pos, nor, idx } = M, cum = new Float32Array(idx.length / 3); let A = 0;
  for (let i = 0; i < cum.length; i++) {
    const [a, b, c] = [idx[i * 3] * 3, idx[i * 3 + 1] * 3, idx[i * 3 + 2] * 3], u = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], v = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const ar = h3(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    const cx = (pos[a] + pos[b] + pos[c]) / 3, cy = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, cz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    A += ar * (o.dens ? o.dens(cx, cy, cz, [nor[a], nor[a + 1], nor[a + 2]]) : 1); cum[i] = A;
  }
  const [g, at] = furGeo(n); let k = 0;
  for (let q = 0; q < n * 1.6 && k < n; q++) {
    const r = R() * A; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; cum[m] < r ? lo = m + 1 : hi = m; }
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, a = idx[lo * 3] * 3, b = idx[lo * 3 + 1] * 3, c = idx[lo * 3 + 2] * 3;
    const f = (B, i) => B[a + i] * w + B[b + i] * u + B[c + i] * v; const p = [f(pos, 0), f(pos, 1), f(pos, 2)]; let N = [f(nor, 0), f(nor, 1), f(nor, 2)]; const l = h3(...N) || 1; N = N.map(e => e / l);
    const L = o.len(p[0], p[1], p[2], N); if (L <= 0.02) continue;
    let D = o.dir(p[0], p[1], p[2], N); const j = .55 * (noise(p[0] * 1.6, p[1] * 1.6, p[2] * 1.6) - .5) * 2, j2 = .55 * (noise(p[0] * 1.6 + 40, p[1] * 1.6, p[2] * 1.6) - .5) * 2;
    const dl = h3(...D); D = [D[0] / dl + j + (R() - .5) * .3, D[1] / dl + (R() - .5) * .3, D[2] / dl + j2 + (R() - .5) * .3];
    const dn = D[0] * N[0] + D[1] * N[1] + D[2] * N[2]; D = [D[0] - N[0] * dn, D[1] - N[1] * dn, D[2] - N[2] * dn];
    const c3 = o.col(p[0], p[1], p[2], N), rnd = R(), LL = L * (.7 + .5 * noise(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2 + 7) + .25 * rnd);
    at.iP.set(p, k * 3); at.iN.set(N, k * 3); at.iD.set(D, k * 3); at.iC.set([...c3, o.glow ? o.glow(p[0], p[1], p[2]) : 0], k * 4); at.iM.set([LL, o.w * (.75 + .5 * R()), rnd, o.par ? o.par(p[0], p[1], p[2]) : 0], k * 4); k++;
  }
  g.instanceCount = g.userData.full = k; return g;
}
export function baseGeo(M, col, par) {
  const g = new THREE.BufferGeometry(), n = M.pos.length / 3, c = new Float32Array(n * 3), t = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]]; c.set(col(...p, [M.nor[i * 3], M.nor[i * 3 + 1], M.nor[i * 3 + 2]]), i * 3); if (par) t[i] = par(...p); }
  g.setAttribute('position', new THREE.BufferAttribute(M.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aT', new THREE.BufferAttribute(t, 1)); g.setIndex(new THREE.BufferAttribute(M.idx, 1)); return g;
}
const skinMat = (tail, k = .42) => mat({
  vs: `attribute vec3 color;attribute float aT;varying vec3 vP,vN,vK;${tail ? TAILFN : ''}void main(){vec3 p=position;${tail ? 'p+=tailOff(aT);' : ''}vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vK=color;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `varying vec3 vP,vN,vK;void main(){vec3 N=normalize(vN);float n=vn(vP.xz*vec2(6.,14.)+vP.y*9.);vec3 c=vK*(${k.toFixed(2)}+.25*n)*lightAt(vP,N,shadowAt(vP+N*.25,.002),.6,.4);gl_FragColor=vec4(fogIt(c,vP),1.);}`
});
const tailDepth = `attribute float aT;uniform float uTime;${TAILFN}void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position+tailOff(aT),1.);}`;

/* ---------- göz ---------- */
function eyeMat() {
  return mat({
    uniforms: { uOpen: { value: new THREE.Vector2(-.26, -.27) }, uGaze: { value: new THREE.Vector3(0, 0, 1) }, uPupil: { value: .2 }, uRef: { value: null }, uRefOn: { value: 0 }, uRt: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uIris: { value: C('#8fae2a') }, uIris2: { value: C('#f2b32c') } },
    vs: `uniform vec2 uOpen;varying vec3 vL,vP,vN;varying float vLid;
    void main(){vec3 n=normalize(position);float a=atan(n.y,n.z);float m=max(smoothstep(uOpen.x-.015,uOpen.x+.05,a),smoothstep(uOpen.y+.015,uOpen.y-.05,a));if(n.z<0.&&abs(a)>1.57)m=1.;
    vLid=m;vL=n;vec3 p=n*(1.+.06*m);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fs: `uniform vec2 uOpen;uniform vec3 uGaze,uIris,uIris2,uRt,uUp;uniform float uPupil,uRefOn;uniform sampler2D uRef;varying vec3 vL,vP,vN;varying float vLid;
    void main(){vec3 n=normalize(vL),N=normalize(vN),V=normalize(cameraPosition-vP);float a=atan(n.y,n.z);
    float du=uOpen.x-a,dl=a-uOpen.y; float sq=sqrt(max(1.-n.x*n.x,0.)); float ed=min(du,dl)*sq; float aa=fwidth(ed)+.002;
    float sh=shadowAt(vP+N*.3,.002);
    vec3 lidc=mix(${OR.map(v => v.toFixed(4)).join(',').replace(/^/, 'vec3(')}),${CR.map(v => v.toFixed(4)).join(',').replace(/^/, 'vec3(')}),.25);
    vec3 lid=lidc*.95*lightAt(vP,N,sh,.8,.4); float line=smoothstep(-.1,-.045,ed); lid=mix(lid,vec3(.018,.007,.006)*(1.+4.*lightAt(vP,N,sh,.8,.4)),line);
    vec3 g=normalize(uGaze); vec3 rx=normalize(cross(vec3(0,1,0),g)),ry=cross(g,rx);
    vec3 Vl=normalize(vec3(dot(V,uRt),dot(V,uUp),dot(V,normalize(cross(uRt,uUp)))));
    vec2 q=vec2(dot(n,rx),dot(n,ry)); q-=(vec2(dot(Vl,rx),dot(Vl,ry)))*.16*(1.-dot(q,q));
    float r=length(q),th=atan(q.y,q.x);
    float w=mix(.055,.62,uPupil),h=mix(.66,.68,uPupil); vec2 pq=abs(q)/vec2(w,h); float pd=pow(pow(pq.x,mix(1.15,2.,uPupil))+pow(pq.y,mix(1.6,2.,uPupil)),.7);
    float pup=smoothstep(1.03,.95,pd);
    float fib=vn(vec2(th*26.,r*5.))*.5+vn(vec2(th*62.+3.,r*9.))*.35+vn(vec2(th*9.,r*2.))*.3;
    vec3 ir=mix(uIris2,uIris,smoothstep(.18,.72,r+.22*(fib-.5))); ir*=.42+1.0*fib; ir=mix(ir,uIris2*1.5,smoothstep(1.6,1.,pd)*.55);
    ir*=smoothstep(.98,.7,r)*.95+.05;
    vec3 Nf=normalize(N-.55*(rx*q.x+ry*q.y)); 
    vec3 L=normalize(uLamp-vP); float caustic=pow(max(dot(normalize(vec3(-q,.55)),normalize(vec3(dot(L,uRt),dot(L,uUp),.55))),0.),3.);
    vec3 e=ir*(uAmbT*.9+uSunCol*.15*sh+uLampC.rgb*uLampC.w*(.05+.16*caustic)); e=mix(e,vec3(.004,.003,.006),pup);
    vec3 Rr=reflect(-V,N); float fr=.045+.7*pow(1.-max(dot(N,V),0.),4.);
    e+=mix(uFogC,uAmbT,smoothstep(-.1,.6,Rr.y))*fr*1.4; float lp=max(dot(Rr,L),0.); e+=uLampC.rgb*(pow(lp,900.)*3.+pow(lp,60.)*.035);
    e+=uSunCol*pow(max(dot(Rr,normalize(uSunDir+vec3(.35,-.1,1.1))),0.),700.)*5.;
    vec2 uv=vec2(dot(Rr,uRt),dot(Rr,uUp))-vec2(dot(L,uRt),dot(L,uUp)); uv=vec2(-uv.x,uv.y)*.36+vec2(.5,.52);
    if(uRefOn>0.&&dot(Rr,L)>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){vec4 rf=texture2D(uRef,uv);e=mix(e,rf.rgb*vec3(1.,1.,.85),rf.a*uRefOn*.92);}
    float occ=smoothstep(0.,.32,du*sq); e*=mix(.12,1.,occ)*mix(.5,1.,smoothstep(0.,.14,dl*sq));
    vec3 c=mix(lid,e,smoothstep(-aa,aa,ed)*step(0.,n.z)); gl_FragColor=vec4(fogIt(c,vP),1.);}`
  });
}

export function buildCat(H) { // H: şehir maskesi/ışığı veren nesne
  const root = new THREE.Group(), parts = [], shadows = [];
  const add = (name, g, sdf, parent = root) => { parent.add(g); parts.push({ name, g, sdf, inv: new THREE.Matrix4() }); return g; };
  const skin = skinMat(false), skinT = skinMat(true), skinP = skinMat(false, .74);
  const cast = (geo, src, tail) => shadows.push({ geo, src, tail });
  // gövde
  const body = add('body', new THREE.Group(), bodySDF);
  const mB = polygonize(bodySDF, [-10, -1, -9], [13.5, 10.4, 9.6], .23), gB = baseGeo(mB, bodyCol); body.add(new THREE.Mesh(gB, skin)); cast(gB, body);
  body.add(furMesh(plant(mB, bodySDF, 62000, { w: .052, dens: (x, y, z, n) => y < 0 ? .05 : (z < -5.5 ? .3 : 1) * (y > 6 ? 1.25 : 1), len: (x, y, z) => (y < -.3 ? 0 : 1) * .92 * (z > 5.2 && y < 2.4 ? .55 : 1) * H.mask(x, z, y), dir: bodyDir, col: bodyCol, glow: H.glow })));
  // baş
  const head = add('head', new THREE.Group(), headSDF); head.position.set(-5.5, 4.05, 6.5); head.rotation.set(-.1, .1, -.07);
  const mH = polygonize(headSDF, [-4, -3.2, -3.6], [4, 3.7, 4.2], .11), gH = baseGeo(mH, headCol); head.add(new THREE.Mesh(gH, skin)); cast(gH, head);
  const eyeD = (x, y, z) => h3(Math.abs(x) - EYE[1][0], y - EYE[1][1], z - EYE[1][2]);
  head.add(furMesh(plant(mH, headSDF, 46000, { w: .0165, dens: (x, y, z) => (z < -1.8 ? .35 : 1) * (z > 1.2 ? 1.7 : 1),
    len: (x, y, z) => { const e = eyeD(x, y, z), ax = Math.abs(x); if (e < 1.09) return 0; if (h3(x, (y + .42) * 1.3, (z - 3.6)) < .36) return 0; const f = ss(1.6, 3.4, z), ck = ss(1.9, 3.1, ax) * ss(1, -1, y); return lerp(lerp(.62, .25, f), .95, ck * .8) * lerp(.4, 1, ss(1.09, 1.6, e)); }, dir: headDir, col: headCol })));
  // gözler
  const eyes = EYE.map((e, i) => {
    const g = new THREE.Group(); g.position.set(...e); g.rotation.set(-.04, i ? .3 : -.3, i ? .16 : -.16); head.add(g);
    const m = eyeMat(); g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 72, 110), m));
    const n = 7600, [fg, at] = furGeo(n); for (let k = 0; k < n; k++) { const s = R() < .66 ? 1 : -1, u = .05 + .95 * Math.pow(R(), .8); at.iP.set([(R() * 2 - 1) * .93, u, 0], k * 3); at.iD.set([0, 1, 0], k * 3); at.iN.set([0, 0, 1], k * 3); at.iC.set([...mix3(mix3(OR, CR, .45), OR, ss(.06, .5, u) * (s > 0 ? .9 : .5)), 0], k * 4); at.iM.set([.095 * lerp(.4, 1, ss(.05, .4, u)) * (.8 + .4 * R()), .009, R(), s], k * 4); }
    g.add(furMesh(fg, 'LID', { uOpen: m.uniforms.uOpen })); return { g, m, u: m.uniforms };
  });
  // burun, ağız, bıyık
  const { solidNose, face } = faceBits(headSDF); head.add(solidNose, face);
  // kulaklar
  const mE = polygonize(earSDF, [-1.8, -.6, -1.2], [1.8, 3.1, 1.2], .1), gE = baseGeo(mE, earCol);
  const fE = plant(mE, earSDF, 5200, { w: .024, len: (x, y, z, n) => y < -.2 ? 0 : (ss(0, .35, z + .12) * ss(1.0, .75, h3(x, (y - .75) / 1.7)) > .5 ? (y < .7 ? .6 : .12) : .3), dir: (x, y, z) => [-x * .25, 1, 0], col: earCol });
  const ears = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 2.05, 1.95, -.35); p.rotation.set(-.12, s * .32, -s * .34); add('ear', p, earSDF, head); p.add(new THREE.Mesh(gE, skinP), furMesh(fE)); cast(gE, p); p.userData.base = p.rotation.clone(); return p; });
  // patiler
  const mP = polygonize(pawSDF, [-1.8, -1.6, -4.8], [1.8, 1.8, 3.4], .12), gP = baseGeo(mP, pawCol);
  const fP = plant(mP, pawSDF, 9500, { w: .028, len: (x, y, z) => lerp(.46, .11, ss(-.6, 1.5, z)), dir: (x, y, z) => [x * .2, -.15, 1], col: pawCol });
  const paws = [[-7.3, 1.0, 8, -.1], [-3.9, .95, 8.1, .12]].map(([x, y, z, r]) => { const p = add('paw', new THREE.Group(), pawSDF); p.position.set(x, y, z); p.rotation.y = r; p.add(new THREE.Mesh(gP, skinP), furMesh(fP)); cast(gP, p); p.userData.base = p.position.clone(); return p; });
  // kuyruk
  const tail = add('tail', new THREE.Group(), tailSDF);
  const mT = polygonize(tailSDF, [-2.6, -.8, -5], [14, 3.8, 11.8], .2), gT = baseGeo(mT, tailCol, (x, y, z) => tailT(x, y, z)[0]); tail.add(new THREE.Mesh(gT, skinT)); cast(gT, tail, true);
  tail.add(furMesh(plant(mT, tailSDF, 15000, { w: .04, dens: (x, y, z) => y < -.2 ? .1 : 1, len: (x, y, z) => y < -.5 ? 0 : .66, dir: tailDir, col: tailCol, par: (x, y, z) => tailT(x, y, z)[0] }), 'TAIL'));

  const v = new THREE.Vector3();
  const dist = (x, y, z) => { let d = 1e9, w = null; for (const p of parts) { v.set(x, y, z).applyMatrix4(p.inv); const e = p.sdf(v.x, v.y, v.z); if (e < d) { d = e; w = p; } } return [d, w]; };
  const refresh = () => { root.updateMatrixWorld(true); for (const p of parts) p.inv.copy(p.g.matrixWorld).invert(); };
  function pick(o, d) { let t = 0; const t0 = Math.max(0, (o.y - 11) / Math.max(1e-3, -d.y) * (d.y < 0 ? 1 : 0)); t = o.y > 11 && d.y < 0 ? t0 : 0; for (let i = 0; i < 56 && t < 120; i++) { const [e, w] = dist(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (e < .03) return { t, part: w }; t += Math.max(e * .9, .02); } return null; }
  const dirAt = (part, P) => { v.copy(P).applyMatrix4(part.inv); const f = { body: bodyDir, head: headDir, tail: tailDir, paw: () => [0, 0, 1], ear: () => [0, 1, 0] }[part.name]; const n = grad(part.sdf, v.x, v.y, v.z), d = f(v.x, v.y, v.z, n), D = new THREE.Vector3(...d); const N = new THREE.Vector3(...n); D.addScaledVector(N, -D.dot(N)).normalize().transformDirection(part.g.matrixWorld); N.transformDirection(part.g.matrixWorld); return { D, N }; };
  return { root, body, head, eyes, ears, paws, tail, parts, shadows, tailDepth, pick, refresh, dirAt, dist, skin };
}

function faceBits(f) {
  const g = new THREE.SphereGeometry(1, 40, 30), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = .72 + .34 * y; x *= w * .46; const nos = Math.exp(-((Math.abs(x) - .2) ** 2 + (y + .15) ** 2 * .35) * 34) * (z > 0 ? 1 : 0); p.setXYZ(i, x, y * .27 + Math.abs(x) * .12, z * .27 - nos * .12); } g.computeVertexNormals();
  const solidNose = new THREE.Mesh(g, noseMat()); solidNose.position.set(0, -.4, 3.42); solidNose.rotation.x = -.18;
  const P = [], N = [], I = [], K = [];
  const tube = (pts, r, col) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), t = new THREE.TubeGeometry(c, 20, 1, 5), b = P.length / 3, a = t.attributes.position, cp = c.getSpacedPoints(20); for (let i = 0; i < a.count; i++) { const k = Math.floor(i / 6), q = cp[k], rr = r(k / 20); P.push(q.x + (a.getX(i) - q.x) * rr, q.y + (a.getY(i) - q.y) * rr, q.z + (a.getZ(i) - q.z) * rr); N.push(t.attributes.normal.getX(i), t.attributes.normal.getY(i), t.attributes.normal.getZ(i)); K.push(...col); } for (const i of t.index.array) I.push(i + b); };
  const on = (x, y, o = .03) => { const q = project(f, [x, y, 3.4], 8), n = grad(f, ...q); return [q[0] + n[0] * o, q[1] + n[1] * o, q[2] + n[2] * o]; };
  const dark = [.05, .015, .012];
  tube([on(0, -.62, .15), on(0, -.8, .17), on(0, -1.02, .16)], () => .035, dark);
  for (const s of [-1, 1]) {
    tube([on(0, -1.02, .16), on(s * .28, -1.26, .16), on(s * .62, -1.36, .16), on(s * 1, -1.22, .15), on(s * 1.22, -1, .13)], t => .045 * (1 - t * .75), dark);
    for (let i = 0; i < 6; i++) { const a = on(s * (.75 + .16 * (i % 3)), -.72 - .22 * (i / 2 | 0), 0), y = [.5, .2, .06, -.2, -.45, -.75][i], l = [4.1, 4.6, 4.9, 4.6, 4, 3.4][i]; tube([a, [a[0] + s * l * .35, a[1] + y * .7 + .14, a[2] + .55], [a[0] + s * l * .72, a[1] + y * 1.2 - .02, a[2] + .2], [a[0] + s * l, a[1] + y * 1.5 - .5, a[2] - .7]], t => .028 * (1 - t * .85), [1, .95, .86]); }
  }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); h.setIndex(I);
  return { solidNose, face: new THREE.Mesh(h, SOLID({ vc: 1 })) };
}
import { solid as SOLID } from './shade.js';
const noseMat = () => SOLID({ color: '#e8807a', gloss: .5 });
