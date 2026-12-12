// pcbar_test.js -- PC: the buttons are right under the screen, in one row (at 1366 wide and more), all one height, and the
//   whole screen + button row + state title fit in a 1366x768 window without scrolling.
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
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(700);
    const m = await p.evaluate(() => {
      const bar = document.querySelector('.bar.main'), els = [...bar.querySelectorAll('button, select, label.btn')].filter(e => e.getBoundingClientRect().width > 0);
      const tops = new Set(els.map(e => Math.round(e.getBoundingClientRect().top))), hs = new Set(els.map(e => Math.round(e.getBoundingClientRect().height)));
      const scr = document.getElementById('screenWrap').getBoundingClientRect(), br = bar.getBoundingClientRect(), st = document.querySelector('#foldState summary').getBoundingClientRect();
      return { colW: Math.round(document.getElementById('mainCol').getBoundingClientRect().width), rows: tops.size, heights: [...hs], scrBottom: scr.bottom, barTop: br.top, stBottom: st.bottom, sh: document.documentElement.scrollHeight };
    });
    const tag = `${w}x${h} `;
    // (2026-12-06, plan B: the cards stand at the right, so the row has the left column: two rows at most; the picture buttons carry their names on a PC, plan C)
    ck(tag + 'buttons in at most two rows (column ' + m.colW + ', rows ' + m.rows + ')', m.rows <= 2);
    ck(tag + 'one height ' + m.heights.join(','), m.heights.length === 1);
    ck(tag + 'buttons right under the screen', m.barTop >= m.scrBottom && m.barTop - m.scrBottom < 30);
    ck(tag + 'screen, buttons and state title in the window', m.stBottom <= h);
  }
  { // the pause button: two bars while running, a triangle while paused, and its name follows
    const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
    await p.mouse.click(600, 300); await p.waitForTimeout(1500);
    const st = () => p.evaluate(() => { const b = document.getElementById('pause'); return { rects: b.querySelectorAll('rect').length, path: b.querySelectorAll('path').length, label: b.getAttribute('aria-label'), on: b.classList.contains('pauseOn') }; });
    let a = await st(); ck('pause: two bars while running', a.rects === 2 && a.label === '一時停止' && !a.on);
    await p.click('#pause'); await p.waitForTimeout(200); a = await st(); ck('pause: triangle while paused', a.rects === 0 && a.path === 1 && a.label === '再開' && a.on);
    await p.click('#pause'); await p.waitForTimeout(200); a = await st(); ck('pause: back to two bars', a.rects === 2 && !a.on);
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
