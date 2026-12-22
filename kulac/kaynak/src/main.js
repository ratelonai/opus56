import * as THREE from 'three';
import { unpack, decoderReady } from './mesh.js';
import { rockTex, waveTex } from './tex.js';
import { makePost } from './post.js';
import { makeAbyss, LAMPS, FLOOR, CEN, FLOORY } from './abyss.js';
import { makeGod, MAP } from './god.js';
import { makeAudio } from './audio.js';
import { T } from './story.js';
import el from '../gen/el.json'; import parmak from '../gen/parmak.json'; import bas from '../gen/bas.json'; import govde from '../gen/govde.json'; import balina from '../gen/balina.json'; import dalgic from '../gen/dalgic.json'; import tas from '../gen/tas.json';
const { sin, cos, exp, max, min, abs, hypot, PI } = Math, V3 = THREE.Vector3, $ = s => document.querySelector(s);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frame = () => new Promise(r => setTimeout(r, 16));
const store = { get() { try { return JSON.parse(localStorage.getItem('kulac') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('kulac', JSON.stringify(o)); } catch { } } };

(async () => {
  const cv = $('#c'); let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); } catch (e) { $('#load').textContent = 'Bu tarayıcıda WebGL 2 açılamadı. Güncel Chrome, Edge ya da Firefox ile dene.'; return; }
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; R.setPixelRatio(1); R.info.autoReset = false;
  await decoderReady; await frame();
  const G = {}; for (const [k, j] of Object.entries({ el, parmak, bas, govde, balina, dalgic, tas })) { G[k] = unpack(j); await frame(); }
  const tex = rockTex(); await frame(); const wav = waveTex(); await frame();
  const A = makeAbyss(G, tex, wav); await frame(); const B = makeGod(G, tex, wav); await frame();
  const post = makePost(R), snd = makeAudio(), S = A.S;
  const povRT = new THREE.WebGLRenderTarget(1024, 640, { type: THREE.HalfFloatType, samples: 2 }); B.eyeU.uPov.value = povRT.texture;
  // ---------- boyut ve kalite
  const Q = { k: 1, samples: 4, f: [], good: 0, up: false, max: 1 }; let W = 1, H = 1;
  function resize() { const w = innerWidth, h = innerHeight, d = min(devicePixelRatio || 1, 1.5), cap = Math.sqrt(min(1, 2.3e6 / (w * h * d * d))); W = max(2, Math.round(w * d * cap * Q.k)); H = max(2, Math.round(h * d * cap * Q.k)); R.setSize(W, H, false); post.size(W, H, Q.samples); for (const c of [A.cam, B.cam, B.pov]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  addEventListener('resize', resize); resize();
  // ---------- girdi
  const inp = { x: 0, y: 0, down: false, t0: 0, fast: false, keys: {}, seen: false, mv: 0 }; let onTap = null;
  const ptr = e => { const nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2; if (inp.seen) inp.mv += hypot((nx - inp.x) * innerWidth / innerHeight, ny - inp.y); inp.x = nx; inp.y = ny; inp.seen = true; };
  addEventListener('pointermove', ptr); addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; ptr(e); inp.down = true; inp.t0 = performance.now(); });
  addEventListener('pointerup', e => { if (!inp.down) return; inp.down = false; if (performance.now() - inp.t0 < 260) tap(); }); addEventListener('pointercancel', () => inp.down = false); addEventListener('contextmenu', e => e.preventDefault());
  const NAV = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  addEventListener('keydown', e => { if (NAV.includes(e.code)) e.preventDefault(); if (e.repeat) return; inp.keys[e.code] = true; if (e.code === 'Space' || e.code === 'Enter') { if (state === 'title') begin(); else tap(); } if (e.code === 'KeyM') mute(); if (e.code === 'KeyF') full(); });
  addEventListener('keyup', e => inp.keys[e.code] = false); addEventListener('blur', () => { inp.keys = {}; inp.down = false; });
  const mute = () => { const m = snd.toggle(); $('#ses').textContent = m ? 'Sesi aç' : 'Sesi kapat'; }, full = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
  $('#ses').onclick = mute; $('#tam').onclick = full;
  document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let pulseCd = 0;
  function tap() { if (onTap) { const f = onTap; onTap = null; f(); return; } if (state === 'dive' && S.auto === 0 && pulseCd <= 0) { pulseCd = 1.6; A.pulse(A.W.uLan.value, 1); snd.pulse(); taught.pulse = true; } }
  const taught = {};
  function ctl() { const k = inp.keys; let x = inp.seen ? inp.x * 1.05 : 0, y = inp.seen ? inp.y * 1.05 : 0; const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), ky = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); if (kx || ky) { x = kx * .85; y = ky * .85; } const dz = v => Math.sign(v) * max(0, abs(v) - .10) / .9; if (S.auto) return { x: 0, y: 0, fast: false }; return { x: clamp(dz(x), -1, 1), y: clamp(dz(y), -1, 1), fast: (inp.down && performance.now() - inp.t0 > 240) || k.ShiftLeft || k.ShiftRight }; }
  // ---------- yazı
  const tx = $('#txt'), hint = $('#hint'), hud = $('#hud'); let txK = 0;
  function say(s, dur = 4, who = '', cls = '') { const k = ++txK; tx.className = ''; tx.innerHTML = ''; if (who) { const w = document.createElement('small'); w.textContent = who; tx.append(w); } const p = document.createElement('p'); p.textContent = s; tx.append(p); void tx.offsetWidth; tx.className = 'on ' + cls; if (dur) wait(dur).then(() => { if (k === txK) tx.className = cls; }); }
  const shut = () => { txK++; tx.className = ''; }; const tip = s => { if (s) { hint.textContent = s; hint.className = 'on'; } else hint.className = ''; };
  // ---------- zaman
  let gt = 0, waits = [], state = 'load', gen = 0, tick = null, beatT = 0, beatV = 0, beatOn = true, beatLoud = .22; const P = post.u;
  const wait = s => new Promise(r => waits.push({ t: gt + s, r, g: gen })); const until = f => new Promise(r => waits.push({ f, r, g: gen }));
  const tween = (T, f, e = x => x) => { const t0 = gt; let done = false; const h = () => { const u = clamp((gt - t0) / T, 0, 1); f(e(u), u); return u >= 1; }; return new Promise(r => { tweens.push({ h, r, g: gen }); }); }; let tweens = [];
  const eio = u => u * u * (3 - 2 * u), eq = u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
  const beat = () => { beatT = 0; if (beatOn) snd.heart(beatLoud, .9); };
  const run = f => { gen++; waits = []; tweens = []; onTap = null; tick = null; f().catch(e => { if (e !== 'x') console.error(e); }); };
  // ---------- sahneler
  let scene = 'B', camB = B.cam, both = 0; const cy = store.get(); cy.n = cy.n || 0;
  const t1 = new V3(), t2 = new V3(), t3 = new V3(), look = new V3();
  const bcam = (c, px, py, pz, lx, ly, lz) => { c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(lx, ly, lz); };
  function dist(c, d) { c.near = max(d * .04, 1.5e-5); c.near = min(c.near, .5); c.updateProjectionMatrix(); }
  function setB(o) { for (const k in o) { const u = B.W[k] || B.dU[k] || B.sU[k]; if (u) u.value = o[k]; } }
  const NIGHT = () => { setB({ uFog: .29, uVeil: .965, uClear: 0, uDropI: 0, uWarm: 0, uSea: 1, uStorm: 0, uFlood: 0, uGoldK: 0, uKey: .8, uAmbK: .7, uTrail: 0, uSI: 1, uShS: 1 }); B.W.uMoon.value.set(-.70, .235, -.66).normalize(); B.W.uMoonC.value.setRGB(.55, .75, 1); B.W.uHaze.value.setRGB(.012, .027, .046); B.W.uSkyC.value.setRGB(.0022, .0034, .008); B.pts.forEach(p => p.w = 0); B.fing.visible = false; B.bodyG.visible = B.mist.visible = B.boat.visible = B.flame.visible = true; B.mist.material.uniforms.uMi.value = 1; B.dU.uSl.value.set(0, 0); B.dU.uRip.value.set(0, 0, 99, 0); B.flame.material.uniforms.uI.value = 1; shDirty = 2; };
  let shDirty = 2;
  // giriş kamerası: tekneye bakan yavaş bir daire
  const titleCam = { a: 0, yaw: 0, pit: 0, h: .0042, r: .0165, fov: 52 };
  function camTitle() { const c = B.cam, q = titleCam, az = 5.50 - q.a; c.position.set(-sin(az) * q.r, q.h, -cos(az) * q.r); const yaw = az + .17 + q.yaw; look.set(sin(yaw) * cos(q.pit), sin(q.pit), cos(yaw) * cos(q.pit)); c.up.set(0, 1, 0); c.fov = q.fov; c.lookAt(t1.copy(c.position).add(look)); c.near = .0008; c.updateProjectionMatrix(); }
  async function title(first) {
    state = 'title'; scene = 'B'; camB = B.cam; NIGHT(); beatOn = false; Object.assign(titleCam, { a: 0, yaw: 0, pit: .15, h: .0042, r: .0165, fov: 52 }); P.vig.value = .75; P.expo.value = 1.5; P.wob.value = 0; P.shaft.value = 0; hud.className = ''; tip(''); shut();
    tick = dt => { titleCam.a = .10 * sin(gt * .05); titleCam.pit = .15 + .008 * sin(gt * .2); camTitle(); };
    $('#ui').className = 'on'; $('#go').textContent = cy.n ? 'Yeniden dal' : 'Fenerini yak'; $('#iz').textContent = cy.n ? (cy.s ? `Geçen sefer elin ${cy.s} kez titredi.` : 'Geçen sefer elin hiç titremedi.') : '';
    snd.mix({ wind: .035, sea: .22, deep: .1, drone: .05, cold: 0, gold: 0, goldD: 0, rush: 0, lp: 16000, droneF: 240 }, 3);
    if (first) { P.fade.value = 0; tween(3, u => P.fade.value = u, eio); }
  }
  async function begin() {
    if (state !== 'title') return; state = 'intro'; $('#ui').className = ''; cv.focus(); await snd.start(); snd.mix({ wind: .035, sea: .22, deep: .1, drone: .07, lp: 16000, droneF: 240 }, 3); run(intro);
  }
  $('#go').onclick = begin;
  async function intro() {
    P.fade.value = 1; const L = cy.n ? T.again : T.intro; const tot = L.reduce((a, l) => a + l[1], 1.2); let skip = false; const a0 = titleCam.a, p0 = titleCam.pit;
    const kPit = cy.n ? [[0, .15], [.55, .22], [1, .78]] : [[0, .15], [.5, .22], [.75, .34], [1, .86]]; const kv = (K, u) => { for (let i = 1; i < K.length; i++) if (u <= K[i][0]) return mix(K[i - 1][1], K[i][1], eio((u - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K.at(-1)[1]; };
    let u = 0; tick = dt => { u = min(1, u + dt / tot); titleCam.a = a0 + 1.95 * eio(u); titleCam.pit = kv(kPit, u) + (p0 - .15) * (1 - u); titleCam.fov = 52 + 8 * u; camTitle(); };
    const go = () => { skip = true; run(plunge); }; onTap = go; wait(3).then(() => tip('Geçmek için tıkla')); wait(7).then(() => tip(''));
    snd.ney(700, 5, .08, 2); snd.ney(400, 6, .07, 9); await wait(1.2);
    for (const [s, d] of L) { say(s, d - .7); await wait(d); }
    onTap = null; run(plunge);
  }
  async function plunge() {
    shut(); tip(''); state = 'plunge'; const p0 = titleCam.pit, h0 = titleCam.h, r0 = titleCam.r; snd.bubbles(3, .02);
    tick = () => camTitle(); await tween(2.4, u => { titleCam.pit = mix(p0, -.42, u); titleCam.r = mix(r0, .009, u); titleCam.fov = mix(60, 48, u); }, eio);
    const hx = titleCam.h; snd.splash(.55); tween(.9, u => { titleCam.h = mix(hx, .0004, u * u); titleCam.pit = mix(-.42, -.7, u); titleCam.r = mix(.009, .006, u); });
    await wait(.45); P.fcol.value.setRGB(.02, .10, .14); await tween(.4, u => P.flash.value = u); enterDive(); await tween(2.2, u => P.flash.value = 1 - u, eio);
  }
  function enterDive() {
    A.reset(); S.dropLamp = false; S.noBreath = false; S.densMul = 1; state = 'dive'; scene = 'A'; run(dive); P.expo.value = 1.55; P.wob.value = calm ? 0 : 1; P.shaft.value = .5; A.puff(S.pos, 60, 2.4); beatOn = true; beatLoud = .2; beatT = 4; hud.className = 'on';
    snd.mix({ wind: 0, sea: .05, deep: .55, drone: .10, cold: .5, rush: 0, lp: 2600, droneF: 220 }, 2.5);
  }
  const ev = {
    lamp(i) { snd.lamp(i); say(T.lamps[i][1], 7.5, T.lamps[i][0]); taught.lamp = true; }, breath() { snd.bubbles(9, .035); },
    whale() { snd.whale(); wait(9).then(() => { if (state === 'dive' && S.auto === 0) say(T.whale, 5); }); }
  };
  async function dive() {
    (async () => { await wait(3); say(T.dive[0], 3); await wait(6); if (!cy.n) tip('Fareyi nereye çevirirsen oraya süzülürsün'); await wait(6.5); tip(taught.fast ? '' : 'Basılı tut: daha hızlı in'); await wait(6); tip(taught.pulse ? '' : 'Tek tık: feneri parlat'); await wait(6); tip(''); })();
    tick = dt => { pulseCd -= dt; if (S.boost > .5) taught.fast = true; const y = S.pos.y; snd.mixY = (snd.mixY || 0) + dt; if (snd.mixY > 1.5) { snd.mixY = 0; const d = clamp(-y / 460, 0, 1); beatLoud = .2 + .5 * d; snd.mix({ drone: .10 + .10 * d, droneF: 220 - 90 * d + (y < -320 ? 60 : 0), cold: .5 * (1 - d), deep: .5 + .2 * d, rush: .05 * (S.boost || 0), lp: 2600 - 1300 * d }, 2); } };
    await until(() => S.pos.y < -470); run(blackout);
  }
  const goldCam = (o) => { const c = A.cam; return (dt, t) => { c.fov = 58; const p = S.pos; c.position.set(p.x + 1.3 + .1 * sin(t * .4), p.y - 3.0 + .1 * sin(t * .5), p.z + 2.3); c.up.set(0, 1, 0); c.lookAt(p.x - .5, p.y + 1.5, p.z - .6); }; };
  function placeFinger(see) { const f = A.finger, g = A.W.uGold.value; f.visible = true; f.material.uniforms.uSee.value = see; f.scale.set(-2.3, 2.3, 2.3); f.quaternion.copy(B.fing.quaternion); t1.copy(B.fing.children[0].position).multiplyScalar(2.3).applyQuaternion(f.quaternion); f.position.set(g.x, g.z, g.y).add(t1); }
  async function goldRain(see) {
    const p = S.pos; A.W.uGold.value.set(p.x - .8, p.z - 1.0, p.y + 25, 0); placeFinger(see); const top = p.y + 34, g = A.W.uGold.value;
    snd.mix({ gold: .5, goldD: .16, lp: 9000, deep: .3 }, 6); snd.bell(1200, .12); snd.bell(1586, .09, 1.2); snd.bell(1900, .08, 2.4);
    A.snow.material.uniforms.uGR.value = 0;
    await tween(7, u => { g.w = 1.5 * u; g.z = mix(top, p.y + 19, u); placeFinger(see); }, eio);
  }
  async function blackout() {
    state = 'dark'; S.auto = 1; tip(''); shut(); S.blackIdx = S.path.length / 3; tick = null; snd.gutter(); snd.mix({ drone: 0, cold: 0, deep: .12, rush: 0, lp: 700 }, 3); tween(4, u => S.sinkMul = mix(1, .16, u));
    await tween(3.2, (e, u) => { S.lanI = (1 - u) * (.55 + .45 * Math.sign(sin(gt * 31) + sin(gt * 47) + .5 * (1 - u))) * (u > .97 ? 0 : 1); }); S.lanI = 0; { const p0 = S.pos.clone(); tween(9, u => { const [cx, cz] = CEN(S.pos.y); S.pos.x = mix(p0.x, cx, u); S.pos.z = mix(p0.z, cz, u); S.blackPos = S.pos.clone(); }, eio); } S.noBreath = true; S.whaleT = -1; A.whale.visible = false; hud.className = '';
    S.blackPos = S.pos.clone(); P.shaft.value = 0; await wait(1.3); say(T.dark[0], 3.2); beatLoud = .85; beat(); await wait(4.6); S.cine = goldCam(); say((cy.n ? T.dark2 : T.dark)[1], 4); await wait(5.4); beat(); await wait(2.6);
    await goldRain(.07); await wait(1.2);
    const w = A.W.uLan.value; tween(2.2, u => { S.lanI = 1.15 * u; S.lanTone = u; }, eio); A.pulse(w, .5, [1, .62, .25]); snd.lamp(4); snd.boom(.3); say(T.gold, 4.5); await wait(5.6);
    snd.mix({ gold: 0, goldD: 0, deep: .6, drone: .2, droneF: 200, lp: 1600 }, 6); await tween(4, u => A.W.uGold.value.w = 1.5 * (1 - u), eio); A.finger.visible = false;
    S.noBreath = false; const c0 = A.cam.position.clone(); S.camP.copy(c0); S.camL.copy(S.pos); S.cine = null; S.auto = 0; hud.className = 'on'; P.shaft.value = .5; tween(3, u => S.sinkMul = mix(.16, 1, u)); state = 'dive'; S.next = 9;
    tick = dt => { pulseCd -= dt; beatLoud = .85; };
    await until(() => S.pos.y < FLOORY(S.pos.x, S.pos.z) + 9 || S.pos.y < -596); run(landing);
  }
  async function landing() {
    state = 'land'; document.body.classList.add('parlak'); S.auto = 2; shut(); hud.className = 'on'; const [cx, cz] = CEN(FLOOR), p0 = S.pos.clone(), x = clamp(p0.x - cx, -20, 20), q = new V3(cx + x, 0, cz + 9 * sin(x * .045) + .12 * x); q.y = FLOORY(q.x, q.z) + 1.75; const pit0 = S.pitch, y0 = S.yaw;
    snd.mix({ gold: .10, drone: .22, lp: 2400, deep: .5 }, 5); const c0 = A.cam.position.clone(), l0 = S.camL.clone(), c1 = q.clone().add(t1.set(-4.4, 1.5, 4.2)), l1 = q.clone().add(t1.set(.7, .05, -.5)); let ck = 0; const cp = new V3(), cl = new V3();
    S.cine = (dt, t) => { const e = eio(ck); cp.lerpVectors(c0, c1, e); cl.lerpVectors(l0, l1, e); A.cam.position.copy(cp); A.cam.position.y += .07 * sin(t * .5); A.cam.up.set(0, 1, 0); A.cam.fov = mix(62, 54, e); A.cam.lookAt(cl); };
    await tween(5.5, (e, u) => { ck = u; S.pos.lerpVectors(p0, q, e); S.pitch = mix(pit0, -.62, e); P.expo.value = mix(1.55, 1.15, u); S.yaw = mix(y0, y0, e); S.pos.y += .0; }, eio); S.path.push(q.x, q.y, q.z);
    const bob = () => { S.pos.y = q.y + .06 * sin(gt * .9); }; tick = bob; beat(); await wait(.8); say(T.floor[0], 3.2); await wait(3.8); say(T.floor[1], 3.6); await wait(2.8); tip('Fenerini dibe bırak: tıkla'); let ok = false; onTap = () => ok = true; const lim = gt + 16; await until(() => ok || gt > lim); onTap = null; tip(''); shut();
    S.dropLamp = true; snd.bubbles(5, .03); await wait(1.7); const U = A.floorM.material.uniforms; U.uTouch.value.copy(A.W.uLan.value); beatLoud = .85; beat(); snd.lamp(6); snd.boom(.5); snd.mix({ gold: .42, goldD: .1 }, 5); let sp = 0; tick = dt => { bob(); sp += dt * (5 + sp * .35); U.uSpread.value = min(sp, 150); };
    await wait(5.2); beat(); run(() => ascend(sp));
  }
  async function ascend(sp) {
    state = 'rise'; document.body.classList.remove('parlak'); const U = A.floorM.material.uniforms, c0 = A.cam.position.clone(), DUR = 14, l0 = S.pos.clone(), W2 = A.W; const p = new V3(), l = new V3(), [fx, fz] = CEN(FLOOR); S.whaleT = 8; S.whaleFix = true; S.whaleY = -392; S.whaleA = .5; tween(3, u => S.lanI = mix(1.15, .8, u)); hud.className = 'on'; snd.rise(DUR); snd.mix({ lp: 7000, deep: .5, gold: .7, drone: .2 }, DUR); W2.uPC.value.setRGB(1, .62, .28); let k = 0; S.depthO = null;
    S.cine = (dt, t) => { const e = k < .0 ? 0 : k ** 2.7, y = mix(c0.y, -1.2, e), b = ss(0, .30, k), [cx, cz] = CEN(y); p.set(mix(c0.x, cx, b), y, mix(c0.z, cz, b)); const [dx, dz] = CEN(y - 26); l.set(mix(l0.x, dx, ss(.25, .6, k)), mix(l0.y, y - 26, ss(.2, .6, k)), mix(l0.z, dz, ss(.25, .6, k))); A.cam.position.copy(p); const a = .5 + k * 1.5; const dn = ss(.22, .5, k); A.cam.up.set(sin(a) * dn, 1 - dn, cos(a) * dn).normalize(); A.cam.fov = mix(54, 82, ss(.3, .95, k)); A.cam.lookAt(l); W2.uPulse.value.copy(p); W2.uPR.value = 16; W2.uPI.value = 1.5 * ss(.12, .3, k) * (1 - .7 * ss(.9, 1, k)); S.depthO = y; };
    tick = dt => { sp += dt * (5 + sp * .35); U.uSpread.value = min(sp, 150); }; P.shaft.value = .3; S.noBreath = true;
    tween(DUR, u => { k = u; P.expo.value = mix(1.15, 1.7, ss(.1, .4, u)); }); await wait(DUR - .55); P.fcol.value.setRGB(.55, .85, 1); await tween(.55, u => P.flash.value = u * u); run(reveal);
  }
  const lampPts = (k = 1) => { A.lost.forEach((l, i) => { MAP(LAMPS[i].x, LAMPS[i].y, LAMPS[i].z, t1); B.pts[i].set(t1.x, t1.y, t1.z, l.on ? .55 * k : 0); }); };
  const pathAt = f => { const n = S.path.length / 3 - 1, i = clamp(f, 0, n), a = Math.floor(i), b = min(n, a + 1), u = i - a; return MAP(mix(S.path[a * 3], S.path[b * 3], u), mix(S.path[a * 3 + 1], S.path[b * 3 + 1], u), mix(S.path[a * 3 + 2], S.path[b * 3 + 2], u), t2); };
  async function reveal() {
    state = 'reveal'; scene = 'B'; camB = B.cam; S.cine = null; NIGHT(); B.boat.visible = B.flame.visible = true; snd.splash(.8); snd.mix({ gold: 0, goldD: 0, drone: 0, deep: .05, wind: .05, sea: .16, cold: 0, rush: 0, lp: 16000 }, 1.2); P.wob.value = 0; P.shaft.value = 0; P.expo.value = 1.5; beatOn = false; hud.className = ''; if (S.path.length < 6) S.path = [0, 0, 0, 0, -300, 0, 0, -600, 0];
    lampPts(0); const c = B.cam; c.fov = 50; let tt = 0; const pe = pathAt(1e9).clone(), up = new V3();
    const K = [[0, .02, .008], [-3, 15, 13], [-10, 19, 30], [-9, 20, 45]].map(a => new V3(...a)), curve = new THREE.CatmullRomCurve3(K, false, 'centripetal'), LK = [[0, -.6, 0], [0, .5, -1.5], [0, 8, -6], [0, 14.2, -10]].map(a => new V3(...a)), lc = new THREE.CatmullRomCurve3(LK, false, 'centripetal');
    const T1 = 13.5, h0 = .013, h1 = 9.5, T2 = 12;
    tick = dt => {
      tt += dt; const u = clamp(tt / T1, 0, 1), g = u < .16 ? u * u / .32 : u - .08, h = h0 * (h1 / h0) ** clamp(g / .92, 0, 1), w = eq(clamp((tt - T1 * .90) / T2, 0, 1));
      const off = h * .10 * (1 - w); t1.set(off * .5, h, off); up.set(.45 * (1 - ss(.3, 1, u)), 0, -1).normalize();
      if (w > 0) { curve.getPoint(max(w, .0), t2); lc.getPoint(w, t3); const m = ss(0, .22, w); t1.lerp(t2, m); look.set(0, -.3 * ss(.1, 3, h), 0).lerp(t3, m); up.lerp(t2.set(0, 1, 0), ss(.02, .4, w)).normalize(); } else look.set(0, -.3 * ss(.1, 3, h), 0);
      c.position.copy(t1); c.up.copy(up); c.lookAt(look); c.near = clamp(h * .05, .0004, .4); c.far = 420; c.fov = mix(50, 49, w); c.updateProjectionMatrix();
      const cl = ss(.25, 3.2, h); setB({ uFog: .29 / (1 + h * 9) * (1 - ss(2, 8, h)), uVeil: .965 * (1 - ss(5, 9.5, h)), uClear: cl, uSea: 1 - ss(.3, 3, h), uDropI: ss(1.0, 9, h) * 1.7, uWarm: .60 + .22 * beatV, uKey: mix(.8, .85, cl) * mix(1, .75, w), uAmbK: mix(.7, .42, cl) }); B.W.uHaze.value.setRGB(mix(.012, .0030, cl), mix(.027, .0044, cl), mix(.046, .0095, cl)); B.mist.material.uniforms.uMi.value = 1 - ss(.7, 1, w) * .75 - .25 * cl; lampPts(ss(.15, 1.4, h)); B.pts[6].set(pe.x, pe.y, pe.z, 1.5 * ss(.10, 1.2, h)); B.flame.material.uniforms.uI.value = 1 - ss(.4, 2, h); B.boat.visible = h < 3;  B.W.uSkyC.value.setRGB(.0022, .0034, .008);
    };
    tween(1.5, u => P.flash.value = (1 - u) ** 2); await wait(7.5); snd.mix({ wind: .015, sea: .03, drone: .10, droneF: 160, deep: .12 }, 6); await wait(3.2); beatOn = true; beatLoud = .9; beat(); snd.boom(.55); hud.className = 'on'; hudT = 'bir damla'; await wait(4.2); snd.mix({ gold: .16, drone: .26 }, 8); await wait(6.8); beat(); snd.boom(.6); hud.className = ''; await wait(2.4);
    run(face);
  }
  async function face() {
    state = 'face'; const c = B.cam, p0 = c.position.clone(), l0 = look.clone(), f0 = c.fov, p1 = new V3(-6.5, 19, 42), l1 = new V3(0, 14.8, -10); let u = 0; const tot = T.god.reduce((a, x) => a + x[1], 0) + 1; hudT = null;
    tick = dt => { u = min(1, u + dt / tot); const e = eio(u); c.position.lerpVectors(p0, p1, e); look.lerpVectors(l0, l1, e); c.up.set(0, 1, 0); c.fov = mix(f0, 46.5, e); c.lookAt(look); c.updateProjectionMatrix(); setB({ uWarm: .60 + .22 * beatV }); };
    snd.ney(400, 6, .12, 3); snd.ney(150, 8, .12, 11); for (const [s, d] of T.god) { say(s, d - .6, '', 'yan'); await wait(d); } await wait(.8); run(eyeDive);
  }
  const E = B.eyeW[0].clone().add(B.eyeW[1]).multiplyScalar(.5), povDir = E.clone().normalize();
  function setPov(d, sway = 0) { const c = B.pov; c.position.copy(povDir).multiplyScalar(d); c.position.x += sway; c.position.y -= .3; c.up.set(0, 1, 0); c.lookAt(sway * .3, -.35, 0); c.near = .1; c.updateProjectionMatrix(); c.updateMatrixWorld(); B.eyeU.uPVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }
  let povOn = false;
  async function eyeDive() {
    state = 'eye'; const c = B.cam, p0 = c.position.clone(), l0 = look.clone(), f0 = c.fov, e = B.eyeW[1], n = B.eyeN; B.pov.fov = 62; setPov(22); povOn = true; tween(3, u => B.eyeU.uOpen.value = u); B.pts[6].w = 1.5; wait(1.2).then(() => say(T.eye, 5)); snd.mix({ gold: .05, drone: .2, wind: 0, sea: 0 }, 4); snd.ney(0, 7, .14, 1); snd.rise(7.5);
    const dd = e.clone().negate().normalize().lerp(n, .45).normalize(), p1 = e.clone().addScaledVector(dd, 1.9), mid = e.clone().addScaledVector(n, 17), e2 = e.clone().addScaledVector(dd, .9); tick = null;
    await tween(8, (_, u) => { const a = eq(u); t1.lerpVectors(p0, mid, a); t2.lerpVectors(mid, p1, a); c.position.lerpVectors(t1, t2, a); look.lerpVectors(l0, e2, eio(min(1, a * 1.4))); c.up.set(0, 1, 0); c.fov = mix(f0, 26, a); c.near = .05; c.lookAt(look); c.updateProjectionMatrix(); P.fade.value = 1 - ss(.93, 1, u); }); povOn = false; run(povScene);
  }
  const ft = { x: 0, y: 3, z: 0, on: 0, press: 0 };
  function fingerTick(dt, show) { ft.on = mix(ft.on, show ? 1 : 0, 1 - exp(-dt * 1.6)); B.fing.visible = ft.on > .02; const c = B.pov; t1.set(inp.seen ? inp.x : .3, inp.seen ? inp.y : -.2, .5).unproject(c).sub(c.position).normalize(); const k = (1.0 - c.position.y) / t1.y; let x = clamp(c.position.x + t1.x * k, -4.5, 4.5), z = clamp(c.position.z + t1.z * k, -4, 4); if (ft.press > 0) { const r = hypot(x, z), m = min(1, 1.0 / max(r, .001)); x *= m; z *= m; } const s = 1 - exp(-dt * 6); ft.x = mix(ft.x, x, s); ft.z = mix(ft.z, z, s); const y = mix(9, 1.15 + .06 * sin(gt * 1.3), ft.on), dy = -.10 - (ft.x ** 2 + ft.z ** 2) * .13; B.fing.position.set(ft.x + (1 - ft.on) * -7, mix(y, dy, ft.press), ft.z - (1 - ft.on) * 5); }
  async function povScene() {
    state = 'pov'; camB = B.pov; hud.className = ''; NIGHT(); shut(); setB({ uFog: 0, uVeil: 0, uClear: 1, uSea: 0, uDropI: .8, uWarm: 0, uKey: .42, uAmbK: .55 }); B.W.uHaze.value.setRGB(.003, .0044, .0095); B.mist.visible = B.bodyG.visible = B.boat.visible = B.flame.visible = false; B.W.uMoon.value.set(-.55, .62, .45).normalize(); shDirty = 2; P.expo.value = 1.45; P.vig.value = .85; beatLoud = .35; ft.on = 0; ft.press = 0;
    let d = 15, f = 0, on = 1, fingerShow = false; const bi = S.blackIdx || Math.floor(S.path.length / 3 * .7), end = S.path.length / 3 - 1; B.pov.fov = 40;
    const setPts = dt => { lampPts(.8 * ss(-1, 1, 0)); A.lost.forEach((l, i) => { const seen = l.on && pathAt(f).y < MAP(0, LAMPS[i].y, 0, t1).y; B.pts[i].w = seen ? .28 : 0; }); const q = pathAt(f); B.pts[6].set(q.x, q.y, q.z, 2.6 * on * (.92 + .08 * sin(gt * 13))); for (let i = 7; i < 26; i++) { const r = pathAt(max(0, f - (i - 6) * 6)); B.pts[i].set(r.x, r.y, r.z, f - (i - 6) * 6 > 0 ? .20 * on * (1 - (i - 7) / 19) : 0); } };
    tick = dt => { d = mix(d, 9.6, 1 - exp(-dt * .35)); setPov(d, .12 * sin(gt * .23)); setPts(dt); fingerTick(dt, fingerShow); };
    snd.mix({ gold: 0, drone: .12, droneF: 170, deep: .1 }, 3); tween(2.5, u => P.fade.value = u, eio); await wait(1.8); say(T.pov[0], 5); snd.ney(700, 4, .10, .5);
    await tween(11, u => f = u * bi, u => u * (1.6 - .6 * u)); snd.gutter(); await tween(2.4, (e, u) => on = (1 - u) * (.5 + .5 * Math.sign(sin(gt * 33) + sin(gt * 49)))); on = 0; snd.mix({ drone: 0, deep: .03 }, 2); beatOn = false; await wait(2.2); say(T.pov[1], 3.5); await wait(3.4); fingerShow = true; let ok = false; onTap = () => ok = true; await wait(3.6); if (!ok) { say(T.pov[2], 0, '', 'soft'); } const lim = gt + 30; await until(() => ok || gt > lim); onTap = null; shut();
    await tween(1.0, u => ft.press = u, u => u * u); B.dU.uRip.value.set(ft.x, ft.z, 0, 1); snd.bubbles(6, .04); snd.boom(.5); snd.mix({ gold: .5, goldD: .16 }, 3); snd.bell(1200, .12); snd.bell(1586, .09, .6);
    tween(1.6, u => setB({ uFlood: u * .9, uWarm: u }), eio); await wait(1.5); P.fcol.value.setRGB(1, .72, .35); await tween(.7, u => P.flash.value = u * .95, eio);
    // aynı an, içeriden
    const keep = tick; scene = 'A'; tick = null; S.noRec = true; S.auto = 1; S.sinkMul = .12; S.lanI = 0; S.lanTone = 1; S.dropLamp = false; S.noBreath = true; A.W.uPI.value = 0; A.floorM.material.uniforms.uSpread.value = 0; S.pos.copy(S.blackPos || t1.set(...S.path.slice(bi * 3, bi * 3 + 3))); S.pitch = -.9; A.resetRope(); S.cine = goldCam(); P.wob.value = calm ? 0 : 1; P.expo.value = 1.55; const g = A.W.uGold.value; g.set(S.pos.x - .8, S.pos.z - 1.0, S.pos.y + 11, 1.0); placeFinger(.34);
    tween(1.6, u => P.flash.value = .95 * (1 - u), eio); tween(5, u => { g.z = mix(S.blackPos.y + 12, S.blackPos.y + 7.5, u); placeFinger(.34); }, eio); await wait(2.3); tween(1.8, u => S.lanI = 1.0 * u, eio); A.pulse(A.W.uLan.value, .35, [1, .62, .25]); snd.lamp(4); await wait(1.2); say(T.you, 4); await wait(5.2); P.fcol.value.setRGB(1, .72, .35); await tween(1, u => P.flash.value = u * .8, eio);
    scene = 'B'; S.cine = null; A.finger.visible = false; P.wob.value = 0; P.expo.value = 1.45; tick = keep; on = 1; f = bi; tween(2, u => P.flash.value = .8 * (1 - u), eio); tween(4, u => ft.press = 1 - u, eio); wait(2.5).then(() => fingerShow = false); beatOn = true; beatLoud = .5; beat(); snd.phrase(1.45, .19); tween(9, u => setB({ uFlood: .9 - .8 * u }));
    await tween(9.5, u => f = mix(bi, end, u), eio); on = 1.3; beat(); snd.boom(.4); await tween(4, u => setB({ uGoldK: 3 + 16 * u })); await wait(1.5);
    run(() => still(d, f));
  }
  async function still(d, f) {
    state = 'still'; let yr = 0, held = 0, trem = 0, cd = 0, go = false, sp = 0; const sl = new THREE.Vector2(), sv = new THREE.Vector2(), hue = new THREE.Color(); let lx = inp.x, ly = inp.y, ma = 0, storm = 0; B.pov.fov = 40; const S0 = B.W.uMoon.value.clone(), ax = new V3(.25, .80, -.55).normalize(); let rot = 0, fin = 0;
    say(T.still[0], 3.4); snd.mix({ gold: .22, goldD: .04, drone: .18, deep: .06 }, 4);
    tick = dt => {
      const q = pathAt(1e9); for (let i = 7; i < 26; i++) B.pts[i].w *= exp(-dt); B.pts[6].set(q.x, q.y, q.z, 1.9 + 1.2 * beatV); fingerTick(dt, false);
      const mvx = inp.x - lx, mvy = inp.y - ly; lx = inp.x; ly = inp.y; const v = dt > 0 ? hypot(mvx, mvy) / dt : 0; ma = mix(ma, v, 1 - exp(-dt * 9)); sv.x += (mvx * 2.4 - sl.x * 60 * dt) ; sv.y += (-mvy * 2.4 - sl.y * 60 * dt); sv.multiplyScalar(exp(-dt * 1.1)); sl.addScaledVector(sv, dt * 5).clampLength(0, .5); B.dU.uSl.value.copy(sl); storm = max(storm * exp(-dt * .7), min(1, sl.length() * 2.2)); B.dU.uStorm.value = storm; B.dU.uSea.value = .10 + .35 * storm; cd -= dt;
      if (go && !fin) { if (ma > .55 && cd <= 0) { cd = 3.4; trem++; held = 0; say(T.shake[(trem - 1) % T.shake.length], 2.8); snd.splash(.28); snd.boom(.5); snd.mix({ sea: .4, wind: .12, gold: .02 }, .4); wait(2.4).then(() => snd.mix({ sea: .02, wind: 0, gold: .22 }, 3)); } held = ma > .3 ? 0 : held + dt; sp = mix(sp, held > 1.2 ? 1 : 0, 1 - exp(-dt * .9)); yr = min(1000, yr + dt * sp * (6 + yr * .13 + 10 * min(1, yr / 200))); hudT = Math.max(1, Math.round(yr)) + '. yıl'; }
      rot += dt * sp * 1.15; B.sU.uRot.value = rot * .42; B.sU.uTrail.value = mix(B.sU.uTrail.value, sp * .8, 1 - exp(-dt)); t1.copy(S0).applyAxisAngle(ax, rot * 1.6); const day = ss(-.05, .45, t1.y); if (t1.y < .06) { t1.y = .06; t1.normalize(); } B.W.uMoon.value.copy(t1); hue.setRGB(mix(.55, 1.25, day * sp), mix(.75, .95, day * sp), mix(1, .62, day * sp)); B.W.uMoonC.value.copy(hue).multiplyScalar(mix(.12, 1, day)); if (sp > .01) shDirty = max(shDirty, 1);
      setPov(d + fin * 0, .12 * sin(gt * .23)); B.pov.rotateZ(sl.x * .05); B.pov.updateMatrixWorld();
    };
    await wait(4); say(T.still[1], 4.2); await wait(3.4); lx = inp.x; ly = inp.y; ma = 0; hudT = '1. yıl'; hud.className = 'on'; go = true; snd.phrase(3.6, .10, .5);
    await until(() => yr >= 1000); fin = 1; hud.className = ''; hudT = null; tween(5, u => sp = 1 - u); snd.mix({ gold: .3 }, 3); await wait(1.5); say(T.end(trem), 7.5); await wait(8.6); cy.n = (cy.n || 0) + 1; cy.s = trem; store.set(cy);
    run(() => again(d));
  }
  async function again(d) {
    state = 'again'; const pv = B.pov, c = B.cam, p0 = pv.position.clone(), M = B.W.uMoon.value.clone(), C0 = B.W.uMoonC.value.clone(), t0 = B.pts[6].clone(); B.dU.uSl.value.set(0, 0); let k = 0; snd.bell(700, .10); B.boat.visible = B.flame.visible = true; B.pts[8].set(0, -.03, 0, 0);
    tick = dt => { }; tween(2.5, u => { B.pts[8].w = u * .5; B.sU.uTrail.value *= .97; }); wait(.8).then(() => say(T.last, 5)); await wait(3.4); snd.mix({ gold: .05, drone: .08, sea: .2, wind: .03, deep: .1 }, 8); camB = c; Object.assign(titleCam, { a: 0, yaw: 0, pit: .15, h: .0042, r: .0165, fov: 52 }); camTitle(); const pT = c.position.clone(), qT = c.quaternion.clone(), qP = pv.quaternion.clone(), nM = new V3(-.70, .235, -.66).normalize(); B.mist.visible = true;
    const L0 = p0.length(), L1 = pT.length(), dA = p0.clone().normalize(), dB = pT.clone().normalize(); B.bodyG.visible = true;
    await tween(11, (_, u) => { const e = eio(u), L = L0 * (L1 / L0) ** e, m = ss(.45, 1, u); t1.lerpVectors(dA, dB, ss(.55, 1, u)).normalize(); c.position.copy(t1).multiplyScalar(L); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.quaternion.slerp(qT, ss(.62, 1, u)); c.fov = mix(40, 52, e); c.near = clamp(L * .05, .0006, .4); c.far = 420; c.updateProjectionMatrix(); const cl = ss(.25, 3.2, L); setB({ uClear: cl, uSea: 1 - cl, uFog: .29 / (1 + L * 9), uVeil: .965 * ss(9, 1, L), uDropI: .9 * ss(.6, 8, L), uFlood: .1 * cl, uWarm: cl * .5, uGoldK: 19 * ss(.5, 4, L), uTrail: 0, uStorm: 0, uKey: mix(.8, 1, cl), uAmbK: mix(.7, 1, cl) }); B.mist.material.uniforms.uMi.value = 1 - cl; for (let i = 0; i < 26; i++) B.pts[i].w *= .985; B.flame.material.uniforms.uI.value = 1 - ss(1, 6, L); B.W.uMoon.value.lerpVectors(M, nM, e).normalize(); B.W.uMoonC.value.lerpColors(C0, new THREE.Color().setRGB(.55, .75, 1), e); B.W.uHaze.value.setRGB(mix(.012, .0030, cl), mix(.027, .0044, cl), mix(.046, .0095, cl)); B.sU.uRot.value *= .97; shDirty = 1; P.expo.value = 1.5; });
    B.sU.uRot.value = 0; run(() => title(false));
  }
  // ---------- döngü
  let hudT = null; const sv2 = new V3();
  function step(dt) {
    gt += dt; const g0 = gen;
    for (const w of waits.slice()) if (w.g === gen && (w.f ? w.f() : gt >= w.t)) { waits.splice(waits.indexOf(w), 1); w.r(); }
    for (const w of tweens.slice()) if (w.g === gen && w.h()) { tweens.splice(tweens.indexOf(w), 1); w.r(); }
    beatT += dt; if (beatT > 10) beat(); const bb = x => x < 0 ? 0 : min(1, x * 14) * exp(-x * 3.2); beatV = beatOn ? min(1, bb(beatT) + .75 * bb(beatT - .62)) : 0; A.W.uBeat.value = beatV; B.W.uBeat.value = beatV;
    tick?.(dt); if (scene === 'A') { A.update(dt, gt, ctl(), ev); const y = S.cine && state === 'rise' ? S.depthO : S.pos.y; hud.textContent = Math.max(0, Math.round(-y * 10)).toLocaleString('tr-TR') + ' kulaç'; } else { B.update(dt, gt); if (hudT) hud.textContent = hudT; }
  }
  function draw() {
    P.time.value = gt % 100; const c = scene === 'A' ? A.cam : camB, px = .5 * H / Math.tan(c.fov * PI / 360); R.info.reset();
    if (scene === 'A') { A.setPx(px); sv2.copy(A.W.uLan.value).project(c); P.sun.value.set(sv2.x * .5 + .5, sv2.y * .5 + .5); P.ab.value = .010; post.render(A.scene, c); }
    else { B.sU.uPx.value = px; if (shDirty > 0) { B.shadows(R); shDirty--; } if (povOn) { const v = [B.bodyG.visible, B.mist.visible]; B.bodyG.visible = B.mist.visible = false; B.useCam(B.pov); R.setRenderTarget(povRT); R.clear(); R.render(B.scene, B.pov); [B.bodyG.visible, B.mist.visible] = v; } c.updateMatrixWorld(); B.useCam(c); P.ab.value = .005; post.render(B.scene, c); }
  }
  let last = 0, man = false;
  function loop(now) {
    requestAnimationFrame(loop); if (man) return; const raw = now - last; last = now; const dt = clamp(raw / 1000, 0, .05); step(dt); draw();
    if (raw < 400 && raw > 0) { Q.f.push(raw); Q.t = (Q.t || 0) + raw; if (Q.t > 1700) { const m = Q.f.sort((x, y) => x - y)[Q.f.length * .55 | 0]; Q.f = []; Q.t = 0; const k = Q.k;
      if (m > 19.5) { if (Q.up) Q.max = Q.k * .9; Q.k = max(.5, Q.k * (m > 30 ? .72 : .87)); Q.good = 0; Q.up = false; } else if (++Q.good > 5 && Q.k < Q.max) { Q.k = min(Q.max, Q.k / .87); Q.good = 0; Q.up = true; }
      if (k !== Q.k) { Q.samples = Q.k < .75 ? 2 : 4; resize(); } } } else { Q.f = []; Q.t = 0; }
  }
  // gölgelendiricileri önceden derle
  const vis = []; for (const s of [A.scene, B.scene]) s.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } }); R.compile(A.scene, A.cam); R.compile(B.scene, B.cam); vis.forEach(o => o.visible = false); await frame();
  A.reset(); A.update(.016, 0, { x: 0, y: 0 }, ev); A.setPx(500); post.render(A.scene, A.cam); await frame(); B.shadows(R); setPov(20); post.render(B.scene, B.pov); await frame();
  $('#load').className = 'off'; run(() => title(true)); requestAnimationFrame(t => { last = t; loop(t); });
  if (location.hash.startsWith('#dbg')) window.__k = {
    A, B, S, P, Q, R, inp, snd, cy, T, get state() { return state; }, get gt() { return gt; }, get W() { return [W, H]; }, manual(b) { man = b; }, draw,
    async run(sec, h = 1 / 30) { man = true; for (let i = 0; i < sec / h; i++) { step(h); await null; await null; await null; await null; } draw(); },
    tap, begin, go(n, y) { $('#ui').className = ''; P.fade.value = 1; P.flash.value = 0; const F = { title: () => title(true), intro, plunge, blackout, landing, reveal, face, eyeDive, povScene, again: () => again(8.6), still: () => still(8.6, 0), ascend: () => ascend(60) }; if (n === 'dive') { enterDive(); if (y) { const [x, z] = CEN(y); S.pos.set(x, y, z); S.camP.set(x, y + 1, z + 5); A.resetRope(); A.lost.forEach((l, i) => { if (l.p.y > y) { l.on = true; l.lit = 1; } }); S.next = A.lost.findIndex(l => !l.on); if (S.next < 0) S.next = 9; } } else run(F[n]); }, fakePath() { S.path = []; for (let i = 0; i < 400; i++) { const y = -600 * i / 399, [x, z] = CEN(y); S.path.push(x + 9 * sin(i * .06), y, z + 9 * cos(i * .05)); } S.blackIdx = 312; { const y = S.path[937], [x, z] = CEN(y); S.blackPos = new V3(x, y, z); } A.lost.forEach(l => { l.on = true; l.lit = 1; }); }
  };
})();
