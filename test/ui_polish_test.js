// ui_polish_test.js -- the quick UI fixes (2026-12-06): the start screen's words by pointer, the picture and the words
//   not overlapping on a phone (with and without 続きから), readable links, the phone header on one line, empty state slots
//   with only 保存.   node test/ui_polish_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const u = `http://127.0.0.1:${srv.address().port}/`, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const words = p => p.evaluate(() => { const g = document.querySelector('#msg .go'), vis = e => e.offsetParent !== null || getComputedStyle(e).display !== 'none';
    const t = [...g.querySelectorAll('span')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.textContent).join('|'); return { t, color: getComputedStyle(g.querySelector('b span:not([style*=none])') || g.querySelector('b')).color }; });
  const lap = p => p.evaluate(() => { const a = document.getElementById('machineArt').getBoundingClientRect(), g = document.querySelector('#msg .go b').getBoundingClientRect();   // (the first line of words)
    // the picture's drawn part (object-fit: contain) ends above the words
    const im = document.getElementById('machineArt'), r = Math.min(a.width / im.naturalWidth, a.height / im.naturalHeight), drawnBottom = a.top + a.height / 2 + im.naturalHeight * r / 2; return { drawnBottom: Math.round(drawnBottom), wordsTop: Math.round(g.top) }; });
  // ---- PC
  let p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(u); await p.waitForTimeout(900);
  let w = await words(p);
  ck('PC: クリック / any key words', /クリックで始める/.test(w.t) && /どのキーでも/.test(w.t) && !/タップ/.test(w.t), w.t);
  ck('PC: the start words keep the accent colour (not dimmed)', w.color === 'rgb(123, 224, 160)', w.color);
  ck('PC: the picture and the words do not overlap', (l => l.drawnBottom + 4 <= l.wordsTop)(await lap(p)), JSON.stringify(await lap(p)));
  ck('PC: the header keeps its subtitle', await p.evaluate(() => getComputedStyle(document.querySelector('header h1 small')).display !== 'none'));
  const link = await p.evaluate(() => { const a = document.querySelector('#help a, .card a'); const c = getComputedStyle(a).color.match(/\d+/g).map(Number); const L = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; const lum = 0.2126 * L(c[0]) + 0.7152 * L(c[1]) + 0.0722 * L(c[2]); return { c, ratio: (lum + .05) / (0.0087 + .05) }; });
  ck('links: contrast on the page background is 7 or more', link.ratio >= 7, link.ratio.toFixed(1));
  await p.evaluate(() => { document.getElementById('foldState').open = true; });
  const slots = await p.evaluate(() => [...document.querySelectorAll('#states .srow')].map(r => [r.querySelector('b').textContent, [...r.querySelectorAll('.acts button')].map(x => x.textContent).join('/')]));
  ck('empty slots: only 保存 (自動: none)', JSON.stringify(slots) === JSON.stringify([['自動', ''], ['クイック', '保存'], ['スロット 1', '保存'], ['スロット 2', '保存'], ['スロット 3', '保存']]), JSON.stringify(slots));
  ck('empty 自動 says so', /まだありません/.test(await p.textContent('#states .srow:first-child .info')));
  await p.close();
  // ---- phone
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); p = await c.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(u); await p.waitForTimeout(900);
  w = await words(p);
  ck('phone: タップ, no "any key"', /タップで始める/.test(w.t) && !/クリック|どのキー/.test(w.t), w.t);
  ck('phone: the start words keep the accent colour', w.color === 'rgb(123, 224, 160)', w.color);
  ck('phone: the picture and the words do not overlap', (l => l.drawnBottom + 4 <= l.wordsTop)(await lap(p)), JSON.stringify(await lap(p)));
  const h = await p.evaluate(() => { const hd = document.querySelector('header').getBoundingClientRect(), t = document.querySelector('header h1').firstChild, hb = document.getElementById('helpBtn').getBoundingClientRect(); return { h: Math.round(hd.height), sub: getComputedStyle(document.querySelector('header h1 small')).display, helpTop: Math.round(hb.top), helpBottom: Math.round(hb.bottom) }; });
  ck('phone: the header is one line (60 px or less), 使い方 on it', h.h <= 60 && h.sub === 'none' && h.helpBottom <= h.h + 4, JSON.stringify(h));
  // with 続きから
  await p.evaluate(async () => { await window.MZStore.put('state:a', { name: 'XELA BLADE with a long name', time: Date.now(), model: 'mz2000', thumb: '', bytes: new Uint8Array(10) }); });
  await p.reload(); await p.waitForTimeout(900);
  ck('phone: 続きから shown', await p.isVisible('#resumeBtn'));
  ck('phone: with 続きから the picture and the words still do not overlap', (l => l.drawnBottom + 4 <= l.wordsTop)(await lap(p)), JSON.stringify(await lap(p)));
  ck('phone: the whole message stays inside the screen', await p.evaluate(() => { const s = document.getElementById('screenWrap').getBoundingClientRect(), g = document.querySelector('#msg .go').getBoundingClientRect(); return g.top >= s.top && g.bottom <= s.bottom; }));
  await p.evaluate(() => { document.getElementById('foldState').open = true; });
  const row = await p.evaluate(() => { const r = document.querySelectorAll('#states .srow.empty')[0], b = r.querySelector('button').getBoundingClientRect(), t = r.querySelector('.thumb').getBoundingClientRect(); return { sameRow: b.top < t.bottom && b.bottom > t.top, h: Math.round(r.getBoundingClientRect().height) }; });
  ck('phone: an empty slot is one row (the button beside the picture)', row.sameRow && row.h <= 90, JSON.stringify(row));
  ck('no page errors', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAIL' : 'all ok'); process.exit(fails ? 1 : 0);
});
