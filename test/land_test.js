// land_test.js -- a phone held sideways (844x390, 667x375): the screen takes the window's height, nothing scrolls sideways,
//   the keyboard button floats and opens the keyboard laid over the lower part of the screen; held upright it is as before.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0; const ck = (n, ok) => { console.log((ok ? 'OK ' : 'NG ') + n); if (!ok) bad++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const [w, h] of [[844, 390], [667, 375], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
    const land = w > h, tag = `${w}x${h} `;
    const g = () => p.evaluate(() => { const r = e => document.getElementById(e).getBoundingClientRect(); return { wrap: r('screenWrap'), osk: r('osk'), land: getComputedStyle(document.getElementById('landOsk')).display, head: getComputedStyle(document.querySelector('header')).display, sw: document.documentElement.scrollWidth, pos: getComputedStyle(document.getElementById('osk')).position }; });
    let a = await g();
    ck(tag + 'no sideways scroll', a.sw <= w);
    if (land) {
      ck(tag + 'header hidden, button shown', a.head === 'none' && a.land !== 'none');
      ck(tag + 'screen fills the height (' + a.wrap.height.toFixed(0) + ')', a.wrap.top < 8 && a.wrap.bottom > h - 12 && a.wrap.bottom <= h);
      await p.tap('#landOsk'); await p.waitForTimeout(300); a = await g();
      ck(tag + 'keyboard laid over, bottom of window, screen not moved', a.pos === 'fixed' && Math.abs(a.osk.bottom - h) < 2 && a.wrap.bottom > h - 12 && a.sw <= w);
      for (const n of ['ゲーム', '文字', 'テンキー']) {   // every row of every pane is on the screen at once (no inner scrolling)
        await p.tap(`#osk .tabs button:has-text("${n}")`); await p.waitForTimeout(200);
        const m = await p.evaluate(() => { const o = document.getElementById('osk'); return { sh: o.scrollHeight, ch: o.clientHeight, top: o.getBoundingClientRect().top }; });
        ck(tag + n + ' pane fits (' + m.sh + ' of ' + m.ch + ', top ' + m.top.toFixed(0) + ')', m.sh <= m.ch + 1 && m.top >= 0);
      }
      await p.tap('#landOsk'); await p.waitForTimeout(300); a = await g();
      ck(tag + 'keyboard hidden again', a.osk.height < 1 || a.pos !== 'fixed' || (await p.evaluate(() => getComputedStyle(document.getElementById('osk')).display)) === 'none');
    } else ck(tag + 'upright: header shown, floating button hidden', a.head !== 'none' && a.land === 'none');
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
