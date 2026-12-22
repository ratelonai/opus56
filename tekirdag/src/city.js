import * as THREE from 'three';
import { bodySDF } from './cat.js';
import { grad } from './sdf.js';
import { rng, clamp, lerp, ss, damp } from './util.js';
import { U, C, mat } from './shade.js';

export const CC = [.9, -1.1]; // şehir merkezi (x,z)
const R = rng(23);
/* yükseklik haritası */
const G = .15, X0 = -11, Z0 = -10, NX = 170, NZ = 135, HM = new Float32Array(NX * NZ);
for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { let y = 10.5; const x = X0 + i * G, z = Z0 + k * G; for (let s = 0; s < 24 && y > -2; s++) { const d = bodySDF(x, y, z); if (d < .01) break; y -= d; } HM[i + k * NX] = Math.max(y, -2); }
export function height(x, z) { const u = clamp((x - X0) / G, 0, NX - 1.01), v = clamp((z - Z0) / G, 0, NZ - 1.01), i = u | 0, k = v | 0, a = u - i, b = v - k, q = i + k * NX; return lerp(lerp(HM[q], HM[q + 1], a), lerp(HM[q + NX], HM[q + NX + 1], a), b); }
export const slope = (x, z) => { const e = .3; return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]; };

/* geometri kurucu */
export class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.d = []; this.g = []; this.id = 0; this.m = new THREE.Matrix4(); }
  v(x, y, z, nx, ny, nz, c, g) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b); this.d.push(this.id); this.g.push(g[0], g[1], g[2]); }
  quad(a, b, c, d, col, s = -1) { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(e => e / l); const o = this.p.length / 3; this.v(...a, ...n, col, [s, 0, 0]); this.v(...b, ...n, col, [s, 1, 0]); this.v(...c, ...n, col, [s, 1, 1]); this.v(...d, ...n, col, [s, 0, 1]); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  tri(a, b, c, col) { this.quad(a, b, c, c, col); }
  box(x, y, z, w, h, d, col, s = -1) { w /= 2; d /= 2; const q = (...e) => this.quad(...e, col, s), A = [x - w, y, z + d], b = [x + w, y, z + d], c = [x + w, y, z - d], D = [x - w, y, z - d], t = v => [v[0], y + h, v[2]]; q(A, b, t(b), t(A)); q(b, c, t(c), t(b)); q(c, D, t(D), t(c)); q(D, A, t(A), t(D)); q(t(A), t(b), t(c), t(D)); }
  gable(x, y, z, w, h, d, col, wall) { w /= 2; d /= 2; const o = .05, r1 = [x, y + h, z + d + o], r2 = [x, y + h, z - d - o]; const W = w + o, D = d + o, yy = y - o * h / w; this.quad([x + W, yy, z + D], [x + W, yy, z - D], r2, r1, col); this.quad([x - W, yy, z - D], [x - W, yy, z + D], r1, r2, col); this.tri([x - w, y, z + d], [x + w, y, z + d], [x, y + h, z + d], wall); this.tri([x + w, y, z - d], [x - w, y, z - d], [x, y + h, z - d], wall); }
  cyl(x, y, z, r0, r1, h, col, n = 12, s = -1, capT = true) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, r, Y) => [x + Math.sin(t) * r, Y, z + Math.cos(t) * r]; this.quad(p(a, r0, y), p(b, r0, y), p(b, r1, y + h), p(a, r1, y + h), col, s); if (capT && r1 > .001) this.tri([x, y + h, z], p(a, r1, y + h), p(b, r1, y + h), col); } }
  ball(x, y, z, r, col, s = -1, sy = 1) { const n = 7, m = 5; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = (a, b) => { const th = b / m * Math.PI, ph = a / n * 6.2832; return [x + r * Math.sin(th) * Math.sin(ph), y - r * sy * Math.cos(th), z + r * Math.sin(th) * Math.cos(ph)]; }; this.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), col, s); } }
  win(x, y, z, w, h, f, frame) { const s = R(), o = .012, k = (W, H, e, c, sd) => { const q = { 0: [[x - W, y - H, z + e], [x + W, y - H, z + e], [x + W, y + H, z + e], [x - W, y + H, z + e]], 1: [[x + e, y - H, z + W], [x + e, y - H, z - W], [x + e, y + H, z - W], [x + e, y + H, z + W]], 2: [[x + W, y - H, z - e], [x - W, y - H, z - e], [x - W, y + H, z - e], [x + W, y + H, z - e]], 3: [[x - e, y - H, z - W], [x - e, y - H, z + W], [x - e, y + H, z + W], [x - e, y + H, z - W]] }[f]; this.quad(...q, c, sd); }; if (frame) k(w / 2 + .018, h / 2 + .018, o * .5, frame, -1); k(w / 2, h / 2, o, C('#ffb45a'), s); }
}
const WALL = ['#d9694f', '#e9b44c', '#5fa8a0', '#6f93c4', '#ecdcc2', '#cf7f92', '#8fb07a', '#e08a5a', '#a98bc0'].map(C), ROOF = ['#b04a30', '#8c3b2a', '#5d4a58', '#a55a3a'].map(C), WH = C('#f4e8d4'), WOOD = C('#5a3420'), DARK = C('#2a2330'), STONE = C('#b9a88e');

