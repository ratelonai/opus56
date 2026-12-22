import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
const un = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export const decoderReady = MeshoptDecoder.ready;
export function unpack(j) {
  const a = new Uint8Array(j.nv * 8), n = new Uint8Array(j.nv * 4), ix = new Uint8Array(j.ni * 4);
  MeshoptDecoder.decodeGltfBuffer(a, j.nv, 8, un(j.a), 'ATTRIBUTES');
  MeshoptDecoder.decodeGltfBuffer(n, j.nv, 4, un(j.n), 'ATTRIBUTES');
  MeshoptDecoder.decodeGltfBuffer(ix, j.ni, 4, un(j.i), 'TRIANGLES');
  const A = new Uint16Array(a.buffer), P = new Float32Array(j.nv * 3), N = new Float32Array(j.nv * 3), O = new Float32Array(j.nv), W = new Float32Array(j.nv);
  for (let i = 0; i < j.nv; i++) {
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = j.lo[k] + A[i * 4 + k] / 65535 * j.s[k]; N[i * 3 + k] = (n[i * 4 + k] - 128) / 127; }
    O[i] = n[i * 4 + 3] / 255; W[i] = A[i * 4 + 3] / 65535;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('ao', new THREE.BufferAttribute(O, 1));
  g.setAttribute('glow', new THREE.BufferAttribute(W, 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
