// src/ içindeki parçaları tek dosyada birleştirir:  node build.mjs
import { readFileSync as r, writeFileSync as w } from 'node:fs';
const f = n => r(new URL(`./src/${n}`, import.meta.url), 'utf8');
const js = (...n) => n.map(f).join('\n');
w(new URL('./index.html', import.meta.url), f('index.src.html').replace('/*COZUCU*/', () => js('pictures.js', 'solver.js')).replace('/*MOTOR*/', () => js('shaders.js', 'render.js', 'audio.js', 'app.js')));
console.log('index.html hazır');
