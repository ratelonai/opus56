import * as THREE from 'three';
import { DT, NF, P, X, Y, VX, VY, SURF, SLIDE, DASH, PH, SPIN, DIVE, FACE, DREADY, newState, makeWorld, makeSurf, surfY, step, bodyH, buoyBlocked } from './sim.js';
import { L, TIDE, RUNS, BUOYS, buildSurfs, schedule, touches, doneAt } from './level.js';
import { U, C, HOURS, setHour, noiseTextures, NL } from './gl.js';
import { World, STATUES } from './world.js';
import { Rigs } from './rig.js';
import { Trails, Sparks, Weather, PathMesh } from './fx.js';
import { Post } from './post.js';
import { Audio } from './audio.js';
import { Bot, setInp } from './bot.js';

const $ = (i) => document.getElementById(i), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, damp = (a, b, r, dt) => mix(a, b, 1 - Math.exp(-r * dt));
const GOLD = C('#ff9d3a'), IVORY = C('#efe6d4'), COAT = C('#c98f4a'), RED = C('#ff2338'), CYAN = C('#6fe3dc'), FOAM = C('#cfeaf0'), WHITE = C('#ffffff'), PALE = C('#ffd9b0');

// ---------- kurulum
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1.7, 0.3, 4200), rcam = new THREE.PerspectiveCamera();
const [nTex, nrmTex] = noiseTextures(); U.uNoise.value = nTex;
const reflRT = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType });
const surfs = buildSurfs(), world = new World(scene, surfs, reflRT.texture, nrmTex), rigs = new Rigs(scene), trails = new Trails(scene), sparks = new Sparks(scene), weather = new Weather(scene), post = new Post(renderer), au = new Audio();
let scale = 1, W0 = 0, H0 = 0;
function resize() {
  W0 = innerWidth; H0 = innerHeight; const cap = Math.sqrt(2.2e6 / Math.max(1, W0 * H0)), pr = Math.min(devicePixelRatio || 1, 1.5, cap) * scale;
  renderer.setPixelRatio(pr); renderer.setSize(W0, H0, false); const w = Math.max(2, Math.floor(W0 * pr)), h = Math.max(2, Math.floor(H0 * pr)); post.size(w, h, scale > 0.6 ? 4 : 2);
  reflRT.setSize(Math.max(64, Math.floor(w * 0.42)), Math.max(64, Math.floor(h * 0.42))); cam.aspect = W0 / H0; cam.updateProjectionMatrix(); sparks.u.uH.value = h * 0.9;
}
addEventListener('resize', resize); resize();

// ---------- durum
let mode = 'title', run = 1, T = 0, S = newState(6, 12, 1), prev = S.slice(), w = null, sched = [], runs = [], hist = new Float64Array(NF * 120 * 200), evs = [];
let acc = 0, now = 0, tt = 0, slow = 1, rew = null, streak = 0, lastDeath = -1e9, totalTicks = 0, deaths = 0, grazes = 0, overs = 0, wait = false, paused = false, finalT = 0, endT = 0;
let camDir = 1, camY = 13, camX = 6, spdS = 0, shake = 0, titleK = 1, flameK = 1, lampW = 0, lampE = 0, bot = null, ribs = null, ribW = null, comp = [], pz = 0, yest = null, flash = 0, lightning = 2.5, handOff = 0, endCam = 0;
const act = { x: 6, y: 12, z: 0, v: 0, vx: 0, ph: 0, face: 1, yaw: 0, slide: 0 };
const dirOf = (r) => (r % 2 ? 1 : -1);
try { const q = JSON.parse(localStorage.getItem('gelgit.dun') || 'null'); if (q && q.d && q.d.length > 60) yest = unpack(q); } catch (e) { /* yok */ }
function pack(r) { const d = []; for (let i = 0; i < r.n; i += 4) { const o = i * NF, a = r.data; d.push(+a[o + X].toFixed(2), +a[o + Y].toFixed(2), +a[o + VX].toFixed(1), +a[o + VY].toFixed(1), a[o + SURF] >= 0 ? 1 : 0, (a[o + SLIDE] ? 1 : 0) + (a[o + DASH] > 0 ? 2 : 0) + (a[o + DIVE] ? 4 : 0), +a[o + PH].toFixed(2), +a[o + SPIN].toFixed(2)); } return { t: r.time, d }; }
function unpack(q) { const m = q.d.length / 8, n = (m - 1) * 4, data = new Float64Array(n * NF); for (let i = 0; i < n; i++) { const j = i >> 2, k = (i & 3) / 4, a = q.d, u = j * 8, v = u + 8, o = i * NF; const l = (c) => mix(a[u + c], a[v + c], k); data[o + X] = l(0); data[o + Y] = l(1); data[o + VX] = l(2); data[o + VY] = a[u + 3]; data[o + SURF] = a[u + 4] ? 0 : -1; data[o + SLIDE] = a[u + 5] & 1; data[o + DASH] = a[u + 5] & 2 ? 0.1 : 0; data[o + DIVE] = a[u + 5] & 4 ? 1 : 0; data[o + PH] = l(6); data[o + SPIN] = a[u + 7]; } return { n, time: q.t, data, ev: [], evAt: new Map(), dir: 1 }; }

// ---------- girdiler
const K = {}, edge = { j: 0, d: 0 };
const MAP = { ArrowRight: 'r', KeyD: 'r', ArrowLeft: 'l', KeyA: 'l', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', Space: 'j', KeyW: 'j', ShiftLeft: 'x', ShiftRight: 'x', KeyX: 'x', KeyK: 'x', KeyJ: 'j' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const m = MAP[e.code]; if (m || e.code === 'Space') e.preventDefault(); if (e.repeat) return; au.start();
  if (paused) { if (e.code !== 'KeyM') { pause(false); if (e.code === 'KeyR') return restart(); } else return au.setMute(!au.mute); }
  else if (e.code === 'Escape' || e.code === 'KeyP') return pause(true);
  if (e.code === 'KeyM') return au.setMute(!au.mute);
  if (mode === 'end' && endT > 9) { if (e.code === 'KeyR' || e.code === 'Enter') return location.reload(); if (e.code === 'KeyS') return postcard(); }
  if (e.code === 'KeyR' && mode === 'run') return restart();
  if (m === 'j' && !K.j) edge.j = 1; if (m === 'x' && !K.x) edge.d = 1; if (m) K[m] = true;
});
addEventListener('keyup', (e) => { const m = MAP[e.code]; if (m) K[m] = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; if (mode !== 'title' && mode !== 'end' && !bot) pause(true); });
$('c').addEventListener('pointerdown', () => { au.start(); if (paused) pause(false); });
const pad = { j: 0, x: 0 };
function readPad() {
  const g = navigator.getGamepads && [...navigator.getGamepads()].find((q) => q); pad.on = !!g; if (!g) return; const b = (i) => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  pad.r = ax > 0.35 || b(15); pad.l = ax < -0.35 || b(14); pad.d = ay > 0.5 || b(13) || b(1); const j = b(0), x = b(2) || b(5) || b(7); if (j && !pad.j) { edge.j = 1; au.start(); } if (x && !pad.x) edge.d = 1; pad.j = j; pad.x = x;
}
const inp = {};
function input() { if (bot) { const q = bot.next(S, T, dirOf(run), w, runs, sched); Object.assign(inp, q); return inp; } inp.r = K.r || pad.r; inp.l = K.l || pad.l; inp.d = K.d || pad.d; inp.j = K.j || pad.j; inp.jp = edge.j; inp.dp = edge.d; edge.j = edge.d = 0; return inp; }
function pause(p) { paused = p; $('pause').classList.toggle('on', p); if (au.on) p ? au.c.suspend() : au.c.resume(); last = performance.now(); }

