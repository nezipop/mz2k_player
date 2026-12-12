// demo_check.js -- before going public: open the page as it will be served (a folder: by default web/, or the public
//   repository's working tree) in headless Chrome, at a PC width and a phone width, start each demo with its button,
//   let it run, press SPACE, and save a screenshot of the MZ screen.  Counts page errors and how fast the MZ runs.
//   node test/demo_check.js [folder]   -> /tmp/demo_<name>_<pc|phone>.png
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'web'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  let bad = 0;
  for (const [vw, w, h, mobile] of [['pc', 1280, 1000, false], ['phone', 390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
    const p = await ctx.newPage(), errs = [], miss = [];
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('response', r => { if (r.status() >= 400) miss.push(r.status() + ' ' + r.url()); });
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
    const names = await p.$$eval('[data-demo]', bs => bs.map(x => x.textContent));
    for (let i = 0; i < names.length; i++) {
      await p.click(`[data-demo] >> nth=${i}`);
      await p.waitForTimeout(400);
      if (await p.isVisible('#dlg')) { await p.click('#dlgBtns button'); await p.waitForTimeout(300); }
      const sc = await p.$('#screen'); await sc.scrollIntoViewIfNeeded();
      if (!(await p.evaluate(() => !!window.mz && !!window.mz.cpu))) { const bb = await sc.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(500); }   // ▶ クリックで始める
      const t0 = await p.evaluate(() => window.mz ? window.mz.cpu.t : 0), w0 = Date.now();
      await p.waitForTimeout(6000);
      await p.keyboard.down('Space'); await p.waitForTimeout(200); await p.keyboard.up('Space');
      await p.waitForTimeout(4000);
      const st = await p.evaluate(() => ({ t: window.mz.cpu.t, id: window.mz.gameId, pc: window.mz.cpu.pc, paused: document.title.includes('⏸') }));
      const speed = (st.t - t0) / 4e6 / ((Date.now() - w0) / 1000);
      const file = `/tmp/demo_${i}_${vw}.png`;
      await sc.screenshot({ path: file });
      // something drawn on the MZ screen? (count lit pixels of the canvas)
      const lit = await p.evaluate(() => { const c = document.getElementById('screen'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 16) if (d[k] + d[k + 1] + d[k + 2] > 60) n++; return n; });
      const ok = speed > 0.9 && lit > 100;
      if (!ok) bad++;
      console.log(vw, names[i], 'speed x' + speed.toFixed(2), 'game', st.id, 'lit', lit, ok ? 'OK' : 'NOT OK', file);
    }
    console.log(vw, 'errors:', errs.length ? errs.join(' | ') : 'none', 'missing:', miss.length ? miss.join(' | ') : 'none');
    if (errs.length || miss.length) bad++;
    await ctx.close();
  }
  console.log(bad ? 'DEMO CHECK NOT OK' : 'DEMO CHECK OK');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
