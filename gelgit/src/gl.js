import * as THREE from 'three';
export const C = (h) => new THREE.Color(h);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const NL = 8;

// Bütün malzemelerin paylaştığı değerler
export const U = {
  uTime: { value: 0 }, uZen: { value: C('#000') }, uMid: { value: C('#000') }, uHorW: { value: C('#000') }, uHorE: { value: C('#000') },
  uSunCol: { value: C('#000') }, uSunDir: { value: V3(-1, 0.03, -0.25).normalize() },
  uKeyCol: { value: C('#000') }, uKeyDir: { value: V3(-0.7, 0.5, 0.5).normalize() },
  uMoonDir: { value: V3(0.5, 0.4, -0.8).normalize() }, uMoon: { value: 1 },
  uDeep: { value: C('#000') }, uStars: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 }, uFog: { value: 0.0022 },
  uWater: { value: -2 }, uClip: { value: 0 },
  uL: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uLC: { value: Array.from({ length: NL }, () => C('#000')) },
  uNoise: { value: null },
};

export const SKY = /* glsl */`
uniform float uTime,uStars,uStorm,uFlash,uFog,uWater,uClip,uMoon;
uniform vec3 uZen,uMid,uHorW,uHorE,uSunCol,uSunDir,uKeyCol,uKeyDir,uMoonDir,uDeep;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  float e=smoothstep(-.85,.85,d.x/(length(d.xz)+1e-4));
  vec3 hor=mix(uHorW,uHorE,e);
  vec3 c=mix(uZen,uMid,exp(-h*2.6));
  c=mix(c,hor,exp(-h*8.5));
  float s=max(dot(d,uSunDir),0.);
  c+=uSunCol*(pow(s,5.)*.16+pow(s,36.)*.5);
  float m=max(dot(d,uMoonDir),0.);
  c+=uKeyCol*uMoon*(pow(m,14.)*.05+pow(m,220.)*.3);
  c+=vec3(.55,.68,.8)*uFlash*(.25+.75*exp(-h*3.));
  return c;
}`;

const LIGHT = /* glsl */`
uniform vec4 uL[${NL}]; uniform vec3 uLC[${NL}];
vec3 shade(vec3 base,vec3 N,vec3 wp,vec3 V){
  vec3 up=mix(uZen,uMid,.6)*1.15+.012, dn=uDeep*.7+mix(uHorW,uHorE,.5)*.12;
  vec3 l=mix(dn,up,N.y*.5+.5);
  l+=uKeyCol*max(dot(N,uKeyDir),0.);
  vec3 side=mix(uHorW,uHorE,N.x*.5+.5);
  l+=side*(1.-abs(N.y))*.42;
  l+=vec3(.6,.75,.9)*uFlash*max(N.y*.5+.5,0.)*1.6;
  vec3 lc=vec3(0.); for(int i=0;i<${NL};i++){ vec3 q=uL[i].xyz-wp; float d2=dot(q,q); if(d2<uL[i].w*uL[i].w*9.){ float k=1./(1.+d2/(uL[i].w)); lc+=uLC[i]*k*(.35+.65*max(dot(N,q)/sqrt(d2+.01),0.)); } }
  l+=lc/(1.+.45*max(lc.r,max(lc.g,lc.b)));
  vec3 c=base*l;
  c+=side*pow(max(0.,1.-abs(dot(N,V))),4.)*.18;
  return c;
}
vec3 fogit(vec3 c,vec3 wp,vec3 cam){
  vec3 q=wp-cam; float d=length(q); q/=d;
  if(wp.y<uWater) c=mix(uDeep*.8,c,exp(-(uWater-wp.y)*.22));
  float f=1.-exp(-pow(d*uFog,1.35));
  return mix(c,skyBase(normalize(vec3(q.x,max(q.y,0.)*.6+.015,q.z))),f);
}`;
const share = (o) => Object.assign({}, U, o);

export function stoneMat() {
  return new THREE.ShaderMaterial({
    uniforms: share({}), vertexColors: true,
    vertexShader: `attribute vec2 aux; varying vec3 vW,vN,vC; varying vec2 vA;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=color; vA=aux; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uNoise; varying vec3 vW,vN,vC; varying vec2 vA; ${SKY} ${LIGHT}
    void main(){
      if(uClip>.5&&vW.y<uWater-.05) discard;
      vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
      vec2 uv=abs(N.y)>.6?vW.xz:(abs(N.z)>.5?vW.xy:vW.zy);
      float n=texture2D(uNoise,uv*.045).r, n2=texture2D(uNoise,uv*.21).r;
      vec3 b=vC*(.62+.5*n+.28*n2);
      if(vA.y>.5){ // yürünen yüz: taş derzleri
        float g=abs(fract(vW.x/5.)-.5)*2.; b*=mix(.5,1.,smoothstep(.0,.045,1.-g));
        b*=mix(.72,1.,smoothstep(0.,.03,abs(vW.z+.1)));
      } else b*=.86+.14*smoothstep(.35,.6,fract(vW.y*.33+n*.6));
      float wet=smoothstep(uWater+2.6,uWater+.2,vW.y+n*1.4); b*=1.-wet*.55;
      vec3 c=shade(b,N,vW,V);
      c+=vC*vA.x;
      float foam=smoothstep(.5,.0,abs(vW.y-uWater-.15-n*.7)); c+=foam*(uMid+uHorE+uKeyCol*.5)*.35;
      gl_FragColor=vec4(fogit(c,vW,cameraPosition),1.);
    }`,
  });
}

