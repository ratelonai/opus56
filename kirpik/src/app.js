/* ------------------------------------------------------------------ Sahne akışı, kamera, etkileşim ------------------------------------------------------------------ */
(() => {
  const $ = id => document.getElementById(id), canvas = $('sahne');
  let R; try { R = createRenderer(canvas); } catch (e) { $('hata').hidden = false; $('basla').hidden = true; console.error(e); return; }
  const audio = createAudio();
  const S = { time: 0, from: 0, to: 0, s: 1, hold: 1, morph: 1, lamps: HOME.map(h => [...h]), power: [0, 0, 0, 0], hot: [0, 0, 0, 0], ghost: [0, 0, 0, 0], work: 1.6, fade: 0, settled: 0, hideLamp: -1, cam: null };
  const want = [0, 0, 0, 0], flick = [0, 0, 0, 0]; let free = false, holdAuto = false, busy = false, last = null;

  /* ---- küçük zaman makinesi ---- */
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10), tweens = new Set(), waits = new Set();
  const tween = (o, k, to, d, e = ease) => { for (const t of tweens) if (t.o === o && t.k === k) { tweens.delete(t); t.done(); } return new Promise(done => tweens.add({ o, k, a: o[k], b: to, d, t: 0, e, done })); };
  const wait = d => new Promise(done => waits.add({ t: d, done }));
  const advance = dt => {
    for (const t of [...tweens]) { t.t += dt; const u = Math.min(1, t.t / t.d), v = t.e(u); t.o[t.k] = Array.isArray(t.a) ? t.a.map((x, i) => x + (t.b[i] - x) * v) : t.a + (t.b - t.a) * v; if (u >= 1) { tweens.delete(t); t.done(); } }
    for (const w of [...waits]) if ((w.t -= dt) <= 0) { waits.delete(w); w.done(); }
  };

  /* ---- kamera: hedef, sapma, eğim, uzaklık, yatay açı ---- */
  const RAD = Math.PI / 180;
  const SHOT = {
    yigin: { tg: [-1.35, 0.85, 2.0], yaw: 47, pit: 9, d: 5.4, fov: 44 },
    genis: { tg: [0.05, 2.18, 1.45], yaw: 47.5, pit: 1.5, d: 9.7, fov: 52 },
    resim: { tg: [1.02, 1.86, 0], yaw: 33, pit: 2, d: 7.9, fov: 46 },
    kagit: { tg: [-0.45, 2.05, 1.0], yaw: 3, pit: 5, d: 6.0, fov: 55 }
  };
  const C = { ...SHOT.yigin, tg: [...SHOT.yigin.tg], eye: 0, sway: 1 }; let shot = 'yigin', eyeLamp = 0;
  const go = (name, d) => { shot = name; const q = SHOT[name]; while (C.yaw - q.yaw > 180) C.yaw -= 360; while (C.yaw - q.yaw < -180) C.yaw += 360; for (const k of ['tg', 'yaw', 'pit', 'd', 'fov']) tween(C, k, Array.isArray(q[k]) ? [...q[k]] : q[k], d); tween(C, 'eye', 0, d); return wait(d); };
  function camera() {
    const w = innerWidth, h = innerHeight, asp = w / h, sw = C.sway * (1 - C.eye), yaw = (C.yaw + sw * 0.9 * Math.sin(S.time * 0.21)) * RAD, pit = (C.pit + sw * 0.4 * Math.sin(S.time * 0.17 + 1)) * RAD;
    let pos = V.add(C.tg, V.mul([Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)], C.d)), tg = C.tg;
    pos[1] = Math.max(0.12, pos[1]); pos[2] = Math.max(0.35, pos[2]);
    let fov = C.fov; const e = C.eye; if (e > 0) { const L = S.lamps[eyeLamp]; pos = V.mix(pos, L, e); tg = V.mix(tg, PIC.c, e); fov += (46 - fov) * e; }
    S.hideLamp = e > 0.55 ? eyeLamp : -1;
    const f = V.norm(V.sub(tg, pos)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f); let tx = Math.tan(fov * RAD / 2), ty; if (asp > 1.9) { ty = tx / 1.9; tx = ty * asp; } else ty = tx / Math.max(asp, 0.62), tx = ty * asp;
    const n = 0.06, F = 60, A = (F + n) / (n - F), B = 2 * F * n / (n - F), t = [-V.dot(r, pos), -V.dot(u, pos), V.dot(f, pos)];
    const vp = [r[0] / tx, u[0] / ty, -A * f[0], f[0], r[1] / tx, u[1] / ty, -A * f[1], f[1], r[2] / tx, u[2] / ty, -A * f[2], f[2], t[0] / tx, t[1] / ty, A * t[2] + B, -t[2]];
    S.cam = { pos, r, u, f, tx, ty, vp };
  }
  const project = p => { const m = S.cam.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * innerWidth, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * innerHeight, w]; };

  /* ---- lambalar ---- */
  const lamp = (i, on, quiet) => { if (want[i] === (on ? 1 : 0)) return; want[i] = on ? 1 : 0; flick[i] = on ? 0.34 : 0; if (!quiet) audio.click(1 + i * 0.13); sync(); };
  // renkli üçlü ile beyaz lamba birbirini yıkamasın: biri yanınca öteki takım söner
  const toggle = (i, on = !want[i]) => { lamp(i, on); if (on) for (const k of i === 3 ? [0, 1, 2] : [3]) lamp(k, 0, true); };
  const away = (i, a, b) => { const d = V.norm(V.sub(HOME[i], PIC.c)), u = V.norm(V.cross([0, 1, 0], d)); S.lamps[i] = V.add(HOME[i], V.add(V.mul(u, a), [0, b, 0])); };
  const homeL = (i, d) => tween(S.lamps, i, [...HOME[i]], d);
  const offset = i => V.len(V.sub(S.lamps[i], HOME[i]));

  /* ---- çözücü ---- */
  const src = $('cozucu').textContent, worker = new Worker(URL.createObjectURL(new Blob([src + '\nworkerMain();'], { type: 'text/javascript' }))); let job = 0; const jobs = new Map();
  worker.onmessage = e => { const m = e.data, j = jobs.get(m.id); jobs.delete(m.id); if (!j) return; m.error ? j[1](new Error(m.error)) : j[0](m); };
  worker.onerror = e => { for (const j of jobs.values()) j[1](e); jobs.clear(); };
  const solve = (o, tr) => new Promise((a, b) => { const id = ++job; jobs.set(id, [a, b]); worker.postMessage({ id, ...o }, tr || []); });
  let text = 'Sıra sende'; const adopt = m => { last = m; R.setPapers(m); };
  const ready = solve({ text }).then(adopt);

  /* ---- yazı ---- */
  let capT = 0; const say = (t, hold = 4) => { const c = $('altyazi'); clearTimeout(capT); c.classList.remove('gor'); if (!t) return; capT = setTimeout(() => { c.textContent = t; c.classList.add('gor'); capT = setTimeout(() => c.classList.remove('gor'), hold * 1000); }, 260); };

  /* ---- açılış ---- */
  let skipped = false;
  async function show() {
    const alive = () => { if (skipped) throw 0; };
    try {
      audio.start(); audio.click(0.8); await ready; $('perde').classList.add('git'); $('gec').classList.add('gor');
      tween(S, 'work', 0, 1.6); await wait(0.9); alive();
      S.from = 0; S.to = 2; S.s = 0; tween(S, 's', 1, 2.8, t => t); go('genis', 7.5);
      away(0, 1.0, 0.12); lamp(0, 1); await wait(2.7); alive();
      S.from = 2; S.to = 1; S.s = 0; await tween(S, 's', 1, 3.4, t => t); alive();
      await homeL(0, 3.4); alive(); audio.click(1.5); await wait(3.0); alive();
      lamp(0, 0); await wait(0.75); away(1, 0.12, -1.0); lamp(1, 1); say('Aynı kâğıtlar, ikinci lamba.', 4.6); await wait(1.1); await homeL(1, 3.0); alive(); audio.click(1.5); await wait(2.7); alive();
      lamp(1, 0); await wait(0.75); away(2, -1.0, 0.12); lamp(2, 1); say('Üçüncü lamba.', 4.2); await wait(0.9); await homeL(2, 2.8); alive(); audio.click(1.5); await wait(2.5); alive();
      lamp(2, 0); await wait(1.3); alive(); say('Üçü birden.', 4.5); for (const i of [0, 1, 2]) lamp(i, 1, i > 0); go('resim', 5.5); await wait(7.4); alive();
      tween(S, 'hold', 0, 3); await go('kagit', 5.5); alive(); say('Kâğıtlar kımıldıyor. Resim kımıldamıyor.', 5.2); tween(C, 'yaw', -21, 7.5); await wait(6.2); alive();
      go('genis', 5); await wait(3.4); alive(); for (const i of [0, 1, 2]) lamp(i, 0, i > 0); await wait(1.0); alive(); lamp(3, 1); say('Bir de dördüncüsü var.', 4.2); await tween(S, 'hold', 1, 3.4); alive(); audio.click(1.5); await wait(2.2);
    } catch (e) { if (e !== 0) throw e; }
    finally { if (!free) enter(); }
  }
  function enter() { free = true; holdAuto = true; $('gec').classList.remove('gor'); $('masa').classList.add('gor'); $('ses').classList.add('gor'); poke(); setTimeout(() => say(matchMedia('(pointer:coarse)').matches ? 'Lambaları parmağınla sürükle.' : 'Sahnedeki lambaları tutup sürükle.', 6), 900); }
  function skip() { if (free || skipped || !$('gec').classList.contains('gor')) return; skipped = true; const w = [...waits], t = [...tweens]; waits.clear(); tweens.clear(); t.forEach(x => x.done()); w.forEach(x => x.done());
    S.work = 0; S.from = 2; S.to = 1; S.s = Math.min(S.s, 0.35); if (R.count) tween(S, 's', 1, 2.2, x => x); for (let i = 0; i < 4; i++) { S.lamps[i] = [...HOME[i]]; lamp(i, i < 3, true); } S.hold = 0; say(''); go('genis', 2.4); }

  /* ---- yeni resim / yeni söz ---- */
  async function newPicture(file) {
    if (busy || !free) return; busy = true; document.body.classList.add('mesgul');
    try {
      let img = null; if (file) { try { img = await createImageBitmap(file); } catch { say('Bu dosya resim olarak açılamadı.', 4); return; } }
      const res = solve({ image: img, text }, img ? [img] : []);
      S.from = 1; S.to = 2; S.s = 0; const fly = tween(S, 's', 1, 2.2, t => t); lamp(3, 0, true); for (const i of [0, 1, 2]) { lamp(i, 1, i > 0); homeL(i, 1.5); }
      const m = await res; await fly; adopt(m); S.morph = 1; S.from = 2; S.to = 1; S.s = 0; if (shot !== 'resim') go('resim', 4.2); await tween(S, 's', 1, 3.2, t => t); audio.click(1.5); $('balina').hidden = !file;
    } catch (e) { console.error(e); S.from = 2; S.to = 1; tween(S, 's', 1, 2, t => t); say('Bu resmi kâğıda dökemedim.', 4); } finally { busy = false; document.body.classList.remove('mesgul'); }
  }
  async function newText(t) {
    t = cleanText(t); if (!t || busy || !free || t === cleanText(text)) return; busy = true; document.body.classList.add('mesgul');
    try { const m = await solve({ text: t }); text = t; S.morph = 0; adopt(m); homeL(3, 1.2); lamp(3, 1); for (const i of [0, 1, 2]) lamp(i, 0, true); if (shot !== 'genis') go('genis', 3); await tween(S, 'morph', 1, 2.6, x => x); audio.click(1.5); }
    catch (e) { console.error(e); say('Bu söz sığmadı, daha kısasını dene.', 4); } finally { busy = false; document.body.classList.remove('mesgul'); }
  }

  /* ---- arayüz ---- */
  const btn = [0, 1, 2, 3].map(i => $('l' + i)); const sync = () => btn.forEach((b, i) => b.setAttribute('aria-pressed', want[i] ? 'true' : 'false'));
  btn.forEach((b, i) => { b.onclick = () => { toggle(i); if (C.eye > 0.5 && want[i]) eyeLamp = i; }; b.ondblclick = () => homeL(i, 0.8); });
  $('basla').onclick = () => { $('basla').disabled = true; show(); }; $('gec').onclick = skip;
  const views = ['genis', 'resim', 'kagit', 'goz'];
  const view = () => { const cur = C.eye > 0.5 ? 'goz' : shot, n = views[(views.indexOf(cur) + 1) % 4]; if (n === 'goz') { eyeLamp = Math.max(0, want.indexOf(1)); if (!want.includes(1)) toggle(0, true); shot = 'goz'; tween(C, 'eye', 1, 3); say('Lambanın gözünden.', 3.5); } else go(n, 3); }; $('bakis').onclick = view;
  $('soz').onsubmit = e => { e.preventDefault(); newText($('sozyaz').value); $('sozyaz').blur(); };
  $('resimsec').onclick = () => $('dosya').click(); $('dosya').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) newPicture(f); }; $('balina').onclick = () => newPicture(null);
  $('ses').onclick = () => { audio.mute(!audio.muted); $('ses').setAttribute('aria-pressed', audio.muted ? 'false' : 'true'); };
  addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) newPicture(f); });
  let dragDepth = 0; addEventListener('dragenter', e => { e.preventDefault(); if (free) { dragDepth++; document.body.classList.add('birak'); } }); addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('birak'); } }); addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; document.body.classList.remove('birak'); const f = e.dataTransfer.files[0]; if (f) newPicture(f); });
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; } if (!free) { if (e.key === 'Escape') skip(); return; } poke(); if (e.key >= '1' && e.key <= '4') toggle(+e.key - 1); else if (e.key === 'r' || e.key === 'R') for (let i = 0; i < 4; i++) homeL(i, 1); else if (e.key === 'v' || e.key === 'V') view(); else if (e.key === 'm' || e.key === 'M') $('ses').click(); });
  let idle = 0; const poke = () => { document.body.classList.remove('dingin'); clearTimeout(idle); idle = setTimeout(() => { if (free && document.activeElement !== $('sozyaz')) document.body.classList.add('dingin'); }, 6000); };
  addEventListener('pointermove', poke); addEventListener('pointerdown', poke);

  /* ---- sürükleme ---- */
  const grip = [0, 0, 0, 0]; let drag = null, hover = -1; const ptrs = new Map(); let pinch = 0;
  const pick = (x, y, rad) => { let b = -1, bd = rad; for (let i = 0; i < 4; i++) { if (S.hideLamp === i) continue; const a = V.norm(V.sub(PIC.c, S.lamps[i])), p = project(V.sub(S.lamps[i], V.mul(a, 0.13))), d = Math.hypot(p[0] - x, p[1] - y); if (p[2] > 0 && d < bd) { bd = d; b = i; } } return b; };
  const stopCam = () => { for (const t of [...tweens]) if (t.o === C && t.k !== 'eye') { tweens.delete(t); t.done(); } };
  canvas.addEventListener('pointerdown', e => { if (!free) return; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { drag = null; const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
    const i = pick(e.clientX, e.clientY, e.pointerType === 'touch' ? 52 : 40); for (const t of [...tweens]) if (i >= 0 && t.o === S.lamps && t.k === i) { tweens.delete(t); t.done(); }
    drag = i >= 0 ? { i, p: [...S.lamps[i]], x: e.clientX, y: e.clientY, z: V.dot(V.sub(S.lamps[i], S.cam.pos), S.cam.f), snap: offset(i) < 0.001 } : { cam: true, x: e.clientX, y: e.clientY }; if (i >= 0 && !want[i]) toggle(i, true); if (i < 0) stopCam(); });
  canvas.addEventListener('pointermove', e => {
    if (!free) return; if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); C.d = Math.min(13, Math.max(1.6, C.d * pinch / d)); pinch = d; return; }
    if (!drag) { hover = pick(e.clientX, e.clientY, 40); canvas.style.cursor = hover >= 0 ? 'grab' : ''; return; }
    if (drag.cam) { const k = 0.18; if (C.eye > 0.02) { tween(C, 'eye', 0, 1.6); shot = 'serbest'; } C.yaw -= (e.clientX - drag.x) * k; C.pit = Math.min(55, Math.max(-14, C.pit + (e.clientY - drag.y) * k * 0.7)); drag.x = e.clientX; drag.y = e.clientY; if (Math.abs(C.yaw - 48) > 6) shot = 'serbest'; return; }
    canvas.style.cursor = 'grabbing'; const c = S.cam, sx = 2 * c.tx * drag.z / innerWidth, sy = 2 * c.ty * drag.z / innerHeight; let p = V.add(drag.p, V.add(V.mul(c.r, (e.clientX - drag.x) * sx), V.mul(c.u, -(e.clientY - drag.y) * sy)));
    p = [Math.min(2.5, Math.max(-8, p[0])), Math.min(5.4, Math.max(0.5, p[1])), Math.min(9, Math.max(2.7, p[2]))]; const near = V.len(V.sub(p, HOME[drag.i])) < 0.10; if (near && !drag.snap) audio.click(1.5); drag.snap = near; S.lamps[drag.i] = near ? [...HOME[drag.i]] : p;
  });
  const up = e => { ptrs.delete(e.pointerId); drag = null; canvas.style.cursor = ''; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { hover = -1; });
  canvas.addEventListener('dblclick', e => { const i = pick(e.clientX, e.clientY, 40); if (i >= 0) homeL(i, 0.9); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!free) return; stopCam(); C.d = Math.min(13, Math.max(1.6, C.d * Math.exp(e.deltaY * 0.0011))); }, { passive: false });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

  /* ---- döngü ---- */
  let scale = 1, prev = 0, slow = 0, frames = 0; const stat = { ms: 16.7 };
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth * dpr, h = innerHeight * dpr, k = Math.min(1, Math.sqrt(2.4e6 / (w * h))) * scale; R.resize(Math.max(64, Math.round(w * k)), Math.max(64, Math.round(h * k))); };
  function step(dt) {
    S.time += dt; advance(dt);
    for (let i = 0; i < 4; i++) {
      let p = want[i]; if (flick[i] > 0) { flick[i] -= dt; const u = flick[i] / 0.34; p = u > 0.8 ? 0.7 : u > 0.62 ? 0.08 : u > 0.4 ? 0.85 : u > 0.28 ? 0.3 : 1; S.power[i] = p; } else S.power[i] += (p - S.power[i]) * Math.min(1, dt * (p ? 14 : 9)); if (S.power[i] < 0.002) S.power[i] = 0;
      const act = free && (hover === i || (drag && drag.i === i)); S.hot[i] += ((act ? 1 : 0) - S.hot[i]) * Math.min(1, dt * 12); const gh = free && offset(i) > 0.10 && want[i] ? 0.5 : 0; S.ghost[i] += (gh - S.ghost[i]) * Math.min(1, dt * 7);
    }
    if (holdAuto) S.hold += ((want[3] ? 1 : 0) - S.hold) * Math.min(1, dt * 1.0), S.hold = want[3] && S.hold > 0.985 ? 1 : S.hold;
    S.settled = S.to === 1 ? ease(Math.min(1, S.s)) : 0; S.fade += (1 - S.fade) * Math.min(1, dt * 1.4);
    const moving = S.to === 2 ? 0.35 + 0.65 * Math.min(1, S.s * 3) : S.to === 1 && S.s < 1 ? 1 - S.s * S.s : S.morph < 1 ? 0.3 : 0; audio.rustle(moving); audio.lamps(S.power, [0, 1, 2, 3].map(offset)); camera();
  }
  function loop(t) {
    requestAnimationFrame(loop); if (manual) return; const raw = (t - prev) / 1000; prev = t; if (raw <= 0) return; const dt = Math.min(0.05, raw);
    if (raw < 0.25) { stat.ms += (raw * 1000 - stat.ms) * 0.05; frames++; if (frames > 90 && stat.ms > 25) { if (++slow > 40 && scale > 0.5) { scale *= 0.85; slow = 0; frames = 0; } } else slow = 0; }
    fit(); step(dt); if (R.count || S.fade < 1) R.frame(S);
  }
  let manual = false; fit(); camera(); requestAnimationFrame(loop); sync();

  /* ---- denetim: duvardaki gerçek gölgeyi hedef resimle karşılaştır (konsol: olc()) ---- */
  const corr = (a, b) => { let n = a.length, ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { const p = a[i] - ma, q = b[i] - mb; x += p * q; y += p * p; z += q * q; } return x / Math.sqrt(y * z || 1); };
  function measure(over = {}) {
    const s = { ...S, from: 1, to: 1, s: 1, power: [1, 1, 1, 1], ...over }, w = R.readWall(s, PIC.c[0] - PIC.w / 2, PIC.c[1] + PIC.h / 2, PIC.w, PIC.h, GRID.w, GRID.h), o = {};
    for (let i = 0; i < 3; i++) { const t = last.plates[i], d = w[i].map(v => 1 - v); let e = 0; for (let k = 0; k < d.length; k++) e += Math.abs(d[k] - t[k]); o['lamba' + (i + 1)] = { uyum: +corr(d, t).toFixed(4), hata: +(e / d.length).toFixed(4), caprazSizma: +Math.max(...[1, 2].map(j => corr(d, last.plates[(i + j) % 3]) - corr(t, last.plates[(i + j) % 3]))).toFixed(4) }; }
    const m = last.msg, W = R.readWall(s, m.c[0] - MSG.w / 2, m.c[1] + MSG.h / 2, MSG.w, MSG.h, MSG.gw, MSG.gh)[3]; let li = 0, ln = 0, di = 0, dn = 0;
    for (let y = 0; y < MSG.gh; y++) for (let x = 0; x < MSG.gw; x++) { const X = Math.abs((x + 0.5) / MSG.gw - 0.5) * MSG.w, Y = Math.abs((y + 0.5) / MSG.gh - 0.5) * MSG.h; if (X > m.w / 2 || Y > m.h / 2) continue; const k = y * MSG.gw + x; if (m.lit[k]) { li += W[k]; ln++; } else { di += W[k]; dn++; } }
    o.lamba4 = { harfAydinlik: +(li / ln).toFixed(4), cevreAydinlik: +(di / dn).toFixed(4) }; o.kagit = R.count; o.cozulemeyen = last.bad; o.cozumMs = Math.round(last.ms); return o;
  }
  window.olc = measure;
  window.denetim = { S, C, R, want, stat, lamp, go, newPicture, newText, skip, enter, step, project, get last() { return last; }, get free() { return free; }, get busy() { return busy; }, manual: v => { manual = v; }, draw: () => { fit(); camera(); R.frame(S); }, ready };
})();