// ---------- yazı
const TXT = [null,
  ['İki fener, tek alev.', 'Onu karşıya götür.'], ['O fener söndü. Geri dön.', 'Karşıdan gelen sensin. Kendine çarpma.'], ['Önünde koşan da sensin.', 'Rüzgârına gir, seni çeker.'],
  ['Deniz yükseliyor.', 'Alttaki yol bir daha açılmayacak.'], ['Gece yarısı.', 'Her zıplayışın bir nota. Hepsi seni çalıyor.'], ['Rüzgâr döndü.', 'Hızlıysan deniz de yoldur.'], ['Fırtına.', 'Ne yaptıysan, aynısını yapıyorlar.'], ['Son kez dön.', 'Hiç bu kadar kalabalık olmadın.']];
let sayT = 0; function say(a, b = '', d = 3.4) { $('s1').textContent = a; $('s2').textContent = b; $('say').classList.add('on'); sayT = d; }
let popT = 0; function pop(t, c) { const e = $('pop'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on ' + (c || ''); popT = 0.9; }
const HRS = [0, '20:00', '21:00', '22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00'];

// ---------- akış
function setup(r) {
  run = r; T = 0; evs = []; const d = dirOf(r); w = makeWorld(surfs, BUOYS, L, TIDE[r]); S = newState(d > 0 ? 6 : L - 6, 12, d); const f = surfs[d > 0 ? 0 : surfs.findIndex((q) => q.kind === 'pier' && q.x0 > 500)]; S[SURF] = f.id; S[Y] = surfY(f, S[X]); prev.set(S);
  sched = schedule(r, runs); if (r === 1 && yest) sched.push({ k: 'dun', off: 70, opp: false }); sched.forEach((g) => { g.pd = null; g.done = false; g.hits = 0; g.soft = false; }); BUOYS.forEach((b, i) => (world.buoyOn[i] = !buoyBlocked(w, b)));
  streak = 0; lastDeath = -1e9; $('hr').textContent = HRS[r]; $('kn').textContent = r <= RUNS ? r + ' / ' + RUNS : ''; mapBg(); au.lv = r; au.maj = false; au.mode = 'play';
}
const runOf = (k) => (k === 'dun' ? yest : runs[k]);
function restart() { if (mode !== 'run') return; const r = run; sched.forEach((g) => (g.pd = null)); if (r > RUNS) return; deaths++; startRewind(0); }
function begin() { mode = 'run'; wait = false; $('go').classList.remove('on'); slow = 1; }
function onEv(t, p) {
  au.hit(t, p); if (t !== 'dive' && t !== 'drown') { evs.push([T, t]); au.move(9, t, S[X], 0, t === 'land' ? 0.5 : 0.8); }
  const x = S[X], y = S[Y], d = Math.sign(S[VX]) || 1;
  if (t === 'dash') { shake = Math.max(shake, 0.35); for (let i = 0; i < 22; i++) sparks.emit(x, y + 1 + Math.random(), pz + rn(1), -d * (6 + Math.random() * 26), rn(9), rn(9), GOLD, 1.6, 0.5, 0.45, 0); }
  else if (t === 'jump' || t === 'djump') for (let i = 0; i < 9; i++) sparks.emit(x, y + 0.2, pz + rn(1), S[VX] * 0.2 + rn(9), -Math.random() * 8, rn(8), t === 'jump' ? FOAM : GOLD, 0.55, 0.45, 0.35, 5);
  else if (t === 'land') { shake = Math.max(shake, p * 0.22); for (let i = 0; i < 6 + p * 14; i++) sparks.emit(x, y + 0.1, pz + rn(1.5), S[VX] * 0.35 + rn(12), Math.random() * 9 * p + 2, rn(9), IVORY, 0.32, 0.5, 0.4, 24); if (ribs && mode === 'run') { const k = S[SURF]; if (comp[k]) { comp[k].hot = 1; au.move(k + 1, 'djump', x, 0, 0.9); } } }
  else if (t === 'skip' || t === 'drown') splash(x, w.water, t === 'skip' ? 1 : 1.5, S[VX]);
  else if (t === 'bounce') { let b = 0; BUOYS.forEach((q, i) => { if (Math.abs(q - x) < Math.abs(BUOYS[b] - x)) b = i; }); world.buoyHit[b] = 0; splash(x, w.water, 0.7, S[VX] * 0.4); shake = Math.max(shake, 0.25); }
}
const rn = (k) => (Math.random() - 0.5) * 2 * k;
function splash(x, y, k, vx) { for (let i = 0; i < 46 * k; i++) sparks.emit(x + rn(1.6), y + 0.1, pz + rn(1.6), vx * (0.15 + Math.random() * 0.55) + rn(9), 8 + Math.random() * 26 * k, rn(11), FOAM, 0.42, 0.75, 0.9, 62); }

function tick() {
  if (T * NF + NF * 2 > hist.length) return startRewind(0);
  prev.set(S); hist.set(S, T * NF); const px0 = S[X], dead = step(S, input(), w, onEv); T++; totalTicks++;
  if (run > RUNS) { if (S[X] >= L + 8) finish(); return; }
  if (dead) return die('drown');
  const d = dirOf(run), h = bodyH(S);
  for (const g of sched) {
    const r = runOf(g.k), i = T + g.off; if (i < 0 || i >= r.n) { g.pd = null; continue; }
    const o = i * NF, D = r.data, gx = D[o + X], gy = D[o + Y], gh = D[o + SLIDE] ? 0.85 : 1.7, dx = (gx - S[X]) * d;
    const e = r.evAt.get(i); if (e && Math.abs(dx) < 130) for (const q of e) au.move(g.k === 'dun' ? 9 : g.k, q, gx, cl((gx - S[X]) / 60, -1, 1), cl(1.05 - Math.abs(dx) / 130) * (g.opp ? 0.95 : 0.6));
    const sub = gy + gh < w.water - 0.2;
    if (g.opp) {
      if (!sub && !g.soft && touches(S[X], S[Y], h, gx, gy, gh)) return die('crash', g);
      if (g.pd !== null && g.pd > 0 && dx <= 0) {
        const gap = Math.max(S[Y] - (gy + gh), gy - (S[Y] + h));
        if (g.soft) { pop('SANA YOL VERDİ', 'c'); au.hit('over'); } else if (!sub && gap < 2.5) { grazes++; streakUp(); au.hit('graze', 1); S[VX] = d * Math.min(P.max, Math.abs(S[VX]) + 7); S[DREADY] = 1; slow = 0.45; pop(combo > 1 ? 'SIYRIK ×' + combo : 'SIYRIK', 'r'); for (let q = 0; q < 26; q++) sparks.emit(gx, (S[Y] + gy) / 2 + 1, rn(1), rn(30), rn(14), rn(14), q % 2 ? RED : WHITE, 1.3, 0.42, 0.4, 0); }
        else if (Math.abs(S[Y] - gy) < 14) au.hit('pass', 1);
      }
    } else {
      if (dx > 0 && dx < 17 && Math.abs(gy - S[Y]) < 5) { S[VX] += d * 26 * DT; g.dr = 1; } else g.dr = 0;
      if (g.pd !== null && g.pd > 0 && dx <= 0 && !g.done) { g.done = true; overs++; au.hit('over'); pop(g.k === 'dun' ? 'DÜNKÜ SENİ GEÇTİN' : 'KENDİNİ GEÇTİN', 'c'); S[VX] = d * Math.min(P.max, Math.abs(S[VX]) + 5); }
    }
    g.pd = dx;
  }
  if (Math.abs(S[VX]) > P.max) S[VX] = d * P.max;
  if (doneAt(d, S[X])) finish();
}
let dbg = null, combo = 0, comboT = 0; function streakUp() { combo = comboT > 0 ? combo + 1 : 1; comboT = 4.5; }

function die(kind, g) {
  if (dbg) dbg.push([run, kind, T, Math.round(S[X]), +S[Y].toFixed(1), g ? g.k + '@' + g.off : '']);
  if (g && ++g.hits >= 3) g.soft = true; deaths++; combo = 0; au.hit(kind); shake = 1; flash = kind === 'crash' ? 0.75 : 0.3; post.u.uFlC.value.copy(kind === 'crash' ? RED : FOAM);
  if (kind === 'crash') for (let i = 0; i < 90; i++) sparks.emit(S[X], S[Y] + 1, rn(0.8), rn(38), rn(26), rn(26), i % 3 ? RED : GOLD, 1.5, 0.6, 0.8, 12); else splash(S[X], w.water, 1.6, S[VX]);
  hist.set(S, T * NF); streak = T - lastDeath < 330 && T >= lastDeath - 400 ? streak + 1 : 0; lastDeath = T;
  let t = T - 170 - streak * 80, lim = T - 700 - streak * 120; // yere basan, önü boş bir ana dön
  const ok = (t) => { const o = t * NF; if (hist[o + SURF] < 0 || Math.abs(hist[o + VX]) < 14) return false; const f = w.surfs[hist[o + SURF]], d = dirOf(run), left = d > 0 ? f.x1 - hist[o + X] : hist[o + X] - f.x0; if (left < 9 && f.kind !== 'cable') return false; for (const g of sched) if (g.opp) { const i = t + g.off, r = runs[g.k]; if (i >= 0 && i < r.n) { const dx = (r.data[i * NF] - hist[o]) * d; if (dx > 0 && dx < 62) return false; } } return true; };
  while (t > 0 && t > lim && !ok(t)) t--; startRewind(Math.max(0, t));
}
function startRewind(to) { const d = cl(0.32 + (T - to) / 1500, 0.35, 0.9); rew = { from: T, to, t: 0, d }; mode = 'rewind'; hist.set(S, T * NF); au.rewind(d); }
function endRewind() {
  T = rew.to; S.set(hist.subarray(T * NF, T * NF + NF)); if (!bot) { S[DASH] = 0; } prev.set(S); while (evs.length && evs[evs.length - 1][0] >= T) evs.pop(); sched.forEach((g) => { g.pd = null; g.done = g.done && T > 200; }); rew = null; acc = 0; mode = 'run'; slow = 0.18; edge.j = edge.d = 0; if (bot) { bot.i = 0; bot.a = 0; }
  if (T === 0) { wait = true; mode = 'ready'; tt = 9; }
}
function finish() {
  hist.set(S, T * NF); const n = T + 1; act.x = S[X]; act.y = S[Y]; act.v = Math.abs(S[VX]); act.ph = S[PH]; act.face = dirOf(run); act.z = pz; tt = 0;
  if (run > RUNS) { mode = 'end'; endT = 0; finalT = T; au.hit('lamp'); au.hit('horn', 1); lampE = 1; return; }
  const evAt = new Map(); for (const [t, k] of evs) { if (!evAt.has(t)) evAt.set(t, []); evAt.get(t).push(k); } runs[run] = { n, time: n * DT, data: hist.slice(0, n * NF), ev: evs, evAt, dir: dirOf(run) };
  if (run === 1) try { localStorage.setItem('gelgit.dun', JSON.stringify(pack(runs[1]))); } catch (e) { /* yer yoksa sorun değil */ }
  au.hit('lamp'); flash = 0.35; post.u.uFlC.value.copy(GOLD); mode = run === RUNS ? 'climb' : 'turn'; if (mode === 'climb') au.mode = 'hush';
}

// Son koşunun zemini: oyuncunun sekiz gerçek koşusunun çizdiği eğriler
function buildRibs() {
  const x0 = -12, x1 = L + 12, n = Math.round((x1 - x0) / 0.5) + 1, list = []; ribs = [];
  for (let k = 1; k <= RUNS; k++) {
    const r = runs[k], raw = new Float32Array(n).fill(NaN); let pi = -1;
    for (let i = 0; i < r.n; i++) { const xi = cl(Math.round((r.data[i * NF] - x0) / 0.5), 0, n - 1), y = r.data[i * NF + 1]; if (pi >= 0) { const s = Math.sign(xi - pi) || 1; for (let q = pi; q !== xi; q += s) raw[q] = y; } raw[xi] = y; pi = xi; }
    let lv = 12; for (let i = 0; i < n; i++) { if (isNaN(raw[i])) raw[i] = lv; else lv = raw[i]; } lv = 12;
    let a = raw.slice(); for (let p = 0; p < 3; p++) { const b = new Float32Array(n), R = 9; let s = 0, c = 0; for (let i = -R; i < n; i++) { if (i + R < n) { s += a[i + R]; c++; } if (i - R - 1 >= 0) { s -= a[i - R - 1]; c--; } if (i >= 0) b[i] = s / c; } a = b; }
    const h = new Float32Array(n), z = (k - 4.5) * 1.9; for (let i = 0; i < n; i++) { const x = x0 + i * 0.5, e = sm(Math.min(x - x0, x1 - x) / 70); h[i] = mix(36, cl(34.5 + (a[i] - 11.5) * 0.8 + Math.sin(k * 2.4) * 1.6 + (k % 3) * 0.9, 28.2, 52), e); }
    const f = makeSurf(x0, x1, () => 0, 'rib', { z, n, st: 0.5, h }); list.push(f); ribs.push(new PathMesh(scene, f, raw, HOURS[k].own, z));
  }
  ribW = makeWorld(list, [], L, 24); ribW.min = -11; ribW.max = L + 11; ribW.boost = 1.3; comp = list.map((f, i) => ({ f, on: 0, hot: 0, off: [-9, 13, -17, 21, 6, -26, 30, -4][i], x: -8 }));
}
function readyFinal() { run = 9; w = ribW; T = 0; evs = []; sched = []; S = newState(-9.4, 36, 1); S[SURF] = 3; S[Y] = surfY(ribW.surfs[3], S[X]); prev.set(S); pz = 0; mode = 'ready'; wait = true; $('hr').textContent = HRS[9]; $('sol').lastElementChild.style.opacity = 0; }

// ---------- kare
const view = { s: new Float64Array(NF), yaw: 0 }, O = {}, st = {}, tmpP = new Float32Array(44 * 3), hv = new THREE.Vector3(), look = new THREE.Vector3(), vp = new THREE.Vector3();
function lerpS(D, i, k, out) { const a = i * NF, b = a + NF; for (let q = 0; q < NF; q++) out[q] = D[a + q]; if (b < D.length) { out[X] = mix(D[a], D[b], k); out[Y] = mix(D[a + 1], D[b + 1], k); if (D[b + SPIN] < D[a + SPIN]) out[SPIN] = mix(D[a + SPIN], D[b + SPIN], k); out[PH] = mix(D[a + PH], D[b + PH], k); } return out; }
function toSt(s) { st.v = Math.abs(s[VX]); st.vy = s[VY]; st.air = s[SURF] < 0; st.slide = s[SLIDE]; st.dash = s[DASH] > 0; st.spin = s[SPIN]; st.ph = s[PH]; st.dive = s[DIVE]; return st; }
let lights = []; const light = (x, y, z, r, c, i) => lights.push([x, y, z, r, c, i]);
const G = new Float64Array(NF), SC = 1.5;
function drawRun(D, n, tf, col, m, fut, id, sc = SC, zoff = 0) {
  if (tf < 0 || tf >= n - 1) return false; const i = Math.floor(tf); lerpS(D, i, tf - i, G); const sub = G[Y] + 1.5 < U.uWater.value;
  Object.assign(O, { x: G[X], y: G[Y], z: zoff, yaw: G[VX] < 0 ? Math.PI : 0, sc, col, coat: col, mode: m, alev: col, fl: 0.9, far: m > 1 ? 1 : 0, vx: G[VX], vy: G[VY], id }); rigs.add(O, toSt(G)); if (!sub) light(O.hx, O.hy, O.hz, 34, col, 1.5);
  let c = 0; for (let q = 0; q <= 15; q++) { const t = Math.max(0, i - q * 4), o = t * NF; tmpP[c++] = q ? D[o] : G[X]; tmpP[c++] = (q ? D[o + 1] : G[Y]) + 1.3 * sc / 1.32; tmpP[c++] = zoff; } trails.add(tmpP, 16, col, 0.62 * sc / SC, 0.02, sub ? 0.25 : 0.85, 0);
  if (fut && !sub) { c = 0; for (let q = 0; q <= 26; q++) { const t = Math.min(n - 1, i + q * 4), o = t * NF; tmpP[c++] = q ? D[o] : G[X]; tmpP[c++] = (q ? D[o + 1] : G[Y]) + 1.1; tmpP[c++] = 0; } trails.add(tmpP, 27, col, 0.16, 0.07, 1.25, 0.25, true); }
  return true;
}
function frame(dt) {
  now += dt; U.uTime.value = now; readPad(); if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on'); if (comboT > 0) comboT -= dt; if (combo && comboT <= 0) combo = 0;
  const dirKey = () => { const d = dirOf(run); return bot || (d > 0 ? K.r || pad.r : K.l || pad.l); };
  let tv = 0, tide = U.uWater.value, d = dirOf(run);
  // --- kipler
  if (mode === 'title') { setHour(1, 1, 0); tide = TIDE[1] + Math.sin(now * 0.5) * 0.9 - 0.4; if (dirKey()) { mode = 'run'; $('title').classList.remove('on'); $('hud').classList.add('on'); say(...TXT[1]); au.mode = 'play'; au.lv = 1; handOff = 0; } }
  else if (mode === 'ready' || mode === 'run') { titleK = Math.max(0, titleK - dt / 1.5); if (run <= RUNS) { setHour(run, run, 0); tide = mix(tide, TIDE[run], 1 - Math.exp(-dt * 3)); } }
  if (mode === 'ready') { if (dirKey() && (T > 0 || tt > 0.2)) begin(); $('go').classList.toggle('on', mode === 'ready' && !bot); $('go').firstElementChild.textContent = d > 0 ? '→' : '←'; tt += dt; }
  if (mode === 'run') { slow = Math.min(1, slow + dt * (slow < 0.4 ? 1.1 : 2.6)); acc += dt * slow; let g = 0; while (acc >= DT && mode === 'run' && g++ < 24) { acc -= DT; tick(); } if (g >= 24) acc = 0; tv = T - 1 + acc / DT; if (mode !== 'run') acc = 0; }
  if (mode === 'rewind') { rew.t += dt; const k = sm(rew.t / rew.d); tv = mix(rew.from, rew.to, k); const i = Math.floor(tv); lerpS(hist, Math.min(i, rew.from - 1), cl(tv - i), S); prev.set(S); if (rew.t >= rew.d) { tv = rew.to; endRewind(); } }
  if (mode === 'ready') tv = T;
  const s = view.s; if (mode === 'run') { const k = acc / DT; s.set(S); s[X] = mix(prev[X], S[X], k); s[Y] = mix(prev[Y], S[Y], k); s[PH] = mix(prev[PH], S[PH], k); } else s.set(S);
  let px = s[X], py = s[Y], pvx = s[VX];

  const post9 = run > RUNS;
  if (post9 && (mode === 'run' || mode === 'ready')) { const f = w.surfs[S[SURF]]; if (f) pz = damp(pz, f.z, 9, dt); } else if (mode === 'run' || mode === 'rewind') pz = 0;

  // --- dönüş: fener yanar, deniz yükselir, saat ilerler
  if (mode === 'turn') {
    const f = tt > 0.8 && dirKeyNext() ? 2.6 : 1; tt += dt * f; const from = dirOf(run), goal = from > 0 ? L - 6 : 6; act.v = Math.abs(goal - act.x) * 5; act.x = damp(act.x, goal, 5, dt); act.ph += act.v * dt * 0.34; act.slide = act.v > 14 ? 1 : 0; act.y = 12;
    const l = cl(tt / 0.2) * (1 - sm((tt - 1.9) / 0.5)); if (from > 0) lampE = l; else lampW = l; flameK = 1 - cl(tt / 0.15) + sm((tt - 2) / 0.4); const k = sm((tt - 0.35) / 1.9); setHour(run, run + 1, k); tide = mix(TIDE[run], TIDE[run + 1], k); camDir = mix(from, -from, sm((tt - 0.4) / 1.7)); act.yaw = sm((tt - 0.9) / 0.6);
    px = act.x; py = act.y; pvx = 0; if (tt > 0.15 && tt < 1.2 && Math.random() < dt * 90) sparks.emit(px, 14, 0, (from > 0 ? 1 : -1) * 16 + rn(3), 30 + rn(6), rn(4), GOLD, 1.4, 0.7, 0.9, -8);
    if (tt > 2.45) { setup(run + 1); flameK = 1; lampE = lampW = 0; act.yaw = 0; mode = 'ready'; tt = 0; say(...TXT[run]); camDir = dirOf(run); d = camDir; }
  }
  // --- son dönüş: deniz yolu yutar, geriye koştuğun yollar kalır
  if (mode === 'climb') {
    const a = tt; tt += dt; px = act.x; py = act.y; const hit = (t) => a < t && tt >= t; lampW = cl(tt / 0.2) * (1 - sm((tt - 5) / 0.35)); flameK = 0.55 + 0.45 * cl((tt - 1) / 0.5); const k = sm((tt - 1.2) / 3.6); setHour(8, 9, k); const q = cl((tt - 1.7) / 5); tide = mix(TIDE[8], TIDE[9], q * q * (3 - 2 * q)); au.flood = Math.sin(q * Math.PI) * 1.5; shake = Math.max(shake, Math.sin(q * Math.PI) * 0.32); camDir = mix(-1, 1, sm((tt - 0.6) / 2.4)); world.seaM.material.uniforms.uCalm.value = sm((tt - 5) / 2);
    if (tt < 1.6) { act.x = damp(act.x, 4, 5, dt); act.v = 0; act.yaw = sm((tt - 0.7) / 0.5); act.y = 12; act.z = 0; }
    else { const m = cl((tt - 1.6) / 4), an = m * Math.PI * 4 + 0, R = mix(22, 8.6, cl(m * 6)); act.x = -18 + Math.cos(an) * R; act.z = Math.sin(an) * R; act.y = mix(12, 36, m); act.v = m < 1 ? 46 : 0; act.spir = m < 1 ? -an - Math.PI / 2 : null; if (m >= 1) { act.x = -9.4; act.z = 0; act.yaw = 1; } }
    act.ph += act.v * dt * 0.34; px = act.x; py = act.y; pz = act.z; pvx = 0;
    if (hit(1.8)) say('Deniz bu kez durmuyor.', '', 3); if (hit(5.1)) au.hit('thunder', 0.8); if (hit(6.9)) say('Yol kalmadı.', '', 2.3); if (hit(9.6)) say('Ama sen buradan sekiz kez geçtin.', '', 4.4); if (hit(4)) buildRibs();
    if (ribs) ribs.forEach((r, i) => { const t0 = 10.2 + i * 0.4; if (hit(t0)) { r.m.visible = true; au.move(i + 1, 'bounce', i * 37, (i - 3.5) / 5, 1); shake = Math.max(shake, 0.2); } if (tt > t0) { r.u.uRev.value = -20 + (tt - t0) * 330; comp[i].on = sm((tt - t0) / 0.6); } });
    if (tt > 14.2) { readyFinal(); say('Koş.', '', 2.4); au.flood = 0; px = S[X]; py = S[Y]; act.spir = null; act.yaw = 0; }
  }
  if (post9 && ribs) {
    const pr = cl((px + 9) / (L + 18)); if (mode === 'run' || mode === 'ready') { setHour(9, 10, Math.pow(pr, 1.35)); camDir = 1; if (mode === 'run') { au.mode = 'final'; au.maj = true; au.lv = 8; } tide = 25; }
    STATUES.forEach((q, i) => { const sL = world.stLamp[i]; if (px > q.x - 78 && !sL.on && mode === 'run') { sL.on = 1; au.hit('lamp'); shake = Math.max(shake, 0.25); for (let e = 0; e < 40; e++) sparks.emit(sL.p.x, sL.p.y, sL.p.z, rn(34), rn(34), rn(20), GOLD, 1.6, 2.6, 1.4, 0); } sL.u.value = damp(sL.u.value, sL.on ? 1 : 0, 6, dt); });
    ribs.forEach((r, i) => { r.u.uRev.value = Math.max(r.u.uRev.value, mode === 'climb' ? -99 : 2000); r.u.uPx.value = px; r.u.uHot.value = damp(r.u.uHot.value, S[SURF] === i && mode === 'run' ? 1 : 0, 7, dt); });
  }
  if (mode === 'end') {
    const a = endT; endT += dt; const hit = (t) => a < t && endT >= t; act.x = damp(act.x, L + 9, 4, dt); act.v = Math.abs(L + 9 - act.x) * 4; act.y = 36; act.z = damp(act.z, 0, 5, dt); act.ph += act.v * dt * 0.34; px = act.x; py = act.y; pz = act.z; pvx = 0; lampE = 1; endCam = sm((endT - 1.2) / 6.5);
    const back = cl((endT - 1.4) / 4.6); handOff = back; if (hit(6)) { au.hit('lamp'); au.hit('horn', 1); flash = 0.5; post.u.uFlC.value.copy(GOLD); ribs.forEach((r) => { r.u.uDay.value = 1; r.m.material.blending = THREE.NormalBlending; }); } lampW = endT > 6 ? 1 : 0; const m = sm((endT - 6.4) / 5); setHour(10, 11, m); tide = mix(25, -4, m); world.seaM.material.uniforms.uCalm.value = 1 - m * 0.4; ribs.forEach((r) => { r.u.uMorph.value = m; r.u.uFar.value = endCam; r.u.uW.value = mix(1.25, 3.3, endCam); }); au.lv = m > 0.4 ? 3 : 8; if (hit(11)) { au.mode = 'title'; } $('hud').classList.remove('on');
    if (hit(6.3)) say('İki fener de yanıyor.', '', 3.6); if (hit(10.6)) { const n = totalTicks * DT, mm = Math.floor(n / 60), ss = (n % 60).toFixed(1).padStart(4, '0'); $('stats').innerHTML = `<b>${mm}:${ss.replace('.', ',')}</b><i>süre</i><b>${deaths}</b><i>geri sarma</i><b>${grazes}</b><i>sıyrık</i><b>${overs}</b><i>kendini geçme</i>`; $('end').classList.add('on'); }
  }
  U.uWater.value = tide; au.flood = au.flood || 0;

  // --- fırtına
  U.uFlash.value *= Math.exp(-dt * 7); if (U.uStorm.value > 0.55) { lightning -= dt; if (lightning <= 0) { lightning = 2.2 + Math.random() * 5; U.uFlash.value = 0.75; setTimeout(() => au.hit('thunder', 0.35 + Math.random() * 0.4), 250 + Math.random() * 500); } }

  // --- karakterler
  rigs.cx = cam.position.x; rigs.cz = cam.position.z; rigs.begin(); trails.begin(); lights = [];
  const sp = Math.hypot(pvx, s[VY]); spdS = damp(spdS, Math.abs(pvx), 5, dt); const cut = mode === 'turn' || mode === 'climb' || mode === 'end';
  if (cut) { Object.assign(st, { v: act.v, vy: 0, air: false, slide: mode === 'turn' ? act.slide : 0, dash: false, spin: 0, ph: act.ph, dive: 0 }); const base = act.face > 0 ? 0 : Math.PI; view.yaw = act.spir != null ? act.spir : base + (mode === 'end' ? 0 : act.yaw * Math.PI); }
  else { toSt(s); const ty = s[FACE] > 0 ? 0 : Math.PI; view.yaw = damp(view.yaw > Math.PI + 0.5 ? view.yaw - 2 * Math.PI : view.yaw, ty, 22, dt); act.x = px; act.y = py; act.face = s[FACE]; act.yaw = 0; act.spir = null; }
  const big = 1 + endCam * 2.2; Object.assign(O, { x: px, y: py, z: pz, yaw: view.yaw, sc: SC * big, col: IVORY, coat: COAT, mode: 0, alev: GOLD, fl: flameK * (1 + 0.15 * Math.sin(now * 31)), vx: cut ? 0 : pvx, vy: cut ? 0 : s[VY], id: 0, far: 0 }); rigs.add(O, st); hv.set(O.hx, O.hy, O.hz); light(O.hx, O.hy, O.hz + 0.9, 60, GOLD, 1.25 * flameK);
  if (mode === 'run' || mode === 'rewind') { const n = Math.min(26, Math.floor(tv / 3)); let c = 0; for (let q = 0; q <= n; q++) { const t = Math.max(0, Math.floor(tv) - q * 3), o = t * NF; tmpP[c++] = q ? hist[o] : px; tmpP[c++] = (q ? hist[o + 1] : py) + 1.75 * SC * (hist[o + SLIDE] ? 0.55 : 1); tmpP[c++] = pz; } const hot = cl((sp - 34) / 30); trails.add(tmpP, n + 1, GOLD, 0.1 + 0.2 * hot, 0.01, 0.35 + 0.65 * hot, 0); if (Math.random() < dt * (8 + sp)) sparks.emit(hv.x, hv.y, hv.z + rn(0.3), pvx * 0.3 + rn(3), 2 + rn(4), rn(3), GOLD, 1.2, 0.28, 0.5, -4); if (s[SLIDE] && Math.random() < dt * 90) sparks.emit(px, py + 0.1, pz + rn(0.6), pvx * 0.5 + rn(5), 3 + Math.random() * 9, rn(5), GOLD, 1.5, 0.22, 0.35, 40); }
  if (run <= RUNS && (mode === 'run' || mode === 'rewind' || mode === 'ready')) for (const [i, g] of sched.entries()) { const r = runOf(g.k), col = g.k === 'dun' ? WHITE : g.opp ? RED : CYAN; drawRun(r.data, r.n, tv + g.off, g.soft ? PALE : col, g.opp ? (g.soft ? 0.55 : 1.25) : 0.7, g.opp && !g.soft, i + 1); }
  if (ribs) comp.forEach((c, i) => {
    if (c.on <= 0) return; c.hot = Math.max(0, c.hot - dt * 2); const col = HOURS[i + 1].own; let x, y, z = c.f.z, v = 40, face = 1;
    if (mode === 'end') { const m = sm((endT - 6.6) / 2.2); const go = i < 4; x = go ? mix(L + 6 - i * 3, -4 + i * 3, cl((endT - 1.2 - i * 0.12) / 4.4)) : L + 2 - i * 3; const mv = go && endT < 6.4 && endT > 1.2; v = mv ? 60 : 0; face = go ? -1 : 1; y = surfY(c.f, x); if (m > 0) { const r = runs[i + 1], tf = (endT * 120 + i * 260) % (r.n - 2), q = Math.floor(tf); lerpS(r.data, q, tf - q, G); x = mix(x, G[X], m); y = mix(y, G[Y], m); z *= 1 - m; v = 45; face = r.dir; } }
    else { const tx = mode === 'run' ? cl(px + c.off * cl(T / 200) + Math.sin(now * 0.8 + i * 2) * 5, -8, L + 8) : -6 + ((i * 5) % 8) * 2.4 + 5; const ox = c.x; c.x = mode === 'run' ? damp(c.x, tx, 7, dt) : tx; x = c.x; v = mode === 'run' ? Math.abs(c.x - ox) / Math.max(dt, 1e-3) : 0; y = surfY(c.f, x); }
    c.ph = (c.ph || i) + v * dt * 0.34; Object.assign(st, { v, vy: 0, air: false, slide: 0, dash: false, spin: 0, ph: c.ph, dive: 0 }); Object.assign(O, { x, y, z, yaw: face > 0 ? 0 : Math.PI, sc: SC * big, col, coat: col, mode: 0.75 * c.on + 0.5 * c.hot + 0.01, alev: col, fl: c.on * (1 + c.hot), vx: v * face, vy: 0, id: i + 1 }); rigs.add(O, st); light(O.hx, O.hy, O.hz, 40, col, 1.3 * c.on);
    let n = 0; if (v > 12) { for (let q = 0; q < 16; q++) { const xx = x - face * q * v * 0.034; tmpP[n++] = xx; tmpP[n++] = (mode === 'end' && endT > 6.6 ? y : surfY(c.f, xx)) + 1.7 * big; tmpP[n++] = z; } trails.add(tmpP, 16, col, 0.4 * big, 0.02, 0.8, 0); }
  });
  rigs.end(); trails.end(); sparks.update(dt * (mode === 'rewind' ? 0.3 : slow));
  world.lampPos.forEach((p, i) => { const v = i ? lampE : lampW; world.beam[i].u.uV.value = v * 1.3; if (v > 0) light(p.x + (i ? -8 : 8), p.y - 14, 12, 500, GOLD, 1.3 * v); });
  if (mode === 'title') { lampW = 0; } else if (mode === 'run' && run <= RUNS) { lampE = damp(lampE, 0, 4, dt); lampW = damp(lampW, 0, 4, dt); }
  lights.sort((a, b) => Math.hypot(a[0] - px, a[1] - py) / a[3] - Math.hypot(b[0] - px, b[1] - py) / b[3]); for (let i = 0; i < NL; i++) { const q = lights[i]; if (q) { U.uL.value[i].set(q[0], q[1], q[2], q[3]); U.uLC.value[i].copy(q[4]).multiplyScalar(q[5]); } else U.uL.value[i].set(0, -999, 0, 0.01); }

  // --- kamera: yola çapraz bakar, hızla genişler
  if (mode === 'run' || mode === 'rewind' || (mode === 'ready' && !post9)) camDir = damp(camDir, d, 4, dt); const near0 = mode === 'ready' && T === 0; const asp = cl(1.6 / cam.aspect, 1, 1.8);
  camY = damp(camY, py, mode === 'rewind' ? 12 : s[VY] < -30 ? 9 : 5.5, dt); if (py - camY > 6) camY = py - 6; if (camY - py > 4.5) camY = py + 4.5; const k = cl(spdS / 60), cz = (mode === 'climb' ? mix(17, 34, sm(tt / 2.5) * (1 - sm((tt - 8.5) / 2))) : 16.5 + k * 2.5) * asp + (post9 ? 3 : 0), cd = camDir;
  vp.set(px - cd * (11.5 + k * 1.5), camY + 6.4 + (post9 || mode === 'climb' ? 2.4 : 0), cz + pz * 0.4); look.set(px + cd * (15 + k * 6), camY + 1.6 + (mode === 'climb' ? -1 : 0), -2); let fov = 58 + k * 17 + (s[DASH] > 0 ? 4 : 0);
  if (mode === 'turn') { const q = Math.sin(Math.PI * cl(tt / 1.9)); vp.z += 13 * q; vp.x -= dirOf(run) * 9 * q; look.y += 11 * q; }
  if (titleK > 0) { const e = sm(titleK), a = now * 0.12; vp.lerp(hv.set(34 + Math.sin(a) * 3, 27 + Math.sin(a * 1.3) * 0.6, 37), e); look.lerp(hv.set(44, 11.2, -40), e); fov = mix(fov, 56, e); }
  if (endCam > 0) { const q = endT - 1.2, a = Math.max(0, endT - 9) * 0.012; vp.lerp(hv.set(-78 + a * 60, 66 - a * 8, 128 - a * 20), endCam); look.lerp(hv.set(210, 12, -20), endCam); fov = mix(fov, 58 * Math.max(1, 1.5 / cam.aspect), endCam); }
  shake = Math.max(0, shake - dt * 2.4); const sh = shake * shake * 1.5; vp.x += Math.sin(now * 71) * sh; vp.y += Math.sin(now * 83 + 1) * sh; vp.y = Math.max(vp.y, tide + 2.2); cam.position.copy(vp); cam.fov = damp(cam.fov, Math.min(fov, 100), 6, dt); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(-cd * k * 0.022); cam.updateProjectionMatrix(); cam.updateMatrixWorld();

  // --- hava, ses, son işlem
  const spk = cl((spdS - 26) / 36); weather.wind.u.uA.value = spk * 0.75; weather.wind.u.uV.value.set(pvx, 0, 0); weather.rain.u.uA.value = cl((U.uStorm.value - 0.15) * 1.1); weather.rain.u.uV.value.set(pvx, 0, 0); weather.rain.visible = U.uStorm.value > 0.16; weather.wind.visible = spk > 0.01;
  world.update(dt, now, cam); flash *= Math.exp(-dt * 9); const PU = post.u; PU.uT.value = now % 100; PU.uSpd.value = spk; PU.uFl.value = flash; PU.uRew.value = damp(PU.uRew.value, mode === 'rewind' ? 1 : 0, 18, dt); if (PU.uRew.value < 0.01) PU.uRew.value = 0; hv.set(px + cd * 14, py, 0).project(cam); PU.uC.value.set(cl(hv.x * 0.5 + 0.5, 0.2, 0.8), cl(hv.y * 0.5 + 0.5, 0.25, 0.75)); PU.uExp.value = 1.08;
  au.ambient(mode === 'rewind' ? 0 : spdS, U.uStorm.value, tide, au.flood); au.tick(); if (mode !== 'title' && mode !== 'end') hud(px, py, tv); $('spd').textContent = Math.round(spdS * 3.6);
  if (popT > 0 && (popT -= dt) <= 0) $('pop').className = '';
}
function dirKeyNext() { const d = -dirOf(run); return bot || (d > 0 ? K.r || pad.r : K.l || pad.l); }

// ---------- küçük harita
const mc = $('map'), mx = mc.getContext('2d'), mb = document.createElement('canvas'), MW = 640, MH = 64; mc.width = mb.width = MW * 2; mc.height = mb.height = MH * 2;
const mX = (x) => 24 + (x / L) * (MW - 48), mY = (y) => MH - 8 - (y + 4) * 1.55;
function mapBg() { const g = mb.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, MW, MH); g.lineWidth = 1.6; g.lineCap = 'round'; for (const f of surfs) { g.beginPath(); for (let i = 0; i < f.n; i += 3) { const x = f.x0 + i * f.st, y = f.h[i]; g.globalAlpha = y < w.water ? 0.16 : f.kind === 'low' ? 0.42 : 0.75; g.strokeStyle = '#f3e9d6'; i ? g.lineTo(mX(x), mY(y)) : g.moveTo(mX(x), mY(y)); } g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#f3e9d6'; for (const x of [10, MW - 10]) { g.beginPath(); g.moveTo(x - 4, MH - 6); g.lineTo(x + 4, MH - 6); g.lineTo(x + 2.4, 14); g.lineTo(x - 2.4, 14); g.fill(); } }
function hud(px, py, tv) {
  if (run > RUNS || mode === 'climb') { mc.style.opacity = 0; return; } mc.style.opacity = 1; mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, mc.width, mc.height); mx.drawImage(mb, 0, 0); mx.setTransform(2, 0, 0, 2, 0, 0); mx.fillStyle = 'rgba(120,200,205,.22)'; const wy = mY(U.uWater.value); mx.fillRect(20, wy, MW - 40, MH - 4 - wy);
  if (mode !== 'turn') for (const g of sched) { const r = runOf(g.k), i = Math.floor(tv) + g.off; if (i < 0 || i >= r.n) continue; mx.fillStyle = g.opp ? '#ff3b4b' : '#8ff0ea'; mx.beginPath(); mx.arc(mX(r.data[i * NF]), mY(r.data[i * NF + 1]) - 2, 3, 0, 7); mx.fill(); }
  mx.fillStyle = '#ffb84d'; mx.beginPath(); mx.arc(mX(px), mY(py) - 2, 4.4, 0, 7); mx.fill(); mx.strokeStyle = '#fff'; mx.lineWidth = 1.2; mx.stroke();
}

// ---------- çizim
const rm = new THREE.Matrix4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), fw = new THREE.Vector3();
function draw() {
  renderer.info.reset(); const wy = U.uWater.value; cam.getWorldDirection(fw); const u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  rcam.position.set(cam.position.x, 2 * wy - cam.position.y, cam.position.z); rcam.up.set(-u.x, u.y, -u.z).negate().set(u.x, -u.y, u.z).negate(); rcam.up.set(-u.x, u.y, -u.z); rcam.lookAt(rcam.position.x + fw.x, rcam.position.y - fw.y, rcam.position.z + fw.z); rcam.updateMatrixWorld(); rcam.projectionMatrix.copy(cam.projectionMatrix); rcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  rm.copy(bias).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse); world.reflM.copy(rm); const V = [world.seaM, weather.wind, weather.rain], vis = V.map((q) => q.visible); V.forEach((q) => (q.visible = false)); U.uClip.value = 1; renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, rcam); U.uClip.value = 0; V.forEach((q, i) => (q.visible = vis[i])); post.render(scene, cam);
}
function postcard() { $('ui').style.visibility = 'hidden'; draw(); const s = $('c'), o = document.createElement('canvas'); o.width = 1920; o.height = 1080; const g = o.getContext('2d'), r = Math.max(1920 / s.width, 1080 / s.height); g.drawImage(s, (1920 - s.width * r) / 2, (1080 - s.height * r) / 2, s.width * r, s.height * r); g.fillStyle = '#fff8ea'; g.textAlign = 'left'; g.font = '900 150px "Big Shoulders Stencil"'; g.fillText('GELGİT', 80, 190); g.font = '500 34px "Barlow Condensed"'; g.fillText('Bu çizgiler senin koşuların.', 86, 244); $('ui').style.visibility = ''; const a = document.createElement('a'); a.download = 'gelgit.png'; a.href = o.toDataURL('image/png'); a.click(); }

