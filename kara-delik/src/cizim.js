// Çizim hattı: sahne -> kara delik (ışın bükme) -> bloom -> son kare
import { THREE, W } from './cekirdek.js';

const VS = `out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const pass = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });

function noiseTex() {
  const N = 256, d = new Uint8Array(N * N * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let o = 0; o < 5; o++) {
      const P = 8 << o, g = new Float32Array(P * P).map(rnd);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * P, fy = y / N * P, ix = fx | 0, iy = fy | 0; let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const a = g[iy * P + ix], b = g[iy * P + (ix + 1) % P], c = g[((iy + 1) % P) * P + ix], e = g[((iy + 1) % P) * P + (ix + 1) % P];
        acc[y * N + x] += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty);
      }
      tot += amp; amp *= .55;
    }
    for (let i = 0; i < N * N; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, ((acc[i] / tot - .5) * 1.9 + .5) * 255));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const HOLE_FS = `
precision highp float; precision highp sampler2D;
in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform sampler2D tScene, tDepth, tNoise, tDiet, tInner;
uniform vec2 uTan; uniform vec2 uNF; uniform vec3 uH; uniform float uR; uniform float uBg;
uniform vec3 uN; uniform float uDisk; uniform float uHeat; uniform float uSpin; uniform float uT; uniform float uRim; uniform vec3 uRimC; uniform float uOut; uniform float uInner; uniform float uDietMix;
uniform float uRI;
#define RI uRI
float dist(vec2 uv){ float d = texture(tDepth, uv).r; float z = d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x - z*(uNF.y-uNF.x)); }
vec2 fold(vec2 u){ return 1. - abs(1. - mod(u, 2.)); }
vec3 fire(float t){ // siyahtan beyaza kor
  vec3 a = vec3(.55,.06,.015), b = vec3(1.,.36,.06), c = vec3(1.,.74,.38), d = vec3(.92,.95,1.);
  return t < .33 ? mix(a,b,t*3.) : t < .66 ? mix(b,c,(t-.33)*3.) : mix(c,d,clamp((t-.66)*3.,0.,1.));
}
void main(){
  vec3 rd0 = vec3((vUv*2.-1.)*uTan, -1.); float rl = length(rd0); vec3 rd = rd0/rl;
  vec3 raw = texture(tScene, vUv).rgb; vec3 col = raw; vec2 off = vec2(0.); float sh = 0.;
  float tca = dot(uH, rd), b2 = dot(uH,uH) - tca*tca; float Rs = uR/2.6; float Ri = Rs*RI;
  if (uR > 1e-5 && tca > -Ri && b2 < Ri*Ri) {
    float ds = dist(vUv)*rl;
    float fg = 1. - smoothstep(tca - uR*1.3, tca - uR*.7, ds);
    if (fg < .99) {
      float th = sqrt(Ri*Ri - b2); float t0 = max(tca - th, 0.);
      vec3 p = (rd*t0 - uH)/Rs, v = rd; vec3 c = cross(p, v); float h2 = dot(c,c);
      vec3 e1 = normalize(abs(uN.y) < .95 ? cross(uN, vec3(0,1,0)) : cross(uN, vec3(1,0,0))); vec3 e2 = cross(uN, e1);
      vec3 acc = vec3(0.); float A = 0.; float rm = 99.;
      float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
      for (int i=0;i<56;i++){
        float r2 = dot(p,p), r = sqrt(r2); rm = min(rm, r);
        if (r < 1.0) { sh = 1.; break; }
        if (r > RI*1.02 && dot(p,v) > 0.) break;
        float dt = max(.07, (r-.55)*.17); if (i==0) dt *= .6+.4*jit;
        float w = 1. - smoothstep(RI*.42, RI*.98, r);
        v += -1.5*h2*p/(r2*r2*r)*w*dt;
        vec3 q = p + v*dt; float d0 = dot(p,uN), d1 = dot(q,uN);
        if (d0*d1 < 0. && uDisk > .001) {
          vec3 x = mix(p, q, d0/(d0-d1)); float rr = length(x);
          float rin = 2.3, rout = uOut;
          if (rr > rin && rr < rout) {
            float f = (rr-rin)/(rout-rin); float ph = atan(dot(x,e2), dot(x,e1))/6.2831853;
            float om = uSpin*1.1/pow(rr, 1.5); float T = 9.; float n = 0., n2 = 0.;
            for (int k=0;k<2;k++){ float tt = mod(uT + float(k)*T*.5, T); float ww = 1.-abs(tt/T*2.-1.); float pp = ph - om*(tt-T*.5);
              vec4 s = textureLod(tNoise, vec2(pp*2. + float(k)*.37, rr*.34), 0.); vec4 s2 = textureLod(tNoise, vec2(pp*5., rr*.95 + float(k)*.5), 0.);
              n += ww*(s.r*.6+s2.g*.4); n2 += ww*s2.b; }
            float edge = smoothstep(0.,.07,f)*pow(1.-f,1.25);
            float den = edge*smoothstep(.26,.80,n+.10)*1.7;
            vec3 vd = normalize(cross(uN, x)); float be = .62/sqrt(rr*.62); float D = 1./max(.25, 1. - be*dot(vd, -v)); D = D*D*D*.62;
            vec3 base = fire(clamp(uHeat*(1.2-f*1.25) + (D-.6)*.10 + (n2-.5)*.16, 0., 1.));
            vec3 diet = texture(tDiet, vec2(f, .5)).rgb;
            vec3 cc = mix(base, diet*1.25, uDietMix*(.35+.65*n2)) * D * (1.9*pow(1.-f,2.2)+.34) * uDisk;
            float al = clamp(den*min(uDisk,1.), 0., .93);
            acc += (1.-A)*al*cc; A += (1.-A)*al;
          }
        }
        p = q;
      }
      // yutulmayan ışın: arkadaki dünyayı bükülmüş yönden örnekle
      vec3 bg = vec3(0.); vec2 uv2 = vUv;
      if (sh < .5) {
        vec3 P = uH + p*Rs + v*uBg; 
        float z = max(-P.z, .02*uBg); if (P.z > 0.) z = .02*uBg;
        uv2 = (P.xy/z)/uTan*.5+.5; vec2 fu = fold(uv2);
        bg = texture(tScene, fu).rgb;
        float e = max(abs(uv2.x-.5), abs(uv2.y-.5)); bg *= 1. - .6*smoothstep(.5, 3., e);
        float rim = exp(-max(rm-1.5,0.)*5.5); bg += uRimC*rim*uRim;
      } else if (uInner > .001) {
        vec3 hx = normalize(cross(uH, vec3(0,1,0))); vec3 hy = normalize(cross(hx, uH));
        vec3 cl = rd*tca - uH; vec2 iu = vec2(dot(cl,hx), dot(cl,hy))/uR; float l = length(iu); iu *= mix(.62, 1., l*l);
        bg = texture(tInner, iu*vec2(uTan.y/uTan.x,1.)*.5+.5).rgb*uInner*smoothstep(1.02,.7,l);
      }
      col = mix(bg*(1.-A) + acc, raw, fg); off = (uv2 - vUv)*(1.-fg); sh *= (1.-fg); off *= 1.-sh;
    }
  }
  o0 = vec4(col, 1.); o1 = vec4(clamp(off,-2.,2.), sh, 1.);
}`;

const DOWN_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px;
vec3 s(vec2 d){ return min(texture(t, vUv+d*px).rgb, vec3(24.)); }
void main(){ vec3 c = s(vec2(0))*.125; c += (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c += (s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625; c += (s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; o = vec4(c,1.); }`;
const UP_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, a; uniform vec2 px; uniform float k;
void main(){ vec3 c = texture(t,vUv).rgb*4.; vec2 d=px; c += (texture(t,vUv+vec2(d.x,0)).rgb+texture(t,vUv-vec2(d.x,0)).rgb+texture(t,vUv+vec2(0,d.y)).rgb+texture(t,vUv-vec2(0,d.y)).rgb)*2.;
c += texture(t,vUv+d).rgb+texture(t,vUv-d).rgb+texture(t,vUv+vec2(d.x,-d.y)).rgb+texture(t,vUv+vec2(-d.x,d.y)).rgb; o = vec4(mix(texture(a,vUv).rgb, c/16., k),1.); }`;
const FINAL_FS = `
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D tC, tO, tB, tM1, tM2, tDepth, tUI; uniform vec2 uNF, uRes; uniform float uExp, uDof, uFocus, uT, uFade, uUIL, uUIS, uCA, uPeep, uVig, uGrain, uUIA; uniform vec3 uTint, uFadeC;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float dist(vec2 uv){ float d = texture(tDepth, uv).r; float z = d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x - z*(uNF.y-uNF.x)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 uv = vUv; vec2 cc = uv-.5; float asp = uRes.x/uRes.y; float peep = 1.;
  if (uPeep > .001) { // içeriden dışarı bakış
    vec2 q = cc*vec2(asp,1.)*2.; float l = length(q); float rr = l/.93; float k = 1. + uPeep*.55*rr*rr*rr; uv = .5 + cc*k*mix(1.,.86,uPeep);
    peep = mix(1., 1.-smoothstep(.86,1.0,rr), uPeep);
  }
  vec2 ca = cc*dot(cc,cc)*uCA;
  vec3 c = vec3(texture(tC, uv+ca).r, texture(tC, uv).g, texture(tC, uv-ca).b);
  if (uDof > .001) { float z = dist(uv); float k = min(clamp(abs(z-uFocus)/z*2.2 - .18, 0., 1.)*uDof, 1.); vec3 m1 = texture(tM1,uv).rgb, m2 = texture(tM2,uv).rgb; c = k<.5 ? mix(c,m1,k*2.) : mix(m1,m2,k*2.-1.); }
  c = mix(c, texture(tB, uv).rgb, .115);
  c *= uExp*uTint; c = aces(c); c = pow(c, vec3(1./2.2));
  c = mix(c, c*c*(3.-2.*c), .22);
  float v = 1. - uVig*smoothstep(.25,.95,length(cc*vec2(1.15,1.)));
  c *= v; 
  if (uPeep > .001) { vec2 q = cc*vec2(asp,1.)*2.; float rr = length(q)/.93; c *= peep; c += uPeep*vec3(1.,.62,.3)*(exp(-abs(rr-1.0)*38.)*.75 + exp(-abs(rr-1.03)*9.)*.16)*(.8+.2*sin(atan(q.y,q.x)*3.+uT*.7)); }
  c = mix(uFadeC, c, uFade);
  vec4 of = texture(tO, vUv); vec4 u = texture(tUI, vUv + of.xy*uUIL); u *= (1. - of.z*uUIS)*uUIA; c = c*(1.-u.a) + u.rgb;
  c += (hash(gl_FragCoord.xy + fract(uT)*61.) - .5)*uGrain;
  o = vec4(c,1.);
}`;

export class Cizim {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping;
    this.scale = 1; this.dpr = 1;
    const HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rs = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, samples: 4 }); this.rs.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rc = new THREE.WebGLRenderTarget(4, 4, { ...HF, count: 2 });
    this.rin = new THREE.WebGLRenderTarget(1600, 900, { ...HF });
    this.ru = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true, samples: 4, type: THREE.UnsignedByteType });
    this.dn = []; this.up = []; for (let i = 0; i < 6; i++) { this.dn.push(new THREE.WebGLRenderTarget(4, 4, HF)); this.up.push(new THREE.WebGLRenderTarget(4, 4, HF)); }
    this.dietData = new Uint8Array(32 * 4).fill(255); for (let i = 0; i < 32; i++) this.dietData.set([255, 190, 110, 255], i * 4);
    this.diet = new THREE.DataTexture(this.dietData, 32, 1, THREE.RGBAFormat); this.diet.magFilter = this.diet.minFilter = THREE.LinearFilter; this.diet.needsUpdate = true;
    const v = (value) => ({ value });
    this.h = { tScene: v(this.rs.texture), tDepth: v(this.rs.depthTexture), tNoise: v(noiseTex()), tDiet: v(this.diet), tInner: v(this.rin.texture), uTan: v(new THREE.Vector2()), uNF: v(new THREE.Vector2()), uH: v(new THREE.Vector3(0, 0, 5)), uR: v(0), uBg: v(3), uN: v(new THREE.Vector3(0, 1, 0)), uDisk: v(0), uHeat: v(.3), uSpin: v(3), uT: v(0), uRim: v(.4), uRimC: v(new THREE.Color(1, .8, .55)), uOut: v(6.5), uRI: v(11), uInner: v(0), uDietMix: v(.4) };
    this.f = { tC: v(this.rc.textures[0]), tO: v(this.rc.textures[1]), tB: v(this.up[0].texture), tM1: v(this.dn[0].texture), tM2: v(this.dn[1].texture), tDepth: v(this.rs.depthTexture), tUI: v(this.ru.texture), uNF: this.h.uNF, uRes: v(new THREE.Vector2()), uExp: v(1), uDof: v(0), uFocus: v(2), uT: v(0), uFade: v(1), uFadeC: v(new THREE.Color(0, 0, 0)), uUIL: v(0), uUIS: v(0), uUIA: v(1), uCA: v(.012), uPeep: v(0), uVig: v(.45), uGrain: v(.028), uTint: v(new THREE.Vector3(1, 1, 1)) };
    this.mh = pass(HOLE_FS, this.h); this.mf = pass(FINAL_FS, this.f);
    this.ud = { t: v(null), px: v(new THREE.Vector2()) }; this.md = pass(DOWN_FS, this.ud);
    this.uu = { t: v(null), a: v(null), px: v(new THREE.Vector2()), k: v(.6) }; this.mu = pass(UP_FS, this.uu);
    this.mc = pass(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o = texture(t,vUv); }`, { t: v(null) });
  }
  resize(w, h, dpr) {
    this.w = w; this.hh = h; this.dpr = dpr; const r = this.r; r.setPixelRatio(1); r.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    const s = dpr * this.scale, a = Math.max(8, Math.round(w * s)), b = Math.max(8, Math.round(h * s));
    this.rs.setSize(a, b); this.rc.setSize(a, b); this.ru.setSize(Math.round(w * dpr), Math.round(h * dpr));
    let x = a, y = b; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.dn[i].setSize(x, y); this.up[i].setSize(x, y); }
    this.f.uRes.value.set(a, b);
  }
  _p(m, t) { quad.material = m; this.r.setRenderTarget(t); this.r.render(qs, qc); }
  addDiet(c) { const d = this.dietData; d.copyWithin(0, 4); const k = new THREE.Color(c); const s = k.clone().convertLinearToSRGB(); d.set([s.r * 255, s.g * 255, s.b * 255, 255], 31 * 4); for (let i = 26; i < 31; i++) for (let j = 0; j < 3; j++) d[i * 4 + j] = d[i * 4 + j] * .6 + d[31 * 4 + j] * .4; this.diet.needsUpdate = true; }
  render(scene, cam, uiScene, uiCam, hole) {
    const r = this.r; r.info.reset();
    r.setRenderTarget(this.rs); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
    const t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; this.h.uTan.value.set(t * cam.aspect, t); this.h.uNF.value.set(cam.near, cam.far);
    this.h.uH.value.copy(hole.pos).applyMatrix4(cam.matrixWorldInverse); this.h.uN.value.copy(hole.axis).transformDirection(cam.matrixWorldInverse);
    this._p(this.mh, this.rc);
    let src = this.rc.textures[0], sw = this.rc.width, sh = this.rc.height;
    for (let i = 0; i < 6; i++) { this.ud.t.value = src; this.ud.px.value.set(1 / sw, 1 / sh); this._p(this.md, this.dn[i]); src = this.dn[i].texture; sw = this.dn[i].width; sh = this.dn[i].height; }
    let up = this.dn[5];
    for (let i = 4; i >= 0; i--) { this.uu.t.value = up.texture; this.uu.a.value = this.dn[i].texture; this.uu.px.value.set(1 / up.width, 1 / up.height); this._p(this.mu, this.up[i]); up = this.up[i]; }
    if (uiScene) { r.setRenderTarget(this.ru); r.setClearColor(0x000000, 0); r.clear(); r.render(uiScene, uiCam); }
    this._p(this.mf, null);
  }
  snapshotInner() { const s = this.rc.textures[0]; this.mc.uniforms.t.value = s; this._p(this.mc, this.rin); }
}
