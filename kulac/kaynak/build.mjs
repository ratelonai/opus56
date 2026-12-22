// Tek dosya üretir: ../index.html (çift tıkla açılır, internet gerekmez)
import esbuild from 'esbuild'; import fs from 'fs';
const glsl = { name: 'glsl', setup(b) { b.onLoad({ filter: /src[\\/](abyss|god|post)\.js$/ }, a => ({ contents: fs.readFileSync(a.path, 'utf8') })); } };
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', plugins: [glsl] });
const F = (p, fam, st, rng) => `@font-face{font-family:'${fam}';font-style:${st};font-weight:400;src:url(data:font/woff2;base64,${fs.readFileSync('node_modules/@fontsource/' + p).toString('base64')}) format('woff2');unicode-range:${rng}}`;
const L = 'U+0000-00FF,U+0131,U+2000-206F', X = 'U+0100-0130,U+0132-02BA,U+1E00-1EFF';
const fonts = [['alegreya', 'Alegreya', 'normal'], ['alegreya', 'Alegreya', 'italic'], ['alegreya-sc', 'Alegreya SC', 'normal']].flatMap(([d, f, s]) => [F(`${d}/files/${d}-latin-400-${s}.woff2`, f, s, L), F(`${d}/files/${d}-latin-ext-400-${s}.woff2`, f, s, X)]).join('');
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*JS*/', () => js);
fs.writeFileSync('../index.html', h); console.log('index.html', (h.length / 1048576).toFixed(2), 'MB');
