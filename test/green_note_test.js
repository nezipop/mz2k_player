// green_note_test.js -- the green monitor note (2026-11-30): a program that sets F6h bit 3 (no graphics on the green
//   monitor, as the real machine) and leaves the green screen all black gets a note after 3 s of the MZ's time, with a
//   button to the colour monitor.  Not for programs that show something on green (the demos), not on colour.
//   node test/green_note_test.js [Aerial.mzt]   (testsw/Aerial.mzt by default; any MZ-2000 program that writes F6h = 0Fh)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const prog = process.argv[2] || path.join(__dirname, '..', 'testsw', 'Aerial.mzt');
if (!fs.existsSync(prog)) { console.log('green note: skipped (no ' + prog + ')'); process.exit(0); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  async function open(file, monitor) {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${port}/`);
    await p.evaluate(m => localStorage.setItem('mzplayer-settings', JSON.stringify({ monitor: m })), monitor);
    await p.reload(); await p.waitForTimeout(600);
    await p.setInputFiles('#file', file); await p.waitForTimeout(300);
    await p.mouse.click(500, 300);
    return { ctx, p };
  }
  const state = p => p.evaluate(() => ({ note: !document.getElementById('greenNote').hidden, t: window.mz.cpu.t / 4e6, f6: window.mz.f6, mon: document.getElementById('monitor').value,
    lit: (() => { const cv = document.getElementById('screen'), g = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < g.length; i += 4) if (g[i] | g[i + 1] | g[i + 2]) n++; return n; })() }));
  // 1. green: the note comes after 3 s of black, and the button turns the monitor to colour
  let { ctx, p } = await open(prog, 'green');
  let s; for (;;) { await p.waitForTimeout(100); s = await state(p); if (s.f6 & 8 || s.t > 20) break; }
  const t0 = s.t;
  await p.waitForTimeout(1500); s = await state(p); ok(!s.note && s.lit === 0, `green: black, no note yet (${(s.t - t0).toFixed(1)} s after F6h = ${s.f6.toString(16)})`);
  for (let i = 0; i < 60 && !s.note; i++) { await p.waitForTimeout(100); s = await state(p); }
  ok(s.note && s.t - t0 >= 2.9 && s.t - t0 < 4.5, `green: the note after ${(s.t - t0).toFixed(1)} s`);
  await p.click('#greenToColor'); await p.waitForTimeout(500); s = await state(p);
  ok(!s.note && s.mon === 'color' && s.lit > 1000, `[カラーにする]: monitor ${s.mon}, ${s.lit} px lit, note ${s.note}`);
  await ctx.close();
  // 2. [閉じる] keeps it away
  ({ ctx, p } = await open(prog, 'green'));
  for (let i = 0; i < 120; i++) { await p.waitForTimeout(100); s = await state(p); if (s.note) break; }
  await p.click('#greenClose'); await p.waitForTimeout(4000); s = await state(p);
  ok(!s.note && s.mon === 'green', `[閉じる]: stays away (monitor ${s.mon})`);
  await ctx.close();
  // 3. colour: never
  ({ ctx, p } = await open(prog, 'color'));
  await p.waitForTimeout(8000); s = await state(p); ok(!s.note && s.lit > 1000, 'colour: no note');
  await ctx.close();
  // 4. the demos on green: something shows, so no note
  for (const d of fs.readdirSync(path.join(root, 'demo')).filter(f => f.endsWith('.d88'))) {
    ({ ctx, p } = await open(path.join(root, 'demo', d), 'green'));
    await p.waitForTimeout(9000); s = await state(p); ok(!s.note, `demo ${d} on green: no note (F6h ${s.f6.toString(16)}, ${s.lit} px lit)`);
    await ctx.close();
  }
  ok(!errs.length, 'errors: ' + (errs.join(' | ') || 'none'));
  console.log(bad ? `GREEN NOTE: ${bad} FAILED` : 'GREEN NOTE OK');
  await b.close(); srv.close();
});
