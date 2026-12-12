// autosave_test.js -- 自動セーブ and the backup (2026-12-05).  About 2 minutes (the minute's save is waited for for real).
//   - playing a demo: nothing in the first 20 s; the "自動" slot is written after a minute of play
//   - the page loaded again: the start screen offers 続きから, and it brings the game back (the same game, its time on)
//   - the page hidden (visibilitychange) after 20 s: the auto slot is written again
//   - 自動セーブ off: no 続きから
//   - the backup file: everything (states, settings, game keys) comes back after it was cleared, through ファイルを開く
//   node test/autosave_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok, info) => { console.log((ok ? 'OK ' : 'NG ') + n + (info ? ' ' + info : '')); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 1200 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const auto = () => p.evaluate(async () => { const r = await window.MZStore.get('state:a'); return r ? { time: r.time, name: r.name, n: r.bytes.byteLength } : null; });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1000);
  ck('first visit: no 続きから', !(await p.$('#resumeBtn')));
  await p.evaluate(() => { document.getElementById('foldDemo').open = true; }); await p.click('[data-demo="demo/XELABLADE.d88"]'); await p.waitForTimeout(400); await p.mouse.click(500, 300);
  await p.waitForTimeout(15000);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  await p.waitForTimeout(1500);
  ck('hidden in the first 20 s: nothing saved', !(await auto()));
  await p.waitForTimeout(47000);
  const a1 = await auto();
  ck('after a minute of play: the auto slot', !!a1, a1 && JSON.stringify(a1));
  ck('the auto slot is listed', (await p.textContent('#states')).includes('自動'));
  const id1 = await p.evaluate(() => window.mz.gameId);
  // load again: 続きから
  await p.reload(); await p.waitForTimeout(1200);
  ck('next visit: 続きから on the start screen', await p.isVisible('#resumeBtn'), await p.textContent('#resumeBtn').catch(() => ''));
  await p.click('#resumeBtn'); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({ running: !document.getElementById('msg').hidden ? 0 : 1, id: window.mz && window.mz.gameId, t: window.mz && window.mz.cpu.t }));
  ck('続きから brings the game back', after.running && after.id === id1 && after.t > 60 * 4e6 * 0.5, JSON.stringify(after));
  // hidden after 20 s: written again
  await p.waitForTimeout(21000);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  await p.waitForTimeout(2000);
  const a2 = await auto();
  ck('hidden after 20 s: the auto slot written again', a2 && a2.time > a1.time);
  ck('storage note shown', ((await p.textContent('#keepNote')) || '').includes('バックアップ'), await p.textContent('#keepNote'));
  // the backup
  await p.evaluate(() => { document.getElementById('foldState').open = true; });
  await p.evaluate(() => localStorage.setItem('mz2k-pads', JSON.stringify({ gtest: { rows: [['SPACE']] } })));
  await p.click('#qSave'); await p.waitForTimeout(1000);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#backupOut')]);
  const file = path.join(os.tmpdir(), 'mz2k_backup_test.mz2kb'); await dl.saveAs(file);
  ck('backup file name', /^MZ-2K_backup_\d{8}-\d{6}\.mz2kb$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  await p.evaluate(async () => { await window.MZStore.del('state:q'); await window.MZStore.del('state:a'); localStorage.removeItem('mz2k-pads'); const s = JSON.parse(localStorage.getItem('mzplayer-settings') || '{}'); s.autoSave = false; localStorage.setItem('mzplayer-settings', JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(1200);
  ck('自動セーブ off: no 続きから', !(await p.$('#resumeBtn')) && !(await p.isChecked('#autoSave')));
  await p.setInputFiles('#file', [file]); await p.waitForTimeout(800);
  ck('the backup through ファイルを開く asks first', await p.isVisible('#dlg'), (await p.textContent('#dlgText')).slice(0, 40));
  await Promise.all([p.waitForNavigation(), p.click('#dlgBtns button:text-is("戻す")')]); await p.waitForTimeout(1500);
  const back = await p.evaluate(async () => ({ q: !!(await window.MZStore.get('state:q')), a: !!(await window.MZStore.get('state:a')), pads: localStorage.getItem('mz2k-pads'), autoSave: JSON.parse(localStorage.getItem('mzplayer-settings')).autoSave }));
  ck('the backup brings back the states, the keys and the settings', back.q && back.a && /gtest/.test(back.pads) && back.autoSave === true, JSON.stringify(back));
  ck('続きから again', await p.isVisible('#resumeBtn'));
  // a phone: the finger on 続きから (the screen cancels touchend, so no click comes; 2026-12-05, seen on an iPhone)
  const pc = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), pp = await pc.newPage();
  pp.on('pageerror', e => errs.push(String(e)));
  const tap = async sel => { const bb = await pp.locator(sel).boundingBox(); await pp.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  await pp.goto(`http://127.0.0.1:${port}/`); await pp.waitForTimeout(800);
  await pp.evaluate(() => { document.getElementById('foldDemo').open = true; }); await pp.click('[data-demo="demo/XELABLADE.d88"]'); await pp.waitForTimeout(300); await tap('#msg'); await pp.waitForTimeout(6000);
  const t0 = await pp.evaluate(async () => { const bytes = await MZState.save(window.mz, { name: 'XELA BLADE', drives: [{ name: 'XELA BLADE.d88', key: 'x', orig: null }], tapeNames: [] }); await MZStore.put('state:a', { name: 'XELA BLADE', time: Date.now(), model: 'mz2000', thumb: '', bytes }); return window.mz.cpu.t; });
  await pp.reload(); await pp.waitForTimeout(1200);
  await tap('#resumeBtn'); await pp.waitForTimeout(1500);
  const ph = await pp.evaluate(() => ({ hidden: document.getElementById('msg').hidden, t: window.mz && window.mz.cpu.t }));
  ck('phone: a finger on 続きから brings the game back', ph.hidden && ph.t > t0, JSON.stringify(ph) + ' saved t ' + t0);
  ck('no script errors', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
