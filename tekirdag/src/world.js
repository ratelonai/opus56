import * as THREE from 'three';
import { bodySDF, headSDF, earSDF, tailSDF, pawSDF, baseGeo } from './cat.js';
import { polygonize, smin } from './sdf.js';
import { B, cityMat, height, CC } from './city.js';
import { rng, noise, lerp, ss } from './util.js';
import { U, C, mat, solid } from './shade.js';

export function sky() {
  const u = { uZen: { value: C('#000') }, uHor: { value: C('#000') }, uStar: { value: 1 }, uMoon: { value: new THREE.Vector3(-.3, .135, -1).normalize() }, uMoonA: { value: 1 }, uSunA: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vs: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.99999;}`,
    fs: `uniform vec3 uZen,uHor,uMoon;uniform float uStar,uMoonA,uSunA;varying vec3 vD;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.6));
    float g=max(dot(d,uGlowDir),0.);c+=uGlowC*(pow(g,6.)*.55+pow(g,40.)*.5);
    c+=uSunA*vec3(1.,.72,.38)*(smoothstep(.99955,.9997,g)*9.+pow(g,900.)*1.2);
    vec2 q=vec2(atan(d.x,-d.z),d.y)*vec2(1.,1.15); float s=0.; for(int k=0;k<3;k++){float z=34.+float(k)*32.;vec2 i=floor(q*z),f=fract(q*z);float h=h21(i+float(k)*17.);vec2 o=vec2(h21(i+3.),h21(i+9.))*.7+.15;float r=length(f-o);s+=step(.86,h)*exp(-r*r*(260.-60.*float(k)))*(.5+.5*sin(uTime*(1.+h*3.)+h*90.))*(h-.8)*9.;}
    float mw=fbm(q*3.+vec2(0.,q.x*1.2)); float band=exp(-pow((d.y-.42-d.x*.45)*3.2,2.)); c+=uStar*(s*vec3(.85,.92,1.2)*smoothstep(.02,.2,d.y)+band*pow(mw,2.)*vec3(.12,.11,.2));
    float md=dot(d,uMoon); float a=acos(min(md,1.)); vec3 mx=normalize(cross(vec3(0,1,0),uMoon)),my=cross(uMoon,mx); vec2 mp=vec2(dot(d,mx),dot(d,my))/.046; float disc=smoothstep(1.,.96,length(mp));
    float cr=0.; cr=max(cr,smoothstep(.36,.3,length((mp-vec2(0.,-.22))*vec2(.85,1.)))); cr=max(cr,smoothstep(.15,.11,length(mp-vec2(-.42,.12)))); cr=max(cr,smoothstep(.16,.12,length(mp-vec2(-.15,.38)))); cr=max(cr,smoothstep(.16,.12,length(mp-vec2(.18,.37)))); cr=max(cr,smoothstep(.15,.11,length(mp-vec2(.44,.1))));
    vec3 mc=vec3(1.,.95,.82)*(1.55-.35*cr-.25*vn(mp*4.)); c=mix(c,mc,disc*uMoonA); c+=uMoonA*vec3(.55,.62,.9)*(exp(-a*9.)*.16+exp(-a*34.)*.3)*(1.-disc);
    c=mix(uFogC+uGlowC*pow(g,6.)*.55,c,smoothstep(.0,.07,d.y));gl_FragColor=vec4(c,1.);}`
  })); m.frustumCulled = false; m.renderOrder = -5; m.userData.u = u; return m;
}
export function mist() {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat({
    vs: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fs: `varying vec3 vP;float hh(vec2 p){float t=uTime*.018;return fbm(p*.055+vec2(t,t*.6))+.42*fbm(p*.17-vec2(t*2.,-t));}
    void main(){vec2 p=vP.xz;float l=length(vP-cameraPosition);float e=.5+l*.012;float a=hh(p);vec3 n=normalize(vec3(a-hh(p+vec2(e,0.)),.24*e,a-hh(p+vec2(0.,e))));
    float d=max(dot(n,normalize(uSunDir+vec3(0,.15,0)))+.25,0.);vec3 c=uMist*(.62+.62*a)+uSunCol*d*.16*smoothstep(.25,.9,a);
    vec3 L=uLamp-vP;c+=uLampC.rgb*uLampC.w*.12/(1.+dot(L,L)*.1); vec3 q=vP-vec3(1.,6.,0.);c+=uCityC*uLit*2.6/(1.+dot(q,q)*.03);
    vec3 v=(vP-cameraPosition)/l;float g=pow(max(dot(v,uGlowDir),0.),6.);vec3 fc=uFogC+uGlowC*g*.55;gl_FragColor=vec4(mix(c+uGlowC*g*.3,fc,1.-exp(-pow(l*uFogD,1.4))),1.);}`
  })); g.position.y = .2; return g;
}
export function puffs(n = 44) {
  const R = rng(5), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = []; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, k = 1 + R() * .5; a.push(1 + Math.cos(t) * 16 * k, .2 + R() * .7, 2.5 + Math.sin(t) * 12.5 * k, 3 + R() * 3.6); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, mat({
    transparent: true, depthWrite: false, vs: `attribute vec4 iA;varying vec2 vU;varying vec3 vP;varying float vR,vY;void main(){vU=position.xy;vR=fract(iA.w*7.3+iA.x);vec3 c=iA.xyz+vec3(sin(uTime*.05+vR*20.)*2.5,0.,cos(uTime*.04+vR*30.)*1.5);vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*vec2(iA.w*1.7,iA.w*.52);vP=c;vY=c.y+position.y*iA.w*.52;gl_Position=projectionMatrix*v;}`,
    fs: `varying vec2 vU;varying vec3 vP;varying float vR,vY;void main(){float r=length(vU);float f=fbm(vU*1.6+vR*40.+uTime*.03);float a=smoothstep(1.,.1,r+.55*(f-.35))*smoothstep(1.,.72,r)*.5*smoothstep(.25,1.7,vY);vec3 L=uLamp-vP;vec3 c=uMist*(.85+.5*f)+uSunCol*.05*f+uLampC.rgb*uLampC.w*.1/(1.+dot(L,L)*.1);gl_FragColor=vec4(fogIt(c,vP+vec3(0,3,0)),a);}`
  })); m.frustumCulled = false; m.renderOrder = 5; return m;
}
/* Parıltı ve toz: tek nokta bulutu */
export function particles(N = 420) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(N * 3), K = new Float32Array(N * 4), S = new Float32Array(N * 2); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 4)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2));
  const u = { uPx: { value: 900 } }, m = new THREE.Points(g, mat({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vs: `attribute vec4 aK;attribute vec2 aS;uniform float uPx;varying vec4 vK;varying float vT;void main(){vK=aK;vT=aS.y;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=aS.x*uPx/max(-v.z,.1);}`,
    fs: `varying vec4 vK;varying float vT;void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float r=length(p),a;
    if(vT<.5)a=exp(-r*r*4.5)*smoothstep(1.,.6,r);
    else if(vT<1.5){a=smoothstep(.36,.28,length((p-vec2(-.25,-.5))*vec2(.8,1.1)));a=max(a,step(abs(p.x-.12),.06)*step(-.5,p.y)*step(p.y,.75));a=max(a,smoothstep(.1,.04,abs(p.y-.62+(p.x-.12)*.7))*step(.1,p.x)*step(p.x,.55));}
    else if(vT<2.5){a=smoothstep(.12,.06,abs(r-.86));}
    else {float th=atan(p.y,p.x);a=smoothstep(.95,.2,r)*(.25+.75*pow(abs(cos(th*6.)),6.))*step(-.2,p.y+.2)+smoothstep(.16,.1,r);}
    if(a<.01)discard;gl_FragColor=vec4(vK.rgb*a*max(vK.a,0.),vT>2.5?a*.5*vK.a:0.);}`
  })); m.frustumCulled = false; m.renderOrder = 9;
  const L = []; const add = o => { if (L.length < N) L.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: .7, b: .3, a: 1, s: .3, k: 0, t: 0, life: 2, grow: 0, ...o }); return L[L.length - 1]; };
  return { m, u, L, add, update(dt) { for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; if (p.once ? p.seen : p.t > p.life) { L[i] = L[L.length - 1]; L.pop(); } } for (let i = 0; i < L.length; i++) { const p = L[i], f = p.t / p.life; p.seen = 1; if (p.tick) p.tick(p, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; P.set([p.x, p.y, p.z], i * 3); const a = p.a * (p.hold ? 1 : Math.min(1, f * 6) * (1 - f)); K.set([p.r, p.g, p.b, a], i * 4); S.set([p.s + p.grow * p.t, p.k], i * 2); } g.setDrawRange(0, L.length); for (const k of ['position', 'aK', 'aS']) g.attributes[k].needsUpdate = true; } };
}

/* ---------- ufuktaki tepeler ---------- */
export const HILLS = [ // ad, konum(x,z), ölçek, dönüş, tip, renkler, göz renkleri
  { n: 'VAN', x: -47, z: -38, s: 1.75, r: .5, t: 0, a: '#fff6ea', b: '#e08a3c', e: ['#3f9be8', '#f0a21e'] },
  { n: 'ANKARA', x: 44, z: -44, s: 1.9, r: -.45, t: 1, a: '#f3f1f4', b: '#a7a3b4', e: ['#58b06a', '#58b06a'] },
  { n: 'SİYAM', x: -14, z: -88, s: 2.5, r: .12, t: 2, a: '#f1dcbc', b: '#3b2721', e: ['#4fa4f2', '#4fa4f2'] },
  { n: 'BOMBAY', x: 92, z: -104, s: 2.9, r: -.5, t: 3, a: '#17141a', b: '#17141a', e: ['#f0b01e', '#f0b01e'] },
  { n: 'LONDRA', x: 34, z: -150, s: 3.4, r: -.2, t: 4, a: '#7f8a9c', b: '#6b7688', e: ['#f09a22', '#f09a22'] },
  { n: '', x: -104, z: -112, s: 3, r: .6, t: 5, a: '#a08a70', b: '#40342c', e: ['#a9c23a', '#a9c23a'] },
  { n: '', x: -66, z: -205, s: 4, r: .3, t: 6, a: '#fbeedd', b: '#d8752c', e: ['#a9c23a', '#a9c23a'] },
  { n: '', x: 150, z: -215, s: 4.4, r: -.55, t: 5, a: '#e8913f', b: '#a3481a', e: ['#a9c23a', '#a9c23a'] },
  { n: '', x: -190, z: -230, s: 4.6, r: .7, t: 7, a: '#f4efe8', b: '#1f1c22', e: ['#a9c23a', '#a9c23a'] },
  { n: '', x: 70, z: -290, s: 5, r: -.2, t: 3, a: '#2a2630', b: '#2a2630', e: ['#a9c23a', '#a9c23a'] },
];
export function hills() {
  const HP = new THREE.Vector3(-5.5, 4.05, 6.5), hm = new THREE.Matrix4().compose(HP, new THREE.Quaternion().setFromEuler(new THREE.Euler(-.1, .1, -.07)), new THREE.Vector3(1, 1, 1));
  const eI = [-1, 1].map(s => new THREE.Matrix4().compose(new THREE.Vector3(s * 2.05, 1.95, -.35), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, s * .32, -s * .34)), new THREE.Vector3(1, 1, 1)).invert()), v = new THREE.Vector3();
  const hf = (x, y, z) => { let d = headSDF(x, y, z, 1); for (const m of eI) { v.set(x, y, z).applyMatrix4(m); d = smin(d, earSDF(v.x, v.y, v.z), .25); } return d; };
  const paw = (x, y, z) => Math.min(pawSDF(x + 7.3, y - 1, z - 8), pawSDF(x + 3.9, y - .95, z - 8.1));
  const bf = (x, y, z) => Math.min(smin(bodySDF(x, y, z), tailSDF(x, y, z), .2), paw(x, y, z));
  const M1 = polygonize(bf, [-10, -1, -9], [14.4, 10.4, 12.4], .42), M2 = polygonize(hf, [-4.4, -3.2, -3.6], [4.4, 5.2, 4.2], .24);
  const n1 = M1.pos.length / 3, n = n1 + M2.pos.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), loc = new Float32Array(n * 4), idx = new Uint32Array(M1.idx.length + M2.idx.length);
  pos.set(M1.pos); nor.set(M1.nor); idx.set(M1.idx); for (let i = 0; i < M2.idx.length; i++) idx[M1.idx.length + i] = M2.idx[i] + n1;
  const earAt = (x, y, z) => { let d = 1e9; for (const m of eI) { v.set(x, y, z).applyMatrix4(m); d = Math.min(d, earSDF(v.x, v.y, v.z)); } return d < .12 && y > 2.2 ? 1 : 0; };
  for (let i = 0; i < n1; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const e = tailSDF(x, y, z) < .3 || (paw(x, y, z) < .3 && z > 8.6) ? 2 : 0; loc.set([x, y, z, e], i * 4); }
  for (let i = 0; i < M2.pos.length / 3; i++) { const q = [M2.pos[i * 3], M2.pos[i * 3 + 1], M2.pos[i * 3 + 2]]; loc.set([...q, earAt(...q) ? 4 : 3], (n1 + i) * 4); v.set(...q).applyMatrix4(hm); pos.set(v.toArray(), (n1 + i) * 3); v.set(M2.nor[i * 3], M2.nor[i * 3 + 1], M2.nor[i * 3 + 2]).transformDirection(hm); nor.set(v.toArray(), (n1 + i) * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aL', new THREE.BufferAttribute(loc, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const PAT = `uniform vec3 uCa,uCb;uniform float uTy,uRev;
  vec3 pat(vec4 L){ vec3 p=L.xyz; float w=vn(p.xz*.32+p.y*.2)*3.2; float st=smoothstep(.2,.75,sin(p.x*1.5+w+p.y*.3)); float pt=step(1.5,L.w);
    float hd=step(2.5,L.w), ear=step(3.5,L.w); float bl=smoothstep(.5,.62,vn(p.xz*.23+uTy*7.)); float cap=hd*max(ear,smoothstep(1.2,2.,p.y)*smoothstep(.35,.9,abs(p.x)));
    if(uTy<.5)return mix(uCa,uCb,max(cap,step(1.5,L.w)*step(L.w,2.5)*.85));
    if(uTy<1.5)return mix(uCa,uCb,.55*smoothstep(.3,.8,vn(p.xy*.3+p.z*.2))*(1.-hd*.6));
    if(uTy<2.5)return mix(uCa,uCb,max(max(ear,step(1.5,L.w)*step(L.w,2.5)),hd*smoothstep(3.,1.7,length((p-vec3(0.,-.5,3.))*vec3(1.,1.,.8)))));
    if(uTy<4.5)return uCa*(.9+.2*vn(p.xz));
    if(uTy<5.5)return mix(uCa,uCb,(hd>.5?smoothstep(.2,.7,cos(p.x*4.1))*smoothstep(.9,1.7,p.y):st)*.85);
    if(uTy<6.5)return mix(mix(uCa,uCb,bl),vec3(.03,.025,.03),smoothstep(.6,.66,vn(p.xz*.27+31.)));
    return mix(uCa,uCb,max(bl,cap)); }`;
  // iri tüyler
  const R = rng(3), NT = 11000, fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.7, .5, 0, .7, .5, 0, 0, 1, 0], 3)); fg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const a1 = new Float32Array(NT * 3), a2 = new Float32Array(NT * 3), a3 = new Float32Array(NT * 4); for (let k = 0; k < NT;) { const i = (R() * n) | 0; if (pos[i * 3 + 1] < 0 || (loc[i * 4 + 3] === 3 && loc[i * 4 + 2] > 2.2)) continue; a1.set([pos[i * 3] + (R() - .5) * .3, pos[i * 3 + 1], pos[i * 3 + 2] + (R() - .5) * .3], k * 3); a2.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], k * 3); a3.set([loc[i * 4], loc[i * 4 + 1], loc[i * 4 + 2], loc[i * 4 + 3]], k * 4); k++; }
  fg.setAttribute('iP', new THREE.InstancedBufferAttribute(a1, 3)); fg.setAttribute('iN', new THREE.InstancedBufferAttribute(a2, 3)); fg.setAttribute('iL', new THREE.InstancedBufferAttribute(a3, 4)); fg.instanceCount = NT;
  // küçük şehir
  const b = new B(), W = ['#d9694f', '#e9b44c', '#5fa8a0', '#6f93c4', '#ecdcc2', '#cf7f92'].map(C), RF = C('#9a4530'); for (let i = 0; i < 34; i++) { const a = R() * 6.28, q = Math.sqrt(R()), x = CC[0] + Math.cos(a) * q * 5, z = CC[1] + Math.sin(a) * q * 3.2, h = .5 + R() * 1.2, w = .55 + R() * .35, y = height(x, z) - .2; b.box(x, y, z, w, h, w, W[R() * 6 | 0]); if (i % 4) b.gable(x, y + h, z, w, .35, w, RF, W[4]); else b.cyl(x, y + h, z, .1, .1, .3, RF, 5); for (let f = .35; f < h - .1; f += .42) for (const k of [-.24, .24]) { b.win(x + k * w, y + f + .05, z + w / 2, .17, .24, 0); b.win(x + w / 2, y + f + .05, z + k * w, .17, .24, 1); b.win(x - w / 2, y + f + .05, z + k * w, .17, .24, 3); } }
  const tY = height(1.2, -1.7); b.cyl(1.2, tY - .3, -1.7, .5, .42, 2.8, C('#cdbb9c'), 10); b.cyl(1.2, tY + 2.5, -1.7, .4, .4, .4, C('#ffd58a'), 10, 3); b.cyl(1.2, tY + 2.9, -1.7, .55, .02, 1, C('#4d6a78'), 10);
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); cg.setAttribute('aG', new THREE.Float32BufferAttribute(b.g, 3)); cg.setAttribute('aB', new THREE.Float32BufferAttribute(b.d, 1)); cg.setIndex(b.i);
  const idt = new THREE.DataTexture(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 4, 1, THREE.RGBAFormat, THREE.FloatType); idt.needsUpdate = true; const cm = cityMat(idt);
  const group = new THREE.Group(), list = HILLS.map((h, i) => {
    const o = new THREE.Group(); o.position.set(h.x, -.6, h.z); o.rotation.y = h.r; o.scale.setScalar(h.s);
    const u = { uCa: { value: C(h.a) }, uCb: { value: C(h.b) }, uTy: { value: h.t }, uE1: { value: C(h.e[0]) }, uE2: { value: C(h.e[1]) }, uEo: { value: 0 }, uRev: { value: 0 } };
    const sk = new THREE.Mesh(g, mat({
      uniforms: u, vs: `attribute vec4 aL;varying vec4 vL;varying vec3 vP,vN;void main(){vL=aL;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fs: `${PAT}uniform vec3 uE1,uE2;uniform float uEo;varying vec4 vL;varying vec3 vP,vN;void main(){vec3 N=normalize(vN);vec3 a=mix(vec3(.05,.07,.09),pat(vL),uRev);float s=vn(vL.xy*vec2(7.,3.)+vL.z*5.);vec3 c=a*(.55+.4*s)*lightAt(vP,normalize(N+(s-.5)*.5),1.,.85,.4);
      if(vL.w>2.5&&uRev>.02){vec3 q=vec3(abs(vL.x),vL.yz)-vec3(1.52,.32,1.98);float r=length(q);if(r<1.22&&q.z>.1){float an=atan(q.y,q.z)-.12*q.x;float o=uEo;float up=mix(-.25,.42,o),lo=mix(-.27,-.55,o);float w=fwidth(an)+.01;float in1=smoothstep(-w,w,up-an)*smoothstep(-w,w,an-lo)*step(.02,o);vec3 ec=vL.x<0.?uE1:uE2;float pu=smoothstep(.16,.1,abs(q.x));float rm=min(abs(an-up),abs(an-lo));c=mix(c,vec3(.02,.01,.015),smoothstep(.1+w,.05,rm)*smoothstep(.98,.8,abs(q.x)));c=mix(c,mix(ec*1.5,vec3(.01),pu)*(.6+.4*uAmbT*2.),in1*smoothstep(.98,.9,abs(q.x)));}
      vec3 nq=(vL.xyz-vec3(0.,-.42,3.5))*vec3(2.2,3.4,1.6);c=mix(c,(uTy>2.5&&uTy<3.5?vec3(.05,.04,.05):vec3(.8,.35,.32))*lightAt(vP,N,1.,1.,.4),smoothstep(1.1,.8,length(nq)));
      float my=vL.y+1.18-.35*pow(abs(abs(vL.x)-.55),2.)*1.2;c=mix(c,c*.25,smoothstep(.07,.03,abs(my))*step(abs(vL.x),1.05)*step(2.4,vL.z)); }
      gl_FragColor=vec4(fogIt(c,vP),1.);}`
    }));
    const fm = new THREE.Mesh(fg, mat({
      uniforms: u, side: THREE.DoubleSide, vs: `${PAT}attribute vec3 iP,iN;attribute vec4 iL;varying vec3 vC;void main(){vec3 W=(modelMatrix*vec4(iP,1.)).xyz;mat3 M=mat3(modelMatrix);vec3 N=normalize(M*iN),D=normalize(M*vec3(1.,-.4,.2));D-=N*dot(D,N);float t=position.y,sc=length(M[0]);vec3 V=normalize(cameraPosition-W),T=normalize(N*.5+D);float r=h21(iP.xz*9.+iP.y);W+=(N*.55*t+D*t)*sc*(.42+.34*r)+normalize(cross(T,V))*position.x*sc*.1;vec3 n=normalize(N+T*.2);float rim=pow(1.-max(dot(n,V),0.),3.);vC=mix(vec3(.05,.07,.09),pat(iL),uRev)*((lightAt(W,n,1.,1.,.4)+uSunCol*rim*.7*t)*mix(.6,1.1,t)*(.85+.3*r));vC=fogIt(vC,W);gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      fs: `varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}`
    })); fm.frustumCulled = false;
    o.add(sk, fm, new THREE.Mesh(cg, cm)); group.add(o); return { ...h, o, u: u.uEo, u2: u.uRev, fm };
  });
  return { group, list };
}
