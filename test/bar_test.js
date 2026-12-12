// bar_test.js -- phone held upright: the button row is a bar fixed at the bottom with 5 equal cells; 音 opens the volume panel
//   (slider, mute, −, ＋), その他 the rest; opening one closes the other; a tap outside closes them; on a PC nothing of this.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, id);
  const rect = (p, id) => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom }; }, id);
  { // phone, upright
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
    const ids = ['pause', 'sound', 'oskBtn', 'moreBtn'], rs = []; for (const i of ids) rs.push(await rect(p, i));
    const file = await p.evaluate(() => { const r = document.querySelector('label.btn').getBoundingClientRect(); return { x: r.x, w: r.width, b: r.bottom }; });
    ck('bar at the bottom of the window', Math.abs(rs[0].b - 844 + 6) < 12 && rs.every(r => Math.abs(r.y - rs[0].y) < 1));
    ck('five equal cells', rs.every(r => Math.abs(r.w - file.w) < 1.5));
    ck('slider / extras hidden at first', !(await vis(p, 'vol')) && !(await vis(p, 'speed')) && !(await vis(p, 'resetBtn')));
    await p.tap('#sound'); await p.waitForTimeout(150);
    ck('音: slider, −, ＋, mute shown', (await vis(p, 'vol')) && (await vis(p, 'volDn')) && (await vis(p, 'volUp')) && (await vis(p, 'volMute')));
    const sl = await rect(p, 'vol'); ck('slider is big (wide, 40+ high)', sl.w > 250 && sl.h >= 40);
    await p.tap('#volUp'); ck('＋ works: 60', await p.evaluate(() => +document.getElementById('vol').value) === 60);
    await p.tap('#volMute'); ck('mute inside the panel', await p.evaluate(() => !document.getElementById('sound').classList.contains('on')));
    await p.tap('#volMute');
    await p.tap('#moreBtn'); await p.waitForTimeout(150);
    ck('その他 closes the volume panel and shows speed / reset', !(await vis(p, 'vol')) && (await vis(p, 'speed')) && (await vis(p, 'resetBtn')) && (await vis(p, 'model')));
    ck('no 機種 / モニタ label text', await p.evaluate(() => ![...document.querySelectorAll('label.sel')].some(l => /機種|モニタ/.test(l.textContent))));
    await p.touchscreen.tap(100, 150); await p.waitForTimeout(150);
    ck('a tap outside closes the panels', !(await vis(p, 'speed')) && !(await vis(p, 'vol')));
    ck('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  }
  { // PC: as before
    const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
    ck('PC: slider shown, mute-in-panel hidden, bar not fixed', (await vis(p, 'vol')) && !(await vis(p, 'volMute')) && await p.evaluate(() => getComputedStyle(document.querySelector('.bar.main')).position !== 'fixed'));
    await p.click('#sound'); ck('PC: 音 button still mutes', await p.evaluate(() => !document.getElementById('sound').classList.contains('on')));
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
