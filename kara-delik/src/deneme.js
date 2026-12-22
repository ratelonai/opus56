// Yalnızca geliştirme: elle adımlama ve otomatik oyuncu
window.__T = {
  adim(sn, dt = 1 / 30) { const G = window.__G; G.elle = true; for (let t = 0; t < sn; t += dt) { this.bot && this.bot(G, dt); G.adim(dt); } G.ciz(); return [G.perde, +G.gt.toFixed(1), +G.h.R.toFixed(3), G.log.yenen.length, G.kontrol]; },
  // perdeyi bitene kadar otomatik oyna
  bitir(perde, max = 200) { const G = window.__G; const t0 = G.gt; while (G.perde === perde && G.gt - t0 < max) this.adim2(.5); G.ciz(); return [G.perde, +(G.gt - t0).toFixed(1), +G.h.R.toFixed(3), G.log.yenen.length]; },
  adim2(sn, dt = 1 / 30) { const G = window.__G; G.elle = true; for (let t = 0; t < sn; t += dt) { this.bot && this.bot(G, dt); G.adim(dt); } },
  olc(n = 30) { const G = window.__G, gl = G.cz.r.getContext(), b = new Uint8Array(4); const f = () => { G.ciz(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); }; f(); const t = performance.now(); for (let i = 0; i < n; i++) f(); return { ms: +((performance.now() - t) / n).toFixed(1), cagri: G.cz.r.info.render.calls, ucgen: G.cz.r.info.render.triangles, w: G.cz.rs.width, h: G.cz.rs.height, olcek: +G.cz.scale.toFixed(2) }; },
  fare(x, y) { const G = window.__G, I = G.inp; I.hiz = 200; I.x = x * G.ui.w / 2; I.y = y * G.ui.h / 2; I.nx = x; I.ny = y; I.var = true; },
  bot(G) { const I = G.inp, T = window.__T; I.var = true;
    if (G.kontrol === 'el') { if (!G.tutulan) { T.b = (T.b || 0) + 1; if (T.b < 25) return; const P = G.D.props.find(p => p.hand && p.st === 'dur' && !p.kilit) || G.D.props.find(p => p.hand && p.st === 'geri' && !p.kilit); if (!P) return; const p = G.pxOf(P.mesh.position); const nx = p.x / (G.ui.w / 2), ny = p.y / (G.ui.h / 2); T.fare(I.nx + (nx - I.nx) * .3, I.ny + (ny - I.ny) * .3); if (Math.hypot(p.x - I.x, p.y - I.y) < 9 && G.uzP) { G.indi(); T.b = 0; } } else { const p = G.h.px; T.fare(I.nx + (p.x / (G.ui.w / 2) - I.nx) * .06, I.ny + (p.y / (G.ui.h / 2) - I.ny) * .06); } }
    else if (G.kontrol === 'gez') { const P = G.D.props.find(p => (p.st === 'dur' || p.st === 'dus') && !p.kilit && G.uygun(p) && (G.genis ? p.dis : !p.dis)); if (P) { const p = G.pxOf(P.mesh.position); T.fare(I.nx + (p.x / (G.ui.w / 2) - I.nx) * .08, I.ny + (p.y / (G.ui.h / 2) - I.ny) * .08); } else if (G.genis) T.fare(Math.sin(G.gt * .7) * .5, Math.sin(G.gt * .5) * .4); }
    if (G.perde === 'kutu') { T.k = (T.k || 0) + 1; if (T.k > 150 && G.tiklama) G.tiklama(); for (const o of G.ui.og) if (o.click && o.w > 400 && o.gor > .95 && !o.basTi) { o.basTi = 1; o.click(); } }
    if (G.perde === 'ani') G.tusBas = true;
  }
};
