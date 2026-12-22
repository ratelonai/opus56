/* ------------------------------------------------------------------
   Resimler: her lamba için bir "kalıp". 0 = ışık geçer, 1 = kâğıt örter.
   ------------------------------------------------------------------ */
const PW = 960, PH = 600;

function newCanvas(w, h) { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const ink = k => { const v = Math.round(255 * (1 - k)); return `rgb(${v},${v},${v})`; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* Balinanın sırt çizgisi; güneşin ufku ve şehrin tabanı da bunu kullanır. */
function backY(x) {
  const P = [[60, 372], [130, 322], [230, 296], [350, 285], [480, 286], [600, 299], [700, 322], [780, 340], [960, 372]];
  for (let i = 0; i < P.length - 1; i++) if (x <= P[i + 1][0]) {
    const [x0, y0] = P[i], [x1, y1] = P[i + 1], t = Math.max(0, (x - x0) / (x1 - x0)), s = t * t * (3 - 2 * t);
    return y0 + (y1 - y0) * (0.5 * t + 0.5 * s);
  }
  return 372;
}

function whaleBody(g) {
  g.beginPath();
  g.moveTo(74, 404);
  g.bezierCurveTo(76, 344, 150, 306, 262, 291);
  g.bezierCurveTo(390, 276, 520, 284, 640, 306);
  g.bezierCurveTo(730, 324, 792, 330, 822, 262);
  g.bezierCurveTo(808, 226, 774, 206, 734, 200);
  g.bezierCurveTo(778, 178, 824, 190, 846, 226);
  g.bezierCurveTo(860, 188, 900, 164, 944, 166);
  g.bezierCurveTo(930, 206, 898, 240, 864, 268);
  g.bezierCurveTo(850, 372, 772, 440, 668, 474);
  g.bezierCurveTo(560, 508, 410, 524, 290, 514);
  g.bezierCurveTo(160, 502, 72, 470, 74, 404);
  g.closePath();
}

function drawWhale() {
  const c = newCanvas(PW, PH), g = c.getContext('2d');
  g.fillStyle = ink(0); g.fillRect(0, 0, PW, PH);
  // altında ince bulut katmanları
  g.lineCap = 'round';
  const R = rng(5);
  for (let i = 0; i < 15; i++) {
    const y = 536 + (i % 5) * 13 + R() * 5, x = 20 + R() * 800, w = 70 + R() * 210;
    g.strokeStyle = ink(0.30 + R() * 0.25); g.lineWidth = 5 + R() * 4;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 7, x + w, y); g.stroke();
  }
  // gövde
  whaleBody(g);
  const gr = g.createLinearGradient(0, 290, 0, 520);
  gr.addColorStop(0, ink(1)); gr.addColorStop(0.52, ink(1)); gr.addColorStop(0.80, ink(0.80)); gr.addColorStop(1, ink(0.62));
  g.fillStyle = gr; g.fill();
  g.save(); whaleBody(g); g.clip();
  // boğaz olukları
  g.strokeStyle = ink(0.05);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    g.lineWidth = 4.6 - t * 1.0;
    g.beginPath();
    g.moveTo(84 + t * 46, 428 + t * 62);
    g.bezierCurveTo(170 + t * 20, 446 + t * 62, 300, 452 + t * 56, 440 - t * 44 + (i % 2) * 22, 430 + t * 74);
    g.stroke();
  }
  // ağız
  g.strokeStyle = ink(0); g.lineWidth = 7;
  g.beginPath(); g.moveTo(66, 404); g.bezierCurveTo(120, 420, 190, 420, 236, 396); g.stroke();
  g.lineWidth = 5; g.beginPath(); g.moveTo(236, 396); g.quadraticCurveTo(250, 388, 253, 376); g.stroke();
  // sırt boyunca benekler
  for (let i = 0; i < 46; i++) {
    const x = 470 + R() * 330, y = 330 + R() * 70 + (x - 470) * 0.02;
    g.fillStyle = ink(0.30); g.beginPath(); g.arc(x, y, 1.8 + R() * 3.2, 0, 7); g.fill();
  }
  g.restore();
  // göz
  g.fillStyle = ink(0); g.beginPath(); g.ellipse(214, 362, 17, 12, -0.12, 0, 7); g.fill();
  g.fillStyle = ink(1); g.beginPath(); g.arc(212, 363, 7.4, 0, 7); g.fill();
  // yüzgeç
  g.beginPath(); g.moveTo(398, 446); g.bezierCurveTo(396, 506, 352, 560, 286, 586); g.bezierCurveTo(380, 590, 470, 548, 500, 462); g.closePath();
  g.fillStyle = ink(1); g.fill(); g.strokeStyle = ink(0); g.lineWidth = 6; g.stroke();
  // kuyruk çizgileri
  g.strokeStyle = ink(0.1); g.lineWidth = 3.2;
  for (const [a, b, q, d] of [[772, 203, 818, 236], [802, 201, 832, 240], [908, 184, 864, 240], [886, 178, 856, 236]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + q) / 2, b + 12, q, d); g.stroke(); }
  return c;
}

