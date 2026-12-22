// Sahne: ışık, kamera, saat paleti, gölge, kalite ayarı
import * as THREE from 'three';
import { U, C, solid } from './shade.js';
import { buildCat, furMats } from './cat.js';
import { buildCity, CC, height } from './city.js';
import { sky, mist, puffs, particles, hills } from './world.js';
import { buildMouse, buildMoth } from './mouse.js';
import { buildPost } from './post.js';
import { clamp, lerp, ss, damp } from './util.js';

export function buildStage(canvas, debug) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = true; r.debug.checkShaderErrors = !!debug; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); r.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1.6, .15, 2000), post = buildPost(r);
  const city = buildCity(), cat = buildCat(city); scene.add(cat.root); cat.body.add(city.mesh, city.signM);
  const sk = sky(), mi = mist(), pf = puffs(), pt = particles(), hl = hills(); scene.add(sk, mi, pf, pt.m, hl.group);
  const mouse = buildMouse(); mouse.g.scale.setScalar(1.05); mouse.g.visible = false; scene.add(mouse.g);
  const moths = [buildMoth(), buildMoth(), buildMoth()]; moths.forEach(m => { m.g.visible = false; m.g.scale.setScalar(1.25); scene.add(m.g); });
  /* gölge */
  const sRT = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const sCam = new THREE.OrthographicCamera(-17, 17, 15, -13, 1, 80), sSc = new THREE.Scene();
  const dm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }), dt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uTail: U.uTail }, vertexShader: cat.tailDepth.replace('uniform vec4 uTail;', 'uniform vec4 uTail;'), fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
  const sh = [...cat.shadows, { geo: city.mesh.geometry, src: cat.body, city: 1 }].map(s => { const m = new THREE.Mesh(s.geo, s.city ? city.depthMat : s.tail ? dt : dm); m.matrixAutoUpdate = false; m.frustumCulled = false; sSc.add(m); return [m, s.src]; }); sSc.matrixWorldAutoUpdate = false; U.uSh.value = sRT.depthTexture;
  function shadows() { const d = U.uSunDir.value; sCam.position.set(1, 4, 1).addScaledVector(d, 40); sCam.lookAt(1, 4, 1); sCam.updateMatrixWorld(); for (const [m, s] of sh) m.matrixWorld.copy(s.matrixWorld); U.uShM.value.multiplyMatrices(sCam.projectionMatrix, sCam.matrixWorldInverse); r.setRenderTarget(sRT); r.clear(); r.render(sSc, sCam); }
  /* tarama haritası */
  const CN = 128, cb = new Uint8Array(CN * CN * 4), cf = new Float32Array(CN * CN * 3), cT = new THREE.DataTexture(cb, CN, CN); cT.minFilter = cT.magFilter = THREE.LinearFilter; U.uComb.value = cT; let combOn = 1;
  const comb = {
    stamp(x, z, dx, dz, s, gl) { const cx = (x / 40 + .5) * CN, cz = (z / 40 + .5) * CN, rad = 4.6; combOn = 1; for (let k = Math.max(0, cz - rad | 0); k <= Math.min(CN - 1, cz + rad); k++) for (let i = Math.max(0, cx - rad | 0); i <= Math.min(CN - 1, cx + rad); i++) { const w = Math.exp(-((i + .5 - cx) ** 2 + (k + .5 - cz) ** 2) / 5) * s, o = (i + k * CN) * 3; cf[o] = lerp(cf[o], dx, w); cf[o + 1] = lerp(cf[o + 1], dz, w); cf[o + 2] = Math.max(cf[o + 2], w * gl); } },
    update(dt) { if (!combOn) return; let mx = 0; const a = Math.exp(-dt * .16), b = Math.exp(-dt * .9); for (let i = 0, o = 0, q = 0; i < CN * CN; i++, o += 3, q += 4) { cf[o] *= a; cf[o + 1] *= a; cf[o + 2] *= b; const m = Math.abs(cf[o]) + Math.abs(cf[o + 1]) + cf[o + 2]; if (m > mx) mx = m; cb[q] = clamp(cf[o] * .5 + .502) * 255 + .5; cb[q + 1] = clamp(cf[o + 1] * .5 + .502) * 255 + .5; cb[q + 2] = clamp(cf[o + 2]) * 255; cb[q + 3] = 255; } cT.needsUpdate = true; if (mx < .003) combOn = 0; }
  };
  /* gece: tepeler uzakta, sırtları dönük. sabah: gerçek yerlerinde */
  function hillsAt(day) { for (const h of hl.list) { const k = day ? 1 : 1.75; h.o.position.set(h.x * k, day ? -.6 : -1.5, h.z * k - (day ? 0 : 45)); h.o.rotation.y = day ? h.r : h.r + 2.7 + h.x * .01; } hl.list[0].fm.geometry.instanceCount = day ? 11000 : 3200; } hillsAt(false);
  /* ışıklar ve palet */
  const c3 = (h, k = 1) => { const c = C(h); return new THREE.Vector3(c.r * k, c.g * k, c.b * k); };
  const N = { sun: c3('#93adf5', 1.75), aT: c3('#5666b8', .62), aB: c3('#6b3f68', .42), mist: c3('#4a5796', .5), fog: c3('#27306b', .62), zen: c3('#070a1f', 1), hor: c3('#333f80', .75), glow: c3('#3d55a8', .3), dir: new THREE.Vector3(-.62, .66, -.3), gd: new THREE.Vector3(-.3, .1, -1), d: .0062, star: 1, moon: 1, sA: 0, exp: 1.15 };
  const BL = { sun: c3('#a6a4ee', 1.6), aT: c3('#6b78c4', .75), aB: c3('#95567a', .5), mist: c3('#7a72ad', .62), fog: c3('#6a5f9c', .7), zen: c3('#152050', 1), hor: c3('#8b6fa6', .85), glow: c3('#d0708a', .35), dir: new THREE.Vector3(-.62, .66, -.3), gd: new THREE.Vector3(.35, .05, -1), d: .006, star: .5, moon: .8, sA: 0, exp: 1.1 };
  const DW = { sun: c3('#ffb778', 2.5), aT: c3('#93aef0', .72), aB: c3('#b58ac0', .5), mist: c3('#dcb4cc', .66), fog: c3('#d9a5b8', .62), zen: c3('#2f6cc0', .7), hor: c3('#ffbd98', .8), glow: c3('#ff8a3c', .62), dir: new THREE.Vector3(.62, .5, .28), gd: new THREE.Vector3(.36, .105, -1), d: .0029, star: 0, moon: 0, sA: 1, exp: 1 };
  const su = sk.userData.u; let tod = -1;
  function setTod(t) { if (Math.abs(t - tod) < 1e-4) return; tod = t; const a = t < .5 ? N : BL, b = t < .5 ? BL : DW, k = t < .5 ? t * 2 : t * 2 - 1, v = (o, n) => (o.isColor ? o.setRGB : o.set).call(o, lerp(a[n].x, b[n].x, k), lerp(a[n].y, b[n].y, k), lerp(a[n].z, b[n].z, k)); v(U.uSunCol.value, 'sun'); v(U.uAmbT.value, 'aT'); v(U.uAmbB.value, 'aB'); v(U.uMist.value, 'mist'); v(U.uFogC.value, 'fog'); v(U.uGlowC.value, 'glow'); v(su.uZen.value, 'zen'); v(su.uHor.value, 'hor'); v(U.uSunDir.value, 'dir'); U.uSunDir.value.normalize(); v(U.uGlowDir.value, 'gd'); U.uGlowDir.value.normalize(); const f = n => lerp(a[n], b[n], k); U.uFogD.value = f('d'); su.uStar.value = f('star'); su.uMoonA.value = f('moon'); su.uSunA.value = f('sA'); post.u.uExp.value = f('exp'); }
  /* kuyruk gibi süzülen iz */
  const TN = 26, tp = Array.from({ length: TN }, () => new THREE.Vector3(0, 40, 0)), tg = new THREE.BufferGeometry(), ta = new Float32Array(TN * 6), tn = new Float32Array(TN * 6).fill(0), ti = []; for (let i = 0; i < TN - 1; i++) { const a = i * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < TN * 2; i++) tn[i * 3 + 2] = 1; tg.setAttribute('position', new THREE.BufferAttribute(ta, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(tn, 3)); tg.setIndex(ti); const trail = new THREE.Mesh(tg, solid({ color: '#ffab8c', emis: .75, side: 2 })); trail.frustumCulled = false; scene.add(trail);
  const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3();
  function trailUp(P, dt, w) { tp[0].copy(P); const L = .15; for (let i = 1; i < TN; i++) { tp[i].y -= dt * .55 * i / TN; tp[i].x += Math.sin(U.uTime.value * 2.2 - i * .4) * dt * .13; a1.subVectors(tp[i], tp[i - 1]); const l = a1.length(); if (l > L) tp[i].copy(tp[i - 1]).addScaledVector(a1, L / l); } for (let i = 0; i < TN; i++) { a1.subVectors(tp[Math.max(0, i - 1)], tp[Math.min(TN - 1, i + 1)]); a2.subVectors(cam.position, tp[i]); a3.crossVectors(a1, a2).normalize().multiplyScalar(w * .052 * (1 - i / TN) + .0001); ta.set([tp[i].x + a3.x, tp[i].y + a3.y, tp[i].z + a3.z, tp[i].x - a3.x, tp[i].y - a3.y, tp[i].z - a3.z], i * 6); } tg.attributes.position.needsUpdate = true; trail.visible = w > 0; }
  /* gözdeki yansıma */
  const ref = new THREE.WebGLRenderTarget(320, 320, { type: THREE.HalfFloatType, samples: 4 }), rCam = new THREE.PerspectiveCamera(34, 1, .1, 60), rSc = new THREE.Scene(), rM = buildMouse(); rSc.add(rM.g); cat.eyes[1].u.uRef.value = ref.texture;
  function reflect(eye, lamp, look) { rM.g.position.set(0, 0, 0); rM.head.rotation.set(look.y * .3, look.x * .4, 0); const keep = [U.uLamp.value.clone(), U.uFogD.value, U.uMistTop.value, U.uShOn.value]; rCam.position.set(.1, .95, 3.7); rCam.lookAt(.14, .82, 0); U.uLamp.value.set(.5, 1.05, 1.5); U.uFogD.value = 0; U.uMistTop.value = -9; U.uShOn.value = 0; r.setRenderTarget(ref); r.setClearColor(0, 0); r.clear(); r.render(rSc, rCam); U.uLamp.value.copy(keep[0]); [, U.uFogD.value, U.uMistTop.value, U.uShOn.value] = keep; }
  async function warm() { scene.updateMatrixWorld(); const vis = []; scene.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } }); r.setRenderTarget(post.main); const jobs = [r.compileAsync(scene, cam)]; vis.forEach(o => o.visible = false); jobs.push(r.compileAsync(sSc, sCam), r.compileAsync(rSc, rCam), r.compileAsync(post.all, cam)); await Promise.all(jobs); }
  /* kalite */
  let fN = 0; const Q = { scale: 1, fur: 1, lvl: 0, ft: 16, n: -120, auto: true }; let W = 0, H = 0;
  function resize() { W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio || 1, 1.5); const cap = Math.min(1, Math.sqrt(1.75e6 / (W * H * pr * pr))); r.setPixelRatio(pr * cap * Q.scale); r.setSize(W, H, false); const s = r.getDrawingBufferSize(new THREE.Vector2()); post.size(s.x, s.y); pt.u.uPx.value = s.y; cam.aspect = W / H; }
  function level(l) { Q.lvl = l; Q.scale = [1, .87, .77, .68][l]; Q.fur = [1, .8, .64, .5][l]; for (const f of furMats) { f.g.instanceCount = Math.round(f.g.userData.full * Q.fur); f.m.uniforms.uWide.value = Math.pow(1 / Q.fur, .7); } post.samples(l < 2 ? 4 : 2); resize(); }
  function govern(ms) { if (!Q.auto || ms > 90) return; if (++Q.n < 0) return; if (ms > 21) Q.slow = (Q.slow || 0) + 1; if (Q.n >= 150) { if (Q.slow > 75 && Q.lvl < 3) { level(Q.lvl + 1); Q.n = -40; } else Q.n = 0; Q.slow = 0; } }
  function render() { r.info.reset(); scene.updateMatrixWorld(); if (fN++ % 2 === 0) shadows(); r.setRenderTarget(post.main); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); post.render(); }
  addEventListener('resize', resize);
  return { r, scene, cam, post, city, cat, hl, pt, mouse, moths, comb, setTod, hillsAt, trailUp, reflect, refMouse: rM, level, govern, render, warm, resize, Q, su, puffs: pf, get W() { return W; }, get H() { return H; } };
}
