import pp from 'puppeteer-core'; import fs from 'fs'; import path from 'path';
const [, , out, rj] = process.argv, W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 }); p.on('pageerror', (e) => console.log('HATA', e.message)); await p.goto('file:///' + path.resolve('index.html').replace(/\\/g, '/') + '#sinama'); await p.waitForFunction('window.__t'); await W(1200);
const S = (n) => p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 82 }), I = async (n) => console.log(n, await p.evaluate(() => { const s = window.__t.s; return JSON.stringify([s.mode, s.run, Math.round(s.x), s.ms.toFixed(1), s.scale]); }));
await p.evaluate((r) => { const t = window.__t; t.au.start(); t.load(JSON.parse(r), 8); t.dusur(); }, fs.readFileSync(rj, 'utf8'));
await W(7600); await S('f1'); await W(4300); await S('f2'); await I('tırmanış'); await p.waitForFunction("window.__t.s.mode==='ready'", { timeout: 9000 }); await p.keyboard.down('ArrowRight'); await W(6500); await p.keyboard.press('Space'); await W(200); await S('f3'); await I('son koşu');
await p.waitForFunction("window.__t.s.mode==='end'", { timeout: 25000 }); await W(4200); await S('f4'); await W(9500); await S('f5'); await I('bitiş'); await b.close();