const MV = `attribute float aB;uniform sampler2D uMt;mat4 pm(){int i=int(aB+.5);return mat4(texelFetch(uMt,ivec2(0,i),0),texelFetch(uMt,ivec2(1,i),0),texelFetch(uMt,ivec2(2,i),0),texelFetch(uMt,ivec2(3,i),0));}`;
export const cityMat = tex => mat({
    uniforms: { uMt: { value: tex } }, side: THREE.DoubleSide,
    vs: `attribute vec3 color,aG;${MV}varying vec3 vP,vN,vK,vG;varying float vB,vY;void main(){mat4 m=pm();vec4 w=modelMatrix*m*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*mat3(m)*normal;vK=color;vG=aG;vB=aB;vY=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fs: `varying vec3 vP,vN,vK,vG;varying float vB,vY;void main(){vec3 N=normalize(vN);vec3 c;
    if(vG.x>=2.){float on=smoothstep(0.,.12,uLit); c=vK*(vG.x*.85*mix(.12,1.,on));}
    else{ float sh=shadowAt(vP+N*.06,.0012);
      if(vG.x>=0.){ float lit=step(fract(vG.x*7.3+vB*.137),uLit); float fl=.85+.15*sin(uTime*(1.+vG.x*3.)+vG.x*50.); vec2 q=vG.yz; float mul=smoothstep(.04,.07,abs(q.x-.5))*smoothstep(.03,.06,abs(q.y-.62)); float cur=.6+.4*smoothstep(.0,.35,abs(q.x-.5)); vec3 on=mix(vec3(1.,.5,.16),vec3(1.,.72,.36),vG.x)*2.3*fl*cur*(.7+.5*q.y); vec3 off=vec3(.05,.07,.12)+uAmbT*.12+uSunCol*.1*sh; c=mix(off,on,lit)*mix(.12,1.,mul);}
      else{ float ao=mix(.45,1.,smoothstep(0.,.5,vY)); vec3 a=vK*(.86+.22*step(.5,fract(vY*17.))*.5); c=a*lightAt(vP,N,sh,ao,.25); c+=a*uCityC*uLit*.22*mix(1.2,.45,smoothstep(0.,1.2,vY)); c+=a*uSunCol*pow(1.-max(dot(N,normalize(cameraPosition-vP)),0.),3.)*.2*sh; }
    } gl_FragColor=vec4(fogIt(c,vP),1.);}`
});

export function buildCity() {
  const b = new B(), props = [], pools = [];
  const near = (x, z, r) => props.some(p => p.r && Math.hypot(p.x - x, p.z - z) < r + p.r);
  const prop = (type, x, z, r, yaw, build, o = {}) => { b.id = props.length; const p = { id: b.id, type, x, z, hx: x, hz: z, r, yaw, sc: 1, hop: 0, f: .25 + R() * .7, st: 0, vy: 0, vx: 0, vz: 0, y: 0, rx: 0, rz: 0, ox: 0, oz: 0, lift: 0, ...o }; props.push(p); build(p); return p; };
  /* tramvay yolu */
  const LR = [3.75, 2.35], loop = t => [CC[0] + Math.cos(t) * LR[0], CC[1] + Math.sin(t) * LR[1]];
  const loopD = (x, z) => Math.abs(Math.hypot((x - CC[0]) / LR[0], (z - CC[1]) / LR[1]) - 1) * 2.7;
  prop('rail', 0, 0, 0, 0, () => { for (const o of [-.1, .1]) for (let i = 0; i < 140; i++) { const f = (t, w) => { const c = Math.cos(t), s = Math.sin(t), x = CC[0] + c * (LR[0] + o + w), z = CC[1] + s * (LR[1] + o + w); return [x, height(x, z) + .1, z]; }, a = i / 140 * 6.2832, e = (i + 1) / 140 * 6.2832; b.quad(f(a, .014), f(a, -.014), f(e, -.014), f(e, .014), C('#c9b8a8')); } }, { fix: 1 });
  /* kule */
  const tower = prop('kule', 1.25, -1.75, .75, .2, () => {
    b.cyl(0, -.5, 0, .68, .62, .75, STONE, 18); b.cyl(0, .25, 0, .52, .47, 1.75, C('#cdbb9c'), 18); b.cyl(0, 2, 0, .56, .56, .1, STONE, 18); b.cyl(0, 2.1, 0, .4, .4, .42, C('#ffd58a'), 14, 2.2); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; b.box(Math.sin(a) * .43, 2.1, Math.cos(a) * .43, .05, .42, .05, STONE); }
    b.cyl(0, 2.5, 0, .6, .52, .08, STONE, 18); b.cyl(0, 2.58, 0, .56, .02, 1.05, C('#4d6a78'), 18); b.cyl(0, 3.6, 0, .015, .015, .3, WH, 5); b.ball(0, 3.92, 0, .05, C('#ffcf70'), 3);
    for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832 + f * .35, r = .5 - .013 * f; winRound(b, a, r + .012, .55 + f * .5, .1, .2); }
  }, { f: 1.2 });
  function winRound(b, a, r, y, w, h) { const s = Math.sin(a), c = Math.cos(a), q = (u, v) => [s * r + c * u, y + v, c * r - s * u]; b.quad(q(-w / 2, -h / 2), q(w / 2, -h / 2), q(w / 2, h / 2), q(-w / 2, h / 2), C('#ffb45a'), R()); }
  /* saat kulesi */
  const clock = prop('saat', -1.75, .35, .5, .1, () => {
    const c = C('#e6d3b0'); b.box(0, -.4, 0, .82, .55, .82, STONE); b.box(0, .15, 0, .56, 1.45, .56, c); b.box(0, 1.6, 0, .7, .07, .7, STONE); b.box(0, 1.67, 0, .5, .5, .5, c); b.box(0, 2.17, 0, .64, .06, .64, STONE);
    for (const x of [-.22, .22]) for (const z of [-.22, .22]) b.box(x, 2.23, z, .07, .42, .07, c); b.cyl(0, 2.65, 0, .42, .03, .5, C('#7d2f2a'), 4); b.ball(0, 3.2, 0, .05, C('#ffcf70'), 3); b.cyl(0, 2.3, 0, .15, .07, .2, C('#c8943a'), 10);
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, s = Math.sin(a), k = Math.cos(a), pt = (r, t, e) => { const u = Math.sin(t) * r, v = Math.cos(t) * r; return [s * (.25 + e) + k * u, 1.92 + v, k * (.25 + e) - s * u]; }; for (let i = 0; i < 20; i++) { const t = i / 20 * 6.2832, t2 = (i + 1) / 20 * 6.2832; b.quad(pt(0, 0, .02), pt(.2, t2, .02), pt(.2, t, .02), pt(0, 0, .02), C('#fff0c8'), 2.1); } b.quad(pt(.012, -1.57, .03), pt(.012, 1.57, .03), pt(.17, .06, .03), pt(.17, -.06, .03), DARK); const h5 = 5 / 12 * 6.2832; b.quad(pt(.014, h5 + 1.57, .03), pt(.014, h5 - 1.57, .03), pt(.11, h5 - .1, .03), pt(.11, h5 + .1, .03), DARK); }
    for (let f = 0; f < 4; f++) b.win([0, .28, 0, -.28][f], .75, [.28, 0, -.28, 0][f], .16, .32, f, WH);
  }, { f: 1.1 });
  /* tabela */
  const sign = prop('tabela', 1.2, 2.55, .0, 0, () => { for (const x of [-1.5, 0, 1.5]) b.box(x, -.35, -.05, .05, .75, .05, WOOD); }, { f: .5, wide: 1 });
  /* evler */
  let tries = 0, nH = 0;
  while (nH < 50 && tries++ < 6000) {
    const a = R() * 6.2832, q = Math.sqrt(R()) * 1.0, x = CC[0] + Math.cos(a) * q * 5.7, z = CC[1] + Math.sin(a) * q * 3.7; const w = .44 + R() * .24, d = .42 + R() * .2, r = Math.max(w, d) * .62;
    if (near(x, z, r + .06) || loopD(x, z) < r + .16) continue; const s = slope(x, z); if (Math.hypot(...s) > .75) continue; if (Math.abs(x - 1.2) < 1.9 && Math.abs(z - 2.55) < .5) continue;
    const fl = 1 + (R() * 3.2 | 0), H = fl * .29 + .05, wall = WALL[R() * WALL.length | 0], roof = ROOF[R() * ROOF.length | 0], face = Math.atan2(x - CC[0], (z - CC[1]) * 1.4 + 1.5) * .5; nH++;
    prop('ev', x, z, r, face + (R() - .5) * .5, p => {
      p.H = H; b.box(0, -.5, 0, w + .08, .56, d + .08, WOOD.clone().multiplyScalar(.8)); b.box(0, .06, 0, w, H, d, wall); b.box(0, .06 + H, 0, w + .05, .03, d + .05, WH);
      const top = .09 + H; if (R() < .72) { const h = .2 + R() * .16; b.gable(0, top, 0, w, h, d, roof, wall); b.box(w * .28, top + .02, -d * .15, .08, h + .1, .08, C('#8a5a48')); p.ch = [w * .28, top + h + .12, -d * .15]; } else { b.cyl(0, top, 0, w * .82, .02, .3, roof, 4); }
      const nx = Math.max(2, Math.round(w / .2)), nz = Math.max(1, Math.round(d / .22));
      for (let f = 0; f < fl; f++) { const y = .06 + f * .29 + .17; for (let i = 0; i < nx; i++) { const u = ((i + .5) / nx - .5) * w * .92; if (!(f === 0 && i === 0)) b.win(u, y, d / 2, .085, .13, 0, WH); b.win(u, y, -d / 2, .085, .13, 2, WH); } for (let i = 0; i < nz; i++) { const u = ((i + .5) / nz - .5) * d * .9; b.win(w / 2, y, u, .085, .13, 1, WH); b.win(-w / 2, y, u, .085, .13, 3, WH); } }
      const du = (.5 / nx - .5) * w * .92; b.box(du, .06, d / 2, .1, .19, .03, DARK);
      if (fl > 1 && R() < .7) { const cw = w * .5, cx = w * .12, y = .33; b.box(cx, y, d / 2 + .06, cw, H - .3, .13, wall.clone().lerp(WH, .25)); b.box(cx, y + H - .3, d / 2 + .06, cw + .04, .025, .17, roof); for (let f = 1; f < fl; f++) for (const k of [-1, 1]) b.win(cx + k * cw * .24, .06 + f * .29 + .16, d / 2 + .125, .09, .15, 0, WH); }
    });
  }
  const houses = props.filter(p => p.type === 'ev');
  /* lamba, ağaç, çamaşır, ışık dizisi */
  const place = (n, type, r, sp, build, o) => { let t = 0, k = 0; while (k < n && t++ < 3000) { const a = R() * 6.2832, q = Math.sqrt(R()), x = CC[0] + Math.cos(a) * q * sp[0], z = CC[1] + Math.sin(a) * q * sp[1]; if (near(x, z, r + .02) || Math.abs(loopD(x, z)) < r + .12 || Math.hypot(...slope(x, z)) > .85 || (z > 1.7 && Math.abs(x - 1.2) < 2.2)) continue; k++; prop(type, x, z, r, R() * 6.28, build, o); } };
  const lampB = p => { b.cyl(0, -.4, 0, .022, .016, .95, DARK, 5); b.box(0, .54, 0, .1, .02, .1, DARK); b.ball(0, .62, 0, .055, C('#ffc470'), 4); };
  for (let i = 0; i < 12; i++) { const t = i / 12 * 6.2832 + .1, l = [CC[0] + Math.cos(t) * (LR[0] + .34), CC[1] + Math.sin(t) * (LR[1] + .34)]; if (!near(l[0], l[1], .02)) prop('lamba', l[0], l[1], .05, 0, lampB, { f: .9 }); }
  place(12, 'lamba', .05, [5.4, 3.5], lampB, { f: .8 });
  for (let i = 0; i < 6; i++) { let t = 0; while (t++ < 400) { const x = CC[0] + (R() - .5) * 9, z = CC[1] + (R() - .5) * 6; if (near(x, z, .28) || near(x - .5, z, .05) || near(x + .5, z, .05) || loopD(x, z) < .2) continue; const cloth = i % 2; prop(cloth ? 'camasir' : 'dizi', x, z, .12, (R() - .5) * .8, () => { for (const s of [-.55, .55]) b.cyl(s, -.4, 0, .016, .016, 1.05, WOOD, 5); const y = u => .62 - .14 * (1 - u * u * 3.3); for (let k = 0; k < 9; k++) { const u = (k + .5) / 9 - .5, u2 = u * 1.1; if (cloth) { if (k % 2 === 0 || k === 3) { const c = WALL[R() * WALL.length | 0], h = .14 + R() * .12; b.quad([u2 - .045, y(u) - h, 0], [u2 + .045, y(u) - h, 0], [u2 + .045, y(u), 0], [u2 - .045, y(u), 0], c); } } else b.ball(u2, y(u) - .03, 0, .026, [C('#ffc060'), C('#ff8a5a'), C('#ffe2a0')][k % 3], 4); } }, { f: .7 }); break; } }
  place(30, 'agac', .13, [6.2, 4.1], () => { const h = .5 + R() * .5, c = C('#2f5a45').lerp(C('#4c7a4a'), R()); b.cyl(0, -.4, 0, .03, .03, .55, WOOD, 5); b.cyl(0, .1, 0, .15, .09, h * .5, c, 8); b.cyl(0, .1 + h * .5, 0, .09, .005, h * .5, c, 8); }, { f: .6 });
  /* tramvay */
  const tram = prop('tram', 0, 0, 0, 0, () => { const r = C('#c8281e'); b.box(0, .06, 0, .26, .12, .72, r); b.box(0, .18, 0, .25, .16, .7, WH); b.box(0, .34, 0, .28, .035, .76, r); b.box(0, .02, 0, .2, .05, .5, DARK); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * .16; for (const f of [1, 3]) { const x = f === 1 ? .126 : -.126; b.quad(...(f === 1 ? [[x, .2, z + .06], [x, .2, z - .06], [x, .32, z - .06], [x, .32, z + .06]] : [[x, .2, z - .06], [x, .2, z + .06], [x, .32, z + .06], [x, .32, z - .06]]), C('#ffdc9a'), 2.4); } } b.quad([-.09, .2, .352], [.09, .2, .352], [.09, .32, .352], [-.09, .32, .352], C('#ffdc9a'), 2.4); b.ball(0, .13, .37, .035, C('#fff0c0'), 7); }, { f: 9, free: 1 });
  /* köpek */
  const dh = houses.filter(p => p.z > .6 && Math.abs(p.x - 1) < 4).sort((a, c) => c.z - a.z)[0] || houses[0];
  const dog = prop('kopek', dh.x + .1, dh.z + dh.r + .28, 0, .4, () => { const c = C('#8a5a34'); b.box(0, .06, 0, .09, .08, .18, c); b.box(0, .12, .11, .08, .08, .09, c); b.box(0, .13, .17, .045, .04, .05, DARK); for (const x of [-.03, .03]) for (const z of [-.06, .06]) b.box(x, 0, z, .022, .07, .022, c); b.box(0, .12, -.11, .02, .09, .02, c); }, { f: .9 });
  /* halk */
  const folk = []; for (let i = 0; i < 34; i++) { const h = houses[i % houses.length], a = R() * 6.28; folk.push(prop('halk', h.x + Math.cos(a) * .42, h.z + Math.sin(a) * .42, 0, a, () => { const c = WALL[R() * WALL.length | 0]; b.cyl(0, 0, 0, .042, .028, .1, c, 6); b.ball(0, .125, 0, .03, C('#e8b48c')); b.cyl(0, .14, 0, .03, .003, .07, WALL[R() * WALL.length | 0], 6); if (i % 3 === 0) b.ball(.05, .07, .02, .015, C('#ffc060'), 4); }, { f: .95, ph: R() * 9, home: h, tx: 0, tz: 0, wait: R() * 4 })); }
  /* şemsiyeler */
  for (let i = 0; i < 26; i++) pools.push(prop('semsiye', 0, 0, 0, 0, () => { const n = 10, c1 = WALL[i % WALL.length], c2 = WH; for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const p = (a, t) => { const an = a / n * 6.2832, r = Math.sin(t / 4 * 1.45) * .62; return [Math.sin(an) * r, 1.35 + Math.cos(t / 4 * 1.45) * .42, Math.cos(an) * r]; }; b.quad(p(k, j + 1), p(k + 1, j + 1), p(k + 1, j), p(k, j), k & 1 ? c1 : c2); b.quad(p(k, j), p(k + 1, j), p(k + 1, j + 1), p(k, j + 1), k & 1 ? c1 : c2); } b.cyl(0, .5, 0, .014, .014, 1.3, WOOD, 4); }, { free: 1, sc: 0, used: null }));

  // geometri
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); geo.setAttribute('aG', new THREE.Float32BufferAttribute(b.g, 3)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(b.d, 1)); geo.setIndex(b.i);
  const N = props.length, D = new Float32Array(N * 16), tex = new THREE.DataTexture(D, 4, N, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const m = cityMat(tex);
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
  /* TEKİRDAĞ yazısı */
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const x2 = cv.getContext('2d'), sTex = new THREE.CanvasTexture(cv); sTex.anisotropy = 8;
  const drawSign = () => { x2.clearRect(0, 0, 1024, 192); x2.font = '900 150px Fraunces'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.lineJoin = 'round'; x2.lineWidth = 14; x2.strokeStyle = '#000'; x2.strokeText('TEKİRDAĞ', 512, 104, 980); x2.fillStyle = '#fff'; x2.fillText('TEKİRDAĞ', 512, 104, 980); sTex.needsUpdate = true; }; drawSign();
  const sm = mat({ uniforms: { uT: { value: sTex } }, side: THREE.DoubleSide, vs: `varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fs: `uniform sampler2D uT;varying vec2 vU;varying vec3 vP;void main(){vec4 t=texture2D(uT,vU);if(t.a<.5)discard;vec3 c=mix(vec3(.25,.04,.02)*lightAt(vP,vec3(0,0,1),1.,1.,.4),vec3(1.,.36,.12)*mix(.9,1.9,uLit)+lightAt(vP,vec3(0,0,1),1.,1.,.4)*.2,t.r);gl_FragColor=vec4(fogIt(c,vP),1.);}` });
  const signM = new THREE.Mesh(new THREE.PlaneGeometry(3.7, .69), sm); signM.matrixAutoUpdate = false;

  const depthMat = new THREE.ShaderMaterial({ uniforms: { uMt: { value: tex } }, side: THREE.DoubleSide, vertexShader: `${MV}void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*pm()*vec4(position,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
  /* tüy maskesi: temellerin altı çıplak, sokaklar kısa */
  const glowers = props.filter(p => p.type === 'lamba' || p.type === 'dizi' || p.type === 'kule'), foot = props.filter(p => p.r > 0);
  const mask = (x, z, y) => { const e = Math.hypot((x - CC[0]) / 6.6, (z - CC[1]) / 4.5); let m = lerp(.24, 1, ss(.86, 1.12, e)); if (y < 5) return 1; if (e < 1.2) { m *= ss(.02, .22, loopD(x, z)) * .85 + .15; for (const p of foot) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.r + .12) m *= ss(p.r * .75, p.r + .12, d) * .9 + (p.r > .2 ? 0 : .3); } } return m; };
  const glow = (x, y, z) => { if (y < 4) return 0; let g = 0; for (const p of glowers) { const d2 = (p.x - x) ** 2 + (p.z - z) ** 2, k = p.type === 'kule' ? 1.4 : .75; g += k / (1 + d2 * (p.type === 'kule' ? 1.2 : 4.5)); } for (const p of houses) { const d2 = (p.x - x) ** 2 + (p.z - z) ** 2; g += .13 / (1 + d2 * 3); } return Math.min(g, 1.6) * .5; };

  /* hareket */
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  const st = { tramT: 0, tramV: .22, fallen: 0, all: houses.length + 2, ripple: [], onFall: null };
  const write = p => M.toArray(D, p.id * 16);
  function reset() { for (const p of props) { if (p.free || p.fix) continue; if (p.st || Math.hypot(p.x - p.hx, p.z - p.hz) > .4) { p.sc = 0; p.pop = R() * .7; } p.x = p.hx; p.z = p.hz; p.st = 0; p.rx = p.rz = 0; } for (const u of pools) { u.used = null; u.sc = 0; } st.fallen = 0; signM.visible = true; }
  function update(dt, time, L, body) { // L: kayma şiddeti
    st.tramT += dt * st.tramV * (1 - ss(.2, .7, L));
    for (const p of props) {
      if (p.fix) { M.identity(); write(p); continue; }
      if (p.type === 'semsiye') { if (!p.used) { M.makeScale(0, 0, 0); write(p); continue; } const o = p.used; p.sc = damp(p.sc, o.st === 1 ? 1 : 0, 5, dt); P.set(o.x, o.y + (o.H || .2), o.z); E.set(o.rx * .6, time * .4 + p.id, o.rz * .6); S.setScalar(Math.max(.001, p.sc * (o.type === 'halk' ? .5 : 1.25))); M.compose(P, q.setFromEuler(E), S); write(p); if (o.st === 2) { p.used = null; } continue; }
      if (p.type === 'tram') { const t = st.tramT, a = loop(t), e = loop(t + .06); P.set(a[0], height(a[0], a[1]) + .1, a[1]); M.lookAt(new THREE.Vector3(e[0], height(e[0], e[1]) + .1, e[1]), P, Y); q.setFromRotationMatrix(M); p.x = a[0]; p.z = a[1]; p.y = P.y; S.setScalar(L > 1.2 ? 0 : 1); M.compose(P, q, S); write(p); continue; }
      if (p.st === 0) {
        if (p.type === 'halk' && L < .25) { p.wait -= dt; if (p.wait < 0) { p.wait = 2 + R() * 6; const a = R() * 6.28; p.tx = Math.cos(a) * .42; p.tz = Math.sin(a) * .42; } const gx = p.home.x + p.tx, gz = p.home.z + p.tz, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (d > .04) { p.x += dx / d * dt * .13; p.z += dz / d * dt * .13; p.yaw = Math.atan2(dx, dz); p.lift = Math.abs(Math.sin(time * 11 + p.ph)) * .02; } else p.lift = 0; p.hx = p.x; p.hz = p.z; }
        else {
          const s = slope(p.x, p.z), v = Math.max(0, L - p.f);
          if (v > 0) { const gx = -s[0] * .8, gz = -s[1] * .8 + .55; const k = v * 1.15 * (1 + Math.hypot(...s)); p.x += gx * k * dt; p.z += gz * k * dt; p.hop = Math.max(p.hop, .02 * v); }
          else if (L < .3) { const dx = p.hx - p.x, dz = p.hz - p.z, d = Math.hypot(dx, dz); if (d > .01) { const k = Math.min(d, dt * .3); p.x += dx / d * k; p.z += dz / d * k; } }
          if (p.type === 'halk') p.lift = L > .25 ? Math.abs(Math.sin(time * 9 + p.ph)) * .09 : 0;
          if (Math.hypot(...s) > 1.75 || height(p.x, p.z) < 3) { p.st = 1; p.y = height(p.x, p.z); p.vx = -s[0] * .5; p.vz = Math.max(.8, -s[1] * .6) + 1; p.vy = 1.6; p.t = 0; if (p.type === 'ev' || p.type === 'kule' || p.type === 'saat') st.fallen++; const u = pools.find(u => !u.used); if (u && (p.type === 'ev' || p.type === 'kule' || p.type === 'saat' || p.type === 'halk')) u.used = p; p.um = !!u; st.onFall && st.onFall(p); }
        }
        const h = height(p.x, p.z), s = slope(p.x, p.z); up.set(-s[0], 1, -s[1]).normalize().lerp(Y, p.type === 'ev' || p.type === 'agac' ? .72 : .85).normalize(); let hy = 0;
        for (const r of st.ripple) { const d = Math.hypot(p.x - r.x, p.z - r.z), f = d - r.t * 8.5; hy += Math.exp(-f * f * 1.6) * r.a * Math.exp(-r.t * .75) * .16; }
        if (p.sc < 1) { if (p.pop > 0) p.pop -= dt; else p.sc = damp(p.sc, 1.001, 6, dt); }
        p.hop = damp(p.hop, 0, 5, dt); const w = L > .15 ? Math.sin(time * 13 + p.id * 2.1) * .03 * ss(.15, .8, L) : 0; p.y = h + hy + p.lift;
        q.setFromUnitVectors(Y, up); q2.setFromAxisAngle(Y, p.yaw); q.multiply(q2); E.set(w, 0, w * .7); q.multiply(q2.setFromEuler(E)); P.set(p.x, p.y - (p.type === 'halk' || p.type === 'kopek' ? -.06 : .0) + .04, p.z); S.setScalar(Math.max(.0001, Math.min(1, p.sc))); M.compose(P, q, S);
      } else {
        if (p.st === 1) { p.t += dt; const um = p.um && p.t > .25; p.vy = um ? damp(p.vy, -1.25, 4, dt) : p.vy - 9 * dt; p.vx = damp(p.vx, um ? Math.sin(time + p.id) * .5 : p.vx, 1, dt); p.vz = damp(p.vz, um ? .5 : p.vz, 1.2, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx = um ? Math.sin(time * 1.3 + p.id) * .16 : p.rx + dt * 2; p.rz = um ? Math.cos(time * 1.1 + p.id) * .16 : p.rz + dt; if (p.y < -3) p.st = 2; }
        E.set(p.rx, p.yaw, p.rz); P.set(p.x, p.y, p.z); S.setScalar(p.st === 2 ? 0 : 1); M.compose(P, q.setFromEuler(E), S);
      }
      if (p === sign) { signM.matrix.copy(M).multiply(new THREE.Matrix4().makeTranslation(0, .55, .02)); signM.matrixWorldNeedsUpdate = true; signM.visible = p.st !== 2; }
      write(p);
    }
    tex.needsUpdate = true;
  }
  const topOf = (p, h) => new THREE.Vector3(p.x, p.y + h, p.z);
  return { mesh, signM, props, houses, folk, tower, clock, tram, dog, sign, depthMat, mask, glow, update, reset, st, topOf, drawSign, tris: b.i.length / 3 };
}
