// tablet_land_test.js -- a tablet held sideways (iPad, 2026-12-11): without the screen keyboard the header, the screen and the
//   button row are all in the window; with it up the screen takes the whole height and the keyboard / pad lies over it,
//   all of it in the window.  A tablet upright and a phone sideways keep their layouts.   node test/tablet_land_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const u = `http://127.0.0.1:${srv.address().port}/`, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const box = p => p.evaluate(() => { const r = s => { const e = document.querySelector(s), b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), w: Math.round(b.width), shown: getComputedStyle(e).display !== 'none' }; };
    return { ih: innerHeight, iw: innerWidth, header: r('header'), screen: r('#screenWrap'), bar: r('.bar.main'), osk: r('#osk'), land: r('#landOsk') }; });
  const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(u); await p.waitForTimeout(900); return [c, p]; };
  for (const [w, h] of [[1024, 768], [1024, 690], [1180, 820], [1366, 1024]]) {
    const [c, p] = await open(w, h), n = `tablet ${w}x${h}`;
    let x = await box(p);
    ck(n + ': header shown', x.header.shown && x.header.top >= 0);
    ck(n + ': the screen and the button row in the window', x.screen.bottom <= x.bar.top && x.bar.bottom <= x.ih, JSON.stringify([x.screen, x.bar, x.ih]));
    ck(n + ': the screen still large (>= 55% of the height)', x.screen.bottom - x.screen.top >= x.ih * 0.55, x.screen.bottom - x.screen.top);
    await p.tap('#screenWrap'); await p.waitForTimeout(800);
    await p.tap('#oskBtn'); await p.waitForTimeout(700);
    x = await box(p);
    ck(n + ': keyboard up: the whole screen in the window', x.screen.top >= 0 && x.screen.bottom <= x.ih, JSON.stringify(x.screen));
    ck(n + ': keyboard up: the screen fills the height', x.screen.bottom - x.screen.top >= x.ih - 20 || x.screen.w >= Math.min(x.iw, 1320) - 50, JSON.stringify(x.screen));
    ck(n + ': keyboard up: the keyboard in the window, over the screen', x.osk.bottom <= x.ih && x.osk.top < x.screen.bottom, JSON.stringify(x.osk));
    ck(n + ': keyboard up: the floating keyboard button shown', x.land.shown);
    await p.tap('#landOsk'); await p.waitForTimeout(700);
    x = await box(p);
    ck(n + ': keyboard closed: the button row back in the window', !x.osk.shown && x.bar.bottom <= x.ih && x.header.shown, JSON.stringify([x.bar, x.ih]));
    await c.close();
  }
  // a tablet upright: unchanged (the screen the full width, the keyboard under it)
  { const [c, p] = await open(768, 1024); const x = await box(p), rs = await p.evaluate(() => document.documentElement.style.getPropertyValue('--reserve'));
    ck('tablet upright: --reserve 0', rs === '0px', rs);
    ck('tablet upright: the screen as wide as before (no --reserve)', x.screen.w >= 600, x.screen.w); ck('tablet upright: no floating button', !x.land.shown); await c.close(); }
  // a phone sideways: unchanged (no header, the floating button)
  { const [c, p] = await open(844, 390); const x = await box(p);
    ck('phone sideways: no header, the floating button', !x.header.shown && x.land.shown); await c.close(); }
  ck('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  console.log(fails ? `FAILED ${fails}` : 'all ok'); process.exit(fails ? 1 : 0);
});