function drawCity() {
  const c = newCanvas(PW, PH), g = c.getContext('2d');
  g.fillStyle = ink(0); g.fillRect(0, 0, PW, PH);
  const K = ink(1), H = ink(0), base = x => backY(x) + 3;
  // kaya: sırta oturan, aşağı doğru sivrilen ada
  g.fillStyle = K; g.beginPath(); g.moveTo(212, base(212));
  for (let x = 212; x <= 716; x += 8) g.lineTo(x, base(x));
  const rock = [[700, 340], [662, 352], [640, 384], [606, 380], [588, 414], [552, 402], [528, 444], [498, 426], [470, 466], [440, 428], [412, 446], [390, 404], [352, 412], [332, 372], [296, 368], [272, 334], [236, 322]];
  for (const [x, y] of rock) g.lineTo(x, y); g.closePath(); g.fill();
  g.strokeStyle = H; g.lineWidth = 4;
  for (const l of [[[330, 316], [372, 344], [384, 380]], [[452, 318], [440, 360], [468, 404]], [[560, 326], [540, 356], [548, 380]], [[640, 330], [612, 348]]]) { g.beginPath(); l.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }

  const box = (x, w, h) => { const b = Math.max(base(x), base(x + w)) + 6; g.fillStyle = K; g.fillRect(x, base(x + w / 2) - h, w, h + b - base(x + w / 2)); return base(x + w / 2) - h; };
  const win = (x, y, w, h, arch) => { g.fillStyle = H; g.beginPath(); if (arch) { g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); } else g.rect(x, y, w, h); g.fill(); };
  const dome = (cx, y, r, k = 1) => { g.fillStyle = K; g.beginPath(); g.ellipse(cx, y, r, r * k, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 1.7, y - r * k - 15, 3.4, 17); g.beginPath(); g.arc(cx, y - r * k - 17, 4, 0, 7); g.fill(); };
  const minaret = (x, h) => { const b = base(x); g.fillStyle = K; g.fillRect(x - 5, b - h, 10, h + 6); for (const k of [0.62, 0.8]) g.fillRect(x - 9, b - h * k, 18, 6); g.beginPath(); g.moveTo(x - 7, b - h); g.lineTo(x, b - h - 42); g.lineTo(x + 7, b - h); g.fill(); g.fillStyle = H; g.fillRect(x - 1.8, b - h * 0.74, 3.6, 13); };
  const house = (x, w, h, roof) => { const y = box(x, w, h); g.fillStyle = K; g.beginPath(); if (roof) { g.moveTo(x - 5, y + 1); g.lineTo(x + w / 2, y - roof); g.lineTo(x + w + 5, y + 1); g.fill(); } const n = Math.max(1, Math.floor(w / 15)), m = Math.floor(h / 25); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) win(x + w * (i + 0.5) / n - 3.5, y + 9 + j * 23, 7, 11); };
  const tree = (x, h, r) => { const b = base(x); g.fillStyle = K; g.fillRect(x - 2.5, b - h, 5, h + 4); g.beginPath(); g.ellipse(x, b - h, r, r * 1.15, 0, 0, 7); g.ellipse(x - r * 0.6, b - h + r * 0.6, r * 0.7, r * 0.7, 0, 0, 7); g.ellipse(x + r * 0.6, b - h + r * 0.55, r * 0.72, r * 0.7, 0, 0, 7); g.fill(); };
  const cypress = (x, h) => { const b = base(x); g.fillStyle = K; g.beginPath(); g.moveTo(x, b - h); g.bezierCurveTo(x + 13, b - h * 0.45, x + 9, b, x, b + 3); g.bezierCurveTo(x - 9, b, x - 13, b - h * 0.45, x, b - h); g.fill(); };

  // cami
  minaret(392, 176); minaret(548, 176);
  let y = box(410, 120, 54); g.fillStyle = K; g.fillRect(430, y - 26, 80, 30);
  dome(470, y - 24, 44, 0.92); dome(425, y + 2, 17); dome(515, y + 2, 17);
  for (let i = 0; i < 5; i++) win(419 + i * 22.5, y + 20, 12, 30, true);
  for (let i = 0; i < 5; i++) win(438 + i * 14, y - 17, 7, 13, true);
  // kule
  y = box(300, 42, 122); g.fillStyle = K; g.fillRect(294, y + 4, 54, 9); g.beginPath(); g.moveTo(292, y + 1); g.lineTo(321, y - 56); g.lineTo(350, y + 1); g.fill(); g.fillRect(319.4, y - 74, 3.4, 22);
  for (let i = 0; i < 3; i++) win(303 + i * 13.5, y + 20, 8, 17, true); win(316, y + 58, 9, 16, true); win(316, y + 92, 9, 16, true);
  // evler
  house(256, 38, 56, 20); house(352, 32, 74, 16); house(562, 40, 82, 24); house(606, 34, 58, 18); house(643, 32, 40, 16);
  tree(238, 26, 12); tree(692, 24, 12); cypress(348, 52); cypress(604, 74); cypress(682, 44);
  // balon
  g.save(); g.translate(742, 118); g.fillStyle = K; g.beginPath(); g.moveTo(-9, 62); g.bezierCurveTo(-22, 38, -48, 22, -48, -8); g.arc(0, -8, 48, Math.PI, 0); g.bezierCurveTo(48, 22, 22, 38, 9, 62); g.closePath(); g.fill();
  g.strokeStyle = H; g.lineWidth = 4.5; for (const k of [0.36, 0.0]) { g.beginPath(); g.ellipse(0, -2, Math.max(48 * k * 1.25, 0.1), 54, 0, 0, 7); g.stroke(); }
  g.fillStyle = K; g.fillRect(-9, 74, 18, 15); g.fillRect(-8.5, 60, 2.6, 16); g.fillRect(6, 60, 2.6, 16); g.restore();
  // kuşlar
  g.strokeStyle = K; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [x, y, s] of [[112, 128, 1.25], [172, 92, 1], [196, 150, 0.85], [76, 190, 0.8]]) { g.beginPath(); g.moveTo(x - 26 * s, y - 8 * s); g.quadraticCurveTo(x - 11 * s, y - 15 * s, x, y); g.quadraticCurveTo(x + 11 * s, y - 15 * s, x + 26 * s, y - 8 * s); g.stroke(); }
  return c;
}

