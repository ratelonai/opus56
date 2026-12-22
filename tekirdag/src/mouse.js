import * as THREE from 'three';
import { solid } from './shade.js';
export function buildMouse() {
  const g = new THREE.Group(), fur = solid({ color: '#8d7f78' }), pink = solid({ color: '#eda39a' }), blk = solid({ color: '#0c090b', gloss: 2 }), cream = solid({ color: '#e9dccb' }), navy = solid({ color: '#2f4d84' }), red = solid({ color: '#cf3f2c' }), brass = solid({ color: '#8a6428', gloss: 1 }), lit = solid({ color: '#ffc061', emis: 5 });
  const s = (m, x, y, z, a, b, c, p = g) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), m); o.position.set(x, y, z); o.scale.set(a, b, c); p.add(o); return o; };
  s(fur, 0, .5, 0, .42, .5, .4); s(cream, 0, .47, .1, .33, .42, .34);
  const head = new THREE.Group(); head.position.set(0, 1.08, .06); g.add(head);
  s(fur, 0, 0, 0, .36, .33, .36, head); s(fur, 0, -.06, .24, .2, .17, .24, head); s(cream, 0, -.12, .25, .15, .12, .2, head); s(pink, 0, -.03, .48, .055, .045, .045, head);
  const ears = [-1, 1].map(k => { const e = new THREE.Group(); e.position.set(k * .3, .26, -.05); e.rotation.set(-.1, k * .35, -k * .35); head.add(e); s(fur, 0, .12, 0, .25, .27, .06, e); s(pink, 0, .11, .035, .18, .2, .045, e); return e; });
  const eyes = [-1, 1].map(k => { const e = s(blk, k * .16, .06, .3, .062, .075, .05, head); s(solid({ color: '#fff', emis: 1.5 }), .3, .4, .8, .28, .28, .28, e); return e; });
  const wh = new THREE.BufferGeometry(), wp = []; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -.06 + (i - 1) * .02; wp.push(k * .1, y, .4, k * .12, y - .012, .4, k * .52, y + (i - 1) * .12, .28); } wh.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wh.computeVertexNormals(); head.add(new THREE.Mesh(wh, solid({ color: '#fff', side: 2 })));
  // takke
  const cap = new THREE.Group(); cap.position.set(.02, .24, -.04); cap.rotation.z = -.16; head.add(cap); const cone = new THREE.Mesh(new THREE.ConeGeometry(.26, .55, 24, 8), navy); { const p = cone.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / .55 + .5; p.setX(i, p.getX(i) + t * t * .28); p.setY(i, p.getY(i) - t * t * .14); } cone.geometry.computeVertexNormals(); } cone.position.y = .26; cap.add(cone); const br = new THREE.Mesh(new THREE.TorusGeometry(.25, .055, 10, 28), cream); br.rotation.x = Math.PI / 2; cap.add(br); s(cream, .28, .4, 0, .075, .075, .075, cap);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(.27, .085, 10, 28), red); sc.rotation.x = Math.PI / 2; sc.position.set(0, .84, .02); g.add(sc); s(red, .14, .66, .36, .07, .17, .04).rotation.z = .2;
  for (const k of [-1, 1]) s(pink, k * .2, .05, .26, .13, .06, .2);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .12, -.36], [.25, .06, -.8], [.75, .08, -.85], [1.05, .22, -.5], [1.2, .5, -.45]].map(p => new THREE.Vector3(...p))), 40, .035, 8), pink); g.add(tail);
  // fener
  const arm = s(fur, .4, .68, .2, .085, .085, .27); arm.rotation.y = .7; s(fur, -.3, .6, .28, .085, .2, .085).rotation.set(-.7, 0, .2);
  const lan = new THREE.Group(); lan.position.set(.58, .72, .4); g.add(lan); s(lit, 0, -.24, 0, .1, .13, .1, lan); const cy = (r, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), m); c.position.y = y; lan.add(c); }; cy(.14, .035, -.4, brass); cy(.15, .035, -.09, brass); cy(.05, .05, -.055, brass); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78, c = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 5), brass); c.position.set(Math.sin(a) * .13, -.245, Math.cos(a) * .13); lan.add(c); } const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 6, 16), brass); h.position.y = .02; lan.add(h);
  return { g, head, ears, eyes, lan, lit };
}
export function buildMoth() {
  const g = new THREE.Group(), w = solid({ color: '#efe3cf', emis: .35, side: 2 }), d = solid({ color: '#8a6a50' }); const b = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), d); b.scale.set(.06, .06, .2); g.add(b);
  const sh = new THREE.Shape(); sh.moveTo(0, .1); sh.bezierCurveTo(.2, .36, .5, .4, .52, .22); sh.bezierCurveTo(.5, .02, .3, -.02, .26, -.04); sh.bezierCurveTo(.4, -.14, .3, -.34, .14, -.28); sh.bezierCurveTo(.04, -.22, 0, -.1, 0, -.08);
  const geo = new THREE.ShapeGeometry(sh, 10).rotateX(Math.PI / 2); const ws = [1, -1].map(k => { const o = new THREE.Mesh(geo, w); o.scale.x = k; g.add(o); return o; }); return { g, flap(t) { const a = Math.sin(t * 26) * .95 + .25; ws[0].rotation.z = a; ws[1].rotation.z = -a; } };
}
