// sheath_ui_test.js -- SHEATH (S-OS 互換) in the page: opening an S-OS tape asks, [SHEATH で起動] starts it,
//   the keys play it, a state saved in SHEATH comes back, BREAK gives the monitor, and no question while SHEATH runs.
//   node test/sheath_ui_test.js   (testsw/PAQLEE.MZT)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web'), PAQ = path.join(__dirname, '..', 'testsw', 'PAQLEE.MZT');
if (!fs.existsSync(PAQ)) { console.log('sheath ui: skipped (no testsw/PAQLEE.MZT)'); process.exit(0); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  const REAL = await p.evaluate(() => !!window.mzRealSos);   // the real S-OS shown? (off for now: SHEATH alone)
  const scr = () => p.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; });
  const dlg = async () => (await p.isVisible('#dlg')) ? await p.textContent('#dlgText') : null;
  const key = async (k, ms) => { await p.keyboard.down(k); await p.waitForTimeout(ms || 120); await p.keyboard.up(k); await p.waitForTimeout(150); };
  // 1. a fresh page: the question, then the title
  await p.setInputFiles('#file', PAQ); await p.waitForTimeout(500);
  let d = await dlg(); ok(d && /S-OS 用/.test(d) && /SHEATH/.test(d), '1 PAQLEE: asks about SHEATH');
  await p.click('#dlgBtns button:first-child'); await p.waitForTimeout(2500);
  let s = await scr(); ok(/SHOOT THE BOSS/.test(s), '1 [SHEATH で起動]: the title');
  // 2. SPACE: the game; the cursor key moves the frog
  await key('Space'); await p.waitForTimeout(3000); s = await scr();
  ok(/SCORE/.test(s) && /ST\.01/.test(s), '2 SPACE: the game');
  // 3. open the tape again while SHEATH runs: no question
  await p.setInputFiles('#file', PAQ); await p.waitForTimeout(600);
  ok(!(await dlg()), '3 the tape again while SHEATH runs: no question');
  // 4. quick save, BREAK to the monitor, quick load: the game is back, still in SHEATH
  await p.click('#qSave'); await p.waitForTimeout(800);
  await key('Escape', 300); await p.waitForTimeout(1500); s = await scr();
  ok(/^#/m.test(s), '4 BREAK: the monitor (#)');
  await p.click('#qLoad'); await p.waitForTimeout(500); if (await dlg()) await p.click('#dlgBtns button:first-child');
  await p.waitForTimeout(1500); s = await scr();
  const sos = await p.evaluate(() => !!window.mz.sos);
  ok(sos && /SCORE/.test(s) && !/^#/m.test(s), '4 quick load: the game again, SHEATH on');
  await key('Escape', 300); await p.waitForTimeout(1500); s = await scr();
  ok(/^#/m.test(s), '4 after loading, BREAK still gives the monitor');
  // 5. the monitor: J8000 starts it again
  for (const k of ['KeyJ', 'Digit8', 'Digit0', 'Digit0', 'Digit0', 'Enter']) await key(k); await p.waitForTimeout(2500); s = await scr();
  ok(/SHOOT THE BOSS/.test(s), '5 J8000: the title again');
  // 6. the real S-OS: its disk in drive 1, the tape: both buttons; [本物の S-OS で起動] types for the user up to the game
  const SOSD = path.join(__dirname, '..', 'testsw', 'MZ-2000_S-OS_SWORD_J1300.d88');
  if (!REAL && fs.existsSync(SOSD)) {   // off: an S-OS disk in drive 1 still gives only SHEATH; the ROM card has no S-OS rows
    const c2 = await b.newContext({ viewport: { width: 1100, height: 1400 } }), q = await c2.newPage();
    await q.goto(`http://127.0.0.1:${port}/`); await q.waitForTimeout(600);
    await q.setInputFiles('#file', SOSD); await q.waitForTimeout(400); await q.setInputFiles('#file', PAQ); await q.waitForTimeout(500);
    const btns = await q.$$eval('#dlgBtns button', x => x.map(e => e.textContent));
    const rows = await q.evaluate(() => [document.getElementById('sos2000Name').parentNode, document.getElementById('sos80bName').parentNode].map(e => getComputedStyle(e).display));
    ok(btns.includes('SHEATH で起動') && !btns.includes('本物の S-OS で起動') && rows.every(d => d === 'none'), '6 the real S-OS hidden: only SHEATH (' + btns.join(' / ') + '), S-OS rows ' + rows.join(' '));
    await c2.close();
  }
  if (REAL && fs.existsSync(SOSD)) {
    const c2 = await b.newContext({ viewport: { width: 1100, height: 1400 } }), q = await c2.newPage();
    q.on('pageerror', e => errs.push(String(e)));
    await q.goto(`http://127.0.0.1:${port}/`); await q.waitForTimeout(600);
    await q.setInputFiles('#file', SOSD); await q.waitForTimeout(400);
    await q.setInputFiles('#file', PAQ); await q.waitForTimeout(500);
    const btns = await q.$$eval('#dlgBtns button', x => x.map(e => e.textContent));
    ok(btns.includes('本物の S-OS で起動') && btns.includes('SHEATH で起動'), '6 S-OS disk in drive 1: both buttons (' + btns.join(' / ') + ')');
    await q.click('#dlgBtns button:nth-child(2)');
    const scr2 = () => q.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; });
    let t2 = '', note = true, ms = 0;
    for (; ms < 40000; ms += 500) { await q.waitForTimeout(500); t2 = await scr2(); note = await q.isVisible('#autoNote'); if (/SHOOT THE BOSS/.test(t2) && !note) break; }
    const real = await q.evaluate(() => !window.mz.sos);
    ok(/SHOOT THE BOSS/.test(t2) && !note && real, `6 the real S-OS typed for the user: the title after ${(ms / 1000).toFixed(1)} s (SHEATH off: ${real})`);
    if (!/SHOOT THE BOSS/.test(t2)) console.log(t2, await q.textContent('#autoText'));
    await c2.close();
  }
  // 7. THE SENTINEL's .obj (MIS COMMANDER): opened as it is, SHEATH and the real S-OS both start it
  const OBJ = path.join(__dirname, '..', 'testsw', 'MIS_COMMANDER.obj');
  if (fs.existsSync(OBJ)) {
    for (const real of [false, true]) {
      if (real && (!REAL || !fs.existsSync(path.join(__dirname, '..', 'testsw', 'MZ-2000_S-OS_SWORD_J1300.d88')))) continue;
      const c3 = await b.newContext({ viewport: { width: 1100, height: 1400 } }), q = await c3.newPage();
      q.on('pageerror', e => errs.push(String(e)));
      await q.goto(`http://127.0.0.1:${port}/`); await q.waitForTimeout(600);
      if (real) { await q.setInputFiles('#file', path.join(__dirname, '..', 'testsw', 'MZ-2000_S-OS_SWORD_J1300.d88')); await q.waitForTimeout(400); }
      await q.setInputFiles('#file', OBJ); await q.waitForTimeout(500);
      const dd = (await q.isVisible('#dlg')) ? await q.textContent('#dlgText') : '';
      await q.click(real ? '#dlgBtns button:nth-child(2)' : '#dlgBtns button:first-child');
      let t3 = '', ms = 0;
      for (; ms < 40000; ms += 500) { await q.waitForTimeout(500); t3 = await q.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; }); if (/Strike ANY key/.test(t3) && !(await q.isVisible('#autoNote'))) break; }
      ok(/MIS_COMMANDER/.test(dd) && /Strike ANY key/.test(t3), `7 MIS_COMMANDER.obj, ${real ? 'the real S-OS' : 'SHEATH'}: the title after ${(ms / 1000).toFixed(1)} s`);
      if (!/Strike ANY key/.test(t3)) console.log(t3, await q.textContent('#autoText'));
      await c3.close();
    }
  }
  // 8. S-OS on the ROM card: SWORD + the monitor from BASIC, per machine; then the real S-OS without a disk
  const SW = { mz2000: path.join(__dirname, '..', 'testsw', 'sos', 'SWORD2000.mzt'), mz80b: path.join(__dirname, '..', 'testsw', 'sos', 'SWORD80B.mzt') };
  const MON = { mz2000: path.join(__dirname, '..', 'rom', 'BASIC.mzt'), mz80b: path.join(__dirname, '..', 'testsw', 'SB5520.mzt') };
  for (const model of ['mz2000', 'mz80b']) {
    if (!REAL || !fs.existsSync(SW[model]) || !fs.existsSync(MON[model])) continue;
    const c4 = await b.newContext({ viewport: { width: 1100, height: 1400 } }), q = await c4.newPage();
    q.on('pageerror', e => errs.push(String(e)));
    await q.goto(`http://127.0.0.1:${port}/`);
    await q.evaluate(m => localStorage.setItem('mzplayer-settings', JSON.stringify({ model: m })), model); await q.reload(); await q.waitForTimeout(600);
    const k = model === 'mz80b' ? '80b' : '2000', row = () => q.textContent('#sos' + k + 'Name');
    await q.setInputFiles('#file', SW[model]); await q.waitForTimeout(500);   // from "ファイルを開く": to its row
    let r1 = await row(); if (await q.isVisible('#dlg')) await q.click('#dlgBtns button:first-child');
    await q.setInputFiles('#sos' + k + 'File', MON[model]); await q.waitForTimeout(500);
    let r2 = await row(); if (await q.isVisible('#dlg')) await q.click('#dlgBtns button:first-child');
    ok(/S-OS あり/.test(r1) && /S-OS とモニタあり/.test(r2), `8 ${model}: the S-OS row (${r1} -> ${r2})`);
    await q.reload(); await q.waitForTimeout(800);
    ok(/S-OS とモニタあり/.test(await row()), `8 ${model}: kept after reloading`);
    await q.setInputFiles('#file', PAQ); await q.waitForTimeout(500);
    const dd = await q.textContent('#dlgText');
    await q.click('#dlgBtns button:nth-child(2)');
    let t4 = '', ms = 0;
    for (; ms < 40000; ms += 500) { await q.waitForTimeout(500); t4 = await q.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; }); if (/SHOOT THE BOSS/.test(t4) && !(await q.isVisible('#autoNote'))) break; }
    const st = await q.evaluate(() => [window.mz.model, !window.mz.sos]);
    ok(/ROM の欄の S-OS/.test(dd) && /SHOOT THE BOSS/.test(t4) && st[0] === model && st[1], `8 ${model}: the real S-OS from the ROM card: the title after ${(ms / 1000).toFixed(1)} s`);
    if (!/SHOOT THE BOSS/.test(t4)) console.log(t4, await q.textContent('#autoText'));
    await c4.close();
  }
  // 9. started without the question (やめる, then the first click; the power button; reloading the page): SHEATH all the same
  {
    const c5 = await b.newContext({ viewport: { width: 1100, height: 1400 } }), q = await c5.newPage();
    q.on('pageerror', e => errs.push(String(e)));
    await q.goto(`http://127.0.0.1:${port}/`); await q.waitForTimeout(600);
    const t5 = () => q.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; });
    await q.setInputFiles('#file', PAQ); await q.waitForTimeout(500);
    await q.click('#dlgBtns button:last-child'); await q.waitForTimeout(300);   // やめる
    await q.mouse.click(500, 300); await q.waitForTimeout(3000);
    ok(/SHOOT THE BOSS/.test(await t5()) && await q.evaluate(() => !!window.mz.sos), '9 やめる, then the first click: SHEATH (not "IPL is loading PAQLEE")');
    await q.click('#resetBtn'); await q.waitForTimeout(300); await q.click('#dlgBtns button:text-is("電源")'); await q.waitForTimeout(3000);
    ok(/SHOOT THE BOSS/.test(await t5()), '9 電源を入れ直す: SHEATH again');
    await q.reload(); await q.waitForTimeout(800); await q.mouse.click(500, 300); await q.waitForTimeout(3000);
    ok(/SHOOT THE BOSS/.test(await t5()), '9 the page reloaded (the tape kept), first click: SHEATH');
    await c5.close();
  }
  ok(!errs.length, 'errors: ' + (errs.join(' | ') || 'none'));
  console.log(bad ? `SHEATH UI: ${bad} FAILED` : 'SHEATH UI OK');
  if (bad) console.log(s);
  await b.close(); srv.close();
});