export function rigMat() {
  return new THREE.ShaderMaterial({
    uniforms: share({}), vertexColors: true,
    vertexShader: `attribute vec4 iCol; varying vec3 vW,vN,vC; varying vec4 vI;
    void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.); vW=w.xyz;
      mat3 q=mat3(m); vec3 s=vec3(dot(q[0],q[0]),dot(q[1],q[1]),dot(q[2],q[2])); vN=normalize(q*(normal/s));
      vI=iCol; vC=color; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW,vN,vC; varying vec4 vI; ${SKY} ${LIGHT}
    void main(){
      if(uClip>.5&&vW.y<uWater-.05) discard;
      vec3 N=normalize(vN), V=normalize(cameraPosition-vW); float f=max(0.,1.-abs(dot(N,V)));
      vec3 c;
      if(vI.a<.5) c=shade(vC*vI.rgb,N,vW,V)+vI.rgb*vC*(.10+pow(f,2.5)*.8);
      else { c=vI.rgb*(.10+pow(f,1.6)*2.1)*vI.a+vI.rgb*.25*max(N.y,0.); }
      gl_FragColor=vec4(fogit(c,vW,cameraPosition),1.);
    }`,
  });
}

export function domeMat() {
  return new THREE.ShaderMaterial({
    uniforms: share({}), side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform sampler2D uNoise; varying vec3 vD; ${SKY}
    float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    void main(){
      vec3 d=normalize(vD); vec3 c=skyBase(d);
      // yıldızlar
      vec3 g=d*150.; vec3 id=floor(g); float r=h31(id); vec3 q=fract(g)-.5;
      float tw=.6+.4*sin(uTime*(2.+r*5.)+r*60.);
      c+=step(.972,r)*smoothstep(.34,.0,length(q))*tw*uStars*smoothstep(0.,.25,d.y)*vec3(.8,.92,1.)*(r-.97)*42.;
      // samanyolu
      float band=exp(-pow(dot(d,normalize(vec3(.35,.5,.78)))*3.2,2.));
      float mw=texture2D(uNoise,d.xy*.9+.3).r*texture2D(uNoise,d.zy*2.1).r;
      c+=band*mw*uStars*vec3(.10,.17,.22)*smoothstep(0.,.3,d.y);
      // ay
      float m=dot(d,uMoonDir); float disc=smoothstep(.99885,.99905,m);
      if(disc>0.){ float cr=texture2D(uNoise,d.xy*7.).r; c=mix(c,vec3(1.,.93,.8)*(.95+.9*cr)*uMoon*1.25,disc*min(uMoon,1.)); }
      // güneş
      float s=dot(d,uSunDir); c+=uSunCol*smoothstep(.9988,.9993,s)*9.;
      // bulut şeritleri
      vec2 p=d.xz/(d.y+.16); 
      float cl=texture2D(uNoise,p*vec2(.055,.14)+uTime*vec2(.0022,.0008)).r*.62+texture2D(uNoise,p*vec2(.16,.37)-uTime*.003).r*.38;
      float cov=mix(.60,.34,uStorm); float a=smoothstep(cov,cov+.26,cl)*smoothstep(.0,.12,d.y);
      float e=smoothstep(-.85,.85,d.x/(length(d.xz)+1e-4));
      vec3 lit=mix(uHorW,uHorE,e)*1.05+uSunCol*pow(max(s,0.),4.)*.55+uKeyCol*uMoon*pow(max(m,0.),10.)*.4;
      vec3 cc=mix(lit,uZen*.55+uMid*.25,smoothstep(cov+.05,cov+.4,cl)*.8)+vec3(.6,.72,.9)*uFlash*cl*1.6;
      c=mix(c,cc,a*mix(.62,.93,uStorm));
      gl_FragColor=vec4(c,1.);
    }`,
  });
}

export function seaMat(refl, reflMat, nrm) {
  return new THREE.ShaderMaterial({
    uniforms: share({ uRefl: { value: refl }, uRM: { value: reflMat }, uN: { value: nrm }, uRough: { value: 0 }, uCalm: { value: 0 } }),
    transparent: true, depthWrite: true,
    vertexShader: `uniform float uTime,uStorm,uWater,uCalm; varying vec3 vW; varying vec4 vR; uniform mat4 uRM;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y=uWater;
      vR=uRM*w; float A=mix(.26,.55,uStorm)*(1.-uCalm*.8);
      float d=distance(w.xz,cameraPosition.xz); A*=exp(-d*.004);
      w.y+=A*(sin(w.x*.11+uTime*1.3)+.7*sin(w.z*.17-uTime*1.7+w.x*.05)+.45*sin((w.x-w.z)*.29+uTime*2.3))-A*.6;
      vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uRefl,uN; uniform float uRough,uCalm; varying vec3 vW; varying vec4 vR; ${SKY} uniform vec4 uL[${NL}]; uniform vec3 uLC[${NL}];
    void main(){
      vec3 v=cameraPosition-vW; float d=length(v); v/=d; float t=uTime;
      vec2 p=vW.xz;
      vec3 a=texture2D(uN,p*.021+t*vec2(.012,.02)).xyz-.5, b=texture2D(uN,p*.067+t*vec2(-.03,.022)).xyz-.5, e=texture2D(uN,p*.23+t*vec2(.05,-.07)).xyz-.5;
      float amp=mix(.75,1.6,uStorm)*(1.-uCalm*.72);
      vec2 n2=(a.xy*1.0+b.xy*.8+e.xy*.45*exp(-d*.012))*amp;
      vec3 N=normalize(vec3(n2.x,1.35,n2.y));
      float fr=.03+.97*pow(max(0.,1.-max(dot(N,v),0.)),5.);
      vec2 uv=vR.xy/vR.w+n2*vec2(.05,.11)*(1.-exp(-d*.05));
      vec3 R=reflect(-v,N); R.y=abs(R.y);
      vec3 sk=skyBase(R);
      vec3 rf=mix(sk,texture2D(uRefl,clamp(uv,.002,.998)).rgb,1.-uRough);
      vec3 body=uDeep*(.7+.6*max(a.z,0.))+mix(uHorW,uHorE,.5)*.02;
      float gl=pow(max(dot(R,uSunDir),0.),180.)*3.; rf+=uSunCol*gl;
      rf+=uKeyCol*uMoon*pow(max(dot(R,uMoonDir),0.),260.)*5.;
      for(int i=0;i<${NL};i++){ vec3 q=uL[i].xyz-vW; float k=1./(1.+dot(q,q)/(uL[i].w*1.2)); body+=uLC[i]*k*.035; }
      vec3 c=mix(body,rf,clamp(fr+.06,0.,1.));
      float cap=smoothstep(.20,.34,a.x*.8+b.y*.7+e.x*.4)*uStorm; c+=cap*(uMid+uHorE+uKeyCol*.4)*.55*exp(-d*.006);
      float f=1.-exp(-pow(d*uFog*.9,1.5));
      vec3 dd=-v; c=mix(c,skyBase(normalize(vec3(dd.x,.012,dd.z))),f);
      gl_FragColor=vec4(c,mix(.80,1.,clamp(fr*2.2+f+d*.004,0.,1.)));
    }`,
  });
}

// --- gürültü dokuları (dikişsiz)
function rnd(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function noiseTextures() {
  const S = 256, h = new Float32Array(S * S), R = rnd(7);
  let amp = 1, tot = 0;
  for (let o = 4; o <= 64; o *= 2) {
    const g = new Float32Array(o * o).map(() => R());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x / S) * o, v = (y / S) * o, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const q = (p, r) => g[((r + o) % o) * o + ((p + o) % o)];
      h[y * S + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b);
    }
    tot += amp; amp *= 0.55;
  }
  const nb = new Uint8Array(S * S * 4), nn = new Uint8Array(S * S * 4); let mn = 9, mx = -9;
  for (const v of h) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let i = 0; i < S * S; i++) h[i] = (h[i] - mn) / (mx - mn);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
    nb.set([h[i] * 255, h[i] * 255, h[i] * 255, 255], i * 4);
    nn.set([Math.max(0, Math.min(255, 128 + dx * 1600)), Math.max(0, Math.min(255, 128 + dy * 1600)), h[i] * 255, 255], i * 4);
  }
  return [nb, nn].map((d) => { const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
}

// --- gecenin saatleri. Her satır bir koşu; 9 karanlık son, 10 şafak, 11 gündüz.
const H = (o) => { const r = {}; for (const k in o) r[k] = typeof o[k] === 'string' ? C(o[k]) : o[k]; return r; };
const pal = (zen, mid, horW, horE, sun, sunY, sunX, key, deep, stars, moon, storm, moonX, fog, own) =>
  H({ zen, mid, horW, horE, sun, sunY, sunX, key, deep, stars, moon, storm, moonX, fog, own });
export const HOURS = [
  null,
  pal('#1f4a66', '#c9826a', '#ffb765', '#9fb0b4', '#ff9d4a', 0.05, -1, '#ffb27a', '#0d3440', 0.1, 0.0, 0.0, 0.9, 0.0021, '#ffb765'),
  pal('#123349', '#4f6f7c', '#f08a4b', '#4c6d7d', '#e2622c', -0.05, -1, '#b98d7c', '#092a36', 0.45, 0.35, 0.05, 0.8, 0.0022, '#f58f5a'),
  pal('#0a2136', '#23495c', '#9a6652', '#335a6b', '#4a2413', -0.2, -1, '#8fa3b0', '#07212d', 0.9, 0.8, 0.0, 0.6, 0.0021, '#e8b8a0'),
  pal('#061826', '#143446', '#2d5563', '#25505f', '#000000', -0.4, -1, '#a3bcc8', '#051a24', 1.0, 1.0, 0.0, 0.3, 0.0020, '#a9d6d9'),
  pal('#04121b', '#0f3038', '#1f4f50', '#1f4f50', '#000000', -0.5, 0, '#9ec4bd', '#04171c', 1.0, 1.0, 0.12, 0.0, 0.0021, '#7fd0b4'),
  pal('#060f16', '#16262d', '#2c4249', '#2c4249', '#000000', -0.5, 0, '#8ea5ad', '#051318', 0.3, 0.6, 0.6, -0.25, 0.0027, '#8fb3c4'),
  pal('#070c11', '#1a242b', '#33434b', '#2c3a42', '#000000', -0.5, 0, '#8799a4', '#060f14', 0.0, 0.2, 1.0, -0.4, 0.0034, '#c3d0d8'),
  pal('#050d16', '#12222e', '#20353f', '#28404f', '#000000', -0.5, 1, '#8ca4b6', '#04101a', 0.35, 0.6, 0.6, -0.6, 0.0028, '#9db8e0'),
  pal('#01060d', '#04121f', '#071c2b', '#0d2a3c', '#000000', -0.3, 1, '#5f7f99', '#020b13', 1.5, 0.35, 0.0, -0.9, 0.0016, '#fff0d0'),
  pal('#2b6485', '#c99a86', '#8fa3ad', '#ffc27a', '#ff9a4e', 0.045, 1, '#ffb98a', '#0f3b48', 0.12, 0.1, 0.0, -0.95, 0.0015, '#ffffff'),
  pal('#1c5f8c', '#5f9fb5', '#93b7bd', '#ffc988', '#c07a3a', 0.12, 1, '#ffd9a6', '#0c4656', 0.0, 0.0, 0.0, -1, 0.00055, '#ffffff'),
  pal('#123350', '#2f5f7d', '#3a6078', '#e79a86', '#6b3a34', -0.03, 1, '#8fa6bd', '#08303e', 0.6, 0.25, 0.0, -0.93, 0.0015, '#ffffff'),
];
const la = (a, b, k) => a + (b - a) * k;
export const sky = { own: C('#fff') };
export function setHour(a, b, k) {
  if (a === 9 && b === 10) return k < 0.5 ? setHour(9, 12, k * 2) : setHour(12, 10, k * 2 - 1);
  const A = HOURS[a], B = HOURS[b], c = (u, n) => u.value.copy(A[n]).lerp(B[n], k);
  c(U.uZen, 'zen'); c(U.uMid, 'mid'); c(U.uHorW, 'horW'); c(U.uHorE, 'horE'); c(U.uSunCol, 'sun'); c(U.uKeyCol, 'key'); c(U.uDeep, 'deep');
  U.uStars.value = la(A.stars, B.stars, k); U.uMoon.value = la(A.moon, B.moon, k); U.uStorm.value = la(A.storm, B.storm, k); U.uFog.value = la(A.fog, B.fog, k);
  U.uSunDir.value.set(la(A.sunX, B.sunX, k), la(A.sunY, B.sunY, k), -0.32).normalize();
  const mx = la(A.moonX, B.moonX, k); U.uMoonDir.value.set(mx * 1.1, 0.42 - mx * mx * 0.18, -0.75).normalize();
  // ana ışık: güneş ufuktaysa güneşten, değilse aydan (kameranın tarafından da biraz dolar)
  const sunW = Math.max(0, Math.min(1, (la(A.sunY, B.sunY, k) + 0.08) / 0.08));
  U.uKeyDir.value.copy(U.uMoonDir.value).lerp(U.uSunDir.value, sunW); U.uKeyDir.value.y += 0.35; U.uKeyDir.value.z += 0.75; U.uKeyDir.value.normalize();
}
