import * as THREE from 'three';
import { U, C } from './gl.js';

// Kameraya dönük, her kare yeniden kurulan şeritler (kuyruklar ve "birazdan burada olacak" çizgileri)
const MR = 26, MP = 44;
export class Trails {
  constructor(scene) {
    const n = MR * MP * 2, g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.t = new Float32Array(n * 4); this.c = new Float32Array(n * 4); const ix = [];
    for (let r = 0; r < MR; r++) for (let i = 0; i < MP - 1; i++) { const a = (r * MP + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage)); A('position', this.p, 3); A('tan', this.t, 4); A('col', this.c, 4); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uWater: U.uWater, uClip: U.uClip }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 tan,col; varying vec4 vC; varying float vE,vX,vY; void main(){ vec3 v=normalize(cameraPosition-position); vec3 s=normalize(cross(tan.xyz,v)+1e-5); vec3 p=position+s*tan.w; vC=col; vE=sign(tan.w); vX=position.x; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uTime,uWater,uClip; varying vec4 vC; varying float vE,vX,vY; void main(){ if(uClip>.5&&vY<uWater) discard; float e=1.-abs(vE); float a=smoothstep(0.,.75,e)*.6+smoothstep(.45,1.,e); if(vC.a<0.) a*=.45+.55*step(.45,fract(vX*.32)); if(vY<uWater) a*=.4; gl_FragColor=vec4(vC.rgb*abs(vC.a)*a,1.); }`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m); this.g = g;
  }
  begin() { this.r = 0; }
  // pts: düz dizi [x,y,z,...] ; w(k), a(k): 0..1 boyunca
  add(pts, n, col, w0, w1, a0, a1, dash) {
    if (this.r >= MR || n < 2) return; const o = this.r++ * MP * 2; if (n > MP) n = MP;
    for (let i = 0; i < MP; i++) {
      const j = Math.min(i, n - 1), a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1), k = j / (n - 1), w = w0 + (w1 - w0) * k, al = (a0 + (a1 - a0) * k) * (dash ? -1 : 1);
      const tx = pts[b * 3] - pts[a * 3], ty = pts[b * 3 + 1] - pts[a * 3 + 1], tz = pts[b * 3 + 2] - pts[a * 3 + 2];
      for (let s = 0; s < 2; s++) { const v = o + i * 2 + s; this.p[v * 3] = pts[j * 3]; this.p[v * 3 + 1] = pts[j * 3 + 1]; this.p[v * 3 + 2] = pts[j * 3 + 2]; this.t[v * 4] = tx; this.t[v * 4 + 1] = ty; this.t[v * 4 + 2] = tz; this.t[v * 4 + 3] = s ? w : -w; this.c[v * 4] = col.r; this.c[v * 4 + 1] = col.g; this.c[v * 4 + 2] = col.b; this.c[v * 4 + 3] = al; }
    }
  }
  end() { this.g.setDrawRange(0, this.r * (MP - 1) * 6); for (const k of ['position', 'tan', 'col']) this.g.attributes[k].needsUpdate = true; }
}

const NP = 900;
export class Sparks {
  constructor(scene) {
    this.p = new Float32Array(NP * 3); this.v = new Float32Array(NP * 3); this.c = new Float32Array(NP * 4); this.s = new Float32Array(NP); this.l = new Float32Array(NP); this.L = new Float32Array(NP); this.g = new Float32Array(NP); this.a0 = new Float32Array(NP); this.i = 0;
    const g = new THREE.BufferGeometry(); const A = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage)); A('position', this.p, 3); A('col', this.c, 4); A('size', this.s, 1);
    this.u = { uH: { value: 800 }, uWater: U.uWater, uClip: U.uClip };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 col; attribute float size; uniform float uH; varying vec4 vC; varying float vY; void main(){ vC=col; vY=position.y; vec4 p=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(70.,size*uH/max(.5,-p.z)); }',
      fragmentShader: 'uniform float uWater,uClip; varying vec4 vC; varying float vY; void main(){ if(uClip>.5&&vY<uWater) discard; float r=length(gl_PointCoord-.5)*2.; float k=clamp(1.-r,0.,1.); float a=k*k*1.25; gl_FragColor=vec4(vC.rgb*vC.a*a,1.); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.geo = g;
  }
  emit(x, y, z, vx, vy, vz, col, a, size, life, grav = 30) { const i = this.i = (this.i + 1) % NP; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([col.r, col.g, col.b, a], i * 4); this.a0[i] = a; this.s[i] = size; this.l[i] = this.L[i] = life; this.g[i] = grav; }
  update(dt) {
    for (let i = 0; i < NP; i++) { if (this.l[i] <= 0) { this.c[i * 4 + 3] = 0; continue; } this.l[i] -= dt; const j = i * 3; this.v[j + 1] -= this.g[i] * dt; const d = Math.exp(-dt * 1.2); this.v[j] *= d; this.v[j + 2] *= d; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.c[i * 4 + 3] = this.a0[i] * Math.max(0, this.l[i] / this.L[i]); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.col.needsUpdate = this.geo.attributes.size.needsUpdate = true;
  }
}

// Rüzgâr çizgileri ve yağmur: hepsi köşe gölgelendiricide döner
export class Weather {
  constructor(scene) {
    const mk = (n, vs, order) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('sd', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
      const u = { uTime: U.uTime, uA: { value: 0 }, uV: { value: new THREE.Vector3() }, uCol: { value: C('#cfe2e6') }, uWater: U.uWater };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 sd; uniform float uTime,uA,uWater; uniform vec3 uV; varying float vA; varying vec2 vU; ${vs}`, fragmentShader: 'uniform vec3 uCol; varying float vA; varying vec2 vU; void main(){ gl_FragColor=vec4(uCol*vA*(1.-abs(vU.y))*smoothstep(0.,.3,vU.x)*smoothstep(1.,.5,vU.x),1.); }' }));
      m.frustumCulled = false; m.renderOrder = order; scene.add(m); m.u = u; return m;
    };
    const line = `vec3 q=normalize(cross(dir,cameraPosition-p)+1e-5); p+=dir*position.x*len+q*position.y*w; vU=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    this.wind = mk(64, `void main(){ vec3 R=vec3(170.,34.,46.); vec3 c=cameraPosition+vec3(0.,2.,-20.); vec3 p=sd.xyz*R; p.x+=uTime*(sd.w*8.); p=c+mod(p-c,R)-R*.5; float len=2.+abs(uV.x)*.16*(.5+sd.w); vec3 dir=vec3(1.,0.,0.); float w=max(.016+.016*sd.w,distance(p,cameraPosition)*.0011); vA=uA*(.3+.7*sd.w)*step(uWater+.3,p.y)*smoothstep(3.,9.,distance(p,cameraPosition)); ` + line, 5);
    this.rain = mk(700, `void main(){ vec3 R=vec3(90.,44.,60.); vec3 c=cameraPosition+vec3(uV.x*.35,0.,-22.); vec3 p=sd.xyz*R; p.y-=uTime*(58.+sd.w*18.); p.x-=uTime*16.; p=c+mod(p-c,R)-R*.5; vec3 rv=vec3(-16.,-66.,0.)-uV*.75; vec3 dir=normalize(rv); float len=length(rv)*.022; float w=max(.014,distance(p,cameraPosition)*.0009); vA=uA*(.25+.5*sd.w)*step(uWater,p.y)*smoothstep(4.,14.,distance(p,cameraPosition)); ` + line, 5);
  }
}

// Son koşunun yolları: her biri oyuncunun gerçek bir koşusu
export class PathMesh {
  constructor(scene, surf, orig, col, z) {
    const n = surf.n, p = [], q = [], ix = []; for (let i = 0; i < n; i++) { const x = surf.x0 + i * surf.st; for (const s of [-1, 1]) { p.push(x, surf.h[i], z); q.push(orig[i], s); } if (i < n - 1) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    this.u = { uTime: U.uTime, uC: { value: col }, uMorph: { value: 0 }, uRev: { value: -40 }, uPx: { value: 0 }, uW: { value: 1.25 }, uHot: { value: 0 }, uFar: { value: 0 }, uDay: { value: 0 }, uWater: U.uWater, uClip: U.uClip };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 o; uniform float uMorph,uW,uFar,uTime,uRev; varying float vE,vX,vY; void main(){ vec3 p=position; float rise=smoothstep(uRev,uRev-30.,p.x); p.y=mix(mix(p.y,22.,1.-rise),o.x+.25,uMorph); p.z*=1.-uMorph; p.y+=sin(p.x*.13+uTime*2.+position.z)*.08*(1.-uMorph); vE=o.y; vX=p.x; vY=p.y; p.z+=o.y*uW; p.y+=o.y*uW*mix(-.10,.75,uFar); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 uC; uniform float uDay,uTime,uPx,uHot,uRev,uFar,uWater,uClip; varying float vE,vX,vY; void main(){ if(vX>uRev||(uClip>.5&&vY<uWater)) discard; float e=abs(vE); float edge=smoothstep(.72,.97,e); float d=vX-uPx; float nr=exp(-abs(d)*.028);
        float flow=pow(.5+.5*sin(vX*.22-uTime*9.+vE*.6),6.); float bars=step(.86,fract(vX*.25)); float front=exp(-(uRev-vX)*.05);
        float a=edge*1.1+(.10+.22*flow+.25*bars)*(1.-edge)+uHot*.5*nr; a*=mix(.32+.9*nr,1.15,uFar); a+=front*2.; a*=.78; if(vY<uWater) a*=.35; gl_FragColor=uDay>.5?vec4(uC*uC*1.3,clamp(a*1.7,0.,.97)):vec4(uC*a,1.); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; scene.add(this.m);
  }
}
