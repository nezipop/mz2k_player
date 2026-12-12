// eject_test.js -- the disk / tape a game left are put back on the next visit (as before); with 起動時にディスクとテープを外す
//   they are not; the 2K BASIC buttons start with empty drives and no tape.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.d88': 'application/octet-stream' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const url = `http://127.0.0.1:${port}/`;
  const drive1 = () => p.evaluate(() => document.querySelector('#drives .row .name').textContent.trim());
  const tape = () => p.evaluate(() => document.getElementById('tapeName').textContent.trim());
  const open = async () => { await p.goto(url); await p.waitForTimeout(900); };
  await open();
  await p.click('[data-demo]'); await p.waitForTimeout(1500);
  ck('a demo puts its disk in drive 1', (await drive1()) !== 'なし');
  const had = await drive1();
  await open(); ck('next visit: the disk is back (the old behaviour)', (await drive1()) === had);
  await p.evaluate(() => { document.getElementById('foldSet').open = true; document.querySelectorAll('details.sub').forEach(d => { d.open = true; }); });
  await p.click('#ejectStart'); await p.waitForTimeout(200);
  await open(); ck('with the setting: drive 1 empty after a visit', (await drive1()) === 'なし');
  ck('with the setting: no tape', (await tape()) === 'なし');
  ck('the setting is kept', await p.evaluate(() => { document.getElementById('foldSet').open = true; document.querySelectorAll('details.sub').forEach(d => { d.open = true; }); return document.getElementById('ejectStart').checked; }));
  await p.click('#ejectStart'); await p.waitForTimeout(200);   // setting off again
  await p.click('[data-demo]'); await p.waitForTimeout(1500);
  await open(); ck('setting off again: the disk is back', (await drive1()) === had);
  await p.click('#b2kBoot2'); await p.waitForTimeout(1200);
  ck('2K BASIC button: drive 1 empty', (await drive1()) === 'なし');
  ck('2K BASIC button: no tape', (await tape()) === 'なし');
  await open(); ck('and it stays empty on the next visit', (await drive1()) === 'なし');
  ck('no script errors', !errs.length);
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
