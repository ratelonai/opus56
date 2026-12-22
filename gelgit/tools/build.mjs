import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, loader: { '.json': 'json' } });
const F = (n, f, w) => ['latin', 'latin-ext'].map((s) => `@font-face{font-family:"${n}";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${f}/files/${f}-${s}-${w}-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${s === 'latin' ? 'U+0000-00FF,U+0131,U+2000-206F,U+2190-2193,U+00D7' : 'U+0100-0130,U+0132-02FF'}}`).join('');
let h = fs.readFileSync('src/sayfa.html', 'utf8'); const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
h = h.replace('/*FONTS*/', () => F('Big Shoulders Stencil', 'big-shoulders-stencil', 800) + F('Big Shoulders Stencil', 'big-shoulders-stencil', 900) + F('Barlow Condensed', 'barlow-condensed', 500) + F('Barlow Condensed', 'barlow-condensed', 600)).replace('/*JS*/', () => js);
fs.writeFileSync('index.html', h); console.log('index.html', (h.length / 1024).toFixed(0) + ' KB');
