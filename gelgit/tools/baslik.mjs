import opentype from 'opentype.js'; import fs from 'fs';
const f = opentype.loadSync('node_modules/@fontsource/big-shoulders-stencil/files/big-shoulders-stencil-latin-900-normal.woff');
const e = opentype.loadSync('node_modules/@fontsource/big-shoulders-stencil/files/big-shoulders-stencil-latin-ext-900-normal.woff');
let x = 0; const cmds = []; const S = 100, r = (v) => Math.round(v * 100) / 100;
for (const ch of 'GELGİT') { const F = ch === 'İ' ? e : f, g = F.charToGlyph(ch); if (!g.index) console.log('yok', ch); for (const c of g.getPath(x, 0, S).commands) cmds.push(c.type === 'M' || c.type === 'L' ? [c.type, r(c.x), r(c.y)] : c.type === 'Q' ? ['Q', r(c.x1), r(c.y1), r(c.x), r(c.y)] : c.type === 'C' ? ['C', r(c.x1), r(c.y1), r(c.x2), r(c.y2), r(c.x), r(c.y)] : ['Z']); x += (g.advanceWidth / F.unitsPerEm) * S + 6; }
fs.writeFileSync('src/baslik.json', JSON.stringify({ w: x, h: 70, cmds })); console.log(cmds.length, x);
