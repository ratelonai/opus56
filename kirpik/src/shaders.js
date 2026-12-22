/* ------------------------------------------------------------------ GLSL ------------------------------------------------------------------ */
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

/* Kâğıdın duruşu: 0 yerde yığın, 1 yerinde (gölge verir), 2 havada savrulan */
const GLSL_POSE = `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aP;
uniform vec3 uHome[4]; uniform int uFrom, uTo; uniform float uS, uTime, uHold, uMorph;
const float F0=${F0.toFixed(3)}, F1=${F1.toFixed(3)};
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
vec3 h3(float n){ return vec3(h1(n),h1(n+17.3),h1(n+41.9)); }
float ss(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
vec2 cornerOf(int i){ return i==0?aA.xy: i==1?aA.zw: i==2?aB.xy: aB.zw; }
void homePose(int id, out vec3 p, out vec3 q, out vec3 n, out float f){
  int c=int(aP.x+.5); vec3 L=uHome[c], P=uHome[(c+1)%3], Q=uHome[(c+2)%3];
  vec3 w=vec3((aA.xy+aA.zw+aB.xy+aB.zw)*.25,0.);
  float r=aP.w, k=h1(r*91.);
  float fs=mix(aP.z,aP.y,ss(uMorph*1.6-k*.6));
  float drift=.5+.5*sin(uTime*(.16+.22*h1(r*37.))+r*40.);
  f=mix(mix(F0,F1,drift),fs,ss(uHold*1.6-k*.6));
  p=L+(w-L)*f;                                   // ışın üzerinde
  n=cross(P-p,Q-p);                              // öteki iki lambayı içeren düzlem
  vec3 d=vec3(cornerOf(id),0.)-L;
  q=L+d*(dot(p-L,n)/dot(d,n)); n=normalize(n);
}
void basis(vec3 n, out vec3 a, out vec3 b){ a=normalize(cross(n, abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))); b=cross(n,a); }
void loosePose(int kind, float r, out vec3 p, out vec3 n){
  vec3 h=h3(r*53.7), g=h3(r*19.1+5.);
  if(kind==0){
    float rad=1.25*pow(h.x,.62)*(.6+.5*h.y), a=g.x*6.2832; float top=.62*exp(-rad*rad*3.2);
    p=vec3(-1.75+rad*cos(a),.006+top*(.25+.75*g.y),2.15+rad*.8*sin(a));
    n=normalize(vec3(cos(a)*rad*top*2.+(g.z-.5)*.9,1.,sin(a)*rad*top*2.+(h.z-.5)*.9));
  } else {
    float a=g.x*6.2832+uTime*(1.1+1.5*h.x), rad=.35+1.75*sqrt(h.y);
    p=vec3(-1.7+rad*cos(a),.55+3.5*h.z+.25*sin(uTime*1.7+g.y*6.3),2.05+rad*.8*sin(a));
    float t=uTime*(2.+3.*g.y)+g.z*6.3; n=normalize(vec3(cos(t),sin(t*.83+h.x*6.),sin(t)));
  }
}
void pose(out vec3 q, out vec3 n, out float f){
  int v=gl_VertexID; int id=v==0?0:(v==1?1:(v==2?3:2));
  vec3 hp,hq,hn; homePose(id,hp,hq,hn,f);
  if(uTo==1 && uS>=1.){ q=hq; n=hn; return; }
  float r=aP.w; vec3 pa,na,pb,nb;
  if(uFrom==1){pa=hp;na=hn;} else loosePose(uFrom,r,pa,na);
  if(uTo==1){pb=hp;nb=hn;} else loosePose(uTo,r,pb,nb);
  float d=h1(r*77.), e=ss(uS*1.55-d*.55), m=e*(1.-e)*4.;
  if(dot(na,nb)<0.) nb=-nb;
  float t=uTime*(1.5+3.*d)+r*30.;
  vec3 wob=vec3(sin(t+r*9.),.6+.5*sin(t*.7),cos(t*1.1));
  vec3 p=mix(pa,pb,e)+wob*m*.32;
  n=normalize(mix(na,nb,e)+vec3(sin(t*1.3),cos(t),sin(t*.9+2.))*m*.9);
  if(uFrom==1 && uTo!=1 && dot(na,hn)<0.) hn=-hn;
  vec3 a,b,ha,hb; basis(hn,ha,hb); basis(n,a,b); vec3 o=hq-hp; q=p+a*dot(o,ha)+b*dot(o,hb);
  q.y=max(q.y,.004);
}`;

