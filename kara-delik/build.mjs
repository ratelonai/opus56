// Her şeyi tek bir index.html içine gömer; çift tıklayınca internetsiz açılır.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';
const r = await build({
  entryPoints: [process.argv.includes('--dev') ? 'src/dev.js' : 'src/main.js'], bundle: true, format: 'iife', minify: !process.argv.includes('--dev'),
  target: 'es2021', charset: 'utf8', write: false, legalComments: 'none',
  loader: { '.woff2': 'dataurl' },
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/sablon.html', 'utf8').replace('/*OYUN*/', () => js);
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
