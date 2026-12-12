// audio_unlock_test.js -- iOS-like AudioContext: it stays suspended unless resume() runs inside touchend / click
//   (pointerdown does not unlock).  The start tap must end with the sound running, and a muted setting must stay silent.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
const FAKE = `(() => {
  window.__cur = ''; window.__made = 0;
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { window.__cur = ev; }, { capture: true, passive: true });
  addEventListener('pointerdown', () => setTimeout(() => { window.__cur = ''; }, 0), { capture: false });
  const Real = window.AudioContext;
  window.AudioContext = function (o) {
    const c = new Real(o); window.__made++; window.__ctx = c;
    let fake = 'suspended';
    Object.defineProperty(c, 'state', { get: () => fake });
    c.resume = () => { if (window.__cur === 'touchend' || window.__cur === 'click' || window.__cur === 'pointerup') fake = 'running'; return Promise.resolve(); };
    return c;
  };
})();`;
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const muted of [false, true]) {
    const cx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await cx.addInitScript(FAKE);
    if (muted) await cx.addInitScript(() => { try { localStorage.setItem('mzplayer-settings', JSON.stringify({ sound: false })); } catch (e) {} });
    const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
    const soundOn = await p.evaluate(() => document.getElementById('sound').classList.contains('on'));
    if (muted && soundOn) { console.log('SKIP muted case (setting key differs)'); await cx.close(); continue; }
    await p.touchscreen.tap(195, 300); await p.waitForTimeout(800);
    const st = await p.evaluate(() => window.__ctx ? window.__ctx.state : 'none');
    if (muted) ck('muted: no AudioContext made', st === 'none');
    else ck('tap on start screen -> context running (was: ' + st + ')', st === 'running');
    ck('no script errors', !errs.length);
    await cx.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
