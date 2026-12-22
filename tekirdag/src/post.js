import * as THREE from 'three';
export function buildPost(r) {
  const HF = THREE.HalfFloatType, opt = { type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: HF, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const N = 6, dn = Array.from({ length: N }, () => new THREE.WebGLRenderTarget(4, 4, opt)), up = Array.from({ length: N - 1 }, () => new THREE.WebGLRenderTarget(4, 4, opt));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); q.frustumCulled = false; sc.add(q);
  const V = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', M = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'precision highp float;varying vec2 v;' + fs, depthTest: false, depthWrite: false });
  const D = M('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(24.))*4.;c+=min(texture2D(t,v+p*vec2(1,1)).rgb,vec3(24.))+min(texture2D(t,v+p*vec2(-1,1)).rgb,vec3(24.))+min(texture2D(t,v+p*vec2(1,-1)).rgb,vec3(24.))+min(texture2D(t,v+p*vec2(-1,-1)).rgb,vec3(24.));gl_FragColor=vec4(c/8.,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
  const Up = M('uniform sampler2D t,s;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,v+p*vec2(1,0)).rgb+texture2D(t,v-p*vec2(1,0)).rgb+texture2D(t,v+p*vec2(0,1)).rgb+texture2D(t,v-p*vec2(0,1)).rgb;c=c*2.+texture2D(t,v+p*vec2(.7)).rgb+texture2D(t,v-p*vec2(.7)).rgb+texture2D(t,v+p*vec2(.7,-.7)).rgb+texture2D(t,v-p*vec2(.7,-.7)).rgb;gl_FragColor=vec4(mix(texture2D(s,v).rgb,c/12.,k),1.);}', { t: { value: null }, s: { value: null }, p: { value: new THREE.Vector2() }, k: { value: .62 } });
  const F = M(`uniform sampler2D t,b,h1,h2;uniform float uT,uLid,uFade,uBloom,uExp,uTilt,uFoc,uRad,uAsp;uniform vec2 uCen;uniform vec3 uTint;
  float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 u=v; vec3 s=texture2D(t,u).rgb;
   float a=smoothstep(.24,.62,abs(u.y-uFoc))*uTilt; float rd=length((u-uCen)*vec2(uAsp,1.)); a=max(a,smoothstep(.36,.85,rd)*uRad);
   vec2 e=vec2(.0016,.0016*uAsp);vec3 l1=(texture2D(h1,u+e).rgb+texture2D(h1,u-e).rgb+texture2D(h1,u+e*vec2(1,-1)).rgb+texture2D(h1,u-e*vec2(1,-1)).rgb)*.25;e*=2.;vec3 l2=(texture2D(h2,u+e).rgb+texture2D(h2,u-e).rgb+texture2D(h2,u+e*vec2(1,-1)).rgb+texture2D(h2,u-e*vec2(1,-1)).rgb)*.25; vec3 c=a<.5?mix(s,l1,smoothstep(0.,.5,a)):mix(l1,l2,smoothstep(.5,1.,a));
   vec3 bl=texture2D(b,u).rgb; c=mix(c,bl,uBloom)+max(bl-.55,0.)*uBloom*1.1; c*=uExp*uTint;
   float vg=1.-dot((v-.5)*vec2(1.05,1.15),(v-.5)*vec2(1.05,1.15))*.95; c*=vg;
   vec3 hc=aces(c);float lm=dot(c,vec3(.3,.59,.11));vec3 lc2=c/(lm+1e-4)*aces(vec3(lm)).g;c=mix(hc,clamp(lc2,0.,1.),.35); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,.97); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22);
   if(uLid>0.){float x=(v.x-.5)*2.;float k=uLid*1.12;float top=1.+.32*(1.-x*x)*(1.-uLid)-k*.62+.08*x*x*uLid; float bot=-.32*(1.-x*x)*(1.-uLid)+k*.45-.05*x*x*uLid; float m=smoothstep(top+.07*(1.-uLid*.6),top-.05,v.y)*smoothstep(bot-.05*(1.-uLid*.6),bot+.04,v.y); m*=1.-smoothstep(.93,1.,uLid); vec3 lc=vec3(.075,.022,.02)*(1.-uLid*.8)*(.6+.8*hh(floor(v*vec2(3.,3.)))*0.+.4); c=mix(lc*(1.-uLid),c,m);}
   c*=uFade; c+=(hh(gl_FragCoord.xy+fract(uT)*61.)-.5)*.028*(.3+uFade*.7); gl_FragColor=vec4(c,1.);}`,
    { t: { value: main.texture }, b: { value: up[1].texture }, h1: { value: dn[1].texture }, h2: { value: dn[2].texture }, uT: { value: 0 }, uLid: { value: 0 }, uFade: { value: 0 }, uBloom: { value: .1 }, uExp: { value: 1 }, uTilt: { value: 1 }, uFoc: { value: .5 }, uRad: { value: 0 }, uAsp: { value: 1.6 }, uCen: { value: new THREE.Vector2(.5, .5) }, uTint: { value: new THREE.Vector3(1, 1, 1) } });
  const all = new THREE.Scene(); for (const m of [D, Up, F]) { const o = new THREE.Mesh(q.geometry, m); o.frustumCulled = false; all.add(o); }
  const go = (m, rt) => { q.material = m; r.setRenderTarget(rt); r.render(sc, cam); };
  let samples = 4;
  return {
    main, all, u: F.uniforms,
    size(w, h) { main.setSize(w, h); for (let i = 0; i < N; i++) { const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1)); dn[i].setSize(a, b); if (i < N - 1) up[i].setSize(a, b); } F.uniforms.uAsp.value = w / h; },
    samples(n) { if (n !== samples) { samples = n; main.samples = n; main.dispose(); } },
    render() {
      let src = main; for (const t of dn) { D.uniforms.t.value = src.texture; D.uniforms.p.value.set(1 / src.width, 1 / src.height); go(D, t); src = t; }
      for (let i = N - 2; i >= 1; i--) { const lo = i === N - 2 ? dn[N - 1] : up[i + 1]; Up.uniforms.t.value = lo.texture; Up.uniforms.s.value = dn[i].texture; Up.uniforms.p.value.set(1 / lo.width, 1 / lo.height); Up.uniforms.k.value = i === 1 ? .6 : .7; go(Up, up[i]); }
      go(F, null);
    }
  };
}
