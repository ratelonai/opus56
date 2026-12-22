// Ortak zemin: dünyayı kara deliğe doğru büken köşe gölgelendiricisi, malzemeler, geometri kurucu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const W = {
  uHole: { value: new THREE.Vector3(0, -100, 0) },
  uK: { value: 0 },
  uSwirl: { value: 0.6 },
  uAxis: { value: new THREE.Vector3(0, 1, 0) },
  uAO: { value: 1 },
  uTime: { value: 0 },
};

export const WARP = /* glsl */`
uniform vec3 uHole; uniform float uK; uniform float uSwirl; uniform vec3 uAxis;
vec3 warpW(vec3 p){
  vec3 d = p - uHole; float l = length(d);
  if (uK < 1e-4) return p;
  float q = uK / max(l, 1e-4);
  float f = sqrt(max(1.0 - q*q, 0.0));
  float a = uSwirl * min(q*q, 4.0) * smoothstep(0.12, 0.6, q);
  float c = cos(a), s = sin(a);
  vec3 r = d*c + cross(uAxis, d)*s + uAxis*dot(uAxis, d)*(1.0-c);
  return uHole + r*f;
}`;

const C = THREE.ShaderChunk;
C.project_vertex = C.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `
#ifdef WARP
  mvPosition = modelMatrix * mvPosition;
  #ifdef WREST
  vRest = mvPosition.xyz;
  #endif
  mvPosition.xyz = warpW(mvPosition.xyz);
  mvPosition = viewMatrix * mvPosition;
#else
  mvPosition = modelViewMatrix * mvPosition;
#endif`);
C.worldpos_vertex = C.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', `
  worldPosition = modelMatrix * worldPosition;
  #ifdef WARP
  worldPosition.xyz = warpW(worldPosition.xyz);
  #endif`);
C.clipping_planes_pars_vertex += `
#ifdef WARP
${WARP}
#endif
#ifdef WREST
attribute vec3 aMat; varying vec3 vMat; varying vec3 vRest;
#endif
#ifdef INSTUV
attribute vec4 iUv;
#endif
`;
C.uv_vertex += `
#ifdef INSTUV
  vMapUv = iUv.xy + vMapUv * iUv.zw;
#endif
#ifdef WREST
  vMat = aMat;
#endif
`;

export const ODA = { x: 3.4, z0: -2.4, z1: 2.2, h: 2.9 };

export function makeMat({ map = null, instUv = false, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, metalness: 0, side, transparent, opacity });
  m.defines.WARP = 1; m.defines.WREST = 1;
  if (instUv) m.defines.INSTUV = 1;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, W);
    s.fragmentShader = s.fragmentShader
      .replace('varying vec3 vViewPosition;', 'varying vec3 vViewPosition; varying vec3 vMat; varying vec3 vRest; uniform float uAO;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vMat.z;')
      .replace('#include <aomap_fragment>', `
        {
          vec3 wn = abs(inverseTransformDirection(normal, viewMatrix));
          vec3 r = vRest;
          float in_ = step(-${ODA.x + .01}, r.x) * step(r.x, ${ODA.x + .01}) * step(${ODA.z0 - .01}, r.z) * step(r.z, 2.35) * step(r.y, ${ODA.h + .01});
          float k = 0.0;
          k += (1.0-wn.x) * (exp(-(r.x+${ODA.x})*3.2) + exp(-(${ODA.x}-r.x)*3.2));
          k += (1.0-wn.z) * exp(-(r.z+${-ODA.z0})*3.2);
          k += (1.0-wn.y) * (exp(-max(r.y,0.)*5.0)*1.2 + exp(-max(${ODA.h}-r.y,0.)*2.6));
          float ao = mix(1.0, exp(-k*0.75), in_ * uAO);
          reflectedLight.indirectDiffuse *= ao;
          reflectedLight.indirectSpecular *= ao;
          reflectedLight.directDiffuse *= mix(1.0, ao, .55);
        }`);
  };
  m.customProgramCacheKey = () => 'wm' + (instUv ? 1 : 0);
  return m;
}
// Gölge haritasında da aynı bükülme olsun.
export const distMat = new THREE.MeshDistanceMaterial();
distMat.defines = { WARP: 1 };
distMat.onBeforeCompile = (s) => Object.assign(s.uniforms, W);

// ---- rastgelelik (tekrarlanabilir)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ---- geometri kurucu: parçaları tek çizim çağrısına indirir
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
export let ATLAS = {}; // ad -> [u0,v0,u1,v1]
const WHITE = 'beyaz';

