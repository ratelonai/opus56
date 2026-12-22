// Her şeyi (three.js, fontlar, kod) tek bir index.html içine gömer; çift tıklayınca açılır.
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const f = p => fs.readFileSync('node_modules/@fontsource/' + p).toString('base64');
const face = (fam, w, st, file, range) => `@font-face{font-family:"${fam}";font-weight:${w};font-style:${st};src:url(data:font/woff2;base64,${f(file)}) format("woff2");unicode-range:${range}}`;
const L = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC';
const X = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1EFF';
const css = ['latin', 'latin-ext'].map(s => { const u = s === 'latin' ? L : X; return face('Fraunces', '100 900', 'normal', `../@fontsource-variable/fraunces/files/fraunces-${s}-full-normal.woff2`, u)
  + face('Alegreya Sans', 500, 'normal', `alegreya-sans/files/alegreya-sans-${s}-500-normal.woff2`, u)
  + face('Alegreya Sans', 500, 'italic', `alegreya-sans/files/alegreya-sans-${s}-500-italic.woff2`, u); }).join('');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024 | 0) + ' KB');