const VS_SHADOW = GLSL_HEAD + GLSL_POSE + `
uniform vec3 uLamp; uniform vec4 uRegion; uniform int uPlane;
void main(){ vec3 q,n; float f; pose(q,n,f);
  if(uPlane==0){ float w=uLamp.z-q.z; vec2 p=uLamp.xy*w+(q.xy-uLamp.xy)*uLamp.z; gl_Position=vec4((p-uRegion.xy*w)/uRegion.zw,0.,w); }
  else { float w=uLamp.y-q.y; vec2 p=uLamp.xz*w+(q.xz-uLamp.xz)*uLamp.y; gl_Position=vec4((p-uRegion.xy*w)/uRegion.zw,0.,w); }
}`;
const FS_SHADOW = GLSL_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`;

/* Işık, duvar ve zemin için ortak parça */
const GLSL_LIGHT = `
uniform vec3 uLampP[4], uLampC[4]; uniform vec4 uLampI; uniform vec4 uWallR, uFloorR; uniform vec3 uAim; uniform float uWork, uTime;
uniform sampler2D uWallMap, uFloorMap;
vec4 inside(vec2 uv, vec4 t){ vec2 e=smoothstep(vec2(0.),vec2(.02),uv)*smoothstep(vec2(0.),vec2(.02),1.-uv); return mix(vec4(1.),t,e.x*e.y); }
vec2 wallUV(vec2 w){ return (w-uWallR.xy)/uWallR.zw*.5+.5; }
float cone(int i, vec3 dir){ vec3 ax=normalize(uAim-uLampP[i]); return smoothstep(.815,.925,dot(ax,dir)); }
float even(int i, vec3 x, float nl){ vec3 d=x-uLampP[i]; float r2=dot(d,d); vec3 h=uAim-uLampP[i]; float R2=dot(h,h); float ref=max(abs(h.z)/sqrt(R2),.2)/R2; return clamp(pow(max(nl,0.)/r2/ref,.38),0.,2.2); }
vec3 wallLight(vec2 w, vec4 T){ vec3 e=vec3(0.); for(int i=0;i<4;i++){ if(uLampI[i]<=0.) continue; vec3 d=normalize(vec3(w,0.)-uLampP[i]); e+=uLampC[i]*uLampI[i]*T[i]*cone(i,d)*even(i,vec3(w,0.),-d.z); } return e; }
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
`;
const VS_FULL = GLSL_HEAD + `out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;