function drawSun() {
  const c = newCanvas(PW, PH), g = c.getContext('2d'), cx = 470, cy = 268;
  g.fillStyle = ink(0.10); g.fillRect(0, 0, PW, PH);
  // ışınlar
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2, long = i % 2 === 0, w = long ? 0.062 : 0.036;
    g.fillStyle = ink(long ? 0.74 : 0.5);
    g.beginPath(); g.moveTo(cx + Math.cos(a - w * 0.55) * 236, cy + Math.sin(a - w * 0.55) * 236);
    g.lineTo(cx + Math.cos(a - w) * 900, cy + Math.sin(a - w) * 900); g.lineTo(cx + Math.cos(a + w) * 900, cy + Math.sin(a + w) * 900);
    g.lineTo(cx + Math.cos(a + w * 0.55) * 236, cy + Math.sin(a + w * 0.55) * 236); g.fill();
  }
  // ışınlar kenara doğru söner; resmin çerçevesi görünmez
  const fade = g.createRadialGradient(cx, cy, 250, cx, cy, 500); fade.addColorStop(0, 'rgba(255,255,255,0)'); fade.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = fade; g.fillRect(0, 0, PW, PH);
  g.fillStyle = ink(0.10); g.beginPath(); g.arc(cx, cy, 226, 0, 7); g.fill();
  g.fillStyle = ink(1); g.beginPath(); g.arc(cx, cy, 208, 0, 7); g.fill();
  g.strokeStyle = ink(0.10); g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 190, 0, 7); g.stroke();
  // ufkun altı: suya düşen yansıma
  g.fillStyle = ink(0); g.beginPath(); g.moveTo(0, PH); for (let x = 0; x <= PW; x += 8) g.lineTo(x, backY(x)); g.lineTo(PW, PH); g.fill();
  const R = rng(11); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const y = 546 + (i % 3) * 18, w = 60 + R() * 150, x = 210 + R() * 420;
    g.strokeStyle = ink(0.95); g.lineWidth = 6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8, x + w, y); g.stroke();
  }
  return c;
}

/* tuval -> GW x GH örtme değerleri */
function sampleCoverage(cv, gw, gh, chan = 0) {
  const c = newCanvas(gw, gh), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, gw, gh);
  const d = g.getImageData(0, 0, gw, gh).data, o = new Float32Array(gw * gh);
  for (let i = 0; i < o.length; i++) o[i] = 1 - d[i * 4 + chan] / 255;
  return o;
}

function builtinPlates(gw, gh) { return [drawWhale(), drawCity(), drawSun()].map(c => sampleCoverage(c, gw, gh)); }

