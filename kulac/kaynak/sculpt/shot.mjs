import esbuild from 'esbuild'; import pp from 'puppeteer-core'; import { writeFileSync } from 'fs';
const b = await esbuild.build({ entryPoints: ['sculpt/view.js'], bundle: true, write: false, format: 'iife' });
const br = await pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await br.newPage(); await p.setViewport({ width: 1600, height: 1000 }); p.on('pageerror', e => console.log(String(e))); await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: b.outputFiles[0].text });
await p.evaluate(l => go(l), JSON.parse(process.argv[3])); await p.screenshot({ path: process.argv[2] }); await br.close();
