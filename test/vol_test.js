// vol_test.js -- the volume − / ＋ buttons move the volume by 10, stop at 0 and 100, and turn a muted sound on again.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
  const v = () => p.evaluate(() => +document.getElementById('vol').value);
  ck('starts at 50', await v() === 50);
  await p.click('#volUp'); ck('+ -> 60', await v() === 60);
  await p.click('#volDn'); await p.click('#volDn'); ck('− − -> 40', await v() === 40);
  for (let i = 0; i < 12; i++) await p.click('#volUp'); ck('stops at 100', await v() === 100);
  for (let i = 0; i < 12; i++) await p.click('#volDn'); ck('stops at 0', await v() === 0);
  await p.click('#sound'); ck('sound muted', await p.evaluate(() => !document.getElementById('sound').classList.contains('on')));
  await p.click('#volUp'); ck('+ turns the sound on again (10)', await v() === 10 && await p.evaluate(() => document.getElementById('sound').classList.contains('on')));
  await p.evaluate(() => { const e = document.getElementById('vol'); e.value = 53; e.dispatchEvent(new Event('input')); }); await p.click('#volUp'); ck('from 53 -> 60 (steps of 10)', await v() === 60);
  ck('no script errors', !errs.length);
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