export function rbox(w, h, d, r = .01, sx = 1, sy = 1, sz = 1) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const ticks = (len, seg) => { const H = len / 2, a = [-H, -H + r * .3, -H + r]; for (let i = 1; i < seg; i++) a.push(-H + r + (len - 2 * r) * i / seg); a.push(H - r, H - r * .3, H); return a; };
  const X = ticks(w, sx), Y = ticks(h, sy), Z = ticks(d, sz);
  const g = new THREE.BoxGeometry(w, h, d, X.length - 1, Y.length - 1, Z.length - 1);
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  const remap = (v, len, T) => T[Math.round((v / len + .5) * (T.length - 1))];
  for (let i = 0; i < p.count; i++) {
    const x = remap(p.getX(i), w, X), y = remap(p.getY(i), h, Y), z = remap(p.getZ(i), d, Z);
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if (Math.abs(nx) > .5) u.setXY(i, nx > 0 ? .5 - z / d : .5 + z / d, y / h + .5);
    else if (Math.abs(ny) > .5) u.setXY(i, x / w + .5, ny > 0 ? .5 - z / d : .5 + z / d);
    else u.setXY(i, nz > 0 ? x / w + .5 : .5 - x / w, y / h + .5);
    const cx = clamp(x, -w / 2 + r, w / 2 - r), cy = clamp(y, -h / 2 + r, h / 2 - r), cz = clamp(z, -d / 2 + r, d / 2 - r);
    _p.set(x - cx, y - cy, z - cz); if (_p.lengthSq() < 1e-12) _p.set(nx, ny, nz); _p.normalize();
    p.setXYZ(i, cx + _p.x * r, cy + _p.y * r, cz + _p.z * r); n.setXYZ(i, _p.x, _p.y, _p.z);
  }
  g.userData.faces = 6; g.userData.per = null;
  return g;
}
const FACES = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

export class B {
  constructor() { this.parts = []; }
  geo(g, o = {}) {
    if (!g.index) { const n = g.attributes.position.count, a = new Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(a); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, nor = g.attributes.normal;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const uv = g.attributes.uv, col = new Float32Array(n * 3), mat = new Float32Array(n * 3);
    const [rough = .75, metal = 0, emis = 0] = o.m || [];
    const cA = new THREE.Color(o.c || '#ffffff'), cB = o.c2 ? new THREE.Color(o.c2) : null;
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
    const wr = ATLAS[WHITE] || [0, 0, 0, 0], wu = (wr[0] + wr[2]) / 2, wv = (wr[1] + wr[3]) / 2;
    const [ru, rv] = o.rep || [1, 1];
    for (let i = 0; i < n; i++) {
      let t = o.t;
      if (o.tf) { let b = 0, bd = -2; const a = [nor.getX(i), -nor.getX(i), nor.getY(i), -nor.getY(i), nor.getZ(i), -nor.getZ(i)]; for (let k = 0; k < 6; k++) if (a[k] > bd) { bd = a[k]; b = k; } t = o.tf[FACES[b]]; }
      if (t) { const R = ATLAS[t]; const u = clamp(uv.getX(i)) * ru, v = clamp(uv.getY(i)) * rv; uv.setXY(i, lerp(R[0], R[2], u), lerp(R[1], R[3], v)); }
      else uv.setXY(i, wu, wv);
      _c.copy(o.tf && t && t !== 'ahsap' ? _c.set('#ffffff') : cA); if (cB) _c.lerp(cB, (g.attributes.position.getY(i) - y0) / Math.max(1e-6, y1 - y0));
      col.set([_c.r, _c.g, _c.b], i * 3); mat.set([rough, metal, emis], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
    const e = o.e || [0, 0, 0], s = o.s || [1, 1, 1], p = o.p || [0, 0, 0];
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...e)), _s.set(...s)); g.applyMatrix4(_m);
    this.parts.push(g); return this;
  }
  box(w, h, d, o = {}) { const s = o.seg || [1, 1, 1]; return this.geo(rbox(w, h, d, o.r ?? .012, ...s), o); }
  cyl(rt, rb, h, o = {}) { return this.geo(new THREE.CylinderGeometry(rt, rb, h, o.n || 24, o.hs || 1, o.open || false), o); }
  cone(r, h, o = {}) { return this.geo(new THREE.ConeGeometry(r, h, o.n || 20, o.hs || 2), o); }
  sph(r, o = {}) { return this.geo(new THREE.SphereGeometry(r, o.n || 24, o.nh || 16, 0, 6.2832, o.t0 || 0, o.tl || Math.PI), o); }
  tor(R, r, o = {}) { return this.geo(new THREE.TorusGeometry(R, r, o.nr || 12, o.n || 36, o.arc || 6.2832), o); }
  lathe(pts, o = {}) { return this.geo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.n || 32), o); }
  tube(pts, r, o = {}) { return this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o.n || 24, r, o.nr || 8), o); }
  disc(R, h, o = {}) { // halkalı disk: bükülünce kırılmaz
    const g = []; for (let i = 0; i <= 8; i++) g.push([Math.max(1e-4, R * i / 8), h / 2]); g.push([R + h * .3, 0], [R, -h / 2]); for (let i = 7; i >= 0; i--) g.push([Math.max(1e-4, R * i / 8), -h / 2]);
    g.reverse(); const L = new THREE.LatheGeometry(g.map(p => new THREE.Vector2(...p)), o.n || 40);
    const p = L.attributes.position, u = L.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / R * .5 + .5, -p.getZ(i) / R * .5 + .5);
    return this.geo(L, o);
  }
  // son eklenen n parçayı taşı
  move(n, o) { _m.compose(_p.set(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.e || [0, 0, 0]))), _s.set(...(o.s || [1, 1, 1]))); for (let i = this.parts.length - n; i < this.parts.length; i++) this.parts[i].applyMatrix4(_m); return this; }
  build() { const g = mergeGeometries(this.parts, false); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
export { THREE };
