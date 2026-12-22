import * as THREE from 'three';
import { U, C } from './shade.js';
import { buildStage } from './stage.js';
import { Audio } from './audio.js';
import { CC, height } from './city.js';
import { clamp, lerp, ss, damp } from './util.js';

const $ = s => document.querySelector(s), V3 = (x, y, z) => new THREE.Vector3(x, y, z), qp = new URLSearchParams(location.search);
const show = (s, on) => { const e = $(s); e.style.opacity = on ? 1 : 0; return e; };

async function boot() {
  const S = buildStage($('#c'), qp.has('debug')), { cam, cat, city, pt, moths, mouse, hl } = S, A = new Audio();
  const G = { mode: 'title', S: .55, L: 0, fail: false, tod: 0, todT: 0, lit: .82, litT: .82, time: 0, hour: 0, min: 0, minV: 0, down: false, pet: 0, purr: 0, shake: 0, roll: 0, notes: 0, petDist: 0, best: 0, eye: [0, 0], eyeT: [0, 0], pupil: .1, pupilT: .1, gaze: V3(0, 0, 1), lid: 0, lidT: 0, lidV: 1, fade: 0, fadeT: 1, still: 0, move: 0, lampA: 1, lampAT: 1, tilt: 1, rad: 0, reveal: 0, revealT: 0, refl: 0, reflT: 0, headUp: 0, headUpT: 0, pawT: 0, pawP: 0, breath: 0, hush: 0, clicks: [] };
  const say$ = $('#say'), hint$ = $('#hint');

  /* ---- zaman ve hikâye akışı ---- */
  const FAIL = Symbol(), waiters = new Set();
  const until = f => new Promise((ok, no) => waiters.add({ f, ok, no })), wait = s => { const e = G.time + s; return until(() => G.time >= e); };
  const abort = () => { for (const w of [...waiters]) { waiters.delete(w); w.no(FAIL); } };
  let sayId = 0; const say = async (t, d, quiet) => { const id = ++sayId; say$.style.opacity = 0; await wait(.22); if (id !== sayId) return; say$.textContent = t; say$.style.opacity = 1; if (!quiet) A.radio(t.length / 4 | 0); await wait(d || 1.5 + t.length * .058); if (id === sayId) say$.style.opacity = 0; };
  const hint = t => { if (t) hint$.textContent = t; hint$.style.opacity = t ? 1 : 0; };
  let nagT = 0; const nag = t => { if (G.time < nagT || G.mode !== 'play') return; nagT = G.time + 9; say(t).catch(() => { }); };

  /* ---- kamera ---- */
  const hC = height(1.2, 1), SH = {
    title: { p: V3(2.5, height(1.2, 2.55) + .95, 8.9), t: V3(1.0, height(1.2, 2.55) + 1.42, 0), f: 40, asp: 1.6 },
    game: { p: V3(-1.8, 11.2, 37), t: V3(.9, 6.5, 1), f: 32 },
    town: { p: V3(-.2, 17, 21), t: V3(.9, 7.6, 0), f: 33 },
    clock: { p: V3(-2.6, 15.2, 19), t: V3(-.6, 8.4, 0), f: 33 },
    face: { p: V3(-6.5, 9.5, 29), t: V3(-2.5, 4.4, 4), f: 33 },
  };
  const cur = { p: SH.title.p.clone(), t: SH.title.t.clone(), f: SH.title.f }; let shot = SH.title, from = null, k = 1, kd = 1, onEase = null;
  const fly = (s, d) => { from = { p: cur.p.clone(), t: cur.t.clone(), f: cur.f }; shot = s; k = 0; kd = d; return until(() => k >= 1); };
  const par = new THREE.Vector2(), tmp = V3(), tmp2 = V3();
  function camera(dt) {
    if (k < 1) { k = Math.min(1, k + dt / kd); const e = k * k * k * (k * (6 * k - 15) + 10); cur.p.lerpVectors(from.p, shot.p, e); if (shot.arc) cur.p.y += Math.sin(e * Math.PI) * shot.arc; cur.t.lerpVectors(from.t, shot.t, e); cur.f = lerp(from.f, shot.f, e); } else { cur.p.copy(shot.p); cur.t.copy(shot.t); cur.f = shot.f; }
    par.x = damp(par.x, ptr.x, 2, dt); par.y = damp(par.y, ptr.y, 2, dt); const asp = S.W / S.H, z = Math.max(1, (shot.asp || 1.5) / asp); if (!G.pawP) U.uFar.value = .15 / (z * z); const am = shot.par ?? 1, D = cur.p.distanceTo(cur.t);
    tmp.subVectors(cur.p, cur.t).multiplyScalar(z); const a = -par.x * .05 * am + Math.sin(G.time * .11) * .012 * (shot.drift ?? 1); tmp.applyAxisAngle(tmp2.set(0, 1, 0), a); tmp.y -= par.y * D * .025 * am; cam.position.copy(cur.t).add(tmp);
    if (G.shake > .001) { cam.position.x += Math.sin(G.time * 47) * G.shake * .16; cam.position.y += Math.sin(G.time * 53 + 1) * G.shake * .16; } cam.fov = cur.f; cam.lookAt(cur.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  /* ---- imleç = fener ---- */
  const ptr = new THREE.Vector2(.1, -.1), ray = new THREE.Raycaster(), lamp = V3(0, 9, 8), hit = V3(), prev = V3(), vel = V3(); let lampD = 20, hitPart = null, had = false, pxMove = 0; const last = [0, 0];
  const cv = $('#c'); const mv = e => { ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); pxMove += Math.hypot(e.clientX - last[0], e.clientY - last[1]); last[0] = e.clientX; last[1] = e.clientY; };
  addEventListener('pointermove', mv); cv.addEventListener('pointerdown', e => { mv(e); pxMove = 0; if (e.button) return; G.down = true; had = false; G.clicks.push([e.clientX, e.clientY]); }); const upF = () => { G.down = false; }; addEventListener('pointerup', upF); addEventListener('pointercancel', upF); addEventListener('blur', upF); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') $('#mute').click(); });
  const scr = P => { tmp.copy(P).project(cam); return [(tmp.x * .5 + .5) * S.W, (.5 - tmp.y * .5) * S.H, tmp.z]; };
  const nearPx = (P, x, y) => { const q = scr(P); return Math.hypot(q[0] - x, q[1] - y); };
  function pointer(dt) {
    ray.setFromCamera(ptr, cam); const o = ray.ray.origin, d = ray.ray.direction, h = cat.pick(o, d); let t;
    if (h) { t = h.t; hitPart = h.part; hit.copy(o).addScaledVector(d, t); } else { hitPart = null; tmp.set(0, 5, 4).sub(o); t = clamp(tmp.dot(d), 3, 60); hit.copy(o).addScaledVector(d, t); }
    const want = Math.max(1.2, t - (G.mode === 'final' ? 2.1 : 1)); lampD = Math.abs(lampD - want) > 30 ? want : damp(lampD, want, 13, dt); lamp.copy(o).addScaledVector(d, lampD);
    const sp = pxMove / Math.max(dt, .001) / S.H; pxMove = 0; G.move = damp(G.move, sp, sp > G.move ? 30 : 5, dt);
  }

  /* ---- okşama ---- */
  function petting(dt) {
    let good = 0; if (G.down && hitPart && (G.mode === 'play' || G.mode === 'after')) {
      if (had) { tmp.subVectors(hit, prev).divideScalar(Math.max(dt, .004)); vel.lerp(tmp, 1 - Math.exp(-dt * 16)); const sp = vel.length(); if (sp > .7 && sp < 90) { const { D } = cat.dirAt(hitPart, hit), al = vel.dot(D) / sp; const fast = ss(17, 30, sp); good = ss(.7, 2.2, sp) * (1 - fast) * (al > -.25 ? 1 : 0); if (G.mode === 'play') { if (fast > .5) { G.S -= dt * .11; G.rough = (G.rough || 0) + dt; if (G.rough > .7) { nag('Yavaş. Acelen olduğunu anlıyor.'); G.rough = 0; } } else if (al < -.45) { G.S -= dt * .05; G.anti = (G.anti || 0) + dt; if (G.anti > 1.1) { nag('Tüyün tersine gidiyorsun. Baştan kuyruğa.'); G.anti = 0; } } else { G.anti = 0; } }
          tmp2.copy(vel).divideScalar(sp); S.comb.stamp(hit.x, hit.z, tmp2.x * .85, tmp2.z * .85, clamp(dt * 13), good * .9); G.S += dt * .072 * good; G.petDist += sp * dt * good; if (G.petDist > 1.9) { G.petDist = 0; const m = A.next(1, 1 - G.S); G.notes++; for (let i = 0; i < 2; i++) pt.add({ x: hit.x, y: hit.y + .3, z: hit.z, vx: (Math.random() - .5) * .8, vy: .9 + Math.random() * .8, vz: (Math.random() - .5) * .5, s: i ? .16 : .75, k: i ? 0 : 1, r: 1.5, g: .85, b: .35, a: .85, life: 1.9 }); } } }
      prev.copy(hit); had = true;
    } else { had = false; vel.multiplyScalar(.8); }
    G.pet = damp(G.pet, good, good > G.pet ? 8 : 1.6, dt);
  }

  /* ---- tüy dalgaları ---- */
  let ripI = 0; const ripple = (P, a, col = '#ff9a45', snd) => { const i = ripI++ % 6; U.uRip.value[i].set(P.x, P.y, P.z, 0); U.uRipA.value[i] = a; U.uRipC.value[i].copy(C(col)); city.st.ripple.push({ x: P.x, z: P.z, t: 0, a }); };
  const rings = (P, col, s = .4, grow = 2.4, life = 1.3) => pt.add({ x: P.x, y: P.y, z: P.z, k: 2, s, grow, life, r: col[0], g: col[1], b: col[2], a: 1 });
  const jolt = a => { G.shake = Math.max(G.shake, a); for (const p of city.props) if (!p.free && !p.fix) p.hop = .05 * a; };
  const flick = (i, a = 1) => { cat.ears[i].userData.fl = a; };

  /* ---- olaylar ---- */
  const evs = new Set(); const sleepy = (d) => { if (G.mode === 'play') G.S -= d; };
  const NO = { bark: ['kopek', 'Köpek. Onu da sustur.'], party: ['parti'], hammer: ['tadilat'], horn: ['tram'], rooster: ['horoz'] };
  function noise(kind, src) { // src: şehirdeki nesne
    const e = { kind, src, n: 0, t: .1, done: false, top: () => city.topOf(src, src.type === 'ev' ? (src.H || .5) + .35 : .35) };
    e.up = dt => { e.t -= dt; if (e.t <= 0) { e.t = kind === 'hammer' ? 1.5 : kind === 'party' ? 1.25 : 1.9; A[kind](e.n++); const P = e.top(); ripple(P, .75); rings(P, [2.6, 1, .3]); src.hop = .12; sleepy(.042); flick(Math.random() * 2 | 0, .7); } };
    e.click = (x, y) => { const q = scr(e.top()), r = Math.max(58, S.H * .075); if (Math.hypot(q[0] - x, q[1] - y) > r) return false; e.done = true; A.hush(); rings(e.top(), [.5, .9, 2], 2.2, -1.6, .7); for (let i = 0; i < 6; i++) pt.add({ ...e.top(), vx: Math.random() - .5, vy: .6 + Math.random(), vz: 0, s: .2, r: .5, g: .8, b: 1.6, life: 1.2 }); return true; }; e.pos = e.top; evs.add(e); return e;
  }
  function moth(i) {
    const m = moths[i], e = { p: V3(13 - i * 3, 12 + i, 9), v: V3(), t: 0, bite: 1, done: false, i, m, ph: i * 2 }; m.g.visible = true;
    e.up = dt => {
      e.t += dt; const tw = city.topOf(city.tower, 2.35).applyMatrix4(cat.body.matrixWorld), ear = tmp2.set(.2, 2.7, .5).applyMatrix4(cat.ears[1].matrixWorld).clone();
      if (e.home) { const a = G.time * 2.4 + e.ph; e.p.set(tw.x + Math.cos(a) * .85, tw.y + Math.sin(a * 1.7) * .3, tw.z + Math.sin(a) * .85); }
      else { const dl = e.p.distanceTo(lamp), dc = nearPx(e.p, last[0], last[1]) / S.H; const caught = dl < 5.5 || dc < .11; e.love = damp(e.love || 0, caught && G.move < 2.2 ? 1 : 0, caught ? 4 : 1, dt); e.gate = e.love > .3 && nearPx(tw, last[0], last[1]) < S.H * .11; tmp.copy(ear).lerp(e.gate ? tw : lamp, ss(.2, .6, e.love)).sub(e.p); const l = tmp.length(); e.v.addScaledVector(tmp.multiplyScalar(1 / (l + .1)), dt * lerp(5, 26, e.love)); e.v.x += Math.sin(e.t * 5.3 + e.ph) * dt * 9; e.v.y += Math.cos(e.t * 6.7 + e.ph) * dt * 9; e.v.z += Math.sin(e.t * 4.1) * dt * 5; e.v.multiplyScalar(Math.exp(-dt * lerp(1.7, 3.2, e.love))); e.p.addScaledVector(e.v, dt); const g = cat.dist(e.p.x, e.p.y, e.p.z)[0]; if (g < .5) { e.v.y += dt * 40 * (.5 - g); e.p.y += (.5 - g) * dt * 5; }
        if (e.p.distanceTo(ear) < 1.5) { e.bite -= dt; if (e.bite < 0) { e.bite = 1.1; flick(1, 1.3); sleepy(.075); ripple(ear, .5, '#9fb4ff'); A.mrrp(.13); } }
        if (e.p.distanceTo(tw) < 1.7 || (e.gate && nearPx(e.p, ...scr(tw)) < S.H * .05)) { e.home = true; e.done = true; A.twinkle(); rings(tw, [2.4, 1.6, .6], .5, 3, 1.1); } }
      m.g.position.copy(e.p); m.g.rotation.set(.3 + Math.sin(e.t * 3) * .3, Math.atan2(e.v.x, e.v.z), Math.sin(e.t * 7) * .3); m.flap(G.time * (e.home ? .8 : 1) + i);
    }; e.pos = () => e.p; evs.add(e); e.keep = true; return e;
  }
  function itch(x, z) {
    const e = { x, z, need: 26, got: 0, t: 11, n: 0, done: false, pr: V3() }; const P = () => V3(x, height(x, z), z).applyMatrix4(cat.body.matrixWorld);
    e.up = dt => { const p = P(); e.t -= dt; e.n -= dt; if (e.n < 0) { e.n = .62; ripple(p, .42, '#ff5a3a'); rings(p, [3, .5, .25], 2.8, -2.2, .8); U.uTail.value.w = 1; } if (G.down && hitPart && hit.distanceTo(p) < 2.1) { const d = e.pr.distanceTo(hit); if (d < 5) { e.got += d; G.S += d * .0012; e.sc = (e.sc || 0) + d; if (e.sc > .8) { e.sc = 0; A.scratch(1); pt.add({ ...hit, vx: Math.random() * 2 - 1, vy: 1.5, vz: 1, s: .13, r: 1.6, g: .7, b: .25, life: .7 }); } } } e.pr.copy(hit); if (e.got > e.need) { e.done = true; e.ok = true; A.twinkle(81); rings(p, [1.6, 1.2, .5], .6, 3.4, 1); G.S = Math.min(1, G.S + .1); } else if (e.t < 0) { e.done = true; sleepy(.3); jolt(1.1); A.boom(); ripple(p, 1.5, '#ff5a3a'); G.kick = 1; } }; e.pos = P; e.need && (e.isItch = 1); evs.add(e); return e;
  }
  const nose = () => tmp.set(0, -.3, 4).applyMatrix4(cat.head.matrixWorld).clone();
  function fluff(o = {}) {
    const n0 = nose(), e = { done: false }, q = pt.add({ x: n0.x + 9 + Math.random() * 9, y: n0.y + 3 + Math.random() * 7, z: n0.z + 1 + Math.random() * 4, s: .8, k: 3, r: 1, g: .95, b: .85, a: .95, hold: 1, life: 60, ph: Math.random() * 9 });
    e.up = dt => { const n = nose(); tmp2.set(n.x - q.x, n.y - q.y, n.z - q.z); const l = tmp2.length(); tmp2.divideScalar(l); if (e.away) { q.vy += dt * 1.5; q.a -= dt * .5; if (q.a <= 0) { q.t = 99; e.done = true; } return; } const inh = Math.max(0, G.breath), sp = (.75 + (l < 7 ? inh * 2.4 : .5)); q.vx = damp(q.vx, tmp2.x * sp + Math.sin(G.time * 1.3 + q.ph) * .5, 1.6, dt); q.vy = damp(q.vy, tmp2.y * sp + Math.cos(G.time * 1.7 + q.ph) * .4, 1.6, dt); q.vz = damp(q.vz, tmp2.z * sp, 1.6, dt); if (nearPx(q, last[0], last[1]) < Math.max(40, S.H * .055)) { e.away = true; e.ok = true; A.pop(); q.vx = (Math.random() - .1) * 5; q.vy = 3; q.vz = 2; } else if (l < .75) { q.t = 99; e.done = true; G.tickle = (G.tickle || 0) + 1; if (G.tickle % 2) { A.sniff(0); sleepy(.1); G.wrink = 1; nag('Burnu gıdıklandı. Bir tane daha kaçırma.'); } else sneeze(); } }; e.pos = () => V3(q.x, q.y, q.z); e.isFluff = 1; evs.add(e); return e;
  }
  function sneeze() { A.sniff(2); sleepy(.26); jolt(1.5); G.sneeze = 1; ripple(nose(), 1.6, '#cfe0ff'); for (let i = 0; i < 16; i++) pt.add({ ...nose(), vx: (Math.random() - .5) * 7, vy: Math.random() * 3 - 1, vz: 3 + Math.random() * 6, s: .4, r: .5, g: .55, b: .7, a: .6, life: .9 }); }
  function strike() { // saat vuruşu: halka kapanınca tıkla
    const e = { t: 2.15, done: false, tk: 3 }, P = () => city.topOf(city.clock, 2.45).applyMatrix4(cat.body.matrixWorld), q = pt.add({ k: 2, hold: 1, life: 9, r: 2.6, g: 1.7, b: .6, a: .9, s: 5 });
    e.up = dt => { e.t -= dt; const p = P(); q.x = p.x; q.y = p.y; q.z = p.z; q.s = 1.05 + Math.max(0, e.t) * 1.75; const hot = Math.abs(e.t) < .36; q.r = hot ? 1 : 2.6; q.g = hot ? 3 : 1.5; q.b = hot ? 1.6 : .5; const tk = Math.ceil(e.t / .7); if (tk < e.tk && e.t > 0) { e.tk = tk; A.tick(.13); } if (e.t < -.36) { e.done = true; q.t = 99; A.dang(); ripple(p, 1.9, '#ffd070'); jolt(1); sleepy(.19); flick(0, 1.4); flick(1, 1.4); } };
    e.click = (x, y) => { if (Math.abs(e.t) > .36 || nearPx(P(), x, y) > Math.max(90, S.H * .13)) return false; e.done = true; e.ok = true; q.t = 99; A.thup(); rings(P(), [.7, 2, 1.1], .8, 1.6, .6); G.S = Math.min(1, G.S + .03); city.clock.hop = .06; return true; }; e.pos = P; e.isStrike = 1; evs.add(e); return e;
  }
  const done = (...e) => until(() => e.every(x => x.done));
  const H = f => { const q = city.houses.filter(p => p.st === 0).sort((a, b) => f(b) - f(a)); return q[0]; };

  /* ---- gece ---- */
  const start = (h, v) => { G.hour = h; G.min = 0; G.minV = v; G.todT = [0, .02, .08, .18, .3, .4][h]; };
  const HOURS = [
    async () => { // 00
      start(0, 1.1); G.notes = 0; hint('Basılı tut ve okşa. Başından kuyruğuna, ağır ağır.'); say('Görevin basit. Onu uyut.'); await until(() => G.notes >= 5); await say('Aynen böyle. Ninniyi elin çalıyor.'); await until(() => G.S > .9 && G.notes >= 14); hint(''); await say('İşte o ses. Mırıltı. Şehrin kaloriferi de odur.'); await wait(1.5);
    },
    async () => { // 01
      start(1, 1.35); await fly(SH.town, 3.5); await say('Saat bir. Şehir gürültü yapar, kedi duyar.'); hint('Gürültü yapanın üstüne tıkla.'); await done(noise('bark', city.dog)); hint(''); await say('Şşş. Güzel.', 1.8); fly(SH.game, 4); await wait(2.2);
      const a = noise('party', H(p => -p.x)); say('Batı yakasında düğün var. Kaçıncı bilmiyoruz.'); await done(a); await wait(3.2); const b = noise('hammer', H(p => p.x)); say('Gece birde tadilat. Dairesi belli, apartmanı belli.'); await wait(3.4); const c = noise('horn', city.tram); await done(b, c); await wait(3); const d = noise('rooster', H(p => p.z - Math.abs(p.x - 2) * .4)); say('Horoz. Saat bir buçuk. Onunla ayrıca konuşacağız.'); await done(d); await wait(2);
    },
    async () => { // 02
      start(2, 1.25); await say('Saat iki. Pervane girdi.', 2); const a = moth(0); hint('Pervane ışığını sever. Peşine tak, kuleye götür.'); await done(a); hint(''); await say('Kulede kalsın. Orada ışık bedava.'); await wait(1.5); const b = moth(1); await wait(3); const c = moth(2); say('İki tane daha. Arkadaşlarına söylemiş.'); await wait(5); const d = noise('bark', city.dog); await done(b, c, d); await wait(2);
    },
    async () => { // 03
      start(3, 1.5); const a = itch(7.2, 4.4); say('Saat üç. Kaşınıyor!', 2); hint('Kızaran yeri hızlıca kaşı. Yoksa arka ayağı devreye girer.'); await done(a); hint(''); await say(a.ok ? 'Oh. Hepimize iyi geldi.' : 'Arka ayak devreye girdi. Tutunun.'); await wait(1.6); const b = itch(-1.4, 4.1); await done(b); await wait(2.4); const c = itch(7.9, .6), d = noise('party', H(p => -p.x)); say('Düğün hâlâ bitmemiş. Takı töreni.'); await done(c, d); await wait(2);
    },
    async () => { // 04
      start(4, 1.15); fly(SH.face, 4); await say('Saat dört. Rüzgâr döndü, karahindiba geliyor.'); hint('Burnuna konmadan üfle: fenerinle dokun.'); const l = [fluff(), fluff()]; await wait(6.5); l.push(fluff(), fluff()); await wait(6); hint(''); l.push(fluff(), fluff()); say('Bir hapşırığa bakar bu şehir.'); await wait(5.5); l.push(fluff(), fluff(), fluff()); await done(...l); G.tickle = 0; await wait(1.5); await fly(SH.clock, 4);
      G.min = 56; G.minV = .3; await say('Saat kulesi beşi vuracak. Görevlisi uyuyakalmış.'); hint('Halka çana değdiği an tıkla. Beş kere.'); let ok = 0; for (let i = 0; i < 5; i++) { const s = strike(); await done(s); ok += s.ok ? 1 : 0; await wait(.35); } hint(''); G.hour = 5; G.min = 0; G.minV = .2; await say(ok === 5 ? 'Beş vuruş, sıfır ses. Çan duysa alınırdı.' : ok > 2 ? 'Duyulmadı sayılır.' : 'Mahalle duydu. Kedi idare etti.'); await wait(.8);
    }
  ];
  const calm = () => { for (const e of evs) { if (e.m) { e.m.g.visible = false; } } evs.clear(); for (const p of pt.L) if (p.hold) p.t = 99; hint(''); };
  async function night(h) { G.ck = h; try { for (; h < 5; h++) { G.ck = h; G.fell0 = city.st.fallen; G.mode = 'play'; G.S = Math.max(G.S, .72 - (h === 0 ? .25 : 0)); await HOURS[h](); } await finale(); } catch (e) { if (e !== FAIL) throw e; } }
  async function slip() { // şehir kaydı
    if (G.mode !== 'play') return; G.mode = 'fail'; G.S = 0; abort(); calm(); A.meow(.3); A.boom(); jolt(1.4); G.L = 1.5; fly({ ...SH.game, p: V3(-1, 15, 37), t: V3(.7, 3.4, 3) }, 2.5).catch(() => { }); G.eyeT = [.75, .75]; G.headUpT = 1; G.umb = 0;
    await say('Kayıyoruz. Şemsiyeler!', 3.2); await wait(3.4); await say('Kimseye bir şey olmadı. Tekirdağ buna alışkın.'); G.fadeT = 0; await wait(1.3); G.mode = 'reset'; city.reset(); G.L = 0; G.roll = 0; G.headUp = 0; G.eye = [0, 0]; G.S = .78; G.eyeT = [0, 0]; G.headUpT = 0; G.slips = (G.slips || 0) + 1; from = null; shot = SH.game; k = 1; await wait(.6); G.fadeT = 1; await wait(.8); say('Saati geri aldık. Bir daha.'); night(G.ck);
  }

  /* ---- final ---- */
  const eyeW = () => cat.eyes[1].g.getWorldPosition(V3());
  async function finale() {
    G.mode = 'quiet'; calm(); G.S = 1; fly(SH.game, 6); G.litT = .0; A.city = 0; await say('Saat beş. Işıkları kapatıyoruz.'); await wait(1.2); await say('Kimse kaymadı… pek. İyi işti bekçi. Santral de yatıyor.'); G.mute = 1; await wait(3.4);
    A.tension = .7; G.mode = 'final'; const E = eyeW(), n = V3(.34, .1, 1).normalize().transformDirection(cat.head.matrixWorld); const close = { p: E.clone().addScaledVector(n, 6.1).add(V3(0, .25, 0)), t: E.clone().add(V3(-.05, 0, 0)), f: 30, par: .12, asp: 1.25, drift: .3 }; G.tilt = 0; G.radT = 1; $('#hud').style.opacity = 0; await fly(close, 7.5); await wait(1.2);
    G.eyeV = .55; G.eyeT = [0, .16]; await wait(1.8); G.eyeT = [0, 1]; A.mrrp(.12); G.pupilT = .06; await wait(2.6); G.watch = 1; G.still = 0; say('Bekçi. Kıpırdama.', 3); await wait(1.4); G.pupilT = .8; G.reflT = 1; hint('Fareyi kıpırdatma.');
    await until(() => G.still > 3); G.scold = G.time + 5; say('Sana söylemediğimiz bir şey vardı.', 3.4); await until(() => G.still > 6.8); G.scold = G.time + 6; say('İlanda yazıyordu aslında, küçük puntoyla. “Fare aranıyor.”', 5); await until(() => G.still > 12); hint(''); G.watch = 0; G.pupilT = .42; A.tension = .15; await wait(1);
    G.eyeV = .85; G.eyeT = [0, 0]; await wait(2.2); G.eyeV = .7; G.eyeT = [0, .8]; G.purr2 = .45; await wait(1.9); await say('Yavaşça göz kırptı. Kedi dilinde “sana güveniyorum” demek.'); say('Cevap ver.', 60); hint('Basılı tut, gözlerini kapat.'); G.blink = 1; A.tension = 0;
    for (; ;) { await until(() => G.lid > .97); hint(''); say$.style.opacity = 0; G.eyeT = [0, 0]; G.purr2 = 1; const t0 = G.time; await until(() => !G.down || G.time - t0 > 6.2); if (G.time - t0 > 6) break; say('Biraz daha. Acele yok.'); hint('Basılı tut.'); G.eyeT = [0, .7]; G.purr2 = .5; await until(() => G.down); }
    dawn(); hint('Şimdi bırak.'); await until(() => !G.down); hint(''); G.blink = 0; G.lidV = .38; G.lidT = 0; sayId++; say$.style.opacity = 0; await wait(3.2); await say('Günaydın bekçi.', 2.4); await say('Patisini üstüne koymuş. Geçmiş olsun, artık kıpırdayamazsın.'); await wait(1);
    const wide = { p: V3(3, 27, 70), t: V3(3, 11.4, -20), f: 42, par: .7, asp: 1.7, arc: 3 }; G.revealT = 1; fly(wide, 19); await wait(9); await say('Bir de şu tepeler var. Onlara tepe diyorduk.', 4.4); await wait(4.6);
    const names = ['Uyudu. Gözleri iki renk, ikisi de kapalı.', 'Uyudu. Bütün gece söylenerek.', 'Uyudu. Patileri buz gibi.', 'Uyudu galiba. Kapkara, göremiyoruz.', 'Uyudu. Yağmur yağıyor, umurunda değil.']; for (let i = 0; i < 5; i++) { call(i, names[i]); await wait(3.5); } for (let i = 5; i < 10; i++) { hl.list[i].blink = 2; await wait(.35); }
    await wait(3.4); G.mode = 'after'; const f = city.st.fallen, tot = city.st.all; $('#end h2').textContent = 'TEKİR DAĞLARI'; $('#end p').textContent = f ? `${tot} çatıdan ${tot - f} tanesi sabahı yerinde karşıladı, ${f} tanesi şemsiyeyle.` : `${tot} çatının hepsi sabahı yerinde karşıladı. Kıpırdama.`; show('#end', 1); await wait(3); show('#again', 1); $('#again').style.pointerEvents = 'auto'; document.title = 'Şşş. Hepsi uyuyor.';
  }
  function dawn() { G.mode = 'dawn'; document.body.classList.add('day'); S.hillsAt(true); G.tod = G.todT = 1; G.lit = .12; G.litT = .12; G.eye = [0, 0]; G.eyeT = [0, 0]; G.purr2 = .8; G.pawP = 1; mouse.g.visible = true; G.refl = G.reflT = 0; G.rad = 0; G.radT = 0; G.tilt = .8; G.lampAT = .55; mouse.g.position.set(-1.5, 1.02, 10.0); mouse.g.rotation.set(0, .1, 0); mouse.lan.position.set(.66, 1.12, .62); U.uMistTop.value = 1.2; U.uFar.value = .03; k = 1; from = null; shot = { p: V3(.9, 3.7, 20.6), t: V3(-2.4, 2.5, 9), f: 34, par: .5, asp: 1.35 }; const L = A.full(1, 4, 72); A.dawn = 1; }
  function call(i, t) { const h = hl.list[i]; h.blink = 2.4; h.lift = 1; const d = document.createElement('div'); d.textContent = h.n; const s = document.createElement('span'); s.textContent = t; d.append(s); $('#names').append(d); h.el = d; h.elT = 3.6; requestAnimationFrame(() => d.style.opacity = 1); A.radio(t.length / 4 | 0); }

  /* ---- açılış ---- */
  $('#go button').onclick = async () => {
    if (G.mode !== 'title') return; A.start(); show('#title', 0); show('#go', 0).style.pointerEvents = 'none'; $('#go button').style.pointerEvents = 'none'; $('#go button').blur(); G.mode = 'intro'; const h = +qp.get('saat') || 0; if (h) { shot = SH.game; k = 1; show('#hud', 1); return h > 4 ? night(5) : night(h); }
    try { await wait(.8); await say('Santralden bekçiye, hoş geldin. Tekirdağ burası.'); say('Rakım nefese göre değişir. Sebebini görmek için biraz geri çekil.', 6); await wait(2.4); fly(SH.game, 10.5); await wait(9.5); A.purr = .2; await say('Dokuz yüz yıldır uyuyor. Uyanırsa hepimiz kayarız.'); show('#hud', 1); night(0); } catch (e) { if (e !== FAIL) throw e; }
  };
  $('#again button').onclick = () => location.reload();
  $('#mute').onclick = e => { A.mute(!A.muted); $('#mW').setAttribute('d', A.muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11'); e.currentTarget.blur(); };
  document.addEventListener('visibilitychange', () => { if (!A.on || G.mode === 'title') return; if (document.hidden) { A.c.suspend(); document.title = 'Şşş. Bekçi gitti.'; } else { A.c.resume(); document.title = 'Tekirdağ · Gece Vardiyası'; } });

  /* ---- her kare ---- */
  let bp = 0, litW = 0, tw = 4, bird = 0; const earB = cat.ears.map(e => e.userData.base), hp = cat.head.position.clone(), hr = cat.head.rotation.clone(), nameV = V3();
  let hudK = ''; function hud() { const o = Math.round(clamp((1 - G.S) * 1.05) * 60) / 60, key = o + '_' + G.hour + '_' + (G.min | 0); if (key === hudK) return; hudK = key; const h = 24 * o; const w = 38, top = `M${-w} 0Q0 ${-h * 1.5 + 9 * (1 - o)} ${w} 0`, bot = `Q0 ${h * 1.35 + 9 * (1 - o)} ${-w} 0`; $('#eyeF').setAttribute('d', top + bot + 'Z'); $('#eyeL').setAttribute('d', top + bot); const pw = 3 + 5 * o, ph = h * .92; $('#eyeP').setAttribute('d', ph > 3 ? `M0 ${-ph * .75}Q${pw * 1.6} 0 0 ${ph * .66}Q${-pw * 1.6} 0 0 ${-ph * .75}Z` : 'M0 0'); $('#eyeF').setAttribute('fill', o > .62 ? '#ff7a3a' : '#ffc24d'); const m = Math.min(59, G.min | 0); $('#clk').textContent = `0${G.hour}:${m < 10 ? 0 : ''}${m}`; }
  function frame(dt) {
    G.time += dt; U.uTime.value = G.time; for (const w of [...waiters]) if (w.f()) { waiters.delete(w); w.ok(); }
    const play = G.mode === 'play', rest = 1 - G.S; G.min += G.minV * dt; litW -= dt;
    // nefes
    const per = lerp(3.3, 5.6, G.S); bp += dt / per; const f = bp % 1, br = f < .42 ? .5 - .5 * Math.cos(f / .42 * Math.PI) : .5 + .5 * Math.cos((f - .42) / .58 * Math.PI); G.breath = f < .42 ? Math.sin(f / .42 * Math.PI) : -Math.sin((f - .42) / .58 * Math.PI);
    const hold = G.watch || (G.mode === 'fail') ? .3 : 1; cat.body.scale.set(1 + .008 * br, 1 + .034 * br * hold, 1 + .016 * br * hold);
    if (play) { G.S -= dt * (.0165 + .003 * G.hour); if (G.S <= 0) slip(); G.S = clamp(G.S); }
    const LT = G.mode === 'fail' ? 2.1 : play ? ss(.46, .02, G.S) * 1.05 : 0; G.L = damp(G.L, LT, LT > G.L ? 1.6 : 1.1, dt);
    G.roll = damp(G.roll, G.mode === 'fail' ? .36 : G.L * .12, 2.2, dt); cat.body.rotation.x = G.roll; cat.body.position.y = -G.roll * .5; G.shake = damp(G.shake, 0, 3.2, dt);
    if (G.kick > 0) { G.kick -= dt * 1.3; cat.body.rotation.z = Math.sin(G.kick * 26) * .03 * G.kick; } else cat.body.rotation.z = 0;
    // baş, kulak, kuyruk, pati
    G.headUp = damp(G.headUp, G.headUpT, 3, dt); G.wrink = Math.max(0, (G.wrink || 0) - dt); G.sneeze = Math.max(0, (G.sneeze || 0) - dt * 1.6); const sn = G.sneeze > 0 ? Math.sin(G.sneeze * Math.PI) : 0;
    cat.head.position.set(hp.x, hp.y + br * .1 * hold + G.headUp * 1.1 - sn * .5, hp.z + sn * .3); cat.head.rotation.set(hr.x - G.headUp * .12 + sn * .3 + br * .012 + Math.sin(G.wrink * 40) * .012 * G.wrink, hr.y + G.headUp * .1, hr.z + G.headUp * .07);
    tw -= dt; if (tw < 0) { tw = 3 + Math.random() * 6; flick(Math.random() * 2 | 0, .5); }
    cat.ears.forEach((e, i) => { const u = e.userData; u.fl = Math.max(0, (u.fl || 0) - dt * 2.1); const w = u.fl > 0 ? Math.sin(u.fl * 21) * u.fl * .3 : 0, s = i ? 1 : -1, al = ss(.55, .1, G.S) * (play ? 1 : 0) + (G.watch ? .6 : 0); e.rotation.set(earB[i].x + w * .5 + al * .16, earB[i].y + w - s * al * .28, earB[i].z + s * w * .6 + s * al * .12); });
    const ut = U.uTail.value, th = ss(.62, .2, G.S) * (play ? 1 : 0) + (G.watch ? .55 : 0); ut.x = damp(ut.x, th * Math.pow(Math.max(0, Math.sin(G.time * 3.4)), 2) + (G.mode === 'after' && G.pawK > .1 ? .5 : 0), 9, dt); ut.y = Math.sin(G.time * .5) * .15 + Math.sin(G.time * 1.9) * th * .5;
    // gözler
    const cr = play ? ss(.34, .04, G.S) * .3 : 0, ev = G.eyeV || 1.6; for (let i = 0; i < 2; i++) { const t = Math.max(G.eyeT[i], cr * (i ? 1 : .7)); G.eye[i] += clamp(t - G.eye[i], -dt * ev, dt * ev); const o = G.eye[i], e = o * o * (3 - 2 * o), a = cat.eyes[i].u; a.uOpen.value.set(lerp(-.26, .6, e), lerp(-.27, -.66, e)); }
    const E = cat.eyes[1]; E.g.updateWorldMatrix(true, false); tmp.copy(lamp); E.g.worldToLocal(tmp).normalize(); tmp.set(clamp(tmp.x, -.42, .42), clamp(tmp.y, -.34, .3), 1).normalize(); if (!G.watch && G.mode !== 'final') tmp.set(.05, -.12, 1).normalize(); G.gaze.lerp(tmp, 1 - Math.exp(-dt * 7)).normalize(); G.pupil = damp(G.pupil, G.mode === 'fail' ? .75 : G.pupilT + (G.watch ? Math.min(.2, G.move * .6) + Math.sin(G.time * 7) * .008 : 0), 2.6, dt);
    for (const q of cat.eyes) { q.u.uGaze.value.copy(G.gaze); q.u.uPupil.value = clamp(G.pupil); q.g.matrixWorld.extractBasis(q.u.uRt.value, q.u.uUp.value, tmp2); q.u.uRt.value.normalize(); q.u.uUp.value.normalize(); }
    if (G.watch) { if (G.move > .035) { if (G.still > 1.2) flick(0, .8); if (G.still > 1.2 && G.time > (G.scold || 0)) { G.scold = G.time + 6; say('Kıpırdama dedik.', 2, 0).catch(() => { }); flick(1, 1); } G.still = Math.max(0, Math.min(G.still, G.still > 6.8 ? 6.9 : G.still > 3 ? 3.05 : 9) - dt * 2); } else G.still += dt; litW < 0 && (litW = lerp(.72, 1.05, clamp(G.still / 10)), A.heart(.5)); }
    // göz kapağın
    if (G.blink) { G.lidT = G.down ? 1 : 0; G.lidV = .62; } G.lid += clamp(G.lidT - G.lid, -dt * G.lidV, dt * G.lidV); G.fade = damp(G.fade, G.fadeT, 2.4, dt);
    // pati ve fare (sabah)
    if (G.pawP) { G.pawK = damp(G.pawK || 0, G.down ? 1 : 0, 7, dt); const pw = cat.paws[1]; pw.position.set(-3.1, .95 + br * .03 + G.pawK * .1, 10.35); pw.rotation.set(-.02, 1.22 - G.pawK * .05, 0); const l = 1; mouse.head.rotation.set(-par.y * .35, par.x * .7, 0); mouse.g.position.y = 1.28 - G.pawK * .12; mouse.g.rotation.z = Math.sin(G.time * 3) * .015 + (G.pawK * .06) * Math.sin(G.time * 22); mouse.lan.rotation.z = Math.sin(G.time * 1.7) * .16; mouse.ears.forEach((e, i) => e.rotation.x = -.1 + Math.max(0, Math.sin(G.time * 2.3 + i * 2)) ** 12 * .4); if (G.clicks.length && G.mode === 'after') A.pop(); }
    cat.refresh(); camera(dt);
    if (G.pawP) { mouse.g.updateWorldMatrix(true, true); mouse.lan.getWorldPosition(lamp); lamp.y -= .22; pxMove = 0; } else pointer(dt);
    petting(dt); S.comb.update(dt);
    // olaylar
    const cl = G.clicks.splice(0); for (const e of [...evs]) { for (const c of cl) if (!e.done && e.click) e.click(...c); if (e.done && !e.keep) { evs.delete(e); continue; } e.up(dt); if (e.done && !e.keep) evs.delete(e); }
    for (const q of U.uRip.value) if (q.w >= 0) { q.w += dt; if (q.w > 6) q.w = -1; } city.st.ripple = city.st.ripple.filter(q => (q.t += dt) < 5); if (city.st.onFallT > 0) city.st.onFallT -= dt;
    city.update(dt, G.time, G.L, cat.body);
    // ışık
    G.tod = damp(G.tod, G.todT, .35, dt); S.setTod(G.tod); G.lit = damp(G.lit, G.litT, .55, dt); U.uLit.value = G.lit; U.uCityC.value.set('#ffa04c').multiplyScalar(.95); G.lampA = damp(G.lampA, G.mode === 'title' ? .25 : G.lampAT, 2, dt); const fl = 1 + Math.sin(G.time * 9.1) * .025 + Math.sin(G.time * 23) * .02, lc = U.uLampC.value; U.uLamp.value.copy(lamp); const fin = G.mode === 'final' ? 1.15 : 1; lc.set(2.9 * fl, 1.5 * fl, .62 * fl, G.lampA * fin * (1 + G.pet * .35)); U.uWind.value = .1 + G.L * .12 + (G.hour === 4 && play ? .08 : 0);
    if (!G.pawP && G.mode !== 'title') { const near = cam.position.distanceTo(lamp) / 30; pt.add({ x: lamp.x, y: lamp.y, z: lamp.z, s: (G.mode === 'final' ? 1.1 : 2.3) * clamp(near, .25, 1.2), r: 1.6, g: .8, b: .28, a: .55 * G.lampA, hold: 1, once: 1 }); pt.add({ x: lamp.x, y: lamp.y, z: lamp.z, s: .62 * clamp(near, .2, 1.2), r: 5, g: 3.6, b: 2, a: 1, hold: 1, once: 1 }); } if (G.pawP) { pt.add({ ...lamp, s: 1.3, r: 1, g: .5, b: .18, a: .6, hold: 1, once: 1 }); }
    S.trailUp(lamp, dt, G.pawP || G.mode === 'title' ? 0 : clamp(cam.position.distanceTo(lamp) / 30, .22, 1.1));
    // tepeler
    G.reveal = damp(G.reveal, G.revealT || (G.tod > .9 ? 1 : 0), 1, dt); for (const h of hl.list) { h.u2.value = G.reveal; h.o.scale.y = h.s * (1 + .03 * Math.sin(G.time * .75 + h.x)); if (h.blink > 0) { h.blink -= dt; h.u.value = ss(0, .7, h.blink) * ss(2.4, 1.7, h.blink); } else h.u.value = 0; if (h.el) { h.elT -= dt; if (h.elT < 0) h.el.style.opacity = 0; nameV.set(0, 14.2, 0).applyMatrix4(h.o.matrixWorld); const q = scr(nameV); h.el.style.left = clamp(q[0], 150, S.W - 210) + 'px'; h.el.style.top = Math.max(70, q[1]) + 'px'; pt.add({ ...V3(1.2, 11.6, -1.7).applyMatrix4(h.o.matrixWorld), s: 3 * h.s * (h.elT > 0 ? 1 + .4 * Math.sin(G.time * 9) : .5), r: 1.4, g: .8, b: .35, a: .8, hold: 1, once: 1 }); } }
    if (Math.random() < dt * 1.2 && G.mode !== 'final') { const h = city.houses[Math.random() * city.houses.length | 0]; if (h.ch && h.st === 0) { tmp.set(h.x, h.y + h.H + .45, h.z).applyMatrix4(cat.body.matrixWorld); pt.add({ x: tmp.x, y: tmp.y, z: tmp.z, vx: .18, vy: .35, s: .3, grow: .28, r: .22, g: .22, b: .3, a: .5, life: 4 }); } }
    pt.update(dt); S.su.uMoon.value.lerp(tmp.set(-.27, G.mode === 'title' ? .3 : .094, -1).normalize(), 1 - Math.exp(-dt * (G.mode === 'title' ? 50 : .35)));
    // görüntü
    G.refl = damp(G.refl, G.reflT, .8, dt); cat.eyes[1].u.uRefOn.value = G.refl; if (G.refl > .01) S.reflect(null, lamp, par); G.rad = damp(G.rad, G.radT || 0, .8, dt); const pu = S.post.u; pu.uT.value = G.time; pu.uLid.value = G.lid; pu.uFade.value = G.fade; pu.uTilt.value = damp(pu.uTilt.value, G.tilt, 1, dt); pu.uRad.value = G.rad; if (G.mode === 'title') pu.uFoc.value = .42; else pu.uFoc.value = damp(pu.uFoc.value, .57, 1, dt);
    // ses
    G.purr = damp(G.purr, G.purr2 != null && !play ? G.purr2 : G.mode === 'quiet' ? (G.mute ? 0 : .5) : G.mode === 'final' || G.mode === 'fail' ? 0 : G.mode === 'title' ? 0 : ss(.4, .95, G.S) * .42 + G.pet * .3, 1.6, dt); if (A.on) { A.purr = G.purr * .9; A.breath = G.mode === 'title' ? 0 : 1; const mm = [...evs].find(e => e.m && !e.home); const D = mm ? mm.p.distanceTo(lamp) : 0; A.frame({ inhale: G.breath, night: G.tod > .7 ? 0 : 1, lit: G.lit, moth: mm ? .28 : 0, mothPan: mm ? mm.p.x / 10 : 0 }); if (A.dawn && (bird -= dt) < 0) { bird = .5 + Math.random() * 1.8; A.bird(); } }
    if (G.mode !== 'title') hud();
  }
  let lt = 0, stop = false; const sim = dt => frame(dt);
  function loop(t) { if (stop) return; requestAnimationFrame(loop); const ms = Math.min(250, t - lt); lt = t; if (!ms) return; if (!document.hidden) S.govern(ms); frame(Math.min(ms / 1000, .05)); S.render(); }
  const gl = S.r.getContext(), di = gl.getExtension('WEBGL_debug_renderer_info'), gpu = di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : ''; S.level(qp.has('q') ? +qp.get('q') : /Intel|UHD|Iris|Mali|Adreno|SwiftShader|Radeon\(TM\) Graphics/i.test(gpu) ? 1 : 0); if (qp.has('q')) S.Q.auto = false; cat.refresh(); S.resize(); await S.warm(); frame(.001); S.render();
  A.init(); $('#load').remove(); show('#title', 1); show('#go', 1); document.fonts.load('900 150px Fraunces', 'TEKİRDAĞ').then(() => city.drawSign());
  window.__o = { G, S, A, SH, city, cat, evs, sim, cam, scr, lamp, U, hl, pause() { stop = true; }, resume() { stop = false; lt = performance.now(); requestAnimationFrame(loop); }, shot(s) { shot = s; k = 1; }, get last() { return last; }, night, finale, dawn, V3, height, say, call };
  if (!qp.has('dur')) requestAnimationFrame(t => { lt = t; loop(t + 1); });
}
const go = async () => { try { await boot(); } catch (e) { console.error(e); $('#load') && ($('#load').textContent = 'Kedi bu tarayıcıda yatmadı. WebGL 2 gerekiyor.'); } };
requestAnimationFrame(() => setTimeout(go, 30));
