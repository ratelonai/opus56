// Gerçek klavye olaylarıyla, gerçek zamanda. node tools/canli.mjs <çıktı> <runs.json>
import pp from 'puppeteer-core'; import fs from 'fs'; import path from 'path';
const [, , out, rj] = process.argv, runs = fs.readFileSync(rj, 'utf8'), W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=user-gesture-required'] });
const url = 'file:///' + path.resolve('index.html').replace(/\\/g, '/') + '#sinama';
const open = async () => { const c = await b.createBrowserContext(), p = await c.newPage(); await p.setViewport({ width: 1600, height: 900 }); p.on('pageerror', (e) => console.log('HATA', e.message)); await p.goto(url); await p.waitForFunction('window.__t'); await W(1500); return p; };
const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 80 }), S = (p) => p.evaluate(() => { const s = window.__t.s; return JSON.stringify([s.mode, s.run, s.T, Math.round(s.x), Math.round(s.y), s.deaths, window.__t.au.on && window.__t.au.c.state]); });
await Promise.all([(async () => { // klavye
  const p = await open(); await p.keyboard.down('ArrowRight'); await W(1700); await p.keyboard.down('Space'); await W(250); await p.keyboard.up('Space'); await shot(p, 'k1'); console.log('klavye', await S(p)); await W(500); await p.keyboard.press('ShiftLeft'); await W(100); await shot(p, 'k2'); await W(2500); console.log(await S(p)); await p.keyboard.up('ArrowRight'); await p.keyboard.press('Escape'); await W(300); await shot(p, 'k3'); await p.keyboard.press('Escape'); await W(200); console.log(await S(p));
})(), (async () => { // kaza + geri sarma + dönüş
  const p = await open(); await p.evaluate((r) => { const t = window.__t; t.load(JSON.parse(r), 5); }, runs); await W(700); await shot(p, 'g0'); await p.evaluate(() => window.__t.bot(true)); await W(5200); await shot(p, 'g1'); await p.evaluate(() => window.__t.kill()); await W(90); await shot(p, 'g2'); await W(170); await shot(p, 'g3'); console.log('kaza', await S(p));
})(), (async () => {
  const p = await open(); await p.evaluate((r) => { const t = window.__t; t.load(JSON.parse(r), 1); t.bot(true); }, runs); await p.waitForFunction("window.__t.s.mode==='turn'", { timeout: 40000 }); await W(350); await shot(p, 'd1'); await W(700); await shot(p, 'd2'); console.log('dönüş', await S(p));
})()]); await b.close();
