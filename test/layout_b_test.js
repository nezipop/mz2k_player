// layout_b_test.js -- UI plan B (2026-12-06): the explaining notes behind the header's ?, the file button first, the demos as a
//   strip of pictures made from one list, the settings in four parts, the wide window with the cards at the right.
//   node test/layout_b_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const u = `http://127.0.0.1:${srv.address().port}/`, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const open = async (vp, extra) => { const p = await b.newPage(Object.assign({ viewport: vp }, extra || {})); p.on('pageerror', e => errs.push(String(e))); await p.goto(u); await p.waitForTimeout(800); return p; };
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  // ---- PC, wide
  let p = await open({ width: 1280, height: 800 });
  ck('notes: hidden at first', !(await vis(p, '#foldDemo .note')) || (await p.evaluate(() => [...document.querySelectorAll('.why')].every(e => e.getClientRects().length === 0))));
  await p.click('#whyBtn');
  ck('notes: the ? shows them', await p.evaluate(() => [...document.querySelectorAll('#foldDemo .why')].every(e => e.getClientRects().length > 0)) && (await p.getAttribute('#whyBtn', 'aria-pressed')) === 'true');
  await p.reload(); await p.waitForTimeout(600);
  ck('notes: shown state is kept', (await p.getAttribute('#whyBtn', 'aria-pressed')) === 'true');
  await p.click('#whyBtn');
  const cards = await p.$$eval('.demoCard', es => es.map(e => [e.dataset.demo || e.dataset.demotape, e.querySelector('span').textContent, e.querySelector('img').complete && e.querySelector('img').naturalWidth]));
  ck('demos: nine cards made from the list, with pictures', cards.length === 9 && cards.every(c => c[2] > 0), JSON.stringify(cards.map(c => c[1])));
  ck('demos: open at the first visit', await p.evaluate(() => document.getElementById('foldDemo').open));
  const lay = await p.evaluate(() => { const m = document.getElementById('mainCol').getBoundingClientRect(), s = document.getElementById('side').getBoundingClientRect(); return { mR: Math.round(m.right), sL: Math.round(s.left), sTop: Math.round(s.top), sW: Math.round(s.width) }; });
  ck('wide: the cards are at the right of the screen', lay.sL >= lay.mR && lay.sTop < 100 && lay.sW >= 380, JSON.stringify(lay));
  ck('wide: the file button is the first card', await p.evaluate(() => document.getElementById('side').firstElementChild.id === 'openBig'));
  const sc = await p.evaluate(() => { const r = document.getElementById('screenWrap').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
  ck('wide: the screen is big (over 700 px wide) and in the window', sc.w > 700 && sc.h < 800, JSON.stringify(sc));
  // plan C
  const c = await p.evaluate(() => { const col = e => getComputedStyle(e).color, acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim();
    const lbl = [...document.querySelectorAll('.bar.main #pause .lbl, .bar.main label.btn.iconBtn .lbl, .bar.main #oskBtn .lbl')].map(e => e.getClientRects().length > 0 && e.textContent);
    const dis = document.getElementById('qLoad'); return { acc, lbl, dis: +getComputedStyle(dis).opacity, disabled: dis.disabled, gap: Math.round(document.querySelector('.bar.main').getBoundingClientRect().top - document.getElementById('screenWrap').getBoundingClientRect().bottom) }; });
  ck('C: one accent colour (green)', c.acc.toLowerCase() === '#7be0a0', c.acc);
  ck('C: PC picture buttons carry names', c.lbl.length === 3 && c.lbl.every(Boolean), JSON.stringify(c.lbl));
  ck('C: a disabled button is faint (0.35 or less)', c.disabled && c.dis <= 0.35, c.dis);
  ck('C: air under the screen (8 to 24 px)', c.gap >= 8 && c.gap <= 24, c.gap);
  ck('settings: four parts', await p.evaluate(() => ['setScreen', 'setInput', 'setBoot', 'setSave'].every(i => document.getElementById(i) && document.getElementById(i).closest('#foldSet'))));
  const where = await p.evaluate(() => Object.fromEntries(['dots', 'crisp', 'scan', 'kb', 'arrowNum', 'padSize', 'padLeft', 'gpRow', 'tapeFast', 'romAutoTape', 'ejectStart', 'drives4', 'vwait', 'autoSave', 'resetAll'].map(i => [i, (document.getElementById(i).closest('details.sub') || {}).id])));
  ck('settings: every setting is in a part', Object.values(where).every(Boolean), JSON.stringify(where));
  ck('settings: 画面 is open at first, the others closed', await p.evaluate(() => document.getElementById('setScreen').open && !document.getElementById('setInput').open && !document.getElementById('setBoot').open && !document.getElementById('setSave').open));
  // the first own file folds the demos (and it stays folded after a reload)
  const mzt = Buffer.alloc(128 + 16); mzt[0] = 1; Buffer.from('TEST\r').copy(mzt, 1); mzt.writeUInt16LE(16, 0x12); mzt.writeUInt16LE(0x1200, 0x14); mzt.writeUInt16LE(0x1200, 0x16);
  await p.setInputFiles('#file', { name: 'mine.mzt', mimeType: 'application/octet-stream', buffer: mzt }); await p.waitForTimeout(800);
  ck('first own file: the demo strip folds', await p.evaluate(() => !document.getElementById('foldDemo').open));
  await p.reload(); await p.waitForTimeout(700);
  ck('...and stays folded', await p.evaluate(() => !document.getElementById('foldDemo').open));
  await p.evaluate(() => { document.getElementById('foldDemo').open = true; }); await p.waitForTimeout(100); await p.reload(); await p.waitForTimeout(700);
  ck('...and the player can open it again for good', await p.evaluate(() => document.getElementById('foldDemo').open));
  // a demo still starts
  await p.click('.demoCard[data-demo="demo/WIREGATE.d88"]'); await p.waitForTimeout(1500);
  ck('a demo card boots the demo', await p.evaluate(() => /WIREGATE/i.test(document.getElementById('drives').textContent)));
  await p.close();
  // ---- the file button opens the picker
  p = await open({ width: 1280, height: 800 });
  const ch = p.waitForEvent('filechooser', { timeout: 3000 }).then(() => true, () => false); await p.click('#openBig');
  ck('the big file button opens the file picker', await ch);
  await p.close();
  // ---- mid window: one column, same order
  p = await open({ width: 900, height: 800 });
  const mid = await p.evaluate(() => { const m = document.getElementById('mainCol').getBoundingClientRect(), s = document.getElementById('side').getBoundingClientRect(); return { sTop: Math.round(s.top), mBottom: Math.round(m.bottom), sL: Math.round(s.left) }; });
  ck('mid: one column (cards under the buttons)', mid.sTop >= mid.mBottom && mid.sL < 40, JSON.stringify(mid));
  await p.close();
  // ---- phone
  p = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const ph = await p.evaluate(() => { const o = document.getElementById('openBig').getBoundingClientRect(), d = document.querySelector('#demoGroups .demoStrip'); return { openW: Math.round(o.width), strip: d.scrollWidth > d.clientWidth, noXScroll: document.documentElement.scrollWidth <= window.innerWidth + 1 }; });
  ck('phone: the demo strip scrolls sideways, the page does not', ph.strip && ph.noXScroll && ph.openW > 300, JSON.stringify(ph));
  await p.close();
  ck('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
});
