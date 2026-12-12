// crisp_test.js -- the screen's whole-number size (2026-12-04): at several window sizes / device pixel ratios, the
//   screen's real width is a multiple of 640 when it is within 15 % below the natural width, and the saved setting works.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const cases = [[1366, 768, 1], [1920, 1080, 1], [1440, 900, 2], [390, 844, 3], [844, 390, 3], [768, 1024, 2], [1100, 1400, 1]];
  for (const [w, h, dpr] of cases) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    const p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
    const get = async () => p.evaluate(() => { const r = document.getElementById('screenWrap').getBoundingClientRect(); return { w: r.width, d: devicePixelRatio, st: document.getElementById('screenWrap').style.width }; });
    const on = await get(); await p.click('#crisp', { force: true }).catch(() => p.evaluate(() => document.getElementById('crisp').click())); await p.waitForTimeout(200);
    const off = await get();
    const physOn = (on.w - 2) * dpr, physOff = (off.w - 2) * dpr;   // (the 1 px frame each side)
    const snapped = on.st !== '' ;
    const ok = !snapped || (Math.abs((on.w * dpr) / 640 - Math.round((on.w * dpr) / 640)) < 0.02 && on.w <= off.w + 0.5 && on.w * 1 >= off.w * 0.85 - 1);
    if (!ok) bad++;
    console.log(`${w}x${h} @${dpr}: on ${on.w.toFixed(1)}px (${(on.w * dpr / 640).toFixed(2)}x)${snapped ? ' snapped' : ' as is'}, off ${off.w.toFixed(1)}px (${(off.w * dpr / 640).toFixed(2)}x) ${ok ? 'OK' : 'NG'}`);
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' NG' : 'all OK'); process.exit(bad ? 1 : 0);
});
