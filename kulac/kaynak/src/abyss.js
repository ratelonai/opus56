import * as THREE from 'three';
import { noise, fbm } from './noise.js';
import { lanternGeo, boatGeo, fishGeo, jellyGeo, spongeGeo } from './props.js';
const { sin, cos, exp, max, min, abs, hypot, PI, floor } = Math, V3 = THREE.Vector3;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tab = (T, y) => { if (y >= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (y >= T[i][0]) { const t = ss(T[i - 1][0], T[i][0], y); return T[i].slice(1).map((v, k) => mix(T[i - 1][k + 1], v, t)); } return T.at(-1).slice(1); };
export const FLOOR = -600;
const RT = [[0, 100], [-60, 82], [-105, 38], [-165, 31], [-205, 47], [-256, 45], [-262, 19], [-292, 24], [-335, 76], [-405, 78], [-440, 30], [-466, 13], [-505, 12], [-535, 34], [-572, 66], [-600, 74], [-640, 74]];
export const RAD = y => tab(RT, y)[0];
export const CEN = y => { const k = ss(-20, -140, y) * ss(-640, -520, y) * 1; return [k * (13 * sin(y * .017) + 5 * sin(y * .041 + 1)), k * (12 * cos(y * .014 + .6) - 4)]; };
const RS = []; for (let i = 0; i <= 640; i++) { let r = 1e3; for (let d = 0; d <= 34; d += 2) r = min(r, RAD(-i - d) + d * 1.35); RS.push(r); }
export const SAFE = y => { const i = clamp(-y, 0, 639), k = floor(i); return mix(RS[k], RS[k + 1], i - k); };
export const FLOORY = (x, z) => { const [cx, cz] = CEN(FLOOR); x -= cx; z -= cz; const l = z - 9 * sin(x * .045) - .12 * x, r = hypot(x, z); return FLOOR + 5 * fbm(x * .03, 3.1, z * .03, 3) - 7 * exp(-((l / 12) ** 2)) + 14 * ss(40, 76, r); };
export const LAMPS = [-50, -122, -180, -240, -388, -436].map((y, i) => { const [x, z] = CEN(y), a = [.6, 2.2, 4.4, 1.1, 5.3, 3.0][i], r = [9, 11, 10, 15, 22, 9][i]; return new V3(x + cos(a) * r, y, z + sin(a) * r); });

const ZONE = [ // y, üst sis rgb, alt sis rgb, yoğunluk, tavan ışığı rgb
  [0, .030, .115, .180, .002, .012, .030, .018, .30, .80, 1.10],
  [-60, .012, .066, .115, .0015, .010, .026, .020, .16, .50, .75],
  [-130, .005, .034, .066, .0014, .010, .025, .019, .085, .30, .46],
  [-200, .004, .034, .046, .0014, .014, .022, .016, .11, .40, .42],
  [-262, .003, .027, .038, .0014, .013, .020, .015, .11, .38, .42],
  [-340, .003, .010, .032, .0015, .004, .016, .013, .04, .09, .24],
  [-420, .002, .005, .016, .001, .002, .008, .017, .025, .05, .11],
  [-470, .0004, .0007, .0015, .0003, .0004, .001, .03, .002, .003, .006],
  [-515, .0008, .0007, .0012, .002, .0012, .001, .026, .004, .003, .004],
  [-560, .008, .0036, .0026, .022, .0070, .0027, .018, .045, .022, .014],
  [-600, .010, .0042, .003, .036, .0110, .0035, .014, .07, .032, .018]];

export const WATER = `
uniform vec3 uCam,uFogUp,uFogDn,uAmb,uLan,uLanC,uL2,uL2C,uPulse;uniform float uDens,uTime,uPR,uPI,uBeat;uniform vec4 uGold;uniform vec3 uPC;uniform sampler2D uTex,uWav;
float insc(vec3 q,vec3 rd,float D,float k){float b=dot(rd,q),c=dot(q,q);float h2=max(c-b*b,k);float s=1./sqrt(h2);return s*(atan((D+b)*s)-atan(b*s))/(1.+h2*.6+h2*h2*.03);}
float ring(vec3 P){float d=distance(P,uPulse),w=2.2+uPR*.07;float a=(d-uPR)/w;return uPI*(exp(-a*a)*1.6+.35*smoothstep(uPR,uPR*.3,d)*step(d,uPR));}
float goldAt(vec3 P){vec2 q=P.xz-uGold.xy;return uGold.w*exp(-dot(q,q)*.006)*exp(-max(uGold.z-P.y,0.)*.016);}
vec3 lamp(vec3 P,vec3 N,vec3 V,vec3 alb,float sp,float gl,vec3 L,vec3 C){vec3 d=L-P;float r=length(d);d/=r;float a=exp(-r*.028)/(1.+r*r*.024);vec3 t=exp(-r*vec3(.045,.03,.045));float n=dot(N,d);float df=max(n,0.)*.85+max(n*.5+.5,0.)*.15;float s=pow(max(dot(N,normalize(d+V)),0.),gl)*sp*smoothstep(0.,.2,n);return C*t*a*(alb*df+s);}
vec3 shade(vec3 P,vec3 N,vec3 alb,float ao,float sp,float gl){vec3 V=normalize(uCam-P);vec3 c=alb*uAmb*(N.y*.5+.5)*(N.y*.4+.6)*ao;
 c+=lamp(P,N,V,alb,sp,gl,uLan,uLanC)*mix(.45,1.,ao);if(uL2C.r>.001)c+=lamp(P,N,V,alb,sp,gl,uL2,uL2C)*mix(.45,1.,ao);
 float fr=pow(clamp(1.-dot(N,V),0.,1.),3.);
 c+=uPC*ring(P)*(alb*(.6+.6*max(dot(N,normalize(uPulse-P)),0.))+fr*.10)*ao*1.6;
 if(uGold.w>.001){float g=goldAt(P);c+=vec3(1.,.50,.18)*g*(alb*max(N.y*.7+.35,0.)*1.7+fr*.25+sp*pow(max(dot(N,normalize(vec3(0.,1.,0.)+V)),0.),gl))*ao;}
 return c;}
vec3 fogc(vec3 rd){return mix(uFogDn,uFogUp,smoothstep(-.75,.95,rd.y));}
vec3 water(vec3 c,vec3 P,float fs){vec3 rd=P-uCam;float D=length(rd);rd/=D;float f=exp(-D*uDens*fs);c*=mix(vec3(1.),exp(-D*vec3(.018,.004,.006)),.8);c=mix(fogc(rd),c,f);
 c+=uLanC*vec3(1.,.8,.6)*insc(uCam-uLan,rd,D,.06)*.0046;if(uL2C.r>.001)c+=uL2C*insc(uCam-uL2,rd,D,.08)*.0055;
 if(uGold.w>.001){vec2 q=uCam.xz-uGold.xy;vec2 r=rd.xz;float rr=max(dot(r,r),1e-4);float tm=clamp(-dot(q,r)/rr,0.,D);vec3 M=uCam+rd*tm;vec2 e=M.xz-uGold.xy;float d2=dot(e,e);float L=min(D,60.)*.5+8.;c+=vec3(1.,.47,.16)*uGold.w*(.0058*L)*exp(-d2*.24)*exp(-max(uGold.z-M.y,0.)*.02)*smoothstep(-1.,.8,rd.y);}
 return c;}
float tri(sampler2D t,vec3 p,vec3 n,float s){vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;return texture2D(t,p.zy*s).r*w.x+texture2D(t,p.xz*s).r*w.y+texture2D(t,p.xy*s).r*w.z;}
vec4 tri4(sampler2D t,vec3 p,vec3 n,float s){vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;return texture2D(t,p.zy*s)*w.x+texture2D(t,p.xz*s)*w.y+texture2D(t,p.xy*s)*w.z;}
#ifndef VS
vec3 bump(vec3 P,vec3 N,float h,float s){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float det=dot(a,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);float fw=dot(a,a)+dot(b,b);s/=1.+fw*600.;return normalize(abs(det)*N-s*g+1e-9);}
#endif
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
`;
const col = (r, g, b) => new THREE.Color().setRGB(r, g, b);
export function makeAbyss(G, tex, wav) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .12, 260);
  const W = { uCam: { value: cam.position }, uFogUp: { value: col(0, 0, 0) }, uFogDn: { value: col(0, 0, 0) }, uAmb: { value: col(0, 0, 0) }, uLan: { value: new V3() }, uLanC: { value: col(1, .6, .3) }, uL2: { value: new V3(0, 1e4, 0) }, uL2C: { value: col(0, 0, 0) }, uPulse: { value: new V3() }, uPR: { value: 0 }, uPI: { value: 0 }, uPC: { value: col(.25, .9, 1) }, uBeat: { value: 0 }, uGold: { value: new THREE.Vector4(0, 0, 0, 0) }, uDens: { value: .02 }, uTime: { value: 0 }, uTex: { value: tex }, uWav: { value: wav } };
  const mat = (o) => new THREE.ShaderMaterial({
    uniforms: { ...W, ...(o.u || {}) }, side: o.side ?? THREE.FrontSide, transparent: !!o.add, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !o.add, defines: o.def || {},
    vertexShader: (o.vh || '') + `attribute float ao;attribute float glow;${o.cen ? 'centroid ' : ''}varying vec3 vP,vN,vL,vLN;varying float vA,vG,vI;uniform float uTime,uBeat;
      float hh(float n){return fract(sin(n*127.1)*43758.5453);}
      void main(){vec3 p=position,n=normal;vA=ao;vG=glow;vI=0.;mat4 M=modelMatrix;
      #ifdef USE_INSTANCING
        M=M*instanceMatrix;vI=float(gl_InstanceID);
      #endif
      vL=p;vLN=n;${o.vb || ''}
      vec4 w=M*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(M)*n+1e-6);${o.vw || ''}gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: WATER + (o.fh || '') + `${o.cen ? 'centroid ' : ''}varying vec3 vP,vN,vL,vLN;varying float vA,vG,vI;
      void main(){vec3 P=vP,N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-P);float ao=vA,sp=.15,gl=24.,fs=1.,cl=40.;vec3 alb=vec3(.1),em=vec3(0.);
      ${o.f}
      ${o.raw ? '' : 'vec3 oc=water(shade(P,N,alb,ao,sp,gl)+em,P,fs);if(!(oc.r+oc.g+oc.b<1e5))oc=vec3(0.);gl_FragColor=vec4(clamp(oc,0.,cl),1.);'}}`
  });
  // ---- gökkubbe (su)
  { const m = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), mat({ side: THREE.BackSide, raw: 1, f: 'gl_FragColor=vec4(water(vec3(0.),uCam+normalize(P-uCam)*200.,9.),1.);' })); m.onBeforeRender = () => { }; m.frustumCulled = false; m.renderOrder = 5; m.material.depthWrite = false; scene.add(m); W.dome = m; }
  // ---- kuyu duvarı
  const walls = []; let wallMat;
  {
    const rows = []; let y = -20; while (y > -640) { rows.push(y); const e = .4, dR = (RAD(y - e) - RAD(y)) / e; y -= 1.12 / Math.sqrt(1 + dR * dR); }
    const C = 176, nr = rows.length, P = new Float32Array(nr * (C + 1) * 3);
    for (let i = 0; i < nr; i++) for (let j = 0; j <= C; j++) {
      const y = rows[i], a = (j % C) / C * 2 * PI, R = RAD(y), [cx, cz] = CEN(y), ca = cos(a), sa = sin(a), nx = ca * 2.2, nz = sa * 2.2, deep = ss(-420, -540, y);
      let d = fbm(nx + 3, y * .035, nz, 4) * 1.5; const rg = 1 - abs(noise(nx * 1.6, y * .06 + 9, nz * 1.6)) * 2.4;
      const amp = min(R * .26, 11) * mix(1, .5, deep); let q = d * amp + rg * amp * .22 * (1 - deep);
      const st = y * .42 + noise(nx * 1.3, y * .02, nz * 1.3 + 4) * 3, tr = st - floor(st); q += (1 - deep) * 1.5 * ss(.0, .75, tr) * ss(1, .86, tr) * (.4 + .9 * abs(noise(nx, y * .1, nz)));
      const r = max(R + q, R * .72); const k = (i * (C + 1) + j) * 3; P[k] = cx + ca * r; P[k + 1] = y + noise(nx * 2, y * .2, nz * 2) * 1.0; P[k + 2] = cz + sa * r;
    }
    wallMat = mat({
      side: THREE.DoubleSide, f: `
      float deep=smoothstep(-415.,-520.,P.y),top=smoothstep(-90.,-40.,P.y);
      vec4 a=tri4(uTex,P,N,.055);vec4 b=tri4(uTex,P+7.,N,.27);float h=a.r*1.5+b.r*.5;
      float w=(a.g-.5)*5.+(b.g-.5)*.8;float rd=sin((P.y*.9+length(P.xz-vec2(20.,8.))*.35+w*1.9)*3.4);
      float h2=rd*.22+b.r*.12;h=mix(h,h2,deep);
      N=bump(P,N,h,mix(1.15,.55,deep));
      vec3 rock=mix(vec3(.105,.10,.095),vec3(.23,.20,.165),a.r)*(.55+.9*b.r);rock=mix(rock,vec3(.10,.16,.11)*(.4+b.g),.55*smoothstep(.45,.62,a.g)*smoothstep(-230.,-100.,P.y));
      vec3 skin=mix(vec3(.13,.068,.045),vec3(.26,.145,.095),rd*.5+.5)*(.7+.5*b.r);
      alb=mix(rock,skin,deep);ao=mix(.35,1.,smoothstep(.25,.75,a.r))*mix(1.,.55+.45*smoothstep(-1.,.3,rd),deep);sp=.12;
      float s=pow(b.b,2.)*smoothstep(.5,.62,a.g);float zone=smoothstep(-85.,-120.,P.y)*smoothstep(-450.,-330.,P.y);
      vec3 bio=mix(vec3(.08,.75,.9),vec3(.45,.25,1.),smoothstep(-230.,-340.,P.y+a.g*60.));
      em+=bio*s*zone*(.10+.10*sin(uTime*.7+P.x*.3+P.y*.2)+2.6*ring(P));
      if(top>0.){vec2 q=P.xz*.05+P.y*.03;float ca=texture2D(uTex,q+uTime*.012).a*texture2D(uTex,q*1.3-uTime*.01).a;em+=vec3(.05,.16,.2)*alb*pow(clamp(1.-ca,0.,1.),6.)*top*4.;}
      em+=vec3(1.,.42,.12)*deep*smoothstep(-.4,-1.,rd)*(.012+.10*uBeat)*smoothstep(-470.,-560.,P.y);`
    });
    const CH = 40; for (let s = 0; s < nr - 1; s += CH) {
      const e = min(s + CH, nr - 1), n = (e - s + 1) * (C + 1), p = P.slice(s * (C + 1) * 3, (e + 1) * (C + 1) * 3), N = new Float32Array(n * 3), I = [];
      for (let i = s; i <= e; i++) for (let j = 0; j <= C; j++) { const g = (a, b) => ((clamp(a, 0, nr - 1)) * (C + 1) + ((b % C) + C) % C) * 3, A = g(i, j - 1), B = g(i, j + 1), D = g(i - 1, j), E = g(i + 1, j), ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[E] - P[D], vy = P[E + 1] - P[D + 1], vz = P[E + 2] - P[D + 2]; const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = hypot(x, y, z) || 1; const o = ((i - s) * (C + 1) + j) * 3; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; if (i < e && j < C) { const q = (i - s) * (C + 1) + j; I.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(I); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, wallMat); m.userData.y = [rows[s], rows[e]]; walls.push(m); scene.add(m);
    }
    wallMat.side = THREE.DoubleSide; wallMat.fragmentShader = wallMat.fragmentShader.replace('if(!gl_FrontFacing)N=-N;', '');
    // sünger kümeleri + ışıklı saplar
    const sg = spongeGeo(), SP = 420, im = new THREE.InstancedMesh(sg, mat({
      side: THREE.DoubleSide, f: `float t=h1(vI);vec3 c=t<.4?vec3(.62,.30,.07):t<.7?vec3(.38,.12,.30):vec3(.50,.42,.16);float g=vG;alb=c*(.25+.75*g)*(.75+.5*tri(uTex,vL*1.0,vLN,.5));N=bump(P,N,tri(uTex,vL,vLN,.9),.25);ao=.4+.6*g;em+=c*smoothstep(.75,1.,g)*(.05+ring(P)*2.2)+c*vec3(.2,.7,1.)*pow(clamp(1.-dot(N,V),0.,1.),2.)*.05;`
    }), SP), o = new THREE.Object3D(); let q = 0, sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const up = new V3(0, 1, 0);
    for (let t = 0; t < 9000 && q < SP; t++) { const i = floor(rnd() * (nr - 1)), j = floor(rnd() * C), y = rows[i]; if (y > -70 || y < -330 || fbm(j * .13, y * .08, 2, 2) < .02) continue; const k = (i * (C + 1) + j) * 3, [cx, cz] = CEN(y), dx = cx - P[k], dz = cz - P[k + 2], l = hypot(dx, dz); const n = new V3(dx / l, .75, dz / l).normalize(); o.position.set(P[k] - dx / l * .3, P[k + 1] - .2, P[k + 2] - dz / l * .3); o.quaternion.setFromUnitVectors(up, n); o.rotateY(rnd() * 6); o.scale.setScalar(.55 + rnd() ** 2 * 1.7); o.updateMatrix(); im.setMatrixAt(q++, o.matrix); }
    im.count = q; im.frustumCulled = false; scene.add(im); W.sponge = im;
  }
  // ---- yüzey (alttan) + tekne
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 1, 1).rotateX(PI / 2), mat({
    side: THREE.DoubleSide, raw: 1, f: `vec3 rd=normalize(P-uCam);vec2 w=(texture2D(uWav,P.xz*.022+uTime*.012).rg+texture2D(uWav,P.xz*.06-uTime*.02).rg-1.);vec3 r=normalize(rd+vec3(w.x,0.,w.y)*.55);
      float win=smoothstep(.62,.72,r.y);float mo=pow(max(dot(r,normalize(vec3(.28,.93,-.22))),0.),90.);vec3 c=mix(vec3(.002,.016,.03),vec3(.05,.17,.24),win)+vec3(.75,.95,1.)*mo*3.2+vec3(.12,.3,.36)*win*pow(max(w.x+w.y+.4,0.),3.);
      gl_FragColor=vec4(water(c,P,.55),1.);` })); scene.add(surf);
  const boat = new THREE.Mesh(boatGeo(), mat({ side: THREE.DoubleSide, f: 'alb=vec3(.07,.05,.035);fs=.5;' })); boat.scale.setScalar(9); boat.position.set(3, -.05, -2); boat.rotation.y = .7; scene.add(boat);
  // ay huzmeleri
  const rays = new THREE.Group(); { const g = new THREE.CylinderGeometry(1.2, 5.5, 95, 14, 1, true); g.translate(0, -47, 0); const m = new THREE.ShaderMaterial({ uniforms: W, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 p,n;varying float y;varying float k;void main(){y=-position.y/95.;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);k=modelMatrix[3].x;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform vec3 uCam;uniform float uTime;varying vec3 p,n;varying float y,k;void main(){vec3 v=normalize(uCam-p);float f=pow(abs(dot(v,normalize(n))),2.5);float a=f*pow(clamp(1.-y,0.,1.),1.6)*smoothstep(0.,.06,y)*(.5+.5*sin(uTime*.35+k*3.))*smoothstep(1.,9.,distance(uCam,p));gl_FragColor=vec4(vec3(.16,.42,.55)*a*.17,1.);}' }); for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(g, m); const a = i * 2.4, r = 4 + i * 2.3; q.position.set(cos(a) * r, 1, sin(a) * r); q.rotation.set(.16 + .05 * sin(i), 0, .2); q.scale.set(.6 + (i % 4) * .3, 1, .6 + (i % 3) * .4); rays.add(q); } scene.add(rays); }
  // ---- balık hortumu
  const NF = 1250, fish = new THREE.InstancedMesh(fishGeo(), mat({
    cen: 1, side: THREE.DoubleSide, u: { uScat: { value: 0 } }, vh: 'uniform float uScat;uniform vec3 uCam;', vb: `float id=vI,a0=hh(id),b0=hh(id+.37),c0=hh(id+.71);float R=(7.5+13.*pow(b0,1.6))*(1.+.5*uScat*(0.4+c0));float sp=(.42+.2*c0)*9./R;
      float an=a0*6.2832+uTime*sp;float y=-78.+62.*c0+3.*sin(uTime*.3+a0*20.)+2.*sin(an*2.);float R2=R+1.4*sin(uTime*.6+id);
      float sw=sin(uTime*9.*(.8+c0*.5)+id*3.+p.z*5.);p.x+=sw*.07*(.45-p.z);p*=.8+.9*b0*c0;float ca=cos(an),sa=sin(an);vec3 q=vec3(-p.x*ca-p.z*sa,p.y,-p.x*sa+p.z*ca);vec3 m2=vec3(-n.x*ca-n.z*sa,n.y,-n.x*sa+n.z*ca);vec3 c3=vec3(ca*R2,y,sa*R2);p=q*smoothstep(3.,7.5,distance(c3,uCam))+c3;n=m2;`,
    f: 'alb=mix(vec3(.10,.16,.20),vec3(.55,.62,.62),smoothstep(.09,-.06,vL.y));sp=1.6;gl=18.;cl=.75;'
  }), NF); { const o = new THREE.Matrix4(); for (let i = 0; i < NF; i++) fish.setMatrixAt(i, o); fish.frustumCulled = false; scene.add(fish); }
  // ---- denizanaları
  const NJ = 74, jm = new THREE.ShaderMaterial({
    uniforms: W, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aBell,aT;varying vec2 vC;varying vec3 vP,vN;varying float vT,vB,vI;uniform float uTime;float hh(float n){return fract(sin(n*127.1)*43758.5453);}
     void main(){vI=float(gl_InstanceID);float r=hh(vI),t=uTime*(.9+.5*r)/max(instanceMatrix[0].x*.0+length(instanceMatrix[0].xyz)*.35,1.)+r*20.;float s=sin(t);vec3 p=position;vC=p.xz;vT=aT;vB=aBell;
     if(aBell>.5){float k=aT*aT;p.xz*=1.+.16*s*k-.1*k;p.y+=-.10*s*k;}else{float k=aT;p.xz*=1.+.12*sin(t-k*2.)*(1.-k);p.x+=sin(uTime*.8-k*4.+vI+position.z*3.)*.45*k;p.z+=cos(uTime*.7-k*3.6+vI*2.+position.x*3.)*.45*k;}
     p.y+=.55*sin(t-.9);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: WATER + `varying vec2 vC;varying vec3 vP,vN;varying float vT,vB,vI;void main(){vec3 V=normalize(uCam-vP);float f=1.-abs(dot(normalize(vN),V));float r=h1(vI*1.7+.3);vec3 c=r<.4?vec3(.12,.65,1.):r<.75?vec3(.5,.25,1.):vec3(1.,.28,.5);
     f=clamp(f,0.,1.);float a;if(vB>.5){a=.05+pow(f,2.4)*.62+.18*smoothstep(.86,1.,vT)+.10*pow(max(.5+.5*sin(atan(vC.y,vC.x+1e-4)*8.),1e-4),6.)*vT;a+=.5*exp(-vT*vT*22.);float ang=atan(vC.y,vC.x+1e-4);a*=.62+.38*sin(ang*44.+sin(vT*9.)*1.5)*smoothstep(.1,.5,vT);a*=.75+.5*texture2D(uTex,vC*.6+vI).r;}else{float e=clamp(1.-abs(vB)*2.5,0.,1.);a=.42*(1.-vT)*(.7+.3*sin(vT*40.-uTime*3.))*smoothstep(0.,.16,vT)*mix(1.,smoothstep(0.,.8,e),smoothstep(14.,5.,distance(uCam,vP)));}
     float D=distance(uCam,vP);float l=exp(-distance(uLan,vP)*.16);vec3 e=c*a*(.42+3.2*ring(vP))+(c*.5+vec3(.5,.3,.15))*a*l*.40;float mx=max(e.r,max(e.g,e.b));e*=1./(1.+max(mx-.35,0.)*.9);e*=mix(.22,1.,smoothstep(2.,11.,D));gl_FragColor=vec4(e*exp(-D*uDens*1.15)*smoothstep(.6,3.,D),1.);}`
  }), jelly = new THREE.InstancedMesh(jellyGeo(), jm, NJ), dev = new THREE.InstancedMesh(jellyGeo(176, 40, 40), jm, 1); { const o = new THREE.Object3D(); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < NJ; i++) { const y = i ? -88 - r() ** .9 * 112 : -150, [cx, cz] = CEN(y), a = r() * 6.28, R = i ? 3 + r() ** .6 * (RAD(y) * .7 - 3) : 13; o.position.set(cx + cos(a) * R, y, cz + sin(a) * R); o.rotation.set((r() - .5) * .7, r() * 6, (r() - .5) * .7); o.scale.setScalar(i ? .35 + r() ** 3 * 1.9 : 6.5); o.updateMatrix(); if (i) jelly.setMatrixAt(i, o.matrix); else { dev.setMatrixAt(0, o.matrix); o.scale.setScalar(1e-5); o.updateMatrix(); jelly.setMatrixAt(0, o.matrix); } } jelly.frustumCulled = dev.frustumCulled = false; scene.add(jelly, dev); }
  // ---- harabe: dikilitaş halkası ve ağızsız baş
  const ruin = new THREE.Group(); scene.add(ruin); {
    const [cx, cz] = CEN(-262), sm = mat({ f: `float h=tri(uTex,vL*1.0,vLN,.22)+.5*tri(uTex,vL,vLN,.9);N=bump(P,N,h,.8);alb=mix(vec3(.22,.22,.20),vec3(.58,.54,.45),h*.8);alb=mix(alb,vec3(.10,.20,.15),.6*smoothstep(.2,.9,N.y));ao*=.5+.5*smoothstep(.3,.8,h);em+=vec3(.08,.8,.9)*pow(tri4(uTex,vL,vLN,.4).b,2.)*(.05+ring(P)*2.);` });
    for (let i = 0; i < 12; i++) { if (i == 4) continue; const a = i / 12 * 6.283 + .2, r = 29 + (i % 2) * 2.5, m = new THREE.Mesh(G.tas, sm); m.position.set(cx + cos(a) * r, -262 + 7.2 + (i % 3) * .7, cz + sin(a) * r); m.rotation.set((i % 5 - 2) * .035, -a - PI / 2, i == 7 ? .5 : (i % 4 - 1.5) * .05, 'YXZ'); m.scale.setScalar(2.05); ruin.add(m); }
    const hm = new THREE.Mesh(G.bas, sm), a = 4 / 12 * 6.283 + .2; hm.scale.setScalar(.82); hm.position.set(cx + cos(a) * 30, -262 + 9.5, cz + sin(a) * 30); hm.rotation.set(-.28, -a - PI / 2 , .32, 'YXZ'); ruin.add(hm); W.headPos = hm.position;
  }
  // ---- takımyıldız balinası
  const whale = new THREE.Mesh(G.balina, mat({
    vb: 'float tl=smoothstep(4.,-16.,p.z);p.y+=sin(uTime*.9+p.z*.14)*1.7*tl*tl+sin(uTime*.9)*.15;float fn=smoothstep(2.6,9.,abs(p.x))*step(-6.,p.z);p.y+=sin(uTime*.7-1.)*1.5*fn;',
    f: `float h=tri(uTex,vL,vLN,.10)+.4*tri(uTex,vL,vLN,.5);N=bump(P,N,h,.4);alb=mix(vec3(.045,.06,.085),vec3(.15,.165,.18),smoothstep(-.8,-2.2,vL.y)+.25*h*h);sp=.55;gl=30.;
      vec4 s=tri4(uTex,vL,vLN,.045);vec4 s2=tri4(uTex,vL+3.,vLN,.13);float st=pow(s.b,1.5)*3.4+pow(s2.b,2.)*1.6;st*=smoothstep(-2.6,-.4,vL.y)*(.6+.4*sin(uTime*2.+vL.z*3.+vL.y*7.));
      float ln=smoothstep(.07,.0,s.a)*smoothstep(-1.2,.4,vL.y);em+=(vec3(.65,.82,1.)*st*1.3+vec3(.25,.42,.7)*ln*.07)*(1.+3.*ring(P));
      float e=distance(vec3(abs(vL.x),vL.y,vL.z),vec3(2.42,-.33,8.1));if(e<.34){alb=vec3(.01);sp=3.;gl=60.;em=vec3(.9,.55,.2)*smoothstep(.13,.05,distance(vec3(abs(vL.x),vL.y,vL.z),vec3(2.5,-.25,8.2)))*.8;}fs=.8;` })); whale.scale.setScalar(1.55); whale.visible = false; scene.add(whale);
  // ---- taban
  let floorM; {
    const [cx, cz] = CEN(FLOOR), n = 150, S = 160, g = new THREE.PlaneGeometry(S, S, n, n).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, FLOORY(p.getX(i) + cx, p.getZ(i) + cz)); g.computeVertexNormals(); g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    floorM = new THREE.Mesh(g, mat({
      u: { uSpread: { value: 0 }, uTouch: { value: new V3() } }, fh: 'uniform float uSpread;uniform vec3 uTouch;', f: `
      vec2 q=vL.xz-vec2(5.,-7.);vec4 a=texture2D(uTex,q*.006);vec4 b=texture2D(uTex,q*.05);float l=vL.z-9.*sin(vL.x*.045)-.12*vL.x;
      float f=length(q*vec2(.8,1.15))+3.2*sin(q.x*.055+1.4*sin(q.y*.05+1.))+2.6*sin(q.y*.085+q.x*.04)+1.1*sin(q.x*.17-q.y*.12)+(a.g-.5)*3.;float rd=sin(f*2.3);float br=smoothstep(.25,.6,texture2D(uTex,q*.021+.3).a);rd=mix(-1.,rd,mix(.55,1.,br));
      float px=fwidth(f*2.3);rd*=smoothstep(2.6,.8,px);
      float cr=exp(-l*l*.10)+.6*exp(-pow(l+3.+sin(vL.x*.3)*.8,2.)*2.5);
      N=bump(P,N,rd*.34+b.r*.18-cr*.6,1.);float v=smoothstep(.1,-1.,rd);
      alb=mix(vec3(.20,.105,.066),vec3(.085,.042,.026),v)*(.7+.6*b.r);ao=mix(1.,.45,v)*(1.-.5*cr);sp=.22;gl=14.;
      float pore=pow(texture2D(uTex,q*.11).b,2.)*(1.-v);
      v=v*v;float beat=.03+.32*uBeat;em+=vec3(1.,.34,.09)*(v*.09+cr*.22)*beat;
      float d=distance(P,uTouch);float sprd=smoothstep(uSpread,uSpread-10.,d);float edge=exp(-pow((d-uSpread)*.22,2.));
      em+=vec3(1.,.40,.10)*(v*.62+cr*.45+pore*1.2)*(sprd*(.30+.6*uBeat)+edge*1.5)*step(.01,uSpread)*(.5+.8*smoothstep(8.,60.,distance(uCam,P)));` })); floorM.position.set(cx, 0, cz); scene.add(floorM);
  }
  // ---- deniz karı
  const NS = 5200; const snow = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { ...W, uPx: { value: 800 }, uStreak: { value: 0 }, uGR: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: '#define VS\n' + WATER + `uniform float uPx,uStreak,uGR;varying vec3 vC;void main(){vec3 B=vec3(44.);vec3 d=vec3(sin(uTime*.11+position.y*.3)*1.2,-uTime*(.16+.2*fract(position.x*7.))-uGR*(3.+2.*fract(position.z*5.)),cos(uTime*.09+position.x*.3)*1.2);d.y+=uBeat*.55;
     vec3 P=mod(position+d-uCam,B)-B*.5+uCam;vec4 m=viewMatrix*vec4(P,1.);gl_Position=projectionMatrix*m;float D=-m.z;float s=.018+.05*pow(fract(position.z*3.7),6.);gl_PointSize=clamp(s*uPx/max(D,.1),1.,26.);
     float l=distance(P,uLan);float l2=distance(P,uL2);float f=exp(-D*uDens*1.2)*smoothstep(.3,1.6,D)*smoothstep(22.,15.,D);
     vC=(uLanC*vec3(1.,.85,.65)*(1./(1.+l*l*.11))*.34+uL2C*.25/(1.+l2*l2*.12)+uAmb*.35+uPC*ring(P)*.5+vec3(1.,.55,.20)*goldAt(P)*.75)*f;if(P.y>-.2)vC*=0.;}`,
    fragmentShader: 'varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.25,.02,dot(q,q));gl_FragColor=vec4(vC*a,1.);}'
  })); { const p = new Float32Array(NS * 3); let s = 77; for (let i = 0; i < p.length; i++) p[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 44; snow.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3)); snow.frustumCulled = false; snow.renderOrder = 9; scene.add(snow); }
  // ---- kabarcıklar
  const NB = 90, bub = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { ...W, uPx: snow.material.uniforms.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float s;uniform float uPx;varying float a;void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(s*uPx/max(-m.z,.2),0.,60.);a=s>0.?1.:0.;}', fragmentShader: 'uniform vec3 uLanC,uAmb;varying float a;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float e=pow(r,5.)*.5+.9*smoothstep(.22,.0,distance(q,vec2(-.16,-.18)));gl_FragColor=vec4((uLanC*.10+uAmb*.8+.01)*e*a,1.);}' }));
  const bp = new Float32Array(NB * 3), bs = new Float32Array(NB), bv = new Float32Array(NB); bub.geometry.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bub.geometry.setAttribute('s', new THREE.BufferAttribute(bs, 1)); bub.frustumCulled = false; scene.add(bub); let bi = 0;
  const puff = (p, n, sp = .15) => { for (let i = 0; i < n; i++) { bi = (bi + 1) % NB; bp[bi * 3] = p.x + (Math.random() - .5) * sp; bp[bi * 3 + 1] = p.y + (Math.random() - .5) * sp; bp[bi * 3 + 2] = p.z + (Math.random() - .5) * sp; bs[bi] = .02 + Math.random() ** 3 * .09; bv[bi] = 1.6 + Math.random() * 1.6; } };
  // ---- dalgıç
  const diver = new THREE.Group(); scene.add(diver); const dU = { uKick: { value: 0 }, uAmpK: { value: 1 } };
  const body = new THREE.Mesh(G.dalgic, mat({
    u: dU, vh: 'uniform float uKick,uAmpK;', vb: `{float a=max(.12-p.z,0.);float s=p.x>0.?3.1416:0.;p.y+=sin(uKick+s-a*2.6)*a*.26*uAmpK;p.y+=sin(uKick*.5-p.z*2.)*.012*uAmpK;p.x*=1.;}`,
    f: `float sh=smoothstep(-.31,-.28,vL.z)*smoothstep(.36,.34,vL.z)*step(abs(vL.x),.155);float hr=smoothstep(.0,.03,vL.y-.02+(.99-vL.z)*.9)*smoothstep(.90,.93,vL.z)*step(abs(vL.x),.095)*step(vL.z,1.13);
      alb=mix(vec3(.30,.165,.10),vec3(.55,.52,.46)*(.8+.2*sin(vL.x*160.)),sh);alb=mix(alb,vec3(.018,.014,.012),hr);sp=mix(.35,.08,sh);gl=22.;vec3 r=vec3(.10,.22,.30)*pow(clamp(1.-dot(N,V),0.,1.),2.5);em+=r*(uAmb*.7+.02);` })); body.scale.setScalar(1.0); diver.add(body);
  const lanG = lanternGeo(), lanF = `alb=mix(vec3(.30,.20,.08),vec3(.2),vG);sp=1.4;gl=40.;`;
  const lamp = new THREE.Mesh(lanG, mat({ side: THREE.DoubleSide, u: { uOn: { value: 1 } }, fh: 'uniform float uOn;', f: lanF + 'if(vG>.5){em+=vec3(1.,.55,.2)*(.8+2.2*exp(-pow((vL.y+.25)*18.,2.)))*uOn;}else em+=vec3(.9,.45,.15)*.12*uOn;' })); lamp.scale.setScalar(.95); scene.add(lamp);
  const flame = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uPx: snow.material.uniforms.uPx, uC: { value: col(1, .6, .25) }, uS: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uPx,uS;void main(){vec4 m=modelViewMatrix*vec4(position,1.);m.z+=.1;gl_Position=projectionMatrix*m;gl_PointSize=max(.62*uS*uPx/max(-m.z,.2),2.);}', fragmentShader: 'uniform vec3 uC;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=dot(q,q);float a=.035/(r+.010)*smoothstep(1.,.1,r);gl_FragColor=vec4(uC*a*.55,1.);}' })); flame.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); flame.frustumCulled = false; scene.add(flame);
  // kuşak (verlet)
  const NN = 20, SEG = .105, sash = []; for (let r = 0; r < 2; r++) { const p = []; for (let i = 0; i < NN; i++) p.push({ p: new V3(), o: new V3() }); sash.push(p); }
  const sg = new THREE.BufferGeometry(), sp = new Float32Array(2 * NN * 2 * 3), sn = new Float32Array(2 * NN * 2 * 3); { const I = []; for (let r = 0; r < 2; r++) for (let i = 0; i < NN - 1; i++) { const k = (r * NN + i) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } sg.setIndex(I); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(sn, 3)); const g = new Float32Array(NN * 4); for (let r = 0; r < 2; r++) for (let i = 0; i < NN; i++) g[(r * NN + i) * 2] = g[(r * NN + i) * 2 + 1] = i / NN; sg.setAttribute('glow', new THREE.BufferAttribute(g, 1)); sg.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(NN * 4).fill(1), 1)); }
  const sashM = new THREE.Mesh(sg, mat({ side: THREE.DoubleSide, f: 'alb=vec3(.30,.015,.012)*(1.-.35*vG);sp=.06;em+=alb*(.02+uAmb*.25);' })); sashM.frustumCulled = false; scene.add(sashM);
  // ---- kayıp fenerler
  const lost = LAMPS.map((p, i) => { const u = { uLit: { value: 0 } }; const m = new THREE.Mesh(lanG, mat({ side: THREE.DoubleSide, u, fh: 'uniform float uLit;', f: `alb=mix(vec3(.10,.13,.10),vec3(.12,.16,.17),vG);alb*=.6+.8*tri(uTex,vL*3.,vLN,.5);sp=.8;gl=30.;em+=vec3(.12,.4,.5)*(.10+.06*sin(uTime*1.7+${i}.)+ring(P))*(1.-uLit);if(vG>.5)em+=vec3(1.,.55,.2)*2.6*uLit;else em+=vec3(.9,.45,.15)*.15*uLit;` })); m.position.copy(p); m.scale.setScalar(2.3); scene.add(m);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 26, 5).translate(0, 13, 0), mat({ f: 'alb=vec3(.09,.10,.08);' })); { const g = chain.geometry, n = g.attributes.position.count; g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); } chain.position.copy(p); scene.add(chain); return { m, u, chain, lit: 0, on: false, passed: false, p }; });
  const starG = new THREE.BufferGeometry(); starG.setAttribute('position', new THREE.Float32BufferAttribute(LAMPS.flatMap(p => [p.x, p.y - .55, p.z]), 3)); const starL = new Float32Array(6); starG.setAttribute('lit', new THREE.BufferAttribute(starL, 1));
  const stars = new THREE.Points(starG, new THREE.ShaderMaterial({ uniforms: { uPx: snow.material.uniforms.uPx, uTime: W.uTime, uFar: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float lit;uniform float uPx,uTime;varying float a;varying float D;void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;D=-m.z;gl_PointSize=lit>0.?clamp(3.6*uPx/max(D,.2),uPx*.016,uPx*.5):0.;a=lit*(.9+.1*sin(uTime*7.+position.x));}', fragmentShader: 'varying float a,D;uniform float uFar;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=dot(q,q);float g=.05/(r+.015)*smoothstep(1.,.1,r);gl_FragColor=vec4(vec3(1.,.6,.25)*g*a*(.6*exp(-D*.045)+.22*uFar),1.);}' })); stars.frustumCulled = false; stars.renderOrder = 10; scene.add(stars);
  // ---- altın parmak (yukarıdan)
  const finger = new THREE.Mesh(G.parmak, mat({ u: { uSee: { value: .3 } }, fh: 'uniform float uSee;', raw: 1, f: `float h=tri(uTex,vL,vLN,.16);N=bump(P,N,h,.35);float fr=pow(clamp(1.-dot(N,V),0.,1.),2.);float dn=max(-N.y,0.);float tip=smoothstep(4.,13.,vL.z);vec3 c=vec3(1.,.50,.18)*(dn*dn*.9+fr*.65+.05)*(.4+.6*h)*(.72+.28*sin((length((vL.xz-vec2(3.1,12.2))*vec2(1.,.7))+(h-.5)*.35)*26.))*tip*uGold.w*uSee;vec3 rd=normalize(P-uCam);gl_FragColor=vec4(mix(water(vec3(0.),uCam+rd*200.,9.),water(c*4.,P,.0),clamp(uSee*3.,0.,1.)),1.);` })); finger.visible = false; scene.add(finger);

  // ================= durum =================
  const S = { pos: new V3(0, -2.5, 0), vel: new V3(), yaw: 0, pitch: -.9, fwd: new V3(0, -1, 0), camP: new V3(0, 1, 6), camL: new V3(), kick: 0, speed: 0, lanI: 1, lanTone: 0, next: 0, auto: 0, cine: null, pathT: 0, path: [], whaleT: -1, whaleC: new V3(), whaleD: new V3(), camUp: 0, shake: 0, sinkMul: 1, fingerK: 0 };
  const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), t1 = new V3(), t2 = new V3(), t3 = new V3(), hook = new V3(), bob = new V3(), bobV = new V3(), roll = { v: 0 };
  const placeBody = () => { e1.set(-S.pitch, S.yaw, roll.v); diver.quaternion.setFromEuler(e1); diver.position.copy(S.pos); diver.updateMatrixWorld(); };
  function resetRope() { placeBody(); hook.set(-.135, -.12, 1.31).applyMatrix4(diver.matrixWorld); bob.copy(hook).y -= .3; bobV.set(0, 0, 0); sash.forEach((s, r) => s.forEach((n, i) => { t1.set((r ? .05 : -.05), .06, .3 - i * SEG).applyMatrix4(diver.matrixWorld); n.p.copy(t1); n.o.copy(t1); })); }
  function pulse(p, i = 1, c = [.25, .9, 1]) { W.uPulse.value.copy(p); W.uPR.value = .5; W.uPI.value = i; W.uPC.value.setRGB(...c); fish.material.uniforms.uScat.value = max(fish.material.uniforms.uScat.value, .001); S.scat = 1; }
  function reset() { S.pos.set(1.5, -3, 1.5); S.vel.set(0, 0, 0); S.yaw = .4; S.pitch = -.85; S.next = 0; S.path = []; S.whaleT = -1; S.lanI = 1; S.cine = null; S.auto = 0; S.sinkMul = 1; S.noRec = false; S.whaleDone = false; lost.forEach(l => { l.on = false; l.lit = 0; l.passed = false; l.u.uLit.value = 0; }); W.uGold.value.w = 0; floorM.material.uniforms.uSpread.value = 0; finger.visible = false; whale.visible = false; S.camP.set(4, -1.2, 9); W.uL2C.value.setRGB(0, 0, 0); resetRope(); }
  const wrap = a => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  function update(dt, t, ctl, ev) {
    W.uTime.value = t; const y = S.pos.y;
    // yönlendirme
    if (S.auto !== 2) {
      let ty = S.yaw, tp; const mx = ctl.x, my = ctl.y, idle = max(0, 1 - hypot(mx, my) * 2.4);
      S.yawV = mix(S.yawV || 0, -mx * 1.25, 1 - exp(-dt * 3)); S.yaw += S.yawV * dt;
      tp = -.93 + my * (my > 0 ? .72 : .6);
      const L = lost[S.next]; if (L && !S.auto) { t1.subVectors(L.p, S.pos); const h = hypot(t1.x, t1.z), d = t1.length(); if (t1.y > 7 || (L.on)) { S.next++; } else { const near = ss(70, 30, d); S.yaw += wrap(Math.atan2(t1.x, t1.z) - S.yaw) * (1 - exp(-dt * (.35 + 1.1 * idle) * near * (d < 6 ? .3 : 1))); tp = mix(tp, clamp(Math.atan2(t1.y - .4, h), -1.45, -.05), near * (.25 + .6 * idle)); } }
      const [cx, cz] = CEN(y - 4), dx = S.pos.x - cx, dz = S.pos.z - cz, r = hypot(dx, dz), Rm = SAFE(y - 2) * .80 - 2.2, near = ss(Rm * .72, Rm, r);
      if (near > 0) { S.yaw += wrap(Math.atan2(-dx, -dz) - S.yaw) * (1 - exp(-dt * 1.7 * near)); }
      S.pitch += (clamp(tp, -1.5, -.10) - S.pitch) * (1 - exp(-dt * 2.2));
      const boost = ctl.fast && !S.auto ? 1 : 0; S.boost = mix(S.boost || 0, boost, 1 - exp(-dt * 2.5)); const sp = (3.4 + 5.4 * S.boost) * S.sinkMul; S.speed = sp;
      S.fwd.set(sin(S.yaw) * cos(S.pitch), sin(S.pitch), cos(S.yaw) * cos(S.pitch)); t1.copy(S.fwd).multiplyScalar(sp); t1.y -= .35 * S.sinkMul; S.vel.lerp(t1, 1 - exp(-dt * 2.4)); S.pos.addScaledVector(S.vel, dt);
      const R2 = SAFE(S.pos.y) * .80 - 1.2, dx2 = S.pos.x - cx, dz2 = S.pos.z - cz, r2 = hypot(dx2, dz2); if (r2 > R2) { const k = 1 - (r2 - R2) / r2 * (1 - exp(-dt * 6)); S.pos.x = cx + dx2 * k; S.pos.z = cz + dz2 * k; } if (S.pos.y > -2) S.pos.y = -2;
      S.kick += dt * (3.4 + 5.5 * S.boost); dU.uAmpK.value = mix(.75, 1.15, S.boost) * min(1, S.sinkMul + .25); roll.v = mix(roll.v, clamp(-S.yawV * .55, -.7, .7), 1 - exp(-dt * 3));
      S.pathT += dt; if (S.pathT > .25 && !S.noRec) { S.pathT = 0; S.path.push(S.pos.x, S.pos.y, S.pos.z); }
    } else { S.kick += dt * 1.6; dU.uAmpK.value = mix(dU.uAmpK.value, .35, dt); }
    placeBody();
    // fener sarkacı
    hook.set(-.135, -.12, 1.31).applyMatrix4(diver.matrixWorld); if (!S.dropLamp) { bobV.y -= 5 * dt; bobV.multiplyScalar(exp(-dt * 1.6)); t1.copy(bob); bob.addScaledVector(bobV, dt); t2.subVectors(bob, hook).setLength(.3); bob.copy(hook).add(t2); if (dt > 0) bobV.subVectors(bob, t1).divideScalar(dt).clampLength(0, 12); lamp.position.copy(hook); lamp.quaternion.setFromUnitVectors(t3.set(0, -1, 0), t2.normalize()); }
    else { const fy = FLOORY(lamp.position.x, lamp.position.z) + .42; lamp.position.y = max(fy, lamp.position.y - dt * .9); lamp.quaternion.slerp(q1.identity(), 1 - exp(-dt * 2)); }
    t1.set(0, -.25, 0).applyQuaternion(lamp.quaternion).add(lamp.position); W.uLan.value.copy(t1); flame.position.copy(t1);
    const fl = 1 + .07 * sin(t * 11) + .05 * sin(t * 23.7) + .04 * sin(t * 37); const I = S.lanI * fl; const w = S.lanTone; W.uLanC.value.setRGB(6.4 * I, mix(3.5, 3.15, w) * I, mix(1.45, 1.15, w) * I); lamp.material.uniforms.uOn.value = I; flame.material.uniforms.uC.value.setRGB(I, .55 * I, .2 * I); flame.material.uniforms.uS.value = .55 + .45 * min(I, 1.6);
    // kuşak
    { const h = min(dt, .033); for (let r = 0; r < 2; r++) { const s = sash[r]; s[0].p.set(r ? .06 : -.06, .075, .3).applyMatrix4(diver.matrixWorld); for (let i = 1; i < NN; i++) { const n = s[i]; t1.subVectors(n.p, n.o).multiplyScalar(.93); n.o.copy(n.p); n.p.add(t1); const f = h * h * 9, k = i / NN; n.p.x += f * .55 * sin(t * 1.7 + i * .5 + r * 2 + n.p.y * .5) * k; n.p.z += f * .55 * cos(t * 1.4 + i * .43 + r) * k; n.p.y += f * (.16 + .25 * sin(t * 1.1 + i * .3 + r)); } for (let k = 0; k < 5; k++) for (let i = 1; i < NN; i++) { const a = s[i - 1].p, b = s[i].p; t1.subVectors(b, a); const l = t1.length() || 1e-4, d = (l - SEG) / l; if (i > 1) { a.addScaledVector(t1, d * .5); b.addScaledVector(t1, -d * .5); } else b.addScaledVector(t1, -d); }
        for (let i = 2; i < NN; i++) { const a = s[i - 2].p, b = s[i].p; t1.subVectors(b, a); const l = t1.length() || 1e-4, m = SEG * 1.86; if (l < m) { const d = (m - l) / l * .5; b.addScaledVector(t1, d); if (i > 2) a.addScaledVector(t1, -d * .5); } }
        for (let i = 0; i < NN; i++) { const a = s[max(0, i - 1)].p, b = s[min(NN - 1, i + 1)].p, p = s[i].p; t1.subVectors(b, a).normalize(); t2.set(sin(i * .22 + r + t * .6), .6 * cos(i * .3 + t * .4), cos(i * .25 + r * 2)).cross(t1).normalize(); t3.crossVectors(t1, t2); const wd = .052 * (1 + .25 * sin(i * .9)) * (i > NN - 3 ? (NN - i) / 3 : 1), k = (r * NN + i) * 6; for (const q of [0, 1]) { const g = q ? 1 : -1; sp[k + q * 3] = p.x + t2.x * wd * g; sp[k + q * 3 + 1] = p.y + t2.y * wd * g; sp[k + q * 3 + 2] = p.z + t2.z * wd * g; sn[k + q * 3] = t3.x; sn[k + q * 3 + 1] = t3.y; sn[k + q * 3 + 2] = t3.z; } } } sg.attributes.position.needsUpdate = sg.attributes.normal.needsUpdate = true; }
    // nefes
    S.breath = (S.breath || 0) + dt; if (S.breath > 5.2 && S.lanI > .2 && !S.noBreath) { S.breath = 0; t1.set(0, .02, 1.1).applyMatrix4(diver.matrixWorld); puff(t1, 9); ev.breath?.(); }
    for (let i = 0; i < NB; i++) if (bs[i] > 0) { bp[i * 3 + 1] += bv[i] * dt; bp[i * 3] += sin(t * 5 + i) * dt * .3; if (bp[i * 3 + 1] > cam.position.y + 14 || bp[i * 3 + 1] > -.1) bs[i] = 0; } bub.geometry.attributes.position.needsUpdate = bub.geometry.attributes.s.needsUpdate = true;
    // ışık dalgası
    if (W.uPI.value > .001) { W.uPR.value += dt * (16 + W.uPR.value * .35); W.uPI.value *= exp(-dt * .62); } S.scat = (S.scat || 0) * exp(-dt * .9); fish.material.uniforms.uScat.value = mix(fish.material.uniforms.uScat.value, S.scat, 1 - exp(-dt * 3));
    // kayıp fenerler
    let bd = 1e9, bl = null; lost.forEach((l, i) => { const d = l.p.distanceTo(S.pos); if (!l.on && d < 5.2 && S.auto === 0) { l.on = true; pulse(l.p, .75, [1, .6, .25]); ev.lamp?.(i); } l.lit = l.on ? min(1, l.lit + dt * .8) : 0; l.u.uLit.value = l.lit * (1 + .06 * sin(t * 9 + i)); starL[i] = l.lit; if (l.lit > 0) { const c = l.p.distanceTo(S.cine ? cam.position : S.pos); if (c < bd) { bd = c; bl = l; } } l.m.rotation.set(.1 * sin(t * .5 + i), i, .1 * cos(t * .43 + i)); }); starG.attributes.lit.needsUpdate = true;
    if (bl && bd < 60) { W.uL2.value.copy(bl.p); W.uL2.value.y -= .55; const k = bl.lit * ss(60, 45, bd); W.uL2C.value.setRGB(8.5 * k, 4.6 * k, 1.8 * k); } else W.uL2C.value.setRGB(0, 0, 0);
    // balina
    if (S.whaleT >= 0) { S.whaleT += dt; const u = S.whaleT; whale.visible = u < 70;
      if (S.whaleFix) { const wy = S.whaleY + 1.4 * u, a = S.whaleA + u * .12, [cx, cz] = CEN(wy); whale.position.set(cx + cos(a) * 17, wy, cz + sin(a) * 17); t1.set(-sin(a), .4, cos(a)); }
      else { const [cx, cz] = CEN(y); S.whaleA += wrap(S.yaw - S.whaleA) * (1 - exp(-dt * .5)) * ss(16, 10, u); t2.set(mix(S.pos.x, cx, .25), y, mix(S.pos.z, cz, .25)); S.whaleC.lerp(t2, 1 - exp(-dt * .9)); const ph = -2.5 + u * .235, a = S.whaleA + ph, R = 20 + 1.1 * max(0, ph - 1.2) ** 2 * 3, wy = S.whaleC.y - 17 + u * .75 + 3 * max(0, ph - 1.4) ** 2; t3.set(S.whaleC.x + sin(a) * R, wy, S.whaleC.z + cos(a) * R); t1.subVectors(t3, whale.position); if (u <= dt * 1.5 || t1.lengthSq() < 1e-8) t1.set(cos(a), .1, -sin(a)); t1.normalize(); whale.position.copy(t3); S.whaleD.lerp(t1, 1 - exp(-dt * 1.5)); t1.copy(S.whaleD); }
      t2.copy(whale.position).add(t1); whale.up.set(0, 1, 0); whale.lookAt(t2); }
    else if (y < -322 && y > -420 && S.auto === 0 && !S.whaleDone) { S.whaleDone = true; S.whaleT = 0; S.whaleFix = false; S.whaleA = S.yaw; S.whaleC.copy(S.pos); S.whaleD.set(cos(S.yaw - 2.5), .1, -sin(S.yaw - 2.5)); ev.whale?.(); }
    // kamera
    if (S.cine) S.cine(dt, t); else {
      const back = 3.5 + 1.6 * S.boost, lift = .75; const cp = S.pitch * .62; const sy = S.yaw + .42 - (S.yawV || 0) * .25; t1.set(-sin(sy) * cos(cp), -sin(cp), -cos(sy) * cos(cp)).multiplyScalar(back); t1.y += lift; t2.addVectors(S.pos, t1); const k = 1 - exp(-dt * 3.2); S.camP.lerp(t2, k); const [cx, cz] = CEN(S.camP.y), R = SAFE(S.camP.y) * .86 - 1, dx = S.camP.x - cx, dz = S.camP.z - cz, r = hypot(dx, dz); if (r > R) { S.camP.x = cx + dx * R / r; S.camP.z = cz + dz * R / r; } if (S.camP.y > -.7) S.camP.y = -.7;
      t1.set(sin(S.yaw) * cos(S.pitch * .7), sin(S.pitch * .7), cos(S.yaw) * cos(S.pitch * .7)).multiplyScalar(3.2).add(S.pos); S.camL.lerp(t1, 1 - exp(-dt * 5)); cam.position.copy(S.camP); cam.position.x += .10 * sin(t * .5); cam.position.y += .10 * sin(t * .63 + 1); cam.up.set(sin(-roll.v * .25) * cos(S.yaw), 1, -sin(-roll.v * .25) * sin(S.yaw)); cam.lookAt(S.camL);
      cam.fov += (62 + 9 * S.boost - cam.fov) * (1 - exp(-dt * 2)); 
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // bölge
    const Z = tab(ZONE, cam.position.y); W.uFogUp.value.setRGB(Z[0], Z[1], Z[2]); W.uFogDn.value.setRGB(Z[3], Z[4], Z[5]); W.uDens.value = Z[6] * (S.densMul || 1); W.uAmb.value.setRGB(Z[7], Z[8], Z[9]);
    const cy = cam.position.y; W.dome.position.copy(cam.position); walls.forEach(m => { m.visible = m.userData.y[1] < cy + 100 && m.userData.y[0] > cy - 125; }); surf.visible = boat.visible = cy > -130; rays.visible = cy > -110; fish.visible = cy > -175 && cy < 1; jelly.visible = dev.visible = cy < -20 && cy > -300; ruin.visible = cy < -150 && cy > -350; W.sponge.visible = cy > -420; floorM.visible = cy < -430; lost.forEach(l => { l.m.visible = l.chain.visible = abs(l.p.y - cy) < 110; });
    boat.rotation.z = .05 * sin(t * .8); boat.position.y = -.05 + .12 * sin(t * .7);
  }
  return { scene, cam, W, S, update, pulse, reset, resetRope, puff, lost, whale, finger, floorM, lamp, diver, body, sashM, flame, bub, snow, stars, FLOORY, CEN, roll, setPx: h => { snow.material.uniforms.uPx.value = h; } };
}