const FS_ROOM = GLSL_HEAD + GLSL_LIGHT + `
in vec2 vUv; out vec4 o; uniform vec3 uCam,uR,uU,uF; uniform vec2 uTan;
vec3 wallColor(vec2 w, vec4 T, float detail){
  float n=vnoise(w*3.1)*.5+vnoise(w*13.)*.3+vnoise(w*61.)*.2;
  vec3 alb=vec3(.80,.79,.77)*(1.-detail*.07*(1.-n));
  vec3 bounce=wallLight(vec2(1.,2.),textureLod(uWallMap,vec2(.5),11.))*.012;
  float base=smoothstep(.0,.5,w.y)*.35+.65;
  vec3 c=alb*(wallLight(w,T)+bounce+vec3(.0065,.007,.009)+uWork*vec3(1.,.72,.45)*.06*exp(-dot(w-vec2(-1.9,.3),w-vec2(-1.9,.3))*.30));
  if(w.y<.12) c*=mix(.5,1.,smoothstep(.0,.12,w.y))*(w.y<.105&&w.y>.095?.55:.92);
  return c*base;
}
void main(){
  vec2 s=(vUv*2.-1.)*uTan; vec3 d=normalize(uF+uR*s.x+uU*s.y);
  float tw=d.z<0.?-uCam.z/d.z:1e9, tf=d.y<0.?-uCam.y/d.y:1e9; vec3 c=vec3(.0012,.0013,.0018);
  if(tw<tf && tw<60.){ vec2 w=(uCam+d*tw).xy; vec2 uv=wallUV(w); vec4 T=inside(uv,texture(uWallMap,uv)); c=wallColor(w,T,1.); c*=smoothstep(26.,9.,length(w-vec2(1.,2.))); }
  else if(tf<60.){
    vec3 x=uCam+d*tf; vec2 uv=(x.xz-uFloorR.xy)/uFloorR.zw*.5+.5; vec4 T=inside(uv,texture(uFloorMap,uv));
    vec2 b=vec2(x.x/.19,x.z/2.4+hash2(vec2(floor(x.x/.19),3.))*7.); float pl=hash2(floor(b)); float gr=vnoise(vec2(x.x*70.,x.z*3.+pl*40.));
    float seam=smoothstep(.0,.035,abs(fract(b.x)-.5)*-1.+.5)*smoothstep(0.,.004,.5-abs(fract(b.y)-.5));
    vec3 alb=mix(vec3(.050,.036,.026),vec3(.092,.066,.046),pl*.6+gr*.4)*mix(.35,1.,seam);
    vec3 e=vec3(.004); for(int i=0;i<4;i++){ if(uLampI[i]<=0.) continue; vec3 l=uLampP[i]-x; vec3 ld=normalize(l); e+=uLampC[i]*uLampI[i]*T[i]*cone(i,-ld)*even(i,x,ld.y)*.8; }
    vec2 hp=x.xz-vec2(-1.75,2.15); e+=uWork*vec3(1.,.72,.45)*1.5*exp(-dot(hp,hp)*.34);
    // duvardan gelen dağınık renk
    vec3 near=wallLight(vec2(clamp(x.x,-1.,3.),1.6),inside(wallUV(vec2(x.x,1.6)),textureLod(uWallMap,wallUV(vec2(x.x,1.6)),7.5)));
    e+=near*.22*exp(-x.z*.45);
    c=alb*e;
    vec3 r=reflect(d,vec3(0,1,0)); r=normalize(r+vec3((gr-.5)*.012,0.,(pl-.5)*.012)); float fr=.035+.62*pow(1.-max(-d.y,0.),5.);
    if(r.z<0.){ float t=-x.z/r.z; vec2 w=(x+r*t).xy; vec2 u2=wallUV(w); float lod=clamp(log2(1.+t*22.)+.6,1.,8.); c+=wallColor(w,inside(u2,textureLod(uWallMap,u2,lod)),0.)*fr*mix(.6,1.,seam)*smoothstep(26.,9.,length(w-vec2(1.,2.))); }
    for(int i=0;i<4;i++){ vec3 l=normalize(uLampP[i]-x); float a=1.-dot(l,r); c+=uLampC[i]*uLampI[i]*fr*(6.*exp(-a*5000.)+.5*exp(-a*500.)); }
    c*=smoothstep(24.,8.,length(x.xz-vec2(0.,2.)))*mix(.55,1.,smoothstep(0.,.35,x.z));
  }
  o=vec4(c,1.);
}`;