let last = performance.now(), fpsN = 0, fpsT = 0, bad = 0, manual = false; const perf = { ms: 0, scale: 1 };
function loop(t) {
  requestAnimationFrame(loop); if (manual) return; const raw = (t - last) / 1000; last = t; if (paused || raw <= 0) return; const dt = Math.min(raw, 0.05); frame(dt); draw();
  if (raw < 0.25) { fpsN++; fpsT += raw; if (fpsT > 1.2) { const a = fpsT / fpsN; perf.ms = a * 1000; bad = a > 0.0195 ? bad + 1 : 0; if (bad >= 2 && scale > 0.5) { scale = Math.max(0.5, scale * 0.84); perf.scale = scale; resize(); bad = 0; } fpsN = fpsT = 0; } }
}
setup(1); au.mode = 'title'; mode = 'title'; setHour(1, 1, 0); U.uWater.value = TIDE[1];
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { frame(0.016); draw(); requestAnimationFrame((t) => { last = t; loop(t); }); document.body.classList.add('ok'); });

// Acemi oyuncu taklidi: yalnız kenarı ve burnunun dibindekini görür, arada kaçırır.
class Naif {
  constructor(q) { this.q = q; this.h = 0; this.i = 0; this.a = 0; this.roll = Math.random(); this.g = null; }
  next(s, t, d, w, runs, sched) {
    const r = { r: d > 0, l: d < 0, d: false, j: this.h > 0, jp: false, dp: false }; if (this.h > 0) this.h--; if (this.cd > 0) this.cd--; const jump = (n) => { if (this.cd > 0) return; r.jp = r.j = true; this.h = n; this.cd = 16; };
    if (s[SURF] >= 0) { const f = w.surfs[s[SURF]], e = d > 0 ? f.x1 - s[X] : s[X] - f.x0; if (f.kind !== 'cable' && e < 5 && this.q > 0.3) jump(36);
      for (const g of sched) if (g.opp) { const o = (t + g.off) * NF, q = runs[g.k]; if (o < 0 || t + g.off >= q.n) continue; const dx = (q.data[o] - s[X]) * d; if (dx > 0 && dx < 34 && Math.abs(q.data[o + 1] - s[Y]) < 3) { if (this.g !== g) { this.g = g; this.roll = Math.random(); } if (this.roll < this.q && dx < 26) jump(30); } }
    } else if (s[VY] < -8 && s[JUMPSX] < 2) { let ok = false; for (const f of w.surfs) { const x = s[X] + s[VX] * 0.12; if (x > f.x0 && x < f.x1 && surfY(f, x) > w.water && surfY(f, x) < s[Y] + 0.5) ok = true; } if (!ok) jump(34); }
    return r;
  }
}
const JUMPSX = 7;
if (location.hash.startsWith('#sinama')) window.__t = {
  manual(v) { manual = v; }, bot(v, r = 5) { bot = v ? new Bot(r) : null; }, adv(sec, fps = 60, each) { for (let i = 0; i < sec * fps; i++) { frame(1 / fps); if (each && each()) break; } draw(); }, get s() { return { mode, run, T, tt, endT, x: S[X], y: S[Y], vx: S[VX], deaths, grazes, overs, ms: perf.ms, scale, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, n: runs.filter(Boolean).length }; },
  load(list, r) { list.forEach((q, i) => { if (!q) return; const evAt = new Map(); q.ev.forEach(([t, k]) => { if (!evAt.has(t)) evAt.set(t, []); evAt.get(t).push(k); }); runs[i] = { ...q, data: Float64Array.from(q.data), evAt }; }); titleK = 0; $('title').classList.remove('on'); $('hud').classList.add('on'); setup(r); camDir = dirOf(r); mode = 'ready'; tt = 1; U.uWater.value = TIDE[r]; cam.fov = 60; }, K, au, U, cam, world, get S() { return S; }, setHour, kill() { die('crash'); }, kart() { postcard(); }, dbg(v) { dbg = v; }, adv1() { frame(1 / 60); }, son() { runs.length = 9; run = 8; buildRibs(); ribs.forEach((r) => (r.m.visible = true)); comp.forEach((c) => (c.on = 1)); setHour(9, 9, 0); world.seaM.material.uniforms.uCalm.value = 1; readyFinal(); U.uWater.value = 25; camDir = 1; camY = 36; }, git(x) { S[X] = x; }, naif(q) { bot = new Naif(q); }, dusur() { act.x = 20; act.y = 12; run = 8; mode = 'climb'; tt = 0; au.mode = 'hush'; camDir = -1; },
};
