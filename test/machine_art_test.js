// machine_art_test.js -- the machine's picture on the screen before the first start (img/machine/, 2026-12-04):
//   MZ-2000 at first, it follows the 機種 menu, it is gone once the MZ runs, and a missing picture leaves the black screen.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
let hideArt = false;   // the second round: a picture that does not load
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(root, u.replace(/^\/$/, '/index.html'));
  if (hideArt && u.startsWith('/img/machine/')) { r.writeHead(404); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
const res = []; const ck = (name, ok) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name); };
srv.listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const art = p => p.evaluate(() => { const a = document.getElementById('machineArt'); return { shown: !a.hidden && a.complete && a.naturalWidth > 0, src: a.getAttribute('src'), cls: document.getElementById('screenWrap').classList.contains('art'), msg: !document.getElementById('msg').hidden }; });
  let p = await b.newPage({ viewport: { width: 1100, height: 1000 } });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1000);
  let a = await art(p);
  ck('first: the MZ-2000 picture under "click to start"', a.shown && /mz2000\.jpg$/.test(a.src) && a.cls && a.msg);
  await p.screenshot({ path: '/tmp/art_start.png' });
  // (2026-12-10: MZ-80K and MZ-700 pictures)
  const pic = {};
  for (const m of ['mz80b', 'mz2200', 'mz80k', 'mz700', 'mz2000']) {
    await p.selectOption('#model', m); await p.waitForTimeout(600); a = await art(p);
    ck('機種 ' + m + ': its picture', a.shown && a.src.endsWith((pic[m] || m) + '.jpg') && a.msg);
    if (m === 'mz700' || m === 'mz80k') await p.screenshot({ path: '/tmp/art_start_' + m + '.png' });
  }
  await p.selectOption('#model', 'mz80b'); await p.waitForTimeout(300);
  await p.mouse.click(500, 300); await p.waitForTimeout(800); a = await art(p);
  ck('started: the picture is gone', !a.shown && !a.cls && !a.msg && await p.evaluate(() => !!window.mz));
  await p.selectOption('#model', 'mz2000'); await p.waitForTimeout(500); a = await art(p);
  ck('機種 changed while running: its picture for a moment (not the start screen)', a.shown && a.src.endsWith('mz2000.jpg') && !a.cls && !a.msg);
  await p.waitForTimeout(3200); a = await art(p);
  ck('... and gone after about 3 s', !a.shown && !a.cls);
  //   (no ROMs here: the MZ-700 says so over its picture; the MZ-80K runs the player's own monitor, and the 700's note goes)
  for (const m of ['mz700', 'mz80k']) {
    await p.selectOption('#model', m); await p.waitForTimeout(500); a = await art(p);
    ck('switched to ' + m + ' while running: its picture for a moment', a.shown && a.src.endsWith(m + '.jpg') && !a.cls && (m === 'mz700' || !a.msg));
    await p.screenshot({ path: '/tmp/art_flash_' + m + '.png' });
    await p.waitForTimeout(3200);
  }
  await p.close();
  hideArt = true;
  p = await b.newPage({ viewport: { width: 1100, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1000); a = await art(p);
  ck('no pictures: black screen, "click to start" as before', !a.shown && !a.cls && a.msg && !errs.length);
  await b.close(); srv.close();
  console.log(res.every(x => x) ? 'machine art: all ok' : 'machine art: FAILED');
  process.exit(res.every(x => x) ? 0 : 1);
});
