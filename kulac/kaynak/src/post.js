import * as THREE from 'three';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad);
  const M = (fs, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false });
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const down = M(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float first;
    vec3 s(vec2 o){vec3 c=texture2D(t,u+o*px).rgb;if(!(c.r+c.g+c.b<200.))c=vec3(0.);c=min(c,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.12,1.1,l);}return c;}
    void main(){vec3 c=s(vec2(0.))*.25;c+=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125;c+=(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = M(`varying vec2 u;uniform sampler2D t,b;uniform vec2 px;uniform float k;
    void main(){vec3 c=texture2D(t,u).rgb*.25;c+=(texture2D(t,u+px*vec2(-1.,0.)).rgb+texture2D(t,u+px*vec2(1.,0.)).rgb+texture2D(t,u+px*vec2(0.,1.)).rgb+texture2D(t,u+px*vec2(0.,-1.)).rgb)*.125;c+=(texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px*vec2(1.,1.)).rgb)*.0625;
    gl_FragColor=vec4(texture2D(b,u).rgb+c*k,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .9 } });
  const comp = M(`varying vec2 u;uniform sampler2D t,b,r;uniform vec2 sun,res;uniform float shaft,time,fade,flash,vig,expo,ab,wob,blend,bloom;uniform vec3 fcol;uniform sampler2D t2;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 q=u-.5;float r2=dot(q,q);vec2 w=vec2(sin(u.y*9.+time*1.3),cos(u.x*8.+time*1.1))*.0016*wob;vec2 p=u+w;
      vec2 ca=q*r2*ab;vec3 c=vec3(texture2D(t,p-ca).r,texture2D(t,p).g,texture2D(t,p+ca).b);
      vec3 bl=texture2D(b,p).rgb;c+=bl*bloom;
      if(shaft>.001){vec2 d=(sun-u)/18.;vec2 s=u+d*h(u*res+time);vec3 a=vec3(0.);float k=1.;for(int i=0;i<18;i++){vec2 e=(s-sun)*vec2(res.x/res.y,1.);a+=texture2D(r,s).rgb*k*exp(-dot(e,e)*60.);s+=d;k*=.95;}vec2 e0=(u-sun)*vec2(res.x/res.y,1.);c+=a*shaft/18.*exp(-dot(e0,e0)*9.);}
      c*=expo*(1.-vig*smoothstep(.12,.62,r2));c=mix(c,fcol,flash);c=aces(c);
      float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,1.12);c=pow(max(c,0.),vec3(1./2.2));
      c+=(h(u*res+fract(time)*61.)-.5)*.013;gl_FragColor=vec4(c*fade,1.);}`,
    { t: { value: null }, b: { value: null }, r: { value: null }, t2: { value: null }, sun: { value: new THREE.Vector2(.5, .5) }, res: { value: new THREE.Vector2() }, shaft: { value: 0 }, time: { value: 0 }, fade: { value: 1 }, flash: { value: 0 }, fcol: { value: new THREE.Color(1, 1, 1) }, vig: { value: .75 }, expo: { value: 1 }, ab: { value: .02 }, wob: { value: 0 }, blend: { value: 0 }, bloom: { value: .16 } });
  let main, D = [], U = [], W = 0, H = 0; const N = 5;
  const pass = (m, tg) => { quad.material = m; renderer.setRenderTarget(tg); renderer.render(sc, cam); };
  return {
    u: comp.uniforms, get main() { return main; },
    size(w, h, samples) {
      if (main) { main.dispose(); D.forEach(x => x.dispose()); U.forEach(x => x.dispose()); }
      W = w | 0; H = h | 0; D = []; U = []; main = rt(W, H, { depthBuffer: true, samples });
      let a = W, b = H; for (let i = 0; i < N; i++) { a /= 2; b /= 2; D.push(rt(a, b)); if (i < N - 1) U.push(rt(a, b)); }
      comp.uniforms.res.value.set(W, H);
    },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
      let src = main; for (let i = 0; i < N; i++) { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; pass(down, D[i]); src = D[i]; }
      for (let i = N - 2; i >= 0; i--) { up.uniforms.t.value = src.texture; up.uniforms.b.value = D[i].texture; up.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(up, U[i]); src = U[i]; }
      comp.uniforms.t.value = main.texture; comp.uniforms.b.value = U[0].texture; comp.uniforms.r.value = D[1].texture; pass(comp, null);
    }
  };
}
