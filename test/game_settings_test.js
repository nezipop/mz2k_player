// game_settings_test.js -- each game's own settings (2026-12-05): モニタ・走査線・ドットの形・速さ・パッドのボタン.
//   - no game: the keep button hidden; XELA BLADE: keep its settings (green, 強, square dots, x2, pad B = X)
//   - another game (LIMIT OVER): the player's own come back; XELA again: the game's are put on, a note says so
//   - changed while the game's are on: kept for the game, the player's own (localStorage) untouched
//   - the page loaded again: still remembered; 忘れる: the player's own back, the record gone
//   node test/game_settings_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const p = await b.newPage({ viewport: { width: 1100, height: 1000 } }); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  const ui = () => p.evaluate(() => ({ mon: document.getElementById('monitor').value, scan: document.getElementById('scan').value, dots: document.getElementById('dots').checked, speed: document.getElementById('speed').value,
    gpB: document.querySelector('#gpMap label:nth-child(2) select').value, keep: !document.getElementById('gsKeep').hidden, forget: !document.getElementById('gsForget').hidden }));
  const stored = () => p.evaluate(() => ({ set: JSON.parse(localStorage.getItem('mzplayer-settings') || '{}'), gs: JSON.parse(localStorage.getItem('mz2k-game-settings') || '{}') }));
  const demo = async (sel, first) => { await p.evaluate(() => { document.getElementById('foldDemo').open = true; }); await p.click(sel); await p.waitForTimeout(400); if (first) await p.mouse.click(500, 300); await p.waitForTimeout(3500); };
  await p.click('#foldSet summary'); await p.waitForTimeout(200); await p.evaluate(() => document.querySelectorAll('details.sub').forEach(d => { d.open = true; }));
  ck('no game yet: nothing to keep', !(await ui()).keep);
  await demo('[data-demo="demo/XELABLADE.d88"]', true);
  ck('XELA BLADE running: 覚える shown', (await ui()).keep, await p.textContent('#gsNote'));
  await p.click('#gsKeep'); await p.waitForTimeout(200);
  await p.selectOption('#monitor', 'green'); await p.selectOption('#scan', 'strong'); await p.check('#dots'); await p.selectOption('#speed', '2');
  await p.selectOption('#gpMap label:nth-child(2) select', 'X'); await p.waitForTimeout(200);
  let st = await stored(), rec = st.gs.gdab811b8;
  ck('kept for XELA BLADE', rec && rec.monitor === 'green' && rec.scan === 'strong' && rec.dots === true && rec.speed === 2 && rec.gpMap && rec.gpMap[1] === 'X', JSON.stringify(rec));
  ck('the player\'s own untouched', st.set.monitor !== 'green' && st.set.scan !== 'strong' && !st.set.dots && !st.set.gpMap, JSON.stringify(st.set));
  await demo('[data-demo="demo/LIMITOVER.d88"]');
  let u = await ui();
  ck('LIMIT OVER: the player\'s own back', u.mon === 'color' && u.scan === 'off' && !u.dots && u.speed === '1' && u.gpB === '' && u.keep, JSON.stringify(u));
  await demo('[data-demo="demo/XELABLADE.d88"]');
  u = await ui();
  ck('XELA BLADE again: its settings on', u.mon === 'green' && u.scan === 'strong' && u.dots && u.speed === '2' && u.gpB === 'X' && u.forget, JSON.stringify(u));
  ck('a note says so', /覚えた設定/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  ck('the canvas follows (square dots)', await p.evaluate(() => document.getElementById('screenWrap').classList.contains('dots')));
  // the page again
  await p.reload(); await p.waitForTimeout(800);
  u = await ui(); ck('page again, before the game: the player\'s own', u.mon === 'color' && !u.dots, JSON.stringify(u));
  await p.evaluate(() => { document.getElementById('foldSet').open = true; document.querySelectorAll('details.sub').forEach(d => { d.open = true; }); }); await demo('[data-demo="demo/XELABLADE.d88"]', true);
  u = await ui(); ck('page again, XELA BLADE: still remembered', u.mon === 'green' && u.speed === '2', JSON.stringify(u));
  await p.click('#gsForget'); await p.waitForTimeout(300);
  u = await ui(); st = await stored();
  ck('忘れる: the player\'s own back, record gone', u.mon === 'color' && u.scan === 'off' && !u.dots && u.speed === '1' && u.gpB === '' && !st.gs.gdab811b8 && u.keep, JSON.stringify(u) + ' ' + JSON.stringify(st.gs));
  ck('no page errors', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAIL' : 'all ok'); process.exit(fails ? 1 : 0);
});