/* Kullanıcının resmi: doğrusal ışıkta üç lambanın renklerine ayrıştırılır. */
function photoPlates(img, gw, gh, lampRGB) {
  const c = newCanvas(gw, gh), g = c.getContext('2d', { willReadFrequently: true });
  const iw = img.width, ih = img.height, s = Math.max(gw / iw, gh / ih), w = iw * s, h = ih * s;
  g.fillStyle = '#fff'; g.fillRect(0, 0, gw, gh); g.imageSmoothingQuality = 'high';
  g.drawImage(img, (gw - w) / 2, (gh - h) * 0.38, w, h);
  const d = g.getImageData(0, 0, gw, gh).data, n = gw * gh, L = new Float32Array(n);
  // ışıklılık germe (%1 - %99)
  for (let i = 0; i < n; i++) L[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
  const q = Float32Array.from(L).sort(), lo = Math.min(q[Math.floor(n * 0.01)], 0.35), hi = Math.max(q[Math.floor(n * 0.985)], lo + 0.25);
  const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  // keskinlik için bulanık kopya
  const B = new Float32Array(n);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let a = 0, k = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue; a += L[Y * gw + X]; k++; } B[y * gw + x] = a / k; }
  const M = lampRGB, det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[1][0] * (M[0][1] * M[2][2] - M[0][2] * M[2][1]) + M[2][0] * (M[0][1] * M[1][2] - M[0][2] * M[1][1]);
  const solve = t => { // t = sum lamp_i * x_i
    const d3 = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
    return [d3(t, M[1], M[2]) / det, d3(M[0], t, M[2]) / det, d3(M[0], M[1], t) / det];
  };
  const out = [0, 1, 2].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const sh = (L[i] - B[i]) * 0.9, rgb = [0, 1, 2].map(k => lin(Math.min(1, Math.max(0, (d[i * 4 + k] / 255 + sh - lo) / (hi - lo)))));
    const x = solve(rgb); for (let k = 0; k < 3; k++) out[k][i] = 1 - Math.min(1, Math.max(0, x[k]));
  }
  return out;
}

/* Dördüncü lambanın sözü. Alan metre cinsinden: karanlıkta pozitif, harfin içinde negatif uzaklık. */
const MSG = { w: 5.6, h: 3.0, gw: 448, gh: 240 };
const FONT = s => `700 ${s}px Bahnschrift, "Arial Narrow", Arial, sans-serif`;
const cleanText = t => t.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr-TR');

/* Olası satır bölünmeleri; w,h büyük harf boyuna (cap) göre */
function textLayouts(text) {
  const words = cleanText(text).split(' '), g = newCanvas(8, 8).getContext('2d'), out = [];
  const add = lines => { g.font = FONT(100); out.push({ lines, w: Math.max(...lines.map(l => g.measureText(l).width)) / 71, h: 1 + 1.38 * (lines.length - 1) }); };
  const split = (rest, acc) => { if (acc.length > 3) return; if (!rest.length) { add(acc); return; } for (let i = 1; i <= rest.length; i++) split(rest.slice(i), [...acc, rest.slice(0, i).join(' ')]); };
  split(words, []); return out;
}

/* cap: büyük harf boyu (metre) */
function messageField(layout, cap) {
  const { gw, gh } = MSG, c = newCanvas(gw, gh), g = c.getContext('2d', { willReadFrequently: true }), k = gw / MSG.w, cp = cap * k, s = cp / 0.71;
  g.fillStyle = '#000'; g.fillRect(0, 0, gw, gh); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = FONT(s);
  const H = cp * layout.h; layout.lines.forEach((l, i) => g.fillText(l, gw / 2, gh / 2 - H / 2 + cp + i * cp * 1.38));
  const d = g.getImageData(0, 0, gw, gh).data, n = gw * gh, lit = new Uint8Array(n); for (let i = 0; i < n; i++) lit[i] = d[i * 4] > 127 ? 1 : 0;
  const m = MSG.w / gw, A = edt(lit, gw, gh, 1), Bk = edt(lit, gw, gh, 0), f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = (lit[i] ? -Math.sqrt(Bk[i]) + 0.5 : Math.sqrt(A[i]) - 0.5) * m;
  return { f, lit };
}

/* Kareli uzaklık dönüşümü (Felzenszwalb) : en yakın 'v' değerli pikselin uzaklığı */
function edt(bin, w, h, v) {
  const INF = 1e12, f = new Float64Array(w * h); for (let i = 0; i < f.length; i++) f[i] = bin[i] === v ? 0 : INF;
  const N = Math.max(w, h), a = new Float64Array(N), d = new Float64Array(N), V = new Int32Array(N), z = new Float64Array(N + 1);
  const pass = n => { let k = 0; V[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const r = V[k]; s = (a[q] + q * q - a[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; V[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = V[k]; d[q] = (q - r) * (q - r) + a[r]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) a[y] = f[y * w + x]; pass(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) a[x] = f[y * w + x]; pass(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; }
  return f;
}
