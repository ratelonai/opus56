import * as THREE from 'three';
const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false });
    this.down = M({ t: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 0 } }, `uniform sampler2D t; uniform vec2 p; uniform float k; varying vec2 vU; void main(){ vec3 c=texture2D(t,vU).rgb*.5; c+=(texture2D(t,vU+p).rgb+texture2D(t,vU-p).rgb+texture2D(t,vU+vec2(p.x,-p.y)).rgb+texture2D(t,vU+vec2(-p.x,p.y)).rgb)*.125; if(k>.5){ if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); c=clamp(c,0.,12.); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.5,l); } gl_FragColor=vec4(c,1.); }`);
    this.up = M({ t: { value: null }, p: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 p; varying vec2 vU; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vU+vec2(-p.x*2.,0.)).rgb+texture2D(t,vU+vec2(p.x*2.,0.)).rgb+texture2D(t,vU+vec2(0.,p.y*2.)).rgb+texture2D(t,vU+vec2(0.,-p.y*2.)).rgb; c+=2.*(texture2D(t,vU+p).rgb+texture2D(t,vU-p).rgb+texture2D(t,vU+vec2(p.x,-p.y)).rgb+texture2D(t,vU+vec2(-p.x,p.y)).rgb); gl_FragColor=vec4(c/12.,1.); }`);
    this.up.blending = THREE.CustomBlending; this.up.blendSrc = THREE.OneFactor; this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.u = { t: { value: null }, b: { value: null }, uT: { value: 0 }, uSpd: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uRew: { value: 0 }, uFl: { value: 0 }, uFlC: { value: new THREE.Color(1, 1, 1) }, uDark: { value: 0 }, uBl: { value: 0.85 }, uExp: { value: 1 }, uAsp: { value: 1.7 } };
    this.fin = M(this.u, `uniform sampler2D t,b; uniform float uT,uSpd,uRew,uFl,uDark,uBl,uExp,uAsp; uniform vec2 uC; uniform vec3 uFlC; varying vec2 vU;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float ig(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      vec3 tm(vec3 x){ x*=uExp; return clamp((x*(2.45*x+.03))/(x*(2.36*x+.62)+.12),0.,1.); }
      void main(){ vec2 u=vU; 
        if(uRew>0.){ float l=floor(u.y*90.); u.x+=(h(vec2(l,floor(uT*24.)))-.5)*.05*uRew*step(.6,h(vec2(l*.3,floor(uT*18.)))); }
        vec2 d=u-uC; float r=length(d*vec2(uAsp,1.)); float k=uSpd*smoothstep(.25,1.1,r)*.034+uRew*.03; vec3 c=vec3(0.); float j=ig(gl_FragCoord.xy)*.166;
        for(int i=0;i<6;i++){ float s=(float(i)/6.+j); vec2 q=u-d*k*s; c+=vec3(texture2D(t,q-d*k*.18).r,texture2D(t,q).g,texture2D(t,q+d*k*.18).b); } c/=6.;
        c+=texture2D(b,u).rgb*uBl*.2;
        float v=length((vU-.5)*vec2(1.05,1.2)); c*=1.-smoothstep(.38,1.05,v)*.62;
        c=mix(c,uFlC,uFl); c*=1.-uDark; c=tm(c);
        float g=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(g*.75,g*.96,g*1.05),uRew*.85);
        c=pow(c,vec3(1./2.2)); c+=(h(gl_FragCoord.xy+floor(fract(uT)*60.)*17.)-.5)*.028; gl_FragColor=vec4(c,1.); }`);
  }
  size(w, h, samples) {
    for (const x of [this.main, ...(this.mips || [])]) x && x.dispose(); this.w = w; this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); this.mips = []; let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); } this.u.uAsp.value = w / h;
  }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let s = this.main;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = s.texture; this.down.uniforms.p.value.set(1 / s.width, 1 / s.height); this.down.uniforms.k.value = i ? 0 : 1; this.pass(this.down, m); s = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i]; this.up.uniforms.t.value = a.texture; this.up.uniforms.p.value.set(0.5 / a.width, 0.5 / a.height); r.autoClear = false; this.pass(this.up, this.mips[i - 1]); }
    this.u.t.value = this.main.texture; this.u.b.value = this.mips[0].texture; this.pass(this.fin, null); r.autoClear = true;
  }
}
