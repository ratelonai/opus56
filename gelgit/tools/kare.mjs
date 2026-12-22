// Kendi tarayıcısını açar, oyunu sürer, kare alır. Kullanım: node tools/kare.mjs <çıktı klasörü> <runs.json> sahne...
import pp from 'puppeteer-core'; import fs from 'fs'; import path from 'path';
const [, , out, rj, ...sc] = process.argv; const t0 = Date.now();
const b = await pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--window-size=1600,900', '--allow-file-access-from-files'] });
const runs = fs.readFileSync(rj, 'utf8');
await Promise.all(sc.map(async (s) => {
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 }); p.on('pageerror', (e) => console.log(s, 'HATA', e.message)); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(s, m.type(), m.text().slice(0, 900)));
  await p.goto('file:///' + path.resolve('index.html').replace(/\\/g, '/') + '#sinama'); await p.waitForFunction('window.__t'); await new Promise((r) => setTimeout(r, 1300));
  const r = await p.evaluate(async (s, runs) => {
    const t = window.__t; t.manual(true); const [k, a, c] = s.split(':'); const n = +a, sec = +c; 
    if (k === 'baslik') t.adv(n || 0.1); if (k === 'kosu') { t.load(JSON.parse(runs), n); t.adv(0.2); t.bot(true); t.adv(sec); }
    if (k === 'akis') { t.naif(n); t.K.r = true; const log = [], D = []; t.dbg(D); let r = 0, d = 0, tm = 0; for (let i = 0; i < 60 * 900; i++) { t.adv1(); const q = t.s; if (q.run !== r || q.mode === 'end') { if (r) log.push(r + ':' + (q.deaths - d) + ' ölüm ' + ((i - tm) / 60).toFixed(0) + 's'); r = q.run; d = q.deaths; tm = i; } if (q.mode === 'end' || q.deaths - d > 14) break; } t.adv(0.1); return [log.join(' | '), D.slice(-16).map((x) => x.join(',')).join(' / '), t.s]; }
    if (k === 'yuksel') { t.load(JSON.parse(runs), 8); t.dusur(); t.adv(n); } if (k === 'final') { t.load(JSON.parse(runs), 8); t.son(); t.adv(0.3); t.K.r = true; t.adv(0.2); t.git(n); t.adv(sec); } if (k === 'gun') { t.load(JSON.parse(runs), 8); t.son(); t.K.r = true; t.adv(0.3); t.git(990); t.adv(3, 60, () => t.s.mode === 'end'); t.adv(n); }
    if (k === 'don' || k === 'son' || k === 'bit') { t.load(JSON.parse(runs), n); t.bot(true); t.adv(60, 60, () => t.s.mode === (k === 'don' ? 'turn' : 'climb')); if (k !== 'don') { t.bot(false); } t.adv(k === 'bit' ? 14.5 : sec); if (k === 'bit') { t.bot(false); t.K.r = true; t.adv(60, 60, () => t.s.mode === 'end' || (sec < 100 && t.s.T > sec * 120)); if (sec >= 100) t.adv(sec - 100); } }
    return t.s;
  }, s, runs);
  await p.screenshot({ path: path.join(out, s.replace(/[:.]/g, '_') + '.jpg'), type: 'jpeg', quality: 82 }); console.log(s, JSON.stringify(r)); await p.close();
}));
await b.close(); console.log(Date.now() - t0, 'ms');
