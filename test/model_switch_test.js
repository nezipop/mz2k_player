// model_switch_test.js -- 機種 from the menu while a game runs (2026-12-04): the disks and tapes come out, the new
//   machine starts empty and its picture shows for about 3 s (before, the game in drive 1 booted again on the new machine, as if it was still running).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const res = []; const ck = (name, ok) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name); };
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
  await p.click('[data-demo="demo/XELABLADE.d88"]'); await p.waitForTimeout(500);
  if (await p.isVisible('#dlg')) await p.click('#dlgBtns button');
  await p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await p.waitForTimeout(4000);
  const st = () => p.evaluate(() => ({ model: mz.model, t: mz.cpu.t / 4e6, disks: mz.fdc.disks.filter(d => d).length, tape: mz.tape.loaded() }));
  const art = () => p.evaluate(() => { const a = document.getElementById('machineArt'), r = a.getBoundingClientRect(); return { shown: !a.hidden && a.naturalWidth > 0, src: a.getAttribute('src') || '', flash: a.classList.contains('flash'), under: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id }; });
  let s = await st();
  ck('the demo runs on the MZ-2000 with its disk', s.model === 'mz2000' && s.disks === 1 && s.t > 3);
  for (const m of ['mz80b', 'mz2200', 'mz2000']) {
    await p.selectOption('#model', m); await p.waitForTimeout(800); s = await st();
    ck(m + ': new machine, no disk, no tape, restarted', s.model === m && s.disks === 0 && !s.tape && s.t < 2);
    // its picture for about 3 s (2026-12-04), over the running machine; clicks reach the screen under it
    let a = await art();
    ck(m + ': its picture over the screen, clicks go through', a.shown && a.src.endsWith(m + '.jpg') && a.flash && a.under === 'screen' && s.t > 0.3);
    await p.waitForTimeout(3000); a = await art();
    ck(m + ': the picture is gone after about 3 s, the machine still runs', !a.shown && (await st()).t > s.t + 2);
  }
  const saved = await p.evaluate(async () => { const x = await window.MZStore.get('session'); return x ? (x.drives || []).filter(d => d).length + (x.tape || []).length : 0; });
  ck('the drives stay empty after a reload (session saved)', saved === 0);
  ck('no script errors', errs.length === 0);
  await b.close(); srv.close();
  console.log(res.every(x => x) ? 'model switch: all ok' : 'model switch: FAILED' + (errs.length ? ' ' + errs.join(' | ') : ''));
  process.exit(res.every(x => x) ? 0 : 1);
});
