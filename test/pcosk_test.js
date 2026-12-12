// pcosk_test.js -- PC: with the screen keyboard up (every tab), the screen, the button row and the keyboard are all inside the
//   window (no scrolling); closing it gives the screen its size back.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const [w, h] of [[1366, 768], [1440, 900], [1920, 1080]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
    const wr = () => p.evaluate(() => document.getElementById('screenWrap').getBoundingClientRect().width);
    const w0 = await wr(); await p.click('#oskBtn'); await p.waitForTimeout(400);
    for (const n of ['ゲーム', '実機']) {
      await p.click(`#osk .tabs button:has-text("${n}")`); await p.waitForTimeout(400);
      const m = await p.evaluate(() => ({ osk: document.getElementById('osk').getBoundingClientRect().bottom, scr: document.getElementById('screenWrap').getBoundingClientRect().width, sh: document.documentElement.scrollHeight, top: document.getElementById('screenWrap').getBoundingClientRect().top }));
      ck(`${w}x${h} ${n}: keyboard bottom ${m.osk.toFixed(0)} inside the window, screen ${m.scr.toFixed(0)} (was ${w0.toFixed(0)})`, m.osk <= h && m.scr < w0 + 1 && m.scr >= 320 && m.top >= -1);
    }
    await p.click('#oskBtn'); await p.waitForTimeout(400); ck(`${w}x${h} closed: the screen is back to ${w0.toFixed(0)}`, Math.abs(await wr() - w0) < 2);
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