const VS_PAPER = GLSL_HEAD + GLSL_POSE + `
uniform mat4 uVP; out vec3 vX; out vec3 vN; flat out vec2 vQ; out vec2 vE;
void main(){ vec3 q,n; float f; pose(q,n,f); vX=q; vN=n; vQ=vec2(aP.w,f); vE=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=uVP*vec4(q,1.); }`;
const FS_PAPER = GLSL_HEAD + GLSL_LIGHT + `
in vec3 vX; in vec3 vN; flat in vec2 vQ; in vec2 vE; out vec4 o; uniform vec3 uCam;
void main(){
  vec3 n=normalize(vN), v=normalize(uCam-vX); if(dot(n,v)<0.) n=-n;
  float s=fract(vQ.x*917.3), fib=vnoise(vE*vec2(9.,26.)+s*90.); vec3 alb=vec3(.040,.039,.042)*(.6+.8*s)*(.8+.4*fib);
  n=normalize(n+(vec3(fract(s*7.1),fract(s*13.7),fract(s*29.3))-.5)*.10+(fib-.5)*.10);
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++){ if(uLampI[i]<=0.) continue; vec3 l=uLampP[i]-vX; float r2=dot(l,l); l/=sqrt(r2); float k=cone(i,-l)*uLampI[i]*min(62./r2,12.);
    float g=clamp((uLampP[i].z-vX.z)/uLampP[i].z,.05,1.); vec2 w=uLampP[i].xy+(vX.xy-uLampP[i].xy)/g; vec2 uv=wallUV(w);
    float T=mix(1.,inside(uv,textureLod(uWallMap,uv,3.5))[i],smoothstep(F0L,F1L,g)*.75);
    float nl=max(dot(n,l),0.); vec3 h=normalize(l+v); float sp=pow(max(dot(n,h),0.),22.)*.34*step(.0,dot(n,l));
    c+=uLampC[i]*k*T*(alb*nl+sp*nl); }
  vec3 wc=wallLight(vec2(1.,2.),textureLod(uWallMap,vec2(.5),11.)); c+=alb*wc*(.35+.65*max(-n.z,0.))*.5;
  vec2 hp=vX.xz-vec2(-1.75,2.15); vec3 wl=normalize(vec3(-.6,3.6,3.4)-vX); c+=uWork*vec3(1.,.72,.45)*exp(-dot(hp,hp)*.34)*smoothstep(-.25,.5,vX.y)*(alb*1.1*max(dot(n,wl),0.)+.075*pow(max(dot(n,normalize(wl+v)),0.),16.));
  o=vec4(c+vec3(.0004),1.);
}`.replace('F0L', F0.toFixed(2)).replace('F1L', F1.toFixed(2));

/* Spot gövdesi, cam, kablo */
const VS_CAN = GLSL_HEAD + `
layout(location=0) in vec3 aX; layout(location=1) in vec3 aN; layout(location=2) in float aM;
uniform mat4 uVP; uniform vec3 uPos, uAx; out vec3 vX,vN; flat out float vM; out float vR;
void main(){ vec3 z=normalize(uAx), x=normalize(cross(vec3(0,1,0),z)), y=cross(z,x); vec3 p,n;
  if(aM>1.5){ p=uPos-z*.17+aX; n=aN; } else { p=uPos+x*aX.x+y*aX.y+z*aX.z; n=x*aN.x+y*aN.y+z*aN.z; }
  vX=p; vN=n; vM=aM; vR=length(aX.xy); gl_Position=uVP*vec4(p,1.); }`;
