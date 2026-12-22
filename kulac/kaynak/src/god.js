import * as THREE from 'three';
import { boatGeo } from './props.js';
const { sin, cos, exp, max, min, abs, PI } = Math, V3 = THREE.Vector3, col = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const COM = `
uniform vec3 uCam,uMoon,uMoonC,uSkyC,uHaze;uniform float uTime,uBeat,uFog,uAlt,uClear,uDropI,uWarm;uniform sampler2D uTex,uWav;
vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHaze,uSkyC,1.-exp(-h*3.2));
 float m=max(dot(d,uMoon),0.);c+=uMoonC*(smoothstep(.99935,.9996,m)*2.2+pow(m,1400.)*.7+pow(m,24.)*.018+pow(m,4.)*.006);
 float mw=exp(-pow(dot(d,normalize(vec3(.5,.35,-.62))),2.)*9.);vec3 w=d*d;w*=w;w/=w.x+w.y+w.z;vec4 a=texture2D(uTex,d.zy*.34)*w.x+texture2D(uTex,d.xz*.34)*w.y+texture2D(uTex,d.xy*.34)*w.z;float g=smoothstep(.30,.75,a.g);c+=mix(vec3(.030,.042,.080),vec3(.075,.050,.060),a.r*a.r)*mw*g*(.3+a.r)*(.55+.45*smoothstep(0.,.3,abs(d.y)))*1.1;return c;}
vec4 tri4(sampler2D t,vec3 p,vec3 n,float s){vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;return texture2D(t,p.zy*s)*w.x+texture2D(t,p.xz*s)*w.y+texture2D(t,p.xy*s)*w.z;}
vec3 bump(vec3 P,vec3 N,float h,float s){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float det=dot(a,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);float fw=dot(a,a)+dot(b,b);s/=1.+fw*420.;return normalize(abs(det)*N-s*g+1e-12);}
`;
export const MAP = (x, y, z, o = new V3()) => o.set(x * .0175, y / 600 * 1.2 - .03, z * .0175);
export function makeGod(G, tex, wav) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .001, 400), pov = new THREE.PerspectiveCamera(40, 1, .1, 400);
  const PTS = 26, pts = [...Array(PTS)].map(() => new THREE.Vector4(0, 9, 0, 0));
  const W = { uCam: { value: new V3() }, uMoon: { value: new V3(-.62, .20, -.76).normalize() }, uMoonC: { value: col(.55, .75, 1) }, uSkyC: { value: col(.0022, .0034, .008) }, uHaze: { value: col(.012, .026, .045) }, uTime: { value: 0 }, uBeat: { value: 0 }, uFog: { value: .1 }, uAlt: { value: 0 }, uClear: { value: 0 }, uDropI: { value: 0 }, uWarm: { value: 0 }, uTex: { value: tex }, uWav: { value: wav }, uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShS: { value: 1 }, uGoldK: { value: 0 }, uKey: { value: 1 }, uAmbK: { value: 1 }, uVeil: { value: 0 } };
  // gölge
  const SH = 1536, shRT = new THREE.WebGLRenderTarget(SH, SH, { depthBuffer: true }); shRT.depthTexture = new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType); W.uSh.value = shRT.depthTexture;
  const shCam = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 190), shMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const stoneF = body => COM + `uniform sampler2D uSh;uniform mat4 uShM;uniform float uShS,uGoldK,uKey,uAmbK,uVeil;varying vec3 vP,vN,vL,vLN;varying float vA,vG;
    float shd(vec3 P,vec3 N){vec4 q=uShM*vec4(P+N*.22,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.;float e=2.2/${SH}.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*e;o=vec2(o.x+o.y*.4,o.y-o.x*.4);a+=step(s.z-.0012,texture2D(uSh,s.xy+o).r);}return mix(1.,a*.25,uShS);}
    void main(){vec3 P=vP,N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-P);float D=distance(uCam,P);
     vec4 a=tri4(uTex,vL,vLN,.055),b=tri4(uTex,vL+5.,vLN,.24),c=tri4(uTex,vL,vLN,.95);float h=a.g*.75+a.r*.16+b.r*.13+c.r*.05*smoothstep(30.,6.,D);
     float hs=1.;vec3 alb=mix(vec3(.17,.145,.125),vec3(.36,.32,.275),smoothstep(.0,1.,a.g*.7+b.g*.3));alb*=mix(.86,1.05,c.r)*mix(.94,1.03,b.r);float ao=vA*vA*(.75+.25*smoothstep(.2,.7,b.r));vec3 em=vec3(0.);float gm=vG;
     ${body}
     N=bump(P,N,h,.55*hs);
     float nl=max(dot(N,uMoon),0.),s=nl>0.?shd(P,normalize(vN)):0.;vec3 H=normalize(uMoon+V);
     vec3 col=uMoonC*uKey*s*(alb*nl*1.25+.05*pow(max(dot(N,H),0.),22.)*nl);
     col+=alb*ao*uAmbK*mix(vec3(.010,.014,.022),vec3(.030,.046,.070),N.y*.5+.5);
     vec3 L=vec3(0.,.1,0.)-P;float r=length(L);L/=r;float dn=max(dot(N,L)*.9+.1,0.);float at=mix(.22,1.,smoothstep(1.6,7.,r))/(1.+r*r*.0085);
     vec3 dc=mix(vec3(.16,.50,.62),vec3(1.,.60,.24),uWarm);col+=dc*uDropI*at*(alb*dn*1.9+.10*pow(max(dot(N,normalize(L+V)),0.),18.))*mix(.25,1.,ao)*(1.+.35*uBeat);
     col+=uMoonC*uKey*pow(clamp(1.-dot(N,V),0.,1.),3.5)*max(dot(-V,uMoon)*.5+.5,0.)*.34*ao;
     float gr=smoothstep(uGoldK,uGoldK-3.,length(P))*step(.01,uGoldK);em+=vec3(1.,.44,.11)*gm*gm*(gr*(.55+1.5*uBeat));
     col+=em;
     float hz=exp(-max(P.y,0.)*.045);float f=1.-exp(-D*uFog*(.12+.88*hz));vec3 rd=-V;vec3 fc=mix(uSkyC,uHaze,exp(-max(rd.y,0.)*3.2))+uMoonC*(pow(max(dot(rd,uMoon),0.),24.)*.018+pow(max(dot(rd,uMoon),0.),4.)*.006);
     col=mix(col,fc,f);
#ifdef BODY
 col=mix(col,sky(rd),uVeil);
#endif
 gl_FragColor=vec4(col,1.);}`;
  const VSH = `attribute float ao,glow;varying vec3 vP,vN,vL,vLN;varying float vA,vG;void main(){vL=position;vLN=normal;vA=ao;vG=glow;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const stone = (body = '', o = {}) => new THREE.ShaderMaterial({ uniforms: W, vertexShader: VSH, fragmentShader: stoneF(body), ...o });
  const ridges = `{float w=(texture2D(uTex,vL.xz*.09).g-.5)*2.4;float f=length((vL.xz-vec2(-2.1,.4))*vec2(1.,.8))+w;float rd=sin(f*34.);float px=fwidth(f*34.);h+=rd*.014*smoothstep(2.2,.6,px)*smoothstep(.2,.7,vLN.y);
     float r=length(P.xz);float ed=exp(-pow((r-2.02)*3.2,2.))*uClear;float si=dot(normalize(P.xz+1e-5),normalize(-uMoon.xz));em+=(vec3(.35,.75,.9)*(.03+.20*pow(max(si,0.),3.))*uKey+vec3(1.,.55,.2)*.35*uWarm)*ed*step(P.y,.6)*uDropI;ao*=mix(1.,smoothstep(1.7,2.7,r)*.5+.5,step(P.y,.5));}`;
  // ---- gövde yerleşimi
  const handG = new THREE.Group(), YAW = -.93; handG.rotation.y = YAW; { const o = new V3(.05, 0, .35).applyAxisAngle(new V3(0, 1, 0), YAW); handG.position.set(o.x, -.5, o.z); } scene.add(handG);
  const hand = new THREE.Mesh(G.el, stone(ridges)); handG.add(hand);
  const bodyG = new THREE.Group(); bodyG.position.set(0, 31, -20); scene.add(bodyG);
  const torso = new THREE.Mesh(G.govde, stone('hs=2.2;h=tri4(uTex,vL,vLN,.022).g*2.4+a.g*.5;', { defines: { BODY: 1 } })); bodyG.add(torso);
  const headG = new THREE.Group(); headG.position.set(0, -17, -3); headG.rotation.set(.56, 0, 0); bodyG.add(headG); const headI = new THREE.Group(); headI.position.set(0, 17, 3); headG.add(headI);
  const head = new THREE.Mesh(G.bas, stone('hs=.9;', { defines: { BODY: 1 } })); headI.add(head);
  scene.updateMatrixWorld(true);
  { // dirsek
    const A = new V3(.4, -11.5, -26.5).applyMatrix4(handG.matrixWorld), B = new V3(22.3, -50, 2.5).applyMatrix4(bodyG.matrixWorld), d = B.clone().sub(A), g = new THREE.CapsuleGeometry(4.35, d.length(), 10, 28); const n = g.attributes.position.count; g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(.7), 1)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); const m = new THREE.Mesh(g, stone()); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); scene.add(m);
  }
  // ---- gözler: obsidyen
  const eyeU = { uPov: { value: null }, uPVP: { value: new THREE.Matrix4() }, uOpen: { value: 0 } };
  const eyeM = new THREE.ShaderMaterial({ uniforms: { ...W, ...eyeU }, vertexShader: 'varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*(normal/vec3(1.75*1.75,1.04*1.04,1.2*1.2)));gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: COM + `uniform sampler2D uPov;uniform mat4 uPVP;uniform float uVeil;uniform float uOpen;varying vec3 vP,vN;void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),R=reflect(-V,N);float F=.05+.95*pow(clamp(1.-dot(N,V),0.,1.),5.);vec3 c=vec3(.0015);c+=F*sky(R)*1.5;
     if(R.y<-.02){float t=(-.3-vP.y)/R.y;vec3 H=vP+R*t;vec4 q=uPVP*vec4(H,1.);vec2 u=q.xy/q.w*.5+.5;float in1=step(0.,q.w)*smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x)*smoothstep(0.,.3,u.y)*smoothstep(1.,.7,u.y);c+=texture2D(uPov,u).rgb*in1*uOpen;float g=exp(-dot(H.xz,H.xz)*.10);c+=mix(vec3(.2,.6,.8),vec3(1.,.6,.25),uWarm)*g*uDropI*.5*(1.-.5*uOpen);}
     c+=uMoonC*pow(max(dot(R,uMoon),0.),300.)*2.;c=mix(c,sky(-V),uVeil);gl_FragColor=vec4(c,1.);}` });
  const eyes = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), eyeM); m.scale.set(1.8, 1.08, 1.2); m.position.set(s * 2.95, -.1, 5.75); headI.add(m); return m; });
  scene.updateMatrixWorld(true); const eyeW = eyes.map(e => e.getWorldPosition(new V3())), eyeN = new V3(0, 0, 1).transformDirection(headI.matrixWorld);
  // ---- damla / deniz
  const dropG = new THREE.BufferGeometry(); { const nr = 90, na = 128, P = [], I = []; for (let i = 0; i <= nr; i++) { const u = (i / nr) ** 2.2 * PI * .62; for (let j = 0; j <= na; j++) { const a = j / na * 2 * PI; P.push(sin(u) * cos(a), cos(u), sin(u) * sin(a)); if (i < nr && j < na) { const k = i * (na + 1) + j; I.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); } } } dropG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); dropG.setIndex(I); }
  const dU = { uPts: { value: pts }, uSl: { value: new THREE.Vector2() }, uRip: { value: new THREE.Vector4(0, 0, 99, 0) }, uSea: { value: 1 }, uStorm: { value: 0 }, uLamp: { value: new V3() }, uFlood: { value: 0 } };
  const drop = new THREE.Mesh(dropG, new THREE.ShaderMaterial({
    uniforms: { ...W, ...dU }, vertexShader: `uniform vec2 uSl;varying vec3 vP,vN;void main(){vec3 p=position;vec3 q=vec3(p.x*2.02,(p.y-1.)*1.02,p.z*2.02);float k=p.y*.5+.5;q.xz+=uSl*k*k*.55;q.y+=dot(uSl,p.xz)*.16*(1.-p.y*p.y*.5);vP=q;vN=normalize(p/vec3(2.02,1.02,2.02));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: COM + `uniform vec4 uPts[${PTS}];uniform vec2 uSl;uniform vec4 uRip;uniform float uSea,uStorm,uFlood,uKey;uniform vec3 uLamp;varying vec3 vP,vN;
     vec2 wv(vec2 p,float s,float v){return (texture2D(uWav,p*s+vec2(v,v*.6)*uTime).rg+texture2D(uWav,p.yx*s*1.37-vec2(v*.7,-v)*uTime).rg-1.);}
     void main(){vec3 P=vP,V=normalize(uCam-P);float D=distance(uCam,P);vec3 N=normalize(vN);
      vec2 w=wv(P.xz,21.,.020)*.55+wv(P.xz,95.,.05)*.45*smoothstep(.12,.01,D);w*=uSea*(1.+uStorm*1.5);w+=wv(P.xz,1.7,.02)*(.05+.22*uStorm+.10*uSea)*smoothstep(.1,1.,D);w+=uSl*vec2(.12);
      vec2 rq=P.xz-uRip.xy;float rl=length(rq);w+=rq/(rl+.001)*sin((rl-uRip.z*1.1)*17.)*exp(-pow((rl-uRip.z*1.1)*2.0,2.))*uRip.w*.55;
      N=normalize(N+vec3(-w.x,0.,-w.y)*vec3(.55));
      float nv=clamp(dot(N,V),0.,1.);float F=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 rc=sky(R);
      vec3 body=vec3(.0012,.0045,.0075);
      vec3 gl=vec3(0.);
      if(uClear>.001){vec3 T=refract(-V,N,.752);vec3 O=P-vec3(0.,.70,0.);vec3 rr=vec3(3.9,2.15,3.8);vec3 o=O/rr,d=T/rr;float a=dot(d,d),b=dot(o,d),c=dot(o,o)-1.;float t=(-b+sqrt(max(b*b-a*c,0.)))/a;t=clamp(t,0.,5.);vec3 B=P+T*t;
       float e=texture2D(uTex,B.xz*.09).g;vec3 tr=exp(-t*vec3(1.5,.66,.50));float rb=length(B.xz);
       vec2 cq=B.xz*.10+N.xz*.10+uTime*.003;float ca=pow(1.-texture2D(uTex,cq,1.5).a,3.)*pow(1.-texture2D(uTex,cq*1.6+.4,1.5).a,2.);
       float si=dot(B.xz,-normalize(uMoon.xz))/2.;vec3 st=mix(vec3(.16,.13,.10),vec3(.34,.30,.24),e);
       vec3 bt=st*tr*(uMoonC*uKey*(.10+.9*pow(max(si,0.),2.)+.55*ca*smoothstep(.9,1.8,rb))+vec3(.9,.5,.2)*uWarm*.16);
       float dk=smoothstep(1.75,.35,rb+(e-.5)*.9);bt*=1.-.93*dk;
       body=bt+mix(vec3(.006,.042,.062),vec3(.0008,.007,.014),dk)*(1.-exp(-t*1.3))*(.35+.75*uKey)+vec3(.30,.14,.03)*uFlood*(1.-exp(-t*.9))*(.30+.4*uBeat);
       for(int i=0;i<${PTS};i++){vec4 q=uPts[i];if(q.w<=0.)continue;vec3 m=q.xyz-P;float tt=clamp(dot(m,T),0.,t);vec3 x=m-T*tt;float d2=dot(x,x);float dp=exp(-tt*.55);gl+=vec3(1.,.56,.2)*q.w*dp*(.00042/(d2+.00010)+.010/(d2+.018)*.22);}
      }
      vec3 bs=vec3(.0010,.0040,.0068)*(1.+dot(w,uMoon.xz)*3.5)+uMoonC*.012*pow(clamp(dot(w,uMoon.xz)*2.4+.05,0.,1.),2.)*uSea*uKey+vec3(.0,.006,.009)*pow(1.-nv,2.);
      vec3 c=mix(bs,body,uClear);c=mix(c,rc,F)+gl;
      c+=uMoonC*uKey*pow(max(dot(R,uMoon),0.),mix(260.,700.,uClear))*mix(2.2,5.,uClear);
      c+=vec3(.18,.42,.55)*pow(1.-nv,3.2)*.16*uClear*uKey;
      {vec3 L=uLamp-P;float r=length(L);vec3 h=normalize(L/r+V);c+=vec3(1.,.5,.16)*uSea*(pow(max(dot(N,h),0.),500.)*3.0+.10*pow(max(dot(N,L/r),0.),1.)*.02)/(1.+r*r*9000.);}
      float f=1.-exp(-D*uFog*.9);c=mix(c,uHaze*1.05+uMoonC*pow(max(dot(-V,uMoon),0.),24.)*.018,f*(1.-uClear));gl_FragColor=vec4(c,1.);}`
  })); drop.frustumCulled = false; scene.add(drop);
  // ---- gök
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ uniforms: W, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: COM + 'varying vec3 p;void main(){gl_FragColor=vec4(sky(normalize(p)),1.);}' })); dome.renderOrder = -5; dome.frustumCulled = false; scene.add(dome);
  const NS = 3600, sP = new Float32Array(NS * 3), sB = new Float32Array(NS); let sd = 99; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < NS; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); sP.set([r * cos(a) * 280, z * 280, r * sin(a) * 280], i * 3); sB[i] = rnd() ** 7 * 1.0 + .09 + rnd() * .12; }
  const sU = { uRot: { value: 0 }, uTrail: { value: 0 }, uPx: { value: 1000 }, uSI: { value: 1 }, uTime: W.uTime };
  const rotG = 'vec3 rt(vec3 p,float a){vec3 k=normalize(vec3(.25,.80,-.55));return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}';
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sP, 3)); sg.setAttribute('b', new THREE.BufferAttribute(sB, 1));
  const starP = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: sU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: rotG + 'attribute float b;uniform float uRot,uPx,uTime;varying float v;varying vec3 c;void main(){vec3 p=rt(position,uRot);gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);v=b*(.8+.2*sin(uTime*2.+position.x));c=mix(vec3(1.,.8,.6),vec3(.65,.8,1.),fract(position.x*3.1));gl_PointSize=max(1.5,(1.4+b*2.6)*uPx/900.);}', fragmentShader: 'varying float v;varying vec3 c;uniform float uSI;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(c*v*uSI*1.3*smoothstep(.27,.02,dot(q,q)),1.);}' })); starP.frustumCulled = false; scene.add(starP);
  const TS = 9, NT = 1300, tp = new Float32Array(NT * TS * 2 * 3), tk = new Float32Array(NT * TS * 2 * 2); for (let i = 0; i < NT; i++) for (let s = 0; s < TS; s++) for (const e of [0, 1]) { const k = (i * TS + s) * 2 + e; tp.set(sP.subarray(i * 3, i * 3 + 3), k * 3); tk[k * 2] = (s + e) / TS; tk[k * 2 + 1] = sB[i]; }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('k', new THREE.BufferAttribute(tk, 2));
  const trail = new THREE.LineSegments(tg, new THREE.ShaderMaterial({ uniforms: sU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: rotG + 'attribute vec2 k;uniform float uRot,uTrail;varying float v;varying vec3 c;void main(){vec3 p=rt(position,uRot-uTrail*k.x);gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);v=k.y*(1.-k.x);c=mix(vec3(1.,.8,.6),vec3(.65,.8,1.),fract(position.x*3.1));}', fragmentShader: 'varying float v;varying vec3 c;uniform float uSI,uTrail;void main(){gl_FragColor=vec4(c*v*uSI*1.1*smoothstep(0.,.05,uTrail),1.);}' })); trail.frustumCulled = false; scene.add(trail);
  // ---- pus
  const NM = 24, mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { ...W, uMi: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;varying float id,D;varying vec3 vP;void main(){u=uv;id=float(gl_InstanceID);vec4 c=instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);vec4 m=viewMatrix*c;m.xy+=position.xy*s*vec2(1.7,.62);vP=c.xyz;D=-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: COM + 'uniform float uMi;varying vec2 u;varying float id,D;varying vec3 vP;void main(){vec2 q=u-.5;float r=1.-smoothstep(.1,.5,length(q));if(r*uMi<.01||D<.03)discard;vec2 o=vec2(id*.37,id*.71);float n=texture2D(uTex,u*vec2(.5,.22)+o+uTime*.0016).g*1.2-.25+texture2D(uTex,u*vec2(1.1,.5)-o-uTime*.002).r*.35;float a=r*smoothstep(.35,.95,n)*uMi*smoothstep(.02,.5,D);vec3 rd=normalize(vP-uCam);float m=max(dot(rd,uMoon),0.);vec3 c=uHaze*1.25+uMoonC*(pow(m,6.)*.035+.006);gl_FragColor=vec4(c,a*.75);}' }), NM); { const o = new THREE.Object3D(); for (let i = 0; i < NM; i++) { const a = rnd() * 6.283, r = 1.5 + rnd() * 6; o.position.set(cos(a) * r, .05 + rnd() ** 2 * 2.6, sin(a) * r); o.scale.setScalar(1.4 + rnd() * 3); o.updateMatrix(); mist.setMatrixAt(i, o.matrix); } mist.frustumCulled = false; mist.renderOrder = 6; scene.add(mist); }
  // ---- tekne (yaklaşık 4 mm)
  const BS = .0042, boat = new THREE.Mesh(boatGeo(), new THREE.ShaderMaterial({ uniforms: { ...W, uLampP: { value: new V3() }, uOn: { value: 1 } }, side: THREE.DoubleSide, vertexShader: 'varying vec3 vP,vN,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vL=position;vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: COM + `uniform vec3 uLampP;uniform float uOn;varying vec3 vP,vN,vL;void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;float g=texture2D(uTex,vL.zy*vec2(.8,5.)).r;vec3 al=mix(vec3(.10,.065,.04),vec3(.24,.16,.10),g);vec3 L=uLampP-vP;float r=length(L)/${BS};L=normalize(L);vec3 c=al*(uMoonC*max(dot(N,uMoon),0.)*.35+vec3(.012,.018,.026))+al*vec3(1.,.55,.2)*uOn*3.2*(max(dot(N,L),0.)*.8+.2)/(1.+r*r*9.);c+=uMoonC*pow(clamp(1.-dot(N,V),0.,1.),3.)*.02;gl_FragColor=vec4(c,1.);}` })); boat.scale.setScalar(BS); scene.add(boat);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const flame = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: { uPx: sU.uPx, uI: { value: 1 }, uR: { value: .0011 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uPx,uR;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uR*2.6*uPx/max(-m.z,1e-5),uPx*.012,uPx*.6);}', fragmentShader: 'uniform float uI;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=dot(q,q);gl_FragColor=vec4(vec3(1.,.56,.2)*uI*.032*(1./(r+.012)-1./1.012)*step(r,1.),1.);}' })); flame.frustumCulled = false; scene.add(flame);
  // ---- öteki el
  const fing = new THREE.Group(); scene.add(fing); const fm = new THREE.Mesh(G.parmak, stone(`{float f=length((vL.xz-vec2(3.1,12.4))*vec2(1.,.7))+(texture2D(uTex,vL.xz*.1).g-.5)*1.2;h+=sin(f*30.)*.012*smoothstep(10.5,11.5,vL.z)*smoothstep(2.2,.6,fwidth(f*30.));}`, { side: THREE.DoubleSide })); fm.scale.x = -1; fing.add(fm); fing.visible = false; fm.userData.noSh = true;
  const tip = new V3(); { const p = G.parmak.attributes.position; let b = -1e9; for (let i = 0; i < p.count; i++) if (p.getZ(i) > b) { b = p.getZ(i); tip.fromBufferAttribute(p, i); } tip.x *= -1; fm.position.copy(tip).negate(); }
  { const z = new V3(.40, -.80, .45).normalize(), y = new V3(.62, .55, .3); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new V3().crossVectors(y, z); fing.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }

  function shadows(r) { const c = new V3(0, 6, -4); shCam.position.copy(c).addScaledVector(W.uMoon.value, 95); shCam.up.set(0, abs(W.uMoon.value.y) > .95 ? 0 : 1, abs(W.uMoon.value.y) > .95 ? 1 : 0); shCam.lookAt(c); shCam.updateMatrixWorld(); W.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); const vis = [drop, dome, starP, trail, mist, boat, flame, fing], old = vis.map(v => v.visible); vis.forEach(v => v.visible = false); scene.overrideMaterial = shMat; r.setRenderTarget(shRT); r.clear(); r.render(scene, shCam); scene.overrideMaterial = null; vis.forEach((v, i) => v.visible = old[i]); }
  const lp = new V3();
  function update(dt, t) {
    W.uTime.value = t; const st = dU.uStorm.value; boat.position.set(0, .00012 * sin(t * .9) + .0002 * st * sin(t * 2.3), 0); boat.rotation.set(.05 * sin(t * .7) * (1 + 4 * st), .6, .06 * sin(t * .93 + 1) * (1 + 4 * st), 'YXZ'); boat.updateMatrixWorld(); lp.set(0, .37, .30).applyMatrix4(boat.matrixWorld); boat.material.uniforms.uLampP.value.copy(lp); dU.uLamp.value.copy(lp); flame.position.copy(lp);
    if (dU.uRip.value.z < 20) { dU.uRip.value.z += dt; dU.uRip.value.w *= exp(-dt * .5); }
  }
  const useCam = c => { W.uCam.value.copy(c.position); };
  return { scene, cam, pov, W, dU, sU, eyeU, pts, drop, boat, flame, fing, bodyG, handG, headI, mist, eyes, eyeW, eyeN, shadows, update, useCam, torso, head, hand, starP, trail };
}
