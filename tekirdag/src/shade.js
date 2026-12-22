import * as THREE from 'three';
export const C = h => new THREE.Color(h);
// Döşenebilir bulut gürültüsü: sis ve puslar piksel başına hesap yerine buradan okur
const NZ = (() => { const N = 256, d = new Uint8Array(N * N * 4), g = {}, rnd = (o, x, y) => g[o + '_' + x + '_' + y] ??= Math.random(); const f = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = .53; for (let o = 4; o <= 64; o *= 2) { const u = x / N * o, v = y / N * o, i = u | 0, j = v | 0, p = f(u - i), q = f(v - j), I = (i + 1) % o, J = (j + 1) % o; s += a * ((rnd(o, i, j) * (1 - p) + rnd(o, I, j) * p) * (1 - q) + (rnd(o, i, J) * (1 - p) + rnd(o, I, J) * p) * q); a *= .5; } const k = (x + y * N) * 4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, s * 255); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
// Bütün malzemelerin paylaştığı değerler
export const U = {
  uTime: { value: 0 }, uNz: { value: NZ }, uSunDir: { value: new THREE.Vector3(-.6, .7, -.25).normalize() }, uSunCol: { value: C('#fff') }, uAmbT: { value: C('#fff') }, uAmbB: { value: C('#fff') },
  uMist: { value: C('#fff') }, uFogC: { value: C('#fff') }, uFogD: { value: .006 }, uGlowC: { value: C('#fff') }, uGlowDir: { value: new THREE.Vector3(0, 0, -1) }, uMistTop: { value: 1.7 }, uFar: { value: .15 },
  uLamp: { value: new THREE.Vector3(0, 50, 0) }, uLampC: { value: new THREE.Vector4(3, 1.7, .7, 1) }, uCityC: { value: C('#ffb060') }, uLit: { value: .8 },
  uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShOn: { value: 1 },
  uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, -1)) }, uRipA: { value: new Float32Array(6) }, uRipC: { value: Array.from({ length: 6 }, () => C('#ffb060')) },
  uComb: { value: null }, uWind: { value: .12 }, uTail: { value: new THREE.Vector4(0, 0, 0, 0) },
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform float uTime,uFogD,uFar,uMistTop,uShOn,uLit; uniform vec3 uSunDir,uSunCol,uAmbT,uAmbB,uMist,uFogC,uGlowC,uGlowDir,uLamp,uCityC; uniform vec4 uLampC; uniform sampler2D uSh,uNz; uniform mat4 uShM;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return texture2D(uNz,p*.25).r;}
float shadowAt(vec3 P,float b){
  vec3 c=(uShM*vec4(P,1.)).xyz*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.)return 1.;
  float s=0.,e=1.1/2048.; c.z-=b;
  s+=step(c.z,texture2D(uSh,c.xy+vec2(-.7,-1.)*e).r); s+=step(c.z,texture2D(uSh,c.xy+vec2(1.,-.6)*e).r);
  s+=step(c.z,texture2D(uSh,c.xy+vec2(.6,1.)*e).r); s+=step(c.z,texture2D(uSh,c.xy+vec2(-1.,.7)*e).r);
  return mix(1.,s*.25,uShOn);
}
vec3 lightAt(vec3 P,vec3 N,float sh,float ao,float wr){
  vec3 c=uSunCol*max((dot(N,uSunDir)+wr)/(1.+wr),0.)*sh+mix(uAmbB,uAmbT,N.y*.5+.5)*ao;
  vec3 L=uLamp-P; float r2=dot(L,L); L*=inversesqrt(r2+1e-4);
  c+=uLampC.rgb*uLampC.w/(1.+r2*.55+r2*r2*.012)*max((dot(N,L)+.45)/1.45,0.);
  return c;
}
vec3 fogIt(vec3 c,vec3 P){
  vec3 d=P-cameraPosition; float l=length(d); d/=l;
  float g=pow(max(dot(d,uGlowDir),0.),6.);
  vec3 fc=uFogC+uGlowC*g*.55;
  float top=uMistTop+max(l-45.,0.)*uFar;
  float h=smoothstep(top,-.5,P.y+(texture2D(uNz,P.xz*.055+uTime*.015).r-.5)*2.2);
  c=mix(c,uMist+uGlowC*g*.3,h*step(-5.,uMistTop));
  return mix(c,fc,1.-exp(-pow(l*uFogD,1.4)));
}`;
export function mat(o) {
  const { uniforms = {}, vs, fs, ...r } = o;
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...r });
}
// Basit düz renkli nesneler (fare, güve, burun...)
export const solid = (o = {}) => mat({
  uniforms: { uC: { value: C(o.color || '#fff') }, uE: { value: o.emis || 0 }, uA: { value: o.alpha ?? 1 }, uGloss: { value: o.gloss || 0 } }, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: !o.transparent,
  defines: o.vc ? { VC: 1 } : {},
  vs: `varying vec3 vP,vN,vK;
  #ifdef VC
  attribute vec3 color;
  #endif
  void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);
  #ifdef VC
  vK=color;
  #else
  vK=vec3(1.);
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `uniform vec3 uC;uniform float uE,uA,uGloss;varying vec3 vP,vN,vK;void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vP);
  vec3 a=uC*vK;vec3 c=a*lightAt(vP,N,shadowAt(vP+N*.08,.0015),1.,.35)+a*uE;
  c+=uSunCol*pow(1.-max(dot(N,V),0.),3.)*.25*(1.-step(.01,uE));
  c+=uGloss*(uSunCol*pow(max(dot(reflect(-V,N),uSunDir),0.),50.)*3.+uLampC.rgb*pow(max(dot(reflect(-V,N),normalize(uLamp-vP)),0.),40.)*.4);
  gl_FragColor=vec4(fogIt(c,vP),uA);}`,
});