const FS_CAN = GLSL_HEAD + `
in vec3 vX,vN; flat in float vM; in float vR; out vec4 o; uniform vec3 uCam,uCol,uWallC,uTint; uniform float uOn,uHot,uGhost;
void main(){ vec3 n=normalize(vN), v=normalize(uCam-vX);
  if(uGhost>0.){ float f=pow(1.-abs(dot(n,v)),2.); o=vec4(uTint*(.10+f*.9)*uGhost,1.); return; }
  if(vM>.5&&vM<1.5){ float r=vR/.105; vec3 off=uTint*.05*(.4+.6*(1.-r)); o=vec4(mix(off,uCol*(7.*exp(-r*r*2.2)+2.),uOn)+uTint*uHot*.35,1.); return; }
  if(dot(n,v)<0.) n=-n; float rim=pow(1.-max(dot(n,v),0.),3.);
  vec3 c=vec3(.028,.028,.031)*(uWallC*(.25+max(dot(n,normalize(vec3(.8,.0,-.6))),0.))+.06+max(dot(n,normalize(vec3(.4,.9,.5))),0.)*.10);
  c+=rim*(uWallC*.10+.004)+uTint*uHot*(.05+rim*.5); if(vM<.5) c+=uCol*uOn*.02; o=vec4(c,1.); }`;

const FS_FOG = GLSL_HEAD + GLSL_LIGHT + `
in vec2 vUv; out vec4 o; uniform vec3 uCam,uR,uU,uF; uniform vec2 uTan; uniform float uSettled;
void main(){
  vec2 s=(vUv*2.-1.)*uTan; vec3 d=normalize(uF+uR*s.x+uU*s.y);
  float t1=min(min(d.z<0.?-uCam.z/d.z:1e9,d.y<0.?-uCam.y/d.y:1e9),22.); const int N=26; vec3 c=vec3(0.);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float dt=t1/float(N);
  for(int k=0;k<N;k++){ vec3 x=uCam+d*(float(k)+j)*dt; float dens=.75+.5*vnoise(x.xy*1.3+vec2(uTime*.05,x.z*1.1-uTime*.03));
    for(int i=0;i<4;i++){ if(uLampI[i]<=0.) continue; vec3 l=x-uLampP[i]; float r2=dot(l,l); l/=sqrt(r2); float cn=cone(i,l); if(cn<=0.) continue;
      float g=clamp((uLampP[i].z-x.z)/uLampP[i].z,.02,1.); vec2 uv=wallUV(uLampP[i].xy+(x.xy-uLampP[i].xy)/g);
      float T=mix(1.,inside(uv,textureLod(uWallMap,uv,3.6))[i],smoothstep(.46,.60,g)*uSettled);
      c+=uLampC[i]*uLampI[i]*cn*T*dens*min(20./(r2*(1.+r2*.035)),14.)*dt; } }
  o=vec4(c*.0056,1.);
}`;

const FS_DOWN = GLSL_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
vec3 t(vec2 k){ vec3 c=texture(uT,vUv+k*uPx).rgb; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.2,l); c=min(c,vec3(9.)); } return c; }
void main(){ o=vec4((t(vec2(0))*4.+t(vec2(1,1))+t(vec2(-1,1))+t(vec2(1,-1))+t(vec2(-1,-1))+2.*(t(vec2(1.5,0))+t(vec2(-1.5,0))+t(vec2(0,1.5))+t(vec2(0,-1.5))))/16.,1.); }`;
const FS_UP = GLSL_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uT,vUv+vec2(x,y)*uPx*1.4).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.,1.); }`;
const FS_FINAL = GLSL_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT,uB,uV; uniform vec2 uVPx; uniform float uTime,uFade,uAspect;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tone(vec3 x){ const float a=.62; return mix(x, a+(1.-a)*(1.-exp(-(x-a)/(1.-a))), step(a,x)); }
void main(){
  vec3 fog=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) fog+=texture(uV,vUv+vec2(x,y)*uVPx*1.5).rgb; fog/=9.;
  vec3 c=texture(uT,vUv).rgb+fog+texture(uB,vUv).rgb*.10; c*=1.14;
  vec2 q=(vUv-.5)*vec2(min(uAspect,1.9)/1.78,1.); c*=1.-.42*smoothstep(.25,.85,length(q)); c*=uFade;
  c=tone(max(c,0.)); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016; o=vec4(c,1.); }`;
