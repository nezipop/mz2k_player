// tape_note_test.js -- the note when a machine-code tape is opened that would not start by itself (2026-11-30):
//   the other machine (Tape.guessModel), a disk in drive 1, the IPL ROM; not while a program runs.  Also the two IPL slots.  [テープから起動する] switches
//   the machine if needed and powers on with C held; やめる only puts the tape in.
//   node test/tape_note_test.js   (testsw/Aerial.mzt (MZ-2000) and testsw/RUPTUS.mzt (MZ-80B); rom/IPL.ROM for the ROM case)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web'), sw = path.join(__dirname, '..', 'testsw');
const AER = path.join(sw, 'Aerial.mzt'), RUP = path.join(sw, 'RUPTUS.mzt'), ROM = path.join(__dirname, '..', 'rom', 'IPL.ROM');
const DEMO = path.join(root, 'demo', 'XELABLADE.d88');
if (!fs.existsSync(AER) || !fs.existsSync(RUP)) { console.log('tape note: skipped (needs testsw/Aerial.mzt and testsw/RUPTUS.mzt)'); process.exit(0); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  async function page(settings) {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${port}/`);
    await p.evaluate(s => localStorage.setItem('mzplayer-settings', JSON.stringify(s)), settings || {});
    await p.reload(); await p.waitForTimeout(600);
    return { ctx, p };
  }
  const dlg = async p => (await p.isVisible('#dlg')) ? await p.textContent('#dlgText') : null;
  const st = p => p.evaluate(() => window.mz ? { model: window.mz.model, ipl: window.mz.iplMode, from: window.mz.bootInfo && window.mz.bootInfo.from, name: window.mz.bootName || '', t: window.mz.cpu.t / 4e6, sel: document.getElementById('model').value, d1: document.querySelector('#drives .name') ? document.querySelector('#drives .name').textContent : '' } : null);
  // wait until the program from the tape runs (out of the IPL), up to ms
  async function booted(p, ms) { for (let i = 0; i < ms / 200; i++) { await p.waitForTimeout(200); const s = await st(p); if (s && !s.ipl && s.t > 1) return s; } return st(p); }
  let ctx, p, d, s;
  // 1. nothing in the way: no note; the first click starts the tape as before
  ({ ctx, p } = await page());
  await p.setInputFiles('#file', AER); await p.waitForTimeout(500);
  ok(!(await dlg(p)), '1 fresh page, Aerial: no note');
  await p.mouse.click(500, 300); s = await booted(p, 8000); ok(s && !s.ipl && s.model === 'mz2000', `1 starts from the tape (${JSON.stringify(s)})`);
  await ctx.close();
  // 2. MZ-80B selected, Aerial (MZ-2000): the note, then MZ-2000 and the tape
  ({ ctx, p } = await page({ model: 'mz80b' }));
  await p.setInputFiles('#file', AER); await p.waitForTimeout(500); d = await dlg(p);
  ok(d && /MZ-2000 用のよう/.test(d), '2 MZ-80B + Aerial: note says MZ-2000');
  await p.click('#dlgBtns button:first-child'); s = await booted(p, 8000);
  ok(s && !s.ipl && s.model === 'mz2000' && s.sel === 'mz2000', `2 switched to MZ-2000 and started (${JSON.stringify(s)})`);
  await ctx.close();
  // 3. MZ-2000, RUPTUS (MZ-80B): the note, then MZ-80B
  ({ ctx, p } = await page({ model: 'mz2000' }));
  await p.setInputFiles('#file', RUP); await p.waitForTimeout(500); d = await dlg(p);
  ok(d && /MZ-80B 用のよう/.test(d), '3 MZ-2000 + RUPTUS: note says MZ-80B');
  await p.click('#dlgBtns button:first-child'); s = await booted(p, 8000);
  ok(s && !s.ipl && s.model === 'mz80b', `3 switched to MZ-80B and started (${JSON.stringify(s)})`);
  await ctx.close();
  // 4. a demo disk in drive 1, not started yet, then Aerial: drive 1 in the note; the tape starts with the disk left there
  ({ ctx, p } = await page());
  await p.setInputFiles('#file', DEMO); await p.waitForTimeout(400);
  await p.setInputFiles('#file', AER); await p.waitForTimeout(500); d = await dlg(p);
  ok(d && /ドライブ 1/.test(d) && !/用のよう/.test(d), '4 disk in drive 1 + Aerial: note says drive 1');
  await p.click('#dlgBtns button:first-child'); s = await booted(p, 8000);
  ok(s && !s.ipl && s.from === 'tape' && /XELA/i.test(s.d1), `4 started from the tape, drive 1 kept (${JSON.stringify(s)})`);
  await ctx.close();
  // 4b. a program running (the demo): no note at all, the tape only goes in (a game may read it itself)
  ({ ctx, p } = await page({ model: 'mz80b' }));
  await p.setInputFiles('#file', DEMO); await p.waitForTimeout(400); await p.mouse.click(500, 300); await p.waitForTimeout(3000);
  await p.setInputFiles('#file', AER); await p.waitForTimeout(800); s = await st(p);
  ok(!(await dlg(p)) && s.model === 'mz80b' && s.t > 3, '4b a program running + Aerial: no note, nothing restarted');
  await ctx.close();
  // 5. やめる: the tape is only put in
  ({ ctx, p } = await page({ model: 'mz80b' }));
  await p.setInputFiles('#file', AER); await p.waitForTimeout(500);
  await p.click('#dlgBtns button:last-child'); await p.waitForTimeout(500); s = await st(p);
  ok(!(await dlg(p)) && (await p.evaluate(() => document.getElementById('model').value)) === 'mz80b' && !s, '5 やめる: machine unchanged, not started');
  await ctx.close();
  // 6. the IPL ROM.  With 「IPL ROM のときもテープから起動」 on (the default, 2026-12-01): no note, and the ROM takes the
  //    tape by itself when the page starts.  Off: the note, and C held lets the ROM take the tape (as before)
  if (fs.existsSync(ROM)) {
    ({ ctx, p } = await page());
    await p.setInputFiles('#file', ROM); await p.waitForTimeout(500);
    await p.setInputFiles('#file', AER); await p.waitForTimeout(500); d = await dlg(p);
    ok(!d, '6 IPL ROM + Aerial (auto on): no note');
    await p.mouse.click(500, 300); s = await booted(p, 20000);
    ok(s && !s.ipl && s.t > 10, `6 the ROM read the tape with no key (${JSON.stringify(s)})`);
    await ctx.close();
    ({ ctx, p } = await page());
    await p.click('#foldSet summary'); await p.uncheck('#romAutoTape'); await p.waitForTimeout(200);
    await p.setInputFiles('#file', ROM); await p.waitForTimeout(500);
    await p.setInputFiles('#file', AER); await p.waitForTimeout(500); d = await dlg(p);
    ok(d && /IPL ROM/.test(d), '6 IPL ROM + Aerial (auto off): note says the IPL ROM');
    await p.click('#dlgBtns button:first-child'); s = await booted(p, 20000);
    ok(s && !s.ipl && s.t > 50, `6 the ROM read the tape (${JSON.stringify(s)})`);
    await ctx.close();
  }
  // 7. two IPL slots: each ROM goes to its own row by its contents, whichever row's button or the file button is used;
  //    the machine takes its own; an MZ-80B ROM in the old single slot moves to its row
  const R80 = path.join(__dirname, '..', 'rom80b', 'IPL.rom');
  if (fs.existsSync(ROM) && fs.existsSync(R80)) {
    ({ ctx, p } = await page());
    await p.setInputFiles('#file', R80); await p.waitForTimeout(500);
    let rows = await p.evaluate(() => [document.getElementById('iplName').textContent, document.getElementById('ipl80bName').textContent]);
    ok(/なし/.test(rows[0]) && /読み込み済み/.test(rows[1]), '7 MZ-80B ROM from the file button: the MZ-80B row (' + rows.join(' / ') + ')');
    await p.setInputFiles('#ipl80bFile', ROM); await p.waitForTimeout(500); d = await dlg(p);
    ok(d && /MZ-2000 \/ MZ-2200 の IPL ROM だったので/.test(d), '7 MZ-2000 ROM from the MZ-80B row: put in its own row, and said so');
    await p.click('#dlgBtns button:first-child');
    rows = await p.evaluate(() => [document.getElementById('iplName').textContent, document.getElementById('ipl80bName').textContent]);
    ok(/読み込み済み/.test(rows[0]) && /読み込み済み/.test(rows[1]), '7 both rows filled');
    // RUPTUS on MZ-2000 with both ROMs: the note names MZ-80B and the IPL ROM; started, the MZ-80B ROM reads it
    await p.setInputFiles('#file', RUP); await p.waitForTimeout(500); d = await dlg(p);
    ok(d && /MZ-80B 用のよう/.test(d) && !/IPL ROM/.test(d), '7 RUPTUS on MZ-2000: note says MZ-80B (not the IPL ROM: auto on)');
    await p.click('#dlgBtns button:first-child'); s = await booted(p, 20000);
    const rom80 = await p.evaluate(() => window.mz.iplRom ? Array.from(window.mz.iplRom.slice(0, 2048)).reduce((a, x) => (a * 31 + x) >>> 0, 7) : 0);
    const want80 = Array.from(fs.readFileSync(R80)).reduce((a, x) => (a * 31 + x) >>> 0, 7);
    ok(s && !s.ipl && s.model === 'mz80b' && rom80 === want80, `7 MZ-80B with its own ROM read RUPTUS (${JSON.stringify(s)})`);
    await ctx.close();
    // the old single slot holding an MZ-80B ROM
    ({ ctx, p } = await page());
    await p.evaluate(async b => { await window.MZStore.put('rom:ipl', { name: 'IPL.rom', bytes: new Uint8Array(b) }); await window.MZStore.del('rom:ipl80b'); }, Array.from(fs.readFileSync(R80)));
    await p.reload(); await p.waitForTimeout(800);
    rows = await p.evaluate(() => [document.getElementById('iplName').textContent, document.getElementById('ipl80bName').textContent]);
    ok(/なし/.test(rows[0]) && /読み込み済み/.test(rows[1]), '7 old slot with an MZ-80B ROM: moved to its row (' + rows.join(' / ') + ')');
    await ctx.close();
  }
  ok(!errs.length, 'errors: ' + (errs.join(' | ') || 'none'));
  console.log(bad ? `TAPE NOTE: ${bad} FAILED` : 'TAPE NOTE OK');
  await b.close(); srv.close();
});
